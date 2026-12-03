# A note's title names its file

Status: Active (2026-11-12; the title line of every editor, 2026-11-17)
Decision: [D129](../decisions.md#d129--a-notes-title-names-its-file-and-its-card-shows-no-name-above-it-new-2026-11-12),
[D136](../decisions.md#d136--a-notes-editor-starts-with-its-title-line-and-the-text-under-it-is-never-the-title-new-2026-11-17)
Related: [canvas card name](canvas-card-name.md) (the name BaseHalf shows and
the rename editor), [formats of a note](note-formats.md) (the editor on the
card and what it writes), [canvas Create menu](canvas-create-menu.md) (New
Note), [reference graph](reference-graph.md#rename-refactor) (what a rename
rewrites), [exact undo](exact-undo.md) (the steps of the canvas),
[the changes of a file](changes-of-a-file.md) (the mark of a changed card),
[opening and closing Card Detail](card-detail-opening.md) (where the
keyboard is)

## The rule

The heading at the top of a note is its title. A note that the user gives a
title, or whose title the user changes, takes the title as the name of its
file. The title is written once, and it is shown once: a note's card shows
no name above it.

An editor of a note starts with the title line, and the note's text stands
under it. The user writes the two in either order; what is typed under the
title line is never part of the title.

## Problem

A new note was `untitled.md`. To make it a card of a mind map the user typed
its title twice: once into the note as a heading, and once into its name.

On 2026-11-12 the launch film showed the steps for one branch of a map: pull
a line out of a card, choose Note, press Heading 2, type `Anatomy`, click
outside, double-click the name `untitled`, type `anatomy`, press Enter. The
user's words: the flow is tedious, changing only a title is odd, the top
title inside a note should be the file's name so that nothing is written
twice, and the default `untitled` is superfluous in the product.

Once the file followed the title, the card said the same words twice, in its
caption and in the note, and a note named by hand said two different ones
(`by-hand` above `Hand`). The user: the row above should not be shown at
all, and the badge button should stand in the card's upper right corner.

On 2026-11-17 the user reported that editing a note on its card and
changing its title did not work well: after New Note the title had to be
typed and Enter pressed before any text could be; the note should save by
itself and take its text first; and a new note opened large in Card Detail
should start at its title, the top line of the document, which should be
the title line in any case. Measured in a development window that day:

- After New Note the note was one line, the title line. A press anywhere
  on the card put the caret there, so `Body first`, meant as the text,
  became the title and named the file `Body first.md`.
- On a note that held only its title, a double click below the title put
  the caret at the title's end: `Body line` typed there was added to the
  title, and the file was renamed `Body firstBody line.md`.
- Enter or Backspace in the empty title line made it a paragraph: a note
  could begin with its text only by giving up its title line.
- Card Detail showed a new note as one empty paragraph, without a title
  line. After New Note and Expand, what was typed was text, and named
  nothing.
- The editors wrote an empty heading in two ways: the card's wrote nothing,
  Card Detail's `#`.

The cause was one: neither editor held a note as a title line with text
under it. The card's editor showed a title line only in a note without
text, as the note's only line, and Card Detail's showed none.

## Goals

- The user writes a note's title once, in the note, and reads it once.
- A new note asks for its title first, and takes its text first as well.
- Both editors of a note start with its title line, and a press, a key, or
  a click below the title never writes into the title.
- Nothing is confirmed: what is typed is saved as it is typed.
- A note that agents or other programs write keeps the name they gave it.
- No file is renamed while it is being edited, or while the user does
  something else with its card.

## Scope

In scope:

- What the title of a note is.
- The title line and the text under it in the editor on a card and in Card
  Detail: how each starts, what a press, Enter, and Backspace do there, and
  where the keyboard is when a note opens.
- When a note's file takes the name of its title, and which name.
- What a note's card shows in place of its caption.

Not in scope, and unchanged:

- The name BaseHalf shows for an item everywhere else: the rows of a folder
  card, the title of Card Detail, the path in the title bar, the lists of
  upstream and downstream, Files ([canvas card name](canvas-card-name.md)).
- The rename editor. A rename there changes the name and leaves the note's
  text as it is.
- The default file name of a new note: `untitled.md`, `untitled-1.md`, and
  so on. A file has a name before it has a title.
- The captions of all other cards: a file that is no note, a picture, a
  video, a sound, a PDF, a book, a folder, a draft.
- Notes that an agent or another program writes or changes.

## Terms

- **Body**: a note's text after its frontmatter.
- **Title**: the first block of the body when that block is a heading, of any
  level, read as the card shows it: its characters without the marks of
  formats, links by their text, a line break as a space, white space at its
  ends left out. A note whose body begins with anything else, or whose first
  heading shows no character, has no title.
- **Title line**: the first line of a note's editor, where its title is
  written: the note's first block when that block is a heading that is no
  toggle, and otherwise an empty heading of level 1 that the editor shows
  above the note's first block. An empty title line writes nothing, or `#`
  when a heading stands right under it
  ([below](#the-title-line-and-the-text-under-it)).
- **Text under the title**: the blocks of the body after the title line.
- **An edit of a note**: the time an editor of BaseHalf holds the note. For
  the editor on a card that is from its opening to its closing. For Card
  Detail it is from the moment Card Detail shows the note to the moment it
  closes or shows another item. An edit that goes on in the other editor, as
  from the card into Card Detail, is one edit.

## Required behavior

### The title line and the text under it

- **Card Detail starts every note with its title line.** A note whose body
  begins with a heading shows that heading there. Any other note, one
  without text among them, shows an empty title line above its first
  block.
- **The editor on a card starts with the title line** when the note
  begins with a heading or holds no text: after New Note, for a note made
  from a connection, and for any such note opened on its card later. A
  note that begins with anything else is edited on its card as the card
  shows it at rest, so that nothing moves when the edit begins; its title
  line is in Card Detail, and a first line made a heading on the card is
  its title as well. An edit keeps the title line it began with, also when
  the editor is drawn again for an undo or for a change made elsewhere.
- **The title line shows a pale `Title`** while it holds no character, in
  each editor, with the caret in it or not.
- **What is typed in the title line is the title**: the file gets `# ` and
  the typed text above the text under it, at the level the title line has.
- **An empty title line writes nothing.** Nor does any heading without a
  character ([formats of a note](note-formats.md), rule 23). A note that
  was opened and left without typing is the file it was: an empty note
  stays empty, and a note with only frontmatter keeps only that. It stands
  on no line of the file either: Card Detail opened at a line of the note,
  as from a link to a heading or a result of Search, shows that line, and
  the lines of a selection that agents are told of are the file's
  ([the selection agents can see](selection-for-agents.md)).
- **An empty title line with a heading right under it writes `#`**, with
  the hashes of its level, and a blank line under it. Written as nothing,
  it would leave the note beginning with that heading, which would be its
  title. So a title emptied above a heading leaves the note without a
  title, and the heading stays a heading of the text: `# Plan` above
  `## Goals`, emptied, is `#` above `## Goals`. Blocks that write nothing
  between the two, as an empty line, do not count.
- **There is always a line to type under the title.** When the text under
  the title holds no line to type in, as in a new note or a note of only a
  title, the editor shows an empty line under the title line. It writes
  nothing until something is typed into it.
- **A press goes to the line it is on.** A press on the title line puts the
  caret in the title. A press anywhere else on the note, below the title
  line, on a block that the editor cannot edit, or on the empty part of a
  card or of Card Detail's page, puts it in the text under the title, by
  the rules that place a press there
  ([formats of a note](note-formats.md), rule 82a), and never in the title
  line.
- **Enter in the title line ends the title.** The text after the caret goes
  to a new line under the title line, a paragraph, and the caret goes to
  its start. At the end of the title the caret goes into the line under it
  when that line is empty, and otherwise into a new empty line before it.
  The title line stays, empty or not. So the text of a note can come
  first: Enter in the empty title line, or a press under it, and the title
  is written later, or never.
- **The title line stays first.** Backspace at the start of the title line
  does nothing, and Card Detail shows no handle to drag the title line or
  to add a block beside it. A title line that the user makes another kind
  of block, as with the toolbar's text button, or deletes with the text
  around it, is followed at once by an empty title line in its place, in the
  same step of undo; the text it held stays under it. Backspace at the
  start of the line under the title joins that line to the title, as it
  joins any two lines.
- **An empty title line that the editor added stands only where the note
  has no title.** When a heading comes to stand right under it while it is
  empty, or above it, the note begins with that heading: it is the title
  line, and the empty line goes. That happens when the user makes the line
  under an empty title line a heading, and when another program writes a
  heading at the top of a note that Card Detail shows. A title emptied
  above a heading is no such case, in one step or in two: the title line
  stays, and writes `#`. An undo or a redo in Card Detail brings back the
  note as it was, its title line among it, and takes no line away.
- **Nothing is confirmed.** Each editor saves what is typed as it is typed,
  the title as the rest; no key ends the title for the file. The file takes
  the name of the title once the note is let go
  ([below](#the-file-takes-the-name-of-the-title)).
- **Where the keyboard is.** After New Note and for a note made from a
  connection, the editor on the card has the caret in the title line. Card
  Detail opened on a note without text, as from the card of a new note with
  Expand, has the caret in the title line, and on any other note at the end
  of the note
  ([opening and closing Card Detail](card-detail-opening.md#the-keyboard)).
  The end of a note of only a title is the end of its title, so that a title
  begun on the card and opened large with Expand goes on where it stopped;
  the empty line under it is the editor's. The editor on a card opened
  without a press, as from the keyboard, starts at the same places.
- **From the card's first frame.** The card of a new note shows the title
  line from the first frame it is drawn in: the pale `Title` where the
  editor shows it, and nothing else before the editor is ready. The card is
  drawn once, with the text BaseHalf wrote into the file, so the editor
  opens on that first drawing. The editor takes a few frames to open; until
  it is ready, the note the card shows under it is drawn as the editor will
  show it, with the title line. A note at rest that holds no text says
  `Double-click to edit`. A note that is about to be edited never says it,
  and a note whose text is not read yet shows no text at all rather than
  those words. Measured before (2026-11-13): `Double-click to edit` for 12
  to 44 ms after New Note, in two drawings of the card.

### The file takes the name of the title

When an edit of a note has ended, BaseHalf compares the note's title with
the title it had when the edit began.

- **The title changed and the note has one now:** the file is renamed to the
  [name of the title](#the-name-of-a-title), with the extension it had. When
  that is the name it has, nothing is renamed.
- **The title is as it was**, the note has no title, or the title was taken
  out: nothing is renamed. Changing the rest of a note never renames it.
- **When.** Not while an editor holds the note: the editor on a card keeps
  one file from its opening to its closing. The file is renamed once the
  note has been let go for 180 milliseconds, no editor has taken it up
  again, and no pointer button is down. So the rename never takes the file
  from under what the user does next with the card: opening it in Card
  Detail, deleting it, dragging it. Measured: 207 ms from the press outside
  to the new name.
- **A name typed by hand wins.** When the rename editor is open for the note
  at that moment, as after a double press of F2 right after the title, the
  file gets the name the user types, and the title is not followed for that
  edit.
- It is a rename as the user's own in the rename editor: the card keeps its
  place, its size, and its card information, the entries and mentions that
  named the old path are rewritten
  ([reference graph](reference-graph.md#rename-refactor)), the anchor row of
  a connection follows, and it is one step of the canvas's undo, named as a
  rename.
- **Nothing shows the rename.** In every frame of the rename the card stands
  at its place and shows its note, and its lines stay drawn: no frame shows
  the card empty, with a loading face, or without its lines. The card of the
  new name is drawn with what the card of the old name showed, and the
  reference index holds the note and the entries that name it at the new
  name at once ([canvas card name](canvas-card-name.md#after-the-rename)).
  Measured before (2026-11-13): the line was gone for 158 to 166 ms after
  each rename, and for 1.2 s in a window that had just opened, while the card
  showed no text and then `Loading preview…` for 1.4 s.
- **A name that is taken.** When another item of the folder, a draft
  included, has the name, the note takes the title with the next free number
  after it, before the extension: `Anatomy 2.md`, `Anatomy 3.md`, as a moved
  item that keeps both names is numbered
  ([exact undo](exact-undo.md#what-the-canvas-made)). The title stays as
  typed.
- **Agents and other programs.** A note keeps the name it was written with,
  whatever its heading says: `how-they-form.md` with `## How they form` is
  not renamed when it appears, when it is rewritten, or when the user changes
  its text below the title. Its file follows its title from the first time
  the user changes the title in BaseHalf. This holds while the note is open
  too. A save of an editor of BaseHalf is the user's; every other change of
  the file is another program's. A title that another program writes into a
  note that Card Detail or the editor on its card holds becomes the title the
  edit began with once the editor takes it up, that is, when the editor's
  next save carries it; a title the user types after it is followed. An
  editor that keeps its own text over it, as Keep my edits does, leaves the
  edit's title as it was, so that save renames nothing either. While no
  editor has saved since another program changed the title, letting the
  note go renames nothing. Before, closing Card Detail renamed a note after
  the title an agent had written into it while it was open (2026-11-22).
- **A rename by name** (the rename editor, the title of Card Detail, Files)
  changes the name only. Title and name agree again the next time the title
  is changed.

### The name of a title

The title's characters, made into a name a file can have on any system:

1. Each of `/ \ : * ? " < > |` and each control character becomes a space.
2. Runs of white space become one space, and white space at the ends is
   left out.
3. Dots at the beginning are left out, so that a title cannot hide a file;
   dots and spaces at the end are left out.
4. The name is cut to 200 bytes of UTF-8 at a character boundary, and dots
   and spaces at its end are left out again.
5. When nothing is left, the note is not renamed.

The file name is that name and the extension the file had, as written:
`Notes.MD` with the title `Plan` becomes `Plan.MD`. A name that the file
system does not take is not given: the note keeps its name.

### A note's card shows no name above it

A note is named by its title, and the title stands in the note. A caption
above the card would say it a second time, or say the file's other name.

- The card of a note whose file is there shows no caption: no glyph and no
  name above it. What the card shows is the note.
- **The buttons of the caption** stand in the card's upper right corner,
  inside the card: the badge button, 24 pixels, 10 from the card's right
  edge and 11 from its top edge, level with a title's line. They look and
  answer as they did in the caption.
- **The first line of the note leaves them room**: it ends 26 pixels before
  the right edge of the note's text, and 44 while the card shows the letter
  of a changed file. The lines below use the whole width.
- **The description of the card** leaves them the same room: on the card's
  badge face, the description field is narrower by 26 pixels, and by 44
  while the card shows the letter of a changed file.
- **The mark of a changed file** ([the changes of a file](changes-of-a-file.md))
  is the letter left of the badge button, in the color of the change, and
  the bar on the card's left edge as on any card. A press on the letter
  opens the changes, as before.
- **The toolbar of a selected or edited note** stands 10 screen pixels above
  the card itself. It stood that far above the caption.
- **A note without a title** is a card of its text. Its file's name is shown
  where BaseHalf names items: in Files, in the title of Card Detail, in the
  path of the title bar, and in the rename editor.
- **Renaming by name.** F2 on a selected note, and Rename in its toolbar and
  menu, open the rename editor. While it is open, the caption stands above
  the card as on any card, with the glyph, the name in the editor, and the
  badge button at its end. When the editor closes, the caption is gone
  again. A note's card has no name to double-click: its title is changed in
  the note.
- **A note whose file is missing** keeps its caption: there is no note to
  show, and its name says what is missing.
- Every other card keeps its caption.

### Undo

- A new title is one step, whether it was typed on the card or in Card
  Detail: one undo on the canvas puts back the title in the note, the name of
  its file, and the lists that name it. The text under the title and the
  frontmatter stay as they are by then. (Seen on 2026-12-03, before this: the
  undo gave `Old.md` its name back and the list that named it, and left
  `# New title` in it; and once words had been typed into the note after the
  rename, the rename could not be undone at all.)
- **Words that moved.** An edit may move words between the title and the text
  right under it: Backspace joins a line to the title, Enter cuts the title in
  two, a first line is made the title. Where the edit did nothing else to
  those lines, the undo puts them back as they were. What the user wrote
  further down in the same edit stays.
- **Words that would stand twice.** Where the user went on writing in those
  lines, as in the line that Enter cut off the title, the undo puts back the
  title alone. Words of it then stand in the text too, and none is lost. A
  redo could lose them, so it is done only on the note as the undo left it.
- **Words that would be lost.** Where the new title may hold words that the
  text lost in the edit, as when Backspace joined a line to it and the user
  went on writing there, the undo changes nothing, a notification says that
  words may have moved, and the step is over.
- A title that was written above another heading is taken away by the undo,
  and one that was taken away from above a heading is put back. Where the note
  held no title, and its text begins with a heading or with what would read as
  frontmatter, the undo leaves an empty title line above it, `#`, as a title
  emptied by hand does.
- After New Note and a typed title, the first undo gives `untitled.md`
  without the title, and the second takes the note away
  ([exact undo](exact-undo.md#what-the-canvas-made)).
- Redo writes the title and renames again. A redo right after an undo gives
  exactly the note that the undo found, and an undo right after a redo exactly
  the one that the redo found.
- The note is changed only as the step left it. When its title is another
  one by then, when a line that would go or be joined is another one, when the
  file is not there any more, or when another item has the name it would get,
  nothing is changed, a notification says why, and the step is over.
- The note is read and written in the encoding its editors use, and a file
  that would not be written again byte for byte is left alone. (Seen on
  2026-12-03, before this: a note was read and written as UTF-8 whatever its
  encoding, so the undo would have turned each Chinese character of a GBK note
  into a question mark.)
- A title that another program wrote makes no step.
- Undo in the note's editor undoes the typing. It does not rename.

## Failure

- The file was moved, removed, or is being changed by another operation when
  the edit has ended: nothing is renamed, and nothing is shown.
- The rename fails: the note keeps its name, and the canvas shows its warning
  line with the failure.
- In neither case is the note's text changed.

## Acceptance criteria

1. After New Note, the editor on the new card has the keyboard, its first
   block is an empty heading of level 1 that shows `Title` in the pale
   color, with the caret in it, the only other block is an empty paragraph
   under it, and the file holds no text.
2. Typing `Anatomy` and pressing outside the card gives a file `Anatomy.md`
   that holds `# Anatomy`, and no `untitled.md`. The card is at the place
   and has the size it had.
3. A note made from a connection behaves as in 1 and 2. Its file keeps the
   upstream list it was made with, its connection is drawn before and after
   the rename, and the anchor row names the new file with the sides it had.
4. A new note that is left without typing is an empty `untitled.md`.
5. A title, Enter, a line of text, and a press outside give
   `# <title>`, an empty line, and the text.
6. Enter in the empty title line of a new note puts the caret in the line
   under it, and the title line stays, showing `Title`. Text typed then and
   a press outside leave the file named `untitled.md`, holding the text
   alone. The same note opened again while it was empty showed the title
   line again.
7. `how-they-form.md` with the body `## How they form` and a paragraph:
   changing the paragraph on the card and pressing outside renames nothing.
8. Changing that note's heading to `How they form now` and pressing outside
   renames the file to `How they form now.md`, and a note that listed
   `how-they-form.md` as upstream lists `How they form now.md`. One undo on
   the canvas gives `how-they-form.md` with `## How they form` and the list as
   it was, also after words were typed into the note since, which stay.
9. With `Anatomy.md` in the folder, a new note titled `Anatomy` becomes
   `Anatomy 2.md`.
10. The title `a/b: c?` gives the file name `a b c.md`. The title `...` or a
    title of spaces renames nothing.
11. After criterion 2, one undo on the canvas gives an empty `untitled.md`,
    a second undo takes the note away, and two redos give `Anatomy.md` with
    `# Anatomy` in it again.
12. While the editor on the card is open, the file keeps its name, also
    after the title was typed and saved.
13. In Card Detail, changing the title of a note and closing Card Detail
    renames the file as in 8.
14. After a title was typed into a new note and while its editor is still
    open, F2 opens the rename editor; a name typed there and Enter give the
    file that name, and it keeps it.
15. The card of a note shows no glyph and no name above it, at rest, while
    selected, and while it is edited. Its badge button stands inside the
    card, 10 pixels from its right edge and 11 from its top edge.
16. F2 on a selected note shows the caption above the card with the name in
    the rename editor, all of it selected, and Escape or Enter takes the
    caption away again.
17. The toolbar of a selected note ends 10 screen pixels above the card's
    top edge.
18. The card of a picture, of a file that is no note, and of a folder shows
    its caption as before.
19. After New Note, and after Note from a connection, every frame from the
    card's first to the editor's first shows the title line in the pale
    color; none shows `Double-click to edit`, a loading face, or no text.
    The card is drawn once in that time.
20. From the press outside to 1 s after the rename of criteria 2 and 3,
    every frame shows the card at its place with its title, and the note
    made from a connection with its line.

The title line and the text under it (D136)

21. After New Note, a press on the card below the title line puts the
    caret in the line under it. `Body first` typed there and a press
    outside leave `untitled.md` holding `Body first`, and nothing is
    renamed.
22. On the card of a note that holds only its title `Anatomy`, a double
    click below the title puts the caret in an empty line under it. Text
    typed there is a paragraph of the note under `# Anatomy`, and the file
    keeps the name `Anatomy.md`.
23. Backspace at the start of the title line changes nothing. The
    toolbar's text button in the title line makes its text a paragraph
    under a new, empty title line, and one undo gives the title back.
24. Enter in the middle of a title moves the text after the caret to a
    paragraph under the title line, with the caret at its start.
25. After New Note, Expand: Card Detail shows the empty title line with the
    caret in it, `Title` in the pale color, and an empty line under it.
    `Anatomy` typed there and Escape give `Anatomy.md` holding `# Anatomy`.
26. Card Detail on `plain.md`, which begins with a paragraph, shows an
    empty title line above the paragraph with the caret at the end of the
    note. A line typed at the end leaves the file without a title.
    `Plain` typed into the title line gives `# Plain` above the paragraph,
    and `Plain.md` once Card Detail has closed.
27. In Card Detail, the line under an empty title line that the editor
    added, made a heading: the empty line goes, and that heading is the
    title line.
28. A press on Card Detail's page below a note of only a title puts the
    caret in the line under the title, and the first block shows no
    handles under the pointer.
29. An empty heading writes nothing in either editor, and a note that
    holds `#` written elsewhere keeps it until that block is changed: given
    text, or made another kind of block.
30. `Nebu` typed into the title line of a new note's card, then Expand:
    Card Detail has the caret at the end of `Nebu`, and `la` typed there
    and Escape give `Nebula.md` holding `# Nebula`.
31. In either editor, a new note with the title `Plan` and the line under
    it made the heading `## Goals`, and then the title emptied: the title
    line stays, with the pale `Title`, and the file holds `#` above
    `## Goals` and keeps its name. In Card Detail an undo gives `Plan`
    back and a redo empties it again, the same with the two changes made
    in one step, and an undo of the heading's deletion gives back the empty
    title line above it.
32. `alpha.md`, titled `Alpha`, open in Card Detail, rewritten by another
    program with the title `Beta`: a line typed under the title and Escape
    leave the file named `alpha.md`. Opened again, its title changed to
    `Gamma` and Escape give `Gamma.md`.
33. `alpha.md`, titled `Alpha`, open in Card Detail with a line being typed
    under the title, rewritten by another program with the title `Beta`:
    Keep my edits and Escape leave the file named `alpha.md`, holding
    `# Alpha`.

Undo of a title (2026-12-03)

34. Enter in the middle of the title `How they form now`, and Backspace at
    the start of the line under it, each followed by a press outside: the
    file takes the name of the new title, one undo gives the note byte for
    byte as it was before the edit, with its name, and a redo gives it as the
    edit left it.
35. After a note's title was changed, another program gives it an `upstream`
    list and a line of text. One undo gives the old title and the old name,
    and keeps the list and the line.
36. With `files.encoding` set to `gbk`, the title of a Chinese note in GBK is
    changed on its card. The file takes the new title's name, with its Chinese
    characters, and one undo gives the note byte for byte as it was, with its
    name.
37. Enter before `title` in the title `Long title here`, and `, and more` at
    the end of the new line: one undo gives the title `Long title here` and
    keeps the line `title here, and more`, and a redo gives the note as the
    edit left it.
38. Backspace at the start of `Text.`, the line under the title `Old`, and
    ` And more.` after it: one undo changes nothing, and a notification says
    that words may have moved between the title and the text.

## Verification

- Unit: `basehalfNoteTitle.test.ts` covers the title of a note and the name
  of a title (criterion 10 and the Terms), which notes the editor on a
  card starts with a title line, and what undo and redo of a title give
  (criteria 34, 35, 37, and 38, and the rules of "Undo"). The editor's
  commands test
  (`test.canvasMarkdownInlineCommands.mts`) covers the title line and the
  line under it, the empty heading that writes nothing, Backspace and Enter,
  a press below the title and on a fixed block, and the title line that
  follows a change of its kind (criteria 1, 5, 6, 21 to 24, 29, and 31 as
  rules). Rich's bundle test (`test.markdownRichFormats.mts`, part t) covers
  the same rules in Card Detail's editor: the title line of a note without
  text and of a note that begins with a paragraph, what they write, Enter,
  Backspace, the empty line that goes under a heading, a title emptied
  above one, a press below, and the undo of each (criteria 23 to 29 and 31
  as rules). The writer's tests
  (`basehalfNoteWriter.test.ts`, `basehalfMarkdownProjection.test.ts`)
  cover the empty heading, the `#` that a note keeps, and the `#` of an
  empty title line above a heading (criteria 29 and 31); the
  line mapping's (`basehalfMarkdownBlockLines.test.ts`) that an empty title
  line stands on no line, and the merge's (`basehalfMarkdownMerge.test.ts`)
  that blocks that write nothing stay with a part of the note.
  `basehalfCanvasReactScene.test.ts` covers the place of a note's toolbar
  (criterion 17).
- Smoke, canvas suite: `canvas-note-title-names-file` covers criteria 1, 2,
  4, 7 to 9, 11, 12, 15, 16, 34, and 35 in the real window, and
  `canvas-create-from-connection` covers criterion 3: the note it makes from
  a line is given a title, and the step reads the file, the line, and the
  anchor row before and after the rename. `canvas-exact-undo` walks the two
  undos and the two redos of criterion 11 with the note's row in the
  layout, `canvas-card-badge-preview-connectors` measures the corner of
  criterion 15 on a note of the fixture, and `canvas-inline-rename` holds a
  note's rename editor open while the note is written from outside
  (criterion 16). The other steps of the suite take a note by its face,
  where they took it by its caption.
- Criteria 19 and 20: `canvas-note-title-names-file` samples every frame of
  the window while New Note opens and while the note takes its title's name,
  and `canvas-create-from-connection` while the note made from a line takes
  its name, with its line in every frame. The rename's own parts have unit
  tests: the reference index's moves (`basehalfReferenceServices.test.ts`),
  the version of a renamed file (`basehalfCanvasModel.test.ts`), and the
  handles of a card that appears (`basehalfCanvasReactScene.test.ts`).
- Criteria 13, 14, 17, and 18 were measured in a development window on a
  disposable workspace: see below.
- Criterion 36 was checked by hand on 2026-12-03 in a development window with
  `files.encoding` set to `gbk`, on `jiu.md`, which held `# 旧题目` and a line
  of Chinese in GBK. `新` typed at the end of its title on the card and a press
  outside gave `旧题目新.md` in GBK. One undo on the canvas gave `jiu.md` byte
  for byte as it was before, and a redo `旧题目新.md` byte for byte as it was.
- Smoke, D136: the canvas suite's `canvas-note-title-line` covers criteria
  21 to 23 on the card, and `canvas-note-title-names-file` the line under
  the title of criterion 1. The Card Detail suite's `note-title-line` covers
  criteria 25 to 28, 30, and 31 in the real window: New Note and Expand, at
  once and after a title begun on the card, a title emptied above a heading,
  a note that begins with a paragraph, a heading made under an empty title
  line, and a press below a note of only a title, with no handles beside
  it.

### Seen in the real window (2026-11-12)

A development window of 1440 × 900 at 100% zoom, on a fixture folder outside
the repository, driven with the keyboard and the pointer as a user's are.

| What was done | What was seen |
| --- | --- |
| New Note from the Create menu | the editor on the card with the keyboard; one block, an `h1` showing `Title` in `rgb(85, 85, 85)`; `untitled.md` empty |
| `Anatomy` typed, 1.5 s | `untitled.md` held `# Anatomy`, and kept its name |
| A press on empty canvas | `Anatomy.md` 207 ms later; no `untitled.md`; the card at its place; no notification |
| Undo, undo, redo, redo on the canvas | `untitled.md` with `# Anatomy`; the note gone; `untitled.md`; `Anatomy.md` |
| ` And gas.` typed after the paragraph of `how-they-form.md`, a press outside | no rename; the text saved |
| ` now` typed after its heading, a press outside | `How they form now.md` after 207 ms; `stellar-collapse.md` listed `How they form now.md`; both lines still drawn |
| A second new note titled `Anatomy` | `Anatomy 2.md`, holding `# Anatomy` |
| A new note, a press outside | `untitled.md`, empty |
| That note opened again, Backspace, `Plain text, no title.`, a press outside | the title line, then a paragraph; `untitled.md` with the text, not renamed |
| A new note, `Hand` typed, F2 while the editor was open, `by-hand`, Enter | the rename editor with `untitled-1` selected and the keyboard; `by-hand.md` holding `# Hand`, still so 1.5 s later |
| A line pulled out of the lower side of a card and let go on empty canvas, Note, `Neutron star`, a press outside | the title line; `untitled.md` with the upstream list; `Neutron star.md` after 207 ms with the list and `# Neutron star`; 2 lines before and after; the anchor row `south` to `north` named `Neutron star.md` |
| `Anatomy` opened from its editor's Expand button, ` of a black hole` typed at the end of its heading in Card Detail, 2.5 s, Escape | `Anatomy.md` held the new heading while Card Detail was open; `Anatomy of a black hole.md` once it had closed |
| The card of `by-hand.md` at rest, edited, and selected | no glyph and no name; the badge button 10 pixels from the card's right edge and 11 from its top edge, which is 9 and 10 inside the card's border of one pixel; the toolbar's lower edge 10 pixels above the card |
| The badge button of `black-holes.md` pressed, a description typed | the badge face in the card; the description field ended 5 pixels left of the button |
| F2 on the selected card, then Escape | the caption above the card, 300 wide and 24 high, with the editor; then no caption |

### Seen in the real window (2026-11-13)

A development window of 1280 × 720 on a disposable copy of the launch film's
folder, every frame sampled inside the window while a line was pulled out of
a note, Note chosen, `Anatomy` typed, and a press made outside: as in the
film.

| What was done | Before | After |
| --- | --- | --- |
| Note chosen | the card drawn twice; `Double-click to edit` for 12 to 44 ms; the line one frame after the card; the toolbar's Heading 1 lit when the editor was ready | the card drawn once, with its line and the pale `Title`, Heading 1 lit; the editor ready 15 to 31 ms later over the same picture |
| The press outside, the rename | a new card drawn with `Loading preview…` or no text, for up to 1.4 s in a window that had just opened; the line gone for 158 to 166 ms | the card of the new name in the frame the old one went, with its title and its line |
| F2 on the middle note of three, a name, Enter; undo; redo | the line to the note below gone for 98 to 107 ms each time | both lines, and the counts of its badge, in every frame |
| The picture of the card under the editor and the editor | | the same: the word `Title` at the same place, in the same color |

### Seen in the real window (2026-11-17)

A development window of 1440 × 900 on a disposable folder of three notes
(`# Anatomy` with a paragraph, `## How they form` with a paragraph, and
`plain.md` of two paragraphs), driven with the pointer and the keyboard as a
user's are, a double click at a person's speed.

| What was done | Before | After |
| --- | --- | --- |
| New Note, a press on the card below the title line, `Body first`, a press outside | the caret in the title line, the note's only line; `Body first.md` holding `# Body first` | the caret in the line under the pale `Title`; `untitled.md` holding `Body first`, not renamed |
| A note of only a title, a double click below the title, a few words, a press outside | the caret at the end of the title; the words added to it, and the file renamed to them (`Body firstBody line.md`) | the caret in an empty line under the title; `Comet.md` holding `# Comet`, a blank line, and the words |
| New Note, a title, Enter, a line of text, a press outside | | `Nebula.md` holding `# Nebula`, a blank line, and the text |
| New Note, Expand | Card Detail showing one empty paragraph and its hint; what was typed was text, and named nothing | the title line with the caret in it and the pale `Title`, an empty line under it; `Galaxy` typed and Escape gave `Galaxy.md` holding `# Galaxy` |
| `plain.md` opened in Card Detail, the pointer over its first line and over its second, Escape | | an empty title line above the two paragraphs, the caret at the end of the note; no handles beside the title line and the handles beside the paragraph; the file byte for byte as it was |
| Typing in a note of 1,920 blocks (Rich's bundle test, part p) | 4.8 ms for 95 of 100 letters | 4.8 to 5.7 ms in three runs, the title line's rules included |

## Open questions

- **The name in Card Detail's header.** While a title is typed in Card
  Detail, the header and the path in the title bar still show the file's
  name, which follows the title when Card Detail closes. Whether the name
  should follow the title while Card Detail stays open is open: the file
  would be renamed under the editor that holds it, which D129 avoids.
- **A title changed by a rename.** A rename by name leaves the title, so
  name and title can differ until the title is changed again. Whether a
  rename by name should rewrite the title is open.
- **The skill for agents** does not say that a note's first heading is what
  the canvas shows of its name. A note that an agent writes without a
  heading is a card of text.
