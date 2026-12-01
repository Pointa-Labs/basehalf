// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/tbman.ts: its imports, for its
// place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks.
import { BasePeripheral, Peripheral } from './peripheral.js';
const PLATFORM = 0;
const ASIC = 1;

export class RPTBMAN extends BasePeripheral implements Peripheral {
  override readUint32(offset: number) {
    switch (offset) {
      case PLATFORM:
        return ASIC;
      default:
        return super.readUint32(offset);
    }
  }
}
