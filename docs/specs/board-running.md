# Running a board

Status: Draft (2026-11-29; the first part is built: models of parts, one
microcontroller of the AVR family run from its firmware, the circuit of
digital nets, and the command; the same day, the second part: a run in
the board view; and logic of one's own, which the command and the board
view run beside the microcontroller or without one; and the buses: what
the chip's bus hardware sent, a part on the I2C bus, serial input, and
what the chip measures)
Decisions: [D163](../decisions.md#d163--a-board-runs-its-microcontrollers-firmware-against-a-circuit-of-digital-nets-and-reports-what-it-did-new-2026-11-29),
[D164](../decisions.md#d164--a-chip-of-ones-own-is-logic-that-a-synthesizer-wrote-as-gates-and-a-board-runs-it-beside-its-microcontroller-new-2026-11-29),
[D165](../decisions.md#d165--a-run-knows-the-buses-at-the-level-of-bytes-what-the-chips-bus-hardware-sent-a-part-on-the-i2c-bus-serial-input-and-what-the-chip-measures-new-2026-11-29)
Related: [boards](boards.md), [worlds](worlds.md),
[agent skill](agent-skill.md), [dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md)

## The rule

**A board that is written can be run.** The board file says what each part
is, the firmware is the file a compiler wrote, and BaseHalf's engine runs
that firmware in a model of the microcontroller, against the circuit the
nets make. It reports what the board did: which lights were on and when,
what a serial line said, how often a net rose, which bytes went over a
bus and what answered them, and what in the circuit cannot be right. An agent runs it from a command as it runs a test, and a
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
- A person watches the board run in its view, at the speed of the board
  itself, and presses its buttons.
- What is wrong in the circuit is found and named with its place and time.
- The same input gives the same report.
- Every dependency is under a licence the dependency policy allows.

## Non-goals

Meant, each with its own part of this specification first:

- In the board view: pressing a button of the board with the keyboard, the
  level of a net while the board runs, text sent to the board's serial
  port, a voltage given to a pin, and the traffic of a bus.
- A part on the SPI bus, and a part by its maker's number that does more
  than hold registers.
- The lines of a bus moved bit by bit: a bus that firmware makes by
  toggling pins, the two buses of the ATtiny85, and logic of one's own on
  the lines of a bus.
- Logic as a bit file for a programmable part, and as a layout for
  silicon: both begin with the logic this specification runs.
- Other families of microcontrollers. The RP2040 needs a boot ROM whose
  licence does not allow shipping it; it follows a ROM of BaseHalf's own.
- Voltages and currents: brightness, the time of a capacitor, a voltage
  that sags.
- More than one microcontroller on a board.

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
| `i2c` | `SDA`, `SCL`, `VCC`, `GND` | `address`; `registers`, what each holds at the start | answers the chip's I2C bus at its address, as registers that are read and written: [the buses](#the-buses) |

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

- `conflict`: two drivers hold one net to different levels. A light whose
  way leads to such a net is not lit: the net has no level.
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

## The buses

A run knows the buses of a board at the level of bytes
([D165](../decisions.md#d165--a-run-knows-the-buses-at-the-level-of-bytes-what-the-chips-bus-hardware-sent-a-part-on-the-i2c-bus-serial-input-and-what-the-chip-measures-new-2026-11-29)):
what the microcontroller's own bus hardware sends is reported as it
happens, and a part on the I2C bus answers it.

What of a chip is run, and on which of its pins:

| Chip | I2C | SPI | Serial port | Measures |
| --- | --- | --- | --- | --- |
| `atmega328p` | `PC4` (SDA), `PC5` (SCL) | `PB3` (MOSI), `PB4` (MISO), `PB5` (SCK) | sends on `PD1`, receives on `PD0` | `PC0` to `PC5`, and `ADC6`, `ADC7` |
| `attiny85` | not run | not run | has none | `PB5`, `PB2`, `PB4`, `PB3`, its channels 0 to 3 |

- **Only the chip's own bus hardware is read.** A transfer is what the
  chip's I2C or SPI hardware does as the master of its bus. A bus that
  firmware makes by toggling pins is not decoded: its lines show in `nets`
  as any pins do, and no part answers it. The ATtiny85 has one shift
  register for both buses, which its firmware clocks itself, pin by pin;
  that gives no transfer with an address, so its buses are not run yet,
  and a part on them is never addressed, which the report says beside the
  part.
- **The lines stay as the port leaves them.** The hardware's clock and
  data are not moved on the nets, bit by bit: `nets` does not count them,
  and logic of one's own on those lines sees nothing of a transfer. While
  the chip's I2C hardware is on, its two pins drive nothing, as on the
  chip: they read, with the pin's pull-up where the firmware turned it on.
- **A transfer takes its time.** On I2C a start and a stop take one
  period of the bus's clock and the address and each byte nine, at the
  speed the firmware set; a byte on SPI takes its eight.

**I2C traffic.** A transfer begins with a start and an address and ends
with the next start or the stop. The report has each: the time its
address went out, the address as the seven bits, whether it writes or
reads, whether a part acknowledged the address, the bytes, and for each
byte whether it was acknowledged: by the part for a byte written, by the
chip for a byte read (the chip does not acknowledge the last byte it
wants). A transfer to an address nobody answers is no finding, since
firmware scans a bus on purpose: it is in the traffic as not
acknowledged, and a byte read from nobody is 255.

**SPI traffic.** Each byte the chip's SPI hardware sends as the master,
with its time and the byte that came in. No part on the SPI bus is
modelled, so what comes in is what the net of `MISO` gives: the byte that
went out where `MOSI` and `MISO` are one net, 255 where that net is high,
and 0 otherwise.

**A part on the I2C bus** is a part with the model `i2c`: a sensor, a
memory, a display, as far as bringing it up needs.

```json
{ "name": "U3", "footprint": "soic8", "at": [10, 0], "value": "temperature sensor",
  "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
  "model": { "is": "i2c", "address": 72, "registers": { "0": 25, "1": 128 } } }
```

- `address` is the seven bits of the part's address, from 8 to 119, as a
  number or as a text in sixteens (`"0x48"`). The eight bits that some
  data sheets print, with the bit that says read or write, are not it,
  and an address outside that span is an error of the file that says so.
- `registers` gives what registers hold at the start, each by its number
  from 0 to 255 with a value from 0 to 255; both may be written in
  sixteens (`"0x0F": "0x33"`). A register the file does not give holds 0.
  A bus with nobody on it reads 255, so the two are told apart.
- A write's first byte sets the part's pointer to a register, and each
  further byte is written to the register there, after which the pointer
  goes on by one. A read gives the register at the pointer and goes on by
  one for each byte, whether the chip acknowledged it or not. After 255
  comes 0. The pointer stays where it is between transfers, so a write of
  one byte and a read is how a register is read. A memory that takes two
  bytes of address is not this part: its second byte is written as data.
- It answers while it has power (`VCC` reaches a high and `GND` a low, as
  for every part that needs power) and its `SDA` and `SCL` are on the nets
  of the chip's own SDA and SCL pins, as the file gives the nets. A part
  that does not answer is not addressed: it acknowledges nothing.
- What is written to it is kept: for each transfer that wrote at least
  one byte to a register, the time, the register it began at, and the
  bytes. So a display is this part, and what the firmware sent to it is
  read from the report; its `registers` then mean nothing.
- Two parts with one address both answer. Both take what is written, and
  what is read is the two bytes with only the bits that both have, as two
  parts that pull one line low give it.

What cannot be right on a bus, each a finding:

- `no pull-up`: a line of the chip's I2C bus that nothing holds high,
  when the chip begins a transfer: no resistor leads from the line's net
  to a high level, and the firmware did not turn on the pin's own
  pull-up, which is weak and counts. It is at the chip's pin, with the
  time of the first such transfer. While a line is not held, the bus
  carries nothing: no part answers. A line whose net has no other part of
  the circuit on it leads off the board, as an
  [input that is read](#the-circuit) does, and is not found so.
- `not on the bus`: a part with the model `i2c` whose `SDA` or `SCL` is
  not on the net of the chip's own pin of that name: the two swapped, or
  one on another net or in none. It is found before the run, at the
  part's pin, and says where each line is. The part never answers.
- `same address`: two parts on the chip's bus with one address. It is
  found before the run, at the second of them in the file.

A part with the model `i2c` on a board whose microcontroller has no I2C
hardware that is run, or on a board without a microcontroller, is never
addressed. That is no fault of the board, so it is no finding: the
report says it beside the part.

## Serial input

A run may send text to the chip's serial input: the request of the
command gives it, each text at a time.

- The text arrives at the chip's receiving pin from that time on, byte
  after byte, each taking the time of one character at the speed and the
  form the firmware has set at that moment. Text that is sent while
  earlier text still arrives waits its turn.
- A character is one byte, by its code: a character whose code is above
  255 is refused.
- A byte that arrives while the firmware has the receiver off is lost,
  as on the chip. The report says for each text how many of its bytes
  the receiver took.
- A chip without a serial port of its own takes no text, and a request
  that sends some is refused in words.
- In the board view nothing is sent yet.

## What the chip measures

A chip measures the voltage of a pin against a reference. The circuit of
a run has levels and no voltages, so a voltage is what the request gives
to a pin: `"analog": { "U1.PC0": 1.65 }`.

- The reference is the chip's supply voltage, unless the firmware
  chooses a reference inside the chip: 1.1 V, and on the ATtiny85 also
  2.56 V. The supply voltage is that of the `supply` pin or the
  `regulator` that holds the chip's `VCC`, also through resistors. A
  reference given to the chip from outside, on its reference pin, is
  taken as the supply voltage.
- The reading is the voltage over the reference times 1024, as a whole
  number from 0 to 1023: a voltage at or above the reference reads 1023.
  A measurement takes the time the chip's own takes.
- A pin that is measured and was given no voltage reads 0. Nothing in
  the circuit is wrong then, so it is no finding and the run stays `ok`:
  the report says it once beside the pin, with how to give one.
- The channels inside the chip are measured as the emulator gives them:
  its own 1.1 V, its ground, and its temperature as that of a room. A
  difference of two pins, which the ATtiny85 can measure, reads 0.
- In the board view no voltage is given yet, so every measured pin reads
  0 there.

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
| `clock` | `OUT`, `VCC`, `GND` | `hertz` | while it has power, drives `OUT` low and high in turn, a whole number of times a second, beginning low: it first rises after half a period |
| `reset` | `OUT`, `VCC`, `GND` | `seconds` | while it has power, holds `OUT` low for that long from the start, and high after: what resets a board when it is switched on |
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
  not connected: an output goes nowhere, and an input that is not
  connected is unknown for the whole run, which is the finding `floating`
  at that port before the run begins. A pin the part names that is neither a port nor `VCC` or
  `GND` is an error of the run, with the ports the netlist has.
- **Values.** A net is high, low, or as before neither; inside the logic
  a value is 0, 1, or **unknown**. A register is unknown until it is
  reset or written with a known value, unless the netlist gives it a
  value to begin with. Gates work with what they know: an and of 0 and
  unknown is 0. An output that is unknown drives its net neither high nor
  low. Before its first reset every design is unknown, and that is no
  finding. It is the finding `unknown` where the value is taken: when the
  firmware reads a pin whose net an unknown output is on and nothing else
  holds (a pull-up of the pin holds it, and then nothing is found), and,
  in a run of the command, for each output that is still unknown when the
  run ends. That finding has the time since which the output has not been
  known, and says why as far as the logic knows: the inputs that are not
  known, each with its net, or else the registers that hold no known
  value, by the names the description gives them and the lines they are
  written on. A run in the board view has no end: it says the same of a
  logic part while the part's outputs are not known, with the same cause
  in the same sentence, in a line that is no finding
  ([what is not known](#a-run-in-the-board-view)). A logic part whose
  input comes from a net that nothing holds reads unknown.
- A value the description gives a register to begin with counts as known.
  A programmable part keeps such values and silicon does not, so logic
  that is to go further has a reset all the same.
- **Time.** Gates take no time. When a net of an input changes, the
  gates settle; a register whose clock then has its edge takes the input
  it had before the change, and what follows from the registers settles
  again, until nothing changes. So of two changes at one moment, a clock's
  edge and a change of what the register reads, the register sees what
  was before; a reset at any time that is held at that moment wins over
  the edge. A clock that was not known and becomes known made no edge: a
  line that is driven for the first time comes to rest. One that is lost
  at the level before its edge may have had one, and the register is
  unknown unless it would have taken what it holds. A clock may be any net: a `clock` part's,
  a pin of the microcontroller, or a signal the logic makes. Logic that
  does not settle in a thousand rounds, and logic whose output changes an
  input of it through the circuit and back without a register between, is
  the finding `unsettled`: that part is stopped, its outputs drive
  nothing, and the rest of the board runs on.
- **Power.** Logic and a clock work while `VCC` reaches a high and `GND`
  a low, as a microcontroller does; without, `no power`.
- A board runs when it has a microcontroller, logic, or both. There is
  one microcontroller at most, and any number of logic parts and clocks.
- A run of logic costs what its registers and gates do: the report says
  how many clock edges the logic took, and a run of the command whose
  `clock` parts would make more than 20 million edges is refused before
  it starts, with the time that many would cover.

The report gains `logic`: for each logic part its gates and registers,
and the edges of clocks its registers took. Nets driven by logic are in
`nets` as those a microcontroller drives. A board without a
microcontroller has no `chip` in its report.

The board view runs logic as the command does, with the netlists as
files of the run beside the firmware:
[a run in the board view](#a-run-in-the-board-view).

## A run in the board view

The [board view](boards.md#the-board-view) runs the board it shows: the
lights light, a person presses the buttons, and what the serial port sends
is read as text. The board in the window is the twin of the one on the
desk. An agent writes the board file and the firmware, and a person
watches the board and tries it.

- **The control.** The view of a board that can run has one more control,
  after Top and Bottom: Run, which is Stop while the board runs, as a
  video has its play. A board can run when it has a microcontroller that
  names a `firmware`, logic of its own, or both. A board with neither has
  no such control, and neither has one whose microcontroller names no
  firmware, with logic or without. Nothing runs before Run is pressed.
  Stop ends the run, and so does closing the view, and so does another
  view of the file shown in its place, as a player stops then.
- **Time.** While it runs, the board's own time follows real time one to
  one from the press of Run, and the view shows it beside the control,
  for a board without a microcontroller as for one with. The emulator is
  faster than the chips, so the board keeps up; logic costs what its
  clocks ask, an edge at a time. When the machine cannot keep up, the
  board's time falls behind and the view says how far, and the board runs
  as fast as the machine allows until it has caught up. It never skips:
  every cycle of the chip and every edge of a clock is run.
- **Lights.** An LED that is on is drawn lit on the board, the same under
  a light theme and a dark one. One that blinks faster than the eye
  follows is drawn at a strength that is its share of the time on.
- **Buttons.** A button of the board is pressed with the pointer: the
  pointer going down on the part presses it, and the pointer going up or
  leaving the part lets it go. While a run goes, a pointer that goes down
  on a button presses it and selects nothing.
- **The serial text.** What the serial port sends shows as text in the
  view's strip, the one that lists
  [what is not right](boards.md#the-board-view), and grows as it comes.
- **Findings.** Each finding of the run is a line of the same strip, in
  the words of the report. A click on a line rings its place on the board,
  as a finding of the check is shown. `no power` means that nothing runs,
  and the view says so. The findings of [the buses](#the-buses) are lines
  like the others. Nothing else of a bus is shown yet: the view shows no
  traffic, sends no text to the serial input, and gives no voltage.
- **Changes of the files.** When the board file, the firmware file, or
  the netlist of a logic part changes on disk during a run, the run
  starts again with the new files. A firmware file or a netlist that is
  not there, cannot be read, or cannot be run is said in words.
- **Nothing is written.** A run in the view writes no file and keeps
  nothing in a cache. The report for agents is the
  [command's](#the-command-for-agents).
- **Reduced motion.** A light changes with no animation of the view's own,
  with reduced motion and without it: the view shows what the board does.

What a run in the view is, where the list above leaves it open (decided
2026-11-29, with the view):

- *The control.* Run and Stop show their word after a small sign, a
  triangle and a square. It is a button of the view's controls: the Tab key
  reaches it and Space or Enter presses it, and a press with the pointer
  leaves the keyboard with the board, as with the other controls. What
  reads the window aloud is told "The board runs" and "The board
  stopped". Run has no key of its own and is no command.
- *The files of a run.* The board file, the firmware its microcontroller
  names, and the netlist each of its logic parts names, each from the
  board file's folder. The firmware and the netlists are read when the
  run starts, and followed on disk from then until Stop. Two parts that
  name one netlist share the file.
- *Run is a state of the view, not one press.* From Run until Stop, the
  view runs what its files hold. When a run cannot start with what they
  hold, the strip says why in a line, the control stays Stop, and the run
  starts with the next change of any of them. So an agent that builds the
  firmware or writes the netlist again, which takes the file away for a
  moment, need not ask the person to press anything.
- *Stop.* The lights go dark, a pressed button is let go, and the time is
  no longer shown. The serial text and the findings of the run stay in the
  strip until the next Run, or until the board is built again.
- *The time.* It reads in seconds to a tenth (`12.3 s`), and from a minute
  on in minutes (`1:02.3`). While the board's time is a tenth of a second
  or more behind, the view says how far beside it (`12.3 s, 0.4 s
  behind`). A board is at most two seconds behind: time beyond that is not
  made up, and the board goes on from where it is. So a machine that slept
  does not run for minutes to catch up, and a machine too slow for a board
  reads as two seconds behind for as long as it is.
- *A light.* A lit LED has the place of its part filled with a warm white
  and a glow around it of twice the part's reach, never less than 12
  pixels, both at the light's strength. The colour is the board's own and
  the same in every theme, as the board's other colours are; it does not
  follow the part's `value`. The strength is the share of the board's time
  the light was on since the worker last looked, which it does at most 30
  times a second: 1 for a light that is on, 0 for one that is off, and
  between them for one that changed in that time, so a light that comes on
  is at its full strength two looks later. For a light that came on twice
  or more between two looks, the share is taken over the last eight looks,
  about a quarter of a second, so that its strength stands still and does
  not move with where a look happens to fall. A strength is told to a
  hundredth. A light of the side that is not looked at is drawn at 0.4 of
  its strength, as the name of its part is fainter. Lights are drawn over
  the copper and the places, and under the names.
- *A button.* A button is pressed where the place of its part holds the
  pointer, on the side that is looked at, also where a pad of the part
  lies under the pointer. A pressed button has its place filled with the
  white of what is selected, at a third of its strength. The pointer shows
  a hand over a button while the board runs. A pointer that leaves the
  part lets go, and coming back does not press again. The button is down
  on the board for as long as the pointer held it: when the worker hears
  of the press late and of the release with it, as after it built a
  board, it lets the button go only when it had it down for that long, so
  that the board has the press and not a press of no time. While nothing
  runs, and on a board without power, a click on a button selects it, as
  it selects every part.
- *The serial text.* It is the last entry of the strip, under the lines:
  first the pin it leaves on and its speed (`U1.PD1, 9615 baud`), then the
  text in the fixed-width type, wrapped, in at most six lines of room,
  which scroll. The view keeps the newest 8,000 characters. A new line
  starts where the board sent a line feed; a carriage return is left out,
  and every other character that cannot be drawn shows as a middle dot.
  The text stays at its end as it grows, unless it was scrolled up. It can
  be selected and copied, and the Tab key reaches it, so that it scrolls
  by the keyboard. A chip without a serial port of its own has no such
  entry.
- *Where a finding is.* A finding at a pin (`floating`, `unknown`, `no
  power`, `no pull-up` at the chip's pin of the bus, `not on the bus` at
  the pin of the part) is at the pad of that pin; one at a part (`no
  resistor`, `unsettled` of a logic part, and `same address` at the
  second of the two parts) on the middle of the part; a `conflict` at
  the pad of the pin of the microcontroller among the pins that hold the
  net, and at the first of them when the microcontroller is none of them,
  as on a board that has none. A finding whose pad the
  board does not have is a line that shows no place. The places carry the
  mark of what is not right, as those of the check do. The lines of a run
  stand after those of the check. With a new start they go, and with them
  their marks and a ring around the place of one of them.
- *No power.* For a microcontroller without its supply, the findings say
  which supply pin reaches no level, the time reads "No power", no light
  is lit, and no button is pressed. The control stays Stop: the run
  starts when the file is put right. A logic part or a clock without its
  supply is a finding at its supply pin and drives nothing; the rest of
  the board runs on, and the time is shown.
- *What is not known.* A board with logic shows nothing before its
  reset: an output that is unknown drives nothing, and the lights it
  would light are dark. The view says why. For each logic part that has
  had an output unknown for longer than half a second of the board's
  time, the strip has one line: how many of the part's outputs are not
  known, and the cause in the sentence the command's finding ends with
  ("10 outputs of "U1" are not known. The registers "down" (bar.v:16),
  "pos[0]" (bar.v:16), "pos[1]" (bar.v:16), and 7 more hold no known
  value: they were never reset or written with a known value."). The
  outputs that are counted are those unknown for that long, so one that
  is unknown for a moment between two edges is not said. The line is no
  finding, since before its reset every design is so. It has the shape
  of a line of the strip and the colour of text, as what the board sends
  has, where a finding has the colour of a warning; it is shown whole, on
  as many rows as it needs; and the part has no mark on the board. A
  click on the line rings the middle of the part, as a click on a
  finding's line rings its place, and the line then has its rim in the
  colour of text. The line stands after the findings of
  the run and before what the board sends. It changes when the count or
  the cause does, and goes when the outputs are known, with Stop, and
  with a new start. Logic that was stopped, and logic without power, has
  no such line: its finding says what is with it. The findings a run can
  have at a moment are shown as they come: `unknown` when the firmware
  reads such a pin, `unsettled`, `no power`, and a `conflict` between
  logic and another driver.
- *A new start.* A change of the board file starts the run again once the
  board is built, and a change of the firmware file or of a netlist a
  tenth of a second after the last change. The board's time starts at 0, and the text and
  the findings of the run before go. A board file with an error takes the
  place of the view, as it does without a run; the run starts again with
  the file that builds. When the engine fails to build a changed board,
  the run of the board before goes on.
- *A firmware that cannot be run.* The line names the file as the board
  file names it: "The firmware build/main.hex cannot be read: there is no
  such file.", or what the reader of the file says of it ("is cut: it has
  no last record"), or that the program is larger than the chip's memory.
  A firmware file is read up to 4 MiB.
- *A netlist that cannot be run.* The line is the one the command prints
  for the same file, from the one place that has those words: that the
  netlist is not there, with the commands that write one ("The netlist
  logic/build/top.json of "U3" cannot be read: there is no such file.
  BaseHalf has no synthesizer; write the netlist with: …"); that the file
  is no netlist; that it holds a cell that is not run, a latch or a
  maker's cell, with the cell's name; that its logic feeds itself without
  a register between; and that the part names a pin its module has not,
  with the ports the module has. A netlist file is read up to 16 MiB.
  When several files of a run are wrong, the strip says one: the
  firmware's first, and then the netlist of the first such logic part of
  the file.
- *The line of a run that cannot begin.* It is shown whole, on as many
  rows as it needs, where a line of a finding is cut to one row: it names
  the file, what is wrong with it, and how it is written, and the last of
  these stands at its end.
- *Where it runs.* In the window's worker that builds boards, with the
  [runner](#the-engine-and-what-ships) the command uses. The netlists are
  given to the worker as the text of their files, with the board's text,
  and it reads them. The worker runs the board in slices of at most 12 ms
  and hears the window between them: a press, a release, Stop, and the
  builds of cards. While it builds a board, the run stands still; it
  falls behind by that time and catches up. Within a slice the board runs
  a piece of its own time at a go, and the clock is read between. A piece
  is a thousandth of a second of the board's time, and shorter for a
  board that takes the machine long: after a piece that took more than
  2 ms the next is shorter by as much, down to a millionth of a second,
  and after one that took less it is longer, at most twice. So a slice
  ends in time also for a board whose clocks make more edges than the
  machine takes. A board that has caught up rests 8 ms before its next
  slice. One that is behind starts its next slice at once, after what
  the window said meanwhile was heard: by a message the worker sends
  itself, since a timer of no time waits 4 ms once timers follow each
  other, a quarter of the time of a board that is behind. The worker
  tells the window what changed at most 30 times a second, and the time
  at least 10 times a second. What is not known is asked of the runner
  when the worker looks at what changed, and told with that frame only
  when it differs from what was told last. It does not end for want of work while a
  board runs. A view has one run at a time; two views, should the window
  have them, each have their own.
- *What ends a run.* Stop, closing the view, another view shown in its
  place, a new start, the worker ending, and an error of the engine. Each takes the run out of the
  worker, or goes with the worker, and leaves no timer behind. When the
  worker ends or the engine fails, the strip says so and the control is
  Run again.
- *What agents see.* Nothing of a run is recorded for agents: the
  selection is what it is without a run.

## The command for agents

`basehalf --board` takes a fifth form:

```
basehalf --board '{"run": "main.board.json", "for": 2, "firmware": "build/main.hex",
                   "press": [{ "part": "SW1", "at": 0.5, "for": 0.1 }],
                   "serial": [{ "at": 0.2, "text": "on\n" }], "analog": { "U1.PC0": 1.65 }}'
```

- `run` builds the circuit, runs the board for `for` seconds of its own
  time (1 when left out, at most 60), and prints the report. `firmware`
  names the file to run in place of the one the board file names. `press`
  presses buttons: each at a time, for a time.
- `serial` sends text to the chip's [serial input](#serial-input): each
  text at a time, in seconds. `analog` gives voltages to pins
  [the chip measures](#what-the-chip-measures), each pin as `PART.PIN`
  with its volts, 0 or more, for the whole run.
- A request that cannot be run is refused in words that name what is
  wrong and what there is: text for a board without a microcontroller or
  for a chip without a serial port; a voltage for a part that is not the
  microcontroller, or for a pin the chip does not measure, with the pins
  it does.
- It exits with 0 when the board ran and nothing was found, and with 1 for
  a finding, an error of the file, a firmware or a netlist that cannot be
  read or run, a request that is refused, or a board with neither a
  microcontroller nor logic.

```json
{
  "ok": true,
  "ran": 2,
  "chip": { "part": "U2", "is": "attiny85", "clock": 8000000 },
  "serial": [{ "pin": "U2.PB1", "baud": 9615, "text": "hello\n" }],
  "lights": { "D1": { "on": [[0.264569, 0.514569], [0.764569, 1.014569]], "times": 2 } },
  "nets": { "LED": { "rises": 4, "frequency": 2 }, "SPARE": { "rises": 0 } },
  "presses": [{ "part": "SW1", "at": 0.5, "changed": true }],
  "findings": [],
  "notModelled": "Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets."
}
```

- `serial` is what the chip's serial port sent, by the pin it left on, with
  the speed it was sent at. A chip without a serial port of its own has
  none: a line that firmware makes by toggling a pin shows as that net's
  rises.
- `lights` gives each LED the spans of time it was on, in seconds to a
  millionth, and how many times it came on. A light that changes more than 50 times a second
  is given as `frequency` and `duty` in place of its spans.
- `nets` gives each net that a pin of the microcontroller or an output of
  logic drove how often it rose, and its frequency and duty when its rises
  are evenly spaced. A net that was driven and never rose is there with no
  rise, so that a line that stays low is told from one that is not there.
- `"watch": ["LED", "U3.count"]` with the request watches nets, by their
  names, and signals of logic, as `PART.signal` by the names the
  description gives them and the synthesizer kept: 32 at most. The report
  has `watched`: for each, how many times it changed, and its first 200
  changes, each with its time to a millionth of a second and what it
  became: a net's level, or a signal's number, which is null while a bit
  of it is not known. A name that is neither is refused with the names
  there are.
- `presses` has each press of the request, and whether a net changed its
  level at the moment of it. A press that changed nothing joined nothing
  new: a button wired to the level its pin already has, or to nothing.
- No list is longer than 200 entries; beyond that the report gives the
  count.

A run with a bus, text sent, or a pin measured has more in its report.
Each of these is there only when there is something to say, so the
report of a board without them is as above.

```json
{
  "serial": [{ "pin": "U1.PD1", "baud": 9615, "text": "ON\n" }],
  "serialIn": [{ "pin": "U1.PD0", "at": 0.2, "text": "on\n", "taken": 3 }],
  "i2c": { "sda": "U1.PC4", "scl": "U1.PC5", "hertz": 100000, "count": 3, "transfers": [
    { "at": 0.000013, "address": 72, "is": "write", "acknowledged": true, "bytes": [0], "acks": [true] },
    { "at": 0.000206, "address": 72, "is": "read", "acknowledged": true, "bytes": [3, 128], "acks": [true, false] },
    { "at": 0.000491, "address": 72, "is": "write", "acknowledged": true, "bytes": [2, 129], "acks": [true, true] }] },
  "spi": { "mosi": "U1.PB3", "miso": "U1.PB4", "sck": "U1.PB5", "hertz": 1000000, "count": 1, "bytes": [
    { "at": 0.000002, "out": 159, "in": 255 }] },
  "devices": { "U3": { "address": 72, "addressed": 3, "writes": 1,
    "written": [{ "at": 0.000491, "register": 2, "bytes": [129] }], "registers": { "2": 129 } } },
  "analog": { "U1.PC0": { "volts": 1.65, "against": 5, "times": 1, "reads": 337 } }
}
```

- `serialIn` has each text of the request with the pin it arrived on and
  `taken`, how many of its bytes the chip's receiver took: fewer than the
  text has when the receiver was off, or when the run ended before the
  text had arrived.
- `i2c` is there once the chip's I2C hardware began a transfer: the pins
  of the bus, the speed the firmware set, how many transfers there were
  (`count`), and the first 200 of them. `is` is `write` or `read`;
  `acknowledged` is whether a part answered the address; `acks` has, for
  each byte of `bytes`, whether it was acknowledged. A transfer of more
  than 200 bytes has its first 200 and `length`, how many it had.
- `spi` is there once the chip's SPI hardware sent a byte: the pins, the
  speed, how many bytes (`count`), and the first 200, each with its time,
  the byte that went `out`, and the byte that came `in`.
- `devices` has each part with the model `i2c`: its `address`, how many
  transfers `addressed` it, how many of them wrote to a register
  (`writes`), the first 200 of those in `written`, each with its time,
  the `register` it began at, and its `bytes` (the first 200, then
  `length`), and `registers`, what its registers hold at the end where
  that differs from the start, when any does. A part that is never
  addressed because the chip has no I2C hardware that is run, or because
  the board has no microcontroller, has a `note` that says so.
- `analog` has each pin that was given a voltage or was measured: the
  `volts` it was given, the reference it was last read `against`, how
  many `times` it was measured, and what it last `reads`. A pin that was
  measured and given no voltage has `"reads": 0` and a `note`. A pin that
  was given a voltage and never measured has `"times": 0`.
- A time in these lists is in seconds to a millionth, as everywhere.

## The engine and what ships

- The microcontroller is run by avr8js (MIT), at one exact version, behind
  the adapter of the board engine. It gives the instruction set and the
  chip's timers, ports, serial port, I2C and SPI hardware, and its
  measuring of voltages; which of them a chip has, and at which
  addresses, is BaseHalf's own table for each chip. Which pins they are
  on is a table of the runner's, so that a run knows a chip's bus without
  the emulator.
- The chip tells the runner what its bus hardware does and is answered:
  a start, an address, a byte written, a byte read, a stop; a byte on
  SPI; a pin it measures; and a byte its receiver took or lost. The
  parts on the I2C bus, the traffic, and the findings of a bus are
  BaseHalf's own, and run in tests with a chip that is played by a
  script.
- The circuit, the models of parts, the reading of firmware files, and the
  report are BaseHalf's own, in `platform/basehalfBoards`, and run without
  the adapter in tests, with a microcontroller that is played by a script.
- Time is the microcontroller's own, counted in its clock's cycles. Nothing
  reads the time of day.
- A run is a **runner**: it is advanced to a time, a button is pressed and
  let go and text is sent at any moment, and it says what the lights, the
  nets, the serial lines, and the findings are now, and, when it is asked, which outputs
  of logic are not known, since when, and why. The command advances one
  to the end and
  prints its report. The board view advances one in step with real time,
  which only the window's worker reads; what the board does at a time of
  its own is the same in both.

## Limits

- One microcontroller, of the two named, and any number of logic parts
  and clocks. A design of some hundred gates runs at more than half a
  million clock cycles a second; one of thousands is slower in
  proportion.
- In the board view, a board whose clocks ask more of the machine than
  it gives runs slower than real time, every edge of it, and reads as
  two seconds behind for as long as it runs: a counter of four bits keeps
  up with a clock of 1 MHz and not with one of 10 MHz
  ([measured](#verification)).
- 60 seconds of the chip's time in one run of the command; a run of 60
  seconds takes about 22 seconds of the machine's. A run in the board view
  has no end of its own.
- Firmware as Intel HEX.
- On a bus: the chip's own I2C and SPI hardware of the ATmega328P, as the
  master; one kind of part, on I2C, with an address of seven bits and
  registers of one byte; no part on SPI; no bus of the ATtiny85; no bus
  made by toggling pins. What the emulator's bus hardware does not do is
  not done: a second master, and the chip as a part that is addressed.
- The serial input takes bytes one at a time: a byte that arrives before
  the firmware read the one before takes its place, where the chip keeps
  two.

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
8. The view of a board with a microcontroller that names a firmware has
   Run, and so has the view of a board with logic; the view of a board
   with neither has not. Nothing runs before the press. After it the control is Stop, the board's time is shown, and
   it follows real time to within a tenth of a second on a machine that
   keeps up.
9. With the ATtiny85 board and its firmware, the first light is lit and
   dark by turns, a quarter of a second each; the second light is lit
   while the pointer holds the button and dark after it is let go, and the
   press selects nothing. With the ATmega328P board, the strip shows
   `hello from avr`.
10. A light that is on a fifth of the time, 100 times a second, is drawn
    at a fifth of its strength.
11. The board with the light's pin wired to ground lists the `conflict` in
    the strip, and a click on the line rings the pad of that pin. The
    board whose chip has no supply lists `no power`, reads "No power", and
    lights nothing.
12. During a run, a firmware file written again starts the run again from
    0 with the new program, and so does a changed board file. A firmware
    file that is taken away is said in a line, and the run starts when it
    is there again.
13. Stop, and closing the view, end the run: the worker has no run and no
    timer of one afterwards, and ends after its five minutes without
    work. A run writes no file.

14. A board with a clock of 1 kHz, a counter of four bits as the netlist
    a synthesizer wrote, a button on its reset, and no microcontroller,
    run for 0.2 s with the button pressed at 10 ms for 5 ms: the light on
    the highest bit comes on 12 times at 62.5 Hz, no finding, exit 0.
    Without the press each output is `unknown` at the end, and exit 1.
15. A board with an ATtiny85 whose 500 Hz output clocks two registers in
    a chain, whose second output goes back to a pin the firmware reads:
    the nets of the two registers rise at 250 and 125 Hz from the end of
    their reset, and the pin the firmware mirrors rises as often as the
    second.
16. With a `reset` part in place of the button, the same board runs
    without a press and its nets rise as often; the reset's net, watched,
    changes once, at the part's time, and the first register's net,
    watched, changes at the times of the wave's edges. A register on the
    falling edge that begins with a value keeps it when its clock is first
    driven. A counter whose enable no pin names is `floating` at that
    port; one whose reset net loses its resistor is `unknown` from the
    edge at which the count is lost, with that input and its net named.
17. A netlist that is not there, one with a latch, a part that names a
    pin its module has not, and clocks that would make more than 20
    million edges are each said in words that name the file, the cell, the
    ports, or the time that can be run. Logic whose supply pin is in no
    net is `no power`, and what it would drive stays dark.

18. In the view, the board of criterion 14 has Run and runs with no
    microcontroller: the board's time is shown and goes on, and no light
    is lit before the button is pressed. After the pointer pressed the
    button, the light on the highest bit is drawn at half its strength
    and the light of the full count at a sixteenth. With a clock of 8 Hz
    in place of the one of 1 kHz, the first light is lit and dark by
    turns, a second each.
19. In the view, the board of criterion 15 shows its light dark before
    the button is pressed, lit while the pointer holds it, and at half
    its strength after it is let go.
20. During a run, a netlist file written again starts the run again from
    0. A netlist that is taken away, one with a latch, and a part that
    names a pin its module has not are each said in a line of the strip
    in the words of criterion 17, the control stays Stop, and the run
    starts when the file is right again.
21. While a board runs that takes the machine ten times as long as its
    own time, no slice of the worker is longer than 12 ms and one piece
    of 2 ms, so a press, Stop, and a build are heard within that time,
    and the board's time is two seconds behind and no more. A button
    whose press and release the worker hears together is down on the
    board for as long as it was held.
22. In the view, the board of criterion 14 has, half a second of its
    time after Run, one line in the strip that is no finding: that 2
    outputs of "U1" are not known, with the registers that hold no known
    value by their names and their lines, in the sentence the command's
    finding ends with. The line has no mark on the board, and a click on
    it rings the part. It goes when the pointer has pressed the button,
    and it is there again half a second after a netlist written again
    started the run again.

23. A board with an ATmega328P at 16 MHz, a light, a part with the model
    `i2c` at the address 72 whose registers 0 and 1 hold 3 and 128, and a
    resistor from each line of the bus to the supply, run for 0.5 s with
    firmware that reads the two registers, writes the second plus one to
    register 2, blinks the light as often as the first says, and then
    sends back what its serial input takes in upper case, with `on` and a
    line feed sent at 0.3 s: the report has three transfers to 72 at
    100 kHz, each acknowledged (a write of 0; a read of 3 and 128, the
    last not acknowledged by the chip; a write of 2 and 129); the part
    with one write, of 129 to register 2, and that register at the end;
    the light on three times for 20 ms each; `serialIn` with 3 bytes
    taken; the text `ON` and a line feed; no finding; exit 0. The same
    request gives the same report, byte for byte.
24. The same board with a fault planted, each with exit 1: with the two
    resistors on no line of the bus, `no pull-up` at both pins of the chip
    at the time of the first transfer, which is not acknowledged, and the
    light never on; with the two lines of the part swapped, and with its
    `SDA` in no net, `not on the bus` before the run, and the part never
    addressed; with a second part at 72, `same address`, and both
    answer; with the part's supply pin in no net, `no power`, and it
    answers nothing.
25. The same board with the address 73 in the file is no finding and
    exits with 0: the transfer to 72 is in the traffic as not
    acknowledged, the part was addressed 0 times, and the light is never
    on.
26. A board with an ATmega328P whose firmware sends three bytes on the SPI
    bus, the third being what came in with the second, measures `PC0`,
    and sends the reading as text: with `MISO` on a resistor to the supply
    each byte has 255 coming in and the third going out is 255; with
    `MOSI` and `MISO` as one net what goes out comes in; with 1.65 V
    given to `PC0` at a supply of 5 V the text is `0337`; with no voltage
    given it is `0000`, the report has the note beside the pin, no
    finding, and exit 0.
27. A board with an ATtiny85 behind a regulator of 3.3 V whose firmware
    holds a light on while `PB4` is at half of the supply or more: with
    2 V given the pin reads 620 and the light is on, with 1.6 V it reads
    496 and the light is never on. A part with the model `i2c` on that
    board is never addressed, the report says so beside it, and that is
    no finding.
28. Text sent to an ATtiny85, to a board without a microcontroller, text
    with a character above 255, a voltage for a pin the chip does not
    measure, for a part that is not the chip, and a voltage below 0 are
    each refused in words that name what is wrong and what there is.
29. A board without a part on a bus, whose firmware uses no bus hardware,
    is sent no text, and measures nothing, has the report it had:
    criteria 1 to 22 hold with no word changed.
30. In the view, the findings of a bus are lines of the strip: `no
    pull-up` with the pad of the chip's pin as its place, `not on the
    bus` with the pad of the part's pin, and `same address` with the
    middle of the second part.

## Verification

- Unit tests of the circuit with a microcontroller played by a script:
  levels, weak and strong, the button, the LED, each finding.
- A test of the command with the adapter and the measured firmware, which
  is written in the test's folder as the lines of its HEX file with what it
  does beside it: criteria 1 to 5, and the same for an ATtiny85 behind a
  regulator, whose firmware holds the chip's own tables to its data sheet.
- The tests of a board that has no model are those of
  [boards](boards.md): criterion 6.
- Unit tests of the reader of netlists and of the simulator of gates,
  with netlists a synthesizer wrote kept as the tests' own files beside
  the descriptions they came from: counting, a reset with the clock and at
  any time, a register clocked by another, values that are unknown until
  they are written, what is refused, and logic that does not settle. A
  test of the command with those netlists: criteria 14 to 17.
- Unit tests of the runner with a microcontroller played by a script: it
  is advanced in pieces, pressed and let go between them, and asked for
  its lights, levels, text, and findings at each; advanced in one piece or
  in many, its report is the same. The same with the adapter and the
  firmware of both chips.
- Unit tests of the buses with a microcontroller played by a script,
  which tells its transfers and hears the answers: the traffic of I2C
  and of SPI with its times and its lists of 200, a part's pointer, its
  registers, and what it keeps of a write, each finding of a bus, a part
  that is never addressed, what a measured pin reads against each
  reference, text sent and taken, and the reader of the `i2c` model with
  each error of it.
- A test of the command with the adapter and three firmwares, written by
  hand as the others are and kept as the lines of their HEX files with
  each instruction said beside them: criteria 23 to 28, and a runner
  advanced in step and sent text between, which reports what the command
  reports. Criterion 29 is the tests of criteria 1 to 22, which pass
  with no expectation of a report changed.
- A unit test of the window's side for criterion 30: the findings of a
  run of a board with three parts at one address, two lines without
  their resistors, and one part swapped, as lines with their places.
- Unit tests of the window's side: what the worker does with a run, with
  its clock and its timers played by the test (slices, catching up, the
  two seconds, what it tells and how often, each way a run ends; a board
  of logic and a clock without a microcontroller, each netlist that is
  refused, and pieces that grow shorter for a board that takes the
  machine long); the service that owns a run's life; what the view makes
  of a run (which boards can run, the places of findings, the kept text,
  the words of the time, the line of what is not known); and the view
  with the engine replaced: criteria 8 to 13, 18 to 20, and 22 as far as
  they need no emulator.
- A unit test of the words of the refusals, which the command and the
  worker share: criteria 17 and 20.
- A unit test of the runner with the counter and no microcontroller:
  which outputs are not known, since when, and why, before the reset,
  after it, and after the reset's net is lost; and that a report ends its
  finding with the same sentence: criterion 22.
- The smoke suite `boards` runs the ATtiny85 board in the window, with the
  engine's libraries: the control, the light that blinks, the button held
  with the pointer, and Stop. It runs the counter of criterion 14 with no
  microcontroller: Run, the time, the lights dark before the reset with
  the line that says what is not known, the line gone and the lights at
  their strengths after the button is pressed with the pointer, a
  netlist with a latch said in the strip, and the run that starts again
  with the netlist that is right. It runs the board of criterion 23
  without its two resistors: the two lines of `no pull-up` in the strip,
  the ring at the pad of the chip's pin after a click on the first, and,
  with the board file written again with the resistors on the lines, the
  run that starts again and finds nothing.
- Measured on 2026-11-29 on one machine, in the window, with the engine's
  own microcontroller. The ATmega328P at 16 MHz, over ten seconds: the
  board's time was at most 0.013 s behind real time, 0.011 s on average,
  which is the length of a slice and its rest. The window's process, of
  which the worker is a thread, took 50% of one processor while the board
  ran, and 0.1% before Run and after Stop. The ATtiny85 at 8 MHz, over
  three seconds: at most 0.008 s behind. Its first light changed every
  quarter of a second of the board's time; the view drew the change begun
  9 to 20 ms after it and whole 40 to 60 ms after it. The second light was
  lit 60 ms after the pointer went down on the button and dark 72 ms after
  it went up. The text `hello from avr` stood in the strip 71 ms after
  Run. A firmware file written again ran from 0 within 250 to 300 ms, and
  a board file written again with a planted fault listed the fault 0.8 s
  later, the copper drawn anew in between.
- Measured on 2026-11-29 on the same machine, through the command, with
  the engine's own microcontroller: the board of criterion 23 ran its
  0.5 s in 0.19 s of the machine's, the board of criterion 26 its 0.1 s
  in 0.13 s, of which 0.1 s is the engine being loaded. The first
  transfer went out 13 millionths of a second after the start, a start
  took 10 and an address or a byte 90, and the three transfers were over
  after 0.775 thousandths. Of the text sent at 0.3 s, each character
  arrived 1.04 thousandths of a second after the one before, at 9600
  baud, and the chip began to send it back within the next hundredth of
  a thousandth.
- Measured on 2026-11-29 on the same machine, with logic. The runner
  alone, in Node, with pieces of a thousandth of a second: the counter of
  criterion 14 at 1 kHz ran 20 s of its time in 0.03 s; the board of
  criterion 15, 5 s in 0.6 s; the counter with a clock of 1 MHz, 3 s in
  2.45 s, which is 1.2 times real time and 2.4 million edges of the clock
  a second; with a clock of 10 MHz, 0.13 times real time, and a piece
  took 9.3 ms. In the window, over ten seconds after the reset, as the
  worker told it:

  | Board | Behind at most | On average | The window's process, of one processor |
  | --- | --- | --- | --- |
  | The counter at 1 kHz, no microcontroller | 0.001 s | 0.000 s | 9% |
  | The ATtiny85 at 8 MHz with two registers | 0.006 s | 0.004 s | 25% |
  | The counter at 1 MHz | 0.021 s | 0.016 s | 79% |
  | The counter at 10 MHz | 2.0 s, at 0.13 of real time | 2.0 s | 100% |

  Before Run and after Stop the process took 0 to 2%, and after Stop of
  the board at 10 MHz nothing within the next second, as after the view
  was closed while it ran. The lights of the counter stood at 0.49 to
  0.51 and at 0.06 to 0.07 of their strength, at each of the three
  clocks; with a clock of 8 Hz the first was lit for a second and dark
  for a second of the board's time. The light of the board with both was
  dark before the reset, at 1 while the pointer held the button, and at
  0.49 to 0.51 after. While the board at 10 MHz ran, the lights were dark
  37 to 74 ms after the pointer went down on the reset, and a board file
  written again was in view 0.37 to 0.39 s later, the copper drawn anew,
  against 0.49 to 0.52 s while nothing ran. A netlist written again ran
  from 0 after 0.23 to 0.37 s, and a run started 0.26 s after a netlist
  that was gone was there again. With the next slice of a board that is
  behind started by a timer of no time, the board at 1 MHz ran at 0.93
  of real time and fell behind, and the one at 10 MHz at 0.094.
- Measured on 2026-11-29 on the same machine, in the window, with a bar
  of ten lights that an agent wrote in a trial (a clock of 1 kHz, logic
  of 46 gates and 10 registers, a button on its reset, no
  microcontroller): the line that says its ten outputs are not known
  stood in the strip at 0.52 to 0.55 s of the board's time, as long
  after Run, on two rows; it was gone 25 to 29 ms after the pointer went
  down on the reset, and the lights ran; a netlist written again ran
  from 0 after 0.2 s, and the line was there again at 0.51 to 0.53 s of
  that run.

## Unresolved

- What an agent builds firmware with on a machine that has no compiler for
  the chip. This specification gives it nothing; the agent skill names the
  compiler to look for and has the agent tell the user when there is none.
