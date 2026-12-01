/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// BaseHalf's own floating point for the RP2040's boot ROM (docs/specs/board-running.md, "Its boot ROM", D208). The ROM's
// floating point library is not shipped (bootrom.ts), and these functions run in its place: a call to an address of the
// ROM's single- or double-precision table runs the function of that table's offset on the core's registers, by the ARM
// EABI's soft-float calls (a float in a register, a double in two, the lower word first), and returns in the average
// cycles R gives for it. R is Raspberry Pi Ltd's RP2040 Datasheet, release 13, section 2.8.3.2 (pp. 136-140), Tables 170
// and 171, whose rules they keep: an input denormal is 0, an input NaN is an infinity of its sign, an output denormal is
// 0 of its sign, an output NaN is an infinity, whose sign R does not give (+infinity here), the five basic operations
// are correctly rounded to the nearest, even on a tie, a conversion to an integer rounds toward -infinity and clamps,
// and the square root of a negative number is -infinity. The scientific functions are the machine's double precision,
// rounded once: within R's one unit of the last place of the exact result, and not always the ROM's bits.

import type { CortexM0Core } from '../armv6m/cortex-m0-core.js';
import type { Logger } from '../utils/logging.js';

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
const f64 = new Float64Array(1);
/** The two words of a double, the lower first, as the machine (little-endian, as the RP2040) lays it out. */
const w64 = new Uint32Array(f64.buffer);

/** A float's bits as the ROM takes them: a denormal is 0 and a NaN an infinity, each of its sign. */
function floatIn(bits: number): number {
  const exponent = (bits >>> 23) & 0xff;
  const negative = bits >>> 31 === 1;
  if (exponent === 0) {
    return negative ? -0 : 0;
  }
  if (exponent === 0xff) {
    return negative ? -Infinity : Infinity;
  }
  u32[0] = bits;
  return f32[0];
}

/** A value as the ROM gives a float: rounded to the nearest, even on a tie; a denormal 0 of its sign; a NaN an infinity, +infinity here. */
function floatOut(value: number): number {
  if (Number.isNaN(value)) {
    return 0x7f800000;
  }
  f32[0] = value;
  const bits = u32[0];
  return ((bits >>> 23) & 0xff) === 0 ? bits & 0x80000000 : bits;
}

function doubleIn(lo: number, hi: number): number {
  const exponent = (hi >>> 20) & 0x7ff;
  const negative = hi >>> 31 === 1;
  if (exponent === 0) {
    return negative ? -0 : 0;
  }
  if (exponent === 0x7ff) {
    return negative ? -Infinity : Infinity;
  }
  w64[0] = lo;
  w64[1] = hi;
  return f64[0];
}

/** A value as the ROM gives a double, its two words, the lower first. */
function doubleOut(value: number): [number, number] {
  if (Number.isNaN(value)) {
    return [0, 0x7ff00000];
  }
  f64[0] = value;
  const hi = w64[1];
  return ((hi >>> 20) & 0x7ff) === 0 ? [0, hi & 0x80000000] : [w64[0], hi];
}

/** Rounds toward -infinity and clamps to the range, for a conversion to an integer of 32 bits. */
function toInt32(value: number, least: number, most: number): number {
  return Math.min(most, Math.max(least, Math.floor(value)));
}

const INT64_LEAST = -(1n << 63n);
const INT64_MOST = (1n << 63n) - 1n;
const UINT64_MOST = (1n << 64n) - 1n;

/** Rounds toward -infinity and clamps to a range of 64 bits, as the two words of the result. */
function toInt64(value: number, signed: boolean): [number, number] {
  const least = signed ? INT64_LEAST : 0n;
  const most = signed ? INT64_MOST : UINT64_MOST;
  let big: bigint;
  if (value === Infinity) {
    big = most;
  } else if (value === -Infinity) {
    big = least;
  } else {
    big = BigInt(Math.floor(value));
    big = big < least ? least : big > most ? most : big;
  }
  const bits = BigInt.asUintN(64, big);
  return [Number(bits & 0xffffffffn), Number(bits >> 32n)];
}

/** The integer of 64 bits in two words, the lower first, signed or not. */
function int64In(lo: number, hi: number, signed: boolean): bigint {
  const bits = (BigInt(hi >>> 0) << 32n) | BigInt(lo >>> 0);
  return signed ? BigInt.asIntN(64, bits) : bits;
}

/** An integer over 2 to the `shift`, rounded once to the nearest float, even on a tie. */
function bigToFloat(value: bigint, shift: number): number {
  if (value === 0n) {
    return 0;
  }
  const negative = value < 0n;
  let magnitude = negative ? -value : value;
  const bits = magnitude.toString(2).length;
  let scale = -shift;
  if (bits > 24) {
    const drop = bits - 24;
    const kept = magnitude >> BigInt(drop);
    const rest = magnitude & ((1n << BigInt(drop)) - 1n);
    const half = 1n << BigInt(drop - 1);
    magnitude = rest > half || (rest === half && (kept & 1n) === 1n) ? kept + 1n : kept;
    scale += drop;
  }
  const result = Number(magnitude) * Math.pow(2, scale);
  return negative ? -result : result;
}

/** An integer over 2 to the `shift`, rounded once to the nearest double, even on a tie, as Number() rounds it. */
function bigToDouble(value: bigint, shift: number): number {
  return Number(value) * Math.pow(2, -shift);
}

function compare(a: number, b: number): number {
  return a === b ? 0 : a < b ? -1 : 1;
}

/** The functions of a table, by their offsets in it, each with its average cycles in R Tables 170 and 171. */
interface IRomFunction {
  readonly cycles: number;
  run(core: CortexM0Core): void;
}

function float1(cycles: number, f: (a: number) => number): IRomFunction {
  return { cycles, run: (core) => (core.registers[0] = floatOut(f(floatIn(core.registers[0])))) };
}

function float2(cycles: number, f: (a: number, b: number) => number): IRomFunction {
  return {
    cycles,
    run: (core) => (core.registers[0] = floatOut(f(floatIn(core.registers[0]), floatIn(core.registers[1])))),
  };
}

function double1(cycles: number, f: (a: number) => number): IRomFunction {
  return {
    cycles,
    run: (core) => {
      const [lo, hi] = doubleOut(f(doubleIn(core.registers[0], core.registers[1])));
      core.registers[0] = lo;
      core.registers[1] = hi;
    },
  };
}

function double2(cycles: number, f: (a: number, b: number) => number): IRomFunction {
  return {
    cycles,
    run: (core) => {
      const [lo, hi] = doubleOut(
        f(doubleIn(core.registers[0], core.registers[1]), doubleIn(core.registers[2], core.registers[3])),
      );
      core.registers[0] = lo;
      core.registers[1] = hi;
    },
  };
}

/** A compare of the deprecated kind, which gives the flags of a CMP too. */
function compareWithFlags(cycles: number, read: (core: CortexM0Core) => [number, number]): IRomFunction {
  return {
    cycles,
    run: (core) => {
      const [a, b] = read(core);
      const result = compare(a, b);
      core.N = result < 0;
      core.Z = result === 0;
      core.C = result >= 0;
      core.V = false;
      core.registers[0] = result >>> 0;
    },
  };
}

const ln = (v: number) => (v <= 0 ? -Infinity : Math.log(v));
const sqrt = (v: number) => (v < 0 ? -Infinity : Math.sqrt(v));

/** The single-precision table, by R Table 170 (V2/V3 cycles). */
const SINGLE: ReadonlyMap<number, IRomFunction> = new Map<number, IRomFunction>([
  [0x00, float2(71, (a, b) => a + b)],
  [0x04, float2(74, (a, b) => a - b)],
  [0x08, float2(58, (a, b) => a * b)],
  [0x0c, float2(71, (a, b) => a / b)],
  [0x10, compareWithFlags(25, (core) => [floatIn(core.registers[0]), floatIn(core.registers[1])])],
  [0x14, compareWithFlags(25, (core) => [floatIn(core.registers[0]), floatIn(core.registers[1])])],
  [0x18, float1(63, sqrt)],
  [0x1c, { cycles: 40, run: (core) => (core.registers[0] = toInt32(floatIn(core.registers[0]), -0x80000000, 0x7fffffff) >>> 0) }],
  [0x20, { cycles: 39, run: (core) => (core.registers[0] = toInt32(floatIn(core.registers[0]) * Math.pow(2, core.registers[1] | 0), -0x80000000, 0x7fffffff) >>> 0) }],
  [0x24, { cycles: 39, run: (core) => (core.registers[0] = toInt32(floatIn(core.registers[0]), 0, 0xffffffff) >>> 0) }],
  [0x28, { cycles: 38, run: (core) => (core.registers[0] = toInt32(floatIn(core.registers[0]) * Math.pow(2, core.registers[1] | 0), 0, 0xffffffff) >>> 0) }],
  [0x2c, { cycles: 55, run: (core) => (core.registers[0] = floatOut(core.registers[0] | 0)) }],
  [0x30, { cycles: 53, run: (core) => (core.registers[0] = floatOut((core.registers[0] | 0) * Math.pow(2, -(core.registers[1] | 0)))) }],
  [0x34, { cycles: 54, run: (core) => (core.registers[0] = floatOut(core.registers[0] >>> 0)) }],
  [0x38, { cycles: 52, run: (core) => (core.registers[0] = floatOut((core.registers[0] >>> 0) * Math.pow(2, -(core.registers[1] | 0)))) }],
  [0x3c, float1(587, Math.cos)],
  [0x40, float1(577, Math.sin)],
  [0x44, float1(653, Math.tan)],
  [0x4c, float1(524, Math.exp)],
  [0x50, float1(789, ln)],
  [0x54, { cycles: 25, run: (core) => (core.registers[0] = compare(floatIn(core.registers[0]), floatIn(core.registers[1])) >>> 0) }],
  [0x58, float2(667, Math.atan2)],
  [0x5c, { cycles: 62, run: (core) => (core.registers[0] = floatOut(bigToFloat(int64In(core.registers[0], core.registers[1], true), 0))) }],
  [0x60, { cycles: 60, run: (core) => (core.registers[0] = floatOut(bigToFloat(int64In(core.registers[0], core.registers[1], true), core.registers[2] | 0))) }],
  [0x64, { cycles: 58, run: (core) => (core.registers[0] = floatOut(bigToFloat(int64In(core.registers[0], core.registers[1], false), 0))) }],
  [0x68, { cycles: 57, run: (core) => (core.registers[0] = floatOut(bigToFloat(int64In(core.registers[0], core.registers[1], false), core.registers[2] | 0))) }],
  [0x6c, { cycles: 54, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(floatIn(core.registers[0]), true)) }],
  [0x70, { cycles: 53, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(floatIn(core.registers[0]) * Math.pow(2, core.registers[1] | 0), true)) }],
  [0x74, { cycles: 42, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(floatIn(core.registers[0]), false)) }],
  [0x78, { cycles: 41, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(floatIn(core.registers[0]) * Math.pow(2, core.registers[1] | 0), false)) }],
  [0x7c, { cycles: 15, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(floatIn(core.registers[0]))) }],
]);

/** The double-precision table, by R Table 171: the same offsets, a double for a float, and the conversion the other way. */
const DOUBLE: ReadonlyMap<number, IRomFunction> = new Map<number, IRomFunction>([
  [0x00, double2(91, (a, b) => a + b)],
  [0x04, double2(95, (a, b) => a - b)],
  [0x08, double2(155, (a, b) => a * b)],
  [0x0c, double2(183, (a, b) => a / b)],
  [0x10, compareWithFlags(39, (core) => [doubleIn(core.registers[0], core.registers[1]), doubleIn(core.registers[2], core.registers[3])])],
  [0x14, compareWithFlags(39, (core) => [doubleIn(core.registers[0], core.registers[1]), doubleIn(core.registers[2], core.registers[3])])],
  [0x18, double1(169, sqrt)],
  [0x1c, { cycles: 75, run: (core) => (core.registers[0] = toInt32(doubleIn(core.registers[0], core.registers[1]), -0x80000000, 0x7fffffff) >>> 0) }],
  [0x20, { cycles: 74, run: (core) => (core.registers[0] = toInt32(doubleIn(core.registers[0], core.registers[1]) * Math.pow(2, core.registers[2] | 0), -0x80000000, 0x7fffffff) >>> 0) }],
  [0x24, { cycles: 63, run: (core) => (core.registers[0] = toInt32(doubleIn(core.registers[0], core.registers[1]), 0, 0xffffffff) >>> 0) }],
  [0x28, { cycles: 62, run: (core) => (core.registers[0] = toInt32(doubleIn(core.registers[0], core.registers[1]) * Math.pow(2, core.registers[2] | 0), 0, 0xffffffff) >>> 0) }],
  [0x2c, { cycles: 69, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(core.registers[0] | 0)) }],
  [0x30, { cycles: 68, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut((core.registers[0] | 0) * Math.pow(2, -(core.registers[1] | 0)))) }],
  [0x34, { cycles: 64, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(core.registers[0] >>> 0)) }],
  [0x38, { cycles: 62, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut((core.registers[0] >>> 0) * Math.pow(2, -(core.registers[1] | 0)))) }],
  [0x3c, double1(1617, Math.cos)],
  [0x40, double1(1618, Math.sin)],
  [0x44, double1(1891, Math.tan)],
  [0x4c, double1(804, Math.exp)],
  [0x50, double1(428, ln)],
  [0x54, { cycles: 39, run: (core) => (core.registers[0] = compare(doubleIn(core.registers[0], core.registers[1]), doubleIn(core.registers[2], core.registers[3])) >>> 0) }],
  [0x58, double2(2168, Math.atan2)],
  [0x5c, { cycles: 55, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(bigToDouble(int64In(core.registers[0], core.registers[1], true), 0))) }],
  [0x60, { cycles: 56, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(bigToDouble(int64In(core.registers[0], core.registers[1], true), core.registers[2] | 0))) }],
  [0x64, { cycles: 50, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(bigToDouble(int64In(core.registers[0], core.registers[1], false), 0))) }],
  [0x68, { cycles: 49, run: (core) => ([core.registers[0], core.registers[1]] = doubleOut(bigToDouble(int64In(core.registers[0], core.registers[1], false), core.registers[2] | 0))) }],
  [0x6c, { cycles: 64, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(doubleIn(core.registers[0], core.registers[1]), true)) }],
  [0x70, { cycles: 63, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(doubleIn(core.registers[0], core.registers[1]) * Math.pow(2, core.registers[2] | 0), true)) }],
  [0x74, { cycles: 53, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(doubleIn(core.registers[0], core.registers[1]), false)) }],
  [0x78, { cycles: 52, run: (core) => ([core.registers[0], core.registers[1]] = toInt64(doubleIn(core.registers[0], core.registers[1]) * Math.pow(2, core.registers[2] | 0), false)) }],
  [0x7c, { cycles: 23, run: (core) => (core.registers[0] = floatOut(doubleIn(core.registers[0], core.registers[1]))) }],
]);

/** The entries of a table of the ROM, which holds 32 addresses of functions. */
const ENTRIES = 32;

/**
 * The ROM's floating point by BaseHalf's functions: each address the ROM's tables give ('SF' and 'SD' of its table of
 * data, R Table 172), within the library's region, with the function of its offset. A call to another address of the
 * region is no function of the ROM's and is said to the log.
 */
export class RomFloats {
  private readonly functions = new Map<number, IRomFunction>();

  constructor(
    bootrom: Uint32Array,
    readonly start: number,
    readonly end: number,
    private readonly logger: Logger,
  ) {
    const bytes = new Uint8Array(bootrom.buffer, bootrom.byteOffset, bootrom.byteLength);
    const u16 = (at: number) => bytes[at] | (bytes[at + 1] << 8);
    const word = (at: number) => (u16(at) | (u16(at + 2) << 16)) >>> 0;
    const data = new Map<string, number>();
    for (let at = u16(0x16); u16(at); at += 4) {
      data.set(String.fromCharCode(bytes[at], bytes[at + 1]), u16(at + 2));
    }
    for (const [code, table] of [
      ['SF', SINGLE],
      ['SD', DOUBLE],
    ] as const) {
      const at = data.get(code);
      if (at === undefined) {
        continue;
      }
      for (let entry = 0; entry < ENTRIES; entry++) {
        const address = word(at + 4 * entry) & ~1;
        const f = table.get(entry * 4);
        if (f && address >= start && address < end && !this.functions.has(address)) {
          this.functions.set(address, f);
        }
      }
    }
  }

  /** Runs the function at an address on the core's registers; answers its cycles. */
  call(core: CortexM0Core, address: number): number {
    const f = this.functions.get(address);
    if (!f) {
      this.logger.error('ROM', `A call to ${address.toString(16)} of the floating point library, which is no function of its tables`);
      return 1;
    }
    f.run(core);
    return f.cycles;
  }
}
