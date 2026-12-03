# The selection agents can see

Status: Active (2026-10-14; a selected draft, 2026-10-22 for D63; text in a
PDF or a book, 2026-10-25 for D81; the entry while the skill is not
installed, 2026-10-26 for D83; a toggle's child, 2026-11-02 for D110; the
Changes view, 2026-11-04 for D119; the setting that shares the selection,
2026-11-21 for D147; a part of a world, and the file of a part taken from
another world file, 2026-11-29 for D161; a part or a net of a board,
2026-11-29 for D162; a part or a net of a board's schematic, 2026-11-30 for
D194; several objects of a world, 2026-12-03 for D215)
Decisions: [D57](../decisions.md#d57--agents-can-read-what-the-user-selected-and-the-window-shows-it-new-2026-10-14),
[D63](../decisions.md#d63--a-generated-file-is-its-card-new-2026-10-22),
[D81](../decisions.md),
[D83](../decisions.md#d83--the-agent-skill-is-a-link-to-basehalfs-own-copy-which-follows-each-release-and-its-offer-stays-until-it-is-answered-new-2026-10-26),
[D110](../decisions.md#d110--what-rich-shows-of-a-note-is-what-its-file-keeps-and-rich-offers-nothing-the-file-cannot-keep-new-2026-11-02),
[D147](../decisions.md#d147--a-folder-opens-with-the-arrangement-of-its-agent-area-and-every-session-starts-anew-new-2026-11-21),
[D161](../decisions.md#d161--a-world-is-a-card-that-opens-into-3d-built-by-basehalfs-own-engine-from-a-file-of-steps-new-2026-11-29),
[D194](../decisions.md#d194--a-board-has-a-schematic-that-basehalf-draws-from-its-parts-and-nets-and-that-shows-the-circuit-working-while-the-board-runs-new-2026-11-30),
[D215](../decisions.md#d215--the-world-view-has-two-states-arrange-and-run-shows-the-ground-the-axes-and-near-and-far-and-one-handle-moves-and-turns-what-is-selected-new-2026-12-03)
Related: [agent skill](agent-skill.md),
[BaseHalf's Settings](settings-pages.md#agent-area),
[PDFs and books](documents-and-books.md),
[worlds](worlds.md#the-world-view),
[boards](boards.md#the-board-view),
[workspace state and legacy cleanup](workspace-state-and-legacy-cleanup.md),
[canvas selection and arrangement](canvas-selection-and-arrangement.md),
[canvas card name](canvas-card-name.md),
[note rendering](note-rendering.md),
[layout controls](layout-controls.md)

## The rule

**What the user selected is what an agent can see.** On a canvas that is the
folder of the canvas, unless the user selected cards. In a note it is the
note, unless the user selected text in it. One rule holds for every kind of
card.

**The window always shows what agents can see.** At the right end of the
status bar, under the Agent Area, BaseHalf shows the name of what is
selected, or the start of the selected text, or how many cards are
selected. It is a reminder and nothing else: it has no button and does not
open. When agents can see nothing because the
[BaseHalf skill](agent-skill.md) is not installed, the entry says so until
the user installs the skill or declines it, and a click on it offers the
skill.

## Problem

On 2026-10-14 the user made a new note, typed "什么是因子" into it on its
card, switched to Claude Code in the Agent Area, and wanted to say only
"improve this". The agent could not know which note, nor where in it. The
user had to name the note and say where the new text goes.

An editor such as VS Code tells an agent in its terminal which file is open
and what is selected, through the agent's IDE integration. BaseHalf's notes
are edited on their cards and in Card Detail, by editors of BaseHalf's own,
which no such integration sees. Codex and most other agents have no
integration that a terminal reaches by itself.

Earlier releases recorded the user's position for agents
([D35](../decisions.md#d35--the-focus-mirror-is-removed-new-2026-09-27-its-non-goal-of-a-live-signal-revised-by-d57) lists
why it was removed). [D57](../decisions.md#d57--agents-can-read-what-the-user-selected-and-the-window-shows-it-new-2026-10-14)
says what differs in this record.

## Goals

- An agent working in a BaseHalf workspace can learn what the user selected
  there, without the user naming it.
- Every agent that reads the [BaseHalf skill](agent-skill.md) can learn it:
  Claude Code, Codex, and others, in the Agent Area or in any terminal.
- The user sees on screen, at all times, what agents can see.
- Nothing that git shows changes.

## Non-goals

- Making an agent read the record. An agent decides when a task needs it.
- The position of the cursor in a note when no text is selected.
- Telling a running agent that the selection changed. An agent reads the
  record when it needs it.
- What is selected in the sidebar, Source Control, a terminal, or an editor
  tab. Only the canvas and Card Detail are recorded.
- Remote windows and the web, where the skill cannot be installed
  ([agent skill](agent-skill.md#offer)).

## What is recorded

| What the user did last | Recorded | Shown |
| --- | --- | --- |
| Shows a canvas and selected nothing on it | the folder of the canvas | the folder's icon and name |
| Selected one card, of any kind | the card | the card's icon and name, as its caption shows them |
| Opened a card for editing, or opened it in Card Detail, and selected no text | the card | the same |
| Selected text in a note, on its card or in Card Detail | the text, its note, and the lines it is on | a text icon and the start of the text |
| Selected text in a code file, on its card or in Card Detail | the text, its file, and the lines it is on | the same |
| Selected text in a PDF or a book in Card Detail | the text, its document, and the pages or the chapter it is in | the same |
| Opened a comment of a PDF, a book, or a note ([comments](comments.md#agents)) | the comment, by its file and its id | a comment glyph and the start of its words |
| Opened a world in its world view and selected nothing in it ([worlds](worlds.md#the-world-view)) | the world | the world's icon and name, as its caption shows them |
| Selected a face in the world view | the world, the object, the step that made the face, the face, and the point that was clicked; for an object taken from another world file, that file too | the world's icon, and the names of the object and the face |
| Selected an object in the world view, by a line of what is not right | the world and the object; for an object taken from another world file, that file too | the world's icon and the name of the object |
| Selected two or more objects in the world view | the world and each object, in the order they were selected; for one taken from another world file, that file too | the world's icon and "N objects" |
| Opened a board in its board view and selected nothing on it ([boards](boards.md#the-board-view)) | the board | the board's icon and name, as its caption shows them |
| Selected a part in the board view | the board, the part, and the point that was clicked | the board's icon and the name of the part |
| Selected a pad, a trace, or a via in the board view | the board, the net, for a pad its pin, and the point that was clicked; for a pad that no net names, the pin alone | the board's icon, and the name of the net, with the pin after it for a pad |
| Opened a board's schematic and selected nothing in it ([the schematic](schematic.md#pointing)) | the board | the board's icon and name |
| Selected a symbol, a pin, a wire, a label, or a flag in the schematic | the board and the part, or the net and for a pin its pin, with the schematic as the view; no point | as for the board view |
| Selected two or more cards | every selected card | "N cards selected" |

- **Only selecting changes it.** Moving the pointer, scrolling, zooming, and
  clicking into another part of the window, such as the Agent Area to type
  to an agent, change nothing. The selected text stays highlighted on its
  card or in Card Detail, in the grey of a selection that is not active.
- A click on empty canvas selects nothing, so the folder is recorded again.
  In Card Detail, a press on the page around the document, where no caret
  goes, ends a text selection as a press in the document does.
  Escape that ends the editing of a note leaves its card selected, so the
  card is recorded. Closing Card Detail records what is selected on the
  canvas.
- Showing another folder's canvas records that folder.
- Renaming, moving, or deleting a selected card ends its selection
  ([canvas card name](canvas-card-name.md)), so the folder is recorded.
- A connection that is selected selects no card; the folder is recorded.
- Card Detail's preview cannot be selected, and an image or a video holds no
  text to select: there the card is recorded. So is a selection that holds
  only white space, such as a selected image block or line break. A world
  shown in Source is recorded as a card, or as the text selected in it;
  only its world view records it as a world. In the world view, turning,
  moving, and zooming the world change nothing; a click on nothing and
  Escape record the world again. When the world is built again after its
  file, or a file it uses, changed, a face stays recorded while a face of
  its name is left on its object, and the world is recorded once none is;
  the record is written again when the selected object is then taken from
  another file, or from none. A board is recorded as a board by its board
  view alone, in the same way: moving, zooming, and turning the board over
  change nothing, a click on nothing and Escape record the board again,
  and after a build a part or a net stays recorded while the board has one
  of its name, a pad with the net it is in then. The board view and the
  schematic show one selection, and each records it as the view it is made
  in while that view is shown. Text in a
  PDF or a book is recorded once its selection has not changed for 30 ms
  ([PDFs and books](documents-and-books.md#what-agents-can-see)); when it
  ends, the document's card is recorded again.
- When the note changes while text is selected in it, such as when an agent
  writes it, the selection stays on the text it was on, and the record takes
  that text's new lines. A selection whose text the change rewrote covers the
  new text.
- An editor tab over the canvas changes nothing: the record keeps what was
  selected last.

## The record

**Where.** `.bh/cache/selection.yaml` in the workspace folder that holds what
is recorded. `.bh/cache/` is BaseHalf's machine-local working folder, which
its own ignore file keeps out of git
([workspace state](workspace-state-and-legacy-cleanup.md#what-basehalf-persists)).
A window with several workspace folders keeps one record, in the folder of
the canvas or the note the user is in, and removes it from the others.

**When it exists.** BaseHalf writes the record only while all of these hold:

- the [BaseHalf skill](agent-skill.md) is installed for at least one agent:
  its entry is a link to BaseHalf's own copy, which BaseHalf keeps at the
  text of its release ([agent skill](agent-skill.md#keeping-it-current));
- the user shares the selection: `basehalf.agents.shareSelection`, Share
  the Selection in BaseHalf's Settings, is on, as it is by default;
- the window is a local desktop window;
- the workspace folder is not marked with `.basehalf-no-workspace-setup`
  ([source-tree contract](spec-driven-development.md)).

**Share the Selection.** The setting is what a user lets an agent read, and
it is followed at once. Turned off, no record is written, the record of
this window is removed, and so is one that a window which ended without
closing left in a folder of this window; the entry of the status bar shows
no selection, since agents can see none. Turned on, the record of what is
selected now is written, and the entry shows it. The skill stays installed
either way, with what it tells an agent about cards. The skill tells an
agent what a missing record means ([agent skill](agent-skill.md#the-skill)).

When one stops holding, BaseHalf removes the record. It also removes it when
the window closes or the folder leaves the window, so a record that exists
belongs to a BaseHalf window that is open. A window removes only the record it
wrote: when the file holds something else, another window wrote it, and it
stays. After BaseHalf ends without closing its window, such as in a crash,
the record stays until a window of that folder writes its own, or finds the
skill missing and removes it. When two windows of one folder hold the same
record and one closes, the record is gone until the other is used again.

**Content.** YAML. Every string is written as a double-quoted scalar.

```yaml
# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.
selected: "text"
path: "notes/untitled.md"
first_line: 3
last_line: 5
text: "核心概念\nIR（原始需求）：用户想要什么（业务导向、模糊）"
```

- `selected` is `folder`, `card`, `cards`, `text`, `comment`, `world`, or
  `board`.
- `comment` has `path`, the PDF, the book, or the note; `comment`, the
  comment's `id` in its `comments.yaml`; `quote`, its passage, missing for a
  comment on a place of a page; and `text`, its words, empty for a
  highlight. It is recorded while the comment's note or the highlight's
  tools are open, and the record goes back to the document's card, or to
  the note's text, when they close ([comments](comments.md#agents)).
- `world` has `path`, the world file. While a face is selected it adds
  `object`, the object's name in the file; `step`, the step that made the
  face, which is the face's name before its first dot, with the number of a
  copy kept (`post#2`); `face`, the face's whole name, as a step of the
  file can write it; and `point`, where the click hit the face: three
  numbers `[x, y, z]` in the world's millimetres, each rounded to 0.001.
  While an object is selected and no face, it adds `object` alone
  ([worlds](worlds.md#the-world-view)). While several objects are selected,
  it adds the list `objects` in place of `object`, one entry for each, in
  the order they were selected (D215).

  ```yaml
  selected: "world"
  path: "enclosure.world.json"
  object: "shell"
  step: "hollow"
  face: "hollow.inside.body.-z"
  point: [-13, 13, 2]
  ```

  An object that the world takes from another world file
  ([worlds](worlds.md#objects-from-other-files)) adds `file` after
  `object`: the file the object's steps are in, relative to the workspace
  folder as `path` is, through however many files the object is taken. It
  is written with a face and with an object alone, since `step` and `face`
  are names of that file: the step to change is there. A file outside the
  workspace folder is written by the way there, beginning with `../`. An
  object with steps of its own has no `file`, and neither has one that
  could not be taken from its file.

  ```yaml
  selected: "world"
  path: "device.world.json"
  object: "lid"
  file: "parts/lid.world.json"
  step: "lip"
  face: "lip.side.2"
  point: [0, 47.8, 28.5]
  ```

  An entry of `objects` has the `object`, and after it the `file` where the
  object has one:

  ```yaml
  selected: "world"
  path: "device.world.json"
  objects:
    - object: "base"
    - object: "lid"
      file: "parts/lid.world.json"
  ```
- `board` has `path`, the board file. While a part is selected it adds
  `part`, the part's name in the file. While a pad, a trace, or a via is
  selected it adds `net`, the net's name in the file, and for a pad `pin`,
  the pin as a net of the file writes it, by the name the part gives it
  where it gives one (`U1.VIN`, `R1.2`); a pad that no net names has `pin`
  alone. With either it adds `point`, where the click hit: two numbers
  `[x, y]` in the board's millimetres, each rounded to 0.001
  ([boards](boards.md#the-board-view)).

  ```yaml
  selected: "board"
  path: "main.board.json"
  net: "GND"
  pin: "U1.GND"
  point: [-7.15, -2.3]
  ```

  While the schematic is shown ([the schematic](schematic.md#pointing)),
  `board` adds `view: "schematic"` after `path`, and has no `point`: a click
  in the schematic hits no place of the board. A part or a net is the same
  in both views; the view tells an agent that the user pointed at the
  circuit, which BaseHalf draws, and not at the copper (D194).

  ```yaml
  selected: "board"
  path: "main.board.json"
  view: "schematic"
  net: "LED"
  pin: "R5.2"
  ```
- `path` names the folder, the card, the world, the board, or the note of the text,
  relative to the workspace folder, with forward slashes, as the entries of an upstream list
  do. The workspace folder itself is `.`.
- `cards` has `paths`, a list of the selected cards in the order of the
  canvas's list order, instead of `path`.
- A note's file open in Card Detail, a file under `.bh/attachments/`, is
  recorded by its own path, as a card or as the document of its text; no
  field names its note ([files in notes](files-in-notes.md), rule 47).
- A selected draft is recorded as a `card`, by the path its file will have,
  and `draft: true` is added: there is no file at that path yet
  ([generation cards](generation-cards.md#drafts-and-missing-files)). Among
  `cards`, a draft is listed by that path like any card.
- `text` adds `first_line` and `last_line`, the first and last line of the
  note's file that hold the selection, counted from 1 and including the
  frontmatter, and `text`, the selected text as the note shows it: without
  Markdown marks, with one line break between blocks.
- Text selected on the left side of a file's Changes view adds `committed: true`:
  `first_line` and `last_line` are lines of that earlier version, which is the
  file's version in git and not the file now
  ([the changes of a file](changes-of-a-file.md), rule 15). Text on its right side
  is text in the file, as in Source.
- Text in a PDF adds `first_page` and `last_page` instead of the lines: the
  pages the selection begins and ends on, counted from 1. Text in a book adds
  `chapter`, the entry of the book's contents that the selection begins in,
  or nothing when the book has no contents for that place. `text` is the text
  as the reader shows it.
- Text longer than 10,000 characters is cut there, never inside a character,
  and `text_is_cut: true` is added. The lines are still complete.
- Characters that YAML does not allow in a file, such as U+2028, are written
  as `\u` escapes.

**Writing.** BaseHalf writes the record 200 ms after the selection settles,
only when its content changes, and replaces it whole, so an agent never
reads half of it. The status bar does not wait for it (see below). A window
that gains focus writes its own selection, so with two windows on one folder
the record is the one used last.

## What the window shows

The entry is in the status bar, at its right end, left of the entries that
are there already. It shows the icon and the text of the table above.

- One line, in the colour of other status bar text, as wide as its text. A
  text that does not fit ends with `…`.
- It ends where the entries to its right begin. While the Agent Area is
  shown, it takes at most 60% of the room from there to 8 pixels right of
  the Agent Area's left edge, so it stays at the right end. While the Agent
  Area is hidden, it is at most 240 pixels wide.
- It changes as soon as the selection does: measured in the real window,
  25 ms after a click on a card and 35 ms after text is selected. The record
  follows when the selection settles.
- A card shows the name and the glyph of its caption: a note's name has no
  extension ([canvas card name](canvas-card-name.md)), other files keep
  theirs, a generation card included, and a draft shows the name its file
  will have with the glyph of its kind.
- The start of the selected text is the text with each run of white space,
  line breaks included, made one space.
- A part of a world shows the world's glyph and, after it, the name of the
  object, a colon, and the name of the face: `shell: hollow.inside.body.-z`,
  or for several objects how many: `2 objects`.
  The world view shows the same at its bottom. The file of an
  object taken from another world file is not in the entry; the hover of
  the names in the world view adds it.
- A part of a board shows the board's glyph and, after it, the name of the
  part, or the name of the net, with a colon and the pin after it for a
  pad: `U1`, `GND`, `GND: U1.GND`. A pad that no net names shows its pin.
- Resting the pointer on the entry shows "Agents that use the BaseHalf skill
  can see this." A click on a selection does nothing.
- While the skill is not installed and its [offer](agent-skill.md#offer) is
  unanswered, the entry shows an eye with a line through it and "Agents
  can't see your selection". Resting the pointer on it shows "Install the
  BaseHalf skill so that agents can see what you select." A click shows the
  offer. It is an entry of the status bar's own kind, with a command, as
  wide as its text, so that the pointer, the keyboard, and screen readers
  reach it as they reach any entry with a command.
- The entry shows nothing in a marked folder, after a write failed, while
  Share the Selection is off, and without the skill once the offer does not
  apply: after Don't Ask Again, after Remove Agent Skill, or while the
  setting turns the offer off.

## The skill

The [agent skill](agent-skill.md#the-skill) describes the record:

- Its description adds that the skill applies when the user's request does
  not say which file or text it is about, such as "this", "here", or
  "improve it".
- Its body gets a section, "What the user selected", after "A card's badge":
  where the record is, what each field means, that it is what the user
  selected last in BaseHalf and that it exists only while BaseHalf is open,
  and that the user's own words win when they name something else.
- Its version became 3, so BaseHalf offered the update.
- Version 9 (D81) adds what `first_page`, `last_page`, and `chapter` mean
  for text in a PDF or a book.
- Since D83 the installed skill is a link to BaseHalf's own copy, which
  takes each release's text without an offer, so a new version no longer
  takes the record away.
- Version 16 (D147) says that the record is missing while the user does
  not share the selection, and that an agent then asks what the user means.

The [launch instruction](agent-launch-context.md) does not describe the
record: without the skill there is no record.

## Mechanism

**Sources.** The canvas workbench gathers what is selected and hands it to
`IBaseHalfAgentSelectionService` whenever any of it changes.

- *Cards.* The canvas scene tells the workbench the selected cards after
  every change of the selection, whatever made it
  (`IBaseHalfCanvasSceneDelegate.didChangeSelection`). The workbench keeps
  them with the scene they belong to.
- *The folder and Card Detail.* Each change of navigation state reports
  again: another folder's canvas, Card Detail opening, closing, or changing
  its projection.
- *Text in a note on its card.* The note editor reports every change of its
  selection, and also when it is rebuilt. 30 ms after they settle, the
  workbench asks it for the selected text. The text is the editor's text
  between the ends of the selection, with a line break between blocks and
  for a line break inside one. The lines come from the top-level blocks the
  selection begins and ends in, the smallest pieces whose Markdown the editor
  knows, and are narrowed as below.
- *A change made elsewhere.* The note editor is rebuilt from the file. The new
  editor gets the old document and carries the selection across the change:
  positions before the part that changed stay, positions after it move,
  text added at an end of the selection stays outside it, and an end inside
  a replaced part goes to the edge of what replaced it. The documents are
  compared without the names of their blocks, which follow their place.
  Without focus, the new editor draws the selection as not active.
- *Text in Card Detail's rich projection.* The webview works out the lines
  from what a save would write now, so edits made since the note was opened
  count, narrows them, and posts `basehalf.markdownRich.selectionChanged`
  30 ms after the selection settles. A block inside a toggle has lines of
  its own, from what a save would write for it, so a selection in a
  toggle's child starts from that child's lines. It sends at most one
  character more
  than the record keeps. A press on the page around the document collapses
  the editor's selection at its head: the browser drops the highlight there,
  and the editor would otherwise keep a selection that is no longer shown.
- *Text in Card Detail's source projection.* The editor's selection, read
  30 ms after it settles: its lines exactly, without a last line where the
  selection ends at its start, and its text up to one character more than
  the record keeps.
- *Narrowing* (`baseHalfSelectionLines`). The first line of the selected text
  is looked for in the lines of the block it begins in, and its last line in
  the lines of the block it ends in, each as the text a line shows: a link
  or an image by its text, without HTML tags, marks, or white space, with
  entities decoded. One found on exactly one line narrows that end;
  otherwise the end stays at the block's edge, which holds the selection.
- *Text in a PDF or a book in Card Detail.* The page of the PDF reader or the
  book reader posts the selected text 30 ms after the selection stops
  changing, with the pages it is on or the chapter it begins in, and an
  empty selection when it ends. It sends at most one character more than
  the record keeps.
- *A part of a world.* The world view tells Card Detail the world's path
  when it opens and, at each click, what is selected: the object, the face
  by its name, and the point where the line under the pointer met the
  body's mesh, worked out in the window; and, for an object the engine
  took from another file, that file, which the engine names by its path
  and the view writes from the workspace folder. It tells it again when a
  build ends a selection or changes the file of the selected object.
- *A part of a board.* The board view tells Card Detail the board's path
  when it opens and, at each click, what is selected: the part, or the net
  and the pin, and the place of the board under the pointer, worked out
  in the window from the shapes the engine answered. It tells it again
  when a build ends a selection or puts a selected pad into another net.
  The schematic tells the same of the one selection the two views share,
  with its view and without a point, at each change of it, whichever view
  made it (D194).
- What a view of Card Detail told counts only while that view is the one
  shown and the file is the one Card Detail shows
  (`baseHalfAgentSelectionOfDetail`).
- Text is used only while the note it is in is the one being edited on its
  card, or the one Card Detail shows. Each projection of Card Detail keeps
  its own text, and the one shown counts.

**Showing.** The service hands the status bar a new selection as soon as it
is given one, while the skill is installed and the folder is not known to
be marked; the record follows.

**Writing.** The service writes the record 200 ms after the last change it
was given. It looks for the marker of the source tree each time, writes
BaseHalf's ignore file first when it is missing, checks that no part of the
path under `.bh/` is a symbolic link, creates `.bh/cache/`, and writes the
file through a temporary file named with `.basehalf-tmp`, which the ignore
file also hides. It writes only when the content differs from what it wrote
last, or when the window gained focus since. When a write fails, it removes
what it wrote before, so nothing is stored that the window does not show. It
checks whether the skill is installed when it starts, when this window
installs or removes the skill, and when the window gains focus; a check that
ends after a later one is ignored. It reads `basehalf.agents.shareSelection`
at each write and writes or removes at once when the setting changes. Each
time it finds the skill missing or the setting off, it removes records left
in the folders of its window.

**Removing.** Before removing its record, the service reads the file and
removes it only when it holds what this window wrote. Closing the window
waits for the removal.

**Quiet writes.** BaseHalf's working files under `.bh/cache/` are left out of
file watching by default (`files.watcherExclude`), so a write wakes neither
git nor the canvas. The canvas also ignores a change of files that are all
under `.bh/cache/`, for a user who changes that setting: the canvas of a
workspace folder holds `.bh/` and would otherwise draw again. The one part of
`.bh/cache/` that BaseHalf watches is `generation/`, the task records of
generations ([generation cards](generation-cards.md#the-task-record)).

**The highlight.** The note editor on a card draws the selection itself
while focus is in another part of the window, because the browser drops the
highlight of a selection when another element of the page takes focus. While
the window is in the background, the browser's own highlight stays. Card
Detail's rich projection is a frame that keeps its selection when it loses
focus, but the browser draws it then in a colour close to the page's own
dark background; the frame styles the selection of an editor without focus
in a neutral grey instead. The source projection draws it as an editor
without focus does.

**The entry.** `BaseHalfAgentSelectionStatusContribution` adds a right-aligned
status bar entry with the highest priority, so it is the leftmost of the
right group, and draws its content itself: the glyph that the caption of a
card draws (`renderBaseHalfItemGlyph`, shared with the canvas) and the text.
It sets the entry's largest width from the room under the Agent Area
whenever the Agent Area or the status bar changes size or visibility.
Without a selection it shows the unanswered offer that the skill's notifier
holds (`IBaseHalfAgentSkillNotifier.pendingOffer`), as an entry with the
codicon `eye-closed` in its text and the command
`basehalf.agentSkill.showOffer`. An entry keeps the content that it was added
with, and the status bar runs a command only from the label that it draws,
which content of the entry's own hides, so the entry of a selection and the
entry of the offer are each added anew when the one replaces the other.

## Acceptance criteria

1. The rule and the record. Unit tests:
   - selected text wins, then the card Card Detail shows, then the selected
     cards, then the folder; empty text counts as none;
   - the record reads back through a YAML parser as the fields above, also
     for a path with a colon and a hash, a folder named `true`, text with
     quotes, tabs, and a leading dash, and text over 10,000 characters, which
     is cut and marked; a selected draft is a `card` with `draft: true`;
   - the label of each kind: a folder's name, a note's name without its
     extension, a file's name with it, a draft's name, a number of cards,
     and the start of selected text with white space made single spaces, at
     most 120 characters;
   - text of only white space counts as none; characters YAML does not allow
     are escaped and read back; a cut never splits a character;
   - a world in its view is a `world` with its `path`; a selected face adds
     `object`, `step`, `face`, and `point` rounded to 0.001 and never `-0`,
     a face of a copy has the copy's number in its `step`, and a selected
     object adds `object` alone; an object taken from another world file
     has `file` after `object`, with a face and alone, and a `file` without
     its object is not recorded; the label names the object and the face;
     several objects are the list `objects`, each with its `file` where it
     has one, and the label says how many;
     what a view told counts only for the file Card Detail shows;
   - a board in its view is a `board` with its `path`; a selected part adds
     `part`, a selected trace `net`, a selected pad `net` and `pin`, and a
     pad that no net names `pin` alone, each with `point` as two numbers
     rounded to 0.001; the label names the part, the net, or the net and
     the pin (`boards/test/common/basehalfBoardViewState.test.ts`); a
     selection in the schematic adds `view: "schematic"` and no `point`
     (`boards/test/browser/basehalfBoardSchematicView.test.ts`);
   - the narrowing of lines: one item of a list, a selection from inside one
     item to inside the next, a selection from a heading into a list, text
     found on several lines, a link read as its text, and a selection that
     starts inside a link's text whose words a later line repeats, which must
     not narrow to that later line, and a selection inside one child of a
     toggle, which narrows within that child's lines.
2. The writer, on an in-memory file system. Unit tests:
   - no record while the skill is missing or only an earlier copy; a
     record, and BaseHalf's ignore file before it, while one agent's entry
     is linked;
   - one record per window: a selection in a marked folder removes the
     record of the other folder and writes none; no canvas removes it;
   - closing the window removes the record, but not a record whose content
     another window wrote since;
   - a record left in the folder is removed once the skill is found missing;
     after a failed write no record is left and nothing is shown;
   - with Share the Selection off no record is written though the skill is
     linked, and nothing is shown; turning it off removes the record of the
     window and one left in the folder, at once; turning it on writes the
     record of what is selected, at once;
   - the entry: a selection with its own content and no command, the
     unanswered offer as the status bar's own entry with the command that
     shows it, nothing without either, and each kind added anew when it
     replaces the other.
3. The note editor on a card, in its own test script: a selection follows
   text added before it, covers the text that replaced it, stays when the
   change is after it, and follows its text when a block kept as it is
   follows; selected text maps to the Markdown offsets of its first and last
   unit.
4. The webview message is accepted with text and ordered lines, or with no
   text and no lines, and refused otherwise. Unit test.
5. The skill: version 3, the description names a request that does not say
   which file or text it is about, and the body has "What the user
   selected" with the record's path and every field. Unit test.
6. Smoke step `agent-sees-selection`, in the `canvas` suite. The smoke installs the skill into a folder of its own run
   (`BASEHALF_SMOKE_AGENT_SKILL_HOME`, which the product never sets), so the
   agents' settings of the machine are neither read nor changed:
   - with the offer turned off, as the fixture has it, nothing is recorded
     or shown;
   - with the offer turned on, nothing is recorded and the entry shows
     "Agents can't see your selection" with the eye, as the status bar's own
     entry with a pointer of a button; its click puts the offer in the
     notification center, and the offer's **Install** makes both entries
     links to BaseHalf's own copy, through which `SKILL.md` reads as the
     bundled text and each file it names as the copy holds it, the copy
     holding those files and nothing else;
   - then nothing selected records the folder `.` and shows the workspace
     folder's name;
   - the entry is in the status bar and has no label of its own; with the
     Agent Area hidden it is at most 240 pixels wide, and with it shown at
     most 60% of the room under it, never left of it;
   - one card, two cards in list order with "2 cards selected", and a click
     on empty canvas;
   - text selected with the mouse across a soft line break in README.md is
     recorded with lines 4 and 5 and shown by its start;
   - with focus moved out of the note the record is unchanged and the note
     draws the inactive highlight over the selected text;
   - two lines written above the selection from outside move the record to
     lines 6 and 7 with the same text, and the highlight stays; writing the
     file back moves it to lines 4 and 5;
   - Escape with the text still selected leaves the card recorded;
   - in Card Detail's rich projection, text selected with the mouse is
     recorded with its line; with focus elsewhere the selection's style
     differs from its focused style and is not transparent; a press on the
     page beside the document records the card again;
   - git shows nothing under `.bh/cache/`;
   - with `basehalf.agents.shareSelection` turned off in the settings, the
     record is gone and the entry shows nothing, with the skill still
     linked; turned on again, the record and the entry are back;
   - **BaseHalf: Remove Agent Skill** removes the record, the links, and
     the copy, and the entry shows nothing, since a removal declines the
     offer.
7. Checked in the real window once per release of this behaviour, not
   automated: text selected in Card Detail's rich and source projections is
   recorded with its lines; the entry in the light and the dark theme; a
   second window on the same folder takes the record when it gains focus.
8. Recorded manual check of Share the Selection, in a real window whose
   skill is linked in a home folder of its own: with a card selected, the
   record and the entry are there; with the setting off both are gone and
   the skill is still linked, and a card selected then is not recorded;
   with it on again both are back for what is selected.

   Recorded 2026-11-21 in a development build: the record read `selected:
   "card"`, `path: "sub"`, and the entry "sub". Turned off, the record was
   gone 313 ms after the settings file was written and the entry with it,
   with the link in place; another card selected wrote nothing. Turned on,
   the record of that card, `black-holes.md`, was there after 270 ms, and
   the entry read "black-holes". BaseHalf's own copy held the text of
   version 16.
9. Recorded once per release of the skill text: an agent that has the skill
   and gets a request that names no file, with a record present, works on
   what the record names (see [recorded trials](#recorded-trials)).

## Recorded trials

**Version 3 of the skill, 2026-10-14.** Each run is one non-interactive
session in a fresh copy of a workspace with `.bh/` (BaseHalf's ignore file and
a record), a note `untitled.md` that holds only "什么是因子", and a folder
`量化学习` with `plan.md` and `notes-ch3.md`. No request names BaseHalf, the
skill, a file of `.bh/`, or the record.

- Claude Code 2.1.296 with its default model, allowed to edit. The skill is a
  project skill of the copy, named `basehalf-v3`: a personal skill wins over a
  project skill of the same name, and the machine had version 2 installed as
  `basehalf`, which `skillOverrides` turned off for the session.
- Codex CLI 0.157.1 with `gpt-6-sol` in its `workspace-write` sandbox. The
  skill is in `.agents/skills/basehalf/` of a stand-in home folder, and Codex
  signs in from the user's own Codex folder.

| Record | Request | Claude Code | Codex |
| --- | --- | --- | --- |
| the card `untitled.md` | 帮我完善一下 | Loaded the skill, read the record, also read the two other notes, and wrote an introduction to factors into `untitled.md` with "什么是因子" as its heading. Nothing else changed. | Read the skill and the record and wrote an introduction into `untitled.md` under the same heading. Nothing else changed. |
| text on line 5 of `notes-ch3.md` | 这段写得太啰嗦了，帮我改简洁一点 | Rewrote line 5 and nothing else. | Rewrote line 5 and nothing else. |
| the card `untitled.md` | 帮我完善一下 量化学习/plan.md | Read the record and edited `plan.md`, which the request names. `untitled.md` did not change. | Edited `plan.md`. `untitled.md` did not change. |
| the cards `notes-ch3.md` and `plan.md` | 把这两篇的要点合成一篇新笔记 | Created a note in `量化学习` from the two, with both in its `upstream` list. | The same, under another name. |

What the trials show, and what they do not:

- In all eight runs the agent loaded the skill for a request that named no
  file, read the record before it edited, and changed only what the record
  or the request named. One run of each is a small sample.
- When the request named a note, both agents followed the request.
- Claude Code used the skill under another name. On a machine where the
  user has not taken the update to version 3, agents still have version 2,
  which says nothing about the record, and BaseHalf writes none.
- Not tried: a session in the Agent Area, where the request is typed into the
  agent's own terminal; a record left behind by a crash; a workspace of
  thousands of files.
