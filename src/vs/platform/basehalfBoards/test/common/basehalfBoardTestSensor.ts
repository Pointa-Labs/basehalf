/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The trial board of D175 (docs/specs/boards.md, "Verification"): the battery
 * sensor an agent built from the skill's text alone, as it wrote the board
 * and the file of sizes it shares with its case, with `pours` put in as it is
 * given. It poured GND on both sides.
 */
export function sensorBoard(pours = '[{ "net": "GND", "side": "both" }]'): string {
	return `{
		// Battery temperature sensor: one Li-ion cell, AP2112K-3.3, ATmega328P, LM75B on I2C, a status light, a serial header.
		"board": 1,
		"shared": ["sizes.world.json"],
		"parameters": {
			"vcell": 3.7            // the cell's voltage: 4.2 full, 3.7 nominal
		},
		"outline": { "rect": ["boardL", "boardW"], "round": 2 },
		"thickness": "boardT",
		"holes": [
			{ "name": "m1", "at": ["-boardL/2 + holeIn", "-boardW/2 + holeIn"], "diameter": "holeD" },
			{ "name": "m2", "at": ["boardL/2 - holeIn", "-boardW/2 + holeIn"], "diameter": "holeD" },
			{ "name": "m3", "at": ["boardL/2 - holeIn", "boardW/2 - holeIn"], "diameter": "holeD" },
			{ "name": "m4", "at": ["-boardL/2 + holeIn", "boardW/2 - holeIn"], "diameter": "holeD" }
		],
		"parts": [
			// power
			{ "name": "J1", "footprint": "jst2", "at": [-28.5, 0], "rotate": 90, "value": "JST PH 2-pin, battery", "part": "B2B-PH-K-S",
				"height": 6, "body": { "size": [5.9, 4.5], "at": [0, -0.55] },
				"pins": { "BAT": 1, "GND": 2 },
				"model": { "is": "supply", "volts": { "BAT": "vcell", "GND": 0 }, "ohms": 0.15, "amps": 1, "capacity": 1000 } },
			{ "name": "C1", "footprint": "0603", "at": [-23, -7.5], "value": "1uF" },
			{ "name": "U1", "footprint": "sot23_5", "at": [-22, -4], "value": "AP2112K-3.3", "part": "AP2112K-3.3TRG1",
				"height": 1.45, "body": [1.6, 2.9],
				"pins": { "VIN": 1, "GND": 2, "EN": 3, "NC": 4, "VOUT": 5 },
				"model": { "is": "regulator", "volts": 3.3, "enable": "EN", "quiescent": 0.000055, "junction": 150 } },
			{ "name": "C2", "footprint": "0603", "at": [-18.5, -4], "rotate": 90, "value": "1uF" },

			// the microcontroller
			{ "name": "U2", "footprint": "tqfp32_w7mm", "at": [-4, 0], "value": "ATmega328P", "part": "ATMEGA328P-AU",
				"height": 1.2, "body": [7, 7],
				// GND is also pads 5 and 21, VCC also pad 6: the nets name those pads by number
				"pins": { "PD3": 1, "PD4": 2, "GND": 3, "VCC": 4, "PB6": 7, "PB7": 8,
									"PD5": 9, "PD6": 10, "PD7": 11, "PB0": 12, "PB1": 13, "PB2": 14, "PB3": 15, "PB4": 16,
									"PB5": 17, "AVCC": 18, "ADC6": 19, "AREF": 20, "ADC7": 22, "PC0": 23, "PC1": 24,
									"PC2": 25, "PC3": 26, "PC4": 27, "PC5": 28, "PC6": 29, "PD0": 30, "PD1": 31, "PD2": 32 },
				// 8 MHz, not the 16 MHz the firmware was built for: at 3.3 V the ATmega328P is specified up to
				// 13.3 MHz. The firmware then runs at half speed: serial 4800 baud, I2C 50 kHz, 40 ms blinks.
				"model": { "is": "atmega328p", "clock": 8000000, "firmware": "firmware/main.hex" } },
			{ "name": "Y1", "footprint": "crystal4", "at": [-9, -8], "value": "8MHz", "part": "8.000 MHz crystal 3.2x2.5 mm 4-pad, CL 15 pF", "height": 0.8, "body": [3.2, 2.5] },
			{ "name": "C3", "footprint": "0603", "at": [-12.8, -8], "rotate": 90, "value": "22pF" },
			{ "name": "C4", "footprint": "0603", "at": [-5.5, -7.5], "rotate": 90, "value": "22pF" },
			{ "name": "C5", "footprint": "0603", "at": [-11, 1.5], "rotate": 90, "value": "100nF" },
			{ "name": "C6", "footprint": "0603", "at": [-11, -2.3], "rotate": 90, "value": "100nF" },
			{ "name": "C7", "footprint": "0603", "at": [2.5, -2.5], "rotate": 90, "value": "100nF" },
			{ "name": "C8", "footprint": "0603", "at": [2.5, 1], "rotate": 90, "value": "100nF" },
			{ "name": "R1", "footprint": "0603", "at": [-4.4, 7.5], "rotate": 90, "value": "10k", "model": "resistor" },

			// the temperature sensor on I2C, address 72 (A2 A1 A0 to ground)
			{ "name": "U3", "footprint": "soic8", "at": [14, 6], "value": "LM75B", "part": "LM75BD,118",
				"height": 1.75, "body": [3.9, 4.9],
				"pins": { "SDA": 1, "SCL": 2, "OS": 3, "GND": 4, "A2": 5, "A1": 6, "A0": 7, "VCC": 8 },
				"model": { "is": "i2c", "address": 72, "registers": { "0": 3, "1": 128 } } },
			{ "name": "C9", "footprint": "0603", "at": [19.5, 7], "rotate": 90, "value": "100nF" },
			{ "name": "R2", "footprint": "0603", "at": [8, 8.5], "rotate": 90, "value": "4k7", "model": "resistor" },
			{ "name": "R3", "footprint": "0603", "at": [6, 8.5], "rotate": 90, "value": "4k7", "model": "resistor" },

			// the status light on PB5
			{ "name": "D1", "footprint": "0603", "at": ["ledX", "ledY"], "value": "red", "pins": { "K": 1, "A": 2 }, "model": "led" },
			{ "name": "R4", "footprint": "0603", "at": ["ledX + 4", "ledY"], "value": "330", "model": "resistor" },

			// the serial header: 1 GND, 2 TX (out of the board), 3 RX (into the board)
			{ "name": "J2", "footprint": "pinrow3", "at": [8, 16], "value": "header 1x3 2.54mm, serial", "part": "PH1-03-UA",
				"height": "tallest", "body": [7.62, 2.54],
				"pins": { "GND": 1, "TX": 2, "RX": 3 } },
			{ "name": "R5", "footprint": "0603", "at": [13.5, 13], "value": "10k", "model": "resistor" },

			// pads to program the chip (AVR ISP, 2x3, 2.54 mm, pin 1 top left); nothing is soldered there
			{ "name": "J3", "at": [14, -8], "value": "ISP pads", "place": false,
				"footprint": { "pads": [
					{ "pin": 1, "at": [-1.27, 2.54], "size": [1.5, 1.5], "drill": 1 },
					{ "pin": 2, "at": [1.27, 2.54], "size": [1.5, 1.5], "drill": 1, "round": 0.75 },
					{ "pin": 3, "at": [-1.27, 0], "size": [1.5, 1.5], "drill": 1, "round": 0.75 },
					{ "pin": 4, "at": [1.27, 0], "size": [1.5, 1.5], "drill": 1, "round": 0.75 },
					{ "pin": 5, "at": [-1.27, -2.54], "size": [1.5, 1.5], "drill": 1, "round": 0.75 },
					{ "pin": 6, "at": [1.27, -2.54], "size": [1.5, 1.5], "drill": 1, "round": 0.75 } ] },
				"pins": { "MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6 } }
		],
		"nets": [
			{ "name": "BAT", "width": 0.3, "pins": ["J1.BAT", "U1.VIN", "U1.EN", "C1.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "C1.2", "C2.2", "U2.GND", "U2.5", "U2.21", "C3.1", "C4.1", "C5.2", "C6.2", "C7.2", "C8.2",
																"Y1.2", "Y1.4", "U3.GND", "U3.A0", "U3.A1", "U3.A2", "C9.2", "D1.K", "J2.GND", "J3.GND"] },
			{ "name": "3V3", "width": 0.3, "pins": ["U1.VOUT", "C2.1", "U2.VCC", "U2.6", "U2.AVCC", "C5.1", "C6.1", "C7.1", "R1.1", "R2.1", "R3.1",
																"R5.1", "U3.VCC", "C9.1", "J3.VCC"] },
			{ "name": "AREF", "pins": ["U2.AREF", "C8.1"] },
			{ "name": "XTAL1", "pins": ["U2.PB6", "Y1.1", "C3.2"] },
			{ "name": "XTAL2", "pins": ["U2.PB7", "Y1.3", "C4.2"] },
			{ "name": "RESET", "pins": ["U2.PC6", "R1.2", "J3.RST"] },
			{ "name": "SDA", "pins": ["U2.PC4", "U3.SDA", "R2.2"] },
			{ "name": "SCL", "pins": ["U2.PC5", "U3.SCL", "R3.2"] },
			{ "name": "SCK", "pins": ["U2.PB5", "R4.2", "J3.SCK"] },
			{ "name": "LEDA", "pins": ["R4.1", "D1.A"] },
			{ "name": "MOSI", "pins": ["U2.PB3", "J3.MOSI"] },
			{ "name": "MISO", "pins": ["U2.PB4", "J3.MISO"] },
			{ "name": "TX", "pins": ["U2.PD1", "J2.TX"] },
			{ "name": "RX", "pins": ["U2.PD0", "J2.RX", "R5.2"] }
		],
		"open": ["U2.PD3", "U2.PD4", "U2.PD5", "U2.PD6", "U2.PD7", "U2.PB0", "U2.PB1", "U2.PB2", "U2.ADC6", "U2.ADC7",
						"U2.PC0", "U2.PC1", "U2.PC2", "U2.PC3", "U2.PD2", "U3.OS", "U1.NC"],
		"pours": ${pours}
}
`;
}

/** The file of sizes that the sensor shares with its case, `sizes.world.json` beside it. */
export const SENSOR_SIZES = `{
		// The sizes the board, the base, and the lid agree on. Parameters only.
		"world": 1,
		"parameters": {
			// the board
			"boardL": 68,           // along x, the long edges run along x
			"boardW": 40,           // along y; the hinge is on the +y long edge
			"boardT": 1.6,
			"holeIn": 3.5,          // mounting hole centres from the board's edges
			"holeD": 2.7,           // M2.5
			"tallest": 8.5,         // J2, the 2.54 mm header, above the board's top
			"ledX": -4,             // the status light, under the lid's window
			"ledY": -15,

			// the case
			"wall": 2,              // walls and the base's floor
			"gap": 0.5,             // board edge to the inside of a wall
			"cellL": 50,            // 503450 lithium-ion cell, 1000 mAh
			"cellW": 34,
			"cellT": 5,
			"cellGap": 2.5,         // cell top to board bottom: room for the header's pins
			"boardZ": "wall + cellT + cellGap",           // board bottom, from the base's underside
			"baseAbove": 2,         // the base's walls above the board's top
			"partingZ": "boardZ + boardT + baseAbove",    // where the lid meets the base
			"clear": 1,             // closed lid's ceiling above the tallest part
			"lidT": 4,              // the lid's top
			"lidH": "boardZ + boardT + tallest + clear + lidT - partingZ",  // the lid's outer height
			"outerL": "boardL + 2 * (gap + wall)",
			"outerW": "boardW + 2 * (gap + wall)",
			"corner": 3,            // rounding of the case's vertical edges

			// the hinge: a pin along x behind the back wall, at the parting line
			"hingeE": 3,            // axis behind the back face
			"hingeY": "outerW / 2 + hingeE",
			"hingeZ": "partingZ",
			"knuckleR": 2.5,
			"pinR": 1,              // 2 mm steel pin
			"pinHoleR": 1.15,
			"earL": 8,              // the base's two knuckles, each this long
			"earOut": "outerL / 2 - corner",
			"earIn": "earOut - earL",
			"knuckleGap": 0.4,      // between the base's knuckles and the lid's
			"stopAngle": 105,       // the lid's back face lands on the stops here
			"stopF": 3,             // the stops' sloped faces, from and to this far behind the axis
			"stopB": 7
		},
		"objects": []
}
`;
