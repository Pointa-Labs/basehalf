# Running a world

Status: Draft (2026-11-30; the first part: joints, actuators on a board,
drives, senses, controls, the run of a world as a runner, and the command;
the second part, the same day: a run in the world view)
Decisions: [D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30),
[D184](../decisions.md#d184--the-world-view-plays-a-running-world-its-bodies-posed-from-the-joints-in-each-frame-its-controls-pressed-with-the-pointer-and-its-boards-lights-lit-and-serial-text-read-and-answered-new-2026-11-30)
Related: [worlds](worlds.md), [running a board](board-running.md),
[boards](boards.md), [agent skill](agent-skill.md),
[code organization](../harness/code-organization.md)

## The rule

**A world that holds boards runs.** Every board in it runs its firmware, as
its [board run](board-running.md) does. A motor, a stepper, or a servo on a
board moves a joint of the world, the world's parts follow the joint through
the expressions they already take, and what the joints reach is sensed back
by the boards: a switch at the end of an axis closes, a knob turns a
potentiometer. The machine does what its firmware does: BaseHalf presets no
behaviour of any product.

**It is an engine for agents.** What a run needs is written in the files an
agent already writes: the world file says which joint each actuator moves and
what each switch senses, the board file says what each part is, and the
firmware is the file a compiler wrote. An agent runs it from a command as it
runs a test, and reads what the machine did.

## Problem

The owner, 2026-11-30: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互。比如说用户设计了几个按钮：一个按钮对应电机运转，一个按钮对应灯光亮起，还有的按钮用来控制整个控制系统；然后有控制算法、电机、传送带、电源等等，这些东西都能整合在一起，让用户能看到系统在实际工作。再比如用户想造一台低成本的 3D 打印机，那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的，并不是我们预设了什么逻辑。"
And: "你现在要做的事情是造这个引擎的东西，并不是说拿代码搓出来一个可以交互的原型就可以了。你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型。"

Before this part a world was a shape that moved only where a check set its
parameters, and a board ran alone: its firmware lit lights and read buttons,
and nothing of the board could turn a motor, and nothing in the world could
press a switch. A machine is the two together.

## Goals

- A world file says which actuator of which board moves which joint, and how
  far for each turn; which switch, knob, or encoder of a board each joint
  presses or turns; which object of the world is a button a person presses;
  and which object of the world is a lamp that a light of a board lights.
- A board file says what a motor, a motor driver, a stepper with its driver,
  a hobby servo, and a switching transistor are, with their rated figures.
- An agent runs a world with its boards and their firmware from a command,
  without a window and without a network, and reads what each joint, each
  actuator, each sense, and each board did, and what cannot be right.
- The same files and request give the same report.
- The run is a runner that the window advances in step with real time, as
  it advances a board's.
- A person runs a world in its view, watches its parts move, presses its
  controls with the pointer, sees its boards' lights lit on their bodies,
  and reads and answers the text its boards send
  ([a run in the world view](#a-run-in-the-world-view)).

## Non-goals

Meant, each with its own part of this specification first:

- Senses by two bodies that touch: a part that presses a switch where it
  meets it, a light barrier that a body breaks. They need the kernel at each
  moment; a sense here is a condition of joints.
- Heat: a heater that a transistor switches, the temperature of a body, and a
  thermistor that reads it. It is added at the one place where a part's
  state follows time ([the run](#the-run)), without a second mechanism.
- Masses, forces, and friction of what moves: a motor that slows under a
  load, a belt that slips by its friction, a stepper that loses steps because
  it is stepped faster than its torque allows.
- Wires between two boards. Two boards of one world meet only through it:
  what one moves, another senses.
- A motor driver that steps from its own phases (the coils of a stepper
  driven by two bridges): the stepper is its driver's steps.

Never meant:

- A behaviour of BaseHalf's own for a product: a conveyor, a printer, a
  machine of any kind. Each is what its firmware does with the parts the
  files give.

## Joints

A joint is a parameter of the world with a `range`
([worlds, "The world file"](worlds.md#the-world-file), D181): the travel
between its mechanical ends.

```json
"parameters": {
  "x": { "value": 100, "range": [0, 220] },
  "roller": 0
}
```

- The run changes a joint's value, and the objects follow it through the
  expressions they take: `at` for what slides, `turn` for what swings or
  turns. Nothing else of a joint is written.
- **Ends.** A joint with a range stops at its ends: a drive moves it no
  further than either. What the actuator does there is the drive's
  ([at a joint's end](#at-a-joints-end)).
- **Without ends.** A parameter without a range that a drive names is a joint
  without ends: a roller, a fan, a wheel, fed filament. The run moves it as
  far as its actuator turns, and its value grows without bound (an angle of
  720 is two turns; a length of filament is how much was fed). A range says
  where the ends are, so a thing that has none has none; its value keeps how
  far it went, which a value that came round to its start would lose.
- A joint starts at the value the file gives it, or the one the request's
  `set` gives.
- A joint's value is kept to a thousand-millionth of its unit, so that many
  small moves come to the value they add up to: 784 steps of 0.0125 mm from
  10 come to 0.2, where a switch at 0.2 closes.
- A joint is a parameter of the world's own file. A parameter it takes from a
  file it shares sizes with is no joint of the run.
- The parameters worked out from a joint follow it: `"carriage": "x + 12"`
  is worked out again from `x` wherever a sense names it.

## Actuators on a board

A part of a board file may be an actuator, with these models, read with the
others ([running a board, "What a part is"](board-running.md#what-a-part-is)).

| `is` | Pins it needs | Fields, and what they are unless given | What it does |
| --- | --- | --- | --- |
| `motor` | pads 1 and 2 | `volts` 6, the rated voltage; `rpm` 200, its speed at `volts` with nothing on its shaft; `stall` 1, its current in amperes at `volts` with its shaft held; `noLoad` 0.1, its current at `volts` with nothing on its shaft; `seconds` 0.05, its time constant | a DC motor: it turns forward while pin 1 is above pin 2, at the speed the voltage across it gives ([a DC motor](#a-dc-motor)) |
| `bridge` | `IN1`, `IN2`, `OUT1`, `OUT2`, `VM`, `GND`, and `EN` where the part names it | `ohms` 0.18, of each of its four switches; `amps` 1.5, the most current of an output | a motor driver of the H-bridge kind ([a motor driver](#a-motor-driver)) |
| `stepper` | `STEP`, `DIR`, `VM`, `GND`, and `EN`, `MS1`, `MS2`, `MS3` where the part names them | `steps` 200, full steps a turn; `microsteps`, the steps of each full step, by the `MS` pins where it is left out; `amps` 0.5, what the driver and its motor draw from `VM` while enabled | a step driver with its motor ([a stepper](#a-stepper)) |
| `servo` | `SIG`, `VCC`, `GND` | `pulse` [544, 2400], the widths in microseconds at the two ends of its travel; `angle` 180, its travel in degrees; `speed` 0.1, the seconds it takes for 60 degrees; `amps` 0.25, what it draws while it moves | a hobby servo ([a servo](#a-servo)) |
| `mosfet` | `G`, `D`, `S` | `volts` 2.5, the voltage of its gate over its source from which it conducts; `ohms` 0.05, what it is between `D` and `S` while it conducts; `amps` 3, its most current | an N-channel MOSFET that switches a load to the ground: a motor, a fan, a heater, a strip of lights |
| `potentiometer` | pads 1, 2, and 3; 2 is the wiper | `ohms`, or the part's `value` read as a resistor's is; `wiper` 0.5, where the wiper stands where no sense moves it, from 0 at pad 1 to 1 at pad 3 | two resistors that meet at the wiper ([senses](#senses)) |
| `encoder` | `A`, `B`, `C` | none | two contacts, from `A` and from `B` to `C`, which a joint closes in turn ([senses](#senses)) |

- **A part off the board is its connector.** A motor on the frame, a switch
  at the end of an axis, a servo on an arm, or a potentiometer behind a knob
  is written as the connector its wires plug into, with the model of what is
  at the other end: `{ "name": "J3", "footprint": "pinrow2", "model": "motor" }`.
  So the board file stays the one place that says what each pad is, the
  connector is the copper a factory makes, and the run knows what is on the
  wires. A stepper's model is on its driver, the part with `STEP` and `DIR`
  (a carrier's sockets or the chip), and the connector of its coils has no
  model.
- **A switch is a `button`.** A part with the model `button` joins its two
  pins while it is pressed or closed: a person presses it, through a
  [control](#controls), and a joint closes it, through a [sense](#senses).
  A switch with three pins (common, closed at rest, open at rest) names the
  two it is wired by with `between`.
- **The figures.** Each figure is the model's field where the file gives it,
  and otherwise the one of the table. None of them was read from a maker's
  document for this part: each is a round figure typical of its kind as the
  author knew them (a small DC gear motor of 6 V; a bridge of the DRV8833's
  class; a stepper of 200 steps; a hobby servo of the SG90's class; a small
  logic-level MOSFET), so give the part's own from its data sheet
  ([unresolved](#unresolved)).
- A field that is no number above 0 (`noLoad` may be 0), a `noLoad` not below
  `stall`, `microsteps` that is not a power of 2 from 1 to 256, a `pulse` that
  is not two widths, the lower first, and a `wiper` outside 0 to 1 are errors
  of the file at the field, as the other models' are.
- **Power.** A bridge, a stepper, and a servo work while their supply pins,
  `VM` or `VCC`, reach a high and their `GND` a low. A step or a pulse that
  comes while one has none is the finding `no power` at its supply pin, of
  the board's run, the first time.
- **Inputs.** The inputs of a bridge, a stepper, and a servo read the level
  of their net, as a microcontroller's input does; one that nothing holds
  reads low, as the drivers hold their inputs low inside.

### A DC motor

- **In the circuit.** A motor carries a level weakly from one of its nets to
  the other, as a resistor does. Where the currents of the run are worked out
  ([running a board, "The currents of a run"](board-running.md#the-currents-of-a-run)),
  it is its winding, `volts` over `stall` ohms, in series with the voltage
  its turning makes against what drives it: `volts` less `noLoad` times its
  winding, in proportion to its speed over `rpm`. So it draws its `stall`
  current from its rated voltage while it stands, and its `noLoad` current
  once it turns at its own speed.
- **Its speed** follows the current it carries: the current above `noLoad`
  speeds it up and the current below it slows it down, by its time constant,
  so that on its rated voltage it gains about 63% of the way to `rpm` in
  `seconds`. On a voltage *v* from a source without resistance it comes to
  (*v* less `noLoad` times its winding) over what its turning makes for each
  turn a second; through the resistance of a driver and a battery it comes
  there more slowly, as a real motor does. A motor that carries nothing (a
  bridge that coasts) slows by its `noLoad` alone, and stops; one whose two
  pins are held to one level (a bridge that brakes) carries the current its
  turning makes, and stops fast. A voltage below what `noLoad` asks does not
  start it.
- Worked by hand, with the defaults: its winding is 6 ohms, its turning makes
  1.62 V for each turn a second, and it turns at 200 rpm on 6 V and at
  88.9 rpm on 3 V, carrying 0.1 A, and draws 1 A with its shaft held. Through
  a bridge of 0.18 ohms a switch from 6 V it draws 0.943 A held, and turns at
  198.7 rpm.
- **Without the currents.** A motor turns by the voltage the currents put
  across it. On a board whose currents are not worked out (a board without a
  supply, or with a resistor whose ohms are not known), it stands still, and
  the report says why beside it.

### A motor driver

The logic of the common small bridges, as the DRV8833's: two inputs for the
two outputs.

| `IN1` | `IN2` | `OUT1` | `OUT2` | What the motor does |
| --- | --- | --- | --- | --- |
| low | low | open | open | coasts |
| high | low | high | low | turns forward |
| low | high | low | high | turns back |
| high | high | low | low | brakes |

- With `EN` named, the outputs are open while `EN` is low, whatever the
  inputs say. Without power at `VM`, they are open.
- An output that is high is its switch of `ohms` from `VM`, one that is low
  its switch to `GND`, and one that is open nothing. An output above `amps`
  is the finding `over rating` at the bridge, as a regulator's is: a stalled
  motor draws most.
- A motor's speed is set by a wave on one input, at the frequency the
  firmware makes: the run follows each of its edges, so a wave of 1 kHz at a
  duty of 0.8 drives the motor as 0.8 of the supply does.

### A stepper

- Each rising edge of `STEP` while the driver is enabled and has power moves
  the motor one microstep: forward while `DIR` is high, back while it is low.
  A turn is `steps` times the microsteps. A rising edge while it is not
  enabled, or has no power, moves nothing, and the report counts it.
- `EN` enables the driver while it is low, as on the common carriers; a
  driver whose part names no `EN` is always enabled.
- **Microsteps** are the model's `microsteps` where it gives them. Otherwise
  they are read from the levels of `MS1`, `MS2`, and `MS3` at each step, by
  the table of the A4988, and an `MS` pin the part does not name reads low:
  low, low, low is a full step; high, low, low a half; low, high, low a
  quarter; high, high, low an eighth; and high, high, high a sixteenth. The
  three others, which that table does not have, are a sixteenth. A driver of
  another table is given `microsteps`.
- In the circuit, it draws `amps` from `VM` while it is enabled and has
  power, as a resistance that draws that much at the supply that holds `VM`.
- The run sees every edge, as the logic of a board sees the edges of a
  clock, at the moment the chip makes it: a wave of 10 kHz on `STEP` is
  10,000 steps a second ([speed](#speed)).
- The motor follows every step: a stepper that loses steps because it is
  stepped too fast or started too hard is not modelled. It loses steps only
  at a joint's end.

### A servo

- A high pulse on `SIG` sets where the servo goes: a width of `pulse[0]`
  microseconds is 0 degrees of its travel, `pulse[1]` is `angle`, and a width
  between is in proportion; a width beyond them goes to the nearer end. A
  pulse shorter than 300 or longer than 3,000 microseconds is no command.
  The widths are those most firmware sends for 0 and 180 degrees, so a
  firmware that asks 90 degrees sends 1,472 microseconds and the servo goes
  to 90.
- It moves toward where it is to go at 60 degrees for each `speed` seconds,
  and holds there; without pulses it stays where it is.
- A command less than 4 microseconds from the one it follows, or from where
  it stands, moves nothing. The widths a chip makes fall on its instructions
  and differ by a microsecond or two from pulse to pulse; a servo has such a
  band, and without it a servo held still would dither.
- It starts at the middle of its travel, where the joint it drives stands at
  the value the file gives it.
- In the circuit, it draws `amps` from `VCC` while it moves or holds against
  an end, and nothing at rest.

### A MOSFET

- An N-channel MOSFET between a load and the ground: its gate `G`, its drain
  `D` on the load, its source `S` on the ground.
- In the levels of the circuit it joins `D` to `S` while its gate is high, as
  a button joins its pins while it is pressed, so the pin of the chip that
  drives the gate switches the load.
- Where the currents are worked out, it is `ohms` between `D` and `S` while
  its gate is at `volts` or more over its source, and open below. A gate that
  the levels hold high and the currents below `volts`, as a pin of 3.3 V on
  the gate of a MOSFET that conducts from 4 V, leaves it off, and the
  report's currents say so beside it, from when.
- Above `amps` it is the finding `over rating`, as a bridge's output is.

## Drives

A drive links an actuator of a board the world holds to a joint, with how
far the joint moves for each turn of the actuator.

```json
"drives": [
  { "part": "pcb.M1", "joint": "belt", "per": 40 },
  { "part": "pcb.M1", "joint": "box", "per": 40, "slips": true },
  { "part": "pcb.X", "joint": "x", "per": 40 },
  { "part": "pcb.S1", "joint": "arm", "per": 360 }
]
```

- `part` is the name of an object of the world that is a board, a dot, and
  the name of a part of that board whose model is `motor`, `stepper`, or
  `servo`. The object is one of the world's own file, named with `board`.
- `joint` names a parameter of the world's own file: a joint with a range, or
  one without ends.
- `per` is how far the joint moves, in its own unit, for each turn of the
  actuator forward: the millimetres of a belt for one turn of its pulley (its
  teeth times their pitch, 20 × 2 = 40), the millimetres of a lead screw for
  one turn (its lead, 8), the degrees of an arm on a servo's horn (360), or a
  gear's ratio times 360. It is a number or an expression of the parameters,
  worked out once, and not 0; a negative `per` moves the joint back when the
  actuator turns forward. A servo's turn is 360 degrees of its travel.
- One actuator may drive several joints: a roller and the box it carries, two
  lead screws on one belt. A joint is driven by one drive at most.
- `"slips": true` says that the drive slips at the joint's ends: a box on a
  belt that stops against an end plate while the belt runs on under it. It is
  `false` unless given.
- An error of the file, each at its place: a `part` that is not written as
  an object, a dot, and a part, or whose object is none of the world's
  boards; a `joint` that is no parameter of the world's own file; a joint
  driven twice; a `per` of 0; a field the drive does not have. A part that
  is no actuator of its board is said when the world is run
  ([the command](#the-command-for-agents)), since the world file is read
  without its boards.

### At a joint's end

Where a drive would carry a joint beyond an end of its range:

- **A drive that does not slip** stops its actuator there, and every joint
  the actuator drives stops with it, as a carriage on a lead screw stops the
  screw. A DC motor stalls: it stands, and draws its stall current through
  what drives it, which the currents of its board hold to their ratings. A
  stepper loses the steps that would carry the joint further: the step that
  reaches the end moves it to the end, and the steps after it move nothing.
  A servo holds against the end. The actuator moves again as soon as it is
  driven the other way.
- **A drive that slips** leaves its actuator free: the motor turns on, and
  the joint stays at its end until the actuator turns the other way.
- A joint without ends never stops.
- **Findings.** A DC motor or a servo that is driven against an end where
  its drive does not slip is the finding `stalled` at the actuator, with the
  joint, the end, and the current it draws there; a stepper that loses steps
  there is the finding `lost steps` at the actuator, with the joint and the
  end. Each is found once at each actuator, at the first time it is so. A
  stepper that lost steps no longer stands where its firmware counts it, and
  a stalled motor heats and strains what it drives; a design that stops at an
  end by stalling on purpose has the finding all the same, and its report
  says how long and how often. A joint driven to its end through a drive that
  slips is no finding.

## Senses

A sense sets an input part of a board from the joints.

```json
"senses": [
  { "part": "pcb.XMIN", "closed": "x <= 0.2" },
  { "part": "pcb.RV1", "wiper": "knob / 270" },
  { "part": "pcb.ENC1", "cycles": "roller / 360 * 20" }
]
```

- `part` is written as a drive's is: a board object of the world, a dot, and
  the part. A part is sensed once.
- `closed` is a condition of the joints and the parameters: two expressions
  with `<`, `<=`, `>`, or `>=` between them, or three with two of them, as
  `10 <= x <= 12`. The part is a `button`, which is closed while the condition
  holds and open while it does not: a switch at an end of an axis is closed
  while the carriage is within its travel of it, and a switch that is closed
  at rest and opens there is `"x > 0.2"`.
- `wiper` is an expression of the joints whose value, from 0 to 1, is where
  the wiper of a `potentiometer` stands: 0 at pad 1, 1 at pad 3, and a value
  beyond them the nearer end. A pin the chip measures on the wiper reads the
  voltage the currents of its board give it there.
- `cycles` is an expression of the joints whose value is how many cycles an
  `encoder` has made: in each cycle, from where it stands at 0, contact `A`
  closes, then `B`, then `A` opens, then `B`, each a quarter of the cycle
  apart, so `A` leads `B` while the value grows. An encoder of 20 cycles a
  turn on a wheel in degrees is `"wheel / 360 * 20"`.
- A sense is worked out again whenever a joint it names, or a parameter
  worked out from one, changes: for a stepper, at the step; for a DC motor or
  a servo, at each moment its motion is followed ([the run](#the-run)). So a
  switch closes at the step that carries the carriage to it, and the chip
  sees it from then on.
- A sense of two bodies that touch is not meant here
  ([non-goals](#non-goals)).
- An error of the file, each at its place: a sense without one of the three,
  or with two; an expression that names no parameter or cannot be worked
  out; a `closed` without a comparison; a part sensed twice. A part whose
  model is not the sense's (`closed` of a part that is no `button`) is said
  when the world is run.

## Controls

An object of the world may be a control: a button a person presses in the
world view, which presses a `button` of a board while it is held.

```json
"controls": [{ "object": "startButton", "part": "pcb.SW1" }]
```

- `object` names an object of the world; `part` a `button` of a board the
  world holds, written as a drive's part is. An object is a control of one
  part at most.
- The command's `press` takes the part (`pcb.SW1`) or the control's object
  (`startButton`) ([the command](#the-command-for-agents)). The world view
  presses it with the pointer on its body
  ([a run in the world view](#a-run-in-the-world-view)).
- A part that a person presses and a sense closes is pressed while either
  holds it.

## Lights

An object of the world may show a light of a board: a lamp of a control
panel, a lens over a light, a light pipe. While a run lights the board's
light, the world view draws the object lit with it (D184).

```json
"lights": [{ "object": "runLamp", "part": "pcb.D3" }]
```

- `object` names an object of the world; `part` a light of a board the
  world holds, a part whose model is `led`, written as a drive's part is.
  An object shows one light at most, and one light may be shown by several
  objects. An object may be a control and a light both: a button that
  lights up.
- A lamp off the board is wired to it, as a motor is: the board file has the
  light, with the connector its wires plug into where they leave the board,
  and the world says which object of the world gives that light.
- An error of the file, each at its place: an entry that is not an object; an
  `object` that is no object of the world; a `part` that is not written as an
  object, a dot, and a part, or whose object is none of the world's boards;
  an object that shows a light twice; a field it does not have. A part that
  is no light is said when the world is run, since the world file is read
  without its boards.
- `check`, `picture`, and `export` read `lights` and leave them out, as they
  leave out drives, senses, and controls; the report of a run says the
  board's light as it always does, in the board's report.

## The run

A world runs every board it holds, each with its firmware, its own logic,
and its currents as its [board run](board-running.md) has them, and the
joints, on one time base.

- **Time** is the boards' own, counted in their chips' cycles. Every board
  starts at 0, and nothing reads the time of day: the same files and request
  give the same report.
- **Steps of a millisecond.** The run goes on in steps of a millisecond of its
  time. In each step every board runs to the step's end, in the order of the
  world's objects. A board without a microcontroller or logic of its own runs
  too: its actuators and switches are in its circuit.
- **What a board does at once.** A stepper's step moves its joints at the
  moment the chip makes it; the senses of those joints are worked out then,
  and a switch on the same board, or on a board that runs after it in the
  step, changes at that moment. A switch on a board that ran before it in the
  step changes at the end of the step: two boards meet only through the
  world, and what a later board does reaches an earlier one a step late at
  most.
- **What follows time.** A DC motor's speed and a servo's angle are followed
  at each change of their board's circuit and at the end of each step: from
  one such moment to the next, the motor's speed follows the circuit as it was
  in that time, so a wave on a bridge's input drives a motor by each of its
  edges. This is the one place where a part's state follows time: a heated
  body's temperature is added here, read by a thermistor as a sense's wiper
  is read.
- **The start.** At 0 every sense is worked out from the joints as the file
  has them, before anything runs: a switch whose carriage stands at its end is
  closed from the start.
- **Ends.** A drive moves its joints, stops them at their ends, and stalls or
  frees its actuator ([at a joint's end](#at-a-joints-end)), at each moment
  its actuator moves.

### The runner

The run is a runner, as a board's is
([running a board, "The engine and what ships"](board-running.md#the-engine-and-what-ships)):

- It is started from the world, read with its drives, senses, and controls,
  and from each board it holds: the board's circuit, its firmware, and the
  netlists of its logic.
- It is advanced to a time, in seconds, in pieces of any length: what it does
  at a time is the same however it was advanced.
- A control's part, or its object, is pressed and let go at any moment, and
  text is sent to a board's serial input.
- A joint that no drive moves is set at any moment, as a hand turns a knob or
  opens a lid: it stands at the value at once, within its range, and every
  sense that reads it is worked out again then. A joint that a drive moves is
  the run's, and is not set from outside.
- At any moment it says the joints' values, by their names, together, which
  is what poses the world's bodies; each board's lights, serial text, and
  runner; each actuator's motion; each sense's state; and the findings.
- `report()` ends it and says what the run did.

## A run in the world view

The [world view](worlds.md#the-world-view) plays the run of the world it
shows: the boards run their firmware, the bodies move with the joints, the
lights of the boards light on their bodies, a person presses the world's
controls with the pointer, and reads and answers what each board sends. The
world in the window is the twin of the machine on the desk: an agent writes
the files and the firmware, and a person watches the machine and tries it.

- **The control.** The view of a world that can run has Run after Fit,
  which is Stop while the world runs, with the world's time beside it, as
  the [board view](board-running.md#a-run-in-the-board-view) has them. A
  world can run when its own file holds a board and has a drive, or holds a
  board with a microcontroller or logic of its own. Nothing runs before Run
  is pressed. Stop ends the run, and so do closing the view and another view
  of the file shown in its place.
- **Time.** The world's time follows real time one to one from Run, as a
  board's does in its view. When the machine cannot keep up, the view says
  how far behind it is, and no cycle of a chip and no edge of a clock is
  skipped.
- **The pose.** In each frame the bodies stand where the run has the
  joints, posed by their placements as the slider of a joint poses them
  (D181), without a build.
- **The joints.** The slider of a joint that a drive moves shows the run's
  value and takes no hand. A joint that no drive moves keeps its slider, by
  which a person turns a knob or opens a lid while the world runs.
- **Controls.** An object that the world's `controls` name is pressed with
  the pointer while the world runs: the pointer going down on its body
  presses its board's button, and letting go anywhere lets it go. The
  pointer shows a hand over a control, and a held control is drawn darker.
- **Lights.** A light of a board in the world is drawn lit on its body, at
  the strength the board view gives it.
- **Serial text.** What each board sends stands in the strip at the top of
  the view, with a field under it that sends text to the board: a person
  sends a printer its G-code and reads its replies.
- **Findings.** Each finding of the run is a line of the strip, in the words
  of the report: the world's own and each board's.
- **The numbers of the run.** What the run says that the bodies do not show,
  each sense, each joint without ends, and each motor's speed, is a list at
  the top of the panel while the world runs.
- **Changes of the files.** When a file of the run changes on disk, the run
  starts again with the new files.
- **Nothing is written.** A run in the view writes no file and keeps nothing
  in a cache. The report for agents is the
  [command's](#the-command-for-agents).
- **Reduced motion.** The world moves as the run moves it and a light
  changes with no animation of the view's own, with reduced motion and
  without: the view shows what the machine does.

What a run in the view is, where the list above leaves it open (decided
2026-11-30, with the view, D184):

- *The control.* As the board view's: Run and Stop show their word after a
  triangle and a square, after Fit with a gap. It is a button of the view's
  controls: the Tab key reaches it and Space or Enter presses it, a press
  with the pointer leaves the keyboard on the world, and what reads the
  window aloud is told "The world runs" and "The world stopped". It has no
  key of its own and is no command. A world whose board names no firmware
  for its microcontroller has Run all the same, and the run says why it
  cannot begin: a world with a drive or a microcontroller is meant to run,
  and the line says what to give. A world whose own file holds no board has
  no Run.
- *The files of a run.* The world file and the files it uses, as the view
  reads them for a build; each board file that the world's own file names;
  and the firmware that each board's microcontroller names and the netlist
  that each of its logic parts names, from the board file's folder, read as
  the board view reads them, 4 MiB and 16 MiB at most. They are read when the
  run starts and followed on disk from then until Stop. Run is a state of the
  view: when a run cannot begin with what the files hold, the strip says why
  in a line shown whole, the control stays Stop, and the run starts with the
  next change of any of them. A firmware that is not there is said as the
  board view says it, naming the board's object and its part ("The firmware
  conveyor.hex of "pcb.U1" cannot be read: there is no such file."); what the
  worker cannot run is said in the command's words, from the one place that
  has them.
- *Where it runs.* In the window's worker that builds and runs boards, with
  the runner the command uses, advanced in the slices, the pieces, and the
  catching up of a board's run in its view, at most two seconds behind. A
  world that has caught up rests until it is next looked at, and no longer
  than the 8 ms a board rests: resting a board's while, it was told what
  moved at every other look, some 43 times a second where 60 were meant. The
  window hands the worker the world as it read it for the world it shows, at
  the values its joints start from, and for each board of the
  world's own file the text of its file with the files it shares sizes with,
  the bytes of its firmware, and the text of each netlist; the worker reads
  each board with the library of footprints, as the command reads it. So the
  world that runs is the world that is drawn, read once, and the worker's
  bundle holds no reader of world files ([speed](#speed)). A press, a
  release, a text, a joint set by hand, and Stop are heard between two
  slices.
- *What the worker tells.* At most 60 times a second: the time and how far
  behind; the values of the joints that a drive moves, those that changed;
  the lights whose strength changed, each board's looked at at most 30 times
  a second, so that a light has the strength the board view gives it; the
  text each serial line sent; the findings, the world's and each board's;
  and the numbers of the run that changed. The time at least ten times a
  second. The joints are what moves, and a move told 30 times a second
  steps on a screen of 60 or 120 frames; the view draws at most once a
  frame, however often it is told.
- *The start.* The run starts the joints where the view has them when Run is
  pressed: where a preview moved them, and else where the file has them. A
  machine keeps the place of its parts when its board is reset or flashed,
  and so does its twin: a person who set a knob or moved a carriage sees the
  firmware start from there. After Stop the world stands where the run left
  it, and Run goes on from there; Reset or Escape puts it back as the file
  has it first. A new start, on a change of a file, puts the joints that a
  drive moves back where they stood when Run was pressed, and leaves those
  that no drive moves where the person left them, so that an agent's next
  firmware runs the machine from the same set-up. The command starts where
  the file or `set` has the joints: a run in the view from the file's values,
  with presses at the same times, is the command's run.
- *The pose.* The values the worker tells are set into the values of the
  joints (D181) all at once, joints without ends among them, and the pose is
  worked out once for the next frame and drawn then, by the placements alone.
  Where a value changes the steps of an object, a size, that object is moved
  by its placement alone with the body that was built while the world runs,
  and the strip says so in one quiet line
  (`belt: drawn as it was built, moved by its place alone while the world
  runs`). After Stop the preview is built as any preview is (D181). A build
  takes the worker of worlds tens of milliseconds and more, and the joints
  change many times a second: built, the world would show late and later,
  while the placements show in every frame what the run does, and nothing of
  the run depends on a body, since a sense is a condition of joints.
- *What shares space while it runs.* The worker of worlds is asked what
  shares space at a pose that has stood still for a tenth of a second: while
  the joints move, the answer for one pose would come when another is shown,
  and is never drawn. A machine that stops with one part in another shows
  the space they share.
- *The joints while it runs.* The slider of a joint that a drive moves shows
  the run's value, takes no drag and no key, and has no Write and no Reset:
  the run moves it. The slider of a joint that no drive moves is the
  person's hand, as without a run: a drag sets the joint in the run at once,
  as a hand turns a knob or opens a lid, and what senses it reads it from
  then on; Write writes it, and the run starts again with the changed file,
  as on any change. While the world runs, Escape does not put the joints
  back, since the run holds them: it clears a selection, and with none closes
  Card Detail, which ends the run. After Stop the joints are a preview like
  any, for Write, Reset, and Escape.
- *A control.* An object named in `controls` of the world's own file. The
  main button going down on its body, where the body is shown (a press
  passes what is hidden and what is seen through, as a click does), presses
  its board's part while the world runs; letting go of the button, wherever
  the pointer is then, lets it go, and so does a drag that is taken away. A
  pointer that leaves the body holds it still: a control on a part that
  moves would slip from under a pointer that stands still. The press turns
  nothing and selects nothing. The pointer shows a hand over a control while
  the world runs. A held control is drawn at 0.7 of its colour, as a key
  pressed in stands in its own shadow: the file does not say which way a
  control moves when it is pressed, a move along the line of sight shows
  nothing in a parallel view, and the shadow shows on every colour but
  black. The button is down on the board for as long as the pointer held
  it, as in the board view. While nothing runs, a click on a control selects
  it, as it selects every object. The keyboard presses no control, as it
  presses no button of a board.
- *A light.* A part of a board of the world whose model is `led`, while the
  board's run lights it, and every object that shows it
  ([lights](#lights)). The faces of the board's body that are the part's
  (whose names begin with the part's name, `D1.end` and `D1.side.1`) are
  drawn in the warm white of the board view's light, at the light's
  strength, and not shaded by the light of the view, since they give light;
  and a glow stands around the middle of the part's body, facing the eye, of
  twice its reach and never less than 12 pixels, at the light's strength. The
  glow is drawn over what stands around the light while the middle of the
  light is seen from the eye, as the glow of a light spreads in an eye or a
  camera, and not at all while something hides it: the view's own pointing
  says which, asked again when the lights, the look, or what is hidden, seen
  through, or cut change, and while the bodies only move, at most ten times a
  second, since a pick for each light at each picture costs a large world its
  pictures. Drawn among the bodies, the glow was cut in a straight line by the
  face the light stands on. The strength is the board view's: the share of
  the board's time the light was on since the worker last looked. An
  object that shows the light is drawn lit as the part is, with the same
  strength, over all its faces: in its own colour at its full brightness,
  which a lamp of that colour gives, and not in the warm white of the board,
  with a glow of that colour; a black object gives the warm white. A light
  whose part has no `height` and that no object shows is drawn nowhere:
  while the world runs, the strip has one quiet line for each board with
  such lights (`pcb: D1 has no body, and is not drawn lit: give it a
  height`). A light of a hidden object is not drawn. Stop puts every light
  out.
- *The serial text.* For each board of the world whose microcontroller has
  a serial port, an entry of the strip, after its lines, for the first port
  from the start of the run, and for each other port once it sent, in the
  order of the boards and of the ports first sending: the board's object, the
  pin it sends on, and its speed (`pcb: U1.PD1, 9615 baud`, without the speed
  before it sent); the text as the board view shows it, the newest 8,000
  characters in six lines of room, which scroll and stay at their end as the
  text grows unless they were scrolled up, and which can be selected; and
  under it a field, `Send to U1.PD0`, which names the port's receiving pin.
  Enter sends what the field holds, with a line feed after it, to that port,
  and empties the field: a line of G-code and a command of most firmware end
  so. The arrow keys up and down put the lines sent before in this run back
  in the field, as a terminal does. A character whose code is above 255 is
  not sent, since each character is a byte: the field says so under it and
  keeps the text. Escape in the field gives the keyboard to the world. The
  fields are there while the world runs; after Stop the text stays and the
  fields go. What a person sends is not shown in the text, which is what the
  board sends.
- *Findings.* Each finding of the run is a line of the strip, after those of
  what did not build and of the space objects share: the world's own as the
  report words them, which name the actuator (`pcb.J2`), and each board's
  after its object's name (`pcb: …`). A click on a line selects the board's
  object. A board whose microcontroller has no supply is a line, `no power`
  at its supply pin, and does not run; the other boards and the world run.
  The lines that say which outputs of a board's logic are not known are the
  board view's alone. With a new start the lines of the run before go; after
  Stop they stay until the next Run, or until the world is built again.
- *The numbers of the run.* At the top of the panel, while the world runs,
  under the heading "Run": each sense by its part with what it holds
  (`closed` or `open`, a wiper's place from 0 to 1, an encoder's cycles),
  each joint without ends with its value, and each DC motor's speed
  (`192.7 rpm`), in that order and each in the order of the file. They are
  the rows of one list that the worker tells as each row changes, to the
  figures it shows: what a run says that has no other place in the view is a
  row of it, as a body's temperature will be once a run knows heat. Stop
  takes the list away.
- *The time.* As the board view's: in seconds to a tenth (`12.3 s`), from a
  minute on in minutes (`1:02.3`), with how far behind it is while that is a
  tenth of a second or more (`12.3 s, 0.4 s behind`), at most two seconds.
- *A new start.* A change of the world file, of a file it uses, or of a
  board file starts the run again once the world is built; a change of a
  firmware or a netlist, a tenth of a second after the last change. The
  world's time starts at 0, the joints that a drive moves go back where they
  stood at Run, and the text and the findings of the run before go. A world
  file with an error takes the place of the view as without a run, and the
  run starts again with the file that builds.
- *What ends a run.* Stop, closing the view, another view shown in its place,
  a new start, the worker ending, and an error of the engine. Each takes the
  run out of the worker, or goes with the worker, and leaves no timer. When
  the worker ends or the engine fails, the strip says so and the control is
  Run again. Stop lets go of a held control, puts the lights out, and takes
  the time and the numbers of the run away; the world stays where the run
  left it, as a preview.
- *What agents see.* Nothing of a run is recorded for agents: the selection
  is what it is without a run, its point moved back with its object to where
  the file has it, as in any preview.

## The command for agents

`basehalf --world` takes a form that runs a world:

```
basehalf --world '{"run": "conveyor.world.json", "for": 5,
                   "press": [{ "part": "startButton", "at": 0.5, "for": 0.1 }]}'
```

- `run` reads the world and the boards it holds, runs it for `for` seconds of
  its own time (1 when left out, at most 60), and prints the report.
- `press` presses controls: each with `part`, a board's button as `pcb.SW1`
  or a control's object, `at`, and `for`, in seconds.
- `serial` sends text to a board's serial input: `[{ "board": "pcb", "at":
  0.2, "text": "go\n" }]`; `board` may be left out where one board of the
  world has a serial port.
- `set` gives parameters of the world other numbers for this run, a joint's
  start among them, as it does for `check`; `ambient` is the air around every
  board, as for a board's run.
- `every` is the time between two samples of a joint in the report, in
  seconds: a whole number of milliseconds, 0.1 unless given. A run of more
  than 200 samples takes them further apart, so that a joint has 201 at most.
- The command reads each board file from the folder of the world file, its
  firmware and netlists from the board file's folder, and the files they
  share sizes with and their footprint files, as the other forms do. It
  builds no solid: a run is of the joints and the circuits, and whether parts
  share space is what `check` says.
- A request that cannot be run is refused in words that say what is wrong
  and what there is: a world without a board, a drive whose part is no
  actuator, a sense whose part is not the sense's model, a control whose part
  is no button, a press of something that is neither a control nor a button,
  a board whose microcontroller names no firmware, a firmware or a netlist
  that cannot be read, an error of a board file, and text for a board
  without a serial port.
- It exits with 0 when the world ran and nothing was found, by the world or
  by any board, and with 1 otherwise.

```json
{
  "ok": true,
  "ran": 5,
  "every": 0.1,
  "joints": {
    "belt": { "start": 0, "end": 4180.37, "least": 0, "most": 4180.37, "travel": 4180.37,
      "moves": [{ "from": 0.500063, "to": 5, "start": 0, "end": 4180.37 }], "samples": [0, 0, 0, 0, 0, 0, 2.47, 13.6, "…"] },
    "box": { "start": 0, "end": 300, "least": 0, "most": 300, "travel": 300,
      "moves": [{ "from": 0.500063, "to": 2.79, "start": 0, "end": 300 }],
      "ends": [{ "at": 0, "end": 0, "left": 0.500063 }, { "at": 2.79, "end": 300 }], "samples": ["…"] }
  },
  "senses": { "pcb.SW2": { "is": "closed", "closed": [[2.75, 5]], "times": 1 } },
  "presses": [{ "part": "pcb.SW1", "at": 0.5, "changed": true }],
  "boards": { "pcb": { "ok": true, "ran": 5, "actuators": { "M1": { "is": "motor", "turns": 104.509, "rpm": 198.7, "…": "…" } }, "…": "…" } },
  "findings": [],
  "notModelled": "…"
}
```

- `every` is the time between two samples; `joints` has each joint the
  world's drives and senses name, in the order of the file's parameters:
  - `start` and `end`, its value at the start and at the end; `least` and
    `most`, the lowest and the highest it took; `travel`, how far it went,
    forth and back together;
  - `moves`, each stretch in which it moved one way without standing still
    for 10 ms: when it began and ended to a millionth of a second, and its
    value at each;
  - `ends`, for a joint with a range, each time it came to an end, with the
    end, and when it `left` it, where it did;
  - `samples`, its value at 0, `every`, twice `every`, and so on, to the end.
  A value is given to a millionth of its unit.
- `senses` has each sense by its part: a `closed` one with the spans it was
  closed and how many `times` it closed; a `wiper` with its `start`, `end`,
  `least`, and `most`; an encoder's `cycles` with its value at the `end` and
  how many `edges` its two contacts made.
- `presses` has each press of the request by its board's part, and whether a
  net of that board changed its level at the moment of it.
- `boards` has each board's report by the name of its object, as `basehalf
  --board` with `run` gives it, with `actuators`
  ([in a board's report](#in-a-boards-report)).
- `findings` has the world's own, `stalled` and `lost steps`, each with
  `where` (the actuator, as `pcb.M1`), `at`, and its message. A board's own
  findings are in its report.
- `ok` is that the world found nothing and every board's report is `ok`.
- `notModelled`: "What moves has no mass, force, or friction: a motor turns
  at the speed its voltage and its time constant give, a joint stops at its
  ends, and a drive slips only where it says so. A sense is a condition of
  joints, not of bodies that touch. The heat of motors and drivers, a
  stepper's coils and its torque, and wires between boards are not modelled."
- No list is longer than 200 entries; beyond that the report gives the
  count, as a board's does.

### In a board's report

A board with an actuator, run by `basehalf --board` with `run` or in a
world, has `actuators` in its report, by their parts. Alone, a board's
actuators are free: no joint holds them.

- A motor: `turns`, how far it turned, forward less back; `rpm`, its speed at
  the end; `most`, its fastest, as `rpm` with its time `at`; `turning`, the
  spans it turned faster than a hundredth of its `rpm`; and in a world
  `stalls`, the spans it was held against an end while driven, where pushes
  less than 10 ms apart, as the pulses of a wave that coasts between them,
  are one span.
- A stepper: `microsteps`, the last it stepped by; `steps`, with `forward`
  and `back`, the microsteps it moved; `turns`; `fastest`, the most steps in
  a second, by the shortest time between two steps, with its time `at`;
  `ignored`, the rising edges of `STEP` that moved nothing because the driver
  was not enabled or had no power; and in a world `lost`, the steps it lost
  at a joint's end.
- A servo: `angle`, where it stands at the end; `pulses`, how many commands it
  took, and `width`, the last; and in a world `stalls`.
- A motor of a board whose currents are not worked out has a `note` that says
  it stood still for want of them.
- A bridge, a stepper, a servo, a MOSFET, a potentiometer, a motor, and an
  encoder are parts of `currents` as every part with a model is: the most
  current each carried, with its time.

## What does not change

- A world without `drives`, `senses`, and `controls` checks, pictures,
  exports, and builds as before, byte for byte, and so does one with them:
  `check`, `picture`, and `export` read them and leave them out.
- A board without the new models checks, pictures, exports, and runs as
  before, byte for byte.

## The engine and where it is

- The models of the actuators, the circuit's part of them, and the run of a
  world are BaseHalf's own code, with no library, in
  `platform/basehalfBoards/common/`, beside the run of a board: the engine of
  worlds imports nothing of boards
  ([code organization](../harness/code-organization.md)), and a world runs
  through its boards. The world file's drives, senses, and controls are read
  by the reader of worlds, which knows no board.
- The runner imports nothing of Node and nothing of the window. The board
  worker's bundle holds it, with what that worker does with a run of a
  world (`workbench/basehalf/boards/common/basehalfWorldRuns.ts`), and no
  reader of world files: the window hands it the world as read
  ([speed](#speed)).
- What a run of a world reads of each board, and the words of what is wrong
  with it, are one module, `platform/basehalfBoards/common/basehalfWorldRunBoards.ts`,
  which the command and the worker both take.
- The command is `platform/basehalfWorlds/node/`'s, beside the other forms;
  it loads the libraries of boards for the boards' footprints and their chip,
  and not the kernel.

## Speed

Measured on 2026-11-30 on one machine, in Node, through the runner and the
engine's chip, each the median of five runs of 10 s of the run's time, while
other work ran on the machine (a load of 3 to 4):

| What runs | The machine's time for 10 s | Share of real time |
| --- | --- | --- |
| A board whose ATmega328P at 16 MHz steps a stepper at 10 kHz the whole time, its currents worked out | 4.56 s | 0.46 |
| The same with `STEP` watched, which takes the circuit's whole way at each edge | 5.85 s | 0.59 |
| That board in its world, its joint driven into its end | 4.63 s | 0.46 |
| A conveyor whose motor a bridge drives by a wave of 976 Hz, in its world | 1.86 s | 0.19 |
| Two boards in one world: the conveyor and the axis | 6.71 s | 0.67 |
| The axis's chip and firmware on a board with no stepper | 4.31 s | 0.43 |

- The chip is most of it. A stepper at 10 kHz costs some 6% beyond the same
  chip and firmware without it (2% in a measure an hour before), since an
  edge of `STEP` changes no level that another part reads and leaves the
  currents as they are; its world costs about 2% more. Two boards take
  about what the two take apart, 6.71 s against 4.63 and 1.86 s.
- So the runner keeps ahead of real time with each, as the window's worker
  needs to play it in step with real time.
- The board worker's bundle is 218,077 bytes, where it was 198,866 before
  this part: it holds the models of the actuators, which the run of a board
  takes. Built with the runner of a world too, it is 228,044 bytes, and with
  the reader of worlds as well, 259,472. The world worker's bundle is
  139,532 bytes, where it was 136,895: its reader reads drives, senses, and
  controls.

### In the window

Measured on 2026-11-30 in a real window of 1440 by 900 points on a screen
of 120 frames a second, on one machine while other work ran on it (a load
average of 8 to 14), each over a stretch in which the world moved, with the
panel beside the world, as the code of D184 stands:

| What runs | Pictures a second while it moves | Behind real time, most (middle) | A pose in the window |
| --- | --- | --- | --- |
| The conveyor of D184's hand check: an ATmega328P at 16 MHz, a bridge driven by a wave of 976 Hz, a DC motor, an end switch, two lights and two lamps of the world | 53.9 | 0.006 s (0.004 s) | 0.3 to 0.5 ms |
| A printer's axis whose ATmega328P homes it with a stepper at 10 kHz | 47.2 | 0.012 s (0.010 s) | 0.2 ms |
| An axis on an ATmega2560 at 16 MHz that takes G-code at 115,200 baud, homed (3.8 kHz) and moved (7.3 kHz) | 46.0 and 45.4 | 0.005 s (0.002 s and 0.003 s) | 0.2 ms |

- The screen drew its 120 frames a second throughout, none of them later
  than 10.4 ms after the one before: the window keeps up, and the run keeps
  up with real time. A picture is drawn for each time the worker tells the
  window what moved, at most 60 times a second; what is left of the 60 is
  the timers of the worker, which a machine under load fires late.
- The first measure of the conveyor drew 43.2 pictures a second: a world
  that had caught up rested the 8 ms of a board, and was looked at every
  other time. Resting until the next look, it drew 49.4, at a load average
  of 19 to 22, when each light was also asked at each picture whether it is
  seen; the axes drew 48.0 and 44.8 then, the stepper's at most 0.016 s
  behind.
- The board worker's bundle is 236,263 bytes with the run of a world, where
  it was 219,728 at the start of D184, and holds no reader of world files.
  The world worker's bundle grew by 761 bytes, to 184,754, for `lights`.

## Limits

- 60 seconds of a run in the command, as for a board.
- A sense is a condition of joints. A joint's motion has no mass and no force:
  a DC motor is unloaded but at the end of a joint that does not slip.
- A stepper follows every step and loses steps only at an end. A servo moves
  at its one speed.
- A joint's move ends where it stands still for 10 ms, and pushes of a stall
  less than 10 ms apart are one stall: a motor driven by a wave slower than
  100 Hz against an end has a stall in each pulse.
- A switch that a DC motor's or a servo's joint closes changes at the moment
  that motion is followed: at a change of the board's circuit, or within a
  millisecond. One that a stepper's joint closes changes at the step.
- Two boards meet only through the world, a step of a millisecond late at
  most from a board that runs after another.
- The drives and senses are those of the world that is run, and the boards
  those of its own file: a board in a world that the world uses as an object
  does not run.
- In the world view: a control is pressed with the pointer, and the keyboard
  presses none; a port of a microcontroller other than its first is sent to
  once it has sent; a light whose part has no `height` is drawn nowhere; and
  while the world runs, an object whose steps change with the joints is
  moved by its placement alone.

## Acceptance criteria

1. A world file with `drives`, `senses`, `controls`, and `lights` reads, and
   each error of them is an error of the file at its place: a part not
   written as an object and a part, an object that is no board, a joint that
   is no parameter of the file, a joint driven twice, a `per` of 0, a sense
   with none or two of its forms, a condition without a comparison, an
   expression that names no parameter, a part sensed twice, an object that
   is a control twice, an object that shows a light twice; and a run refuses
   a light whose part is no light.
2. A board file with each new model reads, with the defaults of the table,
   and each wrong field is an error of the file at the field.
3. The models alone, worked by hand: a motor with the defaults turns at
   200 rpm on 6 V and 88.9 rpm on 3 V, carries 0.1 A turning and 1 A held,
   and gains 63% of the way in 0.05 s; through a bridge of 0.18 ohms a switch
   it draws 0.943 A held and turns at 198.7 rpm. A stepper moves a microstep
   at each rising edge of `STEP`, in `DIR`, by the A4988's table of its `MS`
   pins, and none while `EN` is high. A servo given 1,472 microseconds goes
   to 90 degrees, at 600 degrees a second. The bridge follows its truth table.
4. With a microcontroller played by a script: a press of a button makes the
   bridge drive the motor and the joint move; a joint that reaches a switch
   closes it, and the chip reads it closed from that moment; a carriage driven
   into its end stalls its motor, which draws its stall current, and is
   `stalled`; a stepper driven into its end loses steps, and is `lost steps`;
   a box against its end plate stays at its end while its belt runs on, and
   nothing is found.
5. Through the command, with firmware a compiler wrote for an ATmega328P: a
   conveyor whose button starts its motor through a bridge, driven by a wave,
   moves its belt and its box until the box reaches the switch at the end,
   where the firmware stops the motor; with that switch where the box never
   comes, the box stays at its end plate while the belt runs on, and nothing
   is found, and a belt with ends of its own stalls the motor there, one
   stall under the wave, with its stall current; a printer's axis homed by a
   stepper at 10 kHz to its switch and then moved away, and driven past its
   end, where it loses steps; a servo that a knob's potentiometer turns.
6. The same request gives the same report, byte for byte, and a runner
   advanced in one piece or in many reports the same.
7. A world without the new fields checks, pictures, and exports as before,
   and a board without the new models runs as before, byte for byte.
8. A board with a stepper stepped at 10 kHz, its currents worked out, runs
   faster than real time in Node, and so does a world of two boards.
9. The runner sets a joint that no drive moves at once, within its range,
   and works out the senses that read it again; it does not set a joint that
   a drive moves.
10. The window's worker, with a microcontroller played by a script and its
    clock and timers played by a test: a run of a world starts and says its
    boards, the joints a drive moves, and its numbers; its time follows real
    time in slices; the window is told only what changed, at most 60 times a
    second, and the time at least ten times a second; a press of a control by
    its object moves the joints and a release stops them, the button down for
    as long as it was held; text reaches the port it is sent to; a joint set
    by hand moves what senses it; Stop leaves no timer; and what cannot begin
    is said in the command's words.
11. The view, without a graphics context: Run is there for a world that can
    run and not for one that cannot; a frame poses the bodies by the values
    told, in the next frame; while the world runs, the slider of a joint a
    drive moves takes no drag and has no Write, and a drag of another sets
    its joint in the run; a press on a control's body presses its part,
    selects nothing, draws it darker, and letting go anywhere lets it go; a
    light told lit is drawn on its faces with its glow, and an object that
    shows it is drawn lit in its own colour; the serial text
    shows with its field, and Enter sends the text with a line feed; a
    finding is a line that selects its board; Stop leaves the preview, which
    Escape puts back; and a change of the firmware starts the run again, the
    joints a drive moves back where they stood at Run.
12. In a window: a conveyor with compiled firmware runs in its view; its
    start control pressed in 3D moves the belt; the parcel closes the end
    switch; the firmware stops the motor and lights its lamp, which is drawn
    lit; and every file keeps its bytes.
13. In a window, measured: the frames a second and how far the run is
    behind real time, for a conveyor, a stepper axis stepped at 10 kHz, and
    an axis on an ATmega2560 that takes G-code over its serial port.

## Verification

- Unit tests of the readers: criteria 1 and 2, with the lights of D184.
- Unit tests of the models alone: criterion 3.
- Unit tests of the run with a microcontroller played by a script: criterion
  4, and a runner advanced in pieces, pressed and sent text between: 6.
- A test of the command with the engine's microcontroller and three firmwares
  that `arduino-cli` 1.5.1 compiled with the AVR core 1.8.8, kept as the lines
  of their HEX files with their sources beside them: criteria 5 and 6. The
  knob's firmware makes its servo's pulses with timer 1, as the Servo library
  would: that library is not among the core's own (EEPROM, HID, SPI,
  SoftwareSerial, Wire), and none was installed.
- The tests of worlds and of boards from before, which pass with no
  expectation changed but three that list what there is (the models a
  board's part may have, the fields of a world file, and the forms of
  `basehalf --world`), which now name the new ones: criterion 7.
- A measure of the runner: criterion 8, with the numbers in D182.
- A unit test of the runner set by hand: criterion 9.
- Unit tests of the worker's side of a run of a world, with its clock played
  (`workbench/basehalf/boards/test/common/basehalfWorldRuns.test.ts`):
  criterion 10.
- Tests of the world view with a run service and a scene of the tests
  (`workbench/basehalf/worlds/test/browser/basehalfWorldViewRun.test.ts`):
  criterion 11.
- A step of the smoke's suite `worlds`, `world-runs-and-its-control-is-pressed`,
  with a conveyor whose firmware the Arduino command line built: criterion
  12.
- A hand check in a real window, with screenshots, and its measures in
  [speed](#speed): criterion 13.

## Unresolved

- The figures of the actuators were read from no data sheet. Each is to be
  held against a maker's document before a release relies on it: the
  motor's, the bridge's against the DRV8833's, the stepper driver's current,
  the servo's against the SG90's, and the MOSFET's.
- A motor that slows under a load: the masses and the friction of what it
  drives, from the world's bodies, which have densities.
- A sense of bodies that touch, which needs the kernel at each moment of a
  run, or at least where a joint crosses a place that a check found.
- A control pressed by the keyboard, and the shape of a control as it is
  pressed in, which the file would have to say.
- While the world runs, the body of an object whose steps change with the
  joints, which is moved by its place alone.
