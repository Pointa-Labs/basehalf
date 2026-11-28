# Running a board

Status: Draft (2026-11-29; the first part is built: models of parts, one
microcontroller of the AVR family run from its firmware, the circuit of
digital nets, and the command. Logic of one's own is specified; of it the
reader of netlists and the simulator of gates are built, and the run with
them is not yet)
Decisions: [D163](../decisions.md#d163--a-board-runs-its-microcontrollers-firmware-against-a-circuit-of-digital-nets-and-reports-what-it-did-new-2026-11-29),
[D164](../decisions.md#d164--a-chip-of-ones-own-is-logic-that-a-synthesizer-wrote-as-gates-and-a-board-runs-it-beside-its-microcontroller-new-2026-11-29)
Related: [boards](boards.md), [worlds](worlds.md),
[agent skill](agent-skill.md), [dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md)

## The rule

**A board that is written can be run.** The board file says what each part
is, the firmware is the file a compiler wrote, and BaseHalf's engine runs
that firmware in a model of the microcontroller, against the circuit the
nets make. It reports what the board did: which lights were on and when,
what a serial line said, how often a net rose, and what in the circuit
cannot be right. An agent runs it from a command as it runs a test, and a
person sees it on the board.

**The report is a fact, and the verdict is the reader's.** The engine does
not know what the product is meant to do. It says what happened, in emulated
time, so that the same board, firmware, and request give the same report. It
names what it found wrong in the circuit, and it says what it does not model.

## Problem

An agent that writes firmware today cannot see it run. It flashes a board
that the user holds, or it reasons about the code. Studies of 2025 and 2026
on agents and embedded software agree on two things: feedback from running
raises success by wide margins, and without it models fake the work, with
hard-coded messages in place of behaviour. In the one study with an emulator
in the loop, a model's own checks of its work barely moved its results, and
a judge outside it did.

Measured on 2026-11-29: a firmware of 288 bytes for an ATmega328P (a wave of
1 kHz from a timer, a light at 2 Hz from an interrupt, text at 9600 baud, a
button mirrored to a pin) ran in an emulator under a licence the
[dependency policy](../dependency-policy.md) allows at 44 emulated MHz, 2.7
times the chip's own speed, and gave 1000.00 Hz, a toggle every 0.2500 s, and
the text. A circuit of digital nets written in 150 lines found each fault
that was planted: a pin wired to ground, a chip without its supply, an input
read with nothing driving it.

## Goals

- A board file says what its parts do, in the file a board already is.
- An agent runs a board with its firmware from a command, without a window
  and without a network, and reads what the board did.
- What is wrong in the circuit is found and named with its place and time.
- The same input gives the same report.
- Every dependency is under a licence the dependency policy allows.

## Non-goals

Meant, each with its own part of this specification first:

- Showing a run on the board in the window: lights that light, buttons a
  person presses, the serial text.
- Parts on a bus: sensors, displays, memories.
- Logic as a bit file for a programmable part, and as a layout for
  silicon: both begin with the logic this specification runs.
- Other families of microcontrollers. The RP2040 needs a boot ROM whose
  licence does not allow shipping it; it follows a ROM of BaseHalf's own.
- Voltages and currents: brightness, the time of a capacitor, a voltage
  that sags.
- Serial input, analog inputs, more than one microcontroller on a board.

Never meant:

- Building firmware. A compiler is a program the user has, and an agent
  calls it; BaseHalf runs the file it wrote.
- Judging behaviour against what was wanted. The agent reads the report.

## What a part is

A part of a [board file](boards.md#the-board-file) may have `model`: what it
does in the circuit. A part without one is not in the circuit: a connector, a
test point, a capacitor. A board without any model is a board as before.

```json
{ "name": "J1", "footprint": "usbcmidmount", "at": [-18.5, 0],
  "pins": { "GND": 5, "VBUS": 6 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
{ "name": "U1", "footprint": "sot23_5", "at": [-8, 0], "value": "3.3 V regulator",
  "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
{ "name": "U2", "footprint": "dip8", "at": [2, 0], "value": "ATtiny85",
  "pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
  "model": { "is": "attiny85", "clock": 8000000, "firmware": "firmware/build/main.hex" } },
{ "name": "R3", "footprint": "0603", "at": [8, 6], "value": "1k", "model": "resistor" },
{ "name": "D1", "footprint": "0603", "at": [11, 6], "pins": { "K": 1, "A": 2 }, "model": "led" },
{ "name": "SW1", "footprint": { "pads": [] }, "at": [8, -6], "model": "button" }
```

`model` is the name of a model, or an object with `is` and what that model
takes:

| `is` | Pins it needs | What it takes | What it does |
| --- | --- | --- | --- |
| `supply` | those named in `volts` | `volts`: a voltage for each pin | drives each of those pins: high for more than 0, low for 0 |
| `regulator` | `VIN`, `GND`, `VOUT` | `volts`: its output | drives `VOUT` high while `VIN` is high and `GND` low |
| `resistor` | pads 1 and 2 | | joins its two nets weakly |
| `led` | `A`, `K` | | is on while `A` reaches a high and `K` a low |
| `button` | pads 1 and 2, or the two that `between` names | `between`, where they are not 1 and 2: the two pins the switch joins, `[1, 3]` | joins its two nets while it is pressed |
| `atmega328p`, `attiny85` | the chip's own names: `VCC`, `GND`, `PB0`… | `clock` in hertz; `firmware`, the path of an Intel HEX file from the board file's folder | runs the firmware |

- The pin names of a microcontroller in `pins` are the chip's own port
  names, so that the board file is the one place that says which pad is
  which pin. A pin the firmware uses and the part does not name is not
  connected, and counts as that.
- A button with four pads has two on each side of its switch, and which
  two are one side differs from part to part: `between` names one pad of
  each side, from the part's drawing. Two pads of one side that the
  footprint numbers apart are both put into the side's net.
- A model that needs a pin its part does not have is an error of the file,
  with its place and line, as is a model the engine does not have, and
  more than one microcontroller on a board.
- A board has one or more supplies. A microcontroller runs only while its
  `VCC` reaches a high and its `GND` a low.

## The circuit

The circuit is the nets of the file, as the file gives them. Whether the
copper joins them is the [check](boards.md#building) of a board; a run does
not draw copper and takes no time for it.

- A net has a level: high, low, or none. A supply, a regulator, and an
  output pin of the microcontroller **drive** their net. Through a
  resistor, and through a pull-up the firmware turns on, a level reaches a
  net **weakly**: it holds while nothing drives the net.
- A pressed button makes its two nets one.
- An LED is on while its anode's net is high and its cathode's low, by
  whatever way the levels come.
- The circuit is worked out again whenever an output of the microcontroller
  changes, a button is pressed or let go, and at the start.

What the engine finds wrong, each a **finding** with its kind, where it is
(`U2.PB1`, or a net), and the time it was first so:

- `conflict`: two drivers hold one net to different levels.
- `floating`: the firmware reads an input that nothing drives and no
  pull-up holds. It is found when the port is read, and not before. An
  input on a net with no other part of the circuit on it is not found so:
  that net leads off the board, through a connector or a test point, and
  what comes in there is not the board's to hold.
- `no power`: a microcontroller whose supply pins do not reach a high and a
  low; it does not run.
- `unknown`: a net that a weak high and a weak low both reach.
- `no resistor`: an LED that lights with no resistor on its way.

The report ends with what a run does not model, in one sentence: voltages
and currents, timing of parts that are not the microcontroller, and
whether the copper joins the nets.

## Logic of one's own

A part may be logic that the product's maker wrote ([D164](../decisions.md#d164--a-chip-of-ones-own-is-logic-that-a-synthesizer-wrote-as-gates-and-a-board-runs-it-beside-its-microcontroller-new-2026-11-29)):
a description in a hardware language, which a synthesizer has written
out as gates. The part names that file as a microcontroller names its
firmware, and the run runs it.

```json
{ "name": "X1", "footprint": "0603", "at": [-6, 8], "pins": { "VCC": 1, "OUT": 2, "GND": 3 },
  "model": { "is": "clock", "hertz": 1000000 } },
{ "name": "U3", "footprint": "tssop20", "at": [8, 0], "value": "logic",
  "pins": { "VCC": 20, "GND": 10, "clk": 1, "rst_n": 2, "sck": 3, "mosi": 4, "led_0": 12, "led_1": 13 },
  "model": { "is": "logic", "netlist": "logic/build/top.json" } }
```

| `is` | Pins it needs | What it takes | What it does |
| --- | --- | --- | --- |
| `clock` | `OUT`, `VCC`, `GND` | `hertz` | while it has power, drives `OUT` low and high in turn, a whole number of times a second, beginning low |
| `logic` | `VCC`, `GND`, and the ports of its netlist that the board uses | `netlist`, the path of the file from the board file's folder; `top`, the name of the module where the file has several | runs the gates: reads its inputs from their nets and drives its outputs |

- **The netlist** is the file a synthesizer writes for a design that it
  has brought down to gates, in the format Yosys writes with
  `write_json`. BaseHalf has no synthesizer, as it has no compiler: the
  agent runs one, and BaseHalf runs what it wrote. The gates it reads are
  those of the synthesizer's own library: not, and, or, their inversions,
  exclusive or, the choice of one of two, and the registers that take
  their input at an edge of a clock, with or without an enable, a reset
  with or at any time, and a set. A netlist with another cell (a latch, a
  memory that was not brought down to registers, a gate of three states,
  a maker's cell) is refused with the cell's name, where it is from in
  the source when the file says so, and the commands that write a netlist
  BaseHalf reads. So is logic that feeds itself without a register
  between.
- **Pins.** A port of one bit is the part's pin of that name. Bit `i` of
  a wider port `led` is the pin `led_i`. A port the part does not name is
  not connected: an input that is not connected is unknown, and an output
  goes nowhere. A pin the part names that is neither a port nor `VCC` or
  `GND` is an error of the run, with the ports the netlist has.
- **Values.** A net is high, low, or as before neither; inside the logic
  a value is 0, 1, or **unknown**. A register is unknown until it is
  reset or written with a known value, unless the netlist gives it a
  value to begin with. Gates work with what they know: an and of 0 and
  unknown is 0. An output that is unknown drives its net neither high nor
  low, and the run has the finding `unknown` at that pin with the time,
  once for each pin. A logic part whose input comes from a net that
  nothing holds reads unknown, without a finding of its own.
- **Time.** Gates take no time. When a net of an input changes, the
  gates settle; a register whose clock then has its edge takes the input
  it had before the change, and what follows from the registers settles
  again, until nothing changes. A clock may be any net: a `clock` part's,
  a pin of the microcontroller, or a signal the logic makes. Logic that
  does not settle in a thousand rounds ends the run with a finding
  `unsettled`.
- **Power.** Logic and a clock work while `VCC` reaches a high and `GND`
  a low, as a microcontroller does; without, `no power`.
- A board runs when it has a microcontroller, logic, or both. There is
  one microcontroller at most, and any number of logic parts and clocks.
- A run of logic costs what its registers and gates do: the report says
  how many clock edges the logic took, and a run that would take more
  than 20 million of them is refused before it starts, with the time
  that many would cover.

The report gains `logic`: for each logic part its gates and registers,
and the edges its registers took. Nets driven by logic are in `nets` as
those a microcontroller drives.

## The command for agents

`basehalf --board` takes a fifth form:

```
basehalf --board '{"run": "main.board.json", "for": 2, "firmware": "build/main.hex",
                   "press": [{ "part": "SW1", "at": 0.5, "for": 0.1 }]}'
```

- `run` builds the circuit, runs the microcontroller for `for` seconds of
  its own time (1 when left out, at most 60), and prints the report.
  `firmware` names the file to run in place of the one the board file
  names. `press` presses buttons: each at a time, for a time.
- It exits with 0 when the board ran and nothing was found, and with 1 for
  a finding, an error of the file, a firmware that cannot be read, or a
  board without a microcontroller.

```json
{
  "ok": true,
  "ran": 2,
  "chip": { "part": "U2", "is": "attiny85", "clock": 8000000 },
  "serial": [{ "pin": "U2.PB1", "baud": 9615, "text": "hello\n" }],
  "lights": { "D1": { "on": [[0.2646, 0.5146], [0.7646, 1.0146]], "times": 2 } },
  "nets": { "LED": { "rises": 4, "frequency": 2 } },
  "findings": [],
  "notModelled": "Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets."
}
```

- `serial` is what the chip's serial port sent, by the pin it left on, with
  the speed it was sent at. A chip without a serial port of its own has
  none: a line that firmware makes by toggling a pin shows as that net's
  rises.
- `lights` gives each LED the spans of time it was on, in seconds, and how
  many times it came on. A light that changes more than 50 times a second
  is given as `frequency` and `duty` in place of its spans.
- `nets` gives each net that a pin of the microcontroller drives how often
  it rose, and its frequency and duty when its rises are evenly spaced.
- No list is longer than 200 entries; beyond that the report gives the
  count.

## The engine and what ships

- The microcontroller is run by avr8js (MIT), at one exact version, behind
  the adapter of the board engine. It gives the instruction set and the
  chip's timers, ports, and serial port; which of them a chip has, and at
  which addresses, is BaseHalf's own table for each chip.
- The circuit, the models of parts, the reading of firmware files, and the
  report are BaseHalf's own, in `platform/basehalfBoards`, and run without
  the adapter in tests, with a microcontroller that is played by a script.
- Time is the microcontroller's own, counted in its clock's cycles. Nothing
  reads the time of day.

## Limits

- One microcontroller, of the two named.
- 60 seconds of the chip's time in one run; a run of 60 seconds takes about
  22 seconds of the machine's.
- Firmware as Intel HEX.

## Acceptance criteria

1. A board with an ATmega328P, a supply, two LEDs with their resistors, and
   a button, run for 2 seconds with the measured firmware and a press at
   0.5 s for 0.1 s, reports the text `hello from avr\nDU`, the net of the
   wave at 1000 Hz, the first light on four times for a quarter of a second
   each, and the second from 0.5 to 0.6 s; no finding; exit 0.
2. The same request gives the same report, byte for byte.
3. The same board with the light's pin wired to ground reports a `conflict`
   on that net at the time the pin first goes high; with the chip's supply
   pin in no net, `no power` and nothing run; with the firmware that does
   not turn on its pull-up, `floating` at the button's pin; each exits with
   1.
4. A light put in the wrong way round is never on, and that is no finding.
5. A model that needs a pin its part lacks, a model the engine does not
   have, and two microcontrollers are errors of the file with place and
   line.
6. A board with no model checks, pictures, and exports as before.
7. The command works with the network off.

## Verification

- Unit tests of the circuit with a microcontroller played by a script:
  levels, weak and strong, the button, the LED, each finding.
- A test of the command with the adapter and the measured firmware, which
  is written in the test's folder as the lines of its HEX file with what it
  does beside it: criteria 1 to 5, and the same for an ATtiny85 behind a
  regulator, whose firmware holds the chip's own tables to its data sheet.
- The tests of a board that has no model are those of
  [boards](boards.md): criterion 6.

## Unresolved

- What an agent builds firmware with on a machine that has no compiler for
  the chip. This specification gives it nothing; the agent skill names the
  compiler to look for and has the agent tell the user when there is none.
