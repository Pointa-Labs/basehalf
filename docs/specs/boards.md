# Boards

Status: Draft (2026-11-29; the first part: the board file, the engine that
routes and checks it, and the command for agents; the same day, after an
agent designed two boards from the skill's text alone: a footprint that can
be looked at, the plain names fitted to the standard parts, names read whole,
a report of what is there, and pictures that show pins, places, and scale;
and the second part: the card of a board, the board view, and a board on
the card and in the view of a world; and what is not the file's answer is
kept nowhere; and the third part, D166: footprints from KiCad files, and a
board written out as a KiCad board with its project; and the fourth part,
D167: copper areas, poured after routing; and D169: the least gap between
two holes, `holeGap`; and D171: the lines printed beside the parts as a
factory prints them, `silkWidth`, a footprint file's own name in
`parts.csv`, and a light's cathode as its pad 1; D175, after an agent
built a battery sensor from the skill's text alone: TQFP and LQFP fitted to
their outlines, the words of a piece that changes nothing beside the
others, a header of two rows numbered across and `son` counter to the
clock, a pin on several pads, a picture into a folder that is not there, a
pour that joins a pad by two spokes or none, and a net's width as a net
class and a rule of KiCad's; and D176: the leads of a
part's pads with holes, `leads`, which stand out under the board in a
world; and D177: a pour that carries its net in place of traces, each pad
of the net joined to it by its hole, the pour's copper, or a via beside the
pad; and D188, after an agent who built a conveyor's board met copper of
the router that the check refused: the router asked the board's own
distances, each net drawn at the width it asks, the widest first, what the
router gives held to the rules before it is drawn and drawn again where it
breaks them, a net that cannot be routed within them a finding of its own,
and the copper of a board the same whatever was routed before it; and D191,
after an agent built a printer's board from the skill's text alone, whose
check drew no copper because the router refused one route: a route the
router refuses is refused alone and said by its pins, the TO-220 and the
SSOP held to the pitch of their outlines, a footprint whose pads of two pins
meet refused, and the board's `rise` and `copper`, by which a run holds the
copper of each net to its current; and D194: the schematic, a projection
of its own that BaseHalf draws from the parts and nets, in
[the schematic](schematic.md); and D214: the contacts of the USB-C
receptacle by name, the families of four sides whose `w` sets their `h`,
the holes a pad written in the file has, and two ways round, a part of
several things and a net's one width)
Decision: [D162](../decisions.md#d162--a-board-is-a-file-of-parts-and-nets-that-basehalfs-engine-routes-checks-and-writes-for-a-factory-new-2026-11-29),
[D166](../decisions.md#d166--a-footprint-may-be-a-kicad-footprint-file-and-a-board-goes-out-as-a-kicad-board-with-its-rules-new-2026-11-29),
[D167](../decisions.md#d167--a-board-has-copper-areas-poured-after-routing-from-the-routed-copper-new-2026-11-29),
[D169](../decisions.md#d169--two-holes-of-a-board-keep-a-least-distance-between-their-walls-new-2026-11-29),
[D171](../decisions.md#d171--the-lines-printed-on-a-board-are-what-a-factory-prints-and-a-lights-cathode-is-its-pad-1-new-2026-11-29),
[D175](../decisions.md#d175--what-an-agent-who-built-a-battery-sensor-could-not-find-tqfp-and-lqfp-fitted-to-their-outlines-headers-numbered-across-a-pin-on-several-pads-the-current-of-a-small-part-a-serial-input-that-floats-a-frequency-and-its-duty-over-one-span-a-pour-joined-by-two-spokes-or-none-and-a-nets-width-in-kicad-new-2026-11-29),
[D176](../decisions.md#d176--a-vary-searches-every-pair-that-moves-a-boards-part-is-named-where-it-meets-another-object-and-a-parts-leads-stand-out-under-the-board-new-2026-11-29),
[D177](../decisions.md#d177--a-pour-may-carry-its-net-in-place-of-traces-each-pad-joined-to-it-by-its-hole-its-copper-or-a-via-beside-the-pad-new-2026-11-29),
[D188](../decisions.md#d188--the-router-is-held-to-the-boards-rules-it-is-asked-the-boards-own-distances-draws-each-net-at-its-width-and-what-breaks-a-rule-is-drawn-again-or-is-a-finding-of-its-own-new-2026-11-30),
[D191](../decisions.md#d191--a-route-the-router-refuses-is-refused-alone-footprints-keep-the-pitch-of-their-outlines-and-a-run-holds-the-copper-of-each-net-to-its-current-and-a-mosfet-to-its-heat-new-2026-11-30),
[D194](../decisions.md#d194--a-board-has-a-schematic-that-basehalf-draws-from-its-parts-and-nets-and-that-shows-the-circuit-working-while-the-board-runs-new-2026-11-30),
[D214](../decisions.md#d214--a-picture-of-a-running-world-shows-what-the-run-made-and-the-skill-says-what-the-first-benchmarks-agents-had-to-find-out-new-2026-12-01)
Related: [worlds](worlds.md), [the schematic](schematic.md), [agent skill](agent-skill.md),
[the selection agents can see](selection-for-agents.md),
[dependency policy](../dependency-policy.md),
[what the package holds](what-the-package-holds.md),
[code organization](../harness/code-organization.md)

## The rule

**A board is a file that says what is on it and what is connected to
what.** Its parts, where each stands, and its nets are plain text. BaseHalf's
engine draws the copper between the pins, checks what it drew against the
rules of making a board, and writes the files a factory takes. An agent
writes the file as it writes a world, a person changes the same file by
working on the board, and the engine does the same work for both, in the
window and in a command.

**The copper is worked out, not written.** The file holds no trace. The same
file gives the same copper, so a board can be made again from its file
alone. A copper area is written as what it is for, its net and its side, and
its copper is worked out as the traces are.

**The engine's answer is the judge.** A board is right when the engine's own
check passes: every net is one piece of copper, no two nets come closer than
the rules allow, and nothing lies where the board is not. The check does not
trust the router: it reads the copper as geometry.

## Problem

A product made of hardware has a board in it. An agent that designs one
today writes the files of a board program by hand, which fails where a
number is off by a grid step, or drives that program through its own
interface, which the user has to install and BaseHalf cannot show. Reports
of 2026 agree that an agent does better with a description it writes as
data and an engine that answers, than with a board file written whole.

Measured on 2026-11-29: a board of 13 parts and 10 nets on two layers, 46 by
30 mm (a USB-C socket, a regulator, a microcontroller, a button, a light, a
header, four holes), written as a list of parts and nets, was routed by a
router under a licence the [dependency policy](../dependency-policy.md)
allows in 0.67 s, without a network: 10 of 10 nets, 17 vias. A check
written apart from the router found every net in one piece and no gap under
0.15 mm, and one defect of the router, four traces 0.1 mm wide where 0.15 was
asked. Gerber and drill files were written in 12 ms and read back as
well-formed.

## Goals

- A board is a text file an agent can write, read, and change, and that git
  compares line by line.
- An agent can check a board without the window: which nets are connected,
  what breaks a rule and where, and what the board looks like.
- The files a factory takes come from the same file by one command.
- The engine works without a network, and every part of it is under a
  licence the dependency policy allows.
- A board can stand in a [world](worlds.md), so that it is seen to fit the
  shell around it.

## Non-goals

Meant, each with its own part of this specification first:

- Moving a part by hand, and traces a person fixes in place.
- More than two layers, pairs of traces of matched length. (Copper areas
  are [pours](#pours), D167; the drawing of the circuit is
  [the schematic](schematic.md), D194.)
- Running the circuit: the program of its microcontroller against its nets is
  [running a board](board-running.md); its voltages are not meant yet.
- Placing the parts for the user.

Never meant:

- Reading or writing the files of other board programs as the source. They
  may come as a format to bring in or to write out.
- A library of every part that can be bought. A part is described where it
  is used; a file of parts may be shared between boards.

## Terms

- **Board file**: a file whose name ends in `.board.json`.
- **Part**: one thing soldered to the board, with a name (`R1`), a
  footprint, and a place.
- **Footprint**: the copper a part is soldered to, its pads, each with a
  pin's number.
- **Pin**: one connection of a part, named `PART.PIN`: `R1.1`, `U1.VIN`.
- **Net**: pins that are connected.
- **Copper**: the traces and vias the engine drew for the nets, and the
  copper of the pours.
- **Pour**: a copper area of one net on a side of the board, which fills
  what the other copper leaves: a ground plane is a pour of `GND`. Its
  pieces of copper that lie apart are its **islands**.
- **Carried net**: a net that a pour carries in place of traces. The router
  draws none of it; each of its pads reaches the pour through its own hole,
  the pour's copper, or its **fanout**, a via beside the pad and a short
  trace from the pad to the via ([a net carried by its
  pour](#a-net-carried-by-its-pour)).
- **Rules**: the least distances and sizes the board is made with.

Lengths are millimetres and angles degrees. `x` is to the right and `y` away
from the viewer, seen from the board's top, as in a world; the top of the
board is the side at the greater `z`.

## The board file

A board file is JSON, read with comments and a comma after the last entry,
and written strictly, as a world file is.

```json
{
  "board": 1,
  "outline": { "rect": [46, 30], "round": 2 },
  "rules": { "clearance": 0.15, "width": 0.2 },
  "holes": [
    { "name": "m1", "at": [-20, -12.5], "diameter": 2.7 }
  ],
  "parts": [
    { "name": "U1", "footprint": "sot223", "at": [-4, 0], "value": "AMS1117-3.3",
      "pins": { "GND": 1, "VOUT": 2, "VIN": 3 } },
    { "name": "C1", "footprint": "0603", "at": [-10, 0], "rotate": 90, "value": "10uF" },
    { "name": "R1", "footprint": "0603", "at": [6, 8], "value": "330" },
    { "name": "D1", "footprint": "0603", "at": [10, 8], "value": "green", "pins": { "K": 1, "A": 2 } }
  ],
  "nets": [
    { "name": "5V", "pins": ["U1.VIN", "C1.1"] },
    { "name": "GND", "pins": ["U1.GND", "C1.2", "D1.K"] },
    { "name": "LED", "pins": ["R1.2", "D1.A"] }
  ],
  "open": ["R1.1"]
}
```

The light's cathode is pad 1: `0603` marks pad 1 with its printed lines,
and whoever assembles or inspects a board reads that mark as a light's
cathode ([a light's mark](#a-lights-mark)).

- `board` is the version of the format, `1`; a larger number is a board of a
  later BaseHalf, which this one does not build and does not change.
- `parameters` and expressions are as in a world file, and so is `shared`,
  the list of files whose parameters the board has too
  ([sizes that files share](worlds.md#sizes-that-files-share)): a board
  and the parts around it take their sizes from one place. A board's
  parameter has no `range`, which makes a parameter of a world a joint
  ([worlds](worlds.md#the-world-file)): a parameter written with one is an
  error of the file at its place (D181).
- `outline` is one closed outline, as a profile of a world is: `rect`,
  `circle`, `slot`, or `polygon`, with `center` and `round`. The board lies
  in the plane of `x` and `y`. A `rect`, a `circle`, and a `slot` lie about
  the origin unless `center` says where: a board of `"rect": [46, 30]`
  reaches from -23 to 23 and from -15 to 15. The number of `circle` is its
  radius.
- `thickness` is the board's, 1.6 by default. `layers` is 2, the only
  number of this part; a file may leave it out.
- `rules` gives the least gap between copper of two nets (`clearance`, 0.15
  by default), the width of a trace (`width`, 0.2), the pad and the drill of
  a via (`via`: `[0.6, 0.3]`), the least distance of copper from the
  board's edge and from a hole (`edge`, 0.3), the least gap between
  the walls of two drilled holes (`holeGap`, 0.25, which is KiCad's default
  for a board; D169), and the least width of a line printed beside a part
  (`silkWidth`, 0.15, the least width factories state they print; a
  thinner line of a footprint is printed this wide, D171,
  [printed lines](#printed-lines)). `edge`, `holeGap`, and `silkWidth` may
  be 0, and none is less. Two more rules are of the current the copper
  carries, which a run holds it to (D191; [running a board, "The copper of a
  net and its current"](board-running.md#the-copper-of-a-net-and-its-current)):
  `copper`, the thickness of the copper of both sides, 0.035 unless given
  (the 1 oz/ft² that factories make the outer layers of a board with unless
  they are asked for more; 0.07 is 2 oz), and `rise`, the most the copper may
  warm above the air at its current, in degrees Celsius, 10 unless given.
  Each is larger than 0. Neither changes the copper, the check, or what a
  factory takes: the thickness is ordered from the factory with the files.
  `holes` is no field of the rules: it is the list of the board's holes,
  below. `holeGap` holds between every two holes drilled through the
  board: the holes of vias, the holes of pads, and the holes without
  copper, the board's own and those of footprints, by name or from KiCad
  files. Two holes of one footprint are not held against each other: they
  are where the footprint's maker drew them, as a footprint's pads are not
  held against its own holes. KiCad holds them
  ([a KiCad board](#a-kicad-board)).
- `holes` are holes through the board that carry no copper, each with a
  `name`, `at`, and `diameter`.
- A part has `name`, `footprint`, and `at`, and may have `rotate` (counter
  to the clock seen from the top), `side` (`top`, the default, or
  `bottom`), `value` (what is printed in the list of parts: `10uF`), `part`
  (the maker's number, for buying it), `height` (of its body above the
  board, for a world), `body`, `leads`, `pins`, which gives names to the
  numbers of its footprint's pads, and `place`.
- A part whose `model` names a part file, `{ "file": "parts/AMS1117-3.3.part.json" }`,
  takes its pins from the part file where it gives them, and gives no `pins`
  of its own; the part file's package is held against its footprint
  ([running a board, "Part files"](board-running.md#part-files), D196).
- `pins` gives each name the number of its pad, `"VIN": 1`, or a list of
  the numbers of its pads, `"GND": [3, 5, 21]`, for a pin of a chip that
  is on several pads, as the ground of an ATmega328P in its TQFP is. A name
  of a list is one pin: a net that names it joins every pad of the list,
  and a run knows it as one pin. A number is a whole number or letters and
  digits in quotes, each a pad of the footprint, and a list holds a pad
  once. Two names that share a pad name one pin, and give it the same
  pads. A name that is the number of a pad names that pad's pin: its pads
  are that pad, or a list that holds it. (Decided 2026-11-29, D175.) Where
  the copper parts the pads of such a pin, the check's `connected` names
  each of its pads with its number, `U4.GND (pad 13)`, so that the pad cut
  off is seen (D195); before, it named the pin alone, which every piece
  had.
- `body` is the part's own body seen from the top, for a part with a
  `height`: its width along `x` and its depth along `y` in the footprint's
  directions, `[5, 2.5]`, about the footprint's origin, or
  `{ "size": [9, 7.3], "at": [0, 2.2] }` for a body whose middle is
  elsewhere, as that of a connector that reaches over the board's edge. It
  is turned and put on its side with the footprint. It changes what stands
  in a world ([a board in a world](worlds.md#a-board-in-a-world)) and
  nothing of the board: the place a part takes, which the check of parts
  tests, is its footprint's.
- `leads` is how far the leads of a part's pads with holes stand out of
  the board on the side away from the part, in millimetres: 1.5 where it
  is left out, the most that IPC J-STD-001 lets a lead stand out on a
  board of class 3 (D176), and 0 for none. A lead that is not cut after
  soldering, as the tail of a pin header, is given from the part's
  drawing: the tail's length less the board's `thickness`. Like `body`, it
  changes what stands in a world and nothing of the board. A part without
  a pad with a hole has no leads, nor a part that is not placed, and
  `leads` on either is an error.
- `"place": false` says that nothing is put on the part's pads: a pad to
  test at, a place left empty. The part has its pads and its copper as every
  part has, it gets no paste, and neither `parts.csv` nor `positions.csv`
  has a line for it. `place` is `true` where it is left out.
- **A part of several things** (D214, its way round said in the skill). A
  part has one model, so a part that is several things at once is written
  as a part for each at one place: a thumb joystick of two potentiometers
  and a switch, or an encoder with a push switch, is a part whose model is
  the first, with the `value`, `part`, `height`, and `body` of what is
  bought and the pads of its own pins, and a part for each other thing at
  the same `at` and `rotate`, with `"place": false` and the pads of its own
  pins, so that the lists of an export hold the part bought once. Each such
  part takes the box of its own pads as its place, which the check of parts
  holds against the others': it fits a part whose things have their pins
  apart, as these two have. Its pads get no paste, which pins in holes do
  not need; a part of pads on the surface and several models has no way
  round yet, and is written as one part of the model the run needs most.
  The first benchmark's pan-tilt and keypad found this way themselves.
- A part stands as its footprint, turned by `rotate` about the footprint's
  origin, and moved to `at`. A part on the bottom is first mirrored from
  left to right, as a part looks that is seen through the board from the
  top, and then turned, counter to the clock seen from the top as every
  part is. `rotate` is any angle.
- A `footprint` is the name of a standard one with its sizes in it, as the
  engine's library of footprints reads it (`0603`, `sot223`, `soic8`,
  `pinrow4`; see [footprints by name](#footprints-by-name)), the path of a
  KiCad footprint file from the folder of the board file, a name that ends
  in `.kicad_mod` (`parts/usb_c.kicad_mod`; see
  [footprints from KiCad files](#footprints-from-kicad-files)), or
  `{ "pads": [...] }`, the pads themselves, each with `pin`, `at`, `size`,
  and for a pad with a hole `drill`.
- A pad written in the file is a rectangle of `size`, its width and
  height, about `at`. `round` rounds its corners by that radius, up to half
  the shorter side, which makes a circle of a square and a rounded slot of
  a rectangle. `drill` is the diameter of a round hole through its middle,
  smaller than the pad. A pad with a hole has copper on both sides of the
  board; a pad without one on the side of its part. A pad written in the
  file has only a round hole and always copper around it: a slot, and a
  hole that carries no copper (a switch's peg, a connector's locating
  post), come from a footprint file, whose oval drills and holes without
  copper are read ([footprints from KiCad
  files](#footprints-from-kicad-files)), or a hole without copper is one of
  the board's `holes`, at the part's place (D214 says it in the skill,
  where the first benchmark's keypad met it). `pin` is a whole
  number, or letters and digits in quotes; several pads may have one
  number and are then one pin. Beside `pads` such a footprint may say
  `"overEdge": true`: its part is made to hang over the board's edge.
  `{ "file": "parts/usb_c.kicad_mod", "overEdge": true }` says the same
  of a footprint file, whose own format has no word for it.
- A net has `name` and `pins`, and may have `width` for its traces. A pin is
  in at most one net.
- Names are as in a world file; a part's name is unique among parts and
  holes, a net's among nets. The name of a net and the name of a pin may
  also start with a digit, as `5V` and `3V3` do.
- A pin of a net is written as the name of its part, a dot, and the pin:
  the name `pins` gives it, or the number of its pad. A pin named by its
  name and by its number is one pin, and so is a pin named by any number of
  its list: `U2.GND`, `U2.3`, and `U2.21` are one pin of `"GND": [3, 5,
  21]`, which is in one net at most.
- `open` is a list of pins, each written as a pin of a net is, that are
  left without a connection on purpose. The report does not list them as
  `unconnected` ([building](#building)). A pin is in `open` once, and a pin
  of a net is not in `open`.
- `pours` is a list of copper areas, each with `net` and `side`, and
  [pours](#pours) says what each is and how it is made:
  `"pours": [{ "net": "GND", "side": "both" }]` is a ground plane on both
  sides, which adds copper to the traces of `GND`, and
  `"pours": [{ "net": "GND", "side": "bottom", "carries": true }]` a plane
  of the bottom that carries `GND` in place of its traces
  ([a net carried by its pour](#a-net-carried-by-its-pour)).
- `bodies` are the bodies that the board's heaters heat and its thermistors
  read, each with its heat capacity, its loss to the air, and the highest
  temperature it takes, by its name
  ([running a world, "Heat"](world-running.md#heat), D185). `check`,
  `picture`, and `export` read them and leave them out.

Errors of the file are as a world file's: what is not JSON, a field the
format does not have, a value of the wrong kind, a name used twice, a pin
that names no part or no pad of its part, a name of `pins` given a pad
that is not there, a pad twice, an empty list, or the pads of another
name in part, a pin in two nets, a pin in a net and in `open`, a net of
one pin, `leads` on a part that has no leads, a footprint the library
does not have, a name of a footprint that is not read whole
([footprints by name](#footprints-by-name)), a footprint by name whose
pads of two pins meet ([leads on a pitch](#leads-on-a-pitch)), and a footprint file that is
not there, cannot be read, or holds what a board of this version does not
([footprints from KiCad files](#footprints-from-kicad-files)), and of a
pour, a net that is not a net of the board, a value of its own that the
rules do not allow, a pour of no copper ([pours](#pours)), and a pour that
carries its net and is not one side of the whole board, a net carried
twice, or a side that carries two nets ([a net carried by its
pour](#a-net-carried-by-its-pour)). Each names
its place and its line, and nothing is built. A board of more parts, nets,
or pours than the [limits](#limits) allow is such an error, at `parts`, at
`nets`, or at `pours`.

The errors of `pins` say what to write as well as what is wrong (D175):
"\"GND\" is given true: give it the number of its pad, as \"GND\": 3, or a
list of the numbers of its pads, as \"GND\": [3, 5, 21]." A pin given
twice is told to be given once, with all of its pads in a list; a pad that
the footprint does not have is told with the pads it has; and two names
that share a pad are told to give it the same pads, or the pad to one of
them.

### Footprints by name

A name of a footprint is read by the library's grammar: the family, its
count of pins or its size, and after `_` pieces that each change one size
(`pinrow6_p2mm`). BaseHalf keeps no list of names of its own. It keeps, for
the plain names of the table below, the sizes that fit the standard part
where the library's do not, and for a header of two rows, `msop`, and `son`
the numbers that real ones have. (Decided 2026-11-29; the sizes of
BaseHalf's own were added the same day, see the note under D162, and those
of TQFP and LQFP and the numbers of headers and of `son` with D175.)

- The library is taken at one exact version, so a name gives the same pads
  until BaseHalf changes that version, and a test holds the pads of every
  name of the table against its numbers. A change of version is a change of
  this specification's engine and is tested as one.
- At the version taken (0.0.452) the library reads the sizes of chips with
  two pads by their number alone (`0402`, `0603`, `0805`, `1206`, and
  `cap0603`, `res0603`, `led0603`, `diode0603` for the kinds), and these
  106 families: `axial`, `bga`, `breakoutheaders`, `cap`, `crystal`,
  `d2pak`, `dfn`, `diode`, `dip`, `do219ad`, `dpak`, `electrolytic`, `fpc`,
  `hc49`, `headermodule`, `jst`, `lcc`, `led`, `led2835`, `led5050`, `lga`,
  `lqfp`, `m2host`, `melf`, `micromelf`, `minimelf`, `mlp`,
  `mountedpcbmodule`, `ms012`, `ms013`, `msop`, `pad`, `pinrow`,
  `platedhole`, `potentiometer`, `pushbutton`, `qfn`, `qfp`, `quad`,
  `radial`, `res`, `rj45`, `sma`, `smb`, `smbf`, `smc`, `smdpads`,
  `smdpinheader`, `smdpushbutton`, `smdslideswitch`, `smf`, `smtpad`,
  `sod110`, `sod123`, `sod123f`, `sod123fl`, `sod123w`, `sod128`, `sod323`,
  `sod323f`, `sod323fl`, `sod323he`, `sod323w`, `sod523`, `sod723`,
  `sod80`, `sod882`, `sod882d`, `sod923`, `soic`, `solderjumper`, `son`,
  `sop8`, `sot`, `sot143`, `sot223`, `sot23`, `sot23w`, `sot25`, `sot323`,
  `sot343`, `sot363`, `sot457`, `sot563`, `sot723`, `sot886`, `sot89`,
  `sot963`, `ssop`, `stampboard`, `stampreceiver`, `to220`, `to220f`,
  `to252`, `to263`, `to92`, `to92l`, `to92s`, `tqfp`, `tssop`, `usba`,
  `usbcmidmount`, `usbmicro`, `vson`, `vssop`, `wson`.
- The library reads a name without regard to capitals (`SOT223`).
- A footprint that cuts a piece out of the board (`m2host`) is refused as
  one the library does not have, with that reason: a board of this part
  has one outline and round holes.
- The library says of no footprint that its part hangs over the board's
  edge. Three of its sockets are made for the edge, and the engine takes
  them so: `usba`, `usbcmidmount`, and `usbmicro`.
- From a footprint the engine takes the pads, the holes without copper,
  the lines printed beside the part, and the outline of the place the part
  takes; it leaves out the text the library would print and the notes for
  a factory's drawing.
- **How the pads are numbered,** each kind as the drawings of its packages
  and its connectors number it (the list said since D175), seen from the
  top:
  - A chip of two pads, a diode, and a light: pad 1 on the left.
  - A package with two rows of pads (`soic`, `tssop`, `msop`, `ssop`,
    `dip`, `son`, `sot23_6`): it stands with its rows upright; pin 1 is the
    upper pad of the left row, and the numbers go down the left row and up
    the right row, counter to the clock. `sot23` has pins 1 and 2 on the
    left and 3 on the right; `sot223` and `sot89` have 1, 2, 3 from the top
    down on the left, and the tab of `sot223` is pad 4 on the right. A few
    families lie on their side, with their rows along `x` (`wson`), and are
    numbered counter to the clock all the same, pin 1 at the left of the
    lower row.
  - A package with pads on four sides (`tqfp`, `lqfp`, `qfp`, `qfn`,
    `quad`): pin 1 is the upper pad of the left side, and the numbers go
    down the left side, along the bottom to the right, up the right side,
    and along the top to the left, counter to the clock.
  - A row of pins (`pinrow4`, `jst`, `fpc`): pin 1 on the left.
  - A header of two rows (`pinrow6_rows2`, and the library's other names
    of the family, `pinheader` and `headermodule`): numbered across, as a
    real header and KiCad's are, pin 1 at the left of the lower row, pin 2
    above it, the odd pins along the lower row and the even ones along the
    upper, from left to right; pin 1 has the square pad. It is KiCad's
    header of two rows turned a quarter turn counter to the clock, as a row
    of one is KiCad's row of one turned so: with `"rotate": -90` it stands
    as KiCad draws it and as pinouts print it, pin 1 at the upper left, pin
    2 to its right, and pin 3 under pin 1. A header with two pins in each of
    three or more rows (`pinrow6_rows3`) stands upright already and is
    numbered as KiCad draws it: pin 1 at the upper left, pin 2 to its right.
    A header of three or more rows and columns is numbered row by row from
    the upper left, as the library numbers it, which no drawing was held
    against. A name that gives the library's own `pinnumbering` keeps the
    library's numbers.
  - A footprint file numbers its pads itself
    ([footprints from KiCad files](#footprints-from-kicad-files)).
  - The USB-C receptacle `usbcmidmount` (D214, said in the skill, where the
    first benchmark's waterer had to guess it): pads 1 to 4 are the four
    tabs of its shell, 1 and 2 at the back, 3 and 4 at the front, and pads
    5 to 16 its contacts in one row at its back, from left to right seen
    from the top with its mouth toward `-y`: GND (A1, B12), VBUS (A4, B9),
    SBU2 (B8), CC1 (A5), D− (B7), D+ (A6), D− (A7), D+ (B6), SBU1 (A8),
    CC2 (B5), VBUS (A9, B4), and GND (A12, B1), the order of the USB Type-C
    specification's receptacle seen so, and of the 16-contact receptacles
    whose land pattern it is. So a sink names `"VBUS": [6, 15]`, `"CC1": 8`,
    `"CC2": 14`, `"GND": [5, 16]` with the shell's tabs where its maker
    grounds them, and the two D+ and the two D− are each joined on the
    board, as the plug's turn needs. A part bought is held against its own
    drawing, as every footprint is.

  The numbers of a header of two rows, and those of `msop` and `son`, are
  given by the places of the pads after the library made them (D162, D175).
  What a footprint has is what [the command](#the-command-for-agents) shows
  of it, and that is looked at before a part is connected.
- **The pad its lines mark.** Of the footprints of two pads, the lines the
  library prints close on the side of pad 1 for the chips (`0603`,
  `cap0805`, `diode0603`) and the diodes (`sod323`, `sma`), and on the side
  of pad 2 for `led0402`, `led0603`, `led0805`, and `led1206`; `res0603`
  prints two lines that mark neither pad, and `sod123` prints none (seen at
  the version taken). The mark is read as a light's or a diode's cathode
  ([a light's mark](#a-lights-mark)).

#### A name is read whole

The library passes over what it does not know: at the version taken
`soic8_bogus3` and `soic8_padlength2mm` give the pads of `soic8`, and
`pinrow2x3` gives a row of two pins. BaseHalf does not let such a name pass.
Each is an error of the file at the part's `footprint`. (Decided 2026-11-29:
an error, not a warning in the report. A size that was asked for and not
given is a board that is wrong, and the report of a wrong board must not
say `ok`.)

- **Every piece after `_` changes the footprint.** The engine asks the
  library for the footprint of the name and for the footprint of the name
  without the piece, and holds the two answers against each other, with all
  that the library gives: pads, holes, lines, text, and the place. A piece
  whose taking away changes nothing was not read, or says what the name
  has without it, and is an error either way: "The piece "bogus3" of the
  footprint "soic8_bogus3" changes nothing: the library of footprints does
  not read it, or it says what the footprint has without it. Leave it
  out." This asks nothing of how the library reads a piece, so it holds
  for a version of the library that reads pieces otherwise. Its price is
  that a size may not be written out where it is the usual one
  (`pinrow4_p2.54mm`).
- **A piece beside the others.** Of a name with several pieces after the
  first, a piece is taken away from the name as it is, so that what it
  changes is what it changes beside the others. Where it changes nothing
  there, the engine asks the library once more, for the plain name with
  that piece alone, and the words say which it is (D175): "The piece
  "w7mm" of the footprint "tqfp32_w7mm_h7mm" changes nothing beside its
  other pieces, "h7mm": alone it changes the footprint, so another piece
  sets the same size. Leave one of them out." where the piece alone
  changes the footprint, and "The piece "bogus3" of the footprint
  "soic8_pw0.5mm_bogus3" changes nothing, beside its other pieces,
  "pw0.5mm", or alone: the library of footprints does not read it, or it
  says what the footprint has without it. Leave it out." where it does
  not. A name with one piece after the first keeps the words above.
- **The first piece is read to its end.** For a family that is counted, the
  library takes the number a first piece starts with and passes over what
  follows it. The engine holds the first piece against the family and the
  count the library says it read, and a first piece that is longer is an
  error: "The library of footprints reads "pinrow2x3" as "pinrow2" and
  passes over the rest." A row of pins in two rows is `pinrow6_rows2`.
- The sizes BaseHalf gives a plain name are pieces too, put after the first
  piece and before the pieces of the file. So a piece of the file changes
  one size of BaseHalf's pattern (`soic8_pw0.5mm`), and a piece that says
  what BaseHalf's pattern has is an error as every piece is that changes
  nothing. A piece of the file takes the place of the piece of BaseHalf's
  that sets the same size: in the families with pads on four sides
  (`tqfp`, `lqfp`), `w` and `h` set the distances of the two pairs of
  rows, and one of them given alone sets both, so the file's `w` or `h`
  takes the place of BaseHalf's `w` (`tqfp32_h7mm` is 7 by 7 mm, as the
  library reads it).

#### The plain names and the standard parts

For the packages below, the plain name was held against the land patterns
that are published, on 2026-11-29. How a name was judged:

1. A pattern is published when a document states the pattern of IPC-7351
   at density level B for the package, or when a maker's drawing of the
   package gives one. The numbers held are a pad's length along the lead,
   its width across the lead, the distance between the middles of the two
   rows of pads, and the pitch. For the packages with pads on four sides
   (D175) the pattern of IPC-7351 at density level B is worked out by its
   equations from the outline of the package, and is held against KiCad
   10.0.7's own footprint of that outline, which KiCad's generator works
   out by the same standard; "rows" is then the distance between the
   middles of two opposite rows.
2. The library's plain name is kept where each of these numbers is within
   0.1 mm of one published pattern. For chips of two pads, whose makers
   print ranges, and patterns that differ among themselves by more than
   that, it is kept where each number lies within what the makers'
   patterns span, widened by 0.1 mm.
3. Where it is not kept, and IPC-7351 level B is stated, or worked out and
   KiCad's footprint has it, or the drawings of two makers agree within
   0.1 mm in every number, BaseHalf gives the plain name that pattern. A count of pins of the same outline, for which
   one maker's drawing gives that same pattern, gets it too (`soic14`,
   `tssop8`, `tssop20`); the table says where this is so.
4. Where neither holds, the name stays the library's and is marked "not
   verified": the makers' patterns differ. The land pattern is then taken
   from the datasheet of the part that is bought, and written as pads.

No pattern here is a promise for a part: a land pattern is held against the
datasheet of the part that is bought, and written as `{ "pads": [...] }`
where it differs.

Lengths in millimetres. "Pads" is along the lead by across it; "rows" is the
distance between the middles of the two rows of pads (for a chip and a
diode, of the two pads).

| Name | Pads | Rows | Pitch | The library's plain name | Published | Whose |
| --- | --- | --- | --- | --- | --- | --- |
| `0402` | 0.54 × 0.64 | 1.02 | | the same | Vishay 0.6 × 0.6 at 1.05; Yageo 0.5 × 0.6 at 1.0; KEMET (IPC level B) 0.62 × 0.62 at 0.90; Murata 0.35–0.45 × 0.4–0.6 at 0.65–0.95 | the library's |
| `0603` | 0.8 × 0.95 | 1.65 | | the same | Vishay 0.75 × 1.00 at 1.50; Yageo 0.9 × 0.8 at 1.7; KEMET (IPC level B) 0.95 × 1.00 at 1.60; Murata 0.6–0.7 × 0.6–0.8 at 1.2–1.5 | the library's |
| `0805` | 1.025 × 1.4 | 1.825 | | the same | Vishay 0.95 × 1.45 at 1.95; Yageo 0.9 × 1.2 at 2.1; KEMET (IPC level B) 1.15 × 1.45 at 1.80; Murata 0.6–0.7 × 0.8–1.1 at 1.6–1.9 | the library's |
| `1206` | 1.125 × 1.75 | 2.925 | | the same | Vishay 1.05 × 1.80 at 2.55; Yageo 1.0 × 1.5 at 3.2; KEMET (IPC level B) 1.15 × 1.80 at 3.00; Murata 0.8–0.9 × 1.0–1.4 at 3.0–3.3 | the library's |
| `sot23` | 1.325 × 0.6 | 2.275 | 0.95 (pins 1 and 2 are 1.9 apart) | the same | TI DBZ0003A 1.3 × 0.6 at 2.1; onsemi 318 0.95 × 0.56 at 1.95; Diodes SOT23 0.9 × 0.8 at 2.0; NXP SOT23 0.7 × 0.6 at 2.0 | the library's, not verified |
| `sot23_5` | 1.325 × 0.6 | 2.275 | 0.95 | the same | TI DBV0005A 1.1 × 0.6 at 2.6; Microchip C04-2091 1.10 × 0.60 at 2.80; Diodes SOT25 0.80 × 0.55 at 2.40; onsemi 483 1.0 × 0.7 at 2.4 | the library's, not verified |
| `sot23_6` | 1.0 × 0.6 | 2.6 | 0.95 | the same | TI DBV0006A 1.1 × 0.6 at 2.6 (Diodes SOT26 and NXP SOT457: 0.8 × 0.55 at 2.4) | the library's |
| `sot223` | leads 2.0 × 1.5, tab 2.0 × 3.8 | 6.3 | 2.3 | the same | onsemi 318E-04, the same numbers (TI DCY0004A: 2.15 × 0.95 and 2.15 × 3.25 at 5.8) | the library's |
| `sot89` | outer pads 1.3 × 0.9; the middle pad 4.6 long with a head 1.733 wide | | 1.5 | the same | TI 4208221: 1.5 × 1.0, head 2.2 wide, 5.5 long; Diodes SOT89: 1.63 × 0.58, head 1.933, 4.53; NXP SOT89: 1.1 × 0.7, head 2, 4.6 | the library's, not verified |
| `soic8` | 1.55 × 0.6 | 5.4 | 1.27 | 1.0 × 0.6 at 4.3 | IPC-7351 level B, SOIC127P600X173-8N, as Skyworks 206198A states it; TI D0008A; Microchip C04-2057: all 1.55 × 0.60 at 5.40 | BaseHalf's |
| `soic14` | 1.55 × 0.6 | 5.4 | 1.27 | 1.0 × 0.6 at 4.3 | TI D0014A, the outline of `soic8` and `soic16` (NXP SOT108-1 1.30 × 0.60 at 5.30; onsemi 751A 1.18 × 0.58 at 5.32) | BaseHalf's, by one maker's drawing |
| `soic16` | 1.55 × 0.6 | 5.4 | 1.27 | 1.0 × 0.6 at 4.3 | IPC-7351 level B, SOIC127P600X165-16N, as Skyworks 206329A states it (NXP SOT109-1 1.75 × 0.70 at 5.65; onsemi 751B 1.12 × 0.58 at 5.28) | BaseHalf's |
| `ms012` (the narrow outline, 8 pins) | 1.55 × 0.6 | 5.4 | 1.27 | 1.0 × 0.6 at 4.9 | as `soic8` | BaseHalf's |
| `ms013` (the wide outline, 16 pins) | 1.9 × 0.6 | 9.4 | 1.27 | 1.0 × 0.6 at 8.5 | IPC-7351 level B, SOIC127P1032X265-16AN, as Skyworks 206329A states it; TI DW0016A 2.0 × 0.6 at 9.3 | BaseHalf's |
| `tssop8` | 1.5 × 0.45 | 5.8 | 0.65 | 1.45 × 0.3 at 4.45, pitch 0.5 | TI PW0008A (NXP SOT530-1 1.35 × 0.40 at 5.85; onsemi 948S 1.35 × 0.30 at 5.85) | BaseHalf's, by one maker's drawing |
| `tssop14` | 1.5 × 0.45 | 5.8 | 0.65 | 1.45 × 0.3 at 4.45, pitch 0.5 | TI PW0014A; Microchip C04-2087 1.45 × 0.45 at 5.90 | BaseHalf's |
| `tssop16` | 1.5 × 0.45 | 5.8 | 0.65 | 1.45 × 0.3 at 4.45, pitch 0.5 | TI PW0016A; NXP SOT403-1 1.5 × 0.4 at 5.90 | BaseHalf's |
| `tssop20` | 1.5 × 0.45 | 5.8 | 0.65 | 1.45 × 0.3 at 4.45, pitch 0.5 | TI PW0020A (onsemi 948E 1.26 × 0.36 at 5.80) | BaseHalf's, by one maker's drawing |
| `msop8` | 1.63 × 0.4 | 4.33 | 0.65 | the same sizes; pins 5 to 8 counted from the top of the right row | TI DGK0008A 1.4 × 0.45 at 4.4; NXP SOT505-1 1.15 × 0.45 at 4.35; onsemi 846A-02 0.80 × 0.48 at 4.45; each numbers the pins counter to the clock | the numbers BaseHalf's; the sizes the library's, not verified |
| `msop10` | 1.45 × 0.3 | 4.4 | 0.5 | 1.63 × 0.33 at 4.33; pins 6 to 10 counted from the top of the right row | TI DGS0010A; Skyworks Si5351 1.40 × 0.30 at 4.40 (NXP SOT552-1 1.4 × 0.27 at 4.50) | BaseHalf's |
| `son8` and every `son` | 0.52 × 0.35 | 2.8 | 0.5 | the same sizes; the pins of the right row counted from its top | KiCad 10.0.7's footprints of SON packages, each from a maker's drawing, number the right row from the bottom, counter to the clock | the numbers BaseHalf's; the sizes the library's, not verified |
| `tqfp32` | 1.475 × 0.55 | 8.325 | 0.8 | the same pads at 10.875 | IPC-7351 level B worked out from Microchip C04-074B, the ATmega328P's TQFP of 7 × 7 mm (MS-026 ABA); KiCad's TQFP-32_7x7mm_P0.8mm the same | BaseHalf's |
| `lqfp32` | 1.475 × 0.55 | 8.325 | 0.8 | 1.5 × 0.3 at 7.3, pitch 0.5 | the same outline 1.4 mm thick (MS-026 BBA), so the same pattern (KiCad's LQFP-32_7x7mm_P0.8mm, from NXP SOT358-1, 1.5 × 0.5 at 8.35) | BaseHalf's |
| `tqfp44`, `lqfp44` | 1.475 × 0.55 | 11.325 | 0.8 | 1.475 × 0.3 at 8.775 and 1.5 × 0.3 at 8.8, pitch 0.5 | worked out for 10 × 10 mm (MS-026 ACB and BCB); KiCad's TQFP-44_10x10mm_P0.8mm and LQFP-44_10x10mm_P0.8mm the same | BaseHalf's |
| `tqfp48`, `lqfp48` | 1.475 × 0.3 | 8.325 | 0.5 | 1.475 × 0.3 at 9.275 and 1.5 × 0.3 at 9.3 | worked out for 7 × 7 mm at 0.5 (MS-026 ABC and BBC); KiCad's TQFP-48_7x7mm_P0.5mm and LQFP-48_7x7mm_P0.5mm the same | BaseHalf's |
| `tqfp64`, `lqfp64` | 1.475 × 0.3 and 1.5 × 0.3 | 11.275 and 11.3 | 0.5 | the same | worked out for 10 × 10 mm (MS-026 ACD): 1.475 × 0.3 at 11.325, KiCad's TQFP-64_10x10mm_P0.5mm | the library's |
| `tqfp80`, `lqfp80` | 1.475 × 0.3 and 1.5 × 0.3 | 13.275 and 13.3 | 0.5 | the same | worked out for 12 × 12 mm (MS-026 ADD): 1.475 × 0.3 at 13.325, KiCad's TQFP-80_12x12mm_P0.5mm | the library's |
| `tqfp100`, `lqfp100` | 1.475 × 0.3 | 15.325 | 0.5 | 1.475 × 0.3 at 15.775 and 1.5 × 0.3 at 15.8 | worked out for 14 × 14 mm (MS-026 AED and BED), the package 100A of the ATmega2560 (Microchip DS40002211A, p. 412: MS-026 AED); KiCad's TQFP-100_14x14mm_P0.5mm the same (its LQFP-100_14x14mm_P0.5mm, from NXP SOT407-1, 1.6 × 0.3 at 15.35) | BaseHalf's |
| `tqfp144` | 1.475 × 0.3 | 21.325 | 0.5 | 1.6 × 0.25 at 21.4 | worked out for 20 × 20 mm (MS-026 AFB); KiCad's TQFP-144_20x20mm_P0.5mm the same | BaseHalf's |
| `lqfp144` | 1.5 × 0.3 | 21.3 | 0.5 | the same | as `tqfp144` (MS-026 BFB), KiCad's LQFP-144_20x20mm_P0.5mm | the library's |
| `sod123` | 0.9 × 1.2 | 3.3 | | the same | onsemi 425 0.91 × 1.22 at 3.27 (Diodes SOD123 0.9 × 0.95 at 3.15) | the library's |
| `sod323` | 0.6 × 0.45 | 2.1 | | the same | Diodes SOD323 0.59 × 0.45 at 2.11 (onsemi 477 0.63 × 0.83 at 2.23; NXP SOD323 0.6 × 0.6 at 2.2) | the library's |
| `dip8` | holes of 0.8 in round pads of 1.6, the pad of pin 1 square | 7.62 | 2.54 | the same | pitch and rows: TI P (R-PDIP-T8) and Microchip C04-018. Hole and pad: no drawing of the plastic package gives them; TI JG0008A, the ceramic package of the same pitch and rows, has holes of 1.0 in pads of 1.6, and the leads of the plastic one are up to 0.53 by 0.25 (TI) and 0.56 by 0.38 (Microchip) | the library's; hole and pad not verified |
| `pinrow4` and every `pinrow` | holes of 1.0 in round pads of 1.5, the pad of pin 1 square | | 2.54 | the same | hole: Harwin M20-999 1.02 ± 0.05; Samtec HTSW 1.02; for posts 0.64 square. No drawing gives a pad | the library's; the pad not verified |
| `to220` | holes of 1.1 in round pads of 1.9 | | 2.54 | holes of 1.0 at a pitch of 2.6 | JEDEC TO-220AB, its leads 2.54 apart (0.100 in) as the makers' drawings give them; the common footprint of the outline standing, after Vishay's drawing 66542 of the package: holes of 1.1 in pads of 1.905 by 2 at 2.54 (D191) | BaseHalf's |
| `ssop14`, `ssop16`, `ssop20`, `ssop24`, `ssop28` | 1.9 × 0.4 | 7.0 | 0.65 | 1.1 × 0.51 at 4.1, pitch 1.27 | JEDEC MO-150, the SSOP of a body 5.3 mm wide, by the common footprints of its variations AB, AE, AG, and AH (bodies of 5.3 by 6.2, 7.2, 8.2, and 10.2 mm for 14, 20, 24, and 28 pins), the same pads at each count; Microchip's land pattern of its SS package of 20 and 28 pins, 1.75 × 0.45 at 7.2, is within 0.2 mm of it (D191) | BaseHalf's, by the common footprints of the outline |

- **Not held against anything:** every other family and every other count
  of pins. `soic` and `tssop` of another count than the table's have the
  library's sizes (`tssop24` has a pitch of 0.5), and so have `ssop` of
  other counts than the table's, `vssop`, `sop8`, `qfn`, `qfp`, whose
  outlines of one count differ in their leads, and the rest; so has a TQFP
  or an LQFP of a count the table does not name. Their pitches were held
  against their outlines (D191, [leads on a pitch](#leads-on-a-pitch)).
- **A wide SOIC** is `ms013` for 16 pins. For another count it is written
  with its sizes: in `soic`, `w` is the distance between the outer ends of
  the two rows of pads, `pl` the length of a pad along the lead, `pw` its
  width, and `p` the pitch, so the pattern of `ms013` with 20 pins is
  `soic20_w11.3mm_pl1.9mm`. In `tssop`, `ms012`, and `ms013`, `w` is the
  distance between the inner ends of the rows. In `msop` the middles of the
  rows are `w + pl - 0.4` apart. In `tqfp` and `lqfp` the inner ends of the
  left and the right row are `w - 0.2` apart, and those of the upper and
  the lower row `h - 0.2`; `w` or `h` alone sets both. (Measured at the
  version taken.) So it is in every family of pads on four sides, `qfn`,
  `mlp`, and `quad` with them: `qfn24_w4mm` is 4 by 4 mm, and a name that
  gives both where they are equal is refused, the one piece changing
  nothing beside the other (measured 2026-12-01; D214 says it in the skill,
  where the first benchmark's balancer found it by the refusal).
- **What BaseHalf's sizes are, as pieces:** `soic8`, `soic14`, and `soic16`
  are read as `_w6.95mm_pl1.55mm_pw0.6mm`; `ms012` as `_w3.85mm_pl1.55mm`;
  `ms013` as `_pl1.9mm`; `tssop8`, `tssop14`, `tssop16`, and `tssop20` as
  `_p0.65mm_w4.3mm_pl1.5mm_pw0.45mm`; `msop10` as
  `_w3.35mm_pl1.45mm_pw0.3mm`; `tqfp32` and `tqfp48` as `_w7.05mm`,
  `tqfp100` as `_w14.05mm`, `tqfp144` as `_w20.05mm_pl1.475mm_pw0.3mm`,
  `tqfp44` as `_w10.05mm_p0.8mm_pw0.55mm`, `lqfp32` as
  `_w7.05mm_p0.8mm_pl1.475mm_pw0.55mm`, `lqfp44` as
  `_w10.05mm_p0.8mm_pl1.475mm_pw0.55mm`, `lqfp48` as `_w7.05mm_pl1.475mm`,
  `lqfp100` as `_w14.05mm_pl1.475mm`, and `tqfp` alone, which the library
  reads as 64 pins with pads 0.25 mm square, as `_p0.5mm_pl1.475mm_pw0.3mm`,
  the pads of `tqfp64`; `to220` as `_w12.7mm_id1.1mm` and `ssop14`,
  `ssop16`, `ssop20`, `ssop24`, and `ssop28` as
  `_p0.65mm_w6.8mm_pl1.9mm_pw0.4mm` (D191). The library sets the pitch of
  `to220` from `w`, the width of the body it prints, and not from `p`, which
  it reads and passes over: 0.4 of `w` over the gaps between the pins, and
  at least 2.5, so `w12.7mm` gives 2.54 and `to220_p2.54mm` is a piece that
  changes nothing. A `to220` with a count of its own (`to220_5`) keeps the
  library's sizes: no JEDEC outline of five leads in a row has them 2.54
  apart, and such a part is written as its maker's pads. In `ssop`, the
  middles of the two rows are `w + 0.2` apart. The library can say each of
  these patterns exactly, so none is written as pads of BaseHalf's own. The
  numbers of
  every `msop` and every `son` are put right after the library made the
  pads: the right row is counted from its bottom, so that the last pin is
  beside pin 1; a pad that is in neither row, as one under the package,
  keeps its number.
- **Seen and not changed,** because no document was held against them: a
  narrow `soic` of the library's sizes has pads that end 0.25 mm short of
  the least lead span of the outline (5.8), which is how `soic8` was found.

Sources, each read on 2026-11-29:

- IPC-7351, "Generic Requirements for Surface Mount Design and Land Pattern
  Standard", density level B, only as far as a maker's document states its
  numbers: Skyworks Si87xx data sheet 206198A, table 18; Skyworks Si864x
  data sheet 206329A, tables 7.1 and 10.1; KEMET C1002_X7R, table 3 (chip
  capacitors). IPC's own document was not read, and no document was found
  that states its pattern for the other packages.
- The outlines of JEDEC (MS-012, MS-013, MO-153, MO-187, TO-236, MO-178,
  TO-261, TO-243, MS-001) were not read; the makers' drawings cite them.
- Texas Instruments, package drawings D0008A (4214825/C), D0014A
  (4220718/A), DW0016A (4220721/A), PW0008A (4221848/A), PW0014A
  (4220202/B), PW0016A (4220204/B), PW0020A (4220206/A), DGK0008A
  (4214862/A), DGS0010A (4221984/A), DBZ0003A (4214838/F), DBV0005A
  (4214839/K), DBV0006A (4214840/G), DCY0004A (4214843/C), the land pattern
  4208221/A of the package PK, P (R-PDIP-T8) 4040082/E, and JG0008A
  (4230036/A). No land pattern of TI's for the narrow package of 16 pins
  was found.
- Microchip, drawings C04-2057 (revision L), C04-2087 (revision E),
  C04-2091 (revision F), and C04-018 (revision E).
- NXP, "Package information" SOT96-1, SOT108-1, SOT109-1, SOT162-1,
  SOT530-1, SOT402-1, SOT403-1, SOT360-1, SOT505-1, SOT552-1, SOT23,
  SOT457, SOT223, SOT89, and SOD323; Philips Semiconductors, "SO & SOJ
  footprint (reflow soldering)" and "SSOP, TSSOP & VSO footprint (reflow
  soldering)", 2001.
- onsemi, case outlines 751-07, 751A-03, 751B, 751G, 948S, 948G, 948F,
  948E, 846A-02, 318, 483, 318G, 318E-04, 425, and 477.
- Diodes Incorporated, "Package information" SOT23, SOT25, SOT26, SOT223,
  SOT89, SOD123, and SOD323.
- Vishay, "Standard Thick Film Chip Resistors", document 20035; Yageo,
  "Chip Resistor Surface Mount: Mounting", 2018, V.10; Murata, "Chip
  Monolithic Ceramic Capacitors", catalogue C02E-15 (an edition of 2009);
  KEMET, C1002_X7R.
- Harwin, drawing M20-999; Samtec, "Recommended PCB Layout" of HTSW
  (revision B) and the catalogue page F-226 of TSW and HTSW.

Read on 2026-11-29 for the packages with pads on four sides, the numbers
of `son`, and the headers of two rows (D175):

- Microchip, drawing C04-074B, "32-Lead Plastic Thin Quad Flatpack (PT) -
  7x7x1.0 mm Body, 2.00 mm [TQFP]", as the data sheet of the ATmega328P
  (DS40002061B, p. 636) prints it: 32 leads at a pitch of 0.80 mm, 9.00 mm
  from end to end (basic), feet of 0.45 to 0.75 mm, leads 0.30 to 0.45 mm
  wide; it names no JEDEC outline. JEDEC's MS-026 was not read; KiCad's
  footprints name its variations.
- IPC-7351's equations at density level B, as they are published: the
  land's outer ends `Z = Lmin + 2 JT + sqrt(CL² + F² + P²)`, its inner ends
  `G = Smax − 2 JH − sqrt(CS² + F² + P²)` with `S` the span between the
  heels and its tolerance by its root mean square, and its width
  `X = Wmin + 2 JS + sqrt(CW² + F² + P²)`, with toe `JT` 0.35, heel `JH`
  0.35, and side `JS` 0.03 for a pitch above 0.625 mm and −0.02 at or below
  it, 0.1 for the board's making `F` and 0.05 for the part's placing `P`,
  each end rounded to 0.05 mm. IPC's own document was not read. From
  C04-074B they give `Z` 9.8, `G` 6.85, and `X` 0.55: pads 1.475 × 0.55
  on rows 8.325 apart.
- KiCad 10.0.7's own footprints, read on the machine and not kept:
  `TQFP-32_7x7mm_P0.8mm`, `TQFP-44_10x10mm_P0.8mm`, `TQFP-48_7x7mm_P0.5mm`,
  `TQFP-64_10x10mm_P0.5mm`, `TQFP-80_12x12mm_P0.5mm`,
  `TQFP-100_14x14mm_P0.5mm`, `TQFP-144_20x20mm_P0.5mm`, and the LQFP of
  32, 44, 48, 64, 80, 100, and 144 pins in `Package_QFP`, each with the
  outline it names; `SON-8-1EP_3x2mm_P0.5mm` in `Package_SON` for the
  numbers of a SON; `PinHeader_2x03_P2.54mm_Vertical` in
  `Connector_PinHeader_2.54mm` for the numbers of a header of two rows.
  The outlines of KiCad's TQFP and of its LQFP of 44, 48, and 144 pins are
  MS-026's, with leads 1 mm beyond the body on each side and the feet of
  C04-074B, and at a pitch of 0.5 mm leads of 0.17 to 0.27 mm, a width
  that was not read here; the equations give each of their pads to the
  thousandth.

#### Leads on a pitch

A part's leads stand at the pitch of its outline, and a footprint whose
pads are another pitch does not take the part: the leads of a TO-220 are
2.54 mm apart, and pads 2.6 apart bend them, or do not take them. So every
family of the library whose pads lie at a pitch was held, at its plain name
and at the counts of the table above, against the outline it is named for:
its JEDEC outline or its maker's drawing, as the author knows them and as
the footprints of an open library of the outlines have them, read on the
machine and not kept (D191). The pitch is the distance between the middles of two
leads that stand next to each other in a row. Changed, in the table above:
`to220`, from 2.6 to 2.54 with holes of 1.1 in place of 1.0, and `ssop` of
14 to 28 pins, from the 1.27 of a SOIC to the 0.65 of MO-150 with the pads
of its pattern. Refused, below: `lcc`, `lga`, and `smdpads` at their plain
sizes. Kept, each the pitch of its outline:

| Family | Pitch | The outline |
| --- | --- | --- |
| `dip` | 2.54, rows 7.62 apart | JEDEC MS-001, the plastic DIP of 0.100 in |
| `pinrow`, `headermodule`, `breakoutheaders`, `smdpinheader`, `stampboard`, `stampreceiver` | 2.54 | headers of 0.100 in |
| `jst`; `_sh`, `_zh`, `_xh` | 2.0; 1.0, 1.5, 2.5 | JST's PH, SH, ZH, and XH series |
| `to220f` | 2.54 | TO-220F, the full pack of the TO-220, standing |
| `to92`, `to92l`; `to92s` | 1.27 between leads next to each other, the middle one 1.27 back; 1.27 in a row | JEDEC TO-92 (TO-226AA, NXP's SOT54), TO-92L, and TO-92S |
| `to252`, `dpak` | 2.29 | JEDEC TO-252, 2.28 (0.090 in); the 0.01 is less than the 0.1 mm of the table's rule |
| `to263`, `d2pak` | 2.54 | JEDEC TO-263 |
| `sot23`, `sot23_5`, `sot25`, `sot6`, `sot23w`, `sot457` | 0.95 | JEDEC TO-236 and MO-178; SC-74 |
| `sot223` | 2.3 | JEDEC TO-261 |
| `sot89` | 1.5 | JEDEC TO-243 |
| `sot143` | 1.9, and 1.7 from the wide pin 1 | NXP SOT143B |
| `sot323`, `sot343`, `sot363` | 0.65; 1.3 between the leads of a side of `sot343` | SC-70, of four leads in SOT-343 |
| `sot563`, `sot886`, `sot963`; `sot723` | 0.5, 0.5, 0.35; 0.8 between the two leads of its side | the makers' drawings that the common footprints of them cite (Toshiba's of the SOT-723) |
| `soic`, `sop8`, `ms012`, `ms013` | 1.27 | JEDEC MS-012 and MS-013 |
| `ssop` of 8 pins | 1.27 | Fujitsu's SSOP of 8 pins, 3.9 by 5.05 mm; its pads were not held |
| `tssop`, `msop8`, `vssop` | 0.65 | JEDEC MO-153 and MO-187; TI's VSSOP (DGK) of 8 pins |
| `msop10`, `son`, `wson`, `qfn`, `quad`, `mlp`, `tqfp`, `lqfp`, `qfp`, `dfn`, `bga`, `fpc` | as their names give it (0.5, 0.8, 1.27) | the table above, and the pitch of each outline the name gives |
| `crystal4` | 2.2 by 1.7 | the crystal of 3.2 by 2.5 mm with four pads |
| `led5050` | 1.7 | the RGB light of 5 by 5 mm with six pads |
| `usba`, `usbmicro`, `usbcmidmount` | 2.5, 2.0, 2.5; 0.65; 0.5 | the USB receptacles of standard A, micro-B, and C |
| `hc49` | 4.88 | HC-49/U, 0.192 in |
| `pushbutton` | 6.5 by 4.5 | the tactile switch of 6 mm, as Omron's B3F |
| `axial` | 2.54, the resistor standing | the resistor of DIN 0207 standing, its body 6.3 by 2.5 mm; a resistor lying flat is `axial_p10.16mm` |
| `radial`, `electrolytic` | 5.0; 7.5 for its can of 10.5 | a can of 10 mm at 7.5; a can's pitch is its maker's, given with `p` and `d` |

Not verified, since their makers' drawings differ: `potentiometer` (10
between the outer pins, the wiper 4 to their side), `rj45` (1.02 in two
rows 1.78 apart, where an Amphenol jack has 1.27 in rows 2.54
apart), `smdpushbutton`, and `smdslideswitch`: such a part is written as its
maker's pads or file.

- **Pads of two pins that meet.** A footprint by name whose pads of two
  different pins overlap or touch is refused as one the library does not
  have, in words that name the two pins and say what to give: "The
  footprint "lcc20" cannot be used: its pads of the pins 1 and 2 meet,
  which joins the two pins in copper that no net can tell apart. Give the
  part's pads from its data sheet as { "pads": [...] }, or sizes that part
  them." The first two pins in the order of the pads are named. The check
  does not hold two pads of one footprint against each other (they are
  where their footprint puts them), so such pads would join two nets with
  no finding. At their plain sizes the
  library's `lcc` lays pads 0.6 mm wide at a pitch of 0.5, where no JEDEC
  chip carrier is (MS-004 is 1.27); its `lga14` lays the corner pads of
  two sides on each other; and `smdpads` lays pads 1 mm wide at a pitch of
  1. A pad is held as the shape the check holds it as
  ([building](#building)).

### Footprints from KiCad files

BaseHalf keeps no library of parts. A part whose footprint is no standard
package, a socket, a switch, a module, has the pads its maker drew, and
makers, library sites, KiCad's own library, and the converters of parts
catalogues publish them as KiCad footprint files. The agent gets the file,
keeps it in the workspace, and the board names it by its path. (Decided
2026-11-29, D166.)

- `"footprint": "parts/usb_c.kicad_mod"` is the path of the file from the
  folder of the board file, with forward slashes; it may begin with `../`.
  A name that ends in `.kicad_mod`, in any capitals, is such a path, and
  every other name is the library's. A name with a `/` that the library
  does not read is told that a footprint file's name ends in `.kicad_mod`.
- The file is read with the board as a file the board shares sizes with
  is ([sizes that files share](worlds.md#sizes-that-files-share)): the
  command and the window read it, once for a build, from the folder of
  the board file, before the board, and give its text to the reader. The
  card, the board view, a run in the view, and a world that names the
  board follow it, and build again when it changes, appears, or goes; a
  kept picture records its version.
- The format is KiCad's footprint file, its S-expressions as KiCad writes
  them from KiCad 5 (`module`) to KiCad 10 (version 20260206, which the
  libraries publish now), and of a later version as far as it holds what
  this reader knows. Tokens are read by name, strings quoted or bare, and
  `(hide yes)`, a bare `hide`, `(width)`, and `(stroke)` alike.
- What is taken: the pads with copper, with their numbers, places, shapes,
  angles, and holes; the holes without copper; which side each pad's
  copper is on; the lines printed on the part's own side; the courtyard as
  the place the part takes; and the name the file gives the footprint,
  which `parts.csv` writes (D171). Nothing else of the file changes the
  board.

What a footprint file is in BaseHalf's terms, where KiCad's own
documentation says nothing (established from KiCad's source and held
against KiCad 10.0.7's own reading of each footprint the tests are written
with, as [a KiCad board](#a-kicad-board) says at its end):

- **Directions.** KiCad's `y` points down and BaseHalf's up: a point
  `(X Y)` of the file is `[X, -Y]`. Angles are degrees counter to the
  clock seen from the top in both: KiCad turns `(1, 0)` by 90° into
  `(0, -1)`, which with `y` down is up.
- **A pad's angle** in KiCad's files is the pad's angle on the board, its
  footprint's own angle included; its place is about the footprint's
  origin before the footprint is turned. The angle BaseHalf keeps for a
  pad is the file's less the footprint's own `(at X Y angle)`, which a
  footprint file leaves out.
- **A footprint on the bottom** (`(layer "B.Cu")`) is held as KiCad turns
  a part over: every point mirrored in `y` about the footprint's origin,
  every pad's angle in the footprint taken negative, and the footprint
  then turned by half a turn more than its angle. Such a file is read
  back to the footprint as it stands on the top, so it is the same part.
- **Shapes.** `rect`, `circle` (the first size is the diameter), `oval`
  (a rounded slot), and `roundrect`, whose corners have the radius
  `roundrect_rratio` times the shorter side, are BaseHalf's rectangle with
  rounded corners. A `trapezoid` is a polygon: with half sizes `w` and
  `h` and half the `rect_delta` `(dx dy)`, its corners in KiCad's
  directions are `(-w-dy, h+dx)`, `(w+dy, h-dx)`, `(w-dy, -h+dx)`, and
  `(-w+dy, -h-dx)`. A `roundrect` with `chamfer` corners and no rounding
  (`roundrect_rratio` 0) is a polygon, each named corner cut by
  `chamfer_ratio` times the shorter side; `top` is KiCad's `-Y`. A
  `custom` pad is its `anchor` (a rectangle or a circle of the pad's
  `size`) joined with its `primitives`; it is taken when that is one
  polygon: the anchor alone, or one `gr_poly` or `gr_rect` that is filled
  and drawn with width 0 and holds the anchor.
- **Holes.** `(drill D)` is a round hole and `(drill oval W H)` a slot,
  turned with its pad. A `thru_hole` pad has copper on both sides, and its
  shape is a rectangle with or without rounded corners, a circle, or an
  oval. `(offset X Y)` moves a pad's copper away from its place, turned
  with the pad: the copper of a pad without a hole is taken where it lies.
  An `np_thru_hole` pad is a hole without copper when it is round and no
  larger than its drill; KiCad puts copper around one that is larger.
- **Numbers.** A pad's number is its pin (`"1"`, `"A1"`, `"EP"`), and
  pads of one number are one pin. A pad with copper and no number (`""`)
  is a copper pad left out of every net: no net can name it, no name of
  `pins` is given to it, it is not in the report's `unconnected`, which
  lists pins, and a finding names it after its part (`J1 (no number)`).
  A number other than letters, digits, `-`, and `_` is an error.
- **Lines and the place.** Lines, rectangles, polygons, circles, arcs, and
  curves on `F.SilkS` are the lines printed beside the part, an arc or a
  curve as short lines that keep within 0.002 mm of it and a filled shape
  as its outline; a line of no width is taken as 0.1 mm wide, and every
  line is printed as [printed lines](#printed-lines) says. The shapes on
  `F.CrtYd` are the place the part takes: one closed outline, also one
  that lines and arcs close, or the box around several. A file without a
  courtyard takes the box around its pads and holes, as a footprint by
  name does. An arc of a file of KiCad 5 is its centre, the point it
  starts at, and an angle that goes with the clock seen from the top.
- **A clearance of its own**, of the footprint or of a pad, is held
  against the board's `clearance`: no larger, the board's holds it; larger,
  it is an error of the file at the part's `footprint`, with both numbers.

What the file has that is not taken, which the
[`footprint` command](#the-command-for-agents) says in `left` so that it is
seen before the part is connected: paste and mask of the file's own (a pad
on the paste or the mask alone, a pad whose layers have no paste or no
mask, margins of the paste or the mask, and `tenting`), which BaseHalf
makes from the pads as for every footprint; lines printed on the other
side; and filled printing, which is printed as its outline. Taken by no
part of BaseHalf and not said: text, which no board of this part prints;
the drawings of `F.Fab`, `B.Fab`, and the user layers; 3D models;
properties, attributes, pin functions, and the properties of pads
(fiducial, test point, castellated); zone connections, thermal relief,
and teardrops, since a board of this part has no copper area.

An error of a footprint file is an error of the board file at the part's
`footprint`, and its words name what it is and the line of the footprint
file: "The footprint file "parts/usb_c.kicad_mod" cannot be used: the pad
"A1" has its hole away from the middle of its copper, on line 41 of the
file." These are errors:

- A file that is not there or cannot be read; one that is not
  S-expressions, or is no `footprint` or `module`; a footprint without a
  pad.
- A pad without a hole whose copper is on the other side of its part, on
  both sides, or on inner layers; a pad with a hole without copper on
  both sides, or with copper on inner layers alone.
- A hole away from the middle of its pad's copper, a hole no smaller than
  its pad, a hole without copper that is a slot, and copper around a hole
  without plating.
- `remove_unused_layers` without `keep_end_layers`, which takes a pad's
  copper off a side where nothing joins it.
- A shape that is none of the above: a `custom` pad of several shapes,
  of a shape drawn with a width or hatched, or whose shape does not hold
  its anchor; a chamfered pad with rounded corners; a pad with a hole of
  another shape; a `padstack`, whose layers differ; a hole drilled again
  or machined (`backdrill`, `tertiary_drill`, a counterbore or a
  countersink).
- Copper that is no pad (a line, a shape, or text on a copper layer), a
  zone of copper, an area that keeps copper out, a shape on `Edge.Cuts`,
  which cuts the board, and a net tie, whose pads join two nets on
  purpose: the router draws copper where the board's rules allow it, and
  the check holds every net apart.
- A token the reader does not know at the top of the footprint or in a
  pad, and a kind of item it does not know: what it would change is not
  known.

## Building

1. The engine reads the file and lays out each part's pads where the part
   stands, and the lines printed beside it as they are printed
   ([printed lines](#printed-lines)).
2. It draws the copper for the nets, on the two sides of the board, with
   vias between them, as [drawing the copper](#drawing-the-copper) says:
   the router is asked to keep the board's own rules, `holeGap` between
   the hole of a via and every other hole among them, each net is drawn at
   the width it asks, and what the router gives is held to the rules before
   it is drawn. A net whose copper breaks them is drawn again, and what
   still breaks them is not drawn: the net is a finding of `routed`, as is
   a net the router finds no path for, and the other nets have their
   copper. The check then holds all that was drawn to the rules, as it
   holds every copper. A net that a pour carries is not routed: before the
   other nets are, each of its pads that is not on the pour's side gets its
   fanout, which the router keeps clear of ([a net carried by its
   pour](#a-net-carried-by-its-pour)).
3. It pours the copper areas the file asks for, from the routed copper
   ([pours](#pours)). A board without pours has none, and nothing of this
   step. Then each pad of a carried net that the pour joins neither by its
   copper nor through its via gets a via in the room the copper leaves, and
   the pours are poured again with it.
4. It checks what it drew, as geometry and apart from how it was drawn:
   - **connected**: the pads of each net are joined by copper into one
     piece, of traces, vias, pads, and the islands of pours; a net that is
     not is named with the pins left apart;
   - **clear**: copper of two nets, and copper and a pad of another net,
     are no closer than `clearance`, and the copper of a pour no closer to
     copper of another net than the pour's own `clearance`;
   - **wide**: no trace is narrower than its width;
   - **inside**: no copper is closer than `edge` to the board's outline or
     to a hole, and none outside, and the copper of a pour no closer to
     them than the larger of `edge` and its own `clearance`; and no two
     drilled holes are closer to each other than `holeGap`, wall to wall;
   - **parts**: no two parts on one side stand in each other's place, and
     none stands outside the board unless its footprint says it hangs over
     the edge.

   A pad of a pour's net that lies in the pour and that its copper does not
   reach is no finding: its net's traces join it, or for a carried net its
   fanout, and **connected** says whether they do. The report says such
   pads of each pour as `unreached` ([pours](#the-report)).

   What the check measures, where the list above leaves it open:
   - Which pads are joined is worked out from the shapes that touch on a
     side, whatever net the copper was drawn for. Copper that touches
     copper or a pad of another net is a finding of **clear**, as copper
     that comes too near is. Two pads are never too near each other: they
     are where their footprints and the file put them.
   - A pad is copper for **inside**, except a pad of a part whose
     footprint says it hangs over the edge. A pad and a hole of one
     footprint are not held against each other.
   - The drilled holes are the hole of each via, the hole of each pad that
     has one, and each hole without copper: the board's, and those of the
     footprints. A round hole is a circle and a slot a rounded slot, turned
     with its pad, and two holes are measured from wall to wall, whatever
     nets and sides they are of. Two holes of one footprint, of its pads or
     without copper, are not held against each other; a via's hole and a
     hole of the board are held against every other. A finding of two
     holes names both, the nets of those that are of a net, and the parts
     of those that are of a part, and the distance; it is on no side, and
     two holes that reach into each other are said to overlap.
   - The place a part takes is the outline its footprint gives, and the box
     around its pads and holes where it gives none. Two parts side by side,
     whose places share a side, are not in each other's place.
   - Two lengths that differ by less than a tenth of a micrometre are the
     same length: a gap of 0.15 that arithmetic gives as 0.1499999 is the
     gap that was asked.
   - The board's outline is checked as a polygon that is nowhere outside
     the outline and nowhere further inside it than 0.002 mm.
   - The copper of a pour is copper as a trace is: it joins what it
     touches, and what of another net it touches or comes too near is a
     finding of **clear**. Each of its islands is held as the area it is,
     its holes with it, so that copper of another net that lies wholly
     within it touches it.
5. The same file gives the same copper, byte for byte, on any machine.
6. Building never changes the file.

The report of a built board has: the count of parts and nets, the count of
the vias the router drew and the length of its traces; the board's box; for
each net whether it is connected; the pins that no net names; the place each
part takes; for a board with pours, each pour with its area and its islands;
for a board with a carried net, how each carried net is joined, with the
vias and the length of its fanout ([a net carried by its
pour](#a-net-carried-by-its-pour)); every finding of the drawing of the
copper, a net that could not be routed ([drawing the
copper](#drawing-the-copper)), and every finding of the check, each with its
kind, the nets or parts it is about, and where on the board it is; the
notes of what is not wrong and will be read wrongly; and whether the board
is `ok`, which it is with every net connected and no finding. What the
report says of the board beyond that does not change `ok`.

```json
{
  "ok": false,
  "parts": 15, "nets": 11, "vias": 13, "copperLength": 246.404,
  "box": [-23, -15, 23, 15],
  "connected": [
    { "net": "GND", "connected": true },
    { "net": "TRAP", "connected": false, "pieces": [["CAGE.X"], ["TP1.1"]] }
  ],
  "unconnected": ["J1.SBU2", "J1.DN2", "U2.RESET"],
  "places": [
    { "part": "U1", "side": "top", "box": [-8.4, -3.6, 0.4, 3.6] },
    { "part": "TP1", "side": "top", "box": [2.5, 8.5, 3.5, 9.5], "placed": false }
  ],
  "findings": [
    { "kind": "routed", "nets": ["TRAP"], "parts": ["CAGE", "TP1"], "at": [3, 9],
      "message": "The net \"TRAP\" could not be routed: the router found no way between CAGE.X and TP1.1 that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again." },
    { "kind": "connected", "nets": ["TRAP"], "parts": ["TP1"], "at": [3, 9],
      "message": "The net \"TRAP\" is in 2 pieces that no copper joins: CAGE.X | TP1.1." }
  ]
}
```

- `kind` is `routed`, `connected`, `clear`, `wide`, `inside`, or `parts`.
  `routed` is the drawing's: a net the router could not draw within the
  rules ([drawing the copper](#drawing-the-copper)); the others are the
  check's. `at` is a place on the board in millimetres; `side` is there for
  what lies on one side. `message` says the same in a sentence, with the
  distance measured and the distance asked.
- `vias` and `copperLength` are the vias the router drew and the length of
  its traces along their middles. The fanout of a carried net is not among
  them: `carried` counts it apart, so that a board whose net a pour carries
  is compared with the same board whose net is routed. A board without a
  carried net has no fanout, and these are all of its vias and traces.
- `pieces` are the pins of a net that is not connected, in the groups that
  copper joins.
- `routing` is there only for a board whose copper was not drawn to the
  end, and says why: the time, or a failure of the router that names no
  net. Such a board is not `ok`. A net without a path is a finding of
  `routed`, and the other nets are drawn (D188), and so is a route the
  router refuses before it routes, which until D191 left the whole board
  without copper and said why in `routing` with the router's own names of
  pads.
- A box is `[x1, y1, x2, y2]`, its least and its greatest `x` and `y`, in
  millimetres to the thousandth. `box` is the box around the board's
  outline.
- `unconnected` are the pins that no net names and `open` does not list,
  each once, written as a finding writes a pin: by the name the file gives
  it, or the number of its pad. It is not a finding: a pin may be left
  without a connection. It is there so that a pin that was forgotten, or
  whose number was mistaken, is seen. A name of a list of pads is one pin
  here too, said once; a pad that no list holds is a pin of its own, so a
  pad left out of a pin's list, as pad 21 of `"GND": [3, 5]`, is in
  `unconnected` by its number while the pin of the list is in its net.
- `places` has an entry for each part, in the order of the file: its name,
  its side, and the box around the place it takes, which is the outline
  the **parts** finding tests. Two parts on one side whose boxes do not
  overlap do not stand in each other's place. `placed` is there, as
  `false`, for a part the file says is not placed.
- `pours` is there only for a board with pours, and [pours](#pours) says
  what it holds; `carried` only for a board with a carried net, after
  `pours`, and [a net carried by its pour](#a-net-carried-by-its-pour) says
  what it holds.
- `notes` is there only for a board that has some, after `findings`: each
  with `part`, the part it is about, and `message`, a sentence that says
  what will be read wrongly and what to change. A note is no finding: the
  board is right, and `ok` is as the check says. The one note of this
  part is of a light whose printed mark is beside its anode
  ([a light's mark](#a-lights-mark)):

  ```json
  "notes": [
    { "part": "D1", "message": "The printed lines of D1 mark its pad 1, and whoever assembles or inspects the board reads that mark as a light's cathode; its cathode, K, is pad 2. Give the cathode the marked pad, \"pins\": { \"K\": 1, \"A\": 2 }, or take a footprint that marks pad 2." }
  ]
  ```

### Drawing the copper

The router draws copper where it finds a way; the engine holds what it
draws to the board's rules before it is drawn, so that the check never
finds a gap or a short in copper the router drew. An agent cannot move a
trace: what it can change is where the parts stand, the board, and a net's
width, and a finding of the router's copper says only that the router
failed. (Decided 2026-11-30, D188.)

- **What the router is asked.** The distances of the board's rules, each
  with 0.01 mm more ([the engine and what ships](#the-engine-and-what-ships)
  says why): `clearance` between copper of two nets and from a pad of
  another net, `edge` from the board's edge and from a hole, and `holeGap`
  between the holes of two vias. Nothing is asked larger than the rules.
  A distance that is larger than the room between the pins of a part is
  one the router cannot keep there, and its own repairs then take every
  trace beside those pins for an error and leave some of them nearer than
  the rules allow (D188).
- **Turns by width.** The router draws every net it is given at the least
  width among them, and widens a net only where it finds the room, down to
  the width of a pad it ends on. So the nets are drawn in turns by the
  widths they ask, the widest first: the nets of one width together, in
  one turn with that width as the least, and with the copper of the turns
  before given to the router as copper of its nets, which it keeps clear
  of as of a pad of another net. A board whose nets all ask one width is
  drawn in one turn.
- **Held to the rules.** The copper of a turn is made as wide as its nets
  ask, a stretch the router drew narrower widened about its middle, and is
  then held to the rules as the check holds copper ([building](#building),
  step 4): each trace and via against every pad of another net and every
  pad that no net names, the copper of the other nets drawn before and in
  the same turn, the fanout of a carried net, the board's edge, and the
  holes without copper; and the hole of each via against every other
  drilled hole. A distance shorter than the rule by more than the check's
  tenth of a micrometre breaks it, as it is a finding of the check.
- **Drawn again.** The nets whose copper breaks a rule are drawn again in
  a turn of their own, with the copper of the other nets kept as it was,
  and with each thing their copper broke a rule at given to the router
  larger by what was missing and 0.01 mm more: the pad, the hole, the via
  or the trace of another net, or the distance from the board's edge. Of
  the nets of one turn whose copper breaks a rule, the one with the most
  broken rules is drawn again first, the later in the file of two with as
  many, until what is left of the turn breaks none; the others keep their
  copper. A net is drawn again three times at most.
- **Not drawn.** Of a net whose copper still breaks a rule after it was
  drawn again three times, each of the router's ways that breaks one is
  not drawn: a way joins two pins of the net, with its traces and vias, and
  the net's other ways stay. A net the router finds no path for has no
  copper, and the other nets of its turn are drawn without it: the router
  says so after it has moved the ways of the other nets to make room, and
  alone, among their copper kept as it is, the net would have less room.
- **A route the router refuses** (D191). The router joins a net by routes,
  each between two of its pads: a net of n pads by n − 1 of them. Before it
  routes, it holds each route to what the copper around its two ends leaves
  it (its own check of what each route can reach, which it calls a
  precheck), and while it routes it may find no way for one; either way it
  stops, draws nothing of any net, and names the routes it refused, each by
  the two pads it was given to join. The engine reads from what it says
  each route and its two pads, and asks again without what it refused, so
  that a refused route refuses that route alone and every other net is
  drawn:
  - A route of a net of two pads is the net: the net is left out of its
    turn, and has no copper.
  - Of a net of more pads the route alone is left out: one of its two pads
    is left out of the net, and the router joins the rest. The pad left out
    is the one the router cannot reach. The engine first leaves out the pad
    with less room around it, the one whose nearest pad of another net or
    of no net is nearer, by the gap between the boxes around the copper of
    the two (the first the router names, of two with as much). Where the
    router then refuses a route of the same net from the other pad of the
    route, that one is the pad it cannot reach: the first comes back into
    the net, and the other is left out. A pad left out stays out for the
    rest of its net's turn, when the net is drawn again too. Where two pads
    of the net are left and the router refuses the route between them, and
    that is not the route from the other pad that brings the first back,
    the rest of the net is left out as a net of two pads is.
  - A drawing whose router refuses a route takes another run of the router,
    within the time routing is given ([limits](#limits)).
  - A net that the router refuses while it is drawn again, for copper that
    broke a rule, is a net without a path as well (the printer's board of
    D191: `E_DIR`, from `PK7` of the ATmega2560's TQFP, between a pin of
    ground and another signal, came nearer the pins beside it than the
    rules allow when it was drawn and when it was drawn again, and the
    router refused it the third time).
- **A finding of `routed`.** Each such net that the check finds not
  connected is a finding of its own, of the kind `routed`, before the
  findings of the check, and the board is not `ok`. It names the net, the
  pins it could not join, and the place where it was stopped, and says what
  would make room:
  - Where its copper broke a rule: "The net "MOSI" could not be routed
    within the rules between U1.PB3 and J12.MOSI: each time the router
    drew it, its copper came nearer than the rules allow, at last 0.098 mm
    from the pad J12.GND on the top, where the least gap is 0.15 mm. It
    needs 0.052 mm more room there: move the parts there apart (J12, U1),
    turn one, or widen the board, and check again." Its `at` is where the
    last break was, on its side. What it came near is named as the check's
    findings name it: a pad, a trace or a via of a net, the board's edge,
    a hole, or the hole of a pad or of a via. The parts there are the part
    of a pad it came near and the parts with a pad within a millimetre of
    the place, in the order of the file, three at most; where no pad is
    that near, the part of the nearest pad.
  - Where the router found no path: "The net "TRAP" could not be routed:
    the router found no way between CAGE.X and TP1.1 that keeps the rules.
    Give it room around these pins: move the parts beside them apart, turn
    one, or widen the board, and check again." Its `at` is the pin that the
    check's finding of `connected` names, and its `parts` the parts of the
    net's pins. For a route the router refused, the pins are the route's
    two, by their parts' names (`U1.PK7` and `UE.DIR`), and for a pad left
    out of a net of more pads its `at` is that pad and its `parts` the
    route's (D191).
  - A net that asks a width of its own, wider than the board's `width`,
    is also told ", or give the net a smaller width than its 0.8 mm" before
    "and check again": a trace of its width may be what does not fit.
  - **A part's own pitch** (D195). Where what the net came near is a pad
    of the same part as one of the net's own pads, beside it, the room is
    the part's own pitch, which no move of a part changes: a trace that
    ends on its pad keeps the least gap from the pad beside only up to a
    width, the pad's own across the line between them and twice what the
    gap between the pads leaves beyond the least gap. Where the net is
    wider, the finding says so: "Its width of 0.6 mm does not reach U1.1
    between the pads of U1, which stand 0.25 mm apart: a trace on its pad
    keeps 0.15 mm from the pad beside only at a width of 0.45 mm or less,
    and no move of a part gives it more room there. Give the net a width of
    0.45 mm or less, and check again." Before D195 it was told to move the
    parts there apart, where the limit was a fine-pitch chip's own pads.
  - **One width a net, and its way round** (D214, said in the skill). The
    router draws a net at one width, so a power net cannot be wide where
    its current runs and narrow where it meets a fine-pitch pin. The way
    round: give the net the width that reaches its finest pin, which the
    finding names, and carry its current in copper poured for it, a pour of
    the net with an `outline` over the way from where the current comes in
    to what draws most, poured before the ground's pour of that side
    ([pours](#pours)); a run holds such a net to its current on the board's
    copper, the pour with it ([running a board](board-running.md)). The
    first benchmark's sorter gave its 5 V net 0.6 mm in place of 0.8 for
    its TQFP and USB-C pads. A net of two widths stays to come.
  The check's own finding of `connected` of the net stays: the check does
  not know why copper is missing, and says which pins are apart. A net
  that is connected all the same, by the copper of a pour, has no finding
  of `routed`.
- **No names of the router's own.** The router names a pad by a name the
  engine gave it, and no message of BaseHalf's has such a name: what is
  said of a refused route names its pins, and a reason in `routing`, of a
  router that gave up for a reason that names no net, has each pad the
  router names written as its pin (D191).
- **Time.** Every turn, and every time a net is drawn again, is within the
  time routing is given ([limits](#limits)). Where it runs out (D195), the
  copper of the turns it finished is kept, and each net it did not draw is
  a finding of `routed` at the first of its pads, with its pins: "The net
  "B" was not routed between R1.1 and R2.2: the time the drawing is given
  ran out before it was drawn. More room around the pins where nets crowd,
  fewer nets of a width of their own, or a check given more time, as
  "time": 120, lets it finish." `routing` says that it was not drawn to
  the end within that time. Before D195 such a board had no copper at all,
  and its report said only "The copper was not drawn within 27 seconds.",
  with every net unconnected and no place.
- **The same copper.** The router keeps what it worked out in a store of
  its own for the process it runs in. The store is emptied before each
  turn, so that a board's copper is what its file gives, whatever was
  routed before it in the same process: the window's worker builds many
  boards, and the command one.

## Pours

A board of a product has copper areas: a ground plane on the bottom, and
ground filled around the signals on the top. They give every part a short
way to ground, shield signals, and carry current. A pour says which net and
which side; the engine fills with that net's copper what the other copper
leaves, keeping its distance, and joins the net's pads to it. (Decided
2026-11-29, D167.) A pour may also carry its net, which is then not routed
at all ([a net carried by its pour](#a-net-carried-by-its-pour), D177).

```json
"pours": [
  { "net": "GND", "side": "both" },
  { "net": "3V3", "side": "top", "outline": { "rect": [12, 8], "center": [14, 4] },
    "clearance": 0.3, "thermal": { "gap": 0.3, "width": 0.3 }, "width": 0.2 }
]
```

### The file

- `net` is the name of a net of the board, and `side` is `top`, `bottom`,
  or `both`. A pour of `both` is the same pour on each side.
- `clearance` is the gap the pour keeps from copper of other nets: pads,
  traces, vias, and the copper of other pours. From the board's edge and
  from a hole it keeps the larger of its `clearance` and the board's `edge`.
  It is 0.5 unless given, as KiCad 10.0.7 gives a new zone, or the board's
  `clearance` where that is larger; a `clearance` less than the board's is
  an error of the file.
- `thermal` says how a pad of the pour's net is joined to it: `{ "gap":
  0.5, "width": 0.5 }`, the gap the pour leaves around the pad and the
  width of the spokes that cross it, or `false` for pads joined solid, the
  copper of the pour running into them. Each of the two is 0.5 unless
  given, as KiCad gives a new zone. The width of the spokes is not less
  than the pour's `width`: such a thermal is an error of the file.
- `width` is the least width of copper the pour leaves: what is thinner is
  taken away. It is 0.25 unless given, as KiCad gives a new zone.
- `carries` is `true` for a pour that carries its net in place of its
  traces ([a net carried by its pour](#a-net-carried-by-its-pour)), and
  `false`, as where it is left out, for one that adds copper to them.
- `outline` is a profile as the board's `outline` is, within which the pour
  is poured: a pour of a part of the board. Without it the pour is poured
  over the whole board, within its edge.
- An outline that lies wholly outside the board is a pour of no copper, an
  error of the file. A pour whose copper is all taken away, by the other
  copper or for being thinner than its `width`, is no error: the report
  says it has no area.
- Several pours on one side are poured in the order of the list: the
  earlier first, and the later fills only what is left. A later pour keeps
  from the copper of an earlier pour of another net the larger of their two
  clearances, and pours nothing within the outline of an earlier pour of its
  own net, which joins the pads there as it says, as a zone of higher
  priority does in KiCad. A ground plane after a smaller pour of another net
  fills around it.
- A board has 16 pours at most ([limits](#limits)).

### How a pour is made

A pour is made after routing, from the routed copper, on each of its sides,
in the order of the list:

1. **The area**: within the pour's `outline` and the board's outline, at its
   distance from the board's edge (the larger of the pour's `clearance` and
   `edge`).
2. **What it keeps clear of**: the copper of every other net on its side
   (pads, traces, and vias, and the copper of earlier pours) and every pad
   that no net names, each grown by the pour's `clearance`, and every hole
   that carries no copper, grown by its distance from a hole. The traces and
   vias of its own net lie in it: the pour runs over them.
3. **Its own pads**: for a thermal, the pour leaves the thermal's `gap`
   around each pad of its net whose copper meets the area, on the pour's
   side (a pad with a hole has copper on both); with `"thermal": false` the
   pour runs into the pad. Such a pad **lies in the pour**, and is one the
   pour joins, when the pour, kept clear of everything of the steps before,
   would reach it with copper of its `width`: a circle of that width fits
   in what it reaches and touches the pad. A pad whose neighbours of other
   nets take all the room around it, as a pin among the fine pins of a
   socket, or one within another net's pour, does not: no pour could join
   it at its clearance.
4. **Thin parts**: what is thinner than the pour's `width` is taken away,
   and sharp corners are rounded with half of it: what is left is where a
   circle of that width fits, to 0.01 mm.
5. **Spokes**: for a thermal, four spokes cross the gap of each pad of its
   net: from the pad's middle along the pad's own sides, and at 45
   degrees to them for a round pad, as KiCad joins a pad. A spoke is as
   wide as the thermal's `width`, or as the pad's shorter side where that is
   less; a pad whose spokes would be narrower than the pour's `width` gets
   none. A spoke reaches past the gap by half the pour's `width`, and is
   made when nothing the pour keeps clear of lies in its way and its end
   lies in the pour's copper, or in a spoke of another pad of the net whose
   end lies in it in turn, as KiCad joins two pads whose gaps meet. A spoke
   is made whole or not at all: one that something of another net would cut
   is not made. It begins 0.01 mm within its pad, so that it joins the pad
   by more than a touch, and is copper of the pour only outside that. The
   pour has a hole where a pad of its net has one.

   A pad is joined by two spokes or more, or by none (D175): where a pad
   would have one spoke, it is not made, and the pad is one the pour does
   not reach, in `unreached`; its traces join it, or for a carried net its
   fanout. KiCad 10.0.7's check asks two spokes of every pad that a zone
   joins by spokes, and counts no pad that has none. A spoke that is made
   for meeting another pad's spoke, and not for ending in the pour, stands
   only while that pad keeps the spoke it meets; the spokes are taken away
   so until no pad has one alone.
6. **Islands**: a piece of the pour that touches no copper of its net on its
   side (a pad, a trace, a via, or an earlier pour of the net) is taken
   away. What is left are its islands.

How the copper is worked out, where the list above leaves it open:

- Every round thing is a polygon that lies outside it and within 0.002 mm of
  it: the copper the pour keeps clear of is grown to such polygons, so that
  the pour is at its distance from the round copper everywhere and no
  nearer.
- A grown polygon is the polygon with a capsule of the distance about each
  of its sides, and a shrunk one the polygon less those capsules. Thin parts
  are taken away by shrinking the pour by half its `width` less 0.004 mm and
  growing what is left by half its `width`, within the pour as it was.
- The unions, differences, and intersections of polygons are worked out by
  the library polygon-clipping behind the engine's one module, with every
  point on a grid of 2^-20 mm, about a nanometre, which keeps it from
  failing where pieces of copper nearly meet ([the engine and what
  ships](#the-engine-and-what-ships)); an operation that fails all the same
  is done again on a grid of 2^-16 mm, and then of 2^-12 mm, and a pour
  that cannot be worked out on any is a failure of the engine: the card
  and the view say so as they say of any, and the command answers `ok`
  false with the reason in `error`. The polygons
  of round things have their corners at the same angles for every circle of
  one radius, so that the arcs of two pieces of copper about one point are
  the same arc.
- The copper of a pour is kept, and written out, to the millionth of a
  millimetre, as every number of a board is.

### The report

The report of a board with pours has `pours`: an entry for each pour of the
file and each of its sides, in the order of the file, the top before the
bottom.

```json
"pours": [
  { "net": "GND", "side": "top", "area": 982.484, "islands": 4, "removed": 1,
    "unreached": ["J1.GND_A", "J1.GND_B"] },
  { "net": "GND", "side": "bottom", "area": 1146.866, "islands": 1, "removed": 0 }
]
```

(The measured board with `"pours": [{ "net": "GND", "side": "both" }]`,
which is `ok`: on the top its traces cut the pour into four islands that
each touch copper of `GND`, and a fifth that touches none is taken away;
the two pins of ground of its socket, among the fine pins, lie in the pour
and are reached by none of its spokes, and their traces join them. Before
D169 it had three islands on the top, of 982.408 mm², and 1151.028 mm² on
the bottom.)

- `area` is the copper of the pour on that side in square millimetres, to
  the thousandth; `islands` the count of its islands that were kept, and
  `removed` the count that touched no copper of its net and were taken
  away. The same file gives the same numbers, to the last digit.
- `unreached` is there for a pour that does not reach every pad of its
  net that lies in it: those pads, each once, written as a finding writes a
  pin, in the order of the layout. Its copper does not touch them: no spoke
  of theirs was made, or only one would have been, which is not made
  (D175), or, for a pour that joins its pads solid, its copper does not
  come to them. It is no finding and does not change `ok`: a net that no
  pour carries is routed as it is without pours, so such a pad is joined to
  its net by its traces, and a pad of a carried net gets its fanout
  ([a net carried by its pour](#a-net-carried-by-its-pour)); `connected`
  says whether it is joined. It says that the plane does not reach the pad.
  A pin among the fine
  pins of a socket is often such a pad, where its gap and that of a pad of
  its net beside it leave no room for a spoke: `"thermal": false`, or a
  smaller `gap`, joins it. Neither the picture nor the view marks it.
- A net that no pour carries is routed as it is without pours: such a pour
  adds copper and replaces no trace.
- A finding of the copper of a pour names it as "the pour of the net
  "GND"", as other findings name a trace.

### A net carried by its pour

On the board of a product, ground is not drawn as traces. One side is a
plane of ground, and each pad of ground on the other side reaches it by a
short trace to a via beside the pad. That leaves most of the room to the
other nets, since ground has the most pads, and gives each part the
shortest way back to ground. A pour may carry its net so. (Decided
2026-11-29, D177.)

```json
"pours": [
  { "net": "GND", "side": "bottom", "carries": true },
  { "net": "GND", "side": "top" }
]
```

(A plane of the bottom that carries `GND`, and ground filled around the
signals of the top, which joins what it touches as every pour does.)

- **What may carry.** A pour that carries its net covers one side of the
  whole board: its `side` is `top` or `bottom`, and it has no `outline`.
  A net is carried by one pour, and a side carries one net. Each of these
  is an error of the file at the pour's `carries`, in words that say what
  to write. A pour of the same net that does not carry it may lie on
  either side, as in the example.
- **Not routed.** The router draws no trace of a carried net. Its pads stay
  copper that the router keeps clear of, as every pad is.
- **How each pad reaches the pour.** A pad of the net that has a hole, or
  that lies on the pour's side, is on the pour's side: the pour joins it as
  it joins every pad of its net, by spokes or solid, where it reaches it. A
  pad without a hole on the other side gets its **fanout**: a via of the
  board's `via` beside it, and a trace of its net's width from the pad's
  middle to the via's middle, on the pad's side. The via goes through the
  board to the pour, which runs over it as over every via of its net.
- **Where a via goes.** Before the other nets are routed, each pad that
  needs a via, in the order of the layout, gets the nearest place of one
  that keeps every rule against what is there before routing: the pads of
  every part, the holes with copper and without, the board's edge, and the
  fanout laid so far. Nearest is by the length of the trace: the via's
  middle is tried at distances from the pad's middle that grow by 0.05 mm,
  and at each distance in the directions along the pad's own sides first,
  then at 45 degrees to them, then at every 5 degrees from its first side,
  counter to the clock. A place keeps the rules when:
  - the via is at least `clearance` from every pad, also those of its own
    net and its own pad, so that no via lies in a pad, and from the vias
    of other pads and the fanout of other nets; its hole is at least
    `holeGap` from every other hole, wall to wall; and its copper is at
    least `edge` from the board's edge and from each hole without copper;
  - the trace is at least `clearance` from every pad of another net and
    from the fanout of other nets, and at least `edge` from the board's
    edge and from each hole without copper; it may cross pads and the
    fanout of its own net;
  - and each of these distances with 0.01 mm more, as the router is asked
    for every distance, so that no reading of a round corner as a polygon
    finds it short.

  The via's copper lies within 3 mm of its pad's copper. A pad that has no
  such place gets no fanout before routing.
- **The router keeps clear of the fanout.** It is given each via, on both
  sides, and each trace, as copper of the carried net, which it keeps the
  distances from that it keeps from a pad.
- **After the pours.** Each pad of the net that the pour joins neither by
  its copper nor through its via gets a via now, in the room the copper
  leaves: a pad on the pour's side that the pour does not reach, as a pin
  among fine pins or one whose spokes the traces of other nets cut; a pad
  that had no place before routing; and a pad whose via the traces of
  other nets on the pour's side cut off from the pour, whose via and trace
  are taken away for the new. A via is cut off where the pour does not
  reach it, and where the island it lies in is apart from the rest of the
  net as the check reads it (`apart`, below), the traces of other nets on
  the pour's side having cut that island off from the plane (D188). The
  search is the same, against all of the copper now: also the traces and
  vias of the other nets, and the copper of their pours at the larger of
  `clearance` and the pour's own. The via's middle lies in an island of the
  pour that is not apart. The trace is on the pad's
  side; a pad with a hole has copper on both, and its trace is on the
  pour's side, or on the other where the pour's side has no place. Where
  the fanout changed, the pours are made again with it, which changes no
  copper of a pour that carries its net, and keeps an island of another
  pour of the net that the fanout touches.
- **Connected.** A carried net is connected when its pads are one piece of
  copper: the pads, the fanout, and the islands of the pour, as any net is
  ([building](#building), step 4). A pad that neither the pour nor a via
  joins to the pour is a piece of its own, the net is not connected, and
  the board is not `ok`: `connected` gives the pad apart in `pieces`, and
  the finding of `connected` names it, as of any pin that no copper joins.
  So does an island of the pour that the traces of other nets cut off from
  the rest of the plane: the pads it joins are a piece apart, and
  `carried` says which island it is.
- A board without a carried net has no fanout, and is built, checked,
  reported, and pictured as before, byte for byte.

The report of a board with a carried net has `carried`, after `pours`: an
entry for each pour that carries its net, in the order of the file.

```json
"carried": [
  { "net": "GND", "side": "bottom", "pads": 23, "byPour": 3, "byVias": 20, "vias": 20, "length": 20.05 }
]
```

(The sensor of D175 with `[{ "net": "GND", "side": "bottom", "carries":
true }, { "net": "GND", "side": "top" }]`, which is `ok`: the plane of the
bottom joins the pads of ground of its three connectors, which have holes,
by spokes, and the vias of the other twenty. The router drew 18 vias and
318.016 mm of traces for its other nets, where it drew 31 vias and
474.723 mm with `GND` routed.)

- `pads` is the count of the net's pads; `byPour` the count of those that
  the pour's copper touches; `byVias` the count of those joined to the pour
  through other copper of their net, their fanout's via. `vias` and
  `length` are the fanout's: the count of its vias and the length of its
  traces along their middles, in millimetres to the thousandth.
- `noRoom` is there for a carried net with pads that needed a via and found
  no place for one, before routing or after the pours: those pads, each
  once, written as a finding writes a pin, in the order of the layout.
  Move the parts beside such a pad apart, or turn the part, and check
  again.
- `alone` is there for a carried net with pads that the pour does not
  join, neither by its copper nor through a via: those pads, so written.
  Each is a piece of its own of the net in `connected`.
- `apart` is there for a carried net with islands of the pour that join
  pads of the net and are not one piece with the rest of it: each with the
  `box` around it, its `area` in square millimetres, and the `pads` its
  piece of the net holds, which no copper joins to the others: traces of
  other nets cut the plane there. The rest of the net is its piece with the
  most pads, the earlier in the layout of two with as many. Its `box` is a
  `region` to picture.
- None of these changes what `ok` says: a carried net that is not one piece
  is a finding of `connected`, as any net is.

## Printed lines

The lines printed beside the parts, a part's outline and its mark of pin 1,
are ink on the solder mask. BaseHalf writes and draws them as a factory
prints them: no thinner than it prints, and nowhere it does not print, so
that the files are what the factory makes. (Decided 2026-11-29, D171.)

- **Width.** A printed line is at least the board's `silkWidth` wide, 0.15
  unless the file gives it: a line that a footprint draws thinner is
  printed `silkWidth` wide about the same middle, and a wider line keeps
  its width. The library draws its lines 0.05 mm wide (`sot23_5`), 0.1, or
  0.12, and the footprint files of the trials 0.12. `silkWidth` 0 prints
  each line at the width its footprint gives it.
- **Where the mask is open.** The mask is open over every pad, on each side
  it has copper, and over every hole without copper, the board's and its
  footprints', on both sides: the factory files and the KiCad board open
  it so. It covers vias, traces, and the copper of pours, and a line over
  them is printed.
- **Where nothing is printed.** A printed line is cut away where it would
  come nearer than 0.1 mm to a pad or a hole where the mask is open on its
  side, or to the board's edge, and where it would lie outside the board.
  The 0.1 mm is room for a mask that a factory opens a little wider than
  the pad and for ink that lands a little off its place: ink on a pad keeps
  solder off it. The edge, where the board is cut, is held to the same
  distance. The pads and holes of every part are held, those of the line's
  own part too.
- **Pieces.** Each straight piece of a line is cut into the pieces that
  remain, which stay lines of the line's width. The middle of a piece that
  remains keeps half its width and 0.1 mm from what it was cut at, so its
  round end keeps the 0.1 mm too. Pieces that are left whole stay joined
  as they were, so a line that nothing cuts is printed as its footprint
  draws it. What a cut leaves of a line that is shorter than the line is
  wide would print as a dot, and is left out: the 0.07 mm that the trial
  board's socket keeps of a line between its end and a pad of the shield
  is not printed.
- **Where it holds.** The factory files (`F_SilkScreen.gbr` and
  `B_SilkScreen.gbr`), the KiCad board (the lines of each footprint, on
  the silk screen of its side), and the picture of a board, which the card
  shows. The picture of a footprint draws its lines cut at its own pads and
  holes and at least 0.15 mm wide, as a board of the default rules prints
  them. The board view draws no printed lines.
- **What does not change.** The place a part takes, the copper, the
  routing, the check, and the report: a printed line is no copper, and the
  check finds nothing of one. A board whose lines are at least `silkWidth`
  wide, and clear of the pads, the holes, and the edge by 0.1 mm, writes
  the same files as before D171, byte for byte.
- The cut is worked out on the board, where every pad stands, as exact
  geometry: a pad is the shape the check holds it as (a rectangle with
  rounded corners, or the polygon of a pad that is no rectangle), a hole a
  circle, and the edge the polygon of the outline. A footprint's line in
  the KiCad board is cut at the same share of the length of each piece as
  on the board, so the two hold the same lines.

### A light's mark

A footprint of a light or a diode marks one of its pads with its printed
lines: an outline that closes on that side, or a bar beside it. Whoever
assembles or inspects a board reads that mark as the cathode: makers mark
the cathode, and KiCad's own lights number the cathode 1 and mark pad 1. So
the examples of this specification and of the skill number a light's
cathode 1, `{ "K": 1, "A": 2 }`, on `0603`, which marks pad 1. (Decided
2026-11-29, D171.)

- **Which pad a footprint marks.** For a part whose model is `led`
  ([running a board](board-running.md#what-a-part-is)), each point of its
  footprint's own printed lines, as the footprint draws them, lies nearer
  to the copper of the pads of `K`, the cathode, or of those of `A`, the
  anode. The lines mark the pin that more of their length lies nearer to,
  by a tenth of a millimetre or more. Lines that lie as much beside both,
  as an outline around both pads does, mark neither, and so does a
  footprint without lines.
- **The note.** A light whose footprint marks its anode's pad gets a note
  in the report's `notes` ([building](#building)): it names the part, the
  pad its lines mark, and its cathode's pad, and says to give the cathode
  the marked pad, with the `pins` that do it where the file names `K` and
  `A` in `pins`, or to take a footprint that marks the cathode's pad. The
  board is not wrong, so this is no finding: the light would be soldered
  the wrong way round by whoever reads the mark. A light whose footprint
  marks its cathode, or neither pad, has no note.
- A board file has no model of a diode, so the note is of lights. A part
  that names pins `K` and `A` and has no model is not held to it: nothing
  says that it is a light.
- Which pad the library's footprints mark is in
  [footprints by name](#footprints-by-name): a light on `led0603`, which
  marks pad 2, has its cathode on pad 2.

## The command for agents

`basehalf --board` takes one JSON object, as `--world` does, and needs no
window. It has these forms: three of a board, two of footprints, which read
no board file, the run of a board ([running a board](board-running.md#the-command-for-agents)),
and `{"schematic": "main.board.json", "out": "main.png"}`, which writes the
board's schematic as a picture, or as SVG for an `out` that ends in `.svg`
([the schematic](schematic.md#the-picture-for-agents), D194).

- `{"check": "main.board.json"}` builds the board and prints the report. It
  exits with 0 when the board is `ok` and with 1 otherwise. `"time": 120`
  gives the drawing of the copper that many seconds, from 1 to 600, in
  place of its 60 (D195): a board whose copper is drawn within the time has
  the same copper whatever time it was given, since the router draws a
  turn the same way however long it may take, so a dense board may be given
  more without a board that is drawn changing. The window gives 60.
- `{"picture": "main.board.json", "out": "main.png"}` writes a picture of
  the board seen from the top, and prints `{ "ok": true, "written":
  "main.png" }`, as the command for worlds does. A board that is not `ok`
  is pictured all the same, and the report is printed with `written`. The
  folder of `out` is made when it is not there, as `export` makes its
  own. A picture that cannot be written all the same is said in `error`,
  with the report, `"written": null`, and `"ok": false`, whatever the board
  is: an answer with an `error` is never `ok` (D175).
  [The picture of a board](#the-picture-of-a-board) says what it shows. Its
  options:
  - `side` is `top` (the default) or `bottom`, the board seen from below,
    turned over as a world is, so that `x` stays to the right.
  - `size` is the width and the height of the picture in points, `[1200,
    900]` unless given, each a whole number from 64 to 4096.
  - `region` is a box of the board, `[x1, y1, x2, y2]` in millimetres, with
    `x2` larger than `x1` and `y2` larger than `y1`: the picture shows that
    part of the board at the full size, so that small pads are seen with
    their pins. The box of a part in the report's `places` is such a box.
  - `"nets": true` writes each net's name once, on its copper. A net whose
    name found no room is said in `unwritten`, a list of nets that is left
    out when every name was written.
- `{"export": "main.board.json", "out": "fab"}` writes into the folder
  `out` what a factory takes, 13 files for a board with holes that carry no
  copper and 12 for one without: the Gerber files of each layer, the drill
  files, the list of parts to buy (`parts.csv`), and where each part is put
  (`positions.csv`). It writes them only for a board that is `ok`, and says
  why not otherwise. The Gerber files are `F_Cu.gbr` and `B_Cu.gbr` (the
  copper), `F_Mask.gbr` and `B_Mask.gbr` (where the solder mask is open),
  `F_Paste.gbr` and `B_Paste.gbr` (paste on every pad without a hole of a
  part that is placed), `F_SilkScreen.gbr` and `B_SilkScreen.gbr` (the
  lines printed beside the parts, as [printed lines](#printed-lines) says;
  the names of the parts are not printed on the board in this part), and
  `Edge_Cuts.gbr` (the outline); the copper of the pours is in the copper
  file of its side, each island a region with its
  holes cut out of it, under the mask; the drill
  files are `drill-L1-L2.drl` (vias and pads with holes) and
  `drill_npth.drl` (holes without copper), which is left out when there is
  none. No file holds the time it was written at, so the same board gives
  the same files. `parts.csv` has `Name`, `Value`, `Footprint`, `Part`, and
  its `Footprint` is the footprint's name, as a factory expects it: the
  name the library reads (`0603`), the name a KiCad footprint file gives
  its footprint and not the path of the file (D171), or `pads in the board
  file`. `positions.csv` has `Name`, `X`, `Y`, `Rotate`, `Side`: the origin
  of the footprint, and the angle of the file from 0 up to 360. Each has a
  line for each part that is placed, in the order of the file. `Rotate` is the
  file's `rotate` for a part of the bottom too: counter to the clock seen
  from the top, of the footprint mirrored from left to right. The report
  says the folder as `written` and the names as `files`.
- `{"export": "main.board.json", "out": "main.kicad_pcb"}`, an `out` whose
  name ends in `.kicad_pcb`, writes [a KiCad board](#a-kicad-board) and
  beside it a KiCad project of the same name, `main.kicad_pro`, which
  holds the board's rules, and for a board whose nets ask widths of their
  own `main.kicad_dru`, KiCad's rules of those widths (D175). It is the
  board for a person, or a
  professional program of boards, to go on with where BaseHalf stops:
  more layers, a hand at the copper. Its pours go with it as KiCad's zones.
  It is written for a
  board that builds, `ok` or not: a net the router found no path for, or
  one that is not connected, goes out with the copper that was drawn, and
  KiCad shows what is left as connections to make. A board file with an
  error writes nothing. It prints `{ "ok": true, "written":
  "main.kicad_pcb", "files": ["main.kicad_pcb", "main.kicad_pro"] }` for
  a board that is right, with `main.kicad_dru` after them where it is
  written, and the report with `written` and `files` for
  one that is not, and exits as `check` does; the folder of `out` is made
  when it is not there. An `out` that ends in `.kicad_pro` is refused in
  words that say the project is written beside the board. Files that
  cannot be written are said as a picture that cannot be, with `"ok":
  false`.
- `{"footprint": "soic8"}` prints what a footprint is, without a board:

  ```json
  {
    "ok": true,
    "footprint": "soic8",
    "read": "soic8_w6.95mm_pl1.55mm_pw0.6mm",
    "standard": "IPC-7351 at density level B, and the makers' drawings that agree with it",
    "sizes": { "num_pins": 8, "w": 6.95, "p": 1.27, "pw": 0.6, "pl": 1.55 },
    "pads": [
      { "pin": "1", "at": [-2.7, 1.905], "size": [1.55, 0.6], "round": 0.075 },
      { "pin": "2", "at": [-2.7, 0.635], "size": [1.55, 0.6], "round": 0.075 }
    ],
    "holes": [],
    "pin1": [-2.7, 1.905],
    "pitch": 1.27,
    "padBox": [-3.475, -2.205, 3.475, 2.205],
    "place": [-3.725, -2.773, 3.725, 2.773],
    "overEdge": false
  }
  ```

  - `pads` are the pads in the order of the footprint, about its origin,
    before a part is turned, mirrored, or moved: the pin, the middle, the
    width along `x` and the height along `y`, and, where the pad has them,
    `round` (the radius of its corners), `drill` (the diameter of its
    hole, or its width and height for a hole that is a slot), `rotate`
    (how far it is turned in the footprint), and `corners` (the corners of
    a pad that is no rectangle, about its middle).
  - `holes` are the holes that carry no copper, each with `at` and
    `diameter`.
  - `pin1` is the middle of the pad of pin 1: the pad numbered `1`, or the
    first pad of a footprint that has none of that number.
  - `pitch` is the least distance between the middles of two pads that lie
    in one row or one column. It is left out for a footprint of fewer than
    three pads and for one whose pads share no row and no column.
  - `padBox` is the box around the pads and the holes, and `place` the box
    around the place the part takes, which is what the report's `places`
    has for a part and what the **parts** finding tests.
  - `read` is the name as the library was given it, and `sizes` the count
    of pins and the sizes a name of the family may change after `_`, each
    with the value this name has; what the library names and no name
    changes is not among them. A size the name gives takes the place of
    the one BaseHalf gives the plain name, so `read` has each size once.
    `standard` is there for a plain name BaseHalf gives sizes of its own,
    as the plain name alone, and says where they are from
    ([the table](#the-plain-names-and-the-standard-parts)). A name that is
    not read whole is answered with its error and exits with 1.
  - `{"footprint": {"pads": [...]}}` says the same of pads written out, as
    a board file writes them, without `read`, `sizes`, and `standard`.
  - `{"footprint": "parts/usb_c.kicad_mod"}` says the same of a
    [KiCad footprint file](#footprints-from-kicad-files), from the folder
    the command runs in, and so does `{"footprint": {"file": ...,
    "overEdge": true}}`. In place of `read`, `sizes`, and `standard` it
    has `name`, the name the file gives the footprint; `clearance`, where
    the file gives a clearance of its own, which a board holds against its
    rules; and, when the file has what is not taken, `left`: a sentence
    for each kind, with the lines of the file ("Paste of the file's own, on
    lines 88 and 96: BaseHalf puts paste on each pad without a hole, as its
    copper is."). A file that cannot be used is answered with its error and
    exits with 1. The agent looks at what it got, and holds it against the
    maker's drawing, before it connects the part.
  - With `"out": "soic8.png"` it also writes
    [a picture of the footprint](#the-picture-of-a-footprint), and says it
    as `written`; `size` is as for a board, and so is the folder of `out`,
    which is made where it is not there. `unwritten` is there for a
    footprint of which some pins found no room in the picture, and lists
    them.
- `{"footprints": true}` lists what the library reads: `chips`, the sizes
  of chips with two pads that are read by their number alone, and
  `families`, each family with `example`, a name of it that the engine
  reads, the count of that example's `pads`, and `pieces`, the sizes a name
  of the family may change after `_`, each with the value the example has.

  ```json
  { "family": "soic", "example": "soic8", "pads": 8,
    "pieces": { "w": 6.95, "p": 1.27, "pw": 0.6, "pl": 1.55, "legsoutside": false, "pillpads": false },
    "standard": true }
  ```

  How each is established, at the moment the command runs and not from a
  list kept here: the families are the names the library gives of itself.
  The example is the family's name alone where the engine reads it, with
  the count of pins the library says it read where the family is counted
  and that name gives the same pads (`soic8` for `soic`), and otherwise the
  family's name with the first of the counts 8, 4, 2, 3, 6, and 16 that the
  engine reads. A family of which none is read has `example` as `null` and
  no `pieces`: at the version taken `m2host`, which cuts the board,
  `mountedpcbmodule`, `pad`, and `vson`, which need more than a count, and
  `cap`, `diode`, `led`, and `res`, which are read with a size of `chips`. The `pieces` are the
  sizes the library says it read from the example, of which those are
  kept that are numbers, lengths, or yes and no, and that change the
  footprint when they are changed: a number and a length are tried one
  half larger and as a count one more, and a yes or no the other way
  round. A piece is written as its name and its value, a length with `mm`
  after it (`_w7mm`), a count bare (`_rows2`), and a yes as the name alone
  (`_pillpads`). A family may read pieces the library does not say of the
  example, which this does not find; a name that uses one is still read
  whole or refused. `standard` is `true` for a family of which BaseHalf
  gives some plain name sizes of its own.

### The picture of a board

The picture is for an agent that cannot see the window: it shows what the
report's numbers are about. It is drawn without a graphics library, so the
command and a window make the same picture anywhere.

- **The frame.** The lowest strip of the picture, a thirtieth of its height
  and never less than 14 points, is kept for the scale. The board with the
  places of its parts is fitted into the rest and fills 0.84 of it, as the
  bodies of a world fill a world's picture. A `region` is fitted into the
  rest and fills it in one direction.
- **The copper.** The board in its colour; the copper of the other side,
  traces and pads, at less than half its strength, so that it is seen to
  lie behind; over it the traces of the side that is looked at in that
  side's colour, and its pads in the colour of pads; the vias; the holes of
  pads and of the board, through which what is behind the board is seen.
  The lines printed beside the parts of the side that is looked at are
  drawn over the copper.
- **The pours.** A pour is drawn under the traces of its side, in its
  side's colour at half its strength, so that a trace over it is seen: the
  pour of the side that is looked at over the board, and that of the other
  side at half the strength of the other side's copper, under that copper.
  The gaps a pour keeps are the board's colour, and its spokes are seen
  where they cross the gap of a pad.
- **The printed lines.** They are drawn as they are printed
  ([printed lines](#printed-lines)): at least `silkWidth` wide, and cut
  where the factory files cut them, so that a line over a pad, a hole, or
  the edge is not drawn there.
- **The places.** The outline of the place each part of the side that is
  looked at takes is drawn as a line one point wide: the outline the
  **parts** finding tests.
- **Pin 1.** The pad of pin 1 of each part with more than one pad has a
  light ring around it, two points wide, on the side that is looked at.
- **The pins.** A pad of the side that is looked at carries its pin, by
  the name the file gives it or the number of its pad, in dark letters on
  the pad itself, when the text fits on the pad with a dot's margin on
  every side at three points a dot, or at two. A pad too small for that
  carries nothing: a text of one point a dot is not read reliably, and a
  text larger than its pad would hide the pad or its neighbour. Such pads
  are looked at with `region`. A pad that is turned by other than a
  quarter turn holds its text within the square that fits in it.
- **The names.** Each part's name is drawn in capitals on a dark plate. It
  stands on the middle of the part where it covers no pad there, and
  otherwise beside the part: above it, below it, to its right, or to its
  left, at the first of these where it covers no pad of the side that is
  looked at and no other name. A dot of a name is 0.085 mm of the board,
  from one point of the picture to four. When no place is free the name is
  tried one point a dot smaller, down to one, and then stands above the
  part. The name of a part of the other side is dimmer. A part of which
  nothing is in the picture has no name there.
- **The nets.** With `nets`, each net that has copper in the picture has
  its name once, in a colour of its own on a dark plate: on the middle of a
  straight piece of its traces on the side that is looked at (of the other
  side for a net with no trace on this one), the longest first, as far as
  the picture shows the piece, at the first where it covers no pad, no name
  of a part, and no other net's name. Where no piece has room, the name
  stands beside the middle of one, above it, below it, to its right, or to
  its left, up to four of its own heights or half widths away. A net for
  which that finds no room either has no name in the picture, and the
  command says so.
- **The scale.** In the strip at the bottom, a bar of a round length (1,
  2, or 5 times a power of ten millimetres), the longest that is not
  longer than a fifth of the picture's width, with the length beside it:
  `10 MM`.
- The colours are the board's own and the same in every theme.

### The picture of a footprint

A footprint alone, as large as the picture holds it, on the colour of a
board: the outline of the place it takes as a thin line, the lines printed
beside it (cut at its own pads and holes and at least 0.15 mm wide, as a
board of the default rules prints them, [printed lines](#printed-lines)),
its pads and holes, the ring of pin 1, the origin as a small cross, and the
scale in its strip. Each pad carries its pin as a pad of a
board does, at up to five points a dot; a pad too small for it has its pin
beside it, on the side away from the footprint's middle, where that covers
no pad and no other pin's text, at three points a dot down to one. A pin
that finds no room there either is not written, and the command lists it;
the printed `pads` say every pin.

### A KiCad board

KiCad's board format is open and documented, and the professional programs
of boards import it. An `export` to a `.kicad_pcb` writes the board as
BaseHalf built and checked it, so that what is made from KiCad's file is
the board the check passed. (Decided 2026-11-29, D166.)

- **The version** is KiCad 8's format, `(version 20240108)`: the oldest
  that KiCad 8, 9, and 10 all open without converting anything that
  matters, and one that importers of KiCad files which stop below KiCad
  10 take. KiCad 8 holds everything such a board has, so no later version
  is needed. The generator is `basehalf`; the file has no
  `generator_version`, so that a later BaseHalf writes the same bytes for
  the same board.
- **Layers.** The two copper layers and the layers a KiCad 8 board has,
  with KiCad 8's numbers: `F.Cu` 0 and `B.Cu` 31, then `B.Adhes` 32 to
  `F.Fab` 49 with their names for people (`F.Silkscreen`). KiCad 8, 9,
  and 10 take the copper layers by their place in the list and the others
  by their names, so the numbers KiCad 9 gave anew do not matter to them.
- **Where everything is.** KiCad's coordinates are BaseHalf's with `y`
  pointing down, moved so that BaseHalf's origin is the middle of the A4
  page, `(148.5, 105)`: a point `[x, y]` is `(x + 148.5, 105 - y)`. That
  point is also the file's origin of drill and place files and its grid
  origin, so that what KiCad writes from that origin is in BaseHalf's
  numbers.
- **The nets** are numbered in the order of the file from 1, with KiCad's
  net 0 of no name; each pad of a net and every piece of copper carries
  its number.
- **A footprint for each part**, in the order of the file: the part's name
  as its reference, its `value`, and its `part` as the property `Part`;
  `F.Cu` or `B.Cu` for its side; its place; its angle, `rotate` for a
  part on the top and `rotate + 180` for one on the bottom, as KiCad turns
  a part over (see [footprints from KiCad files](#footprints-from-kicad-files)),
  from 0 up to 360; its pads with their numbers and nets, each as BaseHalf
  laid it out, a pad that is no rectangle as a `custom` pad of one
  polygon; its printed lines on the silk screen of its side, as they are
  printed ([printed lines](#printed-lines)): at least `silkWidth` wide,
  each piece that remains of a cut a line of its own; and the
  place it takes as its courtyard, a closed line on the courtyard layer
  of its side. Its name is the footprint's: the name the library reads,
  the name of the footprint file without `.kicad_mod`, or `pads in the
  board file`. `smd` or `through_hole` says whether it has a pad with a
  hole.
- **Paste and mask** are as in the factory files: the mask is open on
  every pad, and every pad without a hole of a part that is placed has
  paste. A part with `"place": false` has no paste, and its footprint is
  left out of KiCad's lists of parts and positions
  (`exclude_from_pos_files`, `exclude_from_bom`).
- **The names of the parts are not printed**: the reference stands on the
  fabrication layer of the part's side (`F.Fab`, `B.Fab`), which no
  factory takes, so that KiCad shows it and makes nothing of it; the value
  and the part number are there too, hidden.
- **The board's holes** are footprints of one hole without copper each,
  named by the hole's name, which are in no list of parts
  (`board_only`, `exclude_from_pos_files`, `exclude_from_bom`). The holes
  of a part's footprint are holes without copper in its footprint.
- **The outline** is the polygon the check holds copper against and the
  factory's `Edge_Cuts.gbr` draws, as lines on `Edge.Cuts`: a round corner
  is the same short lines, within 0.002 mm of the arc.
- **The copper**: each trace as segments of its width on its side, and
  each via with its pad and drill through both sides. The fanout of a
  carried net is copper of its net among them, its vias as vias and its
  traces as segments.
- **The pours** are KiCad's zones, one for each pour of the file, after the
  copper: its net, its layer or both copper layers for `both`, its
  `clearance` as the zone's, its thermal as the zone's gap and spoke width
  (`connect_pads yes` for a pour that joins its pads solid), its `width` as
  the zone's least width, islands always taken away (KiCad's default, which
  the file states by leaving it out), and a priority by its place in the
  list, the first the highest. The zone's outline is the pour's `outline`
  as a polygon, or the board's outline. Its filled polygons are BaseHalf's
  copper of the pour, each island one polygon with its holes joined to its
  outline by cuts of no width, as KiCad keeps a fill, so that KiCad shows
  BaseHalf's fill and its check holds it, and makes a fill of its own of the
  same zone when it is asked to fill the zones again. A pad whose spokes
  BaseHalf turns otherwise than KiCad would by default has their angle as
  its `thermal_bridge_angle`. A pad that lies in pours of its net and that
  none of them joins, every pad of the report's `unreached` but one that
  another pour joins on its other side, has `(zone_connect 0)`, no
  connection to the zones, so that KiCad's own fill of the zone leaves it
  as BaseHalf's fill does, and KiCad's check, which asks two spokes of a
  pad that a zone joins, holds it to nothing a zone gives it; its traces
  join it (D175), or for a carried net its fanout. KiCad 10.0.7's own fill
  gave pad 2 of C7 of the trial board one spoke where it had none. So has
  every other pad of a pour's net with copper on the pour's side that lies
  within the zone's outline and that none of the pours of its net touches,
  also one that does not lie in the pour, whose neighbours leave no room
  for it (D177): KiCad's own fill of the sensor of D175 with `GND` carried
  gave pad 21 of its chip one spoke from the copper of the top under the
  chip, which the fanout's vias there keep, where BaseHalf's fill, held to
  the pour's clearance from the pins beside it, gives none. A pad with a
  hole that a pour joins on one side keeps its connection, which is one for
  all of a pad's sides in KiCad, also where a pour of its net on the other
  side leaves it; the rules beside the project then give it no connection
  to the zones of that side's layer alone (below), so that KiCad's own fill
  leaves it there too. A pour that
  carries its net is a zone as any: KiCad joins a via to a zone of its net
  solid, as BaseHalf's fill runs over it, so the fanout's vias are joined
  by BaseHalf's fill and by KiCad's own.
- **The same board gives the same bytes**: no time is written, each
  identifier is made from the name of what it identifies (the part, the
  pad, the piece of copper), every number is given to the millionth of a
  millimetre, and the file is laid out as KiCad lays out its own, a list
  that holds lists on lines of its own, indented by tabs.

The project file, `main.kicad_pro` beside the board, is KiCad 8's too
(project version 1, its net classes version 3, its rules version 2), which
KiCad 9 and 10 take and bring forward themselves. It holds the board's rules
so that KiCad's own check holds the board to them:

- its default net class `Default` with `clearance`, the trace width
  (`width`), and the via's pad and drill (`via`);
- KiCad's design rules: `min_clearance` the board's `clearance`,
  `min_track_width` the least width a net of the board asks,
  `min_via_diameter` and `min_through_hole_diameter` the via's pad and
  drill, `min_via_annular_width` half their difference,
  `min_copper_edge_clearance` and `min_hole_clearance` the board's `edge`,
  and `min_hole_to_hole` the board's `holeGap`, KiCad's own rule for the
  distance between the walls of two holes (D169).
  Every other rule is KiCad's own, so KiCad checks what BaseHalf does not
  (the silk screen, the courtyards), and says so as its own findings. KiCad
  also holds two holes of one footprint against each other, and a
  footprint's pads against its own holes, which BaseHalf does not: what it
  finds of those is of the footprint's file. Its distance of a printed
  line from an open mask and from the edge, `min_silk_clearance`, is
  KiCad's default, 0: KiCad 10.0.7 warns of a line that reaches over a pad
  or the edge, which BaseHalf cuts away, and of none that keeps any
  distance. The project does not say 0.1 mm, BaseHalf's distance, since
  KiCad holds the lines of two parts to each other by the same rule, and
  BaseHalf does not (D171).

A net's own `width` goes with it as a net class and a rule of KiCad's own
(D175), so that KiCad's router draws a new trace of the net so wide and its
check holds the net's traces to it:

- **The classes.** For each width that a net of the file asks other than
  the board's `width`, in the order the nets first ask it, the project has
  a net class named for it, `Width 0.3 mm`, with that trace width and the
  board's `clearance` and via, and the sizes of the rest as `Default`'s.
  Its nets are given to it by `netclass_patterns`, one pattern for each
  net, the net's name, in the order of the file, which KiCad's Board Setup
  shows and changes; KiCad 10.0.7 reads them so. Every other net is in
  `Default`.
- **The rules.** KiCad's check holds a trace to the board's least width and
  not to its class's, so a class alone would draw the widths and hold none.
  Beside the project, `main.kicad_dru`, the file KiCad reads for the rules
  of a project, has for each class a rule of its name whose condition is
  that a trace is of the class, `A.NetClass == 'Width 0.3 mm'`, and whose
  constraint is the least `track_width`, `0.3mm`; it begins with `(version
  1)`.
- **The sides of a pad** (D177). After the rules of the classes, the same
  file has a rule for each pad with a hole that a pour of its net joins on
  one side and that a pour of its net on the other side, whose zone it lies
  in, does not touch: on that side's layer, `(layer "F.Cu")`, the pads of
  its part and number, `A.memberOfFootprint('J1') && A.Pad_Number == '1'`,
  have no connection to the zones, `zone_connection none`. A number that
  several pads of a part share has the rule only where no pad of it is
  joined on that side. KiCad 10.0.7's own fill of the measured board with
  `GND` carried by the bottom and poured on the top gave pad 1 of its
  socket's shield one spoke on the top, which BaseHalf's fill leaves, and
  its check found `starved_thermal`; with the rule, it finds nothing of it.
  The condition is KiCad's own words for a pad of a footprint; the rule
  of `A.Parent.Reference` is not taken by KiCad 10.0.7.
- A board whose nets ask no width of their own and that has no such pad
  writes no class and no rules file: the same two files as before D175,
  byte for byte.

How the format was established, since KiCad's documentation of its formats
is the one of KiCad 6 and 7: from KiCad's source (`pcbnew/pcb_io/kicad_sexpr/`
for the writer and the reader on the branches 8.0, 9.0, and 10.0, and the
history of versions in its `pcb_io_kicad_sexpr.h`; `pcbnew/pad.cpp` and
`pcbnew/footprint.cpp` for angles, offsets, shapes, and turning a part
over; `libs/kimath/src/trigo.cpp` for the sense of angles;
`include/layer_ids.h` of 8.0 for the numbers of layers; and
`common/project/` with `pcbnew/board_design_settings.cpp` for the project
file), read and not copied; and held against KiCad 10.0.7: its `pcbnew`
module of Python, which loads a footprint or a board as KiCad does and
says where each pad is and what copper it has, and `kicad-cli`, whose
`fp export svg` reads a footprint file, `pcb export gerbers` draws a
board, and `pcb drc` checks a board with the rules of the project beside
it. Each footprint written for the tests gave, in KiCad and in BaseHalf's
reader, the same pads: the same box and area of each pad's copper (to
0.006 mm, KiCad drawing round corners as polygons), the same corners of
each polygon, holes, and sides, and the same box of the printed lines
but for a filled shape of no width, which BaseHalf prints as its outline.

## The card

- A board file is a card of the canvas like every item. Its card shows the
  board seen from the top, as the command's picture shows it, on the
  card's own background, at the size of an image card with the proportions
  4:3, which the user does not change.
- The picture is made in the window, in a worker that holds the engine,
  when the card first shows and after the file changes, and kept in the
  application's cache with the version of the file's content and the
  version of the engine, as a world's picture is. A card at rest holds no
  engine. The worker and the engine are loaded when the first board card
  shows, and not before.
- The card follows the files the board shares sizes with
  ([sizes that files share](worlds.md#sizes-that-files-share)) and the
  footprint files its parts name
  ([footprints from KiCad files](#footprints-from-kicad-files)) as the
  card of a world follows the files the world uses: when one of them
  changes, appears, or goes, the picture is made again, and the card shows
  the one it has until then.
- Until its first picture is made, the card shows the grey face of a file
  card with the glyph of a board and the word Board. When the file
  changes, the picture that is there stays until the next is made.
- An error of the file shows the grey face with the first error's words,
  and under them its place and line.
- A board that is not `ok` shows its picture, and a mark at its lower left
  corner whose hover says each count that is not zero, in this order:
  "2 nets are not connected", "3 findings". The counts are kept with the
  picture, so that a card is marked without a build.
- A board that takes longer than a second to draw shows a quiet sign of
  work on its card after that second, over the picture that is there.
- When the engine itself fails, or the file cannot be read, the grey face
  says so in words. That is not kept: the card asks again the next time it
  is drawn.

What the card is, where the list above leaves it open (decided 2026-11-29,
with the card):

- The picture is the engine's own, the one the command writes, at 960 by
  720, drawn without the ground and without the strip of the scale that a
  picture for an agent has: where the board is not, and in the holes that
  go through it, the picture is clear, and a point at a rim has the
  board's colour with the share of the point that the board covers. So
  the card's surface shows around the board and through its holes under
  every theme, and the rim is smooth on a dark card.
- The version of the engine, in the cache, is told from its two files in
  the application: the time each was written and its size. A BaseHalf with
  another engine makes every picture again, and one with the same engine
  makes none.
- The counts of the mark are the nets that are not connected and the
  findings beside those that say a net is not connected or could not be
  routed (`routed`, D188): such a net is counted once. A board that is not
  `ok` with neither is one whose copper was not drawn to the end, and its
  mark says that.
- The sign of work stands at the lower right corner of the card. It shows
  once a card has waited a second for its picture, also while the engine
  is at another board, and it stands still with reduced motion.
- The window builds one board at a time. The worker keeps what it built
  of the six texts it was given last, so the card and the open view of one
  file share one build, and a file written again with what it held costs
  nothing. The worker ends after five minutes without work, and not while
  a board [runs in its view](board-running.md#a-run-in-the-board-view).
- The window reads the files a board shares sizes with before the board,
  each once, from the folder of the file that names them, and gives their
  texts to the worker with the board's. What the worker keeps of a board
  that shares sizes, it keeps for the board's text, its path, and the
  texts of those files: a changed size is drawn again.
- What is kept with a picture records each file the board shares sizes
  with, through however many files, with the version of its content, or
  that it was not there. The kept picture holds only while each still has
  that version, also in the next window; so does the kept error of a
  file, which may be the shared file's.
- *What is the file's, and what is not.* A picture, the counts of its
  mark, and an error of the file hold for every reading of that version
  of the file: they are kept, in the worker, in the window, and in the
  cache. Three answers are not the file's: the engine failed, the file
  could not be read, and the copper was not drawn because the time ran
  out. None of them is kept anywhere. The window shows such an answer on
  the card that asked, and builds again the next time a card of the file
  is drawn, in the same window too. A board whose time ran out shows the
  picture that was drawn, the board and its parts without copper, with
  its mark; the picture's file is written for the card to show, and no
  entry of the cache names it, so no window takes it for the file's
  picture.
- What is kept with a picture also records the width and the height of
  what the picture frames, the board with its parts, by which the board
  view lays the picture where it will draw the board.
- A card that shows a kept picture asks nothing of the engine: the worker
  is started by the first board that has to be built.

## The board view

A board file opens in Card Detail in the board view. Its other projections
are the schematic ([the schematic](schematic.md), D194) and Source, after it
in that order.

- **Opening.** The view opens on the card's picture: the board from the
  top, fitted to the view.
- **Drawing.** The board is drawn flat, from what the engine answered and
  at the pixels of the screen at every zoom: the board in its colour, the
  holes, the pads, the copper of the side that is looked at over the
  copper of the other, each in the colour the picture gives it, the vias,
  the outline of the place each part takes, and its name. The colours are
  the board's own and the same in every theme, as a world's are; what is
  around the board is BaseHalf's and follows light and dark.
- **Looking.** A two-finger scroll moves the board, a pinch zooms it at
  the pointer, and a mouse wheel does what it does on the canvas; a drag
  with the middle or the right button moves it. The keys that zoom the
  canvas zoom the board while it has the keyboard, and the key of Zoom to
  100% fits it. At the bottom left the view has Zoom Out, the zoom, Zoom
  In, and Fit, as the world view has, and beside them Top and Bottom: the
  side that is looked at. The bottom is the board turned over, so that `x`
  stays to the right. A board that can be run has Run after them
  ([a run in the board view](board-running.md#a-run-in-the-board-view)).
- **Pointing.** A click on a part selects it: its outline is drawn
  stronger and its name, its value, and its footprint show at the bottom
  of the view. A click on a pad selects the pin and its net, and a click
  on a trace or a via its net: all the copper and every pad of that net is
  drawn stronger, and the net's name shows, with the pin's for a pad. A
  click on nothing selects the board. Escape clears a selection, and with
  no selection it closes Card Detail. The board view and the schematic show
  one selection: what is selected in one is selected in the other
  ([the schematic](schematic.md#pointing), D194).
- **What agents see.** The selection is recorded for agents
  ([the selection agents can see](selection-for-agents.md)):
  `selected: "board"` with the file's `path`, and, while something is
  selected, `part` (a part's name), or `net` and for a pad `pin`
  (`U1.VIN`), and `point` (where the click hit, in the board's
  millimetres). "This resistor" is that part, and "this trace" that net. A
  selection made in the schematic has `view: "schematic"` and no `point`
  ([the schematic](schematic.md#pointing)).
- **Pours.** The view draws a pour as the picture does, under the traces of
  its side, and a click on a pour selects its net, as a click on a trace
  does; the pour of a selected net is drawn stronger with the rest of its
  copper.
- **What is not right.** Each finding of the check, and each net that is
  not connected, is a line in a strip at the top of the view, in the
  words of the report. A click on a line shows where it is: a ring is
  drawn around the place, on the side it is on, and the view moves there
  only when the place is outside it. While a board is not `ok`, the
  places of all findings carry a small mark in the colour of a warning.
- **Changes of the file.** When the file changes on disk, the view builds
  again and keeps the place, the zoom, and the side. A selected part or
  net stays selected while the board has one of its name. A change of a
  file the board shares sizes with or of a footprint file its parts name,
  and such a file that appears or goes, is followed in the same way, after
  the same short wait, and the view builds only when what it read differs
  from what it shows.
- **While building.** The board of the last build stays in view until the
  next is ready, and after a second of work the view says that it is
  drawing the copper. The first build shows the card's picture until
  then.
- **Errors.** An error of the file takes the place of the view, with its
  place and line; Source is one click away.
- **Running.** A board with a microcontroller and its firmware, with logic
  of its own, or with both runs in the
  view: [a run in the board view](board-running.md#a-run-in-the-board-view)
  says what the view shows of it and what a person does on the board. The
  run is seen in the schematic too, and goes on while Card Detail switches
  between the two ([the schematic](schematic.md#a-run-in-the-schematic)).
- **The keyboard.** As the world view.

What the view is, where the list above leaves it open (decided 2026-11-29,
with the view):

- *What is drawn.* The order is the picture's, and over it the view draws
  the outline of the place each part takes, a line of one pixel in the
  colour of the lines printed beside parts, and the part's name on the
  middle of its place, white on a dark plate, 0.75 mm high and never
  smaller than 9 or larger than 14 pixels. The lines printed beside the
  parts are not drawn: the outline of the place stands for them. A part
  of the other side has a dashed outline and a fainter name. Nothing is
  drawn behind the board, so Card Detail's background shows around it and
  through its holes.
- *Looking.* The zoom reads as a share of the size at which the board
  last fitted the view, from 5% to 20,000%, and a press of Zoom In or
  Zoom Out is a quarter. Top and Bottom turn the board over about the
  line through the middle of the view: the place in the middle and the
  zoom stay. The arrow keys move the board by 40 pixels. A drag with the
  main button moves nothing and selects nothing: it is kept for moving a
  part. The controls stand on a ground of the theme's, since the board
  under them has the same colours under a light theme and a dark one.
- *What a click meets.* First the copper of the side that is looked at,
  with the vias and the pads that go through the board; then the part of
  that side whose place holds the click; then the copper of the other
  side, which shows where nothing of this side lies over it; then the
  part of the other side. Among copper, what lies under the click is met,
  a via before a pad, a pad before a trace, and a trace before a pour, and
  else the nearest piece within three pixels, so that a thin trace can be
  pointed at. A click in a gap of a pour, where no copper is, meets the
  pour only within those three pixels of its edge.
- *A pad that no net names* selects its pin alone: the view says the pin
  and "in no net", and the record has `pin` without `net`.
- *Drawn stronger.* What is selected has a white rim of a pixel and a
  half, the same under every theme, as the tint of a world's selected
  face is. The copper and the pads of a selected net are drawn again over
  all other copper, both sides of it, each piece with the rim; a selected
  part has its outline two pixels wide in that white.
- *The strip.* A net that is not connected is the finding that says so,
  one line; a net that could not be routed has its finding of `routed`
  above it, with the place where it was stopped (D188). When the copper
  was not drawn to the end, the reason is the first line, and has no place
  to show. A click on a line that has a
  place puts the ring there and turns the view to the side the finding is
  on when it shows the other. The ring stays until another line is
  clicked, a click in the board, Escape, or a build in which the finding
  is gone. Escape clears the selection and the ring together. The marks
  of findings, of both sides, and the ring are drawn last. A finding is
  often on the middle of a part, where its name is: a name that a mark
  would lie on stands under the mark, so that both can be read. The strip
  is at the top of the view. After the lines of the check it has those of
  a run, and last the text a running board sends.
- *When the engine fails.* The strip says so in its first line. A board
  that is in view stays in view. When no board is in view, on the first
  build and after an error of the file or a file that could not be read,
  the line stands alone: the errors of the version before are taken away,
  since they are not this version's. The next change of the file is built.
- *While building.* The words "Drawing the copper" stand at the bottom
  right. During the first build the card's picture stands where the board
  will be drawn, at the size at which its board is the size of the fitted
  board, when the window has that picture; Card Detail fades in with the
  board when it is built within half a second, and with that picture
  otherwise.
- *The keys* that zoom are the commands Zoom Board In, Zoom Board Out,
  and Fit Board to View, which act while the view has the keyboard
  ([each part zooms by itself](zoom.md)).
- *The status bar* names what is selected as the view does: the part, the
  net, or the net and the pin of a pad (`GND: U1.GND`); with nothing
  selected, the board's name.

Moving a part by hand comes after this part. A board in a world is on the
world's card and in the world view
([a board in a world](worlds.md#a-board-in-a-world)).

## The schematic

BaseHalf draws a board's schematic from its parts and nets, with nothing in
the file for it: each part as the symbol of what it is, power and ground as
flags, and the connections as wires and labels, laid out in the worker that
builds boards. It is a projection of Card Detail beside the board view,
pointed in with the same selection, seen working while the board runs, and
written as a picture by the command.
[The schematic](schematic.md) is its specification (D194).

## The engine and what ships

- Footprints, the router, and the writer of Gerber files are libraries of
  the tscircuit project (MIT and ISC), each at an exact version, behind one
  module of BaseHalf's that turns a board file into what they take and
  their answer into what BaseHalf keeps. Nothing else of BaseHalf names
  them. The router is used in its form that asks no network. The same
  module holds the microcontroller of a board that is run
  ([running a board](board-running.md)), which is avr8js (MIT), and the
  unions, differences, and intersections of polygons that pours are made
  with, which are polygon-clipping 0.15.7 (MIT, with splaytree and
  robust-predicates), taken at that exact version; the Gerber library had
  taken it into the bundle before, for its own use. The module puts every
  point on the grid of the pours before each operation
  ([pours](#how-a-pour-is-made)).
- The check, the list of parts, the positions, the pictures, and what is
  said of a footprint are BaseHalf's own, and so are the reader of KiCad
  footprint files and the writer of a KiCad board and its project, which
  ask no library and are in `platform/basehalfBoards/common/`: the
  S-expressions in `basehalfBoardSexp.ts`, the footprint file in
  `basehalfBoardKicadFootprint.ts`, and the board and the project in
  `basehalfBoardKicadBoard.ts`. So is how a pour is made, in
  `basehalfBoardPours.ts`, which asks the module only for the operations on
  polygons; the check does not ask it at all. So is the fanout of a carried
  net, where its vias go and what the router is told of them, in
  `basehalfBoardFanout.ts`, which asks no library: the module turns each
  via and trace it is given into what the router keeps clear of. So are
  the turns in which the copper is drawn, the hold of what the router
  gives to the rules, what is drawn again and what is left out, and the
  findings of a net that could not be routed, in
  `basehalfBoardRouting.ts` and `basehalfBoardHold.ts`, which ask the
  module only to route the nets of a turn (D188). So is
  what is printed, the
  width and the cut of the printed lines and the pad a footprint marks, in
  `basehalfBoardPrintedLines.ts`, which the layout asks, so that the module
  writes the lines it is given. The sizes BaseHalf gives a plain
  name, and the two tests of a name that is read whole
  ([footprints by name](#footprints-by-name)), are in the one module that
  names the library, because they are written in the library's grammar.
- What the libraries bring with them is listed with its licences in the
  notices that ship.
- The module is `extensions/basehalf/board-engine-src/`, built into one
  bundle, `extensions/basehalf/board-engine-out/boardEngine.js` (3.2 MiB),
  which runs in Node and in a worker of a window alike and is listed in
  [what the package holds](what-the-package-holds.md). The command loads it
  from the application; the rest of the engine is
  `src/vs/platform/basehalfBoards/`.
- The window's worker that builds boards is a bundle of its own,
  `extensions/basehalf/board-worker-src/`, built into
  `extensions/basehalf/board-worker-out/boardWorker.js` (124 KiB on
  2026-11-29, 137 KiB with the pours, 164 KiB with the currents of a run
  and `holeGap`, 168 KiB with the printed lines, 184 KiB with D173 and
  D175, 193 KiB with D177, 227 KiB with D188, 283 KiB before D191,
  297 KiB with it, 315 KiB before D194, and 362 KiB with the layout of the
  schematic). It holds BaseHalf's own part of the engine, the reader
  with the reader of KiCad footprint files, the layout with the printed
  lines, the turns of the copper and the
  hold of what the router gives (`basehalfBoardRouting.ts` and
  `basehalfBoardHold.ts`), how a pour is made, the fanout of a carried net,
  the check,
  the picture, the layout of the schematic, and the circuit and the runner
  of a board that is run, and loads the bundle of the libraries when the
  window starts it. What it
  does with a build and with a run is in
  `src/vs/workbench/basehalf/boards/common/`, so that it is tested without
  the bundle. The worker of worlds loads the same bundle of libraries for
  the first world that names a board. The window's side is
  `src/vs/workbench/basehalf/boards/`.
- The build of the bundle fails when the bundle holds one of the router's
  two pipelines that ask a server, their hosts, or a call of the network.
- The router's package for debug pictures is left out of the bundle: the
  engine asks for no such picture, and the package comes with a user
  interface.
- The notices are written beside the bundle by its build, from the license
  files of the packages it takes in. The router's own file carries 58 more
  packages without their notices; the notices list each with its license,
  and the build fails when that list is not the one recorded.
- What the engine asks of the router beyond the rules, each because the
  check found the router's copper short of them: each net gives its own
  width (a net that gave none got traces 0.1 mm wide); a hole is given
  larger by what `edge` is more than `clearance` (the router kept the
  distance of a pad from a hole); a pad that no net names is given in a
  net of its own, which no net of a file can be called (the router kept
  its distance only from a pad that is in some net: past a row of unused
  pads it drew a trace 0.018 mm from them where 0.15 was asked, and it
  drew a trace across the unused pad of a part that lay in its way); and
  every distance is asked 0.01 mm larger than the rules say (the router
  works on a grid and rounds: it drew a trace a thousandth of a millimetre
  inside a rule). With this the measured board had the copper it had
  before: 13 vias and 246.422 mm. Since `soic8` has the pads of the
  standard part ([footprints by name](#footprints-by-name)), it had 19
  vias and 258.983 mm, and 256.406 mm with the distances asked 0.01 mm
  larger.
- What the engine no longer asks (D188). From D162 to D188 every distance
  was asked larger by what the widest net is wider than the least width,
  so that a trace the router drew narrower and the engine widened would
  keep its gap: on the conveyor's board of D188, whose motor and supply
  nets ask 0.8 mm, that asked 0.76 mm from every pad where the rules ask
  0.15 or 0.2, between pins 0.25 mm apart. The router could not keep it
  there, and its own repairs, which held every trace beside such pins for
  an error, left copper nearer than the rules' own distances and took
  most of the time of a check. Each net is now drawn at its own width in
  its turn ([drawing the copper](#drawing-the-copper)), the router's least
  width that turn's.
- What the module gives the engine of the router's copper beyond the
  copper (D188): the nets the router found no path for, and the router's
  ways, each with the two pins it joins (the router names the points it
  was given to join) and the traces and vias of the copper it is made of,
  so that a way that breaks a rule can be left out by itself. The router
  draws every net at the least width it is given, and a net that asks for
  more as wide as it asks only where it finds the room, and narrows a
  trace to the width of a narrower pad it ends on; so the least width it
  is given is the width of the turn, which each net of the turn asks. A
  board whose nets all ask one width is drawn in one turn, and the router
  is given that width as before. The module empties the router's store of
  what it worked out before each turn. A pad, a hole, or the board's edge
  that a net broke a rule at is given larger in the next turn of that net
  by the distance the engine says; copper drawn before is given as the
  fanout is, a via as a circle of its pad and a trace as a rectangle with
  its two round ends, grown by what the engine says.
- What the module gives of a route the router refused (D191): each route
  the router names when it stops, by its two pads, and how many more it
  refused and did not name. The router says them in a sentence of its own:
  before it routes, "Static reachability precheck failed: 1 route(s) have
  no legal path under the current reservation and start-region rules
  E_DIR (pad_81->pad_175)", naming five routes at most and how many more,
  and while it routes, "No path for 26 (TRAP) after allowing movable
  routes to be rerouted". A route is named by the name of its connection,
  the net's name or the net's name and `_mst` and a number for a net of
  more pads, and its two pads by the names the module gave them,
  `pad_` and their place in the layout; where the sentence names a
  connection and not its pads, the module takes them from the routes the
  router made of the nets, which it keeps as `srjWithPointPairs`. The
  engine's own code decides what is left out and asks again, so that it is
  tested with a router that a test plays, as the turns are. Until D191 the
  module took a net named in parentheses and left out the whole net, and a
  precheck that named a route of a net in other words, or a net of more
  pads by its route, left the board without copper.
- What the engine asks of the router for `holeGap` (D169). The router has a
  rule of its own for the distance between the holes of two vias, which is
  0.1 mm when it is not given, and is given `holeGap` and 0.01 mm: on the
  measured board it had put two vias of `VBUS` with 0.2 mm between their
  holes, which KiCad's check found; with the rule the board has 20 vias
  and 256.587 mm. The router places vias by that distance also where no
  two come near: on the trial board of D166, whose holes were 0.5 mm apart
  and more, one via of `VBUS` lies 0.175 mm from where it lay, with the
  same count of vias and length; seven other boards of the tests have the
  same copper. A hole without copper is given larger still
  where a via's copper kept `edge` from it and the via's ring, half the
  difference of the via's pad and drill, would leave less than `holeGap`
  between the two holes: by what `holeGap` less the ring is more than
  `clearance`, and a trace then keeps that distance from the hole too.
  With the default rules `edge` and the ring leave 0.45 mm, and a hole is
  given as before. A pad is copper to the router, which is not told of its
  hole: a via of another net keeps `clearance` from the pad's copper,
  which leaves `clearance` and the two rings between the holes, 0.3 mm or
  more with the default rules; a via of the pad's own net may touch the
  pad, which leaves the two rings. Where that is less than `holeGap`, the
  check finds the via.
- What the engine gives the router of a carried net (D177): the nets it
  routes leave the carried net out, and its fanout is given as obstacles of
  the carried net's own, which no connection names: each via a circle of its
  pad on both sides, and each trace a rectangle as long as the trace with
  its two round ends and as wide as it, turned with it. The pads of the
  carried net stay obstacles of its net, as before. The router's distances
  from an obstacle are those it keeps from a pad.
- A board as a solid for a world
  ([a board in a world](worlds.md#a-board-in-a-world)) is made in
  `platform/basehalfBoards/common/basehalfBoardSolid.ts`, as the steps of
  a world file, from the file and its layout alone: no library is asked
  but the one of footprints, and no copper is drawn, pours neither. The
  leads of the parts under the board are steps of it too, from the holes
  of the parts' pads and their `leads` (D176).

## Limits

- Two layers; traces, vias, and pours.
- A board of more than 200 parts, 300 nets, or 16 pours is refused with
  those numbers, until a larger one was measured.
- A pour takes its time after routing, within the build: it is measured in
  [verification](#verification). So does the fanout of a carried net,
  before routing and after the pours, and the pours made again after it;
  the router takes less for a board whose net a pour carries.
- One pour carries a net, and a side carries one net: no plane is joined
  to another by vias of its own, and no net is carried by two sides.
- Routing a board is given 60 seconds, every turn of it and every time a
  net is drawn again ([drawing the copper](#drawing-the-copper)), or what a
  check's `time` gives, up to 600 (D195); a board that takes longer keeps
  the copper of its finished turns, and each net it did not draw is a
  finding of `routed` with its pins. A net is drawn again three times at
  most.
- One window builds one board at a time, in a worker, and the newest change
  of a file replaces a build that has not begun. A board that the router
  works long at holds up the cards behind it, which show their sign of
  work.
- A footprint file is read up to 16 MiB in the window, as a world file is.

## Acceptance criteria

1. The measured board, written as a board file, builds: 10 of 10 nets
   connected, no finding, `ok`.
2. The same file builds to the same copper twice, byte for byte.
3. Two parts moved onto each other, a net whose pins cannot be joined, and
   copper asked through a hole each give their finding with its place, and
   the board is not `ok`.
4. Every error of the file named above gives its place and line, and
   nothing is built.
5. `check` exits with 0 for criterion 1 and with 1 for criterion 3;
   `picture` writes a PNG in which copper of both sides and every part's
   name are drawn; `export` writes Gerber files that are well-formed and
   whose copper lies where the check saw it, a drill file with every via
   and hole, and the two lists with a line for each part that is placed.
6. The command works with the network off.
7. The card of the measured board shows its picture, and shows the changed
   picture within three seconds after an agent moves a part in the file.
   A board with a net that cannot be joined has the mark, and its hover
   says "1 net is not connected".
8. In the board view, a click on the regulator records `part: "U1"` for
   agents; a click on a trace of the net `GND` records `net: "GND"` and
   draws every pad of that net stronger; Bottom shows the other side with
   `x` to the right.
9. With the board view open, a board that is made not `ok` in its file
   lists the finding in the strip, and a click on the line rings its
   place.
10. A window that shows no board card loads neither the worker nor the
    engine.
11. Every name of [the table](#the-plain-names-and-the-standard-parts)
    gives the pads the table says, to the thousandth of a millimetre, with
    pin 1 the upper pad of the left row and the numbers counter to the
    clock.
12. `soic8_bogus3`, `soic8_padlength2mm`, `pinrow2x3`, and `pinrow4_p2.54mm`
    are each an error of the file at the part's `footprint`, with the piece
    in its words; `soic8_pw0.5mm` and `pinrow6_rows2` are read.
13. `footprint` prints the pads of `soic8` with their pins, places, and
    sizes, the pitch 1.27, the two boxes, and the name the library was
    given; with `out` it writes a picture in which each pad carries its
    pin. `footprints` lists the 106 families, each with an example the
    engine reads or with none, and no example is read with a piece after
    it that the library does not know.
14. The report of the measured board has its box, the pins no net names,
    and the place of each of its 13 parts. A pin in `open` is not in
    `unconnected`; a pin in `open` and in a net is an error of the file. A
    part with `"place": false` has copper and no paste, and no line in
    either list.
15. In the picture of a board, a pad that holds its pin's text at two
    points a dot carries it and no other pad does, no name of a part lies
    over a pad of the side that is looked at, the outline of each part's
    place and a scale bar are drawn, the pad of pin 1 has its ring, and
    the copper of the other side is dimmer. `region` pictures a part of
    the board at the full size, and `nets` writes each net's name once.
16. A board whose parts name KiCad footprint files, with rounded and oval
    pads, a through-hole part with a slot, a pad that is a polygon, a part
    turned by any angle, and a part on the bottom, builds, is checked, and
    is pictured with those pads; `footprint` of each file prints its pads,
    pin 1, and the two boxes, and says in `left` what is not taken. A file
    of KiCad 8, of 9, and of 10 is read alike.
17. Each kind of error of a footprint file is an error of the board file at
    the part's `footprint`, with the line of the footprint file in its
    words, and nothing is built.
18. `export` to a `.kicad_pcb` writes the board and the project. Read back,
    the board has every pad where the layout has it, with its size, its
    angle, and its net, every segment and via of the copper, and the
    outline; the project has the board's rules. The same board writes the
    same bytes twice. A board that is not `ok` is written with the copper
    that was drawn; a board file with an error writes nothing.
19. KiCad 10 opens the written board without an error and puts each pad
    where BaseHalf's layout has it, and its own check, with the project's
    rules, finds no copper nearer than the board's rules allow on a board
    that is `ok`.
20. The card of a board that names a footprint file shows the changed
    picture after the footprint file changes, and the view builds again.
21. A pour of a board with known copper has its area to a known value, a gap
    of its `clearance` at every pad, trace, and via of another net, four
    spokes at each pad of its net that has room for them, an island that
    touches no copper of its net taken away, a neck thinner than its
    `width` taken away, and copper only within its own `outline` where it
    has one; of two pours on one side the later fills only what the earlier
    left; a pour of `both` has copper on both sides; and the report says
    each pour's area and islands.
22. The check finds copper of a pour that comes nearer to copper of another
    net than the pour's `clearance`, or nearer to the edge or to a hole than
    the pour's distance from them. The report names in `unreached` the pads
    of a pour's net that lie in the pour and that no spoke reaches, and they
    are no finding: the trial board of D166 and the measured board, each
    with `GND` poured on both sides with the defaults, are `ok`. A board
    without pours is reported as it was before pours.
23. `export` writes each pour into the copper file of its side with its holes
    cut out, as a Gerber file read back shows, and as a KiCad zone with its
    settings and BaseHalf's fill; KiCad 10's check finds no copper of the
    fill nearer than the rules allow, and KiCad fills the zone again with
    its own fill.
24. The picture, the card, and the view draw pours under the traces of their
    side, and a click on a pour in the view selects its net.
25. Two vias, a via and the hole of a pad, a via and a hole without copper,
    a pad's slot and a hole of another part, and two holes of the board,
    each nearer than `holeGap`, give each a finding of `inside` that names
    both holes and the distance, and the board is not `ok`; two holes of
    one footprint give none, and a board whose holes keep the distance has
    the findings it had before. `rules` without `holeGap` has 0.25; a
    `holeGap` less than 0, and `holes` in `rules`, are errors of the file.
    The measured board builds `ok`, its router keeping the holes of its
    vias 0.25 mm from every other hole. The KiCad project has `holeGap` as
    `min_hole_to_hole`, and KiCad 10's check of the measured board and of
    the trial board of D166 finds no `hole_to_hole`.
26. Every line of `F_SilkScreen.gbr` and `B_SilkScreen.gbr`, and every
    printed line of the KiCad board, is at least `silkWidth` wide (0.15
    where `rules` does not give it); none comes nearer than 0.1 mm to a
    pad or a hole without copper of its side, or to the board's edge, and
    none lies outside the board. A line that crosses a pad is printed as
    the pieces on either side of it, each a line. A board whose lines are
    wide enough and clear writes the same files, and its KiCad board the
    same lines, as before. `silkWidth` less than 0 is an error of the file.
    KiCad 10's check of the measured board, of the trial board of D166,
    and of the night light of a later trial finds no `silk_over_copper` and
    no `silk_edge_clearance`, and nothing it did not find before.
27. `parts.csv` names a part whose footprint is a KiCad footprint file by
    the name the file gives its footprint.
28. A light (`"model": "led"`) on `0603` whose cathode is pad 2 has a note
    in the report's `notes` that names it and says to give the cathode pad
    1; with its cathode on pad 1 it has none, and on `led0603`, which marks
    pad 2, it has one with its cathode on pad 1. A note changes neither
    `ok` nor the findings.
29. Every TQFP and LQFP of the table gives the pads the table says, to the
    thousandth, pin 1 the upper pad of the left side and the numbers counter
    to the clock; `tqfp32` has its pads 4.1625 mm from its middle, where
    the library had 5.4375; `tqfp` alone has the pads of `tqfp64`;
    `tqfp32_w7mm`, `tqfp32_h7mm`, and `tqfp32_w7mm_h8mm` are read, the first
    two 7 by 7 mm.
30. `tqfp32_w7mm_h7mm` is an error that names the other piece and says that
    alone the piece changes the footprint; `soic8_pw0.5mm_bogus3` an error
    that says the piece changes nothing beside the others or alone; a name
    with one piece after the first keeps the words of criterion 12.
31. `pinrow6_rows2` has pin 1 at the left of the lower row, pin 2 above it,
    pin 3 to the right of pin 1, and its square pad on pin 1; turned by
    -90 degrees its pads are where KiCad's `PinHeader_2x03_P2.54mm_Vertical`
    has them, about their middle; `pinrow6_rows3` is numbered as KiCad's
    upright; a name with `pinnumbering` keeps the library's numbers; `son8`
    has pin 5 at the lower right and pin 8 beside pin 1.
32. `"pins": { "GND": [3, 5, 21] }` is read; a net that names `U1.GND`
    joins the three pads, which the layout puts in that net and the check
    holds as one net; `U1.21` names the same pin, so a second net that names
    it is an error; a pad of the footprint that no list holds and no net
    names is in `unconnected` by its number, and the pin of the list once by
    its name where no net names it. A list that is empty, a pad twice, a pad
    the footprint has not, a pin given twice, and two names that share part
    of their pads are errors of the file whose words say what to write.
33. A picture into a folder that is not there writes the picture and makes
    the folder; a picture or a footprint's picture that cannot be written
    answers `"ok": false` with its `error`, and so does an export.
34. No pad of a pour has exactly one spoke: a pad that would is in
    `unreached`, and has `(zone_connect 0)` in the KiCad board. KiCad 10's
    check of the trial board of D175, exported with its pours, finds no
    `starved_thermal`, with BaseHalf's fill and with KiCad's own.
35. The KiCad project of a board whose nets ask a width of 0.3 mm has the
    class `Width 0.3 mm` with those nets, and `main.kicad_dru` its rule;
    KiCad 10's check finds a trace of such a net that is made narrower, and
    reads each net's class as the project gives it. A board whose nets ask
    no width writes the same files as before.
36. On a board written by hand whose `GND` a pour of the bottom carries, no
    trace of `GND` is routed; each pad of `GND` without a hole on the top
    has a via beside it, at least `clearance` and 0.01 mm from every pad and
    `holeGap` from every hole, joined to it by a trace of the net's width
    from its middle; a pad with a hole and a pad of the bottom have none;
    the net is connected through the pour, the board is `ok`, and `carried`
    counts its pads, those the pour joins, those its vias join, the vias,
    and the length of their traces. The router is given each via and trace,
    and keeps clear of them.
37. A pad of a carried net whose neighbours leave no place for a via is in
    `noRoom` and `alone`, is a piece of its own of the net, and the board is
    not `ok`. A pad on the pour's side that the pour does not reach gets its
    via after the pours, in an island of the pour, and is joined.
38. A plane cut by a slot of traces of other nets into two islands that
    each join pads of the carried net: the net is not connected, and
    `apart` gives the island cut off with its box, its area, and its pads.
39. A pour that carries its net on both sides or within an outline, a net
    carried by two pours, a side that carries two nets, and a `carries` that
    is not true or false are errors of the file at the pour's `carries`.
40. Through the command, the trial board of D166 and the sensor of D175
    with `GND` carried by a pour of the bottom are `ok`, are pictured, and
    go out to a factory and to KiCad; KiCad 10's check of their KiCad
    boards, with BaseHalf's fill and with KiCad's own, finds nothing
    unconnected and no violation that it does not find of the same boards
    with `GND` routed. The router draws fewer vias and less copper for each
    than with `GND` routed.
41. A board without a carried net reports, pictures, and writes its factory
    files as it did before D177, byte for byte; the tests of pours and of
    the engine hold the copper they held.
42. In the KiCad board, a pad of a pour's net on the pour's side within its
    zone that no pour of its net touches has `(zone_connect 0)`, also one
    that does not lie in the pour, and no pad that a pour touches has it; a
    pad with a hole that the pour of one side joins and that of the other
    leaves has a rule of KiCad's in `main.kicad_dru` that gives it no
    connection to the zones of the other side's layer. KiCad 10's check of
    the measured board and of the sensor of D175, each with `GND` carried
    and poured on the top, finds no `starved_thermal` with KiCad's own fill.
43. The conveyor's board of D188, as its agent left it and as it had it
    before, with its four-pad crystal of 3225 and its 2×3 header at 2.54 mm,
    and the boards of the log of its checks that the check refused for
    copper the router drew, each build with no finding of `clear`, `wide`,
    or `inside` in the router's copper: each is `ok`, or says in a finding
    of `routed` which net could not be routed, between which pins, where,
    and what would make room. KiCad 10's check of their KiCad boards finds
    no clearance and no short of the copper.
44. A net routed past a footprint of each kind, two rows of rectangular
    pads, round pads with holes, a part turned by an angle that is no
    quarter turn, pads that are polygons, and pads with rounded corners on
    the bottom, comes no nearer to their pads than `clearance`, and as near
    as the room asks: within a tenth of a millimetre of `clearance` where it
    passes between two of them.
45. A crystal of four pads (`crystal4`, 3225) and a 2×3 header at 2.54 mm
    (`pinrow6_rows2`), with nets that pass between their pads where the
    gaps allow and nets that end on them, build `ok`.
46. Copper of the router that breaks a rule is drawn again, with what it
    broke given larger; a net whose copper still breaks it is not drawn
    there and is a finding of `routed` that names the net, its pins, the
    place, and the room it needs; a net the router finds no path for is a
    finding of `routed` and the other nets are drawn; and a board with
    either is not `ok`. Each net of a board whose nets ask several widths
    is drawn at least as wide as it asks, with no finding.
47. A board's copper is the same, byte for byte, when other boards were
    routed before it in the same process.
48. A check of the conveyor's board with its crystal and its header put
    back, which took 35.5 s, takes a quarter of that or less, and its
    routing, which took 33.6 s, less than 15 s on a machine that other work
    keeps busy.
49. The printer's board of D191 with its net `E_DIR` put back on `U1.PK7`
    builds with copper: `E_DIR` is a finding of `routed` that names
    `U1.PK7` and `UE.DIR`, every other net is drawn, the report has no
    `routing`, and no message of it holds a name of the router's own
    (`pad_`). The copper drawn leaves pad 81 of `U1.GND` in an island of
    the bottom's pour that its traces cut off, which the check finds as
    `connected`, as it finds any island; the board as its agent left it,
    with `E_DIR` on `U1.PA1`, is ok.
50. A route the router refuses, before it routes or while it routes: of a
    net of two pads, the net is left out and the other nets of the turn are
    drawn; of a net of more pads, its pad with less room is left out and the
    rest of the net is drawn, and where the router then refuses a route from
    the route's other pad, the first pad is back in the net and the other
    is out, and where it refuses the route between the two pads left, the
    rest of the net is left out; each is a finding of `routed` in D188's
    words with the route's two pins, at the pad left out. A reason that
    names no net names its pads as pins.
51. `to220` has its three pads 2.54 mm apart, with holes of 1.1 mm, where
    the library had 2.6 and 1.0, and `to220_p2.54mm` is a piece that changes
    nothing; `ssop14`, `ssop16`, `ssop20`, `ssop24`, and `ssop28` have the
    pads of the table, 0.65 mm apart; `ssop8` keeps the library's pads.
52. `lcc20`, `lga14`, and `smdpads3` are refused, each in words that name
    the two pins whose pads meet; the example of every other family that
    `footprints` lists has no two pads of two pins that meet.
53. `rules` without `copper` and `rise` have 0.035 and 10; either 0 or less
    is an error of the file at its place.

## Verification

- Unit tests of the format and of the check on copper written by hand, of
  the two lists, of the report, of what is said of a footprint, and of the
  pictures of a known board and a known footprint: criteria 4, 14, and 15.
- A test of every name of the table with the bundle loaded, and of the
  names that are not read whole: criteria 11 and 12.
- Tests of the engine with the bundle loaded, on the measured board and on
  each failing board, on a board of parts turned by any angle on both
  sides, on a board whose nets pass rows of pads that no net names and a
  hole, and with the network's functions replaced by ones that fail, in
  Node and in what a worker of a window has: criteria 1, 2, 3, and 6.
- Unit tests of the steps that make a board's solid, with footprints
  written by hand, the leads of a part on either side among them, and of
  the errors of `leads`; the solid itself is tested with the world engine
  ([worlds](worlds.md#verification), criterion 42 there).
- A test of the command in a folder of its own, which reads the Gerber and
  drill files back with a reader of its own: criteria 5 and 13.
- Unit tests of the window's side without the engine's libraries, on a
  board whose copper is written by hand: the look (fitting gives the
  picture's framing, the bottom keeps `x` to the right, a zoom keeps the
  place under the pointer), what a click meets on both sides, what is
  drawn and in which order, what the view records for agents and keeps
  through a build, the lines of the strip, the words of the card, what is
  kept of a picture, and
  the service that starts the worker with the first build and builds one
  board at a time (criterion 10); the picture service with the engine
  replaced; the card's face; and the view with what draws it replaced:
  opening, a click on a part, a pad, a trace, and nothing, Escape, Top and
  Bottom, the controls and the keys, a change of the file, the strip and
  the ring, an error of the file, a failure of the engine with a board in
  view and with none, and the first build. The picture service with an
  engine that fails, a file that cannot be read, and a board whose time
  ran out: none is kept, and each is asked again. The worker with the
  engine's libraries replaced: it keeps what it built of a text, and not a
  board whose time ran out.
- Unit tests of a board that shares sizes in the window: what is kept of
  its picture and for how long, the picture service that follows the
  shared files and builds with their texts, the card that keeps its
  picture until the new one is made, and the view that builds again
  when a shared file changes, goes, or appears
  ([worlds](worlds.md#verification)); the smoke suite `boards` changes a
  size that a board and a world share and reads both cards.
- The smoke suite `boards` in a fixture workspace, with the engine's
  libraries: criterion 10, by the marks the window sets when the worker
  starts and when the libraries are loaded, and by the count of the
  window's workers; criterion 7, with the picture read back from the card;
  criterion 8, with the record read from the workspace, the trace of GND
  found by clicking the traces of the top where the view says they lie
  (the middles of their pieces, in millimetres of the board, which the
  window reaches through the look the view says it has), so that it does
  not depend on how many of the screen's pixels make one of the view, the
  rim of the selected net counted in pixels of the view, and the pad
  J2.GND met from both sides; criterion 9; a world that names a board, on
  its card; and criterion 20, a card that shows the changed picture after
  its footprint file changes (263 ms on 2026-11-29), says when the file
  is gone, and shows the board again when it is back.
- Run on 2026-11-29 with the window at 1 and at 2 of the screen's pixels
  to one of the view, and as it opens of itself: the click met GND at the
  third of the 107 places of the top's traces each time, and the rim of
  GND was 2,285 white points of the view more at 1 and 3,874 at 2, where
  the step asks more than 500. Before, the step found the traces by their
  colour in the screen's pixels, and found none on a screen of 1, where a
  trace of 0.2 mm is 3.5 of them wide.
- Measured on 2026-11-29 on one machine, in the window: the card of the
  measured board showed its changed picture 666 and 679 ms after the file
  was rewritten; the first card of a window showed its picture 0.9 to 3 s
  after its folder was opened, with the worker and the libraries started
  for it; a kept picture showed without a worker after 89 ms; the board
  view was open and built after 52 to 90 ms with the board in the
  worker's keeping, and after 1.3 s in a window whose worker had not
  started.
- Unit tests of the S-expressions, of the reader of footprint files on
  footprints written by hand in KiCad's format as KiCad 5, 8, 9, and 10
  write it (none is taken from KiCad's library, whose licence is not
  BaseHalf's), of every error with its line, and of a board that names
  footprint files through its shared texts: criteria 16 and 17.
- A test of the command in a folder of its own: a board with footprint
  files builds, is checked, and exports to factory files and to KiCad; the
  KiCad board is read back with the same reader of S-expressions, each of
  its footprints with the reader of footprint files, and held against the
  layout and the copper; the project is read as JSON: criterion 18.
- Unit tests of the window: the footprint files of a board are read with
  its text, the picture service follows them and makes the picture again
  when one changes, and the board view builds again: criterion 20.
- By hand, with KiCad 10.0.7 on 2026-11-29 (KiCad is not needed by any
  test): `kicad-cli fp export svg` reads each footprint written for the
  tests; KiCad's `pcbnew` module loads each, and the pads it gives are
  those the reader gives; it loads the KiCad board of the hand trial with
  each pad where the layout has it; and `kicad-cli pcb drc` checks it with
  the project's rules: criterion 19. On the board of the hand trial, a
  USB-C socket from a footprint file, a regulator, a chip, and two lights,
  one on the bottom: KiCad put each of its 46 pads with copper where the
  layout has it, with its size, angle, and net (the largest difference of
  a pad's copper 0.004 mm, KiCad's polygon of a round corner), and every
  segment, via, and line of the edge; its own Gerber files, from the
  drill and place origin, flashed every pad at the layout's place; it
  opened the file and saved it as KiCad 10's own (`kicad-cli pcb
  upgrade`); and its check found no error and five warnings of the silk
  screen of the socket's file, over a pad and at the board's edge, which
  BaseHalf does not check. On the board of the files of the tests it also
  found a pad of the socket 0.29 mm from the socket's own hole where
  `min_hole_clearance` is 0.3: KiCad holds a footprint's pads against its
  own holes, and BaseHalf does not.
- Tests of pours with the engine's operations on polygons (the bundle
  loaded), on a board written by hand whose copper is written by hand: the
  area of a pour against its value worked out by hand, the gap at every pad
  of another net, the spokes, an island taken away, a thin neck taken away,
  a pour within its own outline, two pours on one side, and a board with a
  pour on both sides; the check's findings on copper of a pour written by
  hand; the Gerber files read back with a reader of the tests, which draws
  regions and their holes; and the KiCad board read back with the reader of
  S-expressions. Through the command, on the trial board of D166 and on the
  measured board, each with `GND` poured on both sides with the defaults:
  they are `ok`, with the pins of ground of their sockets in `unreached`,
  and are pictured from both sides and exported to factory files and to
  KiCad: criteria 21 to 24.
- Unit tests of the window without the engine's libraries: the drawing of a
  pour and a click on it; and in the smoke suite `boards`, the measured
  board with `GND` poured on both sides with the defaults: it is right, its
  card shows the pours without a mark (1.35 s after the file was written,
  on 2026-11-29, where the same card showed a moved part after 0.67 s), and
  in its view a click on the pour records `net: "GND"` and draws the
  sixteen pads of `GND` stronger: criteria 22 and 24.
- How robust the operations on polygons are was measured on 2026-11-29 on
  the trial board of D166 and the measured board with `GND` poured on both
  sides, turned by an angle and moved by an amount at random, with a
  `clearance`, a `width`, and a thermal or none at random. Of the first
  steps of a pour (its area, what it keeps clear of, and its thin parts),
  with every point on the grid of 2^-20 mm none of 1,200 pours failed; on
  coarser grids more did, 2 of 1,200 on 2^-16 mm and 4 on 2^-14 mm, so
  these are tried only where the finer fails; with no grid 15 in 100
  failed, and with a grid of a millionth of a millimetre, which a binary
  number cannot hold, 6 in 100. Making the polygons of round things with their corners at
  angles of their own for each piece, as was done first, made half the
  pours of the two boards fail. The pours as they are made, every step,
  of 600 such boards, both sides: none failed, and BaseHalf's check found
  nothing of their own copper (no clearance, edge, or hole short of what
  the pour keeps).
- Measured on 2026-11-29 on one machine, the time `GND` poured on both
  sides adds to a build: in Node, as the command builds, 0.47 to 0.53 s on
  the trial board (whose routing takes 2.2 s) and 0.52 s on the measured
  board (routing 0.37 s), and the check about 0.03 to 0.05 s more; in the
  window's worker, its bundle run as a worker runs it, 0.4 s more for a
  build of the trial board and 0.5 s more for one of the measured board,
  and 0.6 s more with the card's picture, which fills the pours.
- By hand, with KiCad 10.0.7 on 2026-11-29, on the trial board and the
  measured board with `GND` poured on both sides, with spokes and joined
  solid, exported to KiCad: KiCad read BaseHalf's fill with the area
  BaseHalf reports (1383.707 and 1499.974 mm² on the trial board, on its
  copper before D169 moved one of its vias), and its
  check (`pcb drc`, the zones not filled again) found nothing of the pours:
  what it found is what it finds of the boards without pours (the silk
  screen of the socket's file, and on the measured board the pads of its
  socket 0.17 and 0.21 mm from the socket's own holes, and two vias whose
  holes are 0.2 mm apart, which BaseHalf did not check before D169). With
  KiCad filling the zones again (`--refill-zones`), its check found the
  same, and on the measured board with spokes one more: a pad of the
  socket's ground among the fine pins to which KiCad's own fill gives one
  spoke, cut short by the clearance of a via, where KiCad asks two.
  BaseHalf makes no spoke
  there, since a spoke that would be cut is not made, and names the pad in
  `unreached`. KiCad's fill was 2.7 to 4.9 percent larger
  than BaseHalf's: KiCad keeps the board's `edge` (0.3 mm) from the board's
  edge and from holes, where the pour keeps its `clearance` (0.5 mm), and
  KiCad's fill runs over its pads along its spokes. With KiCad held to 0.5
  mm from the edge and from holes too, and the pads of the pour's net
  counted as the copper they are, the two fills differed by 0.006 to 0.036
  percent (on the trial board 1401.225 against 1401.127 mm² on the top),
  each piece where they differ less than 0.3 mm²: spokes KiCad keeps cut
  short by the clearance of copper nearby, which BaseHalf does not make,
  and KiCad's slightly larger distances, by its own margin of half a
  micrometre. The angles of the
  spokes of polygon pads, written as `thermal_bridge_angle`, KiCad read and
  filled by: on the board of the footprint files of the tests, with pours
  of the nets of its polygon pads, its check found nothing of the pours.
- Unit tests of the check on copper written by hand, of the reader, and of
  the KiCad project: two vias, a via and the hole of a pad, a via and a
  hole without copper, a pad's slot and a hole of another part, two holes
  of the board, holes that overlap, and two holes of one footprint, which
  are no finding; the default of `holeGap`, a number given, one less than
  0, and `holes` in `rules`, which is no field there; and
  `min_hole_to_hole` in the project. The tests of the engine hold
  the measured board's copper, 20 vias and 256.587 mm, with no finding, and
  that no hole of it is nearer another than 0.25 mm: criterion 25.
- By hand, with KiCad 10.0.7 on 2026-11-29 (`kicad-cli pcb drc
  --severity-all`), criterion 25. The measured board as exported before
  D169 had one `hole_to_hole`, its two vias of `VBUS` at [-15.275, -1.237]
  and [-15.275, -1.737] with 0.2 mm between their holes where KiCad asks
  0.25, and BaseHalf's new check found that pair in that copper and no
  other; exported after D169, with `min_hole_to_hole` 0.25 in its project,
  it has none, and the rest of KiCad's check is as it was (four pads of the
  socket near the socket's own holes, and four lines of the button's silk
  screen over its pads). The trial board of D166 had none before and has
  none after, and the rest of its check is as it was. With `GND` poured on
  both sides, each board's check found no more. On a board with two holes
  of the board 0.2 mm apart and a footprint file of two holes 0.2 mm
  apart, KiCad warned `hole_to_hole` of both pairs and BaseHalf's check
  found the board's pair alone; with the project's `min_hole_to_hole`
  changed to 0.15, KiCad warned of neither, so it takes the rule from the
  project.
- Unit tests of the printed lines, on lines, pads, holes, and outlines
  written by hand: a line thinner than `silkWidth` printed at it and a
  wider one kept; a line across a pad cut into the two pieces that keep
  0.1 mm and half the width from it; a line over a hole, over the edge,
  and outside the board; a line along a pad nearer than the distance; an
  outline that a cut leaves in pieces, each piece a line; a line that
  nothing cuts given back as it was; `silkWidth` 0; the same pieces about
  the footprint's origin; and the picture of a footprint. The pad a
  footprint marks: `0603` pad 1, `led0603` pad 2, an outline around both
  pads neither; and the note of the report: criteria 26 and 28.
- A test of the command in a folder of its own: the printed files of the
  measured board read back with the reader of Gerber files of the tests,
  each line no thinner than 0.15 mm and none nearer than 0.1 mm to an open
  mask of its side (what the mask files flash and fill) or to the edge;
  the printed lines of the KiCad board read back with the reader of
  footprint files, the same as the layout's; and `parts.csv` of a board of
  footprint files: criteria 26 and 27.
- A test of the command in a folder of its own: a board of three lights
  (`"model": "led"`), one on `0603` with its anode on pad 1, one on
  `led0603` with its cathode on pad 1, and one on `0603` with its cathode
  on pad 1, is `ok` without findings and has the notes of the first two:
  criterion 28.
- By hand, with KiCad 10.0.7 on 2026-11-29 (`kicad-cli pcb drc
  --severity-all`), criterion 26. Exported before D171, the measured board
  had four `silk_over_copper` (the lines of its button through its pads),
  the trial board of D166 two `silk_over_copper` and three
  `silk_edge_clearance` (the lines of its socket over a pad of the shield
  and off the board), and the night light of the trial that led to D171,
  whose socket is a file of the same pads, two and two; KiCad's `pcbnew`
  module read their thinnest printed lines as 0.1, 0.1, and 0.05 mm.
  Exported after it, none of the three has either warning, KiCad reads no
  printed line thinner than 0.15 mm, and the rest of each check is as it
  was: on the measured board the four pads of the socket near the socket's
  own holes, and nothing on the other two. So it is with `GND` poured on
  both sides of the measured board and of the trial board. `kicad-cli`
  reads no Gerber file, so the printed files were read back with the
  reader of the tests: before, 4, 2, and 2 lines lay over an open mask, the
  thinnest 0.1, 0.1, and 0.05 mm, and a line of the measured board's socket
  0.775 mm outside the board; after, none, the thinnest 0.15, and every
  line 0.1 mm or more from each open mask of its side and from the edge.
  Of the other files only the table of apertures changed, which the Gerber
  library writes whole into every file of a board: what each draws is the
  same. A board of footprint files whose printed lines were 0.2 mm wide and
  clear wrote every file as before, byte for byte, but `parts.csv`, and the
  same KiCad board, project, and pictures. With `min_silk_clearance` 0.1 in
  their projects KiCad warned of nothing more on the three boards; on a
  board of two parts whose lines lie 0.05 mm apart it warned
  `silk_overlap`, which it did not with its default 0. A line 0.005 mm over
  a pad, and one 0.005 mm past the edge, were warned with the default, and
  lines that touched or kept any distance were not. Of the footprints of
  KiCad 10.0.7's own library, read and not kept, the lights of the sizes
  0402 to 1206 and the diodes SOD-123 and SMA mark pad 1 by the rule of
  [a light's mark](#a-lights-mark), and the resistor of 0603 neither; its
  light symbol numbers the cathode 1.
- The bundle is not kept in the repository. `node
  extensions/basehalf/esbuild.boardEngine.mts` builds it, GitHub's CI
  builds it before the Node tests, and without it those tests fail with a
  sentence that names the command
  ([verification and delivery](../harness/verification-and-delivery.md)).
- A test of every TQFP and LQFP of the table with the bundle loaded, its
  pads against the table's numbers to the thousandth, and of the names of
  criterion 30 with their words; a test of the headers' numbers and of
  `son`'s: criteria 29 to 31.
- Unit tests of the reader on lists of pads, with each error and its words,
  of the layout, the check, the report's `unconnected`, and the circuit of
  a run of such a pin; a test of the command with a picture into a missing
  folder and one that cannot be written: criteria 32 and 33.
- Tests of pours with the engine's operations on polygons: a pad whose
  neighbours leave room for one spoke alone has none and is in
  `unreached`, and a pad with two keeps them; the KiCad project with its
  classes and its rules file, read back: criteria 34 and 35.
- By hand, with KiCad 10.0.7 on 2026-11-29, criteria 34 and 35: the trial
  board of D175 exported, checked with `kicad-cli pcb drc --severity-all`,
  and read with KiCad's `pcbnew` module for the class of each net; and a
  copy of its KiCad board with a trace of `BAT` made 0.25 mm wide, which the
  check finds with the rules file and does not without it. Before D175 the
  check found `starved_thermal` at pad 2 of C7, with BaseHalf's fill and
  with KiCad's own; after it, nothing unconnected and no violation either
  way. A count of the spokes of each pad of `GND` in BaseHalf's fill of that
  board found four pads of one spoke before, C2, C6, and C7 on the top and
  J2 on the bottom, of which KiCad's check had named C7 alone; after, none,
  and each of the four in `unreached`. KiCad's `pcbnew` module read `BAT`
  and `3V3` in the class `Width 0.3 mm`, and every other net in `Default`.
  The measured board with `GND` poured on both sides, exported again, and
  filled again by KiCad: its check no longer finds the pad of the socket
  that KiCad's own fill joined by one spoke (the verification of pours
  above), and finds the four pads of the socket near its own holes as
  before; the trial board of D166 so exported has nothing, with KiCad's
  fill and with BaseHalf's.
- Unit tests of the reader of `carries` with each error; of the check and
  the report on copper written by hand: a carried net joined through the
  pour and through vias, a pad left alone, and an island cut off, with
  `carried` (criteria 37 to 39); and of a board without a carried net,
  whose report has no `carried` (criterion 41).
- Tests with the bundle loaded, of the fanout on a board written by hand
  whose `GND` a pour of the bottom carries: the place of each via against
  every rule, no via for a pad with a hole or on the bottom, what the router
  is given, the board `ok` through the command (criterion 36); a pad whose
  neighbours leave no place; a pad of the bottom that the pour does not
  reach, joined after the pours; a slot that cuts the plane (criteria 37
  and 38). Through the command, the trial board of D166 and the sensor of
  D175 with `GND` carried by a pour of the bottom (criterion 40); the KiCad
  board of a pad that does not lie in the pour (criterion 42); and the
  tests of pours and of the engine as they were, with the copper they had
  (criterion 41).
- Measured on 2026-11-29 on one machine, the copper the router drew with
  `GND` routed and with it carried by a pour of the bottom, and the
  fanout's:

  | Board | `GND` routed: vias, traces | carried: the router's | the fanout's |
  | --- | --- | --- | --- |
  | Trial board of D166 | 12, 229.135 mm | 1, 109.383 mm | 10, 9.55 mm |
  | Sensor of D175 | 31, 474.723 mm | 18, 318.016 mm | 20, 20.05 mm |
  | Measured board | 20, 256.587 mm | 8, 149.723 mm | 10, 9.75 mm |

  (The trial board without pours, and with a pour of the bottom that does
  not carry; the sensor and the measured board with `GND` poured on both
  sides, and carried by the bottom with `GND` poured on the top.) The
  router drew 52, 33, and 42 percent less copper, and the board has 48, 29,
  and 38 percent less with its fanout; it has 11, 38, and 18 vias in all
  where it had 12, 31, and 20, the fanout's one beside each pad of ground
  of the top. The same boards with every part moved by up to 0.3 mm at
  random, 16 of each: the router drew on average 110.8 mm and 3.0 vias of
  the trial board where it drew 221.9 mm and 11.1 with `GND` routed, 313.3
  mm and 18.9 of the sensor where 464.0 and 31.3, and 147.7 mm and 9.3 of
  the measured board where 258.8 and 16.9.
- Measured the same day, the median of five builds in one process after a
  first, on a machine that another task kept busy (a load of 20 to 27):
  the trial board took 1.90 s with `GND` carried (routing 1.71, the pour
  0.14, the fanout 0.012) where it took 2.44 s with the same pour not
  carrying it (routing 2.24, the pour 0.17); the sensor 1.54 s (routing
  0.74, the pours 0.69, the fanout 0.029) where 3.70 s with `GND` routed and
  poured on both sides (routing 2.78, the pours 0.80); the measured board
  0.71 s where 0.98 s. No board needed a via after the pours, so none was
  poured twice. A carried net takes the fanout's 12 to 29 ms, and saves
  from a quarter of a second to two seconds of routing.
- How often the boards come out `ok`, on the 16 boards of each moved at
  random: with `GND` carried, 10 of the trial board, 16 of the sensor, 16
  of the measured board, and 15 of the sensor with the plane of the bottom
  alone; with `GND` routed, 8, 16, and 16. Every board of these that is not
  `ok` is so for the router's own copper, which the check found: on the
  trial board a via the router laid in a fine pin of its socket (`CC1` or
  `CC2`), 0.04 to 0.06 mm from the pins beside it, and with `GND` routed a
  trace across the socket's pins or 0.011 to 0.016 mm from one, a via
  0.063 mm from a pin, and a trace 0.247 mm from the socket's hole; on the
  sensor with the plane alone two vias of `RESET` laid over each other. No pad was left alone and no plane cut through in any.
  Room about each via on the pour's side given to the router, the via
  grown by the pour's clearance and width less the board's clearance, made
  39 of the 48 boards of the three `ok` where 42 were without it, and the
  pour reached every via either way; room about each via when it is
  placed, the pour's clearance and width from the pads of other nets on the
  pour's side, gave the same copper on each of 64 boards. Neither is done.
- By hand, with KiCad 10.0.7 on 2026-11-29, criterion 40: `kicad-cli pcb
  drc --format json --severity-all --units mm`, without `--refill-zones`
  and with it, of the KiCad boards of the trial board of D166 with `GND`
  carried by a pour of the bottom, and of the sensor of D175 with `GND`
  carried by the bottom and poured on the top, and with the plane alone:
  nothing unconnected and no violation, with BaseHalf's fill and with
  KiCad's own, as of the same boards with `GND` routed. Before the
  connection to zones of criterion 42, KiCad's own fill of the sensor with
  `GND` carried gave pad 21 of `U2` one spoke from the copper of the top
  under the chip, which the fanout's vias of pads 3 and 5 keep, and its
  check found `starved_thermal` there; BaseHalf's fill gives that pad no
  spoke, as no room is left at the pour's clearance between the pins beside
  it. The KiCad board of the sensor with `GND` routed has `(zone_connect 0)`
  on pads 3, 5, and 21 of `U2` since, beside the five pads of `unreached`,
  and its rules a rule for pad 1 of the header `J2` on the bottom, which
  the pour of the top joins and that of the bottom leaves; KiCad's check of
  it finds nothing, as before. The measured board with `GND` carried by the
  bottom and poured on the top: KiCad's own fill gave pad 1 of its socket's
  shield one spoke on the top, which the plane of the bottom joins and
  BaseHalf's fill of the top leaves, and its check found `starved_thermal`;
  with the rule for that pad on the top, it finds what it finds of the board
  with `GND` routed, the four pads of the socket near the socket's own holes,
  with either fill, and so with the plane alone.
- Unit tests of the drawing of the copper with a router that gives the
  copper a test writes (D188): the turns by width, the widest first, each
  with the copper of the turns before, widened; a net whose copper breaks a
  rule drawn again with the pads it came too near given larger by what was
  missing and 0.01 mm more; one that breaks it each time left out after
  three times, with its finding of `routed` and its words; a net that asks
  a width of its own told of a smaller width; a net of two ways that keeps
  the way that breaks nothing; a net that is connected all the same, which
  has no finding; two nets of one turn too near each other, of which the
  later is drawn again with the other's copper given larger; a net stopped
  where no pad lies within a millimetre, whose finding names the part of
  the nearest pad; a net without a path, which is a finding and leaves the
  other nets drawn; a drawing whose time runs out between turns; and a
  router that gives up for a reason that names no net. The hold against
  the check, on copper written by hand, a trace near a hole and another
  net, a via near the edge, over a pad, and with its hole near the pad's:
  the same rules broken, the same distances; and on 300 boards of copper
  drawn at random, copper that the hold passes is copper of which the
  check finds nothing, and the other way round: criteria 46 and 47.
- Tests with the engine's libraries (D188): the conveyor's board as its
  agent left it, `ok` with 23 vias and 703.811 mm, each net as wide as it
  asks, and the same copper twice; with its crystal of four pads and its
  2×3 header put back, `ok`; its first board, with rules of 0.2 mm, `ok`;
  a net routed past two rows of rectangular pads, round pads with holes,
  pads turned by 30 degrees, pads that are polygons (a footprint file of a
  trapezoid), and pads with rounded corners on the bottom, each between two
  of them, at least `clearance` from them and within a tenth of a
  millimetre of it but for the turned pads, whose boxes the router keeps
  clear of; a crystal of four pads and a 2×3 header with nets on their pins
  and two nets that pass between their pads; the measured board's copper,
  the same after another board was routed in the process; and the routing
  of the conveyor's board with its crystal and its header in less than
  15 s, where it took 33.6 s: criteria 43 to 48. A test of the fanout: a
  via that a ring of another net's traces cuts off from the plane is laid
  again after the pours in the plane, and the net is joined.
- Measured on 2026-11-30 on one machine that other tasks kept busy (a load
  of 18 to 22), each board in a process of its own as the command builds
  it, before D188 and after it: the conveyor's boards of the log of its
  checks, its first board (line 19), the boards of lines 22 to 31 rebuilt
  from the places their reports gave (each built to the vias and length its
  check had), the probe of line 62, the board it left, and that board with
  its crystal and its header put back:

  | Board | Before: findings of the router's copper, all findings, s | After: findings, s |
  | --- | --- | --- |
  | First board (line 19) | 13, 13, 58.3 | 0, 9.0 |
  | Line 22 | 5, 6, 17.0 | 1, 5.1 |
  | Line 23 | 1, 1, 22.3 | 0, 4.9 |
  | Line 24 | 4, 5, 25.7 | 0, 5.9 |
  | Line 26 | 3, 4, 16.4 | 1, 4.9 |
  | Line 27 | 1, 2, 12.5 | 1, 4.7 |
  | Line 28 | 1, 1, 12.1 | 0, 4.9 |
  | Line 30 | 1, 1, 13.7 | 0, 5.0 |
  | Line 31 | 1, 1, 34.2 | 0, 5.1 |
  | Line 62 (probe) | 1, 1, 10.3 | 0, 4.4 |
  | As left | 0, 0, 12.3 | 0, 6.0 |
  | Crystal and header put back | 2, 2, 35.5 | 0, 7.7 |

  The findings left after are the parts the agent had put on each other
  (lines 22, 26, and 27), which the check finds as before. Line 24 also had
  its ground in two pieces before; with the copper of D188 a via beside a
  ground pad of the crystal lay in an island of the plane that traces of
  the bottom cut off, which the fanout after the pours now lays again in
  the plane. Where the time of a check went: before, the router's repairs
  (on the first board 45 s of its 56 s in one of them); after, on the board
  as left, the routing 2.7 s in four turns (0.5, 0.4, 0.6, and 1.2 s), the
  pours 1.4 s each time they are made, twice where the fanout changed after
  them, the fanout 0.3 s, and the check 0.2 s.
- The boards of the earlier trials and of the tests, before and after,
  each in a process of its own: every one that was `ok` is `ok`, with no
  finding; those whose nets ask one width have the same copper, byte for
  byte, and those whose nets ask several have other copper (the sensor of
  D175 31 vias and 474.723 mm before, 25 and 461.159 after; the trial board
  of D166 11 and 238.686, 13 and 238.909). The board of two parts on each
  other and the board of copper asked through a hole have the findings of
  their own faults as before, and in place of the router's copper over a
  pad or a hole, which the check found before, a finding of `routed` of the
  net whose way can only go there.
- The router's copper at the fine pins of a socket, which D177 found on
  the trial board of D166 moved at random and left open: the same board
  with each part moved by up to 0.3 mm at random, 16 times with `GND`
  carried by the plane of the bottom and 16 with it routed, each in a
  process of its own on 2026-11-30. Before D188, 10 and 9 were `ok`, the
  others for vias of `CC1`, `CC2`, and `VBUS` laid beside or over the
  socket's pins and a trace over a hole of the socket; after it, all 32.
  The distances those boards asked had been larger than the rules by
  0.2 mm, for `VBUS`'s 0.4.
- By hand, with KiCad 10.0.7 on 2026-11-30 (`kicad-cli pcb drc --format json
  --severity-all`), the KiCad boards of the conveyor's twelve boards above,
  exported before D188 and after it: before, `clearance` on every board the
  check refused (91 on the first board, which KiCad counts piece by piece,
  and 1 to 6 on the others) and `shorting_items` on the two whose traces
  crossed pads (3 and 1); after, none of either, and no `hole_clearance`,
  `track_width`, or `copper_edge_clearance`. What KiCad finds after is what
  BaseHalf does not check (`silk_overlap` of the connectors' printed lines,
  `courtyards_overlap` where the agent put parts on each other), and on two
  boards one `starved_thermal`, a pad of ground whose two spokes reach two
  islands of the pour of the top, which the board as left had before D188
  too.
- Unit tests of the drawing of the copper with a router that a test plays
  (D191): a route it refuses of a net of two pads, before it routes and
  while it routes, which leaves that net out with its finding and draws the
  others; of a net of three pads, the pad with less room left out and the
  rest drawn; a refusal of the other pad of the route after it, which puts
  the first back and leaves the other out, and of the route between the
  two pads left, which leaves the rest out; and the reading of the router's
  sentences, of the precheck's with several routes and "more", and of a
  sentence that names a connection of a net of more pads, with no name of
  the router's own in any message. Tests with the engine's libraries: the
  printer's board of D191, copied into the tests' files, as its agent left
  it and with `E_DIR` on `PK7` (criterion 49); the footprints of criteria 51
  and 52, with the examples of every family; and the earlier trials' boards
  and the tests' boards, as before.

## Unresolved

- The land patterns marked "not verified" in
  [the table](#the-plain-names-and-the-standard-parts), and every family
  the table does not name: whether BaseHalf gives them a pattern of its
  own, and from which documents.
- Whether a pin of the picture is written upright on a pad that is higher
  than wide, so that the pads of a package with many pins carry their pins
  in the picture of the whole board.
- Whether "on any machine" of [building](#building), step 5, holds between
  kinds of processor: the tests hold the copper of the measured board
  against its numbers, and were run on one machine.
- A KiCad project packed as KiCad's own archive of a project, a zip of its
  files, which some importers take in place of the two files: an `out`
  whose name ends in `.zip`.
- Paste and mask of a footprint file's own (paste windows on a large pad,
  pads the mask covers), which are now not taken and said in `left`: a
  board would hold them with its pads, and the factory files and the
  KiCad board would write them.
- A `custom` pad drawn with lines and arcs of a width, as KiCad's own
  library draws many: BaseHalf's pads would need a polygon with rounded
  sides.
- An area of a footprint that keeps copper out, as under the antenna of a
  module: the router and the check would need such areas.
- Reading a KiCad board back as a board file, which this part does not do.
- A plane cut by the traces of other nets: the router has no cost for a
  side, so it draws traces on the plane's side as readily as on the other,
  and the check finds a plane cut through as `apart`. Whether the router is
  asked to keep to the other side, or the cut pieces are joined by traces
  of the carried net drawn after the pours.
- A net carried by both sides, or by a pour within an outline: each needs
  vias that join the pours of the net to one another, which this part does
  not lay.
- One via for two pads of a carried net side by side, and a via in a pad,
  which wants a via filled and capped: each pad has a via of its own beside
  it.
- A pad of a part that hangs over the board's edge whose middle is nearer
  the edge than `edge`: its fanout's trace starts there and would be too
  near the edge, so it has no place and is in `noRoom`.
- Vias that stitch the pours of two sides together, and vias the engine
  puts down to join an island to the rest of its net.
- A pour of hatched copper, an area that keeps copper out, and a pour of
  another net inside a hole of an earlier pour that the earlier one does
  not reach.
- Of a number that several pads of a part share, where a pour joins one of
  them on a side and leaves another: the rule of KiCad's for a side names
  the pads of a number, so no rule is written, and KiCad's own fill may give
  the pad it leaves spokes on that side where BaseHalf's gives none.
- How a header of three or more rows and columns is numbered, and whether
  the libraries' connectors with rows of their own (`rj45`,
  `mountedpcbmodule`) are numbered as their makers number them.
- The holes of pads in the router: it takes a pad as copper and is not told
  of its hole, so a via of the pad's own net that it lays against the pad
  has only the two rings between the holes, and a via of another net
  `clearance` and the two rings. The check finds such a via; on the boards
  of the tests no via's hole came nearer a pad's hole than 0.68 mm.
  Whether the router is given the holes of pads, which it has no rule for.
- Pads given to the router as the boxes around them (D188): beside a round
  pad and a pad turned by other than a quarter turn, the router keeps more
  room than the rules ask, so a net passes such pads farther than it must,
  and where the room is only the least it needs, finds no way. The router
  takes circles and turned rectangles; giving them would change the copper
  of every board with a round pad.
- The turns by width, the widest first (D188): a wide net drawn first does
  not know the narrow nets, and may take room they need; whether nets of
  several widths are drawn together, each kept to its width.
- A net's width at a pad narrower than the net: the router narrows a trace
  to the width of a pad it ends on, and the engine widens it to the net's
  width, which is the rule; where the wider end does not fit beside the
  pins next to it, the net is a finding of `routed`. Whether a net may be
  narrower where it meets a pad, as boards are drawn by hand, would be a
  rule of its own.
- Where the router stopped, for a net it found no path for: it says the
  route it refused, by its two pads (D191), and not where between them its
  search ended, so the finding names the route's two pins and places itself
  at one of them. Which of a route's two pads it cannot reach is found by
  asking again, a run of the router more each time, where the router's own
  search could say it.
- The pads of `ssop8`, which no outline of 8 pins at 1.27 mm was found to
  have; the land pattern IPC-7351 gives MO-150 by its own document, which
  was not read (the common footprints of the outline, and Microchip's land
  pattern of its SS package, differ by up to 0.2 mm); and a pattern of
  JEDEC's chip carriers (MS-004, at 1.27 mm) for `lcc`, which is refused at
  the library's sizes.
- The pad of pin 1 of `to220`, which the common footprints draw square and
  the library round, and its pads round where theirs are 1.905 by 2 mm.
- Two spokes of one pad that reach two islands of a pour: KiCad's check
  finds such a pad `starved_thermal`, one spoke to each island, where
  BaseHalf counts two spokes (a pad of ground of the conveyor's board, as
  its agent left it, before D188 and after).
- The pours take about half of the time of a check since D188 (1.4 s each
  time on the conveyor's board), and are made twice where the fanout
  changes after them.
- Whether two holes of one footprint are held against each other, as KiCad
  holds them.
- The names of the parts as printed text, which this part does not print;
  the printed lines of two parts that lie over each other, which KiCad
  warns of as `silk_overlap` and BaseHalf does not hold.
- A mark drawn as a symbol between the two pads, a triangle and a bar, of
  which as much lies beside each pad: it is found as marking neither.
- Whether the KiCad board names the footprint of a footprint file by the
  name the file gives it, as `parts.csv` does; it names it by the name of
  the file.
- A model of a diode, whose cathode the note would hold as a light's.
