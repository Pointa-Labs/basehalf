/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardEngine } from '../../../../platform/basehalfBoards/common/basehalfBoardEngine.js';
import { readBaseHalfBoardForWorld } from '../../../../platform/basehalfBoards/common/basehalfBoardSolid.js';
import type { BaseHalfWorldBuilder } from '../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../../../platform/basehalfWorlds/common/basehalfWorldFaceNames.js';
import type { BaseHalfWorldUsedBoard, IBaseHalfWorldUsedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { type BaseHalfWorldColor, baseHalfWorldPictureBodies, drawBaseHalfWorldPicture, type IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import type { BaseHalfWorldBuildReply, BaseHalfWorldCheckReply, IBaseHalfWorldBuildRequest, IBaseHalfWorldBuiltObjectData, IBaseHalfWorldCheckRequest, IBaseHalfWorldInterferenceData } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { checkBaseHalfWorldJoint } from './basehalfWorldJointChecks.js';
import { baseHalfWorldTextKey } from './basehalfWorldTextKey.js';

/**
 * What the window's worker that builds worlds does with a build and with a
 * key that is forgotten (docs/specs/worlds.md, "Limits" and "A board in a
 * world"), apart from the worker's own thread, so that it is tested without
 * one. It keeps the bodies of each key it built, so that a changed world is
 * built again from its first changed step, and the solid of each board it
 * read, as steps. The worker's bundle imports this module, so it imports
 * only the engine and its siblings that import nothing else.
 */

/** What builds the worlds of one key and keeps their bodies: the engine's builder. */
export type BaseHalfWorldWorkerBuilder = Pick<BaseHalfWorldBuilder, 'build' | 'mesh' | 'measure' | 'interferences' | 'sharedMesh' | 'dispose'>;

/** Checks a world along a joint, with a builder: `checkBaseHalfWorldJoint` over the engine, which the tests replace. */
export type BaseHalfWorldWorkerJointCheck = typeof checkBaseHalfWorldJoint;

export interface IBaseHalfWorldWorkerBuildsOptions {
	/** Makes the builder of a key, over the engine's module. */
	createBuilder(): BaseHalfWorldWorkerBuilder;
	/** Loads the libraries of boards, for the first world that names a board and not before. It fails when they cannot be loaded. */
	loadBoardEngine(): Promise<Pick<IBaseHalfBoardEngine, 'footprint'>>;
	/** The time in milliseconds, for how long a build took. */
	now(): number;
	/**
	 * Gives way to what else the worker was asked, as the builds of the view
	 * that came while a check ran: a check waits here between each two of its
	 * builds.
	 */
	giveWay(): Promise<void>;
	/** Checks a world along a joint; by default with the engine's builder. */
	checkJoint?: BaseHalfWorldWorkerJointCheck;
}

/** A check that is no longer wanted. */
class CheckStopped extends Error { }

/** The worlds whose bodies are kept. The one built longest ago goes first. */
export const BASEHALF_WORLD_WORKER_WORLDS_KEPT = 12;
/** The board files whose solids are kept as steps, by what they were read from. */
export const BASEHALF_WORLD_WORKER_BOARDS_KEPT = 12;

function color(text: string | undefined, fallback: BaseHalfWorldColor): BaseHalfWorldColor {
	const parts = text ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text) : null;
	return parts ? [parseInt(parts[1], 16), parseInt(parts[2], 16), parseInt(parts[3], 16)] : fallback;
}

export class BaseHalfWorldWorkerBuilds {

	private readonly builders = new Map<string, BaseHalfWorldWorkerBuilder>();
	/** The solid of each board that was read, by its text and the texts of the files it shares sizes with. */
	private readonly boards = new Map<string, BaseHalfWorldUsedBoard>();
	/** The keys that are being built, each with how many of its builds have not answered. */
	private readonly building = new Map<string, number>();
	/** The keys that were forgotten while a build of them had not answered: what that build keeps is let go when it has. */
	private readonly forgotten = new Set<string>();
	/** The builders of the checks of joints, each its own, by the key of the check. */
	private readonly checkBuilders = new Map<string, BaseHalfWorldWorkerBuilder>();
	/** The checks that run, by their key: one that is stopped ends at its next build. */
	private readonly checks = new Map<string, { stopped: boolean }>();

	constructor(private readonly options: IBaseHalfWorldWorkerBuildsOptions) { }

	/** How many keys have bodies kept, for a check. */
	get kept(): number {
		return this.builders.size;
	}

	/**
	 * Lets go of the bodies kept for a key. A build is asynchronous while the
	 * libraries of boards load, so the key may be in the middle of a build
	 * that has made no builder yet: the forgetting then holds for that build,
	 * whose builder is let go as soon as it has answered.
	 */
	forget(key: string): void {
		this.builders.get(key)?.dispose();
		this.builders.delete(key);
		if (this.building.has(key)) {
			this.forgotten.add(key);
		}
		// The check of a key that is forgotten ends, and its builder goes with it.
		this.stopCheck(key);
		this.checkBuilders.get(key)?.dispose();
		this.checkBuilders.delete(key);
	}

	/** Stops the check of a key, which ends at its next build. */
	stopCheck(key: string): void {
		const running = this.checks.get(key);
		if (running) {
			running.stopped = true;
			this.checks.delete(key);
		}
	}

	/**
	 * Checks a world along each of its joints, one after the other, with a
	 * builder of its own (docs/specs/worlds.md, "Joints in the view"), and
	 * answers each joint as its check is done. It gives way to everything else
	 * the worker is asked between each two of its builds, and a later check of
	 * the same key stops it. It never fails: an engine that failed ends it,
	 * with the message.
	 */
	async check(request: IBaseHalfWorldCheckRequest, answer: (reply: BaseHalfWorldCheckReply) => void): Promise<void> {
		const key = request.key;
		this.stopCheck(key);
		const running = { stopped: false };
		this.checks.set(key, running);
		const beforeBuild = async () => {
			await this.options.giveWay();
			if (running.stopped) {
				throw new CheckStopped();
			}
		};
		try {
			const { used } = await this.withBoards(request);
			let builder = this.checkBuilders.get(key);
			if (!builder) {
				builder = this.options.createBuilder();
				this.checkBuilders.set(key, builder);
			}
			const checkJoint = this.options.checkJoint ?? checkBaseHalfWorldJoint;
			for (const joint of request.joints) {
				const found = await checkJoint({ builder: builder as BaseHalfWorldBuilder, text: request.text, shared: request.shared, used, joint, beforeBuild });
				if (running.stopped) {
					return;
				}
				if (found) {
					answer({ type: 'basehalf.world.checked', id: request.id, check: found });
				}
			}
			answer({ type: 'basehalf.world.checkEnded', id: request.id });
		} catch (error) {
			if (error instanceof CheckStopped) {
				return;
			}
			// The engine failed in a way no step accounts for: the check's bodies may be anything.
			this.checkBuilders.get(key)?.dispose();
			this.checkBuilders.delete(key);
			answer({ type: 'basehalf.world.checkEnded', id: request.id, message: String((error as Error)?.message ?? error) });
		} finally {
			if (this.checks.get(key) === running) {
				this.checks.delete(key);
			}
		}
	}

	/** Builds a world and answers what the window asked of it. It never fails: an engine that failed is an answer too. */
	async build(request: IBaseHalfWorldBuildRequest): Promise<{ reply: BaseHalfWorldBuildReply; transfer: Transferable[] }> {
		const key = request.key;
		this.building.set(key, (this.building.get(key) ?? 0) + 1);
		try {
			// The window asks for one build at a time, so reading the boards first lets no other build in between.
			const { used, failure } = await this.withBoards(request);
			return this.buildWith(request, used, failure);
		} catch (error) {
			// The engine failed in a way no step accounts for: its bodies of this world may be anything.
			this.builders.delete(key);
			return { reply: { type: 'basehalf.world.broke', id: request.id, message: String((error as Error)?.message ?? error) }, transfer: [] };
		} finally {
			const left = (this.building.get(key) ?? 1) - 1;
			if (left > 0) {
				this.building.set(key, left);
			} else {
				this.building.delete(key);
				if (this.forgotten.delete(key)) {
					this.builders.get(key)?.dispose();
					this.builders.delete(key);
				}
			}
		}
	}

	/**
	 * The files a world uses, with each board file read into the steps of its
	 * solid, with the files the board shares sizes with. A world that names
	 * no board is given back as it came, and loads nothing. When the
	 * libraries cannot be loaded, each board fails alone, in words, and the
	 * build says that this was not the files'.
	 */
	private async withBoards(request: Pick<IBaseHalfWorldBuildRequest, 'used' | 'boardTexts' | 'boardShared'>): Promise<{ readonly used: IBaseHalfWorldUsedFiles | undefined; readonly failure?: string }> {
		const used = request.used;
		if (!used || !request.boardTexts || request.boardTexts.size === 0) {
			return { used };
		}
		const read = new Map(used.boards ?? []);
		let engine: Pick<IBaseHalfBoardEngine, 'footprint'>;
		try {
			engine = await this.options.loadBoardEngine();
		} catch (error) {
			// The board fails alone, in words; the other objects build.
			const message = String((error as Error)?.message ?? error);
			for (const path of request.boardTexts.keys()) {
				read.set(path, { problem: `cannot be read as a board: ${message}` });
			}
			return { used: { ...used, boards: read }, failure: `The libraries of boards could not be loaded: ${message}` };
		}
		for (const [path, text] of request.boardTexts) {
			const shared = request.boardShared?.get(path);
			const kept = baseHalfWorldTextKey(text, shared);
			let board = this.boards.get(kept);
			// Taking it out and putting it back makes it the newest.
			this.boards.delete(kept);
			board ??= readBaseHalfBoardForWorld(text, name => engine.footprint(name), shared);
			this.boards.set(kept, board);
			read.set(path, board);
		}
		for (const kept of this.boards.keys()) {
			if (this.boards.size <= BASEHALF_WORLD_WORKER_BOARDS_KEPT) {
				break;
			}
			this.boards.delete(kept);
		}
		return { used: { ...used, boards: read } };
	}

	private buildWith(request: IBaseHalfWorldBuildRequest, used: IBaseHalfWorldUsedFiles | undefined, failure: string | undefined): { reply: BaseHalfWorldBuildReply; transfer: Transferable[] } {
		const started = this.options.now();
		let builder = this.builders.get(request.key);
		// Taking it out and putting it back makes it the newest.
		this.builders.delete(request.key);
		builder ??= this.options.createBuilder();
		this.builders.set(request.key, builder);
		for (const [key, old] of this.builders) {
			if (this.builders.size <= BASEHALF_WORLD_WORKER_WORLDS_KEPT) {
				break;
			}
			old.dispose();
			this.builders.delete(key);
		}

		const built = builder.build(request.world, used);
		const meshes = new Map<string, IBaseHalfWorldMesh>();
		if (request.meshes || request.picture) {
			for (const object of built.objects) {
				const mesh = builder.mesh(object);
				if (mesh) {
					meshes.set(object.name, mesh);
				}
			}
		}
		const transfer: Transferable[] = [];
		const objects = built.objects.map((object): IBaseHalfWorldBuiltObjectData => {
			// What the window gets is its own copy: the builder keeps the mesh for the next picture.
			const kept = request.meshes ? meshes.get(object.name) : undefined;
			const mesh = kept && {
				positions: kept.positions.slice(), normals: kept.normals.slice(), triangles: kept.triangles.slice(),
				triangleFaces: kept.triangleFaces.slice(), edges: kept.edges.slice()
			};
			if (mesh) {
				transfer.push(mesh.positions.buffer, mesh.normals.buffer, mesh.triangles.buffer, mesh.triangleFaces.buffer, mesh.edges.buffer);
			}
			// The solid itself, which a run weighs a body by (D220).
			const measure = request.solids && object.bounds?.closed ? builder.measure(object) : undefined;
			return { name: object.name, color: object.color, faceColors: object.faceColors, from: object.from, ...object.density !== undefined ? { density: object.density } : {}, error: object.error, steps: object.steps, faces: object.faces.map(baseHalfWorldFaceNameText), bounds: object.bounds, mesh, ...measure && measure.volume > 0 ? { solid: { volume: measure.volume, centre: measure.centre } } : {} };
		});
		let picture: { width: number; height: number; pixels: Uint8ClampedArray } | undefined;
		if (request.picture && meshes.size > 0) {
			const wanted = request.picture;
			const drawn = drawBaseHalfWorldPicture(
				built.objects.flatMap(object => {
					const mesh = meshes.get(object.name);
					return mesh ? baseHalfWorldPictureBodies(mesh, color(object.color, wanted.bodyColor), object.faceColors, written => color(written, wanted.bodyColor)) : [];
				}),
				{ width: wanted.width, height: wanted.height, view: wanted.view, nearAndFar: wanted.nearAndFar, background: undefined, edgeColor: wanted.edgeColor });
			picture = { width: drawn.width, height: drawn.height, pixels: drawn.pixels };
			transfer.push(drawn.pixels.buffer);
		}
		const interferences = (request.checks ? builder.interferences(built) : []).map((pair): IBaseHalfWorldInterferenceData => {
			const mesh = request.meshes || request.spaces ? builder.sharedMesh(built, pair) : undefined;
			if (mesh) {
				transfer.push(mesh.positions.buffer, mesh.normals.buffer, mesh.triangles.buffer, mesh.triangleFaces.buffer, mesh.edges.buffer);
			}
			return { ...pair, mesh };
		});
		return {
			reply: {
				type: 'basehalf.world.built', id: request.id, ok: built.ok && interferences.length === 0, objects, interferences, picture, took: this.options.now() - started,
				...(failure !== undefined ? { failure } : {})
			},
			transfer
		};
	}
}
