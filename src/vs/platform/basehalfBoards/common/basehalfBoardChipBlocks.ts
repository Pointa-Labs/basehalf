/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardChipKind } from './basehalfBoardCircuit.js';

/**
 * What each chip a board runs is, beside its pins: what the run runs of it,
 * each of its blocks that the run does not run with the registers by which
 * firmware uses that block, and the figures of its EEPROM and its watchdog
 * by its data sheet (docs/specs/board-running.md, "What a chip does of
 * itself", D212). A chip is described by data, so that a chip described later
 * says its own: the adapters of the board engine read this, and the run says
 * a block beside the chip at the first write that uses it.
 *
 * The documents, by the letters the specification uses: A, Microchip
 * DS40002061B, the ATmega328P's data sheet; T, Atmel 2586Q-AVR-08/2013, the
 * ATtiny85's; M, Microchip DS40002211A, the ATmega2560's; R, Raspberry Pi
 * Ltd's RP2040 Datasheet, release 13. The addresses of the AVR chips are
 * those of their data space (an I/O address and 0x20), as the register
 * summaries and avr-libc's headers give them.
 */

/**
 * A register by which firmware uses a block: by its name and its address
 * in the chip's map. A write uses the block where it sets one of `bits` (any
 * bit where none are given), or where the bits of `mask` hold one of
 * `values`. A write that turns a block off is no use of it, so the bits that
 * do that are left out.
 */
export interface IBaseHalfBoardChipRegister {
	readonly name: string;
	readonly at: number;
	readonly bits?: number;
	readonly mask?: number;
	readonly values?: readonly number[];
}

/** A block of a chip that the run does not run: its name in the report, what of it is not run, and its registers. */
export interface IBaseHalfBoardChipBlock {
	readonly block: string;
	readonly says: string;
	readonly registers: readonly IBaseHalfBoardChipRegister[];
}

/**
 * An AVR chip's EEPROM by its data sheet: its bytes, its four registers by
 * their data addresses, the bits of EEARH that address it, the word address
 * of its ready interrupt's vector, and the time of each of its modes in
 * seconds: a byte erased and written at once, erased, and written.
 */
export interface IBaseHalfBoardChipEeprom {
	readonly bytes: number;
	readonly EEARH: number;
	readonly EEARL: number;
	readonly EEDR: number;
	readonly EECR: number;
	readonly high: number;
	readonly vector: number;
	readonly seconds: { readonly both: number; readonly erase: number; readonly write: number };
}

/**
 * An AVR chip's watchdog by its data sheet: its control register (WDTCSR,
 * the ATtiny85's WDTCR) and MCUSR by their data addresses, the bits MCUSR
 * has, the word address of its interrupt's vector, its oscillator's typical
 * frequency at 25 degrees C and 5 V from its data sheet's curve, and when its
 * interrupt and reset mode clears WDIE: when the interrupt is taken, or at
 * the time-out.
 */
export interface IBaseHalfBoardChipWatchdog {
	readonly control: number;
	readonly MCUSR: number;
	readonly flags: number;
	readonly vector: number;
	readonly hertz: number;
	readonly clearsEnable: 'taken' | 'time-out';
}

export interface IBaseHalfBoardChipDescription {
	/** What the run runs of the chip, in words. */
	readonly runs: string;
	readonly notRun: readonly IBaseHalfBoardChipBlock[];
	readonly eeprom?: IBaseHalfBoardChipEeprom;
	readonly watchdog?: IBaseHalfBoardChipWatchdog;
}

/** Whether a write of a value to a register uses the block it is of. */
export function baseHalfBoardBlockUsed(register: IBaseHalfBoardChipRegister, value: number): boolean {
	if (register.values !== undefined) {
		return register.values.includes((value & (register.mask ?? 0xffffffff)) >>> 0);
	}
	return (value & (register.bits ?? 0xff)) !== 0;
}

/** MCUSR's flags of the AVR chips: a power-on, an external reset by RESET, a brown-out, and the watchdog (A section 11.9.1). */
export const BASEHALF_BOARD_MCUSR = { PORF: 0x01, EXTRF: 0x02, BORF: 0x04, WDRF: 0x08 } as const;

/** The modes of the EEPROM of the three AVR chips: 3.4 ms erased and written, 1.8 ms erased, 1.8 ms written (A Table 8-1, T Table 5-1, M Table 9-1). */
const EEPROM_SECONDS = { both: 0.0034, erase: 0.0018, write: 0.0018 };

/** What the ATmega328P and the ATmega2560 share of their blocks not run, at the same addresses. */
function megaBlocks(sleep: readonly IBaseHalfBoardChipRegister[], timers: readonly { readonly n: number; readonly TCCRB: number; readonly TIMSK: number }[], usarts: readonly { readonly n: number; readonly UCSRC: number }[], prr: readonly IBaseHalfBoardChipRegister[]): IBaseHalfBoardChipBlock[] {
	return [
		{ block: 'sleep', says: 'SLEEP goes on to the next instruction: no clock stops, and the chip waits for no interrupt', registers: sleep },
		{ block: 'power reduction', says: 'a block that PRR turns off goes on running, and drawing its current', registers: prr },
		{ block: 'clock prescaler', says: 'the chip runs at its board\'s clock whatever CLKPR divides it by', registers: [{ name: 'CLKPR', at: 0x61, bits: 0x8f }] },
		{ block: 'oscillator calibration', says: 'OSCCAL changes no clock: the chip runs at its board\'s clock', registers: [{ name: 'OSCCAL', at: 0x66 }] },
		{ block: 'analog comparator', says: 'the analog comparator compares nothing: ACO reads 0 and its interrupt never comes', registers: [{ name: 'ACSR', at: 0x50, bits: 0x4f }, { name: 'ADCSRB', at: 0x7b, bits: 0x40 }] },
		{ block: 'input capture', says: 'a timer takes no time from its capture pin: its capture flag and interrupt never come', registers: timers.flatMap(({ n, TCCRB, TIMSK }) => [{ name: `TCCR${n}B`, at: TCCRB, bits: 0xc0 }, { name: `TIMSK${n}`, at: TIMSK, bits: 0x20 }]) },
		{ block: 'timer 2 from its own crystal', says: 'timer 2 counts the chip\'s clock and not a crystal on TOSC1 and TOSC2', registers: [{ name: 'ASSR', at: 0xb6, bits: 0x60 }] },
		{ block: 'the measuring\'s auto trigger', says: 'a measurement starts only when the firmware sets ADSC', registers: [{ name: 'ADCSRA', at: 0x7a, bits: 0x20 }] },
		{ block: 'the USART\'s synchronous and SPI modes', says: 'a USART sends as an asynchronous serial port whatever UMSEL says', registers: usarts.map(({ n, UCSRC }) => ({ name: `UCSR${n}C`, at: UCSRC, bits: 0xc0 })) },
		{ block: 'the pull-ups\' disable', says: 'a pin\'s pull-up holds whatever PUD says', registers: [{ name: 'MCUCR', at: 0x55, bits: 0x10 }] },
		{ block: 'the interrupt vectors in the boot section', says: 'interrupts go to their vectors from address 0 whatever IVSEL says', registers: [{ name: 'MCUCR', at: 0x55, bits: 0x02 }] },
		{ block: 'writing the program memory', says: 'SPM writes nothing: the program memory keeps the firmware', registers: [{ name: 'SPMCSR', at: 0x57, bits: 0xbf }] }
	];
}

/** The RP2040's pads of its GPIO in its bank 0, by R's list of PADS_BANK0's registers: GPIO0 at 0x4001c004, each four bytes on, its DRIVE at bits 5 and 4. */
const RP2040_PADS = Array.from({ length: 30 }, (_, gpio) => ({ name: `PADS_BANK0 GPIO${gpio}`, at: 0x4001c004 + 4 * gpio, mask: 0x30, values: [0x00, 0x20, 0x30] }));
/** The word that puts the RP2040's crystal or its ring oscillator in its dormant state, "coma", by R's XOSC and ROSC DORMANT registers. */
const RP2040_DORMANT = 0x636f6d61;

export const BASEHALF_BOARD_CHIP_DESCRIPTIONS: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipDescription>> = {
	atmega328p: {
		runs: 'its three ports with their outside and pin change interrupts, its three timers with their outputs, its USART, its I2C and SPI hardware as the master, its measuring of voltages, its EEPROM, and its watchdog',
		// Sleep: SMCR's SE, and MCUCR's BODS and BODSE, which turn the brown-out detector off in sleep.
		notRun: megaBlocks([{ name: 'SMCR', at: 0x53, bits: 0x01 }, { name: 'MCUCR', at: 0x55, bits: 0x60 }], [{ n: 1, TCCRB: 0x81, TIMSK: 0x6f }], [{ n: 0, UCSRC: 0xc2 }], [{ name: 'PRR', at: 0x64, bits: 0xef }]),
		// A section 8.4 p. 29, section 8.6 p. 31, Table 8-1 p. 32, Table 12-6 p. 74 (vector 23).
		eeprom: { bytes: 1024, EEARH: 0x42, EEARL: 0x41, EEDR: 0x40, EECR: 0x3f, high: 0x03, vector: 0x2c, seconds: EEPROM_SECONDS },
		// A section 11.9 pp. 63-64, Table 12-6 p. 74 (vector 7), Fig. 31-367 p. 520.
		watchdog: { control: 0x60, MCUSR: 0x54, flags: 0x0f, vector: 0x0c, hertz: 114200, clearsEnable: 'taken' }
	},
	attiny85: {
		runs: 'port B with its outside and pin change interrupts, timer 0 with its outputs, timer 1 from the system clock, its measuring of voltages on its four pins, its EEPROM, and its watchdog',
		notRun: [
			{ block: 'sleep', says: 'SLEEP goes on to the next instruction: no clock stops, and the chip waits for no interrupt', registers: [{ name: 'MCUCR', at: 0x55, bits: 0xa4 }] },
			{ block: 'power reduction', says: 'a block that PRR turns off goes on running, and drawing its current', registers: [{ name: 'PRR', at: 0x40, bits: 0x0f }] },
			{ block: 'clock prescaler', says: 'the chip runs at its board\'s clock whatever CLKPR divides it by', registers: [{ name: 'CLKPR', at: 0x46, bits: 0x8f }] },
			{ block: 'oscillator calibration', says: 'OSCCAL changes no clock: the chip runs at its board\'s clock', registers: [{ name: 'OSCCAL', at: 0x51 }] },
			{ block: 'analog comparator', says: 'the analog comparator compares nothing: ACO reads 0 and its interrupt never comes', registers: [{ name: 'ACSR', at: 0x28, bits: 0x4b }, { name: 'ADCSRB', at: 0x23, bits: 0x40 }] },
			{ block: 'the USI', says: 'the universal serial interface shifts nothing: a bus made with it, I2C or SPI, is not run', registers: [{ name: 'USICR', at: 0x2d }] },
			{ block: 'timer 1 from its PLL', says: 'timer 1 counts the system clock and not the PLL of 64 MHz', registers: [{ name: 'PLLCSR', at: 0x47, bits: 0x86 }] },
			{ block: 'timer 1\'s dead time', says: 'timer 1\'s complementary outputs have no dead time between them', registers: [{ name: 'DTPS1', at: 0x43 }, { name: 'DT1A', at: 0x45 }, { name: 'DT1B', at: 0x44 }] },
			{ block: 'the measuring\'s auto trigger', says: 'a measurement starts only when the firmware sets ADSC', registers: [{ name: 'ADCSRA', at: 0x26, bits: 0x20 }] },
			{ block: 'the measuring\'s differential channels', says: 'a difference of two pins, with its gain, reads 0', registers: [{ name: 'ADMUX', at: 0x27, mask: 0x0f, values: [4, 5, 6, 7, 8, 9, 10, 11] }] },
			{ block: 'the pull-ups\' disable', says: 'a pin\'s pull-up holds whatever PUD says', registers: [{ name: 'MCUCR', at: 0x55, bits: 0x40 }] },
			{ block: 'writing the program memory', says: 'SPM writes nothing: the program memory keeps the firmware', registers: [{ name: 'SPMCSR', at: 0x57, bits: 0x3f }] }
		],
		// T section 5.3 p. 16, section 5.5 pp. 20-21, Table 5-1 p. 21, Table 9-1 p. 48 (vector 7, one word).
		eeprom: { bytes: 512, EEARH: 0x3f, EEARL: 0x3e, EEDR: 0x3d, EECR: 0x3c, high: 0x01, vector: 0x06, seconds: EEPROM_SECONDS },
		// T section 8.5 pp. 44-46, Table 9-1 p. 48 (vector 13), Fig. 22-38 p. 192.
		watchdog: { control: 0x41, MCUSR: 0x54, flags: 0x0f, vector: 0x0c, hertz: 120100, clearsEnable: 'time-out' }
	},
	atmega2560: {
		runs: 'its eleven ports with their outside and pin change interrupts, its six timers with their outputs, its four USARTs, its I2C and SPI hardware as the master, its measuring of voltages on sixteen pins, its EEPROM, and its watchdog',
		notRun: [
			...megaBlocks(
				[{ name: 'SMCR', at: 0x53, bits: 0x01 }],
				[{ n: 1, TCCRB: 0x81, TIMSK: 0x6f }, { n: 3, TCCRB: 0x91, TIMSK: 0x71 }, { n: 4, TCCRB: 0xa1, TIMSK: 0x72 }, { n: 5, TCCRB: 0x121, TIMSK: 0x73 }],
				[{ n: 0, UCSRC: 0xc2 }, { n: 1, UCSRC: 0xca }, { n: 2, UCSRC: 0xd2 }, { n: 3, UCSRC: 0x132 }],
				[{ name: 'PRR0', at: 0x64, bits: 0xef }, { name: 'PRR1', at: 0x65, bits: 0x3f }]),
			{ block: 'the external memory', says: 'no memory is read or written on ports A, C, and G: the ports stay ports', registers: [{ name: 'XMCRA', at: 0x74, bits: 0x80 }, { name: 'XMCRB', at: 0x75, bits: 0x87 }] }
		],
		// M section 8.3 p. 22, section 9.2.1 p. 34, Table 9-1 p. 35, Table 14-1 p. 102 (vector 31).
		eeprom: { bytes: 4096, EEARH: 0x42, EEARL: 0x41, EEDR: 0x40, EECR: 0x3f, high: 0x0f, vector: 0x3c, seconds: EEPROM_SECONDS },
		// M section 12.5.2 p. 65, section 28.6.2 p. 301 (MCUSR with JTRF), Table 14-1 p. 101 (vector 13), Fig. 32-35 p. 392.
		watchdog: { control: 0x60, MCUSR: 0x54, flags: 0x1f, vector: 0x18, hertz: 122400, clearsEnable: 'taken' }
	},
	rp2040: {
		runs: 'one core, its pins and pads with their interrupts, SysTick, the timer, the watchdog, the RTC, UART0 and UART1, USB as a device, I2C0 and SPI0 on the run\'s buses, PWM, the ADC, DMA, the SIO, the PIOs, and its clocks, PLLs, and crystal oscillator',
		notRun: [
			{ block: 'the second core', says: 'core 1 waits in the boot ROM and answers nothing: a firmware that launches it waits for good', registers: [{ name: 'SIO FIFO_WR', at: 0xd0000054, bits: 0xffffffff }] },
			{ block: 'deep sleep', says: 'a core that waits keeps every clock running', registers: [{ name: 'SCB SCR', at: 0xe000ed10, bits: 0x04 }] },
			{ block: 'the dormant state', says: 'the oscillators do not stop: the chip goes on at once', registers: [{ name: 'XOSC DORMANT', at: 0x40024008, mask: 0xffffffff, values: [RP2040_DORMANT] }, { name: 'ROSC DORMANT', at: 0x40060018, mask: 0xffffffff, values: [RP2040_DORMANT] }] },
			{ block: 'USB as a host', says: 'the run plays a host and no device: nothing answers the chip as a host', registers: [{ name: 'USB MAIN_CTRL', at: 0x50110040, bits: 0x02 }] },
			{ block: 'I2C1 on a bus of the run', says: 'I2C1 runs, and no part of the board is on its bus in the run', registers: [{ name: 'I2C1 IC_ENABLE', at: 0x4004806c, bits: 0x01 }] },
			{ block: 'SPI1 on a bus of the run', says: 'SPI1 runs, and no part of the board is on its bus in the run', registers: [{ name: 'SPI1 SSPCR1', at: 0x40040004, bits: 0x02 }] },
			{ block: 'a pin\'s drive other than 4 mA', says: 'a pin drives through the resistance of its drive of 4 mA, 37 ohms, whatever its pad sets', registers: RP2040_PADS },
			{ block: 'the core regulator\'s voltage', says: 'the core regulator gives 1.1 V whatever VSEL selects', registers: [{ name: 'VREG', at: 0x40064000, mask: 0xf0, values: [0x00, 0x10, 0x20, 0x30, 0x40, 0x50, 0x60, 0x70, 0x80, 0x90, 0xa0, 0xc0, 0xd0, 0xe0, 0xf0] }] }
		]
	}
};
