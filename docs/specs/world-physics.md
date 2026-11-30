# The physics of a running world

Status: Draft (2026-11-30, D193: every world that runs is run as rigid
bodies under gravity, by Rapier, with the actuators of its boards giving
force through their transmissions, contact as a sense, and the view drawing
each body where the physics has it)
Decisions: [D193](../decisions.md#d193--a-world-runs-under-physics-rigid-bodies-with-mass-that-gravity-pulls-that-touch-slide-and-are-carried-moved-by-actuators-under-load-and-sensed-by-touch-and-by-sensors-new-2026-11-30)
Related: [running a world](world-running.md), [worlds](worlds.md),
[running a board](board-running.md), [agent skill](agent-skill.md),
[dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md)

## The rule

**A world runs as rigid bodies.** Each object of a running world is a body
of its built solid, with a mass, a shape that touches, and the friction and
bounce of its surface, under gravity. The joints of the world are the ways
its parts move against each other; an actuator of a board turns its joint
with the torque its current gives, through the ratio its drive says; what
touches what is found by the bodies' shapes, and a switch closes when a body
presses it. Nothing moves by a rule of BaseHalf's own: a motor slows under
its load because its current and its speed meet where its torque and the
load's do, a box slips on a belt because friction cannot hold it, and a
carriage stops at a block because the block is there.

**One general way, for every world.** There is no world without physics and
no field that turns it on: a world that runs is this. A world file says
what its bodies are where the plain default is not what it means: a part
that lies loose (`"moves": "free"`), what it weighs (`mass`), its surface
(`friction`, `bounce`), and a belt (`surface`). The earlier rules that the
physics replaces are gone: a drive that slips is a box on a belt that friction
cannot hold, a stall at a joint's end is the force of the end, and a stepper
loses its steps where the load is greater than its torque.

## Problem

The owner, 2026-11-30: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互" and "你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型".

Before D193 a world's joints moved by the turns of their actuators with no
mass and no force: a DC motor ran at its unloaded speed but at an end, no
part fell, nothing collided, and a box moved only as a joint a drive moved.
A pick-and-place arm, a sorter that pushes parts off a belt into bins, and a
balancing robot could not be twins: each lives by masses, forces, friction,
and contact.

## Goals

- Every object of a running world is a body: fixed, moved by its joints, or
  free, by a plain default from its placement and a field to say otherwise.
- A body's shape for touching is made from its built solid, its mass and
  inertia from its solid's volume and its `density` or `mass`.
- A joint is a hinge or a slide between two bodies, found from how the
  placements move with it; its range is its two ends.
- A DC motor, a stepper, and a servo give torque through their drive's ratio
  (`per`), with the inertia of their rotor seen through it and the friction
  of their gear train, so that a load slows a motor and raises its current,
  a stepper loses steps under a load beyond its torque, and a servo holds
  with its stall torque.
- A belt carries what lies on it by friction, and lets it slip beneath where
  something holds it.
- A switch may close by a body that presses it; a run may read touch, an
  accelerometer, a gyroscope, a distance, a force, and a joint's place,
  each with the figures of a real sensor, through a part of a board.
- The same request gives the same report, byte for byte, on any machine
  where the run is the same build.
- The report says where free bodies went, what came to touch what, and what
  stalled by its load; the view draws each body where the physics has it,
  every frame.

## Non-goals

Meant, each with its own part of this specification first:

- Bodies that bend: a belt's stretch, a spring that is a part, a cable.
- Two joints held by a ratio both ways where both carry moving parts (a
  gantry on two screws of two motors, two fingers of a gripper), a chain of
  joints in reduced coordinates, a joint of two or three axes (a ball joint),
  and loops of links (a four-bar linkage).
- A gripper that holds a part by suction or a magnet.
- Sensor chips on a bus (an I2C accelerometer, a time-of-flight distance
  sensor): a sense is read now through an analog part.
- Many variants of one world run side by side: the model is built once and
  stepped, so that it can be.

Never meant:

- A behaviour of BaseHalf's own for a machine: a conveyor, a sorter, an
  arm. Each is what its firmware does with the bodies the files give.

## Units and the step

- **Inside the physics** everything is in SI units: metres, kilograms,
  seconds, radians, newtons. The files are in millimetres, degrees, and grams
  as before, and the report gives millimetres and degrees; forces are in
  newtons and torques in newton-metres in the files and the report alike.
- **The step** is the run's millisecond (world-running.md, "The run"): the
  physics is stepped once at the end of each step of a millisecond, after
  every board ran to it, with fixed steps only. Rapier's solver takes four
  substeps of it.
- **Gravity** is the world's `gravity`, in millimetres per second squared,
  `[0, 0, -9810]` unless given: `z` is up (worlds.md, "Terms").
  `"gravity": [0, 0, 0]` runs a world without it.

## Bodies

### What each object is

| What its file says | What it is in the run |
| --- | --- |
| A placement that names no joint | **Fixed**: a part of the ground, the frame of the machine, with its shape and no mass. |
| A placement that names joints | **Moved by its joints**: a body that its joints join to the body it hangs from ([joints](#joints)). |
| `"moves": "free"` | **Free**: a body of six degrees of freedom: it falls, slides, tips, is pushed, and is carried. Its placement names no joint. |
| `"moves": "placed"` | **Placed**: moved where its placement puts it at the joints' values, as a hand would, pushing what it meets and pushed by nothing. |
| `"collides": false` | Touches nothing and has no mass in the run: a mark, a label, a point a trail follows. It moves as its placement or its body does. |

- An object of a board in a world (worlds.md, "A board in a world") is a
  body as any object is: fixed where its placement names no joint.
- A fastener is a body of its solid, as any object.
- An object that cannot be built (an error of its steps, a file that is not
  there) is no body of the run, and the report's `notes` say so.

### The shape that touches

Each body's shape is made from the triangles of its built solid, in
millimetres taken to metres:

- **A fixed body** touches by its triangles as they are: a fixed body needs
  no volume of its shape, so a bin, a frame with pockets, or a rail keeps
  its hollows.
- **A moving body** (moved by its joints, free, or placed) touches by the
  convex hull of its triangles' corners, or, where its solid fills less than
  0.8 of that hull, by the convex pieces of its solid (a decomposition of its
  triangles into convex pieces): a bracket of an L, a tray, a gripper's
  finger.
- **An object of one step that adds** a sphere, a box, or a cylinder, with
  nothing cut from it, touches as that shape itself: a ball rolls as a ball,
  where a hull of its triangles would roll on its flats.
- A body's shape is its own; two objects of one body (several objects that
  one joint moves alike) each keep theirs.

### Mass

- A moving body's mass is its `mass` in grams where its object gives one;
  else its solid's volume times its `density`, the density its part file
  gives where the world that uses the part gives none; else its volume at
  1 g a cubic centimetre, the density of water, and the report's `notes` say
  which bodies were weighed so.
- Its centre and its inertia are its solid's, worked out from its triangles
  as for a body of one density, scaled to its mass.
- A fixed body has no mass: nothing moves it.

### Surfaces

- `friction` is the coefficient of friction of the object's surface, 0.5
  unless given: the same for sticking and for sliding (Rapier holds one
  coefficient). Two surfaces in contact have the mean of their two.
- `bounce` is the share of its speed that a body keeps along the line of an
  impact, 0 unless given (restitution). Two surfaces have the mean of their
  two.
- A body touches the bodies it is not joined to. Two bodies that a joint
  joins do not touch each other, and two objects of one body do not.
- **Bodies that share space at the start** do not touch each other in the
  run, anywhere: a contact would throw them apart. Where two objects share
  more than 0.05 mm at the start, every pair of their shapes is kept apart,
  as a screw in its nut, a shaft in its bearing, or a carriage on its rail,
  and the report's `notes` say each pair and how deep. It is no finding: a
  machine's parts often share space so on purpose.
- A body rests on a fixed one sunk by some 0.07 mm, and on a moving one by
  some hundredths of a millimetre: the give of Rapier's contacts, at 300 Hz.

### A belt

An object may be a belt: its body stands fixed, and its surface moves.

```json
{ "name": "belt", "surface": { "joint": "belt", "along": [1, 0, 0] }, "steps": ["…"] }
```

- `joint` names a joint of the world's own file, of millimetres: the travel
  of the belt's surface, which a drive moves as any joint
  (`{ "part": "pcb.M1", "joint": "belt", "per": 75.4 }`, 75.4 mm of belt for
  a turn of a roller 24 mm across).
- `along` is the direction its top runs in, in the object's own coordinates:
  a forward move of the joint moves the surface along it.
- What lies on the belt is carried by friction toward the surface's speed,
  at most the mean friction of the two surfaces times the force it presses
  with: a box rides the belt, and slips beneath where an end stop or a
  pusher holds it. The force that carries it is the belt's load, which its
  motor feels, in the same step.
- The engine's own friction between a belt and what touches it is none: the
  run gives that friction itself, toward the surface's speed, through the
  mass the patch of contact has at its point and its turn about the line of
  the contact, held to the friction times the force over the patch's reach.
  Between the belt and anything else (the ground) there is nothing to give:
  the belt is fixed.
- **A belt and its rollers are one mechanism**: the bodies that the
  actuator of its surface's joint moves touch the belt nowhere, as the
  roller inside the loop of its belt.

## Joints

A joint of the world (world-running.md, "Joints") is a way two bodies move
against each other: a **slide** along a line, or a **hinge** about a line.

- **Which objects a joint moves.** An object whose placement names a joint,
  directly or through a parameter worked out from it, is moved by it.
- **One body.** Objects that the same joints move alike, each by the same
  amount and the same way, are one body: a carriage and the bed on it, a
  head and its hot end.
- **What it hangs from.** A body hangs from the body of the joints its
  placement names but one, and moves against it by that one joint: a head
  that names `x` and `z` hangs from the gantry that names `z`, by `x`. A body
  of one joint hangs from the ground. `"on": "chassis"` names the object a
  body hangs from where its joints alone do not say it: a wheel on a free
  chassis, which the wheel's joint turns about its axle.
- **Which kind.** The joint moves the body against the one it hangs from
  along a fixed direction in proportion to its value (a slide), or about a
  fixed line in proportion to its value (a hinge): found from the placements,
  at the joint's start and at its value moved by a tenth of its range, or by
  10 for a joint without ends. A placement that moves otherwise (along a
  curve, by a `min` or a `max`, both along and about a line) is no slide and
  no hinge: such an object is placed, as with `"moves": "placed"`, and the
  report's `notes` say so.
- **A joint that moves no object** is the shaft of its actuator alone: it
  turns as its rotor's inertia, its friction, and its current allow, as a
  motor on the bench does.
- **Ends.** A joint with a range stops at its ends: an end stop of the
  physics, which holds against any force. A slide's ends and a hinge's up to
  a turn either way from its start are Rapier's limits; a hinge whose range
  goes beyond a turn from its start has no ends in the run, and the report's
  `notes` say so.
- **Friction.** A parameter may have `friction`, the force (N) of a slide or
  the torque (N·m) of a hinge that holds the joint still and slows it: as
  much as is needed, up to that much. 0 unless given.
- A joint that no drive moves moves as the forces on it move it: a lid falls
  shut, a pendulum swings, a knob stays where its friction holds it.

## Actuators

An actuator of a board (world-running.md, "Actuators on a board") turns the
joint its drive names through `per`, the joint's travel for a turn of the
actuator's shaft: the drive is the transmission, a gear, a belt and its
pulleys, a lead screw.

- **Its force on the joint** is its shaft's torque over the transmission:
  for a slide, the torque times 2π over `per` in metres; for a hinge, the
  torque times 360 over `per` in degrees.
- **Its rotor's inertia** is seen at the joint through the transmission, its
  inertia times the square of its shaft's turns for a unit of the joint: the
  armature that sets how a geared motor speeds up, and that holds a light
  joint still where the solver would let it shake. It is part of the joint's
  body, about the hinge or along the slide.
- **One actuator, several joints.** Where an actuator drives several joints,
  the first of its drives in the file whose joint moves a body is its joint,
  and the others follow it by their `per`: each such joint's bodies are moved
  where their placements put them (placed), their inertia and their weight
  are felt at the actuator's joint through their ratio, and what touches them
  is not felt (a non-goal above). A belt's surface that an actuator drives is
  such a joint, and its load is felt (above).

### A DC motor

- **Its torque** is its current times its torque constant: the constant is
  `torque` over `stall` less `noLoad`, where `torque` (N·m) is its stall torque
  at `volts` from its data sheet, and otherwise its turning's volts for each
  radian a second (`volts` less `noLoad` times its winding, over its `rpm` in
  radians a second). Its current is its winding's mean in the millisecond
  before, as its board's circuit carried it; its speed in that millisecond is
  its joint's, by which its turning gives the circuit its voltage
  (world-running.md, "A DC motor").
- **Its friction** is its torque constant times `noLoad`: what its no-load
  current holds against at its own speed. So its two figures of a data sheet
  come out: at `volts` with nothing on its shaft it turns at `rpm` and
  carries `noLoad`; held, it carries `stall` and gives `torque`.
- **Its rotor's inertia** at its shaft is what gives it its time constant
  `seconds` with nothing on it: `seconds` times its torque constant times its
  turning's constant over its winding.
- **Its gearbox**: `rated` (N·m) is the most torque its gearbox takes, from
  its data sheet; above it the finding `over rating` at the motor, from the
  time it was first so: a gearbox above its rating wears or breaks, and a
  run does not hold it back.
- Worked by hand, with the defaults: its winding is 6 Ω, its constant 0.2578
  N·m a ampere, its friction 0.0258 N·m, its rotor 5.54 × 10⁻⁴ kg·m² at its
  shaft. Lifting a load of 0.1 N·m on 6 V from a source without resistance,
  it turns at 200 × (1 − 0.1 / 0.2320) = 113.8 rpm and carries 0.1 + 0.1 /
  0.2578 = 0.488 A, where unloaded it turns at 200 rpm on 0.1 A.

### A stepper

- **Its steps** move where its rotor is told to be: each microstep moves the
  told place by one microstep (world-running.md, "A stepper"). Its rotor is
  pulled toward the told place by its magnets, with a stiffness of its
  holding torque times its steps over 4 (its rotor's teeth) for each radian,
  damped critically for its rotor and what its joint moves together, as its
  driver's control of its current damps it, up to the torque it has at its
  speed. The solver's spring holds one place through a step's substeps: the
  place the steps were told at the mean of the substeps' starts, (n − 1) / 2n
  of the step for n substeps, with the steps' speed in the step, so that the
  rotor follows them neither ahead nor behind, some micrometres, and rings
  about the last at a stop, as a real one does.
- **Its coils off** (its driver not enabled, or without power), its
  `detent` torque holds its shaft as a friction does: a twentieth of its
  holding torque unless given, as a data sheet's 0.02 N·m of a motor of 0.4.
  A heavy carriage on a lead screw of a steep lead falls through it. When its
  coils hold it again, they hold it at the place of their phase nearest its
  rotor, four full steps apart, and its steps count on from there: none is
  lost.
- **Its torque** is its holding torque `torque` (N·m, 0.4 unless given: a
  stepper of 200 steps 40 mm long) at rest, falling in proportion to its
  speed to none at `rpm` (1500 unless given): its pull-out torque.
- **It loses steps** where the told place runs more than two full steps
  ahead of its rotor or behind it: its rotor falls back to the next place its
  magnets hold, four full steps away, as a real stepper does, and the
  firmware's count no longer is where it stands. The steps lost are counted
  in its `lost`, and `lost steps` is found.
- **Its rotor's inertia** is `inertia` in g·cm² (54 unless given).
- A stepper's joint is sensed where its steps tell it (Senses).

### A servo

- **Its loop** is its own: it pushes toward the angle its pulse asks with a
  torque in proportion to the angle it is from it, its stall torque `torque`
  (N·m, 0.18 unless given: the SG90's class at 4.8 V) at 5 degrees and more,
  and less by its speed over its speed at no load, 60 degrees in `speed`
  seconds: so unloaded it turns at that speed, and held it gives its stall
  torque.
- Its dead band is as before (world-running.md, "A servo"): a command within
  4 microseconds of the one before moves nothing.
- **Its rotor's inertia** through its gears is `inertia` in g·cm² at its horn
  (3000 unless given).
- A servo without pulses, or without power, holds nothing: its joint is free.

### What stalls

- A DC motor or a servo is **stalled** where it is driven and its joint
  stands, slower than a hundredth of its speed at no load, for 10 ms or more:
  against an end of its joint, against a body its joint's bodies touch, or by
  its load alone. The finding `stalled` says which, and the current it draws.
  A DC motor is driven where its torque passes its friction by a tenth of its
  stall torque: the first pulses of a ramp, which only just pass its
  friction, leave it standing while they gather it, and that is no stall.
- A stepper that loses steps is `lost steps`, which says where: at an end,
  against a body, or by its load at its speed.

## Senses

A sense sets a part of a board from the world (world-running.md, "Senses"),
at the end of each step of the physics. A condition or an expression of a
joint that a stepper drives takes the joint where the stepper's steps tell
it, which its rotor follows within micrometres: it is worked out again at the
very step, so that a switch at an axis's end closes at the step that reaches
it, as a firmware that homes to it expects; one of a joint that no stepper
drives takes the joint where the physics has it, at each millisecond. Those
values are to a nanometre, so that a sum of steps is the place they put it at. Besides a condition of the joints
(`closed`), an expression for a potentiometer's wiper (`wiper`), and an
encoder's cycles (`cycles`), a sense may be:

| Form | Sets | What it reads |
| --- | --- | --- |
| `"touch": "bin"`, with `"by": ["box"]` and `"force": 0.5` | a `button`, closed while it holds | the force with which the objects of `by` (any object where it is left out) press on the object of `touch`, in newtons, against `force`, the switch's operating force from its data sheet (0.5 unless given) |
| `"accelerometer": "chassis"`, with `"at"`, `"axis"`, `"range"` | a `potentiometer`'s wiper | the acceleration a sensor at the point `at` of the object (its own coordinates, `[0, 0, 0]` unless given) reads along `axis` (of the object, `[0, 0, 1]` unless given): its acceleration less gravity, in g, 1 g up at rest and 0 falling |
| `"gyroscope": "chassis"`, with `"axis"`, `"range"` | a `potentiometer`'s wiper | the object's turn rate about `axis`, in degrees a second |
| `"distance": "head"`, with `"at"`, `"toward"`, `"range"` | a `potentiometer`'s wiper | the distance from the point `at` of the object along `toward` (its own) to the first body it meets, not its own, in millimetres; nothing met reads the far end of the range |
| `"force": "plate"`, with `"axis"`, `"range"` | a `potentiometer`'s wiper | the force that the bodies touching the object press on it with along `axis` (of the object), in newtons: a load cell under a plate |

- **The analog part.** A sensor whose output is a voltage in proportion to
  its supply (an accelerometer, a gyroscope, a distance sensor, a load cell's
  amplifier) is written on the board as a `potentiometer` on the connector of
  its wires, its pad 1 the ground, its pad 2 the output, its pad 3 the supply.
  The sense sets its wiper to where the reading lies in `range` (the reading
  at 0, and the reading at 1, its full scale), and a pin of the chip measures
  it (board-running.md, "What the chip measures"). A sensor chip on a bus is
  for a later round.
- **The figures of a sensor**, each of the sense: `every`, the time between
  two readings, a millisecond unless given; `delay`, how long a reading takes
  to reach the output, 0 unless given; `noise`, the standard deviation of a
  normal noise added to each reading, in its unit, 0 unless given; `bias`, a
  constant added to each reading, in its unit, 0 unless given. The noise is
  drawn from a sequence seeded by the sense's place in the file, so the same
  request gives the same readings.
- A sense of an object that is no body of the run, a `by` that names none,
  `range` that is not two numbers apart, and a field it does not have are
  errors of the file at their place.

## The run

- **Built once.** At the start the run builds its model: each body with its
  shape and its mass, each joint, each actuator's transmission, each belt;
  fixed for the run. What steps is the bodies' places and speeds and the
  actuators' state; what the boards give each step is their actuators'
  currents, steps, and pulses.
- **Each step of a millisecond**: every board runs to the step's end with its
  actuators' speeds as they were at its start; then the physics steps: each
  motor gives the torque of its mean current in that millisecond, each
  stepper and servo pulls toward where it was told, each belt carries what
  lies on it, gravity pulls; then the joints' values, the bodies' places, the
  senses, and the trails are taken, and each motor's speed is given to its
  board for the next millisecond.
- **What a board hears.** A sense that changes is set on its board's part at
  the step's end; a motor's speed and a stepper's place too. So a switch that
  a body reaches closes at the end of the millisecond the body reached it
  in, and one of a stepper's joint at the very step (Senses).
- **Its steps are on a grid of milliseconds** from the start, however the run
  is advanced: a time within a nanosecond of a step's end is its end, which
  the arithmetic of a caller's times may fall short of, so that the window's
  run, advanced in slices of real time, steps as the command's does.
- **Deterministic.** Bodies, shapes, and joints are made in the order of the
  file, and the run reads no clock: the same request gives the same report,
  byte for byte. Rapier is the build of it that is the same on every
  machine (its `-deterministic` build), so the same report holds across
  machines for the same build of BaseHalf, where Node or Electron does its
  own arithmetic alike.

## What the report says

The report of a run (world-running.md, "The command for agents") has,
beside what it had:

- `joints`: each joint as before, from the physics: its moves, its ends,
  its samples. A joint at an end stands there: what the solver gives of its
  value past it, some nanometres, is the give of its limit. A joint that no
  actuator drives, pressed against its end by a body, rings by some
  micrometres: that is no move of its own, nor an end it left, until it comes
  back more than 0.02 of its unit.
- `objects`: each free object, by its name: `start` and `end`, the point
  where its own origin stood at the start and at the end, in the world's
  millimetres to a thousandth; `travel`, the length of its way; `turned`, by
  how many degrees it turned from its start at the end; and `samples`, where
  its origin was at 0, `every`, twice `every`, and so on, 201 at most.
- `contacts`: each pair of bodies that came to touch after the start, in the
  order they first touched: `a` and `b` by their objects, `from` and `to`
  the spans they touched (spans less than 10 ms apart are one), `speed`, the
  speed at which they met along the line of the contact, in millimetres a
  second, and `force`, the most force they pressed with, in newtons. 200
  pairs at most.
- `findings` of the world: `stalled` and `lost steps` with what held them
  (an end, a body, the load), and `over rating` at a motor's gearbox.
- `notes`: what the model of the run made of the files that is not a
  finding: an object placed because its joint is no slide and no hinge, a
  body weighed as water, an object that is no body, and two objects that
  share space at the start.
- `notModelled`: "Bodies are rigid, and a contact gives a little: some
  hundredths of a millimetre under a body's weight, some tenths under the
  push of a stalled motor. Friction is one coefficient for sticking and
  sliding. A coupling of two joints is felt at its actuator by inertia and
  weight, and not by what touches its second joint. The heat of motors and
  drivers, a stepper's coils, and wires between boards are not modelled."

## The view

- **Each moving body** is drawn where the physics has it, every frame: the
  worker tells, with the joints that a drive moves, the place of each body
  that moved since it last told (a turn and a move from where the world is
  drawn), at most 60 times a second, as it tells the joints
  (world-running.md, "A run in the world view"). The view draws them by
  those moves, a free box as it falls and tips, a joint's bodies as they
  swing.
- **The bodies of the run** are those the view drew when Run was pressed:
  the window hands the worker each object's triangles where the view has
  them, so that the run starts where the view stands.
- After Stop each body stands where the run left it, as the joints do, and
  Reset or Escape puts the world back as the file has it.

## The engine and where it is

- **Rapier** (Dimforge's rigid-body physics, `@dimforge/rapier3d-deterministic-compat`
  0.20.0, Apache-2.0), its WebAssembly within its JavaScript, is the solver: a
  bundle of its own, `extensions/basehalf/physics-engine-out/physicsEngine.js`,
  with its notices beside it, which the command and the window's worker load
  when a world runs, and nothing else.
- **The model of the bodies and the joints** knows no board, and is the
  engine of worlds': `platform/basehalfWorlds/common/basehalfWorldPhysics.ts`,
  with the mass of a solid from its triangles in
  `basehalfWorldMassProperties.ts`, and the interface to the solver in
  `basehalfWorldPhysicsEngine.ts`, which the bundle gives.
- **The actuators under physics** are the run of a world's, which knows the
  boards: `platform/basehalfBoards/common/basehalfWorldRun.ts` and the
  actuators of a board, which in a world give their current, steps, and
  pulses to the world and take their speed from it.
- **The command** builds the world's solids with the kernel for their
  triangles, and loads the solver; the window's worker takes the triangles
  from the window.

## Speed

Measured on 2026-11-30 in Node 24 on the developer's machine, through the command:

- 36 free boxes falling into a box and coming to rest: 0.31 s to build the
  world and its bodies, then 5 s of the world in 1.45 s and 20 s in 5.47 s,
  some 0.27 ms of the machine's for each step of a millisecond.
- The sorter of criterion 10, its firmware at 16 MHz and six bodies: 6 s of
  the world in 2.75 s. The trial's conveyor (D187), 7 s in 4.5 s; its
  printer (D190), its job of 17 lines with homing, 20 s in 12.5 s.
- The solver's bundle is 2.89 MB, its WebAssembly inlined, loaded once by a
  process and once by the window's worker for the first world that runs.

## Limits

- A body is rigid; its shape that touches is its convex hull or its convex
  pieces where it moves, so a moving body of a hollow it should hold
  something in holds it only by its pieces.
- Contact friction is one coefficient for sticking and for sliding.
- Two joints that one actuator drives are one degree of freedom; what
  touches the second is not felt at the actuator.
- A hinge whose range goes beyond a turn from its start has no ends.
- A stepper's torque falls in a straight line with its speed; its magnets'
  pull is a spring up to its torque, not their own curve.
- The physics steps once a millisecond: a contact, a switch, and a motor's
  speed change at the end of a millisecond; a trail takes its point once a
  millisecond, so its corners are cut by the way of a millisecond where the
  next move begins in the millisecond the last ends in.
- A stepper's spring is critically damped and a motor's friction one
  coefficient: a real stepper rings longer at its resonance, and a lead
  screw's own friction is its stepper's detent here.

## Acceptance criteria

1. A world file with `gravity`, `moves`, `mass`, `friction`, `bounce`,
   `collides`, `on`, a `surface`, a joint's `friction`, and each new sense
   reads, and each wrong field is an error of the file at its place; a drive
   with `slips` is an error that says how a part slips now.
2. A box of 50 mm dropped from 100 mm onto a plate comes to rest on it, within
   0.1 mm of where it rests by hand, and falls on its way as ½ g t², within
   1 mm and 1 mm/s.
3. A box on a slope sticks at 2 degrees below the slope whose tangent is the
   friction and slides at 2 degrees above it with g (sin θ − μ cos θ): the
   friction it slides with within 0.5% of its own, and so the way within 2%
   of the way by hand (near the friction's angle the way is the small
   difference of two large forces).
4. A pendulum swings with the period of its closed form within 1% over three
   and a half periods, and keeps its energy within 0.5% without friction.
5. A ball dropped with a bounce of 0.5 rises again to a quarter of its height,
   within 0.02 of the height.
6. A box on a belt rides at the belt's speed, within 0.7 to 1.1 of it, a box of
   1 kg and one of 5 kg within 0.2 m/s of each other, and slips beneath where
   an end stop holds it, its motor drawing more current than without it.
7. A DC motor that lifts a load runs slower and draws more current than
   unloaded, at the speed and the current of its torque line worked by hand
   within 2%; held by a block its joint's body meets, it stalls, `stalled`
   by the block, drawing its stall current.
8. A stepper that drives a load beyond its torque at its speed loses steps,
   `lost steps` by its load; within its torque it follows every step.
9. A servo turns an arm to the angle its pulse asks, at its speed unloaded,
   and holds it against a load below its stall torque.
10. A part pushed off a belt by a pusher that a firmware drives falls into a
    bin and closes a switch by its touch; the firmware reads it.
11. An accelerometer at rest reads 1 g up, and falling 0; a gyroscope reads
    a turn rate in degrees a second; a distance sense reads the way to the
    first body, and the far end of its range where it meets none; noise is
    the same in two runs of one request.
12. The same request gives the same report, byte for byte, and a runner
    advanced in one piece or in many reports the same.
13. In the window, a free box falls and is carried, drawn where the physics
    has it every frame, at the frame rate the view keeps with a few dozen
    bodies, measured.

## Verification

- Unit tests of the reader: criterion 1.
- Node tests of the physics against closed forms, through the runner with
  the solver's bundle: criteria 2 to 9 and 11, each with its figures worked
  by hand in the test.
- A test of the command with firmware the Arduino command line built:
  criterion 10, and the trial conveyor and printer as rewritten under
  physics.
- The same request twice, and a runner advanced in pieces: criterion 12.
- A hand check in a real window, with screenshots and the frames a second
  with a few dozen bodies: criterion 13.

## Unresolved

- The figures of the stepper (its holding torque, its pull-out speed, its
  rotor) and of the servo (its stall torque, its rotor through its gears)
  were read from no data sheet; each is a round figure of its kind as the
  author knew them.
- A coupling of two joints both ways, which rapier.js 0.20 has no constraint
  for, and joints of a chain in reduced coordinates, whose motors and limits
  rapier.js does not expose.
- A gripper by suction or a magnet.
- Contact modification, which rapier.js does not expose: a belt's surface
  speed is the run's friction toward it.
