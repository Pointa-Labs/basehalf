/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The section of the agent skill about boards (docs/specs/boards.md, "The
 * command for agents"): the format of a board file as an agent writes it,
 * the command that routes and checks one without the window, and how a
 * board is run with its firmware (docs/specs/board-running.md). It says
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
	'  ],',
	'  "open": ["R1.1"]',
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
	'- The file is JSON, read as a world file is: comments, a comma after the last entry, `parameters` with expressions, and `shared`, the files whose parameters it has too, so that the board and the parts around it take their sizes from one place.',
	'- `outline` is one closed outline, as the profile of a world: `rect`, `circle` (its radius), `slot`, `polygon`, or `regular`, with `center` and `round`. It lies about the origin unless `center` says where: `"rect": [46, 30]` reaches from -23 to 23 and from -15 to 15. `thickness`, a field of its own beside `outline`, is 1.6 unless given.',
	'- `rules`: `clearance` (the least gap between copper of two nets, 0.15 unless given), `width` (of a trace, 0.2), `via` (`[pad, drill]`, `[0.6, 0.3]`), and `edge` (the least distance of copper from the board\'s edge and from a hole, 0.3).',
	'- `holes` go through the board and carry no copper: `name`, `at`, `diameter`.',
	'- A part has `name`, `footprint`, and `at` (where the footprint\'s origin is), and may have `rotate` (counter to the clock seen from the top), `side` (`top` or `bottom`), `value` (what it is: `10uF`), `part` (the maker\'s number), `height`, `body`, `pins`, which names the numbers of its footprint\'s pads, `body` for a part with a `height` (the part\'s own body seen from the top, in the footprint\'s directions: `[5, 2.5]`, its width and depth about the footprint\'s origin, or `{ "size": [9, 7.3], "at": [0, 2.2] }` for one whose middle is elsewhere, as a connector that reaches over the board\'s edge; it is what stands in a world, and changes nothing of the board), and `"place": false` for a part nothing is put on, such as a pad to test at: it has its copper, gets no paste, and is in neither list of an export. A part on the bottom is its footprint mirrored from left to right, as it looks seen through the board from the top, and then turned by `rotate`.',
	'- A `footprint` is a name the engine\'s library reads, with its size in the name: `0402`, `0603`, `0805`, `1206`, `sot23`, `sot23_5`, `sot223`, `soic8`, `tssop16`, `msop10`, `sod123`, `qfn32`, `dip8`, `pinrow4`, `usbcmidmount`, and more of 106 families; a piece after `_` changes one size (`pinrow6_p2mm`, `pinrow6_rows2`), and pieces follow one another (`soic8_w9.1mm_pl1.9mm`). The `footprint` command below says which pieces a name may change; what a piece measures is read from the pads it moves. Or it is the pads themselves: `{ "pads": [{ "pin": 1, "at": [-1, 0], "size": [1, 1.2] }, ...] }`, `size` being the width along `x` and the height along `y`, `round` the radius of the corners, and `drill` the diameter of a hole. Two pads may have one `pin`: they are one pin of the part, as the two legs on one side of a push button are, and the copper joins both. A name the library does not read, and a piece after `_` that changes nothing of the footprint, are errors of the file.',
	'- A name gives pads, not a promise that they fit the part you buy. Before you connect a part, look at its footprint with the `footprint` command below: which pad has which number, where pin 1 is, how large the pads are and how far apart. Hold that against the land pattern and the pin numbers in the part\'s datasheet, and where they differ write the pads yourself. One package name has several widths: the narrow `soic8` is not the wide package of 8 pins that some chips come in. In a footprint with two rows of pads, pin 1 is the upper pad of the left row and the numbers go down the left row and up the right, counter to the clock seen from the top.',
	'- A net has `name` and `pins`, each pin written `PART.PIN` by its name or its number (`U1.VIN`, `R1.2`), and may have `width`. A pin is in one net at most; a net has two pins or more. `open` at the top lists the pins you leave without a connection on purpose; a pin of a net is not in it.',
	'- Place the parts yourself, near what they connect to and clear of each other; the engine does not move them.',
	'',
	'After every change, build the board and look at it. These commands need no window of BaseHalf:',
	'',
	'- `basehalf --board \'{"check": "main.board.json"}\'` routes the board, prints a report, and exits with 0 only when the board is `ok`: every net is one piece of copper and the check has no finding. `connected` says it for each net, with the pins left apart for one that is not. Each of the `findings` has a `kind`, the `nets` or `parts` it is about, where it is (`at`), and a `message` with the distance measured and the distance asked. The kinds: `connected` (no copper joins the pins of a net), `clear` (copper of two nets, or copper and a pad of another net, touch or are nearer than `clearance`), `wide` (a trace is narrower than its net asks), `inside` (copper is nearer than `edge` to the board\'s edge or to a hole, or outside the board), `parts` (two parts of one side stand in each other\'s place, or a part stands over the edge). Move parts apart, turn one, or widen the board, and check again.',
	'- The report also says what is there, which does not change `ok`: `box`, the board as `[x1, y1, x2, y2]`; `places`, the box each part takes, which is what `parts` tests, so lay parts out by these numbers; and `unconnected`, the pins that no net names and `open` does not list. Read `unconnected` after every check: a pin there is one you forgot, one whose number you mistook, or one to put into `open`.',
	'- `basehalf --board \'{"picture": "main.board.json", "out": "main.png"}\'` writes a picture seen from the top: the copper of that side over the dimmer copper of the other, the place of each part as a thin outline, a light ring around the pad of pin 1, the pin\'s name or number on each pad that is large enough to hold it, the parts\' names, and a scale bar. `"side": "bottom"` shows the board turned over; `"size": [1600, 1200]` sets the picture\'s width and height; `"region": [x1, y1, x2, y2]` pictures that part of the board at the full size, which is how the pins of small pads are read (a part\'s box from `places` is such a region); `"nets": true` writes each net\'s name on its copper.',
	'- `basehalf --board \'{"export": "main.board.json", "out": "fab"}\'` writes into the folder `fab`, only for a board that is `ok`: the Gerber files `F_Cu.gbr` and `B_Cu.gbr` (copper), `F_Mask.gbr` and `B_Mask.gbr`, `F_Paste.gbr` and `B_Paste.gbr`, `F_SilkScreen.gbr` and `B_SilkScreen.gbr`, and `Edge_Cuts.gbr`; the drill files `drill-L1-L2.drl` and, for holes without copper, `drill_npth.drl`; `parts.csv` (what to buy); and `positions.csv` (where each part is put: `X`, `Y`, `Rotate`, `Side`). `Rotate` is the file\'s `rotate` from 0 up to 360, counter to the clock seen from the top, for a part on the bottom too.',
	'- `basehalf --board \'{"footprint": "soic8", "out": "soic8.png"}\'` reads no board. It prints what the footprint is: each pad with its `pin`, `at`, and `size`, `pin1`, the `pitch`, `padBox` (the box around the pads), `place` (the box the part takes), `read`, the name as the library was given it, and `sizes`, the count of pins and what a piece after `_` may change, each with the value this name has. `standard` is there for a plain name whose pads are a published pattern, and says which. With `out` it writes a picture of the footprint alone with the pin on each pad. `{"footprint": {"pads": [...]}}` does the same for pads you wrote.',
	'- `basehalf --board \'{"footprints": true}\'` lists the families of footprints, each with an example name and the `pieces` a name may change after `_`, with the value the example has: a length is written with `mm` (`_w7mm`), a count bare (`_rows2`), a yes as the name alone.',
	'',
	'When the user points at something on an open board, `.bh/cache/selection.yaml` has `selected: "board"` with the file\'s `path`, and for what is selected a `part` (the part\'s name), or a `net` and, for a pad, its `pin` (`U1.VIN`), with the `point` that was clicked in the board\'s millimetres. "This resistor" is that part, and "this trace" is that net.',
	'',
	'### Running a board',
	'',
	'A board with a microcontroller can be run: BaseHalf runs the firmware a compiler wrote in a model of the chip, against the circuit the nets make, and reports what the board did. Run it as you run a test, after every change of the firmware or of the nets. For that, parts say what they do with `model`; a part without one (a connector, a capacitor, a test point) is not in the circuit.',
	'',
	'```json',
	'{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "pins": { "VBUS": 1, "GND": 2 },',
	'  "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },',
	'{ "name": "U2", "footprint": "dip8", "at": [3, 0], "value": "ATtiny85",',
	'  "pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },',
	'  "model": { "is": "attiny85", "clock": 8000000, "firmware": "firmware/main.hex" } },',
	'{ "name": "R3", "footprint": "0603", "at": [10, 6], "value": "1k", "model": "resistor" },',
	'{ "name": "D1", "footprint": "0603", "at": [10, 3], "pins": { "A": 1, "K": 2 }, "model": "led" },',
	'{ "name": "SW1", "footprint": "pinrow2", "at": [-3, -7], "model": "button" }',
	'```',
	'',
	'- `supply` drives each pin named in `volts`: high for more than 0, low for 0. `regulator` (pins `VIN`, `GND`, `VOUT`, and `"volts": 3.3`, a number) drives `VOUT` high while `VIN` is high and `GND` low. `resistor` and `button` use pads 1 and 2: a resistor carries a level weakly to its other net, and a pressed button makes its two nets one. A button with four pads has two on each side of its switch, and which two are one side is in its drawing: `{ "is": "button", "between": [1, 3] }` names one pad of each side, and both pads of a side go into that side\'s net. `led` (pins `A`, `K`) is on while `A` reaches a high and `K` a low.',
	'- The microcontrollers are `atmega328p` and `attiny85`, one on a board. Name the chip\'s pins in `pins` by the chip\'s own names (`VCC`, `GND`, `PB0`, `PD1`), from the pinout of its package in the datasheet; give `clock` in hertz, as the firmware was built for, and `firmware`, the path of an Intel HEX file from the board file\'s folder. The chip runs only while its `VCC` reaches a high and its `GND` a low.',
	'- BaseHalf has no compiler. Build the firmware with one the machine has (`avr-gcc`, then `avr-objcopy -O ihex`), and if there is none, say so to the user. BaseHalf runs the `.hex` file.',
	'- `basehalf --board \'{"run": "main.board.json", "for": 2, "press": [{ "part": "SW1", "at": 0.5, "for": 0.1 }]}\'` runs the board for `for` seconds of the chip\'s own time (1 unless given, 60 at most) and prints a report. `"firmware": "build/main.hex"` runs that file in place of the one the board names; `press` presses a button at a time for a time, in seconds. It draws no copper: whether the copper joins the nets is what `check` says.',
	'- The report: `serial`, the text the chip\'s serial port sent with the pin and the speed; `lights`, for each LED the spans it was on in seconds and how many `times` it came on (a light faster than 50 times a second is given as `frequency` and `duty`); `nets`, for each net a pin of the chip drives how often it rose, with `frequency` and `duty` when the rises are even; and `findings`. The time is the chip\'s own, so the same board, firmware, and request give the same report.',
	'- The kinds of `findings`, each with `where` and the time `at` it was first so: `conflict` (two drivers hold a net to different levels), `floating` (the firmware reads an input that nothing drives and no pull-up holds), `no power` (the chip\'s supply pins do not reach a high and a low, and nothing ran), `unknown` (a weak high and a weak low both reach a net), `no resistor` (an LED lit with nothing between two drivers). The command exits with 0 only when the board ran and nothing was found.',
	'- The report says what happened, not whether that is what was wanted: read it against what the product is to do. It models no voltage and no current, and no part on a bus.'
];
