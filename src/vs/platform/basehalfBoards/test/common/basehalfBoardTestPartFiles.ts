/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldSharedFiles } from '../../../basehalfWorlds/common/basehalfWorldShared.js';

/**
 * Part files of the tests (docs/specs/board-running.md, "Part files", D196),
 * each written from its maker's data sheet with the place of each figure, as
 * an agent writes one. The three sensors are those D195 had built into the
 * engine from memory, held against their data sheets on 2026-11-30: the
 * GP2Y0A41SK0F's curve is read from its figure of white paper, where D195's
 * was a line through two points of its table; the ADXL335's and the
 * ADXRS620's figures were as D195 had them, the ADXRS620's 180 kilohms being
 * the resistance on its chip that its data sheet names on p. 9.
 */

export const GP2Y0A41SK0F_PART = `{
	"part": 1,
	"name": "GP2Y0A41SK0F",
	"maker": "Sharp",
	"datasheet": "Sharp, GP2Y0A41SK0F Distance Measuring Sensor Unit, sheet OP13008EN",
	"model": { "is": "sensor", "senses": "distance",
		"curve": [[40, 2.72], [60, 2.02], [80, 1.56], [100, 1.27], [150, 0.87], [200, 0.66], [300, 0.43]],
		"amps": 0.012, "every": 0.0165, "delay": 0.005 },
	"from": {
		"senses": "p. 3, Electro-optical Characteristics: a measuring distance of 4 to 30 cm",
		"curve": "p. 4, Example of output distance characteristics, white paper of 90% reflectance, read from the curve",
		"amps": "p. 3, Electro-optical Characteristics: an average supply current of 12 mA, typical, at 30 cm",
		"every": "p. 3, Timing chart: a measurement every 16.5 ms",
		"delay": "p. 3, Timing chart: its output at most 5.0 ms after a measurement"
	}
}`;

export const ADXL335_PART = `{
	"part": 1,
	"name": "ADXL335",
	"maker": "Analog Devices",
	"datasheet": "Analog Devices, ADXL335 Small, Low Power, 3-Axis \\u00b13 g Accelerometer, Rev. B (January 2010)",
	"model": { "is": "sensor", "senses": "acceleration", "curve": [[-3.6, 0.42], [3.6, 2.58]], "supply": 3,
		"outputs": ["XOUT", "YOUT", "ZOUT"], "amps": 0.00035, "ohms": 32000 },
	"from": {
		"senses": "p. 1, General Description: an accelerometer of three axes",
		"curve": "p. 3, Table 1: a zero g bias of 1.5 V and 300 mV a g at 3 V, over its measurement range of 3.6 g either way, typical",
		"supply": "p. 3, Table 1: its figures at VS = 3 V, which follow its supply",
		"amps": "p. 3, Table 1: a supply current of 350 microamperes at 3 V",
		"ohms": "p. 3, Table 1: RFILT of 32 kilohms, within 15%"
	}
}`;

/**
 * The TMP36, an analog sensor of temperature (D210): its output in volts
 * whatever its supply from 2.7 to 5.5 V, read through its curve at the
 * temperature of the body it is on or of the air.
 */
export const TMP36_PART = `{
	"part": 1,
	"name": "TMP36",
	"maker": "Analog Devices",
	"datasheet": "Analog Devices, TMP35/TMP36/TMP37 Low Voltage Temperature Sensors, Rev. H (May 2015)",
	"model": { "is": "sensor", "senses": "temperature", "curve": [[-40, 0.1], [125, 1.75]], "amps": 0.00005 },
	"from": {
		"senses": "p. 1, Features: calibrated directly in degrees Celsius",
		"curve": "p. 3, Table 1: the TMP36's output of 750 mV at 25 degrees C and its scale factor of 10 mV a degree from -40 to +125 degrees C",
		"amps": "p. 3, Table 1: a supply current of 50 microamperes at most, unloaded"
	}
}`;

export const ADXRS620_PART = `{
	"part": 1,
	"name": "ADXRS620",
	"maker": "Analog Devices",
	"datasheet": "Analog Devices, ADXRS620 \\u00b1300\\u00b0/sec Yaw Rate Gyro, Rev. B (September 2010)",
	"model": { "is": "sensor", "senses": "rotation", "curve": [[-300, 0.7], [300, 4.3]], "supply": 5,
		"outputs": ["RATE"], "amps": 0.0035, "ohms": 180000 },
	"from": {
		"senses": "p. 1, General Description: a yaw rate gyroscope",
		"curve": "p. 3, Table 1: a null of 2.5 V and 6 mV a degree a second at 5 V, over its dynamic range of 300 degrees a second either way",
		"supply": "p. 3, Table 1: its figures at 5 V, which follow its ratio pin's supply",
		"amps": "p. 3, Table 1: a supply current of 3.5 mA, typical",
		"ohms": "p. 9, Setting Bandwidth: the resistance of 180 kilohms on its chip, through which its rate comes out"
	}
}`;

/**
 * A regulator whose drop is near one voltage at every current, from its
 * maker's data sheet: Advanced Monolithic Systems' AMS1117, whose pages are
 * not numbered and are counted from the first.
 */
export const AMS1117_PART = `{
	"part": 1,
	"name": "AMS1117-3.3",
	"maker": "Advanced Monolithic Systems",
	"datasheet": "Advanced Monolithic Systems, AMS1117 1A Low Dropout Voltage Regulator",
	"package": "SOT-223",
	"pins": { "GND": 1, "VOUT": 2, "VIN": 3 },
	"model": { "is": "regulator", "volts": 3.3, "dropout": 1.1, "dropoutLeast": 1.1, "amps": 0.8, "quiescent": 0.005, "inputVolts": 15, "junction": 125 },
	"from": {
		"volts": "page 2 of 8, Electrical Characteristics: 3.300 V, typical",
		"dropout": "page 3 of 8, Electrical Characteristics: 1.1 V typical at 0.8 A",
		"dropoutLeast": "page 1 of 8: at most 1.3 V, decreasing at lower load currents; no lower figure, so the run takes 1.1 V at every current",
		"amps": "page 3 of 8, Electrical Characteristics: the dropout is given up to 0.8 A (note 4)",
		"quiescent": "page 3 of 8, Electrical Characteristics: 5 mA typical",
		"inputVolts": "page 2 of 8, Absolute Maximum Ratings: 15 V",
		"junction": "page 2 of 8, Absolute Maximum Ratings: 125 \\u00b0C"
	}
}`;

/** The files a board file of the tests at `board.board.json` names, by their paths: these part files under `parts/`, with `more` beside them. */
export function testPartFiles(more: Readonly<Record<string, string>> = {}): IBaseHalfWorldSharedFiles {
	return {
		path: 'board.board.json',
		texts: new Map<string, string | undefined>(Object.entries({
			'parts/GP2Y0A41SK0F.part.json': GP2Y0A41SK0F_PART,
			'parts/ADXL335.part.json': ADXL335_PART,
			'parts/ADXRS620.part.json': ADXRS620_PART,
			'parts/AMS1117-3.3.part.json': AMS1117_PART,
			...more
		}))
	};
}
