/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The SSD1306 while a board runs (docs/specs/board-running.md, "A
 * display", D207): the controller of an OLED of 128 columns, built into the
 * engine as a microcontroller is, since what it does with its commands is
 * behaviour and not data. It keeps its memory and its settings from the
 * commands and the data its bus brings, as Solomon Systech's data sheet,
 * SSD1306 Rev 1.1 (April 2008), and its application note of the charge
 * pump, Rev 0.4 (January 2009), say, and gives the pixels its panel lights.
 * Nothing here knows the circuit or the bus: the runner gives it its bytes.
 */

/** The columns of its memory, and its pages of 8 rows each (p. 25). */
export const BASEHALF_BOARD_DISPLAY_COLUMNS = 128;
const PAGES = 8;
const ROWS = 64;

/** What its panel shows now. */
export interface IBaseHalfBoardDisplayNow {
	/** The rows of its panel: 64 or 32. */
	readonly rows: number;
	/**
	 * Its panel's pixels, lit or not, as one sees the panel: `rows / 8` pages
	 * of 128 columns from its top, a byte for 8 rows of a column, its lowest
	 * bit the page's top row, the first column at the panel's left. Modules
	 * of 128 by 64 and of 128 by 32 mount their panel with its last row of
	 * COM outputs at the top and its last segment at the left, so that a
	 * firmware that remaps both (A1h, C8h), as their libraries do, shows its
	 * memory's first page at the top and its first column at the left.
	 */
	readonly pages: Uint8Array;
	/** The strength of a lit pixel, from 0 to 1: its contrast over 255, the current of a segment being in proportion to it (p. 26). */
	readonly strength: number;
	/** Grows each time what the panel shows may have changed. */
	readonly version: number;
}

/**
 * What a display shows, as the worker tells the window (docs/specs/
 * board-running.md, "A run in the board view", D207): the rows of its panel,
 * the strength of a lit pixel, and each page of its panel that changed since
 * it was last told, by its number, as its 128 bytes of 8 rows each, the
 * lowest bit the top row; every page the first time.
 */
export interface IBaseHalfBoardRunDisplayData {
	readonly rows: number;
	readonly strength: number;
	readonly pages: Readonly<Record<number, Uint8Array>>;
}

/** What the report says of a display (docs/specs/board-running.md, "The command for agents"). */
export interface IBaseHalfBoardRunDisplay {
	readonly bus: 'i2c' | 'spi';
	readonly address?: number;
	/** Whether it is on at the end, and whether its panel has its voltage then and lights. */
	readonly on: boolean;
	readonly lit: boolean;
	readonly contrast: number;
	/** How many of its pixels are lit at the end. */
	readonly pixels: number;
	readonly commands: number;
	readonly data: number;
	readonly pictures?: readonly { readonly at: number; readonly pixels: number; readonly written?: string }[];
	readonly note?: string;
}

/** How many bytes of parameters follow each command (Table 9-1, pp. 28-32). */
function parametersOf(command: number): number {
	switch (command) {
		case 0x81: case 0x20: case 0xa8: case 0xd3: case 0xd5: case 0xd9: case 0xda: case 0xdb: case 0x8d:
			return 1;
		case 0x21: case 0x22: case 0xa3:
			return 2;
		case 0x29: case 0x2a:
			return 5;
		case 0x26: case 0x27:
			return 6;
		default:
			return 0;
	}
}

/**
 * The pad of the panel a COM output drives (Table 10-3, pp. 40-42): in the
 * sequential configuration COM n on pad n; in the alternative one the first
 * half of the outputs on the even pads and the second on the odd ones; the
 * left and right remap swaps the two halves.
 */
function padOf(com: number, alternative: boolean, swapped: boolean): number {
	if (!alternative) {
		return swapped ? (com + 32) & 63 : com;
	}
	const half = com < 32 ? 0 : 1;
	return 2 * (com & 31) + (swapped ? 1 - half : half);
}

function comOfPad(pad: number, alternative: boolean, swapped: boolean): number {
	if (!alternative) {
		return swapped ? (pad + 32) & 63 : pad;
	}
	const half = swapped ? 1 - (pad & 1) : pad & 1;
	return half * 32 + (pad >> 1);
}

export class BaseHalfBoardSsd1306 {
	/** Its memory, a byte for 8 rows of a segment, by its page and its segment. */
	private readonly memory = new Uint8Array(PAGES * BASEHALF_BOARD_DISPLAY_COLUMNS);
	private on = false;
	private contrast = 0x7f;
	private entire = false;
	private inverse = false;
	/** Its addressing mode: 0 horizontal, 1 vertical, 2 page. */
	private mode = 2;
	private columnStart = 0;
	private columnEnd = 127;
	private pageStart = 0;
	private pageEnd = 7;
	private column = 0;
	private page = 0;
	/** Page mode's start column, which its column goes back to after its last. */
	private pageColumn = 0;
	private startLine = 0;
	private segmentRemap = false;
	private scanRemap = false;
	private multiplex = 63;
	private offset = 0;
	private alternative = true;
	private swapped = false;
	/** Whether its charge pump is enabled (8Dh). */
	private pumpOn = false;
	/** The command whose parameters are coming, with those that came. */
	private command: number | undefined;
	private readonly parameters: number[] = [];
	/** Over I2C: whether the next byte is a control byte, and what the bytes after one are. */
	private control = true;
	private stream = false;
	private dataNext = false;
	private version = 0;
	private commands = 0;
	private data = 0;
	/** Whether it was ever turned on, and when a scroll was turned on. */
	private everOn = false;
	private scrolled: number | undefined;
	private powered = false;
	private at = 0;

	/**
	 * @param rows The rows of its panel: 64, wired for the alternative configuration of its COM pins, or 32, wired sequentially.
	 * @param panelPump Whether its panel takes its voltage from the chip's own charge pump.
	 */
	constructor(readonly name: string, readonly rows: 64 | 32, readonly panelPump: boolean) { }

	/** Its power came: its memory 0, as a chip's working memory is in a run, and its settings at their reset. */
	powerUp(): void {
		this.powered = true;
		this.memory.fill(0);
		this.reset();
	}

	powerDown(): void {
		this.powered = false;
		this.version++;
	}

	/** Its settings at their reset (pp. 28-32, 8.5): off, its contrast 7Fh, page mode, its whole memory, no remap, 64 rows, the alternative COM pins, its pump off. Its memory stays. */
	reset(): void {
		this.on = false;
		this.contrast = 0x7f;
		this.entire = false;
		this.inverse = false;
		this.mode = 2;
		this.columnStart = 0;
		this.columnEnd = 127;
		this.pageStart = 0;
		this.pageEnd = 7;
		this.column = 0;
		this.page = 0;
		this.pageColumn = 0;
		this.startLine = 0;
		this.segmentRemap = false;
		this.scanRemap = false;
		this.multiplex = 63;
		this.offset = 0;
		this.alternative = true;
		this.swapped = false;
		this.pumpOn = false;
		this.command = undefined;
		this.parameters.length = 0;
		this.control = true;
		this.version++;
	}

	/** The time of the bytes that come, for what the report says of them. */
	time(at: number): void {
		this.at = at;
	}

	// --- its buses

	/** An I2C transfer to its address begins: its first byte is a control byte (p. 20). */
	i2cBegin(): void {
		this.control = true;
		this.stream = false;
	}

	/**
	 * A byte over I2C: a control byte, whose Co bit 0 makes every byte after
	 * it of the transfer a command or data by its D/C# bit, and whose Co bit 1
	 * makes the next byte so, a control byte coming after it (p. 20).
	 */
	i2cWrite(byte: number): void {
		if (this.control) {
			this.dataNext = (byte & 0x40) !== 0;
			this.stream = (byte & 0x80) === 0;
			this.control = false;
			return;
		}
		this.take(byte, this.dataNext);
		if (!this.stream) {
			this.control = true;
		}
	}

	/** A byte over SPI, a command or data by `DC` at its last bit (p. 17). */
	take(byte: number, data: boolean): void {
		if (!this.powered) {
			return;
		}
		if (data) {
			this.write(byte);
			return;
		}
		if (this.command !== undefined) {
			this.parameters.push(byte);
			if (this.parameters.length === parametersOf(this.command)) {
				const command = this.command;
				this.command = undefined;
				this.carryOut(command, this.parameters.splice(0));
			}
			return;
		}
		this.commands++;
		if (parametersOf(byte) > 0) {
			this.command = byte;
			return;
		}
		this.carryOut(byte, []);
	}

	/** A byte of data into its memory at its column and page, which move by its addressing mode (pp. 34-36). */
	private write(byte: number): void {
		this.data++;
		const segment = this.segmentRemap ? 127 - this.column : this.column;
		const at = this.page * BASEHALF_BOARD_DISPLAY_COLUMNS + segment;
		if (this.memory[at] !== byte) {
			this.memory[at] = byte;
			this.version++;
		}
		if (this.mode === 2) {
			this.column = this.column >= 127 ? this.pageColumn : this.column + 1;
		} else if (this.mode === 0) {
			if (this.column >= this.columnEnd) {
				this.column = this.columnStart;
				this.page = this.page >= this.pageEnd ? this.pageStart : this.page + 1;
			} else {
				this.column++;
			}
		} else {
			if (this.page >= this.pageEnd) {
				this.page = this.pageStart;
				this.column = this.column >= this.columnEnd ? this.columnStart : this.column + 1;
			} else {
				this.page++;
			}
		}
	}

	private carryOut(command: number, parameters: readonly number[]): void {
		const [a = 0, b = 0] = parameters;
		if (command <= 0x0f) {
			this.pageColumn = (this.pageColumn & 0x70) | command;
			this.column = this.pageColumn;
		} else if (command <= 0x1f) {
			this.pageColumn = ((command & 0x07) << 4) | (this.pageColumn & 0x0f);
			this.column = this.pageColumn;
		} else if (command >= 0x40 && command <= 0x7f) {
			this.startLine = command & 0x3f;
		} else if (command >= 0xb0 && command <= 0xb7) {
			this.page = command & 0x07;
		} else {
			switch (command) {
				case 0x81: this.contrast = a; break;
				case 0xa4: case 0xa5: this.entire = command === 0xa5; break;
				case 0xa6: case 0xa7: this.inverse = command === 0xa7; break;
				case 0xae: case 0xaf:
					this.on = command === 0xaf;
					this.everOn ||= this.on;
					break;
				// 11b is no mode (p. 30): it is taken and changes nothing.
				case 0x20: if ((a & 3) !== 3) { this.mode = a & 3; } break;
				case 0x21: this.columnStart = a & 0x7f; this.columnEnd = b & 0x7f; this.column = this.columnStart; break;
				case 0x22: this.pageStart = a & 0x07; this.pageEnd = b & 0x07; this.page = this.pageStart; break;
				case 0xa0: case 0xa1: this.segmentRemap = command === 0xa1; break;
				// 0 to 14 are no ratio (p. 31): taken and changing nothing.
				case 0xa8: if ((a & 0x3f) >= 15) { this.multiplex = a & 0x3f; } break;
				case 0xc0: case 0xc8: this.scanRemap = command === 0xc8; break;
				case 0xd3: this.offset = a & 0x3f; break;
				case 0xda: this.alternative = (a & 0x10) !== 0; this.swapped = (a & 0x20) !== 0; break;
				case 0x8d:
					this.pumpOn = (a & 0x04) !== 0;
					break;
				case 0x2f: this.scrolled ??= this.at; break;
				default: break;
			}
		}
		this.version++;
	}

	/** Whether its panel lacks its voltage: one that takes it from the chip's own charge pump while the pump is off. */
	private get pumpLacking(): boolean {
		return this.panelPump && !this.pumpOn;
	}

	// --- what it shows

	/** Whether its panel lights now: it has power, it is on, and its panel has its voltage. */
	get lit(): boolean {
		return this.powered && this.on && !this.pumpLacking;
	}

	/** Its panel's pixels now (pp. 37-42): its rows scanned from its start line, put on its COM outputs, and those on the panel's rows by their wiring. */
	now(): IBaseHalfBoardDisplayNow {
		const pages = new Uint8Array((this.rows / 8) * BASEHALF_BOARD_DISPLAY_COLUMNS);
		if (this.lit) {
			const count = this.multiplex + 1;
			// The panel of 64 rows is wired for the alternative configuration, the reset's; that of 32 sequentially.
			const wiredAlternative = this.rows === ROWS;
			for (let row = 0; row < this.rows; row++) {
				const com = comOfPad(padOf(row, wiredAlternative, false), this.alternative, this.swapped);
				const scan = this.scanRemap ? ((count - 1 - com + this.offset) % ROWS + ROWS) % ROWS : (com + this.offset) & (ROWS - 1);
				if (scan >= count) {
					continue;
				}
				const memoryRow = (this.startLine + scan) & (ROWS - 1);
				const page = memoryRow >> 3, bit = memoryRow & 7;
				// Seen as modules mount their panel: its last row at the top and its last segment at the left.
				const seen = this.rows - 1 - row;
				const out = (seen >> 3) * BASEHALF_BOARD_DISPLAY_COLUMNS, outBit = 1 << (seen & 7);
				for (let segment = 0; segment < BASEHALF_BOARD_DISPLAY_COLUMNS; segment++) {
					const set = ((this.memory[page * BASEHALF_BOARD_DISPLAY_COLUMNS + segment] >> bit) & 1) === 1;
					if (this.entire || set !== this.inverse) {
						pages[out + BASEHALF_BOARD_DISPLAY_COLUMNS - 1 - segment] |= outBit;
					}
				}
			}
		}
		return { rows: this.rows, pages, strength: this.contrast / 255, version: this.version };
	}

	report(bus: 'i2c' | 'spi', address: number | undefined): IBaseHalfBoardRunDisplay {
		const pixels = baseHalfBoardDisplayPixels(this.now());
		const notes: string[] = [];
		if (!this.everOn) {
			notes.push(`"${this.name}" was never turned on (AFh), so its panel stayed dark.`);
		} else if (this.powered && this.on && this.pumpLacking) {
			notes.push(`"${this.name}" is on and its charge pump is off, so its panel is dark: a panel that takes its voltage from the chip's own charge pump lights only after 8Dh, 14h, which the SSD1306's application note asks before AFh.`);
		}
		if (this.scrolled !== undefined) {
			notes.push(`"${this.name}" had a scroll turned on (2Fh) at ${this.scrolled} s, which a run does not move: it shows its memory as it stands.`);
		}
		return {
			bus, ...address !== undefined ? { address } : {},
			on: this.powered && this.on, lit: this.lit, contrast: this.contrast, pixels, commands: this.commands, data: this.data,
			...notes.length > 0 ? { note: notes.join(' ') } : {}
		};
	}
}

/** How many pixels of a panel are lit. */
export function baseHalfBoardDisplayPixels(shown: IBaseHalfBoardDisplayNow): number {
	let pixels = 0;
	for (const byte of shown.pages) {
		for (let bits = byte; bits; bits &= bits - 1) {
			pixels++;
		}
	}
	return pixels;
}

/**
 * The light of a lit pixel at its full strength, as the board view, the
 * schematic, the world view, and a picture of a run draw a panel (D207,
 * D214): the panel's white. A panel's own picture draws its pixels white.
 */
export const BASEHALF_BOARD_DISPLAY_WHITE: readonly [number, number, number] = [236, 242, 248];

/**
 * The colour of each pixel of a panel as the world view and a picture of a
 * run draw it (D214): red, green, and blue, row by row from its top, a lit
 * pixel the panel's white at the strength of its contrast and a dark one
 * black.
 */
export function baseHalfBoardDisplayPixelColors(shown: IBaseHalfBoardDisplayNow): Uint8Array {
	const colors = new Uint8Array(BASEHALF_BOARD_DISPLAY_COLUMNS * shown.rows * 3);
	const lit = BASEHALF_BOARD_DISPLAY_WHITE.map(channel => Math.round(channel * shown.strength));
	for (let row = 0; row < shown.rows; row++) {
		for (let column = 0; column < BASEHALF_BOARD_DISPLAY_COLUMNS; column++) {
			if ((shown.pages[(row >> 3) * BASEHALF_BOARD_DISPLAY_COLUMNS + column] >> (row & 7)) & 1) {
				colors.set(lit, (row * BASEHALF_BOARD_DISPLAY_COLUMNS + column) * 3);
			}
		}
	}
	return colors;
}

/** The side of a pixel of a display's picture, in pixels of the picture (D207). */
export const BASEHALF_BOARD_DISPLAY_PICTURE_PIXEL = 4;

/**
 * A picture of a display's panel (docs/specs/board-running.md, "The command
 * for agents", D207): each pixel a square of four pixels a side, a lit one
 * white at the strength of its contrast and a dark one black, opaque.
 */
export function drawBaseHalfBoardDisplayPicture(shown: IBaseHalfBoardDisplayNow): { readonly width: number; readonly height: number; readonly pixels: Uint8ClampedArray } {
	const side = BASEHALF_BOARD_DISPLAY_PICTURE_PIXEL;
	const width = BASEHALF_BOARD_DISPLAY_COLUMNS * side, height = shown.rows * side;
	const pixels = new Uint8ClampedArray(width * height * 4);
	const lit = Math.round(255 * shown.strength);
	for (let row = 0; row < shown.rows; row++) {
		for (let column = 0; column < BASEHALF_BOARD_DISPLAY_COLUMNS; column++) {
			const on = (shown.pages[(row >> 3) * BASEHALF_BOARD_DISPLAY_COLUMNS + column] >> (row & 7)) & 1;
			const value = on ? lit : 0;
			for (let y = 0; y < side; y++) {
				let at = ((row * side + y) * width + column * side) * 4;
				for (let x = 0; x < side; x++, at += 4) {
					pixels[at] = value;
					pixels[at + 1] = value;
					pixels[at + 2] = value;
					pixels[at + 3] = 255;
				}
			}
		}
	}
	return { width, height, pixels };
}
