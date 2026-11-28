/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The board that was measured on 2026-11-29 (docs/specs/boards.md,
 * "Problem"), written as a board file: 13 parts and 10 nets on two layers,
 * 46 by 30 mm, with a USB-C socket, a regulator, a microcontroller, a button,
 * a light, a header, and four holes. The tests of the engine and of the
 * command build it and the boards made from it that fail.
 */
export interface IMeasuredBoardChanges {
	/** Where a part stands instead, by its name. */
	readonly at?: Readonly<Record<string, readonly [number, number]>>;
	/** Lines to put after the last hole of `holes`. */
	readonly holes?: readonly string[];
	/** Lines to put after the last part of `parts`. */
	readonly parts?: readonly string[];
	/** Lines to put after the last net of `nets`. */
	readonly nets?: readonly string[];
	/** The pins that are left open on purpose. */
	readonly open?: readonly string[];
}

export function measuredBoard(changes: IMeasuredBoardChanges = {}): string {
	const at = (name: string, x: number, y: number) => JSON.stringify(changes.at?.[name] ?? [x, y]);
	const more = (lines: readonly string[] | undefined) => (lines ?? []).map(line => `,\n\t\t${line}`).join('');
	return `{
	// The board that was measured: a device for a desk, fed from USB.
	"board": 1,
	"outline": { "rect": [46, 30] },
	"rules": { "clearance": 0.15, "width": 0.2, "via": [0.6, 0.3] },
	"holes": [
		{ "name": "H1", "at": [-20, -12.5], "diameter": 2.7 },
		{ "name": "H2", "at": [20, -12.5], "diameter": 2.7 },
		{ "name": "H3", "at": [-20, 12.5], "diameter": 2.7 },
		{ "name": "H4", "at": [20, 12.5], "diameter": 2.7 }${more(changes.holes)}
	],
	"parts": [
		{ "name": "J1", "footprint": "usbcmidmount", "at": ${at('J1', -18.5, 0)}, "rotate": 270, "value": "USB-C 16P", "height": 3.2,
			"pins": { "SH1": 1, "SH2": 2, "SH3": 3, "SH4": 4, "GND_A": 5, "VBUS_A": 6, "SBU2": 7, "CC1": 8, "DN2": 9, "DP1": 10, "DN1": 11, "DP2": 12, "SBU1": 13, "CC2": 14, "VBUS_B": 15, "GND_B": 16 } },
		{ "name": "R1", "footprint": "0603", "at": ${at('R1', -12.5, -6)}, "value": "5.1k", "height": 0.45 },
		{ "name": "R2", "footprint": "0603", "at": ${at('R2', -12.5, 6)}, "value": "5.1k", "height": 0.45 },
		{ "name": "C1", "footprint": "cap0805", "at": ${at('C1', -11, 0)}, "rotate": 90, "value": "10uF", "height": 1.25 },
		{ "name": "U1", "footprint": "sot223", "at": ${at('U1', -4, 0)}, "value": "AMS1117-3.3", "height": 1.6,
			"pins": { "GND": 1, "VOUT": 2, "VIN": 3, "TAB": 4 } },
		{ "name": "C2", "footprint": "cap0805", "at": ${at('C2', 2.5, 0)}, "rotate": 90, "value": "10uF", "height": 1.25 },
		{ "name": "U2", "footprint": "soic8", "at": ${at('U2', 9, 0)}, "value": "ATtiny85-20SU", "height": 1.75,
			"pins": { "RESET": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 } },
		{ "name": "C3", "footprint": "cap0603", "at": ${at('C3', 9, 5)}, "value": "100nF", "height": 0.8 },
		{ "name": "R3", "footprint": "0603", "at": ${at('R3', 9, -5.5)}, "value": "10k", "height": 0.45 },
		{ "name": "SW1", "footprint": "pushbutton", "at": ${at('SW1', 17, -3)}, "value": "6x6 tactile", "height": 4.3 },
		{ "name": "R4", "footprint": "0603", "at": ${at('R4', 12, 8.5)}, "value": "1k", "height": 0.45 },
		{ "name": "D1", "footprint": "led0603", "at": ${at('D1', 16, 8.5)}, "value": "green", "height": 0.6, "pins": { "A": 1, "K": 2 } },
		{ "name": "J2", "footprint": "pinrow4", "at": ${at('J2', 0, -11)}, "value": "1x4 2.54mm", "height": 8.5,
			"pins": { "V3": 1, "GND": 2, "SDA": 3, "SCL": 4 } }${more(changes.parts)}
	],
	"nets": [
		{ "name": "VBUS", "pins": ["J1.VBUS_A", "J1.VBUS_B", "U1.VIN", "C1.1"] },
		{ "name": "GND", "pins": ["J1.GND_A", "J1.GND_B", "J1.SH1", "J1.SH2", "J1.SH3", "J1.SH4", "R1.2", "R2.2", "U1.GND", "C1.2", "C2.2", "U2.GND", "C3.2", "SW1.3", "D1.K", "J2.GND"] },
		{ "name": "V3", "pins": ["U1.VOUT", "U1.TAB", "C2.1", "U2.VCC", "C3.1", "R3.1", "J2.V3"] },
		{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },
		{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },
		{ "name": "BTN", "pins": ["U2.PB3", "SW1.1", "R3.2"] },
		{ "name": "LED", "pins": ["U2.PB4", "R4.1"] },
		{ "name": "LED_A", "pins": ["R4.2", "D1.A"] },
		{ "name": "SDA", "pins": ["U2.PB0", "J2.SDA"] },
		{ "name": "SCL", "pins": ["U2.PB2", "J2.SCL"] }${more(changes.nets)}
	],${changes.open ? `\n\t"open": ${JSON.stringify(changes.open)},` : ''}
}
`;
}

/** The measured board with the resistor R2 moved onto R1 (acceptance criterion 3). */
export function boardWithPartsOnEachOther(): string {
	return measuredBoard({ at: { R2: [-12.5, -6] } });
}

/**
 * The measured board with a net whose pins cannot be joined (acceptance
 * criterion 3): one of its two pads lies within four pads that go through the
 * board and close a ring around it, so that no trace reaches it on either
 * side.
 */
export function boardWithTrappedNet(): string {
	return measuredBoard({
		parts: [
			'{ "name": "CAGE", "at": [-4, 9], "footprint": { "pads": [ { "pin": "G", "at": [0, 2], "size": [5, 1], "drill": 0.5 }, { "pin": "G", "at": [0, -2], "size": [5, 1], "drill": 0.5 }, { "pin": "G", "at": [-2, 0], "size": [1, 5], "drill": 0.5 }, { "pin": "G", "at": [2, 0], "size": [1, 5], "drill": 0.5 }, { "pin": "X", "at": [0, 0], "size": [1, 1] } ] } }',
			'{ "name": "TP1", "at": [3, 9], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }'
		],
		nets: ['{ "name": "TRAP", "pins": ["CAGE.X", "TP1.1"] }']
	});
}

/**
 * The measured board with a pad to test at, on which nothing is placed, in a
 * net with a pin of the microcontroller, and with the pins of the socket and
 * of the button that the board does not use said to be left open.
 */
export function boardWithTestPadAndOpenPins(): string {
	return measuredBoard({
		parts: ['{ "name": "TP1", "at": [3, 9], "place": false, "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }'],
		nets: ['{ "name": "TEST", "pins": ["TP1.1", "U2.PB1"] }'],
		open: ['J1.SBU1', 'J1.SBU2', 'J1.DP1', 'J1.DN1', 'J1.DP2', 'J1.DN2', 'SW1.2', 'SW1.4']
	});
}

/** The measured board with a hole where the pad R4.2 of the net LED_A is: copper asked through a hole (acceptance criterion 3). */
export function boardWithCopperThroughHole(): string {
	return measuredBoard({ holes: ['{ "name": "H5", "at": [12.825, 8.5], "diameter": 0.6 }'] });
}

/**
 * A board whose parts are turned by angles that are no quarter turns, two of
 * them on the bottom, with pads of every shape the library of footprints
 * gives, a net that asks for wider traces, and rounded corners.
 */
export function turnedBoard(): string {
	return `{
	"board": 1,
	"outline": { "rect": [34, 24], "round": 3 },
	"parts": [
		{ "name": "U1", "footprint": "sot223", "at": [-8, 2], "rotate": 30, "pins": { "TAB": 4 } },
		{ "name": "R1", "footprint": "0603", "at": [7, 5], "rotate": 45, "side": "bottom" },
		{ "name": "J1", "footprint": "pinrow4", "at": [0, -7], "rotate": 20 },
		{ "name": "J2", "footprint": "usbcmidmount", "at": [12.5, -2], "rotate": 90, "side": "bottom" },
		{ "name": "Q1", "footprint": "sot89", "at": [-2, 6.5], "rotate": 200 },
		{ "name": "TP1", "at": [8, -8], "rotate": 15, "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [3, 1.6], "round": 0.8, "drill": 0.9 }, { "pin": 2, "at": [0, 2.4], "size": [2, 1], "round": 0.3 } ] } }
	],
	"nets": [
		{ "name": "A", "pins": ["U1.2", "R1.1", "J1.1", "J2.6", "Q1.2", "TP1.1"] },
		{ "name": "B", "pins": ["U1.TAB", "R1.2", "J1.3", "J2.5", "Q1.1", "TP1.2"], "width": 0.3 }
	]
}
`;
}

/**
 * A board whose two nets each join the far pads of a row of parts, so that
 * the short way between them lies over pads that no net names, and for one
 * net over a hole as well.
 */
export function boardWithUnusedPads(): string {
	return `{
	"board": 1,
	"outline": { "rect": [16, 10] },
	"holes": [
		{ "name": "H1", "at": [0, -2], "diameter": 0.5 }
	],
	"parts": [
		{ "name": "R1", "footprint": "0402", "at": [-4, 2] },
		{ "name": "R2", "footprint": "0402", "at": [-2, 2] },
		{ "name": "R3", "footprint": "0402", "at": [0, 2] },
		{ "name": "R4", "footprint": "0402", "at": [2, 2] },
		{ "name": "R5", "footprint": "0402", "at": [4, 2] },
		{ "name": "R6", "footprint": "0402", "at": [-2, -2] },
		{ "name": "R7", "footprint": "0402", "at": [2, -2] }
	],
	"nets": [
		{ "name": "N", "pins": ["R1.1", "R5.2"] },
		{ "name": "M", "pins": ["R6.1", "R7.2"] }
	]
}
`;
}
