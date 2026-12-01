/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The RP2040 of a board that is run (docs/specs/board-running.md, "The RP2040", D208): the chip of chips/, BaseHalf's own
// code taken from rp2040js, started from its boot ROM with its firmware in the flash on its QSPI pins, and told to the run
// as boardChip.ts tells it an AVR chip: what each pin does by its function, what the firmware reads, the bytes of its
// UARTs and of its USB's CDC port, the transfers of I2C0 and SPI0, and what its ADC measures. Its time is the run's: the
// chip counts nanoseconds, an instruction takes its cycles at the system clock of that moment, and its `cycles` are
// periods of its crystal, the board's `clock`, so that the run turns them into seconds as for every chip. A core that
// waits for an interrupt is moved to the next moment something of the chip is due, and runs nothing until then.

import { BASEHALF_BOARD_CHIP_PINS, type BaseHalfBoardPinState } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardChipOptions } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';
import { GPIOPinState } from './chips/blocks/gpio-pin.js';
import { I2CMode } from './chips/blocks/i2c.js';
import type { Peripheral } from './chips/blocks/peripheral.js';
import { USBCDC } from './chips/blocks/usb/cdc.js';
import { SimulationClock } from './chips/clock/simulation-clock.js';
import { BOOTROM_FLOATS_END, BOOTROM_FLOATS_START, bootromB1 } from './chips/rp2040/bootrom.js';
import { RP2040_BLOCKS, RP2040_FUNCTION_NULL, RP2040_GPIO_FUNCTIONS } from './chips/rp2040/description.js';
import { RomFloats } from './chips/rp2040/rom-floats.js';
import { RP2040 } from './chips/rp2040/rp2040.js';

/** The names of its user's pins, which a board's `pins` and nets name. */
const GPIO_NAMES = Array.from({ length: 30 }, (_, index) => `GPIO${index}`);
/** The bits a second of USB at full speed, which the report gives as the speed of its CDC port. */
const USB_BAUD = 12_000_000;
/** What its temperature sensor gives in a room of 25 degrees: 0.706 V at 27 degrees and -1.721 mV a degree (R section 4.9.5). */
const TEMPERATURE_VOLTS = 0.706 + 2 * 0.001721;
/** Its ADC's steps, 12 bits, and the time of one measurement, 96 cycles of its clock of 48 MHz (R section 4.9.2). */
const ADC_STEPS = 4096;
const ADC_NANOS = 2000;
/** Its ADC's reference, the voltage of its supply (R Table 648). */
const ADC_REFERENCE = { pin: 'ADC_AVDD' } as const;
/** The register of the SIO from which the firmware reads its user's pins. */
const SIO_GPIO_IN = 0x004;
/** The bit of a pad that enables its input (R Table 346). */
const PAD_IE = 0x40;
/** The place of its USB's CDC port in the run's list of its serial ports, after its two UARTs. */
const USB_PORT = 2;
/** The SPI block's first control register, SSPCR0, and its bits of the clock's polarity, SPO, and phase, SPH, as R lists them. */
const SSPCR0 = 0x000;
const SSPCR0_SPO = 0x40;
const SSPCR0_SPH = 0x80;

/** The flash of each chip, which the chip after it on a board keeps through a power-down (D187). */
const flashes = new WeakMap<IBaseHalfBoardChip, Uint8Array>();

/**
 * The registers that change what a pin does, by the kind of their block: every register of the banks of IO and pads, and
 * the control that turns a UART (UARTCR), SPI (SSPCR1), or I2C (IC_ENABLE) on or off. A write to one is a change of the pins.
 */
const PIN_REGISTERS: ReadonlyMap<string, number | undefined> = new Map([['io', undefined], ['pads', undefined], ['uart', 0x30], ['spi', 0x04], ['i2c', 0x6c]]);

/**
 * Makes an RP2040 that runs from its reset, its crystal at `crystal` hertz, with `firmware` in its flash. `after` is the
 * chip before it on the board, whose flash it keeps; `options` say whether its flash is there and has power, and whether a
 * host answers its USB.
 */
export function makeRp2040Chip(crystal: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents, after?: IBaseHalfBoardChip, options?: IBaseHalfBoardChipOptions): IBaseHalfBoardChip {
	const bytes = options?.flash?.bytes ?? 0;
	if (firmware.length > bytes && bytes > 0) {
		throw new Error(`The firmware is ${firmware.length} bytes, and the flash of the RP2040 holds ${bytes}.`);
	}
	// The flash keeps what it holds through the chip's power-downs within a run: what the firmware wrote into it, as the
	// firmware it was given at the start.
	let flash = after ? flashes.get(after) : undefined;
	if (!flash || flash.length !== bytes) {
		flash = new Uint8Array(bytes).fill(0xff);
		flash.set(firmware.subarray(0, bytes));
	}
	// A flash that is not there, or has no power as the chip starts, gives it nothing: it reads all ones.
	const clock = new SimulationClock();
	const mcu = new RP2040(clock, options?.flash?.on === false ? new Uint8Array(0) : flash);
	mcu.xoscFreq = crystal;
	mcu.loadBootrom(bootromB1);
	// The ROM's floating point is BaseHalf's own (chips/rp2040/rom-floats.ts).
	const floats = new RomFloats(mcu.bootrom, BOOTROM_FLOATS_START, BOOTROM_FLOATS_END, mcu.logger);
	mcu.core.romCallStart = BOOTROM_FLOATS_START;
	mcu.core.romCallEnd = BOOTROM_FLOATS_END;
	mcu.core.onRomCall = address => floats.call(mcu.core, address);
	// Its QSPI chip select reads high, held by its pad's pull-up: the boot ROM's BOOTSEL button is not pressed.
	mcu.qspi[1].setInputValue(true);

	const table = BASEHALF_BOARD_CHIP_PINS.rp2040;
	const ports = table.serial ?? [];
	/** The pins' states as the run was last told them, by their index. */
	const told: BaseHalfBoardPinState[] = GPIO_NAMES.map(() => 'input');
	let stopped = false;

	/** What a pin does now, by its function, its pad, and the block that has it (docs/specs/board-running.md, "The RP2040"). */
	const stateOf = (index: number): BaseHalfBoardPinState => {
		const gpio = mcu.gpio[index];
		const pulls = (): BaseHalfBoardPinState => gpio.pullupEnabled && gpio.pulldownEnabled ? 'input' : gpio.pullupEnabled ? 'pullup' : gpio.pulldownEnabled ? 'pulldown' : 'input';
		if (gpio.outputDisable) {
			return pulls();
		}
		const select = gpio.functionSelect;
		const [block, signal] = select === RP2040_FUNCTION_NULL || select < 1 || select > 9 ? ['', ''] : RP2040_GPIO_FUNCTIONS[index][select - 1].split(' ');
		if (block === 'SIO' || block === 'PIO0' || block === 'PIO1' || block.startsWith('PWM')) {
			switch (gpio.value) {
				case GPIOPinState.High: return 'high';
				case GPIOPinState.Low: return 'low';
				case GPIOPinState.InputPullUp: return 'pullup';
				case GPIOPinState.InputPullDown: return 'pulldown';
				default: return 'input';
			}
		}
		if (block === 'UART0' || block === 'UART1') {
			const uart = mcu.uart[block === 'UART0' ? 0 : 1];
			// A UART's sending pin is held high while it sends, as its line is at rest.
			return signal === 'TX' && uart.enabled && uart.txEnabled ? 'high' : pulls();
		}
		if (block === 'SPI0' || block === 'SPI1') {
			const spi = mcu.spi[block === 'SPI0' ? 0 : 1];
			if (!spi.enabled || signal === 'RX') {
				return pulls();
			}
			// At rest: the clock at its polarity, the data out low, and the select high.
			return signal === 'SCK' ? (spi.spiMode >= 2 ? 'high' : 'low') : signal === 'CSn' ? 'high' : 'low';
		}
		// I2C's lines are only pulled low, and at rest let go; the clocks' and USB's functions are not run.
		return pulls();
	};

	/** The pins whose states changed since the run was last told, told now; an output reads its own level back through its pad. */
	const refresh = (only?: number) => {
		const changed: string[] = [];
		for (let index = only ?? 0; index < (only === undefined ? GPIO_NAMES.length : only + 1); index++) {
			const state = stateOf(index);
			if (state === 'high' || state === 'low') {
				const gpio = mcu.gpio[index];
				if (gpio.inputValue !== (state === 'high') || told[index] !== state) {
					gpio.setInputValue(state === 'high');
				}
			}
			if (state !== told[index]) {
				told[index] = state;
				changed.push(GPIO_NAMES[index]);
			}
		}
		if (changed.length > 0) {
			events.pinsChanged(changed);
		}
	};
	mcu.gpio.forEach((gpio, index) => gpio.addListener(() => refresh(index)));
	// Its system clock, at which its core's current is drawn, is a change of the state of the currents (D208).
	mcu.addClockListener(() => events.pinsChanged([]));
	// A write to a block that changes what pins do (a function, a pad, a UART, SPI, or I2C turned on or off) is a change of the pins.
	for (const block of RP2040_BLOCKS) {
		const peripheral = mcu.findPeripheral(block.at) as Peripheral | undefined;
		if (!PIN_REGISTERS.has(block.is) || block.bank === 'qspi' || !peripheral) {
			continue;
		}
		const register = PIN_REGISTERS.get(block.is);
		const write = peripheral.writeUint32Atomic.bind(peripheral);
		peripheral.writeUint32Atomic = (offset, value, atomicType) => {
			write(offset, value, atomicType);
			if (register === undefined || offset === register) {
				refresh();
			}
		};
	}
	// The firmware reads its user's pins through the SIO: those whose input is enabled are read of their nets.
	const sioRead = mcu.sio.readUint32.bind(mcu.sio);
	mcu.sio.readUint32 = (offset: number) => {
		if (offset === SIO_GPIO_IN) {
			events.read(GPIO_NAMES.filter((_, index) => (mcu.gpio[index].padValue & PAD_IE) !== 0));
		}
		return sioRead(offset);
	};

	// Its UARTs, each at its port's pins: a byte is told as it has gone on the line.
	mcu.uart.forEach((uart, index) => {
		const pins = ports[index];
		if (pins) {
			uart.onByte = byte => events.serial(pins.out, uart.baudRate, byte);
		}
	});
	/** What was sent to each UART's receiver and has not arrived, a byte a character's time after the one before. */
	const arriving: number[][] = [[], []];
	const receivers = mcu.uart.map((uart, index) => clock.createAlarm(() => {
		const byte = arriving[index].shift();
		if (byte === undefined) {
			return;
		}
		const taken = uart.enabled && uart.rxEnabled;
		if (taken) {
			uart.feedByte(byte);
		}
		events.received(byte, taken, index);
		if (arriving[index].length > 0) {
			receivers[index].schedule(uart.characterNanos);
		}
	}));

	// Its USB device, which the run's host enumerates and whose CDC port it opens, where a host answers (D208).
	const cdc = options?.usb ? new USBCDC(mcu.usbCtrl) : undefined;
	let usbOpen = false;
	if (cdc) {
		cdc.onDeviceConnected = () => usbOpen = true;
		cdc.onSerialData = buffer => {
			for (const byte of buffer) {
				events.serial('USB_DP', USB_BAUD, byte);
			}
		};
	}

	// I2C0, the run's bus: a start and a stop take a period of its clock, an address and a byte nine.
	const i2c = mcu.i2c[0];
	const i2cCounts = () => i2c.sclLowPeriod + i2c.sclHighPeriod;
	const i2cHertz = () => i2cCounts() > 0 ? mcu.clkSys / i2cCounts() : 100_000;
	let i2cDone = () => { };
	const i2cAlarm = clock.createAlarm(() => i2cDone());
	const i2cAfter = (periods: number, done: () => void) => {
		i2cDone = done;
		i2cAlarm.schedule(periods * 1e9 / i2cHertz());
	};
	i2c.onStart = () => {
		events.i2cStart(i2cHertz());
		i2cAfter(1, () => i2c.completeStart());
	};
	i2c.onConnect = (address, mode) => {
		const acknowledged = events.i2cAddress(address, mode === I2CMode.Read);
		i2cAfter(9, () => i2c.completeConnect(acknowledged));
	};
	i2c.onWriteByte = value => {
		const acknowledged = events.i2cWrite(value);
		i2cAfter(9, () => i2c.completeWrite(acknowledged));
	};
	i2c.onReadByte = acknowledged => {
		const value = events.i2cRead(acknowledged);
		i2cAfter(9, () => i2c.completeRead(value));
	};
	i2c.onStop = () => {
		events.i2cStop();
		i2cAfter(1, () => i2c.completeStop());
	};

	// SPI0, the run's bus, as its master: a frame takes its bits at its clock. Its mode is its clock's polarity times two and
	// its phase, by SSPCR0's SPO and SPH, as the data sheets number the modes (rp2040js's spiMode swaps modes 2 and 3); it
	// sends its highest bit first, as its block always does (D207).
	const spi = mcu.spi[0];
	let spiCame = 0;
	const spiAlarm = clock.createAlarm(() => spi.completeTransmit(spiCame));
	spi.onTransmit = value => {
		const hertz = spi.clockFrequency;
		const control = spi.readUint32(SSPCR0);
		spiCame = events.spi(value, hertz, (control & SSPCR0_SPO ? 2 : 0) + (control & SSPCR0_SPH ? 1 : 0));
		spiAlarm.schedule(hertz > 0 ? spi.dataBits * 1e9 / hertz : 0);
	};

	// Its ADC: channels 0 to 3 on GPIO26 to GPIO29 and its temperature sensor at 4, against ADC_AVDD.
	let adcReading = 0;
	const adcAlarm = clock.createAlarm(() => mcu.adc.completeADCRead(adcReading, false));
	mcu.adc.onADCRead = channel => {
		adcReading = channel < 4 ? events.measure(GPIO_NAMES[26 + channel], ADC_REFERENCE, ADC_STEPS)
			: channel === 4 ? events.measure(TEMPERATURE_VOLTS, ADC_REFERENCE, ADC_STEPS)
				: 0;
		adcAlarm.schedule(ADC_NANOS);
	};

	/** The time a run goes on to, and the one it stops at, in nanoseconds of the chip, which a moment of the run's own may bring sooner (D204). */
	let target = 0;
	let limit = 0;
	const toNanos = (cycle: number) => cycle * 1e9 / crystal;
	const run = (untilCycle: number) => {
		target = toNanos(untilCycle);
		limit = target;
		const { core } = mcu;
		while (clock.nanos < limit && !stopped) {
			if (core.waiting) {
				// Nothing runs until the next moment something of the chip is due, or the end of the run.
				const next = clock.nextAlarmNanos;
				clock.tick((next === undefined ? limit : Math.min(next, limit)) - clock.nanos);
				continue;
			}
			const cycles = core.executeInstruction();
			if (mcu.pioRunning) {
				mcu.stepPIO(cycles);
			}
			clock.tick(cycles * 1e9 / mcu.clkSys);
		}
	};

	const chip: IBaseHalfBoardChip = {
		get cycles() {
			return clock.nanos * crystal / 1e9;
		},
		get hertz() {
			return mcu.clkSys;
		},
		pins: GPIO_NAMES,
		pin(name: string): BaseHalfBoardPinState {
			const index = GPIO_NAMES.indexOf(name);
			return index < 0 ? 'input' : told[index];
		},
		setInput(name: string, high: boolean): void {
			const index = GPIO_NAMES.indexOf(name);
			if (index >= 0 && told[index] !== 'high' && told[index] !== 'low') {
				mcu.gpio[index].setInputValue(high);
			}
		},
		run,
		stop: () => {
			stopped = true;
		},
		stopAt: (cycle: number) => {
			limit = Math.min(target, toNanos(cycle));
		},
		// A UART's receiver reads its pin at every moment while it is on (D175), where the pin is that UART's.
		reading: () => mcu.uart.flatMap((uart, index) => {
			const pins = ports[index];
			if (!pins || !uart.enabled || !uart.rxEnabled) {
				return [];
			}
			const at = GPIO_NAMES.indexOf(pins.in);
			const select = mcu.gpio[at]?.functionSelect ?? RP2040_FUNCTION_NULL;
			return select >= 1 && select <= 9 && RP2040_GPIO_FUNCTIONS[at][select - 1] === `UART${index} RX` ? [pins.in] : [];
		}),
		receive(received: readonly number[], port = 0): void {
			if (port === USB_PORT) {
				for (const byte of received) {
					if (cdc && usbOpen) {
						cdc.sendSerialByte(byte);
					}
					events.received(byte, !!cdc && usbOpen, port);
				}
				return;
			}
			const queue = arriving[port];
			if (!queue) {
				return;
			}
			const idle = queue.length === 0;
			queue.push(...received);
			if (idle && queue.length > 0) {
				receivers[port].schedule(mcu.uart[port].characterNanos);
			}
		}
	};
	// The states at the start, which the run reads.
	for (let index = 0; index < GPIO_NAMES.length; index++) {
		told[index] = stateOf(index);
	}
	flashes.set(chip, flash);
	return chip;
}
