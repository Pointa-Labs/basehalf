/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The board an agent laid out for a printer of three axes, an extruder, a
 * hot end, and a heated bed in a trial of BaseHalf (docs/specs/boards.md and
 * docs/specs/board-running.md, D191), as it left it but for a comment that
 * named the maker of its drivers' carriers, with the file of sizes it
 * shares; the board with the direction of its extruder's driver on PK7,
 * where the agent first had it and the router found no path for it; and a
 * firmware that switches its two heaters on.
 */

/** The file of sizes the printer's files share, `sizes.world.json`. */
export const PRINTER_SIZES = `// Sizes the printer's files agree on.
{
	"world": 1,
	"parameters": {
		"bed": 300  // the bed's width and depth, mm (the print area)
	}
}`;

/** The printer's board, `printer.board.json`; its firmware is the file `build/firmware.ino.hex` beside it. */
export const PRINTER_BOARD = `// The printer's board: an ATmega2560 at 16 MHz, four A4988 carriers, two heaters, a fan, three end stops.
// 12 V in on J1 (the bed's pair and the rest's pair), 5 V from a linear regulator.
{
	"board": 1,
	"shared": ["sizes.world.json"],
	"parameters": {
		// the bed: a 3 mm aluminium plate (2.7 g/cm3, 0.9 J/g K) and its heater and sheet (40 J/K);
		// it loses about 11 W/m2 K from each face, and 0.035 W/K to its carriage
		"bedCapacity": "bed * bed * 3 / 1000 * 2.7 * 0.9 + 40",
		"bedLoss": "2 * (bed / 1000) * (bed / 1000) * 11 + 0.035"
	},
	"outline": { "rect": [120, 90], "round": 3 },
	"rules": { "clearance": 0.2, "width": 0.25, "edge": 0.5 },
	"holes": [
		{ "name": "m1", "at": [-55.5, -40.5], "diameter": 3.2 },
		{ "name": "m2", "at": [55.5, -40.5], "diameter": 3.2 },
		{ "name": "m3", "at": [-55.5, 40.5], "diameter": 3.2 },
		{ "name": "m4", "at": [55.5, 40.5], "diameter": 3.2 }
	],
	"bodies": {
		// hot end: 8 g aluminium block, 3 g brass nozzle, the cartridge and the heat break: 12 J/K;
		// it holds 200 C on about 10.5 W in still air; its PTFE liner fails above 260 C
		"hotend": { "capacity": 12, "loss": 0.06, "most": 260 },
		"bed": { "capacity": "bedCapacity", "loss": "bedLoss", "most": 110 }
	},
	"parts": [
		{ "name": "U1", "footprint": "tqfp100", "at": [-14, -6], "value": "ATmega2560-16AU",
			"pins": { "PG5": 1, "PE0": 2, "PE1": 3, "PE2": 4, "PE3": 5, "PE4": 6, "PE5": 7, "PE6": 8, "PE7": 9, "VCC": [10, 31, 61, 80], "GND": [11, 32, 62, 81, 99],
				"PH0": 12, "PH1": 13, "PH2": 14, "PH3": 15, "PH4": 16, "PH5": 17, "PH6": 18, "PB0": 19, "PB1": 20, "PB2": 21, "PB3": 22, "PB4": 23, "PB5": 24, "PB6": 25, "PB7": 26,
				"PH7": 27, "PG3": 28, "PG4": 29, "RESET": 30, "XTAL2": 33, "XTAL1": 34, "PL0": 35, "PL1": 36, "PL2": 37, "PL3": 38, "PL4": 39, "PL5": 40, "PL6": 41, "PL7": 42,
				"PD0": 43, "PD1": 44, "PD2": 45, "PD3": 46, "PD4": 47, "PD5": 48, "PD6": 49, "PD7": 50, "PG0": 51, "PG1": 52, "PC0": 53, "PC1": 54, "PC2": 55, "PC3": 56,
				"PC4": 57, "PC5": 58, "PC6": 59, "PC7": 60, "PJ0": 63, "PJ1": 64, "PJ2": 65, "PJ3": 66, "PJ4": 67, "PJ5": 68, "PJ6": 69, "PG2": 70, "PA7": 71, "PA6": 72,
				"PA5": 73, "PA4": 74, "PA3": 75, "PA2": 76, "PA1": 77, "PA0": 78, "PJ7": 79, "PK7": 82, "PK6": 83, "PK5": 84, "PK4": 85, "PK3": 86, "PK2": 87, "PK1": 88,
				"PK0": 89, "PF7": 90, "PF6": 91, "PF5": 92, "PF4": 93, "PF3": 94, "PF2": 95, "PF1": 96, "PF0": 97, "AREF": 98, "AVCC": 100 },
			"model": { "is": "atmega2560", "clock": 16000000, "firmware": "build/firmware.ino.hex" } },
		{ "name": "Y1", "footprint": "hc49", "at": [-14, -26.5], "value": "16MHz" },
		{ "name": "CX1", "footprint": "0603", "at": [-19.5, -21.5], "rotate": 90, "value": "22pF" },
		{ "name": "CX2", "footprint": "0603", "at": [-8.5, -21.5], "rotate": 90, "value": "22pF" },
		{ "name": "C3", "footprint": "0603", "at": [-25, -5], "rotate": 90, "value": "100nF" },
		{ "name": "C4", "footprint": "0603", "at": [-17.25, -17.5], "value": "100nF" },
		{ "name": "C5", "footprint": "0603", "at": [-3, -6.75], "rotate": 90, "value": "100nF" },
		{ "name": "C6", "footprint": "0603", "at": [-7, 5], "rotate": 90, "value": "100nF" },
		{ "name": "C7", "footprint": "0603", "at": [-22, 5.5], "rotate": 90, "value": "100nF" },
		{ "name": "C8", "footprint": "0603", "at": [-19.5, 5.5], "rotate": 90, "value": "100nF" },
		{ "name": "R3", "footprint": "0603", "at": [-22, -17.5], "rotate": 90, "value": "10k", "model": "resistor" },

		// drivers: A4988 carriers, 1/16 step (MS1 to MS3 high)
		{ "name": "UX", "footprint": "dip16_w12.7mm_id1mm_od1.8mm", "at": [-40, 24], "value": "A4988 carrier",
			"pins": { "EN": 1, "MS1": 2, "MS2": 3, "MS3": 4, "RST": 5, "SLP": 6, "STEP": 7, "DIR": 8, "GND": [9, 15], "VDD": 10, "1B": 11, "1A": 12, "2A": 13, "2B": 14, "VM": 16 },
			"model": { "is": "stepper", "steps": 200, "amps": 0.5 } },
		{ "name": "UY", "footprint": "dip16_w12.7mm_id1mm_od1.8mm", "at": [-16, 24], "value": "A4988 carrier",
			"pins": { "EN": 1, "MS1": 2, "MS2": 3, "MS3": 4, "RST": 5, "SLP": 6, "STEP": 7, "DIR": 8, "GND": [9, 15], "VDD": 10, "1B": 11, "1A": 12, "2A": 13, "2B": 14, "VM": 16 },
			"model": { "is": "stepper", "steps": 200, "amps": 0.5 } },
		{ "name": "UZ", "footprint": "dip16_w12.7mm_id1mm_od1.8mm", "at": [8, 24], "value": "A4988 carrier",
			"pins": { "EN": 1, "MS1": 2, "MS2": 3, "MS3": 4, "RST": 5, "SLP": 6, "STEP": 7, "DIR": 8, "GND": [9, 15], "VDD": 10, "1B": 11, "1A": 12, "2A": 13, "2B": 14, "VM": 16 },
			"model": { "is": "stepper", "steps": 200, "amps": 0.5 } },
		{ "name": "UE", "footprint": "dip16_w12.7mm_id1mm_od1.8mm", "at": [32, 24], "value": "A4988 carrier",
			"pins": { "EN": 1, "MS1": 2, "MS2": 3, "MS3": 4, "RST": 5, "SLP": 6, "STEP": 7, "DIR": 8, "GND": [9, 15], "VDD": 10, "1B": 11, "1A": 12, "2A": 13, "2B": 14, "VM": 16 },
			"model": { "is": "stepper", "steps": 200, "amps": 0.5 } },
		{ "name": "JMX", "footprint": "pinrow4", "at": [-38, 40.5], "value": "X motor", "pins": { "2B": 1, "2A": 2, "1A": 3, "1B": 4 } },
		{ "name": "JMY", "footprint": "pinrow4", "at": [-14, 40.5], "value": "Y motor", "pins": { "2B": 1, "2A": 2, "1A": 3, "1B": 4 } },
		{ "name": "JMZ", "footprint": "pinrow4", "at": [10, 40.5], "value": "Z motor", "pins": { "2B": 1, "2A": 2, "1A": 3, "1B": 4 } },
		{ "name": "JME", "footprint": "pinrow4", "at": [34, 40.5], "value": "extruder motor", "pins": { "2B": 1, "2A": 2, "1A": 3, "1B": 4 } },
		{ "name": "C10", "footprint": "electrolytic_p2.5mm_d6.3mm_id0.8mm_od1.6mm", "at": [-28, 31], "value": "100uF 25V" },
		{ "name": "C11", "footprint": "electrolytic_p2.5mm_d6.3mm_id0.8mm_od1.6mm", "at": [20, 31], "value": "100uF 25V" },
		{ "name": "R4", "footprint": "0603", "at": [-4, 9], "rotate": 90, "value": "10k", "model": "resistor" },

		// end stops: switches to ground, closed at the low end of each axis
		{ "name": "JXMIN", "footprint": "pinrow2", "at": [56, 14], "rotate": 90, "value": "X end stop", "model": "button" },
		{ "name": "JYMIN", "footprint": "pinrow2", "at": [56, 7], "rotate": 90, "value": "Y end stop", "model": "button" },
		{ "name": "JZMIN", "footprint": "pinrow2", "at": [56, 0], "rotate": 90, "value": "Z end stop", "model": "button" },

		// thermistors: 100k NTC, beta 3950, each under 4.7k to 5 V
		{ "name": "JT0", "footprint": "pinrow2", "at": [-56, 10], "rotate": 90, "value": "hot end thermistor",
			"model": { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" } },
		{ "name": "JT1", "footprint": "pinrow2", "at": [-56, 3], "rotate": 90, "value": "bed thermistor",
			"model": { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "bed" } },
		{ "name": "R1", "footprint": "0603", "at": [-46, 10], "value": "4k7", "model": "resistor" },
		{ "name": "R2", "footprint": "0603", "at": [-46, 3], "value": "4k7", "model": "resistor" },
		{ "name": "C20", "footprint": "0603", "at": [-51, 10], "rotate": 90, "value": "10uF" },
		{ "name": "C21", "footprint": "0603", "at": [-51, 3], "rotate": 90, "value": "10uF" },

		// serial: a 6-pin header for a USB-serial cable (GND, CTS, VCC, TXD, RXD, DTR), DTR resets the chip
		{ "name": "JSER", "footprint": "pinrow6", "at": [-56, -14], "rotate": 90, "value": "serial",
			"pins": { "GND": 1, "CTS": 2, "VCC": 3, "TXD": 4, "RXD": 5, "DTR": 6 } },
		{ "name": "CDTR", "footprint": "0603", "at": [-50, -8], "rotate": 90, "value": "100nF" },
		{ "name": "JISP", "footprint": "pinrow6_rows2", "at": [-40, -26], "rotate": -90, "value": "ISP",
			"pins": { "MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6 } },

		// heaters and fan, each switched to ground by an N MOSFET with 100 ohms into its gate and 10k to ground
		{ "name": "JFAN", "footprint": "pinrow2", "at": [-6, -41], "value": "part fan 12V",
			"model": { "is": "motor", "volts": 12, "rpm": 5000, "stall": 0.15, "noLoad": 0.08, "seconds": 0.5, "cools": "hotend", "loss": 0.03 } },
		{ "name": "QFAN", "footprint": "sot23", "at": [-6, -34], "value": "AO3400A", "pins": { "G": 1, "S": 2, "D": 3 },
			"model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048, "amps": 4 } },
		{ "name": "DFAN", "footprint": "sod123", "at": [-6, -37.5], "value": "1N4148W", "pins": { "K": 1, "A": 2 } },
		{ "name": "RGF", "footprint": "0603", "at": [-11, -32], "rotate": 90, "value": "100", "model": "resistor" },
		{ "name": "RPF", "footprint": "0603", "at": [-11, -36], "rotate": 90, "value": "10k", "model": "resistor" },

		{ "name": "JHE", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [6, -40.5], "value": "hot end heater 12V 40W",
			"model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } },
		{ "name": "QHE", "footprint": "to220", "at": [8.54, -32.5], "value": "IRLB8721", "pins": { "G": 1, "D": 2, "S": 3 },
			"model": { "is": "mosfet", "volts": 4.5, "ohms": 0.0087, "amps": 15 } },
		{ "name": "RGH", "footprint": "0603", "at": [0, -29], "value": "100", "model": "resistor" },
		{ "name": "RPH", "footprint": "0603", "at": [0, -31.5], "value": "10k", "model": "resistor" },

		{ "name": "JBED", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [23, -40.5], "rotate": 180, "value": "bed heater 12V 120W",
			"model": { "is": "heater", "watts": 120, "volts": 12, "body": "bed" } },
		{ "name": "QBED", "footprint": "to220", "at": [20.46, -32.5], "value": "IRLB8721", "pins": { "G": 1, "D": 2, "S": 3 },
			"model": { "is": "mosfet", "volts": 4.5, "ohms": 0.0087, "amps": 15 } },
		{ "name": "RGB", "footprint": "0603", "at": [18, -27.5], "value": "100", "model": "resistor" },
		{ "name": "RPB", "footprint": "0603", "at": [14.5, -27.5], "value": "10k", "model": "resistor" },

		// power: 12 V from one supply of 20 A on two pairs of wires, the bed's and the rest's
		{ "name": "J1", "footprint": "pinrow4_p5.08mm_id1.3mm_od2.6mm", "at": [42, -40.5], "value": "12V in",
			"pins": { "VBED": 1, "GND": [2, 4], "V12": 3 },
			"model": { "is": "supply", "volts": { "VBED": 12, "V12": 12, "GND": 0 }, "amps": 20 } },
		{ "name": "U2", "footprint": "sot223", "at": [49, -27], "value": "AMS1117-5.0", "pins": { "GND": 1, "VOUT": [2, 4], "VIN": 3 },
			"model": { "is": "regulator", "volts": 5, "amps": 1, "dropout": 1.1, "quiescent": 0.005, "junction": 125 } },
		{ "name": "C1", "footprint": "1206", "at": [46, -33.5], "value": "10uF 25V" },
		{ "name": "C2", "footprint": "1206", "at": [56.5, -27], "rotate": 90, "value": "10uF" },
		{ "name": "D1", "footprint": "0603", "at": [56, -19], "rotate": 90, "value": "green", "pins": { "K": 1, "A": 2 }, "model": "led" },
		{ "name": "R5", "footprint": "0603", "at": [56, -15.5], "rotate": 90, "value": "1k", "model": "resistor" }
	],
	"nets": [
		{ "name": "GND", "pins": ["J1.GND", "U2.GND", "U1.GND", "C1.2", "C2.2", "C3.2", "C4.2", "C5.2", "C6.2", "C7.2", "C8.2", "CX1.2", "CX2.2",
			"UX.GND", "UY.GND", "UZ.GND", "UE.GND", "C10.2", "C11.2", "JXMIN.2", "JYMIN.2", "JZMIN.2", "JT0.2", "JT1.2", "C20.2", "C21.2",
			"JSER.GND", "JISP.GND", "QFAN.S", "RPF.2", "QHE.S", "RPH.2", "QBED.S", "RPB.2", "D1.K"] },
		{ "name": "V12", "width": 1.5, "pins": ["J1.V12", "U2.VIN", "C1.1", "UX.VM", "UY.VM", "UZ.VM", "UE.VM", "C10.1", "C11.1", "JHE.1", "JFAN.1", "DFAN.K"] },
		{ "name": "VBED", "width": 1.5, "pins": ["J1.VBED", "JBED.1"] },
		{ "name": "BED_SW", "width": 1.5, "pins": ["JBED.2", "QBED.D"] },
		{ "name": "HE_SW", "width": 1.2, "pins": ["JHE.2", "QHE.D"] },
		{ "name": "FAN_SW", "width": 0.5, "pins": ["JFAN.2", "QFAN.D", "DFAN.A"] },
		{ "name": "5V", "pins": ["U2.VOUT", "C2.1", "U1.VCC", "U1.AVCC", "C3.1", "C4.1", "C5.1", "C6.1", "C7.1", "R3.1", "R4.1", "R1.1", "R2.1", "R5.1", "JISP.VCC",
			"UX.VDD", "UX.MS1", "UX.MS2", "UX.MS3", "UY.VDD", "UY.MS1", "UY.MS2", "UY.MS3",
			"UZ.VDD", "UZ.MS1", "UZ.MS2", "UZ.MS3", "UE.VDD", "UE.MS1", "UE.MS2", "UE.MS3"] },
		{ "name": "AREF", "pins": ["U1.AREF", "C8.1"] },
		{ "name": "XTAL1", "pins": ["U1.XTAL1", "Y1.2", "CX2.1"] },
		{ "name": "XTAL2", "pins": ["U1.XTAL2", "Y1.1", "CX1.1"] },
		{ "name": "RESET", "pins": ["U1.RESET", "R3.2", "CDTR.2", "JISP.RST"] },
		{ "name": "DTR", "pins": ["JSER.DTR", "CDTR.1"] },
		{ "name": "RXD0", "pins": ["U1.PE0", "JSER.TXD"] },
		{ "name": "TXD0", "pins": ["U1.PE1", "JSER.RXD"] },
		{ "name": "MISO", "pins": ["U1.PB3", "JISP.MISO"] },
		{ "name": "SCK", "pins": ["U1.PB1", "JISP.SCK"] },
		{ "name": "MOSI", "pins": ["U1.PB2", "JISP.MOSI"] },
		{ "name": "TH0", "pins": ["U1.PF0", "R1.2", "JT0.1", "C20.1"] },
		{ "name": "TH1", "pins": ["U1.PF1", "R2.2", "JT1.1", "C21.1"] },
		{ "name": "XMIN", "pins": ["U1.PA3", "JXMIN.1"] },
		{ "name": "YMIN", "pins": ["U1.PA4", "JYMIN.1"] },
		{ "name": "ZMIN", "pins": ["U1.PA5", "JZMIN.1"] },
		{ "name": "EN", "pins": ["U1.PA0", "R4.2", "UX.EN", "UY.EN", "UZ.EN", "UE.EN"] },
		{ "name": "X_STEP", "pins": ["U1.PK0", "UX.STEP"] },
		{ "name": "X_DIR", "pins": ["U1.PK1", "UX.DIR"] },
		{ "name": "Y_STEP", "pins": ["U1.PK2", "UY.STEP"] },
		{ "name": "Y_DIR", "pins": ["U1.PK3", "UY.DIR"] },
		{ "name": "Z_STEP", "pins": ["U1.PK4", "UZ.STEP"] },
		{ "name": "Z_DIR", "pins": ["U1.PK5", "UZ.DIR"] },
		{ "name": "E_STEP", "pins": ["U1.PK6", "UE.STEP"] },
		{ "name": "E_DIR", "pins": ["U1.PA1", "UE.DIR"] },
		{ "name": "X_RS", "pins": ["UX.RST", "UX.SLP"] },
		{ "name": "Y_RS", "pins": ["UY.RST", "UY.SLP"] },
		{ "name": "Z_RS", "pins": ["UZ.RST", "UZ.SLP"] },
		{ "name": "E_RS", "pins": ["UE.RST", "UE.SLP"] },
		{ "name": "X_1A", "width": 0.6, "pins": ["UX.1A", "JMX.1A"] },
		{ "name": "X_1B", "width": 0.6, "pins": ["UX.1B", "JMX.1B"] },
		{ "name": "X_2A", "width": 0.6, "pins": ["UX.2A", "JMX.2A"] },
		{ "name": "X_2B", "width": 0.6, "pins": ["UX.2B", "JMX.2B"] },
		{ "name": "Y_1A", "width": 0.6, "pins": ["UY.1A", "JMY.1A"] },
		{ "name": "Y_1B", "width": 0.6, "pins": ["UY.1B", "JMY.1B"] },
		{ "name": "Y_2A", "width": 0.6, "pins": ["UY.2A", "JMY.2A"] },
		{ "name": "Y_2B", "width": 0.6, "pins": ["UY.2B", "JMY.2B"] },
		{ "name": "Z_1A", "width": 0.6, "pins": ["UZ.1A", "JMZ.1A"] },
		{ "name": "Z_1B", "width": 0.6, "pins": ["UZ.1B", "JMZ.1B"] },
		{ "name": "Z_2A", "width": 0.6, "pins": ["UZ.2A", "JMZ.2A"] },
		{ "name": "Z_2B", "width": 0.6, "pins": ["UZ.2B", "JMZ.2B"] },
		{ "name": "E_1A", "width": 0.6, "pins": ["UE.1A", "JME.1A"] },
		{ "name": "E_1B", "width": 0.6, "pins": ["UE.1B", "JME.1B"] },
		{ "name": "E_2A", "width": 0.6, "pins": ["UE.2A", "JME.2A"] },
		{ "name": "E_2B", "width": 0.6, "pins": ["UE.2B", "JME.2B"] },
		{ "name": "FAN_PWM", "pins": ["U1.PL3", "RGF.1"] },
		{ "name": "FAN_G", "pins": ["RGF.2", "QFAN.G", "RPF.1"] },
		{ "name": "HE_PWM", "pins": ["U1.PL4", "RGH.1"] },
		{ "name": "HE_G", "pins": ["RGH.2", "QHE.G", "RPH.1"] },
		{ "name": "BED_PWM", "pins": ["U1.PL5", "RGB.1"] },
		{ "name": "BED_G", "pins": ["RGB.2", "QBED.G", "RPB.1"] },
		{ "name": "LED", "pins": ["R5.2", "D1.A"] }
	],
	"pours": [
		{ "net": "VBED", "side": "top", "outline": { "rect": [14, 7], "center": [31.5, -40.5] }, "thermal": false },
		{ "net": "BED_SW", "side": "top", "outline": { "rect": [4.6, 11], "center": [20.46, -37] }, "thermal": false },
		{ "net": "GND", "side": "bottom", "carries": true, "thermal": { "gap": 0.5, "width": 1 } },
		{ "net": "GND", "side": "top" }
	],
	"open": ["JSER.CTS", "JSER.VCC",
		"U1.PG5","U1.PE2","U1.PE3","U1.PE4","U1.PE5","U1.PE6","U1.PE7","U1.PH0","U1.PH1","U1.PH2","U1.PH3","U1.PH4","U1.PH5","U1.PH6","U1.PB0","U1.PB4","U1.PB5","U1.PB6","U1.PB7","U1.PH7","U1.PG3","U1.PG4","U1.PL0","U1.PL1","U1.PL2","U1.PL6","U1.PL7","U1.PD0","U1.PD1","U1.PD2","U1.PD3","U1.PD4","U1.PD5","U1.PD6","U1.PD7","U1.PG0","U1.PG1","U1.PC0","U1.PC1","U1.PC2","U1.PC3","U1.PC4","U1.PC5","U1.PC6","U1.PC7","U1.PJ0","U1.PJ1","U1.PJ2","U1.PJ3","U1.PJ4","U1.PJ5","U1.PJ6","U1.PG2","U1.PA7","U1.PA6","U1.PA2","U1.PK7","U1.PJ7","U1.PF7","U1.PF6","U1.PF5","U1.PF4","U1.PF3","U1.PF2"]
}`;

/** The printer's board with the net E_DIR on PK7 and PA1 left open, as the agent first had it. */
export function printerWithDirOnPk7(): string {
	return PRINTER_BOARD
		.replace('{ "name": "E_DIR", "pins": ["U1.PA1", "UE.DIR"] }', '{ "name": "E_DIR", "pins": ["U1.PK7", "UE.DIR"] }')
		.replace('"U1.PA2","U1.PK7","U1.PJ7"', '"U1.PA2","U1.PA1","U1.PJ7"');
}

/** The sketch {@link PRINTER_HEAT_FIRMWARE} was built from, as it was built. */
export const PRINTER_HEAT_SKETCH = `// The firmware of a test of the printer's board that BaseHalf runs, for an ATmega2560 at 16 MHz (docs/specs/board-running.md,
// D191): the hot end's MOSFET on PL4 and the bed's on PL5 are switched on at once and stay on, as a firmware holds both
// while it heats them up.
void setup() {
	DDRL |= _BV(PL4) | _BV(PL5);
	PORTL |= _BV(PL4) | _BV(PL5);
}

void loop() {
}
`;

/**
 * {@link PRINTER_HEAT_SKETCH} built on 2026-11-30 by the Arduino command line
 * 1.5.1, with its AVR core `arduino:avr` 1.8.8 and that core's avr-gcc 7.3.0
 * (`7.3.0-atmel3.6.1-arduino7`), for an ATmega2560 at 16 MHz:
 *
 * ```
 * arduino-cli compile --fqbn arduino:avr:mega --output-dir build heat
 * ```
 *
 * The file is `build/heat.ino.hex`, without the bootloader: 682 bytes of
 * program from address 0.
 * What the firmware holds of others, and their licenses, are in
 * `src/vs/platform/basehalfBoards/test/testFirmwareNotices.txt`.
 */
export const PRINTER_HEAT_FIRMWARE = [
	':100000000C9472000C9486000C9486000C9486006C',
	':100010000C9486000C9486000C9486000C94860048',
	':100020000C9486000C9486000C9486000C94860038',
	':100030000C9486000C9486000C9486000C94860028',
	':100040000C9486000C9486000C9486000C94860018',
	':100050000C9486000C9486000C9486000C94880006',
	':100060000C9486000C9486000C9486000C948600F8',
	':100070000C9486000C9486000C9486000C948600E8',
	':100080000C9486000C9486000C9486000C948600D8',
	':100090000C9486000C9486000C9486000C948600C8',
	':1000A0000C9486000C9486000C9486000C948600B8',
	':1000B0000C9486000C9486000C9486000C948600A8',
	':1000C0000C9486000C9486000C9486000C94860098',
	':1000D0000C9486000C9486000C9486000C94860088',
	':1000E0000C94860011241FBECFEFD1E2DEBFCDBF3E',
	':1000F00000E00CBF22E0A0E0B2E001C01D92A930F8',
	':10010000B207E1F70E94D2000C9453010C94000056',
	':100110001F920F920FB60F9211242F933F938F933C',
	':100120009F93AF93BF938091050290910602A09197',
	':100130000702B09108023091040223E0230F2D370B',
	':1001400058F50196A11DB11D20930402809305026C',
	':1001500090930602A0930702B093080280910002D8',
	':1001600090910102A0910202B09103020196A11D9B',
	':10017000B11D8093000290930102A0930202B093FC',
	':100180000302BF91AF919F918F913F912F910F905B',
	':100190000FBE0F901F90189526E8230F0296A11D01',
	':1001A000B11DD2CF789484B5826084BD84B581605E',
	':1001B00084BD85B5826085BD85B5816085BD809132',
	':1001C0006E00816080936E001092810080918100AA',
	':1001D00082608093810080918100816080938100A2',
	':1001E000809180008160809380008091B100846064',
	':1001F0008093B1008091B00081608093B0008091C5',
	':100200009100826080939100809191008160809341',
	':100210009100809190008160809390008091A10076',
	':1002200082608093A1008091A10081608093A100F1',
	':100230008091A00081608093A00080912101826064',
	':10024000809321018091210181608093210180911F',
	':10025000200181608093200180917A0084608093E6',
	':100260007A0080917A00826080937A0080917A008F',
	':10027000816080937A0080917A00806880937A0010',
	':100280001092C10080910A01806380930A018091DD',
	':100290000B01806380930B01C0E0D0E02097F1F365',
	':0A02A0000E940000FBCFF894FFCF8E',
	':00000001FF'
].join('\n');
