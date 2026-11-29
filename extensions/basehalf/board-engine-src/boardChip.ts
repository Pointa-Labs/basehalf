/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The microcontroller of a board that is run (docs/specs/board-running.md, "The
// engine and what ships"). avr8js gives the instruction set and the parts of a chip:
// ports, timers, a serial port, the hardware of the I2C and the SPI bus, and the
// measuring of voltages. Which of them a chip has, and at which addresses, is the
// table of each chip here, written from the chip's data sheet; which pins they are on
// is the runner's table.

import { type ADCConfig, ADCMuxInputType, ADCReference, ATtinyTimer1, AVRADC, AVRIOPort, type AVRPortConfig, AVRSPI, AVRTWI, AVRTimer, type AVRTimerConfig, AVRUSART, CPU, PinState, adcConfig, attinyTimer1Config, avrInstruction, portBConfig, portCConfig, portDConfig, spiConfig, timer0Config, timer1Config, timer2Config, twiConfig, usart0Config } from 'avr8js';
import { BASEHALF_BOARD_CHIP_PINS, type BaseHalfBoardChipKind, type BaseHalfBoardPinState } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardChip, IBaseHalfBoardChipEvents } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';

/** What is built on a chip's processor beside its ports and timers. */
interface IChipParts {
	readonly usart?: AVRUSART;
	readonly twi?: AVRTWI;
	readonly spi?: AVRSPI;
	/** The measuring of voltages, with the registers it is at. */
	readonly adc?: { readonly adc: AVRADC; readonly config: ADCConfig };
}

/** What a chip is made of: its memory, its ports by their letter, and what else is built on its processor. */
interface IChipTable {
	/** The bytes of its program memory. */
	readonly flash: number;
	/** The bytes of its working memory. */
	readonly memory: number;
	readonly ports: Readonly<Record<string, { readonly config: AVRPortConfig; readonly pins: number }>>;
	/** Builds the timers and what else the chip has. */
	readonly build: (cpu: CPU, clock: number) => IChipParts;
	/**
	 * The reference a voltage is measured against, in volts, by the register that
	 * chooses it: nothing for the chip's supply, which is also what a reference from
	 * outside the chip is taken as.
	 */
	readonly reference: (admux: number) => number | undefined;
	/** The voltage its temperature sensor gives the measuring, as a room of 25 degrees has it. */
	readonly temperature: number;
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

/** The bit of the I2C hardware's control register that turns it on, and the bit of the serial port's that doubles its speed. */
const TWEN = 0x04;
const U2X = 0x02;

const TABLES: Readonly<Record<BaseHalfBoardChipKind, IChipTable>> = {
	atmega328p: {
		flash: 0x8000,
		memory: 2048,
		ports: { B: { config: portBConfig, pins: 8 }, C: { config: portCConfig, pins: 7 }, D: { config: portDConfig, pins: 8 } },
		build: (cpu, clock) => {
			new AVRTimer(cpu, timer0Config);
			new AVRTimer(cpu, timer1Config);
			new AVRTimer(cpu, timer2Config);
			return { usart: new AVRUSART(cpu, usart0Config, clock), twi: new AVRTWI(cpu, twiConfig, clock), spi: new AVRSPI(cpu, spiConfig, clock), adc: { adc: new AVRADC(cpu, adcConfig), config: adcConfig } };
		},
		// The two upper bits of ADMUX: 3 is the 1.1 V inside the chip; 1 is the supply, and 0 a reference from outside.
		reference: admux => admux >> 6 === 3 ? 1.1 : undefined,
		// avr8js's own figure for 25 degrees, which reads 352 against the 1.1 V: not held against the data sheet.
		temperature: 0.378125
	},
	attiny85: {
		flash: 0x2000,
		memory: 512,
		ports: { B: { config: attinyPortB, pins: 6 } },
		build: cpu => {
			new AVRTimer(cpu, attinyTimer0);
			new ATtinyTimer1(cpu, attinyTimer1Config);
			// Its one shift register for both buses is clocked by the firmware, pin by pin, and is not run as a bus.
			return { adc: { adc: new AVRADC(cpu, attinyAdc), config: attinyAdc } };
		},
		// The two upper bits of ADMUX and its bit 4: 2 with that bit clear is 1.1 V, 2 or 3 with it set is 2.56 V, and the rest the supply or a reference from outside.
		reference: admux => admux >> 6 === 2 ? (admux & 0x10 ? 2.56 : 1.1) : admux >> 6 === 3 && admux & 0x10 ? 2.56 : undefined,
		// Its sensor reads 300 at 25 degrees against the 1.1 V, by its data sheet's Table 17-2.
		temperature: 300 / 1024 * 1.1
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
		// The firmware reads the pins of a port through its input register.
		cpu.readHooks[config.PIN] = address => {
			events.read(names);
			return cpu.data[address];
		};
	}
	const { usart, twi, spi, adc } = table.build(cpu, clock);
	const on = BASEHALF_BOARD_CHIP_PINS[kind];
	if (usart && on.serial) {
		const sends = on.serial.out;
		usart.onByteTransmit = byte => events.serial(sends, usart.baudRate, byte);
		// Turning the transmitter or the receiver on or off changes what their pins do, which the port does not tell.
		usart.onConfigurationChange = () => events.pinsChanged();
	}
	// What was sent to the serial input and has not arrived: each byte takes the time of one character, at the speed
	// and in the form the firmware has set when it begins. A byte that arrives while the receiver is off is lost.
	const arriving: number[] = [];
	let receiving = false;
	const receiveNext = () => {
		receiving = arriving.length > 0;
		if (!usart || !receiving) {
			return;
		}
		const divider = ((cpu.data[usart0Config.UBRRH] << 8) | cpu.data[usart0Config.UBRRL]) + 1;
		const bits = 1 + usart.bitsPerChar + usart.stopBits + (usart.parityEnabled ? 1 : 0);
		cpu.addClockEvent(() => {
			const byte = arriving.shift()!;
			const taken = usart.rxEnable && usart.writeByte(byte, true) !== false;
			events.received(byte, taken);
			receiveNext();
		}, divider * (cpu.data[usart0Config.UCSRA] & U2X ? 8 : 16) * bits);
	};
	if (twi) {
		// A transfer takes its time on the bus: a start and a stop one period of its clock, an address and a byte nine.
		const after = (periods: number, done: () => void) => cpu.addClockEvent(done, Math.round(periods * clock / twi.sclFrequency));
		twi.eventHandler = {
			start: () => {
				events.i2cStart(twi.sclFrequency);
				after(1, () => twi.completeStart());
			},
			stop: () => {
				events.i2cStop();
				after(1, () => twi.completeStop());
			},
			connectToSlave: (address, write) => {
				const acknowledged = events.i2cAddress(address, !write);
				after(9, () => twi.completeConnect(acknowledged));
			},
			writeByte: value => {
				const acknowledged = events.i2cWrite(value);
				after(9, () => twi.completeWrite(acknowledged));
			},
			readByte: acknowledged => {
				const value = events.i2cRead(acknowledged);
				after(9, () => twi.completeRead(value));
			}
		};
		// Turning the bus hardware on or off changes what its two pins do, which the port does not tell.
		const control = cpu.writeHooks[twiConfig.TWCR];
		cpu.writeHooks[twiConfig.TWCR] = (value, old, address, mask) => {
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
		spi.onByte = value => {
			if (!spi.isMaster) {
				return;
			}
			const came = events.spi(value, spi.spiFrequency);
			cpu.addClockEvent(() => spi.completeTransfer(came), spi.transferCycles);
		};
	}
	if (adc) {
		const steps = 1024;
		adc.adc.onADCRead = input => {
			const reference = table.reference(cpu.data[adc.config.ADMUX]);
			// A pin is measured by its name; what is inside the chip by its voltage; a difference of two pins reads 0.
			const reading = input.type === ADCMuxInputType.SingleEnded ? events.measure(on.analog[input.channel], reference, steps)
				: input.type === ADCMuxInputType.Constant ? events.measure(input.voltage, reference, steps)
					: input.type === ADCMuxInputType.Temperature ? events.measure(table.temperature, reference, steps)
						: 0;
			cpu.addClockEvent(() => adc.adc.completeADCRead(reading), adc.adc.sampleCycles);
		};
	}
	const twiPins = twi && on.i2c ? [on.i2c.sda, on.i2c.scl] : [];

	return {
		get cycles() {
			return cpu.cycles;
		},
		pins: [...pins.keys()],
		pin(name: string): BaseHalfBoardPinState {
			// The serial port holds its sending pin while it is on, which the port itself does not show.
			if (usart && name === on.serial?.out && usart.txEnable) {
				return 'high';
			}
			const pin = pins.get(name);
			// While the receiver is on, its pin is an input whatever the port's direction says, with the port's pull-up where its bit is set.
			if (pin && usart && name === on.serial?.in && usart.rxEnable) {
				return cpu.data[pin.port.portConfig.PORT] & (1 << pin.bit) ? 'pullup' : 'input';
			}
			// While the I2C hardware is on, its two pins drive nothing: they read, with the pin's pull-up where the port's bit is set.
			if (pin && twiPins.includes(name) && cpu.data[twiConfig.TWCR] & TWEN) {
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
		run(untilCycle: number): void {
			while (cpu.cycles < untilCycle) {
				avrInstruction(cpu);
				cpu.tick();
			}
		},
		// The serial receiver reads its pin at every moment while it is on (D175).
		reading: () => usart && on.serial && usart.rxEnable ? [on.serial.in] : [],
		...usart ? {
			receive(bytes: readonly number[]): void {
				arriving.push(...bytes);
				if (!receiving) {
					receiveNext();
				}
			}
		} : {}
	};
}
