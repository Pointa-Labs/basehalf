/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardModel, BaseHalfBoardPartFigures, BaseHalfBoardPinState, IBaseHalfBoardBody, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardSampling } from '../../common/basehalfBoardRun.js';

/**
 * A microcontroller played by a script, for the tests of actuators and of the
 * run of a world (docs/specs/world-running.md, "Verification"): every so many
 * cycles of its clock the script is called with the cycle, and it sets what
 * its pins do and reads what they read, as firmware does. A pin that goes
 * from one level to the other is told by its name, as the engine's chip
 * tells it.
 */
export interface IPlayedPins {
	set(pin: string, state: BaseHalfBoardPinState): void;
	/** What a pin that reads reads, as the firmware reads its port. */
	read(pin: string): boolean;
	state(pin: string): BaseHalfBoardPinState;
	/** What the chip measures of a pin against its supply, of 1024 steps. */
	measure(pin: string): number;
	/** What the chip measures of a pin, or of a voltage inside it, against its supply, of 1024 steps, by its sample-and-hold as `sampling` has it (D246). */
	sample(of: string | number, sampling: IBaseHalfBoardSampling): number;
}

export function playedChip(pins: readonly string[], every: number, play: (cycle: number, io: IPlayedPins) => void): BaseHalfBoardChipMaker {
	return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
		const states = new Map<string, BaseHalfBoardPinState>(pins.map(pin => [pin, 'input']));
		const inputs = new Map<string, boolean>();
		let cycles = 0;
		let next = 0;
		// A chip that lost its power stops where it is (D187); one whose run a moment of the run's own ends sooner stops there (D204).
		let stopped = false;
		let target = Infinity;
		let limit = Infinity;
		const io: IPlayedPins = {
			set: (pin, state) => {
				const before = states.get(pin);
				if (before === state) {
					return;
				}
				states.set(pin, state);
				const levels = (one: BaseHalfBoardPinState | undefined) => one === 'high' || one === 'low';
				events.pinsChanged(levels(before) && levels(state) ? [pin] : undefined);
			},
			read: pin => {
				events.read([pin]);
				return inputs.get(pin) ?? false;
			},
			state: pin => states.get(pin) ?? 'input',
			measure: pin => events.measure(pin, undefined, 1024),
			sample: (of, sampling) => events.measure(of, undefined, 1024, sampling)
		};
		return {
			get cycles() {
				return cycles;
			},
			pins,
			pin: name => states.get(name) ?? 'input',
			setInput: (name, high) => inputs.set(name, high),
			run: until => {
				target = until;
				limit = until;
				for (; next <= limit && !stopped; next += every) {
					cycles = next;
					play(next, io);
				}
				if (!stopped) {
					cycles = Math.max(cycles, limit);
				}
			},
			stop: () => {
				stopped = true;
			},
			stopAt: cycle => {
				limit = Math.min(target, cycle);
			}
		};
	};
}

/** A circuit from parts written as their model and the net of each pin, with the figures of a supply where it has one, and the bodies its heaters heat. */
export function circuitOf(parts: Record<string, [BaseHalfBoardModel, Record<string, string>]>, figures: Record<string, { readonly ohms: number }> = {}, bodies?: Record<string, IBaseHalfBoardBody>): IBaseHalfBoardCircuit {
	const nets = new Set<string>();
	const built = Object.entries(parts).map(([name, [model, pins]]) => {
		Object.values(pins).forEach(net => nets.add(net));
		return { name, model, nodes: new Map(Object.entries(pins)) };
	});
	// A resistor of 330 ohms and a red light where nothing else is given.
	const electrical = new Map<string, BaseHalfBoardPartFigures>(built.flatMap((part): [string, BaseHalfBoardPartFigures][] => {
		switch (part.model.is) {
			case 'supply': return [[part.name, { is: 'supply', ohms: figures[part.name]?.ohms ?? 0, amps: undefined, capacity: undefined }]];
			case 'potentiometer': return [[part.name, { is: 'potentiometer', ohms: figures[part.name]?.ohms ?? 10000 }]];
			case 'resistor': return [[part.name, { is: 'resistor', ohms: figures[part.name]?.ohms ?? 330, watts: undefined, size: undefined }]];
			case 'led': return [[part.name, { is: 'led', volts: 2, amps: 0.02 }]];
			// A capacitor of its model's farads, 1 uF where it gives none, and its series resistance, rating, leakage (D204), and ripple
			// (D206).
			case 'capacitor': {
				const model = part.model;
				return [[part.name, { is: 'capacitor', farads: model.farads ?? 1e-6, ohms: model.ohms ?? 0, volts: model.volts, leakOhms: model.leakage !== undefined && model.volts !== undefined ? model.volts / model.leakage : undefined, ripple: model.ripple }]];
			}
			// An inductor of its model's henries, 1 mH where it gives none, its resistance, and its rated current (D206).
			case 'inductor': {
				const model = part.model;
				return [[part.name, { is: 'inductor', henries: model.henries ?? 1e-3, ohms: model.ohms ?? 0, amps: model.amps }]];
			}
			default: return [];
		}
	}));
	return { parts: built, nets: [...nets], ...built.some(part => part.model.is === 'supply') ? { electrical: { parts: electrical, unknown: [] } } : {}, ...bodies ? { bodies: new Map(Object.entries(bodies)) } : {} };
}
