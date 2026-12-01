/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Five parts of registers as part files (docs/specs/board-running.md, "A part
 * of registers", "A sensor chip", and "A part that keeps time", D213),
 * written on 2026-12-01 from their makers' data sheets, read with the fetch
 * and PDF tools, each figure with its page: three temperature sensors whose
 * registers are as wide as their data sheets print them, an MCP9808, an
 * LM75A, and a TMP102; and two real-time clocks of two layouts of registers,
 * a DS3231 and a PCF8563. The engine knows none of them by its name: a board
 * names one of these files, as an agent's would.
 *
 * - MCP9808: Microchip DS25095A (2011). Its temperature register's three
 *   highest bits are its comparisons with its limits, which the run does not
 *   run: they read its sign (its data sheet has a firmware mask them, p. 25).
 *   Its resolution's tCONV of 30, 65, 130, and 250 ms (p. 31) are its rates
 *   of 33.3, 15.4, 7.69, and 4 readings a second.
 * - LM75A: NXP LM75A Rev. 04 (10 July 2007).
 * - TMP102: TI SBOS397I (August 2007, revised June 2024).
 * - DS3231: Maxim Integrated 19-5170 Rev 10 (3/15). Its currents of 87 µA from
 *   VCC and 0.8 µA from VBAT are read from its curves TOC1 and TOC2 at 3.3 V
 *   and 3.0 V (p. 7). Its data sheet says its 1 Hz "transitions high 500ms
 *   after the seconds data transfer" (p. 12) and not on which edge its seconds
 *   change; the DS1307's of the same maker says its registers update on the
 *   falling edge (Rev 3/15, p. 9), which the run takes.
 * - PCF8563: NXP PCF8563 Rev. 11.1 (19 January 2026). Its registers that its
 *   data sheet leaves undefined at power-up are taken as 0. Its crystal is a
 *   part beside it, whose figures its board gives.
 */

export const MCP9808_PART = `{
	"part": 1,
	"name": "MCP9808",
	"maker": "Microchip Technology",
	"datasheet": "Microchip Technology, MCP9808 Maximum Accuracy Digital Temperature Sensor, DS25095A (2011)",
	"package": "MSOP-8",
	"model": {
		"is": "i2c",
		"address": { "pins": ["A2", "A1", "A0"], "low": "0x18" },
		"hertz": 400000,
		"amps": 0.0002,
		"pointer": "stays",
		"registers": {
			"0x00": { "name": "RFU", "bytes": 2, "holds": "0x001F", "only": "read", "from": "p. 16, Register 5-1 (0000, reserved, read only) and p. 17, Table 5-1 (0x00: 0x00, 0x1F)" },
			"0x01": { "name": "CONFIG", "bytes": 2, "fields": { "THYST": [10, 9], "SHDN": 8, "CRIT_LOCK": 7, "WIN_LOCK": 6, "INT_CLEAR": 5, "ALERT_STAT": { "bits": 4, "only": "read" }, "ALERT_CNT": 3, "ALERT_SEL": 2, "ALERT_POL": 1, "ALERT_MOD": 0 }, "from": "pp. 18-19, Register 5-2; p. 33, Table 5-3 (0x0000)" },
			"0x02": { "name": "TUPPER", "bytes": 2, "from": "p. 22, Register 5-3; p. 33, Table 5-3 (0x0000)" },
			"0x03": { "name": "TLOWER", "bytes": 2, "from": "p. 22, Register 5-3; p. 33, Table 5-3 (0x0000)" },
			"0x04": { "name": "TCRIT", "bytes": 2, "from": "p. 22, Register 5-3; p. 33, Table 5-3 (0x0000)" },
			"0x05": { "name": "TA", "bytes": 2, "only": "read", "from": "p. 24, Register 5-4" },
			"0x06": { "name": "MANUFACTURER_ID", "bytes": 2, "holds": "0x0054", "only": "read", "from": "p. 27, Register 5-5: the manufacturer's identity 0x0054" },
			"0x07": { "name": "DEVICE_ID", "bytes": 2, "holds": "0x0400", "only": "read", "from": "p. 28, Register 5-6: the device's identity 0x04 and its revision 0x00" },
			"0x08": { "name": "RESOLUTION", "holds": "0x03", "fields": { "RES": [1, 0] }, "from": "p. 29, Register 5-7: one byte, 0x03 (+0.0625 degrees) from its reset" }
		},
		"senses": {
			"temperature": {
				"at": "0x05", "bytes": 2, "signed": true,
				"bits": { "by": "RES", "is": [10, 11, 12, 13] },
				"shift": { "by": "RES", "is": [3, 2, 1, 0] },
				"scale": { "by": "RES", "is": [2, 4, 8, 16] },
				"rate": { "by": "RES", "is": [33.333, 15.385, 7.6923, 4] },
				"on": "1 - SHDN",
				"from": "p. 24, Register 5-4: 13 bits in two's complement, the sign at bit 12, 0.0625 degrees a count, bits 2 to 0 clear at a coarser resolution; p. 29, Register 5-7 and p. 31, Table 5-2: 0.5, 0.25, 0.125, 0.0625 degrees, tCONV 30, 65, 130, 250 ms; p. 30, 5.2.1: shutdown stops its conversions"
			}
		},
		"notRun": ["ALERT_CNT", "CRIT_LOCK", "WIN_LOCK"]
	},
	"from": {
		"address": "p. 11, Table 3-2: 0011 A2 A1 A0",
		"hertz": "p. 5, Serial Port Clock Frequency, 400 kHz at most",
		"amps": "p. 3, Operating Current, 200 uA typical",
		"pointer": "p. 13, 4.1.1: it does not support sequential register read or write, and retains the previously selected register"
	}
}`;

export const LM75A_PART = `{
	"part": 1,
	"name": "LM75A",
	"maker": "NXP Semiconductors",
	"datasheet": "NXP Semiconductors, LM75A Digital temperature sensor and thermal watchdog, Rev. 04 (10 July 2007)",
	"package": "SO8",
	"model": {
		"is": "i2c",
		"address": { "pins": ["A2", "A1", "A0"], "low": "0x48" },
		"hertz": 400000,
		"amps": 0.0001,
		"pointer": "stays",
		"registers": {
			"0x00": { "name": "TEMP", "bytes": 2, "only": "read", "from": "p. 6, Table 5: read only, two bytes; p. 7, Table 9" },
			"0x01": { "name": "CONF", "fields": { "OS_F_QUE": [4, 3], "OS_POL": 2, "OS_COMP_INT": 1, "SHUTDOWN": 0 }, "from": "p. 6, Table 5: a single byte, 00h; p. 7, Table 8" },
			"0x02": { "name": "THYST", "bytes": 2, "holds": "0x4B00", "from": "p. 6, Table 5: 4B00h (75 degrees); p. 9, Table 12" },
			"0x03": { "name": "TOS", "bytes": 2, "holds": "0x5000", "from": "p. 6, Table 5: 5000h (80 degrees); p. 9, Table 11" }
		},
		"senses": {
			"temperature": {
				"at": "0x00", "bytes": 2, "signed": true, "bits": 11, "left": 1, "scale": 8, "rate": 10,
				"on": "1 - SHUTDOWN",
				"from": "p. 7, Table 9 and p. 8, Table 10: 11 bits in two's complement at the highest bits of its two bytes, 0.125 degrees a count; p. 4, 7.1: a conversion every 100 ms, none in shutdown; p. 5: its first in about 100 ms"
			}
		},
		"notRun": ["OS_F_QUE", "OS_POL", "OS_COMP_INT"]
	},
	"from": {
		"address": "p. 6, Table 4: 1001 A2 A1 A0",
		"hertz": "p. 16, Table 18: an SCL clock period of 2.5 us at least",
		"amps": "p. 15, Table 17: 100 uA typical in normal mode with the bus inactive",
		"pointer": "pp. 6-7, 7.4.1: the pointer is latched, and a register recently read is read again without its pointer byte; a read of more bytes than the register has is not described, and the run gives the register again"
	}
}`;

export const TMP102_PART = `{
	"part": 1,
	"name": "TMP102",
	"maker": "Texas Instruments",
	"datasheet": "Texas Instruments, TMP102 Low-Power Digital Temperature Sensor, SBOS397I (August 2007, revised June 2024)",
	"package": "SOT563",
	"model": {
		"is": "i2c",
		"address": { "pin": "ADD0", "low": "0x48", "high": "0x49" },
		"hertz": 400000,
		"amps": 0.0000048,
		"pointer": "stays",
		"registers": {
			"0x00": { "name": "TEMP", "bytes": 2, "only": "read", "from": "p. 16, Table 6-7 and 6.5.2: read only, two bytes, the most significant first" },
			"0x01": { "name": "CONFIG", "bytes": 2, "holds": "0x60A0", "fields": { "OS": 15, "R": { "bits": [14, 13], "only": "read" }, "F": [12, 11], "POL": 10, "TM": 9, "SD": 8, "CR": [7, 6], "AL": { "bits": 5, "only": "read" }, "EM": 4 }, "from": "p. 17, Tables 6-10 and 6-11: 0x60A0 from its reset; p. 18, 6.5.3.5: R1 and R0 read only; p. 19, 6.5.3.8: AL read only" },
			"0x02": { "name": "TLOW", "bytes": 2, "holds": "0x4B00", "from": "p. 19, 6.5.4: 75 degrees from its reset" },
			"0x03": { "name": "THIGH", "bytes": 2, "holds": "0x5000", "from": "p. 19, 6.5.4: 80 degrees from its reset" }
		},
		"senses": {
			"temperature": {
				"at": "0x00", "bytes": 2, "signed": true,
				"bits": { "by": "EM", "is": [12, 13] }, "left": 1, "scale": 16,
				"rate": { "by": "CR", "is": [0.25, 1, 4, 8] },
				"first": 0.01,
				"on": "1 - SD",
				"from": "pp. 8-9, 6.3.1 and Table 6-2: 12 bits in two's complement at the highest bits, 13 in its extended mode, 0.0625 degrees a count; p. 15, Table 6-5: 0.25, 1, 4, 8 conversions a second; p. 15: its first result after 10 ms; p. 17, 6.5.3.1: shutdown"
			}
		},
		"notRun": ["OS", "F", "POL", "TM"]
	},
	"from": {
		"address": "p. 11, Table 6-4: 1001000 with ADD0 on the ground and 1001001 on V+; on SDA and SCL it takes 0x4A and 0x4B, which no address of the run's forms gives",
		"hertz": "p. 6, 5.6: 0.4 MHz in its fast mode",
		"amps": "p. 5, 5.5: 4.8 uA typical at its 4 conversions a second, the bus inactive",
		"pointer": "p. 11, 6.3.5: it remembers the pointer until the next write changes it; p. 12, 6.3.11: the bytes between a start and a stop are not limited"
	}
}`;

export const DS3231_PART = `{
	"part": 1,
	"name": "DS3231",
	"maker": "Maxim Integrated",
	"datasheet": "Maxim Integrated, DS3231 Extremely Accurate I2C-Integrated RTC/TCXO/Crystal, 19-5170 Rev 10 (3/15)",
	"model": {
		"is": "i2c",
		"address": "0x68",
		"hertz": 400000,
		"amps": 0.000087,
		"pointer": "wraps",
		"registers": {
			"0x00": { "name": "SECONDS", "from": "p. 11, Figure 1; p. 10: 00:00:00 at its first power" },
			"0x01": { "name": "MINUTES", "from": "p. 11, Figure 1" },
			"0x02": { "name": "HOURS", "fields": { "H12": 6, "HOUR": [5, 0] }, "from": "p. 11, Figure 1; p. 12: bit 6 selects 12 hours, bit 5 is PM there" },
			"0x03": { "name": "DAY", "holds": 1, "from": "p. 11, Figure 1, 1 to 7; p. 10: 01 at its first power" },
			"0x04": { "name": "DATE", "holds": 1, "from": "p. 11, Figure 1, 01 to 31; p. 10: 01 at its first power" },
			"0x05": { "name": "MONTH", "holds": 1, "fields": { "CENTURY": 7, "MON": [4, 0] }, "from": "p. 11, Figure 1; p. 12: the century bit turns when the years pass from 99 to 00; p. 10: 01 at its first power" },
			"0x06": { "name": "YEAR", "from": "p. 11, Figure 1, 00 to 99" },
			"0x07": { "name": "A1_SECONDS", "fields": { "A1M1": 7, "A1SEC": [6, 0] }, "from": "p. 11, Figure 1" },
			"0x08": { "name": "A1_MINUTES", "fields": { "A1M2": 7, "A1MIN": [6, 0] }, "from": "p. 11, Figure 1" },
			"0x09": { "name": "A1_HOURS", "fields": { "A1M3": 7, "A1H12": 6, "A1HOUR": [5, 0] }, "from": "p. 11, Figure 1" },
			"0x0A": { "name": "A1_DAY", "fields": { "A1M4": 7, "A1DYDT": 6, "A1DAY": [5, 0] }, "from": "p. 11, Figure 1; p. 12: DY/DT" },
			"0x0B": { "name": "A2_MINUTES", "fields": { "A2M2": 7, "A2MIN": [6, 0] }, "from": "p. 11, Figure 1" },
			"0x0C": { "name": "A2_HOURS", "fields": { "A2M3": 7, "A2H12": 6, "A2HOUR": [5, 0] }, "from": "p. 11, Figure 1" },
			"0x0D": { "name": "A2_DAY", "fields": { "A2M4": 7, "A2DYDT": 6, "A2DAY": [5, 0] }, "from": "p. 11, Figure 1" },
			"0x0E": { "name": "CONTROL", "holds": "0x1C", "fields": { "EOSC": 7, "BBSQW": 6, "CONV": 5, "RS": [4, 3], "INTCN": 2, "A2IE": 1, "A1IE": 0 }, "from": "p. 13, Control Register (0Eh), its POR 0x1C" },
			"0x0F": { "name": "STATUS", "holds": "0x88", "fields": { "OSF": 7, "EN32KHZ": 3, "BSY": { "bits": 2, "only": "read" }, "A2F": { "bits": 1, "only": "clear" }, "A1F": { "bits": 0, "only": "clear" } }, "from": "p. 14, Status Register (0Fh): OSF and EN32kHz 1 at its POR; A1F and A2F can only be written to logic 0" },
			"0x10": { "name": "AGING", "from": "p. 14, Aging Offset (10h), 0 at its POR" },
			"0x11": { "name": "TEMP_MSB", "from": "p. 15, Temperature Register (11h)" },
			"0x12": { "name": "TEMP_LSB", "from": "p. 15, Temperature Register (12h)" }
		},
		"senses": {
			"temperature": {
				"at": "0x11", "bytes": 2, "order": "big", "signed": true, "bits": 10, "left": 1, "scale": 4,
				"rate": 0.015625, "first": 2,
				"from": "p. 15: 10 bits in two's complement at 0.25 degrees, the upper 8 at 11h and the lower 2 at the top of 12h, 0 degrees at its reset; p. 10: a measurement about 2 seconds after VCC is applied, and every 64 seconds"
			}
		},
		"counts": {
			"second": "SECONDS", "minute": "MINUTES", "hour": "HOUR", "twelve": "H12", "weekday": "DAY", "weekdays": [1, 7],
			"date": "DATE", "month": "MON", "century": "CENTURY", "year": "YEAR",
			"first": 1, "restarts": "SECONDS", "oscillator": "1 - EOSC * battery", "stopped": "OSF",
			"from": "p. 11, Figure 1; p. 12: BCD, 12 or 24 hours, the day of the week increments at midnight, the century bit, the countdown chain reset whenever the seconds register is written, the 1 Hz high 500 ms after; p. 13: EOSC stops the oscillator when it switches to VBAT; p. 14: OSF set whenever the oscillator stops, until written 0"
		},
		"crystal": {
			"hertz": 32768, "ppm": [[2, 0, 40], [3.5, -40, 85]],
			"from": "p. 1: accuracy 2 ppm from 0 to 40 degrees, 3.5 ppm from -40 to 85 degrees; p. 3: its output frequency 32.768 kHz"
		},
		"battery": {
			"pin": "VBAT", "amps": 0.0000008, "answers": true,
			"from": "p. 7, TOC2: 0.8 uA at VBAT 3.0 V with EN32kHz 1, read from its curve (p. 3 gives 0.84 uA typical at 3.63 V); p. 11: the I2C interface is accessible whenever either VCC or VBAT is at a valid level"
		},
		"outputs": {
			"INT": {
				"wave": { "by": "RS", "is": [1, 1024, 4096, 8192] }, "on": "(1 - INTCN) * (1 - battery * (1 - BBSQW))",
				"low": "INTCN * (A1F * A1IE + A2F * A2IE) * (1 - battery * (1 - BBSQW))", "steps": "fall",
				"from": "p. 9, INT/SQW: open drain, a square wave by RS2 and RS1 while INTCN is 0, an alarm's interrupt while it is 1; p. 13: RS, INTCN, A1IE, A2IE, and BBSQW, which on VBAT lets it go where it is 0"
			},
			"32kHz": {
				"wave": 32768, "on": "EN32KHZ",
				"from": "p. 9, 32kHz: open drain, on either supply; p. 14: EN32kHz"
			}
		},
		"alarms": {
			"A1F": {
				"second": { "is": "A1SEC", "when": "1 - A1M1" }, "minute": { "is": "A1MIN", "when": "1 - A1M2" }, "hour": { "is": "A1HOUR", "when": "1 - A1M3" },
				"date": { "is": "A1DAY", "when": "(1 - A1M4) * (1 - A1DYDT)" }, "weekday": { "is": "A1DAY", "when": "(1 - A1M4) * A1DYDT" },
				"from": "p. 12, Alarms and Table 2: a match of the registers, each masked by its bit 7, the date or the day by DY/DT, tested on the once-per-second update"
			},
			"A2F": {
				"second": { "is": 0 }, "minute": { "is": "A2MIN", "when": "1 - A2M2" }, "hour": { "is": "A2HOUR", "when": "1 - A2M3" },
				"date": { "is": "A2DAY", "when": "(1 - A2M4) * (1 - A2DYDT)" }, "weekday": { "is": "A2DAY", "when": "(1 - A2M4) * A2DYDT" },
				"from": "p. 12, Table 2: alarm 2 at 00 seconds of a minute"
			}
		},
		"notRun": ["CONV", "AGING"]
	},
	"from": {
		"address": "pp. 16-17: 1101000",
		"hertz": "p. 4: SCL 400 kHz in its fast mode",
		"amps": "p. 7, TOC1: about 87 uA standby at 3.3 V, read from its curve (p. 2 gives 110 uA at most at 3.63 V)",
		"pointer": "p. 11, Address Map: at 12h it wraps around to 00h"
	}
}`;

export const PCF8563_PART = `{
	"part": 1,
	"name": "PCF8563",
	"maker": "NXP Semiconductors",
	"datasheet": "NXP Semiconductors, PCF8563 Real-Time Clock/Calendar, Rev. 11.1 (19 January 2026)",
	"package": "SO8",
	"model": {
		"is": "i2c",
		"address": "0x51",
		"hertz": 400000,
		"amps": 0.00000055,
		"pointer": "wraps",
		"registers": {
			"0x00": { "name": "CONTROL_STATUS_1", "holds": "0x08", "fields": { "TEST1": 7, "STOP": 5, "TESTC": 3 }, "from": "p. 11, Table 5; p. 23, Table 27: 0x08" },
			"0x01": { "name": "CONTROL_STATUS_2", "fields": { "TI_TP": 4, "AF": { "bits": 3, "only": "clear" }, "TF": { "bits": 2, "only": "clear" }, "AIE": 1, "TIE": 0 }, "from": "pp. 11-12, Table 6: a write of 1 leaves AF and TF; p. 24, Table 27: 0x00" },
			"0x02": { "name": "VL_SECONDS", "holds": "0x80", "fields": { "VL": 7, "SECONDS": [6, 0] }, "from": "p. 13, Table 8: VL 1 at its start; p. 24, Table 27" },
			"0x03": { "fields": { "MINUTES": [6, 0] }, "from": "p. 14, Table 10" },
			"0x04": { "fields": { "HOURS": [5, 0] }, "from": "p. 14, Table 11" },
			"0x05": { "fields": { "DAYS": [5, 0] }, "from": "p. 14, Table 12" },
			"0x06": { "fields": { "WEEKDAYS": [2, 0] }, "from": "p. 15, Tables 13 and 14: 0 to 6, Sunday 0" },
			"0x07": { "fields": { "C": 7, "MONTHS": [4, 0] }, "from": "p. 15, Table 15: the century bit turns when the years overflow from 99 to 00" },
			"0x08": { "fields": { "YEARS": [7, 0] }, "from": "p. 16, Table 17" },
			"0x09": { "holds": "0x80", "fields": { "AE_M": 7, "MINUTE_ALARM": [6, 0] }, "from": "p. 17, Table 18: AE_M 1, disabled, by default" },
			"0x0A": { "holds": "0x80", "fields": { "AE_H": 7, "HOUR_ALARM": [5, 0] }, "from": "p. 18, Table 19" },
			"0x0B": { "holds": "0x80", "fields": { "AE_D": 7, "DAY_ALARM": [5, 0] }, "from": "p. 18, Table 20" },
			"0x0C": { "holds": "0x80", "fields": { "AE_W": 7, "WEEKDAY_ALARM": [2, 0] }, "from": "p. 18, Table 21" },
			"0x0D": { "name": "CLKOUT_CONTROL", "holds": "0x80", "fields": { "FE": 7, "FD": [1, 0] }, "from": "p. 19, Table 22: FE 1 and FD 00, 32.768 kHz, by default" },
			"0x0E": { "name": "TIMER_CONTROL", "holds": "0x03", "fields": { "TE": 7, "TD": [1, 0] }, "from": "p. 20, Table 23; p. 24, Table 27" },
			"0x0F": { "name": "TIMER", "from": "p. 20, Table 24" }
		},
		"counts": {
			"second": "SECONDS", "minute": "MINUTES", "hour": "HOURS", "weekday": "WEEKDAYS", "weekdays": [0, 6],
			"date": "DAYS", "month": "MONTHS", "century": "C", "year": "YEARS",
			"first": 0.507813, "hold": "STOP", "stopped": "VL",
			"from": "pp. 13-16, 8.4: BCD, 24 hours, the weekday after the date, the century bit, leap years when the year is divisible by 4 (p. 14, Table 12); p. 14, 8.4.1.1: VL set where the oscillator stops; pp. 21-23, 8.10 and Table 26: STOP holds its prescaler, and its first increment is 0.507813 to 0.507935 s after STOP is released"
		},
		"outputs": {
			"CLKOUT": {
				"wave": { "by": "FD", "is": [32768, 1024, 32, 1] }, "on": "FE * (1 - STOP * min(1, FD))", "steps": "rise",
				"from": "p. 10, 8.1 and p. 19, Table 22: open drain, 32.768 kHz to 1 Hz by FD while FE is 1; p. 22, 8.10: STOP stops 1.024 kHz, 32 Hz, and 1 Hz and not 32.768 kHz; p. 23, Table 26: the 0 to 1 transition of F14 increments the time"
			},
			"INT": {
				"low": "AF * AIE + TF * TIE",
				"from": "p. 8, Table 3: open drain, active LOW; p. 12, Figure 5: INT by AF and AIE, and by TF and TIE"
			}
		},
		"alarms": {
			"AF": {
				"sets": "start",
				"minute": { "is": "MINUTE_ALARM", "when": "1 - AE_M" }, "hour": { "is": "HOUR_ALARM", "when": "1 - AE_H" },
				"date": { "is": "DAY_ALARM", "when": "1 - AE_D" }, "weekday": { "is": "WEEKDAY_ALARM", "when": "1 - AE_W" },
				"from": "pp. 18-19, 8.6.5 and Figure 9: each register compared while its AE bit is 0, AF set when all enabled comparisons match for the first time, only on an increment to a matched case"
			}
		},
		"notRun": ["TE", "TEST1"]
	},
	"from": {
		"address": "p. 3: read A3h and write A2h; p. 27, Figure 17",
		"hertz": "p. 2: 400 kbit/s at most",
		"amps": "p. 31, Table 29: 550 nA typical at VDD 3.0 V with CLKOUT on at 32 kHz, as from its reset, and 250 nA with it off",
		"pointer": "p. 2: the register address is incremented after each byte; p. 27, 9.5.2: a 4-bit value, so after 0Fh comes 00h"
	}
}`;
