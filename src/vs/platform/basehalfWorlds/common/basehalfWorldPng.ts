/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Writes a picture as a PNG file. The one who calls gives the packing
 * (zlib's deflate), which a command line and a window each have of their own;
 * without one the picture is written unpacked, which every reader of PNG
 * takes. This module imports nothing.
 */

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array, start: number, end: number): number {
	let c = 0xffffffff;
	for (let i = start; i < end; i++) {
		c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	}
	return (c ^ 0xffffffff) >>> 0;
}

/** A zlib stream that holds the bytes as they are. */
function stored(bytes: Uint8Array): Uint8Array {
	const BLOCK = 65535;
	const blocks = Math.max(1, Math.ceil(bytes.length / BLOCK));
	const out = new Uint8Array(2 + bytes.length + blocks * 5 + 4);
	let at = 0;
	out[at++] = 0x78;
	out[at++] = 0x01;
	for (let block = 0; block < blocks; block++) {
		const from = block * BLOCK;
		const size = Math.min(BLOCK, bytes.length - from);
		out[at++] = block === blocks - 1 ? 1 : 0;
		out[at++] = size & 0xff;
		out[at++] = size >>> 8;
		out[at++] = ~size & 0xff;
		out[at++] = (~size >>> 8) & 0xff;
		out.set(bytes.subarray(from, from + size), at);
		at += size;
	}
	let a = 1, b = 0;
	for (let i = 0; i < bytes.length; i++) {
		a = (a + bytes[i]) % 65521;
		b = (b + a) % 65521;
	}
	out[at++] = b >>> 8; out[at++] = b & 0xff; out[at++] = a >>> 8; out[at++] = a & 0xff;
	return out;
}

/**
 * The bytes of a PNG file for a picture of red, green, blue, and opacity,
 * row by row from the top.
 */
export function encodeBaseHalfWorldPng(picture: { readonly width: number; readonly height: number; readonly pixels: Uint8ClampedArray }, deflate?: (bytes: Uint8Array) => Uint8Array): Uint8Array {
	const { width, height, pixels } = picture;
	const row = width * 4 + 1;
	const raw = new Uint8Array(row * height);
	for (let y = 0; y < height; y++) {
		// Each row begins with its filter, 0: the bytes as they are.
		raw.set(pixels.subarray(y * width * 4, (y + 1) * width * 4), y * row + 1);
	}
	const data = deflate ? deflate(raw) : stored(raw);
	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, width);
	view.setUint32(4, height);
	header[8] = 8; // bits for each of red, green, blue, and opacity
	header[9] = 6; // colour with opacity
	const chunks: (readonly [string, Uint8Array])[] = [['IHDR', header], ['IDAT', data], ['IEND', new Uint8Array(0)]];
	const out = new Uint8Array(8 + chunks.reduce((sum, [, bytes]) => sum + 12 + bytes.length, 0));
	out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	const outView = new DataView(out.buffer);
	let at = 8;
	for (const [name, bytes] of chunks) {
		outView.setUint32(at, bytes.length);
		for (let i = 0; i < 4; i++) {
			out[at + 4 + i] = name.charCodeAt(i);
		}
		out.set(bytes, at + 8);
		outView.setUint32(at + 8 + bytes.length, crc32(out, at + 4, at + 8 + bytes.length));
		at += 12 + bytes.length;
	}
	return out;
}
