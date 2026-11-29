/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldExpressionNames, evaluateBaseHalfWorldCondition } from '../../common/basehalfWorldExpressions.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';

suite('BaseHalf worlds: the drives, senses, controls, and lights of a world that runs (D182, D184)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A world of a board and a button's cap, with a joint, a joint without ends, and the run's fields given. */
	function file(run: Record<string, unknown>, parameters: Record<string, unknown> = { belt: { value: 0, range: [0, 300] }, roller: 0, pitch: 2, offset: 'belt + 12' }): string {
		return JSON.stringify({
			world: 1,
			parameters,
			objects: [
				{ name: 'pcb', board: 'main.board.json' },
				{ name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 5] }] }
			],
			...run
		}, undefined, '\t');
	}

	function errors(run: Record<string, unknown>): string[] {
		const reading = readBaseHalfWorld(file(run));
		assert.strictEqual(reading.world, undefined);
		return reading.errors.map(error => `${error.path}: ${error.message}`);
	}

	test('a condition is two expressions with a comparison between them, or three with two', () => {
		const at = (x: number) => (name: string) => name === 'x' ? x : name === 'end' ? 0.2 : undefined;
		assert.strictEqual(evaluateBaseHalfWorldCondition('x <= 0.2', at(0.2)), true);
		assert.strictEqual(evaluateBaseHalfWorldCondition('x <= end', at(0.3)), false);
		assert.strictEqual(evaluateBaseHalfWorldCondition('x > 0.2', at(0.3)), true);
		assert.strictEqual(evaluateBaseHalfWorldCondition('10 <= x <= 12', at(11)), true);
		assert.strictEqual(evaluateBaseHalfWorldCondition('10 <= x <= 12', at(12.5)), false);
		assert.strictEqual(evaluateBaseHalfWorldCondition('cos(x) >= 0.5', at(60)), true);
		assert.throws(() => evaluateBaseHalfWorldCondition('x', at(0)), /compares two values/);
		assert.throws(() => evaluateBaseHalfWorldCondition('1 < x < 2 < 3', at(0)), /and no more/);
		assert.throws(() => evaluateBaseHalfWorldCondition('y < 1', at(0)), /no parameter is named "y"/);
		assert.deepStrictEqual(baseHalfWorldExpressionNames('roller / 360 * 20 + sin(x) - 1e5 + pi + x2'), ['roller', 'x', 'x2']);
	});

	test('drives, senses, and controls are read beside the world, with the expressions a run works out again', () => {
		const reading = readBaseHalfWorld(file({
			drives: [{ part: 'pcb.M1', joint: 'belt', per: 'pitch * 20' }, { part: 'pcb.M1', joint: 'roller', per: 360, slips: false }],
			senses: [{ part: 'pcb.SW2', closed: 'offset >= 300' }, { part: 'pcb.RV1', wiper: 'belt / 300' }, { part: 'pcb.ENC1', cycles: 'roller / 360 * 20' }],
			controls: [{ object: 'startButton', part: 'pcb.SW1' }]
		}));
		const world = reading.world!;
		assert.deepStrictEqual(reading.errors, undefined);
		assert.deepStrictEqual(world.drives!.map(drive => [drive.path, drive.part, drive.joint, drive.per, drive.slips]), [
			['drives[0]', { object: 'pcb', part: 'M1' }, 'belt', 40, false],
			['drives[1]', { object: 'pcb', part: 'M1' }, 'roller', 360, false]
		]);
		assert.deepStrictEqual(world.senses!.map(sense => [sense.part.part, sense.is, sense.text]), [['SW2', 'closed', 'offset >= 300'], ['RV1', 'wiper', 'belt / 300'], ['ENC1', 'cycles', 'roller / 360 * 20']]);
		assert.deepStrictEqual(world.controls!.map(control => [control.object, control.part]), [['startButton', { object: 'pcb', part: 'SW1' }]]);
		assert.deepStrictEqual([...world.expressions!], [['offset', 'belt + 12']]);
		assert.deepStrictEqual([...world.ranges!], [['belt', [0, 300]]]);
		// A parameter set from outside keeps its number, and is not worked out again.
		assert.strictEqual(readBaseHalfWorld(file({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }] }), { set: new Map([['offset', 5]]) }).world!.expressions, undefined);
	});

	test('a world without them reads as before, with none of their fields', () => {
		const world = readBaseHalfWorld(file({})).world!;
		assert.deepStrictEqual(Object.keys(world), ['parameters', 'ranges', 'objects']);
	});

	test('each error of a drive, a sense, and a control is at its place, in words that say what is written there', () => {
		assert.deepStrictEqual(errors({ drives: { part: 'pcb.M1' } }), ['drives: "drives" is a list, such as [{ "part": "pcb.M1", "joint": "belt", "per": 40 }].']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'M1', joint: 'belt', per: 40 }] }), ['drives[0].part: "part" is a part of a board of the world, written as the board\'s object, a dot, and the part, as "pcb.M1".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'startButton.M1', joint: 'belt', per: 40 }] }), ['drives[0].part: "startButton" is no object of the world that is a board; the one that is is "pcb".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'width', per: 40 }] }), ['drives[0].joint: "joint" names a parameter of this file that the drive moves: "belt", "roller", "pitch", "offset".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }, { part: 'pcb.M2', joint: 'belt', per: 8 }] }), ['drives[1].joint: "belt" is driven by a drive before this one: a joint is moved by one drive at most.']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 'pitch - 2' }] }), ['drives[0].per: "per" is how far the joint moves for each turn of the actuator, in the joint\'s own unit, and not 0: the lead of a screw, or the teeth of a pulley times their pitch.']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40, slips: 'yes' }] }), ['drives[0].slips: "slips" is true for a drive that slips at the joint\'s ends, as a belt under a box against its end plate, and false or left out for one that holds.']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40, ratio: 2 }] }).map(error => error.split(':')[0]), ['drives[0].ratio']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2' }] }), ['senses[0]: A sense has one of "closed", a condition of the joints for a button, "wiper", where a potentiometer\'s wiper stands, and "cycles", how far an encoder has turned.']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt > 1', wiper: 'belt' }] }), ['senses[0].wiper: A sense has one of "closed", a condition of the joints for a button, "wiper", where a potentiometer\'s wiper stands, and "cycles", how far an encoder has turned.']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt' }] }), ['senses[0].closed: "belt" cannot be worked out: a condition compares two values, as "x <= 0.2", or three, as "10 <= x <= 12".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'x <= 0.2' }] }), ['senses[0].closed: "x <= 0.2" cannot be worked out: no parameter is named "x".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.RV1', wiper: 3 }] }), ['senses[0].wiper: "wiper" is an expression of the joints in quotes, such as "knob / 270".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt > 1' }, { part: 'pcb.SW2', closed: 'belt < 1' }] }), ['senses[1].part: "pcb.SW2" is sensed by a sense before this one: a part is sensed once.']);
		assert.deepStrictEqual(errors({ controls: [{ object: 'lid', part: 'pcb.SW1' }] }), ['controls[0].object: "object" names the object of the world that is pressed: a button\'s cap, a key.']);
		assert.deepStrictEqual(errors({ controls: [{ object: 'startButton', part: 'pcb.SW1' }, { object: 'startButton', part: 'pcb.SW3' }] }), ['controls[1].object: "startButton" is a control before this one: an object is a control of one part at most.']);
		// Each has its line.
		assert.strictEqual(readBaseHalfWorld(file({ drives: [{ part: 'M1', joint: 'belt', per: 40 }] })).errors![0].line > 1, true);
	});

	test('an object of the world that shows a light of a board is read beside the world, and each error of one is at its place (D184)', () => {
		const world = readBaseHalfWorld(file({ lights: [{ object: 'startButton', part: 'pcb.D3' }] })).world!;
		assert.deepStrictEqual(world.lights!.map(light => [light.path, light.object, light.part]), [['lights[0]', 'startButton', { object: 'pcb', part: 'D3' }]]);
		// An object that is a control may show a light too: a button that lights up.
		assert.deepStrictEqual(readBaseHalfWorld(file({ controls: [{ object: 'startButton', part: 'pcb.SW1' }], lights: [{ object: 'startButton', part: 'pcb.D3' }] })).errors, undefined);
		assert.deepStrictEqual(errors({ lights: { object: 'startButton' } }), ['lights: "lights" is a list, such as [{ "object": "runLamp", "part": "pcb.D3" }].']);
		assert.deepStrictEqual(errors({ lights: ['startButton'] }), ['lights[0]: A light is an object in braces: { "object": "runLamp", "part": "pcb.D3" }.']);
		assert.deepStrictEqual(errors({ lights: [{ object: 'lamp', part: 'pcb.D3' }] }), ['lights[0].object: "object" names the object of the world that shows the light: a lamp, a lens.']);
		assert.deepStrictEqual(errors({ lights: [{ object: 'startButton', part: 'D3' }] }), ['lights[0].part: "part" is a part of a board of the world, written as the board\'s object, a dot, and the part, as "pcb.M1".']);
		assert.deepStrictEqual(errors({ lights: [{ object: 'startButton', part: 'startButton.D3' }] }), ['lights[0].part: "startButton" is no object of the world that is a board; the one that is is "pcb".']);
		assert.deepStrictEqual(errors({ lights: [{ object: 'startButton', part: 'pcb.D3' }, { object: 'startButton', part: 'pcb.D4' }] }), ['lights[1].object: "startButton" shows a light before this one: an object shows one light at most.']);
		assert.deepStrictEqual(errors({ lights: [{ object: 'startButton', part: 'pcb.D3', color: 'red' }] }).map(error => error.split(':')[0]), ['lights[0].color']);
	});

	test('an object of the world that shows a body of a board, and the colour of a trail, are read beside the world, and each error of them is at its place (D189)', () => {
		const reading = readBaseHalfWorld(file({
			heats: [{ object: 'startButton', body: 'pcb.hotend' }],
			lights: [{ object: 'startButton', part: 'pcb.D3' }],
			trails: [{ object: 'startButton', while: 'roller', color: '#FF8C1A' }]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		// An object may show a body and a light both; a colour is kept in lower case, as an object's is.
		assert.deepStrictEqual([reading.world!.heats!.map(heat => [heat.path, heat.object, heat.body]), reading.world!.trails!.map(trail => trail.color)], [[['heats[0]', 'startButton', { object: 'pcb', body: 'hotend' }]], ['#ff8c1a']]);
		assert.strictEqual(readBaseHalfWorld(file({ trails: [{ object: 'startButton', while: 'roller' }] })).world!.trails![0].color, undefined);
		assert.deepStrictEqual(errors({ heats: { object: 'startButton' } }), ['heats: "heats" is a list, such as [{ "object": "hotend", "body": "pcb.hotend" }].']);
		assert.deepStrictEqual(errors({ heats: ['startButton'] }), ['heats[0]: An object that shows a body is an object in braces: { "object": "hotend", "body": "pcb.hotend" }.']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'block', body: 'pcb.hotend' }] }), ['heats[0].object: "object" names the object of the world that shows how hot the body is: the block of a hot end, a bed.']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'startButton' }] }), ['heats[0].body: "body" is missing: a body of a board of the world, written as the board\'s object, a dot, and the body, as "pcb.hotend".']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'startButton', body: 'hotend' }] }), ['heats[0].body: "body" is a body of a board of the world, written as the board\'s object, a dot, and the body, as "pcb.hotend".']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'startButton', body: 'startButton.hotend' }] }), ['heats[0].body: "startButton" is no object of the world that is a board; the one that is is "pcb".']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'startButton', body: 'pcb.hotend' }, { object: 'startButton', body: 'pcb.bed' }] }), ['heats[1].object: "startButton" shows a body before this one: an object shows one body at most.']);
		assert.deepStrictEqual(errors({ heats: [{ object: 'startButton', body: 'pcb.hotend', most: 285 }] }).map(error => error.split(':')[0]), ['heats[0].most']);
		assert.deepStrictEqual(errors({ trails: [{ object: 'startButton', while: 'roller', color: 'orange' }] }), ['trails[0].color: "color" is the colour the view draws the trail in, the colour of what it lays, written as "#rrggbb".']);
		// One body may be shown by several objects.
		assert.deepStrictEqual(readBaseHalfWorld(file({ heats: [{ object: 'startButton', body: 'pcb.hotend' }, { object: 'pcb', body: 'pcb.hotend' }] })).errors, undefined);
	});
});
