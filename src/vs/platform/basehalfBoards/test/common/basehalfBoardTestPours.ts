/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper } from '../../common/basehalfBoardCopper.js';

/**
 * Boards with pours for the tests (docs/specs/boards.md, "Pours"): a board
 * written by hand whose copper is written by hand too, so that what a pour
 * makes of it is known; and the trial board of D166, a light that runs from
 * USB-C, with its socket's footprint file, which was written by hand for
 * that trial.
 */

/**
 * A board of 30 by 20 mm with a hole, two round pads of the net `SIG` that
 * go through the board, and two round pads of `GND` on the top, one above
 * and one below the middle. `pours` is put in as it is given.
 */
export function handBoard(pours: string, more: { readonly parts?: readonly string[]; readonly nets?: readonly string[] } = {}): string {
	const extra = (lines: readonly string[] | undefined) => (lines ?? []).map(line => `,\n\t\t${line}`).join('');
	return `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"holes": [ { "name": "H1", "at": [10, -6], "diameter": 2 } ],
	"parts": [
		{ "name": "A", "at": [-8, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "B", "at": [8, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "G", "at": [0, 5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5 } ] } },
		{ "name": "H", "at": [0, -5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5 } ] } }${extra(more.parts)}
	],
	"nets": [
		{ "name": "SIG", "pins": ["A.1", "B.1"] },
		{ "name": "GND", "pins": ["G.1", "H.1"] }${extra(more.nets)}
	],
	"pours": ${pours}
}
`;
}

/**
 * The copper of the hand board, written by hand: `SIG` joined on the
 * bottom, `GND` joined on the top from pad to pad, with a via on the way,
 * which joins a pour of the bottom too.
 */
export function handCopper(more: readonly IBaseHalfBoardNetCopper[] = []): IBaseHalfBoardCopper {
	return {
		nets: [
			{ net: 'SIG', traces: [{ side: 'bottom', width: 0.2, points: [[-8, 0], [8, 0]] }], vias: [] },
			{ net: 'GND', traces: [{ side: 'top', width: 0.2, points: [[0, 5], [0, -5]] }], vias: [{ at: [0, 2], pad: 0.6, drill: 0.3 }] },
			...more
		]
	};
}

/**
 * The area of the hand board's pour of `GND` on the top, worked out by
 * hand: the board within 0.5 mm of its edge (29 by 19), less a circle of
 * 1 mm about each pad of `SIG` and about each pad of `GND` (its pad and its
 * gap), less one of 1.5 mm about the hole, with the four spokes of each pad
 * of `GND` across its gap (each the part of a strip 0.5 wide between the
 * circle of 0.49 mm within the pad and the circle of 1 mm), and with each
 * corner of the board rounded where no circle of the least width fits.
 */
export const HAND_BOARD_TOP_AREA = (() => {
	const strip = (radius: number) => 0.25 * Math.sqrt(radius * radius - 0.0625) + radius * radius * Math.asin(0.25 / radius);
	const spoke = strip(1) - strip(0.49);
	// A corner keeps what lies within 0.125 of the corner of the board shrunk by 0.121 more.
	const side = 0.121, radius = 0.125;
	const reach = Math.sqrt(radius * radius - side * side);
	const integral = (x: number) => x / 2 * Math.sqrt(radius * radius - x * x) + radius * radius / 2 * Math.asin(x / radius);
	const corner = side * side - (side * reach + integral(side) - integral(reach));
	return 29 * 19 - 4 * Math.PI - Math.PI * 1.5 * 1.5 + 8 * spoke - 4 * corner;
})();

/** The USB-C receptacle of the trial board of D166, as its footprint file was written by hand for that trial. */
export const TRIAL_USB_C = `(footprint "usb_c_receptacle_test"
	(version 20241229)
	(generator "pcbnew")
	(generator_version "9.0")
	(layer "F.Cu")
	(descr "A USB-C receptacle of USB 2.0, mid-mounted at the board's edge, written by hand for a trial")
	(property "Reference" "REF**"
		(at 0 -5.5 0)
		(layer "F.SilkS")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Value" "usb_c_receptacle_test"
		(at 0 5 0)
		(layer "F.Fab")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(attr smd)
	(fp_line
		(start -4.6 3.3)
		(end 4.6 3.3)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
	)
	(fp_line
		(start -4.6 0.1)
		(end -4.6 3.3)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
	)
	(fp_line
		(start 4.6 0.1)
		(end 4.6 3.3)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
	)
	(fp_rect
		(start -5.2 -4.9)
		(end 5.2 3.8)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill no)
		(layer "F.CrtYd")
	)
	(pad "A1" smd roundrect (at -3.2 -4.05) (size 0.6 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "A4" smd roundrect (at -2.4 -4.05) (size 0.6 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B8" smd roundrect (at -1.75 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "A5" smd roundrect (at -1.25 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B7" smd roundrect (at -0.75 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "A6" smd roundrect (at -0.25 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "A7" smd roundrect (at 0.25 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B6" smd roundrect (at 0.75 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "A8" smd roundrect (at 1.25 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B5" smd roundrect (at 1.75 -4.05) (size 0.3 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B4" smd roundrect (at 2.4 -4.05) (size 0.6 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "B1" smd roundrect (at 3.2 -4.05) (size 0.6 1.15) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25))
	(pad "" np_thru_hole circle (at -2.89 -2.6) (size 0.65 0.65) (drill 0.65) (layers "*.Cu" "*.Mask"))
	(pad "" np_thru_hole circle (at 2.89 -2.6) (size 0.65 0.65) (drill 0.65) (layers "*.Cu" "*.Mask"))
	(pad "S1" thru_hole oval (at -4.32 -3.1) (size 1 2.1) (drill oval 0.6 1.7) (layers "*.Cu" "*.Mask") (remove_unused_layers no))
	(pad "S1" thru_hole oval (at 4.32 -3.1) (size 1 2.1) (drill oval 0.6 1.7) (layers "*.Cu" "*.Mask") (remove_unused_layers no))
	(pad "S1" thru_hole oval (at -4.32 1.08) (size 1 1.6) (drill oval 0.6 1.2) (layers "*.Cu" "*.Mask") (remove_unused_layers no))
	(pad "S1" thru_hole oval (at 4.32 1.08) (size 1 1.6) (drill oval 0.6 1.2) (layers "*.Cu" "*.Mask") (remove_unused_layers no))
	(embedded_fonts no)
)
`;

/**
 * The trial board of D166 (docs/specs/boards.md, "Verification": "the board
 * of the hand trial"), with `pours` put in after its nets as it is given.
 * Its socket names `parts/usb_c.kicad_mod`, which is `TRIAL_USB_C`.
 */
export function trialBoard(pours: string): string {
	return `{
	// A light that runs from USB-C: a regulator, a chip, a socket from a KiCad footprint file, and two lights, one on the bottom.
	"board": 1,
	"outline": { "rect": [50, 34], "round": 2 },
	"rules": { "clearance": 0.15, "width": 0.2 },
	"holes": [
		{ "name": "H1", "at": [-21, 13], "diameter": 3.2 },
		{ "name": "H2", "at": [21, 13], "diameter": 3.2 }
	],
	"parts": [
		{ "name": "J1", "footprint": { "file": "parts/usb_c.kicad_mod", "overEdge": true }, "at": [0, -13.7], "value": "USB-C", "part": "USB-C-TEST",
			"pins": { "VBUS": "A4", "VBUS2": "B4", "GND": "A1", "GND2": "B1", "CC1": "A5", "CC2": "B5", "SHIELD": "S1" } },
		{ "name": "R1", "footprint": "0603", "at": [-4, -6], "rotate": 90, "value": "5k1" },
		{ "name": "R2", "footprint": "0603", "at": [4, -6], "rotate": 90, "value": "5k1" },
		{ "name": "U1", "footprint": "sot223", "at": [-12, 2], "value": "AMS1117-3.3", "pins": { "GND": 1, "VOUT": 2, "VIN": 3 } },
		{ "name": "C1", "footprint": "0805", "at": [-18, -4], "rotate": 90, "value": "10uF" },
		{ "name": "C2", "footprint": "0805", "at": [-6, 9], "value": "22uF" },
		{ "name": "U2", "footprint": "soic8", "at": [10, 4], "value": "ATtiny85",
			"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 } },
		{ "name": "C3", "footprint": "0603", "at": [10, 10.5], "value": "100nF" },
		{ "name": "R3", "footprint": "0603", "at": [18, 2], "rotate": 45, "value": "330" },
		{ "name": "D1", "footprint": "0603", "at": [18, -4], "value": "green", "pins": { "A": 1, "K": 2 } },
		{ "name": "R4", "footprint": "0603", "at": [20, -10], "side": "bottom", "value": "330" },
		{ "name": "D2", "footprint": "0603", "at": [14, -10], "side": "bottom", "value": "red", "pins": { "A": 1, "K": 2 } }
	],
	"nets": [
		{ "name": "VBUS", "pins": ["J1.VBUS", "J1.VBUS2", "U1.VIN", "C1.1"], "width": 0.4 },
		{ "name": "GND", "pins": ["J1.GND", "J1.GND2", "J1.SHIELD", "R1.2", "R2.2", "U1.GND", "C1.2", "C2.2", "U2.GND", "C3.2", "D1.K", "D2.K"], "width": 0.3 },
		{ "name": "3V3", "pins": ["U1.VOUT", "U1.4", "C2.1", "U2.VCC", "C3.1"], "width": 0.3 },
		{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },
		{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },
		{ "name": "LED1", "pins": ["U2.PB0", "R3.1"] },
		{ "name": "LED1A", "pins": ["R3.2", "D1.A"] },
		{ "name": "LED2", "pins": ["U2.PB1", "R4.1"] },
		{ "name": "LED2A", "pins": ["R4.2", "D2.A"] }
	],
	"pours": ${pours},
	"open": ["J1.A6", "J1.A7", "J1.B6", "J1.B7", "J1.A8", "J1.B8", "U2.PB5", "U2.PB3", "U2.PB4", "U2.PB2"]
}
`;
}
