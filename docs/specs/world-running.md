# Running a world

Status: Draft (2026-11-30; the first part: joints, actuators on a board,
drives, senses, controls, the run of a world as a runner, and the command.
The world view plays a run in a later part.)
Decisions: [D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30)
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
  presses or turns; and which object of the world is a button a person
  presses.
- A board file says what a motor, a motor driver, a stepper with its driver,
  a hobby servo, and a switching transistor are, with their rated figures.
- An agent runs a world with its boards and their firmware from a command,
  without a window and without a network, and reads what each joint, each
  actuator, each sense, and each board did, and what cannot be right.
- The same files and request give the same report.
- The run is a runner that the window will advance in step with real time,
  as it advances a board's.

## Non-goals

Meant, each with its own part of this specification first:

- The world view playing a run: Run and Stop in the world view, the bodies
  posed from the joints' values in each frame, a control pressed with the
  pointer, the lights of a board drawn lit in the world, and the findings in
  the strip ([what the view does next](#what-the-view-does-next)).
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
  presses it with the pointer in a later part.
- A part that a person presses and a sense closes is pressed while either
  holds it.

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
- At any moment it says the joints' values, by their names, together, which
  is what poses the world's bodies; each board's lights, serial text, and
  runner; each actuator's motion; each sense's state; and the findings.
- `report()` ends it and says what the run did.

### What the view does next

The next part plays a run in the world view, with this runner advanced by the
window's worker in step with real time, as a board's run is
([running a board, "A run in the board view"](board-running.md#a-run-in-the-board-view)):
Run and Stop in the view; in each frame, the bodies posed from the joints'
values, as the view poses them for a joint's slider (D181), without a build
where the joints only move them; a control pressed and held with the pointer;
the lights of a board in the world drawn lit; the time, how far it is behind,
the serial text, and the findings in the strip; and a new start when a file
of the run changes. The worker's bundle can hold the runner
([the engine and where it is](#the-engine-and-where-it-is)).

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
  worker's bundle can hold it: built with it, the bundle is the
  [size measured](#speed), and nothing in it needs Node.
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
  needs to play it in step with real time. It was not measured in the
  window, which plays it in a later part.
- The board worker's bundle is 218,077 bytes, where it was 198,866 before
  this part: it holds the models of the actuators, which the run of a board
  takes. Built with the runner of a world too, it is 228,044 bytes, and with
  the reader of worlds as well, 259,472. The world worker's bundle is
  139,532 bytes, where it was 136,895: its reader reads drives, senses, and
  controls.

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

## Acceptance criteria

1. A world file with `drives`, `senses`, and `controls` reads, and each error
   of them is an error of the file at its place: a part not written as an
   object and a part, an object that is no board, a joint that is no
   parameter of the file, a joint driven twice, a `per` of 0, a sense with
   none or two of its forms, a condition without a comparison, an expression
   that names no parameter, a part sensed twice, an object that is a control
   twice.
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

## Verification

- Unit tests of the readers: criteria 1 and 2.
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

## Unresolved

- The figures of the actuators were read from no data sheet. Each is to be
  held against a maker's document before a release relies on it: the
  motor's, the bridge's against the DRV8833's, the stepper driver's current,
  the servo's against the SG90's, and the MOSFET's.
- A motor that slows under a load: the masses and the friction of what it
  drives, from the world's bodies, which have densities.
- A sense of bodies that touch, which needs the kernel at each moment of a
  run, or at least where a joint crosses a place that a check found.
- Where the world view reads a world for its run: in the window, which hands
  the worker the world as read, or in the worker, whose bundle then holds the
  reader of worlds too, 31 KB more ([speed](#speed)).
- Whether a run in the view starts its joints where the view's sliders hold
  them (D181) or where the file has them; this part starts them where the
  file or the request's `set` has them.
