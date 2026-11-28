/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The section of the agent skill about boards (docs/specs/boards.md, "The
 * command for agents"): the format of a board file as an agent writes it,
 * and the command that routes and checks one without the window. It says
 * what the specification says, in the skill's words; a test holds the
 * example to the reader of board files.
 */

/** The board file the skill shows, which the reader of board files reads without an error. */
export const BASEHALF_AGENT_BOARD_EXAMPLE = [
	'{',
	'  "board": 1,',
	'  "outline": { "rect": [46, 30], "round": 2 },',
	'  "rules": { "clearance": 0.15, "width": 0.2 },',
	'  "holes": [',
	'    { "name": "m1", "at": [-20, -12.5], "diameter": 2.7 }',
	'  ],',
	'  "parts": [',
	'    { "name": "U1", "footprint": "sot223", "at": [-4, 0], "value": "AMS1117-3.3",',
	'      "pins": { "GND": 1, "VOUT": 2, "VIN": 3 } },',
	'    { "name": "C1", "footprint": "0603", "at": [-10, 0], "rotate": 90, "value": "10uF" },',
	'    { "name": "R1", "footprint": "0603", "at": [6, 8], "value": "330" },',
	'    { "name": "D1", "footprint": "0603", "at": [10, 8], "value": "green", "pins": { "A": 1, "K": 2 } }',
	'  ],',
	'  "nets": [',
	'    { "name": "5V", "pins": ["U1.VIN", "C1.1"] },',
	'    { "name": "GND", "pins": ["U1.GND", "C1.2", "D1.K"] },',
	'    { "name": "LED", "pins": ["R1.2", "D1.A"] }',
	'  ]',
	'}'
].join('\n');

export const BASEHALF_AGENT_BOARDS_SECTION: readonly string[] = [
	'## Boards: circuit boards',
	'',
	'A file whose name ends in `.board.json` is a circuit board. It says what is on the board, where each part stands, and which pins are connected. It holds no trace: BaseHalf\'s engine draws the copper between the pins on two layers, checks what it drew, and writes the files a factory takes. To make or change a board, write this file. Lengths are millimetres and angles degrees; `x` is to the right and `y` away from the viewer, seen from the top.',
	'',
	'```json',
	BASEHALF_AGENT_BOARD_EXAMPLE,
	'```',
	'',
	'- The file is JSON, read as a world file is: comments, a comma after the last entry, and `parameters` with expressions.',
	'- `outline` is one closed outline, as the profile of a world: `rect`, `circle`, `slot`, `polygon`, or `regular`, with `center` and `round`. `thickness` is 1.6 unless given.',
	'- `rules`: `clearance` (the least gap between copper of two nets, 0.15 unless given), `width` (of a trace, 0.2), `via` (`[pad, drill]`, `[0.6, 0.3]`), and `edge` (the least distance of copper from the board\'s edge and from a hole, 0.3).',
	'- `holes` go through the board and carry no copper: `name`, `at`, `diameter`.',
	'- A part has `name`, `footprint`, and `at`, and may have `rotate` (counter to the clock seen from the top), `side` (`top` or `bottom`), `value` (what it is: `10uF`), `part` (the maker\'s number), `height`, and `pins`, which names the numbers of its footprint\'s pads.',
	'- A `footprint` is a standard one by its name, with its size in the name: `0402`, `0603`, `0805`, `1206`, `sot23`, `sot223`, `soic8`, `tssop16`, `qfn32`, `dip8`, `pinrow4`, `usbcmidmount`, and many more of the same families; a piece after `_` changes a size (`soic8_w5.3mm`, `pinrow6_p2mm`). Or it is the pads themselves: `{ "pads": [{ "pin": 1, "at": [-1, 0], "size": [1, 1.2] }, ...] }`, a pad with `"drill"` being one with a hole. A name the library does not know is an error of the file; a mistyped piece after `_` is not caught, so look at the picture.',
	'- A net has `name` and `pins`, each pin written `PART.PIN` by its name or its number (`U1.VIN`, `R1.2`), and may have `width`. A pin is in one net at most; a net has two pins or more.',
	'- Place the parts yourself, near what they connect to and clear of each other; the engine does not move them.',
	'',
	'After every change, build the board and look at it. These commands need no window of BaseHalf:',
	'',
	'- `basehalf --board \'{"check": "main.board.json"}\'` routes the board, prints a report, and exits with 0 only when the board is `ok`: every net is one piece of copper and the check has no finding. `connected` says it for each net, with the pins left apart for one that is not. Each of the `findings` has a `kind` (`connected`, `clear`, `wide`, `inside`, or `parts`), the `nets` or `parts` it is about, where it is (`at`), and a `message` with the distance measured and the distance asked. Move parts apart, turn one, or widen the board, and check again.',
	'- `basehalf --board \'{"picture": "main.board.json", "out": "main.png"}\'` writes a picture seen from the top, the copper of the two sides in two colours; `"side": "bottom"` shows the other side.',
	'- `basehalf --board \'{"export": "main.board.json", "out": "fab"}\'` writes into the folder `fab` the Gerber and drill files, `parts.csv` (what to buy), and `positions.csv` (where each part is put), only for a board that is `ok`.',
	'',
	'When the user points at something on an open board, `.bh/cache/selection.yaml` has `selected: "board"` with the file\'s `path`, and for what is selected a `part` (the part\'s name), or a `net` and, for a pad, its `pin` (`U1.VIN`), with the `point` that was clicked in the board\'s millimetres. "This resistor" is that part, and "this trace" is that net.'
];
