/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The core's code decoded once (docs/specs/board-running.md, "How a run keeps up", D257). `executeInstruction` of
// cortex-m0-core.ts reads the halfword at the program counter through the bus and tests it against the masks of the
// instruction set one after another, at every instruction it runs. Here an instruction in a region of code that only
// changes where the chip says so, as a ROM or a flash read in place, is decoded the first time it runs, by the same tests
// in the same order, into its kind, its registers, and its constant, kept in pages by its place in the region; and running
// it does what `executeInstruction` does, line for line: the same registers, flags, and program counter by the same
// expressions, the same loads and stores through the bus in the same order with the same waits, and the same cycles. Every
// instruction that is not so, one in working memory, one the region's end would cut, a function of the ROM the chip runs
// itself, one that breaks, logs, or is no instruction of the core, and the first after the interrupts changed, is run by
// `executeInstruction` itself. A change of a region's bytes, which the chip tells, drops what was decoded from them, and
// the instruction of two halfwords that ends in them. It knows no chip: the chip gives its regions.

import type { CortexM0Core } from './cortex-m0-core.js';

/**
 * A region of code: from `from` up to `to`, the same `bytes` again and again, a power of two of at least a page, each
 * mirror at a multiple of them; the bus reads it without doing anything else, and it changes only where the chip says so.
 */
export interface ICortexM0CodeRegion {
  readonly from: number;
  readonly to: number;
  readonly bytes: number;
}

/** A page of a region: two numbers a halfword, its kind with its registers, and its constant. */
const PAGE_BITS = 10;
const PAGE_BYTES = 1 << PAGE_BITS;

interface IRegion extends ICortexM0CodeRegion {
  readonly mask: number;
  readonly pages: (Int32Array | undefined)[];
}

/** The kinds of instruction, by the names of the core's tests; 0 is a halfword not yet decoded. */
const enum K {
  First = 0, Interpret, ADCS, ADDSPReg, ADDSP, ADDS1, ADDS2, ADDSReg, ADDReg, ADR, ANDS, ASRSImm, ASRSReg, BCond, B, BICS, BL, BLX,
  BX, CMN, CMPImm, CMPReg, CPSID, CPSIE, Barrier, EORS, LDMIA, LDRImm, LDRSP, LDRLiteral, LDRReg, LDRBImm, LDRBReg, LDRHImm,
  LDRHReg, LDRSB, LDRSH, LSLSImm, LSLSReg, LSRSImm, LSRSReg, MOV, MOVS, MRS, MSR, MULS, MVNS, ORRS, POP, PUSH, REV, REV16,
  REVSH, ROR, NEGS, NOP, SBCS, SEV, STMIA, STRImm, STRSP, STRReg, STRBImm, STRBReg, STRHImm, STRHReg, SUBSP, SUBS1, SUBS2,
  SUBSReg, SVC, SXTB, SXTH, TST, UXTB, UXTH, WFE, WFI
}

const spRegister = 13;
const pcRegister = 15;

function signExtend8(value: number) {
  return (value << 24) >> 24;
}

function signExtend16(value: number) {
  return (value << 16) >> 16;
}

/** The core's `substractUpdateFlags`. */
function subtract(core: CortexM0Core, minuend: number, subtrahend: number, borrow: number) {
  const result = minuend - subtrahend - borrow;
  core.N = !!(result & 0x80000000);
  core.Z = (result & 0xffffffff) === 0;
  core.C = minuend >= subtrahend + borrow;
  core.V =
    (!!(result & 0x80000000) && !(minuend & 0x80000000) && !!(subtrahend & 0x80000000)) ||
    (!(result & 0x80000000) && !!(minuend & 0x80000000) && !(subtrahend & 0x80000000));
  return result;
}

/** The core's `addUpdateFlags`. */
function add(core: CortexM0Core, addend1: number, addend2: number, carry: number) {
  const unsignedSum = (addend1 + addend2 + carry) >>> 0;
  const signedSum = (addend1 | 0) + (addend2 | 0) + carry;
  const result = addend1 + addend2 + carry;
  core.N = !!(result & 0x80000000);
  core.Z = (result & 0xffffffff) === 0;
  core.C = result === unsignedSum ? false : true;
  core.V = (result | 0) === signedSum ? false : true;
  return result & 0xffffffff;
}

/** A kind with its registers, each of four bits. */
function kind(k: K, a = 0, b = 0, c = 0) {
  return k | (a << 8) | (b << 12) | (c << 16);
}

/**
 * Decodes the instruction at `at`, whose halfword is at `offset` of its region, by the core's tests in their order, into
 * `page` at `index`; answers its first number.
 */
function decode(core: CortexM0Core, region: IRegion, offset: number, at: number, page: Int32Array, index: number): number {
  const opcode = core.readUint16(at);
  const wideInstruction = opcode >> 12 === 0b1111 || opcode >> 11 === 0b11101;
  // The second halfword of an instruction at the region's end would be read past it.
  if (wideInstruction && offset + 2 >= region.bytes) {
    page[index] = K.Interpret;
    return K.Interpret;
  }
  const opcode2 = wideInstruction ? core.readUint16(at + 2) : 0;
  let word: number;
  let imm = 0;
  if (opcode >> 6 === 0b0100000101) {
    word = kind(K.ADCS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b10101) {
    word = kind(K.ADDSPReg, (opcode >> 8) & 0x7);
    imm = (opcode & 0xff) << 2;
  } else if (opcode >> 7 === 0b101100000) {
    word = K.ADDSP;
    imm = (opcode & 0x7f) << 2;
  } else if (opcode >> 9 === 0b0001110) {
    word = kind(K.ADDS1, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x7;
  } else if (opcode >> 11 === 0b00110) {
    word = kind(K.ADDS2, (opcode >> 8) & 0x7);
    imm = opcode & 0xff;
  } else if (opcode >> 9 === 0b0001100) {
    word = kind(K.ADDSReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 === 0b01000100) {
    word = kind(K.ADDReg, (opcode >> 3) & 0xf, ((opcode & 0x80) >> 4) | (opcode & 0x7));
  } else if (opcode >> 11 === 0b10100) {
    word = kind(K.ADR, (opcode >> 8) & 0x7);
    imm = (opcode & 0xff) << 2;
  } else if (opcode >> 6 === 0b0100000000) {
    word = kind(K.ANDS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b00010) {
    word = kind(K.ASRSImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x1f;
  } else if (opcode >> 6 === 0b0100000100) {
    word = kind(K.ASRSReg, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 12 === 0b1101 && ((opcode >> 9) & 0x7) !== 0b111) {
    let imm8 = (opcode & 0xff) << 1;
    if (imm8 & (1 << 8)) {
      imm8 = (imm8 & 0x1ff) - 0x200;
    }
    word = kind(K.BCond, (opcode >> 8) & 0xf);
    imm = imm8;
  } else if (opcode >> 11 === 0b11100) {
    let imm11 = (opcode & 0x7ff) << 1;
    if (imm11 & (1 << 11)) {
      imm11 = (imm11 & 0x7ff) - 0x800;
    }
    word = K.B;
    imm = imm11;
  } else if (opcode >> 6 === 0b0100001110) {
    word = kind(K.BICS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 === 0b10111110) {
    // BKPT, which breaks.
    word = K.Interpret;
  } else if (opcode >> 11 === 0b11110 && opcode2 >> 14 === 0b11 && ((opcode2 >> 12) & 0x1) == 1) {
    const imm11 = opcode2 & 0x7ff;
    const J2 = (opcode2 >> 11) & 0x1;
    const J1 = (opcode2 >> 13) & 0x1;
    const imm10 = opcode & 0x3ff;
    const S = (opcode >> 10) & 0x1;
    const I1 = 1 - (S ^ J1);
    const I2 = 1 - (S ^ J2);
    word = K.BL;
    imm = ((S ? 0b11111111 : 0) << 24) | ((I1 << 23) | (I2 << 22) | (imm10 << 12) | (imm11 << 1));
  } else if (opcode >> 7 === 0b010001111 && (opcode & 0x7) === 0) {
    word = kind(K.BLX, (opcode >> 3) & 0xf);
  } else if (opcode >> 7 === 0b010001110 && (opcode & 0x7) === 0) {
    word = kind(K.BX, (opcode >> 3) & 0xf);
  } else if (opcode >> 6 === 0b0100001011) {
    word = kind(K.CMN, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b00101) {
    word = kind(K.CMPImm, (opcode >> 8) & 0x7);
    imm = opcode & 0xff;
  } else if (opcode >> 6 === 0b0100001010) {
    word = kind(K.CMPReg, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 === 0b01000101) {
    word = kind(K.CMPReg, (opcode >> 3) & 0xf, ((opcode >> 4) & 0x8) | (opcode & 0x7));
  } else if (opcode === 0xb672) {
    word = K.CPSID;
  } else if (opcode === 0xb662) {
    word = K.CPSIE;
  } else if (opcode === 0xf3bf && (opcode2 & 0xfff0) === 0x8f50) {
    word = K.Barrier;
  } else if (opcode === 0xf3bf && (opcode2 & 0xfff0) === 0x8f40) {
    word = K.Barrier;
  } else if (opcode >> 6 === 0b0100000001) {
    word = kind(K.EORS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode === 0xf3bf && (opcode2 & 0xfff0) === 0x8f60) {
    word = K.Barrier;
  } else if (opcode >> 11 === 0b11001) {
    word = kind(K.LDMIA, (opcode >> 8) & 0x7);
    imm = opcode & 0xff;
  } else if (opcode >> 11 === 0b01101) {
    word = kind(K.LDRImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = ((opcode >> 6) & 0x1f) << 2;
  } else if (opcode >> 11 === 0b10011) {
    word = kind(K.LDRSP, (opcode >> 8) & 0x7);
    imm = (opcode & 0xff) << 2;
  } else if (opcode >> 11 === 0b01001) {
    word = kind(K.LDRLiteral, (opcode >> 8) & 7);
    imm = (opcode & 0xff) << 2;
  } else if (opcode >> 9 === 0b0101100) {
    word = kind(K.LDRReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b01111) {
    word = kind(K.LDRBImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x1f;
  } else if (opcode >> 9 === 0b0101110) {
    word = kind(K.LDRBReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b10001) {
    word = kind(K.LDRHImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = ((opcode >> 6) & 0x1f) << 1;
  } else if (opcode >> 9 === 0b0101101) {
    word = kind(K.LDRHReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 9 === 0b0101011) {
    word = kind(K.LDRSB, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 9 === 0b0101111) {
    word = kind(K.LDRSH, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b00000) {
    word = kind(K.LSLSImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x1f;
  } else if (opcode >> 6 === 0b0100000010) {
    word = kind(K.LSLSReg, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b00001) {
    word = kind(K.LSRSImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x1f;
  } else if (opcode >> 6 === 0b0100000011) {
    word = kind(K.LSRSReg, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 === 0b01000110) {
    word = kind(K.MOV, (opcode >> 3) & 0xf, ((opcode >> 4) & 0x8) | (opcode & 0x7));
  } else if (opcode >> 11 === 0b00100) {
    word = kind(K.MOVS, (opcode >> 8) & 7);
    imm = opcode & 0xff;
  } else if (opcode === 0b1111001111101111 && opcode2 >> 12 == 0b1000) {
    word = kind(K.MRS, (opcode2 >> 8) & 0xf);
    imm = opcode2 & 0xff;
  } else if (opcode >> 4 === 0b111100111000 && opcode2 >> 8 == 0b10001000) {
    word = kind(K.MSR, opcode & 0xf);
    imm = opcode2 & 0xff;
  } else if (opcode >> 6 === 0b0100001101) {
    word = kind(K.MULS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b0100001111) {
    word = kind(K.MVNS, (opcode >> 3) & 7, opcode & 7);
  } else if (opcode >> 6 === 0b0100001100) {
    word = kind(K.ORRS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 9 === 0b1011110) {
    word = K.POP;
    imm = opcode & 0x1ff;
  } else if (opcode >> 9 === 0b1011010) {
    word = K.PUSH;
    imm = opcode & 0x1ff;
  } else if (opcode >> 6 === 0b1011101000) {
    word = kind(K.REV, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b1011101001) {
    word = kind(K.REV16, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b1011101011) {
    word = kind(K.REVSH, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b0100000111) {
    word = kind(K.ROR, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b0100001001) {
    word = kind(K.NEGS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode === 0b1011111100000000) {
    word = K.NOP;
  } else if (opcode >> 6 === 0b0100000110) {
    word = kind(K.SBCS, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode === 0b1011111101000000) {
    word = K.SEV;
  } else if (opcode >> 11 === 0b11000) {
    word = kind(K.STMIA, (opcode >> 8) & 0x7);
    imm = opcode & 0xff;
  } else if (opcode >> 11 === 0b01100) {
    word = kind(K.STRImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = ((opcode >> 6) & 0x1f) << 2;
  } else if (opcode >> 11 === 0b10010) {
    word = kind(K.STRSP, (opcode >> 8) & 0x7);
    imm = (opcode & 0xff) << 2;
  } else if (opcode >> 9 === 0b0101000) {
    word = kind(K.STRReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b01110) {
    word = kind(K.STRBImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x1f;
  } else if (opcode >> 9 === 0b0101010) {
    word = kind(K.STRBReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 11 === 0b10000) {
    word = kind(K.STRHImm, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = ((opcode >> 6) & 0x1f) << 1;
  } else if (opcode >> 9 === 0b0101001) {
    word = kind(K.STRHReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 7 === 0b101100001) {
    word = K.SUBSP;
    imm = (opcode & 0x7f) << 2;
  } else if (opcode >> 9 === 0b0001111) {
    word = kind(K.SUBS1, (opcode >> 3) & 0x7, opcode & 0x7);
    imm = (opcode >> 6) & 0x7;
  } else if (opcode >> 11 === 0b00111) {
    word = kind(K.SUBS2, (opcode >> 8) & 0x7);
    imm = opcode & 0xff;
  } else if (opcode >> 9 === 0b0001101) {
    word = kind(K.SUBSReg, (opcode >> 6) & 0x7, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 === 0b11011111) {
    word = K.SVC;
  } else if (opcode >> 6 === 0b1011001001) {
    word = kind(K.SXTB, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 === 0b1011001000) {
    word = kind(K.SXTH, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 == 0b0100001000) {
    word = kind(K.TST, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 8 == 0b11011110 || (opcode >> 4 === 0b111101111111 && opcode2 >> 12 === 0b1010)) {
    // UDF, of either encoding, which breaks.
    word = K.Interpret;
  } else if (opcode >> 6 == 0b1011001011) {
    word = kind(K.UXTB, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode >> 6 == 0b1011001010) {
    word = kind(K.UXTH, (opcode >> 3) & 0x7, opcode & 0x7);
  } else if (opcode === 0b1011111100100000) {
    word = K.WFE;
  } else if (opcode === 0b1011111100110000) {
    word = K.WFI;
  } else {
    // YIELD, which logs, and what is no instruction of the core, which it logs too.
    word = K.Interpret;
  }
  page[index] = word;
  page[index + 1] = imm;
  return word;
}

/** The code of a core decoded once, in the regions its chip gives. */
export class CortexM0Code {
  private readonly regions: IRegion[];
  /** The addresses of the page last run, from `pageFrom` up to `pageTo`, its region, and the page. */
  private pageFrom = 0;
  private pageTo = 0;
  private pageRegion: IRegion | undefined;
  private page: Int32Array | undefined;

  constructor(
    readonly core: CortexM0Core,
    regions: readonly ICortexM0CodeRegion[],
  ) {
    if (regions.some((region) => region.bytes < PAGE_BYTES || region.bytes & (region.bytes - 1))) {
      throw new Error(`A region of code is a power of two of at least ${PAGE_BYTES} bytes.`);
    }
    this.regions = regions.map((region) => ({
      ...region,
      mask: region.bytes - 1,
      pages: new Array<Int32Array | undefined>(Math.ceil(region.bytes / PAGE_BYTES)).fill(undefined),
    }));
  }

  /** The bytes of a region from offset `from` up to `to` changed: what was decoded from them is decoded again. */
  changed(region: number, from: number, to: number) {
    const { pages } = this.regions[region];
    // The instruction of two halfwords that ends in the first of them.
    let offset = Math.max(0, (from & ~1) - 2);
    while (offset < to) {
      const number = offset >>> PAGE_BITS;
      const start = number << PAGE_BITS;
      const end = Math.min(to, start + PAGE_BYTES);
      const page = pages[number];
      if (page !== undefined) {
        if (offset === start && end === start + PAGE_BYTES) {
          pages[number] = undefined;
          if (page === this.page) {
            this.pageTo = 0;
            this.page = undefined;
          }
        } else {
          for (let at = offset; at < end; at += 2) {
            page[(at & (PAGE_BYTES - 1)) & ~1] = 0;
          }
        }
      }
      offset = end;
    }
  }

  /** The page of the region that holds `address`, made if there is none, as the page last run; none outside the regions. */
  private find(address: number): Int32Array | undefined {
    const { regions } = this;
    for (let i = 0; i < regions.length; i++) {
      const region = regions[i];
      if (address >= region.from && address < region.to) {
        const offset = (address - region.from) & region.mask;
        const number = offset >>> PAGE_BITS;
        let page = region.pages[number];
        if (page === undefined) {
          page = region.pages[number] = new Int32Array(PAGE_BYTES);
        }
        this.pageFrom = address - (offset & (PAGE_BYTES - 1));
        this.pageTo = this.pageFrom + PAGE_BYTES;
        this.pageRegion = region;
        this.page = page;
        return page;
      }
    }
    return undefined;
  }

  /** Runs the instruction at the program counter as `executeInstruction` runs it, and answers its cycles. */
  execute(): number {
    const { core } = this;
    if (core.interruptsUpdated) {
      return core.executeInstruction();
    }
    const registers = core.registers;
    const opcodePC = registers[pcRegister] & ~1;
    if (opcodePC < core.romCallEnd && opcodePC >= core.romCallStart && core.onRomCall) {
      return core.executeInstruction();
    }
    let page = this.page;
    // Two numbers a halfword: the halfword's offset in its page is the index of the first.
    let index = opcodePC - this.pageFrom;
    if (page === undefined || opcodePC < this.pageFrom || opcodePC >= this.pageTo) {
      page = this.find(opcodePC);
      if (page === undefined) {
        return core.executeInstruction();
      }
      index = opcodePC - this.pageFrom;
    }
    let word = page[index];
    if (word === K.First) {
      const region = this.pageRegion!;
      word = decode(core, region, (opcodePC - region.from) & region.mask, opcodePC, page, index);
    }
    const k: K = word & 0xff;
    if (k === K.Interpret) {
      return core.executeInstruction();
    }
    const a = (word >> 8) & 0xf;
    const b = (word >> 12) & 0xf;
    const c = (word >> 16) & 0xf;
    const imm = page[index + 1];
    registers[pcRegister] += 2;
    let deltaCycles = 1;
    switch (k) {
      case K.ADCS:
        registers[b] = add(core, registers[b], registers[a], core.C ? 1 : 0);
        break;
      case K.ADDSPReg:
        registers[a] = core.SP + imm;
        break;
      case K.ADDSP:
        core.SP += imm;
        break;
      case K.ADDS1:
        registers[b] = add(core, registers[a], imm, 0);
        break;
      case K.ADDS2:
        registers[a] = add(core, registers[a], imm, 0);
        break;
      case K.ADDSReg:
        registers[c] = add(core, registers[b], registers[a], 0);
        break;
      case K.ADDReg: {
        const Rm = a;
        const Rdn = b;
        const leftValue = Rdn === pcRegister ? core.PC + 2 : registers[Rdn];
        const rightValue = Rm === pcRegister ? core.PC + 2 : registers[Rm];
        const result = leftValue + rightValue;
        if (Rdn !== spRegister && Rdn !== pcRegister) {
          registers[Rdn] = result;
        } else if (Rdn === pcRegister) {
          registers[Rdn] = result & ~0x1;
          deltaCycles++;
        } else if (Rdn === spRegister) {
          registers[Rdn] = result & ~0x3;
        }
        break;
      }
      case K.ADR:
        registers[a] = (opcodePC & 0xfffffffc) + 4 + imm;
        break;
      case K.ANDS: {
        const result = registers[b] & registers[a];
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = (result & 0xffffffff) === 0;
        break;
      }
      case K.ASRSImm: {
        const input = registers[a];
        const shiftN = imm ? imm : 32;
        const result = shiftN < 32 ? input >> shiftN : (input & 0x80000000) >> 31;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = (result & 0xffffffff) === 0;
        core.C = input & (1 << (shiftN - 1)) ? true : false;
        break;
      }
      case K.ASRSReg: {
        const input = registers[b];
        const shiftN = (registers[a] & 0xff) < 32 ? registers[a] & 0xff : 32;
        const result = shiftN < 32 ? input >> shiftN : (input & 0x80000000) >> 31;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = (result & 0xffffffff) === 0;
        core.C = shiftN ? !!(input & (1 << (shiftN - 1))) : core.C;
        break;
      }
      case K.BCond:
        if (core.checkCondition(a)) {
          core.PC += imm + 2;
          deltaCycles++;
        }
        break;
      case K.B:
        core.PC += imm + 2;
        deltaCycles++;
        break;
      case K.BICS: {
        const result = (registers[b] &= ~registers[a]);
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        break;
      }
      case K.BL:
        core.LR = (core.PC + 2) | 0x1;
        core.PC += 2 + imm;
        deltaCycles += 2;
        core.blTaken(core, false);
        break;
      case K.BLX:
        core.LR = core.PC | 0x1;
        core.PC = registers[a] & ~1;
        deltaCycles++;
        core.blTaken(core, true);
        break;
      case K.BX:
        core.BXWritePC(registers[a]);
        deltaCycles++;
        break;
      case K.CMN:
        add(core, registers[b], registers[a], 0);
        break;
      case K.CMPImm:
        subtract(core, registers[a], imm, 0);
        break;
      case K.CMPReg:
        subtract(core, registers[b], registers[a], 0);
        break;
      case K.CPSID:
        core.PM = true;
        break;
      case K.CPSIE:
        core.PM = false;
        core.interruptsUpdated = true;
        break;
      case K.Barrier:
        core.PC += 2;
        deltaCycles += 2;
        break;
      case K.EORS: {
        const result = registers[a] ^ registers[b];
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        break;
      }
      case K.LDMIA: {
        const Rn = a;
        let address = registers[Rn];
        for (let i = 0; i < 8; i++) {
          if (imm & (1 << i)) {
            registers[i] = core.readUint32(address);
            address += 4;
            deltaCycles++;
          }
        }
        if (!(imm & (1 << Rn))) {
          registers[Rn] = address;
        }
        break;
      }
      case K.LDRImm: {
        const addr = registers[a] + imm;
        deltaCycles += core.cyclesIO(addr);
        registers[b] = core.readUint32(addr);
        break;
      }
      case K.LDRSP: {
        const addr = core.SP + imm;
        deltaCycles += core.cyclesIO(addr);
        registers[a] = core.readUint32(addr);
        break;
      }
      case K.LDRLiteral: {
        const nextPC = core.PC + 2;
        const addr = (nextPC & 0xfffffffc) + imm;
        deltaCycles += core.cyclesIO(addr);
        registers[a] = core.readUint32(addr);
        break;
      }
      case K.LDRReg: {
        const addr = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(addr);
        registers[c] = core.readUint32(addr);
        break;
      }
      case K.LDRBImm: {
        const addr = registers[a] + imm;
        deltaCycles += core.cyclesIO(addr);
        registers[b] = core.readUint8(addr);
        break;
      }
      case K.LDRBReg: {
        const addr = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(addr);
        registers[c] = core.readUint8(addr);
        break;
      }
      case K.LDRHImm: {
        const addr = registers[a] + imm;
        deltaCycles += core.cyclesIO(addr);
        registers[b] = core.readUint16(addr);
        break;
      }
      case K.LDRHReg: {
        const addr = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(addr);
        registers[c] = core.readUint16(addr);
        break;
      }
      case K.LDRSB: {
        const addr = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(addr);
        registers[c] = signExtend8(core.readUint8(addr));
        break;
      }
      case K.LDRSH: {
        const addr = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(addr);
        registers[c] = signExtend16(core.readUint16(addr));
        break;
      }
      case K.LSLSImm: {
        const input = registers[a];
        const result = input << imm;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        core.C = imm ? !!(input & (1 << (32 - imm))) : core.C;
        break;
      }
      case K.LSLSReg: {
        const input = registers[b];
        const shiftCount = registers[a] & 0xff;
        const result = shiftCount >= 32 ? 0 : input << shiftCount;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        core.C = shiftCount ? shiftCount <= 32 && !!(input & (1 << (32 - shiftCount))) : core.C;
        break;
      }
      case K.LSRSImm: {
        const input = registers[a];
        const result = imm ? input >>> imm : 0;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        core.C = !!((input >>> (imm ? imm - 1 : 31)) & 0x1);
        break;
      }
      case K.LSRSReg: {
        const shiftAmount = registers[a] & 0xff;
        const input = registers[b];
        const result = shiftAmount < 32 ? input >>> shiftAmount : 0;
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        core.C = shiftAmount ? shiftAmount <= 32 && !!((input >>> (shiftAmount - 1)) & 0x1) : core.C;
        break;
      }
      case K.MOV: {
        const Rm = a;
        const Rd = b;
        let value = Rm === pcRegister ? core.PC + 2 : registers[Rm];
        if (Rd === pcRegister) {
          deltaCycles++;
          value &= ~1;
        } else if (Rd === spRegister) {
          value &= ~3;
        }
        registers[Rd] = value;
        break;
      }
      case K.MOVS:
        registers[a] = imm;
        core.N = !!(imm & 0x80000000);
        core.Z = imm === 0;
        break;
      case K.MRS:
        registers[a] = core.readSpecialRegister(imm);
        core.PC += 2;
        deltaCycles += 2;
        break;
      case K.MSR:
        core.writeSpecialRegister(imm, registers[a]);
        core.PC += 2;
        deltaCycles += 2;
        break;
      case K.MULS: {
        const result = Math.imul(registers[a], registers[b]);
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = (result & 0xffffffff) === 0;
        break;
      }
      case K.MVNS: {
        const result = ~registers[a];
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        break;
      }
      case K.ORRS: {
        const result = registers[b] | registers[a];
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = (result & 0xffffffff) === 0;
        break;
      }
      case K.POP: {
        const P = (imm >> 8) & 1;
        let address = core.SP;
        for (let i = 0; i <= 7; i++) {
          if (imm & (1 << i)) {
            registers[i] = core.readUint32(address);
            address += 4;
            deltaCycles++;
          }
        }
        if (P) {
          core.SP = address + 4;
          core.BXWritePC(core.readUint32(address));
          deltaCycles += 2;
        } else {
          core.SP = address;
        }
        break;
      }
      case K.PUSH: {
        let bitCount = 0;
        for (let i = 0; i <= 8; i++) {
          if (imm & (1 << i)) {
            bitCount++;
          }
        }
        let address = core.SP - 4 * bitCount;
        for (let i = 0; i <= 7; i++) {
          if (imm & (1 << i)) {
            core.writeUint32(address, registers[i]);
            deltaCycles++;
            address += 4;
          }
        }
        if (imm & (1 << 8)) {
          core.writeUint32(address, registers[14]);
        }
        core.SP -= 4 * bitCount;
        break;
      }
      case K.REV: {
        const input = registers[a];
        registers[b] =
          ((input & 0xff) << 24) |
          (((input >> 8) & 0xff) << 16) |
          (((input >> 16) & 0xff) << 8) |
          ((input >> 24) & 0xff);
        break;
      }
      case K.REV16: {
        const input = registers[a];
        registers[b] =
          (((input >> 16) & 0xff) << 24) |
          (((input >> 24) & 0xff) << 16) |
          ((input & 0xff) << 8) |
          ((input >> 8) & 0xff);
        break;
      }
      case K.REVSH: {
        const input = registers[a];
        registers[b] = signExtend16(((input & 0xff) << 8) | ((input >> 8) & 0xff));
        break;
      }
      case K.ROR: {
        const input = registers[b];
        const shiftN = registers[a] & 0xff;
        const shift = shiftN % 32;
        const result = (input >>> shift) | (input << (32 - shift));
        registers[b] = result;
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        core.C = shiftN ? !!(result & 0x80000000) : core.C;
        break;
      }
      case K.NEGS:
        registers[b] = subtract(core, 0, registers[a], 0);
        break;
      case K.NOP:
        break;
      case K.SBCS:
        registers[b] = subtract(core, registers[b], registers[a], core.C ? 0 : 1);
        break;
      case K.SEV:
        core.eventRegistered = true;
        break;
      case K.STMIA: {
        const Rn = a;
        let address = registers[Rn];
        for (let i = 0; i < 8; i++) {
          if (imm & (1 << i)) {
            core.writeUint32(address, registers[i]);
            address += 4;
            deltaCycles++;
          }
        }
        if (!(imm & (1 << Rn))) {
          registers[Rn] = address;
        }
        break;
      }
      case K.STRImm: {
        const address = registers[a] + imm;
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint32(address, registers[b]);
        break;
      }
      case K.STRSP: {
        const address = core.SP + imm;
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint32(address, registers[a]);
        break;
      }
      case K.STRReg: {
        const address = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint32(address, registers[c]);
        break;
      }
      case K.STRBImm: {
        const address = registers[a] + imm;
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint8(address, registers[b]);
        break;
      }
      case K.STRBReg: {
        const address = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint8(address, registers[c]);
        break;
      }
      case K.STRHImm: {
        const address = registers[a] + imm;
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint16(address, registers[b]);
        break;
      }
      case K.STRHReg: {
        const address = registers[a] + registers[b];
        deltaCycles += core.cyclesIO(address, true);
        core.writeUint16(address, registers[c]);
        break;
      }
      case K.SUBSP:
        core.SP -= imm;
        break;
      case K.SUBS1:
        registers[b] = subtract(core, registers[a], imm, 0);
        break;
      case K.SUBS2:
        registers[a] = subtract(core, registers[a], imm, 0);
        break;
      case K.SUBSReg:
        registers[c] = subtract(core, registers[b], registers[a], 0);
        break;
      case K.SVC:
        core.pendingSVCall = true;
        core.interruptsUpdated = true;
        break;
      case K.SXTB:
        registers[b] = signExtend8(registers[a]);
        break;
      case K.SXTH:
        registers[b] = signExtend16(registers[a]);
        break;
      case K.TST: {
        const result = registers[b] & registers[a];
        core.N = !!(result & 0x80000000);
        core.Z = result === 0;
        break;
      }
      case K.UXTB:
        registers[b] = registers[a] & 0xff;
        break;
      case K.UXTH:
        registers[b] = registers[a] & 0xffff;
        break;
      case K.WFE:
        deltaCycles++;
        if (core.eventRegistered) {
          core.eventRegistered = false;
        } else {
          core.waiting = true;
        }
        break;
      case K.WFI:
        deltaCycles++;
        core.waiting = true;
        break;
    }
    core.cycles += deltaCycles;
    return deltaCycles;
  }
}
