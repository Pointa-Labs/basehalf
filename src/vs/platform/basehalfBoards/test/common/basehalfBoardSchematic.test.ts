/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { encodeBaseHalfWorldPng } from '../../../basehalfWorlds/common/basehalfWorldPng.js';
import { IBaseHalfBoard, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematic.js';
import { layOutBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicLayout.js';
import { baseHalfBoardSchematicParts } from '../../common/basehalfBoardSchematicParts.js';
import { baseHalfBoardSchematicPictureSize, drawBaseHalfBoardSchematicPicture, writeBaseHalfBoardSchematicSvg } from '../../common/basehalfBoardSchematicPicture.js';
import { checkBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicRules.js';

/**
 * A library of footprints for the tests of the schematic: each name is so
 * many pads in a row: the count after the letters of a family of pins
 * (`pinrow4`, `soic8`, `tqfp32`), five for `sot23_5`, three for `sot23`, and
 * two for a chip of two pads by its size (`0603`) and every other name.
 */
function footprints(name: string): IBaseHalfBoardFootprint {
	const counted = /^(?:pinrow|soic|dip|tqfp|pot|pad)(\d+)$/.exec(name);
	const count = counted ? Number(counted[1]) : name === 'sot23_5' ? 5 : name === 'sot23' ? 3 : 2;
	const pads = Array.from({ length: count }, (_, index) => ({ pin: String(index + 1), at: [index * 2, 0] as const, size: [1, 1] as const, round: 0, rotate: 0, drill: undefined, corners: undefined }));
	return { pads, holes: [], lines: [], body: undefined, overEdge: false };
}

/** The pins of an ATmega328P in its TQFP of 32 pins, as the conveyor's board of a trial names them. */
const ATMEGA328P_PINS = {
	PD3: 1, PD4: 2, GND: [3, 5, 21], VCC: [4, 6], XTAL1: 7, XTAL2: 8, PD5: 9, PD6: 10, PD7: 11, PB0: 12, PB1: 13, PB2: 14, PB3: 15, PB4: 16,
	PB5: 17, AVCC: 18, ADC6: 19, AREF: 20, ADC7: 22, PC0: 23, PC1: 24, PC2: 25, PC3: 26, PC4: 27, PC5: 28, RESET: 29, PD0: 30, PD1: 31, PD2: 32
};

/** A board of a part of each kind the schematic draws, each told by what tells it, wired as small circuits are. */
const KINDS_BOARD = JSON.stringify({
	board: 1,
	outline: { rect: [120, 80] },
	parts: [
		{ name: 'J1', footprint: 'pinrow2', at: [-50, 30], value: '12V in', pins: { VIN: 1, GND: 2 }, model: { is: 'supply', volts: { VIN: 12, GND: 0 } } },
		{ name: 'U1', footprint: 'sot23_5', at: [-40, 30], value: 'AP2112K-3.3', pins: { VIN: 1, GND: 2, EN: 3, NC: 4, VOUT: 5 }, model: { is: 'regulator', volts: 5 } },
		{ name: 'U2', footprint: 'tqfp32', at: [0, 0], value: 'ATmega328P-AU', pins: ATMEGA328P_PINS, model: { is: 'atmega328p', clock: 16000000 } },
		{ name: 'R1', footprint: '0603', at: [10, 10], value: '10k' },
		{ name: 'C1', footprint: '0603', at: [12, 10], value: '100nF' },
		{ name: 'C2', footprint: 'electrolytic_p2.5mm', at: [14, 10], value: '100uF 25V' },
		{ name: 'L1', footprint: '0805', at: [16, 10], value: '10uH' },
		{ name: 'Y1', footprint: 'hc49', at: [18, 10], value: '16MHz' },
		{ name: 'F1', footprint: '1812', at: [-45, 20], value: 'PTC 1.5A hold 24V', model: { is: 'resistor', ohms: 0.1 } },
		{ name: 'RV1', footprint: 'pot3', at: [20, 10], value: '10k', model: { is: 'potentiometer', ohms: 10000 } },
		{ name: 'TH1', footprint: 'pinrow2', at: [22, 10], value: 'NTC 100k', model: { is: 'thermistor', ohms: 100000, beta: 3950 } },
		{ name: 'H1', footprint: 'pinrow2', at: [24, 10], value: 'heater 12V 40W', model: { is: 'heater', watts: 40, volts: 12, body: 'block' } },
		{ name: 'LA1', footprint: 'pinrow2', at: [26, 10], value: 'work lamp 12V 3W', model: { is: 'resistor', ohms: 48 } },
		{ name: 'D1', footprint: 'sod123', at: [28, 10], value: '1N4148W', pins: { K: 1, A: 2 } },
		{ name: 'D2', footprint: 'sod123', at: [30, 10], value: 'BZX84C5V1', pins: { K: 1, A: 2 } },
		{ name: 'D3', footprint: '0603', at: [32, 10], value: 'red', pins: { K: 1, A: 2 }, model: 'led' },
		{ name: 'D4', footprint: '0603', at: [34, 10], value: 'green', pins: { K: 1, A: 2 } },
		{ name: 'Q1', footprint: 'sot23', at: [36, 10], value: 'AO3400A', pins: { G: 1, S: 2, D: 3 }, model: { is: 'mosfet' } },
		{ name: 'Q2', footprint: 'sot23', at: [38, 10], value: 'AO3401A', pins: { G: 1, S: 2, D: 3 } },
		{ name: 'Q3', footprint: 'sot23', at: [40, 10], value: '2N3904', pins: { B: 1, E: 2, C: 3 } },
		{ name: 'Q4', footprint: 'sot23', at: [42, 10], value: 'BC557', pins: { B: 1, E: 2, C: 3 } },
		{ name: 'SW1', footprint: 'pinrow2', at: [44, 10], value: 'START button', model: 'button' },
		{ name: 'SW2', footprint: 'pinrow2', at: [46, 10], value: 'X end stop', model: 'button' },
		{ name: 'SW3', footprint: 'pinrow2', at: [48, 10], value: 'stop key', model: { is: 'button', normally: 'closed' } },
		{ name: 'BT1', footprint: 'pinrow2', at: [-50, 20], value: 'Li-ion cell', pins: { POS: 1, NEG: 2 }, model: { is: 'supply', volts: { POS: 3.7, NEG: 0 }, capacity: 2000 } },
		{ name: 'M1', footprint: 'pinrow2', at: [50, 10], value: 'gear motor', model: { is: 'motor' } },
		{ name: 'JM1', footprint: 'pinrow4', at: [52, 20], value: 'X motor', pins: { '2B': 1, '2A': 2, '1A': 3, '1B': 4 } },
		{ name: 'S1', footprint: 'pinrow3', at: [54, 10], value: 'servo', pins: { SIG: 1, VCC: 2, GND: 3 }, model: { is: 'servo' } },
		{ name: 'TP1', footprint: 'pad1', at: [56, 10], value: 'test pad' },
		{ name: 'U3', footprint: 'soic8', at: [30, -20], value: 'DRV8833', pins: { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6, EN: 7, NC: 8 }, model: { is: 'bridge' } },
		{ name: 'U4', footprint: 'dip16', at: [40, -20], value: 'A4988 carrier', pins: { EN: 1, MS1: 2, MS2: 3, MS3: 4, RST: 5, SLP: 6, STEP: 7, DIR: 8, GND: [9, 15], VDD: 10, '1B': 11, '1A': 12, '2A': 13, '2B': 14, VM: 16 }, model: { is: 'stepper' } },
		{ name: 'U5', footprint: 'soic8', at: [-20, -20], value: '24LC256' },
		{ name: 'J2', footprint: 'pinrow4', at: [-50, 0], value: 'serial', pins: { GND: 1, TXD: 2, RXD: 3, VCC: 4 } },
		{ name: 'C3', footprint: '0603', at: [-2, 6], value: '100nF' },
		{ name: 'R2', footprint: '0603', at: [-30, 28], value: '1k' },
		{ name: 'D5', footprint: '0603', at: [-28, 28], value: 'green', pins: { K: 1, A: 2 }, model: 'led' }
	],
	nets: [
		{ name: 'V12', pins: ['J1.VIN', 'F1.1'] },
		{ name: 'VBUS', pins: ['F1.2', 'U1.VIN', 'C2.1', 'H1.1', 'LA1.1', 'M1.1', 'U3.VM', 'U4.VM', 'D1.K'] },
		{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U2.GND', 'C1.2', 'C2.2', 'D3.K', 'D4.K', 'Q1.S', 'SW1.2', 'SW2.2', 'TH1.2', 'U3.GND', 'U4.GND', 'J2.GND', 'C3.2', 'S1.GND', 'RV1.3', 'D5.K', 'BT1.NEG', 'Q3.E', 'SW3.2', 'U5.4', 'Y1.2'] },
		{ name: '5V', pins: ['U1.VOUT', 'U1.EN', 'U2.VCC', 'U2.AVCC', 'R1.1', 'C3.1', 'U4.VDD', 'U4.MS1', 'U4.MS2', 'U4.MS3', 'J2.VCC', 'S1.VCC', 'RV1.1', 'R2.1', 'Q2.S', 'U5.8', 'Q4.E'] },
		{ name: 'RESET', pins: ['U2.RESET', 'R1.2', 'C1.1'] },
		{ name: 'XTAL1', pins: ['U2.XTAL1', 'Y1.1'] },
		{ name: 'SENSE', pins: ['U2.PC0', 'RV1.2'] },
		{ name: 'TEMP', pins: ['U2.PC1', 'TH1.1', 'L1.1'] },
		{ name: 'TEMP_F', pins: ['L1.2', 'D2.K'] },
		{ name: 'START', pins: ['U2.PD2', 'SW1.1'] },
		{ name: 'XMIN', pins: ['U2.PD3', 'SW2.1'] },
		{ name: 'KEY', pins: ['U2.PD4', 'SW3.1'] },
		{ name: 'RXD', pins: ['U2.PD0', 'J2.TXD'] },
		{ name: 'TXD', pins: ['U2.PD1', 'J2.RXD'] },
		{ name: 'LIGHT', pins: ['U2.PB0', 'D3.A'] },
		{ name: 'GATE', pins: ['U2.PB1', 'Q1.G'] },
		{ name: 'HEAT', pins: ['Q1.D', 'H1.2'] },
		{ name: 'LAMP', pins: ['U2.PB2', 'Q2.G'] },
		{ name: 'LAMP_HI', pins: ['Q2.D', 'LA1.2'] },
		{ name: 'BASE', pins: ['U2.PB3', 'Q3.B'] },
		{ name: 'MOTOR', pins: ['Q3.C', 'M1.2', 'D1.A'] },
		{ name: 'IN1', pins: ['U2.PB4', 'U3.IN1'] },
		{ name: 'IN2', pins: ['U2.PB5', 'U3.IN2'] },
		{ name: 'STEP', pins: ['U2.PC2', 'U4.STEP'] },
		{ name: 'DIR', pins: ['U2.PC3', 'U4.DIR'] },
		{ name: 'SDA', pins: ['U2.PC4', 'U5.5'] },
		{ name: 'SCL', pins: ['U2.PC5', 'U5.6'] },
		{ name: 'SERVO', pins: ['U2.PD5', 'S1.SIG'] },
		{ name: 'PNP', pins: ['U2.PD6', 'Q4.B'] },
		{ name: 'PNP_OUT', pins: ['Q4.C', 'D4.A'] },
		{ name: 'TP', pins: ['U2.PD7', 'TP1.1'] },
		{ name: 'X_1A', pins: ['U4.1A', 'JM1.1A'] },
		{ name: 'X_1B', pins: ['U4.1B', 'JM1.1B'] },
		{ name: 'X_2A', pins: ['U4.2A', 'JM1.2A'] },
		{ name: 'X_2B', pins: ['U4.2B', 'JM1.2B'] },
		{ name: 'X_RS', pins: ['U4.RST', 'U4.SLP'] },
		{ name: 'BATT', pins: ['BT1.POS', 'U2.ADC6'] },
		{ name: 'POWER_LED', pins: ['R2.2', 'D5.A'] }
	],
	bodies: { block: { capacity: 12, loss: 0.06 } },
	open: ['U1.NC', 'U3.NC', 'U2.ADC7', 'U3.OUT1', 'U3.OUT2', 'U3.EN', 'U2.AREF', 'U2.XTAL2', 'U5.1', 'U5.2', 'U5.3', 'U5.7']
}, undefined, '\t');

function read(text: string): IBaseHalfBoard {
	const reading = readBaseHalfBoard(text, footprints);
	assert.deepStrictEqual(reading.errors, undefined);
	return reading.board!;
}

suite('BaseHalf boards: the schematic BaseHalf draws from a board\'s parts and nets (D194)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('each part is drawn as what it is: by its model, its pins\' names, its value, its footprint, and the letters of its name', () => {
		const { parts } = baseHalfBoardSchematicParts(read(KINDS_BOARD));
		assert.deepStrictEqual(Object.fromEntries(parts.map(part => [part.name, part.is])), {
			J1: 'connector', U1: 'regulator', U2: 'microcontroller', R1: 'resistor', C1: 'capacitor', C2: 'polarized capacitor', L1: 'inductor', Y1: 'crystal',
			F1: 'fuse', RV1: 'potentiometer', TH1: 'thermistor', H1: 'heater', LA1: 'lamp', D1: 'diode', D2: 'Zener diode', D3: 'light', D4: 'light',
			Q1: 'N-channel MOSFET', Q2: 'P-channel MOSFET', Q3: 'NPN transistor', Q4: 'PNP transistor', SW1: 'push button', SW2: 'switch', SW3: 'switch',
			BT1: 'battery', M1: 'DC motor', JM1: 'stepper motor', S1: 'servo', TP1: 'test point', U3: 'H-bridge', U4: 'step driver', U5: 'chip', J2: 'connector',
			C3: 'capacitor', R2: 'resistor', D5: 'light'
		});
		// A switch closed at rest says so; the others are open at rest.
		assert.deepStrictEqual(parts.filter(part => part.closedAtRest).map(part => part.name), ['SW3']);
	});

	test('power and ground are told by what is on them and by their names, and every other net is a signal', () => {
		const { nets } = baseHalfBoardSchematicParts(read(KINDS_BOARD));
		const of = (kind: string) => [...nets].filter(([, each]) => each === kind).map(([net]) => net);
		// V12 by the supply's pin above 0 V, VBUS by the regulator's input, 5V by the regulator's output, BATT by the battery's plus;
		// GND by the supply's pin at 0 V.
		assert.deepStrictEqual([of('power'), of('ground')], [['V12', 'VBUS', '5V', 'BATT'], ['GND']]);
		assert.strictEqual(of('signal').length, 33);
	});

	test('a microcontroller has its power on top and its ground at the bottom, a pin for each pad, its reset and crystal on the left, and its ports in order, each whole on a side', () => {
		const schematic = layOutBaseHalfBoardSchematic(read(KINDS_BOARD));
		const chip = schematic.symbols.find(symbol => symbol.part === 'U2')!;
		const side = (direction: string) => chip.pins.filter(pin => pin.direction === direction).sort((one, other) => direction === 'up' || direction === 'down' ? one.at[0] - other.at[0] : one.at[1] - other.at[1]);
		const named = (direction: string) => side(direction).map(pin => `${pin.name}:${pin.numbers.join(',')}`);
		assert.deepStrictEqual([named('up'), named('down')], [['VCC:4', 'VCC:6', 'AVCC:18'], ['GND:3', 'GND:5', 'GND:21']]);
		const left = side('left').map(pin => pin.name), right = side('right').map(pin => pin.name);
		assert.deepStrictEqual(left.slice(0, 3), ['RESET', 'XTAL1', 'XTAL2']);
		// Each port whole on one side, its bits in order, and the ports in the order of their letters.
		const ports = [...left, ...right].filter(name => /^P[A-Z]\d$/.test(name));
		for (const letter of ['B', 'C', 'D']) {
			const sides = [left, right].filter(list => list.some(name => name.startsWith(`P${letter}`)));
			assert.strictEqual(sides.length, 1, `port ${letter} on one side`);
			const bits = sides[0].filter(name => name.startsWith(`P${letter}`));
			assert.deepStrictEqual(bits, [...bits].sort());
		}
		assert.strictEqual(ports.length, 20);
		// The serial port's two pins stand together.
		const serial = [left, right].find(list => list.includes('PD0'))!;
		assert.strictEqual(serial.indexOf('PD1') - serial.indexOf('PD0'), 1);
		// Every pin shows its name and its number.
		const texts = chip.shapes.flatMap(shape => shape.kind === 'text' ? [shape.text] : []);
		assert.ok(chip.pins.every(pin => texts.includes(pin.name) && texts.includes(pin.numbers.join(','))));
	});

	test('a box has its inputs on the left and its outputs on the right, its supply on top and its ground below, and outputs all to one part in that part\'s order', () => {
		const schematic = layOutBaseHalfBoardSchematic(read(KINDS_BOARD));
		const sides = (part: string) => {
			const pins = schematic.symbols.find(symbol => symbol.part === part)!.pins;
			const of = (direction: string) => pins.filter(pin => pin.direction === direction).sort((one, other) => one.at[1] - other.at[1] || one.at[0] - other.at[0]).map(pin => pin.name);
			return { left: of('left'), right: of('right'), up: of('up'), down: of('down') };
		};
		assert.deepStrictEqual(sides('U1'), { left: ['VIN', 'EN', 'NC'], right: ['VOUT'], up: [], down: ['GND'] });
		assert.deepStrictEqual(sides('U3'), { left: ['IN1', 'IN2', 'EN', 'NC'], right: ['OUT1', 'OUT2'], up: ['VM'], down: ['GND'] });
		// A step driver's coils stand in the order of its motor's connector, so that each is one straight wire to it.
		assert.deepStrictEqual(sides('U4'), { left: ['EN', 'MS1', 'MS2', 'MS3', 'RST', 'SLP', 'STEP', 'DIR'], right: ['2B', '2A', '1A', '1B'], up: ['VDD', 'VM'], down: ['GND', 'GND'] });
		// A connector has its pins on one side, in the order of its pads.
		assert.deepStrictEqual(sides('J2').left.length + sides('J2').right.length, 4);
		assert.deepStrictEqual([...sides('J2').left, ...sides('J2').right], ['GND', 'TXD', 'RXD', 'VCC']);
	});

	test('the layout holds to its rules: no symbols overlap, no wire runs through a symbol or a text, no text overlaps, power and ground are flags, and every pin is joined to its net', () => {
		const board = read(KINDS_BOARD);
		const schematic = layOutBaseHalfBoardSchematic(board);
		assert.deepStrictEqual(checkBaseHalfBoardSchematic(schematic), []);
		// Every part has its symbol, in the order of the file.
		assert.deepStrictEqual(schematic.symbols.map(symbol => symbol.part), board.parts.map(part => part.name));
		// Power and ground have flags and no wire; a pin left open has the cross of one and nothing at its end.
		assert.ok(schematic.wires.every(wire => !['V12', 'VBUS', '5V', 'GND'].includes(wire.net)));
		assert.strictEqual(schematic.flags.filter(flag => flag.net === 'GND').length, board.nets.find(net => net.name === 'GND')!.pins.reduce((count, pin) => count + (pin.part === 'U2' || pin.part === 'U4' ? pin.pads.length : 1), 0));
		const open = schematic.symbols.flatMap(symbol => symbol.pins.filter(pin => pin.open).map(pin => pin.pin));
		assert.deepStrictEqual(open.sort(), ['U1.NC', 'U2.ADC7', 'U2.AREF', 'U2.XTAL2', 'U3.EN', 'U3.NC', 'U3.OUT1', 'U3.OUT2', 'U5.1', 'U5.2', 'U5.3', 'U5.7']);
	});

	test('parts that connect near each other have short wires: a resistor to its light, a pull-up at its pin, a capacitor at a chip\'s supply', () => {
		const schematic = layOutBaseHalfBoardSchematic(read(KINDS_BOARD));
		const symbol = (part: string) => schematic.symbols.find(each => each.part === part)!;
		const pin = (name: string) => schematic.symbols.flatMap(each => each.pins).find(each => each.pin === name)!;
		/** Whether two pins' ends meet, or one wire joins them. */
		const wired = (one: string, other: string) => {
			const [a, b] = [pin(one).at, pin(other).at];
			if (a[0] === b[0] && a[1] === b[1]) {
				return true;
			}
			const touches = (point: readonly [number, number]) => schematic.wires.some(wire => wire.points.some((each, index) => index > 0 && Math.min(wire.points[index - 1][0], each[0]) - 1e-9 <= point[0] && point[0] <= Math.max(wire.points[index - 1][0], each[0]) + 1e-9 && Math.min(wire.points[index - 1][1], each[1]) - 1e-9 <= point[1] && point[1] <= Math.max(wire.points[index - 1][1], each[1]) + 1e-9));
			return touches(a) && touches(b);
		};
		// The reset's pull-up and its capacitor hang from the wire of the chip's reset pin; the gate of the MOSFET is wired to its pin,
		// and its load stands above its drain.
		assert.ok(wired('U2.RESET', 'R1.2'));
		assert.ok(wired('U2.RESET', 'C1.1'));
		assert.ok(wired('U2.PB1', 'Q1.G'));
		assert.ok(wired('Q1.D', 'H1.2'));
		assert.ok(symbol('H1').body[3] <= symbol('Q1').body[1]);
		// The power light's resistor and its light are one column, the light under it.
		assert.ok(wired('R2.2', 'D5.A'));
		assert.ok(symbol('D5').body[1] >= symbol('R2').body[3]);
		// The chip's decoupling capacitor stands above it, by its supply pins.
		assert.ok(symbol('C3').body[3] < symbol('U2').body[1]);
	});

	test('the same board lays out to the same sheet, and its picture and its SVG are the same bytes', () => {
		const lay = () => layOutBaseHalfBoardSchematic(read(KINDS_BOARD));
		const one: IBaseHalfBoardSchematic = lay(), other = lay();
		assert.deepStrictEqual(other, one);
		const size = baseHalfBoardSchematicPictureSize(one);
		const png = (schematic: IBaseHalfBoardSchematic) => encodeBaseHalfWorldPng(drawBaseHalfBoardSchematicPicture(schematic, { width: size[0], height: size[1] }));
		const [first, second] = [png(one), png(other)];
		assert.deepStrictEqual([first.length > 1000, first.length === second.length && first.every((byte, index) => byte === second[index])], [true, true]);
		const svg = writeBaseHalfBoardSchematicSvg(one, { width: size[0], height: size[1] });
		assert.strictEqual(svg, writeBaseHalfBoardSchematicSvg(other, { width: size[0], height: size[1] }));
		// The SVG holds the texts as text, which an agent can read.
		assert.ok(svg.includes('>ATmega328P-AU</text>') && svg.includes('>RESET</text>'));
		// A region of the sheet is a picture of that box alone.
		const box = one.symbols.find(symbol => symbol.part === 'U4')!.place;
		const region = baseHalfBoardSchematicPictureSize(one, box);
		assert.ok(region[0] < size[0] && region[1] < size[1]);
	});

	test('a region of the sheet around each symbol is drawn, the shapes of the symbols that lie wholly beside it covering none of it (D195)', () => {
		// A filled shape that lay wholly to one side of a region, as a diode's beside the box of another part, asked for a row of
		// no width, and the picture was not drawn.
		const sheet = layOutBaseHalfBoardSchematic(read(KINDS_BOARD));
		for (const symbol of sheet.symbols) {
			const [width, height] = baseHalfBoardSchematicPictureSize(sheet, symbol.place);
			const picture = drawBaseHalfBoardSchematicPicture(sheet, { width, height, region: symbol.place });
			assert.deepStrictEqual([picture.width, picture.height, picture.pixels.length], [width, height, width * height * 4], symbol.part);
		}
	});
});
