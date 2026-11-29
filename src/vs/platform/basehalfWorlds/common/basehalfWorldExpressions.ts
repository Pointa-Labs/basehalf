/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The expressions a number of a world file may be written as: parameters,
 * numbers, `+ - * /`, parentheses, a few functions, and `pi`
 * (docs/specs/worlds.md, "The world file"). Angles are degrees. This module
 * imports nothing.
 */

const FUNCTIONS: Readonly<Record<string, { readonly count: number | undefined; readonly apply: (values: readonly number[]) => number }>> = {
	min: { count: undefined, apply: values => Math.min(...values) },
	max: { count: undefined, apply: values => Math.max(...values) },
	abs: { count: 1, apply: values => Math.abs(values[0]) },
	sqrt: { count: 1, apply: values => Math.sqrt(values[0]) },
	sin: { count: 1, apply: values => Math.sin(values[0] * Math.PI / 180) },
	cos: { count: 1, apply: values => Math.cos(values[0] * Math.PI / 180) },
	tan: { count: 1, apply: values => Math.tan(values[0] * Math.PI / 180) }
};

/** What a parameter's name is: letters, digits, and `_`, not starting with a digit, so that `a-b` is a subtraction. */
export const BASEHALF_WORLD_PARAMETER_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** The names an expression keeps for itself, which no parameter may take. */
export const BASEHALF_WORLD_RESERVED_NAMES: readonly string[] = [...Object.keys(FUNCTIONS), 'pi'];

/** An expression that cannot be worked out, in words for the file's author. */
export class BaseHalfWorldExpressionError extends Error { }

type Token =
	| { readonly kind: 'number'; readonly value: number }
	| { readonly kind: 'name'; readonly name: string }
	| { readonly kind: 'symbol'; readonly symbol: '+' | '-' | '*' | '/' | '(' | ')' | ',' };

function tokenize(text: string): Token[] {
	const tokens: Token[] = [];
	let index = 0;
	while (index < text.length) {
		const char = text[index];
		if (char === ' ' || char === '\t') {
			index++;
			continue;
		}
		const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(text.slice(index));
		if (number) {
			tokens.push({ kind: 'number', value: Number(number[0]) });
			index += number[0].length;
			continue;
		}
		const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(index));
		if (name) {
			tokens.push({ kind: 'name', name: name[0] });
			index += name[0].length;
			continue;
		}
		if (char === '+' || char === '-' || char === '*' || char === '/' || char === '(' || char === ')' || char === ',') {
			tokens.push({ kind: 'symbol', symbol: char });
			index++;
			continue;
		}
		throw new BaseHalfWorldExpressionError(`"${char}" is not part of an expression`);
	}
	return tokens;
}

/**
 * Works out an expression. `parameter` gives the value of a parameter, or
 * `undefined` for a name that is none.
 */
export function evaluateBaseHalfWorldExpression(text: string, parameter: (name: string) => number | undefined): number {
	const tokens = tokenize(text);
	if (tokens.length === 0) {
		throw new BaseHalfWorldExpressionError('the expression is empty');
	}
	let position = 0;

	const peekSymbol = (): string | undefined => {
		const token = tokens[position];
		return token?.kind === 'symbol' ? token.symbol : undefined;
	};
	const expect = (symbol: string): void => {
		if (peekSymbol() !== symbol) {
			throw new BaseHalfWorldExpressionError(`"${symbol}" is missing`);
		}
		position++;
	};

	const primary = (): number => {
		const token = tokens[position];
		if (!token) {
			throw new BaseHalfWorldExpressionError('the expression ends too soon');
		}
		position++;
		if (token.kind === 'number') {
			return token.value;
		}
		if (token.kind === 'symbol') {
			if (token.symbol === '(') {
				const value = sum();
				expect(')');
				return value;
			}
			if (token.symbol === '-') {
				return -primary();
			}
			if (token.symbol === '+') {
				return primary();
			}
			throw new BaseHalfWorldExpressionError(`"${token.symbol}" is not expected here`);
		}
		if (token.name === 'pi') {
			return Math.PI;
		}
		if (Object.hasOwn(FUNCTIONS, token.name)) {
			const fn = FUNCTIONS[token.name];
			expect('(');
			const values: number[] = [sum()];
			while (peekSymbol() === ',') {
				position++;
				values.push(sum());
			}
			expect(')');
			if (fn.count !== undefined && values.length !== fn.count) {
				throw new BaseHalfWorldExpressionError(`"${token.name}" takes ${fn.count === 1 ? 'one value' : `${fn.count} values`}`);
			}
			return fn.apply(values);
		}
		const value = parameter(token.name);
		if (value === undefined) {
			throw new BaseHalfWorldExpressionError(`no parameter is named "${token.name}"`);
		}
		return value;
	};

	const product = (): number => {
		let value = primary();
		for (; ;) {
			const symbol = peekSymbol();
			if (symbol === '*') {
				position++;
				value *= primary();
			} else if (symbol === '/') {
				position++;
				const divisor = primary();
				if (divisor === 0) {
					throw new BaseHalfWorldExpressionError('the expression divides by 0');
				}
				value /= divisor;
			} else {
				return value;
			}
		}
	};

	function sum(): number {
		let value = product();
		for (; ;) {
			const symbol = peekSymbol();
			if (symbol === '+') {
				position++;
				value += product();
			} else if (symbol === '-') {
				position++;
				value -= product();
			} else {
				return value;
			}
		}
	}

	const value = sum();
	if (position < tokens.length) {
		const rest = tokens[position];
		throw new BaseHalfWorldExpressionError(`"${rest.kind === 'number' ? rest.value : rest.kind === 'name' ? rest.name : rest.symbol}" is not expected here`);
	}
	if (!Number.isFinite(value)) {
		throw new BaseHalfWorldExpressionError('the expression has no finite value');
	}
	return value;
}

/** The comparisons a condition is made of (docs/specs/world-running.md, "Senses"). */
const COMPARISON = /(<=|>=|<|>)/;

/**
 * Works out a condition: two expressions with `<`, `<=`, `>`, or `>=`
 * between them, or three with two of them, as `10 <= x <= 12`, each of
 * which must hold. `parameter` gives the value of a parameter, as for an
 * expression.
 */
export function evaluateBaseHalfWorldCondition(text: string, parameter: (name: string) => number | undefined): boolean {
	const pieces = text.split(COMPARISON);
	if (pieces.length !== 3 && pieces.length !== 5) {
		throw new BaseHalfWorldExpressionError(pieces.length === 1
			? 'a condition compares two values, as "x <= 0.2", or three, as "10 <= x <= 12"'
			: 'a condition compares two values, or three with two comparisons, and no more');
	}
	const values = pieces.filter((_, index) => index % 2 === 0).map(piece => evaluateBaseHalfWorldExpression(piece, parameter));
	for (let at = 1; at < pieces.length; at += 2) {
		const a = values[(at - 1) / 2], b = values[(at + 1) / 2];
		const holds = pieces[at] === '<' ? a < b : pieces[at] === '<=' ? a <= b : pieces[at] === '>' ? a > b : a >= b;
		if (!holds) {
			return false;
		}
	}
	return true;
}

/** The names an expression or a condition reads: its parameters, without the functions and `pi`. A name in a number's power of ten is none. */
export function baseHalfWorldExpressionNames(text: string): readonly string[] {
	const names = new Set<string>();
	for (const found of text.matchAll(/(?<![0-9.A-Za-z_])[A-Za-z_][A-Za-z0-9_]*/g)) {
		if (!BASEHALF_WORLD_RESERVED_NAMES.includes(found[0])) {
			names.add(found[0]);
		}
	}
	return [...names];
}
