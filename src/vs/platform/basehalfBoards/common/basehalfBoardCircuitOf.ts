/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_BOARD_CORE_REGULATOR, BASEHALF_BOARD_DISPLAY_BUS_PINS, BASEHALF_BOARD_MODEL_OPTIONAL_PINS, BASEHALF_BOARD_MODEL_PINS, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, baseHalfBoardAddressPins, baseHalfBoardBridgePins, baseHalfBoardCoreRegulator, baseHalfBoardLoneNode } from './basehalfBoardCircuit.js';
import { IBaseHalfBoard } from './basehalfBoardFormat.js';
import { baseHalfBoardElectricalOf } from './basehalfBoardRatings.js';
import { baseHalfBoardRegisterPins } from './basehalfBoardRegisterMap.js';

/**
 * The circuit of a board (docs/specs/board-running.md, "The circuit"): its
 * parts that have a model, each with the net of every pin the model knows,
 * as the file's nets give them, for a board with a supply the figures its
 * currents take, and the bodies its heaters heat. The copper is no part of it. A board whose figures
 * cannot be read has none here: `baseHalfBoardElectricalOf` says why, and a
 * run of it is refused.
 */
export function baseHalfBoardCircuitOf(board: IBaseHalfBoard): IBaseHalfBoardCircuit {
	// The net of each pad, by the part's name and the pad's number: every pad of a pin of several pads is in its net.
	const netOfPad = new Map<string, string>();
	for (const net of board.nets) {
		for (const pin of net.pins) {
			for (const pad of pin.pads) {
				netOfPad.set(`${pin.part}.${pad}`, net.name);
			}
		}
	}
	const parts: IBaseHalfBoardCircuitPart[] = [];
	for (const part of board.parts) {
		const model = part.model;
		if (!model) {
			continue;
		}
		// The pins the model knows the part by: those it needs, a supply's own with its CC pins, a regulator's with its
		// enable, a sensor's with its outputs, and for a microcontroller every pin the part names.
		// A bridge's enable and a step driver's enable and pins of microsteps are known where the part names them.
		const optional = (BASEHALF_BOARD_MODEL_OPTIONAL_PINS[model.is] ?? []).filter(pin => part.pins.has(pin));
		let known: string[];
		if (model.is === 'supply') {
			known = [...model.volts.keys(), ...model.cc ?? []];
		} else if (model.is === 'regulator' && model.enable !== undefined) {
			known = [...BASEHALF_BOARD_MODEL_PINS.regulator, model.enable];
		} else if (model.is === 'chip' || model.is === 'logic') {
			known = [...part.pins.keys()];
		} else if (model.is === 'sensor') {
			// A sensor's outputs, which its model names (D195).
			known = [...BASEHALF_BOARD_MODEL_PINS.sensor, ...model.outputs];
		} else if (model.is === 'i2c') {
			// A part on a bus with the pins that set its address, and its select (D207), with its battery's pin and those it drives (D213).
			known = [...BASEHALF_BOARD_MODEL_PINS.i2c, ...baseHalfBoardAddressPins(model.address), ...baseHalfBoardRegisterPins(model.map)];
		} else if (model.is === 'spi') {
			known = [...BASEHALF_BOARD_MODEL_PINS.spi, model.select, ...baseHalfBoardRegisterPins(model.map)];
		} else if (model.is === 'ssd1306') {
			known = [...BASEHALF_BOARD_MODEL_PINS.ssd1306, ...BASEHALF_BOARD_DISPLAY_BUS_PINS[model.bus], ...optional];
		} else if (model.is === 'bridge') {
			// A motor driver's bridges, one or two (D195).
			known = [...BASEHALF_BOARD_MODEL_PINS.bridge, ...baseHalfBoardBridgePins(model), ...optional];
		} else {
			known = [...BASEHALF_BOARD_MODEL_PINS[model.is], ...optional];
		}
		const nodes = new Map<string, string>();
		// A button that says which two pins it joins has those where the model knows pads 1 and 2.
		const meant = model.is === 'button' && model.between ? new Map([['1', model.between[0]], ['2', model.between[1]]]) : undefined;
		for (const pin of known) {
			const named = meant?.get(pin) ?? pin;
			const pad = part.pins.get(named) ?? named;
			nodes.set(pin, netOfPad.get(`${part.name}.${pad}`) ?? baseHalfBoardLoneNode(part.name, pin));
		}
		parts.push({ name: part.name, model, nodes });
		// An RP2040's core regulator, inside it, from its VREG_VIN to its VREG_VOUT, which the board joins to its DVDD (D208).
		if (model.is === 'chip' && model.chip === 'rp2040') {
			const node = (pin: string) => nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
			parts.push({ name: baseHalfBoardCoreRegulator(part.name), model: BASEHALF_BOARD_CORE_REGULATOR, nodes: new Map([['VIN', node('VREG_VIN')], ['GND', node('GND')], ['VOUT', node('VREG_VOUT')]]), within: part.name });
		}
	}
	const electrical = baseHalfBoardElectricalOf(board).electrical;
	// The bodies its heaters heat and its thermistors read (docs/specs/world-running.md, "Bodies").
	return { parts, nets: board.nets.map(net => net.name), ...electrical ? { electrical } : {}, ...board.bodies ? { bodies: board.bodies } : {} };
}
