/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { encodeBaseHalfWorldPng } from '../../../basehalfWorlds/common/basehalfWorldPng.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { BaseHalfBoardSide, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BASEHALF_BOARD_PICTURE_BACKGROUND, BASEHALF_BOARD_PICTURE_BEHIND, BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_LINE, BASEHALF_BOARD_PICTURE_NAME, BASEHALF_BOARD_PICTURE_NAME_BEHIND, BASEHALF_BOARD_PICTURE_NET, BASEHALF_BOARD_PICTURE_ORIGIN, BASEHALF_BOARD_PICTURE_PAD, BASEHALF_BOARD_PICTURE_PIN, BASEHALF_BOARD_PICTURE_PIN_ONE, BASEHALF_BOARD_PICTURE_PLACE, BASEHALF_BOARD_PICTURE_SCALE, BASEHALF_BOARD_PICTURE_TOP, BASEHALF_BOARD_PICTURE_VIA, IBaseHalfBoardPicture, IBaseHalfBoardPictureFrame, drawBaseHalfBoardFootprintPicture, drawBaseHalfBoardPicture } from '../../common/basehalfBoardPicture.js';
import { BaseHalfBoardRaster, baseHalfBoardTextSize, countBaseHalfBoardTextDots } from '../../common/basehalfBoardRaster.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The pictures of a known board and a known footprint (acceptance criterion
 * 15 of docs/specs/boards.md): the board is 20 by 10 mm in a picture of 400
 * by 300 points, of which the lowest 14 hold the scale, so that a millimetre
 * is 16.8 points and the board's middle lies at [200, 143].
 */
suite('BaseHalf boards: the picture of a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const reading = readBaseHalfBoard(`{
		"board": 1,
		"outline": { "rect": [20, 10] },
		"holes": [ { "name": "m1", "at": [8, 0], "diameter": 2 } ],
		"parts": [
			{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
			{ "name": "j2", "footprint": "pinrow2", "at": [3, 0], "side": "bottom" }
		],
		"nets": [ { "name": "A", "pins": ["R1.2", "j2.1"] } ]
	}`, testFootprints);
	const layout = layOutBaseHalfBoard(reading.board!);
	const copper: IBaseHalfBoardCopper = {
		nets: [{
			net: 'A',
			traces: [{ side: 'top', width: 0.5, points: [[-8, 3], [6, 3]] }, { side: 'bottom', width: 0.5, points: [[-8, -3], [6, -3]] }],
			vias: [{ at: [-8, 3], pad: 1, drill: 0.4 }]
		}]
	};

	function draw(side: BaseHalfBoardSide, more: { readonly region?: readonly [number, number, number, number]; readonly nets?: boolean } = {}): IBaseHalfBoardPicture {
		return drawBaseHalfBoardPicture(layout, copper, { width: 400, height: 300, side, ...more });
	}

	/** The point of a picture at which a place of the board lies. */
	function point(picture: { readonly frame: IBaseHalfBoardPictureFrame }, x: number, y: number): [number, number] {
		const { scale, center, middle, up } = picture.frame;
		return [Math.floor(middle[0] + (x - center[0]) * scale), Math.floor(middle[1] + up * (y - center[1]) * scale)];
	}

	/** The colour of the picture at a place of the board. */
	function at(picture: IBaseHalfBoardPicture, x: number, y: number): number[] {
		const [px, py] = point(picture, x, y);
		const index = (py * picture.width + px) * 4;
		return [...picture.pixels.subarray(index, index + 3)];
	}

	function count(picture: { readonly pixels: Uint8ClampedArray }, color: readonly number[]): number {
		let found = 0;
		for (let i = 0; i < picture.pixels.length; i += 4) {
			if (picture.pixels[i] === color[0] && picture.pixels[i + 1] === color[1] && picture.pixels[i + 2] === color[2]) {
				found++;
			}
		}
		return found;
	}

	/** The colour of copper of the other side: over the board's colour, at less than half its strength. */
	function behind(color: readonly number[]): number[] {
		return color.map((value, index) => Math.round(BASEHALF_BOARD_PICTURE_BOARD[index] + (value - BASEHALF_BOARD_PICTURE_BOARD[index]) * BASEHALF_BOARD_PICTURE_BEHIND));
	}

	/** The box of a pad of the layout in a picture, in points. */
	function padBox(picture: IBaseHalfBoardPicture, name: string): { x0: number; y0: number; x1: number; y1: number } {
		const pad = layout.pads.find(one => one.name === name)!;
		const { scale, center, middle, up } = picture.frame;
		const x = middle[0] + (pad.at[0] - center[0]) * scale, y = middle[1] + up * (pad.at[1] - center[1]) * scale;
		return { x0: x - pad.size[0] * scale / 2, y0: y - pad.size[1] * scale / 2, x1: x + pad.size[0] * scale / 2, y1: y + pad.size[1] * scale / 2 };
	}

	test('the frame: a strip at the bottom holds the scale, and the board fills 0.84 of the rest', () => {
		const picture = draw('top');
		assert.deepStrictEqual([picture.width, picture.height, picture.pixels.length], [400, 300, 400 * 300 * 4]);
		// A thirtieth of 300 is 10, and the strip is never less than 14 points: the board of 20 mm is fitted into 400 by 286.
		assert.deepStrictEqual(picture.frame, { scale: 16.8, center: [0, 0], middle: [200, 143], up: -1, strip: 14 });
		// The longest round length within a fifth of the width, 80 points, is 2 mm: 34 points.
		assert.deepStrictEqual(picture.scale, { length: 2, text: '2 MM', at: [7, 293], points: 34 });
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_SCALE) > 34 * 2, true);
		// Nothing but the scale is in the strip.
		for (let y = 286; y < 300; y++) {
			for (let x = 0; x < 400; x++) {
				const color = [...picture.pixels.subarray((y * 400 + x) * 4, (y * 400 + x) * 4 + 3)];
				assert.ok(String(color) === String(BASEHALF_BOARD_PICTURE_BACKGROUND) || String(color) === String(BASEHALF_BOARD_PICTURE_SCALE), `${x}, ${y}: ${color}`);
			}
		}
	});

	test('seen from the top: the board, the copper of the top over the dimmer copper of the bottom, the pads, the via, and the holes', () => {
		const picture = draw('top');
		assert.deepStrictEqual(at(picture, -11, 6), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		assert.deepStrictEqual(at(picture, -9, -4.5), [...BASEHALF_BOARD_PICTURE_BOARD]);
		assert.deepStrictEqual(at(picture, 0, 3), [...BASEHALF_BOARD_PICTURE_TOP]);
		assert.deepStrictEqual(at(picture, 0, -3), behind(BASEHALF_BOARD_PICTURE_BOTTOM));
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_BOTTOM), 0);
		// The pad R1.1 at [-5.825, 0].
		assert.deepStrictEqual(at(picture, -5.825, 0), [...BASEHALF_BOARD_PICTURE_PAD]);
		// A pad with a hole has copper on both sides: the ring is drawn as a pad, and the hole shows what is behind the board.
		assert.deepStrictEqual(at(picture, 4.27 + 0.62, 0), [...BASEHALF_BOARD_PICTURE_PAD]);
		// The pad's pin is written over its middle, so the hole is looked at beside the digit.
		assert.deepStrictEqual(at(picture, 4.27 + 0.4, 0), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		assert.deepStrictEqual(at(picture, 8, 0), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		// The via: its pad around its drill.
		assert.deepStrictEqual(at(picture, -8.35, 3), [...BASEHALF_BOARD_PICTURE_VIA]);
		assert.deepStrictEqual(at(picture, -8, 3), [...BASEHALF_BOARD_PICTURE_BOARD]);
	});

	test('without the ground: clear around the board and in the holes through it, no strip, and a rim that holds the board\'s colour with its share', () => {
		const picture = drawBaseHalfBoardPicture(layout, copper, { width: 400, height: 300, side: 'top', ground: false });
		// The board of 20 mm is fitted into the whole picture: no strip is kept for the scale, and no bar is drawn.
		assert.deepStrictEqual(picture.frame, { scale: 16.8, center: [0, 0], middle: [200, 150], up: -1, strip: 0 });
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_SCALE), 0);
		const point4 = (x: number, y: number) => {
			const [px, py] = point(picture, x, y);
			return [...picture.pixels.subarray((py * picture.width + px) * 4, (py * picture.width + px) * 4 + 4)];
		};
		assert.deepStrictEqual({
			beside: point4(-11, 6)[3],
			corner: picture.pixels[3],
			board: point4(-9, -4.5),
			trace: point4(0, 3),
			pad: point4(-5.825, 0),
			ringOfAPadWithAHole: point4(4.27 + 0.62, 0),
			itsHole: point4(4.27 + 0.4, 0)[3],
			holeOfTheBoard: point4(8, 0)[3]
		}, {
			beside: 0,
			corner: 0,
			board: [...BASEHALF_BOARD_PICTURE_BOARD, 255],
			trace: [...BASEHALF_BOARD_PICTURE_TOP, 255],
			pad: [...BASEHALF_BOARD_PICTURE_PAD, 255],
			ringOfAPadWithAHole: [...BASEHALF_BOARD_PICTURE_PAD, 255],
			itsHole: 0,
			holeOfTheBoard: 0
		});
		// Every point is the picture with the ground at the same place of the board, or clear, or a point of a rim: partly clear, in the colour of what is painted there.
		let rim = 0;
		const colors = new Set<string>();
		for (let i = 0; i < picture.pixels.length; i += 4) {
			const opacity = picture.pixels[i + 3];
			if (opacity > 0 && opacity < 255) {
				rim++;
				colors.add(String([...picture.pixels.subarray(i, i + 3)]));
			}
		}
		// The rim of the board and of the hole of 2 mm are of the board's colour; that of a pad's hole is of the pad's or of the digit's on it.
		assert.ok(rim > 0 && colors.has(String(BASEHALF_BOARD_PICTURE_BOARD)), `${rim}: ${[...colors].join(' | ')}`);
		assert.ok([...colors].every(color => color !== String(BASEHALF_BOARD_PICTURE_BACKGROUND)), [...colors].join(' | '));
	});

	test('seen from the bottom: the board is turned over, and what is on the top is dimmer', () => {
		const picture = draw('bottom');
		assert.strictEqual(picture.frame.up, 1);
		// The trace of the bottom at y = -3 is now in the upper half of the picture.
		assert.deepStrictEqual([...picture.pixels.subarray((92 * 400 + 200) * 4, (92 * 400 + 200) * 4 + 3)], [...BASEHALF_BOARD_PICTURE_BOTTOM]);
		assert.deepStrictEqual(at(picture, 0, -3), [...BASEHALF_BOARD_PICTURE_BOTTOM]);
		assert.deepStrictEqual(at(picture, 0, 3), behind(BASEHALF_BOARD_PICTURE_TOP));
		assert.deepStrictEqual(at(picture, -5.825, 0), behind(BASEHALF_BOARD_PICTURE_TOP));
		assert.deepStrictEqual(at(picture, 4.27 + 0.62, 0), [...BASEHALF_BOARD_PICTURE_PAD]);
	});

	test('the place of each part of the side that is looked at is outlined, and the pad of pin 1 has its ring', () => {
		const top = draw('top');
		// R1 has no outline of its own: its place is the box around its pads, from -6.225 to -3.775 and 0.475 up and down. The middle of its
		// upper side lies between the pads; the line is one point wide and lies over two rows of points, so each has a share of its colour.
		const shade = (color: readonly number[]) => (color[1] - BASEHALF_BOARD_PICTURE_BOARD[1]) / (BASEHALF_BOARD_PICTURE_PLACE[1] - BASEHALF_BOARD_PICTURE_BOARD[1]);
		assert.ok(shade(at(top, -5, 0.475)) > 0.3, String(at(top, -5, 0.475)));
		assert.deepStrictEqual(at(top, -5, 0.3), [...BASEHALF_BOARD_PICTURE_BOARD]);
		// The ring lies two points around the pad R1.1, whose left side is at -6.225; R1.2 has none to its right.
		const [x, y] = point(top, -6.225, 0);
		assert.deepStrictEqual([...top.pixels.subarray((y * 400 + x - 1) * 4, (y * 400 + x - 1) * 4 + 3)], [...BASEHALF_BOARD_PICTURE_PIN_ONE]);
		assert.deepStrictEqual(at(top, -3.775 + 0.09, 0.2), [...BASEHALF_BOARD_PICTURE_BOARD]);
		// Seen from the bottom, the part of the top has neither, and the header of the bottom has both.
		const bottom = draw('bottom');
		assert.deepStrictEqual(at(bottom, -5, 0.475), [...BASEHALF_BOARD_PICTURE_BOARD]);
		assert.ok(shade(at(bottom, 3, 0.75)) > 0.3, String(at(bottom, 3, 0.75)));
		assert.strictEqual(count(bottom, BASEHALF_BOARD_PICTURE_PIN_ONE) > 0, true);
	});

	test('the name of every part is drawn in capitals, dot for dot, and beside its part where it would cover a pad', () => {
		for (const side of ['top', 'bottom'] as const) {
			const picture = draw(side);
			assert.deepStrictEqual(picture.names.map(name => [name.name, name.dot]), [['R1', 1], ['j2', 1]]);
			// The name of the part of the side that is looked at is white, the other's dimmer; nothing else has either colour.
			const [seen, other] = side === 'top' ? ['R1', 'J2'] : ['J2', 'R1'];
			assert.deepStrictEqual([count(picture, BASEHALF_BOARD_PICTURE_NAME), count(picture, BASEHALF_BOARD_PICTURE_NAME_BEHIND)], [countBaseHalfBoardTextDots(seen), countBaseHalfBoardTextDots(other)]);
			// No name, with the plate it stands on, lies over a pad of the side that is looked at.
			for (const name of picture.names) {
				const size = baseHalfBoardTextSize(name.name);
				for (const pad of layout.pads.filter(one => one.sides.includes(side))) {
					const box = padBox(picture, pad.name);
					assert.ok(name.at[0] + size[0] + 1 <= box.x0 || name.at[0] - 1 >= box.x1 || name.at[1] + size[1] + 1 <= box.y0 || name.at[1] - 1 >= box.y1, `${name.name} over ${pad.name}`);
				}
			}
		}
		// R1 stands at [-5, 0], [116, 143] of the picture. Its name of 11 by 7 points with its plate is 13 wide, and the pads leave 14.3 between
		// them, from 108.9 to 123.1, into which the plate from 110 to 123 fits: the name stands on the middle of the part.
		assert.deepStrictEqual(draw('top').names[0].at, [111, 140]);
		// A part that is one pad has no room on its middle: its name stands above it, three points over its place.
		const pad = readBaseHalfBoard('{ "board": 1, "outline": { "rect": [20, 10] }, "parts": [ { "name": "TP1", "at": [0, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [2, 2] } ] } } ] }', testFootprints);
		const single = drawBaseHalfBoardPicture(layOutBaseHalfBoard(pad.board!), { nets: [] }, { width: 400, height: 300, side: 'top' });
		// The pad reaches from 126.2 to 159.8: the name of 17 by 7 points ends three points and its plate's one above it.
		assert.deepStrictEqual([single.names, single.pins.map(pin => [pin.pin, pin.text, pin.dot])], [[{ name: 'TP1', at: [192, 116], dot: 1 }], [['TP1.1', '1', 3]]]);
	});

	test('a pad carries its pin where it holds the text at two points a dot, and a region shows a part of the board at the full size', () => {
		// At 16.8 points a millimetre the pads of R1 are 13.4 points wide: a digit with its margin needs 14.
		assert.deepStrictEqual(draw('top').pins.map(pin => pin.pin), ['j2.1', 'j2.2']);
		// The place of R1 with a millimetre around it, 4.45 by 2.95: 400 points for 4.45 mm.
		const picture = draw('top', { region: [-7.225, -1.475, -2.775, 1.475] });
		assert.deepStrictEqual([Number(picture.frame.scale.toFixed(3)), picture.frame.center, picture.scale.text], [89.888, [-5, 0], '0.5 MM']);
		assert.deepStrictEqual(picture.pins.map(pin => [pin.pin, pin.text, pin.dot]), [['R1.1', '1', 3], ['R1.2', '2', 3]]);
		// Each dot of a pin is a square of three points, in the colour of the pins, and lies on its own pad.
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_PIN), (countBaseHalfBoardTextDots('1') + countBaseHalfBoardTextDots('2')) * 9);
		for (const pin of picture.pins) {
			const box = padBox(picture, pin.pin);
			assert.ok(pin.at[0] - 3 >= box.x0 && pin.at[0] + 5 * 3 + 3 <= box.x1 && pin.at[1] - 3 >= box.y0 && pin.at[1] + 7 * 3 + 3 <= box.y1, pin.pin);
		}
		// The name is drawn larger, and still between the pads or beside them.
		assert.deepStrictEqual(picture.names.map(name => [name.name, name.dot]), [['R1', 4]]);
	});

	test('with nets, each net\'s name is written once, where it covers no pad and no name', () => {
		assert.deepStrictEqual([draw('top').nets, draw('top').unwritten], [[], []]);
		const picture = draw('top', { nets: true });
		// The trace of the top from [-8, 3] to [6, 3] has its middle at [-1, 3]: [183.2, 92.6] of the picture.
		assert.deepStrictEqual([picture.nets, picture.unwritten], [[{ net: 'A', at: [181, 89], dot: 1 }], []]);
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_NET), countBaseHalfBoardTextDots('A'));
		// Seen from the bottom it stands on the trace of the bottom, at y = -3, which is then in the upper half too.
		assert.deepStrictEqual(draw('bottom', { nets: true }).nets, [{ net: 'A', at: [181, 89], dot: 1 }]);
	});

	test('a footprint is pictured alone, with each pad\'s pin on it, and beside a pad that is too small for it', () => {
		const regulator = testFootprints('sot223') as IBaseHalfBoardFootprint;
		const picture = drawBaseHalfBoardFootprintPicture(regulator, { width: 400, height: 300 });
		// The pads reach from -4.15 to 4.15 and from -3.05 to 3.05: 6.1 mm fill 0.78 of the 286 points above the strip.
		assert.deepStrictEqual([Number(picture.frame.scale.toFixed(3)), picture.frame.center, picture.frame.middle, picture.scale.text], [36.57, [0, 0], [200, 143], '2 MM']);
		assert.deepStrictEqual([picture.pins.map(pin => [pin.pin, pin.on, pin.dot]), picture.unwritten], [[['1', true, 5], ['2', true, 5], ['3', true, 5], ['4', true, 5]], []]);
		const color = (x: number, y: number) => { const [px, py] = point(picture, x, y); return [...picture.pixels.subarray((py * 400 + px) * 4, (py * 400 + px) * 4 + 3)]; };
		// Around the footprint is the colour of a board; the pad of pin 1, which this footprint has at the lower left, has its ring, to the left of its left side at -4.15.
		assert.deepStrictEqual([color(0, 2), color(3.15, 1.5), color(-4.15 - 0.03, -2.3)], [[...BASEHALF_BOARD_PICTURE_BOARD], [...BASEHALF_BOARD_PICTURE_PAD], [...BASEHALF_BOARD_PICTURE_PIN_ONE]]);
		// The origin is a small cross, and the pins are drawn dot for dot.
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_ORIGIN) > 8, true);
		assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_PIN), ['1', '2', '3', '4'].reduce((sum, pin) => sum + countBaseHalfBoardTextDots(pin), 0) * 25);

		// Three pads of a tenth of a millimetre, 5 mm apart: each pin stands beside its pad, away from the middle; the pad at the middle has its pin to its right.
		const small: IBaseHalfBoardFootprint = { ...regulator, pads: [-5, 0, 5].map((x, index) => ({ pin: String(index + 1), at: [x, 0] as const, size: [0.1, 0.1] as const, round: 0, rotate: 0, drill: undefined, corners: undefined })) };
		const beside = drawBaseHalfBoardFootprintPicture(small, { width: 400, height: 300 });
		assert.deepStrictEqual([beside.pins.map(pin => [pin.pin, pin.on, pin.dot]), beside.unwritten], [[['1', false, 3], ['2', false, 3], ['3', false, 3]], []]);
		const first = point(beside, -5, 0), second = point(beside, 0, 0), third = point(beside, 5, 0);
		assert.ok(beside.pins[0].at[0] + 15 < first[0] && beside.pins[1].at[0] > second[0] && beside.pins[2].at[0] > third[0], JSON.stringify(beside.pins));
	});

	test('the lines beside a footprint are drawn as they are printed: cut 0.1 mm and half their width from its pads, and at least 0.15 mm wide (D171)', () => {
		const chip = testFootprints('0603') as IBaseHalfBoardFootprint;
		// A line 0.05 mm wide across both pads, which reach from 0.425 to 1.225 each side of the middle.
		const picture = drawBaseHalfBoardFootprintPicture({ ...chip, lines: [{ points: [[-2, 0], [2, 0]], width: 0.05 }] }, { width: 400, height: 300 });
		const color = (x: number, y: number) => { const [px, py] = point(picture, x, y); return [...picture.pixels.subarray((py * 400 + px) * 4, (py * 400 + px) * 4 + 3)]; };
		// What is left of the line reaches from -2 to -1.4 and from 1.4 to 2, 0.15 mm wide: 78 points to a millimetre.
		assert.deepStrictEqual([Number(picture.frame.scale.toFixed(3)), color(-1.3, 0), color(1.3, 0), color(-1.8, 0.05), color(1.8, -0.05), color(-1.8, 0.11)], [
			78, [...BASEHALF_BOARD_PICTURE_BOARD], [...BASEHALF_BOARD_PICTURE_BOARD], [...BASEHALF_BOARD_PICTURE_LINE], [...BASEHALF_BOARD_PICTURE_LINE], [...BASEHALF_BOARD_PICTURE_BOARD]
		]);
	});

	test('letters are five dots wide and seven high, and a lower-case letter is drawn as its capital', () => {
		const raster = new BaseHalfBoardRaster(12, 9, [0, 0, 0]);
		raster.drawText('t1', 0, 1, 1, [255, 255, 255]);
		const pixels = raster.pixels();
		const rows = Array.from({ length: 9 }, (_, y) => Array.from({ length: 12 }, (_, x) => pixels[(y * 12 + x) * 4] === 255 ? '#' : '.').join(''));
		assert.deepStrictEqual(rows, [
			'............',
			'#####...#...',
			'..#....##...',
			'..#.....#...',
			'..#.....#...',
			'..#.....#...',
			'..#.....#...',
			'..#....###..',
			'............'
		]);
		assert.strictEqual(countBaseHalfBoardTextDots('t1'), 11 + 10);
	});

	test('a shape is painted with smooth edges, and a picture is written as a PNG', () => {
		const raster = new BaseHalfBoardRaster(8, 8, [0, 0, 0]);
		raster.fillShape({ points: [[4, 4]], radius: 3 }, [200, 100, 0]);
		const pixels = raster.pixels();
		const red = (x: number, y: number) => pixels[(y * 8 + x) * 4];
		// The middle is the colour, a corner of the picture the background, and a point on the circle between them.
		assert.deepStrictEqual([red(4, 4), red(0, 0)], [200, 0]);
		assert.ok(red(1, 2) > 0 && red(1, 2) < 200, `edge ${red(1, 2)}`);
		const png = encodeBaseHalfWorldPng(draw('top'));
		assert.deepStrictEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	});
});
