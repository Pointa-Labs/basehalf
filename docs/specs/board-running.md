# Running a board

Status: Draft (2026-11-29; the first part is built: models of parts, one
microcontroller of the AVR family run from its firmware, the circuit of
digital nets, and the command; the same day, the second part: a run in
the board view; and logic of one's own, which the command and the board
view run beside the microcontroller or without one; and the buses: what
the chip's bus hardware sent, a part on the I2C bus, serial input, and
what the chip measures; and the currents: the voltages and currents of the
circuit at rest in each state of a run, the ratings of parts, and what is
asked of a part beyond them; and what a trial of an agent found in them: a
light lit by its current along the curve of its kind, `set` in a run and a
resistor's `ohms`, a regulator's enable, a chip whose supply is below what
its clock needs, and the CC pins of a USB-C receptacle; and the figures of
the parts held against their makers' data sheets, each with its place: a
pin's resistance at 3 V, the curve of a light of indium gallium nitride, a
regulator's dropout in proportion to its current and its heat by its
package and the air around the board, and a USB-C sink's Rd as its whole
resistance, within 10% for a sink that detects the current a source
advertises; and D175, after an agent built a battery sensor from the
skill's text alone: the current a small part draws, `amps`, a pin on
several pads as one pin, a serial input that floats while its receiver is
on, a frequency and its duty over the span of the rises, with `from` and
`to`, the bytes of a line of the chip's serial and bus hardware said beside
its rises, a finding before the run at 0, and what `clock` is; and on
2026-11-30, D182: the models of the actuators and of the parts a world
senses (a DC motor, a motor driver, a stepper, a servo, a MOSFET, a
potentiometer, and an encoder), and D183: the ATmega2560, a chip of 256 KB
with its 22-bit program counter, eleven ports, six timers, four serial
ports, and sixteen channels, with the figures of its data sheet, its pins on
its TQFP of 100 pins, and text sent to any of its serial ports; and D185:
a heater, a thermistor, and the bodies of a board they are in, with a fan
that cools a body, a body's temperature followed in time and reported
with `heat`, the findings `too hot` and a heater `over rating`, and `every`
for the samples of a body; and D187, after an agent built a conveyor whose
key powers its control system: power over time, a chip that starts from its
reset when its power comes and stops when it goes, the same for logic and
the small parts, a button that is closed at rest, a diode, the input of a
regulator held to its rating, the level of a net that a weak high and a weak
low both reach, and how many changes `watched` keeps; and D190: lines sent
to a serial port a line at a time, each after the board answers the one
before, as a host sends them, with a bound of time for an answer that does
not come; and D192: a run that keeps up with a fast wave, each of its edges
worked out exactly, and no wave followed by its share of time; and D191,
after an agent built a printer's board from the skill's text alone: the
copper of each net held to the current the run finds through it, and a
MOSFET's heat, its conduction and its switching, held through its package
to its junction's rating; and D194: the run seen in the schematic as well,
with the level and the voltage of each net, the lights, the motors, and the
current of each part, in [the schematic](schematic.md#a-run-in-the-schematic);
and D196: a part's figures are its own or plainly none, from a part file
written from its data sheet or from its board, the typical figures of its
kind said in the report as assumed, its ratings held to its own figures
alone, a regulator's dropout as a line of its current, and the laws the run
keeps, each with its test; and D197: power in is power out and the losses,
each part's power counted by its elements, and a sensor's output fed by its
own supply; and D204: a capacitor holds its charge; and D206: capacitors and
windings carried in one linear state, so that an LC rings, an inductor, a
winding's freewheel along its diodes' curve, and a pulse held to its part's
rating; and D207: a sensor chip on the I2C or the SPI bus as a part file
of its register map, which reads the world's quantity through its own scale,
range, rate, filter, and noise as its configuration registers set them, SPI
as a bus of its own with its parts, and an SSD1306 display built in, whose
pixels the board view, the schematic, a world object, and a picture of the
command show; and D208: the RP2040, the first chip of a second family, run by
BaseHalf's own code, an ARMv6-M core, its peripheral blocks, and the chip
described as data, from its boot ROM through the flash on its QSPI pins to
its firmware as the Arduino core writes it, with its supplies and its core
regulator, its pins on its QFN of 56, and USB CDC as a serial port; and
D210: every sensor of a board alone takes what it reads over the run, in
one form, the request's `sense` (an analog sensor its quantity, a
potentiometer its wiper as a hand turns it, an encoder its cycles, each
edge at its own time, a sensor chip its quantities as before), a sensor of
a quantity the run does not work out, as a soil's moisture, light, or a
gas, read through its own curve and said to be given, and the air of a run
as an expression of the time; and
D211: the report tells the truth, after seven agents' trials: a freewheel's current
is its diode's, held by its peak and its mean, a winding cut off goes on
through what conducts, a MOSFET's avalanche among them with its energy, a
supply's lead in the circuit and a power-up held to the supply's own figures
and a USB-C sink's 10 µF, a regulator, a light, and a diode on the piece of
their curve that what the capacitors and windings carry puts them on at every
moment, a part's output measured from its own ground, and a part's power
decided by the solve, which the levels follow; and
D212: a chip does what its silicon does and says what the run does not run:
an EEPROM in each AVR chip by its data sheet, erased at a new chip and
written from the Arduino command line's `.eep` file where the board names
one, the watchdog of each AVR chip with its reset and its interrupt and the
cause of each reset in MCUSR, the RP2040's watchdog reset and its boot ROM's
USB boot, each chip's blocks that the run does not run listed in its
description and said beside the chip when firmware writes their registers,
a run that cannot go on stopped and said, and USB read as a host reads it:
the device's descriptors at enumeration, in the host's own time, and its
HID reports decoded; and
D213: a part's registers as wide as its data sheet says, one to four bytes
each in its own order, with what its pointer does after a register's last
byte (it stays, goes on, or wraps), fields that a write only clears or
leaves, an address that several pins set, a sensor's first reading and the
place of its count in its bytes, fields whose behaviour the run does not run
said where firmware writes them; and a part that keeps time as a form of
the part file: its registers counting seconds to years in BCD as a calendar
carries, leap years included, on its crystal at its frequency with its
spread said, set by firmware's writes and read whole, from a new part's
reset or from the time the board or the request gives, on its battery while
the board's supply is off, with its square waves and its alarms on its
pins)
Decisions: [D163](../decisions.md#d163--a-board-runs-its-microcontrollers-firmware-against-a-circuit-of-digital-nets-and-reports-what-it-did-new-2026-11-29),
[D164](../decisions.md#d164--a-chip-of-ones-own-is-logic-that-a-synthesizer-wrote-as-gates-and-a-board-runs-it-beside-its-microcontroller-new-2026-11-29),
[D165](../decisions.md#d165--a-run-knows-the-buses-at-the-level-of-bytes-what-the-chips-bus-hardware-sent-a-part-on-the-i2c-bus-serial-input-and-what-the-chip-measures-new-2026-11-29),
[D168](../decisions.md#d168--a-run-works-out-the-currents-of-its-board-at-rest-holds-each-part-to-its-ratings-and-says-how-long-a-battery-lasts-new-2026-11-29),
[D170](../decisions.md#d170--a-light-is-lit-by-its-current-along-its-curve-a-run-takes-set-and-it-finds-a-regulator-held-off-a-chip-below-the-supply-its-clock-needs-and-a-usb-c-sink-without-its-resistors-new-2026-11-29),
[D173](../decisions.md#d173--the-figures-of-the-parts-a-board-runs-with-are-their-makers-each-with-its-place-a-pin-of-35-ω-at-3-v-the-curve-of-a-light-of-indium-gallium-nitride-a-regulators-dropout-in-proportion-to-its-current-and-its-heat-by-its-package-and-the-air-and-a-usb-c-sinks-rd-as-its-whole-resistance-new-2026-11-29),
[D175](../decisions.md#d175--what-an-agent-who-built-a-battery-sensor-could-not-find-tqfp-and-lqfp-fitted-to-their-outlines-headers-numbered-across-a-pin-on-several-pads-the-current-of-a-small-part-a-serial-input-that-floats-a-frequency-and-its-duty-over-one-span-a-pour-joined-by-two-spokes-or-none-and-a-nets-width-in-kicad-new-2026-11-29),
[D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30),
[D183](../decisions.md#d183--a-board-may-run-an-atmega2560-its-256-kb-with-the-22-bit-program-counter-eleven-ports-six-timers-four-serial-ports-and-sixteen-channels-by-its-data-sheet-new-2026-11-30),
[D185](../decisions.md#d185--a-board-heats-a-body-that-its-thermistor-reads-and-its-fan-cools-and-a-world-records-the-trail-a-point-leaves-while-a-joint-feeds-new-2026-11-30),
[D187](../decisions.md#d187--a-part-runs-while-it-has-power-at-every-moment-of-a-run-controls-latch-buttons-may-be-closed-at-rest-and-what-a-run-left-silent-is-said-new-2026-11-30),
[D190](../decisions.md#d190--a-trail-is-made-on-the-object-that-moves-under-it-at-any-speed-of-its-feed-several-to-an-object-and-a-board-is-sent-its-lines-one-at-a-time-after-each-answer-new-2026-11-30),
[D192](../decisions.md#d192--a-boards-run-keeps-up-with-a-fast-wave-by-working-each-of-its-edges-out-exactly-and-follows-no-wave-by-its-share-of-time-new-2026-11-30),
[D191](../decisions.md#d191--a-route-the-router-refuses-is-refused-alone-footprints-keep-the-pitch-of-their-outlines-and-a-run-holds-the-copper-of-each-net-to-its-current-and-a-mosfet-to-its-heat-new-2026-11-30),
[D194](../decisions.md#d194--a-board-has-a-schematic-that-basehalf-draws-from-its-parts-and-nets-and-that-shows-the-circuit-working-while-the-board-runs-new-2026-11-30),
[D196](../decisions.md#d196--an-engine-of-real-physics-and-real-circuits-the-laws-it-keeps-a-parts-figures-from-its-own-data-sheet-or-plainly-none-and-the-mass-of-every-object-new-2026-11-30),
[D197](../decisions.md#d197--the-laws-the-engine-did-not-keep-yet-each-proved-against-its-closed-form-and-made-to-hold-where-the-solver-lets-it-new-2026-11-30),
[D204](../decisions.md#d204--a-capacitor-holds-its-charge-its-voltage-a-state-of-the-run-carried-exactly-between-the-runs-moments-new-2026-12-01),
[D206](../decisions.md#d206--a-capacitor-and-a-winding-ring-together-a-windings-freewheel-follows-its-diodes-curve-and-a-pulse-is-held-to-its-parts-rating-new-2026-12-01),
[D207](../decisions.md#d207--a-sensor-chip-on-a-bus-is-a-part-file-of-its-register-map-that-reads-the-world-spi-is-a-bus-of-its-own-and-an-ssd1306-shows-its-pixels-new-2026-12-01),
[D208](../decisions.md#d208--the-rp2040-runs-its-real-firmware-in-a-boards-run-the-first-chip-of-a-second-family-built-as-basehalfs-own-code-an-armv6-m-core-peripheral-blocks-and-the-chip-described-new-2026-12-01),
[D210](../decisions.md#d210--a-persons-hand-acts-on-a-running-world-from-outside-with-a-persons-force-and-what-the-world-does-not-model-is-given-over-time-and-said-to-be-given-new-2026-12-01),
[D211](../decisions.md#d211--the-circuits-report-tells-the-truth-a-freewheels-current-is-its-diodes-a-winding-cut-off-goes-somewhere-a-power-up-is-held-to-its-supply-a-parts-output-is-measured-from-its-own-ground-and-a-part-has-power-by-the-solve-new-2026-12-01),
[D212](../decisions.md#d212--a-chip-does-what-its-silicon-does-and-says-what-the-run-does-not-run-its-eeprom-its-watchdog-the-rp2040s-usb-boot-and-usb-as-a-host-reads-it-new-2026-12-01),
[D213](../decisions.md#d213--a-parts-registers-are-as-wide-as-its-data-sheet-says-and-a-part-that-keeps-time-counts-it-on-its-crystal-and-its-battery-new-2026-12-01)
[D232](../decisions.md#d232--lights-in-a-row-carry-one-current-the-solve-tries-a-dark-light-whose-ends-nothing-reaches-and-the-levels-light-a-light-through-the-others-new-2026-12-12),
[D234](../decisions.md#d234--a-supply-holds-its-pins-over-its-own-0-v-and-a-part-reads-a-level-over-its-own-ground-new-2026-12-12),
[D235](../decisions.md#d235--a-bridge-as-its-data-sheet-has-it-its-table-its-switches-drop-and-its-logics-supply-new-2026-12-13),
[D240](../decisions.md#d240--a-diodes-surge-is-held-by-the-heat-of-its-pulse-over-the-width-its-data-sheet-gives-it-for-not-by-its-peak-new-2026-12-13),
[D241](../decisions.md#d241--a-regulators-junction-follows-its-heat-over-time-through-its-package-and-is-over-its-rating-when-it-passes-its-most-new-2026-12-13),
[D242](../decisions.md#d242--a-chip-resistors-film-follows-its-heat-over-time-by-its-sizes-curve-of-a-single-pulse-new-2026-12-13),
[D243](../decisions.md#d243--a-batterys-voltage-follows-the-charge-it-has-given-behind-its-inside-resistance-new-2026-12-13),
[D244](../decisions.md#d244--a-supply-at-its-current-limit-gives-that-current-and-its-voltage-falls-to-what-its-load-takes-new-2026-12-13),
[D245](../decisions.md#d245--a-chips-brown-out-detector-holds-it-in-reset-at-the-level-its-fuses-set-and-a-chip-starts-after-its-start-up-time-new-2026-12-13),
[D246](../decisions.md#d246--an-adc-reads-what-its-sample-and-hold-took-new-2026-12-13),
[D247](../decisions.md#d247--the-report-gives-the-voltage-of-each-net-a-parts-pin-is-on-new-2026-12-13),
[D248](../decisions.md#d248--a-parts-mean-current-is-what-it-carried-by-the-states-own-exponential-new-2026-12-13),
[D255](../decisions.md#d255--a-chip-goes-over-the-turns-of-a-loop-that-changes-nothing-at-once-and-ends-where-running-each-of-their-instructions-ends-to-the-bit-new-2026-12-13),
[D256](../decisions.md#d256--a-parts-quantities-between-two-moments-are-its-laws-functions-of-time-a-films-and-a-regulators-heat-followed-by-its-closed-form-their-hottest-where-the-law-puts-it-new-2026-12-13),
[D257](../decisions.md#d257--a-chip-decodes-each-instruction-of-its-program-once-and-runs-it-as-decoding-it-each-time-runs-it-to-the-bit-new-2026-12-13)
Related: [boards](boards.md), [the schematic](schematic.md), [worlds](worlds.md),
[agent skill](agent-skill.md), [dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md)

## The rule

**A board that is written can be run.** The board file says what each part
is, the firmware is the file a compiler wrote, and BaseHalf's engine runs
that firmware in a model of the microcontroller, against the circuit the
nets make. It reports what the board did: which lights were on and when,
what a serial line said, how often a net rose, which bytes went over a
bus and what answered them, how much current each part carried, and what
in the circuit cannot be right. An agent runs it from a command as it runs
a test, and a person sees it on the board.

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

- In the board view: pressing a button of the board with the keyboard,
  text sent to the board's serial port, a voltage given to a pin, and the
  traffic of a bus. The level and the voltage of a net while the board
  runs, and the current of a part, are shown in the schematic
  ([the schematic](schematic.md#a-run-in-the-schematic), D194).
- A part on a bus whose behaviour is more than registers, fields, and the
  quantities its outputs carry (a sensor with a program of its own, as a
  time-of-flight sensor's, a memory of two address bytes), and a display
  but the SSD1306 (D207).
- The lines of a bus moved bit by bit: a bus that firmware makes by
  toggling pins, the two buses of the ATtiny85, and logic of one's own on
  the lines of a bus.
- Logic as a bit file for a programmable part, and as a layout for
  silicon: both begin with the logic this specification runs.
- Other families of microcontrollers than the AVR's and the RP2040's (D208):
  the next chip of the RP2040's core is planned in [unresolved](#unresolved).
  The RP2040's boot ROM is run without its floating point library, whose
  licence does not allow shipping it: BaseHalf's own code does what that
  library does ([the RP2040](#the-rp2040)).
- What changes in time within a state of the circuit and what alternates,
  but a capacitor's charge and a winding's current, carried together
  (D187, D204, D206), a winding's current on its diodes' curve after its
  way opens (D206), and the pieces of lights, diodes, and regulators they
  carry (D211): a signal of a frequency, and brightness. They are a
  simulator's, a tool the user's machine has, as the synthesizer is. The
  figures of parts
  away from 25 °C (the air of a run rates the heat a regulator takes and
  is what a body loses its heat to, and a thermistor follows its body,
  D185; no other figure follows a temperature), and the ratings of a part
  by its maker's number from a catalogue.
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
takes, or an object with `file`, the part file of the part
([part files](#part-files), D196):

| `is` | Pins it needs | What it takes | What it does |
| --- | --- | --- | --- |
| `supply` | those named in `volts`, and those `cc` names | `volts`: a voltage for each pin, one of them 0, the end the others are over (D234); and for [the currents](#the-currents-of-a-run) `ohms`, `amps`, `capacity`; for a battery `curve` and `charge` ([a battery over time](#a-battery-over-time), D243); for a supply that limits its current `limitAmps` ([a supply at its limit](#a-supply-at-its-limit), D244); for a USB-C receptacle `cc`, its two CC pins, with `ccDetects` ([a USB-C sink](#a-usb-c-sink)) | drives each of those pins: high for more than 0, low for 0 |
| `regulator` | `VIN`, `GND`, `VOUT`, and the pin `enable` names | `volts`: its output; `enable`, the name of its enable pin, with `enableVolts` ([a regulator's enable](#a-regulators-enable)); and for the currents `amps`, `dropout`, `dropoutLeast`, `quiescent`, `watts`, `junction`, `inputVolts` | drives `VOUT` high while `VIN` is high, `GND` low, and its enable, where it names one, not held low |
| `resistor` | pads 1 and 2 | for the currents, its ohms in the part's `value` or as `ohms`, and `watts` | joins its two nets weakly |
| `led` | `A`, `K` | for the currents, its colour in the part's `value`, and `volts`, `amps` | is on while `A` reaches a high and `K` a low; where the currents are worked out, while it carries 1 mA or more ([a light that is lit](#a-light-that-is-lit)) |
| `diode` | `A`, `K` | for the currents `volts`, `amps`, `reverseVolts`, and `surge` with `surgeSeconds` ([a diode](#a-diode), [a pulse](#a-pulse)) | carries a high from `A` to `K` and a low from `K` to `A`, weakly, and nothing back |
| `capacitor` | pads 1 and 2 | its farads in the part's `value` or as `farads`; `ohms`, `volts`, `leakage`, `ripple` ([a capacitor](#a-capacitor)) | carries no level |
| `inductor` | pads 1 and 2 | its henries in the part's `value` or as `henries`; `ohms`, `amps` ([a winding](#a-winding), D206) | joins its two nets weakly |
| `button` | pads 1 and 2, or the two that `between` names | `between`, where they are not 1 and 2: the two pins the switch joins, `[1, 3]`; `normally`, `"open"` unless given, or `"closed"` for a switch that is closed at rest | joins its two nets while it is pressed; one that is `"normally": "closed"` joins them while it is not pressed, and parts them while it is |
| `atmega328p`, `attiny85`, `atmega2560` | the chip's own names: `VCC`, `GND`, `PB0`… | `clock` in hertz; `firmware`, the path of an Intel HEX file from the board file's folder; `eeprom`, the path of the Intel HEX file its EEPROM is written from, the Arduino command line's `.eep` file (D212); `fuses`, its fuse bytes ([its brown-out detector](#its-brown-out-detector), D245) | runs the firmware ([the ATmega2560](#the-atmega2560) for the third), with its EEPROM and its watchdog ([what a chip does of itself](#what-a-chip-does-of-itself)) |
| `rp2040` | the chip's own names: `IOVDD`, `DVDD`, `VREG_VIN`, `GND`, and those it uses of `VREG_VOUT`, `USB_VDD`, `ADC_AVDD`, `GPIO0`… | `clock`, the frequency of its crystal in hertz; `firmware`, the path of a UF2 file or of a binary image from the board file's folder | runs its boot ROM, which runs the firmware from the flash on its QSPI pins ([the RP2040](#the-rp2040), D208) |
| `flash` | `CS`, `CLK`, `IO0`, `IO1`, `IO2`, `IO3`, `VCC`, `GND` | `bytes`, what it holds; and for the currents `amps` | holds what an RP2040 runs, which the chip reads through its QSPI pins ([its flash](#its-flash)) |
| `i2c` | `SDA`, `SCL`, `VCC`, `GND`, the pins its address is set by where it names them, and those of its `battery` and its `outputs` | `address`; `registers`, what each holds at the start, with its name, its width, its fields, and whether it is only read; `pointer`, what its pointer does after a register; `senses`, the quantities its outputs carry; `counts`, `crystal`, `battery`, `outputs`, `alarms`, and `time` for a part that keeps time; `notRun`; and for the currents `amps`, the current it draws from its supply | answers the chip's I2C bus at its address, as registers that are read and written, a sensor chip's outputs as its configuration sets them, and a clock's count: [a part of registers](#a-part-of-registers), [a sensor chip](#a-sensor-chip), [a part that keeps time](#a-part-that-keeps-time) |
| `spi` | `MOSI`, `MISO`, `SCK`, its select pin (`CS` unless `select` names another), `VCC`, `GND`, and those of its `battery` and its `outputs` | `modes`, the SPI modes it takes; `read` and `multiple`, the bits of its first byte; and as `i2c` takes them, `registers`, `pointer`, `senses`, `counts` and what goes with it, `notRun`, `amps` | answers the chip's SPI bus while its select pin is low: [a part of registers](#a-part-of-registers) |
| `ssd1306` | on I2C `SDA`, `SCL`; on SPI `MOSI`, `SCK`, `CS`, `DC`; `VCC`, `GND`; and `RES` where it names one | `bus`, `"i2c"` or `"spi"`; `address` on I2C, 60 or 61; `rows`, its panel's, 64 or 32; `pump`, whether its panel takes its voltage from the chip's own charge pump; `amps` | keeps the frame of a 128-column display from its commands and data: [a display](#a-display) |

- The pin names of a microcontroller in `pins` are the chip's own port
  names, so that the board file is the one place that says which pad is
  which pin. A pin the firmware uses and the part does not name is not
  connected, and counts as that. A pin of the chip on several pads, as the
  ground of an ATmega328P on pads 3, 5, and 21 of its TQFP, is given its
  pads as a list, `"GND": [3, 5, 21]`, and is one pin of the model: its
  pads are one node, the net that names it (D175).
- `firmware` is the program alone, as a compiler wrote it: with the Arduino
  command line, the file `<sketch>.ino.hex` and not the one
  `_with_bootloader`. The run starts the chip at address 0, where the
  program begins, as a chip without a bootloader starts. An RP2040's
  `firmware` is what its flash holds: `<sketch>.ino.uf2` or
  `<sketch>.ino.bin` of the Arduino core for the RP2040, from which the
  chip's boot ROM starts it as the chip does ([the RP2040](#the-rp2040)).
- `eeprom` (D212) is what an AVR chip's EEPROM holds when the board is made:
  an Intel HEX file of its bytes from address 0, as the Arduino command line
  writes `<sketch>.ino.eep` beside the HEX file from a sketch's `EEMEM` data.
  Without it the EEPROM is erased, every byte 0xFF, as a new chip's is
  ([its EEPROM](#its-eeprom)).
- `clock` is the frequency the chip runs at on the board: its crystal's,
  its resonator's, or its own oscillator's. The run runs the firmware at
  that frequency and knows nothing of the frequency the firmware was built
  for: firmware built for another runs with all of its timing scaled by the
  ratio. Built for 16 MHz and run at 8 MHz, it sends at half the speed it
  was written for (4807 baud for 9600), its bus runs at half its clock, and
  its delays last twice as long; the report's `serial` and `i2c` say the
  speeds they ran at.
- A button with four pads has two on each side of its switch, and which
  two are one side differs from part to part: `between` names one pad of
  each side, from the part's drawing. Two pads of one side that the
  footprint numbers apart are both put into the side's net.
- A model that needs a pin its part does not have is an error of the file,
  with its place and line, as is a model the engine does not have, and
  more than one microcontroller on a board.
- A board has one or more supplies. A microcontroller runs only while it
  has power, at every moment of the run: it starts from its reset when its
  power comes and stops when it goes ([power over time](#power-over-time)).
  A supply that names its CC pins
  gives its volts only while one of them has its resistor to the ground
  ([a USB-C sink](#a-usb-c-sink)), and a regulator that names its enable
  gives nothing while that pin is held low or by nothing
  ([a regulator's enable](#a-regulators-enable)).
- **A part's `pins` are trusted.** BaseHalf never holds the names in
  `pins` against the part's data sheet: a model follows the names the file
  gives, so a regulator whose pad numbers for `VIN` and `VOUT` are swapped
  runs as if it were right, while the copper joins the supply to its
  output. Which pad is which pin is the agent's to hold against the
  pinout in the data sheet, as the [footprint](boards.md) is.
- **Actuators.** A part may also be a `motor`, a `bridge` (a motor driver),
  a `stepper` (a step driver with its motor), a `servo`, a `mosfet`, a
  `potentiometer`, or an `encoder`, each with its rated figures
  ([running a world, "Actuators on a board"](world-running.md#actuators-on-a-board)).
  A board with them runs alone as it runs in a world, its actuators free,
  and its report has `actuators`
  ([running a world, "In a board's report"](world-running.md#in-a-boards-report)).
- **Heat.** A part may also be a `heater` or a `thermistor`, and a board
  file may have `bodies`, which its heaters heat, its thermistors read, and
  its motors with `cools` cool
  ([running a world, "Heat"](world-running.md#heat), D185). A board runs
  its heat alone as it does in a world, and its report has `heat`.

## Part files

A specific part is data the user or an agent brings: the engine holds no
catalogue of named parts (D196). A part file holds one real part's figures,
each with the place in its data sheet it came from, and a part of a board
names it in its model, as it names a footprint file:

```json
{ "name": "U1", "footprint": "sot223", "at": [-15, 0], "value": "AMS1117-3.3",
  "model": { "file": "parts/AMS1117-3.3.part.json" } }
```

```json
{
  "part": 1,
  "name": "AMS1117-3.3",
  "maker": "Advanced Monolithic Systems",
  "datasheet": "Advanced Monolithic Systems, AMS1117 1A Low Dropout Voltage Regulator",
  "package": "SOT-223",
  "pins": { "GND": 1, "VOUT": 2, "VIN": 3 },
  "model": { "is": "regulator", "volts": 3.3, "dropout": 1.1, "dropoutLeast": 1.1, "amps": 0.8,
             "quiescent": 0.005, "inputVolts": 15, "junction": 125 },
  "from": {
    "volts": "page 2 of 8, Electrical Characteristics: 3.300 V, typical",
    "dropout": "page 3 of 8, Electrical Characteristics: 1.1 V typical at 0.8 A",
    "dropoutLeast": "page 1 of 8: at most 1.3 V, decreasing at lower load currents; no lower figure is given",
    "amps": "page 3 of 8: the dropout is given up to 0.8 A (note 4)",
    "quiescent": "page 3 of 8, Electrical Characteristics: 5 mA typical",
    "inputVolts": "page 2 of 8, Absolute Maximum Ratings: 15 V",
    "junction": "page 2 of 8, Absolute Maximum Ratings: 125 °C"
  }
}
```

- **Its name** ends in `.part.json`, and the board names it by its path from
  the board file's folder, as `"model": { "file": "parts/AMS1117-3.3.part.json" }`.
  It is read with the files the board shares sizes with and its footprint
  files, by the command and by the window alike, and a change of it starts a
  run in the board view again as a change of the board does.
- **Its fields**: `part`, the version of its format, 1; `name`, the part's
  maker's number; `datasheet`, the document its figures are from, by its
  maker, its number, and its date or revision, or the path of the manual in
  the workspace (a PDF the user put there, which BaseHalf shows); `maker`
  and `package` where it gives them; `pins`, the part's pins by their names
  in its data sheet, each with the number of its pad, or a list of them, as a
  board's `pins` are written; `model`, the part's model with `is` and its
  figures, written as a board's model is; and `from`, where in the data sheet
  each figure of the model is from, by the figure's field. The models a part
  file may hold are those whose figures are a data sheet's: `regulator`,
  `diode`, `led`, `mosfet`, `bridge`, `stepper`, `servo`, `motor`, `sensor`,
  `potentiometer`, `thermistor`, `capacitor` (D204), `inductor` (D206), and `i2c` and `spi`,
  a part of registers and a sensor chip by its register map (D207). A chip the engine executes is no part
  file's: its figures are the engine's own ([what a part is in the solve](#what-a-part-is-in-the-solve)),
  and neither is a display's controller, whose commands are behaviour and
  not data ([a display](#a-display)).
  The `from` of a part of registers says where each of its top fields is
  from, and each register, each field, and each of its quantities says its
  own place with `from` in it ([a part of registers](#a-part-of-registers)):
  `"0x6B": { "name": "PWR_MGMT_1", "holds": "0x40", "from": "RM p. 41, Register 107" }`,
  and a quantity's `"from": "PS p. 13"` beside its `scale` (D214 says it in
  the skill, where the first benchmark's balancer found it by the refusal);
  so do its `counts`, its `battery`, each of its `outputs`, and each of its
  `alarms` (D213). Its `time` is no figure of a part: it is the board's or
  the request's, and a part file that gives it is an error.
- **What BaseHalf checks of it**, each wrong thing an error of the board at
  the model's `file`, which says the part file's own place and line:
  - its format: its fields, its version, and text where text is written;
  - its figures, as a board's model is read: each in the unit of its field
    and in its range, and together in physical sense, so that a figure in
    another unit is found (a regulator's own current not below the most it
    gives, as 55 written for 55 microamperes; its dropout far above its
    output, as 250 written for 250 millivolts; its input's most below its
    output), and the figures the model needs (a regulator's `volts`, a
    sensor's `senses` and `curve`);
  - that each figure of its model says where in the data sheet it is from,
    and that `from` names no figure the model does not give;
  - its pins against the footprint the board gives the part: each pin's pad
    is a pad of the footprint, and the model's pins are among its pins; a
    pin whose pad the footprint lacks is said once, there, and not again as
    a pin the model lacks;
  - its package against that footprint: the footprint's name, or the name of
    its footprint file, as letters and digits in lower case, begins with
    the package's, the names one package goes by taken as one (a SOT25 is a
    SOT-23-5, a TO-252 a DPAK). A footprint whose pads the board gives has
    no name to hold it against.
- **A part file and a board together.** The part takes the part file's
  model and its pins. The board may give, beside `file`, what the part file
  does not: what this board makes of the part, as the body a fan cools, a
  thermistor's body, a regulator's enable pin. A figure given in both is an
  error at the board's field: each figure is given once, in one place. The
  part's `pins` on the board, where its part file gives pins, is an error
  too, and the part keeps its part file's pins. What is wrong of the two
  together, as a figure of one that needs one of the other, is an error at
  the board's model.
- **What the run says of it.** A figure the part file gives is the part's
  own: the run assumes nothing of it and holds the part to its ratings.

## Typical figures and a part's own ratings

Each figure a run uses is the part's own, from its part file or its board,
or else the typical figure of its kind, and never another named part's
(D196):

- **A figure a run cannot go without** that the part does not give (a
  motor's winding, a regulator's dropout, a light's forward voltage): the run
  takes the typical figure of the part's kind, which [what a part is in the
  solve](#what-a-part-is-in-the-solve) and [running a world, "Actuators on a
  board"](world-running.md#actuators-on-a-board) give, each with the data
  sheet it was taken from where one was read. The report's `figures` lists
  each figure assumed so, by its field.
- **A figure only needed to hold a part to a rating** (the most current of a
  light, a regulator, a diode, a MOSFET, or a bridge's output; the most
  voltage of an input; the most temperature inside a regulator or a
  MOSFET; the torque a gearbox passes): the part's own alone. A part that
  does not give one is held to none, and the report's `figures` lists the
  rating as not held, by the field that gives it. The ratings of a chip the
  engine executes are its data sheet's, which the engine holds, and a
  resistor's heat by the size of its footprint is the rating of that size of
  chip resistor.
- **What the report says**, in `figures`, by the part's name, only where a
  part has one or the other, and only of figures the run uses: the circuit's
  where the currents are worked out, and a stepper's and a servo's torque and
  rotor in a world:

  ```json
  "figures": {
    "U1": { "assumed": { "dropout": "0.25 V at 600 mA, in proportion to its current: a typical LDO's",
                         "quiescent": "0.055 mA of its own: a typical LDO's" },
            "unchecked": { "amps": "the most current it gives is not held",
                           "inputVolts": "the most voltage of its input is not held",
                           "junction": "its heat is not held: give the most temperature of its inside, \"junction\", with the heat its package takes on this board, \"watts\"" } }
  }
  ```

  So a regulator fed 12 V whose part gives no `inputVolts` is no finding,
  and its report says that nothing held its input; before D196 a typical
  regulator's 6.5 V stood in for its own, said in a message as "the AP2112's
  absolute maximum".

## The circuit

The circuit is the nets of the file, as the file gives them. Whether the
copper joins them is the [check](boards.md#building) of a board; a run does
not draw copper and takes no time for it.

- A net has a level: high, low, or none. A supply, a regulator, and an
  output pin of the microcontroller **drive** their net. Through a
  resistor, and through a pull-up the firmware turns on, a level reaches a
  net **weakly**: it holds while nothing drives the net.
- **A level is over a ground** ([D234](../decisions.md#d234--a-supply-holds-its-pins-over-its-own-0-v-and-a-part-reads-a-level-over-its-own-ground-new-2026-12-12)). A level is a voltage,
  and a voltage is between two points: what a supply's pin drives is over
  the supply's own pin at 0 V, and what a part drives, a microcontroller's
  pin, a regulator's output, a driver's output, a pin of logic, is over the
  part's `GND`. A part's ground is the supplies whose pins at 0 V reach its
  `GND`, through its net, a resistor, a closed switch, and what carries a
  low. A part reads each of its pins over its own ground, and a MOSFET its
  gate over its source: it takes only the levels whose ground is joined to
  its own, as a current that one drives into it comes back to the driver
  only that way. A net that only drivers over another ground hold has no
  level for it, though it has one for them; a weak level of its own side
  then decides, as a pull-down beside its input. Its supply pins are read so
  too: a supply's high on a part's `VCC` or `VM` gives it power only where
  that supply's 0 V reaches its `GND`. Two drivers over grounds that
  nothing joins do not fight over a net: no current goes between them. On a
  board without a supply, a level is over no ground, as before D234. Before
  D234 every pin at 0 V of every supply was one ground, so a motor driver
  on its own supply followed a chip on another whose ground no wire joined
  to its own, which on the desk only hums.
- A regulator that names its enable drives its output only while a high
  reaches the enable's net, driven or weakly. Where a weak high and a weak
  low both reach it, as on a divider, the levels count it as on, and the
  enable's voltage decides where the currents are worked out.
- A pressed button makes its two nets one, and so does a button that is
  closed at rest (`"normally": "closed"`) while it is not pressed.
- A diode carries a level weakly, as a resistor does, but one way for each
  level: a high from its anode's net to its cathode's, and a low from its
  cathode's net to its anode's. So a supply behind a diode put in for
  reverse polarity reaches what the diode feeds, and nothing reaches back.
- A MOSFET's body diode, from its source to its drain, carries a level as a
  diode does (D211): a high from its source's net to its drain's, and a low
  from its drain's net to its source's. So a MOSFET in a board's ground
  return, its drain on the supply's 0 V and its source on the board's
  ground, gives the board's ground a low before its gate turns it on, as its
  body diode conducts on the desk.
- **The levels follow the solve** (D211). Where the currents of a state are
  worked out, a MOSFET joins its drain to its source in the levels where the
  solve has it conducting, by its gate over its source (D187), and a
  regulator drives its output where the solve has it giving, by its input
  and its enable over its ground; the solve and the levels are one model of
  the circuit, and a part's power is the solve's ([power over
  time](#power-over-time)). Where the currents are not worked out, the
  levels decide both as this section says. Before D211 a regulator gave in
  the levels only while its input had a high and no low, so one behind a
  diode whose rail a divider to the ground also reached gave nothing at
  7.1 V, and a chip behind it had `no power` while the currents ran it.
- An LED is on while its anode's net is high and its cathode's low, by
  whatever way the levels come. Lights in a row light each other's way
  (D232): a high reaches a light's anode through the lights before it, each
  from its anode to its cathode, and a low reaches its cathode through the
  lights after it, where nothing else gives the net between them a level.
  The levels of those nets are not so made: what comes through a light is
  short of a level by the light's forward voltage. Before D232 the net
  between two lights in a row had no level, so neither light was lit by its
  levels, and a `dim` light among them was no finding. Where the
  [currents](#the-currents-of-a-run) are worked out, its current decides in
  their place ([a light that is lit](#a-light-that-is-lit)).
- The circuit is worked out again whenever an output of the microcontroller
  changes, a button is pressed or let go, and at the start.

What the engine finds wrong, each a **finding** with its kind, where it is
(`U2.PB1`, or a net), and the time it was first so:

- `conflict`: two drivers hold one net to different levels. A light whose
  way leads to such a net is not lit: the net has no level.
- `floating`: the firmware reads an input that nothing drives and no
  pull-up holds, or that only drivers over a ground not joined to the
  chip's hold (D234). It is found when the port is read, and not before.
  An input of a motor driver, of a step driver, or of a servo, a MOSFET's
  gate, and a regulator's enable that only drivers over another ground hold
  are `floating` from the moment they are so, with the drivers that hold
  them and the fix: join the grounds. An
  input on a net with no other part of the circuit on it is not found so:
  that net leads off the board, through a connector or a test point, and
  what comes in there is not the board's to hold. A regulator's enable
  that no level reaches, in a net or in none, is `floating` before the
  run ([a regulator's enable](#a-regulators-enable)). The receiver of the
  chip's serial port, while it is on, reads its pin at every moment, as a
  port read reads its pins: its pin (`PD0` of an ATmega328P) is `floating`
  from the first moment its receiver is on and nothing holds its net to a
  level and no pull-up holds it, also where the pin is in no net, which
  nothing can drive and from which the receiver takes noise for bytes; its
  net leading off the board is not found so, as for a port read. The fix in
  the message is the pin's own pull-up, a resistor to the supply, or a part
  that drives the line (D175). A port read, which reads every pin of its
  port, used or not, finds no pin in no net.
- `no power`: a part that needs power and had none where it was to work: a
  microcontroller, a logic part, a clock, a reset, or a part on the I2C bus
  that had no power at any moment of the run, and so never ran; a motor
  driver told to drive, and a step or a pulse that comes to a step driver or
  a servo, while it has none ([power over time](#power-over-time)). A part
  that has power for some of the run and not for the rest is no finding: a
  key or a regulator's enable that switches the board off is a design, and
  the report says when the power came and went.
- `no pull-down`: a CC pin of a USB-C receptacle without its resistor to
  the ground, found before the run ([a USB-C sink](#a-usb-c-sink)).
- `unknown`: a net that a weak high and a weak low both reach. Where the
  [currents](#the-currents-of-a-run) are worked out, such a net has a
  voltage, and an input of the microcontroller on it reads by that
  voltage ([the solve](#the-solve)): it is `unknown` only when the voltage
  lies between what reads low and what reads high, and only when the
  firmware reads the pin, as `floating` is found. What the run says of such
  a net's level, in `watched` and to the window, is then the level of its
  voltage, and a MOSFET's gate on it conducts by its voltage, which the
  levels of the nets it switches follow ([the level of a net that both
  reach](#the-level-of-a-net-that-both-reach)).
- `no resistor`: an LED that lights with no resistor on its way.

Where the currents are worked out, three more: `over rating`
([what is too much](#what-is-too-much)), `dim` and `low supply`
([what is too little](#what-is-too-little)). On a board with bodies, one
more: `too hot`, a body above the highest temperature it takes
([running a world, "Heat"](world-running.md#what-is-found)). And where a
request sends lines a line at a time with a `wait`, `no answer`: a line
whose answer did not come within it, at the port's receiving pin
([a line at a time](#a-line-at-a-time-as-a-host-sends), D190).

The time of a finding, its `at`, is the time it was first so, in seconds of
the run. A finding that is so before the run begins, as `no power`, `not on
the bus`, `same address`, `no pull-down`, and an enable or a port of logic
that floats, is at 0: the board is so from its start, and every finding has
its `at` (D175).

The report ends with what a run does not model, in one sentence: voltages
and currents, timing of parts that are not the microcontroller, and
whether the copper joins the nets. A run whose
[currents](#the-currents-of-a-run) are worked out says in their place what
a solve at rest leaves out.

### The level of a net that both reach

A net that a weak high and a weak low both reach is `unknown` to the levels
of the circuit: a divider, or a gate driven through a resistor from a pin
and held low by another, as a MOSFET's gate is. Where the currents of the
state are worked out, such a net has a voltage, and its level is that of
its voltage (D187):

- The voltage is measured from the lowest of the levels that reach the net
  to the highest: from the voltage of the nets of the drivers that hold it
  low to that of the nets of the drivers that hold it high. From 0.6 of the
  way it is high, up to 0.3 of it low, and between them not known, as an
  input of the microcontroller reads its net against its supply. So a gate
  that a pin at 5 V drives through 100 ohms and 100 kilohms hold low, at
  4.995 V, is high, and the middle of two equal resistors is not known.
- This is the level a run says of the net: in `watched`, and the runner's
  level of a net, which the window asks.
- A MOSFET conducts by the voltage of its gate over its source where the
  currents are worked out, as before; the levels of the circuit then join
  its drain to its source while it conducts, so the nets it switches have
  the levels of what it does.
- An input of the microcontroller reads such a net by its own thresholds,
  against its supply, as [the solve](#the-solve) says, and logic of one's own
  reads it as not known, as before.

## Power over time

A part that needs power runs only while it has it, at every moment of a run
and not only at its start (D187). A board whose chip has no power at the
start runs its firmware when the power comes, from its reset: a key that
closes the supply's way, a regulator whose enable rises. A chip whose power
goes stops, and starts again from its reset when it comes back, as a chip on
the desk does.

- **When a microcontroller has power.** Where the currents of the state are
  worked out, by the solve alone (D211): while its `VCC` and its `GND` have
  voltages, which a source reaches, and its supply, its `VCC` over its
  `GND`, is 1.8 V or more; a state whose currents are not worked out, as one
  of a `conflict`, is taken by its levels. Where the currents are not worked
  out, while its `VCC` reaches a high and its `GND` a low, by the levels of
  the circuit. Before D211 a chip had power where both held, and the levels
  and the solve disagreed: a chip whose ground returns through a MOSFET that
  the solve had conducting was `no power` by its levels. 1.8 V is the least
  supply at which its data sheet runs any
  grade of it at any clock (A §29.3, Fig. 29-1: the ATmega328P from 1.8 V up
  to 4 MHz; T, the ATtiny85V from 1.8 V; M Figs 31-1 and 31-2, p. 357: the
  ATmega2560V from 1.8 V up to 2 MHz), which is also the lowest level of
  their brown-out detectors. Between 1.8 V and what its clock needs, it runs
  and is `low supply` ([what is too little](#what-is-too-little)); below
  1.8 V it does not run, and `low supply` is not said of it.
- **An RP2040** (D208) has three supplies it needs, by R §2.9 and Table 655
  (p. 598): `IOVDD`, which its pins drive from and its inputs read against,
  and which is the chip's supply wherever this specification says a chip's
  `VCC`; `DVDD`, its core's; and `VREG_VIN`, the input of its core
  regulator, which also feeds its power-on reset and its brown-out
  detector, and so must be powered even where the regulator is not used
  (R §2.9.3). It has power while each of them reaches a high and its `GND`
  a low, and where the currents are worked out, while `IOVDD` and
  `VREG_VIN` are 1.62 V or more and `DVDD` 1.05 V or more, the least of
  Table 655. Its core regulator is a part of the run of its own,
  `U1/VREG` for a chip `U1` ([the RP2040](#its-supplies)): it gives 1.1 V at
  `VREG_VOUT` while `VREG_VIN` has power, and the board joins `VREG_VOUT`
  to `DVDD`, as R's single supply of 3.3 V does (§2.9.7.1). So a board that
  leaves `VREG_VOUT` off `DVDD` has no power at `U1.DVDD`, and its finding
  says the way stops at the regulator's output.
- **A power-up** is a start from the reset, as at the start of a run: the
  firmware from address 0, its working memory and registers all 0, the
  stack at the top of its memory, every pin an input without its pull-up,
  every timer and serial port as after a reset. Its working memory is 0 at
  each power-up, so that a run is the same however it is cut; a real chip's
  memory holds what it held by chance. An AVR chip's EEPROM keeps what was
  written, as the chip's does, and its MCUSR says a power-on reset, PORF
  (D212). A chip starts at the moment its supply
  holds it, or, where its file gives its low fuse, after the start-up time
  that fuse chooses, at the start of a run too ([its brown-out
  detector](#its-brown-out-detector), D245). Before D245 the start-up time
  was never run.
- **Its `RESET`** (D204). A chip runs while its `RESET` lets it, and is held
  in reset while it does not: it runs nothing, its pins let go as at a
  power-down, and when it is let go it starts from its reset as at a
  power-up, but for what a reset that is no power-on keeps (D212): its
  working memory as it was, and on an AVR chip MCUSR with EXTRF set beside
  the flags it had ([its resets](#its-resets)). A `RESET` in no net, or on a net that no source reaches, is held
  high by the chip's own pull-up and lets it run. Where the currents give
  its net a voltage, the chip is held once `RESET` falls to 0.2 of its
  supply and let go once it rises to 0.9, and between the two it does what
  it did; a chip whose power comes is held until `RESET` rises to 0.9. A
  chip's threshold of `RESET` lies anywhere from 0.2 to 0.9 of its supply
  (VRST, the ATmega328P's System and Reset Characteristics, as BaseHalf's
  authors know it and not read again in D204; the ATtiny85 and the
  ATmega2560 take its figures), so these are where every chip is held and
  let go. Elsewhere a low level holds it. So 10 kΩ from `VCC` and 1 µF to
  the ground on `RESET` hold the chip 23 ms (RC·ln 10) after its power
  comes, and a button from `RESET` to the ground holds it while pressed
  and for as long again after. The run moves to the moment `RESET` passes
  each level as a capacitor carries it ([a capacitor](#a-capacitor)). A
  chip held in reset draws nothing in the run, where a real one draws its
  own current; and its pull-up, 30 to 60 kΩ by A, is no element of the
  solve. An RP2040's is `RUN`, "reset when driven low, run when driven
  high", with a pull-up (R Tables 1 and 640): it is held once `RUN` falls to
  what its inputs read as low at most and let go once it rises to what they
  read as high at least, by its `IOVDD` (0.8 V and 2.0 V at 3.3 V, Table
  646), and its pull-up of 50 to 80 kΩ is no element of the solve either.
- **Its brown-out detector** (D245). Where its fuses set it, an AVR chip is
  also held in reset while its supply is below its brown-out level, with its
  hysteresis, and starts again from its reset after its start-up time once
  its supply is back ([its brown-out detector](#its-brown-out-detector)):
  a brown-out is a reset with its power on, and below 1.8 V it is a
  power-down, as before.
- **A power-down.** The chip stops at the moment its power goes. Its pins
  let go: no output drives a net and no pull-up holds one, so what its pins
  drove falls to what the rest of the circuit holds, and a motor driver
  whose inputs a resistor holds low coasts. It counts no time while it has
  no power, its serial input takes nothing, and a byte that was arriving is
  lost. What it drew was its own current and its pins'; the currents of the
  state it is in from then on have neither.
- **At one moment** a chip powers up once and down once at most: one whose
  supply holds it before it runs and not while it runs, as a battery of
  much inside resistance, starts and stops at that moment, and tries again
  at the next change of the circuit; such a moment counts no time, and the
  report says no span of it.
- **A state that lasted no time.** At a power-up or a power-down the circuit
  is worked out with the parts as they were, and again with them as the
  change of power leaves them, at one moment. The first lasted no time, so
  what it would have found or noted is not: a light that the chip still
  drives the moment its regulator stops, which would be `dim`, and inputs
  that the chip's own pull-ups hold weakly against the rest of the board on
  a supply that went, which would be `unknown`. What the state before it
  found up to that moment is found, and logic that did not settle stays
  stopped and is said.
- **Logic, clocks, resets, and parts on the I2C bus** have power while their
  `VCC` reaches a high and their `GND` a low. Without, they stop: their
  outputs drive nothing, a clock makes no edge, and a part on the bus answers
  nothing. With it again they start as at the start of a run: logic with its
  registers as the netlist begins them (not known, or the values it gives),
  a clock low and rising after half a period, a reset holding its line low
  for its `seconds` from then. A part of registers with a `battery` has
  power from its battery too while its supply gives none, and goes from one
  to the other with no power-down ([a part that keeps time](#a-part-that-keeps-time), D213).
- **Actuators.** A motor driver drives only while its `VM` reaches a high
  and its `GND` a low, a step driver steps only then, and a servo moves only
  while its `VCC` and `GND` do: running a world,
  ["Actuators on a board"](world-running.md#actuators-on-a-board).
- **`no power` of a part that never had it.** A microcontroller, a logic
  part, a clock, a reset, or a part on the bus that had no power at any
  moment of the run is `no power` at its supply pin, at 0, with the pin that
  did not reach its level. Where nothing on the board could give the part
  power, it is found before the run, as before, and the board is not run:
  `ran` is 0. Where something could, as a key or an enable, the board runs,
  and the finding is made at the end of the run if the power never came. A
  part that had power for some of the run is no finding.
- **Where the way from the supply stops** (D195). The finding `no power` of
  a microcontroller says where the way from the supply to its supply pin
  stops: the part nearest the pin, going back along what carries current,
  that has power on its far side and passes none on, and why: a regulator
  that gives nothing, with its input or its enable below what it needs; a
  diode put in backwards, or whose anode is not above its cathode; a switch
  that is open; a MOSFET that does not conduct, its gate over its source
  below its `volts` (D211); a supply that gives nothing, or less than the
  part runs from, or whose resistance within leaves too little. The way to
  its `GND` is sought as the way to its `VCC` is, back to a supply's pin at
  0 V (D211). It is said from the moment the chip's supply was at its most,
  or from the levels at the start where the board is not run, and in every
  finding `no power` of a microcontroller: before D211 one whose pins
  reached no level was told only that "a switch or a regulator's enable"
  never gave it power, where a MOSFET in its ground's way had stopped it. "U1 had no power at any moment of the run …
  0 V" named no part before, and an agent bisected eight commands to find
  where the way stopped.
- **What could give a part power** is sought with each button and contact
  closed or open and each MOSFET conducting or not, as suits each level
  where it is sought: a level comes from a supply's pin, from a regulator
  that could give, and from a pin of a part that could have power (a
  microcontroller's ports, logic, a clock's or a reset's output, a motor
  driver's outputs); it goes through every switch, weakly through a
  resistor and what carries a level as one does, and one way through a
  diode, but not into a net that a supply's pin holds to the other level.
  That is more than a run may reach, so what is found before the run is
  only what no run could change: a supply pin in no net, a net that nothing
  that gives reaches, a regulator whose enable is tied to the ground, a
  battery put in backwards behind a diode. A key of two contacts, one in
  the supply's line and one that holds an enable low while the key is off,
  could give power though no button alone could, and the run sees it.
- **The report** says the spans its `RESET` held the chip while it had
  power, `chip.reset`, where it did (D204), and those its brown-out
  detector held it, `chip.brownOut` (D245). It says each power-up and
  power-down of the microcontroller:
  `chip` has `powered`, the spans in which it had power, each from a
  power-up (0 for one that had power at the start) to a power-down or the
  end of the run. A logic part's entry of `logic` has its own `powered`.
  Each is there only for a part that did not have power for the whole run,
  so the report of a board that had it is as before. The runner says
  whether the chip has power now, and whether the board runs at all. The
  board view runs a board whose chip could have power, as one behind a
  key: its time goes on while its chip waits for its power, and a press of
  the key in the view starts it. A board whose chip nothing could give
  power shows "No power" and does not run, as before.

## The buses

A run knows the buses of a board at the level of bytes
([D165](../decisions.md#d165--a-run-knows-the-buses-at-the-level-of-bytes-what-the-chips-bus-hardware-sent-a-part-on-the-i2c-bus-serial-input-and-what-the-chip-measures-new-2026-11-29)):
what the microcontroller's own bus hardware sends is reported as it
happens, and the parts on its I2C and SPI buses answer it: a part of
registers, a sensor chip that a part file describes by its register map, and
a display (D207).

What of a chip is run, and on which of its pins:

| Chip | I2C | SPI | Serial ports | Measures |
| --- | --- | --- | --- | --- |
| `atmega328p` | `PC4` (SDA), `PC5` (SCL) | `PB3` (MOSI), `PB4` (MISO), `PB5` (SCK) | one: sends on `PD1`, receives on `PD0` | `PC0` to `PC5`, and `ADC6`, `ADC7` |
| `attiny85` | not run | not run | has none | `PB5`, `PB2`, `PB4`, `PB3`, its channels 0 to 3 |
| `atmega2560` | `PD1` (SDA), `PD0` (SCL) | `PB2` (MOSI), `PB3` (MISO), `PB1` (SCK) | four, each sending on the first pin and receiving on the second: USART0 `PE1`, `PE0`; USART1 `PD3`, `PD2`; USART2 `PH1`, `PH0`; USART3 `PJ1`, `PJ0` | `PF0` to `PF7` and `PK0` to `PK7`, its channels 0 to 15 |
| `rp2040` | I2C0 on `GPIO4` (SDA), `GPIO5` (SCL) | SPI0 on `GPIO19` (TX, its MOSI), `GPIO16` (RX, its MISO), `GPIO18` (SCK) | three: UART0 sending on `GPIO0` and receiving on `GPIO1`; UART1 on `GPIO8` and `GPIO9`; and its USB device's CDC port, both ways at `USB_DP` | `GPIO26` to `GPIO29`, its channels 0 to 3, and its temperature sensor as channel 4 |

- **An RP2040's buses** are where the Arduino core for the RP2040 puts
  them for its generic board (`Wire`, `SPI`, `Serial1`, `Serial2`, and
  `Serial`), each one pin of the choices of R's Table 2 (pp. 13–14). Its
  second I2C and second SPI, and a UART that firmware moves to other pins
  of that table, are run and not read as the run's bus: their bytes are
  not in `i2c` and `spi`, and a UART elsewhere sends and receives as the
  table's port, which the report names by the table's pins (D208).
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
  The pins a part reads beside its bus, the select of a part on the SPI
  bus, the pin that sets an address, and a display's `DC` and `RES`, it
  reads by the levels of the circuit at the moment a byte goes, as the
  firmware's pins leave them.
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
with its time, the byte that went `out`, and the byte that came `in`. What
comes in is what the part that is selected sends
([a part of registers](#a-part-of-registers)); where no part sends, it is
what the net of `MISO` gives: the byte that went out where `MOSI` and
`MISO` are one net, 255 where that net is high, and 0 otherwise. The report
says the `mode` the chip's hardware last sent in, 0 to 3, the clock's
polarity times two and its phase, as SPCR's CPOL and CPHA set them (the
numbers of the ATmega328P's data sheet; avr8js's own reading of the two bits
swaps modes 1 and 2, and the adapter reads the bits itself), and
`"order": "lsb"` where SPCR's DORD sends the lowest bit first. An RP2040's
mode is read the same way from its SSPCR0's SPO and SPH (rp2040js's own
reading of them swaps modes 2 and 3); its SPI always sends the highest bit
first, and the Arduino core turns each byte about itself for `LSBFIRST`, so
its bytes are those that go on the line and its traffic has no `order`
(D207, D208).

### A part of registers

A part on a bus whose behaviour is registers that the bus reads and writes:
a sensor chip, a memory of one address byte, a port expander as far as its
registers go. It is `"is": "i2c"` on the I2C bus and `"is": "spi"` on the
SPI bus, in its board's model or in a part file of its own
([part files](#part-files)), which is how a specific part comes: the engine
knows no part of a bus by its name (D196, D207).

```json
{ "name": "U3", "footprint": "soic8", "at": [10, 0], "value": "temperature sensor",
  "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
  "model": { "is": "i2c", "address": 72, "registers": { "0": 25, "1": 128 } } }
```

**Its registers.** `registers` gives each register by its number from 0 to
255, in tens or in sixteens (`"0x75"`), as a byte or as an object:

- a byte from 0 to 255, in tens or as `"0x80"`: what it holds at the start;
- an object of what its data sheet's register map says of it:
  - `holds`: what it holds after a reset, 0 unless given;
  - `name`: its name in the data sheet (`"PWR_MGMT_1"`), by which an
    expression of the part names all of its bits;
  - `only`: `"read"` for a register the bus does not write, an identity,
    a status, or an output: a byte written there changes nothing;
  - `fields`: its fields by their names in the data sheet, each its bit
    (`6`) or its bits from the highest to the lowest (`[4, 3]`), or an
    object of them with what a write does to them (D213):
    `{ "bits": 1, "only": "clear" }`, where `only` is `"read"` for a field
    a write leaves as it is (the TMP102's resolution bits) and `"clear"`
    for a flag a write of 0 clears and a write of 1 leaves as it is (the
    DS3231's "can only be written to logic 0", the PCF8563's "a logic AND
    is performed during a write access");
  - `bytes`: how wide it is, from 1 to 4 bytes, 1 unless given (D213): a
    register as wide as its data sheet prints it, as the MCP9808's
    sixteen bits behind its pointer of eight. Its `holds` is then a whole
    number of that width (`"0x0054"`), and its fields' bits count from 0
    to its last (15 for two bytes);
  - `order`: `"big"` where the bus moves its highest byte first, unless
    given, and `"little"` where its lowest;
  - in a part file, `from`: where in the data sheet the register is.

A register the part does not give holds 0, is one byte wide, and keeps what
is written to it.

**What the pointer does after a register** (D213). A transfer moves a
register whole: a read gives its bytes one after another in its `order`,
and a write puts each byte in its place in it as the byte comes, as the
TMP102's registers are "updated byte by byte". After the register's last
byte, the pointer does what the part's `pointer` says, from its data sheet:

- `"next"`, unless given: it goes on to the next register by its number,
  and after 255 to 0;
- `"stays"`: it stays on the register, so a read of more bytes gives the
  register again from its first byte, as the LM75A and the TMP102 do ("the
  number of data bytes ... is not limited", the TMP102's data sheet says,
  and its pointer stays "until it is changed by the next write
  operation"), and as the MCP9808 does, which "does not support sequential
  register read/write";
- `"wraps"`: it goes on to the next register, and after the part's last
  register, the highest it gives, to register 0, as the DS3231's pointer
  wraps from 12h and the PCF8563's from 0Fh.

So a read of two bytes at 06h of an MCP9808 gives 0x00 and 0x54, its
manufacturer's identity, and a third byte gives 0x00 again. A transfer
that ends within a register leaves what it wrote of it, and the next
transfer begins at the register's first byte, since the pointer names a
register and not a byte.
A bus with nobody on it reads 255, so the two are told apart. A name of a
register or of a field is letters, digits, and `_`, starting with a letter,
and each is once in the part; two fields of a register share no bit.

**On the I2C bus.**

- `address` is the seven bits of the part's address, from 8 to 119, as a
  number or as a text in sixteens (`"0x48"`). The eight bits that some
  data sheets print, with the bit that says read or write, are not it,
  and an address outside that span is an error of the file that says so.
  A part whose address a pin sets gives `{ "pin": "AD0", "low": "0x68",
  "high": "0x69" }`: the address it answers while that pin's net is low, and
  while it is high. A part whose address several pins set, each a bit of
  it, gives `{ "pins": ["A2", "A1", "A0"], "low": "0x18" }` (D213): the
  address is `low` with each pin's level added as a bit, the first pin the
  highest, as the MCP9808's "0011, A2, A1, A0". A pin that no level reaches
  leaves it at none: it answers nothing, and that is `floating` at the pin,
  at the first transfer.
- A write's first byte sets the part's pointer to a register, and each
  further byte is written into the register there, after whose last byte
  the pointer does what `pointer` says. A read gives the register at the
  pointer, byte by byte, whether the chip acknowledged each or not, and
  goes on so. The pointer stays where it is between transfers, so a write
  of one byte and a read is how a register is read. `multiple` is the bit
  of that first byte that makes the pointer go on, where the part's data
  sheet has one, as a bit 7 that turns its auto-increment on: the pointer is
  then the byte without that bit, and stays on its register while the bit
  is 0. A memory that takes two bytes of address is not this part: its
  second byte is written as data.

**On the SPI bus.**

```json
{ "name": "U4", "footprint": "lga14", "at": [10, 0], "value": "ADXL345",
  "pins": { "VCC": 1, "GND": 2, "CS": 7, "MISO": 12, "MOSI": 13, "SCK": 14 },
  "model": { "file": "parts/ADXL345.part.json" } }
```

- `select` names its chip-select pin, `CS` unless given: the part is
  selected while that pin's net is low. A transfer is the bytes between the
  fall of its select and its rise, and its first byte says what the rest is.
  It sends nothing back for the first byte, nor for a byte it writes, as its
  data sheet asks that what comes back then be ignored.
- `read` is the bit of the first byte that is 1 for a read and 0 for a
  write, 7 unless given; the register is the first byte's bits below `read`
  and below `multiple`.
- `multiple` is the bit of the first byte that asks for more than one byte,
  where the part has one (the ADXL345's MB, bit 6): with it set, the
  pointer does what `pointer` says after each register; with it 0, it stays
  on that register. A part without `multiple` does what `pointer` says. On a read, each byte after the first gives the register's
  byte on `MISO`; on a write, each byte is written into its register.
- `modes` are the SPI modes the part takes, from its data sheet: 0 to 3, the
  clock's polarity times two and its phase. A byte the chip sends in a mode
  the part does not take is `wrong mode` at the part: the part samples its
  data on the other edge of the clock, which the run cannot decide, so it
  takes nothing of that byte and sends nothing back.
- A part takes its bits highest first. A chip that sends the lowest first
  gives the part the byte with its bits turned about, and takes the part's
  byte so: no finding, as on the desk.
- Two parts selected at once both drive `MISO`: what the chip reads is the
  two bytes with only the bits that both have, and that is `conflict` at the
  second part's `MISO`.
- A select pin whose net no level reaches when a byte goes is `floating` at
  the pin: the part is neither selected nor not, and takes nothing.

**On both buses.**

- `hertz` is the most speed of the bus's clock the part takes, from its data
  sheet: a transfer faster than it is `over rating` at the part, with the
  speed it ran at. The part then answers as it does at its rating: what a
  part does beyond its timing is not modelled. A part that gives no `hertz`
  is held to none, and its report's `figures` says so.
- `ready` is the time from its power coming to when it answers, from its
  data sheet (the MPU-6050's start-up time for its registers, 20 ms): before
  it, it acknowledges nothing on I2C and sends nothing on SPI.
- It answers while it has power (`VCC` reaches a high and `GND` a low, as
  for every part that needs power) and the pins of its bus are on the nets
  of the chip's own pins of those names, as the file gives the nets. A part
  that does not answer is not addressed: it acknowledges nothing. A part
  with a battery answers on it where its data sheet says so
  ([a part that keeps time](#a-part-that-keeps-time)).
- `resets` names a field that, written 1, puts every register back to what
  it holds after a reset, itself 0 again (the MPU-6050's `DEVICE_RESET`). A
  power-up puts them back too.
- `notRun` (D213) names the fields and registers whose behaviour the run
  does not run, from the part's data sheet: the DS3231's temperature
  conversion on demand and its aging trim, the alert of a temperature
  sensor. The first write that makes one of them other than 0 is said in
  the part's entry of `devices`, `notRun`, with the field, the time, and
  that what it does is not run, as a chip's blocks not run are (D212). A
  field the run does not run keeps what is written to it and changes no
  reading, so a firmware that waits for it to change waits for good, which
  the entry says.
- What is written to it is kept: for each transfer that wrote at least
  one byte to a register, the time, the register it began at, and the
  bytes.
- Two parts with one address both answer. Both take what is written, and
  what is read is the two bytes with only the bits that both have, as two
  parts that pull one line low give it.

### A sensor chip

A part of registers with `senses` is a sensor chip: the quantity it senses,
as the world gives it, comes out of its output registers through its own
scale, range, rate, filter, and noise, as its configuration registers set
them and its data sheet says (D207).

```json
"senses": {
  "acceleration": {
    "axes": { "x": "0x3B", "y": "0x3D", "z": "0x3F" },
    "bytes": 2, "order": "big", "signed": true,
    "scale": { "by": "AFS_SEL", "is": [16384, 8192, 4096, 2048] },
    "range": { "by": "AFS_SEL", "is": [2, 4, 8, 16] },
    "rate": { "by": "DLPF_CFG", "is": ["min(1000, 8000 / (1 + SMPLRT_DIV))", "1000 / (1 + SMPLRT_DIV)", "…"] },
    "bandwidth": { "by": "DLPF_CFG", "is": [260, 184, 94, 44, 21, 10, 5, 260] },
    "delay": { "by": "DLPF_CFG", "is": [0, 0.002, 0.003, 0.0049, 0.0085, 0.0138, 0.019, 0] },
    "noise": 0.0004,
    "on": "1 - SLEEP"
  }
}
```

- **What it senses**, each quantity by its name: `acceleration` in g,
  `rotation` in degrees a second, `temperature` in degrees Celsius,
  `distance` in millimetres, `force` in newtons. A quantity of three axes
  gives `axes`, the register at which the output of each of `x`, `y`, and
  `z` begins; one of one value gives `at`, the register at which its output
  begins. The registers of its outputs are only read. An output that begins
  at a register as wide as the output is that register (D213), as the
  MCP9808's temperature is its register 05h of two bytes; else it takes the
  registers from there on, one byte each, as the MPU-6050's 3Bh and 3Ch.
- **Its output's form**: `bytes`, 1 or 2 (2 unless given); `order`, `"big"`
  where its first register holds its highest byte and `"little"` where it
  holds its lowest (an output that is one wide register takes the
  register's order); `signed`, whether its count is in two's complement;
  `bits`, how many bits its count has, all of its bytes' unless given;
  `left`, 1 where the count stands at the highest bits of its bytes and 0
  where it stands at the lowest, its sign carried up (0 unless given);
  `shift`, where the lowest bit of its count stands in its bytes, which
  `left` sets where it is not given (D213): the MCP9808 at a resolution of
  0.5 °C gives ten bits from its bit 3.
- **Its settings.** Each of these is a number; an expression of the part's
  fields and registers by their names, with `+ - * /`, parentheses, `min`,
  `max`, and `abs` (`"1 - SLEEP"`, `"1000 / (1 + SMPLRT_DIV)"`); or a table
  by a field, `{ "by": "AFS_SEL", "is": [...] }`, of numbers or expressions,
  taken at the field's value. `by` may name several fields, read as one
  number with the first as its highest bits (`["FULL_RES", "RANGE"]`, 0 to
  7). A table without an entry at the field's value is an error of the
  file. `bits`, `left`, and `shift` may be settings too.
  - `scale`: the counts of one unit of the quantity;
  - `zero`: the quantity its count 0 is, 0 unless given (the MPU-6050's
    temperature, 36.53 °C);
  - `range`: the most of the quantity either way that it measures; beyond
    it the reading stays at it;
  - `rate`: its readings a second, its output data rate;
  - `first`: the time from its power coming or `on` becoming 1 to its
    first reading, in seconds, one period of its `rate` unless given
    (D213): the TMP102's first result "after 10 ms", and the DS3231's first
    measurement "approximately 2 seconds after VCC is applied", which then
    reads once in 64 s;
  - `bandwidth` and `delay`: its filter's, in hertz and in seconds; without
    a `bandwidth` it filters nothing, and its `delay` is 0 unless given;
  - `noise`: the density of its noise, in its unit for a root hertz, or one
    for each axis, `{ "x": …, "y": …, "z": … }`: the deviation of a reading
    is that times the root of its `bandwidth`, or of half its `rate` where it
    gives none;
  - `bias`: what it reads at no quantity, in its unit, 0 unless given, or
    one for each axis as `noise` is, `{ "x": …, "y": …, "z": … }`, and never
    a list (D214 says it in the skill, where the first benchmark's balancer
    met the refusal of a list); a data sheet's spread of offsets is no
    part's own bias;
  - `on`: whether it measures, by the fields of its power: 1 unless given.

  A setting is worked out at each reading from what the registers hold
  then, so a write that changes a field changes the readings from then on.
- **Its readings.** While it has power and `on` is not 0, it reads at its
  `rate`: its first reading its `first` after its power came or `on` became
  1, and each later one a period after the one before, at the rate its
  registers give then. A reading is the quantity:
  1. passed through its filter: a first-order low-pass at its `bandwidth`,
     which starts where the quantity is at its first reading, after a delay
     of what its `delay` is beyond the low-pass's own, 1/(2π·bandwidth);
  2. with its `bias` and a normal noise of its deviation added, drawn from a
     sequence seeded by the part's name, the quantity, and the axis, so that
     the same request gives the same readings;
  3. held within its `range`;
  4. less its `zero`, times its `scale`, rounded to the nearest count, and
     held within its bits: a count of 16 signed bits from −32768 to 32767;
  5. written into its outputs in their form.

  While `on` is 0 it reads nothing, and its outputs hold what they last
  held: 0 from a power-up or a reset.
- **A burst.** What a transfer reads of its outputs is its readings as they
  were when the transfer began: the outputs the bus reads are copied from
  the part's own while the bus is idle, at each start of a transfer, as the
  MPU-6050's register map says of its user-facing registers (p. 30). So one
  read of six bytes gives one reading of all three axes, and two reads of a
  byte each may give the high byte of one reading and the low byte of the
  next, as on the desk.
- **What sets its quantities.** In a world, a sense of the world's
  ([running a world, "Senses"](world-running.md#senses)): an `accelerometer`
  its `acceleration`, all three axes at once, a `gyroscope` its `rotation`,
  and a `distance` and a `force` theirs. On a board alone, the request's
  `sense`, which gives each quantity as a number or as an expression of the
  time `t` in seconds ([the command for agents](#the-command-for-agents));
  one the request does not give is 0, but a `distance`, which is 4 m, the
  farthest a run looks, as with nothing in front of the chip, held within
  its `range`. So a chip of a board alone that the request gives nothing
  reads as one that falls without turning, an accelerometer 0 g: one that
  lies on the desk is given `[0, 0, 1]`. Its `temperature` is that of the body
  its model names with `body`, a body of its board
  ([running a world, "Heat"](world-running.md#heat)), and else that of the
  air around the board, the run's `ambient`.
- **What the report says**, in its entry of `devices`: for each quantity,
  the settings it ended at and how many `readings` it made; where it made
  none, a `note` that its `on` was 0 for the whole run, with what `on` is.

The two sensor chips the tests hold as part files, each figure with its
place in its data sheet (D207):

| Part | Bus | Identity and power | Outputs | Settings | Noise | From |
| --- | --- | --- | --- | --- | --- | --- |
| MPU-6050 | I2C at 0x68 or 0x69 by `AD0`, 400 kHz; 3.8 mA; answers 20 ms after its power | `WHO_AM_I` (0x75) holds 0x68; asleep from its power-up, `PWR_MGMT_1` (0x6B) holding 0x40 | acceleration at 0x3B, temperature at 0x41, rotation at 0x43, each two bytes, the high first, signed | `AFS_SEL` ±2 to ±16 g at 16384 to 2048 counts a g; `FS_SEL` ±250 to ±2000 °/s at 131 to 16.4; `DLPF_CFG` its filter of 260 to 5 Hz with its delay of 0 to 19 ms, and its rate of 8 or 1 kHz over 1 + `SMPLRT_DIV`, the acceleration's 1 kHz at most; temperature 340 a degree, 0 at 36.53 °C | 400 µg and 0.005 °/s for a root hertz | InvenSense, PS-MPU-6000A-00 revision 3.1: pp. 12–15 (figures), 38–39 (its writes and reads); RM-MPU-6000A-00 revision 4.0: pp. 8–9 (resets, asleep), 12–15 (rate, filter, ranges), 30–32 (outputs), 41–42 (power), 46 (identity) |
| ADXL345 | SPI mode 3, 5 MHz; bit 7 reads, bit 6 asks for more than one byte; 140 µA | `DEVID` (0x00) holds 0xE5; in standby from its power-up, `POWER_CTL` (0x2D) Measure 0 | acceleration at 0x32, two bytes, the low first, signed, of 10 to 13 bits | 256, 128, 64, 32 counts a g at ±2 to ±16 g in 10-bit mode, and 256 at every range at full resolution (`FULL_RES`), of 10 to 13 bits; `RATE` 0.1 to 3200 readings a second, with half that as its bandwidth; `JUSTIFY` | 0.75 counts (x and y) and 1.1 (z) at 100 readings a second, 414 and 608 µg for a root hertz | Analog Devices, ADXL345 Rev. G: pp. 3–4 (figures), 13 (rates), 14 (SPI), 23 (registers), 25–27 (their fields) |

The three temperature sensors the tests hold as part files of registers of
two bytes, each figure with its place in its data sheet (D213). None gives a
noise, so each reads the air to its resolution:

| Part | Bus and power | Registers and pointer | Temperature | From |
| --- | --- | --- | --- | --- |
| MCP9808 | I2C at 0x18 to 0x1F by `A2`, `A1`, `A0`, 400 kHz; 200 µA | sixteen bits each but its resolution's eight; the manufacturer's identity 0x0054 at 06h and the device's 0x0400 at 07h, only read; its configuration at 01h and its limits at 02h to 04h; the pointer stays | at 05h, 13 bits signed at 0.0625 °C from its reset, `RES` (08h) choosing 0.5 to 0.0625 °C, 30 to 250 ms a reading; `SHDN` stops it | Microchip DS25095A (2011): pp. 3 (its current, its times of conversion), 5 (400 kHz), 11 (its address), 13 (no sequential read), 16–17 (its pointer and its registers), 24–29 (its temperature, its identities, its resolution), 33 (its reset values) |
| LM75A | I2C at 0x48 to 0x4F by `A2`, `A1`, `A0`, 400 kHz; 100 µA | its temperature at 00h, `Thyst` (75 °C) at 02h, and `Tos` (80 °C) at 03h of two bytes, its configuration at 01h of one; the pointer stays | 11 bits signed at 0.125 °C at the highest bits, a reading each 100 ms; `SHUTDOWN` stops it | NXP LM75A Rev. 04 (10 July 2007): pp. 4–5 (its readings), 6–8 (its address, registers, pointer, and temperature), 10 (its reset), 15–16 (its current, 400 kHz) |
| TMP102 | I2C at 0x48 or 0x49 by `ADD0`, 400 kHz; 4.8 µA | all four of two bytes: its temperature at 00h, its configuration at 01h (0x60A0, its `R1` and `R0` and its `AL` only read), `TLOW` (75 °C) and `THIGH` (80 °C); the pointer stays | 12 bits signed at 0.0625 °C at the highest bits, 13 in its extended mode (`EM`), 0.25 to 8 readings a second by `CR` (4 from its reset), the first 10 ms after its power; `SD` stops it | TI SBOS397I (revised June 2024): pp. 5 (its current, rates, resolution), 6 (400 kHz), 8–11 (its temperature, its address, its pointer), 12 (bytes not limited), 15–19 (its first result, its modes, its registers) |

### A part that keeps time

A part of registers may count time (D213): a real-time clock, whose
registers hold the seconds, minutes, hours, day of the week, date, month,
and year that its crystal counts, which firmware sets by writing them and
reads back, which keeps counting on its battery while the board has no
power, and which gives a square wave and its alarms on its pins. It is a
form of the part file, `counts` with what goes with it, and not a part the
engine knows by its name: the DS3231 and the PCF8563 are part files of the
tests, two layouts of registers, and a DS1307 is one more of the form.

```json
"counts": { "second": "SECONDS", "minute": "MINUTES", "hour": "HOUR", "twelve": "H12",
            "weekday": "DAY", "weekdays": [1, 7], "date": "DATE", "month": "MON", "century": "CENTURY", "year": "YEAR",
            "first": 1, "restarts": "SECONDS", "oscillator": "1 - EOSC * battery", "stopped": "OSF" },
"crystal": { "hertz": 32768, "ppm": [[2, 0, 40], [3.5, -40, 85]] },
"battery": { "pin": "VBAT", "amps": 0.0000008, "answers": true },
"outputs": { "INT": { "wave": { "by": "RS", "is": [1, 1024, 4096, 8192] }, "on": "(1 - INTCN) * (1 - battery * (1 - BBSQW))",
                      "low": "INTCN * (A1F * A1IE + A2F * A2IE) * (1 - battery * (1 - BBSQW))", "steps": "fall" },
             "32kHz": { "wave": 32768, "on": "EN32KHZ" } },
"alarms": { "A1F": { "second": { "is": "A1SEC", "when": "1 - A1M1" }, "minute": { "is": "A1MIN", "when": "1 - A1M2" }, "…": "…" } }
```

**What it counts.** `counts` names the field or the register that holds
each of `second`, `minute`, `hour`, `date`, `month`, and `year`, and
`weekday` where the part counts the days of the week, each in BCD as its
data sheet places it, the tens in the high digit:

- `second` and `minute` from 0 to 59, `date` from 1 to the days of its
  month, `month` from 1 to 12, and `year` from 0 to 99;
- `hour` from 0 to 23; or, where `twelve` names a field of one bit that
  is 1, from 1 to 12 with the field's highest bit for PM, as the Maxim
  parts put a 12-hour bit and the AM/PM bit beside the hour (the DS3231's
  "bit 5 is the AM/PM bit with logic-high being PM");
- `weekday` over `weekdays`, the least and the most it holds, `[1, 7]`
  unless given: the DS3231's 1 to 7 and the PCF8563's 0 to 6;
- `century`, a field of one bit that turns over each time the year passes
  from 99 to 00.

**How it carries.** At each step the second goes on by one, and each unit
that passes its most goes back to its least and carries into the next, as a
calendar does: a minute into the hour, the hour at midnight into the date
and the day of the week together, the date past the days of its month into
the month, December into the year, and the year 99 into the century. A
12-hour count goes from 11 AM to 12 PM, and from 11 PM to 12 AM with the
date. February has 29 days in a year whose count is divisible by 4, the
year 00 among them, as each of these data sheets says ("Leap-Year
Compensation Valid Up to 2100"). A unit read from BCD whose digit is above
9 is the number its two digits make, as 0x7F is 85, and carries on its
next step: a data sheet leaves "illogical" values undefined, and the run
takes this one way.

**Its crystal and its steps.** The count steps once each 32768 cycles of its
crystal, as these parts divide their 32.768 kHz, and its waves are cut from
it. `crystal` gives the crystal's `hertz`, 32768 unless given, and `ppm`, the
spread of its frequency from its data sheet: a number either way, or a list
of `[ppm, from °C, to °C]` over spans of the air. A part whose crystal is
inside it gives its own (the DS3231's ±2 ppm from 0 to 40 °C and ±3.5 ppm
from −40 to 85 °C); one whose crystal is a part beside it, as the PCF8563's
and the DS1307's, is given the crystal's by its board's model beside
`file`, from the crystal's data sheet. The run takes the crystal at its
`hertz`: a count of 600 s is 600 steps. The spread is said in the report,
the narrowest span that holds the air at the run's start, and what it is
over the run: ±2 ppm over 600 s is ±1.2 ms. A part given no `ppm` says its
spread is not known. The run takes no change of the crystal's frequency
with the air, its aging, or the DS3231's trim of it (`AGING`), which its
part file lists in `notRun`.

- `first` is the time from a restart of its divider to its first step:
  after it, it steps each second. Its divider restarts where its power
  comes to a new part, where its oscillator starts again, where firmware
  writes the register `restarts` names (the DS3231's and the DS1307's
  seconds: "The countdown chain is reset whenever the seconds register is
  written"; the DS3231's 1 Hz "transitions high 500ms after the seconds
  data transfer", and the DS1307's "clock registers update on the falling
  edge" of it, so its `first` is 1 s), and where `hold` lets it go (the
  PCF8563's `STOP`, after which "the first increment of the time circuits is
  between 0.507813 s and 0.507935 s", the run taking the first).
- `oscillator` is whether its oscillator runs, an expression of its fields,
  1 unless given: the DS1307's `"1 - CH"`, and the DS3231's
  `"1 - EOSC * battery"`, whose EOSC stops it only on its battery. Where it
  is 0, the count stops where it is, and `stopped` names the field set to 1
  (the DS3231's OSF, the PCF8563's VL), which stays 1 until firmware writes
  it 0, as each data sheet says of it.
- `hold` is whether its divider is held at its restart, 0 unless given: the
  count stops, its oscillator runs, and `stopped` is not set.

**A write sets the time; a read gives it whole** (D213). A byte written to a
register of the count is the count from then on, as firmware sets a clock.
A transfer reads the count as it was when the transfer began, from the
copies the bus reads, as a sensor chip's outputs are read
([a sensor chip](#a-sensor-chip)): the DS3231's "user buffers are
synchronized to the internal registers on any START", and the PCF8563's
"time counting circuits ... are blocked" while the bus reads them, which give
the same reading of a transfer shorter than a second. So a read of seven
bytes from its seconds never gives the minutes of one second with the
seconds of the next.

**Where it starts.** A new part starts as its data sheet says: its registers
as they hold after a reset (the DS3231's 01/01/00 01 00:00:00 with OSF set,
the PCF8563's VL set and its time not defined, which the run takes as 0),
and its count from its first power. A part with a battery whose battery
comes first does not count until its supply comes, as the DS3231's "the
oscillator will not start up until VCC exceeds VPF".

`time` gives the date and time the count holds at the start of the run, as
a clock set before the run that its battery kept, so that a clock runs as
if set the day before: `"2024-02-28T23:59:50"`, its seconds whole, a year
from 2000 to 2099. It is the board's, given in the part's model beside its
`file`, or the request's, by the part's name, which takes the place of the
model's, as the request's `eeprom` does a chip's (D212):
`"time": { "U3": "2024-02-28T23:59:50" }`. The count then holds that time in
its 24-hour form, the day of the week of that date (Monday 1 to Sunday 7 on
a count of 1 to 7, as ISO 8601 numbers the days, and Sunday 0 on one of 0
to 6, as the PCF8563's table of weekdays has it; each data sheet leaves the
numbering to the firmware), the century bit 0, and `stopped` 0; the rest of
its registers hold their reset. Its divider restarts at 0. A part that has no
power at the run's start has lost the time it was set to: it starts as a
new part when its power comes, and its report says so.

**Its supply and its battery.** `battery` names the pin of its backup
supply, `pin`, the current it draws from it while it counts on it, `amps`,
and whether it answers the bus on it, `answers` (the DS3231's "The I2C
interface is accessible whenever either VCC or VBAT is at a valid level";
the DS1307's "Inputs to the device will not be recognized" below its
power-fail voltage):

- It has power from its supply while its `VCC` reaches a high and its `GND`
  a low, as every part does, and from its battery while it has none from
  its supply and its battery's pin reaches a high and its `GND` a low.
- It counts while it has power from either. Going from one to the other is
  no power-down: its registers, its count, and its pointer go on. On its
  battery it does what its expressions say with `battery` 1 (the DS3231's
  EOSC and BBSQW), and draws `amps` from its battery's pin and nothing from
  its `VCC`.
- Where neither gives it power it stops and loses what it held, as at a
  power-down of D187: when its power comes it is a new part, with `stopped`
  set.
- A coin cell is a `supply` with its `volts` and its `capacity`
  ([what a part is in the solve](#what-a-part-is-in-the-solve)), so the
  report's `hours` of the cell is its capacity over what the parts on it
  draw: a DS3231 on a CR2032 of 225 mAh draws 0.8 µA while the board's
  supply is off.
- A part without a battery pin, as the PCF8563, keeps counting on a coin
  cell that its board joins to its `VCC` through a diode, as its circuit
  has it: that is its supply.

**Its outputs.** `outputs` gives each pin the part drives, each open drain,
as these parts' are: the pin pulls its net low or lets it go, and a
pull-up, a resistor or the chip's own, holds it high:

- `wave`, a setting of its frequency in hertz, and `on`, whether it carries
  it, 1 unless given: a square wave cut from its crystal, let go for one
  half of each period and low for the other, its edges at their own times
  as a clock's are. `steps` is the edge of the wave that falls at each step
  of the count, `"fall"` unless given (the DS1307's registers "update on
  the falling edge"; the PCF8563's 1 Hz of CLKOUT rises at each step, its
  F14 "0 to 1 transition ... increments the time circuits"), and every
  faster wave has an edge there too.
- `low`, an expression: where it carries no wave, the pin is low while
  `low` is not 0, and let go otherwise: an alarm's interrupt, as the
  DS3231's `INTCN * (A1F * A1IE + A2F * A2IE)`.
- A pin of a part without power is let go. An output's settings are worked
  out at each step of the count and after each write.
- A wave on a net that nothing but resistors and capacitors is on makes no
  edges, since nothing reads them: the 32.768 kHz of a DS3231 left on a
  pull-up costs the run no time, and its net is taken as let go.

**Its alarms.** `alarms` gives each alarm by the field of its flag, with the
units it compares, each `{ "is": FIELD, "when": EXPRESSION }`: the field of
the alarm's register, or a number, that the count's unit is held against
bit for bit, and whether that comparison is made, 1 unless given. At each
step of the count, after it carries:

- `"sets": "every"`, unless given: the flag is set where every comparison
  that is made holds, as the DS3231's "match is tested on the once-per-second
  update" (with no comparison made, each second: its "alarm once per
  second"; its alarm 2 compares its seconds with 0, "00 seconds of every
  minute");
- `"sets": "start"`: the flag is set only at the step at which every
  comparison made begins to hold, and with no comparison made never, as the
  PCF8563's "It's only on increment to a matched case that the alarm flag
  is set".

A flag stays set until firmware clears it, as its field's `only: "clear"`
says, and the outputs follow it.

**What the report says**, in its entry of `devices`, `clock`: the `hertz`
the run took, `ppm` of the span that holds the air and `spread`, what that
is over the run; the time it held at the `start` and at the `end` of the
run, in the form of `time`; how many `steps` it made; the spans it ran on
its `battery` and in which its oscillator was `stopped`; each alarm's flag
set, with its time, in `alarms` (200 at most); and a `note` where its
oscillator never ran or the time given was lost. The nets its outputs drove
are in `nets` with their rises and frequency, as a chip's pins' are.

```json
"devices": { "U3": { "address": 104, "addressed": 64, "writes": 3, "written": ["…"],
  "clock": { "hertz": 32768, "ppm": 2, "spread": "±1.2 ms over the run's 600 s", "start": "2024-02-28T23:59:50",
             "end": "2024-02-29T00:09:50", "steps": 600, "battery": [[100, 160]] } } }
```

The two parts that keep time the tests hold as part files, each figure with
its place in its data sheet (D213):

| Part | Bus and power | Its count | Crystal | Outputs and alarms | From |
| --- | --- | --- | --- | --- | --- |
| DS3231 | I2C at 0x68, 400 kHz; 87 µA from `VCC`, 0.8 µA on `VBAT`, on which it answers the bus; the pointer wraps after 12h | 00h to 06h, 12 or 24 hours by bit 6 of 02h, the day 1 to 7, the century at bit 7 of 05h; 01/01/00 01 00:00:00 with OSF at a new part; a write of 00h restarts its divider, its first step 1 s after; EOSC stops it on its battery | inside it, 32768 Hz, ±2 ppm from 0 to 40 °C and ±3.5 ppm from −40 to 85 °C | `INT/SQW`: 1 Hz to 8.192 kHz by RS while INTCN is 0, else low by its two alarms, on its battery only with BBSQW; `32kHz` by EN32kHz; alarm 1 by seconds, minutes, hours, and date or day by its mask bits, alarm 2 the same at 00 seconds; its temperature at 11h, 10 bits of 0.25 °C each 64 s | Maxim 19-5170 Rev 10 (3/15): pp. 1, 3 (accuracy, currents), 4 (400 kHz), 7 (its typical currents, read from their curves), 9 (pins), 10 (start, power, temperature), 11 (registers, pointer), 12 (12/24 hours, buffers, countdown chain, alarms), 13 (control), 14 (status), 15 (temperature), 16 (address) |
| PCF8563 | I2C at 0x51, 400 kHz; 0.55 µA from `VDD` with CLKOUT on, as from its reset; no battery pin; the pointer wraps after 0Fh | 02h to 08h, 24 hours, the weekday 0 to 6 at 06h after the date at 05h, the century at bit 7 of 07h; VL set and its time not defined at a new part; STOP holds its divider, its first step 0.507813 s after | beside it, given by its board | `CLKOUT` 32.768 kHz to 1 Hz by FD while FE is 1, from its reset, rising at each step; `INT` low by AF and AIE; its alarm by minute, hour, day, and weekday, each with its AE bit, set on the step that begins a match | NXP PCF8563 Rev. 11.1 (19 January 2026): pp. 2–3 (bus, features), 8 (pins), 10–11 (registers), 12 (its flags), 13–18 (time registers, leap years, weekdays, century, blocked reads, alarms), 19 (CLKOUT), 21–23 (STOP), 26–27 (address, pointer), 31 (currents) |

A DS1307 is the same form, by its own data sheet (Maxim, Rev 3/15): its
`CH` as `"oscillator": "1 - CH"`, set at a new part, its SQW/OUT as a wave
by RS while SQWE is 1 and `"low": "(1 - SQWE) * (1 - OUT)"`, its battery
that does not answer the bus, its 100 kHz, and its pointer that wraps after
3Fh over its 56 bytes of RAM; no part file of it is among the tests.
### A display

An SSD1306 is built into the engine: the controller of an OLED of 128
columns and 64 or 32 rows. What it does with its commands is behaviour, as a
microcontroller's instructions are, so it is a model of the engine's own and
no part file's (D196, D207). It keeps what Solomon Systech's data sheet,
SSD1306 Rev 1.1 (April 2008), and its application note of the charge pump,
Rev 0.4 (January 2009), say.

```json
{ "name": "U5", "footprint": "pinrow4", "at": [0, 20], "value": "SSD1306 128x64",
  "pins": { "GND": 1, "VCC": 2, "SCL": 3, "SDA": 4 },
  "body": { "size": [27, 27], "at": [0, -11] },
  "model": { "is": "ssd1306", "bus": "i2c", "address": 60 } }
```

- **Its bus.** `bus` is `"i2c"` or `"spi"`. On I2C it answers at `address`,
  60 (0x3C) or 61 (0x3D), as its SA0 is wired (p. 19), and a transfer's
  bytes begin with a control byte: one whose Co bit is 0 makes every byte
  after it a command or data by its D/C# bit, and one whose Co bit is 1 makes
  the next byte so, after which comes a control byte again (p. 20). Over SPI
  of four wires it takes the bytes sent while `CS` is low, in mode 0 or 3
  (it shifts its data in on the clock's rising edge, p. 17), each a command
  while `DC` is low and data while it is high, as `DC` is at the byte's last
  bit. It sends nothing: a read over I2C is acknowledged and gives 255, as
  no read is given in a serial mode (p. 43).
- **Its memory** is 128 columns of 8 pages, each byte 8 rows of its column,
  its lowest bit the top row (p. 25). Data goes to the byte at the column
  and the page of its address, which moves as its addressing mode says
  (pp. 34–36): in page mode along its page, from the last column back to
  the first; in horizontal mode along the columns of `21h`'s range and on to
  the next page of `22h`'s; in vertical mode down the pages and on to the
  next column; each back to its start after its end. It is 0 at a power-up,
  as a chip's working memory is in a run.
- **Its commands** (pp. 28–32): contrast (`81h`); all on and back (`A5h`,
  `A4h`); inverse and normal (`A7h`, `A6h`); on and off (`AFh`, `AEh`); the
  addressing mode (`20h`); the column and page ranges (`21h`, `22h`); page
  mode's page and column (`B0h` to `B7h`, `00h` to `1Fh`); the start line
  (`40h` to `7Fh`); the segment remap (`A1h`, `A0h`), which places what is
  written from then on (p. 36); the multiplex ratio (`A8h`); the scan
  direction (`C8h`, `C0h`); the display offset (`D3h`); the COM pins'
  configuration (`DAh`); and the charge pump (`8Dh`, its note, p. 3). The
  clock (`D5h`), the precharge (`D9h`), VCOMH (`DBh`), and `E3h` are taken
  and change nothing a run shows. Scrolling (`26h`, `27h`, `29h`, `2Ah`,
  `A3h`, `2Fh`, `2Eh`) is taken, and a scroll that is turned on does not
  move what is shown: the report says so.
- **What its panel shows.** A pixel is lit while the display is on, its
  panel has its voltage, and its bit is 1 (0 after `A7h`), or every pixel
  after `A5h`; at the strength of its contrast, the current of a segment
  being in proportion to it (p. 26). The rows it scans are its multiplex
  ratio's, from its start line; its offset and its scan direction put them
  on its COM outputs, and its COM pins' configuration puts those on the
  panel's rows by the panel's wiring (pp. 37–42). `rows` 64 is a panel wired
  for the alternative configuration, the reset's, and 32 one wired
  sequentially, as panels of 128 by 64 and of 128 by 32 are. A firmware that
  sets the other configuration shows its rows interleaved, as on the desk.
  The panel is seen as those modules mount it: its last row of COM outputs
  at the top and its last segment at the left, so that a firmware that
  remaps both (`A1h` and `C8h`), as their libraries do, shows its memory's
  first page at the top and its first column at the left, and one that
  remaps neither shows its picture turned half about.
- **Its panel's voltage.** `pump`, true unless given, is a panel that takes
  its voltage from the chip's own charge pump, as a module that runs from
  3.3 V or 5 V does: its panel lights only while the pump is enabled
  (`8Dh`, `14h`), which the note asks before the display is turned on.
  `"pump": false` is a panel given its voltage from outside.
- **Its reset.** `RES`, where the part names it, holds the controller in its
  reset while its net is low: its settings go to their reset, its memory
  stays. A power-up is a reset too.
- **What the report says**, in `displays`: whether it is on and its panel
  lit, its contrast, how many of its pixels are lit at the end, how many
  commands and bytes of data it took, the pictures the request asked of it,
  and a `note` where it was never turned on, where its panel had no
  voltage while it was on, and where a scroll was turned on.

What cannot be right on a bus, each a finding:

- `no pull-up`: a line of the chip's I2C bus that nothing holds high,
  when the chip begins a transfer: no resistor leads from the line's net
  to a high level, and the firmware did not turn on the pin's own
  pull-up, which is weak and counts. It is at the chip's pin, with the
  time of the first such transfer. While a line is not held, the bus
  carries nothing: no part answers. A line whose net has no other part of
  the circuit on it leads off the board, as an
  [input that is read](#the-circuit) does, and is not found so.
- `not on the bus`: a part on a bus whose pin of the bus (`SDA`, `SCL`;
  `MOSI`, `MISO`, `SCK`) is not on the net of the chip's own pin of that
  name: two swapped, or one on another net or in none. It is found before
  the run, at the part's pin, and says where each line is. The part never
  answers.
- `same address`: two parts on the chip's I2C bus with one address. It is
  found before the run, at the second of them in the file.
- `wrong mode`: a byte sent in an SPI mode the part selected does not take,
  at the part, with the mode and the modes it takes.
- `conflict`: two parts on the SPI bus selected at once, at the second
  one's `MISO`.
- `floating`: the pin that sets a part's address, or its select, whose net
  no level reaches when the chip begins a transfer.
- `over rating`: a transfer faster than the part's `hertz`.

A part on a bus of a board whose microcontroller has no hardware of that bus
that is run, or of a board without a microcontroller, is never addressed.
That is no fault of the board, so it is no finding: the report says it
beside the part.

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
- A chip with several serial ports, as the ATmega2560's four, takes a
  text at the port whose receiving pin the request names with it, as
  `PART.PIN` (`"pin": "U1.PJ0"` for its USART3), and at its first port,
  USART0, where the request names none. Each port takes its texts in their
  turn, apart from the others, and the report says beside each text the
  pin it arrived on. A pin that is no receiving pin of the chip is refused
  in words that name those that are.
- **USB CDC** (D208). An RP2040's third port is its USB device's CDC port,
  `Serial` of the Arduino core, named by `USB_DP` both ways: its text is
  `serial` at `U1.USB_DP`, and a request sends to it with `"pin":
  "U1.USB_DP"`. The run plays the host a computer is at the other end of
  the USB cable ([USB](#usb), D212): it enumerates the device in the time a
  host takes, reads its descriptors, and opens its CDC port with its line's
  coding and DTR and RTS, as a terminal does. The
  host is there
  while the chip's `USB_DP` and `USB_DM` are both on nets and its `USB_VDD`
  has power; otherwise no host answers, the firmware's `Serial` sends to
  nobody, and the report says so beside the chip. The port's `baud` in the
  report is 12,000,000, the bits a second of USB at full speed, since a CDC
  port has no speed of its own on the cable. A byte sent to it arrives when
  the host's next transfer to the device carries it.
- In the board view nothing is sent yet.
- While the receiver is on, the receiving pin is an input whatever its
  port's direction says, with the port's pull-up where its bit is set, as
  on the chip, and it reads its net at every moment: where nothing holds
  the net, it is `floating` ([the circuit](#the-circuit)). The text a run
  sends comes from outside the board and holds no net. A receiving pin on
  a net that leads off the board, as the test point of criterion 23's
  board, is driven from there.

### A line at a time, as a host sends

A request may send its text as a host sends a printer its G-code: a line,
then the next once the board has answered it (D190). A firmware that reads
what comes into a buffer, as the serial port of the Arduino core reads it
into 64 bytes, and is busy with a line while the next ones come, loses
what does not fit when a whole file comes at once; a host waits for each
answer, and nothing is lost.

```json
"serial": [{ "at": 0.05, "file": "square.gcode", "after": "ok", "wait": 300 }]
```

- An entry gives one of `text`, `lines`, a list of lines, and `file`, a
  file of text read from the folder the command runs in, as the request's
  `firmware` is. Without `after`, `lines` are sent at `at` as one text, each
  with a line feed after it, and `file` as it stands, as `text` is.
- **`after`** is the text the board's answer to a line begins with, as `ok`.
  With it, the text, the lines, or the file is sent a line at a time: the
  first at `at`, and each after it at the moment the board sends the line
  feed that ends a line beginning with `after`, as a host that answers at
  once. A line of the board is what it sends between two line feeds,
  without a carriage return before the second. An answer is a line that
  ends after the line it answers was sent: one that ended before, or the
  board's own text at its start (`start`), is no answer.
- The lines are what lies between two line feeds of the text or the file,
  without a carriage return before a line feed, and each entry of `lines`.
  A line of nothing but spaces and tabs is not sent, since most firmware
  answers none. A line is sent as it stands, followed by a line feed. Its
  number is its line in the text or the file, from 1, or its place in
  `lines`.
- **`wait`** is the most a line waits for its answer, in seconds from when
  it was sent. Where it runs out, no line after it is sent, and that is the
  finding `no answer` at the port's receiving pin, at the moment it ran out:
  `Line 7 of square.gcode, "G28", was sent to U1.PE0 at 0.42 s, and no line
  that begins with "ok" came back within 30 s: the 17 lines after it were
  not sent. A firmware that answers each line it takes with a line that
  begins so, or a longer "wait", lets them go.` An answer that comes after
  its wait ran out is no answer. Without `wait`, a line waits for as long as
  the run goes on: a heat-up of minutes, as a printer's `M190`, is answered
  when it ends.
- `pin` names the port, as for any text. A port takes one entry with `after`
  in a run: two are refused in words. Text sent at a time to a port while
  its lines go is sent in its turn, among them.
- The report has `streamed`, each entry with `after` in the order of the
  request:

  ```json
  "streamed": [{ "pin": "U1.PE0", "file": "square.gcode", "after": "ok", "sent": 24, "unsent": 0,
    "lines": [{ "line": 2, "text": "G90", "at": 0.05, "answered": 0.050689 }, "…"] }]
  ```

  `pin` is the port's receiving pin; `file` the file's path as the request
  names it, where it sent a file; `sent`, how many of its lines were sent,
  and `unsent`, how many were not; `lines`, the first 200 lines sent, each
  with its number, its text without its line feed, when it was sent (`at`),
  when the line feed of its answer came (`answered`), and `taken`, how many
  of its bytes the receiver took, where it took fewer than the line has. A
  line that had no answer when the run ended, or whose wait ran out, has no
  `answered`, and it is `waiting` too, with `ranOut`, the moment its wait
  ran out, where it did: `"waiting": { "line": 7, "text": "G28", "at": 0.42,
  "ranOut": 30.42 }`. The lines of an entry with `after` are in `streamed`
  and not in `serialIn`, which keeps the texts sent at a time.
- Refused in words: an entry with none or two of `text`, `lines`, and
  `file`; a line of `lines` that holds a line feed or a carriage return,
  and `lines` that are no list of texts; a `file` that cannot be read, or
  holds a character whose code is above 255, or is larger than 16 MiB; an
  `after` that is no text, or is empty; a `wait` without `after`, or that is
  no number above 0; and a second entry with `after` to one port.
- A world's run sends lines so to a board of the world, by the board's
  object and the port's pin ([running a world, "The command for
  agents"](world-running.md#the-command-for-agents)), and its report has
  `streamed` in that board's report. The world view sends a file so to any
  port while the world runs ([running a world, "A run in the world
  view"](world-running.md#a-run-in-the-world-view)).

## USB

An RP2040's USB device is on a cable to a computer, which the run plays
(D212): the run's host reads the device as a host reads it, in the time a
host takes, and says what it read and what came over each interface. A
device a person plugs in is a keyboard, a mouse, a serial port, or several
at once, and the agent who built it reads in the report what the computer
saw: which device enumerated, with which interfaces, and which keys it
sent.

- **When the host is there**: while the chip's `USB_DP` and `USB_DM` are both
  on nets and its `USB_VDD` has power when the chip starts (D208);
  otherwise the report says beside the chip that no host answered.
- **Attach.** The device attaches when its firmware connects its pull-up on
  `USB_DP` (the USB controller's `SIE_CTRL.PULLUP_EN`), and detaches when it
  lets it go or the chip stops or restarts. The host takes a device that
  attaches as a computer's own port takes one, by the least times the USB
  2.0 specification allows a host, which common hosts take and some take
  more of:
  - it waits 100 ms for the attach to settle (TATTDB, §7.1.7.3);
  - it resets the bus for 50 ms, as a root port must (TDRSTR, §7.1.7.5);
  - it waits 10 ms for the device to recover from the reset (TRSTRCY);
  - it gives the device its address, and waits 2 ms after it
    (TDSETADDR, §9.2.6.3).
- **Enumeration**, each request in a frame of its own, a millisecond apart,
  as a host's software sends the next once the last is done (typical: a
  host may send them closer, or further apart):
  - the device descriptor's first 64 bytes at address 0, then the address;
  - the device descriptor, the configuration descriptor's 9 bytes, and then
    all of it;
  - the string descriptors of its languages, and its manufacturer, product,
    and serial number in the first language;
  - its first configuration, by `SET_CONFIGURATION`;
  - for each HID interface, `SET_IDLE` of 0 and its report descriptor, by
    the length its HID descriptor gives;
  - for each CDC interface, the line's coding (115,200 baud, 8 bits, no
    parity, 1 stop bit) and DTR and RTS, as a terminal opens the port.
  A device answers each request within what the specification allows it
  (§9.2.6.4): its data within 500 ms and a request without data within
  50 ms. A request it refuses (a STALL) or does not answer in time is
  said, and the host goes on with the next, as a host does with a request
  a device may refuse, as `SET_IDLE`.
- **Traffic.** The host polls each interrupt endpoint that sends to it every
  so many frames: the largest power of two of milliseconds not above the
  endpoint's `bInterval`, as a computer's host controller schedules a
  full-speed endpoint (an xHCI controller polls only at powers of two), in
  the frames counted from the configuration. A report the device gives
  between two polls waits in its endpoint for the next poll, as on the
  cable, and the device hears that it was taken only then. A bulk endpoint
  that sends to the host is read as soon as the device gives it data, as a
  host that keeps a read waiting on it does.
  - **CDC**: what comes in on its bulk endpoint is the `serial` text at
    `U1.USB_DP`, as before (D208), and text sent there goes out on its bulk
    endpoint that comes from the host.
  - **HID**: each input report the host took is decoded by the device's
    report descriptor (HID 1.11 §6.2.2: its usage pages, usages, report
    IDs, sizes, counts, and whether each field is an array or variables):
    a keyboard's keys and modifiers, by their names in the HID Usage
    Tables' keyboard page, short (`A` for "Keyboard a and A", `F13`,
    `Left Shift`); a consumer control's usages by their names in its
    consumer page (`Volume Increment`, `Volume Decrement`, `Mute`); the
    generic desktop page's system controls (`System Sleep`); a mouse's
    buttons, by their numbers, and its moves, `x`, `y`, and `wheel`, each as
    the report gives it; and absolute axes, as a joystick's. A usage
    without a name is written by its page and its number, `0x0c:0x0123`.
  - **Mass storage** and **vendor** interfaces (the RP2040's boot ROM's
    drive and its PICOBOOT interface among them) are enumerated and said;
    the host mounts no drive and sends nothing to them.
- **The report's `usb`**: each device that attached, in order, with:
  - `attached`, `configured`, and `detached`, its times;
  - `device`: `vendor` and `product`, its IDs as hexadecimal text
    (`"2e8a"`, `"000a"`), `release`, its class where the device gives one,
    and `manufacturer`, `name`, and `serial`, its strings;
  - `configuration`: `value`, the current it asks for, `amps`
    (`bMaxPower`), and whether it is `selfPowered`;
  - `interfaces`: each with its `number`, its `class` by name
    (`CDC communications`, `CDC data`, `HID`, `mass storage`, `vendor`, or
    its number), its endpoints (`address`, `type`, `bytes`, and for an
    interrupt endpoint the host's `every`, in seconds), and for a HID
    interface its `reports`, each report ID with what it is (`keyboard`,
    `consumer control`, `mouse`, `system control`, `joystick`, or
    `vendor`);
  - `hid`: the first 200 input reports the host took, each with `at`, its
    `interface`, its `report` ID where it has one, its `bytes` as
    hexadecimal text, and what they say: `keys` for a keyboard (empty when
    none is held), `consumer`, `system`, `buttons`, `moves`, or `axes`; and
    `reports`, how many there were where there were more;
  - `refused`: each request the device refused or did not answer in time,
    with its name and the time.

  ```json
  "usb": [{ "attached": 0.014125, "configured": 0.196107,
    "device": { "vendor": "2e8a", "product": "f00b", "release": "1.00", "class": "miscellaneous", "manufacturer": "Generic", "name": "RP2040", "serial": "15161718191A1B1C" },
    "configuration": { "value": 1, "amps": 0.25, "selfPowered": false },
    "interfaces": [{ "number": 0, "class": "CDC communications", "endpoints": [{ "address": "0x81", "type": "interrupt", "bytes": 8, "every": 0.016 }] },
      { "number": 1, "class": "CDC data", "endpoints": [{ "address": "0x01", "type": "bulk", "bytes": 64 }, { "address": "0x82", "type": "bulk", "bytes": 64 }] },
      { "number": 2, "class": "HID", "endpoints": [{ "address": "0x83", "type": "interrupt", "bytes": 64, "every": 0.008 }],
        "reports": [{ "id": 1, "is": "keyboard" }, { "id": 2, "is": "consumer control" }] }],
    "hid": [{ "at": 0.307125, "interface": 2, "bytes": "01 00 00 68 00 00 00 00 00", "report": 1, "keys": ["F13"] },
      { "at": 0.811125, "interface": 2, "bytes": "02 e9 00", "report": 2, "consumer": ["Volume Increment"] }] }]
  ```

## What the chip measures

A chip measures the voltage of a pin against a reference. Where the
[currents](#the-currents-of-a-run) of a run are worked out, a pin reads
the voltage of its net in the state the run is in, where something leads
from that net to a source: a divider of two resistors, a pull-up, a pin
that drives. A voltage the request gives to a pin takes its place:
`"analog": { "U1.PC0": 1.65 }`. It is what the pin reads, from the
outside of the board, and drives nothing in the circuit. A pin whose net
no source reaches, and every pin of a run whose currents are not worked
out, reads only what the request gives (D165).

- The reference is the chip's supply voltage, unless the firmware
  chooses a reference inside the chip: 1.1 V, and on the ATtiny85 and the
  ATmega2560 also 2.56 V (T Table 21-8, M Table 26-3; the documents are named in
  [what a part is in the solve](#what-a-part-is-in-the-solve)). Where the
  currents are worked out, the supply voltage is that
  of the chip's `VCC` over its `GND` in the state the run is in.
  Otherwise it is that of the `supply` pin or the `regulator` that holds
  the chip's `VCC`, also through resistors.
- **The reference from outside** (D195). The firmware chooses the
  reference with ADMUX's REFS bits (M Table 26-3, and the tables of the
  voltage reference in A and T): the supply (AVCC), the 1.1 V inside, the 2.56 V inside where the
  chip has one, or the voltage of its reference pin, `AREF` (the ATtiny85's
  `PB0`), over its `GND`, as the circuit holds it in the state the run is
  in. A reference pin the part does not name, that no source reaches, or a
  run whose currents are not worked out makes the readings 0, with a note
  beside the pin that says why. Before D195 the reference from outside was
  taken as the supply: a firmware that chose an `AREF` of 3.3 V read 337
  for 1.65 V, where the chip reads 512.
- **A pin whose digital input is off** (D195). DIDR0 turns off the digital
  input of the pins of the ADC (on the ATmega2560 with DIDR2 for ADC8 to
  ADC15), and DIDR1 that of the analog comparator's AIN0 and AIN1, by the
  registers' descriptions in A, T, and M: such a pin reads 0 through its port, as the data sheets
  have it, and is never a pin at an unknown level. A pin whose digital input
  is on and whose net lies between its two levels is `unknown` where the
  firmware reads its port, as before: a real chip reads it by chance.
- The reading is the voltage of the pin over the chip's own `GND`, over the
  reference, times 1024, as a whole number from 0 to 1023: a voltage at or
  above the reference reads 1023. A measurement takes the time the chip's
  own takes. Every voltage a part gives or reads is over its own ground
  pin, not the ground of the solve (D211): a chip's pin over its `GND`, a
  regulator's output and its enable over its `GND`, a MOSFET's gate over
  its source, and an analog sensor's output over its `GND`
  ([an analog sensor](#an-analog-sensor)). A measured pin's `volts` in
  `analog` is the voltage the chip read, over its `GND`.
- **The sample-and-hold** ([D246](../decisions.md#d246--an-adc-reads-what-its-sample-and-hold-took-new-2026-12-13)).
  A conversion of an ATmega328P, an ATtiny85, or an ATmega2560 reads the
  voltage of its sample-and-hold, a capacitor of 14 pF behind a resistance
  of 1 to 100 kΩ from the pin (the figures of the analog input circuitry:
  7810D Figure 23-8, p. 212, the ATmega328P's automotive data sheet, as A
  was too large to read; T Figure 17-8, p. 129; M Figure 26-8, p. 276). The
  run takes 100 kΩ, the slowest the figure allows. The figure gives no
  typical value, and of its range the slowest makes a reading err the most:
  a source that reads its net in the run reads it on every chip within the
  figure, where a faster figure would show a reading right that some chips
  get wrong. Beside the figure, the data sheets say the ADC is "optimized
  for analog signals with an output impedance of approximately 10 kΩ or
  less", and with 100 kΩ such a source has its 14 pF for eight time
  constants of the shortest hold at the Arduino core's ADC clock, which
  leaves a third of a step of a 5 V swing: the figure and the advice
  agree. The multiplexer joins it to the channel it chooses
  whenever no conversion holds it: "The channel and reference selection is
  continuously updated until a conversion is started" (7810D §23.5, T §17.6,
  M §26.5), and a choice written while a conversion goes on comes into
  effect as it ends. A conversion that ADSC starts starts at the next rising
  edge of the ADC's clock, which the prescaler gives counting from the
  moment ADEN was set and running while it is; it holds 1.5 cycles of that
  clock after, and 13.5 after the first once the ADC is on, and ends 13
  cycles after, or 25 after the first ("Prescaling and Conversion Timing";
  7810D Table 23-1, p. 210; T Table 17-1, M Table 26-1). The run counts the
  chip's cycles, so it knows where the prescaler stands: the hold is 1.5 to
  2.5 cycles of the ADC's clock after ADSC. `analogRead` chooses the channel
  and starts at once: at 16 MHz and the Arduino core's ADC clock of 125 kHz,
  it has the channel for 12.25 to 20.2 µs. Before that it had each channel
  the multiplexer chose since the end of the conversion before, in turn,
  from that end: the channel of the conversion before, and a channel a
  choice of two writes passes through between them, as `analogRead` on an
  ATmega2560 writes ADCSRB's MUX5 before ADMUX.
  - **What it holds.** Joined to a pin, it is one more member of the state
    the run is in, a capacitor from the pin's net to the chip's `GND` with
    its 100 kΩ in a row, carried with the board's capacitors and windings
    by their one exponential, as they stand then ([capacitors and windings
    in one state](#capacitors-and-windings-in-one-state)): from what it held,
    for the time it had the channel. A pin whose net a divider alone holds
    charges it through the divider's resistance with every source at 0, its
    two resistors side by side, and its own: e^(−t/τ), τ = (R + 100 kΩ) ·
    14 pF. A capacitor at the pin gives it its charge at once, through its
    own 100 kΩ. A voltage inside the chip (its 1.1 V, its ground, its
    temperature), a pin on the chip's `GND`, and a voltage the request gives
    charge it through its own resistance alone, 1.4 µs. As the run starts it
    holds no charge: its plate at the VCC/2 its other end is on.
  - So 820 kΩ over 270 kΩ on 5 V, 0.248 of the supply, 1.2385 V, is a source
    of 203 kΩ: τ is 4.24 µs, and 12 µs leave 0.059 of the way, 20 µs
    0.009. Read 12 µs after a channel at 5 V it reads 1.461 V, 299 where its
    net is 253; after one at 0 V, 1.165 V, 238. The real one, after a
    channel near 4 V, printed 1.43 V for 1.266 V, which takes a resistance
    near the figure's slowest and a hold near the shortest; the run is not
    fitted to it. 10 kΩ over 3.3 kΩ, a source of 2.5 kΩ, leaves 0.0002 of
    the way, below a step; and 100 nF at the 820 kΩ divider's pin takes the
    14 pF's charge for 0.5 mV.
  - `volts` in `analog` is what the sample-and-hold held at the last
    conversion, over the chip's `GND`. Where it held a step or more from its
    net's voltage, the `note` beside the pin says the most it was so, and
    why: "U1.PC1 read 1.46 V at 0.201012 s where its net was at 1.24 V: U1's
    ADC took it on its sample-and-hold of 14 pF for 12 µs, from the 5 V it
    held before, through the source's 203 kΩ and its own 100 kΩ: 2.83 of
    their time constant of 4.24 µs." It is no finding: the chip read what
    the real one reads.
  - **An RP2040** reads its pin's voltage at the moment the measurement
    starts. Its data sheet says its input places about 1 pF across the pin
    as it samples, and its effective impedance is over 100 kΩ (R §4.9.2, p.
    535; Table 648), but gives neither the resistance before the capacitor
    nor how long of its 96 cycles it samples, which the charge needs.
- A pin that is measured, was given no voltage, and has no voltage of
  the circuit reads 0. Nothing in
  the circuit is wrong then, so it is no finding and the run stays `ok`:
  the report says it once beside the pin, with how to give one.
- The channels inside the chip are measured as the emulator gives them:
  its own 1.1 V, its ground, and its temperature as that of a room. The
  ATtiny85's temperature reads 300 against its 1.1 V, as T Table 17-2 has
  it at 25 °C (D173; the emulator's own figure read 352); the
  ATmega328P's is the emulator's own, 0.378125 V, 352 against its 1.1 V,
  which was not held against A. The ATmega2560 has no temperature sensor
  (M Table 26-4). A difference of two pins, which the ATtiny85 and the
  ATmega2560 can measure, the latter with a gain of 1, 10, or 200, reads 0.
- **An RP2040** (D208) measures in 12 bits, 4096 steps, against its
  `ADC_AVDD`, its ADC's supply, as R Table 648 gives its input range (0 to
  `ADC_AVDD`); it has no reference of its own, and a board whose `ADC_AVDD`
  no source reaches reads 0, with the note of a reference from outside. A
  measurement takes 96 cycles of the ADC's clock of 48 MHz, 2 µs (R §4.9.2).
  Its channels 0 to 3 are `GPIO26` to `GPIO29`, and channel 4 its
  temperature sensor, which gives 0.706 V at 27 °C and −1.721 mV a degree
  (R §4.9.5, p. 539): 0.7094 V in the run's room of 25 °C. A pin's digital
  input that the firmware turned off in its pad (IE clear, as the Arduino
  core does before it measures) reads 0 through the chip's inputs and is
  never `unknown`, as DIDR0 does on the AVR chips.
- In the board view no voltage is given yet, so a measured pin reads the
  circuit's voltage there, or 0.

## An analog sensor

A sensor whose output is a voltage, an accelerometer, a rate gyroscope, a
distance sensor, a load cell's amplifier, is a part of its own (D195):

```json
{ "name": "U4", "footprint": "pinrow5", "value": "ADXL335",
  "pins": { "VCC": 1, "XOUT": 2, "YOUT": 3, "ZOUT": 4, "GND": 5 }, "model": "sensor" }
```

- **What it is.** `"model": "sensor"` with its figures, in its model or in
  its part file ([part files](#part-files), D196): what it `senses` and its
  `curve` at least. The run knows no sensor by its name: a part's `value`
  names it and gives it no figures.
  - `senses`: what it senses. Of what a world works out: `acceleration` in
    g, `rotation` in degrees a second, `distance` in millimetres, `force` in
    newtons, which a world's senses of the bodies set. Or a quantity the run
    does not work out (D210): its name, a word in lower case (`moisture`,
    `light`, `humidity`, `co2`), with its `unit`, the unit its curve and
    what is given it are in, as its data sheet writes it (`"%"`, `"lx"`,
    `"%RH"`, `"ppm"`); a run is given it ([what sets it](#an-analog-sensor)),
    and says that it was given. And `temperature`, in degrees Celsius
    (D210), which the run works out: the temperature of the body of heat
    it is on, as a thermistor reads its body, or else the air around the
    board.
  - `body`: the body of heat a sensor of `temperature` is on, one of the
    board's `bodies` ([running a world, "Bodies"](world-running.md#bodies));
    the air around the board unless given.
    A TMP36, whose output is 750 mV at 25 °C and rises 10 mV a degree from
    −40 to 125 °C, drawing 50 µA at most (Analog Devices, TMP35/TMP36/TMP37
    data sheet, Rev. H, Table 1, p. 3), is `"senses": "temperature",
    "curve": [[-40, 0.1], [125, 1.75]], "amps": 0.00005`, its output in
    volts whatever its supply from 2.7 to 5.5 V.
  - `unit`: the unit of a quantity the run does not work out, and of none of
    the four the world works out, whose units are theirs.
  - `curve`: what it senses against the volts of its output, from its data
    sheet: at least two points, what it senses rising. The run interpolates
    it in a straight line between its points and holds it at its ends. A
    capacitive soil probe whose output falls from 2.95 V in dry air to
    1.40 V in water is `"senses": "moisture", "unit": "%", "curve": [[0,
    2.95], [100, 1.40]]`: its curve goes down as the moisture goes up, the
    volts of a point need not rise.
  - `supply`: the supply its curve is at, where its output is a share of its
    supply and follows it: an ADXL335 of 3.3 V gives 1.1 times its curve at
    3 V. Without it, the output is in volts whatever its supply.
  - `outputs`: its pins that give the curve, `["OUT"]` unless given.
  - `amps`: what it draws from its `VCC` while it has power, and `ohms`: the
    resistance of each output: its own, or a typical small part's 1 mA and
    25 ohms, said as assumed.
  - `reads`: what it reads while no sense sets it: 0, and a distance
    sensor's far end.
  - `every`, `delay`, `noise`: the time between its readings, the time a
    reading takes to reach its output, and the deviation of its noise in its
    unit, which a world's sense of it takes unless the sense gives its own
    ([world physics, "Senses"](world-physics.md#senses)).
- **In the circuit.** While its `VCC` and its `GND` have power, it draws its
  `amps`, and each output is the voltage its curve gives for what it reads,
  over its own `GND`, through its `ohms`; where it gives its `supply`, that
  voltage is in proportion to its `VCC` over its `GND` at each moment, as a
  curve that is a share of its supply follows it; without power its outputs
  are open. Its output stage is fed by its own supply (D197): a regulator of
  the solve from its `VCC`, which holds a node of its own at that voltage
  over its `GND` (D211) and gives its output through its `ohms`, so what an
  output gives its load comes in at its `VCC`, it gives no more than its
  `VCC`, and it gives nothing into an output that something holds above
  what it gives. Before D211 its output was held below its `VCC` by its
  supply less what its curve gives, and moved with every drop on its
  supply's way: the sorter's GP2Y0A41SK0F, on a USB-C supply of 0.15 Ω,
  read 37.3 mm for a box at 40 mm, and 37 mV less again while its servo
  moved. Before D197 it was held over its `GND` alone, and gave its load a
  power that no supply gave, 0.39 mW into 10 kΩ at 2 V.
  Its outputs carry a level weakly from its supply and its ground, as a
  potentiometer's wiper does. A pin of the chip measures them
  ([what the chip measures](#what-the-chip-measures)).
- **What sets it.** A sensor of `temperature` reads its body, or the air,
  at each moment the run follows its bodies (each millisecond, D210): the
  air of a number or of an expression of the time ([the command for
  agents](#the-command-for-agents)), on a board alone and in a world alike,
  at its `every`, its reading coming out after its `delay` with its `noise`,
  as its part file's figures from its data sheet say. Nothing else sets it:
  a request that gives it a temperature is refused, and its air is
  `ambient`. A sensor of what a world works out is set, in a world, by its
  sense: an `accelerometer`, a `gyroscope`, a `distance`, or a `force` sets
  what it reads, at the output the sense names where it has several. A quantity the run does not work
  out, and one that no sense of a world sets, is given by the request's
  `sense`, on a board alone as an expression of the time and in a world of
  the time and the world's parameters (D210, [the command for
  agents](#the-command-for-agents)), and is read at its `every`, with its
  `delay` and its `noise`, as a world's sense reads it. What nothing sets
  it reads its `reads`, which `set` may give through a parameter.
- **The schematic draws it as the sensor it is**, a box with the mark of
  what it senses ([the schematic](schematic.md)): of a quantity the run
  does not work out, its unit over the word `given`. Before D210 such a
  sensor could be written only as a potentiometer whose wiper an expression
  of the world set, which the skill forbids, and the schematic drew a soil
  probe as a potentiometer.
- **Three part files of sensors**, which the tests hold and the skill shows
  (D196): the three D195 had built into the engine by their names, written
  then from memory, held against their data sheets on 2026-11-30. The
  GP2Y0A41SK0F's curve is now its data sheet's figure of white paper, where
  D195's was a line through two points of its table; the ADXL335's and the
  ADXRS620's figures were as D195 had them, and the ADXRS620's 180 kilohms is
  the resistance on its chip that its data sheet names on p. 9.

| Part | Senses | Curve | Supply | Outputs | Draws | Each output | From |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GP2Y0A41SK0F | distance | 2.72 V at 40 mm, 2.02 at 60, 1.56 at 80, 1.27 at 100, 0.87 at 150, 0.66 at 200, 0.43 at 300 | its volts, at 5 V | `OUT` | 12 mA | typical | Sharp's sheet OP13008EN: its Electro-optical Characteristics (p. 3: 0.4 V at 30 cm and 2.25 V more at 4 cm, typical; 12 mA), its timing chart (p. 3: a measurement every 16.5 ms, its output 5.0 ms later at most), and its example of the output against the distance (p. 4, white paper of 90%, read from the curve) |
| ADXL335 | acceleration | 1.5 V at 0 g, 0.3 V a g, 3.6 g either way | 3 V | `XOUT`, `YOUT`, `ZOUT` | 0.35 mA | 32 kΩ | Analog Devices' data sheet Rev. B, Table 1, p. 3 (sensitivity 270 to 330 mV a g, zero g 1.35 to 1.65 V, both following the supply; RFILT 32 kΩ within 15%) |
| ADXRS620 | rotation | 2.5 V at no rate, 6 mV a degree a second, 300 either way | 5 V | `RATE` | 3.5 mA | 180 kΩ | Analog Devices' data sheet Rev. B, Table 1, p. 3 (sensitivity 5.52 to 6.48 mV, null 2.2 to 2.8 V); the 180 kΩ of its output on its chip, p. 9, Setting Bandwidth |

- **What is not modelled.** Its bandwidth (the ADXL335's filter of its
  32 kΩ and the capacitor on each output), its warm-up, the fold of a
  GP2Y0A41SK0F's curve below 40 mm, where it reads as if farther. Its
  output's resistance against the chip's sample-and-hold is followed
  ([what the chip measures](#what-the-chip-measures), D246).
- A `senses` that is no word in lower case, a quantity the run does not
  work out without its `unit`, a `unit` of one of the four a world works
  out or of `temperature`, or one that is no short text, a `body` of a
  sensor of anything but `temperature`, or one that is no body of the
  board, a `curve` of fewer than two
  points or whose sensed values do not rise, an output that is `VCC` or
  `GND` or named twice, a pin of the model the part does not name, and a
  sensor without `senses` and `curve` in its model or its part file are
  errors of the file at the model.

## The ATmega2560

A board may run an ATmega2560, `"is": "atmega2560"`
([D183](../decisions.md#d183--a-board-may-run-an-atmega2560-its-256-kb-with-the-22-bit-program-counter-eleven-ports-six-timers-four-serial-ports-and-sixteen-channels-by-its-data-sheet-new-2026-11-30)):
the chip that the boards of small machines, a 3D printer among them, are
built around, with the pins for four stepper drivers, their end stops,
heaters, thermistors, and fans, and room for firmware larger than 128 KB.
Its table is written from M, Microchip's data sheet of the
ATmega640/1280/1281/2560/2561 ([the documents](#what-a-part-is-in-the-solve)):
each address from its register summary (§33, pp. 399–403) and each
interrupt's place from its table of vectors (Table 14-1, pp. 101–102),
where a vector is two words.

- **Memory.** 256 KB of program memory, 262,144 bytes, which the firmware
  fills from address 0; 8 KB of working memory, at 0x0200 to 0x21FF, with
  the stack at its top; and 4 KB of EEPROM ([its EEPROM](#its-eeprom)). A
  firmware larger than the program memory is refused in words.
- **The 22-bit program counter.** Above 128 KB an address of the program
  needs more than 16 bits, and avr8js takes a program memory larger than
  128 KB as the data sheet's instruction set does (§34): CALL, RCALL,
  ICALL, EICALL, and an interrupt put three bytes of the return address on
  the stack, and RET and RETI take three; JMP and CALL carry an address of
  22 bits; EIJMP and EICALL go to the address that EIND (0x5C) and Z make;
  ELPM reads the byte that RAMPZ (0x5B) and Z make; and each takes the
  cycles of the instruction set summary, CALL, RET, and RETI 5, RCALL,
  ICALL, and EICALL 4. One return avr8js gets wrong: a RET or a RETI to an
  address whose lower 16 bits are 0 and whose upper bits are not, on this
  chip 0x10000 in words, the first instruction above 128 KB, takes the chip
  to address 0, its reset, since avr8js takes one from the lower 16 bits
  before it puts the upper ones beside them. BaseHalf's adapter makes such
  a return itself, so that a call whose next instruction is there and an
  interrupt taken there return there; every other instruction is run as
  avr8js runs it.
- **Ports.** A to L, without I: `PA0` to `PA7`, `PB0` to `PB7`, `PC0` to
  `PC7`, `PD0` to `PD7`, `PE0` to `PE7`, `PF0` to `PF7`, `PG0` to `PG5`,
  `PH0` to `PH7`, `PJ0` to `PJ7`, `PK0` to `PK7`, and `PL0` to `PL7`, 86
  pins, each port at its three registers. `RESET`, `XTAL1`, `XTAL2`, `AREF`,
  and `AVCC` are pins a board names and joins, and the model does nothing
  with.
- **Timers.** Six: 0 and 2 of 8 bits, and 1, 3, 4, and 5 of 16 bits, each
  with its modes, its compare and overflow interrupts, and its outputs on
  their pins: `OC0A` on `PB7` and `OC0B` on `PG5`; `OC1A`, `OC1B`, `OC1C`
  on `PB5`, `PB6`, `PB7`; `OC2A` on `PB4` and `OC2B` on `PH6`; `OC3A`,
  `OC3B`, `OC3C` on `PE3`, `PE4`, `PE5`; `OC4A`, `OC4B`, `OC4C` on `PH3`,
  `PH4`, `PH5`; and `OC5A`, `OC5B`, `OC5C` on `PL3`, `PL4`, `PL5`. A clock
  from outside counts timers 0, 1, 3, 4, and 5 on `PD7`, `PD6`, `PE6`,
  `PH7`, and `PL2`. In fast PWM avr8js sets or clears the first two
  outputs of a timer at the bottom of its count and not the third; the
  adapter does it for the third as for the others, so `OC1C`, `OC3C`,
  `OC4C`, and `OC5C` give their waves in fast PWM.
- **Serial ports.** Four, each as the ATmega328P's one: it sends, its
  receiver takes text a run sends it ([serial input](#serial-input)), and
  while its receiver is on, its receiving pin reads its net at every
  moment. The pins are in [the table of the buses](#the-buses).
- **Measuring.** Sixteen channels of pins, 0 to 7 on `PF0` to `PF7` and 8
  to 15 on `PK0` to `PK7`, those above 7 chosen with the bit MUX5 of
  ADCSRB (Table 26-4, pp. 282–284), and its own 1.1 V and its ground;
  against its supply, against 1.1 V, or against 2.56 V (Table 26-3, p. 281).
- **Buses.** Its I2C hardware on `PD1` (SDA) and `PD0` (SCL), and its SPI
  hardware on `PB2` (MOSI), `PB3` (MISO), and `PB1` (SCK), with `PB0` its
  SS, run as the ATmega328P's are.
- **Interrupts.** The outside interrupts INT0 to INT3 on `PD0` to `PD3` and
  INT4 to INT7 on `PE4` to `PE7`, at an edge or at a low level as EICRA and
  EICRB choose; and the interrupts of a pin's change: of `PB0` to `PB7`
  (PCINT0 to PCINT7), of `PE0` and `PJ0` to `PJ6` (PCINT8 to PCINT15), and
  of `PK0` to `PK7` (PCINT16 to PCINT23).

Its pins on its TQFP of 100 pins, `tqfp100`, which is the data sheet's
package 100A (p. 412: a body of 14 by 14 mm, leads 0.5 mm apart, JEDEC
MS-026 variation AED), by the data sheet's Figure 1-1 (p. 2). Pin 1 is
the upper end of the left side, and the numbers go counter to the clock,
as the footprint numbers its pads ([boards](boards.md)):

| Pads | Pins |
| --- | --- |
| 1 to 9 | `PG5`, then `PE0` to `PE7` |
| 10, 11 | `VCC`, `GND` |
| 12 to 18 | `PH0` to `PH6` |
| 19 to 26 | `PB0` to `PB7` |
| 27 to 30 | `PH7`, `PG3`, `PG4`, `RESET` |
| 31 to 34 | `VCC`, `GND`, `XTAL2`, `XTAL1` |
| 35 to 42 | `PL0` to `PL7` |
| 43 to 50 | `PD0` to `PD7` |
| 51, 52 | `PG0`, `PG1` |
| 53 to 60 | `PC0` to `PC7` |
| 61, 62 | `VCC`, `GND` |
| 63 to 70 | `PJ0` to `PJ6`, then `PG2` |
| 71 to 78 | `PA7` down to `PA0` |
| 79 to 81 | `PJ7`, `VCC`, `GND` |
| 82 to 89 | `PK7` down to `PK0` |
| 90 to 97 | `PF7` down to `PF0` |
| 98 to 100 | `AREF`, `GND`, `AVCC` |

- Its supply is `"VCC": [10, 31, 61, 80]` and `"GND": [11, 32, 62, 81,
  99]`, each one pin of the model on its pads (D175). The data sheet asks
  `AVCC` to be joined to the supply, through a filter where the chip
  measures; a board names it and puts it on the supply's net.
- The skill gives the whole table as `pins`, which an agent copies and
  holds against the data sheet, as every `pins` is
  ([what a part is](#what-a-part-is)).

What avr8js does not do of this chip, and so a run does not:

- **Input capture.** A timer of 16 bits takes no time from its pin
  (`PD4`, `PE7`, `PL0`, `PL1`): its ICR is only the top of its count, and
  its capture flag and interrupt never come.
- **Timer 2 from its own crystal.** Its asynchronous clock on `PG3` and
  `PG4` is not run; it counts the chip's clock.
- **The modulator of `PB7`.** Where `OC0A` and `OC1C` both drive `PB7`,
  the timer that changed last sets the pin, where the chip combines the
  two (§19, its Output Compare Modulator).
- **The third compare's flag and mask.** Writing a one to OCFnC does not
  clear it, and setting OCIEnC after its flag was set does not raise its
  interrupt; its interrupt comes when its compare happens while its mask is
  set.
- **A pin change's control register.** Setting a group's PCIE bit after a
  pin of it changed raises no interrupt, and a write to a PCMSK register is
  taken by avr8js also as a write to PCICR, which can drop a pin change
  interrupt of another group that waits. The ATmega328P's pin change
  interrupts have the same.
- **The measuring's auto trigger.** A measurement starts when the firmware
  sets ADSC; one that a timer or the end of the last one would start is
  not. Differences of two pins read 0 (above).
- **Sleep, the external memory, the analog comparator, JTAG, and writing
  the program memory**: none is run; SLEEP goes on to the next
  instruction. The chip's description lists each, and the report says it
  beside the chip when firmware writes its registers
  ([what is not run, said](#what-is-not-run-said), D212). Its watchdog is
  run ([its watchdog](#its-watchdog)).
- **An interrupt's time.** avr8js takes an interrupt in two cycles, where
  the data sheet takes five (§7.8.1), so firmware interrupted often runs
  a little early: a timer's interrupt at 1 kHz moves its firmware 3,000
  cycles a second ahead, 0.02% at 16 MHz.
- **A compare's moment.** avr8js changes a timer's output when the count
  reaches the compare, a count before the chip does, so in fast PWM an
  output is high one count less than on the chip: 0.2495 of the time for
  a quarter of a count of 2,000. The ATmega328P's timers do the same.
- **A compare at TOP or at BOTTOM** (D195). The data sheets' fast PWM mode
  of each timer (A and M) has a compare equal to the top give a constant
  output, high or low by the polarity of the output, and one equal to the
  bottom a narrow spike in each period. So in fast PWM an output whose
  compare is the timer's top holds its BOTTOM's level, high not inverted
  and low inverted, where avr8js cleared it at the top and set it a count
  later, a wave of 255 counts of 256; and one whose compare is the bottom
  is high a count not inverted, and low a count inverted, within some
  cycles, since an edge of the run falls between two instructions of the
  chip.

## The RP2040

A board may run an RP2040, `"is": "rp2040"` (D208): the chip of a second
family, two Cortex-M0+ cores at up to 133 MHz, or 200 MHz at a core supply
of 1.15 V, 264 KB of working memory, its program in a flash outside it, and
two of each of the UART, I2C, and SPI. Its figures and its tables are R,
Raspberry Pi Ltd's RP2040 Datasheet, release 13 of 19/11/2026 (build
4c5ccacb2c2f), whose pages are its printed ones.

```json
{ "name": "U1", "footprint": "qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm", "at": [0, 0], "value": "RP2040",
  "pins": { "IOVDD": [1, 10, 22, 33, 42, 49], "DVDD": [23, 50], "VREG_VIN": 44, "VREG_VOUT": 45,
            "USB_VDD": 48, "ADC_AVDD": 43, "GND": "thermalpad", "RUN": 26, "XIN": 20, "XOUT": 21,
            "USB_DM": 46, "USB_DP": 47, "QSPI_SD3": 51, "QSPI_SCLK": 52, "QSPI_SD0": 53,
            "QSPI_SD2": 54, "QSPI_SD1": 55, "QSPI_CSn": 56, "GPIO0": 2, "GPIO1": 3, "GPIO25": 37 },
  "model": { "is": "rp2040", "clock": 12000000, "firmware": "blink/build/blink.ino.uf2" } },
{ "name": "U2", "footprint": "soic8", "at": [12, 0], "value": "W25Q16JV",
  "pins": { "CS": 1, "IO1": 2, "IO2": 3, "GND": 4, "IO0": 5, "CLK": 6, "IO3": 7, "VCC": 8 },
  "model": { "is": "flash", "bytes": 2097152 } }
```

- **What starts it.** The run starts the chip as its reset starts it: its
  boot ROM runs from address 0, reads the 256 bytes at the start of the
  flash on its QSPI pins through its SSI, checks their sum, and runs them;
  they set up the flash to be read in place and start the firmware, as the
  Arduino core for the RP2040 builds it. Nothing of this is skipped or
  played: a flash that holds no program, or none on the QSPI pins, leaves
  the chip in its boot ROM, which waits as a USB drive, as the chip does.
- **`clock`** is its crystal's frequency, on `XIN` and `XOUT`, from 1 to 15
  MHz (R §2.15.2.2, p. 177); the boot ROM's USB needs 12 MHz (R §1.4.2).
  The chip runs from its ring oscillator until the firmware starts the
  crystal and its PLLs and moves its clocks onto them, as the Arduino core
  does at once: its generic board runs the system clock at 200 MHz, unless
  its menu chose another, and the peripheral clock at 48 MHz. The run
  follows each clock as the firmware sets it, from the registers of the
  crystal, the PLLs, and the clock generators, so a firmware built for a
  crystal of 12 MHz on a board of 16 runs all its timing a third fast, as
  the chip would. The ring oscillator is taken at 6.5 MHz, its typical
  figure.
- **Its time** is the run's own: an instruction takes its cycles at the
  system clock of that moment, and each part of the chip that counts time
  (its timer of microseconds, its alarms, its UARTs' characters, its PWM
  slices, the ADC's measurements, SysTick, and its USB frames) counts the
  run's time and nothing else. The chip's `cycles`, which the run counts
  its time in, are periods of its `clock`, the crystal's, with their
  fractions: so `clock` turns them into seconds for this chip as for the
  others. Nothing reads the time of day; its RTC starts at 2021-01-01 in
  universal time, as rp2040js had it, whatever the time zone.
- **Waiting.** A core that waits for an interrupt or an event (WFI, or WFE
  with no event pending) runs no instruction: the run moves the chip's time
  to the next moment something of the chip is due (an alarm of its timer,
  a character of a UART, a frame of USB, a measurement), or to where the run
  stops it, and goes on from there. Its time and what happens in it are
  those of a core that waits there instruction by instruction, and the
  machine does none of that work. The Arduino core's `delay()` waits so.
  Sleep and dormant, which stop the clocks themselves, are not run.

What is run of it, each from R and rp2040js's blocks (the engine,
below):

- **One core.** Core 0 runs; core 1 waits in the boot ROM, as it does
  until firmware launches it. Firmware that launches it (`setup1()` and
  `loop1()` of the Arduino core) waits for good for core 1's answer.
- **GPIO**, by each pin's function (R Table 2): a pin of the SIO, of a PWM
  slice, or of a PIO drives as those say, with the pad's output disable and
  the overrides of its control; any other pin, and a pin whose output is
  off, is an input with the pull its pad has (R Table 346: at reset a pull
  down, `"pulldown"` in the run's terms, beside the AVR chips' pull-up). A
  pad with both pulls on keeps its level, R §2.19.4, which the run takes
  as an input without a pull. A pin of a UART sends high while its UART
  sends, its receiving pin is an input with its pad's pull; the pins of
  I2C are inputs with their pulls (the Arduino core's `Wire` turns on their
  pull-ups); SPI's clock is low, its TX low, and its chip select high while
  SPI is on, its RX an input. An output pin reads its own level back
  through its pad, as the chip's does, and an input reads its net.
- **The pads' inputs.** A pin whose input enable is clear reads 0, and its
  net is not read (R Table 346, IE); this is how the ADC's pins are kept
  from reading between their levels.
- **Interrupts of the pins**, by edge and by level, SysTick, the NVIC, and
  the timer with its four alarms; the RTC.
- **The watchdog** (D212), which resets the chip when its count runs out or
  its trigger is written: the chip starts again from its boot ROM, its
  watchdog's scratch registers and its reason kept, as the ROM reads them
  ([its resets](#its-resets)). So the SDK's `watchdog_reboot()` and the
  Arduino core's `rp2040.reboot()` start the firmware again, and
  `reset_usb_boot()`, the Arduino core's `rp2040.rebootToBootloader()`,
  starts the boot ROM's USB boot: the chip waits as a USB drive, which the
  run's host enumerates ([USB](#usb)).
- **UART0 and UART1**, each with its FIFOs of 32 and its character's time
  at its baud (start, data, parity, and stop bits): a byte the firmware
  writes is sent when the one before has gone, and waits in the FIFO while
  the line is busy, as on the chip.
- **USB**: the device controller with its memory, and a host played by the
  run ([USB](#usb), D212), at its CDC port as a serial port
  ([serial input](#serial-input)).
- **I2C0** as the master of the run's I2C bus, and **SPI0** as the master
  of its SPI bus ([the buses](#the-buses)); their speed is the firmware's,
  from their registers and the system or peripheral clock.
- **PWM**, eight slices of two channels, each pin's edges at their moments.
- **The ADC**, its channels and its temperature sensor
  ([what the chip measures](#what-the-chip-measures)).
- **DMA**, the SIO's divider, interpolators, spinlocks, and FIFOs, and the
  two PIOs, whose state machines step with the system clock of the run,
  by their dividers.
- **Its core regulator's register**, whose voltage select the firmware may
  set (the Arduino core sets 1.15 V for 200 MHz); the run's regulator gives
  1.1 V whatever it says ([its supplies](#its-supplies)).

### Its pins

Its pins on its QFN of 56, 7 by 7 mm, R Figure 171 and Tables 636 to 642
(pp. 587–590), by the names R gives them, the model's names. Pin 1 is the
upper end of the left side, and the numbers go counter to the clock, as the
footprint numbers its pads; the pad under its middle, its only ground, is
`thermalpad`:

| Pads | Pins |
| --- | --- |
| 1 | `IOVDD` |
| 2 to 9 | `GPIO0` to `GPIO7` |
| 10 | `IOVDD` |
| 11 to 18 | `GPIO8` to `GPIO15` |
| 19 to 21 | `TESTEN`, `XIN`, `XOUT` |
| 22, 23 | `IOVDD`, `DVDD` |
| 24 to 26 | `SWCLK`, `SWD`, `RUN` |
| 27 to 32 | `GPIO16` to `GPIO21` |
| 33 | `IOVDD` |
| 34 to 41 | `GPIO22` to `GPIO29`; `GPIO26` to `GPIO29` are the ADC's inputs 0 to 3 |
| 42 to 45 | `IOVDD`, `ADC_AVDD`, `VREG_VIN`, `VREG_VOUT` |
| 46 to 48 | `USB_DM`, `USB_DP`, `USB_VDD` |
| 49, 50 | `IOVDD`, `DVDD` |
| 51 to 56 | `QSPI_SD3`, `QSPI_SCLK`, `QSPI_SD0`, `QSPI_SD2`, `QSPI_SD1`, `QSPI_CSn` |
| `thermalpad` | `GND` |

- Its supplies are `"IOVDD": [1, 10, 22, 33, 42, 49]` and `"DVDD": [23,
  50]`, each one pin of the model on its pads (D175).
- `TESTEN` is tied to the ground (R Table 640); `SWCLK` and `SWD` are its
  debug port, which nothing runs. `XIN` and `XOUT` are its crystal's, whose
  frequency is the model's `clock`; the crystal is a part the board places,
  which the run does not check.
- Its footprint is R's land pattern (Figure 168, p. 584): pads of 0.875 by
  0.2 mm at a pitch of 0.4 mm, their inner ends 6.00 mm apart across the
  chip and their outer ends 7.75 mm, and a pad of 3.2 by 3.2 mm under its
  middle. The library gives it as
  `qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm`, its middle pad
  `thermalpad`; the library's `qfn56` alone has a pitch of 0.5 mm.

### Its supplies

R gives five supplies (§2.9, Table 655, p. 598), each a pin the board
joins:

| Pin | What it supplies | Range |
| --- | --- | --- |
| `IOVDD` | its pins, which drive from it and read against it | 1.62 to 3.63 V |
| `DVDD` | its core | 1.05 to 1.16 V, 1.1 V typical |
| `VREG_VIN` | its core regulator, its power-on reset, and its brown-out detector | 1.62 to 3.63 V |
| `USB_VDD` | its USB's PHY | 3.135 to 3.63 V |
| `ADC_AVDD` | its ADC, whose inputs it is the reference of | 1.62 to 3.63 V |

- **When it has power**: [power over time](#power-over-time). `USB_VDD` and
  `ADC_AVDD` are not needed to run: without `USB_VDD`'s power no host
  answers its USB, which a note beside the chip says, and without a voltage
  of `ADC_AVDD` its measurements read 0, which a note beside each measured
  pin in `analog` says.
- **Its core regulator** is a part of the run of its own, named by the
  chip's name and `/VREG` (`U1/VREG`), a `regulator` with `VREG_VIN` its
  input, `VREG_VOUT` its output, and the chip's `GND`, by R §2.10 and Table
  193 (p. 157): it gives 1.1 V, the voltage it starts at, up to 100 mA, from
  an input of 1.63 to 3.63 V. R gives no dropout and no current of its own:
  the run takes the most the least input allows, 1.63 V less 1.1 V, 0.53 V
  at any current, and none of its own. Its current, its heat, and its
  rating are a regulator's: above 100 mA it is `over rating`, and an input
  above 3.63 V is too. It shows in the report's `currents` by its name.
- **A core supplied from outside** (R §2.9.7.2): a board whose `DVDD` is on
  a supply of its own and whose `VREG_VOUT` is in no net runs, its
  regulator giving into nothing.

### Its flash

The RP2040 holds no program: it reads its firmware from a flash on its QSPI
pins, in place (R §2.6.3, §4.10). The flash is a part of the board with the
model `flash`:

- **Its pins** are the names a quad SPI flash's data sheet gives them in its
  quad mode: `CS`, `CLK`, `IO0` (DI), `IO1` (DO), `IO2` (WP), `IO3` (HOLD),
  `VCC`, and `GND`. `bytes` is what it holds, its size: 2097152 for a
  W25Q16JV. `amps`, what it draws from its supply, is a small part's, as a
  part on the I2C bus's is ([what a part is in the solve](#what-a-part-is-in-the-solve)).
- **On the chip's pins.** The chip finds its flash by its nets: a part
  whose `CS`, `CLK`, `IO0`, `IO1`, `IO2`, and `IO3` are on the nets of its
  `QSPI_CSn`, `QSPI_SCLK`, `QSPI_SD0`, `QSPI_SD1`, `QSPI_SD2`, and
  `QSPI_SD3`. Where there is none, or a line is elsewhere, or the flash has
  no power when the chip starts, the chip reads 0xFF from it, as from an
  empty one, and waits in its boot ROM as a USB drive: that is the finding
  `no flash` at `U1.QSPI_CSn`, at the moment the chip started, which says
  which line is where. Its power is held at each start of the chip, not
  while it runs.
- **What it holds.** The run writes `firmware` into it at its start, as the
  chip's boot ROM writes a UF2 file into it, and the rest of it is 0xFF. A
  firmware larger than the flash is refused in words before the run. The
  chip reads it through its SSI by the commands of a serial flash in its
  standard mode (0x03 to read, 0x0B to read fast, 0x05 and 0x35 for its
  status, 0x9F for its identity, 0x4B for its unique number, 0x06 and 0x04
  to allow and forbid writing, 0x02 to write a page, 0x20, 0x52, and 0xD8 to
  erase 4, 32, and 64 KB), as its boot ROM and the Arduino core's EEPROM do,
  and in place at 0x10000000 once its second stage has set that up. What the
  firmware writes into it lasts while the chip has power, and a chip after
  a power-down within one run finds it as it was left (D187), as the
  ATmega2560's EEPROM. A flash smaller than 16 MB is read again from its
  start above its end, as one that ignores the upper bits of an address.
- **What is not run of it:** its quad and dual modes on the pins, its
  timing, and its busy time after a write or an erase; the identity it
  gives is a W25Q16JV's (0xEF, 0x40, 0x15).

### Its firmware

- **A UF2 file** (`.uf2`), as the Arduino command line writes it beside the
  binary: blocks of 512 bytes, each with its two magic numbers at its start
  and its end and the family of the RP2040 (0xE48BFF56), placing its bytes
  at addresses of the flash from 0x10000000. A block of another family, an
  address outside the flash, or a file whose length is no number of blocks
  is refused in words that say which.
- **A binary image** (`.bin`), the flash's bytes from its start.
- **Intel HEX** is no RP2040 firmware: refused in words, as a UF2 file is
  for an AVR chip.

### Its boot ROM

The chip's boot ROM, revision B1, 16 KB at address 0, from the boot ROM's
sources at commit 00a4a19 of Raspberry Pi Ltd's `pico-bootrom`, as the
sources of rp2040js hold it, under the BSD 3-clause licence. Its floating
point library is not: two files of those sources, its single- and
double-precision functions, are licensed only for use on an RP2040 device
or under the GPL version 2 (their headers, at the same commit), neither of
which the [dependency policy](../dependency-policy.md) allows. So:

- **The ROM is run without it.** Its bytes from its single-precision
  library's start to its double-precision library's end, which the ROM's
  own table gives (`FS` 0x2758 to `DE` 0x3DAC, R Table 172), are 0 in
  BaseHalf's copy. Everything else of the ROM is as it was built.
- **BaseHalf's own floating point** does what each of those functions does,
  as R §2.8.3.2 (pp. 136–140, Tables 170 and 171) says it: a call to an
  address of the ROM's single- or double-precision table runs BaseHalf's
  function in its place and returns, in the average cycles R gives for it.
  It keeps R's rules: an input denormal is 0, an input NaN is an infinity of
  its sign, an output denormal is 0 of its sign, an output NaN is an
  infinity, of no sign R gives (+∞ here), the five basic operations are
  correctly rounded to the nearest, even on a tie, a conversion to an
  integer rounds toward −∞ and clamps, and the square root of a negative
  number is −∞. Its sine, cosine, tangent, exponential, logarithm, and arc
  tangent are those of the machine's own double precision, rounded: within
  the ROM's one unit of the last place of the exact result, and not always
  the ROM's bits; and they are right beyond the ROM's range of −128 to 128
  (single) and −1024 to 1024 (double), where the ROM's are not.
- The Arduino core's floating point goes through this table, as the SDK it
  is built on does on an RP2040, so every `float` and `double` of a sketch
  runs on BaseHalf's functions.

## What a chip does of itself

A chip does more than its pins show: it keeps bytes in its EEPROM, its
watchdog resets it when its firmware hangs, and it has blocks that the run
does not run. A firmware that a real chip runs runs the same in the run, or
the report says what the run did not run (D212). On 2026-12-01 a clock's
firmware read its calibration from an EEPROM that the run gave none of, and
its watchdog, which would have reset a hung loop, was not run: the run went
on with `ok: true`.

### Its EEPROM

Each AVR chip has its EEPROM, run by BaseHalf's own code
(`boardEeprom.ts`) by its data sheet:

| | ATmega328P | ATtiny85 | ATmega2560 |
| --- | --- | --- | --- |
| Its bytes | 1,024 (A §8.4, p. 29) | 512 (T §5.3, p. 16) | 4,096 (M §8.3, p. 22) |
| EEARH, EEARL, EEDR, EECR, by their data addresses | 0x42, 0x41, 0x40, 0x3F (A §8.6, p. 31) | 0x3F, 0x3E, 0x3D, 0x3C (T §5.5, pp. 20–21) | 0x42, 0x41, 0x40, 0x3F (M §9.2.1, p. 34) |
| Its ready interrupt | vector 23, at 0x002C (A Table 12-6, p. 74) | vector 7, at 0x0006 (T Table 9-1, p. 48) | vector 31, at 0x003C (M Table 14-1, p. 102) |
| A byte erased and written, erased, written | 3.4, 1.8, 1.8 ms (A Table 8-1, p. 32) | 3.4, 1.8, 1.8 ms (T Table 5-1, p. 21) | 3.4, 1.8, 1.8 ms (M Table 9-1, p. 35) |

- **A new chip's is erased**: every byte 0xFF, at the start of a run, unless
  the chip's model gives `eeprom`, whose bytes are written at their addresses
  and the rest erased. It keeps what was written through a power-down within
  the run and through each reset (D187), as the chip's does.
- **Reading**: EERE reads the byte at EEAR into EEDR, and the chip stops for
  four cycles. While a byte is being written, a read and a write of EEAR do
  nothing, as the data sheets say.
- **Writing**: EEMPE allows EEPE for four cycles; EEPE then starts what the
  EEPM bits choose: an erase and a write at once, an erase alone, which
  leaves 0xFF, or a write alone, which clears bits and sets none. EEPE stays
  set for the mode's time, the chip stops for two cycles, and when EEPE
  clears the ready interrupt is raised while EERIE is set, for as long as
  it is, as the data sheets have it. EEPE without EEMPE, and a write while
  one is going on, do nothing. The EEPM bits are not changed while EEPE is
  set.
- **Its time** is the mode's from the data sheet, timed by the chip's own
  RC oscillator and not its clock: 3.4 ms at any `clock`. Each data sheet
  also gives 26,368 cycles of that oscillator, 3.3 ms typical, for a write
  from the processor (A Table 8-2, p. 33; M Table 8-1, p. 23): the run takes
  each mode's own time.
- **An address** above the chip's EEPROM wraps within it, as its address
  register keeps only the bits the EEPROM has (the bits above read 0).
- **`eeprom`** is read as the Arduino command line writes `<sketch>.ino.eep`,
  Intel HEX whose addresses are those of the EEPROM, as the firmware is
  read ([what a part is](#what-a-part-is)): a file that is cut, changed,
  or holds bytes beyond the chip's EEPROM is refused in words, as is an
  `eeprom` of an RP2040, whose Arduino core keeps its EEPROM in its flash.
  A request of the command may give `eeprom` in place of the model's, as it
  gives `firmware`, from the folder the command runs in.

The Arduino command line writes the `.eep` file beside the HEX file, from
the sketch's `EEMEM` data, and an empty one where there is none, and its
upload writes only the program memory: a chip a person programs has an
erased EEPROM unless its EEPROM is written too. So the run reads `firmware`
alone as such a chip, and a board says `eeprom` where it means a chip whose
EEPROM was written.

### Its watchdog

Each AVR chip has its watchdog, run by BaseHalf's own code
(`boardWatchdog.ts`): a counter of the cycles of the chip's own oscillator
of 128 kHz, which gives an interrupt or resets the chip when it reaches the
time-out its firmware set, unless the firmware restarts it with WDR first.

| | ATmega328P | ATtiny85 | ATmega2560 |
| --- | --- | --- | --- |
| Its control register | WDTCSR at 0x60 (A §11.9.2, pp. 63–64) | WDTCR at 0x41 (T §8.5.2, pp. 45–46) | WDTCSR at 0x60 (M §12.5.2, p. 65) |
| MCUSR | 0x54 (A §11.9.1, p. 63) | 0x54 (T §8.5.1, pp. 44–45) | 0x54 (M §28.6.2, p. 301) |
| Its interrupt | vector 7, at 0x000C (A Table 12-6, p. 74) | vector 13, at 0x000C (T Table 9-1, p. 48) | vector 13, at 0x0018 (M Table 14-1, p. 101) |
| Its oscillator at 25 °C, taken | 114.2 kHz (A Fig. 31-367, p. 520, at 5 V) | 120.1 kHz (T Fig. 22-38, p. 192, at 5 V) | 122.4 kHz (M Fig. 32-35, p. 392, at 5 V) |
| Its curves over their supplies and temperatures | 107.4 kHz (105 °C, 5.5 V) to 119.0 kHz (−40 °C, 2.1 V) (Figs 31-366 and 31-367, pp. 519–520) | 108.7 kHz (85 °C, 5.5 V, Fig. 22-39) to 125.8 kHz (−40 °C, 2 V, Fig. 22-38), p. 192 | 115.9 kHz (85 °C, 5.5 V) to 127.4 kHz (−40 °C, 2.1 V) (Figs 32-35 and 32-36, p. 392) |

- **Its time-out** is 2048 cycles of its oscillator times two to the power
  of its WDP bits, 0 to 9: 2K to 1024K cycles, which the data sheets' Table
  of prescale selects gives (A Table 11-2, pp. 64–65; T Table 8-3, pp. 46–47;
  M Table 12-2, p. 66), with their "typical time-out at VCC = 5.0V" of 16 ms
  to 8 s, which are 128 kHz's. The run counts them at the oscillator's own
  typical frequency at 25 °C and 5 V, read from its curve, so the time-out
  that firmware sets as 2 s (`WDTO_2S`, 256K cycles) is 2.296 s on an
  ATmega328P, 2.183 s on an ATtiny85, and 2.142 s on an ATmega2560. The
  data sheets call the oscillator "not designed for high accuracy" (A §9.7,
  p. 43) and give no limits of one chip's own; over their supplies and
  temperatures their curves span what the table above gives, some −6% to
  +5% of the run's figure, and a real chip's own differs again. A setting
  of WDP above 9, which the data sheets reserve, is taken as 9, 1024K
  cycles: the ATtiny85's says only that "one of the valid settings below
  0b1010 will be used".
- **Its modes**, by WDE and WDIE (A Table 11-1, p. 64; T Table 8-2, p. 45;
  M Table 12-1, p. 65), the fuse WDTON unprogrammed, as a new chip's is:
  stopped; an interrupt at each time-out, which sets WDIF; a reset; and an
  interrupt and then a reset. In the last, the first time-out sets WDIF and
  clears WDIE (on the ATmega328P and the ATmega2560 when the interrupt is
  taken, on the ATtiny85 at the time-out, as each data sheet says), so the
  next time-out resets the chip unless the firmware set WDIE again.
- **Its timed sequence.** WDE and WDIE may be set at any time. WDE is
  cleared, and WDP changed, only by a write within four cycles of one that
  sets WDCE and WDE together; WDCE clears itself after four cycles. While
  MCUSR's WDRF is set, WDE stays set, so that a chip reset by its watchdog
  keeps it on (at 2K cycles, 17.9 ms on an ATmega328P) until its firmware
  clears WDRF and then WDE, as avr-libc's `wdt_disable()` does after
  `MCUSR = 0`.
- **Its count** starts when the watchdog starts from stopped, and again at
  each WDR. A change of WDP times out from the last start by the new
  setting, at once where that time has passed.
- **A reset by it** stops the chip at that instruction and starts it again
  from its reset at once ([its resets](#its-resets)): the report's `chip`
  has `resets`, each with its time and its cause, `watchdog`.

### Its resets

A chip starts from its reset at a power-on, when its `RESET` (an RP2040's
`RUN`) lets it go, and when its watchdog resets it (D212). What each keeps
is the chip's:

| Reset | MCUSR of an AVR chip | Working memory | EEPROM, an RP2040's flash | Its watchdog |
| --- | --- | --- | --- | --- |
| Power-on | PORF alone | 0 | kept | stopped |
| `RESET`, `RUN` | EXTRF set, the rest as they were | kept | kept | stopped, but on while WDRF is set |
| The watchdog | WDRF set, the rest as they were | kept | kept | on at 2K cycles while WDRF is set |
| The brown-out detector (D245) | BORF set, the rest as they were | kept | kept | stopped, but on while WDRF is set |

- The data sheets have MCUSR's PORF cleared only by firmware, and WDRF,
  BORF, and EXTRF by a power-on as well (A §11.9.1, p. 63; T §8.5.1, p. 44;
  M §28.6.2, p. 301). BORF is set by the brown-out detector, where the
  chip's fuses set it ([its brown-out detector](#its-brown-out-detector),
  D245); before D245 it was never set.
- An RP2040 reset by its watchdog keeps its watchdog's eight scratch
  registers, which a power-on and its `RUN` clear (R §4.7.4, p. 521), and
  says in its REASON whether its count ran out (TIMER) or its trigger was
  written (FORCE), both 0 after a reset of any other kind (R Table 569,
  p. 523); everything else of the chip starts from its reset, as the SDK's
  watchdog resets all but its two oscillators, which the run starts again
  too. The boot ROM reads the scratch registers: a magic number that the
  SDK's `watchdog_reboot()` and the ROM's `reset_usb_boot()` leave there
  starts the program they name, or the ROM's USB boot.
- Its working memory is kept through a reset that is no power-on, as on
  the chip: the start of a program built with avr-libc or the SDK sets its
  variables again, and what it keeps in `.noinit` it finds as it left it.
- The report's `chip.resets` lists each reset by the chip's watchdog, with
  `at` and `cause`, `watchdog`, and each by its brown-out detector while it
  ran, `brown-out` (D245); a reset by `RESET` is in `chip.reset`, the
  spans it held the chip (D204), and a power-up in `powered`.

### Its brown-out detector

An AVR chip resets itself when its supply falls below the level of its
brown-out detector, which its fuses set, and starts again from its reset
when its supply is back (D245). A chip's `fuses` are the bytes written to
it, each a number or its text in hexadecimal, as the Arduino core's
`boards.txt` gives them for a board; an Uno's:

```json
"model": { "is": "atmega328p", "clock": 16000000, "firmware": "build/sketch.ino.hex",
  "fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFD" } }
```

- **Its level** is BODLEVEL, bits 2 to 0 of the extended fuse of an
  ATmega328P and an ATmega2560 and of the high fuse of an ATtiny85: 111
  off, 110 1.8 V, 101 2.7 V, and 100 4.3 V, typical (P Table 32-8,
  pp. 370–371; T Table 21-7, p. 166; M Table 31-6, p. 361; the fuses' bits:
  P Table 31-5, pp. 348–349; T Table 20-4, p. 148; M Table 30-3, p. 326).
  The other codes are reserved, and a file that gives one is refused. A
  fuse the file does not give is as the chip comes, unprogrammed, so a chip
  without `fuses` has its detector off, as before. The extended fuse of an
  Uno and of a Mega 2560, 0xFD, sets it at 2.7 V.
- **Its hysteresis** is 50 mV, typical (P Table 32-7, p. 370; T Table 21-4,
  p. 165; M Table 31-3, p. 360): it holds the chip in reset once its supply,
  its `VCC` over its `GND`, falls to the level less half of it, VBOT−, and
  lets it go once its supply rises to the level and half of it, VBOT+
  (P §15.5, p. 74); between the two it does what it did. At 2.7 V these are
  2.675 V and 2.725 V. At a power-up it holds the chip until its supply is
  above VBOT+.
- **While it holds the chip**, the chip is as its `RESET` holds it: it runs
  nothing, its pins let go, and it draws nothing in the run. It follows the
  supply where the currents are worked out, by its voltage, and the run
  moves to the moment the supply passes each level as the capacitors and
  windings carry it, as it does for `RESET`.
- **Its reset** keeps what a reset that is no power-on keeps
  ([its resets](#its-resets)): the working memory, the EEPROM, and MCUSR,
  with BORF set beside the flags it had (P §15.9.1, p. 79). A supply that
  falls below 1.8 V is a power-down, as before
  ([power over time](#power-over-time)), and a power-on says PORF. A reset
  it makes while the chip runs is in the report's `chip.resets`,
  `{ "at": 0.400213, "cause": "brown-out" }`, and the spans it held the
  chip while the chip had power are in `chip.brownOut`, as `chip.reset`
  has those of `RESET`: `[[0, 1]]` for a chip set at 4.3 V on 3 V, which
  never starts.
- **Its start-up time.** Once every reset lets it go, a chip waits for the
  time-out its low fuse chooses and for its oscillator to start, and runs
  its first instruction then (P §13.2.2, p. 50): after its power-on, its
  `RESET`, its watchdog, and its brown-out detector alike. Its low fuse's
  CKSEL, bits 3 to 0, chooses its clock source (P Table 13-1, p. 49; M
  Table 10-1, p. 40; T Table 6-1, p. 25), and the source's table gives,
  by SUT, bits 5 and 4, and for a crystal by CKSEL0, bit 0, its start-up
  in cycles of its oscillator and a delay of 14 cycles more and a time-out
  of 0, 512, or 8K cycles of the watchdog's oscillator: 0, 4.1, or 65 ms
  on an ATmega328P and an ATmega2560 at 5 V (P Table 13-2, p. 50; M Table
  10-2, p. 41), and 0, 4, or 64 ms on an ATtiny85 (T Table 6-2, p. 25).
  Where an ATmega's table prints 4 ms and 64 ms for the same counts, as
  its 128 kHz oscillator's does, the time-out table's 4.1 and 65 ms are
  taken.

  | Clock source | CKSEL | Start-up, by SUT 00, 01, 10 | Time-out, by SUT 00, 01, 10 | Tables |
  | --- | --- | --- | --- | --- |
  | Crystal, low power or full swing, ATmega | 1000–1111, 0110–0111 | by CKSEL0 and SUT, below | below | P 13-4, p. 52, 13-6, p. 53; M 10-4, p. 42, 10-6, p. 43 |
  | Crystal, ATtiny85 | 1000–1111 | by CKSEL0 and SUT, below | below | T 6-13, p. 30 |
  | Low frequency crystal, ATmega | 0100–0101 | 1K + 14 cycles, or 32K + 14 where CKSEL0 is 1 | 0, 512, 8K | P 13-9, 13-10, p. 54; M 10-8, p. 44 |
  | Low-frequency crystal, ATtiny85 | 0110 | 1K, 1K, 32K cycles | 512, 8K, 8K | T 6-10, p. 29 |
  | Calibrated internal RC | 0010 | 6 + 14 cycles | 0, 512, 8K | P 13-12, p. 55; M 10-10, p. 45; T 6-7, p. 28 |
  | 128 kHz internal | 0011 (ATtiny85 0100) | 6 + 14 cycles | 0, 512, 8K | P 13-14, p. 56; M 10-12, p. 46; T 6-9, p. 28 |
  | External clock | 0000 | 6 + 14 cycles | 0, 512, 8K | P 13-16, pp. 56–57; M 10-14, p. 46; T 6-3, p. 26 |

  A crystal's start-up and time-out, by CKSEL0 and SUT, with its 14 cycles
  more:

  | CKSEL0 | SUT | Start-up | Time-out |
  | --- | --- | --- | --- |
  | 0 | 00 | 258 cycles | 512 |
  | 0 | 01 | 258 cycles | 8K |
  | 0 | 10 | 1K cycles | 0 |
  | 0 | 11 | 1K cycles | 512 |
  | 1 | 00 | 1K cycles | 8K |
  | 1 | 01 | 16K cycles | 0 |
  | 1 | 10 | 16K cycles | 512 |
  | 1 | 11 | 16K cycles | 8K |

  The cycles are its oscillator's, which runs at the chip's `clock`, or at
  eight times it where CKDIV8, bit 7, is programmed, as it comes (P
  §13.12.2, p. 60; §13.2.2 counts the oscillator's output). So an Uno's low
  fuse, 0xFF, starts it (16384 + 14) / 16 MHz + 65 ms = 66.025 ms after
  each reset; a chip as it comes, 0x62, its internal 8 MHz divided to
  1 MHz, (6 + 14) / 8 MHz + 65 ms = 65.0025 ms; and the same undivided,
  0xE2, at 8 MHz, the same. A CKSEL or an SUT its data sheet reserves (0001
  on an ATmega, 0101 and 0111 on an ATtiny85, and SUT 11 beside a source
  whose table reserves it) is refused. A chip whose file gives no low fuse
  starts at once, as before, and so does an ATtiny85 on its PLL, 0001, or
  in its ATtiny15 mode, 0011 ([limits](#limits)).
- **Worked by hand** (criterion 170). A motor of 3 V that draws 2 A held,
  1.5 Ω, switched onto a battery of 3 V with 0.5 Ω inside draws 1.5 A and
  leaves 2.25 V. An ATmega328P on the same battery, at 1 MHz with an Uno's
  fuses, is reset 0.213 ms after the switch closes, when the motor's winding
  of 0.75 mH carries (3 − 2.675) / 0.5 = 0.65 A. Held, it draws nothing.
  The motor's turning makes 2.8 V × (1 − e^(−t / 0.1333 s)), its time
  constant of 0.1 s through the battery's resistance beside its own, and
  the battery is above 2.725 V once the motor draws less than 0.55 A, where
  its turning makes 3 − 0.55 × 2 = 1.9 V: 151.3 ms after. The chip starts
  from its reset (16384 + 14) / 1 MHz + 65 ms = 81.4 ms after that, at
  0.6327 s, with BORF in its MCUSR.
- **Not run**: the RP2040's brown-out detector, which its registers set,
  and the least width of a fall its detector sees, tBOD, 2 µs
  ([limits](#limits)).

Before D245 a chip whose brown-out detector was set at 2.7 V or 4.3 V ran
on below that level, `low supply` there, with no hysteresis and no
start-up time: a motor that pulled a battery below the level left the
chip running, where the chip on the desk resets and starts its firmware
again.

### What is not run, said

Each chip's description lists what of the chip the run runs and each block
it does not, with the registers by which firmware uses that block
(`basehalfBoardChipBlocks.ts`): a chip is described by data, and a new
chip gets the list by its own. When firmware writes a register of a block
the run does not run, with a bit that uses it, the report says so beside the
chip, with the block and the time it was first so:

```json
"chip": { "part": "U2", "is": "atmega328p", "clock": 8000000,
  "notRun": [{ "block": "sleep", "at": 3.120544, "register": "SMCR", "says": "SLEEP goes on to the next instruction: no clock stops, and the chip waits for no interrupt" }] }
```

What each chip runs, and what it does not:

| Chip | Runs | Not run, and the registers that say it |
| --- | --- | --- |
| ATmega328P | its three ports with their outside and pin change interrupts, its three timers with their outputs, its USART, its I2C and SPI hardware as the master, its measuring of voltages, its EEPROM, and its watchdog | sleep (SMCR's SE, MCUCR's BODS and BODSE); the power reduction register (PRR); the clock prescaler (CLKPR); the internal oscillator's calibration (OSCCAL); the analog comparator (ACSR, read or written, and ADCSRB's ACME); timer 1's input capture (TCCR1B's ICNC1 and ICES1, TIMSK1's ICIE1); timer 2 from its own crystal (ASSR's AS2 and EXCLK); the measuring's auto trigger (ADCSRA's ADATE); the USART's synchronous and SPI modes (UCSR0C's UMSEL); the pull-ups' disable (MCUCR's PUD); the interrupt vectors in the boot section (MCUCR's IVSEL); writing the program memory (SPMCSR) |
| ATtiny85 | port B with its outside and pin change interrupts, timer 0 with its outputs, timer 1 from the system clock, its measuring of voltages on its four pins, its EEPROM, and its watchdog | sleep (MCUCR's SE, BODS, and BODSE); PRR; CLKPR; OSCCAL; the analog comparator (ACSR, ADCSRB's ACME); the USI, its serial interface (USICR); timer 1 from its PLL (PLLCSR's PCKE, PLLE, and LSM); timer 1's dead time (DTPS1, DT1A, DT1B); the measuring's auto trigger (ADCSRA's ADATE) and its differential channels (ADMUX's MUX of 4 to 11, which read 0); the pull-ups' disable (MCUCR's PUD); writing the program memory (SPMCSR) |
| ATmega2560 | its eleven ports with their outside and pin change interrupts, its six timers with their outputs, its four USARTs, its I2C and SPI hardware as the master, its measuring of voltages on sixteen pins, its EEPROM, and its watchdog | as the ATmega328P's, at its own addresses, with timers 1, 3, 4, and 5's input capture, its four USARTs' modes, PRR0 and PRR1, and the external memory (XMCRA's SRE, XMCRB) |
| RP2040 | one core, its pins and pads with their interrupts, SysTick, the timer, the watchdog, the RTC, UART0 and UART1, USB as a device, I2C0 and SPI0 on the run's buses, PWM, the ADC, DMA, the SIO, the PIOs, and its clocks, PLLs, and crystal oscillator | the second core (the SIO's FIFO to it written); deep sleep (the SCB's SLEEPDEEP); the dormant state (XOSC's or ROSC's DORMANT given its word); USB as a host (USB MAIN_CTRL's HOST_NDEVICE); I2C1 and SPI1 on a bus of the run (IC_ENABLE, SSPCR1's SSE: they run, and no part is on their bus); a pin's drive other than 4 mA (a pad's DRIVE); the core regulator's voltage other than 1.1 V (VREG's VSEL) |

- A block is said once, at the first write that uses it, in the order of
  the times; a chip's list is cut at 200.
- A write that turns a block off is no use of it: ACSR's ACD, which
  firmware sets to save the comparator's current, is not said.
- The quirks of what is run (a timer's third compare, the pin change
  control register, an interrupt's cycles) are in their chips' sections,
  and not in the list: they are of blocks that run.

### A run that cannot go on

A run never hangs (D212). Two things stop it, each a finding `stopped` at
the chip, at the time the run reached, with its figures; `ran` is that time,
and the board runs no further:

- **The chip's time stands still.** A chip whose blocks do more than
  100,000 things at one moment of its own, as a timer's alarm that sets
  itself again for that moment, cannot go on: no chip does that, and it is a
  fault of the run's model of the chip, which the finding says, with the
  moment and what was last done. On 2026-12-01 the RP2040's watchdog, which
  reset nothing, set its alarm again at the moment it ran out, for good, and
  a run of 0.05 s did not end in 150 s.
- **The run is too slow.** A run that, once it has taken 20 s of the
  machine's time, has taken more than 60 s of it for each second of the
  board's, so far, stops there and says the board's time it reached, the
  machine's, and how many times slower than real time it ran, with what the
  chip was doing: its system clock. A board runs at a third of real time
  at the slowest the engine's chips ask of it now ([how a run keeps
  up](#how-a-run-keeps-up)), and one that takes a minute for a second spins.
  This is the one result of a run that the machine decides: the command
  reads the machine's time for it, and the board view, which runs in real
  time and says how far behind it is, does not.

## The currents of a run

The circuit of a run has levels: a net is high, low, fought over, or
floating. A board on the desk has currents, and the faults that destroy a
first board are about them: a light without the right resistor, a pin
asked for more than it gives, a regulator that burns, a battery that is
empty in an hour. So a run also works out its circuit at rest, in volts
and amperes, in each state it passes through: the voltage of every net
and the current of every part
([D168](../decisions.md#d168--a-run-works-out-the-currents-of-its-board-at-rest-holds-each-part-to-its-ratings-and-says-how-long-a-battery-lasts-new-2026-11-29)).
The report says the most each part carried and when, what a supply gives
on average and how long a battery lasts at it, and a part asked for more
than its rating is a finding.

- **When.** On a board that has a part whose model is `supply`. A board
  without one is run as before, and its report is as before.
- **A state** is what each driver of the circuit does and which buttons
  are pressed: each pin of the microcontroller (high, low, reading, or
  reading with its pull-up), each output of logic, of a clock, and of a
  reset, and each button. A state is worked out once, the first time the
  run reaches it, and the run keeps the time it spends in each. A clock
  whose net only inputs of logic are on changes no current, and its edges
  make no state. A voltage the request gives to a measured pin drives
  nothing, so it makes no state either.
- **At rest.** A state is worked out at rest, and the board goes from one
  state to the next in no time. A part without a model carries no
  current: a connector, a test point. A capacitor carries nothing at rest;
  within a state its charge carries the voltages and currents of the parts
  on its way from what they were toward the state's at rest
  ([a capacitor](#a-capacitor), D204). The other current that does not
  step is a winding's, a motor's or an inductor's: its inductance holds
  it, so within a state it goes from what it was toward the state's current
  at rest, and the currents of the parts on its way go with it (running a
  world, ["A DC motor"](world-running.md#a-dc-motor), D187;
  [a winding](#a-winding)). The capacitors and the windings of a state are
  carried together, as one linear system, so that a capacitor and a winding
  ring ([capacitors and windings in one state](#capacitors-and-windings-in-one-state),
  D206). A state of a pulse much shorter than a winding's time constant
  then leaves its current, and the supply's, nearly as they were.
- **The command and the board view** work the currents out alike, with
  the runner. The request of the command may give the board's parameters
  other numbers with `set`, so that one file runs at two values of a
  sensor or of a battery, and the temperature of the air around the board
  with `ambient` ([the command](#the-command-for-agents)). The board view
  runs in air of 25 °C and shows the findings as lines of its strip; the
  schematic shows the voltage of each net and, under the pointer, the
  current of each part ([the schematic](schematic.md#a-run-in-the-schematic),
  D194).
- **The air** around the board, 25 °C unless the request gives another,
  is what the heat a regulator takes is rated in
  ([what a part is in the solve](#what-a-part-is-in-the-solve)), and what
  a body of the board loses its heat to
  ([running a world, "Heat"](world-running.md#heat)). Every other figure is
  typical at 25 °C, whatever the air: warmth does not change a figure of
  the run, but a thermistor's, which follows the temperature of its body.

### The solve

- **Nodes.** The nets are the nodes, and a pin in no net is a node of its
  own. A supply holds each of its pins over its own pin at 0 V, its
  lowest, and over nothing else ([D234](../decisions.md#d234--a-supply-holds-its-pins-over-its-own-0-v-and-a-part-reads-a-level-over-its-own-ground-new-2026-12-12)): a current it gives
  comes back to it. The nodes that what conducts in a state joins are an
  **island**, and the voltages of an island's nodes are over the pin at 0
  V of its first supply; an island that no supply is in has no voltages and
  carries nothing. Between two islands there is no voltage and no current:
  a resistor or a light that alone joins two supplies carries nothing, as
  no way brings its current back, and a current goes from one supply's side
  to another's only round a loop that joins them. A light whose two ends
  are in two islands is dark. Before D234 each pin of a supply at 0 V was
  one ground, also where the board did not join two such pins, so a
  current could go out of one supply and back into another through no
  wire.
- **Equations.** In one state, the currents into each node add up to 0,
  and each source holds its voltage: modified nodal analysis, one set of
  linear equations, solved by elimination with the largest pivot of each
  column. It is BaseHalf's own code, with no library and no simulator.
- **A light and a regulator are pieces of straight lines.** A light's
  curve is straight pieces between the points of its
  [curve](#a-lights-curve): it conducts nothing below the voltage of its
  first point, and on each piece it is a voltage and a resistance, those of
  the line between the piece's two points; beyond its last point the line
  of its last piece goes on. A regulator holds its output, is in dropout,
  a resistance from its input to its output, or gives nothing. The solve
  guesses on which piece each light is and what each regulator does, works
  the circuit out, and changes each guess that the voltages and currents
  contradict, until no guess changes: a light whose current lies beyond
  the ends of its piece goes to the piece that holds that current, or is
  dark for a current below 0, and a dark light across which the circuit
  puts more than its first point's voltage goes to the piece that holds
  that voltage. A current within a microampere of none is none, for
  whether a light is dark or on its first piece (D211): the conductance of
  a billionth that eases a way leaves a winding's current and that of a
  diode in a row with it some nanoamperes apart, and a diode that a supply's
  lead holds at no current as the power comes on is on its first piece. A
  regulator that holds its output goes into dropout where
  its input less what it drops at its current is below its output; in
  dropout it holds its output again where the output would be above it,
  and gives nothing where its input is not above its ground or its current
  would run back from its output; one that gives nothing gives again once
  its input is above its ground, but not into an output that something
  holds at its input less what it drops at no current or above, where its
  current in dropout would run back (D211): an L7805 that drops 1.4 V at no
  current gives nothing while a capacitor holds its output at 0 V and its
  input is below 1.4 V. Before D211 it gave from any input above its ground,
  so the two rules sent it back and forth while its input rose through its
  drop, and a power-up whose pieces follow its capacitors stopped there. A
  piece's line, drawn on beyond its ends, lies above the curve, since the
  pieces grow less steep as the current grows; so a guess that is wrong
  gives a light less current than its answer, and the guesses of one light
  come to its answer from below after at most one step down. When a set of
  guesses comes back, the solve changes one guess at a time from then on,
  the one most contradicted. A circuit of these parts has one answer, at
  which the changes end. A solve takes at most four rounds for each light
  and each regulator, and eight more: a state that has not come to rest by
  then is the finding `unsettled` at the first part whose guess kept
  changing, with the parts whose guesses did, and is not worked out.
  Equations that have no single answer, which the rules above leave no way
  to, would be `unsettled` too, at the first supply.
- **A dark light whose ends nothing reaches** (D232). An answer shows a dark
  light to be dark by the voltage across it, below its first point's; a
  light with an end that no source reaches has none. So are two lights in a
  row while both are dark: the node between them is reached by nothing, and
  neither guess is contradicted. Where an answer contradicts no guess, the
  dark lights that lead from a node that is reached, through nodes that
  nothing reaches (joined by lights, resistors, and sources), to a node that
  is reached are taken on their first piece, and the answer to that says
  which of them conduct: one whose current would run back goes dark again. A
  set of guesses that was seen is not made again, so the changes end. A
  light on nodes that no way leads through from a reached node stays dark.
  Before D232 two red lights in a row behind 330 ohms on 5 V carried
  nothing, where they carry 4 mA, and an agent's optocoupler, its light and
  the module's indicator light in a row from 5 V to a pin, was dark and drew
  nothing.
- **What no source reaches.** A node that nothing leads from to a source
  (through resistors, a pressed button, a light that conducts, a pin
  that drives, the inside of a regulator) has no voltage, and what lies
  between such nodes carries nothing: a net that leads off the board, a
  light whose way is open.
- **Two sources on one net.** Sources that hold a net at one voltage are
  one, and the first of them in the file gives its current. Two that hold
  it at different voltages with no resistance between them have no
  answer: the state is the finding `conflict` at the net, naming both
  pins, and is not worked out. Where two drivers fight over a level in
  the same state, that conflict is the one found.
- A state that is not worked out has no currents. Its time is left out of
  the averages, and the report says how long that was.
- **An input that a weak high and a weak low both reach** reads by its
  net's voltage: high from 0.6 of the chip's supply, low up to 0.3 of it,
  as the ATmega328P's DC Characteristics give the input voltages for a
  supply of 2.4 to 5.5 V, and from 0.7 and up to 0.2 of it below 2.4 V
  (the table of [the microcontrollers](#what-a-part-is-in-the-solve)). Between
  them its level is not known: the chip reads it
  low, as it read a net of no known level before, and that is the finding
  `unknown` when the firmware reads the pin, with the voltage and the two
  thresholds. A pin that is only measured is no finding. So a pull-up
  against a resistor to the ground reads as the divider of the two
  makes it, and a divider on a pin the chip measures is right. Logic of
  one's own on such a net reads it as not known, as before.
- A voltage is worked out to a thousand-millionth of a volt, and a
  current of less than a thousand-millionth of an ampere is 0. The report
  gives three figures.

### What a part is in the solve

Each figure is the part's own, from its model's field or its part file,
and otherwise the typical figure of its kind said here, with the document it
was taken from (read on 2026-11-29 for
[D173](../decisions.md#d173--the-figures-of-the-parts-a-board-runs-with-are-their-makers-each-with-its-place-a-pin-of-35-ω-at-3-v-the-curve-of-a-light-of-indium-gallium-nitride-a-regulators-dropout-in-proportion-to-its-current-and-its-heat-by-its-package-and-the-air-and-a-usb-c-sinks-rd-as-its-whole-resistance-new-2026-11-29)),
or that none was read for it. A typical figure is no part's own: the report
says it as assumed, and no rating is held to it ([typical figures and a
part's own ratings](#typical-figures-and-a-parts-own-ratings), D196). The
chips the engine executes are no part's typical figures: theirs are their
own data sheets'. The documents, by the letters the places below use:

| | Document |
| --- | --- |
| A | Microchip DS40002061B Rev. B (08/2020), the data sheet of the ATmega48A/PA/88A/PA/168A/PA/328/P |
| T | Atmel 2586Q–AVR–08/2013, the data sheet of the ATtiny25/45/85 |
| M | Microchip DS40002211A (05/2020), the data sheet of the ATmega640/V-1280/V-1281/V-2560/V-2561/V, read on 2026-11-30 (D183) |
| 7810D | Atmel 7810D–AVR–01/15, the ATmega328P's automotive data sheet, read on 2026-12-13 for its ADC (D246), whose figures of it are T's and M's |
| D | Diodes Incorporated DS39724 Rev. 2-2 (June 2017), the data sheet of the AP2112 |
| K1 | Kingbright DSAD0926 V.22A, the APT1608SURCK: a red light of 0603, of aluminium gallium indium phosphide |
| K2 | Kingbright DSAD9944 V.20B, the APT1608QBC/D: a blue light of 0603, of indium gallium nitride |
| V | Vishay 82437 Rev. 1.6, the VLMx1300: small lights of several colours |
| Y | Yageo RC_L specification V.14 (Nov 2025): general-purpose thick-film chip resistors |
| U | USB Type-C Cable and Connector Specification, Release 2.5 (March 2026) |
| N | Diodes Incorporated DS28002 Rev. 11-3 (July 2024), the data sheet of the 1N4001 to 1N4007, read on 2026-11-30 (D187) |
| N2 | Vishay General Semiconductor document 88503, revision 29-Apr-2020, the data sheet of the 1N4001 to 1N4007, read on 2026-12-13 (D240) |
| Z1 | Diodes Incorporated DS33174 Rev. 7-2, the data sheet of the FZT851, a transistor in a SOT-223, read on 2026-12-13 (D241) |
| Z2 | Diodes Incorporated DS33091 Rev. 8-2, the data sheet of the FMMT491, a transistor in a SOT-23, read on 2026-12-13 (D241) |
| Z3 | Diodes Incorporated DS33055 Rev. 6-2, the data sheet of the FCX491A, a transistor in a SOT-89, read on 2026-12-13 (D241) |
| Z4 | Zetex ZXMN6A25K, Issue 3 (November 2006), a MOSFET in a DPAK, read on 2026-12-13 (D241) |
| Z5 | STMicroelectronics DS2114 Rev 11, the data sheet of the BTA16, a triac in a TO-220, read on 2026-12-13 (D241) |
| V2 | Vishay document 20035, revision 14-Apr-2026, D/CRCW e3, standard thick-film chip resistors, read on 2026-12-13 (D242) |
| R | Raspberry Pi Ltd, RP2040 Datasheet, release 13, build date 19/11/2026, build version 4c5ccacb2c2f, read on 2026-12-01 (D208); its pages are those it prints |
| P | Atmel-42735B-ATmega328/P_Datasheet_Complete-11/2016, the data sheet of the ATmega328/P, read on 2026-12-13 for its brown-out detector and start-up times (D245), where A was too large to be read then |
| C | Energizer Engineering Datasheet, Energizer No. CR2032, Form No. EBC-4120F, read on 2026-12-13 (D243) |
| L | Energizer Product Datasheet, Energizer E91, Form No. EBC-1102Q, an alkaline AA cell, read on 2026-12-13 (D243) |
| S | Texas Instruments, TPS2041B/TPS2051B/… Current-Limited Power-Distribution Switches, SLVS514Q, revised October 2026, read on 2026-12-13 (D244) |
| G | Agilent Technologies, E3631A Triple Output DC Power Supply User's Guide, part number E3631-90002, eighth edition, April 2014, read on 2026-12-13 (D244) |

- `supply`: each pin is held at its `volts` over its pin at 0 V, which
  each supply has (D234): a file whose supply has none is refused. `ohms` is its
  inside resistance, with its lead's, in series with each pin above 0 V: 0
  unless given. `amps` is the most it gives for good, its pins above 0 V
  together. `capacity` is what a battery holds, in milliampere-hours. Its
  current is what its pins above 0 V give together. With `cc`, its pins
  above 0 V give nothing while neither CC pin has its Rd ([a USB-C
  sink](#a-usb-c-sink)). A number of `volts` may be an expression over the
  file's parameters, so that `set` runs the board at another voltage of its
  battery. A battery with a `curve` falls by it as it gives charge, from
  what it holds, `charge` ([a battery over time](#a-battery-over-time),
  D243).
  - **Its lead** (D211). `henries` is the inductance of what joins its
    source to the board, a cable or a battery's wires, a winding in each
    pin's row with its `ohms` ([a winding](#a-winding)). Where the supply
    gives its `ohms` and not its `henries`, 1 µH, the least of the lumped
    inductance of a lead of 3 to 10 feet and an adapter's filter, 1 to
    10 µH, that Linear Technology's Application Note 88 draws (Goran Perica,
    March 2001, Figure 1, p. 1), and the input inductance its measurements
    take; 0 is a source with no lead. A supply that gives no `ohms` has no
    lead unless it gives its `henries`: AN88's lumped resistance, of the
    capacitor, the lead, and its filter, is what damps the ringing, and a
    typical lead with none would ring with the board's capacitors without
    end, which no lead does, so such a supply charges a capacitor across it
    at once, as before D211. The lead is carried in a state where a
    capacitor shares its way, so that the capacitors across a supply charge
    through it as an LC at its power-up and ring at a load's step, as AN88
    measures them (a 10 µF ceramic capacitor and 1 µH ring a 24 V step to
    57.2 V, p. 2); where no capacitor shares its way, its current is at rest
    at once, as the parts' own capacitance, which the run does not model,
    holds a rail through a lead's nanoseconds. A capacitor that a source
    holds whatever the lead does, as one on a regulator's output, is held,
    though its current passes the lead. Its current through the lead is no
    part of what lasts: it passes with the capacitors' charge. Where it is
    carried, the report's `figures` says its typical `henries` as assumed,
    and, for one that gives its `henries` and no `ohms`, its `ohms` as none
    of its own or of its lead, which gives its peaks and its ringing at
    their most, without end.
  - **Its peak** (D211). Its current is taken at the run's moments, and
    between them where its lead turns it: where the voltage across the
    lead's inductance is 0, sought as a crossing is. A supply of several
    pins above 0 V has a lead in each pin's row, and its current is theirs
    together: its turns are where the sum of each lead's voltage over its
    henries is 0, and its peak and its width are of the sum. Where its most is such
    a pulse, the report says so beside it, with its width above half of it:
    "Its most is a pulse as the board's capacitors charge through its lead:
    9.62 A at 0.000004 s, above half of it for 6.2 µs." Its `amps` is held to
    what lasts, as before; `pulse` is the most current it gives in a pulse,
    with `pulseSeconds` the width that is given for, its own figures, as a
    USB port's or an adapter's limit of current: a peak above `pulse` is
    `over rating`, and a current above its `amps` for longer than
    `pulseSeconds` is said beside it ([a pulse](#a-pulse)). A supply that
    gives none is held to no peak, and `figures` says so.
- `regulator`: `VOUT` is held at `volts` above `GND` while `VIN` less what
  it drops at its current is at least `volts` above `GND`. What it drops is
  a line of its current (D196): `dropoutLeast` at no current, rising to
  `dropout` at `amps`, so a voltage of `dropoutLeast` and a resistance of
  `dropout` less `dropoutLeast` over `amps` in a row from `VIN` to `VOUT`.
  Below that it is in dropout, that voltage and that resistance from `VIN`
  to `VOUT`; with `VIN` not above `GND`, or a current that would run back
  from `VOUT` to `VIN`, it gives nothing. A regulator whose pass transistor
  drops in proportion to its current, as a CMOS LDO's (the TPS709's data
  sheet says its drop "approximately scales with the output current", SBVS186H
  §7.3.2), has `dropoutLeast` 0, unless given; one that drops near one
  voltage at every current, as the AMS1117's 1.1 V, gives that voltage as
  both; one between, as the LM7805's some 1.4 V at no current and 2 V at 1 A
  (SNOSBT0L, p. 6 and Fig. 11), gives the two. What it gives at `VOUT` comes in at `VIN`, and while it gives,
  its own current, `quiescent`, flows from `VIN` to `GND`. It turns into
  heat its current times its input less its output, and its own current
  times its input.
  - `dropout` is what it drops from its input to its output at the current
    `amps`, while its input is too low to hold its output. A typical LDO's,
    unless given: 0.25 V at 600 mA in proportion to its current, taken from
    D (its Electrical Characteristics: 0.25 V at 600 mA, 0.125 V at 300 mA,
    and 5 mV at 10 mA, typical), 0.42 Ω, said as assumed. A data sheet gives
    a dropout at a current, mostly the most: give the one as `dropout` and
    the other as `amps`. So from one lithium cell of 3.5 V, with 20 mA of
    load, a typical LDO of 3.3 V drops 8 mV and holds its output.
  - `amps` is the most current it gives, its own rating, and the current its
    `dropout` is at; a regulator that gives none is held to no current, and
    its dropout is at the typical 600 mA.
  - `quiescent` is its own current: a typical LDO's 0.055 mA unless given,
    taken from D (p. 8), said as assumed.
  - `junction` is the most temperature of its inside, in degrees Celsius,
    above 25, and `watts` the heat it takes with 25 °C around it: its own
    rating of heat. A regulator that gives neither is held to no heat (D196).
    One that gives `junction` takes the heat its package takes by its
    footprint, below, said as assumed, since a data sheet gives it for no
    one board; one that gives `watts` without `junction` turns them into the
    heat it takes in other air by the 125 °C regulators are made to run at,
    said as assumed. In other air it takes what lets its inside rise from the
    air to `junction`: its watts at 25 °C times `junction` less the air, over
    `junction` less 25; none in air as warm as its inside may be.
  - With `enable`, it gives nothing while its enable is below
    `enableVolts` ([a regulator's enable](#a-regulators-enable)).
  - `inputVolts` is the most voltage of its input over its `GND`, its
    absolute maximum from its data sheet: its own rating, and none unless
    given (D196).
- `resistor`: its ohms: the model's `ohms`, a number or an expression over
  the file's parameters, or else the part's `value`, below. So a sensor
  that is a resistor, a light-dependent resistor or a thermistor, is
  `"model": { "is": "resistor", "ohms": "ldr" }` with `"parameters":
  { "ldr": 5000 }`, and a run with `"set": { "ldr": 200000 }` runs it at
  another value; the part's `value` stays the text the lists of parts
  print. `ohms` is not less than 0, and 0 is taken as 0.001 Ω, as for a
  value. `watts` is the heat it takes: by the size of its footprint, below,
  unless given.
- `led`: its [curve](#a-lights-curve), from its forward voltage at 20 mA:
  the model's `volts`, at 20 mA as data sheets give it, or that of the
  colour its `value` names, below, which is typical of its colour and said
  as assumed. `amps` is its most current, its own rating: a light that gives
  none is held to no current (D196). It is lit while it carries 1 mA or
  more ([a light that is lit](#a-light-that-is-lit)).
- `diode`: its curve, as a light's is, from its forward voltage `volts` at
  its rated current `amps` ([a diode](#a-diode)); it carries nothing back.
- `button`: closed, a resistance of 0.1 Ω, the most contact resistance
  that the data sheets of small tactile switches give (the B3F series:
  100 mΩ), which was not read in D173's check; open, nothing. It is closed
  while it is pressed, or, `"normally": "closed"`, while it is not.
- `atmega328p`, `attiny85`, `atmega2560`, while it has power: its own
  current between `VCC` and `GND`; a pin that drives, as its output
  resistance from `VCC` (high) or to `GND` (low); a pin with its pull-up
  on, as the pull-up from `VCC`; a pin that reads, as nothing. The figures
  are in the tables below.
- `rp2040`, while it has power, the same with its `IOVDD` for `VCC` and a
  pin with its pull-down on as the pull-down to `GND`, and its own current
  in two: its core's from `DVDD` to `GND`, and its pins' own from `IOVDD`
  to `GND` (D208). Its core regulator is a `regulator` of the run
  ([its supplies](#its-supplies)).
- `flash`, while it has power: its own current between `VCC` and `GND`, as
  a part on the I2C bus's; its lines are inputs, since the flash's bus is
  not moved bit by bit.
- `clock`, `reset`, `logic`, `i2c`, while it has power: its own current
  between `VCC` and `GND`, the model's `amps`, the current its data sheet
  says it draws from its supply, or 1 mA where the model gives none, as a
  resistance that draws that at the voltage of the supply that holds its
  `VCC`; 1 mA is a round figure for a small part, read from no data sheet,
  which errs toward a battery that lasts less, and a part that draws a
  tenth of it, as a temperature sensor on the I2C bus may, is given so
  (D175). `amps` is larger than 0. An output that drives is 25 Ω from
  `VCC` or to `GND`, the microcontrollers' figure at 5 V; an input is
  nothing. The lines of a part on the I2C bus are inputs, since the bus is
  not moved bit by bit ([the buses](#the-buses)). These parts have no
  ratings. A part of registers that runs on its battery draws its battery's
  `amps` from its battery's pin to `GND` in the same way, at the voltage of
  the supply that holds that pin, and nothing from its `VCC`; a pin of its
  `outputs` that pulls low is 25 Ω to `GND` (D213).
- `capacitor`: at rest, its leakage alone; within a state, its charge
  ([a capacitor](#a-capacitor)).
- `inductor`: at rest, its resistance (its two nets at one voltage where
  its model gives none); within a state, its current
  ([a winding](#a-winding), D206).
- A part with no model is no part of the solve.

**The microcontrollers**, by A and T, each figure with its place. Where T
was not read for a figure, the ATtiny85 takes the ATmega328P's, and the
table says so.

| Figure | ATmega328P | ATtiny85 | Where |
| --- | --- | --- | --- |
| Its own current while it runs, typical | 5.2 mA at 8 MHz and 5 V, and 9.6 mA at 16 MHz and 5 V | 5 mA at 8 MHz and 5 V | A Table 29-8, p. 312, the supply current while active, at 8 MHz; A Fig. 31-333, the supply current while active against the clock, at 16 MHz; T Table 21-1 |
| The same as the solve takes it | in proportion to the clock up to 8 MHz, 0.13 mA a megahertz and a volt; from there on the line to 9.6 mA at 16 MHz and beyond, 0.55 mA a megahertz at 5 V; in proportion to the supply voltage | in proportion to the clock and to the supply voltage, 0.125 mA a megahertz and a volt | from the figures above: one line through 8 MHz gave 10.4 mA at 16 MHz, 8% above A's curve |
| Output resistance of a pin that drives, high or low, typical at 25 °C | 35 Ω at 3 V and 25 Ω at 5 V | the same | A Figs 31-352 and 31-354: at 3 V and 10 mA a pin drops 0.32 V sinking and 0.37 V sourcing, 32 and 37 Ω; A Figs 31-353 and 31-355: at 5 V and 20 mA, 0.47 and 0.52 V, 23.5 and 26 Ω; the run takes their means. T Figs 22-19 and 22-21: at 3 V, 0.29 and 0.35 V, 32 Ω; and at 5 V and 20 mA 0.43 and 0.49 V, 23 Ω: within 3 Ω of the ATmega328P's, which the run takes for both. 40 Ω at 3 V is A's figure at 85 °C |
| Pull-up | 35 kΩ | 35 kΩ | A Table 30-1: from 20 to 50 kΩ, and about 35 to 37 kΩ on its curve; T's was not read |
| Current of a pin, absolute maximum | 40 mA | 40 mA | A §29.1, DC current per I/O pin; T, the same absolute maxima |
| Current of `VCC` and of `GND`, absolute maximum | 200 mA | 200 mA | A §29.1; T |
| Voltage of a pin, absolute maximum | from −0.5 V to its supply and 0.5 V | the same | A §29.1, voltage on any pin but RESET; T |
| Supply voltage, absolute maximum | 6 V | 6 V | A §29.1; T |
| The most supply its data sheet runs it at | 5.5 V | 5.5 V | A §29.3, Fig. 29-1, its speed grades; T, its speed grades. Above it and within the absolute maximum is a note beside the chip, and no finding |
| Recommended current of a pin | 20 mA at 5 V and 10 mA at 3 V | 10 mA at 5 V and 5 mA at 3 V | A Table 30-1, notes 3 and 4: the currents at which VOL and VOH are given, with sums over a group of pins of 100 mA sinking and 150 mA sourcing; T: the currents at which its output voltages are given, with sums of IOL and of IOH of 60 mA. The run does not hold the sums |
| What an input reads low at most, and high at least | 0.3 and 0.6 of its supply from 2.4 to 5.5 V, and 0.2 and 0.7 below 2.4 V | the same | A, DC Characteristics: VIL and VIH; T's were not read |
| The least supply for its clock | 1.8 V up to 4 MHz, then in proportion to 2.7 V at 10 MHz and to 4.5 V at 20 MHz | 2.7 V up to 10 MHz, then in proportion to 4.5 V at 20 MHz | A §29.3, Fig. 29-1, the chip's safe operating area; T, its speed grades: the grade without the V from 2.7 V, and the ATtiny85V from 1.8 V at 4 MHz, which the run does not tell apart. No grade of either runs above 20 MHz |

- A figure given at 3 V and at 5 V is in proportion between them at
  another supply, and the nearer of the two beyond them. The figures that
  depend on the supply are taken at the voltage of the supply or the
  regulator that holds the chip's `VCC`, also through resistors: at 5 V
  where none does. The chip's own current is drawn at its voltage in
  each state. So a pin that drives at 3.3 V is 33.5 Ω, at 3 V and below
  35 Ω, at 4 V 30 Ω, and at 5 V and above 25 Ω; an ATtiny85 at 8 MHz
  draws 3 mA at 3 V, 3.3 mA at 3.3 V, and 5 mA at 5 V; and an ATmega328P
  at 16 MHz 9.6 mA at 5 V.
- A typical figure is what the chip draws or drops at 25 °C. A real chip
  differs by its making and its warmth, and the run takes the figure.
  Its own current is drawn all the time while it runs: the emulator does
  not tell a chip that sleeps from one that runs.
- A pin's current is the current through its resistance. The current of
  `VCC` is the chip's own and what its pins give from `VCC`; the current
  of `GND` is the chip's own and what its pins take to `GND`.

**The ATmega2560**, by M, each figure with its place
([D183](../decisions.md#d183--a-board-may-run-an-atmega2560-its-256-kb-with-the-22-bit-program-counter-eleven-ports-six-timers-four-serial-ports-and-sixteen-channels-by-its-data-sheet-new-2026-11-30)).
A figure read from a curve of M is read from its picture to the width of
its line, some 1% of the curve's range.

| Figure | ATmega2560 | Where |
| --- | --- | --- |
| Its own current while it runs, typical | 10 mA at 8 MHz and 5 V, and 20.3 mA at 16 MHz and 5 V | M §31.1, p. 356: the supply current while active, at 8 MHz and 5 V 10 mA typical and 14 mA at most; M Fig. 32-2, p. 374, the supply current while active against the clock: 20.3 mA on the curve of 5 V at 16 MHz |
| The same as the solve takes it | in proportion to the clock up to 8 MHz, 0.25 mA a megahertz and a volt; from there on the line to 20.3 mA at 16 MHz, 1.29 mA a megahertz at 5 V; in proportion to the supply voltage | from the figures above, within 7% of M's other points: 3 mA at 4 MHz and 3 V, where §31.1 gives 3.2 mA; 0.5 mA at 1 MHz and 2 V, as §31.1 gives; 6.6 mA at 8 MHz and 3.3 V and 18.3 mA at 16 MHz and 4.5 V, where Fig. 32-2 has 7.0 and 17.8 mA. M takes its curves with every module of the chip turned off by its power reduction registers (§32), and its table with those of PRR1 off (§31.1, note 5): with all of them on it draws some 2.9 mA more at 8 MHz and 5 V (Table 32-1, p. 378), which the run does not add, as it adds none to the ATmega328P's |
| Output resistance of a pin that drives, high or low, typical at 25 °C | 35 Ω at 3 V and 25 Ω at 5 V, the other chips' | M Figs 32-22 and 32-24, pp. 385–386: at 3 V and 10 mA a pin drops 0.33 V sinking and 0.41 V sourcing, 33 and 41 Ω; Figs 32-23 and 32-25, pp. 386–387: at 5 V and 20 mA 0.465 and 0.53 V, 23 and 26.5 Ω. Their means, 37 and 25 Ω, are within 2 Ω of the ATmega328P's, which the run takes for every chip, as it does for the ATtiny85 |
| Pull-up | 36 kΩ | M §31.1: from 20 to 50 kΩ; Figs 32-17 and 32-18, p. 383: with the pin at 0 V, 74.5 µA at 2.7 V and 137 µA at 5 V on the middle of the three curves, 36.2 and 36.5 kΩ |
| Current of a pin, absolute maximum | 40 mA | M §31, Absolute Maximum Ratings, p. 355 |
| Current of `VCC` and of `GND`, absolute maximum | 800 mA | M §31: 200 mA for each VCC and GND pin. The chip has four VCC pins, and the run knows its `VCC` and its `GND` as one pin each on their pads: it holds each to four times 200 mA, since it does not know how the current divides over the pins, which errs toward no finding; the groups below say where it goes |
| Voltage of a pin, absolute maximum | from −0.5 V to its supply and 0.5 V | M §31, voltage on any pin but RESET |
| Supply voltage, absolute maximum | 6 V | M §31, the most operating voltage |
| The most supply its data sheet runs it at | 5.5 V | M §31.2, Fig. 31-4, p. 358. Above it and within the absolute maximum is a note beside the chip, and no finding |
| Recommended current of a pin | 20 mA at 5 V and 10 mA at 3 V | M §31.1: the currents at which VOL and VOH are given |
| The sums of a group of pins | 200 mA sinking and 200 mA sourcing for each of three groups: `PJ0` to `PJ7`, `PA0` to `PA7`, and `PG2`; `PC0` to `PC7`, `PG0`, `PG1`, `PD0` to `PD7`, and `PL0` to `PL7`; `PG3`, `PG4`, `PB0` to `PB7`, and `PH0` to `PH7`. 100 mA each for two: `PE0` to `PE7` and `PG5`; `PF0` to `PF7` and `PK0` to `PK7` | M §31.1, notes 3 and 4, p. 356: above them the levels of the pins are not promised. A group above its sum is a note beside the chip from the time it was first so, as a pin above its recommended current is, and no finding |
| What an input reads low at most, and high at least | 0.3 and 0.6 of its supply from 2.4 to 5.5 V, and 0.2 and 0.7 below 2.4 V | M §31.1: VIL and VIH |
| The least supply for its clock | 4.5 V at any clock up to 16 MHz, and none above 16 MHz | M §31.2, Fig. 31-4, p. 358: the ATmega2560 from 4.5 to 5.5 V up to 16 MHz. The ATmega2560V runs up to 2 MHz from 1.8 V and up to 8 MHz from 2.7 V (Figs 31-1 and 31-2, p. 357); the run does not tell it apart, as it does not tell the ATtiny85V apart |

- So an ATmega2560 at 16 MHz draws 20.3 mA at 5 V and 18.3 mA at 4.5 V,
  its pins drive as the other chips' do, and on 3.3 V it is `low supply`
  at any clock.
- A sum of a group is of the currents its pins give from `VCC` while they
  drive high or hold their pull-ups, and of those they take to `GND`
  while they drive low, each held to the group's figure.

**The RP2040**, by R, each figure with its place (D208). A figure read from
a curve of R is read from its picture to the width of its line.

| Figure | RP2040 | Where |
| --- | --- | --- |
| Its own current while it runs, typical | of its core, at `DVDD` of 1.1 V: 4.7 mA at 12 MHz, 13.7 mA at 50 MHz, 23.6 mA at 100 MHz, and 33.3 mA at 150 MHz; of its pins, at `IOVDD`: 1.2 mA | R Fig. 173, p. 600: the current of `DVDD` against the system clock of a typical device running FFT calculations on both cores, its curve "Room Temp: 1.1V", read to some 0.2 mA; R Table 658, p. 600: 1.2 mA, the typical average current of `IOVDD` in its boot ROM's USB mode, the one figure of it R gives |
| The same as the solve takes it | its core's on the straight pieces of those points at the system clock the firmware runs it at, in proportion to the clock below 12 MHz and on the line of the last piece above 150 MHz, 43 mA at 200 MHz, drawn from `DVDD` in proportion to its voltage; its pins' 1.2 mA from `IOVDD`, in proportion to its voltage from 3.3 V | from the figures above. The chip tells the run its system clock as the firmware sets it, and the state is worked out again at each change. Both cores of R's figure are busy; one core runs here, which the run does not take less for, erring toward a battery that lasts less |
| Output resistance of a pin that drives, high or low, typical | 37 Ω at an `IOVDD` of 3.3 V, at its drive of 4 mA | R Fig. 172, p. 594: at the setting of 4 mA, 10 mA sourced drops the pin 0.42 V below `IOVDD` (42 Ω), and 10 mA sunk lifts it 0.31 V (31 Ω); the run takes their mean, as it does for the other chips. R gives the curves at 3.3 V alone, and the run takes the figure at any supply. A pin the firmware gives another drive (2, 8, or 12 mA) is run with the 4 mA figure: 2 mA's is some 70 Ω sourcing and 46 Ω sinking, 8 mA's 28 and 19 Ω |
| Pull-up and pull-down | 65 kΩ each | R Table 646: RPU and RPD from 50 to 80 kΩ, of which the run takes the middle, since R gives no typical figure |
| Current of a pin, absolute maximum | none given | R §5.5.3.5: the drive settings "are not hard limits"; no current of a pin is held |
| The sums of its pins | 50 mA sourced together and 50 mA sunk together, by `GPIO0` to `GPIO29` | R Table 646: IIOVDD_MAX, "the sum of all current being sourced by GPIO and QSPI pins", and IIOVSS_MAX, of what they sink. R lists them among the pins' characteristics and not their absolute maximum ratings (Table 643), so the run holds them as the ATmega2560's groups: a note beside the chip from the time a sum was first above, and no finding. The QSPI pins' own current is not run |
| Current of `IOVDD` and of `GND`, absolute maximum | none given | R Table 643 gives none |
| Voltage of a pin, absolute maximum | from −0.5 V to its `IOVDD` and 0.5 V | R Table 643: VPIN |
| Supply voltage, absolute maximum | 3.63 V of `IOVDD` | R Table 643 |
| The most supply its data sheet runs it at | 3.63 V | R Table 655, the most of `IOVDD`, which is also its absolute maximum: above it is `over rating` |
| Recommended current of a pin | 4 mA | R Table 646: the IOH and IOL at which VOH (2.62 V) and VOL (0.5 V) are given at an `IOVDD` of 3.3 V, at the drive of 4 mA every pad has at its reset |
| What an input reads low at most, and high at least | 0.8 V and 2.0 V at an `IOVDD` of 3.3 V; 0.7 V and 1.7 V at 2.5 V; 0.35 and 0.65 of `IOVDD` at 1.8 V | R Table 646: VIL and VIH. The run takes them as shares of `IOVDD` (0.242 and 0.606 from 2.9 V up, 0.28 and 0.68 from 2.15 V, 0.35 and 0.65 below), the nearest supply's |
| The least supply for its clock | `IOVDD` 1.62 V, with a crystal from 1 to 15 MHz; none beyond | R Table 655 for `IOVDD`; R §2.15.2.2, p. 177, for the crystal's range |
| Its core regulator | 1.1 V at `VREG_VOUT`, up to 100 mA, from `VREG_VIN` of 1.63 to 3.63 V; a drop of 0.53 V at any current; none of its own current | R Table 193, p. 157: the input's range, the output within 3% of what is selected, IMAX 100 mA, and a current limit of 150 to 450 mA. R gives no dropout and no quiescent current: the run takes the most drop its least input allows, 1.63 V less 1.1 V, and no current of its own |

- So an RP2040 at 200 MHz draws 43 mA from `DVDD`, through its regulator
  from `VREG_VIN`, and 1.2 mA from `IOVDD`: some 47 mA from one rail of
  3.3 V with its pins at rest, where R's FFT on both cores at 150 MHz is
  33.3 mA of `DVDD`.
- A sum of its pins is of the currents they give from `IOVDD` while they
  drive high or hold their pull-ups, and of those they take to `GND` while
  they drive low or hold their pull-downs.

**Ohms and colours.**

- A resistor's `value` is its ohms: a number, with `R`, `k`, `K`, `M`, or
  `m` after it or in place of its point, and `Ω`, `ohm`, or `ohms` after
  all: `330`, `4k7`, `4.7k`, `10K`, `1M`, `330R`, `0R`, `2R2`, `4.7 kΩ`.
  `k` and `K` are a thousand, `M` a million, `m` a thousandth, and `R`
  one. A value that is no such text is an error of the file at the part's
  `value`, with the part's line, in a run of a board with a supply, and
  the error says that a resistor whose value is a name, as a sensor's,
  gives its `ohms` in its model; the board checks, pictures, and exports
  as before. A resistor of 0 ohms is taken as 0.001 Ω. A model's `ohms`
  takes the place of the value, which is then not read.
- A resistor without a `value` and without `ohms` has no ohms that are
  known. A run of its board works out no current, and `currents` says
  which resistors have none. That is no finding.
- A light's colour is the first of these words in its `value`, in any
  case. A light whose `value` names none of them and that has no `volts`
  is taken as red, the visible colour with the least forward voltage, so
  that its current is not taken too low, and the report says it beside
  the light.

| Colour words | Forward voltage at 20 mA | Where |
| --- | --- | --- |
| `red`, `orange`, `amber` | 2.0 V | K1: 1.95 V typical for its red, within 0.05 V; orange and amber not read |
| `yellow` | 2.1 V | not read |
| `green` | 2.2 V | not read |
| `blue`, `white` | 3.3 V | K2, its table 3.3: 3.30 V typical for its blue; V gives 3.42 V for its own. White is a blue chip under its phosphor, and takes blue's figure; no white light was read |
| `ultraviolet`, `uv` | 3.4 V | not read |
| `infrared`, `ir` | 1.2 V | not read |

- The materials: aluminium gallium indium phosphide from red to yellow,
  gallium phosphide for the yellowish green that is the common green of a
  small light, indium gallium nitride for blue, white, and ultraviolet,
  and gallium arsenide for infrared. A figure not read is typical of small
  lights of its material as BaseHalf's authors knew them; the run takes it
  where the part's `volts` does not say other. A green of indium gallium
  nitride is given by its own forward voltage at 20 mA, as `"volts": 3.2`.

### A light's curve

A light does not begin to conduct at a voltage: its current rises by a
factor of ten for each tenth or two of a volt, from well below its forward
voltage, and the light of indium gallium nitride more slowly than the
others, so that a white light carries some 5 mA at 2.8 V, 0.5 V below its
forward voltage (K2). A light's curve is that law with a series
resistance, laid out as straight pieces (D170, in place of the knee of
D168):

- **The law.** At a current *i*, a light is at *v*(*i*) = *v*F +
  *s* × log10(*i* / 20 mA) + *r* × (*i* − 20 mA): *v*F is its forward
  voltage at 20 mA (the model's `volts`, or its colour's, above), *s* the
  rise of its voltage for each tenfold of its current, which is the
  diode's own (its ideality factor times 59 mV at 25 °C), and *r* the
  resistance of its chip and its contacts in series. At 20 mA it is at its
  forward voltage, as before.
- **The pieces.** The points of the curve are the law's voltages at 1,
  1.5, 2, 3, 4, 5, and 7 of each decade of current from 1 µA to 1 A, 43
  in all, and before them the point at no current where the line from
  1 µA to 1.5 µA, drawn on down, reaches it: below that voltage, a few
  hundredths of a volt below its voltage at 1 µA, a light conducts nothing
  (a white light below 1.94 V, a red one below 1.39 V). Between two
  points it is the straight line between them, and above 1 A the line of
  its last piece goes on; no piece is steeper than the one before it. At
  its points the curve is the law; between them the current it gives is at
  most 2.1% from the law's at the same voltage, and in a circuit where a
  resistance also limits the current, less.
- **The family** is that of the light's material, which its forward
  voltage at 20 mA tells:

| Forward voltage at 20 mA | The family: its material, and its colours | *s*, a decade | *r* |
| --- | --- | --- | --- |
| below 1.6 V | gallium arsenide: infrared | 0.1 V | 1.5 Ω |
| 1.6 V to below 2.6 V | the phosphides, aluminium gallium indium phosphide and gallium phosphide: red, orange, amber, yellow, and the yellowish green of the table | 0.1 V | 7 Ω |
| 2.6 V and above | indium gallium nitride: blue, white, ultraviolet, and a true green given by its `volts` | 0.18 V | 26 Ω |

- **Where the figures are from.** The nitrides' are fitted to the three
  typical points of K2's blue light, 2.57, 2.80, and 3.30 V at 1, 5, and
  20 mA (its table 3.3): the two lower points give *s* = 0.1795 V a decade
  and *r* = 26.1 Ω, and at 0.18 V and 26 Ω the law is within 2 mV of all
  three. The phosphides' agree with K1's red light within 0.05 V: it is at
  1.71, 1.82, and 1.95 V at 1, 5, and 20 mA, where the law of a red light
  of 2.0 V is at 1.74, 1.83, and 2.0 V. The arsenides' were not read. By
  the law, a phosphide light is 0.17 V below its forward voltage at 5 mA
  and 0.26 V at 1 mA, and a nitride light 0.50 V and 0.73 V; *s* is an
  ideality factor of about 1.7 for the phosphides and arsenides and of
  about 3.0 for the nitrides, and with the law's own slope *r* makes the
  9 Ω and 30 Ω of their steepness near 20 mA. Lights of one colour differ
  from maker to maker by a tenth of a volt or two at 20 mA, which `volts`
  gives; the shape is the family's, and the report's currents are
  typical, as the chips' are.

The voltages of the curves at three currents, from which a resistor is
worked out by hand:

| Colour | At 1 mA | At 5 mA | At 20 mA |
| --- | --- | --- | --- |
| `red`, `orange`, `amber` | 1.74 V | 1.83 V | 2.0 V |
| `yellow` | 1.84 V | 1.93 V | 2.1 V |
| `green` | 1.94 V | 2.03 V | 2.2 V |
| `blue`, `white` | 2.57 V | 2.80 V | 3.3 V |
| `ultraviolet`, `uv` | 2.67 V | 2.90 V | 3.4 V |
| `infrared`, `ir` | 1.04 V | 1.12 V | 1.2 V |

- A light given by its `volts` is at that voltage at 20 mA, and its
  family's distance below it at 5 and at 1 mA: 0.17 V and 0.26 V for a
  phosphide, 0.50 V and 0.73 V for a nitride, 0.08 V and 0.16 V for an
  arsenide.
- A resistor for a current *i* from a pin at a supply *v* is
  (*v* − *v*(*i*)) / *i*, less the pin's output resistance: a white light
  at 5 mA from a pin at 3.3 V takes (3.3 − 2.80) / 0.005 − 33.5 = 66.5 Ω,
  and a red one at 20 mA from a pin at 5 V (5 − 2.0) / 0.02 − 25 = 125 Ω.

### A light that is lit

Where the currents of a state are worked out, a light is lit while it
carries **1 mA** or more, whatever its levels say; in a state that is not
worked out, and in a run whose currents are not worked out at all, its
levels decide ([the circuit](#the-circuit)). `lights` in the report, the
runner's lights, and the lights the board view draws follow this. Within a
state whose capacitors or windings move a light's current, it is lit by its
current at each moment, and the moment its current crosses 1 mA either way
is a moment of the run's own (D211): a light fed by a capacitor whose way to
the supply a key opens fades and goes dark when its current falls below
1 mA, where before D211 it was dark from the key's release, its state's rest.

- **Why 1 mA.** Data sheets give a small light's brightness at 20 mA, and
  at currents of this size its brightness is about in proportion to its
  current: at 1 mA a common indicator light gives a twentieth of its
  brightness, some millicandelas, which is plainly seen in a lit room,
  while below it a light glows faintly and may not be seen in daylight.
  Lights made for low currents are given at 2 mA, where they are bright,
  so 1 mA does not leave them dark.
- A light that its levels light and that carries less than 1 mA is the
  finding `dim` ([what is too little](#what-is-too-little)).

**The heat a part takes.**

| Size of a resistor's footprint | Watts |
| --- | --- |
| `01005` | 0.031 |
| `0201` | 0.05 |
| `0402` | 0.063 |
| `0603` | 0.1 |
| `0805` | 0.125 |
| `1206` | 0.25 |
| `1210` | 0.5 |
| `2010` | 0.75 |
| `2512` | 1 |
| `axial`, through the board | 0.25 |

- The sizes on the board's side are rated as the general-purpose
  thick-film chip resistors are, at 70 °C: 0402, 0603, 0805, 1206, and
  2512 as Y gives them (1/16, 1/10, 1/8, 1/4, and 1 W); 01005, 0201, 1210,
  and 2010 were not read. Through the board, as the common resistor of
  6 mm, not read. A resistor is held to its rating at 70 °C whatever the
  air of the run. The
  size is the first piece of the footprint's name, between `_`, `-`, `.`,
  or `/`, that is one of the sizes, with letters before it or without
  (`0603`, `res0603`, `R_0603_1608Metric.kicad_mod`), or that begins with
  `axial`. A footprint whose name holds no size, and one of pads, hold the
  resistor to no heat, and the report says so beside the part: `watts`
  gives its rating.

| Package of a regulator | Its resistance from its inside to the air | Watts with 25 °C around it and 125 °C inside | Where |
| --- | --- | --- | --- |
| `sot23` with 3 pads | 330 °C/W | 0.303 | not read |
| `sot23` with 5 or 6 pads, `sot25` | 184 °C/W | 0.543 | D: the SOT25's, with no power given |
| `sot89` | 160 °C/W | 0.625 | not read |
| `sot223` | 100 °C/W | 1 | not read |
| `to92` | 200 °C/W | 0.5 | not read |
| `to252`, `dpak` | 80 °C/W | 1.25 | not read |
| `to263`, `d2pak` | 50 °C/W | 2 | not read |
| `to220` | 62.5 °C/W | 1.6 | not read |

- What a package takes is the heat that lets the inside of a regulator
  rise from the air around the board to its `junction`, 125 °C unless
  given, through the package's resistance to the air, on a board with
  little copper beyond the pads, in still air: (`junction` less the air)
  over the resistance, and none in air as warm as its inside may be. So a
  sot23_5 takes 0.543 W with 25 °C around it, 0.353 W with 60 °C, and
  0.679 W with 25 °C for a part whose `junction` is 150, as the AP2112's.
  The packages that no data sheet was read for keep the round figures
  written before D173; where one was checked, the round figure (250 °C/W
  for the SOT25) was the higher, and each is held against a data sheet
  of a part in that package before a release relies on it. More copper, a
  heat sink, or the part's own data sheet is given as `watts`, the heat at
  25 °C. The package is the footprint's family, as the name begins
  (`sot23_5` is a `sot23` of five pads); a package that is not here holds
  the regulator to no heat, and the report says so beside the part.

### A resistor's heat over time

A chip resistor's rating is the heat it takes for good, at 70 °C around it
(V2 p. 1: its film at 155 °C at most); its film, its body, and the board
under it hold heat, so it takes more for a time. Its data sheet says how
much by its curve of a single pulse: the most power of a single
rectangular pulse of each time, P(t), that keeps it within what its rating
keeps it at (V2 p. 5, "Single Pulse": fewer than 1000 pulses, the mean
power near nothing; a limit of the drift of its resistance, that of 8000 h
at its rating). So its film's rise after a time t over its rise for good is
its rating over P(t), and the run follows its film by it (D242), as a
regulator's junction by its package's curve.

- **Its size's curve.** The sizes the curve gives, from V2 p. 5, in watts,
  with the rating the table above gives each (V2 p. 1, its standard mode):

| Size | Rating | 1 µs | 10 µs | 100 µs | 1 ms | 10 ms | 100 ms | 1 s | 10 s | 100 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `0402` | 0.063 | 21 | 9 | 3.5 | 1.25 | 0.45 | 0.18 | 0.09 | 0.07 | 0.06 |
| `0603` | 0.1 | 45 | 20 | 8.8 | 2.6 | 0.9 | 0.34 | 0.17 | 0.11 | 0.1 |
| `0805` | 0.125 | 68 | 30 | 12 | 4 | 1.5 | 0.5 | 0.25 | 0.14 | 0.125 |
| `1206` | 0.25 | 120 | 58 | 22 | 7.5 | 2.79 | 0.9 | 0.4 | 0.28 | 0.25 |
| `2512` | 1 | 457 | 228 | 84.5 | 30 | 10 | 3.7 | 1.81 | 1.1 | 1 |

- Each is written as terms of a time and a share, as a package's curve
  ([a regulator's heat over time](#a-regulators-heat-over-time)), fitted
  to the rating over P(t) at each decade within 1.5 % of it. A resistor
  of another size, through the board, or of a footprint that names none is
  held in each state by its heat for good, as before. Each term is a share
  of the size's 85 °C over its rating, as a package's of its curve's part
  ([a regulator's heat over time](#a-regulators-heat-over-time)): a
  resistor whose own `watts` differs has the difference at the slowest
  term.
- **Its film** starts at the air of its rating and follows its heat as the
  state's law gives it (D256). In a state whose capacitors and windings
  move by their modes, the voltage across it is its rest and its answer to
  each member's drive, a sum of exponentials of the time since the state
  began; its heat is that sum's square over its resistance, a sum of
  exponentials too; and each term of its film goes to the heat's answer
  through the term's time, the closed form of a first-order lag, so where
  the run follows it changes nothing of where it stands. Where no member's
  drive moves the voltage across it, its heat holds through the state, and
  each term goes toward it by its exponential. Where a group of the state's
  members has no modes, as where a mode repeats, it follows the heat of
  each span between the run's moments held at its mean, the integral of
  its voltage's square over its resistance in the state's closed form.
  Its film past what its rating keeps it at is `over rating`, from the time
  it first passed it, and its hottest is where its law puts it, each
  sought within a span by the bound a regulator's junction is
  ([a regulator's heat over time](#a-regulators-heat-over-time)), halving
  the pieces where the film could be past it: "R7 turns 3.3 W into heat,
  above the 1 W of a resistor in a 2512, and passes what that lets it at
  0.127863 s: by its size's curve of a
  single pulse, a resistor takes more than its rating only for a time. It
  needs a resistor made for 3.3 W or more, more than the sizes of the
  table take." So a 0603 that turns 2 W into heat for 1 ms, within the
  curve's 2.6 W, is no finding; one that turns 0.532 W into heat for good
  passes at 0.04 s.
- **Only what the run reached is found**, as for a regulator: its film
  followed as the state moves its heat, and where it did not
  pass in the run but its mean heat over the run is above its rating, the
  report says so beside it: "It turned 0.532 W into heat on average over
  the run, above the 0.1 W of a resistor in a 0603, which it takes for
  good: in the run, 0.02 s, it was within what its size's curve of a
  single pulse lets it."

### A regulator's heat over time

A regulator turns its drop and its own current into heat, (Vin − Vout) × I
plus Vin × its `quiescent`, and its inside does not reach the temperature
of that heat at once: its die and its package hold heat, and the board
under it takes it away (D241). A data sheet says this by its transient
thermal impedance, Z(t), the rise of its junction per watt of a step of
heat after a time t, which climbs from a few degrees a watt at a
millisecond to its whole resistance to the air after minutes. The run
follows each regulator's junction by it, and holds it to its `junction`,
not the heat of one state against what its package takes for good.

- **Its package's curve.** None of the regulators' data sheets read gives
  a curve or a heat capacity (the AMS1117, TI's LM7805 and LM317, Torex's
  XC6206: [D241](../decisions.md#d241--a-regulators-junction-follows-its-heat-over-time-through-its-package-and-is-over-its-rating-when-it-passes-its-most-new-2026-12-13)).
  A part in the same package on a small board gives one, and the run
  takes its terms for every regulator in that package. Each curve is
  written as terms of a time and a share, whose shares sum to 1, fitted to
  the curve read at each decade from 1 ms to 100 or 1000 s, each reading
  within 0.02 of the resistance to the air of the curve's part, R_c, at the
  end:

| Package | Its curve | τ (s) and share of each term |
| --- | --- | --- |
| `sot223` | the FZT851's, on 52 × 52 mm of 2 oz copper, 1.7, 3.8, 8.2, 16.7, 24, 34, and 41 °C/W from 1 ms to 1000 s of its 42 (Z1 p. 3) | 0.001: 0.05, 0.003: 0.026, 0.1: 0.089, 0.3: 0.214, 10: 0.184, 20: 0.172, 300: 0.265 |
| `sot23`, and with 5 or 6 pads | the FMMT491's, on 15 × 15 mm of 1 oz copper, 8, 18, 63, 153, 192, and 236 °C/W from 1 ms to 100 s of its 250 (Z2 p. 3) | 0.001: 0.046, 0.1: 0.126, 0.3: 0.434, 10: 0.145, 20: 0.173, 300: 0.076 |
| `sot89` | the FCX491A's, on 15 × 15 mm of 1 oz copper, 3.5, 6.9, 14, 40, 71, 116, and 125 °C/W from 1 ms to 1000 s of its 125 (Z3 p. 3, Fig. 2) | 0.001: 0.042, 0.03: 0.031, 0.1: 0.008, 1: 0.336, 3: 0.06, 50: 0.523 |
| `to252`, `dpak` | the ZXMN6A25K's, on 25 × 25 mm of 1 oz copper, 0.9, 2.1, 3.6, 8.6, 18, 44, and 58 °C/W from 1 ms to 1000 s of its 59.1 (Z4 p. 3) | 0.001: 0.016, 0.003: 0.017, 0.3: 0.087, 1: 0.014, 20: 0.276, 50: 0.291, 300: 0.299 |
| `to220` | the BTA16's, as a share of its 60 °C/W to the air: 0.01 at 1.2 ms, 0.018, 0.037, 0.063, 0.183, and 0.87 to 100 s (Z5 p. 4, Fig. 5) | 0.001: 0.012, 0.01: 0.005, 0.1: 0.02, 1: 0.025, 50: 0.938 |

- **Each term is the curve's part's**, its share of R_c in °C/W: the die
  and the package heat the same on any board, and heat reaches the board
  last. The regulator's own resistance to the air, R, by the
  [table](#a-light-that-is-lit) or its `watts`, differs from R_c by its
  board, and the difference is the slowest term's:
  Z(t) = Σ R_c shareᵢ (1 − e^(−t/τᵢ)) + (R − R_c)(1 − e^(−t/τₛ)), τₛ the
  slowest. Where R is below R_c, the terms are taken from the slowest on,
  each to no less than none, until they sum to R. So a sot223 of the
  table's 100 °C/W given 10 W for 50 ms is at 25 + 10 × 6.11 = 86 °C, as
  the FZT851's own curve puts it, where heat has gone some 2 mm into the
  copper and the copper behind the board's 100 cannot matter yet; and a
  TO-220 whose `watts` of 15 give it 6.67 °C/W, on a heat sink, keeps the
  BTA16's 0.72, 0.3, 1.2, and 1.5 °C/W of 1 ms to 1 s and 2.95 of its 50 s
  term, 3.23 °C/W at 1 s. Where R is below even the faster terms, those
  are taken too: a TO-220 of 2 °C/W keeps 0.72, 0.3, and 0.98, and its
  junction is then cooler early than the BTA16's die is: the part's own
  figure for good is kept, and it is below what the package's die and
  case give, which a board does not make.
- **No field asks for it.** A regulator whose footprint is a package of
  the table follows its package's terms with nothing in its file to say
  so: its `figures` say it as assumed, and its `watts`, where given, is
  its R.

- A `to92` and a `to263` or `d2pak` have no curve read, and a regulator
  in one is held as before D241: in each state, its heat against what its
  package takes for good ([what is too much](#what-is-too-much)). So is one
  whose footprint is no package of the table and whose `watts` gives its
  heat.
- **Its junction** is the air of the run and the sum of its terms' rises.
  Each term follows the heat as a body follows its power: toward the heat
  times its resistance, by its time, exactly while the heat holds. Where
  nothing in the state the run is in moves the heat, the run follows it
  from each of its moments to the next with the heat held. Where the
  state's capacitors and windings move it, by their modes, its input,
  output, and ground are each their rest and their answer to each
  member's drive, and so is its current, each a sum of exponentials of
  the time since the state began; its heat is a sum of exponentials too,
  and each term goes to the heat's answer through the term's time, the
  closed form of a first-order lag (D256). Where a group of the state's
  members has no modes, the run follows it in pieces, each with its own
  heat, the integral of the power over the piece in the state's closed
  form, no longer than the larger of a sixteenth of the state's shortest
  time and the network's shortest term, or than a sixteenth of the time
  since the state began. So where the junction goes does not hang on where
  the run's moments fall: a regulator of 12 V to 5 V that charges 4.7 mF
  through 0.5 Ω, 70 W at first, falling by 2.35 ms, passes 125 °C within
  1.2 ms and is at 133 °C at its hottest, at 1.75 ms, in a run of 0.1 s
  whose only moment is its start and in one with a moment each
  millisecond, as a motor makes, as a fine stepping of its law puts it
  (132.80 °C); held at its mean over the run's 0.1 s, the start's 0.16 J
  would have warmed it a few degrees, and followed in pieces, each held at
  its mean, it was 135 °C. **Its hottest** is where its law puts it within
  a span between two moments, not only at the span's ends: a span is
  halved where a bound of its rise over it could be above the hottest it
  was, the bound being the end it rises or falls to where its slope keeps
  one sign throughout. Its slope is the sum of each term's distance from
  where its heat drives it over its time, and that distance goes toward
  its time times the heat's slope no faster than its own time takes it.
  It starts at the air; a regulator that gives nothing turns nothing into
  heat, and cools by the same law.
- **Over its rating** is its junction above its `junction`, from the time
  it passes it, found between two of the run's moments by halving the
  span: "U1's junction passes the 125 °C it takes at 63.205824 s: it turns
  2.39 W into heat, which in time puts it at 240 °C with 25 °C around it,
  through the 90 °C/W its "watts" give to the air. A lower input, less
  current, or a regulator that switches keeps it cool." A package that
  takes the heat is in the fix where one of the table does: the smallest
  that takes it for good in that air, as before (a d2pak takes 2 W, so a
  sot23_5 of 1.71 W has it). A regulator
  already `over rating` by its current says its junction beside it.
- **Only what the run reached is found.** A junction that did not pass
  its `junction` in the run is no finding at its end. Where its mean heat
  over the whole run, held for good, would put it past its `junction`, the
  report says so beside the regulator, as what that assumes: "It turned
  0.38 W into heat on average over the run, which held for good would put
  its junction at 130 °C with 60 °C around it, through the 184 °C/W of a
  sot23_5 to the air, past the 125 °C it takes: in the run, 0.1 s, it was
  at 83.8 °C at most." The mean over the run, not over its last second,
  whose heat hangs on where in a board's cycle the run ends: a sot223 of
  100 °C/W that turns 1.6 W into heat for 1 s in every 4 s comes to
  84.4 °C at most however long it runs and never passes 125 °C, and the
  1.6 W of the last second of a run of 9 s, held for good, would have
  found it, and the nothing of the last second of a run of 10 s not. A
  heat that a short run cannot find is found by a run as long as the
  board runs.
- **So a heat that is short is no finding.** An LM317 in a sot223 of
  100 °C/W that turns 2.29 W into heat for 30 ms while a motor starts,
  and 0.23 W after, is at 25 + 2.29 × 5.06 = 36.6 °C at the end of the
  start, and settles toward 48 °C by its slowest term: where before D241
  the start was `over rating` against its 1 W. One that turns 2.39 W into
  heat in a sot223 of 90 °C/W, the AMS1117's on its board (its data
  sheet, p. 2), would be at 240 °C in time, and passes 125 °C at 63.2 s,
  where its terms reach 100 / 2.393 = 41.8 °C/W. Run for 1 s, it is at
  65.4 °C at the end, which is no finding, and its mean heat held for good
  is said beside it.
- **The report** gives the regulator's `junction` in `currents`, the
  hottest it was in the run, and the curve it follows among its `figures`,
  said as assumed: `"network": "its inside follows its heat over time by
  the transient thermal impedance of a sot223, a single pulse on a small
  board, that of Diodes Incorporated's FZT851 (DS33174 Rev. 7-2, p. 3)"`.

### A diode

```json
{ "name": "D2", "footprint": "sod123", "at": [-12, 4], "value": "1N4001", "pins": { "K": 1, "A": 2 },
  "model": { "is": "diode", "volts": 0.93, "amps": 1, "reverseVolts": 50, "surge": 30, "surgeSeconds": 0.0083 } }
```

A diode conducts from its anode to its cathode with a forward drop, and
carries nothing back (D187). Where the currents are worked out it is a curve
of straight pieces as a light is, and the solve takes it as it takes a light
([the solve](#the-solve)): it carries nothing below the voltage of its first
point, and nothing backward.

- **The law.** At a current *i*, a diode is at *v*(*i*) = `volts` + 0.07 ×
  log10(*i* / `amps`) + 0.09 × (*i* / `amps` − 1): its forward voltage at its
  rated current, 0.07 V less for each tenfold less current, and the drop of
  its resistance, 0.09 V at its rated current. The points of the curve are
  the law's at 1, 1.5, 2, 3, 4, 5, and 7 of each decade from a millionth of
  `amps` to `amps`, and before them the point at no current, as a light's
  are; beyond `amps` the line of the last piece goes on.
- **Never below 0 V** (D211). A diode carries nothing at 0 V or below: the
  law, the 1N4001's shape, reaches 0 V some decades below the rated current
  of a diode of a low `volts`, as a Schottky's (the SS34's 0.5 V at 3 A is
  −0.01 V at 3 µA), so its points at 0 V or below are left out, and the
  point at no current is at 0 V where the line of its first piece would
  reach it below. Before D211 the SS34's curve began at −0.02 V, the diode
  conducted with nothing across it, and the solve of a board whose rail
  behind it floated with the switch before it open did not come to rest:
  `unsettled` at the diode and the regulator it fed.
- **Where it is from.** N's Fig. 2 (p. 3), the typical forward
  characteristics of the 1N4001 to 1N4007 at 25 °C, read from its picture to
  some 0.02 V: 0.70 V at 10 mA, 0.78 V at 0.1 A, and 0.93 V at 1 A, which the
  law gives within 0.01 V; above 1 A the picture bends less than the law, so
  a diode carried beyond its `amps` drops more in a run than on the desk. One
  shape serves every diode, a Schottky's too, whose `volts` is lower: give
  `volts` at `amps` from the part's own data sheet.
- `volts` at `amps` is a typical silicon rectifier's 0.93 V at 1 A unless
  given, taken from N (Fig. 2; its table gives 1.0 V at most at 1 A, p. 2),
  said as assumed. `amps` is its rated forward current, the most it carries,
  and `reverseVolts` the most voltage it takes backward: its own ratings,
  from its data sheet (the 1N4001's 1.0 A and 50 V, N p. 2), and none
  unless given (D196). A Schottky rectifier gives its own: Vishay's SS34 is
  0.5 V at most and 0.42 V typical at its 3 A, and takes 40 V backward
  (document 88751, p. 2 and Fig. 3, p. 3).
- `surge` is the most current it takes in one pulse, its non-repetitive
  peak forward surge current, and `surgeSeconds` the width of the pulse its
  data sheet gives it for: the 1N4001's 30 A for a single half sine of
  8.3 ms superimposed on its rated load (N p. 2). Its own pulse rating, and
  none unless given ([a pulse](#a-pulse), D206). With its width, what it
  takes in a pulse of up to that width is the heat of that half sine, its
  I²t, `surge`² × `surgeSeconds` / 2: 30² × 0.0083 / 2 = 3.735 A²s for the
  1N4001, the 3.7 A²s that Vishay's data sheet of it gives as its rating
  for fusing below 8.3 ms (N2 p. 1, maximum ratings). A pulse is held by
  the heat it puts into its junction over that width, against the hottest
  that half sine makes it, not by its peak
  ([a diode's surge by its heat](#a-pulse), D240).
- It is no light: it is never lit, and its current and its power, its
  forward voltage times its current, are in `currents` as a light's are.
- **Its uses.** In series with a supply it keeps a supply put in the wrong
  way round from the board: what it feeds has no power then, and it carries
  nothing. Across a motor, its cathode on the side that is driven high, it
  carries nothing at rest: its work is the moment after the motor's way
  opens, when the winding's current flows on through it, along its curve,
  and falls to nothing ([a winding's freewheel](#a-windings-freewheel),
  D195, D206). That current is the diode's (D211): each pulse of it is
  held to its `surge` by its heat over `surgeSeconds` (D240), and its mean
  over each second of the run to its `amps`, its average forward current. Without it, the winding's
  current goes on through what else conducts on its way, a MOSFET's
  avalanche that takes the winding's energy at each turn-off among them,
  or, with nothing, ends at once and is `over rating` at the winding.

### A capacitor

```json
{ "name": "C1", "footprint": "0603", "at": [6, -8], "value": "1uF", "model": "capacitor" }
{ "name": "C2", "footprint": "0805", "at": [9, -8], "value": "10uF",
  "model": { "is": "capacitor", "ohms": 0.05, "volts": 16, "leakage": 0.000003 } }
```

A capacitor holds its charge
([D204](../decisions.md#d204--a-capacitor-holds-its-charge-its-voltage-a-state-of-the-run-carried-exactly-between-the-runs-moments-new-2026-12-01)).
Its voltage is a state of the run, as a winding's current is (D187): its
current is its capacitance times the rate its voltage changes, C·dv/dt = i,
so its voltage cannot step.

- **Its figures.** Between pads 1 and 2, pad 1 the plus of an
  electrolytic. Its farads are its model's `farads`, or its `value`: a
  number with `p`, `n`, `u` or `µ`, or `m` after it or in place of its
  point, and `F` after all: `100nF`, `100n`, `0.1uF`, `4u7`, `10µF`,
  `1000pF`. A value that is none of these is an error of the file at the
  value, in a run of a board with a supply, and so is a capacitor with
  neither. From its data sheet, where given: `ohms`, its equivalent series
  resistance; `volts`, the most voltage it is rated for; `leakage`, the
  current it leaks at `volts`, in amperes, which needs `volts`; `ripple`,
  the ripple current it takes, in amperes rms ([a pulse](#a-pulse), D206).
  A part file may hold it (D196). With none of these it is the ideal law:
  no series resistance and no leakage, and it is held to no voltage and no
  ripple, which the report's `figures` says beside it, as a light's most
  current
  ([typical figures and a part's own ratings](#typical-figures-and-a-parts-own-ratings)).
- **At rest it carries nothing.** Each state of the circuit is worked out at
  rest as before ([the solve](#the-solve)): a capacitor is no element of it
  but its leakage, a resistance of `volts` over `leakage` across it.
- **Within a state.** The circuit is linear on the pieces of its solve, so
  the voltage across each capacitor's pads is the one the state at rest
  gives them, u₀, less the drop its own current and the others' make
  through the way between them: Z·i, where Z is the impedance of that way.
  Z is found by one more pass of the state's own elimination for each
  capacitor, with an ampere drawn at its pads and every source at 0, and
  is the same for every state of that structure on those pieces, so it is
  worked out once for each. With the series resistance on Z's diagonal,
  C·du/dt = Z⁻¹·(u₀ − u), whose answer is u(t) = u₀ + e^(−(Z·C)⁻¹·t)·(u(0)
  − u₀): exact, at any span, without a step. A state with windings carries
  them in the same system, by the same exponential
  ([capacitors and windings in one state](#capacitors-and-windings-in-one-state),
  D206); without them it is this one.
  - A capacitor alone, and one whose way no other's current changes, is
    e^(−t/τ) with τ = Z·C, its way's resistance times its capacitance.
  - Capacitors whose ways share a resistance are carried together by the
    exponential of their matrix, worked out by scaling and squaring to
    1e-20 of its series, and kept for each span a wave repeats. A way that
    has no inverse, of capacitors without series resistance in a loop
    through what sources hold, takes a series resistance of a billionth of
    its largest impedance, so that its instant share of charge takes a
    billionth of the group's time.
  - A capacitor without series resistance across what sources hold (a
    supply without resistance, a regulator that holds its output) takes
    their voltage at once as a state begins, with the charge they give it
    then. Two without series resistance on the same two nets are one, of
    their capacitance together.
  - A capacitor with a pad on a node that no source reaches keeps its
    charge, and that node has no voltage, as before.
  - Each voltage and each current of the state is its value at rest and its
    answer to what each capacitor carries. A state's capacitors are worked
    out from their voltages at its start, as a function of the time since,
    so a run asked at more moments is the same, to the last bit. Every
    capacitor holds no charge at the start of a run.
  - Each voltage is worked out to a thousand-millionth of a volt, and a
    current of less than a thousand-millionth of an ampere is 0, as the
    solve's.
- **Why exact, and not a step.** Between the run's moments the circuit is
  linear with sources that hold still, so the answer has a closed form. The
  moments come at any spacing, 25 µs apart in a wave of 20 kHz or seconds
  apart: the exact answer costs the same for any span, where an implicit
  step costs the span over the smallest time constant, and a decoupling
  capacitor's microsecond would take thousands of steps for each
  millisecond of a wave. The windings are carried exactly with them.
- **What the run reads of it.** A pin of the chip on a net whose voltage a
  capacitor or a winding carries reads its voltage at each moment, as a
  Schmitt trigger: high from 0.6 of the chip's supply, low up to 0.3 (0.7
  and 0.2 below 2.4 V), and between the two what it read last. Between them
  at rest, as a divider, it is `unknown` when the firmware reads it
  ([the solve](#the-solve)); passing between them it is not. The run finds
  the moment the voltage crosses the level that changes a reading, exactly
  for a capacitor or a winding alone and otherwise by halving to a
  billionth of a second between times that the group's own modes space
  ([capacitors and windings in one state](#capacitors-and-windings-in-one-state)),
  and makes it a moment of its own, at which the chip reads the pin again:
  a chip that runs past it stops there. A watched net, in `watched` and in
  the board view, is high and low by its voltage in the same way. A
  measurement reads the voltage at its moment.
- **`RESET`.** A chip runs while its `RESET` lets it
  ([power over time](#power-over-time)).
- **What the report says.** Its most current, the peak of its charge, and
  when; and beside each part its most current with the capacitors and the
  windings as they are at each moment. A rating of what a part takes for
  good is held to what lasts: a part's current at rest and with its
  windings through their ways at rest, the capacitors carrying nothing, at
  the voltages at rest, as before. A capacitor's charge passes in some of
  its time constants, and is held to no such rating: the ideal law's peak
  through a button closed across a charged capacitor is tens of amperes
  for nanoseconds. The peaks are held to the ratings of a pulse, where a
  part gives one ([a pulse](#a-pulse), D206): a pin of the chip into a
  large capacitor without a resistor is `over rating`. A capacitor is held
  to its rated voltage: above it, it is `over rating`; and to its ripple
  current, where it gives one. Its power is in the balance of
  [power in is power out](#power-in-is-power-out), as what it stores, its
  voltage times its current, the rate of ½CV².
- **Limits.**
  - The pieces of lights, diodes, and regulators within a state follow what
    the capacitors carry ([capacitors and windings in one
    state](#capacitors-and-windings-in-one-state), D211); before D211 they
    were those at rest.
  - A pin's own capacitance and a part's are no capacitors. Logic, a
    bridge's and a driver's inputs read their nets by the levels, and a
    MOSFET conducts by its gate's voltage at rest, not as a capacitor
    carries it.

### A winding

```json
{ "name": "L1", "footprint": "1210", "at": [6, -12], "value": "1mH", "model": { "is": "inductor", "ohms": 1.2, "amps": 0.5 } }
```

A winding is a coil: an inductor, or the winding of a motor (running a
world, ["A DC motor"](world-running.md#a-dc-motor)). Its current is a state
of the run (D187): the voltage across its inductance is its inductance times
the rate its current changes, L·di/dt = e, so its current cannot step
([D206](../decisions.md#d206--a-capacitor-and-a-winding-ring-together-a-windings-freewheel-follows-its-diodes-curve-and-a-pulse-is-held-to-its-parts-rating-new-2026-12-01)).

- **An inductor's figures.** Between pads 1 and 2. Its henries are its
  model's `henries`, or its `value`: a number with `n`, `u` or `µ`, or `m`
  after it or in place of its point, and `H` after all: `100nH`, `10uH`,
  `4u7H`, `2m2H`, `1mH`, `0.5H`. A value that is none of these is an error
  of the file at the value, in a run of a board with a supply, and so is
  an inductor with neither. From its data sheet, where given: `ohms`, the
  resistance of its winding (its DCR), and `amps`, its rated current, the
  most it carries for good, its own rating. A part file may hold it (D196).
  With neither it is the ideal law: no resistance, and held to no current,
  which the report's `figures` says beside it.
- **At rest** it is its resistance, in a row with nothing: its two nets at
  one voltage where it has none, as a source of 0 V between them. In the
  levels of the circuit it joins its two nets weakly, as a resistor does.
- **A motor's winding** is the same law in a row with its resistance and
  its turning, the voltage its speed makes against what drives it ("A DC
  motor"): at rest its resistance and that voltage.
- **Within a state** its current goes from what it was toward what the
  state gives it at rest, carried with the state's capacitors and its other
  windings ([capacitors and windings in one state](#capacitors-and-windings-in-one-state)).
  Every winding carries nothing at the start of a run.
- **When its way opens**, its current goes on through the diodes that its
  way meets, along their curve, and stops at 0; where nothing carries it, it
  stops at once ([a winding's freewheel](#a-windings-freewheel)).
- **What the report says.** An inductor has its most current and when, as
  each part has, and is held to its `amps` by what lasts, as a light is to
  its most current: `over rating` above it. Its power is in the balance of
  power in is power out: its resistance's heat, and what it stores, its
  current times the voltage across its inductance, the rate of ½LI².
- **Limits.** Its inductance is the same at any current: above its
  saturation current a real one's falls, and the run does not follow it.
  Two windings without resistance in a loop with nothing else, as two ideal
  inductors side by side, have no current at rest that is theirs alone: the
  second of them carries nothing at rest and takes no part in the state.

### Capacitors and windings in one state

Within a state, between two of the run's moments, the circuit is linear on
the pieces of its solve, and its sources hold still, a motor's turning
among them. So the voltages of its capacitors and the currents of its
windings are carried together, as one linear system with one exponential
(D206):

- **The state** *x* is the voltage of each capacitor, of each unit as D204
  joins them, and the current of each winding; *x*₀ is what the state at
  rest gives them: the voltage across each capacitor's pads, and the
  current through each winding's way.
- **The way.** The circuit answers a current drawn at a capacitor's pads
  and a voltage put in a winding's row by one more pass of the state's own
  elimination for each, every source at 0: an ampere drawn at each
  capacitor, and a volt more in each winding. They give *H*, which takes the
  current of each capacitor, *j*, and the voltage across each winding's
  inductance, *e*, to how far each is from rest: *x* − *x*₀ = *H*·[*j*; *e*].
  Its part of the capacitors alone is −Z, D204's way; of the windings alone,
  each winding's current falls by a volt more over the resistance of its
  way (D187). *H* is the same for every state of that structure on those
  pieces, so it is worked out once for each, as the plan of its solve is
  (D192).
- **The law.** C·du/dt = *j* and L·di/dt = *e*, so d*x*/d*t* =
  *D*·*H*⁻¹·(*x* − *x*₀), *D* the reciprocals of the capacitances and the
  inductances, and *x*(*t*) = *x*₀ + e^(*D*·*H*⁻¹·*t*)·(*x*(0) − *x*₀):
  exact, at any span, without a step. A capacitor alone is D204's
  e^(−t/τ), τ = Z·C, and a winding alone D187's, τ its inductance over the
  resistance of its way.
- **Its modes** are the eigenvalues of *D*·*H*⁻¹. A capacitor and a winding
  ring together where a pair of them is −α ± iω: a series RLC, its
  resistance *R*, has α = *R*/2L and ω = √(1/LC − α²), so it rings at ω/2π,
  1/(2π√(LC)) without resistance, decays by e^(−αt), and its step
  overshoots by e^(−απ/ω); with *R* above 2√(L/C) it does not ring.
- **A motor's turning**, its back EMF, is the voltage of its source in the
  state, from its speed at the moment the span begins, and holds for the
  span: it moves *x*₀ and not *D*·*H*⁻¹. The run works the state out again
  at each moment of its own at which a speed changed, by the same plan, and
  carries its capacitors and windings on from where they were; the motor's
  speed follows its winding's mean current over the span (running a world,
  ["A DC motor"](world-running.md#a-dc-motor)). The turning within a span,
  a millisecond at most and one step of a world's physics, is the speed's
  at its start.
- **Groups.** Capacitors and windings that share a way, so that the
  current of one changes another's voltage or the voltage of one another's
  current, are carried together by the exponential of their matrix, by
  scaling and squaring (D204), kept for each span a wave repeats; one alone
  has its own closed form. A group whose modes can be worked out is
  carried by them (D211): e^(*A*·*t*) is *V*·e^(Λ·*t*)·*V*⁻¹, *V* the
  eigenvector of each mode, the same closed form at the cost of a product
  instead of a power series and squarings. Its modes are taken where *A*·*V*
  is *V*·Λ within 1e-11 of the size of *A*, *V*⁻¹·*V* is the identity within
  1e-9, and the condition of *V*, the largest sum of the sizes of a row's
  entries of *V* times that of *V*⁻¹, is at most a million, so what they
  lose to rounding is below a ten-billionth of how far the group stood; a
  group whose modes repeat, whose vectors are then nearly one, is carried
  by the exponential. A group whose *H* has no inverse takes a series
  resistance of a billionth of its largest impedance in each capacitor, as
  D204's way does, and a winding held by others in a row with it, two
  windings without resistance in a row with nothing between, has no
  current of its own: they take a billionth of their way's conductance
  across each.
- **Which windings it holds.** A winding whose way at rest carries a
  current, and one whose way carries one only through a capacitor, as in a
  series LC. A winding whose way at rest carries none and passes through no
  capacitor has its way open: its current goes on through the diodes on its
  way, or ends at once ([a winding's freewheel](#a-windings-freewheel)). One
  whose way opens and that diodes carry on goes on through them even where
  a capacitor is on that way too, as one across a motor: the capacitor
  charges to the diodes' voltage in its first microseconds, 8 V in 1 µs for
  100 nF and 0.8 A, which is not followed.
- **Each voltage and current** of the state is its value at rest and its
  answer to what the capacitors carry and what the windings' inductances
  hold: a rail's dip as a motor starts from a supply with resistance and a
  bulk capacitor, the supply's current through the ringing of an LC, and a
  winding's current through the parts on its way. What lasts, to which a
  rating of what a part takes for good is held, is a part's current at
  rest and with its windings through their ways at rest, the capacitors
  carrying nothing, at the voltages at rest (D187, D204).
- **What the supplies give** over a span is their current at rest and their
  answer to each capacitor's charge, C·Δu, and to each winding's flux,
  L·Δi: exactly, whatever the span. A winding's mean current over a span is
  its rest and what the exponential gives it, by *H*·*D*⁻¹ times how far its
  group moved over the span.
- **What a meter reads** ([D248](../decisions.md#d248--a-parts-mean-current-is-what-it-carried-by-the-states-own-exponential-new-2026-12-13)). A part's current in the
  schematic is its mean since the frame before, as a meter in its way reads
  it (D194). Each voltage and current of a state is its rest and its answer
  to the members' drives, a winding's own current on its way, so its mean
  over a stretch is its rest and its answer to the means of the members and
  their drives over it, which the exponential gives exactly: how far a
  group stood from rest adds up to *H*·*D*⁻¹ times how far it moved, and
  each drive is *H*⁻¹ times that. A winding on its diodes carries its own
  charge over the stretch, and what it gives back into a bridge's rail is
  taken from that supply's, as the supply's charge has it. So a part's mean
  is what it carried, however often the run is asked between, and a
  supply's is what it gave.
  - Each stretch adds what a part carried with its sign, its element's
    from its first end to its second, and the meter reads the size of the
    sum over the frame, as a meter in its way does: a motor that gives back
    for part of each period, or that a bridge reverses, reads its net,
    wherever the stretches are cut. A part of several ways adds the sizes
    of each a stretch at a time: a potentiometer's two halves, a contact's
    two, a servo's draws, and a sensor's outputs. Where one of those turns
    within a stretch, the part reads more than its net.
  - D248 first added each stretch's mean as a size, which depends on where
    the stretches are cut wherever a current turns: the held motor turning
    against 2 V at 490 Hz and a quarter, whose mean is −0.0786 A, read
    0.141 A cut at the wave's edges and each millisecond, and 0.181 A asked
    every 0.1 ms.
  - Before D248 each stretch was taken at its value at its start, and a
    winding's current under a wave moves within each state. A held motor of
    6 ohms and 3 mH on a bridge's switches of 0.18 ohm, driven and braked
    at 490 Hz, read 0.304 A where it carried 0.236 A at a quarter on
    (+29%), and 0.640 A for 0.708 A at three quarters (−9.6%); at 980 Hz
    +29% and −11%; turning against 2 V at 980 Hz and three quarters, −19%;
    coasting on the bridge's diodes between the pulses at 490 Hz, +64% at a
    quarter; and its supply read a quarter of what it gave. Asked every
    0.7 ms, it read 0.37% from what it read asked at the ends.
- **Crossings.** A level that a sum of voltages reaches within a state, as
  a pin that reads its net, is found exactly for one capacitor or one
  winding alone, and for a group of two with two real modes: from where it
  stands, its sum is two exponentials (Sylvester's formula for a matrix of
  two rows), which turn once at most, so it crosses on one of the two
  stretches its turn parts, where it is found by halving to a billionth of
  a second. For any other group it is sought at times spaced by the group's
  modes, a sixteenth of the fastest at the start, at most a sixteenth of
  the period of each ringing mode until it has decayed by forty of its
  time constants or for 256 of its periods, whichever is less, and wider
  by half each time after, up to forty of its slowest time constants, and
  found between two of them by halving to a billionth of a second. A
  ringing of more than 256 periods to decay by e^(−40) may cross a level
  after them unseen. The modes are the eigenvalues of the group's
  matrix, by the QR algorithm of Francis.
- **Power in is power out** counts what each winding stores, its current
  times the voltage across its inductance, the rate of ½LI², beside what
  each capacitor stores: what the supplies give at a moment within a state
  is what the parts deliver and lose and the capacitors and windings store.
- **Why one system.** D204 carried each capacitor with the windings as at
  rest, and each winding with the capacitors carrying nothing: a bulk
  capacitor on the rail of a motor that starts was carried as if the
  motor's current stood at its rest, and the motor's current as if the rail
  stood at its rest, and an LC could not ring. Within a state the two are
  one linear system with constant sources, so its exact answer is one
  exponential, as D204's was for capacitors alone.
- **Pieces follow what the members carry** (D211). The system is linear on
  the pieces of its lights, diodes, and regulators, and a piece holds only
  between its ends: a light's or a diode's current between the two currents
  of its piece, or what is across it below its first point's voltage while
  it is dark; a regulator's input less what it drops at its current at
  least what it holds while it holds it, its output at most that, its input
  above its ground, and its current not running back while it is in
  dropout, and while it gives nothing its input not above its ground, or
  its output held at its input less what it drops at no current or above
  while its input is below what it holds, each with its enable. Each end is a sum of the state's voltages and currents,
  which the run seeks as it seeks a reading's crossing, and makes a moment
  of its own past it. From there the state goes on on the pieces that what
  the members hold then gives, found as the solve finds its guesses from
  the pieces it was on: a **phase** of the state, the same circuit on those
  pieces, with its own rest, the rest its members go toward while its pieces
  are those, and its own way, *H*, worked out once for each. As a state
  begins, its pieces are those that what the members hold gives, before a
  capacitor that sources hold takes their voltage. So a regulator whose
  input a capacitor carries up from 0 as the power comes on gives nothing at
  first, then drops its line from its input, and holds its output from the
  moment its input less what it drops reaches it: its output is never above
  its input less its dropout, and its heat, its input less its output times
  its current and its input times its own current, never below 0. Before
  D211 it held its output from the first instant, with its input at 0, and
  the trial's AP2112K showed −0.0619 W at 0 s.
  - What lasts is the state's own rest: a rating of what a part takes for
    good is held to it in a phase, which the members only pass through.
  - A search for an end is spared where it cannot be reached (D211): the
    energy a group holds above its rest, half its farads and henries times
    the squares of how far each member is from rest, only falls in a
    circuit of resistances, so it bounds how far any sum of the group can
    stand from its rest, by the inequality of Cauchy and Schwarz; a member
    alone only goes toward its rest. A group with modes, none of which
    grows, is bounded by them as tightly as it can move: the sum less its
    rest is the real part of the sum of each mode's part, c·e^(λ·t), so it
    is never farther from its rest than the sum of their sizes, each by its
    decay to then, a thousandth more for rounding. The smaller of the two
    bounds holds. Where a sum's rest lies on its side of its end farther
    than the bound, it is not sought, and a search ends at the first time
    it reaches from which the bound shows it cannot reach its end any more.
    A group whose energy may grow and whose modes cannot be worked out is
    always sought. The same bounds spare a reading's search, and a supply's
    lead's turns where its current cannot pass its most so far.
  - Why the modes: a supply's lead joins the bulk capacitor on its rail and
    a motor's winding in one group of three, which rings. The energy bound
    let no search on it be spared, since the motor's winding holds most of
    the energy, which it may give to no other member in fact; each search
    then took an exponential of the group's matrix at each of its times.
    The trial's waterer enters some 7,000 states a second, each with its
    searches: its 10 s had not ended after five minutes, when the run was
    stopped, and takes 3.33 s with the modes, against 2.92 s before D211.
  - A light is lit by its current at each moment (above).
- **Limits.**
  - A phase's pieces are found at the run's moments and at the ends the
    run seeks; an end crossed and crossed back between two moments faster
    than its search's steps is not seen, as a reading's is not.
  - A regulator's own limit of its current is not followed (D211): at a
    power-up the capacitors on its output charge through its dropout line at
    once, the trial's AP2112K at 5.08 A for microseconds where its own limit
    holds it lower, and a `note` beside it says its most was such a moment.
    It would be a fourth piece of its solve, a current from its input to its
    output at its limit, with its own ends.
  - A motor's back EMF holds through a span: the coupling of its speed and
    its current within a millisecond is followed at the run's moments, not
    within them.
  - A part's current between two of the run's moments is not taken for its
    most: an LC that rings faster than the run's moments may peak between
    them, and its most is that of the moments.

### A winding's freewheel

When the way of a winding opens, as when a bridge lets go of a motor or a
MOSFET in a row with it turns off, its current goes on through what conducts
on its way, and falls to 0 (D206, D211). Its current leaves the winding at the
end it flows out of and comes back in at the other; an end that a source
holds (a supply's rail, a pin that drives, a bridge's output that drives)
takes it and gives it back as the circuit does, and an end that nothing holds
passes it only through a part that carries it from there to a node a source
holds:

- **A diode**, from its anode on that end to its cathode, by its own curve
  ([a diode](#a-diode)): a diode across the winding, its cathode on the side
  that was driven high, carries it round the winding.
- **A bridge's diodes**, from an open output into `VM` and from the ground
  into the other open output (running a world,
  ["A motor driver"](world-running.md#a-motor-driver), D195), each by the
  diode's law through the bridge's `diodeVolts` at its `diodeAmps`.
- **A MOSFET** (D211), from its source to its drain through its body diode,
  by its `diodeVolts` at its `diodeAmps`; and from its drain to its source in
  avalanche, its drain at its breakdown voltage, `drainVolts`, over its
  source, as a low-side switch's drain when it turns off with no diode
  across the winding (running a world, ["A
  MOSFET"](world-running.md#a-mosfet)).
- **A pin's clamp** (D211): a pin of the microcontroller that drives
  nothing, an input or a chip without power, carries it out to the chip's
  supply and in from its ground through the diodes that clamp every pin,
  by the run's typical diode's law (0.93 V at 1 A, [a diode](#a-diode)),
  said as assumed: the chip's data sheet gives no curve of them.

- **The way.** The winding's resistance, its turning, what the circuit at
  rest holds between the two nodes the way closes at (a supply's voltage, as
  a bridge's `VM`, or none round a diode across it), and the parts on its
  way, each by its curve: a voltage and a resistance on each piece, and an
  avalanche a voltage alone. Where several ways are there, the way of the
  lowest voltage at the current it carries as the state begins takes it for
  the state: a diode across a motor before the MOSFET's avalanche.
- **Exactly.** On each piece of the curves the way is a voltage *v*₀ and a
  resistance *r*, so L·di/dt = −(*R* + *r*)·*i* − (*v*₀ + *E*), *E* the
  turning against the current: an exponential, toward −(*v*₀ + *E*)/(*R* +
  *r*) by L/(*R* + *r*), worked out to the current at the end of its piece,
  the next piece from there, down to 0, where it stops. What it carries, its
  charge, is the sum of each piece's.
- **Whose current it is** (D211). At each moment of the run's own, the
  winding's current on its way is the current of each part it passes: a
  diode's, a MOSFET's (its drain's), a bridge's outputs', and a pin's. So
  its peak, the winding's current as its way opens, is held to each part's
  figure of a pulse ([a pulse](#a-pulse)), and a diode's mean over each
  second to its `amps`. Before D211 a flyback diode carried nothing in the
  report: the waterer's B5819W read 0 A while it carried its pump's 0.258 A
  at each turn-off of a wave of 31 kHz.
- **A MOSFET's avalanche** (D211). The energy it takes at each turn-off is
  its breakdown voltage times the charge the winding carries through it,
  worked out exactly as the charge is: ½LI² from the winding, and what the
  supply gives meanwhile, ½LI²·*V*/(*V* − *V*s) for a winding without
  resistance on a supply *V*s. An avalanche lasts from the turn-off until
  the winding's current is 0 or goes another way, as when the MOSFET turns
  on again before it is 0: the energy is counted over each span of the
  states it passes as the winding carries it, once, and an avalanche that a
  change elsewhere on the board splits into states is one. It is held to
  the MOSFET's `avalanche`, its single pulse avalanche energy, where it
  gives one, as the avalanche ends: above it is `over rating`. A MOSFET that gives none is `over rating` at its first avalanche,
  since its data sheet rates no avalanche and its drain passes its absolute
  maximum: "Q1 takes the energy of J3's winding in avalanche at 0.1 s: 0.15 mJ
  at its 30 V from 0.26 A, with no avalanche energy of its own to hold it,
  and its drain passes its absolute maximum. A diode across J3, its cathode
  on the supply's side, carries the current on instead." Its avalanches go
  into its heat at the rate of the wave that drives it, with its switching
  ([a MOSFET's heat](#a-mosfets-heat)). The report says it beside the
  MOSFET: the most energy of an avalanche, and when.
- **Where nothing carries it** (D211), as a switch's contacts that open the
  way of a coil with no diode across it, its current ends at once, which no
  winding's can: the winding is `over rating` the first time, with its
  current, its energy, ½LI², and the fix: "J3's way opens at 0.2 s while it
  carries 0.26 A, and nothing on its way carries the current on: its 0.14 mJ
  goes into the gap that opened its way, which arcs, or a part on its way
  that breaks down. A diode across J3, its cathode on the supply's side,
  carries it on." A current of a microampere or less is none.
- **Where it goes.** Through a bridge's diodes it is given back to the
  supply of `VM`'s rail, against the supply's own current; through an
  avalanche or a clamp whose way closes through a supply's rail, the supply
  gives it; through a diode across the motor it goes round the motor. It is
  the winding's own, and of no part of the state's solve.
- **Before D206** the diodes were one voltage at any current: a diode
  across a motor the voltage of the first point of its curve with a
  current, 0.42 V for a 1N4001, where it drops 0.93 V at 1 A; a bridge's two
  0.8 V each at any current, where they drop some 0.57 V each at 10 mA.
  From 0.98 A through a 1N4001 across a held motor of 6 ohms and 3 mH, the
  one drop ended the current at 1.356 ms, 26% after the curve's 1.074 ms;
  the trial's conveyor, coasting on its bridge's diodes between pulses of
  976 Hz, carries 1.8 mA more into each pulse, and its most is 0.789 A
  where it was 0.787 A (0.790 A since D224, by its shaft's way in a step:
  world-physics.md, "Units and the step"). Before D211 a winding whose way opened with no
  diode and no bridge across it ended its current at once, with no finding.
- **Limits.** A capacitor on its way is not followed in it (above); the
  turning holds for the span, as a winding's does in a state; the voltages
  its way closes at are those the circuit holds at rest, not what the
  winding's current does to them; a part's clamp is a microcontroller's,
  not logic's or a part's on a bus.

### A MOSFET's heat

A MOSFET that switches a heater, a motor, or a fan
([running a world, "A MOSFET"](world-running.md#a-mosfet)) turns some of
what it switches into heat: while it conducts, its current through its
on-resistance, and each time it switches, for the moment its drain passes
between the two levels with current flowing. Its junction warms above the
air by that heat through its package's resistance to the air, and one above
its most temperature fails. A run holds it so, as it holds a regulator
(D191).

- **While it conducts**, in each state: its current squared times its
  `ohms`, the on-resistance its data sheet gives at the gate drive the board
  gives it.
- **Its switching, where a wave drives it**: each time it turns on or off,
  ½ × V × I × `switching`, V the voltage across it while it is off, I the
  current through it while it conducts, and `switching` the time its drain
  takes to rise or to fall, in seconds: 0.0000001 unless given, a tenth of a
  microsecond, the order of a small logic-level MOSFET's switching from a
  pin through some 100 ohms, which no data sheet was read for. A data sheet
  gives its rise and fall times at a gate resistance of its own; through
  more resistance in the gate they grow about in proportion. A wave
  switches it twice in each period, and the heat of its switching is that
  of the two switches of the period that ends at each turn-on, over the
  period: from its turn-on before to this one.
- **Its heat in a state** is its conduction there and the heat of its
  switching at the rate of the wave that drives it, as if it conducted for
  the whole of the wave's period: a junction follows the mean of a wave
  much faster than itself, and the most a wave asks of it is a period that
  is on throughout, which a firmware reaches while it heats a body up. A
  MOSFET that stays on has its conduction alone.
- **Its junction** is at the air of the run (`ambient`) and its heat times
  its package's resistance from its inside to the air: by its footprint's
  package in the table of [the heat a part takes](#a-light-that-is-lit)
  (`to220` 62.5 °C/W, `sot23` 330, `dpak` 80, `d2pak` 50, `sot223` 100,
  `sot89` 160), or, where its model gives `watts`, the heat its data sheet
  says it takes with 25 °C around it (its most power dissipation at an
  ambient temperature of 25 °C), which makes the resistance `junction` less
  25 over `watts`. A MOSFET in a package that is not in the table, without
  `watts`, is held to no heat, and the report says so beside it.
- `junction` is the most temperature of its junction, in °C: 150 unless
  given, the most of the common silicon MOSFETs' data sheets. A part made
  for 175 °C gives `"junction": 175`; the IRLB8721 is rated for 175.
- **What is found**: a state in which its junction would be above its
  `junction` is `over rating` at the part, with its heat, what makes it,
  its junction's temperature, the air, and the package
  ([what is too much](#what-is-too-much)).
- **The report**: `currents` gives a MOSFET its `watts`, the most heat it
  had in a state, and `junction`, the temperature of its junction then;
  and, where a wave switched it, a `note` with the heat of its switching at
  the fastest wave it had.

Worked by hand, the bed of the printer's board of D191: a heater of 12 V and
120 W, 1.2 ohms, through an IRLB8721 of 0.0087 ohms from 12 V, carries
12 / 1.2087 = 9.928 A, and the MOSFET turns 9.928² × 0.0087 = 0.858 W into
heat. In its TO-220 without a heat sink, 62.5 °C/W, its junction is at
25 + 0.858 × 62.5 = 78.6 °C with 25 °C around it, within the 150 °C a
MOSFET is held to unless its model gives more. Its firmware switches the bed
on and off about its temperature, every few seconds at most, so its
switching adds less than a thousandth of a watt.

### The copper of a net and its current

The copper that joins the pins of a net carries the current between them,
and copper too narrow for its current warms until it lifts from the board
or burns. A run that works out its currents holds the copper of each net to
the current it finds through it (D191).

- **The current of a net's copper.** At each moment the run takes the
  currents of its parts, it takes the current each pin of a part with a
  model puts into its net or takes out of it, and keeps the most of each
  pin and when it first came to each figure. All of a pin's current is in
  the copper next to it, so the most of the pins of a net is the most its
  copper carries. A pin on several pads gives its current to the net
  through all of them.
- **The width a current needs**, by IPC-2221, the generic standard of the
  design of printed boards: its chart of the current that a conductor
  carries against its cross-section for a rise in its temperature, one set
  of curves for an external layer and one for an internal one, by the
  equation of its curves, I = k × ΔT^0.44 × A^0.725, with I in amperes, ΔT
  the rise in °C, A the cross-section in square mils, and k 0.048 for an
  external conductor and 0.024 for an internal one. A board of BaseHalf has
  two layers, both external, so its copper is held by the external curves;
  the internal ones are for a board with inner layers. The width a current
  needs is A over the copper's thickness. With the board's defaults, 0.035
  mm of copper and a rise of 10 °C: 0.875 A needs 0.25 mm, 1 A 0.3 mm,
  3.33 A 1.58 mm, and 10 A 7.19 mm; with copper of 0.07 mm, half of each.
  IPC's own document was not read: the equation is the one its curves are
  known by. IPC-2152, which replaced the chart in 2009, was not taken: its
  curves depend on the board's thickness, the planes of copper in it, and
  the copper around a trace, which a board file does not say.
- **The rule** is the board's: `copper`, the thickness of the copper, 0.035
  mm unless given, and `rise`, the most it may warm above the air at its
  current, 10 °C unless given ([boards, "The board file"](boards.md#the-board-file)).
  10 °C is the rise boards are commonly laid out for; a board in a box
  that is itself warm keeps it low, and one for a short burst may allow
  more.
- **The copper at a pin**, the narrowest place its current takes:
  - Of a net without a pour of its own: its traces are as wide as its
    `width`, as the router draws each net (D188, [boards, "Drawing the
    copper"](boards.md#drawing-the-copper)), and so is the fanout of a
    carried net; the copper next to the pin is that wide.
  - Of a net with a pour of its own: the pour carries current beside the
    traces, and how much is a matter of where its copper lies. A pin whose
    current needs more than the narrower of the net's `width` and its
    pours' `width`, which is the least copper the pour leaves, is measured
    on the board the engine builds from the file, the copper the check
    holds: the narrowest cross-section of the net's copper, on both sides
    together (traces, pads, the vias and the holes of pads joining the two
    sides, and the islands of its pours), that parts the pin's pads from
    the net's other pads and from the copper further than 5 mm from the
    pin's pads. The bound of 5 mm is the measure's: within it the pin's
    whole current is in the copper, as at the neck of a pad between two
    pins of another net, and beyond it the current of a pin of many spreads
    over the net. It is worked out as a cut of least length across a grid
    of the copper of 0.05 mm, each step of the grid to its eight neighbours
    weighed so that a cut's cost is its length: exactly across copper that
    runs along the grid or at 45 degrees to it, as the router's copper
    runs, and up to 8.2% more at the angles between, less up to a step at
    the copper's two edges (a trace of 1.2 mm is measured as 1.17 along
    the grid and as 1.15 at 45 degrees, and one of 1.5 mm as 1.47); where
    the window holds more than 250,000 steps of each side, the grid is
    coarser.
- **The finding.** A net whose current at a pin, from a time on, needs more
  than the copper at it is `over rating`, once, at the pin where its copper
  is narrowest for its current, from the first time the run came to such a
  current; the other pins of the net that are measured and too narrow at
  that moment are named in the same finding, each with its width (a net
  without a pour is as narrow at each of its pins):
  "The copper of the net "HE_SW" at QHE.D carries 3.33 A, which needs
  1.58 mm of copper 0.035 mm thick to warm no more than 10 °C above the air
  (IPC-2221, outer layers); its traces are 1.2 mm wide. A "width" of
  1.6 mm or more for the net, thicker copper ("copper": 0.07 in the
  rules), or a larger "rise" keeps it in its rating." For a measured
  pin, "at its narrowest, within 5 mm of the pin, its copper is 1.47 mm
  wide on both sides together, at [20.5, -39.2] on the bottom. At QBED.D
  it is 1.47 mm wide for 9.93 A, which needs 7.12 mm, at [20.5, -34.5] on
  the bottom.", and the fix wider copper there, thicker copper, or a
  larger rise.
- **What it is not.** The chart is of a long trace on a board in still air:
  a short neck between two wide pieces of copper warms less than the chart
  says, its heat flowing into the copper beside it, so the hold errs toward
  wider copper there. The barrel of a via and the hole of a pad carry the
  current between the sides and are not held themselves. The rise is above
  the air of the run, whatever it is: `ambient` changes nothing of it.
- **When the board is built for it.** A pin that is to be measured needs
  the board's copper, which a run does not draw: the command's `run` then
  builds the board as `check` does, once, at the first such pin, and the
  routing takes its time. A board whose copper is not drawn to the end, or
  that does not build, has such pins not measured, and `currents` says so
  in a `note`. The board view's run takes the board it shows. A board in a
  world's run holds its nets without pours, and says beside the board that
  the pins of nets with pours were not measured.

### A battery over time

A battery gives its charge, and its voltage falls as it does (D243). A
`supply` with a `curve` is a battery whose open-circuit voltage follows the
charge it has given, behind its inside resistance, `ohms`, as a cell's
data sheet draws its discharge. A CR2032, by C:

```json
"model": { "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "ohms": 15, "capacity": 225,
  "curve": [[0, 3.0], [58, 2.95], [116, 2.92], [174, 2.85], [203, 2.7], [225, 2.0]] }
```

- **Its curve** is its open-circuit voltage after each charge it has given
  from full, as pairs of milliampere-hours and volts: the first at 0, each
  after the one before, and none above the one before it, as a battery's
  voltage does not rise as it gives charge. Between two points its voltage
  is on the straight line between them, and beyond its last point on the
  line of its last piece, to 0 V at most, as a cell past its cut-off falls.
  Each pin above 0 V is at its `volts` times the curve's voltage over the
  curve's first, so the curve of one cell serves a battery of several in a
  row at the `volts` they make: two LiFePO4 cells of 6.4 V on the curve of
  one of 3.2 V. The reader refuses a curve that is not so, and one on a
  supply with no pin above 0 V.
- **What it holds.** `charge` is what it holds at the start, in
  milliampere-hours, from 0 to its `capacity`, which it needs: full unless
  given. It may be an expression over the file's parameters, so that `set`
  runs a board at the end of its battery. It has given its `capacity` less
  its `charge` at the start, and from then on what its current carries:
  through each state, with what the capacitors and windings take, as the
  report's `average` counts it. A current into it, as a motor's turning
  may drive, gives its charge back by the same curve.
- **Under a load** it sags by its `ohms` at once, as every supply with
  `ohms` does, and falls by its curve as it empties. Its open-circuit
  voltage is followed at the run's steps of a millisecond, by the charge it
  has given to each, and taken in steps of a millivolt of its highest pin:
  where it has moved by one, the circuit is worked out again, as where a
  motor's turning moves.
- **Its figures** are its data sheet's. A data sheet draws a cell's
  discharge at a light load, across which its inside resistance drops
  little, so that curve is near its open-circuit voltage. The Energizer
  CR2032 (C) is 3.0 V, 225 mAh to 2.0 V on 10 kΩ, 0.29 mA, for 776 hours;
  read off its figure of that discharge, about 2.95 V after 58 mAh, 2.92 V
  after 116, 2.85 V after 174, 2.7 V after 203, and 2.0 V at 225; its pulse
  test draws its inside resistance from some 10 to 15 Ω new to 30 to 40 Ω
  after 170 mAh. The Energizer E91 alkaline AA (L) is 1.5 V with 150 to
  300 mΩ inside new, and read off its figure of 100 mA (p. 2), about
  1.33 V after 700 mAh, 1.27 V after 1400, 1.2 V after 2100, and 0.8 V near
  2600. A curve read off a figure is the agent's reading, said as such in
  the board file's comment.
- **Worked by hand** (criterion 166). A cell of 0.01 mAh whose curve falls
  from 3 V to 2 V over it, across 100 Ω and with no `ohms`: its voltage v
  gives v / 100 A, which is v / 360 mAh a second and takes 100 V a
  milliampere-hour off it, so v = 3 e^(−t / 3.6 s): 2.27 V after 1 s,
  having given 0.00728 mAh, 0.0262 A on average, and holding 0.00272 mAh.
  With a `charge` of 0.005, 2.5 V at the start, it is 1.89 V after 1 s.
- **The report** says of a battery with a curve what it holds at the end,
  `charge`, and its open-circuit voltage then, `volts`, beside its
  `average`; its `hours` are what it held at the start over its average
  ([what the report says](#what-the-report-says-of-the-currents)).
- A supply without a `curve` is the ideal source it was, its `volts` for
  good behind its `ohms`.

Before D243 a battery's voltage was a number of the supply: a board ran on
the 3 V of a new cell for as long as it ran, and a run at a battery's end
was a run with `set`.

### A supply at its limit

A supply that limits its current gives no more than its limit, and its
voltage falls to what its load takes at that current (D244). `limitAmps` is
that current, at each of its pins above 0 V:

```json
"model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "limitAmps": 1 }
```

- **Its law.** While what its `volts` behind its `ohms` would give is not
  above its `limitAmps`, it holds its voltage, as every supply does. Where it
  would give more, it gives `limitAmps`, whatever the voltage across it, and
  holds that current until the voltage across it rises back to its `volts`
  less what its `ohms` drop at `limitAmps`; from then it holds its voltage
  again. A bench supply crosses so from holding its voltage to holding its
  current at the limit it is set to, and its voltage falls (G p. 39; its
  load line, G pp. 145–146: a load below its `volts` over its limit draws
  it at its limit). A USB port's power switch holds its output current at
  its short-circuit current once a load would draw more, its voltage
  lowered (S §8.3.7, p. 22): the TPS2051B's is 0.75 to 1.25 A, 1 A
  typical, at 25 °C (S p. 8).
- **What it limits.** A supply's `amps` is the most it is rated for, which
  a run holds it to as `over rating`; its `limitAmps` is the current it
  holds itself at, which a run follows. A port's switch at its limit is in
  its rating; a supply without `limitAmps` gives what its load takes, as
  before.
- **Over time.** The run moves to the moment its current reaches its limit
  as its capacitors and windings carry it there, and to the moment its
  voltage rises back, as it does for a light's pieces. A winding whose way
  only the supply at its limit closes carries the share of the limit its
  way takes: so a motor switched onto it draws from 0 while the supply holds
  its voltage, and is held at the limit from the moment its current reaches
  it. A supply with `limitAmps` takes no lead's winding, and gives no
  `henries` with it ([limits](#limits)).
- **The report** says of it `limited`, the first moment it gave its limit.
- **Worked by hand** (criterion 169). 5 V that holds 0.1 A at most, with
  1 Ω inside, across 100 Ω and 20 Ω beside them, 16.74 Ω with the button's
  0.1 Ω, would give 0.282 A: it gives 0.1 A at 1.674 V. A motor of 5 V and
  2.5 Ω switched onto a USB port of 5 V that holds 1 A draws from 0 with its
  winding's time constant and reaches 1 A 0.353 ms after the switch closes;
  the port then gives 1 A at 2.6 V and what the motor's turning makes,
  below the 2.675 V that resets an ATmega328P with an Uno's fuses beside
  it, until its turning makes 0.125 V, 5.6 ms on.

### What is too much

A part asked for more than its rating is the finding **`over rating`**, at
the part or at its pin, with the time the run first reached a state in
which it was so. Each rating is the part's own, from its part file or its
board: a part that gives no figure of a rating is held to none, and the
report's `figures` says which it was not held to (D196). The ratings of the
chips the engine executes are their own data sheets', and a resistor's heat
the rating of the size of its footprint. The message names the part, what it was asked, and its
rating, and ends with the plain fix where there is one.

- A light above its `amps`. The fix is the resistance in series that
  keeps it at its `amps`, from the voltage across its way while it
  carries nothing: "A resistor of at least 150 ohms in series with D1
  keeps it at 20 mA." Where one resistor alone is on its way, between it
  and a net of no other part, the fix names that resistor and the ohms it
  needs. The resistance is rounded up to two figures. What drives the
  way is taken to have no resistance of its own, so that the fix holds
  for a pin that drops less than its typical figure.
- A resistor above its `watts`, with the smallest size on the board's side
  in the table that takes the heat, or that it needs a resistor made for
  more than the table's sizes take: of a size whose curve of a single pulse
  was read, from the time its film passes what its rating keeps it at
  ([a resistor's heat over time](#a-resistors-heat-over-time), D242), and
  otherwise in each state.
- A pin of a microcontroller above its absolute maximum: a current above
  40 mA, with the fix of keeping it at its recommended current or less by
  more resistance in what it drives; or a voltage beyond its supply and
  0.5 V, or below −0.5 V, with the fix of a divider or a part that shifts
  the level.
- A microcontroller's `VCC` or `GND` above its absolute maximum, 200 mA
  (800 mA on an ATmega2560), and its supply above 6 V, at its `VCC`.
- A regulator above its own `amps`, or whose junction passes its
  `junction` as it follows its heat over time, in a package whose curve
  was read ([a regulator's heat over time](#a-regulators-heat-over-time),
  D241). One in another package, or of its own `watts` and no package, is
  held in each state by turning into heat
  more than its package or its `watts` takes in the air of the run, with
  what it gives and what it drops, and the air and its `junction`: "U1
  turns 0.38 W into heat, its 1.7 V from its input to its output at
  223 mA, above the 0.353 W a to92 takes with 60 °C around it and
  125 °C at most inside." The fix is a regulator made for more, less on
  its output, a lower input, a package that takes the heat (the smallest
  of the table that does, in that air), or a regulator that switches.
- A supply above its `amps`. Where a winding's current makes half of it or
  more and has risen toward what its way gives it at rest through a pulse
  longer than its time constant, its inductance over the resistance of its
  way, the message says so, and that a wave whose pulses are short beside
  that time carries their mean (D211): "J1 gives 512 mA, above its most
  current of 500 mA. 487 mA of it is J3's winding, whose current rose toward
  the 597 mA its way gives it at rest through this pulse of 1.02 ms, longer
  than its time constant of 0.5 ms, …: it follows each pulse of the wave that
  drives it, rather than their mean. A wave whose pulses are short beside
  0.5 ms, as one of 20 kHz or more, carries their mean, which a duty that
  rises slowly keeps low; or a supply that gives more." Before D211 it said
  only that a supply that gives more keeps it in its rating, for a soft start
  of 488 Hz whose winding followed each pulse to near its stall.
- A heater that turns more into heat than its rating, as a resistor above
  its `watts` is ([running a world, "Heat"](world-running.md#what-is-found)).
- A regulator whose input is above its own `inputVolts` over its `GND`:
  "U2 has 12 V on its input over its GND, above the 6.5 V of its
  "inputVolts"." with the fix of a regulator made for that input, with its
  `inputVolts` from its data sheet, or a lower input. One that gives no
  `inputVolts` is held to none, and the report's `figures` says so (D196). A motor driver's and a step driver's `VM` above
  theirs is the same finding at the driver
  ([running a world](world-running.md#actuators-on-a-board)).
- A diode above its `amps` forward, or with more than its `reverseVolts`
  across it backward ([a diode](#a-diode)).
- A MOSFET above its `amps`, or whose junction its heat puts above its
  `junction` ([a MOSFET's heat](#a-mosfets-heat), D191): "QBED turns
  4.61 W into heat, its 0.05 ohms at 9.6 A, which puts its junction at
  313 °C with 25 °C around it, above the 150 °C it takes, through the
  62.5 °C/W of a to220 to the air. A MOSFET of less
  on-resistance, a heat sink, with the "watts" it lets the part take, or
  less current keeps it in its rating." Where a wave switches it, the heat
  of its switching is named beside its conduction, with the wave's
  frequency, and the fix adds a slower wave.
- The copper of a net at a pin whose current needs more of it than is there
  ([the copper of a net and its current](#the-copper-of-a-net-and-its-current),
  D191), at the pin, with the width it needs and the width it has.
- An inductor above its `amps` ([a winding](#a-winding), D206).
- A part whose current at a moment, with what the capacitors and the
  windings carry then, is above the most it takes in a pulse: a pin of the
  chip above its absolute maximum, a diode above a `surge` given without
  its width, a MOSFET above its `pulse`; a diode whose pulse makes its
  junction hotter than the half sine of its `surge` over `surgeSeconds`
  does (D240); and a capacitor whose ripple current is above its `ripple`
  ([a pulse](#a-pulse), D206).

What is not a finding:

- A pin above its recommended current and not above its absolute maximum.
  The report says it beside the pin: the data sheet gives the pin's levels
  only up to that current.
- A group of an ATmega2560's pins that sinks or sources more than the sum
  its data sheet gives the group. The report says it beside the chip, with
  the pins of the group, from the time it was first so: the data sheet
  gives the levels of those pins only within it.
- A microcontroller's supply above the 5.5 V its data sheet runs it at and
  not above its absolute maximum of 6 V. The report says it beside the
  chip, from the time it was first so: the data sheet promises its figures
  only up to 5.5 V.
- What is over a rating in a state where two drivers hold a net to
  different levels. The `conflict` is found, and is the cause: the
  currents of that state are those of a short, and they are in the report
  all the same.
- A part over its rating again. As every finding, each kind is found once
  at each place: the first state in which a part is over its rating is the
  one found, and the most it carried is in `currents`.
- A pulse that a part's own figure of a pulse does not cover, as a current
  above a diode's `amps` that lasts longer than its `surgeSeconds`: the
  report says it beside the part ([a pulse](#a-pulse)).
- A diode's peak above its `surge` in a pulse whose heat at its junction
  stays below the hottest of the half sine of its `surge` over its
  `surgeSeconds`: its data sheet gives that peak for the half sine alone.
  The report says it beside the diode (D240).

### A pulse

The ratings of what a part takes for good are held to what lasts; a
capacitor's charge and a winding's change pass, and their peaks are held to
what a part takes in a pulse, where its data sheet gives it (D206). A part
may give the most current it takes in a pulse:

| Part | The figure | Its field | Where it is from |
| --- | --- | --- | --- |
| A pin of the chip | its absolute maximum, 40 mA (ATmega328P, ATtiny85, ATmega2560) | the engine's own | A §29.1, T, M §31: DC current per I/O pin |
| `diode` | its non-repetitive peak forward surge current, and the width of the single half sine it is given for, held by the heat of a pulse at its junction where the width is given (D240) | `surge`, `surgeSeconds` | its data sheet: the 1N4001's 30 A for a single half sine of 8.3 ms (N p. 2), 3.735 A²s, against its 3.7 A²s for fusing (N2 p. 1) |
| `mosfet` | its pulsed drain current, and the width of the pulse it is given for where its data sheet gives one | `pulse`, `pulseSeconds` | its data sheet: the AO3400A's 30 A, a width limited by its junction's temperature (Alpha and Omega's AO3400A, Rev. 3.1, July 2023, p. 1 and note C, p. 2) |
| `capacitor` | its ripple current, in amperes rms | `ripple` | its data sheet, at the frequency it gives it for |
| `diode` (D211) | its mean forward current over each second of the run, against its average rectified forward current | `amps` | its data sheet: the 1N4001's 1.0 A (N p. 2) |
| `supply` (D211) | the most current it gives in a pulse, and the width it is given for | `pulse`, `pulseSeconds` | its maker's: a USB port's or an adapter's limit of current |
| `mosfet` (D211) | the energy it takes in one avalanche, in joules | `avalanche` | its data sheet's single pulse avalanche energy, EAS: the IRLZ44N's 210 mJ (International Rectifier PD-94831, p. 1); the AO3400A gives none |

- **The peaks.** At each moment of the run's own, a part's current with
  what the capacitors and the windings carry then, as its most in the
  report is taken, is held to its figure of a pulse: above it is `over
  rating` at the part or the pin, with the peak, its time, and the figure,
  and the capacitor whose charge carries the most of it: "U1.PB1 carries
  200 mA at 0.1 s as C1 charges, above its absolute maximum of 40 mA. A
  resistor of at least 100 ohms between U1.PB1 and C1 keeps it within it."
  The resistance of the fix is what the way of the capacitor needs beside
  its own to hold its peak at the figure, rounded up to two figures. A
  pin's absolute maximum is also its rating for good, held to what lasts
  ([what is too much](#what-is-too-much)); the peak is held where a
  capacitor's charge or a winding's change carries the pin above what lasts.
- **A diode's surge by its heat** (D240). A data sheet gives a diode's
  surge current for one shape and width of pulse, a single half sine of
  8.3 ms (a half period of 60 Hz) or 10 ms (of 50 Hz), and what the diode
  takes is the heat of that pulse at its junction. Its I²t,
  `surge`² × `surgeSeconds` / 2, is 3.735 A²s for the 1N4001, the 3.7 A²s
  "for fusing" of its Vishay data sheet (N2 p. 1).
  - **The law.** Within a few milliseconds the heat of the junction has
    not reached the far side of the die, which is to it a body without end.
    A heat flux q into the face of such a body raises the face by
    2 q √(t / (π k ρ c)) after a time t, and a flux that varies by
    ∫ q(s) / √(π k ρ c (t − s)) ds, by superposing its steps (Carslaw and
    Jaeger, Conduction of Heat in Solids, 2nd ed., 1959, chapter II: the
    semi-infinite solid with a flux prescribed at its surface, and
    Duhamel's theorem). The heat is taken as the current's square, so a
    pulse makes its junction the integral of i(s)² / √(t − s) from where it
    begins, in A²√s over what its die and its package make of it, which
    the half sine and the pulse share. The half sine of `surge` and
    `surgeSeconds` makes it hottest after 0.668 of its width, at 1.1681 ×
    `surge`² × √`surgeSeconds`: 95.777 for the 1N4001. A pulse is over its
    rating where it makes it hotter.
  - **What it gives a flat pulse.** A flat current I for a time t makes
    the face 2 I² √t, so a flat pulse takes an I²t of 1.1681 × `surge`² ×
    √(`surgeSeconds` × t) / 2, which grows as the square root of its time:
    a pulse shorter than the width heats the junction before its heat
    spreads into the die, and takes less I²t than the half sine, not the
    same. For the 1N4001, a flat pulse of 1 ms takes 1.514 A²s, 38.9 A, and
    one of 2 ms 2.142 A²s, 32.7 A, where its Vishay data sheet gives a
    square pulse of 45 A for 1 ms and 35 A for 2 ms (N2 p. 1, Fig. 3), an
    I²t of 2.0 and 2.45 A²s: the law is the stricter of the two, by 14 % of
    the current at 1 ms and 7 % at 2 ms. A flat pulse of the whole width
    takes 4.36 A²s, 22.9 A, more than the half sine's I²t, as a flat pulse
    puts less of its heat at the middle; no data sheet's figure of one was
    read. A part's own points of a square pulse are not read: the run holds
    every diode by the law.
  - **The run.** Where a diode gives `surge` with `surgeSeconds`, a pulse
    begins at each moment of the run's own at which it carries forward
    more than `surge` / √2, 21.2 A for the 1N4001 (at or below it
    throughout, no pulse makes the junction hotter than the half sine
    does), though another pulse is held, and is held over the width from
    there. Of the pulses held at a time, the first holds all the heat the
    later ones hold and more, so it is the one held then, and a later one
    holds the diode once the first's width ends. The square of the forward
    current is worked out from the closed form of each state the pulse
    passes through, span by span between the run's moments, in pieces each
    held at its mean square: 16 to a span long beside the width where the
    current is steady, and where capacitors and windings move it 256, and
    pieces of a sixty-fourth of the state's shortest time constant or
    ringing period, to 4096. Where the heat passes the half sine's hottest,
    it is `over rating`, with the time it passed, found by halving the
    piece: "D1 carries a pulse from 0 s, 31 A at its peak, whose heat at
    its junction passes at 0.003116 s the hottest that a single half sine
    of 8.3 ms at its surge current of 30 A, 3.73 A²s, makes it: its I²t
    over its first 3.12 ms is 2.75 A²s, and a pulse that short heats the
    junction before its heat spreads into the die, so it takes less than
    the half sine's. A diode of a larger surge current, or more resistance
    in the pulse's way, keeps it within it." A peak above `surge` within it
    is said beside the diode, and the report says beside it its largest
    pulse, by its heat: "Its largest pulse, from 0 s, took 0.0189 A²s over
    its 8.3 ms (31 A at its peak), and made its junction at most 3.86% as
    hot as its surge's half sine of 3.73 A²s does."
  - **So.** A capacitor of 68 µF charging through a 1N4001 from 12 V
    behind 0.235 ohms, 31 A falling by 23.8 µs, makes its junction at most
    3.82 % as hot as the half sine (10.6 µs after it begins, by hand) and
    is no finding, where before D240 its peak of 31 A was `over rating`
    against the 30 A of a pulse of 8.3 ms; into 0.1 F, falling by 35 ms,
    the same peak passes the half sine's hottest at 3.116 ms, with 2.75 A²s.
    The same charge of 0.1 F switched in 6 ms after the 68 µF one, while
    the first pulse is held, passes it at 9.116 ms, held by a pulse of its
    own. A flat pulse of 25 A passes it 5.871 ms after it begins, though its
    peak is below 30 A, and one of 50 A for 1 ms, 2.5 A²s, below the half
    sine's I²t, at 0.367 ms.
- **A width.** A diode's `surge` and a MOSFET's `pulse` hold a pulse of up
  to their width: a current above the part's own `amps` that lasts longer
  than `surgeSeconds` or `pulseSeconds`, by the run's moments, is beyond
  what its data sheet gives, and the report says so beside the part, from
  when; a part that gives no width or no `amps` is held by its peak alone,
  and a diode that gives no width is held by its peak to its `surge`. The
  width is no rating of the run's: a longer pulse of the same peak may
  heat the part more, and the data sheet's curve of its surge against the
  length of the pulse, as the 1N4001's Fig. 3 against cycles of 60 Hz
  (N p. 3: 30 A for one, some 17 A for ten), is not read: the I²t of a
  diode's pulse is held over its first `surgeSeconds`, and what lasts
  beyond by its mean over each second.
- **A capacitor's ripple** is what heats it for good, by its rms. The run
  holds the mean of its current's square over each second of the run, from
  the start, to the square of its `ripple`: worked out exactly, as its
  charge is, over the spans of each second; a second that the run's end
  cuts short is taken over the whole second, the rest of it carrying
  nothing. Above it is `over rating`: "C1 carries 1.3 A rms over the second
  from 1 s, above the 1 A ripple current it is rated for. A capacitor rated
  for more ripple, several in parallel, or more resistance or inductance
  before it keeps it in its rating." A capacitor warms over seconds or
  more, so one second is the least of its time; a single charge counts in
  its second.
- **A part that gives no figure of a pulse** is held to none, and the
  report's `figures` says so beside it: `"surge": "the most current of a
  pulse is not held: give its surge current, \"surge\", with the width it is
  given for, \"surgeSeconds\""`. A typical figure of a kind is no part's
  own, and no pulse is held to it (D196).
- **A diode's mean** (D211) is what heats it for good, by its average
  forward current, as its data sheet rates it over a period of a wave of
  the mains. The run holds the mean of its current over each second of the
  run, from the start, to its `amps`, worked out exactly from what it
  carries in each state and on each winding's freewheel, as a capacitor's
  ripple is: "D1 carries 0.31 A on average over the second from 3 s, above
  its rated 0.3 A. A diode made for more, or less current through it, keeps
  it in its rating." What lasts is held to its `amps` too, as before.
- **Not held:** the peak of a part between two of the run's moments; a
  pulse's energy against the curve of a part's surge against its width,
  beyond a diode's heat over its width (D240); and the peaks of the copper,
  a resistor's heat, a regulator's current, a light, and a bridge, which
  are held to what lasts as before. A regulator's heat is held by its
  junction over time where its package's curve was read (D241).

### What is too little

Two findings say that a part has less than it needs, each at its place,
with the time the run first reached a state in which it was so, and with
the plain fix. As `over rating`, neither is found in a state where two
drivers hold a net to different levels.

- **`dim`**, at the light: a light that its levels light and that carries
  less than the 1 mA at which a light is seen
  ([a light that is lit](#a-light-that-is-lit)). The message gives its
  current, the voltage that drives its way (across the light while it
  carries nothing, as the circuit without the light has it), its own
  voltage at 1 mA, and its forward voltage at 20 mA. Where the voltage
  that drives its way is below its voltage at 1 mA, the voltage is what
  is too little: "D1 carries 0.133 mA while its levels light it, less
  than the 1 mA at which a light is seen: the 2.4 V that drives its way is
  below the 2.57 V it takes at 1 mA (its forward voltage is 3.3 V at
  20 mA). A light of a lower forward voltage, a higher supply, or a
  transistor that drives it from a higher supply lights it." Otherwise
  the resistance on its way keeps it below, and the fix is less of it;
  where one resistor alone is on its way, between the light and a net of
  no other part, the fix names it with the ohms at which the light
  carries 1 mA, rounded down to two figures: "R4 is 470 ohms: at 390 ohms
  or less D1 carries 1 mA." Where a side of the light is reached by
  nothing without it, as the node between two lights in a row, the voltage
  that drives its way is that across a resistance of a gigaohm in its
  place, which leaves the other lights of its way at the voltage at which
  they begin to conduct (D232). A light that its levels do not light, as one
  whose pin is low, is no finding, whatever it carries. This finding takes
  the place of D168's note beside a light that its levels light and that
  carries no current.
- **`low supply`**, at the microcontroller's `VCC`: a state in which the
  chip's supply, its `VCC` over its `GND`, is below the least its clock
  needs (the table of [the microcontrollers](#what-a-part-is-in-the-solve)):
  an ATmega328P needs 3.78 V at 16 MHz and 2.4 V at 8 MHz, an ATtiny85
  2.7 V at any clock up to 10 MHz, and an ATmega2560 4.5 V at any clock up
  to 16 MHz. Outside that area a chip may run, run
  wrong, or not start, and its data sheet promises nothing. A chip below
  1.8 V does not run at all ([power over time](#power-over-time)), and is
  not `low supply`. The message
  gives the clock, the supply, and the least supply, and the fix: a clock
  the supply allows, where one does, or a supply of the least or more. A
  chip at or below the level at which its brown-out detector holds it in
  reset does not run there either, and is not `low supply` (D245):
  "U1 runs at 16 MHz on 3.3 V, below the 3.78 V its data sheet asks at
  that clock. A clock of 13.3 MHz or less, or a supply of 3.78 V or more,
  keeps it within its data sheet." and "U2 runs at 8 MHz on 2.4 V, below
  the 2.7 V its data sheet asks at that clock. No clock of it runs on
  2.4 V: a supply of 2.7 V or more keeps it within its data sheet." A
  clock above 20 MHz, or above 16 MHz on an ATmega2560, is found at any
  supply, since no grade of the chip runs there. A battery runs down: two AA cells are 3 V new and
  below 2.7 V for much of their life, so the board is run at its end with
  the supply's `volts` written as a parameter and given another number by
  `set` ([the command](#the-command-for-agents)).

### A regulator's enable

```json
{ "name": "U1", "footprint": "sot23_5", "at": [8, -6], "value": "AP2112K-3.3",
  "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 },
  "model": { "is": "regulator", "volts": 3.3, "enable": "EN" } }
```

- `enable` names the regulator's enable pin, by a name of `pins` or the
  number of a pad; the part has it, or the model is an error of the file.
  `enableVolts` is the voltage over its `GND` from which the enable turns
  it on: a typical LDO's 1.5 V unless given, said as assumed, the least
  voltage at which D's part has its
  EN read high (D p. 8; it reads low up to 0.4 V, and between the two the
  part promises neither, which the run takes as off). A regulator of
  another enable gives its own. `enableVolts` without `enable` is an error
  of the file.
- An enable on its regulator's own input net follows the input (D195): a
  regulator whose input has no level, behind a power switch that is open at
  the start, has no input to float, and its enable is no finding `floating`.
  Before D195 such an enable was called floating at every start with the
  power switched off, and the run ended in 1.
- While its enable is below `enableVolts`, the regulator gives nothing, in
  the levels ([the circuit](#the-circuit)) and in the solve: what it feeds
  has no power, and `currents` has a `note` beside it from the time it was
  so, with the voltage of its enable: "From 0 s it gives nothing: its
  enable U2.EN is at 0 V, below the 1.5 V from which it gives." where it
  was so from then to the end of the run. One that gave for some of the
  run, behind a key, says the spans in which it gave nothing, the first
  five and how many more (D187): "It gives nothing from 0 s to 0.1 s, and
  from 5 s to 5.5 s: its enable U2.EN is below the 1.5 V from which it
  gives, at 0.000012 V at 0 s." An enable tied to `VIN`, or held high
  through a resistor, turns it on with its input; one tied to the ground,
  or driven low, holds it off, which is no finding, since a regulator may
  be meant to be off. The enable carries no current: a regulator may hold
  its EN low inside through megohms, as D's holds it through 3 MΩ (p. 8),
  which the solve leaves out.
- An enable that no level reaches, in no net or on a net that nothing
  drives and no resistor holds, is the finding `floating` at that pin
  before the run: a real regulator whose enable is left open is off where
  it holds the enable low inside, as the AP2112 does, and may be on or off
  where it does not, and the run takes it as off. The fix in the message
  is to tie it to `VIN` to keep the regulator on, or to hold it with a
  resistor and drive it from a pin.
- A regulator whose model names no enable is on whenever its input is, as
  before: a part whose `pins` name an `EN` that its model does not is run
  as if that pin were tied high.

### A USB-C sink

```json
{ "name": "J1", "footprint": { "file": "parts/usb_c.kicad_mod", "overEdge": true }, "at": [0, -9.5],
  "pins": { "VBUS": "A4", "GND": "A1", "CC1": "A5", "CC2": "B5" },
  "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "cc": ["CC1", "CC2"] } },
{ "name": "R1", "footprint": "0603", "at": [-1.6, -2.8], "value": "5.1k", "model": "resistor" },
{ "name": "R2", "footprint": "0603", "at": [1.6, -2.8], "value": "5.1k", "model": "resistor" }
```

A charger with a USB-C plug gives VBUS only to a device that says it is a
sink: through its receptacle's CC pins, each held to the ground by its Rd
of 5.1 kΩ (U §4.11.1, Table 4-28). A plug meets one of the two pins, by
the way round it is put in.

- `cc` names the two CC pins of the supply's part, by names of `pins` or
  the numbers of pads, each a pin the part has. A supply without `cc`
  gives its volts as before.
- `"ccDetects": true` says that the sink detects the current a source
  advertises on CC, by the voltage of its pins: Default USB power, 1.5 A,
  or 3 A. False, or left out, says it does not. `ccDetects` without `cc`,
  and one that is not true or false, is an error of the file.
- A CC pin has its Rd where the whole resistance from its net to the
  ground, the net of a pin of the supply at 0 V, through the parts with the
  model `resistor`, is within 5.1 kΩ and 20%, 4.08 kΩ to 6.12 kΩ, for a
  sink that does not detect the current a source advertises, and within
  5.1 kΩ and 10%, 4.59 kΩ to 5.61 kΩ, for one that does (U Table 4-28 and
  its note 2: Rd is the whole resistance into CC). The run works it out as
  the solve gives it with 1 V on the pin and nothing else: two resistors
  of 2.7 kΩ and 2.4 kΩ in a row are an Rd, as two of 10 kΩ side by side
  are, and 5.1 kΩ beside another 5.1 kΩ is none. A resistor whose ohms are
  not known, for want of a `value`, on the way from the pin to the ground,
  counts as its Rd.
- With neither pin so, the supply's pins above 0 V give nothing, and each
  CC pin is the finding `no pull-down` before the run, which says that a
  charger then gives no VBUS. What the supply feeds has no power, so the
  microcontroller is `no power` after them, as on a board without its
  supply.
- With one pin so, the supply gives, and the other pin is `no pull-down`:
  the plug works one way round and not the other.
- A whole resistance outside the range, as 10 kΩ, is no Rd: `no
  pull-down` gives it with the resistors on its way and the range: "J1.CC1
  has 10 kilohms to the ground through R1, outside the 4.08 kilohms to
  6.12 kilohms of a sink's Rd".
- **The capacitance on its VBUS** (D211). A sink may show 10 µF on VBUS at
  its connector and no more: Texas Instruments' TUSB422 gives a sink's
  external bulk capacitance on VBUS at its connector as 1 to 10 µF, and to
  100 µF only after a negotiation of USB Power Delivery, which the run's
  sinks do not make (SLLSEW6C, section 6.5, p. 6, C(SNK) and C(SNKPD)). A
  source takes more for a short and cuts VBUS, or its limit of current
  trips at the inrush, which is a rule of the port and not of a part: so a
  supply with `cc` is held to it, by the capacitors between a net its VBUS
  reaches and one its ground reaches, each through resistors and inductors
  alone, added. Above 10 µF is `over rating` at the supply's VBUS before
  the run: "J1 is a USB-C sink with 470 µF on its VBUS at its connector
  (C9), above the 10 µF a sink may show there: a source may take it for a
  short and cut VBUS, or its current limit trips at the inrush. Less
  capacitance on VBUS, or a load switch with a slow start between VBUS and
  the larger capacitors, keeps it within it." A capacitor behind a
  regulator, a switch, or a diode is not on VBUS at the connector. A
  supply without `cc`, as a receptacle of USB 2.0, is held to none: the
  run does not know it is a port of USB.
- Not modelled: the current a source offers on CC, D+ and D−, a board that
  is itself the source, a cable whose plug is on the board, and a
  negotiation of USB Power Delivery.

### Power in is power out

What each part of a state at rest takes is counted by all its elements
(D197), from their voltages and currents in the solve: what a supply gives
from its cells or its source; what a motor delivers to its shaft, its
turning's voltage times the current that drives it against it; and what
turns into heat and light in each part, a resistance's current squared
times it, a light's or a diode's voltage times its current, a regulator's
input less its output, a supply's and a winding's own resistance, a sensor's
output stage. What the supplies give is what every part delivers and loses,
by Kirchhoff's two laws, and no part but a supply gives power: a sensor's
output stage is fed by its own supply ([an analog sensor](#an-analog-sensor)).
The run counts it for each state; the report's `watts` stay what a part
turns into heat where it heats.

### What the report says of the currents

The report of a run whose board has a supply has `currents`:

The board of criterion 1 with a battery of 220 mAh in place of its supply,
run as there:

```json
"currents": {
  "supplies": { "J1": { "amps": 0.0273, "at": 0.5, "average": 0.0144, "hours": 15.3 } },
  "parts": {
    "U1": { "amps": 0.0273, "at": 0.5, "pins": { "PB5": { "amps": 0.00877, "at": 0.264569 }, "PD3": { "amps": 0.00877, "at": 0.5 }, "PD2": { "amps": 0.000143, "at": 0.5 } } },
    "R1": { "amps": 0.00877, "watts": 0.0254, "at": 0.264569 },
    "D1": { "amps": 0.00877, "watts": 0.0165, "at": 0.264569, "note": "Its colour is not named in its \"value\", so it is taken as red, at 2 V at 20 mA: name its colour, as \"value\": \"green\", or give its \"volts\"." },
    "R2": { "amps": 0.00877, "watts": 0.0254, "at": 0.5 },
    "D2": { "amps": 0.00877, "watts": 0.0165, "at": 0.5, "note": "Its colour is not named in its \"value\", so it is taken as red, at 2 V at 20 mA: name its colour, as \"value\": \"green\", or give its \"volts\"." },
    "SW1": { "amps": 0.000143, "at": 0.5 }
  }
}
```

- `supplies` has each supply: the most current it gave (`amps`), with the
  time `at` of the state in which it first gave that much; its `average`
  over the run, the current of each state weighted by the time the run
  spent in it; and with a `capacity`, `hours`: how long the battery lasts
  at that average, what it holds at the start over it. A battery with a
  `curve` has `charge`, what it holds at the end in milliampere-hours, and
  `volts`, its open-circuit voltage then (D243); a supply with `limitAmps`
  that gave it, `limited`, the first moment it did (D244).
- `parts` has each other part with a model, in the order of the file: the
  most current it carried (`amps`), with its `at`, and for a resistor, a
  light, and a regulator its power in that state (`watts`), which a
  resistor turns into heat, a light into heat and light, and a regulator
  into heat. A regulator's current is what it gives. A microcontroller's,
  a logic part's, a clock's, a reset's, and an `i2c` part's is what comes
  in at its `VCC`, and `pins` has each other pin of it that carried a
  current, with its most and its `at`. A part that carried nothing has
  `"amps": 0` and no `at`. A MOSFET has `watts`, the most heat it had in a
  state, its conduction and its switching, and `junction`, the temperature
  of its junction then, to three figures, where it had a package or its
  `watts` to be held by (D191, [a MOSFET's heat](#a-mosfets-heat)).
- A `note` stands beside a part or a pin where the solve took something
  the reader is to know: a pin above its recommended current, a
  microcontroller whose supply is above the 5.5 V its data sheet runs it
  at, a group of an ATmega2560's pins above its sum, a light whose colour
  is not named, a part held to no heat, a
  regulator in dropout (with its input, what it drops at its current, its
  `dropout` at its `amps`, and what it gives), a regulator that its enable
  holds off, each with the time it was first so. A light that its levels light and that carries less than
  1 mA is the finding `dim`, and no note.
- A regulator whose most is above its rated `amps` only at a moment, as
  the capacitors on its output charge through it at a power-up, says so,
  since the run does not follow its own limit of its current (D211): "It
  gave 1.75 A at 0.000011 s, above the 1.5 A it gives for good: what it
  gives at a moment, as the capacitors on its output charge through it, is
  held to no rating, and the run does not follow its own limit of its
  current, which holds it lower in the part." One found above its rating
  for good is `over rating`, and has no such note.
- A number is given to three figures, and a time to a millionth of a
  second.
- A run whose currents are not worked out, as for a resistor without a
  value, has `currents` with a `note` that says why, and nothing else. A
  run with states that were not worked out has a `note` that says for how
  long.
- A run of no time, as of a board whose microcontroller has no power,
  has the currents of the board as it stands, and no `average`.
- `nets` has the voltage of each net a part's pin is on
  ([D247](../decisions.md#d247--the-report-gives-the-voltage-of-each-net-a-parts-pin-is-on-new-2026-12-13)),
  by its name in the file's `nets` and in their order, where a source
  reached it: over the pin at 0 V that its island's voltages are over
  ([the solve](#the-solve)), on a board of one supply that supply's 0 V. A
  net that stood at one voltage, to three figures, has `volts`; any other
  its `least` and its `most`, each with `leastAt` and `mostAt`, the time it
  first came to it, taken as a part's most is: in each state as it is
  first worked out, and at each of the run's moments where capacitors and
  windings move it. A net that no source reached is not listed, nor a pin
  in no net. A supply of 5 V and 1 ohm whose load of 50 ohms a pin
  switches on at 0.2 s through a MOSFET:

  ```json
  "nets": {
    "V5": { "least": 4.9, "leastAt": 0.2, "most": 5, "mostAt": 0 },
    "GND": { "volts": 0 },
    "LOAD": { "least": 0.0047, "leastAt": 0.2, "most": 5, "mostAt": 0 },
    "GATE": { "least": 0, "leastAt": 0, "most": 4.9, "mostAt": 0.2 }
  }
  ```

  A builder reads here the rail a part is fed from, and how far it sank
  under a load. Before D247 the report gave the currents of the parts and
  not one voltage, and a builder of a radio on a regulator's 3.3 V could not
  see the rail it fed from.
- A measured pin in `analog` that read the circuit's voltage has that
  voltage as `volts`, of the last time it was measured: on a chip with a
  sample-and-hold, the voltage it held then (D246).
- `notModelled` of a run whose currents are worked out is: "What changes
  within a state beside the charges of capacitors, the currents of
  windings, and the pieces of lights, diodes, and regulators they carry,
  signals that alternate, a regulator's own limit of its current, the
  figures of parts away from 25 °C, the timing of parts other than the
  microcontroller, and whether the copper joins the nets." (D211)
  The air of the run rates the heat a regulator takes, and changes no
  figure (D173).
- `figures` says beside a diode, a MOSFET, and a capacitor that gives no
  figure of a pulse that its pulse is not held ([a pulse](#a-pulse)), and
  beside an inductor that gives no `amps` that its current is not held.
- A diode that carried a winding's current on its freewheel (D211) has
  `mean` beside its most: the most of its mean current over a second of the
  run, and the second it was in, `{ "amps": 0.104, "from": 73 }`. A MOSFET
  that took a winding's energy in avalanche has a `note` with the most
  energy of an avalanche and when, and the `figures` of its `drainVolts`
  where it gives none.

**How long a battery lasts.** `hours` is what the battery holds at the
start, its `charge` or else its `capacity`, over the average of this run,
as if the board did what it did in the run for as long as the battery
lasts: run it for long enough to pass through what it does. It is how long
the battery lasts from the start of the run, not what is left of it after
the run, which its `charge` at the end says where it has a `curve` (D243).
The microcontroller is taken as running all the time, so firmware that
sleeps lasts longer than the hours say; a battery gives less than its
capacity at a high current, in the cold, and near its end, so it lasts
less. The hours compare two designs; they are no promise.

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
| `clock` | `OUT`, `VCC`, `GND` | `hertz`; and for the currents `amps` | while it has power, drives `OUT` low and high in turn, a whole number of times a second, beginning low: it first rises after half a period |
| `reset` | `OUT`, `VCC`, `GND` | `seconds`; and for the currents `amps` | while it has power, holds `OUT` low for that long from the start, and high after: what resets a board when it is switched on |
| `logic` | `VCC`, `GND`, and the ports of its netlist that the board uses | `netlist`, the path of the file from the board file's folder; `top`, the name of the module where the file has several; and for the currents `amps` | runs the gates: reads its inputs from their nets and drives its outputs |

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
- **The schematic.** The run is the board's, not the view's: the schematic
  has the same Run, which is Stop while the board runs, and shows the same
  run. Switching between Board and Schematic leaves the board running; a
  view other than the two, Source, ends it
  ([the schematic](schematic.md#a-run-in-the-schematic), D194).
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
- **A display** (D207). An SSD1306 of the board is drawn in the place of its
  part while the board runs: its panel's pixels as the run gives them, a lit
  one in the panel's white at the strength of its contrast and a dark one
  black, in the largest rectangle of the panel's shape that the place
  holds, centred, its first row toward the place's top as the part is
  turned. Each pixel is a square of its own while it takes a pixel of the
  screen or more; smaller, neighbouring pixels are blended, so that a line
  one pixel wide stays to be seen, dimmer. The worker tells the view the
  pages of the panel that changed, at most 30 times a second, and the view
  draws those again. A display of the
  side that is not looked at is drawn fainter, as a light of that side is.
  When the run stops, the display goes dark with the lights. The schematic
  shows the same pixels in the box of the part's symbol
  ([the schematic](schematic.md#a-run-in-the-schematic)).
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
  like the others. Of a bus, the view shows a display's pixels and no
  traffic; it gives a sensor chip no quantity, so on a board alone its
  outputs read 0 and its temperature the air's, as in a run whose request
  gives none, and it gives no voltage. The
  findings of [the currents](#the-currents-of-a-run) are lines like the
  others, and nothing else of the currents is shown yet.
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
  entry, and a chip of several, as the ATmega2560, has one for each port
  that sent, in the order they first sent.
- *Where a finding is.* A finding at a pin (`floating`, also of a
  regulator's enable, `unknown`, `no power`, `no pull-up` at the chip's pin
  of the bus, `not on the bus` at the pin of the part, `over rating` of a
  pin of the microcontroller or of its `VCC` or `GND`, `low supply` at the
  microcontroller's `VCC`, and `no pull-down` at the CC pin of a USB-C
  receptacle) is at the pad of that pin; one at a part (`no resistor`,
  `dim`, `unsettled` of a logic part or of the solve of the currents,
  `same address` at the second of the two parts, `wrong mode` of a part on
  the SPI bus, and `over rating` of a light, a resistor, a regulator, a
  supply, or a part on a bus) on the middle of the part; a `floating` select
  or address pin of a part on a bus, and a `conflict` of two parts selected
  at once, at the part's pin (D207); a `conflict` at
  the pad of the pin of the microcontroller among the pins that hold the
  net, and at the first of them when the microcontroller is none of them,
  as on a board that has none. `over rating` of a heater is on the middle
  of its part, and `too hot` is at a body, which is no part of the board: a
  line that shows no place. A finding whose pad the
  board does not have is a line that shows no place. The places carry the
  mark of what is not right, as those of the check do. The lines of a run
  stand after those of the check. With a new start they go, and with them
  their marks and a ring around the place of one of them.
- *No power.* For a microcontroller without its supply at the start, the
  time reads "No power", no light is lit, and no button is pressed; where
  nothing on the board could give it power, the findings say which supply
  pin reaches no level. The control stays Stop: the run starts when the
  file is put right. A logic part or a clock without its supply drives
  nothing; the rest of the board runs on, and the time is shown. The view
  does not run a board whose chip has no power at its start yet, as the
  command and a world do ([power over time](#power-over-time)): a key that
  a person turns in the board view to power the board is a later part
  (D187).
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
  at least 10 times a second. What changed includes, for the schematic,
  the nets whose level or voltage changed and the parts whose current,
  speed, or angle changed, each to three figures, and all of them with the
  first frame; a net that rose twice or more since the frame before is
  told by its share of the time high instead, which the run takes from
  every change of the net's level it works out, as a light's share is
  taken (D194). What is not known is asked of the runner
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
  time (1 when left out, at most 600), and prints the report. `firmware`
  names the file to run in place of the one the board file names. `press`
  presses buttons: each at a time, for a time.
- `serial` sends text to the chip's [serial input](#serial-input): each
  text at a time, in seconds, and on a chip of several serial ports at
  the port whose receiving pin it names, `{ "at": 0.2, "text": "on\n",
  "pin": "U1.PJ0" }`; without `pin`, at the chip's first port. An entry
  may send `lines` or a `file` in place of `text`, and with `after` a line
  at a time, each after the board's answer to the one before, with `wait`
  the most a line waits for it
  ([a line at a time](#a-line-at-a-time-as-a-host-sends), D190). `analog`
  gives voltages to pins
  [the chip measures](#what-the-chip-measures), each pin as `PART.PIN`
  with its volts, 0 or more, for the whole run.
- `"set": { "ldr": 200000 }` gives parameters of the board file other
  numbers for this run, as `set` does for a world
  ([parts that move](worlds.md#parts-that-move)): the board is read as if
  the file gave those parameters these numbers, and every number written
  as an expression over them follows, such as a resistor's `ohms` or a
  supply's `volts`. A parameter the board takes from a file it shares
  sizes with is one of them too. So one file runs at two values of a
  sensor, or at the voltage of a battery near its end, and is not
  changed. Each is a number, or an expression of numbers in quotes,
  `{ "tilt": "0.5 + 0.1 * sin(5)" }`, worked out as the file's are (D195):
  an expression that names a parameter is refused, since the parameters
  are what `set` changes. A name that is no parameter of the file is an
  error at `set.NAME`, with the parameters there are, and `set` that is no
  object of numbers and expressions is refused in words. The board view
  runs the file as it is.
- `"ambient": 60` gives the temperature of the air around the board, in
  degrees Celsius: 25 unless given. It rates the heat a
  regulator takes ([what a part is in the solve](#what-a-part-is-in-the-solve)),
  so a board for a warm box is run in its air without a change of the
  file. A number from −40 to 125 is taken, or an expression of `t`, the time
  of the run in seconds, in quotes, whose value stays within them over the
  run, worked out every tenth of a second to hold it so (D210):
  `"ambient": "20 + 0.01 * t"`, a room that warms. A body of the board loses
  its heat to the air of each moment, exactly where the air goes in a
  straight line through a span of the run, so that it follows the air by
  its own time constant; a thermistor without a body and a sensor chip's
  temperature without a body take the air of each moment; the heat a
  regulator and a MOSFET take is rated with the air at the run's start.
  Anything else is refused in words. It is the run's, as `set` is: the air
  is where the board is used, not a rule of how it is made, which the
  board's `rules` hold for the router, the check, and a factory. The board
  view runs in air of 25 °C.
- `"every": 0.05` is the time between two samples of a body's temperature
  in the report's `heat` ([running a world, "Heat"](world-running.md#in-a-boards-report-heat)),
  as for the joints of a world: a whole number of milliseconds, the samples
  as far apart as it asks, 2001 at most (D195); without it 0.1 s, further
  apart for a run of more than 20 s, so that a body has 201 samples at
  most. A board without bodies takes it and reports as without it.
- `"sense": { "U3": { "acceleration": ["sin(30 * t)", 0, "cos(30 * t)"], "rotation": [0, 30, 0] } }`
  gives a sensor chip ([a sensor chip](#a-sensor-chip)) the quantities it
  senses over the run, as a test fixture moves the board on the desk (D207):
  by the part's name and the quantity's, a number or an expression of `t`,
  the time of the run in seconds (with `+ - * /`, parentheses, `min`, `max`,
  `abs`, `sqrt`, and `sin`, `cos`, `tan` of degrees), for a quantity of one
  value, and a list of three for one of three axes, `x`, `y`, `z`. What it
  does not give is 0, and a temperature the air's. The quantities of the
  world's senses are in their units: acceleration in g (1 g up, along `z`,
  for a board lying still), rotation in degrees a second.
- **Every sensor takes what it reads in the same form** (D210), by the
  part's name and the thing it reads:
  - an analog sensor ([an analog sensor](#an-analog-sensor)) its own
    quantity, whatever it is, one value for a sensor of one output and a
    list, one for each of its `outputs` in their order, for one of several:
    `"U5": { "moisture": "60 - 2 * t" }`, `"U4": { "acceleration": [0, 0, 1] }`.
    It reads what is given at its `every`, a millisecond unless its part
    gives one, with its `delay` and a normal `noise` of its deviation drawn
    from a sequence seeded by the part's name and the output, so the same
    request reads the same, as a world's sense reads it; before its first
    reading comes out it reads what is given at 0;
  - a potentiometer its `wiper`, from 0 at pad 1 to 1 at pad 3 and held
    within them, as a hand turns its shaft: `"RV1": { "wiper": "0.5 + 0.4 * sin(36 * t)" }`;
  - an encoder its `cycles`, the cycles it has turned: `"ENC1": { "cycles": "20 * t" }`,
    a turn a second of an encoder of 20 cycles a turn. Each quarter of a
    cycle it passes is an edge of one contact at its own time, where the
    cycles pass it going in a straight line between two of the run's
    milliseconds, so that no edge is lost at any speed;
  - a sensor chip its quantities, as above;
  - and a button its `press`.
  A value given is taken at each millisecond of the run, and set where it
  changed; a part sensed for what it does not read, a value of the wrong
  count, and an expression that names anything but `t` are refused in words
  that say what the part reads. An expression that cannot be worked out at
  a moment, as `1 / t` at 0, gives 0 there.
- **What the report says it was given** (D210): `given`, each part the
  request gave something, by the thing it reads, with what it was at the
  start and the end of the run and its least and most (a list, one for each
  output or axis, where it has several), and the `unit` of a quantity of an
  analog sensor; of an encoder its `cycles` at the end and how many `edges`
  its contacts made. `notModelled` ends with one more sentence: "What `given`
  holds is the request's, as a test fixture gives it, and not worked out by
  the run."

  ```json
  "given": { "U5": { "moisture": { "unit": "%", "start": 60, "end": 40, "least": 40, "most": 60 } },
             "ENC1": { "cycles": { "end": 10, "edges": 40 } } }
  ```
- `"time": { "U3": "2024-02-28T23:59:50" }` gives a part that keeps time
  the date and time its count holds at the run's start, by the part's name,
  in place of its model's `time` (D213): a clock set before the run, which
  its battery kept ([a part that keeps time](#a-part-that-keeps-time)). A
  `time` of a part that keeps no time, a date that is no date, and a year
  outside 2000 to 2099 are refused in words.
- `"pictures": [{ "part": "U5", "at": 0.5, "out": "oled.png" }]` writes a
  picture of a display at a moment of the run (D207): its panel as it was
  then, each pixel four pixels of the picture square, lit ones white at the
  strength of the contrast and dark ones black, as a PNG at `out`, from the
  folder the command runs in, its folder made where it is not there, as a
  world's `pictures` are written. At most 20 pictures; one at the run's end
  is at `for`. The report's entry of
  the display in `displays` says each picture with its time, the pixels it
  has lit, and where it was written.
- A request that cannot be run is refused in words that name what is
  wrong and what there is: text for a board without a microcontroller or
  for a chip without a serial port; text for a pin that is no receiving
  pin of the chip, with those that are; a voltage for a part that is not the
  microcontroller, or for a pin the chip does not measure, with the pins
  it does; a `sense` of a part that reads nothing a request gives (a sensor
  chip, an analog sensor, a potentiometer, or an encoder), of a thing the
  part does not read, with those it does, of a count of values that is not
  the part's, and an expression that names anything but `t`; an `ambient`
  that is no number and no expression of `t`, or whose value leaves −40 to
  125 in the run; and a picture of a part that is no display, at a time
  outside the run, or more than 20 of them.
- It exits with 0 when the board ran and nothing was found, and with 1 for
  a finding, an error of the file, a firmware or a netlist that cannot be
  read or run, a request that is refused, or a board with neither a
  microcontroller nor logic. A resistor's `value` that is no number of
  ohms, on a board with a supply, is an error of the file and is printed
  as one (`errors`, each with its `path` and `line`).

```json
{
  "ok": true,
  "ran": 2,
  "chip": { "part": "U2", "is": "attiny85", "clock": 8000000 },
  "serial": [{ "pin": "U2.PB1", "baud": 9615, "text": "hello\n" }],
  "lights": { "D1": { "on": [[0.264569, 0.514569], [0.764569, 1.014569], [1.264569, 1.514569], [1.764569, 2]], "times": 4 } },
  "nets": { "LED": { "rises": 4, "frequency": 2, "duty": 0.5, "from": 0.264569, "to": 1.764569 }, "SPARE": { "rises": 0 } },
  "presses": [{ "part": "SW1", "at": 0.5, "changed": true }],
  "findings": [],
  "notModelled": "Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets."
}
```

- `ran` is how long the board ran, in seconds of its own time: the
  request's `for`, and 0 for a board whose microcontroller nothing could
  give power. `chip` has `powered` where the chip did not have power for the
  whole run: the spans in which it had power, `"powered": [[0.1, 2],
  [2.5, 6]]` for a key that turned the board on at 0.1 s, off at 2 s, and on
  again at 2.5 s, and `[]` for a chip that never had power
  ([power over time](#power-over-time)).
- `serial` is what the chip's serial port sent, by the pin it left on, with
  the speed it was sent at. A chip without a serial port of its own has
  none: a line that firmware makes by toggling a pin shows as that net's
  rises. A line that sent more than 100,000 characters has its newest
  100,000, and `sent`, how many it sent (D185), so that the report of a
  long run stays compact. What it sends after a power-up follows what it
  sent before.
- `lights` gives each LED the spans of time it was on, in seconds to a
  millionth, and how many times it came on. A light that changes more than 50 times a second
  is given as `frequency` and `duty` in place of its spans, with `from`
  and `to`, as a net is.
- `nets` gives each net that a pin of the microcontroller, an output of
  logic, or an output of a part of registers (D213) drove how often it rose,
  and its frequency and duty when its rises are evenly spaced. A net that was driven and never rose is there with no
  rise, so that a line that stays low is told from one that is not there.
- The `frequency` and the `duty` of a net, and of a fast light, are of one
  span: from its first rise to its last, which the report gives as `from`
  and `to`, in seconds (D175). The frequency is one less than the rises
  over that span, and the duty the share of that span the net was high (a
  light on). So the light of three blinks of 20 ms every 40 ms at the start
  of a run of 2 s is `"rises": 3, "frequency": 25, "duty": 0.5, "from":
  0.000775, "to": 0.080778`: it blinked at 25 Hz for 80 ms, and did not
  for the rest.
- The lines of the chip's own serial and bus hardware are not moved bit by
  bit ([the buses](#the-buses)): a net of the chip's serial output, of the
  clock or the data that goes out of its SPI bus, or of a line of its I2C
  bus, that is in `nets` while that hardware sent on it in the run, has a
  `note` beside its rises: "U1.PD1 sent 8 bytes of the serial port, which
  are in "serial": a run gives what the chip's serial and bus hardware
  sends as bytes, and does not move its line bit by bit." The rises are
  those of the port alone.
- `"watch": ["LED", "U3.count"]` with the request watches nets, by their
  names, and signals of logic, as `PART.signal` by the names the
  description gives them and the synthesizer kept: 32 at most. The report
  has `watched`: for each, how many times it changed, and its first 200
  changes, each with its time to a millionth of a second and what it
  became: a net's level, or a signal's number, which is null while a bit
  of it is not known. The first entry is where it began, and no change.
  Where it changed more often than its list holds, `kept` says how many
  entries the list kept, so that a list cut at 200 of 39,896 changes says
  so (D187). A net that a weak high and a weak low both reach is watched at
  the level of its voltage where the currents are worked out ([the level of
  a net that both reach](#the-level-of-a-net-that-both-reach)). A name that
  is neither is refused with the names there are.
- `presses` has each press of the request, and whether a net changed its
  level at the moment of it. A press that changed nothing joined nothing
  new: a button wired to the level its pin already has, or to nothing.
- No list is longer than 200 entries; beyond that the report gives the
  count.
- A run of a board with a supply has `currents`, and the `notModelled`
  of a solve at rest where they are worked out:
  [what the report says of the currents](#what-the-report-says-of-the-currents).
  The report above is that of a board whose currents are not worked out.
- A run of a board with bodies has `heat`: each body's temperature over the
  run, and each heater's share of time on and its energy
  ([running a world, "In a board's report: heat"](world-running.md#in-a-boards-report-heat)),
  and its `notModelled` says what of heat is not modelled.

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
  text had arrived. The lines sent a line at a time are in `streamed`
  ([a line at a time](#a-line-at-a-time-as-a-host-sends), D190).
- `i2c` is there once the chip's I2C hardware began a transfer: the pins
  of the bus, the speed the firmware set, how many transfers there were
  (`count`), and the first 200 of them. `is` is `write` or `read`;
  `acknowledged` is whether a part answered the address; `acks` has, for
  each byte of `bytes`, whether it was acknowledged. A transfer of more
  than 200 bytes has its first 200 and `length`, how many it had.
- `spi` is there once the chip's SPI hardware sent a byte: the pins, the
  speed, the `mode` it last sent in, its `order` where it sent the lowest
  bit first, how many bytes (`count`), and the first 200, each with its
  time, the byte that went `out`, and the byte that came `in`.
- `devices` has each part with the model `i2c` or `spi`: on I2C its
  `address`, the one it last answered at for an address its pin sets, and
  how many transfers `addressed` it; on SPI its `select` pin and how many
  transfers `selected` it; on both how many of them wrote to a register
  (`writes`), the first 200 of those in `written`, each with its time,
  the `register` it began at, and its `bytes` (the first 200, then
  `length`), and `registers`, what its registers hold at the end where
  that differs from the start, when any does (a register of several bytes
  as one number), but those of a sensor chip's outputs and of a count,
  which say their own. A part that is never
  addressed because the chip has no hardware of its bus that is run, or
  because the board has no microcontroller, has a `note` that says so. A
  part that keeps time has `clock`
  ([a part that keeps time](#a-part-that-keeps-time), D213), and a part
  whose firmware wrote a field the run does not run has `notRun` (D213). A
  sensor chip has `senses`: each quantity with the settings it ended at
  (`scale`, `range`, `rate`, `bandwidth`, `delay`, and the deviation of its
  `noise` at them) and its `readings`, and a `note` where it made none
  (D207):

  ```json
  "devices": { "U2": { "address": 104, "addressed": 52, "writes": 3, "written": ["…"],
    "registers": { "26": 3, "27": 8, "107": 1 },
    "senses": { "acceleration": { "scale": 16384, "range": 2, "rate": 1000, "bandwidth": 44, "delay": 0.0049,
      "noise": 0.002653, "readings": 1980 } } } }
  ```
- `displays` has each SSD1306 (D207): its `bus`, its `address` on I2C,
  whether it is `on` and its panel `lit` at the end, its `contrast`, how many
  of its pixels are lit at the end (`pixels`), how many `commands` and bytes
  of `data` it took, its `pictures` with their times, the pixels lit in
  each, and where each was written; and a `note` where it was never turned
  on, where its panel had no voltage while it was on, and where a scroll was
  turned on.

  ```json
  "displays": { "U5": { "bus": "i2c", "address": 60, "on": true, "lit": true, "contrast": 207,
    "pixels": 412, "commands": 26, "data": 1024,
    "pictures": [{ "at": 0.5, "pixels": 412, "written": "oled.png" }] } }
  ```
- `analog` has each pin that was given a voltage or was measured: the
  `volts` it was given, or else the circuit's voltage it was last read
  at, the reference it was last read `against`, how
  many `times` it was measured, and what it last `reads`. A pin that was
  measured with neither a voltage given nor one of the circuit has
  `"reads": 0` and a `note`. A pin that
  was given a voltage and never measured has `"times": 0`.
- A time in these lists is in seconds to a millionth, as everywhere.

## The engine and what ships

- The microcontroller is run by avr8js (MIT), at one exact version, behind
  the adapter of the board engine. It gives the instruction set and the
  chip's timers, ports, serial ports, I2C and SPI hardware, and its measuring
  of voltages; which of them a chip has, and
  at which addresses, is BaseHalf's own table for each chip. The EEPROM and
  the watchdog of each chip are BaseHalf's own code (D212):
  `boardEeprom.ts` and `boardWatchdog.ts`, by each chip's data sheet, where
  avr8js's EEPROM timed a byte as its erase and its write added, and its
  watchdog counted 128 kHz, could not set WDE without the timed sequence,
  and reset the chip by clearing its processor's list of clock events, which
  stops its timers. What each chip runs and does not is its description,
  `basehalfBoardChipBlocks.ts`, which the adapters read
  ([what is not run, said](#what-is-not-run-said)). Which pins
  they are on is a table of the runner's, so that a run knows a chip's
  bus without the emulator. Where avr8js gets the ATmega2560 wrong, the
  adapter puts it right: a return to an address whose lower 16 bits are
  0, and the third output of a timer of 16 bits in fast PWM
  ([the ATmega2560](#the-atmega2560)).
- **A compare after the bottom** (D187), on every chip and every timer. In
  fast PWM a timer's output takes the level of its bottom when its count
  starts again from 0, and that of its compare when the count reaches
  OCRnx: with OCRnx at 0, the bottom's for one count, "a narrow spike for
  each TOP+1 timer clock cycle" as the data sheets of the ATmega328P and
  the ATmega2560 say. avr8js counts what passed since it last counted,
  which for a timer without a prescaler is several counts after an
  instruction of several cycles, and where those pass both the bottom and
  the compare it takes the compare first and the bottom last: the output
  kept the bottom's level for the whole period. So a wave of a duty of a
  count or two was at times one of the whole period, and the trial's ramp
  of 20 kHz, which starts at a duty of one count, drove its motor fully
  for whole periods, once for a millisecond, in which its winding's
  current rose to 1.31 A. After a count that passed the bottom, the
  adapter gives the output the compare's level where the count is at OCRnx
  or beyond, with OCRnx as it is from that bottom on, and one count later
  where OCRnx is 0 and the count is at 0. The ramp's pulses are now each a
  count long, and its motor's current at its start a few milliamperes.
- The chip tells the runner what its bus hardware does and is answered:
  a start, an address, a byte written, a byte read, a stop; a byte on
  SPI, with the mode and the order of its bits that SPCR sets; a pin it
  measures; and a byte its receiver took or lost. The parts on the buses,
  the sensor chips and their register maps, the SSD1306, the traffic, and
  the findings of a bus are BaseHalf's own (`basehalfBoardBus.ts`,
  `basehalfBoardRegisterParts.ts`, `basehalfBoardRegisterMap.ts`, and
  `basehalfBoardDisplay.ts`, with the reader of a register map from a file
  apart in `basehalfBoardRegisterMapReader.ts`, which the engine's own
  sources do not import), and run in tests with a chip that is played by a
  script.
- The circuit, the models of parts, the reading of firmware files, and the
  report are BaseHalf's own, in `platform/basehalfBoards`, and run without
  the adapter in tests, with a microcontroller that is played by a script.
- So is the solve of the currents: the equations of a state and their
  elimination, the lights and regulators as pieces of straight lines, the
  figures of the parts with their sources, and the reading of ohms and
  colours. No library and no simulator is taken.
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
- **A timer's count in place** (D192): the engine's chip makes the count
  of a timer in which nothing falls itself, as avr8js's own count would,
  and leaves every other count and event to avr8js
  ([how a run keeps up](#how-a-run-keeps-up)).
- **A loop that changes nothing** (D255): the engine's chip of an AVR goes
  over the turns of a loop in which nothing changes at once, and ends where
  running each of their instructions ends, to the bit
  ([how a run keeps up](#how-a-run-keeps-up)).
- **A program decoded once** (D257): the engine's chip of an AVR decodes each
  word of its program memory the first time it runs, by avr8js's own tests
  in their order, and runs it as avr8js runs that word, line for line
  (`boardDecoded.ts`); an RP2040's core does the same with each halfword of
  its ROM and of its flash read in place, by its own tests, and decodes again
  what an erase or a program of its flash changes
  (`chips/armv6m/cortex-m0-decoded.ts`). Each instruction does what it does
  decoded as it runs, to the bit
  ([how a run keeps up](#how-a-run-keeps-up)).
- **The RP2040 is run by BaseHalf's own code** (D208). It was taken from
  rp2040js 1.4.3 (MIT): the source of the tag `v1.4.3`, commit
  `a4068f7b65aafd313a9bf41c1256252f7a0df0c6`, of the repository npm's
  `rp2040js` 1.4.3 names, whose `gitHead` is that commit. It is in the
  repository, in `extensions/basehalf/board-engine-src/chips/`, with
  rp2040js's licence beside it, its record in that folder's `README.md`,
  and a line at the top of each file BaseHalf changed that says so and what
  changed. A change the chip needs is a change of that code. It is in three
  parts, so that the next chip of its core takes the core as it is:
  - **the ARMv6-M core** (`chips/armv6m/`): the Cortex-M0+'s instructions
    with their cycles, its exceptions, its NVIC, its SysTick, and its system
    control block, reading and writing through a bus the chip gives it, with
    the chip's number of interrupts and the wait of each place of its memory
    map, and its code in the regions the chip gives it decoded once (D257);
    it knows no RP2040;
  - **the peripheral blocks** (`chips/blocks/`): each block of the RP2040 as
    the code of its registers and what it does: its UARTs, I2C, SPI, PWM,
    ADC, timer, SIO, pads, two banks of IO, clocks, PLLs, crystal
    oscillator, DMA, two PIOs, USB, watchdog, RTC, SSI, and the rest, which
    are behaviour and stay code;
  - **the RP2040 described** (`chips/rp2040/`): its memory map, which block
    is at which address, its interrupts, its DMA requests, its pins and the
    functions of each, its pads at reset, its clocks at reset, and its boot
    ROM, as data, and the chip assembled from them.
  `boardRp2040.ts` is the adapter, as `boardChip.ts` is avr8js's: it makes
  the chip, writes the firmware into its flash, tells the run what the
  pins do and what its UARTs, USB, I2C0, SPI0, and ADC do, and runs it to a
  cycle.
- **What BaseHalf changed of rp2040js** (each said at the top of its file):
  the core's bus, so that it knows no chip; a chip held at its power-on by a
  block of its own of the regulator and the chip's reset, whose `CHIP_RESET`
  says the power came, where rp2040js had none and the boot ROM, reading all
  ones, waited for a debugger; the QSPI pins' bank of IO, through which the
  boot ROM drives the flash's select and reads its select high, where
  rp2040js read it low and the boot ROM took the BOOTSEL button as pressed;
  an SSI that exchanges its frames with the flash, where rp2040js's gave
  nothing and the boot ROM found no program, so rp2040js's own runners
  skipped the boot ROM and started at the flash; the flash, a block of its
  own; the pads at R's reset values (input enabled, 4 mA, a pull-down),
  where rp2040js had input disabled and 12 mA; a UART that sends each
  character in its time from a FIFO of 32, where rp2040js's sent each byte
  at once; an I2C block that sets `TX_EMPTY` when it aborts, as at an
  address no part acknowledges, where rp2040js's left it clear and the SDK's
  write waited for it for good; the PIOs stepped by the chip's run at the
  system clock, where rp2040js stepped them from a timer of the machine,
  which no run can repeat; the RTC in universal time; the ROM's floating
  point library replaced by BaseHalf's own ([its boot ROM](#its-boot-rom));
  and messages kept by no console. And in D212: a watchdog whose count runs
  out stops counting and resets the chip, where rp2040js's set its alarm
  again for the same moment, for good; a clock that says when its time
  stands still; a USB controller that tells the host when the device
  connects its pull-up and when it stalls an endpoint, and completes a
  transfer to the host only when the host takes it; and BaseHalf's own host
  (`chips/blocks/usb/host.ts`, [USB](#usb)) in place of rp2040js's host of a
  CDC port. Not taken: rp2040js's server for a
  debugger, its runners, the assemblers its tests use, and its tests, which
  BaseHalf's replace.

## How a run keeps up

A run is the twin of the board on the desk, watched at work in real time
([D192](../decisions.md#d192--a-boards-run-keeps-up-with-a-fast-wave-by-working-each-of-its-edges-out-exactly-and-follows-no-wave-by-its-share-of-time-new-2026-11-30)).
A wave that a timer makes, as one of 20 kHz that drives a motor through a
bridge, changes a pin 40,000 times a second, and at each change the run
works its circuit out: its levels, the state of its currents, the windings
followed to it, and the most of each part at the two ends of each span.
Each of these is worked out where it is new and taken where it is not, and
what is taken is what working it out again gives, to the last bit, so a
request gives the report it gave before, byte for byte:

- **Levels by what drives them.** The levels of a set of what the drivers
  do (each pin of the chip, each output of the other parts, each button,
  and the MOSFETs that conduct) are worked out once and kept, for 10,000
  sets at most; a set beyond them is worked out each time it comes. A wave
  between two states takes the levels of each from what is kept. The
  chip's pins are read again where the chip said which changed, and every
  pin where it did not say or the chip is new.
- **A state solved again by its plan.** A state of a board with a motor is
  worked out again at each change, as the motor's speed changed with it
  (D187). Its elements are those it had but for the voltage of the motor's
  turning, so its equations have the structure they had: the steps of the
  first elimination of each structure on each set of pieces are kept (the
  row each pivot came from, and each row less a factor of the pivot's) and
  taken again on the new right side in their order. That is the
  elimination's own arithmetic, so the answer is the one it gives, bit for
  bit. 20,000 plans are kept at most, each taken only for elements of its
  own structure. A state's windings are taken by the plan of its solve,
  which names one state on one set of pieces, and the values that follow
  time, as a motor's turning, are compared as numbers, as their texts
  would be.
- **The record in its places.** A state is recorded at the start and at
  the end of each span, and the most of each part is kept in places laid
  out once for its structure, beside the figures it is held to. So are
  the places of the pins whose copper is held to its current
  ([the copper of a net and its current](#the-copper-of-a-net-and-its-current),
  D191): a record adds each element's current into them in the order of
  the elements, and holds a net only where a pin of it carries more than it
  did, which is the only current the hold takes.
- **A timer's count in place.** avr8js counts a timer through an event of
  the processor's list of clock events: the event counts what passed since
  the timer last counted, looks for a compare and an overflow on the way,
  and puts a new event in the list at the next tick of its prescaler, which
  for a timer without one is after every instruction. The engine's chip
  takes the first event of the list at each step, one at a step, as avr8js
  takes it. Where it is a timer's count in which no compare, no overflow,
  no top, and no bottom falls, and before which nothing was written to the
  timer's count or its clock, the step moves the count as avr8js's count
  would and puts the same event back where avr8js puts the new one; every
  other count and event is avr8js's own. So each event, and the interrupt
  it raises, comes at the instruction it came at.
- **A loop that changes nothing** (D255). A firmware that waits goes round
  a loop: a `loop()` that polls `millis()` between two ticks of its timer,
  or a pin, a flag that an interrupt sets, or the bytes come in to its
  serial port. Each turn does what the turn before did. The engine's chip
  of an AVR runs a turn and holds the chip after it to the chip before: its
  program counter, its registers, its I/O, and the whole of its memory of
  data, to the byte. It holds as well that the turn did nothing else: it
  read and wrote no register that does something but the input of a port,
  whose pins the run holds while the chip runs to its next moment, and its
  steps took no event of the list but a timer's count in place, took no
  interrupt, and put no event in the list and took none out. Each turn after
  it then does the same until the first event of the list that is no count
  in place, the cycle from which a timer's count meets a compare, its top,
  its bottom, or its overflow, or the moment the chip runs to. The chip
  goes to the end of the last whole turn before that at once, and makes
  each count in place that falls in the turns it went over at the end of
  the instruction it falls in, one at a step, as its steps make them. So
  the chip after is the chip that ran every instruction, to the bit, and
  each event comes at the instruction it came at. A read of the same pins
  tells the run nothing that the first read did not, as each kind of
  finding is found once at each place
  ([what is too much](#what-is-too-much)), so the turns gone over tell no
  reads. A chip that finds no such turn looks again at once, then after
  256 cycles, then twice as many each time it finds none, up to 65,536;
  after a loop gone over, it looks from the cycle where something changes. A loop that runs every instruction: one in `delay()`, whose
  `micros()` reads Timer0's count; one that writes a pin or any other
  register at each turn, even with what it held, or resets the watchdog;
  one that reads a timer's count, the ADC, a flag, or a serial port's
  register; and one of more than 1,024 instructions. An RP2040 runs every
  instruction of such a loop ([an RP2040](#an-rp2040)).
- **A program decoded once** (D257). avr8js runs an instruction by reading
  the word at the program counter and testing it against the masks of the
  instruction set one after another, up to a hundred of them, at every
  instruction it runs; the RP2040's core tests a halfword so against some
  eighty. The engine's chip decodes each word the first time it runs, by
  the same tests in the same order, into the kind of its instruction, its
  registers, its constant, and where it goes after, kept in tables by its
  address, and one function of the engine runs every chip's instructions
  from those tables, so that the machine compiles it once for every chip a
  process makes. A decoded instruction does what the instruction decoded as
  it runs does, line for line: the same registers and flags by the same
  expressions, a register that does something read and written through the
  processor at the same moment, with the cycles counted by then, the same
  loads and stores with the same waits, the same cycles, and the program
  counter as the processor moves it, wrapped where it wraps it. An AVR's
  step after an instruction (D192) is asked for only where the first event
  of its list is due or an interrupt is pending and the status register
  lets it be taken, as the step does nothing else. An AVR's program memory
  does not change while it runs (avr8js runs SPM as no instruction), so it
  is decoded once for good. An RP2040's core decodes its ROM and its flash
  read in place, each a page of 1 KB as it first runs from it, and the same
  decoded halfword serves each of the four windows the flash is read
  through; an erase or a program of the flash drops what was decoded from
  the bytes it changed and the instruction of two halfwords that ends in
  them, which is decoded again when it next runs. The core decodes as it
  runs it each instruction in its working memory, a function of its ROM
  that the engine runs itself ([its boot ROM](#its-boot-rom)), the first
  instruction after its interrupts changed, and an instruction that breaks,
  that logs, or that is none of the core's.
- **Every edge.** No wave is followed by its share of time over a span, and
  no edge is left out: a board whose waves the machine cannot follow runs
  slower than real time, every edge of it, and the view says how far
  behind it is.

**The time a run keeps** (D256). Between two of a run's moments, each
part's quantities are its law's functions of the time since the state the
run is in began, which asking at more moments does not change, and each
part says the next moment it changes by itself: a capacitor's crossing
(D204), a register part's next change (D213), a timer's count (D192), the
end of a loop gone over (D255), an RP2040's wait for an interrupt (D208).
What only follows a part does the same: a resistor's film and a
regulator's junction follow the closed form of their heat, and their
hottest and where they first pass their most are where that law puts them
between two moments
([a regulator's heat over time](#a-regulators-heat-over-time)), not a rule
of points that asks the state at each. A world steps its physics at each
millisecond, whose laws are set by that step, at every step: its solver
leaves no body at rest to the bit, the speed of a slide held still by its
screw changing by some 10^-18 m/s at each step where its place does not,
so no step of a world is the one before it.
A run is deterministic: a request gives the same report, byte for byte,
however it is advanced and at each run of a build. Where a closed form
works out what a rule of pieces did, it is held to the law worked out
finer, and differs from what the rule gave by the rule's error: the
hottest of a regulator that charges a capacitor at its start, 133 °C,
where a fine stepping of its law puts it, against the 135 °C of its pieces
each held at its mean.

Measured on 2026-11-30 on one machine while other worktrees' agents kept it
busy (a load of 11 to 30), in Node, against the same runs on this round's
base, the median of three:

| What runs | The run's time | The machine's at the base | The machine's now | Times as fast as real time now |
| --- | --- | --- | --- | --- |
| The trial's conveyor board through the command, its key on and START pressed at 0.5 s: the belt ramps for a second by its wave of 20 kHz and runs | 3 s | 4.61 s | 1.78 s | 1.69 |
| The trial's conveyor in its world through the command, as its test asks | 7 s | 6.79 s | 3.14 s | 2.23 |
| The same world through its runner, a millisecond at a time, as the window's worker runs it | 3 s | 4.41 s | 1.52 s | 1.98 |
| Of it, the ramp | 1 s | 3.25 s | 0.93 s | 1.08 |
| Of it, the belt at full speed | 1.5 s | 0.93 s | 0.47 s | 3.2 |
| A trial's printer, an ATmega2560 whose six timers count, through its runner with a host that sends its G-code at each `ok`: it heats its hot end and its bed, then prints a square of two layers | 330 s | 93.6 s | 71.7 s | 4.60 |
| Of it, the print | 30 s | 8.17 s | 6.22 s | 4.82 |

In a real window of 1440 by 900 points, the conveyor's world ran at most
0.030 s behind real time (0.014 s in the middle) over the first 1.3 s after
START, and 0.026 s (0.006 s) over 2.6 s of its ramp and run, drawing 41.5
and 46.0 pictures a second; at the base it fell 0.893 s behind in the
first 1.3 s, and as much as 1.862 s in the 1.5 s after them
([running a world, "In the window"](world-running.md#in-the-window)).

Where the time went, by function, in profiles of Node:

- **The conveyor's ramp**, a second of it, in a profile of its own. At the
  base, 2.85 s of the machine's: three quarters of it the circuit at each of the wave's edges,
  of which the solve of its currents worked anew took 0.92 s (the joining
  of its nodes, its matrix, and its elimination), its levels worked anew
  0.36 s, and what each part carried, its most, its ratings, and its
  windings some 0.6 s; the chip took 0.51 s, most of it its timer's count
  after every instruction. Now, 1.07 s: the chip 0.36 s, its steps 0.17 s
  and its instructions 0.14 s; the circuit 0.61 s, of which
  the solve by its plan took 0.12 s, the record and the ratings 0.15 s,
  and the levels by what drives them 0.06 s.
- **The printer's print**, its 30 s. At the base, 9.07 s: the chip's
  instructions 3.79 s, its six timers' counts and its steps some 3.8 s,
  and the circuit 1.12 s. Now, 6.89 s: the instructions 4.03 s, the steps
  with the counts in place 2.14 s, and the circuit 0.45 s. The chip is
  nine tenths of a printer's run now, two thirds of it avr8js's
  instructions.

Measured on 2026-12-13 on one machine (a load of 4 to 8 from other
programs), in Node through the commands, each run three times with the chip
going over loops and three times with it running every instruction,
alternating, the median of three (D255):

| What runs | The run's time | The chip's cycles gone over | The machine's, every instruction run | The machine's, loops gone over |
| --- | --- | --- | --- | --- |
| The trial's conveyor in its world, as criterion 180 asks | 7 s | 63.8% | 9.21 s | 8.44 s |
| The trial's conveyor board alone, its key on and START pressed | 2 s | 31.8% | 4.21 s | 4.10 s |
| A trial's printer printing in its world, as criterion 180 asks | 20 s | 73.1% | 17.75 s | 14.28 s |
| The same printer waiting for its job | 20 s | 68.9% | 14.25 s | 11.21 s |

A printer's firmware that waits reads its thermistors through the ADC,
which a loop gone over cannot, and the conveyor's ramp keeps its chip at its
wave. In a profile of the printer printing, the chip is a fifth of the run
now, and the world's physics, its geometry, and the circuit the rest.

Measured on 2026-12-13 on the same machine with a load of 20 to 28 from
other programs, and once more at 4, in Node through the commands, against
the same runs with films and regulators followed in pieces each held at
its mean heat, alternating, each twice or three times; each run's report
the same, byte for byte (D256):

| What runs | The run's time | Followed in pieces | By the closed form of the heat | Times as fast as real time now |
| --- | --- | --- | --- | --- |
| The trial's conveyor in its world, as criterion 180 asks | 7 s | 8.7 s | 6.7 s | 1.04 |
| The trial's conveyor board through the command, its key on and START pressed at 0.5 s: the belt ramps by its wave of 20 kHz and runs | 3 s | 5.06 s | 3.55 s | 0.85 |
| A trial's printer printing in its world, as criterion 180 asks | 20 s | 15.0 s | 15.0 s | 1.33 |

Of the conveyor's world before, a quarter of the machine's time was its
films' heat worked out by Simpson's rule at each edge of the wave; after,
the chip is a third of the run, the geometry of the world a fifth, and the
circuit a quarter. The same runs took the same time again at a load of
4: a run takes one core. Criterion 79's 1.5 times real time does not hold:
the conveyor's board of 3 s took 1.78 s on 2026-11-30 and its world of
7 s 3.14 s, and 5.06 s and 8.7 s before this measure; which of the
decisions between added what has not been measured.

Measured on 2026-12-13 on one machine (a load of 5 to 10 from other
programs), in Node, the engine of the round's base and the engine with its
programs decoded once alternating, each chip the first of its own process,
the median of three (D257): the instructions a second of a loop that loads,
stores, adds, compares, branches, and calls, run by the AVRs from cycle
1,000,000 for 32 million cycles, and of the RP2040's firmware of its tests
from 0.3 s of its time, 21,637,485 instructions:

| Chip | Base | Decoded once |
| --- | --- | --- |
| ATmega328P | 43.7 M | 96.5 M |
| ATmega328P, every instruction run | 42.7 M | 91.3 M |
| ATmega2560 | 41.6 M | 82.7 M |
| ATmega2560, every instruction run | 42.1 M | 79.1 M |
| RP2040 | 30.3 M | 32.1 M |

A loop of fifteen NOPs and an RJMP, every instruction run, takes 109 M a
second on an ATmega328P decoded once: of a decoded instruction's time, the
loop that reads its kind, the switch, the bounds read before it, and the
check for its step after it are more than four fifths. The trial's conveyor
board alone, 2 s with its key on and START pressed, takes 4.20 s before and
4.14 s after, with the same report: its chip is a fifth of its run, and its
circuit most of the rest. The test of a chip's steps takes 1.0 s both ways.

With the heat of D256, the same day, through the commands, alternating
twice: the conveyor's world of 7 s takes 6.03 s against 6.11 s before the
programs were decoded once, its board of 3 s with the ramp 3.24 s against
3.28 s, and the printer printing for 20 s 12.8 s against 13.5 s, each
report the same, byte for byte, as are the 644 outputs of the Node suite of
boards and worlds. The conveyor's chip spends its time in its steps and its
timer's events at the wave's edges more than in its instructions.

### An RP2040

An RP2040 runs each instruction of its core, at its system clock of up to
200 MHz, so a firmware that never waits asks the machine for every one of
its cycles, 200 million in each second of the board's at that clock (D208).
One that waits asks for none of them: a core that waits for an interrupt or an event (WFI,
or WFE with no event pending) runs nothing, and the run moves the chip's
time to the next moment one of its alarms is due ([the RP2040](#the-rp2040)).
The Arduino core's `delay()` waits so, by the SDK's `sleep_ms()`; a
`loop()` that polls `millis()` or `Serial`, as most sketches' do, runs every
instruction.

Measured on 2026-12-01 on one machine while other worktrees' agents kept it
busy (a load of 7 to 25): the share of real time the board ran at, in Node
through the runner a millisecond at a time over 2 s after its first 0.1 s,
and in a real window's worker over the 10 s after Run, less the 1.2 s that
Run takes to start the board, which the blink shows:

| What runs | In Node | In the window's worker |
| --- | --- | --- |
| A `loop()` that counts as fast as it can, at 125 MHz | 0.50 | 0.64 (5.6 s of the board's time) |
| The same at 200 MHz | 0.31 | 0.38 (3.4 s) |
| The firmware of the tests, at 200 MHz: its `loop()` polls `millis()`, `Serial`, and `Serial1`, with two slices of PWM, USB, and three serial ports | 0.30 | 0.33 (2.9 s) |
| A blink that waits in `delay(250)` | 54 times as fast as real time | in step: 0 behind |

- **The view does not stop.** The worker runs a board in slices of 12 ms
  at most and in pieces of up to 2 ms of the machine's
  ([a run in the board view](#a-run-in-the-board-view)), so a chip slower
  than real time falls behind, up to 2 s, and says so, and the window goes
  on drawing: 120 frames a second while each of these ran, the longest gap
  between two 11 ms.
- **Where the time goes**, in a profile of Node of the counting loop at
  200 MHz: the core's instructions 37%, the run's own loop of them 19%,
  reading memory 18% (half of it fetching instructions), writing it 7%,
  finding the block of an address 5%, and the waits of its I/O 4%; the
  circuit, which changes only where a pin does, almost nothing.
- **Its code decoded once** (D257): the firmware of the tests runs 30.3 M
  instructions a second at the round's base and 32.1 M with the core's ROM
  and flash decoded once ([how a run keeps up](#how-a-run-keeps-up)). Of
  its 21.6 M instructions from 0.3 s to 0.5 s of its time, 5.1 M are in its
  working memory, decoded as they run, and 0.34 M come first after its
  interrupts changed; the run's own loop of them is some 23% of the time and
  its bus some 20%. A loop of arithmetic alone in the flash, with no load or
  store, ran 78 M a second decoded as it runs and 83 to 103 M decoded once.


## The laws it keeps

The run of a board keeps these laws of circuits and heat, each at its level
of description, and a law is kept only where a test of its own shows it
against its closed form (D196; [architecture invariants, "The engine of
worlds and boards"](../harness/architecture-invariants.md#the-engine-of-worlds-and-boards)).
A row not yet kept is the next round's work, before any new part model
([unresolved](#unresolved)).

| Law | Scope | Closed-form scene and tolerance | Test that holds it | Kept |
| --- | --- | --- | --- | --- |
| Kirchhoff's two laws, with each part's own law | each state of the circuit at rest, by modified nodal analysis | dividers, a light through a resistor at its curve, a pin's resistance, worked by hand, to three figures | `basehalfBoardDc.test.ts`; `basehalfBoardCurrents.test.ts` | kept, at rest |
| An RC time constant | a capacitor's voltage within a state and from state to state, C·dv/dt = i, exactly (D204), in the one system of a state's capacitors and windings (D206) | the charge through 10 kΩ into 1 µF, 63.2% at τ and 99.3% at 5τ, within 1 µV of 5·(1 − e^(−t/RC)); two capacitors that share a way, against a step of 0.1 µs, within 1 µV; a 1 kHz wave through RC, its mean V·D within 2 mV and its ripple within 0.1 mV of the exact one and 1% of V·D(1 − D)/(f·RC); 10 kΩ and 1 µF on `RESET` let go at RC·ln 10; a button's bounces taken by RC, its rise at RC·ln 2.5 | `basehalfBoardCapacitor.test.ts` | kept: within a state the pieces of lights, diodes, and regulators are those at rest |
| An LC's ringing | the capacitors and the windings of a state carried together, by the exponential of their one linear system (D206) | a series RLC of 10 ohms, 1 mH, and 10 µF stepped to 5 V: within 1 µV of its closed form at each sample, ringing at 1378.3 Hz within a hundred-thousandth by the times it crosses 5 V, decaying by e^(−5000 t), and overshooting by 16.30%; a bulk capacitor of 1000 µF on a supply of 0.5 ohms through a held motor's start, the rail within 1 µV of its closed form, where D204's way, each carried with the other at rest, was 0.11 V low at 1 ms; an LC of 10 mH and 10 µF turning a 25 kHz wave from a pin into its mean, within 1 mV of V·D by the divider of the load, and its ripple within 1 µV of the exact one and 3% of V·D(1 − D)/(8·L·C·f²) | `basehalfBoardRinging.test.ts` | kept: within a state the pieces of lights, diodes, and regulators are those at rest, and a motor's back EMF holds for each span |
| An LR time constant | a motor's winding between two states | a winding of 3 mH and 6.36 ohms: 0.596 A of 0.943 A after 0.4717 ms (running a world, criterion 29), to three figures | `basehalfBoardPowerOverTime.test.ts` (a winding on a wave of 20 kHz); running a world's criterion 29 | kept |
| A motor's torque-speed line | a DC motor under a load in a world | its speed and current at a load worked by hand on its line, within 2% | `basehalfWorldPhysicsRun.test.ts` (a motor that lifts a load) | kept |
| A winding's freewheel decay | a winding whose way opens, through a diode across it or a bridge's diodes into its `VM` (D195), along their curve (D206) | a held motor of 6 ohms and 3 mH from 0.99 A through a 1N4001 across it: its current within 1 nA of the exact answer on the diode's pieces at each sample, and its end within 1 ns of it; within 1% of the diode's law itself, worked by fine steps; the old fixed drop of 0.42 V, D195's, measured off by the time of [a winding's freewheel](#a-windings-freewheel) | `basehalfBoardFreewheel.test.ts` | kept: the diodes' curve is their pieces, within 2.1% of the law's current between its points |
| An LDO's dropout | a regulator whose input is too low | a drop in proportion to the current (0.42 ohms) and one near one voltage at every current (1.1 V at 88 and 518 mA), worked by hand, to three figures | `basehalfBoardPartFile.test.ts`; `basehalfBoardDc.test.ts` | kept |
| A diode's curve | a diode forward, and nothing back | 5 V through a 1N4001's curve and 100 ohms, worked by hand, within 0.01 V | `basehalfBoardPowerOverTime.test.ts` (a diode drops its forward voltage on its curve) | kept |
| Power in is power out and the losses | each state at rest, and with its capacitors and windings at any moment within it | what the supplies give against what every part delivers and loses, each part by all its elements, and what each capacitor and each winding stores, the rate of ½CV² and of ½LI², to a millionth; no part but a supply gives | `basehalfBoardPowerBalance.test.ts` (a supply with its own resistance, a regulator, a chip, a light, a bridge and a turning motor, a MOSFET and its load, a pressed button, a potentiometer, and a sensor and its load): measured within 3e-9 of the supply's 4.18 W, as the solve works a voltage out to a thousand-millionth of a volt; `basehalfBoardCapacitor.test.ts` (a capacitor charging through a resistor at τ, within 1e-9 of the supply's 0.92 mW, its stored power the rate of ½CV² within 1 nW); `basehalfBoardRinging.test.ts` (a series RLC as it rings, within 1e-9 of the supply's power, its winding's stored power the rate of ½LI² within 1 nW) | kept: a sensor's output, held over its ground alone, gave power from nothing, and is fed by its own supply (D197) |
| A body's energy balance and Newton's cooling | a body's one temperature, heated and losing to the air | T(t) = T∞ + (T0 − T∞) e^(−tG/C) at each sample, to a hundredth of a degree; the energy a heater gives is its power times its time on | `basehalfBoardHeat.test.ts` (a body heated from the air follows its closed form) | kept |
| A body that follows the air it is given (D210) | the air of a run as an expression of the time, given and not worked out, a body losing its heat to the air of each moment | a body of 100 J/K and 0.5 W/K (τ = 200 s) in air that rises by 0.01 °C a second from 20 °C: T(t) = 20 + 0.01 (t − τ (1 − e^(−t/τ))), within 0.01 °C at each sample of 600 s; in air that goes as a sine of a period of 600 s, its swing 1/√(1 + (2πτ/600)²) of the air's within 1% | `basehalfBoardGiven.test.ts` | kept: exact for air that goes in a straight line through each span of the run |
| What is given, read through a part's own law (D210) | a quantity the run does not work out, given by the request, through an analog sensor's curve, `every`, `delay`, and `noise`; a wiper and an encoder given over time | a soil probe of 2.95 V at 0% and 1.40 V at 100% given 60 − 2t %: its output at each moment by the curve, read by the ADC within one step of 1024·V/Vref; an encoder given 20t cycles: 80 edges a second, each within a microsecond of its time | `basehalfBoardGiven.test.ts` | kept: the given quantity is the request's, said so in `given` |
| A part on the piece its input puts it on | a light's, a diode's, and a regulator's piece within a state, followed at the ends the capacitors and windings carry it past (D211) | a regulator of 3.3 V and 0.4167 ohms of dropout behind 1 ohm and 10 µF, with 1 µF and 330 ohms on its output, at its power-up: its input and its output within 20 µV of a fine step of Runge and Kutta of the same law at each microsecond to 60 µs, its output never above its input nor 3.3 V, its heat never below 0; a red light behind 1 kilohm fed by 100 µF that a key lets go: lit from where its current reaches 1 mA within 0.5 µs of the closed form, and dark within 0.1 ms of a fine step | `basehalfBoardPieces.test.ts` | kept: an end crossed and crossed back between the steps of its search is not seen |
| An inductive switch's avalanche | a winding whose way opens at a MOSFET's drain with no diode across it (D211) | 1 mH and 0.5 ohms from 5 V, cut off at 3.85 A: the MOSFET's energy 30 V times the charge of L di/dt = −(0.5 i + 30 − 5) to 0, as the report gives it to three figures, between ½LI² and ½LI²·30/25 | `basehalfBoardCutOff.test.ts` | kept |
| A freewheel's current in its diode | a winding's current on a diode across it at each turn-off, its peak and its mean over each second (D211) | a held motor of 6 ohms and 3 mH, closed 0.5 ms of each 2.5 ms: the diode's peak the winding's 6/6.1 (1 − e^(−0.5 ms / L/R)) at the turn-off, and its mean 400 times the charge on the diode's pieces by hand, to three figures | `basehalfBoardCutOff.test.ts` | kept |
| A power-up through a supply's lead | a supply's lead carried with the capacitors it charges (D211) | 5 V through 0.2 ohm and 1 µH into 10 µF: the supply's peak V/(ωL)·e^(−αt)·sin ωt at atan(ω/α)/ω, 10.4 A at 4 µs, and its width above half of it, as the closed form gives them to three figures | `basehalfBoardPowerUp.test.ts` | kept: the lead's resistance is the supply's `ohms` |
| An output measured from its own ground | an analog sensor's output over its `GND`, and a chip's reading over its `GND` (D211) | a GP2Y0A41SK0F at 40 mm read 928 against 3 V with a load of 0.25 A on and off its supply of 0.15 ohm, and an ADXL335 at 0 g half its supply, 512, as by hand | `basehalfBoardOwnGround.test.ts` | kept |

## Limits

- A net's least and most (D247) are of the run's moments, as a part's most
  current is: a dip between two moments faster than them is not seen.
- A chip's sample-and-hold (D246) takes from the board's capacitors the
  charge it shares with them, and they do not lose it: a capacitor at a
  pin read again and again from other channels keeps its voltage, where
  the real one sinks by the mean current of the sampling, 14 pF times the
  difference times how often. Its time on a channel is worked out in the
  state the run is in as the conversion starts; a state that begins within
  it is taken from its start. Between two conversions it has each channel
  chosen in turn; of more than 16 choices between them, the first are left
  out, and it keeps what it held through them. A
  pin's own capacitance, and the leakage IIH and IIL of the figure, are
  not followed, nor the RP2040's sampling.
- An island's voltages are over its first supply's 0 V, and between two
  islands nothing is (D234): what the parts' own capacitance and leakage
  hold between two grounds that no wire joins, which makes such an input
  on the desk read what it picks up, is not modeled; the run says such an
  input reads no level. Capacitors carry no current between two islands,
  also where two of them would make a loop of their own. Where only a
  signal's net joins two grounds, through a pull-up or a pull-down on it,
  the levels read each side's pull as the text above says; the currents
  join the two islands through that net, which carries nothing.
- One microcontroller, of the four named, and any number of logic parts
  and clocks. A design of some hundred gates runs at more than half a
  million clock cycles a second; one of thousands is slower in
  proportion.
- A wave is run edge by edge (D192): a board whose waves change its pins
  more often than the machine works them out, as several waves of 20 kHz
  on one board, runs slower than real time in its view, every edge of it.
  The trial's conveyor, with one, ramps its belt at 1.08 times real time
  in Node on a busy machine, and keeps up in the window
  ([how a run keeps up](#how-a-run-keeps-up)).
- A loop is gone over only where it changes nothing (D255): on an AVR, a
  loop in `delay()`, or one that reads or writes a register other than a
  port's input, runs every instruction, as an RP2040 runs every instruction
  of a loop that polls. Under Arduino's core, Timer0 overflows every 16,384
  cycles and each other timer meets its top or its bottom every 16,320, so
  a loop is gone over some 5,400 cycles at a time at most on an ATmega328P
  and 2,700 on an ATmega2560, and each count in place in it is made one at
  a time, one every 21 cycles on the first and 11 on the second
  ([how a run keeps up](#how-a-run-keeps-up)).
- An RP2040's code is decoded once only in its ROM and its flash read in
  place (D257): an instruction in its working memory, where the SDK and
  the Arduino core keep functions that must not wait for the flash, is
  decoded as it runs, which in the firmware of its tests is a quarter of its
  instructions. Its run's own loop, its clock's alarms, and its bus are
  most of an RP2040's time, and decoding once took little of it away
  ([an RP2040](#an-rp2040)).
- A capacitor is carried exactly between the run's moments, and costs one
  more pass of a state's elimination for each capacitor, once for each
  structure of the state, and a closed form at each moment (D204): a
  conveyor with three capacitors runs 7% slower, and 13% where its supply's
  resistance makes its two rail capacitors carry each of its wave's edges.
  Its limits are those of [a capacitor](#a-capacitor).
- Capacitors and windings are carried in one system (D206): a winding costs
  one more pass of the elimination for its structure, where its nudge cost a
  whole solve, and a group of two of them a closed form of two modes, whose
  crossings are found exactly. Measured on 2026-12-01 in Node 24 while
  other worktrees kept the machine busy (a load of 17 to 27), each the
  median of three runs of three, against the same runs at the base: the
  trial's conveyor, 3 s with START at 0.5 s, 0.74 s against 0.69 s; with
  its three capacitors, 0.75 s against 0.73 s; on a supply of 0.1 Ω, whose
  rail capacitor and motor are one system, 0.83 s against 0.79 s; and the
  printer, 5 s idle, 1.21 s against 1.17 s. A ringing group seeks a
  crossing at a sixteenth of its period, and a board whose chip reads a
  net that an LC rings on pays that at each change of the circuit.
  Its limits are those of [capacitors and windings in one
  state](#capacitors-and-windings-in-one-state).
- The pieces of lights, diodes, and regulators follow what a state's
  members carry, a supply's lead joins the group of its rail, and a group
  goes by its modes (D211): each end of a piece that the members move is
  sought as a crossing, spared where the modes show it cannot be reached,
  and a group is carried by a product where it took an exponential of its
  matrix. Measured on 2026-12-01 in Node 24 while other worktrees kept the
  machine busy, each the median of three runs of three, alternating with
  the trials' engine: the trial's conveyor, 3 s with START at 0.5 s,
  0.80 s against 0.73 s; with its three capacitors on a battery of 0.1 Ω, whose
  lead now rings with them, 0.93 s against 0.83 s; the printer, 5 s idle,
  1.25 s against 1.21 s; and the trial's waterer, 10 s, whose pump's lead, bulk
  capacitor, and motor are one ringing group through some 7,000 states a
  second, 3.33 s against 2.92 s. Without the modes the waterer's 10 s had not
  ended after five minutes.
- In the board view, a board whose clocks ask more of the machine than
  it gives runs slower than real time, every edge of it, and reads as
  two seconds behind for as long as it runs: a counter of four bits keeps
  up with a clock of 1 MHz and not with one of 10 MHz
  ([measured](#verification)).
- 600 seconds of the chip's time in one run of the command, where it was
  60 before D185: a hot end and a bed come to their temperatures within it
  ([running a world, "Limits"](world-running.md#limits)). A run of 60
  seconds takes about 22 seconds of the machine's, and of an ATmega2560
  whose six timers all count, 16 to 33 seconds
  ([measured](#verification)), so one of 600 seconds takes some 4 to
  6 minutes. A trial's printer, an ATmega2560 whose six timers count,
  heating and printing, ran 330 s in 71.7 s of the machine's after D192
  ([how a run keeps up](#how-a-run-keeps-up)), so 600 s of it take some
  2 to 3 minutes. A run in the board view has no end of its own.
- Firmware as Intel HEX for the AVR chips, and as a UF2 file or a binary
  image for the RP2040 (D208).
- Of the RP2040 (D208): one core of two; no sleep or dormant state, whose
  clocks it stops; its pins at the drive of 4 mA whatever the firmware
  sets; its bus keeper as an input without a pull; its core regulator at
  1.1 V whatever voltage the firmware selects; the boot ROM's BOOTSEL
  button, whose `QSPI_CSn` the chip reads high (its USB boot is run where
  the firmware asks for it, D212); USB as a device at full
  speed to the run's host and nothing else (no host mode, no low speed);
  its USB's transfers at the frames the run's host takes them, not at the
  bits of the cable; I2C1, SPI1, and the buses on
  other pins run and not read as the run's bus; a UART elsewhere named by
  the table's pins; the flash at the commands of its standard mode, its
  timing not run, and its power held at each start of the chip; the debug
  port; the second stage of the boot ROM at the speed its SSI block reads
  the flash, which is at once; and the floating point of the ROM as
  BaseHalf's functions do it, within a unit of the last place for the
  scientific ones ([the RP2040](#the-rp2040)).
- On a bus: the chip's own I2C and SPI hardware of the ATmega328P and the
  ATmega2560, as the master; parts of registers of one byte with an
  address of one byte (seven bits on I2C), a sensor chip's outputs of one
  or two bytes, and the SSD1306; no bus of the ATtiny85; no bus made by
  toggling pins; SPI of four wires only (a part's three-wire mode, as the
  ADXL345's SPI bit and the SSD1306's three-wire form, is not run). What the
  emulator's bus hardware does not do is not done: a second master, and the
  chip as a part that is addressed.
- A sensor chip (D207): its filter is a first-order low-pass at its
  bandwidth with the rest of its delay before it, where a data sheet gives a
  bandwidth and a delay and not the filter itself, so a setting whose delay
  is less than the low-pass's own (the MPU-6050's 5 Hz, 19 ms against
  31.8 ms) delays by the low-pass's; its noise is white at the deviation its
  density gives at its bandwidth; its sensitivity and its offset are its
  data sheet's typical ones, with none of a part's own error, and nothing
  follows its temperature; its FIFO, its interrupts and data-ready flags,
  its self-test, its motion detection, its low-power cycling, and an
  ADXL345's different format at 1600 and 3200 readings a second are not
  run: those registers hold what is written to them, or their reset.
- The SSD1306 (D207): a scroll is taken and not moved; its frame rate, its
  clock, its precharge, and VCOMH change nothing a run shows; its 3-wire
  SPI and its parallel buses are not run; its pixel's light is in
  proportion to its contrast, the panel's own curve of light against
  current not read.
- The serial input takes bytes one at a time: a byte that arrives before
  the firmware read the one before takes its place, where the chip keeps
  two. So does each of the ATmega2560's four.
- An AVR chip's EEPROM (D212) is erased at the start of each run, or as its
  `eeprom` file says, and keeps nothing after it; its times are its data
  sheet's typical ones, at any supply and temperature, and its endurance,
  100,000 writes, is not held. Its watchdog counts its oscillator's typical
  frequency at 25 °C and 5 V, which a real chip's differs from by its making,
  its supply, and its warmth; the fuse WDTON is not run. The brown-out
  detector is run where the chip's fuses set it (D245), within the limits
  of power over time below.
- Of the AVR chips, what their descriptions list as not run
  ([what is not run, said](#what-is-not-run-said)), and of the ATmega2560
  what avr8js does not do of the blocks it runs
  ([the ATmega2560](#the-atmega2560)): the modulator of `PB7`, the flag and
  the mask of a timer's third compare, a pin change's control register,
  differences of two pins, an interrupt's five cycles, and the count at
  which a compare changes its output.
- USB (D212): the run's host enumerates at the least times USB 2.0 allows a
  host and sends a request a frame; it reads no descriptor of a second
  configuration, sends no output report to a HID interface (a keyboard's
  lights), mounts no drive, and speaks to no vendor interface; it takes a
  transfer at the frame it is due and not at the bits of the cable, and
  its data toggles and its errors are not run.
- The currents are those at rest in each state, with the typical figures
  of the parts at 25 °C. A run keeps the figures of 100,000 states at most,
  and a state beyond them is worked out again each time it is reached. The
  solve adds a few hundredths at most to a run's time on the machine
  ([measured](#verification)).
- The air of a run rates the heat a regulator takes, and is what a body
  loses its heat to (D185). A resistor is held to its rating at 70 °C in any
  air, though a resistor takes less above 70 °C, and no other figure follows
  the air. The air given over time (D210) is followed by the bodies, the
  thermistors that read it, and the sensor chips, and rates a regulator's
  and a MOSFET's heat at its value at the run's start.
- What the request gives (D210) is taken at each millisecond of the run,
  and an encoder's edges between them as the cycles go in a straight line
  from one millisecond to the next.
- A light's curve is its family's, from its forward voltage at 20 mA: the
  curve of a light of its maker is not read, and the brightness of a light
  is not modelled beyond whether it is seen.
- A regulator's dropout is in proportion to its current, as that of a
  regulator whose pass transistor is a MOSFET is. One that drops near a
  volt at any current, as one whose pass transistor is bipolar, drops less
  in a run at a light load than it does: give its `dropout` at its `amps`,
  and read a run from a supply near its output with that in mind.
- The resistance to the air of the packages other than the SOT25 is a
  round figure that no data sheet was read for
  ([the heat a part takes](#a-light-that-is-lit)), and a regulator's
  enable carries no current: the pull-down inside the AP2112's EN, 3 MΩ,
  is not in the solve, so an enable held high through a resistor of some
  megohms is taken as higher than it is.
- The ATtiny85 is held to its grade from 2.7 V. Its low-voltage grade, the
  ATtiny85V, runs from 1.8 V at 4 MHz and is not told apart: on such a
  part below 2.7 V, `low supply` is a finding that its own data sheet does
  not make. So is the ATmega2560 held to its grade from 4.5 V, and the
  ATmega2560V, which runs from 2.7 V up to 8 MHz, is not told apart.
- A battery (D243): a supply with no `curve` holds its `volts` for good.
  One with a `curve` follows it by the charge it gave, its open-circuit
  voltage taken in steps of a millivolt at the run's steps of a
  millisecond; its `ohms` stay what the file gives as it empties, where a
  cell's inside resistance rises near its end (C's CR2032 from some 10 Ω
  to beyond 120 Ω); its curve is the one it is given, at one temperature
  and taken as its open-circuit voltage, so a curve read at a heavy load
  counts its drop across its inside resistance twice; and a cell's
  recovery at rest, the capacity it loses at a high current, and its
  self-discharge are not followed.
- A supply at its limit (D244) gives its `limitAmps` at once and exactly:
  the time its own loop takes to cross from its voltage to its current, the
  rise above its limit it allows meanwhile, and how its limit moves with its
  voltage and its warmth (S's 0.7 to 1.3 A over its temperatures) are not
  followed; nor a port switch's thermal shutdown, by which it turns off and
  on again into a short. A winding whose way only it closes is held at its
  share of the limit, so one that a load beside it takes current from moves
  to its share at once, where on the desk it moves over its time constant.
  It takes no lead's winding, and a file that gives `henries` with
  `limitAmps` is refused. A capacitor charged through it is followed at
  its limit where a part beside it conducts, so that its charge has a rest
  to go toward; one with nothing beside it that conducts, and one of no
  series resistance across a supply of no `ohms`, takes the supply's
  voltage at once, as before, its current beyond the limit for that
  moment.
- Not found: a supply too low for a part other than the microcontroller,
  the sum of the currents of a group of pins of the ATmega328P and the
  ATtiny85, which their data sheets limit below the chip's own 200 mA (A:
  100 mA sinking and 150 mA sourcing over a group; T: 60 mA of each; the
  ATmega2560's groups are said in a note), a light's reverse voltage, the heat of a
  part other than a resistor, a regulator, a heater, and a MOSFET (D191), an enable between the levels
  a regulator's data sheet promises, the current a USB-C source offers, and
  a part's `pins` that differ from its data sheet: BaseHalf never holds
  them against it ([what a part is](#what-a-part-is)).
- Power over time (D187): a microcontroller runs from 1.8 V, and its
  brown-out detector holds it in reset below the level its fuses set, with
  its hysteresis, where the currents give its supply (D245). Its levels are
  their typical figures, where a chip's own lies between the least and the
  most of its table (2.5 to 2.9 V at 2.7 V); a fall shorter than tBOD,
  2 µs, which the detector does not see, resets it all the same; its
  start-up's time-out is its typical figure at 5 V at any supply, where the
  table gives 4.3 and 69 ms at 3 V for 4.1 and 65 ms, and the watchdog
  oscillator's spread over the chip's warmth and supply is not followed;
  the ATtiny85's start-up on its PLL and in its ATtiny15 mode is not run,
  and such a chip starts at once, nor the longer time-out its internal
  oscillator's table gives where RSTDISBL is programmed; and the RP2040's
  brown-out detector is not run. A chip without `fuses` has its detector off, as an
  unprogrammed chip has, and starts at once, where an unprogrammed one waits
  for the start-up of the oscillator its low fuse comes with, which the run
  does not hold against its `clock`. A part's supply is followed by the levels of the circuit and, for the
  microcontroller, by its voltage where the currents are worked out; a logic
  part, a clock, a reset, and a part on the bus have power by the levels
  alone, and a regulator, a motor driver, and a step driver give or drive
  while their input reaches a high, whatever their undervoltage lockout
  says. The board view shows no mark of whether the chip has power at a
  moment: its lights and its serial text say it.
- A diode has one shape of curve, the 1N4001's, from its `volts` at its
  `amps`, and so do a bridge's diodes, from its `diodeVolts` at its
  `diodeAmps` (D206); its reverse current, its heat, and the time it takes
  to recover are not modelled.
- A diode's surge is held by the heat of a pulse at a face of a body
  without end (D240), as long as the width: its die is thick and its
  heat does not reach its package within it, which a data sheet does not
  say. The heat of a pulse is its current's square, not its forward
  voltage times its current; a part's own points of a square pulse (the
  1N4001's 45 A for 1 ms and 35 A for 2 ms, N2 p. 1, Fig. 3) are not read,
  and the law holds a flat pulse of 1 ms to 38.9 A, below them. A pulse
  begins only at a moment of the run's own, so a current that rises above
  `surge` / √2 between two moments and falls again is not held, as a peak
  between two moments is not. Each piece of a span is held at its mean
  square, which makes a pulse whose current moves pass a little early:
  the 0.1 F charge passes within a microsecond of the 3.1156 ms worked by
  hand, and the 68 µF one is held at 3.86 % of the hottest against 3.82 %.
  The integral of a piece is worked out to a millionth of the I²t over its
  share of the span. A pulse longer than the width is held by its heat
  over the width from each moment it begins, and by its mean over each
  second (D211), not by the data sheet's curve of its surge against the
  number of cycles.
- A regulator's junction follows the terms of another part in its package
  (D241): a transistor's or a triac's, on the board its data sheet names,
  in still air, from a single pulse, with nothing in the regulator's file
  to ask for it. Its own die, the other parts' heat, and air that moves
  are not in it. Its board differs from the curve's part's only at the
  slowest term, so a board of less copper than that part's warms as
  slowly at first as that part's board, and one of more is cut from the
  slowest term on; where R is below the faster terms, its die's terms are
  cut too. The fitted terms are within 0.02 of R_c of each reading, the
  TO-220's within 0.05 and hotter at 10 s. Each piece of a span is held at
  its mean heat, pieces no longer than a sixteenth of the state's shortest
  time or the network's shortest term, so a peak shorter than that is its
  piece's mean. Nothing after the run is followed: a heat that a run is
  too short to find is said beside the part from its mean over the run,
  not found. The `to92` and the `to263` have no curve and are held in each
  state.
- A resistor's film follows its size's curve of a single pulse (D242),
  which its maker gives for rectangular pulses whose mean power is near
  nothing and as a limit of its drift, not of its failing: a train of
  pulses is held by the same film, not by the curve of continuous pulses
  (V2 p. 5), and its pulse voltage (V2 p. 5, "Pulse Voltage") is not held.
  The curves are one maker's, for every chip resistor of a size. A
  resistor of another size, or of none, is held in each state.
- A regulator keeps giving when its junction is past its most: its
  thermal shutdown is not run (D241). The AMS1117 turns off at 165 °C
  (its data sheet, p. 4), TI's LM7805 above 150 °C (SNOSBT0L, p. 4),
  TI's LM317 has one at a temperature its data sheet does not give
  (SLVS044Z), and Torex's XC6206 has none; none of the four gives the
  hysteresis by which it turns on again. Its current limit is not run
  either: it gives what its load asks above its `amps`, which is
  `over rating`, where the AMS1117 holds 0.9 to 1.5 A at 5 V across it
  (p. 3), the LM7805 2.1 A, typical, into a short (SNOSBT0L, p. 6), the
  LM317 1.5 to 2.2 A at up to 15 V across it (SLVS044Z, p. 8), and the
  XC6206 folds back to 100 mA, typical, into a short (ETR0305_007, p. 5).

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

31. The solve, on circuits written by hand with answers worked out by
    hand: a divider of two resistors; a light with its resistor, and
    without one on a pin; a light the wrong way round, which carries
    nothing; two lights side by side, of which only the one of the lower
    threshold conducts; a regulator in regulation, in dropout, and giving
    nothing; a pull-up against a pin that drives low; two supplies at one
    voltage and at two; a net that no source reaches; and a solve that is
    cut short, which is `unsettled` and never runs on.
32. The board of criterion 1 run as there, with R1 and R2 of 330 ohms
    and its lights of no colour: `currents` has each light at 8.77 mA,
    where the 5 V less what the pin's 25 Ω and 330 Ω drop meets the red
    curve's piece between 7 mA (1.863 V) and 10 mA (1.900 V), from the time
    it first lit; the chip's own 9.6 mA at 16 MHz and 5 V (D173); the button with
    the pull-up's 0.143 mA while it is pressed; the supply's most, with
    both lights on and the button down, and its average over the two
    seconds, the time in each state weighted; the note beside each light
    that it is taken as red; no finding; exit 0. The same request gives the
    same report, byte for byte. With a `capacity` of 220, `hours` is 220
    over the average in milliamperes.
33. The ATtiny85 board of criterion 9 behind its regulator, with its
    resistors given their ohms: its red light at 4.07 mA, where 3.3 V less
    the drop of the pin's 33.5 Ω at 3.3 V (D173) and 330 Ω meets the red
    curve between 4 mA (1.818 V) and 5 mA (1.835 V), and its green one at
    3.55 mA; the chip's own 3.3 mA at 8 MHz and 3.3 V; the regulator's
    current with the heat of its 1.7 V of drop; no finding; exit 0.
34. Faults planted in those boards, each with exit 1: the light's resistor
    of 10 ohms on the ATmega328P is `over rating` at the light, 73.4 mA,
    with the fix "R1 is 10 ohms: at 150 ohms or more it keeps D1 at
    20 mA.", and at the chip's pin, above its 40 mA; the light straight on
    the pin is `no resistor` and `over rating` at the light and at the
    pin, 96 mA, with the fix "A resistor of at least 150 ohms in series
    with D1 keeps it at 20 mA."; a resistor of 3.3 ohms on the
    ATtiny85's 3.3 V asks the regulator for 1 A, which is `over rating`
    at the regulator, above the 600 mA of the AP2112 and with 1.71 W above
    the 0.543 W of its package (D173), and at the resistor, above the 1 W
    of its 2512; with its `amps` given as 1.5, the heat alone. The pin of
    the ATtiny85 that drives a light with 10 ohms carries 28.2 mA, above its recommended
    current and not its absolute maximum: a note beside the pin, and no
    finding of the pin.
35. A pin the chip measures on a divider of two resistors from the supply
    reads the divider's voltage, and `analog` has it as `volts`; a
    voltage given in the request takes its place; a pin whose net no
    source reaches reads 0 with D165's note.
36. A resistor whose `value` is `pull-up` is an error of the file at
    `parts[i].value` in a run of a board with a supply, and the board
    checks as before. A resistor without a value leaves `currents` with
    its note, and the rest of the report as it was without currents.
37. A board without a supply reports as before, byte for byte. Criteria
    1 to 30 hold with no word changed, but for `currents`, the
    `notModelled` of the runs whose currents are worked out, and the
    fields of a light that the error of a field it does not take lists.
38. In the view, an `over rating` is a line of the strip, with the pad of
    the pin as its place for a pin, and the middle of the part for a
    part.
39. The solve adds a small share to the machine's time of each running
    board of the tests (measured), and the board view's runs of those
    boards keep real time.

40. A light's curve (D170): the voltages of each family at 1, 5, and
    20 mA are those of the table; a light in series with a resistance from
    a voltage carries the current where the line of its curve's piece
    meets what the resistance leaves, worked by hand: a white light from
    3 V through 74 Ω 3.56 mA, on its piece between 3 mA (2.710 V) and 4 mA
    (2.758 V); from 3.3 V through 72.5 Ω 6.22 mA (D173); a red light from
    5 V through 355 Ω 8.77 mA. A solve of several lights on resistors from
    several voltages comes to rest within its rounds and gives the same
    answer from any guess.
41. The trial's board of two AA cells: a supply of 3 V with a capacity of
    2500 mAh, an ATtiny85 at 8 MHz with the firmware of criterion 27,
    which drives PB0 high while PB4 is at half of the supply or more, a
    light-dependent resistor under 33 kΩ as the divider on PB4, and a white
    light from PB0 through 39 Ω. With the sensor at 200 kΩ, the dark, the
    light is lit from the time the firmware drives PB0 and carries 3.56 mA
    (D173), which `lights` and `currents` both say, and the battery lasts
    fewer hours than with the sensor at 5 kΩ, daylight, when the light is
    dark; no finding; exit 0. With a red light in its place it is lit at
    14.3 mA. With the cells at 2.4 V by `set`, the white light is `dim` at
    0.133 mA, with the 2.4 V that drives it, its 2.57 V at 1 mA, and the
    fix, and the chip is `low supply` with 2.4 V against its 2.7 V; exit 1.
    With 470 Ω in place of 39 Ω at 3 V, the light is `dim` at 0.877 mA,
    and the fix names R4 with 390 ohms; with 330 Ω it is lit, at 1.14 mA.
42. `set` in a run: a sensor whose model is `"ohms": "ldr"` with
    `"parameters": { "ldr": 5000 }` runs at 5 kΩ as the file is, and at
    200 kΩ with `"set": { "ldr": 200000 }`, the light dark and lit by
    turns; the export's list of parts prints the resistor's `value`; a
    name that is no parameter is an error at `set.NAME` that names those
    there are; `set` that is no object of numbers is refused in words; a
    parameter the board takes from a file it shares sizes with takes the
    number too.
43. A regulator that names its enable: tied to `VIN`, the board runs as
    without it; tied to the ground, the microcontroller is `no power` and
    the regulator's `note` gives its enable's voltage; in no net,
    `floating` at the enable before the run, and `no power`; each but the
    first with exit 1. `enableVolts` without `enable`, and an `enable`
    the part has no pin of, are errors of the file.
44. A microcontroller's supply against its clock: an ATtiny85 at 8 MHz on
    2.4 V is `low supply` at its `VCC`, with both figures and the fix of a
    supply of 2.7 V; an ATmega328P at 16 MHz on 3.3 V with 3.78 V and the
    fix of a clock of 13.3 MHz or less; at 8 MHz on 3.3 V nothing is
    found.
45. A USB-C supply that names its CC pins: with both resistors of
    5.1 kΩ to the ground it runs as without `cc`; with neither, each CC pin
    is `no pull-down` before the run and the microcontroller `no power`;
    with one, the other is `no pull-down`, which says the plug works one
    way round, and the board runs; with 10 kΩ on one, `no pull-down` gives
    its whole resistance, the resistor on its way, and the range; each but
    the first with exit 1.
46. A board without a supply reports as before, byte for byte. Criteria 1
    to 39 hold but for the currents of the lights, which follow their
    curves (the figures of criteria 32 to 34 are those of their curves),
    and D168's note beside a light that its levels light and that carries
    no current, which is the finding `dim`.
47. In the view, `dim` is a line of the strip at the middle of the light,
    `low supply` at the pad of the microcontroller's `VCC`, `no pull-down`
    at the pad of the CC pin, and `floating` of an enable at its pad.

48. The figures against their documents (D173): a pin drives through
    35 Ω at 3 V and below, 33.5 Ω at 3.3 V, 30 Ω at 4 V, and 25 Ω at 5 V
    and above, on both chips; blue and white are 3.3 V at 20 mA and at
    2.57 V and 2.80 V at 1 and 5 mA, K2's figures, and the red light's
    curve is within 0.05 V of K1's; an ATmega328P draws 2.6, 5.2, 7.4,
    9.6, and 11.8 mA at 4, 8, 12, 16, and 20 MHz and 5 V, and 3.12 mA at
    8 MHz and 3 V; below a supply of 2.4 V an input reads low up to 0.2
    and high from 0.7 of it; and an ATtiny85 reads its temperature as 300
    to 303 against its 1.1 V.
49. A regulator's dropout in proportion to its current: from 3.4 V into
    33 Ω, 100 mA, it holds 3.3 V; from 3.3 V into 10 Ω it is in dropout at
    3.168 V; and one lithium cell of 3.5 V with 20 mA of load on a
    regulator of 3.3 V holds its output, with no note, where the fixed
    0.25 V of D168 had it give 3.25 V. From 3.3 V the note gives its input,
    the 6.51 mV it drops at 15.6 mA, its 0.25 V at 600 mA, and what it
    gives. A solve of regulators in and out of dropout, one feeding
    another, with lights on their outputs, comes to rest within its rounds
    and gives the same answer from any guess.
50. The heat a regulator takes for good: a sot23_5 takes 0.543 W with
    25 °C around it and 0.353 W with 60 °C, and with `"junction": 150`
    0.489 W in that air; a sot23_5 that turns 0.38 W into heat with
    `"ambient": 60` for 0.1 s is at 83.8 °C at the end of the run and no
    finding, since its junction follows its heat over time since D241
    (164), and the report says beside it that its mean heat held for good
    would put it at 130 °C, and with `"junction": 150` says nothing; one
    in a package of no curve is
    `over rating` in the state where it turns more into heat than its
    package takes (before D241 the sot23_5 was found so at 0 s); a model's `watts` of 1 W at 125 °C inside is 100 °C/W; an
    `ambient` outside −40 to 125, or that is no number, is refused in
    words; `junction` of 25 or less is an error of the file.
51. A USB-C sink's Rd is its whole resistance: 2.7 kΩ and 2.4 kΩ in a row,
    and two of 10 kΩ side by side, are an Rd; 5.1 kΩ beside 5.1 kΩ, 2.55 kΩ,
    is none, and `no pull-down` names both resistors; with
    `"ccDetects": true` 4.7 kΩ is an Rd and 4.3 kΩ is none, which it is
    without `ccDetects`; `ccDetects` without `cc`, or not true or false, is
    an error of the file.
52. A microcontroller whose supply is 5.8 V has a note beside it, which
    says that its data sheet runs it to 5.5 V and that its absolute maximum
    is 6 V, and no finding; at 5.5 V no note; at 6.5 V `over rating`, and no
    note.
53. Criteria 1 to 47 hold but where these figures change a number, and
    those numbers are the ones written in them; an open enable's
    `floating` says that the AP2112 holds its enable low inside.

54. A part with the model `i2c`, `clock`, `reset`, or `logic` and `"amps":
    0.0001` draws 0.1 mA at its `VCC` in `currents`, and 1 mA without it;
    `amps` of 0 or less is an error of the file.
55. A chip whose `GND` is `[3, 5, 21]` and whose `VCC` is `[4, 6]` runs as
    one whose `GND` and `VCC` are one pad each, with the same report.
56. The board of criterion 23 with the chip's `PD0` in no net is
    `floating` at `U1.PD0` from the moment its firmware turns its receiver
    on, with the fix in its words; with the pin's net held by a resistor to
    the supply, or the pin on its test point as criterion 23 has it,
    nothing is found.
57. `nets` and a fast light have `frequency` and `duty` over the span from
    the first rise to the last, with `from` and `to`: the light of
    criterion 23 is `"rises": 3, "frequency": 25, "duty": 0.5`, and its
    serial pin's net has the `note` that its bytes are in `serial`.
58. Every finding has its `at`: `not on the bus`, `same address`, `no
    power`, and `no pull-down`, found before the run, are at 0.
59. Criteria 1 to 53 hold but for the duties, which are over the span of
    the rises, and the `from`, `to`, notes, and times of 0 these add.

60. A board with an ATmega2560 at 16 MHz on its TQFP of 100 pins, with its
    supply on its four `VCC` pads and five `GND` pads, run for 2 s with
    firmware the Arduino command line built from a sketch, with 2.5 V
    given to `PK2`, a button on `PK0` pressed at 0.5 s for 0.1 s and one on
    `PE4` at 1 s for 0.1 s, and text sent to USART3 and to USART0: the
    light on `PL1`, which timer 3's compare interrupt toggles, is on four
    times for a quarter of a second; `PH3`, `PH4`, and `PH5`, the three
    outputs of timer 4 in fast PWM, rise at 1000 Hz with a duty of 0.25,
    0.5, and 0.75; `PL3`, the output of timer 5, at 500 Hz with a duty of
    0.5; USART1 on `PD3` sends `hello on usart1`, `A10 512` (channel 10,
    which needs MUX5), `eeprom 255 42` (the EEPROM erased, then written),
    `far 5 9` (a function above 128 KB, called by its address and through
    a pointer), and then `D` and `U` from the pin change interrupt of the
    first button and `I` from the outside interrupt INT4 of the second; the
    light on `PL0` is lit while the first button is held; USART2 on `PH1`
    sends `two`; what USART3 takes on `PJ0` comes back on `PJ1` in upper
    case, and what USART0 takes on `PE0` comes back on `PE1`; `serialIn`
    names each text's pin; no finding; exit 0. The same request gives the
    same report, byte for byte, and a runner advanced in step says what the
    command reports.
61. A firmware written by hand for 256 KB: from 0 a jump to an address
    above 128 KB; text read there by ELPM above 192 KB; a call and its
    return above 128 KB; a call by EIND and Z, and a jump by them; a call
    whose next instruction is the first above 128 KB, 0x10000 in words,
    where the chip then waits while a timer's interrupt is taken there and
    toggles a light on `PL1`. The report has the text `far` and `CEJB`
    once, and the light on four times in 2 s; avr8js alone, without the
    adapter's return, said its text again and again.
62. The currents of the board of criterion 60, with its resistors given
    their ohms: the chip's own 20.3 mA at 16 MHz and 5 V; a light on its
    pin as on the ATmega328P, from a pin of 25 Ω at 5 V; and a pull-up of
    36 kΩ. A group of its pins above its sum is a note beside the chip and
    no finding; its `VCC` above 800 mA is `over rating`; at 16 MHz on
    3.3 V it is `low supply`, below the 4.5 V its data sheet asks, with
    the fix of a supply of 4.5 V or more; at 20 MHz it is `low supply` at
    any supply.
63. Text for a pin that is no receiving pin of the chip, and a voltage for
    a pin it does not measure, are refused in words that name its four
    receiving pins and its sixteen measured pins; a firmware larger than
    its 256 KB is refused in words; `atmega2560` with no `VCC` or `GND`
    in `pins` is an error of the file, as for the other chips.
64. Criteria 1 to 59 hold with no word changed, but for the words of a
    refusal of text to an ATtiny85, which name the chips that have a
    serial port, and of the error of a model the engine does not have,
    which name the models.
65. The firmware of criteria 23 and 26, written for the ATmega328P and
    using only what the two chips have at the same addresses, runs on an
    ATmega2560: the three transfers of criterion 23 to the part at 72 on
    `PD1` and `PD0`, its light three times, and its text on `PE1` from what
    `PE0` took, each a millionth of a second or two later, where the
    firmware's calls and returns take a cycle more each with return
    addresses of three bytes; and the bytes of criterion 26 on `PB2`,
    `PB3`, and `PB1`, with 0 coming in where its DDRB, written for the
    other chip, holds `PB3` low, and `PF0`, its channel 0, read as 337 of
    1.65 V.

66. Power over time (D187): a board whose ATmega328P is fed through a key
    in its supply's line, with firmware the Arduino command line built that
    adds one at its start to a count that the start of its program leaves
    as memory held it, says the count, and blinks a light five times a
    second: the key pressed from 0.1 s to 0.6 s and from 0.8 s to 1.3 s of
    a run of 1.5 s starts the chip twice from its reset, `chip` has
    `"powered": [[0.1, 0.6], [0.8, 1.3]]`, its serial text is `start 1`
    twice, as its memory is 0 at each power-up, its light is lit from each
    power-up for 0.1 s of each 0.2 s and dark when the power goes, nothing
    is found, and exit 0.
67. With a chip played by a script that lights a light 0.25 s after its
    reset: a key in the supply's line pressed from 0.1 s to 0.6 s and from
    0.8 s to 1.2 s of a run of 1.5 s gives `"powered": [[0.1, 0.6], [0.8,
    1.2]]` and the light on from 0.35 s and from 1.05 s; the runner says
    `powered` false at 0 and true while the key is held, and `runs` true.
    With the key never pressed, `no power` at 0 is made at the end, with
    `"powered": []` and the whole run in `ran`; with the key's other pin
    left open, `no power` before the run, `"ran": 0`, and `runs` false. A
    supply through 100 ohms that a button holds to the ground stops the
    chip while it is held, at 5 mV, which is no `low supply`, and the chip
    starts again from its reset when it is let go: `"powered": [[0, 0.4],
    [0.6, 1]]`. Behind a battery of 100 kilohms inside, the chip starts and
    stops at the moment of the key's press, counts no time, has
    `"powered": []`, and is `no power` at the end with the most its supply
    was, 0.36 V.
68. A key's contact that is closed at rest, on a regulator's enable that a
    resistor holds up: pressed from 0.1 s to 1 s of a run of 1.2 s, the
    chip has `"powered": [[0.1, 1]]`, its light is no `dim` at 1 s, and
    the regulator's note says the spans in which it gave nothing. A key of
    two contacts, one in the supply's line and one on the enable, pressed
    together powers the chip, which no button alone could. A clock and
    logic behind a key drive nothing until its press: the clock is low from
    its power and rises half a period after it, the logic has `"powered"`,
    and both stop at its let-go; with the key never pressed each is `no
    power` at 0. A part on the I2C bus behind a key acknowledges nothing
    before its press and answers from its registers after it.
69. A button with `"normally": "closed"` joins its nets at rest and parts
    them while it is pressed; `normally` that is neither `"open"` nor
    `"closed"` is an error of the file at the field.
70. A diode (D187): its law gives 0.701 V at 10 mA, 0.779 V at 0.1 A, and
    0.93 V at 1 A, and its curve is 44 points; from 5 V through it and
    100 ohms to the ground a chip beside the resistor has its power and the
    resistor carries 42.5 mA, worked by hand on the diode's piece from 40
    to 50 mA; a battery put in backwards behind it gives the chip no power
    and carries nothing, before the run; it is `over rating` above its
    `amps`, and with more than its `reverseVolts` across it backward; a
    field it does not take is an error of the file.
71. A regulator fed 12 V whose model gives no `inputVolts` is `over rating`,
    with the AP2112's 6.5 V in the message; with `"inputVolts": 30` nothing
    is found, and with 10 the message names its "inputVolts". A bridge and a
    stepper fed 36 V without it are `over rating` with the DRV8833's 11.8 V
    and the A4988's 35 V; with 50 and 45 nothing is found. An `inputVolts`
    that is no number above 0 is an error of the file.
72. The gate of a MOSFET driven from a pin through 100 ohms and held low by
    100 kilohms is `high` while the pin is high, the lamp on its drain
    carries its 0.25 A, and the drain's net is `low`; the middle of two
    equal resistors from 5 V to the ground is `unknown`.
73. A net watched through 500 changes has `"changes": 500`, `"kept": 200`,
    and 200 entries; one that changed less has no `kept`. A net named
    "+5V" is an error of the file that says the rule.
74. A motor driven from 6 V through a bridge by a wave of 20 kHz that drives
    it 62.5 ns of each period and brakes it between carries 1.24 mA at
    most, worked by hand from its winding's 3 mH and the 6.36 ohms of its
    way. Criteria 1 to 65 hold with no word changed, but for the reports of
    the actuators' currents that running a world's D187 changes.
75. Lines sent a line at a time (D190): a firmware that the Arduino command
    line built from a sketch, which reads its serial port through the
    core's buffer of 64 bytes and takes a while over each line, is sent the
    trial's job of D190 as a file with `"after": "ok"`, and takes every
    line of it in its order, each sent at the moment the line feed of the
    `ok` before it came; the same file sent at once as `text` loses lines.
    `streamed` says each line's number, text, `at`, and `answered`, and
    `sent` and `unsent`; a line that waited when the run ended is
    `waiting`; a `wait` that runs out is `no answer` at the port's
    receiving pin at its moment, no line after it is sent, and an answer
    after it counts for nothing; a line of nothing but spaces is not sent;
    `lines` and `text` with `after` are sent the same way; without `after`
    a `file` and `lines` are sent at once. Each wrong field is refused in
    words. A runner advanced in one piece or in many reports the same.
76. How a run keeps up (D192): the same request gives the same report as
    before D192, byte for byte: each of the 361 runs of `basehalf --board`
    and `basehalf --world` that the tests of boards and worlds make, the
    trial's conveyor through seven requests of its board and its world,
    and a trial's printer run in its world for 330 s, heating and then
    printing a square from a host that sends its G-code.
77. The engine's chip tells each event at the cycle at which avr8js alone
    tells it: firmware that runs each timer of the ATmega328P and of the
    ATmega2560 in each of its modes (normal, CTC, fast PWM of 8 bits and to
    ICR, phase correct, phase and frequency correct), with a compare at 0
    and near its top, writes and reads of a count, and its clock changed,
    and the trial's conveyor ramping its belt by its wave of 20 kHz. A
    count in place that passes a top, a bottom, or a third compare, or an
    event put in the list at another place, tells another cycle.
78. A solve by the plans of its structures gives each answer of a solve of
    its own, to the last bit, while a source of its own changes its
    voltage, and takes no plan of another structure kept under the same
    shape.
79. The trial's conveyor runs its board for 3 s, a second of it ramping,
    and its world for 7 s at least 1.5 times as fast as real time through
    the command, and a trial's printer heats and prints at least 1.5 times
    as fast through its runner, in Node, on the machine of the measure,
    while other work runs on it ([how a run keeps up](#how-a-run-keeps-up)).
80. The width a current needs (D191): with 0.035 mm of copper and a rise of
    10 °C, 1 A needs 0.300 mm, 3.33 A 1.58 mm, and 10 A 7.19 mm, and with
    0.07 mm half of each; a rise of 20 °C asks 0.66 of the width of 10 °C.
81. The printer's board of D191, run with its bed and its hot end heating:
    `HE_SW`, 1.2 mm wide for its heater's 3.33 A, is `over rating` at
    `QHE.D` with the 1.58 mm it needs, and `V12` at `J1.V12` with 1.59. The
    pins of `BED_SW`, `VBED`, and `GND` that carry the bed's current are
    measured on the board's copper, each with its narrowest width on both
    sides, and each net that is too narrow is `over rating` once, with both
    widths, the place, and its other pins that are too narrow. On a board
    of the tests whose chip switches a heater through a MOSFET, each net of
    0.2 mm that carries the heater's current is `over rating` once, at its
    first pin of the most current, and with `"width": 1.6` none is.
82. The measure of the copper at a pin, on copper written by hand: a straight
    trace of 1.2 mm is measured as 1.171 along `x` and along `y` (1.2 less
    what the grid loses at its two edges), within 0.06 under 1.2 at 45
    degrees, and over 1.2 by 9% at most at 22.5 degrees; two traces from
    one pad are measured as both; a pour whose neck is narrower than its
    traces is measured at the neck; four spokes of 0.5 mm are 2 mm, less
    what the grid loses at their edges; a via joins the two sides; a pad
    that no copper leads away from has no measure.
83. A MOSFET's heat: the bed's IRLB8721 of the printer's board turns
    0.858 W into heat at 9.93 A, and its junction is at 78.6 °C with 25 °C
    around it, which `currents` gives as its `watts` and `junction`; no
    finding. With `"ohms": 0.05` it is `over rating`, at 313 °C, with the
    figures; with `"watts"` of 5 and `"junction": 175` it is held to
    30 °C/W and not found at 25 °C. A MOSFET switched by a wave of 490 Hz at
    12 V and 9.93 A turns 2 × ½ × 12 × 9.93 × 0.0000001 × 490 = 5.84 mW
    more into heat, and its note says so. A `switching`, `watts`, or
    `junction` that is no number above 0, or a `junction` of 25 or less, is
    an error of the file.
84. Criteria 1 to 79 hold with no word changed, but where a MOSFET's report
    gains `watts` and `junction`, and where a run's copper is too narrow for
    its current.
85. (D195) A diode ahead of a regulator powers it: 9 V through a 1N4001 to a
    regulator of 5 V, its enable on its input, runs the chip behind it; the
    diode put in backwards is `no power` that names it, "in backwards". A
    regulator's enable on its own input is no `floating` while a switch
    before them is open.
86. (D195) In fast PWM a compare at TOP is a constant output, high not
    inverted and low inverted; at BOTTOM a spike a count long each period.
87. (D195) DIDR0 turns a measured pin's digital input off: it reads 0 through
    its port and is no `unknown`; a pin between the levels without it is.
88. (D195) The ADC reads against AVCC, the 1.1 V inside, or AREF as the
    circuit holds it, as ADMUX's REFS bits choose.
89. (D195) A bridge driven at 90% by a wave of 7.8 kHz coasts on its diodes
    in each gap and turns its motor at its speed worked by hand; a driver of
    two bridges drives each motor by its own inputs, one coasting while the
    other turns.
90. (D195, D196) An analog sensor takes its figures from its part file or
    its board, the run knowing none by its name, interpolates its curve,
    follows its supply where its output is a share of it, draws its current,
    and reads its own while no sense sets it; a wrong model is an error at its
    place.
91. (D195) `set` takes an expression of numbers in quotes, and refuses one
    that names a parameter.
92. (D196) A part file is read and checked where a board names it: a part
    takes its model and its pins from it, and its errors are said at the
    board's `file` with their places and lines in the part file: a figure
    without its place, a place of no figure, a figure in another unit, its
    version, a file that is not there, its package against the footprint, a
    pin on a pad the footprint does not have, pins on the board beside it,
    and a figure given in both.
93. (D196) A regulator whose drop is near one voltage at every current, an
    AMS1117 of 1.1 V, gives 2.9 V from 4 V at 88 mA and at 518 mA alike,
    and holds its 3.3 V from 5 V; a typical LDO holds its 3.3 V from 4 V at
    88 mA.
94. (D196) A part that gives nothing runs on the typical figures of its
    kind, and its report's `figures` lists each it assumed and each rating
    it was not held to, by its field; a regulator fed 12 V without its own
    `inputVolts` is no finding, and nothing of the report names another
    part; with its own figures it is held to them: a regulator, a bridge, a
    step driver, a diode, a light, and a MOSFET's heat.
95. (D196) The three sensors' part files, held against their data sheets,
    run as their curves say: 1.27 V at 100 mm from the GP2Y0A41SK0F.
96. (D204) A capacitor of 1 µF charged through 10 kΩ from 5 V is at 63.2%
    of it at 10 ms and 99.3% at 50 ms, within 1 µV of e^(−t/RC); two that
    share a way follow their equations within 1 µV; the run reaches a
    level at the time by hand, and asked at more moments gives the same.
97. (D204) A wave of 1 kHz through 10 kΩ and 1 µF gives its mean, V·D,
    within 2 mV, and its ripple within 1% of V·D(1 − D)/(f·RC), at duties
    of 0.5 and 0.25.
98. (D204) 10 kΩ and 1 µF on `RESET` hold the chip in reset until 23.026 ms
    (RC·ln 10), which `chip.reset` gives; a button on `RESET` holds it
    again while pressed and 23.026 ms after.
99. (D204) A button whose contact bounces is read as one fall and one rise
    with 1 µF on its 10 kΩ pull-up, the rise 9.163 ms (RC·ln 2.5) after the
    contact last opens, and as every bounce without it.
100. (D204) What the supplies give at a moment within a state is what the
    parts deliver and lose and the capacitors store, within a millionth;
    a capacitor above its rated voltage is `over rating`; and a board
    without a capacitor gives its report as before, but for the sentence
    of what is not modelled.
101. (D206) A series RLC of 10 ohms, 1 mH, and 10 µF stepped to 5 V
    follows 5·(1 − e^(−αt)(cos ωt + (α/ω)·sin ωt)), α = 5000 /s and ω =
    8660.25 rad/s, within 1 µV: it rings at 1378.3 Hz, its peaks fall by
    e^(−2πα/ω) each period, and it overshoots by 16.30%; what the supply
    gives at a moment is what the resistor loses and the capacitor and the
    winding store, within a millionth.
102. (D206) A motor held still that a MOSFET starts from a supply of 6 V
    and 0.5 ohms, with 1000 µF on its rail, takes the rail along the closed
    form of its two states, within 1 µV, to 5.545 V; carried apart, each
    with the other at rest, as before D206, the rail was 0.11 V lower at
    1 ms. A motor that turns, started by a firmware through a MOSFET,
    dips its rail as the held one does, to a microvolt, through its first
    millisecond, in which its turning holds at the speed of the span's
    start; from then its turning lifts the rail, by 2.6 mV at 2 ms and
    56 mV at 10 ms.
103. (D206) An LC of 10 mH and 10 µF behind a pin's wave of 25 kHz gives
    its load of 100 ohms the wave's mean by its divider, within 1 mV, at
    duties of 0.5 and 0.25, and a ripple within 1 µV of the exact one and
    within 3% of V·D(1 − D)/(8·L·C·f²); the same request gives the same
    report.
104. (D206) A held motor of 6 ohms and 3 mH whose MOSFET turns off goes on
    through a 1N4001 across it: its current within 1 nA of the exact answer
    on the diode's pieces, stopping within 1 ns of it, and within 1% of the
    diode's law; the old fixed drop of 0.42 V took longer by the amount
    measured. A bridge that coasts carries its motor on along its two
    diodes' curve into `VM`.
105. (D206) A pin of the chip that drives 100 µF with no resistor is `over
    rating` at the pin, with its peak of some 200 mA, its time, the
    capacitor, and its absolute maximum of 40 mA, and a resistor of at
    least the ohms the fix names keeps it within it; with that resistor it
    is no finding. A diode above its `surge`, a MOSFET above its `pulse`,
    and a capacitor whose ripple over a second is above its `ripple` are
    `over rating`; a current above a diode's `amps` for longer than its
    `surgeSeconds` is said beside it; and a part that gives no figure of a
    pulse is held to none, which its `figures` say.
106. (D206) An inductor is read from its file and from a part file: its
    henries by its value or `henries`, its `ohms` and its `amps`, and the
    errors of a value that is no number of henries and of an inductor
    without any; it joins its nets weakly in the levels, is its resistance
    at rest, and is held to its `amps` by what lasts.
107. (D207) A part of registers is read from a board's model and from a part
    file, `i2c` and `spi` alike, and each wrong thing of it is an error at
    its place: a register's number, a byte out of its range, a name or a
    field given twice, fields that share a bit, a bit beyond 7, a setting's
    table by a field it does not name or without an entry at a value the
    field can take, an expression that names no field, a quantity the engine
    does not know, its outputs on registers that overlap, a register of an
    output that is written, `modes` beyond 0 to 3, `read` and `multiple` on
    one bit, an address set by a pin the part does not name, and in a part
    file a register, a field's quantity, or a top figure without its place.
108. (D207) A chip played by a script writes and reads a part of registers
    byte by byte: on I2C the pointer by the first byte, a read only
    register that keeps nothing, `multiple` that holds or moves the pointer,
    a part whose address its pin sets answering at the one of its level and
    `floating` where no level reaches it; on SPI a transfer from the fall of
    its select to its rise, the read bit and the multiple bit, a byte in a
    mode the part does not take `wrong mode` and nothing of it taken, two
    parts selected at once `conflict`, a byte sent lowest bit first turned
    about, and a transfer faster than `hertz` `over rating`.
109. (D207) An MPU-6050 by its part file, on the I2C bus of an ATmega328P
    whose firmware the Arduino command line built with the core's own Wire
    library: it reads `WHO_AM_I` 0x68, asleep its outputs are 0, and woken
    with ±4 g and ±500 °/s and a filter of 44 Hz it reads a board tilted by
    30° about its y axis as sin 30° and cos 30° times 8192 counts, within
    the deviation its noise has at that bandwidth (four of them), and a turn
    of 30 °/s about its z axis as 30 × 65.5 counts; its temperature reads
    the air's 25 °C as (25 − 36.53) × 340 counts; a burst gives one reading
    of all axes; and a request with an expression of `t` follows the tilt in
    time, delayed by the filter as its data sheet says.
110. (D207) An ADXL345 by its part file on the SPI bus, in mode 3 with its
    select on a pin of the chip, read by a firmware built with the core's own
    SPI library: `DEVID` reads 0xE5, in standby its outputs are 0, and in
    measurement mode at full resolution it reads 1 g as 256 counts and a
    board tilted by 30° as 128 and 222 counts, within its noise; in 10-bit
    mode at ±8 g as 64 counts a g; and in mode 0 it is `wrong mode` and the
    firmware reads no device.
111. (D207) An SSD1306 on I2C and on SPI keeps the frame a firmware built
    with the Arduino command line draws (a frame around the panel, a
    checkerboard of 8 by 8, and text of a font of its own), in page mode
    and in horizontal mode, and its picture at a moment the request asks is
    that pattern pixel for pixel. With its bytes played: its three
    addressing modes, a panel without its charge pump enabled stays dark and
    says so, the COM pins' configuration of the other wiring interleaves its
    rows, `A7h` inverts it, its contrast is the strength of a lit pixel, and
    `RES` resets its settings and keeps its memory.
112. (D207) The same request with a sensor chip and a display gives the same
    report, byte for byte, and the same pictures, byte for byte.
113. (D208) A board with an RP2040 at its 12 MHz crystal, a flash of 2 MB
    on its QSPI pins, its core regulator's output on its `DVDD`, and one
    rail of 3.3 V, run with a firmware the Arduino command line built with
    `--fqbn rp2040:rp2040:generic`, starts from its boot ROM, which reads
    the second stage from the flash and starts the firmware: the light on
    `GPIO25` is on from 0.25 s to 0.5 s and from 0.75 s to 1 s, each change
    within 10 µs of its moment, as the sketch's `millis()` schedules it;
    and the report's `chip` says its clock, 12000000, and the system clock
    the firmware set, 200 MHz.
114. (D208) The same firmware drives `GPIO2` from a slice of its PWM at
    1000 Hz and a duty of 0.25 by `analogWrite()`, and `GPIO20` from another
    at 20 kHz and 0.75 by the SDK, which the report's nets give; its UART0
    sends at `U1.GPIO0` at the 115,177 baud that its divider of 26 + 3/64
    gives from the peripheral clock of 48 MHz, a line of 100 characters
    taking 8.684 ms by `micros()`, 100 characters' time at that baud, and
    says back the line the request sends to `U1.GPIO1`; its UART1 sends at
    `U1.GPIO8` at 38,400 baud, its divider 78 + 8/64 exactly.
115. (D208) The same firmware's `Serial`, its USB CDC port, gives its text
    at `U1.USB_DP` once the run's host has opened the port, and answers
    the text the request sends to `U1.USB_DP`, as the sketch echoes it. A
    board whose `USB_DP` is in no net gives no text there, and says so
    beside the chip.
116. (D208) The same firmware reads two registers of an `i2c` part at 0x48
    on I2C0 (`GPIO4`, `GPIO5`), with their pull-ups to 3.3 V, at 100 kHz,
    and prints them; the report's `i2c` has the write of the register and
    the read of its two bytes, acknowledged; with no part at the address,
    both are not acknowledged, the firmware's `Wire` reads nothing and goes
    on, and nothing is found. Its SPI0 sends a byte at 1 MHz, which its
    MISO, on the net of its MOSI, reads back.
117. (D208) The same firmware measures `GPIO26` against `ADC_AVDD`: 1.65 V
    given by the request reads 2048 of 4096; and `GPIO27`, on a divider of
    two 10k from the rail, reads 2048 as the currents work it out, once the
    firmware has turned the pin's pull-down off. With `ADC_AVDD` in no net
    it reads 0, which a note beside the pin says.
118. (D208) A board whose RP2040 has no flash on its QSPI pins, or whose
    flash's `IO1` is on another net, does not run the firmware: the finding
    `no flash` at `U1.QSPI_CSn` says which line is where. Its boot ROM tries
    the flash for some 0.48 s from its ring oscillator, then starts its USB
    with its system clock at 48 MHz, and waits there as a drive. A firmware
    larger than the flash is refused in words before the run.
119. (D208) A board whose `VREG_VOUT` is not joined to `DVDD` has `no
    power` at `U1.DVDD`, whose words say to join them or to give `DVDD` a
    supply of 1.1 V; the currents of a board that runs give `U1/VREG` the
    core's 43 mA at the 200 MHz the firmware set, by R Figure 173's line,
    and `IOVDD` the chip's own 1.2 mA and what its pins drive: the light's
    4.04 mA, above the 4 mA at which R gives the pin's levels, which a note
    beside the pin says.
120. (D208) A world whose board drives a DC motor through a bridge from an
    RP2040, by a PWM of 20 kHz, turns the motor's joint as the AVR chips'
    boards do: its speed within 2% of the motor's line at the wave's mean
    voltage.
121. (D208) The same request gives the same report twice, byte for byte,
    whether the runner is advanced at once or a millisecond at a time; and
    the binary image the compiler wrote, which is what its UF2 file places
    in the flash to the byte, gives the report its UF2 file gives.
122. (D208) BaseHalf's floating point, called at the ROM's tables by the
    firmware with values worked by hand, gives R's results for the five
    basic operations, correctly rounded and even on a tie, and keeps R's
    rules for denormals, NaNs, infinities, and conversions: 38 values of 17
    functions, single and double. The SDK's `float` and `double` through it
    print 1/3, the square root of 2, `sinf(0.5)`, and 10^6 e.
123. (D208) The same board with its supply through a button pressed from
    0.1 s to 0.8 s runs its RP2040 in that span alone, from its reset at
    its power-up (D187): `chip.powered` is `[[0.1, 0.8]]`, and its light is
    on from 0.35 s to 0.6 s, each within 10 µs, by a `millis()` that counts
    from the power-up.
124. (D208, at its merge with D207) An RP2040 gives its SPI0's mode by
    SSPCR0's SPO and SPH. A firmware that reads D207's ADXL345 by its part
    file on SPI0, its select on `GPIO17`, in mode 3 reads it as criterion
    110 does from an ATmega328P: its identity 0xE5, 0 in standby, and a
    tilt of 30° at full resolution and at 10 bits of 8 g, each within the
    same counts. Read in mode 0, the part takes nothing and sends nothing
    back, the firmware reads 0, and the board has `wrong mode`, whose
    message names SSPCR0's SPO and SPH.
125. (D212) An ATmega328P whose model gives no `eeprom` reads 0xFF from
    each byte of its 1,024. A firmware that writes a byte with avr-libc's
    `eeprom_update_byte` reads back what it wrote, its EEPE set for 3.4 ms
    of the run's time at its clock; with its power cut and given back in
    the run, it reads what it wrote; and with `eeprom` naming the `.eep`
    file the Arduino command line wrote from its `EEMEM` data, it reads
    those bytes from its first. An ATtiny85 and an ATmega2560 alike, each
    at its own addresses and its own size, an address beyond it wrapping.
126. (D212) An `eeprom` that is no Intel HEX file, is cut, places a byte
    beyond the chip's EEPROM, or is an RP2040's is refused in words.
127. (D212) An ATmega328P whose firmware enables its watchdog at
    `WDTO_2S` and then hangs is reset 262,144 cycles of 114.2 kHz,
    2.2955 s, after its last WDR: `chip.resets` has the moment and
    `watchdog`, the firmware starts again and reads WDRF in MCUSR, and its
    working memory's `.noinit` count goes on. A firmware that feeds its
    watchdog in its loop is never reset in 10 s. In its interrupt mode at
    `WDTO_15MS` its interrupt comes every 2048 cycles of its oscillator,
    17.93 ms; in its interrupt and reset mode, an interrupt and then a
    reset a time-out later. An ATtiny85 and an ATmega2560 alike at their
    own oscillators.
128. (D212) A firmware that sets SMCR's SE has `sleep` in `chip.notRun` at
    that moment, once; one that sets ACSR's ACD alone has no
    `analog comparator`. Each chip's description lists what it runs and
    what it does not, and the skill names each block not run.
129. (D212) An RP2040 whose firmware calls `rp2040.rebootToBootloader()`
    with a key held at its start is reset by its watchdog: `chip.resets`
    has the moment and `watchdog`, its boot ROM starts its USB boot, and
    the run's host enumerates the boot ROM's device, 2e8a:0003, with its
    mass storage and its vendor interface; a run of 1 s ends in seconds of
    the machine's, where it did not end at all.
130. (D212) A chip whose time stands still, as a clock whose alarm sets
    itself again for its own moment, stops the run with `stopped` at that
    moment, and `ran` is that moment; a run that takes more than 60 s of a
    played machine's time for each second of its own, once it has taken
    20 s, stops so too, with its figures.
131. (D212) An RP2040 keyboard of four keys and a consumer control, built
    with the Arduino core for the RP2040 and its own USB stack: the run's
    host enumerates it 100 ms, 50 ms, and 10 ms after it attaches and a
    request a frame, and the report gives its device descriptor, its
    strings, its configuration, its interfaces, and its HID endpoint
    polled at the power of two of milliseconds not above its `bInterval`.
    Each press of a key gives a report of its key, decoded as `F13` to
    `F16`, and each release an empty one; the consumer control's
    `Volume Increment`, `Volume Decrement`, and `Mute`, each pressed and
    let go; each taken at a poll of the endpoint, as the firmware sent
    them. The same request gives the same report twice.
132. (D210) A board alone whose ATmega328P reads an analog soil probe, a
     potentiometer, and an encoder, its firmware built by the Arduino
     command line from a sketch kept beside it, is given each over time by
     the request's `sense`: the probe's moisture as 60 − 20t %, read by the
     firmware at each moment within one step of the ADC of its curve worked
     by hand; the wiper as 0.5 + 0.4 sin(36t°), its readings within one step
     of 1024 times the wiper; and the encoder as 20t cycles, all 4 × 20t
     edges counted by the firmware at each moment, and none lost at 400
     cycles a second. The report's `given` says each, its `notModelled`
     says they were given, and the same request gives the same report.
133. (D210) A sensor of a quantity the run does not work out reads with its
     `unit`, and its errors are at the model: no `unit`, `temperature`, a
     `unit` of one of the four. Its noise and its delay are its part's, as
     in a world; the schematic draws its mark, its unit over `given`.
134. (D210) `ambient` of an expression of `t`: a body follows the air by its
     time constant within 0.01 °C of its closed form (the law's row above);
     an expression that leaves −40 to 125 in the run, or names anything but
     `t`, is refused in words.
135. (D210) A request's `sense` of a part that reads nothing given, of a
     thing it does not read, of the wrong count of values, and of an
     expression of another name is refused in words that say what it reads.
136. (D210) A board alone whose ATmega328P reads a TMP36 in the air, given
     as 20 + 10t °C, and a sensor of temperature on a body of 1 J/K that
     loses 1 W/K to that air, with a `delay` of 0.1 s in its part file: the
     firmware reads the TMP36 at each moment within one step of the ADC of
     its curve at the air then, and the other at its body's closed form,
     20 + 10 (t − 1 + e^(−t)), 0.1 s before; a request that gives a sensor of
     temperature its temperature is refused, and so is a `body` of a sensor
     of another quantity.
137. (D211) A held motor of 6 ohms and 3 mH, switched from 6 V for 0.5 ms
    of each 2.5 ms with a 1N4001 across it, has the diode's most current
    the winding's 6/6.1 (1 − e^(−0.5 ms·6.1/3 mH)) at the first turn-off,
    and its `mean` 400 times the charge each freewheel carries on the
    diode's pieces, worked by hand, to three figures. A winding that keeps
    a diode of 1 A above 1 A on average over a second is `over rating` at
    the diode.
138. (D211) A winding of 1 mH and 0.5 ohms, switched from 5 V by a MOSFET
    with no diode across it, cut off at 3.85 A, gives the MOSFET the energy
    of its avalanche at 30 V, 30 times the charge of L di/dt = −(0.5 i +
    30 − 5), to three figures; the MOSFET that gives no `avalanche` is
    `over rating` at its first one, one that gives 0.21 J is no finding, and
    one that gives 5 mJ is. A winding whose way a button opens with nothing
    to carry its current is `over rating` at the winding with its ½LI²; one
    whose way a MOSFET's body diode carries, as a buck's low-side switch
    does, gives the MOSFET its current; and a coil on a pin that becomes an
    input carries its 30.3 mA through the pin's clamp, which holds the pin
    0.736 V beyond its ground, `over rating` at the pin.
139. (D211) A supply of 5 V, 0.2 ohm, and 1 µH charging 10 µF has its most
    current and its time, and the width of its pulse above half of it, as
    the series RLC's closed form gives them to three figures: 10.4 A at
    4 µs. With `"pulse": 5` it is `over rating` there. A supply that gives
    neither `henries` nor `ohms` says them as assumed in `figures`; one of
    `"henries": 0` charges its capacitor at once, as before.
140. (D211) A USB-C sink with 4.7 µF on its VBUS and 22 µF behind 1 ohm is
    `over rating` at its VBUS at 0 with 26.7 µF, above the 10 µF a sink may
    show at its connector.
141. (D211) A regulator of 3.3 V behind 1 ohm and 10 µF, with 1 µF on its
    output, at its power-up gives nothing, then drops its line from its
    input, and holds its output from where its input less its drop reaches
    it: its input and its output within 20 µV of a fine step of the same law
    at each microsecond to 60 µs, its output never above its input, and its
    heat never below 0. A red light fed by 100 µF that a key lets go stays
    lit by its current, and goes dark where its current falls below 1 mA,
    within 0.1 ms of a fine step.
142. (D211) A GP2Y0A41SK0F at 40 mm on a supply of 0.15 ohm reads 928
    against the chip's 3 V with a load of 0.25 A off and on, and an ADXL335
    at 0 g reads 512 against the supply it shares with the chip.
143. (D211) A chip whose ground returns through a MOSFET whose gate a
    divider holds up from the battery runs, the MOSFET carrying all the
    battery gives; a chip behind an SS34 whose rail a divider to the ground
    also reaches runs; with the switch before the diode open the board is no
    `unsettled`; and a MOSFET in the ground return that does not conduct is
    named where the way back to the supply's ground stops, with its gate
    over its source. A diode's curve never goes below 0 V.
144. (D211) A step driver that never stepped says the microsteps its pins
    set at the end of the run, and a supply over its rating whose winding
    follows each pulse of a wave of 488 Hz says the winding's time constant
    and that a faster wave carries the mean.
145. (D211) A regulator of 5 V that drops 1.4 V at no current, behind a
    Schottky and a supply of 12 V, 0.2 ohm, and 1 µH, gives nothing while its
    input less its output is below 1.4 V, holds its 5 V within 200 µs, and
    says beside it that its most was a moment's, as its output's capacitor
    charged through it.
146. (D213) A register map gives each register its width and its order, and
    each wrong thing of them is an error at its place: a width outside 1 to
    4, a `holds` beyond its width, a field beyond its last bit, an `order`
    or a field's `only` that is neither of its words, an output that begins
    at a wide register of another width, a `pointer` that is none of its
    three words, and an address of several pins that the part does not name
    or whose highest address is beyond 119.
147. (D213) A chip played by a script reads and writes a part of wide
    registers: two bytes of 06h of an MCP9808 by its part file are 0x00 and
    0x54, and a third is 0x00 again; its 08h of one byte is 0x03; a write of
    a register of two bytes goes in byte by byte, and one cut after its
    first byte leaves that byte; `stays`, `next`, and `wraps` each do what
    they say, after 255 and after a part's last register; a field that is
    `only: "read"` keeps its value through a write, and one that is
    `only: "clear"` is cleared by a 0 and kept by a 1; and an address that
    three pins set answers where their levels put it.
148. (D213) An MCP9808, an LM75A, and a TMP102 by their part files, on the
    I2C bus of an ATmega328P whose firmware the Arduino command line built
    with the core's own Wire library: the firmware reads the MCP9808's
    identities, 0x0054 and 0x0400, and goes on only then; in air of
    23.5 °C each reads 0 before its first reading and then the air to its
    resolution, the MCP9808 376 counts of 0.0625 °C, the LM75A 0x1780 (188
    counts of 0.125 °C at its highest 11 bits), and the TMP102 0x1780 (376
    of 0.0625 °C at its highest 12 bits), the TMP102's first 10 ms after its
    power and the LM75A's 100 ms; the LM75A's configuration of one byte reads
    0x00 between registers of two and its `Tos` 0x5000; the TMP102's
    configuration reads 0x60A0, and written 0x0000 reads 0x6020, its
    read-only bits kept, its rate then a reading each 4 s; and in air of
    20 + 2t °C each follows the air at its own rate.
149. (D213) An MCP9808 whose resolution register is set to 0.5 °C reads its
    temperature in steps of 8 counts, a reading each 30 ms, and its
    shutdown bit stops its readings; a DS3231's temperature is read first
    2 s after its power and then each 64 s, 10 bits of 0.25 °C at the
    highest bits of 11h and 12h.
150. (D213) A DS3231 by its part file, on the I2C bus of an ATmega328P at
    1 MHz whose firmware the Arduino command line built: the firmware sets
    it to 2024-06-01 12:00:00 and reads 12:09:59 at 599.9 s by its
    `millis()`, and the chip's interrupt has counted 599 falls of its 1 Hz on
    INT/SQW, the first 1 s after the write of its seconds, each hundred
    100 s apart by `micros()` to its step of 64 µs, and the first and the
    last 598,000,000 µs apart; the report's `clock` says 32768 Hz, ±2 ppm
    at the air of 25 °C, ±1.2 ms over the run of 600 s, and 599 steps.
151. (D213) A DS3231 given its `time` by the request carries as a calendar
    does: 2024-02-28T23:59:50 reads 2024-02-29T00:00:00, a Thursday, 10 s
    later; 2023-02-28T23:59:55 reads 2023-03-01; 2024-04-30T23:59:58 reads
    2024-05-01; 2024-12-31T23:59:59 reads 2025-01-01; 2099-12-31T23:59:59
    reads 00-01-01 with its century bit turned; in its 12-hour form
    11:59:59 PM reads 12:00:00 AM of the next date and 11:59:59 AM 12:00:00
    PM of the same.
152. (D213) A DS3231 with a coin cell of 225 mAh on its VBAT, whose board's
    supply a key cuts for 60 s: the chip powers down and up again, and its
    firmware reads the time with the 60 s counted; the coin cell gives
    0.8 µA while the key is open and nothing else, and its `hours` is its
    capacity over that; with its VBAT on the ground the firmware finds a new
    part after the power-down, 2000-01-01 00:00:00 with OSF set; and with
    EOSC set before it, the count stops on the battery and OSF is set.
153. (D213) The DS3231's alarm 1 set to the seconds 30, with INTCN and A1IE
    set, pulls INT/SQW low at the step to :30, which the chip's interrupt
    takes; the firmware's write of 0 to A1F lets it go, and a write of 1
    keeps it 0; its alarm 2 with its three masks set sets A2F at each :00.
154. (D213) A PCF8563 by its part file, given its crystal by its board: VL
    is set at a new part; the firmware sets STOP, writes the time, and
    clears STOP, and the first step comes 0.507813 s after; its weekday
    goes from 6 to 0 and its century bit turns at 99; its CLKOUT at 1 Hz
    rises at each step; and its alarm of a minute with AE_M 0 sets AF at the
    step that begins the match and not again in that minute once cleared,
    pulling INT low while AIE is 1.
155. (D213) A part that keeps time is read from a part file with the place
    of each of its figures, and each wrong thing of it is an error at its
    place: a unit that names no field or register, `weekdays` that are not
    two counts in order, `twelve` that is no field of one bit, a `first` not
    above 0, a `restarts` that names no register, an expression that names
    no field of the part (and `battery` of a part without one), a `ppm` of a
    span that is not in order, a `battery` whose pin the part lacks, an
    output on a pin the part lacks or with neither `wave` nor `low`, a
    `steps` or a `sets` that is neither of its words, an alarm whose flag is
    no field or that compares a unit the count does not have, and `time` in a
    part file; a `time` that is no date or outside 2000 to 2099, in the
    model or in the request, and a request's `time` of a part that keeps no
    time, each refused in words.
156. (D213) The clock trial's MCP9808 as a part file of its data sheet's
    registers of two bytes runs with the trial's firmware, its check of the
    chip's identity put back: it reads 0x0054 and 0x0400 and then the
    temperature as before.
157. (D213) A field that `notRun` names is said once in the part's `notRun`
    at the first write that makes it other than 0, with its time; and the
    same request with a part that keeps time gives the same report twice,
    byte for byte.
158. (D232) Two red lights in a row behind 330 ohms on 5 V carry 4 mA, the
     node between them at 1.84 V, from any guess of their pieces; three on
     12 V carry 18.3 mA, with the resistor before them or between them. Two
     on 3.3 V, two face to face, and two back to back carry nothing, and
     lights on nodes that no way leads through from a source stay dark.
159. (D232) Two red lights in a row from a pin through a resistor to the
     ground are lit by their levels and by their current, one current
     through both, with no finding; two blue lights so, which ask more than
     5 V together at 1 mA, are each `dim`.
160. (D234) Two batteries of 5 V and 9 V, each with its load of 1 kilohm,
     carry 5 mA and 9 mA, each island over its own 0 V and no voltage
     between them; a resistor from one's 5 V to the other's 0 V carries
     nothing and puts that 0 V at 5 V; a second from the 9 V to the first's
     0 V closes a loop of 14 V through 200 ohms, 70 mA in both. A red light
     that alone joins them is dark; with the way back it carries 110.9 mA.
161. (D234) A chip on 5 V drives the IN1 of a motor driver on 12 V high at
     0.25 s: with the two supplies' 0 V on one net the driver drives OUT1
     from then, with no finding; on two nets it never does, and its IN1 is
     `floating`, held by the chip's pin over a ground that nothing joins to
     its GND. With a pull-down of 10 kilohms to its own ground, apart, it
     reads its own low with no finding. With its VM from one supply and its
     GND on the other's 0 V, it is `no power` when told to drive. A supply
     with no pin at 0 V is refused.
162. (D235) An L293D, by halves, its switches 1.4 V from `VM` and 1.2 V to
     `GND` at 0.6 A, on 9 V into 10 ohms carries 0.638 A, the law's, where a
     DRV8833's switches let 0.869 A through. Its inputs both low drive both
     outputs low, and a motor driven at full speed and then so braked turns
     about half as far as it coasts by the DRV8833's table. With its `VCC`
     named and unpowered it is `no power` at its `VCC`. The reader refuses a
     `source` without its `sink`, either beside `ohms`, and a second drop
     that grows less than a junction's.
163. (D240) A 1N4001 given `surge` 30 A with `surgeSeconds` 0.0083, from
     12 V behind 0.235 ohms into 12 ohms and an empty capacitor of 68 µF,
     carries 31 A at 0 s falling by 23.8 µs, which makes its junction at
     most 3.86 % as hot as the half sine of its surge does (3.82 % by hand):
     no finding, its peak above 30 A said beside it with its largest
     pulse. Into 0.1 F the same peak, falling by 35 ms, passes the half
     sine's hottest at 3.116 ms with 2.75 A²s, within a microsecond of the
     3.1156 ms worked by hand, and is `over rating`, whether the run's
     moments are at 0 and 10 ms or every millisecond. That charge switched
     in at 6 ms, after the 68 µF one at 0 s, with moments at 0, 6, and
     100 ms, passes at 9.116 ms by a pulse of its own; a flat 25 A from
     6 ms to 14 ms after it, moments every millisecond, at 11.871 ms. A
     flat 25 A passes 5.871 ms after it begins; 21 A never begins a pulse;
     a flat 50 A for 1 ms passes at 0.367 ms, and 45 A, the data sheet's for
     1 ms, at 0.559 ms; a half sine of 29.9 A over 8.3 ms is within, and of
     30.1 A over. Given `surge` without its width, the 31 A peak is
     `over rating` by its peak, as before D240.
164. (D241) A regulator of 5 V from 12 V into 15 ohms, in a sot223 of
     90 °C/W, turns (12 − 5) × 333 mA + 12 V × 5 mA = 2.39 W into heat,
     which would put its junction at 240 °C; by the FZT851's terms of its
     42 °C/W and the board's 48 more at the slowest, run for 100 s it is
     `over rating` when its junction passes 125 °C at 63.205824 s, not at
     0 s, and its hottest, 139 °C at 100 s, is in the report; run for 1 s
     it is at 65.4 °C, nothing is found, and the report says beside it
     that its mean heat held for good would put it at 240 °C; into 47 ohms
     it is at 45.6 °C after 10 s and nothing is found or said. 2.29 W for
     30 ms in a sot223 of 100 °C/W leaves it at 36.6 °C, and 0.23 W after,
     at 36.6 °C 100 s on; 10 W for 50 ms at 86.1 °C; a TO-220 of 6.67 °C/W
     has 3.23 °C/W at 1 s, its terms 0.72, 0.3, 1.2, 1.5, and 2.947 °C/W.
     The sot223's terms are within 0.02 of 42 °C/W of the FZT851's curve
     at each decade from 1 ms to 1000 s. A sot23_5 regulator that turns
     1.71 W into heat is `over rating` when its junction passes 125 °C at
     0.090012 s (0.0897 s after it gives its 1 A, by hand), and one that
     turns 0.38 W into heat for 0.1 s is at 48.8 °C and no finding, and
     with 60 °C around it at 83.8 °C and no finding, its mean heat said
     beside it. A regulator that charges 4.7 mF through 0.5 Ω is
     `over rating` and at 133 °C at its hottest both in a run whose only
     moment is its start and in one with a moment each millisecond, as a
     fine stepping of its law puts it, 132.80 °C at 1.75 ms (D256; 135 °C
     followed in pieces each held at its mean).
165. (D242) A 0603 of 0.1 W that turns 0.532 W into heat for good is
     `over rating` when its film passes what its rating keeps it at,
     0.039888 s (0.0399 by hand), run for 0.02 s is no finding with its
     mean heat said beside it, and a 2512 of 1 W that turns 3.3 W into
     heat at 0.127863 s, not at 0 s; a 0603 that turns 2 W into heat for
     1 ms, within the curve's 2.6 W, is at 135 °C and no finding, and with
     0.05 W after at 108.7 °C 10 s on; 3 W passes at 0.79 ms. Each size's
     terms are within 1.5 % of the rating over the curve's power at each
     decade from 1 µs to 100 s.
166. (D243) A battery whose curve falls from 3 V to 2 V over 0.01 mAh,
     across 100 ohms, is at 3 e^(-t / 3.6 s) open-circuit: after 1 s its
     report says 2.27 V, 0.0262 A on average, about 0.00272 mAh held, and
     0.000382 hours; holding 0.005 mAh at the start, 1.89 V and 0.000229
     hours. Its curve on its pieces, and beyond its last point to 0 V; a
     supply without a curve holds its 3 V.
167. (D243, D245) The reader refuses a curve that does not begin at 0 or
     that rises, a `charge` without a `capacity` or above it, a fuse that
     is no byte, a field of `fuses` other than `low`, `high`, and
     `extended`, a BODLEVEL the data sheet reserves, and a CKSEL or an SUT
     it reserves. An Uno's fuses set its brown-out detector at 2.7 V, from
     2.675 V to 2.725 V, and its start-up at 66.025 ms at 16 MHz; 0xDE
     starts it in 65.017 ms; a chip as it comes, 0x62 at 1 MHz, and its
     internal 8 MHz undivided, 0xE2, in 65.0025 ms; a crystal of
     32.768 kHz, 0xE5, in 1.0654 s; an ATtiny85's 0xFF in 65.025 ms and its
     0x62 in 64.0025 ms; an ATtiny85's level is in its high fuse.
168. (D245) An ATmega328P at 1 MHz with an Uno's fuses on 3 V with 1 ohm
     inside starts 81.398 ms after its power comes; 2 ohms across the
     battery from 0.4 s to 0.6 s leave 2.0 V, and it is reset by its
     brown-out detector at 0.4 s, `chip.resets` says so, and it starts
     again from a brown-out reset 81.398 ms after 0.6 s. Without fuses it
     runs on at 2.0 V, where its light is `dim`. At 2.7 V, between its
     levels, a running chip runs on; reset by a fall to 1.862 V, it stays
     held at 2.7 V, and starts 81.398 ms after 3 V comes back. With the
     engine's microcontroller at 16 MHz, its firmware finds BORF in MCUSR
     after the reset, and its working memory kept. Set at 4.3 V on 3 V it
     never starts, and `chip.brownOut` is the whole run.
169. (D244) A supply of 5 V and 1 ohm that holds 0.1 A gives 0.1 A into
     16.74 ohms, and its report says `limited` from then; without its limit
     it gives 0.282 A. A motor of 2.5 ohms switched onto a USB port of 5 V
     that holds 1 A draws from 0 and reaches 1 A 0.353 ms after the switch
     closes, when the ATmega328P beside it is reset by its brown-out
     detector; it starts again 81.398 ms after the motor's turning lets the
     port above 2.725 V, within the motor's step of 1 ms. 100 uF with
     1 kilohm across it charges through 5 V that holds 0.1 A as
     100 V x (1 - e^(-t / 0.1 s)) until the supply is at 5 V, 5.118 ms on.
     A supply that gives `henries` with `limitAmps` is refused.
170. (D245) A motor of 3 V and 1.5 ohms switched onto 3 V with 0.5 ohm
     inside resets the chip on the same battery 0.213 ms after it closes,
     and the chip starts again 151.3 ms and 81.4 ms later, as its turning
     lets the battery rise above 2.725 V, within the motor's step of 1 ms.
     On its internal 8 MHz, 0xE2, it starts again 65.0025 ms after the
     battery rises, and is no `low supply` at the 2.28 V the held motor
     would leave, below its brown-out level.
171. (D246) An ATmega328P on 5 V measures a divider of 820 kΩ over 270 kΩ,
     1.2385 V, 12 µs after its multiplexer chose it: it reads 238 after a
     channel at 0 V and 299 after one at 5 V, as its sample-and-hold of 14
     pF charges through the divider's 203 kΩ and its own 100 kΩ (1.1653 V
     and 1.4610 V by hand), and 253, its net's, after 1 ms on it. The note
     beside the pin says the most it read away from its net, and why.
172. (D246) A divider of 10 kΩ over 3.3 kΩ reads 254, its net's, 12 µs
     after a channel at 0 V and after one at 5 V, and has no note.
173. (D246) With 100 nF at the pin of the divider of 820 kΩ over 270 kΩ, it
     reads 253, its net's, 12 µs after a channel at 5 V.
174. (D247) A supply of 5 V and 1 ohm feeds a chip at 1 MHz and a load of
     50 ohms that a pin switches on at 0.2 s through a MOSFET of 0.048 ohm:
     the report's `nets` gives the rail at 5 V from 0 s and 4.9 V at least
     from 0.2 s (5 × 49.72 / 50.72 by hand, the load beside the chip's own
     7692 ohms), the drain at 4.7 mV at least, the gate from 0 to 4.9 V, and
     the ground at 0 V alone.
175. (D246) A sketch the Arduino command line built reads A0, on 5 V, and
     then A1 every 10 ms, at 16 MHz: A1 on 820 kΩ over 270 kΩ reads 263
     and 262, where its net is 253, as 18.5 µs on it from 5 V give by hand
     (263.5, and below 263 past 18.72 µs; 296.6 to 260.3 for the 12.25 to
     20.19 µs the ADC's clock may leave), and its note says so; on 10 kΩ
     over 3.3 kΩ it reads 254, and with 100 nF at the 820 kΩ divider's pin
     253, its nets'. An ATmega2560 whose firmware reads A3, on 5 V, and
     then chooses A10, on 820 kΩ over 270 kΩ, by ADCSRB's MUX5 and ADMUX
     three cycles after, so that A11, on the ground, is chosen between,
     reads 260: 4.3733 V left by A11's 187.5 ns through 100 kΩ, then 19.3
     µs on A10 (260.4 by hand), where A11 over the whole time between the
     conversions would give 250, and A3 alone 261.
176. (D248) A held motor of the defaults, 6 ohms and 3 mH, on a bridge's two
     switches of 0.18 ohm from 6 V, driven and braked at 490.196 Hz and at
     976.5625 Hz, an ATmega328P's `analogWrite` at 16 MHz, at a quarter, a
     half, and three quarters, the run's moments at the wave's edges and at
     each millisecond: the meter reads over a hundred whole periods its duty
     times 6 V over 6.36 ohms within a nanoampere, 0.235849, 0.471698, and
     0.707547 A, and its supply what the supply gave; turning against 2 V at
     976.5625 Hz and three quarters, (4.5 − 2) / 6.36 A; and turning against
     2 V at 490.196 Hz and a quarter, where it gives back while braked, the
     size of (1.5 − 2) / 6.36 A, 0.0786 A.
177. (D248) Asked every 0.7 ms, the meter reads what it reads asked at the
     ends of the span, within a picocoulomb; and so does the motor that
     gives back, asked every 0.1 ms.
178. (D248) The motor coasting on the bridge's diodes into its `VM` between
     the pulses, at 490.196 Hz and a quarter and three quarters: the meter
     reads the charge its winding carried, and its supply what it gave less
     what came back, within a nanoampere.
179. (D255) The engine's chip that goes over loops tells each event at the
     cycle at which avr8js alone, running every instruction, tells it: the
     firmware and the conveyor of criterion 77, and, on an ATmega328P and on
     an ATmega2560, a firmware that the Arduino command line built, which
     waits on `millis()`, on three bytes of its serial port that it answers,
     on a button, on a flag that an outside interrupt sets, on five ticks of
     a timer's interrupt, in `delay()`, and in a loop of two turns; and of
     that firmware it goes over more than half of the cycles. A chip that
     goes over a loop past the moment the run changes an input or sends a
     byte tells another cycle; one whose count in place falls before the
     end of its instruction, or that would go over an event that is no
     count in place, stops with an error that says so.
180. (D255) The same request gives the same report, byte for byte, with the
     chip going over loops and with it running every instruction: the
     644 runs of `basehalf --board` and `basehalf --world` that the
     tests of boards and worlds make, the trial's conveyor in its world for
     7 s and on its board alone for 2 s, and a trial's printer printing in
     its world for 20 s; and the chip goes over more than half of the
     conveyor's cycles in its world.
181. (D257) A chip that runs its program decoded once is, after every step,
     the chip that decodes each instruction as it runs: an ATmega328P's and
     an ATmega2560's program counter, cycles, and whole data space after each
     instruction of the firmware of criteria 77 and 179 and of the trial's
     conveyor, millions of instructions of each chip, and after each step of
     4,096 cycles where they go over loops; an RP2040's registers, xPSR,
     PRIMASK, stack pointers, modes, and cycles after each of three million
     instructions of the firmware of its tests from its reset, and its
     working memory after each microsecond; and a core whose flash is
     programmed and erased while it runs from it, among the bytes changed
     the second half of a BL on the next page of what was decoded, after
     each instruction. Each tells the same events. So is a processor after
     each of the 65,536 words of an AVR's instruction set, on a program
     counter of 16 bits and on one of 22, and after each of the 65,536
     halfwords of the Thumb instruction set, each run twice from random
     registers, flags, and pointers, with hooks on the AVR's I/O that take
     cycles and keep writes, a clock event and an interrupt due now and then,
     and the RP2040 in thread and handler mode. A flag of one instruction
     planted wrong, on either chip, a byte of SWAP or a flag of FMULSU, which
     no firmware of the tests runs, REVSH or SXTH, and a change of the flash
     that drops what was decoded from its bytes but not the BL that ends in
     them, each fail it.
182. (D257) The same request gives the same report, byte for byte, before
     and after the chips' programs were decoded once: the 644 runs of
     `basehalf --board` and `basehalf --world` that the tests of boards and
     worlds make.

## Verification

- Unit tests of the circuit with a microcontroller played by a script:
  levels, weak and strong, the button, the LED, each finding.
- Lights in a row (D232): criterion 158 in `basehalfBoardDc.test.ts`, 159 in
  `basehalfBoardCurrents.test.ts`.
- A level over its own ground (D234): criterion 160 in
  `basehalfBoardDc.test.ts`, 161 in `basehalfBoardGrounds.test.ts`.
- A bridge as its data sheet has it (D235): criterion 162 in
  `basehalfBoardBipolarBridge.test.ts`.
- An ADC's sample-and-hold (D246): criteria 171 to 173 in
  `basehalfBoardSampleHold.test.ts`, 177 in
  `basehalfBoardSampleHoldRunning.test.ts`.
- The voltage of each net (D247): criterion 174 in
  `basehalfBoardNetVolts.test.ts`.
- What a meter reads (D248): criteria 176 to 178 in
  `basehalfBoardMeter.test.ts`.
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
- Unit tests of the solve with circuits written by hand and answers worked
  out by hand: criterion 31. Unit tests of the reading of ohms, colours,
  sizes, packages, and the model's fields, with each error.
- Unit tests of the currents of a run with a microcontroller played by a
  script that goes through states: each state worked out once, the most
  with its time, the time-weighted average, a battery's hours, each
  finding with its fix, the notes, a measured pin on a divider, a
  resistor without a value, and a board without a supply.
- A test of the command with the engine's microcontroller and the firmware
  of the running tests: criteria 32 to 37. A unit test of the window's
  side: criterion 38. Criterion 37 is also the tests of criteria 1 to 30,
  which pass with no expectation changed but where a report rightly has
  its currents.
- Unit tests of a light's curve against points worked out by hand, of
  the solve with the curves of each family, and of a solve of many lights
  from every guess: criterion 40. Unit tests of the reading of `ohms`,
  `enable`, `enableVolts`, and `cc`, with each error, and of the least
  supply of each chip at its clocks.
- Unit tests of the currents with a microcontroller played by a script:
  a light lit by its current and `dim`, with each fix; `low supply`; a
  regulator held off by its enable, and one whose enable is left open;
  and a USB-C supply with its CC resistors, with one, and with none.
- A test of the command with the engine's microcontroller and the firmware
  of criterion 27 on the trial's board of two AA cells, in the dark, in
  daylight, with a red light, at 2.4 V by `set`, and with 470 Ω; `set`
  with its refusals and a shared size; and the boards of criteria 43 to
  45: criteria 41 to 46. A unit test of the window's side: criterion 47.
  Criterion 46 is also the tests of criteria 1 to 39, whose expectations
  change only where the curves change a light's current, and where the
  note beside a dark light became `dim`.
- Unit tests of the figures (D173): a pin's resistance at each supply, a
  chip's own current at its clocks, the input levels at each supply, the
  heat of a package in air of 25 and 60 °C and to an inside of 150 °C, the
  ranges of a sink's Rd, the colours' and families' voltages against K1
  and K2, and the reading of `junction` and `ccDetects` with each error.
  Unit tests of the solve: a regulator in regulation, in dropout as a
  resistance, and giving nothing; one lithium cell at 3.5 V and 20 mA; a
  regulator whose output something holds above its input; a battery that
  sags; and a solve of regulators at random, from every guess. Unit tests
  of the currents with a microcontroller played by a script: the dropout
  note, the supply above 5.5 V, the dim lights by K2's curve, the board on
  one lithium cell, and a sink's Rd in a row, side by side, and with
  `ccDetects`. A test of the command with the engine's microcontroller: the
  heat in air of 60 °C, with a part's own `junction`, and the refusals of
  `ambient`; and a firmware that measures the ATtiny85's temperature
  against its 1.1 V and lights a light from a reading of 300, and not from
  304 (criteria 48 to 53). The tests of criteria 1 to 47 change their
  expectations only where these figures change a number, each worked out
  by hand beside it.
- Unit tests of the reading of `amps` on the small parts, with its error,
  and of the currents with a part that draws 0.1 mA; of a run whose chip
  is given lists of pads; of a receiver played by a script whose pin
  floats, in no net, held, and leading off the board; of the span of a
  frequency and its duty, with `from` and `to`, of a burst and of a wave;
  and of the times of the findings before a run. A test of the command
  with the engine's microcontroller and the firmware of criterion 23, with
  its `PD0` in no net and with the note beside its serial pin's net:
  criteria 54 to 59. The tests of criteria 1 to 53 change their
  expectations only where a duty is now over the span of the rises, where
  `from` and `to` and a net's note are added, and where a finding before
  the run has its `at`.
- The ATmega2560 (D183): unit tests of the runner with a chip played by a
  script that has several serial ports, text sent to each by its pin and
  taken apart, and of the currents with a chip whose groups of pins are
  above their sums; unit tests of its figures (its own current at its
  clocks, its least supply, its pull-up) and of the reading of its model.
  A test of the command with the engine's microcontroller and two
  firmwares kept as the lines of their HEX files: one the Arduino command
  line built from a sketch, kept beside it with the versions of the
  command line, its AVR core, and its compiler, so that the test needs no
  compiler; and one written by hand, instruction by instruction, where
  the place of each instruction is what is tested, with the assembler's
  lines beside it; and the firmware of criteria 23 and 26 on the
  ATmega2560. Criteria 60 to 65.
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
- Measured on 2026-11-29 on the same machine, the currents (D168): the
  runner alone in Node, each run with its currents and without, the
  median of five. The board of criterion 1 ran its 2 s in 1.06 s of the
  machine's either way, 0.1% more with the currents, which is within the
  spread of the runs; the ATtiny85 board of criterion 33, 2 s in 0.26 s,
  no more. The counter of criterion 14 with its resistors given their
  ohms, advanced a thousandth of a second at a time: at 1 kHz, 20 s in
  0.020 s, 6% more; at 1 MHz, where an output changes 250,000 times a
  second, 2 s in 1.80 s, 1.8% more, so it keeps real time as before. A
  state is worked out once: the chip of the board of criterion 1 changes
  its pins 3,982 times in its two seconds through 11 sets of what they
  do, and that of the ATtiny85 2,012 times through 7.
  The smoke suite `boards` ran its board of the bus with its currents in
  the window, and found nothing on it.
- Measured on 2026-11-29 on the same machine, the curves (D170): the
  runner alone in Node, each run with its currents and without, the median
  of five, while another worktree's agent also used the machine. The board
  of criterion 1 ran its 2 s in 1.27 s of the machine's with its currents
  and 1.28 s without; the ATtiny85 board of criterion 33, 2 s in 0.35 s
  either way, 1% more; the trial's board of two cells in the dark, 1 s in
  0.10 s either way. A solve of 3,000 circuits drawn at random, each of up
  to eight lights of every family on resistors from three sources, came to
  rest in every one, in at most half the rounds of its bound, and from four
  guesses at random each came to the same answer.
- Run by hand on 2026-11-29 through the command, the trial's two boards
  with its firmware, with the figures of D170: the board of two cells in
  daylight has its light dark, 3.08 mA, and 812 hours; in the dark the
  light lit from 0.000201 s at 2.46 mA, 5.47 mA, and 457 hours; no finding
  either way. With the cells at 2.4 V by `set`, `low supply` and `dim` at
  0.0308 mA; at 2.7 V, `dim` at 0.563 mA alone. The board fed by USB-C in
  the dark has its light at 5.16 mA, where the knee gave 3.46; with its CC
  pins named and its resistors taken away, `no pull-down` at both pins and
  `no power`; with its enable named and tied to the ground, `no power` and
  the regulator's note; with 10 Ω in place of 39 Ω, 7.18 mA and the note
  beside the pin above its recommended current.
- Run by hand on 2026-11-29 through the command, the same boards with the
  figures of D173: in daylight as before, 3.08 mA and 812 hours; in the
  dark the light lit from 0.000201 s at 3.56 mA, 6.57 mA, and 381 hours;
  no finding either way. At 2.4 V, `low supply` and `dim` at 0.133 mA; at
  2.7 V the light is lit at 1.33 mA, and nothing is found. With 330 Ω in
  place of 39 Ω it is lit at 1.14 mA, and with 470 Ω it is `dim` at
  0.877 mA. The board fed by USB-C in the dark has its light at 6.22 mA,
  above its pin's recommended 5.75 mA at 3.3 V, which the note beside the
  pin now says; without its CC resistors, and with its enable tied to
  the ground, as before; with 10 Ω in place of 39 Ω, 8.47 mA. In air of
  85 °C its regulator's 16.5 mW stays within the 0.217 W of its SOT25, and
  nothing is found.
- Measured on 2026-11-29, the solve with the regulators of D173: 3,000
  circuits drawn at random, each a battery with an inside resistance, one
  to three regulators of 1.2 to 4.2 V with a dropout of 0 to 3 Ω, the
  later fed by the earlier, a load on each output, a fifth of them with an
  enable on the battery or on a divider of it, and up to five lights of
  every family, each solved from no guess and from four guesses at random.
  2,997 came to rest, in at most 0.375 of the rounds of their bound, and
  each to one answer from every guess. The three that did not are each a
  regulator whose enable is on its own input near its level: on, its
  current pulls the battery's voltage below the level, and off, the
  battery is above it, so it has no state at rest, and the run says
  `unsettled`: the cause is the enable, not the dropout. Without enables, 3,000 of
  3,000 came to rest, in at most 0.438 of their bound, each to one answer.
- Measured on 2026-11-30 on the same machine while other worktrees' agents
  kept it busy (a load of 13 to 26), the ATmega2560 at 16 MHz (D183): the
  runner alone in Node, the median of five, with its currents and without.
  The board of criterion 60 with its firmware, whose timer 4 counts every
  eighth cycle, ran 10 s of its time in 5.5 s of the machine's, 1.8 times
  real time, and 5.45 s without its currents; a sketch that blinks a light
  every half second, 1,536 bytes, 10 s in 2.7 s, 3.7 times real time,
  either way. Most of the time is avr8js's timers, each of which counts by
  a step of the processor at every tick of its prescaler, and the Arduino
  core starts all six: a profile of the first board gave about a fifth
  of the time to their counting, a quarter to the instructions, and a
  fifth to the circuit worked out at each change of a pin. The firmware written by
  hand of criterion 61, run through the command, said its text once and
  blinked; a model of the same chip on avr8js without the adapter's
  return, run for 2 s, sent its text 213 times over, starting at 0 at each
  return to 0x10000. Its timer 4's third output in fast PWM rose 1,000
  times a second, high 0.749 of the time, where avr8js alone left it low.
- Power over time (D187): unit tests of the runner with a chip played by a
  script behind a key and behind a regulator's enable: no power at the
  start and a start at the key, a stop and a start from the reset, the spans
  of `powered`, a supply below 1.8 V by the currents, a chip that starts and
  stops at one moment, `no power` at the end of a run without power and
  before a run that nothing could power, and no finding of the state at a
  power-down; logic, a clock, and a part on the bus behind a key; a button
  closed at rest; a diode in the levels and in the solve, by hand, and over
  its ratings; a regulator, a bridge, and a stepper above their
  `inputVolts`; the reader's new fields and the rule of a net's name; the
  level of a gate on a divider, of a MOSFET's drain, and of the middle of a
  divider; `kept` of `watched`; and a motor's winding through a wave of
  20 kHz, by hand (criteria 67 to 74). The worker of the board view runs a
  board behind a key, and its chip starts at the key's press. A test of the
  command with firmware the Arduino command line built from a sketch, kept
  as the lines of its HEX file beside its source and the versions of the
  command line, its core, and its compiler: criterion 66.
- D190: unit tests of lines sent a line at a time with a microcontroller
  played by a script that answers each line (each field, an answer that
  ends before a line is sent, a wait that runs out, a runner advanced in
  pieces), and a test of the command of a board and of a world with a
  firmware that the Arduino command line built from a sketch for an
  ATmega2560 with the core's serial port, kept as the lines of its HEX file
  beside its source and the versions, sent the trial's job: criterion 75.
- How a run keeps up (D192): the reports of the commands compared byte for
  byte before and after. A copy of the build's two commands that writes
  each run's request, exit code, and output to a file, run under the tests
  of boards and worlds on this round's base and on its code: 361 runs, the
  same to the byte. The seven requests of the trial's conveyor, and the
  report of the trial's printer after 330 s, the same.
  `npm run basehalf:test-board-steps`
  (`extensions/basehalf/test.boardSteps.mts`, which the smoke runs first)
  bundles the engine's chip twice, as it is built and with avr8js's own
  steps in the place of its counts in place, runs in both the firmware of
  criterion 77, kept as the lines of its two HEX files beside its source in
  `board-engine-src/test/boardStepsFirmware.ts` (built by arduino-cli 1.5.1
  with the core arduino:avr 1.8.8), and the trial's conveyor, and holds
  each event of the one and its cycle to the other's: 2,606, 4,092, and
  18,503 events, the same. A count in place planted to pass its top, its
  bottom, or a third compare, and a list that puts an event after those of
  its cycle, each fail it. Unit tests of the solve by plans
  (criterion 78), and of the expressions of a world
  ([running a world](world-running.md#verification), criterion 42).
- Measured on 2026-11-30 on the same machine (D192): the table of
  [how a run keeps up](#how-a-run-keeps-up), its profiles, and the window.
- A loop that changes nothing (D255): `npm run basehalf:test-board-steps`
  runs, besides the firmware of criterion 77 and the conveyor, a firmware
  that waits in each way of criterion 179, kept as the lines of its two HEX
  files beside its source in `board-engine-src/test/boardWaitsFirmware.ts`
  (built by arduino-cli 1.5.1 with the core arduino:avr 1.8.8), with its
  button, its outside interrupt, and three bytes sent to it, against
  avr8js's own steps, which run every instruction; reads of the same pins
  one after another are told once in both. 2,606, 4,092, 17,770, 300, and
  300 events, the same; of the firmware that waits, 83.6% of the
  ATmega328P's cycles and 74.8% of the ATmega2560's gone over. A loop gone
  over past the moments of the run tells another cycle; a count in place
  planted at the end of the instruction before its own, and a bound of
  quiet that leaves out the timers' compares, each stop the chip with
  their errors. `basehalfWorldLoopsGoneOver.test.ts` runs the trials of
  criterion 180 both ways through the commands and holds their outputs to
  each other. A copy of the build's two commands that writes each run's
  request, exit code, and output to a file, with the temporary folder's
  name taken out, run under the tests of boards and worlds once as built
  and once with every instruction run: 644 runs, 330 of worlds and 314 of
  boards, 206 of them with a chip, the same to the byte.
- A program decoded once (D257): `npm run basehalf:test-board-steps` runs
  `extensions/basehalf/test.boardLockstep.mts` after the test of a chip's
  steps, whose reference runs avr8js's instructions as they are decoded
  (`board-engine-src/test/boardStepsInterpreted.ts`). It bundles the
  engine's chips twice, as built and with the instructions decoded as they
  run (`board-engine-src/test/cortexM0Interpreted.ts` in the place of the
  RP2040's decoded code), and steps the two side by side for criterion 181:
  the firmware of criteria 77 and 179 and the conveyor on the ATmega328P and
  the ATmega2560, each instruction or 4,096 cycles at a time, 4,514,353 and
  2,832,416 instructions; the RP2040's firmware of its tests, 3,000,038
  instructions from its reset, 12 cycles of its crystal at a time; and a
  program of 4 KB run from the flash that programs and erases the flash it
  runs from, with a BL across the boundary of two pages whose second half
  it changes; then every word of an AVR's instruction set, 262,150 in all,
  and every halfword of the Thumb instruction set, 131,074, each from a
  random state (`openWords` and `openHalfwords` in
  `board-engine-src/test/boardLockstep.entry.ts`), the AVR's on program
  counters of 16 and 22 bits. A carry of CPI and one of LSLS planted wrong,
  a byte of SWAP, a flag of FMULSU, REVSH and SXTH each planted wrong, and a
  change of the flash that drops its own halfwords but not the one before
  them, each fail it. Criterion 182 by the copy of the build's two commands of D255,
  run under the tests of boards and worlds on this round's base and on its
  code: 644 runs, the same to the byte.
- The copper and its current, and a MOSFET's heat (D191): unit tests of the
  width a current needs against the equation worked by hand (criterion
  80); of the measure on copper written by hand (criterion 82); of the
  currents with a chip played by a script that switches a heater through a
  MOSFET, its pins' currents, the hold of a net without a pour, its
  finding's time, and the MOSFET's conduction, switching, junction, and
  report (criteria 81 and 83, by hand); of the reader's new fields with
  their errors. A test of the command with the engine's libraries on the
  printer's board of D191, copied into the tests' files as its agent left
  it, run with a firmware of the tests that switches both heaters on, which
  the Arduino command line built from a sketch, kept as the lines of its
  HEX file beside its source and the versions of the command line, its
  core, and its compiler: criteria 81 and 83 on the board as it is. The
  tests of criteria 1 to 79 hold as they were, with the nets of the tests'
  boards that carry a motor's or a heater's current given a width that
  carries it (criterion 84).
- D196: unit tests of part files, the dropout of a regulator near one
  voltage at every current, and the report's `figures` of a part that gives
  nothing (`basehalfBoardPartFile.test.ts`, criteria 92 to 94); the sensors
  by their part files (`basehalfBoardSensor.test.ts`, criterion 95); the
  ratings of a regulator, a bridge, a step driver, a diode, a light, and a
  MOSFET's heat held to their own figures, rewritten from their tests of
  D168, D187, and D191, each with a part that gives none.
- D204: unit tests of a capacitor's charge, its crossings, two that share a
  way, its power, a wave through RC, `RESET`, and a bouncing button
  (`basehalfBoardCapacitor.test.ts`, criteria 96 to 100).
- D206: unit tests of the one system against closed forms: a series RLC, a
  bulk capacitor through a held motor's start against D204's way and a
  turning motor's start run by a played chip, an LC of a pin's wave against
  a fine step of Runge and Kutta, and the power of a winding
  (`basehalfBoardRinging.test.ts`, criteria 101 to 103); a winding's
  freewheel through a diode's pieces, against the exact answer, the law,
  and the old drop, and a bridge that coasts on its diodes' curve
  (`basehalfBoardFreewheel.test.ts`, criterion 104); the peaks of a pin, a
  diode, and a MOSFET held to their pulses, a capacitor's ripple over each
  second, a width, the `figures` of a part without a pulse, and the
  inductor read and held (`basehalfBoardPulse.test.ts`, criteria 105 and
  106). The tests of criteria 1 to 100 hold, with the expectations a
  diode's curve in a freewheel changes rewritten, each said in D206.
- D207: unit tests of the reader of a part of registers with each of its
  errors, and of the two buses byte by byte with a chip played by a script
  (`basehalfBoardRegisterParts.test.ts`, criteria 107 and 108); of the
  SSD1306's commands, its addressing modes, its panel's rows, and its
  pump, with the bytes played (`basehalfBoardDisplay.test.ts`); and tests
  of the command with firmware the Arduino command line built from sketches
  kept beside their HEX files with the core's own Wire and SPI
  (`basehalfBoardSensorChipsRunning.test.ts`, criteria 109 to 112), with
  the two part files written from their data sheets
  (`basehalfBoardTestSensorChips.ts`). The tests of criteria 23 to 29 hold
  with the report of the SPI's `mode`.
- D208: tests of the command and the runner with the engine's RP2040 and
  a firmware the Arduino command line built with `--fqbn
  rp2040:rp2040:generic` from the sketch kept beside it, with the versions
  of the command line, the core (`rp2040:rp2040` 6.4.0), its compiler, and
  its SDK: criteria 113 to 119 and 121 to 124, criterion 124 with a
  firmware of its own (`basehalfBoardRp2040AdxlFirmware.ts`), and the
  reader of the `rp2040` and `flash` models and of UF2 files and binary
  images with each refusal (`basehalfBoardRp2040Running.test.ts`); the world of
  criterion 120 (`basehalfWorldRp2040Running.test.ts`). Measured once: how
  fast a busy RP2040 runs in Node and in the window's worker
  ([how a run keeps up](#how-a-run-keeps-up)).
- D210: tests of the command with firmware that `arduino-cli` 1.5.1 built
  with the AVR core 1.8.8 from a sketch kept beside it
  (`basehalfBoardGivenRunning.test.ts`, criteria 132 and 136); unit tests of the
  reader of a sensor of a given quantity, of the request's `sense` and
  `ambient` with each refusal, of the encoder's edges at their own times,
  of a body in air over time against its closed form, and of the
  schematic's mark of a given quantity (`basehalfBoardGiven.test.ts`,
  criteria 133 to 135 and the law's rows).
- D212: unit tests of what the run makes of a chip that resets itself, of
  a block not run, of a chip whose time stands still, of a run too slow for
  a played machine's clock, of each chip's description, and of the EEPROM's
  file (`basehalfBoardChipItself.test.ts`, criteria 126, 128, and 130); of
  USB's descriptors, a keyboard's, a consumer control's, and a mouse's
  report descriptors as TinyUSB's macros give them, their reports decoded,
  the host's polls, and the report's `usb`
  (`basehalfBoardUsb.test.ts`); tests of the command with the engine's
  chips and firmware the Arduino command line built, kept beside its
  sources (`basehalfBoardChipsFirmware.ts`): one AVR sketch for the
  ATmega328P and the ATmega2560 whose pins A0 to A2 choose what it does,
  the ATtiny85's C program built by the core's avr-gcc, and the RP2040's
  keyboard of four keys and a consumer control built with its core's own
  USB stack (`basehalfBoardChipsRunning.test.ts`, criteria 125 to 128;
  `basehalfBoardUsbRunning.test.ts`, criteria 127, 129, and 131); and the
  RP2040's clock that stops where its time stands still
  (`npm run basehalf:test-board-steps`). Measured, against the hand
  figures:
  - an ATmega328P's byte written in 3400 µs by `micros()`, its EEPROM
    erased, then 0x12 0x34 0x56 0x78 from its `.eep`, and the byte written
    before a power-down read after it; the same on the ATmega2560, and the
    ATtiny85's pins high 3.419 ms after its start, its byte's 3.4 ms after
    its 19 µs of start;
  - `WDTO_2S` resets at 2.295916 s and 4.591831 s: 262,144 cycles of
    114.2 kHz, 2.295482 s, after the WDR of `wdt_enable()`, which comes
    0.43 ms after each start; the ATmega2560 at 2.142143 s (2.141699 s by
    hand at 122.4 kHz) and the ATtiny85 at 2.183719 s and 4.367437 s
    (2.182714 s at 120.1 kHz, after its start of 1 ms); the interrupt
    mode's light at 27.88 Hz, 114,200 over 2048 over two, 27.881; the
    interrupt and reset mode's interrupt at 18.328 ms by `micros()` and
    its reset at 36.301 ms;
  - the RP2040's keyboard attached at 14.125 ms and configured at
    196.107 ms (160 ms of the host's waits, its requests a frame apart),
    and each report taken a multiple of 8 ms after the first; its boot
    ROM's device configured at 191.292 ms after a reset by its watchdog at
    19.101 ms; its watchdog of 100 ms resetting it every 115.1 ms, its
    start in the boot ROM and the firmware 15.1 ms of it.
  The trials' firmware, run again: the clock's watchdog probe, which ran 9 s
  with `ok: true` and no reset, resets at 5.388247 s and starts again; its
  trim, which read 0x0000 and printed `clock trim 0 -> 0`, reads 0xFFFF and
  takes its default, `clock trim -1 -> 200`; the keypad held at its start,
  whose run of 0.05 s had not ended in 30 s of the machine's, runs 1 s in
  0.4 s and enumerates as the boot ROM's drive; and its keys, whose reports
  its own firmware said the host took in the millisecond it sent them, are
  in `usb.hid` decoded, taken at the endpoint's polls of 8 ms.
- D213: unit tests of the reader of wide registers, of the pointer, of the
  fields' `only`, of an address that several pins set, of `first` and
  `shift`, and of a part that keeps time with each of its errors, and of the
  bus byte by byte with a chip played by a script
  (`basehalfBoardWideRegisters.test.ts`, criteria 146, 147, and 155); of
  the count with a chip played by a script, its carries, its 12-hour form,
  its restarts and its hold, its battery, its outputs, and its alarms
  (`basehalfBoardKeepsTime.test.ts`, criteria 151, 153, 154, and 157); and
  tests of the command with firmware the Arduino command line built from
  sketches kept beside their HEX files (`basehalfBoardRegisterChipsRunning.test.ts`,
  criteria 148 and 150 to 154), with the five part files written from their
  data sheets (`basehalfBoardTestTimeParts.ts`). Criterion 156 is a run of
  a copy of the clock trial, whose files are outside the repository, and
  D213 records it.

## Unresolved

- (D213) A sensor's comparisons with its limits: the three bits at the top
  of the MCP9808's temperature, which the run gives its sign where the chip
  gives its comparisons with `TCRIT`, `TUPPER`, and `TLOWER` (a firmware
  masks them, as its data sheet says), its `Alert` pin, the TMP102's `AL`
  and `ALERT`, and the LM75A's `OS`; and a conversion on demand, the
  TMP102's one-shot `OS` and the DS3231's `CONV`. Each is in its part file's
  `notRun`, said where firmware writes it.
- (D213) A crystal's frequency with the air (a tuning fork's parabola), its
  aging, and the DS3231's trim and its compensation by its temperature: the
  run takes the crystal at its `hertz` and says the spread. The DS3231's
  `RST` (low below its power-fail voltage and 250 ms after), its
  oscillator's start-up time, the 100 ms its OSF waits for, and a battery's
  leakage while the supply runs the part (the DS3231's 25 nA).
- (D213) An address that a pin joined to `SDA` or `SCL` sets (the TMP102's
  0x4A and 0x4B); the PCF8563's countdown timer and its pulsed interrupt; a
  count in binary, as some parts keep the seconds since 1970; `time` in a
  12-hour form, and `time` given by a world's request, where a world takes
  the `time` of its boards' models.

- (D210) A sensor's own lag of heat, its package's time constant in still
  air (the TMP36's, Figure 17 of its data sheet), which the run gives it only
  as the body it is on; a potentiometer's travel and an encoder's cycles
  a turn from their data sheets, by which a hand would turn their shafts by
  degrees; the air of each moment for the heat a regulator and a MOSFET
  take, which is the air at the run's start; and given quantities in the
  board view, which runs without a request.
- (D208) **The next chip of the RP2040's core**, an STM32G0 or a SAMD21, a
  Cortex-M0+ as well, from its maker's SVD file, which describes each
  peripheral's registers and fields, its addresses, and its interrupts:
  - the core is taken as it is, with the chip's bus, its number of
    interrupts, and its memory map's waits;
  - its description is written from the SVD and its data sheet, as the
    RP2040's is: its memory map, its blocks at their addresses, its
    interrupts, its pins and their functions, its clocks at reset;
  - its blocks are its own code, as the RP2040's are, each against its
    reference manual: the STM32G0's USART, I2C, SPI, timers, GPIO, RCC,
    ADC, and EXTI share nothing with the RP2040's, so a chip is as much
    work as its blocks; an SVD gives a block's registers and their reset
    values and not what it does;
  - the blocks the RP2040 shares with other chips by their IP (its UART is
    Arm's PL011, its SPI Arm's PL022, its I2C a DesignWare I2C) are the
    ones another chip with those IPs takes, and each block's reach into
    the RP2040 class (its clocks, its interrupt, its DMA request) goes to a
    small interface of its own first;
  - its programs are linked for its own flash, read by the core directly
    from it, with no second stage.
- (D208) The RP2040's second core, its sleep and dormant states, its BOOTSEL
  button read on `QSPI_CSn`, a pad's drive strength in its pin's
  resistance, the core regulator's voltage as the firmware selects it, the
  QSPI pins in the circuit, the flash's power while the chip runs, and its
  buses on other pins than the table's. Each is said beside the chip when
  firmware uses it (D212).
- (D212) The blocks the AVR chips' descriptions list as not run, the first
  of them sleep: a chip asleep stops its clocks by its mode and wakes by an
  interrupt its mode allows, the watchdog's among them, which is how a
  battery's board runs for months; each is a block of BaseHalf's own, as
  the EEPROM and the watchdog are now.
- (D212) A watchdog's oscillator and an EEPROM's time at the chip's own
  supply and the board's air, as the curves give them; the run takes
  25 °C and 5 V.
- (D212) USB: a mass storage interface mounted, and a UF2 file written to
  the boot ROM's drive, as a person updates the firmware; a HID output
  report, a keyboard's lights; a second configuration; a hub; and the
  times of a particular host, which differ from the least the
  specification allows.
- (D196) The laws not yet kept, before any new part model, in the order of
  [the laws it keeps](#the-laws-it-keeps): none of the table. Power in is
  power out and the losses is kept (D197), an RC time constant (D204), and
  an LC's ringing and a winding's freewheel along its diodes' curve (D206).
- (D211) A winding's freewheel is the winding's own, outside the state's
  solve: a capacitor on its way is not followed in it, the voltages its way
  closes at are those the circuit holds at rest, and a way through a
  resistor alone carries the winding as at rest, its spike being the
  resistor's drop. A part's clamp is a microcontroller pin's alone, by the
  typical diode's law. A MOSFET's repetitive avalanche is held to its single
  pulse's `avalanche` and to its junction by its heat, not to an EAR.
- (D211) A supply's lead is one inductance in a row with its `ohms`: a
  source's own output capacitance, as a charger's or a host port's 120 µF,
  is not drawn, so a power-up is a step of the supply's volts. Its typical
  1 µH is the least of AN88's range, and is taken only with the supply's
  `ohms`: a supply that gives none has no peak of its power-up, as before
  D211; one that gives its `henries` and no `ohms` rings without end. The
  USB-C sink's 10 µF is held at the connector, by what VBUS reaches through
  resistors and inductors; a receptacle of USB 2.0 without `cc` is not known
  for USB and is held to none.
- (D211) A light, a diode, and a regulator are followed onto their pieces at
  the ends a search finds; an analog sensor's output stage sinks no current,
  as the regulator of the solve it is gives none back. A regulator's own
  limit of its current is not followed (above, "Limits").
- (D206) A pulse is held by its peak at the run's moments: a peak between
  two of them, as an LC's that rings faster than a millisecond while
  nothing else changes, is not seen, but for a supply's, whose lead's turn
  is a moment of its own (D211); a pulse's energy is not held against
  the curve of a part's surge against its width, which some data sheets
  draw; the copper, a resistor's heat, a regulator, a light, and a bridge
  are held to what lasts alone, so a resistor that a filter's wave heats and
  the copper of a capacitor's pulse are not found.
- (D206) A motor's back EMF holds for each span, and its speed follows its
  winding's mean current at the run's moments: the electrical and the
  mechanical are one system only at a millisecond's grain.
- (D206) A capacitor's ripple is held by its mean over each second, the
  least of the times a capacitor warms in: a capacitor that warms over
  minutes takes a short burst that the run finds. An inductor's saturation,
  and a bridge's peak current, are not held.
- (D204) The threshold of `RESET`, 0.2 to 0.9 of the supply, the inputs'
  0.3 and 0.6 used as a Schmitt trigger's, and the reset pull-up's 30 to
  60 kΩ, which is not in the solve, are from the ATmega328P's data sheet as
  BaseHalf's authors know it, and were not read again in D204, nor the
  ATtiny85's and the ATmega2560's; a chip held in reset draws nothing; a
  node that only capacitors reach has no voltage.
- (D197) A part's own draw that its model has no element for is no power of
  the run: a bridge draws no current of its own from its `VM` in its model,
  only what its switches pass, so what a supply gives there is short of the
  real part's by its own current.
- (D196) Some typical figures are round figures read from no data sheet: a
  typical small DC gear motor's winding, speed, and currents; a
  micro servo's travel and rotor (its currents are a seller's list of a
  9 g micro servo's since D236); a small logic-level MOSFET's; a
  small part's 1 mA. Each is said as assumed where a run takes it, and is
  to be taken from a data sheet of a common part of its kind.
- (D196) A part file's figures are numbers: an expression of the board's
  parameters is the board's own model's. A part file holds no supply (a
  battery's cells, their mass, and their inside resistance), and its
  package is held against the footprint's name, not its pads' places.
- (D195) A switching regulator (a buck): its efficiency, its input range,
  and what it draws from its input for what it gives. Not begun.
- (D195) A timer's spike at its bottom comes within some cycles, since an
  edge of the run falls between two instructions of the chip.
- (D207) A sensor chip whose part has a program of its own (a
  time-of-flight distance sensor that is told to range, a barometer whose
  firmware works its pressure out from trimming registers), a FIFO, an
  interrupt line, a data-ready flag that a read clears, and a sensor's
  self-test: each is a register map's behaviour that the form of a part of
  registers does not say yet. Pressure is no quantity of the world's yet.
- (D207) A part on SPI that writes in pairs of an address and a byte, as a
  BMP280 does, and a part on I2C that wants a repeated start between its
  register byte and its read and refuses a stop there.
- (D207) A display other than the SSD1306 (its sibling the SH1106, whose
  memory is 132 columns, a colour display), and a display's scroll.
- (D207) What a board alone senses where nothing gives it a quantity, in
  the board view or a request without `sense`: as one that falls (0 g), as
  a chip does now and an analog accelerometer reads its `reads`, or as one
  that lies on the desk (1 g up), which the board view's run of a board with
  an accelerometer would show; it is one choice for analog sensors (D195)
  and sensor chips alike.
- What an agent builds firmware with on a machine that has no compiler for
  the chip. This specification gives it nothing; the agent skill names the
  compiler to look for, the Arduino command line with its names of a
  board for the ATmega328P and the ATmega2560, and for the RP2040 the
  generic board of its core, `rp2040:rp2040:generic`, and has the agent tell
  the user when there is none. An ATtiny85 needs a core of the command line
  that the agent installs itself.
- The ATmega2560's figures read from its curves are read from the
  pictures of the data sheet, to some 1% of a curve's range, and its
  middle curve is taken as that of 25 °C, which its legend does not say
  plainly.
- The figures that no data sheet was read for in D173's check: the
  resistance to the air of every package but the SOT25, the colours but
  red, blue, and white, the arsenides' curve, the resistors of 01005,
  0201, 1210, 2010, and through the board, the button, the ATtiny85's
  pull-up and input levels, and the ATmega328P's temperature sensor, which
  reads the emulator's own figure. Each is held against a data sheet
  before a release relies on it, a figure that differs being corrected
  here first.
- Lines sent a line at a time with the time a cable and a computer take
  between an answer and the next line, which a host has and the run gives
  none of; a `wait` counted from what the board last sent rather than from
  the line, as some hosts count it; and a host that sends ahead while it
  counts the bytes the firmware's buffer still holds (D190).
- Of D191: a MOSFET's `switching` of 0.1 µs, and its packages' resistance
  to the air, which are the regulators' round figures; a MOSFET's
  on-resistance, which rises with its junction's temperature (by a half or
  more at 125 °C on most data sheets) where the run takes the figure of its
  model at whatever temperature; the barrel of a via and the hole of a pad,
  whose current is not held; IPC-2152's curves, which hold a trace by the
  board around it; and a pin's copper measured within 5 mm of it, which
  does not see a neck further along a long pour.
