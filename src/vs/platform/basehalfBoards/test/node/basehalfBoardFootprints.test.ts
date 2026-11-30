/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine, IBaseHalfBoardNamedFootprint } from '../../common/basehalfBoardEngine.js';
import { describeBaseHalfBoardFootprint } from '../../common/basehalfBoardFootprintDescription.js';
import { IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { turnBaseHalfBoardPoint } from '../../common/basehalfBoardGeometry.js';
import { baseHalfBoardMarkedPin } from '../../common/basehalfBoardPrintedLines.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';

/**
 * The footprints of the plain names, each held against the numbers of the
 * table in docs/specs/boards.md, "The plain names and the standard parts"
 * (acceptance criterion 11), and the names that are not read whole
 * (criterion 12). The numbers here are the table's, and the table's are the
 * published documents'; a new version of the library that gives other pads
 * fails here.
 */
suite('BaseHalf boards: the plain names and the standard parts (D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let engine: IBaseHalfBoardEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
	});

	function footprint(name: string): IBaseHalfBoardFootprint {
		const found = engine.footprint(name);
		assert.ok(typeof found !== 'string', `${name}: ${found}`);
		return found;
	}

	const millionth = (value: number) => Number(value.toFixed(6)) + 0;

	/** The pads of a footprint as their pin, their middle, and their size. */
	function pads(name: string): (string | number)[][] {
		return footprint(name).pads.map(pad => [pad.pin, millionth(pad.at[0]), millionth(pad.at[1]), pad.size[0], pad.size[1]]);
	}

	/**
	 * The pads of a package with two upright rows: pin 1 the upper pad of the
	 * left row, the numbers down the left row and up the right, counter to
	 * the clock seen from the top.
	 */
	function twoRows(count: number, along: number, across: number, rows: number, pitch: number): (string | number)[][] {
		const half = count / 2;
		const top = (half - 1) / 2 * pitch;
		return Array.from({ length: count }, (_, index) => index < half
			? [String(index + 1), millionth(-rows / 2), millionth(top - index * pitch), along, across]
			: [String(index + 1), millionth(rows / 2), millionth(-top + (index - half) * pitch), along, across]);
	}

	test('BaseHalf\'s: the narrow and the wide SOIC have the pattern of IPC-7351 at level B, not the library\'s pads', () => {
		// 1.55 by 0.6 on rows 5.4 apart, at a pitch of 1.27, for 8, 14, and 16 pins.
		for (const count of [8, 14, 16]) {
			assert.deepStrictEqual(pads(`soic${count}`), twoRows(count, 1.55, 0.6, 5.4, 1.27), `soic${count}`);
		}
		assert.deepStrictEqual(pads('soic8')[0], ['1', -2.7, 1.905, 1.55, 0.6]);
		// The family alone is its package of 8 pins, and so is the narrow outline by JEDEC's number.
		assert.deepStrictEqual([pads('soic'), pads('ms012'), pads('SOIC8')], [pads('soic8'), pads('soic8'), pads('soic8')]);
		// The wide outline of 16 pins: 1.9 by 0.6 on rows 9.4 apart.
		assert.deepStrictEqual(pads('ms013'), twoRows(16, 1.9, 0.6, 9.4, 1.27));
		// What the library was given, and where the sizes are from.
		const named = engine.namedFootprint('soic14') as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual([named.read, named.standard, named.sizes['w'], named.sizes['pl'], named.sizes['num_pins']], ['soic14_w6.95mm_pl1.55mm_pw0.6mm', 'IPC-7351 at density level B, and the makers\' drawings that agree with it', 6.95, 1.55, 14]);
		// A piece of the file changes one size of BaseHalf's pattern.
		assert.deepStrictEqual(pads('soic8_pw0.5mm'), twoRows(8, 1.55, 0.5, 5.4, 1.27));
		// A count the table does not have is the library's: 1.0 by 0.6 on rows 4.3 apart.
		assert.deepStrictEqual([pads('soic20')[0], (engine.namedFootprint('soic20') as IBaseHalfBoardNamedFootprint).standard], [['1', -2.15, 5.715, 1, 0.6], undefined]);
	});

	test('BaseHalf\'s: a TSSOP of 8, 14, 16, or 20 pins has a pitch of 0.65, not the library\'s 0.5', () => {
		// 1.5 by 0.45 on rows 5.8 apart.
		for (const count of [8, 14, 16, 20]) {
			assert.deepStrictEqual(pads(`tssop${count}`), twoRows(count, 1.5, 0.45, 5.8, 0.65), `tssop${count}`);
		}
		assert.deepStrictEqual(pads('tssop'), pads('tssop8'));
		assert.strictEqual(describeBaseHalfBoardFootprint(footprint('tssop16')).pitch, 0.65);
		// Another count is the library's, with its pitch of 0.5.
		assert.deepStrictEqual([pads('tssop24')[0], describeBaseHalfBoardFootprint(footprint('tssop24')).pitch], [['1', -2.225, 2.75, 1.45, 0.3], 0.5]);
	});

	test('criterion 51: a TO-220 has its three leads 2.54 mm apart in holes of 1.1, and an SSOP of 14 to 28 pins the pattern of its JEDEC outline at 0.65 (D191)', () => {
		// The library had them 2.6 mm apart in holes of 1.0.
		assert.deepStrictEqual(pads('to220'), [['1', -2.54, -1, 1.9, 1.9], ['2', 0, -1, 1.9, 1.9], ['3', 2.54, -1, 1.9, 1.9]]);
		assert.deepStrictEqual([footprint('to220').pads.map(pad => pad.drill), describeBaseHalfBoardFootprint(footprint('to220')).pitch], [[[1.1, 1.1], [1.1, 1.1], [1.1, 1.1]], 2.54]);
		// What the library was given, and where the sizes are from; a count of its own keeps the library's sizes.
		const named = engine.namedFootprint('to220') as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual([named.read, named.standard], ['to220_w12.7mm_id1.1mm', 'JEDEC TO-220AB, its leads 2.54 mm apart, in holes of 1.1 mm as the common footprint of the outline has them after Vishay\'s drawing 66542']);
		assert.strictEqual((engine.namedFootprint('to220_5') as IBaseHalfBoardNamedFootprint).standard, undefined);
		// Its pitch and its count are what it has: pieces that change nothing.
		for (const name of ['to220_p2.54mm', 'to220_3']) {
			assert.ok(/ changes nothing: /.test(engine.footprint(name) as string), name);
		}
		// MO-150: 1.9 by 0.4 on rows 7.0 apart.
		for (const count of [14, 16, 20, 24, 28]) {
			assert.deepStrictEqual(pads(`ssop${count}`), twoRows(count, 1.9, 0.4, 7, 0.65), `ssop${count}`);
		}
		// The SSOP of 8 pins is the library's, at 1.27.
		assert.deepStrictEqual([pads('ssop8')[0], describeBaseHalfBoardFootprint(footprint('ssop8')).pitch], [['1', -2.05, 1.905, 1.1, 0.51], 1.27]);
	});

	test('criterion 52: a footprint whose pads of two pins meet is refused in words that name the two pins (D191)', () => {
		const meet = (name: string, one: number, two: number) => `The footprint "${name}" cannot be used: its pads of the pins ${one} and ${two} meet, which joins the two pins in copper that no net can tell apart. Give the part's pads from its data sheet as { "pads": [...] }, or sizes that part them.`;
		assert.deepStrictEqual(['lcc20', 'lga14', 'smdpads3'].map(name => engine.footprint(name)), [meet('lcc20', 1, 2), meet('lga14', 1, 14), meet('smdpads3', 1, 2)]);
	});

	test('BaseHalf\'s: an MSOP is numbered counter to the clock, and the one of 10 pins has the makers\' pattern', () => {
		// The library counts the right row from the top, so that pin 5 of eight lay beside pin 1.
		assert.deepStrictEqual(pads('msop8'), twoRows(8, 1.63, 0.4, 4.33, 0.65));
		assert.deepStrictEqual(pads('msop8').map(pad => pad.slice(0, 3))[4], ['5', 2.165, -0.975]);
		// 1.45 by 0.3 on rows 4.4 apart, at a pitch of 0.5.
		assert.deepStrictEqual(pads('msop10'), twoRows(10, 1.45, 0.3, 4.4, 0.5));
		assert.strictEqual((engine.namedFootprint('msop10') as IBaseHalfBoardNamedFootprint).read, 'msop10_w3.35mm_pl1.45mm_pw0.3mm');
	});

	/**
	 * The pads of a package with pads on four sides, as IPC-7351 at level B
	 * worked out from its JEDEC outline gives them (D175): pin 1 the upper pad
	 * of the left side, the numbers down the left side, along the bottom, up
	 * the right side, and along the top, counter to the clock; a pad of the
	 * left or the right side `along` wide along `x`, of the upper or the lower
	 * `across`, opposite rows `rows` apart.
	 */
	function fourSides(count: number, along: number, across: number, rows: number, pitch: number): (string | number)[][] {
		const side = count / 4;
		const first = (side - 1) / 2 * pitch;
		return Array.from({ length: count }, (_, index) => {
			const k = index % side, at = first - k * pitch;
			switch (Math.floor(index / side)) {
				case 0: return [String(index + 1), millionth(-rows / 2), millionth(at), along, across];
				case 1: return [String(index + 1), millionth(-at), millionth(-rows / 2), across, along];
				case 2: return [String(index + 1), millionth(rows / 2), millionth(-at), along, across];
				default: return [String(index + 1), millionth(at), millionth(rows / 2), across, along];
			}
		});
	}

	test('BaseHalf\'s: a TQFP or an LQFP of 32, 44, 48, 100, or 144 pins has the pattern of IPC-7351 at level B for its JEDEC outline (D175)', () => {
		// The ATmega328P's TQFP of 7 by 7 mm: pads 1.475 by 0.55 on rows 8.325 apart, 4.1625 from the middle where the library had 5.4375.
		const table: readonly (readonly [string, number, number, number, number, number])[] = [
			['tqfp32', 32, 1.475, 0.55, 8.325, 0.8], ['lqfp32', 32, 1.475, 0.55, 8.325, 0.8],
			['tqfp44', 44, 1.475, 0.55, 11.325, 0.8], ['lqfp44', 44, 1.475, 0.55, 11.325, 0.8],
			['tqfp48', 48, 1.475, 0.3, 8.325, 0.5], ['lqfp48', 48, 1.475, 0.3, 8.325, 0.5],
			['tqfp100', 100, 1.475, 0.3, 15.325, 0.5], ['lqfp100', 100, 1.475, 0.3, 15.325, 0.5],
			['tqfp144', 144, 1.475, 0.3, 21.325, 0.5],
			// The library's, within 0.1 mm of the pattern.
			['tqfp64', 64, 1.475, 0.3, 11.275, 0.5], ['lqfp64', 64, 1.5, 0.3, 11.3, 0.5],
			['tqfp80', 80, 1.475, 0.3, 13.275, 0.5], ['lqfp80', 80, 1.5, 0.3, 13.3, 0.5],
			['lqfp144', 144, 1.5, 0.3, 21.3, 0.5]
		];
		for (const [name, count, along, across, rows, pitch] of table) {
			assert.deepStrictEqual(pads(name), fourSides(count, along, across, rows, pitch), name);
		}
		assert.deepStrictEqual(pads('tqfp32')[0], ['1', -4.1625, 2.8, 1.475, 0.55]);
		// The family alone, which the library reads as 64 pins with pads 0.25 mm square, has the pads of tqfp64.
		assert.deepStrictEqual(pads('tqfp'), pads('tqfp64'));
		const named = engine.namedFootprint('tqfp32') as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual([named.read, named.standard, describeBaseHalfBoardFootprint(named.footprint).pitch], ['tqfp32_w7.05mm', 'IPC-7351 at density level B, worked out from the JEDEC outline MS-026 of the package, as KiCad\'s own footprint of the outline has it', 0.8]);
		// A size of the file's own takes the place of BaseHalf's: w or h alone sets both, as the library reads it.
		assert.deepStrictEqual([pads('tqfp32_w7mm'), pads('tqfp32_h7mm')], [fourSides(32, 1.475, 0.55, 8.275, 0.8), fourSides(32, 1.475, 0.55, 8.275, 0.8)]);
		const tall = pads('tqfp32_w7mm_h8mm');
		assert.deepStrictEqual([tall[0].slice(1, 2), tall[8].slice(2, 3), (engine.namedFootprint('tqfp32_w7mm') as IBaseHalfBoardNamedFootprint).standard], [[-4.1375], [-4.6375], undefined]);
	});

	test('a piece that changes nothing beside the name\'s other pieces is refused in words that name them, and say whether alone it changes the footprint (D175)', () => {
		assert.strictEqual(engine.namedFootprint('tqfp32_w7mm_h7mm'), 'The piece "w7mm" of the footprint "tqfp32_w7mm_h7mm" changes nothing beside its other piece, "h7mm": alone it changes the footprint, so another piece sets the same size. Leave one of them out.');
		assert.strictEqual(engine.namedFootprint('soic8_pw0.5mm_bogus3'), 'The piece "bogus3" of the footprint "soic8_pw0.5mm_bogus3" changes nothing, beside its other piece, "pw0.5mm", or alone: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.');
		assert.strictEqual(engine.namedFootprint('soic8_pl1.6mm_pw0.5mm_bogus3'), 'The piece "bogus3" of the footprint "soic8_pl1.6mm_pw0.5mm_bogus3" changes nothing, beside its other pieces, "pl1.6mm", "pw0.5mm", or alone: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.');
		// A name with one piece after the first keeps the words it had.
		assert.strictEqual(engine.namedFootprint('soic8_bogus3'), 'The piece "bogus3" of the footprint "soic8_bogus3" changes nothing: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.');
	});

	test('a header of two rows is numbered across, as real ones and KiCad\'s are, and son counter to the clock (D175)', () => {
		const numbers = (name: string) => pads(name).map(pad => pad.slice(0, 3));
		// Pin 1 at the left of the lower row with its square pad, pin 2 above it, the odd pins along the lower row.
		assert.deepStrictEqual(numbers('pinrow6_rows2'), [['1', -2.54, -1.27], ['2', -2.54, 1.27], ['3', 0, -1.27], ['4', 0, 1.27], ['5', 2.54, -1.27], ['6', 2.54, 1.27]]);
		assert.deepStrictEqual(footprint('pinrow6_rows2').pads.map(pad => pad.round), [0, 0.75, 0.75, 0.75, 0.75, 0.75]);
		// Turned a quarter turn with the clock, it is KiCad's PinHeader_2x03_P2.54mm_Vertical about its middle: pin 1 at the upper left, 2 to its right, 3 under 1.
		const turned = footprint('pinrow6_rows2').pads.map(pad => [pad.pin, ...turnBaseHalfBoardPoint(pad.at, -90).map(millionth)]);
		assert.deepStrictEqual(turned, [['1', -1.27, 2.54], ['2', 1.27, 2.54], ['3', -1.27, 0], ['4', 1.27, 0], ['5', -1.27, -2.54], ['6', 1.27, -2.54]]);
		// The library's other names of the family are numbered so too, and a header of two pins in each of three rows stands as KiCad draws it.
		assert.deepStrictEqual([numbers('pinheader6_rows2'), numbers('headermodule6_rows2')], [numbers('pinrow6_rows2'), numbers('pinrow6_rows2')]);
		assert.deepStrictEqual(numbers('pinrow6_rows3'), [['1', -1.27, 2.54], ['2', 1.27, 2.54], ['3', -1.27, 0], ['4', 1.27, 0], ['5', -1.27, -2.54], ['6', 1.27, -2.54]]);
		assert.deepStrictEqual(numbers('pinrow4_rows2'), [['1', -1.27, -1.27], ['2', -1.27, 1.27], ['3', 1.27, -1.27], ['4', 1.27, 1.27]]);
		// A name that asks for the library's own numbering keeps it; a row of one, and a grid of three rows of three, are as they were.
		assert.deepStrictEqual(numbers('pinrow6_rows2_pinnumbering(columnmajor)'), [['1', -2.54, 1.27], ['2', -2.54, -1.27], ['3', 0, 1.27], ['4', 0, -1.27], ['5', 2.54, 1.27], ['6', 2.54, -1.27]]);
		assert.deepStrictEqual(numbers('pinrow9_rows3').slice(0, 4), [['1', -2.54, 2.54], ['2', 0, 2.54], ['3', 2.54, 2.54], ['4', -2.54, 0]]);
		// SON: the right row counted from its bottom, pin 5 at the lower right and pin 8 beside pin 1; the pad under the package keeps its number.
		assert.deepStrictEqual(numbers('son8'), [['1', -1.4, 0.75], ['2', -1.4, 0.25], ['3', -1.4, -0.25], ['4', -1.4, -0.75], ['5', 1.4, -0.75], ['6', 1.4, -0.25], ['7', 1.4, 0.25], ['8', 1.4, 0.75]]);
		assert.deepStrictEqual(numbers('son8_ep').map(pad => pad[0]), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
		assert.deepStrictEqual(numbers('son8_ep')[8], ['9', 0, 0]);
	});

	test('the library\'s: the chips of two pads, as the makers\' patterns span them', () => {
		assert.deepStrictEqual(pads('0402'), [['1', -0.51, 0, 0.54, 0.64], ['2', 0.51, 0, 0.54, 0.64]]);
		assert.deepStrictEqual(pads('0603'), [['1', -0.825, 0, 0.8, 0.95], ['2', 0.825, 0, 0.8, 0.95]]);
		assert.deepStrictEqual(pads('0805'), [['1', -0.9125, 0, 1.025, 1.4], ['2', 0.9125, 0, 1.025, 1.4]]);
		assert.deepStrictEqual(pads('1206'), [['1', -1.4625, 0, 1.125, 1.75], ['2', 1.4625, 0, 1.125, 1.75]]);
		assert.deepStrictEqual([pads('cap0603'), pads('res0603'), pads('led0603')], [pads('0603'), pads('0603'), pads('0603')]);
	});

	test('the library\'s: the small packages with leads, each with pin 1 at the upper left', () => {
		// Pins 1 and 2 on the left, 3 on the right.
		assert.deepStrictEqual(pads('sot23'), [['1', -1.1375, 0.95, 1.325, 0.6], ['2', -1.1375, -0.95, 1.325, 0.6], ['3', 1.1375, 0, 1.325, 0.6]]);
		// Pin 4 opposite pin 3, pin 5 opposite pin 1, and nothing opposite pin 2.
		assert.deepStrictEqual(pads('sot23_5'), [['1', -1.1375, 0.95, 1.325, 0.6], ['2', -1.1375, 0, 1.325, 0.6], ['3', -1.1375, -0.95, 1.325, 0.6], ['4', 1.1375, -0.95, 1.325, 0.6], ['5', 1.1375, 0.95, 1.325, 0.6]]);
		assert.deepStrictEqual(pads('sot23_6'), twoRows(6, 1, 0.6, 2.6, 0.95));
		// Three leads 2.0 by 1.5 at a pitch of 2.3, and the tab 2.0 by 3.8 as pad 4, 6.3 from them.
		assert.deepStrictEqual(pads('sot223'), [['1', -3.15, 2.3, 2, 1.5], ['2', -3.15, 0, 2, 1.5], ['3', -3.15, -2.3, 2, 1.5], ['4', 3.15, 0, 2, 3.8]]);
		// The outer pads 1.3 by 0.9, 1.5 from the middle one, which is 4.6 long with a head 1.733 wide.
		const sot89 = footprint('sot89');
		assert.deepStrictEqual(sot89.pads.map(pad => [pad.pin, millionth(pad.at[0]), millionth(pad.at[1]), pad.size[0], pad.size[1], pad.corners?.length]), [['1', -1.95, 1.5, 1.3, 0.9, undefined], ['2', -0.3, 0, 4.6, 1.733, 8], ['3', -1.95, -1.5, 1.3, 0.9, undefined]]);
		assert.deepStrictEqual(pads('sod123'), [['1', -1.65, 0, 0.9, 1.2], ['2', 1.65, 0, 0.9, 1.2]]);
		assert.deepStrictEqual(pads('sod323'), [['1', -1.05, 0, 0.6, 0.45], ['2', 1.05, 0, 0.6, 0.45]]);
	});

	test('the library\'s: the parts whose pins go through the board', () => {
		// Holes of 0.8 in pads of 1.6, the pad of pin 1 square, at a pitch of 2.54 on rows 7.62 apart.
		assert.deepStrictEqual(pads('dip8'), twoRows(8, 1.6, 1.6, 7.62, 2.54));
		assert.deepStrictEqual(footprint('dip8').pads.map(pad => [pad.round, pad.drill]), [[0, [0.8, 0.8]], ...Array.from({ length: 7 }, () => [0.8, [0.8, 0.8]])]);
		// Holes of 1.0 in pads of 1.5.
		assert.deepStrictEqual(pads('pinrow4'), [['1', -3.81, 0, 1.5, 1.5], ['2', -1.27, 0, 1.5, 1.5], ['3', 1.27, 0, 1.5, 1.5], ['4', 3.81, 0, 1.5, 1.5]]);
		assert.deepStrictEqual(footprint('pinrow4').pads.map(pad => [pad.round, pad.drill]), [[0, [1, 1]], [0.75, [1, 1]], [0.75, [1, 1]], [0.75, [1, 1]]]);
	});

	test('criterion 12: a name is read whole, and one that is not is an error of the file at the part\'s footprint', () => {
		const error = (name: string) => {
			const reading = readBaseHalfBoard(`{\n"board": 1,\n"outline": { "rect": [30, 20] },\n"parts": [\n{ "name": "U1", "footprint": "${name}", "at": [0, 0] }\n]\n}`, one => engine.footprint(one));
			return reading.errors ?? [];
		};
		const nothing = (piece: string, name: string) => [{ path: 'parts[0].footprint', line: 5, message: `The piece "${piece}" of the footprint "${name}" changes nothing: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.` }];
		// A piece the library does not know, which it passes over.
		assert.deepStrictEqual(error('soic8_bogus3'), nothing('bogus3', 'soic8_bogus3'));
		assert.deepStrictEqual(error('soic8_padlength2mm'), nothing('padlength2mm', 'soic8_padlength2mm'));
		assert.deepStrictEqual(error('0603_bogus3'), nothing('bogus3', '0603_bogus3'));
		// A piece that says what the name has without it: the usual pitch of a row of pins, and a size of BaseHalf's pattern.
		assert.deepStrictEqual(error('pinrow4_p2.54mm'), nothing('p2.54mm', 'pinrow4_p2.54mm'));
		assert.deepStrictEqual(error('soic8_w6.95mm'), nothing('w6.95mm', 'soic8_w6.95mm'));
		// A count the family does not take, and a piece without a name.
		assert.deepStrictEqual(error('ms012_14'), nothing('14', 'ms012_14'));
		assert.deepStrictEqual(error('soic8_5.3'), nothing('5.3', 'soic8_5.3'));
		// A first piece the library reads short.
		assert.deepStrictEqual(error('pinrow2x3'), [{ path: 'parts[0].footprint', line: 5, message: 'The library of footprints reads "pinrow2x3" as "pinrow2" and passes over the rest.' }]);
		assert.deepStrictEqual(error('dip8x'), [{ path: 'parts[0].footprint', line: 5, message: 'The library of footprints reads "dip8x" as "dip8" and passes over the rest.' }]);
		// Names that are read whole: a size that changes, a count after `_`, two rows of pins, a size in millimetres by the metric number.
		for (const name of ['soic8_pw0.5mm', 'sot23_5', 'pinrow6_rows2', 'pinrow6_p2mm', 'res1608_metric', 'pinheader4', 'usbcmidmount']) {
			assert.deepStrictEqual(error(name), [], name);
		}
		// A header of two rows is numbered across, pin 1 at the left of the lower row (D175).
		assert.deepStrictEqual(pads('pinrow6_rows2').map(pad => pad.slice(0, 3)), [['1', -2.54, -1.27], ['2', -2.54, 1.27], ['3', 0, -1.27], ['4', 0, 1.27], ['5', 2.54, -1.27], ['6', 2.54, 1.27]]);
	});

	test('what is said of a name is what a name can change: a size of the file\'s own takes the place of BaseHalf\'s, and such a name is no standard pattern', () => {
		// The wide package of 8 pins by a name of the file's own sizes: each size once in what the library was given, and no source.
		const wide = engine.namedFootprint('soic8_w9.1mm_pl1.9mm') as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual([wide.read, wide.standard, wide.sizes['w'], wide.sizes['pl'], wide.sizes['pw']], ['soic8_pw0.6mm_w9.1mm_pl1.9mm', undefined, 9.1, 1.9, 0.6]);
		assert.deepStrictEqual(pads('soic8_w9.1mm_pl1.9mm'), twoRows(8, 1.9, 0.6, 7.2, 1.27));
		// The sizes of a name are the count of pins and what a piece after "_" changes of the pads, holes, lines, and body.
		const header = engine.namedFootprint('pinrow2') as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual([header.sizes['num_pins'], header.sizes['p'], header.sizes['od'], header.sizes['rows']], [2, 2.54, 1.5, 1]);
		// What the library names and no name changes is not among them, and neither is what changes only the text that BaseHalf leaves out.
		assert.deepStrictEqual(['rightangle', 'male', 'female', 'nopinlabels', 'pinlabelorthogonal'].filter(key => header.sizes[key] !== undefined), []);
		// So what the list of families says a name may change is what a name of the family says of itself.
		const family = engine.footprints().families.find(one => one.family === 'pinrow')!;
		const example = engine.namedFootprint(family.example!) as IBaseHalfBoardNamedFootprint;
		assert.deepStrictEqual(Object.keys(family.pieces), Object.keys(example.sizes).filter(key => key !== 'num_pins'));
		// A piece that changes only what is left out changes nothing of the footprint, and is refused as every such piece is.
		assert.strictEqual(engine.namedFootprint('pinrow2_nopinlabels'), 'The piece "nopinlabels" of the footprint "pinrow2_nopinlabels" changes nothing: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.');
	});

	test('every family the library names has an example the engine reads, or none, and no example passes with a piece that is not read', () => {
		const list = engine.footprints();
		assert.strictEqual(list.families.length, 106);
		for (const family of list.families) {
			if (family.example === undefined) {
				continue;
			}
			assert.ok(typeof engine.footprint(family.example) !== 'string', family.example);
			// A piece that is not read is refused: by the library itself in the few families that hold a name against their own sizes, and by the engine in the rest.
			assert.strictEqual(typeof engine.footprint(`${family.example}_bogus3`), 'string', `${family.example}_bogus3`);
			// Each piece that is listed changes the footprint when it is changed: the engine reads it, or refuses the pads of two pins it
			// moved onto each other (D191), as a pad of `crystal4` 1.5 times as high meets the pad above it.
			for (const [piece, value] of Object.entries(family.pieces)) {
				const changed = typeof value === 'number' ? [`${piece}${value === 0 ? 1 : Number((Math.abs(value) * 1.5).toFixed(6))}mm`, `${piece}${Math.round(value) + 1}`] : [piece];
				assert.ok(changed.some(one => {
					const read = engine.footprint(`${family.example}_${one}`);
					return typeof read !== 'string' || / meet, which joins the two pins /.test(read);
				}), `${family.example}_${piece}`);
			}
		}
	});

	test('what a footprint is: its pads, where pin 1 is, the pitch, and the two boxes', () => {
		assert.deepStrictEqual(describeBaseHalfBoardFootprint(footprint('sot223')), {
			pads: [
				{ pin: '1', at: [-3.15, 2.3], size: [2, 1.5], round: 0.1875 },
				{ pin: '2', at: [-3.15, 0], size: [2, 1.5], round: 0.1875 },
				{ pin: '3', at: [-3.15, -2.3], size: [2, 1.5], round: 0.1875 },
				{ pin: '4', at: [3.15, 0], size: [2, 3.8], round: 0.25 }
			],
			holes: [], pin1: [-3.15, 2.3], pitch: 2.3, padBox: [-4.15, -3.05, 4.15, 3.05], place: [-4.4, -3.6, 4.4, 3.6], overEdge: false
		});
		// A socket for the board's edge: holes without copper, slots in its shell's pads, and a place that reaches beyond its pads.
		const socket = describeBaseHalfBoardFootprint(footprint('usbcmidmount'));
		assert.deepStrictEqual([socket.overEdge, socket.holes.length, socket.pads[0].drill, socket.pitch], [true, 2, [0.6, 1.5], 0.5]);
		// A chip of two pads has no pitch; its pad 1 is the left one.
		assert.deepStrictEqual([describeBaseHalfBoardFootprint(footprint('0603')).pitch, describeBaseHalfBoardFootprint(footprint('0603')).pin1], [undefined, [-0.825, 0]]);
	});

	test('the pad the library\'s lines mark, which is read as a light\'s or a diode\'s cathode (boards, "Footprints by name", D171)', () => {
		const marked = (names: readonly string[]) => names.map(name => baseHalfBoardMarkedPin(footprint(name), '1', '2') ?? 'neither');
		assert.deepStrictEqual({
			chips: marked(['0402', '0603', '0805', '1206', 'cap0805', 'diode0603']),
			diodes: marked(['sod323', 'sod523', 'sma', 'smb']),
			lights: marked(['led0402', 'led0603', 'led0805', 'led1206', 'led2835']),
			neither: marked(['res0603', 'sod123'])
		}, {
			chips: ['1', '1', '1', '1', '1', '1'],
			diodes: ['1', '1', '1', '1'],
			lights: ['2', '2', '2', '2', '1'],
			neither: ['neither', 'neither']
		});
	});
});
