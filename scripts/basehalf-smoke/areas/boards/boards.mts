/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Boards in the window (docs/specs/boards.md, "The card" and "The board view", criteria 7 to 10): a window that
// shows no board loads no engine; the card of a board shows its picture, follows its file, and marks a board that
// is not right; the board view records the part and the net a click meets, turns the board over, and lists what is
// not right with a ring at its place; a world that names a board has the board on its card; the cards of a
// board and of a world follow the file they share their sizes with (docs/specs/worlds.md, "Sizes that files share");
// the card of a board follows the KiCad footprint file its part names (docs/specs/boards.md, "Footprints from KiCad
// files"); a board's pours show on its card and a click on one in its view selects its net (docs/specs/boards.md,
// "Pours"); a board with a microcontroller and its firmware runs in its view (docs/specs/board-running.md, "A run in
// the board view"); and so does a board with logic of its own and no microcontroller.

import fs from 'fs';
import path from 'path';
import { workspacePath } from '../../context.mts';
import { installAgentSkill, readSelectionRecord, SELECTION_RECORD_HEADER, selectionStatusText } from '../../lib/agentSkill.mts';
import { assertCanvasFolder, panCanvasCardTo, zoomCanvas } from '../../lib/canvas.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { waitForReading, waitUntil } from '../../lib/steps.mts';

const FOLDER = 'boards';
const BOARD_PATH = `${FOLDER}/main.board.json`;
const TRAPPED_PATH = `${FOLDER}/trapped.board.json`;
const TRAY_PATH = `${FOLDER}/tray.world.json`;
const RUNNING_PATH = `${FOLDER}/running.board.json`;
const FIRMWARE_PATH = `${FOLDER}/running.hex`;
const COUNTER_PATH = `${FOLDER}/counter.board.json`;
const SENSOR_PATH = `${FOLDER}/sensor.board.json`;
const SENSOR_FIRMWARE_PATH = `${FOLDER}/sensor.hex`;
const NETLIST_PATH = `${FOLDER}/counter.json`;
/** Criterion 7: how long a change of the file may take to show on its card, in milliseconds. */
const FOLLOW_LIMIT_MS = 3000;
/** The marks the window sets as its engines start (basehalfBoardEngineService.ts, basehalfWorldEngineService.ts). */
const BOARD_WORKER_MARK = 'basehalf/boardEngine/willStartWorker';
const BOARD_LIBRARIES_MARK = 'basehalf/boardEngine/didLoadLibraries';
const WORLD_BOARDS_MARK = 'basehalf/worldEngine/didLoadBoardLibraries';

/**
 * The measured board of the specification: 13 parts and 10 nets on two layers, 46 by 30 mm. `at` moves parts, and
 * `more` adds parts and nets, as the boards of the engine's own tests are made from it
 * (platform/basehalfBoards/test/common/basehalfBoardTestBoards.ts).
 */
function measuredBoard(changes = {}) {
	const at = (name, x, y) => JSON.stringify(changes.at?.[name] ?? [x, y]);
	const more = lines => (lines ?? []).map(line => `,\n\t\t${line}`).join('');
	return `{
	"board": 1,
	"outline": { "rect": [46, 30] },
	"rules": { "clearance": 0.15, "width": 0.2, "via": [0.6, 0.3] },
	"holes": [
		{ "name": "H1", "at": [-20, -12.5], "diameter": 2.7 },
		{ "name": "H2", "at": [20, -12.5], "diameter": 2.7 },
		{ "name": "H3", "at": [-20, 12.5], "diameter": 2.7 },
		{ "name": "H4", "at": [20, 12.5], "diameter": 2.7 }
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
	]
}
`;
}

/** The measured board with a net whose pins cannot be joined: one of its two pads lies within four pads that close a ring around it. */
const TRAPPED_BOARD = measuredBoard({
	parts: [
		'{ "name": "CAGE", "at": [-4, 9], "footprint": { "pads": [ { "pin": "G", "at": [0, 2], "size": [5, 1], "drill": 0.5 }, { "pin": "G", "at": [0, -2], "size": [5, 1], "drill": 0.5 }, { "pin": "G", "at": [-2, 0], "size": [1, 5], "drill": 0.5 }, { "pin": "G", "at": [2, 0], "size": [1, 5], "drill": 0.5 }, { "pin": "X", "at": [0, 0], "size": [1, 1] } ] } }',
		'{ "name": "TP1", "at": [3, 9], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }'
	],
	nets: ['{ "name": "TRAP", "pins": ["CAGE.X", "TP1.1"] }']
});

/** A tray with the measured board in it, its leads 0.5 above the tray's floor (D176): a world that names a board. */
const TRAY_WORLD = `{
	"world": 1,
	"objects": [
		{ "name": "tray", "color": "#c9ced6", "steps": [
			{ "name": "body", "do": "box", "from": [-26, -18, 0], "to": [26, 18, 8] },
			{ "name": "hollow", "do": "box", "mode": "cut", "from": [-24, -16, 2], "to": [24, 16, 9] }
		] },
		{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 4] }
	]
}
`;

/** The sizes a board and the world that holds it agree on, a board that takes its outline from them, and a tray as long as the board with the board on it. */
const SIZES_PATH = `${FOLDER}/sizes.world.json`;
const SIZED_BOARD_PATH = `${FOLDER}/sized.board.json`;
const SIZED_WORLD_PATH = `${FOLDER}/sized.world.json`;
const sizesWorld = width => `{ "world": 1, "parameters": { "board_w": ${width}, "board_d": 30 }, "objects": [] }\n`;
const SIZED_BOARD = `{
	"board": 1,
	"shared": ["sizes.world.json"],
	"outline": { "rect": ["board_w", "board_d"] },
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-4, 0], "value": "330", "height": 0.5 },
		{ "name": "D1", "footprint": "0603", "at": [4, 0], "value": "green", "height": 0.6, "pins": { "A": 1, "K": 2 } }
	],
	"nets": [ { "name": "LED", "pins": ["R1.2", "D1.A"] } ],
	"open": ["R1.1", "D1.K"]
}
`;
const SIZED_WORLD = `{
	"world": 1,
	"shared": ["sizes.world.json"],
	"objects": [
		{ "name": "tray", "color": "#c9ced6", "steps": [
			{ "name": "body", "do": "box", "from": ["-board_w / 2 - 3", "-board_d / 2 - 3", 0], "to": ["board_w / 2 + 3", "board_d / 2 + 3", 2] }
		] },
		{ "name": "pcb", "board": "sized.board.json", "at": [0, 0, 2] }
	]
}
`;

/**
 * A board that runs: an ATtiny85 behind a regulator, a light on PB4, a second light on PB1, and a button from PB3 to
 * ground. It is the board of the engine's own test of a run (platform/basehalfBoards/test/node/basehalfBoardRunning.test.ts),
 * with its firmware named.
 */
const RUNNING_BOARD = `{
	"board": 1,
	"outline": { "rect": [30, 20], "round": 2 },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "sot23_5", "at": [-5, 0], "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
		{ "name": "U2", "footprint": "soic8", "at": [3, 0], "value": "ATtiny85",
			"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
			"model": { "is": "attiny85", "clock": 8000000, "firmware": "running.hex" } },
		{ "name": "R3", "footprint": "0603", "at": [10, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [10, 3], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R5", "footprint": "0603", "at": [10, -3], "model": "resistor" },
		{ "name": "D2", "footprint": "0603", "at": [10, -6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R6", "footprint": "0603", "at": [-3, 7], "model": "resistor" },
		{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-3, -7], "model": "button" }
	],
	"nets": [
		{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN", "U1.EN"] },
		{ "name": "3V3", "pins": ["U1.VOUT", "U2.VCC"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "D1.K", "D2.K", "SW1.2", "R6.2"] },
		{ "name": "WAVE", "pins": ["U2.PB0", "R6.1"] },
		{ "name": "LED", "pins": ["U2.PB4", "R3.1"] },
		{ "name": "LED_A", "pins": ["R3.2", "D1.A"] },
		{ "name": "PRESSED", "pins": ["U2.PB1", "R5.1"] },
		{ "name": "PRESSED_A", "pins": ["R5.2", "D2.A"] },
		{ "name": "BUTTON", "pins": ["U2.PB3", "SW1.1"] }
	]
}
`;

/**
 * Its firmware, 88 bytes, as the file a compiler writes (platform/basehalfBoards/test/common/basehalfBoardTestFirmware.ts
 * says what each part of it does): PB4 turns every quarter of a second, and PB1 is high while PB3 is low.
 */
const RUNNING_FIRMWARE = [
	':100000000EC0189518951895189518951895189567',
	':10001000189518951CC0189518951895189502E014',
	':100020000EBF0FE50DBF03E107BB08E008BB02E40C',
	':100030000ABD0CE709BD00E109BF03E003BF1AEFE9',
	':100040007894B39902C0C19AFCCFC198FACF1150ED',
	':0800500011F41AEFB49A18959F',
	':00000001FF',
	''
].join('\n');

/**
 * A board that runs logic of its own and has no microcontroller: a clock of 1 kHz, a counter of four bits that a button
 * resets, and a light on its highest bit and on `full`. It is the board of the engine's own test of logic
 * (platform/basehalfBoards/test/common/basehalfBoardTestNetlists.ts).
 */
const COUNTER_BOARD = `{
	"board": 1,
	"outline": { "rect": [40, 24] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-16, 0], "rotate": 90, "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
		{ "name": "X1", "footprint": "sot23", "at": [-8, 6], "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": { "is": "clock", "hertz": 1000 } },
		{ "name": "U1", "footprint": "soic14", "at": [2, 0], "value": "counter",
			"pins": { "clk": 1, "rst": 2, "en": 3, "GND": 7, "count_3": 8, "full": 9, "VCC": 14 },
			"model": { "is": "logic", "netlist": "counter.json" } },
		{ "name": "R1", "footprint": "0603", "at": [-8, -6], "model": "resistor" },
		{ "name": "SW1", "footprint": "pinrow2", "at": [-8, -10], "model": "button" },
		{ "name": "R2", "footprint": "0603", "at": [12, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [16, 6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R3", "footprint": "0603", "at": [12, -6], "model": "resistor" },
		{ "name": "D2", "footprint": "0603", "at": [16, -6], "pins": { "A": 1, "K": 2 }, "model": "led" }
	],
	"nets": [
		{ "name": "3V3", "pins": ["J1.V", "X1.VCC", "U1.VCC", "U1.en", "SW1.1"] },
		{ "name": "GND", "pins": ["J1.G", "X1.GND", "U1.GND", "R1.2", "D1.K", "D2.K"] },
		{ "name": "CLK", "pins": ["X1.OUT", "U1.clk"] },
		{ "name": "RST", "pins": ["U1.rst", "SW1.2", "R1.1"] },
		{ "name": "HIGH_BIT", "pins": ["U1.count_3", "R2.1"] },
		{ "name": "D1_A", "pins": ["R2.2", "D1.A"] },
		{ "name": "FULL", "pins": ["U1.full", "R3.1"] },
		{ "name": "D2_A", "pins": ["R3.2", "D2.A"] }
	]
}
`;

/**
 * Its netlist, as a synthesizer wrote it for a counter that is reset with the clock, counts while it is enabled, and says
 * when it is full (the same file of the engine's tests has the description it was written from), and the netlist of a
 * latch, which is not run.
 */
const COUNTER_NETLIST = '{"creator":"Yosys 0.70","modules":{"counter":{"attributes":{"top":"00000000000000000000000000000001","src":"counter.v:2.1-8.10"},"ports":{"clk":{"direction":"input","bits":[2]},"rst":{"direction":"input","bits":[3]},"en":{"direction":"input","bits":[4]},"count":{"direction":"output","bits":[5,6,7,8]},"full":{"direction":"output","bits":[9]}},"cells":{"$abc$182$blif$182$0":{"hide_name":1,"type":"$_NOT_","parameters":{},"attributes":{},"port_directions":{"A":"input","Y":"output"},"connections":{"A":[5],"Y":[10]}},"$abc$182$blif$182$1":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[6],"B":[5],"Y":[11]}},"$abc$182$blif$182$2":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[7],"B":[11],"Y":[12]}},"$abc$182$blif$182$3":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[8],"B":[12],"Y":[9]}},"$abc$182$blif$182$4":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[8],"B":[12],"Y":[13]}},"$abc$182$blif$182$5":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[7],"B":[11],"Y":[14]}},"$abc$182$blif$182$6":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[6],"B":[5],"Y":[15]}},"$auto$ff.cc:337:slice$104":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[10],"E":[4],"Q":[5],"R":[3]}},"$auto$ff.cc:337:slice$105":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[15],"E":[4],"Q":[6],"R":[3]}},"$auto$ff.cc:337:slice$106":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[14],"E":[4],"Q":[7],"R":[3]}},"$auto$ff.cc:337:slice$107":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[13],"E":[4],"Q":[8],"R":[3]}}},"netnames":{"$abc$182$new_n11":{"hide_name":1,"bits":[11],"attributes":{}},"$abc$182$new_n12":{"hide_name":1,"bits":[12],"attributes":{}},"$auto$alumacc.cc:578:replace_alu$12.P":{"hide_name":1,"bits":[10,6,7,8],"attributes":{"force_downto":"00000000000000000000000000000001","src":"counter.v:5.25-5.37|/share/techmap.v:287.21-287.22"}},"$auto$alumacc.cc:578:replace_alu$12.Y":{"hide_name":1,"bits":[10,15,14,13],"attributes":{"force_downto":"00000000000000000000000000000001","src":"counter.v:5.25-5.37|/share/techmap.v:270.26-270.27"}},"clk":{"hide_name":0,"bits":[2],"attributes":{"src":"counter.v:2.27-2.30"}},"count":{"hide_name":0,"bits":[5,6,7,8],"attributes":{"src":"counter.v:2.80-2.85"}},"en":{"hide_name":0,"bits":[4],"attributes":{"src":"counter.v:2.59-2.61"}},"full":{"hide_name":0,"bits":[9],"attributes":{"src":"counter.v:2.99-2.103"}},"rst":{"hide_name":0,"bits":[3],"attributes":{"src":"counter.v:2.43-2.46"}}}}}}';
const LATCH_NETLIST = '{"creator":"Yosys 0.70","modules":{"latch":{"attributes":{"top":"00000000000000000000000000000001","src":"latch.v:2.1-6.10"},"ports":{"en":{"direction":"input","bits":[2]},"d":{"direction":"input","bits":[3]},"q":{"direction":"output","bits":[4]}},"cells":{"$auto$ff.cc:337:slice$87":{"hide_name":1,"type":"$_DLATCH_P_","parameters":{},"attributes":{"src":"latch.v:3.2-5.5"},"port_directions":{"D":"input","E":"input","Q":"output"},"connections":{"D":[3],"E":[2],"Q":[4]}}},"netnames":{"d":{"hide_name":0,"bits":[3],"attributes":{"src":"latch.v:2.40-2.41"}},"en":{"hide_name":0,"bits":[2],"attributes":{"src":"latch.v:2.25-2.27"}},"q":{"hide_name":0,"bits":[4],"attributes":{"src":"latch.v:2.54-2.55"}}}}}}';

function writeBoard(changes) {
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), measuredBoard(changes), 'utf8');
}

const marks = page => page.evaluate(() => performance.getEntriesByType('mark').map(mark => mark.name).filter(name => name.startsWith('basehalf/')));
const cardOf = (page, cardPath) => page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${cardPath}"]`);

/** What the card of a board or of a world shows: its picture's address once the picture is drawn, what is drawn in it, and its mark. */
function readCard(page, cardPath, kind = 'board') {
	return cardOf(page, cardPath).evaluate((element, kind) => {
		const face = element.querySelector(`.basehalf-canvas-card-${kind}`);
		const image = face?.querySelector(`img.basehalf-canvas-card-${kind}-picture`);
		const mark = face?.querySelector(`.basehalf-canvas-card-${kind}-mark`);
		const drawn = image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0;
		let covered = null;
		let corner = null;
		if (drawn) {
			// How many points of the picture something covers: the picture is clear around the board and where no body is.
			const canvas = document.createElement('canvas');
			canvas.width = image.naturalWidth;
			canvas.height = image.naturalHeight;
			const context = canvas.getContext('2d');
			context.drawImage(image, 0, 0);
			const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
			covered = 0;
			for (let index = 3; index < pixels.length; index += 4) {
				if (pixels[index] > 127) {
					covered++;
				}
			}
			corner = pixels[3];
		}
		return {
			state: face?.getAttribute(`data-${kind}`) ?? null,
			words: face?.querySelector(`.basehalf-canvas-card-${kind}-words`)?.textContent ?? null,
			source: drawn ? image.currentSrc || image.src : null,
			size: drawn ? [image.naturalWidth, image.naturalHeight] : null,
			covered,
			corner,
			marked: mark instanceof HTMLElement && !mark.hidden,
			hover: mark?.getAttribute('data-basehalf-hover') ?? null,
			title: mark?.hasAttribute('title') ?? false
		};
	}, kind);
}

/** Waits until the card of a file shows another picture than `before`, and answers how long that took. */
async function waitForNewPicture(page, cardPath, kind, before, started) {
	await page.waitForFunction(([cardPath, kind, before]) => {
		const image = document.querySelector(`.basehalf-canvas-card[data-basehalf-card-path="${cardPath}"] img.basehalf-canvas-card-${kind}-picture`);
		return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && (image.currentSrc || image.src) !== before;
	}, [cardPath, kind, before], { timeout: 30_000, polling: 50 }).catch(async error => {
		throw new Error(`The card of ${cardPath} must show a new picture when its file changes: ${JSON.stringify(await readCard(page, cardPath, kind))}`, { cause: error });
	});
	return Date.now() - started;
}

/**
 * Criterion 10, and the first half of criterion 7: a window that shows no board card loads neither the worker
 * nor the engine; the first card of a board starts both, and shows the board's picture on the card's own background.
 */
export async function assertBoardEngineStartsWithTheFirstBoardCard(page) {
	// The folder of boards is a card of the root canvas, and no board is shown yet.
	fs.mkdirSync(path.join(workspacePath, FOLDER), { recursive: true });
	writeBoard();
	fs.writeFileSync(path.join(workspacePath, TRAPPED_PATH), TRAPPED_BOARD, 'utf8');
	await cardOf(page, FOLDER).waitFor({ state: 'visible', timeout: 20_000 });
	// Long enough for a worker that started with the window, or with the folder's card, to say so.
	await page.waitForTimeout(1500);
	const before = { marks: await marks(page), boardCards: await page.locator('.basehalf-canvas-card-board').count(), workers: page.workers().length };
	if (before.marks.length > 0 || before.boardCards > 0) {
		throw new Error(`A window that shows no board card loads neither the worker nor the engine: ${JSON.stringify(before)}`);
	}

	const started = Date.now();
	await cardOf(page, FOLDER).dblclick();
	await assertCanvasFolder(page, FOLDER);
	await zoomCanvas(page, 'fit');
	const shown = await waitForReading(() => readCard(page, BOARD_PATH), read => read.state === 'picture' && read.source !== null, 'the card of the measured board to show its picture', 60_000);
	console.log(`[basehalf-smoke] the first card of a board showed its picture ${Date.now() - started} ms after its folder was opened, with the engine started for it`);
	// The picture is 4:3, the board covers a good part of it, and it is clear around the board: its first point is.
	if (shown.marked || shown.size[0] !== 960 || shown.size[1] !== 720 || !(shown.covered > 960 * 720 / 4) || shown.corner !== 0) {
		throw new Error(`The card of a board that is right shows its picture, 4:3, on the card's own background, without a mark: ${JSON.stringify(shown)}`);
	}
	const after = { marks: await marks(page), workers: page.workers().length };
	if (!after.marks.includes(BOARD_WORKER_MARK) || !after.marks.includes(BOARD_LIBRARIES_MARK) || after.marks.includes(WORLD_BOARDS_MARK) || !(after.workers > before.workers)) {
		throw new Error(`The first card of a board starts the worker and loads the engine, and nothing of worlds: ${JSON.stringify({ before, after })}`);
	}
}

/** Criterion 7: the card shows the changed picture within three seconds after an agent moves a part in the file. */
export async function assertBoardCardFollowsItsFile(page) {
	// The card of the board whose net cannot be joined is drawn first, so that the engine is free for this card.
	const trapped = await waitForReading(() => readCard(page, TRAPPED_PATH), read => read.state === 'picture' && read.marked, 'the card of the board with a net that cannot be joined to be marked', 120_000);
	if (trapped.hover !== '1 net is not connected' || trapped.title) {
		throw new Error(`The mark of a board says how many nets are not connected, in BaseHalf's own hover: ${JSON.stringify(trapped)}`);
	}
	const shown = await readCard(page, BOARD_PATH);
	const started = Date.now();
	writeBoard({ at: { R4: [12, 10.5], D1: [16, 10.5] } });
	const took = await waitForNewPicture(page, BOARD_PATH, 'board', shown.source, started);
	if (took > FOLLOW_LIMIT_MS) {
		throw new Error(`The card must show the moved part within ${FOLLOW_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the card of the board showed the moved parts after ${took} ms`);
	const changed = await readCard(page, BOARD_PATH);
	if (changed.state !== 'picture' || changed.marked) {
		throw new Error(`The new picture is of the board with the moved parts, which is right: ${JSON.stringify(changed)}`);
	}
	// A file with an error shows its first error's words on the grey face, and the board put right its picture again.
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), measuredBoard().replace('"sot223"', '"sot999x"'), 'utf8');
	const wrong = await waitForReading(() => readCard(page, BOARD_PATH), read => read.state === 'face', 'the card of a board with an error of its file to say so', 30_000);
	if (wrong.words !== 'The library of footprints reads no footprint named "sot999x".') {
		throw new Error(`The grey face says the first error of the file: ${JSON.stringify(wrong)}`);
	}
	writeBoard();
	await waitForReading(() => readCard(page, BOARD_PATH), read => read.state === 'picture' && !read.marked, 'the board put right to show its picture', 30_000);
}

/** A world that names a board has the board on its card, and follows the board file (worlds, "A board in a world"). */
export async function assertWorldWithABoardShowsItOnItsCard(page) {
	fs.writeFileSync(path.join(workspacePath, TRAY_PATH), TRAY_WORLD, 'utf8');
	await cardOf(page, TRAY_PATH).waitFor({ state: 'visible', timeout: 20_000 });
	const shown = await waitForReading(() => readCard(page, TRAY_PATH, 'world'), read => read.state === 'picture' && read.source !== null, 'the card of the world with a board to show its picture', 60_000);
	if (shown.marked || !(shown.covered > 960 * 720 / 5)) {
		throw new Error(`The card of a world with a board shows the tray and the board, without a mark: ${JSON.stringify(shown)}`);
	}
	if (!(await marks(page)).includes(WORLD_BOARDS_MARK)) {
		throw new Error(`The worker of worlds loads the libraries of boards for a world that names a board: ${JSON.stringify(await marks(page))}`);
	}
	// The board gets a part that stands 20 mm high: the world file is as it was, and its picture is another.
	const started = Date.now();
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), measuredBoard().replace('"value": "6x6 tactile", "height": 4.3', '"value": "6x6 tactile", "height": 20'), 'utf8');
	const took = await waitForNewPicture(page, TRAY_PATH, 'world', shown.source, started);
	console.log(`[basehalf-smoke] the card of the world showed the changed board after ${took} ms`);
	const changed = await readCard(page, TRAY_PATH, 'world');
	if (changed.state !== 'picture' || changed.marked || changed.covered === shown.covered) {
		throw new Error(`The new picture is of the world with the changed board: ${JSON.stringify({ shown, changed })}`);
	}
	// A board that is not there fails its object alone: the tray is drawn, and the card is marked.
	fs.writeFileSync(path.join(workspacePath, TRAY_PATH), TRAY_WORLD.replace('main.board.json', 'gone.board.json'), 'utf8');
	const marked = await waitForReading(() => readCard(page, TRAY_PATH, 'world'), read => read.marked, 'the card of a world whose board is not there to be marked', 30_000);
	if (marked.state !== 'picture' || marked.hover !== '1 object could not be built') {
		throw new Error(`A board that is not there is an object that could not be built: ${JSON.stringify(marked)}`);
	}
	fs.rmSync(path.join(workspacePath, TRAY_PATH));
	writeBoard();
	await cardOf(page, TRAY_PATH).waitFor({ state: 'detached', timeout: 20_000 });
}

/**
 * Sizes that files share (worlds, criterion 32): the card of a board and the card of a world that holds it follow
 * the file both take their sizes from. A size changed there shows on both cards, a file of sizes that goes is
 * said on both in words that name it, and one that is back builds both again.
 */
export async function assertCardsFollowTheSizesTheirFilesShare(page) {
	fs.writeFileSync(path.join(workspacePath, SIZES_PATH), sizesWorld(46), 'utf8');
	fs.writeFileSync(path.join(workspacePath, SIZED_BOARD_PATH), SIZED_BOARD, 'utf8');
	fs.writeFileSync(path.join(workspacePath, SIZED_WORLD_PATH), SIZED_WORLD, 'utf8');
	const pictured = (cardPath, kind) => waitForReading(() => readCard(page, cardPath, kind), read => read.state === 'picture' && read.source !== null && !read.marked, `the card of ${cardPath} to show its picture`, 60_000);
	const board = await pictured(SIZED_BOARD_PATH, 'board');
	const world = await pictured(SIZED_WORLD_PATH, 'world');

	// An agent makes the board wider in the one file: neither the board file nor the world file changes, and both cards show another picture.
	const started = Date.now();
	fs.writeFileSync(path.join(workspacePath, SIZES_PATH), sizesWorld(60), 'utf8');
	const [boardTook, worldTook] = await Promise.all([waitForNewPicture(page, SIZED_BOARD_PATH, 'board', board.source, started), waitForNewPicture(page, SIZED_WORLD_PATH, 'world', world.source, started)]);
	if (boardTook > FOLLOW_LIMIT_MS || worldTook > FOLLOW_LIMIT_MS) {
		throw new Error(`Both cards must show a changed shared size within ${FOLLOW_LIMIT_MS} ms: the board took ${boardTook} ms and the world ${worldTook} ms`);
	}
	console.log(`[basehalf-smoke] the cards showed the changed shared size after ${boardTook} ms (board) and ${worldTook} ms (world)`);
	const [widerBoard, widerWorld] = [await readCard(page, SIZED_BOARD_PATH), await readCard(page, SIZED_WORLD_PATH, 'world')];
	// A board twice as wide as deep covers less of a picture of 4:3 than one of 46 by 30, and the tray under it is longer.
	if (widerBoard.state !== 'picture' || widerBoard.marked || !(widerBoard.covered < board.covered * 0.95) || widerWorld.state !== 'picture' || widerWorld.marked || widerWorld.covered === world.covered) {
		throw new Error(`The new pictures are of the wider board: ${JSON.stringify({ board, widerBoard, world, widerWorld })}`);
	}

	// The file of sizes goes: both files are refused at the place that names it, in words that name it from their folder.
	fs.rmSync(path.join(workspacePath, SIZES_PATH));
	const missing = '"sizes.world.json" is not there or cannot be read.';
	const refused = (cardPath, kind) => waitForReading(() => readCard(page, cardPath, kind), read => read.state === 'face' && read.words === missing, `the card of ${cardPath} to say that its sizes are not there`, 30_000);
	await refused(SIZED_BOARD_PATH, 'board');
	await refused(SIZED_WORLD_PATH, 'world');
	// It appears again: both cards show their pictures without another change of their own files.
	fs.writeFileSync(path.join(workspacePath, SIZES_PATH), sizesWorld(46), 'utf8');
	await pictured(SIZED_BOARD_PATH, 'board');
	await pictured(SIZED_WORLD_PATH, 'world');

	for (const cardPath of [SIZED_WORLD_PATH, SIZED_BOARD_PATH, SIZES_PATH]) {
		fs.rmSync(path.join(workspacePath, cardPath));
		await cardOf(page, cardPath).waitFor({ state: 'detached', timeout: 20_000 });
	}
}

const FOOTPRINT_BOARD_PATH = `${FOLDER}/pads.board.json`;
const FOOTPRINT_PATH = `${FOLDER}/parts/pads.kicad_mod`;
/** A footprint file as KiCad writes one, of two rounded pads of a size. */
const padsFootprint = size => `(footprint "pads"\n\t(version 20240108)\n\t(generator "pcbnew")\n\t(layer "F.Cu")\n${[-2, 2].map((x, index) => `\t(pad "${index + 1}" smd roundrect\n\t\t(at ${x} 0)\n\t\t(size ${size} ${size})\n\t\t(layers "F.Cu" "F.Paste" "F.Mask")\n\t\t(roundrect_rratio 0.25)\n\t)\n`).join('')})\n`;
const FOOTPRINT_BOARD = JSON.stringify({ board: 1, outline: { rect: [12, 8] }, parts: [{ name: 'J1', footprint: 'parts/pads.kicad_mod', at: [0, 0] }], nets: [] }, undefined, '\t');

/**
 * Footprints from KiCad files (boards, criterion 20): the card of a board follows the footprint file its part
 * names as it follows a file it shares sizes with. Larger pads in the file show on the card within the time of
 * criterion 7, a file that goes is said in words that name it, and one that is back shows the board again.
 */
export async function assertBoardCardFollowsItsFootprintFile(page) {
	fs.mkdirSync(path.join(workspacePath, FOLDER, 'parts'), { recursive: true });
	fs.writeFileSync(path.join(workspacePath, FOOTPRINT_PATH), padsFootprint(1), 'utf8');
	fs.writeFileSync(path.join(workspacePath, FOOTPRINT_BOARD_PATH), FOOTPRINT_BOARD, 'utf8');
	// The card is placed after the cards of the steps before, and the canvas is moved so that it is in view.
	await cardOf(page, FOOTPRINT_BOARD_PATH).waitFor({ state: 'visible', timeout: 20_000 });
	const canvasBox = await page.locator('.basehalf-canvas-cards').boundingBox();
	await panCanvasCardTo(page, cardOf(page, FOOTPRINT_BOARD_PATH), { x: canvasBox.x + 60, y: canvasBox.y + 60 });
	const pictured = () => waitForReading(() => readCard(page, FOOTPRINT_BOARD_PATH), read => read.state === 'picture' && read.source !== null && !read.marked, 'the card of the board of a footprint file to show its picture', 60_000);
	const shown = await pictured();

	// An agent makes the pads larger in the footprint file: the board file is as it was, and the card shows another picture.
	const started = Date.now();
	fs.writeFileSync(path.join(workspacePath, FOOTPRINT_PATH), padsFootprint(2), 'utf8');
	const took = await waitForNewPicture(page, FOOTPRINT_BOARD_PATH, 'board', shown.source, started);
	if (took > FOLLOW_LIMIT_MS) {
		throw new Error(`The card must show the changed footprint file within ${FOLLOW_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the card of the board showed the changed footprint file after ${took} ms`);

	// The footprint file goes: the board file is refused at the part's footprint, in words that name the file from the board's folder.
	fs.rmSync(path.join(workspacePath, FOOTPRINT_PATH));
	const missing = 'The footprint file "parts/pads.kicad_mod" is not there or cannot be read.';
	await waitForReading(() => readCard(page, FOOTPRINT_BOARD_PATH), read => read.state === 'face' && read.words === missing, 'the card of the board to say that its footprint file is not there', 30_000);
	// It is back: the card shows the board again without a change of the board file.
	fs.writeFileSync(path.join(workspacePath, FOOTPRINT_PATH), padsFootprint(1), 'utf8');
	await pictured();

	fs.rmSync(path.join(workspacePath, FOOTPRINT_BOARD_PATH));
	fs.rmSync(path.join(workspacePath, FOLDER, 'parts'), { recursive: true });
	await cardOf(page, FOOTPRINT_BOARD_PATH).waitFor({ state: 'detached', timeout: 20_000 });
}

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-board-view');
const stage = page => view(page).locator('.basehalf-board-view-stage');
const readView = page => view(page).evaluate(element => ({
	state: element.getAttribute('data-board-state'),
	builds: Number(element.getAttribute('data-board-builds') ?? 0),
	look: element.getAttribute('data-board-look'),
	strongPads: Number(element.getAttribute('data-board-strong-pads') ?? 0),
	ring: element.getAttribute('data-board-ring'),
	problems: [...element.querySelectorAll('.basehalf-board-view-problems:not(.hidden) .basehalf-board-view-problem')].map(line => line.textContent),
	pressed: [...element.querySelectorAll('.basehalf-board-view-problems:not(.hidden) button.basehalf-board-view-problem')].map(line => line.getAttribute('aria-pressed')),
	selected: [...element.querySelectorAll('.basehalf-board-view-selected:not(.hidden) > span')].map(part => part.textContent),
	zoom: element.querySelector('[data-testid="board-zoom-value"]')?.textContent ?? null,
	sides: ['top', 'bottom'].map(side => element.querySelector(`[data-testid="board-side-${side}"]`)?.getAttribute('aria-pressed')),
	// Run, or Stop while the board runs; nothing for a board that has no such control.
	control: element.querySelector('[data-testid="board-run"]:not(.hidden)')?.textContent ?? null
}));

/** Where a place of the board is in the window, as the view looks at the board now. */
async function placeInWindow(page, x, y) {
	const box = await stage(page).boundingBox();
	const [side, centerX, centerY, scale] = (await view(page).getAttribute('data-board-look')).split(' ');
	const down = side === 'top' ? -1 : 1;
	return [box.x + box.width / 2 + (x - Number(centerX)) * Number(scale), box.y + box.height / 2 + down * (y - Number(centerY)) * Number(scale)];
}

async function waitForBuildAfter(page, builds) {
	await page.waitForFunction(builds => Number(document.querySelector('.basehalf-card-detail-surface.active .basehalf-board-view')?.getAttribute('data-board-builds')) > builds, builds, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The changed board must be built again in the open view: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	// The board is drawn at the next frame, and what the view says of itself is of what it drew.
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));
}

/**
 * How much of the stage is white, the colour of the rim around what is selected: in pixels of the view, so that a
 * screen of any ratio of its own pixels to them gives the same count.
 */
function readStage(page) {
	return view(page).evaluate(element => {
		const canvas = element.querySelector('canvas.basehalf-board-view-canvas');
		const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
		const ratio = canvas.width / canvas.clientWidth;
		let white = 0;
		for (let at = 0; at < pixels.length; at += 4) {
			if (pixels[at] > 250 && pixels[at + 1] > 250 && pixels[at + 2] > 250 && pixels[at + 3] === 255) {
				white++;
			}
		}
		return { white: Math.round(white / (ratio * ratio)), ratio };
	});
}

/** Where the view says the traces of the side it looks at lie, in the board's millimetres: the middle of each piece, the longest first. */
async function tracePlaces(page) {
	return ((await view(page).getAttribute('data-board-traces')) ?? '').split(' ').filter(Boolean).map(place => place.split(',').map(Number));
}

/**
 * Criterion 8: in the board view a click on the regulator records `part: "U1"` for agents; a click on a trace of
 * the net GND records `net: "GND"` and draws every pad of that net stronger; Bottom shows the other side with `x`
 * to the right.
 */
export async function assertBoardViewRecordsThePartAndTheNet(page) {
	const started = Date.now();
	await cardOf(page, BOARD_PATH).locator('.basehalf-canvas-card-board').dblclick();
	await assertCardDetail(page, 'main.board.json');
	await view(page).waitFor({ state: 'visible', timeout: 20_000 });
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-board-view')?.getAttribute('data-board-state') === 'built', null, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The board was not built: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	console.log(`[basehalf-smoke] the board view was open and built after ${Date.now() - started} ms`);
	const opened = await readView(page);
	if (opened.builds !== 1 || opened.problems.length > 0 || opened.zoom !== '100%' || opened.selected.length > 0 || !opened.look.startsWith('top ') || opened.sides.join() !== 'true,false') {
		throw new Error(`The board view must open on the board from the top, fitted, with nothing selected: ${JSON.stringify(opened)}`);
	}
	// The measured board says of no part what it does: it has no microcontroller to run, and no control for it.
	if (opened.control !== null) {
		throw new Error(`A board without a microcontroller has no Run: ${JSON.stringify(opened)}`);
	}
	const projections = await page.locator('.basehalf-card-detail-projection').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label') ?? button.textContent));
	// The board view, its schematic (D194), and Source, in that order.
	if (projections.join() !== 'Board,Schematic,Source') {
		throw new Error(`A board file has the board view, the schematic, and Source, in that order: ${JSON.stringify(projections)}`);
	}
	await page.waitForFunction(() => document.activeElement?.classList.contains('basehalf-board-view-stage'), null, { timeout: 10_000 }).catch(error => {
		throw new Error('The board view must take the keyboard when Card Detail has opened', { cause: error });
	});

	await installAgentSkill(page);
	const board = `${SELECTION_RECORD_HEADER}selected: "board"\npath: "${BOARD_PATH}"\n`;
	await waitUntil(() => readSelectionRecord() === board, 'the open board to be recorded', 10_000).catch(error => {
		throw new Error(`An open board view records the board: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	const plain = await readStage(page);

	// The regulator stands at [-4, 0]: its place between its pads and its tab.
	await page.mouse.click(...await placeInWindow(page, -4, 1.2));
	const part = /^selected: "board"\npath: "boards\/main\.board\.json"\npart: "U1"\npoint: \[-4(\.\d+)?, 1\.2(\d+)?\]\n$/;
	await waitUntil(() => part.test((readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length)), 'the clicked part to be recorded', 10_000).catch(error => {
		throw new Error(`A click on the regulator records the part: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	await page.waitForFunction(() => document.querySelector('.basehalf-agent-selection-text')?.textContent === 'U1', null, { timeout: 10_000 }).catch(async error => {
		throw new Error(`The status bar names the part: it shows ${JSON.stringify(await selectionStatusText(page))}`, { cause: error });
	});
	const selectedPart = await readView(page);
	if (selectedPart.selected.join(' | ') !== 'U1 | AMS1117-3.3 | sot223') {
		throw new Error(`The view shows the part's name, its value, and its footprint: ${JSON.stringify(selectedPart)}`);
	}

	// A trace of GND: the traces of the top are tried one after another until one of GND is met. Where they are is the
	// view's own word, in millimetres of the board, taken to the window through its look, so that the click meets a trace at
	// any ratio of the screen's pixels.
	const traces = await tracePlaces(page);
	let net;
	let tried = 0;
	for (const [x, y] of traces) {
		tried++;
		await page.mouse.click(...await placeInWindow(page, x, y));
		const read = await readView(page);
		if (read.selected.join(' | ') === 'GND') {
			net = read;
			break;
		}
	}
	if (!net) {
		throw new Error(`No click on a trace of the top met the net GND: ${tried} places were tried, and the view shows ${JSON.stringify(await readView(page))}`);
	}
	const recordedNet = /^selected: "board"\npath: "boards\/main\.board\.json"\nnet: "GND"\npoint: \[-?[\d.]+, -?[\d.]+\]\n$/;
	await waitUntil(() => recordedNet.test((readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length)), 'the clicked net to be recorded', 10_000).catch(error => {
		throw new Error(`A click on a trace of GND records the net: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	// GND has sixteen pins: each of their pads is drawn with the rim of what is selected, which is white.
	const strong = await waitForReading(async () => ({ ...await readView(page), white: (await readStage(page)).white }), read => read.strongPads === 16, 'every pad of GND to be drawn stronger', 10_000);
	console.log(`[basehalf-smoke] a click on a trace met GND at place ${tried} of ${traces.length}; the rim of GND is ${strong.white - plain.white} white points of the view more, at ${plain.ratio} pixels of the screen to one of the view`);
	if (!(strong.white > plain.white + 500)) {
		throw new Error(`The copper and the pads of the selected net have a rim: ${JSON.stringify({ before: plain.white, after: strong.white, ratio: plain.ratio })}`);
	}

	// The pad J2.GND goes through the board, at [-1.27, -11]: from the top it is below the middle, and from the bottom above it, at the same x.
	const fromTop = await placeInWindow(page, -1.27, -11);
	await page.mouse.click(...fromTop);
	await waitForReading(() => readView(page), read => read.selected.join(' | ') === 'GND | J2.GND', 'the pad J2.GND to be selected from the top', 10_000);
	await view(page).locator('[data-testid="board-side-bottom"]').click();
	const turned = await waitForReading(() => readView(page), read => read.look.startsWith('bottom ') && read.sides.join() === 'false,true', 'the view to show the bottom', 10_000);
	if (turned.selected.join(' | ') !== 'GND | J2.GND' || turned.zoom !== opened.zoom || turned.look.split(' ').slice(1).join(' ') !== opened.look.split(' ').slice(1).join(' ')) {
		throw new Error(`Bottom turns the board over where it is, and keeps what is selected: ${JSON.stringify({ opened, turned })}`);
	}
	const fromBottom = await placeInWindow(page, -1.27, -11);
	const box = await stage(page).boundingBox();
	const middle = box.y + box.height / 2;
	if (Math.abs(fromBottom[0] - fromTop[0]) > 0.5 || !(fromTop[1] > middle) || !(fromBottom[1] < middle) || Math.abs((fromTop[1] - middle) + (fromBottom[1] - middle)) > 0.5) {
		throw new Error(`The bottom is the board turned over, with x to the right: ${JSON.stringify({ fromTop, fromBottom, middle })}`);
	}
	// A click on nothing selects the board, and a click where the pad is from the bottom selects it again.
	await page.mouse.click(...await placeInWindow(page, 21.5, 0));
	await waitUntil(() => readSelectionRecord() === board, 'a click on nothing to select the board', 10_000);
	await page.mouse.click(...fromBottom);
	await waitForReading(() => readView(page), read => read.selected.join(' | ') === 'GND | J2.GND', 'the pad J2.GND to be selected from the bottom', 10_000).catch(async error => {
		throw new Error(`From the bottom the pad is met where it is drawn: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	await view(page).locator('[data-testid="board-side-top"]').click();
	await waitForReading(() => readView(page), read => read.look.startsWith('top '), 'the view to show the top again', 10_000);
}

/**
 * Criterion 9: with the board view open, a board that is made not `ok` in its file lists the finding in the strip,
 * and a click on the line rings its place. The view keeps its zoom through the change, and Escape closes it.
 */
export async function assertBoardViewListsWhatIsNotRight(page) {
	await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Equal' : 'Control+Equal');
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active [data-testid="board-zoom-value"]')?.textContent === '125%', null, { timeout: 10_000 }).catch(error => {
		throw new Error('The key that zooms the canvas in must zoom the board while its view has the keyboard', { cause: error });
	});
	// The board is drawn at the next frame, and what the view says of its look is of what it drew.
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));
	const before = await readView(page);
	// An agent moves the resistor R2 onto R1.
	writeBoard({ at: { R2: [-12.5, -6] } });
	await waitForBuildAfter(page, before.builds);
	const wrong = await waitForReading(() => readView(page), read => read.problems.length > 0, 'the strip to list what is not right', 10_000);
	if (wrong.state !== 'built' || wrong.zoom !== '125%' || wrong.look !== before.look || !wrong.problems.some(line => line.includes('R1') && line.includes('R2')) || wrong.ring !== null) {
		throw new Error(`The strip lists the findings of the changed board, which is seen from where it was: ${JSON.stringify({ before, wrong })}`);
	}
	// The selected pad is still there, and stays selected.
	if (wrong.selected.join(' | ') !== 'GND | J2.GND') {
		throw new Error(`A selected pad stays selected while the board has it: ${JSON.stringify(wrong)}`);
	}
	// The line that says the two resistors stand in each other's place: the lines of the nets that could not be routed for
	// it, and of their pieces, come before it (D188).
	const lines = view(page).locator('button.basehalf-board-view-problem');
	const said = (await lines.allTextContents()).findIndex(text => text.includes('"R1" and "R2" stand in each other\'s place'));
	if (said < 0) {
		throw new Error(`The strip has a line that says the two resistors stand in each other's place: ${JSON.stringify(wrong)}`);
	}
	await lines.nth(said).click();
	const ringed = await waitForReading(() => readView(page), read => read.ring !== null, 'a click on a line of the strip to ring its place', 10_000);
	const [x, y] = ringed.ring.split(' ').map(Number);
	// The two resistors stand at [-12.5, -6]: the place of what they share is on them.
	if (!(Math.abs(x + 12.5) < 2 && Math.abs(y + 6) < 2) || ringed.pressed[said] !== 'true') {
		throw new Error(`The ring is around the place of the finding, and its line says so: ${JSON.stringify(ringed)}`);
	}
	if (!(await page.evaluate(() => document.activeElement?.classList.contains('basehalf-board-view-stage')))) {
		throw new Error('A press on a line of the strip must leave the keyboard with the board');
	}

	// Put right, the board has no strip and no ring.
	writeBoard();
	await waitForBuildAfter(page, ringed.builds);
	const right = await waitForReading(() => readView(page), read => read.problems.length === 0, 'the strip to go when the board is put right', 10_000);
	if (right.ring !== null || right.zoom !== '125%') {
		throw new Error(`A board that is right has no ring, and is seen as it was: ${JSON.stringify(right)}`);
	}
	// Escape clears the selection first, and closes Card Detail when nothing is selected.
	await page.keyboard.press('Escape');
	const board = `${SELECTION_RECORD_HEADER}selected: "board"\npath: "${BOARD_PATH}"\n`;
	await waitUntil(() => readSelectionRecord() === board, 'Escape to clear the selection', 10_000).catch(error => {
		throw new Error(`Escape clears the selection and leaves the board open: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	if (!(await page.locator('.basehalf-card-detail.visible').isVisible())) {
		throw new Error('Escape with a selection must leave Card Detail open');
	}
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}

/** The share of the points of a card's picture in a colour, to a few steps of each of its parts. */
function shareOfColour(page, cardPath, colour) {
	return cardOf(page, cardPath).evaluate((element, colour) => {
		const image = element.querySelector('img.basehalf-canvas-card-board-picture');
		if (!(image instanceof HTMLImageElement) || !image.complete || image.naturalWidth === 0) {
			return 0;
		}
		const canvas = document.createElement('canvas');
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		const context = canvas.getContext('2d');
		context.drawImage(image, 0, 0);
		const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
		let found = 0;
		for (let at = 0; at < pixels.length; at += 4) {
			if (pixels[at + 3] === 255 && Math.abs(pixels[at] - colour[0]) <= 6 && Math.abs(pixels[at + 1] - colour[1]) <= 6 && Math.abs(pixels[at + 2] - colour[2]) <= 6) {
				found++;
			}
		}
		return found / (canvas.width * canvas.height);
	}, colour);
}

/**
 * Criteria 22 and 24 (D167): the measured board with GND poured on both sides with the defaults is right, and shows
 * its pours on its card without a mark, the pour of the top over the dimmer one of the bottom, under the traces; in
 * its view a click on the pour, where no other copper is, selects its net and draws every pad of GND stronger. The
 * board goes back as it was.
 */
export async function assertBoardPoursShowOnTheCardAndInTheView(page) {
	// The board's colour, the bottom's pour over it at a fifth of its strength, and the top's pour over that at half.
	const mix = (under, over, strength) => under.map((value, index) => value + (over[index] - value) * strength);
	const both = mix(mix([22, 58, 46], [64, 120, 214], 0.2), [206, 74, 58], 0.5);
	const started = Date.now();
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), measuredBoard().replace(/\n\t\]\n\}\n$/, '\n\t],\n\t"pours": [{ "net": "GND", "side": "both" }]\n}\n'), 'utf8');
	const poured = await waitForReading(async () => ({ card: await readCard(page, BOARD_PATH), share: await shareOfColour(page, BOARD_PATH, both) }), read => read.card.state === 'picture' && read.share > 0.25, 'the card of the board to show its pours', 60_000);
	console.log(`[basehalf-smoke] the card of the board showed its pours ${Date.now() - started} ms after the file was written, ${Math.round(poured.share * 100)} percent of its picture`);
	if (poured.card.marked) {
		throw new Error(`The card of a board with GND poured on both sides, which is right, has no mark: ${JSON.stringify(poured)}`);
	}

	await cardOf(page, BOARD_PATH).locator('.basehalf-canvas-card-board').dblclick();
	await assertCardDetail(page, 'main.board.json');
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-board-view')?.getAttribute('data-board-state') === 'built', null, { timeout: 60_000 });
	// Above the middle of the board's left half the top has its pour and no other copper.
	await page.mouse.click(...await placeInWindow(page, -8, 12));
	const recorded = /^selected: "board"\npath: "boards\/main\.board\.json"\nnet: "GND"\npoint: \[-[78](\.\d+)?, 1[12](\.\d+)?\]\n$/;
	await waitUntil(() => recorded.test((readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length)), 'the net of the clicked pour to be recorded', 10_000).catch(async error => {
		throw new Error(`A click on a pour records its net: the record is ${JSON.stringify(readSelectionRecord())}, the view ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	const selected = await waitForReading(() => readView(page), read => read.selected.join(' | ') === 'GND' && read.strongPads === 16, 'the net of the pour to be selected, with every pad of GND drawn stronger', 10_000);
	if (selected.problems.length > 0) {
		throw new Error(`The measured board with its pours is right: the pads its pour does not reach are no finding: ${JSON.stringify(selected)}`);
	}
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });

	// The board as it was, for the steps after this one.
	const pouredSource = (await readCard(page, BOARD_PATH)).source;
	writeBoard();
	await waitForNewPicture(page, BOARD_PATH, 'board', pouredSource, Date.now());
}

const readRun = page => view(page).evaluate(element => {
	const [time, behind] = (element.getAttribute('data-board-run-time') ?? '').split(' ').map(Number);
	return {
		state: element.getAttribute('data-board-state'),
		run: element.getAttribute('data-board-run'),
		time: Number.isFinite(time) ? time : null,
		behind: Number.isFinite(behind) ? behind : null,
		lights: (element.getAttribute('data-board-lights') ?? '').split(' ').filter(Boolean),
		pressed: element.getAttribute('data-board-pressed'),
		control: element.querySelector('[data-testid="board-run"]:not(.hidden)')?.textContent ?? null,
		shownTime: element.querySelector('[data-testid="board-run-time"]:not(.hidden)')?.textContent ?? null,
		// The lines of what is not right, and the quiet lines of what a run says that is no finding.
		problems: [...element.querySelectorAll('.basehalf-board-view-problems:not(.hidden) .basehalf-board-view-problem:not(.quiet)')].map(line => line.textContent),
		said: [...element.querySelectorAll('.basehalf-board-view-problems:not(.hidden) .basehalf-board-view-problem.quiet')].map(line => line.textContent),
		ring: element.getAttribute('data-board-ring'),
		selected: [...element.querySelectorAll('.basehalf-board-view-selected:not(.hidden) > span')].map(part => part.textContent)
	};
});

/** The colour the board is drawn in at a place of the board, as the view looks at it now. */
async function colourOnBoard(page, x, y) {
	const [left, top] = await placeInWindow(page, x, y);
	return view(page).evaluate((element, [left, top]) => {
		const canvas = element.querySelector('canvas.basehalf-board-view-canvas');
		const box = canvas.getBoundingClientRect();
		const ratio = canvas.width / box.width;
		return [...canvas.getContext('2d').getImageData(Math.round((left - box.left) * ratio), Math.round((top - box.top) * ratio), 1, 1).data];
	}, [left, top]);
}

/**
 * Running a board, criteria 8, 9, 12, and 13: the view of a board whose microcontroller names a firmware has Run, and
 * nothing runs before it is pressed; then the board's time goes on, the first light is lit and dark by turns, the second
 * is lit while the pointer holds the button, a firmware written again starts the run again, and Stop ends it. The
 * engine's own microcontroller runs the firmware, in the window's worker.
 */
export async function assertBoardRunsInItsView(page) {
	fs.writeFileSync(path.join(workspacePath, FIRMWARE_PATH), RUNNING_FIRMWARE, 'utf8');
	fs.writeFileSync(path.join(workspacePath, RUNNING_PATH), RUNNING_BOARD, 'utf8');
	await cardOf(page, RUNNING_PATH).waitFor({ state: 'visible', timeout: 20_000 });
	await waitForReading(() => readCard(page, RUNNING_PATH), read => read.state === 'picture' && read.source !== null, 'the card of the board that runs to show its picture', 120_000);
	await cardOf(page, RUNNING_PATH).locator('.basehalf-canvas-card-board').dblclick();
	await assertCardDetail(page, 'running.board.json');
	await view(page).waitFor({ state: 'visible', timeout: 20_000 });
	const opened = await waitForReading(() => readRun(page), read => read.state === 'built', 'the board that runs to be built', 60_000);
	if (opened.control !== 'Run' || opened.run !== null || opened.shownTime !== null || opened.problems.length > 0) {
		throw new Error(`A board whose microcontroller names a firmware has Run, and nothing runs before it is pressed: ${JSON.stringify(opened)}`);
	}
	// The second pad of D1, at [10.825, 3], is within the place of the part: it has the colour of a pad while the light is dark.
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));
	const dark = await colourOnBoard(page, 10.9, 3.25);
	await page.waitForTimeout(600);
	const still = await readRun(page);
	if (still.run !== null || still.lights.length > 0) {
		throw new Error(`Nothing runs before Run is pressed: ${JSON.stringify(still)}`);
	}

	// The control is a button of the view's controls: with the keyboard on it, Enter presses it.
	const control = view(page).locator('[data-testid="board-run"]');
	await control.focus();
	await page.keyboard.press('Enter');
	const started = Date.now();
	await waitForReading(() => readRun(page), read => read.run === 'running' && read.control === 'Stop' && read.time !== null && read.time > 0.6, 'the board to run and its time to go on', 30_000).catch(async error => {
		throw new Error(`Run must run the board, show Stop, and show the board's time: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	// The board's time is the time since Run, as far as a machine that also runs this check keeps up; it is never ahead of it.
	const going = await readRun(page);
	const real = (Date.now() - started) / 1000;
	if (!(going.time <= real + 0.1) || !(going.time + going.behind >= real - 1.5) || !/^\d+\.\d s/.test(going.shownTime ?? '')) {
		throw new Error(`The board's time follows real time: ${JSON.stringify({ going, real })}`);
	}
	console.log(`[basehalf-smoke] the board ran ${going.time} s in ${Math.round(real * 1000)} ms, and said it was ${going.behind} s behind`);

	// The first light is lit and dark by turns, a quarter of a second each: within a second and a half both are seen, and each more than once.
	const turns = await view(page).evaluate(element => new Promise(resolve => {
		const seen = [];
		const from = performance.now();
		const look = () => {
			const lights = (element.getAttribute('data-board-lights') ?? '').split(' ');
			const now = lights.includes('D1:1') ? 'lit' : lights.some(light => light.startsWith('D1:')) ? 'between' : 'dark';
			if (now !== 'between' && seen.at(-1) !== now) {
				seen.push(now);
			}
			if (performance.now() - from < 1500) {
				requestAnimationFrame(look);
			} else {
				resolve(seen);
			}
		};
		requestAnimationFrame(look);
	}));
	if (!(turns.length >= 4 && turns.length <= 8)) {
		throw new Error(`The light on PB4 is lit and dark by turns, a quarter of a second each: in a second and a half it was ${JSON.stringify(turns)}`);
	}
	// A lit light is drawn lit: where the pad was, the board shows the light's own colour.
	await page.waitForFunction(() => (document.querySelector('.basehalf-card-detail-surface.active .basehalf-board-view')?.getAttribute('data-board-lights') ?? '').split(' ').includes('D1:1'), null, { timeout: 5000, polling: 'raf' });
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))));
	const lit = await colourOnBoard(page, 10.9, 3.25);
	const litThen = (await readRun(page)).lights.includes('D1:1');
	if (litThen && !(lit[0] > 240 && lit[1] > 225 && lit[2] > 170 && lit[2] > dark[2] + 60)) {
		throw new Error(`A light that is on is drawn lit: its pad was ${JSON.stringify(dark)}, and lit it is ${JSON.stringify(lit)}`);
	}

	// The button: the pointer going down on it presses it and selects nothing; the second light is lit while it is held.
	await page.mouse.move(...await placeInWindow(page, -3, -7));
	await page.mouse.down();
	const held = await waitForReading(() => readRun(page), read => read.lights.includes('D2:1'), 'the light on PB1 to be lit while the button is held', 10_000).catch(async error => {
		await page.mouse.up();
		throw new Error(`Holding the button must light the second light: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	if (held.pressed !== 'SW1' || held.selected.length > 0) {
		await page.mouse.up();
		throw new Error(`A pointer down on a button of a board that runs presses it and selects nothing: ${JSON.stringify(held)}`);
	}
	await page.mouse.up();
	const letGo = await waitForReading(() => readRun(page), read => !read.lights.some(light => light.startsWith('D2:')), 'the second light to go dark when the button is let go', 10_000);
	if (letGo.pressed !== null || letGo.selected.length > 0) {
		throw new Error(`The pointer going up lets the button go, and still selects nothing: ${JSON.stringify(letGo)}`);
	}

	// The firmware is written again: the run starts again from 0.
	const before = await waitForReading(() => readRun(page), read => read.time > 1.2, 'the board to have run for a while', 10_000);
	fs.writeFileSync(path.join(workspacePath, FIRMWARE_PATH), `${RUNNING_FIRMWARE}\n`, 'utf8');
	await waitForReading(() => readRun(page), read => read.run === 'running' && read.time !== null && read.time < before.time - 0.5, 'the run to start again with the firmware that was written again', 15_000).catch(async error => {
		throw new Error(`A firmware file written again starts the run again from 0: ${JSON.stringify({ before, now: await readRun(page) })}`, { cause: error });
	});

	// Stop: the lights are dark, the time is gone, and the control is Run again.
	await control.click();
	const stopped = await waitForReading(() => readRun(page), read => read.run === 'off', 'Stop to end the run', 10_000);
	if (stopped.control !== 'Run' || stopped.lights.length > 0 || stopped.shownTime !== null) {
		throw new Error(`Stop ends the run: ${JSON.stringify(stopped)}`);
	}
	// A click on the button selects it now, as it selects every part.
	await page.mouse.click(...await placeInWindow(page, -3, -7));
	await waitForReading(() => readRun(page), read => read.selected.join(' | ') === 'SW1', 'a click on the button of a board that does not run to select it', 10_000);
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}

/**
 * A board with a part on a bus: an ATmega328P with a sensor at the address 72 on its I2C bus. It is the board of the
 * engine's own test of the buses (platform/basehalfBoards/test/node/basehalfBoardBusRunning.test.ts). `pulled` says
 * whether the two resistors lead from the lines of the bus to the supply, or from the supply to nothing.
 */
const sensorBoard = pulled => `{
	"board": 1,
	"outline": { "rect": [50, 34], "round": 2 },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-21, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
			"pins": { "GND": 3, "VCC": 4, "PB5": 17, "PC4": 27, "PC5": 28, "PD0": 30, "PD1": 31 },
			"model": { "is": "atmega328p", "clock": 16000000, "firmware": "sensor.hex" } },
		{ "name": "R1", "footprint": "0603", "at": [12, 10], "value": "330", "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [16, 10], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "U3", "footprint": "soic8", "at": [14, -6], "value": "sensor",
			"pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
			"model": { "is": "i2c", "address": 72, "registers": { "0": 3, "1": "0x80" } } },
		{ "name": "R4", "footprint": "0603", "at": [6, -12], "value": "4k7", "model": "resistor" },
		{ "name": "R5", "footprint": "0603", "at": [10, -12], "value": "4k7", "model": "resistor" },
		{ "name": "TP1", "footprint": "pinrow2", "at": [-12, 12], "value": "serial" }
	],
	"nets": [
		{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U3.VCC", "R4.1", "R5.1"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "U3.GND"] },
		{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
		{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
		{ "name": "SDA", "pins": ["U1.PC4", "U3.SDA"${pulled ? ', "R4.2"' : ''}] },
		{ "name": "SCL", "pins": ["U1.PC5", "U3.SCL"${pulled ? ', "R5.2"' : ''}] },
		{ "name": "RX", "pins": ["U1.PD0", "TP1.1"] },
		{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
	]
}
`;

/**
 * Its firmware, 214 bytes, as the file a compiler writes (platform/basehalfBoards/test/common/basehalfBoardTestFirmware.ts
 * says what it does): it reads two registers of the part at 72 on the I2C bus, writes one back, and blinks PB5.
 */
const SENSOR_FIRMWARE = [
	':100000000FEF0DBF08E00EBF259A00E00093C5007A',
	':1000100007E60093C40008E10093C10006E00093E6',
	':10002000C20008E40093B80040E03DD000E93DD0B4',
	':100030002091B900287F283199F400E036D033D0E0',
	':1000400001E933D014EC3BD0402F14E838D0502FC6',
	':100050002AD000E92AD002E028D0052F039525D028',
	':1000600004E90093BC002091BC0024FDFCCF40308B',
	':1000700031F02D9A28D02D9826D04A95F8CF20918E',
	':10008000C00027FFFCCF0091C600013618F00B37E7',
	':1000900008F4005201D0F3CF2091C00025FFFCCF1F',
	':1000A0000093C600089514EA03C00093BB0014E84F',
	':1000B0001093BC002091BC0027FFFCCF0895F8DF0F',
	':1000C0000091BB00089580E09AEFA0E0815090403D',
	':0600D000A040E1F70895D5',
	':00000001FF'
].join('\n');

/**
 * Running a board, criteria 24 and 30: in the view of a board whose I2C bus has no resistor on its lines, the strip lists
 * `no pull-up` for each line when the firmware begins its first transfer, and a click on a line rings the pad of the
 * chip's pin. With the board file written again with the two resistors on the lines, the run starts again and nothing
 * is found. The engine's own microcontroller runs the firmware with its bus hardware, in the window's worker.
 */
export async function assertBoardRunSaysWhatIsWrongOnItsBus(page) {
	fs.writeFileSync(path.join(workspacePath, SENSOR_FIRMWARE_PATH), SENSOR_FIRMWARE, 'utf8');
	fs.writeFileSync(path.join(workspacePath, SENSOR_PATH), sensorBoard(false), 'utf8');
	await cardOf(page, SENSOR_PATH).waitFor({ state: 'visible', timeout: 20_000 });
	await waitForReading(() => readCard(page, SENSOR_PATH), read => read.state === 'picture' && read.source !== null, 'the card of the board with a sensor to show its picture', 120_000);
	await cardOf(page, SENSOR_PATH).locator('.basehalf-canvas-card-board').dblclick();
	await assertCardDetail(page, 'sensor.board.json');
	await view(page).waitFor({ state: 'visible', timeout: 20_000 });
	const opened = await waitForReading(() => readRun(page), read => read.state === 'built', 'the board with a sensor to be built', 60_000);
	if (opened.control !== 'Run' || opened.run !== null || opened.problems.length > 0) {
		throw new Error(`A board with a part on its bus has Run, and nothing is found before it runs: ${JSON.stringify(opened)}`);
	}

	const control = view(page).locator('[data-testid="board-run"]');
	await control.click();
	// The firmware begins its first transfer 13 millionths of a second after the start: both lines are found then.
	const found = await waitForReading(() => readRun(page), read => read.run === 'running' && read.problems.length === 2 && read.time !== null && read.time > 3, 'the strip to list the two lines of the bus that nothing holds high', 30_000).catch(async error => {
		throw new Error(`A run lists a line of the I2C bus without its pull-up in the strip: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	const line = pin => new RegExp(`${pin}, the (SDA|SCL) of the I2C bus, is on the net "(SDA|SCL)", which nothing holds high`);
	if (!line('U1\\.PC4').test(found.problems[0]) || !line('U1\\.PC5').test(found.problems[1]) || found.said.length > 0) {
		throw new Error(`The lines are in the words of the command's findings, each at the chip's pin: ${JSON.stringify(found)}`);
	}
	// A click on the first line rings the pad of the chip's pin: U1 stands at [0, 0], and its pads are within 6 mm of that.
	await view(page).locator('button.basehalf-board-view-problem').first().click();
	const ringed = await waitForReading(() => readRun(page), read => read.ring !== null, 'a click on the line to ring the pad of the chip\'s pin', 10_000);
	const [ringX, ringY] = ringed.ring.split(' ').map(Number);
	if (!(Math.abs(ringX) < 6 && Math.abs(ringY) < 6) || (Math.abs(ringX) < 0.001 && Math.abs(ringY) < 0.001)) {
		throw new Error(`The ring is around the pad of the pin of the bus, and not around the middle of the chip: ${JSON.stringify(ringed)}`);
	}

	// An agent puts the two resistors on the lines: the run starts again from 0, and nothing is found.
	const before = await readRun(page);
	fs.writeFileSync(path.join(workspacePath, SENSOR_PATH), sensorBoard(true), 'utf8');
	const right = await waitForReading(() => readRun(page), read => read.run === 'running' && read.problems.length === 0 && read.time !== null && read.time < before.time - 0.5, 'the run to start again with the resistors on the lines, and to find nothing', 30_000).catch(async error => {
		throw new Error(`A board file written again with its pull-ups starts the run again, with no finding: ${JSON.stringify({ before, now: await readRun(page) })}`, { cause: error });
	});
	if (right.ring !== null) {
		throw new Error(`The ring of a finding goes with the new start: ${JSON.stringify(right)}`);
	}
	await page.waitForTimeout(500);
	const still = await readRun(page);
	if (still.problems.length > 0 || still.run !== 'running') {
		throw new Error(`A bus with its pull-ups and its part has no finding while it runs: ${JSON.stringify(still)}`);
	}

	await control.click();
	await waitForReading(() => readRun(page), read => read.run === 'off', 'Stop to end the run of the board with a sensor', 10_000);
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}

/**
 * Running a board, criteria 18, 20, and 22: the view of a board with logic of its own and no microcontroller has Run; the
 * board's time goes on, and no light is lit before the logic is reset, which a quiet line of the strip says with the
 * registers that hold no value, and a click on it rings the part; after the pointer pressed the button the line is gone, the
 * light on the counter's highest bit is drawn at half its strength and the light of the full count at a sixteenth; a netlist
 * with a latch is said in the strip while the control stays Stop, and the run starts again with the netlist that is right,
 * with the line again. The engine's own simulator runs the gates, in the window's worker.
 */
export async function assertBoardRunsLogicInItsView(page) {
	fs.writeFileSync(path.join(workspacePath, NETLIST_PATH), COUNTER_NETLIST, 'utf8');
	fs.writeFileSync(path.join(workspacePath, COUNTER_PATH), COUNTER_BOARD, 'utf8');
	await cardOf(page, COUNTER_PATH).waitFor({ state: 'visible', timeout: 20_000 });
	await waitForReading(() => readCard(page, COUNTER_PATH), read => read.state === 'picture' && read.source !== null, 'the card of the board with logic to show its picture', 120_000);
	await cardOf(page, COUNTER_PATH).locator('.basehalf-canvas-card-board').dblclick();
	await assertCardDetail(page, 'counter.board.json');
	await view(page).waitFor({ state: 'visible', timeout: 20_000 });
	const opened = await waitForReading(() => readRun(page), read => read.state === 'built', 'the board with logic to be built', 60_000);
	if (opened.control !== 'Run' || opened.run !== null || opened.shownTime !== null || opened.problems.length > 0) {
		throw new Error(`A board with logic of its own has Run, without a microcontroller too, and nothing runs before it is pressed: ${JSON.stringify(opened)}`);
	}

	const control = view(page).locator('[data-testid="board-run"]');
	await control.click();
	const going = await waitForReading(() => readRun(page), read => read.run === 'running' && read.control === 'Stop' && read.time !== null && read.time > 0.6, 'the board with logic to run and its time to go on', 30_000).catch(async error => {
		throw new Error(`Run must run a board of logic and a clock, show Stop, and show the board's time: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	// Before its first reset the logic is not known: it drives nothing, no light is lit, and that is no finding.
	if (going.lights.length > 0 || going.problems.length > 0 || !/^\d+\.\d s/.test(going.shownTime ?? '')) {
		throw new Error(`Before the logic is reset its lights are dark, nothing is found, and the board's time is shown: ${JSON.stringify(going)}`);
	}
	// Half a second of the board's time after Run, the strip says why nothing shows: which part, how many of its outputs, and
	// the registers that hold no value, in the words of the command's finding. The line is quiet, and no finding.
	const notKnown = /^2 outputs of "U1" are not known\. The registers "count\[0\]" \(counter\.v:3\), .* hold no known value: they were never reset or written with a known value\.$/;
	const quiet = await waitForReading(() => readRun(page), read => read.said.length > 0, 'the line that says the counter\'s outputs are not known', 10_000).catch(async error => {
		throw new Error(`A board whose logic was never reset says so in a line of the strip: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	if (quiet.said.length !== 1 || !notKnown.test(quiet.said[0]) || quiet.problems.length > 0 || !(quiet.time > 0.5) || quiet.lights.length > 0) {
		throw new Error(`The line names the part, the count of its outputs, and the registers, half a second after Run, and is no finding: ${JSON.stringify(quiet)}`);
	}
	// A click on the line rings the part, at its middle.
	await view(page).locator('.basehalf-board-view-problem.quiet').click();
	const ringed = await waitForReading(() => readRun(page), read => read.ring !== null, 'the ring around the part whose outputs are not known', 10_000);
	// The part stands at [2, 0].
	const [ringX, ringY] = ringed.ring.split(' ').map(Number);
	if (!(Math.abs(ringX - 2) < 0.001 && Math.abs(ringY) < 0.001) || ringed.selected.length > 0) {
		throw new Error(`A click on the line rings the logic part and selects nothing: ${JSON.stringify(ringed)}`);
	}

	// The button is pressed with the pointer: it holds the reset, and selects nothing.
	await page.mouse.move(...await placeInWindow(page, -8, -10));
	await page.mouse.down();
	const held = await waitForReading(() => readRun(page), read => read.pressed === 'SW1', 'the button of the reset to be pressed', 10_000).catch(async error => {
		await page.mouse.up();
		throw error;
	});
	await page.waitForTimeout(250);
	await page.mouse.up();
	if (held.selected.length > 0) {
		throw new Error(`A pointer down on a button of a board that runs presses it and selects nothing: ${JSON.stringify(held)}`);
	}
	// The counter counts a thousand times a second: its highest bit is high half of the time, and it is full for one count of sixteen.
	const strength = (read, light) => Number(read.lights.find(one => one.startsWith(`${light}:`))?.split(':')[1] ?? 0);
	const counting = await waitForReading(() => readRun(page), read => Math.abs(strength(read, 'D1') - 0.5) <= 0.1 && strength(read, 'D2') >= 0.03 && strength(read, 'D2') <= 0.1, 'the lights to follow the count after the reset', 10_000).catch(async error => {
		throw new Error(`After its reset the counter's highest bit lights its light half of the time, and the full count its light a sixteenth: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	if (counting.problems.length > 0 || counting.pressed !== null) {
		throw new Error(`A counter that counts has no finding, and its button is let go: ${JSON.stringify(counting)}`);
	}
	// Its outputs are known now: the line is gone, and the ring around the part with it.
	const known = await waitForReading(() => readRun(page), read => read.said.length === 0 && read.ring === null, 'the line to go when the logic was reset', 10_000).catch(async error => {
		throw new Error(`The line goes when the outputs are known: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	if (known.lights.length !== 2) {
		throw new Error(`The lights run when the line is gone: ${JSON.stringify(known)}`);
	}
	console.log(`[basehalf-smoke] the board of logic and a clock ran ${counting.time} s, and said it was ${counting.behind} s behind; its lights: ${counting.lights.join(' ')}`);

	// The netlist is written again with a latch in it: the strip says so in the command's words, nothing runs, and the control stays Stop.
	fs.writeFileSync(path.join(workspacePath, NETLIST_PATH), LATCH_NETLIST, 'utf8');
	const refused = await waitForReading(() => readRun(page), read => read.run === 'waiting' && read.problems.length > 0, 'the netlist with a latch to be said in the strip', 15_000);
	if (refused.problems.length !== 1 || !refused.problems[0].startsWith('The netlist counter.json of "U1" has the cell "$auto$ff.cc:337:slice$87" of the kind $_DLATCH_P_ (latch.v:3.2-5.5), a latch:') || refused.control !== 'Stop' || refused.lights.length > 0 || refused.shownTime !== null || refused.said.length > 0) {
		throw new Error(`A netlist that cannot be run is said in a line of the strip, and Run stays a state: ${JSON.stringify(refused)}`);
	}
	// The right netlist is back: the run starts by itself, from 0, and the line of the refusal goes. Nothing was reset in the
	// new run: half a second on, the strip says again what is not known.
	fs.writeFileSync(path.join(workspacePath, NETLIST_PATH), COUNTER_NETLIST, 'utf8');
	const again = await waitForReading(() => readRun(page), read => read.run === 'running' && read.problems.length === 0 && read.said.length === 1, 'the run to start again with the netlist that is right, and to say what is not known', 15_000).catch(async error => {
		throw new Error(`The run starts by itself when the netlist is right again, and says what is not known in it: ${JSON.stringify(await readRun(page))}`, { cause: error });
	});
	if (!notKnown.test(again.said[0]) || again.lights.length > 0) {
		throw new Error(`A run that started again has nothing reset: ${JSON.stringify(again)}`);
	}

	// Stop: the lights are dark, the time is gone, and the control is Run again.
	await control.click();
	const stopped = await waitForReading(() => readRun(page), read => read.run === 'off', 'Stop to end the run of logic', 10_000);
	if (stopped.control !== 'Run' || stopped.lights.length > 0 || stopped.shownTime !== null || stopped.said.length > 0) {
		throw new Error(`Stop ends the run, and what it said is not known goes with it: ${JSON.stringify(stopped)}`);
	}
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}
