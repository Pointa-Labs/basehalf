/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { BaseHalfWorldJointValues, baseHalfWorldFreeJoints, baseHalfWorldJoints, baseHalfWorldPlacedPose } from '../../common/basehalfWorldJoints.js';
import {
	baseHalfWorldBodilessLightsLine,
	baseHalfWorldControls,
	baseHalfWorldDrivenJoints,
	baseHalfWorldFacesBox,
	baseHalfWorldPartFaces,
	baseHalfWorldRunFindingLine,
	baseHalfWorldRunnable,
	baseHalfWorldRunNumberText,
	baseHalfWorldSendProblem,
	baseHalfWorldSerialLabel,
	baseHalfWorldSerialPorts
} from '../../common/basehalfWorldRunState.js';

/**
 * What the world view holds of a run of its world
 * (docs/specs/world-running.md, "A run in the world view"): which worlds can
 * run, the words of the strip and of the numbers of the run, where a light is
 * on its board's body, the serial ports, and the joints without ends among
 * the values of the joints.
 */
suite('BaseHalf worlds: what the view holds of a run of its world (D184)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const world = (json: object, set?: ReadonlyMap<string, number>) => {
		const reading = readBaseHalfWorld(JSON.stringify(json), { set });
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	};
	const CONVEYOR = {
		world: 1,
		parameters: { belt: 0, travel: { value: 0, range: [0, 300] }, wide: 40 },
		objects: [
			{ name: 'parcel', at: ['travel', 0, 0], steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: ['wide', 10, 10] }] },
			{ name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 4] }] },
			{ name: 'pcb', board: 'boards/conveyor.board.json' }
		],
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }, { part: 'pcb.J2', joint: 'travel', per: 40 }],
		senses: [{ part: 'pcb.J4', closed: 'travel >= 290' }],
		controls: [{ object: 'startButton', part: 'pcb.J3' }]
	};
	const conveyor = world(CONVEYOR);
	const chipBoard = '{ "board": 1, "parts": [{ "name": "U1", "model": { "is": "atmega328p", "clock": 16000000, "firmware": "conveyor.hex" } }] }';

	test('a world can run when its own file holds a board and has a drive, or holds a board with a microcontroller or logic', () => {
		const boards = new Map([['/w/boards/conveyor.board.json', chipBoard]]);
		assert.deepStrictEqual(baseHalfWorldRunnable(conveyor, '/w/conveyor.world.json', boards), [
			{ object: 'pcb', file: 'boards/conveyor.board.json', path: '/w/boards/conveyor.board.json', text: chipBoard, names: { chip: { part: 'U1', firmware: 'conveyor.hex' }, netlists: [] } }
		]);
		// Without drives, a board of no microcontroller and no logic has nothing to run; a board that is not there leaves a world with drives able to run.
		const still = world({ world: 1, objects: [{ name: 'pcb', board: 'plain.board.json' }] });
		assert.deepStrictEqual([
			baseHalfWorldRunnable(still, '/w/a.world.json', new Map([['/w/plain.board.json', '{ "board": 1, "parts": [] }']])),
			baseHalfWorldRunnable(still, '/w/a.world.json', new Map([['/w/plain.board.json', chipBoard]]))?.length,
			baseHalfWorldRunnable(conveyor, '/w/conveyor.world.json', undefined)?.[0].text,
			baseHalfWorldRunnable(world({ world: 1, objects: [{ name: 'box', steps: [{ name: 'b', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] }), '/w/b.world.json', undefined),
			// A part that lies loose runs under physics with no board (D193).
			baseHalfWorldRunnable(world({ world: 1, objects: [{ name: 'box', moves: 'free', steps: [{ name: 'b', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] }), '/w/b.world.json', undefined)
		], [undefined, 1, undefined, undefined, []]);
		assert.deepStrictEqual([[...baseHalfWorldDrivenJoints(conveyor)], [...baseHalfWorldControls(conveyor)]], [['belt', 'travel'], [['startButton', 'pcb.J3']]]);
	});

	test('the joints without ends are among the values of the joints, with no slider; a pose of placements alone names the objects whose steps change', () => {
		const values = store.add(new BaseHalfWorldJointValues());
		values.setJoints(baseHalfWorldJoints(conveyor), baseHalfWorldFreeJoints(conveyor));
		assert.deepStrictEqual([values.all.map(joint => joint.name), baseHalfWorldFreeJoints(conveyor)], [['travel'], [{ name: 'belt', value: 0 }]]);
		values.set(new Map([['belt', 4180.25], ['travel', 120], ['wide', 3]]));
		assert.deepStrictEqual([...values.movedValues()], [['belt', 4180.25], ['travel', 120]]);
		assert.deepStrictEqual([values.value('belt'), values.fileValue('belt'), values.fileValue('wide')], [4180.25, 0, undefined]);
		// The parcel moves by its place, and its width, a size, makes it another body: while the world runs it is moved by its place alone.
		const posed = world(CONVEYOR, new Map([['travel', 120], ['wide', 50]]));
		const placed = baseHalfWorldPlacedPose(conveyor, posed)!;
		assert.deepStrictEqual([placed.remade, placed.moves.map(move => move ? move[3] : undefined)], [['parcel'], [120, undefined, undefined]]);
	});

	test('the words of the strip and of the numbers of the run', () => {
		assert.deepStrictEqual([
			baseHalfWorldRunFindingLine({ kind: 'stalled', where: 'pcb.J2', at: 2.1, message: 'pcb.J2 drives the joint "belt" into its end.' }),
			baseHalfWorldRunFindingLine({ board: 'axis', kind: 'no power', where: 'U1.VCC', at: 0, message: 'U1 has no power.' })
		], [{ text: 'pcb.J2 drives the joint "belt" into its end.', object: 'pcb' }, { text: 'axis: U1 has no power.', object: 'axis' }]);
		assert.deepStrictEqual([
			baseHalfWorldRunNumberText({ of: 'pcb.J4', kind: 'closed', value: 1 }),
			baseHalfWorldRunNumberText({ of: 'pcb.J4', kind: 'closed', value: 0 }),
			baseHalfWorldRunNumberText({ of: 'pcb.RV1', kind: 'wiper', value: 0.5 }),
			baseHalfWorldRunNumberText({ of: 'pcb.ENC1', kind: 'cycles', value: 12.25 }),
			baseHalfWorldRunNumberText({ of: 'belt', kind: 'joint', value: 4180.375 }),
			baseHalfWorldRunNumberText({ of: 'pcb.J2', kind: 'rpm', value: 192 }),
			// What an analog sensor reads, in its unit (D195).
			baseHalfWorldRunNumberText({ of: 'pcb.U3.ZOUT', kind: 'accelerometer', value: 0.998 }),
			baseHalfWorldRunNumberText({ of: 'pcb.U4', kind: 'gyroscope', value: -12.5 }),
			baseHalfWorldRunNumberText({ of: 'pcb.U5', kind: 'distance', value: 85.2 }),
			baseHalfWorldRunNumberText({ of: 'pcb.U6', kind: 'force', value: 2.1 })
		], ['closed', 'open', '0.5', '12.25 cycles', '4180.375', '192.0 rpm', '0.998 g', '-12.5 \u00b0/s', '85.2 mm', '2.1 N']);
		assert.deepStrictEqual([baseHalfWorldBodilessLightsLine('pcb', ['D1']), baseHalfWorldBodilessLightsLine('pcb', ['D1', 'D2'])], [
			'pcb: D1 has no body, and is not drawn lit: give it a height',
			'pcb: D1, D2 have no body, and are not drawn lit: give each a height'
		]);
		assert.deepStrictEqual([baseHalfWorldSerialLabel('pcb', 'U1.PD1', undefined), baseHalfWorldSerialLabel('pcb', 'U1.PD1', 9615)], ['pcb: U1.PD1', 'pcb: U1.PD1, 9615 baud']);
		assert.deepStrictEqual([baseHalfWorldSendProblem('G1 X10 F3000'), baseHalfWorldSendProblem('25 °C'), baseHalfWorldSendProblem('€5')], [undefined, undefined, 'Each character is sent as one byte, and "€" has a code above 255.']);
		assert.deepStrictEqual([baseHalfWorldSerialPorts('atmega328p'), baseHalfWorldSerialPorts('attiny85'), baseHalfWorldSerialPorts('atmega2560').map(port => port.in)], [[{ out: 'PD1', in: 'PD0' }], [], ['PE0', 'PD2', 'PH0', 'PJ0']]);
	});

	test('a light is the faces of its part on its board\'s body, with their middle and reach', () => {
		const object = { name: 'pcb', faces: ['board.start', 'board.end', 'D1.end', 'D1.side.1', 'D10.end', 'D1-leads.side'], steps: [], closed: true };
		assert.deepStrictEqual(baseHalfWorldPartFaces(object, 'D1'), [2, 3]);
		// A box whose six faces are the places 0 to 5: the face 0 is its side at -x.
		const mesh = boxMesh([0, 0, 0], [2, 4, 6]);
		const box = baseHalfWorldFacesBox(mesh, [0])!;
		assert.deepStrictEqual([box.middle, Math.round(box.reach * 1000) / 1000], [[0, 2, 3], Math.round(Math.hypot(2, 3) * 1000) / 1000]);
		assert.strictEqual(baseHalfWorldFacesBox(mesh, [9]), undefined);
	});
});
