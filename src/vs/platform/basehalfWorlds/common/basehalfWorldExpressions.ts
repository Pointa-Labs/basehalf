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

/** An expression parsed, which works its value out from the parameters by the steps of the evaluator, in their order. */
type Compiled = (parameter: (name: string) => number | undefined) => number;

/**
 * The expressions parsed before, by their texts (D192): a run of a world
 * works its senses and its trails out again at each move of a joint, many
 * thousand times a second, and an expression is parsed once. A text that
 * does not parse is kept as none, and the evaluator says why of it.
 */
const parsed = new Map<string, Compiled | null>();
/** How many texts are kept parsed; one beyond them is parsed each time it is worked out. */
const PARSED_MOST = 10_000;

/** An expression of a well-formed text, or nothing where the text has an error that parsing finds. */
function compile(text: string): Compiled | undefined {
	let tokens: Token[];
	try {
		tokens = tokenize(text);
	} catch {
		return undefined;
	}
	if (tokens.length === 0) {
		return undefined;
	}
	let position = 0;
	let wrong = false;
	const none: Compiled = () => 0;
	const peekSymbol = (): string | undefined => {
		const token = tokens[position];
		return token?.kind === 'symbol' ? token.symbol : undefined;
	};
	const expect = (symbol: string): void => {
		if (peekSymbol() !== symbol) {
			wrong = true;
			return;
		}
		position++;
	};
	const primary = (): Compiled => {
		const token = tokens[position];
		if (!token) {
			wrong = true;
			return none;
		}
		position++;
		if (token.kind === 'number') {
			const value = token.value;
			return () => value;
		}
		if (token.kind === 'symbol') {
			if (token.symbol === '(') {
				const inner = sum();
				expect(')');
				return inner;
			}
			if (token.symbol === '-') {
				const inner = primary();
				return parameter => -inner(parameter);
			}
			if (token.symbol === '+') {
				return primary();
			}
			wrong = true;
			return none;
		}
		if (token.name === 'pi') {
			return () => Math.PI;
		}
		if (Object.hasOwn(FUNCTIONS, token.name)) {
			const fn = FUNCTIONS[token.name];
			expect('(');
			const values: Compiled[] = [sum()];
			while (peekSymbol() === ',') {
				position++;
				values.push(sum());
			}
			expect(')');
			if (fn.count !== undefined && values.length !== fn.count) {
				wrong = true;
				return none;
			}
			return parameter => fn.apply(values.map(value => value(parameter)));
		}
		const name = token.name;
		return parameter => {
			const value = parameter(name);
			if (value === undefined) {
				throw new BaseHalfWorldExpressionError(`no parameter is named "${name}"`);
			}
			return value;
		};
	};
	const product = (): Compiled => {
		let value = primary();
		for (; ;) {
			const symbol = peekSymbol();
			if (symbol === '*') {
				position++;
				const left = value, right = primary();
				value = parameter => left(parameter) * right(parameter);
			} else if (symbol === '/') {
				position++;
				const left = value, right = primary();
				value = parameter => {
					const dividend = left(parameter);
					const divisor = right(parameter);
					if (divisor === 0) {
						throw new BaseHalfWorldExpressionError('the expression divides by 0');
					}
					return dividend / divisor;
				};
			} else {
				return value;
			}
		}
	};
	function sum(): Compiled {
		let value = product();
		for (; ;) {
			const symbol = peekSymbol();
			if (symbol === '+') {
				position++;
				const left = value, right = product();
				value = parameter => left(parameter) + right(parameter);
			} else if (symbol === '-') {
				position++;
				const left = value, right = product();
				value = parameter => left(parameter) - right(parameter);
			} else {
				return value;
			}
		}
	}
	const whole = sum();
	return wrong || position < tokens.length ? undefined : whole;
}

/**
 * Works out an expression. `parameter` gives the value of a parameter, or
 * `undefined` for a name that is none.
 */
export function evaluateBaseHalfWorldExpression(text: string, parameter: (name: string) => number | undefined): number {
	let known = parsed.get(text);
	if (known === undefined) {
		known = compile(text) ?? null;
		if (parsed.size < PARSED_MOST) {
			parsed.set(text, known);
		}
	}
	if (known) {
		const value = known(parameter);
		if (!Number.isFinite(value)) {
			throw new BaseHalfWorldExpressionError('the expression has no finite value');
		}
		return value;
	}
	return evaluateBaseHalfWorldExpressionParsing(text, parameter);
}

/**
 * Works out an expression while it parses it, which says where a text that
 * does not parse goes wrong. It is how every expression was worked out
 * before D192, and the tests hold the expressions kept parsed to it, value
 * for value and error for error.
 */
export function evaluateBaseHalfWorldExpressionParsing(text: string, parameter: (name: string) => number | undefined): number {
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
/** Each condition's text split at its comparisons, as it was first split (D192). */
const splitConditions = new Map<string, readonly string[]>();

/**
 * Works out a condition: two expressions with `<`, `<=`, `>`, or `>=`
 * between them, or three with two of them, as `10 <= x <= 12`, each of
 * which must hold. `parameter` gives the value of a parameter, as for an
 * expression.
 */
export function evaluateBaseHalfWorldCondition(text: string, parameter: (name: string) => number | undefined): boolean {
	let pieces = splitConditions.get(text);
	if (!pieces) {
		pieces = text.split(COMPARISON);
		if (splitConditions.size < PARSED_MOST) {
			splitConditions.set(text, pieces);
		}
	}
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

/**
 * The numbers of a request's `set` (D195): each a number, or an expression
 * of numbers in quotes, as "0.5 - 0.1 * sin(5)", worked out as a file's are;
 * the words of what is wrong where the field is no such object.
 */
export function baseHalfWorldSetNumbers(field: unknown): { readonly set: Map<string, number>; readonly wrong?: undefined } | { readonly set?: undefined; readonly wrong: string } {
	const entries = typeof field === 'object' && field !== null && !Array.isArray(field) ? Object.entries(field) : [];
	if (entries.length === 0) {
		return { wrong: '' };
	}
	const set = new Map<string, number>();
	for (const [name, value] of entries) {
		if (typeof value === 'number' && Number.isFinite(value)) {
			set.set(name, value);
			continue;
		}
		if (typeof value !== 'string') {
			return { wrong: '' };
		}
		try {
			set.set(name, evaluateBaseHalfWorldExpression(value, () => undefined));
		} catch (error) {
			if (!(error instanceof BaseHalfWorldExpressionError)) {
				throw error;
			}
			return { wrong: ` "${value}" of "${name}" cannot be worked out: ${error.message}; an expression of "set" is of numbers alone.` };
		}
	}
	return { set };
}
