/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';
import { baseHalfSameSceneFindings, baseHalfSameSceneOf, baseHalfSameSceneWent, IBaseHalfSameScene } from './basehalfWorldSameScene.js';

/**
 * One scene said in several ways does one thing (docs/specs/world-physics.md,
 * "One scene said in several ways", D230; criteria 82 to 85). The scenes of
 * sixty numbers, each as it is written against its law and against itself
 * said in up to twelve other ways; and the three scenes whose faults the
 * first six hundred showed, each held to its law.
 */
suite('BaseHalf worlds: one scene said in several ways does one thing (D230)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const G = 9806.65;
	const body = (kind: IBaseHalfSameScene['bodies'][0]['kind'], w: number, d: number, h: number, wall: number, at: readonly [number, number, number], turn: number, mass: number, friction: number, does: IBaseHalfSameScene['bodies'][0]['does']): IBaseHalfSameScene['bodies'][0] =>
		({ name: 'b1', kind, w, d, h, wall, sides: 6, open: 'below', at, turn, mass, friction, does });

	test('the scenes of sixty numbers do what their laws say, and the same thing said in every other way, but for the limits the specification states', async () => {
		const unknown: string[] = [];
		for (let seed = 1; seed <= 60; seed++) {
			for (const finding of await baseHalfSameSceneFindings(engine, baseHalfSameSceneOf(seed))) {
				if (!finding.known) {
					unknown.push(`scene ${seed} (${finding.family}), ${finding.way}, ${finding.body} (${finding.kind}): ${finding.detail}`);
				}
			}
		}
		assert.deepStrictEqual(unknown, []);
	});

	test('a tube whose middle is 1 mm past a table\'s edge falls from it: a corner that hangs past the edge is no point of the contact', async () => {
		const scene: IBaseHalfSameScene = { seed: 0, family: 'edge', half: 100, floorFriction: 0.35, gravity: [0, 0, -G], seconds: 0.6, bodies: [body('tube', 29, 29, 28, 7, [101, -5, 0], 0, 85, 0.5, { falls: true })] };
		const went = (await baseHalfSameSceneWent(engine, scene, 'written')).get('b1')!;
		assert.ok(went[2] < -500, `went ${went.join(', ')}`);
		// And 1 mm within the edge it stays.
		const within: IBaseHalfSameScene = { ...scene, bodies: [{ ...scene.bodies[0], at: [99, -5, 0], does: { stays: true } }] };
		const stayed = (await baseHalfSameSceneWent(engine, within, 'written')).get('b1')!;
		assert.ok(Math.hypot(...stayed) < 0.01, `went ${stayed.join(', ')}`);
	});

	test('a tube let go flat 3 mm above a table comes straight down and stays: its pieces are one shape, held by four points of the whole of what it lies on', async () => {
		const scene: IBaseHalfSameScene = { seed: 0, family: 'drop', half: 100, floorFriction: 0.25, gravity: [0, 0, -G], seconds: 1, bodies: [body('tube', 18, 18, 11, 4, [0, 0, 3], 0, 41, 0.6, { lands: 3 })] };
		const went = (await baseHalfSameSceneWent(engine, scene, 'written')).get('b1')!;
		assert.ok(Math.hypot(went[0], went[1]) < 0.01 && Math.abs(went[2] + 3) < 0.01, `went ${went.join(', ')}`);
	});

	test('a box of 12 by 31 mm slides straight down a slope of 39 degrees, by Coulomb\'s law within 0.05 mm in 115, however it is turned: friction is against the slip', async () => {
		const angle = 39 * Math.PI / 180, heading = 75 * Math.PI / 180, mu = (0.25 + 0.7) / 2;
		const goes = 0.5 * G * (Math.sin(angle) - mu * Math.cos(angle)) * 0.3 * 0.3;
		for (const [turn, height] of [[90, 4.5], [0, 4.5], [30, 4.5], [90, 20]]) {
			const scene: IBaseHalfSameScene = {
				seed: 0, family: 'slope', half: 400, floorFriction: 0.7, seconds: 0.3,
				gravity: [G * Math.sin(angle) * Math.cos(heading), G * Math.sin(angle) * Math.sin(heading), -G * Math.cos(angle)],
				bodies: [body('box', 12, 31, height, 1, [9, 10, 0], turn, 184, 0.25, { slides: goes, along: [Math.cos(heading), Math.sin(heading), 0] })]
			};
			const went = (await baseHalfSameSceneWent(engine, scene, 'written')).get('b1')!;
			const off = Math.hypot(went[0] - goes * Math.cos(heading), went[1] - goes * Math.sin(heading));
			assert.ok(off < 0.05, `turned ${turn} degrees and ${height} mm high: went ${went.join(', ')}, ${off} mm from ${goes} mm down the slope`);
		}
	});
});
