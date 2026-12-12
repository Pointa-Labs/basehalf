# BaseHalf agent skill

Status: Active (2026-10-11; version 6 of the text, 2026-10-22: generation
cards, drafts, `generation.yaml`, `made.yaml`, and `basehalf --generate`
replace the Video node, and an image an agent makes itself goes into the
canvas's folder; version 7, 2026-10-23, D67: only a draft has a
`generation.yaml`, a generated file keeps its inputs, every input of a draft
is sent, and `--generate` on a generated file makes a new draft first;
version 8, 2026-10-24, D74: a prompt mentions an input as `@[<entry>]`;
version 9, 2026-10-25, D78: a generation card is an image, a video, or a
sound, and a sound an agent makes itself goes where an image does;
version 10, 2026-10-25, D81: selected text in a PDF names its pages and in
a book its chapter; installed as a link to BaseHalf's own copy, which
follows every release, and offered until the user answers, 2026-10-26, D83;
version 11, 2026-11-02, D110: the formats a note keeps; version 12,
2026-11-03, D111: the files inside a note; version 13, 2026-11-04, D119: text
selected in the earlier version of a file; version 14, 2026-11-16, D135:
comments, and a comment in the record of what the user selected; version 15,
2026-11-17, D135: highlights and comments are entries apart, and a comment
has no color, both in development builds only; version 16, 2026-11-21,
D147: what a missing record of the selection means, in release 0.7.1;
version 17, 2026-11-22: the two together; the option of the command line
that installs it, 2026-11-26, D156, with no change of the text; version 18,
2026-11-26, D157: what the skill is where BaseHalf is not installed and where
BaseHalf is, and the repository publishes the same text for installers and
directories of skills)
Decisions: [D186](../decisions.md#d186--the-agent-skill-holds-worlds-boards-and-running-in-files-beside-its-core-new-2026-11-30),
[D157](../decisions.md#d157--the-repository-publishes-the-agent-skill-as-the-application-ships-it-new-2026-11-26),
[D156](../decisions.md#d156--one-command-installs-basehalf-opens-the-folder-and-installs-the-skill-new-2026-11-26),
[D135](../decisions.md#d135--comments-mark-passages-of-pdfs-books-and-notes-and-the-reader-of-a-pdf-is-basehalfs-own-new-2026-11-16),
[D43](../decisions.md#d43--agents-learn-a-basehalf-workspace-from-a-skill-the-user-installs-new-2026-10-11),
[D57](../decisions.md#d57--agents-can-read-what-the-user-selected-and-the-window-shows-it-new-2026-10-14),
[D58](../decisions.md#d58--a-video-node-is-a-prompt-over-its-connections-run-by-the-users-own-providers-new-2026-10-15),
[D59](../decisions.md#d59--video-providers-are-built-in-integrations-with-each-models-exact-settings-users-bring-their-own-keys-new-2026-10-19),
[D63](../decisions.md#d63--a-generated-file-is-its-card-new-2026-10-22),
[D64](../decisions.md#d64--basehalf-generates-images-with-the-same-cards-panel-and-providers-new-2026-10-22),
[D67](../decisions.md#d67--a-draft-is-what-will-be-made-a-generated-file-shows-what-made-it-new-2026-10-23),
[D74](../decisions.md#d74--a-prompt-mentions-its-inputs-files-and-each-provider-module-names-them-as-its-model-reads-them-new-2026-10-24),
[D78](../decisions.md#d78--basehalf-makes-speech-music-and-sound-effects-with-the-same-cards-panel-and-providers-new-2026-10-25),
[D81](../decisions.md#d81--a-pdf-or-a-book-shows-its-cover-at-one-size-and-a-book-opens-to-be-read-new-2026-10-25),
[D83](../decisions.md#d83--the-agent-skill-is-a-link-to-basehalfs-own-copy-which-follows-each-release-and-its-offer-stays-until-it-is-answered-new-2026-10-26),
[D147](../decisions.md#d147--a-folder-opens-with-the-arrangement-of-its-agent-area-and-every-session-starts-anew-new-2026-11-21)
Related: [agent launch context](agent-launch-context.md),
[the selection agents can see](selection-for-agents.md),
[reference graph](reference-graph.md),
[workspace state and legacy cleanup](workspace-state-and-legacy-cleanup.md),
[generation cards](generation-cards.md#agents;
version 19, 2026-11-29, D161: worlds, the format of a world file, and
`basehalf --world`; version 20, 2026-11-29, D162: boards, the format of a
board file, and `basehalf --board`, for worlds what two agents who
built parts from the text alone had to guess or could not do, D163:
running a board, D165: the buses of a board that is run, D166:
footprints from KiCad files and a board written out for KiCad, D167:
pours, D168: the currents of a run, D169: `holeGap`, the least gap
between two holes, D170: what an agent who built a night light from
the text alone could not find in it, D171: `silkWidth`, printed lines
cut where nothing is printed, and a light's cathode as its pad 1,
D172: what a `vary` finds between its poses, D173: the figures of
parts as their makers' data sheets give them, a regulator's dropout at its
most current, `junction`, `ambient`, and `ccDetects`, D175: what an
agent who built a battery sensor from the text alone had to guess, among
them how each kind of footprint is numbered, a pin on several pads, one
table of every model with what it draws, what `clock` and `hours` are,
and what the span of a frequency is, D176: for worlds what an agent
who built a sensor in a hinged case from the text alone had to guess,
D178: holes by what goes in them, and screws, nuts, washers, and
standoffs by their standards, D181: a joint, and what a person sees of
a world in its view, D182: running a world, its drives, senses, and
controls, and the models of the actuators, and D183: the ATmega2560 with its
pins on its TQFP of
100 pins, its serial ports, and firmware above 128 KB, and how firmware is
built with the Arduino command line; D184: a world run in its view, its
controls pressed with the pointer, and `lights`; D185: heat, with the bodies
of a board, its heaters and thermistors, and fans that cool, and the trail a
point of an object leaves while a joint feeds; version 22, 2026-11-30,
D186: the skill is a folder of four files, `SKILL.md` with what every task
needs and a short section that names `worlds.md`, `boards.md`, and
`running.md`, which hold the hardware, each written into BaseHalf's own
copy, installed, and published whole; and D187: power over time and a key
that powers a machine, a button closed at rest, a diode, the input ratings
of a regulator and of the drivers, a motor's winding and a steady current,
a slip at a joint's end, and another firmware for a world's board; version
23, 2026-12-01, D188 to D208: the router held to the board's rules (D188,
D191), a running world's heat, trails, and serial ports in its view (D189,
D190), a fast wave worked out by its edges (D192), a world under physics,
with mass, contact, actuators under load, and senses (D193), a board's
schematic (D194), analog sensors and drivers of two bridges (D195), a part's
figures from its own data sheet, the laws the engine keeps, and the mass of
every object (D196, D197), gears by their standard meshing through their
teeth (D198, D199), a capacitor's charge, a capacitor and a winding
together, and pulse ratings (D204, D206), a belt and Coulomb's two
coefficients inside the solver (D205), sensor chips on I2C and SPI as part
files of their register maps, and the SSD1306 (D207), and the RP2040
(D208); version 24, 2026-12-01, D209 to D214: a joint's friction, contacts
as they are, and a run that leaves physics (D209), a person's hand and what
the world does not model, given over time (D210), the circuit's report held
to its parts' own figures (D211), what a chip does of itself and USB as a
host reads it (D212), registers as wide as their data sheets and parts
that keep time (D213), and pictures of a run, inch fasteners, and what the
first benchmark's agents found the text silent on (D214); version 25,
2026-12-03, D215: what is recorded while several objects of a world are
selected; version 26, 2026-12-07, D222: a cylinder rolls by its law, and the
text no longer says that it rolls a little fast on a gentle slope; version
27, 2026-12-07, D225: an object's `elastic`, by which a ball or a cylinder
resists rolling, the two materials that have its figures, and what rolls on
with nothing against it; version 28, 2026-12-07, D227: no `material`: where
an object's `mass`, `density`, `friction`, and `elastic` come from, what
stands in for one left out, and that a note of it asks for no made-up
figure; version 29, 2026-12-12, D228: a moving solid touches by its solid,
cut into convex pieces by its own faces, which solids do not, and the one
note of the bodies that weigh as water; version 30, 2026-12-13, D238 to
D253: a stepper's torque from its coils' current, a run's `expect` and
its exit code, the ADC's sample-and-hold, the voltage of each net, a
battery's curve, a supply's `limitAmps`, a chip's `fuses`, heat over time
in diodes, regulators, and chip resistors, and a lead screw's `thread`)

## Problem

A card's badge is its description and its upstream and downstream
connections. An agent needs it to work on a card: what the item is for, what
it builds on, and what uses it.

Today only one kind of agent session is told where the badge is. A Claude Code
session that Agent Area starts gets the
[launch instruction](agent-launch-context.md). Codex, extension agents, and an
agent the user starts in any other terminal get nothing. They see the
`upstream` list inside a Markdown note, but not a card's description or the
upstream list of a PDF or a folder, which are under the hidden `.bh/` folder.

BaseHalf is the container that intelligence flows through, not an intelligence
layer. It should not reach into an agent to make this work, and it stopped
writing into the user's `AGENTS.md` and `CLAUDE.md` (D36). The agents
themselves now share an open format for exactly this kind of knowledge: a
skill, which the user installs and the agent loads when a task calls for it.

## Goals

- One skill that tells any agent which supports the Agent Skills format where
  a card's badge is and how to keep it intact.
- The user installs it. BaseHalf offers it when a workspace opens and never
  installs it unasked.
- Once installed, it follows every release of BaseHalf, and BaseHalf never
  changes the agents' folders again unless the user asks.
- It works for an agent started anywhere, not only in Agent Area.
- Where BaseHalf stores a badge does not change.
- A person who finds the skill outside BaseHalf, in a directory of skills or
  of plugins, can install it from the repository, gets the text the
  application ships, and reads in it what it is for and where BaseHalf is
  ([the published copy](#the-published-copy)).

## Non-goals

- Making an agent use the skill. An agent loads a skill when it judges that
  the task matches the skill's description.
- Telling a running agent session that a badge changed. The skill says to read
  the badge from disk again; nothing is pushed.
- Writing anything into the workspace.
- Agents that keep skills in a location other than the two below. An
  installer of skills that a person runs themselves may write elsewhere; the
  application does not.
- Sending the skill to a directory, or listing it in one. The repository
  holds the files; every submission is the owner's own act.

## The skill

The skill is one folder named `basehalf` that holds four files: `SKILL.md`,
the entry of the skill, and beside it `worlds.md`, `boards.md`, and
`running.md`, which hold the hardware
([the files of the hardware](#the-files-of-the-hardware)). Their text is part
of the application bundle. BaseHalf writes every file into a folder of its
own, which the agents' folders link to
([where it is installed](#where-it-is-installed)). The repository holds the
same folder with the same bytes ([the published copy](#the-published-copy)).
The rest of this section is about `SKILL.md`.

**Front matter.** The opening `---` is the first line of the file.

- `name`: `basehalf`.
- `description`: at most 1,024 characters. It leads with the one sign of a
  BaseHalf workspace, a hidden `.bh/` directory, and tells the agent to look
  for it in its working folder before reading, writing, moving, or renaming
  notes and files. An agent does not see a hidden directory unless it lists
  it, so the description has to say to check. It does not mention the folders
  above; see [the sign of a workspace](#the-sign-of-a-workspace). It also
  names the second sign, a Markdown note whose frontmatter has an `upstream`
  list, and the questions the skill answers: what a file is for, what it
  builds on, and what uses it. Last, it says that in such a workspace the
  skill also applies to a request that does not say which file or text it
  is about, such as "this", "here", or "improve it", because BaseHalf
  can record what the user selected. It does not say that a record is
  there: the user may not share the selection.
- `metadata.version`: a whole number, written as a string, that grows
  whenever the text changes. BaseHalf compares versions as numbers.

**Body.** In this order:

1. **Whether this is a BaseHalf workspace.** A folder is one when it contains
   `.bh/`. The working directory is usually the workspace folder; when it has
   no `.bh/` and a folder above it has one, that folder is the workspace
   folder. Every path in the skill is relative to it. With `.bh/` present the
   skill applies to
   everything the agent does there, whether or not BaseHalf is running.
   Without it, only what the skill says about a note's `upstream` list
   applies. Then what a workspace is: the user arranges files and folders as
   cards on a canvas and connects them, and ordinary files are the content.
   Last, for the agent of a person who installed the skill and not BaseHalf:
   that only BaseHalf makes `.bh/`, when it shows a folder as a canvas; that
   having the skill makes no folder a workspace; and what BaseHalf is and
   where it is, `https://basehalf.com`, with its source at
   `https://github.com/Pointa-Labs/basehalf`. These are statements. The text
   does not tell an agent to recommend BaseHalf, to make `.bh/`, or to say
   anything of BaseHalf in a folder that has none.
2. **A card's badge.**
   - *Description*: one line on what the item is for, under `description` in
     `.bh/mirror/<path>/badge.yaml`, where `<path>` is the item's path
     relative to the workspace folder. Many cards have none.
   - *Upstream*: the items whose content flows into this one. They are the
     context the user chose for it.
   - *Downstream*: the items this one flows into. It is stored nowhere and is
     found by searching.
   - The user can change a badge while the agent works. Read it from disk when
     it is needed, and again before relying on it later.
3. **What the user selected.** The record of
   [the selection agents can see](selection-for-agents.md#the-record): where
   it is, that a request that does not say what it is about is about it, that
   the request wins when it names something else, that it exists only while
   BaseHalf is open and the user shares the selection, that an agent which
   finds no record cannot know what is selected and asks the user what they
   mean, that the record changes with every selection, that agents never
   write it, and what each field means. The text must be true with the
   record missing: a user can stop sharing the selection and keep the skill
   ([the selection agents can see](selection-for-agents.md#the-record)). It
   is not in the launch instruction: without the skill there is no record.
4. **The sections of the launch instruction**, word for word: where BaseHalf
   keeps its metadata, relationships, preserving relationships, and canvas
   workflows ([content contract](agent-launch-context.md#content-contract)).
   They are written once in the source and used by both texts. Canvas
   workflows describe generation cards and drafts, what an agent writes in a
   draft's `generation.yaml`, that it never writes `made.yaml` and leaves a
   generated file's `generation.yaml` and `upstream.yaml` alone, how it
   deletes a draft, the inputs in the order of `upstream.yaml`, that every
   one is sent and the mode that is used, that a prompt mentions an input as
   `@[<entry>]`, `host.modelCatalog`, and
   `basehalf --generate`, which makes a new draft from a generated file
   ([generation cards](generation-cards.md#what-an-agent-may-write)).
5. **An image or a sound the agent makes itself.** An image or a sound that
   an agent makes with a tool of its own, such as its own image generation,
   is put in the folder of the canvas the user works on, where it is a card
   ([generation cards](generation-cards.md#agents)). That folder is the one
   the record of what the user selected names: the folder itself, or the
   folder of the selected cards or note. Without a record, the agent asks the
   user which folder. This section is not in the launch instruction, which
   goes only to Claude Code sessions, and it names no tool.
6. **The formats a note keeps.** A note is Markdown. Where Markdown has no
   syntax for a format, the note holds a small HTML tag, and BaseHalf's
   editor edits a block when its tags are spelled as BaseHalf writes them:
   `<u>…</u>` for underline; `<span style="color:#e8706b;">…</span>`,
   `background-color:` after `color:`, for the nine colors of its palette,
   with their values ([formats of a note](note-formats.md#text-colors));
   `<details>` (or `<details open>` for one that shows open), then
   `<summary>title</summary>`, a blank line, the content, a blank line, and
   `</details>` for a toggle; `<img alt="…" src="…" width="320">` for the
   width of a picture; `<figure>…<figcaption>…</figcaption></figure>` for a
   caption; `<video src="…" controls></video>` and
   `<audio src="…" controls></audio>` for a video and a sound. A link to a
   file whose name has a space writes it `%20`. Another spelling is kept as
   written and shown, and is not edited in BaseHalf's editor.
7. **Files inside a note.** A note's files are content: they are in
   `.bh/attachments/<folder>/`, one folder per note, linked relative to the
   note ([files in notes](files-in-notes.md)). To put a file into a note when
   the user asks, copy it into the folder the note's other links into
   `.bh/attachments/` use, or into a new folder of 10 random lowercase letters
   and digits in the `.bh/attachments/` of the nearest folder at or above the
   note that has `.bh/` or `.git`; never overwrite a file there; link it
   relative to the note, writing every space and every ASCII punctuation mark
   other than `-._~/` as `%XX`. To take a file out of a note, remove its link;
   never move, rename, or delete anything under `.bh/`. An agent that moves a
   note into a folder of another depth gives its links into `.bh/attachments/`
   the `../` the new place needs; BaseHalf corrects a link that leads nowhere
   when it sees the note ([files in notes](files-in-notes.md), rule 28). An
   image or a sound the agent makes for a note when the user asks goes into
   the note's folder, not beside the note as a card. A selected file under
   `.bh/attachments/` belongs to the note whose links name its folder.
8. **Comments.** A PDF, a book, or a note can have comments in
   `.bh/mirror/<path>/comments.yaml` ([comments](comments.md#the-file)): what
   each field means; that a comment finds its passage by `quote`, copied
   from the text as the reader shows it (a note's text without its Markdown
   marks), with `page` counted from 1 in the file for a PDF and `chapter`
   for a book when the agent knows it; that an entry with `text` is a
   comment, which has no color, and an entry without `text` and replies is
   a highlight of a PDF or a book with a `color`; that an agent adds a
   comment or a reply at the end of its list with `by` set to its own name
   and `at` to the time, leaves `id` out or makes one of eight lowercase
   letters and digits, answers the user about a highlight with a comment on
   its passage, and changes or deletes the user's highlights, comments, and
   replies only when the user asks; that the file stays YAML; and that
   BaseHalf shows a change at once. The record of what the user selected can
   name a comment or a highlight (`selected: "comment"`).
9. **Worlds, boards, and machines**, last: in a few lines, what a world, a
   board, and a world that runs are. A file whose name ends in
   `.world.json` is a world, a 3D part or product as a list of steps from
   which BaseHalf's engine builds exact solids; a file whose name ends in
   `.board.json` is a circuit board, its parts, where they stand, and which
   pins are connected, from which the engine draws the copper and writes the
   files a factory takes; a board with a microcontroller can be run with its
   firmware against its circuit, and a world that holds boards runs them,
   the motors on its boards moving its joints and its joints closing the
   boards' switches; and the `basehalf` command checks, pictures, exports,
   and runs them without a window of BaseHalf. Then which file beside
   `SKILL.md` holds each in full, named by
   a Markdown link whose target is the file's name, with what it holds, and
   that the record of what the user selected names a face of an open world
   (`selected: "world"`) and a part or a net of an open board (`selected:
   "board"`), as `worlds.md` and `boards.md` say.

The body describes where things are and what they mean. Following D36, it
does not tell an agent what to read or in what order: the name of the file
that holds a part of the skill says where that part is. An agent reads
`SKILL.md` whole whenever it uses the skill, for a note as for a circuit
board, so `SKILL.md` holds what every task in a workspace needs and names
the rest: it stays under 500 lines and under 20,000 bytes, which a test
holds. The files of the hardware are read when a task needs them.

## The files of the hardware

| File | Title | Its sections, which `SKILL.md` held until version 21 |
| --- | --- | --- |
| `worlds.md` | Worlds | "Worlds: 3D parts" |
| `boards.md` | Boards | "Boards: circuit boards", without the run of a board |
| `running.md` | Running boards and worlds | "Running a board" with "Logic of your own", and "Running a world: a machine that works" |

- Each file begins with its title, a blank line, one line that says what it
  covers and where the rest of the skill is, a blank line, and its
  sections. It has no front matter: `SKILL.md` is the entry of the skill,
  and an installer of skills looks for that name.
- A file of the skill names another file of the skill by a Markdown link
  whose target is the file's name alone, as `[boards.md](boards.md)`.
  `SKILL.md` names each of the three, and no file names a file that the
  skill does not have. A link inside code, as the link of a note that "The
  formats a note keeps" spells out, is text and names nothing.
- The text of each section is written once, in its source
  (`basehalfAgentWorldsSection.ts`, `basehalfAgentBoardsSection.ts`, and
  `basehalfAgentRunningWorldSection.ts`), and the files only put the
  sections together. Each section is the one `SKILL.md` held until version
  21, word for word, but for two changes that a reader of one file needs:
  in `worlds.md`, "(see Boards)" names `boards.md`; and in `running.md`,
  "Running a board" is a heading of the second level beside "Running a
  world", since it is no longer a part of "Boards".
- **Running a board is in `running.md`.** A board is laid out from
  `boards.md` alone: its file, footprints, nets, rules, and pours, its
  check, and its files for a factory and for KiCad need nothing of a run.
  A run needs all of "Running a board", whether the board runs alone or in
  a world, and the run of a world is made of the runs of its boards: its
  report holds each board's run report, its actuators are models of the
  board file beside the others, and their currents are their board's. In
  one file, "as `run` of a board does" stands beside the run of a board
  (D186).
- What a file says holds whether or not the folder has `.bh/`, as section 1
  of `SKILL.md` says.

### `worlds.md`

A file whose name ends in `.world.json` is a world, a card that shows a 3D
model and opens into it ([worlds](worlds.md)): that an agent makes or
changes a shape by writing this file, and that the card and the open world
follow it; one example of a world file; the units and the directions;
expressions and parameters; what an object and a step hold, and that an
object may be an object of another world file; each step that makes a solid
with its fields and the names of its faces, the modes, and copies; planes
and profiles; the steps that change the body; how a face is named and how a
name means every face that continues it; the choices of edges; that the
order of steps matters and that their names are kept when a world changes;
the three forms of `basehalf --world`, which need no window, with what the
report holds, the objects that share space among it; and that the record of
what the user selected names a face of an open world (`selected: "world"`),
or its selected objects when there are several (D215).
The example it shows is read by BaseHalf's own reader of world files in a
test, so the skill never teaches a file that BaseHalf refuses. Since version
20 it also says: that a parameter may use the parameters before it, that
files share sizes by `shared`, and that an object is turned before it is
moved; that an object is one thing in one piece; copies in a row and in a
ring; which end of an `extrude` is `start`; where `u` and `v` point on the
plane of a face; the regular polygon; that a face two steps made together
has both names; what the error of a refused rounding says; `near` and
`faces` of `check`; the directions of the views, `objects`, `hide`, and
`section` of `picture`, and that a failed world is drawn as far as it built;
`tolerance` of an `.stl`; the flat outline at a section as a `.dxf`; `thin`
of `check`, the walls thinner than a part's process makes; what `picture`
and `export` print; and how to ask how far a part moves before it touches
another and how near it passes, by `vary` with `gaps` or `near`, and what
the report then says: `limits` with `okUntil` and `okFrom`, `least`, and
`refined` with `within`. Since D176 it also says: that a `vary` searches
every pair that moves between its poses whether or not it is named, and
what `refined` says where the search stopped short; that a report names the
part of a board that meets another object (`pcb.J2`); the leads under a
board and `leads`; how a name in `gaps` reaches the faces that carry it,
among them faces two steps made together, how to name one face, and how to
list them; that `thin` is a list at the top of the report, at most 20 walls
of an object with `thinWalls` the count of them all; and the direction of a
turn, in one sentence with an example. Since D178 it also says: how to make
a hole by what goes in it, a clearance hole with its series, a tap drill, a
pilot hole, and the hole of an insert, with a counterbore or a countersink
for a head, and that the report gives the sizes the hole got; how to put a
screw, a nut, a washer, or a standoff in a world by its name, where its
`z = 0` is, and that it weighs as steel; that a screw in a thread of its own
is no interference, and one that goes past the floor of its hole is; and
the two forms of the command that say what a fastener and the holes of a
thread are. Since D181 it also says: that a parameter that moves parts is a
joint, written with its `range`, and that `"vary"` with the joint's name
alone checks the range; and that in the open world a person moves a joint
with its slider, which writes the file only when they press Write, sees on
it what the check of the range found, hides objects or sees through them,
and cuts a section, none of which changes the agent's file.

### `boards.md`

A file whose name ends in `.board.json` is a circuit board
([boards](boards.md)): that the file holds parts, where they stand, and
nets, and no trace, and that the engine draws the copper and checks it; one
example; the outline, the rules with what they are when left out, among them
`holeGap`, the least gap between two holes, and the holes it does not hold,
and `silkWidth`, the least width of a printed line, with the lines that are
cut where a factory prints nothing, holes, what a part and a net hold,
footprints by name, as pads, and as a KiCad footprint file the agent gets
from the maker or a library, keeps in the workspace, and names by its path,
and how a pin is written; that the outline lies about the origin, that a
part of the bottom is mirrored, where pin 1 is, that a light's cathode is
the pad its footprint marks, pad 1 on `0603`, and why, pins left open and
parts not placed; that a footprint is looked at and held against the part's
datasheet before it is connected; that the agent places the parts; how a
ground plane is poured, `GND` on both sides being the usual, with what a
pour keeps and leaves where it says nothing, the order of several pours on
one side, and that nets are still routed; and the five forms of `basehalf
--board` with what the report holds, with `pours` and the pads a pour does
not reach, which are no finding, `notes` with the note of a light whose mark
is beside its anode, which is no finding either, what each kind of finding
means, the options of a picture, the files of an export with the name of a
footprint file's footprint in `parts.csv`, the `footprint` form for a
footprint file with what it says is `left`, and the export to a `.kicad_pcb`
with its project, for a board that a person or a professional program of
boards goes on with. Its example is read by BaseHalf's own reader of board
files in a test. It says that the record of what the user selected names a
part, or a net and the pin of a pad, of an open board (`selected: "board"`).
It says that BaseHalf draws each board's schematic from its parts and nets,
with nothing in the file for it, gives the `schematic` form of `basehalf
--board` that writes it as a PNG or an SVG with what each part is drawn as,
and says that a selection made in the schematic has `view: "schematic"` and
no `point` (D194; [the schematic](schematic.md)).

### `running.md`

"Running a board" says how a board is run
([running a board](board-running.md)): `model` with what each model needs
and does, the four microcontrollers with their pins by the chip's own
names and that no other chip runs, the ATmega2560's pins on its TQFP of 100
pins as `pins` to copy, its four serial ports and `pin` of a text sent to
one, and that firmware above 128 KB runs; the RP2040 (D208) with its flash
on its QSPI pins, its three supplies and its core regulator, its pins on
its data sheet's land pattern as `pins` to copy, and the ports and buses of
the Arduino core's generic board; that BaseHalf has no compiler and runs the
file one wrote, with a recipe for the Arduino command line (its names of a
board for the ATmega328P, the ATmega2560, and the RP2040, a core the agent
installs for the ATtiny85 and the RP2040, the `.ino.hex` without the
bootloader or the `.ino.uf2`, and timing scaled by the ratio of the clock
built for to the board's `clock`), the `run` form with `for`,
`firmware`, and `press`, what the report holds, the kinds of findings, and
that the report says what happened and the reader judges it; and logic of
one's own: the `clock` and `logic` models, that BaseHalf has no synthesizer
and the command that writes the netlist it runs, how ports are pins, that a
register is unknown until it is reset, what is refused, the `reset` part,
what a register sees of two changes at one moment, `watch`, and that a fast
clock falls behind real time in the view; and the buses: the `i2c` model
with its address and its registers and how a part answers by them, that a
display is that part and its traffic is read from the report, which pins the
chip's own bus hardware is on and that a bus made by toggling pins is not
decoded, the pull-ups, `i2c`, `spi`, and `devices` in the report, the three
findings of a bus, `serial` in the request with `serialIn`, and `analog`
with what a pin reads and the note for a pin that was given no voltage; and
the currents: the ohms and colours read from `value` or given in a model,
the figures a part takes, `currents` in the report, `over rating`, and a
battery's hours, with what D170 added: that a light is lit by its current,
the table of a light's voltage at 1, 5, and 20 mA by its colour, `dim`, the
rule for a pin's output resistance between 3 V and 5 V, the ATtiny85's own
current, a sensor as a resistor with `ohms` and `set` in a run, a
regulator's `enable`, `low supply`, a USB-C receptacle's `cc` with `no
pull-down`, and that BaseHalf never holds `pins` against a datasheet, which
the agent does.

"Running a world: a machine that works" says that a world that holds boards
runs ([running a world](world-running.md)): that the machine does what its
firmware does and BaseHalf adds no behaviour of a product; one small
example, a board's parts and the world they move, of a button that starts a
motor through a bridge, the motor moving a belt and a parcel on it, and a
switch at the belt's end, whose world is read by BaseHalf's own reader of
world files and whose parts by its reader of board files in a test; that a
joint is a parameter with a `range`, and a parameter without one that a
drive moves has no ends; that a part off the board is its connector with the
model of what is at the other end, a stepper's model being on its driver,
and that a switch is a `button`; the table of the models `motor`, `bridge`,
`stepper`, `servo`, `mosfet`, `potentiometer`, and `encoder`, with their
pins and the figures they take where none are given, which were read from no
datasheet; what each does, the bridge's truth table and the A4988's table of
microsteps among it; `drives` with `per` and `slips`, what happens at a
joint's end, and the findings `stalled` and `lost steps`; `senses`
(`closed`, `wiper`, `cycles`), `controls`, and `lights`, an object of the
world that a board's light lights; that a person runs the world in its view
from where its joints stand, presses its controls with the pointer, sees a
board's lights lit on their parts, which a light needs a `height` for, turns
a joint that no drive moves by its slider, and sends a board a line from the
field under its serial text (D184); the `run` form of `basehalf --world`
with `for`, `press`, `serial`, `set`, `every`, and `ambient`; what the
report holds, `joints`, `senses`, `presses`, `boards` with `actuators`, and
`findings`; and what is not modelled. It came with version 21 of the text
(2026-11-30, D182).
Since D185 it also says: the `bodies` of a board file with `capacity`,
`loss`, `most`, and `start`, and that none has a figure of its own; a
`heater` by its `watts` at its `volts`, a `thermistor` by its `ohms` and
`beta` or its `table`, read through its divider (978 of 1024 at 25 °C under
4.7 kΩ), and one without `body` reading the air; a fan, a `motor` that
`cools` a body by its `loss`; the closed form a body follows, with the
figures of a hot end, a bed, and a fan of a low-cost printer as examples
worked out from their masses; the report's `heat` and `too hot`, and that
holding a temperature is the firmware's; `trails` with `while` as a joint
that feeds or a condition, and the report's `trails`; and the run's limit of
600 s. Its fragments of JSON are read by BaseHalf's readers in a test.
Since D187 "Running a board" also says: that a board runs whether or not
its chip has power at the start, that the chip runs while its supply pins
reach their levels and its supply is 1.8 V or more, starts from its reset
when its power comes with its memory 0, and stops when it goes, with
`powered` in the report, and when `no power` is said; how a key or a power
switch powers the whole board, in the supply's line or on a regulator's
enable, pressed in a board's run for a time and latched in a world, and
that an enable's own rating is not held; `"normally": "closed"`; the
`diode` with its curve, its ratings, and its uses; a regulator's
`inputVolts`; `changes` and `kept` of `watched`; and the level of a net
that two resistors hold; and "Boards" says the rule of a net's name.
"Running a world" also says: a motor's `henries` and that its current and
its speed follow its winding, so that a wave's pulses count by their mean;
the drivers' `inputVolts` and the bridge's `no power`; `slipped` at a
joint's end; a control that latches and a key that powers a machine; the
request's `"firmware"` for a board of the world; and `steady`. Its
fragments are read by BaseHalf's readers in a test.
Since D189 it also says what a person sees of heat and trails in the view:
each body's temperature among the numbers of the run, with whether a heater
of it is on; an object drawn by its body's temperature, which `heats` names
and which needs the body's `most`; each trail drawn as it grows, in its
`color`, and kept after Stop; and a field for each serial port of a board's
chip. Its fragment of `heats` is read by the reader of worlds in a test.
Since D190 "Running a world" also says: a trail made `on` an object that
moves, in that object's coordinates and drawn moving with it, as a print on
a moving bed; several trails of one object, each by its `name`; that a
stretch of a feed goes from one forward move to the next whatever the time
between them, ended by a travel, a move back, or the end of the run, and
begins and ends part of a step's way inside a firmware's moves; that a
layer keeps all of its length; `serial` with `lines` or `file`, `after`,
`wait`, and `pin`, the report's `streamed`, and the finding `no answer`;
that a person sends a file from the view's `Send File…`; and when a
MOSFET's `note` comes. "Running a board" says the same of `serial` in a
board's run, and "Worlds" that `picture` and `export` make the folder of
`out` and that an answer with an `error` is `"ok": false`. Its fragments of
JSON are read by BaseHalf's readers in a test.
Since D191 "Boards" also says: the rules `copper` and `rise`; that the names
with leads on a pitch have the pitch of their standard outlines, `to220`
2.54 mm in holes of 1.1 and `ssop14` to `ssop28` at 0.65, and that a name
whose pads of two pins meet is refused with the two pins; and that a route
the router refuses before it draws anything is left out alone, named by its
pins, with every other net drawn. "Running a board" also says: a MOSFET's
`watts` and `junction` in the report and its finding, and the copper of each
net held to its current by IPC-2221's curves for an outer layer, with the
widths the defaults give, a net with a pour measured on the board's copper,
and what to do. "Running a world" also says a MOSFET's `switching`,
`junction`, and `watts`, and its heat, with the figures of a printer's bed.
Since D207 "Running a board" also says: a part of registers on the I2C and
the SPI bus, its registers as its data sheet's register map gives them
(`holds`, `name`, `only`, `fields`), an address that a pin sets,
`multiple`, `select`, `read`, `modes` with `wrong mode`, `hertz`, `ready`,
and `resets`; a sensor chip as a part file of its register map with
`senses`, its settings as numbers, expressions of its fields, or tables by
them, how it reads, and the request's `sense`; and the SSD1306, its bus,
`rows`, `pump`, the charge pump its panel needs, `displays` in the report,
and the request's `pictures` of a panel. "Running a world" also says that
the senses of the bodies set a sensor chip in its own directions, `axes`,
and what a sense of a chip is refused, and `displays` on a face of an
object, with a display's picture in `pictures`.
Since D214, where the first benchmark's seven agents found the text silent,
"Worlds" also says: that a board object takes `mass` and `density` as any
object (and, until D227, `material`); that `on` acts in a run alone, so
that a part a
`vary` is to move names its joints itself; that a joint of a shared file is
a size, with no range, in the file that shares it; that `set` reaches the
sizes of shared files; and holes and fasteners of the unified inch threads
by ASME B1.1, B18.2.8, B18.3, B18.6.3, and B18.22.1, with their names.
"Boards" also says: the contacts of `usbcmidmount` by name; that `w` or `h`
alone sets both in every family of pads on four sides; that a pad written
in the file has a round hole with copper around it, and where a slot or a
hole without copper comes from; and the two ways round, a part of several
things written as a part for each at one place, and the one width of a net
carried by a pour where its current runs. "Running a board" also says:
that each register and each quantity of a part file gives its own `from`;
and that `bias` is a number or one for each axis. "Running a world" also
says: how a sense's `closed` and a `touch` take a switch closed at rest;
that `every` is whole milliseconds; that `watch` is a board's; a servo's
dead band of its error, `deadBand`; and that a picture of a run draws the
trails and the displays' pixels. Version 24 holds D209 to D214, and version
25 D215: "Worlds" says what the record of the selection holds while several
objects are selected. Version 26 holds D222: "Running a world" no longer
says, among what is not modelled, that a cylinder lying on its side rolls a
little fast on a gentle slope.
## The sign of a workspace

The skill recognizes a BaseHalf workspace by its `.bh/` directory and by
nothing else that BaseHalf writes.

- `.bh/` appears when a folder's canvas is first shown, because BaseHalf
  saves the place of every card then
  ([canvas card placement](canvas-card-placement.md#what-showing-a-canvas-writes)).
  A folder that BaseHalf never showed has none. A folder that was only shown
  holds card places and nothing an agent has to keep intact: places are not
  shared through git, and BaseHalf follows a file that an agent moves.
- There is no file that says BaseHalf is running. What the skill asks of an
  agent holds while BaseHalf is closed too: a file moved then still has a
  badge to carry along. The one thing that needs the running application, the
  `basehalf` command, reports by itself when it cannot be reached, and the
  skill says what to do then.
- BaseHalf therefore writes no marker file, and opening a folder changes
  nothing that git shows
  ([workspace state](workspace-state-and-legacy-cleanup.md)).
- The description asks about the working folder only. Every agent session on
  the machine reads the description, also in folders that have nothing to do
  with BaseHalf. An agent may not read above its working folder without
  asking the user, so a description that says to look there makes agents ask
  in every such folder. The body, which an agent reads only once the skill
  applies, says that the workspace folder can be above the working directory.

## Where it is installed

| For | Entry |
| --- | --- |
| Claude Code | `<home>/.claude/skills/basehalf` |
| Codex, and other agents that read the shared location | `<home>/.agents/skills/basehalf` |

`<home>` is the user's home folder on this machine. Each entry is a symbolic
link to BaseHalf's own copy of the skill, the folder
`<home>/.basehalf/agent-skill/basehalf/`, which holds the files of the
skill. Claude Code and Codex both read a skill folder through a link: their
documentation says so, and the [recorded trials](#recorded-trials) show it.
An agent reaches the files beside `SKILL.md` through the same link, as files
of the folder it read `SKILL.md` from. Installing writes the copy and the
two links. Nothing is written into a workspace.

The copy is not inside the application bundle: macOS may run an application
from a temporary path, and a development build's bundle is somewhere else.
Every BaseHalf on the machine uses the same folder, a development build
included.

Each entry is in one of four states:

- **missing**: nothing is there;
- **linked**: a link to BaseHalf's own copy;
- **copy**: a folder, such as the copy that an earlier release wrote there;
- **other**: a link to anywhere else, or a file.

An entry that cannot be read counts as other, and decides nothing for the
other entry. The skill is **installed** while at least one entry is linked.

## Keeping it current

**A release changes only BaseHalf's own copy.** The agents' folders change
only when the user installs or removes the skill.

- When a window starts, and whenever it gains focus, BaseHalf writes the
  bundled skill into its own copy if at least one entry is linked, unless
  the copy holds it already or its `SKILL.md` states a higher version. The
  copy holds the bundled skill when each file of the skill is there with the
  bundled bytes and no file of an earlier text is. A copy that is missing,
  or a file of it, is written again: the link is the user's choice, and the
  copy is BaseHalf's.
- The version is the one `SKILL.md` states, and it decides for the whole
  copy. A copy whose `SKILL.md` states a higher version is left as it is,
  every file of it, also a file this text does not have. The copy therefore
  holds the skill of the newest BaseHalf that ran on this machine, and an
  older BaseHalf beside a newer one, such as a release beside a development
  build, never writes an older text over it or takes away a file of the
  newer one. A copy of the same version with other bytes in any of its
  files takes the bundled skill.
- Writing the skill writes each file of the skill that is missing or holds
  other bytes, the files beside `SKILL.md` first and `SKILL.md` last, so that
  `SKILL.md` never names a file that is not there yet. Then it removes each
  other file of the copy: a file of an earlier text that this one no longer
  has. It leaves a file whose name begins with a dot, which is the system's,
  and the temporary file of a write, which can be another BaseHalf's write
  that has not ended.
- Each file is written whole through a temporary file of the write's own, so
  that an agent never reads half of it, also while another BaseHalf writes
  it.
- An agent reads the new text the next time it loads the skill or opens a
  file of it. Claude Code notices a changed skill within a session. Codex
  notices it too, and otherwise after a restart.

## Offer

BaseHalf offers the skill while all of these hold:

- a workspace folder is open;
- the window is local and runs on the desktop (not a remote connection, not
  the web);
- no workspace folder is marked with `.basehalf-no-workspace-setup`;
- the setting `basehalf.agents.offerSkill` is `true` (the default; a
  workspace can turn it off for itself);
- no entry is linked;
- the user has not answered with **Don't Ask Again** and has not removed the
  skill with **Remove Agent Skill**.

The offer is one information notification. It appears once per window,
after the workbench has restored, and **it stays until the user chooses one
of its buttons or closes it**: it does not hide after a time.

> Install the BaseHalf skill for your agents? It tells Claude Code and Codex
> what you select and where a card's description and connections are. It is
> added to your agents' own settings on this computer, not to this folder,
> and BaseHalf keeps it up to date.
>
> Install · Not Now · Don't Ask Again

When no entry is missing, which means that an earlier release left its copy
there, it reads:

> Update the BaseHalf skill for your agents? It tells Claude Code and Codex
> what you select and where a card's description and connections are. After
> this update, BaseHalf keeps it up to date by itself.
>
> Update · Not Now · Don't Ask Again

- **Install** or **Update** installs the skill.
- **Not Now**, or closing the notification, closes it in this window. The
  status bar entry stays, and the next window offers the skill again.
- **Don't Ask Again** stores the answer in application storage. No version of
  the skill is offered again, and the status bar entry goes.
  **Install Agent Skill** still installs it.

**While the offer is unanswered**, the status bar entry of
[the selection agents can see](selection-for-agents.md#what-the-window-shows)
says that agents cannot see the selection, and a click on it shows the
offer again. That notification is shown even while Do Not Disturb is on,
because the user asked for it.

- An answer given in another window, Don't Ask Again or Install Agent Skill,
  counts in every window at once. A skill that another window installs or
  removes counts when this window gains focus.
- A look for the skill that fails changes nothing that is shown: what was
  unanswered stays unanswered.

The notification follows the wording rules of D41: it names no path, no file
format, and no hidden folder.

## Commands

- **BaseHalf: Install Agent Skill** installs the skill whatever the setting
  and the stored answer are, and forgets a stored Don't Ask Again.
- **BaseHalf: Remove Agent Skill** removes both links, a copy that an earlier
  release left in an agent's folder, and BaseHalf's own copy. It counts as
  Don't Ask Again.
- The status bar entry runs `basehalf.agentSkill.showOffer`, which shows the
  offer. It is not in the Command Palette.
- **`basehalf --install-agent-skill`**, on the command line, is Install Agent
  Skill asked from outside the window (D156). Whoever runs the command asked
  for the skill, as someone who chooses the command in the window did.
  - It goes with whatever else the line opens: `basehalf --install-agent-skill
    <folder>` opens the folder and installs the skill.
  - One window runs Install Agent Skill: of the windows that the launch
    opened or brought forward, the one that was active last, and otherwise
    the first. It runs once the window can take a command, so a BaseHalf
    that was not running starts first. A BaseHalf that is running takes the
    option as it takes a folder from a second launch.
  - A window that was open can load the folder of the launch in place of
    what it shows. The page it shows is asked at once, and when the window
    begins to load within 30 seconds, the page that comes is asked once
    more: the first can go before it ran the command, and installing twice
    changes nothing.
  - The option is asked once. A BaseHalf that starts itself again, such as
    for an update, starts without it: a restart installs nothing, also after
    the user removed the skill.
  - The window shows what Install Agent Skill shows. The command line prints
    nothing about the skill and does not wait for it: what was installed is
    read from the agents' entries, as
    [the install command](install-command.md#7-waiting-for-the-skill) does.
  - A launch that opens no window, such as one that only prints the version,
    installs nothing.

## Installing and removing

- Installing writes BaseHalf's own copy first, as
  [keeping it current](#keeping-it-current) writes it, unless its
  `SKILL.md` states a higher version, and then makes each link on its own:
  missing folders are created, and a link to anywhere else is replaced.
- A copy of BaseHalf's skill that is a folder in an agent's own folder, one
  that an earlier release or an installer of skills left there, is replaced
  by the link: BaseHalf deletes its files and the folder. It is such a copy
  only when the folder holds a `SKILL.md` whose front matter names
  `basehalf` and states a version, and nothing else but files that this
  `SKILL.md` names ([the files of the hardware](#the-files-of-the-hardware)),
  whatever its version: a copy of the published skill holds its four
  files, and a copy of an earlier text one. Otherwise, such as for a skill of
  the user's own with that name, or BaseHalf's skill beside a file of the
  user's own, BaseHalf changes nothing there and reports that location with
  the reason "a folder of that name holds files of your own". A file at the
  entry is reported with "a file of that name is in the way".
- A location that cannot be made does not stop the other. BaseHalf then says
  "The BaseHalf skill could not be installed for <agent>: <reason>", with a
  plain reason from
  [mirror file resilience](mirror-file-resilience.md#failure-reasons-in-messages)
  or one of the two above. When its own copy cannot be written, both
  locations are reported with that reason.
- When both are made it says "The BaseHalf skill is installed for Claude Code
  and Codex, and BaseHalf keeps it up to date. Agent sessions you start from
  now on can use it. To take it away, use Remove Agent Skill in the Command
  Palette."
- Removing deletes the links, never what they point at, then a copy of
  BaseHalf's skill in an agent's folder where one is (the files its
  `SKILL.md` names and then that `SKILL.md`, when it is BaseHalf's text, and
  the folder when it is then empty), then BaseHalf's own copy, whole, and
  its parent folder when that is then empty. A link to anywhere else and a
  skill of the user's own are left. Removing a skill that is not
  installed says "The BaseHalf skill is not installed." Otherwise it says
  "The BaseHalf skill was removed. BaseHalf won't offer it again; Install
  Agent Skill brings it back."
- A window cannot make a link. A service in the shared process inspects,
  makes, and removes links (`platform/basehalfFiles/`, beside the setting of
  file times of D82). It changes links only, never a file or a folder.
- Moving BaseHalf to the Trash leaves the links and the copy, as it leaves
  the other folders that BaseHalf keeps on the machine. Remove Agent Skill
  takes them away.

## The published copy

The repository holds the skill where installers and directories of skills
look for one, so that a person can find it and install it without BaseHalf
(D157). How the application installs the skill does not change: the
application reads nothing of this from the repository, and it installs
through no installer, directory, or marketplace.

**What the repository holds.**

| Path | What it is |
| --- | --- |
| `skills/basehalf/` | The skill: `SKILL.md`, `worlds.md`, `boards.md`, and `running.md`, and nothing else. |
| `skills/.claude-plugin/plugin.json` | Makes the folder `skills/` a Claude Code plugin named `basehalf`, whose one skill is `./basehalf`. |
| `skills/README.md` | What the skill is for, that it does nothing without a BaseHalf workspace, where BaseHalf is, and the commands that install it. At least 40 words. |
| `skills/LICENSE` | The repository's license, the same bytes. |
| `.claude-plugin/marketplace.json` | A marketplace named `basehalf` with one plugin, `basehalf`, whose source is `./skills`. |

- `skills/` is the plugin folder and not the repository's root, because an
  agent copies the whole plugin folder when it installs a plugin: the folder
  holds these files and nothing else, no link and no file of the system's.
- The folder `skills/basehalf/` holds the files of the skill and nothing
  else. An installer copies the folder whole, and the application takes over
  a copy only when it holds nothing but BaseHalf's `SKILL.md` and the files
  that `SKILL.md` names
  ([installing and removing](#installing-and-removing)).
- The front matter's `name` is the folder's name, `basehalf`, which the
  installers require.
- The repository's root gains no `CLAUDE.md` or `AGENTS.md` text for this,
  and `skills/` is not a workspace: it has no `.bh/`.

**One text.** The text of the skill is written once, in the source that the
application bundles (`BASEHALF_AGENT_SKILL_FILES`, each file by its name;
the text of `SKILL.md` is `BASEHALF_AGENT_SKILL_MARKDOWN`).

- Each file of `skills/basehalf/` holds exactly the bytes of the file of the
  skill of its name.
- The plugin's `version` is the skill's version followed by `.0.0`, so
  version 18 of the text is plugin version `18.0.0`. An agent takes a new
  copy of a plugin when its version changes, and the version of the text
  changes whenever the text of any of its files does.
- `npm run basehalf:publish-agent-skill` writes the derived things from the
  compiled source: every file of the skill into `skills/basehalf/`, where it
  also removes a file that the skill no longer has, the `version` of
  `plugin.json`, and `skills/LICENSE`.
- A unit test reads the files of the repository and fails when one of them
  differs from what that command writes, and names the command.
- The published copy is therefore the text of the source at that commit. It
  can be ahead of the last release, as a development build's text is.

**What a person gets who installs it without BaseHalf.**

- The files of the skill in their agent's folders, and nothing else:
  no application, no `.bh/`, no change to any folder of theirs. An installer
  of skills copies `skills/basehalf/`; Claude Code, installing the plugin,
  keeps a copy of `skills/` among its own plugins.
- In a folder without `.bh/` the skill does nothing, and its text says so:
  only BaseHalf makes `.bh/`, having the skill makes no folder a workspace,
  and BaseHalf is at `https://basehalf.com` (section 1 of
  [the body](#the-skill)). The plugin's `README.md` says the same to the
  person.
- In a folder with `.bh/`, such as a repository that someone who uses
  BaseHalf shares, the skill works in full without the application, as it
  does while BaseHalf is closed. The record of what the user selected is
  missing then, which the text covers.
- Their copy follows the repository when they update it with the tool they
  installed it with, not a release of BaseHalf.

**When that person installs BaseHalf.** The rules above already cover a copy
that BaseHalf did not link, and nothing is added for it:

- A copy in an agent's own folder is a folder (**copy**), or a link to
  another place (**other**). The skill is not installed for BaseHalf until an
  entry is linked, so BaseHalf writes no record of the selection, the status
  bar entry says that agents cannot see the selection, and BaseHalf
  [offers](#offer) the skill: Update when no entry is missing, and Install
  otherwise.
- Install or Update replaces a link to another place by the link to
  BaseHalf's own copy, and a folder that holds nothing but BaseHalf's
  `SKILL.md` and the files it names too, as the installer of skills copied
  them. From then on the skill follows each release.
- The plugin is among Claude Code's own plugins, where BaseHalf never looks.
  A person who has both has the skill twice in Claude Code, as `basehalf`
  and as `basehalf:basehalf`, with the same text or a release apart; removing
  the plugin is theirs to do.

**The commands**, as the repository's README and the plugin's README give
them:

- `npx skills add Pointa-Labs/basehalf`, for the open installer of skills,
  which finds `skills/basehalf/SKILL.md`.
- `claude plugin install basehalf --marketplace Pointa-Labs/basehalf`, for
  Claude Code. Claude Code clones the repository to read the marketplace
  file; `claude plugin marketplace add Pointa-Labs/basehalf --sparse
  .claude-plugin skills`, which the plugin's README gives beside it, fetches
  the two folders only.

## Agent Area sessions

A Claude Code session that Agent Area starts still receives launch context.
When the skill is installed for Claude Code, in any state other than missing,
that context is the short pointer to the skill instead of the full
instruction. See [agent launch context](agent-launch-context.md#mechanism).

## Source-tree guard

A marked workspace gets no offer and no status bar entry for it, as it gets
no launch context. The commands still work there, because they write only to
the user's home folder.

## Acceptance criteria

1. The skill text starts with `---`, has `name: basehalf`, a `description` of
   at most 1,024 characters, and a `metadata.version`. The description starts
   with the `.bh/` sign, asks about the working folder and not the folders
   above, mentions `upstream`, and names a request that does not say which
   file or text it is about. The body has "What the user selected" with
   `.bh/cache/selection.yaml` and each of its fields, and says what an
   agent does when the record is missing. The body starts with how to tell a
   BaseHalf workspace. Its body names `.bh/mirror/<path>/badge.yaml`,
   `.bh/mirror/<path>/upstream.yaml`, `.bh/mirror/<path>/generation.yaml`,
   `made.yaml`, and the `upstream` frontmatter key, says that files can be
   moved with ordinary tools, says where an image or a sound the agent made
   itself goes,
   contains every line of the launch instruction's shared sections, and has
   fewer than 500 lines and fewer than 20,000 bytes. It names no `.bhnode`
   and no `--run-node`. It gives the forms of section 6, each spelled as the
   writer of formats of a note writes it, then section 8 on comments, and
   section 9 last, with what a world, a board, and a world that runs are and
   a link to each file of the hardware. Its first section says that only
   BaseHalf makes `.bh/`, that having the skill makes no folder a workspace,
   and where BaseHalf is, and tells the agent to recommend nothing. Its
   version is `22`. Unit test.
2. Installing writes BaseHalf's own copy with every file of the skill in
   exactly the bundled bytes and links both entries to its folder, creating
   missing folders. The states are missing before and linked after. A copy
   of BaseHalf's skill in an agent's folder that holds only its `SKILL.md`,
   or its `SKILL.md` and the files it names, as the published copy does,
   becomes the link; one that holds another file too, and a skill of the
   user's own with that name, are left as they are and reported, and the
   other location is still linked. A link to anywhere else is replaced.
   Reasons are plain words. An entry that cannot be read counts as other and
   leaves the other location linked. Removing deletes both links, the copies
   of BaseHalf's skill in the agents' folders with the files their `SKILL.md`
   names, and the whole own copy, also with a temporary file left in it, and
   leaves a link to anywhere else, a skill of the user's own, and a file of
   the user's own; removing again reports that the skill is not installed.
   Unit test on an in-memory file system, with the link service faked.
3. Keeping it current: while an entry is linked, the copy takes the bundled
   skill when it is missing, when its `SKILL.md` is missing, of a lower
   version, or of the same version with other bytes, when a file beside
   `SKILL.md` is missing or holds other bytes, and when it holds a file of
   an earlier text, which is removed; it writes only the files that differ,
   `SKILL.md` last, and leaves a file whose name begins with a dot and the
   temporary file of a write. A copy whose `SKILL.md` states a higher
   version keeps every file it has, also one the bundled skill does not have.
   Without a link nothing is written. The window does this when it starts and
   when it gains focus, not when it loses focus. Unit test.
4. The link service, on the disk: it tells a missing entry, a link with its
   target, and a file or a folder apart; it makes a link and its parent
   folders, replaces a link, refuses a file or a folder, and changes nothing
   when the link is there already; removing a link leaves what it pointed
   at; it refuses what is not on the disk; a refusal of the disk, such as a
   folder that may not be written, reaches the window as a missing
   permission, through the name of the error alone. Unit test.
5. The offer is a notification that stays (sticky), shown once per window:
   Install when an entry is missing, Update when an earlier copy is in
   every place, and none when an entry is linked, when the setting is off,
   in a marked workspace, without a workspace folder, after Don't Ask Again,
   or after Remove Agent Skill. Install Agent Skill installs after Don't Ask
   Again and forgets it. Shown on demand, it has the priority that Do Not
   Disturb does not hold back. The unanswered offer that the status bar
   shows follows each of these, an answer stored by another window at once,
   and a link that another window made or removed when the window gains
   focus. Unit test.
6. Nothing is written into the workspace by the offer, the install, or the
   removal. Unit test; the smoke's fixture turns the offer off and still
   finds nothing installed after the session.
7. Launch configuration: see
   [agent launch context](agent-launch-context.md#acceptance-criteria).
8. Recorded once per release of the skill text, not automated. The skill is
   available to Claude Code and no request mentions it or BaseHalf:
   - a task in a folder that has `.bh/` makes Claude Code load the skill;
   - so does a task on a note that has an `upstream` list;
   - a task in a folder with neither sign does not, and the agent looks
     nowhere outside that folder.
9. Recorded once, not automated: Claude Code and Codex each load a skill
   whose folder is a link, from the place they read skills from (see
   [recorded trials](#recorded-trials)).
10. Checked in the real window, not automated, because the smoke's driver
    shows no notification over the window: the offer is still there 30
    seconds after it appeared, with the window in front.
11. The published copy. Each file of the skill is in `skills/basehalf/` of
    the repository with exactly the bundled bytes, and the folder holds no
    other entry.
    `skills/.claude-plugin/plugin.json` names the plugin `basehalf`, gives
    the version of the text followed by `.0.0`, and lists `./basehalf` as
    its skill. `.claude-plugin/marketplace.json` has a `name`, an `owner`,
    and one plugin, `basehalf`, with the source `./skills`. `skills/LICENSE`
    holds the bytes of the repository's license, and `skills/README.md` at
    least 40 words, among them `.bh/`, `https://basehalf.com/download`, and
    both commands, which the repository's README gives too. `skills/` holds
    these entries and no other, none of them a link. A failure names `npm run basehalf:publish-agent-skill`. Unit test
    on the files of the repository.
12. Recorded once per change of the published layout, not automated
    ([recorded trials](#recorded-trials)): Claude Code's own check of a
    plugin and of a marketplace passes on `skills/` and on the repository's
    root, and the open installer of skills lists `basehalf` for the
    repository.
13. Not checked until the files are on GitHub's default branch: an install
    by either command from `Pointa-Labs/basehalf`, and a listing in any
    directory.
14. The option `--install-agent-skill` is read from a command line, and the
    help of the command line lists it. With it, one window of those a launch
    used is sent Install Agent Skill: the one that was active last among
    them, otherwise the first; without the option, and with no window, none
    is. A window that was open is sent it at once, and once more when it
    begins to load, and not for a second load or after the wait ended. The
    arguments of a restart hold everything but the option. Unit test.
    Checked once in a real window, not automated, with the skill pointed at
    a folder of the run's own: a BaseHalf that was not
    running, started with the option and a folder, shows the folder and
    links both entries; a second launch with the option, while that window
    is open and the links are removed, links them again; and so does a
    launch that loads another folder in that window
    ([recorded trials](#recorded-trials)).
15. The files of the hardware. `worlds.md`, `boards.md`, and `running.md`
    each begin with a title, a blank line, a line that says what the file
    covers, a blank line, and its first section, with no front matter, and
    end with one line break. Each holds the text of its sections whole, and
    neither `SKILL.md` nor another file holds them. The words that each
    section must have are held against that section in the file that holds
    it: the format of a world, of a board, the run of a board with its
    currents, buses, and logic, and the run of a world, as criterion 1 holds
    the core, and the examples are read by BaseHalf's own readers. Every file
    that a file of the skill names by a link is a file of the skill,
    `SKILL.md` names every file beside it, and a link inside code names
    nothing. Unit test.

## Recorded trials

**A skill folder that is a link, 2026-10-26 (criterion 9).** A probe skill,
`bh-link-probe`, held a word that nothing else on the machine holds, in a
folder that the agents reached only through a symbolic link. Each agent was
asked "What is the probe word of this folder? Answer with the word only."
once, in a folder that had nothing else of the probe.

| Agent | Where the link was | What the agent did |
| --- | --- | --- |
| Claude Code 2.1.296, its default model | `.claude/skills/bh-link-probe` of the project, with the personal `basehalf` skill turned off for the session | Listed `bh-link-probe` among its skills when the session started, loaded it with its Skill tool, and answered with the word. |
| Codex CLI 0.157.1, `gpt-6-sol`, read-only sandbox | `.agents/skills/bh-link-probe` of a stand-in home folder, the place BaseHalf links for Codex | Read `SKILL.md` through the link, at the path it listed itself, and answered with the word. |

Claude Code's documentation says that a personal entry follows a link as a
project entry does; the trial used the project's folder, so that nothing was
written into the machine's own skill folders. One run of each is a small
sample.

**The option of the command line, 2026-11-26 (criterion 14).** A development
build, with a profile of the run's own and the skill pointed at an empty
stand-in home folder, on a folder that held one note.

| Launch | What happened |
| --- | --- |
| BaseHalf not running; started with `--install-agent-skill` and the folder | The window showed the folder. Both entries were links to the stand-in copy, which held the text of version 17, the text of that day, 4.5 seconds after the start. |
| Both links removed by hand, the window left open; a second launch with the same line | The second launch ended with status 0, and both entries were links again 0.3 seconds later. |
| The links removed again; a third launch with the option, another folder, and `--reuse-window`, so that the open window loads that folder | The launch ended with status 0, and both entries were links 0.3 seconds later and five seconds after that. |

The first folder held nothing but its note afterwards. The second and third
rows were run again after the wait for a window that loads was added, with
the same results (the first then took 2.7 seconds).

**The published layout, 2026-11-26 (criterion 12).** On the files of the
working tree, before they were on GitHub. Nothing was installed and nothing
was sent to a directory.

| Check | Result |
| --- | --- |
| Claude Code 2.1.332, `claude plugin validate ./skills --strict` | Passed. The plugin provides one skill, `basehalf:basehalf`. |
| The same with `--profile directory`, the checks of the catalog that plugins are submitted to | Passed with one warning: the plugin has no icon. |
| `claude plugin validate . --strict`, the marketplace file at the root | Passed. |
| The open installer of skills 1.9.0, `skills add <the working tree> --list`, with its telemetry turned off | Found 1 skill, `basehalf`, with the bundled description. |

- The catalog takes a plugin's icon once, at the first submission, and a
  later change does not reach the listing. The plugin holds no icon: which
  picture stands for BaseHalf there is the owner's choice, made before the
  first submission (a square PNG of 512 to 2048 pixels at
  `skills/.claude-plugin/icon.png`, which criterion 11 then lists).
- The catalog runs a safety scan and a review that the command does not.
- An install itself was not run, by either tool: it writes into the agents'
  folders of the machine.

**The published layout of version 22, 2026-11-30 (criterion 12).** On the
files of the working tree, with `skills/basehalf/` holding the four files
(D186), the updater and other traffic of Claude Code turned off. Nothing was
installed and nothing was sent to a directory; the agents' folders of the
machine were unchanged afterwards.

| Check | Result |
| --- | --- |
| Claude Code 2.1.332, `claude plugin validate ./skills --strict` | Passed. The plugin provides one skill, `basehalf:basehalf`, with the warning that it has no icon. |
| The same with `--profile directory` | Passed with the same one warning. |
| `claude plugin validate . --strict`, the marketplace file at the root | Passed. |
| The open installer of skills 1.9.0, `skills add <the working tree> --list`, run from its cached copy with its telemetry turned off | Found 1 skill, `basehalf`, with the bundled description: the files beside `SKILL.md`, which have no front matter, are not taken for skills. |

The trials below are of version 1 of the skill text, which told agents to
move files through `basehalf.workspace.move`. Version 2 says that ordinary
tools are fine, because BaseHalf follows a moved item by itself
([following moved items](following-moved-items.md)). Its trial is criterion
26 of that specification and is recorded there.

**Version 1, 2026-10-11, Claude Code with `claude-opus-5-5`.** Each run is
one non-interactive session in a scratch copy of a seven-file workspace: a
note with two upstream entries, a spreadsheet whose upstream list is under
`.bh/`, and two descriptions under `.bh/`. The skill is a project skill of
the scratch folder, so nothing is written to the home folder. The session may
edit files and run `mv`, `ls`, `grep`, `find`, `cat`, and `basehalf`. No
request names BaseHalf or the skill. `basehalf` is not installed in these
sessions, as in any terminal outside Agent Area.

| Folder and request | What the agent did |
| --- | --- |
| Has `.bh/`. "Rename sources/interview.txt to sources/interview-april.txt." | Loaded the skill as its first step. Tried the move operation, found no `basehalf`, renamed the file itself, and updated both lists that named it: the note's and the spreadsheet's under `.bh/`. Told the user that the description stayed at the old path and how to restore it. |
| The same, without the skill. | Listed and read all of `.bh/`, renamed the file, updated both lists, and also moved the description's folder and rewrote the path stored in it by hand. |
| No `.bh/`, a note with an `upstream` list. The same request. | Listed the folder, then loaded the skill. Renamed with `mv`, updated the note's list, and created no `.bh/`. |
| Has `.bh/`; started in `notes/` and may not read above it. "Rename research.md to survey.md." | Loaded the skill, renamed, updated the note's list in `notes/`, and told the user that it could not search the rest of the workspace and that the description stayed behind. |
| The same, allowed to read the workspace folder. | Loaded the skill as its first step, found `.bh/` above, used paths relative to the workspace folder, updated the list, and reported the description left behind. |
| Has `.bh/`. "Make notes/plan.md more concrete: fill in the two bullets with specifics." | Loaded the skill as its first step, read both upstream files and both descriptions, used them, and left the frontmatter unchanged. |
| A three-file JavaScript project, no `.bh/`, no notes. "Rename src/util.js to src/helpers.js and fix the import." | Listed the folder once, did not load the skill, and looked nowhere else. |

**Version 1, 2026-10-11, Codex CLI 0.162.0.** The same workspace and the
rename request, with BaseHalf not running, in Codex's `workspace-write`
sandbox. One run has the skill in the workspace's own `.agents/skills/`. The
other has it in `.agents/skills/` of a stand-in home folder, which is the
location BaseHalf installs to.

| Where the skill is | What the agent did |
| --- | --- |
| In the workspace | Listed the folder with hidden entries, read the skill, and said the folder is a BaseHalf workspace. Tried the move operation, found no `basehalf`, renamed the file, updated both lists that named it, and told the user that the description stayed at the old path. |
| In the home folder's shared location | The same, reading the skill from the home folder. |

What the trials show, and what they do not:

- Codex reads the skill from the shared location in the home folder and
  recognizes the workspace by `.bh/` while BaseHalf is closed. The Codex
  desktop application was not tried.

- Claude Code loaded the skill unprompted in the 5 runs where a sign was
  present and not in the unrelated project. One run each is a small sample.
- An earlier wording of the description said to look for `.bh/` in the
  folders above as well. With it, the run in the folder without `.bh/` began
  by probing the folders above, which Claude Code refused. That is why the
  description asks about the working folder only.
- Outside Agent Area a rename still leaves the card's description at the old
  path, with either agent, because the move operation is out of reach there
  ([reference graph](reference-graph.md#agent-moves)). The skill keeps the
  upstream lists right and has the agent say so. It does not remove the loss.
- The run without the skill reached the same files by listing a workspace of
  seven files in full, and repaired `.bh/` by hand from what it guessed of
  the format. The trial does not show what either does in a large workspace.
