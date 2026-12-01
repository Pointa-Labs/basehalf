// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/rtc.ts: the RTC keeps its date in
// universal time, from 2021-01-01, so that what it reads is the same on every machine whatever its time zone.
// Also changed by BaseHalf: its imports, for its place in chips/; `override` on what overrides a block's base, as the engine's TypeScript asks; `export` on constants of its registers that it does not read, which the engine's TypeScript asks of a constant left unread.
import { BasePeripheral, Peripheral } from './peripheral.js';

const RTC_SETUP0 = 0x04;
const RTC_SETUP1 = 0x08;
const RTC_CTRL = 0x0c;
const IRQ_SETUP_0 = 0x10;
const RTC_RTC1 = 0x18;
const RTC_RTC0 = 0x1c;

const RTC_ENABLE_BITS = 0x01;
const RTC_ACTIVE_BITS = 0x2;
const RTC_LOAD_BITS = 0x10;

const SETUP_0_YEAR_SHIFT = 12;
const SETUP_0_YEAR_MASK = 0xfff;
const SETUP_0_MONTH_SHIFT = 8;
const SETUP_0_MONTH_MASK = 0xf;
const SETUP_0_DAY_SHIFT = 0;
const SETUP_0_DAY_MASK = 0x1f;

export const SETUP_1_DOTW_SHIFT = 24;
export const SETUP_1_DOTW_MASK = 0x7;
const SETUP_1_HOUR_SHIFT = 16;
const SETUP_1_HOUR_MASK = 0x1f;
const SETUP_1_MIN_SHIFT = 8;
const SETUP_1_MIN_MASK = 0x3f;
const SETUP_1_SEC_SHIFT = 0;
const SETUP_1_SEC_MASK = 0x3f;

const RTC_0_YEAR_SHIFT = 12;
const RTC_0_YEAR_MASK = 0xfff;
const RTC_0_MONTH_SHIFT = 8;
const RTC_0_MONTH_MASK = 0xf;
const RTC_0_DAY_SHIFT = 0;
const RTC_0_DAY_MASK = 0x1f;

const RTC_1_DOTW_SHIFT = 24;
const RTC_1_DOTW_MASK = 0x7;
const RTC_1_HOUR_SHIFT = 16;
const RTC_1_HOUR_MASK = 0x1f;
const RTC_1_MIN_SHIFT = 8;
const RTC_1_MIN_MASK = 0x3f;
const RTC_1_SEC_SHIFT = 0;
const RTC_1_SEC_MASK = 0x3f;

export class RP2040RTC extends BasePeripheral implements Peripheral {
  setup0 = 0;
  setup1 = 0;
  ctrl = 0;
  baseline = new Date(Date.UTC(2021, 0, 1));
  baselineNanos = 0;

  override readUint32(offset: number) {
    const date = new Date(
      this.baseline.getTime() + (this.rp2040.clock.nanos - this.baselineNanos) / 1_000_000,
    );
    switch (offset) {
      case RTC_SETUP0:
        return this.setup0;
      case RTC_SETUP1:
        return this.setup1;
      case RTC_CTRL:
        return this.ctrl;
      case IRQ_SETUP_0:
        return 0;
      case RTC_RTC1:
        return (
          ((date.getUTCFullYear() & RTC_0_YEAR_MASK) << RTC_0_YEAR_SHIFT) |
          (((date.getUTCMonth() + 1) & RTC_0_MONTH_MASK) << RTC_0_MONTH_SHIFT) |
          ((date.getUTCDate() & RTC_0_DAY_MASK) << RTC_0_DAY_SHIFT)
        );
      case RTC_RTC0:
        return (
          ((date.getUTCDay() & RTC_1_DOTW_MASK) << RTC_1_DOTW_SHIFT) |
          ((date.getUTCHours() & RTC_1_HOUR_MASK) << RTC_1_HOUR_SHIFT) |
          ((date.getUTCMinutes() & RTC_1_MIN_MASK) << RTC_1_MIN_SHIFT) |
          ((date.getUTCSeconds() & RTC_1_SEC_MASK) << RTC_1_SEC_SHIFT)
        );
      default:
        break;
    }
    return super.readUint32(offset);
  }

  override writeUint32(offset: number, value: number) {
    switch (offset) {
      case RTC_SETUP0:
        this.setup0 = value;
        break;
      case RTC_SETUP1:
        this.setup1 = value;
        break;
      case RTC_CTRL:
        // Though RTC_LOAD_BITS is type SC and should be cleared on next cycle, pico-sdk write
        // RTC_LOAD_BITS & RTC_ENABLE_BITS seperatly.
        // https://github.com/raspberrypi/pico-sdk/blob/master/src/rp2_common/hardware_rtc/rtc.c#L76-L80
        if (value & RTC_LOAD_BITS) {
          this.ctrl |= RTC_LOAD_BITS;
        }
        if (value & RTC_ENABLE_BITS) {
          this.ctrl |= RTC_ENABLE_BITS;
          this.ctrl |= RTC_ACTIVE_BITS;
          if (this.ctrl & RTC_LOAD_BITS) {
            const year = (this.setup0 >> SETUP_0_YEAR_SHIFT) & SETUP_0_YEAR_MASK;
            const month = (this.setup0 >> SETUP_0_MONTH_SHIFT) & SETUP_0_MONTH_MASK;
            const day = (this.setup0 >> SETUP_0_DAY_SHIFT) & SETUP_0_DAY_MASK;
            const hour = (this.setup1 >> SETUP_1_HOUR_SHIFT) & SETUP_1_HOUR_MASK;
            const min = (this.setup1 >> SETUP_1_MIN_SHIFT) & SETUP_1_MIN_MASK;
            const sec = (this.setup1 >> SETUP_1_SEC_SHIFT) & SETUP_1_SEC_MASK;
            this.baseline = new Date(Date.UTC(year, month - 1, day, hour, min, sec));
            this.baselineNanos = this.rp2040.clock.nanos;
            this.ctrl &= ~RTC_LOAD_BITS;
          }
        } else {
          this.ctrl &= ~RTC_ENABLE_BITS;
          this.ctrl &= ~RTC_ACTIVE_BITS;
        }
        break;
      default:
        super.writeUint32(offset, value);
    }
  }
}
