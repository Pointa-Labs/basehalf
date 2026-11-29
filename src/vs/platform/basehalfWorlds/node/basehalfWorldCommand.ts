/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { isAbsolute, resolve } from '../../../base/common/path.js';
import { baseHalfBoardFootprintFileNames } from '../../basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { readBaseHalfBoardForWorld } from '../../basehalfBoards/common/basehalfBoardSolid.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { BaseHalfWorldBuilder, BaseHalfWorldGapError, IBaseHalfWorldBuild, IBaseHalfWorldNear } from '../common/basehalfWorldBuilder.js';
import { BASEHALF_WORLD_THREADS, baseHalfWorldListed, describeBaseHalfWorldFastener, describeBaseHalfWorldHoles, isBaseHalfWorldThread, readBaseHalfWorldFastener } from '../common/basehalfWorldFasteners.js';
import { gatherBaseHalfWorldFiles } from '../common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_FILE_SUFFIX, IBaseHalfWorld, IBaseHalfWorldFileError, isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { BaseHalfWorldKernelError } from '../common/basehalfWorldKernel.js';
import { BASEHALF_WORLD_MOTION_MOST_GAPS, baseHalfWorldKeepPlaces, baseHalfWorldMotionWithin, findBaseHalfWorldMotion, IBaseHalfWorldMotionGap, IBaseHalfWorldMotionPair, IBaseHalfWorldMotionStanding, IBaseHalfWorldMotionWrong } from '../common/basehalfWorldMotion.js';
import { baseHalfWorldMass, baseHalfWorldNameAt, baseHalfWorldNamedInterferences, baseHalfWorldNamedPairs, baseHalfWorldReport } from '../common/basehalfWorldReport.js';
import { BASEHALF_WORLD_PICTURE_BACKGROUND, BASEHALF_WORLD_PICTURE_EDGE, BASEHALF_WORLD_PICTURE_SHARED, baseHalfWorldColor, encodeBaseHalfWorldStl } from '../common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_VIEWS, BaseHalfWorldView, baseHalfWorldViewAxes, baseHalfWorldMeshPart, baseHalfWorldPictureBodies, drawBaseHalfWorldPicture, IBaseHalfWorldPictureBody } from '../common/basehalfWorldPicture.js';
import { encodeBaseHalfWorldPng } from '../common/basehalfWorldPng.js';
import { encodeBaseHalfWorldUsd } from '../common/basehalfWorldUsd.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { loadBaseHalfWorldKernel } from './basehalfWorldKernelLoader.js';
import { BASEHALF_WORLD_RUN_FIELDS, runBaseHalfWorldRunCommand } from './basehalfWorldRunCommand.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
import { BaseHalfWorldFlatPiece, IBaseHalfWorldFlatOutline, baseHalfWorldFlatArc, encodeBaseHalfWorldDxf, joinBaseHalfWorldFlatCircles } from '../common/basehalfWorldDxf.js';

/**
 * The command by which an agent runs the engine without a window
 * (docs/specs/worlds.md, "The command for agents"): `basehalf --world` with
 * one JSON object that asks to check a world, to picture it, or to export it.
 */

export interface IBaseHalfWorldCommandResult {
	/** 0 when what was asked was done and every step built; 1 otherwise. */
	readonly exitCode: number;
	/** What the command prints, as JSON. */
	readonly output: object;
}

/** Which objects of the world are drawn or written: only those named, or every one but those. */
interface IChosen {
	readonly objects: readonly string[] | undefined;
	readonly hide: readonly string[] | undefined;
}

/** A plane across an axis at which the world is drawn cut open. */
interface ISection {
	readonly axis: 0 | 1 | 2;
	readonly at: number;
}

/** A parameter built at several values from one to another, the ends with them. */
interface IVary {
	readonly name: string;
	readonly from: number;
	readonly to: number;
	readonly steps: number;
	/** How finely what lies between the poses is found, where the request says. */
	readonly within: number | undefined;
}

/** What every form of the command may say: the numbers some parameters have for this run. */
interface ISet {
	readonly set: ReadonlyMap<string, number> | undefined;
}

type Request = ISet & (
	| { readonly kind: 'check'; readonly file: string; readonly near: number | undefined; readonly thin: number | undefined; readonly faces: string | undefined; readonly vary: IVary | undefined; readonly gaps: readonly (readonly [string, string])[] | undefined }
	| { readonly kind: 'picture'; readonly file: string; readonly out: string; readonly view: BaseHalfWorldView; readonly size: readonly [number, number]; readonly chosen: IChosen; readonly section: ISection | undefined }
	| { readonly kind: 'export'; readonly file: string; readonly out: string; readonly chosen: IChosen; readonly tolerance: number | undefined; readonly section: ISection | undefined });

/**
 * What reads no world: a fastener by its name, or the holes of a thread
 * (docs/specs/worlds.md, "The command for agents"); and a run of a world,
 * which its own module reads (docs/specs/world-running.md).
 */
type NamedRequest = { readonly kind: 'fastener'; readonly name: string } | { readonly kind: 'hole'; readonly name: string } | { readonly kind: 'run'; readonly fields: Readonly<Record<string, unknown>> };

class RequestError extends Error { }

/** The plane a request names: the axis it stands on, and where along it. */
function sectionOf(cut: unknown): ISection {
	const keys = typeof cut === 'object' && cut !== null && !Array.isArray(cut) ? Object.keys(cut) : [];
	const axis = keys.length === 1 ? ['x', 'y', 'z'].indexOf(keys[0]) : -1;
	const at = axis >= 0 ? (cut as Record<string, unknown>)[keys[0]] : undefined;
	if (typeof at !== 'number' || !Number.isFinite(at)) {
		throw new RequestError('"section" is the plane the world is cut open at: {"x": 0}, {"y": 12.5}, or {"z": 3}.');
	}
	return { axis: axis as 0 | 1 | 2, at };
}

const USAGE = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, {"export": "<file>", "out": "<file>.step"}, {"run": "<file>"}, {"fastener": "M3x10 ISO 4762"}, or {"hole": "M3"}.';

/** How much darker the faces a section cuts are drawn than the body they are of. */
const SECTION_TONE = 0.62;

function names(fields: Record<string, unknown>, key: string): readonly string[] | undefined {
	const value = fields[key];
	if (value === undefined) {
		return undefined;
	}
	if (!Array.isArray(value) || value.length === 0 || !value.every(name => typeof name === 'string')) {
		throw new RequestError(`"${key}" is a list of the names of objects, such as ["lid"].`);
	}
	return value as string[];
}

function chosenOf(fields: Record<string, unknown>): IChosen {
	const objects = names(fields, 'objects');
	const hide = names(fields, 'hide');
	if (objects && hide) {
		throw new RequestError('"objects" names the only objects that are meant, and "hide" the ones that are not; give one of the two.');
	}
	return { objects, hide };
}

function parseRequest(argument: string): Request | NamedRequest {
	let value: unknown;
	try {
		value = JSON.parse(argument);
	} catch {
		throw new RequestError(`What follows --world is not JSON. ${USAGE}`);
	}
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new RequestError(USAGE);
	}
	const fields = value as Record<string, unknown>;
	const kinds = (['check', 'picture', 'export', 'run', 'fastener', 'hole'] as const).filter(kind => Object.hasOwn(fields, kind));
	if (kinds.length !== 1) {
		throw new RequestError(USAGE);
	}
	const kind = kinds[0];
	const allowed: Record<typeof kind, readonly string[]> = {
		check: ['check', 'near', 'thin', 'faces', 'gaps', 'set', 'vary'],
		picture: ['picture', 'out', 'view', 'size', 'objects', 'hide', 'section', 'set'],
		export: ['export', 'out', 'objects', 'hide', 'tolerance', 'section', 'set'],
		run: BASEHALF_WORLD_RUN_FIELDS,
		fastener: ['fastener'],
		hole: ['hole']
	};
	const unknown = Object.keys(fields).find(key => !allowed[kind].includes(key));
	if (unknown !== undefined) {
		throw new RequestError(`"${unknown}" does not go with "${kind}". Its fields are ${allowed[kind].map(key => `"${key}"`).join(', ')}.`);
	}
	if (kind === 'run') {
		return { kind, fields };
	}
	if (kind === 'fastener' || kind === 'hole') {
		const name = fields[kind];
		if (typeof name !== 'string') {
			throw new RequestError(kind === 'fastener' ? '"fastener" is the name of a fastener in quotes, such as "M3x10 ISO 4762".' : '"hole" is a thread in quotes, such as "M3": its holes are said.');
		}
		return { kind, name };
	}
	const file = fields[kind];
	if (typeof file !== 'string' || !isBaseHalfWorldFileName(file)) {
		throw new RequestError(`"${kind}" names a world file, whose name ends in .world.json.`);
	}
	let set: Map<string, number> | undefined;
	const setField = fields['set'];
	if (setField !== undefined) {
		const entries = typeof setField === 'object' && setField !== null && !Array.isArray(setField) ? Object.entries(setField) : [];
		if (entries.length === 0 || !entries.every(([, value]) => typeof value === 'number' && Number.isFinite(value))) {
			throw new RequestError('"set" gives parameters of the file numbers for this run, such as {"open": 60}.');
		}
		set = new Map(entries as [string, number][]);
	}
	if (kind === 'check') {
		let vary: IVary | undefined;
		const varyField = fields['vary'];
		if (varyField !== undefined) {
			const what = '"vary" builds the world at several values of one parameter, from one to another: {"open": [0, 110], "steps": 12}; "steps" is from 2 to 200, and 11 when it is left out.';
			const entries = typeof varyField === 'object' && varyField !== null && !Array.isArray(varyField) ? Object.entries(varyField) : [];
			const named = entries.filter(([name]) => name !== 'steps' && name !== 'within');
			const steps = (varyField as Record<string, unknown> | null)?.['steps'] ?? 11;
			const range = named.length === 1 ? named[0][1] : undefined;
			if (!Array.isArray(range) || range.length !== 2 || !range.every(value => typeof value === 'number' && Number.isFinite(value)) || range[0] === range[1]
				|| typeof steps !== 'number' || !Number.isInteger(steps) || steps < 2 || steps > 200) {
				throw new RequestError(what);
			}
			// How finely the places between the poses are found: more than a millionth of the range, and at most the step between two poses.
			const within = (varyField as Record<string, unknown>)['within'];
			const step = Math.abs(range[1] - range[0]) / (steps - 1);
			if (within !== undefined && !(typeof within === 'number' && within > Math.abs(range[1] - range[0]) * 1e-6 && within <= step * (1 + 1e-12))) {
				throw new RequestError(`"within" in "vary" is how finely the places between the poses are found, in the parameter's own unit: more than a millionth of the range, and at most the step between two poses, here ${Number(step.toPrecision(6))}.`);
			}
			vary = { name: named[0][0], from: range[0], to: range[1], steps, within };
		}
		const near = fields['near'];
		if (near !== undefined && !(typeof near === 'number' && near > 0 && near <= 1000)) {
			throw new RequestError('"near" is a distance in millimetres, more than 0 and at most 1000: the pairs of objects that come nearer are listed.');
		}
		const faces = fields['faces'];
		if (faces !== undefined && typeof faces !== 'string') {
			throw new RequestError('"faces" is the name of the object whose faces are listed.');
		}
		let gaps: [string, string][] | undefined;
		const gapsField = fields['gaps'];
		if (gapsField !== undefined) {
			const pairs = Array.isArray(gapsField) ? gapsField : [];
			if (pairs.length === 0 || pairs.length > 50 || !pairs.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(name => typeof name === 'string' && name !== ''))) {
				throw new RequestError('"gaps" is a list of pairs to measure between, each two names: an object, or an object, a dot, and a face of it, such as [["pcb.J1", "base.usb"], ["lid", "pin"]].');
			}
			gaps = pairs as [string, string][];
		}
		const thin = fields['thin'];
		if (thin !== undefined && !(typeof thin === 'number' && thin > 0 && thin <= 100)) {
			throw new RequestError('"thin" is a thickness in millimetres, more than 0 and at most 100: the walls of each object that are thinner are listed.');
		}
		return { kind, file, near, thin, faces, set, vary, gaps };
	}
	const out = fields['out'];
	const extensions = kind === 'picture' ? ['.png'] : ['.step', '.stp', '.stl', '.usda', '.dxf'];
	if (typeof out !== 'string' || !extensions.some(extension => out.toLowerCase().endsWith(extension) && out.length > extension.length)) {
		throw new RequestError(kind === 'picture' ? '"out" names the picture to write, a file whose name ends in .png.' : '"out" names the file to write; its name ends in .step for the exact solids, in .stl for a mesh, in .usda for a scene, or in .dxf for the flat outline at a section.');
	}
	const chosen = chosenOf(fields);
	if (kind === 'export') {
		const tolerance = fields['tolerance'];
		if (tolerance !== undefined && !(typeof tolerance === 'number' && tolerance >= 0.001 && tolerance <= 1)) {
			throw new RequestError('"tolerance" is how near the triangles of an .stl lie to the body, in millimetres, from 0.001 to 1.');
		}
		if (tolerance !== undefined && /\.(step|stp|dxf)$/i.test(out)) {
			throw new RequestError('"tolerance" goes with a mesh, an .stl or a .usda; a .step holds the exact solids, and a .dxf exact lines and arcs.');
		}
		// A flat outline is that of a plane, and the other files are of the whole bodies.
		const flat = /\.dxf$/i.test(out);
		const section = fields['section'] === undefined ? undefined : sectionOf(fields['section']);
		if (flat !== (section !== undefined)) {
			throw new RequestError(flat
				? 'A .dxf file is the flat outline of the bodies where a plane cuts them: give "section" with it, as {"z": 1.5}.'
				: '"section" goes with a .dxf file, the flat outline at that plane; the other files hold the whole bodies.');
		}
		return { kind, file, out, chosen, tolerance, section, set };
	}
	const view = fields['view'] ?? 'iso';
	if (typeof view !== 'string' || !(BASEHALF_WORLD_VIEWS as readonly string[]).includes(view)) {
		throw new RequestError(`"view" is one of ${BASEHALF_WORLD_VIEWS.map(name => `"${name}"`).join(', ')}.`);
	}
	const size = fields['size'] ?? [1200, 900];
	if (!Array.isArray(size) || size.length !== 2 || !size.every(side => Number.isInteger(side) && side >= 64 && side <= 4096)) {
		throw new RequestError('"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
	}
	const section = fields['section'] === undefined ? undefined : sectionOf(fields['section']);
	if (section && Math.abs(baseHalfWorldViewAxes(view as BaseHalfWorldView).toEye[section.axis]) < 1e-9) {
		throw new RequestError(`The view "${view}" looks along the plane ${'xyz'[section.axis]} = ${section.at}, so the cut would not be seen. Take a view that looks at it${view === 'iso' ? '' : ', such as "iso"'}.`);
	}
	return { kind, file, out, view: view as BaseHalfWorldView, size: [size[0], size[1]], chosen, section, set };
}

/**
 * What is wrong with a built world besides the space objects share, in the
 * words of the view's strip: the objects that could not be built, the steps
 * that failed, and the bodies that are not one closed solid or are in pieces.
 */
function baseHalfWorldFailed(build: IBaseHalfWorldBuild): string[] {
	return build.objects.flatMap(object => [
		...(object.error ? [`${object.name}: ${object.error}`] : []),
		...object.steps.filter(step => step.state === 'failed').map(step => `${object.name}: ${step.name}: ${step.error}`),
		...(object.bounds && !object.bounds.closed ? [`${object.name}: The body is not one closed solid.`] : []),
		...(object.bounds?.closed && object.bounds.pieces > 1 ? [`${object.name}: The body is in ${object.bounds.pieces} pieces that do not touch.`] : [])
	]);
}

/** The names of the objects a request means, or the error of a name the world does not have. */
function chosenNames(build: IBaseHalfWorldBuild, chosen: IChosen): ReadonlySet<string> {
	const all = build.objects.map(object => object.name);
	for (const name of chosen.objects ?? chosen.hide ?? []) {
		if (!all.includes(name)) {
			throw new RequestError(`The world has no object named "${name}"; it has ${all.map(each => `"${each}"`).join(', ')}.`);
		}
	}
	return new Set(chosen.objects ?? all.filter(name => !chosen.hide?.includes(name)));
}

/**
 * Runs what follows `--world`. Paths are taken from `cwd`, the folder the
 * command runs in. It reads the world file and writes only the file `out`
 * names.
 */
export async function runBaseHalfWorldCommand(argument: string, cwd: string): Promise<IBaseHalfWorldCommandResult> {
	let parsed: Request | NamedRequest;
	try {
		parsed = parseRequest(argument);
	} catch (error) {
		if (error instanceof RequestError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		throw error;
	}
	// A run of a world reads the world and its boards, and builds no solid.
	if (parsed.kind === 'run') {
		return runBaseHalfWorldRunCommand(parsed.fields, cwd);
	}
	// What a fastener is and what the holes of a thread are, without a world.
	if (parsed.kind === 'fastener') {
		const read = readBaseHalfWorldFastener(parsed.name);
		return read.fastener ? { exitCode: 0, output: { ok: true, ...describeBaseHalfWorldFastener(read.fastener) } } : { exitCode: 1, output: { ok: false, error: read.problem } };
	}
	if (parsed.kind === 'hole') {
		return isBaseHalfWorldThread(parsed.name)
			? { exitCode: 0, output: { ok: true, ...describeBaseHalfWorldHoles(parsed.name) } }
			: { exitCode: 1, output: { ok: false, error: `"${parsed.name}" is no thread here: the threads are ${baseHalfWorldListed(BASEHALF_WORLD_THREADS, true)}, of the coarse pitch.` } };
	}
	const request = parsed;
	const path = (name: string) => isAbsolute(name) ? name : resolve(cwd, name);
	let text: string;
	try {
		text = await fs.readFile(path(request.file), 'utf8');
	} catch (error) {
		return { exitCode: 1, output: { ok: false, error: `The world file ${request.file} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
	}
	// The files a file shares sizes with are read before it, from the folder of the file that names them.
	const readText = async (name: string) => {
		try {
			return await fs.readFile(path(name), 'utf8');
		} catch {
			return undefined;
		}
	};
	const shared = await gatherBaseHalfWorldShared(text, request.file.replace(/\\/g, '/'), readText);
	const reading = readBaseHalfWorld(text, { set: request.set, shared });
	if (!reading.world) {
		return { exitCode: 1, output: { ok: false, errors: reading.errors } };
	}
	// The files the world uses are read as it is: from the folder of the file that names them. A number set from
	// outside for a size the world shares is that size's number in each of them.
	const gatherUsed = (world: IBaseHalfWorld, set: ReadonlyMap<string, number> | undefined) => {
		const sharedSet = baseHalfWorldSharedSet(set, world.sharedParameters);
		return gatherBaseHalfWorldFiles(world, request.file.replace(/\\/g, '/'), async usedPath => {
			const usedText = await readText(usedPath);
			return usedText === undefined ? undefined : readBaseHalfWorld(usedText, { shared: { ...await gatherBaseHalfWorldShared(usedText, usedPath, readText), set: sharedSet } });
		}, async usedPath => {
			const board = await readText(usedPath);
			if (board === undefined) {
				return undefined;
			}
			// A board is read with the library of footprints, which the board engine has. It is loaded here, for the
			// first board a world names, so that a world without a board never loads it.
			try {
				const engine = await loadBaseHalfBoardEngine();
				// A board is read with the files it shares sizes with and the footprint files its parts name.
				return readBaseHalfBoardForWorld(board, name => engine.footprint(name), { ...await gatherBaseHalfWorldShared(board, usedPath, readText, baseHalfBoardFootprintFileNames(board)), set: sharedSet });
			} catch (error) {
				if (error instanceof BaseHalfBoardEngineMissingError) {
					return { problem: `cannot be read as a board: ${error.message}` };
				}
				throw error;
			}
		});
	};
	const used = await gatherUsed(reading.world, request.set);
	const builder = new BaseHalfWorldBuilder(await loadBaseHalfWorldKernel());
	try {
		const build = builder.build(reading.world, used);
		if (request.kind === 'check') {
			if (request.faces !== undefined && !build.objects.some(object => object.name === request.faces)) {
				return { exitCode: 1, output: { ok: false, error: `The world has no object named "${request.faces}"; it has ${build.objects.map(object => `"${object.name}"`).join(', ')}.` } };
			}
			let report: ReturnType<typeof baseHalfWorldReport>;
			try {
				report = baseHalfWorldReport(build, builder, { near: request.near, thin: request.thin, faces: request.faces, gaps: request.gaps });
			} catch (error) {
				if (error instanceof BaseHalfWorldGapError) {
					return { exitCode: 1, output: { ok: false, error: error.message } };
				}
				throw error;
			}
			const vary = request.vary;
			if (!vary) {
				return { exitCode: report.ok ? 0 : 1, output: report };
			}
			if (!reading.world.parameters.has(vary.name)) {
				return { exitCode: 1, output: { ok: false, error: `The file has no parameter named "${vary.name}" to vary${reading.world.parameters.size > 0 ? `; it has ${[...reading.world.parameters.keys()].map(each => `"${each}"`).join(', ')}` : ''}.` } };
			}
			// The world at one value of the parameter: what does not change between two values is not built again. A size
			// the world shares is varied in the files it uses too, which are then read again for the value.
			const buildAt = async (value: number): Promise<{ readonly pose: IBaseHalfWorldBuild; readonly errors?: undefined } | { readonly pose?: undefined; readonly errors: readonly IBaseHalfWorldFileError[] }> => {
				const set = new Map([...(request.set ?? []), [vary.name, value]]);
				const posed = readBaseHalfWorld(text, { set, shared });
				if (!posed.world) {
					return { errors: posed.errors };
				}
				return { pose: builder.build(posed.world, posed.world.sharedParameters?.has(vary.name) ? await gatherUsed(posed.world, set) : used) };
			};
			// A gap is measured where the world has both things; one that has not is not measured there.
			const measured = (pose: IBaseHalfWorldBuild, a: string, b: string): IBaseHalfWorldMotionGap | undefined => {
				try {
					const found = builder.gap(pose, a, b);
					return { distance: found.distance, from: found.from, to: found.to };
				} catch (error) {
					if (error instanceof BaseHalfWorldGapError) {
						return undefined;
					}
					throw error;
				}
			};
			const values = Array.from({ length: vary.steps }, (_, index) => Number((vary.from + (vary.to - vary.from) * index / (vary.steps - 1)).toFixed(9)));
			const order = reading.world.objects.map(object => object.name);
			// The objects that may stand otherwise at another value (docs/specs/worlds.md, "Between the poses"): those whose own
			// fields the parameter changes, and, where it is a size the world shares, every object from a file and every board.
			const forms = new Map<string, Set<string>>();
			for (const value of values) {
				for (const object of readBaseHalfWorld(text, { set: new Map([...(request.set ?? []), [vary.name, value]]), shared }).world?.objects ?? []) {
					forms.set(object.name, (forms.get(object.name) ?? new Set()).add(JSON.stringify(object)));
				}
			}
			const sharedVaried = reading.world.sharedParameters?.has(vary.name) === true;
			const mayMove = new Set(reading.world.objects.filter(object => (forms.get(object.name)?.size ?? 2) > 1 || (sharedVaried && (object.source !== undefined || object.board !== undefined))).map(object => object.name));
			// Each pair of which one may move is measured at every pose, unless `gaps` names the two whole objects.
			const namedWhole = (a: string, b: string) => (request.gaps ?? []).some(([one, other]) => (one === a && other === b) || (one === b && other === a));
			let moving = order.flatMap((a, at) => order.slice(at + 1).filter(b => (mayMove.has(a) || mayMove.has(b)) && !namedWhole(a, b)).map(b => ({ a, b })));
			let unsearched = 0;
			const poses: object[] = [];
			// What the search between the poses starts from: each pose as it was built.
			const seen: { readonly value: number; readonly built: boolean; readonly ok: boolean; readonly wrong: IBaseHalfWorldMotionWrong; readonly gaps: readonly (IBaseHalfWorldMotionGap | undefined)[]; readonly near: readonly IBaseHalfWorldNear[]; readonly moving: readonly (IBaseHalfWorldMotionGap | undefined)[] }[] = [];
			// The body of each object at each pose: one that is the same body at every pose does not move.
			const bodies = new Map<string, Set<number | undefined>>();
			// Where each object stands at each pose that built.
			const standings: Map<string, IBaseHalfWorldMotionStanding | undefined>[] = [];
			let everywhere = report.ok;
			for (const value of values) {
				const built = await buildAt(value);
				if (!built.pose) {
					everywhere = false;
					poses.push({ [vary.name]: value, ok: false, errors: built.errors });
					seen.push({ value, built: false, ok: false, wrong: { interferences: [], failed: built.errors.map(error => `${error.path}: ${error.message}`) }, gaps: [], near: [], moving: [] });
					continue;
				}
				const pose = built.pose;
				for (const object of reading.world.objects) {
					const body = pose.objects.find(each => each.name === object.name)?.body;
					bodies.set(object.name, (bodies.get(object.name) ?? new Set()).add(body));
				}
				standings.push(new Map(pose.objects.map(object => [object.name, builder.standing(object)])));
				// The pairs that may move are measured at most BASEHALF_WORLD_MOTION_MOST_GAPS times in all: those whose boxes come
				// nearest at the first pose that built, and the others are counted as not searched.
				if (standings.length === 1 && moving.length * vary.steps > BASEHALF_WORLD_MOTION_MOST_GAPS) {
					const box = (name: string) => pose.objects.find(object => object.name === name)?.bounds;
					const apart = ({ a, b }: { readonly a: string; readonly b: string }) => {
						const one = box(a), other = box(b);
						return one && other ? Math.hypot(...[0, 1, 2].map(axis => Math.max(0, one.min[axis] - other.max[axis], other.min[axis] - one.max[axis]))) : Infinity;
					};
					const kept = Math.floor(BASEHALF_WORLD_MOTION_MOST_GAPS / vary.steps);
					const nearest = new Set([...moving].sort((one, other) => apart(one) - apart(other)).slice(0, kept));
					unsearched = moving.length - kept;
					moving = moving.filter(pair => nearest.has(pair));
				}
				const found = builder.interferences(pose);
				const interferences = baseHalfWorldNamedInterferences(pose, builder, found).map(pair => ({ a: pair.a, b: pair.b, volume: Number(pair.volume.toPrecision(4)) }));
				const failed = baseHalfWorldFailed(pose);
				const ok = pose.ok && found.length === 0;
				everywhere = everywhere && ok;
				const near = request.near !== undefined ? builder.near(pose, request.near) : [];
				const gaps = (request.gaps ?? []).map(([a, b]) => measured(pose, a, b));
				seen.push({ value, built: true, ok, wrong: { interferences: found.map(({ a, b }) => ({ a, b })), failed }, gaps, near, moving: moving.map(({ a, b }) => measured(pose, a, b)) });
				poses.push({
					[vary.name]: value, ok, interferences,
					// The middle of the world's mass moves with a part that moves.
					...baseHalfWorldMass(pose, builder),
					...(request.near !== undefined ? { near: near.map(pair => ({ a: pair.a, b: pair.b, distance: Math.round(pair.distance * 1e4) / 1e4 })) } : {}),
					// A gap that the pose has not both things for is left out of that pose.
					...(request.gaps ? { gaps: request.gaps.flatMap(([a, b], at) => gaps[at] ? [{ a, b, distance: Math.round(gaps[at].distance * 1e4) / 1e4 }] : []) } : {}),
					...(failed.length > 0 ? { failed } : {})
				});
			}
			// What lies between the poses (docs/specs/worlds.md, "Between the poses"): the pairs whose least is asked are those
			// of `gaps`, and the pairs of objects that a pose lists as near, in the order of the file, each once; every other
			// pair that moves to each other is searched for a pass alone.
			const listed = [...new Map(seen.flatMap(pose => pose.near).map(pair => [`${pair.a}\n${pair.b}`, pair])).values()]
				.sort((one, other) => order.indexOf(one.a) - order.indexOf(other.a) || order.indexOf(one.b) - order.indexOf(other.b))
				.filter(pair => !namedWhole(pair.a, pair.b));
			const objectOf = (name: string) => name.split('.')[0];
			const moves = (name: string) => (bodies.get(objectOf(name))?.size ?? 2) !== 1 || bodies.get(objectOf(name))!.has(undefined);
			const gapsAt = (index: number) => seen.map(pose => pose.gaps[index]);
			// A measured pair of which neither moves, or whose two move together, is no pair that moves.
			const movingAt = new Map<string, number>();
			moving.forEach(({ a, b }, at) => {
				if ((moves(a) || moves(b)) && !baseHalfWorldKeepPlaces(standings, a, b)) {
					movingAt.set(`${a}\n${b}`, at);
				}
			});
			const sampled = (a: string, b: string) => movingAt.get(`${a}\n${b}`);
			const pairs: IBaseHalfWorldMotionPair[] = [
				...(request.gaps ?? []).map(([a, b], index) => ({
					a, b,
					// Two faces of one object are as far apart all the way where they are so at every pose: the object only moves.
					still: (!moves(a) && !moves(b)) || (objectOf(a) === objectOf(b) && gapsAt(index).every(gap => gap !== undefined && Math.abs(gap.distance - gapsAt(index)[0]!.distance) <= 1e-6))
				})),
				...listed.map(pair => ({ a: pair.a, b: pair.b, still: sampled(pair.a, pair.b) === undefined && !moves(pair.a) && !moves(pair.b) })),
				...moving.filter(pair => sampled(pair.a, pair.b) !== undefined && !listed.some(each => each.a === pair.a && each.b === pair.b)).map(pair => ({ a: pair.a, b: pair.b, still: false, asked: false }))
			];
			const within = vary.within ?? baseHalfWorldMotionWithin(vary.from, vary.to);
			const motion = await findBaseHalfWorldMotion({
				within,
				pairs,
				poses: seen.map(pose => ({
					value: pose.value, ok: pose.ok, wrong: pose.wrong,
					// At a value where the file cannot be read, nothing is known of a pair. A pair of `gaps` was measured at the
					// pose, and so was a pair that moves. A pair of objects that a pose does not list is at least as far apart as
					// was asked, unless the two share space.
					gaps: pairs.map((pair, index) => {
						const at = sampled(pair.a, pair.b);
						if (!pose.built) {
							return undefined;
						}
						if (index < (request.gaps ?? []).length) {
							return pose.gaps[index];
						}
						if (at !== undefined) {
							return pose.moving[at];
						}
						return pose.near.find(each => each.a === pair.a && each.b === pair.b)?.distance
							?? (pose.wrong.interferences.some(each => each.a === pair.a && each.b === pair.b) ? 0 : request.near!);
					})
				}))
			}, async (value, ask) => {
				const built = await buildAt(value);
				if (!built.pose) {
					return { ...(ask.ok ? { ok: false, wrong: { interferences: [], failed: built.errors.map(error => `${error.path}: ${error.message}`) } } : {}), gaps: ask.gaps.map(() => undefined) };
				}
				const pose = built.pose;
				const interferences = ask.ok ? builder.interferences(pose) : [];
				return {
					...(ask.ok ? { ok: pose.ok && interferences.length === 0, wrong: { interferences: interferences.map(({ a, b }) => ({ a, b })), failed: baseHalfWorldFailed(pose) } } : {}),
					gaps: ask.gaps.map(({ a, b }) => measured(pose, a, b))
				};
			});
			const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
			const ok = everywhere && motion.passes === 0;
			// Where one of two objects is a board, the report names the step of its solid that meets the other (D176): for a
			// limit, at the value where what is wrong was found, and for a least, at its value by the point on the board.
			const boards = new Set([...reading.world.objects, ...build.objects].filter(object => object.board !== undefined).map(object => object.name));
			const hasBoard = (names: readonly string[]) => names.some(name => boards.has(name));
			const limits: object[] = [];
			for (const limit of motion.limits) {
				let interferences: readonly { readonly a: string; readonly b: string }[] = limit.wrong.interferences;
				if (hasBoard(interferences.flatMap(({ a, b }) => [a, b]))) {
					const built = await buildAt(limit.wrongAt);
					interferences = built.pose ? baseHalfWorldNamedPairs(built.pose, builder, interferences) : interferences;
				}
				limits.push({ [limit.ok === 'until' ? 'okUntil' : 'okFrom']: limit.value, interferences, ...(limit.wrong.failed.length > 0 ? { failed: limit.wrong.failed } : {}) });
			}
			const least: object[] = [];
			for (const each of motion.least) {
				let { a, b } = pairs[each.pair];
				if (each.gap && hasBoard([a, b])) {
					const built = await buildAt(each.value);
					if (built.pose) {
						[a, b] = [baseHalfWorldNameAt(built.pose, builder, a, each.gap.from), baseHalfWorldNameAt(built.pose, builder, b, each.gap.to)];
					}
				}
				least.push({ a, b, distance: round(each.distance), [vary.name]: each.value, ...(each.gap ? { from: each.gap.from.map(round), to: each.gap.to.map(round) } : {}) });
			}
			return {
				exitCode: ok ? 0 : 1,
				output: {
					...report, ok, poses,
					...(limits.length > 0 ? { limits } : {}),
					...(least.length > 0 ? { least } : {}),
					// How finely and in how many builds, where anything lies between the poses to be said, and where the work did
					// not search the whole way.
					...(limits.length > 0 || least.length > 0 || motion.unrefined > 0 || unsearched > 0 ? {
						refined: { within, builds: motion.builds, ...(motion.unrefined > 0 ? { unrefined: motion.unrefined } : {}), ...(unsearched > 0 ? { unsearched } : {}) }
					} : {})
				}
			};
		}
		// A world that is right says so in a word; one that is not says what `check` says.
		const interferences = builder.interferences(build);
		const ok = build.ok && interferences.length === 0;
		const said = (): object => ok ? { ok } : baseHalfWorldReport(build, builder);
		let bytes: Uint8Array;
		try {
			const meant = chosenNames(build, request.chosen);
			const objects = build.objects.filter(object => meant.has(object.name) && object.body !== undefined);
			if (objects.length === 0) {
				return { exitCode: 1, output: { ...said(), written: null, error: 'No body was built, so nothing was written.' } };
			}
			if (request.kind === 'picture') {
				const bodies: IBaseHalfWorldPictureBody[] = [];
				const section = request.section;
				// Of each body, the part on the viewer's side of the plane is taken away.
				const side = section && baseHalfWorldViewAxes(request.view).toEye[section.axis] > 0 ? 1 : -1;
				for (const object of objects) {
					const color = baseHalfWorldColor(object.color);
					if (!section) {
						bodies.push(...baseHalfWorldPictureBodies(builder.mesh(object)!, color, object.faceColors, baseHalfWorldColor));
						continue;
					}
					const open = builder.sectionMesh(object, section.axis, section.at, side);
					if (open) {
						const cut = new Set(open.cut);
						bodies.push({ mesh: baseHalfWorldMeshPart(open.mesh, triangle => !cut.has(triangle), true), color });
						if (cut.size > 0) {
							bodies.push({ mesh: baseHalfWorldMeshPart(open.mesh, triangle => cut.has(triangle), false), color: [color[0] * SECTION_TONE, color[1] * SECTION_TONE, color[2] * SECTION_TONE] });
						}
					}
				}
				if (bodies.length === 0) {
					return { exitCode: 1, output: { ...said(), written: null, error: 'The section takes every body away, so nothing was written.' } };
				}
				// The space two of the drawn objects share is drawn over the picture, through what hides it.
				const marks = interferences.filter(pair => meant.has(pair.a) && meant.has(pair.b)).flatMap(pair => {
					const mesh = builder.sharedMesh(build, pair);
					return mesh ? [{ mesh, color: BASEHALF_WORLD_PICTURE_SHARED }] : [];
				});
				const picture = drawBaseHalfWorldPicture(bodies, { width: request.size[0], height: request.size[1], view: request.view, background: BASEHALF_WORLD_PICTURE_BACKGROUND, edgeColor: BASEHALF_WORLD_PICTURE_EDGE, marks, legend: true });
				bytes = encodeBaseHalfWorldPng(picture, raw => deflateSync(raw));
			} else if (request.section) {
				// The flat outline of each body in the plane: the plane's two directions are the file's.
				const { axis, at } = request.section;
				const flat = (point: readonly number[]): [number, number] => axis === 2 ? [point[0], point[1]] : axis === 1 ? [point[0], point[2]] : [point[1], point[2]];
				const outlines: IBaseHalfWorldFlatOutline[] = [];
				for (const object of objects) {
					const edges = builder.outline(object, axis, at);
					if (!edges || edges.length === 0) {
						continue;
					}
					const pieces: BaseHalfWorldFlatPiece[] = [];
					for (const edge of edges) {
						if (edge.straight) {
							pieces.push({ is: 'line', from: flat(edge.from), to: flat(edge.to) });
							continue;
						}
						const arc = edge.circular ? baseHalfWorldFlatArc(flat(edge.from), flat(edge.middle), flat(edge.to)) : undefined;
						if (!arc) {
							throw new RequestError(`The outline of "${object.name}" at ${'xyz'[axis]} = ${at} has a curve that is no part of a circle${edge.face ? `, where the plane cuts the face "${edge.face}"` : ''}: a plane that cuts a round face at a slant leaves no arc, and a .dxf of it is not written. Cut it square to the face's axis.`);
						}
						pieces.push(arc);
					}
					outlines.push({ name: object.name, pieces: joinBaseHalfWorldFlatCircles(pieces) });
				}
				if (outlines.length === 0) {
					return { exitCode: 1, output: { ...said(), written: null, error: `The plane ${'xyz'[axis]} = ${at} meets no body, so nothing was written.` } };
				}
				bytes = Buffer.from(encodeBaseHalfWorldDxf(outlines), 'utf8');
			} else if (request.out.toLowerCase().endsWith('.stl')) {
				bytes = encodeBaseHalfWorldStl(objects.map(object => builder.mesh(object, request.tolerance)!));
			} else if (request.out.toLowerCase().endsWith('.usda')) {
				// The scene is named after the world file, as the part of a STEP file is.
				const name = request.file.replace(/\\/g, '/').split('/').pop()!;
				const scene = objects.map(object => ({ name: object.name, color: baseHalfWorldColor(object.color), mesh: builder.mesh(object, request.tolerance)! }));
				bytes = Buffer.from(encodeBaseHalfWorldUsd(scene, name.slice(0, name.length - BASEHALF_WORLD_FILE_SUFFIX.length)), 'utf8');
			} else {
				// The part is named after the world file, without the end of its name.
				const name = request.file.replace(/\\/g, '/').split('/').pop()!;
				bytes = Buffer.from(builder.step(build, name.slice(0, name.length - BASEHALF_WORLD_FILE_SUFFIX.length), meant) ?? '', 'utf8');
			}
		} catch (error) {
			if (error instanceof RequestError) {
				return { exitCode: 1, output: { ok: false, error: error.message } };
			}
			if (error instanceof BaseHalfWorldKernelError) {
				return { exitCode: 1, output: { ...said(), written: null, error: `The engine could not ${request.kind === 'picture' ? 'cut the world open' : 'write the bodies'}: ${error.message}.` } };
			}
			throw error;
		}
		try {
			await fs.writeFile(path(request.out), bytes);
		} catch (error) {
			return { exitCode: 1, output: { ...said(), written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		return { exitCode: ok ? 0 : 1, output: { ...said(), written: request.out } };
	} finally {
		builder.dispose();
	}
}
