/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { encodeBaseHalfWorldPng } from '../../../basehalfWorlds/common/basehalfWorldPng.js';
import { IBaseHalfBoard, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardSchematicTextBox, IBaseHalfBoardSchematicSymbol } from '../../common/basehalfBoardSchematic.js';
import { layOutBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicLayout.js';
import { baseHalfBoardSchematicParts } from '../../common/basehalfBoardSchematicParts.js';
import { baseHalfBoardSchematicPictureSize, drawBaseHalfBoardSchematicPicture } from '../../common/basehalfBoardSchematicPicture.js';
import { checkBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicRules.js';

/**
 * A library of footprints for these tests: `pushbutton` and `crystal4` are
 * four pads, numbered as the library numbers the tactile switch of 6 mm and
 * the crystal of four pads; a name of a family of pins (`pinrow3`,
 * `tqfp32`) is so many pads in a row; any other name two.
 */
function footprints(name: string): IBaseHalfBoardFootprint {
	const counted = /^(?:pinrow|tqfp)(\d+)$/.exec(name);
	const count = name === 'pushbutton' || name === 'crystal4' ? 4 : counted ? Number(counted[1]) : 2;
	const pads = Array.from({ length: count }, (_, index) => ({ pin: String(index + 1), at: [index * 2, 0] as const, size: [1, 1] as const, round: 0, rotate: 0, drill: undefined, corners: undefined }));
	return { pads, holes: [], lines: [], body: undefined, overEdge: false };
}

/** The pins of an ATmega328P in its TQFP of 32 pins. */
const ATMEGA328P_PINS = {
	PD3: 1, PD4: 2, GND: [3, 5, 21], VCC: [4, 6], XTAL1: 7, XTAL2: 8, PD5: 9, PD6: 10, PD7: 11, PB0: 12, PB1: 13, PB2: 14, PB3: 15, PB4: 16,
	PB5: 17, AVCC: 18, ADC6: 19, AREF: 20, ADC7: 22, PC0: 23, PC1: 24, PC2: 25, PC3: 26, PC4: 27, PC5: 28, RESET: 29, PD0: 30, PD1: 31, PD2: 32
};

/**
 * A microcontroller with what the schematic drew wrong before D195: a
 * crystal of four pads whose case pads are on the ground; a push button of
 * four pads whose run joins pins 1 and 3, its pads 2 and 4 left open; one of
 * no model whose two pairs are each on one net; a servo; and two analog
 * sensors, a distance sensor and an accelerometer of three outputs.
 */
interface IBoardJson {
	readonly parts: { name: string; pins?: Record<string, number>; model?: unknown }[];
	readonly nets: { name: string; pins: string[] }[];
	open: string[];
}

/** The board's file, changed by `change` where it is given. */
function boardText(change?: (board: IBoardJson) => void): string {
	const board = structuredClone(SYMBOLS_BOARD) as unknown as IBoardJson;
	change?.(board);
	return JSON.stringify(board, undefined, '\t');
}

const SYMBOLS_BOARD = {
	board: 1,
	outline: { rect: [80, 60] },
	parts: [
		{ name: 'J1', footprint: 'pinrow2', at: [-35, 20], value: '5V in', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
		{ name: 'U1', footprint: 'tqfp32', at: [0, 0], value: 'ATmega328P-AU', pins: ATMEGA328P_PINS, model: { is: 'atmega328p', clock: 16000000 } },
		{ name: 'Y1', footprint: 'crystal4', at: [-10, 5], value: '16MHz' },
		{ name: 'C1', footprint: '0603', at: [-12, 8], value: '22pF' },
		{ name: 'C2', footprint: '0603', at: [-8, 8], value: '22pF' },
		{ name: 'SW1', footprint: 'pushbutton', at: [20, 10], value: 'START', model: { is: 'button', between: [1, 3] } },
		{ name: 'SW2', footprint: 'pushbutton', at: [20, -10], value: '6x6 tactile' },
		{ name: 'S1', footprint: 'pinrow3', at: [25, 0], value: 'SG90', pins: { SIG: 1, VCC: 2, GND: 3 }, model: { is: 'servo' } },
		// Each sensor with its own figures, as the engine knows none by its name (D196).
		{ name: 'U2', footprint: 'pinrow3', at: [-20, -15], value: 'GP2Y0A41SK0F', pins: { VCC: 1, GND: 2, OUT: 3 }, model: { is: 'sensor', senses: 'distance', curve: [[40, 2.72], [300, 0.43]] } },
		{ name: 'U3', footprint: 'pinrow5', at: [-20, 15], value: 'ADXL335', pins: { VCC: 1, GND: 2, XOUT: 3, YOUT: 4, ZOUT: 5 }, model: { is: 'sensor', senses: 'acceleration', curve: [[-3.6, 0.42], [3.6, 2.58]], supply: 3, outputs: ['XOUT', 'YOUT', 'ZOUT'] } }
	],
	nets: [
		{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U1.AVCC', 'S1.VCC', 'U2.VCC', 'U3.VCC'] },
		{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'Y1.2', 'Y1.4', 'C1.2', 'C2.2', 'SW1.3', 'SW2.3', 'SW2.4', 'S1.GND', 'U2.GND', 'U3.GND'] },
		{ name: 'XTAL1', pins: ['U1.XTAL1', 'Y1.1', 'C1.1'] },
		{ name: 'XTAL2', pins: ['U1.XTAL2', 'Y1.3', 'C2.1'] },
		{ name: 'START', pins: ['U1.PD2', 'SW1.1'] },
		{ name: 'KEY', pins: ['U1.PD3', 'SW2.1', 'SW2.2'] },
		{ name: 'SERVO', pins: ['U1.PB1', 'S1.SIG'] },
		{ name: 'EYE', pins: ['U1.PC0', 'U2.OUT'] },
		{ name: 'TILT_X', pins: ['U1.PC1', 'U3.XOUT'] },
		{ name: 'TILT_Y', pins: ['U1.PC2', 'U3.YOUT'] }
	],
	open: ['SW1.2', 'SW1.4', 'U3.ZOUT']
};

/** The board as read: its two sensors are known parts, a distance sensor and an accelerometer, whose models say what each senses, which their symbols mark. */
function read(text: string): IBaseHalfBoard {
	const reading = readBaseHalfBoard(text, footprints);
	assert.deepStrictEqual(reading.errors, undefined);
	return reading.board!;
}

suite('BaseHalf boards: the schematic\'s symbols of buttons and crystals of four pads, a servo, and sensors (D195)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('a part of four pads has the pads it joins inside drawn as one pin: a push button\'s two ends, and a crystal\'s case', () => {
		const { parts } = baseHalfBoardSchematicParts(read(boardText()));
		const of = (name: string) => parts.find(part => part.name === name)!;
		const pins = (name: string) => of(name).pins.map(pin => [pin.pin, pin.numbers.join(','), pin.net ?? null]);
		assert.deepStrictEqual([of('Y1').is, of('SW1').is, of('SW2').is, of('S1').is, of('U2').is, of('U3').is], ['crystal', 'push button', 'push button', 'servo', 'sensor', 'sensor']);
		// The crystal on pads 1 and 3, its case pads 2 and 4 on the ground, one pin.
		assert.deepStrictEqual(pins('Y1'), [['Y1.1', '1', 'XTAL1'], ['Y1.2', '2,4', 'GND'], ['Y1.3', '3', 'XTAL2']]);
		// The run joins 1 and 3: the ends are 1 with 2, and 3 with 4, of which 2 and 4 are left open.
		assert.deepStrictEqual(pins('SW1'), [['SW1.1', '1,2', 'START'], ['SW1.3', '3,4', 'GND']]);
		// Of no model: the tactile switch's pairs, each on one net.
		assert.deepStrictEqual(pins('SW2'), [['SW2.1', '1,2', 'KEY'], ['SW2.3', '3,4', 'GND']]);
	});

	test('a button whose run joins two pins of one pair has its ends parted otherwise, and one whose joined pins are on two nets keeps its four pins', () => {
		// Joined 1 and 2 by the run, 2 on the ground and 3 open: the ends are 1 with 4, and 2 with 3.
		const between = read(boardText(board => {
			board.parts.find(part => part.name === 'SW1')!.model = { is: 'button', between: [1, 2] };
			board.nets.find(net => net.name === 'GND')!.pins = board.nets.find(net => net.name === 'GND')!.pins.map(pin => pin === 'SW1.3' ? 'SW1.2' : pin);
			board.open = board.open.map(pin => pin === 'SW1.2' ? 'SW1.3' : pin);
		}));
		const sw1 = baseHalfBoardSchematicParts(between).parts.find(part => part.name === 'SW1')!;
		assert.deepStrictEqual(sw1.pins.map(pin => [pin.pin, pin.numbers.join(','), pin.net ?? null]), [['SW1.1', '1,4', 'START'], ['SW1.2', '2,3', 'GND']]);
		// Pads 3 and 4, joined inside, on two nets: the drawing shows the file as it is, four pins in a box.
		const apart = read(boardText(board => {
			board.nets.find(net => net.name === 'GND')!.pins = board.nets.find(net => net.name === 'GND')!.pins.filter(pin => pin !== 'SW2.4');
			board.nets.push({ name: 'OTHER', pins: ['SW2.4', 'U1.PD4'] });
		}));
		const sw2 = baseHalfBoardSchematicParts(apart).parts.find(part => part.name === 'SW2')!;
		assert.deepStrictEqual(sw2.pins.length, 4, JSON.stringify(sw2.pins));
	});

	test('the button stands in its pin\'s wire as a switch to the ground, the crystal across its two pins with its case to the ground, and the layout holds to its rules', () => {
		const schematic = layOutBaseHalfBoardSchematic(read(boardText()));
		assert.deepStrictEqual(checkBaseHalfBoardSchematic(schematic), []);
		const symbol = (part: string) => schematic.symbols.find(each => each.part === part)!;
		const texts = (each: IBaseHalfBoardSchematicSymbol) => each.shapes.flatMap(shape => shape.kind === 'text' ? [shape.text] : []);
		// A switch of two ends, each end showing its two pads' numbers, its ground end with its flag.
		for (const name of ['SW1', 'SW2']) {
			const button = symbol(name);
			assert.ok(button.contact && button.pins.length === 2, name);
			assert.ok(texts(button).includes('1,2') && texts(button).includes('3,4'), JSON.stringify(texts(button)));
			const ground = button.pins.find(pin => pin.net === 'GND')!;
			assert.ok(schematic.flags.some(flag => flag.pin === ground.pin && flag.kind === 'ground'), name);
		}
		// The crystal: its two ends across, its case pointing down to its ground flag, numbered 2,4.
		const crystal = symbol('Y1');
		const kase = crystal.pins.find(pin => pin.numbers.join(',') === '2,4')!;
		assert.deepStrictEqual([crystal.pins.length, kase.direction], [3, 'down']);
		assert.ok(schematic.flags.some(flag => flag.pin === kase.pin && flag.kind === 'ground'));
	});

	test('a servo is a box with its arm and the arc of its travel, its three wires named, and no motor\'s M', () => {
		const servo = layOutBaseHalfBoardSchematic(read(boardText())).symbols.find(each => each.part === 'S1')!;
		const texts = servo.shapes.flatMap(shape => shape.kind === 'text' ? [`${shape.role}:${shape.text}`] : []);
		assert.ok(['pin name:SIG', 'pin name:VCC', 'pin name:GND', 'name:S1', 'value:SG90'].every(text => texts.includes(text)), JSON.stringify(texts));
		assert.ok(!texts.includes('sign:M'), JSON.stringify(texts));
		// Its arc of travel with an arrow at each end, inside its box; its signal to the left, its supply up, and its ground down.
		assert.deepStrictEqual([servo.shapes.filter(shape => shape.kind === 'arc').length, servo.shapes.filter(shape => shape.kind === 'polygon' && shape.fill).length], [1, 2]);
		assert.deepStrictEqual(servo.pins.map(pin => [pin.name, pin.direction]), [['SIG', 'left'], ['VCC', 'up'], ['GND', 'down']]);
		// The run writes its angle where its symbol keeps the room.
		assert.ok(servo.motor);
	});

	test('a sensor is a box with its supply on top, its ground below, its outputs on the right, and the mark of what it senses', () => {
		const schematic = layOutBaseHalfBoardSchematic(read(boardText()));
		const sides = (part: string) => {
			const pins = schematic.symbols.find(symbol => symbol.part === part)!.pins;
			const of = (direction: string) => pins.filter(pin => pin.direction === direction).sort((one, other) => one.at[1] - other.at[1] || one.at[0] - other.at[0]).map(pin => pin.name);
			return { left: of('left'), right: of('right'), up: of('up'), down: of('down') };
		};
		assert.deepStrictEqual(sides('U2'), { left: [], right: ['OUT'], up: ['VCC'], down: ['GND'] });
		assert.deepStrictEqual(sides('U3'), { left: [], right: ['XOUT', 'YOUT', 'ZOUT'], up: ['VCC'], down: ['GND'] });
		// The marks lie within the boxes, clear of their texts: a distance between two bars, an acceleration's arrow and its g.
		for (const part of ['U2', 'U3']) {
			const box = schematic.symbols.find(symbol => symbol.part === part)!;
			const marks = box.shapes.filter(shape => shape.kind === 'polygon' && shape.fill);
			assert.ok(marks.length >= 1 && marks.every(mark => mark.kind === 'polygon' && mark.points.every(point => point[0] > box.body[0] && point[0] < box.body[2] && point[1] > box.body[1] && point[1] < box.body[3])), part);
		}
		assert.ok(schematic.symbols.find(symbol => symbol.part === 'U3')!.shapes.some(shape => shape.kind === 'text' && shape.role === 'sign' && shape.text === 'g'));
	});

	test('a display keeps room in its box for its panel, under its title and between its pins\' names, of its panel\'s shape (D207)', () => {
		const withDisplays = boardText(board => {
			const displays: (IBoardJson['parts'][number] & { readonly footprint: string; readonly at: number[]; readonly value: string })[] = [
				{ name: 'U5', footprint: 'pinrow4', at: [30, 20], value: 'SSD1306 128x64', pins: { GND: 1, VCC: 2, SCL: 3, SDA: 4 }, model: { is: 'ssd1306', bus: 'i2c', address: 60 } },
				{ name: 'U6', footprint: 'pinrow7', at: [30, -20], value: 'SSD1306 128x32', pins: { GND: 1, VCC: 2, SCK: 3, MOSI: 4, RES: 5, DC: 6, CS: 7 }, model: { is: 'ssd1306', bus: 'spi', rows: 32 } }
			];
			board.parts.push(...displays);
			board.nets.find(net => net.name === '5V')!.pins.push('U5.VCC', 'U6.VCC');
			board.nets.find(net => net.name === 'GND')!.pins.push('U5.GND', 'U6.GND');
			board.nets.push({ name: 'SDA', pins: ['U1.PC4', 'U5.SDA'] }, { name: 'SCL', pins: ['U1.PC5', 'U5.SCL'] }, { name: 'MOSI', pins: ['U1.PB3', 'U6.MOSI'] }, { name: 'SCK', pins: ['U1.PB5', 'U6.SCK'] },
				{ name: 'CS', pins: ['U1.PB2', 'U6.CS'] }, { name: 'DC', pins: ['U1.PB0', 'U6.DC'] }, { name: 'RES', pins: ['U1.PD4', 'U6.RES'] });
		});
		const schematic = layOutBaseHalfBoardSchematic(read(withDisplays));
		for (const [part, shape] of [['U5', 2], ['U6', 4]] as const) {
			const symbol = schematic.symbols.find(each => each.part === part)!;
			const [left, top, right, bottom] = symbol.panel!;
			// Six steps wide, of its panel's shape, inside its box.
			assert.deepStrictEqual([Math.round((right - left) * 1000) / 1000, Math.round((right - left) / (bottom - top) * 1000) / 1000], [6, shape], part);
			assert.ok(left > symbol.body[0] && right < symbol.body[2] && top > symbol.body[1] && bottom < symbol.body[3], part);
			// Clear of every text of the symbol: its name, its value, and its pins' names.
			const texts = symbol.shapes.flatMap(each => each.kind === 'text' ? [each] : []);
			assert.ok(texts.some(text => text.role === 'name' && text.text === part));
			for (const text of texts) {
				const box = baseHalfBoardSchematicTextBox(text.text, text.at, text.size, text.align);
				assert.ok(box[2] <= left || box[0] >= right || box[3] <= top || box[1] >= bottom, `${part}: ${text.text}`);
			}
		}
		assert.strictEqual(schematic.symbols.find(each => each.part === 'U1')!.panel, undefined);
	});

	test('a crystal of four pads named by the file has its case pins joined too, and the same board gives the same picture', () => {
		const renamed: Record<string, string> = { 'Y1.1': 'Y1.X1', 'Y1.2': 'Y1.G1', 'Y1.3': 'Y1.X2', 'Y1.4': 'Y1.G2' };
		const named = boardText(board => {
			board.parts.find(part => part.name === 'Y1')!.pins = { X1: 1, G1: 2, X2: 3, G2: 4 };
			board.nets.forEach(net => net.pins = net.pins.map(pin => renamed[pin] ?? pin));
		});
		const crystal = baseHalfBoardSchematicParts(read(named)).parts.find(part => part.name === 'Y1')!;
		assert.deepStrictEqual(crystal.pins.map(pin => [pin.pin, pin.numbers.join(','), pin.net ?? null]), [['Y1.X1', '1', 'XTAL1'], ['Y1.G1', '2,4', 'GND'], ['Y1.X2', '3', 'XTAL2']]);
		const lay = () => layOutBaseHalfBoardSchematic(read(boardText()));
		const one = lay(), other = lay();
		assert.deepStrictEqual(other, one);
		const size = baseHalfBoardSchematicPictureSize(one);
		const [first, second] = [one, other].map(schematic => encodeBaseHalfWorldPng(drawBaseHalfBoardSchematicPicture(schematic, { width: size[0], height: size[1] })));
		assert.ok(first.length === second.length && first.every((byte, index) => byte === second[index]));
	});
});
