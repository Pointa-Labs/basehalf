# Worlds

Status: Draft (2026-11-29; the first part: the world file, the engine that
builds it, the command for agents, the card, and the view; objects that
share space, 2026-11-29; objects from other files, 2026-11-29; both on the
card and in the view, 2026-11-29; changing a world by hand and where
objects share space, in the view, 2026-11-29; a board in a world, in the
engine and the command, 2026-11-29; what lies between the poses of a
`vary`, and the space two bodies share where the kernel's intersection of
them is open, 2026-11-29; every pair that moves searched between the poses,
the part of a board named where it meets another object, and the leads of
a part under the board, 2026-11-29; holes by what goes in them, and screws,
nuts, washers, and standoffs by their standards, 2026-11-29; the kernel's
booleans of two cylinders with parallel axes that cross, 2026-11-29; looking
inside a world, joints moved in the view without writing the file, and what
the checks found along a joint, 2026-11-30; the drives, senses, and controls
of a world that runs, 2026-11-30; a run of the world played in the view, and
the lights of a world, 2026-11-30; an object drawn by the temperature of a
board's body, and trails drawn as they grow, 2026-11-30; an export that
makes its folder, and trails made on an object, 2026-11-30; spur gears and
racks by their standard, 2026-11-30; D214, 2026-12-01: holes and fasteners
of the unified inch threads, the mass of a board object, `on` as a run's
alone, a shared file's joints as sizes, and words of a `set` that lead to
`shared`; D215, 2026-12-03: the two states of the world view, its ground
and axes, near and far, one handle that moves and turns, several objects
selected, and the look at one object)
Decisions: [D161](../decisions.md#d161--a-world-is-a-card-that-opens-into-3d-built-by-basehalfs-own-engine-from-a-file-of-steps-new-2026-11-29),
[D172](../decisions.md#d172--a-vary-works-out-what-lies-between-its-poses-where-the-world-stops-being-ok-and-the-least-gap-along-the-way-new-2026-11-29),
[D176](../decisions.md#d176--a-vary-searches-every-pair-that-moves-a-boards-part-is-named-where-it-meets-another-object-and-a-parts-leads-stand-out-under-the-board-new-2026-11-29),
[D178](../decisions.md#d178--a-hole-is-made-by-what-goes-in-it-and-a-screw-nut-washer-or-standoff-is-an-object-by-its-standard-new-2026-11-29),
[D179](../decisions.md#d179--the-kernel-keeps-the-lines-along-which-two-cylinders-with-parallel-axes-cross-where-a-face-ends-before-its-surface-does-new-2026-11-29),
[D181](../decisions.md#d181--a-person-looks-inside-a-world-moves-its-joints-without-writing-the-file-and-sees-on-the-joint-what-the-checks-found-along-the-way-new-2026-11-30),
[D182](../decisions.md#d182--a-world-runs-its-boards-firmware-and-the-actuators-on-them-move-its-joints-which-the-boards-sense-back-new-2026-11-30),
[D184](../decisions.md#d184--the-world-view-plays-a-running-world-its-bodies-posed-from-the-joints-in-each-frame-its-controls-pressed-with-the-pointer-and-its-boards-lights-lit-and-serial-text-read-and-answered-new-2026-11-30),
[D189](../decisions.md#d189--the-world-view-shows-a-running-worlds-heated-bodies-draws-its-trails-as-they-grow-and-sends-text-to-every-serial-port-new-2026-11-30),
[D190](../decisions.md#d190--a-trail-is-made-on-the-object-that-moves-under-it-at-any-speed-of-its-feed-several-to-an-object-and-a-board-is-sent-its-lines-one-at-a-time-after-each-answer-new-2026-11-30),
[D198](../decisions.md#d198--a-gear-is-an-object-by-its-standard-and-a-body-that-touches-by-its-teeth-and-a-pair-through-its-teeth-in-contact-is-measured-and-not-yet-kept-new-2026-11-30),
[D214](../decisions.md#d214--a-picture-of-a-running-world-shows-what-the-run-made-and-the-skill-says-what-the-first-benchmarks-agents-had-to-find-out-new-2026-12-01),
[D215](../decisions.md#d215--the-world-view-has-two-states-arrange-and-run-shows-the-ground-the-axes-and-near-and-far-and-one-handle-moves-and-turns-what-is-selected-new-2026-12-03)
Related: [the items a canvas shows](canvas-items.md),
[canvas card placement](canvas-card-placement.md) (the size of a card),
[opening and closing Card Detail](card-detail-opening.md),
[the selection agents can see](selection-for-agents.md),
[agent skill](agent-skill.md), [exact undo](exact-undo.md),
[each part zooms by itself](zoom.md), [light and dark](light-and-dark.md),
[dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md),
[code organization](../harness/code-organization.md),
[running a world](world-running.md)

## The rule

**A world is a card that opens into 3D.** Its file is a list of steps in
plain text: make a box, round these edges, hollow it, cut this opening.
BaseHalf's own engine builds the solids from the steps, exactly, and shows
them. An agent writes the file as it writes a note, a person changes the same
file by working in the world, and the engine builds for both from the same
steps.

**The engine is one set of operations.** A step in the file, an action of a
hand in the world, and the command an agent runs to check its work are the
same operations of the same engine. BaseHalf adds no second description of a
shape beside them.

**The canvas stays flat.** A world is a place a card opens into, as a note is
a page a card opens into. Schematics, drawings, lists of parts, and notes are
cards of the folder's canvas beside the world's card.

## Problem

The owner wants a product made of hardware to be as easy to make as software
has become with agents: say what should change, see it change, and repeat,
until the parts can be bought and made. An agent that writes code has text
sources, an answer within seconds, checks that run, and a history. For a
shape it has none of them in BaseHalf:

- Measured on 2026-11-22 on main: a file of a 3D model is a grey file card.
  BaseHalf has no code that reads one.
- An agent can make a shape only by driving another program that the user
  installed, and BaseHalf shows nothing of it until a file is exported.
- A person who points at a hole and says "make this bigger" points at
  nothing an agent can read.

Measured on 2026-11-29 on one machine: three exact geometry kernels under
permissive licences each built the lower shell of a small desk device in
nine steps (a box, two sets of rounded edges, a 2 mm shell, four posts, four
blind holes, an obround opening, four vent holes, four rounded feet) to
within 0.0003 mm³ of the volume an established kernel computes (34,004.5656
mm³, 63 faces), in 93 ms, 281 ms, and about 1.4 s. So an engine of
BaseHalf's own does not need a kernel written from nothing, and none that
BaseHalf's [dependency policy](../dependency-policy.md) refuses.

## Goals

- A shape is a text file an agent can write, read, and change with the tools
  it has for any file, and that git compares line by line.
- The same file opens as a world a person can turn, look into, and point in.
- What a person selects in a world is what an agent can see, as everywhere
  in BaseHalf.
- An agent can check what it built without the window: whether every step
  built, how large the result is, and what it looks like.
- Geometry is exact (planes, cylinders, cones, spheres, tori, and NURBS
  between them), so that a part can later be written for machining as well
  as for printing: a mesh can be made from exact geometry, and not the
  other way.
- The engine is BaseHalf's own to change: every part of it is under a
  licence the dependency policy allows, and its sources build from the
  repository.

## Non-goals

These are meant, and each needs its own part of this specification before
it is built. Until then the engine does not have them:

- Adding to a world by hand ([changing a world by
  hand](#changing-a-world-by-hand) says what a hand does).
- Joints between the objects of a world beyond a turn about a line and a
  move ([parts that move](#parts-that-move)), and motion that is played.
- Files brought into a world: exact files of other programs, and meshes.
- [Sizes that files share](#sizes-that-files-share), which is specified
  and not built.
- Checks between objects beyond [shared space](#objects-that-share-space)
  and [how near they come](#how-near-objects-come): wall thickness.
- What a world's run does beyond [running a world](world-running.md)
  (D182), which has its own non-goals. The world view plays a run of the
  boards a world holds ([running a world, "A run in the world
  view"](world-running.md#a-run-in-the-world-view), D184); the board itself
  is [a board in a world](#a-board-in-a-world).

Never meant:

- A 3D canvas. Cards are not placed in space.
- Drawing tools for building a part from nothing by hand: sketching with
  constraints, sculpting, editing vertices. A person changes what is there
  and says what is to be made.
- A model that answers requests. The agent is the one in the Agent Area.

## Terms

- **World file**: a file whose name ends in `.world.json`.
- **Object**: one named thing in a world. Its **body** is the solid the
  engine built for it.
- **Step**: one operation in an object's list, with a name of its own in
  that object.
- **Face name**: the name of a face of a body, made of the name of the step
  that made the face and of what the face is in that step.
- **Engine**: the geometry kernel, compiled to WebAssembly, and BaseHalf's
  code that reads a world file and builds its bodies with the kernel.
- **Report**: what the engine says about a world it built: for each object
  whether each step built, and the measures of the body.

Lengths are millimetres and angles are degrees, everywhere, with no field
that changes it. `x` is to the right, `y` away from the viewer, and `z` up.

## The world file

A world file is JSON. BaseHalf reads comments (`//` and `/* */`) and a comma
after the last entry, so that an agent or a person can annotate a step; what
BaseHalf writes into the file is strict JSON, and it changes only the values
it means to change.

```json
{
  "world": 1,
  "parameters": { "wall": 2, "length": 100 },
  "objects": [
    {
      "name": "shell",
      "color": "#d9dde2",
      "steps": [
        { "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] },
        { "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },
        { "name": "rim", "do": "fillet", "edges": { "around": "body.-z" }, "radius": 3 },
        { "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] },
        { "name": "post", "do": "cylinder", "from": [40, 25, "wall"], "to": [40, 25, 22], "radius": 3.5,
          "copies": [[-80, 0, 0], [0, -50, 0], [-80, -50, 0]] },
        { "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": [44, 0, 12],
          "profile": { "slot": [9, 3.4] }, "span": [0, 12] }
      ]
    }
  ]
}
```

- `world` is the version of the format, `1`. A file with a larger number
  was written for a later BaseHalf: it shows as a world that cannot be built
  here, and BaseHalf changes nothing in it.
- `parameters` names numbers. Every number of the file may be written as a
  number or as an expression in a string: parameters, numbers, `+ - * /`,
  parentheses, and `min`, `max`, `abs`, `sqrt`, `sin`, `cos`, `tan` (of
  degrees), and `pi`. A parameter may use parameters named before it.
- A parameter may be written `{ "value": 0, "range": [0, 120] }`: its value
  is `value`, a number or an expression, and `range` is the lowest and the
  highest value it is meant to take, the lowest first, each a number or an
  expression of the parameters named before it. A parameter with a range is
  a joint, one that moves parts ([joints in the view](#joints-in-the-view)),
  and `vary` takes its range ([parts that move](#parts-that-move)). The value
  lies within its range, both ends with it. A `range` that is not two
  values, the lowest first and the two not the same, a value outside its
  range, a missing `value`, and another field are errors of the file at
  their place, in words that say what is written there; the error of a value
  outside its range says the value and the range.
- `objects` is the list of objects, drawn and reported in this order. Names
  are unique in the file; a name is letters, digits, `-`, and `_`, starting
  with a letter.
- An object has `name` and `steps`, and may have `color` (`#rrggbb`), `at`
  (a point its body is moved to, by default `[0, 0, 0]`), and `rotate`
  (turns about the fixed axes `x`, then `y`, then `z`, about the origin,
  before the move; a turn is counter to the clock for an eye at the axis's
  own end that looks back to the origin, so a turn of 90 about `x` takes
  `y` to `z`).
- `drives`, `senses`, `controls`, `lights`, `heats`, and `displays` are the
  run of the boards a world holds: which motor, stepper, or servo moves which joint,
  which switch, potentiometer, or encoder the joints set, which object is a
  button that presses a board's button or a key that turns it over at each
  press (D187), which object is a lamp that a
  board's light lights ([running a world](world-running.md#drives)),
  which object shows how hot a body of a board is
  ([running a world](world-running.md#heats), D189), and which face of an
  object shows a board's display
  ([running a world](world-running.md#displays), D207). `trails` say which
  point of which object leaves a trail while the world runs, while what,
  on which object, by which name, and in which colour the view draws it
  ([running a world](world-running.md#trails), D185, D190). `check`, `picture`,
  and `export` read them and leave them out.

### Steps that make a shape

Each makes a solid and joins it to the object's body by its `mode`: `add`
(the default) unites them, `cut` takes the solid out of the body, and `keep`
keeps what both hold. The first step of an object makes its body and has no
mode but `add`.

| `do` | Fields | Faces |
| --- | --- | --- |
| `box` | `from`, `to`: two opposite corners | `-x`, `+x`, `-y`, `+y`, `-z`, `+z` |
| `cylinder` | `from`, `to`: the ends of its axis; `radius` | `side`, `from`, `to` |
| `cone` | `from`, `to`; `radius`: at `from` and at `to`, `[r1, r2]`, one of which may be 0 | `side`, `from`, `to` |
| `sphere` | `center`, `radius` | `face` |
| `torus` | `center`, `axis`, `radius` of the ring, `tube` | `face` |
| `extrude` | `plane`, `at`, `profile`, `span` | `start`, `end`, and the profile's sides |
| `revolve` | `plane`, `at`, `profile`, `axis`, `angle` (by default 360) | `start`, `end` (when less than 360), and the profile's sides |
| `hole` | `from`, `to`: where it begins and where it ends; `radius`, or what goes in it ([holes by what goes in them](#holes-by-what-goes-in-them)); and may have `through`, `sink`, `counterbore` | `side`, `floor`, `sink`, `counterbore`, `shoulder` |

- A `hole` is taken out of the body, so it has no `mode` and is not an
  object's first step. It is round about the line from `from`, a point of
  the body's surface, to `to`, its bottom (`floor`). With `"through": true`
  it goes on through whatever is beyond `to`, and has no floor. `"sink":
  { "radius": 4.5 }` widens its mouth to that radius by a cone for the head
  of a countersunk screw, whose sides stand at `"angle": 90` to each other
  unless another angle is given (`sink`). `"counterbore": { "radius": 4,
  "depth": 3 }` widens it by a flat-bottomed bore for a screw's head or a
  nut (`counterbore`, and its flat ring `shoulder`). A hole has one of the
  two or neither. The solid that is taken out begins a hundredth of a
  millimetre before `from`, so that no face of it lies in the face it
  starts on. `copies` make the hole again, as they do every solid.
- A `plane` is `xy`, `yz`, or `zx`, or `{ "normal": [..], "right": [..] }`,
  or the plane of a flat face of the body, `{ "on": "body.+z" }`.
  The profile is drawn in the plane's two directions `u` and `v`, and the
  plane's normal is `u × v`: `xy` is `u = x`, `v = y`, normal `z`; `yz` is
  `u = y`, `v = z`, normal `x`; `zx` is `u = z`, `v = x`, normal `y`. `at`
  is the point of the world where the profile's own origin lies.
- A plane `on` a face lies in that face wherever the steps before put it,
  so that what is drawn on the top of a box stays on its top when the box
  grows. Its normal is the direction out of the body: a `span` of `[0, 5]`
  builds 5 out of the face, and `[-5, 0]` goes 5 into it. Its `u` is `x`
  laid into the plane, or `y` where the face looks along `x`, or `right`
  when the plane gives one. `at` is a point of the world, and the
  profile's origin is the point of the plane straight under or over it. A
  face that is not flat takes no profile, and the step fails in words.
- A `profile` is one closed outline: `{ "rect": [w, h] }`,
  `{ "circle": r }`, `{ "slot": [length, width] }` (a rectangle with round
  ends, long in `u`; the length is over the round ends), `{ "polygon": [[u, v], ...] }`, or
  `{ "regular": n, "across": d }`, the polygon of `n` equal sides that is
  `d` wide from one side to the side opposite, as a nut is measured (with
  an odd number of sides, from a side to the corner opposite), or with
  `"radius": r` in place of `across`, `r` from its middle to a corner; its
  first side is the lowest and lies along `u`. Or it is
  `{ "path": [[u, v], [u, v], { "through": [u, v], "to": [u, v] }, ...] }`,
  an outline of lines and arcs: it begins at its first point; a point
  draws a line to it; `through` and `to` draw the arc of a circle from
  where the outline is, through the one point, to the other. It closes
  with a line back to its beginning, unless it ends there. Each line and
  each arc is a side, named in order. A `path` has no `center` and no
  `round`: it is where its points are, and an arc is its rounding. A step
  makes at most 400 copies. `center` moves
  a profile in the plane, `round` rounds the corners of a `rect`, a
  `polygon`, or a `regular`. Its sides are named `side.1`, `side.2`, and
  so on in the order they are given (a `rect`: `-v`, `+u`, `+v`, `-u`; a
  `circle`: `side`; a `regular`: from the lowest side, counter to the
  clock).
- `span` is `[a, b]`: the solid lies between the distances `a` and `b` from
  the plane, along its normal.
- `axis` of a `revolve` is `u` or `v`, the line of the plane through `at`
  that the profile turns about; the profile lies on one side of it.
- `copies` makes the same solid again and joins every one by the step's
  mode. It is a list of offsets, each of which moves one copy; or a row,
  `{ "count": 4, "step": [10, 0, 0] }`, `count` solids in all, each moved
  by `step` from the one before; or a ring,
  `{ "count": 12, "around": "z", "at": [0, 0, 0] }`, `count` solids in all,
  turned evenly about the line through `at` (by default the origin) along
  `around` (`x`, `y`, `z`, or a direction). A ring fills a whole turn, or
  with `"angle": 90` only that much, its last solid turned by the whole
  angle. Or it is a mirror, `{ "mirror": "x", "at": [0, 0, 0] }`: one copy,
  the solid as a mirror shows it that stands at `at` and looks along `x`
  (`x`, `y`, or `z`); with a list of two or three axes, every copy those
  mirrors make together, three of two mirrors and seven of three, so that
  one post in a corner and `"mirror": ["x", "y"]` are the four posts of a
  box. The faces of a copy have the names of the first with the copy's
  number after the step's name: `post#2.side`; in a mirrored copy a name
  means the face that is the mirror image of the first's.

### Holes by what goes in them

A hole is made for a screw, a thread, or an insert, and a standard gives
its size. A hole may say what goes in it in place of its radius, and it gets
the size.

```json
{ "name": "mount", "do": "hole", "from": [12, 8, 6], "to": [12, 8, 0], "through": true,
  "clearance": "M3", "counterbore": "ISO 4762" }
```

- A hole has its size as `radius`, or by one of these four, each a metric
  thread of the coarse pitch: `M1.6`, `M2`, `M2.5`, `M3`, `M4`, `M5`, `M6`,
  or `M8`.
  - `clearance`: the hole a screw of that thread passes through, of ISO 273,
    in the series that `series` names: `fine`, `medium`, or `coarse`, and
    `medium` where it is left out.
  - `tap`: the hole a thread is cut in with a tap: the usual tap drill, the
    thread's diameter less its pitch to a drill of the usual sizes, so 6.8
    for M8.
  - `pilot`: the hole in plastic in which a screw forms its own thread, a
    thread-forming screw for plastics or a metric screw driven into a
    printed part: 0.8 of the thread's diameter, a maker's recommendation for
    a stiff plastic.
  - `insert`: the hole of a heat-set insert of that thread, by a maker's
    recommendation. `"insert": "M3x4"` says the insert's length; `"M3"`
    takes the length of the table. The hole is at least as deep as its
    insert, from `from` to `to`: a shallower one is an error of the file at
    its `to` that says both depths.
- With `clearance`, `"counterbore": "ISO 4762"` is the wide bore for the
  head of a socket head cap screw of that thread, and `"sink": "ISO 10642"`
  the cone for the head of a countersunk screw, of the sizes of the table
  below. A head by its standard goes with `clearance` alone, since the head
  sits on the part the screw passes through, and a `sink` and a
  `counterbore` by their sizes go with every hole as before. ISO 10642 has
  no countersunk screw below M3: an M2.5 hole with `"sink": "ISO 10642"` is
  an error that says so and how to give a sink its sizes.
- `series` goes with `clearance` alone. A hole has one size: `radius`
  beside one of the four, two of the four, and a hole with none of them are
  errors of the file, and so is a thread that the table does not have.
- A hole by what goes in it is the same solid as a hole of those sizes,
  with the same faces.
- The report gives such a hole, in its step, the sizes it got, in diameters
  as the standards give them:
  `{ "name": "mount", "state": "built", "hole": { "clearance": "M3", "series": "medium", "diameter": 3.4, "counterbore": { "for": "ISO 4762", "diameter": 6.5, "depth": 3.4 } } }`.
  An insert's hole has its `length`, and a sink its `diameter` at the face
  and its `angle`.
- A hole by `tap` or by `pilot` has a thread, and a screw of its thread in
  it is no interference ([a screw in its thread](#a-screw-in-its-thread)).
  A hole by `clearance`, `insert`, or `radius` has none: the screw passes
  through it, or lies in the insert, which is no object.

The figures, in millimetres, and where each is from (D178). The documents
of the standards and of the makers were not at hand when they were written:
each is from what the author knows of the standard or the maker's table, as
D168 wrote the figures of parts without their data sheets, and each is to be
held against its document ([unresolved](#unresolved)).

| Thread | M1.6 | M2 | M2.5 | M3 | M4 | M5 | M6 | M8 | From |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pitch, coarse | 0.35 | 0.4 | 0.45 | 0.5 | 0.7 | 0.8 | 1 | 1.25 | ISO 261, the coarse series |
| `clearance`, `fine` | 1.7 | 2.2 | 2.7 | 3.2 | 4.3 | 5.3 | 6.4 | 8.4 | ISO 273 |
| `clearance`, `medium` | 1.8 | 2.4 | 2.9 | 3.4 | 4.5 | 5.5 | 6.6 | 9 | ISO 273 |
| `clearance`, `coarse` | 2 | 2.6 | 3.1 | 3.6 | 4.8 | 5.8 | 7 | 10 | ISO 273 |
| `tap` | 1.25 | 1.6 | 2.05 | 2.5 | 3.3 | 4.2 | 5 | 6.8 | the diameter less the pitch, to a drill of the usual sizes (6.75 is 6.8): the drill ISO 2306 gives for a thread of class 6H |
| `pilot` | 1.28 | 1.6 | 2 | 2.4 | 3.2 | 4 | 4.8 | 6.4 | 0.8 of the diameter, a maker's recommendation for thread-forming screws in a stiff plastic such as ABS |
| `insert`, the hole | | 3.2 | 3.6 | 4 | 5.6 | 6.4 | 8 | 9.7 | a maker's recommendation for its heat-set inserts for printed parts |
| `insert`, its length | | 3 | 4 | 5.7 | 8.1 | 9.5 | 12.7 | 12.7 | the same maker's inserts |
| `"counterbore": "ISO 4762"`, its diameter | 3.5 | 4.4 | 5.5 | 6.5 | 8 | 10 | 11 | 15 | DIN 974-1, row 1, the heads of ISO 4762 without a washer |
| `"counterbore": "ISO 4762"`, its depth | 2 | 2.4 | 2.9 | 3.4 | 4.4 | 5.4 | 6.4 | 8.6 | the head's height, `k` of ISO 4762, and 0.4, or 0.6 for M8, as the usual tables beside DIN 974-1 give it |
| `"sink": "ISO 10642"`, its diameter at the face | | | | 6.72 | 8.96 | 11.2 | 13.44 | 17.92 | the head's theoretical diameter, `dk` of ISO 10642, at 90 degrees |

- No insert of M1.6 is in the table: such a hole is an error of the file
  that says so and says to give the hole the `radius` of the insert's own
  drawing.
- The counterbore's depth leaves the head of a screw 0.4 mm (0.6 mm for
  M8) below the face, and the countersink's diameter leaves the head flush
  with the face, its top at most at the face: the head of ISO 10642 is its
  theoretical cone, and the head of every screw of the standard lies inside
  it.

#### Inch threads

A thread may also be of the unified inch series of ASME B1.1 (D214), as a
camera's tripod screw is 1/4-20: `#2-56`, `#4-40`, `#6-32`, `#8-32`,
`#10-24`, and `1/4-20` of the coarse series (UNC), and `#10-32` and
`1/4-28` of the fine series (UNF), the two of it in common use. A thread is
written as its size and its threads an inch, a numbered size with `#`.

```json
{ "name": "tripod", "do": "hole", "from": [0, 0, 6], "to": [0, 0, -4], "tap": "1/4-20" }
```

- `clearance`, `tap`, and `pilot` take an inch thread as they take a metric
  one. `clearance` is of ASME B18.2.8, its `series` `fine`, `medium`, and
  `coarse` that standard's close, normal, and loose fits. `tap` is the
  usual tap drill of a thread of 75% of its depth, a number or letter drill,
  `#7` (0.201 in) for 1/4-20. `pilot` is 0.8 of the diameter, as for a
  metric thread. No heat-set insert of an inch thread is in the table:
  `insert` of one is an error that says so.
- With `clearance`, `"counterbore": "socket head"` is the bore for the head
  of a socket head cap screw of ASME B18.3, and `"sink": "flat head"` the
  cone of 82 degrees for the head of its flat countersunk head cap screw,
  from `#4`. A metric thread's heads are named by their ISO standards and an
  inch thread's by these words: `"counterbore": "ISO 4762"` with an inch
  thread, or `"socket head"` with a metric one, is an error that says which
  goes with the thread.
- The report gives the sizes as for a metric thread, in millimetres:
  `"hole": { "tap": "1/4-20", "diameter": 5.1054 }`.

The figures, in inches as the standards give them; the engine holds them in
millimetres, at 25.4 to the inch. They are from public reproductions of the
standards' tables, read on 2026-12-01, each to be held against its document
([unresolved](#unresolved)).

| Thread | #2-56 | #4-40 | #6-32 | #8-32 | #10-24 | #10-32 | 1/4-20 | 1/4-28 | From |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diameter | 0.086 | 0.112 | 0.138 | 0.164 | 0.190 | 0.190 | 0.250 | 0.250 | ASME B1.1, the basic major diameter, 0.060 + 0.013 N for size N |
| Threads an inch | 56 | 40 | 32 | 32 | 24 | 32 | 20 | 28 | ASME B1.1, UNC and UNF |
| `clearance`, `fine` | 0.094 | 0.120 | 0.154 | 0.180 | 0.206 | 0.206 | 0.266 | 0.266 | ASME B18.2.8, close fit |
| `clearance`, `medium` | 0.102 | 0.128 | 0.170 | 0.196 | 0.221 | 0.221 | 0.281 | 0.281 | ASME B18.2.8, normal fit |
| `clearance`, `coarse` | 0.116 | 0.144 | 0.185 | 0.213 | 0.238 | 0.238 | 0.297 | 0.297 | ASME B18.2.8, loose fit |
| `tap` | 0.0700 (#50) | 0.0890 (#43) | 0.1065 (#36) | 0.1360 (#29) | 0.1495 (#25) | 0.1590 (#21) | 0.2010 (#7) | 0.2130 (#3) | the usual tap drill of a thread of 75% of its depth, the diameter less 0.975 over the threads an inch, to the nearest drill |
| `"counterbore": "socket head"`, its diameter | 3/16 | 7/32 | 9/32 | 5/16 | 3/8 | 3/8 | 7/16 | 7/16 | the counterbores of ASME B18.3's socket head cap screws, as Machinery's Handbook gives them |
| `"counterbore": "socket head"`, its depth | 0.086 | 0.112 | 0.138 | 0.164 | 0.190 | 0.190 | 0.250 | 0.250 | the head's height, `H` max of ASME B18.3, as the same table gives it |
| `"sink": "flat head"`, its diameter at the face | | 0.255 | 0.307 | 0.359 | 0.411 | 0.411 | 0.531 | 0.531 | the head's theoretical sharp diameter, `A` max of ASME B18.3, at 82 degrees |

- The counterbore of an inch screw is as deep as its head is high, so the
  head of the tallest screw the standard allows is flush with the face, and
  every other one below it; a metric counterbore leaves 0.4 mm more.

### Steps that change the body

| `do` | Fields | Faces |
| --- | --- | --- |
| `fillet` | `edges`, `radius` | every new face is named by the step alone |
| `chamfer` | `edges`, `distance` | the same |
| `shell` | `wall`, `open`: the faces that are taken away | an inner face is `inside` and then the name of the face it is the inside of: `hollow.inside.body.-z`; the new face around the opening is `hollow.rim` |

### Naming faces and choosing edges

- A face name is `step.face`, such as `body.+z` or `usb.side.2`. A name
  also means every face whose name continues it after a dot: `usb.side` is
  every side of `usb`, and `usb` every face that step made. Where a step has
  copies, a name without a number means the faces of every copy.
- A face that a later step cuts into pieces keeps its name on every piece.
  A face that a later step removes is gone, and a step that names it fails
  with "no face `body.+z` is left".
- Where a step lays a face into the plane of a face that was there, or
  onto its round surface, so that the two are one face of the body, that
  face has both names, and each of them means it: an arm whose side is
  flush with the end of a ring makes one face that is `arm.+y` and
  `ring.to`. The edges around it are then the edges of the whole face, so
  `{ "between": ["arm", "ring.side"] }` finds the rim of the ring's end
  too. To choose less, name the face that is not shared (`arm.+z`), or
  choose the edge by a point with `near`.
- `edges` is one choice or a list of choices, whose edges are taken
  together:
  - `{ "between": ["a", "b"] }`: the edges where a face named `a` meets a
    face named `b`;
  - `{ "around": "a" }`: the edges around the faces named `a`;
  - `{ "along": "z" }`: the straight edges parallel to an axis (`x`, `y`,
    `z`, or a direction), of the whole body or `"of": "a"` faces;
  - `{ "near": [x, y, z] }`: the one edge nearest to a point, which is what
    a click in the world records.
- The line where a round face meets itself, such as the seam of a
  cylinder's side, is no edge of the shape: no choice finds it.
- A choice that finds no edge fails its step and says which choice.
- When the kernel cannot round or cut the chosen edges, the step's error
  names the edges it refuses, each by the two faces it lies between and
  the point half way along it, and says whether a smaller radius would
  build there or the shape at the edge is one the kernel cannot do at any
  radius. Where it can do every edge alone and not all together, it says
  so.

## Building

1. BaseHalf reads the file. What is not JSON, a field the format does not
   have, a value of the wrong kind, a name used twice, and an expression
   that cannot be worked out are **errors of the file**: each names its
   place (`objects[0].steps[3].radius`) and its line, and nothing is built.
2. The engine builds each object by its steps, in order. A step that the
   kernel cannot do is an **error of the step**, in plain words with the
   kernel's reason. The object's body is then what the steps before it
   built, the steps after it are not tried, and the other objects build.
3. Building never changes the file.
4. The engine keeps the body after each step. When the file changes, it
   builds an object again from its first changed step, and an object none
   of whose steps and parameters changed is not built again.
5. A body is checked after its last step: it is one closed solid, in one
   piece. A body that is open, or that is in several pieces which do not
   touch, such as a post that stops short of the floor it was meant to
   stand on, is reported as such and still shown. Things that are apart
   are objects of their own.

The report of a built world has, for each object: its steps, each `built`,
`failed` with its error, or `not tried`, and a hole made by what goes in it
with the sizes it got ([holes by what goes in them](#holes-by-what-goes-in-them));
the body's volume and surface area,
each written with seven figures; the box
that holds it; the number of faces; whether it is closed; and the number
of `pieces` it is in. The
volume and the area take about as long to work out as the body took to
build, so they are worked out when a report is asked for, and not for a
card or a view. A run asks each closed solid's volume and centre as it
starts, in the view as by the command: its physics weighs each body by
them ([world physics, "Mass"](world-physics.md#mass), D220).

How true a volume is depends on what the body's faces are (measured on
2026-11-29 over twenty bodies, each in twelve directions):

- A body whose faces are planes, cylinders, cones, spheres, and tori that
  meet in lines and circles is true to a millionth of itself. Boxes,
  holes, rounds and flat cuts along straight edges and circles, and what
  hollowing makes of them are such bodies.
- Where two round faces meet in another curve, or a plane cuts a cylinder
  on a slant, the kernel holds that edge as a fitted curve. Such a body is
  true to a millionth too in what was measured, and no finer however it
  is asked.
- A round or a flat cut along such an edge, or against a sphere, is a
  fitted face, within 0.00004 mm of the true one. A body with one is true
  to between a millionth and a hundred-thousandth of itself, the worse the
  more slender it is; its error is about 0.000013 mm times the length of
  the fitted edges times their distance from the body's middle.
- Where a round face of one body is tangent to a flat face of the other
  that a step combines it with, as the side of a hole is to a face of the
  solid that cuts it, the kernel as published could leave out the piece
  of the result beside the line where the two touch, when an end of that
  line lies near another face, or leave the result open, or refuse it
  (D174). BaseHalf's patch of the kernel keeps that piece. Measured on
  2026-11-29 on the lid of criterion 39 at every tenth of a degree from 95
  to 145: what the lid and the stop both hold, the lid less the stop, and
  the two united are each a closed solid at every angle, within 0.0003 mm³
  of the volume worked out by integration, where 5, 5, and none were
  wrong by up to 0.99 mm³ and 9, 9, and 27 were no closed solid. The
  stop less the lid is right wherever it is a closed solid, where it was
  wrong at 14, and is none at 8 of the 501, where an edge of the stop
  meets a face of the lid within 0.0003 mm of the opening's edge: it is
  open at 3, and at 5 the kernel says that nothing is left. Where a round
  face crosses a flat one by less than about a hundred-thousandth of a
  millimetre, which is within the kernel's tolerance, one or two of those
  four results often come out open or are refused, and the space two
  objects share is measured by another of them ([objects that share
  space](#objects-that-share-space)): with the stop's side placed
  anywhere from 0.001 mm clear of the opening to 0.001 mm into it, it is
  within 0.0003 mm³ of the volume worked out by integration at each of
  the 501 angles.
- Two cylinders whose axes are parallel and that cross meet along two
  lines: a screw that stands off the axis of its hole, a pin beside a
  bore, a hole cut into the side of another. The kernel as published
  dropped both lines where a face ends before its surface does, as the
  bore of a hole does, and then refused the result, kept the whole of a
  body, or took a body away whole (D179). BaseHalf's patch of the kernel
  keeps them. Measured on 2026-11-29 against the closed form, the area the
  two discs share times the length the two cylinders share, in each of two
  directions over 1235 placements of a rod beside a bore through a plate,
  in a blind bore, and past its floor, of two solid cylinders, and of a
  hole beside a hole, that cross by more than a hundred-thousandth of a
  millimetre: what both hold either way round, both differences, and the
  two united are each a closed solid within 0.000000001 mm³ of it, where
  5280 of the 8645 results were wrong or refused; and every hole of 7500
  random plates with up to three holes is cut, where one that crossed an
  earlier hole failed in 1897 of them.
  Where the walls of the two stand within a hundred-thousandth of a
  millimetre of touching, within the kernel's tolerance, a result can be
  refused, open, or of another volume, as before the patch, and the space
  two objects share is then measured by another way, which the test of an
  answer chooses ([objects that share space](#objects-that-share-space)):
  a rod beside a bore that a world builds, at 298 offsets from coaxial to
  beyond touching through the plate, in a blind bore, and past its floor,
  shares with the plate a volume within 0.00009 mm³ of the closed form at
  every one. Two holes whose walls touch exactly
  leave a wall of no thickness along the line where they touch, and the
  body is not one closed solid there. The one plate of the 7500 whose holes left it open has three
  walls that meet within 0.0015 mm of one point, closer than the
  hundredth of a millimetre within which the kernel takes points of its
  booleans for one ([limits](#limits)).

## Objects from other files

A product is many parts, and a part is made once and used where it is
needed. An object of a world may be an object of another world file, placed
here.

```json
{
  "world": 1,
  "objects": [
    { "name": "shell", "file": "enclosure.world.json" },
    { "name": "lid", "file": "lid.world.json", "at": [0, 0, 0.2] },
    { "name": "left-foot", "file": "parts/foot.world.json", "object": "foot", "at": [-40, -25, -3] },
    { "name": "right-foot", "file": "parts/foot.world.json", "object": "foot", "at": [40, -25, -3] }
  ]
}
```

- An object has `steps`, or it has `file`, and never both (or it is a
  board: [a board in a world](#a-board-in-a-world); or a fastener:
  [fasteners](#fasteners)). `file` is the
  path of a world file from the folder of the file that names it, with
  forward slashes; it may begin with `../`.
- `object` names the object of that file whose body is taken. It may be
  left out when that file has one object.
- The body is that object's as its own file builds it, where it stands
  there, and then turned and moved by this object's `rotate` and `at`. Its
  colour is this object's `color`, or else its colour there.
- Its faces have the names they have in their own file (`plate.end`).
- A file may use a file that uses a file. A file that would use itself,
  through however many files, is refused, and the error names the files in
  the order they lead back.
- A file that is not there or cannot be read, an error of that file, and an
  `object` that file does not have each fail this object alone, in words
  that name the file, and the other objects build. A step that failed in
  the other file fails this object too: its body is what built there.
- A report gives such an object its `file` and `object`, and the steps of
  the object it took, as that file's report gives them.
- A world's card and its open view follow every file the world uses: when
  one of them changes, the world is built again, as when its own file
  changes. So it is when a file the world names appears or goes, and for
  a file outside the workspace folder, which the window reads as any file
  it can read. The window reads each file once for a build, from the
  folder of the file that names it
  ([the card](#the-card), [the world view](#the-world-view)).
- The selection for agents names, for a face of such an object, the
  `file` its steps are in, from the workspace folder as `path` is, beside
  `object`, `step`, `face`, and `point`: the step to change is in that
  file.
- The command for agents reads the files a world uses as it reads the
  world: from the folder of the file that names them.

## Objects that share space

Two objects of a world are two things, and two things do not hold the same
space. Where the bodies of two objects share space, the world is not right:
a post goes through a board, a lid sits in a wall.

- A report lists `interferences`: for each pair of objects whose bodies
  share more than a millionth of a cubic millimetre, the names of the two,
  `a` and `b` in the order of the file, and the `volume` they share, true to
  a thousandth of itself. Bodies that only touch, face on face, share
  nothing.
- Where one of the two is a board ([a board in a world](#a-board-in-a-world)),
  its name in the report is the object's name, a dot, and the step of the
  board's solid that shares the space: a part (`pcb.J2`), the leads of a
  part (`pcb.J2-leads`), or the board itself (`pcb.board`), which is a name
  `gaps` takes ([how near objects come](#how-near-objects-come)). Each such
  step that shares more than a millionth of a cubic millimetre with the
  other object is an entry of its own, with the `volume` it shares, in the
  order of the board's steps: a lid that two parts stand into is two
  entries. Two boards are named so on both sides. The card and the view
  count and list the pair of objects, as before.
- A world with an interference is not `ok`, as a world with a failed step
  is not: the command for agents exits with 1.
- What is meant to sit inside something else is cut out of it, as it is in
  what is built: the hole a post stands in is a step of the board.
- The interferences are worked out when a report is asked for, and only
  between objects whose boxes overlap. A pair whose two bodies are those of
  the last time it was asked is not worked out again, so that a pose of a
  `vary` costs the pairs of what moved.
- The volume is that of the space the two bodies both hold, as the
  kernel's intersection of them makes it, measured as finely as the volume
  of a body. That space may be in pieces that meet along an edge: where a
  round face of one body is tangent to a flat face of the other, the space
  they share narrows to nothing along the line where they touch. So it is
  for the lid of a case that turns through a stop behind it, the side of
  whose round opening is tangent to the stop's side: from about 101 to 138
  degrees that line crosses the stop. The kernel holds such a space as one
  body whose pieces have the line as an edge of both, closed though it is
  no manifold solid, and it is measured as it is: measured on 2026-11-29,
  at every degree from 0 to 150 the volume of that lid and stop is within
  0.0001 mm³ of what the lid loses to the stop, and within 0.0002 mm³ of
  the volume worked out by integration.
- Where the kernel's intersection has faces that close no space, or the
  kernel cannot make it, and its own test of how two bodies lie says that
  they share space or that one is inside the other, the volume is what the
  first body loses when the second is taken out of it, true to a millionth
  of the first body's volume; or, where that is no closed solid either,
  what the second loses, or what the two lose when they are united. A
  difference that leaves nothing counts only where one body is inside the
  other: of two that cross, the kernel's saying that one takes the other
  away whole is wrong. Where none of the three is a closed solid, the pair
  shares space all the same, and its `volume` is `null`. Two bodies that
  only touch leave no space that both hold, or faces that close none, and
  the kernel's test tells the second from an intersection that came out
  open.
- An answer that no two such bodies can give is not taken, whichever of
  these ways gave it: a space larger than the smaller of the two bodies,
  and the whole of one body where the box of that body does not lie within
  the box of the other. The next way is asked, and where none is left, the
  pair shares space with the `volume` `null`. Such answers were found
  where two cylinders whose axes are parallel cross, the one off the
  other's axis (D178): in a blind bore the kernel's intersection of a rod
  and the plate was the whole plate, and through the plate it was
  refused. The kernel's booleans keep the lines such cylinders cross along
  since D179 ([how true a volume is](#building)), and such a pair is
  measured by its intersection as any pair is: measured on 2026-11-29, a
  rod of radius 1.5 that stands 0.5 mm off the axis of a bore of radius
  1.7 through a plate 3 thick shares 2.158 mm³ with it, the rod's disc less
  the lens it shares with the bore's, times 3. The test of an answer
  stays, for what the kernel may still answer where no two bodies can.
- Where a screw named by a standard shares space with an object that has a
  thread of the screw's own, what lies within that thread is not counted
  ([a screw in its thread](#a-screw-in-its-thread)).
- The card of a world and its open view ask for them with every build:
  the card counts the pairs in its mark, and the view lists each pair and
  draws the space the two share in the colour of a problem
  ([the card](#the-card), [the world view](#the-world-view),
  [where objects share space](#where-objects-share-space)).

## Parts that move

A lid opens, a lever swings, a drawer slides. A world is right when its
parts keep clear of each other all the way, and not only where the file
has them stand.

```json
{
  "world": 1,
  "parameters": { "open": { "value": 0, "range": [0, 110] } },
  "objects": [
    { "name": "base", "file": "base.world.json" },
    { "name": "lid", "file": "lid.world.json", "at": [0, 0, 30],
      "turn": { "around": "x", "at": [0, 35, 30], "angle": "open" } }
  ]
}
```

- An object may have `turn`: after `rotate` and `at` have put it where it
  stands, it is turned about the line through `at` along `around` (`x`,
  `y`, `z`, or a direction) by `angle` degrees, counter to the clock for an
  eye at the line's own end. That line is a hinge. `turn` may be a list of
  turns, which are done in order. What slides is moved by `at`, written
  with a parameter.
- A parameter is what moves the parts: `open` above. Its `range` says how
  far it moves, and makes it a joint, which the view moves without writing
  the file ([joints in the view](#joints-in-the-view)). The file has the
  parts stand at one value, and the command builds the world at others
  without changing the file:
  - `"set": { "open": 60 }` goes with `check`, `picture`, and `export`:
    the world is built as if the file gave those parameters these numbers.
    A parameter that is worked out from them follows. A name that is no
    parameter of the file is refused. The numbers reach the parameters of
    the file that is built, and not those of the files it uses, with one
    exception: a parameter the file takes from a file it shares
    ([sizes that files share](#sizes-that-files-share)) is one size
    wherever that file is shared, so every file the world uses that shares
    it is built with the number too. `vary` does the same.
  - `"vary": { "open": [0, 110], "steps": 12 }` goes with `check`: the
    world is built at 12 values of `open` from 0 to 110, the ends with
    them, and the report has `poses`, one for each: the value, whether the
    world is `ok` there, the interferences, the pairs that come `near`
    when that was asked, and in `failed` what else is wrong: the steps
    that failed, the objects that could not be built, and the bodies that
    are not one closed solid (`lid: The body is not one closed solid.`) or
    are in several pieces (`lid: The body is in 2 pieces that do not
    touch.`), in the words of the view's strip. The report is `ok` when
    the world is `ok` as the file has it, at every pose, and between the
    poses ([between the poses](#between-the-poses)). `steps` is from 2 to
    200, and 11 when it is left out. A parameter named `steps` or `within`
    is not varied: those are fields of `vary`.
  - `"vary": "open"`, the name of a parameter alone, varies it over the
    `range` the file gives it, with 11 poses and the `within` that `vary`
    takes when it is left out. A parameter of the file without a range is
    refused in words that say to give it one or to give the two values.
    The range is that of a parameter of the file that is checked, and not
    of a file it shares sizes with.
  - A value of `set` or of `vary` may lie outside a parameter's range: the
    range says what the parameter is meant to take, and a check may ask
    beyond it.
- A body that does not change between two poses is not built again: a
  pose costs what its placements and its checks cost.
- An object is placed by its own `rotate`, `at`, and `turn` alone, in
  `check`, `vary`, `picture`, `export`, and the view's sliders: its `on`
  ([world physics](world-physics.md#joints)), which fixes it to the body of
  another object in a run, places nothing here. A part that rides on a part
  that moves names the joints of that part in its own placement, as the
  part does, where `vary` is to move it too (D214 says it in the skill,
  where the first benchmark's pan-tilt found it out by writing every
  placement through the joints above it).
- The card shows the world as the file has it, and so does the view until
  a joint is moved in it ([joints in the view](#joints-in-the-view)).
  Changing the parameter's number in the panel writes it, as every change
  of a parameter does.

### Between the poses

The poses are samples, and what is asked of a motion is about the way
between them: how far the lid opens before it touches the stop, and how
near it passes the plug. A part can also pass through another between two
poses that are both `ok`: a thin part, and a long way between two poses,
are where that happens. So `check` with `vary` works out what lies between
the poses, by building the world at values between them as it builds a
pose, for every two objects that move to each other, whether or not the
pair is named.

- **Limits.** Where the world is `ok` at one pose and not at the next, or
  the other way, the value between them where it changes is found by
  halving the way between the two. The report has `limits`, one for each
  change, in the order of the poses: `okUntil`, the last value at which the
  world is `ok` before the change, or `okFrom`, the first at which it is
  `ok` after it; and what is wrong on the other side, within `within` of
  that value: `interferences`, the pairs of objects that come to share
  space there, each by its names `a` and `b`, and `failed`, as a pose has
  it.
- **Where two objects touch.** Where the world stops being `ok` because two
  objects come to share space, and the two are apart at the pose where it
  is `ok`, the halving follows the gap between the two, and the limit is
  where they touch: where they come nearer than a millionth of a
  millimetre. The volume two bodies share grows from nothing when they
  touch, and counts from a millionth of a cubic millimetre
  ([objects that share space](#objects-that-share-space)): the lid of
  criterion 30 shares that much 0.0125 degrees after it touches its stop,
  and the gap between the two is exact. Two objects that already touch at
  the pose that is `ok`, as a lid that lies on its base, are followed by
  whether the world is `ok`.
- **The least gap.** For each pair that `gaps` names, and with `near` for
  each pair of objects that a pose lists as near and `gaps` does not name,
  `least` gives the least gap over the whole way: `a` and `b` as they are
  named, the `distance`, the value it is least at, under the parameter's
  name, and the points `from` and `to`, as `gaps` gives them. Wherever the
  gap of a pair is less at a pose than at the poses before and after it, or
  than at the one pose beside it at an end of the way, the least between
  those poses is found by golden sections: each build narrows the way in
  which the least lies to 0.618 of itself, and the least found is never more
  than the least of the poses. Every such pose is searched, and not only the
  least of them: a pair may come near at two places of the way. A pair whose
  gap is 0 at a pose has the least 0, at the first value at which the two
  touch, found by halving from the pose before. A pair of two objects that
  do not move, and a pair of two faces of one object whose gap is the same
  at every pose, has the gap it has at the first pose. A build of the search
  measures that one gap and nothing else.
- **A pass between two poses.** Where the search finds the gap of a pair 0
  between two poses that are both `ok`, the way on which the two touch is
  found by halving from there towards each of the two poses, and the world
  is checked at the middle of that way. Where it is not `ok` there, the two
  pass through each other between the poses: the two ends of the way are
  limits, as above, the least of the pair is 0 at the first of them, and
  the report is not `ok`, though every pose is. Where it is `ok`, the two
  only touch, and the least is 0.
- **The pairs that move.** Every two objects that move to each other are
  searched so, whether or not a pair is named: the gap of the two is
  measured at each pose, and each pose where it is least is searched, as
  for a pair that `gaps` names. An object moves where its body is not the
  same at every pose that built. Two objects keep their places to each
  other where neither moves, or where both are built by the same steps at
  every pose and the turn and move from the place of the one to the place
  of the other is the same at every pose, as a lid and a window set in it
  that turn on one hinge; such a pair is not searched. A pair that `gaps`
  names as two whole objects is searched as that pair, and a pair that a
  pose lists as `near` is a pair that was asked for. Which objects may
  move is read from the file at each value before the poses are built: an
  object whose own fields differ at some value, and, where the parameter
  is a size the world shares ([sizes that files share](#sizes-that-files-share)),
  every object taken from a file and every board.
- **What is told of a pair that nobody named.** A pass between two poses:
  its two limits, and in `least` its least gap, 0, at the first value at
  which the two touch, with the points `from` and `to`. Nothing else: such
  a pair that only comes near, or only touches between two poses, is not
  told, and one that touches at a pose is not followed to where it first
  touches.
- **The part of a board.** In `limits` and in `least`, an object that is a
  board is named by the step of its solid that meets the other object, as
  `interferences` name it ([objects that share space](#objects-that-share-space)):
  `pcb.J2`. Where two objects share space at the place a limit stands for,
  each step that shares it is named; where they only touch there, and in
  `least` for a pair whose name is a whole board, the step is the one
  whose face the point of touch, or the point `from` or `to` on the board,
  lies on. A name that `gaps` gave with a dot stays as it was given.
- **How finely.** Each value of `limits` and `least` lies within `within`
  of the place it stands for, and is a whole multiple of `within` or the
  value of a pose, so that it is written as it was built. `vary` takes
  `within`, as in `{"open": [0, 90], "steps": 7, "within": 0.001}`, in the
  parameter's own unit: more than a millionth of the range and at most the
  step between two poses. By default it is the largest power of ten that
  is at most a thousandth of the range, so between a thousandth and a
  ten-thousandth of it: 0.01 for a range of 90 degrees, 0.1 for 110, 0.01
  for a slide of 50 mm.
- **What it costs.** `refined` says `within` and how many `builds` the work
  between the poses took. The poses are not among them, and none of those
  values is added to `poses`. A limit takes about log2(step / within)
  builds, each a check of the world at a value, 11 for 7 poses over 90
  degrees; a search of a least about 1.44 log2(2 step / within), 17 there,
  each a placement of what moved and the one gap. A value is built once
  however many searches ask for it. The work between the poses takes at
  most 400 builds: the places that are left when they are spent are
  counted in `unrefined`, and for them the report says what the poses
  say.
- **How much is searched.** The pairs of which one object may move, and
  that `gaps` does not name as two whole objects, are measured at the poses
  at most 1,000 times in all, as many pairs as fit at that many poses: 90
  pairs at 11 poses, 5 at 200. Where there are more, those whose boxes come
  nearest at the first pose that built are measured, and `refined` counts
  the others in `unsearched`; the report says of them what the poses say.
  A measured pair whose two keep their places to each other is not
  searched. Where `unrefined` or `unsearched` is there, the work did not
  search the whole way, and `refined` is in the report though nothing else
  is found. Measured on the case of the seventh trial of an agent, with 4
  pairs that move: a `vary` of 11 poses that finds nothing took 28 builds
  and twice the time of its poses (D176).
- **What does not change.** A `vary` whose poses are all `ok`, that asks for
  no gaps, by `gaps` or by `near`, and whose search between the poses finds
  no pass and leaves no place and no pair unsearched, reports exactly as
  before: no `limits`, no `least`, and no `refined`.
- **What is not found.** A pass is found where the poses show the two
  coming near: where the gap is least at a pose beside it. One that they do
  not show is not found: a part that passes through a post between two
  poses while it comes nearer, at both, to another part of the same object,
  and a motion that repeats between two poses. Give `vary` steps enough
  that each place where two parts come near is the nearest at a pose.

```json
{
  "ok": false,
  "poses": [
    { "open": 45, "ok": true, "interferences": [], "gaps": [{ "a": "lid", "b": "stop", "distance": 0.1213 }] },
    { "open": 60, "ok": false, "interferences": [{ "a": "lid", "b": "stop", "volume": 0.4145 }], "gaps": [{ "a": "lid", "b": "stop", "distance": 0 }] }
  ],
  "limits": [{ "okUntil": 53.13, "interferences": [{ "a": "lid", "b": "stop" }] }],
  "least": [{ "a": "lid", "b": "stop", "distance": 0, "open": 53.14, "from": [10, 31.0002, 12], "to": [10, 31.0002, 12] }],
  "refined": { "within": 0.01, "builds": 11 }
}
```

(The poses of criterion 30, two of seven, with the limit and the least
between them; the other fields of the report are left out.)

## Sizes that files share

The parts of a product agree on sizes: the board is 65 by 30 in its own
file, in the base that holds it, and in the lid. A size written in three
files is changed in two and forgotten in the third.

```json
{ "world": 1, "shared": ["sizes.world.json"], "parameters": { "gap": 0.3 }, "objects": [] }
```

- A world file and a [board file](boards.md) may have `shared`: a list of
  files, each a world file or a board file, by paths from the folder of
  the file that names them. The `parameters` of those files are parameters
  of this file too, known before its own, in the order of the list.
- Only the parameters are taken. A file that holds nothing but sizes is a
  world file with `parameters` and no objects, with `objects` empty or
  left out: its card says how many sizes it holds, and it opens to the
  panel of numbers, where they are changed; a part may take the sizes
  of the board file it is made for.
- A parameter is taken with its value alone: a joint of a shared file, a
  parameter with a `range`, is a size of the file that shares it, with no
  range, and no joint there. A world whose parts move by a joint writes the
  joint in its own `parameters` (D214 says it in the skill, where the first
  benchmark's keypad looked for it).
- `set` of `check`, `picture`, `export`, and `run` reaches a parameter of
  the file or of a file it shares, as their own number. A name that neither
  has is refused in words that list the file's parameters and say that
  `set` reaches those of the files it names in `shared`; where a file the
  world uses has the name (a board it holds, a world file an object is
  taken from, or a file one of those shares), the words name that file and
  say to share it from the file that is run or checked (D214). Before D214
  the words said only that the file had no such parameter, and the first
  benchmark's clock, whose board shared a size its world did not, read
  nothing in them that led to `shared`.
- A file that is shared may share files itself, and their parameters come
  with it. A file that would share itself, through however many files, is
  refused with the files in the order they lead back.
- A name is a parameter once: a parameter of this file with the name of a
  shared one, and the same name in two shared files, is an error of the
  file at the place of the second, which names the file of the first.
  The same file reached twice is read once and is no such error.
- A shared file that is not there or cannot be read, and an error of that
  file's parameters, is an error of this file at its place in `shared`.
- The card and the open view follow the files a file shares as they
  follow the files a world uses; the panel of numbers
  ([changing a world by hand](#changing-a-world-by-hand)) shows a shared
  parameter with the file it is from, and changing it changes that file.
- The command reads shared files as it reads the world.

Built (2026-11-29) in the readers of both files, in the two commands, and
in the window. What the window does, where the list above leaves it open
(decided 2026-11-29, with the window):

- Wherever the window reads a world file or a board file, it reads the
  files that file shares first, from the folder of the file that names
  them, and gives them to the reader: for the file of a card or a view,
  for each world file a world uses, and for each board a world names. A
  file is read once for a build, however many files share it. The
  footprint files a board's parts name
  ([boards](boards.md#footprints-from-kicad-files)) are read with them,
  from the folder of the board file, and given to the reader among the
  same texts; everything below holds for them as for a shared file.
- The card and the open view of a world, and those of a board, follow
  each shared file as a world follows the files it uses: a change of it, a
  deletion, a rename, and a shared file that appears build again what
  shares it, through however many files. The card shows the picture it has
  until the new one is made.
- A kept picture, of a world and of a board, records each shared file
  with the version of its content, or that it was not there, with the
  files a world uses. It holds only while each still has that version,
  also in the next window. So does the picture of a file that could not
  be read as what it is: the error may be the shared file's, and goes when
  that file is put right.
- What a worker keeps of a file it built, it keeps for the text of the
  file and the texts of the files it shares: a changed size is never
  answered from what was built before.
- The panel of numbers shows the parameters a world takes from shared
  files under the path of each file, and a change there is written into
  that file ([changing a world by hand](#changing-a-world-by-hand)). A
  board has no panel of numbers yet: its shared sizes are changed in the
  world view of a world that shares them, or in Source.
- A change of a hand in a file that shares sizes is checked with the
  shared files as they are then: an expression may name a shared
  parameter, and a value with which the file would be no world is not
  written.

## A board in a world

A product is a shell and a board in it. An object of a world may be a
[board](boards.md), so that the board is seen where it sits and is checked
against what is around it.

```json
{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 4.6], "color": "#1f6f43" }
```

- An object has `steps`, or `file`, or `board`, or `fastener`
  ([fasteners](#fasteners)), and one of them only.
  `board` is the path of a board file, from the folder of the file that
  names it, as `file` is. `object` goes with `file` and not with `board`: a
  board file holds one board.
- Its body is the board as a solid, in the board's own directions: the
  outline between `z = 0`, the board's bottom, and its `thickness`, its
  top; every hole that carries no copper cut through it, those of the
  file and those of the footprints; and on it each part that has a
  `height`: its own `body` where the board file gives one, and else the
  place its footprint takes, raised from the board by that height on the
  part's side. A part without a `height`, or with the
  height 0, has no body: what is to be checked against a shell is given
  one.
- Each pad with a hole of a part that is placed has a lead on the other
  side of the board, where the lead stands out of the solder: a solid as
  wide as the hole, round or the slot the hole is, that reaches the part's
  `leads` beyond the board's face on that side, 1.5 mm where the board
  file does not say ([boards](boards.md#the-board-file)). A part that is not
  placed (`"place": false`) has no leads, nor a part with `"leads": 0`. So
  the leads under a board are checked against what is below it, as a
  battery or the floor of a case, whether or not the part has a `height`.
- The body is then turned and moved by the object's `rotate` and `at`, and
  has the object's `color`, or else the green of a board, `#1f6f43`. The
  parts on it are drawn dark in the command's pictures, on the card, and
  in the world view, so that they are told from the board; a section
  draws the whole object in its one colour.
- It weighs as any object does ([what a world weighs](#what-a-world-weighs)):
  its `mass` in grams, the board and its parts together, or its volume at
  its `density` or its `material`'s. A board object that gives none is
  among `unweighed` in a check, and weighs as water in a run, which a note
  says; one that gives its `mass` is weighed, at the centre of its body's
  volume. The first benchmark's clock gave its board `mass` from the
  error of a run's file, since the skill named only `at`, `rotate`, `turn`,
  and `color` for a board object; D214 says it in the skill.
- The place a footprint takes is pads and all, and a part's own body is
  often smaller or lies elsewhere: a header's pads are wider than its
  plastic, and a connector reaches over the board's edge. A part without a
  `body` errs to the safe side over the board and says nothing of what
  reaches beyond its pads; a part that an opening or a wall is fitted to
  is given its `body` from its drawing.
- Its faces are named as if steps had made it: the board is `board`
  (`board.start` its bottom, `board.end` its top, `board.side` its edge);
  a hole is its name, or the name of its part and `hole` with its number
  (`m1.side`, `J1-hole1.side`); a part is its name (`U1.end` its top); the
  leads of a part are its name and `leads` (`J2-leads.side`, and
  `J2-leads.end` the end of a lead away from the board), a copy for each
  lead after the first (`J2-leads#2` the second).
- Where a board shares space with another object or touches it, the report
  names the step of its solid that does: `pcb.J1`, `pcb.J2-leads`
  ([objects that share space](#objects-that-share-space),
  [between the poses](#between-the-poses)).
- The copper is not in the body, and building a world draws none: a world
  with a board builds as fast as its solids do.
- An error of the board file, a file that is not there, and a footprint
  the library does not have each fail this object alone, in words that
  name the file, as for an object from a world file.
- A report gives such an object its `board`, and the steps as `built`.
  Shared space and nearness are found for it as for any object: a part
  that stands in a wall is an interference, named by the part.
- The command for agents reads the board as it reads the world, and so do
  the card and the view of a world: both show the board where it sits,
  and follow the board file as they follow the files a world uses.
- A world that holds boards runs them, each with its firmware: a motor, a
  stepper, or a servo on a board moves a joint of the world, and a switch,
  a potentiometer, or an encoder on it senses the joints back
  ([running a world](world-running.md), D182).

What the solid is, where the list above leaves it open (decided
2026-11-29, with the engine):

- The solid is made of steps, as a world file writes them, and the engine
  of worlds builds them as it builds the steps of any object. The report
  lists them in this order: `board`; the holes of the file, in the order
  of the file; the holes of the footprints, part by part; the parts that
  have a height, in the order of the file; the leads, part by part in the
  order of the file. So a hole that lies under a part of its own footprint
  is closed by that part, as a peg of the part closes it.
- The leads of a part are an extrusion of the outline of each pad's hole,
  a circle or a slot turned with its pad, from the middle of the board's
  thickness to the part's `leads` beyond the board's face away from the
  part, so that no face of a lead lies in a face of the board; a pad with
  a hole carries copper and is not cut, so the board is whole where a lead
  stands in it. The first lead stands at the first of the part's pads with
  a hole, in the order of the footprint's pads, and each other lead that
  is the same solid is a copy of it moved to its pad. Where the leads of a
  part are not all one solid, as a socket with round holes for its pins
  and slots for its shield, those that are the solid of the first are
  `J2-leads`, and the others are `J2-leads2`, `J2-leads3`, and so on, in
  the order of their first pad. The leads are drawn dark, as the parts are.
- `board` is the file's own outline, drawn exactly: a round corner is a
  round face and a round board one round face, and the faces of its edge
  are named as the sides of a profile are (`board.side.1`, and
  `board.corner.1` for a rounded corner of a `rect` or a `polygon`). The
  polygon that the [check of a board](boards.md#building) holds copper
  against is not used here.
- A hole is cut by a cylinder that reaches beyond both sides of the board,
  so its one face is its `side`. A hole of a footprint is numbered within
  its part from 1, in the order the footprint gives its holes. A pad with
  a hole carries copper and stays closed.
- A part's body stands on the outline of its `body`, or else of the place
  its footprint takes, where the part stands on the board: the outline the
  footprint gives, or the box around its pads and holes. Its faces are `end`, the face away
  from the board on whichever side the part is, and `side.1`, `side.2`,
  and so on around it. A part that hangs over the board's edge is in the
  solid as it hangs. Parts that stand in each other's place are one piece
  of the solid; a part that stands outside the board makes the body two
  pieces, and the report says so.
- A part or a hole of the file may have a name that is made here (`board`,
  `J1-hole1`). The name made here then gets `_` after it (`board_`), so
  that the names the file gives are the names of its faces.
- Whether the board is right as a board is not asked here: a board whose
  nets are not connected gives the same solid. `basehalf --board` checks
  the board ([boards](boards.md#the-command-for-agents)).
- A board file is read once for a build, however many objects are that
  board, also through a world file that the world uses, from whose folder
  its path is then taken. The bodies of its steps are kept for the file:
  a board that did not change is not built again, and a changed part
  builds from its step on.
- The errors: `The file main.board.json is not there or cannot be read.`;
  `The file main.board.json has an error on line 12:` and the first error
  of the file, among which a footprint the library does not have is one.
  The other objects build, and the world is not `ok`.
- A report gives `board` as the path of the board file from the folder the
  command runs in, as it gives `file`. An object taken from a world file
  whose object there is a board has `file`, `object`, and `board`.
- The command loads the libraries of boards only when a world names a
  board: a world without one is read and built without them. Where the
  libraries are missing, in a checkout of the source that has not built
  them, the object fails alone with a sentence that names the command
  that builds them.
- In the window, the board file is read as its text with the files a
  world uses, and the engine's worker reads the text into the board's
  solid: the library of footprints is in the bundle of the board engine's
  libraries, which the worker of worlds loads for the first world that
  names a board, and not before. A world without a board loads nothing of
  boards. Where the bundle cannot be loaded, the board fails alone, in
  words that say so, and the other objects are drawn. That failure is
  not the file's: the card shows what was drawn, and nothing of that
  build is kept, so the next window builds again. A build is asked to be
  forgotten when the view that asked for it closes; when that reaches
  the worker while it loads the bundle for that build, the bodies of the
  build are let go as soon as it has answered.
- The card and the view follow the board file: a change of it, and a
  board file that appears or goes, builds the world again, and the kept
  picture of a world records the board file with the files the world
  uses. The kept picture of a world that names a board, through however
  many files, also records the version of the libraries of boards, told
  from their file in the application by the time it was written and its
  size: a BaseHalf with other libraries makes that picture again. The
  picture of a world without a board records none and never asks for it.
  A selected face of a board is told to agents as a face of any
  object is, with its step, the part or the hole of the board it is
  (`U1.end`); the panel of numbers shows where the board stands, and no
  step, since a board's steps are in no world file.

## Fasteners

A product is held together by screws, nuts, washers, and standoffs, and a
standard gives each its sizes. An object of a world may be one of them by
its name, as a part of a board is a footprint by its name, so that the
screw that goes into a hole is in the world and is checked with it.

```json
{ "name": "screw1", "fastener": "M2.5x6 ISO 4762", "at": [30.5, 16.5, 11.1] }
```

- An object has `steps`, or `file`, or `board`, or `fastener`, and one of
  them only. `fastener` is one of these names, here of M3:
  - `"M3x10 ISO 4762"`: a socket head cap screw, 10 long under its head;
  - `"M3x10 ISO 10642"`: a countersunk screw with a hexagon socket, 10 long
    with its head;
  - `"M3 ISO 4032"`: a hex nut;
  - `"M3 ISO 7089"`: a plain washer;
  - `"M3x10 standoff"`: a hex standoff 10 long with a thread inside it from
    end to end, for a screw at each end.

  And of an inch thread (D214), here of 1/4-20, each length in inches as a
  whole number, a fraction, or both, `1`, `3/8`, `1-1/4`:
  - `"1/4-20x1/2 socket head"`: a socket head cap screw of ASME B18.3, 1/2
    long under its head;
  - `"1/4-20x1/2 flat head"`: its flat countersunk head cap screw, 1/2 long
    with its head, of 82 degrees, from `#4`;
  - `"1/4-20 hex nut"`: a hex machine screw nut of ASME B18.6.3;
  - `"1/4-20 washer"`: a plain washer of ASME B18.22.1, type A, of its
    preferred sizes, the one whose hole takes the screw;
  - `"1/4-20x1/2 standoff"`: a hex standoff, its across flats the nut's.

  A metric thread takes the metric names and an inch thread the inch ones:
  `"M3x10 socket head"` and `"1/4-20x1/2 ISO 4762"` are errors that say
  which names go with the thread.
- The thread is one of those of [holes by what goes in
  them](#holes-by-what-goes-in-them) that the standard has: ISO 10642 has M3
  and above. A screw's length is one that its standard gives that thread,
  from the lengths 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45,
  50, 55, 60, 65, 70, and 80 (the table below); a standoff is from 1 to 100
  long, as no standard fixes its length. An inch screw's length is one of
  1/8, 3/16, 1/4, 5/16, 3/8, 7/16, 1/2, 5/8, 3/4, 7/8, 1, 1-1/4, 1-1/2,
  1-3/4, 2, 2-1/4, 2-1/2, 2-3/4, and 3 between the two its table gives its
  size, and an inch standoff is from 1/8 to 4 long. A name that is none of
  these is an error of the file at `fastener`, in words that say what is
  written: the lengths of that thread, the threads of that standard, or the
  forms.
- Its body is built from the standard's sizes in its own directions, its
  axis along `z`, and then turned and moved by `rotate`, `at`, and `turn` as
  any object's. `z = 0` is the face of the part it stands on or in, and the
  screw goes into `−z`:
  - a socket head cap screw stands on `z = 0`: its head is a cylinder of
    the head's diameter from `z = 0` up to the head's height, with a hexagon
    socket in its top, and its shank goes down to `−l`;
  - a countersunk screw lies in the face: the top of its head is at
    `z = 0`, the head a cone of 90 degrees (82 for an inch flat head) below
    it down to the shank, and the shank goes to `−l`, since its length is
    with its head;
  - a nut, a washer, and a standoff lie below `z = 0`, which is their face
    towards the head of the screw. So a screw put in from above, a washer
    under its head, and a nut under the part have the same direction, with
    no turn: the nut stands at the face it bears on under the part, and the
    washer and the screw stand at one point a washer's thickness above the
    face the screw goes in from, the washer lying down to that face.
- A screw's thread is its major diameter, a plain cylinder: no helix, no
  chamfer at its end, and no rounding under its head. A socket is a
  hexagon of the standard's size across its flats, as deep as the
  standard's least depth, flat at its bottom. A nut's and a standoff's
  hexagon has sharp corners and no chamfers; two of its flats face `−y`
  and `+y`, and two of its corners lie on `x`. The thread in a nut and a
  standoff is the hole of its tap drill, as a tapped hole is. A washer's
  hole is the standard's.
- Its faces are named as if steps had made it: a screw's `head`
  (`head.side`; `head.from`, the face of a cap screw's head it bears with,
  and the top of a countersunk head; `head.to`, the top of a cap screw's
  head), `socket`, and `shank` (`shank.side`, and `shank.to` its end); a
  nut's `nut` (`nut.end` the face towards the head, `nut.start` the other,
  `nut.side.1` to `nut.side.6`) and `thread`; a washer's `washer` and
  `hole`; a standoff's `standoff` and `thread`.
- Its colour is the grey of steel, `#8a8f96`, unless `color` says another,
  and it weighs as steel, 7.85 g a cubic centimetre, unless `density` says:
  a standoff of nylon is 1.14, one of brass 8.5.
- It takes part in shared space, nearness, gaps, motion, and mass as every
  object does. A report gives it `fastener`, the name, and its steps as
  `built`. Its steps are in no file: the panel of numbers shows where it
  stands and no step, as for a board, and a selected face of it is told to
  agents as a face of any object is. An object taken from a world file whose
  object there is a fastener has `file`, `object`, and `fastener`.
- A fastener is one of those of the table, or it is written with steps as
  any part: an insert, a pin, a rivet, a screw of another head or of a fine
  pitch, and a part bought from a maker are objects of their own.

### A screw in its thread

A screw goes into a thread: the thread of a hole by `tap` or by `pilot`, of
a nut, or of a standoff. Its major diameter fills that thread, so where a
screw by ISO 4762 or ISO 10642 shares space with an object that has a hole
of the screw's own thread, the space they share within the thread of that
hole is the thread, and no interference.

- The thread of a hole is the space about the hole's axis from a hundredth
  of a millimetre inside its wall out to a hundredth beyond the thread's
  major diameter, from two hundredths before `from` to the floor at `to`,
  or on to two hundredths beyond `to` for a hole that goes through. A
  hole's copies have their threads, and a hole of an object from a file
  has its thread where the object stands.
- So a screw on the axis of a hole of its own thread is no interference,
  and the world stays `ok`. A screw that goes past the floor of its hole
  strikes what is below it: what it holds there is an interference of the
  screw and the object, `π (d/2)²` times how far it goes past. A screw of
  another thread, a screw off the hole's axis by more than a hundredth of a
  millimetre, and a screw in a hole by `clearance`, `insert`, or `radius`
  that is narrower than it share space with that object, which is an
  interference.
- The rule is between a screw and an object with a hole of its thread, and
  for that thread only: a nut and a washer share nothing with each other,
  and two screws that meet inside a standoff are an interference.
- A screw and the object of its thread share space all the same, the
  thread: the pair is not among those `near` lists, and a gap between the
  two is 0. A gap from a face of the screw, as `screw1.head`, is measured
  as any gap is.
- Material that a later step puts back into a hole is not in its thread,
  whose inner side is the hole's own wall: a screw in it strikes it.
- What a screw and its object share is measured with the thread taken out
  of the object, as the volume of any pair is
  ([objects that share space](#objects-that-share-space)), and the space
  drawn in the view and in a picture is what is left of it.

The sizes of the fasteners, in millimetres, and where each is from (D178;
from what the author knows of each standard, to be held against its
document, [unresolved](#unresolved)):

| Thread | M1.6 | M2 | M2.5 | M3 | M4 | M5 | M6 | M8 | From |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cap screw: head diameter | 3 | 3.8 | 4.5 | 5.5 | 7 | 8.5 | 10 | 13 | ISO 4762, `dk` max of a plain head |
| Cap screw: head height | 1.6 | 2 | 2.5 | 3 | 4 | 5 | 6 | 8 | ISO 4762, `k` max |
| Cap screw: socket across | 1.5 | 1.5 | 2 | 2.5 | 3 | 4 | 5 | 6 | ISO 4762, `s` |
| Cap screw: socket depth | 0.7 | 1 | 1.1 | 1.3 | 2 | 2.5 | 3 | 4 | ISO 4762, `t` min |
| Cap screw: lengths | 2.5 to 16 | 3 to 20 | 4 to 25 | 5 to 30 | 6 to 40 | 8 to 50 | 10 to 60 | 12 to 80 | ISO 4762, the lengths of each thread |
| Countersunk: head diameter | | | | 6.72 | 8.96 | 11.2 | 13.44 | 17.92 | ISO 10642, `dk` theoretical max |
| Countersunk: head height | | | | 1.86 | 2.48 | 3.1 | 3.72 | 4.96 | ISO 10642, `k` max, which is `(dk − d) / 2` |
| Countersunk: socket across | | | | 2 | 2.5 | 3 | 4 | 5 | ISO 10642, `s` |
| Countersunk: socket depth | | | | 1.1 | 1.5 | 1.9 | 2.2 | 3 | ISO 10642, `t` min |
| Countersunk: lengths | | | | 8 to 30 | 8 to 40 | 8 to 50 | 8 to 60 | 10 to 80 | ISO 10642 |
| Nut: across flats | 3.2 | 4 | 5 | 5.5 | 7 | 8 | 10 | 13 | ISO 4032, `s` |
| Nut: height | 1.3 | 1.6 | 2 | 2.4 | 3.2 | 4.7 | 5.2 | 6.8 | ISO 4032, `m` max |
| Washer: hole | 1.7 | 2.2 | 2.7 | 3.2 | 4.3 | 5.3 | 6.4 | 8.4 | ISO 7089, `d1` min |
| Washer: outside | 4 | 5 | 6 | 7 | 9 | 10 | 12 | 16 | ISO 7089, `d2` max |
| Washer: thickness | 0.3 | 0.3 | 0.5 | 0.5 | 0.8 | 1 | 1.6 | 1.6 | ISO 7089, `h` |
| Standoff: across flats | 3.2 | 4 | 5 | 5.5 | 7 | 8 | 10 | 13 | no standard: the nut's of ISO 4032, as makers commonly make them |

A screw's lengths are those of the series above between the two of its
thread, both with them. The thread inside a nut and a standoff is the
tap drill of [holes by what goes in them](#holes-by-what-goes-in-them).

The sizes of the inch fasteners (D214), in inches as the standards give
them, from public reproductions of their tables read on 2026-12-01 (the
socket head cap screws and flat heads of ASME B18.3-2003, the hex machine
screw nuts of ASME B18.6.3, the plain washers of ASME B18.22.1, type A),
each to be held against its document ([unresolved](#unresolved)). A size
holds for both its threads: `#10-24` and `#10-32`, `1/4-20` and `1/4-28`.

| Size | #2 | #4 | #6 | #8 | #10 | 1/4 | From |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Socket head: head diameter | 0.140 | 0.183 | 0.226 | 0.270 | 0.312 | 0.375 | ASME B18.3, `A` max |
| Socket head: head height | 0.086 | 0.112 | 0.138 | 0.164 | 0.190 | 0.250 | ASME B18.3, `H` max |
| Socket head: socket across | 5/64 | 3/32 | 7/64 | 9/64 | 5/32 | 3/16 | ASME B18.3, `J` |
| Socket head: socket depth | 0.038 | 0.051 | 0.064 | 0.077 | 0.090 | 0.120 | ASME B18.3, `T` min |
| Socket head: lengths | 1/8 to 1 | 1/8 to 1-1/2 | 1/8 to 2 | 1/8 to 2-1/2 | 1/8 to 3 | 1/4 to 3 | the lengths the usual catalogs stock of each size |
| Flat head: head diameter | | 0.255 | 0.307 | 0.359 | 0.411 | 0.531 | ASME B18.3, `A` max, theoretical sharp, at 82 degrees |
| Flat head: head height | | 0.083 | 0.097 | 0.112 | 0.127 | 0.161 | ASME B18.3, `H` reference |
| Flat head: socket across | | 1/16 | 5/64 | 3/32 | 1/8 | 5/32 | ASME B18.3, `J` |
| Flat head: socket depth | | 0.055 | 0.066 | 0.076 | 0.087 | 0.111 | ASME B18.3, `T` min |
| Flat head: lengths | | 3/16 to 1 | 1/4 to 1-1/4 | 1/4 to 1-1/2 | 3/8 to 2 | 1/2 to 2-1/2 | the lengths the usual catalogs stock of each size |
| Hex nut: across flats | 0.188 | 0.250 | 0.312 | 0.344 | 0.375 | 0.438 | ASME B18.6.3, `F` max |
| Hex nut: height | 0.066 | 0.098 | 0.114 | 0.130 | 0.130 | 0.193 | ASME B18.6.3, `H` max |
| Washer: hole | 0.094 | 0.125 | 0.156 | 0.188 | 0.219 | 0.281 | ASME B18.22.1, type A: the preferred size whose hole takes the screw (the 1/4's of its narrow series) |
| Washer: outside | 0.250 | 0.312 | 0.375 | 0.438 | 0.500 | 0.625 | the same |
| Washer: thickness | 0.020 | 0.032 | 0.049 | 0.049 | 0.049 | 0.065 | the same, its basic thickness |
| Standoff: across flats | 0.188 | 0.250 | 0.312 | 0.344 | 0.375 | 0.438 | no standard: the nut's, as for a metric standoff |

- The flat head of ASME B18.3 has a size `#2` too, which the table read here
  did not give; `"flat head"` of `#2-56` is an error that says it begins at
  `#4`.

## Gears

A machine turns by gears, and a standard gives a gear its teeth. An object
of a world may be a spur gear or a rack by its figures, as a fastener is by
its name (D198):

```json
{ "name": "pinion", "gear": { "module": 1, "teeth": 20, "width": 10, "bore": 5 }, "material": "steel" }
{ "name": "rack", "rack": { "module": 1, "teeth": 30, "width": 10, "height": 10 } }
```

- An object has `steps`, or `file`, `board`, `fastener`, `gear`, or
  `rack`, and one of them only.
- **The standard** is the basic rack of ISO 53, profile A: a pressure angle
  of 20 degrees, an addendum of one module and a dedendum of 1.25, and no
  profile shift. A gear's pitch diameter is its module times its teeth
  (ISO 21771), its tip diameter two modules more, its root diameter 2.5
  modules less, and its base circle its pitch circle times cos 20°.
- **Its figures**, in millimetres: `module`, more than 0; `teeth`, a whole
  number, from 17 to 400 for a gear (a gear of fewer at 20 degrees is
  undercut where it is cut, which this drawing does not do: ISO 21771's
  limit, 2 / sin² α, is 17.1) and from 1 to 400 for a rack; `width`; a
  gear's `bore`, 0 unless given, which leaves a hub of a module at least
  inside the root circle; a rack's `height` from its back to its pitch line,
  more than its dedendum. Another is an error of the file at the field, in
  words that say the limit.
- **Its teeth.** A tooth's flanks are its involutes, six points each from
  the base circle (or the root circle, where it is the larger) to the tip,
  and radial lines from the base circle down to the root circle; the root
  between two teeth is two lines through the middle of the space on the root
  circle, with no fillet. A rack's flanks are straight at 20 degrees. Each
  tooth is thinner at its pitch circle than half the pitch by 0.025 of a
  module, so that two gears at their standard distance have 0.05 of a module
  of backlash and do not bear on both flanks at once: the author's figure,
  as a pair is cut to a thickness allowance, and no standard's.
- **Its directions.** A gear's axis is `z`, its body from `z = 0` to its
  width, the middle of its first tooth on `+x`. A rack's pitch line is
  `y = 0`, its teeth towards `+y`, from `x = 0` to its teeth times its
  pitch (π times the module), the middle of its first tooth half a pitch
  from `x = 0`, and its body from `z = 0` to its width. `rotate`, `at`, and
  `turn` place it as any object.
- **In mesh**, as a person sets two gears: their axes parallel, as far apart
  as their pitch radii together, `m (z1 + z2) / 2`, a space of one facing a
  tooth of the other. With the first tooth of each on the line between
  their axes, a gear of an even number of teeth is turned by half its pitch,
  180 / z degrees. A rack's pitch line lies on its pinion's pitch circle.
- Its body is its outline extruded and its bore cut, named `gear` (or
  `rack`) and `bore` as steps would name them. Its colour is the grey of
  steel, `#8a8f96`, unless `color` says another, and it weighs by its
  `material`, `density`, or `mass` as any object does.
- **In a run** ([world physics, "Gears"](world-physics.md#gears)) it is a
  body with its mass under gravity that touches by its teeth, each a convex
  piece of its own, with its hub (its bore filled) or a rack's back one
  more. It turns only on a joint of the world or a pin; without one it falls.
  Nothing in its file says how it meshes. A gear taken from another file by
  `file` touches by its hull or its convex pieces, as any object.

## How near objects come

Parts that fit have a gap between them that was meant: a lid that slides
into a shell, a board that clears a wall. That two objects share no space
does not say the gap is there.

- A report asked for with `"near": d` lists `near`: each pair of objects
  that share no space and whose surfaces come nearer than `d`
  millimetres, with the names of the two, `a` and `b` in the order of the
  file, and the least `distance` between them, true to a thousandth of a
  millimetre. Objects that touch are 0 apart.
- A pair in this list does not make a world not `ok`: how near two parts
  may come is for whoever designs them to say.
- Where one object lies inside a hollow of another without touching it,
  the distance is the least between the two surfaces.
- Only pairs whose boxes come nearer than `d` are measured, and a pair
  whose two bodies are those of the last time it was asked is not measured
  again: in a case of a trial with its board and its lid hinged
  (D172), the poses of a `vary` with `near` took 184 ms each where the base
  and the board were measured again at each, and 89 ms where they were
  not.
- The least distance of a pair is one number, and parts that touch
  somewhere are 0 apart, though the gap that was meant is elsewhere: a
  board rests on its posts and must clear the wall. So a report asked for
  with `"gaps": [["pcb.J1", "base.usb"], ["lid", "pin"]]` measures between
  the two things of each pair that are named: an object, or faces of an
  object written as its name, a dot, and a face name, which means every
  face whose name continues it. `gaps` gives each pair its least
  `distance`, to a ten-thousandth of a millimetre, and the point of each
  thing where they are that near, `from` and `to`. The two may be faces of
  one object: a wall's thickness is the gap between its two sides. A name
  that names nothing is refused in words. With `vary`, every pose has its
  `gaps`, and `least` the least of each over the whole way, between the
  poses too ([between the poses](#between-the-poses)).

## What a world weighs

- An object may have `density`: what a cubic centimetre of it weighs, in
  grams. It may instead be of a `material`, `"material": "aluminium"`,
  whose density, with the friction of its surface in a run, is a physical
  constant read from a published source ([world physics,
  "Materials"](world-physics.md#materials), D196): `PLA`, `PETG`, `nylon`,
  `aluminium`, `steel`, `stainless steel`, `brass`, `wood`, `rubber`, and
  `glass`. Its own `density` or `mass` takes the place of its material's. An
  object may also say how its material gives under a load and what of that
  it loses, `"elastic": { "modulus": 200, "poisson": 0.303, "loss": 0.003 }`:
  its Young's modulus in gigapascals, above 0; its Poisson's ratio, above −1
  and at most 0.5; and its loss tangent, from 0 to 1; the three together,
  its own or its material's where published sources gave all three, as for
  `steel` and `glass`. By them a ball or a cylinder resists rolling in a run
  ([world physics, "Rolling resistance"](world-physics.md#rolling-resistance),
  D225); a check does not use them. An
  object taken from a file weighs what that file says, unless the world that
  uses it says otherwise. A fastener weighs as steel, 7.85, unless its object
  says otherwise ([fasteners](#fasteners)).
- An object may be the body of a part of a board the world holds, off the
  board, as the case of a motor whose connector the board has:
  `"part": "pcb.M1"`. In a run it weighs that part's mass ([world physics,
  "Mass"](world-physics.md#mass), D196); `check`, `picture`, and `export`
  read it and leave it out.
- The report of a check gives each object that is a closed solid its
  `centre`, the middle of its mass for a body of one stuff, where the
  object stands in the world, and, with a density, its `mass` in grams.
- A world with a density on some object has `mass` in its report: the
  `grams` of the objects that have one together, the `centre` of their
  mass together, and `unweighed`, the objects that have none. So what a
  product weighs, and whether it stands on its feet or tips, is read from
  a check. With `vary` the pose of each value has the `mass` of the world
  as it stands there.
- A board in a world weighs by its `density` as one stuff, parts and all:
  for a board that matters to the balance, the weight of its heavy parts
  is given by objects of their own.

## How thin a body is

A part that is printed or moulded has walls that the process can make. A
body that is one closed piece says nothing of that: a pocket may leave a
floor of a tenth of a millimetre.

- A report asked for with `"thin": d` lists `thin`: for each object, each
  wall that is thinner than `d` millimetres, the thinnest first: the two
  faces it lies between, by their names, its `thickness` at its thinnest,
  and the point `at` the middle of the wall there. A wall is what lies
  between a point of the body's surface and the point where a straight line
  from it into the body, square to the surface, leaves the body again.
- It is measured on the body's mesh, from several points of each triangle:
  a flat wall is true to a thousandth of a millimetre, and a round one to
  twice how near the mesh lies to the body, a tenth of a millimetre for a
  usual part. A wedge is thin at its edge by this measure, and a rod
  thinner than `d` is a wall between its own face and itself.
- At most 20 walls of an object are listed, and `thinWalls` has their
  count where there are more. `d` is more than 0 and at most 100.
- A wall in this list does not make a world not `ok`: how thin a wall may
  be is for whoever makes the part to say.

## The command for agents

An agent runs the engine without the window, on the files of the folder it
works in. The command takes one JSON object, as BaseHalf's other commands
for agents do, and paths in it are taken from the folder the command runs
in:

- `basehalf --world '{"check": "enclosure.world.json"}'` builds the world
  and prints the report as JSON. It exits with 0 when the world is `ok`:
  every step built, every body is one closed solid in one piece, and no
  two objects share space; and with 1 otherwise, so that an agent can use
  it as it uses a test. An error of the file is printed in the same
  place, as `errors`, each with its `path`, `line`, and `message`.
  With `"near": 0.3` the report lists the pairs of objects that come
  nearer than that ([how near objects come](#how-near-objects-come)).
  A hole by what goes in it has the sizes it got in its step, `hole`, and a
  fastener its name, `fastener`
  ([holes by what goes in them](#holes-by-what-goes-in-them),
  [fasteners](#fasteners)).
  With `"faces": "shell"` the report gives that object its `faceList`:
  for each face of its body the `names` it has, what its surface is
  (`plane`, `cylinder`, `cone`, `sphere`, `torus`, or `other`), and a
  point `at` it, so that an agent sees what a step can name. A plain
  surface has its numbers too, where the object stands, so that what lies
  between two faces is worked out and not guessed: a plane its `normal`,
  the direction out of the body; a cylinder its `axis` (a point `at` it
  and its direction `along`) and its `radius`; a cone its `axis`, its
  `radius` at that point, and how much it `grows` for each millimetre
  along the axis; a sphere its `center` and `radius`; a torus its `axis`,
  the `radius` of its ring, and that of its `tube`. A pin of radius 1 in
  a hole of radius 1.1 about the same axis has 0.1 all round.
- `basehalf --world '{"picture": "enclosure.world.json", "out": "enclosure.png"}'`
  writes a picture of the built world, so that an agent can look at what it
  made. `view` is `iso` (the default: from the front, the right, and above),
  `below` (from the front, the right, and below), `front`, `back`, `left`,
  `right`, `top`, or `bottom`; `size` is
  `[width, height]`, by default `[1200, 900]`, each from 64 to 4096. Edges
  are drawn. The picture says its size and its directions: at the lower
  right a bar of a round length with its millimetres, and at the lower
  left the axes `x`, `y`, and `z` as the view sees them, red, green, and
  blue. The card's picture has neither. `"objects": ["lid", "board"]` draws only those objects, and
  `"hide": ["lid"]` every object but those. `"section": { "y": 0 }` draws
  the world cut open at the plane `y = 0` (`x`, `y`, or `z`): of each body,
  the part on the viewer's side of the plane is taken away, and the faces
  the cut leaves are drawn in a darker tone of the body's colour, so that
  what is solid is told from what is seen behind it. A view that looks
  along the plane is refused. A world with a failed step is drawn as far
  as it built. Where two of the drawn objects share space, that space is
  drawn over the picture in red, through whatever hides it, so that an
  agent sees where the report's interference is.
- `basehalf --world '{"export": "enclosure.world.json", "out": "enclosure.step"}'`
  writes the bodies in the format the end of `out`'s name says. `.step` or
  `.stp` is a STEP file (ISO 10303-21, protocol 214) of the exact solids,
  for machining and for other programs: each object is a solid of its own
  with its name and its colour, a plane is written as a plane, a cylinder,
  a cone, a sphere, and a torus as what they are, and every other surface
  as a B-spline; lengths are millimetres. `.stl` is a mesh, for printing:
  one closed mesh for each object, all in the one file, whose triangles lie
  within `tolerance` millimetres of the body (by default 0.05, or coarser
  for a body larger than 2 m; from 0.001 to 1). `"objects"` and `"hide"`
  choose the objects that are written, as they do for a picture.
  `.usda` is a USD file in its text form, for programs that show and
  render scenes: one mesh for each object under one root, with its colour,
  in millimetres with `z` up, as fine as an `.stl`. USD holds what was
  built and not the steps that built it: it is a file to give away, and
  the world file stays the source.
  `.dxf` is the flat outline of the bodies where a plane cuts them, for
  cutting a sheet: it goes with `"section"`, as `{"z": 1.5}`, and holds
  the outline of each chosen object in that plane, on a layer of the
  object's name. A straight edge is a line; an edge that is part of a
  circle is an arc of that circle, exact, and a whole circle is a circle,
  so that a hole is a hole to the machine. The file is in millimetres,
  and its two directions are those of the plane as it is seen from the
  end of its axis for `z` (`x` to the right, `y` up) and from the front
  or the right for the other two (`x` and `z`, or `y` and `z`). An
  outline with a curve that is no part of a circle, as where the plane
  cuts a cylinder at a slant, is not written, and the error names the
  face. A plane that meets no body writes nothing and says so.
  The same world gives the same bytes: the file says nothing of when it was
  written.
- `picture` and `export` print `{ "ok": true, "written": "<file>" }` for
  a world that is `ok`, and for one that is not the report that `check`
  prints, with `written`: they write what built all the same, and exit
  with 1. The folder of `out` is made where it is not there, as the board's
  `picture` and `export` make theirs (D190). A file that cannot be written
  all the same, and a request that writes nothing (no body was built of
  what it chose, a section takes every body away, a plane meets no body,
  the engine could not write the bodies), answer with the `error`,
  `"written": null`, and `"ok": false`, whatever the world is, and exit
  with 1: an answer with an `error` is never `ok`, as a board's is (D175).
- `basehalf --world '{"fastener": "M2.5x8 ISO 4762"}'` says what a
  fastener is, without a world, as `basehalf --board '{"footprint":
  "soic8"}'` says what a footprint is ([fasteners](#fasteners)):

  ```json
  {
    "ok": true,
    "fastener": "M2.5x8 ISO 4762",
    "is": "a socket head cap screw",
    "standard": "ISO 4762",
    "thread": "M2.5",
    "pitch": 0.45,
    "head": { "diameter": 4.5, "height": 2.5 },
    "socket": { "across": 2, "depth": 1.1 },
    "length": 8,
    "lengths": [4, 5, 6, 8, 10, 12, 16, 20, 25],
    "box": { "min": [-2.25, -2.25, -8], "max": [2.25, 2.25, 2.5] }
  }
  ```

  A countersunk screw has the same fields, its `head` a cone whose
  `diameter` is at its top; a nut has `across` and `height`, a washer
  `hole`, `outside`, and `thickness`, and a standoff `across` and
  `length`; a nut and a standoff have `bore`, the diameter of the hole of
  their thread. `box` holds the fastener in its own directions, and so says
  where its `z = 0` is. `standard` says, for a standoff, that no standard
  fixes its sizes and whose they are. A name that is not read is answered
  with its error, in the words of the reader of a world file, and exits
  with 1. An inch fastener (D214), as `{"fastener": "1/4-20x1/2 socket
  head"}`, is answered so too, every size in millimetres, with its
  `threadsPerInch`, and its `lengths` in inches as its name writes them.
- `basehalf --world '{"hole": "M2.5"}'` says the holes of a thread
  ([holes by what goes in them](#holes-by-what-goes-in-them)): its
  `diameter` and `pitch` with the `standard` they are from, and in
  diameters `clearance` in each series, `tap`, `pilot`, `insert` with its
  `length`, and the `counterbore` and the `sink` for the heads of that
  thread that the standards have, each with the `standard` it is from; a
  figure that is a maker's says so there. A thread the table does not have
  is answered with its error and exits with 1. An inch thread (D214),
  `{"hole": "1/4-20"}`, is answered in millimetres too, with its
  `threadsPerInch` and its tap drill's name, as `"#7"`.

The command reads the world file and writes only the file named by `out`,
and it does not need a window of BaseHalf to be open. It refuses an `out`
that is a world file.
The [agent skill](agent-skill.md) describes the format of a world file and
this command.

## The card

- A world file is a card of the canvas like every item. Its card shows a
  picture of the built world from the direction of the `iso` view, with near
  and far as the [world view](#the-world-view) opens on it (D215), on the
  card's own background, at the size of an image card with the proportions
  4:3, which the user does not change. The `iso` picture of the command
  stays parallel.
- The picture is made in the window when the card first shows and after the
  file changes, and kept in the application's cache, as the covers of
  documents are; a card at rest holds no 3D view.
- Until its first picture is made, the card shows the grey face of a file
  card with the glyph of a world and the word World. When the file changes,
  the picture that is there stays until the next is made: the card never
  goes back to grey for a change.
- A world with an error of the file shows the grey face with the first
  error's words, and under them its place and line.
- A world with an error of a step shows what built, and a mark at its lower
  left corner. The mark's hover says how many steps failed, how many
  bodies are not closed solids, and how many bodies are closed and in
  several pieces that do not touch: "1 body is in several pieces".
- An object that could not be taken from its file
  ([objects from other files](#objects-from-other-files)) is counted in
  the mark as a failed step is, in words of its own: "1 object could not
  be built". Two objects that share space
  ([objects that share space](#objects-that-share-space)) mark the card
  too: "1 pair of objects shares space". The hover says each count that is
  not zero, in this order: steps, objects, bodies that are not closed,
  bodies in several pieces, pairs.
- A world of which nothing built shows the grey face with the error of the
  first step that failed and its place; a world without an object says "No
  objects". When the first thing that failed is an object that could not
  be taken from its file, the face says that error, which names the file,
  and under it the place of the object in the world file.
- When the engine itself fails, or the file cannot be read, the grey face
  says so in words. That is not kept: the next window builds again. So it
  is for a build in which something failed that is not the files', as
  the libraries of boards that could not be loaded
  ([a board in a world](#a-board-in-a-world)): the card shows what built,
  and it is not kept.
- The picture is kept for the file's path and the version of its content. A
  world file under a new name is built again there.
- The picture of a world that uses other files is of all of them. What is
  kept with it records each file the world uses, through however many
  files, and each file one of them shares sizes with
  ([sizes that files share](#sizes-that-files-share)), with the version
  of its content, or that it was not there; the
  counts of the mark are kept too, so that a card is marked without a
  build. The kept picture holds only while the world file and every one
  of those files still have their versions: a picture made before a part
  changed is made again, also by the next window.
- In a running window, when a file that a world uses changes, appears, or
  goes, the card of the world shows the picture it has until the new one
  is made, as after a change of the world file itself, and never the grey
  face in between. A change that the window is told twice builds once.

## The world view

A world file opens in Card Detail in the world view, its only projection
besides Source.

- **Two states** (D215). A world that can run has a switch at the top of
  the view, in the middle of its room: **Arrange** and **Run**. The view
  opens in Arrange, where the world stands still and a hand changes it. In
  Run the world runs, and no hand changes its files
  ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)).
  A world that cannot run has no switch: it is in Arrange. A room narrower
  than the switch and its margins, 140 pixels, does not show it.
- **Opening.** The view opens on the look of the card's picture: from the
  front, the right, and above, with the bodies fitted to the room the panel
  leaves ([where the panel is](#changing-a-world-by-hand)). So the card and
  the view it opens into show the same thing.
- **Near and far** (D215). What is nearer to the eye is drawn larger, as an
  eye or a camera sees it. In a fitted look the eye stands three and a half
  radii from the middle of the bodies: the middle is that of the box around
  all that is shown, and the radius the way from it to the farthest point of
  a body. The card's picture is drawn from the same place, so that a world
  looks the same on its card and in a view of any proportions. Zooming
  carries the eye toward the point under the pointer or away from it; how
  wide the view looks is what the last fit gave it. Nothing nearer to the
  eye than a hundredth of its way to the middle of what it looks at is drawn
  or picked.
- **Straight along an axis.** A look straight along an axis, which the axes
  at the corner give, is parallel: a drawing of one side of the world, in
  which a length across the view is as long near as far. Moving and zooming
  keep it, and a turn gives back the look with near and far.
- **Looking.** A drag with the main button turns the world about a point
  that stays where it is in the view: the middle of what the look was last
  fitted to, all that is shown or the object of a look at one object, or,
  after a hand moved or zoomed the look, the body in the middle of the view.
  Where no body is there, it is the middle of the bodies. The world stays
  upright (`z` stays up in the view): a drag to the side turns it about `z`,
  half a degree for a pixel, and a drag up or down tilts it, and stops one
  degree before the eye stands straight above or below. A two-finger scroll
  moves it, a pinch zooms it at the pointer, and
  a mouse wheel does what it does on the canvas (by the canvas's setting of
  the wheel, and the other with the zoom key held;
  [canvas wheel gestures](canvas-wheel-gestures.md)). A drag with the
  middle or the right button moves the world, as it moves the canvas. What
  is under the pointer when a move or a zoom begins stays under it: the body
  there, and where there is none, the plane through the middle of what is
  looked at. The
  keys that zoom the canvas zoom the world while it has the keyboard, a
  quarter larger or smaller at each press, and the key of the canvas's Zoom
  to 100% fits the world ([each part zooms by itself](zoom.md)). The arrow
  keys turn the world by 15 degrees. At the bottom left, where the canvas
  has its zoom, the view has Zoom Out, the zoom, Zoom In, and Fit, and in
  Run, Stop or Run after them with the world's time
  ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)). The zoom
  reads as a share of the size at which the world last fitted the view,
  from 5% to 20,000%. Fit fits the world from the direction it is seen
  from: the objects that are not hidden, where they are shown, in the room
  the panel leaves.
- **The look at one object** (D215). A double-click on an object, in the
  view or on its row in the panel, fits the look to that object, from the
  direction it is seen from. 100% stays the size at which the whole world
  fits, and Fit goes back to it. A double-click on nothing does what its two
  clicks do.
- **The axes at the corner** (D215). At the top right of the world's room a
  small figure shows how the axes lie in the view: the ends `x`, `y`, and
  `z` in the colours of the axes with their letters, and the three opposite
  ends smaller and without one, what is nearer to the eye drawn over what is
  farther. A press on an end looks straight along that axis from the end's
  side: on `z` from above, with `x` to the right and `y` up, and on `x` and
  `y` with `z` up. When the eye is at that side already, the press looks
  from the other. What the look was last fitted to is fitted to the view
  from there: the world as it opens and after Fit, or the object of a look
  at one object. After a hand moved or zoomed the look it is the world, when
  all that is shown is in the view; otherwise what is in the middle of the
  view stays there, at its size. Each end is a button with a name ("Look
  from +x") and that name as its hover; the Tab key reaches it, and a press
  leaves the keyboard on the world. The figure is there in both states,
  while the room has place for it beside the switch, which is 320 pixels;
  the strip has its place in a narrower one. The letter of an end that
  another end covers is not drawn.
- **A look that goes to its place.** Fit, a look at one object, and a look
  along an axis go there in a fifth of a second, and at once with reduced
  motion. A gesture on the way takes over from where the look is. The
  opening, and a turn from a parallel look, are at once.
- **The ground and the axes** (D215). In Arrange the view shows where the
  world's zero is: a grid on the plane `z = 0` that goes to the horizon and
  fades there, with the `x` axis as a red line and the `y` axis as a green
  one through the origin. A cell of the grid is 1 mm or a power of ten of
  it, and every tenth line is stronger: the finest lines that are drawn
  stand at least 6 pixels apart, and lines fade in and out as the eye comes
  nearer and goes away. The bodies hide the grid, and it hides nothing. From
  below it is drawn at half its strength. In a look straight along `x` or
  `y` the grid lies in the plane that faces the eye, behind everything, with
  the two axes of that plane, `z` in blue. The grid shows a plane and is no
  thing of the world: nothing stands on it when the world runs, a click
  passes it, and no look is fitted to it. In Run it is not drawn.
- **Drawing.** A body is lit as on its card: by a light that follows the
  eye, with light from everywhere under it, so that no face is black; a
  round face is smooth and the line between two faces sharp. Edges are
  lines 1.25 pixels wide, which a body before them hides. The world is
  drawn when something changed and never in between, at the pixels of the
  screen, and the view gives its graphics context back when it closes.
- **Pointing.** A click on a face selects it and its object: the face is
  tinted and its edges are drawn stronger, and the names of the object and
  the face show at the bottom of the view. For an object taken from
  another world file, the hover of those names adds the file, from the
  workspace folder: "lid: lip.side.2, from parts/lid.world.json". A face
  that a step cut into
  pieces is selected with every piece of its name. A click on nothing
  selects the world. Escape clears a selection, and with no selection it
  closes Card Detail. Which face lies under the pointer is worked out in
  the window, from the triangles the view draws, where the view draws them.
  A click passes what is hidden, what is seen through, and what a section
  takes away, and a click on the face a section cut selects its object
  ([looking inside](#looking-inside)). While the world runs, a press on the
  body of a control presses its board's button and selects nothing. A
  trail that a run draws is no object, and a click passes it
  ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)).
- **Several objects** (D215). With Shift held, a click on an object, in the
  view or on its row in the panel, adds it to what is selected, and takes it
  out when it is selected already; on nothing it changes nothing. With two
  or more objects selected no face is: the edges of each are drawn stronger,
  the bottom of the view says how many there are (`3 objects`), with their
  names as its hover, and the panel says the same where it has the place of
  one. One handle moves and turns them together, and Delete removes them
  together ([changing a world by hand](#changing-a-world-by-hand)). A click
  without Shift selects what it meets alone. After a build the objects that
  are still there stay selected.
- **What agents see.** The selection is recorded for agents as a part of a
  world ([the selection agents can see](selection-for-agents.md)):
  `selected: "world"` with the file's `path`, and, while a face is selected,
  `object`, `step`, `face` (its name), and `point` (where the click hit, in
  the world's millimetres, to 0.001). While an object is selected by a line
  of what did not build, by its row in the panel, or by a click on a face a
  section cut, `object` alone. While several objects are selected, they are
  the list `objects`, each with its `object`, in the order they were
  selected (D215). An object taken from another world file has
  `file` after `object`, in each case
  ([objects from other files](#objects-from-other-files)). While a joint is
  moved in the view, `point` is where the click met the face, moved back
  with its object to where the file has it: the record is of the file
  ([joints in the view](#joints-in-the-view)).
- **Changes of the file.** When the file changes on disk, the view builds
  again and keeps the direction and the zoom of the look. A selected face
  stays selected while a face of its name is left on its object. A change
  of a file the world uses, and such a file that appears or goes, is
  followed in the same way, after the same short wait, and the view
  builds only when what it read differs from what it shows. A change that
  is told while a build runs, of files that hold what is being built,
  starts no build and leaves that one to be shown.
- **Errors.** An error of the file takes the place of the view, with its
  place and line, and Source is one click away; the look is kept for the
  file put right, and nothing is selected. Errors of steps are listed in a
  strip at the top of the view, under the switch of the two states and left
  of the axes at the corner, one line each (`shell: feet:` and the
  error), with a line for a body that is not one closed solid (`lid: The
  body is not one closed solid.`) and for a body that is closed and in
  several pieces, which says how many (`lid: The body is in 4 pieces that
  do not touch.`), and a click on one selects its object, whose edges are
  drawn stronger. An object
  that could not be taken from its file is a line of the strip too, its
  name and the error (`lid: The file lid.world.json is not there or cannot
  be read.`), and the other objects are drawn. After these lines the strip
  has one for each pair of objects that share space, the two names and the
  volume with three figures: `shell and lid share 85.3 cubic mm`, or
  `shell and lid share space` for a pair whose volume could not be
  measured ([objects that share space](#objects-that-share-space)). A click
  on it selects the first of the two. The space the two share is drawn in
  the world ([where objects share space](#where-objects-share-space)). When
  the engine itself fails, the strip says so in one line with the engine's
  message, what was built before stays in view, and the next change of the
  file is built again. The lines of a run stand after these, and the text
  each board of a running world sends, with its field, after the lines
  ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)).
  The strip is drawn again only when its lines change, so that a line under
  the pointer stays the element a click began on while the world runs.
- **While building.** The world of the last build stays in view until the
  next is ready. The first build of a file shows the card's picture until
  then: Card Detail fades in with the world when it is built within its
  wait, and otherwise with its own background, on which the world appears.
  A world with no object says so in one line.
- **The keyboard.** The view takes the keyboard when Card Detail has
  opened, without a ring
  ([opening and closing Card Detail](card-detail-opening.md#the-keyboard)).
  A press of a control of the view leaves the keyboard on the world.

## Changing a world by hand

**A person changes a world by changing its file, through the world.** Each
change of a hand is one value of the file, the same file an agent writes.
BaseHalf writes that value and leaves every other character of the file as
it is, its comments and its layout too. The world is then built from the
file, as after any change of it: there is no second state beside the file.

- **The numbers.** The world view has a panel at its right, which a button
  of Card Detail's header shows and hides; the view remembers which for the
  window. The panel shows, from the top, while the world runs the numbers of
  the run ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)),
  the objects of the world and the section ([looking inside](#looking-inside)),
  and then its numbers:
  - the parameters the world takes from the files it shares sizes with
    ([sizes that files share](#sizes-that-files-share)), each with its
    name: those of one file together, under the path of that file from
    the workspace folder, in the order the world has them;
  - the world's `parameters`, each with its name;
  - while an object is selected, where it stands: `at` and `rotate`, three
    numbers each;
  - while a face is selected, the step that made it, by its name and what
    it does, and every number of that step with the name of its field
    (`radius`, `wall`, `from` as three numbers, the numbers of its profile).
    For a face of a copy, that is the step of the copies.
  In Run the fields show the same and cannot be changed (D215).
  For an object taken from another file, the object's place is in the
  world's own file and its step is in the part's file: the panel says the
  part's file above the step, and a change there is a change of that file,
  and so of every world that uses the part. A shared parameter is in the
  file that is said above it, the file it is written in, also when the
  world reaches that file through another: a change there is a change of
  that file, and so of every file that shares it.
- **Where the panel is.** The panel is shown when a world first opens. It
  stands at the right of the view, 288 pixels wide and as tall as the view,
  and scrolls by itself (D181). While the view is at least 900 pixels wide
  it stands beside the world, as the reader's panels stand beside the page
  ([PDFs and books](documents-and-books.md#the-panels)): the world takes the
  room left of it, and keeps its scale and the point in the middle of that
  room when the panel comes and goes. In a narrower view it lies over the
  world, with a shadow, and the world keeps its size and its look when it
  comes and goes; the opening and Fit fit the world to the room it leaves.
  The strip at the top and the names at the bottom keep to that room. The
  button is **Hide Panel** while the panel is shown and **Show Panel**
  while it is not, with BaseHalf's hover and the icon of a panel at the
  right, and stands in the header before Close
  ([layout controls](layout-controls.md#card-detail)). The choice is kept
  as the reader of a PDF keeps its panels: for the windows of this profile
  on this machine. A press on the button, or in the panel beside its
  fields, leaves the keyboard where it is. While an error of the file takes
  the place of the world, the panel is gone with it and the button does
  nothing.
- **What the panel lists.** The numbers are read from the text of the
  files, in the order the files have them, and each field shows the
  characters that are written there: `100.0` stays `100.0` until it is
  changed. A list of numbers is one row; each offset of `copies` is a row
  named for the copy it makes (`copy 2` for the first, as that copy's faces
  are named `post#2`), and each point of a polygon a row (`point 1`). The
  numbers of a profile and of a plane given by directions are rows under
  their own names (`slot`, `center`, `round`, `normal`). A parameter
  written with a `range` is the row of its `value`, which a change writes,
  and a joint of the world's own file has its slider under the field
  ([joints in the view](#joints-in-the-view)); the numbers of a range are
  not shown. Where an object
  stands is shown with zeros while the file does not say it, under the
  letters `x`, `y`, and `z`. What is no number is left out: names, `do`,
  `mode`, the choices of `edges` and `open`, a plane or an axis named by
  its letters, and the face a profile is drawn on. With nothing selected
  the panel says "No object selected" under the parameters, and with an
  object selected by a line of the strip "No face selected" under where it
  stands. With several objects selected it says how many, `3 objects
  selected`, and has no place and no step. The parameters of a part's file are not shown: the fields of its
  step show the expressions that use them. The shared parameters have the
  heading "Parameters" as the world's own have, with the file above it as
  the step of a part has its file. Of a shared file's parameters the
  panel shows those the world's own text names: a file of sizes holds
  those of every part that shares it, and the panel of one part is not
  the list of them all. The file of sizes itself opens to all of its own.
  A shared file of which the world names no parameter is not listed. They are read from the text of the shared file
  as it was when the world was built.
- **A field** shows what the file has: a number as written, or an
  expression as written. Typing a number or an expression and pressing
  Enter, or leaving the field, writes it. The arrow keys up and down change
  a number by 1, with Shift by 10 and with Alt by 0.1, and write it at
  once. A field that holds an expression takes the arrows as text. What is
  typed is checked before it is written: text that is no number and no
  expression of the file's parameters is not written, the field says why
  under it, and Escape puts back what the file has.
  - A number is digits with a point, a sign, or a power of ten, and is
    written as a number in the shortest text that reads back the same,
    with its digits written out: `2.50` is written `2.5`, and never
    `1e-7`. Anything else is an expression and is written in quotes as it
    was typed. A parameter's expression uses the parameters named before
    it, as the file reads them. In a file that shares sizes, an expression
    may name a shared parameter; the expression of a shared parameter
    uses the parameters of its own file that are named before it, and
    those that file shares.
  - An arrow key keeps as many decimals as the number or the step has: 0.2
    and 0.1 make 0.3.
  - A value with which the file would be no world is not written either: a
    radius of 0, a box without a height. The field says the words the file
    would be refused with. Such a file would build nothing, where a step
    that fails still shows the rest (what does not build, below). A value
    of a shared parameter with which the world that is shown would be no
    world is not written either, in the words the world would be refused
    with: a width of 0 in the file of sizes leaves a box of the world
    without a size.
  - After a write the field keeps the keyboard, shows the value as the file
    has it, and has that text selected, also through the build that
    follows: the next number is typed at once. A field of a number that the
    files still have is the same field after a build.
  - A text that is refused stays in the field, with the reason under it,
    while the field has the keyboard. A field that is left with such a text
    shows what the file has again and keeps the reason until something is
    typed into it or the file changes.
  - Escape in a field puts back what the file has and gives the keyboard
    to the world. It clears no selection and does not close Card Detail.
  - An expression longer than its field has BaseHalf's hover with all of
    it.
- **Moving and turning an object** (D215). A selected object shows one
  handle at the middle of its box, with all that a hand does to its place:
  three arrows, along `x`, `y`, and `z`, each of which moves it along its
  axis; three squares, each of which moves it in the plane of two axes; and
  three rings, about `x`, `y`, and `z`, each of which turns it about its
  axis through the middle of its box. The handle stands along the world's
  axes, however the object is turned. No handle changes a size: the size of
  a part is a number of its steps. With several objects selected the handle
  stands at the middle of the box around them all and moves and turns them
  together.
  - A move goes by whole tenths of a millimetre along each axis and a turn
    by steps of 15 degrees, both counted from where the drag began; with the
    zoom key held, a move goes by any amount and a turn by tenths of a
    degree. The object moves in the view while it is dragged, and the file
    is written when the drag ends. A drag that ends where it began writes
    nothing.
  - An object that a joint moved in the view away from where the file has
    it has no handle: its place is written where the file has it
    ([joints in the view](#joints-in-the-view)). Nor has a hidden object
    ([looking inside](#looking-inside)), and with several objects selected,
    nor have they while one of them has none. In Run nothing has one.
  - The handle is as large at every zoom: where their axes lie across the
    line of sight, the rings have a radius of 52 pixels, the arrows go from
    60 to 96 pixels from the middle, and the squares from 10 to 30 along
    both their axes. A square lies on the side of the middle that is nearer
    to the eye, where no ring runs over it, and stays on that side while it
    is dragged. What turns towards the eye is drawn shorter; an axis of
    which the view shows less than three tenths has no arrow, and a plane
    that is seen at less than 12 degrees has no square. Of a ring the half
    that is nearer to the eye is drawn and can be pressed, and of a ring
    that faces the eye, all. The handle is drawn over the bodies, the lines,
    and the shared space, its squares over its rings, and its arrows over
    both.
  - A press takes what is drawn under it: the nearest arrow within 5 pixels,
    or else the square it is in. Where neither is, it takes the nearest
    arrow or ring within 9 pixels; everywhere else a press is on what lies
    there. A press on the handle turns no look. One that moves no farther
    than a click, 3 pixels, moves nothing and is a click on the body under
    the handle, so that a face the handle lies over can be selected; where
    no body is, it changes nothing. What a press would take is drawn
    stronger while the pointer is over it.
  - A move follows the pointer: along an arrow, the place that was pressed
    stays under a pointer that follows the arrow, and a movement across it
    moves nothing; in a square, the place that was pressed stays under the
    pointer. A turn is the angle the pointer goes around the middle in the
    plane of its ring; for a ring that is seen from its side, within 15
    degrees, the way along the ring.
  - While a part of the handle is dragged, only that part shows, and what
    it did stands beside it, inside the view: `12 mm`, `12, -3 mm` for the
    two axes of a square, `45°`. Escape puts the object back and writes
    nothing, whatever the pointer does until it is let go.
  - Letting go of an arrow writes one number, the coordinate of `at` along
    the arrow, and of a square the two, each as a number with at most six
    decimals. The others stay as they are written, an expression too; an
    expression in a coordinate that moved gives way to the number. Letting
    go of a ring writes `rotate` in the same way, with the angles from -180
    to 180 nearest to those the file had, and the coordinates of `at` that
    change, since the middle of the box stays where it is and the origin of
    the object goes around it. Where an object without `at` or `rotate`
    needs it, it is given the list, as the last field before its `steps`,
    its `file`, its `board`, or its `fastener`, on a line of its own where
    that field has one.
  - An object with a `turn` is turned by it after `rotate` and `at`
    ([parts that move](#parts-that-move)): what is written is the `at` and
    the `rotate` with which the object stands, so turned, where the hand
    put it. A move along one axis then changes more than one coordinate,
    when the file has the object turned.
  - The body stays where the hand left it until the world is built from
    the file. A build that comes while the handle is dragged ends the drag
    and shows what the file has.
- **Removing an object.** Delete or Backspace, with an object selected and
  the keyboard on the world, takes the object out of the file, and each of
  several.
  - The key is a command, **Remove Selected Object from World**, as the
    keys of the canvas are commands ([canvas keys](canvas-keys.md)): Delete
    and Backspace, and Command+Backspace on a system with a Command key.
    It acts while the world has the keyboard, an object is selected, and
    the view is in Arrange. In
    a field of the panel the keys edit the field's text.
  - The object goes with the comma that parted it from its neighbour, and
    with its own lines where it has lines of its own. A comment after it on
    its last line goes with it; comments on lines of their own stay, as do
    those of its neighbours. Nothing is selected afterwards.
- **One step of undo each.** Every such change is a step of the canvas's
  undo, as a change of a file in place is
  ([exact undo](exact-undo.md#changing-files-in-place)): Cmd+Z in the world
  view puts the file back, and the world follows. A file with changes that
  are not saved in Source is not changed: the panel says so.
  - A step is named for what it did: "Change wall" for a parameter, of
    the world's own file or of a shared one, "Change radius of post" for a
    number of a step, "Move lid" and "Turn lid" for where an object
    stands, "Remove lid", and "Move 3 objects", "Turn 3 objects", and
    "Remove 3 objects" for several, which are one step together. A change
    of a shared parameter is one step, of
    the shared file: undo puts that file back, and every card and view
    that shares it follows.
  - Cmd+Z and Shift+Cmd+Z in a field of the panel undo and redo the
    field's own typing while it holds text that is not written, and
    otherwise the steps of the canvas, as on the world.
  - The versions of the file that these steps keep for undo are deleted
    when the window closes, and none goes to the Trash: the file is still
    there, and a change of what it says ends with its window as the
    history of typing in a note does. Forty presses of an arrow key leave
    nothing behind.
  - Each change reads its file as it is at that moment, so that what an
    agent wrote since the last build is kept, and the world is built once
    for it, at once.
  - A change that is not written says why: under its field for a typed
    text; at the top of the panel for a move or a removal, and in the
    strip while the panel is hidden. The reason goes with the next change
    or selection. A part outside the workspace folder is refused there
    too, and so is a shared file outside it: a step changes files of the
    workspace.
- **What does not build.** A change that makes a step fail is written like
  any other: the file is the user's, the strip says what failed, and undo
  takes it back.
- **What stays selected.** After a change the same object and face are
  selected while they are still there, so that a number can be changed
  again and again. The look stays too. When the selected face is gone,
  and with it the field that had the keyboard, the world takes the
  keyboard.
- What a hand does not do in this part: add a step or an object, or change
  a name, a mode, or a choice of edges. An agent does these, or Source.

## Where objects share space

In the world view, the space two objects share is drawn in the colour of a
problem, over the bodies and through them, so that a person sees where they
meet and how much. The two bodies keep their own colours; their edges are
drawn as every body's. A click on the line of the strip that names the pair
selects its first object, as before.

- The colour is the one of the words that say so in the strip. The edges of
  the shared space are lines of it, as wide as the lines around what is
  selected; its faces cover what is behind them by half, once for each
  point of the view, however many of them lie behind each other there.
- Nothing of a body hides the shared space; the lines around what is
  selected stay under it, and the handle of a selected object over it.
- The view asks the engine for the bodies and the pairs together, and the
  space of each pair comes with it as a mesh. The space is what the last
  build found: while the handle is dragged it stays where it was.

## Looking inside

A product is parts inside parts: a board in a case, screws in posts. A
person looks inside a world without changing its file (D181).

- **The objects.** The panel lists the objects of the world at its top,
  under the heading "Objects", in the order of the file: each is a row of
  its name and two buttons, **See Through** and **Hide**, each pressed
  while it holds, with BaseHalf's hover. A click on a name selects the
  object, as a line of the strip does, and the row of the selected object
  is marked. A press on a row leaves the keyboard where it is.
  - A hidden object is not drawn and not pointed at, and Fit leaves it
    out. Its row shows the eye closed, and its name is dimmed.
  - An object seen through is drawn in its colour at a quarter of its
    strength, with its edges at a third of theirs, and a click passes it to
    what is behind. Its row's button shows an open circle, where it shows a
    full one for a solid object.
  - What is hidden and what is seen through stays so through every build,
    by the object's name, while the world has an object of that name, until
    the view closes. It changes nothing in the file, the card, the record
    for agents, or the checks: the space two objects share is drawn whether
    or not one of them is hidden or seen through.
- **The section.** Under the objects, **Section** has the buttons `x`, `y`,
  and `z`. A press on one cuts every body at the plane across that axis, at
  first through the middle of the box of the objects that are not hidden;
  a press on the one that is pressed takes the section away. While a
  section is on:
  - a slider under the buttons moves the plane from one end of that box to
    the other, by a hundredth of a millimetre, and a field beside it says
    where the plane is, as `y = 12.5`, in millimetres, and takes a typed
    number, at Enter or when it is left; a place beyond the box stands at
    its end, and Escape in the field puts back where the plane is and gives
    the keyboard to the world;
  - of every body, the part on the side of the plane where the eye is is
    taken away, as the command's picture takes it
    ([the command for agents](#the-command-for-agents)); the side follows
    the eye, so that the view turned past the plane shows the other half
    cut;
  - where the plane cuts a closed body, the cut is filled, flat and at the
    plane, in the body's colour darkened to 0.62 of itself, the tone of the
    cut faces of the command's picture, so that what is solid is told from
    what is hollow. The fill is drawn from the body's triangles: the part
    of the plane inside a body is where a line from the eye crosses the
    body's faces beyond the plane an odd number of times, a line through
    the side two triangles share crossing once. A body that is not closed,
    and a body seen through, are cut and not filled;
  - the space two objects share is cut as the bodies are;
  - a click on a fill selects its object, and what the section took away
    is not pointed at.
  The section stays through every build, and goes with the view. While the
  objects that are not hidden have no length along the axis, the buttons
  do nothing.

## Joints in the view

A parameter with a `range` is a joint ([the world file](#the-world-file)):
the angle of a lid, the travel of a slide. The view moves a joint and writes
nothing (D181).

- **The slider.** Each joint of the world's own file has a slider under its
  field in the panel, from the lowest value of its range at the left to the
  highest at the right, with the value it stands at beside it, and a small
  mark on its track where the file has the value. A drag or a press on the
  track moves the joint, and so do the arrow keys on a slider that has the
  keyboard, by a hundredth of the range, with Shift by a tenth, and Home
  and End to its ends. The joint stands on the grid on which its check finds
  the places of the way, the `within` that `vary` takes by default: 0.1 for
  a range of 120, so that a value a line of the check moves it to is one the
  slider stands at. A press on the slider leaves the keyboard where it
  is. A parameter the world takes from a shared file, and one without a
  range, has no slider.
- **A preview.** While a joint stands at another value than the file's, the
  world is shown at that value: a preview. The file is not written, the card
  shows the world as the file has it, and the field shows what the file
  has. Letting go of the slider keeps the preview. Under the slider
  **Write** writes the value into the file, at the parameter's `value`, as
  a typed number is written and as one step of undo ("Change open"), and
  **Reset** puts the world back as the file has it; the two can be pressed
  while the joint stands at another value than the file's. Escape on the world
  does what Reset does in Arrange, after it ends the drag of the handle and
  before it clears a selection. In Run no joint has Write (D215). A preview
  of a joint ends when the file comes to have
  its value, and stays through every other build.
- **The values of the joints.** The values the joints stand at in the view
  are the view's own, held apart from the values of the file, by the
  parameter's name. The slider sets one; what moves the world takes them
  all together, so that more than a slider may set them, several at once
  and many times a second. However often they change in the time of one
  frame, the pose is worked out once, for the frame. A run of the world
  sets them as it moves the joints, and the joints without ends that a drive
  moves among them, which have no slider
  ([running a world, "A run in the world view"](world-running.md#a-run-in-the-world-view)):
  while it runs, the slider of a joint that a drive moves shows the run's
  value and takes no drag, and has no Write and no Reset, and the slider of
  another sets its joint in the run too.
- **What moves.** The world is read at the values of the joints, in the
  window. Where each object is made by the same steps at those values as in
  the world that is drawn, each body is moved by the change of its
  placement alone, in the window, and the pose is drawn in the next frame:
  nothing is built. Where a value changes the steps of an object, as a size
  does, the worker builds the world at the values, keeping every body that
  did not change, and the pose that is shown stays until the new one comes;
  while the slider moves, only the newest value is built. While the world
  runs, such an object is moved by its placement alone, and the strip says
  so. At a value at which the file is no world, nothing new is shown, and
  the reason stands under the slider.
- **What shares space at a pose.** The worker checks the world at the pose
  for objects that share space, the newest pose only, and while the world
  runs a pose that has stood still for a tenth of a second. The space each pair
  shares is drawn in the colour of a problem once the answer is of the pose
  that is shown, and the strip says the pair
  ([where objects share space](#where-objects-share-space)). The space the
  file's world shares is not drawn while a preview moves an object.
- **What the check found.** For each joint, after each build of the view,
  the worker checks the world as `"vary": "<joint>"` checks it
  ([parts that move](#parts-that-move)): 11 poses over the range and what
  lies between them ([between the poses](#between-the-poses)), with the
  bounds of D172 and D176, a joint after the other in the order of the
  file, with a builder of its own. The least gap of every pair that moves
  is searched, as for a pair that `gaps` names, where `vary` tells only a
  pass of such a pair. It gives way to the view's own builds between each two of its
  builds, and a check that is no longer wanted, after a change of a file
  or when the view closes, stops. Its answer is drawn on the joint's
  slider:
  - each stretch of the range where the world is not ok, from limit to
    limit or to an end of the range, is drawn on the track in the colour of
    a problem, and a line under the slider says what is wrong there, from
    the first value at which it is wrong to the last: `base and lid share
    space from 105 to 120`, or a body that fails there, `lid: The body is
    not one closed solid. from 30 to 32`. A part of a board is named by its
    step, as `pcb.J2`;
  - the least gap of the motion: of the pairs that move to each other, those
    that never touch along the way and whose gap is not the same at every
    pose, the pair that comes nearest, with a mark on the track at the value
    where it does, and the line `least gap 1 mm at 0: pcb.J2 and lid`, the
    distance with three figures and the two in the order of the file. A
    lid that rests on its base touches it, and a pin keeps the same gap in
    the hole it turns in: neither says how near the parts pass. Where the
    world is shown at that value, by the file or by a preview, and every
    other joint where the file has it, a short line joins the two points of
    the gap over the bodies, with the distance beside its middle;
  - a press on such a line moves the preview to its value: the first value
    at which the world is not ok, or the value of the least gap;
  - where the check did not search the whole way (`unrefined` or
    `unsearched`), a line says `not searched all the way`.
  Until the check of the files that are shown has answered, the slider shows
  nothing of it.
- **Pointing in a preview.** A click selects the face it meets where the
  face is shown; what agents see is of the file
  ([the world view](#the-world-view)). An object that the preview moved has
  no handle ([changing a world by hand](#changing-a-world-by-hand)).

## Colours

A body is the colour its object gives it, and light grey when it gives none;
edges are dark. These are the world's own colours, as a photograph's are its
own: they are the same under every theme, on the card, in the view, and in
a picture made for an agent. What BaseHalf draws around a world (what is
behind it in the view, the strip of errors, the panel of numbers) is
BaseHalf's and follows [light and dark](light-and-dark.md). What it draws on
the bodies lies on the user's material and has registered colours of its
own: the tint of a selected face and the lines around it, and the handle of
a selected object, red along and about `x`, green `y`, and blue `z`, each
part with a white rim that keeps it apart from a body of its own colour; a
square has the colour of the axis it stands across. These
are the same under every theme. The axes on the ground and at the corner
have the colours of the handle, and the grid a colour of its own for light
themes and dark ones, since it lies on what is behind the world (D215). The
space two objects share has the
theme's colour of an error, as the strip's words have, and so have the
stretches of a joint's slider where the world is not ok. A section's fill
is the body's own colour darkened to 0.62 of itself, and a body seen
through is its own colour at a quarter of its strength. The line of a
least gap has the colour of the lines around what is selected, with a white
rim as the arrows have (D181). While a world runs, an object that shows a
board's body is drawn from its own colour toward the colour of heat,
`#ff4814`, by how hot the body is, and a trail in its `color` or its
object's (D189): both are the world's own, the same under every theme, as
a lit lamp's are.

## The engine and what ships

- The kernel is SMLib, the solid modelling kernel of NVIDIA's USD BRep
  (Apache-2.0), with BaseHalf's operations written against it in C++. Both
  are compiled to one WebAssembly module, which the window, the command for
  agents, and the tests load alike.
- The kernel's sources are not copied into the repository. A script under
  `build/basehalf/` fetches them at a pinned commit, checks their hash,
  applies BaseHalf's patches, and compiles the module; the module it wrote
  is checked in, with the record of what it was built from, and a check
  compares that record with the script's pins.
- The module is listed in [what the package holds](what-the-package-holds.md)
  and its licence in the notices that ship.
- The world view draws with three.js (MIT), through WebGL. It is taken
  into a bundle of its own (`extensions/basehalf/world-view-vendor-src`,
  550 KiB built), which holds only what the view uses and which the window
  loads when a world view first opens; its notice ships beside the bundle.
  The card, the command for agents, and the engine do not use it.

## Limits

- One window builds one world at a time, in a worker, and the newest change
  of a file replaces a build that has not begun.
- A world's picture and view are made from a mesh of each body whose
  triangles lie within 0.05 mm of it, or coarser for a body larger than
  2 m.
- The format has no curves drawn freely, no text, and no surface that is
  not one of the solids above or made by rounding, cutting, and hollowing
  them. They come with the steps that need them.
- The kernel's booleans take points nearer than a hundredth of a
  millimetre to each other for one point where the two bodies together
  are 5 mm across or more, and a five-hundredth of their size where they
  are smaller. Features closer than that, as three walls of holes that
  meet within it of one point, can leave a result that is not one closed
  solid, which the report says.

## Acceptance criteria

1. A file named `enclosure.world.json` holding the nine steps of the
   measured part builds, and its report gives a volume within 0.05 mm³ of
   34,004.5656 and 63 faces.
2. The same file with `wall` changed from 2 to 2.5 builds, with every later
   step, to within 0.05 mm³ of 41,293.3175.
3. A step with a radius too large fails alone: the report names the step
   and gives the body of the steps before it; the other objects build.
4. A file that is not JSON, a field that the format does not have, a name
   used twice, and an expression that names no parameter each give an error
   of the file with its place and line, and nothing is built.
5. `{ "between": ["post.side", "hollow.inside.body.-z"] }` chooses the four circles
   where the posts meet the floor, and `{ "along": "z" }` after the first
   step chooses the four upright edges of the box.
6. `basehalf --world` with `check` prints the report and exits with 0 for
   criterion 1 and with 1 for criterion 3, with no window open; `picture`
   writes a PNG of the asked size in which the body covers between a fifth
   and nine tenths of the frame; `export` writes an `.stl` whose mesh is
   closed and whose volume is within 0.5 % of the body's, and a `.step`
   that another kernel reads as one valid solid of 63 faces with the
   body's volume to a millionth.
7. The card of a world file shows its picture, and shows the changed
   picture within two seconds after an agent rewrites the file.
8. In the world view, a click on the inner floor records `face:
   "hollow.inside.body.-z"` for agents, and the status bar's entry names it.
9. With the world view open, rewriting the file with a changed `wall`
   shows the new body without closing, and the look does not move.
10. Building the measured part takes less than 500 ms in the window on the
    measuring machine, and a change of a late step less than a change of
    an early one.
11. The engine's module and its notices are in the package, and the package
    grows by less than 4 MiB.
12. A world of two boxes that overlap by 2 x 10 x 10 mm reports one
    interference of 200 mm³ between them and is not `ok`; moved apart so
    that they touch, it reports none and is `ok`.
13. A world whose two objects are the measured part and a lid, each from its
    own file, builds both; its report gives each the volume its own file's
    report gives, and one interference where the lid's lip sits in the
    shell's wall when the lip is made 0.5 mm too wide.
14. Changing a number in the lid's file changes the picture on the card of
    the world that uses it within two seconds, and the body in its open
    view.
15. A file that uses itself through a second file is refused with both
    names; a missing file fails its object alone, in words.
16. With the measured part open, the panel shows `wall`, `length`, and
    `post_x`. Typing 2.5 into `wall` and pressing Enter changes the file in
    that one value, the view shows the thicker wall within a second, and
    Cmd+Z puts the file back byte for byte.
17. A click on a post's side shows the step `post` with its `radius`; the
    arrow up makes it 4.5, and the four posts are wider.
18. In a world of two parts, a drag of the lid's `z` arrow by 12 mm writes
    `"at": [0, 0, 12]` in the world's file and nothing in the lid's file.
19. Text that is no number and no expression is not written, and the file
    is as it was.
20. Where a lid's lip sits in a shell's wall, the shared space is drawn in
    the colour of a problem, and nowhere else.
21. A rib that runs into a ring so that its sides lie in the planes of the
    ring's ends builds, and its report with `faces` gives one face the two
    names `rib.+y` and `ring.to`; `{ "between": ["rib.+y", "ring.side"] }`
    finds an edge.
22. A step that rounds four edges of which the kernel refuses one fails
    with an error that names that one edge by its two faces and a point,
    and not the other three.
23. A body of a box and a post that stops 1 mm above it reports 2 pieces
    and is not `ok`; with the post lowered into the box it reports 1 and
    is `ok`.
24. Two boxes 0.2 mm apart: `check` with `"near": 0.3` lists the pair with
    the distance 0.2, and with `"near": 0.1` lists none; the world is `ok`
    both times.
25. A ring of 12 copies about `z` makes 12 solids whose faces are named
    `flute`, `flute#2` to `flute#12`; the body's volume is that of the
    same step written with 11 offsets.
26. A picture with `"section": { "y": 0 }` of a hollow box shows the wall's
    cut faces in the darker tone and the inner floor behind them; the same
    picture from `front` with `"section": { "x": 0 }` is refused in words.
27. A world of the measured board and a box that stands where its
    regulator is reports their interference, named `pcb.U1`; with the box
    moved off it, none. The board's report in that world has `board`, one
    piece, and a volume that is the outline's area times 1.6, less the
    holes, plus the parts that have a height, plus the leads of its pads
    with holes.
28. A `path` of a line and an arc through three points makes the D of a
    shaft with a flat: its area is the circle's less the segment the flat
    cuts off, and its sides are `side.1`, the flat, and `side.2`, the arc.
29. A hole through a plate of 6 with a sink of radius 4.5 on a bore of
    radius 2.25 takes out the bore's cylinder and the cone's ring above it,
    to a hundred-thousandth of their sum; its faces are `side` and `sink`.
    A blind hole with a counterbore has `side`, `floor`, `counterbore`, and
    `shoulder`.
30. A lid on a box, hinged at its back edge, with a stop that stands in
    its way: `check` with `vary` over the lid's angle reports the poses up
    to the stop as `ok` and those beyond it with the interference of lid
    and stop, and is not `ok`; with `"set"` at an angle before the stop it
    is `ok`, and the picture shows the lid open by that angle. The file is
    not changed.
31. A file of sizes, a board file that shares it, a tray in a folder of
    its own that shares it, and a world that holds the tray and the board:
    the width of the board changed in the one file changes the board's
    box, the tray, and the world, in `basehalf --world` and in
    `basehalf --board`. The same name in the file and a shared one, the
    same name in two shared files, a shared file that is not there, an
    error of a shared file's parameters, and a file that would share
    itself are each an error at their place, in words that name the
    files. A file reached twice gives its parameters once.
32. In a window that shows a file of sizes, a board that shares it, a
    tray in a folder of its own that shares it, and a world that holds
    the tray and the board: the width changed in the one file shows on
    the card of the board, of the tray, and of the world within two
    seconds, and in the open view of each, which keeps its look. With the
    file of sizes taken away, each card says the error that names it, and
    with it back each shows its picture. The next window makes no picture
    again while the sizes are as they were, and makes each again after a
    size changed while no window was open. The panel of the world shows
    the width under `sizes.world.json`; 70 typed there changes that one
    value of that file and nothing of the world's own, a width with which
    the world would be no world is not written, and Cmd+Z puts the file
    of sizes back byte for byte.
33. The kept picture of a world with a board is made again by a BaseHalf
    whose libraries of boards have another time or size, and that of a
    world without a board is not, and asks nothing of them. With
    libraries that cannot be loaded, the card of the world shows what
    built with its mark, nothing of that build is kept, and the next
    window builds again. A view that closes while its first build waits
    for the libraries leaves no bodies in the worker.

34. A plate with rounded corners, two round holes, and a slot, exported
    as `.dxf` with a section through its middle, gives four lines and
    four arcs of the corners' radius for its outline, a circle for each
    hole at its place and radius, and two lines and two arcs for the
    slot, all on the layer of the object's name; the same world gives the
    same bytes. A `.dxf` without `"section"`, a plane that meets no body,
    and a cut of a cylinder at a slant are each refused in words.
35. The lid and the stop of criterion 30, varied from 0 to 90 degrees in 7
    steps: one limit, `okUntil` within 0.01 before 2 atan(1/2) = 53.1301
    degrees, where the stop's lower front edge, 1 mm behind the hinge and
    2 mm above it, meets the lid's top face (worked out by hand), with the
    lid and the stop as its pair; with `"within": 0.001`, within that. The
    same over 90 to 0 gives `okFrom` there. With `gaps` of the two, their
    least is 0 at the first value at which they touch. The file is not
    changed.
36. A blade 0.5 mm thick and 30 long that turns about its hub, past a post
    of radius 1.5 that stands 20 from the hub, between two poses that are
    both `ok`, with `gaps` of the blade and the post: the report is not
    `ok`, its limits are `okUntil` before the blade's face touches the post,
    20 − asin(1.75 / 20) = 14.98 degrees, and `okFrom` after it leaves it,
    25.02, each within `within`; and `least` of the pair is 0. With `near`
    in place of `gaps`, and with neither, the same.
37. A lid that turns about its hinge past a plug, a rod of radius 2 parallel
    to the hinge and 33 from it: `least` of the two is 33 − 2 −
    sqrt(30² + 2²) = 0.9334 mm, to a ten-thousandth, at 50 − atan(2/30) =
    46.19 degrees, within `within`, where the poses alone give 1.005 at 45;
    and the world is `ok`.
38. A `vary` whose poses are all `ok`, that asks for no gaps, and between
    whose poses the search finds nothing prints the same bytes as before
    D172, though the lid it moves is searched against the base and the
    stop.
39. The lid of a case, a plate 45 by 29 by 1.5 with the round opening of
    its button, hinged along its back above a stop behind it, the side of
    the opening tangent to the stop's side, turned from 90 to 150 degrees:
    every pose from 100 on has the lid and the stop sharing space; at 110
    the space they share is in two pieces that meet along the line where
    the opening's side touches the stop's, and its volume is what each of
    the other two ways gives and what integration gives, to a thousandth of
    a cubic millimetre; and the one limit is `okUntil` within 0.01 before
    180 − asin(1.5 / sqrt(153)) − atan(12 / 3) = 97.0708 degrees, where the
    stop's upper front edge meets the lid's top face (worked out by hand). A
    pair that the kernel says shares space, and none of whose ways is a
    closed solid, shares space with the `volume` `null`.
40. The lid of criterion 39 at 101.2, 112.3, 126, and 138 degrees, where an
    end of the line along which the opening's side touches the stop's lies
    within 0.16 mm of a face of the stop: the volume the two share is what
    integration gives, to a thousandth of a cubic millimetre, and the lid
    less the stop and the two united are each a closed solid. (The kernel as
    published left out 0.95 mm³ of it at 112.3 and 0.19 mm³ at 126, made
    the lid less the stop open at 126, and refused the union at all four.)
41. A board with a header 8.5 high on it, and a lid hinged above the board
    so that it sweeps through the header on its way up, varied over three
    poses that are each `ok`, with nothing named: the report is not `ok`,
    with an `okUntil` and an `okFrom` that each name `pcb.J2` and the lid,
    on either side of the way the lid is in the header, and `least` of the
    two 0 at the first value at which they touch. A window that turns with
    the lid on the same hinge is not searched against it, and the same
    `vary` with the header lowered out of the lid's way prints what it
    printed before D172.
42. The measured board in a world has a lead under each of its pads with a
    hole, 1.5 below its bottom: its box reaches 1.5 below the board, its
    volume is larger by each hole's area times 1.5, and its steps end with
    the leads of its socket, its button, and its header, the socket's two
    sizes of slot as two steps. With `"leads": 3` on the header its leads
    reach 3 below the board, and with `"leads": 0` it has none; the leads of
    a part on the bottom stand above the board; a part that is not placed
    has none; and `leads` on a part without a pad with a hole, on one that
    is not placed, and below 0, are errors of the file at the part's
    `leads`. A box under the board, 1 below it, shares space with the
    header's leads: `pcb.J2-leads`.
43. A box that two parts of the measured board stand into is two
    interferences, `pcb.C1` and `pcb.U1`, whose volumes are what each part
    stands into it; a limit of a box that slides down onto a part names
    the part, also where the two only touch at the limit's other side; and
    `least` of a pair named as the box and `pcb` names the part its point
    lies on.
44. A box that slides past posts it never touches: varied over 200 poses
    past six posts, five of its pairs are measured and `refined` says
    `unsearched` 1; over 11 poses past 30 posts with `"within": 0.01`, the
    400 builds are spent and `refined` counts in `unrefined` the places
    that were left. In both the report is `ok` and has `refined`, though
    nothing else was found.
45. Holes by what goes in them for M2, M2.5, and M3: a `clearance` of each
    series, a `tap`, a `pilot`, and an `insert` have the radius of the
    table, and what each takes out of a plate is a cylinder of that radius,
    to a hundred-thousandth of its volume; `"counterbore": "ISO 4762"` has
    the table's diameter and depth, and `"sink": "ISO 10642"` on M3 the
    table's diameter at 90 degrees; the report gives each hole its sizes.
    `"sink": "ISO 10642"` on M2.5, a head by its standard on a `tap`, a
    `radius` beside a `clearance`, `series` without `clearance`, a thread
    the table does not have, an insert of M1.6, and an insert's hole less
    deep than its insert are each an error of the file at its place.
46. The body of each fastener holds the sizes of its standard: of M2,
    M2.5, and M3 a cap screw's head is a cylinder of the head's radius from
    `z = 0` to its height, its socket six flats as far apart as the
    standard's `s` and its floor the standard's `t` below the top, and its
    shank a cylinder of the thread's radius down to `−l`; of M3 a
    countersunk screw's head is a cone from the radius `dk/2` at `z = 0`
    that narrows by 1 for each millimetre, with its socket, and its shank
    ends at `−l`; a nut is six flats 5.5 apart from 0 to −2.4 about a bore
    of 2.5; a washer is between radii 1.6 and 3.5, from 0 to −0.5; a
    standoff M3x10 is six flats 5.5 apart from 0 to −10 about a bore of
    2.5. Each has the volume of its sizes and weighs as steel. A name with a
    length its standard does not give that thread, a nut with a length, and
    a screw of ISO 10642 below M3 are errors of the file that say what is
    written.
47. An M3x10 cap screw put in from the top of a plate 4 thick, through a
    hole by `clearance`, into a hole by `tap` of a block under the plate, 8
    deep: no interference, and the world is `ok`. An M3x16 goes 4 past the
    floor and is an interference of the screw and the block of π × 1.5² × 4
    = 28.27 mm³, and the world is not `ok`. A nut of M3 under a plate on
    the screw, and a washer under its head, share nothing with it, and an
    M3 screw in a tapped hole of M2.5 is an interference.
48. The case of the seventh trial of an agent, its files as the agent wrote
    them, with the pilot holes of its four posts made by `"pilot": "M2.5"`
    and four M2.5x6 cap screws put in from the top of its board into them:
    `check` is `ok`, with the four screws, none of them in an
    interference, and the mass of the world larger by theirs; with M2.5x8
    screws, each strikes its post 1.4 below the floor of its hole, four
    interferences of the base and a screw of π × 1.25² × 1.4 = 6.872 mm³.
49. `basehalf --world '{"fastener": "M2.5x8 ISO 4762"}'` and
    `{"hole": "M2.5"}` answer the sizes and the standards with no world;
    a fastener or a thread that is not read is answered in words and exits
    with 1.
50. An answer of the kernel that no two bodies can give is not taken: with
    the kernel's answers replaced by those it gave before D179, a rod that
    stands 0.5 off the axis of a blind bore, whose intersection with the
    plate is the whole plate, shares what it loses to the plate; through
    the plate, where no way is left, the pair shares space with the
    `volume` `null`. The kernel's own answers measure the rod through the
    plate: the rod's disc less the lens it shares with the bore's, times
    the plate's thickness.
51. Two cylinders whose axes are parallel and that cross, made as a hole
    step makes its bore: a rod of radius 1.5 beside the axis of a bore of
    radius 1.7 or 1.25 in a plate 3 thick, through the plate, ending in a
    blind bore, and ending below its floor, at four offsets from just
    crossing to just short of touching, in a direction that is no axis.
    What both hold, either way round, the plate less the rod, the rod less
    the plate, and the two united, either way round, are each one closed
    solid with the volume of the closed form (the area the two discs share
    times the length they share), to a millionth of a cubic millimetre,
    and so is the space `bh_shared` measures. A plate with a second hole
    cut beside a first, of radii 1.7 and 1.5, 1.25 and 1.5, or 2 and 2,
    builds both steps into one closed solid in one piece, less what the
    two discs cover times its thickness.
52. An M3x10 cap screw put in from the top of a plate 4 thick, through a
    hole by `clearance` of M3, into a hole by `tap` of M3 of a block under
    the plate, 8 deep, 0.3 or 0.5 off the axis of the two holes: an
    interference with the plate of the screw's disc less the lens it
    shares with the clearance hole's, times 4, and one with the block of
    what lies beyond the hole's thread, the screw's disc less the lens it
    shares with a disc of radius 1.51, times the 6 the screw goes into the
    block. Off the axis by 0.005 it is no interference. (Before D179 the
    screw 0.5 off the axis shared nothing with the plate, and the block's
    `volume` was `null`.)
53. A parameter written `{ "value": 0, "range": [0, 120] }` is `open` = 0
    with the range from 0 to 120, an expression in either; a range the
    wrong way round, of one value, or of three, a value outside its range,
    a missing `value`, and another field are each an error of the file at
    its place, and so is a range in a board file. `check` with
    `"vary": "open"` reports what `"vary": { "open": [0, 120] }` reports,
    and `"vary": "wall"` of a parameter without a range is refused in words.
54. In the world view of the case of the seventh trial, the lid hidden from
    its row shows the board and the cell inside the base, and the lid seen
    through is drawn faint, with a click where the board lies selecting the
    board; Fit leaves a hidden lid out; neither changes a byte of a file.
55. A section across `y` through a hollow box takes away the half towards
    the eye and fills the cut walls in the darker tone, with the inner floor
    seen behind them; the field says the plane's place, a typed place moves
    it, and a click on a filled wall selects the box; turned past the plane,
    the view shows the other half cut.
56. In the same case, the slider of `open` moved to 60 shows the lid open by
    60 degrees, drawn in the next frame without a build, with every file the
    same bytes; the world turns and zooms as before. **Write** makes `open`
    60 in the file as one step, which Cmd+Z puts back byte for byte; Reset
    and Escape put the world back as the file has it.
57. Moved past its stops, at 110, the lid and the base share space: the space
    is drawn in the colour of a problem and the strip names the pair, and no
    file changes.
58. The check of `open` over its range draws the stretch from where the lid
    meets its stops to 120 in the colour of a problem, with the line that
    names the base and the lid, and the least gap of the motion with its
    pair, a part of the board named by its step; a press on the line of the
    stretch moves the lid there, and where the world is shown at the least
    gap's value, the line of the gap joins its two points.
59. With the view 900 pixels wide or more, the panel stands beside the world
    and nothing of a body is drawn under it; the world keeps its scale when
    the panel is hidden and shown. In a narrower view the panel lies over
    the world.
60. An export or a picture into a folder that is not there makes the folder
    and writes the file (D190); one that cannot be written all the same,
    and one that writes nothing, answer `"ok": false` with `"written": null`
    and the `error`, and exit with 1, for a world that is `ok`.
61. (D214) A hole by an inch thread takes out a cylinder of the diameter of
    its table, 25.4 mm to the inch, its counterbore and sink their own; a
    1/4-20 socket head cap screw holds in a hole tapped 1/4-20, sharing
    only its thread, and passes the 1/4-20 clearance hole of the plate it
    holds, so the world is `ok`; the same screw in a hole tapped M6, whose
    thread is not its own, and through a #10 clearance hole, narrower than
    it, is an interference. Each inch fastener builds one closed solid of
    its table's sizes, and a name of a metric thread with an inch kind, an
    inch thread with a metric standard, a length the table does not give,
    and an insert of an inch thread are errors in words that say what there
    is.
62. (D214) A `set` of a name the file does not have, whose name a board the
    world holds takes from a file it shares, is refused in words that name
    that file and `shared`; with the file shared from the world, the same
    `set` gives the size its number in the world and in the board.
63. (D214) A board object with a `mass` is weighed in a check, the world's
    `mass` holding its grams at the centre of its body, and it is not
    `unweighed`; without one it is.
64. (D215) The fitted look has the eye three and a half radii from the
    middle of the bodies, and the bodies' outline in the middle of the room
    and as large as it fits. The card's picture and the view show the points
    of one world at the same places, but for their size. A turn keeps the
    point it turns about where it is in the view; a zoom keeps the point
    under the pointer there; a move carries the point under the pointer as
    far as the pointer goes; and the line through a place of the view meets
    the points that are drawn there, with near and far and parallel.
65. (D215) An end of the axes at the corner gives the parallel look straight
    along its axis, fitted to what the look was last fitted to, in which two
    bars of one length, one behind the other, are drawn as long; a second
    press looks from the other side; a turn goes back to near and far. A
    room too narrow for the figure does not show it, and one too narrow for
    the switch shows neither.
66. (D215) The grid and the axes are drawn in Arrange and not in Run, a body
    before them hides them, and after a click on the grid beside the bodies
    nothing of the world is selected.
67. (D215) A drag of an arrow, a square, and a ring of an object's handle
    each writes the numbers of the object's place and nothing else: the
    middle of its box goes where the drag said, and a turn leaves it where
    it was. Escape during each writes nothing, and one undo puts the file
    back. An object that the file turns by its `turn` stands where the hand
    put it once the world is built.
68. (D215) With Shift a second object is selected beside the first, in the
    view and in the panel, and a second such click takes it out. The handle
    then moves and turns both, Delete removes both, each as one step of
    undo, and the record for agents names both.
69. (D215) A double-click on an object fits the look to it from the
    direction it is seen from, Fit goes back to the whole world, and the
    zoom that is read is a share of the size of the whole world before and
    after.

## Verification

- Unit tests of the format: reading, errors with places, expressions.
- Unit tests of the engine with the module loaded in the test runner:
  criteria 1 to 5 and 10.
- Unit tests of a board in a world, with the engine's module and the
  libraries of boards loaded and the files held in memory: criterion 27
  (the volume of the measured board against its outline, holes, and
  parts; the box in the regulator and on it; the wall 0.3 mm from the
  board's edge), the names of the faces, a board turned and moved with a
  part on its bottom, a round board with a part outside it and with two
  parts on each other, a board that is not there and a board with an
  error, a world without a board that asks for none, a board that did not
  change, a board of a world file that the world uses, and a world built
  where no board is read. The steps of the solid are tested apart from
  the engine, with footprints written by hand
  (`platform/basehalfBoards/test/common/basehalfBoardSolid.test.ts`).
- A test of the command in a fixture folder of a tray and the measured
  board: `check` with `near`, a board that sits in the posts it should
  lie on, `picture`, and `export` to a STEP file of two solids and to an
  `.stl`.
- Measured on 2026-11-29 on one machine: the measured board is read into
  its 20 steps in 1 to 8 ms and built in 175 ms (250 ms the first time in
  a process); built again unchanged, in under 1 ms. The libraries of
  boards load in 96 ms. `check` of a tray with the board takes 0.74 s as
  a command, and of a world without a board 0.23 s. With the libraries
  moved away, the world without a board built and the board alone failed,
  in the sentence above.
- A test of the command in a fixture folder: criterion 6.
  The STEP file is checked there by what it holds; that another kernel
  reads it as the same solid was measured on 2026-11-29 for 22 bodies (the
  solids of every step, the measured part, two bodies with names and
  colours, an open surface): every one valid, the faces equal in number,
  the volumes within 3.4 parts in ten million.
- Unit tests of the view without a graphics context: the look (fitting
  gives the picture's framing, a turn keeps `z` up and stops before the
  poles, a zoom keeps the place under the pointer, a pan), pointing (the
  line under the pointer against the triangles, and the outline of a face),
  what a selected face records for agents and that it is kept through a
  build by its name, and the view itself with what draws it replaced:
  opening, a click, Escape, a drag, a change of the file, an error of the
  file, a failed step, and a failure of the engine.
- Unit tests of the window's side of a world of several files: reading the
  files a world uses (each once, one that is not there, a path that leads
  out of the workspace folder), the kept picture (it holds while every
  version holds, and one of the earlier format is made again), the picture
  service (a changed part is told and the next picture is built with what
  it holds, the mark counts objects and pairs), what the view lists and
  records (the lines of objects and pairs, the `file` of a part), and the
  view with what draws it replaced (a change of a part builds again and
  keeps the look).
- Unit tests of a board in a world in the window: the board file read as
  text with the files a world uses, once, from the folder of the file that
  names it, through a world file too, and a board that is not there; the
  view and the picture service, with the engine replaced, give the engine
  the text, follow the board file, and keep it among the files of the
  kept picture. The smoke suite `boards` builds a tray with the measured
  board on the card of the world, with the engine's libraries loaded by
  the worker of worlds, changes the board, and takes the board away.
- Unit tests of sizes that files share in the window: the files a file is
  read with (each once however many share it, named from the folder of
  the file that is read for, a shared file that is not there listed to be
  followed, a path from one folder to another and back); what the worker
  of worlds does, with its builders and the libraries replaced (a board
  read with its shared files and kept by their texts, libraries that
  cannot be loaded said as a failure that is not the files', a key
  forgotten while its build waits for the libraries, the oldest keys let
  go); the kept pictures of worlds and of boards (the shared files and
  the libraries of boards recorded and held to, a build with such a
  failure not kept and the entry it replaced taken away); the two picture
  services with the engine replaced (a changed, a missing, and an
  appearing shared file told and built, also in the next window); the
  world view and the board view (a change, a going, an appearing, and a
  rename of a shared file, with the look kept); the panel (the shared
  parameters under their files, a typed number as one step of the shared
  file, undo, a value the world would be refused for, an expression of a
  shared parameter in the world's own file, a move and a removal in a
  world that shares sizes); and the check of a typed text with shared
  files: criteria 32 and 33.
- The smoke suites: `boards` writes a file of sizes, a board, and a world
  that share it, changes the width in the one file with both cards
  followed within three seconds, takes the file away and brings it back;
  `worlds` opens a world that shares sizes, has an agent change a size,
  types one into the panel, is refused a width of 0, and undoes, with the
  file of sizes compared byte for byte.
- Seen in a real window on 2026-11-29, on a fixture of a file of sizes, a
  board, a tray in a folder of its own, and a product: the width changed
  on disk showed on the board's card after 340 ms, on the product's
  after 395 ms, and on the tray's after 200 ms; the open world view built
  again 387 ms after such a change and 94 ms after a width typed into
  the panel, and the open board view after 349 ms. A reload of the
  window with nothing changed started neither worker; with the file of
  the libraries of boards given another time, the product's picture was
  made again and the tray's was not; with that file moved away, the
  product's card showed the tray alone with "1 object could not be
  built", no entry was kept, and the next window built the board again.
- The smoke suite `worlds` in a fixture workspace: criteria 7 to 9, with
  the picture read back from the window; and, with a world of two files,
  criterion 14 for the open view and for the card, each within two
  seconds, the file of a part in the record for agents, and a pair that
  shares space in the strip of the view and in the mark of the card.
- Unit tests of the changes of a file as text: every number of a file full
  of comments and uneven layout is changed to a number and to an
  expression, each change is the characters of that one value, and the
  file reads as a world afterwards; a place added to an object; an object
  removed with its comma, with the comments of its neighbours kept; how a
  number is written and read back; and what a typed text is refused for
  (criterion 19).
- Unit tests of the arrows without a view: a millimetre along an axis in
  the view, the movement of the pointer laid on it, the steps of a tenth,
  the size of the arrows at every zoom, and which arrow a press takes.
- Unit tests of the panel and the view with what draws the world and what
  changes files replaced: what the panel lists for nothing, an object, a
  face, and a face of a part; a typed number, an arrow key, a refused
  text, Escape, and leaving a field; that a build keeps the field that has
  the keyboard, the selection, and the look, and that a write builds once;
  undo from a field; a drag of an arrow, with the zoom key and with
  Escape; a place added and an expression replaced by a drag; Delete; the
  button of the header; and that each change is made as one named step of
  what changes files in place.
- The smoke suite `worlds`, on the measured part with comments in its
  file: criterion 16, with the file compared byte for byte after Cmd+Z in
  the field and on the world, and the build within a second; criterion 17,
  by a click beside the post that meets its side 4.5 mm from its axis only
  after the arrow up; criterion 19. On a device of two files: criterion 18,
  with Escape during a drag, Delete, and two undos; and criterion 20, by
  reading the stage point by point with the lip too wide and with the lip
  put right: the points of the colour of a problem, and every point that
  differs, lie on the shared space, and none shows with nothing shared.
- The package layout check: criterion 11.
- Unit tests of the search between poses, with the world replaced by
  functions of the value: halving to `within` on its grid, in both
  directions of a range; golden sections that end within `within` of a
  smooth least and of a corner, and never above the least of the poses;
  every valley of the samples searched, a touch that ends a search, a pass
  whose middle is not `ok` and a touch whose middle is; a pair that does
  not move; one build for each value; the bound of builds and `unrefined`;
  the default `within`.
- A test of the command in a fixture folder: criteria 35 to 40, the limit
  of a size at which a step fails (a block 10 wide whose upright edges are
  rounded is `ok` up to the radius 5), the refused `within`, a pair asked
  twice with the same bodies, and a pair none of whose ways can measure it,
  with the kernel's answers replaced. The volume worked out by integration
  for criteria 39 and 40 is the test's own: across the lid's thickness, the
  lid's material inside the stop less the chord of the opening, whose
  integral along the lid is in closed form.
- Measured on 2026-11-29 on one machine (see D172 and D174 for the
  numbers): the time and the builds the work between the poses adds, for
  criterion 30 and for the case of criterion 39; the space the lid and the
  stop of criterion 39 share at every degree from 0 to 150, and the four
  results of the two at every tenth of a degree from 95 to 145, against the
  volume worked out by integration.
- Unit tests of the search between poses with the world replaced (D176): a
  pair that nobody named whose pass is told with its limits and its least,
  and one that only comes near or only touches, of which nothing is told;
  and which two objects keep their places to each other, by what they are
  made of and where they stand at each pose.
- Tests of the command in a fixture folder (D176): criteria 36 and 38 as
  they now read, 41, 43, and 44; and with the engine's module and the
  libraries of boards loaded, criteria 27 and 42, the steps of the leads
  apart from the engine (`basehalfBoardSolid.test.ts`), and the errors of
  `leads` in the reader.
- Measured on 2026-11-29 on one machine (see D176 for the numbers): the
  case of the seventh trial of an agent, closed, opened to its stop over 13
  poses, and with its hinge moved through the header over 3 poses, and
  criterion 30, each before and after the search of every pair that
  moves.
- Unit tests of holes by what goes in them and of fasteners without the
  engine (D178): each figure of the two tables as the code holds it, the
  names of fasteners read and refused, and the reader's errors of
  criteria 45 and 46 with their places.
- Tests with the engine's module loaded (D178): criteria 45 (the solid of
  each hole against its radius), 46, 47, and 50; and of the command in a
  fixture folder, criterion 48 on the trial's own files with the libraries
  of boards loaded, and criterion 49.
- Tests with the engine's module loaded (D179): criteria 51 and 52, each
  volume held to the closed form, and criterion 50 with the kernel's
  answers replaced by those it gave before.
- Measured on 2026-11-29 (see D179 for the numbers), with the kernel built
  for the computer from the same sources without fused multiply-adds as
  the module is, before and after its patch: every boolean of a rod beside
  a bore and of a hole beside a hole over offsets from coaxial to beyond
  touching in two directions, and over 1500 placements turned in space,
  against the closed form; the 7500 random plates of D174 with up to three
  holes, against the closed form of the area their discs cover; and the
  measurements of the patches before it. With the module, before and
  after: the world of criterion 52 and a rod beside a bore by the builder
  over the same offsets, the space the lid and the stop of criterion 39
  share at every degree, their four results at every tenth of a degree,
  and the time of building the product of D174 and of checking the case
  of criterion 48.
- Unit tests of the format and the command (D181): criterion 53, the reader
  of a ranged parameter and its errors with their places, a board's range
  refused, the panel's row of a ranged parameter written at its `value`,
  and `"vary": "open"` against the same `vary` with the range written out.
- Unit tests of the view's state without a graphics context (D181): what is
  hidden and seen through kept by name through a build and let go with its
  object; the side a section takes away by the direction of the eye; a
  click that passes what is hidden, seen through, and cut away, and one on
  a fill; the placement of each object at the values of the joints, a body
  moved by the change of its placement and one whose steps change; the
  values of the joints set several at once; and the view with what draws it
  and the engine replaced: a preview drawn without a build and the file the
  same bytes, Write as one step, Reset and Escape, a preview kept through a
  build and ended when the file has its value, the check of a pose shown
  only for the pose it is of, and the answer of a joint's check on its
  slider.
- Unit tests of the worker's side (D181): the check of a joint run with its
  builder replaced, giving way between its builds, stopped when it is
  forgotten, and the least gap of the motion chosen by its rule.
- Unit tests of the panel (D181): the rows of the objects and their two
  buttons, the section's buttons, slider, and field, a joint's slider with
  its marks, stretches, lines, Write, and Reset, and the panel beside the
  world or over it by the width of the view.
- The smoke suite `worlds`, on a hinged case: the slider moves the lid in a
  preview and every file is the same bytes, the limit of the stops is drawn
  on the slider, a section cuts the case and the field says where, and the
  lid hidden from its row shows what is inside.
- Seen in a real window and measured on the case of the seventh trial
  (D181): see D181.
- A test of the command in a fixture folder (D190): an export and a
  picture into a folder that is not there, and into a place that cannot be
  written: criterion 60.
- D214: unit tests of the names and the tables of inch threads and
  fasteners (`basehalfWorldFasteners.test.ts` of `common`), and tests with
  the engine's module of their holes, their bodies, and a 1/4-20 screw in
  its tapped hole and through its clearance hole and in holes not its own
  (`basehalfWorldFasteners.test.ts` of `node`): criterion 61; a test of the
  command whose board shares a size its world does not (criterion 62); and a
  test of a board object's mass in a check (criterion 63).
- D215: unit tests of where the eye stands (`basehalfWorldEye.test.ts`), the
  look (`basehalfWorldLook.test.ts`), the handle
  (`basehalfWorldHandle.test.ts`), the place it writes
  (`basehalfWorldPlaces.test.ts`), and the picture's places
  (`basehalfWorldPicture.test.ts`): criteria 64, 65, and 67; tests of the
  view with what draws it replaced (`basehalfWorldViewEye.test.ts`,
  `basehalfWorldViewHandle.test.ts`, `basehalfWorldViewInside.test.ts`):
  criteria 65 to 69; and the smoke suite `worlds`, in a window that draws:
  the look the view opens on and the axes at the corner, an arrow, a ring,
  two objects moved and removed at once with what agents are told, a
  double-click on an object, and the grid in Arrange and not in Run.

## Unresolved

None that blocks the first part. The parts named under
[non-goals](#non-goals) each begin with their own section here.

- The parameters of a part's file can be changed only in that file's own
  world view, or in Source.
- The figures of holes by what goes in them and of fasteners (D178) were
  written from what the author knows, without the documents. Each is to be
  held against its document before a release relies on it, as D173 held
  the figures of D168: the coarse pitches against ISO 261; the clearance
  holes against ISO 273; the tap drills against ISO 2306; the counterbores
  against DIN 974-1 and the depths beside it; the cap screws, their
  lengths among them, against ISO 4762; the countersunk screws, their
  threads from M3 and their lengths, against ISO 10642; the nuts against
  ISO 4032; the washers against ISO 7089; the pilot holes against a
  maker's table of thread-forming screws for plastics; and the holes and
  lengths of inserts, and the across flats of standoffs, against the
  tables of makers of them.
- The figures of inch threads and fasteners (D214) were read from public
  reproductions of the standards' tables, not from the standards: each is
  to be held against its document, the diameters and threads against
  ASME B1.1, the clearance holes against ASME B18.2.8, the tap drills
  against a table of tap drills for a thread of 75%, the counterbores
  against ASME B18.3's own table, the screws against ASME B18.3, the nuts
  against ASME B18.6.3, and the washers against ASME B18.22.1. The lengths
  of each size are those the usual catalogs stock, which ASME B18.3 does
  not fix by size; the flat head of `#2`, which the standard has, is not
  in the table.
- A hole of a board by what goes in it, as `"clearance": "M2.5"` for a
  board's mounting hole, belongs to the board file and is not in it.
- Other fasteners (a button head, a pan head, a fine pitch, a thin nut, a
  heat-set insert as an object, a standoff with a male end) and threads
  above M8 come with a product that needs them.
- A joint is a parameter of the world that is shown (D181). A size that
  files share and that has a range is varied by `vary` in the file that
  has it, and has no slider in the view of a world that shares it: moving
  it would build every part that shares it at each value.
- What is hidden, seen through, and cut in a view goes with the view.
- A joint's motion played in time, and joints driven by a board's run,
  come with the run of a world.
