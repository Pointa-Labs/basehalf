/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldExpressionError, evaluateBaseHalfWorldCondition, evaluateBaseHalfWorldExpression, evaluateBaseHalfWorldExpressionParsing } from '../../common/basehalfWorldExpressions.js';

/**
 * The expressions of a world, each parsed once and kept (D192): an
 * expression worked out the first time and again from what was kept has the
 * value, or the error, that working it out while parsing it gives, for texts
 * drawn at random from the grammar of docs/specs/worlds.md and the same texts
 * with a character taken out or put in.
 */
suite('BaseHalf worlds: expressions parsed once (D192)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const values: Readonly<Record<string, number>> = { a: 2, b: -3.5, speed: 0, big: 1e308 };
	const parameter = (name: string) => values[name];
	/** What working a text out gives: its value, or its error's message and whether it is an error of the expression. */
	const outcome = (work: () => number | boolean): { readonly kind: 'value'; readonly value: number | boolean } | { readonly kind: 'error'; readonly error: string; readonly ofTheExpression: boolean } => {
		try {
			return { kind: 'value', value: work() };
		} catch (error) {
			return { kind: 'error', error: (error as Error).message, ofTheExpression: error instanceof BaseHalfWorldExpressionError };
		}
	};

	test('a text worked out at once and from what was kept gives what working it out while parsing it gives, value for value and error for error', () => {
		let seed = 23;
		const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)];
		const atom = (depth: number): string => {
			const kind = Math.floor(next() * (depth > 3 ? 4 : 8));
			switch (kind) {
				case 0: return pick(['0', '1', '2.5', '.5', '1e3', '7', '12.25', '3E-2']);
				case 1: return pick(['a', 'b', 'speed', 'big', 'unknown']);
				case 2: return 'pi';
				case 3: return `${pick(['-', '+'])}${atom(depth + 1)}`;
				case 4: return `(${expression(depth + 1)})`;
				case 5: return `${pick(['abs', 'sqrt', 'sin', 'cos', 'tan'])}(${expression(depth + 1)}${next() < 0.15 ? `, ${expression(depth + 1)}` : ''})`;
				case 6: return `${pick(['min', 'max'])}(${Array.from({ length: 1 + Math.floor(next() * 3) }, () => expression(depth + 1)).join(', ')})`;
				default: return `${expression(depth + 1)} / ${pick(['0', '(a - a)', 'speed', 'a', '4'])}`;
			}
		};
		const expression = (depth: number): string => {
			let text = atom(depth);
			const terms = Math.floor(next() * 3);
			for (let term = 0; term < terms; term++) {
				text += ` ${pick(['+', '-', '*', '/'])} ${atom(depth + 1)}`;
			}
			return text;
		};
		const kinds = new Map<string, number>();
		for (let drawn = 0; drawn < 3000; drawn++) {
			let text = expression(0);
			// A third of the texts with a character taken out or put in, which most often makes them wrong.
			const change = next();
			if (change < 0.15) {
				const at = Math.floor(next() * text.length);
				text = text.slice(0, at) + text.slice(at + 1);
			} else if (change < 0.3) {
				const at = Math.floor(next() * (text.length + 1));
				text = text.slice(0, at) + pick(['(', ')', ',', '*', 'x', '#', ' ', '1']) + text.slice(at);
			}
			const parsing = outcome(() => evaluateBaseHalfWorldExpressionParsing(text, parameter));
			assert.deepStrictEqual(outcome(() => evaluateBaseHalfWorldExpression(text, parameter)), parsing, text);
			assert.deepStrictEqual(outcome(() => evaluateBaseHalfWorldExpression(text, parameter)), parsing, `${text}, again`);
			const kind = parsing.kind === 'value' ? 'a value' : parsing.error.replace(/".*"/, '"…"');
			kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
		}
		// The texts reach values and each kind of error.
		for (const kind of ['a value', 'no parameter is named "…"', 'the expression divides by 0', 'the expression has no finite value', '"…" is missing', '"…" is not expected here', '"…" takes one value', 'the expression ends too soon', '"…" is not part of an expression']) {
			assert.ok((kinds.get(kind) ?? 0) > 0, `no text gave ${kind}: ${JSON.stringify([...kinds])}`);
		}
	});

	test('a condition worked out at once and from what was kept gives the same', () => {
		for (const text of ['a <= 2', '1 < a < 3', 'b > a', 'speed >= 0', '2 < a', 'a', 'a < b < c', 'a < b < 1 < 2', 'unknown > 1', 'a / speed > 1']) {
			const first = outcome(() => evaluateBaseHalfWorldCondition(text, parameter));
			assert.deepStrictEqual(outcome(() => evaluateBaseHalfWorldCondition(text, parameter)), first, text);
		}
		assert.deepStrictEqual(['a <= 2', '1 < a < 3', 'b > a'].map(text => evaluateBaseHalfWorldCondition(text, parameter)), [true, true, false]);
	});
});
