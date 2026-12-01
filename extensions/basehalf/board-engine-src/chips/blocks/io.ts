// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/io.ts: the block is either bank of
// IO, the user's 30 pins or the QSPI's 6 (whose registers of interrupts are not run), as the bank of pads is; a QSPI
// pin's control tells the SSI where its chip select is forced (ssi.ts).
// Also changed by BaseHalf: its imports, for its place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks.
import { RP2040 } from '../rp2040/rp2040.js';
import type { IIOBank } from './pads.js';
import { BasePeripheral, Peripheral } from './peripheral.js';

const GPIO_CTRL_LAST = 0x0ec;
/** BaseHalf: the last register of the QSPI bank's six pins, GPIO_QSPI_SD3_CTRL (R Table 327). */
const QSPI_CTRL_LAST = 0x02c;
/** BaseHalf: the QSPI bank's chip select, its second pin. */
const QSPI_SS = 1;
const INTR0 = 0xf0;
const PROC0_INTE0 = 0x100;
const PROC0_INTF0 = 0x110;
const PROC0_INTS0 = 0x120;
const PROC0_INTS3 = 0x12c;

export class RPIO extends BasePeripheral implements Peripheral {
  constructor(
    rp2040: RP2040,
    name: string,
    readonly bank: IIOBank = 'bank0',
  ) {
    super(rp2040, name);
  }

  getPinFromOffset(offset: number) {
    const gpioIndex = offset >>> 3;
    return {
      gpio: (this.bank === 'qspi' ? this.rp2040.qspi : this.rp2040.gpio)[gpioIndex],
      isCtrl: !!(offset & 0x4),
    };
  }

  override readUint32(offset: number) {
    if (this.bank === 'qspi') {
      if (offset <= QSPI_CTRL_LAST) {
        const { gpio, isCtrl } = this.getPinFromOffset(offset);
        return isCtrl ? gpio.ctrl : gpio.status;
      }
      return 0;
    }
    if (offset <= GPIO_CTRL_LAST) {
      const { gpio, isCtrl } = this.getPinFromOffset(offset);
      return isCtrl ? gpio.ctrl : gpio.status;
    }
    if (offset >= INTR0 && offset <= PROC0_INTS3) {
      const startIndex = (offset & 0xf) * 2;
      const register = offset & ~0xf;
      const { gpio } = this.rp2040;
      let result = 0;
      for (let index = 7; index >= 0; index--) {
        const pin = gpio[index + startIndex];
        if (!pin) {
          continue;
        }
        result <<= 4;
        switch (register) {
          case INTR0:
            result |= pin.irqStatus;
            break;
          case PROC0_INTE0:
            result |= pin.irqEnableMask;
            break;
          case PROC0_INTF0:
            result |= pin.irqForceMask;
            break;
          case PROC0_INTS0:
            result |= (pin.irqStatus & pin.irqEnableMask) | pin.irqForceMask;
            break;
        }
      }
      return result;
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    if (this.bank === 'qspi') {
      if (offset <= QSPI_CTRL_LAST && offset & 0x4) {
        const { gpio } = this.getPinFromOffset(offset);
        gpio.ctrl = value;
        gpio.checkForUpdates();
        if (offset >>> 3 === QSPI_SS) {
          this.rp2040.ssi.chipSelectOverride = gpio.outputOverride;
        }
      }
      return;
    }
    if (offset <= GPIO_CTRL_LAST) {
      const { gpio, isCtrl } = this.getPinFromOffset(offset);
      if (isCtrl) {
        gpio.ctrl = value;
        gpio.checkForUpdates();
      }
      return;
    }
    if (offset >= INTR0 && offset <= PROC0_INTS3) {
      const startIndex = (offset & 0xf) * 2;
      const register = offset & ~0xf;
      const { gpio } = this.rp2040;
      for (let index = 0; index < 8; index++) {
        const pin = gpio[index + startIndex];
        if (!pin) {
          continue;
        }
        const pinValue = (value >> (index * 4)) & 0xf;
        const pinRawWriteValue = (this.rawWriteValue >> (index * 4)) & 0xf;
        switch (register) {
          case INTR0:
            pin.updateIRQValue(pinRawWriteValue);
            break;
          case PROC0_INTE0:
            if (pin.irqEnableMask !== pinValue) {
              pin.irqEnableMask = pinValue;
              this.rp2040.updateIOInterrupt();
            }
            break;
          case PROC0_INTF0:
            if (pin.irqForceMask !== pinValue) {
              pin.irqForceMask = pinValue;
              this.rp2040.updateIOInterrupt();
            }
            break;
        }
      }
      return;
    }

    super.writeUint32(offset, value);
  }
}
