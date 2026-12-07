# Repository-wide architecture invariants

This harness document defines the cross-cutting boundaries that implementation
work must preserve.
They summarize current direction for development; the linked specifications and
decision records own the full behavior and rationale.

## Migration boundary

The migration baseline is commit
`41639435d6510d3d87a195f5498e88cd8ea80600` (`feat(editor): code files
first-class — Monaco code editor + canvas cards`). That commit and earlier
history preserve BaseHalf's original product semantics. Later hand-built
VS Code-like infrastructure is not a reason to retain duplicate machinery.

The active desktop product is developed on a real VS Code substrate, whose tree
is the root of the repository (D158). Prefer its workbench, platform, provider,
extension-host, file, working-copy, SCM, GitHub auth, QuickInput, terminal,
menu, keybinding, notification, progress, and dialog infrastructure. Port
BaseHalf's product layer onto those services.

`@basehalf/core` and the old desktop implementation in `packages/` were
historical migration material and left the tree with D158. Do not restore the
deleted event-log architecture, decisions module, or old CLI-first product
path. Their history remains in git for archaeology.

## Code organization

- BaseHalf's workbench code is under `src/vs/workbench/basehalf/`, in a folder
  per feature with VS Code's layer folders and its own tests. It is never
  spread into VS Code's `contrib/` or `services/` folders.
- Within each layer, BaseHalf's folders are in an order, and a folder imports,
  in its own layer, only the folders before it. What every feature reads is at
  the bottom (`workspace/`, `ui/`, `playback/`), never in one feature for the
  others to import.
- The canvas is a core with features registered beside it, as VS Code's code
  editor and terminal are. New canvas behavior is a canvas feature in
  `canvasContrib/<feature>/`, not more code in the canvas view, and the core
  never imports a feature.
- VS Code's entry files reach BaseHalf through one file of BaseHalf's each
  (`basehalf.common.main.ts`, `basehalf.desktop.main.ts`, and the shared
  process's `basehalfSharedProcess.ts`); VS Code's other files import only
  BaseHalf's `common/` modules, and every change in a VS Code file is marked
  with a `// BaseHalf:` comment.

See [code organization](code-organization.md) and public decisions D60, D124, and D125.

## Product shell

- BaseHalf is canvas-first. Folders open canvases; files open full-screen Card
  Detail inside the canvas flow. VS Code editor tabs/groups are advanced or
  fallback behavior, not the default interaction.
- The left product surface is Files, Git, and Search. There is no plugin
  surface: no Plugins library, no plugin manager command, no stock Extensions
  Marketplace, and no plugin-defined global sidebar (D45).
- The right product surface is Agent Area. It hosts TUI Codex, TUI Claude Code,
  VS Code extension Codex, VS Code extension Claude Code, and Terminal sessions.
  Route extension-created terminals there; do not expose stock VS Code
  Agent/Chat/Copilot/Sessions or terminal-panel UI as competing product areas.
- A command of the base that BaseHalf does not have is in no list and does
  not run: the Command Palette, the menus, and Keyboard Shortcuts leave it
  out, no key runs it, and executing it by its id fails as for a command that
  does not exist. The commands are named in one list, by family and with a
  reason each, beside the hidden surfaces; a new command of a base update
  that belongs to a hidden family is added there. BaseHalf's shell has no
  bottom panel: do not open one, and show output as a document over the
  canvas ([the commands and menus BaseHalf has](../specs/commands-and-menus.md),
  D141).
- Agent Area terminals present themselves to the programs in them as
  BaseHalf's terminal: `TERM_PROGRAM=BaseHalf`, a BaseHalf XTVERSION reply,
  and Ghostty wheel semantics. Do not reintroduce the `vscode` identity or
  xterm.js's one-report-per-event wheel input
  ([Agent Area terminal](../specs/agent-area-terminal.md), D39). Their grid
  keeps no width for the scrollbar, and the space around it takes the
  background of the nearest cell, so a program's own background reaches the
  edges of its pane (D86).
- A terminal session of the Agent Area follows the base's settings of a
  terminal: closing a session or the window with something running asks
  first, a secondary click shows the session's menu or copies and pastes,
  the tab is named by what runs in the terminal or by the title an agent's
  program sets, and the bell shows on the tab. The Agent Area gives a
  terminal no name of its own, and it reads what the base's terminal
  computes instead of computing it again. What the base would do with a
  terminal of its own panel, such as Open in Integrated Terminal and the
  accessible view, goes to a session of the Agent Area
  ([Agent Area terminal](../specs/agent-area-terminal.md#the-settings-of-a-terminal-that-a-session-follows),
  D140).
- Context menus are drawn in the window by default (`window.menuStyle:
  custom`), as VS Code's Agents window does, on every platform. They follow
  the product theme, and canvas state shown while a menu is open, such as the
  Create from Connection line, closes in the same frame as the menu. Users can
  switch back to native menus in settings; a native menu is closed by the OS
  before the window is told, so such state then lags behind it.
- On the canvas, a focus ring is for the keyboard. The workbench rings every
  focused button, field, and element with a tab index, also after a click;
  on the canvas surface, its own buttons, and the toolbars, menus, and Video
  panel over its cards, and in BaseHalf's player and the editors of media in
  Card Detail, a control shows a ring only when the keyboard moved
  the focus there. In Card Detail's media the keyboard stays on the media,
  and a press of a control with the pointer leaves it there, as the system's own
  buttons do, so that a control has the keyboard only when the keyboard
  took it there: Chromium's `:focus-visible` alone turns on at any key
  pressed on a control that a click or the program focused (D100). A text field shows its focus by its caret, and a field
  with a border by its border alone. A menu that BaseHalf draws on the
  canvas starts at its checked item. Without one, it has no current item
  when a click opened it, until an arrow key chooses one, as the
  workbench's context menus do, and it starts at its first item when the
  keyboard opened it. Card Detail keeps the look of the editors it hosts.
  The canvas itself, which holds the keyboard between its cards and when
  Card Detail closes, draws no ring.
- The keyboard is always somewhere that answers. When what had it goes
  away (an overlay, Card Detail, an editor or a name on a card, a menu, a
  card, a session), it returns to where it was, and otherwise to the canvas:
  never to the page itself, and never to the empty editor group that lies
  under the canvas. Code that closes something of the canvas asks the canvas
  view's `keyboardHome` for the place and names no element of its own
  ([where the keyboard returns](../specs/keyboard-return.md), D149).
- What lights under the pointer goes out when the pointer leaves, also into
  a webview such as the PDF reader of Card Detail. The workbench does not
  hear the pointer go into a webview, so a webview reports the pointer's
  moves to the workbench, as VS Code's own do (ported from VS Code, see
  `docs/vscode-upstream.md`), and a sash then lets go of its line.
  The line of the sash between Card Detail and the Agent Area stayed lit
  for the rest of a question asked about a PDF (reported on 2026-11-13, in
  the launch film).
- A sash lights only when the pointer moves on it. While the pointer is in
  a webview, the workbench still places it where it last saw it, and when
  what lies under that place changes, the browser reports that the pointer
  entered what is there now, though it did not move: after Grow Branch
  closed Card Detail, the sash the pointer had crossed into the reader lit
  with the pointer standing on the canvas (2026-11-13, the launch film).
- BaseHalf never shows the system's tooltip, the box that an HTML `title`
  draws (D65). A hover is drawn by the workbench's hover service, as VS
  Code's own buttons draw theirs, and only where it tells what is not in
  view: the name and the key of a button that shows only an icon, why a
  control is disabled or refuses what was typed, the whole of a message that
  is cut short, and what the panel of a generation card says of its model,
  its settings, and its inputs ([generation cards](../specs/generation-cards.md#the-panel)).
  A card, a name, a path, a row, a tab, and a button that shows its words
  show nothing more under the pointer. Where a
  specification speaks of a tooltip, it means this hover. An element gets
  it from the `data-basehalf-hover` attribute
  (`ui/browser/basehalfHover.ts`) or from the hover service directly.
  A hover shows after the workbench's delay only while the pointer stays on
  its element: one whose element the pointer left, or pressed, while it
  waited never shows, and neither does one that `hideHover` took away while
  it waited. It goes 200 ms after the pointer leaves the element, as every
  hover of the workbench does, so that the next button of a bar shows its
  own at once. A hover says what its element says when it shows; a button
  whose name says what it does now, as Play that becomes Pause, takes away
  the hover of its former name when the name changes under the pointer
  (`setBaseHalfHover`, `hideBaseHalfHoverOfRenamedButton`), and the pointer
  that comes onto it again shows the new name. VS Code's hover service
  carries both parts of the first rule for every hover: the release 1.144.0
  cancels a waiting hover when its element is clicked or `hideHover` is
  called, and BaseHalf's own change keeps a hover from showing once the
  pointer left its element ([the upstream record](../vscode-upstream.md)).
- A scroll bar in BaseHalf is the same with every setting of the system
  and with or without a mouse (D127). Where a box shows the system's bar,
  the bar lies over what the box scrolls, shows while it scrolls, and takes
  none of its room. While a mouse is attached, or with the system's "Show
  scroll bars: Always", the system would give every such box a bar that is
  always there and takes 15 pixels of it. BaseHalf sets the system's own
  setting for its application alone, `AppleShowScrollBars` to
  `WhenScrolling` in the application's preferences, at each start and
  before it creates a window; that holds for the window and for the pages
  inside it, as VS Code's own editors and lists draw their bars over their
  content everywhere. A bar that BaseHalf draws or styles itself, as the
  sideways bar of a table (D54) and the bar of a note that is edited on its
  card, has its own look and room, the same everywhere. So no layout of
  BaseHalf's changes with the system's setting or with a mouse, and none
  changes when the system's bar comes or goes. A strip that scrolls only
  sideways, as the tabs of the Agent Area and the tiles of a generation
  card's inputs, also moves when the wheel turns up and down, as VS Code's
  editor tabs do: its bar shows only while it scrolls, and a wheel that
  turns one way would not reach what the strip cuts off. The strip of the
  Agent Area's tabs keeps its place when it is drawn again, and brings the
  tab that becomes active into view.
- **Whether BaseHalf animates is the workbench's setting** (D139).
  `workbench.reduceMotion` decides: `on` never, `off` always, and `auto`,
  its default, as the system's own preference says. With motion reduced,
  nothing that BaseHalf draws glides, grows, spins, or pulses: a state shows
  at once, and what is waited for shows that without moving. Everything
  BaseHalf draws asks the workbench, and nothing asks the system. In the
  window, a stylesheet styles under the class `monaco-reduce-motion` of the
  workbench's root, and a script asks
  `IAccessibilityService.isMotionReduced()`. In a page that the window
  shows in a frame, a note in Rich, a PDF, and a book, a stylesheet styles
  under the class `vscode-reduce-motion`, which the workbench keeps on the
  body of every such page, and a script reads that class. A rule for reduced
  motion wins over the rule that animates by its selector, never by being
  the later one of two stylesheets. A change of the setting holds from the
  next animation, in the window and in a page, without a reload. Where a
  specification says "with reduced motion", it means this. A library inside
  a page that asks the system by itself is not covered. A test fails on a
  source of BaseHalf's that names the system's preference
  (`basehalfReducedMotion.test.ts`), and the `navigation` suite of the
  smoke reads what a folder's card, a connection handle, and the page of a
  note do with the setting on and off
  (`reduced-motion-follows-the-setting`).
- **A color of BaseHalf's is a color of the theme** (D148). Everything
  BaseHalf draws takes its colors from the theme: a color of the base, or a
  color BaseHalf registers in the base's color registry with a default for
  each kind of theme (dark, light, high contrast dark, high contrast light),
  all in `ui/common/basehalfColors.ts`. The window has each as
  `--vscode-basehalf-<name>` and so has every page in a frame, and both get
  the new values when the theme changes. The kind of the theme decides,
  never its name: where a rule must differ beyond a color, the window styles
  under the class of the kind on the workbench's root and a page under the
  class the workbench keeps on its body. Nothing asks the system for its
  appearance. No other source of BaseHalf's writes a literal color; a test
  fails on one (`basehalfColors.test.ts` under `ui/test/node`).
  [Light and dark](../specs/light-and-dark.md) holds the palette.
- Card Detail fades in and out where it is, over the canvas area: no frame
  shows it empty, and no frame draws anything of it outside the canvas
  area. Once open it takes the keyboard, and Escape closes it wherever in it
  the keyboard is
  ([opening and closing Card Detail](../specs/card-detail-opening.md)).
- A card and Card Detail show the same files as an image, a PDF, a book, a
  sound, or a video, by one list
  (`platform/protocol/common/basehalfMediaFiles.ts`): images `.avif`,
  `.bmp`, `.gif`, `.ico`, `.jpeg`, `.jpg`, `.png`, `.svg`, and `.webp`;
  `.pdf`; books `.azw`, `.azw3`, `.cbz`, `.epub`, `.fb2`, `.fbz`, and
  `.mobi`; sounds `.flac`, `.m4a`, `.mp3`, `.oga`, `.ogg`, and `.wav`;
  videos `.m4v`, `.mkv`, `.mov`, `.mp4`, and `.webm`; without regard to
  case. The window loads each image, sound, and video of the list itself,
  from any folder, through its file protocol, as the worker that draws a
  PDF's cover loads the PDF, and a sound and a video of a card play
  in BaseHalf's player, never in the system's controls
  ([generation cards](../specs/generation-cards.md#the-player)); a sound or a
  video inside a note plays in its own controls until files in notes
  (D111). A Markdown picture in a note whose address has a sound or a video
  extension of the list is that sound or video
  ([formats of a note](../specs/note-formats.md#reading-a-note)). A PDF and a
  book show their cover on their card and are read in a page of their own
  ([PDFs and books](../specs/documents-and-books.md)). A file that the
  system cannot decode says so where it would show.
- **A change is the result** (D85). What the user changes, on the canvas or in
  Card Detail, is saved as they make it: there is no Save, Apply, or Cancel to
  press, as a note saves itself as it is typed. Editing a video, an image, or
  a sound starts with Edit, so that looking at a file shows nothing that
  changes it, and its Done only goes back to viewing (D96).
  Undo is the way back, one step at a time, the same in every part of the
  window; what a change replaces that the user may want back stays one action
  away, as an edited file keeps its original
  ([editing media](../specs/media-editing.md)). A control stands on what it
  acts on, and one that only a moment needs, as the Delete of a selected part
  of a sound, shows in that moment. One way does each thing: a
  changed copy is a Duplicate that is then changed, not a Save as New beside
  each editor. A step that costs money or time the user waits for, as
  generating, stays a button that the user presses.
- Use VS Code mechanics underneath without allowing the product to collapse
  back into stock VS Code navigation or layout.

See [roadmap.md](../roadmap.md), public decisions D20–D23, D39, D45, D65,
D85, D127, and D139 in [decisions.md](../decisions.md).

## Content and graph truth

- Markdown files and their VS Code `TextDocument` / working copy are content
  truth. Rich, source, and preview are projections over the same document, not
  separate files or default editor tabs.
- The rich projection keeps BlockNote-style editing, a per-file in-memory YJS
  live document, and byte-preserving splice-save so unchanged Markdown stays
  verbatim on disk. It reads a note as the card reads it, offers only formats
  the Markdown file keeps, and writes each in one spelling, so what it shows
  comes back as it was shown ([formats of a note](../specs/note-formats.md),
  D110). A change written to the file from outside reaches it also when it
  lands while the rich projection saves: after each of its saves the file's
  text is read again, whatever the file's state says.
- A file put into a note is content: it is kept in the note's own folder in
  `.bh/attachments/` of the note's home and shared through git with the note,
  and the note links it with a plain relative link
  ([files in notes](../specs/files-in-notes.md), D111). Markdown links stay
  navigation only.
- An explicit reference `A → B` means A's context flows into B. The graph is
  directed, many-to-many, cyclic when useful, and never self-referential.
  Markdown links navigate but do not create reference edges. Edges carry no
  relationship prose.
- `A → B` is stored once, in B's store: the `upstream` frontmatter key of a
  Markdown file, or `.bh/mirror/<path>/upstream.yaml` for any other node, a
  draft included. A Markdown note with
  no `upstream` key that cannot take one, or that already has a list in its
  `upstream.yaml`, uses that file as its store (D42). The reverse direction
  is derived in memory and never stored. `canvas.yaml` edge rows are anchor
  memory only; they never create, block, or imply a reference.
- Dangling and invalid upstream entries are shown as issues and never removed
  automatically. Only an explicit user action repairs or removes them.
- `.bh/mirror/` content that BaseHalf cannot read never blocks a card move or
  a file operation and is never destroyed. Mirror files are read by schema
  through `basehalfMirrorYaml.ts`, every write is read back before it is
  committed, unreadable canvas layout is skipped and preserved as a recovery
  copy, and the mirror cascade always offers Skip
  ([mirror file resilience](../specs/mirror-file-resilience.md), D40).
- BaseHalf changes nothing under `.bh/` through a symbolic link, and copies
  nothing out of one: a project from elsewhere can bring a link that leads to
  the user's other files. Code that writes, moves, deletes, or copies there
  first checks every part of the path
  (`baseHalfAssertBhPathComponentsNotSymbolicLink`). Code that deletes what a
  folder does not hold, or takes it to be gone, asks with `baseHalfListFolder`
  and `baseHalfStatIfThere`: `IFileService.resolve` shows a folder that cannot
  be read as an empty one, and `exists` says no on any error.
- A BaseHalf operation that is carried out by moving files into storage that
  nothing shows, or back out of it, is told to the window as what it does:
  the delete of an item, its creation, or a write of a file, and a move
  within that storage is told to no one (`IFileService.move` with a report,
  marked `// BaseHalf:`). The kept versions of
  [exact undo](../specs/exact-undo.md#the-kept-versions) and the undo copy of
  a project made from a template are such storage. Files, open editors, the
  history of Back and Forward, and everything else that listens to file
  operations then need nothing of their own for it, as for a delete to the
  system's Trash, which VS Code tells as a delete.
- Every card has a saved place. A card gets it when it first appears on a
  canvas, and after that only the user changes it: no place is computed
  again at a later drawing, and BaseHalf never puts a card on another one by
  its own choice. Only the size of an image or a video card is computed
  again, as its picture's shape as large as the room at its place allows.
  Places are kept in the folder's layout and out of git, by
  an ignore file of BaseHalf's own inside `.bh/`. A row records whether
  BaseHalf chose its place. Only such a row gives way to the row that
  follows a moved item, and only such a row is removed when its item is gone
  ([canvas card placement](../specs/canvas-card-placement.md), D46, D66).
- BaseHalf changes an upstream value only through a reference operation that
  the user started or confirmed, or through the rename refactor of an agent
  move, as listed in
  [reference graph Invariant 4](../specs/reference-graph.md#invariants). Host
  lifecycle writes carry `upstream` through unchanged.
- Automated BaseHalf services observe user files and never modify them
  unprompted. BaseHalf writes user files only on an explicit user action,
  including the reference operations of reference graph Invariant 4, or after
  the user confirms, as in the removal of earlier BaseHalf sections from root
  agent files in
  [workspace state and legacy cleanup](../specs/workspace-state-and-legacy-cleanup.md#confirmed-user-owned-root-files).
  Agents use their own file tools, also to move and rename files. BaseHalf
  recognizes a moved item by its content and moves what it keeps for it; no
  agent calls BaseHalf for that
  ([following moved items](../specs/following-moved-items.md), D44). What
  BaseHalf writes by itself is its own: the card information it moves along
  with an item, and the places of cards that appear; for files in notes, the
  route of a store link that leads nowhere, the clones and links of a note
  copy BaseHalf made, and the release to the Trash of stored files that no
  text file mentioned for 30 days ([files in notes](../specs/files-in-notes.md)).
  Opening a folder changes nothing that git shows but those corrections and
  releases and the files the system makes, which leave what git shows
  ([files the system makes](../git-scm-github-gitgraph.md#files-the-system-makes)),
  and nothing is written by itself in a marked folder.
- BaseHalf assumes users do not read code and never open `.bh/`. No message,
  button, or repair step sends them to a file's source or to a hidden file;
  repairs are actions in BaseHalf's own interface (D41). A setting, off by
  default, shows `.bh` in Files for someone who asks (D116). Messages give reasons
  in plain words: no file-format terms, no path under `.bh/`, and no raw file
  system error text, which goes to the log.
- BaseHalf writes no agent guides, no `.bh/agent-harness/`, no focus state,
  and no edits of the user's `.gitignore` into workspaces, but the removal of
  the two lines early versions wrote, after the user confirms
  ([files in notes](../specs/files-in-notes.md), rule 46). The ignore file it
  keeps is `.bh/.gitignore`, and it adds the files the system makes to a
  repository's `info/exclude`, which is in no project (D115). Agent Area Claude Code sessions
  receive BaseHalf context at launch instead, as defined in
  [agent launch context](../specs/agent-launch-context.md).
- BaseHalf is the container that intelligence flows through, not an
  intelligence layer. Agents learn a workspace from the files and from the
  [agent skill](../specs/agent-skill.md), which BaseHalf offers and the user
  installs into the agents' own skill folders. It is never installed unasked
  and never written into a workspace (D43). Installing puts a link there to
  BaseHalf's own copy, which takes each release's text; after that BaseHalf
  changes nothing in the agents' folders unless the user asks (D83).

See public decisions D12–D14, D24, D35–D38, and D40–D43, the
[reference graph](../specs/reference-graph.md) and
[workspace state and legacy cleanup](../specs/workspace-state-and-legacy-cleanup.md)
specifications, and the relevant records under `private-docs/decisions/`.

## Built-in AI Video, executable media, and no plugins

The first two points are owned by
[built-in AI Video and no plugins](../specs/built-in-ai-video-and-no-plugins.md).

- AI Video is BaseHalf's own code, not an extension (D75). Its provider
  service runs in the shared process, which every window calls directly;
  requests to providers are Node's requests there with VS Code's proxy
  agent, one connection each and never sent again by themselves, never
  through the window. Video Sequence and the starter template are workbench
  code. It has no install, update, or removal of its own (D45).
- BaseHalf has no plugin platform (D76). No extension contributes to
  BaseHalf: do not add a contribution point, an extension API of BaseHalf, a
  catalog, a product configuration entry that names the registry or the
  publishing portal, or a message that sends the user to Plugins. VS Code's
  own extension system stays as VS Code has it, so that BaseHalf can build
  on it later; a change to it beyond the allowlist and the install policy is
  a decision of its own.
- The shell is fixed. The host owns the sidebar, canvas, navigation,
  reference semantics, node lifecycle, credentials, and Agent Area. Video
  Sequence adds a template, a file-specific Card Detail projection, and its
  commands through the host's registries, and the provider service answers
  the calls of generation cards. Sequence's project file transitions may not
  change any upstream value.
- The extension ecosystem is curated around Git, GitHub, GitHub
  Authentication, Codex, and Claude rather than a general marketplace.
- Workflow output is ordinary local user-owned data. Domain truth does not
  move into an extension-private database, and into `.bh/mirror/` only as
  card information: since D63 the prompt and settings of a generation card
  and the record of what made its file are card information there, while the
  generated image or video is an ordinary file in the user's folder.
- A generation card's file is the card: an ordinary image or video file in
  the card's folder, under the card's name. Its inputs are its connections,
  in the order of its `upstream` list; no role is stored beside them, and
  every input of a draft is sent. What a draft's generation uses is its
  `generation.yaml` and what made a file is its `made.yaml`, card information
  that follows the file. A draft is a card before its file exists; a card
  whose generated file is gone is a missing file, never a draft. A card with
  its file never changes, keeps the inputs that made it, and never generates
  again: New Version makes a new draft from what made it (D67). A generation is recorded on this
  computer only, under `.bh/cache/`, and followed by one window; it never
  sends a request again by itself and continues after a restart
  ([generation cards](../specs/generation-cards.md)).

See public decisions D26–D28, D33, D45, D58, D63, D64, D67, D75, and D76.
D25 and D29 to D34 describe the plugin platform that D76 removed.

## The engine of worlds and boards

The owner, 2026-11-30: "我们造的是一个有真实物理效果、有真实电路效果、能交互的3D世界引擎。"
What BaseHalf builds is an engine of interactive 3D worlds with real physics
and real circuits. Every rule below follows from that sentence, and a change
to a world, a board, or their runs is held to all of them (D196).

- **A file says what exists, never what happens.** A world file and a board
  file give geometry, the figures of what things are made of, parts, the
  figures of parts, joints, connections, and firmware. No field of either prescribes an outcome: where
  a part goes, when a switch closes, or how far one joint moves for another.
- **What happens comes only from physical law,** at the engine's level of
  description:
  - rigid bodies with their masses, contact, and friction;
  - lumped circuits, each part by its own law;
  - lumped heat;
  - the chip executing its instructions in time.
- **Every item has its own mass and follows the same law.** The owner,
  2026-11-30: "难道不是所有的物品都是各有质量，每个部件都要符合物理定律吗？"
  A gear, a screw, a board, a motor's body, and a part that lies loose are
  bodies alike: each weighs what its density or its data sheet makes it,
  falls under gravity, and is held only by what holds it.
- **Parts are data the user brings.** The engine is laws, part models by
  kind, standards (footprints by package, fasteners, gears by module and
  teeth), and the chips it executes. A specific part is a part file or a
  board's own figures, written from that part's data sheet with the place
  of each figure; the engine holds no catalogue of named parts, and no table
  of materials (D227): what a thing is made of is the figures its object
  gives.
- **No invented figures.** A figure a run cannot go without that a part does
  not give is the typical figure of its kind, said in the report as assumed,
  with the field that gives the part's own. A figure only needed to hold a
  part to a rating is the part's own or none: a rating the part does not give
  is not checked, and the report says so. No figure of one named part stands
  in for another.
- **A part hides its inside only as the real part does,** with that part's
  figures: a gear motor's gearbox, a servo's loop, a step driver's current
  control, a sensor's curve.
- **An approximation is a law too.** Where the engine works coarser than the
  world (rigid bodies, lumped circuits), its approximation keeps energy and
  momentum, acts equally and oppositely, is tested against closed forms, and
  has its limits written in its specification.
- **The outside acts only at the machine's boundary, physically:** a
  person's press as a force on a control, the operator's serial line as bits
  on a pin, and the air as its temperature. Nothing else reaches in. A
  person's hand is outside the machine: it grips a joint or pushes at a
  point with no more than a person's force, and the mechanism decides what
  follows (D210).
- **What the engine does not model is given, and said to be given:** a
  soil's moisture, light, a gas, or the air over a day reaches a sensor as
  the request gives it, read through the sensor's own law, and the report
  says it was given and not worked out (D210).
- **Where physics cannot decide what a file left out, the engine says so**
  and invents nothing.
- **The engine states the laws it keeps, and proves each one.** The owner,
  2026-11-30: "我们是不是得把引擎修得符合所有这种力学定律呢？" Yes. Each law
  the engine keeps is a row of a table, with its scope, its closed-form
  scene and tolerance, and the test of its own that holds it:
  [world physics, "The laws it keeps"](../specs/world-physics.md#the-laws-it-keeps)
  for mechanics and [running a board, "The laws it keeps"](../specs/board-running.md#the-laws-it-keeps)
  for circuits and heat. A law is not kept until its own test shows it. A
  mechanism follows from the laws: fixing one machine's case after a trial
  is not the method, and the laws not yet kept come before new mechanisms.

What the formats and runs still do that these rules forbid is listed, field
by field, in D196's audit, each with the physical form that replaces it; a
round that removes one updates the audit.

See public decisions D193, D195, and D196, and the specifications
[world physics](../specs/world-physics.md),
[running a world](../specs/world-running.md), and
[running a board](../specs/board-running.md).

## Completion standard

Work lands as coherent, product-quality modules rather than an MVP shell. A
completed scope includes the expected normal, empty, loading, error, permission,
conflict, cancellation, and recovery states that apply; working interactions;
tests or explicit verification; and a clear keep/delete boundary against old
BaseHalf code.

Do not land user-visible dead controls, fake data, disconnected handlers,
TODO-only seams, accidental fallback into VS Code tabs, or detached UI that only
reserves space for later work. Large work may be split only into coherent named
submodules whose landed behavior is usable.

See public decision D23 and the quality bar in [roadmap.md](../roadmap.md).
