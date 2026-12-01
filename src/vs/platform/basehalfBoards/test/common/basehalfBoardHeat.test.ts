/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, IBaseHalfBoardBody, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BASEHALF_BOARD_THERMISTOR_SHARE, BaseHalfBoardHeat, baseHalfBoardHeaterFigures, baseHalfBoardThermistorOhms, followBaseHalfBoardBody } from '../../common/basehalfBoardHeat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, BASEHALF_BOARD_RUN_NOT_MODELLED_HEAT, BaseHalfBoardChipMaker, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * Heat (docs/specs/world-running.md, "Heat", criteria 14 to 16 and 19): a
 * heater switched by a MOSFET, the body it heats, the thermistor that reads
 * it, and a fan that cools it, with a microcontroller played by a script,
 * each held to what is worked out by hand.
 */
suite('BaseHalf boards: a heater, a thermistor, and the body they are in, worked by hand (D185)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const ntc: Extract<BaseHalfBoardModel, { is: 'thermistor' }> = { is: 'thermistor', ohms: 100000, beta: 3950 };
	/** The power of a heater of 12 V and 40 W, 3.6 ohms, through a MOSFET of 0.05 ohms from 12 V. */
	const watts = (volts = 12) => (volts / 3.65) ** 2 * 3.6;

	/** A hot end's board: a supply of 12 V and 5 V, a MOSFET on PB0 that switches the heater, a thermistor under 4.7 kilohms on PC0, and a fan's MOSFET on PB1. */
	const hotEnd = (body: IBaseHalfBoardBody, options: { readonly volts?: number; readonly thermistor?: Extract<BaseHalfBoardModel, { is: 'thermistor' }> } = {}): IBaseHalfBoardCircuit => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', options.volts ?? 12], ['L', 5], ['GND', 0]]) }, { V: 'VM', L: '5V', GND: 'GND' }],
		U1: [chip, { VCC: '5V', GND: 'GND', PB0: 'HEAT_GATE', PB1: 'FAN_GATE', PC0: 'TEMP' }],
		Q1: [{ is: 'mosfet', amps: 10 }, { G: 'HEAT_GATE', D: 'HEAT', S: 'GND' }],
		H1: [{ is: 'heater', body: 'hotend', watts: 40, volts: 12 }, { 1: 'VM', 2: 'HEAT' }],
		R1: [{ is: 'resistor' }, { 1: '5V', 2: 'TEMP' }],
		RT1: [options.thermistor ?? { ...ntc, body: 'hotend' }, { 1: 'TEMP', 2: 'GND' }],
		Q2: [{ is: 'mosfet' }, { G: 'FAN_GATE', D: 'FAN', S: 'GND' }],
		M1: [{ is: 'motor', volts: 12, rpm: 5000, stall: 0.3, noLoad: 0.1, seconds: 0.5, cools: 'hotend', loss: 0.05 }, { 1: 'VM', 2: 'FAN' }]
	}, { R1: { ohms: 4700 } }, { hotend: body });

	/** A chip that holds its heater on, and its fan where it is told, from the start. */
	const holding = (fan = false, heater = true): BaseHalfBoardChipMaker => playedChip(['PB0', 'PB1', 'PC0'], 1000, (cycle, io) => {
		if (cycle === 0) {
			io.set('PB0', heater ? 'high' : 'low');
			io.set('PB1', fan ? 'high' : 'low');
		}
	});

	test('a thermistor by its beta and by a table, a heater by its watts at its volts, and a body by its closed form', () => {
		const ohms = (celsius: number) => Number(baseHalfBoardThermistorOhms(ntc, celsius).toPrecision(5));
		// 100 kilohms times e^(3950 (1/T - 1/298.15)), T in kelvin.
		assert.deepStrictEqual([25, 100, 150, 200].map(ohms), [100000, 6975.2, 1996.8, 744.61]);
		// Under 4.7 kilohms from the chip's own supply, the reading of 1024 steps is 1024 R / (R + 4700), rounded down.
		const reads = (celsius: number) => {
			const r = baseHalfBoardThermistorOhms(ntc, celsius);
			return Math.floor(1024 * r / (r + 4700));
		};
		assert.deepStrictEqual([25, 100, 200].map(reads), [978, 611, 140]);
		// A table: at its points its resistances; between two of them the logarithm of the resistance is a straight line against
		// 1/T, which a table on the beta's own curve follows, and beyond its ends the line of its two last points goes on.
		const onTheCurve: Extract<BaseHalfBoardModel, { is: 'thermistor' }> = { is: 'thermistor', table: [[25, 100000], [100, baseHalfBoardThermistorOhms(ntc, 100)], [200, baseHalfBoardThermistorOhms(ntc, 200)]] };
		for (const celsius of [-10, 25, 60, 100, 150, 200, 250]) {
			assert.ok(Math.abs(baseHalfBoardThermistorOhms(onTheCurve, celsius) / baseHalfBoardThermistorOhms(ntc, celsius) - 1) < 1e-12, String(celsius));
		}
		const other: Extract<BaseHalfBoardModel, { is: 'thermistor' }> = { is: 'thermistor', table: [[25, 100000], [100, 7000], [200, 800]] };
		const byHand = Math.exp(Math.log(7000) + (Math.log(800) - Math.log(7000)) * (1 / 423.15 - 1 / 373.15) / (1 / 473.15 - 1 / 373.15));
		assert.strictEqual(Number(baseHalfBoardThermistorOhms(other, 150).toFixed(6)), Number(byHand.toFixed(6)));
		assert.strictEqual(Number(baseHalfBoardThermistorOhms(other, 200).toFixed(9)), 800);
		// A cartridge of 12 V and 40 W is 3.6 ohms, rated 40 W; 3.6 ohms for 24 V are rated 160 W; ohms alone have no rating.
		assert.deepStrictEqual([
			baseHalfBoardHeaterFigures({ is: 'heater', body: 'b', watts: 40, volts: 12 }),
			baseHalfBoardHeaterFigures({ is: 'heater', body: 'b', ohms: 3.6, volts: 24 }),
			baseHalfBoardHeaterFigures({ is: 'heater', body: 'b', ohms: 3.6 })
		], [{ ohms: 3.6, rating: 40 }, { ohms: 3.6, rating: 160 }, { ohms: 3.6, rating: undefined }]);
		// 13 J/K and 0.065 W/K from 25 degrees with 38.9 W: 63% of the way to 623.6 degrees in 200 s; 200 degrees after 69.2 s.
		const toward = 25 + watts() / 0.065;
		assert.strictEqual(Number(toward.toFixed(3)), 623.64);
		assert.ok(Math.abs(followBaseHalfBoardBody(25, 25, 13, 0.065, watts(), 200) - (25 + (toward - 25) * (1 - Math.exp(-1)))) < 1e-9);
		assert.strictEqual(Number((-200 * Math.log(1 - 175 / (toward - 25))).toFixed(1)), 69.2);
		// Followed in pieces, it is where it is followed in one.
		let celsius = 25;
		for (let piece = 0; piece < 1000; piece++) {
			celsius = followBaseHalfBoardBody(celsius, 25, 13, 0.065, watts(), 0.2);
		}
		assert.ok(Math.abs(celsius - followBaseHalfBoardBody(25, 25, 13, 0.065, watts(), 200)) < 1e-9);
	});

	test('a body heated from the air by a heater of a constant power follows its closed form, and falls back by it with the heater off', () => {
		const body = { capacity: 2, loss: 0.1 };
		const power = watts();
		// On for 20 s, its time constant of 2 J/K over 0.1 W/K, and off after.
		const played = playedChip(['PB0', 'PB1', 'PC0'], 1000, (cycle, io) => io.set('PB0', cycle < 20_000_000 ? 'high' : 'low'));
		const runner = startBaseHalfBoardRun(hotEnd(body), firmware, played);
		runner.advance(20);
		const heated = 25 + power / 0.1 * (1 - Math.exp(-1));
		assert.ok(Math.abs(runner.body('hotend')!.celsius - heated) < 1e-6, `${runner.body('hotend')!.celsius} against ${heated}`);
		assert.strictEqual(Number(heated.toFixed(2)), 270.97);
		runner.advance(30);
		assert.ok(Math.abs(runner.body('hotend')!.celsius - (25 + (heated - 25) * Math.exp(-0.5))) < 1e-6);
		const report = runner.report();
		// 301 samples a tenth of a second apart, a sample every 0.1 s as asked for the whole run (D195), each the closed form to a
		// hundredth: rising for 20 s, and falling after.
		const samples = report.heat!.bodies['hotend'].samples;
		assert.strictEqual(samples.length, 301);
		samples.forEach((sample, index) => assert.ok(Math.abs(sample - (index <= 200 ? 25 + power / 0.1 * (1 - Math.exp(-index * 0.1 / 20)) : 25 + (heated - 25) * Math.exp(-(index - 200) * 0.1 / 20))) <= 0.005 + 1e-9, `${index}: ${sample}`));
		assert.deepStrictEqual(report.heat!.heaters, { H1: { body: 'hotend', on: 0.667, joules: Number((power * 20).toPrecision(3)) } });
		assert.deepStrictEqual([report.heat!.bodies['hotend'].start, report.heat!.bodies['hotend'].most, report.heat!.bodies['hotend'].at, report.heat!.every], [25, 270.97, 20, 0.1]);
		// The heater's current and power are in the currents, as a resistor's: 3.29 A and 38.9 W.
		assert.deepStrictEqual(report.currents?.parts?.['H1'], { amps: 3.29, watts: 38.9, at: 0 });
		assert.deepStrictEqual([report.ok, report.findings, report.notModelled], [true, [], `${BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST} ${BASEHALF_BOARD_RUN_NOT_MODELLED_HEAT}`]);
	});

	test('a heater by a wave heats its body as a heater of its share of the power, within the ripple of the wave', () => {
		// A quarter of each millisecond on.
		const played = playedChip(['PB0', 'PB1', 'PC0'], 50, (cycle, io) => io.set('PB0', cycle % 1000 < 250 ? 'high' : 'low'));
		const report = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1 }), firmware, played, { for: 10, presses: [] });
		const quarter = 25 + watts() / 4 / 0.1 * (1 - Math.exp(-0.5));
		assert.ok(Math.abs(report.heat!.bodies['hotend'].end - quarter) < 0.01, `${report.heat!.bodies['hotend'].end} against ${quarter}`);
		assert.deepStrictEqual(report.heat!.heaters!['H1'], { body: 'hotend', on: 0.25, joules: Number((watts() * 2.5).toPrecision(3)) });
	});

	test('a fan that turns adds its loss to its body\'s in proportion to its speed, and holds a heated body cooler', () => {
		const body = { capacity: 0.5, loss: 0.1 };
		const still = runBaseHalfBoard(hotEnd(body), firmware, holding(false), { for: 60, presses: [] });
		const runner = startBaseHalfBoardRun(hotEnd(body), firmware, holding(true));
		runner.advance(60);
		// At its speed, as a share of its 5000 rpm, it adds 0.05 W/K of that share.
		const share = runner.actuator('M1')!.speed! / (5000 / 60);
		assert.ok(share > 0.99 && share < 1, String(share));
		const fanned = runner.report();
		assert.ok(Math.abs(still.heat!.bodies['hotend'].end - (25 + watts() / 0.1)) < 0.01, String(still.heat!.bodies['hotend'].end));
		assert.ok(Math.abs(fanned.heat!.bodies['hotend'].end - (25 + watts() / (0.1 + 0.05 * share))) < 0.01, String(fanned.heat!.bodies['hotend'].end));
		assert.deepStrictEqual([Math.round(still.heat!.bodies['hotend'].end), Math.round(fanned.heat!.bodies['hotend'].end)], [414, 284]);
		assert.deepStrictEqual((fanned.actuators?.['M1'] as { is: string }).is, 'motor');
		// The heat alone, followed by hand: the loss a fan adds is its loss times its speed over its rated speed.
		const circuit = hotEnd({ capacity: 1, loss: 0.1 });
		const heat = (speed: number) => {
			const followed = new BaseHalfBoardHeat(circuit, () => 25, () => { });
			followed.follow(0, 1000, () => 10, () => speed);
			return followed.now('hotend')!.celsius;
		};
		assert.deepStrictEqual([heat(0), heat(0.5), heat(1)].map(celsius => Number(celsius.toFixed(6))), [125, 105, 91.666667]);
	});

	test('a thermistor is read through its divider at its body\'s temperature, and the circuit is worked out again only where its resistance moved by more than a thousandth', () => {
		const readings: [number, number][] = [];
		// The runner, which the script asks the body's temperature at each reading.
		const run: { runner?: ReturnType<typeof startBaseHalfBoardRun> } = {};
		const played = playedChip(['PB0', 'PB1', 'PC0'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PB0', 'high');
			}
			if (cycle % 250_000 === 0) {
				readings.push([run.runner?.body('hotend')?.celsius ?? 25, io.measure('PC0')]);
			}
		});
		const runner = run.runner = startBaseHalfBoardRun(hotEnd({ capacity: 2, loss: 0.1 }), firmware, played);
		runner.advance(15);
		// Each within a step of the divider by hand at the body's temperature, from 978 at 25 degrees down past 200 degrees.
		const byHand = (celsius: number) => {
			const r = baseHalfBoardThermistorOhms(ntc, celsius);
			return Math.floor(1024 * r / (r + 4700));
		};
		assert.strictEqual(readings[0][1], 978);
		for (const [celsius, reading] of readings) {
			assert.ok(Math.abs(reading - byHand(celsius)) <= 1, `${celsius}: ${reading} against ${byHand(celsius)}`);
		}
		assert.ok(readings[readings.length - 1][0] > 200 && readings[readings.length - 1][1] < 140, JSON.stringify(readings[readings.length - 1]));
		assert.deepStrictEqual(runner.report().analog?.['U1.PC0'].against, 5);

		// The resistance the circuit takes moves only where the thermistor's own moved by more than a thousandth of it: from 25 to
		// 200 degrees at most ln(100 kilohms over 745 ohms) / ln(1.001) times, 4,902, and fewer by what it moves in a millisecond
		// beyond the thousandth before it is followed again.
		const heat = new BaseHalfBoardHeat(hotEnd({ capacity: 13, loss: 0.065 }), () => 25, () => { });
		const taken = () => {
			const values = new Map<string, number>();
			heat.variables(values);
			return values.get('RT1')!;
		};
		let changes = 0, before = taken();
		for (let step = 0; heat.now('hotend')!.celsius < 200; step++) {
			const moved = heat.follow(step * 0.001, (step + 1) * 0.001, () => watts(), () => 0);
			const now = taken(), own = baseHalfBoardThermistorOhms(ntc, heat.now('hotend')!.celsius);
			assert.strictEqual(moved, now !== before);
			assert.ok(Math.abs(now - own) <= BASEHALF_BOARD_THERMISTOR_SHARE * now * (1 + 1e-9), `${now} against ${own}`);
			changes += Number(moved);
			before = now;
		}
		const most = Math.log(100000 / baseHalfBoardThermistorOhms(ntc, 200)) / Math.log(1 + BASEHALF_BOARD_THERMISTOR_SHARE);
		assert.deepStrictEqual([Math.floor(most), changes], [4902, 4714]);
	});

	test('a body above its "most" is "too hot" from the moment worked out by its closed form, once, with what heats it and what reads it', () => {
		const report = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1, most: 200 }), firmware, holding(), { for: 15, presses: [] });
		// 25 + 389.1 (1 - e^(-t/20)) passes 200 at t = -20 ln(1 - 175 / 389.1).
		const at = -20 * Math.log(1 - 175 / (watts() / 0.1));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['too hot', 'hotend', Math.round(at * 1e6) / 1e6]]);
		assert.strictEqual(report.findings[0].message, `hotend is above 200 °C, the most it takes, from ${Math.round(at * 1e6) / 1e6} s: its heater H1 gives it 38.9 W, which would hold it at 414 °C. The thermistor RT1 reads it. Firmware that switches the heater off below 200 °C keeps it there.`);
		assert.strictEqual(report.ok, false);
		// A thermistor off its body reads the air: the firmware's to find, and the body above its most all the same.
		const off = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1, most: 200 }, { thermistor: ntc }), firmware, holding(), { for: 15, presses: [] });
		assert.match(off.findings[0].message, /No thermistor reads it, so the firmware cannot tell its temperature: a thermistor whose "body" is "hotend", on a pin the chip measures, lets it\./);
		assert.deepStrictEqual(off.analog?.['U1.PC0'], undefined);
		// A body that starts above its most is so from the start, at 0.
		const started = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1, most: 285, start: 300 }), firmware, holding(false, false), { for: 1, presses: [] });
		assert.deepStrictEqual(started.findings.map(finding => [finding.kind, finding.at, finding.message]), [['too hot', 0, 'hotend is above 285 °C, the most it takes, from 0 s: it starts at 300 °C. The thermistor RT1 reads it.']]);
		assert.deepStrictEqual([started.heat!.bodies['hotend'].start, started.heat!.bodies['hotend'].least < 300], [300, true]);
		// Air warmer than its most warms it past it with its heater off: from 25 toward 100 degrees, past 80 at -20 ln(20 / 75).
		const aired = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1, most: 80, start: 25 }), firmware, holding(false, false), { for: 30, presses: [] }, { ambient: 100 });
		const warm = Math.round(-20 * Math.log(20 / 75) * 1e6) / 1e6;
		assert.deepStrictEqual(aired.findings.map(finding => [finding.kind, finding.at, finding.message]), [['too hot', warm, `hotend is above 80 \u00b0C, the most it takes, from ${warm} s: the air around it, at 100 \u00b0C, warms it. The thermistor RT1 reads it.`]]);
	});

	test('a heater on a supply above the one it is made for is "over rating", and on a board without its currents it gives no heat', () => {
		const report = runBaseHalfBoard(hotEnd({ capacity: 2, loss: 0.1 }, { volts: 24 }), firmware, holding(), { for: 0.1, presses: [] });
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [['over rating', 'H1', 0,
			'H1 turns 156 W into heat with 23.7 V across it, above its rating of 40 W, made for 40 W at 12 V. A heater made for the voltage it is given, or a lower supply, keeps it in its rating.']]);
		// Without a rating it is held to none, and says so.
		const unrated = circuitOf({ ...Object.fromEntries(hotEnd({ capacity: 2, loss: 0.1 }).parts.map(part => [part.name, [part.model, Object.fromEntries(part.nodes)]])), H1: [{ is: 'heater', body: 'hotend', ohms: 3.6 }, { 1: 'VM', 2: 'HEAT' }] }, { R1: { ohms: 4700 } }, { hotend: { capacity: 2, loss: 0.1 } });
		const free = runBaseHalfBoard(unrated, firmware, holding(), { for: 0.1, presses: [] });
		assert.deepStrictEqual([free.findings, free.currents?.parts?.['H1'].note], [[], 'Its rating is not known, so it is held to none: give the "watts" it is made for, or the "volts" beside its "ohms".']);
		// A resistor whose ohms are not known: no current is worked out, so the heater gives no heat.
		const circuit = hotEnd({ capacity: 2, loss: 0.1 });
		const unknown = runBaseHalfBoard({ ...circuit, electrical: { ...circuit.electrical!, unknown: ['R1'] } }, firmware, holding(), { for: 1, presses: [] });
		assert.deepStrictEqual(unknown.heat, {
			every: 0.1, bodies: { hotend: { start: 25, end: 25, least: 25, most: 25, at: 0, samples: Array.from({ length: 11 }, () => 25) } },
			heaters: { H1: { body: 'hotend', on: 0, joules: 0 } },
			note: 'The currents of the board are not worked out, so its heaters gave no heat, and a pin on a thermistor read what the request gave it: the currents need a supply, and every resistor its ohms.'
		});
	});

	test('a run with heat, a fan, and a thermostat played by a script reports the same advanced in one piece or in many', () => {
		const thermostat = (): BaseHalfBoardChipMaker => {
			let heating = false;
			return playedChip(['PB0', 'PB1', 'PC0'], 500, (cycle, io) => {
				if (cycle === 0) {
					heating = false;
					io.set('PB1', 'high');
				}
				// On below 120 degrees and off above 122: a reading of 1024 R / (R + 4700).
				const reading = io.measure('PC0');
				heating = reading > 438 ? true : reading < 420 ? false : heating;
				io.set('PB0', heating ? 'high' : 'low');
			});
		};
		const circuit = hotEnd({ capacity: 1, loss: 0.08, most: 130 });
		const once = runBaseHalfBoard(circuit, firmware, thermostat(), { for: 6, presses: [] });
		const runner = startBaseHalfBoardRun(circuit, firmware, thermostat(), { every: 0.1 });
		let seed = 11;
		while (runner.time < 6) {
			seed = (seed * 48271) % 2147483647;
			runner.advance(Math.min(6, runner.time + Math.max(1e-6, (seed % 41000) / 1e6)));
			runner.body('hotend');
		}
		assert.strictEqual(JSON.stringify(runner.report()), JSON.stringify(once));
		assert.strictEqual(JSON.stringify(runBaseHalfBoard(circuit, firmware, thermostat(), { for: 6, presses: [] })), JSON.stringify(once));
		// It came to its temperature and held it, below its most.
		const body = once.heat!.bodies['hotend'];
		assert.ok(body.most > 120 && body.most < 130 && body.end > 115, JSON.stringify(body));
		assert.deepStrictEqual(once.findings, []);
	});

	test('bodies, heaters, thermistors, and fans read from a board file, and each wrong field is an error at its place', () => {
		const pads = { pads: [{ pin: 1, at: [0, 0], size: [1, 1] }, { pin: 2, at: [2, 0], size: [1, 1] }] };
		// The bodies of the board, or none for null.
		const read = (model: unknown, bodies: unknown = { hotend: { capacity: 13, loss: 0.065, most: 285 } }) => readBaseHalfBoard(JSON.stringify({ board: 1, outline: { rect: [40, 40] }, ...bodies !== null ? { bodies } : {}, parts: [{ name: 'X1', footprint: pads, at: [0, 0], model }] }), testFootprints);
		const error = (reading: ReturnType<typeof read>) => reading.errors?.map(each => `${each.path}: ${each.message}`);
		const good = read({ is: 'heater', watts: 40, volts: 12, body: 'hotend' }, { hotend: { capacity: 13, loss: 0.065, most: 285, start: '20 + 5' } });
		assert.deepStrictEqual([good.board?.parts[0].model, [...good.board?.bodies ?? []]], [{ is: 'heater', body: 'hotend', watts: 40, volts: 12 }, [['hotend', { capacity: 13, loss: 0.065, most: 285, start: 25 }]]]);
		assert.deepStrictEqual(read({ is: 'thermistor', ohms: 100000, beta: 3950 }).board?.parts[0].model, { is: 'thermistor', ohms: 100000, beta: 3950 });
		assert.deepStrictEqual(read({ is: 'thermistor', table: [[25, 100000], [100, 6975]], body: 'hotend' }).board?.parts[0].model, { is: 'thermistor', body: 'hotend', table: [[25, 100000], [100, 6975]] });
		assert.deepStrictEqual(read({ is: 'motor', volts: 12, cools: 'hotend', loss: 0.05 }).board?.parts[0].model, { is: 'motor', volts: 12, loss: 0.05, cools: 'hotend' });
		// A board without bodies has none.
		assert.deepStrictEqual(read('resistor', null).board?.bodies, undefined);
		assert.deepStrictEqual([
			error(read('resistor', { hotend: { capacity: 0, loss: 0.065 } })),
			error(read('resistor', { hotend: { capacity: 13, loss: 0.065, mass: 12 } })),
			error(read('resistor', { hotend: { capacity: 13 } })),
			error(read('resistor', { hotend: { capacity: 13, loss: 0.1, most: -300 } })),
			error(read('resistor', { X1: { capacity: 13, loss: 0.1 } })),
			error(read('resistor', { '1st': { capacity: 13, loss: 0.1 } })),
			error(read('resistor', [{ capacity: 13 }]))
		], [
			['bodies.hotend.capacity: "capacity" is larger than 0; it is 0.'],
			['bodies.hotend.mass: "mass" is not a field here. The fields are "capacity", "loss", "most", "start".'],
			['bodies.hotend.loss: "loss" is missing.'],
			['bodies.hotend.most: "most" is a temperature in degrees Celsius, above -273.15; it is -300.'],
			['bodies.X1: "X1" is the name of a part or a hole of the board too: give the body a name of its own.'],
			['bodies.1st: The name of a body is letters, digits, "-", and "_", and starts with a letter.'],
			['bodies: "bodies" are the bodies the board\'s heaters heat and its thermistors read, each by its name: { "hotend": { "capacity": 13, "loss": 0.065, "most": 285 } }.']
		]);
		assert.deepStrictEqual([
			error(read({ is: 'heater', watts: 40, volts: 12 })),
			error(read({ is: 'heater', ohms: 3.6, watts: 40, volts: 12, body: 'hotend' })),
			error(read({ is: 'heater', watts: 40, body: 'hotend' })),
			error(read({ is: 'heater', ohms: 3.6, body: 'bed' })),
			error(read({ is: 'heater', ohms: 3.6, body: 'bed' }, null)),
			error(read({ is: 'thermistor', ohms: 100000, beta: 3950, table: [[25, 100000], [100, 6975]] })),
			error(read({ is: 'thermistor', ohms: 100000 })),
			error(read({ is: 'thermistor', table: [[25, 100000], [25, 6975]] })),
			error(read({ is: 'thermistor', table: [[25, 100000], [100, 160000]] })),
			error(read({ is: 'thermistor', table: [[25, 100000]] })),
			error(read({ is: 'motor', cools: 'hotend' })),
			error(read({ is: 'motor', loss: 0.05 })),
			error(read({ is: 'motor', cools: 'bed', loss: 0.05 }))
		], [
			['parts[0].model: A heater names the body it heats: { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" }.'],
			['parts[0].model: A heater gives its "ohms", or the "watts" it is made for at its "volts": all three say its resistance twice. Give its "watts" beside its "ohms" for its rating.'],
			['parts[0].model: A heater gives its resistance: its "ohms", or the "watts" it is made for at the "volts" it is made for, as { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" }.'],
			['parts[0].model.body: "body" names a body of the board\'s "bodies", in quotes; its bodies are "hotend".'],
			['parts[0].model.body: "body" names a body of the board\'s "bodies", in quotes, and the board has none: give it "bodies", as "bodies": { "hotend": { "capacity": 13, "loss": 0.065 } }.'],
			['parts[0].model.table: "table" takes the place of "ohms" and "beta": give the maker\'s table, or its resistance at 25 °C and its beta.'],
			['parts[0].model: A thermistor gives its "ohms" at 25 °C and its "beta", or its maker\'s "table" of temperatures and resistances: { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" }.'],
			['parts[0].model.table[1]: The temperatures of the table rise from point to point: 25 comes after 25.'],
			['parts[0].model.table[1]: The resistance of an NTC thermistor falls as it warms: 160000 ohms at 100 °C is not below the 100000 ohms at 25 °C.'],
			['parts[0].model.table: "table" is the maker\'s list of temperatures in degrees Celsius and the resistances there, at least two, the temperatures rising: [[25, 100000], [100, 6975], [200, 745]].'],
			['parts[0].model.cools: A fan that cools a body gives the "loss" it adds to the body\'s at its "rpm", in watts for a kelvin: "cools": "hotend", "loss": 0.05.'],
			['parts[0].model.loss: "loss" is what a fan adds to the loss of the body it cools: give the body with "cools" too, as "cools": "hotend".'],
			['parts[0].model.cools: "cools" names a body of the board\'s "bodies", in quotes; its bodies are "hotend".']
		]);
	});
});
