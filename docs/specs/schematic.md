# The schematic

Status: Draft (2026-11-30, D194: the schematic of a board, a projection of
Card Detail that BaseHalf draws from the board file's parts and nets, pointed
in as the board view is, seen working while the board runs, and written as a
picture for agents)
Decision: [D194](../decisions.md#d194--a-board-has-a-schematic-that-basehalf-draws-from-its-parts-and-nets-and-that-shows-the-circuit-working-while-the-board-runs-new-2026-11-30),
[D248](../decisions.md#d248--a-parts-mean-current-is-what-it-carried-by-the-states-own-exponential-new-2026-12-13)
Related: [boards](boards.md), [running a board](board-running.md),
[the selection agents can see](selection-for-agents.md),
[agent skill](agent-skill.md), [each part zooms by itself](zoom.md),
[light and dark](light-and-dark.md)

## The rule

**BaseHalf draws the schematic, and no one else does.** A board file says
what each part is and which pins are connected. From that alone BaseHalf
draws the drawing a circuit is read by: each part as the symbol of what it
is, power and ground as flags at their pins, and the connections as wires
and labels. Nothing in the file is about the schematic, and an agent writes
nothing for it.

**The schematic shows the circuit working.** While the board runs, each net
is drawn by its level and its voltage, each light is lit by its strength,
each motor shows its speed and its way, a button is pressed with the
pointer, and a part's current is read under the pointer. It is the board
view's run, seen in another projection.

## Problem

A person who asks an agent for a board sees it as copper in the board view
and as a part in 3D. Neither shows the circuit: which pin goes to which
part, where the power comes from, what the firmware drives. People review a
circuit by its schematic. In the board programs people use, a person draws
the schematic by hand before anything else, symbol by symbol and wire by
wire, and it is the most laborious part of those programs. In BaseHalf the
agent writes parts and nets, which is all a schematic is made of, so
BaseHalf can draw it. And since BaseHalf runs the board's firmware against
its circuit, the schematic can show the circuit at work.

## Goals

- Every board file has a schematic, without a word of it in the file.
- A person reads the circuit at every size the trials reached: the printer's
  board of D191, 53 parts and an ATmega2560 of 100 pins.
- What a person points at in the schematic is what is selected on the
  board, and what agents see.
- A board that runs is seen working in the schematic.
- An agent can look at the schematic of its own board, as a picture.

## Non-goals

Meant, each with its own part of this specification first:

- The schematic of each board a running world runs, live from the world's
  run, which this part leaves out ([unresolved](#unresolved)).
- A chip drawn as several units, and a schematic of several sheets.
- A symbol moved by hand.
- A picture of the schematic at a moment of a run, from the command.

Never meant:

- A schematic drawn or kept by hand, or a field of the board file for it.
- The schematic as the source of a board: the board file is the one source.

## Terms

- **Sheet**: the plane the schematic is drawn on, measured in **steps**. A
  step is the 2.54 mm (0.1 inch) that the pins of a schematic stand apart
  by. `x` is to the right and `y` downward. Pins and wires lie on whole
  steps.
- **Symbol**: the drawing of a part: its body, its pins, and its texts.
- **Pin**: a pin of the board file ([boards](boards.md#the-board-file)): a
  name of `pins`, or the number of a pad that no name names.
- **Ground net**, **power net**, and **signal net**: as
  [power and ground](#power-and-ground) tells them.
- **Flag**: the sign at a pin of a power or a ground net.
- **Label**: a net's name at a pin or at the end of a wire, which joins what
  no wire joins.
- **Head**: a part drawn as a box of pins or as a connector. **Attached
  part**: a part of one to three pins drawn in the wires of a head: a
  resistor, a capacitor, a light, a transistor, a switch.
- **Block**: a head with what it carries on the sheet: its attached parts,
  its flags, and the blocks of the heads that hang on it.

## The projection

- A board file in Card Detail has three projections: **Board**, the board
  view ([boards](boards.md#the-board-view)); **Schematic**; and **Source**,
  in that order, switched as Card Detail switches a note's. Card Detail
  opens a board file in Board.
- The schematic is drawn from the board file and the files it shares sizes
  with, as the board view's board is. It needs no copper, so it is drawn
  before the copper is: the worker lays it out when it has read the board,
  and the view shows it while the copper is drawn.
- **Drawing.** Flat, at the pixels of the screen at every zoom, in the
  theme's colours ([colours](#colours)), on Card Detail's own background.
- **Looking.** As in the board view: a two-finger scroll moves the sheet, a
  pinch zooms it at the pointer, a mouse wheel does what it does on the
  canvas, a drag with the middle or the right button moves it, and the arrow
  keys move it by 40 pixels. At the bottom left the view has Zoom Out, the
  zoom, Zoom In, Fit, and Run for a board that can run. The zoom reads as a
  share of the size at which the sheet last fitted the view, from 5% to
  20,000%, a quarter for each press. The keys of Zoom Board In, Zoom Board
  Out, and Fit Board to View act on the schematic while it has the keyboard
  ([each part zooms by itself](zoom.md)).
- **Opening** fits the sheet to the view, filling 0.84 of it as the board
  view fills its view.
- **Changes of the file** are followed as the board view follows them: the
  schematic is drawn again from what the files hold, and the place, the zoom,
  and what is selected by its names stay.
- **Errors of the file** take the place of the view, with their places and
  lines, as in the board view.
- **No hint of the file.** A part's `group`, or another field that would say
  where a part stands in the schematic, was weighed and is not read. The
  file already says what groups a schematic: which pins a part connects to,
  and where the part stands on the board, which an agent chooses by what it
  connects to ([where blocks stand](#where-blocks-stand)). A field of the
  schematic's own would be something the agent keeps in step with the nets
  for no other use, and a schematic that follows it is no longer drawn from
  the circuit alone.

## Symbols

The symbols are those of IEC 60617, the standard of the International
Electrotechnical Commission, which Europe and Asia draw by and China's
GB/T 4728 takes over: a resistor is a rectangle, not a zigzag.

### What a part is drawn as

What a part is, is read from what the board file says of it, the first of
these that tells:

1. Its `model`, for a part in the circuit of a run
   ([running a board](board-running.md#what-a-part-is)): `led` is a light,
   `diode` a diode, `button` a switch, `motor` a motor, `mosfet` an
   N-channel MOSFET, `potentiometer` a potentiometer, `heater` a heater,
   `thermistor` a thermistor, `regulator` a regulator, `bridge` an H-bridge,
   `stepper` a step driver, `servo` a servo, `sensor` an analog sensor,
   `capacitor` a capacitor, polarized where its footprint or its `value`
   says electrolytic, tantalum, or polarized (D204),
   `atmega328p`, `attiny85`, and `atmega2560` a microcontroller, `logic` a
   box of logic, and `clock`, `reset`, `i2c`, and `encoder` boxes of their
   pins. `supply` is a battery
   where it gives `capacity` or its `value` names a battery or a cell, and a
   connector otherwise. `resistor` is a resistor, unless its `value` names a
   fuse, a lamp, a heater, or a thermistor (`NTC`, or `PTC` without a
   current), which a resistor of the run stands for. A `PTC` rated by a
   current, as "PTC 1.5A hold 24V", is a fuse.
2. The names of its pins: `A` and `K` are a diode, a light where its
   `value` names a colour of a light or the word LED; `G`, `D`, and `S` a
   MOSFET; `B`, `C`, and `E` a transistor; `1A`, `1B`, `2A`, `2B` the coils
   of a stepper motor where the value names a motor.
3. Its `value`: a capacitance (`100nF`, `10uF`, `22pF`) is a capacitor; an
   inductance (`10uH`) an inductor; a frequency (`16MHz`) a crystal; ohms as
   a resistor's value is read ([running a board](board-running.md#what-a-part-is-in-the-solve))
   a resistor; the words zener or TVS, or a maker's family of them (`BZX`,
   `BZT`, `MMSZ`, `SMAJ`, `SMBJ`, `P6KE`), a Zener diode; a frequency on a
   part of three or four pads whose name begins with `Y` or `X` a crystal
   with its case, where no pin is named as a supply or an output (`OUT`,
   `EN`, `OE`), as an oscillator's are; a part of four pads named `SW` or
   `S` whose value or footprint says tact, push, or button a push button; a
   P-channel part (`P-channel`, `PMOS`, and the makers' numbers `AO3401`, `IRLML6402`,
   `Si2301`, `BSS84`, `IRF9540`) a P-channel MOSFET; `PNP`, `2N3906`, `BC557`,
   or `S8550` a PNP transistor; a battery or a cell a battery.
4. Its footprint's name: an electrolytic or tantalum package is a polarized
   capacitor (a capacitor whose value is read is polarized when its package
   is); `hc49` and a crystal's package a crystal; a row of pins, a header, a
   terminal, a socket, and the library's connectors a connector; a push
   button's package a push button.
5. The letters of its name, as reference designators are given (IEEE 315,
   IEC 81346-2): `R` a resistor, `C` a capacitor, `L` an inductor, `D` a
   diode, `LED` a light, `Q` a transistor, `Y` or `X` a crystal, `F` a fuse,
   `SW` or `S` a switch, `J`, `P`, or `CN` a connector, `BT` a battery, `M` a
   motor, `RV` a potentiometer, `TH` or `RT` a thermistor, `TP` a test
   point, `U` or `IC` a chip.
6. Otherwise a part of one pad is a test point, of two pins a box of two
   pins, and of more a box with its pins named.

A switch of the run is a push button where its value, its footprint, or
its name says button, push, or tact, or names none of switch, stop, limit,
micro, key, toggle, slide, or reed; it is a switch otherwise. Both are drawn
open at rest, or closed at rest for `"normally": "closed"`.

**Pads a part joins inside** (D195). A push button or a switch of four pads
and a crystal of four pads have pads that the part itself joins, and each
two such pads are drawn as one pin, its pads' numbers written together
(`1,2`): the button is then a switch of two ends and the crystal a crystal
with its case, each among the wires as a part of two or three pins is, and
not a box of four pins.

- A push button's or a switch's two ends are the pads its contact parts. A
  tactile switch of 6 mm joins pads 1 and 2 inside and pads 3 and 4, so
  those are its ends; where the run's `between` names two pads of one of
  those pairs, its ends are the other pairs that part them, 1 and 4 with 2
  and 3, or 1 and 3 with 2 and 4.
- A crystal's case is its two pads on a ground net, else the two whose
  names say a ground or a case (`GND`, `G1`, `CASE`), else pads 2 and 4,
  as a crystal of four pads in a package of 3.2 by 2.5 mm or smaller has
  them, with its crystal on pads 1 and 3. Its case is drawn below it, to
  the ground's flag where its pads are on the ground, and its name and
  value above it.
- Two pads are drawn as one pin where they are on one net, or one of them
  is on none or is `open`: the end takes the net of the one in a net. A
  part whose joined pads are on two nets is drawn as its file has it, a box
  of four pins, which shows the two nets it joins.

| Kind | Drawn as (IEC 60617) | Pins |
| --- | --- | --- |
| resistor | a rectangle | two ends |
| capacitor | two plates | two ends |
| polarized capacitor | a plate and a curved plate, `+` by pad 1 | two ends |
| inductor | four arcs | two ends |
| crystal | a rectangle between two plates; a case pin to the ground where it has one, the two case pads of a crystal of four pads one pin | two ends, and its case |
| fuse | a rectangle with a line through it | two ends |
| potentiometer | a rectangle with an arrow at its wiper | two ends, the wiper (pad 2) |
| thermistor | a rectangle crossed by a line that bends | two ends |
| heater | a rectangle parted by three lines | two ends |
| lamp | a circle with a cross | two ends |
| diode | a triangle against a bar | `A`, `K` |
| Zener diode | the bar bent at its ends | `A`, `K` |
| light | a diode with two arrows going out of it | `A`, `K` |
| NPN and PNP transistor | a base bar, a collector, an emitter with its arrow, in a circle | `B`, `C`, `E` |
| N and P MOSFET | a gate beside three short pieces of channel, its arrow in or out, in a circle | `G`, `D`, `S` |
| push button | a contact lever under a press, open or closed at rest; of four pads, each end two pads | two ends |
| switch | a contact lever, open or closed at rest | two ends |
| battery | a long and a short plate, `+` by the long | two ends |
| DC motor | a circle with M | two ends |
| stepper motor | a circle with M and two coils | `1A`, `1B`, `2A`, `2B` |
| servo | a box with its arm on its pivot and the arc of its travel, an arrow at each end of it, its three wires named inside it, and no M: a servo goes to an angle and holds it | `SIG` to the left, `VCC` on top, `GND` below |
| sensor | a box with its supply on top, its ground below, its outputs on the right, and the mark of what it senses: an acceleration an arrow with g, a rotation an arc with its arrow, a distance a measure between two bars, a force an arrow onto a plate, a temperature `°C`, and a quantity the run does not work out its unit over the word `given`, as a soil probe's `%` (D210) ([running a board, "An analog sensor"](board-running.md#an-analog-sensor)) | `VCC`, `GND`, its outputs |
| test point | a small circle on its pin | one |
| regulator, H-bridge, step driver, microcontroller, chip, module | a box with its pins named | as the box |
| connector | a narrow box with its pins in the order of their pads | as its pads |

### A chip's pins

A box has its pins on four sides, each pin a stem of one step with the pin's
name inside the box and its number on the stem, in a smaller type.

- **Power on top, ground at the bottom.** A pin named as a supply (`VCC`,
  `VDD`, `AVCC`, `AVDD`, `VBAT`, `VBUS`, `VM`, `VMOT`, `VSYS`, `VIN`, `VIO`,
  and a name that begins with `VCC` or `VDD`) stands on the top, and one
  named as a ground (`GND`, `AGND`, `DGND`, `PGND`, `VSS`, `0V`, and a name
  that begins with `GND`) at the bottom, each pad of such a pin a pin of its
  own, so that the four supply pads of an ATmega2560 are four pins on its
  top, each with its flag and its number. A regulator's `VIN` and `VOUT` are
  its input and its output. Another pin on a power or a ground net, as a pin
  of a port wired to the ground, stands where its name puts it, with its
  flag there.
- **The ports in order.** The rest stand on the left and the right. A
  microcontroller has on its left its reset, then its crystal's two pins,
  then its analog reference and the pins of no port, and after them, on both
  sides, its ports in the order of their letters and each port in the order
  of its bits, each port whole on one side: the ports are parted between the
  two sides where the two come nearest to the same height. A port's pins
  stand together, and so the two pins of each serial port (`PD0` and `PD1`,
  `PE0` and `PE1`) stand together, and so do the crystal's two pins.
- **Other boxes** have their inputs on the left and their outputs on the
  right, each in the order of its pads: a regulator `VIN` and its enable on
  the left and `VOUT` on the right; an H-bridge `IN1`, `IN2`, its enable, and
  its other inputs on the left, `OUT1` and `OUT2` on the right, and `VM` on
  top; a step driver `STEP`, `DIR`, its enable, the pins of its microsteps,
  and its reset and sleep on the left, the coils' pins on the right; an
  analog sensor `VCC` on top, `GND` at the bottom, and every other pin, each
  an output (`OUT`, `XOUT`, `YOUT`, `ZOUT`, `RATE`), on the right, with the
  mark of what it senses on its left under its name (D195). An input
  is a pin named as one: `IN…`, `EN`, `CS`, `CLK`, `SCK`, `SCL`, `STEP`,
  `DIR`, `MS…`, `RST`, `RESET`, `SLP`, `SLEEP`, `RX…`, `SDI`, `MOSI`, `SIG`,
  `ILIM`; an output `OUT…`, `TX…`, `SDO`, `MISO`, `Q…`, a coil's `1A`…; and
  the pins of neither kind fill the side that is shorter, in the order of
  their pads.
- A pin that the file leaves `open` has the cross of a pin left without a
  connection at its end. A pin in no net and not `open` ends bare.
- **Texts.** A box has its name and its value inside it at its top, a
  connector its name above it and its value under it, a part of two ends its
  name and its value beside its body, and a transistor beside its circle.
  Every pin shows its number; a box and a connector show each pin's name.
  Text is upright everywhere.

## The layout

BaseHalf lays the schematic out itself, with no library. The layout is a
function of the board file and the files it shares sizes with: the same
board gives the same sheet, on any machine.

### Power and ground

- **Ground** is a net that a supply's pin of 0 V is on, that a ground pin of
  a part is on (`GND`, `AGND`, `DGND`, `PGND`, `VSS`, and a name that begins
  with `GND`), or that is named so.
- **Power** is a net that a supply's pin above 0 V is on, or a regulator's
  `VIN` or `VOUT`, or a supply pin of a part (`VCC`, `VDD`, `AVCC`, `AVDD`,
  `VBAT`, `VBUS`, `VM`, `VMOT`, `VSYS`, `VIN`, and a name that begins with
  `VCC` or `VDD`), or that is named as a supply: `VCC…`, `VDD…`, `VIN…`,
  `VBUS`, `VBAT`, or a voltage, as `5V`, `3V3`, `12V`, `V12`, and `+5V`.
- Every other net is a **signal net**.
- A power or a ground net is never a wire. Each of its pins has a **flag**:
  a short stem out of the pin and a bar across it with the net's name beyond
  the bar, for power; three bars that grow shorter, for ground, with the
  net's name under them on a board of more than one ground net. A flag
  points the way its pin points, and the layout turns a part so that its
  power points up and its ground down wherever it can.

### Heads and what hangs from them

- A **head** is a part with a box or a connector for its symbol, and every
  part of more than three pins, two pads a part joins inside counting as
  one pin. The others are **attached parts**.
- From each signal pin of a head, its net is drawn as a **branch** away from
  the head: a wire out of the pin, along which the net's attached parts
  stand.
  - An attached part whose other end is on a power net hangs up from the
    wire, upright, with its flag at its top: a pull-up.
  - One whose other end is on a ground net hangs down, with its flag at its
    bottom: a pull-down, a capacitor to the ground, a button to the ground.
  - One whose other end is on another signal net stands in the wire, in
    series, and the branch goes on with that net beyond it: a resistor to
    its light, the light to its ground.
  - A transistor reached by its gate or its base stands in the wire with its
    gate toward it; its drain and source, or collector and emitter, go up
    and down, each a branch of its own that goes on upward or downward: the
    load of a MOSFET that switches to the ground stands above its drain,
    with the load's supply at its top.
  - Where a net reaches another head, or reaches back to its own, the
    branch ends in a label of its name.
- A head's pins on a side stand one step apart, and farther apart where the
  branches of two pins would otherwise come nearer than a step: every
  branch is drawn straight from its pin.
- **Parts on power and ground alone.** An attached part all of whose pins
  are on power and ground nets, or that is joined by signal nets only to
  such parts (a capacitor that decouples a supply, a light that shows the
  power with its resistor), stands in a row above the head it belongs to,
  each with its own flags: the head that is nearest to it on the board among
  those with a pin on one of its nets, beside the pin of that net nearest to
  it on the board. A capacitor at a chip's supply pin stands by that pin.
- A **block** is a head with its branches, the parts above it, and the
  blocks of the heads that hang on it.

### Where blocks stand

- The heads are taken in an order: microcontrollers first, then logic, then
  the other boxes, then connectors, and among each by how many signal nets
  they have, the most first, and then in the order of the file. A head
  hangs on the head before it in that order with which it shares the most
  signal nets; one that shares none with a head before it is a block of its
  own on the sheet.
- A head's block stands beside the head it hangs on, on the side of the
  pins it shares nets with, beyond the branches of that side: the blocks of
  one side stand one under another in the order of the first such pin. A
  block whose first shared pin can stand on the row of the pin it is joined
  to stands there, so that the net is one straight wire.
- The blocks of their own stand above the first, in rows from the left in
  the order of where their heads stand on the board, from left to right,
  each row as wide as the first block at most: the power of a board comes in
  from the top left, as it is read.
- **Labels.** A signal net that is not one tree of wires has a label of its
  name at each place a wire of it ends without a pin: at a head's pin with
  nothing attached, and at the end of a branch. Two pins of one net that
  stand face to face on one row with nothing between them are one wire, and
  have no labels.

### What the layout holds to

- No two symbols overlap: a symbol's place is its body, its pins, its flags,
  and its texts, with half a step around them.
- No wire runs through a symbol's body or a text; wires meet only at pins
  and at the dots of their joints, and a joint of three wires or more has a
  dot.
- No label, flag, or text overlaps another, a symbol, or a wire other than
  the one it stands on, so every text can be read when the sheet is zoomed
  in.
- Every net has a **tag**, a place beside one of its wires or its first
  label, free of everything, where a running board's voltage of the net is
  written ([a run in the schematic](#a-run-in-the-schematic)). A net that
  finds no such place has none, and is read under the pointer.

### Where it runs and how long it takes

- In a window, the worker that builds boards lays the schematic out when it
  has read the board, before it draws the copper, and tells the window at
  once; the window draws it. The command lays it out in its own process. No
  layout runs on the window's thread.
- The worker keeps the schematic with the board it built of the text, as it
  keeps the copper: a card and the views of one file share it.
- The printer's board of D191 is laid out in 13 ms in the window's worker,
  and the conveyor's of D188 in 8 ms (D194).

## Pointing

- **A click** on a symbol's body selects its part. A click on a pin selects
  the pin and its net; a click on a wire, a label, a flag, or a tag selects
  its net, as a click on copper does in the board view. A pin in no net
  selects the pin alone. A click on nothing selects the board. Escape
  clears a selection, and with none it closes Card Detail.
- What is selected is drawn stronger: a part's symbol in the colour of what
  is selected, with its name; a net's wires, pins, labels, flags, and tag.
  The bottom of the view says what is selected as the board view says it:
  the part with its value and its footprint, or the net with the pin of a
  pin.
- **One selection.** Board and Schematic show one selection: switching from
  one to the other keeps it, and what is selected in one is drawn selected
  in the other when it is shown.
- **What agents see.** The selection is recorded in `.bh/cache/selection.yaml`
  as the board view records it, `selected: "board"` with the board's `path`
  and the `part`, or the `net` and the `pin`. A selection made in the
  schematic adds `view: "schematic"` and has no `point`: a click in the
  schematic hits no place of the board, and the view tells an agent that
  "this" is a part or a connection of the circuit, which BaseHalf draws,
  and not a place of the copper ([the selection agents can
  see](selection-for-agents.md#the-record)).
- The status bar names what is selected as it does for the board view.

## What is not right

- The view has the board view's strip at its top, with the same lines: the
  findings of the check, the nets that are not connected, the lines of a
  run, and what a running board sends.
- Each line's place is marked in the schematic, with the mark of what is not
  right, while the board is not `ok`. A finding at a place of the board is
  at the pin of the pad of its nets or parts nearest that place; a finding of
  parts and no pad near is on the part's symbol; a net that is not connected
  is at a pin of the piece of it that copper leaves apart from the first. A
  finding of a run is at its pin, or on its part.
- A click on a line puts the ring around its place in the schematic, and
  the view moves there only when the place is outside it. The ring is one
  for both projections: the line clicked in one has its place ringed in the
  other.
- The check's lines come with the copper; until then the strip has none, and
  after a second the view says that it is drawing the copper, as the board
  view does.

## A run in the schematic

A board runs once, from the Run of either projection, and the run is seen in
both ([running a board, "A run in the board view"](board-running.md#a-run-in-the-board-view)).
Switching between Board and Schematic leaves it running; Source shown in
their place, closing Card Detail, and Stop end it.

- **Nets.** While the board runs, each signal net is drawn by its state as
  the run knows it, in its wires, its pins, its labels, and its tag:
  - **high**: in the colour of high, and its wires half as wide again;
  - **low**: in the colour of low, its wires at their width;
  - with a **voltage**, where the run works its currents out
    ([the currents of a run](board-running.md#the-currents-of-a-run)) and
    the net has one: its level as above, and the voltage in its tag, to
    three figures (`4.98 V`);
  - **unknown**, a net with no level and no voltage: its wires dashed and
    dimmed;
  - **switching**, a net that rose twice or more since the frame before,
    which the eye cannot follow, as a clock, a pin that steps a motor, or
    a pin of PWM: its wires in pieces of the colour and the width of high
    over a line of low, a piece of high for its share of the time high,
    taken over the last eight frames so that it stands still while the
    share does, as a light that the eye does not follow does
    ([running a board, "A light"](board-running.md#a-run-in-the-board-view)).
    A high piece is never less than a fifth nor more than four fifths of
    its step, so that both levels are seen, and the pointer reads the
    share (`CLK: switching, high 50% of the time`).

  A level is never told by its colour alone: high is wider than low,
  unknown is dashed, and switching is in pieces. A flag of a power or a
  ground net keeps its colour.
- **Lights.** A lit light has its symbol filled with the colour of a lit
  light, with a glow around it, at the strength the board view draws it
  with. The colour is one for every light, whatever its `value` names, as
  the board view's lights are one colour.
- **Motors.** A turning motor has an arrow around its circle the way it
  turns, forward clockwise and back counter to the clock, in the colour of
  the lines, and its speed beside it (`120 rpm`); a stepper's motor the
  same, from its driver's steps; a servo its angle beside it (`90°`). A
  motor at rest has neither.
- **A display** (D207). An SSD1306 draws its panel's pixels in the box of
  its symbol, in the room its box keeps for them under its title and
  between the names of its pins, six steps wide and as high as the panel's
  shape makes it, as the board view draws them in its place: the lit ones
  in the panel's white at the strength of its contrast, on black. Its name,
  its value, and its pins' names stay to be read. When the run stops the
  room is empty again.
- **Buttons.** A button is pressed with the pointer while the board runs, as
  in the board view: the pointer going down on its symbol presses it, and up
  or leaving it lets it go. A pressed button is drawn closed, and a button
  closed at rest drawn open while it is pressed.
- **Currents.** Under the pointer, while the board runs, the view says the
  current of the part (`R2: 9.81 mA`), or the state of the net (`LED: high,
  1.92 V`), beside the pointer. The bottom of the view says the same of what
  is selected. A part's current is its mean since the frame before, as a
  meter reads it: a light that a wave of a quarter on dims says a quarter of
  what it carries while on, not what the moment of the frame found. The run
  adds up what each part carried over each stretch of a state exactly, by
  the state's own exponential where capacitors and windings move its
  currents, with its sign, and the view says the size of what it carried
  over the frame: a motor under a wave reads its mean, and one that gives
  back for part of each period its net
  ([what a meter reads](board-running.md#capacitors-and-windings-in-one-state), D248).
- **What the worker sends.** With each frame of a run, at most 30 a second
  as the board view's frames are, the worker sends the nets whose level or
  voltage changed, or whose share of the time high changed while they
  switch, and the parts whose current, speed, or angle changed, to three
  figures and the shares to a hundredth, and nothing of the others. The
  first frame sends all. The run follows every change of each net's level
  it works out, at a pin of the chip, at a clock, and in the circuit after
  them, so that a net's share is its time high, not what a frame happened
  to see.
- **Stop.** The nets are drawn as at rest, the lights go dark, the motors
  stand, and a pressed button is let go.

### Colours

The schematic is drawn in the theme's colours, which follow light and dark
([light and dark](light-and-dark.md)): its lines and texts in the colour of
the editor's text, what is selected in the colour of a selection's border,
and the colours of a run each read on a light and a dark background:

| Colour | Dark | Light |
| --- | --- | --- |
| lines and texts | `#c8c8c8` | `#3b3b3b` |
| what is selected | `#3794ff` | `#0066cc` |
| high | `#ff6b4a` | `#d12e0f` |
| low | `#4aa8ff` | `#1565c0` |
| a light that is lit | `#ffc21a` | `#e09b00` |
| a flag | `#9a9a9a` | `#6e6e6e` |

## The picture for agents

`basehalf --board '{"schematic": "main.board.json", "out": "main.png"}'`
writes the schematic as a picture, and an `out` whose name ends in `.svg`
writes it as SVG.

- It reads the board file and the files it shares sizes with, lays the
  schematic out as the window does, and builds no copper: it is answered at
  once, whatever the board's routing takes.
- It prints `{ "ok": true, "written": "main.png", "size": [w, h], "sheet":
  [w, h], "symbols": { "R1": { "is": "resistor", "box": [x1, y1, x2, y2] },
  … } }`: the size of the picture in points, the size of the sheet in steps,
  and for each part what it is drawn as and the box of its symbol on the
  sheet. An agent reads by `symbols` that BaseHalf took each part for what
  it is, and a box is a `region`.
- `size` is the width and the height of the picture in points, each a whole
  number from 64 to 4096: the sheet at 24 points a step unless given, and
  smaller where a side would be larger than 4096. `region` is a box of the
  sheet in steps, `[x1, y1, x2, y2]`, which the picture shows fitted into
  its size. A shape that lies wholly beside the region covers none of it
  (D195): before, a filled shape beside the box asked for a row of no
  width, and a region taken from the report's own `symbols` was refused
  with "Invalid typed array length".
- The PNG is drawn without a graphics library, as the board's picture is:
  white, the lines and texts black, flags grey, a type of dots with capitals
  and small letters. The SVG holds the same lines, circles, and paths, and
  its texts as text in a font of one width, so that an agent can read it as
  text as well.
- The same board gives the same file, byte for byte: nothing in it holds a
  time.
- An error of the file is printed with its place, as `check` prints it, and
  nothing is written. The folder of `out` is made where it is not there, and
  a file that cannot be written is said in `error`, with `"ok": false`.

## Limits

- One sheet. A board of the [limits of a board](boards.md#limits) is laid
  out whole: 200 parts and 300 nets.
- A box has its pins on four sides; a chip of more than 120 pins on one side
  is drawn so, and is tall.

## Acceptance criteria

1. A board file in Card Detail has Board, Schematic, and Source, in that
   order; the schematic opens fitted and shows the symbols, wires, labels,
   and flags of the layout.
2. Each part of the board library's kinds and of the runs' models is drawn
   as its kind of the table, told by its model, its pins' names, its value,
   its footprint, and its name, in that order.
3. A microcontroller's power pins stand on its top and its ground at its
   bottom, a pin for each pad; its reset and its crystal's pins on its left;
   its ports in order, each whole on one side, with the two pins of each
   serial port and of its crystal together.
4. On the conveyor's board of D188 and the printer's of D191, no two symbols
   overlap, no wire runs through a symbol or a text, no label, flag, or text
   overlaps another or a symbol, every net of a power or a ground has flags
   and no wire, and every pin of a net is joined to the net by a wire or by
   a label of its name.
5. The same board lays out to the same sheet, twice, and in the window and
   the command.
6. A click on a symbol selects its part, and on a pin, a wire, a label, or a
   flag its net; the selection is the board view's when the projection is
   switched, both ways; the record has `view: "schematic"` for a selection
   made in the schematic, and no `point`.
7. A finding of the check, a net that is not connected, and a finding of a
   run are marked at their pins or parts; a click on a line rings its place.
8. While the board runs, a net that is high is drawn in the colour of high
   and wider, a low net in the colour of low, a net with a voltage has it in
   its tag, a net of no state is dashed, and a net that switches faster than
   the eye follows is drawn in pieces of high over low; a lit light is
   filled; a turning motor has its arrow and its speed; a pressed button is
   drawn closed; the part under the pointer says its current.
9. The worker's frames carry only the nets and parts whose state changed
   since the frame before, and all of them in the first; a net that switches
   fast is carried once by its share of the time high, and again only when
   the share changes.
10. Run in one projection keeps running in the other; Stop in either stops
    it; Source shown in their place stops it.
11. The command writes a PNG and an SVG of the schematic, each the same
    twice, byte for byte, and prints what each part is drawn as.
12. The schematic of the printer's board is laid out in the worker in less
    than a second.
13. A push button of four pads is drawn as a switch of two ends and a
    crystal of four pads as a crystal with its case to the ground, each two
    pads the part joins inside one pin; a button whose joined pads are on
    two nets keeps its four pins. A servo is a box with its arm, the arc of
    its travel, and its three wires named, and no M; an analog sensor a box
    with its supply on top, its ground below, its outputs on the right, and
    the mark of what it senses (D195).
14. (D195) A region of the sheet around each symbol, as `symbols` gives its
    box, is drawn.
15. (D207) An SSD1306's box keeps room for its panel, six steps wide and of
    the panel's shape, clear of its name, its value, and its pins' names; a
    running board's display is drawn there, and nothing is at rest.

## Verification

- Unit tests of what a part is drawn as, over each kind of the table, of a
  chip's pins grouped and in order, and of the kinds of nets: criteria 2
  and 3.
- Unit tests of the layout on the boards of the tests and on the conveyor's
  and the printer's boards, copied into the tests' files with the files
  they name, with a check of what the layout holds to that is written apart
  from the layout: criteria 4 and 5.
- Unit tests of the window's side: what a click in the schematic meets, the
  selection shared by the two views and what each records, the marks and the
  ring, and what is drawn of a run's states; and of the worker's runs, that
  a frame carries what changed: criteria 6 to 10.
- A test of the command in a folder of its own, of both forms, each run
  twice: criterion 11.
- Unit tests of buttons and crystals of four pads, their pads joined by
  their nets, by the run's `between`, and by the names of their pins, of a
  servo, and of sensors of each kind, laid out on one board and held to the
  rules of the layout: criterion 13.
- A unit test that draws a region around each symbol of a board of every
  kind: criterion 14.
- A unit test of the room of a display of 64 and of 32 rows
  (`basehalfBoardSchematicSymbols.test.ts`) and one of its pixels drawn
  there while the board runs (`basehalfBoardSchematicDrawing.test.ts`):
  criterion 15. By hand in the real window, recorded in D207: a running
  board's display in its box, its title and pins' names clear.
- The time of the layout of the printer's board, measured in the worker's
  code under Node and recorded in D194: criterion 12.
- By hand in the real window, recorded in D194: the two trial boards at
  rest and running, and a small board whose light a wave of PWM dims, under
  a light and a dark theme; the time the worker took to lay each out, which
  the view writes for a check of the window (`data-schematic-took`).

## Unresolved

- The schematic of each board a running world runs, live from the world's
  run (D194 leaves it for a later part): the world view's run would send the
  states of its boards' nets as the board view's run sends them, and Card
  Detail would show a board's schematic beside the world.
- A chip of many pins as several units, and a sheet in several sheets.
- A bus drawn as one thick line for many nets of a chip to one part, as the
  coils of a step driver to their connector.
- Which pads of a crystal of four pads are its case where none of them is
  on the ground and none is named so: pads 2 and 4 are taken (D195), as the
  crystals of four pads in small packages have them, and a crystal whose
  case is on other pads is drawn so.
- A part of two pins between two pins of one chip on one side, as a motor
  across an H-bridge's outputs, drawn beside them with two wires; it is
  drawn in series with a label at its far end.
