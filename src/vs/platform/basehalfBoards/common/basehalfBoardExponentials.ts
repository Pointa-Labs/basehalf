/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A quantity of a state of a board's circuit as the law gives it (D256): in
 * a state, what each capacitor and winding drives is a sum of exponentials of
 * the time since the state began, from its group's modes (D211), and so is
 * each node's voltage and each element's current, which are linear in the
 * drives. A product of two such sums is one too, so a resistor's heat, the
 * square of the voltage across it over its resistance, is a sum of
 * exponentials whose integral over a span, and whose answer through a lag of
 * a time constant, are closed forms: worked out at once, the same however
 * often they are asked, where a rule of pieces would ask the state at each
 * of its points.
 *
 * f(t) = constant + Re sum_i c_i e^(r_i t), with c_i and r_i complex.
 */
export interface IBaseHalfBoardExponentials {
	readonly constant: number;
	/** Each term's coefficient, its real and imaginary part. */
	readonly re: Float64Array;
	readonly im: Float64Array;
	/** Each term's rate, in 1/s, its real and imaginary part. */
	readonly rateRe: Float64Array;
	readonly rateIm: Float64Array;
}

/** A constant. */
export function baseHalfBoardConstant(value: number): IBaseHalfBoardExponentials {
	return { constant: value, re: new Float64Array(0), im: new Float64Array(0), rateRe: new Float64Array(0), rateIm: new Float64Array(0) };
}

/** Builds a sum from its constant and its terms, dropping those whose coefficient is zero. */
export class BaseHalfBoardExponentialsBuilder {
	private readonly re: number[] = [];
	private readonly im: number[] = [];
	private readonly rateRe: number[] = [];
	private readonly rateIm: number[] = [];

	constructor(private constant = 0) { }

	addConstant(value: number): void {
		this.constant += value;
	}

	/** Adds c e^(r t), merged into a term of the same rate where there is one. */
	add(re: number, im: number, rateRe: number, rateIm: number): void {
		if (re === 0 && im === 0) {
			return;
		}
		for (let i = 0; i < this.re.length; i++) {
			if (this.rateRe[i] === rateRe && this.rateIm[i] === rateIm) {
				this.re[i] += re;
				this.im[i] += im;
				return;
			}
		}
		this.re.push(re);
		this.im.push(im);
		this.rateRe.push(rateRe);
		this.rateIm.push(rateIm);
	}

	/** Adds c e^(r t) as a term of its own, as a product does, whose terms are summed where they are used. */
	push(re: number, im: number, rateRe: number, rateIm: number): void {
		if (re === 0 && im === 0) {
			return;
		}
		this.re.push(re);
		this.im.push(im);
		this.rateRe.push(rateRe);
		this.rateIm.push(rateIm);
	}

	/** Adds a sum times a factor. */
	addScaled(sum: IBaseHalfBoardExponentials, factor: number): void {
		if (factor === 0) {
			return;
		}
		this.constant += sum.constant * factor;
		for (let i = 0; i < sum.re.length; i++) {
			this.add(sum.re[i] * factor, sum.im[i] * factor, sum.rateRe[i], sum.rateIm[i]);
		}
	}

	build(): IBaseHalfBoardExponentials {
		return { constant: this.constant, re: Float64Array.from(this.re), im: Float64Array.from(this.im), rateRe: Float64Array.from(this.rateRe), rateIm: Float64Array.from(this.rateIm) };
	}
}

/** Its value at a time. */
export function baseHalfBoardExponentialsAt(f: IBaseHalfBoardExponentials, t: number): number {
	let sum = f.constant;
	for (let i = 0; i < f.re.length; i++) {
		const magnitude = Math.exp(f.rateRe[i] * t), turn = f.rateIm[i] * t;
		sum += turn === 0 ? f.re[i] * magnitude : magnitude * (f.re[i] * Math.cos(turn) - f.im[i] * Math.sin(turn));
	}
	return sum;
}

/**
 * The product of two sums. Re(a) Re(b) is half Re(a b) and half Re(a b*), so
 * the product of a term of each is two terms, at the sum of their rates and
 * at the sum of the one's rate and the other's conjugate.
 */
export function baseHalfBoardExponentialsProduct(a: IBaseHalfBoardExponentials, b: IBaseHalfBoardExponentials): IBaseHalfBoardExponentials {
	const out = new BaseHalfBoardExponentialsBuilder(a.constant * b.constant);
	for (let i = 0; i < a.re.length; i++) {
		out.push(a.re[i] * b.constant, a.im[i] * b.constant, a.rateRe[i], a.rateIm[i]);
	}
	for (let j = 0; j < b.re.length; j++) {
		out.push(b.re[j] * a.constant, b.im[j] * a.constant, b.rateRe[j], b.rateIm[j]);
	}
	for (let i = 0; i < a.re.length; i++) {
		for (let j = 0; j < b.re.length; j++) {
			const ar = a.re[i], ai = a.im[i], br = b.re[j], bi = b.im[j];
			// Half of a b, at r_a + r_b.
			out.push((ar * br - ai * bi) / 2, (ar * bi + ai * br) / 2, a.rateRe[i] + b.rateRe[j], a.rateIm[i] + b.rateIm[j]);
			// Half of a b*, at r_a + r_b*.
			out.push((ar * br + ai * bi) / 2, (ai * br - ar * bi) / 2, a.rateRe[i] + b.rateRe[j], a.rateIm[i] - b.rateIm[j]);
		}
	}
	return out.build();
}

/** (e^z - 1) / z of a complex z, written into `into` as [re, im], exact near zero as well. */
function phi(zr: number, zi: number, into: Float64Array): void {
	const size = Math.hypot(zr, zi);
	if (size < 1e-4) {
		// 1 + z/2 + z^2/6 + z^3/24, past which the next term is below a part in 10^17.
		const z2r = zr * zr - zi * zi, z2i = 2 * zr * zi;
		const z3r = z2r * zr - z2i * zi, z3i = z2r * zi + z2i * zr;
		into[0] = 1 + zr / 2 + z2r / 6 + z3r / 24;
		into[1] = zi / 2 + z2i / 6 + z3i / 24;
		return;
	}
	// e^z - 1 = expm1(x) cos y - 2 sin^2(y/2) + i e^x sin y, without the loss of subtracting one near zero.
	const half = Math.sin(zi / 2);
	const nr = Math.expm1(zr) * Math.cos(zi) - 2 * half * half;
	const ni = Math.exp(zr) * Math.sin(zi);
	const d = zr * zr + zi * zi;
	into[0] = (nr * zr + ni * zi) / d;
	into[1] = (ni * zr - nr * zi) / d;
}

const scratch = new Float64Array(2);

/** Its integral from a to b. */
export function baseHalfBoardExponentialsIntegral(f: IBaseHalfBoardExponentials, a: number, b: number): number {
	const span = b - a;
	if (!(span > 0)) {
		return 0;
	}
	let sum = f.constant * span;
	for (let i = 0; i < f.re.length; i++) {
		// c e^(r a) (e^(r span) - 1) / r = c e^(r a) span phi(r span).
		const rr = f.rateRe[i], ri = f.rateIm[i];
		phi(rr * span, ri * span, scratch);
		const magnitude = Math.exp(rr * a), turn = ri * a;
		const er = magnitude * Math.cos(turn), ei = magnitude * Math.sin(turn);
		const cr = f.re[i] * er - f.im[i] * ei, ci = f.re[i] * ei + f.im[i] * er;
		sum += span * (cr * scratch[0] - ci * scratch[1]);
	}
	return sum;
}

/**
 * Its answer through a lag of a time constant from a to b, the integral of
 * f(s) e^(-(b - s)/tau) / tau: what a first order lag that stood at nothing at
 * a holds at b, for each unit it is driven by.
 */
export function baseHalfBoardExponentialsLagged(f: IBaseHalfBoardExponentials, tau: number, a: number, b: number): number {
	const span = b - a;
	if (!(span > 0)) {
		return 0;
	}
	const decay = Math.exp(-span / tau);
	// The constant: 1 - e^(-span/tau).
	let sum = -f.constant * Math.expm1(-span / tau);
	for (let i = 0; i < f.re.length; i++) {
		// With z = r + 1/tau, c e^(r b) span phi(-z span) / tau, or, the same where z's real part is below 0,
		// c e^(r a) e^(-span/tau) span phi(z span) / tau: each with nothing that grows past what a double holds.
		const zr = f.rateRe[i] + 1 / tau, zi = f.rateIm[i];
		const fromEnd = zr >= 0;
		phi(fromEnd ? -zr * span : zr * span, fromEnd ? -zi * span : zi * span, scratch);
		const at = fromEnd ? b : a;
		const magnitude = Math.exp(f.rateRe[i] * at), turn = f.rateIm[i] * at;
		const er = magnitude * Math.cos(turn), ei = magnitude * Math.sin(turn);
		const cr = f.re[i] * er - f.im[i] * ei, ci = f.re[i] * ei + f.im[i] * er;
		sum += (fromEnd ? 1 : decay) * span / tau * (cr * scratch[0] - ci * scratch[1]);
	}
	return sum;
}

/** The most its size can be from a to b: its constant's and each term's at the larger of its sizes at the two ends. */
export function baseHalfBoardExponentialsBound(f: IBaseHalfBoardExponentials, a: number, b: number): number {
	let sum = Math.abs(f.constant);
	for (let i = 0; i < f.re.length; i++) {
		sum += Math.hypot(f.re[i], f.im[i]) * Math.exp(Math.max(f.rateRe[i] * a, f.rateRe[i] * b));
	}
	return sum;
}

/** The most its slope's size can be from a to b: each term's coefficient times its rate's size, at the larger of its sizes at the two ends. */
export function baseHalfBoardExponentialsSlopeBound(f: IBaseHalfBoardExponentials, a: number, b: number): number {
	let sum = 0;
	for (let i = 0; i < f.re.length; i++) {
		sum += Math.hypot(f.re[i], f.im[i]) * Math.hypot(f.rateRe[i], f.rateIm[i]) * Math.exp(Math.max(f.rateRe[i] * a, f.rateRe[i] * b));
	}
	return sum;
}
