/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The worker of the window that builds worlds (Worlds, "Limits"). It runs the
// engine in this thread, so that building never holds up the window, and it
// keeps the bodies of each world it was asked for, so that a changed world is
// built again from its first changed step. A board that a world names is read
// here, with the library of footprints: the libraries of boards are loaded
// for the first world that names a board, and not before (Worlds, "A board in
// a world").

import type { IBaseHalfBoardEngine } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import { readBaseHalfBoardForWorld } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardSolid.js';
import { BaseHalfWorldBuilder } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldFaceNames.js';
import type { BaseHalfWorldUsedBoard, IBaseHalfWorldUsedFiles } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { type BaseHalfWorldKernelModule, instantiateBaseHalfWorldKernel } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldKernelModule.js';
import { type BaseHalfWorldColor, baseHalfWorldPictureBodies, drawBaseHalfWorldPicture, type IBaseHalfWorldMesh } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { BASEHALF_WORLD_WORKER_BOARDS, BASEHALF_WORLD_WORKER_FAILED, BASEHALF_WORLD_WORKER_LOADED, BASEHALF_WORLD_WORKER_READY, type BaseHalfWorldBuildReply, type BaseHalfWorldWorkerRequest, type IBaseHalfWorldBuildRequest, type IBaseHalfWorldBuiltObjectData, type IBaseHalfWorldInterferenceData } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';

interface IWorkerScope {
	onmessage: ((event: MessageEvent<BaseHalfWorldWorkerRequest>) => void) | null;
	postMessage(message: unknown, transfer?: Transferable[]): void;
}

/** The worlds whose bodies are kept. The one built longest ago goes first. */
const WORLDS_KEPT = 12;
/** The board files whose solids are kept as steps, by their text. */
const BOARDS_KEPT = 12;

const scope = globalThis as unknown as IWorkerScope;
let kernel: BaseHalfWorldKernelModule | undefined;
const builders = new Map<string, BaseHalfWorldBuilder>();
/** Where the libraries of boards are, and the libraries once a world named a board. */
let boardEngineUrl: string | undefined;
let boardEngine: Promise<IBaseHalfBoardEngine> | undefined;
const boards = new Map<string, BaseHalfWorldUsedBoard>();

function loadBoardEngine(): Promise<IBaseHalfBoardEngine> {
	// The libraries are a bundle of their own, which this bundle must not take in: it is loaded by its address, for the first world that names a board.
	// eslint-disable-next-line no-restricted-syntax
	boardEngine ??= import(boardEngineUrl!).then((module: { readonly boardEngine: IBaseHalfBoardEngine }) => {
		scope.postMessage({ type: BASEHALF_WORLD_WORKER_BOARDS });
		return module.boardEngine;
	});
	// A load that failed is tried again for the next world that names a board.
	boardEngine.catch(() => boardEngine = undefined);
	return boardEngine;
}

/**
 * The files a world uses, with each board file read into the steps of its
 * solid. A world that names no board is given back as it came, and loads
 * nothing.
 */
async function withBoards(request: IBaseHalfWorldBuildRequest): Promise<IBaseHalfWorldUsedFiles | undefined> {
	const used = request.used;
	if (!used || !request.boardTexts || request.boardTexts.size === 0) {
		return used;
	}
	const read = new Map(used.boards ?? []);
	let engine: IBaseHalfBoardEngine;
	try {
		engine = await loadBoardEngine();
	} catch (error) {
		// The board fails alone, in words; the other objects build.
		for (const path of request.boardTexts.keys()) {
			read.set(path, { problem: `cannot be read as a board: ${String((error as Error)?.message ?? error)}` });
		}
		return { ...used, boards: read };
	}
	for (const [path, text] of request.boardTexts) {
		let board = boards.get(text);
		// Taking it out and putting it back makes it the newest.
		boards.delete(text);
		board ??= readBaseHalfBoardForWorld(text, name => engine.footprint(name));
		boards.set(text, board);
		read.set(path, board);
	}
	for (const text of boards.keys()) {
		if (boards.size <= BOARDS_KEPT) {
			break;
		}
		boards.delete(text);
	}
	return { ...used, boards: read };
}

function color(text: string | undefined, fallback: BaseHalfWorldColor): BaseHalfWorldColor {
	const parts = text ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text) : null;
	return parts ? [parseInt(parts[1], 16), parseInt(parts[2], 16), parseInt(parts[3], 16)] : fallback;
}

function build(request: IBaseHalfWorldBuildRequest, used: IBaseHalfWorldUsedFiles | undefined): { reply: BaseHalfWorldBuildReply; transfer: Transferable[] } {
	const started = performance.now();
	let builder = builders.get(request.key);
	// Taking it out and putting it back makes it the newest.
	builders.delete(request.key);
	builder ??= new BaseHalfWorldBuilder(kernel!);
	builders.set(request.key, builder);
	for (const [key, old] of builders) {
		if (builders.size <= WORLDS_KEPT) {
			break;
		}
		old.dispose();
		builders.delete(key);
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
		return { name: object.name, color: object.color, faceColors: object.faceColors, from: object.from, error: object.error, steps: object.steps, faces: object.faces.map(baseHalfWorldFaceNameText), bounds: object.bounds, mesh };
	});
	let picture: { width: number; height: number; pixels: Uint8ClampedArray } | undefined;
	if (request.picture && meshes.size > 0) {
		const wanted = request.picture;
		const drawn = drawBaseHalfWorldPicture(
			built.objects.flatMap(object => {
				const mesh = meshes.get(object.name);
				return mesh ? baseHalfWorldPictureBodies(mesh, color(object.color, wanted.bodyColor), object.faceColors, written => color(written, wanted.bodyColor)) : [];
			}),
			{ width: wanted.width, height: wanted.height, view: wanted.view, background: undefined, edgeColor: wanted.edgeColor });
		picture = { width: drawn.width, height: drawn.height, pixels: drawn.pixels };
		transfer.push(drawn.pixels.buffer);
	}
	const interferences = (request.checks ? builder.interferences(built) : []).map((pair): IBaseHalfWorldInterferenceData => {
		const mesh = request.meshes ? builder.sharedMesh(built, pair) : undefined;
		if (mesh) {
			transfer.push(mesh.positions.buffer, mesh.normals.buffer, mesh.triangles.buffer, mesh.triangleFaces.buffer, mesh.edges.buffer);
		}
		return { ...pair, mesh };
	});
	return { reply: { type: 'basehalf.world.built', id: request.id, ok: built.ok && interferences.length === 0, objects, interferences, picture, took: performance.now() - started }, transfer };
}

scope.onmessage = event => {
	const request = event.data;
	switch (request.type) {
		case 'basehalf.world.start':
			boardEngineUrl = request.boardEngineUrl;
			fetch(request.moduleUrl)
				.then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(`The engine's module could not be read (${response.status}).`)))
				.then(bytes => instantiateBaseHalfWorldKernel(bytes))
				.then(loaded => {
					kernel = loaded;
					scope.postMessage({ type: BASEHALF_WORLD_WORKER_READY });
				}, error => scope.postMessage({ type: BASEHALF_WORLD_WORKER_FAILED, message: String(error?.message ?? error) }));
			return;
		case 'basehalf.world.forget':
			builders.get(request.key)?.dispose();
			builders.delete(request.key);
			return;
		case 'basehalf.world.build':
			// The window asks for one build at a time, so reading the boards first lets no other build in between.
			withBoards(request).then(used => {
				const { reply, transfer } = build(request, used);
				scope.postMessage(reply, transfer);
			}).catch(error => {
				// The engine failed in a way no step accounts for: its bodies of this world may be anything.
				builders.delete(request.key);
				const reply: BaseHalfWorldBuildReply = { type: 'basehalf.world.broke', id: request.id, message: String((error as Error)?.message ?? error) };
				scope.postMessage(reply);
			});
			return;
	}
};

scope.postMessage({ type: BASEHALF_WORLD_WORKER_LOADED });
