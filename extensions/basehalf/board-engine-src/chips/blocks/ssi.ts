// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/ssi.ts: the SSI exchanges its frames
// with the flash on the chip's QSPI pins (qspi-flash.ts) in its standard SPI modes, through FIFOs whose levels and
// status say what is in them, with the chip select that its slave enable gives or that the QSPI bank forces (io.ts):
// where rp2040js's gave back nothing, so that the boot ROM found no program in the flash and its own runners started the
// chip at the flash, skipping the boot ROM. The flash is read in place by the chip itself (rp2040.ts).
// Also changed by BaseHalf: its imports, for its place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks.
import { RP2040 } from '../rp2040/rp2040.js';
import { BasePeripheral, Peripheral } from './peripheral.js';
import { QSPIFlash } from './qspi-flash.js';

/* See RP2040 datasheet sect 4.10.13 */
const SSI_CTRLR0 = 0x00000000;
const SSI_CTRLR1 = 0x00000004;
const SSI_SSIENR = 0x00000008;
const SSI_SER = 0x00000010;
const SSI_BAUDR = 0x00000014;
const SSI_TXFTLR = 0x00000018;
const SSI_RXFTLR = 0x0000001c;
const SSI_TXFLR = 0x00000020;
const SSI_RXFLR = 0x00000024;
const SSI_SR = 0x00000028;
const SSI_SR_TFNF_BITS = 0x00000002;
const SSI_SR_TFE_BITS = 0x00000004;
const SSI_SR_RFNE_BITS = 0x00000008;
const SSI_SR_RFF_BITS = 0x00000010;
const SSI_IMR = 0x0000002c;
const SSI_ISR = 0x00000030;
const SSI_RISR = 0x00000034;
const SSI_ICR = 0x00000048;
const SSI_DMACR = 0x0000004c;
const SSI_DMATDLR = 0x00000050;
const SSI_DMARDLR = 0x00000054;
/** Identification register */
const SSI_IDR = 0x00000058;
const SSI_VERSION_ID = 0x0000005c;
const SSI_DR0 = 0x00000060;
/** The last alias of the data register, DR35. */
const SSI_DR35 = 0x000000ec;
const SSI_RX_SAMPLE_DLY = 0x000000f0;
const SSI_SPI_CTRL_R0 = 0x000000f4;
const SSI_TXD_DRIVE_EDGE = 0x000000f8;

/** The depth of each FIFO (R section 4.10.5). */
const FIFO_DEPTH = 16;

/** The transfer modes of CTRLR0's TMOD: to send and receive, to send, to receive, and to read as an EEPROM. */
const TMOD_TX_AND_RX = 0;
const TMOD_TX_ONLY = 1;
const TMOD_EEPROM_READ = 3;

/** The overrides of a pin's output in its bank of IO: to drive it low, or high. */
const OUTOVER_LOW = 2;
const OUTOVER_HIGH = 3;

export class RPSSI extends BasePeripheral implements Peripheral {
  private ctrlr0 = 0x00070000;
  private ctrlr1 = 0;
  private ssienr = 0;
  private ser = 0;
  private baudr = 0;
  private txftlr = 0;
  private rxftlr = 0;
  private imr = 0;
  private dmacr = 0;
  private dmatdlr = 0;
  private dmardlr = 0;
  private spictlr0 = 0x03000218;
  private rxsampldly = 0;
  private txddriveedge = 0;
  /** BaseHalf: the frames received and not yet read, and those written for an EEPROM read and not yet sent. */
  private readonly rx: number[] = [];
  private readonly toSend: number[] = [];
  /** BaseHalf: whether the flash's select is low now. */
  private selected = false;
  /** BaseHalf: the override of the chip select that the QSPI bank of IO gives (0 for none). */
  private override = 0;

  /** BaseHalf: the flash on the chip's QSPI pins. */
  readonly flash: QSPIFlash;

  constructor(rp2040: RP2040, name: string) {
    super(rp2040, name);
    this.flash = new QSPIFlash(rp2040.flash);
  }

  /** BaseHalf: the QSPI bank forces the chip select, or gives it back to the SSI. */
  set chipSelectOverride(value: number) {
    this.override = value;
    this.updateSelect();
  }

  /** The bits of a frame, from CTRLR0's DFS_32. */
  private get frameBits() {
    return ((this.ctrlr0 >>> 16) & 0x1f) + 1;
  }

  private get transferMode() {
    return (this.ctrlr0 >>> 8) & 0x3;
  }

  private get selectLow() {
    if (this.override === OUTOVER_LOW) {
      return true;
    }
    if (this.override === OUTOVER_HIGH) {
      return false;
    }
    return this.ssienr !== 0 && (this.ser & 1) !== 0;
  }

  private updateSelect() {
    const low = this.selectLow;
    if (this.selected && !low) {
      this.flash.deselect();
    }
    this.selected = low;
  }

  /** A frame goes out to the flash, its bytes the upper first, and the frame that comes back. */
  private exchange(out: number) {
    this.updateSelect();
    if (!this.selected) {
      return 0xffffffff >>> (32 - this.frameBits);
    }
    let value = 0;
    for (let shift = this.frameBits - 8; shift >= 0; shift -= 8) {
      value = (value << 8) | this.flash.exchange((out >>> shift) & 0xff);
    }
    return value >>> 0;
  }

  /** An EEPROM read sends what was written, then receives its NDF + 1 frames, before what it received is looked at. */
  private finishRead() {
    if (this.toSend.length === 0) {
      return;
    }
    for (const frame of this.toSend.splice(0)) {
      this.exchange(frame);
    }
    for (let frame = 0; frame <= this.ctrlr1 && this.rx.length < FIFO_DEPTH; frame++) {
      this.rx.push(this.exchange(0));
    }
    if (this.override === 0) {
      this.flash.deselect();
      this.selected = false;
    }
  }

  override readUint32(offset: number) {
    if (offset >= SSI_DR0 && offset <= SSI_DR35) {
      this.finishRead();
      return this.rx.shift() ?? 0;
    }
    switch (offset) {
      case SSI_TXFLR:
        return this.toSend.length;
      case SSI_RXFLR:
        this.finishRead();
        return this.rx.length;
      case SSI_CTRLR0:
        return this.ctrlr0; /*  & 0x017FFFFF = b23,b25..31 reserved */
      case SSI_CTRLR1:
        return this.ctrlr1;
      case SSI_SSIENR:
        return this.ssienr;
      case SSI_SER:
        return this.ser;
      case SSI_BAUDR:
        return this.baudr;
      case SSI_TXFTLR:
        return this.txftlr;
      case SSI_RXFTLR:
        return this.rxftlr;
      case SSI_SR:
        this.finishRead();
        return (
          SSI_SR_TFE_BITS |
          SSI_SR_TFNF_BITS |
          (this.rx.length > 0 ? SSI_SR_RFNE_BITS : 0) |
          (this.rx.length >= FIFO_DEPTH ? SSI_SR_RFF_BITS : 0)
        );
      case SSI_IMR:
        return this.imr;
      case SSI_ISR:
      case SSI_RISR:
      case SSI_ICR:
        return 0;
      case SSI_DMACR:
        return this.dmacr;
      case SSI_DMATDLR:
        return this.dmatdlr;
      case SSI_DMARDLR:
        return this.dmardlr;
      case SSI_IDR:
        return 0x51535049;
      case SSI_VERSION_ID:
        return 0x3430312a;
      case SSI_RX_SAMPLE_DLY:
        return this.rxsampldly;
      case SSI_TXD_DRIVE_EDGE:
        return this.txddriveedge;
      case SSI_SPI_CTRL_R0:
        return this.spictlr0; /* b6,7,10,19..23 reserved */
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    if (offset >= SSI_DR0 && offset <= SSI_DR35) {
      if (!this.ssienr) {
        return;
      }
      const mode = this.transferMode;
      if (mode === TMOD_EEPROM_READ) {
        this.toSend.push(value);
        return;
      }
      const received = this.exchange(value);
      if (mode === TMOD_TX_AND_RX && this.rx.length < FIFO_DEPTH) {
        this.rx.push(received);
      } else if (mode !== TMOD_TX_ONLY && this.rx.length < FIFO_DEPTH) {
        // Receive only: a write starts NDF + 1 frames in.
        for (let frame = 0; frame <= this.ctrlr1 && this.rx.length < FIFO_DEPTH; frame++) {
          this.rx.push(this.exchange(0));
        }
      }
      return;
    }
    switch (offset) {
      case SSI_CTRLR0:
        this.ctrlr0 = value; /*  & 0x017FFFFF = b23,b25..31 reserved */
        return;
      case SSI_CTRLR1:
        this.ctrlr1 = value & 0xffff;
        return;
      case SSI_SSIENR:
        this.ssienr = value & 1;
        if (!this.ssienr) {
          // Disabling it empties its FIFOs.
          this.rx.length = 0;
          this.toSend.length = 0;
        }
        this.updateSelect();
        return;
      case SSI_SER:
        this.ser = value;
        this.updateSelect();
        return;
      case SSI_BAUDR:
        this.baudr = value;
        return;
      case SSI_TXFTLR:
        this.txftlr = value;
        return;
      case SSI_RXFTLR:
        this.rxftlr = value;
        return;
      case SSI_IMR:
        this.imr = value;
        return;
      case SSI_DMACR:
        this.dmacr = value;
        return;
      case SSI_DMATDLR:
        this.dmatdlr = value;
        return;
      case SSI_DMARDLR:
        this.dmardlr = value;
        return;
      case SSI_RX_SAMPLE_DLY:
        this.rxsampldly = value & 0xff;
        return;
      case SSI_TXD_DRIVE_EDGE:
        this.txddriveedge = value & 0xff;
        return;
      case SSI_SPI_CTRL_R0:
        this.spictlr0 = value;
        return;
      default:
        super.writeUint32(offset, value);
    }
  }
}
