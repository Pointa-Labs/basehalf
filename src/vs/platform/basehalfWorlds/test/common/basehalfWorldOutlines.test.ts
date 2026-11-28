/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldFaceNameMatches, baseHalfWorldFaceNameText, baseHalfWorldMakerFace } from '../../common/basehalfWorldFaceNames.js';
import { BaseHalfWorldMakerStep } from '../../common/basehalfWorldFormat.js';
import { BaseHalfWorldOutlinePiece } from '../../common/basehalfWorldKernel.js';
import { baseHalfWorldOutline, BaseHalfWorldOutlineError, nearestBaseHalfWorldOutlinePiece } from '../../common/basehalfWorldOutlines.js';

suite('BaseHalf worlds: outlines and the names of faces (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Where a piece begins and ends, to four decimals. */
	function ends(piece: BaseHalfWorldOutlinePiece): number[][] {
		const round = (point: readonly number[]) => point.map(value => Math.round(value * 1e4) / 1e4 + 0);
		if (piece.kind === 'line') {
			return [round(piece.from), round(piece.to)];
		}
		const at = (angle: number) => [piece.center[0] + piece.radius * Math.cos(angle * Math.PI / 180), piece.center[1] + piece.radius * Math.sin(angle * Math.PI / 180)];
		return [round(at(piece.start)), round(at(piece.start + piece.sweep))];
	}

	/** Whether each piece begins where the one before it ends, all the way round. */
	function closed(outline: readonly BaseHalfWorldOutlinePiece[]): boolean {
		return outline.every((piece, index) => {
			const before = ends(outline[(index + outline.length - 1) % outline.length])[1];
			const begin = ends(piece)[0];
			return Math.abs(before[0] - begin[0]) < 1e-3 && Math.abs(before[1] - begin[1]) < 1e-3;
		});
	}

	test('a rectangle is four sides from the lower one, counter to the clock', () => {
		const outline = baseHalfWorldOutline({ kind: 'rect', size: [4, 2], center: [10, 0], round: 0 });
		assert.deepStrictEqual(outline.map(piece => [piece.name, ...ends(piece)]), [
			['side.1', [8, -1], [12, -1]],
			['side.2', [12, -1], [12, 1]],
			['side.3', [12, 1], [8, 1]],
			['side.4', [8, 1], [8, -1]]
		]);
	});

	test('a rounded rectangle has an arc after each side, and is closed', () => {
		const outline = baseHalfWorldOutline({ kind: 'rect', size: [4, 2], center: [0, 0], round: 0.5 });
		assert.deepStrictEqual(outline.map(piece => piece.name), ['side.1', 'corner.1', 'side.2', 'corner.2', 'side.3', 'corner.3', 'side.4', 'corner.4']);
		assert.ok(closed(outline));
		const corner = outline[1];
		assert.deepStrictEqual(corner.kind === 'arc' && [corner.center, corner.radius, Math.round(corner.start), Math.round(corner.sweep)], [[1.5, -0.5], 0.5, -90, 90]);
	});

	test('a rectangle rounded to half its height has no upright sides left', () => {
		const outline = baseHalfWorldOutline({ kind: 'rect', size: [4, 2], center: [0, 0], round: 1 });
		assert.deepStrictEqual(outline.map(piece => piece.name), ['side.1', 'corner.1', 'corner.2', 'side.3', 'corner.3', 'corner.4']);
		assert.ok(closed(outline));
	});

	test('a slot is two sides and two round ends, long in the first direction', () => {
		const outline = baseHalfWorldOutline({ kind: 'slot', length: 9, width: 3.4, center: [0, 12] });
		assert.deepStrictEqual(outline.map(piece => [piece.name, ...ends(piece)]), [
			['side.1', [-2.8, 10.3], [2.8, 10.3]],
			['side.2', [2.8, 10.3], [2.8, 13.7]],
			['side.3', [2.8, 13.7], [-2.8, 13.7]],
			['side.4', [-2.8, 13.7], [-2.8, 10.3]]
		]);
		assert.ok(closed(outline));
	});

	test('a polygon given with the clock is rounded on the right side of each corner', () => {
		const outline = baseHalfWorldOutline({ kind: 'polygon', points: [[0, 0], [0, 4], [4, 4], [4, 0]], round: 1 });
		assert.ok(closed(outline));
		// Every arc's centre lies inside the square.
		for (const piece of outline) {
			if (piece.kind === 'arc') {
				assert.ok(piece.center.every(value => value > 0.99 && value < 3.01), `centre ${piece.center}`);
				assert.strictEqual(Math.round(piece.sweep), -90);
			}
		}
	});

	test('a corner that turns inward is rounded too, and a rounding that does not fit is refused in words', () => {
		const ell = baseHalfWorldOutline({ kind: 'polygon', points: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]], round: 0.5 });
		assert.ok(closed(ell));
		assert.strictEqual(ell.filter(piece => piece.kind === 'arc').length, 6);
		assert.throws(() => baseHalfWorldOutline({ kind: 'polygon', points: [[0, 0], [1, 0], [1, 1]], round: 2 }), BaseHalfWorldOutlineError);
		assert.throws(() => baseHalfWorldOutline({ kind: 'polygon', points: [[0, 0], [0, 0], [1, 1]], round: 0 }), /two points of the outline are the same/);
	});

	test('a point of the plane is nearest to the piece it lies on', () => {
		const outline = baseHalfWorldOutline({ kind: 'slot', length: 9, width: 3.4, center: [0, 0] });
		const nearest = (u: number, v: number) => nearestBaseHalfWorldOutlinePiece(outline, u, v).name;
		assert.deepStrictEqual([nearest(0, -1.7), nearest(4.5, 0), nearest(0, 1.7), nearest(-4.5, 0), nearest(4, 1.2)], ['side.1', 'side.2', 'side.3', 'side.4', 'side.2']);
	});

	test('a written name means the face itself and every name that continues it after a dot', () => {
		const side = { step: 'usb', copy: 1, face: 'side.2' };
		assert.strictEqual(baseHalfWorldFaceNameText(side), 'usb.side.2');
		assert.strictEqual(baseHalfWorldFaceNameText({ step: 'post', copy: 3, face: 'to' }), 'post#3.to');
		assert.strictEqual(baseHalfWorldFaceNameText({ step: 'rim', copy: 1, face: '' }), 'rim');
		assert.deepStrictEqual(['usb', 'usb.side', 'usb.side.2', 'usb#1.side', 'usb.side.1', 'usb.si', 'usb#2', 'us', 'usb.'].map(written => baseHalfWorldFaceNameMatches(written, side)),
			[true, true, true, true, false, false, false, false, false]);
		const copy = { step: 'post', copy: 3, face: 'side' };
		assert.deepStrictEqual(['post', 'post.side', 'post#3', 'post#3.side', 'post#2.side'].map(written => baseHalfWorldFaceNameMatches(written, copy)), [true, true, true, true, false]);
		const inner = { step: 'hollow', copy: 1, face: 'inside.body.-z' };
		assert.deepStrictEqual(['hollow', 'hollow.inside', 'hollow.inside.body', 'hollow.inside.body.-z', 'hollow.rim', 'body.-z'].map(written => baseHalfWorldFaceNameMatches(written, inner)),
			[true, true, true, true, false, false]);
	});

	test('the faces of a solid are named by where they are in its step', () => {
		const base = { name: 's', line: 1, path: '', mode: 'add', copies: [] } as const;
		const name = (step: BaseHalfWorldMakerStep, point: [number, number, number], normal: [number, number, number], offset: [number, number, number] = [0, 0, 0]) =>
			baseHalfWorldMakerFace(step, step.do === 'extrude' || step.do === 'revolve' ? baseHalfWorldOutline(step.profile) : undefined, { point, normal }, offset);
		const box: BaseHalfWorldMakerStep = { ...base, do: 'box', from: [0, 0, 0], to: [10, 20, 30] };
		assert.deepStrictEqual([name(box, [0, 10, 15], [-1, 0, 0]), name(box, [5, 20, 15], [0, 1, 0]), name(box, [5, 10, 30], [0, 0, 1])], ['-x', '+y', '+z']);
		const post: BaseHalfWorldMakerStep = { ...base, do: 'cylinder', from: [40, 25, 2], to: [40, 25, 22], radius: 3.5 };
		assert.deepStrictEqual([name(post, [43.5, 25, 10], [1, 0, 0]), name(post, [40, 25, 2], [0, 0, -1]), name(post, [40, 25, 22], [0, 0, 1])], ['side', 'from', 'to']);
		// A copy is named as the first is, from where it was moved to.
		assert.strictEqual(name(post, [-40, 25, 22], [0, 0, 1], [-80, 0, 0]), 'to');
		const usb: BaseHalfWorldMakerStep = {
			...base, do: 'extrude', mode: 'cut', on: undefined, span: [0, 12], profile: { kind: 'slot', length: 9, width: 3.4, center: [0, 0] },
			plane: { origin: [44, 0, 12], u: [0, 1, 0], v: [0, 0, 1], normal: [1, 0, 0] }
		};
		assert.deepStrictEqual([name(usb, [44, 0, 12], [-1, 0, 0]), name(usb, [56, 0, 12], [1, 0, 0]), name(usb, [50, 0, 10.3], [0, 0, -1]), name(usb, [50, 4.5, 12], [0, 1, 0])], ['start', 'end', 'side.1', 'side.2']);
		const cup: BaseHalfWorldMakerStep = {
			...base, do: 'revolve', on: undefined, axis: 'v', angle: 180, profile: { kind: 'rect', size: [2, 10], center: [5, 5], round: 0 },
			plane: { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], normal: [0, -1, 0] }
		};
		// The profile lies in the plane y = 0 at x from 4 to 6, and turns about z.
		assert.deepStrictEqual([name(cup, [0, 6, 5], [0, 1, 0]), name(cup, [0, 4, 5], [0, -1, 0]), name(cup, [0, 5, 10], [0, 0, 1]), name(cup, [5, 0, 5], [0, -1, 0]), name(cup, [-5, 0, 5], [0, -1, 0])],
			['side.2', 'side.4', 'side.3', 'start', 'end']);
	});
});
