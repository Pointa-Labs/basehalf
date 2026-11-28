/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The microcontroller of a board that is run (docs/specs/board-running.md, "The
// engine and what ships"). avr8js gives the instruction set and the parts of a chip:
// ports, timers, a serial port. Which of them a chip has, and at which addresses, is
// the table of each chip here, written from the chip's data sheet.

import { ATtinyTimer1, AVRIOPort, type AVRPortConfig, AVRTimer, type AVRTimerConfig, AVRUSART, CPU, PinState, attinyTimer1Config, avrInstruction, portBConfig, portCConfig, portDConfig, timer0Config, timer1Config, timer2Config, usart0Config } from 'avr8js';
import type { BaseHalfBoardChipKind, BaseHalfBoardPinState } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardChip, IBaseHalfBoardChipEvents } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';

/** What a chip is made of: its memory, its ports by their letter, and what else is built on its processor. */
interface IChipTable {
	/** The bytes of its program memory. */
	readonly flash: number;
	/** The bytes of its working memory. */
	readonly memory: number;
	readonly ports: Readonly<Record<string, { readonly config: AVRPortConfig; readonly pins: number }>>;
	/** Builds the timers and the serial port, and answers with the serial port when the chip has one. */
	readonly build: (cpu: CPU, clock: number) => { readonly usart: AVRUSART; readonly pin: string } | undefined;
}

// The ATtiny85's port B, by its data sheet: the registers at 0x36 to 0x38, the pin
// change interrupt in GIMSK and GIFR at bit 5 with its mask at 0x35 and its vector at
// 2, and INT0 on PB2 with its sense in MCUCR, its bit 6 in GIMSK and GIFR, and its
// vector at 1. A vector of this chip is one word.
const attinyPortB: AVRPortConfig = {
	PIN: 0x36, DDR: 0x37, PORT: 0x38,
	pinChange: { PCIE: 5, PCICR: 0x5b, PCIFR: 0x5a, PCMSK: 0x35, pinChangeInterrupt: 0x2, mask: 0x3f, offset: 0 },
	externalInterrupts: [null, null, { EICR: 0x55, EIMSK: 0x5b, EIFR: 0x5a, index: 6, iscOffset: 0, interrupt: 0x1 }]
};

// The ATtiny85's timer 0: the 8-bit timer of the larger chips at this chip's
// addresses, with its flags and masks in the registers it shares with timer 1, its
// outputs on PB0 and PB1, and its outside clock on PB2.
const attinyTimer0: AVRTimerConfig = {
	...timer0Config,
	compAInterrupt: 0xa, compBInterrupt: 0xb, ovfInterrupt: 0x5,
	TIFR: 0x58, TIMSK: 0x59, OCRA: 0x49, OCRB: 0x48, TCNT: 0x52, TCCRA: 0x4a, TCCRB: 0x53,
	TOV: 0x02, OCFA: 0x10, OCFB: 0x08, TOIE: 0x02, OCIEA: 0x10, OCIEB: 0x08,
	compPortA: 0x38, compPinA: 0, compPortB: 0x38, compPinB: 1,
	externalClockPort: 0x38, externalClockPin: 2
};

const TABLES: Readonly<Record<BaseHalfBoardChipKind, IChipTable>> = {
	atmega328p: {
		flash: 0x8000,
		memory: 2048,
		ports: { B: { config: portBConfig, pins: 8 }, C: { config: portCConfig, pins: 7 }, D: { config: portDConfig, pins: 8 } },
		build: (cpu, clock) => {
			new AVRTimer(cpu, timer0Config);
			new AVRTimer(cpu, timer1Config);
			new AVRTimer(cpu, timer2Config);
			// The serial port sends on PD1.
			return { usart: new AVRUSART(cpu, usart0Config, clock), pin: 'PD1' };
		}
	},
	attiny85: {
		flash: 0x2000,
		memory: 512,
		ports: { B: { config: attinyPortB, pins: 6 } },
		build: cpu => {
			new AVRTimer(cpu, attinyTimer0);
			new ATtinyTimer1(cpu, attinyTimer1Config);
			return undefined;
		}
	}
};

/** The chip of a board with its firmware loaded, which tells the circuit what its pins do. */
export function makeChip(kind: BaseHalfBoardChipKind, clock: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip {
	const table = TABLES[kind];
	if (firmware.length > table.flash) {
		throw new Error(`The firmware is ${firmware.length} bytes, and the program memory of an ${kind} holds ${table.flash}.`);
	}
	// The program memory is words of two bytes, the lower first, and 0xff where nothing was written.
	const program = new Uint8Array(table.flash).fill(0xff);
	program.set(firmware);
	const cpu = new CPU(new Uint16Array(program.buffer), table.memory);

	const pins = new Map<string, { readonly port: AVRIOPort; readonly bit: number }>();
	for (const [letter, { config, pins: count }] of Object.entries(table.ports)) {
		const port = new AVRIOPort(cpu, config);
		const names: string[] = [];
		for (let bit = 0; bit < count; bit++) {
			pins.set(`P${letter}${bit}`, { port, bit });
			names.push(`P${letter}${bit}`);
		}
		port.addListener(() => events.pinsChanged());
		// The firmware reads the pins of a port through its input register.
		cpu.readHooks[config.PIN] = address => {
			events.read(names);
			return cpu.data[address];
		};
	}
	const serial = table.build(cpu, clock);
	if (serial) {
		serial.usart.onByteTransmit = byte => events.serial(serial.pin, serial.usart.baudRate, byte);
	}

	return {
		get cycles() {
			return cpu.cycles;
		},
		pins: [...pins.keys()],
		pin(name: string): BaseHalfBoardPinState {
			// The serial port holds its sending pin while it is on, which the port itself does not show.
			if (serial && name === serial.pin && serial.usart.txEnable) {
				return 'high';
			}
			const pin = pins.get(name);
			switch (pin?.port.pinState(pin.bit)) {
				case PinState.High: return 'high';
				case PinState.Low: return 'low';
				case PinState.InputPullUp: return 'pullup';
				default: return 'input';
			}
		},
		setInput(name: string, high: boolean): void {
			const pin = pins.get(name);
			pin?.port.setPin(pin.bit, high);
		},
		run(untilCycle: number): void {
			while (cpu.cycles < untilCycle) {
				avrInstruction(cpu);
				cpu.tick();
			}
		}
	};
}
