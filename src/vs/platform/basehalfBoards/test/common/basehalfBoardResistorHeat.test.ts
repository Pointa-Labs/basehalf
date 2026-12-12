/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardJunctions, baseHalfBoardThermalImpedance } from '../../common/basehalfBoardJunction.js';
import { BASEHALF_BOARD_RESISTOR_NETWORKS } from '../../common/basehalfBoardRatings.js';

/**
 * A chip resistor's film follows its heat over time (docs/specs/board-running.md,
 * "A resistor's heat over time", D242): its size's curve of a single pulse,
 * the most power a pulse of each time may have, gives its film's rise after
 * that time over its rise for good as its rated power over that power; a
 * pulse within the curve is no finding, and a heat above its rating is over
 * it from the time its film passes what its rating keeps it at.
 */
suite('BaseHalf boards: a resistor\'s film follows its heat over time (D242)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const network = (size: string) => BASEHALF_BOARD_RESISTOR_NETWORKS.find(([each]) => each === size)![1];

	test('each size\'s network meets the points of Vishay\'s curve of a single pulse at each decade from 1 us to 100 s', () => {
		// Document 20035, p. 5, "Single Pulse", in watts, against its rated power at 70 degrees: each within 1.5 percent of its rated
		// power over the pulse's.
		const curves: Record<string, readonly [number, readonly number[]]> = {
			'0402': [0.063, [21, 9, 3.5, 1.25, 0.45, 0.18, 0.09, 0.07, 0.063]],
			'0603': [0.1, [45, 20, 8.8, 2.6, 0.9, 0.34, 0.17, 0.11, 0.1]],
			'0805': [0.125, [68, 30, 12, 4, 1.5, 0.5, 0.25, 0.14, 0.125]],
			'1206': [0.25, [120, 58, 22, 7.5, 2.79, 0.9, 0.4, 0.28, 0.25]],
			'2512': [1, [457, 228, 84.5, 30, 10, 3.7, 1.81, 1.1, 1]]
		};
		for (const [size, [rated, points]] of Object.entries(curves)) {
			const figures = { thermal: 1, network: network(size), junction: 1 };
			points.forEach((most, decade) => {
				const share = baseHalfBoardThermalImpedance(figures, 10 ** (decade - 6)), wanted = rated / most;
				assert.ok(Math.abs(share - wanted) <= 0.015 * wanted, `${size} at ${10 ** (decade - 6)} s: ${share} against ${wanted}`);
			});
			assert.strictEqual(Number(network(size).reduce((sum, [, share]) => sum + share, 0).toFixed(9)), 1, size);
		}
	});

	test('a pulse within its size\'s curve is no finding, and one above it passes from its time', () => {
		// A 0603 of 0.1 W, its film 85 degrees above its 70 at its rating, 850 degrees a watt for good. 2 W for 1 ms, within the curve's
		// 2.6 W: its network reaches 0.0385 by then, 2 x 0.0385 = 0.077 of its rating's rise, the film at 70 + 850 x 0.077 = 135 degrees;
		// with 0.05 W after, it settles toward 112.5, at 108.7 10 s on, and nothing lasts past its rating.
		const films = new BaseHalfBoardJunctions(new Map([['R1', { thermal: 850, network: network('0603'), junction: 155 }]]), 70);
		assert.strictEqual(films.follow('R1', 2, 0.001), undefined);
		assert.strictEqual(Number(films.celsius('R1').toFixed(1)), 135.4);
		assert.strictEqual(films.follow('R1', 0.05, 10.001), undefined);
		assert.strictEqual(Number(films.celsius('R1').toFixed(1)), 108.7);
		// Its mean over the run, (2 x 0.001 + 0.05 x 10) / 10.001 = 0.0502 W, is within its rating.
		assert.strictEqual(Number(films.mean('R1')!.watts.toFixed(4)), 0.0502);
		// 3 W, above the curve's 2.6 W at 1 ms: it passes where its network reaches 0.1 / 3 = 0.0333, at 0.79 ms.
		const hot = new BaseHalfBoardJunctions(new Map([['R1', { thermal: 850, network: network('0603'), junction: 155 }]]), 70);
		assert.strictEqual(Number(hot.follow('R1', 3, 0.001)!.toFixed(7)), 0.0007935);
	});
});
