---
name: basehalf
description: "A folder that contains a hidden `.bh/` directory is a BaseHalf workspace. Before you read, write, move, or rename notes and files, check whether your working folder has `.bh/` (list hidden entries to see it), and use this skill if it does. Also use it when a Markdown note has an `upstream` list in its frontmatter, when asked what a file is for, what it builds on (upstream), or what uses it (downstream), and to make or change a 3D part or a circuit board, which are files whose names end in `.world.json` and `.board.json`. In such a workspace, also use it when a request does not say which file or text it is about, such as \"this\", \"here\", or \"improve it\": BaseHalf can record what the user selected."
metadata:
  version: "20"
---

# BaseHalf workspace

## Is this a BaseHalf workspace?

A folder is a BaseHalf workspace when it contains a `.bh/` directory. `.bh` is hidden, so list hidden entries to see it. Your working directory is usually the workspace folder. When it has no `.bh/` and a folder above it has one, that folder is the workspace folder. Every path in this skill is relative to the workspace folder.

If you find `.bh/`, follow this skill for everything you do in that folder, whether or not BaseHalf is running. If there is no `.bh/`, the folder has nothing of BaseHalf's to keep intact, and only what this skill says about a note's `upstream` list and about worlds and boards applies.

In a BaseHalf workspace the user arranges files and folders as cards on a canvas and connects them. Ordinary files are the content. BaseHalf keeps what it knows about each card in the files themselves and in `.bh/`.

Only BaseHalf makes `.bh/`, when it shows a folder as a canvas. Having this skill makes no folder a workspace. BaseHalf is a free and open-source desktop app, at https://basehalf.com; its source is at https://github.com/Pointa-Labs/basehalf.

## A card's badge

Every file and folder is a card. A card's badge is what the user recorded about it:

- **Description**: one line on what the item is for, under `description` in `.bh/mirror/<path>/badge.yaml`. `<path>` is the item's path relative to the workspace folder. Many cards have none.
- **Upstream**: the items whose content flows into this one. They are the context the user chose for it. Where the list is depends on the kind of item; see Relationships.
- **Downstream**: the items this one flows into. It is stored nowhere. Find it by searching, as Relationships describes.

The user can change a badge while you work. Read it from disk when you need it, and again before you rely on it later.

## What the user selected

BaseHalf records what the user selected last in this workspace, in `.bh/cache/selection.yaml`. When the user's request does not say which file, card, or text it is about, such as "this", "here", or "improve it", it is about what they selected. When the request names something else, the request wins.

The file exists only while BaseHalf is open with this workspace and the user shares the selection, which a setting of BaseHalf turns off. When there is no file, you cannot know what the user selected: ask what they mean. The file changes whenever the user selects something else, also while you work. Read it again before you rely on it later. Never write it. Its fields:

- `selected` says what the user selected:
  - `folder`: nothing, on the canvas of the folder at `path`;
  - `card`: the file or folder at `path`. It is the selected card, the note the user is editing with no text selected, or the card open in Card Detail;
  - `cards`: two or more cards, listed under `paths`;
  - `text`: text in the note at `path`, on lines `first_line` to `last_line` of the file, counted from 1 with the frontmatter. `text` is the selected text as the note shows it, without Markdown marks. `text_is_cut: true` means the selection was longer and the text is cut; the lines are complete.
  - `text` in a PDF or a book: `path` is the PDF or the book. A PDF's text is on pages `first_page` to `last_page`, counted from 1. A book's text begins in the chapter of its contents named by `chapter`, which is missing when the book names none there. `text` is the text as BaseHalf's reader shows it.
  - `committed: true` on `text`: the user selected it in the earlier version of the file, while comparing the two. `first_line` and `last_line` are lines of that version in git, not of the file now.
  - `comment`: the comment whose note, or the highlight whose tools, the user has open in the PDF, the book, or the note at `path`. `comment` is its id in that file's comments, `quote` its passage (missing for a comment on a place of a page), and `text` its words (empty for a highlight).
- Paths are relative to the workspace folder and use forward slashes. The workspace folder itself is `.`.

## Where you are

Ordinary files are the content. The hidden `.bh/` folder holds BaseHalf project metadata:
- canvas layout;
- reading aids;
- each card's one-line `description`, in `.bh/mirror/<path>/badge.yaml`;
- upstream lists BaseHalf keeps, in `.bh/mirror/<path>/upstream.yaml`;
- each draft's prompt and settings, in `.bh/mirror/<path>/generation.yaml`, and what made a generated file, in `made.yaml`.

Read a node's `description` when you need to know what the user says it is for. Never delete or regenerate `.bh/`. Edit it only when the user asks.

## Relationships

`A → B` means A's context flows into B. The downstream file lists its upstream paths:
- a Markdown note, under the `upstream` key of its frontmatter;
- any other node, in `.bh/mirror/<path>/upstream.yaml`. A note with no `upstream` key may have its list there too: then edit that list, not the note.

Each entry is relative to the workspace folder, uses forward slashes, has no `./` and no leading `/`, and names a folder without a trailing slash. Quote entries that YAML would read as numbers or booleans. For example:

```yaml
---
upstream:
  - courses/linear-algebra/overview.md
  - sources/strang.pdf
---
```

To find what flows out of X, search for X's path in the `upstream` entries of Markdown files and in `.bh/mirror/**/upstream.yaml`. `.bh` is hidden, so search it explicitly. Markdown links never create relationships.

## Preserving relationships

- When you rewrite or restructure a file, edit it in place and keep its frontmatter, including the upstream list, unchanged. Never delete and recreate it.
- You can move and rename files and folders with ordinary tools. BaseHalf recognizes the item at its new path, by its content, and moves what it keeps for it under `.bh/`.
- Entries name items by path, so an entry that names the old path of a moved item is broken until it is updated. BaseHalf updates them when it sees the move. You can update them yourself too.
- Never move, rename, or delete anything under `.bh/`. BaseHalf does that itself.
- Moving keeps a relationship; it does not change one.
- When the user asks you to create a note from other files, list those files under the new note's `upstream`. Otherwise add or remove entries only when the user asks.
- An older "BaseHalf workspace" section in `CLAUDE.md` or `AGENTS.md` that mentions `current_focus.yaml`, `references`, or `referenced_by` is out of date. Follow this instruction instead.

## Canvas workflows

- Before any canvas workflow, run `basehalf --list-capabilities`. Its JSON is the only authority for the model catalog, templates, and operations.
- A generation card is an image, a video, or a sound file; a draft is one whose file does not exist yet. Write `prompt`, `provider`, `model`, `mode`, and `params` in a draft's `.bh/mirror/<path>/generation.yaml` to make or change a draft; never write `made.yaml`. A generated file keeps the inputs that made it: leave its `upstream.yaml` alone. A draft's inputs are the entries of its `upstream.yaml`, in order, and every one is sent: when its mode cannot use them all, the first mode that can is used. Mention an input in a prompt as `@[<entry>]`. The user renames, moves, or deletes a draft on the canvas.
- Choose `provider`, `model`, `mode`, and `params` from `host.modelCatalog`: a model of the card's kind, one of its modes, and values its parameters accept; a parameter left out takes its default. A provider that is not set up there runs once the user sets it up in Providers.
- Use `basehalf --generate <workspace-relative path>` to generate a draft. For a generated file it makes a new draft from what made it and generates that. It prints the path of every card that generates, refuses values and inputs the model cannot use, and does not wait for the files.
- Use `basehalf --run-operation '<json>'` only for operations that discovery returned.
- A generation continues after the session closes.
- These commands work only inside Agent Area terminals.

## An image or a sound you make yourself

When you make an image or a sound with a tool of your own, such as your own image generation, put the file in the folder of the canvas the user works on, where it is a card. That folder is the one `.bh/cache/selection.yaml` names: the folder at `path` when `selected` is `folder`, and otherwise the folder that holds the selected card, cards, or note. When there is no record, ask the user which folder.

## Files inside a note

A picture, a video, a sound, or any other file put into a note is content. It is in `.bh/attachments/<folder>/`, one folder per note, and the note links it relative to itself, as `![photo.png](../.bh/attachments/7k3f9q2m1x/photo.png)` from a note one folder down.

- To put a file into a note when the user asks, an image or a sound you make for the note too, copy it into the folder that the note's other links into `.bh/attachments/` use. When there is none, make a new folder of 10 random lowercase letters and digits in the `.bh/attachments/` of the nearest folder at or above the note that has `.bh/` or `.git`. Never overwrite a file there: give a taken name a number, as `photo 2.png`.
- Link it relative to the note, with every space and every ASCII punctuation mark other than `-`, `.`, `_`, `~`, and `/` written as `%XX`: `my%20photo%20%281%29.png`.
- To take a file out of a note, remove its link. Never move, rename, or delete anything under `.bh/`.
- When you move a note into a folder of another depth, give its links into `.bh/attachments/` the `../` its new place needs.
- A selected file under `.bh/attachments/` belongs to the note whose links name its folder.

## The formats a note keeps

A note is Markdown. Where Markdown has no syntax for a format, the note holds a small HTML tag. BaseHalf's editor edits a block when its tags are spelled exactly as below, and keeps any other spelling as written: shown, but not edited there. Write these spellings, and keep them as they are when you edit around them.

- Underline: `<u>underlined words</u>`.
- A color of the text, of the background behind it, or of both, `color:` first: `<span style="color:#e8706b;">red words</span>`, `<span style="background-color:#4a401d;">words on yellow</span>`, `<span style="color:#e8706b;background-color:#4a401d;">both</span>`. The nine colors, each as text and as background: gray `#9b9a97` and `#3f3e3b`, brown `#ba8e78` and `#4f3a30`, red `#e8706b` and `#692b2b`, orange `#dc8434` and `#583b1f`, yellow `#d5ae38` and `#4a401d`, green `#5cad83` and `#24443a`, blue `#4ba3dc` and `#1f4157`, purple `#a882e4` and `#45306a`, pink `#e36aaf` and `#62294b`.
- The width of a picture: `<img alt="Diagram" src="diagram.png" width="320">`.
- A caption: `<figure><img alt="Photo" src="photo.png"><figcaption>A caption</figcaption></figure>`.
- A video and a sound: `<video src="clip.mp4" controls></video>` and `<audio src="talk.mp3" controls></audio>`.
- A link to a file whose name has a space: `[my file](my%20file.md)`.

A toggle, a blank line after its summary and before its end; `<details open>` for one that shows open:

```
<details>
<summary>Title</summary>

The blocks it holds.

</details>
```

## Comments

A PDF, a book, or a note can have comments, in `.bh/mirror/<path>/comments.yaml`, where `<path>` is the file's path relative to the workspace folder. An entry with `text` is a comment: words about a passage, shown under a yellow wavy line. An entry without `text` and `replies` is a highlight of a PDF or a book: a passage in a `color`. A passage can have both, as two entries. The file is never changed by them. BaseHalf shows a change of `comments.yaml` at once. Keep it YAML:

```yaml
comments:
  - id: "h3n6s0dx"
    page: 3
    quote: "the passage, as the reader shows it"
    color: "blue"
  - id: "m4k2p9wq"
    page: 3
    quote: "the passage, as the reader shows it"
    text: "the user's words"
    replies:
      - text: "your answer"
        by: "Claude Code"
        at: "2026-11-16T09:24:40Z"
```

- `quote` is the passage, copied exactly from the text as BaseHalf's reader shows it: a PDF's text, a book's text, or a note's text without its Markdown marks. Runs of white space count as one space. Quote enough words that the passage is found once.
- `page`, in a PDF: the page the passage begins on, counted from 1 in the file, not the number printed on the page. `chapter`, in a book: the entry of its contents that the passage begins in, when you know it.
- `before` and `after`, which you may leave out: a few words just before and after the passage, which tell apart a quote that the text holds more than once.
- `place: [x, y]` in place of `quote`: a comment on a place of a PDF's page, as fractions of the page's width and height from its top left corner. A comment with `page` and neither `quote` nor `place` stands at the top right of its page.
- `color`, on a highlight: `yellow` when it is missing, `green`, `blue`, `pink`, or `purple`. A comment has no color.
- `by`: who wrote a comment or a reply when it is not the user. Set it to your own name on everything you write. `at`: when, in ISO 8601 and UTC.
- To add a comment, append it to `comments`. To answer one, append to its `replies`; to answer about a highlight, add a comment with its `quote`. Leave `id` out, or make one of eight lowercase letters and digits that the file does not hold. Change or delete the user's highlights, comments, and replies only when the user asks.

## Worlds: 3D parts

A file whose name ends in `.world.json` is a world: a card that shows a 3D model and opens into it. The file is a list of steps, and BaseHalf's engine builds exact solids from them. To make or change a shape, write this file; the card and the open world follow the file. Lengths are millimetres and angles degrees. `x` is to the right, `y` away from the viewer, `z` up.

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
          "profile": { "slot": [9, 3.4] }, "span": [0, 12] },
        { "name": "feet", "do": "fillet", "edges": { "between": ["post.side", "hollow.inside.body.-z"] }, "radius": 1 }
      ]
    }
  ]
}
```

- The file is JSON; comments and a comma after the last entry are read. Any number may be an expression in a string: parameters, `+ - * /`, parentheses, `min`, `max`, `abs`, `sqrt`, `sin`, `cos`, `tan` (of degrees), `pi`. The name of a parameter is letters, digits, and `_`, and a parameter may use the parameters named before it. Use a parameter for a size that several steps share.
- A size that several files share is written in one of them: `"shared": ["sizes.world.json"]` at the top of a world file or a board file makes the `parameters` of the listed files parameters of this file too, known before its own. A path is from the folder of the file that names it. A listed file is a world file or a board file, and only its parameters are taken: keep the sizes a product's parts agree on (the board's width, a wall, a gap) in one world file with `parameters` and no objects, or let a part share the board file it is made for. A name is a parameter once: the same name in this file and a shared one, or in two shared files, is an error.
- An object has `name` and `steps`, and may have `color` (`#rrggbb`; a light colour shows the edges in a picture), `rotate` (degrees about `x`, then `y`, then `z`, about the origin, each counter to the clock seen from the axis's own end), `at` (where it is moved to after it is turned), and `density` (what a cubic centimetre of it weighs, in grams: 1.24 for a printed part, 2.7 for aluminium, 7.85 for steel; the report then gives the object its `mass` in grams and the world its `mass`: the `grams` together, the `centre` of the mass, and the objects that are `unweighed`). A part that swings has `"turn": { "around": "x", "at": [0, 35, 30], "angle": "open" }` after them: a turn about the line through `at`, its hinge, counter to the clock seen from the axis's own end as every turn is (so `"-x"` or a negative angle turns the other way), by an angle that is best a parameter. A positive angle about `x` takes `+y` towards `+z`, about `y` takes `+z` towards `+x`, and about `z` takes `+x` towards `+y`: a lid hinged along its back edge, at the greater `y`, opens upwards with `"around": "-x"`, and one hinged along its front edge with `"around": "x"`. An object taken from a file or a board takes `at`, `rotate`, `turn`, and `color` as one with steps does. Names are letters, digits, `-`, and `_`; an object's name is unique in the file, a step's in its object.
- An object has `steps`, or it is an object of another world file: `{ "name": "lid", "file": "lid.world.json", "at": [0, 0, 0.2] }`, with `"object"` when that file has several. `file` is a path from the folder of the file that names it. Make each part in a file of its own, and a world that places the parts; the faces of a part keep the names they have in its file. An object is one thing: a body in several pieces that do not touch is not right, so things that are apart are objects of their own.
- An object may also be a circuit board (see Boards): `{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 4.6] }`. Its body is the board as a solid in the board's own directions: the outline from `z = 0`, its bottom, to its thickness; its holes that carry no copper cut through; and each part that has a `height` as a block of that height on its side of the board, so give a `height` to the parts that matter for the fit. Its faces are named `board.start` (the bottom), `board.end` (the top), `board.side`; a hole by its name (`m1.side`); a part by its name (`J1.end` is its top). A part's block is the place its footprint takes, pads and all, which is often wider than the part's own body and says nothing of what reaches beyond the pads; for a part that a wall or an opening is fitted to, give the part its `body` in the board file from its drawing. Each pad with a hole of a part that is placed has a lead under the board, on the side away from the part: as wide as the hole and 1.5 mm long, the most the soldering standard IPC J-STD-001 lets a lead stand out on a board of class 3. So what lies under a board, a battery or the floor of a case, is checked against the leads. A lead that is not cut, as the tail of a pin header, is longer: give the part `"leads": 3` in the board file from its drawing (the tail's length less the board's thickness), or `"leads": 0` for none. A part's leads are the step `J2-leads` (`J2-leads.end` the ends of its leads, `J2-leads#2` the second lead). It is checked for shared space and for nearness as every object is: a socket that stands in a wall is an interference. Where a board shares space with another object or touches it, the report names what of the board does, after its name and a dot: a part (`pcb.J2`), the leads of a part (`pcb.J2-leads`), or the board itself (`pcb.board`), each with the `volume` it shares, in `interferences`, in `limits`, and in `least`; such a name is one `gaps` takes.
- Every step has `name` and `do`. The first step of an object makes its body.

Steps that make a solid join it to the body by `mode`: `add` (the default), `cut` (take it out), or `keep` (keep what both hold). A `hole` is always taken out and has no `mode`; use it for every screw hole, since it begins cleanly on the face it starts on. `copies` makes the solid again: at each offset of a list, `[[10, 0, 0], [20, 0, 0]]`; in a row, `{ "count": 4, "step": [10, 0, 0] }`; or in a ring, `{ "count": 12, "around": "z", "at": [0, 0, 0] }`, turned evenly about the line through `at` along `around` (a whole turn, or `"angle": 90`); or as a mirror shows it, `{ "mirror": "x", "at": [0, 0, 0] }` (the mirror stands at `at` and looks along `x`, so `x` is what changes), and with `["x", "y"]` every copy two mirrors make together, so one post in a corner becomes four. A face of a copy is named as the face of the first that it is the image of. `count` is all the solids, the first with them.

| `do` | Fields | Its faces |
| --- | --- | --- |
| `box` | `from`, `to`: opposite corners | `-x`, `+x`, `-y`, `+y`, `-z`, `+z` |
| `cylinder` | `from`, `to`: the ends of its axis; `radius` | `side`, `from`, `to` |
| `cone` | `from`, `to`; `radius`: `[at from, at to]` | `side`, `from`, `to` |
| `sphere` | `center`, `radius` | `face` |
| `torus` | `center`, `axis`, `radius` (the ring), `tube` | `face` |
| `extrude` | `plane`, `at`, `profile`, `span`: `[a, b]`, two distances from the plane along its normal | `start` (at the lesser distance), `end`, the profile's sides |
| `revolve` | `plane`, `at`, `profile`, `axis`: `u` or `v`, `angle` (360 by default) | the profile's sides; `start`, `end` when less than 360 |
| `hole` | `from`: where it begins on the body; `to`: its bottom; `radius`; and may have `"through": true`, `"sink": { "radius": 4.5 }` (a cone for a countersunk head, 90 degrees unless `"angle"`), or `"counterbore": { "radius": 4, "depth": 3 }` | `side`, `floor`, `sink`, `counterbore`, `shoulder` |

- `plane` is `xy` (the profile's `u` is `x`, its `v` is `y`, the normal is `z`), `yz` (`u` = `y`, `v` = `z`, normal `x`), `zx` (`u` = `z`, `v` = `x`, normal `y`), or `{ "normal": [..], "right": [..] }`. `at` is the point where the profile's own origin lies.
- `plane` may also be `{ "on": "body.+z" }`, the plane of a flat face, wherever the steps before put it: its normal points out of the body, so `span` `[0, 5]` builds out of the face and `[-5, 0]` cuts into it, and `at` is a point straight over or under the profile's origin. Its `u` is `x` laid into the face, or `y` on a face that looks along `x`, unless `"right": [..]`, written beside `on`, gives it; `v` is the normal crossed with `u`. Prefer it for what stands on or goes into a face: it stays there when sizes change.
- `profile` is one closed outline: `{ "rect": [w, h] }`, `{ "circle": r }`, `{ "slot": [length, width] }` (round ends, long in `u`; the length is over the round ends), `{ "polygon": [[u, v], ...] }`, `{ "regular": 6, "across": 5 }` (equal sides, measured from side to side as a nut is, or with `"radius"` to a corner; its first side is the lowest and lies along `u`, so a hexagon has a corner at each end of `u`), or `{ "path": [[u, v], [u, v], { "through": [u, v], "to": [u, v] }, ...] }` (lines to points, and arcs of a circle through one point to another; closed by a line back to its first point). `center` moves a profile and `round` rounds the corners of a `rect`, a `polygon`, or a `regular`; a `path` has neither. Its sides are `side.1`, `side.2`, ... in the order given (a `rect`: `-v`, `+u`, `+v`, `-u`), rounded corners `corner.1`, ..., and a circle's is `side`.

Steps that change the body: `fillet` (`edges`, `radius`), `chamfer` (`edges`, `distance` back on each face), and `shell` (`wall`, and `open`: the faces taken away).

- A face is named `step.face`: `body.+z`, `usb.side.2`. A name also means every face whose name continues it after a dot: `usb.side` is every side of `usb`, `usb` every face that step made. The faces of a copy are `post#2.side`; `post.side` means the side of every copy. The faces a `fillet` or a `chamfer` makes have the step's name alone. Inside a `shell`, a face is `inside` and then the face it is the inside of, `hollow.inside.body.-z` (the floor), and the face around the opening is `hollow.rim`. A face cut into pieces keeps its name on each piece. Where a step lays a face into the plane of a face that was there, the two are one face with both names: an arm flush with the end of a ring makes one face that is `arm.+y` and `ring.to`, and the edges around it are those of the whole face.
- `edges` is one choice or a list of choices: `{ "between": ["a", "b"] }` (where faces `a` meet faces `b`), `{ "around": "a" }`, `{ "along": "z" }` (straight edges parallel to an axis, of the whole body or `"of": "a"`), `{ "near": [x, y, z] }` (the one edge nearest a point). Each side of `between` is one name, which may mean many faces. When a rounding is refused, the error names the edges the kernel refuses (the first four of them), by their faces and a point, and says whether a smaller radius would build there; leave those out or shape them another way. A rounding covers the edges chosen and stops where they stop: to carry it round corners that are already rounded, choose `around` the face.
- Steps run in order, and a later step names faces of earlier ones. Round the outside before a `shell` so that the wall follows the rounding, and keep every rounding it follows larger than the wall.
- Change a world by changing its steps in place. Keep the names of steps: other steps and the user's selection name them.

After every change, build the world, and look at it before you say it is done. These commands need no window of BaseHalf, and paths are taken from the folder you run them in:

- `basehalf --world '{"check": "enclosure.world.json"}'` prints a report as JSON and exits with 0 only when every step built, every body is one closed solid in one piece (`pieces`), and no two objects share space. Each object lists its steps as `built`, `failed` with an `error` in words, or `not tried` (the steps after one that failed), with its `volume` in cubic millimetres, `area`, `box`, and count of `faces`. `interferences` lists each pair of objects whose bodies share space, with the `volume` they share (true to a thousandth of itself): two things do not hold the same space, so cut what sits inside another out of it. An error of the file itself comes as `errors`, each with `path`, `line`, and `message`. With `"near": 0.3` it also lists as `near` the pairs of objects that share no space and come nearer than that, with their `distance`: a pair is one number, and parts that touch anywhere are 0 apart. To measure a gap you meant, name the two things: `"gaps": [["pcb.J1", "base.usb"], ["lid", "pin"]]` gives the least `distance` between each two and the points `from` and `to` it lies between; a name is an object, or an object, a dot, and a face name (`base.usb` is every face the step `usb` made in `base`), and the two may be faces of one object, as the two sides of a wall are. A name reaches every face that has it among its names, and a face that two steps made together has the names of both: so `base.stop` also reaches a face of another step that a face of the stop lies flush with, and its gap may be 0 where you meant the stop alone. To name one face, write its whole name, as `base.stop.side.3`, from the `faceList` that `"faces": "base"` gives (below), which shows each face with all its names. With `"thin": 1.2` the report has `thin`, one list at its top and not under each object: each wall thinner than that, the thinnest of each object first, with the `object` it is of, the two faces it lies `between`, its `thickness`, and the point `at` its middle. At most 20 walls of an object are listed; where it has more, the first of them has `thinWalls`, how many it has in all. Ask it before a part is printed or moulded, with the least wall the process makes (a pocket may leave a floor of a tenth of a millimetre in a body that is otherwise right). For parts that move, `"set": { "open": 60 }` builds the world as if the file gave that parameter this number (it goes with `picture` and `export` too, and the file is not changed), and `"vary": { "open": [0, 110], "steps": 12 }` builds it at 12 values from 0 to 110 and reports each as one of the `poses`, with whether it is `ok` there and what shares space: use it to see that a lid opens all the way. Between the poses the check works out the rest of the way, for every two objects that move to each other, whether or not you name them: a part that passes through another between two poses that are both ok is found, with its two `limits` and in `least` where the two first touch, and the world is then not ok. Where the world stops being ok, or is ok again, `limits` gives each place: `okUntil`, the last value at which it is still ok, or `okFrom`, the first at which it is ok again, with what is wrong just past it, the two objects that come to share space (`interferences`, found where they touch) or the steps `failed` there. So to ask how far a lid opens before it touches the stop, vary it past the stop and read `okUntil`. To ask how near it passes the plug, name the pair in `gaps`, or give `near`: `least` gives each pair's least `distance` along the whole way, the value it is least at, and the two points `from` and `to`. Of a pair that nobody named, the report tells nothing but a pass. `refined` says how finely those values are found, `within` (by default the largest power of ten that is at most a thousandth of the range: 0.01 for 0 to 90 degrees; ask finer with `"within": 0.001` in `vary`), and in how many `builds`. The work between the poses takes at most 400 builds, and measures the pairs that nobody named at most 1,000 times at the poses (90 pairs at 11 poses); where `refined` has `unrefined` (places left when the builds were spent) or `unsearched` (pairs that move that were not measured), the check did not search the whole way: name the pairs that matter in `gaps`, which are always measured, or give fewer poses or a coarser `within`. A pass is found where the poses show the two coming near, so give `vary` enough steps that each place where parts come near is the nearest at some pose. `set` and `vary` go together; both reach the parameters of the file that is checked, and not those of the files it uses, except a size from a `shared` file, which gets the number in every file of the world that shares that file: a product is tried at another size by `set` on its world. With `"faces": "shell"` that one object gets a `faceList`: each face with its `names`, its `kind`, a point `at` it, and the numbers of a plain surface where the object stands (a plane's `normal` out of the body; the `axis` and `radius` of a cylinder; `center` and `radius` of a sphere): use it when you are not sure what a face is called, and to work out what lies between two faces, such as the room a pin has in its hole.
- `basehalf --world '{"picture": "enclosure.world.json", "out": "enclosure.png"}'` writes a picture to look at. `view` is `iso` (the default: from the front, the right, and above), `below` (the same from below), `front` (seen from `-y`), `back`, `left`, `right`, `top` (with `y` up the picture), or `bottom` (turned over, `y` down the picture); `size` is `[width, height]`. A bar at the lower right gives the scale in millimetres, and the axes at the lower left the directions. `"objects": ["lid"]` draws only those objects and `"hide": ["lid"]` all but those. `"section": { "y": 0 }` (`x`, `y`, or `z`) draws the world cut open at that plane, the part on the viewer's side taken away (for `iso` that is the greater `x`, the lesser `y`, the greater `z`) and the cut faces darker: use it to look inside. A world with a failed step is drawn as far as it built, and the space two objects share is drawn in red through whatever hides it.
- `basehalf --world '{"export": "enclosure.world.json", "out": "enclosure.step"}'` writes the bodies for making them: `.step` is the exact solids, each object with its name and colour, for machining and for other programs; `.stl` is a mesh, for printing, every object in the one file; `.usda` is a USD scene of one coloured mesh for each object, for programs that show and render; `"tolerance": 0.01` makes a mesh finer than the usual 0.05 mm. `.dxf` with `"section": {"z": 1.5}` is the flat outline where that plane cuts the bodies, for cutting a sheet: lines, exact arcs, and a circle for each round hole, each object on a layer of its name, in millimetres (for `z` the file's directions are `x` and `y`; for `y`, `x` and `z`; for `x`, `y` and `z`); a round face cut at a slant leaves no arc and is refused. `"objects"` and `"hide"` choose what is written, as for a picture. `picture` and `export` print `{ "ok": true, "written": ... }`, or the report when the world is not right.

When the user points at something in an open world, `.bh/cache/selection.yaml` has `selected: "world"` with the file's `path`, and for a selected face its `object`, `step`, `face`, and `point`, and `file` when the object is taken from another world file. "This hole" is that face, and `step` is the step to change, in `file` when there is one.

## Boards: circuit boards

A file whose name ends in `.board.json` is a circuit board. It says what is on the board, where each part stands, and which pins are connected. It holds no trace: BaseHalf's engine draws the copper between the pins on two layers, checks what it drew, and writes the files a factory takes. To make or change a board, write this file. Lengths are millimetres and angles degrees; `x` is to the right and `y` away from the viewer, seen from the top.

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

- The file is JSON, read as a world file is: comments, a comma after the last entry, `parameters` with expressions, and `shared`, the files whose parameters it has too, so that the board and the parts around it take their sizes from one place.
- `outline` is one closed outline, as the profile of a world: `rect`, `circle` (its radius), `slot`, `polygon`, or `regular`, with `center` and `round`. It lies about the origin unless `center` says where: `"rect": [46, 30]` reaches from -23 to 23 and from -15 to 15. `thickness`, a field of its own beside `outline`, is 1.6 unless given.
- `rules`: `clearance` (the least gap between copper of two nets, 0.15 unless given), `width` (of a trace, 0.2), `via` (`[pad, drill]`, `[0.6, 0.3]`), `edge` (the least distance of copper from the board's edge and from a hole, 0.3), `holeGap` (the least gap between the walls of two drilled holes, 0.25: of vias, of pads, and holes without copper; two holes of one footprint are not held to it), and `silkWidth` (the least width of a line printed beside a part, 0.15, the least that factories print).
- The lines a footprint prints beside its part, its outline and its mark of pin 1, go into the factory's files and the KiCad board as a factory prints them: no thinner than `silkWidth`, and cut away where they would come nearer than 0.1 mm to a pad or a hole without copper, where the mask is open, or to the board's edge, or lie off the board. Nothing of this is yours to do or a finding; an outline may come out in pieces, as the sides of `soic8` between its pads do.
- `holes` go through the board and carry no copper: `name`, `at`, `diameter`.
- A part has `name`, `footprint`, and `at` (where the footprint's origin is), and may have `rotate` (counter to the clock seen from the top), `side` (`top` or `bottom`), `value` (what it is: `10uF`), `part` (the maker's number), `height`, `body`, `pins`, which names the numbers of its footprint's pads (`"VIN": 1`, or a list for a pin on several pads, `"GND": [3, 5, 21]`), `body` for a part with a `height` (the part's own body seen from the top, in the footprint's directions: `[5, 2.5]`, its width and depth about the footprint's origin, or `{ "size": [9, 7.3], "at": [0, 2.2] }` for one whose middle is elsewhere, as a connector that reaches over the board's edge; it is what stands in a world, and changes nothing of the board), and `"place": false` for a part nothing is put on, such as a pad to test at: it has its copper, gets no paste, and is in neither list of an export. A part on the bottom is its footprint mirrored from left to right, as it looks seen through the board from the top, and then turned by `rotate`.
- A `footprint` is a name the engine's library reads, with its size in the name: `0402`, `0603`, `0805`, `1206`, `sot23`, `sot23_5`, `sot223`, `soic8`, `tssop16`, `msop10`, `tqfp32` (the TQFP of 7 by 7 mm that the ATmega328P comes in), `lqfp48`, `sod123`, `qfn32`, `dip8`, `pinrow4`, `usbcmidmount`, and more of 106 families; a piece after `_` changes one size (`pinrow6_p2mm`, `pinrow6_rows2`), and pieces follow one another (`soic8_w9.1mm_pl1.9mm`), each setting a size the others do not: a piece that changes nothing beside the name's other pieces is refused, and the words say whether another piece sets the same size. In `tqfp` and `lqfp`, `w` or `h` alone sets both (`tqfp32_w7mm` is 7 by 7 mm), so give one of them, or both where they differ. The `footprint` command below says which pieces a name may change; what a piece measures is read from the pads it moves. Or it is the pads themselves: `{ "pads": [{ "pin": 1, "at": [-1, 0], "size": [1, 1.2] }, ...] }`, `size` being the width along `x` and the height along `y`, `round` the radius of the corners, and `drill` the diameter of a hole. Two pads may have one `pin`: they are one pin of the part, as the two legs on one side of a push button are, and the copper joins both. A name the library does not read, and a piece after `_` that changes nothing of the footprint, are errors of the file.
- A part that is no standard package (a USB-C socket, a switch, a module, an inductor) takes its pads from a KiCad footprint file, `.kicad_mod`, which BaseHalf reads and does not keep: get the file of the part from its maker, a library site, or KiCad's own library, keep it in the workspace (a folder `parts/` beside the board), and name it by its path from the board file's folder: `"footprint": "parts/usb_c.kicad_mod"`, or `{ "file": "parts/usb_c.kicad_mod", "overEdge": true }` for a part made to hang over the board's edge. Files of KiCad 5 to 10 are read. BaseHalf takes the pads with their numbers (`A1`, `EP`; pads of one number are one pin, and a pad without a number is in no net), the holes, the lines printed on the part's side, and the courtyard as the place the part takes. What a board here cannot hold is an error of the board file with the line of the footprint file: a hole away from the middle of its pad, copper on inner layers, a custom pad of several shapes or drawn with a width, an area that keeps copper out, copper that is no pad. Do not change a maker's file to get past one: choose another file of the part, or write the pads yourself. When the card or the view is open, a change of the file shows at once.
- A name gives pads, not a promise that they fit the part you buy. Before you connect a part, look at its footprint with the `footprint` command below: which pad has which number, where pin 1 is, how large the pads are and how far apart. Hold that against the land pattern and the pin numbers in the part's datasheet, and where they differ write the pads yourself. One package name has several widths: the narrow `soic8` is not the wide package of 8 pins that some chips come in.
- How the pads are numbered, seen from the top: a chip of two pads, a diode, and a light have pad 1 on the left. A package with two rows of pads (`soic8`, `tssop16`, `msop8`, `dip8`, `son8`) stands with its rows upright: pin 1 is the upper pad of the left row, and the numbers go down the left row and up the right, counter to the clock. A package with pads on four sides (`tqfp32`, `lqfp48`, `qfn32`) has pin 1 at the top of the left side, and the numbers go down the left side, along the bottom, up the right side, and along the top, counter to the clock. A row of pins (`pinrow4`, `jst3`) has pin 1 on the left. A header of two rows (`pinrow6_rows2`) is numbered across, as real headers and KiCad's are: pin 1 at the left of the lower row with its square pad, pin 2 above it, the odd pins along the lower row and the even along the upper. Turned by `"rotate": -90` it stands as pinouts print a header, pin 1 at the upper left, pin 2 to its right, pin 3 under pin 1: the programming header of an AVR is `pinrow6_rows2` turned so, with `"pins": { "MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6 }`. A footprint file numbers its pads as its file does.
- A pin of a chip on several pads, as the ground of an ATmega328P on pads 3, 5, and 21 of its TQFP and its supply on 4 and 6, is one name with a list: `"pins": { "GND": [3, 5, 21], "VCC": [4, 6] }`. It is one pin: a net that names `U1.GND`, or any number of the list, joins all of its pads, and a run knows it as the chip's ground. A pad you leave out of the list is a pin of its own, which `unconnected` lists.
- A light's cathode is the pad its footprint's printed lines mark, as in the example: whoever assembles or inspects a board reads that mark as the cathode. `0603` and most footprints of two pads mark pad 1, so give the cathode pad 1, `"pins": { "K": 1, "A": 2 }`; the library's `led0402`, `led0603`, `led0805`, and `led1206` mark pad 2, and on them the cathode is pad 2. The same holds for a diode.
- A net has `name` and `pins`, each pin written `PART.PIN` by its name or its number (`U1.VIN`, `R1.2`), and may have `width`. A pin is in one net at most; a net has two pins or more. `open` at the top lists the pins you leave without a connection on purpose; a pin of a net is not in it.
- `pours` are copper areas. A board of a product has a ground plane: `"pours": [{ "net": "GND", "side": "both" }]` at the top of the file pours `GND` on both sides, which is the usual. The engine fills, with copper of the net, what the other copper leaves: it keeps `clearance` from copper of other nets (0.5 mm unless given, and never less than the board's) and from holes and the board's edge, runs over the traces and vias of its own net, joins each pad of its net by spokes across a gap around the pad, four spokes where they have room and at least two, or none (`"thermal": { "gap": 0.5, "width": 0.5 }`, or `"thermal": false` to join the pads solid), takes away what is thinner than its `width` (0.25), and takes away every island that touches no copper of its net. `side` is `top`, `bottom`, or `both`; `outline`, a profile as the board's, pours only within it. Several pours on one side are poured in the order of the list, the later filling only what the earlier left: put a smaller pour of another net first and the ground plane after it. Nets are still routed as before: a pour adds copper and replaces no trace.
- Place the parts yourself, near what they connect to and clear of each other; the engine does not move them.

After every change, build the board and look at it. These commands need no window of BaseHalf:

- `basehalf --board '{"check": "main.board.json"}'` routes the board, prints a report, and exits with 0 only when the board is `ok`: every net is one piece of copper and the check has no finding. `connected` says it for each net, with the pins left apart for one that is not. Each of the `findings` has a `kind`, the `nets` or `parts` it is about, where it is (`at`), and a `message` with the distance measured and the distance asked. The kinds: `connected` (no copper joins the pins of a net), `clear` (copper of two nets, or copper and a pad of another net, touch or are nearer than `clearance`, or than a pour's own `clearance` for its copper), `wide` (a trace is narrower than its net asks), `inside` (copper is nearer than `edge` to the board's edge or to a hole, or outside the board, or two holes are nearer than `holeGap`), `parts` (two parts of one side stand in each other's place, or a part stands over the edge). Move parts apart, turn one, or widen the board, and check again.
- With pours the report has `pours`: each pour on each of its sides, with its `area` in square millimetres, its `islands`, the islands `removed` for touching no copper of the net, and `unreached`, the pads of its net that lie in it and that the pour does not join: a pad that has room for no spoke, or for one alone, which is not made, since a pad hangs on one spoke and KiCad's check asks two. Such a pad is no finding: its traces join it, as `connected` says. It is often a pin among the fine pins of a socket; where it matters that the plane reaches it, give it room, a smaller `gap`, or `"thermal": false`. Many islands, or a small area, are a plane cut up by traces: move a trace of the top to the bottom, or the parts apart, and check again. The picture draws a pour under the traces of its side, in that side's colour at half its strength.
- The report also says what is there, which does not change `ok`: `box`, the board as `[x1, y1, x2, y2]`; `places`, the box each part takes, which is what `parts` tests, so lay parts out by these numbers; and `unconnected`, the pins that no net names and `open` does not list. Read `unconnected` after every check: a pin there is one you forgot, one whose number you mistook, or one to put into `open`. `notes`, where there are some, names a light (`"model": "led"`) whose footprint marks its anode's pad and says which `pins` to give: the board is right, so it is no finding, but whoever solders it by the mark puts the light in the wrong way round.
- `basehalf --board '{"picture": "main.board.json", "out": "main.png"}'` writes a picture seen from the top: the copper of that side over the dimmer copper of the other, the place of each part as a thin outline, a light ring around the pad of pin 1, the pin's name or number on each pad that is large enough to hold it, the parts' names, and a scale bar. `"side": "bottom"` shows the board turned over; `"size": [1600, 1200]` sets the picture's width and height; `"region": [x1, y1, x2, y2]` pictures that part of the board at the full size, which is how the pins of small pads are read (a part's box from `places` is such a region); `"nets": true` writes each net's name on its copper. `picture` and `export` print `{ "ok": true, "written": ... }` for a board that is right, and the report with it for one that is not. The folder of `out` is made where it is not there; a file that cannot be written is said in `error`, and an answer with an `error` is never `ok`.
- `basehalf --board '{"export": "main.board.json", "out": "fab"}'` writes into the folder `fab`, only for a board that is `ok`: the Gerber files `F_Cu.gbr` and `B_Cu.gbr` (copper, the pours with it), `F_Mask.gbr` and `B_Mask.gbr`, `F_Paste.gbr` and `B_Paste.gbr`, `F_SilkScreen.gbr` and `B_SilkScreen.gbr`, and `Edge_Cuts.gbr`; the drill files `drill-L1-L2.drl` and, for holes without copper, `drill_npth.drl`; `parts.csv` (what to buy, each part with its value, its footprint by name, the name a footprint file gives its footprint, and its `part`); and `positions.csv` (where each part is put: `X`, `Y`, `Rotate`, `Side`). `Rotate` is the file's `rotate` from 0 up to 360, counter to the clock seen from the top, for a part on the bottom too.
- `basehalf --board '{"footprint": "soic8", "out": "soic8.png"}'` reads no board. It prints what the footprint is: each pad with its `pin`, `at`, and `size`, `pin1`, the `pitch`, `padBox` (the box around the pads), `place` (the box the part takes), `read`, the name as the library was given it, and `sizes`, the count of pins and what a piece after `_` may change, each with the value this name has. `standard` is there for a plain name whose pads are a published pattern, and says which. With `out` it writes a picture of the footprint alone with the pin on each pad. `{"footprint": {"pads": [...]}}` does the same for pads you wrote. `{"footprint": "parts/usb_c.kicad_mod"}` does it for a footprint file, from the folder the command runs in: with `name`, the name the file gives the footprint, and `left`, what the file has that BaseHalf does not take, such as paste or a mask of its own, with the lines. Look at a footprint file this way, and hold its pads, their numbers, and pin 1 against the drawing in the maker's datasheet, before you connect the part.
- `basehalf --board '{"export": "main.board.json", "out": "kicad/main.kicad_pcb"}'`, an `out` that ends in `.kicad_pcb`, writes the board as BaseHalf built it as a KiCad board, with `main.kicad_pro` beside it, which holds the board's rules for KiCad's own check: a net class for each width a net asks with its `width` (`Width 0.3 mm`), with those nets in it, and, for such a board, `main.kicad_dru` beside them, KiCad's rule that holds the traces of each class to its width, so that KiCad's router draws them so wide and its check finds one that is not. KiCad 8, 9, and 10 open it, and professional programs of boards import it. Use it when the board needs what BaseHalf does not do (more than two layers, a person's hand at the copper) or when the user wants to go on in such a program; its pours go with it as KiCad's zones, with BaseHalf's fill: it is written for a board that is not `ok` too, with the copper that was drawn, and KiCad shows the rest as connections to make. The names of the parts stand on the fabrication layer, which no factory takes. The board in that program is then the one to change; this file does not read it back.
- `basehalf --board '{"footprints": true}'` lists the families of footprints, each with an example name and the `pieces` a name may change after `_`, with the value the example has: a length is written with `mm` (`_w7mm`), a count bare (`_rows2`), a yes as the name alone.

When the user points at something on an open board, `.bh/cache/selection.yaml` has `selected: "board"` with the file's `path`, and for what is selected a `part` (the part's name), or a `net` and, for a pad, its `pin` (`U1.VIN`), with the `point` that was clicked in the board's millimetres. "This resistor" is that part, and "this trace" is that net.

### Running a board

A board with a microcontroller can be run: BaseHalf runs the firmware a compiler wrote in a model of the chip, against the circuit the nets make, and reports what the board did. Run it as you run a test, after every change of the firmware or of the nets. For that, parts say what they do with `model`; a part without one (a connector, a capacitor, a test point) is not in the circuit.

```json
{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "pins": { "VBUS": 1, "GND": 2 },
  "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
{ "name": "U2", "footprint": "dip8", "at": [3, 0], "value": "ATtiny85",
  "pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
  "model": { "is": "attiny85", "clock": 8000000, "firmware": "firmware/main.hex" } },
{ "name": "R3", "footprint": "0603", "at": [10, 6], "value": "1k", "model": "resistor" },
{ "name": "D1", "footprint": "0603", "at": [10, 3], "value": "red", "pins": { "K": 1, "A": 2 }, "model": "led" },
{ "name": "SW1", "footprint": "pinrow2", "at": [-3, -7], "model": "button" }
```

Every model, the pins it needs, what it takes, and the current it draws where you give none (each field is said below):

| `is` | Pins it needs | Fields | What it draws unless given |
| --- | --- | --- | --- |
| `supply` | those of `volts`, and the two of `cc` | `volts`, `ohms`, `amps`, `capacity`, `cc`, `ccDetects` | it gives current; `amps` is the most it gives |
| `regulator` | `VIN`, `GND`, `VOUT`, and the pin `enable` names | `volts`, `amps`, `dropout`, `quiescent`, `watts`, `junction`, `enable`, `enableVolts` | `quiescent`, 0.055 mA, while it gives |
| `resistor` | pads 1 and 2 | `ohms` (or its `value`), `watts` | what its ohms let through |
| `led` | `A`, `K` | `volts`, `amps` | what its curve lets through; `amps`, its most, is 20 mA |
| `button` | pads 1 and 2, or the two of `between` | `between` | 0.1 ohms while it is pressed |
| `atmega328p`, `attiny85` | `VCC`, `GND`, and the ports you name | `clock`, `firmware` | by its clock and its supply, below: 9.6 mA at 16 MHz and 5 V for an `atmega328p` |
| `i2c` | `SDA`, `SCL`, `VCC`, `GND` | `address`, `registers`, `amps` | 1 mA |
| `clock` | `OUT`, `VCC`, `GND` | `hertz`, `amps` | 1 mA |
| `reset` | `OUT`, `VCC`, `GND` | `seconds`, `amps` | 1 mA |
| `logic` | `VCC`, `GND`, and the ports of its netlist you name | `netlist`, `top`, `amps` | 1 mA |

- `amps` of `i2c`, `clock`, `reset`, and `logic` is the current the part draws from its supply, from its datasheet: `"model": { "is": "i2c", "address": 72, "amps": 0.0001 }` for a sensor that draws 0.1 mA. The 1 mA it draws where you give none is a round figure, which errs toward a battery that lasts less: on a board that draws some 5 mA, 1 mA for a sensor that draws 0.1 mA takes a fifth of the battery's hours.
- `supply` drives each pin named in `volts`: high for more than 0, low for 0. `regulator` (pins `VIN`, `GND`, `VOUT`, and `"volts": 3.3`, a number) drives `VOUT` high while `VIN` is high and `GND` low. `resistor` and `button` use pads 1 and 2: a resistor carries a level weakly to its other net, and a pressed button makes its two nets one. A button with four pads has two on each side of its switch, and which two are one side is in its drawing: `{ "is": "button", "between": [1, 3] }` names one pad of each side, and both pads of a side go into that side's net. `led` (pins `A`, `K`) is on while `A` reaches a high and `K` a low; on a board with a `supply`, while it carries 1 mA or more (below).
- The microcontrollers are `atmega328p` and `attiny85`, one on a board. Name the chip's pins in `pins` by the chip's own names (`VCC`, `GND`, `PB0`, `PD1`), from the pinout of its package in the datasheet; give `clock`, the frequency the chip runs at on the board (its crystal, its resonator, or its own oscillator), in hertz, and `firmware`, the path of an Intel HEX file from the board file's folder. The firmware runs at `clock` and nothing tells the run what it was built for: firmware built for another frequency (its `F_CPU`) runs with all of its timing scaled by the ratio, so firmware built for 16 MHz on a board of 8 MHz sends at half its baud (4807 for 9600), runs its I2C bus at half its speed, and blinks for twice as long. Build the firmware for the board's `clock`; the report's `serial` and `i2c` say the speeds they ran at. The chip runs only while its `VCC` reaches a high and its `GND` a low.
- BaseHalf never holds `pins` against a datasheet. A model follows the names you give: a regulator whose pad numbers for `VIN` and `VOUT` are swapped runs as if it were right, while its copper joins the supply to the regulator's output. Check every name in `pins` against the pinout in the part's datasheet yourself, as you check a footprint's pads.
- BaseHalf has no compiler. Build the firmware with one the machine has (`avr-gcc`, then `avr-objcopy -O ihex`), and if there is none, say so to the user. BaseHalf runs the `.hex` file.
- `basehalf --board '{"run": "main.board.json", "for": 2, "press": [{ "part": "SW1", "at": 0.5, "for": 0.1 }]}'` runs the board for `for` seconds of the chip's own time (1 unless given, 60 at most) and prints a report. `"firmware": "build/main.hex"` runs that file in place of the one the board names; `press` presses a button at a time for a time, in seconds; `"set": { "ldr": 200000 }` gives parameters of the board file other numbers for this run, as for a world, and every number written as an expression over them follows: this is how one file runs at two values of a sensor, or at the voltage of a battery near its end. `"ambient": 60` runs it in air of 60 °C, 25 unless given, for the heat a regulator takes. It draws no copper: whether the copper joins the nets is what `check` says.
- The report: `serial`, the text the chip's serial port sent with the pin and the speed; `lights`, for each LED the spans it was on in seconds and how many `times` it came on (a light faster than 50 times a second is given as `frequency` and `duty`); `nets`, for each net a pin of the chip or an output of logic drove how often it rose, with `frequency` and `duty` when the rises are even (a net that was driven and never rose has `"rises": 0`; a net that is not there was never driven). A `frequency` and its `duty` are both over the span from the first rise to the last, which the report gives as `from` and `to`: `"rises": 3, "frequency": 25, "duty": 0.5, "from": 0.000775, "to": 0.080778` is three blinks at 25 Hz in the first 80 ms, and nothing after. What the chip's own serial port and I2C and SPI hardware send is reported as bytes, in `serial`, `i2c`, and `spi`, and not as rises of their lines, which a run does not move bit by bit: the net of the serial output shows `"rises": 0` with a `note` that says how many bytes went out on it; `presses`, for each press whether a net changed its level at that moment (`"changed": false` is a button wired to the level its pin already has, or to nothing); and `findings`. With `"watch": ["LED", "U3.count"]` in the request the report has `watched`: each change of those nets and of those signals of logic (`PART.signal`, by the name the Verilog gives it), with its time to a millionth of a second: this is how a signal is seen over time. The time is the chip's own, so the same board, firmware, and request give the same report.
- The kinds of `findings`, each with `where` and the time `at` it was first so (0 for what is so before the run begins, as `no power` and `not on the bus`): `conflict` (two drivers hold a net to different levels), `floating` (the firmware reads an input that nothing drives and no pull-up holds; the serial receiver is on and its pin, `PD0`, is in no net or on a net nothing holds, so it takes noise for bytes; or a regulator's enable left open; a pin whose net leads off the board, through a connector or a test point, is driven from there and is not found so), `no power` (the chip's supply pins do not reach a high and a low, and nothing ran; or a part that needs power has none), `unknown` (a weak high and a weak low both reach a net; or an output of logic is not known where its value is taken), `no resistor` (an LED lit with nothing between two drivers), `unsettled` (logic that does not come to rest), `over rating` (a part asked for more than its rating), `dim` (a light too dim to be seen), `low supply` (a chip below the supply its clock needs), `no pull-down` (a CC pin of a USB-C receptacle without its resistor), which are said below, and on a bus `no pull-up`, `not on the bus`, and `same address`. The command exits with 0 only when the board ran and nothing was found.
- The report says what happened, not whether that is what was wanted: read it against what the product is to do.

A run of a board with a `supply` also works out its currents: in each state the run passes through (what the chip's pins, the logic, and the buttons do), the voltage of every net and the current of every part, at rest. This is how you see the faults that destroy a first board: a light without the right resistor, a pin asked for more than it gives, a regulator that burns, a battery that is empty in an hour.

- Give every resistor its ohms in `value`: `"330"`, `"4k7"`, `"4.7k"`, `"10K"`, `"1M"`, `"330R"`, `"0R"`. A value that is no number of ohms is an error of the file in a run; a resistor without a value leaves the currents not worked out, and `currents` says which. Name a light's colour in its `value` (`red`, `orange`, `amber`, `yellow`, `green`, `blue`, `white`, `infrared`, `ultraviolet`), which gives its forward voltage at 20 mA (red 2.0 V, green 2.2 V, blue and white 3.3 V); a light of no colour is taken as red, and the report says so beside it.
- A sensor that is a resistor, a light-dependent resistor or a thermistor, gives its ohms in its model as a parameter of the file: `"model": { "is": "resistor", "ohms": "ldr" }` with `"parameters": { "ldr": 5000 }`, and its `value` stays what the parts list prints (`"light-dependent resistor"`). Run the board at each value it takes, in daylight and in the dark, with `"set": { "ldr": 5000 }` and `"set": { "ldr": 200000 }`. A supply's `volts` may be a parameter too: two AA cells are 3 V new and below 2.7 V for much of their life, so write `"volts": { "BAT": "cells", "GND": 0 }` and run the board at its end with `"set": { "cells": 2.4 }`.
- The model sets a part's ratings where its datasheet says other than the plain figures: `led` takes `volts` (its forward voltage at 20 mA) and `amps` (its most current, 0.02 unless given); `resistor` takes `watts`, which is otherwise that of its footprint's size (`0402` 0.063, `0603` 0.1, `0805` 0.125, `1206` 0.25, `2512` 1, `axial` 0.25); `supply` takes `ohms` (a battery's inside resistance), `amps` (the most it gives), and `capacity` (a battery's milliampere-hours); `regulator` takes `amps` (its most output current, 0.6 unless given) and `dropout` (the volts it drops from its input to its output at that current when its input is too low to hold its output, 0.25 unless given: both the AP2112K-3.3's), which you give from the dropout line of its datasheet, a voltage at a current; it drops in proportion to its current, so at 20 mA the default drops 8 mV, and from one lithium cell of 3.5 V it holds 3.3 V. It also takes `quiescent` (its own current in amperes), `junction` (the most temperature of its inside, 125 unless given; 150 for the AP2112), and `watts` (the heat its package takes with 25 °C around it, otherwise by the footprint: `sot23` 0.3, `sot23_5` 0.54, `sot89` 0.63, `sot223` 1, `to220` 1.6; less in warmer air). A pressed button is 0.1 ohms; a part without a model, a capacitor among them, carries no current. The microcontrollers are taken at the typical figures of their datasheets: their own current in proportion to the supply and to the clock (an `atmega328p` 0.13 mA for each MHz and each volt up to 8 MHz, 5.2 mA at 8 MHz and 9.6 mA at 16 MHz at 5 V; an `attiny85` 0.125 mA, 3 mA at 8 MHz and 3 V, 3.3 mA at 3.3 V, 5 mA at 5 V), the resistance of a pin that drives, 35 ohms at 3 V and below and 25 at 5 V and above, in proportion between (33.5 at 3.3 V, 30 at 4 V), a pull-up of 35 kilohms, and at most 40 mA a pin and 200 mA through `VCC` or `GND`.
- A light conducts gradually, from well below its forward voltage: for each tenfold of its current its voltage rises by about 0.1 V from red to yellowish green and for infrared, and 0.18 V for blue, white, ultraviolet, and a true green, so a white light from a pin at 3 V through 39 ohms carries 3.6 mA, and from 2.4 V 0.13 mA, too little to be seen. On a board with a supply a light is lit while it carries 1 mA or more, and one that its levels light and that carries less is `dim`: the finding gives its current, the voltage that drives its way, and the fix, a light of a lower forward voltage, a higher supply, a transistor that drives it from a higher supply, or less resistance on its way. Its voltage at three currents, from which you work a resistor out by hand:

| Colour | at 1 mA | at 5 mA | at 20 mA |
| --- | --- | --- | --- |
| red, orange, amber | 1.74 V | 1.83 V | 2.0 V |
| yellow | 1.84 V | 1.93 V | 2.1 V |
| green (yellowish, 2.2 V) | 1.94 V | 2.03 V | 2.2 V |
| blue, white | 2.57 V | 2.80 V | 3.3 V |
| ultraviolet | 2.67 V | 2.90 V | 3.4 V |
| infrared | 1.04 V | 1.12 V | 1.2 V |

- A resistor for a current *i* from a pin at a supply *v* is (*v* minus the light's voltage at *i*) over *i*, less the pin's own resistance: a white light at 5 mA from a pin at 3.3 V takes (3.3 - 2.80) / 0.005 - 33.5 = 66.5 ohms, and a red one at 20 mA from 5 V (5 - 2.0) / 0.02 - 25 = 125 ohms. A light given by `volts` is at that at 20 mA, and 0.17 V and 0.26 V lower at 5 and 1 mA below 2.6 V, 0.50 V and 0.73 V lower from 2.6 V; a true green of indium gallium nitride is given by its datasheet's forward voltage, as `"volts": 3.2`.
- A `regulator` may name its enable pin, `"enable": "EN"`: it gives nothing while that pin is below 1.5 V over its `GND` (the AP2112K's; `"enableVolts": 1.2` sets another), so tie it to `VIN` to keep the regulator on. An enable tied low holds the board off, which is `no power` with a `note` beside the regulator, and an enable left open, in no net or on a net nothing holds, is `floating` (the AP2112 holds its EN low inside, so it is off). Name it whenever the part has one: a regulator whose model names none is run as if it were on.
- A USB-C receptacle that powers the board is a `supply` that names its CC pins, `"cc": ["CC1", "CC2"]`. A charger gives VBUS only to a sink that holds a CC pin to the ground through its Rd of 5.1 kilohms, the whole resistance from the pin to the ground (4.08 to 6.12; 4.59 to 5.61 for a sink that detects the current a charger offers by measuring CC, which says `"ccDetects": true`): put a resistor of `"5.1k"` from each CC pin to the ground. With neither, the supply gives nothing, each pin is `no pull-down`, and the chip has no power; with one, the board works one way round of the plug only, which is `no pull-down` at the other.
- A chip whose supply is below what its clock needs, by its datasheet, is `low supply` from the first state in which it is so, with the fix: an `attiny85` needs 2.7 V at any clock up to 10 MHz; an `atmega328p` 1.8 V up to 4 MHz, 2.4 V at 8 MHz, and 3.78 V at 16 MHz, so one at 16 MHz is not for 3.3 V.
- `currents` in the report has `supplies`: for each, the most current it gave (`amps`) with the time `at` of the state where it first did, its `average` over the run (each state weighted by its time), and with a `capacity` `hours`, how long the battery lasts at that average. `parts` has every other part with a model: its most `amps` with its `at`, and `watts` for a resistor, a light, and a regulator; a chip's `amps` is what comes in at its `VCC`, with `pins`, each pin that carried a current. Amperes and watts are given to three figures: 0.00877 is 8.77 mA. A `note` beside a part or a pin says what the run took for it or what you should know: a pin above its recommended current, a light of no colour, a regulator in dropout or held off by its enable.
- `over rating` names the part, what it was asked, its rating, and the fix: "A resistor of at least 150 ohms in series with D1 keeps it at 20 mA." It is found for a light above its `amps`, a resistor above its `watts`, a chip's pin above 40 mA or beyond its supply by more than 0.5 V, a chip's `VCC` or `GND` above 200 mA or its supply above 6 V, a regulator above its `amps` or its heat, and a supply above its `amps`. A pin above its recommended current and within its 40 mA (20 mA at 5 V on an `atmega328p`) is a `note` beside the pin, not a finding: the chip's levels are not promised there; so is a chip's supply above 5.5 V and within 6 V, a `note` beside the chip.
- Read `hours` as a figure for comparing two designs: it is the `capacity` over this run's `average` current, how long a full battery lasts if the board does what this run did until the battery is empty, and not what is left of the battery after the run. Run the board long enough to pass through what it does. The chip is taken as running all the time, so firmware that sleeps lasts longer, and a real battery gives less at a high current, in the cold, and near its end.
- Where the currents are worked out, a pin the chip measures reads the voltage of its net: a divider of two resistors, a sensor on a resistor. An input that a pull-up and a resistor both hold reads by its voltage, and is `unknown` only when the firmware reads it between 0.3 and 0.6 of the supply (0.2 and 0.7 below 2.4 V). The currents are at rest: no capacitor charging, no rush of current when the power comes on, no signal of a frequency, and every figure as at 25 °C. `"ambient": 60` in the request runs the board in air of 60 °C, which lowers the heat a regulator takes and changes nothing else. `notModelled` says it.

A run knows the buses at the level of bytes. What the chip's own I2C and SPI hardware sends is in the report, and a part on the I2C bus answers it: a sensor, a memory, a display.

```json
{ "name": "U3", "footprint": "soic8", "at": [14, -6], "value": "temperature sensor",
  "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
  "model": { "is": "i2c", "address": 72, "registers": { "0": 25, "1": "0x80" } } },
{ "name": "R4", "footprint": "0603", "at": [6, -12], "value": "4k7", "model": "resistor" },
{ "name": "R5", "footprint": "0603", "at": [10, -12], "value": "4k7", "model": "resistor" }
```

- `i2c` (pins `SDA`, `SCL`, `VCC`, `GND`) is a part with an `address` and `registers`. The address is the seven bits, 8 to 119, as a number or as `"0x48"`; where a datasheet prints eight bits with the read or write bit, halve it. `registers` says what each register holds at the start, by its number, both in tens or as `"0x.."`; a register you do not give holds 0. Take the address and the registers your firmware reads from the part's datasheet: the identity register with its value, a measurement with a value you choose.
- It behaves as most such parts do: the first byte of a write sets a pointer to a register, further bytes are written from there on, a read gives the registers from the pointer on, and the pointer goes on by one after each byte. So firmware reads register 1 by writing the byte 1 and then reading. A memory that takes two bytes of address is not this part.
- A display on I2C is the same part, with its address and no registers: the run keeps every write to it, and you read what the firmware sent to the display from `devices` in the report. Nothing draws the picture.
- The part answers only the chip's own bus hardware, on the chip's own pins: on an `atmega328p` I2C is `PC4` (SDA) and `PC5` (SCL), and SPI is `PB3` (MOSI), `PB4` (MISO), `PB5` (SCK). Wire the part's `SDA` and `SCL` to those nets, and put a resistor from each of the two nets to the supply: an I2C line is only pulled low, and needs its pull-up. A bus that firmware makes by toggling pins is not decoded, and the `attiny85` has no bus that is run: a part on it is never addressed, which the report says beside the part with a `note`.
- `i2c` in the report is what the chip's I2C hardware did: the two pins, `hertz` (the speed the firmware set), `count`, and `transfers`, each with the time `at`, the `address`, `"is": "write"` or `"read"`, `acknowledged` (whether a part answered the address), the `bytes`, and `acks`, whether each byte was acknowledged. A transfer to an address where no part is has `"acknowledged": false` and reads 255: that is no finding, since firmware scans a bus, so when your part does not answer, hold the `address` in the traffic against the one in the board file.
- `devices` has each `i2c` part: `addressed` (how many transfers reached it), `writes` and `written` (each write with its time, the `register` it began at, and its `bytes`), and `registers`, what the part holds at the end where that differs from the board file.
- `spi` is what the chip's SPI hardware sent as the master: `count` and `bytes`, each with the time, the byte `out`, and the byte `in`. No part on SPI is modelled yet: `in` is the byte that went out where `MOSI` and `MISO` are one net, 255 where the net of `MISO` is high, and 0 otherwise. The lines of a bus are not moved bit by bit, so `nets` shows no clock of a bus.
- The findings of a bus: `no pull-up` (a line of the I2C bus that nothing holds high when the chip begins a transfer; no part answers until it has a resistor to the supply, or the firmware turns on the pin's own pull-up), `not on the bus` (an `i2c` part whose `SDA` or `SCL` is not on the net of the chip's pin of that name: swapped, on another net, or in none), `same address` (two parts with one address).
- `"serial": [{ "at": 0.2, "text": "on\n" }]` in the request sends text to the chip's serial input (`PD0` on an `atmega328p`) at that time, each character a byte, at the speed the firmware set. The report has `serialIn`: each text with `taken`, how many of its bytes the receiver took. Fewer than you sent means the receiver was off then, or the run ended first; send after the firmware has set the port up. What the firmware answers is in `serial`. An `attiny85` has no serial port, and the request is refused.
- `"analog": { "U1.PC0": 1.65 }` in the request gives a voltage to a pin the chip measures, for the whole run, in place of what the circuit gives it: `PC0` to `PC5` (and `ADC6`, `ADC7`) on an `atmega328p`, `PB2` to `PB5` on an `attiny85`. Give one for what comes from outside the board, such as a sensor on a test point. The chip reads it against its supply voltage, as the board's `supply` or `regulator` gives it, or against its own 1.1 V when the firmware chooses that: 1.65 V at a supply of 5 V reads 337 of 1024. The report has `analog`: for each pin the `volts` it was given or that the circuit held it at, the reference it was read `against`, how many `times`, and what it last `reads`. A pin that is measured and has no voltage, given or of the circuit, reads 0, and the report says so in a `note` beside it; that is no finding, so look for the note when a reading is 0.

### Logic of your own

A board may hold logic that you write: a description in Verilog, brought down to gates by a synthesizer, and run by BaseHalf beside the microcontroller or without one. This is how a chip of the product's own begins: the same description later goes to a programmable part or to silicon.

```json
{ "name": "X1", "footprint": "sot23", "at": [-8, 6], "pins": { "VCC": 1, "OUT": 2, "GND": 3 },
  "model": { "is": "clock", "hertz": 1000000 } },
{ "name": "U3", "footprint": "tssop14", "at": [8, 0], "value": "logic",
  "pins": { "VCC": 14, "GND": 7, "clk": 1, "rst_n": 2, "led_0": 8, "led_1": 9 },
  "model": { "is": "logic", "netlist": "logic/top.json" } }
```

- BaseHalf has no synthesizer, as it has no compiler. Write the netlist with Yosys: `yosys -p "read_verilog top.v; synth -flatten -top top; write_json top.json"`. Do this again after every change of the Verilog: BaseHalf runs the `.json`, and `netlist` is its path from the board file's folder (`"top": "name"` picks the module where the file has several).
- Where `yosys` is not installed and Node is, the package `@yowasp/yosys` is the same synthesizer (`npm install @yowasp/yosys`, about 80 MB, in a folder of tools and not in the product), run by a script of a few lines:

```js
// node synth.mjs top.v top   writes top.json
import { readFileSync, writeFileSync } from 'node:fs';
import { runYosys } from '@yowasp/yosys';
const [file, top] = process.argv.slice(2);
const files = await runYosys(['-q', '-p', `read_verilog ${file}; synth -flatten -top ${top}; write_json ${top}.json`], { [file]: readFileSync(file, 'utf8') });
writeFileSync(`${top}.json`, files[`${top}.json`]);
```

  If neither is there and nothing may be installed, say so to the user.
- The part's `pins` are the ports of the top module: a port of one bit by its name, bit `i` of a wider port `led` as `led_i`, and `VCC` and `GND`, which must reach a high and a low as a chip's. A port the part does not name is not connected. Choose a footprint with enough pads; the pad numbers are yours to give.
- `clock` (pins `OUT`, `VCC`, `GND`, with `hertz`, a whole number) drives `OUT` low and high in turn, beginning low: it first rises after half a period. A clock may also be a pin of the microcontroller, or a signal the logic makes. `reset` (pins `OUT`, `VCC`, `GND`, with `"seconds": 0.01`) holds `OUT` low for that long from the start and high after: wire it to an active-low reset, and the board resets itself when it is switched on, with no press.
- Inside the logic a value is 0, 1, or unknown. A register is unknown until it is reset or written, so give every register a reset (with the clock, or `always @(posedge clk or negedge rst_n)` for one at any time) and wire the reset to something that pulses it: a `reset` part, a pin of the microcontroller, or a button with a resistor that holds the line when the button is let go. A value given by `initial` counts as known here, as a programmable part keeps it; silicon does not, so logic that is to go further has a reset all the same. An output that is still unknown when the run ends is a finding, which says since when and names the inputs or the registers behind it; an input port that no pin of the part names is a finding before the run.
- Gates take no time: the run says what the logic does, not how fast it may be clocked. A register takes at its clock's edge what its inputs were just before, so when the microcontroller changes a pin at the same moment as the clock's edge, the logic sees the old level and takes the new one an edge later. `check` reads the board and not the netlist: a pin that is no port of the module is said by `run`.
- Write plain synthesizable Verilog: `always @(posedge clk)` with `<=` for registers, `assign` or `always @(*)` with `=` for gates, every signal given a value on every path. A latch, a loop of gates without a register, and a maker's cell are refused when the board is run, with the cell and its line in your source.
- A board runs with a microcontroller, with logic, or with both; `run` reports `logic` with each part's gates, registers, and the clock edges its registers took. A run of the command takes 20 million edges of `clock` parts at most, so a fast clock is run for a short time. The user sees the same board run in its view, where a clock of more than a megahertz or so falls behind real time and says by how much.
