/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardTrace } from '../../common/basehalfBoardCopper.js';
import { baseHalfBoardCopperAt } from '../../common/basehalfBoardCopperAt.js';
import { BaseHalfBoardCopperHold, IBaseHalfBoardCopperAt, baseHalfBoardAmpsFor, baseHalfBoardWidthFor } from '../../common/basehalfBoardCopperCurrent.js';
import { baseHalfBoardCopperNeck } from '../../common/basehalfBoardCopperNeck.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BaseHalfBoardMosfetHeat, IBaseHalfBoardMosfetFigures } from '../../common/basehalfBoardMosfetHeat.js';
import { baseHalfBoardElectricalOf } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The copper of a net held to its current, and a MOSFET's heat
 * (docs/specs/board-running.md, "The copper of a net and its current" and
 * "A MOSFET's heat", criteria 80 to 83, D191): the width a current needs by
 * the equation of IPC-2221's curves, worked by hand; the measure of the
 * copper at a pin on copper written by hand; the hold of a net once, at its
 * narrowest pin; and a MOSFET's conduction, switching, and junction.
 */
suite('BaseHalf boards: the copper of a net and its current, and a MOSFET\'s heat (D191)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const three = (value: number) => Number(value.toPrecision(3));

	test('criterion 80: the width a current needs, by I = 0.048 ΔT^0.44 A^0.725 with A in square mils, worked by hand', () => {
		// 1 A at 10 °C: A = (1 / (0.048 × 10^0.44))^(1/0.725) = 16.3 square mils, over 1.378 mils of copper 11.8 mils, 0.300 mm.
		const width = (amps: number, rise = 10, copper = 0.035) => baseHalfBoardWidthFor(amps, rise, copper);
		assert.deepStrictEqual([1, 3.33, 10].map(amps => three(width(amps))), [0.3, 1.58, 7.19]);
		// Copper twice as thick needs half the width; a rise of 20 °C needs (10 / 20)^(0.44 / 0.725) of it.
		assert.deepStrictEqual([three(width(10, 10, 0.07) / width(10)), three(width(10, 20) / width(10))], [0.5, three(0.5 ** (0.44 / 0.725))]);
		// The other way: the board's default width of 0.2 mm carries 0.745 A, and 0.25 mm 0.875 A.
		assert.deepStrictEqual([three(baseHalfBoardAmpsFor(0.2, 10, 0.035)), three(baseHalfBoardAmpsFor(0.25, 10, 0.035))], [0.745, 0.875]);
		assert.strictEqual(width(0), 0);
	});

	/** A board of two pads of 2 by 2 mm, P1.1 and P2.1 of the net A, where `pad` says. */
	function board(one: BaseHalfBoardVec2, two: BaseHalfBoardVec2, size: BaseHalfBoardVec2 = [2, 2]) {
		const text = `{
			"board": 1,
			"outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "P1", "at": [${one[0]}, ${one[1]}], "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [${size[0]}, ${size[1]}] }] } },
				{ "name": "P2", "at": [${two[0]}, ${two[1]}], "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [${size[0]}, ${size[1]}] }] } }
			],
			"nets": [{ "name": "A", "pins": ["P1.1", "P2.1"] }]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return layOutBaseHalfBoard(reading.board!);
	}
	const trace = (points: readonly BaseHalfBoardVec2[], width = 1.2, side: BaseHalfBoardSide = 'top'): IBaseHalfBoardTrace => ({ side, width, points });
	const copper = (net: Partial<IBaseHalfBoardNetCopper>, pours?: IBaseHalfBoardCopper['pours']): IBaseHalfBoardCopper => ({ nets: [{ net: 'A', traces: [], vias: [], ...net }], ...pours ? { pours } : {} });
	/** The width measured at the pad of P1.1, the first pad of the layout. */
	const neck = (layout: ReturnType<typeof board>, of: IBaseHalfBoardCopper) => baseHalfBoardCopperNeck(layout, of, 'A', [0]);

	test('criterion 82: a straight trace of 1.2 mm is measured as 1.2 along x, along y, and at 45 degrees, less a step at its edges, and 8% more at 22.5 degrees', () => {
		const at = (degrees: number): BaseHalfBoardVec2 => [8 * Math.cos(degrees * Math.PI / 180), 8 * Math.sin(degrees * Math.PI / 180)];
		const widths = [0, 90, 45, 22.5].map(degrees => {
			const end = at(degrees), start: BaseHalfBoardVec2 = [-end[0], -end[1]];
			return neck(board(start, end), copper({ traces: [trace([start, end])] }))!.width;
		});
		// Along the grid a cut is the width less the two diagonal steps a strip of steps lacks at its edges, 0.586 of a step;
		// at 45 degrees, where the rows of the grid are 0.71 of a step apart, less up to a row more.
		for (const width of widths.slice(0, 2)) {
			assert.ok(Math.abs(width - (1.2 - 0.05 * (2 - Math.SQRT2))) <= 0.001, `${widths}`);
		}
		assert.ok(widths[2] <= 1.2 && widths[2] >= 1.2 - 0.06, `${widths}`);
		// At the angles between, the eight neighbours of the grid make a cut up to 8.2% longer.
		assert.ok(widths[3] > 1.2 && widths[3] <= 1.2 * 1.09, `${widths}`);
	});

	test('criterion 82: two traces from one pad are measured together, a neck of a pour where it is narrowest, four spokes as their four widths, and a via joins the two sides', () => {
		// A pad of 4 by 4 mm with two traces from its top and its bottom, 3 mm apart: 2.4 mm.
		const wide = board([-6, 0], [6, 0], [4, 4]);
		const two = neck(wide, copper({ traces: [trace([[-6, 1.5], [6, 1.5]]), trace([[-6, -1.5], [6, -1.5]])] }))!;
		assert.ok(Math.abs(two.width - 2.4) <= 0.07, `${two.width}`);
		// A pour 4 mm high whose neck, 1 mm high, is at x from -3 to -2, with a trace of 0.4 mm through it: the neck, 1 mm.
		const layout = board([-6, 0], [6, 0], [1, 1]);
		const island: BaseHalfBoardVec2[] = [[-8, -2], [-3, -2], [-3, -0.5], [-2, -0.5], [-2, -2], [8, -2], [8, 2], [-2, 2], [-2, 0.5], [-3, 0.5], [-3, 2], [-8, 2]];
		const poured = neck(layout, copper({ traces: [trace([[-6, 0], [6, 0]], 0.4)] }, [{ pour: 0, net: 'A', side: 'top', islands: [[island]], area: 0, removed: 0, pads: [0, 1] }]))!;
		assert.ok(Math.abs(poured.width - 1) <= 0.04, `${poured.width}`);
		// The neck is as narrow along its length; the cut is the one nearest the pin, at its start.
		assert.ok(poured.at[0] >= -3.05 && poured.at[0] <= -1.95 && poured.side === 'top', `${poured.at} ${poured.side}`);
		// The pad in a gap of 0.5 mm of a pour, joined by four spokes of 0.5 mm: 2 mm, less a step's share at each spoke's edges.
		const gap: BaseHalfBoardVec2[] = [[-7.5, -1.5], [-4.5, -1.5], [-4.5, 1.5], [-7.5, 1.5]];
		const plane: BaseHalfBoardVec2[] = [[-14, -10], [14, -10], [14, 10], [-14, 10]];
		const spokes = [trace([[-6, 0], [-4.4, 0]], 0.5), trace([[-6, 0], [-7.6, 0]], 0.5), trace([[-6, 0], [-6, 1.6]], 0.5), trace([[-6, 0], [-6, -1.6]], 0.5)];
		const spoked = neck(board([-6, 0], [6, 0]), copper({ traces: spokes }, [{ pour: 0, net: 'A', side: 'top', islands: [[plane, gap]], area: 0, removed: 0, pads: [0, 1] }]))!;
		assert.ok(Math.abs(spoked.width - (2 - 4 * 0.0293)) <= 0.04, `${spoked.width}`);
		// A trace of 1.2 mm on the top to a via, and of 0.6 mm on the bottom from it: the bottom's 0.6.
		const via = neck(board([-6, 0], [6, 0]), copper({ traces: [trace([[-6, 0], [-3, 0]]), trace([[-3, 0], [6, 0]], 0.6, 'bottom')], vias: [{ at: [-3, 0], pad: 0.6, drill: 0.3 }] }))!;
		assert.ok(Math.abs(via.width - 0.6) <= 0.04 && via.side === 'bottom', `${via.width} ${via.side}`);
		// A pad that no copper leads away from has no measure: it is apart, which the check says. Nor has a pad on another pad of
		// its net, which no cut parts from it.
		assert.strictEqual(neck(board([-6, 0], [6, 0]), copper({})), undefined);
		assert.strictEqual(neck(board([-6, 0], [-5, 0]), copper({ traces: [trace([[-6, 0], [6, 0]])] })), undefined);
	});

	/** The copper at a pin as a test gives it: each pin's width, measured or the net's, by `PART|NET`. */
	function given(widths: Readonly<Record<string, number | 'not measured'>>, measured = false): IBaseHalfBoardCopperAt & { readonly asked: string[] } {
		const asked: string[] = [];
		return {
			copper: 0.035, rise: 10, asked,
			at(net, part) {
				asked.push(`${part}|${net}`);
				const width = widths[`${part}|${net}`];
				return width === 'not measured' ? width : width === undefined ? undefined : { width, measured, ...measured ? { at: [1, 2] as BaseHalfBoardVec2, side: 'top' as BaseHalfBoardSide } : {} };
			}
		};
	}

	test('criterion 81: a net is held once, at its narrowest pin from the moment its current needs more, with the width it needs and the width it has', () => {
		const hold = new BaseHalfBoardCopperHold(given({ 'Q1|HEAT': 1.2, 'H1|HEAT': 1.2 }));
		// 0.5 A needs 0.115 mm: no finding; the copper is asked once.
		assert.strictEqual(hold.carry('HEAT', [{ part: 'Q1', pin: 'Q1.D', amps: 0.5 }, { part: 'H1', pin: 'H1.2', amps: 0.5 }]), undefined);
		const found = hold.carry('HEAT', [{ part: 'Q1', pin: 'Q1.D', amps: 3.33 }, { part: 'H1', pin: 'H1.2', amps: 3.32 }]);
		assert.deepStrictEqual(found, { pin: 'Q1.D', message: 'The copper of the net "HEAT" at Q1.D carries 3.33 A, which needs 1.58 mm of copper 0.035 mm thick to warm no more than 10 °C above the air (IPC-2221, outer layers); its traces are 1.2 mm wide. A "width" of 1.6 mm or more for the net, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.' });
		// Once found, the net is not found again.
		assert.strictEqual(hold.carry('HEAT', [{ part: 'Q1', pin: 'Q1.D', amps: 5 }]), undefined);
		// A measured net names its narrowest pin, with its place, and its other pins that are too narrow.
		const measured = new BaseHalfBoardCopperHold(given({ 'J1|GND': 9.79, 'Q1|GND': 3.03 }, true));
		assert.deepStrictEqual(measured.carry('GND', [{ part: 'J1', pin: 'J1.GND', amps: 13.3 }, { part: 'Q1', pin: 'Q1.S', amps: 9.93 }])?.message,
			'The copper of the net "GND" at Q1.S carries 9.93 A, which needs 7.12 mm of copper 0.035 mm thick to warm no more than 10 °C above the air (IPC-2221, outer layers); at its narrowest, within 5 mm of the pin, its copper is 3.03 mm wide on both sides together, at [1, 2] on the top. At J1.GND it is 9.79 mm wide for 13.3 A, which needs 10.7 mm, at [1, 2] on the top. Wider copper there, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.');
		// A pin whose copper is not measured is said, and is no finding.
		const unmeasured = new BaseHalfBoardCopperHold(given({ 'J1|VBED': 'not measured' }));
		assert.deepStrictEqual([unmeasured.carry('VBED', [{ part: 'J1', pin: 'J1.VBED', amps: 10 }]), unmeasured.notMeasured()], [undefined, ['J1.VBED']]);
	});

	test('the copper at a pin: a net\'s width without a pour, at least the narrower of its width and its pour\'s with one, and measured beyond that, on copper the board gives once', () => {
		const text = `{
			"board": 1,
			"outline": { "rect": [40, 30] },
			"rules": { "copper": 0.07, "rise": 20 },
			"parts": [
				{ "name": "P1", "at": [-6, 0], "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [2, 2] }, { "pin": 2, "at": [0, 4], "size": [2, 2] }] } },
				{ "name": "P2", "at": [6, 0], "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [2, 2] }, { "pin": 2, "at": [0, 4], "size": [2, 2] }] } }
			],
			"nets": [{ "name": "A", "pins": ["P1.1", "P2.1"], "width": 1.2 }, { "name": "B", "pins": ["P1.2", "P2.2"], "width": 0.8 }],
			"pours": [{ "net": "B", "side": "top", "width": 0.3 }]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual([reading.errors, reading.board?.rules.copper, reading.board?.rules.rise], [undefined, 0.07, 20]);
		const layout = layOutBaseHalfBoard(reading.board!);
		let builds = 0;
		const at = baseHalfBoardCopperAt(reading.board!, () => {
			builds++;
			return { layout, copper: { nets: [{ net: 'B', traces: [trace([[-6, 4], [6, 4]], 0.8)], vias: [] }] } };
		});
		assert.deepStrictEqual([at.copper, at.rise, at.at('A', 'P1', 5), at.at('B', 'P1', 0.2), builds], [0.07, 20, { width: 1.2, measured: false }, { width: 0.3, measured: false }, 0]);
		const measured = at.at('B', 'P1', 1);
		assert.ok(measured !== 'not measured' && measured !== undefined && measured.measured && Math.abs(measured.width - 0.8) < 0.04, JSON.stringify(measured));
		at.at('B', 'P2', 1);
		assert.strictEqual(builds, 1);
		// A board whose copper is not drawn has such a pin not measured.
		assert.strictEqual(baseHalfBoardCopperAt(reading.board!, () => undefined).at('B', 'P1', 1), 'not measured');
	});

	const figures: IBaseHalfBoardMosfetFigures = { ohms: 0.0087, thermal: 62.5, junction: 150, package: 'to220', switching: 1e-7 };

	test('criterion 83: a MOSFET\'s heat, its conduction and its switching at the rate of its wave, and its junction through its package', () => {
		const heat = new BaseHalfBoardMosfetHeat(new Map([['QBED', figures]]), 25);
		const over: string[] = [];
		const say = (part: string, message: string) => over.push(`${part}: ${message}`);
		// The bed of the printer's board: 12 V over its heater of 1.2 ohms and the MOSFET's 0.0087, 9.928 A, 0.858 W, 78.6 °C.
		const amps = 12 / 1.2087;
		heat.enter(0, [{ part: 'QBED', on: false, amps: 0, volts: 12 }], say, true);
		heat.enter(0.01, [{ part: 'QBED', on: true, amps, volts: amps * 0.0087 }], say, true);
		assert.deepStrictEqual([heat.report('QBED'), over], [{ watts: 0.858, junction: 78.6 }, []]);
		// A wave of 490 Hz, on half of each period: each switch ½ × 12 V × 9.928 A × 100 ns, two a period, 5.84 mW at 490 Hz.
		const period = 1 / 490;
		for (let k = 0; k < 4; k++) {
			heat.enter(0.01 + (k + 0.5) * period, [{ part: 'QBED', on: false, amps: 0, volts: 12 }], say, true);
			heat.enter(0.01 + (k + 1) * period, [{ part: 'QBED', on: true, amps, volts: amps * 0.0087 }], say, true);
		}
		const switching = 2 * 0.5 * 12 * amps * 1e-7 * 490;
		assert.deepStrictEqual([three(switching * 1000), heat.report('QBED')], [5.84, {
			watts: three(amps * amps * 0.0087 + switching), junction: three(25 + (amps * amps * 0.0087 + switching) * 62.5),
			note: 'A wave switched it at up to 490 Hz, where its switching turns 5.84 mW into heat, twice each period half the voltage it switches times its current times its "switching" of 100 ns.'
		}]);
		// With 0.05 ohms it carries 9.6 A from 12 V and turns 4.61 W into heat, 313 °C: over its rating, once.
		const hot = new BaseHalfBoardMosfetHeat(new Map([['QBED', { ...figures, ohms: 0.05 }]]), 25);
		hot.enter(0, [{ part: 'QBED', on: true, amps: 9.6, volts: 0.48 }], say, true);
		assert.deepStrictEqual(over, ['QBED: QBED turns 4.61 W into heat, its 0.05 ohms at 9.6 A, which puts its junction at 313 °C with 25 °C around it, above the 150 °C it takes, through the 62.5 °C/W of a to220 to the air. A MOSFET of less on-resistance, a heat sink, with the "watts" it lets the part take, or less current keeps it in its rating.']);
		// A state that is not held, as one where two drivers fight, finds nothing.
		const fought = new BaseHalfBoardMosfetHeat(new Map([['QBED', { ...figures, ohms: 0.05 }]]), 25);
		const none: string[] = [];
		fought.enter(0, [{ part: 'QBED', on: true, amps: 9.6, volts: 0.48 }], part => none.push(part), false);
		assert.deepStrictEqual(none, []);
	});

	test('criteria 81 and 83: a run of a board whose chip switches a heater through a MOSFET holds the heater\'s copper and the MOSFET\'s junction', () => {
		const text = (heat = '', mosfet = '"ohms": 0.0087, "watts": 2.4, "junction": 175') => `{
			"board": 1,
			"outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-15, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 12, "GND": 0 } } },
				{ "name": "J2", "footprint": "pinrow2", "at": [-15, 6], "pins": { "L": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "L": 5, "GND": 0 } } },
				{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { "VCC": 1, "GND": 2, "PB0": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } },
				{ "name": "Q1", "footprint": "sot223", "at": [8, 0], "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", "volts": 4.5, "amps": 15, ${mosfet} } },
				{ "name": "H1", "footprint": "pinrow2", "at": [14, 0], "model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } }
			],
			"nets": [
				{ "name": "V12", "pins": ["J1.V", "H1.1"]${heat} },
				{ "name": "HEAT", "pins": ["H1.2", "Q1.D"]${heat} },
				{ "name": "GND", "pins": ["J1.GND", "J2.GND", "U1.GND", "Q1.S"]${heat} },
				{ "name": "5V", "pins": ["J2.L", "U1.VCC"] },
				{ "name": "GATE", "pins": ["U1.PB0", "Q1.G"] }
			],
			"bodies": { "hotend": { "capacity": 12, "loss": 0.06 } }
		}`;
		const run = (file: string) => {
			const reading = readBaseHalfBoard(file, testFootprints);
			assert.deepStrictEqual([reading.errors, baseHalfBoardElectricalOf(reading.board!).errors], [undefined, undefined]);
			const played = playedChip(['PB0'], 1000, (cycle, io) => io.set('PB0', cycle >= 10_000 ? 'high' : 'low'));
			return runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(2), played, { for: 0.05, presses: [] }, { copper: baseHalfBoardCopperAt(reading.board!, undefined) });
		};
		const report = run(text());
		// 12 V over the cartridge's 3.6 ohms and the MOSFET's 0.0087, 3.33 A, from 0.01 s: each net of 0.2 mm is too narrow, once,
		// at its first pin of the most current. On the ground the heater's current comes back to J1 alone and the chip's to J2,
		// its own supply (D234): Q1.S and J1.GND carry the same.
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['over rating', 'J1.V', 0.01], ['over rating', 'Q1.S', 0.01], ['over rating', 'Q1.D', 0.01]]);
		assert.strictEqual(report.findings[2].message, 'The copper of the net "HEAT" at Q1.D carries 3.33 A, which needs 1.58 mm of copper 0.035 mm thick to warm no more than 10 \u00b0C above the air (IPC-2221, outer layers); its traces are 0.2 mm wide. A "width" of 1.6 mm or more for the net, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.');
		// Its "watts" of 2.4 to its "junction" of 175 is 62.5 °C/W: 0.0962 W puts its junction at 31 °C.
		assert.deepStrictEqual([report.currents?.parts?.['Q1']?.watts, report.currents?.parts?.['Q1']?.junction], [0.0962, 31]);
		// Nets wide enough for the current are no finding.
		assert.deepStrictEqual(run(text(', "width": 1.6')).findings, []);
		// A MOSFET of 0.5 ohms and its own "junction" of 150, without "watts", held by its SOT-223's 100 °C/W: 12 / 4.1 = 2.93 A,
		// 2.93² × 0.5 = 4.28 W, and 25 + 428 = 453 °C at its junction, above its 150.
		const hot = run(text(', "width": 1.6', '"ohms": 0.5, "junction": 150'));
		assert.deepStrictEqual(hot.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [['over rating', 'Q1', 0.01, 'Q1 turns 4.28 W into heat, its 0.5 ohms at 2.93 A, which puts its junction at 453 \u00b0C with 25 \u00b0C around it, above the 150 \u00b0C it takes, through the 100 \u00b0C/W of a sot223 to the air. A MOSFET of less on-resistance, a heat sink, with the "watts" it lets the part take, or less current keeps it in its rating.']]);
		// Without a "junction" or "watts" of its own its heat is held to nothing, and the report says so (D196).
		const unheld = run(text(', "width": 1.6', '"ohms": 0.5'));
		assert.deepStrictEqual([unheld.findings, unheld.figures?.Q1?.unchecked?.junction], [[], 'its heat is not held: give the most temperature of its junction, "junction", or the heat it takes, "watts"']);
	});

	test('the reader takes a MOSFET\'s heat and the copper\'s rules, and refuses what is no number above 0 or a junction of 25 or less', () => {
		const read = (rules: string, model: string) => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [20, 10] }, "rules": { ${rules} }, "parts": [{ "name": "Q1", "footprint": "sot223", "at": [0, 0], "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", ${model} } }] }`, testFootprints);
		assert.deepStrictEqual(read('"copper": 0.07, "rise": 20', '"switching": 2e-8, "junction": 175, "watts": 2').errors, undefined);
		assert.deepStrictEqual([
			read('"copper": 0', '"amps": 1').errors?.map(error => error.path),
			read('"rise": -1', '"amps": 1').errors?.map(error => error.path),
			read('', '"junction": 25').errors?.map(error => [error.path, error.message]),
			read('', '"switching": 0').errors?.map(error => error.path),
			read('', '"watts": -2').errors?.map(error => error.path)
		], [
			['rules.copper'], ['rules.rise'],
			[['parts[0].model.junction', '"junction" is the most temperature of the MOSFET\'s junction, in degrees Celsius, above 25: 175 for a part whose data sheet gives that; it is 25.']],
			['parts[0].model.switching'], ['parts[0].model.watts']
		]);
	});
});
