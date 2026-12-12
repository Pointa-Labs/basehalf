/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardRegisterMap } from './basehalfBoardRegisterMap.js';

/**
 * The circuit of a board that is run (docs/specs/board-running.md, "The
 * circuit"): digital nets, with what drives them and what holds them weakly.
 * It knows no voltage and no current; the currents of a run are worked out
 * from it in basehalfBoardCurrents.ts. A net is high, low, or neither; a
 * supply, a regulator, and an output pin drive a net; a level reaches a net
 * weakly through a resistor and from a pull-up; a pressed button makes two
 * nets one; a light is on while its anode reaches a high and its cathode a
 * low.
 */

/** An AVR chip's fuse bytes, each where the file gives it: its low, high, and extended fuse (D245). */
export interface IBaseHalfBoardFuses {
	readonly low?: number;
	readonly high?: number;
	readonly extended?: number;
}

/**
 * What a part does in the circuit. The fields after the first ones of each
 * model are what the currents of a run take (docs/specs/board-running.md,
 * "The currents of a run"): each is the file's own where it gives one.
 */
export type BaseHalfBoardModel =
	/**
	 * Drives each of its named pins: high for a voltage above 0, low for 0.
	 * `ohms`: its inside resistance, in series with each pin above 0 V;
	 * `amps`: the most it gives; `capacity`: what a battery holds, in
	 * milliampere-hours. `cc`: the two CC pins of a USB-C receptacle, by the
	 * names the model knows them by: its pins above 0 V give nothing while
	 * neither has its Rd to the ground (docs/specs/board-running.md, "A USB-C
	 * sink"); `ccDetects`: whether the sink detects the current a source
	 * advertises, which holds its Rd closer. A battery's `curve`: its
	 * open-circuit voltage after each charge it has given from full, as
	 * pairs of milliampere-hours and volts, by which its `volts` fall as it
	 * gives charge; `charge`: the milliampere-hours it holds at the start, its
	 * `capacity` unless given (docs/specs/board-running.md, "A battery over
	 * time", D243). `limitAmps`: the current it holds at each pin above 0 V
	 * once its load would draw more, its voltage falling to what the load
	 * takes at that current, as a bench supply's current limit and a USB
	 * port's power switch hold it ("A supply at its limit", D244).
	 */
	| { readonly is: 'supply'; readonly volts: ReadonlyMap<string, number>; readonly ohms?: number; readonly amps?: number; readonly capacity?: number; readonly cc?: readonly [string, string]; readonly ccDetects?: boolean; readonly henries?: number; readonly pulse?: number; readonly pulseSeconds?: number; readonly curve?: readonly (readonly [number, number])[]; readonly charge?: number; readonly limitAmps?: number }
	/**
	 * Drives `VOUT` high while `VIN` is high, `GND` low, and its `enable`, the
	 * pin it names where it names one, not held low or by nothing. `amps`:
	 * the most it gives; `dropout`: what it drops from its input to its
	 * output at that current when its input is too low to hold its output,
	 * in volts, and in proportion at another; `quiescent`, its own current,
	 * in amperes; `watts`: the heat it takes with 25 degrees around it;
	 * `junction`: the most temperature of its inside; `enableVolts`: the
	 * voltage of its enable over its `GND` from which it gives; `inputVolts`:
	 * the most voltage of its input over its `GND` (D187). `dropoutLeast`:
	 * what it drops at no current, so that its drop is a line of its current
	 * from it to `dropout` at `amps`: 0 for a regulator whose drop is in
	 * proportion to its current, and `dropout` itself for one whose drop is
	 * near one voltage at every current (D196).
	 */
	| { readonly is: 'regulator'; readonly volts: number; readonly amps?: number; readonly dropout?: number; readonly dropoutLeast?: number; readonly quiescent?: number; readonly watts?: number; readonly junction?: number; readonly enable?: string; readonly enableVolts?: number; readonly inputVolts?: number }
	/** Its ohms are its `ohms` where it gives them, as a sensor's, and otherwise its part's `value`; `watts` is the heat it takes. */
	| { readonly is: 'resistor'; readonly watts?: number; readonly ohms?: number }
	/**
	 * A capacitor between pads 1 and 2, pad 1 the plus of a polarized one
	 * (docs/specs/board-running.md, "A capacitor", D204): its `farads` where
	 * it gives them, and otherwise its part's `value`; `ohms`, its equivalent
	 * series resistance; `volts`, the most voltage it is rated for;
	 * `leakage`, the current it leaks at `volts`, in amperes; and `ripple`,
	 * the ripple current it takes, in amperes rms (D206). With no other
	 * figure it is the ideal law, a current of its capacitance times the
	 * rate its voltage changes.
	 */
	| { readonly is: 'capacitor'; readonly farads?: number; readonly ohms?: number; readonly volts?: number; readonly leakage?: number; readonly ripple?: number }
	/**
	 * An inductor between pads 1 and 2 (docs/specs/board-running.md, "A
	 * winding", D206): its `henries` where it gives them, and otherwise its
	 * part's `value`; `ohms`, the resistance of its winding; and `amps`, its
	 * rated current. With no other figure it is the ideal law, a voltage of
	 * its inductance times the rate its current changes.
	 */
	| { readonly is: 'inductor'; readonly henries?: number; readonly ohms?: number; readonly amps?: number }
	/** `volts`: its forward voltage at 20 mA, where its part's `value` names no colour or another; `amps`: its most current. */
	| { readonly is: 'led'; readonly volts?: number; readonly amps?: number }
	/**
	 * Joins its two pins while it is pressed: pads 1 and 2, or the two pins
	 * `between` names. One that is `normally` closed joins them while it is
	 * not pressed, and parts them while it is (D187).
	 */
	| { readonly is: 'button'; readonly between?: readonly [string, string]; readonly normally?: 'open' | 'closed' }
	/**
	 * A diode from `A` to `K` (docs/specs/board-running.md, "A diode", D187):
	 * its forward `volts` at its rated current `amps`, the most voltage it
	 * takes backward, `reverseVolts`, and the most current it takes in one
	 * pulse, `surge`, with the width it is given for, `surgeSeconds` (D206).
	 */
	| { readonly is: 'diode'; readonly volts?: number; readonly amps?: number; readonly reverseVolts?: number; readonly surge?: number; readonly surgeSeconds?: number }
	/**
	 * A microcontroller. `fuses`: an AVR chip's fuse bytes as written to it,
	 * where the file gives them: its brown-out detector's level and its
	 * start-up time from a reset (docs/specs/board-running.md, "Its
	 * brown-out detector", D245).
	 */
	| { readonly is: 'chip'; readonly chip: BaseHalfBoardChipKind; readonly clock: number; readonly firmware: string | undefined; readonly eeprom?: string; readonly fuses?: IBaseHalfBoardFuses }
	/**
	 * While it has power, drives `OUT` low and high in turn, so many times a
	 * second. `amps`, of it and of the three models after it: the current it
	 * draws from its supply, where the file gives it (D175).
	 */
	| { readonly is: 'clock'; readonly hertz: number; readonly amps?: number }
	/** While it has power, holds `OUT` low for so many seconds from the start, and high after: what resets a board when it is switched on. */
	| { readonly is: 'reset'; readonly seconds: number; readonly amps?: number }
	/** Logic of the product's own: runs the netlist of gates a synthesizer wrote, by the ports its part names as pins. */
	| { readonly is: 'logic'; readonly netlist: string; readonly top: string | undefined; readonly amps?: number }
	/**
	 * A part of registers on the I2C bus (docs/specs/board-running.md, "A
	 * part of registers", D207): its address, seven bits or set by a pin or
	 * by several (D213); `registers`, what each register holds at the start
	 * and after a reset; `map`, what its data sheet's register map says
	 * beside, the names, the widths, the fields, the registers only read, a
	 * sensor chip's quantities, and what a part that keeps time counts; and
	 * `time`, the date and time such a part holds at the run's start (D213).
	 */
	| { readonly is: 'i2c'; readonly address: number | IBaseHalfBoardAddressPin | IBaseHalfBoardAddressPins; readonly registers: ReadonlyMap<number, number>; readonly map?: IBaseHalfBoardRegisterMap; readonly amps?: number; readonly time?: string }
	/**
	 * A part of registers on the SPI bus (D207): the pin that selects it while
	 * it is low, the SPI modes it takes, and the bit of its first byte that is 1
	 * for a read; and as on I2C, its registers and its map.
	 */
	| { readonly is: 'spi'; readonly select: string; readonly modes: readonly number[]; readonly read: number; readonly registers: ReadonlyMap<number, number>; readonly map?: IBaseHalfBoardRegisterMap; readonly amps?: number; readonly time?: string }
	/**
	 * An SSD1306, the controller of an OLED of 128 columns (docs/specs/
	 * board-running.md, "A display", D207), on I2C at its address or on SPI by
	 * `CS` and `DC`; the rows of its panel, 64 or 32; and whether its panel
	 * takes its voltage from the chip's own charge pump.
	 */
	| { readonly is: 'ssd1306'; readonly bus: 'i2c' | 'spi'; readonly address?: number; readonly rows: 64 | 32; readonly pump: boolean; readonly amps?: number }
	/**
	 * A flash on an RP2040's QSPI pins, which holds what the chip runs
	 * (docs/specs/board-running.md, "Its flash", D208): its `bytes`, a power
	 * of two, and the current it draws from its supply, `amps`, where the
	 * file gives it.
	 */
	| { readonly is: 'flash'; readonly bytes: number; readonly amps?: number }
	/**
	 * The actuators and the parts a world senses (docs/specs/world-running.md,
	 * "Actuators on a board"), each with the figures the file gives it; the
	 * others are those of basehalfBoardActuators.ts. A DC motor between pads 1
	 * and 2: its rated `volts`, its `rpm` there with nothing on its shaft, its
	 * `stall` and `noLoad` currents there, and its time constant, `seconds`.
	 * A fan names the body it `cools` and the `loss` it adds to the body's at
	 * its `rpm`, in watts for a kelvin (docs/specs/world-running.md, "Heat").
	 */
	| { readonly is: 'motor'; readonly volts?: number; readonly rpm?: number; readonly stall?: number; readonly noLoad?: number; readonly seconds?: number; readonly cools?: string; readonly loss?: number; readonly henries?: number; readonly torque?: number; readonly rated?: number; readonly mass?: number }
	/**
	 * A motor driver of the H-bridge kind: `ohms` of each of its switches,
	 * `amps` the most current of an output, and `inputVolts` the most of its
	 * `VM` (D187); `channels` 2 for a driver of two bridges, as the DRV8833 is,
	 * whose part names the pins of both (D195).
	 */
	| { readonly is: 'bridge'; readonly ohms?: number; readonly amps?: number; readonly inputVolts?: number; readonly diodeVolts?: number; readonly diodeAmps?: number; readonly channels?: 2; readonly table?: 'pair' | 'halves'; readonly source?: readonly (readonly [number, number])[]; readonly sink?: readonly (readonly [number, number])[] }
	/** A step driver with its motor: the full `steps` of a turn, its `microsteps` where it does not read them from its pins, the `amps` it draws while enabled, and `inputVolts` the most of its `VM` (D187). */
	| { readonly is: 'stepper'; readonly steps?: number; readonly microsteps?: number; readonly limit?: number; readonly rated?: number; readonly ohms?: number; readonly henries?: number; readonly inputVolts?: number; readonly torque?: number; readonly inertia?: number; readonly detent?: number; readonly mass?: number }
	/** A hobby servo: the `pulse` widths at the ends of its travel in microseconds, its travel `angle`, its `speed` in seconds for 60 degrees, and the `amps` it draws while it moves. */
	| { readonly is: 'servo'; readonly pulse?: readonly [number, number]; readonly angle?: number; readonly speed?: number; readonly volts?: number; readonly stall?: number; readonly noLoad?: number; readonly idle?: number; readonly torque?: number; readonly inertia?: number; readonly mass?: number; readonly deadBand?: number }
	/**
	 * An N-channel MOSFET: the `volts` of its gate over its source from which
	 * it conducts, its `ohms` then, and its most `amps`; and for its heat
	 * (D191) the `switching` time of its drain in seconds, the most
	 * temperature of its `junction`, and the `watts` it takes with 25 degrees
	 * Celsius around it, by its package where the model gives none; and its
	 * pulsed drain current, `pulse`, with the width it is given for,
	 * `pulseSeconds` (D206); its body diode's forward voltage `diodeVolts` at
	 * `diodeAmps`, its drain's breakdown voltage `drainVolts`, at which a
	 * winding's current goes on through it, and the energy it takes in one
	 * avalanche, `avalanche`, in joules (D211).
	 */
	| { readonly is: 'mosfet'; readonly volts?: number; readonly ohms?: number; readonly amps?: number; readonly switching?: number; readonly junction?: number; readonly watts?: number; readonly pulse?: number; readonly pulseSeconds?: number; readonly diodeVolts?: number; readonly diodeAmps?: number; readonly drainVolts?: number; readonly avalanche?: number }
	/** A potentiometer, its wiper on pad 2: its whole `ohms` where it gives them, and where its `wiper` stands while no sense moves it. */
	| { readonly is: 'potentiometer'; readonly ohms?: number; readonly wiper?: number }
	/**
	 * An analog sensor (docs/specs/board-running.md, "An analog sensor",
	 * D195), with its figures as the file and a known part of its `value`
	 * give them (basehalfBoardSensors.ts): what it `senses`, in g, degrees a
	 * second, millimetres, or newtons; its `curve` from its data sheet, what it
	 * senses against the volts of its output, which the run interpolates and
	 * holds at its ends; `supply`, the supply its curve is at, where its output
	 * is a share of its supply and follows it, and nothing where its output is
	 * in volts; its `outputs`, its pins that give the curve; what it draws from
	 * its `VCC`, `amps`; the resistance of each output, `ohms`; what it reads
	 * while no sense sets it, `reads`; and the time between its readings, the
	 * time a reading takes to reach its output, and the deviation of its
	 * noise, where they are its own, which a sense of it takes unless the
	 * sense gives its own. What it senses may be a quantity the run does not
	 * work out, a soil's moisture or light, with its `unit`, which a run is
	 * given (D210); or temperature, which the run works out: of its `body`,
	 * a body of heat of the board, or else of the air (D210).
	 */
	| { readonly is: 'sensor'; readonly senses: BaseHalfBoardSensorQuantity; readonly unit?: string; readonly body?: string; readonly curve: readonly (readonly [number, number])[]; readonly supply?: number; readonly outputs: readonly string[]; readonly amps: number; readonly ohms: number; readonly reads: number; readonly every?: number; readonly delay?: number; readonly noise?: number; readonly typical?: readonly ('amps' | 'ohms')[] }
	/** An encoder: two contacts, from `A` and from `B` to `C`. */
	| { readonly is: 'encoder' }
	/**
	 * Heat (docs/specs/world-running.md, "Heat"): a heater between pads 1 and
	 * 2 that turns its power into the heat of its `body`, of `ohms`, or of
	 * `watts` at `volts`; its rating is `watts`, or the power of `volts`
	 * across `ohms`.
	 */
	| { readonly is: 'heater'; readonly body: string; readonly ohms?: number; readonly watts?: number; readonly volts?: number }
	/**
	 * An NTC thermistor between pads 1 and 2 that reads the temperature of its
	 * `body`, or of the air where it names none: `ohms` at 25 degrees Celsius
	 * with its `beta` in kelvin, or its maker's `table` of degrees and ohms.
	 */
	| { readonly is: 'thermistor'; readonly body?: string; readonly ohms?: number; readonly beta?: number; readonly table?: readonly (readonly [number, number])[] };

/** The address of a part on the I2C bus that a pin of it sets (D207): the address while the pin's net is low, and while it is high. */
export interface IBaseHalfBoardAddressPin {
	readonly pin: string;
	readonly low: number;
	readonly high: number;
}

/** The address of a part on the I2C bus that several pins of it set, each a bit of it, the first the highest, added to `low` (D213). */
export interface IBaseHalfBoardAddressPins {
	readonly pins: readonly string[];
	readonly low: number;
}

/** Whether a part's address is set by several pins (D213). */
export function isBaseHalfBoardAddressPins(address: IBaseHalfBoardAddressPin | IBaseHalfBoardAddressPins): address is IBaseHalfBoardAddressPins {
	return (address as Partial<IBaseHalfBoardAddressPins>).pins !== undefined;
}

/** The pins that set a part's address on the I2C bus, the first the highest: none for an address of its own. */
export function baseHalfBoardAddressPins(address: number | IBaseHalfBoardAddressPin | IBaseHalfBoardAddressPins): readonly string[] {
	return typeof address === 'number' ? [] : isBaseHalfBoardAddressPins(address) ? address.pins : [address.pin];
}

/** What an analog sensor senses that a world works out (D195): an acceleration in g, a rotation in degrees a second, a distance in millimetres, a force in newtons. */
export type BaseHalfBoardSensedQuantity = 'acceleration' | 'rotation' | 'distance' | 'force';

/**
 * What an analog sensor senses (D210): one of the quantities a world works
 * out, or the name of one the run does not, as `moisture` or `light`, which a
 * run is given and says was given.
 */
export type BaseHalfBoardSensorQuantity = string;

/**
 * A body of a board that its heaters heat, its thermistors read, and its
 * fans cool (docs/specs/world-running.md, "Bodies"): the heat that warms it
 * by a kelvin, in joules; what it gives to the air for each kelvin it is
 * warmer, in watts; the highest temperature it takes, and the one it starts
 * at, in degrees Celsius, where the file gives them.
 */
export interface IBaseHalfBoardBody {
	readonly capacity: number;
	readonly loss: number;
	readonly most?: number;
	readonly start?: number;
}

/** The microcontrollers that are run. */
export const BASEHALF_BOARD_CHIPS = ['atmega328p', 'attiny85', 'atmega2560', 'rp2040'] as const;
export type BaseHalfBoardChipKind = typeof BASEHALF_BOARD_CHIPS[number];

/**
 * The supply pins of a chip, by its own names (D208): the one its pins drive
 * from and read against, which is its `VCC` wherever a rule says a chip's
 * `VCC`; the others it needs to run; and its reset pin. An AVR chip has its
 * `VCC` and its `RESET`; an RP2040 its `IOVDD`, its core's `DVDD`, and its
 * regulator's `VREG_VIN`, which also feeds its power-on reset (R section
 * 2.9.3), and its `RUN`.
 */
export interface IBaseHalfBoardChipSupply {
	readonly vcc: string;
	readonly needs: readonly string[];
	readonly reset: string;
}

const AVR_SUPPLY: IBaseHalfBoardChipSupply = { vcc: 'VCC', needs: [], reset: 'RESET' };

export const BASEHALF_BOARD_CHIP_SUPPLY: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipSupply>> = {
	atmega328p: AVR_SUPPLY,
	attiny85: AVR_SUPPLY,
	atmega2560: AVR_SUPPLY,
	rp2040: { vcc: 'IOVDD', needs: ['DVDD', 'VREG_VIN'], reset: 'RUN' }
};

/** A part's supply pins that a run holds to their levels: a chip's by its kind, and every other part's `VCC`. */
export function baseHalfBoardSupplyPins(part: IBaseHalfBoardCircuitPart): readonly string[] {
	if (part.model.is === 'chip') {
		const supply = BASEHALF_BOARD_CHIP_SUPPLY[part.model.chip];
		return [supply.vcc, ...supply.needs];
	}
	return ['VCC'];
}

/** The pin a part's pins drive from: a chip's by its kind, and every other part's `VCC`. */
export function baseHalfBoardVccPin(part: IBaseHalfBoardCircuitPart): string {
	return part.model.is === 'chip' ? BASEHALF_BOARD_CHIP_SUPPLY[part.model.chip].vcc : 'VCC';
}

/**
 * The name of an RP2040's core regulator, a part of the run of its own
 * (docs/specs/board-running.md, "Its supplies", D208): the chip's name and
 * `/VREG`.
 */
export function baseHalfBoardCoreRegulator(chip: string): string {
	return `${chip}/VREG`;
}

/** The most a flash holds that an RP2040 reads in place: its window of 16 MB (R section 2.6.3). */
export const BASEHALF_BOARD_FLASH_MOST = 16 * 1024 * 1024;

/** An RP2040's QSPI pins with the pins of its flash on the same nets (docs/specs/board-running.md, "Its flash"). */
export const BASEHALF_BOARD_FLASH_LINES: readonly (readonly [string, string])[] = [
	['QSPI_CSn', 'CS'], ['QSPI_SCLK', 'CLK'], ['QSPI_SD0', 'IO0'], ['QSPI_SD1', 'IO1'], ['QSPI_SD2', 'IO2'], ['QSPI_SD3', 'IO3']
];

/** The two pins of a serial port: the one it sends on and the one its receiver reads. */
export interface IBaseHalfBoardSerialPins {
	readonly out: string;
	readonly in: string;
}

/**
 * Which pins of a chip its own hardware is on, by the chip's own names, from
 * its data sheet: its I2C bus, its SPI bus, its serial ports in the order of
 * their numbers, and the pins it measures, in the order of its channels. A
 * chip has only what is run of it (docs/specs/board-running.md, "The
 * buses").
 */
export interface IBaseHalfBoardChipPins {
	readonly i2c?: { readonly sda: string; readonly scl: string };
	readonly spi?: { readonly mosi: string; readonly miso: string; readonly sck: string };
	readonly serial?: readonly IBaseHalfBoardSerialPins[];
	readonly analog: readonly string[];
}

export const BASEHALF_BOARD_CHIP_PINS: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipPins>> = {
	// ADC6 and ADC7 are pins of the packages with 32 pins, and of no port.
	atmega328p: { i2c: { sda: 'PC4', scl: 'PC5' }, spi: { mosi: 'PB3', miso: 'PB4', sck: 'PB5' }, serial: [{ out: 'PD1', in: 'PD0' }], analog: ['PC0', 'PC1', 'PC2', 'PC3', 'PC4', 'PC5', 'ADC6', 'ADC7'] },
	// The ATtiny85's two buses are its one shift register, which the firmware clocks itself: not run as a bus.
	attiny85: { analog: ['PB5', 'PB2', 'PB4', 'PB3'] },
	// By Microchip's DS40002211A, Figure 1-1 (docs/specs/board-running.md, "The ATmega2560"): USART0 to USART3, and the
	// channels 0 to 7 on port F and 8 to 15 on port K.
	atmega2560: {
		i2c: { sda: 'PD1', scl: 'PD0' }, spi: { mosi: 'PB2', miso: 'PB3', sck: 'PB1' },
		serial: [{ out: 'PE1', in: 'PE0' }, { out: 'PD3', in: 'PD2' }, { out: 'PH1', in: 'PH0' }, { out: 'PJ1', in: 'PJ0' }],
		analog: ['PF0', 'PF1', 'PF2', 'PF3', 'PF4', 'PF5', 'PF6', 'PF7', 'PK0', 'PK1', 'PK2', 'PK3', 'PK4', 'PK5', 'PK6', 'PK7']
	},
	// By R Table 2 (docs/specs/board-running.md, "The RP2040", D208), at the pins the Arduino core for the RP2040 gives its
	// generic board: I2C0 for Wire, SPI0 for SPI, UART0 for Serial1 and UART1 for Serial2, and its USB's CDC port for Serial,
	// both ways at USB_DP; its ADC's channels 0 to 3.
	rp2040: {
		i2c: { sda: 'GPIO4', scl: 'GPIO5' }, spi: { mosi: 'GPIO19', miso: 'GPIO16', sck: 'GPIO18' },
		serial: [{ out: 'GPIO0', in: 'GPIO1' }, { out: 'GPIO8', in: 'GPIO9' }, { out: 'USB_DP', in: 'USB_DP' }],
		analog: ['GPIO26', 'GPIO27', 'GPIO28', 'GPIO29']
	}
};

/** The addresses a part on an I2C bus may have: the seven bits, without those the standard keeps for itself. */
export const BASEHALF_BOARD_I2C_ADDRESS_LEAST = 0x08;
export const BASEHALF_BOARD_I2C_ADDRESS_MOST = 0x77;

/** The pins a model needs its part to have, by the names the model knows them by. A supply needs those it names, and a chip its supply pins. */
export const BASEHALF_BOARD_MODEL_PINS: Readonly<Record<Exclude<BaseHalfBoardModel['is'], 'supply' | 'chip' | 'logic'>, readonly string[]>> = {
	i2c: ['SDA', 'SCL', 'VCC', 'GND'],
	// And its select, which its model names (D207).
	spi: ['MOSI', 'MISO', 'SCK', 'VCC', 'GND'],
	// And those of its bus: `SDA` and `SCL`, or `MOSI`, `SCK`, `CS`, and `DC` (D207).
	ssd1306: ['VCC', 'GND'],
	flash: ['CS', 'CLK', 'IO0', 'IO1', 'IO2', 'IO3', 'VCC', 'GND'],
	clock: ['OUT', 'VCC', 'GND'],
	reset: ['OUT', 'VCC', 'GND'],
	regulator: ['VIN', 'GND', 'VOUT'],
	resistor: ['1', '2'],
	capacitor: ['1', '2'],
	inductor: ['1', '2'],
	led: ['A', 'K'],
	diode: ['A', 'K'],
	button: ['1', '2'],
	// The actuators and the parts a world senses (docs/specs/world-running.md, "Actuators on a board").
	motor: ['1', '2'],
	// And the pins of its channels (D195).
	bridge: ['VM', 'GND'],
	stepper: ['STEP', 'DIR', 'VM', 'GND'],
	servo: ['SIG', 'VCC', 'GND'],
	mosfet: ['G', 'D', 'S'],
	potentiometer: ['1', '2', '3'],
	// Its outputs too, which its model names (D195).
	sensor: ['VCC', 'GND'],
	encoder: ['A', 'B', 'C'],
	// Heat (docs/specs/world-running.md, "Heat").
	heater: ['1', '2'],
	thermistor: ['1', '2']
};

/** A bridge of a motor driver: its two inputs and its two outputs, by the names of its pins (D195). */
export interface IBaseHalfBoardBridgeChannel {
	readonly in1: string;
	readonly in2: string;
	readonly out1: string;
	readonly out2: string;
}

/**
 * The bridges of a motor driver (D195): one, `IN1`, `IN2`, `OUT1`, and
 * `OUT2`; or two, by the DRV8833's names, `AIN1`, `AIN2`, `AOUT1`, `AOUT2`
 * and `BIN1`, `BIN2`, `BOUT1`, `BOUT2`, which share its `VM`, its `GND`, and
 * its enable.
 */
export const BASEHALF_BOARD_BRIDGE_ONE: readonly IBaseHalfBoardBridgeChannel[] = [{ in1: 'IN1', in2: 'IN2', out1: 'OUT1', out2: 'OUT2' }];
export const BASEHALF_BOARD_BRIDGE_TWO: readonly IBaseHalfBoardBridgeChannel[] = [{ in1: 'AIN1', in2: 'AIN2', out1: 'AOUT1', out2: 'AOUT2' }, { in1: 'BIN1', in2: 'BIN2', out1: 'BOUT1', out2: 'BOUT2' }];

/** The bridges of a motor driver's model. */
export function baseHalfBoardBridgeChannels(model: Extract<BaseHalfBoardModel, { is: 'bridge' }>): readonly IBaseHalfBoardBridgeChannel[] {
	return model.channels === 2 ? BASEHALF_BOARD_BRIDGE_TWO : BASEHALF_BOARD_BRIDGE_ONE;
}

/** The pins of a motor driver's bridges, in their order. */
export function baseHalfBoardBridgePins(model: Extract<BaseHalfBoardModel, { is: 'bridge' }>): readonly string[] {
	return baseHalfBoardBridgeChannels(model).flatMap(channel => [channel.in1, channel.in2, channel.out1, channel.out2]);
}

/** The pins a model takes where its part names them, and does without where it does not: a bridge's enable, a step driver's enable and its pins of microsteps. */
export const BASEHALF_BOARD_MODEL_OPTIONAL_PINS: Readonly<Partial<Record<BaseHalfBoardModel['is'], readonly string[]>>> = {
	bridge: ['EN', 'VCC'],
	stepper: ['EN', 'MS1', 'MS2', 'MS3'],
	// A display's reset (D207).
	ssd1306: ['RES']
};

/** The pins of a display's bus (D207). */
export const BASEHALF_BOARD_DISPLAY_BUS_PINS: Readonly<Record<'i2c' | 'spi', readonly string[]>> = { i2c: ['SDA', 'SCL'], spi: ['MOSI', 'SCK', 'CS', 'DC'] };

/** The name in a set of pressed parts by which a contact of an encoder is closed: `ENC1.A`. */
export function baseHalfBoardContact(part: string, contact: 'A' | 'B'): string {
	return `${part}.${contact}`;
}

/** A part of the circuit: its model, and the node each of its pins is on. */
export interface IBaseHalfBoardCircuitPart {
	readonly name: string;
	readonly model: BaseHalfBoardModel;
	/** The node of each pin, by the pin's name: the name of its net, or a node of its own for a pin in no net. */
	readonly nodes: ReadonlyMap<string, string>;
	/**
	 * The part this one is inside of, which the board names in its place: an
	 * RP2040's core regulator is its chip's (D208), and its figures are the
	 * chip's data sheet's.
	 */
	readonly within?: string;
}

/**
 * An RP2040's core regulator as the run takes it (docs/specs/board-running.md,
 * "Its supplies", D208), by R Table 193: 1.1 V, the voltage it starts at, up
 * to 100 mA, from an input of 1.63 to 3.63 V; R gives no dropout and no
 * current of its own, so it drops what its least input allows, 0.53 V at any
 * current, and draws none.
 */
export const BASEHALF_BOARD_CORE_REGULATOR = { is: 'regulator', volts: 1.1, amps: 0.1, dropout: 0.53, dropoutLeast: 0.53, quiescent: 0, inputVolts: 3.63 } as const;

export interface IBaseHalfBoardCircuit {
	readonly parts: readonly IBaseHalfBoardCircuitPart[];
	/** The names of the nets, which are nodes; a pin in no net is a node of its own and is not listed. */
	readonly nets: readonly string[];
	/**
	 * What the currents of a run take of the parts beside their models, for
	 * a board with a supply (docs/specs/board-running.md, "The currents of a
	 * run"): a run of a circuit without it is a run of levels alone.
	 */
	readonly electrical?: IBaseHalfBoardElectrical;
	/** The bodies the board's heaters heat and its thermistors read, by their names, in the order of the file (docs/specs/world-running.md, "Bodies"). */
	readonly bodies?: ReadonlyMap<string, IBaseHalfBoardBody>;
}

/**
 * What the solve of the currents takes of a part beside its model, from its
 * `value` and its footprint, and what the report says beside it; read in
 * basehalfBoardRatings.ts.
 */
export type BaseHalfBoardPartFigures =
	/** `size`: the size of its footprint its `watts` are by, where the model gives none. */
	| { readonly is: 'resistor'; readonly ohms: number; readonly watts: number | undefined; readonly size: string | undefined; readonly note?: string }
	/** `amps`: its most current, where its model gives it: a light is held to no current of a typical one (D196). */
	| { readonly is: 'led'; readonly volts: number; readonly amps: number | undefined; readonly note?: string }
	/**
	 * `dropout`: what it drops at the current `amps`, and `dropoutLeast`
	 * what it drops at no current, on a line between (D196); `rated`: the
	 * most current it gives, where its model gives it; `thermal`: the
	 * resistance of its package from its inside to the air, in degrees
	 * Celsius for each watt, by which the heat it takes is what lets its
	 * inside rise from the air to `junction`, its most temperature: none
	 * where it is held to no heat, as a regulator whose model gives neither
	 * its `junction` nor its `watts` is (D196); `package`: the package its
	 * `thermal` is by, where the model gives no `watts`; `enable`: its
	 * enable pin, by the name the model knows it by, with the voltage from
	 * which it gives; `network`: how its junction follows its heat over time,
	 * its package's terms of a time and a share of `thermal`, and the package
	 * they are of, `networkOf` (D241).
	 */
	| { readonly is: 'regulator'; readonly dropout: number; readonly dropoutLeast: number; readonly amps: number; readonly rated: number | undefined; readonly quiescent: number; readonly thermal: number | undefined; readonly junction: number; readonly package: string | undefined; readonly enable?: { readonly pin: string; readonly volts: number }; readonly network?: readonly (readonly [number, number])[]; readonly networkOf?: string; readonly note?: string }
	| { readonly is: 'supply'; readonly ohms: number; readonly amps: number | undefined; readonly capacity: number | undefined; readonly henries?: number; readonly pulse?: number; readonly pulseSeconds?: number }
	/**
	 * A MOSFET's heat (D191): `thermal`, the resistance of its package from
	 * its junction to the air, by which its junction warms above the air,
	 * none where it is held to no heat; `junction`, the most temperature of
	 * its junction; `package`, the package its `thermal` is by, where the model
	 * gives no `watts`; and `switching`, the time its drain takes to rise or
	 * fall, in seconds.
	 */
	| { readonly is: 'mosfet'; readonly thermal: number | undefined; readonly junction: number; readonly package: string | undefined; readonly switching: number; readonly note?: string }
	/** The whole resistance of a potentiometer, from pad 1 to pad 3 (docs/specs/world-running.md, "Actuators on a board"). */
	| { readonly is: 'potentiometer'; readonly ohms: number }
	/**
	 * A capacitor (D204): its `farads`; its equivalent series resistance,
	 * `ohms`, 0 for the ideal law; the most voltage it is rated for, `volts`,
	 * none where it is held to none; and the resistance its leakage is across
	 * it, `leakOhms`, its rated voltage over the current it leaks there, none
	 * where its part gives no leakage.
	 */
	| { readonly is: 'capacitor'; readonly farads: number; readonly ohms: number; readonly volts: number | undefined; readonly leakOhms: number | undefined; readonly ripple: number | undefined }
	/** An inductor (D206): its `henries`, the resistance of its winding, `ohms`, 0 for the ideal law, and its rated current, `amps`, none where it is held to none. */
	| { readonly is: 'inductor'; readonly henries: number; readonly ohms: number; readonly amps: number | undefined };

/** The figures of a board's parts, by their names, and the resistors whose ohms are not known for want of a `value`. */
export interface IBaseHalfBoardElectrical {
	readonly parts: ReadonlyMap<string, BaseHalfBoardPartFigures>;
	readonly unknown: readonly string[];
}

/** The node of a pin that is in no net. No net has such a name. */
export function baseHalfBoardLoneNode(part: string, pin: string): string {
	return `~${part}.${pin}`;
}

/** What a pin of the microcontroller does at a moment: an RP2040's pin may hold its pull-down too (D208). */
export type BaseHalfBoardPinState = 'high' | 'low' | 'input' | 'pullup' | 'pulldown';

/** What a net is at: high, low, held by nothing, or held both ways weakly. */
export type BaseHalfBoardLevel = 'high' | 'low' | 'none' | 'unknown';

export type BaseHalfBoardRunFindingKind = 'conflict' | 'floating' | 'no power' | 'unknown' | 'no resistor' | 'unsettled' | 'no pull-up' | 'not on the bus' | 'same address' | 'over rating' | 'dim' | 'low supply' | 'no pull-down' | 'too hot' | 'no answer' | 'wrong mode' | 'no flash' | 'stopped';

/** What a solving of the circuit found wrong, without the time, which the run adds. */
export interface IBaseHalfBoardCircuitFinding {
	readonly kind: BaseHalfBoardRunFindingKind;
	/** A pin (`U1.PB5`), a net, or a part. */
	readonly where: string;
	readonly message: string;
	/** For a conflict: the pins that hold the net, each as `PART.PIN`, by which a view shows where it is. */
	readonly pins?: readonly string[];
}

/** The circuit at one moment. */
export interface IBaseHalfBoardCircuitState {
	/** The level of a node, from every driver whose level reaches it. */
	level(node: string): BaseHalfBoardLevel;
	/**
	 * The level of a part's pin as the part reads it: over its own ground,
	 * its `GND`, and a MOSFET's gate over its source (D234). A level is a
	 * voltage over the ground of what drives it: the pin at 0 V of a supply,
	 * and the `GND` of a part. A part reads only the levels whose ground a way
	 * joins to its own; one held over a ground that nothing joins to its own
	 * is no level for it, since no current comes back between the two. On a
	 * board without a supply it is the node's level.
	 */
	levelFor(part: IBaseHalfBoardCircuitPart, pin: string): BaseHalfBoardLevel;
	/**
	 * The drivers, each as `PART.PIN`, whose levels reach a part's pin but
	 * over a ground that nothing joins to the part's, where the part reads no
	 * level there for that alone (D234); none otherwise.
	 */
	apart(part: IBaseHalfBoardCircuitPart, pin: string): readonly string[];
	/** Whether two drivers hold a node to different levels over one ground: its level is then no question of weak holds. */
	conflicted(node: string): boolean;
	/** The lights that are on. */
	readonly lit: ReadonlySet<string>;
	readonly findings: readonly IBaseHalfBoardCircuitFinding[];
	/** The MOSFETs that conduct in it (D187). */
	readonly conducting?: ReadonlySet<string>;
	/** The regulators that drive their outputs in it (D211). */
	readonly giving?: ReadonlySet<string>;
	/**
	 * The nodes of the drivers whose levels reach a node that nothing drives:
	 * those that hold it high and those that hold it low, through what
	 * carries a level weakly (docs/specs/board-running.md, "The level of a
	 * net that both reach", D187).
	 */
	holding?(node: string): { readonly high: readonly string[]; readonly low: readonly string[] };
}

interface IDrive {
	readonly high: boolean;
	readonly who: string;
	/**
	 * What its level is over (D234): the supply whose pin it is, by the
	 * supply's name, or the node of the ground of the part that drives.
	 */
	readonly supply?: string;
	readonly ground?: string;
}

/**
 * Works out the circuit for what the microcontroller's pins do and which
 * buttons are pressed. `pinStates` gives each pin of the chip by its name;
 * a chip that has no power drives nothing. `others` gives what the pins of
 * the clocks and the logic parts do, by the part's name and the pin's: a
 * pin that is not among them drives nothing. `given` are the MOSFETs that
 * conduct and `giving` the regulators that give, where the currents of the
 * state say so: the levels follow the solve (D187, D211).
 */
export function solveBaseHalfBoardCircuit(circuit: IBaseHalfBoardCircuit, pinStates: ReadonlyMap<string, BaseHalfBoardPinState>, pressed: ReadonlySet<string>, others?: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, given?: ReadonlySet<string>, giving?: ReadonlySet<string>): IBaseHalfBoardCircuitState {
	// The MOSFETs that conduct by the voltages of their gates, where the currents of the state say so (D187).
	if (given) {
		return solveWithSwitches(circuit, pinStates, pressed, given, others, giving);
	}
	// A MOSFET conducts while its gate reaches a high, which the levels it joins may change: the circuit is worked out
	// again until the MOSFETs that conduct are those whose gates the levels hold high (docs/specs/world-running.md).
	const mosfets = circuit.parts.filter(part => part.model.is === 'mosfet');
	let conducting: ReadonlySet<string> = new Set();
	let state = solveWithSwitches(circuit, pinStates, pressed, conducting, others, giving);
	for (let round = 0; round <= mosfets.length && mosfets.length > 0; round++) {
		const next = new Set(mosfets.filter(part => state.levelFor(part, 'G') === 'high').map(part => part.name));
		if (next.size === conducting.size && [...next].every(name => conducting.has(name))) {
			break;
		}
		conducting = next;
		state = solveWithSwitches(circuit, pinStates, pressed, conducting, others, giving);
	}
	return state;
}

/** The circuit with these buttons pressed, these MOSFETs conducting, and, where the currents say so, these regulators giving (D211). */
function solveWithSwitches(circuit: IBaseHalfBoardCircuit, pinStates: ReadonlyMap<string, BaseHalfBoardPinState>, pressed: ReadonlySet<string>, conducting: ReadonlySet<string>, others?: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, solved?: ReadonlySet<string>): IBaseHalfBoardCircuitState {
	const findings: IBaseHalfBoardCircuitFinding[] = [];

	// A pressed button makes its two nodes one, and so does a closed contact of an encoder and a MOSFET that conducts.
	const joined = new Map<string, string>();
	const root = (node: string): string => {
		let at = node;
		for (let next = joined.get(at); next !== undefined; next = joined.get(at)) {
			at = next;
		}
		return at;
	};
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => root(part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin));
	const join = (part: IBaseHalfBoardCircuitPart, one: string, other: string) => {
		const a = nodeOf(part, one), b = nodeOf(part, other);
		if (a !== b) {
			joined.set(a, b);
		}
	};
	for (const part of circuit.parts) {
		if (part.model.is === 'button' && pressed.has(part.name)) {
			join(part, '1', '2');
		} else if (part.model.is === 'encoder') {
			for (const contact of ['A', 'B'] as const) {
				if (pressed.has(baseHalfBoardContact(part.name, contact))) {
					join(part, contact, 'C');
				}
			}
		} else if (part.model.is === 'mosfet' && conducting.has(part.name)) {
			join(part, 'D', 'S');
		}
	}

	// What drives each node, what holds it weakly, and what joins it weakly to another.
	const strong = new Map<string, IDrive[]>();
	const pulled = new Map<string, boolean>();
	// An RP2040's pin with its pull-down holds its net low weakly (D208).
	const pulledDown = new Set<string>();
	const through = new Map<string, string[]>();
	// What a diode carries, one way for each level (D187): from a node, the node a high comes from, and the node a low comes from.
	const highFrom = new Map<string, string[]>();
	const lowFrom = new Map<string, string[]>();
	const drive = (node: string, high: boolean, who: string, over: { readonly supply?: string; readonly ground?: string }) => {
		const list = strong.get(node) ?? [];
		list.push({ high, who, ...over });
		strong.set(node, list);
	};
	/** The node of a part's ground: its `GND`, and a MOSFET's source, over which its gate is (D234). */
	const groundNodeOf = (part: IBaseHalfBoardCircuitPart) => nodeOf(part, part.model.is === 'mosfet' ? 'S' : 'GND');
	const chipPart = circuit.parts.find(part => part.model.is === 'chip');
	for (const part of circuit.parts) {
		const model = part.model;
		if (model.is === 'supply') {
			// Each pin over the supply's own pin at 0 V (D234).
			for (const [pin, volts] of model.volts) {
				drive(nodeOf(part, pin), volts > 0, `${part.name}.${pin}`, { supply: part.name });
			}
		} else if (model.is === 'resistor' || model.is === 'motor' || model.is === 'inductor' || model.is === 'potentiometer' || model.is === 'heater' || model.is === 'thermistor' || model.is === 'sensor') {
			// A motor's winding, an inductor, the two halves of a potentiometer, a heater, and a thermistor carry a level weakly, as a
			// resistor does (D206);
			// an analog sensor's output, a voltage between its supply and its ground, is held weakly by both (D195).
			const ways = model.is === 'potentiometer' ? [['1', '2'], ['2', '3']] : model.is === 'sensor' ? model.outputs.flatMap(output => [['VCC', output], [output, 'GND']]) : [['1', '2']];
			for (const [one, other] of ways) {
				const a = nodeOf(part, one), b = nodeOf(part, other);
				through.set(a, [...through.get(a) ?? [], b]);
				through.set(b, [...through.get(b) ?? [], a]);
			}
		} else if (model.is === 'diode' || model.is === 'mosfet') {
			// A high from its anode reaches its cathode, and a low from its cathode its anode: nothing goes back. A MOSFET's body diode
			// is a diode from its source to its drain, on or off (D211).
			const a = nodeOf(part, model.is === 'mosfet' ? 'S' : 'A'), k = nodeOf(part, model.is === 'mosfet' ? 'D' : 'K');
			if (a !== k) {
				highFrom.set(k, [...highFrom.get(k) ?? [], a]);
				lowFrom.set(a, [...lowFrom.get(a) ?? [], k]);
			}
		} else if (model.is === 'clock' || model.is === 'reset' || model.is === 'logic' || model.is === 'bridge' || model.is === 'i2c' || model.is === 'spi') {
			// And the pins a part of registers drives, each low or let go (D213).
			for (const [pin, state] of others?.get(part.name) ?? []) {
				if (state === 'high' || state === 'low') {
					drive(nodeOf(part, pin), state === 'high', `${part.name}.${pin}`, { ground: groundNodeOf(part) });
				}
			}
		} else if (model.is === 'chip') {
			for (const [pin, state] of pinStates) {
				if (state === 'high' || state === 'low') {
					drive(nodeOf(part, pin), state === 'high', `${part.name}.${pin}`, { ground: groundNodeOf(part) });
				} else if (state === 'pullup') {
					pulled.set(nodeOf(part, pin), true);
				} else if (state === 'pulldown') {
					pulledDown.add(nodeOf(part, pin));
				}
			}
		}
	}

	/** Whether the board has a supply: on one without, a level is over no ground of its own, as before D234. */
	const supplied = circuit.parts.some(part => part.model.is === 'supply');
	/**
	 * The ground of a node (D234): the supplies whose pins at 0 V reach it,
	 * through what carries a low, as a part's `GND` is joined to a supply's 0 V
	 * by its net, a resistor, or a switch that is closed. A supply's other
	 * pins stop the search, as they hold their nets above it.
	 */
	const grounds = new Map<string, ReadonlySet<string>>();
	const groundOf = (start: string): ReadonlySet<string> => {
		const node = root(start);
		let known = grounds.get(node);
		if (!known) {
			const found = new Set<string>();
			const seen = new Set([node]);
			for (const queue = [node]; queue.length > 0;) {
				const at = queue.pop()!;
				const supplies = (strong.get(at) ?? []).filter(driver => driver.supply !== undefined);
				supplies.filter(driver => !driver.high).forEach(driver => found.add(driver.supply!));
				if (supplies.length > 0) {
					continue;
				}
				for (const other of [...through.get(at) ?? [], ...lowFrom.get(at) ?? []]) {
					if (!seen.has(other)) {
						seen.add(other);
						queue.push(other);
					}
				}
			}
			known = found;
			grounds.set(node, known);
		}
		return known;
	};
	/** What a driver's level is over: nothing on a board without a supply, where it is over any. */
	const overOf = (driver: IDrive): ReadonlySet<string> | undefined =>
		!supplied ? undefined : driver.supply !== undefined ? new Set([driver.supply]) : driver.ground !== undefined ? groundOf(driver.ground) : undefined;
	/** Whether two grounds are joined: they share a supply's 0 V. */
	const meets = (one: ReadonlySet<string> | undefined, other: ReadonlySet<string> | undefined) =>
		!one || !other || [...one].some(supply => other.has(supply));

	/**
	 * The levels that reach a node, and whether they are driven there or come
	 * weakly; with `nodes`, the nodes of the drivers whose levels reach it are
	 * put in it.
	 */
	const reach = (node: string, nodes?: { readonly high: string[]; readonly low: string[] }, ground?: ReadonlySet<string>): { readonly high: boolean; readonly low: boolean; readonly driven: boolean } => {
		// With `ground`, only the drivers whose levels are over it count: a net that only others drive is passed through, as one
		// that nothing drives (D234).
		const holders = (at: string): readonly IDrive[] | undefined => {
			const all = strong.get(at);
			const mine = all && ground ? all.filter(driver => meets(overOf(driver), ground)) : all;
			return mine && mine.length > 0 ? mine : undefined;
		};
		const pulls = !ground || !chipPart || meets(groundOf(groundNodeOf(chipPart)), ground);
		const drivers = holders(node);
		if (drivers) {
			return { high: drivers.some(driver => driver.high), low: drivers.some(driver => !driver.high), driven: true };
		}
		// A diode carries one level one way: each level is then sought by itself, along what carries it.
		const ways = highFrom.size > 0 ? [true, false] : [undefined];
		let high = false, low = false;
		for (const way of ways) {
			const seen = new Set([node]);
			const queue = [node];
			for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
				if (pulled.get(next) && way !== false && pulls) {
					high = true;
				}
				if (pulledDown.has(next) && way !== true && pulls) {
					low = true;
				}
				const oneWay = way === true ? highFrom.get(next) : way === false ? lowFrom.get(next) : undefined;
				for (const other of oneWay ? [...through.get(next) ?? [], ...oneWay] : through.get(next) ?? []) {
					if (seen.has(other)) {
						continue;
					}
					seen.add(other);
					const beyond = holders(other);
					if (beyond) {
						const highs = way !== false && beyond.some(driver => driver.high), lows = way !== true && beyond.some(driver => !driver.high);
						high = high || highs;
						low = low || lows;
						if (highs) {
							nodes?.high.push(other);
						}
						if (lows) {
							nodes?.low.push(other);
						}
					} else {
						queue.push(other);
					}
				}
			}
		}
		return { high, low, driven: false };
	};

	// A regulator drives its output while its input is high and its ground low, and its enable, where it names one, has
	// a high: one that a weak high and a weak low both reach counts as on, and its voltage decides where the currents are
	// worked out. One regulator may feed another, or hold another's enable.
	const regulators = circuit.parts.filter(part => part.model.is === 'regulator');
	const giving = new Set<string>();
	// Where the currents of the state say which regulators give, the levels follow them (D211).
	for (const part of solved ? regulators : []) {
		if (solved!.has(part.name)) {
			giving.add(part.name);
			drive(nodeOf(part, 'VOUT'), true, `${part.name}.VOUT`, { ground: groundNodeOf(part) });
		}
	}
	for (let changed = !solved; changed;) {
		changed = false;
		for (const part of regulators) {
			if (giving.has(part.name)) {
				continue;
			}
			// Its input and its enable over its own ground (D234).
			const own = supplied ? groundOf(groundNodeOf(part)) : undefined;
			const input = reach(nodeOf(part, 'VIN'), undefined, own), ground = reach(nodeOf(part, 'GND'), undefined, own);
			const enable = part.model.is === 'regulator' ? part.model.enable : undefined;
			if (input.high && !input.low && ground.low && !ground.high && (enable === undefined || reach(nodeOf(part, enable), undefined, own).high)) {
				giving.add(part.name);
				drive(nodeOf(part, 'VOUT'), true, `${part.name}.VOUT`, { ground: groundNodeOf(part) });
				changed = true;
			}
		}
	}

	/** Whether drivers hold a node to two levels over one ground: two over grounds that nothing joins carry no current between them (D234). */
	const fought = (drivers: readonly IDrive[]) => drivers.some(high => high.high && drivers.some(low => !low.high && meets(overOf(high), overOf(low))));
	for (const [node, drivers] of strong) {
		if (fought(drivers)) {
			findings.push({
				kind: 'conflict', where: node,
				message: `${drivers.map(driver => `${driver.who} holds it ${driver.high ? 'high' : 'low'}`).join(', and ')}: two drivers hold ${node.startsWith('~') ? 'one pin' : `the net "${node}"`} to different levels.`,
				pins: drivers.map(driver => driver.who)
			});
		}
	}

	// A state does not change once it is worked out, so each node's level is worked out once, when it is first asked.
	const levels = new Map<string, BaseHalfBoardLevel>();
	const level = (node: string): BaseHalfBoardLevel => {
		let known = levels.get(node);
		if (known === undefined) {
			const reached = reach(root(node));
			known = reached.high && reached.low ? 'unknown' : reached.high ? 'high' : reached.low ? 'low' : 'none';
			levels.set(node, known);
		}
		return known;
	};

	// Lights in a row light each other's way (D232): a high reaches a light's anode through the lights before it, each from its
	// anode to its cathode, and a low its cathode through the lights after it. Only a light's own lighting is by this: the
	// level of a net is not, since what comes through a light is short of a level by the light's forward voltage.
	const leds = circuit.parts.filter(part => part.model.is === 'led').map(part => ({ part, a: nodeOf(part, 'A'), k: nodeOf(part, 'K') }));
	const throughLights = (node: string, high: boolean, own: IBaseHalfBoardCircuitPart, seen = new Set<string>([node])): boolean => {
		for (const { part, a, k } of leds) {
			const from = high ? k : a, to = high ? a : k;
			if (part === own || from !== node || a === k || seen.has(to)) {
				continue;
			}
			seen.add(to);
			const beyond = reach(to);
			if ((high ? beyond.high && !beyond.low : beyond.low && !beyond.high) || (!beyond.high && !beyond.low && throughLights(to, high, own, seen))) {
				return true;
			}
		}
		return false;
	};
	const lit = new Set<string>();
	for (const { part, a, k } of leds) {
		const anode = reach(a), cathode = reach(k);
		const high = anode.high || (!anode.low && throughLights(a, true, part)), low = cathode.low || (!cathode.high && throughLights(k, false, part));
		// A side that both levels reach, as one on a net two drivers fight over, has no level that lights a light.
		if (high && !anode.low && low && !cathode.high) {
			lit.add(part.name);
			if (anode.driven && cathode.driven) {
				findings.push({ kind: 'no resistor', where: part.name, message: `"${part.name}" is lit with no resistor on its way: its two sides are driven high and low.` });
			}
		}
	}
	const conflicted = (node: string) => {
		const drivers = strong.get(root(node));
		return !!drivers && fought(drivers);
	};
	// A part reads its pins over its own ground (D234).
	const levelsOver = new Map<string, BaseHalfBoardLevel>();
	const levelFor = (part: IBaseHalfBoardCircuitPart, pin: string): BaseHalfBoardLevel => {
		const node = nodeOf(part, pin);
		if (!supplied) {
			return level(node);
		}
		const own = groundOf(groundNodeOf(part));
		const key = `${node}\u0000${[...own].join('\u0000')}`;
		let known = levelsOver.get(key);
		if (known === undefined) {
			const reached = reach(node, undefined, own);
			known = reached.high && reached.low ? 'unknown' : reached.high ? 'high' : reached.low ? 'low' : 'none';
			levelsOver.set(key, known);
		}
		return known;
	};
	const apart = (part: IBaseHalfBoardCircuitPart, pin: string): readonly string[] => {
		if (!supplied || levelFor(part, pin) !== 'none') {
			return [];
		}
		const node = nodeOf(part, pin);
		const nodes = { high: [] as string[], low: [] as string[] };
		if (!strong.has(node)) {
			reach(node, nodes);
		}
		return [...new Set((strong.has(node) ? [node] : [...nodes.high, ...nodes.low]).flatMap(each => (strong.get(each) ?? []).map(driver => driver.who)))];
	};
	const holding = (node: string) => {
		const nodes = { high: [] as string[], low: [] as string[] };
		reach(root(node), nodes);
		return nodes;
	};
	// The inputs a part reads at every moment, each held over a ground that nothing joins to the part's, are `floating` (D234):
	// a motor driver's, a step driver's, a servo's, a MOSFET's gate, and a regulator's enable.
	for (const part of supplied ? circuit.parts : []) {
		const model = part.model;
		const inputs = model.is === 'bridge' ? [...baseHalfBoardBridgeChannels(model).flatMap(channel => [channel.in1, channel.in2]), 'EN']
			: model.is === 'stepper' ? ['STEP', 'DIR', 'EN', 'MS1', 'MS2', 'MS3']
				: model.is === 'servo' ? ['SIG']
					: model.is === 'mosfet' ? ['G']
						: model.is === 'regulator' && model.enable !== undefined ? [model.enable]
							: [];
		for (const pin of inputs.filter(each => part.nodes.has(each))) {
			const who = apart(part, pin);
			if (who.length > 0) {
				const where = `${part.name}.${pin}`;
				findings.push({
					kind: 'floating', where,
					message: `${where} is on the net "${nodeOf(part, pin)}", and ${who.join(', ')} ${who.length === 1 ? 'holds' : 'hold'} it over a ground that nothing joins to the ${model.is === 'mosfet' ? 'source' : 'GND'} of "${part.name}": no current comes back between the two, so "${part.name}" reads no level there. Join the grounds.`,
					pins: [where, ...who]
				});
			}
		}
	}
	return { level, levelFor, apart, conflicted, lit, findings, conducting, giving, holding };
}

/**
 * The voltage of the supply that holds a node high: that of a supply's pin or
 * of a regulator's output on the node, or of the first found behind
 * resistors. Nothing when no supply and no regulator leads there. The
 * circuit works with levels; this is for what a chip measures against its
 * own supply (docs/specs/board-running.md, "What the chip measures").
 */
export function baseHalfBoardSupplyVolts(circuit: IBaseHalfBoardCircuit, node: string): number | undefined {
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const seen = new Set([node]);
	const queue = [node];
	for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
		for (const part of circuit.parts) {
			const model = part.model;
			if (model.is === 'supply') {
				for (const [pin, volts] of model.volts) {
					if (volts > 0 && nodeOf(part, pin) === at) {
						return volts;
					}
				}
			} else if (model.is === 'regulator' && nodeOf(part, 'VOUT') === at) {
				return model.volts;
			}
		}
		for (const part of circuit.parts) {
			// Behind resistors, diodes, and inductors (D206).
			if (part.model.is !== 'resistor' && part.model.is !== 'diode' && part.model.is !== 'inductor') {
				continue;
			}
			// A diode is followed from its cathode to its anode alone: what feeds it is on its anode's side.
			const diode = part.model.is === 'diode';
			const a = nodeOf(part, diode ? 'K' : '1'), b = nodeOf(part, diode ? 'A' : '2');
			const other = a === at ? b : b === at && !diode ? a : undefined;
			if (other !== undefined && !seen.has(other)) {
				seen.add(other);
				queue.push(other);
			}
		}
	}
	return undefined;
}
