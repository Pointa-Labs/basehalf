# Running a world

Status: Draft (2026-11-30; the first part: joints, actuators on a board,
drives, senses, controls, the run of a world as a runner, and the command;
the same day, the second part, D184: a run in the world view, and D185: heat,
with a heater, a thermistor, and the body they are in, and a fan that cools
it, and the trail a point of an object leaves while a joint feeds; D187,
after an agent built a conveyor whose key powers its control system:
controls that latch, power over time, a motor's current through its winding
and its steady current, a slip at a joint's end said, the input of a driver
held to its rating, and another firmware for a board of the world; D189:
the world view shows the temperature of each body of a running world's
boards, draws an object by its body's temperature and each trail as it
grows, and sends text to every serial port from the start; and D190, after
an agent built a low-cost 3D printer from the skill's text alone: a trail
made on an object that moves and drawn moving with it, a stretch of a feed
whatever the time between its steps, several trails of one object, layers
that keep all of their length, lines sent to a serial port one at a time
after each answer, as a host sends them, in the command and in the world
view, and a note beside a MOSFET whose gate's pin the firmware never drove;
and D192: a world whose board drives its motor by a wave of 20 kHz keeps up
with real time, every edge of the wave run and every report the same, and
its expressions parsed once; and D191: a MOSFET's heat, by its
`switching`, `junction`, and `watts`, held through its package to its
junction's rating; and D193: every world runs under physics, its bodies with
mass, gravity, friction, contacts, actuators under load, and senses of the
bodies, as [world physics](world-physics.md) says, which takes the place of
this specification's rules of a joint's ends and a drive's slip; and D196:
an actuator's figures are its own, from its part file or its board, each
said as the data sheet quantity it is, or the typical figures of its kind
said as assumed, its ratings its own alone, and its mass; and D207: a sense
sets a sensor chip on a bus, all three axes at once in the chip's own
directions, and an object shows a board's display on its face; and D210,
after seven agents built machines from one sentence each and five of them
stalled for want of it: a person's hand given over time, which moves a
joint along a path with no more than a person's force, holds it, lets it
go, and pushes an object at a point, the mechanism deciding what follows;
a control pressed by a finger that moves its key along its travel until
the mechanism closes its switch; what the world does not model, a soil's
moisture, light, a gas, or the air over a day, given by the request as an
expression of the time and of the world's parameters and said to be given;
a part sensed once for each quantity, so that a chip's accelerometer and
gyroscope both follow the world; and an encoder's edges each at its own
time within the physics' millisecond; and D214, after the agents of the
first benchmark said where the skill left them to find out: a picture of a
running world draws what the run made by then, each trail and each
display's pixels, a touch presses a switch as a finger does, so that one
closed at rest opens, and a servo's dead band is a band of its error, of
its data sheet's width, in place of a band between two commands; and D215,
2026-12-03: the world view has two states, Arrange and Run, and a run is
the second; and D217, 2026-12-06: in Run the pointer is a person's hand
that takes a body and pulls it; and D249, 2026-12-13: the request says
what the machine is expected to do, as a test bench does, and the report
and the exit code say whether it did)
Decisions: [D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30),
[D184](../decisions.md#d184--the-world-view-plays-a-running-world-its-bodies-posed-from-the-joints-in-each-frame-its-controls-pressed-with-the-pointer-and-its-boards-lights-lit-and-serial-text-read-and-answered-new-2026-11-30),
[D185](../decisions.md#d185--a-board-heats-a-body-that-its-thermistor-reads-and-its-fan-cools-and-a-world-records-the-trail-a-point-leaves-while-a-joint-feeds-new-2026-11-30),
[D187](../decisions.md#d187--a-part-runs-while-it-has-power-at-every-moment-of-a-run-controls-latch-buttons-may-be-closed-at-rest-and-what-a-run-left-silent-is-said-new-2026-11-30),
[D189](../decisions.md#d189--the-world-view-shows-a-running-worlds-heated-bodies-draws-its-trails-as-they-grow-and-sends-text-to-every-serial-port-new-2026-11-30),
[D190](../decisions.md#d190--a-trail-is-made-on-the-object-that-moves-under-it-at-any-speed-of-its-feed-several-to-an-object-and-a-board-is-sent-its-lines-one-at-a-time-after-each-answer-new-2026-11-30),
[D192](../decisions.md#d192--a-boards-run-keeps-up-with-a-fast-wave-by-working-each-of-its-edges-out-exactly-and-follows-no-wave-by-its-share-of-time-new-2026-11-30),
[D191](../decisions.md#d191--a-route-the-router-refuses-is-refused-alone-footprints-keep-the-pitch-of-their-outlines-and-a-run-holds-the-copper-of-each-net-to-its-current-and-a-mosfet-to-its-heat-new-2026-11-30),
[D193](../decisions.md#d193--a-world-runs-under-physics-rigid-bodies-with-mass-that-gravity-pulls-that-touch-slide-and-are-carried-moved-by-actuators-under-load-and-sensed-by-touch-and-by-sensors-new-2026-11-30),
[D196](../decisions.md#d196--an-engine-of-real-physics-and-real-circuits-the-laws-it-keeps-a-parts-figures-from-its-own-data-sheet-or-plainly-none-and-the-mass-of-every-object-new-2026-11-30),
[D207](../decisions.md#d207--a-sensor-chip-on-a-bus-is-a-part-file-of-its-register-map-that-reads-the-world-spi-is-a-bus-of-its-own-and-an-ssd1306-shows-its-pixels-new-2026-12-01),
[D210](../decisions.md#d210--a-persons-hand-acts-on-a-running-world-from-outside-with-a-persons-force-and-what-the-world-does-not-model-is-given-over-time-and-said-to-be-given-new-2026-12-01),
[D214](../decisions.md#d214--a-picture-of-a-running-world-shows-what-the-run-made-and-the-skill-says-what-the-first-benchmarks-agents-had-to-find-out-new-2026-12-01),
[D215](../decisions.md#d215--the-world-view-has-two-states-arrange-and-run-shows-the-ground-the-axes-and-near-and-far-and-one-handle-moves-and-turns-what-is-selected-new-2026-12-03),
[D217](../decisions.md#d217--in-run-the-pointer-is-a-persons-hand-that-takes-a-body-at-a-point-and-pulls-it-with-a-persons-force-new-2026-12-06),
[D235](../decisions.md#d235--a-bridge-as-its-data-sheet-has-it-its-table-its-switches-drop-and-its-logics-supply-new-2026-12-13),
[D236](../decisions.md#d236--a-servo-is-a-dc-motor-behind-its-gears-and-its-own-bridge-its-torque-its-speed-and-its-current-follow-its-supply-and-its-load-new-2026-12-13),
[D237](../decisions.md#d237--a-motor-pushes-into-its-joints-end-and-a-joint-stands-at-its-end-where-its-end-holds-it-new-2026-12-13),
[D249](../decisions.md#d249--the-request-says-what-a-run-expects-of-the-machine-and-the-report-and-the-exit-code-say-whether-it-held-new-2026-12-13)
Related: [world physics](world-physics.md), [worlds](worlds.md), [running a board](board-running.md),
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
  ([a run in the world view](#a-run-in-the-world-view)); and sees how hot
  each body of its boards is, an object drawn by its body's temperature,
  and the path a nozzle prints as it grows (D189).
- A board file says what a heater and a thermistor are and which body each
  is in, with the body's heat capacity, its loss to the air, and the highest
  temperature it takes, and which fan cools it; an agent reads each body's
  temperature over the run, each heater's share of time on and the energy
  it used, and what was too hot ([heat](#heat)).
- A world file says which point of which object leaves a trail, while
  what, and on which object that moves under it; an agent reads each
  trail's length, its box, its layers by height, and its path, in the
  coordinates of the object it is made on ([trails](#trails), D190).
- An agent sends a board's serial port a file of lines as a host does, each
  line after the board answers the one before, and reads when each was sent
  and answered and where an answer did not come; a person sends a file so
  in the world view (D190, [running a board, "Serial
  input"](board-running.md#serial-input)).

## Non-goals

Meant, each with its own part of this specification first:

- Senses by two bodies that touch, and masses, forces, and friction of what
  moves: since D193 in [world physics](world-physics.md).
- Heat that flows from one body to another (a heat break between a hot end
  and its heat sink, a bed that warms the air of an enclosure), a body
  heated or read by two boards, and the heat of a motor or a driver.
- What a trail lays: the width and the height of the filament, its volume,
  and the solid it makes.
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
- **Friction** (D209). A parameter with a `friction` is a joint whether or
  not it has a range: `"roller": { "value": 0, "friction": 0.01 }` is a
  joint without ends whose bearing rubs, as a knob on a stiff shaft is. Its
  friction is Coulomb's law at the joint, and loads the actuator that drives
  it ([world physics, "Joints"](world-physics.md#joints)).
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
| `motor` | pads 1 and 2 | `volts` 6, the rated voltage; `rpm` 200, its speed at `volts` with nothing on its shaft; `stall` 1, its current in amperes at `volts` with its shaft held; `noLoad` 0.1, its current at `volts` with nothing on its shaft; `seconds` 0.05, its time constant; `henries`, the inductance of its winding: what gives its winding a time constant of 0.5 ms, its resistance times 0.0005 (3 mH for these figures); `mass` 9.5 g (D196) | a DC motor: it turns forward while pin 1 is above pin 2, at the speed the voltage across it gives ([a DC motor](#a-dc-motor)) |
| `bridge` | `IN1`, `IN2`, `OUT1`, `OUT2`, `VM`, `GND`, and `EN` where the part names it; for two bridges (D195), `AIN1`, `AIN2`, `AOUT1`, `AOUT2`, `BIN1`, `BIN2`, `BOUT1`, `BOUT2` in place of the first four | `ohms` 0.18, of each of its switches; `diodeVolts` 0.8, the drop of each of its switches' diodes at `diodeAmps`, 1 A, by which their curve is drawn (D196, D206); `amps`, the most current of an output, and `inputVolts`, the most voltage of `VM` over `GND`, its own ratings | a motor driver of the H-bridge kind, of one bridge or two ([a motor driver](#a-motor-driver)) |
| `stepper` | `STEP`, `DIR`, `VM`, `GND`, and `EN`, `MS1`, `MS2`, `MS3` where the part names them | `steps` 200, full steps a turn; `microsteps`, the steps of each full step, by the `MS` pins where it is left out; `rated` 1.7, its coils' rated current in amperes; `limit`, the current its driver holds in each coil, its `rated` where it is left out; `ohms` 1.5 and `henries` 0.0028, each coil's resistance and inductance (D238); `inputVolts`, the most voltage of `VM` over `GND`, its own rating; `mass` 280 g (D196) | a step driver with its motor ([a stepper](#a-stepper)) |
| `servo` | `SIG`, `VCC`, `GND` | `pulse` [544, 2400], the widths in microseconds at the two ends of its travel; `angle` 180, its travel in degrees; `speed` 0.1, the seconds it takes for 60 degrees at `volts` 4.8; `stall` 0.65 and `noLoad` 0.08, its motor's currents at `volts` held and with nothing on it, and `idle` 0.005, what it draws at rest (D236); `mass` 9 g (D196); `deadBand` 10, its dead band in microseconds of its pulse (D214) | a hobby servo ([a servo](#a-servo)) |
| `mosfet` | `G`, `D`, `S` | `volts` 2.5, the voltage of its gate over its source from which it conducts; `ohms` 0.05, what it is between `D` and `S` while it conducts; `amps`, its most current, its own rating; and for its heat (D191) `switching` 0.0000001, the seconds its drain takes to rise or fall; `junction`, the most temperature of its junction, and `watts`, the heat it takes with 25 °C around it, its own rating of heat (D196); `pulse`, its pulsed drain current, with `pulseSeconds`, the width its data sheet gives it for, its own rating of a pulse (D206); `diodeVolts` 0.7 at `diodeAmps` 1, its body diode's forward voltage at a current; `drainVolts` 30, its drain's breakdown voltage over its source, at which it avalanches; `avalanche`, the energy it takes in one avalanche, in joules, its own rating (D211) | an N-channel MOSFET that switches a load to the ground: a motor, a fan, a heater, a strip of lights |
| `potentiometer` | pads 1, 2, and 3; 2 is the wiper | `ohms`, or the part's `value` read as a resistor's is; `wiper` 0.5, where the wiper stands where no sense moves it, from 0 at pad 1 to 1 at pad 3 | two resistors that meet at the wiper ([senses](#senses)) |
| `encoder` | `A`, `B`, `C` | none | two contacts, from `A` and from `B` to `C`, which a joint closes in turn ([senses](#senses)) |
| `sensor` | `VCC`, `GND`, and its outputs, `OUT` unless its model names them | its data sheet's figures, by the part its `value` names, or `senses` and `curve` at least ([running a board, "An analog sensor"](board-running.md#an-analog-sensor)) | an analog sensor whose outputs a world's `accelerometer`, `gyroscope`, `distance`, or `force` sets (D195; [world physics, "Senses"](world-physics.md#senses)) |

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
- **The figures** (D196). Each figure is the part's own, from its model's
  field or its part file ([running a board, "Part files"](board-running.md#part-files)),
  and otherwise the typical figure of its kind in the table, which the
  board's report says as assumed in its `figures`; a rating (`amps` of a
  bridge's output and of a MOSFET, `inputVolts`, a MOSFET's `junction`, a
  gearbox's `rated`) is the part's own alone, and a part that gives none is
  held to none. Each field is the quantity a data sheet gives, so that an
  agent transcribes a data sheet into it:
  - a DC motor's `volts`, `rpm`, `stall`, `noLoad`, and `torque` are its
    rated voltage, its no-load speed and current, and its stall current and
    stall torque at that voltage, as a gear motor's sheet gives them at its
    output shaft, its gearbox's ratio and efficiency within them; from them
    its winding's resistance is `volts` over `stall`, its back-EMF constant
    (`volts` less `noLoad` times its winding, over `rpm` in radians a second),
    and its torque constant (`torque` over `stall` less `noLoad`); `seconds`
    is its time constant, from which its rotor's inertia follows, `henries`
    its winding's inductance, `rated` the most torque its gearbox takes, and
    `mass` its mass in grams;
  - a bridge's `ohms` is the mean of its high-side and low-side switches'
    on-resistance at its supply, `diodeVolts` its switches' body diode's
    forward voltage at the current `diodeAmps` it is given at, `amps` its
    continuous output current, and `inputVolts` the absolute maximum of its
    motor supply;
  - a stepper's `steps` are its full steps a turn (200 for 1.8 degrees),
    `torque` its holding torque, `rated` its rated current a phase, `ohms`
    and `henries` its resistance and inductance a phase, `detent` its
    detent torque, `inertia` its rotor's inertia in g cm², `limit` the
    current its driver is set to, `inputVolts` its driver's absolute
    maximum, and `mass` its motor's mass (D238);
  - a servo's `pulse` and `angle` are the widths at the ends of its travel
    and its travel, `speed` its seconds for 60 degrees and `torque` its stall
    torque, each at `volts`, `stall`, `noLoad`, and `idle` its currents held,
    turning with nothing on it, and at rest (D236), `inertia` its rotor through
    its gears, `mass` its mass, and `deadBand` its dead band width, the
    change of its pulse within which it does not move (D214);
  - a MOSFET's `volts` is the gate voltage at which its on-resistance `ohms`
    is given, `amps` its continuous drain current, `switching` its rise or
    fall time at its gate's drive, `junction` its most junction temperature,
    `watts` its power dissipation at an ambient temperature of 25 °C, and
    `pulse` its pulsed drain current, with the width `pulseSeconds` where its
    data sheet gives one (running a board, ["A pulse"](board-running.md#a-pulse)).
  The typical figures and where each is taken from: a typical small DC gear
  motor's are round figures read from no data sheet, but its mass, Pololu's
  micro metal gearmotor #1101's 9.5 g; a typical bridge's switches are Texas
  Instruments' SLVSAR1E's (section 6.5: 200 and 160 milliohms at 5 V and
  25 °C, their mean), and its diodes' 0.8 V the body diode's of its SLVSCY9B
  (section 6.5, p. 5: 0.8 V typical at 1 A); a typical NEMA 17 stepper's
  holding torque of 0.4 N m, detent of 0.022 N m, rotor of 54 g cm², and mass
  of 280 g are MotionKing's 17HS4401's (catalogue MK1301 Rev. 05, p. 9),
  and the driver's draw and the speed of 1500 rpm round figures; a typical
  micro servo's stall torque of 0.1765 N m (1.8 kgf cm), its 0.1 s for 60
  degrees, its 9 g, and its dead band of 10 µs are Tower Pro's SG90's (its
  data sheet, p. 1, "Specifications", D214), its travel,
  draw, and rotor round figures, and its `pulse` the widths most firmware
  sends; a typical small logic-level MOSFET's are round figures. A part of
  another kind gives its own, as the DRV8871 its `"inputVolts": 50`
  (SLVSCY9B §6.1).
- **`inputVolts`** of a bridge and of a stepper is the most voltage of its
  `VM` over its `GND`, the part's own: above it is `over rating` at the
  driver, as a regulator's input above its own is ([running a board, "What
  is too much"](board-running.md#what-is-too-much)); a driver that gives
  none is held to none (D196).
- A field that is no number above 0 (`noLoad` and `deadBand` may be 0), a `noLoad` not below
  `stall`, `microsteps` that is not a power of 2 from 1 to 256, a `pulse` that
  is not two widths, the lower first, and a `wiper` outside 0 to 1 are errors
  of the file at the field, as the other models' are.
- **Power.** A bridge, a stepper, and a servo work while their supply pins,
  `VM` or `VCC`, reach a high and their `GND` a low, at every moment of the
  run ([running a board, "Power over time"](board-running.md#power-over-time)).
  A bridge that its inputs tell to drive, a step, or a pulse that comes while
  one has none is the finding `no power` at its supply pin, of the board's
  run, the first time (D187): a bridge whose `VM` is in no net says so when
  the firmware first drives it, where before its motor only stood still. A
  bridge whose inputs coast it, as a chip without power leaves them where
  resistors hold them low, is told nothing and is no finding.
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
- **Its current** (D187). Its winding has inductance, `henries`, so its
  current cannot step. In each state of its board, the current of its
  winding goes from what it was toward the current the state gives it at
  rest, by the time constant of its inductance over the resistance of its
  way: its winding's, and what the circuit puts in series with it, which the
  run works out in each state from the state's own equations. So a pulse of
  62.5 ns from a timer's wave moves it by a ten-thousandth of the way, and a
  motor driven by a wave much faster than its winding carries about the mean
  of what the wave gives it. A way that opens, as a bridge that coasts,
  carries its current on through the driver's diodes, or a diode across the
  motor, along their curve, to 0 (D195, D206); where nothing carries it, its
  current ends at once. The current of every part on its way goes with it:
  the bridge's outputs and what they take from `VM`, the supply, a fuse, a
  switch. The windings of a state are carried together with its capacitors,
  as one linear system, so that a motor's start and a bulk capacitor on its
  rail are carried as one, and two motors on one supply with resistance as
  one too (running a board, ["Capacitors and windings in one
  state"](board-running.md#capacitors-and-windings-in-one-state), D206):
  the voltage its turning makes is a source of the state, held through each
  span, at the speed of the span's start. The highest current of each part, a
  part over its rating, and a supply's average are of these currents, taken
  at the moments of the run's own: a change of what drives the board, and
  the end of each millisecond. Its speed follows its winding's current, as
  the bullet above says: the mean of what the winding carried since the
  motor was last followed, at each millisecond and each change. So on a
  wave much faster than its winding it turns as the mean current of the
  wave does, as on the desk: through a bridge that coasts between pulses
  more slowly than when each pulse counted as its current at rest, and
  through one that brakes between pulses by the share of each period that
  drives it.
- Worked by hand, with the defaults: its winding is 6 ohms and 3 mH. Through
  a bridge of 0.18 ohms a switch from 6 V, the time constant of its way is
  3 mH over 6.36 ohms, 0.4717 ms: from rest its current rises toward its
  0.943 A, 0.596 A after 0.4717 ms, and free it carries 0.830 A after a
  millisecond and 0.922 A, its most, after two, when its turning takes more
  than its winding gains. On a wave of 976 Hz with 80% on that coasts
  between its pulses, the first pulse of 0.817 ms from rest ends at
  0.9434 × (1 − e^(−0.817 / 0.4717)) = 0.7765 A, and 0.776 A in the run,
  less the little its first turning takes; the current falls to 0 between
  pulses, where at rest it carried 0.943 A in each pulse, and the motor
  turns at some 166 rpm on that wave, where it turned near its 200 rpm when
  each pulse counted at rest. On a wave of 20 kHz that drives it for
  62.5 ns of each period and brakes it between, its current ends each pulse
  at 0.9434 × (1 − e^(−62.5 ns / 0.4717 ms)) / (1 − e^(−50 µs / 0.4717 ms))
  = 1.24 mA, about its mean of 1.18 mA.

### A motor driver

Its `table` is how its two inputs drive its two outputs, as its data sheet's
truth table has it ([D235](../decisions.md#d235--a-bridge-as-its-data-sheet-has-it-its-table-its-switches-drop-and-its-logics-supply-new-2026-12-13)). `pair`, unless given, is the
DRV8833's and the TB6612FNG's:

| `IN1` | `IN2` | `OUT1` | `OUT2` | What the motor does |
| --- | --- | --- | --- | --- |
| low | low | open | open | coasts |
| high | low | high | low | turns forward |
| low | high | low | high | turns back |
| high | high | low | low | brakes |

`halves` is the L298's and the L293's, whose each half-bridge follows its
own input: `OUT1` is high while `IN1` is high and low while it is low, and
`OUT2` so by `IN2`. So both inputs low brake the motor as both high do, and
it coasts only while `EN` is low (ST, DS0218 Rev 5, Table 5, p. 8; TI,
SLRS008D, Table 1).

- With `EN` named, the outputs are open while `EN` is low, whatever the
  inputs say. Without power at `VM`, they are open. With `VCC` named, the
  supply of its logic, as the L298's `VSS` and the L293's `VCC1`, they are
  open too while `VCC` has no power, and told to drive so it is `no power`
  at its `VCC` (D235).
- An output that is high is its switch from `VM`, one that is low its
  switch to `GND`, and one that is open nothing. An output above `amps`
  is the finding `over rating` at the bridge, as a regulator's is: a stalled
  motor draws most.
- **Its switches.** A MOSFET bridge's switch is its resistance, `ohms`,
  either way. A bipolar bridge's switch (D235) is a transistor in
  saturation: it carries only from `VM` into its output, or from its output
  into `GND`, and drops a junction's voltage and a resistance's, as its data
  sheet gives them: `source`, what the switch from `VM` drops, and `sink`,
  what the switch to `GND` drops, each one or two points of its volts at a
  current. The drop is a junction's law through the first point, the
  slope of a diode's (running a board, ["A diode"](board-running.md#a-diode)),
  with the resistance that the second point puts beside it, or a diode's
  share of resistance where the data sheet gives one point. The L298's
  are 1.35 V at 1 A and 2 V at 2 A from `VM`, and 1.2 V and 1.7 V to `GND`
  (ST, DS0218 Rev 5, Table 4, p. 5): a junction of some 0.7 V and some 0.6
  ohms each, so a motor of 2 A has 3.7 V less than `VM` across it. The
  L293D's are 1.4 V from `VM` and 1.2 V to `GND` at 0.6 A (TI, SLRS008D,
  6.5): on 9 V a load of 10 ohms carries 0.638 A, where a DRV8833's 0.36
  ohms let 0.869 A through. A current that comes back into a switch that
  drives, as the current of a motor that brakes or turns faster than its
  supply drives it, goes through its clamp diode across it, along the
  curve of `diodeVolts` at `diodeAmps`: by halves both outputs low brake a
  motor through one sink and the other's clamp, while its turning makes
  more than their two drops, some 1.6 V for the L293D's, and below that it
  coasts. A bridge with `source` and `sink` gives no `ohms`; the reader
  refuses one without the other, and a second drop that grows less than a
  junction's.
- A motor's speed is set by a wave on one input, at the frequency the
  firmware makes: the run follows each of its edges. A wave that brakes
  between its pulses drives the motor about as its duty of the supply does;
  one that coasts between them drives it by the current its pulses bring,
  which its winding holds back (D187): the conveyor's wave of 976 Hz at a
  duty of 0.8 turns its motor at some 168 of its 200 rpm.
- **Coasting** (D195). Where the outputs of the bridge a motor is across let
  go, its winding's current goes on through the bridge's diodes, from the
  ground to an output and from the other output to `VM`: they hold the
  motor at `VM` and two diodes' drops against the current, each along the
  curve of a diode (running a board, ["A diode"](board-running.md#a-diode))
  through `diodeVolts` at `diodeAmps`, 0.8 V at 1 A and some 0.57 V at
  10 mA. The current falls along it, exactly on each piece of the curve,
  and stops at 0, and gives its charge back to the supply of `VM`'s rail
  (running a board, ["A winding's
  freewheel"](board-running.md#a-windings-freewheel), D206). A diode across
  the motor carries it the same way along its own curve. Where nothing
  carries it, it stops at once. Before D195 the current stopped at each
  gap, and a motor driven at 90% with fast decay turned at 466 rpm where its
  pulses and its diodes turn it at some 1030; before D206 each diode was one
  drop at any current. The drop is the bridge's own `diodeVolts` at its
  `diodeAmps`, or a typical bridge's 0.8 V at 1 A, the body diode's of Texas
  Instruments' SLVSCY9B (section 6.5, p. 5), said as assumed (D196); the
  DRV8833's data sheet gives none.
- **Two bridges** (D195). A driver whose part names the pins of a second
  bridge, by the DRV8833's names, has two: `AIN1` and `AIN2` drive `AOUT1`
  and `AOUT2`, and `BIN1` and `BIN2` drive `BOUT1` and `BOUT2`, each by the
  table above, sharing `VM`, `GND`, and `EN`. `amps` is the most of each
  output. A part that names some of the second bridge's pins and not all is
  an error of the file at its model.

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
- In the circuit, its driver draws from `VM` while it is enabled and has
  power what its coils take (D238): their current, the peak `limit` held in
  each or less where the supply cannot push it at its speed, loses its
  square times `ohms` in the two, and their torque does work at its speed;
  as a resistance that takes that power at the supply that holds `VM`. A
  NEMA 17 of 1.7 A and 1.5 ohms at rest on 12 V draws 0.361 A; turning a
  load, more by the load's power over the supply's voltage. A board's
  stepper alone turns at its steps' speed and does no work.
- The run sees every edge, as the logic of a board sees the edges of a
  clock, at the moment the chip makes it: a wave of 10 kHz on `STEP` is
  10,000 steps a second ([speed](#speed)).
- A board's stepper alone follows every step. In a world its rotor follows
  them as far as its coils' torque at its speed carries what it moves, and
  loses them where it does not: stepped too fast for its supply, started too
  hard, or at a joint's end (world-physics.md, "A stepper").

### A servo

- A high pulse on `SIG` sets where the servo goes: a width of `pulse[0]`
  microseconds is 0 degrees of its travel, `pulse[1]` is `angle`, and a width
  between is in proportion; a width beyond them goes to the nearer end. A
  pulse shorter than 300 or longer than 3,000 microseconds is no command.
  The widths are those most firmware sends for 0 and 180 degrees, so a
  firmware that asks 90 degrees sends 1,472 microseconds and the servo goes
  to 90.
- It moves toward where it is to go at the speed its motor turns with
  nothing on it at the voltage of its `VCC` (D236; world-physics.md, "A
  servo"): 60 degrees for each `speed` seconds at `volts`, faster above and
  slower below, until it stands within its dead band of it, and stops
  there; without pulses it stays where it is.
- **Its dead band is a band of its error** (D214), as its own loop has it:
  it drives its motor only while where it stands is more than `deadBand`
  microseconds of its pulse from where its last command sends it, which is
  `deadBand / (pulse[1] - pulse[0])` of its `angle`. `deadBand` is its data
  sheet's dead band width, 10 unless given: the SG90's ("Dead band width:
  10 µs", Tower Pro's SG90 data sheet, p. 1), said as assumed, 0.97 degrees
  for the widths of `pulse` unless given. So a servo of a board alone stops
  at its band's edge, short of its command on the side it came from; in a
  world its loop brings it into its band and its motor brakes what it
  carries on (world-physics.md, "A servo"), so it stands within its band of
  its command, on either side, or beyond it by the droop of a load or of
  its joint's friction, where its push meets it. It follows a slow ramp of commands a band
  behind, moving at each pulse that takes its error beyond the band. Every
  command is taken: the widths a chip makes fall on
  its instructions and differ by a microsecond or two from pulse to pulse,
  which stays within the band, so a servo held still does not dither.
  Before D214 a command less than 4 microseconds from the one it followed
  was dropped, and the servo went to each command it took exactly: one that
  followed a slow stick stood still until the stick had gathered more than
  4 microseconds and then jumped there, about a degree every 60 ms for the
  pan-tilt of the first benchmark, where a real servo moves at each pulse
  and stops within its band.
- It starts at the middle of its travel, where the joint it drives stands at
  the value the file gives it.
- In the circuit (D236), its electronics draw `idle` from `VCC` while it
  has power, and its motor draws through its own bridge while its loop
  drives it: the share of its supply its loop gives less what its turning
  makes, over its winding, times that share. So it draws `noLoad` turning
  with nothing on it at `volts`, its supply over its winding held against
  an end, and only its electronics' current at rest within its band. A
  supply with a resistance sags under that current, and the servo turns
  and pushes by what is left. Before D236 it drew a fixed `amps` while it
  drove, whatever its supply and its load.

### A MOSFET

- An N-channel MOSFET between a load and the ground: its gate `G`, its drain
  `D` on the load, its source `S` on the ground.
- In the levels of the circuit it joins `D` to `S` while its gate is high, as
  a button joins its pins while it is pressed, so the pin of the chip that
  drives the gate switches the load; where the currents are worked out, the
  levels join them where the solve has it conducting, by its gate over its
  source, which decides (running a board, ["The
  circuit"](board-running.md#the-circuit), D211).
- Where the currents are worked out, it is `ohms` between `D` and `S` while
  its gate is at `volts` or more over its source, and open below. A gate that
  the levels hold high and the currents below `volts`, as a pin of 3.3 V on
  the gate of a MOSFET that conducts from 4 V, leaves it off, and the
  report's currents say so beside it, from when.
- A gate that the chip's pins never drove leaves it off too, and the
  report's currents say that beside it (D190): a MOSFET that never
  conducted in the run, whose gate is on a pin of the chip, or reaches one
  through resistors, that was never an output in the run, as a firmware
  that never makes its pin an output leaves it. The note names the pin and
  the gate's voltage where the run ended: `Its gate is driven from U1.PL5,
  which the firmware never made an output in the run: the gate stayed at
  0 V, below the 4.5 V from which it conducts, and it never conducted.` A
  pin that drove low the whole run, as a fan's that a firmware keeps off,
  is the firmware's choice, and is said nothing of.
- Above `amps` it is the finding `over rating`, as a bridge's output is.
- Its heat, its conduction while it conducts and its switching where a wave
  drives it, warms its junction through its package's resistance to the
  air, and a junction above its `junction` is `over rating` too; `currents`
  gives its `watts` and `junction` ([running a board, "A MOSFET's
  heat"](board-running.md#a-mosfets-heat), D191). A `junction` of 25 or
  less is an error of the file, as a regulator's is.
- **Its body diode** (D211), from `S` to `D`, is always there, on or off: a
  diode of the run by the law of a diode through `diodeVolts` at `diodeAmps`
  (running a board, ["A diode"](board-running.md#a-diode)), its data sheet's
  VSD at its IS, or a typical small MOSFET's 0.7 V at 1 A, the AO3400A's
  (Alpha and Omega Semiconductor, AO3400A Rev. 3.1, July 2023, p. 2: VSD
  0.7 V typical at IS = 1 A), said as assumed. In the levels it carries a
  level as a diode does, so a MOSFET in a board's ground return gives the
  ground a low before its gate turns it on.
- **Its avalanche** (D211). Where a winding's way opens at its drain, as a
  motor's or a coil's when it turns off with no diode across it, the
  winding's current goes on through it from its drain to its source at its
  breakdown voltage, `drainVolts`, its data sheet's V(BR)DSS, or the
  AO3400A's 30 V (p. 2: BVDSS 30 V at least) as assumed, and it takes the
  winding's energy: its breakdown voltage times the charge the winding
  carries through it, which is ½LI² and what the supply gives meanwhile
  (running a board, ["A winding's freewheel"](board-running.md#a-windings-freewheel)).
  Each avalanche is held to its `avalanche`, its single pulse avalanche
  energy EAS, where it gives one (the IRLZ44N's 210 mJ, International
  Rectifier PD-94831, p. 1): above it is `over rating`. One that gives none
  is `over rating` at its first avalanche, as its data sheet rates no
  avalanche and its drain passes its absolute maximum. Its avalanches go
  into its heat at the rate of the wave that drives it, beside its
  switching.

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
  world, and in a run of a board alone the request's `every`, as far apart
  as it asks, 2001 at most (D195), and without it 0.1, further apart for a
  run of more than 20 s, so that a body has 201 samples at most, as a joint
  has.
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
- `thread` says a drive is a lead screw (D252): `{ "size": "Tr8x2",
  "screw": "frame", "nut": "carriage" }`, the screw's size by its standard
  (`Tr`, a trapezoidal thread of ISO 2904; `M8x1`, an ISO metric one; or a
  thread of the table of holes by its coarse pitch) and the objects of its
  screw and its nut. `per` is its lead, a whole number of its pitches. Its
  nut slides on the screw's flanks with the friction of the two objects'
  surfaces ([world physics](world-physics.md), "A screw's thread"). An error
  at the thread: a size of no standard, a lead that is no whole number of
  pitches, a `screw` or `nut` that is no object of the file, the two the
  same, or one left out.
- One actuator may drive several joints: two rollers of one belt, two lead
  screws on one belt. A joint is driven by one drive at most. How the
  actuator moves its joints, against what they move, is
  [world physics](world-physics.md), "Actuators".
- `slips` is no field of a drive (D193): a part slips where friction cannot
  hold it, as a box on a belt whose surface moves while an end stop holds
  the box, which is an error of the file that says so.
- An error of the file, each at its place: a `part` that is not written as
  an object, a dot, and a part, or whose object is none of the world's
  boards; a `joint` that is no parameter of the world's own file; a joint
  driven twice; a `per` of 0; a field the drive does not have. A part that
  is no actuator of its board is said when the world is run
  ([the command](#the-command-for-agents)), since the world file is read
  without its boards.

### At a joint's end

A joint's ends hold by force, and what holds an actuator is said as
[world physics](world-physics.md) says, "What stalls" (D193): an end, a body
its joint's bodies touch, or its load; a DC motor or a servo driven and
standing is `stalled`, a stepper held beyond its torque `lost steps`. A joint
without ends never stops. The rules that stopped every joint of an actuator
at an end, and that let a drive with `slips` run on there, are gone.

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
  the part. A part is sensed once for each thing it reads (D210): a
  switch's contact, a wiper, an encoder's cycles, each output of an analog
  sensor (D195), and each quantity of a sensor chip, so that an MPU-6050 has
  an `accelerometer` and a `gyroscope` of its own, each setting its
  quantity. Two senses of one part for one of them are an error of the
  file; a part sensed for what it does not read is refused when the world
  runs. Before D210 a part was sensed once whatever it read, so an IMU took
  its rotation from the world and read no acceleration, and a balancing
  robot's firmware ran on its gyroscope alone.
- `closed` is a condition of the joints and the parameters: two expressions
  with `<`, `<=`, `>`, or `>=` between them, or three with two of them, as
  `10 <= x <= 12`. The part is a `button`, which is closed while the condition
  holds and open while it does not: a switch at an end of an axis is closed
  while the carriage is within its travel of it, and a switch that is closed
  at rest and opens there is `"x > 0.2"`. The condition is when the
  contact is closed, whatever the button's `normally` (D214): a switch
  written `"normally": "closed"` that opens at the end of its axis is
  sensed `"x > 0.2"` too, and its `normally` says only how it rests where no
  sense names it. A `touch` is a press of the switch's lever instead, which
  opens a contact that is closed at rest ([world physics,
  "Senses"](world-physics.md#senses)).
- `every`, the time between two readings of a sense of the bodies, is a
  whole number of milliseconds, 0.001 or more, since the physics steps a
  millisecond at a time: another is an error of the file in words that say
  so (D214 says it in the skill, where the first benchmark's sorter did not
  find it). A part's own `every`, from its part file, is taken to the
  nearest millisecond of the run's steps, as a GP2Y0A41SK0F's 16.5 ms is 17.
- `wiper` is an expression of the joints whose value, from 0 to 1, is where
  the wiper of a `potentiometer` stands: 0 at pad 1, 1 at pad 3, and a value
  beyond them the nearer end. A pin the chip measures on the wiper reads the
  voltage the currents of its board give it there.
- `cycles` is an expression of the joints whose value is how many cycles an
  `encoder` has made: in each cycle, from where it stands at 0, contact `A`
  closes, then `B`, then `A` opens, then `B`, each a quarter of the cycle
  apart, so `A` leads `B` while the value grows. An encoder of 20 cycles a
  turn on a wheel in degrees is `"wheel / 360 * 20"`.
- **An encoder's edges each at its own time** (D210). Where the physics
  moves an encoder's cycles past a quarter or more in a step, each quarter
  it passes is an edge of one contact at its own time: the time at which
  the cycles pass it, as they go from their value at the step's start to
  their value at its end at a steady speed through the step. The board
  takes each edge a step after the step that made it, at the same place in
  its millisecond, as it takes what the physics gives it at the step's end:
  so an encoder of 301 cycles a turn on a wheel at 3 turns a second, 3,600
  edges a second, gives its firmware every edge, a millisecond late. An
  encoder that a stepper's steps turn takes each edge at the step, as
  before. Before D210 a sense was worked out once a millisecond, so an
  encoder that passed more than a quarter of a cycle in one gave its board
  the state it ended in alone: above 250 cycles a second it lost edges, and
  a balancing robot's first run lost 64% of them.
- A sense is worked out again whenever a joint it names, or a parameter
  worked out from one, changes: for a stepper, at the step; for a DC motor or
  a servo, at each moment its motion is followed ([the run](#the-run)). So a
  switch closes at the step that carries the carriage to it, and the chip
  sees it from then on.
- A sense of two bodies that touch is not meant here
  ([non-goals](#non-goals)).
- **A sensor chip on a bus** (D207). A sense of the bodies
  ([world physics, "Senses"](world-physics.md#senses)) sets a sensor chip of
  a board ([running a board, "A sensor chip"](board-running.md#a-sensor-chip))
  as it sets an analog sensor: an `accelerometer` its `acceleration`, all
  three axes at once, a `gyroscope` its `rotation`, a `distance` and a
  `force` theirs. The chip's axes are the object's own at `at`, or the
  object's directions that `axes` gives for the chip's `x`, `y`, and `z`, as
  the chip is turned on its board:
  `{ "part": "pcb.U2", "accelerometer": "case", "at": [0, 0, 5], "axes": [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] }`.
  The sense gives the quantity at each step of the physics; the rate, the
  filter, the noise, and the delay of the readings are the chip's own, from
  its part, so a sense of a chip with `every`, `delay`, `noise`, `bias`,
  `output`, or `axis` is refused when the world is run, and `axes` of a
  sensor that is no chip of three axes is too. `axes` that are not three
  directions at right angles to each other, the third along the first
  crossed with the second as a chip's `z` is, are an error of the file.
- An error of the file, each at its place: a sense without one of the three,
  or with two; an expression that names no parameter or cannot be worked
  out; a `closed` without a comparison; a part sensed twice for one thing it
  reads (D210). A part whose model is not the sense's (`closed` of a part
  that is no `button`) is said when the world is run.
- **In the report and the view** a sense is said by its part, `pcb.XMIN`; an
  output of an analog sensor by its part and its output, `pcb.U3.XOUT`; and
  a sensor chip's by its part and its quantity, `pcb.U2.acceleration` and
  `pcb.U2.rotation` (D210), whose axes the view's numbers say each,
  `pcb.U2.acceleration.x`.

## Controls

An object of the world may be a control: a button a person presses in the
world view, which presses a `button` of a board while it is held.

```json
"controls": [{ "object": "startButton", "part": "pcb.SW1" }]
```

- `object` names an object of the world; `part` a `button` of a board the
  world holds, written as a drive's part is. An object is a control of one
  part at most.
- **A control that latches** (D187), `{ "object": "keySwitch", "part":
  "pcb.J8", "latch": true }`, is a key or a toggle: a press turns it over and
  it stays. Its part starts not pressed; a press presses it and leaves it
  pressed, the next press lets it go, and a release does nothing. So a key
  switch on the supply's way, or on a regulator's enable, turns the whole
  board on at one press and off at the next, and a power switch that starts
  off is a latching control whose part is the switch's contact that closes
  when it is turned on. `latch` is `false` unless given; one that is neither
  is an error of the file. The latch is the control's: a press of its part
  by name (`pcb.J8`) turns it over too. The runner's press and release do
  this, so the world view, which presses through the runner, needs nothing
  more, and the runner says which latching controls hold their parts now.
- **A button that is closed at rest** is a `button` with `"normally":
  "closed"` ([running a board](board-running.md#what-a-part-is)): a press
  opens it. A stop button wired so that a cut wire stops the machine is one.
- The command's `press` takes the part (`pcb.SW1`) or the control's object
  (`startButton`) ([the command](#the-command-for-agents)). The world view
  presses it with the pointer on its body
  ([a run in the world view](#a-run-in-the-world-view)).
- **A press is a finger** (D210). A control whose object moves on a joint of
  its own with a range, a key on its slide, a plunger, a lever, is pressed
  as a finger presses it: the person's hand ([a person's
  hand](#a-persons-hand)) moves that joint to the end of its range away
  from where it stands, with a person's 40 N where it presses (on a hinge,
  at the point of the control's body farthest from its axis), as fast as
  that moves it, and holds it there for
  as long as the press holds; then the finger lets go, and the mechanism, a
  spring of the world, takes the key back. Its part closes as the mechanism
  closes it: by the world's sense of the part, a condition of the key's
  joint at the switch's actuation point from its data sheet (`"closed":
  "k1 <= -2"` for a key switch that operates 2 mm down) or a `touch` of what
  its plunger presses. So a key closes its switch along its travel, a key
  too stiff for a finger, or jammed, does not, and the report says how far
  the finger took it and with what force. A press of the request may give
  `in`, the seconds the finger takes to the end of the travel, and `most`,
  its force or torque. A control on a joint whose part no sense of the
  world closes, and one whose joint rests at neither end of its range, are
  refused when the world runs, in words that say what to give. Before D210
  a press closed the part of every control directly, and a key's travel
  moved nothing.
- **A control whose object stands** (or moves free, or is placed) is pressed
  as before: its part is pressed while the press holds, the world drawing
  no travel of its cap. A control that latches turns its part over at each
  press, as before: its latch is a mechanism the world does not draw. A
  button of a board that no control of the world presses is pressed on its
  board, as on a board alone.
- A part that a person presses and a sense closes is pressed while either
  holds it. A sense says when the contact is closed, whatever `normally`
  says: of a button that is closed at rest, a person's press opens it while
  it is held, and otherwise it is as its sense says.

## A person's hand

A run may be given what a person does to the machine over time (D210): turns
a knob, presses a key along its travel, moves a lever, holds a part still and
lets it go, pushes a box. The hand is outside the machine. On a joint it is a
grip that moves along the path the person means, pushing with no more than a
person's force; on an object it is a force a person gives at a point. What
follows is the physics': the mechanism's masses, springs, ends, friction, and
contacts decide where the machine goes, and a hand that cannot move what it
pushes stops there, pushing with its most.

```json
"hand": [
  { "at": 0.2, "move": "knob", "by": 360, "in": 1 },
  { "at": 2, "move": "lever", "to": 90, "in": 0.5, "point": [55, 0, 3], "most": 0.5, "for": 1 },
  { "at": 3.5, "hold": "lid" },
  { "at": 4, "release": "lid" },
  { "at": 1, "push": "box", "point": [0, 0, 10], "force": [0, 2, 0], "for": 0.5 }
]
```

- **An action** is one of `move`, `hold`, `release`, and `push`, at `at`, in
  seconds of the run, from 0 to its end. An action on a joint or an object
  lasts from `at` until `for` seconds after it where it gives `for` (more
  than 0), until the next action of the hand on the same joint or object,
  or until the end of the run, whichever is first.
- **`move`** names a joint of the world's own file: a parameter with a
  range, or one without ends. `to` is the value the hand takes it to, or
  `by` how far it takes it from where it stands at `at`, in the joint's
  own unit; a target beyond an end of the range is that end. `in` is the
  time the hand takes, in seconds, 0 unless given: its path goes from where
  the joint stands at `at` to the target along the path of least jerk, as a
  person's hand moves from one place to another (Flash and Hogan, "The
  coordination of arm movements", J. Neurosci. 5(7), 1985): start + (target
  − start)(10s³ − 15s⁴ + 6s⁵) at the share s of `in`, which sets off and comes
  to rest with no speed and no acceleration, and passes half the way at half
  the time. With `in` 0 the target is there at once, and the hand pushes the
  joint there as fast as its force moves it. After its path the hand holds
  the joint at the target.
- **`hold`** names a joint: the hand holds it where it stands at `at`.
- **`release`** names a joint or an object: the hand lets go of it.
- **Where the hand holds**, `point` of a `move` or a `hold`: a point of the
  world, in millimetres, where the hand takes the joint's body as the world
  file places the objects at the run's start; it moves with the body.
  Unless it is given, the hand takes a hinge's body at its point farthest
  from the axis, where a person turns it most easily: a knob by its rim, a
  thumb stick by its tip, a lever by its end, a lid by its far edge. A
  press of a control takes it so too. On a slide the hand pushes along the
  slide wherever it holds.
- **`most`** is the most force, in newtons, that the hand gives a slide, or
  the most torque, in newton-metres, that it gives a hinge. Unless the
  action gives it, it is a person's strength, said in the report as
  typical: **40 N at the point where the hand holds**, along the way the
  point moves. On a slide that is 40 N; on a hinge, 40 N times the point's
  distance from the axis, its reach: 0.4 N·m at the rim of a knob 20 mm
  across, 0.6 N·m at the tip of a thumb stick 15 mm long, 2.4 N·m at the
  end of a lever of 60 mm, 6 N·m at the edge of a lid 150 mm deep. One
  method gives a knob, a thumb stick, a lever, and a lid each what a hand
  at them gives.
  - The figure is what nearly every adult gives, with a fingertip or with
    a hand in any direction. A fingertip: the tip pinch of the 5th
    percentile man, thumb tip to index finger, is 60 N in a momentary hold
    (MIL-STD-1472G, Figure 23, p. 80), and the standard takes two thirds of
    each of its figures for women (5.1.4.3.2, p. 80): 40 N. A hand: with the
    arm forward, the same man's preferred arm gives 62 N in its weakest
    directions, up and outward (Figure 23, its shoulder flexed 90°), two
    thirds of which is 41 N. The standard's figures are of U.S. military men
    at the 5th percentile; two thirds of them stand for the 5th percentile
    woman, below whom some 5% of women and almost no men fall. So the hand
    is a weak adult's, and a hand that stalls is one a person could not
    move: the mechanism holds it, not a weak finger.
  - A hand that grasps a handle and pulls gives more: the 5th percentile
    woman's one-handed pull is 103 N standing, at 100 cm, and 106 N seated
    (MIL-STD-1472G, Table XLI, p. 210). A crank or a stiff lever that needs
    more than 40 N at its handle is given its `most`.
  - MIL-STD-1472H (2020) supersedes the G revision; its file is larger than
    the fetch tool reads, so the figures are G's (2012).
  - The figures of the FAA's Human Factors Design Standard (HFDS 2003,
    chapter 6) are what a control should resist at most, a rule of its
    design, and not a person's strength: 11 N for a push button pressed by
    one finger (Exhibit 6.1.5.8.1, p. 6-34). A finger that holds a control's
    key at the end of its travel with more than that is said in `notes`,
    not as a finding: a person presses it, and it is stiffer than a push
    button is made.
- **The grip.** The hand holds its joint by the solver's motor of the
  joint: as stiff as gives its `most` a tenth of a millimetre off its path
  on a slide, or a tenth of a degree on a hinge, damped critically for what
  the joint moves, and never more than its `most`. The solver's motor is
  given the place the path is at as the step starts and the path's speed
  over the step, and holds the place that moves on at that speed through
  the step's substeps (D224, world-physics.md, "Units and the step"): the
  joint follows the path neither ahead of it nor behind, a knob of 360° in
  1 s within some hundredths of a degree at a person's strength or a tenth
  of it. So the joint follows the path within that give while the
  mechanism asks less than the hand's most, and stands where it asks more.
  The force or torque the grip gives is its law at the end of a step: its
  stiffness times how far the joint is from where its path is then, with its
  damping times how much slower it goes, held within its `most`; that is the
  force it holds with once its path stands, and its `most` wherever it gives
  it. Along a path that moves, the law of a grip stiffer than the step
  follows is the solver's place within its give rather than its force. The
  grip is the motor of its joint, and a joint's `friction` is the joint's
  own row beside it in the solver (D209), so a hand turns a joint against its
  friction as against any load.
- **`push`** names an object of the world's own file: `force` is the force,
  three numbers in newtons along the world's directions, and `point` the
  point of the object it acts at, in the object's own coordinates (those its
  `at`, `rotate`, and `turn` move), `[0, 0, 0]` unless given; the point
  moves with the object. It acts on the object's body at that point in
  each step of the action, whatever the body does: a free box slides or
  tips, a jointed part goes as far as its joint lets it, and an object that
  stands takes it into the ground. A `touch` of the object that names no
  `by` counts the push among what presses on it.
- **What the hand is not.** It has no mass of its own and nothing touches
  it: it acts on its joint, or at its point, alone. A joint an actuator
  drives is the actuator's, and an action on it is refused in words that
  name the actuator. A joint that moves no body of the run (its objects
  touch nothing, or are moved where their placements put them) is set by
  the hand along its path exactly, and the hand gives it no force.
- **Joints a hand moves.** A parameter of the world's own file that a hand
  moves or holds is a joint of that run, as a drive's is: without a range, a
  joint without ends, as the knob of an encoder that turns for good.
- **A hand that stalls.** A move whose joint has not come within the hand's
  give of its target, and has come no nearer it than that give for 0.2 s
  while the hand pushed with its most, is held: the finding `stalled` at
  `hand[N]`, the action's place in the request (or at the control's object,
  for a press), from when it last came nearer. What holds it may give and
  ring as a person pushes it, a contact under some tens of newtons, and that
  is no way on. It names the joint, where it stands and where
  the hand would take it, what holds it (an end of its range, a body its
  bodies touch, or the mechanism's load: its springs, its weight, its
  friction), and the force or torque the hand pushed with, its `most`.
- **What the report says** of the hand, in `hand`: each action in the order
  of the request, a press of a control that a finger presses among them as
  `press` with its control's object, and the joint it moved:

  ```json
  "hand": [
    { "move": "knob", "at": 0.2, "start": 0, "to": 360, "reached": 1.2, "end": 360, "until": 3, "force": 0.000012, "most": 0.0013, "unit": "N·m", "reach": 10, "typical": "a person's 40 N at 10 mm from the axis, 0.4 N·m" },
    { "press": "key1", "joint": "k1", "at": 0.5, "start": 0, "to": -4, "reached": 0.501, "end": -3.999, "until": 0.6, "force": 0.6, "most": 40, "unit": "N", "typical": "a person's 40 N" },
    { "push": "box", "at": 1, "until": 1.5, "force": [0, 2, 0], "point": [0, 0, 10], "moved": 31.88 }
  ]
  ```

  `start` and `end` are where the joint stood at `at` and when the hand let
  go of it (or at the end of the run), `to` the target, `reached` when it
  first came within the hand's give of it, `until` when the hand let go,
  `force` what the grip gave at that moment and `most` the most it gave
  from the end of its path on, in `unit`; `reach`, of a hinge, how far from
  its axis the hand held it, in millimetres; `typical` says the hand's
  `most` where it is a person's strength; `stalled`, from when the hand was
  held. A
  joint that moves no body has a `note` that says so in place of the
  force. A push says its
  force, its point, and how far its point `moved` while it pushed, in
  millimetres. Each value is given to a millionth of its unit, a force to
  three figures. A joint a hand moved is in `joints` as every joint the
  run moves.

## What the world does not model

A run of a world works out what its bodies do, its circuits carry, and its
bodies of heat take. What it does not model, the moisture of a pot's soil,
light, humidity, a gas, the air of a room over a day, a sensor of a board
may read all the same: the run is given it, and says that it was given and
not worked out (D210).

```json
"sense": { "pcb.U5": { "moisture": "soil0 - 0.02 * t + 0.08 * water" } },
"ambient": "20 + 5 * sin(t / 86400 * 360)"
```

- **`sense`** gives parts of the world's boards, each written as a drive's
  part is, what they read over the run, by the thing each reads, in the one
  form a board alone takes ([running a board, "The command for
  agents"](board-running.md#the-command-for-agents)): an analog sensor its
  own quantity, whatever it is, one value for each of its outputs; a sensor
  chip each quantity it senses; a potentiometer its `wiper`; an encoder its
  `cycles`. Each value is a number, or an expression of `t`, the time of the
  run in seconds, and of the world's parameters, its joints among them, as
  the file's expressions are: so the soil of a pot gets wetter as the joint
  of its pump turns. A parameter of the world named `t` is the time here.
- What a sense of the world sets of a part is the world's: given by the
  request too, it is refused in words.
- What is given is set as a sense of the world sets its part: at the end of
  each step of the physics, through the part's own figures (an analog
  sensor's `every`, `delay`, and `noise`; a sensor chip's rate, filter, and
  noise by its registers), and an encoder's edges each at its own time
  ([senses](#senses)).
- **The air** (`ambient`) is a number, or an expression of `t` in quotes,
  from −40 to 125 at every moment of the run: a body of a board loses its
  heat to the air of each moment, and so follows it by its own time
  constant; a thermistor that reads the air, and a sensor chip's
  temperature where its model names no body, take the air of each moment.
  The heat a regulator and a MOSFET take is rated with the air at the run's
  start.
- **What the report says.** Each board's report has `given`, as a board
  alone's has ([running a board, "The command for
  agents"](board-running.md#the-command-for-agents)): each part the request
  gave something, by the thing it reads, with its unit and what it was at
  the start and the end, its least and its most; and its `notModelled` says
  that what `given` holds is the request's and not worked out. An expression
  that cannot be worked out at a moment of the run (a value it divides by
  that comes to 0) gives 0 there.
- **The schematic draws the part as the sensor it is**, a box with the mark
  of what it senses: of a quantity the run does not work out, its unit over
  the word `given` ([the schematic](schematic.md)).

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

## Heats

An object of the world may show how hot a body of a board is: the block of
a hot end, a heated bed. While a run heats the body, the world view draws
the object by the body's temperature (D189).

```json
"heats": [{ "object": "hotend", "body": "pcb.hotend" }]
```

- `object` names an object of the world; `body` a body of a board the world
  holds ([bodies](#bodies)), written as the board's object, a dot, and the
  body's name, as a drive's part is. An object shows one body at most, and
  one body may be shown by several objects. An object may show a body and
  a light both, and be a control.
- The body is its board's, with the heaters, the thermistors, and the fans
  of its board file; the object is its shape, where the world has it, as
  the object of a lamp is the shape of a board's light
  ([where a body is](#bodies)).
- An error of the file, each at its place: an entry that is not an object;
  an `object` that is no object of the world; a `body` that is not written
  as an object, a dot, and a name, or whose object is none of the world's
  boards; an object that shows a body twice; a field it does not have. A
  body that its board does not have is said when the world is run, as a
  light's part that is no light is, since the world file is read without
  its boards.
- `check`, `picture`, and `export` read `heats` and leave them out; the
  report of a run says each body as it always does, in its board's `heat`.

## Displays

An object of the world may show a display of a board on one of its faces:
the glass of a screen in its case. While a run lights the display's pixels,
the world view draws them there (D207).

```json
"displays": [{ "object": "case", "part": "pcb.U5", "face": "shell.+z", "size": [21.74, 10.86] }]
```

- `object` names an object of the world; `part` a display of a board the
  world holds, a part whose model is `ssd1306`, written as a drive's part
  is; `face` a flat face of the object by its name
  ([worlds, "Naming faces and choosing edges"](worlds.md#naming-faces-and-choosing-edges)).
- The panel lies on the face, a tenth of a millimetre off it, centred on the
  middle of the face's box in its plane. Its size is `size`, its width and
  its height in millimetres, the active area its module's drawing gives
  (21.74 by 10.86 for a panel of 0.96 inches, 128 by 64); without `size` it
  is the largest rectangle of the panel's shape that the face's box holds.
- Its top is toward `up`, a direction in the world as the file places the
  object; without it toward the world's up, `z`, and toward `y` on a face
  that looks up or down there. Its first column is at the left of one who
  looks at the face from outside. The panel moves with the object.
- An object shows one display at most, and one display may be shown by
  several objects. An object may show a display, a light, and a body, and
  be a control.
- An error of the file, each at its place: an entry that is not an object;
  an `object` that is no object of the world; a `part` that is not written
  as an object, a dot, and a part, or whose object is none of the world's
  boards; a `face` that is not a name of faces; an object that shows a
  display twice; a `size` that is not two numbers above 0; an `up` that is
  not three numbers, or that lies along nothing; a field it does not have.
  A part that is no display is said when the world is run, since the world
  file is read without its boards. A face the object does not have, or with
  no flat piece, shows nothing: the world view draws no display there.
- `check`, `picture`, and `export` read `displays` and leave them out: a
  world file does not run, so its picture draws no panel. A picture of a
  run draws each display on its face with its pixels as the panel had them
  at the picture's moment, as the world view draws it (D214, [the command
  for agents](#the-command-for-agents)). The report of a run says the
  display in its board's `displays`
  ([running a board, "The command for agents"](board-running.md#the-command-for-agents)).

## Trails

A point of an object may leave a trail while the world runs: the tip of a
nozzle while its extruder feeds filament, a pen while it is down, a glue
gun, a cutter. The run records the path of the point where the world's
placements put it at the joints' values, in the world or on an object that
moves under it, and the report says what the trail is.

```json
"trails": [
  { "name": "print", "object": "nozzle", "point": [0, 0, 0], "while": "e", "on": "bed" },
  { "object": "nozzle", "point": [0, 0, 0], "while": "e" }
]
```

- `object` names an object of the world's own file. An object may make
  several trails (D190): the part a nozzle prints on its moving bed, and
  the line the nozzle went along in the world.
- `name` is the trail's name in the report and in the view: its object's
  name unless given, and written as an object's name is (D190). No two
  trails of a file have one name, so of two trails of one object, one at
  least has a `name` of its own.
- `on` names another object of the world's own file, on which the trail is
  made (D190): its path is in that object's own coordinates, those its
  `at`, `rotate`, and `turn` move, worked out again from the joints as the
  trail's own object is, so that the trail moves with it. A printer whose
  bed moves along `y` under a nozzle that moves along `x` prints its part on
  the bed: on the bed the nozzle's way is the square it prints, where in
  the world it is the line the nozzle went along. A trail without `on` is
  in the world's coordinates, as before.
- `point` is the point of the object, in its own coordinates: those its
  `at`, `rotate`, and `turn` move, `[0, 0, 0]` unless given. A nozzle whose
  tip is 30 mm below its origin is `[0, 0, -30]`. The point goes where the
  object's placement puts it at the joints' values, as the view poses the
  object for a joint's slider (D181): its `at`, `rotate`, and `turn` worked
  out again from the joints and from the parameters worked out from them.
- `while` says when the trail is made:
  - the name of a joint, for while it feeds, the way its value grows: the
    filament an extruder feeds, a spindle that turns. A stretch goes from
    one forward move of the joint to the next, however long the time
    between them (D190): the way of the point between two forward moves is
    the trail where it is no longer than twice the way between the two
    forward moves before them, or than twice the way between the two after
    them. The steps of an extruder that a firmware spreads over a move
    come each after the same way of the point, at any speed of the feed, so
    a move and the moves after it around its corners are one stretch;
    where the point goes further while the joint stands, as on a travel to
    where the next stretch begins, the stretch ends at the forward move
    before the travel, and the next begins at the one after it. A move of
    the joint back, as a retraction, ends a stretch, and so does the end of
    the run. The way after the last forward move of a stretch is not the
    trail: it is the travel to where the next begins. The second forward
    move of a stretch, with nothing before it to measure the way by, is
    measured by the way after it.
  - a condition of the joints, written as a sense's `closed` is, for while
    it holds: a pen that is down on the paper at 0, `"pen <= 0"`. A stretch
    begins where it begins to hold and ends where it last held; the point
    is followed wherever the joints take it while it holds, so a pen lifted
    through a band of `"pen <= 1"` draws a piece of 1 mm up and down.
- `color` is the colour the world view draws the trail in, `#rrggbb` as an
  object's (D189): the colour of what it lays, a filament's or an ink's,
  which is not the colour of the nozzle or the pen. A trail without it is
  drawn in its object's colour.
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
- **A height is kept** (D190): the path keeps the first and the last point
  of each part of the way that stays at one height, to a millionth of the
  world's unit, for more than 0.05 mm of its way. So a layer holds all of
  its length, and a way that rises by less than 0.05 mm at the end of a
  layer, as a nozzle that lifts at the end of what it prints, is not joined
  to the end of the layer in one slanted piece. A way that climbs by steps,
  as a spiral that a stepper lifts while it draws, holds each of its
  heights for as long as it does: each of those held for more than 0.05 mm
  is a layer of its own.
- The trail's length is the length of the polylines kept; its box is that
  of every point of its way.
- **Layers.** A layer is the trail at one height: the pieces of its
  polylines whose two ends are at one height `z` to a thousandth of a
  millimetre, by that height. A piece that rises or falls is in none, as a
  path that climbs while it is made.
- **Where a stretch begins and ends.** A stretch begins at the feed's first
  forward move and ends at its last. A firmware that spreads the steps of a
  move evenly over it, as the rule of Bresenham does, takes the first
  of them part of a step's way into the move and the last part of one
  before its end, so that what the trail holds of each layer is shorter
  than the layer by up to the way of a step at each end: the trial's
  printer of D190, whose extruder steps once for each 0.323 mm of its
  nozzle's way, prints its square of 80 mm in layers of 79.838 and
  79.85 mm.
- The runner keeps the first 100,000 points of a trail's path, which the
  view draws; the length, the box, and the layers hold all of it.
- A picture of a run draws each trail as far as it was made at the
  picture's moment, as the view draws it (D214, [the command for
  agents](#the-command-for-agents)); `picture` of the file draws none.
- A trail is worked out again whenever a joint it reads moves: a joint of
  its object's placement or of its `on` object's, or one a parameter of
  either placement is worked out from, and the joint or the joints of its
  `while`. When one actuator moves several joints, the trail takes the
  point once, after all of them moved.
- An error of the file, each at its place: an object that is none of the
  file's, an `on` that is none of the file's objects or is the trail's own
  object, in which its point stands still, a `name` not written as a name,
  two trails of one name, a `point` that is no list of three numbers, a
  `while` that is neither a parameter of the file's own nor a condition, a
  condition that cannot be worked out, a `color` that is not written as
  `#rrggbb`, and a field the trail does not have. A trail whose joint no
  drive moves is never made, which is no error: its length is 0.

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
  ([how a body follows time](#how-a-body-follows-time)). A stepper's driver
  takes its supply's voltage there, through which it pushes its coils'
  current until the next such moment, and a board's stepper alone stands
  there once it has not stepped for twice the time between its last two
  steps (D238). This is the one place where a part's state follows time; a
  thermistor takes its body's temperature there, as a sense's wiper is
  taken where its joint moves.
- **Trails.** A trail takes its point at the moment a joint it reads moves,
  after the senses of that moment ([trails](#trails)): where the placement
  of its object puts it, and for a trail made on an object, taken back
  through that object's placement at the same moment into its own
  coordinates (D190).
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
  text is sent to a board's serial input, at any of its ports; and a
  board's runner is given lines to send to a port a line at a time, each
  after the board answers the one before (D190, [running a board, "Serial
  input"](board-running.md#serial-input)), and stops sending them when it
  is told to.
- A joint that no drive moves is set at any moment, as a hand turns a knob or
  opens a lid: it stands at the value at once, within its range, and every
  sense that reads it is worked out again then. A joint that a drive moves is
  the run's, and is not set from outside. This is the world view's slider,
  a hand that holds the joint where it is set with no bound to its force.
- A person's hand acts at any moment (D210): an action of `hand` begins now
  and lasts until it is let go, the runner told nothing of its `for`
  ([a person's hand](#a-persons-hand)); a press of a control that moves on a
  joint is such a finger, and its release lets go.
- At any moment it says the joints' values, by their names, together, which
  is what poses the world's bodies; each board's lights, serial text, and
  runner; each actuator's motion; each sense's state; and the findings.
- At any moment it says each trail's path so far, by the trail's name, the
  polylines kept with the stretch that is being made, its length, and
  whether it is being made now: while the way since the feed's last forward
  move is no longer than twice its last piece, for a trail made while a
  joint feeds; and each board's runner says the temperature of each of its bodies
  now, and how long a heater of it has carried a current since the start.
- At any moment it says what a trail's path grew by from a point of it on,
  which is what the view draws (D189): the points kept for good from that
  point on, as many as it is asked for at most, each with whether it begins
  a polyline; and once every point kept for good is given, the stretch
  being made after them as it stands, which the points to come may change.
  A point is kept for good when nothing changes it after: every point of a
  stretch that ended, and every point but the last of the stretch being
  made, whose last point the next point kept takes the place of where the
  three lie on one line. The stretch as it stands is kept to the tolerance
  piece by piece as it grows, from the last point it kept before where it
  stood when last asked: every point of its way is within 0.05 mm of it, and
  asking for it at each frame costs what it grew by: 0.35 ms a look of a
  dense zigzag, measured in Node, where working it all out again took 4.3 ms.
  What is kept for good is worked out as before.
- At any moment it says where each loose body stands and how it is turned,
  each motor's mean current over the last step of the physics, the one its
  torque was of, and whether the bodies of two objects touch (D249): what a
  request's `expect` looks at, with the joints, the senses, and the boards'
  nets and currents.
- `report()` ends it and says what the run did.

## A run in the world view

The [world view](worlds.md#the-world-view) plays the run of the world it
shows: the boards run their firmware, the bodies move with the joints, the
lights of the boards light on their bodies, a person presses the world's
controls with the pointer, and reads and answers what each board sends. The
world in the window is the twin of the machine on the desk: an agent writes
the files and the firmware, and a person watches the machine and tries it.

- **The two states** (D215). The view of a world that can run has a switch
  at its top, **Arrange** and **Run**. In Arrange a hand changes the world;
  in Run the world runs. A
  world can run when its own file holds a board and has a drive, or holds a
  board with a microcontroller or logic of its own. The view opens in
  Arrange, and nothing runs before Run is pressed, which starts the run.
  Arrange ends it and puts the world back as it was arranged.
- **The control.** In Run the view has Stop after Fit, with the world's time
  beside it, as the
  [board view](board-running.md#a-run-in-the-board-view) has them. Stop ends
  the run and leaves the world where the run left it, and is then Run, which
  goes on from there. Closing the view and another view
  of the file shown in its place end the run too.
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
- **Displays** (D207). A display that the world's `displays` shows is drawn
  on its object's face as the run gives its pixels, a lit one in the
  panel's white at the strength of its contrast and a dark one black, each
  a square of its own while larger than a pixel of the view and blended
  with its neighbours when smaller, and moves with the object's body. The
  worker tells the window the pages of a
  panel that changed, at most 30 times a second, and the view puts only
  those into its picture of the panel. When the run stops the panel is
  drawn no more and its face shows its own colour again, as a light goes
  dark.
- **Heat.** How hot each body of the boards is stands in the numbers of the
  run, with whether a heater of it is on, and an object that the world's
  `heats` names is drawn by its body's temperature (D189): a person sees
  the hot end and the bed heat as the firmware holds them.
- **Trails.** Each trail is drawn in the world as it grows, as a thread of
  printed plastic along its path, and stays after Stop: a person sees the
  part a printer prints (D189), on the bed that moves under the nozzle where
  the trail is made on the bed (D190).
- **Serial text.** What each board sends stands in the strip at the top of
  the view, with a field for each serial port of its microcontroller that
  sends text to the board: a person sends a printer its G-code and reads its
  replies; and a button beside the field sends a file of the workspace a
  line at a time, each after the board answers the one before, as a host
  sends a printer its job (D190).
- **Findings.** Each finding of the run is a line of the strip, in the words
  of the report: the world's own and each board's.
- **The numbers of the run.** What the run says that the bodies do not show,
  each body's temperature, each sense, each joint without ends, and each
  motor's speed, is a list at the top of the panel while the world runs.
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

- *The two states* (D215). The switch stands at the top of the world's
  room, in the middle, its two words side by side in one frame, the one that
  holds filled; a world that cannot run has none. The Tab key reaches the
  word that holds, and the arrow keys go to the other and choose it; a press
  leaves the keyboard on the world. In Arrange the world stands as the file
  has it, or as the sliders of its joints have it.
  - Run is a state of the view in which the files of the world are changed
    by no hand in it: the grid of the ground and the handle of what is
    selected are gone, Delete and Backspace remove nothing, the fields of
    the numbers show what the files have and take no text, and no joint has
    Write. Looking and pointing, selecting, what is hidden and seen through,
    the section, and the sliders of the joints that no drive moves are as
    before. A change of a file by an agent or in Source starts the run
    again.
  - Arrange puts the world back as it was when Run was chosen: each joint
    where it stood, where a slider had moved it too, and each body that lay
    loose where the file has it. The trails go, and the run's lines, its
    texts, its time, and its numbers.
  - Escape, with nothing selected, goes from Run to Arrange, whether the
    world runs or stopped, and from there as before.
  - A world that a change of its file leaves with nothing to run goes to
    Arrange. An error of the file keeps the state, as it keeps the look.
  - While another view of the file is shown in its place the state stays:
    in Run the world is then stopped. A view that is opened anew is in
    Arrange.
- *The control.* As the board view's: Stop and Run show their word after a
  square and a triangle, after Fit with a gap, in Run alone. It is a button
  of the view's
  controls: the Tab key reaches it and Space or Enter presses it, a press
  with the pointer leaves the keyboard on the world, and what reads the
  window aloud is told "The world runs" and "The world stopped". It has no
  key of its own and is no command. A world whose board names no firmware
  for its microcontroller has Run all the same, and the run says why it
  cannot begin: a world with a drive or a microcontroller is meant to run,
  and the line says what to give. A world whose own file holds no board has
  no Run, unless it has a part that lies loose (`"moves": "free"`), which
  runs under physics with no board (D193).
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
  the numbers of the run that changed; and what each trail grew by (D189,
  below). The time at least ten times a second. The joints are what moves, and a move told 30 times a second
  steps on a screen of 60 or 120 frames; the view draws at most once a
  frame, however often it is told.
- *The start.* The run starts the joints where the view has them when Run is
  pressed: where a preview moved them, and else where the file has them. A
  machine keeps the place of its parts when its board is reset or flashed,
  and so does its twin: a person who set a knob or moved a carriage sees the
  firmware start from there. After Stop the world stands where the run left
  it, and Run goes on from there; Arrange puts it back as it was arranged.
  A new start, on a change of a file, puts the joints that a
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
  then on. It has no Write: what Run moved is written by no hand (D215).
  After Stop the sliders move the joints as in Arrange, from where the run
  left them, for the next Run, and Reset puts a joint back where the file
  has it.
- *A body taken by hand* (D217). While the world runs, the pointer over a
  body that the physics moves, one that lies loose or one on a joint, is a
  hand that can take it, and looks so. The main button going down on it and
  the pointer moving on, by more than a click allows, takes the body at the
  point of it under the pointer; a press let go where it began is a click
  and selects, as before. A control is pressed and is not taken, and what
  stands is not taken.
  - *Where the hand pulls.* The point follows the pointer across the view:
    the hand pulls it toward where the line under the pointer meets the
    plane through the point, where it is now, that faces the eye. So a pull
    brings the point neither nearer the eye nor farther from it, and a look
    from another side pulls along other directions.
  - *With what.* The hand holds the point as [a person's
    hand](#a-persons-hand) holds a joint (D210): by a spring of 20 Hz,
    critically damped, on what the body weighs at that point, and with no
    more than the 40 N of a person's push. Far from the place it comes no
    faster than those 40 N stop in the way that is left while they carry a
    loose body's weight.
  - *What a body weighs at the point.* Of a loose body it is its mass, less
    as a pull at that point turns it about its centre. A body that joints
    hold to what stands, a lid, a drawer, a carriage, the arm of a pan and
    tilt, lets the point go only as its joints slide and turn. The point
    weighs there what the whole mechanism weighs at it as it stands now:
    every body of it, through every joint of it, each joint's actuator's
    rotor as the joint sees it. The hand pulls along the ways the joints
    let the point go and no other; what of the pull goes across them, the
    joints would take. So a carriage on a geared motor, whose rotor is kilograms at the slide,
    comes to the hand and stops there, and turns its motor as it goes. A
    loose body with the bodies on its joints, a cart with its wheels, is one
    mechanism in the hand in the same way, whichever of them the hand
    took, with the loose body's three moves and three turns beside its
    joints. So a cart lifted by a wheel hangs from the hand
    as it would by its body, and the wheel still turns in the hand. What follows is the physics': a light body comes
    to the pointer in some hundredths of a second and stays there 0.6 mm
    low, the give of that spring under its weight; one of some kilograms
    follows slowly; one that weighs more than 40 N is not lifted, and is
    dragged only where the ground's friction lets 40 N drag it; a lid
    turns on its hinge and stops at its end; and what the body touches is
    pushed by it.
  - *What the hand does not hold.* It holds one point and no turning. A
    body taken away from its centre turns as it is pulled, and hangs from
    the point and swings as on a thread; nothing of the hand stops the
    swing.
  - *A joint a slider holds.* Taking a body whose joint the person's slider
    holds lets go of that hold: one hand has it. The slider keeps the
    number the person gave it, and a drag of it holds the joint again.
  - *Letting go.* The button let go, Stop, Arrange, and a new start of the
    run each let go: from the next step on the body is the physics' alone,
    and falls, hangs, or lies.
  - *What shows it.* A dot at the point the hand took, and a line from it to
    the pointer's place, for as long as it pulls: the line's length is how
    far the hand is ahead of what it pulls. Beside the pointer stands the
    force the hand gives, in newtons to two figures (`4.2 N`): its mean
    since the window was last told, so that a body that swings does not
    make the number flicker. At a person's most, `40 N`, it has the colour
    of a warning: the hand pulls as hard as it can, and what does not come
    is held by more than that. The pointer is an open hand over what can be taken
    and a closed one while it pulls.
  - *What it is not.* The pull is told to the run as it happens and is in
    no file and no report: the command's hand is `hand` of its request
    (D210). The run in the view with a pull is no longer the command's run.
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
  next to nothing, and the shadow shows on every colour but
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
  a serial port, an entry of the strip, after its lines, for each port of
  the microcontroller from the start of the run (D189), in the order of the
  boards and of the chip's ports: the board's object, the
  pin it sends on, and its speed (`pcb: U1.PD1, 9615 baud`, without the speed
  before it sent); the text as the board view shows it, the newest 8,000
  characters in six lines of room, which scroll and stay at their end as the
  text grows unless they were scrolled up, and which can be selected; and
  under it a field, `Send to U1.PD0`, which names the port's receiving pin.
  An entry whose port has sent nothing is one line, its label and its field
  side by side, so that the four ports of an ATmega2560 take four lines
  until they send.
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
  under the heading "Run": each body of a board with its temperature
  (`150.3 °C`, D189, below), each sense by its part with what it holds
  (`closed` or `open`, a wiper's place from 0 to 1, an encoder's cycles),
  a sensor chip by its quantity, of three axes by each of its axes in its
  own directions (`pcb.U2.acceleration.x`, `-0.375 g`, D207, D210), each
  joint without ends with its value, and each DC motor's speed
  (`192.7 rpm`), in that order and each in the order of the file. They are
  the rows of one list that the worker tells as each row changes, to the
  figures it shows: what a run says that has no other place in the view is a
  row of it. Stop takes the list away.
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

What heat and trails are in the view, where the list above leaves it open
(decided 2026-11-30, D189):

- *A body's row.* Each body of each board of the world, in the order of the
  boards and of each board file's `bodies`, is a row of the numbers of the
  run before the senses: the board's object and the body (`heater.hotend`)
  and its temperature to a tenth of a degree (`150.3 °C`), with a flame
  before the figure while a heater of the body is on. A heater is on in a
  row when it carried a current at any moment since the worker last looked,
  so that a heater switched by a wave of a few hundred hertz is on, and one
  that a firmware switches on and off by a rule shows each switch; the
  flame takes its room when it is not shown, so that the figure stands
  still, and what reads the window aloud is told "heater on" after the
  figure. The worker tells a row when its tenth or its flame changes, as it
  tells every row.
- *An object drawn by its body.* While the world runs, an object that
  `heats` names is drawn in its own colour at the air's temperature, in the
  colour of heat at its body's `most` and above, and in between in
  proportion to the temperature: its colour mixed with the colour of heat
  by the share of the way from the air to `most`, before the light of the
  view shades it. The colour of heat is an orange red, `#ff4814`, the same
  under every theme, as the world's own colours are ([worlds,
  "Colours"](worlds.md#colours)): a person reads how near the body is to
  the most it takes, and a body at its `most`, which is `too hot`, is drawn
  in it whole. The air is the run's, 25 °C in the view. A body without
  `most` has nothing to measure its heat against: an object that shows it is
  drawn in its own colour, and the strip has one quiet line for it
  (`hotend: heater.hotend has no "most", and is not drawn by its heat: give
  it the most it takes`). A lamp of the world that is lit is drawn lit over
  the colour of its heat, and a held control darker, as before. Stop draws
  the object in its own colour, as it puts the lights out: the run's heat
  goes with the run, and the next Run starts each body where its board file
  has it.
- *A trail.* While a world runs, each of its trails is drawn in the world as
  its path grows: a tube 0.4 mm across, the bore of the common nozzle, along
  each polyline of its path, round at its ends and where its pieces meet,
  lit by the light of the view as the bodies are, so that its layers stand
  out of one another; and never thinner than 2 pixels, so that a long trail
  seen whole stays a line. A polyline of one point is a ball as wide. It is
  drawn in the trail's `color`, or else its object's colour
  ([trails](#trails)). It is no object: a click passes it, it is drawn
  whatever is hidden or seen through, and a section cuts it as it cuts the
  bodies, without a fill. The world's look does not fit it: Fit fits the
  bodies, and a trail lies where its object went. A trail made on an object
  (D190) is drawn where that object stands, in each frame, by the same
  placement that poses the object's body: the print moves with the bed,
  while the world runs, after Stop, and when a slider moves the bed.
- *What the worker tells of a trail.* In each frame that it grew: the points
  its path kept for good since the window was last told, at most 10,000 of
  a trail in one frame and the rest in the frames after; and, once those are
  told, the stretch being made after them as it stands, in place of what was
  told of it before ([the runner](#the-runner)). The window adds the points
  to the trail's buffer, whose drawn range grows, and writes the stretch
  being made after them: nothing told before is sent again or drawn anew,
  so that a trail of 100,000 points costs a frame what a short one does.
  The view draws the first 100,000 points of a trail since it was last
  taken away, the runner's own limit; while the world runs, a trail that
  came to them is one quiet line of the strip (`nozzle: its trail is drawn
  to its first 100,000 points`), as the machine goes on and its trail is
  drawn no further.
- *A trail after Stop.* It stays, with the world where the run left it, the
  stretch being made as it was last told. Run goes on from there, as the
  joints do: the next run's trail is drawn on after it, as a printer's part
  stays on its bed when the printer is started again. It goes when the joints
  that a drive moves are put back by a hand: Arrange, which puts the world
  back as it was arranged, and the Reset of a joint that a drive moves. It
  goes too with an
  error of the file that takes the place of the world, which forgets the
  joints' preview. A new start, on a change of a file, puts the trail back as
  it was at Run, as it puts back the joints a drive moves.
- *Every serial port.* Each port of a board's microcontroller has its field
  from the start of the run ([the serial text](#a-run-in-the-world-view)):
  a firmware that reads a second port and sends nothing until it is sent to,
  as one that takes a display's commands or a second board's, is reached
  from the start, which it was not when a port had its field only once it
  sent.

What a trail made on an object and a file sent a line at a time are in the
view, where the list above leaves it open (decided 2026-11-30, D190):

- *A trail by its name.* The view keeps each trail by its name, as the
  report does ([trails](#trails)), so the two trails of one object are two
  threads, each in its colour; the quiet line of a trail that came to its
  100,000 points names the trail (`print: its trail is drawn to its first
  100,000 points`).
- *A trail on an object.* Its points are told in the coordinates of the
  object it is made on and kept so in its buffer, and the scene draws the
  buffer through that object's placement at the values the joints stand at
  in the view, as it poses the object's body, so that the trail moves with
  it, while the world runs and when a slider moves it. The eye stands
  beyond it where it is drawn.
- *A file sent to a port.* While the world runs, each port's entry has a
  button after its field, `Send File…`, which opens the dialog of files at
  the folder of the world file, to pick one file. Its lines are sent to that
  port one at a time, each after the board sends a line that begins with
  `ok`, as the command's `"after": "ok"` does, without a bound of time: the
  answer of most firmware of printers and of most line protocols, which a
  person who sends a printer its job expects ([running a board, "Serial
  input"](board-running.md#serial-input)). The lines are those the command
  sends: a line of nothing but spaces and tabs is not sent. While it goes,
  the button is `Stop Sending`, which sends no more of it. Under the field
  it says what was sent: the file's name and how many of its lines were
  sent of how many, and on a second line the line that waits for its
  answer (`square.gcode: 12 of 24 lines sent`, `waiting for ok: G28`);
  once each line is answered, how many (`square.gcode: 24 lines sent, each
  answered`); and where Stop Sending stopped it (`square.gcode: stopped
  after 12 of 24 lines`). As it changes with each line of the file it does
  not widen the entry: where the entry is narrower, an ellipsis cuts each
  of its lines at its end. A file of more than 16 MiB, one that cannot be read, and one
  that holds a character whose code is above 255 are said on that line, and
  nothing of them is sent. A line typed in the field goes as before, in the
  turn of the bytes. The sending ends with the run: Stop, a new start, and
  the end of the run end it, and the line stays as it last was until the
  next Run. What the worker tells of it, in the frames it changed: how many
  of its lines were sent, the number and the text of the line that waits,
  and whether it ended. Nothing of it is written or kept.

## The command for agents

`basehalf --world` takes a form that runs a world:

```
basehalf --world '{"run": "conveyor.world.json", "for": 5,
                   "press": [{ "part": "startButton", "at": 0.5, "for": 0.1 }]}'
```

- `run` reads the world and the boards it holds, runs it for `for` seconds of
  its own time (1 when left out, at most 600), and prints the report.
- `press` presses controls: each with `part`, a board's button as `pcb.SW1`
  or a control's object, `at`, and `for`, in seconds; and for a control that
  a finger presses along its joint, `in` and `most` (D210, [controls](#controls)).
- `hand` gives what a person does over the run: each action a `move`, a
  `hold`, a `release`, or a `push` ([a person's hand](#a-persons-hand), D210).
  Refused in words: an action with none or two of the four, a field it does
  not have, a joint that is no parameter of the world's own file, one an
  actuator drives, an object that is none of the file's, a `move` without
  one of `to` and `by` or with both, an `at` outside the run, an `in` below
  0, a `most` or a `for` not above 0, and a `force` or a `point` that is no
  three numbers.
- `sense` gives the parts of the world's boards what they read over the run
  that the world does not work out ([what the world does not
  model](#what-the-world-does-not-model), D210), in the form of a board's run;
  `ambient` is a number or an expression of `t`.
- `serial` sends text to a board's serial input: `[{ "board": "pcb", "at":
  0.2, "text": "go\n" }]`; `board` may be left out where one board of the
  world has a serial port, and `pin` names the receiving pin of the port it
  goes to on a chip of several, as `"U1.PJ0"`, its first port unless given
  (D190). An entry may send a file or a list of lines in place of `text`,
  and send them a line at a time, each after the board answers the one
  before, as a host sends G-code to a printer and waits for each `ok`:
  `{ "board": "pcb", "at": 0.05, "file": "square.gcode", "after": "ok",
  "wait": 300 }`. Its fields, what it sends, and what the board's report
  says of it are those of a board's run
  ([running a board, "Serial input"](board-running.md#serial-input)).
- `set` gives parameters of the world other numbers for this run, a joint's
  start among them, as it does for `check`: each a number, or an expression
  of numbers in quotes, `{ "tilt": "atan(5 / 120)" }`, worked out as the
  file's are (D195); `ambient` is the air around every board, as for a
  board's run. `set` reaches a parameter of the world's own file or of a
  file it shares; a name that neither has is refused in words that say so,
  and where one of the boards the world holds, or a file a board shares,
  has the name, the words say which file has it and that sharing that file
  from the world's own reaches it ([worlds, "Sizes that files
  share"](worlds.md#sizes-that-files-share), D214).
- `watch` is a field of a board's run and not of a world's: a world's run
  that gives it is refused, as one that gives any field the form does not
  have, in words that list the form's fields. A net or a signal of logic is
  watched in its board's own run, with `press`, `sense`, and `analog`
  giving what the world would (D214 says it in the skill).
- `every` is the time between two samples of a joint, of a loose body, and
  of a body's temperature in the `heat` of a board's report, in seconds: a
  whole number of milliseconds. The samples are as far apart as it asks,
  2001 at most: a request that asks more is refused in words that name the
  least `every` it may ask (D195). Without it they are 0.1 s apart, or
  further apart for a run of more than 20 s, 201 at most. Before D195 an
  `every` of 0.05 gave samples 0.06 s apart in a run of 12 s.
- `"firmware": { "pcb": "build/probe.hex" }` runs a board of the world with
  another firmware than its board file names, by the board's object (D187),
  as `"firmware"` does for `basehalf --board` with `run`: the file is taken
  from the folder the command runs in. So a variant of a machine, a probe
  firmware or a mistake planted on purpose, needs no copy of the board file.
  An object that is no board of the world, a board without a
  microcontroller, and a file whose name ends in none of `.hex`, `.uf2`,
  and `.bin` (an RP2040's two, D208) are refused in words that say what
  there is; a file of the other chips' kind is refused as the board's own
  would be.
- `pictures` draws the world at moments of the run (D195): a list of 50 at
  most, each with `at`, the moment in seconds, from 0 to the end of the
  run, and `out`, the PNG it is written to, from the folder the command
  runs in, whose folder is made where it is not there; and as `picture`
  takes them, `view` (`iso` unless given), `size` (`[1200, 900]` unless
  given), and `objects` or `hide`. A picture is the world as the run had it
  at its moment, drawn as `picture` draws a world: what moves where the run
  put it, a loose body at its place and its turn and a jointed object at its
  joint's value, and the rest where the file puts it. Over it is drawn what
  the run made by that moment, as the world view draws it while the world
  runs (D214):
  - each trail as far as it was made, with the stretch being made as it
    stands: a thread 0.4 mm wide, or 2 points of the picture where that is
    wider, in the trail's `color` or else its object's, lit as a body is and
    hidden where a body stands before it; a trail made on an object is
    drawn where that object stood then;
  - each display of `displays` on its face, a tenth of a millimetre off it,
    with its pixels as the panel had them: a lit one the panel's white at
    the strength of its contrast, a dark one black, unlit by the picture's
    light, from the start of the run, where the panel is dark until its
    firmware lights it.

  They do not change what the picture frames, which is the bodies'. A trail
  is drawn unless the object it is made `on` is not drawn, and a display
  where its object is drawn. A picture at 0 of a world with no display, and
  no trail made at its start, is the one `picture` draws of the file, byte
  for byte. Before D214 a picture drew neither: the first benchmark's
  plotter drew its ink to a picture of its own from the report's `path`, and
  no picture showed its clock's display as a person sees it. A picture is
  not cut open, and
  the space two objects share is not drawn over it: what shares space at
  the start is what `check` says. A picture whose moment is beyond the run,
  whose file is not a `.png` or is another picture's, whose field is none
  of these, or that names an object the world does not have, or draws no
  object that has a body, is refused before the run, in words that say what
  is wrong and what there is.

  ```json
  "pictures": [{ "at": 0, "out": "frames/start.png", "view": "front" },
               { "at": 2.5, "out": "frames/pushed.png", "view": "front", "objects": ["belt", "part", "pusher"] }]
  ```

  An entry with `part`, a display of a board of the world written as a
  drive's part is (`"pcb.U5"`), is a picture of that display's panel at its
  moment, as a board's run writes one
  ([running a board, "The command for agents"](board-running.md#the-command-for-agents)),
  and takes no `view`, `size`, `objects`, or `hide` (D207):
  `{ "at": 2, "part": "pcb.U5", "out": "frames/screen.png" }`. A part that is
  no display of the world's boards is refused before the run.

- `expect` says what the machine is expected to do (D249): a list of
  expectations, each a quantity the run reports, a bound, and a time, which
  the report says held or failed ([what a run is expected to
  do](#what-a-run-is-expected-to-do)):
  `[{ "joint": "z", "above": 39.9, "from": 0.8 }, { "sense": "pcb.J4", "is": "closed", "by": 4 }]`.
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
  that cannot be read, an error of a board file, text for a board
  without a serial port, and what a board's run refuses of `serial`
  ([running a board, "Serial input"](board-running.md#serial-input)).
- It exits with 0 when the world ran and nothing was found, by the world or
  by any board, and each expectation held; with 2 when the world ran to the
  end of its time and an expectation failed (D249); and with 1 otherwise: a
  request that was refused or could not start, a run that left physics, and
  a run in which something was found and no expectation failed. So a run
  without `expect` exits as before D249, with 0 or 1.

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
  - `ends`, for a joint with a range, each time it came to an end, within a
    millionth of its range of it or held by it (D237), with the end, and
    when it `left` it, where it did;
  - `samples`, its value at 0, `every`, twice `every`, and so on, to the end.
  A value is given to a millionth of its unit.
- `senses` has each sense by its part: a `closed` one with the spans it was
  closed and how many `times` it closed; a `wiper` with its `start`, `end`,
  `least`, and `most`; an encoder's `cycles` with its value at the `end` and
  how many `edges` its two contacts made.
- `trails` has each trail by its name, its object's name unless the trail
  has one (D190), for a world with trails ([trails](#trails)). A trail with
  a `name` of its own says its `object`, and a trail made on an object says
  it as `on`, before the rest; every figure of a trail made on an object is
  in that object's coordinates:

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
  net of that board changed its level at the moment of it; a press of a
  latching control has `held`, whether its part is pressed after it. A press
  that a finger makes along a control's joint (D210) changed something where
  its part's sense closed while the finger held it.
- `hand` has each action of the hand and each press a finger made, in the
  order of the request (D210, [a person's hand](#a-persons-hand)).
- `boards` has each board's report by the name of its object, as `basehalf
  --board` with `run` gives it, with `actuators`
  ([in a board's report](#in-a-boards-report)), and with `streamed` where
  the request sent the board lines one at a time (D190).
- `findings` has the world's own, `stalled` and `lost steps`, each with
  `where` (the actuator, as `pcb.M1`; a hand's action, as `hand[0]`, or a
  control's object, D210), `at`, and its message, and `unphysical` where the
  run left physics, `where` the body that holds the most of the energy
  nothing gave it (D209, [world physics, "A run that leaves
  physics"](world-physics.md#a-run-that-leaves-physics)). The run stops at
  the step it left physics in, and `ran` says when: the boards' reports, the
  joints, and the senses end there too. A board's own findings
  are in its report.
- `ok` is that the world found nothing and every board's report is `ok`. It
  says nothing of `expect`: whether the machine did what it was built for is
  `expected` (D249).
- `expected`, after `ran`, where the request gave `expect`: each
  expectation as the request gave it, with its `result`, `when`, and
  `value` ([what a run is expected to do](#what-a-run-is-expected-to-do)).
- `written` lists the pictures the request asked for, in its order, where it
  asked for some (D195). A picture that cannot be written ends the report
  with `ok` false and an `error` that says why; those before it are
  written.
- `notModelled`: as [world physics](world-physics.md) says, "What the report
  says"
  A world with trails adds: "A trail is the path of a point: what it lays,
  its width, its height, and the solid it makes, are not modelled."
- No list is longer than 200 entries; beyond that the report gives the
  count, as a board's does.

### What a run is expected to do

A machine is built for something: a carriage that stays up while its driver
is off, a robot that stays on its wheels as its board tilts, beads that flow
through a throat. Before D249 a run said what happened and left the agent
to read it from the samples: in the real-failure trial of 2026-12-12 the
carriage that fell, the robot that tipped, and the beads that arched were
each found only by reading samples, with `findings` empty, and each case
needed its verdict by hand. What the machine is expected to do is no part of
the world or of its boards, which say what exists (D196): it is the
request's, the outside of the machine, as a test bench's limits are, given
beside the presses and the hand that drive it.

`expect` is a list of at most 200 expectations. Each names one quantity
that the report gives, by one of seven fields:

- `joint`: a joint of the world, by its parameter: its value, in millimetres
  of a slide or degrees of a hinge, as `joints` gives it.
- `object` with `of`: a body that lies loose, by its first object, as
  `objects` gives it: `x`, `y`, or `z`, where the centre of its mass stands,
  in the world's millimetres, or `turned`, the angle in degrees it is turned
  by from how it stood at the start.
- `touch`: two objects of the world, as `["rearWheel", "floor"]`: whether
  their bodies touch, `touching` or `apart` by `is`, as the physics finds
  them after each of its steps and the report's `contacts` counts a pair
  that touched. A pair apart for a step is apart then, where the report's
  spans join two less than 10 ms apart.
- `current`: a part of a board, as `pcb.J2`: the current it carries in
  amperes, its mean over the millisecond that ends at the moment, as a meter
  that reads each millisecond does, as a size whichever way it flows. Of a
  motor that the world drives, the mean of its winding's current in that
  millisecond, by which the physics turned it; of another part, what its
  board's run counts that it carried (D194), which takes a part's current
  as it is at the start of each state of the circuit and of each
  millisecond, and holds it to the next: exact where a state holds its
  currents, as a resistor's behind a pin, and the left end of each piece
  where a winding's current changes within a state, as a bridge's under a
  wave. A part of a board whose currents are not worked out has none, and
  is refused.
- `net`: a net of a board, as `pcb.VM`: its level, `high` or `low`, by `is`,
  or its voltage in volts by a bound, where the currents of its state are
  worked out and a source reaches it.
- `sense`: a sense, by its part as `senses` gives it (`pcb.J4`), or by an
  axis of a sensor chip's quantity (`pcb.U2.acceleration.z`): a switch's
  contact, `closed` or `open`, by `is`; a wiper, a sensor's reading, or an
  encoder's cycles by a bound.
- `finding`: a kind of finding of the world or of a board, as `stalled`,
  `lost steps`, `over rating`, or `no power`, and `where`, its place as the
  findings give it, a board's with its object before it (`pcb.J2`), to name
  one place: `present` or `absent` by `is`.

Its bound is one of `above` a number, `below` a number, and `within` the
least and the most of two, both of them included; or `is` a state. Its time
is one of three:

- `at`: the moment, at which it holds.
- `from` and `to`: throughout, at every millisecond of the run from `from`
  to `to`, both included; `from` is 0 and `to` the end of the run unless
  given, so an expectation with no time holds throughout the run.
- `by`: once, at some millisecond from `from`, 0 unless given, to `by`.

Each time is a whole number of milliseconds, from 0 to the run's `for`, as
the physics steps; `to` and `by` are not before `from`. A current's moment
and a touch's are 0.001 s or later: the first millisecond, and the first
step of the physics, end then. A finding is made
once for each kind at each place, at the moment it was first so: `present`
holds where one of its kind, at its place where it names one, was made at
a moment of its time, and `absent` where none was.

The quantity is looked at, at each moment of its time, after what the
request does at that moment, a press, a hand's action, a text: a joint, a
place, a net, and a sense as the run has them at the end of that
millisecond's step. The run is the same however often it is looked at:
the runner says what it does at a time the same however it was advanced
([the runner](#the-runner)), so a run with `expect` reports what it reports
without it, and `expected` beside it.

`expected` in the report has each expectation as the request gave it, in
its order, with:

- `result`: `held`, `failed`, or `undecided`, where the run stopped before
  the expectation's time was over (it left physics) and nothing before
  decided it;
- `when` and `value`, the moment that decided it and the quantity then: of
  `at`, that moment; of a time throughout, the first moment it did not
  hold, or where it held, the moment of a bound of numbers it came nearest
  to its bound; of `by`, the first moment it held, or where it failed, the
  moment of a bound of numbers it came nearest to its bound; of a finding,
  the first finding of its kind and place within its time, with its message
  as `value`. A state that held throughout, or never held by its time, and a
  finding `absent` that held or `present` that failed, have none. A value is
  given as the report gives its quantity: a joint's to a millionth of its
  unit, a place to a thousandth of a millimetre, a turn to a thousandth of a
  degree, a current and a voltage to four figures; a level and a state as
  their words; a net that no source reaches as `none`, which no bound of
  numbers holds.

```json
"expect": [{ "joint": "z", "above": 39.9, "from": 0.8, "to": 2 },
           { "object": "robot", "of": "turned", "below": 5, "to": 6 },
           { "touch": ["rearWheel", "board"], "is": "touching", "from": 0.5 },
           { "current": "pcb.J2", "below": 1.5 },
           { "finding": "stalled", "is": "absent" }]
```

```json
"expected": [{ "joint": "z", "above": 39.9, "from": 0.8, "to": 2, "result": "failed", "when": 0.912, "value": 39.81 },
             { "object": "robot", "of": "turned", "below": 5, "to": 6, "result": "held", "when": 6, "value": 0.007 },
             { "touch": ["rearWheel", "board"], "is": "touching", "from": 0.5, "result": "failed", "when": 3.862, "value": "apart" },
             { "current": "pcb.J2", "below": 1.5, "result": "held", "when": 0.503, "value": 0.6123 },
             { "finding": "stalled", "is": "absent", "result": "held" }]
```

The command exits with 2 where an expectation failed in a run that kept to
physics to the end of its time, whether or not something was found
([the command for agents](#the-command-for-agents)). A request whose
`expect` is not so is refused before the run, as its other fields are, in
words that name the expectation by its place, `expect[2]`, and say what is
wrong: an entry that is no object in braces, a field it does not have, none
or two of the seven quantities, a `touch` that is not two objects, an
`object` without `of` or an `of` that is
none of the four, a `where` beside no `finding`, none or two of the bounds,
a `within` that is not two numbers, the least first, an `is` that is no
state of its quantity, a bound of numbers of a finding, `at` beside
`from`, `to`, or `by`, `to` beside `by`, a time that is no whole number of
milliseconds within the run or that comes before `from`, and a current's
moment or a touch's at 0. And once the world and its boards are read, before the run:
a joint that is no joint of the world, an object that is no loose body, an
object of a touch that is none of the world's, a board that is none of the
world's, a part or a net that is none of its
board's, a part of a board whose currents are not worked out, a sense the
run has none of, a state of a sense that reads a number or a bound of one
that reads a contact, and a kind that is no finding the run makes, each
with what there is.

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
- A stepper: `microsteps`, the last it stepped by, and for a driver that
  never stepped, what its model gives or its `MS` pins set as the run ended
  (D211; before D211 such a driver said 1 whatever its pins set); `steps`, with `forward`
  and `back`, the microsteps it moved; `turns`; `fastest`, the most steps in
  a second, by the shortest time between two steps, with its time `at`;
  `ignored`, the rising edges of `STEP` that moved nothing because the driver
  was not enabled or had no power; and in a world `lost`, the steps it lost
  at a joint's end.
- A servo: `angle`, where it stands at the end; `pulses`, how many commands it
  took, and `width`, the last; and in a world `stalls`.
- A motor of a board whose currents are not worked out has a `note` that says
  it stood still for want of them.
- `steady` (D187), for a motor, a stepper, and a servo where it moved at a
  steady speed for 0.1 s or more: the last such stretch, `from` and `to`; its
  speed then, `rpm` for a motor and a stepper (turns a minute) and
  `degrees` a second for a servo; `amps`, its mean current then, the
  winding's for a motor and what a stepper or a servo draws; and
  `supplies`, the mean current of each supply of its board then. So "the
  current with the belt at full speed" is the motor's `steady.amps`, and the
  board's draw then is `steady.supplies`. A speed is steady while it stays
  within 1% of what it was when the stretch began: a stepper's steps evenly
  spaced, a motor at its speed, a servo moving at its one speed.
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
- A world with `heats`, and a trail with `color` (D189), check, picture,
  export, build, and run as without them, byte for byte: `check`,
  `picture`, and `export` read them and leave them out, and the report of a
  run has nothing of them.
- A trail with `on` or `name` (D190) checks, pictures, exports, and builds
  as without them. A trail of a run from before D190 reports as before
  where its feed's forward moves came 10 ms apart or less, and the way
  between two of them was no longer than twice the way of those around it,
  as the tests' printers of D185 and D189 have it; one whose feed stepped
  further apart in time, which broke into stretches of one point, is now
  one stretch, and one whose travel between two stretches took less than
  10 ms is now two. A layer whose end a rise of less than 0.05 mm joined to
  a slanted piece holds all of its length. A request without `lines`,
  `file`, `after`, and a world's `pin`, and a board whose MOSFETs' gates
  its chip drove, report as before.
- A request without `expect` (D249) reports and exits as before, byte for
  byte.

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
- What the world view draws of a run's heat and trails is the view's
  (D189): the buffer of a trail that grows, its points four numbers each,
  in `workbench/basehalf/worlds/common/basehalfWorldRunTrails.ts`, which a
  test reads without a graphics context; and the scene, which draws each
  piece of a trail as one instance of a square that faces the eye, in which
  the tube is found where the eye's line meets it, its depth written there,
  so that 100,000 pieces are 400,000 corners and the GPU draws no more of
  the tube than is seen. It uses three.js (MIT), as the bodies do.
- The frame of a trail made on an object, and the rule of a feed's stretch,
  are the run of a world's (D190), in
  `platform/basehalfBoards/common/basehalfWorldRun.ts`; the height a path
  keeps is the path's, in `basehalfWorldTrails.ts`. Lines sent a line at a
  time are a board's run's, in
  `platform/basehalfBoards/common/basehalfBoardSerialHost.ts`, which the
  runner of a board holds for each port, so that the command of a board, of
  a world, and the window's worker send them the same way. The view draws a
  trail on an object through the placement the view poses its body by.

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

Power over time and the windings (D187), measured on 2026-11-30 on the same
machine, in Node, through the command, against the same runs on this
round's base, while other worktrees' agents kept the machine busy (a load of
17 to 24):

| What runs | The run's time | The machine's | At the base | Share of real time |
| --- | --- | --- | --- | --- |
| D182's conveyor, a motor by a wave of 976 Hz, in its world, the median of five | 10 s | 1.99 s | 1.88 s | 0.20 |
| The trial's conveyor board, its belt on a wave of 20 kHz from 0.5 s, of three | 3 s | 4.6 s | 3.93 s | 1.53 |

- A wave of 20 kHz is 40,000 changes of the circuit a second, and each
  enters its state, works it out again where the motor's speed moved, and
  follows the winding to it: such a board ran slower than real time before
  this round, and runs some 17% slower now; the window's worker plays it
  behind real time and says how far. The winding's second solve is made
  once for each state and pieces of its solve, and taken again where the
  state is worked out for another speed: without that, the trial's board
  took 6.0 s.
- The board worker's bundle is 274,608 bytes and the world worker's
  192,727, with this round's modules of power, windings, diodes, and steady
  stretches.

Trails on an object and lines sent as a host (D190), measured on 2026-11-30
on the same machine, in Node, through the command, each the median of five
taken in turn, while other worktrees' agents kept the machine busy (a load
of 5 to 17): the trial's printer of D190, an ATmega2560 at 16 MHz with its
firmware, homing from near its switches and printing its square of two
layers, 20 s of its run.

| What runs | The machine's time for 20 s | Share of real time |
| --- | --- | --- |
| Its job sent a line at a time after each `ok`, with its three trails, one made on the bed | 6.02 s | 0.30 |
| The same without trails | 5.90 s | 0.29 |
| The job's lines sent at the times the first run sent them, with one trail of the nozzle in the world | 5.86 s | 0.29 |
| The same on this round's base | 5.86 s | 0.29 |

- Three trails cost 2% of the run. The rule of the feed and the host that
  sends lines cost nothing measured beside the base's own run of the same
  lines: the chip is the run. The base's trail of the nozzle has a length
  of 0, its extruder stepping every 16 ms; D190's is 80.038 mm.
- The board worker's bundle is 297,864 bytes, where it was 289,383 on this
  round's base: it holds the host that sends lines, a trail's `on`, and the
  rule of the feed. The world worker's is 195,288, where it was 193,968:
  its reader reads a trail's `on` and `name`.

Waves that keep up (D192), measured on 2026-11-30 on the same machine, in
Node, against the same runs on this round's base, the median of three, while
other worktrees' agents kept the machine busy (a load of 11 to 30):

| What runs | The run's time | The machine's | At the base | Share of real time |
| --- | --- | --- | --- | --- |
| The trial's conveyor board, its belt on a wave of 20 kHz from 0.5 s, through the command | 3 s | 1.78 s | 4.61 s | 0.59 |
| The trial's conveyor in its world as its test asks, through the command | 7 s | 3.14 s | 6.79 s | 0.45 |
| The same world through its runner, a millisecond at a time | 3 s | 1.52 s | 4.41 s | 0.51 |
| A trial's printer through its runner with a host that sends its G-code, heating and printing | 330 s | 71.7 s | 93.6 s | 0.22 |

- Each change of the circuit is worked out as before, and what was worked
  out before is taken where working it out again gives the same to the
  last bit: the levels of each set of what drives them, a state solved
  again by the kept steps of its elimination, its windings by that plan,
  and a timer's count made in place where nothing falls in it
  ([running a board, "How a run keeps up"](board-running.md#how-a-run-keeps-up),
  which has the profiles). No wave is followed by its share of time.
- A world's expressions, a sense's condition among them, are parsed once
  and kept, 10,000 texts at most, and worked out from what was kept, with
  the value or the error that working them out while parsing them gives
  (criterion 42): a run of a world works its senses out again at each move
  of a joint.
- The board worker's bundle is 297,621 bytes, where it was 289,383 before
  D192; the world worker's 195,395, where it was 193,968, with its
  expressions kept parsed; the engine's 3,398,129, where it was 3,396,705.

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

Heat and trails in the window (D189), measured on 2026-11-30 in a real
window of 1440 by 900 points on a screen of 120 frames a second, on one
machine while other worktrees' agents kept it busy (a load average of 13 to
24), each over a stretch of 4 to 8 seconds, with the panel beside the world:

| What runs | Pictures a second | Behind real time, most (middle) |
| --- | --- | --- |
| A printer of an ATmega328P heating its hot end of 2 J/K and its bed, by a simple rule, before it prints: nothing moves, and the block and the bed are drawn hotter | 7.7 | 0.006 s (0.004 s) |
| The same printer printing a square of 20 mm in 24 layers, with four steppers at a sixteenth | 45.8 | 0.005 s (0.002 s) |
| A nozzle that fills a patch with a zigzag, its trail growing by some 3,200 points a second, at 10,000 and at 60,000 points | 48.2 and 48.2 | 0.031 s (0.005 s) |
| The same, its trail at 100,000 points, which it draws no further, while the nozzle goes on | 48.4 | 0.031 s (0.004 s) |
| The same world with no trail | 46.4 and 47.1 | 0.003 s (0.002 s) |

- The screen drew its 120 frames a second throughout, the longest frame
  10.4 to 12.7 ms. A trail of 100,000 points costs the window no pictures:
  48.4 a second against 47.1 with no trail, also with the world zoomed to
  495%, where each piece of the patch is a square of some 8 by 9 pixels and
  they overlap many times (47.9). The world with a trail is further behind
  than the one without by the runner's own following of the trail (D185).
- The first measure of the growing trail drew 40.5 and 40.7 pictures a
  second: the worker worked the stretch being made out anew from all its
  buffer at each look, 4.3 ms a look of the zigzag, measured in Node. Kept
  piece by piece as it grows, a look takes 0.35 ms ([the runner](#the-runner)).
- While a printer heats, a picture is drawn when the colour of a body's
  object changes by a hundredth of the way, and at no other time.
- The board worker's bundle is 257,348 bytes, where it was 254,953 before
  D189: it tells the bodies and what each trail grew by. The world worker's
  is 193,010, where it was 191,771: its reader reads `heats` and a trail's
  `color`. The bundle of three.js is 560,469 bytes, where it was 560,341:
  it gives the view the instanced buffers a trail is drawn with.

The trial's printer printing in the window (D190), measured on 2026-11-30 in
a real window on a screen of 120 frames a second, on one machine while
other worktrees' agents kept it busy (a load average of 11 to 18), over 3
seconds of its square, the view zoomed to 272% on its bed, with the panel
beside the world: its job sent from `Send File…` a line after each `ok`,
its trail made on the bed drawn through the bed's placement, and two trails
more in the world.

| What runs | Pictures a second | Behind real time, most (middle) | A pose in the window |
| --- | --- | --- | --- |
| An ATmega2560 at 16 MHz printing a square of 20 mm, four steppers at a sixteenth, its bed moving under its nozzle | 51.6 | 0.005 s (0.003 s) | 0.4 to 0.5 ms |

- The screen drew its 120 frames a second, the longest frame 10.4 ms. A
  trail made on an object is drawn through the matrix of its object's
  placement, set once a pose: it costs a picture nothing beyond a trail in
  the world.

A wave of 20 kHz in the window (D192), measured on 2026-11-30 in a real
window of 1440 by 900 points on a screen of 120 frames a second, on one
machine while other worktrees' agents kept it busy (a load average of 11 to
23), with the panel beside the world, the trial's conveyor of criterion 31
after its key and START were pressed with the pointer:

| What runs | Pictures a second | Behind real time, most (middle) |
| --- | --- | --- |
| Its first 1.3 s after START, while the belt ramps | 41.5 | 0.030 s (0.014 s) |
| 2.6 s after START: the ramp, the belt at full speed, and its stop at the far switch | 46.0 | 0.026 s (0.006 s) |
| At this round's base, its first 1.3 s after START | 35.9 | 0.893 s (0.462 s) |
| At the base, the 1.5 s after them | 38.6 | 1.862 s (1.454 s) |

- The screen drew its 120 frames a second throughout, none of them later
  than 10.4 ms after the one before. At the base the belt's run was behind
  real time by as much as it ran slower, and the view said so.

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
- (D249) A request's `expect` looks at its quantities on the run's
  milliseconds, so what lasts less than a millisecond between two of them,
  a contact that parts and closes within a step, or a pulse of a wave, is
  seen as the step ends, and a current as its mean over the step. The
  current of a part other than a motor of the world is what its board's run
  counts it carried (D194), which holds a part's current from the start of
  each state and of each millisecond to the next: where a winding's current
  changes within a state, as a bridge's on the way of a motor under a wave,
  a millisecond's mean is that of the current at the start of each piece.
  A supply's own current is not looked at: a board's runner gives no
  supply's charge, and its most is in its board's `currents.supplies`.
- The limits of the physics are [world physics](world-physics.md), "Limits"
  (D193).
- A joint's move ends where it stands still for 10 ms, and pushes of a stall
  less than 10 ms apart are one stall: a motor driven by a wave slower than
  100 Hz against an end has a stall in each pulse.
- A switch that a DC motor's or a servo's joint closes changes at the moment
  that motion is followed: at a change of the board's circuit, or within a
  millisecond. One that a stepper's joint closes changes at the step.
- An encoder's edges (D210) come a millisecond after the step of the
  physics that made them, each at its place in its millisecond as the
  cycles go at a steady speed through the step: an encoder whose speed
  changes within a millisecond gives its edges where that speed puts them.
- A person's hand (D210) has no mass of its own, touches nothing, and acts
  on its joint or at its point alone: a finger that presses a key moves the
  key as fast as its force moves the key alone. Its grip gives its most a
  tenth of a millimetre or of a degree off its path, the one stiffness of
  every hand. The force it gave is its law at the end of each step, not the
  solver's own impulse. A hinge it holds near half a turn from where the
  hinge was made is read by the solver to some hundredths of a degree,
  within the grip's give. Its strength is one figure in every direction, a
  momentary hold's: a person holds less for long (the 5th percentile man's
  tip pinch held is 35 N, MIL-STD-1472G, Figure 23), and pushes some ways
  harder than others, which a request gives as `most`.
- What the request gives (D210) is set at the end of each step of the
  physics, as a sense's is; the air of the run is taken at each moment for
  the heat of the bodies, and at the run's start for the heat a regulator
  and a MOSFET take.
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
  told by a height to a thousandth of a millimetre. A feed's stretch is
  told by the way of its point between its forward moves (D190): a travel
  shorter than twice the way of the feed's steps around it is kept in the
  stretch, as the lift of 0.2 mm between the trial's two layers, which
  joins them in one polyline whose length holds the lift and whose layers
  do not; and a stretch begins at the feed's first forward move and ends
  at its last, part of a step's way inside the moves of a firmware that
  spreads its steps over them. A firmware that moves its feed back while it
  slows a move, as one that advances its pressure does, ends a stretch
  there.
- Lines are sent a line at a time to a host's rule of the request: each
  at the moment the board sends the line feed of its answer, with no time of
  a cable or a computer between, and a line of the board is what it sends
  between two line feeds.
- In the world view: a control is pressed with the pointer, and the keyboard
  presses none; a light whose part has no `height` is drawn nowhere; while
  the world runs, an object whose steps change with the joints is moved by
  its placement alone; an object is drawn by its body's temperature only
  where the body has a `most`; and a trail is drawn as a tube of 0.4 mm,
  whatever it lays, and as its first 100,000 points since it was last taken
  away.
- In a picture of a run (D214) a trail is drawn as the view draws it, a
  tube of 0.4 mm whatever it lays, its first 100,000 points; a display is
  drawn on a flat face alone, as the view draws it, and its pixels are
  those of the moment the picture is of, which the panel shows for the
  frame of its scan.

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

14. A board file with `bodies`, heaters, thermistors, and a fan that cools
   reads, and each error of them is an error of the file at its place: a
   body's `capacity` or `loss` of 0, a field a body does not have, a body
   with the name of a part, a heater without `body`, with all three of
   `ohms`, `watts`, and `volts` or with `watts` alone, a thermistor with
   `table` and `beta`, without either, or with a table whose temperatures do
   not rise or whose resistances do not fall, a `body` or a `cools` that is
   no body of the board, `loss` without `cools` and `cools` without `loss`.
15. A body heated from the air by a heater of a constant power, worked by
    hand: its temperature at each sample is the closed form's to a hundredth
    of a degree, it comes 63% of the way to *T*air + *P* / *G* in *C* / *G*,
    and with its heater off it falls back by the same law; a heater by a
    wave of a share *d* heats it as a heater of *d* times its power does,
    within the ripple of the wave; the energy is *P* times the time on.
16. A thermistor's reading against its divider worked by hand: 978 at
    25 °C, and at the temperatures its body passes through, within one step,
    by its beta and by a table; the circuit is worked out again where its
    resistance moved by more than a thousandth, and not where it moved
    less.
17. Firmware a compiler wrote for an ATmega328P holds the hot end at a
    temperature by a simple rule, a MOSFET on its heater switched by what
    its thermistor reads: the body comes to the temperature and stays within
    a few degrees of it, the heater's share of time on is what holding it
    takes, and nothing is found. With its fan on, the share of time on is
    larger and the temperature holds; with the thermistor off its body, the
    body runs on past its `most`, which is `too hot`, and the firmware sees
    the air. A heater of 12 V on 24 V is `over rating`.
18. A trail of a nozzle on three steppers whose firmware draws a square of
    20 mm at two heights, 0.2 mm apart, feeding while it draws: its length
    is 160 mm, its box the square from 0.2 to 0.4, and its two layers 80 mm
    each; the travel between them, which feeds nothing, is no part of it.
    A trail of a pen while a condition holds is made while it holds.
19. The same request with heat and trails gives the same report, byte for
    byte, and a runner advanced in one piece or in many reports the same.
20. A world without `trails` and a board without bodies run as before, byte
    for byte; a board with bodies checks, pictures, and exports as before.
21. A board that holds a temperature by its firmware, its currents worked
    out, runs faster than real time in Node, and costs a tenth more at most
    than the same chip and firmware without its heat; a trail costs a
    tenth at most of its world's run.
22. A world file with `heats`, and a trail with `color`, reads (D189), and
    each error is an error of the file at its place: an entry that is not
    an object, an `object` that is no object of the world, a `body` not
    written as a board's object and a name, or whose object is no board, an
    object that shows a body twice, a field it does not have, and a `color`
    that is not `#rrggbb`; a run refuses a body that its board does not have,
    in words that name the bodies it has; and a world with them checks,
    pictures, and runs as one without them.
23. The trail's path, worked by hand: what it grew by from a point on is the
    points kept for good, in their polylines, at most as many as asked, and
    the stretch being made after them as it stands; the points given from
    one telling to the next, with the last stretch, make the path the report
    keeps at 0.05 mm; a point that a later point takes the place of is
    never given as kept for good.
24. The window's worker, with a microcontroller played by a script: a body
    of a board is a row of the run's numbers with its temperature to a
    tenth and whether a heater of it was on since the last look, told when
    either changes; a trail's points are told as the path grows, each point
    kept for good once, at most 10,000 of a trail in a frame and the rest in
    the frames after, with the stretch being made; nothing is told of a
    trail that did not grow.
25. The view, without a graphics context: a body's row shows its
    temperature with the flame of a heater that is on; an object that
    `heats` names is drawn by its share of the way from the air to its
    body's `most`, and in its own colour after Stop, and a body without
    `most` is a quiet line; a trail's points are added to its buffer as they
    are told, the stretch being made written after them in place of the
    last, in the trail's `color` or its object's; the trail stays after Stop,
    Run draws on after it, a new start puts it back as it was at Run, and
    Escape and the Reset of a joint a drive moves take it away; and each
    serial port of an ATmega2560 has its field from the start, one line each
    until its port sends.
26. In a window: a printer whose firmware the Arduino command line built
    heats its hot end, whose temperature rises in the panel, its block drawn
    toward the colour of heat, and then prints a square of 20 mm in two
    layers, which is drawn as it grows and stays after Stop; and, measured,
    the frames a second while it heats and prints, and with a trail of
    100,000 points.
27. Controls that latch and power over time (D187): a world whose key is a
    latching control in its board's supply line, pressed at 0.1 s, runs
    the board from then: the firmware starts from its reset, and a press of
    its start button runs the belt; a second press of the key stops the
    chip, its bridge's inputs read low, and the belt coasts; a third starts
    the chip again from its reset, and the belt stands. `presses` says
    `held` of each press of the key; the runner's `release` of it does
    nothing, its `latched` names it, and the window's worker, pressing and
    letting go through the runner, does the same. A stop button that is
    closed at rest opens while it is pressed, which the firmware reads. A
    `latch` that is neither true nor false is an error of the file.
28. Said where it was silent (D187): a bridge whose `VM` is in no net is `no
    power` when the firmware first tells it to drive; a box against its end
    plate stays while the belt slips under it by its friction, which its
    motor feels (since D193, world physics, criterion 6); a bridge and a stepper fed above
    their `inputVolts`, and fed 36 V without it, are `over rating` with the
    DRV8833's 11.8 V and the A4988's 35 V ([running a board, criterion
    71](board-running.md#acceptance-criteria)).
29. A motor's current through its winding (D187), worked by hand: free on a
    constant drive through a bridge of 0.18 ohms a switch, 0.922 A at most,
    after 2 ms; the first pulse of a wave of 976 Hz with 80% on that coasts
    between its pulses, 0.776 A in the run against 0.7765 A by hand; a wave
    of 20 kHz that brakes between its pulses of 62.5 ns, 1.24 mA at most.
    `steady` of a motor that ran at its speed gives its mean current and its
    supply's, of a servo its degrees a second, and of a stepper stepped at a
    steady rate its turns a minute and its `amps`.
30. A world run with `"firmware": { "pcb": "build/nostop.hex" }` runs the
    board with that firmware in place of its own; an object that is no
    board, a name that is no HEX file, a file that is not there, and a board
    without a microcontroller are refused in words.
31. The trial's conveyor of D187, its files as its agent wrote them but for
    the key made a latching control, its OFF contact a button closed at
    rest, and the `inputVolts` of its regulator and its driver from their
    data sheets: its key off at 0 and on at 0.1 s, its firmware's `0 BOOT`
    and `0 STATE IDLE`, `408 STATE RUN` after its start button at 0.5 s, the
    box at the far switch at 3.925 s and `3824 STATE DONE`, the key off at
    5 s and on at 5.5 s, and `0 BOOT` and `0 STATE IDLE` again from its
    reset; `"powered": [[0.1, 5], [5.5, 7]]`, the supply's most 0.222 A
    while the belt gathers speed, the belt's motor 0.0999 A at its full
    59.6 rpm and the supply 0.12 A then, and nothing found. The key off at
    2 s while the belt runs stops the chip: the belt coasts to 2.746 s and
    stands after the key is on again. The agent's variant of its firmware
    that does not stop at the far switch, given by the request, runs the box
    into the end stop at 231, where the belt slips under it until the jam
    stops it. Since D193 the box lies loose on the belt, the far switch's
    lever is a slide it pushes, and the timings are within some milliseconds
    of these.
    The ramp's wave of 20 kHz begins at a duty of one count, each pulse a
    count long, and the motor's current at the ramp's start is a few
    milliamperes.
32. Criteria 1 to 21 hold, but for the currents and speeds of the motors,
    which follow their windings: the conveyor's motor draws 0.776 A at the
    end of its first pulse, where it drew 0.943 A at its start, and, with
    its winding's current carried on the bridge's diodes through each gap
    (D195) along their curve (D206), 0.790 A at most at the end of its
    second (0.789 A until D224, by the shaft's way in a step:
    world-physics.md, "Units and the step"); it turns at some 168 rpm on its wave where it turned near 200;
    its stall says the current it draws held, up to 0.943 A, which its
    pulses reach a part of.
33. Trails read with `on` and `name` (D190): several trails of one object,
    each by its name; and each error is an error of the file at its place:
    an `on` that is none of the file's objects, an `on` that is the trail's
    own object, a `name` not written as a name, two trails of one name, and
    two trails of one object without a `name` of its own.
34. With steppers played by a script, a trail made on an object is in that
    object's coordinates: a nozzle that moves along `x` over a bed that
    moves along `y` under it draws a square of 20 mm at two heights on the
    bed, a trail of 160 mm in two layers of 80 mm with its box and path in
    the bed's coordinates, while the trail of the same nozzle in the world
    is the line of 20 mm it went along; the report says each by its name,
    with `object` and `on` where they are said.
35. A feed whose steps come more than 10 ms apart, each after the same way
    of the point, is one stretch, a polyline of each layer; a travel of the
    point without the feed between two stretches ends the first at its last
    forward move and begins the second at its first; a feed that steps
    where the point stands, then feeds along a move, is one stretch; a move
    back ends a stretch; a stretch's second forward move is measured by the
    way after it. The tests' printers of D185 and D189 report as before.
36. The height kept: a stretch that rises by less than 0.05 mm after a
    layer, as the trial's trail made while a condition held, keeps the
    layer's whole length, 80 mm where the trial read 72.725, and the rise
    is in no layer; a stretch at one height is kept as before.
37. The trial's printer of D190, its files as its agent wrote them but for
    its trails, made on its moving bed: its firmware homes it, and the
    square of its job, sent a line at a time after each `ok`, is two layers
    in the bed's coordinates, of 79.838 and 79.85 mm for its 80 mm by the
    half-steps of its extruder at the ends, its box from (100, 100) to
    (120, 120), at 0.2 and 0.4 mm; the trail of its nozzle in the world is
    the line of 20 mm along `x` that the nozzle went along; and the world
    finds nothing, and its board only its regulator `U2` over its rating,
    whose model gives no `inputVolts` (D187).
38. A MOSFET whose gate's pin the firmware never made an output has the
    note beside it in `currents` (D190), and one whose pin drove low has
    none: the trial's printer run by a firmware that never makes the pins
    of its heaters and its fan outputs says it of `QHE`, `QBED`, and
    `QFAN`, and run by its own firmware, which drives them low from its
    start, of none.
39. The window's worker, with microcontrollers played by a script: lines
    sent to a port of a board of a world go a line at a time after each
    answer, and the window is told how many were sent, the line that waits,
    and that they ended, in the frames that changed it; a stop of the
    sending sends no more; a trail is told by its name.
40. The view, without a graphics context: a trail made on an object is
    drawn through the placement that poses the object, and moves with it
    while the world runs and when a slider moves it; the two trails of one
    object are drawn apart, each by its name, in its colour; `Send File…`
    sends the lines of the file it is given to the worker for its port, the
    line under the field says what was sent, `Stop Sending` stops it, and a
    file that cannot be sent is said there.
41. In a window: the trial's printer runs in its view, its job sent from
    `Send File…`, and prints its square on its bed, drawn moving with the
    bed as it prints; the line under the field says each line answered.
42. An expression of a world worked out from what was kept of it (D192) has
    the value, or the error, that working it out while parsing it gives:
    3,000 texts drawn at random from the grammar of
    [worlds](worlds.md), a third of them with a character taken out or put
    in, which reach a value and each error the evaluator says, the first
    time and again; and a condition the same.
43. In a real window the trial's conveyor of criterion 31 is at most 0.1 s
    behind real time while its belt ramps by its wave of 20 kHz and runs
    ([in the window](#in-the-window), D192).
44. (D195) `pictures` of a run draws the world as the run had it at each
    moment, at 0 the picture `picture` draws of the file, the same bytes for
    the same request; a picture that cannot be drawn is refused in words.
45. (D195) `every` gives samples that far apart, 2001 at most; `set` takes an
    expression of numbers; a driver of two bridges drives two motors; a
    world's `accelerometer`, `gyroscope`, and `distance` set analog sensors of
    a board, one sense to each output.
46. (D207) A world whose case a servo of its board tilts holds an MPU-6050
    and an SSD1306 on that board, its firmware built with the Arduino command
    line: the world's `accelerometer` of the case sets the chip's three axes
    in the chip's own directions (`axes`), the firmware reads the tilt the
    servo gave the case from them, within a degree, and writes it on the
    display, whose picture at the end shows the text; a sense of the chip
    with `noise` is refused in words; the same request gives the same report.
47. (D207) `displays` is read and checked at its places, and `check`,
    `picture`, and `export` leave it out; in a real window the display is
    drawn on its face of the case as the case tilts, and is gone at Stop.
48. (D210) A hand turns an encoder's knob, a joint without ends that only
    the hand moves, by 360° in 1 s, within 0.1° of its path of least jerk;
    the encoder's sense of 20 cycles a turn gives its board 80 edges; and
    firmware the Arduino command line built counts 20 detents, one for each
    cycle. Turned the other way, it counts back.
49. (D210) A control's key on a slide of 4 mm, held up by a spring of
    0.075 N/mm with 0.3 N at rest, damped near critically for the key as a
    key switch's stem damps it, its switch's sense `"closed": "k <= -2"`:
    a press of the request moves the key to its bottom along a path of
    `in` seconds, the switch closes where the key passes 2 mm, at half the
    path, within a millisecond, and the firmware reads it; the finger holds
    the key at its bottom with the spring's 0.6 N, within 1%; the release
    lets the spring take the key back, and the switch opens. A hand that
    holds the key at 2 mm gives the spring's 0.45 N there. A
    press of a person's typical 40 N, `in` 0, closes it within 2 ms. A press
    whose `most` is below the spring's force at 2 mm moves the key short of
    it, the switch stays open, and the finger is `stalled`. A key whose
    spring needs 12 N at 2 mm and 15 N at its bottom, stiffer than a push
    button is made, closes under a person's finger, and `notes` says that
    the finger held it with 15 N, above HFDS's 11 N. A control on a joint
    whose part no sense closes is refused in words.
50. (D210) A hand that moves a lever on a hinge to 90° against a block at
    30° stalls there: the finding `stalled` at its action names the lever,
    its joint, the block, and the hand's most, which the report's `force`
    gives: a person's 40 N at the lever's end, 60.07 mm from the axis,
    2.403 N·m, and at a `point` 30 mm from the axis, 1.2 N·m. Pushed with
    the request's 0.032 N·m the lever stands within 0.2° of where the
    block's corner meets it; with a person's strength the corner's contact
    gives some degrees under the 54 N at it, short of where the block's
    other corner would hold the lever.
51. (D210) A push of 1 N along the floor of a free box of 100 g, above its
    friction of 0.49 N, slides it as the force less its friction moves it,
    101.9 mm in 0.2 s, within 2%, and one of 0.4 N moves it not at all; the
    report says how far its point moved. A push on an object that stands is
    read by a `touch` of it with no `by`, and the firmware reads the switch.
52. (D210) `hand` is read and each wrong field refused in words; a joint an
    actuator drives is refused, naming the actuator.
53. (D210) A request's `sense` gives an analog sensor of soil moisture an
    expression of `t` and of a joint, which its curve turns into its output:
    the firmware reads it at each moment within one step of the ADC of the
    curve worked by hand; a quantity that a sense of the world sets is
    refused when given too; the board's report says it in `given`, and its
    `notModelled` says it was given.
54. (D210) `ambient` as an expression of `t`: a body of 100 J/K and
    0.5 W/K, its time constant 200 s, in air that rises by 0.01 °C a second
    from 20 °C, follows it as T(t) = 20 + 0.01 (t − 200 (1 − e^(−t/200)))
    within 0.01 °C at each sample, and a thermistor in it reads it.
55. (D210) An MPU-6050 on a case that a hand tilts by 60° in 3 s along its
    path, sensed by an `accelerometer` and a `gyroscope` of the world, gives
    its firmware both: the tilt from its accelerometer within a degree
    throughout, and its turn rate within 2% (and 0.3° a second) of the
    path's rate 4.8 ms before, the chip's own delay, 37.5° a second at its
    fastest; the report says `pcb.U2.acceleration` and `pcb.U2.rotation`.
56. (D210) An encoder whose cycles pass more than a quarter in a
    millisecond gives every edge: a hand turns a knob of 30 cycles a turn
    ten turns in a second, 2,250 edges a second at its fastest, and the
    firmware counts 1,200 edges and 300 detents, as the report's `edges`
    says.
57. (D210) The same request with a hand, given quantities, and an `ambient`
    over time gives the same report, byte for byte, and a runner advanced
    in one piece or in many reports the same.
58. (D210) In a world whose air is given as 20 + 10t °C, a board's TMP36
    reads the air and a sensor of temperature on a body of the board reads
    the body, through their curves: the firmware reads each within one step
    of the ADC of its figure worked by hand, as on a board alone
    ([running a board](board-running.md), criterion 136).
59. (D214) A plotter's pen, which firmware moves, draws a square of 20 mm on
    its paper while the pen is down, and lifts it for a second square that
    leaves no ink; a picture of the run from above at the end shows the ink
    where the report's `path` has it: every point of the picture in the
    ink's colour lies within the thread's half width and a point of the
    picture of the path's polyline, and every corner and the middle of every
    side of the square, mapped into the picture, is in the ink's colour; a
    picture at the start, before the pen went down, has no point of it, and
    a picture of the world file draws none.
60. (D214) A display of a world's board on a face of its case, which its
    firmware fills with a pattern: a picture of the run from the front at a
    moment shows each pixel of the panel lit or dark as the panel's own
    picture of the same moment has it, at the panel's place on the face;
    before the firmware lit it, the panel is drawn dark.
61. (D214) A switch closed at rest (`"normally": "closed"`) sensed by a
    `touch` opens while a body presses its lever with its operating force,
    and closes again when the body lifts, which the firmware reads; one
    closed at rest sensed by a `closed` condition is closed while the
    condition holds.
62. (D214) A servo's dead band is a band of its error: a step of its command
    leaves it within its band of the command, and a board's servo alone at
    the band's edge on the side it came from, and in a world beyond it by no
    more than its gears' friction holds against its loop; a load holds it
    its band and its droop away; a ramp of commands slower than its speed is followed at
    each pulse, behind by its band and what its loop needs to move at the
    ramp's speed, in one move, where before it stood and jumped by about a
    degree at a time; a command of the jitter of a chip's timing, within its
    band, moves nothing; and a servo at rest within its band draws only its
    electronics' current.
63. (D215) The view of a world that can run has Arrange and Run, opens in
    Arrange, and one of a world that cannot has neither. Run starts the run,
    and takes away the grid, the handle, Write, and the typing of numbers;
    Delete then removes nothing, and no file changes. Arrange ends the run
    and puts every joint, with one that a slider had moved before Run, and
    every loose body back where it stood when Run was chosen, with no trail
    and no line of the run left.
64. (D215) In Run, Escape clears a selection first and then goes to Arrange;
    Stop leaves the world where the run left it and Run goes on from there;
    a changed file starts the run again; and a file that leaves nothing to
    run goes to Arrange.
65. (D217) In a run, a hand that takes a loose box of 100 g at the middle
    of its top and pulls that point to a place 116 mm away has it within
    5 mm of the place from 0.2 s on, for as long as it holds, and within
    1.5 mm on the mean; a place given next is followed the same; and let go
    over the floor the box falls and lies on it.
66. (D217) A block of 20 kg, which weighs 196 N, pulled up by its top stays
    on the floor within 0.05 mm; and an object that stands, a name that is
    no object's, and a place that is no number are taken by no hand.
67. (D217) A lid on a hinge that a slider holds level, taken at the middle
    of its far edge and pulled to where that edge is with the lid 45 degrees
    up, stands within 1 degree of 45 with the edge within 1 mm of the
    place; and let go, with neither hand nor slider on it, it hangs down.
68. (D217) In the view, in Run, a press on a loose body and a move of the
    pointer by more than a click tells the run the pull, its object, its
    point, and its place, and each further move the next place; letting go
    tells the run that the hand let go; a press let go where it began
    tells the run nothing and selects; and a body that stands, a control,
    and any body in Arrange are not taken.
69. (D217) The run says the force the hand that pulls gave, its mean since
    it was last asked: for a box of 100 g that hangs from the hand and
    swings, its weight, 0.98 N, and no more than 6 N; 40 N on a block that the hand
    does not lift; and nothing once the hand let go. The view shows the
    force it is told beside the pointer (`4.2 N`), marks 40 N as the
    hand's most, and shows none of a hand before.
70. (D217) A carriage of 25 g on a slide whose actuator's rotor is 13.6 kg
    at the slide, pulled toward a place 100 mm along the slide and beside
    it, is there within 1 mm after half a second, passes it by less than
    1 mm, and stays, the hand's force along the slide alone and 40 N at its
    most; an arm on a hinge with the same rotor, pulled by its end to 45
    degrees, comes within half a degree and passes it by less than one;
    and the arm of a pan and tilt, each joint with that rotor, pulled by
    its end to a place that both joints turn for, is within 1 mm of it
    inside a second and a half and never 2 mm from it afterwards; and a
    cart of 500 g with two wheels of 10 g, taken by the middle of a wheel
    and lifted 20 mm, hangs from the second second on within 1.5 mm of
    the place on the mean and never 3 mm from it; and the end of two
    links on hinges with no rotor, in a line, bent 90 degrees, and bent
    150, taken 5 mm aside from rest, has after one step the speed that a
    spring of 20 Hz gives it, 79 mm/s, within a tenth.
71. (D249) A request's `expect` reads, and each wrong expectation is refused
    before the run in words that name it by its place, `expect[1]`, and say
    what is wrong, as [what a run is expected to
    do](#what-a-run-is-expected-to-do) lists; a name that is none of the
    world's or of its boards' is refused with what there is.
72. (D249) On a conveyor run by its firmware, each of the seven quantities
    holds and fails: a joint by a time, throughout, and at a moment; a loose
    parcel's place and turn; the parcel on the belt and at the plate; a
    motor's current and a resistor's; a net's level and its voltage; a
    switch's contact; and a finding present and absent; each with the moment
    and the value that decided it, which agree with the report's own
    samples, spans, contacts, currents, and findings, and with the motor's
    current worked by hand.
73. (D249) A run in which an expectation failed exits with 2, one whose
    expectations held and which found nothing with 0, and one that found
    something with each expectation held with 1; and one that left physics
    exits with 1, with an expectation whose time it did not reach
    `undecided`.
74. (D249) A request without `expect` gives the report and the exit code it
    gave before, byte for byte; and with `expect`, the report is the same as
    without it but for `expected`.
75. (D249) The skill says `expect`: its seven quantities, its bounds and its
    times, `expected` with `result`, `when`, and `value`, and the exit code
    2, with an example that the reader of the request reads.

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
- Unit tests of the reader of boards and of worlds: criterion 14, and the
  trails' errors.
- Unit tests of heat with a microcontroller played by a script: the closed
  form, a heater by a wave, a fan that cools, the thermistor's reading by
  its beta and by a table against the divider by hand, how often the
  circuit is worked out again, `too hot` with its time, a heater
  `over rating`, and a board without its currents: criteria 15 and 16.
- A test of the command with firmware that `arduino-cli` 1.5.1 compiled
  with the AVR core 1.8.8 from a small sketch, kept as the lines of its HEX
  file with its source and the compiler's version beside it: criterion 17.
- Unit tests of the trails with steppers played by a script, a square at
  two heights, a pen, and a trail of a point turned about a hinge; and a
  test of the command with a sketch that draws the square: criterion 18.
- A runner advanced in pieces, and the same request twice: criterion 19.
- The tests of worlds and of boards from before, which pass with no
  expectation changed but those that list what there is (the models a
  board's part may have, the fields of a board file, of a world file, and
  of the run of `basehalf --board`): criterion 20.
- A measure of the runner: criterion 21, with the numbers in
  [speed](#speed).
- D189: unit tests of the reader of `heats` and of a trail's `color` with
  each error, and of the run's refusal of a body that is not there
  (criterion 22); unit tests of what a trail's path grew by, against the
  report's path (criterion 23); unit tests of the worker's side with its
  clock played, a heater and a thermistor in the circuit of the conveyor's
  board and steppers that draw a square played by a script (criterion 24,
  `workbench/basehalf/boards/test/common/basehalfWorldRuns.test.ts`); tests
  of the world view with a run service and a scene of the tests, and of the
  buffer of a trail (criterion 25); a step of the smoke's suite `worlds`,
  `world-printer-heats-and-its-trail-grows`, with a printer whose firmware
  the Arduino command line built from the sketches of D185's tests
  (criterion 26); and a hand check in a real window with screenshots and its
  measures in [speed](#in-the-window).
- D187: unit tests of the reader of `latch` and of the models' new fields
  with each error; unit tests of the run with chips played by a script: a
  latching control, a button closed at rest, a bridge without `VM`, a slip
  entry, a driver above its `inputVolts`, a motor's current through its
  winding against the time constant worked by hand, on a constant drive and
  on a wave, `steady` of a motor, a servo, and a stepper, and another
  firmware for a board of a world (criteria 27 to 30); a unit test of the
  window's worker with a key that latches on a board's supply; a test of the
  command with the trial's conveyor, its files kept as its agent wrote them
  and its two firmwares as the lines of their HEX files beside their source
  and the versions of the command line, its core, and its compiler
  (criteria 30 and 31).
- D190: unit tests of the reader of trails with `on` and `name` and each
  error (criterion 33); unit tests of trails with steppers played by a
  script: a print on a moving bed, two trails of one object, a feed slower
  than 10 ms a step, a travel, a prime, a retraction, and a rise of less
  than 0.05 mm (criteria 34 to 36); a test of the command with the trial's
  printer kept as a fixture, its files as its agent wrote them but for its
  trails, its firmware as the lines of its HEX file beside its source, and
  its job, sent a line at a time; and the same printer run by a small
  firmware the Arduino command line built from a sketch, whose serial
  buffer holds 64 bytes and which never makes the pins of its heaters and
  its fan outputs (criteria 37 and 38, and running a board's 75); unit
  tests of the window's worker (criterion 39) and of the view (criterion
  40); and a hand check in a real window with screenshots (criterion 41).
- D192: a unit test of the expressions kept parsed against working them out
  while parsing them (criterion 42,
  `platform/basehalfWorlds/test/common/basehalfWorldExpressions.test.ts`);
  every report of the tests of worlds and boards, of the trial's conveyor,
  and of a trial's printer the same as at this round's base, byte for byte,
  and the test of a chip's steps
  ([running a board, "Verification"](board-running.md#verification)); and a
  hand check of the conveyor in a real window, with screenshots and its
  measures in [speed](#in-the-window) (criterion 43).
- Node tests of pictures of a run (`basehalfWorldRunPictures.test.ts`), of
  the bodies' samples, of the sensors and the bridges of two channels, and
  of `set` (criteria 44 and 45, D195).
- D207: a test of the command with a world whose servo tilts a case that
  holds an MPU-6050 and an SSD1306, its firmware built by the Arduino
  command line with the core's own Wire library and kept beside its source
  (`basehalfWorldSensorChipRunning.test.ts`, criterion 46); unit tests of
  the reader of `displays` (criterion 47); a unit test of where the view puts
  a display on a face (`basehalfWorldDisplayPlace.test.ts`); and a check in a
  real window (criterion 47).
- D210: tests of the command with firmware that `arduino-cli` 1.5.1 built
  with the AVR core 1.8.8 from sketches kept beside it, which count an
  encoder's detents and edges, report a key's switch, and read an MPU-6050
  for both its quantities (`basehalfWorldHandRunning.test.ts`: criteria 48,
  49, 51 to 53, and 55 to 58); unit tests of the hand with no firmware,
  its grip, its stall, its push, and the reader of `hand`
  (`basehalfWorldHand.test.ts`: criteria 50 to 52); and a test of `ambient`
  over time (`basehalfBoardGiven.test.ts`, criterion 54).
- D214: tests of the command (`basehalfWorldRunPictures.test.ts`): a
  plotter drawn by the square's firmware of criterion 18, its ink in a
  picture from above against the report's `path` (criterion 59), and the
  tilt's world of criterion 46, its display in a picture from above against
  the panel's own picture of the same moment (criterion 60); unit tests of
  where a picture puts a trail and a panel and how it draws them
  (`basehalfWorldPictureMade.test.ts`), and of where a panel lies on its
  face, moved with the view's own (`basehalfWorldDisplayPlace.test.ts`, now
  of the platform); a test of a touch on switches closed at rest, with a
  chip played by a script (criterion 61); and tests of a servo's dead band
  of its error, alone and in a world, with a chip played by a script
  (criterion 62), with the measures of the pan-tilt's servo in D214.
- D215: tests of the world view with a run service and a scene of the tests
  (`basehalfWorldViewRun.test.ts`): criteria 63 and 64; and the steps
  `world-runs-and-its-control-is-pressed` and
  `world-printer-heats-and-its-trail-grows` of the smoke's suite `worlds`,
  which go to Run by the switch and back to Arrange, by Escape and by the
  switch (criterion 63).
- D217: tests of a run with the physics' engine, a box, a block, and a lid
  (`basehalfWorldPull.test.ts`): criteria 65 to 67, and 69; tests of the
  physics with a carriage, an arm, and a pan and tilt whose actuators have rotors, a cart taken by a wheel, and two links (its
  `basehalfWorldPull.test.ts`): criterion 70; and a test of
  the world view with a run service of the tests
  (`basehalfWorldViewRun.test.ts`), with the place a pointer pulls to:
  criteria 68 and 69; and the step
  `world-hand-pulls-a-loose-body` of the smoke's suite `worlds`: in a
  window, a crate of 100 g pulled up by 90 pixels hangs under the pointer,
  and let go it falls back (criteria 65 and 68).
- D249: a test of the command with the conveyor's firmware and a world
  that leaves physics, and of the reader of `expect`
  (`basehalfWorldRunExpect.test.ts`): criteria 71 to 74; the skill's test:
  criterion 75.

## Unresolved

- (D249) An expectation of a count, as how many of sixty beads passed a
  throat by a time, which is now one expectation of each bead's place; and
  one of a supply's current (see [limits](#limits)).
- (D196) The typical figures of a small DC gear motor (but its mass), a step
  driver's draw and a stepper's speed of no torque, a micro servo's travel,
  draw, and rotor, and a small MOSFET are round figures read from no data
  sheet: each is said as assumed where a run takes it, and is to be taken
  from a data sheet of a common part of its kind.
- A servo's supply is held to no rating: its data sheet's voltage is a
  range of operation rather than an absolute maximum.
- (D196) A step driver whose table of microsteps is not the typical one,
  the DRV8825's of `MODE0` to `MODE2` (SLVSA73F, Table 1, p. 13), gives its
  `microsteps`: a table of its own is no field.
- A motor that slows under a load: the masses and the friction of what it
  drives, from the world's bodies, which have densities.
- A sense of bodies that touch, which needs the kernel at each moment of a
  run, or at least where a joint crosses a place that a check found.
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
- A control pressed by the keyboard. A control whose object stands is
  pressed at its part, the world drawing no travel of its cap: a key that
  the file draws on a joint is pressed along it since D210.
- (D210) A hand of its own mass and shape, a fingertip that touches what it
  presses and slides on it, and a grip of a stiffness of a person's own; a
  person's strength held for long and by its direction, where the hand
  gives one momentary figure every way; the hand of the world view, which is
  its sliders and its pointer, has no bound to its force yet, and a
  request's hand acts in the command alone.
- (D210) A potentiometer's and an encoder's own law on the joint of their
  knob (their travel and their cycles a turn from their data sheets) in
  place of a sense's expression; an encoder's detents as a torque its knob
  turns against, and its push switch.
- (D210) The air of a moment for the heat a regulator and a MOSFET take,
  which is the air at the run's start; given quantities in the world view,
  which runs without a request.
- While the world runs, the body of an object whose steps change with the
  joints, which is moved by its place alone.
- A trail drawn as what it lays: the width of a nozzle's line and the
  height of its layer, which the run does not model and the file would have
  to say; the view draws every trail as a tube of 0.4 mm (D189).
- The heat of a body drawn over its object by its own range: the view
  measures it against the body's `most`, so that a body without `most` is
  drawn in its own colour (D189).
- A trail of a firmware that moves its feed back while it slows a move, as
  one that advances its pressure, which ends a stretch at each such move;
  and the way of a stretch before the feed's first step, which the trail
  does not hold (D190).
- Lines sent a line at a time with the time a cable and a computer take
  between an answer and the next line, and with a bound of time counted
  from what the board last sent rather than from the line, as some hosts
  count it (D190).
- (D207) A display on a face that is no plane, a curved glass, is not
  drawn, in the view or in a picture of a run (D214).
- (D214) A servo's loop beyond its dead band pushes in proportion to how far
  beyond it, its stall torque 5 degrees beyond: no data sheet of a hobby
  servo gives the gain of its loop, and a real servo's chip may drive at a
  step at the band's edge. Such a step, a push by the whole error beyond the
  band, was tried at D214's merge: under a static load it buzzed at about
  40 Hz, which the accelerometer on the tilt's case read as up to 3 degrees
  of tilt. Its dead band is that of its data sheet; a servo
  of another class gives its own (`deadBand`).
