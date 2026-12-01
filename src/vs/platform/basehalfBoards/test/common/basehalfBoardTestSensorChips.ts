/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Two sensor chips as part files of their register maps
 * (docs/specs/board-running.md, "A sensor chip", D207), written on
 * 2026-12-01 from their makers' data sheets, read with the fetch and PDF
 * tools, each figure with its page: an MPU-6050 on the I2C bus and an
 * ADXL345 on the SPI bus. The engine knows neither by its name: a board
 * names one of these files, as an agent's would.
 *
 * The MPU-6050's are from InvenSense's Product Specification PS-MPU-6000A-00
 * revision 3.1 (PS) and its Register Map and Descriptions RM-MPU-6000A-00
 * revision 4.0 (RM). DLPF_CFG 7 is reserved in its table (RM p. 13): it is
 * written as 0, whose rate of 8 kHz the table gives it. The ADXL345's are
 * from Analog Devices' data sheet Rev. G; its noise of 0.75 counts (x and y)
 * and 1.1 counts (z) at 100 readings a second, at 3.9 mg a count over its
 * bandwidth of 50 Hz (p. 3, p. 4 note 3), is a density of 2.93 mg and 4.30 mg
 * over the root of 50 Hz.
 */

export const MPU6050_PART = `{
	"part": 1,
	"name": "MPU-6050",
	"maker": "InvenSense",
	"datasheet": "InvenSense, MPU-6000 and MPU-6050 Product Specification PS-MPU-6000A-00, revision 3.1 (2011-10-24), and Register Map and Descriptions RM-MPU-6000A-00, revision 4.0 (2012-03-09)",
	"package": "QFN-24",
	"model": {
		"is": "i2c",
		"address": { "pin": "AD0", "low": "0x68", "high": "0x69" },
		"hertz": 400000,
		"amps": 0.0038,
		"ready": 0.02,
		"resets": "DEVICE_RESET",
		"registers": {
			"0x19": { "name": "SMPLRT_DIV", "from": "RM pp. 11-12, Register 25" },
			"0x1A": { "name": "CONFIG", "fields": { "EXT_SYNC_SET": [5, 3], "DLPF_CFG": [2, 0] }, "from": "RM p. 13, Register 26" },
			"0x1B": { "name": "GYRO_CONFIG", "fields": { "XG_ST": 7, "YG_ST": 6, "ZG_ST": 5, "FS_SEL": [4, 3] }, "from": "RM p. 14, Register 27" },
			"0x1C": { "name": "ACCEL_CONFIG", "fields": { "XA_ST": 7, "YA_ST": 6, "ZA_ST": 5, "AFS_SEL": [4, 3] }, "from": "RM p. 15, Register 28" },
			"0x6B": { "name": "PWR_MGMT_1", "holds": "0x40", "fields": { "DEVICE_RESET": 7, "SLEEP": 6, "CYCLE": 5, "TEMP_DIS": 3, "CLKSEL": [2, 0] }, "from": "RM p. 8 (its reset value, 0x40) and pp. 41-42, Register 107" },
			"0x75": { "name": "WHO_AM_I", "holds": "0x68", "only": "read", "from": "RM p. 8 (its reset value, 0x68) and p. 46, Register 117" }
		},
		"senses": {
			"acceleration": {
				"axes": { "x": "0x3B", "y": "0x3D", "z": "0x3F" }, "bytes": 2, "order": "big", "signed": true,
				"scale": { "by": "AFS_SEL", "is": [16384, 8192, 4096, 2048] },
				"range": { "by": "AFS_SEL", "is": [2, 4, 8, 16] },
				"rate": { "by": "DLPF_CFG", "is": ["min(1000, 8000 / (1 + SMPLRT_DIV))", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "min(1000, 8000 / (1 + SMPLRT_DIV))"] },
				"bandwidth": { "by": "DLPF_CFG", "is": [260, 184, 94, 44, 21, 10, 5, 260] },
				"delay": { "by": "DLPF_CFG", "is": [0, 0.002, 0.003, 0.0049, 0.0085, 0.0138, 0.019, 0] },
				"noise": 0.0004,
				"on": "1 - SLEEP",
				"from": "PS p. 13: full-scale ranges, sensitivity 16384 to 2048 LSB/g, power spectral density 400 micro-g for a root hertz; RM p. 12: the Sample Rate, the gyroscope output rate over 1 + SMPLRT_DIV, the accelerometer's 1 kHz; RM p. 13: DLPF_CFG's bandwidths and delays; RM p. 15: AFS_SEL; RM p. 30: the outputs, 16-bit two's complement, the high byte first; RM pp. 41-42: SLEEP"
			},
			"temperature": {
				"at": "0x41", "bytes": 2, "order": "big", "signed": true,
				"scale": 340, "zero": 36.53,
				"rate": { "by": "DLPF_CFG", "is": ["8000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "8000 / (1 + SMPLRT_DIV)"] },
				"on": "(1 - SLEEP) * (1 - TEMP_DIS)",
				"from": "RM p. 31: degrees Celsius are TEMP_OUT / 340 + 36.53; PS p. 14: 340 LSB a degree, -521 LSB at 35 degrees; RM p. 12: the Sample Rate; RM p. 42: TEMP_DIS"
			},
			"rotation": {
				"axes": { "x": "0x43", "y": "0x45", "z": "0x47" }, "bytes": 2, "order": "big", "signed": true,
				"scale": { "by": "FS_SEL", "is": [131, 65.5, 32.8, 16.4] },
				"range": { "by": "FS_SEL", "is": [250, 500, 1000, 2000] },
				"rate": { "by": "DLPF_CFG", "is": ["8000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "1000 / (1 + SMPLRT_DIV)", "8000 / (1 + SMPLRT_DIV)"] },
				"bandwidth": { "by": "DLPF_CFG", "is": [256, 188, 98, 42, 20, 10, 5, 256] },
				"delay": { "by": "DLPF_CFG", "is": [0.00098, 0.0019, 0.0028, 0.0048, 0.0083, 0.0134, 0.0186, 0.00098] },
				"noise": 0.005,
				"on": "1 - SLEEP",
				"from": "PS p. 12: full-scale ranges, sensitivity 131 to 16.4 LSB a degree a second, rate noise spectral density 0.005 degrees a second for a root hertz; RM p. 12: the Sample Rate; RM p. 13: DLPF_CFG; RM p. 14: FS_SEL; RM p. 32: the outputs; RM pp. 41-42: SLEEP"
			}
		}
	},
	"from": {
		"address": "PS p. 15, I2C ADDRESS: 1101000 for AD0 = 0 and 1101001 for AD0 = 1; RM p. 46",
		"hertz": "PS p. 15, I2C Operating Frequency: Fast-mode, 400 kHz at most",
		"amps": "PS p. 14, Normal Operating Current: gyroscope and accelerometer, the DMP disabled, 3.8 mA",
		"ready": "PS p. 14, Start-up Time for Register Read/Write: 20 ms typical"
	}
}`;

export const ADXL345_PART = `{
	"part": 1,
	"name": "ADXL345",
	"maker": "Analog Devices",
	"datasheet": "Analog Devices, ADXL345 3-Axis, plus or minus 2 g/4 g/8 g/16 g Digital Accelerometer, Rev. G (May 2022)",
	"package": "LGA-14",
	"model": {
		"is": "spi",
		"modes": [3],
		"read": 7,
		"multiple": 6,
		"hertz": 5000000,
		"amps": 0.00014,
		"registers": {
			"0x00": { "name": "DEVID", "holds": "0xE5", "only": "read", "from": "p. 23, Table 19, and p. 24, Register 0x00" },
			"0x2C": { "name": "BW_RATE", "holds": "0x0A", "fields": { "LOW_POWER": 4, "RATE": [3, 0] }, "from": "p. 23, Table 19 (its reset value), and p. 25, Register 0x2C" },
			"0x2D": { "name": "POWER_CTL", "fields": { "LINK": 5, "AUTO_SLEEP": 4, "MEASURE": 3, "SLEEP": 2, "WAKEUP": [1, 0] }, "from": "p. 23, Table 19, and p. 26, Register 0x2D" },
			"0x30": { "name": "INT_SOURCE", "holds": "0x02", "only": "read", "from": "p. 23, Table 19, and p. 27, Register 0x30" },
			"0x31": { "name": "DATA_FORMAT", "fields": { "SELF_TEST": 7, "SPI": 6, "INT_INVERT": 5, "FULL_RES": 3, "JUSTIFY": 2, "RANGE": [1, 0] }, "from": "p. 23, Table 19, and p. 27, Register 0x31" }
		},
		"senses": {
			"acceleration": {
				"axes": { "x": "0x32", "y": "0x34", "z": "0x36" }, "bytes": 2, "order": "little", "signed": true,
				"bits": { "by": ["FULL_RES", "RANGE"], "is": [10, 10, 10, 10, 10, 11, 12, 13] },
				"scale": { "by": ["FULL_RES", "RANGE"], "is": [256, 128, 64, 32, 256, 256, 256, 256] },
				"range": { "by": "RANGE", "is": [2, 4, 8, 16] },
				"left": "JUSTIFY",
				"rate": { "by": "RATE", "is": [0.1, 0.2, 0.39, 0.78, 1.56, 3.13, 6.25, 12.5, 25, 50, 100, 200, 400, 800, 1600, 3200] },
				"bandwidth": { "by": "RATE", "is": [0.05, 0.1, 0.2, 0.39, 0.78, 1.56, 3.13, 6.25, 12.5, 25, 50, 100, 200, 400, 800, 1600] },
				"noise": { "x": 0.000414, "y": 0.000414, "z": 0.000608 },
				"on": "MEASURE",
				"from": "p. 3, Table 1: output resolution, 10 bits at every range or 10 to 13 at full resolution, sensitivity 256 to 32 LSB/g, noise 0.75 LSB rms (x, y) and 1.1 (z) at ODR 100 Hz; p. 4, note 3: the bandwidth is half the output data rate; p. 13, Table 7: the rate codes; pp. 26-27: Measure, FULL_RES, Justify, Range, and the outputs, two's complement, DATAx0 the low byte"
			}
		}
	},
	"from": {
		"modes": "p. 14, SPI: the timing follows clock polarity CPOL = 1 and clock phase CPHA = 1",
		"read": "p. 14 and Figures 37 and 38: the R/W bit, 1 to read, is the first of the first byte",
		"multiple": "p. 14: the multiple-byte bit, MB, after the R/W bit in the first byte",
		"hertz": "p. 14: the maximum SPI clock speed is 5 MHz",
		"amps": "p. 4, Table 1: Supply Current at ODR of 100 Hz or more, 140 microamperes"
	}
}`;
