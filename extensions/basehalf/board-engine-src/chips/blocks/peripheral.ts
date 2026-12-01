// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/peripherals/peripheral.ts: the interface of a
// block of registers is the ARMv6-M core's (armv6m/ppb.ts), which this file gives on.
// Also changed by BaseHalf: its imports, for its place in chips/.
import type { Peripheral } from '../armv6m/ppb.js';
import { RP2040 } from '../rp2040/rp2040.js';

export type { Peripheral };

const ATOMIC_NORMAL = 0;
const ATOMIC_XOR = 1;
const ATOMIC_SET = 2;
const ATOMIC_CLEAR = 3;

export function atomicUpdate(currentValue: number, atomicType: number, newValue: number) {
  switch (atomicType) {
    case ATOMIC_XOR:
      return currentValue ^ newValue;
    case ATOMIC_SET:
      return currentValue | newValue;
    case ATOMIC_CLEAR:
      return currentValue & ~newValue;
    default:
      // An atomic alias is two bits of the address, and the normal write never comes here.
      return newValue;
  }
}

export class BasePeripheral implements Peripheral {
  protected rawWriteValue = 0;

  constructor(
    protected rp2040: RP2040,
    readonly name: string,
  ) {}

  readUint32(offset: number) {
    this.warn(`Unimplemented peripheral read from 0x${offset.toString(16)}`);
    if (offset > 0x1000) {
      this.warn('Unimplemented read from peripheral in the atomic operation region');
    }
    return 0xffffffff;
  }

  writeUint32(offset: number, value: number) {
    this.warn(
      `Unimplemented peripheral write to 0x${offset.toString(16)}: 0x${value.toString(16)}`,
    );
  }

  writeUint32Atomic(offset: number, value: number, atomicType: number) {
    this.rawWriteValue = value;
    const newValue =
      atomicType != ATOMIC_NORMAL
        ? atomicUpdate(this.readUint32(offset), atomicType, value)
        : value;
    this.writeUint32(offset, newValue);
  }

  debug(msg: string) {
    this.rp2040.logger.debug(this.name, msg);
  }

  info(msg: string) {
    this.rp2040.logger.info(this.name, msg);
  }

  warn(msg: string) {
    this.rp2040.logger.warn(this.name, msg);
  }

  error(msg: string) {
    this.rp2040.logger.error(this.name, msg);
  }
}

export class UnimplementedPeripheral extends BasePeripheral {}
