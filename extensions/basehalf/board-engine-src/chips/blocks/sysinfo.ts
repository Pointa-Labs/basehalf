// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/sysinfo.ts: its imports, for its
// place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks.
import { BasePeripheral, Peripheral } from './peripheral.js';

const CHIP_ID = 0;
const PLATFORM = 0x4;
const GITREF_RP2040 = 0x40;

export class RP2040SysInfo extends BasePeripheral implements Peripheral {
  override readUint32(offset: number) {
    // All the values here were verified against the silicon
    switch (offset) {
      case CHIP_ID:
        return 0x10002927;

      case PLATFORM:
        return 0x00000002;

      case GITREF_RP2040:
        return 0xe0c912e8;
    }
    return super.readUint32(offset);
  }
}
