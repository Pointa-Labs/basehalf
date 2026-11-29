/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The board of a conveyor's controller that an agent built from the skill's
 * text alone on 2026-11-30, whose checks refused copper the router drew
 * (docs/specs/boards.md, "Drawing the copper", D188): 90 by 60 mm, an
 * ATmega328P in its TQFP of 32 pins, a motor driver, a regulator, a MOSFET
 * for a lamp, eleven connectors, and 29 nets, of which four ask 0.8 mm, one
 * 0.6, and one 0.3, with ground carried by a plane of the bottom.
 *
 * `CONVEYOR_BOARD` is the board as the agent left it, with an HC-49 crystal
 * and six pads to test at, which it took after the router had twice drawn
 * copper through the pads of its four-pad crystal and could not route its
 * header of two rows; `CONVEYOR_FIRST_BOARD` is its first board, which the
 * check refused for 13 gaps in the router's copper, with rules of 0.2 mm.
 */
export const CONVEYOR_BOARD = `{
	"board": 1,
	"parameters": {"w": 90, "h": 60},
	"outline": {"rect": ["w", "h"], "round": 3},
	"holes": [
		{"name": "m1", "at": [-41, -26], "diameter": 3.2},
		{"name": "m2", "at": [41, -26], "diameter": 3.2},
		{"name": "m3", "at": [-41, 26], "diameter": 3.2},
		{"name": "m4", "at": [41, 26], "diameter": 3.2}
	],
	"pours": [
		{"net": "GND", "side": "bottom", "carries": true},
		{"net": "GND", "side": "top"}
	],
	"parts": [
		{"name": "J1", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [-33, 24], "value": "12V in, 5.08 mm terminal", "pins": {"VIN": 1, "GND": 2}, "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 0.5]}, "model": {"is": "supply", "volts": {"VIN": 12, "GND": 0}, "amps": 2}},
		{"name": "F1", "footprint": "1812", "at": [-23, 24], "value": "PTC 1.5A hold 24V", "model": {"is": "resistor", "ohms": 0.1, "watts": 1}},
		{"name": "D1", "footprint": "smb2", "at": [-23, 18.5], "rotate": 180, "value": "SMBJ15A", "pins": {"K": 1, "A": 2}},
		{"name": "J8", "footprint": "jst2_xh", "at": [-39, 8], "rotate": -90, "value": "ENABLE key switch, OFF contact", "model": "button"},
		{"name": "U2", "footprint": "sot23_5", "at": [-30, 12], "value": "TPS70950DBVR", "part": "TPS70950DBVR", "pins": {"VIN": 1, "GND": 2, "EN": 3, "NC": 4, "VOUT": 5}, "model": {"is": "regulator", "volts": 5, "amps": 0.15, "dropout": 0.6, "quiescent": 1e-06, "enable": "EN"}},
		{"name": "R14", "footprint": "0603", "at": [-34, 9.5], "rotate": -90, "value": "100k", "model": "resistor"},
		{"name": "C4", "footprint": "0603", "at": [-34, 13.5], "rotate": 90, "value": "1uF 25V"},
		{"name": "C5", "footprint": "0805", "at": [-26, 13.6], "rotate": 90, "value": "2.2uF"},
		{"name": "C13", "footprint": "0603", "at": [-26, 9.6], "rotate": 90, "value": "100nF"},
		{"name": "U1", "footprint": "tqfp32", "at": [0, 0], "rotate": 90, "value": "ATmega328P-AU", "pins": {"PD3": 1, "PD4": 2, "GND": [3, 5, 21], "VCC": [4, 6], "XTAL1": 7, "XTAL2": 8, "PD5": 9, "PD6": 10, "PD7": 11, "PB0": 12, "PB1": 13, "PB2": 14, "PB3": 15, "PB4": 16, "PB5": 17, "AVCC": 18, "ADC6": 19, "AREF": 20, "ADC7": 22, "PC0": 23, "PC1": 24, "PC2": 25, "PC3": 26, "PC4": 27, "PC5": 28, "RESET": 29, "PD0": 30, "PD1": 31, "PD2": 32}, "model": {"is": "atmega328p", "clock": 16000000, "firmware": "build/conveyor.ino.hex"}},
		{"name": "Y1", "footprint": "hc49", "at": [8, -12.5], "value": "16MHz HC-49/US"},
		{"name": "C6", "footprint": "0603", "at": [11, -6.5], "rotate": 90, "value": "22pF"},
		{"name": "C7", "footprint": "0603", "at": [4, -7.2], "rotate": 90, "value": "22pF"},
		{"name": "C9", "footprint": "0603", "at": [-0.4, -7.2], "rotate": 90, "value": "100nF"},
		{"name": "C12", "footprint": "0603", "at": [1.2, -7.2], "rotate": 90, "value": "100nF"},
		{"name": "C10", "footprint": "0603", "at": [2, 6.5], "value": "100nF"},
		{"name": "C11", "footprint": "0603", "at": [-0.6, 7], "rotate": 90, "value": "100nF"},
		{"name": "R1", "footprint": "0603", "at": [-7.5, 2], "value": "10k", "model": "resistor"},
		{"name": "J11", "footprint": "pinrow3", "at": [-39, -2], "rotate": -90, "value": "serial", "pins": {"RXD": 1, "TXD": 2, "GND": 3}},
		{"name": "R11", "footprint": "0603", "at": [-34, 0.5], "value": "10k", "model": "resistor"},
		{"name": "TP1", "at": [-8, 6], "value": "test pad RST", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "TP2", "at": [4.5, 9.5], "value": "test pad SCK", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "TP3", "at": [7.5, 6.5], "value": "test pad MISO", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "TP4", "at": [9.5, 4.5], "value": "test pad MOSI", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "TP5", "at": [0.5, 11], "value": "test pad VCC", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "TP6", "at": [-11, 8], "value": "test pad GND", "place": false, "footprint": {"pads": [{"pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75}]}},
		{"name": "J5", "footprint": "jst2_xh", "at": [-30, -24], "value": "START button", "model": "button"},
		{"name": "J6", "footprint": "jst2_xh", "at": [-20, -24], "value": "STOP button", "model": "button"},
		{"name": "J7", "footprint": "jst2_xh", "at": [-10, -24], "value": "LIGHT button", "model": "button"},
		{"name": "R7", "footprint": "0603", "at": [-31, -17.5], "value": "10k", "model": "resistor"},
		{"name": "C14", "footprint": "0603", "at": [-27.5, -17.5], "value": "100nF"},
		{"name": "R8", "footprint": "0603", "at": [-21, -17.5], "value": "10k", "model": "resistor"},
		{"name": "C15", "footprint": "0603", "at": [-17.5, -17.5], "value": "100nF"},
		{"name": "R9", "footprint": "0603", "at": [-11, -17.5], "value": "10k", "model": "resistor"},
		{"name": "C16", "footprint": "0603", "at": [-7.5, -17.5], "value": "100nF"},
		{"name": "J9", "footprint": "jst2_xh", "at": [4, 24], "rotate": 180, "value": "RUN light, green", "pins": {"K": 1, "A": 2}, "model": "led"},
		{"name": "J10", "footprint": "jst2_xh", "at": [-6, 24], "rotate": 180, "value": "DONE light, yellow", "pins": {"K": 1, "A": 2}, "model": "led"},
		{"name": "R2", "footprint": "0603", "at": [-1, 15], "rotate": 90, "value": "270", "model": "resistor"},
		{"name": "R3", "footprint": "0603", "at": [-6, 15], "rotate": 90, "value": "270", "model": "resistor"},
		{"name": "J4", "footprint": "jst2_xh", "at": [28, -25], "value": "far end microswitch", "model": "button"},
		{"name": "R10", "footprint": "0603", "at": [26, -19.5], "value": "10k", "model": "resistor"},
		{"name": "C17", "footprint": "0603", "at": [30, -19.5], "value": "100nF"},
		{"name": "U3", "at": [16, 0.8], "value": "DRV8871DDAR", "footprint": {"pads": [{"pin": 1, "at": [-2.7, 1.905], "size": [1.55, 0.6]}, {"pin": 2, "at": [-2.7, 0.635], "size": [1.55, 0.6]}, {"pin": 3, "at": [-2.7, -0.635], "size": [1.55, 0.6]}, {"pin": 4, "at": [-2.7, -1.905], "size": [1.55, 0.6]}, {"pin": 5, "at": [2.7, -1.905], "size": [1.55, 0.6]}, {"pin": 6, "at": [2.7, -0.635], "size": [1.55, 0.6]}, {"pin": 7, "at": [2.7, 0.635], "size": [1.55, 0.6]}, {"pin": 8, "at": [2.7, 1.905], "size": [1.55, 0.6]}, {"pin": 9, "at": [0, 0], "size": [2.4, 3.1]}, {"pin": 9, "at": [-0.6, -1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, -1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [-0.6, 0], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, 0], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [-0.6, 1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, 1], "size": [0.6, 0.6], "drill": 0.3}]}, "pins": {"GND": [1, 7, 9], "IN2": 2, "IN1": 3, "ILIM": 4, "VM": 5, "OUT1": 6, "OUT2": 8}, "model": {"is": "bridge", "ohms": 0.28, "amps": 3.6}},
		{"name": "R12", "footprint": "0603", "at": [11.5, -3], "rotate": 90, "value": "100k", "model": "resistor"},
		{"name": "R13", "footprint": "0603", "at": [12, 5], "value": "100k", "model": "resistor"},
		{"name": "R6", "footprint": "0603", "at": [14, -4], "rotate": -90, "value": "33k", "model": "resistor"},
		{"name": "C1", "footprint": "electrolytic_p2.5mm_d6.3mm", "at": [22, -8], "value": "100uF 25V", "height": 11},
		{"name": "C8", "footprint": "0603", "at": [21.5, -2.5], "value": "100nF"},
		{"name": "J2", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [39, 1.5], "rotate": 90, "value": "motor, 5.08 mm terminal", "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 0.5]}, "model": {"is": "motor", "volts": 12, "rpm": 60, "stall": 1.6, "noLoad": 0.1, "seconds": 0.05}},
		{"name": "Q1", "footprint": "sot23", "at": [24, -16], "value": "AO3400A", "pins": {"G": 1, "S": 2, "D": 3}, "model": {"is": "mosfet", "volts": 2.5, "ohms": 0.05, "amps": 5.7}},
		{"name": "R4", "footprint": "0603", "at": [18, -14], "value": "100", "model": "resistor"},
		{"name": "R5", "footprint": "0603", "at": [20, -18], "rotate": -90, "value": "100k", "model": "resistor"},
		{"name": "J3", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [39, -16], "rotate": 90, "value": "work lamp 12V 3W, 5.08 mm terminal", "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 0.5]}, "model": {"is": "resistor", "ohms": 48, "watts": 5}}
	],
	"nets": [
		{"name": "VIN_RAW", "pins": ["J1.VIN", "F1.1"], "width": 0.8},
		{"name": "V12", "pins": ["F1.2", "D1.K", "R14.1", "U2.VIN", "C4.1", "U3.VM", "C1.1", "C8.1", "J3.1"], "width": 0.8},
		{"name": "GND", "pins": ["J1.GND", "D1.A", "U2.GND", "C4.2", "C5.2", "C13.2", "U1.GND", "C6.1", "C7.1", "C9.1", "C12.1", "C10.2", "C11.2", "TP6.1", "J11.GND", "J5.2", "J6.2", "J7.2", "J4.2", "J9.K", "J10.K", "C14.2", "C15.2", "C16.2", "C17.2", "U3.GND", "C1.2", "C8.2", "R6.2", "Q1.S", "R5.2", "J8.2", "R12.1", "R13.2"]},
		{"name": "V5", "pins": ["U2.VOUT", "C5.1", "C13.1", "U1.VCC", "U1.AVCC", "C9.2", "C12.2", "C10.1", "R1.2", "TP5.1", "R11.1", "R7.1", "R8.1", "R9.1", "R10.1"], "width": 0.3},
		{"name": "AREF", "pins": ["U1.AREF", "C11.1"]},
		{"name": "XTAL1", "pins": ["U1.XTAL1", "Y1.1", "C7.2"]},
		{"name": "XTAL2", "pins": ["U1.XTAL2", "Y1.2", "C6.2"]},
		{"name": "RESET", "pins": ["U1.RESET", "R1.1", "TP1.1"]},
		{"name": "MOSI", "pins": ["U1.PB3", "TP4.1"]},
		{"name": "MISO", "pins": ["U1.PB4", "TP3.1"]},
		{"name": "SCK", "pins": ["U1.PB5", "TP2.1"]},
		{"name": "RXD", "pins": ["U1.PD0", "J11.RXD", "R11.2"]},
		{"name": "TXD", "pins": ["U1.PD1", "J11.TXD"]},
		{"name": "START", "pins": ["U1.PD2", "J5.1", "R7.2", "C14.1"]},
		{"name": "STOP", "pins": ["U1.PD3", "J6.1", "R8.2", "C15.1"]},
		{"name": "LIGHTBTN", "pins": ["U1.PD4", "J7.1", "R9.2", "C16.1"]},
		{"name": "FAR", "pins": ["U1.PD7", "J4.1", "R10.2", "C17.1"]},
		{"name": "RUN_PIN", "pins": ["U1.PC0", "R2.1"]},
		{"name": "RUN_LED", "pins": ["R2.2", "J9.A"]},
		{"name": "DONE_PIN", "pins": ["U1.PC1", "R3.1"]},
		{"name": "DONE_LED", "pins": ["R3.2", "J10.A"]},
		{"name": "LAMP_PIN", "pins": ["U1.PB0", "R4.1"]},
		{"name": "GATE", "pins": ["R4.2", "Q1.G", "R5.1"]},
		{"name": "LAMP_N", "pins": ["Q1.D", "J3.2"], "width": 0.6},
		{"name": "IN1", "pins": ["U1.PB1", "U3.IN1", "R12.2"]},
		{"name": "IN2", "pins": ["U1.PB2", "U3.IN2", "R13.1"]},
		{"name": "EN", "pins": ["U2.EN", "R14.2", "J8.1"]},
		{"name": "ILIM", "pins": ["U3.ILIM", "R6.1"]},
		{"name": "MOT_A", "pins": ["U3.OUT1", "J2.1"], "width": 0.8},
		{"name": "MOT_B", "pins": ["U3.OUT2", "J2.2"], "width": 0.8}
	],
	"open": ["U2.NC", "U1.PD5", "U1.PD6", "U1.PC2", "U1.PC3", "U1.PC4", "U1.PC5", "U1.ADC6", "U1.ADC7"]
}`;

export const CONVEYOR_FIRST_BOARD = `{
	"board": 1,
	"parameters": {"w": 90, "h": 60},
	"outline": {"rect": ["w", "h"], "round": 3},
	"rules": {"clearance": 0.2, "width": 0.25},
	"holes": [
		{"name": "m1", "at": [-41, -26], "diameter": 3.2},
		{"name": "m2", "at": [41, -26], "diameter": 3.2},
		{"name": "m3", "at": [-41, 26], "diameter": 3.2},
		{"name": "m4", "at": [41, 26], "diameter": 3.2}
	],
	"pours": [
		{"net": "GND", "side": "bottom", "carries": true},
		{"net": "GND", "side": "top"}
	],
	"parts": [
		{"name": "J1", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [-33, 23], "value": "12V in, 5.08 mm terminal", "pins": {"VIN": 1, "GND": 2}, "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 1]}, "model": {"is": "supply", "volts": {"VIN": 12, "GND": 0}, "amps": 2}},
		{"name": "F1", "footprint": "1812", "at": [-24, 23], "value": "PTC 1.5A hold 24V", "model": {"is": "resistor", "ohms": 0.1, "watts": 1}},
		{"name": "D1", "footprint": "smb2", "at": [-24, 16], "rotate": 180, "value": "SMBJ15A", "pins": {"K": 1, "A": 2}},
		{"name": "J8", "footprint": "jst2_xh", "at": [-13, 24], "rotate": 180, "value": "ENABLE key switch", "model": "button"},
		{"name": "U2", "footprint": "dpak3", "at": [-30, 8], "value": "L78M05", "part": "L78M05CDT-TR", "pins": {"VIN": 1, "GND": 2, "VOUT": 3}, "model": {"is": "regulator", "volts": 5, "amps": 0.5, "dropout": 2, "quiescent": 0.0045, "junction": 150}},
		{"name": "C4", "footprint": "0603", "at": [-38.5, 10.3], "value": "330nF"},
		{"name": "C5", "footprint": "0805", "at": [-38.5, 5.7], "value": "10uF"},
		{"name": "C13", "footprint": "0603", "at": [-38.5, 2.5], "value": "100nF"},
		{"name": "U1", "footprint": "tqfp32", "at": [-5, 0], "value": "ATmega328P-AU", "pins": {"PD3": 1, "PD4": 2, "GND": [3, 5, 21], "VCC": [4, 6], "XTAL1": 7, "XTAL2": 8, "PD5": 9, "PD6": 10, "PD7": 11, "PB0": 12, "PB1": 13, "PB2": 14, "PB3": 15, "PB4": 16, "PB5": 17, "AVCC": 18, "ADC6": 19, "AREF": 20, "ADC7": 22, "PC0": 23, "PC1": 24, "PC2": 25, "PC3": 26, "PC4": 27, "PC5": 28, "RESET": 29, "PD0": 30, "PD1": 31, "PD2": 32}, "model": {"is": "atmega328p", "clock": 16000000, "firmware": "build/conveyor.ino.hex"}},
		{"name": "Y1", "footprint": "crystal4", "at": [-14, -3], "value": "16MHz"},
		{"name": "C6", "footprint": "0603", "at": [-14, -7], "value": "22pF"},
		{"name": "C7", "footprint": "0603", "at": [-17.5, 0], "rotate": 90, "value": "22pF"},
		{"name": "C9", "footprint": "0603", "at": [-12.5, 2], "rotate": 90, "value": "100nF"},
		{"name": "C10", "footprint": "0603", "at": [2.2, -2.4], "rotate": 90, "value": "100nF"},
		{"name": "C11", "footprint": "0603", "at": [4.2, 0.5], "rotate": 90, "value": "100nF"},
		{"name": "R1", "footprint": "0603", "at": [-5.5, 8], "value": "10k", "model": "resistor"},
		{"name": "J12", "footprint": "pinrow6_rows2", "at": [8, 22], "rotate": -90, "value": "ISP", "pins": {"MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6}},
		{"name": "J11", "footprint": "pinrow3", "at": [20, 25], "value": "serial", "pins": {"GND": 1, "TXD": 2, "RXD": 3}},
		{"name": "R11", "footprint": "0603", "at": [16, 19], "value": "10k", "model": "resistor"},
		{"name": "J5", "footprint": "jst2_xh", "at": [-30, -24], "value": "START button", "model": "button"},
		{"name": "J6", "footprint": "jst2_xh", "at": [-20, -24], "value": "STOP button", "model": "button"},
		{"name": "J7", "footprint": "jst2_xh", "at": [-10, -24], "value": "LIGHT button", "model": "button"},
		{"name": "J9", "footprint": "jst2_xh", "at": [0, -24], "value": "RUN light, green", "pins": {"A": 1, "K": 2}, "model": "led"},
		{"name": "J10", "footprint": "jst2_xh", "at": [10, -24], "value": "DONE light, yellow", "pins": {"A": 1, "K": 2}, "model": "led"},
		{"name": "J4", "footprint": "jst2_xh", "at": [20, -24], "value": "far end microswitch", "model": "button"},
		{"name": "R7", "footprint": "0603", "at": [-30, -17], "rotate": 90, "value": "10k", "model": "resistor"},
		{"name": "C14", "footprint": "0603", "at": [-27.5, -17], "rotate": 90, "value": "100nF"},
		{"name": "R8", "footprint": "0603", "at": [-20, -17], "rotate": 90, "value": "10k", "model": "resistor"},
		{"name": "C15", "footprint": "0603", "at": [-17.5, -17], "rotate": 90, "value": "100nF"},
		{"name": "R9", "footprint": "0603", "at": [-10, -17], "rotate": 90, "value": "10k", "model": "resistor"},
		{"name": "C16", "footprint": "0603", "at": [-7.5, -17], "rotate": 90, "value": "100nF"},
		{"name": "R2", "footprint": "0603", "at": [0, -17], "rotate": 90, "value": "270", "model": "resistor"},
		{"name": "R3", "footprint": "0603", "at": [10, -17], "rotate": 90, "value": "270", "model": "resistor"},
		{"name": "R10", "footprint": "0603", "at": [20, -17], "rotate": 90, "value": "10k", "model": "resistor"},
		{"name": "C17", "footprint": "0603", "at": [22.5, -17], "rotate": 90, "value": "100nF"},
		{"name": "U3", "at": [28, 4], "value": "DRV8871DDAR", "footprint": {"pads": [{"pin": 1, "at": [-2.7, 1.905], "size": [1.55, 0.6]}, {"pin": 2, "at": [-2.7, 0.635], "size": [1.55, 0.6]}, {"pin": 3, "at": [-2.7, -0.635], "size": [1.55, 0.6]}, {"pin": 4, "at": [-2.7, -1.905], "size": [1.55, 0.6]}, {"pin": 5, "at": [2.7, -1.905], "size": [1.55, 0.6]}, {"pin": 6, "at": [2.7, -0.635], "size": [1.55, 0.6]}, {"pin": 7, "at": [2.7, 0.635], "size": [1.55, 0.6]}, {"pin": 8, "at": [2.7, 1.905], "size": [1.55, 0.6]}, {"pin": 9, "at": [0, 0], "size": [2.4, 3.1]}, {"pin": 9, "at": [-0.6, -1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, -1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [-0.6, 0], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, 0], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [-0.6, 1], "size": [0.6, 0.6], "drill": 0.3}, {"pin": 9, "at": [0.6, 1], "size": [0.6, 0.6], "drill": 0.3}]}, "pins": {"GND": [1, 7, 9], "IN2": 2, "IN1": 3, "ILIM": 4, "VM": 5, "OUT1": 6, "OUT2": 8}, "model": {"is": "bridge", "ohms": 0.28, "amps": 3.6}},
		{"name": "R6", "footprint": "0603", "at": [21.5, 2], "rotate": 90, "value": "33k", "model": "resistor"},
		{"name": "C1", "footprint": "electrolytic_p2.5mm_d6.3mm", "at": [28, 14], "value": "100uF 25V", "height": 11},
		{"name": "C8", "footprint": "0603", "at": [33.5, 0], "rotate": 90, "value": "100nF"},
		{"name": "J2", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [39, 6], "rotate": 90, "value": "motor, 5.08 mm terminal", "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 1]}, "model": {"is": "motor", "volts": 12, "rpm": 60, "stall": 1.6, "noLoad": 0.1, "seconds": 0.05}},
		{"name": "Q1", "footprint": "sot23", "at": [31, -10], "value": "AO3400A", "pins": {"G": 1, "S": 2, "D": 3}, "model": {"is": "mosfet", "volts": 2.5, "ohms": 0.05, "amps": 5.7}},
		{"name": "R4", "footprint": "0603", "at": [26, -8.5], "value": "100", "model": "resistor"},
		{"name": "R5", "footprint": "0603", "at": [26, -11.5], "value": "100k", "model": "resistor"},
		{"name": "J3", "footprint": "pinrow2_p5.08mm_id1.3mm_od2.6mm", "at": [39, -10], "rotate": 90, "value": "work lamp 12V 3W, 5.08 mm terminal", "height": 10, "body": {"size": [10.2, 9.8], "at": [0, 1]}, "model": {"is": "resistor", "ohms": 48, "watts": 5}}
	],
	"nets": [
		{"name": "VIN_RAW", "pins": ["J1.VIN", "F1.1"], "width": 0.8},
		{"name": "V12F", "pins": ["F1.2", "D1.K", "J8.1"], "width": 0.8},
		{"name": "V12", "pins": ["J8.2", "U2.VIN", "C4.1", "U3.VM", "C1.1", "C8.1", "J3.1"], "width": 0.8},
		{"name": "GND", "pins": ["J1.GND", "D1.A", "U2.GND", "C4.2", "C5.2", "C13.2", "U1.GND", "Y1.2", "Y1.4", "C6.2", "C7.2", "C9.2", "C10.2", "C11.2", "J12.GND", "J11.GND", "J5.2", "J6.2", "J7.2", "J4.2", "J9.K", "J10.K", "C14.2", "C15.2", "C16.2", "C17.2", "U3.GND", "C1.2", "C8.2", "R6.2", "Q1.S", "R5.2"]},
		{"name": "V5", "pins": ["U2.VOUT", "C5.1", "C13.1", "U1.VCC", "U1.AVCC", "C9.1", "C10.1", "R1.1", "J12.VCC", "R11.1", "R7.1", "R8.1", "R9.1", "R10.1"], "width": 0.4},
		{"name": "AREF", "pins": ["U1.AREF", "C11.1"]},
		{"name": "XTAL1", "pins": ["U1.XTAL1", "Y1.3", "C7.1"]},
		{"name": "XTAL2", "pins": ["U1.XTAL2", "Y1.1", "C6.1"]},
		{"name": "RESET", "pins": ["U1.RESET", "R1.2", "J12.RST"]},
		{"name": "MOSI", "pins": ["U1.PB3", "J12.MOSI"]},
		{"name": "MISO", "pins": ["U1.PB4", "J12.MISO"]},
		{"name": "SCK", "pins": ["U1.PB5", "J12.SCK"]},
		{"name": "RXD", "pins": ["U1.PD0", "J11.RXD", "R11.2"]},
		{"name": "TXD", "pins": ["U1.PD1", "J11.TXD"]},
		{"name": "START", "pins": ["U1.PD2", "J5.1", "R7.2", "C14.1"]},
		{"name": "STOP", "pins": ["U1.PD3", "J6.1", "R8.2", "C15.1"]},
		{"name": "LIGHTBTN", "pins": ["U1.PD4", "J7.1", "R9.2", "C16.1"]},
		{"name": "FAR", "pins": ["U1.PD7", "J4.1", "R10.2", "C17.1"]},
		{"name": "RUN_PIN", "pins": ["U1.PC0", "R2.1"]},
		{"name": "RUN_LED", "pins": ["R2.2", "J9.A"]},
		{"name": "DONE_PIN", "pins": ["U1.PC1", "R3.1"]},
		{"name": "DONE_LED", "pins": ["R3.2", "J10.A"]},
		{"name": "LAMP_PIN", "pins": ["U1.PB0", "R4.1"]},
		{"name": "GATE", "pins": ["R4.2", "Q1.G", "R5.1"]},
		{"name": "LAMP_N", "pins": ["Q1.D", "J3.2"], "width": 0.6},
		{"name": "IN1", "pins": ["U1.PB1", "U3.IN1"]},
		{"name": "IN2", "pins": ["U1.PB2", "U3.IN2"]},
		{"name": "ILIM", "pins": ["U3.ILIM", "R6.1"]},
		{"name": "MOT_A", "pins": ["U3.OUT1", "J2.1"], "width": 0.8},
		{"name": "MOT_B", "pins": ["U3.OUT2", "J2.2"], "width": 0.8}
	],
	"open": ["U1.PD5", "U1.PD6", "U1.PC2", "U1.PC3", "U1.PC4", "U1.PC5", "U1.ADC6", "U1.ADC7"]
}`;

/**
 * The board as the agent left it with its crystal of four pads (3225) and
 * its header of 2 by 3 pins at 2.54 mm put back, where it had them before it
 * gave them up: the crystal and its two capacitors beside the chip, as in
 * its check of line 23, and the header where it stood in the check of line
 * 31, in place of the six pads to test at.
 */
export function conveyorWithCrystalAndHeader(): string {
	const board = JSON.parse(CONVEYOR_BOARD);
	const part = (name: string) => board.parts.find((one: { readonly name: string }) => one.name === name);
	Object.assign(part('Y1'), { footprint: 'crystal4', at: [5.5, -7], value: '16MHz', rotate: 0 });
	Object.assign(part('C6'), { at: [9.5, -6.2], rotate: 90 });
	Object.assign(part('C7'), { at: [2.5, -10.5], rotate: 0 });
	const pads: Readonly<Record<string, string>> = { 'TP1.1': 'J12.RST', 'TP2.1': 'J12.SCK', 'TP3.1': 'J12.MISO', 'TP4.1': 'J12.MOSI', 'TP5.1': 'J12.VCC', 'TP6.1': 'J12.GND' };
	board.parts = board.parts.filter((one: { readonly name: string }) => !/^TP\d$/.test(one.name));
	board.parts.push({ name: 'J12', footprint: 'pinrow6_rows2', at: [24, 15], value: 'ISP', pins: { MISO: 1, VCC: 2, SCK: 3, MOSI: 4, RST: 5, GND: 6 } });
	for (const net of board.nets as { readonly name: string; pins: string[] }[]) {
		net.pins = net.pins.map(pin => pads[pin] ?? (net.name === 'XTAL2' && pin === 'Y1.2' ? 'Y1.3' : pin));
		if (net.name === 'GND') {
			net.pins.push('Y1.2', 'Y1.4');
		}
	}
	return JSON.stringify(board, undefined, '\t');
}
