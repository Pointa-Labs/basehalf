# Roadmap

BaseHalf is being rebuilt on top of a real VS Code base. This roadmap is the
current execution guide for that migration; older Core-era v0 plans are
historical context and should not drive new implementation work.

See also:

- [decisions.md D20](decisions.md#d20--vs-code-as-substrate-basehalf-as-canvas-first-product-new-2026-06-30)
  for the VS Code substrate decision.
- [decisions.md D21](decisions.md#d21--right-side-is-agent-area-not-terminal-panel-new-2026-06-30)
  for Agent Area direction.
- [decisions.md D22](decisions.md#d22--sidebar-extension-allowlist-and-file-open-remapping-revised-2026-07-13)
  for sidebar and extension boundaries.
- [decisions.md D23](decisions.md#d23--module-complete-migration-not-mvp-or-intermediate-shell-new-2026-06-30)
  for the quality bar: module-complete migration, not an MVP shell.
- [decisions.md D45](decisions.md#d45--ai-video-is-built-in-and-the-plugin-platform-is-frozen-new-2026-10-11)
  for built-in AI Video,
  [D75](decisions.md#d75--ai-video-is-basehalfs-own-code-not-an-extension-new-2026-10-24)
  for AI Video as BaseHalf's own code, and
  [D76](decisions.md#d76--the-plugin-platform-is-removed-new-2026-10-25)
  for the removal of the plugin platform.

## Product Direction

BaseHalf uses VS Code as the lower application substrate, not as the final
product shape. We inherit VS Code's mature implementations for files, Git/SCM,
GitHub auth, QuickInput, commands, keybindings, extension host, workbench
services, notifications, progress, dialogs, and platform integration.

BaseHalf's own product layer remains canvas-first:

- The folder is the primary product object: an AI-native folder workspace.
- The background is always the canvas.
- Folders open canvases; files open full-screen card detail inside the canvas
  flow.
- Standard VS Code editor groups and tabs are fallback/advanced capability, not
  the default BaseHalf open model.
- Markdown is a multi-projection document: rich editable, source, and preview
  projections over one VS Code `TextDocument` / working copy.
- The right side is BaseHalf's Agent Area, unifying TUI agents, extension agents,
  and plain terminals.
- The left sidebar exposes exactly Files, Git, and Search.
- AI Video is a built-in capability on the main canvas and BaseHalf's own
  code, not an extension (D75). There is no plugin surface, and the plugin
  platform is removed (D76).

## Quality Bar

This migration is not an MVP, spike, or temporary shell. Work can land module by
module, but a module is not done until it is coherent enough to keep.

Each module's definition of done includes:

- Relevant VS Code source comparison.
- Clear keep/delete boundary against old BaseHalf code.
- Complete UI states: normal, empty, loading, error, disabled, conflict, and
  permission states where applicable.
- Complete interactions: keyboard, mouse, context menu, command palette,
  cancellation, and navigation behavior where applicable.
- No user-visible dead controls, fake data, placeholder UI, disconnected command
  handlers, or accidental fallthrough into VS Code tabs.
- Tests or explicit verification, including `npm run basehalf:smoke` for
  workbench/UI routing changes.

Large modules may be split into smaller coherent submodules, but each commit
should complete the scope named by that commit.

## Active Module Tracks

### 1. Workbench Profile And Window Shell

Goal: BaseHalf launches as a VS Code-based Electron product with a BaseHalf
profile, predictable window layout, and hidden stock surfaces that conflict with
the product.

Done means:

- BaseHalf product profile is the default for this branch.
- Product identity is BaseHalf-owned: app names, data folders, URL protocol,
  macOS bundle id, Windows identifiers, Linux executable/icon names, and
  GitHub auth callback scheme are not left as Code OSS defaults.
- Activity bar/sidebar/editor/auxiliary layout matches BaseHalf direction.
- The button that shows and hides the sidebar is at the left end of the
  title bar, and the header of Card Detail holds no such button
  ([layout controls](specs/layout-controls.md), D56).
- VS Code-native Agent/Chat/Copilot/Sessions product surfaces are hidden unless
  explicitly remapped into Agent Area.
- Generic extension marketplace UI is not exposed before the curated extension
  policy is ready.
- Startup does not black-screen, flicker into stock VS Code, or show confusing
  empty editor branding.

Current status: product identity is renamed to BaseHalf in
`product.json` and the VS Code-base dev package is renamed to
`basehalf-vscode-dev`; dev Electron prelaunch verifies the product-specific
executable/app bundle, and the BaseHalf smoke runner fails fast if the runtime
or development identity drifts back to Code OSS.

### 2. Files, Explorer, Canvas, And Card Detail

Goal: Reuse VS Code Explorer/file service mechanics while routing user
activation through BaseHalf's canvas model.

Done means:

- Explorer rows, context menus, create/rename/delete/copy/paste/import/upload,
  drag/drop, keyboard navigation, and refresh behavior remain VS Code-quality.
- File activation opens BaseHalf card detail by default.
- Folder activation opens the corresponding BaseHalf canvas.
- Open Editors is hidden from the product sidebar.
- Dirty card-detail navigation is blocked through the BaseHalf flush gate.
- Notebook, override, side-by-side, and other explicit VS Code editor requests
  remain available as intentional fallback paths.
- Quick Open and Search result activation use the same routing as Explorer.

Current status: the routing submodule is implemented and covered by the
BaseHalf Electron smoke runner.

### 3. Git, SCM, GitHub, And GitGraph

Goal: Stop hand-rolling Git behavior and rely on VS Code's Git/GitHub/SCM
architecture wherever possible.

Done means:

- Source Control panel behavior, repository rows, branch picker, commit box,
  change groups, context menus, command enablement, and toolbar state match VS
  Code source behavior.
- Publish, sync, fetch, pull, push, branch selection, upstream/no-upstream,
  no-remote, auth-required, empty repo, detached HEAD, and error states are
  connected through VS Code-shaped command/auth/progress/notification flows.
- GitHub auth opens the expected VS Code authentication path, including device
  flow/browser flow behavior.
- Browser callback auth requires a BaseHalf-owned GitHub OAuth app/client
  secret and callback scheme. Without that configured, the expected source
  behavior is the VS Code OSS no-secret fallback: device code first, then PAT
  where the client is unsupported.
- No BaseHalf-specific popover or toast replaces a VS Code-native flow unless a
  deliberate product decision says so.
- GitGraph is either sourced from a VS Code-compatible extension/provider path
  or clearly mapped onto VS Code SCM/repository state.

Current boundary note:
[git-scm-github-gitgraph.md](git-scm-github-gitgraph.md) maps GitGraph onto VS
Code's SCM history provider and Source Control Graph view.

### 4. Search, QuickInput, And Command Palette

Goal: Reuse VS Code QuickInput/Search UX while preserving BaseHalf navigation.

Done means:

- Quick Open, command palette, text search, and file search use VS Code's
  single QuickInput surface rather than separate custom popovers.
- Preview, accept, cancel, keyboard navigation, recently opened rows, and
  active-item behavior are aligned with VS Code.
- File/folder accept routes into BaseHalf card detail/canvas.
- Search errors, empty results, ignored files, binary files, and large folders
  have clear states.

### 5. Markdown, Rich Editor, Source, And Preview

Goal: Preserve BaseHalf's rich document model while integrating with VS Code's
text document and working-copy infrastructure.

Done means:

- Rich editor keeps the BlockNote-style editing experience.
- What the rich editor offers is what a note's file keeps: each format it
  shows is written into the Markdown file and shows the same after the note
  opens again ([formats of a note](specs/note-formats.md), D110).
- Source projection uses VS Code editor infrastructure.
- Preview projection follows VS Code's Markdown preview/custom-editor pattern.
- All projections share one source of truth and one dirty/conflict/save model.
- External disk changes, save failures, serialization errors, and navigation
  prompts are complete.
- Frontmatter, including a note's `upstream` list, survives rich editing
  byte-for-byte; the rich projection never writes cached frontmatter
  ([reference graph](specs/reference-graph.md#rich-editor-coherence)).

### 6. Workspace Metadata, Reference Graph, And Legacy Cleanup

Goal: Store each reference once in its downstream node, keep `.bh/` as plain
BaseHalf project metadata, and remove what earlier releases wrote, using VS
Code file, working-copy, and storage services underneath. The owning
specifications are [reference graph](specs/reference-graph.md) and
[workspace state and legacy cleanup](specs/workspace-state-and-legacy-cleanup.md).

Done means:

- Each reference `A → B` is stored once, in B's `upstream` list: Markdown
  frontmatter, or `.bh/mirror/<path>/upstream.yaml` for other nodes, drafts
  of generation cards included. The reverse direction is derived by an
  in-memory index and never stored.
- Reference operations write through the document's working copy or a
  compare-and-swap writer, with the specified canvas undo, refusals, and
  recovery.
- Dangling, invalid, and unreadable entries are visible issues with explicit
  repair actions; nothing removes them automatically.
- Workbench moves offer the rename refactor, and legacy badge pairs move into
  downstream stores only after the user confirms.
- `badge.yaml`, `canvas.yaml`, `adhd.yaml`, `appearance.yaml`,
  `upstream.yaml`, `generation.yaml`, and `made.yaml` are read/written
  through explicit services.
- Canvas viewports persist per folder in VS Code workspace storage, not in the
  workspace.
- Legacy focus and agent-harness files are removed automatically and disclosed;
  BaseHalf sections in root agent files are removed only after confirmation.
- Every read-modify-write path is protected by the keyed mutex.
- Corrupt YAML, missing files, permission errors, symlink hazards, and external
  edits have clear behavior and tests. Unreadable mirror content never blocks
  a card move or a file operation
  ([mirror file resilience](specs/mirror-file-resilience.md), D40).
- BaseHalf services observe user files; they change user content only through
  explicit or confirmed operations.

### 7. Agent Area, Terminal, And Extension Agents

Goal: Replace VS Code's default terminal/agent surfaces with BaseHalf's
right-side Agent Area while keeping extension compatibility.

Done means:

- The five user choices are represented as first-class session types: TUI
  Codex, TUI Claude Code, VS Code extension Codex, VS Code extension Claude
  Code, and Terminal.
- VS Code terminal API calls from extensions can be hosted in Agent Area.
- Session lifecycle, naming, persistence, focus, split/restart/kill, and
  process errors are complete.
- Qualifying local Claude Code TUI sessions receive the BaseHalf launch
  instruction and relaunch once without it after an early non-zero exit; other
  session types receive none
  ([agent launch context](specs/agent-launch-context.md)).
- The existing Ghosty-inspired terminal interaction quality is preserved.
- Agent Area terminals identify as BaseHalf and turn the wheel into input with
  Ghostty's semantics, so full-screen TUI agents scroll smoothly
  ([Agent Area terminal](specs/agent-area-terminal.md)).
- A full-screen program's own background reaches the edges of its Agent Area
  pane, with no strip of another color beside or under it (D86).
- A folder opens with the tabs and panes its Agent Area was closed with, each
  session started anew when it is first in view (D147). The processes of
  sessions are not kept through a reload.
- Stock VS Code Agent/Chat/Copilot/Sessions UI does not leak into the product.

### 8. Extension Allowlist, Authentication, And Secrets

Goal: Enable the extension ecosystem deliberately, starting with Codex/Claude
agent extensions and GitHub auth.

Done means:

- BaseHalf has a curated product allowlist rather than exposing the full
  marketplace by default.
- No plugin catalog, plugin manager, or community publishing surface
  exists; the plugin platform is removed (track 11, D76).
- Required VS Code APIs for selected extensions are present: commands,
  terminals, webviews, auth, secrets, storage, configuration, and file access.
- Blocked extensions fail with a clear product-level reason.
- GitHub/Microsoft auth and SecretStorage use VS Code-compatible flows and do
  not rely on BaseHalf-specific settings detours.
- GitHub auth credentials are product-owned, not copied from Microsoft's VS
  Code release secrets; development builds can inject the BaseHalf OAuth app
  through `BASEHALF_GITHUB_CLIENT_ID` / `BASEHALF_GITHUB_CLIENT_SECRET`.

### 9. Theming, Layout, And Interaction Fidelity

Goal: BaseHalf should feel like a coherent VS Code-based product, with VS Code
quality controls where reused and BaseHalf-specific UI where necessary.

Done means:

- Sidebar, SCM, QuickInput, buttons, menus, toolbars, focus rings, hover states,
  keyboard behavior, spacing, and typography align with VS Code source behavior
  unless intentionally BaseHalf-specific.
- BaseHalf canvas/card detail/Agent Area have stable responsive layout and no
  overlapping text or controls.
- The workbench shows VS Code's default dark color theme and its card
  layout, as VS Code 1.141 implements them
  ([workbench appearance](specs/workbench-appearance.md), D51). The canvas
  and the Agent Area terminal still have a dark palette of their own, so a
  light theme is not complete.
- Dark/light/high-contrast themes use VS Code theme tokens instead of hardcoded
  one-off palettes where possible.

### 10. Packaging, Dev Loop, And Regression Harness

Goal: Developers can run and verify the VS Code-base product reliably.

Done means:

- The VS Code tree can run in development Electron mode.
- A repeatable smoke command verifies startup and key BaseHalf workbench routes.
- Failure artifacts are written for UI smoke failures.
- The branch has clear commands for compile, precommit, and BaseHalf smoke.
- Packaging/update strategy is defined before release work, not guessed from
  the old Electron shell.

Current status: `npm run basehalf:smoke` and
`npm run basehalf:smoke-no-compile` exist and cover product
identity, canvas startup, hidden Open Editors, Source Control's VS Code Git
provider, Quick Open, Quick Text Search, and folder routing.

### 11. Built-in AI Video And No Plugins

Goal: AI Video works from the first start with no install step, the product
has no plugin surface, and neither the product nor the repository holds a
plugin platform.
The owning specification is
[built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md).

Done means:

- A packaged build carries AI Video as BaseHalf's own code and admits no
  extension (D75; until then it carried AI Video among its built-in
  extensions and admitted only that copy).
- The Activity Bar shows exactly Files, Git, and Search. No command, link, or
  message leads to Plugins.
- BaseHalf makes no request to the plugin registry or the publishing portal.
- Extensions that an earlier build's plugin installer put into a profile do
  not run.
- The platform's code, tooling, workflows, developer packages, and
  infrastructure definitions are gone from the repository (D76). VS Code's
  own extension system stays as VS Code has it.

Current status: the client and the repository are done. The services were
retired by hand and deleted on 2026-11-05: the registry, the storage, the
database, and the publishing portal and its API are gone, and the signing key
is deleted on 2026-11-12. The release token is still in its environment, and
the published developer packages are not deprecated. Builds that are already
distributed still show the Plugins library and keep showing their catalog
error until they are updated.

### 12. Worlds, Boards, And Boards That Run

Goal: a hardware product is made in a workspace as software is. An agent on
the other half of the screen writes files; BaseHalf's own engines build,
check, picture, and run them from a command; and a person sees the same on a
card and in its view. A part is a solid, a board is a board with its copper,
and a board with a microcontroller runs its firmware.
The owning specifications are [worlds](specs/worlds.md),
[boards](specs/boards.md), [running a board](specs/board-running.md),
[running a world](specs/world-running.md), [world
physics](specs/world-physics.md), and [the schematic](specs/schematic.md),
each of which names its decisions.

Done means:

- A world file is a card that opens into a world. Solids are exact: made by
  steps, named by face, checked for being one closed piece, for shared space
  and for gaps, and written as files a machine shop and a printer take.
- A board file is a card that opens into a board view. The engine draws the
  copper, checks what it drew, and writes the files a factory takes. A board
  stands in a world as a solid among the parts around it.
- A board runs its microcontroller's firmware against its circuit, from the
  command and in its view, and says what in the circuit cannot be right.
- Files of one product share their sizes, so one number changes the board,
  the part that holds it, and the product.
- Every engine and library is under a licence the
  [dependency policy](dependency-policy.md) allows, and works with the
  network off.
- An agent that has only the skill's text builds a product and passes a
  change request. Trials of that are the measure of each round.

Current status (2026-11-29, on the branch `feat/world-engine`, not on
`main`): the three engines and their commands are built; the cards, the
world view with changes by hand, and the board view are built; shared
sizes are in the commands and in the window; a run is in the command and
in the board view. Logic of one's own (D164), as the gates a synthesizer
wrote, runs on a board in the command and in the board view, beside the
microcontroller or without one. A run knows the buses at the level of
bytes (D165): the traffic of the chip's I2C and SPI hardware, a part on
the I2C bus as an address with registers, text sent to the serial input,
and voltages given to the pins the chip measures, in the command; the
board view shows the findings of a bus. A footprint may be a KiCad
footprint file, which the card and the view follow, and a board goes out
as a KiCad board with a project that holds its rules (D166). A run works
out the voltages and currents of its board at rest in each state, holds
each part to its ratings, and says how long a battery lasts (D168), in the
command; the board view shows its findings. After a trial of an agent, a
light is lit by its current along the curve of its material, a run takes
`set` and a resistor its `ohms`, and a run finds a light too dim to be
seen, a chip whose supply is below what its clock needs, a regulator's
enable left open, and a USB-C receptacle without its CC resistors (D170).
A `vary` of a world works out what lies between its poses: where the world
stops being `ok` and two parts touch, and the least gap of a pair along
the way, which finds a part that passes through another between two poses
(D172). The space two parts share is measured also where the hole of one
is tangent to a face of the other, with BaseHalf's patch of the kernel's
boolean (D174). After a trial of an agent, a `vary` searches every pair of
parts that move to each other, named or not, and finds the one that passes
through another between two poses; a report names the part of a board
that meets another object, and the leads of a through-hole part stand out
under the board (D176). A pour may carry its net in place of traces: the
router leaves the net out, and each of its pads reaches the plane by its
hole, the plane's copper, or a via laid beside it before routing (D177).

Since then (2026-12-03, on the branch `vibe-engineering`, not on `main`):

- Parts: holes and fasteners by their standards (D178), and gears (D198,
  D199). A person looks inside a world and moves its joints without writing
  its file (D181).
- A world runs. Its boards run their firmware, their actuators move its
  joints, and their sensors read it back (D182), in the command and in the
  world view (D184, D189, D190). The bodies have mass, touch, slide, and are
  carried (D193, D195 to D197, D201, D203, D205, D209). A person's hand acts
  on a running world with a person's force (D210).
- Boards: heat (D185), an ATmega2560 (D183) and an RP2040 (D208), sensor
  chips on I2C and SPI and an SSD1306's pixels (D207), capacitors and
  windings in the circuit (D204, D206), reports held to each part's own
  figures (D191, D196, D211 to D213), and a schematic that shows the circuit
  working (D194).
- A picture of a run shows what the run made (D214). The world view has two
  states, Arrange and Run, the ground, the axes, near and far, and one
  handle that moves and turns one object or several (D215).

Not started, each with its own part of a specification first: a ground that
holds what stands on it, a hand in the view that pushes a running machine, a
recorded run whose time is dragged back, and a part added by dragging its
card into a world; the lines of a bus moved bit by bit; alternating signals;
a chip with a radio; logic as a bit file and as silicon; and files of other
tools brought in.

## Current Execution Order

1. Complete the module audit against D23 and VS Code source, with parallel
   agents for Files/Canvas, Git/SCM/GitHub, Agent Area/Terminal/Extensions, and
   Markdown/workspace metadata.
2. Fix any user-visible dead controls or disconnected command paths before
   adding new surface area.
3. Finish Git/SCM/GitHub next, because it is the module that most benefits from
   using VS Code directly and the one where hand-rolled behavior previously
   caused the most mismatch.
4. Finish Search/QuickInput and Files/Canvas activation as one routing family,
   because all accepted resources must enter the same BaseHalf navigation model.
5. Land D35–D37 in the slice order of
   [reference graph delivery](specs/reference-graph.md#delivery): workspace
   state, frontmatter safety, the reference store flip, the rename refactor,
   and agent guides with launch context. Finish Markdown projections with them
   as one document ownership family.
6. Finish Agent Area extension compatibility, starting with Codex and Claude
   extension paths.
7. Land track 11 before the next packaged release: stop the scheduled
   promotion workflow first, then make AI Video built in and remove the plugin
   surface in one change, then take the portal and its API out of service.

## Historical Notes

The old Core-backed desktop app, CLI, and hand-rolled VS Code-like Git/SCM
refactor are historical reference material. The important source commit for the
old product/business logic is:

`feat(editor): code files first-class - Monaco code editor + canvas cards`

Use that commit to understand BaseHalf's original canvas/card/editor behavior.
Do not treat the later hand-rolled Git/SCM/GitHub refactor as architecture to
preserve; it was sunk cost replaced by the VS Code-base strategy.
