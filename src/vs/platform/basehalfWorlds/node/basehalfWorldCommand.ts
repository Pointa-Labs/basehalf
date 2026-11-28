/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { isAbsolute, resolve } from '../../../base/common/path.js';
import { BaseHalfWorldBuilder, baseHalfWorldReport } from '../common/basehalfWorldBuilder.js';
import { gatherBaseHalfWorldFiles } from '../common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_FILE_SUFFIX, isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_BACKGROUND, BASEHALF_WORLD_PICTURE_EDGE, baseHalfWorldColor, encodeBaseHalfWorldStl } from '../common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_VIEWS, BaseHalfWorldView, drawBaseHalfWorldPicture } from '../common/basehalfWorldPicture.js';
import { encodeBaseHalfWorldPng } from '../common/basehalfWorldPng.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { loadBaseHalfWorldKernel } from './basehalfWorldKernelLoader.js';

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

type Request =
	| { readonly kind: 'check'; readonly file: string }
	| { readonly kind: 'picture'; readonly file: string; readonly out: string; readonly view: BaseHalfWorldView; readonly size: readonly [number, number] }
	| { readonly kind: 'export'; readonly file: string; readonly out: string };

class RequestError extends Error { }

const USAGE = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, or {"export": "<file>", "out": "<file>.step"}.';

function parseRequest(argument: string): Request {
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
	const kinds = (['check', 'picture', 'export'] as const).filter(kind => Object.hasOwn(fields, kind));
	if (kinds.length !== 1) {
		throw new RequestError(USAGE);
	}
	const kind = kinds[0];
	const allowed: Record<typeof kind, readonly string[]> = { check: ['check'], picture: ['picture', 'out', 'view', 'size'], export: ['export', 'out'] };
	const unknown = Object.keys(fields).find(key => !allowed[kind].includes(key));
	if (unknown !== undefined) {
		throw new RequestError(`"${unknown}" does not go with "${kind}". Its fields are ${allowed[kind].map(key => `"${key}"`).join(', ')}.`);
	}
	const file = fields[kind];
	if (typeof file !== 'string' || !isBaseHalfWorldFileName(file)) {
		throw new RequestError(`"${kind}" names a world file, whose name ends in .world.json.`);
	}
	if (kind === 'check') {
		return { kind, file };
	}
	const out = fields['out'];
	const extensions = kind === 'picture' ? ['.png'] : ['.step', '.stp', '.stl'];
	if (typeof out !== 'string' || !extensions.some(extension => out.toLowerCase().endsWith(extension) && out.length > extension.length)) {
		throw new RequestError(kind === 'picture' ? '"out" names the picture to write, a file whose name ends in .png.' : '"out" names the file to write; its name ends in .step for the exact solids, or in .stl for a mesh.');
	}
	if (kind === 'export') {
		return { kind, file, out };
	}
	const view = fields['view'] ?? 'iso';
	if (typeof view !== 'string' || !(BASEHALF_WORLD_VIEWS as readonly string[]).includes(view)) {
		throw new RequestError(`"view" is one of ${BASEHALF_WORLD_VIEWS.map(name => `"${name}"`).join(', ')}.`);
	}
	const size = fields['size'] ?? [1200, 900];
	if (!Array.isArray(size) || size.length !== 2 || !size.every(side => Number.isInteger(side) && side >= 64 && side <= 4096)) {
		throw new RequestError('"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
	}
	return { kind, file, out, view: view as BaseHalfWorldView, size: [size[0], size[1]] };
}

/**
 * Runs what follows `--world`. Paths are taken from `cwd`, the folder the
 * command runs in. It reads the world file and writes only the file `out`
 * names.
 */
export async function runBaseHalfWorldCommand(argument: string, cwd: string): Promise<IBaseHalfWorldCommandResult> {
	let request: Request;
	try {
		request = parseRequest(argument);
	} catch (error) {
		if (error instanceof RequestError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		throw error;
	}
	const path = (name: string) => isAbsolute(name) ? name : resolve(cwd, name);
	let text: string;
	try {
		text = await fs.readFile(path(request.file), 'utf8');
	} catch (error) {
		return { exitCode: 1, output: { ok: false, error: `The world file ${request.file} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
	}
	const reading = readBaseHalfWorld(text);
	if (!reading.world) {
		return { exitCode: 1, output: { ok: false, errors: reading.errors } };
	}
	// The files the world uses are read as it is: from the folder of the file that names them.
	const used = await gatherBaseHalfWorldFiles(reading.world, request.file.replace(/\\/g, '/'), async usedPath => {
		try {
			return readBaseHalfWorld(await fs.readFile(path(usedPath), 'utf8'));
		} catch {
			return undefined;
		}
	});
	const builder = new BaseHalfWorldBuilder(await loadBaseHalfWorldKernel());
	try {
		const build = builder.build(reading.world, used);
		const report = baseHalfWorldReport(build, builder);
		if (request.kind === 'check') {
			return { exitCode: report.ok ? 0 : 1, output: report };
		}
		const bodies = build.objects.flatMap(object => {
			const mesh = builder.mesh(object);
			return mesh ? [{ mesh, color: baseHalfWorldColor(object.color) }] : [];
		});
		if (bodies.length === 0) {
			return { exitCode: 1, output: { ...report, written: null, error: 'No body was built, so nothing was written.' } };
		}
		let bytes: Uint8Array;
		if (request.kind === 'picture') {
			const picture = drawBaseHalfWorldPicture(bodies, { width: request.size[0], height: request.size[1], view: request.view, background: BASEHALF_WORLD_PICTURE_BACKGROUND, edgeColor: BASEHALF_WORLD_PICTURE_EDGE });
			bytes = encodeBaseHalfWorldPng(picture, raw => deflateSync(raw));
		} else if (request.out.toLowerCase().endsWith('.stl')) {
			bytes = encodeBaseHalfWorldStl(bodies.map(body => body.mesh));
		} else {
			// The part is named after the world file, without the end of its name.
			const name = request.file.replace(/\\/g, '/').split('/').pop()!;
			bytes = Buffer.from(builder.step(build, name.slice(0, name.length - BASEHALF_WORLD_FILE_SUFFIX.length)) ?? '', 'utf8');
		}
		try {
			await fs.writeFile(path(request.out), bytes);
		} catch (error) {
			return { exitCode: 1, output: { ...report, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		return { exitCode: report.ok ? 0 : 1, output: { ...report, written: request.out } };
	} finally {
		builder.dispose();
	}
}
