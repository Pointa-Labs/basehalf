# The RP2040's code

This folder is BaseHalf's own code of the RP2040 that a board runs
([docs/specs/board-running.md](../../../../docs/specs/board-running.md), "The
RP2040" and "The engine and what ships", D208). It was taken from rp2040js,
Uri Shaked's emulator of the chip in TypeScript, under the MIT licence in
`LICENSE`, and from then on it is BaseHalf's to change: a change the chip
needs is a change of this code. `../boardRp2040.ts` is the adapter that
makes the chip for a board's run, as `../boardChip.ts` is avr8js's for the
AVR chips.

## What is pinned

| | |
| --- | --- |
| rp2040js | 1.4.3, from npm's `rp2040js` 1.4.3, whose `gitHead` is the commit of the tag `v1.4.3` of its repository, `a4068f7b65aafd313a9bf41c1256252f7a0df0c6`: its `src/` and `demo/bootrom.ts`, taken on 2026-12-01. |
| The boot ROM | `rp2040/bootrom.ts`: the RP2040's boot ROM, revision B1, as rp2040js 1.4.3 holds it, built from Raspberry Pi Ltd's `pico-bootrom` at commit `00a4a19114195e20fb817bdfbca1165e157eef37`, under the BSD 3-clause licence in `rp2040/BOOTROM-LICENSE`, without its floating point library (below). |

## Where it lives, and why here

Rapier is kept as patches against a pinned commit and built by
`build/basehalf/rapier/` (D201), because its sources are 64 MB of Rust and its
crates, against which BaseHalf's changes are a few files. What was taken of
rp2040js is some 10,000 lines of TypeScript that the board engine's bundle
compiles with its own source, and BaseHalf changed its core's bus, its SSI,
its UART, its I2C's abort, its PIO's steps, its logger, and its chip's
assembly, and in D212 its watchdog, its clock, and its USB controller: a
patch of each would be most of the file. So the code is here, in
rp2040js's style of two spaces, and each file BaseHalf changed says so at its
top, with what changed; a file without such a line is rp2040js's as it was.
BaseHalf's own files here (`armv6m/cortex-m0-decoded.ts`,
`rp2040/description.ts`, `rp2040/rom-floats.ts`, `blocks/qspi-flash.ts`,
`blocks/vreg.ts`, `blocks/usb/host.ts`) carry BaseHalf's header. The folder
is left out of the checks of the repository's style (indentation, headers,
ESLint, and the formatter, `build/filters.ts` and `.eslint-ignore`) and is
type-checked with the engine (`npx tsc -p
extensions/basehalf/board-engine-src`), which asks `useDefineForClassFields:
false` for rp2040js's fields.

## What is where

| Folder | What it is |
| --- | --- |
| `armv6m/` | The ARMv6-M core, the Cortex-M0+: `cortex-m0-core.ts`, its instructions with their cycles and its exceptions; `cortex-m0-decoded.ts`, BaseHalf's, which runs the instructions of the regions of code a chip gives it (its ROM and its flash read in place) decoded once, as `cortex-m0-core.ts` runs them, and decodes again what the chip says changed (D257); and `ppb.ts`, its private peripheral bus (the NVIC, SysTick, and the system control block). It reaches memory through the bus a chip gives it (`IArmv6mBus`), with the chip's number of interrupts and the wait of each place of its map, and knows no RP2040: the next chip of this core takes it as it is. |
| `blocks/` | The RP2040's peripheral blocks, each the code of its registers and what it does: UART, I2C, SPI, PWM, ADC, timer, SIO, pads, the banks of IO, clocks, PLL, crystal oscillator, DMA, PIO, USB, watchdog, RTC, SSI, and the rest; BaseHalf's flash on the QSPI pins (`qspi-flash.ts`) and the regulator and chip reset (`vreg.ts`); and BaseHalf's own host of the USB device (`usb/host.ts`, D212), which enumerates it in a host's time, reads its descriptors, opens its CDC port, and polls its HID interfaces. |
| `rp2040/` | The RP2040: `description.ts`, the chip as data (its memory map with the wait of each place, which block is at which address with its interrupt and DMA requests, its pins and the functions of each, its pads at reset, and its clocks at reset, by R, Raspberry Pi Ltd's RP2040 Datasheet, release 13); `irq.ts`, the numbers of its interrupts; `rp2040.ts`, the chip assembled from them; `bootrom.ts`, its boot ROM; and `rom-floats.ts`, BaseHalf's floating point in the ROM's tables. |
| `clock/` | The clock that counts the chip's time in nanoseconds, with its alarms, which says when the next is due. |
| `utils/` | Bits, FIFOs, the 32-bit timer, and the logger, which keeps messages and prints none. |

Not taken from rp2040js: its server for a debugger (`src/gdb/`), its runner
(`src/simulator.ts`) and its index, its mock clock and its helper of time,
the assemblers its tests use, its demos but the boot ROM, and its tests,
which BaseHalf's replace
(`src/vs/platform/basehalfBoards/test/node/basehalfBoardRp2040Running.test.ts`
and `basehalfBoardUsbRunning.test.ts`). Its host of a CDC port
(`src/usb/cdc.ts`, with `src/usb/setup.ts` and `src/usb/interfaces.ts`) was
taken in D208 and left in D212, when BaseHalf's own host took its place.

## The boot ROM's floating point library

The boot ROM's sources are under the BSD 3-clause licence except two files,
`bootrom/mufplib.S` and `bootrom/mufplib-double.S`, its single- and
double-precision floating point, which their headers license for use on an
RP2040 device alone or under the GPL version 2. Neither is in the
[dependency policy](../../../../docs/dependency-policy.md), and a run of a
board is not an RP2040 device. So the ROM's bytes from its library's start
to its end, which the ROM's own table gives (`FS`, 0x2758, to `DE`, 0x3dac),
are 0 in `bootrom.ts`, and `rom-floats.ts` runs in their place: a call to an
address of the ROM's single- or double-precision table runs BaseHalf's
function of that entry, by R section 2.8.3.2, Tables 170 and 171.

## Taking a later rp2040js

Compare each file with the file of rp2040js 1.4.3 it came from (a changed
file's first line names it; an unchanged one has its name), take what the
later version changed into the file here, and keep BaseHalf's changes; a
change of the core's instructions is made in `armv6m/cortex-m0-decoded.ts`
too, test by test. Then run the tests of the RP2040 and the board steps,
which step the decoded code beside the core's own.
