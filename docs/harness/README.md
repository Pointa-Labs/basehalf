# BaseHalf development documents

The index of the documents for developing BaseHalf itself: a line for each,
saying what it covers. Open the one a task needs and search inside it. Nothing
here has to be read before work starts; the rules of work are in
[AGENTS.md](../../AGENTS.md).

A specification says what BaseHalf must do. A decision says why. Neither a
decision nor the code as it is replaces a specification.

## Development

- [Specifications in development](../specs/spec-driven-development.md): when a specification comes before the code, the guide for agents, and the marker that keeps BaseHalf from setting up its own source tree
- [Code organization](code-organization.md): the folder of each feature, which folder may import which, splitting a large file, changes to VS Code's own files
- [Architecture invariants](architecture-invariants.md): the product shell (reduced motion, tooltips, scroll bars), files as the truth, no plugins, the completion standard
- [Development host](development-host.md): running BaseHalf from source with hot reload
- [Verification and delivery](verification-and-delivery.md): checks by kind of change, GitHub CI, the commit hook, pushes, release checks
- [The smoke](../../scripts/basehalf-smoke/README.md): how its suites run and how a step is written
- [Roadmap](../roadmap.md): what is in scope now and the state of each module
- [Decisions](../decisions.md): why each direction was chosen, by number
- [VS Code upstream](../vscode-upstream.md): what was taken from VS Code and what a base update does again
- [Dependency policy](../dependency-policy.md) and [trademark policy](../trademark-policy.md): licenses and distribution
- [Contributing](../../CONTRIBUTING.md): the path of an external contributor

`private-docs/` is a separate internal repository that is not tracked here and
that a checkout may not have. Its decisions start at
`private-docs/decisions/README.md`. Change it only when a task owns an internal
document.

## Workspace and files

- [Workspace state and legacy cleanup](../specs/workspace-state-and-legacy-cleanup.md): what `.bh/` holds, canvas viewports, cleanup of what earlier releases wrote
- [Mirror file resilience](../specs/mirror-file-resilience.md): `canvas.yaml`, `badge.yaml`, `adhd.yaml`, `generation.yaml`, `made.yaml`; unreadable files and recovery
- [Reference graph](../specs/reference-graph.md): upstream lists, the badge editor, the reference index, the rename refactor, templates
- [Following moved items](../specs/following-moved-items.md): items renamed or moved outside BaseHalf
- [The items a canvas shows](../specs/canvas-items.md): which entries have a card (`files.exclude`), which are followed (`search.exclude`)
- [Exact undo](../specs/exact-undo.md): deleting, undo and redo, kept versions under `.bh/cache/kept/`, the Trash
- [Copy, paste, and drop](../specs/copy-paste-and-drop.md): one clipboard on the canvas, in a draft, in Files, and in the terminal
- [The changes of a file](../specs/changes-of-a-file.md): the marks of a changed card, the Changes view, diffs
- [Git, SCM, GitHub, and the history graph](../git-scm-github-gitgraph.md): also the system's files that stay out of git

## Canvas

- [Canvas card placement](../specs/canvas-card-placement.md): the place and shape a card gets, when it is saved, layouts kept out of git
- [Canvas selection and arrangement](../specs/canvas-selection-and-arrangement.md): the marquee, a set of cards, Tidy Canvas, Snap to Cards
- [Canvas card resize](../specs/canvas-card-resize.md): which cards resize, the corner and side targets
- [Canvas card name](../specs/canvas-card-name.md): the name shown for an item, the caption, renaming in place
- [Canvas Create menu](../specs/canvas-create-menu.md): its items, New Folder and its undo
- [Dropping into a folder](../specs/canvas-drop-into-folder.md): cards or files dragged onto a folder's card or the title bar's path
- [Canvas connection handles](../specs/canvas-connection-handles.md): handles, snap, the drop line, a dragged end let go
- [The line of a connection](../specs/canvas-connection-lines.md): the sides it leaves and enters, its curve
- [Canvas wheel gestures](../specs/canvas-wheel-gestures.md): what a scroll or a wheel moves, and whether it moves or zooms
- [The keys of the canvas](../specs/canvas-keys.md): which keys are commands, their defaults, where each acts
- [Canvas card interaction continuity](../specs/canvas-card-interaction-continuity.md): clicks lost during a re-render, listeners of a card's element

## Card Detail and notes

- [Opening and closing Card Detail](../specs/card-detail-opening.md): the fade, the keyboard, Escape
- [Where the keyboard returns](../specs/keyboard-return.md): after an overlay, Card Detail, an editor, a menu, or a session closes
- [A note's title names its file](../specs/note-title.md): the title line, when the file is renamed, what a note's card shows
- [Formats of a note](../specs/note-formats.md): what Rich offers and how each format is written to the file and read back
- [Note rendering](../specs/note-rendering.md): what a note's card and Preview show, long notes, typography, `basehalf.notes.*`
- [The menu of blocks in a note](../specs/note-block-menu.md): the add button, the slash menu, `[[` and `:`
- [Files in notes](../specs/files-in-notes.md): how a file put into a note is kept and linked, `.bh/attachments/`
- [Zoom and outline of a note](../specs/note-zoom-and-outline.md): a pinch in Card Detail, the outline, block handles under zoom

## Other kinds of card

- [Code cards](../specs/code-cards.md): a code file on its card and in Source
- [PDFs and books](../specs/documents-and-books.md): their cards and covers, the reader, the text agents can see
- [Comments](../specs/comments.md): comments and highlights on a PDF, a book, or a note; `comments.yaml`
- [Editing media](../specs/media-editing.md): editing a video, an image, or a sound in Card Detail; `edit.yaml`, Revert to Original
- [Generation cards](../specs/generation-cards.md): image, video, and audio cards and drafts; `generation.yaml`, `made.yaml`; the panel; the player; `basehalf --generate`
- [Providers and the model catalog](../specs/providers.md): providers, models, credentials, custom providers; one file for each provider in [`providers/`](../specs/providers/)
- [Video Sequence](../specs/video-sequence.md): the Sequence document and the starter template
- [Built-in AI Video and no plugins](../specs/built-in-ai-video-and-no-plugins.md): the removed plugin platform, which extensions run

## Worlds and boards

- [Worlds](../specs/worlds.md): a world file (`*.world.json`) and its steps, the engine that builds solids from them, the command for agents, the card, the world view with its two states, Arrange and Run
- [Boards](../specs/boards.md): a board file (`*.board.json`), its parts, nets, copper, and checks, KiCad in and out, the command for agents, the card, the board view
- [The schematic](../specs/schematic.md): a board's schematic beside the board view, and as a PNG or an SVG
- [Running a board](../specs/board-running.md): circuits, chips run from their firmware, logic of one's own, buses, currents, heat
- [Running a world](../specs/world-running.md): joints, the actuators and sensors of boards, controls, trails, the run in the world view
- [The physics of a running world](../specs/world-physics.md): bodies, gravity, contacts, friction, rolling resistance, belts, actuators under load, what the report says of them

## Agents

- [Agent Area terminal](../specs/agent-area-terminal.md): the terminal of a session, its settings, the sessions a folder opens with
- [Agent launch context](../specs/agent-launch-context.md): what a session receives at launch
- [Agent skill](../specs/agent-skill.md): the skill offered to agents, its files for worlds, boards, and running, the link that installs it, the copy under `skills/`
- [The selection agents can see](../specs/selection-for-agents.md): the record under `.bh/cache/`, the status bar entry, the setting
- [Agent bridge design](../agent-bridge-design.md): history only

## The window

- [Workbench appearance](../specs/workbench-appearance.md): the theme, the rounded cards of the three areas, their tabs, the canvas background
- [Light and dark](../specs/light-and-dark.md): where a color is defined, its values by theme, high contrast
- [Layout controls](../specs/layout-controls.md): the title bar's buttons, More, the header of Card Detail
- [The location in the title bar](../specs/title-bar-location.md): the path and the search in its middle
- [The shown place and the workbench](../specs/shown-place-and-workbench.md): Go Back and Go Forward, what Files reveals, `window.title`
- [Commands and menus](../specs/commands-and-menus.md): the Command Palette, the menus, hidden commands, Keyboard Shortcuts
- [The settings BaseHalf offers](../specs/settings-catalog.md): the class of each setting, a new setting of a base update
- [BaseHalf's Settings](../specs/settings-pages.md): the pages General, Providers, and About
- [Each part zooms by itself](../specs/zoom.md): which zoom the zoom keys change
- [Screen reader mode](../specs/screen-reader-mode.md): `editor.accessibilitySupport`, the terminal's live region

## Shipping

- [App update](../specs/app-update.md): what is downloaded, when an update replaces the application
- [The install command](../specs/install-command.md): `npx basehalf` and the package under `packages/install/`
- [What the package holds](../specs/what-the-package-holds.md): which extensions and packages ship, the layout check

## Keeping this index

A specification that is added, renamed, or removed changes its line here in
the same commit. A line names what the document covers in the words someone
would search for. What the document requires stays in the document.
