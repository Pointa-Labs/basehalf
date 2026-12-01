// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/syscfg.ts: its imports, for its
// place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks; `export` on constants
// of its registers that it does not read, which the engine's TypeScript asks of a constant left unread.
import { BasePeripheral, Peripheral } from './peripheral.js';

const PROC0_NMI_MASK = 0;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const PROC1_NMI_MASK = 4;

export class RP2040SysCfg extends BasePeripheral implements Peripheral {
  override readUint32(offset: number) {
    switch (offset) {
      case PROC0_NMI_MASK:
        return this.rp2040.core.interruptNMIMask;
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    switch (offset) {
      case PROC0_NMI_MASK:
        this.rp2040.core.interruptNMIMask = value;
        break;

      default:
        super.writeUint32(offset, value);
    }
  }
}
