// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/uart.ts: the UART sends from a
// transmit FIFO of 32 (of 1 while its FIFOs are off), each character in its time at its baud, its start, data, parity,
// and stop bits, and tells it when it has gone; its flags say the FIFO's level and that it is busy, and its transmit
// interrupt follows the FIFO's level against UARTIFLS. rp2040js sent each byte at once and its FIFO was always empty.
// The baud and the form of a character are given to the runner (characterNanos), which times what it receives by them.
// Also changed by BaseHalf: its imports, for its place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks.
import { IAlarm } from '../clock/clock.js';
import { RP2040 } from '../rp2040/rp2040.js';
import { FIFO } from '../utils/fifo.js';
import { DREQChannel } from './dma.js';
import { BasePeripheral, Peripheral } from './peripheral.js';

const UARTDR = 0x0;
const UARTFR = 0x18;
const UARTIBRD = 0x24;
const UARTFBRD = 0x28;
const UARTLCR_H = 0x2c;
const UARTCR = 0x30;
const UARTIFLS = 0x34;
const UARTIMSC = 0x38;
const UARTIRIS = 0x3c;
const UARTIMIS = 0x40;
const UARTICR = 0x44;
const UARTPERIPHID0 = 0xfe0;
const UARTPERIPHID1 = 0xfe4;
const UARTPERIPHID2 = 0xfe8;
const UARTPERIPHID3 = 0xfec;
const UARTPCELLID0 = 0xff0;
const UARTPCELLID1 = 0xff4;
const UARTPCELLID2 = 0xff8;
const UARTPCELLID3 = 0xffc;

// UARTFR bits:
const TXFE = 1 << 7;
const RXFF = 1 << 6;
const TXFF = 1 << 5;
const RXFE = 1 << 4;
const BUSY = 1 << 3;

// UARTLCR_H bits:
const FEN = 1 << 4;
const STP2 = 1 << 3;
const PEN = 1 << 1;

// UARTCR bits:
const RXE = 1 << 9;
const TXE = 1 << 8;
const UARTEN = 1 << 0;

// Interrupt bits
const UARTTXINTR = 1 << 5;
const UARTRXINTR = 1 << 4;

export interface IUARTDMAChannels {
  rx: DREQChannel;
  tx: DREQChannel;
}

export class RPUART extends BasePeripheral implements Peripheral {
  private ctrlRegister = RXE | TXE;
  private lineCtrlRegister = 0;
  private rxFIFO = new FIFO(32);
  /** BaseHalf: what waits to be sent, the character on the line, and the alarm at its end. */
  private txFIFO = new FIFO(32);
  private sending = -1;
  private txAlarm: IAlarm;
  private fifoLevels = 0x12;
  private interruptMask = 0;
  private interruptStatus = 0;
  private intDivisor = 0;
  private fracDivisor = 0;

  public onByte?: (value: number) => void;
  public onBaudRateChange?: (baudRate: number) => void;

  constructor(
    rp2040: RP2040,
    name: string,
    readonly irq: number,
    readonly dreq: IUARTDMAChannels,
  ) {
    super(rp2040, name);
    this.txAlarm = rp2040.clock.createAlarm(() => this.sent());
  }

  /** BaseHalf: the bits of a character on the line: its start, its data, its parity, and its stop bits. */
  get characterBits() {
    return 1 + (this.wordLength ?? 8) + (this.lineCtrlRegister & PEN ? 1 : 0) + (this.lineCtrlRegister & STP2 ? 2 : 1);
  }

  /** BaseHalf: the time of a character at the baud set now, in nanoseconds; none while no baud is set. */
  get characterNanos() {
    const baud = this.baudRate;
    return baud > 0 && Number.isFinite(baud) ? (this.characterBits * 1e9) / baud : 0;
  }

  /** BaseHalf: the next character waiting goes on the line, while the UART sends. */
  private sendNext() {
    if (this.sending >= 0 || this.txFIFO.empty || !this.enabled || !this.txEnabled) {
      return;
    }
    this.sending = this.txFIFO.pull();
    this.txAlarm.schedule(this.characterNanos);
    this.checkInterrupts();
  }

  /** BaseHalf: the character on the line has gone, and is told. */
  private sent() {
    const value = this.sending;
    this.sending = -1;
    if (value >= 0) {
      this.onByte?.(value);
    }
    this.sendNext();
    this.checkInterrupts();
  }

  /** BaseHalf: whether the transmit FIFO is at or below its trigger level (UARTIFLS TXIFLSEL: 1/8 to 7/8 of 32). */
  private get txAtLevel() {
    const eighths = [1, 2, 4, 6, 7][this.fifoLevels & 0x7] ?? 4;
    return this.txFIFO.itemCount <= (eighths * this.txFIFO.size) / 8;
  }

  get enabled() {
    return !!(this.ctrlRegister & UARTEN);
  }

  get txEnabled() {
    return !!(this.ctrlRegister & TXE);
  }

  get rxEnabled() {
    return !!(this.ctrlRegister & RXE);
  }

  get fifosEnabled() {
    return !!(this.lineCtrlRegister & FEN);
  }

  /**
   * Number of bits per UART character
   */
  get wordLength() {
    switch ((this.lineCtrlRegister >>> 5) & 0x3) {
      case 0b00:
        return 5;
      case 0b01:
        return 6;
      case 0b10:
        return 7;
      default:
        return 8;
    }
  }

  get baudDivider() {
    return this.intDivisor + this.fracDivisor / 64;
  }

  get baudRate() {
    return Math.round(this.rp2040.clkPeri / (this.baudDivider * 16));
  }

  /** Re-reports the baud rate, unless the firmware has not set the divider yet. */
  clkPeriChanged() {
    if (this.baudDivider) {
      this.onBaudRateChange?.(this.baudRate);
    }
  }

  get flags() {
    const depth = this.fifosEnabled ? this.txFIFO.size : 1;
    return (
      (this.rxFIFO.full ? RXFF : 0) |
      (this.rxFIFO.empty ? RXFE : 0) |
      (this.txFIFO.empty ? TXFE : 0) |
      (this.txFIFO.itemCount >= depth ? TXFF : 0) |
      (this.sending >= 0 || !this.txFIFO.empty ? BUSY : 0)
    );
  }

  checkInterrupts() {
    if (this.txAtLevel) {
      this.interruptStatus |= UARTTXINTR;
    } else {
      this.interruptStatus &= ~UARTTXINTR;
    }
    this.rp2040.setInterrupt(this.irq, !!(this.interruptStatus & this.interruptMask));
  }

  feedByte(value: number) {
    this.rxFIFO.push(value);
    // TODO check if the FIFO has reached the threshold level
    this.interruptStatus |= UARTRXINTR;
    this.checkInterrupts();
  }

  override readUint32(offset: number) {
    switch (offset) {
      case UARTDR: {
        const value = this.rxFIFO.pull();
        if (!this.rxFIFO.empty) {
          this.interruptStatus |= UARTRXINTR;
        } else {
          this.interruptStatus &= ~UARTRXINTR;
        }
        this.checkInterrupts();
        return value;
      }
      case UARTFR:
        return this.flags;
      case UARTIBRD:
        return this.intDivisor;
      case UARTFBRD:
        return this.fracDivisor;
      case UARTLCR_H:
        return this.lineCtrlRegister;
      case UARTIFLS:
        return this.fifoLevels;
      case UARTCR:
        return this.ctrlRegister;
      case UARTIMSC:
        return this.interruptMask;
      case UARTIRIS:
        return this.interruptStatus;
      case UARTIMIS:
        return this.interruptStatus & this.interruptMask;
      case UARTPERIPHID0:
        return 0x11;
      case UARTPERIPHID1:
        return 0x10;
      case UARTPERIPHID2:
        return 0x34;
      case UARTPERIPHID3:
        return 0x00;
      case UARTPCELLID0:
        return 0x0d;
      case UARTPCELLID1:
        return 0xf0;
      case UARTPCELLID2:
        return 0x05;
      case UARTPCELLID3:
        return 0xb1;
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    switch (offset) {
      case UARTDR: {
        // A character written while the FIFO is full is lost, as on the chip.
        const depth = this.fifosEnabled ? this.txFIFO.size : 1;
        if (this.txFIFO.itemCount < depth) {
          this.txFIFO.push(value & 0xff);
        }
        this.sendNext();
        this.checkInterrupts();
        break;
      }

      case UARTIBRD:
        this.intDivisor = value & 0xffff;
        this.onBaudRateChange?.(this.baudRate);
        break;

      case UARTFBRD:
        this.fracDivisor = value & 0x3f;
        this.onBaudRateChange?.(this.baudRate);
        break;

      case UARTLCR_H:
        this.lineCtrlRegister = value;
        break;

      case UARTIFLS:
        this.fifoLevels = value & 0x3f;
        this.checkInterrupts();
        break;

      case UARTCR:
        this.ctrlRegister = value;
        this.sendNext();
        if (this.enabled) {
          this.rp2040.dma.setDREQ(this.dreq.tx);
        } else {
          this.rp2040.dma.clearDREQ(this.dreq.tx);
        }
        break;

      case UARTIMSC:
        this.interruptMask = value & 0x7ff;
        this.checkInterrupts();
        break;

      case UARTICR:
        this.interruptStatus &= ~this.rawWriteValue;
        this.checkInterrupts();
        break;

      default:
        super.writeUint32(offset, value);
    }
  }
}
