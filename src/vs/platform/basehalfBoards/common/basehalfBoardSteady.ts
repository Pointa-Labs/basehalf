/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The steady current of an actuator (docs/specs/world-running.md, "In a
 * board's report", D187): the last stretch of 0.1 s or more in which it moved
 * at a steady speed, with its mean speed, its own mean current, and the mean
 * current of each supply of its board then, so that "the current with the
 * belt at full speed" is read from the report. A speed is steady while it
 * stays within 1% of what it was when the stretch began.
 */

/** The shortest stretch that is said, in seconds, and how far a steady speed strays from where it began. */
const LEAST = 0.1;
const BAND = 0.01;

/** What the run carried up to a moment, in ampere-seconds: the actuator's own, and each supply's. */
export interface IBaseHalfBoardSteadyCharges {
	readonly own: number | undefined;
	readonly supplies: readonly number[];
}

/** A moment of a stretch: its time, how far the actuator had turned, and what was carried up to then. */
interface ISample {
	readonly at: number;
	readonly turns: number;
	readonly charges: IBaseHalfBoardSteadyCharges | undefined;
}

/** What the report says of a steady stretch of an actuator. */
export interface IBaseHalfBoardRunSteady {
	readonly from: number;
	readonly to: number;
	/** Its mean speed: turns a minute for a motor and a stepper, degrees a second for a servo. */
	readonly rpm?: number;
	readonly degrees?: number;
	/** Its own mean current, and that of each supply of its board, by its name, where the currents are worked out. */
	readonly amps?: number;
	readonly supplies?: Readonly<Record<string, number>>;
}

interface IStretch {
	first: ISample;
	last: ISample;
	/** The speed it began at, by which it is steady. */
	readonly speed: number;
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

function figure(value: number): number {
	return value === 0 ? 0 : Number(value.toPrecision(3)) + 0;
}

/** The stretches of the actuators of a board: the one each is in, and the last steady one it ended. */
export class BaseHalfBoardSteady {
	private readonly going = new Map<string, IStretch>();
	private readonly kept = new Map<string, { readonly first: ISample; readonly last: ISample }>();

	constructor(private readonly supplies: readonly string[]) { }

	/**
	 * An actuator at a moment of the run's own: how fast it moves, in its unit
	 * a second (0 where it stands), how far it has turned, and what was
	 * carried up to then, asked only where it is kept.
	 */
	sample(part: string, at: number, speed: number, turns: number, charges: () => IBaseHalfBoardSteadyCharges | undefined): void {
		const going = this.going.get(part);
		const moving = speed !== 0;
		if (going && moving && Math.sign(speed) === Math.sign(going.speed) && Math.abs(speed - going.speed) <= BAND * Math.abs(going.speed)) {
			going.last = { at, turns, charges: charges() };
			return;
		}
		this.end(part);
		if (moving) {
			const first = { at, turns, charges: charges() };
			this.going.set(part, { first, last: first, speed });
		}
	}

	/** Ends the stretch an actuator is in, at its last steady moment, and keeps it where it was long enough. */
	private end(part: string): void {
		const going = this.going.get(part);
		this.going.delete(part);
		if (going && going.last.at - going.first.at >= LEAST - 1e-9) {
			this.kept.set(part, { first: going.first, last: going.last });
		}
	}

	/** The last steady stretch of an actuator, at the end of the run: a motor or a stepper by its turns a minute, a servo by its degrees a second. */
	report(part: string, servo: boolean): IBaseHalfBoardRunSteady | undefined {
		this.end(part);
		const stretch = this.kept.get(part);
		if (!stretch) {
			return undefined;
		}
		const { first, last } = stretch;
		const time = last.at - first.at;
		const turned = Math.abs(last.turns - first.turns) / time;
		const mean = (from: number | undefined, to: number | undefined) => from !== undefined && to !== undefined ? figure(Math.abs(to - from) / time) : undefined;
		const own = mean(first.charges?.own, last.charges?.own);
		const supplies = first.charges && last.charges ? Object.fromEntries(this.supplies.map((name, index) => [name, mean(first.charges!.supplies[index], last.charges!.supplies[index]) ?? 0])) : undefined;
		return {
			from: seconds(first.at), to: seconds(last.at),
			...servo ? { degrees: figure(turned * 360) } : { rpm: figure(turned * 60) },
			...own !== undefined ? { amps: own } : {},
			...supplies && this.supplies.length > 0 ? { supplies } : {}
		};
	}
}
