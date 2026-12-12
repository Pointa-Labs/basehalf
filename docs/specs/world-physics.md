# The physics of a running world

Status: Draft (2026-11-30, D193: every world that runs is run as rigid
bodies under gravity, by Rapier, with the actuators of its boards giving
force through their transmissions, contact as a sense, and the view drawing
each body where the physics has it; D195: tolerances scaled to the machine,
no body that sleeps, parts fixed to a loose body by `on`, a belt that carries
by its top alone, the friction of a pair, a gearbox held to what it passes,
a stall that is driven and held, senses that set a board's analog sensors,
and the report by each body's centre and turn; D196: the laws the physics
keeps, each with its test, materials with their densities and frictions
from published tables, the body of a board's part weighing that part's
mass, and the plan of the laws and mechanisms not yet kept; D197: Newton
and Euler for free bodies and a gyroscope, rolling, Coulomb's two
coefficients, a chain's energy and joints that do not drift, a loop of links
closed by a pin, and a spring by Hooke, each proved against its closed form,
with what the solver keeps of each and why; D198: a gear that touches by its
teeth, the substeps of an island where teeth meet, and a pair through its
teeth in contact measured and not yet kept, for the solver's contact of
convex pieces of the size of teeth; D199: Rapier in millimetres, by which
convex pieces of a few millimetres touch where they are and a gear pair
keeps its ratio and its phase through its teeth; D200: where a gear
pair's power goes at speed, the contacts the solver foresees across its
play, measured, and its load's torque reaching its motor at 60 rpm; D201: Rapier built by
BaseHalf from its source, at the commit of npm's rapier.js 0.20.0, every
report the same to the byte, and a multibody's hinges given their damping,
motors, and limits, measured and not used yet; D203: a contact of two convex
shapes that turned against each other worked out again at each substep, in
BaseHalf's Rapier, as its narrow phase works a contact out, by which a gear
pair of module 5 at 600 rpm takes 0.19 N·m of its motor where it took 1.04;
D205: a belt's surface speed and Coulomb's two coefficients solved inside
Rapier, by a hook of BaseHalf's Rapier that sets each contact's friction and
the speed of its two surfaces before the solver takes it; D209: the rotor of
an actuator held where its motion is, the body's inertia about its joint's
line where the body turns by that joint alone and the joint's armature
between the two bodies elsewhere, out of every body's gyroscopic forces, a
motor's torque given to its rotor, the joints taken forward in one step and
backward in the next, a joint's friction and its motor solved with the
joint's own rows, a fast body's sweep that skips the bodies its joints keep
it from touching, contact figures that are true, and a run that leaves
physics said so and stopped; D210: a person's hand at the machine's
boundary, a grip of a joint by the solver's motor of the joint up to a
person's force or torque and a force at a point of an object, with the
mechanism deciding the motion and a hand that cannot move a jammed joint
said with the force it pushed with; D218: a hinge that holds weight along
its line counts in its chain's substeps; D219: a ball's centre of mass is its
middle; D220: a body's mass, centre, and inertia are its solid's own, not
its drawing's; D221: Rapier in double precision, by which a slow body moves
as its speed says and a body at rest stays, and a chain's substeps by what
its joints lose alone; D222: the contact of a curved shape worked out as the
shapes stand, by which a cylinder at rest stays and rolls by its law; D223:
a body's inertia in the world worked out again at each substep, by which a
spinning body whose axle is turned keeps its spin; D224: a substep that is
the same taken from either end and the joints of a group solved together,
by which a joint does not give under what it holds and a chain takes the
world's four substeps, a solid's inertia from its triangles and what lies
between them and its faces, and each law's error held against the step;
D225: rolling resistance by law, a contact's size by Hertz from each
material's Young's modulus and Poisson's ratio and the moment against its
rolling from the materials' loss tangent, for a ball and a cylinder, with
the figures read for steel and glass and none for a material whose three
were not all read; D226: the normal of two curved shapes that just touch,
found with the two drawn a little apart; D227: no table of materials and no
`material`: an object gives its own `mass` or `density`, `friction`, and
`elastic`, and the notes say the surfaces that took the typical friction
and the round bodies that nothing held back; D228: a moving solid that is
not convex touches by convex pieces cut by its own faces, which hold its
space and no other, and the notes say a body of too many faces for that
which touched by a shape near it; D229: a solid stands on the whole of a
face of more than four corners, and two shapes that meet for the first time
touch by the normal that parts them most; D230: one scene said in several
ways does one thing, checked by scenes made from numbers; a solid's pieces
are one shape of the solver; a contact has no point where one of its shapes
is not; and a contact that slides is rubbed against its slip; D231: a body
is not where the depth of its contacts puts it, so it slides over the line
where two tables meet and stops at what stands above them)
Decisions: [D193](../decisions.md#d193--a-world-runs-under-physics-rigid-bodies-with-mass-that-gravity-pulls-that-touch-slide-and-are-carried-moved-by-actuators-under-load-and-sensed-by-touch-and-by-sensors-new-2026-11-30),
[D195](../decisions.md#d195--what-a-sorter-and-a-balancing-robot-found-the-engine-doing-wrong-is-fixed-and-a-board-has-analog-sensors-of-their-own-and-motor-drivers-of-two-bridges-new-2026-11-30),
[D196](../decisions.md#d196--an-engine-of-real-physics-and-real-circuits-the-laws-it-keeps-a-parts-figures-from-its-own-data-sheet-or-plainly-none-and-the-mass-of-every-object-new-2026-11-30),
[D197](../decisions.md#d197--the-laws-the-engine-did-not-keep-yet-each-proved-against-its-closed-form-and-made-to-hold-where-the-solver-lets-it-new-2026-11-30),
[D198](../decisions.md#d198--a-gear-is-an-object-by-its-standard-and-a-body-that-touches-by-its-teeth-and-a-pair-through-its-teeth-in-contact-is-measured-and-not-yet-kept-new-2026-11-30),
[D199](../decisions.md#d199--rapier-works-in-millimetres-so-convex-pieces-of-a-few-millimetres-touch-where-they-are-and-a-gear-pair-keeps-its-ratio-through-its-teeth-new-2026-11-30),
[D200](../decisions.md#d200--a-gear-pairs-teeth-take-power-at-speed-through-the-contacts-rapier-foresees-across-their-play-measured-and-the-engine-is-not-changed-new-2026-12-01),
[D201](../decisions.md#d201--rapier-is-basehalfs-own-code-built-from-its-source-at-the-commit-of-npms-0200-the-same-to-the-byte-and-a-multibodys-hinges-take-their-damping-motors-and-limits-new-2026-12-01),
[D203](../decisions.md#d203--a-contact-of-two-convex-shapes-that-turn-against-each-other-is-worked-out-again-at-each-substep-as-the-narrow-phase-works-it-out-new-2026-12-01),
[D205](../decisions.md#d205--a-belts-surface-speed-and-coulombs-two-coefficients-are-solved-inside-rapier-by-a-hook-that-sets-each-contacts-friction-and-surface-speed-new-2026-12-01),
[D209](../decisions.md#d209--the-physics-stays-physical-with-light-parts-joint-friction-acts-contact-figures-are-true-and-a-run-that-leaves-physics-says-so-new-2026-12-01),
[D210](../decisions.md#d210--a-persons-hand-acts-on-a-running-world-from-outside-with-a-persons-force-and-what-the-world-does-not-model-is-given-over-time-and-said-to-be-given-new-2026-12-01),
[D218](../decisions.md#d218--a-hinge-that-holds-weight-along-its-line-counts-in-its-chains-substeps-so-links-on-upright-hinges-do-not-turn-by-themselves-new-2026-12-06),
[D219](../decisions.md#d219--a-balls-centre-of-mass-is-its-middle-new-2026-12-06),
[D220](../decisions.md#d220--a-body-weighs-by-its-solid-not-by-its-drawing-new-2026-12-07),
[D221](../decisions.md#d221--the-solver-computes-in-double-precision-and-a-chain-takes-the-substeps-its-joints-loss-needs-new-2026-12-07),
[D222](../decisions.md#d222--a-curved-shapes-contact-is-worked-out-as-the-shapes-stand-so-a-cylinder-at-rest-stays-and-rolls-by-its-law-new-2026-12-07),
[D223](../decisions.md#d223--a-bodys-inertia-in-the-world-follows-its-turn-through-a-steps-substeps-new-2026-12-07),
[D224](../decisions.md#d224--a-substep-is-the-same-taken-from-either-end-the-joints-of-a-group-are-solved-together-and-a-laws-error-is-held-against-the-step-new-2026-12-07),
[D225](../decisions.md#d225--a-body-that-rolls-is-resisted-by-law-hertzs-contact-and-its-materials-loss-with-figures-only-where-they-were-read-new-2026-12-07),
[D226](../decisions.md#d226--the-normal-of-two-curved-shapes-that-just-touch-is-found-with-the-two-drawn-a-little-apart-new-2026-12-07),
[D227](../decisions.md#d227--the-engine-has-no-table-of-materials-an-object-gives-its-own-figures-and-the-report-says-what-stood-in-for-those-it-left-out-new-2026-12-07)
[D228](../decisions.md#d228--a-moving-solid-touches-by-convex-pieces-cut-by-its-own-faces-and-the-report-says-a-body-that-touched-by-a-shape-near-it-new-2026-12-12)
[D229](../decisions.md#d229--a-solid-stands-on-the-whole-of-a-face-of-more-than-four-corners-and-two-shapes-that-meet-for-the-first-time-touch-by-the-normal-that-parts-them-most-new-2026-12-12)
[D230](../decisions.md#d230--one-scene-said-in-several-ways-does-one-thing-and-three-faults-that-six-hundred-scenes-showed-are-mended-new-2026-12-12)
[D231](../decisions.md#d231--a-body-is-not-where-the-depth-of-its-contacts-puts-it-it-slides-over-the-line-where-two-tables-meet-new-2026-12-12)
[D233](../decisions.md#d233--a-joint-without-ends-whose-friction-is-0-is-a-joint-that-nothing-holds-new-2026-12-12),
[D236](../decisions.md#d236--a-servo-is-a-dc-motor-behind-its-gears-and-its-own-bridge-its-torque-its-speed-and-its-current-follow-its-supply-and-its-load-new-2026-12-13),
[D237](../decisions.md#d237--a-motor-pushes-into-its-joints-end-and-a-joint-stands-at-its-end-where-its-end-holds-it-new-2026-12-13),
[D238](../decisions.md#d238--a-steppers-torque-is-its-coils-current-which-its-driver-holds-as-far-as-its-supply-pushes-it-new-2026-12-13),
[D239](../decisions.md#d239--a-motors-place-on-a-hinge-is-given-within-a-turn-of-the-solvers-angle-new-2026-12-13),
[D252](../decisions.md#d252--a-lead-screws-thread-holds-its-nut-or-lets-it-go-by-its-lead-its-flank-and-the-friction-of-its-two-surfaces-new-2026-12-13),
[D253](../decisions.md#d253--a-steppers-detent-is-its-magnets-pull-periodic-in-its-rotors-angle-with-a-full-steps-period-new-2026-12-13)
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
(`friction`, `bounce`), a belt (`surface`), a pin that closes a loop of links
(`pins`), and a spring (`springs`, D197). The earlier rules that the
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
- (D197) Each mechanical law the physics keeps is proved against its closed
  form by a test of its own: Newton and Euler for free bodies and a body on
  a pivot, rolling, Coulomb's two coefficients, a chain's energy and joints
  that do not drift, a loop of links, and a spring; and where the solver
  keeps a law only so far, its limit is measured and written down.

## Non-goals

Meant, each with its own part of this specification first:

- Bodies that bend: a belt's stretch, a cable. A spring is a part of the
  world between two bodies ([springs](#springs), D197), not a body that bends.
- Two joints held by a ratio both ways where both carry moving parts (a
  gantry on two screws of two motors, two fingers of a gripper), and a joint
  of two or three axes (a ball joint). A chain of joints is solved as the
  bodies and joints it is, with the substeps its swing needs
  ([chains](#chains), D197), and a loop of links closes by a pin
  ([pins](#pins), D197).
- A gripper that holds a part by suction or a magnet.
- A sensor chip with a program of its own (a time-of-flight distance sensor
  that is told to range) and pressure: sensor chips on a bus read the
  world by their register maps since D207 (board-running.md, "A sensor
  chip").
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
- **Rapier works in millimetres** (D199). The one module that reaches it
  (`physicsEngine.ts`) converts what the run gives it and what it answers,
  and keeps masses in kilograms, so in the solver a force is in millinewtons
  and a torque in micronewton-metres. Rapier's test of two convex shapes
  holds tolerances of a fixed size in its own unit: with lengths in metres
  it found convex pieces of a few millimetres where they were not, and in
  millimetres it finds them where they are ([limits](#limits)).
- **Rapier computes in double precision** (D221), as JavaScript does: a
  number the run gives it reaches the solver as it is. In single precision
  a place is known to one part in 17 million, and what a body moves in a
  substep is added to its place: a body 300 mm from the world's origin
  could be nowhere nearer than 0.00003 mm to where it was, so at 0.03 mm/s
  it stood still, at 0.1 mm/s it went 22% too far, and with the 64 substeps
  of a chain it stood still at 0.3 mm/s; a body turned by a radian did not
  turn at 0.0001 rad/s; and the rounding of a contact's depth left a body
  at rest a speed of some 0.0004 mm/s. In double precision the same bodies
  move and turn by their speeds to four digits, and a body at rest stays
  ([Rapier, built from its source](#rapier-built-from-its-source)).
- **The step** is the run's millisecond (world-running.md, "The run"): the
  physics is stepped once at the end of each step of a millisecond, after
  every board ran to it, with fixed steps only. Rapier's solver takes four
  substeps of it, and an island in which teeth meet as many as its teeth's
  passing needs ([gears](#gears), D198). A chain of joints takes no more
  than the world's four ([chains](#chains), D224). At each substep a body's
  inertia in the world is the body's own as it stands then (D223): its
  joints, its contacts, and the torque it is given act through it, and
  Rapier as published worked it out once, where the body stood as the step
  started.
- **A substep is the same taken from either end** (D224): half of what
  gravity and the forces change the speeds by, the solve of the joints and
  the contacts, the move, the other half, and the solve again where the
  bodies then stand. A step that is the same forward and backward is off by
  the square of its size, and neither gives nor takes energy steadily
  ([the step's order](#the-steps-order-and-what-holds-in-every-scene)).
  Rapier as published took the whole change first, solved once with each
  row's push back to its place, moved, and solved once more without it:
  off by the first power, with each joint pushed back by itself after the
  move. A body's way in a step under a steady force was v t and
  (n + 1) / 2n of a t² at n substeps, 5/8 at four, where it is a t² / 2:
  the shaft of the trial conveyor's motor, whose way in a millisecond its
  board takes for its speed, read 0.114 rad/s in the first millisecond it
  turned in, where a t² / 2 gives 0.091, and its winding's most current
  0.7889 A, where it is 0.7896 A. In BaseHalf's Rapier
  ([its ninth patch](#rapier-built-from-its-source)):
  - **The joints of a group are solved together.** Each row keeps its force
    apart from what it gives to push its joint back to its place, starts
    each pass from the force it held, and all the rows of the bodies that
    joints join are solved as one set of equations (by conjugate gradients,
    each row's own share of inertia the preconditioner) until what they are
    off by is a billionth of what they hold; the rows that come to a bound
    or leave one, a limit, a motor at its most, a friction, are found in at
    most eight rounds. A joint's limit is its nearer end, foreseen: the row
    lets the joint come no nearer its end in a substep than it is from it.
  - **A contact** gives half of what it kept before each of the two passes
    and takes its bodies' inertia again after the move. Its friction is
    solved in both passes and holds a speed of slip, never a place: Rapier's
    friction rows of the pass with the push also drew the two bodies back to
    where the contact's points stood when the pair was last worked out,
    which is no force of friction.
  - **The gyroscopic term**, ω × I ω, of each half is taken at the middle
    of the turn rates before and after that half, and settled with the rows
    in at most eight rounds, until the work it does, which is none, is a
    billionth of the body's energy of turning.
  - **A motor's place moves at the motor's speed through the step.** A
    motor is given a place and a speed: the place is where it is as the
    step starts, and at each substep the solver holds the place that has
    moved on at that speed. A stepper's rotor and a hand's grip are on the
    path they are given with no lag while it moves steadily.
  - **A spring's force** (the run's, between two bodies) is taken where the
    spring will be half a step on, by its length and its speed now: a
    spring's period is off by the square of its frequency times the step.
- **Gravity** is the world's `gravity`, in millimetres per second squared,
  `[0, 0, -9810]` unless given: `z` is up (worlds.md, "Terms").
  `"gravity": [0, 0, 0]` runs a world without it.
- **The length unit** (D195). The depth to which the solver lets two shapes
  lie in each other before it pushes them apart is a thousandth of the
  machine's length unit: the size of its smallest moving part, the cube root
  of that part's solid's volume, from 5 mm to a metre; a metre in a world in
  which nothing moves. A machine of parts of 20 to 400 mm has a length unit
  of some 20 mm, and its contacts give some micrometres, where Rapier's own
  unit of a metre let them give a millimetre's worth of its tolerance. Rapier's
  own `lengthUnit` stays a metre, a thousand of its millimetres (D199), so
  that what it scales stays what it was: the depth left, the distance from
  which contacts are foreseen, and how fast a contact pushes two shapes
  apart. It also bounds how fast a joint's end pushes back a shaft that
  passed it, in radians a second as in its unit: at a machine's size a
  servo's arm passed its end by 0.07 degrees and rang 0.02 beyond it on its
  way back (D195), and in millimetres that bound is a thousand times what it
  was in metres. Shapes are foreseen to touch from 0.5 mm apart: at 2 mm a
  box dropped flat landed thrown sideways by millimetres. A foresight wider
  than the play of a gear pair brakes the pair at speed, and a narrower one
  finds contacts late ([gears](#gears), D200).
- **The ground** (D195) is a body that is moved nowhere, Rapier's kinematic
  body, and not its fixed one: a contact with a fixed body gave some 2 mm a
  newton whatever its stiffness (a block of 33 g sank 0.069 mm, a stack of
  four 0.28 mm), and one with a body that is moved nowhere gives what the
  stiffness of contacts asks.
- **No body sleeps** (D195): Rapier stops a body that has moved slower than
  its bounds for a while, which a wheel that rolls down a slope of half a
  degree, or a robot that balances, does while a force is on it.
- **Each pair's contacts are worked out again at every step** (D195). Rapier
  keeps a pair's points while the two have moved less than some 5% of the
  length unit against each other, and a block slid off a belt on points left
  under it.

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
- **A moving body** (moved by its joints, free, or placed) touches by its
  solid (D228). A convex solid touches by the convex hull of its triangles'
  corners, which is the solid. One that is not convex touches by its convex
  pieces, cut by its own faces: the planes of its triangles cut the box of
  its corners into convex cells until no cell holds a triangle within it,
  and the cells that lie in the solid are its pieces. Each piece is bounded
  by planes of the solid's faces alone, so the pieces hold the solid's space
  and no other, to the last places of its corners' numbers. A tray, or a
  cap that is open below, is its floor and its four walls, each as thin as
  it is; a tube of 32 flat sides is 32 pieces. What stands 0.25 mm from the
  solid stands 0.25 mm from its pieces.
  The pieces are one shape of the solver (D230), not a shape each: Rapier
  takes the contacts of one shape's parts with another shape together where
  their normals agree within 5 degrees, and holds the two by four points of
  them all, as it holds a convex solid. As a shape each, a tube of 32 pieces
  let go flat 3 mm above a table met it by 32 contacts at once, which the
  solver's passes shared out unevenly: it landed turned by 1.2 degrees and
  0.44 mm to the side.
- **A moving solid of more than 4,000 triangles, or of more than 64 such
  pieces,** is not cut by its faces: a round hole drawn with 32 flats is 32
  pieces, so a plate of two such holes is cut and one of three is not. The
  bound is what a run cost when it was set, with each piece a shape of its
  own: each piece that lay on a floor added a hundredth of the time it ran
  for. As one shape (D230) a piece adds some 0.14 hundredths, on the machine
  it was measured on: 5 s of a plate of 63 pieces lying flat run in 0.43 s
  where they took 3.1. The bound is as it was, and is to be measured again.
  It touches by a shape near its solid:
  its convex hull, or, where it fills less than 0.8 of that hull, convex
  pieces found in a grid of 64 cells along its longest side. Such pieces
  do not lie on the solid's faces: those of a cap of 18.5 mm, in cells of
  0.29 mm, caught on what stood 0.5 mm inside its skirt and not on what
  stood 0.75 mm. The report's `notes` name each such body that touched
  something ([what the report says](#what-the-report-says)).
- **A gear or a rack** (worlds.md, "Gears", D198) that moves touches by its
  teeth: each tooth a convex piece of its own, from a tenth of a module
  inside its root circle to its tip, and its hub (the polygon of its root
  circle, its bore filled) or a rack's back one more. A fixed one touches by
  its triangles, as any fixed body.
- **An object of one step that adds** a sphere, a box, or a cylinder, with
  nothing cut from it, touches as that shape itself: a ball rolls as a ball,
  where a hull of its triangles would roll on its flats.
- A body's shape is its own; two objects of one body (several objects that
  one joint moves alike) each keep theirs.

### Mass

- A moving body's mass is its `mass` in grams where its object gives one;
  else, for the body of a part of a board, the part's mass (below); else its
  solid's volume times its `density`, or the density its part file gives
  where the world that uses the part gives none;
  else its volume at 1 g a cubic centimetre, the density of water, an
  assumption the report's `notes` say of each body weighed so.
- **The body of a part of a board** (D196). An object of the world with
  `"part": "pcb.M1"` is the body of that part off its board, the case of a
  motor, a stepper, or a servo, which its board file has as the connector
  its wires plug into: it weighs the part's `mass`, from its part file or its
  board, or the typical mass of its kind, which the report's `notes` say as
  assumed (a typical small DC gear motor's 9.5 g, Pololu's micro metal
  gearmotor #1101; a typical NEMA 17 stepper's 280 g, MotionKing's 17HS4401,
  catalogue MK1301 Rev. 05, p. 9; a typical micro servo's 9 g, Tower Pro's
  SG90). `part` names a part of a board the world holds, written as a
  drive's part is: a board that is none of the world's is an error of the
  file at the object's `part`, and a part that is no motor, stepper, or
  servo is refused when the world runs.
- **Its volume, its centre, and its inertia are its solid's own, not its
  drawing's** (D220), as for a body of one density, scaled to its mass. The
  triangles a solid is drawn by are flats inside its curves: they hold less
  than the solid (a ball of 10 mm radius 0.47% less, one of 3 mm 1.6%, a
  cylinder of 12 mm radius 0.16%), and put a ball's centre some
  ten-thousandth of its radius aside, so that a ball that touches as a true
  ball rolled its heavy side down (D219).
  - An object that touches as a ball, a box, or a cylinder itself ([the
    shape that touches](#the-shape-that-touches)) has that shape's volume,
    centre, and inertia by their formulas: a ball's 4/3 π r³ and 2/5 m r²,
    a box's m (b² + c²) / 12, a cylinder's m r² / 2 about its axis and
    m (3 r² + h²) / 12 across it.
  - Any other closed solid has the volume and the centre the kernel
    measures of the solid itself (worlds.md, "Building": true to a
    millionth of itself, or a hundred-thousandth with a fitted face), which
    the build gives beside its triangles, to the command and to the window
    alike, so that a run weighs a body as a check does.
  - **Its inertia is its triangles' and what lies between them and its
    faces** (D224), about the kernel's centre, in proportion to its mass.
    The triangles' own is off by 0.2 to 0.8% within 0.05 mm of a tube, a
    cylinder, or a ball of some 10 mm. At each corner of a triangle the
    kernel gives the direction the face itself looks in. Along an edge that
    direction turns, and the face leaves the edge as an arc leaves its
    chord: by an eighth of the edge times the change of the direction along
    it, at the edge's middle, and by 3/40 of the square of that change
    more, with which the arc of a circle holds the area its segment has.
    Over the triangle the face stands off it, along the triangle's own
    direction, by the quadratic that is nothing at the corners and each
    edge's distance at its middle. What that holds, counted with its sign,
    more where a face bulges and less where it is hollow, is added to the
    triangles' inertia. The same sum gives a volume, held against the
    kernel's: where the triangles with it are further from the kernel's
    volume than the triangles alone, by more than the measure's own
    millionth, the corners' directions are not the faces', and the inertia
    is the triangles'. Measured against formulas, at the usual 0.05 mm:
    cylinders of 2, 12, and 150 mm radius within 3e-7, tubes of 12 over 6,
    12 over 1, and 40 over 39 mm within 6e-7, a plate with a round hole off
    its middle within 7e-9, a solid of flats exact; a face that curves both
    ways less well, half a ball of 10 mm within 1.1e-5, a ball of 10 mm
    4.8e-5 and one of 3 mm 1.6e-4 ([limits](#limits)). It costs a tenth of
    a millisecond for some hundred triangles and 13 ms for 14,000, and no
    finer triangles are asked of the kernel.
  - A solid that is not closed, or a build that gives no measure, weighs by
    its triangles, as before.
- A fixed body has no mass: nothing moves it.

### Materials

The engine has no table of materials, and an object has no `material`
(D227). What a thing is made of reaches a run as the figures its object
gives: its `mass` or its `density`, its surface's `friction`, and its
`elastic`. A file that writes `material` has an error at the field, which
says that no table of materials is read and what the object gives instead.

- **Why none.** A material's name stands for many materials, and a figure
  under the name is one of them. Of the ten names the table held from D196
  to D225, the sources read gave steels from 7.8 to 8.03 g a cubic
  centimetre, a spread that matters little; but steel on steel a friction at
  rest of 0.5 to 0.8 and wood on metal 0.2 to 0.6, a rubber's modulus to a
  factor of ten, the loss of one rubber compound with carbon black 23 times
  that of the same rubber without, and the loss of PLA three times apart in
  two sources. A friction is no figure of one material at all: it is of two
  surfaces and what lies between them ([surfaces](#surfaces), "Why the
  mean"). The table gave such figures the look of constants, and gave
  nothing for a material it did not name. What it held, with each figure's
  source, is in D227.
- **Where a figure comes from.** The agent that writes the file finds it.
  The person who asked for the product is not asked for figures. The twin
  comes before the thing: it is built and run first, and the prototype is
  made from it once it is found good. So no part of it is at hand to be
  weighed or measured, and each figure is one the design settles.
  - A part that will be bought, as a motor, a bearing, a wheel, or a cell,
    is a real product that the design chooses: it gives the `mass` that its
    maker's or its seller's page says for its model.
  - A part that will be made from the twin, as one to be printed, cut, or
    turned, is the design's own. The design settles what stock it is made
    from, and the part gives the `density` that the stock's data sheet says,
    which the grades of one metal share within a few per cent. Where the
    design has it made not solid throughout, as a print with its infill, it
    will weigh less than its solid at that density: it gives the `mass`
    worked out from that density and its fill, which the agent says is
    worked out. The person is told what each such part is to be made from,
    and makes the prototype by it.
  - A `friction` is given where a measurement of two such surfaces is
    known: on the object, or for the pair in `pairs`. A part's data sheet
    seldom has one.
  - An `elastic` is given where its three figures are known: the modulus and
    Poisson's ratio from the stock's data sheet, the loss from a measurement
    ([rolling resistance](#rolling-resistance), "Where a loss comes from").
  - A figure that several objects share is a parameter of the world or of a
    shared file (worlds.md, "Sizes that files share"), since each of these
    numbers may be an expression: `"density": "steel"`, with a parameter
    `steel` of 7.85.
- **What stands in for a figure that is not given**, each said in the
  report's `notes` in every run it acts in ([what the report
  says](#what-the-report-says)):
  - no `mass` and no `density`: the body weighs as water, 1 g a cubic
    centimetre, and a note says it of each such body;
  - no `friction`: the surface takes a typical 0.5, and one note names the
    objects that touched something with none given;
  - no `elastic` on one of two bodies that touch: nothing holds a ball or a
    cylinder back as it rolls, and one note names those that touched so.

  A note says what the run took. It asks for no figure: one that was not
  measured is left out, and the note stays.
- **Standard parts keep their rule.** A fastener weighs as steel, 7.85 g a
  cubic centimetre, unless its object gives its `density` or its `mass`
  (worlds.md, "Fasteners"). The body of a part of a board weighs that part's
  mass ([mass](#mass)).

### Surfaces

- `friction` is the friction of the object's surface (D197): one number, a
  coefficient for sticking and sliding alike, or two, `{ "static": 0.61,
  "dynamic": 0.47 }`, the first at rest and the second while it slides, not
  above the first; its own, or a typical 0.5, which the report's `notes` say
  of the objects that touched ([materials](#materials), D227). Two surfaces
  in contact have the mean of their two, each coefficient alike.
  How the run keeps two coefficients is [Coulomb's two
  coefficients](#coulombs-two-coefficients).
- `bounce` is the share of its speed that a body keeps along the line of an
  impact, 0 unless given (restitution). Two surfaces have the mean of their
  two.
- `elastic` is how the object's material gives under a load and what of that
  it loses (D225): `{ "modulus": 200, "poisson": 0.303, "loss": 0.003 }`,
  its Young's modulus in gigapascals, above 0; its Poisson's ratio, above −1
  and at most 0.5; and its loss tangent, from 0 to 1. The three are given
  together; an object has its own or none (D227). By them a ball or a
  cylinder [resists rolling](#rolling-resistance), and they change nothing
  else of a run: a
  body stays rigid, and rests on another sunk by what the solver gives, as
  below. A figure outside its range, one of the three missing, or an
  `elastic` that is no object is an error of the file at its place.
- A body touches the bodies it is not joined to. Two bodies that a joint
  joins do not touch each other, and two objects of one body do not.
- **Bodies that share space at the start** do not touch each other in the
  run, anywhere: a contact would throw them apart. Where two objects share
  more than 0.05 mm at the start, every pair of their shapes is kept apart,
  as a screw in its nut, a shaft in its bearing, or a carriage on its rail,
  and the report's `notes` say each pair and how deep. It is no finding: a
  machine's parts often share space so on purpose.
- A body rests on another sunk by some micrometres: a block of 33 g by
  0.003 mm, a stack of four such blocks by less than 0.05 mm in all (D195).
- **The friction of a pair** (D195). `pairs` of the world gives two objects
  a friction of their own where they touch, in place of the mean of their
  two surfaces':

  ```json
  "pairs": [{ "objects": ["box", "endStop"], "friction": 0 }, { "objects": ["cube", "plate"], "friction": { "static": 0.6, "dynamic": 0.4 } }]
  ```

  Each names two objects of the world, once; the friction is 0 or more, one
  coefficient or two as an object's (D197). A pair of a belt and what lies on
  it holds as any pair, with the belt's surface speed (D205). A pair that
  names an object twice, one the world does not have, or a pair given twice
  is an error of the file at its place.
- **Why the mean** (D205). No law gives the friction of two surfaces from
  each one's: a coefficient is a pair's, measured on the two together, and
  `pairs` hold a pair's own figure. Where each surface has a figure of its
  own, measured against some third surface, and the two are as near as those
  the tables read for D196 gave dry metals against steel, 0.4 to 0.65, any
  rule of two (the mean, the geometric mean of game engines, the least) lies
  within a few hundredths of another; they part only for a slick surface,
  where the pair's own figure is the one to give (a smooth stop is a pair of
  0, D195). The mean is what every file and the skill say, and two surfaces
  of one figure keep that figure under it.

### Coulomb's two coefficients

A contact sticks with its static coefficient and slides with its dynamic
one (D197). Both are held inside Rapier's solver (D205): BaseHalf's Rapier
has a hook that sets the friction of each contact before the solver takes
it, from a table the engine fills ([Rapier, built from its
source](#rapier-built-from-its-source)).

- **Each shape has its two coefficients**, its surface's (above). Two
  shapes in contact have the mean of their two, each coefficient alike, or
  their pair's own (`pairs`). A shape whose two are one, and that is of no
  pair and no belt, is left to Rapier's own friction, the mean of the two,
  which is the same.
- **Which of the two a contact takes is chosen at the start of each step,
  by how far it has slipped.** It sticks, with the static coefficient, until
  it has slipped 0.01 mm since it last stood; it slides, with the dynamic
  one, from then on; and it stands again once it slips slower than
  0.01 mm/s. How fast it slips is how fast its two bodies move past each
  other at the middle of its points, along its surface, as the step starts,
  less the difference of a belt's surface speed (below); how far is that
  speed times the step, added up over the steps it slips in. A real dry
  contact slips some micrometres before it slides, its pre-sliding slip;
  Rapier lets a contact it has just made slip a micrometre or two while it
  settles, which is no sliding (D197).
- **The solver holds the friction**, with the coefficient chosen: a contact
  that sticks holds while the force that holds it is within the static
  coefficient times how hard it is pressed, and one that slides is held back
  by the dynamic one times that, equal and opposite on its two bodies, in the
  same solve as every other force of the step.
- So a block at rest on a slope holds below the angle whose tangent is its
  static coefficient; above it, it slides with its dynamic one; a block that
  slides on a slope steeper than the angle of its dynamic coefficient slides
  on, as a real one does, and one let go a little above such a slope lands
  sliding; and a pull that rises slowly holds a block until it passes its
  static coefficient times its weight, and then slides it against its
  dynamic one.
- **Why by the slip, and not by a speed or the solver's own test.** Rapier's
  solver clamps each contact's friction to its coefficient times how hard it
  is pressed, in each substep, and keeps no state of sticking: it has no
  test of its own. A test of speed alone, the dynamic coefficient wherever a
  contact slips faster than 0.01 mm/s, breaks loose a block let go resting on
  a slope below its static angle, while its contact settles: measured with
  the pre-sliding slip taken out, steel on steel at 32° (held below 33.0°)
  slid 136.6 mm in 0.4 s, the pair of 0.6 and 0.4 at 29° (held below 31.0°)
  106.2 mm, and a block that a rising pull draws moved 46 mm before the pull
  reached 0.99 of its static friction's force. With it, each holds within
  0.004 mm ([limits](#limits)).
- **Before D205** the solver held the static coefficient alone, and the run
  gave back the difference to the dynamic one after each step: from the
  step's contacts, a force along the slip in the next step, of the
  difference of the two coefficients times the force the two pressed with,
  capped by what would stop the slip in a step (D197). It came a step late,
  outside the solve, and the friction it left was the solver's static one
  less a force of the step before.

### Rolling resistance

A ball or a cylinder that rolls is held back, and one put on a slope slight
enough stays, by a law and the two bodies' figures (D225). Where the two
touch, both give a little, over a patch whose size Hertz's contact gives. As
the body rolls, the material ahead of the patch's middle is pressed and the
material behind it lets go, and gives back less than it took, by its loss:
the two press each other a little ahead of the middle, with a moment against
the rolling.

- **The patch**, by Hertz. Two bodies pressed together with N give together
  by 1/E* = (1 − ν1²)/E1 + (1 − ν2²)/E2, and are round together by
  1/R = 1/R1 + 1/R2, a flat counting nothing. Where they touch at a point, a
  ball on a flat or on a ball, the patch is a circle of radius
  a = (3 N R / (4 E*))^(1/3). Where they touch along a line of length L, a
  cylinder on its side on a flat or along another cylinder, it is a strip of
  half-width a = (4 N R / (π E* L))^(1/2).
- **The moment** against the rolling is M = (6/π²) tan δ a N at a point,
  about any line of the surface, and M = (8/(3π)) tan δ a N along a line,
  about that line. tan δ is the loss tangent of the two together, each one's
  by its share of the give: tan δ = (c1 tan δ1 + c2 tan δ2) / (c1 + c2),
  with c = (1 − ν²)/E.
- **What it comes to.** As a coefficient, μ = M / (N r) for a body of radius
  r. The body stays on a slope while tan θ is below μ; it rolls down a
  steeper one with 5/7 (a ball) or 2/3 (a cylinder) of g (sin θ − μ cos θ);
  on a level floor it slows by 5/7 μ g or 2/3 μ g and then lies still. μ
  grows with the load, by its cube root for a ball and by its square root
  for a cylinder. With the figures read for hard steel (200 GPa, 0.303, and
  a loss of 0.0030, below) on both, a ball of 10 mm radius, 32.7 g, touches
  its floor over a = 0.028 mm and has μ = 5.1e-6: let go at 100 mm/s it
  rolls 140 m. The tests' soft material, of 5 MPa and a loss of 0.3, gives a
  ball of 4 g a patch of 0.36 mm and a μ of 0.0065.
- **Where the law comes from.** The patch is Hertz's (1882). The moment is
  the loss of a linear material whose loss tangent is the same at every
  rate, rolled over steadily: B. N. J. Persson, "Rolling friction for hard
  cylinder and sphere on viscoelastic solid" (arXiv:1008.4493), its
  equations 11 for a cylinder and 17 for a sphere, whose integrals at a
  constant loss tangent are 4/(3π) and 1/4. It has the form that Johnson
  (1959) gives as Greenwood's, a resistance k a / r with k = (3/16) α for a
  ball, α being Tabor's share of the strain's energy that a cycle loses; the
  two agree with α = (32/π²) tan δ, and steel's α of about 1 per cent there
  is its 0.0030 here.
- **Where a loss comes from** (D225, D227). The loss is the one a rolling
  contact shows, where that was measured. The engine holds none; these are
  the readings of 2026-12-07, each an example with its source, for the
  object that is of that very stuff.
  - Hard steel: K. L. Johnson, "The influence of elastic deformation upon
    the motion of a ball rolling between two surfaces", Proc. Instn Mech.
    Engrs 173 (1959), rolled hard steel balls between hard steel flats and
    found the part of their resistance that their material's loss gives to
    be k a / r, with k = 0.0018; the law above gives k = (6/π²) tan δ, so
    tan δ = 0.0030. With a modulus of 200 GPa and a Poisson's ratio of 0.303
    (The Engineering ToolBox: structural steel ASTM-A36, mild steel), a ball
    so written resists as those balls did.
  - A metal pressed at a contact loses more than its small vibrations show:
    cold-rolled mild steel loses 0.6e-4 in a vibration, the same from 500 Hz
    to 20 kHz (R. A. Johnston, "Internal and Acoustic Damping of Vibrating
    Beams and Rods", thesis, University of Edinburgh, 1966, p. 1), a
    fiftieth of its loss in rolling. A metal whose rolling was not measured
    has no figure to give, rather than its vibrations'.
  - Glass stays elastic until it breaks, and its loss in a contact may be
    taken as its vibrations': 0.6 to 2 e-3 (L. Cremer and M. Heckl,
    Structure-Borne Sound, Springer, 1988, as given in T. Irvine, "Damping
    Properties of Materials", Revision D, 2010, Table 7), with 70 GPa and
    0.2 for a soda-lime glass (AGC, Planibel technical data sheet, 11/2024,
    p. 4).
  - A polymer's, a wood's, and a rubber's are those of the very stock, at
    the rate and the temperature they were read at: the sources read differ
    by three times for PLA, and by 23 times between one rubber with carbon
    black and without.
- **How the run gives it.** The hook that sets a contact's friction
  ([Coulomb's two coefficients](#coulombs-two-coefficients)) also gives the
  solver, for a contact of two shapes it knows, the law's factor and, for a
  line, the line. The solver adds two rows to the contact, about two lines
  of its surface (one row, about the line of contact, for a line), and
  solves them with the contact's own rows in both passes of each substep:
  each holds the two bodies from turning against each other about its line,
  up to the moment the law gives for the force the contact presses with in
  that substep, the two rows of a point bounded together. So a body below
  its μ does not turn at all, as a block below its static friction does not
  slide, and one above it is held back by M. What the rows held is kept from
  a substep to the next, as a contact's other forces are ([the tenth
  patch](#rapier-built-from-its-source)).
- **Which shapes.** Those the engine knows the round and the flat of, the
  shapes that touch as themselves ([the shape that
  touches](#the-shape-that-touches)): a ball, a cylinder's side, and a flat,
  which is a box's face or a cylinder's end. A ball on a flat or on a ball;
  a cylinder's side on a flat; a cylinder's side along another's, their axes
  parallel. The line's length is as far as the contact reaches along it.
- **What has none**, and rolls as before with nothing against its rolling: a
  contact where either body has no figures, which the report's `notes` say
  of a ball or a cylinder (D227), or where neither loses; a ball
  on a cylinder's side and cylinders across each other, whose patch is an
  ellipse; a rim or an edge; a body that touches by a hull, by convex
  pieces, or by its triangles, as a wheel with a hub, a gear, a cone, or a
  floor with a hole cut in it ([unresolved](#unresolved)).
- **Limits of the law.** The loss is the same at every rate, so a body at
  rest is held up to μ; a real polymer's loss changes with how fast it is
  pressed and with its temperature, and at rest it creeps: a figure is right
  near the rate and the temperature it was read at. The law is for a loss small against 1 and a contact within
  its materials' elastic range, not for a tyre, a body soft enough to
  flatten, or a contact pressed past its yield. Slip within the patch where
  a ball runs in a groove that fits it, the surfaces' roughness, and the air
  are not in it, and for hard metals they are as much as it or more. The
  bodies stay rigid: the patch is worked out and not made, and a body rests
  sunk by what the solver gives, not by a.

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
- **Its top is a body of the solver** (D205), where an actuator drives the
  belt: the belt's shapes ride a body of their own that slides along
  `along`, held to the ground by a slide, and that turns not at all, whose
  speed is the speed of the belt's surface. That body is the actuator's
  rotor, the joint's travel a millimetre a millimetre of belt: its mass is the rotor's
  inertia seen at the belt's surface, its inertia over the square of `per`
  over 2π (5.54 × 10⁻⁴ kg·m² on a roller of 24 mm, 3.85 kg), and the
  actuator's torque pushes it along. Its shapes stand where the belt is:
  each step starts with them there, and within the step they ride the
  body's slide, a step's travel at most. They touch only what moves by
  forces, not the ground under them.
- **So what rides the belt, its surface, and its motor are one solve.** The
  solver's friction moves what touches the top toward the surface's speed
  as it moves any two bodies toward one speed, with the friction of the two
  surfaces or their pair's, static while the contact sticks and dynamic
  once it slides ([Coulomb's two coefficients](#coulombs-two-coefficients)),
  and that friction is the motor's load in the same solve, equal and
  opposite. A box set on the belt rides it as the belt gathers speed where
  its friction can follow, and slides with the dynamic coefficient where it
  cannot; it slips beneath where an end stop or a pusher holds it, held back
  by the dynamic coefficient times how hard it presses, which the motor
  carries at once. A box heavier than the rotor seen at the belt speeds up
  with the motor as one mass.
- **One actuator, a belt and its rollers.** An actuator that drives a belt's
  surface takes the belt's top as its shaft: its other drives follow it by
  their `per`, as any second joint of an actuator does (a roller that turns
  with the belt is placed where its turn puts it). The first belt of the
  file an actuator drives is its shaft; another belt on the same actuator,
  or on the same joint, stands on the ground and takes its speed as below.
- **Only its top moves** (D195): a contact whose outward normal from the
  belt is more than 45 degrees from the belt's own `+z` is on its side,
  which stands. The sides ride the body as the top does, and each step they
  are given its speed back as the speed of their surface, as the step
  starts (a solver contact's tangent velocity, Rapier's), so that a body
  that touches the belt by a side is not carried and has the friction of the
  two surfaces with it as with a frame. A body that has left the belt is not
  carried, since each pair's contacts are worked out again at every step. A
  block pushed 8 mm clear of a belt's edge stayed level and rode along at
  the belt's speed for some 0.6 s, on points left under it (D195).
- **A belt no actuator turns as its shaft** (a second belt of an actuator or
  of a joint, or one no actuator drives) stands on the ground, and its top is given the speed of its
  surface as the step starts, `along` times its joint's speed, as the speed
  of the contacts' surface; the friction the solver gives its top in a step,
  along its travel, reaches its actuator's shaft at the next step, a torque
  of that force times `per` over 2π. A load heavier than the rotor seen at
  that belt rings with it, as a coupling a step late does
  ([limits](#limits)).
- **Before D205** the solver gave a belt no friction with anything, and the
  run gave what touched its top a force toward the surface's speed: from
  each contact of the step before, as much as would stop the patch's slip in
  a step, by the mass the patch had at its point, up to the static friction
  times the force it pressed with, else the dynamic one; with a torque that
  held the patch's turn about the line of the contact; and that force,
  against the belt's travel, was the motor's load at the next step.
- **Why a body, and not the surface's speed alone.** With the speed of the
  top given to the contacts as their surface's (the tangent velocity
  alone), the solver held the box to the surface's speed at once while the
  motor felt the box a step later, and a box heavier than the rotor seen at
  the belt rang with it: a box of 5 kg on a roller of 24 mm (the rotor
  3.85 kg there) swung the belt's speed by some 4 mm/s every few steps, and
  the motor ran to 207 rpm of its 200 with no steady speed. As a body of the
  solver, the same box rides the belt smoothly and the motor runs at 200 rpm
  on 0.102 A.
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
- **Fixed to the body it is on** (D195). An object with `on` and no joint of
  its own beyond those of the object it is on is part of that object's body,
  whether that body stands, moves by its joints, or lies loose: a battery, a
  board, and a lamp on a chassis that balances move with it, and the body
  weighs what they weigh together, about its centre of their mass. Such an
  object shares the space of its body freely: two shapes of one body never
  touch. Where `on` names an object that touches nothing or has no solid,
  the object goes where its placement puts it, as before.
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
- **Friction** (D209). A parameter may have `friction`, the force (N) of a
  slide or the torque (N·m) of a hinge, Coulomb's law at the joint: it holds
  the joint still against a smaller force or torque, as much as is needed,
  and slows it by that much against a larger one. 0 unless given. The
  solver holds it with the joint's own rows (Rapier, "BaseHalf's changes"),
  so a stick whose joint's friction is more than its weight's torque stands
  where it is, and one whose weight's torque is more turns on; the joint's
  motor, a servo's, a stepper's, or a person's grip (D210), pulls against it
  as the weight does.
  - **A joint without ends** takes one too, written without `range`:
    `"roller": { "value": 0, "friction": 0.01 }`. A friction of 0 makes it
    a joint as any other does, one that nothing holds (D233): before D233 it
    was dropped as it was read, so the parameter was no joint and its object
    stood where its value put it, welded, and a four-bar on such pins
    stalled its motor. A bearing rubs whether its
    joint has ends or not, and `range` says where the ends are, where there
    are some; such a parameter is a joint without ends of the run.
  - **A driven joint's friction** loads its actuator: a DC motor carries it
    in its current and turns slower by its line, a servo and a stepper pull
    against it. The actuator's own friction, a DC motor's (its no-load
    current's torque) and a servo's gears', is Coulomb's law at the same
    joint, seen through the transmission: the joint holds the two together.
    A stepper's detent is no friction but its magnets' torque, by its
    rotor's angle (D253, "A stepper").
  - On a belt's travel it is a force (N) along the belt; on a joint that
    moves no body, a torque (N·m) at its actuator's shaft.
  - **Before D209** it was a motor of the joint holding it to no speed up to
    the friction, solved before the joint's locked axes, which gave back what
    a weight pushed along the free axis: a stick held by 1 N·m against 9e-5
    N·m of its weight crept to its end at a speed of its own, the same with
    0.01 N·m. A driven joint's friction was not given at all, and the field
    needed a `range`.
- A joint that no drive moves moves as the forces on it move it: a lid falls
  shut, a pendulum swings, a knob stays where its friction holds it.
- **A person's hand** (D210; [running a world, "A person's
  hand"](world-running.md#a-persons-hand)) holds a joint that no actuator
  drives by the solver's motor of the joint: from where its path is as the
  step starts, at its speed over the step, the place moving on at that
  speed through the substeps (D224), its `most` a
  person's 40 N where the hand
  holds (on a hinge, times that point's distance from the axis) unless the
  action gives it, its stiffness its `most` over its give (a tenth
  of a millimetre of a slide, a tenth of a degree of a hinge), its damping
  critical for the joint's inertia (its body's mass along a slide, its
  moment about a hinge), and its force within its `most`. The solver takes
  the motor in each substep with every other force of the step, so a hand at
  any stiffness is stable, and what it holds against (a spring, an end, a
  body, the weight of what it lifts) holds it back as the joint's law says.
  The solver's motor of a hinge measures its angle within half a turn either
  way and turns the shorter way to its place, by one turn at the most, so a
  hinge's place is given it within half a turn, a grip's and a slider's of
  the view alike: a hand turns a knob through ten turns as through one,
  where a place of ten turns had the knob spin away at the hand's most. Near half a turn from where the hinge was made
  the solver reads its angle less finely, to some hundredths of a degree,
  within the grip's give. A hand's push on an object is a force at a point
  of its body in each step, as a spring's end is. A joint that a hand moves and that has
  no range or drive is a joint of the run all the same, without ends.

### Pins

A pin (D197) joins two objects about a line where the joints their placements
name do not join them: the pin that closes a loop of links, as a four-bar
linkage's coupler to its rocker.

```json
"pins": [{ "objects": ["coupler", "rocker"], "at": [117.5, 0, -68.9], "axis": "y" }]
```

- `objects` names two objects of the world's own file, each once; `at` is a
  point of the pin's line and `axis` its direction (a letter, or three
  numbers), in the world where the objects stand at the start: the
  parameters' values must put the two where the pin joins them.
- In the run a pin is a hinge of the solver between the bodies of its two
  objects, as a joint is, made where they stand at the start. It has no
  parameter of its own: how far it turns follows from the joints of its
  loop, which the report gives. Two bodies a pin joins touch each other
  nowhere, as two a joint joins, and two links pinned together share the
  space of their pin without a note.
- A pin of an object that is no body of the run (it touches nothing, or has
  no solid), of two objects of one body, or of two that both stand joins
  nothing, and the report's `notes` say so.
- An error of the file, each at its place: `objects` that are not two of the
  file's, the same object twice, an `axis` of no direction, a field a pin
  does not have.

### Springs

A spring (D197) is a part of the world between two bodies: what exists of
it, its rate, its free length, and its own damping, never a force to apply.

```json
"springs": [{ "objects": ["frame", "carriage"], "from": [-50, 0, 0], "to": [10, 0, 0], "rate": 0.04, "length": 50, "damping": 0 }]
```

- `objects` names its two objects; `from` is its end on the first and `to`
  its end on the second, in the world's millimetres where the objects stand
  at the start. Each end moves with its object's body; an end on an object
  that stands is a point of the world.
- `rate` is its rate in newtons a millimetre, larger than 0; `length` its
  free length in millimetres, 0 or more, which a file gives, as a spring's
  maker does; `damping` its own damping in newton-seconds a millimetre, 0
  unless given.
- **Hooke's law.** It pulls its two ends together with its rate times how
  much longer than its free length it is, and pushes them apart while it is
  shorter, along the line between them, equal and opposite on the two
  bodies, and its damping adds its damping times how fast it grows.
- **How the run gives it.** The run gives a spring's force once a step and
  holds it through the step's substeps, each of which takes half of what a
  force adds to a speed before its move and half after it (D224): over a
  step, a body's place moves by its speed and half of what the force adds to
  it. A force taken where the ends stand at the step's start would put more
  into the spring than it takes back, and its energy would grow by some 16%
  a second at 3 Hz; taken where each end will be half a step on, by its
  length and its speed now, the step keeps the area of the spring's motion,
  and so its energy, as a mass on a spring without a solver keeps it.
  Measured on a mass of 100 g on 40 N/m at a step of a millisecond: its
  period within 0.0042% of 2π √(m / k), which falls by the square of the
  step ([the step's order](#the-steps-order-and-what-holds-in-every-scene)),
  and its energy never more than a ten-thousandth above where it started.
  Rapier's own spring joint, which its solver takes as a soft constraint,
  lost 63% of the energy of the same swing in 10 s.
- **How stiff it may be.** The run's step follows a spring that rings below
  some 150 Hz well: its rate over the mass it moves, √(k / m), below a
  radian a millisecond, the mass the reduced mass of its two bodies where
  both move; up to some 300 Hz roughly, and above, its swing grows. A spring
  that rings above 150 Hz is said in the report's `notes`, with its
  frequency and the mass it moves: a part as stiff as that is a joint.
- A spring of an object that is no body of the run, of two objects of one
  body, or of two that both stand moves nothing, and the report's `notes`
  say so. An error of the file, each at its place: `objects` that are not
  two of the file's, a `rate` that is not above 0, a `length` or a
  `damping` below 0, a field a spring does not have, and a `length`
  left out.

### Chains

A chain of hinges (D197) is the bodies that joints and pins join, where two
or more hinges are among them: an arm, a double pendulum, a gyroscope's
gimbal, a loop of links.

- **Its joints are the solver's impulse joints,** each a hinge or a slide
  that the solver holds by pushing its two bodies back together in each
  substep. Rapier's multibody joints, which hold a chain in reduced
  coordinates, are not used. In rapier.js 0.20 each hinge of one had a
  damping of 0.1 in Rapier's units that nothing in its JavaScript changed
  (with the solver in metres 0.1 N·m·s a radian, by which a pendulum of 0.2 m
  and 0.1 kg crept down to hang without a swing; in millimetres, since D199,
  1e-7), and no motor or limit. BaseHalf's Rapier gives a multibody's hinge
  no damping until it is given one, and its motor and its limits (D201).
  Measured so, in Rapier alone with the bodies placed as the engine places
  them, over 10 s at a step of 1 ms (D201):
  - a double pendulum of rods of 200 mm and 100 g let go level keeps its
    energy within 6.3% of 2 m g L at the world's four substeps as a
    multibody, 1.7% at 8, 0.83% at 16, and 0.43% at 29, its joints together
    within 0.0002 mm; on impulse joints within 12% at four and 0.09% at 29,
    in about the same time as the multibody at 29;
  - a lone hinge, a rod of 200 mm let go 30° below level, keeps its swing as
    a multibody at four substeps, losing 0.14% of its energy, where an
    impulse hinge loses 4.5% at four and gains 0.8% at 29;
  - the motors of a chain of four links held level hold it with no drift
    from 1 s to 60 s, but as springs softer than their stiffness: the
    shoulder sags 1.32° against 1.12° by hand, the next joint 1.28° against
    0.63°; a hinge's limit holds within 0.0003°.
  So a chain keeps its impulse joints: a multibody kept its energy no
  better at the same substeps, and since D224 impulse joints keep it at the
  world's four.
- **It takes the world's four substeps** (D224). A body that swings moves
  along the line of its speed in a substep, off its circle. Until D224 each
  joint was pushed back by itself after the move, which took energy, the
  less the more substeps there were, and a chain took the substeps of its
  fastest swing, up to 128 (D197, D218, D221). Measured then in double
  precision on a double pendulum of rods of 200 mm, of 2 m g L in 10 s:
  6.7% at four substeps, 5.2% at 8, 1.9% at 29, 1.0% at 58, 0.29% at 116,
  0.35% at the 108 the rule gave it. With the substep the same from either
  end and the joints of a group solved together ([the
  step](#units-and-the-step)), the same pendulum keeps its energy within
  0.013% at four substeps, its rods' ends within 0.005 mm of each other,
  2.7e-5 of it at 8 and 2.4e-6 at 29, and the test of its 10 s takes
  0.26 s where it took 4.75.
- **What it holds, it holds** (D218, D224). A hinge whose line the weight
  is along lets nothing swing, and holds what hangs from it. Pushed back by
  itself, a joint gave under what it held, by the square of the substep:
  the next hinge's line then leant, and its link turned downhill with
  nothing to turn it. Two links of 60 mm on upright hinges, bent 90
  degrees, sank 0.092 mm at their end at four substeps and 0.0001 mm at the
  128 the rule then gave them. Solved together from the forces they held,
  the joints give 3.8e-8 mm at four substeps, and the end goes 3.6e-6 mm in
  2 s.
- Nothing in a file sets the substeps. Rapier runs the island of a body
  that asks for more solver iterations as that many substeps, which gears
  use ([gears](#gears)); the rest of the world steps at four, and what a
  contact's force is in the report follows its island's substeps.

### Gears

A gear (worlds.md, "Gears", D198) is a body as any object is: its mass is
its solid's at its material's density, it turns only on a joint or a pin,
and without one it falls. Nothing in its file says how it meshes: two gears
act on each other only through their teeth in contact, as the solver finds
it, with their surfaces' friction.

- **The substeps of teeth that meet.** The teeth of two gears pass each
  other once for each tooth that turns by, as often as a gear's turn against
  the body it hangs from times its teeth over a turn, or a rack's slide over
  its pitch. Where the teeth of two bodies touched in the last step, their
  island takes 20 substeps for each tooth that passes in a step at the
  faster of the two's rate, from the world's four to 64: a pinion of 20
  teeth at 600 rpm passes 200 teeth a second, a fifth of a tooth a step, and
  takes the world's four; at 3,000 rpm, 20. A body whose teeth meet none
  goes back to the world's four. Nothing in a file sets them.
- **20 a tooth, measured.** The pair of 5 modules below, at 600 rpm for
  10 s, at 20, 100, and 300 substeps a tooth (4, up to 19, and up to 64 a
  step): its mean ratio within 5e-5, 7e-7, and 3e-5 of 2 at each; its speed's
  ripple 37, 65, and 74%; its run 4.4, 5.4, and 6.2 s. More substeps did not
  make the mesh steadier, and cost up to 42% more, so a tooth takes 20, the
  least measured.
- **What contact does with teeth**, measured on 2026-11-30 in Node 24: a
  pinion of 20 teeth and a gear of 40, of steel, on hinges 30 mm apart in a
  fixed frame, the pinion driven by a motor of a stall torque of 1 N·m at
  its no-load speed, the gear loaded by its hinge's friction of 0.1 N·m, so
  that 0.05 N·m at the pinion turns it. By its teeth the gear turns at half
  the pinion's speed, the other way. With the solver in millimetres (D199),
  over 60 s:

  | Pair | Speed | Mean ratio, against 2 | Speed's ripple, RMS | Phase held within | Deepest, and mean, depth of the teeth's contact | Motor's mean torque, against 0.05 N·m; with teeth of no friction | Run of 60 s |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | module 1, 10 mm wide | 60 rpm (the pinion at 54.6) | 2.0000077 | 9.6% | 0.10° | 0.031 mm, 0.005 mm | 0.090 N·m; 0.084 | 97 s |
  | module 1 | 600 rpm (560) | 2.0000005 | 2.0% | 0.16° | 0.029 mm, 0.0004 mm | 0.067 N·m; 0.056 | 102 s |
  | module 5, 50 mm wide | 60 rpm (56.5) | 1.9999952 | 0.6% | 0.12° | 0.003 mm, 0.00001 mm | 0.058 N·m; 0.052 | 24 s |
  | module 5 | 600 rpm (450; a stall torque of 10 N·m) | 2.0000013 | 1.2% | 0.10° | 0.021 mm, 0.0002 mm | 2.5 N·m; 1.03 | 33 s |

  A rack of module 1 under the pinion at 60 rpm, loaded with 5 N, moved the
  pinion's pitch line within 7e-5 over 1.5 s and held its phase within
  0.02 mm. With the solver in metres (D198) the same pair of module 1 jammed
  at 60 rpm and ran 7.8% slow at 600 rpm, skipping 629 teeth in 60 s, its
  teeth found up to 5.9 mm in each other; the pair of module 5 held its
  ratio, its speed rippling by 38 to 68% and its motor giving 0.27 and
  5.6 N·m; the rack slipped 3.5 teeth in 1.5 s. Also in metres, a gear of
  module 1 placed in mesh with no axle fell 8.9 mm in its first 0.1 s,
  where it falls 49 mm free, was thrown 32 mm sideways by 0.3 s, and set a
  gear of 20 on a hinge beyond it spinning at 129 rpm, which it kept; a
  gear of module 5 that a hand lifted out of mesh at 2 s was driven no more
  from that step and coasted down at 0.9°/s², where its hinge's friction of
  0.001 N·m over its inertia gives some 1.0°/s². Measured again in
  millimetres (D200): the gear of module 1 placed in mesh with no axle fell
  34 mm in its first 0.1 s, lay on the floor by 0.2 s, and rolled away
  along it, not thrown sideways; as its teeth passed, they turned the gear
  of 20 on the hinge beyond it as a falling rack would, to 392 rpm, which
  its hinge of no friction kept; the pinion ran on at 60 rpm. Of module 5
  it fell 41 mm in 0.1 s and turned the gear beyond to 147 rpm. A gear of
  module 1 lifted out of mesh at 2 s slowed as its teeth left and stood by
  2.25 s; one of module 5 was driven no more from that step and coasted
  down at 0.9°/s², as in metres.
- **Where the power goes at speed** (D200). Over a run the hinges and
  teeth of no friction do no work and the pair stores none, so what the
  motor gives above its load the teeth's contacts take: 0.31 J a tooth at
  module 5 and 600 rpm. Rapier foresees a contact from 0.5 mm apart and
  holds its points and normal through the step's substeps while a pinion of
  module 5 at 600 rpm turns by 3°. The coast flanks, 0.24 mm apart at
  module 5 and 0.047 mm at module 1, are foreseen, and carried force in 58%
  and 24% of the steps. Varied alone at module 5 and 600 rpm: a foresight
  of 0.2, 0.05, 0.02, and 0.01 mm gave the motor 0.18, 0.12, 0.11, and
  0.10 N·m against 1.03; a backlash of 0.1 and 0.2 of a module, 0.69 and
  0.32; steps of 0.25 and 0.1 ms, by which contacts are found four and ten
  times as often, 0.27 and 0.22. The facets of the flanks, the contacts'
  stiffness, restitution, the solver's passes, the substeps, and the depth
  the solver leaves did not lessen it (D200 has the probe's table). A
  narrower foresight finds contacts late: at 0.02 mm the teeth of module 5
  sank up to 0.18 mm in each other where at 0.5 mm 0.03, and a gear of
  module 1 falling through the mesh was thrown off its floor; foreseen from
  0.002 of the length unit, a gear of module 5 that had landed and rolled on
  its teeth was. So the foresight stays 0.5 mm ([unresolved](#unresolved)).
- **What is kept, and what is not** (D200). The ratio, the phase, and no
  tooth skipped are kept at both modules and speeds; tests hold the pair at
  600 rpm and the rack, and the motor's torque at 60 rpm ([the laws it
  keeps](#the-laws-it-keeps)). At 60 rpm the motor gives its load's torque
  over the ratio within 1 to 4% with teeth of no friction: D199's 67% more
  at module 1 was its motor's line, steeper than a substep on a rotor of
  5e-6 kg·m² ([limits](#limits)), and on a rotor of 5e-4 it gives 0.7% more.
  At 600 rpm the motor gives 12% more at module 1 and 21 times the load's at
  module 5, as above. Steel's friction adds what dry teeth take. No mesh law
  was added.
- **A contact worked out again at each substep** (D202, D203). Since D203
  BaseHalf's Rapier works a contact of two convex shapes that turned against
  each other out again at each substep of the step ([Rapier, built from its
  source](#rapier-built-from-its-source)). Over 10 s at 600 rpm, teeth of no
  friction, the motor's stall at 10 N·m: the motor gives 0.193 N·m at
  module 5, where it gave 1.036, and 0.054 at module 1, where it gave 0.056,
  the load asking 0.05 over the ratio; the speed ripples by 0.45% at module 5
  against 0.86%. With steel's friction at module 5, 0.525 N·m against 2.49.
  The pair of module 5 runs 10 s in 5.16 s against 4.65 s, 11% slower. The gear of module 5 placed in mesh with no axle lands as
  before and rolls on within 0.34 mm of its plane, where it strayed 3.8 mm;
  of module 1, within 0.51 mm against 0.75. A pair in touch at the step's
  start keeps the normal the narrow phase found. Asked from the direction
  between the shapes' origins, as D202's trial asked, parry's normal and
  separation of a cylinder lying on a face were wrong once in a hundred
  queries and broke two of the laws' tests; asked from the narrow phase's
  normal, as the narrow phase asks, they hold (D203).
- **Why the teeth's contact was wrong in metres** (D198, D199). The teeth
  touch by the solver's test of two convex pieces, whose tolerances are of
  a fixed size in Rapier's own unit. With lengths in metres, two
  straight-flanked teeth of module 1 and 10 mm wide, 0.1 mm apart, were
  found 1.2 mm in each other, the depth of their overlap the other way, and
  were pushed apart by it; with lengths in millimetres they are found where
  they are ([limits](#limits)). No substeps, no foresight of contact from
  0.005 to 0.5 mm, no lean of a tooth by a micrometre across its width, and
  no hull moved about its own middle had changed what the pair did in
  metres.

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
  armature that sets how a geared motor speeds up. The rotor spins in the
  body the actuator stands on, by its gear, so its armature resists a change
  of the joint's speed and nothing else (D209):
  - **in the body**, where the body's every motion along its joint is the
    joint's own: a slide's body on a frame that stands; a hinge's body whose
    frame stands or only slides, or turns only about lines across the
    hinge's, as they stand at the start. There the armature is the body's
    inertia about the hinge's line, or its mass along the slide (gravity
    pulling the body's own mass alone), and what touches the body meets the
    rotor too;
  - **in the joint** elsewhere: a wheel on a free chassis, a hinge whose
    frame turns about a line of its own direction, a slide on a frame that
    moves. There it is the joint's armature, a flywheel the solver holds to
    the joint's speed with the joint's own rows, as a multibody's armature
    is: the two bodies keep their own inertia, the motor's torque acts
    between them equal and opposite, and their angular momentum is kept. In
    the body, the rotor would turn with the body and the frame would carry
    it: a pulse of 2 V for 10 ms pitched a balancing robot's chassis 0.53
    degrees, where it pitches it 0.10, as the trial's own model that keeps
    angular momentum gives with the engine's figures. **A DC motor's torque
    turns its rotor**, the armature, by its impulse over the armature's
    inertia at each substep, and the armature's row turns the joint with it,
    the two bodies taking the reaction through that row, as a gear and a
    motor's case pass it. Given to the joint's two bodies, the torque sped a
    light wheel up by many times what its armature let it keep within a
    substep, and the armature's row took it back;
  - **the same however the solver orders them**: the joints are taken in one
    order in a step and in the other in the next, every pass of a step in
    the same order, so that two joints that share a body, the motors of a
    robot's two wheels on its chassis, are each solved first as often as the
    other. Two wheels on a chassis that moves free, each driven alike by a
    motor of its own, turn within 0.03% of each other, and the chassis goes
    straight; taken in one order always, the second joint saw the chassis
    the first had moved, and they turned 4.7% apart, the chassis turning 4.7
    degrees in 0.5 s. Turned from one substep to the next instead, the order
    cost a double pendulum's chain 1.9% of its energy in 10 s;
  - **out of every body's gyroscopic forces**: the rotor's own angular
    momentum is a gear ratio less than its armature's, and an armature of a
    thousand times a light body's own inertia in that body's gyroscopic
    forces turned its spin about its joint into the axes across it within a
    substep (Rapier, "BaseHalf's changes"). So a body that holds an armature
    has its gyroscopic forces without it.
- **A body that turns about its own joint's line alone** (D209), on a hinge
  or a slide whose frame stands or only slides, never turns across its
  hinge's line, nor at all on a slide. Where it carries rotors, its joint's
  and those of the joints that hang from it, the solver is given their
  inertia across its line, where it meets no motion: so a frame of a gram
  passes a servo's reaction on to what holds it within a substep, as the
  frame does. What the body does is the same, and its gyroscopic forces,
  which take no part in a turn about one line, are not worked out. Without
  it, a gimbal of 0.07 g that carried a servo's reaction passed it to its
  frame so slowly that the servo turned its stick at 20 degrees a second of
  its 600.
- **One actuator, several joints.** Where an actuator drives several joints,
  the first of its drives in the file whose joint moves a body is its joint,
  and the others follow it by their `per`: each such joint's bodies are moved
  where their placements put them (placed), their inertia and their weight
  are felt at the actuator's joint through their ratio, and what touches them
  is not felt (a non-goal above). An actuator that drives a belt's surface
  takes the belt's top as its joint, and its other drives follow it (D205,
  [a belt](#a-belt)); a second belt it drives follows it, and its load is
  felt a step late (above).

### A screw's thread

A drive that is a lead screw says so with its `thread` (D252; [running a
world, "Drives"](world-running.md#drives)): the screw's size by its
standard, and the objects of the screw and of its nut.

```json
{ "part": "pcb.U2", "joint": "z", "per": 8, "thread": { "size": "Tr8x2", "screw": "frame", "nut": "carriage" } }
```

The nut slides on the screw's flanks as the screw turns, so the drive
between the screw's turn and the nut's travel carries the friction of the
two surfaces. Nothing in the file says whether a screw holds its load: that
follows from its lead, its flank, and the friction of its two surfaces.

- **The thread's figures, by its standard.** `size` is a trapezoidal thread
  of ISO 2904 (DIN 103), `Tr` and its diameter and pitch, `Tr8x2`: flanks 30
  degrees apart, its pitch diameter d2 = d − 0.5 P (ISO 2904, the basic
  profile), 7 mm of a Tr8; or an ISO metric thread of ISO 68-1, `M8x1`, or a
  thread of the table of holes by its coarse pitch, metric or inch ([holes
  by what goes in them](worlds.md#holes-by-what-goes-in-them)): flanks 60
  degrees apart, d2 = d − 0.649519 P (ISO 724, d2 = d − 2 × 3/8 H, H =
  0.866025 P; ASME B1.1 has the same basic profile). The
  lead is the drive's `per`, a whole number of pitches, one for each start:
  a Tr8 of 8 mm a turn is the four-start Tr8x8(P2).
- **Its friction is its two surfaces'**: the pair of `screw` and `nut` where
  the file gives one (`pairs`), at rest and sliding, and else the mean of
  the two objects' own `friction` and `sliding`, as a contact of the two
  takes them; an object that gives none takes the typical 0.5, and the
  report's notes say so (D227). There is no table of a thread's friction.
- **The law.** The lead angle λ has tan λ = l / (π d2), l the lead. The
  flank, at the half angle α to the screw's axis in its axial plane (15
  degrees of a trapezoidal thread, 30 of a metric one), lies at α_n in the
  plane normal to the thread's ridge, tan α_n = tan α cos λ. The flank
  presses the nut with a force N normal to it; its friction is up to μ N
  along the flank, against their slip, and so μ' N along the thread's
  helix in the axial plane, μ' = μ / cos α_n. Shigley's sec α (Mechanical
  Engineering Design, 10th edition, section 8-2) is the same where λ is
  small: for a Tr8x8, α_n is 14.13 degrees against 15.
  Taken along the joint, the screw pushes its nut with G, the torque it
  passes the thread times 2π / l, and the thread's friction is a force u
  of the joint against the slip: as the nut moves dx, the flanks slip by
  dx / sin λ, so u = μ' N / sin λ, and N = −σ u cos λ + G / cos λ, σ the way
  the joint goes, as the two forces of the flank, N and its friction, give
  the nut's push and the screw's torque. So the thread's friction is
  u = μ' ν G / (cos λ (sin λ + σ ν μ' cos λ)), ν the flank the nut presses.
- **What follows from it** (Shigley, eq. 8-1, 8-2, 8-5):
  - the torque that raises a load F at a steady speed, T = F d2/2 (l + π μ'
    d2) / (π d2 − μ' l), and lowers it, T = F d2/2 (π μ' d2 − l) / (π d2 +
    μ' l);
  - the screw **locks itself** where μ' > tan λ: no load turns it back, and
    it holds its nut with as much friction as is needed (the joint's
    friction up to 1e9 N). A Tr8x2 of brass on steel with oil (μ about
    0.15) locks itself, tan λ = 0.091 against μ' = 0.155; a Tr8x8, tan λ =
    0.364, does not;
  - a load turns a screw that does not lock itself back with a torque of
    F d2/2 (l − π μ' d2) / (π d2 + μ' l), its efficiency backward, η' =
    tan(λ − φ) / tan λ, tan φ = μ', of its frictionless F l / 2π: what holds
    the rotor, a stepper's detent (the most its magnets pull, D253) or a
    motor's friction, holds the load where it is at least that.
- **The motion.** The rotor turns as its actuator and G turn it, and the nut
  moves as G, the thread's friction, and the rest of what acts on it move
  it (its weight, what it touches, its joint's own friction and ends). The
  run takes the two together in each step: from what pushed the joint from
  outside in the step before (its inertia times its change of speed, less
  what its actuator, the torque given, and its friction gave it, as the
  solver's rows held them), the actuator's push, and its rotor's friction,
  it works out the step's motion, G, N, and u for each way the joint may go
  and each flank, and takes the one whose motion, friction, and flank
  agree. Where none does from rest, the joint stands, held as much as is
  needed. The solver holds u with the joint's own friction and its
  actuator's in the joint's friction row (D209). So a motor's torque T
  moves the nut as (m + η J k²) a = η k T − F, η the efficiency forward, F
  l / (2π T) of the raising torque, J k² the rotor as the joint sees it;
  and a load that back-drives the screw against its rotor's friction T_r as
  (m + J k² / η') a = k T_r / η' − F: the rotor's inertia, too, is seen
  through the thread.
- **At rest first.** A joint that stands at the step's start stands on
  where its frictions can hold it so: its rotor's within its rotor's
  friction, its nut's within its joint's own, and the thread's within its
  surfaces' coefficient at rest of its flank's force. Only where they
  cannot does the step take a motion. A screw that locks itself, turned
  down by its rotor, needs this: lowered with a, its motion is (J k² − m q)
  a = T − q F, q = (μ' − tan λ) / (tan λ (1 + μ' tan λ)), in the joint's
  units. Where its rotor through the thread is the heavier, J k² > m q,
  that has one solution, and it moves where T is more than the torque to
  lower it. Where its nut and load are the heavier, m q > J k², a rotor of
  54 g·cm² on a Tr8x2 of μ 0.15 (53.3 kg at the joint, q 0.697) beside a
  carriage of more than 76 kg, or any carriage on a rotor light enough, a
  motion of rigid parts that goes down solves it beside rest under a torque
  less than that; a real thread stands there, as its parts give, and so
  does the run.
- **Where it is taken.** A thread is its actuator's own joint's, a slide;
  the thread of a drive whose joint is not the slide its actuator turns is
  not taken, and the report's notes say so.
- **Before D252** a drive's `per` was a screw of no friction, which a load
  turned back whatever its lead: a stepper's detent, a friction, was all
  that held a carriage on a self-locking screw, and a builder wrote the
  thread's law into a joint's `friction` by hand.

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
  run does not hold it back. What the gearbox passes (D195) is its motor's
  torque less what speeds up the motor's own rotor and what its friction
  takes, its mean over 10 ms: at a start with nothing on its shaft that is
  little, though its current gives its stall torque.
- Worked by hand, with the defaults: its winding is 6 Ω, its constant 0.2578
  N·m a ampere, its friction 0.0258 N·m, its rotor 5.54 × 10⁻⁴ kg·m² at its
  shaft. Lifting a load of 0.1 N·m on 6 V from a source without resistance,
  it turns at 200 × (1 − 0.1 / 0.2320) = 113.8 rpm and carries 0.1 + 0.1 /
  0.2578 = 0.488 A, where unloaded it turns at 200 rpm on 0.1 A.

### A stepper

- **Its steps** move where its rotor is told to be: each microstep moves the
  told place by one microstep (world-running.md, "A stepper"). Its rotor is
  pulled toward the told place by its magnets, with a stiffness of its
  coils' torque at its speed (below) times its steps over 4 (its rotor's
  teeth) for each radian, damped critically for its rotor and what its joint
  moves together, as its driver's control of its current damps it, up to
  that torque. The solver's spring is given the place the steps were told
  as the step started and the speed they went at in it, and holds the place
  that moves on at that speed through the substeps (D224): the rotor follows
  the steps with no lag while they go steadily, and passes the last at a
  stop as a critically damped mass does, by the steps' speed over e times
  its frequency on the spring, v / (e √(k / J)): 0.0284 mm at 125 mm/s for
  a rotor of 54 g·cm² on 14.1 N·m a radian (0.283 N·m times 50 teeth) and
  40 mm a turn. Until D224 the spring held one place through the step, the
  steps' at the mean of the substeps' starts, which left the rotor some
  micrometres off them. On a hinge the solver has the joint's angle within a
  half turn either way and takes a motor's place within a turn of it: the
  place is given less the whole turns the hinge has made (D239), so a
  stepper turns a wheel through any number of turns.
- **Its coils off** (its driver not enabled, or without power), its
  magnets alone pull its rotor (D253): the rotor's teeth face the stator's,
  whose poles of its two phases, both ways, stand a quarter of a tooth's
  pitch apart, so the pull of the magnets through the teeth comes back
  after each quarter of a tooth's pitch, which is a full step (a hybrid
  stepper of 200 full steps has 50 teeth, and four full steps to a tooth).
  It is taken as the first term of its series, −detent sin(steps x), x its
  rotor's angle from the nearest of its places of rest, a full step apart:
  a spring of `detent` times `steps` N·m a radian at a place, up to its
  `detent` a quarter of a full step from it. `detent` is its data sheet's
  detent torque, the most torque its shaft takes with no current in its
  coils without turning on: 0.022 N·m of the typical stepper (the
  17HS4401's). A run starts its rotor at one of its places, so its places
  are its full steps from where it started.
  - So a load that turns its shaft back with less than `detent` turns it to
    where the magnets' pull meets it, within a quarter of a full step, and
    stands there; a greater one turns it on, and the magnets give back over
    each full step what they took in it. A heavy carriage on a lead screw
    of a steep lead falls; on a screw with a `thread`, where the detent is
    less than the torque its load turns the screw back with ([a screw's
    thread](#a-screws-thread), D252). A rotor its coils left between two
    places goes to the nearer, as a disabled stepper jumps to its detent.
  - The run holds a rotor among its magnets in the solver's motor row, as
    its coils hold it, which is stable whatever its inertia: a spring toward
    the nearest place, as stiff as the sine is over the way from it as the
    step starts, detent sin(steps x) / x, and at most `detent`. So it stands
    where −detent sin(steps x) meets its load; and since the sine grows
    less than the way from a place, the spring pulls more than the sine
    where the rotor goes from the place and less where it comes back, and a
    rotor that swings between two places gains no energy. A
    rotor whose energy of motion and in its magnets, J ω² / 2 − (detent /
    steps) cos(steps x), is more than at the top between two places,
    detent / steps, passes them: over each full step they give back what
    they take. While it passes them the run keeps that energy, changed only
    by what else does work on it, and gives the rotor the mean speed of a
    rotor of that energy over a full step, π √(2 (E + B) / J) / (2 K(m)),
    B = detent / steps, m = 2 B / (E + B), K the complete elliptic integral
    of the first kind: 81.7 turns a minute for the typical rotor at E = 2 B,
    between its 61 at a top and 105 at a place. They catch it where that
    energy comes to B, wherever between two places it is.
  - **Before D253** its detent held its shaft as a friction does, up to
    `detent` wherever it stood: a rotor stood where its coils left it, and a
    carriage that fell through it lost `detent` times the angle it turned,
    where its magnets take nothing over whole full steps.
- **When its coils hold it again**, they hold it at the place of their
  phase nearest its rotor, four full steps apart, and its steps count on
  from there: none is lost.
- **Its torque is its coils' current** (D238). Its torque for an ampere,
  which is also the voltage its turning makes in a coil for a radian a
  second, is its holding torque `torque` (0.4 N·m unless given) over its
  rated current `rated` (1.7 A) in both coils, whose torques add at right
  angles: 0.4 / (√2 × 1.7) = 0.166 N·m an ampere. Its driver holds `limit`
  in each coil (its `rated` unless given), the peak of the sine each
  carries through a turn of its phase, as a chopper driver does, so its
  torque at rest is 0.166 × 1.7 = 0.283 N·m: the holding torque of a data
  sheet is of both coils at their rated current, which a driver at that
  limit does not give. Its driver pushes that current from the voltage of
  its `VM` over its `GND` as the run has it: through each coil's resistance
  `ohms` (1.5) and, at a speed ω, its inductance `henries` (0.0028) at
  `steps` / 4 turns of its phase a turn, against what its turning makes, in
  phase with the current. The most current the supply pushes is where
  (R I + Kt ω)² + (Np ω L I)² = V², and its torque is Kt times the less of
  that and `limit`: its pull-out torque, which falls with its speed as its
  supply lets it. The default motor keeps its 0.283 N·m to some 300 rpm on
  12 V and gives 0.149 at 500 and none by 700; on 24 V it keeps it to some
  700 rpm. Without the voltage of its supply, its torque is its limit's at
  every speed.
- **Its coils' pull** at a lag λ of its rotor behind where it is told is
  their torque times sin(Np λ), Np = `steps` / 4: the spring above is its
  form within a full step (D238). Beyond a full step its pull is that sine,
  which falls to none at two full steps, and its driver's damping no longer
  holds its rotor to its steps' speed: a rotor that slips falls back from
  its steps as its load holds it.
- **It loses steps** where the told place runs more than two full steps
  ahead of its rotor or behind it: its rotor falls back to the next place its
  magnets hold, four full steps away, as a real stepper does, and the
  firmware's count no longer is where it stands. The steps lost are counted
  in its `lost`, and `lost steps` is found.
- **Its driver draws** from its supply what its coils take (D238; world-
  running.md, "A stepper"): their current loses its square times `ohms` in
  the two coils, each carrying half its peak's square on the mean, and their
  torque on its rotor as each step of the physics begins does work at its
  speed, which comes back where its load drives it and is then not drawn.
- **Its rotor's inertia** is `inertia` in g·cm² (54 unless given).
- A stepper's joint is sensed where its steps tell it (Senses).

### A servo

- **Its motor** is a DC motor behind its gears (D236), whose figures at its
  horn are its data sheet's at `volts` (4.8 unless given). Its winding is
  `volts` over `stall`, what it draws held (0.65 A unless given). With
  nothing on it, it turns 60 degrees in `speed` seconds and draws `noLoad`
  (0.08 A unless given): what its turning makes for a radian a second at
  its horn is `volts` less `noLoad` over its winding, over that speed. Its
  torque for an ampere is its stall torque `torque` (N·m, 0.18 unless
  given: the SG90's class at 4.8 V) over `stall` less `noLoad`, and what it
  draws turning with nothing on it holds its gears' friction, that torque
  for an ampere times `noLoad`. So its torque, its speed, and its current
  follow the voltage of its `VCC` over its `GND`, and its load: on 5 V it
  holds 5/4.8 of what it holds at 4.8 V and turns faster, on 3.3 V it holds
  less and turns slower, and a supply that sags under its current takes
  its torque. The currents of a typical micro servo at 4.8 V are the 9 g
  MB95026's as its seller lists them: 5 mA at rest, 80 mA turning with
  nothing on it, 650 mA held.
- **Its loop** is its own: its own bridge puts a share of its supply across
  its motor in proportion to how far it is beyond its dead band of the
  angle its pulse asks, all of it at 5 degrees beyond and more, and the
  other way beyond the other side. Within its band its bridge holds its
  winding's two ends together, so its motor brakes it by its speed and it
  stops. So unloaded it turns at the speed its supply gives its motor, and
  held it draws its supply over its winding and gives that share of its
  torque. Its electronics draw `idle` (5 mA unless given) while it has
  power.
- **Its dead band is a band of its error** (D214; world-running.md, "A
  servo"): within `deadBand` microseconds of its pulse of where its command
  sends it, the SG90's 10 unless given, it gives no push, and every command
  is taken. So a servo stops within its band of its command, or beyond it
  where its push first passes its gears' friction (5 degrees times its
  friction over the torque it holds at its supply, 0.59 degrees for a
  typical micro servo on 5 V); a load holds it its band and its droop away,
  5 degrees times the load, less or more by its friction, over that
  torque, where it comes to rest with its push and the load less than its
  friction apart; and a slow ramp of commands moves it at each pulse a band
  behind.
  A joint's friction is such a load: a servo that its rotor carries past its
  band, or into its joint's end, stands where its push meets the friction,
  up to its band and the friction's droop from its command.
  Before D214 a command within 4 microseconds of the one before was dropped,
  and one taken was followed to its angle: the first benchmark's pan-tilt
  moved in steps of a degree every 60 ms behind a slow stick.
- **Its rotor's inertia** through its gears is `inertia` in g·cm² at its horn
  (3000 unless given).
- A servo without pulses, or without power, holds nothing: its joint is free.

### What stalls

- A DC motor or a servo is **stalled** where it is driven one way and held
  (D195): its shaft turns less than a tenth of a degree in 0.2 s while it is
  driven that way, against an end of its joint, against a body its joint's
  bodies touch, or by its load alone. The finding `stalled` says which, and
  the current it draws. A shaft that passes through no speed as its drive
  turns it round, as a balancing robot's wheels do at each reversal, is no
  stall.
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
| `"touch": "bin"`, with `"by": ["box"]` and `"force": 0.5` | a `button`, pressed while it holds: its contact closed, or open where it is `"normally": "closed"` (D214) | the force with which the objects of `by` (any object, and a person's hand pushing on it, where it is left out, D210) press on the object of `touch`, in newtons, against `force`, the switch's operating force from its data sheet (0.5 unless given) |
| `"accelerometer": "chassis"`, with `"at"`, `"axis"` | a `sensor` of `acceleration` | the acceleration a sensor at the point `at` of the object (its own coordinates, `[0, 0, 0]` unless given) reads along `axis` (of the object, `[0, 0, 1]` unless given): its acceleration less gravity, in g, 1 g up at rest and 0 falling |
| `"gyroscope": "chassis"`, with `"axis"` | a `sensor` of `rotation` | the object's turn rate about `axis`, in degrees a second |
| `"distance": "head"`, with `"at"`, `"toward"` | a `sensor` of `distance` | the distance from the point `at` of the object along `toward` (its own) to the first body it meets, not its own, in millimetres, as far as its sensor's curve reaches; nothing met reads that far end |
| `"force": "plate"`, with `"axis"` | a `sensor` of `force` | the force that the bodies touching the object press on it with along `axis` (of the object), in newtons: a load cell under a plate |

- **The analog part** (D195). The sense sets what an analog sensor of a
  board reads, a part whose model is `sensor` (board-running.md, "An analog
  sensor"): its curve from its data sheet gives the voltage of its output,
  which a pin of the chip measures (board-running.md, "What the chip
  measures"). The sensor senses the sense's quantity: an `accelerometer` sets
  a sensor of `acceleration`, a `gyroscope` one of `rotation`, a `distance`
  one of `distance`, and a `force` one of `force`. A sensor of several
  outputs, as the ADXL335 of three axes, is set at each by a sense of its own
  that names it with `"output": "XOUT"`. Before D195 a sensor was written as
  a `potentiometer` whose wiper a `range` set, a straight line drawn as a
  potentiometer; that stand-in is gone, and a real potentiometer stays one.
- **A sensor chip on a bus** (D207). The same senses set a sensor chip of a
  board (board-running.md, "A sensor chip"): an `accelerometer` its
  acceleration and a `gyroscope` its rotation, all three axes at once, in
  the chip's directions on the object (`axes`), a `distance` and a `force`
  theirs. The sense gives the quantity at each step; the chip's rate,
  filter, noise, and delay are its part's own (world-running.md, "Senses").
  A chip is sensed once for each quantity it senses (D210): an IMU's
  `accelerometer` and `gyroscope` are two senses of one part.
- **Motion over the step** (D210). An `accelerometer` and a `gyroscope`
  take how their object moved over each step of the physics, at its end,
  whatever their own `every`: the acceleration of the sensor's point from
  its velocity at the step's start and at its end, less gravity, and the turn
  rate from how the object's turn changed through the step, its angle over
  the step's time. The solver's turn rate of a body at the end of a step is
  that of its last substep, which a stiff motor (a hand's grip, a stepper's
  spring) swings within the step about the rate the body turns at: a grip
  that turned a case at 36.8 degrees a second left it at 33.9 at each step's
  end, and a gyroscope read 8% short. The velocity at each end of the step
  swings the same way at both, so the acceleration over the step is the
  body's. Before D210 an analog accelerometer read every 10 ms divided the
  change of 10 ms by one millisecond.
- **What the world does not model** (D210): a sensor of a quantity no sense
  of the bodies works out, a soil's moisture or light, is given by the
  request ([running a world, "What the world does not
  model"](world-running.md#what-the-world-does-not-model)) and set at the
  end of each step as a sense's reading is.
- **The figures of a sensor**, each of the sense, or else of its part:
  `every`, the time between two readings, a millisecond unless given;
  `delay`, how long a reading takes to reach the output, 0 unless given;
  `noise`, the standard deviation of a normal noise added to each reading,
  in its unit, 0 unless given; `bias`, a constant added to each reading, in
  its unit, 0 unless given. A GP2Y0A41SK0F reads every 16.5 ms of its data
  sheet, which the run's steps make 17, and its reading comes 5 ms later.
  The noise is drawn from a sequence seeded by the sense's place in the
  file, so the same request gives the same readings.
- **Before its first reading comes out** (D195), a sensor with a `delay`
  reads what it reads at the start: it read so before the run. It read the
  end of its range before, and a firmware that started at once read a robot
  lying at 82 degrees.
- A sense of an object that is no body of the run, a `by` that names none,
  an `output` of a touch, and a field it does not have are errors of the file
  at their place; a part that is no `sensor`, a sensor of another quantity,
  and an `output` the sensor does not have, or none where it has several,
  are said when the world is run.

## The run

- **Built once.** At the start the run builds its model: each body with its
  shape and its mass, each joint, each actuator's transmission, each belt;
  fixed for the run. What steps is the bodies' places and speeds and the
  actuators' state; what the boards give each step is their actuators'
  currents, steps, and pulses.
- **Each step of a millisecond**: every board runs to the step's end with its
  actuators' speeds as they were at its start; then the physics steps: each
  motor gives the torque of its mean current in that millisecond, against
  its belts' load of the step before, each stepper and servo pulls toward
  where it was told, each belt's top moves at its surface's speed, gravity
  pulls; then the joints' values, the bodies' places, the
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
- `objects` (D195): each body that lies loose, by the name of its first
  object: `mass`, what it weighs in grams; `parts`, the objects fixed to it
  by `on`, where it has some; `start` and `end`, where the centre of its
  mass stood at the start and at the end, in the world's millimetres to a
  thousandth; `turn`, how it stands turned at the end from how it stood at
  the start, as a turn about an axis: a vector along the axis, as long as
  the angle in degrees, from 0 to 180; `travel`, the length of its centre's
  way; `turned`, the angle of `turn`; and `samples`, its centre and its turn
  at 0, `every`, twice `every`, and so on, each six numbers. The samples are
  as far apart as the request's `every` asks, 2001 at most; without
  `every`, 0.1 s apart, or farther for a run of more than 20 s, 201 at most.
  Where a tumbled block lies, and how it lies, is read from them.
- `contacts`: each pair of bodies that touched, in the order they first
  touched (D209): `a` and `b` by their objects, `from` and `to` the spans
  they touched (spans less than 10 ms apart are one), a pair that touched
  from the start from 0; `speed`, the speed at which they met: how fast
  they closed along the line of the contact, each at the contact's point,
  its centre's speed and its turn's, as the step they first touched in
  began, in millimetres a second, 0 for two that touched from the start;
  and `force`, the most force they pressed with, in newtons: the mean over
  10 ms of the solver's force, its impulses along the lines of the pair's
  contacts in each step over the step's millisecond, added as vectors. A
  press that holds reads its force, and a blow its impulse over 10 ms,
  where a millisecond's would be the contact's own stiffness's and no
  figure of the parts. Two objects kept apart because they share space at
  the start are never a pair. 200 pairs at most.
  - So a box that falls 200 mm onto a plate meets it at √(2 g h), 1.98 m/s,
    a box at rest on it presses with its weight, and a block that a spring
    presses on a stop presses with the spring's force less its weight.
  - **Before D209** the speed was that of each object's own origin as the
    step before ended, which for an object written about the world's origin
    turned with it at its distance (boxes that fell less than 0.2 m read 2.4
    to 7.2 m/s); a pair that touched from the start was never said (a keycap
    that rubbed its switch's housing from the start, which the finger that
    pressed it had to push, was not in the report); and pairs kept apart
    were said from the start for a step or two, with what the solver's look
    at the start had left of them.
- `findings` of the world: `stalled` and `lost steps` with what held them
  (an end, a body, the load), `over rating` at a motor's gearbox, and
  `unphysical`, a run that left physics ([a run that leaves
  physics](#a-run-that-leaves-physics), D209).
- `notes`: what the model of the run made of the files that is not a
  finding: an object placed because its joint is no slide and no hinge, an
  object that is no body, and two objects that share space at the start.
  One note names the bodies that weigh as water (D228): one alone with its
  grams, several each with its grams and their sum. One names the moving
  bodies of too many faces to be cut by them that touched something, and
  says the shape near its solid that each touched by, its convex hull or
  pieces found in a grid ([the shape that touches](#the-shape-that-touches),
  D228). One note names the objects that touched
  something in the run with no `friction` given, and says the 0.5 their
  surfaces took; one names the bodies that touch as a ball or a cylinder and
  touched something where one of the two gave no `elastic`, and says that
  nothing held them back as they rolled (D227, [materials](#materials)).
  Each names its objects in the order of the file, eight at most and then
  how many more. Two objects whose solids do not share space, as
  `check` finds them, while the shapes the solver gives them do (a hull holds
  the inside of a hollow chassis) are said so, and are kept apart all the
  same (D195).
- `notModelled`: "Bodies are rigid, and a contact gives a little: some
  micrometres under a body's weight, more under the push of a stalled
  motor. A body catches where it slides from one fixed object onto another
  that is not lower. A body turns no faster than 7,500 rpm. A coupling of two joints is felt at
  its actuator by inertia and weight, and not by what touches its second
  joint. The heat of motors and drivers, a stepper's coils, and wires
  between boards are not modelled." (D197: friction is no longer one
  coefficient.)

## A run that leaves physics

A run leaves physics where what moves gathers energy that nothing gave it,
or a figure of a body is no number (D209). The run checks it at the end of
every step of the physics, and where it is so, it finds `unphysical` and
stops: what would follow is no machine's.

- **What moves holds** its kinetic energy: each moving body's, its centre's
  speed and its turn, and each rotor's, a joint's armature at the joint's
  speed and a rotor's own body at its shaft's. Its potential energy is its
  bodies' heights in gravity's field and its springs', by Hooke.
- **What could have come into it** since the start: the most work each
  actuator could have done (a DC motor its torque through what its shaft
  turned in each step, a servo twice its stall torque at its speed at no
  load, a stepper its holding torque at its pull-out speed), what a placed
  body's push and friction did on what it touched at its speed, a belt of a
  given speed's friction at that speed, a hand's most force through what
  its joint went, and what the bodies' heights and the springs gave up since
  the start.
- **The bound**: the kinetic energy is more than twice what could have come
  into it, and each moving body lifted by a millimetre against the standard
  gravity. Physics keeps it within once; twice is the margin of the engine's
  own errors, which are a share of the energy that moves (a cylinder that
  rolls down a slope of half a degree by Rapier's contact of a cylinder
  gathers 60% more than its fall gave it, the most the tests know, [limits](#limits)),
  and the millimetre is what a contact's tolerance gives a body at rest. A
  run that leaves physics passes it many times over within milliseconds of
  the step it began in. It is no tuned threshold: what it bounds is energy,
  by what the files say went in.
- **The finding** is at the body that holds the most of the energy, and
  says when, the first three moving bodies by their energy with their
  centre's speed and the joints that move them, what could have come in,
  and where to look. A spring of 100 N/mm on a block of 1 g, which rings at
  1592 Hz where the run's millisecond follows some 300: "The run left
  physics at 0.001 s: what moves holds 5 J of motion, where its actuators,
  what moves it from outside, and what its heights and its springs gave up
  could have given it 0 J at the most. What holds it: mass 5 J, its centre
  at 100000 mm/s. The run stops there; what would follow is no machine's.
  Where a body is far lighter than what drives it or what it meets, a part
  of a few grams on the gears of a servo, or where a spring rings faster
  than the run's millisecond follows, is where to look." The run stops at
  that step: its report, its boards', and its joints' end there, `ran`
  saying when, and a finding of the same step that its actuators would have
  made is not made. `ok` is false.
- **Before D209** a run that left physics went on and said `ok`: the
  trial's pan-tilt rig, a stick of 1.25 g on a gimbal of 0.07 g between two
  servos, flipped the gimbal's joint of ±20 degrees between its ends, 46,437
  degrees of travel in 7 s, and its stick met the lid at 254,880 mm/s with
  51.3 MN; and the trial's plotter, a pen of 15 g on a free slide that a
  servo's horn lifts, pressed its pen with 151,000 N and its carriage's x
  went 79,321 mm on an axis of 112, its only findings the `lost steps` of its
  steppers at 16.947 s, which followed from it.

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

- **Rapier** (Dimforge's rigid-body physics, Apache-2.0), with parry for its
  geometry, nalgebra for its algebra, and its JavaScript bindings made by
  wasm-bindgen, is the solver. BaseHalf builds it from its source (D201,
  [Rapier, built from its source](#rapier-built-from-its-source)) into a module
  of WebAssembly and the JavaScript of its bindings, kept in
  `extensions/basehalf/physics-engine-src/rapier/`, which `physicsEngine.ts`
  imports. Its WebAssembly is within the JavaScript of a bundle of its own,
  `extensions/basehalf/physics-engine-out/physicsEngine.js`, with its notices
  beside it, which the command and the window's worker load when a world
  runs, and nothing else.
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

## Rapier, built from its source

Rapier is BaseHalf's own code (D201): it is built from its source, as
published under the Apache License 2.0, and a change the engine's laws need
is made in that source.

**What is pinned.** The build of npm's
`@dimforge/rapier3d-deterministic-compat` 0.20.0, which the engine ran on
from D193 to D199, as its record of provenance on npm names it:

| | |
| --- | --- |
| Rapier and its bindings | https://github.com/dimforge/rapier, tag `js-v0.20.0`, commit `3e12c2679cb1940a876bde93af9cec0cf2f57944`: the crate `rapier3d-f64` 0.35.1 (`src/`, `crates/rapier3d-f64/`), the crate of double precision of the sources that are `rapier3d` 0.35.1 (D221), and rapier.js 0.20.0, its bindings (`typescript/`) |
| parry, by which Rapier finds contacts | the crate `parry3d-f64` 0.30.2 as crates.io publishes it, by the checksum of crates.io's index, which `build.sh` names: the crate of double precision of the sources that are `parry3d` 0.30.2. It is unpacked beside Rapier and compiled from there with BaseHalf's patches (D222) |
| The other crates it builds from | from crates.io, each at the version and checksum of `build/basehalf/rapier/Cargo.lock`, among them nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, simba 0.10.2, libm 0.2.16, and wasm-bindgen 0.2.127 |
| The tools | Rust's compiler for `wasm32-unknown-unknown`, whose version the record names, and wasm-bindgen's command line at the version of the crate, 0.2.127 |

rapier's repository keeps no `Cargo.lock`; its build resolves the crates as
crates.io stands when it runs. The lock was resolved as crates.io stood when
npm's 0.20.0 was built, 2026-08-08 at 22:00 UTC, and every crate whose
version npm's module names in its messages (parry3d, nalgebra, glam, glamx,
indexmap, hashbrown, ena, smallvec, once_cell, js-sys, web-time, and
wasm-bindgen) is at that version.

**What is built.** The deterministic compat build, as rapier.js's own
scripts make it, but in double precision (D221): rapier.js publishes no
such build, and its bindings are written for single precision, so the build
writes `f64` for `f32` and `Float64Array` for `Float32Array` in every file
of the bindings, names the crate of double precision, and applies the
patches of `patches/doubles/`, the three places that need more than that.
A number of JavaScript reaches the solver and comes back as it is.
- the bindings' crate as rapier.js's template writes it for three dimensions
  and determinism, with Rapier's features `serde-serialize`, `debug-render`,
  `profiler`, and `enhanced-determinism` (its arithmetic the same on every
  machine), in the bindings' release profile (one unit of code, stripped),
  compiled by `cargo build --release --locked` for `wasm32-unknown-unknown`;
- wasm-bindgen's JavaScript and declarations for the web;
- rapier.js's TypeScript of three dimensions, with its lines of two
  dimensions taken out, bundled with wasm-bindgen's JavaScript into one
  module, `rapier.js`, and its declarations beside it.

Its `init` takes the module's bytes from the bundle that takes `rapier.js` in,
which holds them within its JavaScript, as the compat package holds them in
base64 (`esbuild.physicsEngine.mts`). Beside its precision and BaseHalf's
patches, it differs from npm's build only where the result is the same:
- **no `wasm-opt`.** rapier.js runs Binaryen's optimizer over the module; it
  is not installed here, and the module is 4% larger;
- the compiler's version may differ: npm's was built by Rust 1.97.1;
- esbuild bundles in place of rollup and terser, and decodes the module in
  place of base64-js;
- the paths of the sources in the module's messages are written as
  `/rapier` and `/cargo`, so that the same sources give the same module
  wherever they are built.

The bindings' version stays theirs, 0.20.0, and a report says the solver as
"Rapier 0.20.0".

**What is kept in the repository.** The build's output, under
`extensions/basehalf/physics-engine-src/rapier/`: `rapier.wasm`, `rapier.js`,
rapier.js's declarations (`rapier.d.ts` and those it names), the record of
what they were built from (`rapier.json`), and the notices of everything the
module holds (`rapierNotices.txt`), which the physics' bundle carries beside
it as `physicsEngineNotices.txt`. A checkout builds BaseHalf without Rust,
as it does with the world kernel's module. The sources are not kept: the
build fetches Rapier at its commit and the crates by the lock's checksums
into `.build/rapier`. They are 2.7 MB of Rapier and its bindings and 62 MB
of the 84 crates the build fetches, against which BaseHalf's changes are a
few files, and every crate is pinned by its checksum (D201).

**BaseHalf's changes.** Each change is a patch under
`build/basehalf/rapier/patches/`, a diff against the pinned commit, or, for
parry, against the crate as published, applied in the order of the names to
a copy of the sources, as the world kernel's are.
A patch adds, at the top of each file it changes, a line that says BaseHalf
changed the file and names the patch (the Apache License 2.0, section 4(b)),
and says in its own comments what it changes and why. The record names each
patch with its hash, and the notices say which files were changed. The first,
`0001-multibody-hinges.diff` (D201), gives a multibody's joint no damping
until it is given one, and its damping, its motor, and its limits from
JavaScript ([chains](#chains)); the engine uses no multibody joint yet. The
second, `0002-contacts-at-each-substep.diff` (D203), works a contact of two
convex colliders whose bodies turned against each other since the step's
start out again at each substep after the first and in each relax pass: its
separation by parry as the two shapes stand there, and, for a pair not in
touch at the step's start, parry's normal, with the lever arms the narrow
phase found. Parry is asked as the narrow phase asks it, starting from the
normal it found ([gears](#gears), [unresolved](#unresolved)). The third,
`0003-contact-surfaces.diff` (D205), gives the bindings a hook that changes
each contact before the solver takes it, Rapier's own place for it
(`PhysicsHooks::modify_solver_contacts`), which rapier.js left without a
body:
- **A table the engine fills**, rapier.js's `ContactSurfaces`: each shape's
  static and dynamic coefficient; each pair of shapes' own two; and each
  shape's surface speed, a vector in the shape's own coordinates, with the
  direction its moving face faces and the cosine of the cone it moves
  within. A shape in the table asks the hook of its contacts
  (`ActiveHooks.MODIFY_SOLVER_CONTACTS`), and `World.step` takes the table.
- **The hook**, in Rust, for each manifold of a contact: the speed of each
  of its two surfaces, turned with its shape, where the contact's outward
  normal from that shape lies within its cone; their difference along the
  contact's surface as each solver contact's tangent velocity, the speed the
  second body's surface is to have against the first's; the two shapes'
  coefficients, the mean of each or their pair's; and the one of the two
  that the contact's slip chooses ([Coulomb's two
  coefficients](#coulombs-two-coefficients)), as the manifold's friction.
  How far each pair of shapes has slipped since it last stood is the
  table's, carried from step to step in Rust, a pair kept only while it
  slips. The hook reads no clock, keeps no order of a map it walks, and
  costs a few products a manifold, for the shapes in the table alone.
- **The friction it gave**: the solver writes the friction impulse of each
  manifold in its step (summed over the substeps as its normal impulses are,
  in the friction model rapier.js uses), and a pair's contact force event
  holds it as a force, `totalFrictionForce`, beside the force along the
  normal, so that the load of a belt that stands on the ground is the
  solver's own friction.

The engine fills the table with every surface of two coefficients, every
pair, and the speeds of the belts' faces; a belt's top that is a body of the
solver is the engine's own use of Rapier's bodies and joints ([a
belt](#a-belt)). A world with no belt, no pair, and no surface of two
coefficients asks nothing of the hook, and its report is the same to the
byte with the third patch as without it.

The fourth, `0004-joint-armature-and-friction.diff` (D209), makes a joint's
rows one group and gives its degrees of freedom an armature and a friction:
- **One group.** Rapier solved an impulse joint's motors first, in a group
  of their own, and then its locked axes and its limits: a locked axis
  solved after a motor took back a part of the motor's impulse, so a motor
  held to no speed against a body's weight let the body creep at a speed of
  its own. Now each joint's locked axes come first, made orthogonal to each
  other in the bodies' masses by Rapier's own Gram-Schmidt pass, and then
  each free degree of freedom's armature, motor, friction, and limit, each
  made orthogonal to the locked axes, so that what it gives acts along its
  degree of freedom alone; the friction after the motor, so that a motor
  weaker than the friction (a hand's grip, a servo held back) moves nothing,
  which with the friction first moved the joint by the motor's impulse in
  each substep; the limit last, so that an end holds against the motor.
- **A friction** for each degree of freedom (`GenericJoint::frictions`), a
  row that holds the degree of freedom's speed at none with as much impulse
  as is needed up to the friction times the substep, Coulomb's law at the
  joint, warm-started by its impulse of the step before.
- **An armature** for each degree of freedom (`GenericJoint::armatures`), the
  inertia of a rotor geared to it as it sees it: a flywheel of that inertia
  whose speed the joint keeps from step to step, held to the degree of
  freedom's speed by a row of no bound. What reaches the degree of freedom
  from outside the joint's own rows, gravity, a force, a contact, or
  another joint, turns the flywheel with it; the degree of freedom's own
  motor, friction, and limit are solved with the flywheel's inertia added to
  the bodies' and move the two together. It is the joint's, as a
  multibody's armature is, and no body's.
- **An armature's torque** for each degree of freedom
  (`GenericJoint::armature_torques`), what a motor gives its rotor: at each
  substep it speeds the flywheel up by its impulse over the flywheel's
  inertia, and the armature's row turns the degree of freedom with it.
- **Forward and backward in turn.** A step takes the joints' colors, and the
  joints of the overflow, forward, and the next step backward, in every
  pass of the step, so that two joints that share a body are each solved
  first as often as the other (`staged_island_solver/solve.rs`, the solver's
  order kept in `mod.rs` and turned at each step in `init.rs`).
- rapier.js's `UnitImpulseJoint` takes them, `setArmature`,
  `setArmatureTorque`, and `setFriction`. A joint with an armature or a
  friction is solved by Rapier's scalar rows; a multibody's joints take
  neither.

The fifth, `0005-gyroscopic-armature.diff` (D209), lets a body say how much of
its inertia about a line of its own is an armature, which its gyroscopic
forces leave out (`RigidBody::set_gyroscopic_armature`, rapier.js's
`setGyroscopicArmature`): the explicit term turns the body's own angular
momentum, its inertia's less its armature's, and keeps it to its length as
Rapier's correction does, and the change is the body's whole inertia's to
take. With no armature it is Rapier's correction. It also gives rapier.js
Rapier's own switch of a body's gyroscopic forces (`enableGyroscopicForces`),
which a body that turns about one line alone has no part in.

The sixth, `0006-ccd-jointed-pairs.diff` (D209), makes the sweep of a fast
body skip the bodies a joint keeps it from touching. Rapier sweeps a body
that moves faster than half its thinnest extent in a step from where it was
to where the solver puts it, and holds it at the first thing its shapes
meet, so that it does not pass through a wall within one step (its
continuous collision detection); a body that moves free is swept against
every body that is not swept itself. Rapier's sweep left out a pair of one
body, a pair its groups keep apart, and a pair a hook refuses, and not a
pair whose joint turns their contacts off, which its narrow phase leaves
out: a chassis whose axle reaches into its wheels was held where it was
while its wheels went on, and the hinges between them tore. The sweep now
skips such a pair by the narrow phase's own rules
(`geometry/narrow_phase/pair_update.rs`): an impulse joint with its contacts
off, or two links of one multibody without self-contacts or joined by a
joint with its contacts off. Which bodies are swept, and against what else,
is as before (D193).

The seventh, `0007-contact-points-of-curved-shapes.diff` (D222), changes
parry's contact of two convex shapes (`contact_manifold_pfm_pfm`), by which
a cylinder, a cone, a hull, and a convex piece touch each other and a box:
- **A contact of a shape with a curved feature is worked out again at every
  step.** parry kept a contact's points as points of the two shapes, each
  riding its shape, until the shapes had turned a degree against each
  other. That is what a point of a flat face does. The side or the rim of
  a cylinder or a cone, and a capsule's side, touch by a line or a point
  that moves over them as they turn: such a shape's contact is not kept.
  Its impulses are still carried from step to step.
- **The normal, where it can be had exactly.** GJK, and EPA after it, give
  the direction in which two shapes are nearest or least in each other
  within a tolerance of a thousandth of their size. Where a shape of flat
  features has a face before which the other shape's deepest part lies
  over the face itself, the contact's normal is that face's normal; and
  otherwise, of the direction found and the normal of the step before, the
  one along which the shapes are farther apart or less in each other.
- **The side's line.** The line of a cylinder's or a cone's side toward a
  direction is the one at the direction's own azimuth, where parry took it
  from the place the contact was found at, up to 0.16 mm beside the lowest
  line of a cylinder lying on a face.
- **The point found** is one of the contact's points only where it lies
  deeper than every point the two shapes' features give, as the lowest
  point of a tilted cylinder's rim does.

The eighth, `0008-inertia-at-each-substep.diff` (D223), works a body's
inverse inertia in the world out again after each substep's move, from its
principal moments and where it stands then, and gives a torque from outside
through it. Rapier worked it out once, as the step started, and kept it for
every substep (its solver's bodies, its joints' own copy of it, and what
each row of a contact had worked out from it). Each row of a joint and of a
contact now takes it as it stands at its substep, by the lever arms and
directions the row has, so that one body answers every row of a substep as
one body. Not for a body with a rotation locked, whose inertia in the world
is not its own turned, nor for a multibody's link.

The ninth, `0009-time-symmetric-step.diff` (D224), makes a substep the same
taken from either end ([the step](#units-and-the-step)): half its increment
before its solve and half after its move; the joints' rows built again after
the move, each row's force kept apart from its push to its place and given
back as each pass starts, and a group's joints solved together; a contact's
kept impulse given in two halves, its friction solved in both passes with no
pull to a place; the gyroscopic term settled at the middle of the turn
rates; a motor's place moving at the motor's speed; a joint's limit foreseen.
Rapier's contact rows without a twist row, and its wide joint rows, are not
adapted: this build uses neither. What was tried and not applied, a contact
pass repeated until it settles, is in `build/basehalf/rapier/README.md`.

The tenth, `0010-rolling-resistance.diff` (D225), gives a contact its
[rolling resistance](#rolling-resistance). A contact's manifold carries a
factor, a line, and the impulses its rolling rows held; the hook of the
third patch may set the first two. The bindings' table of surfaces holds
each shape's (1 − ν²)/E and its loss tangent (`setElastic`), and works the
factor out from the two shapes as they stand: (6/π²) tan δ (3/4 R c)^(1/3)
where a ball touches a flat or a ball, and (8/(3π)) tan δ (4 R c / (π
L))^(1/2) where a cylinder's side lies on a flat or along another, c the
two's give together and L how far the contact's points reach along the line.
The solver's contact with a twist row gains two rows about the contact's two
tangents, or one about the line, solved after its normal rows and before its
friction in each pass, and bounded by the factor times J (J/t)^(1/3), or J
(J/t)^(1/2) for a line, J the normal impulse of the manifold in the pass and
t the pass's time: the moment the law gives for the force J/t. A manifold
whose factor is 0 has no such rows and is solved as before, to the bit.

The eleventh, `0011-normal-of-shapes-that-just-touch.diff` (D226), is of
parry. Two convex shapes that touch exactly have one nearest point, and the
search for the direction between them (GJK) ends with none: the normal of
the seventh patch's contact was then what the search's last step left. A
cylinder laid along a larger one, the two touching, was pressed along
(0.457, 0.762, 0.457) in its first step. Where the two touch within the
rounding of their sizes and the contact is on no face, the normal is found
with the second shape drawn a thousandth of its size away, along the best
direction at hand, and again along what that gives, four times; it is taken
only where it parts the shapes better than the one at hand, so that every
other contact is the same to the bit.

The twelfth, `0012-faces-of-more-than-four-corners.diff` (D229), is of
parry. A convex shape's face is given to a contact as a feature, which held
four corners at most, and a hull gave a face of more as its first four: a
sliver at one side of it. A solid whose end is drawn with 64 flats stood on
a floor by that sliver. On a level floor it wandered 28 mm in 5 s; on a
slope of 20 degrees, which its friction of 0.5 holds, it slid 42 mm in 5 s;
with its middle 1 mm within a table's edge it fell. A feature now carries
the corners after its fourth, a hull gives all of a face's, and the points
of a contact with such a face are found by all of them, as they were by
four: each corner of one feature that lies within the other, and each place
where their edges cross. Where a face's normal is looked for, the face is
taken by all its corners too. A contact of features of four corners or fewer
is found as before.

The thirteenth, `0013-normal-of-a-first-contact.diff` (D229), is of parry.
Two shapes that touch exactly are in each other by nothing, and the search
for how deep two shapes are (EPA) then starts from a simplex of no volume.
For a prism of six sides put in the middle of a box's top it gave a
direction along the top, in which the two are in each other by 111.5 mm, the
box's half width and the prism's: the run took the two to share space, kept
them apart, and the prism fell through the box. The shapes are least in each
other along the contact's normal. So where two shapes meet with no normal of
a step before, and the direction found leaves them in each other, the three
axes of each shape are looked at, both ways: one along which they are less
in each other by more than a thousandth of their size, the search's own
tolerance, is one more direction to look for a face's normal toward, and is
the normal where no face is found. A contact that has the normal of a step
before is found as before.

The fourteenth, `0014-a-point-where-both-shapes-are.diff` (D230), is of
parry, and mends the seventh. The seventh gives a contact one more point
where a shape's deepest point lies deeper than every point its features
give, as the lowest point of a tilted cylinder's rim does. Of a normal that
is a face's, that point was the second shape's farthest point against the
normal, with the spot of the first shape's plane straight before it, whether
or not the first shape is there. A corner that hangs past the edge of the
face it lies on is the deepest of its shape as soon as the shape tilts over
that edge: a tube whose middle was 1 mm past a table's edge was held up by a
point 1.66 mm past it, where there is no table. The point is one of the
contact only where the spot before it lies on the first shape's feature, in
its face, on its line, or at its point, to a millionth of the shapes' size.
Where it does not, the first shape's own farthest point is asked the same
way against the second's feature, and where neither holds there is no such
point. A contact of no point at all keeps the one it had.

The fifteenth, `0015-friction-against-the-slip.diff` (D230), is of Rapier's
solver. A contact's friction is solved for the impulse that stops its slip,
by the two tangents together, and where that is more than the normal force
allows the contact slides. Rapier then cut that impulse to the size allowed
and kept its direction, which is against the slip only where an impulse
changes the slip alike along both tangents: under a body longer one way than
the other it does not, and a box of 12 by 31 mm went 2 degrees to the side
of the way down a slope of 39 degrees, toward its short side, 4 mm in 115,
and one of 20 mm high 4 degrees. Coulomb's law gives a contact that slides
an impulse of the size allowed against the slip that is left: `-s v`, with
`v` the slip after it. With `K` the change of the slip for an impulse and
`w` the slip with no impulse, `v = w - s K v`, so the impulse is `-s (1 + s
K)^-1 w`, which grows with `s` from nothing to the impulse that stops the
slip; `s` is found by halving, forty times. A contact that sticks is solved
as it was.

The sixteenth, `0016-no-contact-by-what-another-gives.diff` (D231), is of
Rapier's narrow phase and of its sweeps. A contact holds two bodies a little
in each other: a body that lies on a table lies in it by what the contact
gives, 2.4 micrometres for a body alone ([Limits](#limits)). The body is not
there, and the solver's geometry took it to be. By those micrometres the
body's side met the side of a second table that stands flush beside the
first, a face that a body on the tables' top cannot reach. The contact was
foreseen from 0.5 mm away with its normal against the slide, and the body
stopped at the line where the two tables meet; with a gap between them it
stopped as well, and a solid of several pieces lost way over the inner edges
of a table that is one mesh (D195, D230).

A contact that is there only by what another contact of the same body gives
is given no solver contacts. Each contact that the last step found on a body
that moves freely gives a normal `m` into the body and a depth `s`, taken as
the two shapes stand now, so that a body that came down within the last step
has its depth. The body is `s m` from where it would be if that contact gave
nothing, and along the plane of another of its contacts, with normal `n`,
that is `s (m - (m.n) n)`. That other contact is real where one of its
points is still on both shapes when the body is moved so: the point on the
other shape moved with the body, or the point on the body left where the
other shape is. The body is moved by one and a half times the depth, and a
point is on a shape within a quarter of the depth. A contact that presses
the body within 6 degrees of the way the first does is its like, and is
kept. So a side that meets a face only between a table's top and the depth
the body lies in the table is not held by that face, and what stands above
the table by more than a quarter of that depth, a step, a curb, or a wall,
holds the body as it did.

The sweep that keeps a fast body from passing through what it meets had the
same fault: it swept the body from where it lies in the table, and stopped
it for a step at the second table's side, once for each piece of a solid of
pieces. Each fast body is swept from where it would be if its contacts gave
nothing: moved, by each contact, along its normal by one and a half times
its depth and twice the distance at which a sweep takes two shapes to have
met.

The seventeenth, `0017-the-force-of-a-joints-end.diff` (D237), is of
Rapier's joint rows and of its bindings. Rapier gave the motor of a slide its
joint's limits, and slowed the motor's target to the speed that would bring
the joint to its end in the substep, so the motor's push faded to nothing as
the joint came there; a hinge's motor was given none. A joint that moves no
body is its actuator's rotor on a slide, and a servo told past such a
joint's end, its gears' friction solved with the joint (D236), stood 2.6
micro-radians short of the end, pushed by nothing and held by its friction,
and the run did not say it came to its end. No motor is given limits: each
pushes into its joint's end with what it gives, and the end's row, solved
last, holds it, as a stall at a joint's end is the force of the end. The
bindings give the impulse a joint's end gave it in the last substep, by
which a joint stands at its end where its end holds it, as well as within a
millionth of its range of it.

`patches/doubles/0001-bindings-in-doubles.diff` (D221) is applied after the
bindings were written for double precision: the colours of Rapier's debug
drawing, which stay single precision, given to JavaScript as doubles, and a
voxel's place in its grid, an `i64` in double precision where the bindings
take and give `i32`. The engine uses neither.

**Building again.**

```sh
sh build/basehalf/rapier/build.sh
```

It needs `cargo` and `rustc` with the target `wasm32-unknown-unknown`, and
`wasm-bindgen` 0.2.127 (`cargo install wasm-bindgen-cli --version 0.2.127
--locked`), on `PATH`, the repository's `node_modules` (esbuild and
TypeScript), and `curl` where Cargo holds no crate of parry yet. It stops when a tool is missing or at another version, when the
checkout is not at the pinned commit, when a patch does not apply, or when a
crate's license is outside the [dependency policy](../dependency-policy.md)
and not named there. A build from nothing, which fetches the sources and the
crates, took 59 s on the developer's machine, and a build after a change of
Rapier's sources 30 to 45 s (D201).

**The proof that a build is Rapier as published.** With no patch, the build
gives what npm's gave: every test of worlds and boards passes, and every
world request gives the same report to the byte (D201). A patch that changes
nothing the engine uses, as the first, leaves every report the same to the
byte; one that does is measured as any change of the engine is.

## Speed

Measured on 2026-11-30 in Node 24 on the developer's machine, through the command:

- 36 free boxes falling into a box and coming to rest: 0.31 s to build the
  world and its bodies, then 5 s of the world in 1.45 s and 20 s in 5.47 s,
  some 0.27 ms of the machine's for each step of a millisecond.
- The sorter of criterion 10, its firmware at 16 MHz and six bodies: 6 s of
  the world in 2.75 s. The trial's conveyor (D187), 7 s in 4.5 s; its
  printer (D190), its job of 17 lines with homing, 20 s in 12.5 s.
- The solver's bundle is 2.90 MB (2,903,387 bytes with D197's laws), its
  WebAssembly inlined, loaded once by a process and once by the window's
  worker for the first world that runs.
- (D197) What the laws of D197 cost, measured on 2026-11-30 under a load
  average of some 20, so slower than the figures above, before and after
  them in turn: the 36 boxes, 5 s of the world in 3.22 s before and 3.24 s
  after, 20 s in 12.70 and 12.71; the sorter of criterion 10, 6 s in 2.21 s
  before and after. Neither has a chain, a spring, or a surface of two
  coefficients, and they cost nothing. A chain pays for its substeps: the
  double pendulum of 200 mm, 10 s in 0.15 s at four substeps and 0.36 s at
  its 29; in Rapier alone, 68 ms at four and 258 ms at 29, where a multibody
  chain took 59 ms at four.
- (D198) A pair of gears, by its teeth ([gears](#gears)): of module 1, 60 s
  of the world in 92 s at 60 rpm and in 107 s at 600 rpm, some 1.5 to
  1.8 ms of the machine for each step, six times the 36 boxes'; of module 5,
  in 24 and 26 s. The substeps of teeth cost nothing below 200 teeth passing
  a second, the world's four; at 100 and 300 substeps a tooth in place of
  20, the pair of module 5 at 600 rpm took 23% and 42% longer.
- (D201) With Rapier built by BaseHalf, the solver's bundle is 3.02 MB
  (3,020,698 bytes) against 2.90 MB (2,903,723) with npm's build: its module,
  not passed through Binaryen's optimizer, is 2.14 MB against 2.05. The speed
  is the same: measured in turn on 2026-12-01, the 36 boxes, 5 s of the world
  in 3.54 s with BaseHalf's build and 3.54 and 3.57 s with npm's; the sorter of
  criterion 10, 6 s in 2.50 s and 2.53 s; D199's gears, 1 s of the pair at
  600 rpm in 3.61 s and 3.62 s.
- (D205) With the hook of contact surfaces, the module is 2,180,879 bytes
  against 2,163,651, and the physics' bundle 3,082,999 against 3,060,017.
  Measured on 2026-12-01 in Node 24, before and after in turn three times,
  while the system indexed files (a load average of 17 to 30), the median:
  the 36 boxes, 5 s of the world in 3.78 s before and 3.82 s after (their
  report the same to the byte; in a second round of three, 3.78 and 3.75);
  the sorter of criterion 10, 6 s in 2.58 s and 2.57 s; D199's gears of
  steel, 1 s of the pair at 600 rpm in 3.76 s and 3.43 s, and 1.5 s of the
  rack at 60 rpm in 4.74 s and 3.99 s, faster by the hook in Rust that took
  the place of the run's correction of friction, which walked every pair of
  a surface of two coefficients after each step.
- (D209) With the fourth, fifth, and sixth patches, the module is 2,188,983
  bytes against 2,180,879, and the physics' bundle 3,095,302 against
  3,082,999.
  Measured on 2026-12-01 in Node 24, before and after in turn three times,
  under a load average of 5 to 6, the median: the 36 boxes, 5 s of the
  world in 3.79 s before and 3.85 s after; the sorter of criterion 10, 6 s
  in 2.64 s and 2.69 s; D199's gears of steel, 1 s of the pair at 600 rpm
  in 3.38 s and 3.40 s, and 1.5 s of the rack at 60 rpm in 3.95 s and
  3.97 s; the double pendulum, 10 s in 0.37 s and 0.37 s. The check of each
  step's energy and the contacts' points cost some 1 to 2%.
- (D221, D222, D223) In double precision with the seventh and eighth
  patches, the module is 2,317,094 bytes against 2,188,983, and the physics'
  bundle 3,269,294 against 3,095,302. Measured on 2026-12-07 in Node 24, a
  bundle of each solver in turn, three times each, under a load average of
  7 to 8, the median: 36 boxes falling into a bin, 5 s of the world in
  4.95 s in single precision, 5.47 s in double before the eighth patch, and
  5.47 s with it, a tenth longer. A chain pays for the substeps double
  precision showed it needs ([chains](#chains)): a double pendulum's 10 s
  take 0.42 s at D197's 29 substeps and 1.26 s at 116, the physics alone.
- (D224) With the ninth patch the module is 2,317,565 bytes against
  2,317,094. Measured on 2026-12-07 in Node 24: the 36 boxes that fall into
  a bin, 5 s of the world in 5.6 s, 2% more than before it, the pile at rest
  at 9e-12 mm/s. A chain no longer pays for substeps of its own: the tests
  of a disc on a pivot, a double pendulum, and two links on upright hinges
  take 0.21, 0.26, and 0.15 s where they took 4.96, 4.75, and 1.80 s. A
  solid's inertia from its triangles and what lies between them and its
  faces costs 0.1 ms for some hundred triangles and 13 ms for 14,000.
- (D225, D226) With the tenth and eleventh patches the module is 2,342,797
  bytes against 2,317,565. Measured on 2026-12-07 in Node 24, in turn, on a
  machine under a load that slowed both: the 36 boxes that fall into a bin,
  which have no rolling rows, 5 s of the world in 9.3 to 9.5 s, against 9.0
  to 9.2 s with the ninth patch alone, 3% more, the pile at rest at 9e-12
  mm/s as before.
- (D229) With the twelfth and thirteenth patches the module is 2,367,418
  bytes against 2,342,797. A run of nine keys on slides, whose shapes have
  faces of four corners, is the same in every figure of its report.
- (D230) With the fourteenth and fifteenth patches the module is 2,372,770
  bytes against 2,367,418. The scenes of six hundred numbers, each said in
  up to twelve ways ([one scene said in several
  ways](#one-scene-said-in-several-ways)), ran in 2 minutes on four cores
  where they took 6 before the pieces of a solid were one shape.
- (D231) With the sixteenth patch the module is 2,384,092 bytes against
  2,372,770. The six hundred scenes, now each in up to thirteen ways, run in
  the same 2 minutes.
- (D237) With the seventeenth patch the module is 2,384,380 bytes.

## The laws it keeps

The physics keeps these laws, each at the engine's level of description, and
a law is kept only where a test of its own shows it against its closed form
(D196; [architecture invariants, "The engine of worlds and
boards"](../harness/architecture-invariants.md#the-engine-of-worlds-and-boards)).
A mechanism follows from the laws: a row not yet kept comes before any new
mechanism ([unresolved](#unresolved)).

| Law | Scope | Closed-form scene and tolerance | Test that holds it | Kept |
| --- | --- | --- | --- | --- |
| Newton and Euler for a rigid body | free bodies with no force from outside, and a body on a pivot | two balls that meet with no gravity keep their momentum within 1e-6 N·s and part at their bounce's share of the speed they met at, to 0.1 mm/s (1, 0.5, 0); a free box keeps its angular momentum within 0.5% over 10 s turning about each principal axis, and turns over about its middle one alone; a disc on a pivot of two hinges precesses at m g r / (I ω) within 0.4% over 4 s at the world's four substeps, nods by 2 m g r I⊥ / (I ω)² within 2% for as long as it turns, and keeps its spin within 1e-7 | `basehalfWorldLaws.test.ts` (two free balls; a free box; a disc on a pivot; a slow body): measured 1e-17 N·s; 0.0002%, 0.12% about its middle axis, where its turn is not stable, and 0.0001%; the disc 0.18% fast, its nod 2.130° against 2.118° by hand in its last second as in its first, its spin about its axle within 1.2e-9 of what it was (D224). At the 121 substeps a chain took before, 0.05% fast and its spin within 0.0023% (D221, D223), its nod dying. In single precision, 2e-8 N·s; 0.42, 0.30, 0.35%; 0.14% slow | kept: Rapier's gyroscopic forces are its own and on (D197); in double precision (D221), with a body's inertia in the world worked out at each substep (D223), and the gyroscopic term taken at the middle of the turn rates and settled with the joints (D224). A body left 10 µm/s goes 20 µm in 2 s, and one left 0.0001 rad/s turns 0.0002 rad, each to a millionth of it; in single precision neither moved |
| Gravity | every body | a box falls as g t² / 2, within 1 mm and 1 mm/s (criterion 2) | `basehalfWorldPhysics.test.ts` (a box dropped from 100 mm) | kept |
| Joints that do not drift | hinges and slides, and chains of them | a chain of four links held level by its motors moves no joint by 0.001° from 1 s to 60 s, its links' ends together within 0.02 mm; a double pendulum's joints together within 0.02 mm over 10 s; a free chassis on two wheels hinged to it, tumbling as it falls to 17 m/s, its hinges together within 0.02 mm | `basehalfWorldLaws.test.ts` (a chain of four links; a double pendulum): measured no move to 2e-10°, 0.000016 mm; the pendulum's 0.0047 mm at the world's four substeps (D224), 0.000024 mm at the 108 it took before (D221; in single precision 0.00014 and 0.00044 mm); `basehalfWorldPhysicsStable.test.ts` (a chassis that tumbles as it falls): measured 0.0029 mm at 17.8 m/s | kept: a fast body's sweep skips the bodies its joints keep it from touching (D209); before, it took the wheels its axle reaches into for an impact, and the hinges came 28.7 mm apart at 16.5 m/s |
| Contact that does not sink beyond its tolerance | bodies at rest on each other | a box rests within 0.1 mm of where it rests by hand; a stack of four blocks of 33 g sinks less than 0.05 mm; cubes of 3 to 16 mm that touch by their hulls, one on a block and one on it, rest within 0.01 and 0.02 mm (D199) | `basehalfWorldPhysics.test.ts` (a box, and the cubes as hulls); `basehalfWorldBodies.test.ts` (a stack of four blocks) | yes (D199): with the solver in millimetres, cubes of 3 to 16 mm as hulls rest 0.007 mm deep on a block and 0.013 mm on two contacts, unthrown and unturned, as a box does; in metres those of 3, 5, and 12 mm fell through the block or off it, and those of 8 and 16 mm were thrown 2 to 6 mm sideways (D198, [limits](#limits)) |
| Coulomb friction with two coefficients | a contact that sticks or slides | at rest below atan(μs), sliding above it with g (sin θ − μd cos θ), the friction it slides with within 1% of μd; a pull that rises slowly holds until it passes μs N, within 2%, and the block then slides against μd N, within 0.5% | `basehalfWorldLaws.test.ts` (a block on a slope, of a material and of a pair; a rising pull): measured 0.4200 and 0.4000 sliding, set off at 1.014 μs N, sliding against 0.39999 m g; `basehalfWorldOwnFigures.test.ts` (a block and a plate of 0.65 and 0.42 held at 32°, sliding at 36° and 40°); (D205) in the solver, steel sliding with 0.42000 at 36° and 40°, the pair with 0.40000 and 0.39999, set off at 1.014 μs N, sliding against 0.40000 m g; `basehalfWorldPhysicsRun.test.ts` (a box held by a stop beneath a belt of 0.6 and 0.4: its motor carries 0.4 m g on the roller's radius, 0.1830 A against 0.1826 by hand) | kept: the solver holds both coefficients, the one a contact's slip chooses as each step starts (D205); before, the solver held the static one and the run gave back the difference a step late (D197) |
| Restitution | an impact | a ball of bounce 0.5 rises to a quarter of its height, within 0.02 of it (criterion 5) | `basehalfWorldPhysics.test.ts` (a ball dropped) | kept |
| Rolling without slipping | a ball or a cylinder on a slope | a ball rolls down with 5/7 g sin θ, a cylinder with 2/3, within 1%, where μ is at least (2/7) tan θ or (1/3) tan θ, and each slides with g (sin θ − μ cos θ) where it is not | `basehalfWorldLaws.test.ts` (a ball and a cylinder): measured (D221, D222) a ball at 10° and 30° within 0.006%, a cylinder at 0.5° within 0.034%, at 2° within 0.013%, and at 5°, 10°, 20°, and 30° within 0.006%, sliding within 0.00003%; the wheel of `basehalfWorldBodies.test.ts` on 0.5° rolls 114.15 mm in 2 s against 114.14 by hand, and turns by its way over its radius | kept (D222): a cylinder's contact is its lowest line as it stands. Before, its contact's points were kept from steps before, behind its axis, and turned it on: within 1% at 20° and steeper, 1.2% fast at 10°, 5.9% at 5°, 21% at 2° (D199), and the wheel on 0.5° rolled 198 mm in those 2 s |
| Rolling resistance (D225) | a ball, or a cylinder on its side, on a flat, a ball on a ball, and a cylinder along a cylinder, where both bodies have their elastic figures | at rest below μ = M / (N r), with M = (6/π²) tan δ a N at a point and (8/(3π)) tan δ a N along a line, a by Hertz; rolling down a steeper slope with 5/7 or 2/3 of g (sin θ − μ cos θ), within 1% at 1.05 μ, 0.1% at twice μ, and 0.05% at ten times; on the level, at rest after v² / (2 · 5/7 μ g), within 0.2% | `basehalfWorldRollingResistance.test.ts`: measured a ball 0.097% fast at 1.05 μ, 0.005% at twice, and 0.002% at ten times; a cylinder within 0.004%; at 0.95 μ a ball settles by 0.00003 mm and then turns at less than 1e-70 rad/s; to rest after 606.88 mm against 607.17 by hand; the figures read for hard steel on both, and those read for glass on that steel, by the same shares | kept (D225), for the shapes the engine knows the round and the flat of; a body that touches by a hull, a ball on a cylinder's side, and a contact where either body has no figures have none ([rolling resistance](#rolling-resistance)) |
| Energy kept, and lost only to friction and damping | a conservative system | a pendulum keeps its energy within 0.5% over three and a half periods (criterion 4); a double pendulum within 0.02% of 2 m g L over 10 s at the world's four substeps; in scenes that nothing drives, what moves never holds more energy than at its start | `basehalfWorldPhysics.test.ts` (a pendulum); `basehalfWorldLaws.test.ts` (a double pendulum of rods of 200 mm): measured 0.013% at four substeps (D224), where four lost 6.7% and its chain's 108 0.35% (D221); `basehalfWorldInvariants.test.ts` (nine scenes, [below](#the-steps-order-and-what-holds-in-every-scene)) | kept, at the world's four substeps ([chains](#chains), D224) |
| An Atwood machine | two masses on a rope over a pulley | they move with (m1 − m2) g / (m1 + m2 + I/r²), within 1% | none yet: no rope | not yet |
| A four-bar linkage | a closed loop of four hinges | its rocker's angle by the Freudenstein equation, within 0.1°, over three turns of its crank | `basehalfWorldLaws.test.ts` (a four-bar linkage closed by a pin): measured within 0.0085° | kept: a loop closes by a pin ([pins](#pins), D197) |
| A stack at rest | bodies on each other | a stack stands, and sinks within its tolerance | `basehalfWorldBodies.test.ts` (a stack of four blocks) | kept |
| A body at rest stays | a body put on a level floor, with nothing to move it | a ball or a cylinder lying on a level floor is within a millionth of a millimetre of where it was put after 5 s; a box, or a cylinder on its end, settles less than 0.001 mm as it is put down and then stays within a millionth | `basehalfWorldAtRest.test.ts`: measured a ball 0 mm, cylinders of 3 and 12 mm radius, in the middle, aside, and turned, 0 to 4e-16 mm; a box 0.00033 mm and a cylinder on its end 0.00011 mm in the first second, and not a billionth more in the next four | kept (D219 to D222). Before: a ball of 10 mm rolled 13 mm in 5 s, its centre of mass taken from its triangles (D219, D220); a cylinder rolled 425 mm in 5 s, its contact behind its lowest line (D222); and in single precision a box, or a cylinder at rest, crept at 0.0003 to 0.0004 mm/s (D221). Left: a cylinder on a floor that touches by its triangles goes 0.00002 mm in 5 s, and a round body on a plate that itself lies free creeps at 0.0005 mm/s, its two causes found by D224 ([limits](#limits)) |
| A gear pair through its teeth in contact | two gears of their standard on hinges, their teeth touching | the driven gear turns by the ratio of the teeth, steadily, at the speeds machines use, within 0.1% over 60 s, skipping no tooth, and its load's torque reaches the driver over the ratio | `basehalfWorldGears.test.ts` (D199): a pair of module 1 at 600 rpm for 1 s and a rack under its pinion at 60 rpm for 1.5 s, each within 0.1% of its ratio and slipping less than half a tooth; (D200) the pair with teeth of no friction at 60 rpm, its motor's line of 1 N·m of stall turning a rotor of 5e-4 kg·m², its motor's mean torque within 2% of the load's 0.05 N·m over the ratio (0.7% measured). Measured over 60 s by the round's scripts, 20 and 40 teeth of steel ([gears](#gears)): at module 1 and 5, at 60 and 600 rpm, the mean ratio within 8e-6 of 2, the phase within 0.16°, no tooth skipped, the teeth at most 0.031 mm in each other; the speed's ripple 9.6% at module 1 and 60 rpm, 0.6 to 2.0% else; the motor's mean torque, against the 0.05 N·m its load asks over the ratio, 0.090 and 0.067 N·m at module 1, 0.058 N·m and 2.5 N·m at module 5, and with teeth of no friction 0.084, 0.056, 0.052, and 1.03 N·m; (D203) with a contact worked out again at each substep, at 600 rpm with teeth of no friction 0.054 N·m at module 1 and 0.193 at module 5 (10 s, the motor's stall at 10 N·m), and with steel 0.525 at module 5 | partly (D199, D200): the ratio, the phase, and no tooth skipped are kept, and at 60 rpm the load's torque reaches the driver over the ratio within 1 to 4% with teeth of no friction (D199's 67% at module 1 was its motor's line, steeper than a substep, [limits](#limits)); at 600 rpm the teeth's contacts take power, the motor giving 12% more at module 1 and 21 times the load's at module 5, through the contacts the solver foresees across the pair's play, and since D203, which works a contact out again at each substep, 8% more and 3.9 times ([gears](#gears), [unresolved](#unresolved)); no mesh law was added |
| Suction | a cup that seals on a body | it holds with its vacuum times its area, and slips sideways above its friction times that | none yet: Rapier has no such force | not yet |
| A magnet's pull | a magnet near a body of steel | its pull against its distance, as its data sheet's curve | none yet: Rapier has no such force | not yet |
| A spring, by Hooke | a spring between two bodies | a mass on it swings with T = 2π √(m/k) within 0.1%; without damping its swing kept within 0.25% over 10 s, and with it falling as e^(−c t / 2m), its rate within 2% | `basehalfWorldLaws.test.ts` (a mass on a spring): measured its period within 0.002%, its swing 9.999 of 10 mm after 10 s, and its fall at 2.007 a second against 2 | kept ([springs](#springs), D197) |
| Coulomb friction at a joint | a hinge or a slide, with ends or without, driven or not | a stick of 10 g, its centre 50 mm from its hinge, held by 0.0025 N·m: it stands within 0.001° from 10° and 29.5° off upright, below asin(0.0025 / 0.004905) = 30.64°, and from 35° falls to its end; a belt that its joint drags with 2 N, on a roller of 24 mm: its motor at 179.3 rpm on 0.1931 A, by its line, within 1%; a carriage of 100 g that 0.3 N holds, gripped by a hand of 0.5 N, goes as (0.5 − 0.3) / 0.1 m/s² moves it, 40 mm in 0.2 s within 1%, and under a hand of 0.25 N stands | `basehalfWorldPhysicsStable.test.ts` (a stick that its joint's friction holds; a belt against a drag; a hand that turns a joint against its friction): measured 40.009 mm, and the carriage under 0.25 N where it was | kept (D209): before, the friction was a motor of the joint solved before its locked axes, and the stick crept whatever the friction; a driven joint's was not given. With the friction solved before the joint's motor, a motor weaker than it moved the joint by the motor's impulse in each substep: the carriage crept 0.31 mm in 0.5 s, and a knob of aluminium that 0.5 N·m held turned a full turn in 0.2 s under a hand's 0.4 N·m; the friction now comes after the motor |
| Angular momentum through an actuator between two bodies | a geared motor between two bodies that move | with no gravity, the two keep their angular momentum: the chassis turns at −I_w / (I_w + I_c) of the joint's speed, within 0.02, and the joint spins up by the motor's line on its rotor and the two bodies' inertia in series, within 2% at 0.05 and 0.1 s | `basehalfWorldPhysicsStable.test.ts` (a motor between two loose bodies): measured −0.2093 against −0.2093 by hand; 0.4% and 0.8% | kept (D209): the rotor is the joint's armature; in the wheel's body before, the chassis turned at 0.838 of the joint |
| Identical bodies under identical forces move alike | joints that share a body | two wheels on a chassis that moves free, each driven alike by a motor of its own: their angles within 1% of each other after 0.5 s, the chassis turning less than 0.1° about the upright and going less than 1 mm aside | `basehalfWorldPhysicsStable.test.ts` (two wheels on a chassis): measured through the command 516.71° and 516.55°, the chassis turned 0.003° | kept (D209): the joints taken forward in one step and backward in the next, and a motor's torque given to its armature; before, 4.7% apart, the chassis turned 4.7° |
| Contact figures | two bodies that meet, rest, or are pressed | a box dropped 200 mm meets a plate at √(2 g h), 1.981 m/s, within 1%; a box of 300 g at rest presses with 2.943 N within 1%, touching from 0 at no speed; a block of 5 g that a spring of 0.075 N/mm presses on a stop, 0.2510 N within 2% | `basehalfWorldPhysicsStable.test.ts` (a box dropped, and boxes at rest) | kept (D209): before, a pair's speed was its objects' origins', and a pair that touched at the start was not said |
| A stepper's magnets (D253) | the typical stepper (200 full steps, `detent` 0.022 N·m, a rotor of 54 g·cm²), its coils off, driving an upright slide 8 mm a turn by a screw of no friction, the slide's friction 0.1 N; and a disc on an upright hinge, its bearing's friction 0.002 N·m | a carriage of 1 kg, 0.0125 N·m at the shaft, stands where sin(200 x) = 0.568, 3.844 µm below where it started, within the slide's friction; one of 2 kg falls, and its rotor, carriage, and friction take what it gives up less between none and 1.1 times 2 detent / steps; the disc its coils leave at 3 eighths of a full step goes back to the place it came from, and at 5 eighths on to the next, within asin(0.002 / 0.022) / 200 | `basehalfWorldStepperDetent.test.ts` | kept (D253): the magnets in the solver's motor row, a spring toward the nearest place as stiff as the sine over the way from it as the step starts; where the rotor passes them, its energy kept and the mean speed of that energy over a full step ("A stepper") |
| A screw's thread (D252) | a nut of 3.5 kg on an upright slide, its screw a Tr8 turned by its actuator's shaft, a rotor of 54 g·cm², μ = 0.15 | on a Tr8x2, which locks itself, it stands with nothing turning it, within 0.001 mm over 1 s; on a Tr8x8 it falls as (m + J k² / η') a = −F, within 1%; a rotor's friction 1.03 times the torque the load turns the screw back with holds it, and 0.9 times lets it fall as (m + J k² / η') a = k T_r / η' − F, within 1%; 0.98 times the torque to raise it leaves it standing, 1.1 times raises it as (m + η J k²) a = η k T − F, within 1%, on both; on the Tr8x2, 0.95 times the torque to lower it leaves it standing and 1.2 times lowers it | `basehalfWorldLeadScrew.test.ts` | kept (D252): the solver holds the thread's friction in the joint's row, from the motion, the push of its screw, and its flank worked out together for the step ([a screw's thread](#a-screws-thread)) |
| A person's hand at the machine's boundary (D210) | what a person does, given over time and not worked out: a grip of a joint up to the hand's most, a person's 40 N at the point it holds (on a hinge, times that point's distance from the axis) unless given, and a force at a point of an object; the mechanism decides the motion | a knob of no load turned 360° in 1 s along the path of least jerk, within 0.1° of it; a key held up by a spring of 0.3 N + 0.075 N/mm: a hand that holds it at 2 mm gives 0.45 N, and at its bottom of 4 mm 0.6 N, within 1%; a finger of 0.4 N stops the key where the spring gives 0.4 N, 1.333 mm, within the grip's give; a lever pushed against a block stands, the hand at its most, 40 N times its reach: 2.403 N·m at its end, 1.2 N·m at 30 mm; a free box pushed by a force above its friction μ m g moves as (F − μ m g)/m | `basehalfWorldHand.test.ts` | kept: the force is the grip's law, the force it holds with once its path stands and its most wherever it gives it; the hand has no mass of its own; the grip is its joint's motor, beside the joint's friction in the solver (D209), and turns the joint against that friction as against any load |

## The step's order, and what holds in every scene

A law against its closed form shows one scene right at one step. Two things
more are held (D224), in `basehalfWorldInvariants.test.ts`.

**An error of the step falls with the step by the power the step's form
gives it.** A figure that does so is the step's, and is as small as the step
is made; one that does not is something else, and is named. Measured on the
solver alone, at steps of 2, 1, and 0.5 ms with four substeps each (only the
substep's size counts, but for a spring, whose force is the step's):

| Scene | Off by, at 2, 1, and 0.5 ms | Falls as |
| --- | --- | --- |
| A pendulum let go level: its period against 4 √(I / (m g L)) K(sin 45°) | 4.9e-6, 1.27e-6, 3.2e-7 | the square |
| The same: its energy, of m g L, over 8 s | 1.4e-5, 3.1e-6, 7.2e-7 | the square |
| A free top: its turn rate's turn in its own axes, (I3 − I1) / I1 times its spin, over 2 s | 4.44e-6, 1.11e-6, 2.78e-7 | the square |
| The same: its angular momentum | 2.3e-6, 5.8e-7, 1.4e-7 | the square |
| A mass on a spring: its period against 2π √(m / k) | 1.667e-4, 4.17e-5, 1.04e-5 | the square |
| A double pendulum: its energy, of 2 m g L, over 10 s, at 4, 8, and 29 substeps of a millisecond | 1.33e-4, 2.7e-5, 2.4e-6 | the square |
| A body that falls for 1 s: its way and its speed | within 2e-13 at each | exact: a constant force is taken whole, half before the move and half after |
| A mass a motor holds to a place that moves: off it while it moves | nothing, to 1e-12 m | exact |
| The same as the place stops: past it a millisecond later by more than v t e^(−ω t), with ω twice round in a step, at 4, 16, and 64 substeps | 3.14, 0.83, 0.21 µm of 13.53 | the first power of the substep |
| A ball that rolls down 10 degrees: its way against 5/7 g sin θ t² / 2 | −3.84e-5 at each | not the step's: it rests 1.36 µm deep in the floor and rolls on the middle of where the two overlap, a radius less by half that, −3.88e-5 by hand |

**What no law of one scene says holds in scenes no closed form covers.**

- **No energy from nowhere.** In scenes that nothing drives, what moves
  never holds more energy, its bodies' motion and height and its springs',
  than at its start: a box dropped askew that bounces, a ball down a ramp
  onto a floor, a cylinder down half a degree, a block that slides down 30
  degrees, a tower of five that falls over, a pile of twelve dropped, a
  double pendulum, and a mass on a damped spring, each within a millionth
  of the most kinetic energy it reaches (measured 6e-8 at the most); a mass
  on a spring without damping within 2e-4 of it (measured 1e-4, the square
  of ω times the step). What a contact holds as it gives is not in that
  energy, so the sum falls and comes back as bodies land on each other, by
  0.0044 of the most kinetic energy in the pile at the most. The box, the
  tower, and the pile end at rest, with less than 1e-20 J.
- **Momentum.** Six balls and boxes of 50 to 150 g thrown at a point
  between them with no gravity, each spun, meeting off their middles with
  friction and a bounce of 0.5, keep their momentum within 1e-12 of it
  (measured 6e-17 N·s of 0.081). Their angular momentum about the origin
  changes by 0.5% over the 15 steps in which they meet, and is held within
  1%: a law kept less well than the others, and why is under
  [limits](#limits).
- **Rest that stays** is `basehalfWorldAtRest.test.ts`'s (the row above).

This is a battery of scenes, not a proof: it shows what holds in these, and
a scene that breaks one of them is added to it.

## One scene said in several ways

A law against its closed form shows one scene right. Most scenes have no
closed form, and a fault shows in them only where someone happens to look:
of the three faults D228 and D229 mended, none was found by a test. So the
engine is held to one thing more (D230): one physical thing can be written
in many ways, and what a run says of it may not depend on which. A scene
that does one thing as it is written and another said another way shows a
fault, without anyone knowing what the scene should do.

`basehalfWorldSameScene.ts` makes a scene from a number: one or two solids
on a table, each a box, a cylinder, a prism of three to eight sides, a cap
open above or below, an angle, a plate with a round hole, a tube, or a ball,
of a size, a mass, and a friction drawn from the number, in one of five
families.

- **Rest:** put on the table. It stays.
- **Drop:** let go flat 0.5 to 3 mm above the table. It comes down by that
  and stays.
- **Slope:** the world's gravity turned 5 to 40 degrees down a direction. It
  stays where the slope is under the angle of the two surfaces' mean
  friction, and goes g (sin a − μ cos a) t² / 2 down the slope where it is
  over.
- **Stack:** one solid on another. Both stay.
- **Edge:** its middle 1 to 5 mm within a table's edge, where it stays, or
  as far beyond it, where it falls.

The scene is run as it is written and held to its law, and run again said in
each of these ways and held to what it did as written.

- **Redrawn:** each solid by other steps: a box, a cylinder, or a prism as
  two of half its height and the rest, a cap as its lid and its four walls,
  an angle as its two plates cut the other way.
- **Split:** each solid as several objects, each fixed to the first by `on`
  with its share of the mass.
- **Floor:** the table as two boxes side by side.
- **Tables** (D231): the table as two objects that stand flush side by side.
- **Shifted, a quarter, turned, tilted:** the whole scene with its gravity
  moved; turned a quarter about z; turned 37.3 degrees and moved; turned
  about two axes and moved.
- **Reordered:** the objects in the file's order turned about.
- **A bystander:** a post, and a block on a slab of its own, 5 m away.
- **Heavier:** every mass three times as great.
- **Halved:** half the step.

A body is where its law puts it within 0.05 mm, twice what its contacts give
under what lies on it ([Limits](#limits), "A contact gives by the mass it
moves"), and a hundredth of how far it went; said another way it is within
the same of where it went as written, two hundredths at half the step. A
body that falls from the table is held only to having fallen.

**What the first six hundred scenes showed** (2026-12-12, on the engine of
D229, each body then held within 0.02 mm): 163 differences in 65 scenes,
with no run that failed.

- **A tube whose middle was past the table's edge stayed** (8, one scene): a
  contact point where there is no table. Mended by the fourteenth patch
  ([Rapier, built from its source](#rapier-built-from-its-source)).
- **A tube or a plate with a hole landed to the side, and slid off its
  line** (55): its convex pieces were a shape each, with a contact each.
  Mended: the pieces are one shape ([the shape that
  touches](#the-shape-that-touches)).
- **A box, a prism, a cap, or a plate slid to the side of the way down**
  (some 35): friction not against the slip. Mended by the fifteenth patch.
- **A body under a heavier one lay up to 0.12 mm into the table, and a ball
  on a body that is free rolled up to 1.1 mm in a second** (59): a contact
  gives by the mass it moves. Not mended ([Limits](#limits)).
- **A plate with a hole or a tube went up to 6 hundredths less far over a
  table of two boxes** (some 6): a solid of several pieces lost way over the
  edges of a floor that is a mesh. Mended by D231's sixteenth patch.

With the three mended the same six hundred, held within 0.02 mm still,
showed 67 differences in 32 scenes: 58 of a body under another, 36 of them
of a ball; 4 of pieces over a mesh; and 5 of a tube, a prism, or an angle
that landed 0.02 to 0.04 mm to the side, which was not looked into. A body
is now held within 0.05 mm, which is what a stack is held to (criterion 15),
and what its contacts give: so held, the six hundred show 34 differences in
15 scenes, 30 of a ball on a free body and 4 of pieces over a mesh. The
check names those two as known limits and counts every other difference as a
fault.

**Since D231** the solid of pieces goes over a mesh as over a box, and the
table is also said as two objects. The six hundred, each in up to thirteen
ways, show 42 differences in 15 scenes: 40 of a ball on a free body, and 2
of a body let go over the line where the two tables meet, which comes down
on both at once, is held by one of them first, rocks, and ends 0.07 and 0.08
mm to the side ([Limits](#limits)). The check names those two as known
limits.

## Limits

- A body is rigid. A moving solid of more than 4,000 triangles, or of more
  than 64 convex pieces by its faces, touches by a shape near it, its hull
  or pieces found in a grid, which holds some of the space it leaves open
  ([the shape that touches](#the-shape-that-touches), D228): what stands
  close to such a body may touch it where its solid would not, which a note
  says of each that touched. A body of fewer faces touches by its solid.
- **The seams of a body's pieces** (D228; measured with D231): two pieces of
  one solid that share a face lie flush. A box of 12 mm that slides 68 mm
  over the top of a plate of pieces, across the planes that cut it, is
  within 0.002 mm of where the law puts it, as on a plate that is one piece.
- **A contact is held by four of its points** (Rapier's, not changed): of
  the points a contact has, the solver takes the deepest, the one farthest
  from it, and the two farthest to each side of the line between those. A
  body that stands on a face of many corners is held by four of them that
  lie far apart, which is less than the face where its weight lies over the
  rest: not measured.
- **A seam between two fixed objects, and the edges of a mesh** (D195 and
  D230, fixed by D231's sixteenth patch, [Rapier, built from its
  source](#rapier-built-from-its-source)): a block that slid from one fixed
  object onto another stopped at the line where the two meet, though they
  are flush, and at a gap of 0.2 or 1 mm between them; a plate with a round
  hole, a solid of several pieces, went 98.78 mm where the law gives 106.00
  across the line where the two boxes of one table meet. Each met a face by
  the micrometres it lies in the table it is on. On a slope of 30 degrees,
  in 0.3 s, a box, a prism of six sides, and the plate with a hole now go
  over the line where two tables meet within 0.001 mm of the law's 105.997,
  over a gap of 0.2 or 1 mm the same, and the plate over the mesh the same.
  A second table 0.01 or 0.5 mm higher, a wall, and a curb of 0.1 mm stop
  the box where its front meets them.
- **What the sixteenth patch lets pass** (D231): a step lower than a quarter
  of what the body's contact with its table gives, 0.6 micrometres for a
  body alone. A body that a heavy load presses deep into what it lies on ("A
  contact gives by the mass it moves", below) passes a step as much higher.
  A body that comes down on a table has its depth from that step on; one
  that meets a table's side in the very step in which it first touches
  another shape is held by that side for the step.
- **A body that comes down on two fixed objects at once** (D231, found, not
  fixed): the solver takes the contacts of two pairs one after the other,
  and the first takes most of the blow. An angle of 47 g let go 1.5 mm above
  the line where two tables meet was held by 6.87 on one table and 0.66 on
  the other in the step it landed, rocked by 0.4 degrees, and came to rest
  0.07 mm to the side of where it comes to rest on one table. The same on
  the solver before the sixteenth patch.
- **A cylinder that rolls on its side** (D197, fixed by D222). parry, by
  which Rapier finds contacts, kept the points of a contact of two convex
  shapes as points of the two shapes, each riding its shape, until the
  shapes had turned a degree against each other. A cylinder that rolls
  touches by its lowest line, and the kept points were lines it had rolled
  past, up to a degree behind: the floor held it up from behind its axis
  and turned it on. It rolled within 1% of 2/3 g sin θ at 20° or steeper,
  at 10° 1.2% fast, at 5° 5.9%, at 2° 21% (D199), and lying on a level
  floor it rolled away by itself at some 35 mm/s², 425 mm in 5 s, whatever
  its radius (D219). The direction of its contact, found within a tolerance
  of a thousandth of the shapes' size, came out turned by more than 0.1° in
  one step in thirty. In BaseHalf's parry the contact of a shape with a
  curved feature is worked out again at every step, and its normal is a
  face's own where a face is what it touches ([Rapier, built from its
  source](#rapier-built-from-its-source)): a cylinder lying on a level
  floor stays, and one on a slope rolls within 0.04% of its law from half a
  degree up.
- **Convex pieces at the size of millimetres** (D198, fixed by D199): the
  solver's test of two convex shapes, by which a moving body that is no
  ball, box, or cylinder touches, holds tolerances of a fixed size in
  Rapier's own unit. With lengths in metres it found two such shapes of a
  few millimetres where they were not: teeth of module 1 0.1 mm apart lay
  1.2 mm in each other and were pushed apart, a cube of 3 mm as a hull fell
  through a hull and a box under it, one of 8 mm through the box, one of
  12 mm sank 1.3 mm into the box and was thrown 1.9 mm sideways, and a ray
  met a plate of 1 mm 0.1 to 0.2 mm outside it. With the solver in millimetres, cubes of 3 to 20 mm as hulls
  rest on a hull or a box 0.0028 mm deep, as a box does; teeth are found at
  the depth they lie at, 0.02 and 0.005 mm, along their flanks' normal, and
  not at all 0.01 mm apart; and a ray meets the plate 0.01 mm outside it and
  not 0.05 mm outside it.
- **A motor whose line is steeper than a substep** (D200, not fixed): a
  motor whose line would bring its shaft to its speed in less than a
  substep (its shaft's inertia over its line's slope, the stall torque over
  the no-load speed) turns a body it presses on slower than the solver's own
  speed of it. Rapier solves the motor and then the contacts once in each
  substep, moves the bodies by the speed the contacts leave, and the next
  substep's motor gives the speed back. D198's motor of 1 N·m of stall at
  60 rpm on a rotor of 5e-6 kg·m² (some 40 µs against a substep of 250 µs)
  turned a gear pair of module 1 3.6% slower than the solver's speed of its
  shaft, so that its torque read from its line at the shaft's speed was
  0.084 N·m where the solver's speed gives 0.0497 and the load asks 0.05.
  At 16 substeps it gave 0.051; at two and four passes of the solver in a
  substep, 0.066 and 0.056; with a rotor of 5e-5 and 5e-4 kg·m², 0.053 and
  0.050. The pinion alone, its load on its shaft, gave 0.050. A gearmotor's
  rotor, seen at its shaft through its gears, is heavier by the square of
  their ratio.
- **Single precision** (D197, fixed by D221). Rapier as published for
  JavaScript computes in single precision: a turning body's speed grew by
  some 1e-7 of itself in each substep (a free body kept its angular
  momentum within 0.4% over 10 s at four substeps), a body that moved or
  turned too little in a substep did not move at all, and a body at rest
  crept ([units and the step](#units-and-the-step)). BaseHalf's Rapier
  computes in double precision.
- **A spinning body whose axle is turned** (D197, fixed by D223). Rapier
  worked a body's inertia in the world out once a step, where the body
  stood as the step started, and its joints and a torque given to it acted
  through that one in every substep while the body turned on. A disc
  spinning at 600 rad/s on a pivot, its axle turned round by its weight at
  1.3 rad/s, gained 0.15 to 0.16% of its spin a second with nothing about
  its axle to give it, at 121 substeps as at 484, and one at 60 rad/s,
  turned round at 13 rad/s, 3.8% in its first second. D197 took the whole
  gain for single precision's; at its 33 substeps a third of it was this.
  With the inertia worked out at each substep the first loses 0.0006% a
  second at 121 substeps and the second 0.015%, less the more substeps. A
  contact's rows take it as the joints do: with the joints alone taking it,
  a lid on a hinge that fell onto its post, pushed by its hinge through one
  inertia and by the post through another, was thrown back a half turn
  (`basehalfWorldPull.test.ts`, criterion 67 of world-running.md). A
  contact's points, lever arms, and normal are still the step's start's, but
  for the convex pairs of D203 (the next limit).
- **Angular momentum where bodies strike each other off their middles**
  (D224, found, not fixed). A contact's force is equal and opposite on its
  two bodies, so their momentum is kept as far as the arithmetic goes: 6e-17
  N·s of 0.081 in the six bodies of [the
  scenes](#the-steps-order-and-what-holds-in-every-scene). Its lever arms
  are not one point's. Each body's arm runs from its centre of mass to the
  point the pair had as the step started, and through the substeps the two
  bodies move against each other: the force reaches them at two points,
  apart by that move, and what it turns the two by does not cancel. The six
  bodies change their angular momentum by 0.50% in the 15 steps in which
  they meet (1.87e-5 of 3.72e-3 kg·m²/s), by 0.75% with no friction, and by
  0.19% with no bounce. One point for both, the middle of the two, was not
  tried and is not the fix by itself: the point has to go with the feature
  that carries it, a ball's middle or a box's corner, or a round body on a
  body that lies free is pushed at a point that stays behind it, as the
  cylinder of D222 was. A contact that knows its features through the
  substeps is the next round's ([unresolved](#unresolved)).
- **A joint gave under what it held** (D218, its cause found by D221, fixed
  by D224). Each substep solved the joints from no impulse in one sweep,
  each pushed back to its place by itself, so a chain that held a load was
  held by what one sweep reached: measured on D218's two links, the end's
  sag was as 1 over the sweeps in a substep and over the square of the
  substeps (at four substeps 0.092 mm with one sweep, 0.023 mm with four,
  0.0054 mm with sixteen; at eight substeps and one sweep 0.023 mm; at the
  128 its chain then took, 0.0001 mm). Rapier's own switch for starting a
  joint from the impulse it held changes nothing, since it gives each row's
  impulse back right before that row is solved; giving every joint's back
  before the first is solved threw the arm about (D221): what a row had kept
  was its force and its push to its place as one figure. With the two kept
  apart, the force alone given back, and a group's joints solved together
  ([units and the step](#units-and-the-step)), the same links give 3.8e-8 mm
  at the world's four substeps ([chains](#chains)).
- **A round body on a body that itself lies free** (D221, its causes found
  by D224; held by its rolling resistance since D225, where both have their
  elastic figures): a cylinder or a ball without them, put on the middle of
  a plate that lies free on the floor, rolls along the plate at 0.0004 to
  0.0005 mm/s
  from its first steps on (0.0021 and 0.0027 mm in 5 s; the plate 0.000003
  mm). On a fixed floor the same bodies stay. Two causes, measured:
  - One sweep over the plate's contacts with the floor, in the order of its
    corners, leaves the plate a turn rate as the bodies settle, though it
    does not turn; the round body takes its speed from that, and nothing
    takes it away again. With 8 sweeps it is 7e-8 mm/s, and with 32 1e-16.
    Each pass of the contacts repeated until it settles took it to 5e-12
    mm/s and is not applied: 36 boxes that fall into a bin took 25 s where
    they take 5.6, and towers rocked by 0.005 to 0.05 mm/s as the count of
    rounds changed from step to step (`build/basehalf/rapier/README.md`).
    What would take it away is the contacts' forces solved together and
    apart from their push to depth, as the joints' are.
  - A round body off the plate's middle presses one side of the plate deeper
    into the floor, by the give of its contacts, and rolls down the lean: a
    cylinder of 50 g put 37 and 21 mm off the middle of a plate of 200 mm
    and 500 g speeds up by 0.0049 mm/s², which is 2/3 g down a lean of
    7.5e-7 rad, and has gone 0.062 mm in 5 s. A real plate leans too, and
    what holds a real cylinder on it is its rolling resistance.
  - (D225) Where the round body and the plate have their elastic figures,
    its [rolling resistance](#rolling-resistance) holds it. Of the tests'
    soft material, a ball and a cylinder in the plate's middle and 37 and 21
    mm off it go less than 1e-12 mm from the first second to the fifth.
    With the figures read for hard steel on all three, the ball stays in the
    middle and off it, and the cylinder in the middle; the cylinder off the
    middle rolls at 0.011 mm/s,
    since its μ on steel is 5.5e-7 and the plate leans by 7.5e-7 rad. That
    lean is the give of the solver's contacts, micrometres where steel gives
    nanometres: a body whose resistance is less than it is not held on it.
- **Rolling resistance** (D225) is for the pairs of shapes and the materials
  [its section](#rolling-resistance) names, and by a loss that is the same
  at every rate. A ball that gives no `elastic`, or lies on a floor that
  gives none, rolls on a level floor without end, which a note says
  ([materials](#materials), D227); so does a wheel that touches by a hull,
  with its figures or without.
- **Two curved shapes that just touch** (D226) take the normal that the
  search gives with the two drawn a thousandth of their size apart: within
  what that search resolves, and for a contact on no face alone. A cylinder
  laid along a larger one sinks 0.00017 mm in its first step and goes less
  than 1e-30 mm aside; before, its ends went 0.0003 and 0.0007 mm aside and
  sank 0.006 and 0.003 mm.
- **What settles as a body is put down**: a box put on a level floor goes
  0.00033 mm sideways in its first steps and a cylinder on its end
  0.00011 mm, and then stay; a cylinder lying on a floor that touches by
  its triangles goes 0.00002 mm in 5 s; a wheel whose side is drawn as
  flats (a tyre with a hub, which touches by its pieces) rolls 0.22 mm onto
  a flat of its polygon and stays.
- **The inertia of a solid whose face curves both ways** (D220, D224) is its
  closed form's within a ten-thousandth, not a millionth. A solid's inertia
  is its triangles' and what lies between them and its faces
  ([mass](#mass)), worked from the normals at each triangle's corners:
  within a millionth for a face that curves one way (cylinders 2e-9 to 2e-7,
  tubes 4e-8 to 6e-7, a plate with a hole 7e-9), and for a ball as a cut
  solid within 2.8e-5 at a radius of 50 mm, 4.8e-5 at 10, and 1.6e-4 at 3;
  half a ball within 1.1e-5. The kernel's triangles of a ball are long and
  thin along its seam, and stand across the surface there; what lies over
  each is taken along the triangle's own normal. A ball, a box, and a
  cylinder that are a body's whole shape take their formulas (D220).
- **A body turns no faster than π/4 radians in a step** (D197): 785 rad/s,
  7,500 rpm. Rapier clamps a body's turn rate so, to keep its foresight of
  contacts sure, unless the body allows fast turns, which rapier.js 0.20
  cannot say: a spindle or a fan of a world that would turn faster turns at
  7,500 rpm.
- A contact breaks loose and slides with its dynamic coefficient once it has
  slipped 0.01 mm since it last stood (D197), as the hook of BaseHalf's
  Rapier finds at the start of each step (D205): a block on a slope just
  above the angle of its static coefficient sets off some tens of
  milliseconds late, and a pull that rises 0.5 N a second sets a block of
  100 g off 1.4% above its static friction's force.
- A belt's top is a body that slides, and its shapes ride it within a step:
  each step starts with them where the belt is, and by its end they have
  moved by the step's travel of the belt, 0.25 mm at 250 mm/s; the ends of a
  belt so shift by that much within a step (D205).
- Its sides ride the same body, and stand by the speed given back as each
  step starts: the change of the belt's speed within a step moves them by
  some micrometres at most, and the friction of a body that rubs a side
  reaches the motor as the friction on the top does (D205).
- A belt that is no actuator's shaft (the second belt of an actuator, or of a
  joint) stands on the ground, takes the speed of its surface as each step
  starts, and gives its friction to its actuator's shaft a step late: a load
  heavier than the rotor seen at that belt rings with it, the coupling of a
  step late taking more than it gives (D205).
- **What a belt's friction pushes against a stop stays pressed there once
  the belt stands** (D205, D209, kept by D224). A real contact gives a
  little, and its friction holds what it gave: the press it had when it
  stuck stays. Rapier solved a contact's friction in the unbiased pass alone
  (its rule of no friction where the bias acts, `friction_in_bias_pass`),
  where the stop's rows met the belt's push without their bias, so the
  stop's depth, its spring, held less than the push: against a plate of no
  friction, 1.69 µm deep under 0.4905 N, where at rest 1.48 µm holds 0.3345
  N. Once the belt stood the press fell to what the depth held: a parcel of
  100 g that the sliding belt pushed with 0.394 N kept 0.20 N, 0.4905 N
  against a plate of no friction fell to 0.3345 N, and a switch of 0.2 N
  that the parcel pressed opened for 34 ms. Friction in the biased pass for
  every contact, tried then, pushed with 0.62 N while sliding; Rapier's
  friction rows of that pass also draw the two bodies back to a place. Since
  D224 friction is solved in both passes, without that pull: it holds a
  speed, never a place
  ([units and the step](#units-and-the-step)), and the stop's depth holds
  the whole push. Against a plate of no friction the parcel presses with
  0.4905 N while the belt slides; where the board's motor brings the belt to
  a stand from 133 mm/s it keeps 0.4905 N through 4 s; where a belt runs to
  its own end at 1.34 m/s and stands within a step, it keeps 0.452 N, the
  same within 0.1% from 0.5 s to 3 s. The conveyor's end switch stays
  closed.
- **A contact gives by the mass it moves** (D210, found, not fixed here): a
  contact is as stiff as rings at 300 Hz on what it moves, so a light part
  pushed hard sinks into what holds it. A lever of 6 g that a person's
  2.4 N·m pushes against a block's corner, 54 N there, sinks some 5° into
  it, about 2° a newton-metre, where a push of 0.032 N·m left it within
  0.07°; it rings by some tenths of a degree as it is held.
  Measured at rest (D230): a body lies 0.0024 mm into what it lies on for
  each time its own weight that presses on it. A box of 10 g lies 0.0024 mm
  into a table alone, 0.026 mm under 100 g, and one of 2 g 0.24 mm under 200
  g and 1.18 mm under a kilogram. A body that is free gives unevenly under a
  load that is off its middle and tilts by it: a ball put on a plate that
  lies free on a table rolled 0.02 to 1.1 mm in a second in each of 12
  scenes, where no figures of its material resist its rolling ([rolling
  resistance](#rolling-resistance)). And a body that lies some micrometres
  into its floor is what catches on the seam between two fixed objects,
  below.
- **A free body's sweep met the bodies jointed to it** (found merging D209
  and D210, fixed by D209's sixth patch, [Rapier, built from its
  source](#rapier-built-from-its-source)): a body that moves free is swept
  through each step, so that it does not pass through what it meets within
  one (Rapier's continuous collision detection), and Rapier swept it against
  every body that is not swept, the bodies jointed to it among them, whose
  contacts with it the joint turns off. Fast enough, the sweep found them in
  its way and held the free body back while they moved on, and the joints
  between them tore. The balancing robot of the trials, which with the
  merged boards' runs drives off the end of its floor, fell 14.8 m to 17
  m/s, was held to 0.2 mm of its 17 mm in one step while its wheels went on,
  its wheels spun to 3,696 rpm, and the run left physics at 8.508 s,
  `unphysical`. The sweep now skips a pair a joint keeps from touching, as
  the narrow phase does: the same run falls on for its 10 s and stays in
  physics, its wheels at most 346 rpm, and a chassis that tumbles on two
  wheels as it falls to 17.8 m/s keeps its hinges within 0.003 mm.
- **The rotor's own angular momentum** (D209) is in no body: a rotor geared
  by N spins at N times its joint's speed, and its own momentum, J N ω, is a
  ratio less than its armature's, J N² ω. A gear motor's chassis is turned
  back by the motor's torque and the wheel's turn, and not by its rotor's
  spin: at a ratio of 100, 1% of the reaction, and none of the rotor's
  gyroscopic torque.
- **Where a rotor is held** (D209) is decided by the joints' lines as they
  stand at the start: a hinge's rotor is its body's where every hinge above
  it lies across its line then, and stays so if a mechanism later turns one
  of them to its line.
- **Two joints that share a body** (D209, D224) are solved together with the
  rest of their group, neither before the other; until D224 they converged
  over the solver's passes, taken forward in one step and backward in the
  next. Two wheels driven alike on a free chassis turn within 1% of each
  other (criterion 54). A balancing robot's two wheels, driven by one pulse
  of 10 ms through two bridges whose currents differ by 1.2%, turned 0.899
  and 0.914 degrees (D209).
- **A run that leaves physics** (D209) is found by twice what could have come
  into its motion: a run that gains less than that by the engine's errors
  is not found, and the finding is of a run that left physics, not of one
  a little off.
- A spring rings no faster than some 300 Hz of the run's step (D197).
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
  coefficient: a real stepper rings longer at its resonance. Within a full
  step of its steps that damping holds a slipping rotor toward their speed,
  so a stepper that lost its steps under a load turns on slowly where a real
  one stands and hums. A lead screw's own friction is its `thread`'s (D252);
  without one, a drive's `per` is a screw of no friction, and its joint's
  `friction` where the file gives one (D209) and its stepper's magnets are
  all that hold it.
- **A stepper's magnets** (D253):
  - their pull is the first term of its series, a sine of a full step's
    period: a real motor's detent has more terms, and its places of rest
    may lie a little off its full steps;
  - they are taken only while its coils carry nothing: with its coils on,
    their pull, a ripple of `detent` on its coils' torque (a twentieth of a
    typical motor's holding torque), is left out, as is the error it gives
    its microsteps;
  - a rotor that passes its places goes at the mean speed of its energy,
    without the ripple their pull gives it within each full step: a rotor
    of 540 g·cm² at 30 turns a minute at its places goes over the top
    between two at 0.42 of that, where the run's goes evenly; and where it
    starts to pass them, and where they catch it, its energy of motion
    jumps to that mean's and back, by at most 2 detent / steps;
  - a rotor that swings about a place loses energy to the spring as the
    run takes it, the more the farther it goes in a step, and a light
    rotor's, which rings faster than the step follows, stands at its place
    at once, where a real one rings as long as its iron's losses and its
    bearing let it, which no data sheet gives.
- A stepper's steps reach the physics once a millisecond, as so many in that
  millisecond: steps that come 75 µs apart are 13 in one millisecond and 14
  in the next, and its rotor's speed follows that by some 3% where the real
  rotor's does not. A steady stretch of its report is of steps no faster
  than one a millisecond, or of a steady count in each.
- **A screw's thread** (D252):
  - its nut and screw are rigid and fit without play: the flank the nut
    presses changes at once where the load turns, with no backlash to cross;
  - what pushes its joint from outside is taken from the step before, its
    inertia times its change of speed less what the solver's rows gave it:
    a load that changes within a step (a body that lands on the carriage)
    meets the thread's friction of the load before it for that step, and
    the first step takes the weight of the nut's body alone;
  - it slides, and takes its surfaces' coefficient while they slide, where
    its joint moved faster than 1 µm/s in the step before; slower, its
    coefficient at rest;
  - a screw that locks itself holds with a friction of up to 1e9 N, more than
    any force of a run's bodies;
  - where the nut and its load, through the thread, are heavier than the
    rotor (m q > J k²), a joint that moves takes the motion that goes on, of
    those that solve the step; a real one may stop there and go by turns as
    its parts give;
  - what pushed the joint from outside is a smoothing: the mean of what the
    last two steps measured, each from the joint's change of speed less the
    push of the solver's rows in the step's last substep, which under a
    stiff motor swings from one step to the next. It adds half a step to
    the step's lag: a load set on the carriage counts at half its weight
    the first time the run asks whether the thread holds it. What is right
    is the balance of impulse and momentum over the whole step, each row's
    impulse summed over the step's substeps, which the solver's bindings do
    not give;
  - a ball screw rolls and is no sliding thread: it is not modelled, and a
    `thread` of one is no size of the standards above;
  - the thread of a drive whose joint follows its actuator's first joint,
    or is a hinge, is not taken (notes).

## Acceptance criteria

1. A world file with `gravity`, `moves`, `mass`, `friction`, `bounce`,
   `collides`, `on`, a `surface`, a joint's `friction`, and a `part` (D196),
   and each new sense reads, and each wrong field is an error of the file at
   its place; a drive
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
14. (D195) A belt carries what touches its top, and nothing it touches by
    its side or that has left it, and the report's `contacts` say the same.
15. (D195) A stack of four blocks of 33 g sinks no more than 0.05 mm in all,
    and criteria 2 to 5 hold as before.
16. (D195) A wheel on a slope of half a degree rolls on for the whole run.
17. (D195) An object `on` a loose body with no joint of its own moves with
    it, as one body of their mass and centre, its parts named, and shares
    its space without a note.
18. (D195) A pair's friction holds where its two objects touch, in place of
    the mean of their two surfaces'.
19. (D195) A gearbox is held to what it passes to its load: a motor that
    starts a light carriage is no `over rating`, and one that lifts a
    weight beyond its gearbox's rating is, by the torque the weight takes.
20. (D195) A motor turned round under a heavy flywheel is no stall; one
    driven into an end or a block is, from when it was held.
21. (D195) The report gives each loose body its mass, its centre, and its
    turn, at every sample as far apart as `every` asks; and an accelerometer,
    a gyroscope, and a distance sensor set the analog sensors of a board,
    a late one reading what it reads at the start until its first reading
    comes.
22. (D196, D227) An object weighs its `mass`, or its solid at its `density`,
    and one with neither weighs as water, which the notes say; its surface
    takes its `friction`. A block on a plate, both of 0.65 at rest and 0.42
    sliding, holds at 32 degrees, below the 33 whose tangent is 0.65, and at
    36 and 40 slides as g (sin θ − 0.42 cos θ) gives, within 3%.
23. (D196) The body of a board's part, `"part": "pcb.M1"`, weighs the part's
    own `mass`, or the typical mass of its kind, which the notes say as
    assumed; a board that is none of the world's is an error of the file, and
    a part that is no motor, stepper, or servo is refused when the world
    runs.
24. (D197) Two free balls that meet with no gravity keep their momentum, and
    part at their bounce's share of the speed they met at: as fast at 1, at
    half at 0.5, together at 0. A free box keeps its angular momentum within
    0.5% over 10 s turning about each of its principal axes, and turns over
    about its middle one alone. A disc spinning on a pivot of two hinges
    precesses at m g r / (I ω) within 2%.
25. (D197) A ball rolls down a slope with 5/7 g sin θ and a cylinder at 20°
    and 30° (D199) with 2/3 g sin θ, within 1%, where μ is at least (2/7) tan θ or
    (1/3) tan θ; each slides with g (sin θ − μ cos θ) where it is not.
26. (D197) An object's `friction` and a pair's have a static and a dynamic
    coefficient: a block at rest holds below atan(μs) and above
    it slides with μd, within 1%; a pull that rises slowly holds it until it
    passes μs N and then slides it against μd N; a dynamic coefficient above
    the static one, or one of the two left out, is an error of the file at
    its place.
27. (D197, D224) A chain of two or more hinges takes the world's four
    substeps: a double pendulum of rods of 200 mm keeps its energy within
    0.02% of 2 m g L over 10 s, its joints together within 0.01 mm; a chain
    of four links held level by its motors moves no joint by 0.001° from 1 s
    to 60 s.
28. (D197) A four-bar linkage, its loop closed by a pin, keeps the
    Freudenstein equation within 0.1° over three turns of its crank; a pin
    and a spring are read, and each error of one is at its place.
29. (D197) A mass on a spring swings with T = 2π √(m / k) within 0.1%; its
    swing is kept within 0.25% over 10 s without damping, and falls as
    e^(−c t / 2m) with it.
30. (D197) The 36 boxes and the sorter run as fast as before the laws of
    D197.
31. (D199) Cubes of 3 to 16 mm that touch by their hulls, let go 0.001 mm
    over a block of their size and over each other, rest within 0.01 mm
    (the lower) and 0.02 mm (the upper) of where they rest by hand, within
    0.01 mm sideways, and turn less than 0.1°.
32. (D199) A pair of steel gears of module 1, 20 and 40 teeth, on hinges,
    driven at 600 rpm through their teeth alone for 1 s, and a rack under
    the pinion at 60 rpm for 1.5 s, keep their ratio within 0.1% and slip
    less than half a tooth.
33. (D200) The pair of criterion 32 with teeth of no friction at 60 rpm,
    its motor's line of 1 N·m of stall turning a rotor of 5e-4 kg·m², gives
    its motor the load's torque over the ratio, 0.05 N·m, within 2% from
    0.5 to 1.5 s.
34. (D201) `build/basehalf/rapier/build.sh` builds Rapier from the pinned
    sources, in a checkout with the tools and nothing else, into the files
    under `extensions/basehalf/physics-engine-src/rapier/`; built again from
    the same sources by the same tools, the module is the same to the byte.
35. (D201) With no patch, the same world requests give the same report to the
    byte with npm's build of 0.20.0 and with BaseHalf's: the sorter of
    criterion 10, the 36 boxes, the gears of criterion 32, and the laws'
    scenes; and everything the tests of worlds and boards ask the solver,
    and its answers, are the same.
36. (D201) The physics' bundle takes in no npm package, and its notices hold
    the licence of Rapier and of every crate its module holds.
37. (D205) A belt's top is a body of the solver, its actuator's rotor: a box
    of 1 kg and one of 5 kg ride it at its speed, within 0.1% of it, and its
    motor comes to its speed at no load and stays there, at no time faster;
    an actuator that turns a belt and its roller takes the belt's top as its
    shaft, the roller turning with the belt by their two `per`.
38. (D205) A box held by a stop slips beneath a belt of two coefficients
    against the dynamic one: the belt's motor carries the dynamic friction of
    the box's weight on its roller's radius, within 2% of the hand figure,
    in the same solve; and a body that touches the belt by its side is not
    carried.
39. (D205) Coulomb's two coefficients are held by the solver: criteria 3,
    22, and 26 hold as before, a contact choosing its coefficient by how far
    it has slipped since it last stood.
40. (D205) A world with no belt, no pair, and no surface of two coefficients
    gives the same report to the byte with the patch of contact surfaces as
    without it: the 36 boxes, a double pendulum, a four-bar linkage, a
    spring, and a cylinder rolling; the sorter of criterion 10 sorts its
    parts into its bins, and the same request gives the same report twice.
41. (D205) The speed of the 36 boxes, the sorter, and the gears is measured
    before and after.
42. (D210) A person's hand keeps the row of its law: a knob turned along its
    path within 0.1°, a key pressed against its spring with the spring's
    force within 1%, a finger too weak for the spring stopping the key where
    the spring holds it, a lever held by a block with the hand at its most,
    and a free box pushed above its friction sliding as the force less its
    friction moves it.
43. (D210) An accelerometer and a gyroscope take the motion over each step:
    on a case a hand's grip tilts by 60° in 3 s, the gyroscope of an
    MPU-6050 reads the hand's path's rate within 2% (and 0.3° a second), and
    its accelerometer the tilt within a degree, read by firmware; a hand
    turns a knob ten turns along its path.
44. (D209) Two servos on a gimbal, a stick of 1.25 g on a frame of 0.07 g
    whose two hinges cross at one point, each servo's rotor 0.0003 kg·m² at
    its horn, turn it as their pulses tell, at the servo's 600 degrees a
    second: each joint, 0.1 s after and where it stands, within its servo's
    dead band and the droop of its loop against its joint's friction of where
    it is told, 1.8° and 0.01 / 0.1765 × 5 = 0.28°, 2.08° (D214), also at its
    end where its rotor carries it; the run does not leave physics.
45. (D209) A servo that slams its horn of 1 g up under the tab of a pen of
    15 g on a free slide lifts the pen, which falls back between, neither
    coming to an end of its range, and the horn presses the pen with no more
    than its stall torque at its corner and what stops the pen at the
    corner's speed in a millisecond, 16.4 N; the run does not leave physics.
46. (D209) A motor between two bodies with no gravity keeps their angular
    momentum: the chassis turns at −I_w / (I_w + I_c) of the joint's speed
    within 0.02, the joint comes to its no-load speed within 2%, and it spins
    up by the motor's line within 2% at 0.05 and 0.1 s.
47. (D209) A stick that its joint's friction holds stands where gravity's
    torque at its angle is less than the friction, within 0.001°, and turns on
    where it is more, the same with ends and without.
48. (D209) A belt that its joint drags with 2 N runs at the speed and draws
    the current of its motor's line within 1%.
49. (D209) A box dropped 200 mm meets the plate at √(2 g h) within 1%; a box
    at rest touches from 0 at no speed and presses with its weight within 1%;
    a block that a spring presses on a stop presses with the spring's force
    less its weight within 2%.
50. (D209) A run that leaves physics finds `unphysical` at the step it left
    in, at the body that holds the most of the energy, and stops there: `ok`
    false and `ran` that step.
51. (D209) The runs of the trials that worked find no `unphysical`: the
    pan-tilt rig, the plotter, the sorter, the keypad, the balancing robot,
    the clock, and the waterer, each run of its round's script, before and
    after.
52. (D209) Rapier built twice at its folder gives the module and the
    JavaScript of its record, criterion 34, with the fourth, fifth, and sixth
    patches.
53. (D209) The speed of the 36 boxes, the sorter, and the gears is measured
    before and after.
54. (D209) Two wheels on a chassis that moves free, each turned alike by a
    motor of its own, turn within 1% of each other over 0.5 s, and the
    chassis turns less than 0.1° about the upright and goes less than 1 mm
    aside.
55. (D209, with D210) A person's hand turns a joint against its friction: a
    carriage of 100 g that a friction of 0.3 N holds goes 40 mm in 0.2 s
    under a grip of 0.5 N, as (0.5 − 0.3) / 0.1 m/s² moves it, within 1%,
    and under a grip of 0.25 N stands within 0.001 mm, `stalled`; a free
    block of 100 g that a push of 1 N moves 200 mm in 0.2 s with no gravity,
    within 1%, and the carriage, do not leave physics, the hand's work
    counted among what came from outside.
56. (D209) A free chassis on two wheels hinged to it, set tumbling and falling
    to 17 m/s, keeps its hinges within 0.02 mm and does not leave physics:
    the sweep of a fast body skips the bodies its joints keep it from
    touching; and the balancing robot of the trials, off the end of its floor,
    falls for its 10 s and does not leave physics.
57. (D218, D224) Two links of 60 mm on upright hinges, bent 90 degrees, with
    no motor and no friction, take the world's four substeps; after 2 s the
    end has sunk less than a millionth of a millimetre and gone less than
    0.0001 mm, and each hinge has turned less than 0.0001 degrees.
58. (D219, D220) Balls of 10 and 12 mm radius put on a level floor, one of
    them placed aside by its object's `at`, lie within a millionth of a
    millimetre of where they were put after 5 s.
59. (D220) A ball, a cylinder turned in the world, and a box, of 2.7 g a
    cubic centimetre, each weigh their volume by its formula times that, to
    a millionth of a millionth; and a shape's inertia is its formula's, a
    cylinder's turned with it.
60. (D220) A plate of 40 by 40 by 10 mm with a hole of 5 mm radius through
    it 10 mm off its middle: the build gives its solid's volume within a
    hundred-thousandth of 16,000 − 250 π mm³ and its centre within
    0.0001 mm of where the hole's share puts it, the body weighs by them,
    and its triangles hold more by over a ten-thousandth. A build in the
    window gives each closed solid's volume, centre, and inertia (D224)
    where a run asks for them, and not otherwise.
61. (D222) A cylinder lying on a level floor, of 12 or of 3 mm radius, put
    aside, or turned about the upright, is within a millionth of a
    millimetre of where it was put after 5 s, and on a floor that touches
    by its triangles within 0.0001 mm. A cylinder rolls down slopes of 0.5,
    2, 5, 10, and 20 degrees with 2/3 g sin θ within 1%, and a wheel on half
    a degree rolls within 1% of that for 2 s, turning by its way over its
    radius within half a degree.
62. (D221) A box, and a cylinder on its end, put on a level floor go less
    than 0.001 mm in their first second and no more than a millionth of a
    millimetre from there in the next four. A cylinder and a ball on a
    plate that itself lies free on the floor go less than 0.005 mm in 5 s,
    and the plate less than 0.001 mm ([limits](#limits)).
63. (D221) A ball 0.3 m from the world's origin, left 10 µm/s, goes 20 µm in
    2 s, and one turned a radian and left 0.0001 rad/s turns 0.0002 rad,
    each within a millionth of it. (The double pendulum that stood here is
    criterion 27's.)
64. (D223, D224) A disc spinning at 600 rad/s on a pivot of two hinges, its
    axle turned round by its weight for 4 s at the world's four substeps,
    precesses at m g r / (I ω) within 0.4%, nods by 2 m g r I⊥ / (I ω)²
    within 2% in its first second as in its last, and keeps its spin about
    its axle within a ten-millionth.
65. (D224) A tube and a plate with a round hole off its middle have their
    solids' inertia by their closed forms within a millionth, and half a
    ball its centre and its inertia within a ten-thousandth, where their
    triangles' is off by a thousandth and more; a tube hung by its rim
    swings with 2π √(((R² + r²) / 2 + R²) / (g R)) within a ten-thousandth.
66. (D224) A stepper's rotor follows steps that go steadily with no lag, and
    passes the last at a stop by the steps' speed over e times its frequency
    on its magnets' spring: a nozzle at 125 mm/s draws its path's corners
    within 0.025 mm, and each point within as much of the way between them.
67. (D224) The step's error falls with the step by its order. At steps of 2,
    1, and 0.5 ms a pendulum's period and energy, a free top's turn and
    angular momentum, and a spring's period each fall by 3.5 to 4.8 times
    from one step to the next, and at 1 ms are within 2e-6, 5e-6, 2e-6,
    1e-6, and 6e-5; a body falls its way within 1e-12 at each; a ball that
    rolls down 10 degrees is short of 5/7 g sin θ t² / 2 by 4/7 of half its
    depth in the floor over its radius, within a tenth of that, the same at
    each step.
68. (D224) In nine scenes that nothing drives (a box dropped askew, a ball
    down a ramp onto a floor, a cylinder down half a degree, a block down 30
    degrees, a tower of five that falls, a pile of twelve, a double
    pendulum, a mass on a damped spring and on one without damping), what
    moves never holds more energy than at its start by more than a millionth
    of the most kinetic energy it reaches (2e-4 for the spring without
    damping), never rises from a low by more than a hundredth of it, and no
    work comes from outside; the box, the tower, and the pile end with less
    than 1e-20 J. Six balls and boxes that meet with no gravity keep their
    momentum within 1e-12 of it and their angular momentum within 1%
    ([limits](#limits)).
69. (D224) A parcel of 100 g that a belt presses on a stop of no friction
    presses it with μ m g, 0.4905 N, within 0.1% while the belt slides, and
    once the belt stands at its end keeps more than 0.9 of it, the same
    within 0.1% from 0.5 s to 3 s.
70. (D224) A mass that a motor holds to a place that moves steadily is on it
    within 1e-12 m at each step; as the place stops it passes it a
    millisecond later by v t e^(−ω t), and by more than that by 3.14, 0.83,
    and 0.21 µm at 4, 16, and 64 substeps, a quarter each time within a
    fifth.
71. (D225) A ball on a floor, both with their elastic figures, stays on a
    slope below μ = (6/π²) tan δ a / R, a = (3 N R / (4 E*))^(1/3): on 0.95
    μ it settles within 1e-4 mm, and from its first half second on moves
    less than 1e-9 mm and turns slower than 1e-9 rad/s. On 1.05, 2, and 10
    times μ it turns after 2 s as 5/7 g (sin θ − μ cos θ) over its radius
    gives, within 1%, 0.1%, and 0.05%.
72. (D225) A cylinder on its side does the same with μ = (8/(3π)) tan δ a /
    R, a = (4 N R / (π E* L))^(1/2), and 2/3 g (sin θ − μ cos θ), within the
    same.
73. (D225) μ grows with the load: a ball of eight times the mass and a
    cylinder of four times the mass have twice the μ, and stay on a slope of
    1.5 times the lighter one's μ, down which the lighter rolls by its law
    within 0.2%.
74. (D225) Two materials that both give lose each by its share of the give,
    0.214 for the tests' two, and a ball on them stays below that μ and
    rolls above it within 0.1%. A ball on a ball of four times its radius
    has a μ less by the cube root of 0.8, and a cylinder along one of four
    times its radius by the square root: each stays on a flat and rolls off
    the round one on a slope between the two, and stays on the round one
    below its own.
75. (D225) Where either body has no figures, where neither loses, or where
    the floor touches by its triangles, a ball rolls with 5/7 g sin θ within
    0.1%, as before. A ball with the figures read for hard steel (200,
    0.303, 0.003) on a floor with the same has μ = 0.0018 a / R, 5.1e-6 at
    10 mm radius, and a ball with those read for glass (70, 0.2, 0.0013) on
    that floor the μ of the two together: each stays on 0.9 μ and rolls on
    three times μ within 0.2%; a ball that gives none rolls on that floor
    with nothing against it. `elastic` is read with its three figures, and a
    figure out of its range, one missing, and an `elastic` that is no object
    are errors at their places.
76. (D225) A ball that rolls off a ramp of 2° onto a level floor lies still
    v² / (2 · 5/7 μ g) from where it had the speed v, within 0.2%, and its
    energy never rises again by more than a hundredth of the most kinetic
    energy it has.
77. (D225) A ball and a cylinder on a plate that itself lies free, all with
    their elastic figures, in the plate's middle and off it, go less than
    1e-9 mm from the first second to the fifth and move slower than 1e-9
    mm/s.
78. (D226) A cylinder laid along a larger one, the two just touching, is
    pressed along the line between their axes from its first step: in each
    of its first five steps its two ends have gone less than 1e-9 mm aside
    and along, and have sunk alike, by less than 0.001 mm.
79. (D227) A world file's `material` is an error at the field, which says
    that no table of materials is read and that the object gives its `mass`
    or `density`, its `friction`, and its `elastic`. In a run, one note
    names the objects that touched something with no `friction` given and
    says the 0.5 their surfaces took, and one names the balls and cylinders
    that touched something where one of the two gave no `elastic`. A run
    whose touching objects all give theirs has neither note, and an object
    that touches nothing is in neither.
80. (D228) A moving solid that is not convex touches by convex pieces cut by
    its own faces. A cap of 18.5 by 18.5 by 7.4 mm with walls of 1.2, open
    below, is five pieces, its top and its four walls; let go 1 mm above a
    block that stands 0.25 mm within its skirt on every side, it falls 7.2
    mm, within 0.02, until its top lies on the block. A tray holds a weight
    that lies on its floor, the two touch, and no note says that their
    shapes lie in each other. A tube of 32 flat sides is 32 pieces, none of
    which reaches into its bore. A moving plate of two round holes is cut,
    and a pin that stands in one of them touches nothing. One of nine holes,
    of more than 64 pieces, touches by its hull: a note names it once it
    touched something, and not where it touched nothing; a peg that stands
    in one of its holes is kept apart from it, which a note says. Several
    bodies that weigh as water are said in one note, each with its grams,
    eight named at most, and their sum.
81. (D229) A moving solid stands on the whole of a face of more than four
    corners. One whose ends are drawn with 64 flats, and a prism of six
    sides, each put on a level table: after 5 s each is within 0.002 mm of
    where it was put, having gone less than 0.01 mm; the prism in the
    table's very middle touches it, and no note says they share space. With
    its middle 1 mm within the table's edge each stays within 0.01 mm, and
    with it 1 mm beyond each falls. With a friction of 0.5 each holds within
    0.01 mm for 5 s on a slope of 20 degrees, and on one of 30 goes g (sin
    30 − 0.5 cos 30) t² / 2, 29.56 mm in 0.3 s, within 0.5%, straight down
    the slope.
82. (D230) The scenes of the numbers 1 to 60, each run as it is written and
    said in every other way its solids allow ([one scene said in several
    ways](#one-scene-said-in-several-ways)): every body is where its law
    puts it and where it went as written, within 0.05 mm, twice what its
    contacts give, and a hundredth of how far it went, but for the
    differences the check names as known limits.
83. (D230) A tube of 29 mm across and 28 high with a bore of 7 mm radius,
    its middle 1 mm past a table's edge, falls from the table within 0.6 s;
    1 mm within the edge it stays within 0.01 mm.
84. (D230) A tube of 18 mm across and 11 high with a bore of 4 mm radius,
    let go flat 3 mm above a table, is 3 mm lower a second later within 0.01
    mm and no more than 0.01 mm to the side.
85. (D230) A box of 12 by 31 mm, 4.5 or 20 mm high, turned 0, 30, or 90
    degrees, on a slope of 39 degrees down a direction 75 degrees from x
    with a mean friction of 0.475, is where Coulomb's law puts it after 0.3
    s, 114.8 mm down the slope, within 0.05 mm.
86. (D231) On a slope of 30 degrees with a friction of 0.3, a box of 30 by
    24 by 4 mm, a prism of six sides, and a plate with a round hole, each 45
    mm before the line where two tables that are objects of their own meet
    flush, are 105.997 mm on after 0.3 s, as Coulomb's law takes them over
    one table, within 0.01 mm and no more to the side. The box is so over a
    gap of 0.2 mm and of 1 mm between the tables, and goes as far or up to
    0.1 mm farther onto a table 0.05 mm lower.
87. (D231) The plate with a hole is so over the line where the two boxes of
    one table meet.
88. (D231) The box stops with its front at a table 0.01 mm or 0.5 mm higher
    than its own, at a wall that stands on its table, and at a curb of 0.1
    mm: it went 45 mm within 0.01, and the report gives its contact with
    what stopped it.
89. (D233) An arm level on a hinge without ends and of no friction falls
    under its weight in 0.1 s by some tens of degrees, as one of a friction
    of a thousand-millionth of a newton-metre does; and the reader keeps the
    friction of 0 as the joint's.
90. (D236) A typical micro servo lifts on 5 V an arm of 500 g at 30 mm that
    it cannot lift on 3.3 V, its torque in proportion to its supply; pushed
    into its joint's end it draws its supply over its winding and its
    electronics' 5 mA; behind a supply of 4 ohms it draws 5 V over its
    winding and those 4 ohms, and no longer lifts the arm the ideal 5 V
    lifts.
91. (D237) A servo told past the end of a joint that moves no body, its
    gears' friction solved with the joint, pushes into the end and stands
    at it: the run gives the end in the joint's `ends` when it comes there,
    and the finding `stalled` says the end holds it.
92. (D238, D239) A typical stepper at an eighth, its steps from none to 500
    rpm in 0.5 s, turns a disc on a hinge whose bearing holds 0.2 N·m. On
    24 V, whose current its coils keep to 700 rpm, its shaft turns six and a
    quarter turns, every step, and its supply gives over the second what its
    coils lose and the bearing's work, within 1%. On 12 V it loses its steps
    once its coils' torque at its speed falls short of the bearing's, some
    430 rpm, and the run says `lost steps` within 0.05 s of then.
93. (D252) A drive's `thread` is read by its standard: `Tr8x2` has a pitch
    of 2 mm, a pitch diameter of 7 mm, and a flank of 15 degrees; `M8` and
    `M10x1` are metric, of 30; a lead that is no whole number of pitches, a
    size of no standard, a nut that is its screw, and an object the file
    lacks are errors at the thread.
94. (D252) A carriage of 3.5 kg on an upright Tr8x2 of μ 0.15, which locks
    itself, stands within 0.001 mm for 1 s with nothing turning its screw;
    on a Tr8x8 it falls as (m + J k² / η') a = −F within 1%; a rotor's
    friction holds the Tr8x8 where it is 1.03 times the torque its load
    turns the screw back with, and 0.9 times lets it fall as (m + J k² /
    η') a = k T_r / η' − F within 1%.
95. (D252) On both screws a torque 0.98 times Shigley's torque to raise the
    load leaves the carriage standing and 1.1 times raises it as (m + η J
    k²) a = η k T − F within 1%; on the Tr8x2, 0.95 times the torque to
    lower it leaves it standing, and 1.2 times lowers it; a carriage of 100
    kg there, through the thread heavier than the typical stepper's rotor (m
    q > J k², more than 76 kg), turned down with 0.9 times the torque to
    lower it, stands within 0.001 mm. A motor's spring
    of 14 N·m a radian that carries the carriage at 10 mm/s gives Shigley's
    torque to raise it within 2%, and down, on the Tr8x2, where its rotor
    through the thread is heavier than the carriage, the torque to lower it,
    and on the Tr8x8 the torque its load turns the screw back with, within
    2%.
96. (D253) The typical stepper, its coils off, on an upright slide of 8 mm
    a turn of no friction but the slide's own 0.1 N: a carriage of 1 kg sinks
    to where its magnets meet its load, 3.844 µm, within what the slide's
    friction holds; one of 2 kg falls, and over its fall its rotor, the
    carriage, and the friction take what it gives up less no more than 1.1
    times the 2 detent / steps its magnets hold between their places, and
    never more than it gives up. On a Tr8x8 of μ
    0.15 (D252) whose driver is disabled, a carriage of 2 kg sinks past where
    the magnets meet its load and stands no lower than where they took all
    it gave; one of 5 kg falls more than 5 mm in 0.3 s; on a Tr8x2, 5 kg
    stands within 0.001 mm.
97. (D253) A disc on an upright hinge whose bearing holds 0.002 N·m, that
    its stepper's coils hold at 3 eighths of a full step and then let go,
    goes back to its place within asin(0.002 / 0.022) / 200 radians, and
    one let go at 5 eighths goes on to the next place, a full step on; a
    rotor of 0.5 g·cm² that moves nothing goes back to its place within 1%
    of a full step. A frictionless rotor of 54 g·cm² and one of 540 g·cm²,
    spun to 150 turns a minute and let go, go at the mean speed of their
    energy within 0.1% over 2 s and never faster; one of 54 g·cm² let go at
    a top between two places at 61 turns a minute, its energy twice the
    barrier, turns on at the mean speed of that energy within 0.5%, 81.7
    turns a minute, and with 0.002 N·m of friction from 150 turns a minute
    it turns (E − B) / 0.002 radians, within a full step, and stops; at 30
    turns a minute the 54 g·cm² one swings in its hollow and its energy, J
    ω² / 2 − (detent / steps) cos(steps x), never grows. A rotor of 0.5 g·cm² under a load of 0.01
    N·m stands where the sine meets it, within 2%, and one of 0.03 N·m
    turns it on.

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
- Node tests of an object's own figures, of what stands in for those not
  given, and of the body of a board's part
  (`basehalfWorldOwnFigures.test.ts`): criteria 22 and 23 (D196) and 79
  (D227).
- Node tests of the bodies of a run (`basehalfWorldBodies.test.ts`): criteria
  14 to 18 and 21; of the actuators under physics
  (`basehalfWorldPhysicsRun.test.ts`, `basehalfWorldRun.test.ts`): criteria
  19 to 21 (D195).
- Node tests of the laws (`basehalfWorldLaws.test.ts`): criteria 24 to 29,
  the scenes that a push of one step sets going built on the solver, the
  others world files run through the command or the physics of a run; the
  reader's tests of two coefficients, pins, and springs
  (`basehalfWorldRunFile.test.ts`); the speed of criterion 30 measured
  before and after (D197).
- Node tests of convex pieces and gears: criterion 31 in
  `basehalfWorldPhysics.test.ts` and criterion 32 in
  `basehalfWorldGears.test.ts` (D199), each failing with the solver in
  metres; criterion 33 in `basehalfWorldGears.test.ts` (D200), which reads
  0.085 N·m, 70% over, with D198's rotor of 5e-6 kg·m².
- Rapier's build (D201): criterion 34 by building twice and comparing the
  module's hash with the record's; criterion 35 once, when BaseHalf's build
  took the place of npm's, by the round's scripts: the reports of the
  requests compared byte for byte, and the tests of worlds, boards, and the
  workbench's node tests run with a recorder in front of each build that
  hashed every call to the solver, its arguments, and its answer; criterion
  36 by the physics' bundle's build, which refuses a package of
  `node_modules` in the bundle and copies the notices.
- Contact surfaces (D205): criteria 37 and 38 in
  `basehalfWorldPhysicsRun.test.ts` (a belt that carries a light box and a
  heavy one, a box held by a stop on a belt of two coefficients, a belt and
  its roller) and `basehalfWorldBodies.test.ts` (a belt's side); criterion
  39 in `basehalfWorldLaws.test.ts` and `basehalfWorldOwnFigures.test.ts`;
  criterion 40 by the round's script, which compares the reports byte for
  byte, and by `basehalfWorldSorterRunning.test.ts` and the tests of the
  same report twice; criterion 41 by the round's script, before and after
  in turn.
- Links on upright hinges (D218): criterion 57 in
  `basehalfWorldChainHolds.test.ts`.
- A body at rest (D219 to D222): criteria 58, 61, and 62 in
  `basehalfWorldAtRest.test.ts`; the slopes of criterion 61 in
  `basehalfWorldLaws.test.ts` and its wheel in
  `basehalfWorldBodies.test.ts`.
- A body weighs by its solid (D220): criteria 59 and 60 in
  `basehalfWorldSolidMass.test.ts`, the window's build in
  `basehalfWorldWorkerBuilds.test.ts`, and a motor between two loose
  bodies, its wheel a cylinder by its formula, in
  `basehalfWorldPhysicsStable.test.ts`.
- Double precision and the inertia at each substep (D221, D223): criteria
  63 and 64 in `basehalfWorldLaws.test.ts` (a slow body; a disc on a
  pivot), and criterion 27's double pendulum there. The figures of single
  precision and of the solver before each patch were measured by the round's
  scripts, the same scenes run on a bundle of each solver in turn.
- The substep from either end (D224): criteria 27, 57, and 64 at the world's
  four substeps in `basehalfWorldLaws.test.ts` and
  `basehalfWorldChainHolds.test.ts`; criterion 65 in
  `basehalfWorldSolidMass.test.ts`; criterion 66 by the tolerance of a
  trail's path in the tests of a printer's runs (`TRAIL_WITHIN` of
  `basehalfWorldTestPhysics.ts`); criteria 67 to 70 in
  `basehalfWorldInvariants.test.ts`, its scenes built on the solver alone or
  world files run through the physics of a run. The figures before the patch
  were measured by the round's probes, the same scenes on a bundle of the
  solver before it.
- Rolling resistance, and shapes that just touch (D225, D226): criteria 71
  to 77 in `basehalfWorldRollingResistance.test.ts`, each scene a world file
  run through the physics of a run, a slope by the world's gravity turned,
  its figures worked out by hand in the test from the law; the reader of
  `elastic` in `basehalfWorldRunFile.test.ts`; criterion 78 in
  `basehalfWorldAtRest.test.ts`. The figures before each patch were measured
  by the round's probes, the same scenes on a bundle of the solver before
  it.
- A face of more than four corners, and a first contact (D229): criterion
  81 in `basehalfWorldStandingFaces.test.ts`, each scene a world run
  through the command. What the first four corners did was measured on the
  solver before the twelfth patch, the same scenes: the round wandered 28 mm
  in 5 s, slid 42 mm in 5 s on the slope of 20 degrees, and fell with its
  middle 1 mm within the edge; the prism fell through the table from its
  middle.
- One scene said in several ways (D230): criteria 82 to 85 in
  `basehalfWorldSameScene.test.ts`, with the scenes and the ways in
  `basehalfWorldSameScene.ts` beside it.
- The line where two tables meet (D231): criteria 86 to 88 in
  `basehalfWorldSeams.test.ts`; the table as two objects is one of the ways
  of criterion 82.
- A joint without ends and of no friction (D233): criterion 89 in
  `basehalfWorldJointFriction.test.ts` and `basehalfWorldRunFile.test.ts`.
- The laws of the actuators' electricity: a servo's motor (D236), criterion
  90 in `basehalfWorldServoMotor.test.ts`; a motor at its joint's end
  (D237), criterion 91 in `basehalfWorldRun.test.ts`; a stepper's coils and
  a hinge's turns (D238, D239), criterion 92 in
  `basehalfWorldStepperCoils.test.ts`, each figure worked by hand there.
- The shape a moving solid touches by (D228): criterion 80 in
  `basehalfWorldConvexPieces.test.ts`, the pieces of solids given as
  triangles, and in `basehalfWorldTouchShapes.test.ts`, each scene a world
  run through the command; the note of several that weigh as water in
  `basehalfWorldOwnFigures.test.ts`. What the grid's pieces did before was
  measured on the engine before it: nine caps on slides over housings 0.25
  and 0.5 mm within their skirts stayed down after a press, and came back
  with 0.75 mm.
- A person's hand (D210): criterion 42 in `basehalfWorldHand.test.ts`, each
  scene a world run through the physics of a run, its figures worked by
  hand in the test; criterion 43 in `basehalfWorldHandRunning.test.ts`,
  with firmware built by the Arduino command line.
- Light parts, joint friction, contacts, and a run that leaves physics
  (D209): criteria 44 to 50 and 54 to 56 in
  `basehalfWorldPhysicsStable.test.ts`, the smallest worlds the trials'
  failures came down to and scenes with a closed form, each figure worked by
  hand in the test; the reader of a friction without a range in
  `basehalfWorldRunFile.test.ts`; criterion 51 by the round's script, which
  runs each trial's request through the engine of the trial's own commit and
  through this one; criterion 52 by building twice; criterion 53 by the
  round's script, before and after in turn; the balancing robot of criterion
  56 by the round's script, its run of 10 s with the sixth patch and without
  it.

## Unresolved

The plan of what comes next (D196), in its order: the laws not yet kept
first, each with its test against its closed form, then the mechanisms,
which follow from the laws.

1. **The laws not yet kept**, in the order of [the laws it
   keeps](#the-laws-it-keeps). D197 kept Newton and Euler, joints that do
   not drift, a chain's energy, Coulomb's two coefficients, a four-bar
   linkage, and a spring, and rolling but a cylinder's, which D222 kept;
   left:
   - an Atwood machine, which needs a rope over a pulley;
   - the torque of a gear pair through its teeth at speed (D198 to D200):
     the pair keeps its ratio and its phase, and at 60 rpm its motor gives
     its load's torque over the ratio within 1 to 4%, but at 600 rpm the
     motor gives 12% more at module 1 and 21 times the load's at module 5
     with teeth of no friction ([gears](#gears)). The power goes into the
     contacts Rapier foresees from 0.5 mm apart and holds through the
     step's substeps while the teeth turn on: the coast flanks, closer than
     that, carry force in 24 to 58% of the steps. Since D203 BaseHalf's
     Rapier works a contact of two convex shapes that turned against each
     other out again at each substep (`0002-contacts-at-each-substep.diff`):
     its separation, by parry, as the shapes stand, and for a pair not in
     touch at the step's start parry's normal, parry asked from the normal
     the narrow phase found. The motor then gives 8% more at module 1 and
     3.9 times the load's at module 5 (0.193 N·m against 1.036; with
     steel's friction 0.525 against 2.49), the pair of module 5 11% slower
     to run. Left: the rest of that at module 5. Asked from the direction between the
     shapes' origins, as `parry::query::contact` asks, parry got a cylinder
     in touch along its line wrong in about one query in a hundred, a depth
     too small by up to 0.05 mm or a normal turned by up to 9°, and a wheel
     on 0.5° turned 16° more than it rolled (D203). Before D203, no
     foresight served both:
     at 0.02 mm the motor of module 5 gave 0.11 N·m, but its teeth sank
     0.18 mm in each other and a falling gear of module 1 was thrown off its
     floor; at 0.002 of the length unit, 0.13 N·m, and a gear of module 5
     rolling on its teeth was thrown off. What else would serve: a
     foresight for each pair; or Rapier stepped more than once in the run's
     millisecond (steps of 0.25 and 0.1 ms gave 0.27 and 0.22 N·m at
     0.5 mm before D203), which changes how the run holds forces, contact
     events, placed bodies, and springs across its step. Whether a drawn
     pair takes the place of a drive's `per` in the skill (which says a drawn pair holds its ratio and that a motor's current
     through drawn teeth reads high) is the next round's; until then a
     transmission is a drive's `per`;
   - a motor whose line is steeper than a substep ([limits](#limits),
     D200): its body in contact turns slower than the solver's speed of it;
   - the laws Rapier lacks, as laws and not as one product's design:
     suction, its vacuum times its area while the cup seals; a magnet's pull
     against its distance;
   - Rapier's clamp of a body's turn to π/4 a step, which rapier.js 0.20
     cannot lift for a body: since D201 a change of Rapier's source. (A
     cylinder that rolls on its side and Rapier's single precision, which
     stood here, are done: D222 and D221.)
   - what D220 to D224 found and left ([limits](#limits)): a round body
     without elastic figures that rolls slowly on a body that itself lies
     free, which the contacts' forces solved together and apart from their
     push to depth, as the joints' are since D224, would stop (one with
     figures is held by its rolling resistance: D225); a
     contact's point that goes with the feature that carries it through the
     substeps, by which what a contact turns its two bodies by would cancel
     (their angular momentum changes by 0.5% where they strike); and a
     contact's points, lever arms, and normal, which are the step's start's
     through its substeps but for the convex pairs of D203. (A joint that
     gives under what it holds, and the moments of a solid that is no ball,
     box, or cylinder, which stood here, are done: D224.)
   - rolling resistance, built by D225 in the second form D224 proposed, for
     what it does not reach ([rolling resistance](#rolling-resistance)): a
     ball on a cylinder's side and cylinders across each other, whose patch
     is an ellipse of Hertz's general contact; a rim and an edge; a body
     that touches by a hull, as a wheel with a hub. And a loss that changes
     with the rate, by which a polymer's resistance changes with its speed
     and a body at rest on it creeps (the figures not read for the table's
     materials, which stood here, are no work of the engine's since D227: an
     object gives its own);
   - a chain in reduced coordinates (D201): BaseHalf's Rapier gives a
     multibody's hinge its damping, its motor, and its limits, and a
     multibody chain was measured ([chains](#chains)). It does not keep a
     chain's energy at the world's four substeps, as hoped, and its motor
     holds as a spring softer than its stiffness, not explained. Since D224
     a chain on impulse joints keeps its energy at the world's four
     substeps, and a lone hinge its swing (a pendulum's energy within
     3.1e-6 of m g L over 8 s), so no chain needs to be a multibody. Left,
     of Rapier's multibody alone: why its motor is softer.
2. **The mechanisms, from the laws.** The owner, 2026-11-30: "机械臂、关节链、齿轮啮合、吸盘、夹爪这些应该都是物理引擎要做的事儿吧？只要它符合物理定律，它一定可以啮合的呀".
   - Arms, chains of joints, linkages, cams, and two-finger grippers are the
     physics' own work: bodies on joints and in contact with friction, with
     nothing designed for them. A chain of joints is one multibody.
   - Gears, racks, and toothed pulleys: first pure contact between their
     real teeth, drawn by their standard (module and teeth), with the
     solver's step made small enough to resolve a tooth, its substeps
     measured. Where contact holds the ratio, steadily, at the speeds
     machines use, nothing is added for a mesh. Only where contact is shown
     not to resolve it is a law of the mesh the fallback, stated as an
     approximation: the ratio of the teeth, the torque through it less the
     mesh's friction, its force equal and opposite at the pitch point along
     the line of action, its radial part carried by the bearings.
   - A screw's thread and a belt's teeth: contact is least likely to
     resolve them, and the expected outcome, to be measured, is the law of a
     thread: travel by the lead, and a lead screw that locks itself where
     its friction μ is at least tan λ of its lead angle, as Shigley's
     torque to raise a load, F d/2 (l + π μ d) / (π d − μ l).
   - A gripper by suction or a magnet holds by those laws: a ray along its
     axis finds the body within its reach, a closed grip breaks above the
     force its law gives, and the board drives its pump or its coil.
   - An arm of three or four joints with a suction gripper, driven by a
     small firmware the Arduino command line builds, picks a block from one
     place and puts it in another: the fixture of that round.
3. **The shortcuts of the audit** (D196), each removed once the mechanism
   that replaces it exists:
   - a drive's `per`, a declared transmission: a motor turns its own shaft,
     and beyond it only drawn mechanisms (meshes, links, contact) move
     anything; a gear motor's own gearbox, a servo, and a linear actuator
     stay as their parts are, with their data sheets' figures;
   - a sense by a condition over joints (`"closed": "x <= 0.2"`): a switch
     closes because a body presses its lever with its operating force, the
     `touch` sense, so homing, end stops, and bin switches are contacts; and
     a potentiometer's wiper and an encoder's cycles by the travel and the
     cycles of the part's own data sheet, in place of an expression;
   - `"moves": "placed"`: prescribed motion goes, but for what moves the
     machine from outside, a person's hand and a test fixture's motion, named
     so; an object that touches nothing stays a mark that weighs nothing.
     Since D210 a person's hand is the request's `hand`, a grip of a person's
     force on a joint and a push at a point, so a thumb on a stick or a
     finger on a key needs no placed body and no second board as a rig;
   - fixed only where fastened: an object with no joint stands fixed today,
     as if bolted to the world. The rule is that the world says where a thing
     is fastened (a bench, a floor, a wall), and everything else lies on what
     is under it under gravity, so a machine can slide, rock, or tip over by
     its own motion. It needs every world of the tests and the skill to have
     a fastened ground, and the give of a frame standing on its feet
     measured against the joints' and the sensors' readings: too large for
     D196.

Besides:


- (D195) A block that slides over the seam between two fixed objects
  catches there ([limits](#limits)): BaseHalf's Rapier's hook may change a
  contact's normal since D205, and a rule that takes a foreseen contact on a
  second fixed object's face as one on its top, or contacts that are not
  foreseen, would change it.
- (D195) A finding where a servo's load passes its gears' rating. Its
  current under its load follows its motor since D236.
- (D196) The materials not in the table, and the coefficients no table
  gave, which stood here, are no work of the engine's since D227: it holds
  no table, and an object gives its own figures.

- (D205) A belt whose load reaches its motor a step late, a belt that is no
  actuator's shaft (the second of an actuator or of a joint): a coupling of
  two joints both ways, or a belt of its own body for each joint, would put
  it in the solve.
- (D205) A contact's turn about its normal by its own law: the solver's
  twist friction holds a contact's turn with the friction's coefficient over
  the patch's reach, as before. (A rolling body's resistance, which stood
  here, is by law since D225.)
- (D209, done by D224) A press that stays once what pushed it stops
  ([limits](#limits)): friction is solved in both passes and holds a speed,
  so the depth a push built holds the push, and the conveyor's end switch
  stays closed once the belt stands (`basehalfWorldRunning.test.ts`, its
  conveyor's `times`, 1, as asked). The same test's most current of the
  motor is 0.790 A since D224, where it asked 0.789 A: the shaft's way in a
  step is exact now ([units and the step](#units-and-the-step)), and the
  test asks the new figure. Left of a real contact's give: a friction that
  holds a place along the surface, with a give of its own.
- (D209) The rotor's own angular momentum, a ratio less than its armature's
  and in no body ([limits](#limits)).
- (D209, D224) Rapier's friction of a manifold has an anchor, the place its
  rows of the pass with the push drew the two bodies back to, moved within a
  step by its surfaces' speed from a field it never sets
  (`ContactWithTwistFrictionBuilder::tangent_vel`, always zero). Since D224
  friction is solved in that pass and takes no pull to the anchor, so
  nothing reads it; a friction that holds a place, as above, must set it.
