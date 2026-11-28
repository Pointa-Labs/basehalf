# Boards

Status: Draft (2026-11-29; the first part: the board file, the engine that
routes and checks it, and the command for agents; the second part, the same
day: the card of a board, the board view, and a board on the card and in
the view of a world)
Decision: [D162](../decisions.md#d162--a-board-is-a-file-of-parts-and-nets-that-basehalfs-engine-routes-checks-and-writes-for-a-factory-new-2026-11-29)
Related: [worlds](worlds.md), [agent skill](agent-skill.md),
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
alone.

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
- More than two layers, copper areas, pairs of traces of matched length.
- A drawing of the circuit (a schematic) made from the nets.
- Running the circuit: its voltages, and the program of its microcontroller.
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
- **Copper**: the traces and vias the engine drew for the nets.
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
    { "name": "D1", "footprint": "0603", "at": [10, 8], "value": "green", "pins": { "A": 1, "K": 2 } }
  ],
  "nets": [
    { "name": "5V", "pins": ["U1.VIN", "C1.1"] },
    { "name": "GND", "pins": ["U1.GND", "C1.2", "D1.K"] },
    { "name": "LED", "pins": ["R1.2", "D1.A"] }
  ]
}
```

- `board` is the version of the format, `1`; a larger number is a board of a
  later BaseHalf, which this one does not build and does not change.
- `parameters` and expressions are as in a world file.
- `outline` is one closed outline, as a profile of a world is: `rect`,
  `circle`, `slot`, or `polygon`, with `center` and `round`. The board lies
  in the plane of `x` and `y`.
- `thickness` is the board's, 1.6 by default. `layers` is 2, the only
  number of this part; a file may leave it out.
- `rules` gives the least gap between copper of two nets (`clearance`, 0.15
  by default), the width of a trace (`width`, 0.2), the pad and the drill of
  a via (`via`: `[0.6, 0.3]`), and the least distance of copper from the
  board's edge and from a hole (`edge`, 0.3).
- `holes` are holes through the board that carry no copper, each with a
  `name`, `at`, and `diameter`.
- A part has `name`, `footprint`, and `at`, and may have `rotate` (counter
  to the clock seen from the top), `side` (`top`, the default, or
  `bottom`), `value` (what is printed in the list of parts: `10uF`), `part`
  (the maker's number, for buying it), `height` (of its body above the
  board, for a world), and `pins`, which gives names to the numbers of its
  footprint's pads.
- A part stands as its footprint, turned by `rotate` about the footprint's
  origin, and moved to `at`. A part on the bottom is first mirrored from
  left to right, as a part looks that is seen through the board from the
  top, and then turned, counter to the clock seen from the top as every
  part is. `rotate` is any angle.
- A `footprint` is the name of a standard one with its sizes in it, as the
  engine's library of footprints reads it (`0603`, `sot223`, `soic8`,
  `pinrow4`; see [footprints by name](#footprints-by-name)), or
  `{ "pads": [...] }`, the pads themselves, each with `pin`, `at`, `size`,
  and for a pad with a hole `drill`.
- A pad written in the file is a rectangle of `size`, its width and
  height, about `at`. `round` rounds its corners by that radius, up to half
  the shorter side, which makes a circle of a square and a rounded slot of
  a rectangle. `drill` is the diameter of a round hole through its middle,
  smaller than the pad. A pad with a hole has copper on both sides of the
  board; a pad without one on the side of its part. `pin` is a whole
  number, or letters and digits in quotes; several pads may have one
  number and are then one pin. Beside `pads` such a footprint may say
  `"overEdge": true`: its part is made to hang over the board's edge.
- A net has `name` and `pins`, and may have `width` for its traces. A pin is
  in at most one net.
- Names are as in a world file; a part's name is unique among parts and
  holes, a net's among nets. The name of a net and the name of a pin may
  also start with a digit, as `5V` and `3V3` do.
- A pin of a net is written as the name of its part, a dot, and the pin:
  the name `pins` gives it, or the number of its pad. A pin named by its
  name and by its number is one pin.

Errors of the file are as a world file's: what is not JSON, a field the
format does not have, a value of the wrong kind, a name used twice, a pin
that names no part or no pad of its part, a pin in two nets, a net of one
pin, a footprint the library does not have. Each names its place and its
line, and nothing is built. A board of more parts or nets than the
[limits](#limits) allow is such an error, at `parts` or at `nets`.

### Footprints by name

The names of footprints in a board file are the library's own: BaseHalf
keeps no list of its own that maps to them. (Decided 2026-11-29; this was
the unresolved question of the first draft.)

- A name is read by a grammar, not looked up in a list: the family, its
  count of pins or its size, and after `_` what differs from the family's
  usual sizes, such as `soic8_w5.3mm` or `pinrow6_p2mm`. A list of
  BaseHalf's own would be a second grammar to keep in step with the first.
- The library is taken at one exact version, so a name gives the same pads
  until BaseHalf changes that version, and a test holds the pads of the
  footprints the measured board uses against their numbers. A change of
  version is a change of this specification's engine and is tested as one.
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
- Two traits of the library are known and not yet guarded against: it
  reads a name without regard to capitals (`SOT223`), and it passes over a
  piece after `_` that it does not know (`soic8_bogus3` gives `soic8`), so
  a mistyped size gives the family's usual one without an error.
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

## Building

1. The engine reads the file and lays out each part's pads where the part
   stands.
2. It draws the copper for the nets, on the two sides of the board, with
   vias between them. Every trace is as wide as its net asks: a trace the
   router drew narrower is widened before the check, so that a gap the
   widening closes is a finding. When the router finds no path for a net,
   the board is drawn again without that net, so that the other nets have
   their copper; the report says which net was left out, and the check
   finds it not connected.
3. It checks what it drew, as geometry and apart from how it was drawn:
   - **connected**: the pads of each net are joined by copper into one
     piece; a net that is not is named with the pins left apart;
   - **clear**: copper of two nets, and copper and a pad of another net,
     are no closer than `clearance`;
   - **wide**: no trace is narrower than its width;
   - **inside**: no copper is closer than `edge` to the board's outline or
     to a hole, and none outside;
   - **parts**: no two parts on one side stand in each other's place, and
     none stands outside the board unless its footprint says it hangs over
     the edge.

   What the check measures, where the list above leaves it open:
   - Which pads are joined is worked out from the shapes that touch on a
     side, whatever net the copper was drawn for. Copper that touches
     copper or a pad of another net is a finding of **clear**, as copper
     that comes too near is. Two pads are never too near each other: they
     are where their footprints and the file put them.
   - A pad is copper for **inside**, except a pad of a part whose
     footprint says it hangs over the edge. A pad and a hole of one
     footprint are not held against each other.
   - The place a part takes is the outline its footprint gives, and the box
     around its pads and holes where it gives none. Two parts side by side,
     whose places share a side, are not in each other's place.
   - Two lengths that differ by less than a tenth of a micrometre are the
     same length: a gap of 0.15 that arithmetic gives as 0.1499999 is the
     gap that was asked.
   - The board's outline is checked as a polygon that is nowhere outside
     the outline and nowhere further inside it than 0.002 mm.
4. The same file gives the same copper, byte for byte, on any machine.
5. Building never changes the file.

The report of a built board has: the count of parts, nets, and vias and the
length of the copper; for each net whether it is connected; every finding of
the check with its kind, the nets or parts it is about, and where on the
board it is; and whether the board is `ok`, which it is with every net
connected and no finding.

```json
{
  "ok": false,
  "parts": 15, "nets": 11, "vias": 13, "copperLength": 246.404,
  "routing": "The router found no path for the net \"TRAP\"; the other nets were drawn without it.",
  "connected": [
    { "net": "GND", "connected": true },
    { "net": "TRAP", "connected": false, "pieces": [["CAGE.X"], ["TP1.1"]] }
  ],
  "findings": [
    { "kind": "connected", "nets": ["TRAP"], "parts": ["TP1"], "at": [3, 9],
      "message": "The net \"TRAP\" is in 2 pieces that no copper joins: CAGE.X | TP1.1." }
  ]
}
```

- `kind` is `connected`, `clear`, `wide`, `inside`, or `parts`. `at` is a
  place on the board in millimetres; `side` is there for what lies on one
  side. `message` says the same in a sentence, with the distance measured
  and the distance asked.
- `pieces` are the pins of a net that is not connected, in the groups that
  copper joins.
- `routing` is there only for a board whose copper was not drawn to the
  end, and says why: a net without a path, or the time. Such a board is
  not `ok`.

## The command for agents

`basehalf --board` takes one JSON object, as `--world` does, and needs no
window:

- `{"check": "main.board.json"}` builds the board and prints the report. It
  exits with 0 when the board is `ok` and with 1 otherwise.
- `{"picture": "main.board.json", "out": "main.png"}` writes a picture of
  the board seen from the top: the outline, the pads, the copper of the top
  in one colour and of the bottom in another, the vias and holes, and the
  names of the parts. `side` is `top` (the default) or `bottom`, the board
  seen from below, turned over as a world is, so that `x` stays to the
  right; `size` is as for a world. The copper of the side that is looked
  at lies over the copper of the other, and the pads of that side have a
  colour of their own. A name is drawn in capitals on the middle of its
  part. A board that is not `ok` is pictured all the same.
- `{"export": "main.board.json", "out": "fab"}` writes into the folder
  `out` what a factory takes: the Gerber files of each layer, the drill
  files, the list of parts to buy (`parts.csv`), and where each part is put
  (`positions.csv`). It writes them only for a board that is `ok`, and says
  why not otherwise. The Gerber files are `F_Cu.gbr` and `B_Cu.gbr` (the
  copper), `F_Mask.gbr` and `B_Mask.gbr` (where the solder mask is open),
  `F_Paste.gbr` and `B_Paste.gbr` (paste on every pad without a hole),
  `F_SilkScreen.gbr` and `B_SilkScreen.gbr` (the lines printed beside the
  parts; the names of the parts are not printed on the board in this
  part), and `Edge_Cuts.gbr` (the outline); the drill files are
  `drill-L1-L2.drl` (vias and pads with holes) and `drill_npth.drl` (holes
  without copper), which is left out when there is none. No file holds
  the time it was written at, so the same board gives the same files.
  `parts.csv` has `Name`, `Value`, `Footprint`, `Part`, and `positions.csv`
  has `Name`, `X`, `Y`, `Rotate`, `Side`: the origin of the footprint, and
  the angle of the file from 0 up to 360. Each has a line for each part,
  in the order of the file. The report says the folder as `written` and
  the names as `files`.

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
  says so in words. That is not kept.

What the card is, where the list above leaves it open (decided 2026-11-29,
with the card):

- The picture is the engine's own, the one the command writes, at 960 by
  720. The engine draws it on a light ground of its own, for an agent that
  looks at a file. For a card that ground is taken away: a point of the
  ground's colour becomes clear, and a point beside one whose colour is a
  mix of the ground and one colour of the board, as the points at the rim
  of the board and of a hole are, becomes that colour with its share of
  the point. So the card's surface shows around the board and through its
  holes under every theme, and the rim is smooth on a dark card. Every
  other point is as the engine drew it.
- The version of the engine, in the cache, is told from its two files in
  the application: the time each was written and its size. A BaseHalf with
  another engine makes every picture again, and one with the same engine
  makes none.
- The counts of the mark are the nets that are not connected and the
  findings of the check beside those that say a net is not connected: such
  a net is counted once. A board that is not `ok` with neither is one
  whose copper was not drawn to the end, and its mark says that.
- The sign of work stands at the lower right corner of the card. It shows
  once a card has waited a second for its picture, also while the engine
  is at another board, and it stands still with reduced motion.
- The window builds one board at a time. The worker keeps what it built
  of the six texts it was given last, so the card and the open view of one
  file share one build, and a file written again with what it held costs
  nothing. The worker ends after five minutes without work.
- What is kept with a picture also records the width and the height of
  what the picture frames, the board with its parts, by which the board
  view lays the picture where it will draw the board.
- A card that shows a kept picture asks nothing of the engine: the worker
  is started by the first board that has to be built.

## The board view

A board file opens in Card Detail in the board view, its only projection
besides Source.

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
  stays to the right.
- **Pointing.** A click on a part selects it: its outline is drawn
  stronger and its name, its value, and its footprint show at the bottom
  of the view. A click on a pad selects the pin and its net, and a click
  on a trace or a via its net: all the copper and every pad of that net is
  drawn stronger, and the net's name shows, with the pin's for a pad. A
  click on nothing selects the board. Escape clears a selection, and with
  no selection it closes Card Detail.
- **What agents see.** The selection is recorded for agents
  ([the selection agents can see](selection-for-agents.md)):
  `selected: "board"` with the file's `path`, and, while something is
  selected, `part` (a part's name), or `net` and for a pad `pin`
  (`U1.VIN`), and `point` (where the click hit, in the board's
  millimetres). "This resistor" is that part, and "this trace" that net.
- **What is not right.** Each finding of the check, and each net that is
  not connected, is a line in a strip at the top of the view, in the
  words of the report. A click on a line shows where it is: a ring is
  drawn around the place, on the side it is on, and the view moves there
  only when the place is outside it. While a board is not `ok`, the
  places of all findings carry a small mark in the colour of a warning.
- **Changes of the file.** When the file changes on disk, the view builds
  again and keeps the place, the zoom, and the side. A selected part or
  net stays selected while the board has one of its name.
- **While building.** The board of the last build stays in view until the
  next is ready, and after a second of work the view says that it is
  drawing the copper. The first build shows the card's picture until
  then.
- **Errors.** An error of the file takes the place of the view, with its
  place and line; Source is one click away.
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
  a via before a pad and a pad before a trace, and else the nearest piece
  within three pixels, so that a thin trace can be pointed at.
- *A pad that no net names* selects its pin alone: the view says the pin
  and "in no net", and the record has `pin` without `net`.
- *Drawn stronger.* What is selected has a white rim of a pixel and a
  half, the same under every theme, as the tint of a world's selected
  face is. The copper and the pads of a selected net are drawn again over
  all other copper, both sides of it, each piece with the rim; a selected
  part has its outline two pixels wide in that white.
- *The strip.* A net that is not connected is the finding that says so,
  one line. When the copper was not drawn to the end, the reason is the
  first line, and has no place to show. A click on a line that has a
  place puts the ring there and turns the view to the side the finding is
  on when it shows the other. The ring stays until another line is
  clicked, a click in the board, Escape, or a build in which the finding
  is gone. Escape clears the selection and the ring together. The marks
  of findings, of both sides, and the ring are drawn last. A finding is
  often on the middle of a part, where its name is: a name that a mark
  would lie on stands under the mark, so that both can be read.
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

## The engine and what ships

- Footprints, the router, and the writer of Gerber files are libraries of
  the tscircuit project (MIT and ISC), each at an exact version, behind one
  module of BaseHalf's that turns a board file into what they take and
  their answer into what BaseHalf keeps. Nothing else of BaseHalf names
  them. The router is used in its form that asks no network.
- The check, the list of parts, the positions, and the picture are
  BaseHalf's own.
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
  `extensions/basehalf/board-worker-out/boardWorker.js` (48 KiB). It holds
  BaseHalf's own part of the engine, the reader, the layout, the check,
  and the picture, and loads the bundle of the libraries when the window
  starts it. The worker of worlds loads the same bundle of libraries for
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
  width (a net that gave none got traces 0.1 mm wide); the distances are
  larger by what the widest net is wider than the least width (the router
  keeps its distances for the least width); a hole is given larger by
  what `edge` is more than `clearance` (the router kept the distance of a
  pad from a hole); and a pad that no net names is given in a net of its
  own, which no net of a file can be called (the router kept its distance
  only from a pad that is in some net: past a row of unused pads it drew
  a trace 0.018 mm from them where 0.15 was asked, and it drew a trace
  across the unused pad of a part that lay in its way). With this the
  measured board has the copper it had: 13 vias and 246.422 mm.
- A board as a solid for a world
  ([a board in a world](worlds.md#a-board-in-a-world)) is made in
  `platform/basehalfBoards/common/basehalfBoardSolid.ts`, as the steps of
  a world file, from the file and its layout alone: no library is asked
  but the one of footprints, and no copper is drawn.

## Limits

- Two layers; traces and vias only.
- A board of more than 200 parts or 300 nets is refused with those numbers,
  until a larger one was measured.
- Routing a board is given 60 seconds; a board that takes longer is reported
  with the nets that were not finished.
- One window builds one board at a time, in a worker, and the newest change
  of a file replaces a build that has not begun. A board that the router
  works long at holds up the cards behind it, which show their sign of
  work.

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
   and hole, and the two lists with a line for each part.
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

## Verification

- Unit tests of the format and of the check on copper written by hand, of
  the two lists, and of the picture of a known board: criterion 4.
- Tests of the engine with the bundle loaded, on the measured board and on
  each failing board, on a board of parts turned by any angle on both
  sides, on a board whose nets pass rows of pads that no net names and a
  hole, and with the network's functions replaced by ones that fail, in
  Node and in what a worker of a window has: criteria 1, 2, 3, and 6.
- Unit tests of the steps that make a board's solid, with footprints
  written by hand; the solid itself is tested with the world engine
  ([worlds](worlds.md#verification)).
- A test of the command in a folder of its own, which reads the Gerber and
  drill files back with a reader of its own: criterion 5.
- Unit tests of the window's side without the engine's libraries, on a
  board whose copper is written by hand: the look (fitting gives the
  picture's framing, the bottom keeps `x` to the right, a zoom keeps the
  place under the pointer), what a click meets on both sides, what is
  drawn and in which order, what the view records for agents and keeps
  through a build, the lines of the strip, the words of the card, what is
  kept of a picture, the ground taken out of the engine's picture, and
  the service that starts the worker with the first build and builds one
  board at a time (criterion 10); the picture service with the engine
  replaced; the card's face; and the view with what draws it replaced:
  opening, a click on a part, a pad, a trace, and nothing, Escape, Top and
  Bottom, the controls and the keys, a change of the file, the strip and
  the ring, an error of the file, a failure of the engine, and the first
  build.
- The smoke suite `boards` in a fixture workspace, with the engine's
  libraries: criterion 10, by the marks the window sets when the worker
  starts and when the libraries are loaded, and by the count of the
  window's workers; criterion 7, with the picture read back from the card;
  criterion 8, with the record read from the workspace, the trace of GND
  found by clicking the traces of the top, and the pad J2.GND met from
  both sides; criterion 9; and a world that names a board, on its card.
- Measured on 2026-11-29 on one machine, in the window: the card of the
  measured board showed its changed picture 666 and 679 ms after the file
  was rewritten; the first card of a window showed its picture 0.9 to 3 s
  after its folder was opened, with the worker and the libraries started
  for it; a kept picture showed without a worker after 89 ms; the board
  view was open and built after 52 to 90 ms with the board in the
  worker's keeping, and after 1.3 s in a window whose worker had not
  started.
- The bundle is not kept in the repository. `node
  extensions/basehalf/esbuild.boardEngine.mts` builds it, GitHub's CI
  builds it before the Node tests, and without it those tests fail with a
  sentence that names the command
  ([verification and delivery](../harness/verification-and-delivery.md)).

## Unresolved

- Whether a name of a footprint is first held against the library's
  grammar by BaseHalf, so that a piece of a name the library passes over is
  an error of the file ([footprints by name](#footprints-by-name)).
- Whether "on any machine" of [building](#building), step 4, holds between
  kinds of processor: the tests hold the copper of the measured board
  against its numbers, and were run on one machine.
