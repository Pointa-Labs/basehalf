/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { dirname, isAbsolute, resolve } from '../../../base/common/path.js';
import { baseHalfBoardFootprintFileNames } from '../../basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { readBaseHalfBoardForWorld } from '../../basehalfBoards/common/basehalfBoardSolid.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { BaseHalfWorldBuilder, BaseHalfWorldGapError, IBaseHalfWorldBuild } from '../common/basehalfWorldBuilder.js';
import { BASEHALF_WORLD_THREADS, baseHalfWorldListed, describeBaseHalfWorldFastener, describeBaseHalfWorldHoles, isBaseHalfWorldThread, readBaseHalfWorldFastener } from '../common/basehalfWorldFasteners.js';
import { gatherBaseHalfWorldFiles } from '../common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_FILE_SUFFIX, IBaseHalfWorld, isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { BaseHalfWorldKernelError } from '../common/basehalfWorldKernel.js';
import { baseHalfWorldReport } from '../common/basehalfWorldReport.js';
import { BASEHALF_WORLD_PICTURE_BACKGROUND, BASEHALF_WORLD_PICTURE_EDGE, BASEHALF_WORLD_PICTURE_SHARED, baseHalfWorldColor, encodeBaseHalfWorldStl } from '../common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_VIEWS, BaseHalfWorldView, baseHalfWorldViewAxes, baseHalfWorldMeshPart, baseHalfWorldPictureBodies, drawBaseHalfWorldPicture, IBaseHalfWorldPictureBody } from '../common/basehalfWorldPicture.js';
import { encodeBaseHalfWorldPng } from '../common/basehalfWorldPng.js';
import { encodeBaseHalfWorldUsd } from '../common/basehalfWorldUsd.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { loadBaseHalfWorldKernel } from './basehalfWorldKernelLoader.js';
import { BASEHALF_WORLD_RUN_FIELDS, runBaseHalfWorldRunCommand } from './basehalfWorldRunCommand.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
import { BaseHalfWorldFlatPiece, IBaseHalfWorldFlatOutline, baseHalfWorldFlatArc, encodeBaseHalfWorldDxf, joinBaseHalfWorldFlatCircles } from '../common/basehalfWorldDxf.js';
import { varyBaseHalfWorld } from '../common/basehalfWorldVary.js';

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

/**
 * A parameter built at several values from one to another, the ends with
 * them. A `vary` that names a parameter alone takes the range the file gives
 * it (D181): its ends are known once the file is read.
 */
interface IVary {
	readonly name: string;
	readonly from: number | undefined;
	readonly to: number | undefined;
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
		if (typeof varyField === 'string') {
			// The name of a parameter alone: its range in the file, with 11 poses (docs/specs/worlds.md, "Parts that move").
			vary = { name: varyField, from: undefined, to: undefined, steps: 11, within: undefined };
		} else if (varyField !== undefined) {
			const what = '"vary" builds the world at several values of one parameter, from one to another: {"open": [0, 110], "steps": 12}; "steps" is from 2 to 200, and 11 when it is left out. "vary": "open", the name alone, takes the range the file gives the parameter.';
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
			// A parameter named alone is varied over the range its own file gives it: that of the file that is checked.
			const range = vary.from !== undefined && vary.to !== undefined ? [vary.from, vary.to] as const : reading.world.ranges?.get(vary.name);
			if (!range) {
				return { exitCode: 1, output: { ok: false, error: `"${vary.name}" has no range in ${request.file.replace(/\\/g, '/').split('/').pop()}, so "vary" does not know how far to move it: give it one in the file, as "${vary.name}": { "value": ${reading.world.parameters.get(vary.name)}, "range": [lowest, highest] }, or give the two values, as "vary": { "${vary.name}": [from, to] }.` } };
			}
			const varied = await varyBaseHalfWorld({
				vary: { name: vary.name, from: range[0], to: range[1], steps: vary.steps, within: vary.within },
				world: reading.world,
				build,
				ok: report.ok,
				builder,
				read: value => readBaseHalfWorld(text, { set: new Map([...(request.set ?? []), [vary.name, value]]), shared }),
				usedAt: (posed, value) => posed.sharedParameters?.has(vary.name) ? gatherUsed(posed, new Map([...(request.set ?? []), [vary.name, value]])) : Promise.resolve(used),
				gaps: request.gaps,
				near: request.near,
				report: true
			});
			const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
			const limits = varied.limits.map(limit => ({ [limit.ok === 'until' ? 'okUntil' : 'okFrom']: limit.value, interferences: limit.interferences, ...(limit.failed.length > 0 ? { failed: limit.failed } : {}) }));
			const least = varied.least.map(each => ({ a: each.a, b: each.b, distance: round(each.distance), [vary.name]: each.value, ...(each.from && each.to ? { from: each.from.map(round), to: each.to.map(round) } : {}) }));
			return {
				exitCode: varied.ok ? 0 : 1,
				output: {
					...report, ok: varied.ok, poses: varied.poses.map(pose => pose.report!),
					...(limits.length > 0 ? { limits } : {}),
					...(least.length > 0 ? { least } : {}),
					// How finely and in how many builds, where anything lies between the poses to be said, and where the work did
					// not search the whole way.
					...(limits.length > 0 || least.length > 0 || varied.unrefined > 0 || varied.unsearched > 0 ? {
						refined: { within: varied.within, builds: varied.builds, ...(varied.unrefined > 0 ? { unrefined: varied.unrefined } : {}), ...(varied.unsearched > 0 ? { unsearched: varied.unsearched } : {}) }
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
				return { exitCode: 1, output: { ...said(), ok: false, written: null, error: 'No body was built, so nothing was written.' } };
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
					return { exitCode: 1, output: { ...said(), ok: false, written: null, error: 'The section takes every body away, so nothing was written.' } };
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
					return { exitCode: 1, output: { ...said(), ok: false, written: null, error: `The plane ${'xyz'[axis]} = ${at} meets no body, so nothing was written.` } };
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
				return { exitCode: 1, output: { ...said(), ok: false, written: null, error: `The engine could not ${request.kind === 'picture' ? 'cut the world open' : 'write the bodies'}: ${error.message}.` } };
			}
			throw error;
		}
		try {
			// The folder of the file is made where it is not there, as the board's picture and export make theirs (D190).
			await fs.mkdir(dirname(path(request.out)), { recursive: true });
			await fs.writeFile(path(request.out), bytes);
		} catch (error) {
			return { exitCode: 1, output: { ...said(), ok: false, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		return { exitCode: ok ? 0 : 1, output: { ...said(), written: request.out } };
	} finally {
		builder.dispose();
	}
}
