/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldMode, BaseHalfWorldVec3, IBaseHalfWorldPlane } from './basehalfWorldFormat.js';
import { BaseHalfWorldBody, BaseHalfWorldKernelError, BaseHalfWorldOutlinePiece, IBaseHalfWorldBounds, IBaseHalfWorldDistance, IBaseHalfWorldGap, IBaseHalfWorldKernel, IBaseHalfWorldKernelEdge, IBaseHalfWorldKernelFace, IBaseHalfWorldKernelSurface, IBaseHalfWorldMeasure } from './basehalfWorldKernel.js';
import { IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * The engine's WebAssembly module as the kernel the engine calls. The
 * operations are those of `build/basehalf/world-kernel/basehalfWorldKernel.h`,
 * which says what each takes and answers. The module is one file with no
 * loader of its own: this code is its loader, in a window and outside one.
 */

/** The version of the module's operations that this code calls. */
export const BASEHALF_WORLD_KERNEL_VERSION = 6;

/** The operations the module exports, by the names of the header without `bh_`'s underscore before them. */
interface IKernelExports {
	readonly memory: WebAssembly.Memory;
	_initialize?(): void;
	malloc(bytes: number): number;
	free(pointer: number): void;
	bh_version(): number;
	bh_box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number;
	bh_cylinder(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, radius: number): number;
	bh_cone(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, radiusFrom: number, radiusTo: number): number;
	bh_sphere(cx: number, cy: number, cz: number, radius: number): number;
	bh_torus(cx: number, cy: number, cz: number, ax: number, ay: number, az: number, radius: number, tube: number): number;
	bh_extrude(plane: number, outline: number, count: number, from: number, to: number): number;
	bh_revolve(plane: number, outline: number, count: number, axis: number, angle: number): number;
	bh_placed(body: number, rx: number, ry: number, rz: number, mx: number, my: number, mz: number): number;
	bh_mirrored(body: number, px: number, py: number, pz: number, nx: number, ny: number, nz: number): number;
	bh_combine(body: number, tool: number, mode: number): number;
	bh_fillet(body: number, edges: number, count: number, radius: number): number;
	bh_chamfer(body: number, edges: number, count: number, distance: number): number;
	bh_shell(body: number, faces: number, count: number, wall: number): number;
	bh_faces(body: number): number;
	bh_surfaces(body: number): number;
	bh_edges(body: number): number;
	bh_face_at(body: number, x: number, y: number, z: number): number;
	bh_edge_near(body: number, x: number, y: number, z: number): number;
	bh_bounds(body: number): number;
	bh_measure(body: number, accuracy: number): number;
	bh_shared(body: number, other: number, accuracy: number): number;
	bh_distance(body: number, other: number): number;
	bh_gap(body: number, faces: number, count: number, other: number, otherFaces: number, otherCount: number): number;
	bh_step(bodies: number, count: number, title: number, names: number, colours: number): number;
	bh_text(): number;
	bh_mesh(body: number, tolerance: number): number;
	bh_buffer(which: number): number;
	bh_buffer_count(which: number): number;
	bh_release(body: number): void;
	bh_bodies(): number;
	bh_doubles(): number;
	bh_error(): number;
}

/**
 * Makes the kernel from the bytes of the engine's module. The module asks
 * its host for a clock and for a place to write, as a program does; it gets
 * the clock, and what it writes is dropped.
 */
export async function instantiateBaseHalfWorldKernel(bytes: BufferSource): Promise<BaseHalfWorldKernelModule> {
	const module = await WebAssembly.compile(bytes);
	const host: { memory?: WebAssembly.Memory } = {};
	const view = () => new DataView(host.memory!.buffer);
	const known: Record<string, (...values: number[]) => number | void> = {
		// The time in nanoseconds, written where the module asks for it.
		clock_time_get: (_clock, _precision, pointer) => {
			view().setBigUint64(pointer, BigInt(Math.round(performance.now() * 1e6)), true);
			return 0;
		},
		// What the module writes is counted as written and dropped.
		fd_write: (_file, vectors, count, written) => {
			let total = 0;
			for (let i = 0; i < count; i++) {
				total += view().getUint32(vectors + i * 8 + 4, true);
			}
			view().setUint32(written, total, true);
			return 0;
		},
		environ_sizes_get: (count, size) => {
			view().setUint32(count, 0, true);
			view().setUint32(size, 0, true);
			return 0;
		},
		environ_get: () => 0,
		proc_exit: code => {
			throw new Error(`The engine's module ended with ${code}.`);
		},
		emscripten_notify_memory_growth: () => { }
	};
	const imports: Record<string, Record<string, unknown>> = {};
	for (const wanted of WebAssembly.Module.imports(module)) {
		if (wanted.kind !== 'function') {
			throw new Error(`The engine's module asks for ${wanted.module}.${wanted.name}, which is no function.`);
		}
		// Anything else the module may ask of a system is answered with "not here" (52, ENOSYS).
		(imports[wanted.module] ??= {})[wanted.name] = known[wanted.name] ?? (() => 52);
	}
	const instance = await WebAssembly.instantiate(module, imports as WebAssembly.Imports);
	const exports = instance.exports as unknown as IKernelExports;
	host.memory = exports.memory;
	exports._initialize?.();
	return new BaseHalfWorldKernelModule(exports);
}

export class BaseHalfWorldKernelModule implements IBaseHalfWorldKernel {

	private readonly text = new TextDecoder();
	private readonly encoder = new TextEncoder();

	constructor(private readonly module: IKernelExports) {
		const version = module.bh_version();
		if (version !== BASEHALF_WORLD_KERNEL_VERSION) {
			throw new Error(`The engine's module has version ${version} of its operations; this BaseHalf calls version ${BASEHALF_WORLD_KERNEL_VERSION}.`);
		}
	}

	/** How many bodies the module holds, for a test that every body was released. */
	get bodies(): number {
		return this.module.bh_bodies();
	}

	// --- passing lists

	private fail(): never {
		const bytes = new Uint8Array(this.module.memory.buffer);
		const start = this.module.bh_error();
		let end = start;
		while (start > 0 && bytes[end] !== 0) {
			end++;
		}
		throw new BaseHalfWorldKernelError(this.text.decode(bytes.subarray(start, end)) || 'no reason was given');
	}

	private body(handle: number): BaseHalfWorldBody {
		return handle > 0 ? handle : this.fail();
	}

	private withDoubles<T>(values: readonly number[], use: (pointer: number) => T): T {
		const pointer = this.module.malloc(Math.max(1, values.length) * 8);
		try {
			new Float64Array(this.module.memory.buffer, pointer, values.length).set(values);
			return use(pointer);
		} finally {
			this.module.free(pointer);
		}
	}

	private withInts<T>(values: readonly number[], use: (pointer: number) => T): T {
		const pointer = this.module.malloc(Math.max(1, values.length) * 4);
		try {
			new Int32Array(this.module.memory.buffer, pointer, values.length).set(values);
			return use(pointer);
		} finally {
			this.module.free(pointer);
		}
	}

	/** Text as the module reads it: its bytes in UTF-8 with a 0 after them. */
	private withText<T>(text: string, use: (pointer: number) => T): T {
		const bytes = this.encoder.encode(text);
		const pointer = this.module.malloc(bytes.length + 1);
		try {
			const memory = new Uint8Array(this.module.memory.buffer, pointer, bytes.length + 1);
			memory.set(bytes);
			memory[bytes.length] = 0;
			return use(pointer);
		} finally {
			this.module.free(pointer);
		}
	}

	private doubles(count: number): Float64Array {
		return new Float64Array(this.module.memory.buffer, this.module.bh_doubles(), count).slice();
	}

	private static plane(plane: IBaseHalfWorldPlane): number[] {
		return [...plane.origin, ...plane.u, ...plane.v, ...plane.normal];
	}

	private static outline(outline: readonly BaseHalfWorldOutlinePiece[]): number[] {
		return outline.flatMap(piece => piece.kind === 'line'
			? [0, piece.from[0], piece.from[1], piece.to[0], piece.to[1], 0]
			: [1, piece.center[0], piece.center[1], piece.radius, piece.start, piece.sweep]);
	}

	// --- solids

	box(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3): BaseHalfWorldBody {
		return this.body(this.module.bh_box(from[0], from[1], from[2], to[0], to[1], to[2]));
	}

	cylinder(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3, radius: number): BaseHalfWorldBody {
		return this.body(this.module.bh_cylinder(from[0], from[1], from[2], to[0], to[1], to[2], radius));
	}

	cone(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3, radiusFrom: number, radiusTo: number): BaseHalfWorldBody {
		return this.body(this.module.bh_cone(from[0], from[1], from[2], to[0], to[1], to[2], radiusFrom, radiusTo));
	}

	sphere(center: BaseHalfWorldVec3, radius: number): BaseHalfWorldBody {
		return this.body(this.module.bh_sphere(center[0], center[1], center[2], radius));
	}

	torus(center: BaseHalfWorldVec3, axis: BaseHalfWorldVec3, radius: number, tube: number): BaseHalfWorldBody {
		return this.body(this.module.bh_torus(center[0], center[1], center[2], axis[0], axis[1], axis[2], radius, tube));
	}

	extrude(plane: IBaseHalfWorldPlane, outline: readonly BaseHalfWorldOutlinePiece[], from: number, to: number): BaseHalfWorldBody {
		return this.withDoubles(BaseHalfWorldKernelModule.plane(plane), planePointer =>
			this.withDoubles(BaseHalfWorldKernelModule.outline(outline), outlinePointer =>
				this.body(this.module.bh_extrude(planePointer, outlinePointer, outline.length, from, to))));
	}

	revolve(plane: IBaseHalfWorldPlane, outline: readonly BaseHalfWorldOutlinePiece[], axis: 'u' | 'v', angle: number): BaseHalfWorldBody {
		return this.withDoubles(BaseHalfWorldKernelModule.plane(plane), planePointer =>
			this.withDoubles(BaseHalfWorldKernelModule.outline(outline), outlinePointer =>
				this.body(this.module.bh_revolve(planePointer, outlinePointer, outline.length, axis === 'u' ? 0 : 1, angle))));
	}

	// --- bodies from bodies

	placed(body: BaseHalfWorldBody, rotate: BaseHalfWorldVec3, move: BaseHalfWorldVec3): BaseHalfWorldBody {
		return this.body(this.module.bh_placed(body, rotate[0], rotate[1], rotate[2], move[0], move[1], move[2]));
	}

	mirrored(body: BaseHalfWorldBody, at: BaseHalfWorldVec3, normal: BaseHalfWorldVec3): BaseHalfWorldBody {
		return this.body(this.module.bh_mirrored(body, at[0], at[1], at[2], normal[0], normal[1], normal[2]));
	}

	combine(body: BaseHalfWorldBody, tool: BaseHalfWorldBody, mode: BaseHalfWorldMode): BaseHalfWorldBody {
		return this.body(this.module.bh_combine(body, tool, mode === 'add' ? 0 : mode === 'cut' ? 1 : 2));
	}

	fillet(body: BaseHalfWorldBody, edges: readonly number[], radius: number): BaseHalfWorldBody {
		return this.withInts(edges, pointer => this.body(this.module.bh_fillet(body, pointer, edges.length, radius)));
	}

	chamfer(body: BaseHalfWorldBody, edges: readonly number[], distance: number): BaseHalfWorldBody {
		return this.withInts(edges, pointer => this.body(this.module.bh_chamfer(body, pointer, edges.length, distance)));
	}

	shell(body: BaseHalfWorldBody, open: readonly number[], wall: number): BaseHalfWorldBody {
		return this.withInts(open, pointer => this.body(this.module.bh_shell(body, pointer, open.length, wall)));
	}

	// --- what a body is

	faces(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelFace[] {
		const count = this.module.bh_faces(body);
		if (count < 0) {
			this.fail();
		}
		const values = this.doubles(count * 7);
		const kinds = ['other', 'plane', 'cylinder', 'cone', 'sphere', 'torus'] as const;
		const faces: IBaseHalfWorldKernelFace[] = [];
		for (let i = 0; i < count; i++) {
			const at = i * 7;
			faces.push({ point: [values[at], values[at + 1], values[at + 2]], normal: [values[at + 3], values[at + 4], values[at + 5]], kind: kinds[values[at + 6]] ?? 'other' });
		}
		return faces;
	}

	surfaces(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelSurface[] {
		const count = this.module.bh_surfaces(body);
		if (count < 0) {
			this.fail();
		}
		const values = this.doubles(count * 9);
		const kinds = ['other', 'plane', 'cylinder', 'cone', 'sphere', 'torus'] as const;
		const surfaces: IBaseHalfWorldKernelSurface[] = [];
		for (let i = 0; i < count; i++) {
			const at = i * 9;
			surfaces.push({ kind: kinds[values[at]] ?? 'other', at: [values[at + 1], values[at + 2], values[at + 3]], axis: [values[at + 4], values[at + 5], values[at + 6]], radius: values[at + 7], other: values[at + 8] });
		}
		return surfaces;
	}

	edges(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelEdge[] {
		const count = this.module.bh_edges(body);
		if (count < 0) {
			this.fail();
		}
		const values = this.doubles(count * 12);
		const edges: IBaseHalfWorldKernelEdge[] = [];
		for (let i = 0; i < count; i++) {
			const at = i * 12;
			edges.push({
				faces: [values[at], values[at + 1]],
				from: [values[at + 2], values[at + 3], values[at + 4]],
				to: [values[at + 5], values[at + 6], values[at + 7]],
				middle: [values[at + 8], values[at + 9], values[at + 10]],
				straight: values[at + 11] === 1
			});
		}
		return edges;
	}

	faceAt(body: BaseHalfWorldBody, point: BaseHalfWorldVec3): number {
		const at = this.module.bh_face_at(body, point[0], point[1], point[2]);
		return at < -1 ? this.fail() : at;
	}

	edgeNear(body: BaseHalfWorldBody, point: BaseHalfWorldVec3): number {
		const at = this.module.bh_edge_near(body, point[0], point[1], point[2]);
		return at < 0 ? this.fail() : at;
	}

	bounds(body: BaseHalfWorldBody): IBaseHalfWorldBounds {
		if (this.module.bh_bounds(body) < 0) {
			this.fail();
		}
		const values = this.doubles(8);
		return { min: [values[0], values[1], values[2]], max: [values[3], values[4], values[5]], closed: values[6] === 1, pieces: values[7] };
	}

	measure(body: BaseHalfWorldBody, accuracy: number): IBaseHalfWorldMeasure {
		if (this.module.bh_measure(body, accuracy) < 0) {
			this.fail();
		}
		const values = this.doubles(5);
		return { volume: values[0], area: values[1], centre: [values[2], values[3], values[4]] };
	}

	shared(body: BaseHalfWorldBody, other: BaseHalfWorldBody, accuracy: number): number {
		if (this.module.bh_shared(body, other, accuracy) < 0) {
			this.fail();
		}
		return this.doubles(1)[0];
	}

	gap(body: BaseHalfWorldBody, faces: readonly number[], other: BaseHalfWorldBody, otherFaces: readonly number[]): IBaseHalfWorldGap {
		const status = this.withInts(faces, first => this.withInts(otherFaces, second => this.module.bh_gap(body, first, faces.length, other, second, otherFaces.length)));
		if (status < 0) {
			this.fail();
		}
		const values = this.doubles(7);
		return { distance: values[0], from: [values[1], values[2], values[3]], to: [values[4], values[5], values[6]] };
	}

	distance(body: BaseHalfWorldBody, other: BaseHalfWorldBody): IBaseHalfWorldDistance {
		if (this.module.bh_distance(body, other) < 0) {
			this.fail();
		}
		const values = this.doubles(2);
		const lies = ['apart', 'touching', 'sharing', 'inside', 'inside'] as const;
		return { distance: values[0], lies: lies[values[1]] ?? 'apart' };
	}

	step(bodies: readonly { readonly body: BaseHalfWorldBody; readonly name: string; readonly color: string | undefined }[], title: string): string {
		// A name is one line of the list of names, so it holds no break of a line.
		const oneLine = (text: string) => text.replace(/[\r\n]+/g, ' ');
		return this.withText(oneLine(title), titlePointer =>
			this.withText(bodies.map(each => oneLine(each.name)).join('\n'), namesPointer =>
				this.withText(bodies.map(each => each.color ?? '').join('\n'), coloursPointer =>
					this.withInts(bodies.map(each => each.body), bodiesPointer => {
						const length = this.module.bh_step(bodiesPointer, bodies.length, titlePointer, namesPointer, coloursPointer);
						if (length < 0) {
							this.fail();
						}
						const start = this.module.bh_text();
						return this.text.decode(new Uint8Array(this.module.memory.buffer).subarray(start, start + length));
					}))));
	}

	mesh(body: BaseHalfWorldBody, tolerance: number): IBaseHalfWorldMesh {
		if (this.module.bh_mesh(body, tolerance) < 0) {
			this.fail();
		}
		const floats = (which: number) => new Float32Array(this.module.memory.buffer, this.module.bh_buffer(which), this.module.bh_buffer_count(which)).slice();
		const wholes = (which: number) => new Uint32Array(this.module.memory.buffer, this.module.bh_buffer(which), this.module.bh_buffer_count(which)).slice();
		return { positions: floats(0), normals: floats(1), triangles: wholes(2), triangleFaces: wholes(3), edges: floats(4) };
	}

	release(body: BaseHalfWorldBody): void {
		this.module.bh_release(body);
	}
}
