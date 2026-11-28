# Worlds

Status: Draft (2026-11-29; the first part: the world file, the engine that
builds it, the command for agents, the card, and the view; objects that
share space, 2026-11-29; objects from other files, 2026-11-29; both on the
card and in the view, 2026-11-29; changing a world by hand and where
objects share space, in the view, 2026-11-29)
Decision: [D161](../decisions.md#d161--a-world-is-a-card-that-opens-into-3d-built-by-basehalfs-own-engine-from-a-file-of-steps-new-2026-11-29)
Related: [the items a canvas shows](canvas-items.md),
[canvas card placement](canvas-card-placement.md) (the size of a card),
[opening and closing Card Detail](card-detail-opening.md),
[the selection agents can see](selection-for-agents.md),
[agent skill](agent-skill.md), [exact undo](exact-undo.md),
[each part zooms by itself](zoom.md), [light and dark](light-and-dark.md),
[dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md),
[code organization](../harness/code-organization.md)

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

- Adding to a world by hand, and turning an object by a handle
  ([changing a world by hand](#changing-a-world-by-hand) says what a hand
  does).
- Joints and motion between the objects of a world.
- Files brought into a world: exact files of other programs, meshes, boards.
- Checks between objects beyond [shared space](#objects-that-share-space):
  clearances and wall thickness.
- Circuit boards, chips, firmware that runs, and signals (the digital twin).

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
- `objects` is the list of objects, drawn and reported in this order. Names
  are unique in the file; a name is letters, digits, `-`, and `_`, starting
  with a letter.
- An object has `name` and `steps`, and may have `color` (`#rrggbb`), `at`
  (a point its body is moved to, by default `[0, 0, 0]`), and `rotate`
  (turns about the fixed axes `x`, then `y`, then `z`, about the origin,
  before the move).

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
  ends, long in `u`), or `{ "polygon": [[u, v], ...] }`. `center` moves it
  in the plane, `round` rounds the corners of a `rect` or a `polygon`. Its
  sides are named `side.1`, `side.2`, and so on in the order they are
  given (a `rect`: `-v`, `+u`, `+v`, `-u`; a `circle`: `side`).
- `span` is `[a, b]`: the solid lies between the distances `a` and `b` from
  the plane, along its normal.
- `axis` of a `revolve` is `u` or `v`, the line of the plane through `at`
  that the profile turns about; the profile lies on one side of it.
- `copies` makes the same solid again, moved by each offset in the list,
  and joins every one by the step's mode. The faces of a copy have the names
  of the first with the copy's number after the step's name: `post#2.side`.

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
5. A body is checked after its last step: it is one closed solid. A body
   that is not is reported as such and still shown.

The report of a built world has, for each object: its steps, each `built`,
`failed` with its error, or `not tried`; the body's volume and surface area,
each true to a millionth of itself and written with seven figures; the box
that holds it; the number of faces; and whether it is one closed solid. The
volume and the area take about as long to work out as the body took to
build, so they are worked out when a report is asked for, and not for a
card or a view.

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

- An object has `steps`, or it has `file`, and never both. `file` is the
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
- A world with an interference is not `ok`, as a world with a failed step
  is not: the command for agents exits with 1.
- What is meant to sit inside something else is cut out of it, as it is in
  what is built: the hole a post stands in is a step of the board.
- The interferences are worked out when a report is asked for, and only
  between objects whose boxes overlap.
- The card of a world and its open view ask for them with every build:
  the card counts the pairs in its mark, and the view lists each pair and
  draws the space the two share in the colour of a problem
  ([the card](#the-card), [the world view](#the-world-view),
  [where objects share space](#where-objects-share-space)).

## The command for agents

An agent runs the engine without the window, on the files of the folder it
works in. The command takes one JSON object, as BaseHalf's other commands
for agents do, and paths in it are taken from the folder the command runs
in:

- `basehalf --world '{"check": "enclosure.world.json"}'` builds the world
  and prints the report as JSON. It exits with 0 when every step built and
  every body is a closed solid, and with 1 otherwise, so that an agent can
  use it as it uses a test. An error of the file is printed in the same
  place, as `errors`, each with its `path`, `line`, and `message`.
- `basehalf --world '{"picture": "enclosure.world.json", "out": "enclosure.png"}'`
  writes a picture of the built world, so that an agent can look at what it
  made. `view` is `iso` (the default: from the front, the right, and above),
  `front`, `back`, `left`, `right`, `top`, or `bottom`; `size` is
  `[width, height]`, by default `[1200, 900]`, each from 64 to 4096. Edges
  are drawn. The command prints the report too.
- `basehalf --world '{"export": "enclosure.world.json", "out": "enclosure.step"}'`
  writes the bodies in the format the end of `out`'s name says. `.step` or
  `.stp` is a STEP file (ISO 10303-21, protocol 214) of the exact solids,
  for machining and for other programs: each object is a solid of its own
  with its name and its colour, a plane is written as a plane, a cylinder,
  a cone, a sphere, and a torus as what they are, and every other surface
  as a B-spline; lengths are millimetres. `.stl` is a mesh, for printing.
  The same world gives the same bytes: the file says nothing of when it was
  written. The command prints the report too.

The command reads the world file and writes only the file named by `out`,
and it does not need a window of BaseHalf to be open. It refuses an `out`
that is a world file.
The [agent skill](agent-skill.md) describes the format of a world file and
this command.

## The card

- A world file is a card of the canvas like every item. Its card shows a
  picture of the built world in the `iso` view, on the card's own
  background, at the size of an image card with the proportions 4:3, which
  the user does not change.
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
  left corner. The mark's hover says how many steps failed, and how many
  bodies are not one closed solid.
- An object that could not be taken from its file
  ([objects from other files](#objects-from-other-files)) is counted in
  the mark as a failed step is, in words of its own: "1 object could not
  be built". Two objects that share space
  ([objects that share space](#objects-that-share-space)) mark the card
  too: "1 pair of objects shares space". The hover says each count that is
  not zero, in this order: steps, objects, bodies, pairs.
- A world of which nothing built shows the grey face with the error of the
  first step that failed and its place; a world without an object says "No
  objects". When the first thing that failed is an object that could not
  be taken from its file, the face says that error, which names the file,
  and under it the place of the object in the world file.
- When the engine itself fails, or the file cannot be read, the grey face
  says so in words. That is not kept: the next window builds again.
- The picture is kept for the file's path and the version of its content. A
  world file under a new name is built again there.
- The picture of a world that uses other files is of all of them. What is
  kept with it records each file the world uses, through however many
  files, with the version of its content, or that it was not there; the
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

- **Opening.** The view opens on the look of the card's picture: from the
  front, the right, and above, parallel, with the bodies fitted to the
  view. So the card and the view it opens into show the same thing.
- **Looking.** A drag with the main button turns the world about what is
  in the middle of the view: the body there, or else the middle of the
  bodies. The world stays upright (`z` stays up in the view): a drag to the
  side turns it about `z`, half a degree for a pixel, and a drag up or down
  tilts it, and stops one degree before the eye stands straight above or
  below. A two-finger scroll moves it, a pinch zooms it at the pointer, and
  a mouse wheel does what it does on the canvas (by the canvas's setting of
  the wheel, and the other with the zoom key held;
  [canvas wheel gestures](canvas-wheel-gestures.md)). A drag with the
  middle or the right button moves the world, as it moves the canvas. The
  keys that zoom the canvas zoom the world while it has the keyboard, a
  quarter larger or smaller at each press, and the key of the canvas's Zoom
  to 100% fits the world ([each part zooms by itself](zoom.md)). The arrow
  keys turn the world by 15 degrees. At the bottom left, where the canvas
  has its zoom, the view has Zoom Out, the zoom, Zoom In, and Fit. The zoom
  reads as a share of the size at which the world last fitted the view,
  from 5% to 20,000%. Fit fits the world from the direction it is seen
  from.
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
  the window, from the triangles the view draws.
- **What agents see.** The selection is recorded for agents as a part of a
  world ([the selection agents can see](selection-for-agents.md)):
  `selected: "world"` with the file's `path`, and, while a face is selected,
  `object`, `step`, `face` (its name), and `point` (where the click hit, in
  the world's millimetres, to 0.001). While an object is selected by a line
  of what did not build, `object` alone. An object taken from another
  world file has `file` after `object`, in both cases
  ([objects from other files](#objects-from-other-files)).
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
  strip at the top of the view, one line each (`shell: feet:` and the
  error), with a line for a body that is not one closed solid, and a click
  on one selects its object, whose edges are drawn stronger. An object
  that could not be taken from its file is a line of the strip too, its
  name and the error (`lid: The file lid.world.json is not there or cannot
  be read.`), and the other objects are drawn. After these lines the strip
  has one for each pair of objects that share space, the two names and the
  volume with three figures: `shell and lid share 85.3 cubic mm`. A click
  on it selects the first of the two. The space the two share is drawn in
  the world ([where objects share space](#where-objects-share-space)). When
  the engine itself fails, the strip says so in one line with the engine's
  message, what was built before stays in view, and the next change of the
  file is built again.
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

- **The numbers.** The world view has a panel of numbers at its right, which
  a button of Card Detail's header shows and hides; the view remembers which
  for the window. The panel shows, from the top:
  - the world's `parameters`, each with its name;
  - while an object is selected, where it stands: `at` and `rotate`, three
    numbers each;
  - while a face is selected, the step that made it, by its name and what
    it does, and every number of that step with the name of its field
    (`radius`, `wall`, `from` as three numbers, the numbers of its profile).
    For a face of a copy, that is the step of the copies.
  For an object taken from another file, the object's place is in the
  world's own file and its step is in the part's file: the panel says the
  part's file above the step, and a change there is a change of that file,
  and so of every world that uses the part.
- **Where the panel is.** The panel is shown when a world first opens. It
  lies over the top right of the world, 288 pixels wide, and the world keeps
  its size and its look when the panel comes and goes. It is as tall as what
  it holds, up to the height of the view, and scrolls by itself. The strip
  at the top and the names at the bottom keep to the part of the view that
  the panel leaves free. The button is **Hide Numbers** while the panel is
  shown and **Show Numbers** while it is not, with BaseHalf's hover, and
  stands in the header before Close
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
  their own names (`slot`, `center`, `round`, `normal`). Where an object
  stands is shown with zeros while the file does not say it, under the
  letters `x`, `y`, and `z`. What is no number is left out: names, `do`,
  `mode`, the choices of `edges` and `open`, a plane or an axis named by
  its letters, and the face a profile is drawn on. With nothing selected
  the panel says "No object selected" under the parameters, and with an
  object selected by a line of the strip "No face selected" under where it
  stands. The parameters of a part's file are not shown: the fields of its
  step show the expressions that use them.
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
    it, as the file reads them.
  - An arrow key keeps as many decimals as the number or the step has: 0.2
    and 0.1 make 0.3.
  - A value with which the file would be no world is not written either: a
    radius of 0, a box without a height. The field says the words the file
    would be refused with. Such a file would build nothing, where a step
    that fails still shows the rest (what does not build, below).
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
- **Moving an object.** A selected object shows three arrows at the middle
  of its box, along `x`, `y`, and `z`. A drag of an arrow moves the object
  along it, by whole tenths of a millimetre, and with the zoom key held by
  any amount; the object moves in the view while it is dragged, and its
  `at` is written when the drag ends. A drag that ends where it began
  writes nothing.
  - The arrows are 72 pixels long at every zoom, where their axis lies
    across the line of sight, and shorter as it turns towards the eye; an
    axis of which the view shows less than three tenths has no arrow.
    They are drawn over the bodies, the lines, and the shared space.
  - A press within 9 pixels of an arrow's line takes the arrow, the
    nearest of them; within 16 pixels of the middle, where the three
    begin, a press is on the body. A press on an arrow turns nothing and
    selects nothing.
  - The object moves by the pointer's movement laid on the line of the
    axis in the view: the place that was pressed stays under a pointer
    that follows the arrow, and a movement across the arrow moves nothing.
  - While an arrow is dragged, only that arrow shows, and the distance
    stands beside its point, inside the view: `12 mm`. Escape puts the
    object back and writes nothing, whatever the pointer does until it is
    let go.
  - Letting go writes one number: the coordinate of `at` along the arrow,
    as a number with at most six decimals. The other two stay as they are
    written, an expression too; an expression in the coordinate that moved
    gives way to the number. An object without `at` is given the list, as
    the last field before its `steps` or its `file`, on a line of its own
    where that field has one.
  - The body stays where the hand left it until the world is built from
    the file. A build that comes while an arrow is dragged ends the drag
    and shows what the file has.
- **Removing an object.** Delete or Backspace, with an object selected and
  the keyboard on the world, takes the object out of the file.
  - The key is a command, **Remove Selected Object from World**, as the
    keys of the canvas are commands ([canvas keys](canvas-keys.md)): Delete
    and Backspace, and Command+Backspace on a system with a Command key.
    It acts while the world has the keyboard and an object is selected. In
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
  - A step is named for what it did: "Change wall" for a parameter,
    "Change radius of post" for a number of a step, "Move lid" and "Turn
    lid" for where an object stands, "Remove lid".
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
    too: a step changes files of the workspace.
- **What does not build.** A change that makes a step fail is written like
  any other: the file is the user's, the strip says what failed, and undo
  takes it back.
- **What stays selected.** After a change the same object and face are
  selected while they are still there, so that a number can be changed
  again and again. The look stays too. When the selected face is gone,
  and with it the field that had the keyboard, the world takes the
  keyboard.
- What a hand does not do in this part: add a step or an object, change a
  name, a mode, or a choice of edges, or turn an object by a handle. An
  agent does these, or Source.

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
  selected stay under it, and the arrows of a selected object over it.
- The view asks the engine for the bodies and the pairs together, and the
  space of each pair comes with it as a mesh. The space is what the last
  build found: while an arrow is dragged it stays where it was.

## Colours

A body is the colour its object gives it, and light grey when it gives none;
edges are dark. These are the world's own colours, as a photograph's are its
own: they are the same under every theme, on the card, in the view, and in
a picture made for an agent. What BaseHalf draws around a world (what is
behind it in the view, the strip of errors, the panel of numbers) is
BaseHalf's and follows [light and dark](light-and-dark.md). What it draws on
the bodies lies on the user's material and has registered colours of its
own: the tint of a selected face and the lines around it, and the arrows of
a selected object, red along `x`, green along `y`, and blue along `z`, each
with a white rim that keeps it apart from a body of its own colour. These
are the same under every theme. The space two objects share has the
theme's colour of an error, as the strip's words have.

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

## Verification

- Unit tests of the format: reading, errors with places, expressions.
- Unit tests of the engine with the module loaded in the test runner:
  criteria 1 to 5 and 10.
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

## Unresolved

None that blocks the first part. The parts named under
[non-goals](#non-goals) each begin with their own section here.

- The parameters of a part's file can be changed only in that file's own
  world view, or in Source.
