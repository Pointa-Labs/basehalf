/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The microcontroller of a board that is run (docs/specs/board-running.md, "The
// engine and what ships"). avr8js gives the instruction set and the parts of a chip:
// ports, timers, serial ports, the hardware of the I2C and the SPI bus, and the
// measuring of voltages. Which of them a chip has, and at which addresses, is the
// table of each chip here, written from the chip's data sheet; which pins they are on
// is the runner's table. Its EEPROM and its watchdog are BaseHalf's own, by its
// description (boardEeprom.ts, boardWatchdog.ts, basehalfBoardChipBlocks.ts, D212),
// and so is what it says of the blocks the run does not run. Where avr8js gets the
// ATmega2560 wrong, the adapter puts it right (docs/specs/board-running.md, "The
// ATmega2560").

import { type ADCConfig, ADCMuxInputType, type ADCMuxConfiguration, type ADCMuxInput, ADCReference, ATtinyTimer1, AVRADC, type AVRExternalInterrupt, AVRIOPort, type AVRPinChangeInterrupt, type AVRPortConfig, AVRSPI, AVRTWI, AVRTimer, type AVRTimerConfig, AVRUSART, CPU, PinState, type SPIConfig, type TWIConfig, adcConfig, attinyTimer1Config, avrInstruction, portAConfig, portBConfig, portCConfig, portDConfig, portEConfig, portFConfig, portGConfig, portHConfig, portJConfig, portKConfig, portLConfig, spiConfig, timer0Config, timer1Config, timer2Config, twiConfig, usart0Config } from 'avr8js';
import { BASEHALF_BOARD_CHIP_DESCRIPTIONS, BASEHALF_BOARD_MCUSR, baseHalfBoardBlockUsed } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardChipBlocks.js';
import { BASEHALF_BOARD_CHIP_PINS, type BaseHalfBoardChipKind, type BaseHalfBoardPinState } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardChipOptions } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';
import { keepBaseHalfBoardTimerCounts } from './boardClock.js';
import { giveBaseHalfBoardEeprom } from './boardEeprom.js';
import { goOverBaseHalfBoardLoops } from './boardIdle.js';
import { makeRp2040Chip } from './boardRp2040.js';
import { giveBaseHalfBoardWatchdog } from './boardWatchdog.js';

/** The registers of a serial port, as avr8js has them for the first. */
type USARTConfig = typeof usart0Config;

/** What is built on a chip's processor beside its ports and timers. */
interface IChipParts {
	/** Its serial ports, in the order of the runner's table of their pins, each with the registers it is at. */
	readonly usarts?: readonly { readonly usart: AVRUSART; readonly config: USARTConfig }[];
	readonly twi?: { readonly twi: AVRTWI; readonly config: TWIConfig };
	readonly spi?: AVRSPI;
	/** The measuring of voltages, with the registers it is at. */
	readonly adc?: { readonly adc: AVRADC; readonly config: ADCConfig };
}

/** What a chip is made of: its memory, its ports by their letter, and what else is built on its processor. */
interface IChipTable {
	/** The bytes of its program memory. */
	readonly flash: number;
	/**
	 * The bytes of working memory avr8js gives it, after the 256 bytes it
	 * keeps for the registers and the I/O: the top of these is where the
	 * stack begins.
	 */
	readonly memory: number;
	/** The data address its working memory begins at, which a reset that is no power-on keeps (D212). */
	readonly sram: number;
	readonly ports: Readonly<Record<string, { readonly config: AVRPortConfig; readonly pins: number }>>;
	/** Builds the timers and what else the chip has. */
	readonly build: (cpu: CPU, clock: number) => IChipParts;
	/**
	 * The reference a voltage is measured against, by the register that chooses
	 * it: one inside the chip in volts, its reference pin by its name for a
	 * reference from outside the chip, which the circuit gives (D195), or
	 * nothing for the chip's supply.
	 */
	readonly reference: (admux: number) => number | { readonly pin: string } | undefined;
	/**
	 * The registers that turn off the digital input of pins that are measured
	 * (D195): each pin by its register's data address and its bit, whose PIN
	 * bit then always reads 0, as the data sheets have it.
	 */
	readonly digitalOff: readonly { readonly address: number; readonly bit: number; readonly pin: string }[];
	/** The voltage its temperature sensor gives the measuring, as a room of 25 degrees has it; nothing for a chip without one. */
	readonly temperature?: number;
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

// The ATtiny85's measuring of voltages, by its data sheet: the registers at 0x23 to
// 0x27, its vector at 8, and four pins. Of its channels, 0 to 3 are the pins, 12 is
// the 1.1 V inside the chip, 13 its ground, and 15 its temperature; 4 to 11 are
// differences of two pins, which are not measured here and read 0. The reference is
// chosen below, since one of its bits is not where the larger chips have it.
const attinyAdc: ADCConfig = {
	ADMUX: 0x27, ADCSRA: 0x26, ADCSRB: 0x23, ADCL: 0x24, ADCH: 0x25, DIDR0: 0x34,
	adcInterrupt: 0x8,
	numChannels: 4,
	muxInputMask: 0xf,
	muxChannels: {
		0: { type: ADCMuxInputType.SingleEnded, channel: 0 },
		1: { type: ADCMuxInputType.SingleEnded, channel: 1 },
		2: { type: ADCMuxInputType.SingleEnded, channel: 2 },
		3: { type: ADCMuxInputType.SingleEnded, channel: 3 },
		12: { type: ADCMuxInputType.Constant, voltage: 1.1 },
		13: { type: ADCMuxInputType.Constant, voltage: 0 },
		15: { type: ADCMuxInputType.Temperature }
	},
	adcReferences: [ADCReference.AVCC, ADCReference.AREF, ADCReference.Internal1V1, ADCReference.Reserved]
};

// The ATmega2560, by Microchip's DS40002211A: each address from its register summary
// (section 33) and each vector from its Table 14-1, where a vector is two words.

/** The data addresses of the ports its timers drive and are clocked from. */
const PORTB = portBConfig.PORT, PORTD = portDConfig.PORT, PORTE = portEConfig.PORT, PORTG = portGConfig.PORT, PORTH = portHConfig.PORT, PORTL = portLConfig.PORT;

/** A port of the ATmega2560 at the registers avr8js has for it, with its interrupts: none of those avr8js gives the ATmega328P's ports. */
function megaPort(at: AVRPortConfig, interrupts: Partial<AVRPortConfig> = {}): AVRPortConfig {
	return { PIN: at.PIN, DDR: at.DDR, PORT: at.PORT, externalInterrupts: [], ...interrupts };
}

/**
 * Its outside interrupt INTn: INT0 to INT3 on PD0 to PD3 with their sense in
 * EICRA (0x69), INT4 to INT7 on PE4 to PE7 with theirs in EICRB (0x6A), two
 * bits each; bit n of EIMSK (0x3D) and of EIFR (0x3C); the vector 2 + 2n.
 */
function megaInterrupt(n: number): AVRExternalInterrupt {
	return { EICR: n < 4 ? 0x69 : 0x6a, EIMSK: 0x3d, EIFR: 0x3c, index: n, iscOffset: (n % 4) * 2, interrupt: 2 + 2 * n };
}

/**
 * The interrupt of a pin's change of a group: bit `group` of PCICR (0x68) and
 * of PCIFR (0x3B), its mask PCMSK0 to PCMSK2 (0x6B to 0x6D), and its vector
 * 0x12, 0x14, or 0x16. `mask` says which pins of the port are in it, and
 * `offset` where the port's first pin is in the mask register.
 */
function megaPinChange(group: number, mask: number, offset: number): AVRPinChangeInterrupt {
	return { PCIE: group, PCICR: 0x68, PCIFR: 0x3b, PCMSK: 0x6b + group, pinChangeInterrupt: 0x12 + 2 * group, mask, offset };
}

// Its ports A to L, without I, with the pins of its package of 100 pins: port G has six. PCINT0 to 7 are port B,
// PCINT8 is PE0 and PCINT9 to 15 are PJ0 to PJ6, and PCINT16 to 23 are port K.
const megaPorts: IChipTable['ports'] = {
	A: { config: megaPort(portAConfig), pins: 8 },
	B: { config: megaPort(portBConfig, { pinChange: megaPinChange(0, 0xff, 0) }), pins: 8 },
	C: { config: megaPort(portCConfig), pins: 8 },
	D: { config: megaPort(portDConfig, { externalInterrupts: [0, 1, 2, 3].map(megaInterrupt) }), pins: 8 },
	E: { config: megaPort(portEConfig, { pinChange: megaPinChange(1, 0x01, 0), externalInterrupts: [null, null, null, null, ...[4, 5, 6, 7].map(megaInterrupt)] }), pins: 8 },
	F: { config: megaPort(portFConfig), pins: 8 },
	G: { config: megaPort(portGConfig), pins: 6 },
	H: { config: megaPort(portHConfig), pins: 8 },
	J: { config: megaPort(portJConfig, { pinChange: megaPinChange(1, 0x7f, 1) }), pins: 8 },
	K: { config: megaPort(portKConfig, { pinChange: megaPinChange(2, 0xff, 0) }), pins: 8 },
	L: { config: megaPort(portLConfig), pins: 8 }
};

/** The flags and masks of a timer of 16 bits: the overflow and the compares A, B, and C at bits 0 to 3 of its TIFR and its TIMSK. */
const megaTimerBits = { TOV: 1, OCFA: 2, OCFB: 4, OCFC: 8, TOIE: 1, OCIEA: 2, OCIEB: 4, OCIEC: 8 };

/**
 * A timer of 16 bits of the ATmega2560: its registers from TCCRnA at `at`
 * (TCCRnA, B, C, TCNTn at 4, ICRn at 6, OCRnA, B, C at 8, 10, 12), its TIFR and
 * TIMSK, its vectors from that of its capture, each output's port and pin,
 * and the pin of its outside clock.
 */
function megaTimer16(at: number, TIFR: number, TIMSK: number, vector: number, outputs: readonly (readonly [number, number])[], clockPin: readonly [number, number]): AVRTimerConfig {
	const [[compPortA, compPinA], [compPortB, compPinB], [compPortC, compPinC]] = outputs;
	return {
		bits: 16, dividers: timer1Config.dividers,
		captureInterrupt: vector, compAInterrupt: vector + 2, compBInterrupt: vector + 4, compCInterrupt: vector + 6, ovfInterrupt: vector + 8,
		TCCRA: at, TCCRB: at + 1, TCCRC: at + 2, TCNT: at + 4, ICR: at + 6, OCRA: at + 8, OCRB: at + 10, OCRC: at + 12, TIFR, TIMSK,
		compPortA, compPinA, compPortB, compPinB, compPortC, compPinC, externalClockPort: clockPin[0], externalClockPin: clockPin[1],
		...megaTimerBits
	};
}

// Its timers: 0 and 2 of 8 bits at the ATmega328P's registers with their own vectors and outputs, and 1, 3, 4, and 5
// of 16 bits. OC0A and OC1C are both on PB7. Timer 2's clock from its own crystal on PG3 and PG4 is not run.
const megaTimers: readonly AVRTimerConfig[] = [
	{ ...timer0Config, compAInterrupt: 0x2a, compBInterrupt: 0x2c, ovfInterrupt: 0x2e, compPortA: PORTB, compPinA: 7, compPortB: PORTG, compPinB: 5, externalClockPort: PORTD, externalClockPin: 7 },
	megaTimer16(0x80, 0x36, 0x6f, 0x20, [[PORTB, 5], [PORTB, 6], [PORTB, 7]], [PORTD, 6]),
	{ ...timer2Config, compAInterrupt: 0x1a, compBInterrupt: 0x1c, ovfInterrupt: 0x1e, compPortA: PORTB, compPinA: 4, compPortB: PORTH, compPinB: 6 },
	megaTimer16(0x90, 0x38, 0x71, 0x3e, [[PORTE, 3], [PORTE, 4], [PORTE, 5]], [PORTE, 6]),
	megaTimer16(0xa0, 0x39, 0x72, 0x52, [[PORTH, 3], [PORTH, 4], [PORTH, 5]], [PORTH, 7]),
	megaTimer16(0x120, 0x3a, 0x73, 0x5c, [[PORTL, 3], [PORTL, 4], [PORTL, 5]], [PORTL, 2])
];

/** A serial port of the ATmega2560: UCSRnA, B, C from `at`, UBRRnL and H at 4 and 5, UDRn at 6, and its three vectors from that of its receiver. */
function megaUsart(at: number, vector: number): USARTConfig {
	return { rxCompleteInterrupt: vector, dataRegisterEmptyInterrupt: vector + 2, txCompleteInterrupt: vector + 4, UCSRA: at, UCSRB: at + 1, UCSRC: at + 2, UBRRL: at + 4, UBRRH: at + 5, UDR: at + 6 };
}

// USART0 to USART3, in the order of the runner's table of their pins.
const megaUsarts: readonly USARTConfig[] = [megaUsart(0xc0, 0x32), megaUsart(0xc8, 0x48), megaUsart(0xd0, 0x66), megaUsart(0x130, 0x6c)];

// Its measuring of voltages (section 26): the ATmega328P's registers, its vector at 0x3A, and sixteen pins. Of the six
// bits of MUX5:0, 0 to 7 are the channels 0 to 7, 0x20 to 0x27 the channels 8 to 15, 0x1E its 1.1 V, and 0x1F its
// ground (Table 26-4); the differences of two pins read 0. ADMUX's two upper bits choose AREF, AVCC, 1.1 V, or 2.56 V.
const megaChannels: ADCMuxConfiguration = { 0x1e: { type: ADCMuxInputType.Constant, voltage: 1.1 }, 0x1f: { type: ADCMuxInputType.Constant, voltage: 0 } };
for (let channel = 0; channel < 8; channel++) {
	megaChannels[channel] = { type: ADCMuxInputType.SingleEnded, channel };
	megaChannels[0x20 + channel] = { type: ADCMuxInputType.SingleEnded, channel: 8 + channel };
}
const megaAdc: ADCConfig = {
	...adcConfig, adcInterrupt: 0x3a, numChannels: 16, muxInputMask: 0x3f, muxChannels: megaChannels,
	adcReferences: [ADCReference.AREF, ADCReference.AVCC, ADCReference.Internal1V1, ADCReference.Internal2V56]
};

/** Its SPI hardware at the ATmega328P's registers with its own vector, and its I2C hardware the same. */
const megaSpi: SPIConfig = { ...spiConfig, spiInterrupt: 0x30 };
const megaTwi: TWIConfig = { ...twiConfig, twiInterrupt: 0x4e };

/** The modes of a timer of 16 bits that are fast PWM: up to 0xFF, 0x1FF, 0x3FF, ICR, or OCRA. */
const FAST_PWM = new Set([5, 6, 7, 14, 15]);
/** avr8js's PinOverrideMode.Set and .Clear, which its package does not export. */
const OVERRIDE_SET = 2, OVERRIDE_CLEAR = 3;

/**
 * Gives a timer of 16 bits the bottom of its third output in fast PWM, which
 * avr8js gives the first two and not the third: at the bottom of the count
 * a non-inverting output is set and an inverting one cleared. The timer
 * counts by `count`, which it hands the processor as what to run at its next
 * step; it is wrapped before anything runs, so each step runs the wrap. A
 * count that the firmware wrote lower is no bottom.
 */
function giveThirdOutput(cpu: CPU, timer: AVRTimer, config: AVRTimerConfig): void {
	const count = timer.count;
	let written = false;
	const write = cpu.writeHooks[config.TCNT];
	cpu.writeHooks[config.TCNT] = (value, old, address, mask) => {
		written = true;
		return write(value, old, address, mask);
	};
	timer.count = (reschedule, external) => {
		const before = timer.debugTCNT;
		const wrote = written;
		written = false;
		count(reschedule, external);
		const mode = (timer.TCCRA >> 2) & 3;
		if (!wrote && (mode === 2 || mode === 3) && FAST_PWM.has(timer.WGM) && timer.debugTCNT < before) {
			cpu.gpioByPort[config.compPortC]?.timerOverridePin(config.compPinC, mode === 2 ? OVERRIDE_SET : OVERRIDE_CLEAR);
		}
	};
}

/** avr8js's own number for fast PWM among the modes of a timer, which its package does not export. */
const TIMER_FAST_PWM = 3;

/**
 * Puts the compare of a timer in fast PWM after its bottom (D187). In a
 * period of fast PWM the output takes the level of the bottom when the count
 * starts again from 0, and that of the compare when the count reaches OCRnx:
 * with OCRnx at 0, the bottom's for one count, "a narrow spike for each
 * TOP+1 timer clock cycle", as the data sheets of the ATmega328P and the
 * ATmega2560 have it. avr8js counts what passed since it last counted, which
 * is several counts after an instruction of several cycles, and where they
 * pass both the bottom and the compare it takes the compare first and the
 * bottom last: the output keeps the bottom's level for the whole period, so
 * a wave of the least duty was at times one of the most, and a bridge that a
 * ramp starts at a duty of a count or two drove its motor fully for a period.
 * After a count that passed the bottom, the output is given the compare's
 * level where the count is at OCRnx or beyond, with OCRnx as it is from that
 * bottom on, and one count later where OCRnx is 0 and the count is at 0.
 */
function putCompareAfterBottom(cpu: CPU, timer: AVRTimer, config: AVRTimerConfig): void {
	const count = timer.count;
	const inside = timer as unknown as { readonly ocrA: number; readonly ocrB: number; readonly ocrC: number; readonly divider: number; readonly timerMode: number };
	const outputs = [
		[() => inside.ocrA, 6, config.compPortA, config.compPinA],
		[() => inside.ocrB, 4, config.compPortB, config.compPinB],
		...config.OCRC ? [[() => inside.ocrC, 2, config.compPortC, config.compPinC] as const] : []
	] as const;
	timer.count = (reschedule, external) => {
		const before = timer.debugTCNT;
		count(reschedule, external);
		const now = timer.debugTCNT;
		if (inside.timerMode !== TIMER_FAST_PWM || now >= before) {
			return;
		}
		for (const [ocr, shift, port, pin] of outputs) {
			const mode = (timer.TCCRA >> shift) & 3;
			if ((mode !== 2 && mode !== 3) || port === undefined || pin === undefined) {
				continue;
			}
			// Non-inverting clears at the compare, inverting sets.
			const compare = () => cpu.gpioByPort[port]?.timerOverridePin(pin, mode === 2 ? OVERRIDE_CLEAR : OVERRIDE_SET);
			const at = ocr();
			// A compare at the top holds the bottom's level (D195).
			if (at === timer.TOP) {
				continue;
			}
			if (at === 0 && now === 0) {
				cpu.addClockEvent(compare, Math.max(1, inside.divider));
			} else if (now >= at) {
				compare();
			}
		}
	};
}

/** The timers made on each processor, whose counts its steps make in place where nothing falls in them (D192). */
const timersOf = new WeakMap<CPU, AVRTimer[]>();

/**
 * Holds an output of a timer in fast PWM at its bottom's level where its
 * compare is the timer's top (D195): the data sheets of the ATmega328P and
 * the ATmega2560 have a compare at the top give a constant output, high for
 * a non-inverting output and low for an inverting one. avr8js takes the
 * compare at the top, clears a non-inverting output there and sets it again
 * at the bottom a count later: a wave of 255 counts of 256 where the output
 * is high.
 */
function holdOutputAtTop(timer: AVRTimer): void {
	const inside = timer as unknown as { readonly ocrA: number; readonly ocrB: number; readonly ocrC: number; readonly timerMode: number; updateCompPin(compValue: number, pinName: 'A' | 'B' | 'C', bottom?: boolean): void };
	const update = inside.updateCompPin.bind(timer);
	inside.updateCompPin = (compValue, pinName, bottom = false) => {
		const ocr = pinName === 'A' ? inside.ocrA : pinName === 'B' ? inside.ocrB : inside.ocrC;
		if (!bottom && inside.timerMode === TIMER_FAST_PWM && (compValue === 2 || compValue === 3) && ocr === timer.TOP) {
			return;
		}
		update(compValue, pinName, bottom);
	};
}

/** A timer of the chip, with its compare in fast PWM after its bottom, and an output held where its compare is its top. */
function timerOf(cpu: CPU, config: AVRTimerConfig): AVRTimer {
	const timer = new AVRTimer(cpu, config);
	holdOutputAtTop(timer);
	putCompareAfterBottom(cpu, timer, config);
	timersOf.set(cpu, [...timersOf.get(cpu) ?? [], timer]);
	return timer;
}

const TABLES: Readonly<Record<Exclude<BaseHalfBoardChipKind, 'rp2040'>, IChipTable>> = {
	atmega328p: {
		flash: 0x8000,
		memory: 2048,
		sram: 0x100,
		ports: { B: { config: portBConfig, pins: 8 }, C: { config: portCConfig, pins: 7 }, D: { config: portDConfig, pins: 8 } },
		build: (cpu, clock) => {
			timerOf(cpu, timer0Config);
			timerOf(cpu, timer1Config);
			timerOf(cpu, timer2Config);
			return { usarts: [{ usart: new AVRUSART(cpu, usart0Config, clock), config: usart0Config }], twi: { twi: new AVRTWI(cpu, twiConfig, clock), config: twiConfig }, spi: new AVRSPI(cpu, spiConfig, clock), adc: { adc: new AVRADC(cpu, adcConfig), config: adcConfig } };
		},
		// The two upper bits of ADMUX, its REFS1 and REFS0: 3 is the 1.1 V inside the chip; 1 is the supply, AVCC; 0 the
		// reference from outside, on AREF.
		reference: admux => admux >> 6 === 3 ? 1.1 : admux >> 6 === 0 ? { pin: 'AREF' } : undefined,
		// By the register summary: DIDR0 at 0x7E turns off the digital input of ADC0 to ADC5, PC0 to PC5, and DIDR1 at 0x7F
		// that of AIN0 and AIN1, PD6 and PD7.
		digitalOff: [...[0, 1, 2, 3, 4, 5].map(bit => ({ address: 0x7e, bit, pin: `PC${bit}` })), { address: 0x7f, bit: 0, pin: 'PD6' }, { address: 0x7f, bit: 1, pin: 'PD7' }],
		// avr8js's own figure for 25 degrees, which reads 352 against the 1.1 V: not held against the data sheet.
		temperature: 0.378125
	},
	attiny85: {
		flash: 0x2000,
		memory: 512,
		sram: 0x60,
		ports: { B: { config: attinyPortB, pins: 6 } },
		build: cpu => {
			timerOf(cpu, attinyTimer0);
			new ATtinyTimer1(cpu, attinyTimer1Config);
			// Its one shift register for both buses is clocked by the firmware, pin by pin, and is not run as a bus.
			return { adc: { adc: new AVRADC(cpu, attinyAdc), config: attinyAdc } };
		},
		// The two upper bits of ADMUX and its bit 4: 2 with that bit clear is 1.1 V, 2 or 3 with it set is 2.56 V, 1 with it clear
		// the reference from outside on PB0, AREF, and the rest the supply.
		reference: admux => admux >> 6 === 2 ? (admux & 0x10 ? 2.56 : 1.1) : admux >> 6 === 3 && admux & 0x10 ? 2.56 : admux >> 6 === 1 && !(admux & 0x10) ? { pin: 'PB0' } : undefined,
		// DIDR0 at 0x34: ADC0D on PB5, ADC2D on PB4, ADC3D on PB3, ADC1D on PB2, AIN1D on PB1, and AIN0D on PB0.
		digitalOff: [{ address: 0x34, bit: 5, pin: 'PB5' }, { address: 0x34, bit: 4, pin: 'PB4' }, { address: 0x34, bit: 3, pin: 'PB3' }, { address: 0x34, bit: 2, pin: 'PB2' }, { address: 0x34, bit: 1, pin: 'PB1' }, { address: 0x34, bit: 0, pin: 'PB0' }],
		// Its sensor reads 300 at 25 degrees against the 1.1 V, by its data sheet's Table 17-2.
		temperature: 300 / 1024 * 1.1
	},
	atmega2560: {
		// 256 KB, which avr8js runs with the 22-bit program counter, as it does every program memory above 128 KB.
		flash: 0x40000,
		// 8 KB at 0x0200 to 0x21FF, after its 512 bytes of registers and I/O: avr8js keeps 256 of those before what it is
		// given, so it is given 256 more, and the stack begins at 0x21FF, the chip's RAMEND.
		memory: 0x2100,
		sram: 0x200,
		ports: megaPorts,
		build: (cpu, clock) => {
			for (const config of megaTimers) {
				const timer = timerOf(cpu, config);
				if (config.OCRC) {
					giveThirdOutput(cpu, timer, config);
				}
			}
			return {
				usarts: megaUsarts.map(config => ({ usart: new AVRUSART(cpu, config, clock), config })),
				twi: { twi: new AVRTWI(cpu, megaTwi, clock), config: megaTwi },
				spi: new AVRSPI(cpu, megaSpi, clock),
				adc: { adc: new AVRADC(cpu, megaAdc), config: megaAdc }
			};
		},
		// The two upper bits of ADMUX (Table 26-3): 2 is the 1.1 V inside the chip, 3 its 2.56 V, 1 the supply, 0 the reference
		// from outside, on AREF.
		reference: admux => admux >> 6 === 2 ? 1.1 : admux >> 6 === 3 ? 2.56 : admux >> 6 === 0 ? { pin: 'AREF' } : undefined,
		// By the register summary (section 33): DIDR0 at 0x7E turns off the digital input of ADC0 to ADC7, PF0 to PF7, DIDR2 at
		// 0x7D that of ADC8 to ADC15, PK0 to PK7, and DIDR1 at 0x7F that of AIN0 and AIN1, PE2 and PE3.
		digitalOff: [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(bit => [{ address: 0x7e, bit, pin: `PF${bit}` }, { address: 0x7d, bit, pin: `PK${bit}` }]), { address: 0x7f, bit: 0, pin: 'PE2' }, { address: 0x7f, bit: 1, pin: 'PE3' }]
	}
};

/** ADCSRA's ADEN, which turns an AVR's ADC on (D246). */
const ADCSRA_ADEN = 0x80;
/** How many choices of its multiplexer since its last conversion an AVR's ADC keeps: of more, the first are left out, and its sample-and-hold keeps what it held through them (D246). */
const ADC_CHOICES_KEPT = 16;
/** The bits of SPCR, the SPI hardware's control register, that set its clock's polarity, its phase, and the order of its bits (D207). */
const SPCR_CPOL = 0x08;
const SPCR_CPHA = 0x04;
const SPCR_DORD = 0x20;

/** The bit of the I2C hardware's control register that turns it on, and the bit of the serial port's that doubles its speed. */
const TWEN = 0x04;
const U2X = 0x02;
/** RET and RETI, which differ in their bit 4 alone, and RETI itself. */
const RETURN_MASK = 0xffef, RETURN = 0x9508, RETI = 0x9518;
/** The status register in the data space, and its bit that lets interrupts be taken. */
const SREG = 0x5f, INTERRUPTS = 0x80;

/**
 * What each chip keeps for the chip that follows it on its board, after a
 * power-down or a reset (D187, D212): its EEPROM, and its processor, whose
 * working memory and MCUSR a reset that is no power-on keeps.
 */
const kept = new WeakMap<IBaseHalfBoardChip, { readonly eeprom: Uint8Array; readonly cpu: CPU }>();

/** The cycles of the chip between two askings whether its run goes on (D212). */
const ASK_CYCLES = 1 << 20;

/**
 * The chip of a board with its firmware loaded, which tells the circuit what
 * its pins do: from its reset, its working memory 0. `after` is the chip it
 * follows after a power-down or a reset, whose EEPROM it keeps (D187), and
 * after a reset that is no power-on its working memory and MCUSR, as
 * `options.reset` says (D212); a new chip's EEPROM is `options.eeprom`, or
 * erased. An RP2040 is BaseHalf's own chip of a second family (boardRp2040.ts,
 * D208), which takes its flash and its USB's host from `options`.
 */
export function makeChip(kind: BaseHalfBoardChipKind, clock: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents, after?: IBaseHalfBoardChip, options?: IBaseHalfBoardChipOptions): IBaseHalfBoardChip {
	if (kind === 'rp2040') {
		return makeRp2040Chip(clock, firmware, events, after, options);
	}
	const table = TABLES[kind];
	if (firmware.length > table.flash) {
		throw new Error(`The firmware is ${firmware.length} bytes, and the program memory of an ${kind} holds ${table.flash}.`);
	}
	// The program memory is words of two bytes, the lower first, and 0xff where nothing was written.
	const program = new Uint8Array(table.flash).fill(0xff);
	program.set(firmware);
	const cpu = new CPU(new Uint16Array(program.buffer), table.memory);
	// Its steps, which make its timers' counts in place where nothing falls in them (D192).
	const steps = keepBaseHalfBoardTimerCounts(cpu);

	const pins = new Map<string, { readonly port: AVRIOPort; readonly bit: number }>();
	/** The input registers of the ports, whose read gives the levels the run holds while the chip runs and tells it nothing new (D255). */
	const inputs: number[] = [];
	for (const [letter, { config, pins: count }] of Object.entries(table.ports)) {
		inputs.push(config.PIN);
		const port = new AVRIOPort(cpu, config);
		const names: string[] = [];
		for (let bit = 0; bit < count; bit++) {
			pins.set(`P${letter}${bit}`, { port, bit });
			names.push(`P${letter}${bit}`);
		}
		// The run is told which pins changed their level where the port's direction stayed as it was, so that a pin that only
		// a step driver reads costs it nothing more than the step (docs/specs/world-running.md, "A stepper").
		let direction = cpu.data[config.DDR];
		port.addListener((value, old) => {
			const ddr = cpu.data[config.DDR];
			if (ddr !== direction) {
				direction = ddr;
				events.pinsChanged();
				return;
			}
			const changed: string[] = [];
			for (let bit = 0; bit < count; bit++) {
				if ((value ^ old) & (1 << bit)) {
					changed.push(names[bit]);
				}
			}
			events.pinsChanged(changed);
		});
		// The firmware reads the pins of a port through its input register. A pin whose digital input the firmware turned off,
		// as DIDR0 turns off a pin it measures, reads 0 there and is not read of its net (D195).
		const off = table.digitalOff.filter(each => names.includes(each.pin)).map(each => ({ ...each, mask: 1 << names.indexOf(each.pin) }));
		cpu.readHooks[config.PIN] = address => {
			let mask = 0;
			for (const each of off) {
				if (cpu.data[each.address] & (1 << each.bit)) {
					mask |= each.mask;
				}
			}
			events.read(mask === 0 ? names : names.filter((_, bit) => !(mask & (1 << bit))));
			return cpu.data[address] & ~mask;
		};
	}
	const { usarts = [], twi, spi, adc } = table.build(cpu, clock);
	steps.keep(timersOf.get(cpu) ?? []);
	// What the chip before it keeps for it (D187, D212): its EEPROM always, and its working memory and MCUSR after a reset
	// that is no power-on, which says its cause there beside the flags it had: EXTRF, WDRF, or BORF for its brown-out detector
	// (D245). A power-on says PORF alone.
	const description = BASEHALF_BOARD_CHIP_DESCRIPTIONS[kind];
	const before = after && kept.get(after);
	const reset = options?.reset ?? 'power';
	const eeprom = before?.eeprom ?? new Uint8Array(description.eeprom?.bytes ?? 0).fill(0xff);
	if (!before && options?.eeprom) {
		eeprom.set(options.eeprom.subarray(0, eeprom.length));
	}
	const watchdog = description.watchdog;
	if (before && reset !== 'power') {
		cpu.data.set(before.cpu.data.subarray(table.sram), table.sram);
	}
	if (watchdog) {
		const flags = before && reset !== 'power' ? before.cpu.data[watchdog.MCUSR] & watchdog.flags : 0;
		cpu.data[watchdog.MCUSR] = reset === 'pin' ? flags | BASEHALF_BOARD_MCUSR.EXTRF : reset === 'watchdog' ? flags | BASEHALF_BOARD_MCUSR.WDRF : reset === 'brown-out' ? flags | BASEHALF_BOARD_MCUSR.BORF : BASEHALF_BOARD_MCUSR.PORF;
	}
	if (description.eeprom) {
		giveBaseHalfBoardEeprom(cpu, clock, description.eeprom, eeprom);
	}
	/** The cause of a reset the chip made of itself, which ends its run at that instruction and is told after it. */
	let restartBy: 'watchdog' | undefined;
	if (watchdog) {
		giveBaseHalfBoardWatchdog(cpu, clock, watchdog, () => {
			restartBy = 'watchdog';
			stopped = true;
		});
	}
	// A block the run does not run is told at the first write that uses it, each once (D212).
	const told = new Set<string>();
	for (const { block, registers } of description.notRun) {
		for (const register of registers) {
			const hook = cpu.writeHooks[register.at];
			cpu.writeHooks[register.at] = (value, old, address, mask) => {
				if (!told.has(block) && baseHalfBoardBlockUsed(register, value)) {
					told.add(block);
					events.notRun?.(block, register.name);
				}
				return hook ? hook(value, old, address, mask) : false;
			};
		}
	}
	const on = BASEHALF_BOARD_CHIP_PINS[kind];
	// Each serial port with its pins, and what was sent to its input and has not arrived: each byte takes the time of one
	// character, at the speed and in the form the firmware has set for that port when it begins. A byte that arrives while
	// the receiver is off is lost.
	const ports = usarts.map(({ usart, config }, index) => ({ usart, config, index, pins: on.serial![index], arriving: [] as number[], receiving: false }));
	const sending = new Map(ports.map(port => [port.pins.out, port]));
	const listening = new Map(ports.map(port => [port.pins.in, port]));
	for (const { usart, pins: { out } } of ports) {
		usart.onByteTransmit = byte => events.serial(out, usart.baudRate, byte);
		// Turning the transmitter or the receiver on or off changes what their pins do, which the port does not tell.
		usart.onConfigurationChange = () => events.pinsChanged();
	}
	const receiveNext = (port: typeof ports[number]) => {
		port.receiving = port.arriving.length > 0;
		if (!port.receiving) {
			return;
		}
		const { usart, config } = port;
		const divider = ((cpu.data[config.UBRRH] << 8) | cpu.data[config.UBRRL]) + 1;
		const bits = 1 + usart.bitsPerChar + usart.stopBits + (usart.parityEnabled ? 1 : 0);
		cpu.addClockEvent(() => {
			const byte = port.arriving.shift()!;
			const taken = usart.rxEnable && usart.writeByte(byte, true) !== false;
			events.received(byte, taken, port.index);
			receiveNext(port);
		}, divider * (cpu.data[config.UCSRA] & U2X ? 8 : 16) * bits);
	};
	if (twi) {
		const bus = twi.twi;
		// A transfer takes its time on the bus: a start and a stop one period of its clock, an address and a byte nine.
		const after = (periods: number, done: () => void) => cpu.addClockEvent(done, Math.round(periods * clock / bus.sclFrequency));
		bus.eventHandler = {
			start: () => {
				events.i2cStart(bus.sclFrequency);
				after(1, () => bus.completeStart());
			},
			stop: () => {
				events.i2cStop();
				after(1, () => bus.completeStop());
			},
			connectToSlave: (address, write) => {
				const acknowledged = events.i2cAddress(address, !write);
				after(9, () => bus.completeConnect(acknowledged));
			},
			writeByte: value => {
				const acknowledged = events.i2cWrite(value);
				after(9, () => bus.completeWrite(acknowledged));
			},
			readByte: acknowledged => {
				const value = events.i2cRead(acknowledged);
				after(9, () => bus.completeRead(value));
			}
		};
		// Turning the bus hardware on or off changes what its two pins do, which the port does not tell.
		const control = cpu.writeHooks[twi.config.TWCR];
		cpu.writeHooks[twi.config.TWCR] = (value, old, address, mask) => {
			const written = control(value, old, address, mask);
			if ((value ^ old) & TWEN) {
				if (!written) {
					cpu.data[address] = value;
				}
				events.pinsChanged();
				return true;
			}
			return written;
		};
	}
	if (spi) {
		// A byte goes out when the chip is the master of the bus; as a part that is addressed it waits for a clock that nothing here gives.
		// Its mode is its clock's polarity times two and its phase, by SPCR's CPOL and CPHA, as the data sheets number the modes
		// (avr8js's spiMode swaps modes 1 and 2), and DORD sends the lowest bit first (D207).
		spi.onByte = value => {
			if (!spi.isMaster) {
				return;
			}
			const control = cpu.data[spiConfig.SPCR];
			const mode = (control & SPCR_CPOL ? 2 : 0) + (control & SPCR_CPHA ? 1 : 0);
			const came = events.spi(value, spi.spiFrequency, mode, (control & SPCR_DORD) !== 0);
			cpu.addClockEvent(() => spi.completeTransfer(came), spi.transferCycles);
		};
	}
	if (adc) {
		const steps = 1024;
		const config = adc.config;
		// The channel its multiplexer chooses, by ADMUX's MUX bits and ADCSRB's MUX5, as avr8js reads them.
		const channelOf = (admux: number, adcsrb: number) => ((admux & 0x1f) | (adcsrb & 0x08 ? 0x20 : 0)) & config.muxInputMask;
		/** What a channel measures: a pin by its name, a voltage inside the chip; nothing for a difference of two pins, which reads 0. */
		const measured = (input: ADCMuxInput | undefined): string | number | undefined => input?.type === ADCMuxInputType.SingleEnded ? on.analog[input.channel]
			: input?.type === ADCMuxInputType.Constant ? input.voltage
				: input?.type === ADCMuxInputType.Temperature ? table.temperature : undefined;
		// Its sample-and-hold has the channel the multiplexer chooses whenever no conversion holds it (D246): each channel the
		// multiplexer chose since the last conversion ended, from the cycle it chose it, the first the one it had then. "The channel
		// and reference selection is continuously updated until a conversion is started", and again from its last cycle (A section
		// 23.5, T 17.6, M 26.5): a choice written while a conversion goes on comes into effect as it ends.
		let channel = channelOf(cpu.data[config.ADMUX], cpu.data[config.ADCSRB]);
		let chosen: { readonly channel: number; readonly at: number }[] = [{ channel, at: 0 }];
		let endedAt = 0;
		for (const register of [config.ADMUX, config.ADCSRB]) {
			const before = cpu.writeHooks[register];
			cpu.writeHooks[register] = (value, old, address, mask) => {
				const next = channelOf(register === config.ADMUX ? value : cpu.data[config.ADMUX], register === config.ADCSRB ? value : cpu.data[config.ADCSRB]);
				if (next !== channel) {
					channel = next;
					chosen.push({ channel, at: cpu.cycles });
					if (chosen.length > ADC_CHOICES_KEPT) {
						chosen.shift();
					}
				}
				return before ? before(value, old, address, mask) : false;
			};
		}
		// Its prescaler counts from the cycle ADEN was set, and runs while it is (A, T, and M, "Prescaling and Conversion Timing").
		let enabledAt = 0;
		const control = cpu.writeHooks[config.ADCSRA];
		cpu.writeHooks[config.ADCSRA] = (value, old, address, mask) => {
			if (value & ADCSRA_ADEN && !(old & ADCSRA_ADEN)) {
				enabledAt = cpu.cycles;
			}
			return control ? control(value, old, address, mask) : false;
		};
		adc.adc.onADCRead = input => {
			const reference = table.reference(cpu.data[config.ADMUX]);
			// A conversion that ADSC starts starts at the next rising edge of the ADC's clock, which its prescaler gives from the
			// cycle ADEN was set; it holds 1.5 cycles of that clock after, and 13.5 after the first once the ADC is on, and ends 13
			// after, or 25 after the first (A, T, and M, "Prescaling and Conversion Timing"; A Table 23-1, T Table 17-1, M Table 26-1).
			const prescaler = adc.adc.prescaler;
			const wait = (prescaler - (cpu.cycles - enabledAt) % prescaler) % prescaler;
			// avr8js keeps the cycles of the conversion private: 25 for the first after the ADC is on, 13 after.
			const holdCycles = wait + ((adc.adc as unknown as { readonly conversionCycles: number }).conversionCycles > 13 ? 13.5 : 1.5) * prescaler;
			const holdAt = cpu.cycles + holdCycles;
			// Each channel from its choice, or from the end of the conversion before, to the next choice, or to the hold.
			const spans = chosen.map((each, k) => ({ of: measured(config.muxChannels[each.channel]), from: Math.max(each.at, endedAt), to: k + 1 < chosen.length ? chosen[k + 1].at : holdAt }));
			const last = spans[spans.length - 1];
			const before = spans.slice(0, -1).filter(span => span.to > span.from && span.of !== undefined).map(span => ({ of: span.of!, seconds: (span.to - span.from) / clock }));
			const sampling = { hold: holdCycles / clock, seconds: (holdAt - last.from) / clock, ...before.length > 0 ? { before } : {} };
			const what = measured(input);
			const reading = what !== undefined ? events.measure(what, reference, steps, sampling) : 0;
			cpu.addClockEvent(() => {
				endedAt = cpu.cycles;
				chosen = [{ channel, at: endedAt }];
				adc.adc.completeADCRead(reading);
			}, wait + adc.adc.sampleCycles);
		};
	}
	const twiPins = twi && on.i2c ? [on.i2c.sda, on.i2c.scl] : [];
	/** Whether the chip lost its power: a run that goes on stops at its next instruction (D187). */
	let stopped = false;
	/** The cycle a run goes on to, and the one it stops at, which a moment of the run's own may bring sooner (D204). */
	let target = 0;
	let limit = 0;
	/** The cycle the piece of a run that goes on goes to. */
	let end = 0;

	/**
	 * Runs one instruction and its step. A chip whose program needs 22 bits
	 * makes its own returns to an address whose lower 16 bits are 0: avr8js
	 * takes one from those bits before it puts the upper ones beside them,
	 * and goes to 0.
	 */
	const step = !cpu.pc22Bits ? () => {
		avrInstruction(cpu);
		steps.tick();
	} : () => {
		const { progMem, data } = cpu;
		const opcode = progMem[cpu.pc];
		if ((opcode & RETURN_MASK) === RETURN) {
			// The three bytes of the return address are above the stack pointer, the upper first.
			const sp = cpu.SP;
			if (data[sp + 2] === 0 && data[sp + 3] === 0) {
				cpu.SP = sp + 3;
				cpu.pc = data[sp + 1] << 16;
				// A return takes five cycles with three bytes of address (the instruction set summary).
				cpu.cycles += 5;
				if (opcode === RETI) {
					data[SREG] |= INTERRUPTS;
				}
				steps.tick();
				return;
			}
		}
		avrInstruction(cpu);
		steps.tick();
	};
	// The turns of a loop that changes nothing are gone over at once (D255), up to the end of the piece that goes on.
	const idle = goOverBaseHalfBoardLoops(cpu, steps, inputs, step, () => stopped ? -Infinity : Math.min(limit, end), options?.everyInstruction === true);

	/** Runs the firmware up to a cycle, or up to the cycle `limit` before it. */
	const runTo = (to: number) => {
		end = to;
		if (!cpu.pc22Bits) {
			while (cpu.cycles < limit && cpu.cycles < end && !stopped) {
				if (cpu.cycles >= idle.next) {
					idle.look();
					continue;
				}
				avrInstruction(cpu);
				steps.tick();
			}
			return;
		}
		while (cpu.cycles < limit && cpu.cycles < end && !stopped) {
			if (cpu.cycles >= idle.next) {
				idle.look();
				continue;
			}
			step();
		}
	};
	/**
	 * Runs the firmware, asking the run every so many cycles whether it goes
	 * on, which a run too slow for the machine does not (D212). A reset the
	 * chip made of itself ends the run at that instruction and is told.
	 */
	const run = (untilCycle: number) => {
		target = untilCycle;
		limit = untilCycle;
		while (cpu.cycles < limit && !stopped) {
			runTo(cpu.cycles + ASK_CYCLES);
			if (cpu.cycles < limit && !stopped && events.goOn?.() === false) {
				break;
			}
		}
		if (restartBy) {
			const cause = restartBy;
			restartBy = undefined;
			events.restarted?.(cause);
		}
	};

	const chip: IBaseHalfBoardChip = {
		get cycles() {
			return cpu.cycles;
		},
		get passed() {
			return idle.passed;
		},
		pins: [...pins.keys()],
		pin(name: string): BaseHalfBoardPinState {
			// A serial port holds its sending pin while it is on, which the port itself does not show.
			if (sending.get(name)?.usart.txEnable) {
				return 'high';
			}
			const pin = pins.get(name);
			// While a receiver is on, its pin is an input whatever the port's direction says, with the port's pull-up where its bit is set.
			if (pin && listening.get(name)?.usart.rxEnable) {
				return cpu.data[pin.port.portConfig.PORT] & (1 << pin.bit) ? 'pullup' : 'input';
			}
			// While the I2C hardware is on, its two pins drive nothing: they read, with the pin's pull-up where the port's bit is set.
			if (pin && twi && twiPins.includes(name) && cpu.data[twi.config.TWCR] & TWEN) {
				const state = pin.port.pinState(pin.bit);
				return state === PinState.High || state === PinState.InputPullUp ? 'pullup' : 'input';
			}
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
		run,
		stop: () => {
			stopped = true;
		},
		stopAt: (cycle: number) => {
			limit = Math.min(target, cycle);
		},
		// A serial receiver reads its pin at every moment while it is on (D175).
		reading: () => ports.filter(port => port.usart.rxEnable).map(port => port.pins.in),
		...ports.length > 0 ? {
			receive(bytes: readonly number[], index = 0): void {
				const port = ports[index];
				if (!port) {
					return;
				}
				port.arriving.push(...bytes);
				if (!port.receiving) {
					receiveNext(port);
				}
			}
		} : {}
	};
	kept.set(chip, { eeprom, cpu });
	return chip;
}
