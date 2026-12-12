/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldExpressionNames, evaluateBaseHalfWorldCondition } from '../../common/basehalfWorldExpressions.js';
import { IBaseHalfWorldBodySense } from '../../common/basehalfWorldFormat.js';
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
			drives: [{ part: 'pcb.M1', joint: 'belt', per: 'pitch * 20' }, { part: 'pcb.M1', joint: 'roller', per: 360 }],
			senses: [{ part: 'pcb.SW2', closed: 'offset >= 300' }, { part: 'pcb.RV1', wiper: 'belt / 300' }, { part: 'pcb.ENC1', cycles: 'roller / 360 * 20' }],
			controls: [{ object: 'startButton', part: 'pcb.SW1' }]
		}));
		const world = reading.world!;
		assert.deepStrictEqual(reading.errors, undefined);
		assert.deepStrictEqual(world.drives!.map(drive => [drive.path, drive.part, drive.joint, drive.per]), [
			['drives[0]', { object: 'pcb', part: 'M1' }, 'belt', 40],
			['drives[1]', { object: 'pcb', part: 'M1' }, 'roller', 360]
		]);
		assert.deepStrictEqual(world.senses!.map(sense => [sense.part.part, sense.is, sense.is === 'closed' || sense.is === 'wiper' || sense.is === 'cycles' ? sense.text : undefined]), [['SW2', 'closed', 'offset >= 300'], ['RV1', 'wiper', 'belt / 300'], ['ENC1', 'cycles', 'roller / 360 * 20']]);
		assert.deepStrictEqual(world.controls!.map(control => [control.object, control.part]), [['startButton', { object: 'pcb', part: 'SW1' }]]);
		assert.deepStrictEqual([...world.expressions!], [['offset', 'belt + 12']]);
		assert.deepStrictEqual([...world.ranges!], [['belt', [0, 300]]]);
		// A parameter set from outside keeps its number, and is not worked out again.
		assert.strictEqual(readBaseHalfWorld(file({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }] }), { set: new Map([['offset', 5]]) }).world!.expressions, undefined);
	});

	test('a world without them reads as before, with none of their fields; one with a range keeps its expressions, which its physics works out at each value (D193)', () => {
		const world = readBaseHalfWorld(file({})).world!;
		assert.deepStrictEqual(Object.keys(world), ['parameters', 'ranges', 'objects', 'expressions']);
		assert.deepStrictEqual([...world.expressions!], [['offset', 'belt + 12']]);
	});

	test('each error of a drive, a sense, and a control is at its place, in words that say what is written there', () => {
		assert.deepStrictEqual(errors({ drives: { part: 'pcb.M1' } }), ['drives: "drives" is a list, such as [{ "part": "pcb.M1", "joint": "belt", "per": 40 }].']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'M1', joint: 'belt', per: 40 }] }), ['drives[0].part: "part" is a part of a board of the world, written as the board\'s object, a dot, and the part, as "pcb.M1".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'startButton.M1', joint: 'belt', per: 40 }] }), ['drives[0].part: "startButton" is no object of the world that is a board; the one that is is "pcb".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'width', per: 40 }] }), ['drives[0].joint: "joint" names a parameter of this file that the drive moves: "belt", "roller", "pitch", "offset".']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }, { part: 'pcb.M2', joint: 'belt', per: 8 }] }), ['drives[1].joint: "belt" is driven by a drive before this one: a joint is moved by one drive at most.']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 'pitch - 2' }] }), ['drives[0].per: "per" is how far the joint moves for each turn of the actuator, in the joint\'s own unit, and not 0: the lead of a screw, or the teeth of a pulley times their pitch.']);
		// A drive no longer slips by a rule: friction lets a part slip (D193).
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40, slips: true }] }), ['drives[0].slips: "slips" is no field of a drive: a part slips where friction cannot hold it, as a box on a belt whose "surface" moves while an end stop holds the box, and a joint stops at its ends by their force.']);
		assert.deepStrictEqual(errors({ drives: [{ part: 'pcb.M1', joint: 'belt', per: 40, ratio: 2 }] }).map(error => error.split(':')[0]), ['drives[0].ratio']);
		const forms = 'A sense has one of "closed", a condition of the joints for a button; "wiper", where a potentiometer\'s wiper stands; "cycles", how far an encoder has turned; "touch", an object that bodies press, for a button; and "accelerometer", "gyroscope", "distance", or "force", an object that an analog sensor of a board reads, for the part whose model is "sensor".';
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2' }] }), [`senses[0]: ${forms}`]);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt > 1', wiper: 'belt' }] }), [`senses[0].wiper: ${forms}`]);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt' }] }), ['senses[0].closed: "belt" cannot be worked out: a condition compares two values, as "x <= 0.2", or three, as "10 <= x <= 12".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'x <= 0.2' }] }), ['senses[0].closed: "x <= 0.2" cannot be worked out: no parameter is named "x".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.RV1', wiper: 3 }] }), ['senses[0].wiper: "wiper" is an expression of the joints in quotes, such as "knob / 270".']);
		assert.deepStrictEqual(errors({ senses: [{ part: 'pcb.SW2', closed: 'belt > 1' }, { part: 'pcb.SW2', closed: 'belt < 1' }] }), ['senses[1].part: "pcb.SW2" is sensed for its contact by a sense before this one: a part is sensed once for each thing it reads.']);
		assert.deepStrictEqual(errors({ controls: [{ object: 'lid', part: 'pcb.SW1' }] }), ['controls[0].object: "object" names the object of the world that is pressed: a button\'s cap, a key.']);
		assert.deepStrictEqual(errors({ controls: [{ object: 'startButton', part: 'pcb.SW1' }, { object: 'startButton', part: 'pcb.SW3' }] }), ['controls[1].object: "startButton" is a control before this one: an object is a control of one part at most.']);
		// Each has its line.
		assert.strictEqual(readBaseHalfWorld(file({ drives: [{ part: 'M1', joint: 'belt', per: 40 }] })).errors![0].line > 1, true);
	});

	test('the physics of the objects, the world\'s gravity, a joint\'s friction, and the senses of bodies are read, and each error of them is at its place (D193)', () => {
		const physics = (objects: object[], run: Record<string, unknown> = {}, parameters: Record<string, unknown> = { belt: { value: 0, range: [0, 300], friction: 0.2 }, roller: 0 }) => JSON.stringify({
			world: 1, parameters,
			objects: [{ name: 'pcb', board: 'main.board.json' }, ...objects],
			...run
		});
		const box = (fields: object) => ({ name: 'box', ...fields, steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [40, 40, 40] }] });
		const reading = readBaseHalfWorld(physics([
			{ name: 'conveyor', friction: 0.8, surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [0, -50, -10], to: [300, 50, 0] }] },
			box({ moves: 'free', mass: 50, friction: 0.6, bounce: 0.1 }),
			{ name: 'wheel', on: 'box', turn: { around: 'y', at: [0, 0, 0], angle: 'roller' }, steps: [{ name: 'rim', do: 'cylinder', from: [0, -5, 0], to: [0, 5, 0], radius: 10 }] },
			{ name: 'mark', collides: false, moves: 'placed', at: ['belt', 0, 0], steps: [{ name: 'dot', do: 'sphere', center: [0, 0, 0], radius: 1 }] }
		], {
			gravity: [0, 0, -1620],
			senses: [
				{ part: 'pcb.SW1', touch: 'conveyor', by: ['box'], force: 0.2 },
				{ part: 'pcb.U3', output: 'ZOUT', accelerometer: 'box', axis: [0, 0, 1], every: 0.01, delay: 0.002, noise: 0.01, bias: 0.02 },
				{ part: 'pcb.U4', gyroscope: 'box' },
				{ part: 'pcb.U5', distance: 'conveyor', at: [150, -60, 20], toward: [0, 1, 0] },
				{ part: 'pcb.U6', force: 'conveyor', axis: [0, 0, -1] },
				// Another output of the same sensor is sensed by a sense of its own (D195).
				{ part: 'pcb.U3', output: 'XOUT', accelerometer: 'box', axis: [1, 0, 0] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const world = reading.world!;
		const [conveyor, box1, wheel, mark] = world.objects.slice(1);
		assert.deepStrictEqual([conveyor.friction, conveyor.surface], [0.8, { joint: 'belt', along: [1, 0, 0] }]);
		assert.deepStrictEqual([box1.moves, box1.mass, box1.friction, box1.bounce], ['free', 50, 0.6, 0.1]);
		assert.deepStrictEqual([wheel.on, mark.collides, mark.moves], ['box', false, 'placed']);
		assert.deepStrictEqual([world.gravity, [...world.frictions!]], [[0, 0, -1620], [['belt', 0.2]]]);
		// A joint without ends takes a friction too, written without a range (D209); a value alone is still no joint's.
		const endless = readBaseHalfWorld(physics([box({})], {}, { belt: { value: 0, friction: 0.2 }, roller: 0 }));
		assert.deepStrictEqual([endless.errors, [...endless.world!.frictions!], !!endless.world!.ranges?.has('belt')], [undefined, [['belt', 0.2]], false]);
		assert.deepStrictEqual(readBaseHalfWorld(physics([box({})], {}, { belt: { value: 0 }, roller: 0 })).errors?.map(error => `${error.path}: ${error.message}`), ['parameters.belt.range: "range" is missing.']);
		// A friction of 0 makes a joint without ends as any other does: one that nothing holds (D233).
		const free = readBaseHalfWorld(physics([box({})], {}, { belt: { value: 0, friction: 0 }, roller: 0 }));
		assert.deepStrictEqual([free.errors, [...free.world!.frictions!]], [undefined, [['belt', 0]]]);
		assert.deepStrictEqual(world.senses!.map(sense => [sense.is, sense.is === 'closed' || sense.is === 'wiper' || sense.is === 'cycles' ? undefined : (sense as IBaseHalfWorldBodySense).object]), [['touch', 'conveyor'], ['accelerometer', 'box'], ['gyroscope', 'box'], ['distance', 'conveyor'], ['force', 'conveyor'], ['accelerometer', 'box']]);
		const [touch, accelerometer, , distance] = world.senses! as readonly IBaseHalfWorldBodySense[];
		assert.deepStrictEqual([touch.by, touch.force], [['box'], 0.2]);
		assert.deepStrictEqual([accelerometer.every, accelerometer.delay, accelerometer.noise, accelerometer.bias, accelerometer.axis, accelerometer.output], [0.01, 0.002, 0.01, 0.02, [0, 0, 1], 'ZOUT']);
		assert.deepStrictEqual([distance.at, distance.axis, distance.output], [[150, -60, 20], [0, 1, 0], undefined]);
		const wrong = (objects: object[], run: Record<string, unknown> = {}) => {
			const failed = readBaseHalfWorld(physics(objects, run));
			assert.strictEqual(failed.world, undefined);
			return failed.errors.map(error => `${error.path}: ${error.message}`);
		};
		assert.deepStrictEqual(wrong([box({ moves: 'loose' })]), ['objects[1].moves: "moves" is "free", for a part that lies loose and falls, slides, and is carried, or "placed", for one that is moved where its placement puts it and that nothing pushes back; an object without it stands fixed, or is moved by the joints its placement names.']);
		assert.deepStrictEqual(wrong([box({ friction: -1 })]), ['objects[1].friction: "friction" is the coefficient of friction of the object\'s surface, 0 or more: 0.5 unless given; or { "static": 0.61, "dynamic": 0.47 }, the first at rest and the second while it slides.']);
		// Two coefficients (D197): the dynamic one no more than the static one, and both given.
		assert.deepStrictEqual(wrong([box({ friction: { static: 0.4, dynamic: 0.5 } })]), ['objects[1].friction.dynamic: "dynamic" is the coefficient of friction while the surface slides: 0 or more, and not above "static" (0.4), since a surface slides with no more friction than holds it.']);
		assert.deepStrictEqual(wrong([box({ friction: { static: 0.4 } })]), ['objects[1].friction.dynamic: "dynamic" is missing.']);
		// How a material gives under a load (D225): its three figures, each within what a material can have.
		const given = readBaseHalfWorld(physics([box({ elastic: { modulus: 0.05, poisson: 0.49, loss: 0.1 } })]));
		assert.deepStrictEqual([given.errors, given.world!.objects[1].elastic], [undefined, { modulus: 0.05, poisson: 0.49, loss: 0.1 }]);
		assert.deepStrictEqual(wrong([box({ elastic: 0.05 })]), ['objects[1].elastic: "elastic" is how the object\'s material gives under a load, by which a ball or a cylinder of it resists rolling: { "modulus": 200, "poisson": 0.303, "loss": 0.003 }, its Young\'s modulus in gigapascals, its Poisson\'s ratio, and its loss tangent.']);
		assert.deepStrictEqual(wrong([box({ elastic: { modulus: 0.05, poisson: 0.49 } })]), ['objects[1].elastic.loss: "loss" is missing.']);
		assert.deepStrictEqual(wrong([box({ elastic: { modulus: 0, poisson: 0.6, loss: -0.1 } })]), [
			'objects[1].elastic.modulus: "modulus" is the material\'s Young\'s modulus, in gigapascals: above 0, as 200 for steel or 70 for glass.',
			'objects[1].elastic.poisson: "poisson" is the material\'s Poisson\'s ratio, how much it widens across a push for what it shortens along it: above -1 and at most 0.5, as 0.303 for steel.',
			'objects[1].elastic.loss: "loss" is the material\'s loss tangent, the share of a cycle\'s elastic energy that turns to heat over 2 pi: from 0 to 1, as 0.003 for steel; the law of rolling resistance holds for a loss small against 1.'
		]);
		assert.deepStrictEqual(wrong([box({ elastic: { modulus: 1, poisson: 0.3, loss: 1.5 } })]).length, 1);
		assert.deepStrictEqual(wrong([box({ bounce: 2 })]), ['objects[1].bounce: "bounce" is the share of its speed a body keeps along the line of an impact, from 0 to 1: 0 unless given.']);
		assert.deepStrictEqual(wrong([box({ collides: 'no' })]), ['objects[1].collides: "collides" is false for an object that touches nothing in a run and has no mass there, as a mark or a point a trail follows.']);
		assert.deepStrictEqual(wrong([box({ surface: { joint: 'width', along: [1, 0, 0] } })]), ['objects[1].surface.joint: "joint" names the parameter of this file that is the travel of the belt\'s surface, in millimetres, which a drive moves: "belt", "roller".']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.SW1', touch: 'lid' }] }), ['senses[0].touch: "touch" names the object that bodies press, as the lever of a switch or the floor of a bin; the objects are "pcb", "box".']);
		// What a sensor's reading gives is its part's curve: a sense has no range (D195).
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.U3', accelerometer: 'box', range: [-2, 2] }] }).map(error => error.split(':')[0]), ['senses[0].range']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.U3', accelerometer: 'box', every: 0.0005 }] }), ['senses[0].every: "every" is the time between two readings of the sensor, in seconds: a whole number of milliseconds, 0.001 or more.']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.U3', output: 'XOUT', accelerometer: 'box' }, { part: 'pcb.U3', output: 'XOUT', gyroscope: 'box' }] }), ['senses[1].part: "pcb.U3.XOUT" is sensed by a sense before this one: an output of a sensor is sensed once.']);
		// A part is sensed once for each thing it reads (D210): an IMU's accelerometer and gyroscope are two senses of one part, and a second
		// sense of one of them is refused.
		assert.deepStrictEqual(readBaseHalfWorld(physics([box({})], { senses: [{ part: 'pcb.U2', accelerometer: 'box' }, { part: 'pcb.U2', gyroscope: 'box' }] })).world?.senses?.map(sense => sense.is), ['accelerometer', 'gyroscope']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.U2', gyroscope: 'box' }, { part: 'pcb.U2', gyroscope: 'box', at: [0, 0, 5] }] }), ['senses[1].part: "pcb.U2" is sensed for its rotation by a sense before this one: a part is sensed once for each thing it reads, and a sensor chip once for each quantity.']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.SW1', output: 'A', touch: 'box' }] }), ['senses[0].output: "output" goes with a sensor\'s reading; a touch closes a button.']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.SW1', closed: 'belt > 1', by: ['box'] }] }), ['senses[0].by: "by" goes with a sense of bodies: "touch", "accelerometer", "gyroscope", "distance", or "force".']);
		assert.deepStrictEqual(wrong([box({})], { senses: [{ part: 'pcb.U5', distance: 'box', axis: [0, 0, 1] }] }), ['senses[0].axis: A distance sensor looks "toward" a direction of its object.']);
	});

	test('two coefficients of friction, pins, and springs are read beside the world, and each error of them is at its place (D197)', () => {
		const link = (name: string, extra: object = {}) => ({ name, ...extra, steps: [{ name: 'bar', do: 'box', from: [0, -3, -3], to: [30, 3, 3] }] });
		const world = (more: Record<string, unknown>) => JSON.stringify({ world: 1, objects: [link('frame'), link('arm', { friction: { static: 0.61, dynamic: 0.47 } }), link('lever', { friction: 0.3 })], ...more });
		const reading = readBaseHalfWorld(world({
			pairs: [{ objects: ['arm', 'lever'], friction: { static: 0.6, dynamic: 0.4 } }],
			pins: [{ objects: ['arm', 'lever'], at: [30, 0, 0], axis: 'y' }],
			springs: [{ objects: ['frame', 'arm'], from: [0, 0, 10], to: [20, 0, 10], rate: 0.5, length: 15 }, { objects: ['frame', 'lever'], from: [0, 0, 0], to: [10, 0, 0], rate: 2, length: 8, damping: 0.001 }]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const [, arm, lever] = reading.world!.objects;
		assert.deepStrictEqual([arm.friction, arm.sliding, lever.friction, lever.sliding], [0.61, 0.47, 0.3, undefined]);
		assert.deepStrictEqual(reading.world!.pairs, [{ objects: ['arm', 'lever'], friction: 0.6, sliding: 0.4 }]);
		assert.deepStrictEqual(reading.world!.pins, [{ objects: ['arm', 'lever'], at: [30, 0, 0], axis: [0, 1, 0], path: 'pins[0]' }]);
		assert.deepStrictEqual(reading.world!.springs, [
			{ objects: ['frame', 'arm'], from: [0, 0, 10], to: [20, 0, 10], rate: 0.5, length: 15, damping: 0, path: 'springs[0]' },
			{ objects: ['frame', 'lever'], from: [0, 0, 0], to: [10, 0, 0], rate: 2, length: 8, damping: 0.001, path: 'springs[1]' }
		]);
		const wrong = (more: Record<string, unknown>) => readBaseHalfWorld(world(more)).errors?.map(error => `${error.path}: ${error.message}`);
		assert.deepStrictEqual(wrong({ pins: [{ objects: ['arm', 'arm'], at: [30, 0, 0], axis: [0, 0, 0] }] }), [
			'pins[0].objects: "objects" names the two objects of the world that the pin joins, as ["coupler", "rocker"]; the objects are "frame", "arm", "lever".',
			'pins[0].axis: "axis" is a direction, so not all of its numbers are 0.'
		]);
		assert.deepStrictEqual(wrong({ springs: [{ objects: ['frame', 'arm'], from: [0, 0, 0], to: [1, 0, 0], rate: 0, length: -1, damping: -2 }] }), [
			'springs[0].rate: "rate" is larger than 0; it is 0.',
			'springs[0].length: "length" is the spring\'s free length, in millimetres, 0 or more: how long it is with no force on it.',
			'springs[0].damping: "damping" is the spring\'s own damping, in newton-seconds a millimetre, 0 or more: 0 unless given.'
		]);
		assert.deepStrictEqual(wrong({ springs: [{ objects: ['frame', 'arm'], from: [0, 0, 0], to: [1, 0, 0], rate: 1 }] }), ['springs[0].length: "length" is missing.']);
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

	test('an object of the world that shows a display of a board, and the three axes of a sensor chip, are read beside the world, and each error of them is at its place (D207)', () => {
		const reading = readBaseHalfWorld(file({
			displays: [{ object: 'startButton', part: 'pcb.U5', face: 'cap.+z', size: [21.74, 10.86], up: [0, 2, 0] }],
			senses: [{ part: 'pcb.U2', accelerometer: 'startButton', at: [5, 5, 5], axes: [[0, 1, 0], '-x', 'z'] }]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		assert.deepStrictEqual(reading.world!.displays!.map(display => [display.path, display.object, display.part, display.face, display.size, display.up]), [['displays[0]', 'startButton', { object: 'pcb', part: 'U5' }, 'cap.+z', [21.74, 10.86], [0, 1, 0]]]);
		assert.deepStrictEqual((reading.world!.senses![0] as IBaseHalfWorldBodySense).axes, [[0, 1, 0], [-1, 0, 0], [0, 0, 1]]);
		// Without `size` and `up` the view works them out from the face; one display may be shown by several objects.
		const twice = readBaseHalfWorld(file({ displays: [{ object: 'startButton', part: 'pcb.U5', face: 'cap.+z' }, { object: 'pcb', part: 'pcb.U5', face: 'board.+z' }] }));
		assert.deepStrictEqual([twice.errors, twice.world!.displays!.map(display => [display.size, display.up])], [undefined, [[undefined, undefined], [undefined, undefined]]]);
		const example = '{ "object": "case", "part": "pcb.U5", "face": "shell.+z", "size": [21.74, 10.86] }';
		const display = (fields: Record<string, unknown>) => errors({ displays: [{ object: 'startButton', part: 'pcb.U5', face: 'cap.+z', ...fields }] });
		assert.deepStrictEqual(errors({ displays: { object: 'startButton' } }), ['displays: "displays" is a list, such as [{ "object": "case", "part": "pcb.U5", "face": "shell.+z" }].']);
		assert.deepStrictEqual(errors({ displays: ['startButton'] }), [`displays[0]: A display is an object in braces: ${example}.`]);
		assert.deepStrictEqual(display({ object: 'screen' }), ['displays[0].object: "object" names the object of the world on whose face the display is: the case of a screen.']);
		assert.deepStrictEqual(display({ part: 'U5' }), ['displays[0].part: "part" is a part of a board of the world, written as the board\'s object, a dot, and the part, as "pcb.M1".']);
		assert.deepStrictEqual(display({ part: 'case.U5' }), ['displays[0].part: "case" is no object of the world that is a board; the one that is is "pcb".']);
		assert.deepStrictEqual(display({ face: 'the top' }), ['displays[0].face: "face" names a flat face of the object by the name of its step and its face, as "shell.+z".']);
		assert.deepStrictEqual(errors({ displays: [{ object: 'startButton', part: 'pcb.U5', face: 'cap.+z' }, { object: 'startButton', part: 'pcb.U6', face: 'cap.-z' }] }), ['displays[1].object: "startButton" shows a display before this one: an object shows one display at most.']);
		assert.deepStrictEqual(display({ size: [20, 0] }), ['displays[0].size: "size" is the width and the height of the panel\'s lit area in millimetres, each larger than 0, from its module\'s drawing: [21.74, 10.86].']);
		assert.deepStrictEqual(display({ up: [0, 0, 0] }), ['displays[0].up: "up" is a direction, so not all of its numbers are 0.']);
		assert.deepStrictEqual(display({ glass: true }).map(error => error.split(':')[0]), ['displays[0].glass']);
		// A sensor chip's axes: three directions at right angles to each other, turned as a chip's are, of an accelerometer or a gyroscope.
		const chip = '[[0, 1, 0], [-1, 0, 0], [0, 0, 1]]';
		const sense = (fields: Record<string, unknown>) => errors({ senses: [{ part: 'pcb.U2', ...fields }] });
		assert.deepStrictEqual(sense({ accelerometer: 'startButton', axes: [[1, 0, 0], [1, 1, 0], [0, 0, 1]] }), [`senses[0].axes: "axes" are three directions at right angles to each other, as a chip's axes are: ${chip}.`]);
		assert.deepStrictEqual(sense({ gyroscope: 'startButton', axes: ['x', 'y', '-z'] }), [`senses[0].axes: "axes" are a chip's x, y, and z, and a chip's z is along x × y: turn "z" around, or give its "x" and "y" the other way about: ${chip}.`]);
		assert.deepStrictEqual(sense({ accelerometer: 'startButton', axes: ['x', 'y'] }), [`senses[0].axes: "axes" are three directions of the object, the chip's x, y, and z: ${chip}.`]);
		assert.deepStrictEqual(sense({ force: 'startButton', axes: ['x', 'y', 'z'] }), [`senses[0].axes: "axes" are the directions of a sensor chip's three axes on its object, for an "accelerometer" or a "gyroscope": ${chip}.`]);
		assert.deepStrictEqual(sense({ accelerometer: 'startButton', axis: 'z', axes: ['x', 'y', 'z'] }), ['senses[0].axis: "axis" is the one axis of an analog sensor\'s output, and "axes" the three of a sensor chip: give one of them.']);
	});
});
