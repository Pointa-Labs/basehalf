/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardBridgeChannels, baseHalfBoardLoneNode, baseHalfBoardSupplyPins } from './basehalfBoardCircuit.js';

/**
 * Power over time (docs/specs/board-running.md, "Power over time", D187): a
 * part that needs power runs only while it has it, at every moment of a run.
 * A microcontroller starts from its reset when its power comes and stops when
 * it goes; logic, a clock, a reset, and a part on the I2C bus likewise. This
 * is what the run of a board asks of a part's power, and the spans in which
 * it had power, which its report says.
 */

/**
 * The least supply a microcontroller runs from, in volts, where the currents
 * are worked out: the least at which its data sheet runs any grade of it at
 * any clock, the ATmega328P from 1.8 V up to 4 MHz (DS40002061B section
 * 29.3, Fig. 29-1), the ATtiny85V from 1.8 V (2586Q, its speed grades), and
 * the ATmega2560V from 1.8 V up to 2 MHz (DS40002211A Figs 31-1 and 31-2),
 * which is also the lowest level of their brown-out detectors. Between it
 * and what its clock needs, a chip runs and is `low supply`.
 */
export const BASEHALF_BOARD_CHIP_RUN_VOLTS = 1.8;

/**
 * The shares of a microcontroller's supply at which its `RESET` holds it in
 * reset and lets it go, where the currents are worked out (D204): a chip's
 * threshold of `RESET` is somewhere from 0.2 to 0.9 of its supply, the
 * ATmega328P's VRST in its System and Reset Characteristics, so every chip
 * is held once `RESET` falls to 0.2 of its supply and let go once it rises to
 * 0.9, and between the two it does what it did. The ATtiny85 and the
 * ATmega2560 take the ATmega328P's, which was not read again in this round.
 */
export const BASEHALF_BOARD_RESET_SHARES = { hold: 0.2, release: 0.9 } as const;

/**
 * Whether a part's supply pin reaches its level: `VCC` a high, `GND` a low,
 * over the part's own ground (D234): a supply's high reaches it only where
 * that supply's 0 V is joined to its `GND`. A net that two drivers fight
 * over, as a ground that a pin drives high, still has its supply's level:
 * the fight is a `conflict`, and no loss of power. With `weak`, a net that a
 * weak high and a weak low both reach counts too: its voltage decides, where
 * the currents are worked out.
 */
export function baseHalfBoardReaches(state: IBaseHalfBoardCircuitState, part: IBaseHalfBoardCircuitPart, pin: string, weak = false): boolean {
	const node = part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const level = state.levelFor(part, pin);
	return level === (pin === 'GND' ? 'low' : 'high') || state.conflicted(node) || (weak && level === 'unknown');
}

/** Whether a part's supply pins reach their levels: its `VCC` (an RP2040's `IOVDD`, `DVDD`, and `VREG_VIN`, D208) a high and its `GND` a low. */
export function baseHalfBoardHasLevels(state: IBaseHalfBoardCircuitState, part: IBaseHalfBoardCircuitPart): boolean {
	return baseHalfBoardSupplyPins(part).every(pin => baseHalfBoardReaches(state, part, pin)) && baseHalfBoardReaches(state, part, 'GND');
}

/**
 * Whether anything of the board could ever give a part power: whether its
 * `VCC` could reach a high and its `GND` a low with each button and contact
 * closed or open, and each MOSFET conducting or not, as suits each level
 * where it is sought. That is more than a run may reach, so that what is
 * found from it is only what no run could change: a supply pin in no net, a
 * net that nothing that gives reaches, a regulator whose enable is tied to
 * the ground. Where nothing could, the part is `no power` before the run;
 * where something could, as a key or a regulator's enable, the run is the
 * one to say whether it came.
 */
export function baseHalfBoardCouldHavePower(circuit: IBaseHalfBoardCircuit): (part: IBaseHalfBoardCircuitPart) => boolean {
	let could: ICould | undefined;
	return part => {
		could ??= couldReach(circuit);
		const nodeOf = (pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		return baseHalfBoardSupplyPins(part).every(pin => could!.high.has(nodeOf(pin))) && could.low.has(nodeOf('GND'));
	};
}

interface ICould {
	readonly high: ReadonlySet<string>;
	readonly low: ReadonlySet<string>;
}

/** The pins of a microcontroller's ports, which drive while it has power: an AVR chip's, and an RP2040's GPIO (D208). */
const PORT_PIN = /^(P[A-L][0-7]|GPIO([0-9]|[12][0-9]))$/;

/**
 * The nodes each level could reach. A level comes from a supply's pin, from a
 * regulator that could give, and from the pins of a part that could have
 * power: a microcontroller's ports, logic, a clock's or a reset's output, a
 * motor driver's outputs. It goes through every switch, and weakly through a
 * resistor and what carries a level as a resistor does, and through a diode
 * one way, but not into a net that a supply's pin holds to the other level.
 */
function couldReach(circuit: IBaseHalfBoardCircuit): ICould {
	const high = new Set<string>(), low = new Set<string>();
	const heldHigh = new Set<string>(), heldLow = new Set<string>();
	/** Ways that carry both levels both ways: switches, which may close; and ways that carry them weakly, which a supply's pin of the other level stops. */
	const switches: (readonly [string, string])[] = [];
	const weak: (readonly [string, string])[] = [];
	/** A diode's ways: a high from its anode to its cathode, and a low from its cathode to its anode. */
	const highWays: (readonly [string, string])[] = [];
	const lowWays: (readonly [string, string])[] = [];
	/** What drives while what it needs could be had: the nodes it drives, high alone or either level. */
	const drivers: { readonly needs: () => boolean; readonly nodes: readonly string[]; readonly both: boolean }[] = [];
	for (const part of circuit.parts) {
		const nodeOf = (pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		const supplies = baseHalfBoardSupplyPins(part);
		const powered = () => supplies.every(pin => high.has(nodeOf(pin))) && low.has(nodeOf('GND'));
		const model = part.model;
		switch (model.is) {
			case 'supply':
				for (const [pin, volts] of model.volts) {
					(volts > 0 ? heldHigh : heldLow).add(nodeOf(pin));
					(volts > 0 ? high : low).add(nodeOf(pin));
				}
				break;
			case 'regulator': {
				const enable = model.enable;
				drivers.push({ needs: () => high.has(nodeOf('VIN')) && low.has(nodeOf('GND')) && (enable === undefined || high.has(nodeOf(enable))), nodes: [nodeOf('VOUT')], both: false });
				break;
			}
			case 'chip':
				drivers.push({ needs: powered, nodes: [...part.nodes.keys()].filter(pin => PORT_PIN.test(pin)).map(nodeOf), both: true });
				break;
			case 'logic':
				drivers.push({ needs: powered, nodes: [...part.nodes.keys()].filter(pin => pin !== 'VCC' && pin !== 'GND').map(nodeOf), both: true });
				break;
			case 'clock':
			case 'reset':
				drivers.push({ needs: powered, nodes: [nodeOf('OUT')], both: true });
				break;
			case 'bridge':
				drivers.push({ needs: () => high.has(nodeOf('VM')) && low.has(nodeOf('GND')), nodes: baseHalfBoardBridgeChannels(model).flatMap(channel => [nodeOf(channel.out1), nodeOf(channel.out2)]), both: true });
				break;
			case 'button':
				switches.push([nodeOf('1'), nodeOf('2')]);
				break;
			case 'encoder':
				switches.push([nodeOf('A'), nodeOf('C')], [nodeOf('B'), nodeOf('C')]);
				break;
			case 'mosfet':
				switches.push([nodeOf('D'), nodeOf('S')]);
				break;
			case 'resistor':
			case 'motor':
			case 'inductor':
			case 'heater':
			case 'thermistor':
				weak.push([nodeOf('1'), nodeOf('2')]);
				break;
			case 'potentiometer':
				weak.push([nodeOf('1'), nodeOf('2')], [nodeOf('2'), nodeOf('3')]);
				break;
			case 'sensor':
				// Each output lies between its supply and its ground (D195).
				for (const output of model.outputs) {
					weak.push([nodeOf('VCC'), nodeOf(output)], [nodeOf(output), nodeOf('GND')]);
				}
				break;
			case 'diode':
				highWays.push([nodeOf('A'), nodeOf('K')]);
				lowWays.push([nodeOf('K'), nodeOf('A')]);
				break;
		}
	}
	let changed = true;
	const add = (set: Set<string>, node: string) => {
		if (!set.has(node)) {
			set.add(node);
			changed = true;
		}
	};
	while (changed) {
		changed = false;
		for (const driver of drivers) {
			if (driver.needs()) {
				for (const node of driver.nodes) {
					add(high, node);
					if (driver.both) {
						add(low, node);
					}
				}
			}
		}
		for (const [a, b] of switches) {
			for (const set of [high, low]) {
				if (set.has(a)) {
					add(set, b);
				}
				if (set.has(b)) {
					add(set, a);
				}
			}
		}
		for (const [a, b] of weak) {
			for (const [set, other] of [[high, heldLow], [low, heldHigh]] as const) {
				if (set.has(a) && !other.has(b)) {
					add(set, b);
				}
				if (set.has(b) && !other.has(a)) {
					add(set, a);
				}
			}
		}
		for (const [from, to] of highWays) {
			if (high.has(from) && !heldLow.has(to)) {
				add(high, to);
			}
		}
		for (const [from, to] of lowWays) {
			if (low.has(from) && !heldHigh.has(to)) {
				add(low, to);
			}
		}
	}
	return { high, low };
}

/**
 * The spans in which a part had power, each from a power-up to a power-down
 * or the end of the run. A power-up and a power-down at one moment leave no
 * span: the part ran no time.
 */
export class BaseHalfBoardPowerSpans {
	private readonly spans: [number, number | undefined][] = [];
	/** Whether the part had power at some moment of the run, for a time. */
	ran = false;
	/** Whether the part powered up at some moment and down at the same one. */
	tried = false;

	up(at: number): void {
		this.spans.push([at, undefined]);
	}

	down(at: number): void {
		const last = this.spans[this.spans.length - 1];
		if (last && last[1] === undefined) {
			if (last[0] === at) {
				this.spans.pop();
				this.tried = true;
			} else {
				last[1] = at;
				this.ran = true;
			}
		}
	}

	/** The spans up to the end of the run, as a report gives them: nothing where the part had power for the whole run. The first 200, as every list of a report. */
	report(end: number, most: number, seconds: (value: number) => number): readonly (readonly [number, number])[] | undefined {
		if (this.spans.length === 1 && this.spans[0][0] === 0 && this.spans[0][1] === undefined) {
			return undefined;
		}
		return this.spans.map(([from, to]) => [seconds(from), seconds(to ?? end)] as const).filter(([from, to]) => to > from).slice(0, most);
	}

	/** Whether it has power now. */
	get on(): boolean {
		const last = this.spans[this.spans.length - 1];
		return last !== undefined && last[1] === undefined;
	}

	/** Whether it had power at any moment, for a time or up to the end of the run. */
	get ever(): boolean {
		return this.ran || this.on;
	}
}

/**
 * Where the way from a supply to a part's supply pin stops (D195): the part
 * nearest the pin, going back from it along what carries current, that has
 * power on its far side and passes none to its near one, with why: a
 * regulator that gives nothing, by its input or its enable; a diode put in
 * backwards, or whose anode is not above its cathode; a switch that is open;
 * a MOSFET that does not conduct, by its gate over its source (D211); a
 * supply that gives nothing, or less than the part runs from. Nothing where
 * no such part is found. `volts` is a node's voltage over the ground where the
 * currents are worked out, and nothing for one that no source reaches; where
 * they are not, `high` says the nodes that reach a high level, and the words
 * say levels. `low` says the nodes that reach a low level, by which the way
 * back to a supply's pin at 0 V is sought for `GND` (D211): the levels follow
 * the solve, joining a MOSFET that conducts and carrying a low through a body
 * diode, where the currents are worked out. `closed` says whether a button
 * joins its pins now.
 */
export function baseHalfBoardWherePowerStops(circuit: IBaseHalfBoardCircuit, part: IBaseHalfBoardCircuitPart, look: { readonly volts?: (node: string) => number | undefined; readonly high?: (node: string) => boolean; readonly low: (node: string) => boolean }, closed: (button: string) => boolean, pin = 'VCC', least = BASEHALF_BOARD_CHIP_RUN_VOLTS): string | undefined {
	const nodeOf = (of: IBaseHalfBoardCircuitPart, pin: string) => of.nodes.get(pin) ?? baseHalfBoardLoneNode(of.name, pin);
	const text = (value: number) => `${Number(value.toPrecision(3)) + 0} V`;
	const ground = pin === 'GND';
	// The way to the ground is sought by its levels; the way from a supply by the voltages, where they are given.
	const volts = ground ? undefined : look.volts;
	const high = look.high;
	/** A node that has power: more than the least a part runs from, or a high level; for the ground, a low level. */
	const live = (node: string) => ground ? look.low(node) : volts ? (volts(node) ?? 0) >= Math.min(least, BASEHALF_BOARD_CHIP_RUN_VOLTS) : !!high?.(node);
	const at = (node: string) => !volts ? (live(node) ? `has a ${ground ? 'low' : 'high'} level` : `has no ${ground ? 'low' : 'high'} level`) : volts(node) === undefined ? 'nothing reaches it' : `is at ${text(volts(node)!)}`;
	const seen = new Set<string>();
	const queue = [nodeOf(part, pin)];
	while (queue.length > 0) {
		const node = queue.shift()!;
		if (seen.has(node)) {
			continue;
		}
		seen.add(node);
		for (const each of circuit.parts) {
			const model = each.model;
			const pinsOn = [...each.nodes].filter(([, on]) => on === node).map(([pin]) => pin);
			if (pinsOn.length === 0 || each === part) {
				continue;
			}
			if (model.is === 'regulator' && pinsOn.includes('VOUT') && !ground) {
				const input = nodeOf(each, 'VIN'), its = nodeOf(each, 'GND');
				if (!live(input)) {
					queue.push(input);
					continue;
				}
				// A regulator whose own ground has no way back to the supply's gives nothing: that way is where it stops (D211).
				if (!look.low(its)) {
					return baseHalfBoardWherePowerStops(circuit, each, look, closed, 'GND') ?? `${each.name}, whose ground ${each.name}.GND has no low level`;
				}
				const enable = model.enable !== undefined ? nodeOf(each, model.enable) : undefined;
				const least = model.enableVolts ?? 1.5;
				if (enable !== undefined && (volts ? (volts(enable) ?? 0) - (volts(its) ?? 0) < least : !live(enable))) {
					return `${each.name}, which gives nothing at ${each.name}.VOUT: its enable ${each.name}.${model.enable} ${volts ? `is at ${text((volts(enable) ?? 0) - (volts(its) ?? 0))}, below the ${least} V from which it gives` : 'has no high level'}`;
				}
				const over = volts ? (volts(input) ?? 0) - (volts(its) ?? 0) : undefined;
				return `${each.name}, which gives nothing at ${each.name}.VOUT: its input ${each.name}.VIN ${over === undefined ? 'has a high level' : `is ${text(over)} over its ground`}${over !== undefined && over < model.volts ? `, below the ${model.volts} V it gives and what it drops` : ''}`;
			}
			if (model.is === 'diode') {
				// A high goes from its anode to its cathode, and a low from its cathode to its anode: the side toward the part is the
				// cathode on the way of its supply, and the anode on the way of its ground.
				const anode = nodeOf(each, 'A'), cathode = nodeOf(each, 'K');
				const near = ground ? anode : cathode;
				const far = pinsOn.includes(near === anode ? 'A' : 'K') ? (near === anode ? cathode : anode) : near;
				if (!live(far)) {
					queue.push(far);
					continue;
				}
				if (far === near) {
					return ground
						? `${each.name}, which is in backwards: its anode ${each.name}.A is on the side of the supply's ground, where it ${at(anode)}, and a diode carries only from its anode to its cathode`
						: `${each.name}, which is in backwards: its cathode ${each.name}.K is on the side of the supply, where it ${at(cathode)}, and a diode carries only from its anode to its cathode`;
				}
				return `${each.name}, which carries nothing: its anode ${each.name}.A ${at(anode)}, and its cathode ${each.name}.K, ${ground ? 'on the side of the supply\'s ground' : `on the way to ${part.name}`}, ${at(cathode)}`;
			}
			if (model.is === 'mosfet' && (pinsOn.includes('D') || pinsOn.includes('S'))) {
				// A MOSFET passes the way while it conducts, by its gate over its source (D211).
				const far = pinsOn.includes('D') ? nodeOf(each, 'S') : nodeOf(each, 'D');
				if (!live(far)) {
					queue.push(far);
					continue;
				}
				const gate = nodeOf(each, 'G'), source = nodeOf(each, 'S');
				const threshold = model.volts ?? 2.5;
				const voltage = look.volts;
				const over = voltage && voltage(gate) !== undefined && voltage(source) !== undefined ? voltage(gate)! - voltage(source)! : undefined;
				return `${each.name}, which does not conduct: its gate ${each.name}.G ${over !== undefined ? `is at ${text(over)} over its source` : voltage ? 'or its source is held by nothing' : (high?.(gate) ? 'has a high level, and its source no voltage to be held over' : 'has no high level')}, below the ${threshold} V from which it conducts`;
			}
			if (model.is === 'button') {
				const [one, other] = model.between ?? ['1', '2'];
				const far = pinsOn.includes(one) ? nodeOf(each, other) : nodeOf(each, one);
				if (!live(far)) {
					queue.push(far);
				} else if (!closed(each.name)) {
					return `${each.name}, which is open: the way from ${far} goes through it`;
				}
				continue;
			}
			const gives = model.is === 'supply' && !ground ? pinsOn.find(pin => (model.volts.get(pin) ?? 0) > 0) : undefined;
			if (model.is === 'supply' && gives !== undefined) {
				const own = model.volts.get(gives)!;
				const now = volts?.(nodeOf(each, gives));
				if (own < BASEHALF_BOARD_CHIP_RUN_VOLTS) {
					return `${each.name}, which gives ${text(own)} at ${each.name}.${gives}, less than the ${BASEHALF_BOARD_CHIP_RUN_VOLTS} V that ${part.name} runs from`;
				}
				// A supply of its own resistance that gives what is asked of it drops it within.
				return now !== undefined && now > 1e-3 && model.ohms !== undefined
					? `${each.name}, whose ${Number(model.ohms.toPrecision(3))} ohms within leave ${text(now)} of its ${text(own)} at ${each.name}.${gives} for the current it gives`
					: `${each.name}, which gives nothing at ${each.name}.${gives}${model.cc ? ': a charger gives VBUS only to a sink whose CC pins have their resistors to the ground' : ''}`;
			}
			// What carries current both ways goes on to its other pins.
			if (model.is === 'resistor' || model.is === 'heater' || model.is === 'thermistor' || model.is === 'potentiometer' || model.is === 'motor' || model.is === 'inductor') {
				for (const [, other] of each.nodes) {
					if (other !== node && !live(other)) {
						queue.push(other);
					}
				}
			}
		}
	}
	return undefined;
}
