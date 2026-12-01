/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The RP2040's core regulator and chip reset, VREG_AND_CHIP_RESET (docs/specs/board-running.md, "The RP2040", D208), by R
// section 2.10.6 and Tables 189 to 192: the regulator's control and status, the brown-out detector's control, and the
// chip's reset, which says that the chip came up at its power-on. rp2040js left this block unimplemented, so that its
// CHIP_RESET read all ones and the boot ROM took the chip for one a debugger had restarted, and waited.
import { RP2040 } from '../rp2040/rp2040.js';
import { BasePeripheral, Peripheral } from './peripheral.js';

const VREG = 0x00;
const BOD = 0x04;
const CHIP_RESET = 0x08;

/** VREG: ROK (bit 12, read only), VSEL (bits 7:4, 0xb for 1.10 V at reset), HIZ (bit 1), and EN (bit 0, 1 at reset). */
const VREG_ROK = 1 << 12;
const VREG_WRITABLE = 0xf3;
const VREG_RESET = 0xb1;
/** BOD: VSEL (bits 7:4, 0x9 for 0.86 V at reset) and EN (bit 0, 1 at reset). */
const BOD_WRITABLE = 0xf1;
const BOD_RESET = 0x91;
/**
 * CHIP_RESET (R Table 192): PSM_RESTART_FLAG (bit 24, written by the debugger), HAD_RUN (bit 16), which a reset by the RUN
 * pin sets, and HAD_POR (bit 8), which a power-on sets. A reset by the watchdog is no reset of the chip's level, and
 * leaves the register as it was (D212).
 */
const PSM_RESTART_FLAG = 1 << 24;
export const HAD_RUN = 1 << 16;
export const HAD_POR = 1 << 8;

/** The output voltage of each VSEL, from 0.80 V at 0 to 5 up to 1.30 V at 15, in steps of 50 mV (R Table 190). */
export function regulatorVolts(vsel: number) {
  return vsel <= 5 ? 0.8 : 0.8 + (vsel - 5) * 0.05;
}

export class RPVREG extends BasePeripheral implements Peripheral {
  private vreg = VREG_RESET;
  private bod = BOD_RESET;
  /** What the last reset of the chip's level was: a power-on unless the chip's runner says another (D212). */
  chipReset = HAD_POR;

  constructor(rp2040: RP2040, name: string) {
    super(rp2040, name);
  }

  /** The voltage the firmware has selected for the regulator's output. */
  get selectedVolts() {
    return regulatorVolts((this.vreg >>> 4) & 0xf);
  }

  override readUint32(offset: number) {
    switch (offset) {
      case VREG:
        // The regulator is in regulation while it is enabled and not at high impedance.
        return this.vreg | ((this.vreg & 0x3) === 0x1 ? VREG_ROK : 0);
      case BOD:
        return this.bod;
      case CHIP_RESET:
        return this.chipReset;
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    switch (offset) {
      case VREG:
        this.vreg = value & VREG_WRITABLE;
        return;
      case BOD:
        this.bod = value & BOD_WRITABLE;
        return;
      case CHIP_RESET:
        this.chipReset = (this.chipReset & ~PSM_RESTART_FLAG) | (value & PSM_RESTART_FLAG);
        return;
    }
    super.writeUint32(offset, value);
  }
}
