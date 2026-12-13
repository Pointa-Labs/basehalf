/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The flash on an RP2040's QSPI pins, as its SSI reaches it by commands (docs/specs/board-running.md, "Its flash", D208):
// a serial flash in its standard mode, which takes a command byte after its chip select falls, then the command's
// address and data, and ends the command when its select rises. Its memory is what the chip reads in place too. A flash
// that is not there, or has no power, answers all ones and keeps nothing.

/** The commands it takes, a serial flash's in its standard mode (as the W25Q family's data sheets number them). */
const READ = 0x03;
const FAST_READ = 0x0b;
const READ_STATUS_1 = 0x05;
const READ_STATUS_2 = 0x35;
const WRITE_ENABLE = 0x06;
const WRITE_DISABLE = 0x04;
const PAGE_PROGRAM = 0x02;
const SECTOR_ERASE = 0x20;
const BLOCK_ERASE_32 = 0x52;
const BLOCK_ERASE_64 = 0xd8;
const CHIP_ERASE = 0xc7;
const CHIP_ERASE_OTHER = 0x60;
const JEDEC_ID = 0x9f;
const UNIQUE_ID = 0x4b;

/** The identity it gives: a W25Q16JV's, its maker 0xEF, its type 0x40, its size 0x15 (2 MB). */
const IDENTITY = [0xef, 0x40, 0x15];
/** The status register's bit that says writing is allowed. */
const WEL = 0x02;
/** A page, which a program wraps within. */
const PAGE = 256;

export class QSPIFlash {
  private command = -1;
  private count = 0;
  private address = 0;
  private writeEnabled = false;
  /** Whether it answers: a flash on the chip's pins with power. */
  present: boolean;
  /** Told when an erase or a program changed its memory, from offset `from` up to `to` (D257). */
  onChange?: (from: number, to: number) => void;

  /** The memory it holds, a power of two in bytes, or none for a flash that is not there. */
  constructor(readonly memory: Uint8Array) {
    this.present = memory.length > 0;
  }

  /** Its chip select rises: a command ends, and an erase or a program that was given takes place. */
  deselect() {
    if (this.command < 0) {
      return;
    }
    const { command } = this;
    if (this.present && this.writeEnabled && this.count >= 3) {
      const size =
        command === SECTOR_ERASE
          ? 4096
          : command === BLOCK_ERASE_32
            ? 32768
            : command === BLOCK_ERASE_64
              ? 65536
              : 0;
      if (size) {
        const at = this.address & ~(size - 1) & (this.memory.length - 1);
        this.memory.fill(0xff, at, at + size);
        this.onChange?.(at, Math.min(at + size, this.memory.length));
      }
    }
    if (this.present && this.writeEnabled && (command === CHIP_ERASE || command === CHIP_ERASE_OTHER)) {
      this.memory.fill(0xff);
      this.onChange?.(0, this.memory.length);
    }
    if (command === PAGE_PROGRAM || command === SECTOR_ERASE || command === BLOCK_ERASE_32 || command === BLOCK_ERASE_64 || command === CHIP_ERASE || command === CHIP_ERASE_OTHER) {
      this.writeEnabled = false;
    }
    this.command = -1;
    this.count = 0;
  }

  /** A byte goes out to it while its select is low, and the byte it gives comes back. */
  exchange(out: number): number {
    if (!this.present) {
      return 0xff;
    }
    if (this.command < 0) {
      this.command = out;
      this.count = 0;
      this.address = 0;
      if (out === WRITE_ENABLE) {
        this.writeEnabled = true;
      } else if (out === WRITE_DISABLE) {
        this.writeEnabled = false;
      }
      return 0xff;
    }
    const n = ++this.count;
    const mask = this.memory.length - 1;
    switch (this.command) {
      case READ:
        if (n <= 3) {
          this.address = ((this.address << 8) | out) & 0xffffff;
          return 0xff;
        }
        return this.memory[this.address++ & mask];
      case FAST_READ:
        if (n <= 3) {
          this.address = ((this.address << 8) | out) & 0xffffff;
          return 0xff;
        }
        // One byte that it waits for, then its data.
        return n === 4 ? 0xff : this.memory[this.address++ & mask];
      case READ_STATUS_1:
        return this.writeEnabled ? WEL : 0;
      case READ_STATUS_2:
        return 0;
      case JEDEC_ID:
        return IDENTITY[(n - 1) % IDENTITY.length];
      case UNIQUE_ID:
        // Four bytes it waits for, then eight of its number.
        return n <= 4 ? 0xff : (0x10 + n) & 0xff;
      case PAGE_PROGRAM:
        if (n <= 3) {
          this.address = ((this.address << 8) | out) & 0xffffff;
          return 0xff;
        }
        if (this.writeEnabled) {
          const at = (this.address & ~(PAGE - 1)) | ((this.address + n - 4) & (PAGE - 1));
          // Programming clears bits; only an erase sets them.
          this.memory[at & mask] &= out;
          this.onChange?.(at & mask, (at & mask) + 1);
        }
        return 0xff;
      case SECTOR_ERASE:
      case BLOCK_ERASE_32:
      case BLOCK_ERASE_64:
        if (n <= 3) {
          this.address = ((this.address << 8) | out) & 0xffffff;
        }
        return 0xff;
      default:
        return 0xff;
    }
  }
}
