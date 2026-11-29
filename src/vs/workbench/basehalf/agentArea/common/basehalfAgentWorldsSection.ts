/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The section of the agent skill about worlds (docs/specs/worlds.md, "The
 * command for agents"): the format of a world file as an agent writes it,
 * and the command that builds one without the window. It says what the
 * specification says, in the skill's words; a test holds the example to the
 * reader of world files.
 */

/** The world file the skill shows, which the reader of world files reads without an error. */
export const BASEHALF_AGENT_WORLD_EXAMPLE = [
	'{',
	'  "world": 1,',
	'  "parameters": { "wall": 2, "length": 100 },',
	'  "objects": [',
	'    {',
	'      "name": "shell",',
	'      "color": "#d9dde2",',
	'      "steps": [',
	'        { "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] },',
	'        { "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },',
	'        { "name": "rim", "do": "fillet", "edges": { "around": "body.-z" }, "radius": 3 },',
	'        { "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] },',
	'        { "name": "post", "do": "cylinder", "from": [40, 25, "wall"], "to": [40, 25, 22], "radius": 3.5,',
	'          "copies": [[-80, 0, 0], [0, -50, 0], [-80, -50, 0]] },',
	'        { "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": [44, 0, 12],',
	'          "profile": { "slot": [9, 3.4] }, "span": [0, 12] },',
	'        { "name": "feet", "do": "fillet", "edges": { "between": ["post.side", "hollow.inside.body.-z"] }, "radius": 1 }',
	'      ]',
	'    }',
	'  ]',
	'}'
].join('\n');

export const BASEHALF_AGENT_WORLDS_SECTION: readonly string[] = [
	'## Worlds: 3D parts',
	'',
	'A file whose name ends in `.world.json` is a world: a card that shows a 3D model and opens into it. The file is a list of steps, and BaseHalf\'s engine builds exact solids from them. To make or change a shape, write this file; the card and the open world follow the file. Lengths are millimetres and angles degrees. `x` is to the right, `y` away from the viewer, `z` up.',
	'',
	'```json',
	BASEHALF_AGENT_WORLD_EXAMPLE,
	'```',
	'',
	'- The file is JSON; comments and a comma after the last entry are read. Any number may be an expression in a string: parameters, `+ - * /`, parentheses, `min`, `max`, `abs`, `sqrt`, `sin`, `cos`, `tan` (of degrees), `pi`. The name of a parameter is letters, digits, and `_`, and a parameter may use the parameters named before it. Use a parameter for a size that several steps share.',
	'- A size that several files share is written in one of them: `"shared": ["sizes.world.json"]` at the top of a world file or a board file makes the `parameters` of the listed files parameters of this file too, known before its own. A path is from the folder of the file that names it. A listed file is a world file or a board file, and only its parameters are taken: keep the sizes a product\'s parts agree on (the board\'s width, a wall, a gap) in one world file with `parameters` and no objects, or let a part share the board file it is made for. A name is a parameter once: the same name in this file and a shared one, or in two shared files, is an error.',
	'- An object has `name` and `steps`, and may have `color` (`#rrggbb`; a light colour shows the edges in a picture), `rotate` (degrees about `x`, then `y`, then `z`, about the origin, each counter to the clock seen from the axis\'s own end), `at` (where it is moved to after it is turned), and `density` (what a cubic centimetre of it weighs, in grams: 1.24 for a printed part, 2.7 for aluminium, 7.85 for steel; the report then gives the object its `mass` in grams and the world its `mass`: the `grams` together, the `centre` of the mass, and the objects that are `unweighed`). A part that swings has `"turn": { "around": "x", "at": [0, 35, 30], "angle": "open" }` after them: a turn about the line through `at`, its hinge, counter to the clock seen from the axis\'s own end as every turn is (so `"-x"` or a negative angle turns the other way), by an angle that is best a parameter. An object taken from a file or a board takes `at`, `rotate`, `turn`, and `color` as one with steps does. Names are letters, digits, `-`, and `_`; an object\'s name is unique in the file, a step\'s in its object.',
	'- An object has `steps`, or it is an object of another world file: `{ "name": "lid", "file": "lid.world.json", "at": [0, 0, 0.2] }`, with `"object"` when that file has several. `file` is a path from the folder of the file that names it. Make each part in a file of its own, and a world that places the parts; the faces of a part keep the names they have in its file. An object is one thing: a body in several pieces that do not touch is not right, so things that are apart are objects of their own.',
	'- An object may also be a circuit board (see Boards): `{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 4.6] }`. Its body is the board as a solid in the board\'s own directions: the outline from `z = 0`, its bottom, to its thickness; its holes that carry no copper cut through; and each part that has a `height` as a block of that height on its side of the board, so give a `height` to the parts that matter for the fit. Its faces are named `board.start` (the bottom), `board.end` (the top), `board.side`; a hole by its name (`m1.side`); a part by its name (`J1.end` is its top). A part\'s block is the place its footprint takes, pads and all, which is often wider than the part\'s own body and says nothing of what reaches beyond the pads; for a part that a wall or an opening is fitted to, give the part its `body` in the board file from its drawing. It is checked for shared space and for nearness as every object is: a socket that stands in a wall is an interference.',
	'- Every step has `name` and `do`. The first step of an object makes its body.',
	'',
	'Steps that make a solid join it to the body by `mode`: `add` (the default), `cut` (take it out), or `keep` (keep what both hold). A `hole` is always taken out and has no `mode`; use it for every screw hole, since it begins cleanly on the face it starts on. `copies` makes the solid again: at each offset of a list, `[[10, 0, 0], [20, 0, 0]]`; in a row, `{ "count": 4, "step": [10, 0, 0] }`; or in a ring, `{ "count": 12, "around": "z", "at": [0, 0, 0] }`, turned evenly about the line through `at` along `around` (a whole turn, or `"angle": 90`); or as a mirror shows it, `{ "mirror": "x", "at": [0, 0, 0] }` (the mirror stands at `at` and looks along `x`, so `x` is what changes), and with `["x", "y"]` every copy two mirrors make together, so one post in a corner becomes four. A face of a copy is named as the face of the first that it is the image of. `count` is all the solids, the first with them.',
	'',
	'| `do` | Fields | Its faces |',
	'| --- | --- | --- |',
	'| `box` | `from`, `to`: opposite corners | `-x`, `+x`, `-y`, `+y`, `-z`, `+z` |',
	'| `cylinder` | `from`, `to`: the ends of its axis; `radius` | `side`, `from`, `to` |',
	'| `cone` | `from`, `to`; `radius`: `[at from, at to]` | `side`, `from`, `to` |',
	'| `sphere` | `center`, `radius` | `face` |',
	'| `torus` | `center`, `axis`, `radius` (the ring), `tube` | `face` |',
	'| `extrude` | `plane`, `at`, `profile`, `span`: `[a, b]`, two distances from the plane along its normal | `start` (at the lesser distance), `end`, the profile\'s sides |',
	'| `revolve` | `plane`, `at`, `profile`, `axis`: `u` or `v`, `angle` (360 by default) | the profile\'s sides; `start`, `end` when less than 360 |',
	'| `hole` | `from`: where it begins on the body; `to`: its bottom; `radius`; and may have `"through": true`, `"sink": { "radius": 4.5 }` (a cone for a countersunk head, 90 degrees unless `"angle"`), or `"counterbore": { "radius": 4, "depth": 3 }` | `side`, `floor`, `sink`, `counterbore`, `shoulder` |',
	'',
	'- `plane` is `xy` (the profile\'s `u` is `x`, its `v` is `y`, the normal is `z`), `yz` (`u` = `y`, `v` = `z`, normal `x`), `zx` (`u` = `z`, `v` = `x`, normal `y`), or `{ "normal": [..], "right": [..] }`. `at` is the point where the profile\'s own origin lies.',
	'- `plane` may also be `{ "on": "body.+z" }`, the plane of a flat face, wherever the steps before put it: its normal points out of the body, so `span` `[0, 5]` builds out of the face and `[-5, 0]` cuts into it, and `at` is a point straight over or under the profile\'s origin. Its `u` is `x` laid into the face, or `y` on a face that looks along `x`, unless `"right": [..]`, written beside `on`, gives it; `v` is the normal crossed with `u`. Prefer it for what stands on or goes into a face: it stays there when sizes change.',
	'- `profile` is one closed outline: `{ "rect": [w, h] }`, `{ "circle": r }`, `{ "slot": [length, width] }` (round ends, long in `u`; the length is over the round ends), `{ "polygon": [[u, v], ...] }`, `{ "regular": 6, "across": 5 }` (equal sides, measured from side to side as a nut is, or with `"radius"` to a corner; its first side is the lowest and lies along `u`, so a hexagon has a corner at each end of `u`), or `{ "path": [[u, v], [u, v], { "through": [u, v], "to": [u, v] }, ...] }` (lines to points, and arcs of a circle through one point to another; closed by a line back to its first point). `center` moves a profile and `round` rounds the corners of a `rect`, a `polygon`, or a `regular`; a `path` has neither. Its sides are `side.1`, `side.2`, ... in the order given (a `rect`: `-v`, `+u`, `+v`, `-u`), rounded corners `corner.1`, ..., and a circle\'s is `side`.',
	'',
	'Steps that change the body: `fillet` (`edges`, `radius`), `chamfer` (`edges`, `distance` back on each face), and `shell` (`wall`, and `open`: the faces taken away).',
	'',
	'- A face is named `step.face`: `body.+z`, `usb.side.2`. A name also means every face whose name continues it after a dot: `usb.side` is every side of `usb`, `usb` every face that step made. The faces of a copy are `post#2.side`; `post.side` means the side of every copy. The faces a `fillet` or a `chamfer` makes have the step\'s name alone. Inside a `shell`, a face is `inside` and then the face it is the inside of, `hollow.inside.body.-z` (the floor), and the face around the opening is `hollow.rim`. A face cut into pieces keeps its name on each piece. Where a step lays a face into the plane of a face that was there, the two are one face with both names: an arm flush with the end of a ring makes one face that is `arm.+y` and `ring.to`, and the edges around it are those of the whole face.',
	'- `edges` is one choice or a list of choices: `{ "between": ["a", "b"] }` (where faces `a` meet faces `b`), `{ "around": "a" }`, `{ "along": "z" }` (straight edges parallel to an axis, of the whole body or `"of": "a"`), `{ "near": [x, y, z] }` (the one edge nearest a point). Each side of `between` is one name, which may mean many faces. When a rounding is refused, the error names the edges the kernel refuses (the first four of them), by their faces and a point, and says whether a smaller radius would build there; leave those out or shape them another way. A rounding covers the edges chosen and stops where they stop: to carry it round corners that are already rounded, choose `around` the face.',
	'- Steps run in order, and a later step names faces of earlier ones. Round the outside before a `shell` so that the wall follows the rounding, and keep every rounding it follows larger than the wall.',
	'- Change a world by changing its steps in place. Keep the names of steps: other steps and the user\'s selection name them.',
	'',
	'After every change, build the world, and look at it before you say it is done. These commands need no window of BaseHalf, and paths are taken from the folder you run them in:',
	'',
	'- `basehalf --world \'{"check": "enclosure.world.json"}\'` prints a report as JSON and exits with 0 only when every step built, every body is one closed solid in one piece (`pieces`), and no two objects share space. Each object lists its steps as `built`, `failed` with an `error` in words, or `not tried` (the steps after one that failed), with its `volume` in cubic millimetres, `area`, `box`, and count of `faces`. `interferences` lists each pair of objects whose bodies share space, with the `volume` they share (true to a thousandth of itself): two things do not hold the same space, so cut what sits inside another out of it. An error of the file itself comes as `errors`, each with `path`, `line`, and `message`. With `"near": 0.3` it also lists as `near` the pairs of objects that share no space and come nearer than that, with their `distance`: a pair is one number, and parts that touch anywhere are 0 apart. To measure a gap you meant, name the two things: `"gaps": [["pcb.J1", "base.usb"], ["lid", "pin"]]` gives the least `distance` between each two and the points `from` and `to` it lies between; a name is an object, or an object, a dot, and a face name (`base.usb` is every face the step `usb` made in `base`), and the two may be faces of one object, as the two sides of a wall are. With `"thin": 1.2` each object\'s walls thinner than that are listed in `thin`, the thinnest first: the two faces a wall lies `between`, its `thickness`, and the point `at` its middle; ask it before a part is printed or moulded, with the least wall the process makes (a pocket may leave a floor of a tenth of a millimetre in a body that is otherwise right). For parts that move, `"set": { "open": 60 }` builds the world as if the file gave that parameter this number (it goes with `picture` and `export` too, and the file is not changed), and `"vary": { "open": [0, 110], "steps": 12 }` builds it at 12 values from 0 to 110 and reports each as one of the `poses`, with whether it is `ok` there and what shares space: use it to see that a lid opens all the way. The poses are samples: where parts pass close, vary again over that part of the way with more steps. `set` and `vary` go together; both reach the parameters of the file that is checked, and not those of the files it uses, except a size from a `shared` file, which gets the number in every file of the world that shares that file: a product is tried at another size by `set` on its world. With `"faces": "shell"` that one object gets a `faceList`: each face with its `names`, its `kind`, a point `at` it, and the numbers of a plain surface where the object stands (a plane\'s `normal` out of the body; the `axis` and `radius` of a cylinder; `center` and `radius` of a sphere): use it when you are not sure what a face is called, and to work out what lies between two faces, such as the room a pin has in its hole.',
	'- `basehalf --world \'{"picture": "enclosure.world.json", "out": "enclosure.png"}\'` writes a picture to look at. `view` is `iso` (the default: from the front, the right, and above), `below` (the same from below), `front` (seen from `-y`), `back`, `left`, `right`, `top` (with `y` up the picture), or `bottom` (turned over, `y` down the picture); `size` is `[width, height]`. A bar at the lower right gives the scale in millimetres, and the axes at the lower left the directions. `"objects": ["lid"]` draws only those objects and `"hide": ["lid"]` all but those. `"section": { "y": 0 }` (`x`, `y`, or `z`) draws the world cut open at that plane, the part on the viewer\'s side taken away (for `iso` that is the greater `x`, the lesser `y`, the greater `z`) and the cut faces darker: use it to look inside. A world with a failed step is drawn as far as it built, and the space two objects share is drawn in red through whatever hides it.',
	'- `basehalf --world \'{"export": "enclosure.world.json", "out": "enclosure.step"}\'` writes the bodies for making them: `.step` is the exact solids, each object with its name and colour, for machining and for other programs; `.stl` is a mesh, for printing, every object in the one file; `.usda` is a USD scene of one coloured mesh for each object, for programs that show and render; `"tolerance": 0.01` makes a mesh finer than the usual 0.05 mm. `.dxf` with `"section": {"z": 1.5}` is the flat outline where that plane cuts the bodies, for cutting a sheet: lines, exact arcs, and a circle for each round hole, each object on a layer of its name, in millimetres (for `z` the file\'s directions are `x` and `y`; for `y`, `x` and `z`; for `x`, `y` and `z`); a round face cut at a slant leaves no arc and is refused. `"objects"` and `"hide"` choose what is written, as for a picture. `picture` and `export` print `{ "ok": true, "written": ... }`, or the report when the world is not right.',
	'',
	'When the user points at something in an open world, `.bh/cache/selection.yaml` has `selected: "world"` with the file\'s `path`, and for a selected face its `object`, `step`, `face`, and `point`, and `file` when the object is taken from another world file. "This hole" is that face, and `step` is the step to change, in `file` when there is one.'
];
