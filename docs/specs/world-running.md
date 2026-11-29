# Running a world

Status: Draft (2026-11-30; the first part: joints, actuators on a board,
drives, senses, controls, the run of a world as a runner, and the command;
the same day, the second part, D185: heat, with a heater, a thermistor, and
the body they are in, and a fan that cools it, and the trail a point of an
object leaves while a joint feeds. The world view plays a run in a later
part.)
Decisions: [D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30),
[D185](../decisions.md#d185--a-board-heats-a-body-that-its-thermistor-reads-and-its-fan-cools-and-a-world-records-the-trail-a-point-leaves-while-a-joint-feeds-new-2026-11-30)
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

A low-cost 3D printer needs one thing more than motors and switches: heat.
Its hot end and its bed are heated through a MOSFET, read back by
thermistors on pins the chip measures, and cooled by fans, and its firmware
holds a temperature. And what it made is the path of its nozzle while it fed
filament, which a person and an agent need to see. Before D185 a run had no
temperature that a part could follow, and a world kept no path of a point.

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
- A board file says what a heater and a thermistor are and which body each
  is in, with the body's heat capacity, its loss to the air, and the highest
  temperature it takes, and which fan cools it; an agent reads each body's
  temperature over the run, each heater's share of time on and the energy
  it used, and what was too hot ([heat](#heat)).
- A world file says which point of which object leaves a trail, and while
  what; an agent reads each trail's length, its box, its layers by height,
  and its path ([trails](#trails)).

## Non-goals

Meant, each with its own part of this specification first:

- The world view playing a run: Run and Stop in the world view, the bodies
  posed from the joints' values in each frame, a control pressed with the
  pointer, the lights of a board drawn lit in the world, the trails drawn as
  they grow, and the findings in the strip
  ([what the view does next](#what-the-view-does-next)).
- Senses by two bodies that touch: a part that presses a switch where it
  meets it, a light barrier that a body breaks. They need the kernel at each
  moment; a sense here is a condition of joints.
- Heat that flows from one body to another (a heat break between a hot end
  and its heat sink, a bed that warms the air of an enclosure), a body
  heated or read by two boards, and the heat of a motor or a driver.
- What a trail lays: the width and the height of the filament, its volume,
  and the solid it makes.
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

## Heat

A board may heat a body and read its temperature back: a heater that a
MOSFET switches, the body the heater is in, a thermistor in the same body
on a pin the chip measures, and a fan that cools the body. The firmware
holds the temperature, as it holds anything: the run gives the body the
heat the circuit puts into it and takes what it loses, and the chip reads
the divider of the thermistor as it reads any voltage
([running a board, "What the chip measures"](board-running.md#what-the-chip-measures)).

### Bodies

A board file may have `bodies`: each a body that the board's heaters heat,
its thermistors read, and its fans cool, by its name.

```json
"bodies": {
  "hotend": { "capacity": 13, "loss": 0.065, "most": 285 },
  "bed": { "capacity": 350, "loss": 1, "most": 110, "start": 55 }
}
```

- `capacity` is the heat that warms the body by a degree, in joules for a
  kelvin: its mass in grams times the heat of its material, 0.9 for
  aluminium, 0.38 for brass, 0.84 for glass. It is larger than 0.
- `loss` is the heat the body gives to the air for each degree it is warmer
  than the air, in watts for a kelvin: the power it needs to stay at a
  temperature, over that temperature less the air's. It is larger than 0.
- `most` is the highest temperature the body takes, in degrees Celsius,
  above which a part of it fails: a liner of PTFE, a glue, a plastic. A body
  without `most` is held to no temperature.
- `start` is the body's temperature at the start of a run, in degrees
  Celsius: the air's unless given. A run that is not about the heat-up
  starts a bed, which takes minutes to heat, where it is warm.
- The air is the run's, `ambient`: 25 °C unless the request gives another
  ([running a board, "The command for agents"](board-running.md#the-command-for-agents)).
- Each figure is a number or an expression of the file's parameters, as a
  resistor's `ohms` is, so `set` runs one file with another body. `most` and
  `start` are above −273.15. A body's name is a name as a part's is, and no
  part or hole of the board has it. A field a body does not have, a figure
  that is out of its range, and a body that is not an object are errors of
  the file at their place.
- None of these has a figure of its own: a block of a hot end and a bed
  differ by tens of times in each, and a typical figure would hide one the
  file forgot.
- **Where a body is.** A body is its board's: the board's heaters,
  thermistors, and fans name it, and a board runs its heat alone, with
  `basehalf --board`, as it does in a world. The object of a world that is
  the hot end is its shape; its heat is in the board file, beside the parts
  on the wires that lead to it, as a motor's model is.

### Heaters, thermistors, and fans

| `is` | Pins it needs | Fields | What it does |
| --- | --- | --- | --- |
| `heater` | pads 1 and 2 | `body`, the body it heats; its resistance, `ohms`, or `watts` at `volts`, the power it is made for at the voltage it is made for; its rating, `watts`, or the power `ohms` give at `volts` | a resistance that turns its power into the heat of its body: a heater cartridge, a bed |
| `thermistor` | pads 1 and 2 | `body`, the body it reads, or none for the air; `ohms`, its resistance at 25 °C, with `beta`, its B constant in kelvin; or `table`, its maker's resistances at temperatures | an NTC thermistor: a resistance that falls as its body warms |

- **A heater** is a resistance in the circuit, between its pads 1 and 2,
  and carries a level weakly in the levels of the circuit, as a resistor
  does. Where the currents are worked out
  ([running a board, "The currents of a run"](board-running.md#the-currents-of-a-run)),
  its power in a state is its current squared times its ohms, and that
  power heats its body for the time the run is in that state. So a MOSFET
  that the firmware switches heats the body while it conducts, and a wave
  on its gate heats it by the time of each of its states. On a board whose
  currents are not worked out, a heater gives no heat, and the report says
  why.
- A heater gives `ohms`, or `watts` and `volts`, the way a maker gives a
  cartridge: "12 V 40 W" is `"watts": 40, "volts": 12`, 3.6 ohms. Its
  rating is `watts`, or with `ohms` and `volts` the power of `volts` across
  `ohms`; with `ohms` alone it has none, and `currents` says so beside it.
  A heater that gives all three, or `watts` or `volts` alone, is an error
  of the file at the model. Its resistance does not change with its
  temperature.
- **A thermistor** is a resistance between its pads 1 and 2 that follows the
  temperature of the body it reads. By its beta, at *T* kelvin (*t* °C is
  *t* + 273.15 K) its resistance is `ohms` × e^(`beta` × (1/*T* − 1/298.15)):
  a thermistor of 100 kΩ and a beta of 3950 is 100 kΩ at 25 °C, 6.98 kΩ at
  100 °C, 2.00 kΩ at 150 °C, and 745 Ω at 200 °C. A beta that a maker
  gives between 25 °C and 50 °C, or 85 °C, is taken as the beta at every
  temperature. A `table` is the maker's list of temperatures and the
  resistances there, in the form `[[25, 100000], [100, 6975], [200, 745]]`:
  between two of its temperatures the logarithm of the resistance is a
  straight line
  against 1/*T*, which is the beta of those two points, and beyond its ends
  the line of its two last points goes on. A table has at least two points,
  its temperatures rising and its resistances falling; with `table`,
  neither `ohms` nor `beta` is given, and without it both are.
- A thermistor without `body` reads the air of the run: one that has come
  off its body, or one that measures the air.
- A thermistor carries a level weakly, as a resistor does. A pin the chip
  measures on its divider reads the voltage the currents put there
  ([what the chip measures](board-running.md#what-the-chip-measures)): with
  a pull-up of 4.7 kΩ from 5 V, the thermistor of 100 kΩ and 3950 above
  reads 978 of 1024 at 25 °C, 611 at 100 °C, and 140 at 200 °C.
- **The cost of a temperature that moves.** The circuit is worked out again
  where a thermistor's resistance has changed by more than a thousandth of
  what the circuit was last worked out with. On a divider that the chip
  reads against its own supply, a thousandth of the thermistor's resistance
  moves the reading by a quarter of a step at most: the reading *N* of
  1024 steps of a divider of a pull-up *R*p and a thermistor *R* moves by
  1024 × *R* × *R*p / (*R* + *R*p)² for each change of the logarithm of
  *R*, at most 256 where *R* is *R*p, and a thousandth of that is 0.26 of a
  step. Read against 1.1 V from a divider of 5 V, where it reads below 1023,
  it is 0.8 of a step at most. A thermistor of 100 kΩ and a beta of 3950
  that warms from 25 °C to 200 °C is worked out again 4,902 times at most on
  the way, the logarithm of its resistance falling by 4.9 and by more than
  a thousandth between two workings out: in a hot end of 13 J/K heated by
  38.9 W, 4,714 times, a solve of the circuit for each.
- **A fan that cools.** A `motor` may cool a body: `cools` names the body,
  and `loss` is what the fan adds to the body's loss at its `rpm`, in watts
  for a kelvin. It adds that in proportion to its speed, half of it at half
  its speed and none while it stands: `"cools": "hotend", "loss": 0.05`. A
  fan is a motor of the table above with its own figures: a fan of 12 V
  draws a tenth of an ampere or so and comes to its speed in about a
  second, which its `seconds` say. It is switched by a MOSFET, and its
  speed follows a wave on the gate as any motor's does. `loss` without `cools`, `cools` without
  `loss`, and a body that is none of the board's are errors of the file.
- A heater or a fan whose body is none of the board's, and a thermistor's
  `body` that is none, are errors of the file at the model's `body` or
  `cools`, with the bodies there are.

### How a body follows time

At each moment that a motor's speed is followed, at each change of the
board's circuit and at the end of each step of a millisecond
([the run](#the-run)), each body is followed from the moment before. Over
that time its heaters gave the power *P* of the state the circuit was in,
and it lost *G*, its `loss` and that of its fans at their speed over that
time; with both as they were, it goes from *T*0 the way of the closed form

*T*(*t*) = *T*∞ + (*T*0 − *T*∞) × e^(−*t* × *G* / *C*), with *T*∞ = *T*air + *P* / *G*,

where *C* is its `capacity`: it comes 63% of the way to *T*∞ in *C* / *G*
seconds. That is exact for each span, so a wave on a heater's gate heats
it by each of its states, and a run is the same however it is advanced.

- Worked by hand: a body of 13 J/K and 0.065 W/K, heated from 25 °C by a
  cartridge of 12 V and 40 W through a MOSFET of 0.05 ohms, has 38.9 W:
  it would come to 623.6 °C, with a time constant of 200 s, and reaches
  200 °C after 69.2 s. Holding 200 °C takes 11.4 W, 29% of the time on.
- After its body is followed, each thermistor of it takes its resistance at
  the new temperature, which the circuit is worked out with when it has
  changed by more than a thousandth ([above](#heaters-thermistors-and-fans)).
- A body's temperature is one, the same through all of it, and a
  thermistor reads it at once, with no lag of its own and no heat of its
  own current.

### What is found

- **`too hot`**, at the body: its temperature passed its `most`, at the
  moment worked out within the span it passed it in, by the closed form.
  The message gives the body, its `most`, the time, the power its heaters
  gave it then and the temperature that would hold it at, and what reads
  it: the thermistors of the body, or that none does, and the fix. The hot
  end of the worked example above, its heater left on, says: "hotend is
  above 285 °C, the most it takes, from 113.944502 s: its heater J5 gives
  it 38.9 W, which would hold it at 624 °C. The thermistor J6 reads it.
  Firmware that switches the heater off below 285 °C keeps it there." A
  body that no thermistor reads says so in place of the thermistor: "No
  thermistor reads it, so the firmware cannot tell its temperature: a
  thermistor whose "body" is "hotend", on a pin the chip measures, lets
  it." It is found once at each body, as every finding is at its place,
  and a body that starts above its `most` is found at 0.
- **`over rating`**, at a heater: a state in which it turns into heat more
  than its rating, as a resistor above its `watts` is: a cartridge of 12 V
  and 40 W on 24 V turns 160 W into heat while it is on. The fix is a heater
  made for its supply, or a lower supply.
- **What is not a finding.** A heater left on while its thermistor reads
  the air, as one that has come off its body, or another body: the run
  does not know what temperature a firmware means to hold, and finding that
  a thermistor does not follow its heater is the firmware's (what the
  firmware of printers calls the protection from thermal runaway). What the
  run finds is the body above its `most` when it gets there, and nothing of
  a body without `most`. A body that does not reach the temperature its
  firmware asks, for want of power, and a heater that is on all the time,
  are no findings: the report says how hot the body came and how long the
  heater was on.

### In a board's report: heat

A board with bodies, run by `basehalf --board` with `run` or in a world, has
`heat` in its report. The hot end of the tests, a block of 2 J/K held at
150 °C by its firmware for 12 s:

```json
"heat": {
  "every": 0.1,
  "bodies": { "hotend": { "start": 25, "end": 150.83, "least": 25, "most": 150.97, "at": 8.626713, "samples": [25, 26.93, 28.87, "…"] } },
  "heaters": { "J5": { "body": "hotend", "on": 0.687, "joules": 321 } }
}
```

- `every` is the time between two samples, in seconds: the world's, in a
  world, and in a run of a board alone the request's `every`, 0.1 unless
  given, further apart for a run of more than 20 s, so that a body has 201
  samples at most, as a joint has.
- `bodies` has each body by its name, in the order of the file: its `start`
  and `end`, the `least` and the `most` it was, with the time `at` it was
  `most` first, and `samples`, its temperature at 0, `every`, twice `every`,
  and so on. A temperature is given to a hundredth of a degree.
- `heaters` has each heater by its part: its `body`, `on`, the share of the
  run's time it carried a current, to a thousandth, and `joules`, the energy
  it turned into heat, to three figures. A heater's most current and power
  are in `currents`, as every part's are.
- A board whose currents are not worked out has a `note` in `heat`: "The
  currents of the board are not worked out, so its heaters gave no heat, and
  a pin on a thermistor read what the request gave it: the currents need a
  supply, and every resistor its ohms."
- The `notModelled` of a board with bodies ends with one more sentence: "A
  body has one temperature through all of it, which its thermistors read at
  once, and it gives its heat to the air alone."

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

## Trails

A point of an object may leave a trail while the world runs: the tip of a
nozzle while its extruder feeds filament, a pen while it is down, a glue
gun, a cutter. The run records the path of the point where the world's
placements put it at the joints' values, and the report says what the
trail is.

```json
"trails": [{ "object": "nozzle", "point": [0, 0, 0], "while": "e" }]
```

- `object` names an object of the world's own file. An object makes one
  trail at most.
- `point` is the point of the object, in its own coordinates: those its
  `at`, `rotate`, and `turn` move, `[0, 0, 0]` unless given. A nozzle whose
  tip is 30 mm below its origin is `[0, 0, -30]`. The point goes where the
  object's placement puts it at the joints' values, as the view poses the
  object for a joint's slider (D181): its `at`, `rotate`, and `turn` worked
  out again from the joints and from the parameters worked out from them.
- `while` says when the trail is made:
  - the name of a joint, for while it moves forward, the way its value
    grows: the filament an extruder feeds, a spindle that turns. The way of
    the point from one forward move of the joint to the next is the trail
    where the two are 10 ms apart or less; a pause of more than 10 ms, or a
    move back, as a retraction, ends a stretch of it, as a joint's `moves`
    end ([the report](#the-command-for-agents)). The way after the last
    forward move of a stretch is not the trail: it is the travel to where
    the next begins.
  - a condition of the joints, written as a sense's `closed` is, for while
    it holds: a pen that is down on the paper at 0, `"pen <= 0"`. A stretch
    begins where it begins to hold and ends where it last held; the point
    is followed wherever the joints take it while it holds, so a pen lifted
    through a band of `"pen <= 1"` draws a piece of 1 mm up and down.
- **Each stretch is a polyline** of the path. The path keeps a point where
  the way turns, and every point of the way is within 0.05 mm of the
  polyline that is kept: the rule of Douglas and Peucker, on pieces of
  4,096 points of a long stretch, with a point where two pieces meet left
  out where it lies on the line between its neighbours. So the steps of a
  stepper finer than that are smoothed out of the path, as the mechanics
  smooth them (a sixteenth step of an axis on a belt of 40 mm a turn is
  0.0125 mm), and a straight line is two points: a diagonal of 20 mm each
  way, its steps of x and y in turn, is 28.284 mm, where the steps' own way
  is 40 mm. A stretch in which the point does not move, as filament fed
  while the nozzle stands, is a polyline of one point.
- The trail's length is the length of the polylines kept; its box is that
  of every point of its way.
- **Layers.** A layer is the trail at one height: the pieces of its
  polylines whose two ends are at one height `z` to a thousandth of a
  millimetre, by that height. A piece that rises or falls is in none, as a
  path that climbs while it is made.
- The runner keeps the first 100,000 points of a trail's path, which the
  view draws; the length, the box, and the layers hold all of it.
- A trail is worked out again whenever a joint it reads moves: a joint of
  its object's placement, or one a parameter of the placement is worked out
  from, and the joint or the joints of its `while`. When one actuator moves
  several joints, the trail takes the point once, after all of them moved.
- An error of the file, each at its place: an object that is none of the
  file's, two trails of one object, a `point` that is no list of three
  numbers, a `while` that is neither a parameter of the file's own nor a
  condition, a condition that cannot be worked out, and a field the trail
  does not have. A trail whose joint no drive moves is never made, which is
  no error: its length is 0.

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
- **What follows time.** A DC motor's speed, a servo's angle, and a body's
  temperature are followed at each change of their board's circuit and at
  the end of each step: from one such moment to the next, the motor's speed
  follows the circuit as it was in that time, so a wave on a bridge's input
  drives a motor by each of its edges, and a body takes the heat of the
  state its heaters were in, with the loss of its fans at their speed then
  ([how a body follows time](#how-a-body-follows-time)). This is the one
  place where a part's state follows time; a thermistor takes its body's
  temperature there, as a sense's wiper is taken where its joint moves.
- **Trails.** A trail takes its point at the moment a joint it reads moves,
  after the senses of that moment ([trails](#trails)).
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
- At any moment it says each trail's path so far, the polylines kept with
  the stretch that is being made, its length, and whether it is being made
  now, which is what the view draws; and each board's runner says the
  temperature of each of its bodies now.
- `report()` ends it and says what the run did.

### What the view does next

The next part plays a run in the world view, with this runner advanced by the
window's worker in step with real time, as a board's run is
([running a board, "A run in the board view"](board-running.md#a-run-in-the-board-view)):
Run and Stop in the view; in each frame, the bodies posed from the joints'
values, as the view poses them for a joint's slider (D181), without a build
where the joints only move them; a control pressed and held with the pointer;
the lights of a board in the world drawn lit; each trail drawn as it grows,
from the runner's path so far; the time, how far it is behind,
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
  its own time (1 when left out, at most 600), and prints the report.
- `press` presses controls: each with `part`, a board's button as `pcb.SW1`
  or a control's object, `at`, and `for`, in seconds.
- `serial` sends text to a board's serial input: `[{ "board": "pcb", "at":
  0.2, "text": "go\n" }]`; `board` may be left out where one board of the
  world has a serial port.
- `set` gives parameters of the world other numbers for this run, a joint's
  start among them, as it does for `check`; `ambient` is the air around every
  board, as for a board's run.
- `every` is the time between two samples of a joint in the report, and of a
  body's temperature in the `heat` of a board's, in seconds: a whole number
  of milliseconds, 0.1 unless given. A run of more than 200 samples takes
  them further apart, so that a joint and a body have 201 at most.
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
- `trails` has each trail by its object, for a world with trails
  ([trails](#trails)):

  ```json
  "trails": { "nozzle": {
    "length": 160, "box": [[10, 10, 0.2], [30, 30, 0.4]],
    "layers": [{ "z": 0.2, "length": 80, "box": [[10, 10], [30, 30]] }, { "z": 0.4, "length": 80, "box": [[10, 10], [30, 30]] }],
    "path": { "within": 0.05, "polylines": [[[10, 10, 0.2], [30, 10, 0.2], [30, 30, 0.2], [10, 30, 0.2], [10, 10, 0.2]], [[10, 10, 0.4], "…"]] } } }
  ```

  - `length`, in the unit of the world, and `box`, its least and its most
    corner, which a trail that was never made has none of;
  - `layers`, by their height, the lowest first: each with its `z`, its
    `length`, and the `box` of its pieces in `x` and `y`; more than 200 are
    given as their count, as `moves` are;
  - `path`, its polylines, each a list of points, with no more than 1,000
    points in all: the path kept, `within` 0.05 mm of its way, where that
    fits, and otherwise the path drawn again by the same rule to the least
    of 0.1, 0.2, 0.4, 0.8, and 1.6 mm at which it fits, which `within` says.
    Where it does not fit at 1.6 mm, the first polylines that fit are given,
    and `more` says how many are left out.
  - a `note` where the runner kept only the first 100,000 points of the
    path.
  A length, a corner, a height, and a point are given to a thousandth of
  the world's unit.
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
  A world with trails adds: "A trail is the path of a point: what it lays,
  its width, its height, and the solid it makes, are not modelled."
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
  current each carried, with its time. So are a heater and a thermistor,
  with their power then, as a resistor's.
- A board with bodies has `heat` ([in a board's report: heat](#in-a-boards-report-heat));
  a fan is a motor of `actuators`.

## What does not change

- A world without `drives`, `senses`, `controls`, and `trails` checks,
  pictures, exports, and builds as before, byte for byte, and so does one
  with them: `check`, `picture`, and `export` read them and leave them out.
- A board without the new models checks, pictures, exports, and runs as
  before, byte for byte, and so does a board with `bodies`: `check`,
  `picture`, and `export` read them and leave them out.
- A run of a world without trails, and of a board without bodies, heaters,
  and thermistors, reports as before, byte for byte. A board command whose
  request has no `every` reports as before.

## The engine and where it is

- The models of the actuators, the circuit's part of them, and the run of a
  world are BaseHalf's own code, with no library, in
  `platform/basehalfBoards/common/`, beside the run of a board: the engine of
  worlds imports nothing of boards
  ([code organization](../harness/code-organization.md)), and a world runs
  through its boards. The world file's drives, senses, controls, and trails
  are read by the reader of worlds, which knows no board.
- The models of heat, the following of a body by its closed form, and what
  a run reports of it are BaseHalf's own code, with no library, in
  `platform/basehalfBoards/common/basehalfBoardHeat.ts`, which the
  actuators' one place of following time calls. The path a trail keeps, its
  layers, and its report know no board, and are the engine of worlds', in
  `platform/basehalfWorlds/common/basehalfWorldTrails.ts`, which the run of
  a world calls.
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

Heat and trails (D185), measured on 2026-11-30 on the same machine, in Node,
through the runner and the engine's chip, each the median of five, while
other worktrees' agents kept the machine busy (a load of 16 to 30):

| What runs | The run's time | The machine's | Share of real time |
| --- | --- | --- | --- |
| The hot end of the tests held at 150 °C by its firmware, its heater, thermistor, and fan turning | 10 s | 2.24 s | 0.22 |
| The same with a resistor in place of its fan | 10 s | 2.18 s | 0.22 |
| The same chip and firmware with resistors in place of its heater, thermistor, and fan: no heat | 10 s | 2.03 s | 0.20 |
| The printer's square of the tests, four steppers at 9 kHz, with its trail | 2 s | 0.327 s | 0.16 |
| The same world without its trail | 2 s | 0.308 s | 0.15 |
| The hot end through the command, its report with it | 600 s | 122.5 s | 0.20 |
| D182's axis, a stepper at 10 kHz, alone, and in its world | 10 s | 4.41 s and 4.84 s | 0.44 and 0.48 |
| D182's conveyor, a motor by a wave of 976 Hz, in its world | 10 s | 1.90 s | 0.19 |

- The chip is nine tenths of a run with heat: a profile of the hot end's run
  gave 90% of the time to the engine's chip and 6% to the board's own code,
  of which the following of the bodies, the thermistor's 4,714 workings out
  of the circuit on the way to 150 °C, and the levels at each step are most.
  Heat costs 7 to 10% beyond the same chip and firmware, the fan's motor 2
  to 3% more; a trail of four steppers 6%.
- A step of a millisecond where only time went on keeps the levels of the
  circuit as they were, and a state works each net's level out once, when it
  is first asked (D185): without them, the following of time at each step
  worked the levels out again, and the hot end took 2.27 s and 2.39 s with
  its fan.
- D182's runs measured on this code are as D182 measured them, within what
  the load of the machine moves them.
- The board worker's bundle is 231,588 bytes, where it was 219,728 before
  D185: it holds the models of heat. The world worker's bundle is 191,010
  bytes, where it was 183,993: its readers read trails, bodies, heaters,
  thermistors, and fans. The bundle of the engine's libraries is as before.

## Limits

- 600 seconds of a run in the command, as for a board: ten minutes, in
  which a hot end comes to 200 °C, a bed to 60 °C, and a small print is
  made. It was 60 before D185, which no heat-up of a bed fits in. A run of
  600 s takes some 2 to 7 minutes of the machine's, by what its chips do
  ([speed](#speed)); a run that is to begin with its bodies hot gives them
  their `start`, and its joints their place with `set`. The report of a
  long run stays as compact as that of a short one: a joint and a body have
  201 samples at most, every list 200 entries, a trail's path 1,000
  points, and a serial line its newest 100,000 characters, with `sent`,
  how many it sent, where it sent more
  ([running a board, "The command for agents"](board-running.md#the-command-for-agents)).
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
- A body has one temperature through all of it, and loses its heat to the
  air alone, by its `loss` and its fans': heat does not flow from one body to
  another, the air does not warm, and a body is one board's. A body's loss
  is in proportion to how much warmer than the air it is, which radiation,
  growing as the fourth power of its temperature, is not, so a figure of
  `loss` holds best near the temperature it was worked out at. A fan adds
  its loss in proportion to its speed.
- A thermistor reads its body at once: its own lag behind its body, a
  second or so for a bead in a block, and the heat its own current makes are
  not modelled. A heater's resistance does not change with its temperature.
- A trail's path is kept to 0.05 mm, its first 100,000 points; a layer is
  told by a height to a thousandth of a millimetre.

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

9. A board file with `bodies`, heaters, thermistors, and a fan that cools
   reads, and each error of them is an error of the file at its place: a
   body's `capacity` or `loss` of 0, a field a body does not have, a body
   with the name of a part, a heater without `body`, with all three of
   `ohms`, `watts`, and `volts` or with `watts` alone, a thermistor with
   `table` and `beta`, without either, or with a table whose temperatures do
   not rise or whose resistances do not fall, a `body` or a `cools` that is
   no body of the board, `loss` without `cools` and `cools` without `loss`.
10. A body heated from the air by a heater of a constant power, worked by
    hand: its temperature at each sample is the closed form's to a hundredth
    of a degree, it comes 63% of the way to *T*air + *P* / *G* in *C* / *G*,
    and with its heater off it falls back by the same law; a heater by a
    wave of a share *d* heats it as a heater of *d* times its power does,
    within the ripple of the wave; the energy is *P* times the time on.
11. A thermistor's reading against its divider worked by hand: 978 at
    25 °C, and at the temperatures its body passes through, within one step,
    by its beta and by a table; the circuit is worked out again where its
    resistance moved by more than a thousandth, and not where it moved
    less.
12. Firmware a compiler wrote for an ATmega328P holds the hot end at a
    temperature by a simple rule, a MOSFET on its heater switched by what
    its thermistor reads: the body comes to the temperature and stays within
    a few degrees of it, the heater's share of time on is what holding it
    takes, and nothing is found. With its fan on, the share of time on is
    larger and the temperature holds; with the thermistor off its body, the
    body runs on past its `most`, which is `too hot`, and the firmware sees
    the air. A heater of 12 V on 24 V is `over rating`.
13. A trail of a nozzle on three steppers whose firmware draws a square of
    20 mm at two heights, 0.2 mm apart, feeding while it draws: its length
    is 160 mm, its box the square from 0.2 to 0.4, and its two layers 80 mm
    each; the travel between them, which feeds nothing, is no part of it.
    A trail of a pen while a condition holds is made while it holds.
14. The same request with heat and trails gives the same report, byte for
    byte, and a runner advanced in one piece or in many reports the same.
15. A world without `trails` and a board without bodies run as before, byte
    for byte; a board with bodies checks, pictures, and exports as before.
16. A board that holds a temperature by its firmware, its currents worked
    out, runs faster than real time in Node, and costs a tenth more at most
    than the same chip and firmware without its heat; a trail costs a
    tenth at most of its world's run.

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
- Unit tests of the reader of boards and of worlds: criterion 9, and the
  trails' errors.
- Unit tests of heat with a microcontroller played by a script: the closed
  form, a heater by a wave, a fan that cools, the thermistor's reading by
  its beta and by a table against the divider by hand, how often the
  circuit is worked out again, `too hot` with its time, a heater
  `over rating`, and a board without its currents: criteria 10 and 11.
- A test of the command with firmware that `arduino-cli` 1.5.1 compiled
  with the AVR core 1.8.8 from a small sketch, kept as the lines of its HEX
  file with its source and the compiler's version beside it: criterion 12.
- Unit tests of the trails with steppers played by a script, a square at
  two heights, a pen, and a trail of a point turned about a hinge; and a
  test of the command with a sketch that draws the square: criterion 13.
- A runner advanced in pieces, and the same request twice: criterion 14.
- The tests of worlds and of boards from before, which pass with no
  expectation changed but those that list what there is (the models a
  board's part may have, the fields of a board file, of a world file, and
  of the run of `basehalf --board`): criterion 15.
- A measure of the runner: criterion 16, with the numbers in
  [speed](#speed).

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
- The figures of heat in the skill's examples (a hot end's block of 13 J/K
  and 0.065 W/K, a bed of 350 J/K and 1 W/K, a fan's 0.05 W/K) were worked
  out from the masses of their metal and the power that holds such parts
  at a temperature, as their author knew them, and read from no maker's
  document; a part's own figures are worked out from its masses, or from a
  run of the real part: the time it takes to heat, and the power that
  holds it.
- Whether a fan's loss grows as its speed does or more slowly (forced air
  takes heat about as the speed to the power 0.8); and a thermistor's lag,
  which firmware that tunes its control by a step of its heater would see.
- Heat between two bodies, and a body heated by one board and read by
  another, which needs the world to follow a body as it follows a joint.
