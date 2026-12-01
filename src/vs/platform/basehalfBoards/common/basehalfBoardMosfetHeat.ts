/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A MOSFET's heat (docs/specs/board-running.md, "A MOSFET's heat", D191):
 * while it conducts, its current through its on-resistance; each time it
 * switches, half the voltage across it while it is off times the current
 * through it while it conducts times the time its drain takes to switch;
 * and its junction, at the air of the run and its heat through its
 * package's resistance to the air, held to the most temperature it takes.
 * The currents of a run tell it each state the run enters, with what each
 * MOSFET does there; nothing here works a circuit out.
 */

/** What a MOSFET does in a state of the run. */
export interface IBaseHalfBoardMosfetMoment {
	readonly part: string;
	/** Whether it conducts. */
	readonly on: boolean;
	/** The current it carries, in amperes. */
	readonly amps: number;
	/** The voltage from its drain to its source, where a source reaches both. */
	readonly volts: number | undefined;
}

/** The figures a MOSFET's heat is held by. */
export interface IBaseHalfBoardMosfetFigures {
	readonly ohms: number;
	/** The resistance of its package from its junction to the air, in degrees Celsius for each watt: none where it is held to no heat. */
	readonly thermal: number | undefined;
	readonly junction: number;
	/** The package its `thermal` is by, where its model gives no `watts`. */
	readonly package: string | undefined;
	/** The time its drain takes to rise or to fall, in seconds. */
	readonly switching: number;
}

/** The heat of a MOSFET in a state: its conduction there and its switching at the rate of its wave, and its junction's temperature. */
interface IHeat {
	readonly watts: number;
	readonly conduction: number;
	readonly switching: number;
	readonly hertz: number | undefined;
	readonly junction: number | undefined;
	readonly at: number;
}

interface IFollowed {
	/** Whether it conducted in the state before; nothing before the first. */
	on: boolean | undefined;
	/** When it last turned on. */
	lastOn: number | undefined;
	/** The energy of its switches since it last turned on, that turn-on's among them, in joules. */
	energy: number;
	/** The energy of the switches of its last whole period, and the period's length. */
	periodEnergy: number;
	period: number | undefined;
	/** Its current the last time it conducted, and the voltage across it the last time it was off. */
	amps: number;
	volts: number;
	/** The most heat it had in a state, and the heat of its switching at the fastest wave it had. */
	most: IHeat | undefined;
	fastest: { readonly hertz: number; readonly watts: number } | undefined;
	/** Whether a winding gave it energy in avalanche, which its switching counts (D211). */
	avalanched?: boolean;
}

function figure(value: number): number {
	return value === 0 ? 0 : Number(value.toPrecision(3));
}

function wattsText(value: number): string {
	return Math.abs(value) >= 0.1 ? `${figure(value)} W` : `${figure(value * 1000)} mW`;
}

function ampsText(value: number): string {
	return Math.abs(value) >= 1 ? `${figure(value)} A` : `${figure(value * 1000)} mA`;
}

function hertzText(value: number): string {
	return value >= 1000 ? `${figure(value / 1000)} kHz` : `${figure(value)} Hz`;
}

function celsius(value: number): string {
	return `${figure(value)} \u00b0C`;
}

export class BaseHalfBoardMosfetHeat {

	private readonly followed = new Map<string, IFollowed>();

	constructor(
		private readonly figures: ReadonlyMap<string, IBaseHalfBoardMosfetFigures>,
		/** The temperature of the air around the board, in degrees Celsius. */
		private readonly ambient: number
	) { }

	/**
	 * The run is in a state from `at`, in which each MOSFET does what its
	 * moment says. A switch since the state before is counted, and the heat
	 * of each that conducts is held: `over` is told of one whose junction its
	 * heat puts above its most, with the words of the finding.
	 */
	enter(at: number, moments: readonly IBaseHalfBoardMosfetMoment[], over: (part: string, message: string) => void, held: boolean): void {
		for (const moment of moments) {
			const figures = this.figures.get(moment.part);
			if (!figures) {
				continue;
			}
			let followed = this.followed.get(moment.part);
			if (!followed) {
				followed = { on: undefined, lastOn: undefined, energy: 0, periodEnergy: 0, period: undefined, amps: 0, volts: 0, most: undefined, fastest: undefined };
				this.followed.set(moment.part, followed);
			}
			if (followed.on !== undefined && moment.on !== followed.on) {
				// A switch, half the voltage across it while it is off times the current through it while it conducts times its switching time.
				const amps = moment.on ? Math.abs(moment.amps) : followed.amps;
				const volts = moment.on ? followed.volts : Math.abs(moment.volts ?? 0);
				const energy = 0.5 * volts * amps * figures.switching;
				if (moment.on) {
					// A turn-on ends a period of its wave: the switches of that period, its turn-on's and its turn-off's, over its length.
					if (followed.lastOn !== undefined && at > followed.lastOn) {
						followed.periodEnergy = followed.energy;
						followed.period = at - followed.lastOn;
						const watts = followed.periodEnergy / followed.period;
						if (watts > 0 && (!followed.fastest || 1 / followed.period > followed.fastest.hertz)) {
							followed.fastest = { hertz: 1 / followed.period, watts };
						}
					}
					followed.energy = energy;
					followed.lastOn = at;
				} else {
					followed.energy += energy;
				}
			}
			followed.on = moment.on;
			if (moment.on) {
				followed.amps = Math.abs(moment.amps);
			} else {
				followed.volts = Math.abs(moment.volts ?? 0);
				continue;
			}
			if (!held) {
				continue;
			}
			// Its heat in the state: its conduction, and its switching at the rate of its wave, as if it conducted all the period.
			// A wave that slowed is counted at the time since its last turn-on.
			const conduction = moment.amps * moment.amps * figures.ohms;
			const period = followed.period !== undefined && followed.lastOn !== undefined ? Math.max(followed.period, at - followed.lastOn) : undefined;
			const switching = period !== undefined && period > 0 ? followed.periodEnergy / period : 0;
			const watts = conduction + switching;
			const junction = figures.thermal !== undefined ? this.ambient + watts * figures.thermal : undefined;
			if (!followed.most || watts > followed.most.watts * (1 + 1e-9)) {
				followed.most = { watts, conduction, switching, hertz: period !== undefined && switching > 0 ? 1 / period : undefined, junction, at };
			}
			if (junction !== undefined && figures.thermal !== undefined && junction > figures.junction * (1 + 1e-9)) {
				const what = switching > 0
					? `${wattsText(conduction)} of its ${figure(figures.ohms)} ohms at ${ampsText(moment.amps)} and ${wattsText(switching)} of its switching at ${hertzText(1 / period!)}`
					: `its ${figure(figures.ohms)} ohms at ${ampsText(moment.amps)}`;
				const through = figures.package !== undefined ? `the ${figure(figures.thermal)} \u00b0C/W of a ${figures.package}` : `the ${figure(figures.thermal)} \u00b0C/W its "watts" give`;
				over(moment.part, `${moment.part} turns ${wattsText(watts)} into heat, ${what}, which puts its junction at ${celsius(junction)} with ${celsius(this.ambient)} around it, above the ${celsius(figures.junction)} it takes, through ${through} to the air. A MOSFET of less on-resistance, a heat sink, with the "watts" it lets the part take, ${switching > 0 ? 'a slower wave, ' : ''}or less current keeps it in its rating.`);
			}
		}
	}

	/**
	 * The energy a winding gave it in avalanche as it turned off (D211), in
	 * joules: counted with the switches of the period it is in, so that its
	 * heat takes it at the rate of its wave.
	 */
	avalanche(part: string, energy: number): void {
		const followed = this.followed.get(part);
		if (followed) {
			followed.energy += energy;
			followed.avalanched = true;
		}
	}

	/** What the report says of a MOSFET: the most heat it had in a state, its junction then, and the heat of its switching where a wave switched it. */
	report(part: string): { readonly watts: number; readonly junction?: number; readonly note?: string } | undefined {
		const followed = this.followed.get(part);
		const most = followed?.most;
		if (!followed || !most) {
			return undefined;
		}
		const figures = this.figures.get(part)!;
		const fastest = followed.fastest;
		return {
			watts: figure(most.watts),
			...most.junction !== undefined ? { junction: figure(most.junction) } : {},
			...fastest ? {
				note: followed.avalanched
					? `A wave switched it at up to ${hertzText(fastest.hertz)}, where its switching and the energy a winding gave it in avalanche at each turn-off turn ${wattsText(fastest.watts)} into heat.`
					: `A wave switched it at up to ${hertzText(fastest.hertz)}, where its switching turns ${wattsText(fastest.watts)} into heat, twice each period half the voltage it switches times its current times its "switching" of ${figure(figures.switching * 1e9)} ns.`
			} : {}
		};
	}
}
