/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfWorldBuilder } from '../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import type { IBaseHalfWorldUsedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_TOUCH } from '../../../../platform/basehalfWorlds/common/basehalfWorldMotion.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { IBaseHalfWorldVaried, varyBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldVary.js';
import type { IBaseHalfWorldCheckedJoint, IBaseHalfWorldJointCheck, IBaseHalfWorldJointStretch } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';

/**
 * The check of a joint in the window's worker (docs/specs/worlds.md, "Joints
 * in the view", D181): the world built along the joint's range as
 * `"vary": "<joint>"` builds it, with the least of every pair that moves
 * asked, and what was found as the joint's slider shows it. The worker's
 * bundle imports this module, so it imports only the engine's modules.
 */

/** The poses of the check of a joint, as `vary` takes them when it names a parameter alone. */
const JOINT_POSES = 11;

/** Two gaps of the poses that differ by less than this, in millimetres, are the same. */
const SAME_GAP = 1e-6;

export interface IBaseHalfWorldJointCheckOptions {
	readonly builder: BaseHalfWorldBuilder;
	/** The text of the world file, and the files it shares sizes with. */
	readonly text: string;
	readonly shared: IBaseHalfWorldSharedFiles | undefined;
	/** The files the world uses, read: a joint is a parameter of the world's own file, so they are the same at every value. */
	readonly used: IBaseHalfWorldUsedFiles | undefined;
	readonly joint: IBaseHalfWorldCheckedJoint;
	/** Done before each build: the worker gives way to the view's builds, and a check that is no longer wanted fails there. */
	readonly beforeBuild: () => Promise<void>;
}

/**
 * Checks a world along a joint's range. Answers nothing for a world the
 * file does not read as: the view shows the errors of the file instead.
 */
export async function checkBaseHalfWorldJoint(options: IBaseHalfWorldJointCheckOptions): Promise<IBaseHalfWorldJointCheck | undefined> {
	const { builder, text, shared, used, joint } = options;
	const reading = readBaseHalfWorld(text, { shared });
	if (!reading.world) {
		return undefined;
	}
	await options.beforeBuild();
	const build = builder.build(reading.world, used);
	const ok = build.ok && builder.interferences(build).length === 0;
	const varied = await varyBaseHalfWorld({
		vary: { name: joint.name, from: joint.from, to: joint.to, steps: JOINT_POSES, within: undefined },
		world: reading.world,
		build,
		ok,
		builder,
		read: value => readBaseHalfWorld(text, { set: new Map([[joint.name, value]]), shared }),
		usedAt: () => Promise.resolve(used),
		askMoving: true,
		beforeBuild: options.beforeBuild
	});
	return baseHalfWorldJointCheck(joint.name, varied);
}

/** What a `vary` of a joint found, as the joint's slider shows it. */
export function baseHalfWorldJointCheck(joint: string, varied: IBaseHalfWorldVaried): IBaseHalfWorldJointCheck {
	const least = baseHalfWorldLeastOfMotion(varied);
	return {
		joint,
		within: varied.within,
		stretches: baseHalfWorldStretches(varied),
		...(least ? { least } : {}),
		short: varied.unrefined > 0 || varied.unsearched > 0
	};
}

/**
 * The stretches of the way where the world is not ok, from the first value
 * at which it is wrong to the last, each with what is wrong there: the
 * limits where they were found, and the poses where the builds were spent
 * before a limit was.
 */
export function baseHalfWorldStretches(varied: Pick<IBaseHalfWorldVaried, 'poses' | 'limits'>): IBaseHalfWorldJointStretch[] {
	const poses = varied.poses;
	if (poses.length === 0) {
		return [];
	}
	// Each change along the way, at the middle of a limit and the value next to it, where both are known.
	interface IChange { readonly at: number; readonly opens: boolean; readonly edge: number; readonly wrong: { readonly interferences: readonly { readonly a: string; readonly b: string }[]; readonly failed: readonly string[] } }
	const along = Math.sign(poses[poses.length - 1].value - poses[0].value) || 1;
	const changes: IChange[] = varied.limits.map(limit => ({
		at: (limit.value + limit.wrongAt) / 2,
		opens: limit.ok === 'until',
		edge: limit.wrongAt,
		wrong: limit
	}));
	for (let index = 0; index + 1 < poses.length; index++) {
		const one = poses[index], next = poses[index + 1];
		const low = Math.min(one.value, next.value), high = Math.max(one.value, next.value);
		if (one.ok === next.ok || changes.some(change => change.at > low && change.at < high)) {
			continue;
		}
		// The builds were spent before the limit was found: the poses say where the world is wrong.
		changes.push(one.ok
			? { at: (one.value + next.value) / 2, opens: true, edge: next.value, wrong: next.wrong }
			: { at: (one.value + next.value) / 2, opens: false, edge: one.value, wrong: one.wrong });
	}
	changes.sort((one, other) => along * (one.at - other.at));
	const stretches: IBaseHalfWorldJointStretch[] = [];
	let open: { readonly from: number; readonly wrong: IChange['wrong'] } | undefined = poses[0].ok ? undefined : { from: poses[0].value, wrong: poses[0].wrong };
	for (const change of changes) {
		if (change.opens && !open) {
			open = { from: change.edge, wrong: change.wrong };
		} else if (!change.opens && open) {
			stretches.push(stretchOf(open.from, change.edge, open.wrong));
			open = undefined;
		}
	}
	if (open) {
		stretches.push(stretchOf(open.from, poses[poses.length - 1].value, open.wrong));
	}
	return stretches;
}

function stretchOf(from: number, to: number, wrong: { readonly interferences: readonly { readonly a: string; readonly b: string }[]; readonly failed: readonly string[] }): IBaseHalfWorldJointStretch {
	return { from: Math.min(from, to), to: Math.max(from, to), interferences: wrong.interferences.map(({ a, b }) => ({ a, b })), failed: [...wrong.failed] };
}

/**
 * The least gap of the motion: of the pairs that move to each other, those
 * that never touch along the way and whose gap is not the same at every
 * pose, the pair that comes nearest. A lid that rests on its base touches it,
 * and a pin keeps the same gap in the hole it turns in: neither says how
 * near the parts pass.
 */
export function baseHalfWorldLeastOfMotion(varied: Pick<IBaseHalfWorldVaried, 'least'>): IBaseHalfWorldJointCheck['least'] {
	let nearest: IBaseHalfWorldJointCheck['least'];
	for (const each of varied.least) {
		const known = each.gaps.filter((gap): gap is number => gap !== undefined);
		if (each.pair.still || !each.from || !each.to || known.length === 0 || each.distance <= BASEHALF_WORLD_TOUCH || known.some(gap => gap <= BASEHALF_WORLD_TOUCH)) {
			continue;
		}
		if (known.every(gap => Math.abs(gap - known[0]) <= SAME_GAP)) {
			continue;
		}
		if (!nearest || each.distance < nearest.distance) {
			nearest = { a: each.a, b: each.b, distance: each.distance, value: each.value, from: each.from, to: each.to };
		}
	}
	return nearest;
}
