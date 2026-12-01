# Key decisions (with the reasoning)

Short ADR-style record of the calls that shaped this project, and *why* — so we
(and contributors) don't relitigate them by accident.

> **2026-05-27+ architecture pivots**: D2 / D3 / D7 (event-log as source of
> truth) were **overturned** when the team replaced the event-log model with
> **MD = content truth + `.bh/` = local derived mirror + git = user-file history**. D5
> (CLI-first over one core) was later superseded by the Electron desktop path
> and the 2026-06 VS Code-base migration. D8's library picks have also evolved
> (see notes inline). D12–D44 capture the current direction; D35–D38
> (2026-09) revise parts of D12, D13, D14, D19, D24, D36, and D37 as noted inline,
> D39 (2026-10) refines D21, D40 (2026-10) refines D12 and D19, D41
> (2026-10) refines D37 and D40, D42 (2026-10) refines D37, D43
> (2026-10) refines D36, and D44 (2026-10) refines D37, D40, and D43.
>
> The full reasoning for the pivot lives in `private-docs/` (internal: IR-v2,
> SR-v0, 架构宪法). This file keeps a one-paragraph summary per decision plus
> superseded markers so the historical thread stays readable.

## D1 — We are a substrate, not an agent (still active)

**Decision.** Build the storage + write-path + retrieval layer. Do **not**
build agent orchestration: no planning, no model calls, no agent loop, no
task-specific features ("arrange into a heart").

**Why.** The agent is Claude Code / Codex / Cursor. Their reasoning improves
every month; re-building it means perpetually trailing the frontier and
competing with our own distribution channel. We provide capability primitives;
the agent provides intelligence.

**Consequences.** No Vercel AI SDK / OpenAI Agents SDK / LangGraph in core. The
agent-facing surface is a **published file protocol** (see D14), not an
embedded runtime.

## D2 — ~~One write path: the Command Bus → Event Log~~ (superseded by D12)

**Original decision.** Every change (user, agent, import, future sync) goes
through one fixed set of commands, each producing an event. No second write
path.

**Why it was overturned.** The "Command Bus → Event Log → Reducer → Projection"
loop was a heavy invariant to enforce against agents that already have their
own file tools (`Edit`, `Write`, `Bash`). Asking agents to route every MD edit
through `bh` was friction we couldn't justify. **D12** simplifies: MD is the
truth; agents edit it directly; bh is a passive observer with one writable
domain (`.bh/`).

## D3 — ~~The event log is the source of truth~~ (superseded by D12)

**Original decision.** The append-only event log is canonical; SQLite tables,
search indexes, editor state — all derived and rebuildable.

**Why it was overturned.** Event-log-as-truth was a second source of truth
parallel to the user's actual files. When the user's MD file says X and the
log says Y, the user trusts the file, not the log — by Hyrum's law on disk.
**D12** makes MD the truth (Obsidian-style) and `.bh/` derived. Git provides
history/undo (D13).

## D4 — Grounded + auditable + reversible (re-scoped by D12 / D13)

**Original decision.** The substrate enforces provenance, sources, audit, and
undo at the write contract.

**What changed.** The "agent literally can't write an un-attributed fact" line
was tied to D2/D3. Now that agents edit MD directly, **audit comes from git**
(every commit is signed work, with author + timestamp + diff); **grounding** is
optional metadata (badge.references) that the agent can read and use. We don't
*enforce* grounding at write time anymore — we make it cheap and obvious.

## D5 — ~~Interface: CLI-first, MCP as a thin wrapper later~~ (superseded by D15 / D19 / D20)

**Original decision.** Ship a CLI first. Add an MCP server later. Both are thin
adapters over one `core`.

**Why it was overturned.** The product became an Electron desktop app first
(D15), then the old CLI package was deleted with the `.bh/mirror/` refactor
(D19), and the 2026-06 migration moved the desktop architecture toward a real
VS Code base rather than one `@basehalf/core` door (D20). Do not restore the
old `bh <cmd>` product path as current architecture.

## D6 — Local-first now; collaboration deferred but pre-wired (still active)

**Decision.** No multi-user real-time collaboration or sync server in v0/v1.
The rich Markdown projection may use one local, per-file YJS document so edits
merge incrementally and the collaboration seam exists without making YJS a
second content truth. Markdown files remain truth and git remains the external
conflict-resolution layer.

## D7 — ~~Event tiering + compaction~~ (no longer applicable — no event log)

**Why it was dropped.** D2/D3 overturn (D12) means no append-only event log at
all. Storage stays naturally bounded by the size of MD files plus local `.bh/`
YAML mirror state.
High-frequency events (e.g., per-keystroke text) don't apply — the editor
writes to MD on save, not per-keystroke.

## D8 — Stack: TS + SQLite-when-needed; build on existing OSS (updated)

**Decision.** TypeScript + Node + Electron for the production stack, with VS
Code as the desktop substrate. User files hold content truth and sparse YAML
under `.bh/mirror/` holds derived product metadata. Add SQLite (+ FTS5) only
when a measured local index or search workload demands it.

**Library picks** (the ones we actually use):

- **Block editor:** **BlockNote** — closest to Notion experience; React-native; MIT
- **Canvas:** **React Flow** (`@xyflow/react`) — free-position + edges, MIT
- **PDF:** **EmbedPDF** (`@embedpdf/snippet`) — ready viewer UI on self-hosted PDFium WASM; MIT
- **Rich projection:** **YJS** — local per-file live document; Markdown stays truth; MIT
- **Files, watching, workbench state:** VS Code-native services

**Library picks that did *not* survive vetting:**

- ~~tldraw~~ — source-available, requires commercial license (see
  [dependency-policy.md](dependency-policy.md))
- ~~BlockSuite~~ — MPL-2.0 weak copyleft + complexity overhead vs BlockNote for
  our use case
- ~~ProseMirror + Tiptap from scratch~~ — too much UI to build vs picking
  BlockNote which is already Notion-shaped
- ~~pdf.js with a hand-built viewer shell~~ — excellent low-level renderer, but
  recreating search, outline, selection, zoom, virtualization, and accessibility
  is unnecessary while EmbedPDF provides a permissive ready-made viewer
- ~~standalone chokidar / Zustand desktop orchestration~~ — superseded by the
  real VS Code workbench, file, working-copy, and contribution services

Rust sidecars (Tantivy / notify-rs) are deferred per the architecture
constitution — only profile-driven, not pre-built.

## D9 — License & IP: Apache-2.0 + CLA + (long-term) open-core (still active, with timing note)

**Decision.** Apache-2.0 core; require a CLA; monetize via a cloud/team layer
(open-core); trademark the product name.

**Timing (added 2026-05-27).** **v0 and v1 are fully open source + free** —
no paid tier, no feature gating, no commercial editions. The open-core paid
layer (cloud sync / team / SSO) is a v1+ option that we'll decide on when the
product is mature. The CLA is set up now because it keeps the option open;
nothing is being commercialized today.

## D10 — Naming & brand: single brand "BaseHalf" + edition words + trademark policy (still active)

**Decision.** The product is **BaseHalf** (by Pointa Labs, Inc.;
basehalf.com). Use **one brand** across editions, distinguished by *edition
words* — **BaseHalf** (open, Apache-2.0) — rather than separate brands.
Protect with a trademark policy ([trademark-policy.md](trademark-policy.md))
rather than a second product name.

## D11 — Contribution intake: CLA gate before publish (still active)

**Decision.** Stand up the full CLA gate before the repo opens for
contributions: `CLA.md`, the CLA Assistant bot, branch protection requiring
the CLA check + review.

## D12 — MD = content truth; `.bh/` = local derived mirror; git = user-file history (NEW, overturns D2/D3; references revised by D37)

> **Note (2026-09, D37).** References are no longer BaseHalf-added metadata
> under `.bh/`: each is stored once by its downstream node, in Markdown
> frontmatter or `.bhnode` for those kinds. BaseHalf no longer ignores `.bh/`
> in git; see [workspace state](specs/workspace-state-and-legacy-cleanup.md).

**Decision.** Markdown files on disk are the source of truth for content.
Anything BaseHalf adds (badge metadata, canvas positions, references) lives
under `.bh/` as local derived mirror/runtime state. Git provides history and
undo for user-authored files; `.bh/` itself is ignored.

**Why.** Two reasons:

1. **Agents already edit MD directly.** Trying to route every agent edit
   through `bh` was friction we couldn't enforce. Treating MD as the truth and
   bh as an observer matches reality.
2. **Obsidian vault model.** Users can open the same folder with Obsidian /
   VSCode / any editor. bh adds a layer; bh's absence doesn't lock users out.

**Consequences.** The watcher (chokidar + reconcile-on-launch) is how bh stays
in sync with external edits. Modules that touch user files must be
**observers**, never owners.

## D13 — bh never modifies user files unprompted (NEW, scope clarification; revised for references by D37)

> **Note (2026-09, D37).** Explicit reference operations, a confirmed or
> opted-in rename refactor, and a confirmed migration may edit the `upstream`
> frontmatter key (see [reference graph](specs/reference-graph.md#invariants)).
> Nothing else changes: background services still never write user files.

**Decision.** bh's own code never writes to user files (`.md`, `.pdf`,
`.docx`, etc.) in the background. The only writes to user files happen when
the user explicitly edits something through the BaseHalf UI (block editor,
rename in file tree, etc.) — at which point bh is the editor, doing the
user's bidding.

**Why.** The Apache-2.0 / Obsidian-vault promise is "your files are yours." A
silent rewrite of frontmatter, formatting normalization, or auto-tagging
violates that. The agent edits MD with its own tools — that's a separate path
bh doesn't gate.

## D14 — Agent protocol = publish, not inject (NEW; file shapes updated by D19; delivery refined by D36)

> **Note (2026-09, D36).** BaseHalf no longer writes a hint into `CLAUDE.md`.
> Agent Area Claude Code sessions receive a static, workspace-independent
> instruction at launch; BaseHalf still never injects workspace content.

> **Note (2026-06).** The *principle* (publish a file protocol, don't inject)
> still holds. The specific file shapes below were replaced by the
> `.bh/mirror/` YAML tree — see [D19](#d19--bhmirror-yaml-model-cli--inbound--proposals--focusmd-deleted-new-2026-06-focus-superseded-by-d35-references-by-d37-hint-and-git-policy-by-d36).

**Decision.** bh publishes the workspace graph to known paths in `.bh/`:

- `.bh/focus.md` — what the user is currently looking at
- `.bh/badges/<file>.json` — per-file metadata (prompt + references)
- `.bh/index/inbound.json` — reverse-reference index

The agent reads these files (instructed via the CLAUDE.md hint installed at
workspace setup) and navigates the graph itself, deciding what to load and how
deep based on its own token budget.

**Why.** bh runs on the right screen; the agent runs on the left screen
(Claude Code / Codex). bh has no access to the agent's system prompt or
context window. The publish model works for **any** agent that can read
files — no MCP server required.

**Contrast with inject-style designs.** Some products build a context graph
server-side and inject the assembled result into the agent's system prompt.
That model doesn't fit here — bh runs alongside an external agent it has no
control over, so we can't (and shouldn't) try to dictate token budget or
traversal depth on the agent's behalf.

## D15 — Electron desktop app, Mac first, cross-platform target (NEW)

**Decision.** The production product is an Electron desktop app. Mac is the
first platform; Windows follows; Linux comes when there's pull. The CLI
remains the agent-facing surface; the desktop app is the human-facing one.

**Why.** Electron because we want to reuse React + BlockNote + React Flow on
the renderer and a Node main process for filesystem + chokidar (same model as
Obsidian / VSCode). Mac first because the team dogfoods on Mac and target
users (curious learners using AI tools) over-index on Mac.

## D16 — Target user = curious learners using AI to learn (NEW)

> **Revised by D95 (2026-10-27).** BaseHalf has no single main user: learners
> are among the people it is for, with creators of AI media, people who think
> in maps, and people who review code. The rest of D16 stands.

**Decision.** The primary user is **someone who learns new things with AI**
— students cramming, PMs ramping on a new domain, anyone teaching themselves
a field by chatting with Claude / Codex. The product is *not* scope-locked
to one persona; the affordances are generic.

**Why.** This user feels the pain BaseHalf solves: chat context evaporates,
files are scattered, Notion / Obsidian don't fit AI workflows, and the right
screen is empty space waiting to be useful. They're the natural beachhead.

## D17 — Compound thinking = the product form (NEW, overturns earlier "memory layer" framing)

**Decision.** BaseHalf is a **compound thinking workspace** — a place to
recombine fragments (files + notes + references) into new views, repeatedly,
without copying. Earlier framing as a "memory layer for coding agents" was a
narrower wedge that didn't match what users actually do with the product.

**Why.** Eight-question interview with the founder (2026-05-27) clarified
that the killer use case isn't "agent recall" — it's "I have a folder of
stuff, help me think with it." The agent makes this 10x better but isn't
the *point*. The point is the right screen being usable for thought.

## D18 — Decisions module retired; corpus moved to MD in private docs (NEW, 2026-05-28)

**Decision.** Remove the `decisions` module from `@basehalf/core` and the
`bh decision` subcommands from the CLI. The team's product / architecture
decisions corpus moves to MD files under `private-docs/decisions/<slug>.md`
(one file per decision, frontmatter + rationale body), grepped and read
directly without a CLI wrapper.

**Why.** The `decisions` module was built for the original v0 wedge ("memory
layer for coding agents" — see [D17](#d17--compound-thinking--the-product-form-new-overturns-earlier-memory-layer-framing)),
where decision provenance was the product's first aha loop. After the pivot
to compound thinking (D17), the target user is no longer a programmer
tracking architecture decisions; it's a curious learner organizing files
([D16](#d16--target-user--curious-learners-using-ai-to-learn-new)). Keeping
`bh decision` as a user-facing feature would misadvertise the product as
"for engineers."

The module's reasonable remaining role — **internal dogfood tool** for the
BaseHalf team to track its own decisions — fits better as plain MD files
alongside the rest of `private-docs/` (which is already MD: IR, SR,
architecture constitution, product vision). MD makes the corpus
human-readable, greppable, and (once the v0 desktop app ships) navigable on
canvas as native badges — without a separate storage format.

**Consequences.** `bh decision *` subcommands no longer exist. The earlier
46-decision JSON corpus has been migrated to `private-docs/decisions/`
(private repo); the new corpus convention is in `private-docs/decisions/README.md`.
The deleted module lives in git history if you ever need to reference its
schema or commands.

## D19 — `.bh/mirror/` YAML model; CLI / inbound / proposals / focus.md deleted (NEW, 2026-06; focus superseded by D35, references by D37, hint and git policy by D36)

> **Note (2026-09).** `focus.yaml` and `current_focus.yaml` are removed (D35).
> Badge `references`/`referenced_by` are replaced by downstream `upstream`
> lists (D37). The `HINT_BODY` workspace hint and the claim that all of `.bh/`
> is git-ignored no longer hold (D36,
> [workspace state](specs/workspace-state-and-legacy-cleanup.md)).

**Decision.** Align the code to `private-docs/focus_mode_spec/`. `.bh/` becomes a
per-node **mirror tree** of YAML files instead of the old mix of JSON badges,
a Markdown focus brief, and a separate reverse index:

- `.bh/mirror/<path>/badge.yaml` — a node's `description`, outbound `references`
  (plain paths), and the **embedded** `referenced_by` reverse index.
- `.bh/mirror/<folder>/canvas.yaml` — the visual layer split out of the badge:
  child card positions + `edges` (endpoints + anchors).
- `.bh/mirror/<path>/focus.yaml` + `.bh/current_focus.yaml` (a symlink) — focus
  flips from a hand-curated active-file list to a **real-time viewport mirror**:
  whatever node the user is looking at IS the focus, and the symlink is the
  agent's single per-turn entry point.
- `.bh/mirror/<file>/adhd.yaml` — per-file reading aids (`highlight_keywords` +
  already-read line-ranges).

**What was deleted.** The `bh` CLI package (the desktop app drives
`@basehalf/core` over IPC — `run(command, args)` is the only door now), the
`inbound` module (the reverse index moved *into* `badge.referenced_by`,
maintained on the target badge), the `proposals` write-back module (overturning
the short-lived agent-write-back experiment), and the `.bh/focus.md`
curated-brief / turn-intent / `# source-folder:` provenance / "Copy brief"
machinery (replaced by the `focus.yaml` viewport mirror). New module: `adhd`.

**Why.** The hand-curated focus brief asked the user to translate what was
already obvious on their screen ("which files, what I'm looking at") into a list.
A viewport mirror removes that step — the agent reads the same node the user is
looking at, with zero bridge-building (this realizes the
[agent-bridge-design](agent-bridge-design.md) "shared attention is free" north
star at the file-protocol level). Splitting `canvas.yaml` out of the badge keeps
the badge a pure semantic layer (plain-path references) and the canvas a pure
visual layer. Embedding `referenced_by` makes "who points at me?" one read.

**Consequences.** This was a **clean break** — no migration of old `.bh/`
layouts (the spec assumes a fresh mirror). The whole `.bh/` tree is local
derived runtime state and is ignored by git. The canonical agent-hint text now
lives in `HINT_BODY` in `packages/core/src/modules/workspace/setup.ts`. This
decision supersedes D14's specific file shapes (`.bh/focus.md` /
`.bh/badges/<file>.json` / `.bh/index/inbound.json`) while keeping its principle
intact: **publish a file protocol any file-reading agent can navigate, don't
inject into the agent's context.**

## D20 — VS Code as substrate, BaseHalf as canvas-first product (NEW, 2026-06-30)

**Decision.** The migration uses VS Code as the lower application substrate,
not as the final product shape. Reuse VS Code's native capabilities for files,
working copies, Git/SCM, GitHub auth, quick input, search, editor
infrastructure, workbench services, terminal process/profile APIs, menus,
keybindings, notifications, progress, and dialogs. Keep BaseHalf's own product
layer for the `.bh` mirror protocol, canvas, focus/ADHD state, badge/reference
graph, agent-oriented search/brief logic, canvas-first navigation, and the
right-side Agent Area.

**Why.** The previous hand-rolled VS Code-like Git/SCM/GitHub/workbench refactor
was sunk cost: it tried to chase mature VS Code systems from the outside. Using
VS Code as the base lets BaseHalf inherit those systems while still preserving
what makes the product different: folders are AI-native canvases, the canvas is
the background, opening a card enters a BaseHalf card-detail surface, and
standard VS Code editor groups are fallback/advanced capability rather than the
primary open model.

**Consequences.** `@basehalf/core` becomes historical migration material for the
original product semantics, not the required desktop architecture center. For
Markdown, the text file / VS Code `TextDocument` / working copy is the single
source of truth, with BaseHalf projections inside card detail: rich editable
Markdown by default, raw source editing, and rendered preview. The rich
projection keeps BaseHalf's original BlockNote + per-file YJS live document +
byte-preserving splice-save model.

## D21 — Right side is Agent Area, not Terminal panel (NEW, 2026-06-30)

**Decision.** The right side of the app is an **Agent Area**. Terminal is one
renderer/session type inside it, not the product concept. Agent Area sessions
can be TUI agents (Codex CLI, Claude Code CLI, other shell/TUI agents through
BaseHalf's xterm/pty surface), VS Code-extension agents (through extension host,
webviews, commands, auth/secrets, and terminal APIs), or plain shell sessions.

**Why.** BaseHalf's terminal work already carries important interaction
quality: tabbed sessions, split panes, focus routing, zoom, soft close, and a
TUI-friendly xterm/pty surface. At the same time, VS Code compatibility is how
Codex/Claude-style extensions and the broader extension ecosystem can
participate. The right abstraction is therefore not "use VS Code's terminal UI"
or "keep only a custom terminal", but "route both TUI and extension-backed
agents into one BaseHalf-owned Agent Area."

**Consequences.** New right-side work should model agent sessions, not a generic
terminal panel. Extension calls such as `vscode.window.createTerminal()` should
open or attach to Agent Area sessions rather than reviving the default VS Code
terminal panel as the primary UI. VS Code's native Agent/Chat/Copilot/Sessions
product surfaces should be hidden or removed from BaseHalf: no default agent
views, chat panels, sessions welcome surfaces, status items, or commands should
ship unless they are intentionally remapped into BaseHalf's Agent Area. Their
services and APIs can remain as compatibility plumbing for extensions.

## D22 — Sidebar, extension allowlist, and file-open remapping (REVISED, 2026-07-13)

*Narrowed by D45: the Plugins library is removed and the sidebar has three
areas.*

*Extended by D51: the default themes extension is an allowed family too.*

**Decision.** BaseHalf's left sidebar has exactly four product areas: Files,
Git, Search, and a BaseHalf-owned Plugins library. Reuse VS Code's native
Activity Bar/view-container lifecycle, Explorer/Search/SCM mechanics, the
native extension-row renderer and ActionBar, context menus, settings, tree
state, drag/drop, and SCM behavior. Plugins is a curated BaseHalf catalog, not
the stock Extensions Marketplace. Do not add Agent or
plugin-defined global sidebars. File activation from Explorer/Search must remap
into BaseHalf navigation: folders open canvases, files open card detail, and VS
Code editor tabs remain fallback/advanced behavior.

The initial BaseHalf product profile uses a curated extension allowlist, not the
full marketplace. The allowed extension families are Git, GitHub, GitHub
authentication, Codex, and Claude.

**Why.** VS Code's sidebar infrastructure is better than BaseHalf's hand-rolled
sidebar for Files, Git, Search, Plugins, and right-click workflows, so reusing it reduces
product risk. But BaseHalf's differentiator is the folder-as-canvas model, not
VS Code's generic editor workspace. Similarly, VS Code extension compatibility
is valuable for GitHub auth and Codex/Claude, but exposing the whole marketplace
would force product and trust decisions before the BaseHalf product surface is
ready.

**Consequences.** Implement a BaseHalf window/contribution profile instead of
importing the stock VS Code desktop workbench wholesale. Keep
Explorer/Search/SCM and the BaseHalf Plugins container visible, hide generic
Extensions/Marketplace and VS Code-native Agent/Chat surfaces, and route
`open`/file-selection commands through BaseHalf's folder/canvas/card-detail
state machine. The Plugins container may reuse native menus, settings, and
extension-management services, but only the signed client-admitted catalog is
shown or installable.

## D23 — Module-complete migration, not MVP or intermediate shell (NEW, 2026-06-30)

**Decision.** The VS Code-base migration is not an MVP, spike, or temporary
shell. BaseHalf should be rebuilt as a complete product on top of VS Code's
architecture, module by module. Work may be sequenced and committed in pieces,
but a module is not considered done until it reaches product quality.

Each module's definition of done must include the relevant VS Code source
comparison, the chosen keep/delete boundary against old BaseHalf code, complete
expected UI states, interaction behavior, error/empty/loading states, and tests
or explicit verification. Temporary scaffolding is allowed only as local
construction support; it should not become a named product milestone or the
target state. A module cannot exit with placeholder UI, disconnected command
handlers, TODO-only integration seams, or behavior that is merely demonstrated
instead of usable.

When a large module must be split, each commit should name the smaller coherent
submodule it completes, such as routing, document ownership, preview rendering,
or focus mirror write-back. Those slices must still be complete for their stated
scope. Do not land user-visible dead ends, disabled controls, fake data, or
detached UI that exists only to reserve space for a later pass. The product can
be incomplete across modules, but a shipped path should not be intentionally
half-working inside the module currently being claimed.

**Why.** The failed hand-rolled Git/SCM/GitHub refactor showed that partial
reimplementations accumulate subtle UI and behavior mismatches. The new
strategy is valuable only if each module is carried far enough to replace old
BaseHalf behavior with a durable VS Code-aligned implementation. A "minimal
shell first" framing would invite half-built surfaces and defer the hard
integration questions until they are harder to fix.

**Consequences.** Planning should use module tracks rather than MVP stages:
workbench/window profile, Explorer/files/navigation/canvas, Git/SCM/GitHub,
search/quick input, Markdown/rich editor, Agent Area/terminal/extension agents,
extension allowlist/auth/secrets, `.bh` mirror integration, theming/layout, and
packaging/dev loop. Each track can be parallelized, but it should exit only
when the module is coherent enough to be kept, not merely demonstrated.

## D24 — References are explicit directed context flow; Markdown links only navigate (NEW, 2026-07-11; storage superseded by D37)

> **Note (2026-09, D37).** The semantics below stand. The two-endpoint
> storage, the "complete only when both endpoints agree" rule, and
> Repair/Discard are superseded: each reference is stored once by its
> downstream node.

**Decision.** BaseHalf's reference graph is a general directed context-flow
graph. `A → B` means that A's context flows into B: A's outbound `references`
contains B, and B's `referenced_by` contains A. This is not a containment tree.
Many-to-many relationships and directed cycles are valid; self-references are
not. A relationship is complete only when both mirror endpoints agree.

References are created only by an explicit user or Agent action. A Markdown
link is ordinary document navigation and does not create, remove, or otherwise
mutate a BaseHalf reference. Users and Agents may explicitly create cards and
reference relationships independently of the links inside those files.

`canvas.yaml` is only the visual projection of that semantic graph. Its edge
rows store endpoints and anchors, with no relationship `label`, `note`, or type.
If explanatory prose is useful, it belongs in an authored document, not in a
second hidden metadata field on the edge.

**Why.** Giving every edge one stable meaning makes the graph legible to people
and Agents without asking either to interpret free-form edge copy. It also keeps
Markdown content, navigation links, semantic context flow, and canvas geometry
as separate concerns instead of allowing one representation to silently create
or duplicate another.

**Consequences.** Relationship-label input, display, editing, APIs, and
persistence are removed. This is a clean break: legacy label-bearing mirror
data and label-specific fixtures are not compatibility contracts, and no
migration runs for them. Readers ignore retired label fields; canonical future
writes contain only endpoints and anchors. A one-sided external mirror write
fails closed: BaseHalf does not draw it or list it as a live relationship. The
Badge surface instead marks the incomplete pair and offers explicit Repair and
Discard actions. If the other endpoint cannot be read, BaseHalf reports that
metadata problem without guessing whether the pair is incomplete. Automated
services do not silently rewrite either case.

## D25 — Plugin platform: fixed shell, open center (NEW, 2026-07-12)

*Frozen by D45: the product has no plugin surface and admits only its
built-in AI Video.*

**Decision.** BaseHalf is a general AI-native file manager with a formal plugin
ecosystem. Its product shell stays fixed: Files/Git/Search/Plugins on the left,
BaseHalf-owned navigation around the center, and Agent Area on the right.
The Plugins entry is the BaseHalf-owned manager for that ecosystem; individual
plugins cannot add Activity Bar entries. D33 narrows the original “open center”
language: plugins add domain Recipes and Templates to the main canvas, plus card
previews and file-specific Card Detail Projections inside that shell; they do
not add a parallel canvas, project mode, or execution lifecycle. They may not
add competing global product areas, restore tab-first navigation, or change
BaseHalf reference semantics.

**Why.** A plugin can add substantial domain capability inside a protected
engine contract without rewriting the launcher, save system, main canvas, or
global controls. This keeps BaseHalf extensible without dissolving its product
identity into a generic VS Code distribution.

**Consequences.** The plugin system reuses VS Code's extension host and
extension lifecycle beneath BaseHalf-specific provider APIs. The first code
plugins are first-party and curated; the generic Marketplace remains hidden.
Reviewed domain-plugin payloads are installed into the user's extension profile
on demand instead of being pre-scanned system extensions. Disabling a plugin
falls back to ordinary BaseHalf folder/file surfaces.

## D26 — Code plugins are trusted local software (NEW, 2026-07-12)

**Decision.** BaseHalf follows VS Code's trust model for executable plugins:
publisher identity, allowlists, workspace trust, package verification,
enablement, and lifecycle management. A Node extension is honestly treated as
trusted local software, not presented as a finely sandboxed capability.

**Why.** Rebuilding an extension runtime would duplicate mature VS Code
infrastructure without removing the fundamental authority of executable local
code. BaseHalf can be stricter at admission instead: only official code plugins
initially, then curated/reviewed third-party plugins when the ecosystem is
ready. Declarative content packs can open earlier.

**Consequences.** BaseHalf core remains passive and contains no embedded LLM or
agent loop. A plugin's use of AI is its own disclosed product policy. Arbitrary
Marketplace extensions are not enabled merely because the underlying VS Code
extension host can run them.

## D27 — Plugin workflow output is local user-owned data (NEW, 2026-07-12)

> **Revised by D63 (2026-10-22).** What made a generated file, and a draft
> before its file exists, are card information in `.bh/mirror/`; the
> generated content itself stays an ordinary file in the user's folder. The
> rest of D27 stands.

**Decision.** Users and their Agents may explicitly execute plugin workflows.
Workflow definitions, project files, and generated artifacts are ordinary
local user files. BaseHalf and official plugins do not retain a BaseHalf-cloud
copy of project content; external providers receive the inputs submitted to
their operations.

**Why.** An open-center plugin surface is useful only if it can produce real
work, while BaseHalf's local-first promise requires that work to remain in the
user's project instead of an opaque service or extension database.

**Consequences.** Domain content truth never lives in `.bh/mirror`; `.bh/`
remains derived mirror/cache state. Explicit workflow execution is compatible
with D13's prohibition on unprompted automated writes. Uninstalling a plugin
does not remove or lock the files it produced.

## D28 — AI Video is the first official domain plugin (NEW, 2026-07-12)

*Changed by D45: AI Video is built in, not installed as a plugin. Its domain
boundary stands.*

**Decision.** After the plugin platform is ready, AI Video is the first official
domain plugin. It covers scripts, characters/scenes, storyboards and shot tasks,
Agent-assisted authoring, and connections to user-chosen video and voice
providers. Generated media returns to the local project.

**Why.** AI video work exposes the exact cross-tool, local-asset, workflow, and
Agent-context problems the plugin platform is intended to solve, while keeping
the general BaseHalf product independent of one vertical.

**Consequences.** The plugin stays provider-neutral and does not become a
timeline editor, compositor, grading tool, or final-cut application. Those jobs
remain with mature external editing products. The initial official plugin is
free and open source; connector packaging and automation policy remain
plugin-level decisions.

## D29 — Official plugin distribution uses a signed static catalog (NEW, 2026-07-13)

*Frozen by D45: the client fetches no catalog. The registry stays online for
builds that are already distributed.*

**Decision.** BaseHalf distributes its initial official plugins through a
product-owned, ECDSA P-256/SHA-256 signed catalog and immutable VSIX objects in
private S3 behind CloudFront. Client code owns admission: a server catalog may
publish versions only for extension IDs already allowed by that client build.
The generic Marketplace and arbitrary VSIX installation remain hidden.

**Why.** This keeps the first distribution plane small, cacheable, auditable,
and independent of the existing web application servers. VS Code already owns
profile installation, scanning, enablement, Extension Host lifecycle, and
uninstall; BaseHalf needs only authenticated discovery and package delivery,
not a second extension runtime or a premature Open VSX deployment.

**Consequences.** A single short-cache index points to one immutable
catalog/signature pair under `catalogs/<sequence>/`, preventing CDN publication
tearing. The client verifies exact catalog bytes, index/sequence agreement,
monotonic sequence, allowlist, compatibility, SHA-256, VSIX identity/version,
and HTTPS origin in that order. Verified catalog cache is usable offline; code
updates remain an explicit user action. Production packaging fails unless a
pinned P-256 public key is stamped into the client. CI signs through a
non-exportable AWS KMS key and never overwrites a VSIX. Rollback and withdrawal
publish a higher catalog sequence.
Open VSX, third-party publishing, payment, ratings, and the current EC2 stack
remain outside this decision.

## D30 — Curated community publishing uses one Basehalf account and a signer-separated pipeline (NEW, 2026-07-14)

*Frozen by D45, together with D31 and D32: community publishing is closed.*

**Decision.** Community developers use their existing Basehalf account and one
Publisher identity; there is no separate developer account. Publication is
curated: the CLI uploads an immutable candidate to private quarantine, the
server independently validates it, a human reviewer approves or rejects the
exact artifact, and a separately authorized worker promotes approved jobs into
the KMS-signed catalog. A reviewed Publisher identity in that catalog is a
dynamic client trust grant; it cannot impersonate a compiled official ID.

**Why.** Reusing the product account removes needless identity friction, while
separating upload, review, and signing prevents a compromised web process or
reviewer session from publishing arbitrary executable code. Dynamic signed
admission lets the ecosystem grow without shipping a new desktop build for each
reviewed plugin.

**Consequences.** Publishers must accept the current CLA and publishing terms.
CLI tokens are expiring, Publisher-scoped, revocable, and stored hashed on the
server. Quarantine is private and is never a CDN origin. Structural VSIX checks,
source disclosure, and human review are required, but executable plugins remain
honestly described as trusted local software rather than sandboxed code. The
generic Marketplace, arbitrary VSIX installation, instant self-publication,
payments, ratings, and reviews are still not product surfaces.

## D31 — Plugin portal and signed registry use separate subdomains (NEW, 2026-07-14)

**Decision.** `plugins.basehalf.com` is the human-facing publishing and review
portal, implemented and deployed independently from the main web product.
`registry.basehalf.com` is the machine-facing signed catalog and immutable VSIX
origin. Both use the existing Basehalf account, but the portal receives its own
host-scoped browser session through a short-lived, one-use handoff from
`basehalf.com`; refresh cookies and browser storage are never shared across the
two product origins.

**Why.** Publishing is an ecosystem workflow with a different information
architecture, release cadence, and security boundary from the main product.
Likewise, a static code-distribution origin should not also serve account UI or
dynamic APIs. Separating all three surfaces makes their responsibilities clear
without imposing a second developer account.

**Consequences.** New desktop builds fetch only from the registry origin. The
portal host exposes only identity and plugin APIs. Old registry paths on the
portal hostname remain a read-only compatibility proxy for already shipped
clients during a bounded migration window. The one-time handoff is random,
stored only as a hash, consumed atomically, and fails closed when its transient
store is unavailable.

## D32 — Publishing is one front-stage action; VS Code owns installed lifecycle (NEW, 2026-07-16)

**Decision.** The supported developer path is `bh-plugin publish` from a local
plugin project. The first run opens one browser confirmation that can accept
current agreements, create the manifest-declared personal Publisher namespace,
and authorize the machine. The portal shows release status and revocable
machine access; it does not duplicate scaffolding, plugin registration, or VSIX
upload. BaseHalf keeps its signed catalog and verified download path, then
delegates installed extension lifecycle and runtime-state actions to VS Code.

**Why.** Publisher identities, device authorization, quarantine, review,
signing, and catalog publication are necessary security controls, but they do
not need to become separate developer tasks. VS Code already provides mature
profile installation, enablement, settings, context menus, Extension Host
restart, uninstall, and product-update restart behavior.

**Consequences.** `login` and `status` remain advanced CLI commands rather than
happy-path prerequisites. Publisher scope remains an enforceable backend trust
boundary even when personal Publisher creation is folded into first
authorization. The website never becomes an alternate package builder or
installer. Plugin updates remain explicit and use BaseHalf's signed metadata
instead of the generic Marketplace.

## D33 — The main canvas unifies content and optional execution; domain plugins contribute recipes (NEW, 2026-07-18)

**Decision.** BaseHalf has one primary canvas node model. Ordinary text, code,
files, images, video, and audio remain user-owned local content. File, image,
video, audio, PDF, and presentation result containers may also carry an
optional Recipe, explicit Run lifecycle, selected Current result, and immutable
History. The existing reference edge keeps one meaning: `A → B`
provides A as direct context to B. It never becomes an automatic execution edge
or recursively runs upstream nodes.

Text and code remain ordinary editable file cards and can be direct Recipe
inputs. They are not `.bhnode` result containers. Executable result containers
use `file`, `image`, `video`, `audio`, `pdf`, or `presentation`, preventing one
piece of authored text or source code from acquiring two competing interaction
models.

Domain plugins extend this model by contributing reviewed recipes, templates,
input roles, parameter validation, and executors. They do not own a parallel
canvas engine, duplicate node/edge persistence, or replace host Run, Current,
History, media preview, and failure recovery. Plugin project truth remains
ordinary readable local files, never `.bh/mirror` or extension-private storage.

**Why.** A second domain canvas makes the same Text/Image/Video/Audio object,
reference, selection, and history concepts behave differently depending on
where the user opened them. One host model gives users and Agents a stable
grammar while preserving plugin-level domain expertise.

**Consequences.** AI Video remains the first official domain capability pack,
but no longer registers a separate workflow canvas or creates new `.aivideo`
projects. It contributes shot/sequence conventions, video-domain recipes,
templates, input binding choices, and executors. Existing `.aivideo` files stay
readable as ordinary JSON; the prototype format receives no long-lived
compatibility layer. The general plugin ecosystem and its signed distribution
remain unchanged. Visual Group/Ungroup is not simulated with folder moves or
private canvas rows: it remains absent until a portable, user-owned grouping
document and its delete/undo semantics are defined. Selection UI exposes only
structural actions that have a complete persisted meaning today.

## D34 — Executable media nodes seal one local result after immutable attempts (NEW, 2026-08-13)

**Decision.** Executable media nodes use a `Draft → Attempt → Result`
lifecycle. A Draft owns editable Recipe settings. Every explicit submission
freezes one immutable Attempt. The first successful Attempt seals the same
canvas node as a Result bound to exactly one ordinary local file. A sealed
Result cannot edit its generation Recipe, replace its media, run again, or
switch between successful files. A failed, cancelled, or interrupted Attempt
may retry on the same node only when its model and input snapshot finished
freezing; Retry must reproduce that exact configuration. If preparation stopped
before the snapshot was complete, or if model, parameters, or inputs changed,
the user copies the settings into a new Draft instead.

The node owns one host-level `prompt` independently of any installed Recipe.
It remains editable and persistable before a Recipe is chosen, then freezes
into each Attempt beside the Recipe, model, and direct-input snapshots.
Executors receive it as a dedicated request field; Recipe parameters do not
duplicate it.

Attempt is durable audit data, not another canvas card. Copying settings creates
a new Draft without a context edge. Using an existing result as provider input
creates a named input binding and the ordinary explicit `A → B` context edge.
Task status is host-owned node state and does not depend on an Agent renderer or
conversation remaining open. This lifecycle supersedes D33's `Current` selector
and multi-success History behavior while preserving its single-canvas, Recipe,
executor, local-file, and reference-edge boundaries.

**Why.** A local file has an identity users can play, move, reference, diff,
and delete. Letting one card silently point at different successful files makes
that identity unstable and makes a context edge ambiguous. Sealing one file per
result keeps the graph truthful while immutable Attempts retain cost, provider,
input, and failure evidence.

**Consequences.** `.bhnode` takes a clean schema-version break; the previous
multi-version format is rejected rather than migrated. One node submission
accepts exactly one output file. A future multi-output control must pre-create
one result slot per requested file and share batch provenance; until that host
orchestration exists, recipes that return multiple files are rejected. A batch
is not a referenceable canvas node or a simulated persistent Group.

## D35 — The focus mirror is removed (NEW, 2026-09-27; its non-goal of a live signal revised by D57)

**Decision.** BaseHalf no longer mirrors the user's live position into
`.bh/current_focus.yaml` or `.bh/mirror/**/focus.yaml`. The per-folder canvas
viewport, the only focus data BaseHalf itself read back, moves to per-machine
VS Code workspace storage. Earlier focus artifacts are removed by the legacy
cleanup in
[workspace state and legacy cleanup](specs/workspace-state-and-legacy-cleanup.md).

**Why.** The mirror depended on every agent voluntarily reading a file each
turn, which none did reliably. It went stale when the user returned from Card
Detail to a canvas or left the app, and it gave no freshness signal. It
reported rendered-text columns as source columns and lacked selection ranges.
It churned git on every cursor move. Meanwhile, agents' own `@` file mentions
and IDE integrations already let people point at a location explicitly.
Pointing belongs to the agent's interface; BaseHalf's value is the map, not a
second copy of the cursor.

**Consequences.** Supersedes the focus half of D19 and the live-attention part
of the [agent bridge design](agent-bridge-design.md). Viewports no longer
travel with the folder.

## D36 — BaseHalf stops writing agent guides into workspaces (NEW, 2026-09-27)

**Decision.** Opening a folder no longer writes a section into `CLAUDE.md` or
`AGENTS.md`, no longer installs `.bh/agent-harness/`, and no longer edits
`.gitignore`. BaseHalf-owned `.bh/` artifacts from earlier releases are removed
automatically. Sections in user-owned root files are removed only after the
user confirms. Claude Code TUI sessions launched by Agent Area instead receive
a short BaseHalf instruction through `--append-system-prompt`, as specified in
[agent launch context](specs/agent-launch-context.md).

**Why.** The hint was an unprompted write to user files, in tension with D13.
It kept steering agents toward the focus mirror even when BaseHalf was not
running. D14 chose file publishing because BaseHalf could not reach an
external agent's prompt. Agent Area now launches the agent, so launch-time
context reaches it without touching the user's files.

**Consequences.** Refines D14 and D19's "don't inject" restatement. The
principle "publish data, never dictate traversal" stands; BaseHalf injects only
a static, workspace-independent instruction and never workspace content. Codex
TUI, extension agents, and agents outside Agent Area receive no BaseHalf
instruction. They see the `upstream` lists of Markdown files and `.bhnode`
documents in the files themselves, but do not learn canvas workflows, card
descriptions, or the upstream lists of non-Markdown nodes, which live under
`.bh/`. Refined by D38: the launch instruction now tells agents to move files
through `basehalf.workspace.move`.

## D37 — References are stored once, by the downstream node (NEW, 2026-09-27)

> **Revised by D63 (2026-10-22).** No `.bhnode` holds an upstream list any
> more: every node that is not a Markdown note, a draft included, keeps its
> list in `.bh/mirror/<path>/upstream.yaml`. The rest of D37 stands.

**Decision.** A reference `A → B` is stored only by B, as B's `upstream` list.
- A Markdown file keeps the list in YAML frontmatter.
- A `.bhnode` document keeps it in its own `upstream` field.
- Every other node keeps it in `.bh/mirror/<path>/upstream.yaml`.

The reverse direction is derived by an in-memory index and never stored.
BaseHalf changes these lists only through reference operations the user
starts. Markdown edits go through the document's working copy; `.bhnode` and
sidecar edits use compare-and-swap writers. People and agents edit the lists as
ordinary text. Existing two-sided badge pairs migrate after confirmation. The
full contract is [reference graph](specs/reference-graph.md).

**Why.** BaseHalf exists to keep a many-branched learning domain in one place.
Each branch should carry the trunk it grows from, visible wherever the note is
read. Storing the edge in the consuming file, like a source file's imports,
makes the structure part of the text agents already read. For Markdown and
`.bhnode`, the list stays with the downstream file when it moves, even outside
BaseHalf; moving an upstream file outside the workbench leaves visible
dangling entries that can be relinked. It is also portable to other tools.
Storing it once removes one-sided pairs and the multi-file transaction and
Repair/Discard machinery built to reconcile them.

**Consequences.**
- Supersedes D24's two-endpoint model and the badge `references`/`referenced_by`
  storage of D19.
- Revises D12 and D13 for references: a relationship the user creates is user
  content and lives in the downstream store, while BaseHalf still never writes
  in the background. Amends the private IR-v2-13 record for the `upstream` key
  only.
- Supersedes D12's and D19's statement that `.bh/` is ignored by git. Sidecar
  `upstream.yaml` files are reference truth; users who ignore `.bh/` do not
  share the upstream lists of non-Markdown nodes.
- The badge `description` stays in `.bh/`. A sidecar list follows its node only
  through workbench moves.
- `.bhnode` moves to version 4.
- Reviewed plugins may not change `upstream` values.
- Amended by D38: the rename refactor of an agent move also changes these
  lists, without the user's confirmation.

## D38 — Agents move files through BaseHalf (NEW, 2026-09-27)

**Decision.** The host operation `basehalf.workspace.move` moves or renames a
file or folder as the Explorer does, from any Agent Area terminal that has the
node command bridge. The mirror cascade carries the item's description,
appearance, reading aids, canvas layout, and sidecar upstream list, and the
rename refactor updates the entries that name it without prompting unless the
user chose `never`. Claude Code sessions that receive the launch context are
told to use it instead of `mv`, never to fall back to a plain move when it
refuses, and to fall back only when it is unavailable. See
[reference graph](specs/reference-graph.md#agent-moves).

**Why.** Testing the D36 launch context against real Claude Code sessions
showed that agents kept upstream entries correct on a terminal move, but the
metadata under `.bh/mirror/` stayed at the old path. Several of those files
record their own path, and the parent folder's canvas layout names the item,
so asking agents to rewrite them by hand is fragile. BaseHalf already owns that
bookkeeping for Explorer moves.

**Consequences.**
- Refines D36: agents now receive one operation they may run without
  discovery.
- Amends D37 and reference graph Invariant 4: the rename refactor of an agent
  move rewrites entries without the user's confirmation. It rewrites only
  entries the agent could also edit as ordinary text, in the session the user
  opened.
- Codex TUI sessions in Agent Area are not told about the operation, and
  Codex's default sandbox denies the bridge socket, so their moves, like
  terminal moves and agents outside Agent Area, still leave metadata behind.
- The operation is refused in marked source-tree folders.

## D39 — Agent Area terminals identify as BaseHalf and scroll like Ghostty (NEW, 2026-10-09)

**Decision.** Every integrated terminal, which in BaseHalf is always an Agent
Area terminal, reports `TERM_PROGRAM=BaseHalf` with BaseHalf's version and
answers XTVERSION as `BaseHalf(<version>)`. It turns the mouse wheel into
input with Ghostty's semantics: one wheel report, or one cursor key in the
alternate buffer, per row of accumulated scroll. Because Claude Code no longer
applies its xterm.js-only glyph-atlas reset, the terminal clears its WebGL
glyph atlas itself before the atlas starts merging pages. See
[Agent Area terminal](specs/agent-area-terminal.md).

**Why.** Scrolling Claude Code's fullscreen renderer in Agent Area stuttered,
and measurement put the cause at the terminal boundary, not in rendering.
xterm.js sends at most one damped report per wheel event, and agents that
recognize xterm.js compensate with velocity guesses. Claude Code's curve
produced 3-row steps with stalls of more than 300 ms on slow swipes and jumps of
up to 69 rows on medium ones. Fixing only the reports made it worse, because
the curve read standard reports as very fast scrolling. Fixing only the
identity made scrolling far too slow. Together they put Claude Code on the
model it uses in Ghostty, one frame per report. Matching a native terminal at
this boundary works for every TUI and does not depend on any agent's internal
heuristics.

**Consequences.**
- Refines D21: Agent Area terminals are BaseHalf's own terminal, not VS Code's
  terminal, toward the programs that run in them.
- Tools treat the terminal as an unknown truecolor `xterm-256color` terminal.
  Their xterm.js- and VS Code-specific behaviors stop. TUI agents no longer
  auto-connect to their VS Code companion extensions.
- VS Code behaviors keyed on `TERM_PROGRAM=vscode` (CLI window reuse,
  `--wait` refocus, fish shell integration, Python environment activation)
  recognize `BaseHalf` instead.
- The terminal reaches into xterm.js internals to encode wheel reports. A test
  pins them, and a missing internal falls back to xterm.js's own reports.
- Refined 2026-10-12: a trackpad delta counts one row per cell height of
  finger travel on every display. That is the reference terminal's amount on
  a display with a scale factor of 2; on other displays its amount differs,
  and BaseHalf's does not. See the specification for the measurement.
- Refined 2026-10-12: being a terminal that agents do not know by name has a
  cost at their output. Claude Code chooses how to scroll from the terminal's
  name before it has asked the terminal, and under an unknown name it sends
  every row again for each row scrolled. Agent Area terminals therefore set
  the variable that Claude Code documents for a terminal with synchronized
  output that it does not detect. The terminal host also sends output that
  follows a quiet period without its 5 ms wait. The identity stays BaseHalf.
- Refined 2026-10-13: measured against the reference terminal itself, with
  the same gestures posted to both, BaseHalf still sent up to 1.7 times its
  wheel reports. The reference terminal's rows are 17 points high where
  BaseHalf's were 14 px, and it drops the fraction of a row whenever it sends
  rows. BaseHalf takes both: the default font size and line height of the
  Agent Area terminal give rows of 17 px, and the fraction is dropped.
- Refined 2026-10-27 by D86: the terminal keeps no width for its scrollbar,
  and the space around its grid takes the background of the nearest cell, so
  a program that paints its own background reaches the edges of its pane.

## D40 — Mirror metadata never blocks the user (NEW, 2026-10-10)

**Decision.** What BaseHalf keeps under `.bh/mirror/` annotates the user's
files; it is not their truth. Content there that BaseHalf cannot read never
blocks a card move, a file operation, or any other user action, and is never
destroyed. Three rules follow. BaseHalf reads back every mirror file it
writes, and checks that before each commit. Canvas layout that cannot be read
is skipped row by row, and a write over it first saves the old bytes as a
recovery copy under `.bh/cache/recovered/`. A metadata update that fails after
a file operation offers Skip next to Retry, so the workspace is never locked.
See [mirror file resilience](specs/mirror-file-resilience.md).

**Why.** A folder named `09` made BaseHalf read its own `canvas.yaml` as
corrupt, because the reader guessed types from text and ignored quotes. The
canvas then refused every card move, the delete cascade stopped at a stage
that Retry could not pass, and the workspace stayed locked until reload. The
reader bug was one line, but the architecture let one unreadable value stop
the product: layout reads were all-or-nothing, every write began with such a
read, and a failed required stage held the workspace lease with no way out.
A note-taking product must not put its bookkeeping ahead of the user's work.

**Consequences.**
- Refines D12 and D19: `.bh/mirror/` files are read by schema through one
  shared grammar.
- BaseHalf assumes users never open or edit files under `.bh/`. No recovery
  step asks them to. An unreadable `badge.yaml` or `adhd.yaml` reads as no
  description or no reading aids, and the next save replaces it after a
  recovery copy is kept. BaseHalf replaces such a file only as part of a
  write the user asked for.
- Reference truth is unchanged. Unreadable `upstream` values stay visible
  issues that only the user repairs (D37).
- `.bh/cache/recovered/` joins the machine-local state under `.bh/cache/`.
  BaseHalf never deletes recovery copies.
- After Skip, metadata stays at its old mirror path, the state a move or
  delete outside BaseHalf already leaves.
- A mirror file whose stored path differs from its node's only in letter
  case or Unicode normalization is the node's own. A rename made outside
  BaseHalf on a file system that ignores those differences would otherwise
  make the saved layout, descriptions, and reading aids read as missing and
  be replaced on the next save.
- Recovery copies are a safety net for support, not a feature: nothing in the
  product reads them back yet. A way to restore from them is an open item.

## D41 — Users are not expected to read code or open hidden files (NEW, 2026-10-10)

**Decision.** BaseHalf assumes its users do not read YAML, frontmatter, or
JSON, and never open the hidden `.bh/` folder. No message, button, or repair
step sends a user to a file's source or to a file under `.bh/`. The **Open
Metadata** action of the badge editor and every **Open File** action of the
reference interface (issue rows, the Upstream Issues list, refusal notices,
and the save-failure notice) are removed. A repair that BaseHalf offers is an
action in its own interface. See
[mirror file resilience](specs/mirror-file-resilience.md) and
[reference graph](specs/reference-graph.md#badge-editor).

**Why.** D37 keeps each reference in the downstream file, where BaseHalf makes
only minimal edits. Where BaseHalf would not edit a value itself, the design
handed the file to the user with Open File. That helps only someone who can
read and fix YAML. For the learners BaseHalf is built for (D16) it is a way
out that leads nowhere, and it puts the file's bookkeeping in front of people
who came to take notes.

**Consequences.**
- Refines D37 and D40. Where references are stored does not change: the lists
  stay in the downstream file, and agents and other tools still read them
  there.
- An upstream list that BaseHalf cannot read, or will not edit in place, gets
  a confirmed **Rebuild List** action that writes it again in BaseHalf's own
  form and keeps the connections it can read. A document BaseHalf cannot edit
  safely still has no repair in the product.
- The reference interface states every reason in plain words. No notice or
  issue row names `upstream` as code, frontmatter, YAML, TOML, `.bh/`, or
  "metadata", and none tells the user to fix a file. The **Show in File**
  action of the first-connection notice is removed. Format detail goes to the
  log. The rules are in
  [reference graph](specs/reference-graph.md#wording).
- **Move into File** no longer refuses a sidecar it cannot fully use. It moves
  what it can read and keeps the sidecar as a recovery copy.
- The same wording applies outside the reference interface: the notice for
  removed legacy files, the canvas setup prompts, the settings text, and the
  release notes do not name `.bh/`, file formats, or "metadata". A file system
  error is shown as a plain reason and its own text is logged
  ([mirror file resilience](specs/mirror-file-resilience.md#failure-reasons-in-messages)).
  Two kinds of text keep their terms on purpose: the release-note line
  addressed to people who keep their notes in git, and errors returned to a
  command's caller rather than shown as a notice.

## D42 — A note that cannot hold its upstream list keeps it with BaseHalf (NEW, 2026-10-10)

**Decision.** A Markdown note's upstream list lives in the note, as D37
decided, with one exception. While the note has no `upstream` key of its own,
its list lives in its sidecar `upstream.yaml` when the note cannot take the
key (TOML frontmatter, a leading block BaseHalf does not recognize, a
frontmatter mapping BaseHalf cannot edit, frontmatter beyond the size window)
or when the sidecar already holds a list for it. The sidecar is then the
note's store exactly as it is for a PDF or a folder, and connecting into the
note is not refused. See
[reference graph](specs/reference-graph.md#a-note-that-cannot-hold-its-list).

**Why.** D37 refuses to write into a document it cannot edit safely, and D41
removed the exit that handed the file to the user. What was left is a refusal
with no way out for an ordinary action, and it reaches ordinary notes: one
that starts with a horizontal rule is enough. Writing into the unrecognized
block would mean guessing what the block is, and a wrong guess damages the
note. Keeping the list beside the note never touches the file.

**Consequences.**
- Refines D37. Where a note's list lives now depends on the note's content as
  well as on its kind. The index and the edit service decide it with one
  shared rule.
- An agent that reads such a note does not find the list in it. The launch
  instructions say where to look, and the badge says "BaseHalf keeps this
  list for this file."
- A sidecar that holds a note's only list stays in use when the note becomes
  able to take a list, so connections never disappear because the top of a
  note was edited. The badge then offers **Move into File**. As before, a
  sidecar is ignored only when the note has an `upstream` key of its own.
- A block BaseHalf does not recognize can still list connections, for
  example frontmatter that another tool made invalid. BaseHalf reads those
  entries and carries them into the sidecar on the first write or on
  **Rebuild List**, so the row that reports them always has an action.
- Still without a repair: a note whose frontmatter is a flow mapping that
  already holds `upstream`, which is read but cannot be edited, and an
  unreadable `.bhnode`, which is a node-document matter.

## D43 — Agents learn a BaseHalf workspace from a skill the user installs (NEW, 2026-10-11)

**Decision.** BaseHalf ships one agent skill, `basehalf`, in the open Agent
Skills format. It tells an agent where a card's badge is (its description and
its upstream and downstream connections) and how to move files without losing
it. BaseHalf offers the skill when a workspace opens, and the user installs
it. It goes into the agents' own skill folders in the user's home folder, for
Claude Code and for agents that read the shared location, such as Codex.
Where BaseHalf stores a badge does not change: a note's upstream list stays in
the note, and descriptions and the other upstream lists stay under `.bh/`.
See [agent skill](specs/agent-skill.md).

**Why.** BaseHalf is the container that intelligence flows through, not an
intelligence layer. D36 reached one agent, Claude Code started from Agent
Area, by adding to its system prompt. Every other agent learned nothing about
descriptions or the lists under `.bh/`. Moving that data into visible files
was considered and set aside: it either removes connections into PDFs and
folders or adds files to the user's folders. A skill needs neither. It is a
format the agents share, the user chooses to install it, and it works for an
agent started anywhere.

**Consequences.**
- Refines D36. BaseHalf still writes nothing into a workspace for agents and
  nothing into `AGENTS.md` or `CLAUDE.md`. Its one write outside the workspace
  is the skill, and only when the user asks for it.
- An agent uses a skill when it judges that the task matches. The skill makes
  the badge reachable; it does not guarantee that an agent reads it.
- "Publish data, never dictate traversal" stands. The skill says where things
  are and what they mean, not what to read first.
- A Claude Code session started from Agent Area with the skill installed gets
  a short pointer to the skill instead of the full launch instruction.
- A badge that changes is not announced to a running session. The skill says
  to read it from disk again.


## D44 — A card's information follows its item, whoever moved it (NEW, 2026-10-11)

> **Revised by D63 (2026-10-22).** A card's `generation.yaml` and `made.yaml`
> are card information, and a draft is an item with card information and no
> file, which follows a folder that is moved outside BaseHalf. A card that
> generates is no longer held back from following a move. The rest of D44
> stands.

**Decision.** An item that anyone renames or moves with ordinary tools keeps
its card, with no command for agents, no background program, and no question
to the user. BaseHalf does what git does. It keeps a snapshot of what it last
saw in a workspace folder, compares it with what is there now, and pairs an
item that disappeared with one that appeared when their content is the same
or mostly the same. A folder follows its files. A paired item's card
information is moved to the new path. What is not paired is a deletion, and
BaseHalf asks nothing. There is one method for every kind of item, and card
information stays where it is. See
[following items moved outside BaseHalf](specs/following-moved-items.md).

**Why.** Card information is stored under the item's path, and a path is the
one thing every tool changes. Only a move through the workbench kept the two
together. The move operation for agents, the instruction to use it instead
of `mv`, and the orphan mark all worked around that, and they covered only
sessions started in Agent Area while BaseHalf runs. In the trials of the
agent skill (D43), Claude Code and Codex each renamed a described file from
outside Agent Area, and the description stayed behind every time. A
container cannot require what flows through it to use its own door.

Git solved this long ago by not tracking renames at all and inferring them
from content, and it trusts that inference when it merges. Content is also
the only evidence that survives what agents do. Measured: Claude Code's edit
tools replace the file, and Codex's patch tool renames by writing a new
file, so the file system's identity for a file is lost either way. With
content, the result no longer depends on which tool moved the item or on
whether BaseHalf was running, which a user could not have known.

**What was set aside.**
- A program that runs all the time and watches the folders. It guesses from
  the same evidence, runs on days the user does not use BaseHalf, and fails
  without anyone noticing.
- Making the move operation reachable from every terminal. It needs BaseHalf
  to be running and every agent to know and follow the instruction.
- Telling agents to move the files under `.bh/` themselves. It makes a
  hidden format something agents edit, and it helps only agents that read
  the skill.
- The file system's identity for a file as evidence. Earlier drafts used it.
  It needs a service of its own, and the tools above break it.
- Asking the user when the evidence is unclear. An earlier draft had a
  question, a review list, and a command for it. They served cases that are
  rare, and the cost was new buttons in the product for everyone.
- Putting a note's description into the note. Notes would then be handled
  one way and every other item another. One general method was preferred.
- Storing card information under a hash of the content, as git stores
  objects. An agent finds a description by the item's path, and every edit
  would move it.
- An identifier written into every file. BaseHalf would have to change files
  the user only looked at, and it cannot write into a PDF or a folder.

**Consequences.**
- Refines D37, D40, and D43: a move outside the workbench is no longer left
  to the user; "following files that are moved outside BaseHalf" stops being
  a non-goal of the mirror; and the skill and the launch instruction no
  longer tell agents how to move files.
- Where a description, an upstream list, and a layout are stored does not
  change. A note's upstream list stays in the note, as D37 decided.
- Entries that name a moved item are rewritten without asking after every
  move, also a move through the workbench. The setting
  `basehalf.references.updateOnFileMove` and its prompt are removed. Two
  rules stand behind this: whatever BaseHalf can update by itself, it
  updates by itself, and what the canvas shows is what is stored.
- The snapshot is kept in application storage on this machine, not in the
  workspace. A machine that never saw the old state cannot recognize the
  move.
- Two different notes made from one template can be paired when one is
  deleted and the other is created between two comparisons. This is accepted
  in place of a question, as git accepts it. The share of content that has
  to match is checked against real notes before it ships.
- A file that is renamed and rewritten by more than half, an empty file, and
  a folder without files are not recognized.
- Following a move never replaces what is at the new path. It is a
  relocation of its own that can be run twice, not the workbench's move
  cascade.
- `basehalf.workspace.move` becomes unnecessary. It is removed in the last
  step of this work, once the smoke shows that following works.
- Open questions of this work are settled by what git does: nothing is
  overwritten silently, every step can be run again, what is not recognized
  is left as it is and never deleted, and limits come from measurement.

## D45 — AI Video is built in and the plugin platform is frozen (NEW, 2026-10-11)

**Decision.** AI Video is a built-in part of BaseHalf. It ships inside the
application, works from the first start, and needs no install step. Its
version is the application's version. The left sidebar is again exactly
Files, Git, and Search: the Plugins library, the Manage Plugins command, and
plugin links leave the product. The plugin platform is frozen. BaseHalf
fetches no plugin catalog, installs no plugin, and admits no extension other
than its own built-in AI Video. Community publishing is closed: the job that
promotes reviewed plugins no longer runs on a schedule, and the publishing
portal and its API are taken out of service. The signed registry, the signing
key, the stored submissions, and the platform's code stay as they are, so the
freeze can be lifted. See
[built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md).

**Why.** The platform was built for an ecosystem that does not exist yet.
Three months after community publishing opened, the catalog held no plugin
from anyone outside BaseHalf. The one real plugin, AI Video, had become the
product's main capability, yet a new user had to find the Plugins library and
install it first. BaseHalf had stopped using its own channel: the registry
stopped at AI Video 0.4.0 while the source moved on to 0.6.0. Client builds
made after 2026-07-20 rejected the published catalog and showed an error in
the Plugins library, and that stayed unrepaired for almost three months. A
channel that nobody uses breaks without anyone seeing why. A publishing
pipeline that nobody watches is worse: its hourly job could still sign code
that clients trust.

What extends BaseHalf falls into two layers. What an agent can do is extended
by the agent's own skills and tool connections, which have their own
communities; BaseHalf adds its skill there (D43) and builds nothing beside
them. What the container shows and does with files is BaseHalf's own work
today, so it is built in. A platform drawn from a single tenant guesses where
its boundaries are. A second real domain is the evidence that shows them.

**What was set aside.**
- Keeping the Plugins library with AI Video already installed. A library with
  one entry that is already installed says that the ecosystem is empty, and it
  keeps a surface that can fail.
- Repairing the catalog and keeping a channel for official plugins only. It
  stays alive only if BaseHalf ships a second, optional capability through it
  with every release, and there is none yet.
- Deleting the platform. Nothing was promised outside, but removing a signing
  key and a registry that distributed builds read is hard to undo, and keeping
  static files costs little.
- Opening a public repository for community templates and skills now.
  A template is a plain folder that can be shared anywhere already, and skills
  travel through the agents' own channels.
- A switch that turns AI Video off. It adds states to the main capability
  before anyone has asked for them.

**Consequences.**
- Narrows D22: the sidebar has three areas, not four. The extension allowlist
  is unchanged.
- Replaces the product surface of D25 and the distribution and publishing
  surfaces of D29–D32 for as long as the freeze lasts. Their text now
  describes the frozen platform, not what the product does.
- Replaces how D28 packages AI Video: it is no longer a plugin that a user
  installs. Its domain boundary stays as D28, D33, and D34 set it. It
  contributes recipes, a template, the Sequence view, and executors to the one
  canvas, and the host owns the node lifecycle.
- D26 and D27 stand. AI Video is trusted because it is part of the
  application, and what it produces is ordinary local user data.
- The host keeps the boundary between the canvas and AI Video's domain code.
  It is engineering discipline, not a contract with third parties, so both
  sides may change together.
- The platform's code stays in the repository, compiles, and keeps its tests,
  with nothing registering it. This is a recorded exception to D23's rule
  against detached interface code.
- Extensions that an earlier build's plugin installer put into a profile stop
  running and stay on disk unused. The product is not launched, so nothing is
  migrated or cleaned up.
- Builds that are already distributed keep reading the registry and keep
  showing their catalog error until they are updated. The registry stays in
  place so that nothing else changes for them.
- The freeze is reviewed when a second domain is ready to be built, or when
  someone outside BaseHalf asks to build something for the container. If the
  platform reopens, contributions that run no code, such as templates as plain
  folders and agent skills, come before code plugins, and review is automated
  before it is staffed.

## D46 — Every card has a saved place, and places stay out of git (NEW, 2026-10-11)

**Decision.** Every card on a canvas has a place that is saved in its
folder's layout under `.bh/`. Layouts stay in the folder and are not shared
through git: BaseHalf writes an ignore file of its own inside `.bh/` that
hides them. Descriptions and connections are shared through git as before. A card gets its place when it first appears on
a canvas, and after that only the user changes it. BaseHalf chooses the place
once: the nearest place that is not taken to where the user pointed, and
the end of the canvas when nobody pointed. It saves that place at once and by
itself, in the same file as a place the user chose, and marks the row as its
own choice. There is no sorted mode, and the one way BaseHalf will change a
place the user has is a tidy command that the user runs. See
[canvas card placement](specs/canvas-card-placement.md). D50 refines where
one card goes that the user pointed at.

**Why.** A canvas had two kinds of place: saved for the cards the user had
moved, and computed at every drawing for all others. A computed place depends
on the other cards and on the list of files. So cards could lie on each
other, cards moved when a file was added or renamed, and most of what the
canvas showed was stored nowhere, against the rule of D44 that what the
canvas shows is what is stored. A first fix kept both kinds and searched for
free places. It was correct and hard to predict. A simpler rule on top of it
failed in the product, because without a saved place for every card BaseHalf
cannot tell a new card from one that has been there all along.

Ten open-source implementations were read in source: five desktop views that
show a folder as icons the user can place, and five canvas editors, formats,
and libraries. Nine store a position for every item that can be placed
freely, place an item once when it appears, and handle every case with that
alone. The tenth stores only what the user moved and lets the rest flow
around it, and a new file shifts the icons after it. That was BaseHalf's
method, and its problems came with the method.

Places are kept out of git because they change far more often than anything
else BaseHalf stores, and because BaseHalf is meant to be used by several
people on one project. With the layout in git, moving one card left the
folder changed in git all the time. Two people who moved cards in the same
folder would get a conflict in a file that neither of them ever opens (D41).
Git carries what a project means: its notes, descriptions, and connections.
Where each person puts the cards is theirs. A shared arrangement, if it is
wanted later, needs a way of its own, on purpose or live.

**What was set aside.**
- Keeping computed places and searching for free ones around the saved
  ones. This is the first version of the specification.
- Two states for a canvas: arranged by name until the user touches it, and
  saved from then on. Three of the desktop views have such a mode as a
  feature. The rule does not need it, and a canvas would change its
  character at the first drag.
- Remembering BaseHalf's own choices on this machine and writing to the
  folder only when the user arranges something. It means two places for one
  kind of fact. One place was preferred.
- Keeping all places in application storage in the user's home folder, as
  agent tools keep their own state. That storage is kept by the folder's
  path, so renaming, moving, or copying the folder would lose every
  arrangement. In the folder and hidden from git, an arrangement stays with
  its folder and git still shows nothing.
- Leaving the ignoring to the user, as for `.bh/cache/` until now. A user
  who does not read code cannot be asked to edit an ignore file.
- Filling the first free gap from the top-left corner, as three of the
  desktop views do on a screen of fixed size. On a canvas the gaps between
  the user's cards mean something, and a card put there would look as if it
  belonged to its neighbours.
- Keeping the coordinates of a card that goes to another folder. They
  belong to the canvas it left.
- Saving a place only once BaseHalf knows that the item is new and not a
  moved one. A place that waits is invisible to another window and to a
  move that writes into the same layout, and each of them could choose it
  again. A mark on the row does the same work with nothing unsaved.

**Consequences.**
- Refines D35 and D36 as [workspace state](specs/workspace-state-and-legacy-cleanup.md)
  records them: showing a folder's canvas now writes that folder's layout,
  so the first canvas shown in a workspace folder creates `.bh/` there.
  "Opening a folder writes nothing" becomes "opening a folder changes
  nothing that git shows". BaseHalf still writes no agent guides, no focus
  state, and nothing into the user's own files. It still never creates or
  edits the user's `.gitignore`; the one ignore file it writes is inside
  `.bh/`, and it also hides `.bh/cache/`, so nobody has to be told to ignore
  that.
- A layout is no longer shared through git, which earlier decisions gave as
  a reason to keep it in the folder. A clone starts with the plain grid on
  every canvas, and git history holds no arrangement. A folder that is
  copied or moved keeps its arrangement.
- Refines D43: `.bh/` is still how the agent skill recognizes a BaseHalf
  workspace. It now appears when a folder is first shown, not when the user
  first arranges or describes a card.
- Refines D44: every item whose card was shown is a followed item. A file
  renamed outside BaseHalf keeps its place also when the user never touched
  its card, and BaseHalf keeps a fingerprint for every such file. The cost
  is measured before the work is done.
- Cards are in name order only as far as they appeared together. A file
  that is added later is at the end.
- A place BaseHalf chose is never written in a marked folder, which closes
  the known gap of the source-tree guard for writes that no user action
  started.
- A row says whether BaseHalf chose its place. Only such a row gives way
  to the row that follows a moved item, and only such a row is removed when
  its item is gone. BaseHalf does neither to a place the user chose.
- The user can still put a card on another card. BaseHalf does not.

## D47 — An update is downloaded once and is there at the next start (NEW, 2026-10-12)

**Decision.** BaseHalf keeps its own update service for macOS and stays
without platform signing. What the service downloads and unpacks is kept
under the version it belongs to, not under the run that fetched it. An
interrupted download continues, a complete one is not fetched again, and an
update that is ready replaces the installed application at the latest when
BaseHalf is started the next time, whatever ended the run before. The update
interface stays the one of the VS Code base. BaseHalf's own version is shown
wherever a version is shown. See [app update](specs/app-update.md).

**Why.** On 2026-10-12 the first update of an installed application was
tried, after 0.5.0 had been published. A download of 460 MB was thrown away
because the application was quit, the next start said nothing and began
again, and after the update the application named the same version as
before, the one of the VS Code base. The service had been written when the
archive was small, and nothing had ever tested an update. The updater of the
base cannot be used: on macOS it is Electron's, which needs a signed
application. Other applications without platform signing sign their updates
with a key of their own, as BaseHalf does, and their updaters are either
bound to another application framework or replace the application while it
runs, which BaseHalf cannot do because it reads from its bundle for as long
as it runs.

**Consequences.**
- The update of an installed application is tried before a release is
  published, with the real application.
- Installed copies up to 0.5.0 keep the first version's behavior until they
  have been updated once, and they refuse an archive above 500 MiB. The
  release script refuses such an archive.
- No dialog is added and nothing is asked. A download that BaseHalf starts by
  itself stays as quiet as the base makes it.
- Platform signing stays possible later. It would replace this service with
  the updater of the base.

## D48 — Release notes are written once, on the releases page (NEW, 2026-10-12)

**Decision.** Nothing opens in BaseHalf after an update. Release notes are
written once for each release, on the releases page, and "Release Notes" in
the application opens that page in the browser. BaseHalf holds no text of its
own about what changed. See
[app update](specs/app-update.md#after-an-update).

**Why.** Until 0.5.0 the notes were written twice: on the releases page, and
as a page inside the application, whose text was part of the source and held
there by tests. That page opened by itself at the first start after an update
and took the place of the canvas. On 2026-10-12 it turned out that it had been
blank since June, behind the editor area, and that nobody had missed it. A
small card in the title bar was tried in its place and not taken: it is one
more text to write for each release, and one more thing between the user and
the canvas. Writing the notes is work that is done once, where the release
is.

**Consequences.**
- The text of the page, its tests, and its smoke step are removed.
- A specification that asks for a sentence in the release notes asks it of
  the notes on the releases page.
- What the VS Code base would show after an update, a page or a card with
  what its publisher wrote about the base, is off, and the two settings that
  choose between them are hidden.
- The update manifest keeps its notes field, which holds the same text as the
  releases page. Nothing in BaseHalf shows it.

## D49 — The state of an update is a page in Settings, not a card (NEW, 2026-10-12)

**Decision.** The entry "Update" in the title bar has no card. What the card
of the VS Code base held, the running version, the update, its progress, and
"Release Notes", is on a page of its own: Settings, BaseHalf, About, with the
one action the state calls for. See
[app update](specs/app-update.md#where-an-update-shows).

**Why.** The card appeared when the pointer rested on the entry, between the
user and the canvas, and said little that the entry does not say. The image
in it was the icon of the base and not BaseHalf's. The version and the
release notes are things a user goes to look for, and Settings is where a
user looks. Both parts were there: the base draws the state of an update in
one element that needs no card around it, and Settings already holds a page
of BaseHalf's own.

**Consequences.**
- A check that the user asked for and that fails is told in a notification,
  because the card that told it is gone.
- Choosing the entry while a download runs opens the About page.
- The About dialog of the application menu stays.

## D50 — A place the user points at is taken as it is (NEW, 2026-10-12)

**Decision.** A card that the user creates at a point of the canvas, or from
a connection line, is put exactly where the user pointed: with its top left
corner at the point, or with the side that the line enters centered on the
point where the line was released. BaseHalf does not move it for other
cards, for the edge of the window, or for a row whose item is gone. The view
stays where it is too: a card near the edge of the window is partly outside
it, and the user moves the canvas. A place that BaseHalf works out by
itself, the middle of the window for the Create button or beside a PDF's
card, still goes to the nearest open place. See
[canvas card placement](specs/canvas-card-placement.md#a-pointed-place-is-taken-as-it-is).

**Why.** D46 put a pointed card at the nearest place that is not taken, and
counted only places that the window showed. On 2026-10-12 the user reported
that cards made from connection lines came out in another direction or far
away. The search went in steps of a whole card in a fixed order, so a card
that was a little too near to another one was put 840 lower, and a card
whose line went to the left was put to the lower right. A card that would
reach past the edge of the window counted as not open, which at 100% is
every line released in the last 324 pixels of the canvas, and when nothing
in the window was open the card went to the end of the canvas, out of sight.
The place depended on the zoom and on what the window showed, which the user
does not think of when they point. A row of such a card was already the
user's and not BaseHalf's choice. With the place taken as it is, the rule
can be said in one sentence.

The user, the same day: a card should be made where the user chose. Someone
who wants it on the left means the left, and expects to move the canvas next
themselves.

**What was set aside.**
- A search for the place nearest to the point in the true sense, in small
  steps. In a crowded part of a canvas it still puts the card somewhere the
  user did not point, and the user cannot tell beforehand where.
- Keeping the card inside the window by moving it less. The place would
  still depend on the view.
- Moving the view to show the card. It was built first, as the least move
  that brings the whole card into the window, and taken back when the user
  said that moving the canvas is theirs to do.

**Consequences.**
- Refines D46: "the nearest place that is not taken to where the user
  pointed" now holds for a group of files dropped at a point and for a place
  that BaseHalf computes. One card that the user points at is where they
  pointed.
- A card that the user points at can lie on another card, as a card that the
  user drags there. BaseHalf still never puts a card on another one by its
  own choice.
- A card that is pointed at near the edge of the window is partly outside it
  until the user moves the canvas. A note opens for typing there all the
  same.

## D51 — The product shows VS Code's color theme and its card layout (NEW, 2026-10-12)

**Decision.** BaseHalf shows VS Code's default dark color theme and VS
Code's Modern UI layout, as VS Code 1.141 implements them. The built-in
default themes extension is an allowed and required extension family,
`workbench.experimental.modernUI` is on, and the files of the layout were
brought from the imported base (1.128) to their state in 1.141. BaseHalf
writes no theme and no layout rules of its own for the workbench parts. A
theme switch that the system makes by itself stays on a dark theme. See
[workbench appearance](specs/workbench-appearance.md).

**Why.** On 2026-10-12 the user compared BaseHalf with the current VS Code
release: VS Code shows the sidebar and the right side as rounded cards, and
its Git view has status colors, while BaseHalf's Git view was gray. The gray
had one cause. D22 made a curated extension allowlist with Git, GitHub,
GitHub authentication, and the agent extensions. The color theme is an
extension too, and the list left it out. So no theme was ever loaded: the
window kept the colors VS Code paints before a theme loads, and colors that
extensions contribute, the Git status colors among them, had no value.

The card layout was in the base, switched off, in an early version. With it
switched on the product had cards, but not the ones the user had seen:
wider gaps, a smaller radius, another background. The user asked for the
current VS Code source to be put under `reference/` and for the changes to
be made against it. The layout is a closed part of the workbench: helpers in
the layout service, the margins of each part, one stylesheet, and one
module. Each file was merged three ways, with the import commit as the
base, so a file that BaseHalf had not changed became the 1.141 file. After
that the computed styles of both windows were read side by side until they
agreed.

**What was set aside.**
- Giving the Git status colors a value in BaseHalf's own styles. The Git view
  is VS Code's (D22), and every other contributed color would stay without a
  value.
- Rounded corners and gaps in BaseHalf's own styles. A second set would have
  to follow every upstream change by hand.
- Keeping the early version of the base and waiting for an update of the
  whole base. It was the first proposal. The user wanted the look of the
  current release now.
- Bringing the whole editor area to 1.141 for the connected editor tabs. It
  pulled in unrelated features of thirteen releases, and BaseHalf shows no
  editor tabs.
- A light palette for the canvas, so that light themes work. It is a design
  task of its own (roadmap track 9). Until then the system cannot switch the
  product to a light theme, and a user can still choose one.
- Hiding `Preferences: Color Theme`. The command palette shows VS Code's
  commands unfiltered, and no menu of the product offers the picker.

**Consequences.**
- Extends D22: the allowed built-in families are the default themes, Git,
  GitHub, and GitHub authentication.
- The colors of the workbench parts change from the startup colors to the
  theme's: backgrounds, borders, buttons, selection, and focus.
- About seventy files of the base are now at their 1.141 state while the
  rest is at 1.128. `BASEHALF_UPSTREAM.md` (now `docs/vscode-upstream.md`) lists them. An update of
  the whole base takes upstream's version of each.
- `reference/vscode` holds the source of VS Code 1.141.0. It was a link to
  `vscode-base` before.
- With a light theme chosen, the workbench parts are light and the canvas
  and the Agent Area terminal stay dark.
- The smoke fails when the theme is not loaded, so an allowlist change
  cannot bring the gray state back unnoticed.

## D52 — Several selected cards are one object, and the user tidies a canvas on request (NEW, 2026-10-12)

**Decision.** What is selected decides what the canvas shows, not how it was
selected. One selected card is one card, whether it was clicked or boxed by
a marquee. Two or more selected cards are a set: one box that takes the
pointer in its whole area, one toolbar, and one way to move it. A click
inside the box changes nothing, and a click on empty canvas ends the set. A
marquee selects every card it touches and no connection. BaseHalf puts cards
in order in two ways, and only when the user runs them: Arrange puts a set in
a grid, a row, or a column, and Tidy Canvas lays out the whole canvas along
its connections and then asks whether to keep or revert the result. See
[canvas selection and arrangement](specs/canvas-selection-and-arrangement.md).

**Why.** Selecting several cards had never been specified. The canvas used
the marquee of its canvas library as it comes, on top of a selection that
BaseHalf owns and that was built for one card. The two did not agree: a
marquee dropped cards that have connections, one card boxed by a marquee was
covered by a rectangle that a clicked card does not have, and a set that was
moved was no longer a set. The user also had no way to put a canvas in
order, which [D46](#d46--every-card-has-a-saved-place-and-places-stay-out-of-git-new-2026-10-11)
had left to a command that the user runs.

Two canvas products of the same kind, built on the same canvas library, were
tried in the window. They agree on almost everything about a set, and the
user judged what they agree on to be right, including that a click inside
the box changes nothing. Where they differ, BaseHalf takes the behavior that
keeps one state for one selection. Their faults, a box that stays behind
after undo and keys that select the text of the page, are not taken.

**Consequences.**
- The set box is worked out from the cards every time the canvas is drawn,
  so it cannot be anywhere but around them.
- While a marquee is drawn, the workbench is asked nothing. It is asked when
  the marquee begins and when the button is released.
- An arrangement, a tidy, and a revert are each one write of the layout and
  one step of undo. The cards they move have the user's rows afterwards.
- Tidy Canvas does not look at the selection. Arrange does not look at the
  cards outside the set, so an arranged card can lie on another card.
- Adding to a selection with a marquee, a key that selects every card, a
  context menu for a set, and groups that are kept are not part of this.
  Grouping stays out as [D33](#d33--the-main-canvas-unifies-content-and-optional-execution-domain-plugins-contribute-recipes-new-2026-07-18)
  decided.

## D53 — Screen reader mode is the user's choice, not a guess (NEW, 2026-10-13)

**Decision.** BaseHalf's default for `editor.accessibilitySupport` is `off`.
It does not enter screen reader mode because the operating system reports
assistive technology, and it does not ask whether to. A user who needs the
mode turns it on in the settings or with the command. In that mode an Agent
Area terminal keeps its live region within a fixed size. See
[screen reader mode](specs/screen-reader-mode.md).

**Why.** A dictation tool that reads the window through the accessibility
interface is assistive technology, and many more of BaseHalf's users dictate
than use a screen reader. VS Code's default then turns the mode on and asks a
question that such a user cannot judge; Yes stays in the settings for good.
In the mode, the terminal collects every printed character in a live region
that a full-screen agent scrolled with a trackpad never lets it empty.
Scrolling Claude Code went from a steady 9.5 ms a frame to a main thread
that was blocked nearly all the time within 35 seconds, and the canvas and
the Agent Area's toggle slowed with it. The limit on the live region removes
that cost for those who do need the mode.

**Consequences.**
- A screen reader user has to turn the mode on once. It is no longer
  detected.
- A profile that already holds `on` keeps it. The product is not released,
  and no setting is migrated.
- The canvas is not readable by a screen reader in either mode.

## D54 — A note is shown rendered wherever it is read (NEW, 2026-10-13)

> **Revised by D110 (2026-11-02).** Rich reads a note as the card reads it,
> and edits a block when the block, written back, shows the same on the card
> and keeps every HTML element, attribute, comment, and title it has. So a
> block with underline, a palette color, a toggle, a width, a caption, a
> video, or a sound is edited in place, and a block with other HTML is not.
> The card, Preview, and the fixed blocks of Rich render with the same
> options, which add the sound element. The rest of D54 stands.

**Decision.** A Markdown Note card shows the rendered form of its note: a
table as a grid, an image as a picture, a task as a box, and the HTML that
Markdown allows as elements. The characters of the file are for Card
Detail's Source projection. The blocks that cannot be edited on the card
stay rendered while the card is edited. See
[note rendering](specs/note-rendering.md).

**Why.** Since cards can be edited in place (2026-08-09), the card rendered
only the sixteen elements its editor can edit and printed every other
element as text. A pipe table appeared as `<table> <thead> <tr> <th>…`. The
user of BaseHalf does not read code, and notes written by agents are full of
tables. What can be edited in place and what can be shown are two questions:
the first is the editor's limit, and it must not decide the second.

**Consequences.**
- A table keeps its words whole, and a code block keeps its lines unbroken.
  One that is wider than the card is cut at the right and scrolls sideways
  in its own box, by a sideways scroll that begins on it. While it is
  scrolled a bar shows inside its lower edge, with one look; the bar takes
  no space and is hidden otherwise.
- Images of a note are loaded when its card is drawn.
- HTML outside the allowed elements is still shown as text, letter for
  letter, and never becomes an element.
- Card Detail's Preview projection draws a table with lines. In both of
  its projections a wide table shows the same bar while it is scrolled.
- Card Detail's rich projection shows a block it cannot edit rendered as
  well. The block is still not edited in place, and it is saved byte for
  byte.
- The rich projection edits a block unless writing it back would lose
  something the reader sees. A line break written as `<br>` is kept, in a
  table cell as `<br>`, so a table with line breaks in its cells is edited
  in place. A block with other HTML is not: the editor's writer drops it.
- The length of a note follows the same split (2026-10-14). The card's
  editor edits a note of up to 128 KiB; the card shows a note of up to 1 MiB.
  It builds the note in parts, as far as the card shows and two of its
  heights further, the way a notebook builds only the cells in view, so the
  cost of a card no longer grows with the length of its note.

## D55 — A note is named without its extension (NEW, 2026-10-13)

**Decision.** Where BaseHalf names an item, a Markdown note is named by its
file name without `.md`: on its card, in a folder card, in Card Detail, in
the breadcrumb, and in the Upstream and Downstream lists. Every other file
and every folder is named by its whole file name. The file is not changed.
The rename editor of a note holds the name without the extension and keeps
the extension. A path is shown as it is, and so are the Files view, Search,
and Quick Open. See [canvas card name](specs/canvas-card-name.md).

**Why.** A note is the kind of file BaseHalf is made for, and the glyph
beside its name says what it is. Users do not read code (D41), and for them
the extension is noise. In the rename editor it was worse than noise: it
could be typed away, and the note became a file that BaseHalf no longer
shows as a note. Other files are told apart by their extension alone, also
when BaseHalf comes to show code, so the rule does not have to be taken back
then. Canvas products of the same kind call a new node "Text node 1": there
a title is a label in the product's own store. A BaseHalf card is a file
that agents find by its name, so the file keeps its extension and only what
is shown changes.

**Consequences.**
- `plan.md` beside a folder or a file `plan` shows the same name twice. The
  glyphs differ.
- The Files view shows `plan.md` and the canvas shows `plan`.
- A note cannot be made into another kind of file from the canvas. That is
  done in the Files view.
- Sentences that BaseHalf says about a file, such as the question before a
  delete, still say the file name.

## D56 — A layout control is in the title bar, on the side of its part (NEW, 2026-10-13)

**Decision.** The button that shows and hides the sidebar is at the left end
of the title bar, on macOS right after the window buttons. The button of
the Agent Area stays at the right end. The header of Card Detail holds no
such button. See [layout controls](specs/layout-controls.md).

**Why.** On 2026-10-13 the user pointed at two faults. The header of an open
card had a button that hid the sidebar, and a card is the wrong place for
it: the sidebar belongs to the window, and the header of a card holds what
acts on the card. The title bar had the same control at its right end, the
far end of the window from the sidebar. The user asked for it beside the
window buttons, where macOS applications have it. The Agents window of the
VS Code base already draws its title bar this way, so the mechanism is the
base's own: a toolbar at the left end that draws the entries of a menu.

**What was set aside.**
- Moving all three layout controls to the left end. The control of the
  Agent Area would then be far from the Agent Area.
- Keeping the button in Card Detail as a second way. Two controls for one
  state in one window is the fault the user named.
- A button of BaseHalf's own. The command, its icons, its tooltip, and
  Cmd+B are VS Code's and stay.

**Consequences.**
- The title bar of the VS Code base has a toolbar at its left end,
  `MenuId.TitleBarLeft`. Upstream's title bar has none. An update of the
  whole base has to carry it over
  (`BASEHALF_UPSTREAM.md`, now `docs/vscode-upstream.md`).
- A user who moves the sidebar to the right finds the control of the Agent
  Area at the left end and the control of the sidebar in the right group.
- "Focus on document", the name the Card Detail button had, is gone. Hiding
  the sidebar is the same action and has one name.

## D57 — Agents can read what the user selected, and the window shows it (NEW, 2026-10-14)

**Decision.** BaseHalf records what the user last selected in a workspace:
the folder whose canvas is shown, one card, several cards, or text in a
note. It keeps the record in `.bh/cache/` of the workspace folder, where
every agent can read it, and the BaseHalf skill says where it is and what it
means. The status bar shows what is recorded, at its right end under the
Agent Area: a name, the start of the selected text, or "2 cards selected".
The rule is the one the assistant of a notes application follows: the page
you are in, unless you selected part of it. See
[the selection agents can see](specs/selection-for-agents.md).

**Why.** On 2026-10-14 the user typed a question into a new note, switched to
the Agent Area, and wanted to say only "improve this". The agent could not
know which note, nor where in it. The editor of a card and the editor of
Card Detail are BaseHalf's own, so no agent's IDE integration sees them, and
Codex and most other agents have no such integration in a terminal. A file in
the workspace reaches every agent that can read files, and the skill, which
the user installs for all of them, is how they learn of it.

D35 removed an earlier record of the user's position. Its reasons, and what
is different now:
- *Agents did not read it.* It was a file to read on every turn, announced by
  rules written into the user's files. Now the description of the skill
  names the moment it matters: a request that does not say which file or
  text it is about. An agent still decides for itself; the specification
  records trials.
- *It went stale without a sign.* Now the status bar shows the record at all
  times, so what an agent would read is what the user sees. The record is
  removed when the window closes.
- *It reported columns of rendered text as source columns.* Now the record
  holds the selected text itself and the source lines it is on, and no
  column.
- *Every cursor move changed git.* Now the record is under `.bh/cache/`,
  which BaseHalf's own ignore file keeps out of git, and it changes only
  when the selection does. A cursor in a note without selected text records
  the note.

**What was set aside.**
- The IDE integration of each agent, which pushes an editor's file and
  selection into that agent. It needs one adapter per agent, the protocols
  are not all published, and Codex in a terminal has to be told to connect.
- Showing how many lines are selected. The user selected them and knows;
  the window only has to say that agents can see them.
- A button that removes or expands the record. Selecting something else
  changes it.

**Consequences.**
- Revises D35: a live signal of what the user is looking at, its non-goal,
  is now a goal, met by a different record. D35's removal of `focus.yaml`
  and `current_focus.yaml` stands, and the legacy cleanup still deletes
  them.
- Refines D43: the skill also describes the record. BaseHalf writes the
  record, and the status bar shows it, only while the current skill is
  installed for at least one agent.
- An agent may still not read the record, and the user's own words win when
  they name something else.
- Selected text is written to disk in `.bh/cache/`. It is text of a note
  that is already in the workspace.

## D58 — A Video node is a prompt over its connections, run by the user's own providers (NEW, 2026-10-15)

> **Revised by D59 (2026-10-19).** Channels, presets, model ids typed by the
> user, the general profile, and the OpenAI-compatible format are replaced by
> built-in provider integrations and their model catalog. The rest of D58
> stands.

> **Revised by D63 (2026-10-22).** The node file, its task and result, and
> `outputs/` are replaced: a generated video is an ordinary file that is its
> card, with its prompt and settings in `generation.yaml` and the record of
> what made it in `made.yaml` ([generation cards](specs/generation-cards.md)).
> The inputs in the order of the connections, the panel, and generating again
> into a new card stand.

**Decision.** A Video node is a `.bhnode` with a prompt, settings, and its
connections. Its connections are its inputs, in the order of its `upstream`
list: in frames mode the first image is the start frame and the second the
end frame; in references mode images, videos, and audio are references;
text inputs join the prompt. One panel under the selected card holds the
inputs, the prompt, the model, the settings, and Generate. Generate runs at
once, without a confirmation, also when an agent asks for it. The models come
from channels that the user sets up with their own key: presets for
Volcengine Ark, BytePlus ModelArk, Alibaba Cloud Model Studio, MiniMax,
Google Gemini, and any relay that speaks the OpenAI `/videos` format. A
generation records its provider task id in the node's file as soon as it has
it, continues after a reload or a restart, and writes its video as an
ordinary file under `outputs/`. A node with a video never runs again:
generating from it makes a new node beside it. See
[video node](specs/generation-cards.md).

**Why.** On 2026-10-14 the user found the Video node confusing and pointed to
an open-source canvas that does the same job more simply. A study of that
canvas, of two canvas products for media work, and of our own window and code
found the cause in three places, not in single bugs. The reviewed model
catalog held eight models from three international providers and could not
reach the provider the user actually uses or any newer model. The inputs were
a second system of stored roles beside the connections, with its own state
machine, while the other three products use the connections and their order.
And the lifecycle was built for third-party plugins and paid-run safety
(Attempts with byte-equal snapshots, request fingerprints, one-use grants,
leases, a confirmation for every run) at a cost the user felt on every use: a
dialog that lost the prompt, a panel that did not open on a new node, a
confirmation sheet, a manual status check after a restart. About 29,000
lines of source served one node, and no test made a video. The user then
handed over the open choices; this decision records them.

**What was set aside.**
- Keeping the reviewed catalog and adding Seedance 2.5 to it. The next model
  would need the same work, and relays would stay out of reach.
- Stored input roles with role slots. Every product compared uses the order
  of the connections; a stored role is a second truth beside the list.
- Regenerating in place and keeping a history of videos in one node. One
  node, one video keeps a file's identity stable under its card and its
  connections, which D34 got right.
- A confirmation before a paid run, and asking the user before an agent runs
  a node. The user asked for the work, and the key is theirs.
- User-written request scripts. A relay that speaks a supported format covers
  the cases seen.

**Consequences.**
- D34's Draft, Attempt, and sealed-Result lifecycle is replaced. What stays
  of it: a node's video never changes, and a new video makes a new node.
- `.bhnode` version 5 drops `role`, `recipe`, and `attempts`. Version 4 files
  are not read; the product has not launched.
- Recipes, recipe executors, the three planning recipes, the reviewed model
  and provider connection catalogs, connection validators, model service
  access for extensions, and the paid-run authorization leave the product and
  the frozen plugin platform. D45 said that changing the platform's code
  needs its own decision; this is that decision for these parts. The rest of
  the frozen platform stays.
- D33 keeps its one canvas and one edge. Its recipe and executor model, which
  only AI Video used, is gone.
- A request that may have reached a provider is never sent again by itself.
  The user is told to check the provider's console; a lost task can cost a
  charge, which the user can see there.
- Provider requests run in the built-in AI Video extension, because
  providers refuse cross-origin requests from the window.

## D59 — Video providers are built-in integrations with each model's exact settings; users bring their own keys (NEW, 2026-10-19)

> **Revised by D61 (2026-10-21).** The estimated price and the currency of
> each region are removed: BaseHalf shows no price. The rest of D59 stands.

> **Revised by D63 (2026-10-22).** A card keeps `provider`, `model`, `mode`,
> and `params` in its `generation.yaml`, not in a `.bhnode`, and
> `host.videoCatalog` becomes `host.modelCatalog`.

> **Revised by D64 (2026-10-22).** The catalog's models have a kind, image
> or video, OpenAI joins as a provider of image models, and the Video
> Providers page becomes Providers
> ([providers and the model catalog](specs/providers.md)). The rest of D59
> stands.

**Decision.** BaseHalf ships one integration per video provider, on the
provider's own API, together with a catalog that declares each model exactly:
the regions that offer it, its modes, the inputs each mode takes and their
limits, every parameter with its kind, choices, range, and default, and how
its price is estimated. The panel, its settings, the Video Providers page,
the request, the price shown before a run, and what agents read are all drawn
from that catalog. Users bring their own credentials: one set per provider,
with a region and an optional endpoint, stored encrypted on the computer. A
`.bhnode` is version 6 and stores `provider`, `model`, `mode`, and `params`.
See [Video providers and the model catalog](specs/providers.md).

**Why.** D58 kept nine models in a table in the window and let users type any
other model id into a channel. The table decided the settings, how they
changed between models, and which inputs a mode took; the request formats
lived in the AI Video extension; a general profile guessed for every other
model. The same knowledge sat in four places that had to agree, and a new
model either needed changes in several of them or ran on a guess. A
node-graph tool for generative media solves this coordination by declaring
every model with its exact parameters next to the code that calls its
provider and drawing every control from those declarations; its catalog stays
right because one team owns it and ships it with releases. BaseHalf takes
that design and owns its catalog the same way. Users keep their own keys:
they pay their providers directly, and BaseHalf runs no service in between.

**Consequences.**
- The AI Video extension holds the catalog and the integrations. The window
  holds no knowledge of any provider or model. A new model is a change to
  one provider module and a release.
- A model that the provider offers and the catalog does not list cannot run
  until a release adds it.
- Inputs travel the provider's own way, inline or through the provider's
  upload endpoint. Inputs that a provider takes only as public URLs, with no
  upload endpoint, are not offered for that provider.
- The panel shows an estimated price from the provider's published list
  price, in the region's currency. The provider's bill is what counts.
- A relay or a private gateway that mirrors a provider's own API is used by
  entering it as that provider's endpoint. There is no general relay format
  and no user-written request script.
- Revises D58: channels, presets, typed model ids, the general profile, and
  the OpenAI-compatible format are removed. `.bhnode` version 5 files are not
  read; the product has not launched.

## D60 — BaseHalf's code is organized by feature, the way VS Code organizes its own (NEW, 2026-10-20)

**Decision.** BaseHalf's workbench code stays under its own root,
`src/vs/workbench/basehalf/`, in a folder per feature, each with VS Code's
layer folders and its own tests, as VS Code organizes `workbench/contrib/`.
The canvas is split the way VS Code splits its code editor and its terminal:
a core that hosts the view, and features that register themselves with it and
live in folders of their own, which the core never imports. Changes to VS
Code's own files are marked, and replaced by VS Code's extension points where
one exists. See [code organization](harness/code-organization.md).

**Why.** On 2026-10-20 one class held the canvas: about 10,000 lines, 40
injected services, and more than 200 methods for the badge editor, note
editing, the Video panel, selection, connections, zoom, undo, tidying, and
moved items. 40 of the 115 commits to BaseHalf's workbench code in the 30
days before touched its file. It had 6 unit tests, all of small helpers; the
rest of it was checked only by the smoke, which takes 3 to 7 minutes and
fails when the machine is busy. No agent could read its 466 KB at once, so
every change to the canvas started by searching it. VS Code has one source
file over 5,000 lines, a table of editor options; its code editor is a
2,559-line widget beside 85 registered features with a median of about 200
lines each, in folders of their own with their own tests. BaseHalf's other
files already used VS Code's layers and dependency injection and had no
import cycles, but they lay in two flat folders, and every pair of features
imported each other somewhere. 75 of VS Code's own files carried BaseHalf
changes, most of them unmarked, which every port of a VS Code subsystem had
to find again. Merge conflicts were not a reason: only 2 of the 22 merges
since 2026-09-01 conflicted in the canvas file.

**Consequences.**
- A new canvas feature is a class registered with the canvas in
  `canvasContrib/<feature>/`, not more code in the canvas view.
- BaseHalf's code is never spread into VS Code's `contrib/` or `services/`
  folders; one root lets a VS Code update tell the two apart.
- Moving the files changed no behavior. File names keep their `basehalf`
  prefix, so a name in a document or in history still finds its file.
- VS Code's files are not changed in a pass of their own. Their BaseHalf
  changes are marked, or replaced by extension points, when their subsystem
  is next ported from a newer VS Code.

## D61 — BaseHalf shows no price (NEW, 2026-10-21)

**Decision.** BaseHalf shows no price, estimate, or currency: not in the
Video panel, not on the Video Providers page, and not in what agents read of
the model catalog. What a generation costs is in the console of the user's
provider, where the user got the key. Models declare no price lists, regions
no currency, and `check` answers no price or estimate.
See [Video providers and the model catalog](specs/providers.md).

**Why.** On 2026-10-21 the user found the estimate beside Generate of little
use and decided that users look up their costs on the page where they set up
their key. BaseHalf bills nothing, so the provider's bill is the only figure
that counts, and a price list copied into BaseHalf is only as current as its
last copy. Products that show a price before every run sell credits and show
their own charge; with the user's own key, BaseHalf has no charge to show.
Keeping the price lists of 51 models in two regions right was work at every
price change of every provider.

**Consequences.**
- Revises D59: the estimate beside Generate, the price lists of the provider
  modules, the currency of each region, and `estimate` in the catalog and in
  `host.videoCatalog` are removed. The rest of D59 stands.
- `check` stays: it reports the problems of a planned generation before
  Generate, with the files the generation would send.
- An unknown outcome still asks the user to check the provider's console
  before generating again, since a second request may be charged again
  (D58).

## D62 — A card's video is the card's picture, and the pointer plays it (NEW, 2026-10-22)

> **Revised by D63 (2026-10-22).** A Video card is the card of a video file
> in the canvas's own folder, so it opens over that canvas as every file
> opens over its folder; the special rule for opening a Video card, and the
> other kinds of node, are gone. The player and its rules stand
> ([generation cards, "The player"](specs/generation-cards.md#the-player)).

**Decision.** On the canvas, the picture of a video belongs to its card, on
a Video card and on the card of a video file alike. A click selects the card
and never starts or stops the video, a drag moves the card, a double click
opens it, and the pointer over it is the card's grab hand. The pointer on the
card plays the video without sound, and leaving the card pauses it. Controls
drawn by BaseHalf, not the system's, show over the picture while the pointer
is on the card or the card is selected. Card Detail opened from a Video card
lies over the canvas the card is on. See
[Video node, "The player"](specs/generation-cards.md#the-player).

**Why.** On 2026-10-22 the user found the video card odd: with the grab hand
a click played or paused the video, and a drag sometimes did not move the
card. A selected card gave its whole picture to the system's player, so the
hand promised a drag that never came, and the second click of a double click
went to the player instead of opening the card. The canvas products for
media work that BaseHalf follows make the picture the node's, play on hover,
and draw their own control bar. Closing Card Detail opened from a Video card
also showed the folder under `outputs/` that holds the video, not the canvas
the user had been on.

**Consequences.**
- One player in the canvas draws every video on a card. One video or sound
  on the canvas plays at a time, in a note too.
- The controls scale with the canvas, as the rest of a card does, and stay
  hidden on a picture narrower than 160 screen pixels.
- Every way of opening a Video card opens its video over the node's canvas,
  which follows its folder when that moves. The file of another kind of node
  still opens over its own folder, where Card Detail actions such as a
  branch from a PDF put what they make; so does a file opened any other way.

## D63 — A generated file is its card (NEW, 2026-10-22)

**Decision.** An image or a video that BaseHalf generates is an ordinary file
in the card's folder, under the card's name, and that file is the card. What
the next generation uses (the prompt, the model, and its settings) is the
card's `.bh/mirror/<path>/generation.yaml`, and the record of the generation
that made the file is its `made.yaml`, written once; both are card
information beside its description and its upstream list, and they follow
the file wherever it moves. A card exists before its file: a draft is a
`generation.yaml` alone, shown on the canvas, and its file lands under its own
name. A card whose generated file is gone is a missing file, never a draft
again. A generation that runs is recorded on the computer that started it,
under `.bh/cache/`, and only that computer follows and settles it, one window
at a time. `.bhnode` documents and the `outputs/` tree are removed. See
[generation cards](specs/generation-cards.md).

**Why.** On 2026-10-21 the user asked why BaseHalf had invented `.bhnode` at
all: Files showed `video.bhnode` and no video, and the video lay under
`outputs/<node id>/`, which put an `outputs` folder card beside the Video
card. Renaming the card changed a title inside the JSON, and Card Detail found
what made a video by reading every node file beside it. The running task sat
in the node file, so a teammate who pulled it through git settled a task that
only the starter's computer could follow, and it failed on theirs. On
2026-10-22, asked how image generation should store its images, the user chose
to change videos and images together. The card information that D44 already
carries along with a file is where a description and an upstream list live;
a prompt and the record of what made a file are the same kind of thing, and
git's model keeps unfinished work local.

**What was set aside.**
- Keeping `.bhnode` and adding image nodes. Faster to build, but Files would
  show node files instead of images, and a later change would redo two kinds.
- Writing the prompt and the record into the image's or video's own metadata,
  as a node-graph tool does with its PNG and MP4 files. A draft has no file to
  write into, and a file sent to someone else carries its prompt.
- A placeholder file for a draft. It is another invented file in the user's
  folder.
- Keeping the running task in shared card information. Only the computer that
  started a generation can follow it.
- One file for the prompt and the record. The panel, agents, and git edit the
  prompt; a conflict or an agent's rewrite would take the record with it.
- Offering to generate again when a generated file is missing. A file deleted
  to the trash, or one a teammate's clone does not have, would look like a draft
  and be paid for twice.

**Consequences.**
- Revises D27: what made a generated file, and a draft, live in
  `.bh/mirror/`; the generated content is an ordinary file in the user's
  folder.
- Revises D37: no `.bhnode` holds an upstream list; every node that is not a
  Markdown note, drafts included, keeps its list in `upstream.yaml`.
- Revises D58 and D59: the node file, its result, its task, and `outputs/`
  are replaced. The inputs in the order of the connections, the panel, the
  catalog, and generating again into a new card stay.
- Revises D44: `generation.yaml` and `made.yaml` are card information, and a
  draft is an item with card information and no file, which follows a moved
  folder. A card that generates is no longer held back from following a move:
  the move takes its task record along.
- `made.yaml` records the paths of the notes whose text joined the prompt,
  never their text, so that git shares no note the user did not commit.
- The six New Node actions and their empty nodes are removed; a file is put on
  a canvas by putting it in the folder.
- `basehalf --run-node` becomes `basehalf --generate`, `host.videoCatalog`
  becomes `host.modelCatalog`, the extension API `inspectCanvasNode` becomes
  `inspectGenerationCard`, and Sequence items name video files.
- The product has not launched: `.bhnode` files and `outputs/` folders that
  exist are not converted.

## D64 — BaseHalf generates images with the same cards, panel, and providers (NEW, 2026-10-22)

**Decision.** An image is generated the way a video is: a generation card with
the panel under it, its inputs in the order of its connections, and a model
from the catalog that BaseHalf ships, run with the user's own key. The catalog
adds the image models of ten providers that BaseHalf integrates for video
(ByteDance, Alibaba, Kling, MiniMax, Vidu, Google, Luma, Runway, xAI, and
Black Forest Labs) and OpenAI as a new provider, and the Video Providers page
becomes Providers. A ChatGPT subscription is used through the user's own Codex
in the Agent Area: BaseHalf never reads or forwards a Codex login, and Codex
is not a model of the panel. See [generation cards](specs/generation-cards.md)
and [providers and the model catalog](specs/providers.md).

**Why.** On 2026-10-22 the user asked whether image generation should follow
the products in `reference/`: model setup, model choice, the image card, and
a Codex login. The open-source canvas sets up channels with a script per model,
guesses a model's kind from its name, and offers one quality list for every
model, which is what D59 replaced; its panel and its card follow the canvas
products for media work that BaseHalf follows. The node-graph product declares
every image model's parameters exactly, as BaseHalf's catalog does. Ten of the
twelve video providers sell image models under the same key, so a user who set
up video gets images without a new key. For the subscription, OpenAI's rules of
2026-09-29 decide: its Sign in with ChatGPT is open to local and open-source
apps but does not offer image generation; driving Codex's app-server with the
user's login is tolerated for local and open-source apps and never for
commercial ones; and reading Codex's stored login breaks its Terms of Use, and
because its refresh tokens are single use, another app that refreshes one signs
the user's Codex out. No reference product reads the login.

**What was set aside.**
- The open-source canvas's channels, per-model scripts, model kind guessed from
  the name, and one quality list for every model, for D59's reasons.
- Codex as a model of the panel through its app-server. OpenAI recommends
  against it, it makes one image of about 1.57 million pixels whose size,
  quality, and count cannot be chosen, and its protocol is marked experimental.
  It can become a provider once Sign in with ChatGPT offers image generation.
- Reading or refreshing the Codex login.
- Running a local node-graph tool as a provider. Its "model" is a workflow the
  user built, which a fixed catalog cannot declare.

**Consequences.**
- A model of the catalog has a kind, image or video, and a card offers the
  models of its kind.
- Provider requests that answer at once with the files (OpenAI, Google, Alibaba,
  ByteDance, MiniMax) run beside the ones that run as tasks.
- An image model makes its image from references, or from the prompt alone
  when it has none, and declares the format it delivers, so that a draft has
  its final name before it generates. Image parameters such as `quality`,
  `count`, `background`, and the resolutions `1K`, `2K`, and `4K` join the
  shared parameter names.
- A generation of several images makes one card per image before it sends:
  the canvas products for media work show several results of one node, but a
  file is a card, and each image is a file.
- The agent skill says how an agent puts an image it made itself, with its own
  image generation, onto the canvas.

## D65 — No system tooltips, sound that fades, and Card Detail that fades in place (NEW, 2026-10-23; the growing out of its card replaced the same day)

> **Revised by D110 (2026-11-02).** A video or a sound inside a note plays in
> the element's own controls, in Rich, on the note's card, and in Preview,
> until files in notes bring BaseHalf's player there (D111); on the canvas
> one that starts still pauses the others. Links in a note show no system
> tooltip. The rest of D65 stands.

**Decision.** Three things about how BaseHalf feels under the pointer and in
the speakers.

- BaseHalf never shows the system's tooltip, the box of an HTML `title`. A
  hover is the workbench's own, and only where it tells what is not in view:
  the name and the key of a button that shows only an icon, why a control is
  disabled or refuses what was typed, the whole of a message that is cut
  short, and what the panel of a generation card says of its model, settings,
  and inputs. A card, a name, a path, a row, a tab, and a button that shows
  its words show nothing more.
- The sound of a video or a sound file never starts or stops at once. It
  comes up over 40 ms and goes down over 60 ms before a pause, over the last
  100 ms, and for each jump of the position. Card Detail plays a video and a
  sound in the same player as the canvas, and no sound plays in the system's
  controls.
- Card Detail fades in and out where it is, over the canvas area, and no
  frame shows it empty or draws outside the canvas area: the canvas stays
  until Card Detail is drawn, at most 250 ms. Closing it draws no picture of
  a card anew. Once open it takes the keyboard, and Escape closes it wherever
  in it the keyboard is.
- A card and Card Detail show the same files, by one list, and the window
  loads every image, sound, and video of it.

See [architecture invariants, "Product shell"](harness/architecture-invariants.md#product-shell),
[generation cards, "The player"](specs/generation-cards.md#the-player), and
[opening and closing Card Detail](specs/card-detail-opening.md).

**Why.** On 2026-10-23 the user pointed at the box "video.mp4 - click to
select; double-click to open the editor" that the system drew over a video
card, said that BaseHalf had many such boxes, and that none of them were
needed. BaseHalf set one in 51 places: on every card, on names, rows, paths,
tabs, and buttons, most of them repeating what was in view or telling how to
click. VS Code's own
buttons draw the workbench's hover instead, in the workbench's colors, and
only for what an icon cannot say.

The user also heard a pop when a video paused, as if a microphone clipped,
and asked whether that was normal. Chromium stops a sound in the middle of
its wave, and the speakers play the jump to silence as a click. The video
the user had made was loud in its second half, about 0.4 of full scale, and
its last sample stood at 0.59: every pause there, and every end, was a jump
of that size. Players that sound smooth fade; BaseHalf's paused at once.
Card Detail played the video with the system's controls, whose pause cannot
be faded, so it now uses BaseHalf's player.

Last, opening a card with a double click and closing Card Detail flashed and
felt abrupt. Recorded frame by frame: an empty Card Detail for 140 ms before
the video, and on closing every card drawn anew, the video card's picture
empty for a frame. A view transition of the window keeps the old frame until
Card Detail is drawn; an editor in a webview is left out of it, which the
browser would otherwise hold up for 2 s.

The first answer moved the card's picture into Card Detail and back. The
user found that for a frame or two the motion reached past the canvas, which
felt out of control: the browser draws such a move above the whole window,
from the card's whole rectangle, and a card partly under the sidebar, or
larger than the canvas at a high zoom, drew over the sidebar. Card Detail
now fades in place, from 98% of its size, and nothing of the canvas moves.
The user also listed, among what the first answer left, video files that
did not play on their cards (MOV, M4V, MKV) and sounds that did not (WAV):
the canvas, Card Detail, and the window's file protocol each had a list of
their own. And opening a note with Expand left the keyboard on the canvas,
and Escape in it did nothing, because keys typed in a webview do not reach
the canvas, and the editor took Escape to put its caret away.

**Consequences.**
- Buttons that show only an icon, in the canvas, Card Detail, the Agent Area,
  and the title bar's location, show their names in the workbench's hover.
  Hovering a failed generation card's error shows the whole error only when
  two lines cut it; the path of a card that cannot be shown is not shown.
- A video's sound goes through the window's audio graph once its sound is on;
  the graph runs only while such a video plays. A video without sound plays
  as before.
- Card Detail of a video starts at the frame its card showed, has the
  player's controls with Full Screen, and leaves its card at the frame where
  it stopped. A sound plays on its card and in Card Detail in the same
  player, with the glyph of a sound for its picture.
- Pages of Card Detail in webviews, the editor of a note, an image, and a
  PDF, say when Escape was typed in them and nothing of theirs used it.

## D66 — Only text cards resize; an image or a video card has its picture's shape (NEW, 2026-10-23)

**Decision.** The user resizes the card of a note, of another text or code
file, of a PDF, of another file, and of a folder. The card of an image, a
video, or a sound has no resize controls. An image or a video card, a
generation card among them, is shaped as its picture: its full shape has a
short side of 300 and a long side that follows the picture's ratio, up to
three times the short side, and a card with less room at its place is as
large as that room allows. A draft has the ratio its settings choose. A
sound card keeps the size of a file card.

See [canvas card placement, "The card of an image or a video has its
picture's shape"](specs/canvas-card-placement.md#the-card-of-an-image-or-a-video-has-its-pictures-shape)
and [canvas card resize, "Which cards resize"](specs/canvas-card-resize.md#which-cards-resize).

**Why.** On 2026-10-23 the user asked whether image and video nodes should
resize at all, since only text nodes seemed to need it. The two canvas
products for media work that BaseHalf follows agree, checked that day in the
user's own canvases: text nodes have resize handles, and image, video, and
audio nodes have none, selected or not. Their media nodes are shaped as
their picture instead, with a short side of 300 in one of them (533 × 300
for a 16:9 video, 300 × 750 for a tall image).

BaseHalf drew cards of a fixed size by kind: 720 × 405 for a video, and
300 × 220 for an image, which an image filled and was cropped to. Resizing
was the one way to see a tall or a wide image whole. Taking resizing away
alone would have left it cropped for good, so the card takes the picture's
shape.

A first build gave each card its full shape where it was. In a canvas laid
out in the earlier grid the cards then covered their neighbours, so the size
of a card takes the room at its place into account.

**Consequences.**
- BaseHalf measures each picture in the window, once for each version of the
  file, and saves the card's row with its size, so that the layout stores
  what the canvas shows. A card that appears has its full shape and is
  placed once that is known. A card on the canvas has its shape where it is,
  as large as the room at its corner allows: it comes no closer to another
  card than the grid's gaps, grows when room comes free, and keeps its size
  when a card comes near, so BaseHalf still puts no card on another. In a
  canvas of the earlier grid, picture cards are smaller than new ones until
  the cards around them move.
- The image of a card is fitted, not cropped.
- New Video draws a 16:9 draft at 533 × 300 instead of 720 × 405.

## D67 — A draft is what will be made; a generated file shows what made it (NEW, 2026-10-23)

**Decision.** Only a draft of a generation card can be changed and generated.
A card with its generated file never changes: its panel shows the inputs,
prompt, model, and settings of its `made.yaml`, nothing in it can be edited,
and its one action is **New Version**, which makes a new draft beside it with
the same prompt, model, mode, values (without the seed), and inputs, selected
and with its prompt focused, and generates nothing until the user does. A
draft's `generation.yaml` is removed when its file lands; a file without a
`made.yaml`, such as one uploaded into a draft, is an ordinary file with no
panel. Every input connected to a draft is sent: a connection the draft's
model cannot use is refused when it is made, the mode that is used follows
the inputs, and an input that becomes unusable stops Generate with the
reason. The connections of a card with its file, and of a draft while it
generates, are not added, removed, or changed. See [generation
cards](specs/generation-cards.md#the-panel-of-a-card-with-its-file),
["What is connected is sent"](specs/generation-cards.md#what-is-connected-is-sent),
and ["New Version"](specs/generation-cards.md#new-version).

**Why.** On 2026-10-23 the user found the panel confusing: after a video was
generated, its prompt could still be changed and sent, and with one video
connected into another, both prompts could be changed. D63 had made the file
the card and decided that a generated file never changes, but the panel was
still the draft's: what was typed under a generated video went into a
`generation.yaml` that only the next card beside it would use, and the
prompt under the video no longer said what had made it. In the cards the
user made that day, three of six showed a prompt that was not their
`made.yaml`'s, and three video cards connected from a video, all in Frames,
had never sent it.

The canvas products for media work keep a generated node's prompt editable
because sending there changes that same node: one of them replaces its
result and keeps earlier ones in a history, and the other adds a version
inside the node. A card that is a file cannot change that way. Their way of
keeping several versions side by side is to copy a node with its
connections and generate the copy, which is New Version. A node-graph tool
keeps its recipe apart from its results, which are files it never
overwrites, each holding the recipe that made it; a canvas app that sends
from a node with a result derives a new connected node, but for a video it
drew a connection without sending the video. What the canvas products agree
on beside that, and what BaseHalf takes: media that was uploaded has no
generation panel; one of them disables a mode that cannot use the connected
media; the other chooses the generation type from what is connected.

**What was set aside.**
- Generating a card again in place, with the earlier file kept as a version:
  the card would no longer be one file, and the earlier file would be
  renamed or hidden under `.bh/`.
- Keeping the editable prompt under a generated file with a label that says
  it is for the next card: the prompt under the file would still not be the
  one that made it.
- Typing under a generated image to make a changed copy of it, connected
  from it: the same box would mean three things for an empty card, an image,
  and a video. Connecting from the card does that, for every kind.
- Removing at landing the connections that a generation did not use: no
  background change of an upstream value (reference graph, invariant 4).
  Refusing what the model cannot use, and stopping Generate, keep every
  connection true without it.
- Recording the text of connected notes in `made.yaml`: still left out, as
  D63 decided, so that git shares no note the user did not commit.

**Consequences.**
- Revises D63: a card with its file has no `generation.yaml`, and its
  connections are the inputs that made it. Generating from a card with its
  file is New Version, then Generate on the draft; `basehalf --generate` on a
  card with its file does both. The authoring contract agents read is
  version 6, and the agent skill text version 7.
- The mode in a draft's `generation.yaml` is the one the user or an agent
  chose; the panel shows, sends, and records the mode that is used.
- Upload into a draft removes the draft's prompt, settings, and connections,
  since the uploaded file was not made from them.
- Capture Frame connects the image it makes from its video.
- The product has not launched: a `generation.yaml` that an earlier build
  left beside a generated file is not read, and nothing converts it.

## D68 — A card's references are its connections, and a name in its prompt follows its input (NEW, 2026-10-24)

**Decision.** The input row above a draft's prompt is the draft's
connections: one tile for each entry of its list, in order, with the input's
picture, the number of its name, a larger look when the pointer is on it, a
cross that removes the connection, an `@` that puts its name into the prompt,
and a drag that changes its place in the list. A connection made or removed
anywhere shows in the row at once, and the row adds and removes nothing but
connections. The names in the prompt (图片1, Video 2) show as chips with their
input's picture; what is stored and sent is still their text. Typing `@`
opens a reference menu with a search field, the connected inputs, and the
cards of the canvas by kind; choosing a card that is not connected connects
it. When BaseHalf removes, reorders, or replaces an entry of a draft's list,
from the panel, the canvas, or the badge editor, it gives the names in the
draft's prompt their inputs' new numbers and takes out the names of inputs
that are no longer connected, in the same step of undo, through a
participant of the reference edit service. See [generation
cards](specs/generation-cards.md#the-panel),
["Names follow their inputs"](specs/generation-cards.md#mentions) (since D74, "Mentions"),
and the [reference graph](specs/reference-graph.md#undo).

**Why.** On 2026-10-24 the user asked for the prompt field and its references
to work as in the two canvas products for media work: the connections and the
references above the field are one, so that what is removed or added in one
is removed or added in the other; each reference has a preview, a number, and
a cross; and `@` in the field opens a menu. In both products, the cross of a
reference removes its connection, cutting the connection removes the
reference, picking a card on the canvas connects it, and pointing at a
reference shows its picture larger above it. One of them numbers its
references and makes each mention a chip bound to its node: removing a
reference took its chips out of the prompt and renumbered the others, and
dragging a reference to the front renumbered the references and the chips
together. Its `@` menu moves the keyboard into a search field and lists the
referenced nodes and then the canvas's nodes by kind; picking one that was
not referenced connected it. The other names its chips after their nodes and
lists the connected nodes and the user's own library.

BaseHalf's names were text that meant a place in the list. Removing the
first of three images made the second name the third without a word, as the
earlier specification allowed ("keeps meaning the same input while the list
keeps its order").

**What was set aside.**
- Keeping a mention as a path in the prompt and making the names when the
  prompt is sent: the models read names, agents write them, and the prompt
  would have one form on disk and another in the request.
- Naming chips after their cards, as one of the products does: the models
  that take references read numbered names.
- Renumbering only from the panel: most connections are removed on the
  canvas, and deleting a card can remove its entries too.
- Renumbering after any change of `upstream.yaml`, by watching it: an
  agent's own list would change its prompt behind it, and undo could not
  bring back a name that was taken out.
- Notes under On This Canvas: a note has no name in a prompt; its text joins
  the prompt when it is connected.
- A double click on a reference that shows its card on the canvas, as one of
  the products has: left for later.

**Consequences.**
- The prompt is BaseHalf's own text field with chips and its own undo and
  Select All. VS Code takes only `input` and `textarea` for text fields, so
  its Undo would otherwise undo a step of the canvas while the prompt has the
  keyboard, and its Select All would select nothing.
- The reference edit service has participants (reference graph, Undo).
- The panel is at most 268 px tall instead of 260, for 48 px tiles.
- What agents read and write does not change: `generation.yaml` holds the
  prompt as text, and a list that an agent writes changes no prompt.

## D69 — Pick on Canvas stays on and shows what a click does (NEW, 2026-10-24)

**Decision.** Pick on Canvas lets the user click several cards in a row: a
click connects a card to the draft, a click on a connected card removes it,
and Escape or Done ends it. While it is on, a bar at the top of the canvas
says what a click does; the pointer and a label beside it say what a click
on the card under it does, or why the card cannot be an input; connected
cards are darkened with a check mark and cards that cannot be inputs are
faded; and the canvas itself is not edited. See [generation
cards](specs/generation-cards.md#pick-on-canvas).

**Why.** On 2026-10-24 the user found Pick on Canvas wanting: the pointer did
not change and showed the hand that moves a card over other cards, and the
mode had no whole logic for what a click does and what the user sees, such as
that a card already chosen cannot be chosen again. In the two canvas products
for media work, the first keeps picking references on until it is ended: a
bar at the top says to pick from the canvas, with a button that ends it; the
pointer is the arrow, never the hand that moves a node; a label beside the
pointer names the card a click selects, or offers to deselect a connected
one, which is darkened; a click on the blank canvas does not end it, and the
wheel moves the view. The second picks one card for a frame slot and ends:
its bar names what is picked, its pointer is the pointing hand, and only the
cards that fit the slot react. Neither says why a card cannot be used: the
first offers it and lets the click do nothing, the second leaves it as it
is.

**What was set aside.**
- Ending after one card, as the second product does for a frame slot:
  references are several, and a draft's frames come from the order of its
  list, so one way of picking serves both.
- A click on the blank canvas ending picking, as BaseHalf's first build did:
  both products keep picking, and a click that misses a card would end it.
- A button that brings the draft back into sight and ends picking, as the
  first product has: BaseHalf does not move the view for the user (D50), and
  Done ends picking where the user is.

**Consequences.**
- The panel tells the canvas, for each card, whether a click connects it,
  removes it, or cannot use it and why, by the same rule that refuses a line
  drawn on the canvas; the canvas draws the bar, the label, the pointer, and
  the cards' looks, and hands the clicks back.
- While picking, the canvas hides what would edit it, the handles that draw
  a connection and the toolbars of the selection, and opens no menu; the
  view still moves and zooms.
- Drawing the input row or the prompt again keeps the pictures of the tiles
  and chips that stay, so a connection made or removed blinks nothing, and
  an input that comes back soon, by undo or a second click, shows its
  picture at once.

## D70 — What the inputs leave room for is what the settings offer, and Generate says why it cannot run where it is (NEW, 2026-10-24)

**Decision.** A provider's rule that narrows how far a number goes for the
connected inputs, such as Wan 3.0's input videos and result being at most 30
seconds together, narrows the setting itself: its range ends there with its
reason under it, a value chosen beyond it is used as its end, shown, sent,
and recorded so, and the card keeps the value it chose. A video's and a
sound's tile shows its length, and the model menu shows each video model's
range of durations. A reason that the panel itself fixes, an input, a
setting, the model, or the prompt, dims Generate with the reason as its
tooltip and shows no line above the footer; the line stays for a reason
fixed outside the panel, with its Set Up or Providers…. See [generation
cards](specs/generation-cards.md#settings) and
[providers](specs/providers.md#requests).

**Why.** On 2026-10-24 the user found the line "The video lasts 5.0 seconds
and the result is to be 30 seconds…" abrupt: with the duration set to 30
seconds it showed for every video connected, and the settings had offered
the 30 seconds in the first place. In the two canvas products for media
work, a choice that cannot be made is not offered, or is dimmed with its
reason when pointed at ("this model does not support the connected video"),
the send button is dimmed when the user has not chosen rightly, with the
reason when pointed at in the first and none in the second, and neither
shows a warning line in the panel. The first shows a video's length on its
tile; the second lists each model with its resolution and its range of
durations. Neither narrows a duration for the input videos: the first
offers 2 to 30 seconds with a 6.8-second video connected and prices 36
seconds, a request the provider refuses.

**What was set aside.**
- Offering the declared range and reporting the problem, as BaseHalf did:
  the user is told off for a choice the panel offered.
- Offering the declared range and sending it, as the first product does: the
  provider refuses the request after the user has waited.
- Writing the fitted value into the card: the value the user chose would be
  lost when the inputs change again.

**Consequences.**
- `check` answers `limits`, a narrower range of a number parameter with its
  reason, and fits a value beyond it before the rules are checked; `submit`
  fits as `check` does, and the window sends and records the fitted value.
- The rules of Wan 3.0, Wan 2.7 References, PixVerse Extend, and Grok
  Imagine Video's References and Extend are limits now, not problems.
- A problem `check` still reports, such as a prompt that sets a value the
  settings own, shows only on Generate's tooltip.

## D71 — Adding an input is two buttons at the panel's top right, and notes are in the reference menu (NEW, 2026-10-24)

> **Revised by D91 (2026-10-27).** On an image card the two buttons are at
> the start of the panel's footer, since its panel has no input row until it
> has an input. The rest of D71 stands.
>
> **Revised by D106 (2026-10-31).** On every kind the two buttons are at the
> start of the panel's footer, and the input row holds none. The rest of D71
> stands.

**Decision.** The plus at the end of a draft's input row gives way to two
icon buttons at the panel's top right, at the row's right end: **Pick on
Canvas**, which is highlighted with the accent while the draft picks and
ends picking when it is clicked again, and **Import File…**. While the
draft picks, the row's hint is read by assistive technology and not shown,
so the tiles keep their room. An empty frame still opens a menu of the two.
Import File… is a draft's one upload: its toolbar no longer offers Upload
Image or Upload Video, so a selected draft has no toolbar. Its icon is a
paperclip, not a cloud: nothing is uploaded anywhere, the file is copied
into the card's folder. A tile shows no number: the name of an input, such
as 图片2, is in its look, on its chip in the prompt, and in the reference
menu, and the prompt's names stay as the models expect them. The reference menu lists notes: a connected
note under Connected, and **Notes** under On This Canvas. Choosing a note
connects it; a note has no name, so the `@` is taken out and nothing takes
its place, and its text is sent after the prompt as every connected note's
is. The pointer over a tile is the arrow. The input row draws again only
when what it shows changes, and the look at a tile stays while its input
stays. See [generation cards](specs/generation-cards.md#the-panel).

**Why.** On 2026-10-24 the user asked for a Note entry in the reference
menu; found that clicking a tile's `@` made its look blink twice; said the
grab hand over a tile was wrong; and asked for the plus to become two
buttons at the top right of the input box, Pick highlighted while picking.
In the first of the two canvas products for media work, the input box has
an upload button and a canvas reference button above its tiles, and the
canvas reference button is highlighted while picking; its `@` menu lists
text beside images, videos, audio, and assets, and choosing a text puts
nothing in the prompt, where an image puts its name. Its pointer over a
tile's picture is the pointing hand, since a click there moves the view to
the card; a click on a tile does nothing in BaseHalf, where the user moves
the view ([D50](#d50--a-place-the-user-points-at-is-taken-as-it-is-new-2026-10-12)),
so the arrow. The second starts picking from an empty frame's plus, which
stays highlighted while it picks.

Later the same day the user found that the card still had Upload Video
above it, beside the panel's new button, and asked to keep only the one at
the panel's top right, and to change its icon, which looked like an upload
to a cloud. The two did different things, one put a file in the draft's
place and the other connects one to it, and read as one button twice. No
other kind of card shows an upload or a cloud.

Then the user found the numbers of the tiles wrong: in a row of videos, an
image, and notes they read 1, none, 2, 1, none, none, 3, 4. A number was the
number of the input's name by its kind, as the models count inputs, and a
note has no name. Asked whether the tiles should count every input by kind
with the kind on the badge, or count all inputs in one row with the names
following, the user answered that the tiles need no number at all, which
is also easy to take for a part of a file's name, such as `video-2.mp4`.

The blink: the row compared what it draws by a key in which a file's address
carried the fields it caches. The check reads a file's path, which adds one,
and a save reads the inputs again, which drops it: two redraws half a second
apart, each building the look anew with a picture to decode.

**What was set aside.**
- The two buttons in a line of their own above the tiles, as the first
  product has them: the panel grows by a line, and the user asked for the
  top right.
- Labels beside the icons: two labels take the room of four tiles in the
  row; the tooltip and the accessible name say them.
- A name for a note in the prompt, such as Note 1: a note's text is sent
  after the prompt, so a name there would point the provider at nothing.
- Keeping Upload above a draft, which put the chosen file in the draft's
  place: a file the user already has goes on the canvas by a drop, and the
  draft is deleted.
- Numbering the tiles by kind with the kind on the badge, or in one row with
  the prompt's names following and changed back for the models when sent:
  the user chose no number.

**Consequences.**
- The input row has no plus; the smoke starts picking with the button.
- A note can be connected from the prompt as a card is, by `@`.
- Revises D67: no file is uploaded into a draft, so the draft's toolbar,
  its Upload, and the service behind it are gone.
- Revises D68: a tile shows no number; the names in the prompt are as they
  were.

## D72 — The title bar has no control of the panel (NEW, 2026-10-24)

**Decision.** The right group of the title bar no longer shows Toggle Panel,
and the View menu's Appearance submenu no longer lists Panel. The control
of the Agent Area is the one control of the right side. Cmd+J and the
command stay. See [layout controls](specs/layout-controls.md#the-panel).

**Why.** On 2026-10-24 the user asked what to do with the two buttons at the
top right, and said that the one for the terminal below could go, since the
terminal is in the Agent Area. BaseHalf shows no panel under the canvas: its
command has opened and closed the Agent Area since
[D21](#d21--right-side-is-agent-area-not-terminal-panel-new-2026-06-30)
routed the terminal there. The two buttons did the same thing, and the
panel's icon never showed the Agent Area open. One part has one control
([D56](#d56--a-layout-control-is-in-the-title-bar-on-the-side-of-its-part-new-2026-10-13)).

**What was set aside.**
- One button that shows the panel's icon: the icon stands for a part under
  the editor, which BaseHalf does not have.
- Taking Cmd+J away: it does what VS Code users expect of it, opening the
  terminal, and is shown nowhere.

**Consequences.**
- Revises the scope of D56, which left the panel's control as it was.
- Customize Layout, in the command palette, still lists the panel.

## D73 — A click on the title bar's location opens the search (NEW, 2026-10-24)

**Decision.** In the box in the middle of the title bar, a click anywhere
opens the search, except on a folder of the path, which opens that folder's
canvas, and on "…", which lists the folders it stands for. A press on the
box leaves the keyboard where it was, and shortcuts work while the keyboard
is in the box. See [the location in the title bar](specs/title-bar-location.md).

**Why.** On 2026-10-24 the user asked whether the Quick Input at the top had
a bug, since a click on it seemed to do nothing. Since 2026-07-12 the box
took a click only on its magnifier and on the folders of its path; at the
root of a workspace that was 16 of its 600 px. Everything else about it said
it was one button: it lit up under the pointer, the pointer was the
pointing hand over all of it, and its hover said "Search …". VS Code's
command center, which the box is, opens the search on a click anywhere. A
press also moved the keyboard into the box, and the box held every key so
that Enter on a folder would not also open the search; no shortcut worked
until the user clicked somewhere else. No decision or specification had set
the box apart from the command center; the rule was in the code and in a
smoke step.

**What was set aside.**
- Keeping the box passive and taking away its button look: the box would
  still be the widest control of the window that does nothing.
- A field to type in, in the box: the search is VS Code's Quick Open, and
  it already takes the box's place when it opens.

**Consequences.**
- Revises the rule of 2026-07-12 that a click on the current place, on a
  chevron, or on the box's free room did nothing.
- A press on the box no longer takes the keyboard. Tab still reaches it.

## D74 — A prompt mentions its inputs' files, and each provider module names them as its model reads them (NEW, 2026-10-24)

**Decision.** A mention in a draft's prompt is its input's file. It is
stored as `@[<entry>]`, the entry of the card's `upstream` list that names
the input, and shows as a chip with the file's picture or glyph and its
name. Every input can be mentioned, a note too: the reference menu and the
`@` of a tile put the mention in. When a generation is sent, the window
gives AI Video the prompt's text and, for each mention of an image, a video,
or a sound, that input's place in the request; the provider module writes
it as its model reads it, counting by the order of the request, and the
check answers the prompt so written. A mention of a note is written as the
note's name in double quotes, and every note's text follows the prompt
under its name and a colon. A mention follows its input: a rename or a move of the
file, a relink, or a connection whose source moved to another card writes
the new path into it, and a removed connection takes it out, in the same
step of undo; adding and reordering change no mention. A mention of a file
that is not connected keeps Generate from running. See [generation
cards](specs/generation-cards.md#mentions) and [providers and the model
catalog](specs/providers.md#names-in-the-prompt).

**Why.** On 2026-10-24, after the tiles lost their numbers (D71), the user
asked whether a name in the prompt should simply be the file's own name, and
then, when the first answer translated the names for each provider, why
anything had to be translated at all and what the essential way was. 图片2
was a number in the list standing for a file: it told the user nothing
about which file, it had to be written again whenever the list changed
(D68), and only some models read names of that form. In their own
documentation, Kling's omni models read `<<<image_1>>>`, Runway reads
`@image1` for a reference tagged `image1`, xAI reads `<IMAGE_0>` counted
from 0, and Wan 2.6 reads `character1` across its images and videos;
BaseHalf sent the prompt as written, so a prompt named its input at one
model and nothing at another. An open canvas app for media generation
stores a mention as the node it names, shows the node on the chip, and
numbers the mentions only when it sends; a node-graph tool rewrites
`@image1` into Kling's `<<<image_1>>>` before it sends.

**What was set aside.**
- Keeping 图片1 in the prompt and translating it for each provider when
  it is sent: the name would still be a number of the list, which changes
  with the list and says nothing about the file.
- One sequence of numbers for all inputs, shown on the chips: the user
  chose no numbers on the tiles (D71), and a number reads as a part of a
  file's name.
- Sending only the inputs the prompt mentions, as the open canvas app does:
  what is connected is sent (D67), and a connection is a mention's input.
- Writing a note's text where it is mentioned: a note can be long and
  mentioned twice; its text follows the prompt under its name.
- A bare `@path` without brackets: where a path ends cannot be told from
  the text after it, as in `@a.png，然后`, and a mention of a file that is not
  connected could not be told from text.
- A path relative to the card's folder: an entry is relative to the
  workspace folder, and a mention is the same path as its entry, so that
  the rename refactor and the follower rewrite both alike.

**Consequences.**
- Revises D68: the prompt holds mentions, not names; the follower writes a
  new path into a mention or takes it out, and reordering writes nothing.
- Revises D71: a note has a name in the prompt, its file's name, and
  choosing it in the reference menu puts its chip in.
- `check` and `submit` of AI Video take the prompt in parts, each provider
  module names its inputs, and `check` answers the prompt as written; the
  task record keeps that prompt.
- The authoring contract of `generation.yaml` is version 7.
- Prompts written before name inputs as text, such as 图片1, and are sent as
  they are: the product has not launched, and nothing is converted.

## D75 — AI Video is BaseHalf's own code, not an extension (NEW, 2026-10-24)

**Decision.** AI Video stops being an extension. The provider modules and
what they share run in the shared process, the background process that the
application starts once for all of its windows, as a BaseHalf service that
every window calls directly. The Video Sequence document, its view, its
commands, and its agent capability, and the starter template, are the
workbench's own. The extension `pointa.basehalf-ai-video` and its folder
are gone, and the frozen plugin platform admits no extension, except the
one that an Extension Development Host was started with, as before.
Requests to providers are Node's own, one connection each and never sent
again by themselves, with VS Code's proxy agent, as they were in the
extension host: the system's proxy settings and certificates apply, and the
cross-origin rules of a window do not. What the user sees does not change. See
[built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md),
[providers and the model catalog](specs/providers.md#requests), and
[Video Sequence](specs/video-sequence.md).

**Why.** D45 made AI Video built in but kept the package of a plugin, and no
user sees that package any more. What it left is a seam that every change
crossed twice. The window and the extension each defined the catalog and
every answer, the window read each answer again, and the two could be out of
step in a development window. AI Video was compiled and tested apart, and a
package built without its compiled extension had no AI Video at all. A
window waited for the extension host and for AI Video's activation before it
could show a model: on 2026-10-24, in a development build, AI Video
activated 2.9 seconds after the application started, 1.5 seconds after the
extension host did. And AI Video's requests, polls, and downloads shared the
one thread of the extension host with Git, GitHub, and the agents'
extensions. The extension existed for one reason: providers do not answer
cross-origin requests from a window, so the requests had to run outside it.
The shared process runs outside every window too, and VS Code already does
its own background work there.

**What was set aside.**
- Requests from the window, with cross-origin headers that the main process
  adds for each provider: that weakens what isolates the window, and a
  preflight request would still fail where a provider does not answer it.
- The main process: it carries the messages of every window, and a large
  download and its checks would share it.
- A process of AI Video's own, as the terminal has its pty host: more parts
  to start, connect, and restart, for an isolation that nothing asks for yet.
- Chromium's network stack, which the shared process's own requests use. It
  sends a request again by itself when a kept-alive connection fails before
  the answer, and a create sent twice can be charged twice: the first build
  of this change did so when the smoke's provider dropped a create on
  2026-10-24. Node's requests open a connection each and never send again;
  VS Code's proxy agent gives them the system's proxy and certificates, as
  it did in the extension host.
- Keeping the extension and only starting it earlier: the seam stays.

**Consequences.**
- Revises D45: AI Video is no built-in extension, and outside an Extension
  Development Host no extension is admitted to the frozen platform's
  contribution points, whose code and tests stay. Revises how D28 packages
  AI Video.
- The `basehalf.video.provider.*` commands are gone. The window calls the
  provider service, whose answers keep their form, `{ok: true, value}` or
  `{ok: false, error}`. The catalog and each request and answer have one
  definition, which the window and the service share.
- The ids of the Sequence commands, its view, and its agent capability stay,
  so Sequence files, agents, and the skill are unchanged.
- Messages that named AI Video as what did something name BaseHalf. "AI
  Video is not running" goes away: a call that does not reach the service
  fails as one whose service stopped while it ran.
- The log of the exchanges with providers is the shared process's log
  **BaseHalf Providers**.
- The main process resolves a proxy for a caller without a window, the
  provider service, with the session that every window uses.
- A release builds no AI Video of its own, and the check of a packaged
  layout no longer looks for it.

## D76 — The plugin platform is removed (NEW, 2026-10-25)

**Decision.** BaseHalf has no plugin platform, in the product or in the
repository. What leaves: the plugin catalog and its signature checks, the
installer and its records, the Plugins view and library, the admission of
reviewed plugins, the contribution points that extensions filled (canvas
templates, Card Detail projections, agent capabilities, and structural
cleanups), the `vscode.basehalf` extension API, the release tooling and its
checks, the workflows that published, promoted, withdrew, and rolled back
plugins, the developer packages `@basehalf/plugin-cli` and
`@basehalf/plugin-sdk` with their workflow, and the infrastructure
definitions of the registry. What BaseHalf itself uses stays and moves to the
feature it belongs to: the registries of canvas templates, Card Detail
projections, and agent capabilities, project file transitions with their
upstream guard, and the extension allowlist with its install policy. No
extension contributes to BaseHalf. VS Code's own extension system stays as
VS Code has it, its extension host, extension API, extension management, and
gallery, so that BaseHalf can build on it later: where BaseHalf changed VS
Code's files for its plugins, those parts go back to VS Code's code at the
import commit. The registry, the signing key, the storage
and the database behind it, the publishing services, and the published
packages are retired by their owner outside the repository. See
[built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md).

**Why.** D45 froze the platform and kept its code so that the freeze could
be lifted without rebuilding it. Since D75 no extension is admitted at all,
and the code no longer describes a platform that could be reopened as it is:
the recipes, the Video node documents, the model catalogs that plugins
declared, and AI Video as an extension are gone (D58, D63, D75). It is still
about 12,000 lines in the application, among them tests, release tooling, and
an extension API, and about 8,500 beside it. Parts of it still ran: four
contribution points and the admission service at start, and a stage of
plugin cleanups, with no provider, in every delete. And one folder mixed what
BaseHalf uses every day with what nothing uses, so every change near it had
to tell them apart first.

**What was set aside.**
- Keeping the frozen code, as D45 decided. Reopening would rewrite it anyway,
  and git keeps it.
- Keeping the workflows that withdraw and roll back published plugins, and
  the infrastructure definitions, until the registry is shut down, for the
  builds that are already distributed. The owner chose to remove them now
  and to retire the services by hand, with the code from git history where
  it helps.
- Keeping BaseHalf's extension API, `vscode.basehalf`, for an Extension
  Development Host. No extension is written against it, and VS Code's own
  API stays for whatever BaseHalf builds on extensions later.

**Consequences.**
- Replaces what D45 kept: the platform's code, its tests, its smoke slice,
  and the recorded exception to D23. D25 to D34 now describe a platform that
  exists in neither the product nor the repository.
- D37 stands: a project file transition that is not BaseHalf's own operation,
  such as a change to a Sequence, may change no upstream value.
- Templates, projections, and agent capabilities are registered by BaseHalf's
  own features only.
- The extension allowlist is unchanged: BaseHalf runs its built-in
  extensions, the agent extensions it supports, and the extension that an
  Extension Development Host was started with, and installs nothing else.
- A link that used to open a plugin still brings BaseHalf to the front and
  does nothing else.
- Builds that are already distributed keep reading the registry for as long
  as it is online.

## D77 — New Folder makes a folder at once, and the canvas has no New File (NEW, 2026-10-25)

**Decision.** The canvas's menu offers New Note, New Image, New Video, and
New Folder. New Folder makes the folder `untitled folder`, or the first free
`untitled folder 2`, `untitled folder 3`, …, at once, with nothing to fill
in. Its card is placed and selected as any card the user creates, and one
undo on the canvas takes the folder back. The menu has no New File. See
[canvas Create menu](specs/canvas-create-menu.md).

**Why.** On 2026-10-25 the user called the box that New Folder opened ugly:
a framed field with a glyph over the canvas, empty, with a message under it
while they typed. They asked that New Folder make a folder with a default
name, and that the menu not offer New File, since a user who wants a file
makes it in Files. Since
[D55](#d55--a-note-is-named-without-its-extension-new-2026-10-13) a name is
changed on the card itself, so the box was a second name editor, there
before the item existed. New File asked for an exact file name with its
extension; the files of a canvas come from New Note, from a generation, or
from Import Files..., a drop, a paste, or an agent.

**What was set aside.**
- Opening the card's rename editor at once, as the system's file manager
  does: the user asked for the folder with its default name, and the name is
  a double click away.
- Naming a folder as a new note is named (`untitled`, `untitled-1`): a
  folder and a note would show the same name side by side.
- Undo in Files only, as before: a folder made with one click is taken back
  where it was made, as New Image and New Video are.

**Consequences.**
- Revises the internal decision of 2026-08-10 that canvas creation stays on
  the canvas, which kept a typed name for New File and New Folder. The rest
  of it holds: a create selects its card and opens nothing.
- The box for the name of a new item is gone. The rename editor on a card is
  the canvas's only name editor.
- New Note is unchanged, also in how it is undone.

## D78 — BaseHalf makes speech, music, and sound effects with the same cards, panel, and providers (NEW, 2026-10-25)

**Decision.** A sound is generated the way an image or a video is: an audio
generation card with the panel under it, its inputs in the order of its
connections, and a model from the catalog that BaseHalf ships, run with the
user's own key. The catalog's third kind, audio, has models that say what
they make: speech, music, or sound effects. The first ones are ElevenLabs'
speech and sound effects, Fish Audio's speech, and Mureka's music, from
three new providers, and MiniMax's speech and Google's Gemini speech and
Lyria music, under keys that users already set up. A speech model speaks in
a voice chosen with the panel's voice button: one of the provider's voices
or one of the user's account, which the provider lists, with its sample. A
music model that sings given lyrics takes them as its prompt in Lyrics mode.
A note connected to a speech card is what the voice says. See
[generation cards](specs/generation-cards.md) and
[providers and the model catalog](specs/providers.md).

**Why.** On 2026-10-25 the user asked for audio cards made the way image and
video cards are, with Fish Audio, MiniMax, ElevenLabs, and music models,
after research into other products and these models. A canvas product for
media work has one audio node whose panel follows the model: the prompt is
the text to speak, the description of a sound, or the lyrics; a speech
model's voice is chosen from the provider's voices, with samples, and the
account's own; and a song model chooses between a description and lyrics.
The node-graph product makes one node per task and passes voices between
them; BaseHalf keeps one card per kind drawn from the catalog's exact
declarations, as for images. MiniMax and Google sell speech under the keys
BaseHalf stores, and Google sells songs; ElevenLabs, Fish Audio, and Mureka
are reached with keys of their own, bought without a subscription to
another product. BaseHalf is a canvas of notes, so a script or lyrics
written in a note are its natural input.

**What was set aside.**
- MiniMax's music. Since 2026-08-20 its music and lyrics APIs serve only
  users who paid for them before, and its model list marks the models
  retired.
- ElevenLabs' music. Its Music Terms forbid "offering any Music Model
  alongside third-party models" as model resale, which a model menu of
  several providers does even with the user's own key; it waits until
  ElevenLabs says that such a client may offer it.
- OpenAI's speech models, which shut down on 2027-01-06; two music apps
  that offer no public API; Lyria RealTime, a stream without a file; and
  Lyria 2 and ByteDance's Seed Audio, which need credentials other than the
  key BaseHalf stores for the provider.
- Making a voice from a recording on the canvas. Cloning stores a voice at
  the provider, which some charge for at its first use and delete when it
  is not used within days, and the provider asks for the speaker's consent;
  the user makes the voice in the provider's own app, and it then is among
  the account's voices in the voice menu.
- A list of voices in the catalog for providers that list them. Their
  libraries hold hundreds to thousands of voices that change, and the
  account's own voices are only known to the provider.
- A sound's own card with a waveform. A sound keeps the card of a sound
  file and its player.
- For later: dialogue with several voices; sound made for a connected video;
  and the speech and sound effects that xAI, Kling, Vidu, and Runway sell
  under keys BaseHalf already stores.

**Consequences.**
- A model of the catalog has a kind, image, video, or audio, and an audio
  model says what it makes; a card offers the models of its kind.
- An audio model declares the format it delivers, MP3 unless the provider
  gives only WAV, so that a draft has its final name before it generates.
- New shared parameters: `voice`, `speed`, `instrumental`, and `style`;
  `duration` and `count` also measure sounds and songs, and several songs
  of one generation are one card each, as several images are.
- The provider service lists a provider's voices and the account's, and
  fetches a voice's sample for the window to play, with the requests and
  rules of a generation.
- In a prompt that is spoken or sung, a note joins as its text alone, where
  it is mentioned or after the prompt.

## D79 — Card Detail trims a video in place, and undo puts it back (NEW, 2026-10-25)

> **Revised by D84 (2026-10-26).** The trim bar is the frame viewer of Card
> Detail's edit mode, shown after Edit, and Done takes the place of Trim. The
> video before a trim is no longer kept only for undo until the window
> closes: its original stays in its card information until it is reverted,
> and every edit starts from it. `made.yaml` no longer gets `trimStart` and
> `trimEnd`; the edit record (`edit.yaml`) says how any edited file was made
> from its original. See [editing media](specs/media-editing.md).

**Decision.** Card Detail of a video has a trim bar under its player: a strip
of the video's frames, a selection with two handles, a playhead, and Trim.
Trim replaces the video with the selected part, under its name, in its
folder, on its card, with its connections: the part is encoded again by the
window's own encoders, with BaseHalf's own code for reading and writing MP4,
MOV, and WebM files, and keeps the video's container. The trim is one step of
the canvas's undo: undo puts the video back byte for byte from the kept
versions, and redo trims it again
([D82](#d82--a-delete-on-the-canvas-asks-nothing-and-undo-brings-back-exactly-what-a-step-took-new-2026-10-25)).
A generated video keeps its `made.yaml`, which then also records the part of
what was generated that the video holds. Its specification is now part of
[editing media](specs/media-editing.md).

**Why.** The user asked for simple editing in the room under the enlarged
video. The canvas products for media work trim the same way: a strip of
frames under the enlarged video, a part chosen with two handles, and a
confirmation. A first build saved the part as a new file beside the video,
connected from it, so that the video never changed; the user judged that an
edit should change what it edits and be undone as every other change is, and
D82 made the change of a file in place one step of undo. A generated video
has few key frames: the five generated videos of the development workspace
have one each, at 0 s. So a cut that copies the compressed frames can start
only at 0, and hiding the frames before the start behind an edit list keeps
them in the file, where a program that ignores edit lists shows them: what
the file holds would not be what BaseHalf shows. Encoding again is fast and
close to lossless: the window's hardware H.264 encoder took 360 frames per
second at 1080p on the development computer, and a 480p clip encoded again at
its own bitrate was 46.4 dB PSNR on average.

**What was set aside.**
- Saving the part as a new file beside the video, connected from it, as the
  first build did: the user asked for the video itself to change, with undo.
  A user who wants both duplicates the video first.
- Cutting without encoding again, at key frames or behind an edit list: it
  cannot start where a generated clip needs it to, or it keeps hidden frames.
  Re-encoding only the frames before the next key frame does not help either:
  with one key frame, that is the whole clip.
- The system's media frameworks (AVFoundation on macOS, the editing API of
  Windows): a native helper on each system, to be signed with the
  application, and macOS reads no WebM.
- A bundled FFmpeg, as a node-graph product for media work trims on its
  server: tens of MB on each system, its sources and notices to ship, and its
  common prebuilt packages are GPL.
- FFmpeg compiled to WebAssembly: its published build is GPL, 32 MB, and 10
  to 25 times slower than the system's encoders.
- An MPL-2.0 media library: it does the reading and writing, but MPL needs a
  review under the [dependency policy](dependency-policy.md), and the user
  chose BaseHalf's own code.
- Keeping only the start and the end, with the file unchanged, as editing
  programs keep a timeline: the file is the card (D63), so Files, agents, and
  providers would see the whole video where the card shows a part.
- A trimmed WebM written as MP4: a file that is replaced keeps its name, and
  with it its extension and its container.
- Treating a trimmed generated video as a file that BaseHalf did not
  generate: its frames are still what the model made, and New Version and a
  Sequence still need its record. The user chose to keep the record and note
  the trim in it.
- Trimming on the canvas, in a mode of the video's card: Card Detail already
  shows the video large and has the room.

**Consequences.**
- Revises the non-goal of [generation cards](specs/generation-cards.md#non-goals)
  that excluded trimming a video. Editing an image, upscaling, and masking
  stay out.
- Revises D63's rule that a generated file never changes: a trim changes it,
  and its `made.yaml` gets `trimStart` and `trimEnd`, the part of what was
  generated, in seconds. Its `id` stays, so that a Sequence still names it.
- The player of Card Detail gives the trim bar its time, a jump to a time,
  and the playing of a range. Every player shows a video's new content when
  its file changes. On cards it is otherwise unchanged.
- Escape on the trim bar closes Card Detail, as anywhere in it, and Cmd+Z
  there undoes a trim (D82).
- Joining clips into a movie stays out of [Video Sequence](specs/video-sequence.md).
- The code is a feature folder of its own, `videoTrim/`, in
  [code organization](harness/code-organization.md).

## D80 — A connection pulled off a card and let go on empty canvas is removed, and a marquee over connections alone selects them (NEW, 2026-10-25)

**Decision.** A connection whose end is dragged away from its card and let
go on empty canvas is removed, as Delete removes it, in one step of undo.
Let go on a side of a card it can connect to, it is reconnected there, as
before; let go anywhere else, or cancelled, it goes back. A marquee that
touches a card still selects only cards. A marquee that touches no card
selects every connection whose line it crosses, and Delete then removes all
of them in one step of undo. Cards and connections are still never selected
together. See
[canvas connection handles](specs/canvas-connection-handles.md#dragging-an-end-of-a-connection)
and [canvas selection and arrangement](specs/canvas-selection-and-arrangement.md#the-marquee).

**Why.** The user reported both on 2026-10-25. A line that was pulled off
its card came back when it was let go, so the only way to remove it was to
select it and press Delete; and no marquee could select a line, so several
lines had to be removed one by one. The user judged that a line that is let
go should disappear.

Six node editors whose behavior was read for this remove a link whose end is
let go on empty space; one of them first opens a menu and removes the link
when the menu closes without a choice. The canvas library's own example
does the same. Whiteboards keep the arrow with a free end, which a
connection cannot have: it is an entry in the downstream card's upstream
list. The two canvas products of the same kind that BaseHalf follows let no
end of a connection be dragged at all, and remove a selected line with a
button on it or with Delete.

The two products differ on the marquee. The first selects every connection
its marquee crosses when the marquee touches no card, and only cards
otherwise. The second selects a connection together with its two cards when
both are in the marquee, and nothing when only connections are. The user
chose the first: it is the only one that lets a marquee select lines, and it
keeps D52's one state for one selection.

**What was set aside.**
- Opening the Create from Connection menu when a pulled-off end is let go,
  as a new connection does. The user asked for the line to disappear, and a
  node editor that opens its menu for a new link keeps it closed for a link
  that is pulled off an input for the same reason.
- Keeping a connection when its end is let go, with a free end: an entry has
  two ends by what it is.
- Selecting a connection together with the cards at its ends.

**Consequences.**
- Revises D52: a marquee selects no connection only while it touches a card,
  and the selection holds one or more connections instead of one.
- Delete, and Disconnect in the context menu of a selected connection, act on
  every selected connection. The lines that end at one card are removed from
  its list in one write, and a connection that cannot change, such as an
  input of a generation card with its file, stays and says why while the
  others are removed.
- A connection that is pulled off and let go is a disconnect like any other:
  the same refusals, the same undo, the same kept anchor row.

## D81 — A PDF or a book shows its cover at one size, and a book opens to be read (NEW, 2026-10-25)

**Decision.** The card of a PDF and of a book in a common e-book format
(EPUB, Kindle's MOBI and AZW3, FictionBook, comic book archive) shows the
document's cover: the first page of a PDF, the cover picture of a book. It
is 300 × 400, the card of a picture whose shape is always 3:4, and the user
does not resize it. A button at the right end of its caption hides the
cover, and the card shows the grey face of a file card; the choice is the
card's, in its `appearance.yaml`. Covers are made in the window and kept in
the application's data folder, never in the workspace. A book opens in
Card Detail in a reader of BaseHalf's own, built on foliate-js: pages, its
contents, search, the size of its text, and the place where the user
stopped. Grow branch works on a book's passage as on a PDF's, and the text
selected in a PDF or a book is what agents can see. A PDF opens at the width
of Card Detail, but at most 125 %, until the user zooms. See
[PDFs and books](specs/documents-and-books.md).

**Why.** People learn from material that is mostly PDF, and from hard books
that are often e-book files. On 2026-10-25 the card of a PDF was an empty
card with a glyph, and a book showed "Binary file" with nothing to open it.
The user asked for the card to show the first page, at a fixed size that is
not resized, with the cover hidden per card into the old grey, and for the
common e-book formats to be read once imported. A card that shows its cover
makes a canvas of sources readable at a glance, and one size keeps such a
canvas in order. The selected passage is what a learner asks an agent
about; until now the agent saw only which PDF was open.

**What was set aside.**
- The page's own shape for each card: a page of slides would make a wide
  card among tall ones, and hiding the cover would change the size. One
  3:4 shape holds the common pages and covers with a narrow margin.
- Filling the card with the cover: a book's cover lost the top and bottom
  of its title, and a page of slides most of the page.
- Covers in `.bh/cache/`: a cover is a picture of a file, made again from
  it at any time, and the workspace is the user's. The application's data
  folder holds it on the one computer that made it.
- foliate-js in the window to read covers: the window's Trusted Types
  forbid the HTML parsing it does, and a worker has no HTML parser. A small
  reader of BaseHalf's own reads only a cover's picture, title, and authors.
- The npm package named foliate-js: it is published by somebody other than
  its author and is a year behind. The reader takes the author's repository
  at a fixed commit, as its author asks.
- DjVu and CBR: no library for them is under a license BaseHalf takes.
- The PDF at the full width of Card Detail: 186 % on a wide window, a page
  in two screens.

**Consequences.**
- Revises D66: the card of a PDF no longer resizes, and a book's card does
  not either.
- Revises D57's record: selected text can be in a PDF or a book, with
  `first_page` and `last_page` or `chapter`. The skill becomes version 10
  (D78 made it 9 the same day).
- `appearance.yaml` holds `cover` for a document as it holds `background`
  for a note.
- foliate-js (MIT), with the zip.js (BSD-3-Clause) and fflate (MIT) it
  carries, is a dependency of the book reader.

## D82 — A delete on the canvas asks nothing, and undo brings back exactly what a step took (NEW, 2026-10-25)

> **Extended by D89 (2026-10-27).** Undo asks nothing either: Command+Z
> and Shift+Command+Z in an editor of text leave a step of the canvas, Card
> Detail's header, Files, or a service of BaseHalf to that place, and undo
> and redo what editors did, an edit across files among it, in every file,
> where VS Code asked.

**Decision.** A delete on the canvas, by a card's Delete, the selection
toolbar, or the Delete key, happens at once and asks nothing. Every step of
the canvas that deletes, makes, or changes files keeps what it takes away
in the workspace's kept versions (`.bh/cache/kept/`), whole and with the
card's place and card information, and undo puts it back exactly; redo
takes it again. What a window kept goes to the Trash when the window
closes. BaseHalf adds no undo history of its own: its steps are steps of
VS Code's. See [exact undo](specs/exact-undo.md).

**Why.** On 2026-10-25, after New Folder began to make folders at once
([D77](#d77--new-folder-makes-a-folder-at-once-and-the-canvas-has-no-new-file-new-2026-10-25)),
the user asked whether a delete still needed its dialog, and whether
BaseHalf should work as the web canvas apps do, since this concerned undo
too. The two canvas products BaseHalf follows delete a node at once, and
one undo puts it back where it was; both were tried that day. In BaseHalf,
the undo of a delete was not to be trusted: a file of 6 MB did not come
back at all, a folder came back empty while its files stayed in the Trash,
and a note lost its description and its place. Without a dialog, these
would be losses. The user chose the canvas apps' way and said that this is
a feature of the whole product, not of the trimming of videos then in
progress, which should change the video and be undone instead of saving a
new file.

**What was set aside.**
- Sending a delete to the Trash at once and undoing from a copy, as file
  managers do: the Trash would still hold what undo brought back, and a copy
  of a large folder takes time on a disk that cannot clone files.
- Removing only the dialog: an undo that loses a file is no undo.
- An undo history of BaseHalf's own beside VS Code's: two histories would
  answer Cmd+Z in two ways.
- Files in the sidebar, for now: its delete and its undo stay VS Code's.

**Consequences.**
- Revises the undo of New Folder of D77: undo takes the folder with what it
  holds, and redo puts its card back at its place.
- The dialog's checkbox that removed a deleted item from the upstream lists
  that named it goes with the dialog. Those entries stay broken until undo
  brings the item back, or until the user removes them.
- New Note's creation becomes a step of the canvas undo.
- The trimming of a video (D79, drafted on its own branch) changes the
  video in place through the kept versions instead of saving a new clip.
- Until its window closes, what was deleted is in the kept versions, not
  yet in the Trash.
- One line of VS Code's undo service changes: an undo went on through a
  group as if it came from no source, so the second element of a group of
  the canvas asked "Would you like to undo ...?". A delete or a Duplicate
  of files with drafts is such a group. A group now goes on with the source
  of the element it undid (marked `// BaseHalf:`).

## D83 — The agent skill is a link to BaseHalf's own copy, which follows each release, and its offer stays until it is answered (NEW, 2026-10-26)

**Decision.** Installing the agent skill puts a symbolic link named
`basehalf` into Claude Code's skill folder and into the location that Codex
and other agents share. Both point at BaseHalf's own copy,
`~/.basehalf/agent-skill/basehalf/`. Each release carries its skill text in
the application bundle, and BaseHalf writes it into its own copy when a
window starts or gains focus, never over a higher version. After the
install, BaseHalf changes nothing in the agents' folders unless the user
asks. A linked skill is installed, so there is no outdated skill and no
offer to update it any more. The offer is a notification that stays until
the user answers it, and while it is unanswered the status bar entry of the
selection says that agents cannot see the selection; a click on it shows the
offer again. See [agent skill](specs/agent-skill.md#keeping-it-current) and
[the selection agents can see](specs/selection-for-agents.md#what-the-window-shows).

**Why.** On 2026-10-25 the user asked why the entry of the selection had gone
from the status bar. Main's skill text had reached version 10 that day,
while the machine held version 8, and D57 shows the entry only with the
current skill. The offer to update had hidden itself after ten seconds. The
text had changed seven times since D57 (versions 3 to 10 in eleven days),
and each change took the entry and the record away from every user, without
a word, until they found the offer. Rewriting the copies in the agents'
folders at each release was proposed and set aside: those folders are
another program's settings, and the rules that the platforms use to tell
wanted software from unwanted ask that a program change nothing after its
installation beyond what it offered then, unless the user asks (Google's
Unwanted Software Policy), and count a reinstall without consent as unwanted
(Microsoft's criteria for unwanted software). A link is made once, with the
user's consent, at a moment when the offer says that BaseHalf keeps the
skill up to date; what changes afterwards is BaseHalf's own file. Claude
Code and Codex both document that they follow a linked skill folder. The
user asked that the offer stay instead of hiding after ten seconds, and
asked for a better way if there was one: the status bar entry keeps the
unanswered offer in view after the notification is closed.

**What was set aside.**
- Rewriting an outdated copy in the agents' folders at each release: see
  above. It would also overwrite a copy that the user edited.
- The agents' own plugin systems, a Claude Code marketplace and Codex
  plugins: their versions do not follow the user's BaseHalf, Claude Code
  does not update a third-party marketplace by itself, the two systems
  differ, and the other agents that read the shared location would be left
  out.
- A command-line installer that writes a skill into every agent's folder: it needs Node and a terminal.
- Linking into the application bundle: macOS may run an application from a
  temporary path, and a development build's bundle is somewhere else.
- Showing the entry's offer after Don't Ask Again: the user answered.

**Consequences.**
- Revises D57: the record and the entry need the skill installed (linked),
  not its current bytes, and without the skill the entry says so while the
  offer is unanswered, instead of showing nothing.
- Refines D43: BaseHalf's one write outside a workspace is still the skill,
  now its own copy and the two links made at install.
- Don't Ask Again is one answer for every version. Remove Agent Skill counts
  as one, and Install Agent Skill forgets it.
- A copy that an earlier release left in an agent's folder becomes the link
  when the user chooses Update, once. The product has not launched, so there
  is no other migration.
- Moving BaseHalf to the Trash leaves the links and the copy; Remove Agent
  Skill takes them away.
- A window cannot make links, so a service of the shared process does
  (`platform/basehalfFiles/`).

## D84 — A video, an image, or a sound is edited in Card Detail, and its original is kept (NEW, 2026-10-26)

> **Revised by D85 (2026-10-26).** There is no edit mode: Card Detail shows
> the editor at once, and each change is saved as it is made, one step of the
> canvas undo that puts back choices. Edit, Cancel, Done and its menu, Save as
> New, the editor's own undo, the sound button of the frame viewer, Trim, and
> Reset are gone; Revert is Revert to Original, in the line under the editor.
> The original, the edit record, and the formats stay as D84 has them.

**Decision.** Card Detail of a video, an image, or a sound has Edit in its
header. Edit shows the editor of its kind: the frame viewer of a video, with
a yellow frame around the part kept and a sound button to mute it; the crop
view of an image, with ratios, a quarter turn, a flip, and a dial that
straightens it; and the waveform of a sound, with Trim and Delete. Done writes
the edit into the file, which keeps its name, its card, and its connections,
and keeps the file as it was before its first edit as its original,
`original.<extension>`, with an edit record, `edit.yaml`, in its card
information. Edit on an edited file starts from the whole original with the
choices of its edit, so a trim can be widened again; Revert puts the original
back at any time; Save as New writes the edit into a new file beside it and
leaves the file as it was. Each of them is one step of the canvas undo. See
[editing media](specs/media-editing.md).

**Why.** On 2026-10-26 the user asked for the editing of D79 to follow a
phone's photo editor as closely as possible, for videos, and also for
cropping images and editing sounds: after a trim, the original was lost,
while the phone keeps it. D79 kept the video before a trim only for undo,
until the window closed. A phone's photo editor keeps the original of every
edit, shows it again with the earlier choices when the edit is opened again,
and reverts to it at any time; its crop tool crops to ratios, turns, flips,
and straightens; its voice recorder trims a recording or deletes a part of it;
and both can save an edit as a new item instead. The user asked that this be
built without asking back, after research.

**What was set aside.**
- Keeping the original only until the window closes, as D79 did: an edit
  could not be widened again or reverted later.
- Keeping the file as it is and storing only the choices, drawing the edit at
  every view, as a photo library does: the file is the card (D63), so Files,
  agents, and providers would see the original where the card shows the edit.
- Keeping originals only on the computer that made them (`.bh/cache/`, or the
  application's data folder): a clone or a second computer could not revert,
  and a lost computer would lose them. An original is card information and
  travels with the file, through git too; a workspace that keeps videos with
  git's large file storage keeps their originals there as well.
- Asking at every Done whether to save in place or as new, as the phone does
  for a video: Done saves in place, which can always be reverted, and Save as
  New is in Done's menu.
- A confirmation before Revert and before Cancel: Revert is a step of undo,
  and Cancel only forgets choices.
- Perspective correction, adjusting light and color, and filters, which the
  phone's editor also has: the user asked for trimming, cropping, and editing
  sound.
- Encoding an MP3 again to cut it: the window has no MP3 encoder, and copying
  its frames keeps it as it was.
- Sending an edited file's original to the Trash with the file, as an
  ordinary file beside it: a file put back from the Trash would come back
  without its edit, while a phone's photo library brings a deleted photo back
  with its edit and its original.
- Sending the original of a file that is not there to the Trash at the next
  open: a file that is away for now, on a git branch or in a folder being
  synced, would come back without its edit. BaseHalf cannot see when the
  Trash is emptied, so it waits 30 days, as the phone's library keeps what was
  deleted and as the system offers to empty the Trash.
- Sending what Done and Revert keep for undo to the Trash when the window
  closes, as D82 does with the versions of files changed in place: the Trash
  then showed `edit.yaml`, `original.mp4`, and copies of the video under
  BaseHalf's names, whose Put Back place was a folder that is gone.

**Consequences.**
- Revises D79: the trim bar is the frame viewer of the edit mode, Done takes
  the place of Trim, the original is kept until it is reverted, and
  `made.yaml` gets no `trimStart` or `trimEnd`.
- Restores D63's rule that what made a generated file never changes:
  `made.yaml` is written once, and the edit record says how the file was
  edited.
- Revises the non-goals of [generation cards](specs/generation-cards.md#non-goals)
  that excluded editing images and sounds: trimming, cropping, turning,
  flipping, straightening, and cutting sound are BaseHalf's edits.
- The steps of [exact undo](specs/exact-undo.md#changing-files-in-place) that
  change files in place can also create and remove files, so that one step
  writes a file, its original, and its record, or takes them away.
- A copy of an edited file copies its original and its record. A window
  cannot clone a file, so a service of the shared process does
  (`platform/basehalfFiles/`); on a disk that can clone, the copy takes no
  room.
- The card information that a delete to the Trash leaves in `.bh/mirror/`
  includes the edit record and the original, so that a file put back from the
  Trash can be reverted. An original whose file was gone at every open for 30
  days goes to the Trash beside where the file was, as `shot original.mp4`;
  the notes of since when are machine-local, in
  `.bh/cache/gone-originals.json`.
- What Done and Revert keep for undo is deleted for good when the window
  closes, also with the Trash on: the original holds what the Trash would.
- In edit mode, Escape cancels the edit before it closes Card Detail, and
  Command+Z undoes the editor's last change.
- The code of D79's `videoTrim/` becomes the feature folder `mediaEdit/`
  ([code organization](harness/code-organization.md)).
- Each sound keeps its format: BaseHalf cuts a WAV in its bytes, cuts an MP3
  at its frame edges and lays its reserve of bits out again, and decodes and
  encodes a FLAC itself, without loss, since the window's decoder gives
  samples that cannot be read back as the file's whole numbers. An M4A and an
  Ogg are encoded again by the window, in AAC and in Opus. A sound longer than
  30 minutes is not edited: it is decoded whole in memory.

## D85 — Editing media is direct: a change is saved as it is made, with no edit mode (NEW, 2026-10-26)

> **Revised by D120 (2026-11-04).** Revert to Original is a button of the header, and no
> line says what the edit is.

> **Revised by D96 (2026-10-27).** Card Detail opens to view the file, and
> **Edit** in its header shows the editor, which **Done** leaves. A change
> is still saved as it is made, and Done saves nothing. The rest of D85
> stands.
>
> **Revised by D99 (2026-10-28).** The file follows once the choices have
> rested for 0.3 s, not a second, since a trim copies instead of encoding.

**Decision.** Card Detail of a video, an image, or a sound shows its editor at
once: the player of a video with the frame viewer under it, the waveform of a
sound with Play under it, and the crop view of an image with its tools. Every
change is saved as it is made, a handle let go, a part cut out, a turn, a
flip, a ratio, an angle, a crop, and is one step of the canvas undo. There is
no Edit, Cancel, Done, Save as New, or Revert in the header: an edited file
has **Revert to Original** in the line under its editor. The editor shows a
change at once from the original; the file follows in the background, once
the choices have rested for a second, and when Card Detail or the window
closes. See [editing media](specs/media-editing.md#changes-save-themselves).
The same holds across BaseHalf: a change is the result
([architecture invariants](harness/architecture-invariants.md#product-shell)).

**Why.** On 2026-10-26, looking at the enlarged cards after D84, the user
found the editing redundant: on a phone, a trim dragged into place is saved,
while BaseHalf asked for Edit, then the change, then Done or a menu, with
Cancel, Close, and the menu beside it, two buttons more above a sound's
waveform, and a second undo inside the editor. The user saw it as a problem of
the whole product, not of the sound card. BaseHalf already saves notes and
places as they change, and D84 kept two ways back that make a confirmation
needless: undo of every step, and the original of every edited file. Counted
on D84: a trim took 3 actions, cutting a part out of a sound 5, cropping an
image to 16:9 4, and the editor of a sound had 8 buttons; now they take 1, 2,
and 2, and the editor of a sound has Play, Close, and a Delete that shows
only on a selected part.

**What was set aside.**
- Saving after every change by encoding the file at once: a video would be
  encoded again for every handle let go. The editors already draw the edit
  from the original, so the file waits until the choices rest, and a change
  made meanwhile is written after the write that runs.
- Undo by the kept versions of exact undo, as D84's Done did: undo puts back
  choices, and what BaseHalf wrote for the last choices of a file is kept
  until the window closes, so undo and redo put back the very bytes, at once.
- Keeping Save as New: Duplicate on the canvas, then a change, does the same
  in one way for every kind of card.
- Keeping the frame viewer's sound button, which saved a video without its
  sound: beside the player's own sound button, which only mutes the playing,
  one icon would have meant two things.
- A wheel over the picture that crops it, as D84's crop view did: without an
  edit mode, scrolling over an image would change the file. The wheel zooms
  the view.

**Consequences.**
- Revises D84: its edit mode, Done and its menu, Save as New, Cancel, the
  editor's own undo, Escape that cancels, the line of the last step, Trim, the
  sound button of the frame viewer, and Reset are gone; Revert is Revert to
  Original under the editor.
- [Layout controls](specs/layout-controls.md#card-detail): the header of
  Card Detail holds no control of editing.
- [Exact undo](specs/exact-undo.md): the changes of an edit are steps of the
  canvas undo that put back choices; they keep nothing in the kept versions,
  and Command+Z reaches them also in an editor.
- In Card Detail, the player of a video has no bar of its own for the time:
  the frame viewer is its timeline.
- A file BaseHalf cannot edit shows no editor, and nothing more: its image
  page or its player as before.

## D86 — A program in an Agent Area terminal reaches the edges of its pane (NEW, 2026-10-27)

**Decision.** An Agent Area terminal keeps no width for its scrollbar, which
lies over the rows, and keeps 2 px at each side of its grid, as the reference
terminal does by default. The space left around the grid, less than a cell's
width at the right and less than a row's height at the bottom, takes the
background of the nearest cell, as the reference terminal does when its
padding color is set to extend: always beside the rows, and above and under
them when the first or the last row has no cell in the default background and
no powerline glyph. See
[Agent Area terminal](specs/agent-area-terminal.md#the-grid-and-its-edges).

**Why.** On 2026-10-27 the user saw a long strip down the right side of the
Agent Area while a full-screen agent that paints its own background ran
there. The terminal counted its columns as VS Code's does, after keeping 14
px for a scrollbar, and it painted that space, the rest of a cell beside it,
and the rest of a row under the grid in the theme's terminal background: 17
px at the right and 13 px at the bottom of a pane 289 px wide, gray beside
the program's near black. VS Code 1.143.1 shows the same. In BaseHalf those
14 px served nothing: the scrollbar lies over the rows, and it never shows
for a program in the alternate buffer. Without them, what is left is less
than a cell at the right and a row at the bottom, and it still shows as a
line of another color at most sizes of the pane. The color of the nearest
cell closes it at every size and for every program, and a shell looks as
before, because its cells have the default background.

**What was set aside.**
- Only giving up the 14 px: the rest of a cell and of a row stay, up to a
  cell and 2 px at the right and a row and 2 px at the bottom.
- One color for all the edges, the program's most common one: a program with
  a side panel or a status line at an edge would get a wrong color along it.
- Wider cells, so that whole cells fill the pane: glyphs would no longer sit
  at the font's advance, and the rest of a row would stay.
- Centering the grid, as the reference terminal can: it splits the strip in
  two.
- The reference terminal's default, its background color, or a setting to
  choose it: that is the strip, only narrower, and wherever a program paints
  no background of its own the edges look as before.

**Consequences.**
- Refines D39 and D21: in the same pane, an Agent Area terminal has one or
  two columns more than VS Code's terminal at the default font size.
- While it shows over a shell's rows, the scrollbar lies over the last
  column.
- The edges read the grid's element and the terminal's current colors
  through xterm.js internals, which a test pins; without them the edges keep
  the theme's background.
- One line of a VS Code file changes: a terminal keeps no width for its
  scrollbar, in every terminal, since every terminal in BaseHalf is an Agent
  Area terminal.

## D87 — A pinch zooms a note in Card Detail, and its left margin shows its outline (NEW, 2026-10-27)

> **Revised by D105 (2026-10-31).** While the fingers move, a pinch draws the
> note's page as a picture of itself around the pointer, and the page is
> laid out once, when they rest, instead of in every frame. The rest of D87
> stands.
>
> **Revised by D109 (2026-11-01).** A pinch magnifies the note as a browser
> magnifies its page, from 100% to 500%, and nothing of it is laid out anew;
> a magnified note moves sideways too. The level is kept nowhere: a note
> shows at 100% when it opens. The outline stands.

**Decision.** In Card Detail, a pinch of the trackpad, or the wheel with the
zoom key or Ctrl held, zooms a note in its Rich and its Preview projection.
The note's page is laid out larger or smaller, from 50% to 300%, around the
line under the pointer, and the level is one for every note, kept for the
user's profile on this computer. The empty margin to the left of the note's
text shows nothing at rest. With the pointer in it, a column of short ticks
fades in, one for each heading, the heading being read brighter; over the
ticks, a panel lists the headings by name, and a click on a name scrolls the
note to it. See [zoom and outline of a note](specs/note-zoom-and-outline.md).

**Why.** On 2026-10-27 the user asked that the enlarged note take a pinch of
two fingers, and that the empty area to its left hold the navigation of a
picture they gave: a column of short ticks, one of them brighter,
"平常是隐藏的，鼠标放上去有导航". Measured that day, a pinch over a note in Card
Detail reached nothing: the browser hands a pinch to the window, not to the
page that draws the note, and nothing in the window took it. The same was
true over a PDF, whose viewer zooms only on a wheel turned with Ctrl inside
it. Card Detail draws a note in a column of at most 760 pixels, which leaves
209 pixels empty to its left in a Card Detail of 1130 pixels, and 61 with
the Agent Area open, while a long note showed none of its 42 headings
unless the user scrolled to each. The look and the timing follow the outline
of a document product measured the same day: ticks of 16 by 2 pixels, 14
pixels apart, the current one at 83% of the foreground and the others at
30%, a panel of names 232 pixels wide in 13-pixel type that opens at once
under the pointer, fading in and moving 10 pixels into place in 200 ms, and
goes the same way.

**What was set aside.**
- Ticks shown at rest, with the names under the pointer, as the document
  product shows them: the user asked that the navigation be hidden at rest.
  It is one rule of the stylesheet, should the user want the ticks always.
- A level for each note, as each PDF keeps its own: a PDF is pages of a set
  size, while a note is text that the projection lays out, as a book's is,
  and the text size of the book reader is one for every book.
- The PDF's range of 25% to 500%: at 25% the text of a note is 4 pixels
  high, and at 500% a line of a narrow Card Detail holds a few words.
- Drawing the page larger as a picture for the whole gesture, as a viewer of
  pages does, and laying it out when the fingers rest: the text is blurred
  meanwhile, and its lines break anew at the end. Laying the page out in
  every frame is exact, and fast enough for notes of ordinary length; the
  picture stands in only for the frames whose layout would take too long.
- Command with `=`, `-`, and `0` for the note: they zoom the whole window
  everywhere in BaseHalf, also over a PDF, and the same keys would mean two
  things.
- A click on a name that puts the caret into its heading: the outline is
  for reading, and moving the caret would change, unasked, where typing goes
  and what agents see as the selection.
- An outline in the Source projection: its editor is the base's code editor.
- An outline only where the margin is wide enough already: the user works
  with the sidebar and the Agent Area open on a display of 1440 points, where
  Card Detail is about 834 pixels wide and its 61 empty pixels are taken by
  the editor's handles of a block. Moving those handles, or laying the ticks
  over them, was set aside too: the handles are how a block is added and
  moved. The text column gives up the room instead.

**Consequences.**
- The Rich projection takes a pinch in the window and hands it to its page;
  Preview, drawn in the window, takes it itself. Both keep the level in
  `basehalf.noteZoom` of the profile's storage, never in the workspace.
- A pinch over a PDF zooms it with its zoom of D81, and a pinch over a book
  changes its text size by the steps of Larger Text and Smaller Text: the
  window takes the pinch over the frame of the page and hands it to the page
  that it names. A pinch over an image, a sound, or a video still does
  nothing until D85 has changed their pages.
- In Card Detail the Rich projection keeps 85 pixels at each side of its text
  for the outline at the edge and the editor's handles of a block beside the
  text: in a Card Detail of 834 pixels the text column is 664 pixels wide
  instead of 712, and the handles, cut off at the edge in a narrower one
  before, show whole.

## D88 — Cards let go on a folder go into it (NEW, 2026-10-27)

> **Revised by D92 (2026-10-27).** A folder that would take a drop shows it
> by growing a little and glowing yellow, not in the canvas's intent color,
> and a folder of the path shows the same yellow. While a folder takes the
> cards, nothing snaps them. The rest of D88 stands.

**Decision.** Where the pointer is when the button is let go decides. A card,
or a set, let go with the pointer over a folder's card goes into that
folder; let go over a folder of the path in the title bar, into that folder.
While a folder would take them, its card shows the canvas's intent color and
the dragged cards are half transparent. The whole drop is one step of undo,
drafts included. A name the folder holds is kept beside it: `plan.md` moves
in as `plan 2.md`. An item dragged from Files onto a folder's card moves into
it, and a file from outside the window is copied into it. Let go outside the
canvas anywhere else, the cards go back, and the canvas no longer moves while
the pointer is outside it. A gesture on the canvas is refused only when a
change touched what it acts on, so the drag right after a drop, or after a
rename anywhere else, works. See
[dropping into a folder](specs/canvas-drop-into-folder.md) and
[canvas card interaction continuity](specs/canvas-card-interaction-continuity.md#a-change-elsewhere-in-the-workspace).

**Why.** On 2026-10-27 the user asked that the logic and the look of dragging
into a folder be designed. Measured that day: a card dragged onto a folder's
card landed on top of it and nothing moved; moving a card into a folder took
Cut, opening the folder, and Paste; Files and the path in the title bar took
no card, and a drag towards them moved the view by 790 screen pixels and left
the card out of sight. A desktop file manager and a canvas editor both let
the point under the pointer decide where dragged things go, and the file
manager draws the dragged icons translucent so that the folder shows under
them. A drop is a move, and right after any move through the workbench the
next drag on the canvas went back to its place (3 of 3) and the first click
on empty canvas was lost (3 of 3): every gesture carried the generation of
the whole workspace's structure, and any newer one refused it.

**What was set aside.**
- Letting the dragged card's center decide, as an open-source canvas for
  media work does for its groups: a folder takes its items out of sight, so
  only letting go over it should mean it. A card placed beside a folder that
  covers part of it would vanish.
- Asking about a taken name, as a desktop file manager does: a delete on the
  canvas asks nothing ([D82](#d82--a-delete-on-the-canvas-asks-nothing-and-undo-brings-back-exactly-what-a-step-took-new-2026-10-25)),
  and undo gives the move back. Naming it as a copy, `plan copy.md`: the
  item was moved, not copied. A paste of cut items, the other move into a
  folder, now names it the same way as a drop.
- Opening the folder while the pointer rests on it during a drag, to drop at
  a point of its canvas: the drag would outlive the canvas it began on. A
  later step, if it is asked for.
- Dropping cards onto a folder in Files: Files is VS Code's tree, which takes
  its own drags. The folder's card and the path cover the way in and out.
- Keeping the check of every gesture on the whole workspace and drawing the
  canvas sooner after a move: the moment between the move and the drawing
  stays, and a drag in it still fails.

**Consequences.**
- Revises [canvas card placement](specs/canvas-card-placement.md#what-the-user-changes):
  a card let go on a folder's card is no longer saved on top of it, and a
  card let go outside the canvas goes back.
- Revises [canvas selection and arrangement](specs/canvas-selection-and-arrangement.md#moving-a-set):
  the canvas moves near its edge only while the pointer is inside it, for one
  card and for a set.
- The folder buttons of the path in the title bar take dropped cards
  ([the location in the title bar](specs/title-bar-location.md#a-drop));
  [D73](#d73--a-click-on-the-title-bars-location-opens-the-search-new-2026-10-24)
  is otherwise unchanged.
- [Exact undo](specs/exact-undo.md#what-the-canvas-made): an item that moves
  keeps both names; a copy is named as before.
- The rule of the canvas scene that a rename or a delete anywhere in the
  workspace ends every gesture that began before the canvas was drawn again
  is gone.

## D89 — A Note resizes while it is edited on its card, and an editor of text leaves the steps of other places to them (NEW, 2026-10-27)

**Decision.** A Note that is being edited on its card keeps its resize
targets, and they work as they do at rest. A press on one leaves the keyboard
in the editor: the editing, the caret, the selection, an input method's
composition, the scroll position, and the editor's own undo go on through the
resize. The size is saved after pointer-up as one step of the canvas undo,
which Command+Z reaches once the keyboard is out of the editor. See
[canvas card resize, "While a Note is edited"](specs/canvas-card-resize.md#while-a-note-is-edited).

Command+Z and Shift+Command+Z in an editor of text, the editor of a note on
its card and the editors of Card Detail, undo and redo what was done in
editors. A step made outside them, by the canvas, Files, Card Detail's
header, or a service of BaseHalf, is left to that place: when it is the
file's next step, the keys do nothing there and nothing asks. A step that an
editor's own command made across files, such as a rename of a symbol or of a
heading across notes, is undone and redone from the editor in every file it
changed, and nothing asks. VS Code tells the two apart by the source of the
step: a place with an undo of its own pushes its steps with one, an editor's
commands push theirs without. See
[exact undo, "Undo in an editor of text"](specs/exact-undo.md#undo-in-an-editor-of-text).

**Why.** On 2026-10-27 the user found that a Note, once double-clicked to be
edited on its card, could not be resized any more, and asked that it could
("Note 节点双击进入卡片上的编辑时，没有办法改变卡片大小了。我们是不是也应该允许改变卡片大小？").
A note grows while it is written, and a card that is too small for its text
is found while typing. Making it larger took three steps and lost the place
of the typing: a click on the canvas to end the editing, the resize, and a
double click to edit again, which put the caret at that double click. Now it
is one drag, and the typing goes on where it was. The targets had been taken
away while editing so that structural chrome never lay over the text, but at
rest they paint nothing, and a corner's indicator shows only under the
pointer or while that corner resizes, so keeping them puts nothing over the
text.

Testing the resize found the question of the system "Would you like to undo
'Move or resize canvas cards'?" in the note's editor, and the editor waited
for an answer until the window could not close. The same question came, on
main as well, after a rename of a note on the canvas, typing in it, and
Command+Z past the typing ("Would you like to undo 'Rename Groceries.md to
Shopping.md'?"). VS Code asks when the undo of a file in an editor reaches a
step that another place made, and D82 says that nothing asks. The steps of
D82's kept versions and the connections of notes already stay out of the
history of a file the user edits; the renames and moves that VS Code's file
edits make, and the connections of files that are no notes, do not. So the
rule is kept in VS Code's undo, which knows how each step was made: an undo
from an editor leaves a step that a place with an undo of its own made. The
same undo asked whether to undo an edit across files that an editor's own
command made "across all files"; it now takes it back in every file.

**What was set aside.**
- Ending the editing when a resize begins and beginning it again after: the
  caret, the selection, a composition, and the editor's undo would not
  survive the close.
- One undo for the text and the size together: the keyboard in an editor of
  text undoes its text everywhere in BaseHalf
  ([exact undo](specs/exact-undo.md#undo-while-card-detail-is-open)), and the
  canvas undo holds the sizes and places of every card.
- Showing the corners' indicators all the time while editing, to say that
  the card resizes: they would lie over the corners of the text, and a corner
  shows its indicator under the pointer as at rest.
- Undoing a step of another place from the editor without asking: Command+Z
  in a new note's editor would then delete the note it is typed in, and in a
  renamed note's editor rename the file under the editor.
- Keeping every step out of the histories of the files it names, as the kept
  versions do: the renames and moves that VS Code's file edits make name
  their files, and the editor would still ask about the steps of Files.
- Leaving to other places every step over several files, as a first build
  on 2026-10-27 did: a rename of a symbol, or of a heading across notes,
  made in the editor, could then be undone neither there nor anywhere else,
  while main undid it after a question.
- Telling the steps apart by their codes, or by a mark that BaseHalf puts on
  its own: the moves and renames of VS Code's file edits carry the codes of
  Files, and the source of a step is what VS Code itself asks by.

**Consequences.**
- Revises [canvas card resize, "Which cards resize"](specs/canvas-card-resize.md#which-cards-resize),
  where a Note being edited had no resize controls since 2026-10-09.
- The step of a move or a resize is no part of the undo of the cards' files,
  only of the layout. It had been part of both since the canvas first had
  undo; in the window, Command+Z in the editor right after typing and a resize
  reached it, asked "Would you like to undo 'Move or resize canvas cards'?",
  and the editor waited for the answer. Text typed after a resize no longer
  keeps the canvas from undoing it either.
- Extends D82 to undo in the editors of text, with two changes to VS Code's
  undo service, marked BaseHalf: an undo or a redo by resource, which is an
  editor's, leaves an element of a source, and the undo of an element that
  can be split takes it back in every file without asking.
- The connection handles of a Note being edited stay hidden
  ([canvas connection handles](specs/canvas-connection-handles.md#scope)).

## D90 — An image card's panel shows what image models take (NEW, 2026-10-27)

> **Revised by D91 (2026-10-27).** Each kind has a panel of its own. An image
> card's has no input row until it has an input, its two buttons are at the
> start of its footer, and its count goes from 1 to as many as its model
> makes. The rest of D90 stands.

**Decision.** The panel under an image card keeps what every generation card
has, the input row with its two buttons, the prompt and its mentions, the
model, the settings, and Generate, and drops what came with the video's
panel: an image card names no mode, since every image model makes its image
from references or from the prompt alone; its count of images is a row of
buttons from 1 to 4 instead of a slider of up to 15; and its reference menu
and Import File… offer only the kinds of input an image model uses, images
and notes. The model button's tooltip goes when the model changes under the
pointer. Video and audio cards keep their panels: the models of each of those
kinds differ in their modes, and a song's count was buttons already. See
[generation cards](specs/generation-cards.md#settings).

**Why.** On 2026-10-27 the user found the image generation component odd: it
does not need to be as complex as the video one. Seen in a development window
with the catalog's 37 image models: each has exactly one mode, References, so
the settings of every image card began with "References", under "Add images
as references" in the row above and for a picture made from the prompt alone
too; a generated image's panel said "References · Adaptive · 2K · Images 4"
under "Image 1 of 4". The count of 17 of them was a slider of 230 px for 1 to
15 images, about 16 px a step, drawn as a video's Duration is, so choosing 4
meant finding the fourth of fifteen steps; it is one click now. The reference
menu offered Videos and Audio, dimmed, on every image card, since no image
model takes either, and Import File… offered videos and sounds that it then
refused. The two canvas products for media work that BaseHalf follows name
no mode on an image node, offer 1, 2, or 4 images, and sum an image's
settings up as its ratio and resolution, while their video nodes begin with
the mode. A tooltip "Choose a model to generate." stayed on the model button
after a model was chosen from its menu.

**What was set aside.**
- Naming the mode only for a model that has more than one: it would also take
  the mode from the 28 video models and the 15 audio models that have one,
  where it says something, that a video model starts from frames and not from
  references, and what an audio model makes, speech or sound effects. The
  kind decides instead: a kind whose models all have the same one mode names
  none.
- Hiding an image card's input row until it has an input: its two buttons are
  where D71 put adding an input, on every card.
- Counts of 1, 2, and 4 alone, as the two products offer: 3 is as good a count,
  and BaseHalf draws a number of so few steps as all of its buttons.
- The count beside Generate, as one of the products has it: a card's settings
  are one popover for every kind.
- Larger counts in the panel: more than four images from one click is rare,
  each is paid for, and each is a card of the row. An agent may still ask for
  as many as a model makes, and the panel then shows that count as a button
  of its own.

**Consequences.**
- Revises D64, an image made with "the same panel": the panel without what
  image models do not take. D71's two buttons and D74's mentions stay.
- [Generation cards](specs/generation-cards.md): the summary, the panel of a
  card with its file, and the reason an input is not used name the mode only
  for a kind whose models differ in it; a count is buttons from 1 to 4, and
  the model menu says "Up to 4 images"; the reference menu and Import File…
  offer the kinds the card's kind takes; the model button's tooltip.
- The same rule takes Videos from an audio card's reference menu and its
  Import File…, since no audio model takes a video; nothing else of an audio
  card changes.
- The catalog, the parameters, what is sent, and what `generation.yaml` and
  `made.yaml` store are unchanged: an image card's mode is still `reference`,
  and `basehalf --list-capabilities` still gives agents each model's count.

## D91 — Each kind of generation card has a panel of its own (NEW, 2026-10-27)

> **Revised by D106 (2026-10-31).** Every kind's footer begins with the two
> buttons that add an input and ends with the settings button, the model
> button, and Generate, so the buttons of a video and an audio card are in
> their footers too. Each kind still places its parts in a module of its own.

**Decision.** The panel under an image, a video, and an audio draft is its
kind's own. The three are made of the same parts, the input row, the two
buttons that add an input, the prompt with its mentions, the reason line,
the model, the voice, the settings, and Generate, which keep one set of rules
wherever a kind places them, and they show what one presentation of the
card's generation information, inputs, and catalog says. What a kind's panel
shows of the parts, and where, is that kind's, in a module of its own, so
that a change to one kind's panel changes no other. The one mechanism under
the panels stays as it is: a generated file is its card (D63), its
connections are its inputs (D68), and `check` answers the limits (D70). An
image card's panel:

- has no input row until the card has an input, and then a row of its tiles
  alone: with nothing connected it is its prompt and its footer, 132 px tall
  where it was 188 px;
- has its two buttons, Pick on Canvas and Import File…, at the start of its
  footer, before the model, where they stay when the row comes;
- offers a count from 1 to as many as the model makes, a button for each
  number, in one row up to six and in rows of five beyond six.

The panels of video and audio cards keep what they showed. See
[generation cards](specs/generation-cards.md#the-panel-of-each-kind).

**Why.** On 2026-10-27 the user was asked whether the image panel's empty
"Add images as references" row should show only once there is a reference,
for every kind. They answered that the panels should be decoupled, since one
of them cannot govern every card, and that this is why the image card had a
design it did not need. In the code, one module drew all three kinds, and
what a kind did not use was switched off by conditions on the kind: hiding
the empty row of an image card alone meant one more condition in the module
that every kind shares, and hiding it for all would also have taken a new
video card's empty Start and End frames. The generality the user asks for is
in the mechanism, the one way images, videos, and sounds are made, kept,
and sent, not in one surface for every kind. Of the count, which D90 ended
at 4 while models make up to 15, the user said it can follow the model and
be solved with the panels: Seedream 5.0 Lite makes up to 15 images in one
generation, GPT Image and Grok Imagine Image 10, Kling Image and MiniMax
Image-01 9, and Qwen-Image 6, and only an agent could ask for more than 4.

**What was set aside.**
- One panel with switches per kind, as before: it is what made the image
  card carry what the video card's row needs.
- A panel per kind that copies the parts it shares: the prompt, the menus,
  Pick on Canvas, `check`, and Generate would come to work differently for
  each kind, while what is sent must follow one set of rules.
- Hiding the empty row for every kind: a new video card's empty frames say
  how a video can start, and an audio card's row says what its models take.
- The image card's two buttons at the panel's top right with no row under
  them, beside the prompt's first line: the prompt would lose their width on
  that line, and the buttons would move when the first input brings the row.
- The two buttons at the right end of the footer, beside Generate: a box
  where text is written keeps its attachments at the start of its footer,
  and Generate stays alone at the end.
- A slider or a field for a larger count: a slider of 15 steps had 16 px a
  step (D90), and a field needs typing, while a button for each number is one
  click and shows how far the model goes.
- Counts of 1, 2, and 4 alone, as the two canvas products for media work
  offer them: the user asked that the count follow the model.

**Consequences.**
- Revises D90: an image card's count goes as far as its model makes, and its
  model menu says "Up to 15 images" for a model that makes 15. That an image
  card names no mode, and its reference menu of images and notes, stand.
- Revises D71 for image cards: their two buttons are at the start of the
  footer.
- [Generation cards](specs/generation-cards.md): the parts of the panel and
  the panel of each kind, the count, the place of Pick on Canvas, criteria 69
  and 92, and criteria 95 to 97.
- Nothing that is stored or sent changes, and agents ask for a count as
  before.

## D92 — A folder that would take a drop grows and glows yellow (NEW, 2026-10-27)

**Decision.** While what is dragged, cards of the canvas, items from Files,
or files from outside the window, would go into a folder's card, that card
grows to 108 percent of its size around its middle in 150 ms, its border
turns yellow, a ring and a soft glow of the yellow lie around it, and a light
tint of the yellow lies over its face. No words are drawn. It goes back when
the pointer leaves it or the drag ends. The yellow is the gold of a folder's
glyph made bright. A folder of the path in the title bar that takes the
cards shows the same yellow around its name, without growing. The folder
takes the drop over all of its card as it is drawn, so letting go on its
grown edge still drops into it. With reduced motion it does not grow; with
forced colors it gets an outline in the system's highlight color. While a
folder takes the cards, nothing snaps them and no snap guides are drawn: they
keep the place snapping gave them at the last move and from there follow the
pointer exactly, and when the folder lets go of them snapping goes on from
where they are, so they never jump. See
[dropping into a folder](specs/canvas-drop-into-folder.md#while-dragging).

**Why.** On 2026-10-27 the user described the look they want: dragged onto a
folder's card, the folder's card can grow, and a yellow shadow area appears
that shows it can take the file and make it a file in the folder, with no
text. Measured that day on D88's look, at a zoom of 93 percent: a held note
covered most of the folder's card (a note's card is 300 by 220 canvas
pixels, a folder's 248 by 188), so the folder showed that it would take the
note only at the edges the note left free, with a ring and a tint of the
canvas's intent blue, the blue of a connection that would be made, and it
kept its size. Tried in the window at 106 and 110 percent with the same glow:
both showed in the edges a held note leaves free; at 110 percent the caption
moved far enough to draw the eye away from the note being aimed. With the
look built, a note held over the middle of a folder's card still snapped to
it: the guides of the folder's middle crossed the glow, and the note stayed
put while the pointer moved up to 5 screen pixels, though the cards were
going into the folder and their place no longer mattered.

**What was set aside.**
- Words such as "Move into drafts": the user asked for none, and the card
  under the pointer is the place the words would name.
- A growth as large as a magnified icon's, a third or more: in the plain
  grid a note stands 40 canvas pixels beside a folder's card, and it would be
  covered.
- Keeping the intent blue: on the canvas it says that a connection would be
  made, and the user asked for yellow, the color of a folder.
- Growing a folder of the path: the path is a row of names, and a grown name
  would cover the names beside it.
- Taking the drop only over the folder's place, as before: on the grown edge
  the folder would then shrink under the pointer, and a card let go there
  would stay beside the folder that showed it would take it.
- Drawing the folder over the dragged cards: the dragged cards are what the
  user holds, and they stay half transparent over it as D88 has them.
- Putting the cards back under the pointer when a folder takes them, or
  when it lets go of them: what snapping had moved them by, up to 5 screen
  pixels, would then show as a jump in that frame.

**Consequences.**
- Revises D88's look: the canvas's intent color on a taking folder's card,
  and the focus color on a folder of the path, give way to the yellow.
- [Dropping into a folder](specs/canvas-drop-into-folder.md): the goals,
  which folder takes them (the grown card), what shows while dragging, and
  criteria 1, 4, 11, and 12; [the location in the title bar](specs/title-bar-location.md#a-drop),
  requirement 11; [canvas selection and arrangement](specs/canvas-selection-and-arrangement.md#moving-a-set),
  Snap to Cards for a moved set.
- The canvas's stylesheet has the yellow as a color of its own,
  `--bh-card-folder-drop`, beside the folder's other colors; the title bar's
  rule names the same yellow.

## D93 — A pinch zooms the picture of an image or a video in Card Detail, and spreads out the time of a video or a sound (NEW, 2026-10-27)

> **Revised by D96 (2026-10-27).** The wheel and a two-finger swipe move a
> zoomed picture, as on the canvas, and only a pinch or the zoom key zooms
> it. The picture of a video grows past its player over Card Detail, as a
> browser zooms its page, up to 5 times as it fits or twice its pixels when
> that is more. The time of the frame viewer and of the waveform spreads
> out while they are edited. The rest of D93 stands.

**Decision.** In Card Detail a pinch of the trackpad zooms what is under the
fingers. Over the picture of a video, it and the wheel zoom the picture as
the crop view zooms an image (D85): around the pointer, from as it fits to
twice its pixels; while it is zoomed in, a drag moves it and a click still
plays and pauses it. The page of an image that BaseHalf cannot edit, a GIF,
an AVIF, a BMP, or an SVG, zooms with a pinch, and with the wheel and the
zoom key, as its − and + do, around the pointer, as a PDF's page does (D87).
Over the frame viewer of a video and the waveform of a sound, a pinch spreads
their time out around the pointer, down to half a second; the wheel then
moves it along, a handle dragged past an edge carries it with it, and it
follows the playhead while the video or the sound plays. Elsewhere a pinch
does nothing, and none zooms the window or the canvas. See
[editing media](specs/media-editing.md#zooming-the-picture-and-the-time).

**Why.** On 2026-10-27 the user had the pinch added to Card Detail of a note
(D87), and agreed to it over images, videos, and sounds once D85 had rebuilt
their Card Detail. Measured that day in a development window with a pinch
made through the browser's protocol (25 wheel events with Ctrl held, a scale
of 1.6): over the crop view of a PNG of 2048 × 2048 the picture grew from 663
to 1,061 pixels, as D85 built it; over a generated video of 854 × 480, over
its frame viewer, and over the waveform of a WAV nothing changed, since none
of them took the events; over a GIF the window handed the pinch on to its
page, which did nothing with it. The window and the canvas kept their zoom in
every case. A phone's photos zoom a video that plays with a pinch as they
zoom a photo. A phone's voice recorder, which the editor of a sound follows
(D84), zooms its waveform with a pinch "for more precise editing", and editors
of video zoom their timeline with one.

**What was set aside.**
- A pinch that zooms only the picture, and leaves the time alone: the voice
  recorder and the editors zoom their time, and a stretch of a long sound to
  cut out is hard to select at the whole length, where a bar of the waveform
  holds a second of a song of four minutes. Holding a handle still keeps its
  spread for a handle's precision.
- The wheel scrolling a zoomed video, and zooming only with a pinch or the
  zoom key, as a page does: the picture fits Card Detail, so there is nothing
  to scroll, and the crop view zooms with the wheel.
- A double click that shows the video as it fits, as on an image: a double
  click on the player fills the screen (generation cards, "The player").
- Zooming beyond twice the pixels of the picture: what is drawn larger shows
  no more of it; the limit is the crop view's.
- The page of an image that BaseHalf cannot edit made to work as the crop view
  does, the wheel zooming it and a drag moving it: a change of that page
  beyond the pinch, for formats that few generated images have.
- A view of the whole length beside a spread-out stretch, as some editors
  have: a thin bar shows where the stretch lies while it changes, as
  BaseHalf's scrollbars show, and pinching in shows the whole.

**Consequences.**
- [Editing media](specs/media-editing.md): "Zooming the picture and the
  time", the hold's release, and criteria 16 to 19;
  [generation cards](specs/generation-cards.md#the-player) points to it from
  Card Detail's player, and [zoom and outline of a note](specs/note-zoom-and-outline.md)
  from L5.
- The crop view and the player of a video share one computation of a zoom's
  factor, its largest zoom, the point under the pointer, and the edges; the
  frame viewer and the waveform share the spreading out of their time.
- Nothing is stored: a zoom is the view's, and goes when Card Detail closes.

## D94 — The region of a provider is the user's choice, and the other region is easy to find (NEW, 2026-10-27)

**Decision.** A provider's region stays the user's choice, and the region
the catalog lists first stays chosen until the user picks another: China, for
ByteDance, Kling, Alibaba, MiniMax, and Vidu. BaseHalf makes the other region
easy to find where it matters. On the Providers page, the region's hint says
that each region has its own console, keys, and models, and asks for the
region the user's key comes from; the link to the console of the region
chosen follows the choice, before the credential fields, so that both are in
view without scrolling and choosing International changes the link at once.
When such a provider refuses the credentials at its region's own address, for
a generation or for the list of a speech model's voices, the message names
the region the request went to and the other one, and says to choose that
region in Providers. Nothing is asked, and nothing changes by itself. See
[providers, Choosing a region](specs/providers.md#choosing-a-region).

**Why.** On 2026-10-27 the user was told that these five providers still
start in their China region although BaseHalf is not planned for mainland
China for now, with the recommendation to start them in International. The
user asked whether the region is not the user's own choice, why there is a
default at all, and whether Set Up opens China's settings; China first was
acceptable to them, as long as the design makes International easy to find.
A window at 1440 × 900 points showed where it was not. Set Up opened the
provider with China chosen and International one button beside it, under the
hint "The region sets where requests go and which models are offered.",
which says nothing of keys. The link to the console, where a key is made, was
the last part of the page, under the endpoint, out of view without scrolling
for all five. A key made in the International console and pasted while China
is chosen is refused at the first generation, since nothing is checked when
it is saved, and the card said only "The provider refused the credentials:"
and the provider's words, which name no region.

**What was set aside.**
- International chosen first, the recommendation: the user keeps China
  first.
- No region chosen until the user picks one: a provider would be set up
  without an address, and Set Up would ask a question before the key.
- Telling the region from the key by trying it in each region: the key would
  go to a region the user did not choose.
- Switching the region by itself after a refusal: the user's choice would
  change without the user.
- A console link for each region at once: opening the International console
  would not choose International, and a key made there would still go to
  China.
- An action that opens Providers on a card whose credentials were refused: a
  failed card has no action for any failure, and its model menu already ends
  with Providers…, which opens Providers at the card's provider.

**Consequences.**
- [Providers](specs/providers.md#credentials-regions-and-endpoints): the
  region, the console link, the credentials, and the endpoint, in this order;
  the region's hint; and the words of credentials refused in a region.
- [Generation cards](specs/generation-cards.md#ending-without-its-files): a
  generation refused for its credentials in a region says so.
- The catalog, the regions and their order, the stored settings, and what is
  sent are unchanged.

## D95 — BaseHalf is for anyone who thinks with AI on a canvas, not one kind of user (NEW, 2026-10-27)

**Decision.** BaseHalf has no single main user. It is for anyone whose
thinking and an AI's flow on one canvas: someone learning a field (D16),
someone making images, video, and sound with AI models (D58, D63, D64, D78),
someone who thinks in maps, for whom notes made small with their connections
are a mind map, and someone reviewing code on a canvas. The affordances stay
generic, as D16 already said: no surface is shaped for one of these alone,
and a feature made for one is also judged by what it does for the others.

**Why.** Generation cards had become a large part of the product while D16
still named learners as the primary user, so on 2026-10-22 the user was asked
whether professional creators of AI media and small studios should take that
place, with a recommendation that they should. On 2026-10-27 the user
answered that BaseHalf has many learning uses and that creators of AI media
are not the only ones who can use it: learners can too; a note made very
small on the canvas becomes a mind map; the canvas can also become a tool for
reviewing code; what BaseHalf is mainly about is the AI's and the user's
thinking flowing on the canvas, a broad use.

**What was set aside.**
- Creators of AI media and small studios as the main user, the
  recommendation of 2026-10-22: it would weigh every choice by paid
  generation, while the same canvas serves learning, maps, and review.
- An edition or a mode for each audience: one canvas and one set of
  affordances serve all of them.

**Consequences.**
- Revises D16: learners are among the people BaseHalf is for, not its
  primary user. D17 stays: compound thinking is the product form.
- Nothing in the window changes.

## D96 — Media in Card Detail opens to view it, Edit edits it, and its gestures are the canvas's (NEW, 2026-10-27)

> **Revised by D97 (2026-10-28).** While an image is edited, a pinch zooms
> its picture under the crop frame, which changes the part kept, and a
> two-finger swipe moves the picture under it; Edit takes a zoom of the view
> back to as it fits, in a glide. The rest of D96 stands.
>
> **Revised by D102 (2026-10-28).** A video is viewed as large as fits, with
> its player's own position slider and no frame viewer, and Edit and Done
> glide its picture to make room for the edit bar and to give it back.
> Images and sounds keep their place.

**Decision.** Card Detail of a video, an image, or a sound opens to look at
the file, as a phone's photo library and voice recorder show what they hold:
the picture of an image, the player of a video with its timeline under it,
and the waveform of a sound with Play, each as the file is, with nothing of
editing on it. **Edit**, in the header's right group before Close, shows the
editor in place: the crop frame and the tools, the yellow frame and the
handles of the frame viewer over the whole original, and the handles, the
trims, and the selection of the waveform, with the line under them. Edit
becomes **Done**, which goes back to viewing, as Escape does. A change is
still saved as it is made (D85): Edit and Done change nothing of the file,
and nothing waits for Done. The picture keeps its place and size, in every
frame, when the editor comes and goes: the room of the tools under it is
kept while viewing. In Card Detail the gestures are the canvas's: a
two-finger swipe and the mouse wheel move a zoomed picture, and a pinch, or
the wheel with the zoom key, zooms it; the wheel alone never zooms. A pinch
zooms the place under the fingers as a browser zooms its page: the picture
of an image or a video grows past its own box over Card Detail's media area,
up to 5 times as it fits, or twice its own pixels when that is more, while
Card Detail's controls keep their size. See
[editing media](specs/media-editing.md#editing-in-card-detail).

**Why.** On 2026-10-27, after D85 and D93, the user set a phone's photo
editor as the reference for editing in BaseHalf, and named three problems.
Opening an image went into editing at once: its crop frame showed as soon as
the pointer was over the picture, and its tools stood under it; the user
asked for an Edit button that editing starts with, as on the phone. A
two-finger swipe zoomed the picture, since a trackpad sends it as the wheel,
which D85 and D93 had zoom it, and a zoomed picture moved only by a drag,
which the user's three-finger drag made: the canvas does the opposite, so the
same fingers did two things on one screen. And a pinch over a video zoomed
it inside its player, whose box cut it, while the user expected the place
under the fingers to grow as a browser's page does. This morning the user
had complained that D84's Edit made the video jump up and flash; so Edit
here changes nothing of the picture's place.

**What was set aside.**
- Saving on Done and a Cancel, as the phone's editor has: changes save
  themselves (D85), and undo and Revert to Original are the ways back. The
  user asked to change how editing starts, not how it saves.
- Edit under the picture, where the tools appear: the header holds the
  card's views and Close, Edit and Done stand in one place, and they take no
  room from the picture.
- The player's own time bar while viewing a video, and the frame viewer only
  while editing: the picture would move to make room for the viewer, as it
  did in D84. Viewing keeps the viewer as the video's timeline, showing the
  file as it is.
- Showing the whole picture again when Edit is pressed, as the phone does:
  it would move a zoomed picture.
- A pinch that crops in editing, as the phone's crop tool does: a pinch never
  changes the file, while viewing or editing.
- The tools and the player's controls zooming with the picture, as a page's
  do: they are Card Detail's, as a browser's toolbar is.
- Twice the picture's pixels as the limit of a zoom (D93): a video of 480
  lines that fits larger than its pixels could hardly zoom.
- Spreading out the time of the timeline or the waveform while viewing:
  that is for precise editing (D93).

**Consequences.**
- Revises D85: Card Detail opens to view, Edit shows the editor, and the
  header holds Edit or Done; the line under the editor shows the edit and
  Revert to Original only while editing. The invariant "a change is the
  result" keeps no Save, Apply, or Cancel; editing a media file starts with
  Edit, and its Done only goes back
  ([architecture invariants](harness/architecture-invariants.md#product-shell)).
- Revises D93: the wheel moves a zoomed picture; a pinch zooms the picture of
  a video over Card Detail, past its player; the limit of a zoom; the time
  spreads out only while editing.
- [Layout controls](specs/layout-controls.md#card-detail): Edit and Done in
  the header. [Opening and closing Card Detail](specs/card-detail-opening.md#the-keyboard):
  Escape leaves editing before it closes Card Detail.
- While viewing, Play plays the file through once, and the player counts its
  time from the start of the part an edit keeps.
- The undo of an edit, the file, its record, and its original are unchanged.

## D97 — A crop is taken back by pushing its frame to the edge, and a pinch while cropping zooms the picture under the frame (NEW, 2026-10-28)

**Decision.** The crop of an image works as a phone's photo editor and the
photo app of the desktop do.
- **The rest of the original stays in sight.** While editing, it shows dimmed
  around the crop frame, also at rest, so what a crop left out is never
  hidden.
- **Pushing toward the edge takes the picture back.**
  - A corner or a side dragged into the margin of 24 px inside the view's
    edge, or past it, stops at the margin's inner edge, and the picture
    follows.
  - It moves and grows smaller around the opposite corner or side, which
    keeps its place on screen, faster the deeper the pointer is.
  - It goes on until the picture's own edge is in reach, or the whole picture
    fits, so one drag takes back what a crop cut.
- **Letting go waits.** The frame stays where it was let go for 1 s, then the
  frame and the picture glide in 200 ms to rest, the part kept as large as
  fits at the middle of the view.
- **The gestures while cropping.**
  - A pinch, or the wheel with the zoom key, zooms the picture under the frame
    around the pointer. The frame keeps its place and size, and the part kept
    grows smaller as the picture grows and larger as it shrinks, as far as the
    picture holds.
  - A two-finger swipe and the wheel move the picture under the frame, as a
    drag inside it does.
  - Each pinch and each swipe is one change, "Crop still.png", once it rests.
- **Edit takes a zoom of the view back** to the picture as it fits, in a glide
  of 200 ms.
- **Viewing does not change.** A pinch zooms the view as a browser zooms its
  page (D96).

See [editing media, Cropping an image](specs/media-editing.md#cropping-an-image).

**Why.** On 2026-10-28, after D96, the user named three problems with an
image:
- a crop could not be taken back to the original's size;
- pushing a crop's edge back toward the edge did not move and shrink the
  picture, as the phone's editor does;
- a pinch while editing did not zoom.

The user set the photo app of the desktop as the reference, since it works as
the phone does. Measured in a development window on a picture of
2400 × 1600:
- After a crop to 1320 × 880 and its glide, the picture was zoomed from 0.41
  to 0.75 screen pixels for each of its pixels, and the rest of the original
  lay outside the view, painted over.
- A drag of a corner kept the scale it started with. Even the window's corner
  took the part back only to 1823 × 1015, and the frame's corner went outside
  the view.
- A pinch out at rest changed nothing, since the view zooms only above as it
  fits. A pinch in zoomed the view and hid the frame (D96).

What the references do:
- The photo app recenters and resizes the photo once a handle is let go.
- It takes back more of the photo when a handle is pushed "against the edge
  of the window", and resizes and recenters "after a second".
- It zooms the photo in and out with a two-finger pinch while cropping, and a
  drag in the middle moves the photo under a crop of the same size.
- The phone's crop is changed by dragging the corners or by pinching the
  photo, and the corner or side opposite the one dragged stays put.

**What was set aside.**
- Taking a crop back only with Revert to Original: that takes back every
  choice, the turn and the angle too.
- A wider margin around the frame at rest, to give the pointer room: the part
  kept would show smaller, and the window's edge would still bound one drag.
- Following at the window's edge instead of the view's: the pointer would
  leave the picture first. The 24 px of the frame's rest are where a handle
  reaches the view's edge.
- Showing the rest of the original only while dragging (D85): a crop then
  looks final, and nothing shows that there is more to take back.
- The view's zoom while an image is edited (D96): a pinch can mean one thing,
  and in a crop tool it is the crop's, in both references. The view's zoom
  stays for viewing, and for a video while editing.
- Gliding at once on letting go (D85): a handle let go and taken again moved
  under the pointer, and the reference waits.
- A double click that zooms while editing: it zoomed the view. A double click
  while editing does nothing.
- Option-dragging a corner to move all four, and Shift with a side, as the
  photo app has them: more than the plain crop the user asked for, with no
  adjustments beyond it.

**Consequences.**
- Revises D96: Edit shows an image's whole picture as it fits, gliding from a
  zoom of the view; a pinch while cropping changes the crop; a double click
  while editing does nothing.
- Revises D85's crop view: the rest of the original shows dimmed while
  editing, and letting go waits 1 s before the glide.
- A handle pushed toward the edge of an editor in Card Detail follows one
  rule: what it edits comes to it, faster the deeper the pointer is in the
  view's margin of 24 px or past it, until the end is in reach. For the crop,
  the picture moves and shrinks. For the frame viewer and the waveform, the
  spread-out stretch moves along (D93).
- The edit record, what is written, and the undo are unchanged. A pinch and a
  swipe while cropping are steps named as a drag of the frame is.

## D98 — A video's controls float over its picture and darken nothing else, and a trim follows a handle held against its edge (NEW, 2026-10-28)

**Decision.** The controls of a video's player, on a card and in Card Detail,
float over the picture as a photo app's player has them. The bar lies 8 px
inside the picture's bottom, left, and right edges, 30 px high with rounded
corners, at most 480 px wide, in the middle. The sound button is a round
button inside the top left corner. Each has its own small translucent
backing that blurs the picture behind it, so that the controls read over a
white picture as over a black one. No shade goes across the picture, and a
card at rest has nothing over its picture. In Card Detail the controls show
as a player's do: while the video is paused, while the pointer moves over the
picture or rests on a control, and while a key took the keyboard to one of
them. While it plays, they fade 2.5 s after the pointer last moved, and at
once when it leaves the picture; faded, the keyboard still reaches them. Card
Detail draws its player with the video's shape from the first frame it shows,
never a box of another shape, and a card that cannot take its video's shape
shows its own surface around the picture, not black. In the frame viewer of a
video and the waveform of a
sound, a drag that comes within 24 px of the strip's edge, not only past it,
moves a spread-out stretch along, a held handle's spread too, by the rule the
crop frame of an image follows (D97): the depth from the margin's inner side
over 100 is the share of its length the stretch moves each second, at most 4,
while what the drag holds stays at the margin's inner side, never under the
edge, until the start or the end is in view. See [generation cards, "The player"](specs/generation-cards.md#the-player)
and [editing media](specs/media-editing.md#zooming-the-picture-and-the-time).

**Why.** On 2026-10-28 the user found a video card's black edge too wide and
asked for it to be narrower, or not felt at all, and asked that a video's
editing follow the phone's. Measured in a window with videos of 16:9, 9:16,
4:3, 1:1, and 21:9 on a blue grid:
- No picture was letterboxed. Each card took its video's shape (D66) with
  the 1 px edge of an image card. Card Detail's player had the picture's size
  from its first frame.
- The black was the shade under the controls. It was a gradient from half
  black at the picture's bottom edge, 64 px high: a fifth of a 300 px card
  while it was hovered or selected. In Card Detail it was 56 px, always
  shown, and darkened the bottom of the picture by up to 45%. On a dark video
  it reads as a black band along the bottom edge.

A photo app's player shows its controls on a small floating bar of their own
and darkens nothing else. While the video plays, it hides them once the
pointer rests. The phone's trim already matched BaseHalf's frame viewer: the
yellow frame and its handles, the frame at the handle in the picture, and
holding a handle to spread the strip out. Only its edge differed. The phone
follows a handle held against the edge of the strip. BaseHalf's moved only
once the pointer went past the edge, and a held handle's spread did not move
at all: the handle stopped at the spread's end, 2 s from where it was held.
The user asked for one rule wherever a handle is dragged towards an edge
("可能是个全局的问题"), so the strips take the crop frame's numbers.

**What was set aside.**
- A shorter or lighter shade: it is still a band across the picture.
- The controls under the picture, outside it: the card's shape is the
  picture's (D66), and Card Detail's frame viewer is there.
- Hiding the controls of a selected card while the pointer is elsewhere: the
  selected card is where the keyboard is, and its bar is now small.
- Controls that fade while a Card Detail video is paused: a paused video
  with nothing on it reads as a still picture.
- A strip that also zooms out while it follows a handle: its stretch is a
  window onto the length, which moving along reaches; holding a handle and
  the pinch choose its scale.
- A placeholder before Card Detail knows the video's size: the player takes
  the shape its card measured, or waits for the video's own size before it
  is drawn, so no box of the wrong shape shows. In the window measured it
  never showed, since Card Detail draws the player once it has its first
  frame; a video Card Detail opens before any card measured it could.
- A narrower frame around a video that its card cannot hold at its shape
  (one wider than 3:1, or smaller than a card can be): the frame is the
  picture fitted into the card, and its surface around the picture is the
  card's, as an image card's is.

**Consequences.**
- [Generation cards, "The player"](specs/generation-cards.md#the-player): the
  controls float over the picture with their own backing. Card Detail's show
  as a player's do. Criteria 40 and 99.
- [Editing media](specs/media-editing.md#zooming-the-picture-and-the-time):
  the 24 px margin at the strip's edges, its speed, what the drag holds, and
  criterion 27.
- The zoomed picture of D96 gets no shade across it either.
- The cards' shapes, the player's behaviour on a card (D62), and the
  frame viewer's other gestures are unchanged.

## D99 — A trim of a video is saved by copying its frames, at once, and the frame viewer lines up with the picture (NEW, 2026-10-28)

> **Revised by D102 (2026-10-28).** The strip no longer stands under the
> picture while viewing; while editing, the edit bar, Play and the strip,
> lines up with the picture. The trim by copying stands.

**Decision.** A trim of an MP4, M4V, or MOV encodes nothing again. The
edited file holds the original's compressed frames and sound packets as they
are, from the key frame that the first frame of the part needs through the
last frame that its frames need. A new index lists them, and the edit list
of each track shows it from the start of the part to its end exactly. The
shared process copies the bytes from the original into the new file, so
that they never pass through the window. A save then takes about as long as
copying the file, whatever its length. The picture and the sound are the
original's, bit for bit, in its codecs and at its bitrate, with its color
and its HDR information. The same holds for an M4A whose edit keeps one
part. A WebM has no edit list that players read: its frames are copied from
the first key frame at or after the start. Only the frames before that key
frame are encoded again, in the video's own codec, and its Opus sound is
copied and cut by the file's codec delay and discard padding. The file
follows a change 0.3 s after the choices rest, not a second: the rest only
takes a burst of keys as one write. The line under the editor says "Saving…"
only once a save has taken more than 1 s. Under
the player, the strip of the frame viewer is as wide as the picture, its
ends under the picture's edges, while viewing and while editing. The handles
of the part stand outside the strip. See
[editing media](specs/media-editing.md#what-the-edited-file-holds) and
[the frame viewer](specs/media-editing.md#the-frame-viewer).

**Why.** On 2026-10-28 the user trimmed 4 min 50 s off the start of a
75-minute lecture, 1080p in H.264 and 340 MB. The line said "Saving… 9%"
long after letting go, the save took about 4 minutes, and the file came out
at 619 MB: "这里太慢了，说明我们有一些根本决策没做好，这里的编辑应该对标电脑/手机，他们是秒剪辑好的，而且这个剪辑条也应该对齐".
Measured in a development window on a generated 75-minute 1080p video of
354 MB with a key frame every 10 s: 364 s to save a trim of its first 289 s.

The cause was D79's. A trim decoded every frame it kept and encoded it again
with the window's encoders, at a bitrate of at least 0.07 bits for each
pixel of each frame. That is more than a lecture's, so the file grew. D79
measured that a generated video has one key frame, and concluded that a cut
that copies compressed frames cannot start where the part does. It can. An
MP4 or a MOV says in the edit list of each track where it starts to be shown
and for how long. A copy keeps the frames from the key frame on, and the edit
list hides those before the start. A phone's photo editor saves a trim this
way, as fast as its storage copies the file. The window's player reads such
a list. An MP4 cut from 3.0 s of a test pattern that prints its own time,
copied from its key frame at 0, showed "3.00" at 0 s in Card Detail's
player and "3.03" one frame later, and its pictures in the frame viewer were
of the part too. The system's video reader and ffprobe read the same.

Asked afterwards whether the second after letting go was too long
("停止拖动这一秒，是不是太长了？"): it was. D85 chose it while each write
encoded the video again, so that adjusting did not start one encode after
another. A copy takes 0.1 s for a 1-minute clip and well under a second for
the 75-minute video, and writes of a file run one at a time with the latest
choices, so a longer rest only kept the file, its canvas card, and what
agents read behind the editor. Measured from letting go with the rest of
0.3 s, on a busy machine: 0.9 to 1.1 s for the 75-minute trim, 0.4 s for a
1-minute 1080p clip, and 0.6 s for a 3-minute 720p WebM.

The strip of the frame viewer stood 14 px inside the picture's edges on both
sides, with no handle there while viewing. That room was kept for the
handles, which while editing filled it. The strip did not line up with the
picture above it.

**What was set aside.**
- Encoding again only from the start to the next key frame of an MP4, and
  copying the rest. The window's encoder writes other parameter sets than the
  original's, so the track would need two sample descriptions, which players
  read unevenly. A generated video with one key frame would also still be
  encoded whole.
- A copy that keeps every byte of the original and only changes the index.
  It would be instant even for a file of many gigabytes, but the whole part
  cut away would stay in the file, hidden. A trim made to take something out
  should take it out. The copy keeps at most what decoding needs.
- Encoding a WebM again whole, as before: it stays only for a WebM whose
  picture or sound the window cannot encode in the video's own codec.
- Showing "Saving…" from the start of each save: a save shorter than 1 s
  then only flickers.
- A strip as wide as the picture plus the handles' room while viewing, and
  narrower while editing: the frames would move when Edit is pressed, which
  D96 rules out.

**Costs.**
- The frames from the key frame before the start stay in the file, hidden,
  and a few after the end that the frames before it need. That is at most the
  time between two key frames, but the whole part before the start of a
  generated video with one key frame. A program that does not read edit
  lists shows them.
- The sound is cut without the 5 ms fades of D79, since its packets are the
  original's.
- The bytes are copied by the shared process, which the window asks through
  a new method of its file clones service.
- While editing, the handles of a part that reaches the start or the end
  stand 14 px outside the picture's edges.

**Consequences.**
- [Editing media](specs/media-editing.md): "What the edited file holds" for a
  video, an M4A, and a WebM; the line under the editor; the frame viewer; the
  limits; criteria 3, 4, 28, 29, and 30.
- [D79](#d79--card-detail-trims-a-video-in-place-and-undo-puts-it-back-new-2026-10-25)'s
  encoding again is revised. Its trim in place, its undo, and `made.yaml`'s
  `trimStart` and `trimEnd` stay.
- Images, WAV, MP3, FLAC, Ogg, and an M4A whose edit joins parts are written
  as before.

## D100 — In Card Detail the keyboard is the media's, and a press of a button leaves it there (NEW, 2026-10-28)

**Decision.** In Card Detail of a video, an image, or a sound, the keyboard's
place is the media itself: the player of a video, the waveform of a sound,
and the picture of an image. Card Detail opens with the keyboard there, a
click on the picture puts it there, and so does going back to viewing. It
shows no ring there, as a page shows none around its text. The media takes
a player's keys: Space plays and pauses a video or a sound, Left and Right
move its playhead, a frame with Shift, and Home and End go to its ends;
Escape and Command+Z do what they did. A press of a control with the
pointer leaves the keyboard where it was, as the system's own buttons do: Play, the
sound button, Full Screen, the position slider, Edit and Done, a handle,
the crop frame and its corners, a tool, the dial, Revert to Original, Try
Again, and Delete. Only the keyboard moves it to a control, with Tab, and
only then does the control show its ring. See
[editing media, "The keyboard"](specs/media-editing.md#the-keyboard).

**Why.** On 2026-10-28, right after Left and Right were made to move the
playhead, the user asked why Play showed a blue frame when they were
pressed: "这太不合理了，看看有没有什么更本质的问题，而不是仅仅修个 UI".
The keyboard stood on a button. Card Detail opened with it on Play, a click
on the picture put it back there, and a click on any button took it to that
button, as Chromium does and the system's own buttons do not. Whether a control
shows its ring was left to Chromium's guess, `:focus-visible`, which turns
on as soon as any key is pressed while a control has the keyboard, however
it got there. So the button that the keyboard had been parked on lit up at
the first key. Measured in a development window on `6d3548f51`:
- Right on a video put a ring on Play, on a sound a ring on its Play, and
  on an image a ring around the picture.
- While a video played, its controls faded 2.5 s after the pointer rested.
  After one Right they stayed, with a ring on Pause: the player took the
  lit button for the keyboard having moved into its controls (D98).
- After a click on Edit the keyboard was on Done, and Space pressed Done:
  the editing ended instead of the video playing.
- A button that goes once it is used (Revert to Original, Try Again, Delete)
  dropped the keyboard to the window's body, which D85 and D96 worked
  around one case at a time.

**What was set aside.**
- Hiding the ring of Play and of the picture: the keyboard would still be on
  a button, Space after Edit would still end the editing, and the controls
  would still stay after a key.
- Taking the keyboard off a button after each click: it would go to the
  window's body, nowhere, and a key would reach no media.
- The same for every button of BaseHalf at once, on the canvas and in its
  panels: on the canvas the keyboard's place is the canvas and its cards,
  whose keys move cards, and a press of a card's Play that left it there
  would let Left and Right move another selected card. That is a change of
  its own.

**Consequences.**
- [Editing media, "The keyboard"](specs/media-editing.md#the-keyboard):
  where the keyboard opens and stays, Space, and criterion 32.
  [Opening and closing Card Detail](specs/card-detail-opening.md#the-keyboard):
  a video or a sound has the keyboard on its media, not on Play.
  [Generation cards, "The player"](specs/generation-cards.md#the-player):
  Card Detail's player and criterion 40.
- [Architecture invariants](harness/architecture-invariants.md#product-shell):
  in Card Detail's media a press with the pointer moves no keyboard.
- The keyboard that the specifications put on Play when Card Detail opens,
  and on the editor's first control after a change, is on the media
  instead.

## D101 — A zoomed picture moves within its own edges under floating controls, and the frame viewer shows its pictures together (NEW, 2026-10-28)

> **Revised by D102 (2026-10-28).** Edit and Done no longer glide the strip
> between the part kept and the whole original: viewing has no strip, and
> the strip shows the whole original. A zoomed picture and its edges, and
> pictures that come together, stand.

**Decision.** In Card Detail, a picture and its frame viewer behave as a
phone's photos do:
- **A zoomed picture moves within its own edges.** A drag, a swipe, or the
  wheel moves it only until an edge of it reaches the edge of the media
  area, so that no room around the picture shows beside it. Along a side
  where the zoomed picture is no larger than the area, a drag does not move
  it, and it stays wholly inside. A pinch still keeps the place under the
  fingers under them (D96), past the edges if they go there, and once it
  rests the picture glides to where its edges allow, as a phone's photos
  settle. This holds for a video and for an image.
- **The controls float over it.** The zoomed picture shows under the frame
  viewer and the line under the editor, which stand on a translucent backing
  that blurs it, as the player's controls do (D98). No band of Card Detail's
  background hides the picture. At rest nothing of this shows.
- **Edit shows the picture as it fits**, a video as an image (D97), in a
  glide of 200 ms, as a phone's editor shows the whole picture to edit it.
- **The frame viewer's pictures come together.** Each is read, as a phone's
  filmstrip reads it, from the key frame nearest the middle of its place
  when one lies within half a place of it, and otherwise as the very frame
  there. A set shows once it is all read, fading in over 120 ms, and the
  sets of the whole original and of the part kept are kept while Card Detail
  shows the file.
- **Edit and Done glide the strip.** Its stretch goes from the part kept to
  the whole original, or back, over 250 ms, its pictures moving and scaling
  with their times, and the pictures of the new stretch fade in once read.

See [editing media, "Zooming the picture and the time"](specs/media-editing.md#zooming-the-picture-and-the-time)
and [the frame viewer](specs/media-editing.md#the-frame-viewer).

**Why.** On 2026-10-28 the user zoomed a lecture video in Card Detail,
dragged it toward the bottom right, and found a thick black edge under it:
"正常来说剪辑的时候好像不应该有这个黑边吧？这个黑边上面有一个条，条上面显示的内容也不丝滑，并且我按 Edit 和 Done，这个条的变化会很奇怪。你应该全面对标电脑或者手机".
Measured in a development window on `35b5f31d2` with a 75-minute 1080p
lecture with a key frame every 10 s:
- The black edge was the band of D96: a band of Card Detail's background
  stood behind the frame viewer from the player's bottom edge down, to keep
  the viewer readable over the picture, and cut the zoomed picture off
  there. A drag could also bring the picture's top left corner into the
  middle of the area, since D96 zoomed the media area as a page, its room
  around the picture included.
- The strip stayed empty for about 0.6 s after Card Detail opened, then
  its pictures came one by one from the left over another 0.6 s. Each was
  decoded from the key frame before it up to its exact frame, up to 250
  frames for each picture of the lecture, a group at a time.
- Done stretched the whole original's pictures over the part kept at once,
  then drew the part's pictures one by one over about 1 s, over cells that
  were empty and showed the stretched ones through them, so the strip
  tore along its length.

A phone's photos show a zoomed photo or video under translucent bars, and a
zoomed picture never leaves its own edges. Its filmstrip is made from the
nearest decodable frames, which the system's image generator allows for
thumbnails, and shows them together. Its editor shows the whole picture.

**What was set aside.**
- A band that starts lower, or a darker one: the picture is still cut along
  a line under the player, with nothing under that line.
- Cutting the zoomed picture at the player's box, as before D96: the user
  asked for the place under the fingers to grow over Card Detail.
- A picture that springs back after a drag past its edge: it stops at the
  edge instead, which needs no animation over a video.
- Exact frames for every picture, read faster: a picture 5 minutes wide
  does not show its exact frame anyway, and a key frame is read without the
  250 frames before it.
- Showing each picture as it comes, fading: the strip then fills from the
  left, which is what read as not smooth.

**Consequences.**
- [Editing media](specs/media-editing.md): "What Card Detail shows",
  "Zooming the picture and the time", "The frame viewer", criteria 33 to 35.
- Revises D96: a zoomed picture moves within its own edges, not within the
  zoomed media area, and the frame viewer floats over it instead of a band
  hiding it; Edit shows a zoomed video as it fits.
- Revises D99 only in that Edit and Done now glide the strip's pictures; the
  strip itself stays where D99 put it.

## D102 — A video in Card Detail is viewed and edited as a desktop photo app does it (NEW, 2026-10-28)

> **Revised by D120 (2026-11-04).** No line says what is kept: the yellow frame shows it.

**Decision.** Card Detail views and edits a video BaseHalf can edit as a
desktop photo app does, which was tried by hand for it:
- **Viewing shows the video as large as fits, with its player's own
  controls.** No frame viewer and no room for one stand under the picture:
  the player fits the whole media area, as a video BaseHalf cannot edit does,
  and its controls float over the picture with the position slider and both
  times (D98). The slider and the times count the file: the part an edit
  kept, from its start to its end.
- **Edit makes room for the editor.** The player's controls fade, and over
  200 ms the picture grows smaller and moves up into the space above the edit
  bar, drawn in every frame; Done gives the room back the same way. The edit
  bar stands under the picture, 12 px below it and as wide as it: Play at
  its left, then the frame viewer of the whole original.
- **The frame viewer shows the whole original only.** Its pictures are read
  while viewing, so that Edit shows them at once. Viewing has no strip, so
  nothing glides between the part kept and the whole original.
- **The handles say what is kept.** While the whole video is kept, no frame
  stands on the strip and the handles are grey with light chevrons. A trim
  gives the part kept its yellow frame and yellow handles and dims the strip
  outside it. A pressed handle shows its time in a bubble above it, in
  minutes, seconds, and hundredths (`00:26.40`), the picture shows its
  frame, and the playhead hides until the handle is let go, when it stands
  there. The length in the middle of the part goes; the line under the
  editor says what is kept.
- **A handle held still for 0.8 s spreads the viewer around it**, gliding in
  250 ms, and letting go glides it back, as a desktop video player's trim
  does; a pinch still spreads the time while editing (D93).

See [editing media, "What Card Detail shows"](specs/media-editing.md#what-card-detail-shows)
and [the frame viewer](specs/media-editing.md#the-frame-viewer).

**Why.** On 2026-10-28, after D101, the user found it still wrong:
"感觉还是不对，我觉得你首先应该全面学习一下电脑上的视频编辑界面是怎样的逻辑", and then
"(不是播放器的，是相册里的逻辑)". A desktop photo app, tried by hand in a library
of its own with a 60 s video:
- Viewing: the picture as large as fits the window, edge to edge. Floating
  controls over its lower part: sound, Play, and a screen button; the time
  played, a thin slider, and the time left. No strip of frames.
- Edit: the controls fade, the library's sidebar goes, the adjustments come
  in at the right, and the picture glides in about 200 ms from 984 to 932
  points wide, into its new place. A bar under it holds a sound button, Play,
  and the strip of the whole original between two handles.
- Nothing trimmed, the handles are grey and no yellow shows. A trim turns
  the part's frame and handles yellow and dims the rest. A pressed handle
  shows a bubble with its time, and the picture its frame; the playhead
  hides while the handle is dragged and stands at it after. Holding a handle
  still spreads nothing there; a desktop video player's trim spreads after
  about 0.8 s, in an animation.
- After a trim, viewing counts the part kept (`00:00` to `−00:25`), and Edit
  shows the whole original again, the handles where the trim left them.

BaseHalf did otherwise. A video it could edit kept a band of room under its
picture while viewing, for a strip that showed the part kept as the
timeline, and Edit and Done glided that strip between the part and the whole
original (D96, D101). The band read as a black edge, and the strip changed
what it meant under the user's eyes.

**What was set aside.**
- The photo app's question at Done, to save the video or a new clip, and its
  Cancel: changes save themselves (D85), as the user asked, and undo and
  Revert to Original are the ways back.
- Its sidebar of adjustments and its sound button, which mutes the video as
  an edit: BaseHalf edits no colors, and its edit has no mute (D85).
- The bar at the window's foot, as the photo app has it: Card Detail keeps
  the bar under the picture, centered with it, as D99 lined it up.
- The bar over the picture's lower part, as a desktop video player trims:
  the user named the photo app, whose bar has room of its own.
- Keeping the picture still at Edit (D96): the room for the editor is then
  empty while viewing, which was the band. The picture glides instead, drawn
  in every frame; it neither jumps nor flashes, which was the complaint about
  D84.
- No spread on a held handle, as the photo app has none: the spread was
  asked for as the phone's (D98), and a desktop video player has it too; it
  now waits 0.8 s and glides, so that a press that rests before a drag does
  not change the strip.

**Consequences.**
- [Editing media](specs/media-editing.md): "What Card Detail shows",
  "Viewing and editing", "Zooming the picture and the time", "The frame
  viewer", "The pointer", "Playing", criteria 2, 15, 16, 19, 21, 29, 31, 33
  to 35, and the new 36 and 37.
- [Generation cards, "The player"](specs/generation-cards.md#the-player):
  the player of a video BaseHalf can edit shows its position slider while
  viewing, counting the part kept, and hides its controls while editing.
- Revises D96: Edit and Done glide the picture of a video; viewing shows no
  frame viewer. Images and sounds keep their place.
- Revises D99: while editing, the edit bar lines up with the picture; the
  strip no longer stands under the picture while viewing.
- Revises D101: no glide of the strip between the part and the whole; while
  viewing a zoomed picture shows under the player's controls only, and while
  editing under the edit bar's backing.

## D103 — In the edit bar of a video, the yellow frame is changed only by its handles, and the playhead stays inside it (NEW, 2026-10-29)

**Decision.** In the edit bar of a video, the yellow frame and the white
line each have one job, as in a desktop photo app:
- **The yellow frame is the part kept, and only its two handles change
  it.** A press or a drag anywhere else on the strip never moves it.
- **The white line is the playhead, and it stays inside the frame.** A
  press anywhere on the strip but a handle puts the playhead under the
  pointer at once, the picture showing that frame and the bubble over the
  playhead its time, and a drag moves it along; let go, the bubble goes, and
  a video that was playing plays on from there. A press on the dimmed strip
  outside the frame puts it at the frame's nearer end. The keys move it
  within the frame too, Home to the part's first frame and End to its last.
- **A handle takes the playhead with it.** While a handle is dragged the
  playhead hides and the picture shows the handle's frame; let go, the
  playhead stands at that handle.
- **Play plays to the end of the frame and stops there**, while editing as
  while viewing; at the end, Play starts again from the frame's start.

See [editing media, "The pointer"](specs/media-editing.md#the-pointer) and
["Playing"](specs/media-editing.md#playing).

**Why.** On 2026-10-29, after D102, the user found the yellow frame and the
white line in it unclear: "一个黄色长条方框中间的一条竖着的白线，这个相关的逻辑需要注意，有很多交互是错的（比如拖动的时候，黄框和竖白线的逻辑不清晰）".
In BaseHalf a drag inside a trimmed frame moved the whole frame, with its
length, so a drag that started on the white line moved the yellow frame
instead, and a press that moved 3 px became a trim of the file. A press
inside the frame moved the playhead only once it was let go; a press on the
dimmed strip, a drag past the frame, and End took the playhead outside the
frame, onto frames the file no longer holds; and the part played over and
over.

A desktop photo app, tried by hand on a 10-minute video trimmed to
2:16–7:28:
- A click inside the frame moved the playhead there, and the picture with it.
- A press inside the frame moved the playhead at once and showed its time in
  a bubble over it (`04:12.58`); a drag moved the playhead and the bubble
  along, the frame staying where it was; let go, the bubble went.
- A click on the dimmed strip before the frame put the playhead at the
  frame's start, and one after it at the frame's end. The frame did not
  change.
- Played from 7:17, the video stopped at the frame's end, 7:27.9.

A desktop video player's trim agrees, but a click on its dimmed strip moves
the frame's nearer end to it.

**What was set aside.**
- Moving the part with its length by a drag inside it (D84, D96): neither
  reference has it, and it made one drag mean two things. Two drags of the
  handles do the same.
- A click on the dimmed strip that moves the frame's end to it, as the
  desktop video player does: the photo app, the user's reference, only
  moves the playhead.
- A playhead that may stand outside the frame while editing, on the frames
  a trim leaves out: the picture then showed frames the file does not hold.
- Playing the part over and over: neither reference does, and the frame's
  end is where a trim is judged.

**Consequences.**
- [Editing media](specs/media-editing.md): "Viewing and editing", "The
  keyboard", "Zooming the picture and the time", "The frame viewer", "The
  pointer", "Playing", criteria 21 and 31, and the new 38.
- Revises D84 and D96: no move of the part by a drag inside it.
- The waveform of a sound keeps its selection by a drag, its Delete, and its
  playing over and over.

## D104 — Copy, paste, and a drop hand over one transfer, and the place that has the keyboard takes it (NEW, 2026-10-29)

**Decision.** BaseHalf has one clipboard mechanism:
- **One transfer.** What a copy, a cut, or a drag holds is read as one
  transfer: items (files, folders, and drafts, and whether they were cut), a
  picture with no file, or text, the first that is there in that order.
- **One write.** A copy of items writes the system clipboard once with three
  forms: the files as a file manager writes them, their paths as text, and
  BaseHalf's own record, which names drafts and says whether they were cut.
  The window's own clipboard call writes one form at a time, so the
  shared process writes the three through the system's pasteboard in one go,
  in about 0.1 s.
- **The keys of every app.** Command-C, Command-X, and Command-V act in
  the place that has the keyboard: the canvas copies its selected cards and
  pastes, the input row of a draft connects, the prompt connects and
  mentions, Files pastes items, the terminal types paths.
- **A drop is a paste at a point.** The same reading turns what is dragged
  into a transfer, and the place under the pointer takes it as it takes a
  paste.
- **What has no file becomes one where it lands**: a picture as
  `untitled.png`, text on the canvas or in an input row as `untitled.md`, so
  that every place takes items, as a card is a file (D63).

See [copy, paste, and drop](specs/copy-paste-and-drop.md).

**Why.** On 2026-10-29 the user found that something copied could not be
pasted into the references of a draft, and that a copied card could not be
pasted with Command-V, and asked for one mechanism in place of patches. In
the code, each place wrote and read the clipboard its own way: Copy wrote
VS Code's private `code/file-list` only, Paste read only that, the canvas took
no key, the panel took no paste and no drop, and whether a paste moved was a
variable of the window apart from what was copied. Measured in BaseHalf's
Electron 42 that day: a paste event gives files copied in a file manager with their
paths, and a picture as a file without one; a write through the window's
clipboard replaces what was there, so files, text, and a record of its own
cannot be written together that way; the system's pasteboard writes all
three as one item list in about 75 ms from a separate process.

**What was set aside.**
- Keeping the private form and adding readers for other apps' forms: a copy
  in BaseHalf would still reach no other app, and each place would still
  read on its own.
- The window's DOM copy event, which writes text and a type of its own in one
  go but no files: file managers and chat apps would get nothing.
- A native module for the pasteboard: a dependency to build and sign for one
  call a system tool already makes.
- Pasting into the selected folder's card, as Files does: file managers and canvas
  apps paste into the place shown; a drop on a folder's card still goes into
  it (D88).
- Asking where a pasted picture or text should go, or what it is called: it
  goes where the keyboard is, named as New Note names a note, and the name
  is changed on its card.
- Copying a picture's data along with its file: apps that take files take
  it, and the copy stays one write.

**Consequences.**
- New specification [copy, paste, and drop](specs/copy-paste-and-drop.md).
- [Generation cards, "The panel"](specs/generation-cards.md#the-panel): a
  paste or a drop in the input row or the prompt adds inputs; Import File…
  is no longer the one way to add a file from outside.
- [Canvas Create menu](specs/canvas-create-menu.md): Paste takes pictures and
  text too.
- [Canvas card placement, "Pointing"](specs/canvas-card-placement.md#pointing):
  Command-V places its block as a keyboard command places a card.
- [Exact undo, "What the canvas made"](specs/exact-undo.md#what-the-canvas-made):
  a pasted or dropped picture or text is a step as a pasted file is.
- VS Code's clipboard of files (`writeResources`, `readResources`) goes
  through the same write and read, so that Files, the canvas, the editors,
  and the terminal share them. Files takes whether its paste moves from the
  record, and the terminal pastes files on the clipboard as their paths, as
  a drop of them does.
- Command-C in Card Detail of a video, a sound, or an image BaseHalf can
  edit copies its file.

## D105 — A pinch zooms a note as a picture under the fingers, and the note is laid out once they rest (NEW, 2026-10-31)

> **Superseded by D109 (2026-11-01).** The page is never laid out at a level:
> it stays magnified where the fingers left it, and nothing moves once they
> rest. The pinch point measured from the frame of the page stands.

**Decision.** In Card Detail, while the fingers of a pinch move over a note,
in Rich or in Preview, the note's page is drawn as a picture of itself,
larger or smaller around the pointer: the point under the pointer stays under
it, across and up and down, also past the start or the end of the note and
past the sides of the view, and nothing of the page is laid out. 150 ms after
the last event the page is laid out once, at the level, with its column in
the middle of the view and the line under the pointer at its height as far
as the note can scroll. When that layout breaks no line anew, the page glides
to its place in 200 ms; when lines break anew, it is there at once. A page is
no longer sent back the level it reported. See
[zoom and outline of a note](specs/note-zoom-and-outline.md#zoom).

**Why.** On 2026-10-31 the user reported that the pinch over a note was not
right ("主要是双指缩小或放大的这一环节不太对") and asked whether the editor
library was the cause. Measured that day, D87 laid the page out at the level
of every frame and drew it larger from the top middle of its column. In a
Card Detail of 848 pixels, where the user works with the sidebar and the
Agent Area open, the column is as wide as the view at 100%, and a pinch to
180% broke the lines of the paragraph under the pointer anew in 17 of its 33
frames, moved the page by up to 51 pixels in one frame, and left the
character under the pointer 166 pixels to one side of it. At the start of a
note a pinch out moved the text away from the fingers by up to 29 pixels a
frame. A note of 151 KB was drawn past both sides of the view during the
pinch, with frames of up to 66 ms, and jumped when its lines broke anew at
the end. The library was not the cause: its newest release has no zoom of
its own, and Preview, drawn in the window without the library and its
webview, did the same with the same zoom (20 of 33 frames, 179 pixels). A
picture drawn around the pointer and composited kept the point under it
within 4 pixels sideways and 0 pixels up and down, with no frame over 20 ms
on the note of 151 KB. A pinch over an image or a video already follows the
fingers and settles once they rest (D96, D101).

**What was set aside.**
- Laying the page out in every frame, D87's choice: exact at every level,
  but in the Card Detail the user works in, its lines break anew in half the
  frames of a pinch, and the text runs from line to line under the fingers.
- Drawing the page larger and never laying it out, as a browser's pinch
  does: a page larger than the view would have to be scrolled sideways to
  read each line.
- Drawing the picture anew in every frame, sharp at every size: on the note
  of 151 KB those frames took 50 to 66 ms. The picture is drawn from how the
  page looked when the gesture began, a little soft when zoomed in, until
  the fingers rest.
- Gliding when the lines break anew: the page that glides would hold other
  lines than the picture did, and the text would move twice.
- Moving the note's editor out of its webview to mend the pinch: Preview, in
  the window, had the same faults. Whether the editor belongs in the window
  is a question of its own.

**Consequences.**
- [Zoom and outline of a note](specs/note-zoom-and-outline.md): rules 2, 4,
  6, 8, 23, and 24, limits L1 and L7, and criteria 1, 3, 16, and 17.
- The number of a page's elements and the measured time of its last layout
  no longer decide how a pinch is drawn: a gesture lays the page out once.
- The window keeps the level a page reports and passes it to the other
  projections and windows, not back to that page.
- The window measures the point of a pinch from the frame that draws the
  note, not from the element that holds the frame: that element can be
  scrolled a few pixels as focus moves in it (4 pixels in the smoke), and the
  page then grew around a point that far from the pointer.

## D106 — Every panel's footer begins with the buttons that add an input and ends with the model beside Generate (NEW, 2026-10-31)

**Decision.** The footer of every generation card's panel is laid out as the
footer of a box where text is written, the same for an image, a video, and
an audio card:

- **At its left**, the two buttons that add an input, Pick on Canvas and
  Import File…. They are no longer at the panel's top right, at the end of a
  video or an audio card's input row, and an audio card whose model takes no
  input, as a speech model, has them too.
- **At its right**, Generate, which ends the footer; directly left of it, the
  model button; and left of the model button, the voice button of a model
  that speaks and, before it, the settings button. What the model makes is
  set beside the model, and the model is chosen beside the button that
  generates.
- **The panel of a card with its file** ends its footer in the same way: New
  Version where Generate is, its model's name beside it, then the voice and
  the summary of the settings.
- **The menus** of the settings, the voice, and the model end where their
  button ends, so they open over the panel and not past its right edge.
- When the footer has no room for every label, the summary of the settings
  gives way first, then the voice's name; the model's name stays whole up to
  its width.

The input row keeps its tiles, its frames, and its hint, and the parts keep
their menus and their rules. See
[generation cards](specs/generation-cards.md#the-panel).

**Why.** On 2026-10-31 the user showed the input box of an agent app, with
the button that sends at the bottom right, the model left of it, and the
button that attaches at the bottom left, and asked that every card's panel
be laid out so: Generate at the bottom right, the model left of it, and Pick
and Import File at the bottom left. In the code, the two buttons were in two
places by kind (D71, D91): held by the input row at the panel's top right on
a video or an audio card, and at the start of the footer on an image card.
An audio card whose model takes no input shows no row, so a speech draft had
neither button, and a note to be spoken could be connected only on the
canvas or with `@`. The model button began the footer, the width of the
settings away from Generate, and the panel of a card with its file began
with its model's name, at the other end from New Version.

**What was set aside.**
- The settings at the left, after the two buttons, where some boxes put a
  mode of their own: the settings are the model's, its modes, sizes, and
  lengths, and change with it, so they stand beside it, and the left keeps
  what adds an input.
- The settings shown on the model button, as the model's name with one
  setting: a video has several settings and a popover of its own, so one
  button would open two menus.
- The two buttons at the top right on a video or an audio card, as D71 had
  them: the user asked for one place on every panel, and a box where text is
  written keeps what it attaches at the start of its footer.
- Keeping the model's name at the start of the footer of a card with its
  file: the model would be at one end of a draft's panel and at the other end
  of the panel that replaces it when its file lands.

**Consequences.**
- Revises D71: the two buttons are at the start of the footer, not at the
  panel's top right, and the input row holds none.
- Revises D91: an image card's footer has the settings button before the
  model button, and the video and audio panels' buttons move to their
  footers with it.
- The two buttons are stops of Tab of their own on every kind, the first of
  the footer; the input row's Left and Right keys reach its tiles, its
  frames, and the swap arrow.
- [Generation cards](specs/generation-cards.md): "The panel", Pick on Canvas,
  "The panel of each kind", "The panel of a card with its file", Placement,
  criteria 63, 69, 95, and 96, and criteria 100 to 103.
  [Copy, paste, and drop](specs/copy-paste-and-drop.md#the-input-row-of-a-draft):
  a click on one of the two buttons gives the panel the keyboard.
- Nothing that is stored or sent changes.

## D107 — The Providers page sorts the providers by card type, and a provider's one key serves every card type it makes (NEW, 2026-10-31)

**Decision.** Above the list of the Providers page in Settings, a choice of
**Image**, **Video**, and **Audio** shows the providers of that card type:
each provider with a model of that kind, in the catalog's order. A provider
is one set of credentials, which serves all of its models, so a provider of
several types is in the list of each and is set up once: its region,
credentials, and endpoint, and whether it is set up, are the same under each
type. Its page says which cards its key serves ("One key for image and video
cards"), lists the models of the type chosen first, and Remove names the
cards of all of its types. Set Up and Providers… of a card's panel, and Set
Up of its voice menu, open the page at the card's type and the card's
provider. A company whose models of one kind need credentials of their own
is listed as a second provider, under the types of those models. See
[providers](specs/providers.md#credentials-regions-and-endpoints) and
[BaseHalf's pages in Settings](specs/settings-pages.md#opening-settings).

**Why.** On 2026-10-31 the user asked for the providers in Settings to be
sorted, since one key of some providers serves several kinds of media and
others each have their own key, and for the logic and the page to agree,
preferably by card type ("有的是一个 key 管好几个多模态（图片、视频），还有各有各的key，我们这里的逻辑和 UI 要理顺。最好还是按卡片类型去分类").
Measured that day in a window of 1440 × 900 points, the page listed its 16
providers in one column, 927 pixels tall in a list that shows 378, so about
six were in view; the three providers that make only audio were its last
three rows. A row said only the provider's region or how many models of all
kinds it has, and nothing on the page said that one key serves several
types: its subtitle and the question before Remove named image and video
cards only, ElevenLabs' too, which makes only audio. Of the 16 providers, 10
make more than one type with one key (eight images and videos; MiniMax and
Google also audio), and 6 make one (PixVerse and LTX videos, OpenAI images,
ElevenLabs, Fish Audio, and Mureka audio). Sorted by type, 11 providers make
images, 12 videos, and 5 audio. The catalog already declared one set of
credentials per provider for all of its models, as D64 chose because a user
who set up video should get images without a new key; only the page did not
show it.

**What was set aside.**
- A page per type in the Settings table of contents, such as Image
  Providers: the key of a provider of several types would be on two or three
  pages, the split that D64 ended when it merged Video Providers into
  Providers, and the application menu's Providers would have to choose one.
- Credentials per type of a provider, so that a key is entered for images
  and again for videos: every provider in the catalog takes the same key for
  all of its models, so a second field would ask for the same value and
  could hold two that disagree.
- The three types as headings of one list: 28 rows, since 10 providers would
  be listed twice or three times.
- Sorting by how many types a key serves: the user chose the card type.
- Listing the providers that are set up first, as the model menu does: a row
  would move under the pointer as its key is set.

**Consequences.**
- [Providers](specs/providers.md): the terms Provider and Card type,
  "Credentials, regions, and endpoints", and criteria 8, 21, and 22.
- [BaseHalf's pages in Settings](specs/settings-pages.md): Providers opens at
  a card type and a provider; criterion 9.
- [Generation cards](specs/generation-cards.md): Providers, the model menu's
  Providers…, Set Up of the panel and of the voice menu, and criteria 13,
  18, and 85.
- The opening of the page carries the card type with the provider; nothing
  that is stored or sent changes.

## D108 — Users add the providers BaseHalf does not integrate, in the formats that relays share (NEW, 2026-10-31)

**Decision.** At the end of each card type's list on the Providers page,
**Add Provider** adds a custom provider: a name, an API address, an API key,
and the ids of its models, each of one card type, and for its speech models
the ids of their voices. Its image models are called in OpenAI's Image API
(`/images/generations`, and `/images/edits` with reference images), its video
models in the video API that relays share (`/video/generations` and its
task), and its speech models in OpenAI's speech API (`/audio/speech`). A
custom model offers the settings of its format, the same for every model of
that format. The window adds custom providers to the catalog after the
built-in ones, every call for one carries what the user entered, and the
provider service builds its module for that call. See
[providers, Custom providers](specs/providers.md#custom-providers).

**Why.** On 2026-10-31, right after D107, the user said that the Providers
page should let users add their own, since BaseHalf cannot cover every
provider ("Provider 这里应该还允许用户自定义，因为难免有我们没有覆盖到的"). Of
four kinds of customization offered (a custom provider in shared formats,
new model ids under a built-in provider, a second instance of a built-in
provider, and model platforms whose settings come from their published
schemas), the user chose the custom provider. Relays built on the most used
relay software answer images and speech in OpenAI's formats, and videos at
`/video/generations` with a task to ask about; general clients add a provider
the same way, with a name, a format, an address, a key, and model ids. Since
D59, a model the catalog did not list could not run at all, and a company
BaseHalf does not integrate could not be reached.

**What was set aside.**
- New model ids under a built-in provider, and a second instance of a
  built-in provider at another address with its own key: not chosen this
  time.
- Model platforms whose settings would be drawn from each model's published
  schema: which input is a start frame and which a reference would have to
  be guessed.
- User-written request scripts, as D58's channels and the open-source canvas
  had: a script per model holds the knowledge in a place no release checks.
- Guessing a model's exact settings, as D58's general profile did: a custom
  model offers its format's settings, the same for every model, and the
  service takes or refuses them; the built-in catalog keeps its exact
  declarations.

**Consequences.**
- Revises D59: "no general relay format" now holds for request scripts and
  for formats other than these three; the catalog of a window holds the
  user's custom providers besides the built-in ones.
- [Providers](specs/providers.md): Goals, Non-goals, Terms, a section
  "Custom providers", and criteria 23 to 26.
- Requests (`ProviderAccess`, and `check`) carry `custom` for a custom
  provider; the provider service stays without state.
- What a custom provider is stored as: `basehalf.providers.custom.v1` in the
  application storage of this computer, and its key as every provider's.

## D109 — A pinch magnifies a note in Card Detail as a browser magnifies its page, and nothing of it is laid out anew (NEW, 2026-11-01)

**Decision.** In Card Detail a pinch, or the wheel with the zoom key or Ctrl
held, magnifies a note in Rich and in Preview as a browser magnifies its page
and as Card Detail magnifies a picture: the page, with the room around its
text, is drawn larger around the pointer, from 100% to 500%, and no line of
it breaks anew, while the fingers move or once they rest. A magnified note
moves with a two-finger swipe, the wheel, and the scroll bars, up and down
and sideways, as far as its edges. Once the fingers rest nothing moves: the
text is drawn sharp where it is. The zoom is the view's and is kept nowhere:
a note shows at 100% when Card Detail opens it and when it switches between
Rich and Preview. A pinch means this everywhere in Card Detail, and each page
draws it on its own surface: a picture settles within its own edges (D101), a
PDF draws its pages anew at its zoom (D81), and a book, laid out page by page,
changes its text size by steps. See
[zoom and outline of a note](specs/note-zoom-and-outline.md#zoom).

**Why.** On 2026-11-01 the user found zooming a note in and out "很奇怪", and
asked what the experience should be at its root, whether one rule should
serve every card or each its own, and that what is redundant be deleted.
Measured that day in a Card Detail of 859 pixels, near the user's 848: 155 ms
after a pinch to 180% had ended, D105 laid the page out at the level, and in
that frame the paragraph under the pointer went from 3 lines to 4 and the
character under the pointer jumped 166 pixels sideways; 158 ms after a pinch
to 60% had ended, the page jumped 155 pixels up and into the middle. The note
moved by itself after the hand had let go of it. D87 had laid it out in every
frame, and its words ran from line to line under the fingers. Both have one
cause: a pinch holds what is under the fingers, and a size of text laid out
anew cannot keep the words there, whenever it is done. Every other place a
pinch reaches in BaseHalf keeps what it holds: the canvas, a picture in Card
Detail (D93, D96, D101), and a PDF (D81); and a browser's page, which the user
named as the model for a pinch in Card Detail on 2026-10-27 ("像浏览器里面那样，
双指捏合就可以放大这个地方了"). A larger text laid out anew is another act,
which the window's zoom does for everything with Command and `=`.

**What was set aside.**
- Laying the page out once the fingers rest (D105), or in every frame (D87):
  the words move under or after the hand.
- Drawing a page that is narrower than the view in its middle and letting it
  follow the fingers only once it fills the width, as viewers of pages do: in
  a Card Detail wider than the page, a pinch to 150% that starts 50 pixels
  into the text would leave that word 86 pixels from the fingers.
- The page's own edges as the limit of a move, as a picture's are (D101): the
  room beside the text has the page's color and shows no edge, and a page
  that went past such an edge under the fingers would glide back after they
  rest. The edges of the magnified view are the limit instead, as in a
  browser, which holds the place under the fingers without any glide.
- Levels below 100%: Card Detail shows a note at the size it is read at; the
  card on the canvas is the small view, and the outline in the margin shows
  where the headings are.
- One level for every note, kept in the profile (D87): a magnified view
  belongs to the view, as a picture's zoom does (D93) and a browser's pinch
  does. The level kept and sent between projections and windows also needed
  code of its own so that a page was never sent back its own level (D105).
- A pinch that magnifies a book's page: a book is laid out page by page for
  the size of Card Detail, a magnified page would have to be moved around to
  turn it, and its pinch already changes its text size by the steps of
  Larger Text and Smaller Text, as an e-book reader does.
- A snap to 100% near it (D87): no other zoom of Card Detail has one.

**Consequences.**
- Revises D87 and D105. [Zoom and outline of a note](specs/note-zoom-and-outline.md):
  the Problem, Scope, Terms, rules 1 to 8, 19, 21 to 24, L1, L5, L7, L8, and
  criteria 1 to 6, 11, 14, 16, and 17.
- In Card Detail the page of Rich and of Preview is as wide as the view, with
  the room for the outline and the handles of a block inside it, so that the
  room is magnified with the text. At 100% every line is where it was.
- Deleted: the level in the profile's storage (`basehalf.noteZoom`) and the
  messages that carried it between the window and the Rich page; the page
  laid out at a level; D105's picture, the element that held the view's
  scroll range, the line kept under the pointer, and the glide; the snap to
  100%.
- One module holds what every zoom of Card Detail shares: which wheel events
  zoom, the factor of each, the largest level of a page, and the 150 ms after
  which the fingers rest. The note, the picture and the time of media, the
  PDF, and the book use it.
- The editor of Rich looks for the block under the pointer once more at the
  block's right edge, which a magnified page carries past the view, where the
  browser finds nothing; the handles of a block then went. In Card Detail a
  point past the view is looked up inside it, on the same line, clear of the
  scroll bars.

## D110 — What Rich shows of a note is what its file keeps, and Rich offers nothing the file cannot keep (NEW, 2026-11-02)

**Decision.** Every format that Card Detail's Rich editor offers is written
into the note's Markdown file and shows the same after the note opens again,
in Rich, on its card, and in Preview. The note stays Markdown. A format that
Markdown has a syntax for keeps it. A format it has none for is a small HTML
tag inside the Markdown, in one spelling that the card's renderer keeps:
underline as `<u>`, a text or background color of a palette of nine as
`<span style="color:#e8706b;">`, a toggle as `<details>` and `<summary>`, the
width of a picture or a video as `width`, a caption as `<figure>`, a video as
`<video controls>`, a sound as `<audio controls>`. The file keeps only how a
toggle first shows (`open`); folding is the view's. A format the file cannot
keep is gone from Rich, from every menu, key, and path into it: the color of
a block, the alignment of a paragraph, a picture, or a cell, indenting a
block that cannot hold children, Toggle preview, a file's caption, header
rows and columns other than the first row, merged cells, cell colors, and
widths of columns. Rich reads a note as the card reads it, with the card's
own Markdown reader, and edits a block in place when the block, written
back, shows the same on the card and keeps every HTML element, attribute,
comment, and title it has; any other block stays a fixed block and is saved
byte for byte. A block the user does not change keeps its bytes, and so do
the line breaks between blocks that stay neighbours. A Markdown picture of a
video or a sound file is that video or sound everywhere, by the one list of
media files. A link opens its target from the card, Preview, the card's
editor, and Rich, its address read once: a note or a file in Card Detail, a
web address in the browser, a heading in its note. See
[formats of a note](specs/note-formats.md).

**Why.** On 2026-11-02 the user asked whether the Markdown file should stay
the only source of truth ("所以你觉得我们要不要以 MD文件为唯一真相来源呢？")
and what the note's Card Detail, the note made large, should do
("我们现在主要是要解决笔记节点这个 card detail 的问题。（放大版的笔记）"). Measured
that day in a development window of main `af2881912`, with every format
applied through Rich's own menus and the note opened again: underline, both
colors, a block's color, every alignment, Tab on a paragraph, a resized
picture, and a column's width wrote nothing at all; Rich showed them until
the note closed. A toggle came back as a bullet or a plain heading, an
uploaded video as a broken picture, a sound as a line of text on the card, a
`[[` link as plain text, and a file block with a caption as two lines of
text. A link to `my%20file.md` raised a Create File dialog in Preview and did
nothing on the card, and an edit of a paragraph wrote a link with a space in
its address so that it read back as a link to `my`. Rich drew colors in the
editor's light palette, a yellow background at 1.7:1 under the text. Read in
the editor's writer and run in its shipped code, underlining one word of a
bold sentence wrote stray asterisks into the file. All of it has one cause:
Rich offered what its writer could not put into Markdown, and read back with
a reader of its own what the card reads with another. The user approved the
answer that keeps Markdown and adds a tag only where Markdown has no syntax
("可以，那我们开始吧").

**What was set aside.**
- Keeping formats in a store under `.bh/` beside the note (D12, D41): other
  tools and agents would not see them, and the file would no longer be the
  only truth.
- A syntax of BaseHalf's own for underline, colors, or toggles: no other tool
  reads it.
- HTML for the alignment of paragraphs and cells, for the colors of blocks,
  and for merged cells: a note would become HTML that the card's editor
  cannot edit, and a Markdown table cannot merge cells.
- Writing the fold of a toggle into the file whenever it is folded: folding
  to read would change the file.
- Passes around the editor's own writer: its skeleton splits lists and links,
  and its reader would still read back another note than the card shows.
- The editor's own Markdown reader with repairs of its HTML: it reads a
  hand-wrapped list item as two paragraphs, which no repair of its HTML can
  undo, and decoding its text again breaks addresses such as `?id=1&param=2`.
- A toggle written whole on every edit: an edit of one child would rewrite
  every child.
- The editor's dark palette: its backgrounds left the card's text at 1.3:1.
- `![](clip.mp4)` as the form of a video: other renderers draw it as a
  broken picture.
- Mapping a color outside the palette to its nearest palette color: it
  changes what the author chose.

**Consequences.**
- Revises D54 and D65. [Note rendering](specs/note-rendering.md): Status,
  Decision, Scope, rules 1, 6, 15, and 19 to 23, new rules 4a, 6a, 6b, and
  15a, the measured table, the limit on `<details>`, criterion 13, new
  criteria 13a to 13d, and Verification. [Zoom and outline of a note](specs/note-zoom-and-outline.md):
  rules 9 and 18, criterion 9a, and Verification. [Copy, paste, and drop](specs/copy-paste-and-drop.md):
  Copy, Paste, and Card Detail. [The selection agents can see](specs/selection-for-agents.md):
  the text in Rich and criterion 1. [Generation cards](specs/generation-cards.md):
  text inputs, a spoken note, and the player. [Agent skill](specs/agent-skill.md):
  a sixth section of the body and criterion 1, version 11.
  [Architecture invariants](harness/architecture-invariants.md): media in a
  note and the rich projection.
- `BASEHALF_NOTE_HTML_TAGS` is the base renderer's list and `audio`; the card,
  Preview, and Rich's fixed blocks render a note with the same options.
  Preview therefore also shows HTML outside the list as written instead of
  removing it, and a single line break as a line break, as the card does.
- Rich reads with the card's Markdown reader and writes with BaseHalf's own
  writer, which also gives the keys of untouched blocks, the comparison of a
  document to adopt, the text of a copy, and the lines of a selection.
- Videos and sounds inside a note play in the system's controls until files
  in notes (D111).
- Deleted: the alignment, Nest, Unnest, Toggle preview, and comment buttons
  of Rich; Colors and the header items of a block's menu; resizing of table
  columns; renaming a video or a sound; the caption of a file; the empty
  placeholders of media from the slash menu; the editor's Markdown writer and
  reader in Rich; the mark that carried line breaks of table cells through
  that writer.

## D111 — A file put into a note is the note's own, in a hidden folder of its own, and the note links it as any Markdown file links a file (NEW, 2026-11-03)

**Decision.** A file put into a note from outside the workspace is copied into
the note's own folder in a hidden store, `.bh/attachments/<folder>/<file>`, at
the note's home: the nearest folder at or above the note that holds `.bh/` or is
the root of a git repository, usually the workspace folder. The folder's name is
10 random letters and digits, never renamed or moved. The note links the file
with a plain relative Markdown link, written with one encoder; every place reads
it literally from the note's folder. An item already in the workspace is linked
where it is. A picture without a name is named by the time it was put in, and a
taken name gets a number. `.bh` is hidden at every depth. Nothing deletes a
note's file at once: a file that no text file has mentioned for 30 days goes to
the Trash, a whole folder as one item. A move to another depth corrects only the
route of a store link; a copy that BaseHalf makes gets its own clones. In a
note, its pictures, videos, and sounds are edited in place, so Rich offers no
item that opens them elsewhere and no label names Card Detail; a file block
offers Open. The setting `basehalf.editor.attachmentsDirectory` goes. See
[files in notes](specs/files-in-notes.md).

**Why.** On 2026-11-02 the user asked where a note's files should live
("但是 attachment 在哪儿存着呢？你觉得我们从产品层面思考，应该使用什么样的方案？"), pointed at
the workspace folder's own `.bh/` ("其实我想的是放到这个文件夹专属的 .bh 里面"), asked
whether many hidden folders are common, and asked for a final scheme after a
first one did not feel right ("我感觉还是不太对，请你帮我再仔细想想方案"). Four designs, three
judges, and three reviews that raised 44 issues led to this scheme; it was
held back until the formats of a note (D110) were done. On 2026-11-03 the user
found that a file stays after its block is deleted ("插入以后又删掉，attachment 里面就会永久保留"),
that the shared folder mixes the files of every note ("只是把所有工作空间里的文件混在了一起"), that
the files should be hidden ("我总觉得这个 attachment 应该变成隐藏文件"), and that a picture in a
note should be edited in place, not opened in Card Detail
("这个 Card Detail 太不严谨了… 应该直接支持原地编辑就行了呀"), and approved the work.

**What was set aside.**
- The shared `attachments/` beside the note and its setting: every note of a
  folder shares it, it shows as a folder card, and nothing follows a move.
- Each file as a card beside the note, and a visible folder per note: turned
  down twice; every rename would move a folder.
- A hidden folder, or a `.bh/`, in every folder: hidden folders everywhere, and
  agents take a folder with `.bh/` for the workspace.
- `.bh/mirror/<note path>/`, or any store keyed by the note's path: the mirror
  moves only small files with known names and deletes unknown files with the
  kept versions, and a path in the link changes with every rename.
- A folder named after the note: the name goes stale at the first rename.
- The note becoming a bundle folder at its first file: the note changes kind
  and path, and every other tool shows a note named `text`.
- Workspace-relative or root-anchored links, and resolving a link by its key
  whatever its route: other tools would show what BaseHalf does not, or the
  reverse.
- Files shared across notes by their content: sharing contradicts one owner
  per note.
- Deleting a note's files with the note or when its editor closes: it breaks
  undo after close, Put Back, `git restore`, and a paste of a cut block.
- `untitled.png` for screenshots: two machines or branches would pick the same
  name.

**Refines.** D110: a file chosen from the slash menu goes into the note's
folder. D104: a note's editor links items of the workspace where they are, as
the input row does. D82: a deleted note's files leave by the 30-day rule. D41:
BaseHalf writes `.bh/.gitignore` at its own text, and removes the two lines
early versions wrote into a user's `.gitignore` only after the user confirms.

**Finished (2026-11-03).** A route correction joins the step of the move,
with its undo source, so that one undo where the move was made takes back
both and asks nothing (D89). A note moved outside BaseHalf into another home,
or whose files are only in a store beside it, gets clones of its files, not a
route into another repository's store. A copy of blocks that are all files
also puts the files on the clipboard, as D104's copy of items does, and a
copy out of Source names its note, so that Rich rebases it as it rebases
blocks. The selection record names a note's file by its own path, and the
skill says which note it belongs to: the `file` and `note` fields of the
2026-11-02 scheme were to keep an agent's picture for a note out of the
store, and the skill now puts it in the note's folder (files in notes,
rule 47).

**The gaps closed (2026-11-03, evening).** What the stages had left open was
built before the work went to the user. A note made from text copied out of
another note is a copy of that note: its links are read from the note the
copy names, and its files are cloned into a folder of its own, as Duplicate
gives them; the window reads that name from its own data on the clipboard.
A note moved outside BaseHalf down into a repository, whose links still lead
into the store of the home it left, gets clones in the repository's store,
as a note moved there in BaseHalf does: a repository holds what its notes
show. An undo of a move takes back its correction first, while the note is
still where the move put it, and a redo makes it again after the move: the
undo had moved the note back first, lost the correction with the note's
closed model, and corrected the note again as a step of its own, which took
the redo away. A move made without an undo source, as an extension makes one,
gives its correction none, so that the canvas never takes back a move it did
not make. A window that stays open for days scans for unmentioned files once a
day, as a window that opens does. The git notice is checked in the smoke, on
a repository the step makes, and in the real window. See
[files in notes](specs/files-in-notes.md), rules 29 to 31, 33, 34, and 37,
and criteria 15 to 17.

## D112 — A double click edits a note on its card wherever it lands, and a note's videos, sounds, and files look on the card as BaseHalf shows them (NEW, 2026-11-03)

**Decision.** A double click anywhere on a note's card edits the note on the
card, for a note of up to 128 KiB. On a block that the card's editor cannot
edit, a picture, a video, a sound, a table, code, a toggle, or any other fixed
block, the caret goes to the end of the nearest block it can edit before the
block, or else to the start of the nearest one after it, and a note without
such a block gets an empty line after its last block that the file keeps only
once something is typed into it. Card Detail opens from the card's Expand, and
for a larger note. In the card's editor a fixed block is one unit: a click
selects it, Delete or Backspace removes it as one step of undo, Copy and Cut
take its Markdown, a paste of it puts the same block back, and a letter typed
while it is selected starts a paragraph after it. Its size, its caption, its
file, and a toggle's children stay Card Detail's. On the card, in the card's
editor, and in Preview, a video of a note shows its first frame and a sound
its glyph with BaseHalf's own bar, the bar of a video's card, played with its
sound by the bar's play and never by the pointer; a paragraph that is one link
to a file shows as Rich's file block, the file's icon beside its name, and
opens the file on a click. Rich's own file block gets that layout back: the
editor's file block carries no mark of a file block, so its icon stood above
its name in a box as wide as the name. A press on a resting note still moves
its card, also on a video's picture; only a player's bar takes presses. See
[formats of a note](specs/note-formats.md), rules 52, 81, 82, and 82a, and
[note rendering](specs/note-rendering.md), rules 4a, 11, and 25.

**Why.** On 2026-11-03 the user reported that a double click on the card of a
note with a picture made the note large instead of editing it ("如果我在笔记里面
插入了图片，双击画布上的笔记卡片时会直接放大，而不是进入编辑状态"), and asked how a
note's pictures, videos, and other files should show on its card and be
edited there ("在画布上面的预览显示逻辑应该是怎样的？", "预览的编辑逻辑应该是怎样的？").
The card's editor refused to open on a block it could not edit, and then
opened Card Detail, by the rule that D110 had written for a toggle; on the
card a note's video and sound played in the system's controls, unlike every
video and sound card, and a file was a line of link text where Rich shows a
file block. The user approved the answer: a double click always edits on the
card, a fixed block is one unit there, and the card draws a note's media as
BaseHalf draws them ("没问题，你可以开启多 agent 去并行完成这些任务，越快越好").

**What was set aside.**
- Opening Card Detail on a double click of a fixed block (D110, criterion 23):
  the card is where a double click edits, whatever block it lands on.
- Putting the caret at the point of the double click: on a fixed block there
  is no place to type, and the editor would select or replace the block.
- A video that plays under the pointer inside a note, as a video's card does:
  a note is read, and a picture that starts as the pointer crosses it would
  move under the reader's eyes and pause others.
- The system's own controls for a note's video and sound: they differ from
  every other player of the canvas, and their presses never reach the card.

**Kept playing (2026-11-03).** A note drawn again keeps its players. Preview
draws a note again at every change of it, the card's editor after a change
made elsewhere, and the card at rest when its file changes; each drawing made
players of its own, so that a video stopped at every change, as when an agent
wrote to the note while the video played. Now a video or a sound whose block
is still in the note goes on playing through the change, at the same place and
with its sound as it was, and one that stands keeps its frame: in the real
window, at a load of 25, a video that played on the card at rest, in the
card's editor, and in Preview, and a sound, went on through four writes from
outside on every frame, 2.70 s of play in 2.70 s. Two faults found with it
were fixed the same day. Rich's page read the relative address of a note's
picture, video, or sound from its own address wherever its editor made an
element for itself, as when it read a note, drew a picture before it had read
the picture's address, or copied a picture, and the window refused each such
request; it now reads them from the note's folder. And a reveal of a place in
Rich, as when Card Detail opens a note at a heading, scrolled the parts of the
window around Card Detail with the note, so that the canvas stood a few pixels
higher once Card Detail closed, 4 in the smoke's window, which is how a note's
card came to look scrolled after a round trip through Card Detail. See [note
rendering](specs/note-rendering.md), rules 4b and 6c and criteria 13e and 13f,
and [formats of a note](specs/note-formats.md), rules 52 and 56 and criterion
35.

## D113 — A picture in a note is edited where the note shows it, with the editor of its card (NEW, 2026-11-03)

**Decision.** A picture in a note in Card Detail is edited where the note
shows it. Edit, first in the picture's toolbar, makes room under the picture
for the tools, and the window draws the editor of the picture's card over the
picture, at its place and its size, editing: the crop frame, free or to a
ratio, Turn Left, Flip, the Straighten dial, the line with Revert to
Original, and Done at the end of the tools. Done, Escape, and a press
elsewhere in the note go back to the note, which shows the file as edited at
the width the picture had, as the editor glides to it and the room closes.
The edit is the edit of the file the note links, kept as a card's edit is
kept, its original and record its card information; the note's text does not
change. While the editor is open its changes are steps of its own; at Done
the whole edit is one step of the note's undo. The menu of a picture has no
Open in Card Detail. Videos and sounds follow in a later decision. See
[formats of a note](specs/note-formats.md#editing-a-picture-in-its-note) and
[editing media](specs/media-editing.md#editing-a-picture-in-its-note).

**Why.** On 2026-11-03 the user found Open in Card Detail in the menu of a
picture in a note made large, and asked for editing in place instead
("进入放大版的笔记后，右键图片会有一个 Open in Card Detail。这个 Card Detail 太不严谨了，而且我们似乎也不应该是这样的产品逻辑吧？应该直接支持原地编辑就行了呀"),
and approved the plan of Edit in the picture's toolbar, the card's tools on
the picture in the note, Done back to the note, and one step of undo
("没问题，你可以开启多 agent 去并行完成这些任务，越快越好"). Measured that day in a
development window of `2583c6805` with the change, on a 1600 × 1000 picture
shown 712 × 445 in a note: the room opened in the frame of the press, 4 to
8 ms after it; the editor showed 18 to 27 ms after the press, in the second
or third frame, its picture 0 px from the note's (31 ms in the smoke at a
load of 25, with one frame more in which the editor lays out its picture
hidden); a corner dragged over 82
frames stayed under the pointer on every frame, 0 px off; and on no frame of
Edit or Done was neither picture drawn. Done after a crop of the same shape
left the editor 52 ms later; after a crop to 971 × 1000 the editor glided from
432 × 445 to 712 × 733, the note's picture growing under it in step and the
text under it moving with it, and went 243 ms after Done, 0.4 px from the
note's picture. The picture's file held the crop, its card information the
original and the record, and the note's file did not change.

**What was set aside.**
- Open in Card Detail from the picture's menu: it leaves the note for a view
  of the file alone, and a picture that the note keeps (D111) is no card
  that the user knows.
- Drawing the crop view inside Rich's page: the page's bundle has no
  translations of the window, and the editor's menus, hovers, writes, and
  records would be built again for the page and kept in step with the card's.
  The window draws the card's own editor over the page instead, in a layer of
  Card Detail's rich projection.
- A new file for each edit, with a new link in the note: the note's text
  would change at every edit, and a picture of the workspace linked where it
  is would no longer show on its card as it shows in the note.
- Each change a step of the canvas undo, as on the picture's card: Command+Z
  in the note would not reach it, and Undo on the canvas later would change a
  picture of a note out of sight.
- An editor in a dialog or on a page of its own: it is not editing in place.
- Room above the picture as well: the picture would move when Edit is
  pressed. The editor draws in the picture's box, and the margin around it
  shows the note.

**Consequences.**
- [Formats of a note](specs/note-formats.md): Decision, rules 3 and 78, new
  rules 52a to 52g, new criteria 31 to 34, and Verification.
  [Editing media](specs/media-editing.md): Decision, "Changes save
  themselves", the new section "Editing a picture in its note", new
  criterion 39, and Where this lands.
- Rich's page and the window speak new messages: `editPicture` from the page
  with the picture's box, `pictureEditEnded` with the file's version,
  `pictureLaidOut` with the picture's box at that version, `showPicture`,
  `pictureShown`, and `endPictureEdit` for a press in the note. The page loads
  a version of a file by an address of its own
  (`?basehalfVersion=<mtime>-<size>`), as the canvas does.
- Files a note keeps (D111) are edited as files of the workspace are: their
  originals and records are card information of the stored file, which
  retention keeps while the file is kept and removes with it, and which a
  copy of a note that clones its files clones too.
- Undo of the note holds the choices before Edit and after Done in a map of
  the note's shared document that is never written to the file; its undo and
  redo set those choices through the media edit service, with no step of the
  canvas.

**Finished (2026-11-03).** A picture that an edit cropped or straightened is
edited from its whole original: once its editor shows over the note's
picture, the picture glides out in 200 ms until the whole original fits the
picture's box, the frame on the part kept and the rest dimmed around it, as
the editor of its card shows it once a corner pushed to the edge has brought
the whole picture in (D97). Before, the rest stood in the margin around the
box, where the note shows, so what a crop had left out could not be seen. A
change then comes to rest as on the card, the part kept as large as fits the
box. The note's own picture hides under the editor once the editor shows, so
that where the editor's picture is smaller than the box the note's background
shows, dimmed with the rest. A picture whose editor would not fit the view,
the tools and the line under it, glides at Edit to as large as fits between
the top of the view and the room above its bottom, so that the tools never
fall below the view, which does not scroll while the editor is open; Done
glides it back to the note's picture. Measured that day in a development
window at a load of 30, on the crop that keeps 971 × 1000: the editor showed
73 ms after Edit, its part kept 0.3 px from the note's picture, and the whole
original fit the box 263 ms after Edit, 712 × 445 with the frame 432 × 445,
on no frame neither picture drawn; one drag onto the original's corner took
the whole 1600 × 1000 back. A picture 712 × 1112 in a view 655 px tall
glided in 190 ms to 335 × 523, the line under the tools ending at the view's
bottom and the picture 0.13 px off its middle across, and Done glided it
back to 0 px.

Set aside:
- Fitting the whole original into the box from the first frame: the picture
  would jump at Edit.
- Drawing the rest of the original around the box, over the note, at the
  scale of the part kept, as an editor of documents shows a picture's crop:
  the rest of a picture cropped to a tenth would cover the note many times
  over, the frame would need room in the note that the note does not give,
  and the note's text would hide under it.
- Keeping the whole original at rest while editing: the card's frame comes to
  rest as large as fits, and its drag inside the frame, its dial, and its
  pinch work from there.
- Letting the tools of a tall picture float over its lower part, the picture
  at its size: the frame's lower handles would stay out of the view.

## D114 — A video and a sound in a note are edited where the note shows them, with the editors of their cards (NEW, 2026-11-03)

**Decision.** A video and a sound in a note in Card Detail are edited where
the note shows them, as a picture is (D113). Edit, first in the toolbar and
in the menu of the video or the sound, makes room under it, and the window
draws the
editor of the file's card over it, at its place and its width, editing. A
video's is the player of Card Detail at the video's box, playing the
original of an edited video from the frame the note showed, its own
controls given way to the edit bar under it: Play and the frame viewer of
the whole original, the part kept in its yellow frame with its handles, and
the playhead inside it (D99, D102, D103); the line with Revert to Original;
and Done at the end of the line. A sound's is its card's waveform at the
sound's place and width, 112 px tall, with the trims at its ends outside the
handles, the playhead, and a selected stretch with Delete; Play with the
time under it and Done at the end of that row; and the line. Space, the
arrow keys, Home, and End play and move the playhead as in Card Detail.
Done, Escape, and a press elsewhere in the note go back to the note, which
shows the file as edited at the time the editor's playhead stood, and the
room closes as the editor goes. The edit is the file's, kept as a card's
edit is kept: for a file the note keeps (D111), its original and record are
the stored file's card information. The note's text does not change. While
the editor is open its changes are steps of its own; at Done the whole edit
is one step of the note's undo. The menu of a video and a sound has no Open
in Card Detail, as D111 left it. See
[formats of a note](specs/note-formats.md#editing-a-video-or-a-sound-in-its-note)
and [editing media](specs/media-editing.md#editing-a-video-or-a-sound-in-its-note).

**Why.** On 2026-11-03 D111 took Open in Card Detail from the menus of a
note's pictures, videos, and sounds, and D113 gave a picture Edit in place
with "Videos and sounds follow in a later decision": a video or a sound in a
note could no longer be trimmed at all, while the code of Rich's menu said
that they were edited in place. The user's rule for the picture was editing
where it is, not in a view of its own ("应该直接支持原地编辑就行了呀"), and
the editors of a video's and a sound's card are the ones the user knows.

**What was set aside.**
- Open in Card Detail for a video and a sound: D113's reasons.
- Drawing the editors in Rich's page: D113's reasons, and a video's frames
  are read and encoded by the window.
- A video that glides smaller to make room above its edit bar, as in Card
  Detail (D102): in a note the room opens under the video, which keeps its
  place and its size, as a picture does.
- A waveform as tall as in Card Detail, 30% of the view: a note's sound
  shows as a bar, and the least height of the waveform, 112 px, shows its
  phrases at the width of the note.
- Edit and Done in Card Detail's header for a note's media: the header
  belongs to the note.
- Edit in the toolbar only, as for a picture: the system's control of a
  sound's bar takes every press of the pointer, so that a press never
  selects a sound to show its toolbar; Edit stands first in the menu of a
  picture, a video, and a sound too, one place for every kind.

**Measured** that day in a development window at a load of 14, on a note
with a 6 s video of 1280 × 720 shown 712 × 400.5 and a 5 s sound: the
video's editor showed 49.5 ms after Edit, its picture 0 px from the note's,
the text under it 100 px lower in the frame of the press, and on no frame
was neither the note's video nor the editor's drawn; the end handle, once
past the frame viewer's threshold of a drag, kept to the pointer on every
frame, 0.01 px; Done took the editor away 73 ms later, the file 4.07 s
long with `original.mp4` and `edit.yaml`, and the note showed the new
version; one undo of the note put back the 6 s. The sound's editor showed
in 36.8 ms at its bar's place, 0 px, the text under it 142 px lower, and
Done took 258 ms as the editor closed over the bar, the file 3.05 s long.
Space played and paused the part kept, Right moved the playhead a second,
and after Escape the note's video stood where the playhead had.

**Consequences.**
- [Formats of a note](specs/note-formats.md): rule 52g, new rules 52h to
  52k, new criteria 39 to 42, and Verification.
  [Editing media](specs/media-editing.md): the new section "Editing a video
  or a sound in its note", new criterion 40, and Where this lands.
- The editing of a picture in its note becomes the editing of a note's
  media: the messages of D113 become `editMedia` with the kind of the media
  and the time its element stands at, `mediaEditEnded` with the time of the
  playhead, `mediaLaidOut`, `hideMedia`, `showMedia`, `mediaShown`,
  `endMediaEdit`, `applyMediaChoices`, and `mediaVersion`; the note's map of
  edits for its undo holds the choices of any media file.
- The waveform of a sound says when its bars are drawn, as the picture of
  the crop view does, so that the editor over a note's sound shows once it
  is drawn.
- A note's player on the card, in the card's editor, and in Preview plays a
  file that an edit in the note or its undo changed from an address that
  names the file's version, and one that stands is played anew: a player
  handed from one drawing of a note to the next by its address would keep
  the version it loaded.

## D115 — The files the system makes stay out of git, by a rule only this repository on this computer has (NEW, 2026-11-04)

**Decision.** When Source Control finds a repository, BaseHalf adds
`.DS_Store`, `._*`, `Thumbs.db`, and `desktop.ini` to its `info/exclude`, once,
with no question and no notice. See
[files the system makes](git-scm-github-gitgraph.md#files-the-system-makes).

**Why.** The owner saw `.DS_Store` in Changes and asked whether initializing a
repository leaves anything out. It did not: Initialize Repository runs
`git init` and nothing else, so Stage All Changes would have committed the
file, and most of BaseHalf's users do not know git. Git's own guidance sorts
rules by who needs them: `.gitignore` for rules everyone shares, `info/exclude`
for rules that need not be shared. What a system leaves in a folder is of this
computer.

**Consequences.**
- D35 and D36 stand: BaseHalf creates and edits no `.gitignore`. `.bh/.gitignore`
  is no longer the only file with ignore rules that BaseHalf writes.
- The rule does not travel. A clone on another computer gets it when BaseHalf
  opens the clone, and someone using other tools can still commit these files.
- A file already committed stays tracked, and BaseHalf does not remove it.

**What was set aside.** A `.gitignore` written at Initialize Repository: shared
with everyone, but a file in the project that nobody asked for, against D36, and
of no use for a repository that was cloned. The user's global ignore file: it
would change every repository of the computer, also those that have nothing to
do with BaseHalf.

## D116 — A setting shows `.bh` in Files, and only there (NEW, 2026-11-04)

**Decision.** The setting `basehalf.files.showHiddenFolder`, off by default, shows
`.bh` in Files. The canvas, Search, Quick Open, and the `[[` menu go on leaving
it out. A click on `.bh` or a folder under it only opens it in Files, and a file
under it opens over the canvas on show. See
[workspace state](specs/workspace-state-and-legacy-cleanup.md).

**Why.** The owner looked for a file put into a note, did not find it in Files,
and asked for a choice. VS Code's `files.exclude` cannot give it: without its
`**/.bh`, `.bh` also comes back in Search and Quick Open. Files clicks open
folders on the canvas, which would have laid out BaseHalf's own folders as
cards, so a folder under `.bh` now has no canvas at all.

**Consequences.**
- Refines D41: BaseHalf still assumes users never open `.bh`, and no message or
  button sends anyone there. Someone who asks can look.
- What is under `.bh` can then be renamed, moved, and deleted in Files, as it
  always could in a file manager. BaseHalf recovers as from a change made
  outside it (D40).

## D117 — The menu of blocks in a note is short enough to read, and a line its add button made is there only once it holds something (NEW, 2026-11-04)

**Decision.** The add button and `/` open one list that BaseHalf draws itself:
one-line rows of 30 px in a surface 280 px wide and at most 428 px tall, drawn
as BaseHalf's other menus are, with what typed at the start of a line makes each
block at the row's right end. Its order is Paragraph, the first three headings,
the lists, Quote, Code Block, Table, and Divider; then Image, Video, Audio, File,
and Link to File, a row for the list of `[[`; then the toggle headings, the last
three headings, and Emoji. One row is lit, and the pointer's moves and the keys
move that one. Letters rank the rows and hide the group names. The list opens
under its line when 240 px or more is there, or when more room is there than
above, and stays on its side until it closes. Beside a block with children
showing, the add button's new line is their first child, directly under the
button. A new line that still holds nothing when the menu closes goes, and the
note, undo, and redo are as they were; a block chosen from the menu is one step
of undo with its line. All of Rich's menus and toolbars take BaseHalf's theme. See
[the menu of blocks in a note](specs/note-block-menu.md).

**Why.** On 2026-11-04 the user said that the add button's menu of the note in
Card Detail had problems, and left the judgment to me ("请你自行判断，做出选择，迭代这个菜单栏").
The menu was the editor library's with BaseHalf's items behind it, and a look at
it in a window showed four causes under what looked wrong. Escape did not close
it: the editor marks every Escape as used, and since D110 a key the editor used
stops at the page's root, before the list's listener on the document, and the
smoke pressed Escape without looking. It wore no theme,
because the library sets its theme on the editor's root and BaseHalf draws the
menus on another element. Its rows and order were made for showing what a block
is once: 49 px a row and a second line each, so that 1,286 px of list met a view
of 795 px. And the add button changed the note before the user had chosen: the
line it made stayed after Escape, though the file does not keep an empty line,
so what Rich showed differed from the file, which D110 rules out, and it was a
step of undo of its own, which D82 rules out for one thing the user did.

**What was set aside.**
- A filter field inside the menu, with the note untouched until a choice. It
  makes undo trivially exact, but a user who clicks the button and starts writing
  would write into a field; and `/` would still filter in the line, so there
  would be two ways of filtering.
- Marking the new line as outside undo until it is kept. Then undo after letters
  typed into it leaves an empty line that no undo takes away, a common sequence,
  to save a redo in a rare one. The line is a step of undo while it stands, and
  the menu puts the undo and redo lists back if it goes.
- A grid of icons on top of the list, as some notes products have. Two kinds of
  keyboard movement in one list, and icons that need a tooltip to name them.
- Rows of recent or suggested blocks: state outside the file for a saving of two
  letters, and a list whose order moves is one the eye cannot learn.
- Key combinations at the right end of a row. A note is Markdown, and the form that
  makes the block is what the file stores, in fewer keys.
- Hiding the rarer rows until letters ask for them: nothing has to be explained if
  every block is in the list and the rare ones come last.

**What the check showed.** Measured in a window of 1130 × 795 points: the list went
from 9 rows in 488 px with Media below the fold after 12 more rows, to 12 rows, the
name of Media and Files, and half its first row in 428 px; the current row went from a shade darker than the
menu to the theme's selection color, the same as the prompt's reference menu.

**Consequences.**
- [Formats of a note](specs/note-formats.md): rules 5 and 49 name the new spec.
  [Development harness](harness/README.md): a route for it.
- `extensions/basehalf/markdown-rich-src/noteBlockMenu.tsx` holds the menu and the
  add button, and `noteAddedLine.ts` the new line, so that the bundle test runs them.
- The bundle test mounts the real menu, and the smoke has steps `note-block-menu-*`.

## D118 — A code card shows its file as the editor does, and the languages' grammars run (NEW, 2026-11-04)

**Decision.** The card of a code file shows the file from its first line in the
editor's colors, with its indentation and blank lines, at the editor's tab width,
and without wrapping. Nothing is skipped: imports and a license header stay. A note
and any other text keep their cards. For the colors, BaseHalf runs the 46 of VS
Code's own extensions that hold only a language and its grammar and have no code to
run. Markdown's and the prompt language's stay out, so that a note has no colors,
neither on its card nor in Source. No language service runs. See [note
rendering](specs/note-rendering.md), rule 33.

**Why.** On 2026-11-04 the owner said that code and notes had run together on the
canvas, because notes are in one color, and asked whether code should have color. A
code card and a `.txt` card had no style between them, and every line was trimmed, so
that code had lost its shape. All code was also Plain Text in Card Detail and in a
diff, for a reason no decision asked for: the allowlist of D22 and D76 was written
for extensions that run code, and left out extensions that have none. The owner then
settled the two questions I raised. About imports on a card: "笔记是笔记，代码文件是代码文件".
About skipping a license header: "代码文件我们像 VS Code 那样显示就可以了呀". Skipping it had
looked needed because nearly every card of this repository showed only that header,
but that was the wrapping: without it the header takes 5 of a card's 12 lines.

**What the check showed.** In a dev window with a load of 3 to 4: 46 grammars left the
window's start within noise (ready at 1173 to 1232 ms against 1186 to 1231 ms), with
24 ms more for loading extensions. The first card of a language cost 1 to 28 ms for
its grammar and 0.3 to 46 ms for the first tokenizing, once per window, and later
cards at most 0.5 ms. Pan and zoom over 107 colored cards, 3 alternating rounds of
about 640 frames: median 8.3 ms on both sides, and 2 to 4 frames over 33 ms on both.

**What was set aside.**
- A darker face for code cards. At 27% the card merges into the canvas, and a note's
  background already means something.
- Skipping imports, or going to the first function. It needs a rule per language, and
  a code file is what it is.
- Coloring a note's Source. A note is not code.

**Consequences.**
- [Built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md): rule
  10 names what runs, which revises D22 and D76 for these extensions only.
- Card Detail's editor and every diff have the colors of their language.

## D119 — A change is a state of a file, and its diff is a view of its Card Detail (NEW, 2026-11-04)

**Decision.** A card goes on showing its file, and a changed file's card has the letter
and color of Files on its name and a bar on its left edge of 3 screen pixels at every
zoom. Card Detail has a Changes view while the file has an earlier version to compare,
never as where a file opens by itself: VS Code's diff for text, and the two versions
side by side for a picture, a video, or a sound. A click on a changed file's row in
Source Control opens that view, and a click on the letter does too. The changes of all
files stay VS Code's multi-file diff, without files under `.bh` and with no file left
out silently. See [the changes of a file](specs/changes-of-a-file.md).

**Why.** On 2026-11-04 the owner asked how a diff should work in the product, and asked
for a study of VS Code's source. VS Code separates where the
changes are (colors and letters), one file (a row, a title action, and marks beside
lines), and all files (the multi-file diff). Its window for agents makes the multi-file
diff the first thing a click opens, and does not use a modal editor on the desktop; a
modal editor here would cover the Agent Area. BaseHalf's text diff was already good.
What was wrong was around it, and a measurement in a window listed ten things: warnings
for pictures, a plain editor for new notes, 9 of 12 files in the multi-file diff, a
click on a file's row that closed its own diff after 7 frames, Escape, the path, no
trace in Card Detail or on cards, and no selection for agents. They have one cause: a
file opens in Card Detail (D20, D22), and the rows of Source Control were the one
common way left to the fallback editor. The owner then left the choice to me ("我相信你的
判断，你来决定吧").

**What the check showed.** In a window on a repository with every kind of change: the
diff widget that the multi-file diff embeds has working Stage Block and Revert Block, so
embedding it in Card Detail keeps them; a diff goes to one column by itself in a center
of 836 px. Card Detail's views can be registered, so Changes is one more of them. Among
2,803 changes of code files in this repository's history, the first change is in a
card's first 12 lines in 21%, and the whole change fits 12 lines in 31%. Typing in the
view also showed that spaces never arrived in a VS Code editor while a canvas was
shown, in Source and in the commit message box too: the canvas library holds Space for
panning everywhere but in fields and what is contenteditable, and the editor's input
element is neither. That is a fault on main as well, keyed over CDP and not from a
physical keyboard. The element now says that it takes text, with the library's own
class `nokey`.

**What was set aside.**
- Patching VS Code's editor for each of the ten. Each is small, but two surfaces for one
  file stay, and notes, pictures, and selections each need an exception.
- A modal editor, which needs almost no code and covers the Agent Area.
- A card's preview showing its first change. Cards would change face at each commit, a
  person who rarely commits would have a canvas of diffs, and it cannot work for notes
  and pictures. See [why a preview does not show changes](specs/changes-of-a-file.md#why-a-preview-does-not-show-changes).
- Admitting VS Code's image and video preview extension, which works without code but
  only in the fallback editor, and is more than a grammar.
- A canvas for reviewing a change across folders. It breaks a folder being a canvas, and
  nothing yet shows that it is needed.

**Consequences.**
- [Git, SCM, GitHub, and GitGraph](git-scm-github-gitgraph.md) says what rows open;
  [the selection agents can see](specs/selection-for-agents.md) gets `committed: true`,
  and the agent skill says what it means.
- A new folder `changes/` in the [code organization](harness/code-organization.md).
- The first change floating over a card while the pointer rests on its mark is the next
  step if marks turn out not to be enough. It changes no card.

## D120 — An editor shows what an edit is and says nothing of it, and Revert to Original is a button of the header (NEW, 2026-11-04)

**Decision.** Nothing in BaseHalf says in words what an edit is. The sentence
"Cropped to 368 × 380 · Revert to Original" under the editors is gone: the
picture, the crop frame, the handles, and the waveform show the edit. While an
edited file is edited in Card Detail, **Revert to Original** is a quiet button
after the file's name at the left of the header, with Done at its right. In a
note, where the header is the note's, it stands in the line under the editor,
in the same look. That line says only what nothing else can show: "Saving…",
that a video lost its sound, and the failure of a write. The panel of a
generated card says "Edited", or "Image 2 of 4 · Edited", and not how. A copy of
a generated file says nothing of being a copy. See
[editing media](specs/media-editing.md#revert-to-original) and
[generation cards](specs/generation-cards.md#the-panel-of-a-card-with-its-file).

**Why.** On 2026-11-04 the owner found that line strange, in more than one
place, and then ugly, and said of the revert: "甚至都不知道该不该还原这一步".
Three things were behind it:
- The sentence read the edit record aloud, as the panel did ("Edited: Turned ·
  Cropped to 1600 × 900."). What it said is in sight while editing, and a size
  in pixels means nothing to someone cropping by eye.
- A link right under the last change reads as a question about that change,
  when it takes back the whole edit.
- A desktop photo app, which D102 follows, has a plain button at the left of
  its toolbar, apart from Done at the right, and no words about the edit.

"A copy. This is what made the original." and "This image is a copy of a
generated image; this is what made that one." were the same kind of text: the
file is what the record made, so they told nobody anything to act on.

**What was set aside.**
- Dropping Revert to Original: a phone's photo editor and a desktop photo app
  both have it, and once the window has closed, undo no longer reaches an edit.
- Beside Done: it asks nothing, so a press that misses Done would take back the
  whole edit.
- Under the editor, without the sentence: it would still read as being about
  the last change.
- Nothing in the panel: what the panel shows is what was sent, "5s" for a video
  now trimmed to 3 s, and New Version makes a draft from it. One word says why
  the card differs, as a file's state says "modified" and not what changed.

**Consequences.**
- Revises D85, which put Revert to Original in the line under the editor, and
  D102, where that line said what is kept: while a video is edited no label
  says it now, as in the app it follows. A sound keeps the length on its
  waveform.
- `copyOf` stays in `made.yaml`; the window says nothing of it.
- [Layout controls](specs/layout-controls.md#card-detail): the header holds the
  button.

## D121 — A code card is a small window on its file, and Source is VS Code's editor (NEW, 2026-11-05)

**Decision.** A code card shows its file with line numbers, can be scrolled to the file's
end where it stands, and is edited on the card with a double click, as a note is; Card
Detail opens from its Expand. A change is a mark beside its lines, and a thin ruler at the
card's edge says where in the file the changes are. A file has one place while the window
is open, shared by its card and its views, so a reader who closes the Changes view finds
the card at what they read. Source is VS Code's editor with all its features that need no
language service, and the settings `editor.*`: minimap, Find, folding, sticky scroll,
marks and their inline diff, the status bar, and the commands of the palette. See [a code
file on its card and in Card Detail](specs/code-cards.md).

**Why.** On 2026-11-05 the owner tried the code cards of D118 and wrote: "代码预览，我在卡片上面并不可以编辑啊，也不可以滑动", "点了 Changes 里面之后，画布上面的卡片预览要有什么变化？", and "那个很宽的滑条就没有了", and that VS Code's logic should be
followed in its core, not to the letter, "因为我们已经是两个产品了", leaving the choices to me.
Measured next to VS Code 1.144, the cause was one: Source was built on the simple editor
VS Code uses for an input box, which has no Find, folding, minimap, or marks and reads no
settings, and a card was built as a picture of a file's head. I took four things as the
core of VS Code's editor: the file stays, a change is a mark beside its lines, you can see
where you are, and what shows can be scrolled and edited where it shows.

**What stays BaseHalf's own.** A canvas holds hundreds of files, so a card is a drawing
until it is touched, and no editor runs on it until it is edited. A wheel gesture belongs to
what it began on, and below 50%, where a line can no longer be read, to the canvas. A card is
recognized by its face, so no card moves by itself because its file changed: only reading a
change moves it.

**What was set aside.**
- A live editor on every card, or on the card under the pointer. A real editor on a card
  would give scrolling and colors for nothing, but it costs tens of milliseconds to mount
  while the pointer crosses a canvas, and a face needs to match it anyway for the moment
  it comes.
- A minimap on a card. A card's width goes to its code; the ruler says where things are, and
  Card Detail has the real one.
- A card that shows its first change by itself. Rejected in D119 for the reasons there, and it
  would take a reader away from what they read.
- Language services. D118 stands: an agent answers those questions.

**What the check showed.** In a real window next to VS Code 1.144 at a load of 3 to 5. Source has
the minimap at the width VS Code gives it, the same ruler and margin, and the mark's inline diff;
Source and Changes keep the line to within one in both directions. On a card, the same line stands
at the same pixels at 72%, 100%, and 150% when its editor comes and goes, also with the text moved
sideways, and a mark stands where the editor's comes. A folder of 120 code cards, 30 of them changed,
draws in 287 ms against 282 before this, with 23,092 nodes against 22,221 and a heap of 279 MB against
240, and its 30 sets of marks are there after 2.8 s. Panning it is as before: p50 8.3 ms, p95 about 10
ms at 120 Hz, no frame over 33 ms and no long task. A file of 30,000 lines scrolls on its card at p50 8.3
ms, p95 10.1 ms, and its lines have their colors at once when it stops.

A review of the first version by an agent that read only the code found 16 real faults after every suite
was green, among them a card that lost its place when it came back into view, a press during the reading
of a large file that opened Card Detail, Enter under Card Detail that edited a covered card, an input
that closed the tabs of a file when it was disposed, and an input method's candidates far from the caret
away from 100%. Breaking the compiled code one way at a time then found that 6 of 35 ways passed the smoke on
broken code, because the card already stood where they looked or because they read only frames with the same
text. All were strengthened and fail now.

**Consequences.**
- D118's "no line numbers" and "does not scroll" are revised.
- A double click on a code card no longer opens Card Detail, and neither does one on an empty
  code file, which has line 1 as in the editor. Enter edits a selected code card, and Expand opens
  Card Detail, as a note has them.
- [Canvas wheel gestures](specs/canvas-wheel-gestures.md) and [the changes of a file](specs/changes-of-a-file.md)
  follow.
- Two of VS Code's files, the editor service and the status bar, read Card Detail's text editor
  when no editor pane has one ([the upstream record](vscode-upstream.md)).
- The card's editor is the canvas's active editor to navigation, as a note's is, so what leaves the
  canvas waits for it to write its text and leave its place.
- Several cursors take Escape before Card Detail goes. A selection still does not (D119).

## D122 — The package holds what BaseHalf runs (NEW, 2026-11-05)

**Decision.** The package holds what BaseHalf runs, and nothing else. One list says which
built-in extensions run and which ship, and only declared npm packages ship. No source map ships.
What a bundle takes in, and what only gives types to code that does not run, moves to
`devDependencies`. `extensions/copilot` and all of `src/vs/sessions` but the two files that register
colors and sizes leave the tree. BaseHalf verifies no signature of an extension. The user installs an agent
extension, with one click and no question after it. See [what the package holds](specs/what-the-package-holds.md).

**Why.** The owner asked of the base: "是不是能把这些冗余代码删掉". Measured, the code in question was
not where the weight was. Of the 462 MiB archive of 0.6.1, 281 MiB never ran, and none of it was the
workbench: a copy of the PDF library with five families of fonts, source maps, extensions the allowlist
does not let run, a runtime of an agent host that is switched off. The archive had 38 MiB left before
installed applications would refuse it. The owner answered the proposal with "可以，你来做好工作", and asked
of the 42 extensions: "有没有basehalf能用上的".

Looking at why they shipped found two faults that no check had seen. `npm ls --omit=dev` also lists packages
nobody declares, so that what shipped depended on the machine. One of these was `@vscode/vsce-sign`, which
may be used only with Microsoft's products, and it shipped without its program. So Install Codex Extension and
Install Claude Code Extension have always failed in a packaged BaseHalf, with "Signature verification failed with
'ENOENT' error", while a development host, which checks no signature, works.

The owner settled what the install should be: "Agent拓展让用户自己安装吧。我们提供一个一键安装入口就行。" So the
extensions stay out of the package, Install in the Agent Area is the entry, and the question whether to trust the
publisher goes for this install: BaseHalf has chosen these two by their identity, and the user asked for the extension
one click ago.
Installing for real in a package, for the first time, showed what no development host had: a view squeezed to 120 px,
because the session laid it out while it was hidden, an icon in the sidebar whose click closed the sidebar, and an entry
in the status bar that opened the extension over the canvas. All three are gone, and the check of the install fails on
each of them.

**What was set aside.**
- Taking Chat, Notebook, Debug, Testing, and Tasks out of the workbench. They are about 5.5 of the 18.5 MiB of
  the main bundle, so about 1.5 MiB of the download, and an estimated 50 to 60 ms of a start of about 0.95 s. 83 of
  VS Code's files import Chat, each one a place to merge at every base update, and 22 of them are the extension API,
  which D76 keeps as VS Code has it. This is worth asking again at
  a whole-base update: upstream's `src/vs` grew by 74 MiB between the import and 1.144, 69 of them in Chat, the
  Agents window, and the agent host.
- Deleting the source of the extensions that do not run. They do not ship and cost nothing, and admitting one is
  one line.
- Naming the two publishers as trusted in `product.json`, which was the first way to drop that question. It also takes
  away the delay of their updates, which matters more now that nobody checks a signature: a review of the change found
  it after every suite was green.
- Shipping `@vscode/vsce-sign` with its program. Its license does not allow it.
- Shipping the agent extensions. They are 150 MiB and more each, they change every few days, and not everyone uses
  them: the Agent Area runs Claude Code and Codex in a terminal without them.
- Verifying what the gallery signs with code of our own. It would check a package against a key from the same place
  the package came from, and what may install is already fixed by its exact identity.
- A limit on the size of the archive below the 500 MiB that installed applications accept. A list of what must not
  ship says why something does not belong, and a limit would only say that something grew.

**What the check showed.** The archive goes from 462 to 152 MiB, the disk image from 446 to 150 MiB, an installed application from
1.3 GB to 408 MB, and its files from 16,886 to 2,737. A start takes the same time as before, about 1.1 s at a load of 8: what left was
never loaded. An installed 0.6.1 updated itself to a copy of the package marked as newer, in all five cases of the update check. A PDF
with Chinese text in a font it does not embed shows it on its card and in the reader. One click installs Claude Code's extension in 25 s and
Codex's in 134 s at that load. The smoke passes all its 283 steps both on the source and against the package, without its 10 steps that
overwrite the clipboard, which nothing here touches. There are 1,096 fewer unit tests than before, which is what left with
`src/vs/sessions`, and the one that fails is the one that fails while the system's appearance is dark.

Three checks did what no suite did. The layout check refused the first two builds, for maps of other suffixes and for media of extensions
that do not ship. It refuses all nine packages that were broken on purpose. A real install in a package found the view at 120 px, the icon,
and the status entry. A review by an agent that read only the code found, after every suite was green, the licenses of Yjs and lib0 that had
left with their packages, and the delay of updates that naming the publishers as trusted took away.

**Consequences.**
- The list of built-in extensions moves to `basehalfBuiltInExtensions.ts`, which imports nothing, so that the build
  and the layout check read the same list as the allowlist. Admitting an extension ships it.
- [the upstream record](vscode-upstream.md) says what a base update does again.
- The packaging script runs the layout check before it makes the archive, and keeps the source maps beside it.
- `npm run watch` runs three watchers. One that was started before this has to be restarted.
- Revises D76's rule on installing in two points: an agent extension is installed without a signature check, and
  without the question whether to trust its publisher.

## D123 — A conflict has its actions, and VS Code's editor shows pictures (NEW, 2026-11-05)

**Decision.** Merge Conflict and Media Preview, two of VS Code's built-in extensions, run and ship. A conflict that Git
opens in VS Code's editor shows its two sides in colors with actions that take a side, and that editor shows a picture, a
video, or a sound. See [Git, SCM, GitHub, and Graph](git-scm-github-gitgraph.md#what-a-row-and-open-changes-open).

**Why.** Going through the 42 extensions that D122 took out of the package, the owner asked "有没有basehalf能用上的". Of all
of them only these two do something for what BaseHalf already does and sends to VS Code's editor (D119), and the owner agreed.
Measured in a real window with a real merge, before and after: a conflict was raw markers, and a click on Accept Incoming
Change now leaves the incoming line. A deleted picture, and a picture of a commit in Graph, said "The file is not displayed in
the text editor because it is either binary or uses an unsupported text encoding", and now show. Together they are about 0.3 MB.

**What was set aside.**
- The three-way merge editor (`git.mergeEditor`). It is a second way to do the same, and a larger surface over the canvas.
- Mermaid and math in notes through these extensions. They plug into VS Code's own Markdown preview, which BaseHalf's Rich,
  card, and Preview are not. In a note they would be a feature of their own, with the libraries.
- Language services. D118 and D121 stand.

**Consequences.** Admitting them took one line each in `basehalfBuiltInExtensions.ts`, which is also what ships them (D122). A
picture that Card Detail opens opens there as before, since BaseHalf's way to a file comes first.

## D124 — BaseHalf's folders are in an order in each layer, with what every feature reads at the bottom (NEW, 2026-11-08)

**Decision.** Within each of VS Code's layers, BaseHalf's folders are in an order, and a module imports, in its own layer,
only the folders that come before its folder; it may import the lower layers of any folder. The models (`common/`) and the
views (`browser/`) have orders of their own. What every feature reads goes to the bottom: what a workspace and its items are
to `workspace/`, the player and what plays media to `playback/`, and the parts several surfaces draw to `ui/`. What moves the
records of every feature goes to the top, in `upkeep/`. Lint reports an import against the order as an error. `video/` is
named `generation/`, after what it holds. See [code organization](harness/code-organization.md#the-order-of-the-folders).

**Why.** The owner asked for the code to be structured as a top architect would, with VS Code as the reference. Measured on
2026-11-08: no module was in an import cycle, but all 20 of BaseHalf's folders were one cycle of imports between folders, so a
change to any folder could reach every other, and no folder could be read without the rest. By layer, the models of 9 folders
were one cycle and the views of 5 another. The causes were few and plain: what an item is (a note or media, its name, the icon
of its kind, whether BaseHalf shows it) was in four folders, the canvas's model, Card Detail, the Agent Area's selection, and
the information of generation cards; 23 files of 8 folders imported the 980 lines of legacy cleanup for one check of a marker,
and with it the canvas's viewport service; the player, which Card Detail, Changes, media editing, and generation cards play
with, was in `canvas/browser/`; and `workspace/` held both what every feature reads and what moves every feature's records.
VS Code itself keeps a hard order of `base/`, `platform/`, `editor/`, and `workbench/`, with its services below its features,
but not between its features: by folder, 85 of its 150 `contrib/` folders are one cycle, and by layer its models hold a cycle of
5 folders. BaseHalf's 20 folders are few enough to keep in an order outright. One order for all layers was weighed and set
aside: a feature's model is often read far below its view, as Card Detail's projections are read by navigation while its view
hosts the editors of notes, media, and PDFs, and one order would have split nearly every folder in two.

**Consequences.**
- No cycle of imports passes through two folders. The order is checked by `local/code-basehalf-folder-order`, which reported
  0 imports against it in the product's code after the moves, and does report a module that breaks it.
- The moves changed no behavior: code moved as it was, exported names that said "canvas" in `playback/` lost the word, and the
  generation card's toolbar actions are `BaseHalfGenerationToolbarAction`. Two definitions of a media file's version were one
  function twice; the copy in media editing is gone.
- A new folder gets a place in the order of each layer. When a module needs a folder above its own, what they share moves down,
  or behind a service interface in `common/`, rather than the order bending.
- Tests are not bound by the order: they compose the services of several folders, and nothing imports them.

## D125 — VS Code's entry files reach BaseHalf through one file of BaseHalf's each (NEW, 2026-11-08)

**Decision.** `workbench.common.main.ts` imports `basehalf/basehalf.common.main.ts`, which loads every service and
contribution of BaseHalf's that a window has, in the order they start. `workbench.desktop.main.ts` imports
`basehalf/basehalf.desktop.main.ts`. The shared process calls `registerBaseHalfSharedProcessServices` and
`registerBaseHalfSharedProcessChannels` of `sharedProcess/contrib/basehalfSharedProcess.ts`. A new service or contribution of
BaseHalf's goes into these files, and lint allows VS Code's entry files no other import of BaseHalf's apart from the
allowlist of extensions (D22). See [code organization](harness/code-organization.md#changes-to-vs-codes-own-files).

**Why.** These three files are the ones every update of VS Code changes, and every feature of BaseHalf's had added its lines
to them: against VS Code's import commit they differed in 93 lines: 35 imports among VS Code's in three places of the
workbench's file, 7 in the desktop window's, and 38 lines in the shared process's for five services and their channels. VS Code reaches
its own large parts the same way, as `terminal.all.ts` and `editor.all.ts` do. The files now differ in 25 lines, most of
them `// BaseHalf:` marks, and one place lists everything BaseHalf adds to a window.

**Consequences.**
- The contributions start in the order they did: `basehalf.common.main.ts` keeps the order the workbench's file had. The four
  service modules that the workbench's file imported among VS Code's services load with the contributions now; they only
  register delayed singletons, so when they load changes nothing.
- The allowlist of extensions still takes the place of VS Code's service in the workbench's file and the shared process's,
  marked there, since a replacement of a service is a change to that file.

## D126 — A file can be read whole: a large class is split into parts, and what a canvas cannot be drawn without stays a part of its core (NEW, 2026-11-10)

**Decision.** A source file of BaseHalf's stays under about 1,500 lines. What a class only calls goes into modules of its
own, a service's class and its registrations are separate files, and what remains of a large class is split into parts that
reach the rest through their owner, with the service's interface staying on the service. A part of the canvas view becomes a
canvas feature only when the core can draw a canvas without it. See
[code organization](harness/code-organization.md#files-that-can-be-read-whole).

**Why.** D60 split the canvas view of 10,200 lines so that a person or an agent can read a file before changing it, and wrote
the rule for the canvas alone. Three files were past it: the panel under a generation card (2,702 lines, one class of 106
methods and 66 fields), the generation service (2,457), and the Agent Area (2,411). D60 also planned to move connections, the
badge editor, and note editing out of the canvas core into features, in the order of how often their code changed. Measured on
2026-11-10, a drawing of the canvas calls into them at about 20 places, and they use 33, 37, and 48 members of the view. An
interface for a feature would have had to mirror all of that and would have decoupled nothing. A feature is what the core can
do without, as zoom, snapping, Tidy Canvas, the marks of changes, and code cards are; these three are what a canvas is.

**Consequences.**
- The splits move code as it is. A script moves the members and rewrites only `this`, and a check compares every line of the
  original with the new files; the type check, the unit tests, and the smoke run on each.
- Revises D60's plan: connections, the badge editor, and note editing stay parts of the canvas core. What draws the face of a
  generation card and runs its toolbar is the one part left that is a feature of its own.

## D127 — BaseHalf's scroll bars lie over what they scroll, whatever the system shows elsewhere (NEW, 2026-11-11)

**Decision.** Where BaseHalf shows the system's scroll bar, the bar lies over what it scrolls, shows while it scrolls, and
takes none of its room, with every setting of the system and with or without a mouse. BaseHalf sets the system's own setting
for its application alone (`AppleShowScrollBars` to `WhenScrolling` in the application's preferences) at each start, before it
creates a window. No layout of BaseHalf's changes with the system's setting, with a mouse, or when the system's bar comes or
goes. See [architecture invariants](harness/architecture-invariants.md#product-shell).

**Why.** While a mouse is attached, or with "Show scroll bars: Always", the system gives every scrolling box of a window a
bar that is always there and takes 15 pixels of the box. About 20 scrolling boxes of BaseHalf's own show the system's bar,
among them the view of a note in Card Detail, and their layouts are specified without that room. Measured on 2026-11-11: a
note shorter than Card Detail got both bars in the first frame of a pinch, its view lost 15 pixels, and the page was laid out
anew, which D109 rules out; the text moved 7.5 pixels at once, the character under the pointer stood 13 pixels beside it at
160%, and in a Card Detail of 859 pixels the lines of the paragraph broke anew. The smoke's pinch of a short note failed 4
times of 4 on 2026-11-08 with a mouse attached and passed without it, so the result of the smoke depended on what was plugged
into the machine. A long note showed a bar that was always there, and its text stood 7.5 pixels beside the middle of Card
Detail. The user had judged such a bar on a table on 2026-10-13: a bar is hidden unless something scrolls, lies over the
content, and takes no room (D54). VS Code's own editors and lists draw their bars that way everywhere.

**Alternatives.**
- BaseHalf draws its own bar in each scrolling box, as it does for a table. That is about 20 boxes in the window and in the
  pages inside it, and the next box anyone adds is wrong again until someone attaches a mouse.
- `scrollbar-gutter: stable` on the view of a note keeps its width, with 15 empty pixels at rest and the text beside the
  middle, and settles nothing for the other boxes.
- Chromium's `OverlayScrollbar` feature. Measured: it changes nothing here.
- Following the system. Every layout that is specified in pixels would need a second form, and a pinch would still lay a
  short note out anew.

**Consequences.**
- A user who chose "Show scroll bars: Always" for the system sees BaseHalf's bars while something scrolls, as in VS Code's
  editors. The application's own default outranks the system's; it is one key in the preferences of BaseHalf's application,
  written at each start.
- With a mouse, a box no longer shows by a bar at rest that it scrolls, as it never did with a trackpad. A wheel that turns
  one way moves a box that scrolls both ways sideways with Shift held, or by the bar that shows while the box scrolls. A
  strip that scrolls only sideways moves with the wheel turned up and down: the tiles of a generation card's inputs did, and
  the tabs of the Agent Area do now, which before had only their bar. A tab of the Agent Area that becomes active comes into
  view, which a tab past the end of the strip did not.
- The two gutters that the badge editor reserved for a scroll bar are gone: with a bar that takes no room they reserved
  nothing.
- Measured with the application's default set to `Always` before the start, as the system's would be: before, a scrolling box
  gave its bar 15 pixels and the note moved; after, the box gives it none, the view of a short note keeps its 1130 pixels
  through a pinch, and the character under the pointer stays within 1.4 pixels of where it was. Told while it runs that the
  system's setting changed to `Always`, a window without the rule gave its boxes the bar 3 ms later, and one with the rule
  did not.
- BaseHalf is released for one system. A release for another reaches the same rule by that system's means.
- The smoke starts every suite as on a system that shows scroll bars always, so its result no longer depends on a mouse:
  before each launch it sets that key to `Always`, and its first step fails unless the BaseHalf it launched replaced the key
  before its first window. After the run it removes a key that still says `Always`.

## D128 — A generation card is a kind of card of the canvas core, not a canvas feature (NEW, 2026-11-11)

**Decision.** What draws the face of a generation card on the canvas and runs its toolbar stays in the canvas core. What a
generation card looks like and does stays in `generation/`, below the canvas in each layer, and the panel under the card stays
the canvas feature `canvasContrib/generationPanel/`. See
[code organization](harness/code-organization.md#the-canvas-a-core-and-its-features).

**Why.** D126 named this code as the one part of the core left that is a feature, to move as code cards did. Measured on
2026-11-11 by D126's own rule, it is not one. Counted by the names of generation cards, the core speaks of them on about 170
lines of code in 21 files; it speaks of code cards, which are a feature, on 27 lines in 7 files, through one interface. An
item of the canvas's model is a generation card by a field of its own, which the core reads at 26 places: the item's shape and
size follow from it, and creation, connections, the scene's data, and its toolbar read it. The 190 lines of the card renderer
that draw the face and run the toolbar use 26 members of the view; the parts that D126 kept in the core use 33, 37, and 48. A
canvas of BaseHalf can no more be drawn without generation cards than without notes, and an interface for such a feature
would have had to hand over the canvas.

**Consequences.**
- Revises the last consequence of D126. No part of the canvas core is left that is planned to become a feature.
- The list of canvas features in the code organization named the badge editor, note editing, connections, and selection, which
  D126 had kept in the core. It names the eight features that exist.

## D129 — A note's title names its file, and its card shows no name above it (NEW, 2026-11-12)

**Decision.** The heading at the top of a note is its title. A note that the user gives a title, or whose title the user
changes, takes the title as the name of its file once the note is let go. A new note starts at an empty title line. The card
of a note shows no caption: no glyph and no name above it, and the buttons of the caption stand in the card's upper right
corner. See [a note's title names its file](specs/note-title.md).

**Why.** A new note was `untitled.md`, and a card of a mind map took its title twice: as a heading in the note, and as the
name of its file. On 2026-11-12 the launch film showed the steps for one branch of a map: a line pulled out of a card, Note,
Heading 2, the word, a press outside, a double click on `untitled`, the word again, Enter. The user: the flow is tedious,
changing only a title is odd, the top title of a note should be the name of its file so that nothing is written twice, and
the default `untitled` is superfluous in the product. Once the file followed the title, the card said the same words twice,
in its caption and in the note, and a note named by hand said two different ones. The user: the row above should not be
shown at all, and the badge button belongs in the card's upper right corner.

**Alternatives.**
- The file follows the title while it is typed. Each letter would rename the file under the editor that holds it, under an
  agent that reads it, and in what git shows. The file is renamed once: 180 milliseconds after the note is let go, when no
  editor has taken it up again and no pointer button is down. Measured: 207 ms from the press outside to the new name.
- The card shows the file's name as a title that is not in the file. What a note's card shows would not be what the file
  holds, and an agent that reads the file would not see the title.
- Every note follows its first heading, the notes of agents too. An agent that writes `how-they-form.md` and names it in
  other notes would find the file under another name. A note keeps the name it was written with until the user changes its
  title in BaseHalf.
- A caption that stays, smaller or only under the pointer. It says the title a second time, and one that comes and goes moves
  what stands above the card.

**Consequences.**
- A branch of a mind map is a line, Note, the title, and a press outside: 4 steps, which were 8.
- The rename is a step of its own in the canvas's undo. After New Note and a typed title, the first undo gives the file the
  name `untitled.md` back, and the second takes the note away.
- A title's characters that a file name cannot hold become spaces, a title cannot hide a file behind a dot, and a name that
  is taken gets the next free number: `Anatomy 2.md`.
- The name and the title can differ: a rename by name leaves the title, and a note that an agent wrote keeps its name. The
  file's name is shown where BaseHalf names items: in Files, in the title of Card Detail, in the path of the title bar, and
  in the rename editor.
- A note's card has no name to double-click. F2 and Rename open the rename editor, in a caption that stands above the card
  while the editor is open. Revises D55, by which the card of a note showed its name.
- An empty heading writes nothing into the file, so a note that was opened and left without typing is the file it was.
- What stood in the caption or was measured from it follows the card: the letter of a changed note stands left of the badge
  button, the toolbar of a note stands 10 pixels above the card itself, and the first line of the note and the description
  on the card's badge face end before the buttons in the corner.
- Open, and named in the specification: the Rich editor of Card Detail starts a note without text at an empty paragraph, a
  rename by name does not rewrite the title, and the skill for agents does not say that a note's first heading is what its
  card shows first.

## D130 — A line takes the sides that face each other, and stays between its two cards (NEW, 2026-11-12)

**Decision.** The line of a connection leaves and enters its two cards at the sides that face each other, decided by where one
card lies from the other: sideways whenever one card lies beside the other with the gap of the plain grid or more, however far
up or down the other card is, and up or down only when one lies above the other. The sides are decided from where the cards
are now, also while a card is dragged. Sides that the layout remembers because the user drew them are drawn while they face
each other; Tidy Canvas forgets them. The curve reaches half of the way to the other end, so that it stays between the two
sides. See [the line of a connection](specs/canvas-connection-lines.md).

**Why.** On 2026-11-12 the owner looked at the mind map of the launch film and said that its lines were part of what made it
look tangled. The sides had been chosen by the distance between the cards' centres. In a tidied map a card stands in the column
after the card it follows and often far above or below it: two of twelve lines left the top or the bottom of a card and ran
behind its neighbours. The curve swung out by up to 220 whatever the room between the cards, and a line between two columns
120 apart went into the next column and back. A line that the user had drawn kept its sides when its cards were moved to the
other side, and looped around them.

**Consequences.**
- Every line of a tidied map, and of a map that grew by itself (D131), runs from the right side of one card to the left side
  of the next, and no line swings past the column it goes to. Two lines between two columns do not cross when their ends are
  in the same order.
- A line changes sides under the pointer while a card is moved. The scene decides the sides from its cards in every frame;
  the model decides them for the first drawing, by the same function.
- The rows of `canvas.yaml` that remember sides are kept when the sides do not face each other, so cards that are moved back
  have them again. A tidy removes the rows between the cards it lays out in the write that moves the cards; undo of the tidy
  and Revert write them back. This is the one place where a row of remembered sides takes part in undo.
- Measured in a development window on the film's thirteen notes: before, the tidied map had two lines from the top or the
  bottom of a card; after, all twelve run east to west, grown and tidied alike.
- Sides that the user chose and that do not face each other are not drawn, also at the moment of drawing: a line pulled from
  the right side of a card to a card below it and further left runs from the bottom of the one to the top of the other, and
  the row keeps the sides that were chosen.
- Not done: a line still passes behind a card that stands between its two cards.

## D131 — A card that follows a card of the canvas appears beside it (NEW, 2026-11-12)

**Decision.** A card that appears without the user pointing, and that lists a card of the same canvas upstream, gets its place
beside that card: in the column one wide gap to its right, level with it, under the cards that follow it already, and further
down while that place is taken. Among several cards to follow it stands beside the rightmost. Cards that appear in one drawing
are placed a card and then the cards that follow it. Every other card goes to the end of the canvas as before. See
[canvas card placement](specs/canvas-card-placement.md#beside-the-card-it-follows).

**Why.** On 2026-11-12 the owner watched an agent grow a mind map in the launch film and asked why it came out untidy at first,
and whether a mind map should not grow in good order. Every card that nobody pointed at went to the end of the canvas (D46),
whatever it was connected to, so thirteen notes written by an agent stood in rows of five with their lines across the rows, and
became a tree only after Tidy Canvas. D46 puts nothing between the user's cards because a card there would look as if it belonged to them. A
card that follows a card of the canvas does belong to one.

**Consequences.**
- A map that an agent grows by writing notes with upstream lists is a tree while it grows: three columns for the film's
  thirteen notes, with no card moved to make room and no line crossing another.
- The drawing in which a card appears reads that card's upstream list itself, also before the reference index has read the
  file and while the index is building. A drawing in which more than 300 cards appear reads none.
- The columns are the wide gap of Tidy Canvas apart and a card stands beside the rightmost card it follows, as a tidy puts it.
  A tidy afterwards centers the columns on one line and puts each column in list order. On the film's thirteen notes shown
  together it moved the root and the second column down and no card of the third. On the same notes written one by one it
  also changed the places of two cards of the second column, which were written in another order than their names.
- The first drawing of a folder without a layout is the plain grid only when none of its cards follows another. A card that
  follows nothing and comes after such cards in the list goes to the end of the canvas as it is by then, after the last card
  of the lowest row.
- A place is still chosen once (D46): a file whose list is written after its card appeared stays at the end of the canvas.
- Not verified in a window: a draft that an agent makes with inputs, which is placed by the same reading of its list.

## D132 — The name BaseHalf is set in Newsreader italic (NEW, 2026-11-13)

**Decision.** Wherever the name BaseHalf stands as the mark, beside the logo or as the subject of a heading, it is set in
Newsreader italic, weight 500, letter-spacing -0.015em. Beside the logo the two form one lockup: the logo's shape 1.6 em
tall, half an em before the name, the name's capitals centred on the logo. The words around the name keep their own face.
In this repository that is the README's wordmark (`docs/assets/readme/wordmark-{light,dark}.png`), the social image
(`docs/assets/basehalf-social-preview.png`) and the installer's background
(`build/basehalf/assets/dmg-background{,@2x}.png`, where "Install" stays as it was and the name stands on its
baseline, its capitals 1.12 times as tall). The product's own window shows the logo and no name, and does not change.

**Why.** On 2026-11-13 the owner saw the launch film, whose story lines are set in Newsreader italic, and asked that its face
become the brand's face and that the name be set in it everywhere the brand appears: the README, the website and the GitHub
pages. The face is open (SIL Open Font License 1.1), and the website already used its italic for the human half of the slogan.

**Consequences.**
- The README shows the new picture at the same width (861 by 246 where it was 854 by 245), so it stands as large as before.
- GitHub shows the social image from the repository's settings, not from the file: the file is its source, and the picture
  there changes only when it is uploaded again.
- The pictures were drawn with a headless browser from the face's published files and laid into the old pictures, which have
  no other source: the name was cleared to the ground around it and the rest of each picture kept as it was.
- The website and the profile banner, in other repositories, follow the same rule.
- Later the same day the social image was drawn anew, because the agents whose logos the old picture showed had dated
  it. It is now the launch film's split screen, BaseHalf's window on one half and an AI app drawn in no product's look on
  the other, under the lockup and the film's line "Your AI on one half. BaseHalf on the other." It names no agent, so it
  stays true whichever AI sits on the other half. It is 1280 by 640, the size GitHub asks for.

## D133 — The cover of a PDF or a book is its card (NEW, 2026-11-13)

**Decision.** With its cover shown, the card of a PDF or a book is its cover: the cover fills the card to its edges and takes
the card's rounded corners, with no surface, frame, or shadow of a sheet around it. A cover whose shape is near the card's
3:4 is cut to that shape, no more than 12% of its width or its height left out: the pages of most PDFs and the covers of
most books. A cover of another shape, such as a page of slides, is shown whole in the middle of the card, and the card's
surface fills the rest. The card keeps its size, its caption, its button that hides the cover, and its grey face while the
cover is hidden. It supersedes rule 2 of D81's card ("the whole cover inside its surface, 14 from each edge").

**Why.** On 2026-11-13 the owner watched the launch film and asked that the cover not be put inside a rounded card, but be
given rounded corners itself, so that the cover is the card. A cover inside a second rounded box reads as a picture of a
card, not as the document.

**Consequences.**
- The card of a document shows nothing but its cover, as the card of an image shows its image.
- The cover stays on the card in every frame in which the file does not change: when the card is selected, deselected, opened
  in Card Detail, or drawn again. Before this, selecting the card drew its cover again, and the card showed its bare surface
  for one to four frames before Card Detail opened.

## D134 — The line being pulled is the line it becomes, and a card the user makes is drawn at once (NEW, 2026-11-13)

**Decision.** A line pulled out of a card's handle is drawn as the line of a connection: its curve, its color and width,
and the same arrowhead as every connection of the canvas, from the handle to the pointer, entering at the side a card made
there is entered at. Let go on empty canvas, it stays as it was while the menu asks what to make, and the connection of the
card made at its end is the same line. The card of an item the user makes on the canvas is drawn as soon as the item is
there, at its place and with its line: BaseHalf holds the place and the line's sides until the user's write puts them in the
layout, and does not wait for that write to draw them. It revises the drop line of the canvas connection handles ("keeps
the drag line's path and look"), which was React Flow's line.

**Why.** On 2026-11-13 the owner watched the launch film: the line pulled out of a card was a bare stroke without an arrow,
and only after New Note did it have one; and the card of the new note came 0.13 to 0.2 seconds after the menu closed. A line
that changes its look at the moment the card appears is a second state of the same connection, and the card waited for
two writes of the layout that nothing on screen needs.

**Consequences.**
- Nothing of the line changes when the card appears at its end.
- In a fixture of two cards the card comes 17 to 35 ms after the menu closes, the time of creating the file and of one
  drawing, where it came 60 ms after.
- The canvas has one arrowhead of its own for all its lines, in place of the one React Flow made for each kind of marker.

## D135 — Comments mark passages of PDFs, books, and notes, and the reader of a PDF is BaseHalf's own (NEW, 2026-11-16)

**Decision.** A comment marks a passage of a PDF, a book, or a note and holds words about it, by the user or by an agent;
a comment without words is a highlight, and in a PDF a comment can also stand on a place of a page. The passage takes the
comment's color and the words stand beside it on a small sticky note, folded to a mark until the pointer is on it or it is
opened. Comments are kept in `.bh/mirror/<path>/comments.yaml`, beside the file and never in it: the bytes of a PDF or a book
and the Markdown of a note do not change. A comment finds its passage by quoting it, with the page of a PDF or the chapter of
a book, so that an agent can write one with the file alone; agents read and write comments and replies through the skill, and
an open comment note is what the selection record names. The PDF reader and the book reader become one reader of BaseHalf's
own: the header of Card Detail is its only bar, with Sidebar and Search; a panel holds Pages, Contents, and Comments and the
search; the page and the zoom, or the place and the size of a book's text, stand at the bottom left as the canvas's zoom does;
and selecting text offers Highlight, Comment, Grow branch, and Copy. The PDF reader keeps the engine of EmbedPDF and leaves its
screens: no hand, pointer, menu, or page settings. See [comments](specs/comments.md) and
[PDFs and books](specs/documents-and-books.md#the-reader).

**Why.** On 2026-11-16 the owner asked for a PDF module of BaseHalf's own, with the e-book formats in it: the toolbar merged
into the top, the hand, the pointer, and the menu taken away, the zoom at the bottom left, and a comment in the menu of a
selection that is "a comment and also a sticky note". Asked where comments live, they chose BaseHalf's own file over writing
into the PDF: one way for PDFs and books, whose formats have no common place for comments; a PDF that git keeps whole does not
gain a new version for each remark; and an agent reads and writes text. Asked about agents, they answered that reading and
writing go together, and that notes should have comments too. Asked about two pages side by side and turning pages, they left
it to the reader's design, which leaves both out.

**What was set aside.**
- Comments written into the PDF as its own annotations: other programs would show them, but every remark would rewrite the
  whole file, mark it changed in git and on its card, make its cover again, and books would still need another place.
- A comment as a card on the canvas: one file for each remark. Grow branch stays for a passage that deserves a note, and a
  comment can grow one.
- Positions that only BaseHalf can compute, such as the character offsets of a PDF or the canonical fragment of a book, as the
  anchor: an agent could not write them. The quote, with the text around it and the page or the chapter, is enough to find a
  passage again, also after a note was edited.
- The library's ready-made viewer with its toolbar hidden: comments need their own layer in each page, and the selection menu,
  the panel, and the controls follow BaseHalf's look only when BaseHalf draws them.
- A highlight button with several colors in the selection menu: one button marks in the color used last, and the color is
  changed on the comment.

**Consequences.**
- Revises D81's non-goal that nothing is marked in a document: the marks are kept beside it.
- Revises D57's record: `selected: "comment"`. The skill's version grows.
- The header of Card Detail holds the reader's Sidebar and Search for a PDF or a book.
- The book reader loses its own top and bottom bars, its Previous and Next Page buttons, and the button above a selection.

**Revised 2026-11-17: highlights and comments apart, the Comments panel at the right, and Find at the top right.** A
highlight colors a passage of a PDF or a book; a comment has no color and draws a thin yellow wavy line under its passage, with
its words on a yellow sticky note and its mark beside it. One passage can carry both, as two entries of `comments.yaml`: one
with `text` is a comment, one without a highlight. A note closed without words deletes its comment, as a step of undo, and no
longer leaves a highlight. Comments, a button of the header after Find, opens a panel at the right of the reader that lists the
highlights and the comments; the panel at the left keeps Pages and Contents. Search becomes Find: a bar at the top right of the
document with the count, Previous Match, Next Match, and Close, and no list of matches. A note shows comments only. The skill's
version becomes 15.

**Why.** Using the reader, the owner asked whether a highlight and a comment should be apart, whether comments belong beside the
pages at the left, and whether search should stand at the top right; a click on a comment, they suggested, should draw a yellow
wavy line, and highlights should be the colorful ones. Offered these answers point by point, they took all four: comments and
highlights apart, the margin marks kept, highlights listed with the comments, and Find with no list.

**What was set aside.**
- A comment as a highlight with words, the first design: Comment painted a passage in the last highlight's color before a word
  was written, and removing the words left a highlight the user never made.
- A color for comments: the wavy line and the note are yellow, so that a color always means a highlight.
- One entry that is both a highlight and a comment: deleting either would have to keep half of it, which is the first design
  again.
- A list of matches with the words around them: going from match to match is what a reader does while reading, and the top
  right is where Find stands in the editor and in a browser.

**Revised 2026-11-17 again: marks beside the text, and Find of BaseHalf's own in a PDF.** A comment's mark stands in the
blank beside what is read: outside a PDF's page, 8 px right of its edge, in the 30 px that the pages keep from the sides of
the reader at its width; in a book in the middle of the blank to the right of the passage's column. A page comment's mark stays at its place.
Find in a PDF searches the text of the pages itself, as the comments find their quotes, instead of asking PDFium: case,
accents, widths, quotation marks, and glyphs of two letters do not matter; a word that a hyphen broke at the end of a line is
found whole; a line break inside Chinese text is nothing. An input method's composition is not searched, a thin line shows
the progress of a long search, the count shows once it is known, Cmd+F takes a selected line, and Cmd+G and Shift+Cmd+G go
from match to match.

**Why.** The owner asked that the mark never stand on the content page but in the blank beside it, and that the PDF's search
be made good. Measured on a paper of 14 pages, PDFium's search missed every word broken at a line's end (`performance` 23 of
28), and nothing matched across full-width digits, curly quotes, or accents; pinyin was searched while it was composed; the
count read "? of 60" while pages were searched. PDFium's text marks a hyphen at a line's end with U+FFFE, which its own search
does not skip.

**What was set aside.**
- A gutter at the right of the pages only when the PDF has comments, as some word processors do: the first comment would
  change the zoom of a PDF at its width and move the passage just marked.
- A book's mark drawn by the library's overlay of the section: the overlay ends half a gap right of the column, 12 to 19 px
  in a reader 400 to 628 px wide, too narrow for a mark that covers no letter.
- Options for case, accents, and whole words: the readers people use for papers have none by default; one rule that finds
  what a person means needs no choice.

## D136 — A note's editor starts with its title line, and the text under it is never the title (NEW, 2026-11-17)

**Decision.** Both editors of a note hold it as a title line with text under it. Card Detail shows the title line first in
every note: the note's first heading, or an empty title line above a note that begins with anything else. The editor on a
card shows it for a note that begins with a heading or holds no text, and edits any other note as the card shows it at rest.
An empty title line shows a pale `Title` and writes nothing; there is always a line to type in under the title; a press
below the title line, Enter in it, and Backspace at its start never put the text under the title into the title, nor the
title into the text. Revises D129, whose new note was one title line that Enter or Backspace made a paragraph, and whose
Card Detail started a note without text at an empty paragraph. See
[a note's title names its file](specs/note-title.md#the-title-line-and-the-text-under-it).

**Why.** On 2026-11-17 the owner reported that editing a note on its card and changing its title did not work well: after
New Note the title had to be typed and Enter pressed before any text could be; the note should save by itself and take its
text first; and a new note opened large should start at its title, the top line of the document, which should be there in
any case. Measured that day: a press anywhere on a new note's card put the caret in its only line, so the text became the
title and named the file; on a note of only a title, a double click below it added the words typed there to the title, and
the file was renamed to them; Card Detail showed a new note without a title line; and the two editors wrote an empty
heading in two ways. The cause was one: the title was a rule of the file (the first heading) that neither editor held as a
line of its own, and the card's editor showed a title line only as the single line of an empty note.

**Alternatives.**
- A title line above every note on its card too. A note that begins with a paragraph would move down by a line when its
  card's editor opens, and the caret of a double click would land a line off. The card edits a note in place, so it shows
  the title line only where the note has one or has nothing yet.
- A title kept apart from the text, as a field or in the frontmatter. The title would no longer be the first heading that
  agents, git, and every other reader of the Markdown see (D129).
- A title line that writes `#` whenever it is empty, so that a heading under it stays a heading of the text. Every note
  without a title would hold an empty heading at its top, for agents, git, and every card. An empty title line writes
  nothing, and `#` only where a heading stands right under it: there, writing nothing would make that heading the title.
- An empty title line that gives way to any heading under it. A title emptied above a heading would hand the title to the
  heading and rename the file. It gives way only to a heading that comes under it while it is empty, the line under it
  made a heading or a heading written there, and never to what an undo or a redo brings back.

**Consequences.**
- A note can begin with its text: a press under the title line, or Enter in it, and the title comes later or never.
- After New Note and Expand, Card Detail has the caret in the title line.
- An empty heading writes nothing in either editor, but for an empty title line with a heading right under it, which
  writes `#`; a `#` that a note was written with stays until its block is changed.
- Card Detail shows no handles beside the title line.
- The name in Card Detail's header still follows the title only when Card Detail closes (open, named in the
  specification).

## D137 — Every setting has one of five classes, and a setting nothing follows is work, not waste (NEW, 2026-11-21)

**Decision.** Each of the 1,474 settings the base registers has one class. BaseHalf's own Settings shows twelve under its own
names. The Settings editor of the base stays as the advanced list, and holds only the settings that do something in BaseHalf.
48 settings that the shell, the canvas, and saving rest on are locked: BaseHalf's value holds in every process, whatever a
settings file says. A setting that nothing reads is unlisted only when a decision, or the absence of what it tunes, says why;
when nothing says why, it is pending: a surface of BaseHalf's owes it an answer, and it is listed once the surface follows
it. Tasks, the integrated browser, and profiles are not BaseHalf's. No language service runs (D118, D121), with JSON's
as the one exception, by a decision of its own. See [the settings BaseHalf offers](specs/settings-catalog.md).

**Why.** On 2026-11-21 the owner wrote that Settings, its looks and its use alike, read as made by a template ("AI 味都太浓了"),
and, before any redesign: "VS Code 的一些设置与我们这个产品其实是耦合的。我们要搞清楚 VS Code 设置相关的代码，哪些我们用不上了，
哪些还用得上". Read from the registry of a real window, 5 of the settings were BaseHalf's, Settings opened on the editor's
font size and Format On Save, and 705 settings changed nothing. Three settings, run in the window, took the product apart:
the location left the title bar, the Agent Area covered the whole window, and a panel covered a note that was opened under it.
BaseHalf had set 39 defaults of the base to keep its shell, and a default holds only until a settings file says otherwise.

A first table had four classes and counted every setting that did nothing as dead. The owner answered: "VS Code 它是代码编辑器，
我们还是有代码功能的，肯定还有一部分是我们的产品落后于设置了，我们有的产品功能是需要的". Read again by that, 29 of them named
what a surface of BaseHalf's has and does not follow, because of how the surface was built and not because anyone chose so:
an Agent Area terminal stays out of the base's terminal groups, and its name, its bell, its question before closing, and
its menu went with the groups. And settings that are listed were ignored where BaseHalf drew its own surface: the editor on
a code card reads none of the user's editor settings but the font, and the canvas leaves out folders by a list of names of
its own. The owner then left the open choices to me: "你来决定吧".

**Alternatives.**
- The Settings editor of the base left as it is behind an entry named Advanced. It would keep the 48 settings that take the
  shell apart within reach, and list 676 that do nothing.
- Four classes, with everything unread unlisted. It would have written off what the product owes its settings.
- Keeping the shell by defaults, as before. A default is the first thing a settings file overrides, and the main process,
  which reads the window's settings before a window exists, never sees a default the workbench registers.
- Leaving the three settings of the shell's shape to the user. Another arrangement works in the base, but BaseHalf is
  described, drawn, and tested in one.
- Every language service, or the one for TypeScript. It keeps a process that analyzes a whole project, which is the question
  D121 gave to an agent. JSON's reads one file at a time, and JSON is what a settings file and an agent's configuration are.
- Tasks, the integrated browser, and profiles as features. An agent runs a folder's commands in the Agent Area, a page opens
  in the system's browser beside BaseHalf, and one product with one arrangement has one set of settings.
- Taking the code of the hidden features out of the build. D122 set it aside, and nothing here needs it: a setting leaves
  the lists without its feature leaving the build.

**Consequences.**
- [BaseHalf's Settings](specs/settings-pages.md) is BaseHalf's own, and the two pages leave the
  Settings editor of the base.
- The defaults of the product profile that are locked move into the catalog.
- A check names every setting without a class, so a base update classifies its new settings before it ships.
- The Agent Area, the code card, the canvas, and the other surfaces of the catalog's table follow their settings, each by a
  decision of its own.
- The commands and menu entries of what BaseHalf does not have go, by a decision of their own.

## D138 — A card follows the settings its file follows elsewhere (NEW, 2026-11-21)

**Decision.** Three surfaces of the canvas follow the settings that the same file already follows in Files and in Card Detail.

- **The editor on a code card** takes the settings `editor.*` for the file and its language in everything that says how
  editing behaves, and reads them again when they change. What has to stand where the card's face stood stays BaseHalf's:
  the font and its size, the height of a line, no wrapping, the gutter, no minimap or sticky scroll, the scroll bars, and
  nothing on a line that the face did not draw ([code cards](specs/code-cards.md), rules 30 to 32).
- **An entry of a folder has a card when Files shows it**: the canvas follows `files.exclude`. `.bh`, `.git`, the files the
  system makes, and the agent files of the workspace folder stay out whatever the setting says. No name is left out by
  BaseHalf itself any more. **BaseHalf follows the items that Search does not leave out**: the reference index, following
  moved items, and the list of items to connect read `search.exclude`. A card under a folder that Search leaves out is a
  card as any other, can be the upstream of another, and takes no connection, which the canvas says
  ([the items a canvas shows](specs/canvas-items.md)).
- **A card reads its file in the encoding Card Detail reads it in**: by `files.encoding` and `files.autoGuessEncoding` for
  the file and its language, by a byte order mark, and by the encoding the window holds for the file
  ([note rendering](specs/note-rendering.md), rule 32a).

**Why.** D137 found these three in its table of surfaces that do not follow a listed setting, and the owner's point of
2026-11-21 was that BaseHalf has code features, so where a surface of its own is behind its settings the product catches up.
Each was a surface BaseHalf drew for itself beside one of the base's: the card's editor built every option itself, the canvas
left out folders by fourteen names of its own (`build`, `out`, `dist`, `target`, `vendor`, `node_modules`, and the like), and a
card decoded what it read as UTF-8. Run in the real window: with `editor.cursorStyle`, `editor.autoClosingBrackets`, and
`editor.multiCursorModifier` set, the card's editor now does what Source does, from the next key, and its lines stand where
the face's stood with the font size, the line height, wrapping, line numbers, and the minimap set otherwise; the cards of a
folder are the names Files lists, with and without a `files.exclude` entry; and a GBK text file, code file, and note show
their characters on their cards with `files.encoding` or `files.autoGuessEncoding`, as in Card Detail.

The list of names had decided two things at once, which entries have a card and which folders BaseHalf walks, and the two
were measured apart before they were given two settings. On a folder of 54 files beside a dependency folder of real packages
(40,620 files, 1,735 of them Markdown), in a development build: with the dependency folder walked, the first cards came
after 2.7 s instead of 1.9 to 2.2 s, the reference index read 1,758 files instead of 23, and the snapshot of following moved
items held 40,670 paths in 3.0 MB instead of 54 in 57 KB. With 225,100 files the first cards came after 3.8 to 4.0 s instead
of 2.0 s, the index read 10,698 files, and the snapshot passed its limit of 200,000 items, which switches off following moved
items for the whole folder, the user's own notes included. A burst of 4,000 files written into the dependency folder cost
nothing either way. So showing follows `files.exclude` alone, and BaseHalf's own reading follows `search.exclude`, which by
the base's default leaves out `node_modules` and `bower_components`: both are settings the user already has.

**Alternatives.**
- Following `files.exclude` alone, for cards and for what BaseHalf walks. It is one rule, and it costs every start of a
  project with dependencies, and above 200,000 files the following of the user's own items.
- Leaving a folder that Search leaves out off the canvas too. Files shows `node_modules`, and the canvas would again differ
  from Files by a rule the user cannot see there.
- Keeping the list of names for what BaseHalf walks. A note in a user's `build/` could still not be connected, and nothing a
  user sets would change it.
- Reading `files.exclude` for what BaseHalf follows as well, as Search does. Hiding an item in Files would make the entries
  that name it dangling, which the reference graph already ruled out.
- Letting a card that is not followed take a connection, read on demand. The index would then hold what one drawing asked
  for and lose it at the next start. The refusal says what holds, with a mechanism the canvas has.
- Passing every editor setting through to the card's editor. A font size or a wrapped line would move the lines when the
  editor comes, which rule 18 of code cards forbids.
- A setting of BaseHalf's own for any of the three. Each has a setting of the base that says it already.

**Consequences.**
- A workspace folder with `dist`, `build`, `out`, `target`, `vendor`, or `node_modules` shows a card for each, as Files
  lists them. A user hides one with `files.exclude`, in Files and on the canvas at once. `.vscode`, the folder of a
  folder's own settings, is in BaseHalf's default for that setting since the integration of the settings' branches: it has
  no card and no row in Files until a user turns the pattern off.
- An upstream entry that names an item in such a folder, dangling before, is valid, and the notes of such a folder are read
  for the reference index unless Search leaves the folder out.
- The card's editor has two more of the editor's features, each with its setting: dragging selected text
  (`editor.dragAndDrop`) and indenting what is pasted (`editor.autoIndentOnPaste`).
- The card of a note is read by the encoding settings too, as its editors are.
- The walks of files in notes keep their own two names (`.git`, `node_modules`), and the reference index reads a note's
  front matter as UTF-8: both are left as they are.
- In [the settings BaseHalf offers](specs/settings-catalog.md), the first three rows of "Where a surface does not follow a
  listed setting" are done, and `search.exclude` joins the settings BaseHalf's own code reads.

## D139 — What BaseHalf draws follows the settings of the workbench (NEW, 2026-11-21)

**Decision.** Where a surface of BaseHalf's stood behind a setting that the workbench lists, the surface follows the
setting, by the base's own mechanism and at the one place where the base asks. Six cases, each in the specification that
owns the surface:

- Whether BaseHalf animates is `workbench.reduceMotion`. The window's stylesheets style under the class of the workbench's
  root and its scripts ask the accessibility service; a page styles and asks by the class the workbench keeps on its body.
  Nothing of BaseHalf's asks the system ([architecture invariants](harness/architecture-invariants.md#product-shell)).
- The back and forward buttons of a mouse and a swipe run Go Back and Go Forward, the commands of the title bar's buttons,
  under `workbench.editor.mouseBackForwardToNavigate` and `workbench.editor.swipeToNavigate`
  ([the shown place and the workbench](specs/shown-place-and-workbench.md)).
- Files and Source Control reveal the file that Card Detail shows, as `explorer.autoReveal`,
  `explorer.autoRevealExclude`, and `scm.autoReveal` say, and nothing while a canvas is shown.
- The variables of `window.title` speak of the shown place: the file in Card Detail, by the name BaseHalf shows for it,
  and the folder of the canvas. The title bar's own path does not change.
- `files.trimTrailingWhitespace`, `files.insertFinalNewline`, and `files.trimFinalNewlines` never change a note, by
  whatever way it is saved, and keep working for every other file ([formats of a note](specs/note-formats.md), rule 89).
- `files.enableTrash` is read one way by everything of BaseHalf's that deletes: only `false` turns the Trash off
  ([exact undo](specs/exact-undo.md#when-the-kept-versions-go-to-the-trash)).

**Why.** D137 gave every setting a class, and the owner's point of 2026-11-21 was that part of the gap is the product's:
"肯定还有一部分是我们的产品落后于设置了，我们有的产品功能是需要的". The catalog listed these surfaces as read in the code. Run that
day in the real window, a development build of 0.7.0, before any change:

- With `workbench.reduceMotion` on, the card of a folder still changed over 150 ms and a connection handle over 80 ms.
  Eleven stylesheets and five scripts asked the system's own preference, and two scripted glides, the zoom of a picture
  and the stretch of a video's strip, asked nothing. Three rules for reduced motion lost to the rule they were to
  override, so they did nothing under the system's preference either: the handle of a connection, the bar of the time's
  zoom, and the parts of a video's strip while viewing.
- The back button of a mouse did nothing over the canvas, over Files, and over a note, while Go Back in the title bar was
  three places from the first. The command that a swipe runs changed nothing on a note.
- A note of a closed folder, opened from the search, left Files with its folders closed and no row selected, and a
  changed note left its row in Source Control unselected.
- The title of the window was the workspace's name on a note, on a code file, and on every canvas.
- A note whose line ended in two spaces and whose file ended without a line feed, changed by one letter in another line
  with the three settings on, lost the two spaces and gained a line feed from Source and from Rich: the line break of
  Markdown was gone from the file.
- The kept versions took `files.enableTrash` as off when it was not set; the other four places took it as on. In the
  product the setting has a default, so only a test could meet the difference: it was read in the code, not run.

The cause is one for four of the six: a feature of the base follows its active editor, and a canvas and Card Detail are
no editors of the base. Each such feature reads the active editor at one place, and that place is where it now asks for
the shown place.

**Alternatives.**
- Card Detail as an editor of the base, so that everything that follows the active editor follows it by itself. Tabs,
  groups, and the base's history come with an editor, which the product shell set aside (D20); and what reads the active
  editor is far more than the four features that should follow Card Detail.
- A listener of BaseHalf's own for the buttons of a mouse, beside the base's. Two owners of one button, and the setting
  read twice. The base's listener runs the two commands, which already choose the history.
- Reduced motion as the setting or the system's preference, whichever reduces, as the outline of a note did. The value
  `off` would do nothing where the system reduces motion.
- A message of BaseHalf's own that tells a page of reduced motion, as the first message to Rich carried it. The workbench
  already keeps a class on the body of every page and changes it when the setting changes; the message is gone.
- A default of the three settings of white space for Markdown, as the base has one. A note is plain text to the base
  (D118), so a default by language does not reach it, and a user's own value would outrank a default.
- Saving a note without any save participant. It would have to be said at each place that saves a note, and it would
  take away what an agent extension does at a save as well. The three participants are exempted where they are
  registered, which every save of a note passes.
- The folder of a canvas as the name of the active editor in the title. With the title as it comes, the canvas of the
  workspace folder would be named twice. The folder of a canvas is what the variables of the active folder say.

**Consequences.**
- Four rows leave the catalog's table of surfaces that do not follow a listed setting: what BaseHalf animates, going back
  and forward, Files and Source Control, and the title of the window. No setting changes its class.
- A page reports the back and forward buttons of a mouse to the window, as it reports its keys: VS Code's page for
  webviews and its element carry the change, with the hash of the page's script
  ([the upstream record](vscode-upstream.md)).
- With the title as it comes, the canvas of a folder inside the workspace is named by the workspace alone. Naming the
  folder there takes `${activeFolderShort}` in the default of `window.title`, which is the product profile's to set.
- The hover of the title bar's search, which says the search's name and the title of the window as in the base, now names
  the file in Card Detail too.
- A test fails on a source of BaseHalf's that asks the system for reduced motion, and on one that reads
  `files.enableTrash` itself.
- The text of a book is a frame inside its page, which the page's own frame does not hear: the book reader tells Card
  Detail of the two buttons there, and the window takes them as pressed on the page.
- Not covered: a library inside the page of Rich asks the system for reduced motion by itself; the buttons of a mouse
  over the view of an agent extension were not run; a swipe was sent to the window as the event the system sends, and
  the gesture itself was not made.

## D140 — A session of the Agent Area follows the settings of a terminal (NEW, 2026-11-21)

**Decision.** A terminal session of the Agent Area does what the base's settings of a terminal say, for closing, clicks, its
name, its bell, and the accessible view. Closing sessions asks first as `terminal.integrated.confirmOnKill` says, with the
Agent Area in the place of the base's panel, and closing the window as `terminal.integrated.confirmOnExit` says; an agent
counts as running while its program runs. A secondary and a middle click follow `rightClickBehavior` and
`middleClickBehavior`, and the terminal has a menu. A tab is named by `terminal.integrated.tabs.title`, by default the
process in the terminal, and an agent's tab by the title its program sets when `tabs.allowAgentCliTitle` allows. The bell
shows on the tab. Open in Integrated Terminal opens a Terminal session, and the accessible view reads the session's
terminal. BaseHalf's defaults differ from the base's in two: `confirmOnExit` is `hasChildProcesses`, and
`enableVisualBell` is on. See [Agent Area terminal](specs/agent-area-terminal.md#the-settings-of-a-terminal-that-a-session-follows).

In detail:
- `panel` and `always` ask before sessions close, and `editor` and `never` do not: BaseHalf has no terminal in the editor
  area, and the Agent Area stands where the base's panel stood (D21).
- An agent's session counts as running while its program runs, though it has no child process: the agent is the program
  of its terminal, as if a shell had started it.
- After the answer to close, the close goes on as without a question, with its Undo. One way to close, not two.
- An agent's title stands in place of the agent's name, not beside it: three sessions of one agent are told apart by what
  they do, as in any terminal. With the setting off the tab shows the agent's name, not the title template, which would
  name it by its process.
- A bell that rang out of view stays until the session is in view, and from then for `bellDuration`. The base shows a
  bell for one second wherever it rang; a user who looks elsewhere would never see it.
- The terminal's menu is the Agent Area's own, with the base's commands in it. The base's menu holds entries of its
  panel, and extensions add to it.

**Why.** D137 found 29 settings of a terminal that the Agent Area did not follow, and the owner's rule for them
(2026-11-21): where the product is behind its settings, the product catches up. Each was first run in a real window. With
`confirmOnKill` as `always` and `sleep 600` in a session, closing the tab asked nothing; six seconds later the question
came, and Cancel left `sleep 600` running with no session. A Terminal session was named Terminal whatever ran in it. A
secondary click showed no menu. Open in Integrated Terminal showed nothing. In screen reader mode the accessible view opened
on a new terminal of the base's panel and not on the session.

The cause is one: a session's terminal is created as one the base hides, so the base's groups and tabs, which did all of
this, never see it. The base's terminal still does the work underneath: it computes the title and the description from
the settings, keeps a bell among its statuses for `bellDuration`, plays the bell's signal, and pastes. The Agent Area
gives the terminal no name of its own, reads those, and draws them.

The two defaults follow from what an agent's run is. A window that closes takes the run with it and nothing brings it
back, and the key that closes a pane closes the window when the keyboard is elsewhere; a closed session comes back with
Undo for six seconds, so `confirmOnKill` keeps the base's default, which asks nothing here. An agent rings the bell when
it needs the user, and a bell that shows nowhere reaches no one.

**What was set aside.**
- Moving a session's terminal into the base's groups, so that the base's own tabs logic applied. The base's panel would
  show it, which D21 rules out.
- The base asking its own question at exit beside the Agent Area's. Two questions for one close; the base's is off, and
  the Agent Area asks about every terminal session it shows.
- A default of `always` for `confirmOnKill`. The Undo already covers a careless close.
- The bell beside the name. A mark that comes and goes there moves the name; the bell takes the place of the close
  button and the activity dot, which the pointer brings back.
- A mark outside the Agent Area for a bell that rings while the Agent Area is hidden. It belongs to the title bar's
  button, which is not this decision's; the bell shows on the tab once the area is shown.

**Consequences.**
- 12 pending settings become advanced: `terminal.integrated.confirmOnExit`, `.confirmOnKill`, `.rightClickBehavior`,
  `.middleClickBehavior`, `.tabs.title`, `.tabs.description`, `.tabs.separator`, `.tabs.allowAgentCliTitle`,
  `.enableVisualBell`, `.bellDuration`, and the two of `.accessibleView*`; `terminal.explorerKind` and
  `terminal.sourceControlRepositoriesKind`, which were listed, now do what they say.
- 15 stay pending: sessions after a reload (`enablePersistentSessions`, `persistentSession*`) and the suggestions of
  a shell (`terminal.integrated.suggest.*`). Where a split starts (`splitCwd`) was built at the integration of the
  settings' branches, and is advanced. The retired `enableBell` is unlisted.
- Four of the base's files carry a change: the terminal service asks nothing at exit, Kill the Active Terminal Instance
  and Open in Integrated Terminal go to the Agent Area, and the accessible view finds the session's terminal.
- The smoke's profile sets `confirmOnExit` to `never`: it closes its window while programs of its steps run.

## D141 — A command of what BaseHalf does not have is in no list and does not run (NEW, 2026-11-21)

**Decision.** The commands of the base that BaseHalf does not have are named in one list, by family, with a reason each. The
Command Palette, every menu, and Keyboard Shortcuts leave them out; no key of the base runs one; and executing one by its id
fails as executing a command that does not exist, for an extension too. BaseHalf has a command when a surface of BaseHalf's
uses it today. The base's plumbing, the commands whose ids start with `_`, stays, but for one the palette offers. Output,
which had the base's bottom panel, opens as a read-only document in the overlay over the canvas, and the Output view is a
hidden surface. While the base's AI features are off, the base looks for no tool servers, and the product configuration
names no address of the service of the base's chat. See
[the commands and menus BaseHalf has](specs/commands-and-menus.md).

**Why.** D137 gave every setting a class and left the commands to a decision of their own: "the commands and menu entries of
what BaseHalf does not have go". Measured on 2026-11-21 in the real window, with a folder under git open, the Command
Palette listed 679 commands with nothing typed. 193 of them belonged to what BaseHalf does not have: 85 arranged editors in
groups and tabs, 19 the bottom panel, 14 were Tasks, 13 Debug. One wrote `chat.disableAIFeatures: false`. The application
menu had a Run menu with one dead entry. BaseHalf had hidden the views by closing them after they opened, and its list of
hidden surfaces named five commands that no code read. With the lock of D137, a command that only writes a locked setting
would end in a refusal.

**Alternatives.**
- Not registering the commands, feature by feature, as the Extensions contribution leaves out its own entries. It is a
  change in every contribution of the base, 15 families, and a base update adds entries in each.
- A `when` clause on every entry. The base has no clause that holds for a whole family, and an entry of a base update would
  come without it.
- A filter in the menu registry or the command registry of the base's platform. It would be BaseHalf's list inside the
  base's lowest layer; the two services that read the registries can be replaced from BaseHalf's own folder.
- Hiding without refusing. A command that is in no list and still runs is reached by a key, by a link, and by an
  extension, and a hidden surface opens again.
- A message of its own for a refused command. To the caller, BaseHalf is a product without the command; the base's own
  error for an unknown command says so, and extensions already handle it.
- Hiding the plumbing too. Git asks `_aiEdits.*` at every commit, and no list offers a command whose id starts with `_`.
- Taking `defaultChatAgent` out of the product configuration, which is what makes the base offer its setup. 37 modules of
  the base read the block, and several read it without asking whether it is there; one fails as it loads. The block stays,
  without its addresses, and the setup command is hidden as every command of the family is.
- An Output view in the Agent Area, or a bottom panel only for output. The Agent Area holds sessions, and a panel is the
  surface the shell does not have; a log is read now and then, as Settings is, and the overlay is there for that.
- Hiding the terminal's commands that the Agent Area does not take. An Agent Area terminal is the base's terminal, and
  which of its commands a session follows is the Agent Area's to decide.

**Consequences.**
- The Command Palette lists 486 commands. The application menu has no Run menu, and no entry for tasks, profiles, the
  panel, the editor layouts, or a place of the shell that BaseHalf keeps. Open View lists only the views BaseHalf shows.
- A key that ran a hidden command is free.
- Show Git Output, Show Output Channels, Show Logs, and a channel an extension shows open over the canvas; nothing opens
  the bottom panel. A channel does not follow its last line while it is open.
- A `.mcp.json` at the root of a folder is read only by the agent it is for. With a GitHub session, nothing asks GitHub
  about a plan of the base's chat: read in the code, not run with a real account.
- A unit test loads the base's registrations of the hidden families and fails on a command of their categories that no
  pattern names, so a base update names its new commands before it ships.
- Five places of the base's files ask the list: the keybinding resolver, the list of commands without a key, the Command
  Palette's editor commands, Customize Layout, and Open View.
- Nothing of a hidden feature leaves the build (D122).

## D142 — JSON's language service runs, and no other (NEW, 2026-11-21)

**Decision.** BaseHalf runs two more of VS Code's own extensions: JSON's language service, and the extension that tells it
which JSON files are settings, key bindings, and snippets and that these may hold comments. A JSON file has completion,
hover, formatting, and marks for mistakes in Source and in the overlay that a settings file opens in. No other language
service runs. This revises D118 and D121 for JSON only; rule 10 of
[built-in AI Video and no plugins](specs/built-in-ai-video-and-no-plugins.md) names what runs, and both extensions ship
([what the package holds](specs/what-the-package-holds.md)).

**Why.** D137 admitted the exception and left it to a decision of its own: a settings file, a `package.json`, and an
agent's configuration are JSON, and those who edit them are those who use the advanced list of settings. The service reads
one file at a time; it keeps no project in memory, which is what D121 gave to an agent. Checked in the real window on
2026-11-21:

- The user's `settings.json`: typing `"editor.fontS` lists the settings whose names match, `editor.fontSize` first;
  accepting it writes the key with its default; a value of the wrong type is marked; the pointer over the key shows
  "Controls the font size in pixels."; a comment is no mistake.
- A `package.json` in Card Detail's Source: a key written twice and a missing comma are marked, and Files shows the file
  in the color of a mistake with their count. Format Document straightens a crooked line. There is no schema for a
  `package.json`, so completion offers only `$schema`, and hover says nothing: VS Code's schema for it comes with its npm
  extension, which does not run.
- Without the second extension, `settings.json` is JSON and not JSON with comments, and no schema is tied to it: the
  service would mark every comment of a settings file and complete no key. So the two come together.

**What it costs.** Measured, not estimated:

- The package: 1,175,247 bytes in 13 files, the client of the service 652 KB, its server 364 KB, the second extension 128
  KB; about 0.3 MiB of the archive. Measured from the bundles the packaging makes; no package was built, and the layout
  check, which reads the same list, was not run against one.
- The start of a window: six starts each, alternating, the two extensions on and switched off, on a machine with a load
  of 15 to 50 from other work. Ready after 1,301 to 1,405 ms without them, median 1,332, and after 1,332 to 1,374 ms with
  them, median 1,358; loading the extensions took 148 and 157 ms at the median. The difference is within what one
  condition varies by.
- Memory: the server is a process of its own, 82 MiB resident in a development window in each of six starts. It starts
  when the first JSON file is shown as code, and a card of a JSON file on the canvas is that, since a card holds its
  file's model (D121): in a folder with a `package.json` at its root it starts with the canvas.

**Alternatives.**
- The service without the second extension. A settings file would be marked at its comments, and its keys would not
  complete.
- VS Code's npm extension too, for the schema of a `package.json`. It runs scripts and looks up packages on the network;
  what BaseHalf admits here is a service for one language, not a tool for a kind of project.
- A service that starts only when Source opens. The base starts a language's extension when the first file of the language
  is held as text, and a card holds its file's text (D121). Starting it later is a change to how cards hold their files.
- Every language service, or TypeScript's. Set aside in D137.

**Consequences.**
- The settings `json.*` are the user's, nine of them, and the settings that tune completion, hover, formatting, and marks
  work for JSON files; the catalog of D137 gives them their classes.
- Format Document, Format Selection, and the format on save or on paste of the base do something in a JSON file. A file
  that saves by itself after a delay is not formatted on that save, as in the base; a save by the keyboard formats it.
- Files colors a JSON file with a mistake and shows the count, and the status bar names the language's status. The editor
  on a card draws no marks, as before: a key typed twice there was counted in Files and not underlined on the card.
- The Command Palette lists JSON: Sort Document and JSON: Clear Schema Cache.
- A schema that a file names by `$schema` is downloaded, from the domains `json.schemaDownload.trustedDomains` lists.
- The second extension also holds the base's export of a profile to GitHub, which starts only for a profile, and BaseHalf
  has none (D141); and the schemas of `tasks.json` and `launch.json`, which complete files BaseHalf does nothing with.

## D143 — A setting of BaseHalf's own is a choice only the user can make, and Settings has a page for each part of the product (NEW, 2026-11-21)

**Decision.** BaseHalf's Settings has a page for each part of the product, by the name the product has for it: General,
Canvas, Notes, Agent Area, then Providers and About. A setting of BaseHalf's own has a row when people differ in it and
BaseHalf cannot tell which they are (what they hold in the hand, how well they see, what they like to look at, what they
let an agent read), when it belongs to what BaseHalf is for, when its effect is in view at once, and when its words need
no knowledge of how BaseHalf is built ([BaseHalf's Settings](specs/settings-pages.md#what-earns-a-setting)). Every
setting of BaseHalf's own is on a page: none is kept for the advanced list. Nine settings join the five:

- Canvas: what the mouse wheel does (`basehalf.canvas.wheel`), Snap to Cards (`basehalf.canvas.snap`), the background
  (`basehalf.canvas.background`), and whether a video plays under the pointer (`basehalf.canvas.playVideosOnHover`).
- Notes: the font (`basehalf.notes.fontFamily`), the size of the text (`basehalf.notes.fontSize`), and the form a note
  opens in (`basehalf.notes.openIn`).
- Agent Area: whether a folder opens with the sessions it was closed with (`basehalf.agent.restoreSessions`), and
  whether agents can read the selection (`basehalf.agents.shareSelection`).

**Why.** The owner, after the catalog (D137) and the surfaces that came to follow the base's settings (D138 to D142):
"设置呢，是允许用户充分自定义化、个性化，这是设置的用处。所以说你要自主地找到产品的修改方向与设计设置。这些可以同步进行，把我们的
产品整个打磨得更好", and before it: "你可以根据我们这个产品增加一些体现自身特色的设置，把它们整合到一起来进行深入考量".

The catalog had sorted the base's 1,483 settings, and BaseHalf's own were five. Read in the code and seen in the real
window, what a user would want to choose was in three states, none of them a setting:

- **Fixed where people differ.** The mouse wheel moved the canvas and a pinch zoomed it, which suits a trackpad and not a
  mouse with a wheel. A note's text had one size. The background was lines.
- **Kept nowhere.** The magnet of the canvas was on again after every start; a note opened in Rich whatever form it was
  left in; the Agent Area was empty after every start.
- **All or nothing.** The record of the selection could be stopped only by removing the skill, which also takes away
  what the skill tells an agent about cards.

And one defect that a setting made visible: a note had four typographies, 16 px in Rich, 14 px in Preview, 13 px in
another font on its card, and the code's font in Source. A font and a size for a note are one value each only when the
note has one typography, so the note gets one first ([note rendering](specs/note-rendering.md)).

The test for a setting is the first condition. BaseHalf decides what it can decide, and does by itself what it can do by
itself (D44, D82): a setting that stands in for a decision the product should make is a cost to every user who never
changes it. What is left is what only the user knows. That is why the nine are about the hand, the eye, taste, and what
an agent may read, and why none of them tunes a mechanism.

**Alternatives.**
- *One page, General, with more sections.* It had six sections of one to four rows for eleven settings; twenty in nine
  sections would be a list to scroll with no place to look first. The parts of the product are places a user already
  knows.
- *A search box.* For twenty settings on four pages a search answers nothing a page's name does not; the advanced list
  has the search for the 749 settings of the base.
- *Settings of BaseHalf's own in the advanced list only*, for the less usual ones. Then a user who looks for "why does
  the wheel not zoom" has to know the base's editor. Fourteen settings fit on four pages.
- *Remembering in place of a setting*, for the form a note opens in: the form last used. A note opened once in Source to
  look at its marks would turn every note to Source; a setting says what a user means for all notes.
- *Keeping the processes of sessions through a reload*, the base's persistent sessions. Decided in the Agent Area's own
  decision of this round: what is restored is the arrangement, as a terminal of the system restores its windows.

**Consequences.**
- The catalog's rule that names every `basehalf.*` setting shown is the whole rule for BaseHalf's own: a unit test
  fails on one without a row.
- Each of the nine is built by the specification that owns its surface, in a decision of its own (D144 to D147).
- Settings gains Keyboard Shortcuts… under its pages; the keys of the canvas become commands that Keyboard Shortcuts
  lists (D146).
- `basehalf.agent.defaultSession` says what it does: the session a new tab starts with.

## D144 — The canvas follows the four settings of its page (NEW, 2026-11-21)

**Decision.** The canvas does what its four settings of D143 say, each followed at once on an open canvas:

- **The wheel** (`basehalf.canvas.wheel`). Which gesture the canvas owns stays as it was: a scroll that starts on a card
  that scrolls its own content scrolls that card. A gesture the canvas owns moves the canvas or zooms it about the
  pointer, as the setting says, and the zoom key held at its first event makes it the other. A gesture does one thing
  from its first event to its last; the zoom key pressed or released starts a new one. A pinch zooms either way, and
  a drag with the middle or the right button moves the canvas either way. Zooming has the rate the wheel with the zoom
  key had, `2^(−deltaY × 0.002)`, with no event above a factor of √2, and a sideways event, as the wheel with Shift
  sends, moves the canvas sideways ([canvas wheel gestures](specs/canvas-wheel-gestures.md#a-gesture-the-canvas-owns)).
- **The magnet** (`basehalf.canvas.snap`). The magnet of the view controls shows the setting and writes it, as a row of
  Settings does; on and off differ to the eye
  ([canvas selection and arrangement](specs/canvas-selection-and-arrangement.md#snap-to-cards)).
- **The background** (`basehalf.canvas.background`). Lines as before, nothing for Plain, and for Dots a grid of dots
  2 screen pixels across that are between 40 and 80 screen pixels apart at every zoom, each drawn on whole pixels, the
  ones between fading in and out as the canvas zooms
  ([workbench appearance](specs/workbench-appearance.md#the-background-of-the-canvas)).
- **Videos under the pointer** (`basehalf.canvas.playVideosOnHover`). Off, the pointer plays nothing and a video card
  plays as a sound's card does: by Play, going on while its card is selected or under the pointer
  ([generation cards](specs/generation-cards.md#the-player)).

**Why.** The owner's request of D143: a setting is there so that a user makes the product their own, and the product is
to be polished along the way. D143 named the four; this decision is what each does. Measured in the real window on
2026-11-21, at a zoom of 100% unless said, with the wheel events of a driver:

- 100 pixels of the wheel moved the canvas 100 pixels. With the zoom key they made the zoom 0.8706 times what it was,
  about the pointer (the place under it moved 0 pixels), and a pinch of 5 units 0.933 times. A wheel on a long note and
  on a code card scrolled the card 100 pixels and left the canvas; a gesture begun on empty canvas went on over both.
- One event of 1,200 pixels with the zoom key took the canvas from 100% to 20% in one frame.
- The magnet kept its state in the window's memory, and its two looks were one: the colors it changed between,
  the icon color and the color of a description, are both `#8c8c8c` in the product's theme. A user could not see
  whether cards snap.
- The field of the zoom menu drew two frames, its own and the workbench's ring for a focused field inside it.
- The library's dots scale with the zoom, read in its source: 0.4 pixels across at 20% and 8 at 400% for dots of 2 at
  100%. Its lines stay 1 pixel wide.

And after the change, in the same window:

- With Zooms, 100 pixels of the wheel made the zoom 0.8706 times what it was and the place under the pointer moved 0.006
  pixels over ten notches; with the zoom key they moved the canvas 100 pixels. Thirty events of 4 pixels zoomed in one
  direction over 31 frames to 0.8467. One event of 1,200 pixels zoomed by 0.7071. A wheel on a long note and on a code
  card scrolled the card; at the note's bottom the next gesture zoomed the canvas. A pinch, and a drag with the middle
  and with the right button, did what they did before with both values.
- The setting written while events of one gesture arrived 100 ms apart changed none of the 22 events; the first event
  after the quiet time did what the new value says.
- The magnet: a click showed in the frame of the click and was in the settings file 71 ms later; the row of Settings and a
  settings file changed the magnet at once (232 ms from the file); after a restart with it off, it never showed on.
- Dots: every whole dot was the same 2 by 2 pixels at 22% at 20%, 37%, 100%, and 400%, also with the canvas at six
  places a part of a pixel apart; over a zoom from 20% to 400% no fading dot changed by more than 0.028 of a whole dot
  from frame to frame. Moving the canvas for two seconds took the same frames with dots, with lines, and with nothing
  drawn (6.0 to 6.1 ms at the median).
- A video that played under the pointer paused 237 ms after the setting was turned off in the settings file.

**What was set aside.**
- *Handing the choice to the canvas library* (its pan-on-scroll and zoom-on-scroll options, and its zoom key). A change
  of the option replaces the library's wheel handler in the middle of a gesture, and with zoom-on-scroll the zoom key
  does nothing: one of the two would not be within reach. BaseHalf already decides the owner of every gesture, so it
  decides what the gesture does in the same place and the library's zoom key is off.
- *A fixed step per notch of the wheel*, as the zoom menu's 10%. A wheel event says how far and not what was turned;
  a trackpad's two fingers send the same events in steps of a pixel. A rate by distance is even for both and is the
  rate the product had with the key.
- *The key read at each event*, as before. A gesture that changes what it does in the middle is what the specification
  of the wheel forbids for its owner. The key pressed or released starts a new gesture instead, so it acts on the next
  event as it did.
- *Zooming and moving sideways in one event.* An event is one or the other, by its larger part: two fingers that drift
  a pixel sideways while they zoom do not push the canvas aside.
- *The library's dots.* They are no dots at 20% and blots at 400%, and a dot drawn between pixels is soft beside a sharp
  one. Dots of one size on whole pixels, thinned out by fading, look the same at every zoom.
- *The dots' levels for the lines too.* The lines are what the canvas had and were not asked to change; at 20% they are
  8 pixels apart and still faint.
- *The magnet's state per folder or per window.* It is the user's hand, not the folder's: one value, in the user's
  settings, or the folder's when the folder sets it.
- *Stopping every playing video when the setting goes off.* A video that Play started is the user's; only what the
  pointer started stops.

**Consequences.**
- The canvas view reads `basehalf.canvas.wheel` and `basehalf.canvas.background` and tells its scene; the magnet's
  feature reads and writes `basehalf.canvas.snap`; the card renderer hands the player whether the pointer plays.
- A gesture of the canvas that zooms goes through the library's viewport, as a pinch does, so the zoom control, the
  cards, and the saved view follow it in the same way.
- The dots are drawn on a canvas element of the scene's size, redrawn when the view, the color theme, or the pixels of
  the screen change: at most about 2,400 dots on a scene of 1,130 by 831 pixels, three in four of them the fading ones.
- The canvas library has no zoom key of its own any more, and the wheel with the zoom key zooms through the same code
  as the wheel that zooms.
- The view controls: the magnet on has the look of a toggle that is on; its name is Snap to Cards, as its row; the field
  of the zoom menu has one frame.
- How a mouse wheel feels was not measured, no mouse being at hand: a wheel that the system reports in small steps when
  turned slowly zooms slowly. The rate is one constant.

## D145 — A note has one typography, which follows its font and its text size, and opens in the form the user chose (NEW, 2026-11-21)

**Decision.** In Card Detail a note is set the same in Rich and in Preview: the font of `basehalf.notes.fontFamily`, or
the font of the window without a value; text of `basehalf.notes.fontSize`, 16 px without a value; lines 1.5 times their
text; a text at most 712 px wide with at least 85 px beside it; headings of 3, 2, and 1.3 times the text for the levels 1
to 3 and of the size of the text for 4 to 6. Rich's values are the measure. The card shows the same note from afar: in
the same font, at 13 px at a zoom of 100% whatever the text size. Code in a note is in `editor.fontFamily` on every
surface. Both settings are followed at once, in an open Card Detail and on every note card of an open canvas, with the
caret, the selection, and the place of the view kept. A note opens in the form of `basehalf.notes.openIn` wherever the
opening names none ([note rendering](specs/note-rendering.md#the-typography-of-a-note)).

**Why.** The owner's request of D143: settings are for a user to make the product their own, and the product is to be
polished along the way. D143 found the defect that the two settings made visible: a font and a size are one value each
only when a note has one typography. Measured in the real window on 2026-11-21, with a note of headings, lists, a table,
code, and Chinese text, in a Card Detail of 1,130 px:

- Rich drew the text at 16 px with lines of 24 px in a column of 712 px, Preview at 14 px with lines of 23.1 px in one of
  760 px, and the card at 13 px in a list of fonts of its own. The first paragraph was four lines in Rich and three in
  Preview. Narrower than 882 px, Rich kept 85 px beside the text and Preview 28.
- The headings were 48, 32, and 20.8 px in Rich and 28, 21, and 16.4 px in Preview; a heading of level 6 was 12.8 px in
  Rich and 9.4 px in Preview, under which the text was larger than its heading.
- Code was in the browser's fixed font in Rich and in the window's fixed font in Preview and on the card; none was the
  font the user sets for code.
- The card's own list of fonts began with the system's font, so it looked like the window's on this system, and named
  another font second, which a system without the first would use; the window's own list for a language with its own
  script, as Chinese, was not in it.
- A card's Expand and its double click named Rich for every note, so a setting for the form a note opens in would have
  changed Files and the search only.

Rich is the measure because a note is written there, and its sizes at 16 px are the ones its user has looked at. The two
headings below the text size are the exception: at the smallest text size a heading of 0.8 would be 9.6 px, and the
card already had the rule that a heading of level 4 to 6 is not smaller than the text (D54).

**What was set aside.**
- *A width of the text that grows with its size*, to keep the number of letters in a line. At 28 px that is 1,246 px,
  wider than the half of a screen BaseHalf has; the page is magnified by a pinch for that (D109), and a column that keeps
  its place does not jump sideways when the size changes.
- *The text size on the card.* A card is the note from afar, and the zoom of the canvas is its size: a setting that
  changed how much of a note a card of a given size shows would change every canvas a user has arranged.
- *Preview kept wider in a narrow Card Detail*, where it has no handles of a block to make room for. The lines of a
  paragraph would break at other words than in Rich, which is what one typography is to end.
- *The font through the variables of a webview's theme.* The base gives a page the default font of the system, not the
  font of the window for the user's language, and no size of a note. Rich gets the values with the note and in a message
  when they change.
- *Each surface reading the settings itself.* Three readers would be three places to forget a value or a limit; one
  service reads them, keeps them on the element of the window, and says when they changed.
- *Naming Rich wherever the canvas opens a note.* An opening names a form only when it carries something that only the
  form can take, as a format chosen on a card; every other opening follows the setting.
- *Remembering the form last used* (set aside in D143).

**Consequences.**
- Preview changes for every user: its text is 16 px, as Rich's, where it was 14, its column 712 px, and its headings
  Rich's. Rich changes in the headings of level 5 and 6, which are the size of the text, and in the font of code.
- The card of a note is in the font of the window, as before on this system, and in the user's font when one is set. Its
  sizes are unchanged.
- The stylesheets of the card and of Preview and Rich's page name no font and no text size of a note: they read the
  properties `--basehalf-note-font-family`, `--basehalf-note-font-size`, and `--basehalf-note-code-font-family`.
- The rules of Rich's page for a note on the canvas are gone: no such page is made since the card got an editor of its own.
- What stood at fixed sizes beside the text follows the text size: the marks of a list, the box of a task, the handles
  of a block, and the box of the reading aids. Beside a heading of level 4 to 6 the handles now stand at the heading's
  line; they stood 15 px above it.
- A table in Rich keeps its words whole, as on the card, and scrolls sideways when it is too wide: at 28 px it broke
  "Temperature" after the u. A code block keeps its lines whole in Rich, which broke a long line, and in Preview, which
  drew a code block without a box and without the indentation of its lines.
- A card's Expand, and its double click on a note too long for the card's editor, name no form. A format chosen on such a
  card still opens Rich.
- The magnifying of a page (D109), the outline, and Source are unchanged.

## D146 — The keys of the canvas are commands, and Keyboard Shortcuts opens over the canvas (NEW, 2026-11-21)

**Decision.** A key that acts on the canvas or on its selection is a command of the base's key bindings: it has a name
under BaseHalf, a default key that is the key it had, and a condition that is true exactly where the key acted. Keyboard
Shortcuts lists the commands, and a user gives one another key or none. There are nineteen: Zoom Canvas In, Out, and to
100%, Fit Canvas to Screen, Tidy Canvas, Move Card in four directions by 1 and by 10, Duplicate Selected Cards, Delete
Selected Cards or Connections, Rename Card, Open Card, Select Card, and Focus Card Toolbar. A key inside a control stays
the control's, and Escape stays with what is open or under way. Keyboard Shortcuts opens in the overlay over the canvas,
as Settings does, and lists no command of what BaseHalf does not have. See [the keys of the canvas](specs/canvas-keys.md)
and [the commands and menus BaseHalf has](specs/commands-and-menus.md#keyboard-shortcuts).

**Why.** The owner asked for settings that let a user make the product their own, and for the product to be polished
along the way (D143). The keys are the part of that which every user of a keyboard meets, and BaseHalf's were the one
part of the product no list showed. Read in the code and pressed in the real window on 2026-11-21:

- Seven listeners of the page compared key presses with keys written into the code: the scene (the arrow keys, the
  duplicate key, Delete), the canvas view (the zoom keys), each card (F2, Enter, Space), a video card (Alt+F10), Tidy
  Canvas, code cards (Enter), and the menu of the zoom control (the zoom keys a second time). Two rules of BaseHalf's
  were in the base's list of keys.
- Keyboard Shortcuts, from the gear's menu, opened in the editor area: it took the place of the canvas, and Escape did
  not close it. The base opens it in the editor group it was asked from, and in BaseHalf that group is under the canvas.
- Keyboard Shortcuts listed 1,852 rows. Among them were 15 commands of inline suggestions, which have no provider; 66
  actions of the Extensions view by their bare ids; and commands of Run and Debug and of the base's chat. D141 had read
  the two lists Keyboard Shortcuts is made from, and the palette, and had not opened it. After the change it lists
  1,752: 112 commands are gone, and the 19 of the canvas have come.

The weight of the change is that nothing a user does at the default keys changes. Before any code changed, each of 19
keys was pressed with the real keyboard in 27 places of the window that take keys: on the blank canvas, on selected and
unselected cards of each kind, in the toolbars, in a card's name, in a note and a code card being edited, in the prompts
of a draft and of a badge, in the menu of the zoom control, in Card Detail, in Files, and in Quick Open. What each press
changed was written down, and the same presses were made after: of 511, 510 changed the same, and one differed in a
class of the note's editor that comes and goes with the moment of the reading.

**How a key reaches its command.** The base looks a key up when the key press reaches the window, after every element
under the keyboard has had it. The keys of the canvas acted earlier: before the controls of the canvas and before the
canvas library, which moves selected cards by the arrow keys with steps of its own and selects a card at Enter. So the
canvas view asks the base's key bindings itself, as the key enters the canvas area: it says where the keyboard is and
what is selected through context keys, asks which command the key has there, and, when that is a command of the canvas,
has the base run it and lets nothing else of the page receive the key. The conditions are worked out at the key press
from the element under the keyboard and from the selection as the scene holds it, so they are never one drawing behind.

**Alternatives.**
- *Registering the commands and leaving the rest to the base.* The base would run a command after the canvas library
  had the key: a card would move twice, by the library's five pixels and by the command's one.
- *Context keys that follow the selection and the focus by their events alone.* The selection reaches the view a
  drawing later than the key that follows a click; a key pressed at once would be judged by the selection before it.
- *One condition per command, worked out in code* (`basehalfCanvasCanMoveCard`). Keyboard Shortcuts shows a command's
  condition, and a user who writes a rule of their own needs to say "on a card" or "not in text": the context keys name
  what is under the keyboard and what is selected.
- *Escape as a command, Close Card Detail.* Escape is taken, innermost first, by a gesture, a menu, a field, an editor
  on a card, the canvas library, and Card Detail, each of which says by the event that it took it. A command would run
  whatever those did. Close Card Detail keeps its own key.
- *Keeping every key press the listeners took.* They compared less than their keys: Control did what Command does on a
  system that has both, and F2, Enter, Space, and Delete acted with any modifier held. Each would be a second and third
  row of every command in Keyboard Shortcuts. A command has the keys the specifications named, and Command+Backspace
  for the delete, which is the key that deletes in a file manager.
- *Keyboard Shortcuts as a page of BaseHalf's Settings, drawn by BaseHalf.* The base's editor finds a command by its
  name or its key, records a key press, shows what a key collides with, and writes the key bindings file. BaseHalf's
  part is where it opens and what it lists.
- *A `when` on the base's Keyboard Shortcuts command, or a command of BaseHalf's in its place.* Four ways lead to
  Keyboard Shortcuts, and the base's service is the one place all of them pass.

**Consequences.**
- Keyboard Shortcuts lists the nineteen commands under BaseHalf. A changed key acts at once; the key it had is free.
- The menu of the zoom control and the tooltip of Tidy Canvas show the keys the commands have now. The menu's labels
  are the base's for a key, `⌘=` where they were `⌘ +`.
- Fit Canvas to Screen, which had no key, can be given one. Five commands of the view and three of the selection are
  in the Command Palette.
- On a system with a Command key, Control+=, Control+-, Control+0, and Control+D no longer act on the canvas, nor
  Shift+Command+D, nor F2, Enter, Space, Delete, and Backspace with a modifier held, but for Command+Backspace.
- Where Move Card acts, an arrow key that a user took from it does nothing: the canvas library never moves a card.
- The editor of a note on its card keeps Alt+F10 for its toolbar as a key of its own, with its other keys.
- Keyboard Shortcuts, the key bindings file, and the default key bindings open in the overlay. Under the base's smoke
  driver they open in the editor area, as the advanced list does. After the overlay closes the keyboard is on the editor
  group under the canvas, as after Settings closes: giving it to the canvas is work for the shell.
- The editor of a card's name keeps every key, as before: the canvas does not have the keyboard while a name is edited.
- Two more families are hidden, inline suggestions and what only a language service other than JSON's makes, and four
  earlier families name what Keyboard Shortcuts still listed of them. The Command Palette loses Snooze Inline
  Suggestions and Cancel Snooze Inline Suggestions.
- A feature of the canvas no longer hears the canvas's keys: it gives the canvas view the command it runs.
- The catalog's line for the canvas's own keys, "none exists", is out of date: the keys are in Keyboard Shortcuts.

## D147 — A folder opens with the arrangement of its Agent Area, and every session starts anew (NEW, 2026-11-21)

**Decision.** With `basehalf.agent.restoreSessions` on, as it is by default, a folder opens with the arrangement its Agent
Area had: the tabs in their order, the name a user gave a tab, each tab's panes with their split and sizes, the kind of
each session, the folder each terminal session was in, and the tab and the pane in front. Each session is a new process.
No text comes back, and BaseHalf tells no agent to continue anything. The sessions of the tab in front start when the
Agent Area is first shown; the others start when their tab is chosen. See
[Agent Area terminal](specs/agent-area-terminal.md#the-sessions-a-folder-opens-with).

With it, in the same part of the product:

- A session the user closed, a session whose program ended or could not start, and a terminal an extension created are
  not in the arrangement.
- The arrangement is kept in the workspace's storage, per folder, and written as it changes.
- A bell that rings while the Agent Area is hidden shows as a dot on the title bar's button until the area is shown.
- Kill All Terminals asks the Agent Area's question once for all sessions.
- The question before a window closes says Close Folder when another folder is opened in the window.
- `basehalf.agents.shareSelection` off removes the record of the selection and writes none; the skill's text, version 16,
  says what a missing record means ([the selection agents can see](specs/selection-for-agents.md#the-record)).
- `basehalf.agent.defaultSession` is specified in the row's words: a new tab starts with it.
- Choosing a tab gives the keyboard to the pane in front of it. A session that starts with a window does not take the
  keyboard; one that starts because its tab was chosen does.

**Why.** The owner's request of D143: settings are for what only a user can choose, and the product is polished along the
way. Read in the code and run in the real window on 2026-11-21:

- The Agent Area stored nothing. Its tabs and split tree were plain data in memory, its ids came from a counter, and its
  service had no storage. After every start the area was hidden and empty. A user who works with several agents side by
  side in a folder arranged them again each time.
- The plain data was already what a restore needs. Every transition of the tabs is a pure function over it, so what is
  kept is the same tree without its ids, and a session is described by its kind and its folder.
- Keeping a session's process through a reload is not a setting to turn on. A session's terminal is one the base hides
  and does not keep, so the base's layout of terminals has no entry for it, and which process the bridge that runs
  commands for a session belongs to is in the window's memory. And what would come back for an agent is unclear: its
  program holds a conversation with a provider, not a state the terminal can keep.
- A terminal of the system restores its windows and tabs and starts each shell anew. That is the meaning a user already
  has for "reopen".

Starting when first in view follows from the cost: an agent's session is a program that signs in and reads the folder,
and a folder closed with eight tabs would start eight at once. One tab's processes is what the user looks at.

Seen in the real window on the way: a press on a tab left the keyboard nowhere, since the press, which lands on what
takes no keyboard, took it back from the pane that had just been given it; and with the first build of this decision a
window that reloaded started the agent of the next tab while it closed, and left that process running. Both are rules
of the specification now.

A session whose program ended is left out because what its pane showed was that program's text, which does not come
back, and starting a program the user ended acts against them. A session that could not start is left out with it: at
the next start it would fail again, with its message, in a window the user had only opened.

The dot on the button is the mark D140 set aside as the title bar's. An agent rings the bell when it needs the user, and
a user who hid the Agent Area to work on the canvas is the one it has to reach.

**The base's settings this settles.** Fifteen pending settings become unlisted, and nothing is pending:

- `terminal.integrated.enablePersistentSessions`, `.persistentSessionReviveProcess`, and `.persistentSessionScrollback`:
  BaseHalf brings back the arrangement and starts every process anew. Every session is started as one the base does not
  keep, on this machine and on a remote one, so the three change nothing.
- `terminal.integrated.suggest.*` (12): the Agent Area's terminal is for agents and for a plain shell. An agent's session
  has no shell to suggest for, the extension that provides the suggestions does not ship
  ([what the package holds](specs/what-the-package-holds.md)), and completion is the shell's own, as in a terminal of the
  system.

**Alternatives.**
- *The base's persistent sessions*, attached to at a start. The obstacles above, and the text of an agent that looks
  alive and is not.
- *Starting every session at a start.* Eight agents start for a user who wanted to look at a note.
- *Starting none until a tab is clicked*, also in the tab in front. The Agent Area would open on an empty pane with a
  button, a step the product can do by itself.
- *Bringing back a session whose program ended.* Set aside above.
- *Telling an agent to continue*, by an argument of its program. Tuning an agent is a non-goal of the Agent Area; what an
  agent offers for it is the agent's own, and the user can ask it.
- *Keeping the arrangement in `.bh/`.* It is the state of a window on a machine, as the size of the sidebar is, and not
  content of the folder; git would show it.
- *A count on the button, or a mark that pulses.* One dot says a session wants the user; the tab says which.
- *Removing the skill to stop the record.* It also takes away what the skill tells an agent about cards (D143).

**Consequences.**
- The catalog: 15 pending settings become unlisted; pending is empty.
- The agent skill's text is version 16. Development builds wrote texts numbered 14 and 15 into BaseHalf's own copy, which
  never takes a lower number, so the next number that every copy takes is 16.
- One of the base's files carries a new change: Kill All Terminals goes to the Agent Area. The title bar's button gets
  its dot through the base's registry of title bar items, with no change to the title bar.
- Every session of the Agent Area is transient for the base, also without the command bridge.
- The smoke's fixture starts from nothing, so its step of the arrangement reloads the window.

## D148 — BaseHalf is light under a light theme: its colors are colors of the theme, with a value for each kind (NEW, 2026-11-21)

**Decision.** Everything BaseHalf draws takes its colors from the theme. The colors that are BaseHalf's own, the canvas,
a card's surface, borders and grays of text, the folder's golds, a connection's line, the ink of a shadow, the terminal's
palette, are colors of the base's color registry, registered in one module with a default for each kind of theme: dark,
light, high contrast dark, high contrast light. The dark defaults are the values the stylesheets held, so a dark theme
draws what it drew. The light defaults are a palette of their own: a canvas of quiet paper, white cards that stand on it
by a hairline and a little light, text near black, connections as quiet as in the dark, the theme's accent
([light and dark](specs/light-and-dark.md)). The product's themes are the base's two defaults, `Dark 2026` and
`Light 2026`; the profile sets no color customizations and no preferred themes, so the base's own setting
`window.autoDetectColorScheme` makes BaseHalf follow the system's appearance.

**Why.** The owner asked for the product itself to be polished along with its settings (D143: "既改产品又设计设置… 把我们的
产品整个打磨得更好"). The gear's menu offers Themes > Color Theme, and with a light theme the window came apart: a light
sidebar, title bar, and status bar around a black canvas, a white code card and a white toolbar on it, view controls
that could not be seen, a dark terminal in a light frame.

Measured in BaseHalf's sources (63 files that name a color): 889 uses of a variable of the theme, 440 uses of a variable
of BaseHalf's, and 283 literal values, 183 of them in stylesheets. The canvas stayed dark because its 17 base colors were
literal values in one block, and the 277 uses of its variables all lead there; the code card and the toolbars turned
light because they ask the theme; the terminal stayed dark because the profile's color customizations hold over every
theme. So the split was between what asked the theme and what did not, and what did not was small and already had one
place. That made a light BaseHalf the smaller change than it looked, and a dark BaseHalf under every theme the larger
one: 889 places would have had to stop asking the theme.

The base already has the mechanism the brief asks for, tokens with a dark and a light value chosen by the kind of the
theme: its color registry. A color registered there reaches the window as a variable, reaches every page in a frame under
the same name, changes with the theme in the same frame as the base's own colors, and can be customized by a user as any
color can. Nothing new had to be built to carry a color to the page of Rich or of a PDF.

**Alternatives.**
- *A dark BaseHalf under every theme* (the fallback of the brief): every surface keeps the dark palette and the shell
  is kept dark with it. It asks 889 places to stop following the theme, or the theme picker to stop offering light
  themes, and it leaves BaseHalf black beside a light app on the other half of the screen.
- *Variables in a stylesheet, switched by the class of the kind.* It works in the window, but a page in a frame loads no
  stylesheet of the window: the page of Rich already held copies of a card's three grays as literal values. Each bundle
  would keep a copy of the palette, and a copy drifts.
- *A theme of BaseHalf's own* (a theme file with BaseHalf's colors). A theme is chosen by its name; a color a user's
  other theme does not set would have no value by kind. The registry's defaults are by kind for every theme.
- *Theme-scoped color customizations in the profile* for the terminal (`"[Light 2026]": {…}`). They are by the theme's
  name, and a user's own customization of any color replaces the profile's whole object.
- *An inverted dark palette.* A light surface is not the dark one with its lightness turned around: shadows carry
  elevation in the light where borders do in the dark, a tint that glows on black is dirt on white, and the grays of
  text need other steps to keep their order and 4.5:1.

**Consequences.**
- A stylesheet or a source of BaseHalf's writes no literal color: a test reads the sources and fails on one outside the
  module of the palette and a short list of named exceptions (the black of a mask, the colors a note stores).
- A color with a share of transparency is a color of its own for each share (`basehalf.shadow32`). Mixing the share in
  the stylesheet was tried first and changed 1,300 to 3,400 pixels of each dark screenshot by one step of 255, along the
  edges of shadows: the browser computes a mixed color another way than a literal one.
- The terminal's palette moved from `workbench.colorCustomizations` of the profile to the registry's defaults of the
  terminal's own colors, by kind; the base's default themes carry no terminal colors. A user's customization of one
  color no longer loses the rest of the palette.
- Under a light theme a character of the terminal keeps 4.5:1 against the ground of its cell while the user has set no
  ratio, and 7:1 under a high contrast theme. The profile's default of 1 is for the dark palette. Seen in the real
  window: at 1, white on a red ground, the default text on black, and black on bright white could not be read on the
  light ground; at 4.5 all could, and none of the 16 colors as plain text changed.
- A change of the theme draws the new palette in one frame. Sampled every frame before this was built, a card's surface
  and border took nine frames to fade from the dark values to the light ones on a canvas that was already light: the
  card's own transition of 150 ms. While the theme changes, nothing in the window glides.
- `workbench.preferredLightColorTheme` and `workbench.preferredHighContrastLightColorTheme` are the base's defaults
  again. The color theme is no longer a setting that changes only the shell: the catalog's note that says so is out of
  date, and a row "Appearance" (Dark, Light, Match the System) can be built on `window.autoDetectColorScheme` and
  `workbench.colorTheme` alone.
- The colors a note stores are still dark-surface values in its file. Under a light theme each is drawn in its light
  form; the file is unchanged.
- Behind a picture, a video, a sound, and a PDF in Card Detail stands the paper of the canvas under a light theme, and
  the part a crop leaves out recedes into that paper: not a white page, where a picture with a white ground loses its
  edge, and not a dark stage, which would be a dark room in a light product.
- Under a dark theme the screenshots of the states the specification names are equal pixel by pixel before and after.

## D149 — The keyboard is always somewhere that answers (NEW, 2026-11-21)

**Decision.** When what had the keyboard goes away and nothing else took it, the keyboard returns to where it was, when
that is still there, and otherwise to the canvas. It is never on the page itself, and never on the empty editor group
that lies under the canvas. The canvas remembers one place, the card that last had the keyboard or the canvas itself, and
what takes a keyboard that has nowhere to be is, in this order: nothing while a dialog is open, an open overlay, the part
of the window the keyboard left when it has something for it (the Agent Area, with the session that comes to the front),
an editor of the base shown over the canvas, Card Detail, the remembered card, the canvas. A window that opens has the
keyboard on the canvas. See [where the keyboard returns](specs/keyboard-return.md).

With it:

- Card Detail that closes gives the keyboard to the card of its file. An overlay that closes over Card Detail gives it
  back to Card Detail.
- After a card's name is edited, the card has the keyboard. No card is selected, as before.
- After Escape ends the editing of a note on its card, the card has the keyboard, as a code card had.
- Escape in the panel under a generation card leaves the keyboard on the card itself, not on the frame the canvas
  library draws around it; and on that frame the arrow keys no longer reach the library.
- A session of the Agent Area that ends with the keyboard in it hands it to the pane that comes to the front.
- The repeats of a key that is held do nothing on the canvas once the keyboard is on another element than the one the
  key went down on, but for Tab and the arrow keys.
- The Tab key passes the empty editor group.
- The scene element has a name, "Canvas".

**Why.** The owner's request of D143: the product is polished along the way. D146 made the keys of the canvas commands
that act where the canvas has the keyboard, and left a note that after an overlay closes the keyboard is on the editor
group under the canvas. Measured in the real window on 2026-11-21, 44 ways of closing something over the canvas, with the
real keyboard and pointer, Command+= telling whether the canvas has the keyboard (it zooms the window when not):

- After Settings, the advanced list, and Keyboard Shortcuts closed, however they were closed, and in a window that had
  just opened, the keyboard was on the empty editor group. Command+= zoomed the window, and Delete, Enter, and the arrow
  keys did nothing with a card selected. The Command Palette, opened from there and dismissed, put it there again.
- With Settings closed over Card Detail, Escape no longer closed Card Detail, and a letter went nowhere.
- After Escape ended the editing of a note on its card, after a card or a draft was deleted with the keyboard on it,
  after a second Escape on a draft, and after `exit` in a session of the Agent Area, the keyboard was on the page itself.
- After Escape in the prompt of a draft the keyboard was on the library's frame, where Right moved the card by 5 and
  Shift+Right by 20; Move Card moves it by 1 and 10.

Read in the code and not pressed before the change: a press outside the editor of a name that left the name unchanged
gave the keyboard to the canvas a moment later, wherever the press had put it. After the change such a press into Files
left the keyboard in Files.

The base returns the keyboard to its editor area when an overlay closes over it, and BaseHalf's canvas lies over that
area. The browser puts the keyboard on the page when the element that had it is removed. Both are single places.

**The mechanism.** One part of the canvas view, `keyboardHome`, hears the two events and gives the keyboard by one pure
rule. The empty editor group is told when it gets the keyboard and hands it on in the same turn. For the page itself,
the browser of this build tells every element that loses the keyboard to nothing, also one that is removed, disabled,
hidden, or made inert (measured); the part looks once the turn that removed the element is over, so that whoever removed
it can give the keyboard to something first, and acts only when the keyboard is still on the page. The closings of the
canvas that named the scene element ask the part instead. No file of the base changes.

**Alternatives.**
- *A patch at each closing.* The canvas already had seven calls that gave the keyboard to the scene element by name, and
  the closings without one were the ones that failed. Every new closing would need its own.
- *Changing the base's overlay* to give the keyboard back to the element that had it when that element is in the editor
  part. It would cover the overlays and none of the removals, and it is a change in a file of the base.
- *Hiding the empty editor group* so that it cannot take the keyboard. The base's commands that give the keyboard to the
  editor area would then do nothing; with the group handing the keyboard on, they reach the canvas: Focus Next Part (F6)
  from Files gave the keyboard to the card that last had it.
- *Saying that the canvas has the keyboard while it is on the page*, by the context key alone. The keys would act, but
  what reads the window aloud and the ring would still say the keyboard is nowhere.
- *Looking on a timer or on every frame.* The browser's event is enough, and a key pressed in the one turn between is
  caught at the key.
- *Always the canvas itself, never a card.* Enter, F2, and Space act on the card that has the keyboard: after Card Detail
  or a name closed, the next key would do nothing.
- *Selecting the card after a rename*, so that its keys work from the blank canvas. The owner's rule is that no card is
  selected after a name is edited ([canvas card name](specs/canvas-card-name.md)); the card has the keyboard instead.
- *Holding back every key for a moment after a return.* A time is a guess. A held key is known by its repeats, and a
  key pressed anew is the user's.

**Consequences.**
- With a card selected and the keyboard returned to it, Delete and Backspace delete the card after Settings closes, as
  they did after the Command Palette closed; before, the keyboard was on the editor group there and they did nothing.
  Undo brings the card back.
- A card that takes the keyboard after a key shows its ring, also when it is selected, as it did after the palette
  closed. After a closing by the pointer it shows none.
- After a rename the keyboard is on the card, where F2, Enter, and Space act; before, it was on the blank canvas.
- A part of the window that should keep the keyboard that leaves it registers with `IBaseHalfKeyboardPartsService`.
- Code that closes something of the canvas asks `keyboardHome` and names no element
  ([architecture invariants](harness/architecture-invariants.md#product-shell)).
- What a screen reader says at a return was not heard; the names were read from the page.

## D150 — The shell says Sidebar and Agent Area, and one thing has one command (NEW, 2026-11-21)

**Decision.** Wherever a user reads a name of the base's for a part of the window, the shell shows BaseHalf's: the part at
the left is the Sidebar, the part at the right the Agent Area. The two names are one table with one function, and the
places that hand names out ask it: BaseHalf's menu service for every item of every menu, a context menu service of
BaseHalf's for every context menu, Keyboard Shortcuts for the name of a row, and the Settings editor for a description. A
user sees one command for one thing. A command of BaseHalf's own is listed in Keyboard Shortcuts by its name or not at
all. A context menu holds no hidden command, whoever makes it. See
[the commands and menus BaseHalf has](specs/commands-and-menus.md#the-words-of-the-shell).

With it:

- **Toggle Agent Area** is the base's toggle of the part: the title bar's button, View › Appearance, Customize Layout, the
  Command Palette, and Keyboard Shortcuts name it so, with Option+Command+B. BaseHalf's own command of that name is gone.
- **Toggle Agent Area Terminal** stays, with Control+Backquote and Command+J: it shows the Agent Area with a session,
  starting the First Session when there is none.
- Hidden, by D141's rule: the panel's toggle and the toggle of the base's terminal view, comment threads, the Refactor
  Preview, the terminal's kept sessions, the commands "in Group" that a command without the words does, the order of
  tabs, the sides of a split editor, an editor's own window, the places of views, Product Icon Theme, and the quick
  access of the base's agents.
- Configure Snippets is a command of the Command Palette only: the gear's menu and the Preferences menu do not hold it.
- Zoom Canvas Out has Command+Shift+-, as Zoom Canvas In has Command+Shift+=.

**Why.** The owner's request of D143: the product is polished along the way. Seen in the real window on 2026-11-21, after
D141 and D146 had taken out what BaseHalf does not have:

- The base's names stood where BaseHalf has its own: "Toggle Primary Side Bar (⌘B)" and "Toggle Secondary Side Bar (⌥⌘B)"
  on the title bar's buttons, eleven commands of the palette, the rows of Customize Layout, the groups of Open View,
  the context menus, and "Secondary Side Bar shown" for a screen reader. The base's files hold the two names 76 times in
  13 files.
- Five commands showed and hid the Agent Area under five names, three of them BaseHalf's own remaps of the terminal's
  and the panel's toggle.
- "View: Toggle Terminal" of the palette stopped the window. It opens the base's terminal view in the panel, BaseHalf
  closes that view, and the two went on until the window was killed: a whole processor, memory growing to 3.6 GB, no
  answer to the debugger. Reproduced twice.
- Keyboard Shortcuts listed 29 commands of BaseHalf's own by bare ids. 23 had no key: the commands of the canvas's
  menus, which take what the menu was opened on, and commands that BaseHalf's parts call. Six had a key and no name.
- The context menu of the sidebar's icons, which the base draws without the menu service, offered Extensions, Run and
  Debug, Move To, Activity Bar Position, and "Move Primary Side Bar Right", which runs a hidden command.

**Where the words are applied, and why there.** A name reaches a user from a registry through a few places, and a change
at those places covers what a base update adds: the menu service (the title bar, the application menu, the gear's menu,
the palette, the menus of views), the context menu service (every context menu, also one made by hand), the model of
Keyboard Shortcuts, and the Settings editor's description. An item whose name holds a word of the base's is handed out as
a copy; the registry keeps the base's text, so the base's own lookups by name still work. Five places are the base's own
drawing code and hold no name of a registry: the rows of Customize Layout, the groups of Open View, and what the layout and
the two toggles say to a screen reader. There the same function is called at the place, a marked line each.

**Alternatives.**
- *Editing the 76 strings.* Most are in commands BaseHalf hides, every one is a conflict at a base update, and a string
  a base update adds would come in the base's words.
- *Changing the text where the base localizes it.* It is the base's lowest layer, and it would change texts no user
  reads, the names of hidden commands among them.
- *Rewriting the entries of the menu registry at a start.* Extensions register later, several entries are separate
  objects for one command, and the base's code would read changed names where it expects its own.
- *BaseHalf's own Toggle Agent Area as the one command.* The title bar's button, the View menu, and Customize Layout run
  the base's toggle, and a button's tooltip shows the key of its own command: the key a user changes in Keyboard
  Shortcuts has to be the key the button shows.
- *One command for the button and for the keys of a terminal.* The button shows the Agent Area as it is and starts no
  session; Control+Backquote and Command+J start the First Session when there is none
  ([Agent Area terminal](specs/agent-area-terminal.md#the-first-session)). Making them one changes one of the two rules,
  which are the Agent Area's to change. They stay two commands, under two names that say which is which.
- *Names for the canvas's menu commands, and a key on the selection.* The keys of the selection are commands already
  (D146): Duplicate, Delete, Rename, Open. A second set under the menu's ids would be two commands for one thing.
- *A marked change in each menu the base draws itself.* There are at least four, and a base update adds entries to
  each. Every context menu passes one service.
- *Hiding Close Other Editors in Group and Close Saved Editors in Group.* They have no twin without the words; they stay
  under the base's names.

**Consequences.**
- The Command Palette lists 471 commands where it listed 491, and Keyboard Shortcuts 1,631 rows where it listed 1,757:
  124 commands left it, and none of BaseHalf's own is listed by its id.
- The panel's command is hidden. Command+J does what it did, as a key of Toggle Agent Area Terminal.
  [Layout controls](specs/layout-controls.md) says so, and says where the sidebar is as the catalog keeps it.
- "Toggle Agent Area" of the palette is the base's toggle: with no session it shows the sessions to choose from. Before,
  that name ran BaseHalf's own toggle, which started the First Session.
- The names of six commands that have only a key are in one list of the shell
  (`shell/common/basehalfKeyedCommands.ts`), since two of the commands are registered in folders this decision stayed
  out of. The window names a command of BaseHalf's with a key and no name in its log, and the smoke fails on the line.
- Nine of the base's files carry a marked line or two for the words, for an entry that led nowhere, or for what
  Keyboard Shortcuts lists.
- Left under the base's words, since BaseHalf has no word of its own for them: Focus Activity Bar, which goes to the
  sidebar's icons; Close, Maximize, and Toggle Sidebar of the "Modal Editor", which is the overlay; and "editor" for
  Source and for what Source Control opens.

## D151 — The layout is VS Code 1.147's, and the tabs at the top of the Sidebar join it (NEW, 2026-11-22)

**Decision.** The files of Modern UI that changed between VS Code 1.141.0 and 1.147.0 are at 1.147.0, merged three ways
as in D51. With them the icons at the top of the Sidebar are VS Code's connected tabs: they stand on a strip, and the
chosen one is a tab in the Sidebar's background that opens into the view under it, with curved shoulders where it meets
the strip's line. `workbench.experimental.modernUIEditorTabStyle` chooses connected tabs or the pills of 1.141; it moves
from the unlisted settings to the advanced list, since it now shapes a part BaseHalf shows. See
[workbench appearance](specs/workbench-appearance.md), requirement 13.

**Why.** The owner, 2026-11-22: VS Code's latest release changed its UI, "the place where the icons at the top of the
sidebar meet what is under them", and it looks good; bring reference/vscode up to date and learn from it. Measured
side by side, with the activity bar at the top in both: VS Code 1.147 drew a 32 px strip with a 36 by 33 px tab in the
sidebar's color, corners of 7 px, and shoulders whose line has the color of `modernPanel.border`; BaseHalf drew the
chosen icon on a rounded square of its own, apart from the Sidebar.

**Left out**, as with 1.141: the editor tab logic of the release (BaseHalf shows no editor tabs), translucent pop-ups,
and the files of the Agents window. Three upstream tests that read their results are skipped.

## D152 — Settings is drawn as the base's Settings: blocks on the page, no boxes (NEW, 2026-11-22)

**Decision.** BaseHalf's Settings keeps its pages and its controls' rules (D137 to D143) and takes the look of the base's
Settings at 1.147: the list of pages is a list of names, the page shown in bold; a page's title is 26 px and a section's
22 px; a setting is a block with its name, the line about it, and its control under them; a setting that is on or off is
a check box with that line beside it; a block under the pointer has the background of a row, and a setting with a value
of the user's or the folder's has the base's mark of a changed setting at its left. The Providers page keeps its lists and
loses its frame: the card types and the regions are tabs as the base's User and Workspace are. See
[Settings pages](specs/settings-pages.md#how-settings-looks).

**Why.** The owner, 2026-11-22: learn the base's Settings too, "do not make a pile of boxes". Seen in the window: every
section of General, Canvas, Notes, and Agent Area stood in a bordered box with lines between its rows, the switches were
those of a phone, the page shown in the list was a filled rounded box, and the Providers page was a box with a tinted
column and a segmented control in it. The base draws none of these.

## D153 — Each part of the window zooms by itself (NEW, 2026-11-22)

**Decision.** The keys that zoom change the zoom of the part that has the keyboard: the canvas its zoom, the Agent Area
the size of its text, a PDF its zoom, a book the size of its text, and anywhere else the window's zoom. Each zoom is its
own. The window's zoom is the size of Files, the bars, the menus, Settings, Card Detail, and the controls around the
canvas and in the Agent Area; it does not change the size on the screen of the canvas's cards or of the Agent Area's
text. The canvas's zoom is the size of its cards on the screen: the scene draws at it divided by the window's zoom
factor, a folder keeps it, and a change of the window's zoom keeps it in the frame that draws the change. The Agent
Area's text is `terminal.integrated.fontSize`, which Larger Agent Area Text, Smaller Agent Area Text, and Reset Agent
Area Text Size change on the keys that zoom; the terminal draws it divided by the window's zoom factor. See [each part
zooms by itself](specs/zoom.md).

**Why.** The owner, 2026-11-22: the Agent Area zooms in step with every other place; the Agent Area, the canvas, and the
UI around them should each zoom by itself. Pressed in the window before: Cmd+= with the keyboard in the Agent Area's
terminal zoomed the window to 120%, a card on the canvas grew from 600 to 720 device pixels and the Sidebar from 592 to
710, and the canvas's zoom control still said 100%.

**Considered.**
- One zoom for everything, the base's: a size chosen to read an agent's answer made every list and every card larger.
- The keys of each part, with the window's zoom still drawing the canvas and the terminal larger: a part's size would be
  two numbers, and the canvas's 100% no one size.
- Scaling the canvas by a style of its own: the canvas library measures the pointer against the page and against its
  own size, and a scaled box puts every press beside its place.
- Keeping the point at the middle of the canvas when the window's zoom changes: the room the canvas loses to a larger
  Sidebar and Agent Area is known only after the window has drawn the new zoom, a frame late. The top left corner stays,
  as on any other change of the canvas's room, and needs no size.
- The reader's keys as commands that tell the page to zoom: a key pressed in a book's text belongs to the frame of the
  text, which the window does not hear. The page keeps its keys, and Zoom Reader In, Zoom Reader Out, and Zoom Reader to
  100% hold them from the window, with names (D150).

## D154 — The Agent Area's tabs are the connected tabs of the base's panel (NEW, 2026-11-22)

**Decision.** The tabs of the Agent Area are drawn as VS Code 1.147 draws the tabs of its panel and of the side pane
of its Agents window: a strip in the session's own background with a line at its foot, tabs as wide as their names in
the font of the window at 13 px with thin dividers between them, and the active tab opening into the session, its top
the card's border, its sides rounding into it, and shoulders curving into the line at the foot. The buttons at the end
are the panel's title actions. See [workbench appearance](specs/workbench-appearance.md), rule 14.

**Why.** The owner, 2026-11-22: the Agent Area should learn from the feel of VS Code's tabs at the bottom (Problems,
Output), or from VS Code's own agent UI. Both, seen in the installed VS Code 1.147.0, are one look: the panel's tabs
and the Agents window's Changes and Files are connected tabs, and the Sidebar's tabs became them in D151. The Agent
Area was a browser's tab bar: a darker frame around equal tabs of 11 px, centered, the active one a lighter block.

**Considered.**
- The Agents window's list of sessions in a sidebar of its own: the Agent Area is beside the canvas, and a list would
  take the room its terminals need; the tabs keep each session one press away, with its key.
- The cap's own top line, as the panel draws over its frame: the Agent Area's strip lies inside the card, so the line
  stood 1 px under the card's border and doubled it. The card's border is the tab's top.

## D155 — The right end of the title bar is More and the Agent Area's button (NEW, 2026-11-26)

**Decision.** The right group of the title bar holds two buttons: More, drawn as three dots, and then the button that
shows and hides the Agent Area, which is the last, at the edge of the window where its part is. More opens the one menu
of the title bar for what is about the application: Settings first, with Keyboard Shortcuts, Themes, and Layout Density;
then Command Palette and Customize Layout; then Accounts, a submenu; then the entries of an update. The title bar has
no gear, no Accounts button, and no second button of three dots. More shows the badge the gear and the Accounts button
had, for an update that is ready and for a request to sign in. `workbench.layoutControl.type` is locked at `toggles`.
See [layout controls](specs/layout-controls.md#the-right-group) and
[the commands and menus BaseHalf has](specs/commands-and-menus.md#the-menus).

**Why.** The owner, 2026-11-26: should the upper right keep only the Agent Area's switch and the three dots, with
Settings chosen inside the three dots? Read in the window the same day: the right group held four buttons, the Agent
Area's, Accounts, the gear, and the tool bar's own overflow of three dots. The Accounts menu held one entry, Manage
Extension Account Preferences, and the overflow one, Customize Layout. The gear's menu held six entries and was already
a menu of several things, of which Settings is one; three dots say that, and a gear says Settings alone.

**Considered.**
- Keeping the gear as the one button: Settings is also in the application menu and on Command+Comma, so the
  gear is not needed to find it, and the menu under it holds more than settings.
- The three dots last, where the tool bar's overflow stood: the button of the sidebar is the first thing at the left
  end (D56), and the Agent Area's is its mirror at the right edge, beside the part it shows.
- The accounts listed in the submenu, each with its own submenu, as the Accounts menu drew them: the list is built
  inside the base's Accounts button, with the sessions of every provider read at start. Manage Accounts, the base's
  command, lists the same accounts and offers the same for each, and reads them when it is chosen.
- Leaving `workbench.layoutControl.type` to the user: as `menu` the title bar loses both buttons of the layout, and
  as `both`, the base's default, the base adds Customize Layout as a button, which the tool bar folds into a second
  button of three dots.

## D156 — One command installs BaseHalf, opens the folder, and installs the skill (NEW, 2026-11-26)

**Decision.** `npx basehalf` is a second way to install BaseHalf, beside the disk image. Run in a folder by a person or
by their agent, it finds a BaseHalf that is installed or downloads the latest release, accepts it only as an installed
BaseHalf accepts an update (the manifest and the archive, each by its signature), places it, opens the folder as a
canvas, and has the application install the agent skill. It asks nothing, prints one line for each thing it did, and
leaves nothing of its own. The application gains one option of its command line, `--install-agent-skill`, which runs
Install Agent Skill in a window of the launch; the command never writes the skill itself. The package is `basehalf` on
the npm registry, from `packages/install/`, with a version of its own. See
[the install command](specs/install-command.md) and [agent skill](specs/agent-skill.md#commands).

**Why.** The owner, 2026-11-26, after reading the counts of the releases: should the home page carry a command that a
visitor pastes to their agent and then just uses BaseHalf; and, the same day, that there are commands which install a
skill at once, and that ours should download BaseHalf and open it. Read that day: in the week of release 0.7.0, which
was announced in four places, its disk image was downloaded 7 times. Installing by the disk image is four steps by
hand, one of them a command in a terminal that lets the system open an application which is not notarized, and a fifth
in the window, the offer of the skill. The people BaseHalf is for first already work with an agent: they have something
that runs a command, and they are in the folder they want to see. A command is also one line that a post or an answer
can end with, where "download it from the site" is a page to visit.

**Considered.**
- A page of steps for an agent to follow, with a sentence on the home page that points the agent at it: each agent
  reads such a page its own way and asks its user differently, so the result is not the same twice and cannot be
  tested. A command does the same for a person and for an agent, and an agent can be told to run it.
- Offering the skill through a general installer of skills, which copies a skill from a repository into the agents'
  folders: it installs the skill and not BaseHalf, and what it writes is a copy that no release reaches, where D83
  made the skill a link to BaseHalf's own copy so that there is one text. The repository publishes the skill for
  such installers all the same (D157), for someone who meets the skill before the application; Install Agent Skill,
  which this command asks for, puts a link in such a copy's place.
- The command writing the links itself: a second implementation of what a window does, with the states of D83 to keep
  equal in two places.
- A script fetched and piped into a shell: an agent that is careful shows its user the command it is about to run,
  and a script that is not yet on the computer shows nothing of what it does. A package of a registry has a name, a
  version, and its source in this repository.
- Trusting the release by its address alone: the application does not, and the archive is the application. The
  command holds the public key of the releases and checks what the application checks.
- Updating a BaseHalf that is installed: the application updates itself, and two programs that replace one bundle
  would have to agree on when.

## D157 — The repository publishes the agent skill as the application ships it (NEW, 2026-11-26)

**Decision.** The repository holds one published copy of the agent skill, `skills/basehalf/SKILL.md`, with exactly the
bytes the application bundles, and beside it what makes the folder `skills/` a Claude Code plugin: a manifest, a README,
and the license. A marketplace file at the repository's root lists that plugin. The text is written once, in the
application's source; a command writes the published copy from it, and a unit test fails when the two differ. The
plugin's version is the version of the text. The text of the skill gains three statements, as version 18: only BaseHalf
makes `.bh/`, having the skill makes no folder a workspace, and where BaseHalf is. How the application installs the
skill does not change. Listing the skill in a directory, or submitting it to one, is the owner's act and no part of
this. See [agent skill](specs/agent-skill.md#the-published-copy).

**Why.** The goal is that a person who meets the skill before the application is led to the application. Read on
2026-11-26: the open installer of skills looks for `skills/<name>/SKILL.md` in a repository and requires nothing else,
and Claude Code installs a plugin from any repository that holds `.claude-plugin/marketplace.json`. Directories of
skills and of plugins build their lists from these files, from what the installer installs or by reading public
repositories, without a review. The repository had neither file, so none of them could find the skill: it existed only
as a constant in the application's source, written to disk by the application. The skill is also complete without the
application in a folder that has `.bh/`, such as a repository that someone who uses BaseHalf shares: it says so itself
("whether or not BaseHalf is running").

**Considered.**
- The repository's root as the plugin folder, which the marketplace documentation shows for a repository that is one
  plugin: Claude Code copies the whole plugin folder at an install, and the root is 12,800 files and 187 MiB. `skills/`
  is four files.
- A plugin folder of its own with a second copy of `SKILL.md`: two published copies to keep equal. The manifest of a
  plugin may name the folders of its skills, so the folder that holds `basehalf/` can be the plugin.
- The plugin's files inside `skills/basehalf/`: an installer of skills copies that folder whole into the agents'
  folders, where a folder with a plugin manifest loads as a plugin and no longer as the skill `basehalf`, and the
  application takes over a copy only when it holds nothing but `SKILL.md`.
- A second text for the published copy, with an advertisement the bundled text does not have: two texts under one name
  and one version, and D36 holds for both. The three statements are true in the application's copy too.
- Generating the file at each release only: the copy would differ from the source between releases with nothing to
  show it. A test on every run shows it at once.
- No `version` in the plugin's manifest, so that every commit is a new version: a commit that changes nothing of the
  skill would make every install fetch it again.
- The application installing through the marketplace or the installer: set aside by D83, for the reasons given there.

**Consequences.**
- D43 and D83 stand. The application's install is the link to its own copy, made when the user asks; the published
  copy is for a person who has no BaseHalf yet. BaseHalf still writes nothing into a workspace for agents and nothing
  into `AGENTS.md` or `CLAUDE.md`, and `.bh/` stays the one sign of a workspace.
- A copy that a person installed from the repository is, to the application, a copy it did not link: the skill counts
  as not installed, the offer says Update or Install, and choosing it replaces the copy by the link (D83). Nothing was
  added for this.
- A change of the skill's text now changes four things in one commit: the source, its version, the published copy, and
  the plugin's version. The command writes the last two, and the test refuses a commit that forgot it.
- The published copy follows the default branch, so it can describe what the last release does not have yet, as a
  development build's copy does.
- Claude Code clones the repository to read its marketplace file. The plugin's README gives the form of the command
  that fetches two folders only.
- Not checked until the files are on GitHub: an install from `Pointa-Labs/basehalf` by either command, and any listing.

## D158 — The root of the repository is the VS Code tree (NEW, 2026-11-26)

**Decision.** The tree of VS Code that BaseHalf is built on is the root of the repository; until now it was the folder
`vscode-base/`. BaseHalf's own code stays where it was inside that tree (`src/vs/workbench/basehalf/`,
`extensions/basehalf/`, `build/basehalf/`, and the `scripts/basehalf-*` files), and the folders of the repository
itself sit beside VS Code's: `docs/`, `skills/` with the marketplace file (D157), and `packages/install/`, the package
of the install command (D156), which becomes a project of its own with its own lockfile. The pnpm workspace of the
product before D20 goes, with `packages/core/` and `packages/desktop/`. Where VS Code and BaseHalf had a file of the
same name, BaseHalf's stays: `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `AGENTS.md`, `.github/`, and
`.git-blame-ignore-revs`. VS Code's license is `LICENSE-VS-Code.txt` beside BaseHalf's `LICENSE`, and the record of
what was taken from upstream is `docs/vscode-upstream.md`. VS Code's instructions, prompts, and skills for its own
agents are not kept. The build still writes the application inside the repository, and installing the dependencies
links nothing into `.claude/`. GitHub's CI checks the product: its types, its layers, and its unit tests that run in
Node. See [spec-driven development](specs/spec-driven-development.md#basehalf-source-tree-boundary) and
[verification and delivery](harness/verification-and-delivery.md#github-ci).

**Why.** The owner, 2026-11-26: the structure of the repository feels strange now that all of it is the VS Code base.
Read that day: 12,459 of the repository's 12,845 files were in `vscode-base/`, and everything that ships came from
there. The root held the pnpm workspace of the product before D20, whose `packages/core/` and `packages/desktop/`
D20 had already made history, and many files twice, one of each pair VS Code's: two READMEs, two licenses, two
`.github/` folders, two `.npmrc` files, and two versions of Node, 22.12 and 24.17. Three things followed from the
layout. GitHub's CI type-checked, built, and tested only that workspace, so a green check said nothing about the
product. `npm install` linked the instructions VS Code writes for its own agents into `vscode-base/.claude/`, so an
agent that read a file there was told to follow them, among them a Microsoft header on every file and a folder that
D122 removed. And every command began with `cd vscode-base`, as did about a hundred lines of the docs. The layout came
from the months when the core package was the center of the product and VS Code a submodule inside the repository;
D20 moved the center, and the folders stayed.

**Considered.**
- Removing the old workspace and keeping `vscode-base/`: a smaller change, and the product would still live in a
  folder named after what it is built on.
- Renaming `vscode-base/` to a name of the product: every path changes as in a move to the root, and the second level
  stays.
- VS Code as a submodule or as patches applied when building, as products do that keep other components beside VS
  Code: BaseHalf changes VS Code's files in place, each change marked `// BaseHalf:`, and nothing beside the tree
  needs the root.
- Leaving the build's output beside the repository, where VS Code's build puts it: every worktree in the same folder
  would write the same `VSCode-darwin-arm64`.
- Checking the licenses of the product's dependencies in CI at once: two of the 137, jschardet (LGPL-2.1+) and the
  codicons (CC-BY-4.0), are outside the allowlist, and taking them in is a maintainer's review under the
  [dependency policy](dependency-policy.md), not part of a move.

**Consequences.**
- The move is a commit of renames, so `git log --follow` and blame read through it.
- A branch made before the move merges by git's detection of renamed folders. The ignored folders of its worktree,
  `node_modules` and the build's output, are moved by hand.
- The source tree has one directory and one marker, `.basehalf-no-workspace-setup` at the root.
- The Electron unit tests, the smoke, and eslint stay in the push gate on the developer's machine, not in CI.

## D159 — The commit hook checks the files of a commit (NEW, 2026-11-27)

**Decision.** The hook that git runs before a commit, VS Code's hygiene check, checks the files of the commit, and
BaseHalf's code passes it. It checks the copyright header, the indentation, characters outside ASCII, the format of
TypeScript, eslint with a warning counted as an error, and the names of CSS variables. The check knows what is
BaseHalf's:

- The header is Pointa Labs' in BaseHalf's own folders and VS Code's elsewhere, by the folders of the eslint rule.
- Chinese characters are allowed, since the product shows them and sends them to providers that read them.
  Full-width punctuation is not: it resembles ASCII's, and a line that needs it says so.
- Bundles of other projects' code, the smoke's films, and a file of license texts are left out.
- `product.json` may name a gallery, which is Open VSX; it may not name Microsoft's Marketplace.
- VS Code's list of CSS variables is written again by its release test, with BaseHalf's colors in it, and the
  variables that BaseHalf's stylesheets declare themselves are in a list of their own beside it.
- A file of VS Code's may import a `common/` module of BaseHalf's without a report, and any other import of BaseHalf's
  from it is reported; the window's side of the extension host, `vs/workbench/api/`, may import every layer, as
  before. D125 had lint report every such import as a list of the places where BaseHalf hooks into VS Code; a search
  of VS Code's folders for `basehalf/` gives that list.

See [the commit hook](harness/verification-and-delivery.md#the-commit-hook).

**Why.** While the tree was the folder `vscode-base/`, the hook ran in that folder and git named the staged files
from the repository's root, so the check found none of them. From 2026-06-30 on it ran one rule, the one against new
JavaScript files, and every commit passed. With the tree at the root (D158) the paths meet, and the first real run,
over all files, gave 11,419 findings, all in BaseHalf's code or in lines BaseHalf changed. The owner, asked on
2026-11-26 whether to keep the hook to the one rule it had run or to clean up now: clean up now until it passes.
Most of the findings were the check not knowing BaseHalf: 8,691 lines of one bundle of another project's code, 991
files with Pointa Labs' header, 134 "characters" in three films, and 1,188 uses of CSS variables that VS Code's list
did not have. What was changed in the code: about 70 lines of comments that continued with spaces, about 85 lines
with a character the check refuses, 19 files off the formatter, and 163 lint warnings.

The check found three things that were wrong and not a matter of form. The command that kills a terminal used its
service accessor after an await, where an accessor no longer serves. The rule that found it sees only a parameter
written with the accessor's type; the review before the push read the two files and found six more commands with
the same fault, in parameters the rule does not see: running the selected text or the active file in a terminal,
attaching to a session, two ways to split a terminal, and New File. All read their services first now. 12 CSS variables are read that nothing
declares; 11 have a value to fall back on, and `--last-tab-add-tab-width` in the Modern UI's tabs has none. And a
model of the canvas, `basehalfCanvasFlowSnap.ts`, is typed with React Flow in the `common/` layer, which may not
import it (D60). Moving it to `browser/` showed what it had hidden: React Flow's types bring the DOM's types into
every layer, so the layers check never saw that `basehalfCanvasScene.ts`, also in `common/`, names `HTMLElement` in
nine places.

**Considered.**
- Keeping the hook to the rule against new JavaScript files, as it had run, and cleaning up later: the owner chose
  the cleanup now, before the move, so that the move itself is checked.
- Not counting eslint's warnings in the hook, so that the imports of BaseHalf's models could stay a list of warnings:
  the rules against selectors, leaked disposables, and an accessor after an await are warnings too.
- Rewriting the 31 lookups by selector so that the views keep the elements they make: a change to working views
  that does not belong to a cleanup. Each has `eslint-disable-next-line` on the line before, as 11 others already had.
  Seven more were no lookups in the window's document but a parameter named `document`, now `targetDocument`.
- BaseHalf's CSS variables in VS Code's list: the release test writes that file, and an update of VS Code changes it.
- A suppression on each line of Chinese text: about 45 lines for one rule that has no reason against Chinese.
- Moving the model typed with React Flow to `browser/` and the scene's types after it: the generation cards'
  views read the scene's types, and their folder comes before the canvas's in the order of the views (D124), so
  the types would have to be split between the layers. That is a change to the canvas's design, not a cleanup. The
  model stays where it was, with the rule suppressed on its import and the reason beside it.

**Consequences.**
- A commit fails on a finding in a file it touches. `npm run precommit` is the same check by hand.
- A new CSS variable of a stylesheet's own is added to BaseHalf's list, and a new registered color needs a run of
  the release test, or the commit that uses it fails.
- The hook takes a few seconds for a commit of a few files and about two minutes for all 12,458.
- The cleanup is commits of its own before the move, so the move stays a commit of renames. The commit that only
  changes whitespace is in `.git-blame-ignore-revs`.
- `--last-tab-add-tab-width` is still read without a value. It is in the list as it is, and whether the tabs need it
  is not decided here.
- The layers check still cannot see a DOM type in a `common/` module, as long as a `common/` module imports React
  Flow's types. `basehalfCanvasScene.ts` is the one module known to have them.

## D160 — jschardet and the codicons are accepted, and CI checks the product's licenses (NEW, 2026-11-27)

**Decision.** Two of the product's production dependencies are outside the allowlist of the
[dependency policy](dependency-policy.md) and are accepted as they are used: jschardet 3.1.4 (LGPL-2.1+), by which
VS Code guesses a file's encoding, and `@vscode/codicons` 0.0.46-21 (CC-BY-4.0), the workbench's icon font. Each is
an exception by name and version in the license check, which now checks the production dependencies of the product
as well as those of `packages/install/`. `ThirdPartyNotices.txt` has an entry for jschardet.

**Why.** D158 left the product's dependencies out of CI's license check because of these two, for a maintainer's
review. The owner, 2026-11-27, asked whether the product has them at all and whether they stand in the way of
selling it, and then accepted them. Both came with VS Code and ship in every build of it. Read that day, in a
fresh install of the production dependencies alone: 132 packages; the other 130 are MIT, ISC, BlueOak-1.0.0,
Apache-2.0, BSD-3-Clause, or a choice of licenses that includes one of these. jschardet ships unchanged as a file of its own, with its license beside it, so
the LGPL binds that file and not the program that loads it. CC-BY-4.0 asks for attribution and allows commercial
use. `ThirdPartyNotices.txt`, which is VS Code's list of what its source incorporates, named the codicons and not
jschardet, whose license asks for a notice that the library is used.

**Considered.**
- LGPL-2.1+ and CC-BY-4.0 in the allowlist: every later package under them would pass without a review.
- An exception by name alone: a later version, which may change how the library is built or licensed, would pass.
- Replacing jschardet: it is the library VS Code's own encoding service is written against.
- The dependencies of the built-in extensions in the check: an extension's bundle takes them in when it is built,
  and the policy keeps their notices beside the bundle.

**Consequences.**
- A new version of either package fails the license check until the exception names it.
- Terms of use that BaseHalf may write later cannot forbid replacing jschardet or studying the program to that end.
- The entry for the codicons still names the version VS Code recorded, 0.0.46-0; the attribution is the same.
- The first run of the check on GitHub comes with the next push.

## D161 — A world is a card that opens into 3D, built by BaseHalf's own engine from a file of steps (NEW, 2026-11-29)

**Decision.** BaseHalf gets a new kind of card, the world. A world's file (`*.world.json`) is a list of steps in
plain text: make a box, round these edges, hollow it, cut this opening. An engine of BaseHalf's own builds exact
solids from the steps and shows them: the card shows a picture, and the card opens into a world a person can turn
and point in. The agent in the Agent Area writes the file as it writes a note, a person changes the same file by
working in the world, and a command runs the same engine without the window so that an agent can check and look at
what it made. The canvas stays flat. The geometry kernel under the engine is SMLib of NVIDIA's USD BRep
(Apache-2.0), compiled to WebAssembly with BaseHalf's operations written against it.
[Worlds](specs/worlds.md) is the specification.

**Why.** The owner, 2026-11-29: a product made of hardware should be as easy to make as software has become with
agents, "言出法随": say what should change and the model changes, round after round, and then buy the parts and
build it. The owner's words on each point of the decision, the same day:
- where 3D lives: "沿着我们的这个画布做一个 3D 卡片。3D 卡片里面打开就是一个世界，在这个世界里面，用户怎么折腾都可以";
- who the intelligence is: "这个 AI 还是屏幕另一半的 Agent";
- how a person changes it: "所有逻辑都和我们在改一篇 note 一样：Agent 可以写一篇 note，我们人类也可以打开去编辑 note";
- an engine and no second description beside it: "我们要做的是不是一套引擎，而不是一份描述性的文本？因为如果用描述性的文本，我们就得比如说定义什么是孔，还得定义这个孔怎么摆放";
- whose engine: "我们可以基于宽松许可的引擎，再自己去迭代改进这种引擎，不用依赖那些不宽松的引擎", and of the kernel
  chosen, after the measurements: "那个 NVIDIA 的，我觉得我们可以用";
- what it is for beyond shapes: "我希望这个世界里除了静态物体，还可以有像芯片这样的数字孪生。因为我们的目的是让用户自由地创造硬件产品".

What an agent has when it writes code, and a shape in BaseHalf lacked: a source that is text, an answer within
seconds, checks that run, and a history. A file of steps gives the first and the last, the engine in the window and
in a command the other two. The file holds no vocabulary of BaseHalf's own beside the operations: a hole is a
cylinder taken out of the body, and "hole" is a word of neither the file nor the engine.

Measured on 2026-11-29: three exact kernels under licences the [dependency policy](dependency-policy.md) allows
each built the lower shell of a small desk device in nine steps to within 0.0003 mm³ of the volume an established
kernel computes, in 93 ms, 281 ms, and about 1.4 s. The kernel chosen compiled on the owner's machine with the
system's own compiler in 18 seconds, 234 of its 235 files as they are.

**Considered.**
- A 3D space in place of the canvas. Most of what a product is made of is flat: notes, drawings, schematics, lists
  of parts, code. They stay cards, and a world is one card among them.
- A kernel written from nothing. Each kernel in use holds three decades of work on the cases where rounding and
  cutting fail. The kernel is taken, and changed where BaseHalf needs it to be.
- The most complete open kernel. Its licence is a weak copyleft: a version changed by BaseHalf would stay under it.
- A program in a general language as the file. An agent writes it well, but a hand cannot change it: a moved part
  or a changed number has no one place in a program. A list of steps has one place for each.
- A complete open CAD program of one of the measured kernels as the engine, driven as a second program. It built
  the part with every step right and kept a changed part's later steps, but took about 1.4 s for each change, its
  program is larger than BaseHalf's whole package, and it would be a second window's worth of interface to keep in
  step with BaseHalf's.
- A scene format of the film and simulation industries as the file. It holds results, not the steps that made them,
  so it is a format to write for other programs, not the source.
- Generating shapes with the providers of 3D models. They make meshes that look like a thing; a part that is made
  needs exact sizes, and the agent already writes those.
- The command for agents running in the window, as `--generate` does. An agent then checks a shape only while a
  window is open. The engine runs in the command's own process.

**Consequences.**
- BaseHalf ships a geometry kernel. Its sources are fetched at a pinned commit and built by a script of the
  repository; the built module is checked in with the record of what it was built from.
- The first part is the file, the engine, the command, the card, and the view with pointing. Changing a world by
  hand, several worlds in one with joints and motion, files brought in from other programs, checks between objects,
  circuit boards and chips, and exact files for machining each follow with their own part of the specification.
- What a person selects in a world is recorded for agents as a face by its name, so "this hole" has a meaning.
- The skill for agents describes the format of a world file and the command.
- Nothing of this is in a release until the first part passes its acceptance criteria in a real window.

## D162 — A board is a file of parts and nets that BaseHalf's engine routes, checks, and writes for a factory (NEW, 2026-11-29)

**Decision.** BaseHalf gets a second kind of file that an engine of its own builds: the board (`*.board.json`). The
file says what is on a circuit board, where each part stands, and which pins are connected. The engine draws the
copper between them, checks what it drew as geometry, apart from how it was drawn, and writes the files a factory
takes. The file holds no trace: the same file gives the same copper. A command runs the engine without the window,
as `--world` does. [Boards](specs/boards.md) is the specification. Footprints, the router, and the writer of Gerber
files are libraries of the tscircuit project (MIT and ISC), each at an exact version behind one module of
BaseHalf's; the check, the lists of parts, and the picture are BaseHalf's own.

**Why.** The owner, 2026-11-29, on what worlds are for: "现在大语言模型已经可以让用户轻松地创造软件产品了，但是硬件产品还说不上轻松创造。主要硬件产品里面还有电路板，还有各种结构件等等一系列的难题", and in the standing goal of the work: "实现我们要实现的大方向，包括一些芯片设计等等". A product of hardware is a shell and a board; D161 gave the shell.

A board follows what D161 found for a shape. An agent has a source that is text, an answer within seconds, checks
that run, and a history. Reports of 2026 on agents that design boards agree that a description written as data,
answered by an engine, does better than a board file written whole, where one number off a grid step breaks it.
Measured on 2026-11-29: a board of 13 parts and 10 nets on two layers was routed from a list of parts and nets in
0.67 s without a network, 10 of 10 nets, and a check written apart from the router found every net in one piece and
one defect of the router (four traces narrower than asked), which is why the check is BaseHalf's own and is the
judge.

**Considered.**
- The files of an established board program as the source, with that program as the engine. It is under a strong
  copyleft, the user has to install it, BaseHalf cannot show what it does, and its files are the format agents
  write worst.
- A program in a general language as the source, as the libraries' own project has it. A hand cannot move a part
  in a program; D161 decided the same for a shape.
- The libraries' own data format as the file. It holds the copper with the description, and it had 83 releases in
  three months: it is a good form to keep inside, behind BaseHalf's own file.
- A router of BaseHalf's own. Routing is the kernel of this engine as the geometry kernel is of D161's: it is
  taken, and what is BaseHalf's is the file, the check, and what a person sees. Two other routers under licences
  the policy allows were tried or read; one put vias on pads, the others have no build that runs here.
- Trusting the router's own check. It passed the traces that were too narrow.

**Consequences.**
- The first part is the file, the engine, and the command. The card of a board, the view it opens into, a board as
  an object of a world, a hand moving a part, and running the circuit follow, each with its part of the
  specification.
- The libraries change every few days: each is held at one exact version, and a new one is taken only with the
  measured board built again and its copper compared.
- The router's bundle carries other projects' code without their notices; their licences are listed before
  anything of this ships.
- Nothing of this is in a release until the first part passes its acceptance criteria.

**Changed 2026-11-29: the plain names of some footprints have sizes of BaseHalf's own, and a name is read whole.**
The first form of this decision said that the names of footprints are the library's own and that BaseHalf keeps no
list beside them. An agent that was given only the skill's text designed two boards the same day, and 23 of its 26
checks that were not `ok` were made to find out what a footprint is. What it found: the library's `soic8` has pads
1.0 by 0.6 mm on rows 4.3 mm apart, which end 2.65 mm from the middle. The narrow package of 8 pins (JEDEC MS-012)
has a lead span of 5.8 to 6.2 mm, so its leads end 2.9 to 3.1 mm from the middle, beyond the pads. IPC-7351 at
density level B, as two makers' documents state it, and the drawings of Texas Instruments and Microchip give pads
1.55 by 0.6 mm on rows 5.4 mm apart. The library's `tssop` has a pitch of 0.5 mm where every drawing of the package
of 8 to 20 pins has 0.65, and its `msop` counts the pins of the right row from the top, so that pin 5 of eight lies
beside pin 1. It also passed over what it did not know: `soic8_padlength2mm` gave the pads of `soic8`, and
`pinrow2x3` a row of two pins.

So the names stay the library's grammar, and BaseHalf adds two things in it.
[Boards, "The plain names and the standard parts"](specs/boards.md#the-plain-names-and-the-standard-parts) has the
table of what was held against which document.
- For `soic8`, `soic14`, `soic16`, `ms012`, `ms013`, `tssop8`, `tssop14`, `tssop16`, `tssop20`, and `msop10`, the
  plain name gives the published pattern, written as the library's own pieces after the name's first piece. Every
  `msop` is numbered counter to the clock. The other names of the table are the library's, kept where a published
  pattern agrees with them within 0.1 mm, and marked "not verified" where the makers' patterns differ.
- A name is read whole: a piece after `_` whose taking away changes nothing of what the library gives, and a first
  piece the library reads short, are errors of the file. This is found by asking the library twice, not by a second
  grammar of BaseHalf's.

Considered and not done: a table of BaseHalf's own pads for every package (the library says each of these patterns
exactly, and pieces of the file keep working on top of them); changing a pattern for which the makers' drawings
differ (no dimension is guessed); a warning in the report in place of an error (a board that got another size
than was asked must not be `ok`). The measured board has other copper since: 19 vias and 258.983 mm where it had
13 and 246.422, because the pads of its `soic8` lie 0.55 mm further out. It is `ok` as before.

## D163 — A board runs its microcontroller's firmware against a circuit of digital nets, and reports what it did (NEW, 2026-11-29)

**Decision.** A part of a board file may say what it does (`model`): a supply, a regulator, a resistor, a light, a
button, a microcontroller with its clock and its firmware. `basehalf --board` gets a form that runs the board: the
firmware runs in a model of the microcontroller, against the circuit the file's nets make, and the report says which
lights were on and when, what a serial line said, how often a net rose, and what in the circuit cannot be right.
[Running a board](specs/board-running.md) is the specification. The first microcontrollers are two of the AVR
family, run by avr8js (MIT) at an exact version behind the board engine's adapter; the circuit, the models of parts,
and the report are BaseHalf's own.

**Why.** The owner, 2026-11-29: "我希望这个世界里除了静态物体，还可以有像芯片这样的数字孪生", and in the standing
goal: "包括一些芯片设计等等". D161 gave a product its shell and D162 its board; a board that cannot be run is a drawing.

An agent that writes firmware and cannot run it reasons about code. Studies of 2025 and 2026 agree that feedback from
running raises what agents get right by wide margins, and that without it models put messages where behaviour should
be. In the one study with an emulator in the loop, a model's own checks of its work barely moved its results and a
judge outside it did: so the engine reports facts and finds what is wrong in the circuit, and does not ask the model
whether it is content.

Measured on 2026-11-29: a firmware of 288 bytes ran at 44 emulated MHz, 2.7 times the chip's own speed, and its
timings came out to the hundredth of a hertz; a circuit of digital nets in 150 lines found each planted fault.

**Considered.**
- An analog simulator under the circuit. The established one carries code under a weak copyleft in its default
  build, and so do the builds of it that are offered under a permissive licence. Lights, buttons, and a pin held to
  ground need levels and not voltages; voltages come when a part needs them.
- The RP2040 first. Its emulator is as good, but firmware built with its usual kit calls a boot ROM whose licence
  allows two of its files only on the chip itself. It follows a ROM of BaseHalf's own.
- A library of part models. None exists under a licence the policy allows: the one that is published holds pictures.
- Shipping a compiler. A compiler for these chips is a program under a strong copyleft that the user installs; an
  agent calls it, and BaseHalf reads the file it wrote.
- Judging the run against what was wanted. What a product is meant to do is not in the board file, and the reader of
  the report knows it.

**Consequences.**
- The board file is the one place that says which pad is which pin: a microcontroller's pins are named by the
  chip's own port names.
- A run uses the nets as the file gives them and draws no copper. That the copper joins them is the check's to say,
  and the report of a run says that it did not look.
- A machine without a compiler for the chip has nothing to run. The agent skill says which programs an agent looks
  for; this is the weakest link of the first part, and it is not BaseHalf's to close by shipping one.
- The window shows a run on the board in a later part.

**Changed 2026-11-29: the board view runs the board.** The direction set the same day: a board in BaseHalf is the
twin of the hardware, which an agent on the other half of the screen writes, board file and firmware, and which a
person watches and tries. So the view has Run and Stop, the board's time follows real time one to one, lights are drawn
lit, a button is pressed with the pointer, and the serial text and the findings of the run stand in the view's
strip ([Running a board, "A run in the board view"](specs/board-running.md#a-run-in-the-board-view)). The run is
the command's own runner, advanced in step with real time in the window's worker, so the twin a person watches and
the report an agent reads are one model. A run in the view writes nothing, and the report stays the command's.
Considered and not done: a speed other than the board's own (a person tries a board at its speed; the command runs
it faster); keeping the run going after the view closes (nothing shows it then); a light in the colour its part's
`value` names (the board's colours are its own, and a value is free text).

## D164 — A chip of one's own is logic that a synthesizer wrote as gates, and a board runs it beside its microcontroller (NEW, 2026-11-29)

**Decision.** A part of a board file may be logic of the product's own: a description in a hardware language that a
synthesizer has written out as a netlist of gates, which the part's `model` names as a microcontroller's names its
firmware. The run of a board runs that netlist beside the microcontroller, on the same nets and in the same time, and
a board with logic and no microcontroller runs too. A part that gives a clock is a model of its own.
[Running a board](specs/board-running.md) is the specification. BaseHalf ships no synthesizer: it reads the netlist
that one wrote, in the format Yosys writes, and the simulator of gates is BaseHalf's own.

**Why.** The owner's standing goal, 2026-11-29: "包括一些芯片设计等等", and the direction of D161: a world holds
twins such as chips, so that a hardware product is made as software is. A product's own logic is the first form of a
chip that can be made today and tried at once: the same description later goes to a programmable part that is
soldered on the board, and to a shuttle for silicon.

Measured and read on 2026-11-29. Agents write logic that works when something runs it for them: single attempts pass
about a third of realistic tasks, and with a simulator in the loop the published loops pass nearly all of the small
ones. They write weak tests of their own, so the judge is the board that runs, as for firmware. What they get wrong is
reset, the two kinds of assignment, and widths, of which a missing reset is hidden by a simulator that knows only 0
and 1. A netlist of 250 gates was written in 0.6 s, and a simulator of gates in plain script ran it at more than four
million clock cycles a second.

**Considered.**
- Shipping the synthesizer. Its build for the web is 76 MB on disk and 17 MB packed, a tenth of the package, is
  offered as development versions, and takes a gigabyte of memory a run. D163 decided the same question for
  firmware: a compiler is a program the user has, and BaseHalf runs what it wrote. An agent installs the synthesizer
  from the package registry and runs it with a script of a few lines, which the skill gives.
- Reading the hardware language itself. A reader and an elaborator of it is the synthesizer's work, and two
  simulators of the language that are complete are under licences the policy does not allow.
- Compiling the netlist to machine code in the window. Twelve to forty times faster, and a compiler of 100 MB.
  It is the tier for a design that is too large for the simulator of gates.
- A programmable part's bit file, and silicon, first. Both begin with logic that works, and neither can be tried
  without waiting.

**Consequences.**
- A value is 0, 1, or unknown. A register that nothing resets is unknown until it is written, and what the board
  does with an unknown value is a finding of the run.
- Everything is without delay: the run says what the logic does, not how fast it can be clocked.
- A machine without a synthesizer has nothing to run, as one without a compiler has no firmware.
- The gates a netlist may hold are the ones the synthesizer's own library of gates has; a netlist of a maker's
  cells is refused in words that say how to write the other.

## D165 — A run knows the buses at the level of bytes: what the chip's bus hardware sent, a part on the I2C bus, serial input, and what the chip measures (NEW, 2026-11-29)

**Decision.** A run of a board reports what the microcontroller's own bus hardware did, byte by byte: each transfer
on its I2C bus with its time, the address, the bytes, and what was acknowledged, and each byte its SPI bus sent with
the byte that came in. A part of a board file may be a part on the I2C bus (`"is": "i2c"`): an address and a map of
registers, which answers the chip as a sensor or a memory does, keeps what is written to it, and is reported with
what it holds at the end. The request of a run may send text to the chip's serial input and give voltages to the
pins the chip measures. What cannot be right on a bus is a finding: a line of the bus that nothing holds high, a
part that is not on the lines of the chip's bus, two parts with one address.
[Running a board](specs/board-running.md) is the specification.

**Why.** The direction of D163, set 2026-11-29: the board in BaseHalf is the twin of the hardware. An agent writes
firmware and must see it talk to the things on the board; until now a run knew lights, buttons, a serial line out,
and logic, and firmware that reads a sensor stood still at its first transfer, waiting for a bus that was not
there. Most of what a first firmware does with a sensor, a memory, or a display is bytes to an address and bytes
back, and most of what goes wrong there is seen at that level: the wrong address, no answer, the wrong register,
lines that are swapped or not pulled up. The emulator already has the chip's bus hardware, so the bytes are there
to be read and answered.

**Considered.**
- A model for each sensor and each display by its maker's number. No library of such models exists under a licence
  the policy allows, and each is a part of its own to write and to keep right. An address with registers covers the
  bring-up of most of them; a display is the same part, and what was written to it is read from the report.
- The lines of a bus moved bit by bit, with a part that reads them. It is what a bus made by toggling pins needs,
  and what logic of one's own on a bus needs; the chip's own hardware gives whole bytes, and bytes are what is
  read in a report. It follows when a board needs it.
- The ATtiny85's buses. Its one shift register is clocked by the firmware itself, pin by pin, and gives no
  transfer with an address; it waits for the lines moved bit by bit.
- A transfer that nobody answers as a finding. Firmware scans a bus on purpose: it is in the traffic as not
  acknowledged, and the reader judges it.
- A measured pin with no voltage given as a finding. Nothing in the circuit is wrong then: the request gave no
  voltage. The report says so beside the pin, the pin reads 0, and the run is `ok`.
- Working a voltage out from the circuit. That is the analog circuit, which D163 left out; a voltage is what the
  request gives, read against the chip's supply voltage as the board's `supply` and `regulator` give it.

**Consequences.**
- The chip, as the runner knows it, tells its transfers and is answered: the emulator behind the adapter, and a
  script in a test, play a bus the same way.
- A bus whose line is not held high carries nothing in a run: no part answers until it has its pull-up, so the
  fault is seen in what the firmware then does, as on the desk.
- A part on the I2C bus answers only the chip's own bus hardware. A bus the firmware makes by toggling pins is not
  decoded, and a part on such pins is never addressed.
- The lines of a bus stay as the port leaves them: `nets` does not count the clock of a bus, and logic of one's own
  on those lines sees nothing of a transfer.
- In the board view the new findings are lines of the strip; the view sends no text and gives no voltage yet.

## D166 — A footprint may be a KiCad footprint file, and a board goes out as a KiCad board with its rules (NEW, 2026-11-29)

**Decision.** A part's `footprint` may be the path of a KiCad footprint file (`.kicad_mod`) in the workspace. BaseHalf's
own reader takes its pads, holes, sides, printed lines, and courtyard, and says what it does not take; what a board of
this version cannot hold is an error of the board file with the line of the footprint file. The file is read and
followed as a file the board shares sizes with. `basehalf --board` with an `out` that ends in `.kicad_pcb` writes the
board as BaseHalf built it, in KiCad 8's format, with a KiCad project beside it that holds the board's rules as KiCad's
design rules and its default net class. [Boards](specs/boards.md#footprints-from-kicad-files) and
[a KiCad board](specs/boards.md#a-kicad-board) are the specification. Both are BaseHalf's own code; no library is taken.

**Why.** Asked on 2026-11-29 how BaseHalf differs from a professional program of boards, the author answered that
BaseHalf will not out-feature one: its place is an agent taking a hardware product from an idea to files that run and
can be made, and two gaps follow. The owner agreed to a part on them ("可以，我觉得我们要往这个方向迭代一轮"), first
thought of copying a parts catalogue's library, and then asked whether that is needed when the agent knows its parts
("Agent 本来就知道应该用什么元件了"). Out: a board that needs what BaseHalf does not do (copper areas, more layers, a
person's hand) must go on in such a program, and factory files are edited by none. In: an agent knows which part to
use, but not the exact pads of a part that is no standard package, and BaseHalf keeps no library of parts: a copy of a
catalogue's library is what the catalogues' terms forbid, and it would be out of date the day it was taken. KiCad's
formats close both: they are open, the common programs import KiCad's board, and makers, library sites, KiCad's own
library, and converters of parts catalogues publish footprints as KiCad files.

Established on 2026-11-29 from KiCad's source and held against KiCad 10.0.7 (its `pcbnew` module and `kicad-cli`): a
pad's angle in a board file includes its footprint's angle; KiCad's angles go counter to the clock seen from the top, as
BaseHalf's do, with `y` down; a part on the bottom is mirrored in `y` and turned by half a turn more, so a part of
BaseHalf's on the bottom with `rotate` r is KiCad's at r + 180; the readers of 8, 9, and 10 take copper layers by their
place and the others by name, and the reader of 10 takes the nets of a file of 8 by their numbers. KiCad's documentation
of its formats is the one of KiCad 6 and 7, and was not the authority.

**Considered.**
- KiCad 9's format (20241229) or 10's (20260206). KiCad 8 holds all such a board has, opens nothing newer, and at least
  one importer of KiCad files takes only versions below 10.
- A library of footprints of BaseHalf's own, or a converter of parts catalogues. A part is described where it is used,
  and the files are published already.
- Passing over what a footprint file has that BaseHalf cannot hold. A part whose copper, holes, or rules are not what the
  maker drew is a board that is wrong; only paste, mask, and printing, which change no copper, are left and said.
- Writing round corners of the outline as arcs. The board KiCad makes would then differ, by up to 0.002 mm, from the
  polygon the check passed and the factory files draw.
- A zip of the project, as KiCad archives it. It follows when an importer needs it.

**Consequences.**
- A board can be continued in KiCad or a program that imports it, and KiCad's own check holds it to BaseHalf's rules
  and to KiCad's own; what KiCad finds beyond BaseHalf's check is KiCad's to say.
- The footprints of most makers and libraries are read. Paste windows and pads the mask covers are not yet held, custom
  pads drawn with lines of a width and areas that keep copper out are refused, and each is in the specification's list
  of what is unresolved.

## D167 — A board has copper areas, poured after routing from the routed copper (NEW, 2026-11-29)

**Decision.** A board file may have `pours`: copper areas, each of a net on a side of the board (`top`, `bottom`, or
`both`), within the board's edge or within an outline of its own. The engine makes them after routing, from the routed
copper: the area less the copper of every other net and every hole, each grown by the pour's clearance, the traces and
vias of its own net in it, its pads joined by four spokes across a gap or joined solid, what is thinner than its least
width taken away, and its islands that touch no copper of its net taken away. The check holds the copper of a pour to
the rules as it holds a trace. The report says each pour's area and islands, and the pads of its net that it does not
reach, which are no finding; the picture, the card, and the view draw pours; the factory files have them on their copper
layers, and the KiCad board as KiCad's zones with BaseHalf's fill. [Boards, "Pours"](specs/boards.md#pours) is the
specification. How a pour is made is BaseHalf's own; the unions, differences, and intersections of polygons are
polygon-clipping (MIT), behind the board engine's one module.

**Why.** A board of a real product has copper areas, a ground plane on the bottom and ground filled around the
signals on the top. They give every part a short way to ground, shield signals, and carry current; without them most
boards of products are not right, and BaseHalf had traces and vias only. The owner left the professional details of the
engine to its author on 2026-11-29; this part, and the details below, are the author's.

**How the details were set.**
- The defaults are KiCad's for a new zone, read from KiCad 10.0.7's own `pcbnew` module: a clearance of 0.5 mm, a
  thermal gap and spokes of 0.5 mm, a least width of 0.25 mm, isolated islands always taken away. The clearance is
  never less than the board's own, and from the board's edge and from a hole the pour keeps the larger of it and the
  board's `edge`, so that the one number of a pour holds for all three and the board's rules hold too. KiCad's own fill keeps only `edge` from the board's edge, so its fill of the same zone reaches nearer the edge
  where the pour's clearance is larger; that is a difference of rules, and the check of KiCad passes both.
- Spokes are KiCad's: four, from the pad's middle along its own sides and at 45 degrees for a round pad, as wide as the
  thermal asks or as the pad's shorter side, none for a pad whose spokes would be narrower than the least width; a spoke
  is made only when its end lies in the pour and nothing of another net is in its way. Several pours on one side are
  poured in the order of the file, the earlier with KiCad's higher priority.
- A pad of the pour's net that lies in the pour and that no spoke reaches is said in the report, in the pour's
  `unreached`, and is no finding. Every net is still routed, so such a pad is joined to its net by its traces, and
  `connected` and `unconnected` are what would say if it were not; a pour that cannot reach a pad among the fine pins of
  a socket is no fault of the board, and KiCad's check does not flag a pad its zone gives no spoke. KiCad does flag a
  pad with fewer than two spokes, which BaseHalf does not; that difference is in the specification's list of what is
  unresolved.
- Nets are still routed as they are: a pour adds copper and replaces no trace. Leaving a net to its pour is for a later
  part.

**Considered.**
- A library of polygons on whole-number coordinates with offsetting of its own, which most programs of boards use: it
  would have to be downloaded, which needs the owner's consent, and polygon-clipping was already in the bundle, taken in
  by the Gerber library. It has no
  offsetting, so a polygon is grown and shrunk as a Minkowski sum: with a capsule about each of its sides.
- polygon-clipping as it is. On the two boards of the tests with `GND` poured on both sides, about half of the pours
  failed with its known errors ("Unable to complete output ring", "Unable to find segment in SweepLine tree"). Two
  changes made it hold: the polygons of round things have their corners at the same angles for every circle of one
  radius, so that two arcs about one point are one arc and not two that cross at small angles, and every point is put
  on a grid of 2^-20 mm before each operation, which a binary number holds exactly. With both, none of 1,200 pours of
  those boards turned and moved at random failed; with the first and a grid of a millionth of a millimetre, 6 in 100
  did, and on coarser binary grids 2 and 4 in 1,200, which are tried in turn where the finer fails. Every step of the
  pours of 600 such boards held, and BaseHalf's own check found nothing of their copper.
- Taking away thin parts by growing and shrinking the whole fill by booleans: what was shrunk is worked out from the
  shapes the pour keeps clear of, grown further, which costs little; growing it back is the one large operation.
- A pour that replaces the traces of its net. It needs the router to leave out what a pour will join, and the check to
  tell copper the pour joins from copper it does not; it follows in its own part, and a pad the pour does not reach is
  then a net that is not connected.
- A pad that no spoke reaches as a finding of its own kind, as the first form of this decision had it. With the
  defaults it made the trial board of D166 and the measured board not `ok`, for the pins of ground of their sockets
  among the fine pins, which their traces join: an agent would have chased a fault that is not there, or turned the
  thermals off. Changed in review the same day: such a pad is a line of the report.
- KiCad's hatched fill and its other connection modes (pads with holes only, no connection): a board of this part pours
  solid copper, joined by spokes or solid.

**Consequences.**
- A board's build takes longer by its pours: about a quarter of a second for each side of the measured board and of
  the trial board of D166, and half a second for the two in the window's worker.
- The Gerber library draws the holes of a pour in clear polarity, which clears what was drawn before it on the layer, so
  the islands of a layer are drawn in the order of how deep each lies in the holes of others.
- The KiCad board's zones carry BaseHalf's fill, and KiCad fills them again with its own when asked: the two are
  compared in the specification's verification.

## D168 — A run works out the currents of its board at rest, holds each part to its ratings, and says how long a battery lasts (NEW, 2026-11-29)

> **Revised by D170 (2026-11-29).** A light is no longer a knee with a
> resistance above it: it follows a curve of straight pieces drawn from a
> diode's law with a series resistance, by the family of its material, and
> where the currents are worked out it is lit while it carries 1 mA or more.
> The note beside a light that its levels light and that carries no current
> is the finding `dim`. The rest of D168 stands.
>
> **Revised by D173 (2026-11-29).** The figures were read from the makers'
> data sheets, and each has its place in the specification. A pin is 35 Ω at
> 3 V; the ATmega328P draws 9.6 mA at 16 MHz; a regulator's `dropout` is what
> it drops at its most current, 600 mA unless given, in proportion to its
> current; and the heat it takes is by its package's resistance to the air,
> its most temperature inside, and the air around the board, which a run may
> give.

**Decision.** In each state a run of a board passes through, BaseHalf works out the board's circuit at rest: the voltage
of every net and the current of every part, by modified nodal analysis of its own, with each light and each regulator
taken as pieces of straight lines. A model says a part's ratings where the file has them (`amps`, `watts`, `volts`,
`ohms`, `capacity`, `dropout`, `quiescent`); a resistor's ohms and a light's colour are read from the part's `value`;
and what the file does not say is a figure written in the specification with its source: of the two microcontrollers
from their data sheets, and of resistors, lights, buttons, and regulators from the data sheets of their kinds. The
report of a run of a board with a supply has `currents`: each supply's most and average current with a battery's hours
at that average, and the most current and power of each part with its time. A part asked for more than its rating is
the finding `over rating`, which names the number, the rating, and the plain fix. A pin the chip measures reads the
circuit's voltage where its net has a path to a source, which changes D165, where a measured voltage came only from the
request. [Running a board, "The currents of a run"](specs/board-running.md#the-currents-of-a-run) is the specification.

**Why.** The circuit of a run was digital: a net was high, low, fought over, or floating. The mistakes that destroy a
first board are about current: a light without the right resistor, a pin asked for more than it can give, a regulator
that burns, a battery that is empty in an hour. A twin of a board that does not know its currents passes all of them.
The board of a first product is small, its currents at rest are a set of linear equations once it is known which
lights conduct, and a run passes through the same few states again and again, so each state is solved once and the
solve costs a run little. The owner left the professional details of the engine to its author, who decided this part.

**Considered.**
- A circuit simulator under the run. It also follows time and alternating signals, and the established one carries code
  under a weak copyleft in its default build (D163). The faults above are found at rest; what changes in time (a
  capacitor that charges, the rush of current when the power comes on) and alternating signals stay a later step, for a
  simulator that the user's machine has, as the synthesizer is (D164).
- A light by the exponential law of a diode. It needs iterations that may not end, and changes a current by less than
  data sheets differ from one another; pieces of straight lines end, and are exact at the figure a data sheet gives.
- Ratings by a part's number from a catalogue. A model names its ratings, and the plain figures of each kind of part
  hold what it does not name.
- A resistor without a `value` as an error. Boards are written before their values are chosen, and so are the tests of
  the earlier rounds: such a board runs as before, and the report says that its currents are not worked out and why. A
  value that is no number of ohms is a mistake, and is an error of the file in a run.
- Holding parts to their ratings in a state where two drivers fight over a net. The conflict is the fault and is found;
  the currents of that state are those of a short.

**Consequences.**
- A board without a supply reports as before. A board with one gains `currents`, and its `notModelled` says what a solve
  at rest leaves out.
- A light whose colour is not named is taken as red, the visible colour with the least forward voltage, so that its
  current is not taken too low; the report says so beside it.
- The figures of the microcontrollers are typical: a real chip draws and drops more or less by its making and its
  warmth, and a finding is at the figure. A chip is taken as running all the time, since the emulator does not tell a
  chip that sleeps, so a battery lasts longer than the hours of firmware that sleeps.
- The board view shows the findings of the currents as lines of its strip, and nothing else of them yet.

## D169 — Two holes of a board keep a least distance between their walls (NEW, 2026-11-29)

**Decision.** A board's `rules` have `holeGap`, the least gap between the walls of two drilled holes, 0.25 mm unless
given, which is KiCad's default. It holds between every two holes drilled through the board: the holes of vias and of
pads, and the holes without copper, the board's own and those of its footprints, from the library or from KiCad files.
Two holes of one footprint are exempt. The router is asked to keep it; the check finds two holes nearer than it as a
finding of `inside` that names both and the distance; and the KiCad project carries it as KiCad's own rule for the
distance between holes, so that KiCad's check holds the same number.
[Boards](specs/boards.md#the-board-file) is the specification.

**Why.** KiCad 10.0.7's check of the measured board, as BaseHalf exported it (D166), warned `hole_to_hole`: the router
had put two vias of `VBUS` with 0.2 mm of board between their holes, where KiCad asks 0.25. A factory drills every hole,
and where two holes lie too near, the board between them breaks out or the drill wanders, so factories state a least
distance between holes. BaseHalf's rules had no such number: its router held the holes of two vias only 0.1 mm apart,
its own default, its check did not measure the distance, and its KiCad project left it to KiCad's default. The owner
left the professional details of the engine to its author on 2026-11-29; this decision and its reasons are the
author's, and the owner gave none of them.

**How the details were set.**
- The default is KiCad's for a board, 0.25 mm. KiCad 10.0.7's check held the exported board to it, and the project's
  `rules.min_hole_to_hole` is what KiCad reads for it: a project that says 0.15 took the warning away.
- The distance is between the walls of the two holes, as KiCad measures it: a round hole is a circle, and a slot a
  rounded slot turned with its pad.
- Two holes of one footprint are where its maker drew them, and no agent moves one of them: they are not held against
  each other, as a footprint's pads are not held against its own holes. KiCad holds them: on a footprint with two holes
  0.2 mm apart its check warned `hole_to_hole`, and BaseHalf's check passes them.
- The finding is of `inside`, which holds what lies near where the board is not, its edge and its holes: two holes that
  are too near leave too little board between them. `clear` is about the copper of two nets, and the two vias KiCad
  found are of one net.
- The router has a rule of its own for the holes of two vias, which is given `holeGap` and 0.01 mm more, as every
  distance it is asked is. A hole without copper is given to it larger, as it is for `edge`, wherever a via's copper
  kept `edge` from the hole and the via's ring would leave less than `holeGap` between the two holes; with the default
  rules they leave 0.45 mm, and nothing changes. A pad is copper to the router, which is not told of its hole: a via of
  another net keeps `clearance` from the pad, which leaves `clearance` and the two rings between the holes, 0.3 mm or
  more with the default rules; a via of the pad's own net may touch the pad, which leaves the two rings. The check holds
  every pair, whatever the router did.

**Considered.**
- A kind of finding of its own. The five kinds say what a board must be, and a hole too near another is the board too
  thin between two places where it is not, which `inside` already holds for copper; an agent does with it what it does
  with any finding of `inside`.
- Holding two holes of one footprint against each other, as KiCad does. The finding would ask the agent to change what
  the part's maker drew, and only another footprint file would take it away.
- Leaving the distance to KiCad's check. An agent that does not export to KiCad would not see it, and the factory files
  would go out without it.
- Moving or joining two vias that are too near after the router laid them. That changes copper the router laid around
  them; asked for the rule, the router lays its paths with it.
- Giving the router the hole of each pad as an obstacle of its own. The traces of the pad's net would then keep away
  from the middle of the pad they join.
- A larger default, as some factories state for their cheapest boards. A factory's number is the board's to state;
  KiCad's is the one KiCad's check holds a board to when nothing is stated.
- `holes` as the name of the field, as it was first written. A board file has `holes` already, the list of its holes
  without copper, and an agent that reads `"rules": { "holes": 0.25 }` beside `"holes": [...]` mixes the two up.
  Changed in review the same day to `holeGap`, which says what it is and is written in two words as `overEdge` is;
  `holes` in `rules` is an error of the file, as every field is that the rules do not have.

**Consequences.**
- The measured board has other copper: 20 vias and 256.587 mm where it had 19 and 256.406, because the router takes one
  via more to keep the two of `VBUS` apart; with `GND` poured on both sides its pour of the top has four islands where
  it had three. The router places vias by the distance it is given also where no two come near: on the trial board of
  D166, whose holes were all 0.5 mm apart or more, one via of `VBUS` lies 0.175 mm from where it lay, with the same
  count of vias and the same length, and it lay 0.1 mm further for each 0.1 mm more the router was given in a trial of
  the distance from 0.1 to 0.3 mm. Seven other boards of the tests have the same copper, byte for byte: two parts on
  each other, a net that cannot be joined, a pad to test at, copper asked through a hole, parts turned by any angle,
  pads that no net names, and the board of the footprint files of D166.
- KiCad's check of the measured board and of the trial board, each exported with its project, finds no `hole_to_hole`.
- A board file that gives `holeGap` holds its holes to that number in the router, in the check, and in KiCad's check.

## D170 — A light is lit by its current along its curve, a run takes `set`, and it finds a regulator held off, a chip below the supply its clock needs, and a USB-C sink without its resistors (NEW, 2026-11-29)

> **Revised by D173 (2026-11-29).** A light of indium gallium nitride follows
> 0.18 V a decade and 26 Ω, fitted to a maker's data sheet, and blue and white
> are 3.3 V at 20 mA; a USB-C sink's Rd is the whole resistance from a CC pin
> to the ground, within 20%, or within 10% for a sink that says `ccDetects`.
> The rest of D170 stands.

**Decision.** Where the currents of a run are worked out, a light is lit while it carries 1 mA or more, and a light that
its levels light and that carries less is the finding `dim`, which says its current, the voltage that drives its way,
its voltage at 1 mA and its forward voltage, and the plain fix. A light follows a curve of straight pieces drawn from a
diode's law with a series resistance, by the family of its material, in place of D168's knee. The command's `run` takes
`set`, as the commands of a world do, and a resistor's model may take `ohms`, so that a sensor that is a resistor runs
at two values from one file. A regulator's model may name its enable pin, which holds it off below its level and is the
finding `floating` when nothing holds it; a supply's model may name the CC pins of a USB-C receptacle, and gives nothing
while neither has its resistor of 5.1 kΩ to the ground, each CC pin without one being the finding `no pull-down`; and a
microcontroller whose supply is below what its clock needs, by its data sheet, is the finding `low supply`. BaseHalf
does not hold a part's `pins` against its data sheet, and the specification and the skill say so.
[Running a board](specs/board-running.md) is the specification.

**Why.** On 2026-11-29 an agent built a night light, a USB-C board with a regulator, an ATtiny85, a light-dependent
resistor, and a white light, and a board of two AA cells beside it, from the skill's text alone, and ran both. What it
found:
- A report that contradicted itself: on the board of two cells, `lights` had the white light on from the first
  millisecond, while `currents` had it carrying 0 A, with no finding and exit 0, and the battery lasted longer in the dark
  than in daylight. The knee of D168 put a white light's threshold at 3 V, and the levels lit it all the same.
- The knee was wrong near itself: a white light driven from 3.3 V through 39 Ω carried 3.46 mA by the knee, where the
  agent worked out about 5 mA by hand. Lights conduct gradually, those of indium gallium nitride most of all, and the
  skill gave no curve to work a resistor from.
- No way to run one board at two values of a sensor: `set` was refused by `run`, and a resistor's ohms were only its
  `value`, a text and no expression.
- Four faults that nothing found: a regulator's enable, which the agent named as a pin and which, tied low, would hold
  the board off unseen; an ATtiny85 at 8 MHz on two AA cells, which its data sheet runs from 2.7 V; a USB-C receptacle
  whose CC pins lack their resistors, to which a charger gives no VBUS; and a regulator whose `VIN` and `VOUT` were
  swapped in `pins`, which ran as if right.
- What the skill did not give: a pin's output resistance between 3 V and 5 V, the ATtiny85's own current, and how to
  model a sensor that is a resistor.
The owner left the professional details of the engine to its author; this decision and the details below are the
author's.

**How the details were set.**
- **1 mA lit.** Data sheets give a small light's brightness at 20 mA, and at these currents it is about in proportion to
  the current: at 1 mA a common indicator light gives a twentieth of its brightness, some millicandelas, which is plainly
  seen in a lit room; below it a light glows faintly and may not be seen in daylight. Lights made for low currents are
  given at 2 mA, where they are bright. A board without a supply keeps the levels, so its reports are as they were.
- **The curve.** *v*(*i*) = *v*F + *s* × log10(*i* / 20 mA) + *r* × (*i* − 20 mA), so that the forward voltage at
  20 mA stays the table's. *s* and *r* are typical of the curves of forward current against voltage in the data sheets
  of common small lights, as the author knew them without a copy at hand: 0.1 V a decade and 7 Ω for the phosphides
  (red to yellowish green), 0.2 V a decade and 12 Ω for indium gallium nitride (blue, white, ultraviolet, a true
  green), and 0.1 V and 1.5 Ω for the arsenides of infrared lights, which are made for 100 mA. So a red light is at
  1.74 V at 1 mA and 1.83 V at 5 mA, and a white one at 2.71 V and 2.90 V; the slopes are ideality factors of about
  1.7 and 3.4, and with the series resistances they give the 9 Ω and 16 Ω of the curves' steepness near 20 mA. Each is
  held against published data sheets before a release relies on it, as the figures of D168 are. The family is told by
  the forward voltage at 20 mA, below 1.6 V, below 2.6 V, or above, and not by the colour's word: a green of indium
  gallium nitride is given by its `volts` and takes the curve of its material.
- **The pieces** are the law at 1, 1.5, 2, 3, 4, 5, and 7 of each decade from 1 µA to 1 A, 43 points: the solve is the
  same set of linear equations on each piece, so it still ends, and between its points the curve's current is within
  2.1% of the law's. A guess of a light's piece moves to the piece that holds what it carried; since a piece's line lies
  above the curve beyond its ends, the guesses of one light come to the answer from below, after at most one step down,
  and the bound of D168's rounds holds.
- **The fixes of `dim`.** Where the voltage that drives a light's way is below its voltage at 1 mA, nothing on the way
  helps: a light of a lower forward voltage, a higher supply, or a transistor that drives it from a higher supply.
  Otherwise the resistance keeps it below, and the fix names the resistor alone on its way, as `over rating` does, with
  the ohms at which the light carries 1 mA.
- **`set`** reads the board as if the file gave its parameters other numbers, as for a world (D161): a parameter of a
  shared file takes the number wherever it is shared, and a name that is no parameter is an error of the file at
  `set.NAME`. A sensor's resistor is `"ohms": "ldr"` and a battery's voltage `"volts": { "BAT": "cells" }`, so one file
  runs in the dark and in daylight, and with new cells and spent ones. `ohms` takes the place of `value`, which stays
  what the lists of parts print.
- **The enable** turns a regulator on from 1.5 V over its ground unless `enableVolts` says other: the least voltage at
  which the data sheet of the AP2112K-3.3, D168's regulator, has its EN read high; it reads low up to 0.4 V, and the run
  takes what lies between as off. An enable that no level reaches is `floating`, since a real one left open is on or off
  by chance; one tied low is no finding, since a regulator may be meant to be off, and `currents` says beside it that it
  gives nothing. Where a weak high and a weak low both reach the enable, the levels count it as on and the solve decides
  by its voltage, so that a divider on it runs as the divider says.
- **The least supply for a clock** is each chip's safe operating area from its data sheet's speed grades: the
  ATmega328P from 1.8 V up to 4 MHz, in proportion to 2.7 V at 10 MHz and to 4.5 V at 20 MHz; the ATtiny85, in its grade
  without the V, from 2.7 V up to 10 MHz and in proportion to 4.5 V at 20 MHz. No grade of either runs above 20 MHz. The
  fix gives the clock the supply allows, where one does, and the supply the clock needs.
- **A USB-C sink** has its resistor on a CC pin where a resistor of 4.08 kΩ to 6.12 kΩ lies between the pin's net and
  the supply's ground: the 5.1 kΩ within 20% that the USB Type-C Specification allows a sink's Rd made of a resistor,
  where it does not tell the current a source offers. With neither pin so the receptacle gives nothing; with one, the
  plug works one way round, which a person finds only when they turn it, so it is a finding too.
- **`pins` are trusted.** A pinout is in the part's data sheet, which the agent reads, and BaseHalf keeps no library of
  parts (D166). The skill says to hold each name of `pins` against the pinout, as it says of a footprint's pads.

**Considered.**
- The exponential law solved by iteration. D168 left it for iterations that may not end; straight pieces between points
  of the law end, and are exact at the points, among them the 1, 5, and 20 mA of the skill's table.
- A light lit at 2 mA, where lights made for low currents are rated, or at a share of its `amps`. A common light at 1 mA
  is seen, and a share of the most current says nothing of what an eye sees.
- The family by the colour's word. A green of indium gallium nitride, which many small green lights now are, would take
  the curve of the yellowish green of the table.
- Holding the white light of the trial's board of two cells dark, as the knee had it. By the curves, a white light from
  3 V through 39 Ω and the pin's 40 Ω carries about 2.5 mA, which is seen, and the run says so; it is faint beside a
  light at 20 mA, which is what `currents` is read for. The cells near their end, at 2.4 V, give it 0.03 mA, which is
  `dim`.
- A library of pinouts by the maker's number, to hold `pins` against. It is the library D166 declined.
- A USB-C sink found by the names of its pins, without `cc`. A name is the file's word, and the model is where a part says
  what it does.
- `set` for `check`, `picture`, and `export` of a board. A run is where another number of a parameter changes what is
  found; the others follow when a board needs them.

**Consequences.**
- The currents of lights in reports change where they are near their knee, and by little elsewhere: a red light from 5 V
  through 355 Ω carries 8.77 mA as before, one from 3.3 V through 367.75 Ω 4.03 mA where it carried 3.97, one straight
  on a pin at 5 V 96 mA where it carried 91.4, and a white light from 3.3 V through 76.75 Ω 5.16 mA where it carried
  3.46.
- `lights` and `currents` agree: a light of no current is not on. A light that is `dim` is a finding, so a board that
  lights a white light from too low a supply is not `ok`.
- A battery's voltage over its life is not followed: a run at its end is a run with `set` of the supply's `volts`.
- The ATtiny85V, the chip's grade from 1.8 V, is not told apart from the ATtiny85: below 2.7 V it is `low supply` by the
  figures of the grade without the V.

## D171 — The lines printed on a board are what a factory prints, and a light's cathode is its pad 1 (NEW, 2026-11-29)

**Decision.** The lines printed beside the parts are written into the factory files and the KiCad board, and drawn in
the pictures, as a factory prints them. A board's `rules` have `silkWidth`, the least width of a printed line, 0.15 mm
unless given: a thinner line is printed that wide. A printed line is cut away where it would come nearer than 0.1 mm
to a pad or a hole without copper, where the mask is open, or to the board's edge, and where it would lie outside the
board: each straight piece of it is cut into the pieces that remain, which stay lines. `parts.csv` names the footprint
of a KiCad footprint file by the name the file gives it, not by the file's path. The examples of the specification and
of the skill number a light's cathode 1, `{ "K": 1, "A": 2 }`, and a part whose model is `led` and whose footprint's
printed lines mark its anode's pad gets a note in the report, which is no finding.
[Boards, "Printed lines"](specs/boards.md#printed-lines) is the specification.

**Why.** An agent that had only the skill's text designed a night light on 2026-11-29; it and KiCad 10.0.7's check of
every board exported so far showed four things. The factory files carried printed lines 0.05 mm wide
(the library's `sot23_5`) and 0.1 and 0.12 mm wide (the library's other footprints and the footprint files), where
factories print nothing thinner than about 0.15 mm. KiCad's check warned `silk_over_copper`, a printed line over a pad
whose mask is open (the lines of the measured board's button run through its pads, and those of the socket of the
trial board of D166 and of the night light through a pad of its shield), and `silk_edge_clearance`, a printed line
of a part that hangs over the edge running off the board: a factory cuts such lines away itself, so the files were
not what it makes. `parts.csv` named a footprint file by its path (`parts/usb_c_receptacle.kicad_mod`) where a factory
expects the footprint's name. And the examples named a light's pins `{ "A": 1, "K": 2 }` on `0603`, whose printed
lines close on the side of pad 1: whoever assembles or inspects a board reads that mark as the cathode, makers mark
the cathode, and KiCad's own lights number the cathode 1, so a light of the examples would be soldered the wrong way
round; the night light's agent numbered the cathode 1 for that reason, against the document. The owner left the
professional details of the engine to its author on 2026-11-29; this decision and its reasons are the author's, and
the owner gave none of them.

**How the details were set.**
- `silkWidth` is a rule of the board, written as `width` and `holeGap` are, since the least width a factory prints is
  the board's to state, as its least gap is. Its default is 0.15 mm, the least width of a printed line that factories
  state; KiCad has no rule of that width, and draws a new line 0.1 mm wide. A wider line of a footprint keeps its
  width: it is drawn so on purpose. 0 prints every line at the width its footprint gives it.
- 0.1 mm from a pad, a hole, and the edge. BaseHalf opens the mask as large as each pad, as KiCad does by default; a
  factory opens it a little wider and prints a little off the place it is asked to, and ink on a pad keeps solder off
  it. 0.1 mm keeps whole the outlines the library prints beside its chips, which lie 0.125 mm from their pads once they
  are 0.15 mm wide, and cuts the sides of the outline of `soic8`, which lie 0.025 mm from its pads at that width, into
  the pieces between them. The edge, and a hole without copper, are held to the same distance: each is where the mask
  is open or the board is not, and one distance is one rule to read.
- A line is cut where its middle comes nearer than half its width and 0.1 mm, worked out exactly against the shapes the
  check holds the pads as, so a piece that remains keeps the distance at its round end too. The pieces stay lines: a
  line is cut, not moved or shortened as a whole, and what is left of it is where its footprint drew it. A line that
  nothing cuts is the same line, so a board whose lines are wide and clear writes the same files.
- KiCad's own check holds printed lines to its `min_silk_clearance`, which is 0 unless a project says otherwise: on
  KiCad 10.0.7 a line 0.005 mm over a pad or past the edge was warned, and one that touched or kept any distance was
  not. The project keeps that default: KiCad holds the lines of two parts to each other by the same rule, which
  BaseHalf does not.
- Which pad a footprint marks: of its own printed lines, as it draws them, the length that lies nearer to the copper of
  the cathode's pads or of the anode's, by a tenth of a millimetre or more. An outline around both pads lies as much
  beside each and marks neither. The library's lights of chip sizes (`led0603`) close their outline on the side of pad
  2, and its chips and diodes on the side of pad 1: the rule follows the mark, so a light on `led0603` has its cathode
  on pad 2.
- The note, not a finding: the board is right as drawn, and would be soldered wrong by whoever reads the mark. A
  finding would make the board not `ok`, and an agent would change what is not wrong.

**Considered.**
- Cutting the lines in the factory files alone, as a factory does. The KiCad board would keep lines that are not
  printed, KiCad's check would keep warning, and the pictures would show them.
- Leaving out a line that anything cuts. It loses outlines that are mostly printable, as the sides of a chip's outline
  beside its pads.
- A finding for a line that is too thin or that lies on a pad. The board is right, and an agent could do nothing with
  such a finding but change a maker's file.
- Writing `min_silk_clearance` of 0.1 mm into the KiCad project, so that KiCad holds BaseHalf's distance: it would hold
  the lines of two parts to each other too, and warn of what BaseHalf does not check.
- Holding a light's mark only where it is beside pad 1. On `led0603`, which marks pad 2, a cathode given pad 1 would be
  read wrongly and not be said.
- Making the library's lights mark pad 1. Its footprints are its own, and a light whose cathode is pad 2 there is
  right.

**Consequences.**
- Every board of the library's footprints writes other printed lines: 0.15 mm wide, and cut where they ran through a
  pad (the measured board's button), lay off the board (the front of its socket), or came within 0.1 mm of a pad (the
  sides of `soic8`, the mark of pin 1 of `sot23_5`). The copper, the check, and the report are as they were.
- KiCad's check of the measured board, the trial board of D166, and the night light finds no `silk_over_copper` and no
  `silk_edge_clearance`, where it found 4, 5, and 4 of them, and nothing new.
- `parts.csv` of a board with footprint files names their footprints.
- A light of `"model": "led"` on `0603` whose anode is pad 1 has a note in the report. The boards of the tests of
  running a board have such lights, and no test holds their report whole, so no expectation of theirs changed.

## D172 — A vary works out what lies between its poses: where the world stops being ok, and the least gap along the way (NEW, 2026-11-29)

**Decision.** `check` with `vary` works out what lies between its poses. Where the world is `ok` at one pose and not at
the next, or the other way, the value between them where it changes is found by halving, and where two objects come
to share space, the value is where they touch: `limits`, each with `okUntil` or `okFrom` and what is wrong beyond it.
For each pair that `gaps` names, and each pair that `near` lists at a pose, the least gap over the whole way is found
between the poses by golden sections about each pose where the gap is least, and a pair that passes through another
between two poses that are both `ok` makes the world not `ok`: `least`. `refined` says how finely, `within`, and in
how many builds. A `vary` whose poses are all `ok` and that asks for no gaps reports as before. The space two bodies
share is measured another way where the kernel's intersection of them comes out open, and a pose's `failed` names the
bodies that are not one closed solid or are in pieces. [Worlds, "Between the poses"](specs/worlds.md#between-the-poses)
is the specification.

**Why.** A product with a part that moves, a lid on a hinge, a sliding cover, a button, was checked with `check` and
`vary`: the world built at evenly spaced values of a parameter, and each pose checked. That answers "ok at 83.3, not
ok at 91.7", where what is asked is how far the lid opens before it touches the stop, and how near it passes the plug.
A part can also pass through another between two poses with both poses `ok`, and thin parts and long steps between
poses are where that happens. The agent of the third trial, who built a hinged case from the skill's text alone, asked
for a continuous or adaptive sweep. The engine builds a pose cheaply, since a body that does not change is not
built again, and it measures gaps exactly, so the answers are worked out and not read off a coarse table. The owner
left the professional details of the engine to its author on 2026-11-29; this decision and its reasons are the
author's, and the owner gave none of them.

**How the details were set.**
- **Halving for a limit.** Whether a world is `ok` is a yes or a no, and halving the way between a pose that is `ok`
  and one that is not finds where it changes in log2(step / within) builds, whatever the shape of the parts.
- **Where they touch.** By the volume two bodies share, the lid of criterion 30 stops being `ok` at 53.1427 degrees,
  0.0125 degrees after it touches its stop at 53.1301 (worked out by hand: 2 atan(1/2)), since a volume counts from a
  millionth of a cubic millimetre and grows with the square of the angle from the touch. That is more than the default
  `within`, and the question is where they touch. Where a pair that shares space beyond the change is apart at the pose
  that is `ok`, the halving asks the gap between the two too, which is 4.1e-8 mm at 0.000002 degrees before the touch
  and 0 after it. A pair that touches at that pose already, as a lid on its base, has a gap of 0 on both sides, and is
  followed by whether the world is `ok`.
- **Golden sections for a least.** The gap of two parts along a motion has corners: where the nearest points move from
  one face to another, and where the two come to touch, where the gap falls straight to 0. A search by parabolas, alone
  or as Brent's method mixes them with golden sections, takes fewer builds where the least is smooth and more at a
  corner, and the number of its builds is not known before it starts. Golden sections need no smoothness and no slope,
  the least they find is never more than the least of the poses they start from, and each build narrows the way to
  0.618 of itself, so a search takes 1.44 log2(2 step / within) builds, known before it starts.
- **Every valley of the samples.** A pair may come near at two places of the way, and a pass through a thin part
  shows in the samples as a shallow valley beside a deeper one elsewhere: each pose where the gap is less than at the
  poses on either side of it is searched, the least of them first.
- **A pass between two poses.** A gap of 0 that a search finds between two poses that are `ok` is a touch or a pass.
  The way on which the two touch is found by halving towards the two poses, and the world is checked at its middle,
  where two parts that pass through each other share the most: not `ok` there is a pass, and its two ends are limits.
- **`within`.** A power of ten between a thousandth and a ten-thousandth of the range: 0.01 degrees for a hinge of 90
  degrees moves the tip of a lid 100 mm long by 0.017 mm, below what a printer or a mould holds, and 0.01 mm of a slide
  of 50 mm likewise. A power of ten, and the values tried being its whole multiples, make each value of the report the
  value that was built, written in few figures: `53.13`, not `53.130102`. It is settable, from a millionth of the range
  to the step between two poses.
- **400 builds at most.** A search takes at most about 14 builds for a limit and 21 for a least at the default, so 400
  holds every place of a usual product and stops one that asks for every pair of fifty along a fine way; the places
  left are counted, and the poses still say what they say.
- **The space two bodies share, where the intersection is open.** Measured while this was built, on the case of a trial
  with its lid hinged and a stop behind it: at every angle from 105 to 130 degrees the kernel's intersection of the lid
  and the stop came out open, where the round opening of the lid crosses the face of the stop, and the operation layer
  counts an open result as nothing shared, so those poses were `ok` with the lid in the stop. The kernel's own test of
  how two bodies lie said `sharing` there, and the difference of the two bodies, either way round, and their union each
  came out closed and agreed to 0.0002 mm³. Two bodies that only touch leave nothing at all, so the test, which costs
  up to 120 ms a pair, is asked only where the intersection is open.
- **A pose says which bodies are wrong.** A pose that was not `ok` because a body was open or in pieces said nothing of
  why, and so would a limit: both now say it in the words of the view's strip.

**Considered.**
- More poses. A `vary` of 200 steps costs 200 checks of everything and still answers only to a step.
- Holding every way between two poses to how far the parts move on it: a way is clear where the gaps at its two ends
  add up to more than any point of a moving part travels on it, and else it is halved. That finds every pass, also
  those the poses do not show, but where parts slide near each other the whole way, as a lid in its grooves 0.15 mm
  apart, every way is halved until a part moves less than 0.3 mm on it: about 300 builds for a slide of 50 mm, to say
  what the poses said.
- Finding a limit by the volume shared alone: 0.0125 degrees after the touch for the lid of criterion 30, more than the
  default `within`.
- Checking every pair of objects between the poses without `gaps` or `near`: every `vary` would pay for the gap of
  every pair that moves, also where nothing is asked, and its report would change where nothing was found.
- Changing the operation of the kernel that measures shared space so that it falls back by itself: it is in the module,
  which is rebuilt with its compiler; the builder does the same with operations the module has.
- Searching the least by the samples' least alone: one pass among several valleys is missed.

**Consequences.**
- The report of criterion 30 has its limit, `okUntil` 53.13, beside its poses, and the lid's least gap to the stop.
- The case of the trial with its lid hinged is not `ok` from 100 to 150 degrees, where it had been `ok` from 110 to
  130.
- A pair whose two bodies did not change since the last check is not measured again, for shared space and for `near`,
  in the command and in the window: a pose costs the pairs of what moved.
- Measured on 2026-11-29 on one machine while it was busy, the median of several runs in one process: the lid of
  criterion 30 with its stop in `gaps`, over 7 poses, takes 11 builds between the poses in 12 ms beside 9 ms for the
  poses, and the command 24 ms where it took 15. The case of the trial with its lid hinged and a stop behind it (a base
  and a lid from files of their own, the trial's board, and the stop), over 16 poses with two gaps and `near` of 0.5:
  the poses take 1.43 s, the work between them 19 builds in 0.31 s, and the command 2.14 s where it took 3.68 s, since
  the base and the board are not measured again at each pose; with one gap and no `near`, 7 builds in 0.12 s, and
  1.16 s where it took 1.19 s.
- On that case the work found that the lip of the lid passes 0.1081 mm from the front wall at 3.2 degrees, where every
  pose had 0.15 mm, the fit it was drawn with: its lower front edge swings forward before it rises (by hand, 27 −
  sqrt(26.85² + 1.5²) = 0.1081 at atan(1.5 / 26.85) = 3.198 degrees). Hinged at the top of the lid in place of its
  bottom, it passes 0.0246 mm from the wall.
- A pass that the poses do not show as a valley of a pair's gap is still not found; the skill says to give `vary`
  steps enough that each place where two parts come near is the nearest at a pose.
- The skill says how to ask how far a part moves before it touches another and how near it passes, and what the report
  then says.

## D173 — The figures of the parts a board runs with are their makers', each with its place: a pin of 35 Ω at 3 V, the curve of a light of indium gallium nitride, a regulator's dropout in proportion to its current and its heat by its package and the air, and a USB-C sink's Rd as its whole resistance (NEW, 2026-11-29)

**Decision.** The figures that D168 and D170 wrote without the data sheets at hand were read on 2026-11-29 from the makers'
documents, and each figure of the specification now names the document and the place it is from, or says that none was
read for it. Where a figure differed, the run follows the document:
- A pin that drives is 35 Ω at 3 V on both microcontrollers, in place of 40, and 25 Ω at 5 V as before, in proportion
  between.
- A light of indium gallium nitride (blue, white, ultraviolet, a true green) follows a curve of 0.18 V a decade and 26 Ω,
  fitted to the three typical points of a blue light of 0603, in place of 0.2 V and 12 Ω; blue and white are 3.3 V at
  20 mA, in place of 3.2.
- A regulator's `dropout` is what it drops at its most current, `amps`, and it drops in proportion to its current: a
  resistance from its input to its output. Unless given, the two are the AP2112K-3.3's 0.25 V and 600 mA, 0.42 Ω, so a
  regulator at a light load holds its output from a supply just above it, and the default regulator is held to 600 mA.
- The heat a regulator takes is what lets its inside rise from the air around the board to its most, `junction` (125 °C
  unless given), through its package's resistance to the air (a SOT25's 184 °C/W, by the AP2112's data sheet). The air is
  25 °C unless the command's request gives `ambient`. A model's `watts` is the heat at 25 °C, and less in the same
  proportion in warmer air.
- A USB-C sink's Rd is the whole resistance from a CC pin to the ground through the board's resistors, within 20% of
  5.1 kΩ, or within 10% where the supply's model says `"ccDetects": true`.
- The ATmega328P draws 9.6 mA at 16 MHz and 5 V, on its data sheet's curve, where its line gave 10.4; a chip's supply above
  5.5 V and within its absolute maximum of 6 V is a note beside it; below a supply of 2.4 V an input reads low up to 0.2 and
  high from 0.7 of it.
- The ATtiny85's temperature channel reads 300 against its own 1.1 V, as its data sheet has it at 25 °C, where the
  emulator's own figure read 352.

[Running a board, "The currents of a run"](specs/board-running.md#the-currents-of-a-run) is the specification.

**Why.** D168 and D170 set the figures as their author knew them, and said that each would be held against the published
data sheet before a release relied on it. They were read on 2026-11-29 from: Microchip's DS40002061B Rev. B (08/2020),
the data sheet of the ATmega48A/PA/88A/PA/168A/PA/328/P; Atmel's 2586Q–AVR–08/2013, of the ATtiny25/45/85; Diodes
Incorporated's DS39724 Rev. 2-2 (June 2017), of the AP2112; Kingbright's DSAD0926 V.22A, of the APT1608SURCK, a red
light of 0603, and DSAD9944 V.20B, of the APT1608QBC/D, a blue one; Vishay's 82437 Rev. 1.6, of the VLMx1300; Yageo's
RC_L specification V.14 (Nov 2025); and the USB Type-C Cable and Connector Specification, Release 2.5 (March 2026). Most
figures agreed: the chips' own currents at 8 MHz and 5 V, their drop at 5 V, the ATmega328P's pull-up, the absolute
maxima, recommended currents, input levels from 2.4 V, and speed grades; the ATtiny85's references; the AP2112's own
current, its 600 mA, and its enable's levels; the red light's curve, within 0.05 V; and the resistors' heat at 70 °C.
Five did not: a pin's resistance at 3 V was the figure at 85 °C; a nitride light's curve put it 0.30 V below its forward
voltage at 5 mA where the data sheet has 0.50 V, and its 3.2 V was a tenth low; a regulator's dropout was fixed at its
figure for 600 mA, so a regulator at 20 mA from one lithium cell of 3.5 V was in dropout, where the AP2112 drops some
8 mV and holds its 3.3 V; a package's heat was a round figure, with no temperature of its inside or of the air; and a
sink's Rd was held to 20% whatever the sink does, one resistor at a time. Held against the engine, one more did not: its
ATtiny85 read its temperature as 352 where the data sheet has 300 at 25 °C. The owner left the professional details of
the engine to its author; this decision and the details below are the author's.

**How the details were set.**
- **One resistance of a pin for both chips.** At 10 mA and 3 V the ATmega328P's pin drops 0.32 V sinking and 0.37 V
  sourcing (DS40002061B Figs 31-352 and 31-354), 32 and 37 Ω, and at 20 mA and 5 V 0.47 and 0.52 V (Figs 31-353 and
  31-355), 23.5 and 26 Ω; the run takes the means, 35 and 25 Ω (34.5 and 24.75, to the ohm), all typical at 25 °C. The
  ATtiny85's are 0.29 and 0.35 V at 3 V (2586Q Figs 22-19 and 22-21), 32 Ω, and 0.43 and 0.49 V at 5 V, 23 Ω: within 3 Ω of
  the ATmega328P's, which is less than one resistance for sinking and sourcing already leaves out (5 Ω at 3 V), so one rule
  serves both chips and stays the one an agent works a resistor out by.
- **The nitride curve.** The APT1608QBC/D is at 2.57, 2.80, and 3.30 V at 1, 5, and 20 mA (its table 3.3, typical). With
  D170's law, *v*(*i*) = *v*F + *s* × log10(*i* / 20 mA) + *r* × (*i* − 20 mA), the two lower points give *s* = 0.1795 V a
  decade and *r* = 26.1 Ω; rounded to 0.18 V and 26 Ω the law is at 2.572 and 2.802 V there, within 2 mV of them. The
  VLMx1300's blue is 3.42 V at 20 mA: lights of one colour differ by a tenth of a volt from maker to maker, which `volts`
  gives. A white light is a blue chip under its phosphor and takes the blue figure; no white light's data sheet was read.
  The ultraviolet's 3.4 V does not follow from the family, which gives the shape of a curve from its forward voltage and
  not that voltage; none was read for an ultraviolet light, so it stays, said to be not read, on the family's new curve.
- **The field of the dropout.** `dropout` keeps its unit and what a data sheet calls it: the volts it gives at the
  current it gives them at, the regulator's most, `amps`; the run takes the resistance of the two. So the night light's
  model of D170, `"amps": 0.6, "dropout": 0.25`, which an agent wrote from the AP2112's data sheet, says what it meant.
  The AP2112's 0.25 V at 600 mA is 0.42 Ω, which its 0.125 V at 300 mA and 5 mV at 10 mA bear out (at most 0.4 V and
  0.2 V, 0.67 Ω, and 8 mV at 10 mA, 0.8 Ω). `amps` has a default for that reason, the AP2112's 600 mA, which the default regulator is
  now held to. In dropout a regulator is that resistance from its input to its output; it gives nothing while its input is
  not above its ground, or where its current would run back from its output, which takes the place of D168's "not more
  than its dropout above its ground".
- **The heat by the package and the air.** The SOT25's 184 °C/W is the AP2112's, whose data sheet gives no power. No data
  sheet was read for the other packages: their round figures of D168 stay, each said to be not read, and where one was
  checked the round figure (250 °C/W for the SOT25) was the higher. The inside is held to 125 °C, the most temperature of
  the junction that regulators are made to run at; a part whose data sheet allows more gives `junction`, as the AP2112's
  150 °C, which the default does not take, since a regulator of the default is also one in another package, and 125 °C
  keeps a margin below the AP2112's most. The air is 25 °C, at which data sheets give their figures and every other figure
  of the run is typical. It is set in the command's request with `ambient`, from −40 to 125 °C, beside `set`: the air
  is a condition of a run, as the light on a sensor is, where `rules` are what the router, the check, and a factory hold
  a board to. The board view runs at 25 °C.
- **Rd as a whole.** The specification's Table 4-28 holds a sink's Rd to 5.1 kΩ within 20% for a sink that does not
  detect the current a source advertises and within 10% for one that does (its note 2), and Rd is the whole resistance into
  CC. So the run holds the resistance of every resistor from the pin's net to the ground together, as the solve gives it
  with 1 V on the pin and nothing else: two of 10 kΩ side by side are an Rd, and 5.1 kΩ beside 5.1 kΩ is none. `cc` stays
  the list of the two pins, and `ccDetects` goes beside it, as `enableVolts` goes beside `enable`.
- **The chip's own current at 16 MHz** is a second piece of its line: in proportion to the clock up to 8 MHz, 5.2 mA at
  5 V (Table 29-8), then on the line to 9.6 mA at 16 MHz (Fig. 31-333), and on beyond it. A supply above the 5.5 V of its
  speed grades (section 29.3, Fig. 29-1) and within its absolute maximum is a note, as a pin above its recommended
  current is. The ATtiny85's pull-up and input levels were not read, and are taken as the ATmega328P's.
- **The temperature.** The ATtiny85's sensor reads 300 at 25 °C against its 1.1 V (2586Q Table 17-2); the emulator's own
  figure, 0.378125 V, read 352, which by that table is some 77 °C. The engine's table gives the ATtiny85 its own. The
  ATmega328P keeps the emulator's figure, which was not held against its data sheet.
- **The open enable.** The AP2112's EN is held low inside through 3 MΩ (DS39724, p. 8): left open it is off, not on or off
  by chance. The finding `floating` stays, since the board does not run, and its message says so; the pull-down is not
  in the solve.

**Considered.**
- `dropout` in ohms. It is what the solve takes, but a data sheet gives volts at a current, and the night light's agent
  wrote 0.25 for 0.25 V: read as ohms it would have been 0.25 Ω, and wrong without a word.
- A dropout of a fixed part and a resistance, for a regulator whose pass transistor is bipolar and drops near a volt at
  any current. It needs a second figure that data sheets give less plainly, for parts a small board seldom has; it is a
  limit until a board needs it.
- A resistance of a pin for each chip, 35 and 25 Ω and 32 and 23 Ω, or for sinking and sourcing apart. Each is closer by
  a few ohms, and each doubles what an agent works a resistor out by; one resistance is within what the run already leaves
  out.
- The AP2112's 150 °C for every regulator, and the air in the board's `rules`, for the reasons above.
- Refitting the phosphides to the APT1608SURCK. They agree within 0.05 V, and a refit would change every red light's
  current by less than lights of one colour differ.
- Holding the not-read packages to a figure of more resistance. No document gives the number; the round figures stay,
  marked, until one is read.

**Consequences.**
- Currents change where these figures act: a light on a pin at 3 V or 3.3 V carries a little more (a red one from 3.3 V
  through 330 Ω 4.07 mA where it carried 4.03); a white light from 3 V through 39 Ω 3.56 mA where it carried 2.46, from 3.3 V
  6.22 mA where 5.16, at 2.4 V 0.133 mA, `dim` as before, and through 330 Ω from 3 V 1.14 mA, lit where it was `dim`;
  an ATmega328P at 16 MHz and 5 V 9.6 mA where 10.4.
- A regulator from one lithium cell of 3.5 V at 20 mA holds its 3.3 V, where it was in dropout at 3.25 V; a regulator
  asked for more than 600 mA without its own `amps` is `over rating`; a sot23_5 takes 0.543 W with 25 °C around it, where
  it took 0.4 W, and 0.353 W with 60 °C.
- `notModelled` of a run whose currents are worked out says "the figures of parts away from 25 °C" in place of
  "temperature".
- The figures of the specification have their places, and those that no document was read for say so: the packages
  other than the SOT25, the ultraviolet and infrared lights, yellow, orange, amber, and the yellowish green, the resistors
  of 01005, 0201, 1210, and 2010 and through the board, and the button.

## D174 — The space two bodies share is measured where it is in pieces that meet along an edge, and the kernel keeps the piece beside a hole that a face touches (NEW, 2026-11-29)

**Decision.** BaseHalf patches the boolean of the kernel: where a curve of an intersection leaves the edge of a hole in
a face from a point where it touches that edge, the test of a point of the curve against the hole's loop takes a point
outside that loop for the face's side of it, as the kernel's classification of a point does (patch 0003 under
`build/basehalf/world-kernel/patches`). The operation layer's `bh_shared` measures the space two bodies share also
where that space is in pieces that meet along an edge, and fails in words where the kernel's intersection has faces that
close no space, so that no caller takes an open result for nothing shared. The builder measures shared space by it,
as finely as a body, and by D172's other ways where it fails. The version of the module's operations is 7.
[Worlds, "Objects that share space"](specs/worlds.md#objects-that-share-space) is the specification, and the kernel's
[README](../build/basehalf/world-kernel/README.md) the record of the patch.

**Why.** D172 found the kernel's intersection of the lid of a hinged case and a stop behind it open from 105 to 130
degrees, and measured the space they share other ways there. The cause was two things, and the second made the other
ways wrong too.
- The intersection was not open. The side of the lid's round opening, from x = −8 to 0, is tangent to the stop's side
  x = −8, so that where the opening crosses the stop the space the two share narrows to nothing along the line where
  they touch. The kernel holds that space as one body of two pieces that have the line as an edge of both: closed,
  though it is no manifold solid, which is what that space is. The layer took a body for closed only where the kernel
  calls it a manifold solid, and the kernel's call for mass properties refuses any other; its sum over the faces of the
  solid measures it, within 0.0001 mm³ of the difference at every degree.
- The boolean lost a piece beside that line. Where an end of the line lies within about 0.16 mm of a face of the stop,
  the curve where the stop's side meets a face of the lid leaves the opening's edge from the point of touch and ends
  before `SmFace::SectorClassifyCurveOn` (`SMLib/src/SmFace.cpp`) can tell by stepping along the two which side of the
  edge it goes. Its fallback then tests a point of the curve against the opening's loop as if that loop bounded the face
  from outside, and took a point outside the opening for outside the face. That piece of the intersection was dropped,
  and with it the space beside it: at 112.3 degrees the intersection and both differences agreed on 107.24 mm³ where the
  two share 108.19, so D172's agreement of the ways did not show it; at 126 the lid less the stop came out open with 4
  faces, and the union was refused at 27 of 501 tenths of a degree. The case's `check` said 72.24 mm³ at 126 degrees,
  where the lid and the stop share 72.42.

The owner left the professional details of the engine to its author on 2026-11-29; this decision and its reasons are
the author's, and the owner gave none of them.

**How the details were set.**
- **What is true.** The volume is held against one worked out without the kernel: across the lid's thickness, its
  material inside the stop less the chord of the opening, whose integral along the lid is in closed form. The kernel's
  ways agreeing is no test where they lose the same piece.
- **Closed.** A body is closed where every face has solid on one side and empty space on the other: a missing face lets
  the solid out into the space around the body, which is then on both sides of the faces beside the gap. The kernel's
  `SmApiBrepComputeVolume` sums over the faces of the solid and needs no manifold solid.
- **The patch** takes the rule of `SmFace::PointClassify`, the kernel's own test of a point: inside the outer loop, and
  outside every inner one. It is two lines of logic in the fallback of one function, which runs only where stepping
  could not tell. Built for this computer from the same sources, without fused multiply-adds as the module is, 1500
  booleans without such a touch are the same to the last figure, and so is every measurement of patches 0001 and 0002;
  the counts of the random cases below and of what was considered were measured the same way.
- **Where `bh_shared` fails.** An open intersection and two bodies that only touch both leave faces that close no space,
  and the kernel's test of how the two lie tells them apart, as in D172; so does it where the kernel refuses the
  intersection. A difference that leaves nothing counts only where one body is inside the other: of two that cross,
  the kernel's saying that one takes the other away whole is wrong, and it says so of the stop less the lid at 5 of 501
  angles.
- **How finely.** D172 measured the intersection to a thousandth of itself; the space is now measured to a millionth,
  as a body is, so that the ways agree to 0.001 mm³ as criterion 39 asks. It costs 1.8 ms a pair here, 7.4 where it
  was 5.6.
- **The version** is raised: `bh_shared` fails where it answered 0, and answers a volume where it answered 0.

**Considered.**
- Leaving the kernel as published and measuring by a difference, as D172 does: a difference loses the same piece.
- Splitting the space along the line of touch into two manifold solids: the line is an edge of both pieces, and the
  kernel's body of two pieces with an edge between them is that space as it is.
- Trusting a point of the fallback only once it is clear of the hole's edge by the kernel's tolerance: it moved the near
  cases that fail more than it removed them, two fewer of the stop less the lid where the opening touches the stop's
  side, and one more intersection and one more difference refused where the opening is 0.0000001 mm smaller.
- A smaller distance within which the boolean gathers points of intersection: the piece lost at 126 degrees stayed lost
  at half a micrometre, and the failures of the stop less the lid stayed at a tenth of one.

**Consequences.**
- At every degree from 0 to 150 the space the case's lid and stop share is measured, a closed solid at each, within
  0.0002 mm³ of the volume worked out by integration. At every tenth of a degree from 95 to 145, the intersection, the
  lid less the stop, and the union are each a closed solid within 0.0003 mm³ of it; before, 5, 5, and none were wrong
  by up to 0.99 mm³, and 9, 9, and 27 were no closed solid.
- The stop less the lid is right wherever it is a closed solid, where it was wrong at 14 of those 501 angles, and is
  not one at 8, where an edge of the stop meets a face of the lid within 0.0003 mm of the opening's edge: 3 are open,
  and at 5 the kernel says that nothing is left. Over 7500 plates with holes that the side of a box touches, the four
  results agree in 7484 where they did in 7413, and the box less the plate is wrong in 4 where it was in 11. Those
  near cases are the kernel's, not fixed in this round.
- Where a round face crosses a flat one by less than about a hundred-thousandth of a millimetre, within the kernel's
  tolerance, one or two of the four results often fail, and the space shared is then measured by another. With the
  stop's side placed anywhere from 0.001 mm clear of the opening to 0.001 mm into it, seven placements, the space
  shared is within 0.0003 mm³ of the volume worked out by integration at each of the 501 angles.
- D172's results stand: the hinge's limit 53.13 with the touch at 53.1301, the case's limit 97.07 within 0.01 (97
  within 0.1), and the lip's least gap 0.1081 mm at 3.19 degrees (3.2 within 0.1).
- Measured on 2026-11-29 on one machine while it was busy, the median of several runs in one process: building the
  case's base, lid, and the case at 110 degrees takes 158, 65, and 350 ms as before, and its report 80 ms where it took
  108, since the intersection is measured as it is. The case over 16 poses with two gaps and `near` of 0.5 takes 1.30 s
  for the poses where it took 1.39, and with one gap 0.56 s where it took 0.65; the work between the poses is as
  before. The module is 1118 bytes larger, and a build of it from nothing takes 16 s.

## D175 — What an agent who built a battery sensor could not find: TQFP and LQFP fitted to their outlines, headers numbered across, a pin on several pads, the current of a small part, a serial input that floats, a frequency and its duty over one span, a pour joined by two spokes or none, and a net's width in KiCad (NEW, 2026-11-29)

**Decision.** What an agent who had only the skill's text met in building a board of a product is put right in the
engine and in the skill's words:
- **TQFP and LQFP.** The plain names `tqfp32`, `tqfp44`, `tqfp48`, `tqfp100`, `tqfp144`, `lqfp32`, `lqfp44`, `lqfp48`,
  and `lqfp100` give the land pattern of IPC-7351 at density level B for the JEDEC outline of their count (MS-026: a
  body of 7, 10, 14, or 20 mm with leads 1 mm beyond it on each side), written in the library's own pieces as the
  table of plain names already does for `soic8`; `tqfp` alone gives the pads of `tqfp64`. The other TQFP and LQFP of
  the table were within 0.1 mm of their pattern and stay the library's.
- **A piece that changes nothing beside the others.** A name's piece that changes nothing is refused, as before, in
  words that say whether it changes nothing beside the name's other pieces, which the words name, while alone it
  changes the footprint (another piece sets the same size), or changes nothing at all. A quad's `w` and `h`: one alone
  sets both, so a size of either that the file gives takes the place of BaseHalf's `w`.
- **Numbers.** A header of two rows, `pinrow` and its other names with `rows2`, is numbered across, as real headers and
  KiCad's are: odd pins along one row and even ones along the other, pin 2 beside pin 1. `son` is numbered counter to
  the clock, as `msop` was put right in D162. The specification and the skill say how each kind is numbered.
- **A pin on several pads.** `pins` may give a name a list of pads, `"GND": [3, 5, 21]`: the name is one pin, a net that
  names it, by its name or by a number of the list, joins all of its pads, and a run knows it as one pin. The errors of
  `pins` say what to write.
- **The current of a small part.** `i2c`, `clock`, `reset`, and `logic` take `amps`, the current the part draws from its
  supply, which is 1 mA unless given, and the skill has one table of every model, its fields, and what it draws.
- **A serial input that floats.** The receiver of the chip's serial port, while it is on, reads its pin at every moment,
  as a port read reads its pins: a receiving pin that nothing holds to a level and no pull-up holds is `floating`, and
  one in no net is `floating` too, since nothing can drive it.
- **One span for a frequency and its duty.** The `frequency` and the `duty` of a net or of a fast light are both over the
  span from its first rise to its last, which the report gives as `from` and `to`; a net of a pin of the chip's own
  serial or bus hardware says beside its rises that the bytes are in `serial`, `i2c`, or `spi`.
- **The command.** A picture written into a folder that is not there makes the folder, as `export` does; an answer that
  has an `error` is never `ok`. A finding of a run that is so before the run begins is at 0.
- **Spokes.** A pour joins a pad by two spokes or more, or by none: a pad that would have one goes to the pour's
  `unreached`, as a pad with none did. In the KiCad board such a pad has no connection to the zones, so that KiCad's
  own fill leaves it too.
- **A net's width in KiCad.** The KiCad project has a net class for each width that a net asks, with the nets in it, and
  beside it a file of KiCad's own rules, `<name>.kicad_dru`, that holds each class's traces to its width, so that KiCad's
  router draws them so wide and its check holds them to it.

[Boards](specs/boards.md) and [running a board](specs/board-running.md) are the specification.

**Why.** On 2026-11-29 an agent built a battery sensor from the skill's text alone: one lithium cell, an AP2112K-3.3, an
ATmega328P in its TQFP of 32 pins, an LM75B on the I2C bus, a light, a serial header, and pads to program the chip, with
a case of three world files around it. It ran 69 commands; 5 failed for want of words or of a feature, and a check of
its KiCad board by KiCad 10.0.7 found one error. What it found:
- The library's `tqfp32` puts its pads 5.44 mm from the middle; the ATmega328P's only TQFP of 32 pins, 7 by 7 mm (the
  outline of its data sheet, Microchip's C04-074B, which conforms to JEDEC MS-026 variation ABA), has its pads 4.16 mm
  from the middle. The library makes the body of a TQFP from its pitch and its count, which fits 64 and 80 pins and not 32,
  44, 48, or 100, and gives 144 pins pads of its own; for 44 pins it also takes a pitch of 0.5 mm, which no TQFP of 44
  has. The agent found it by
  measuring, and wrote `tqfp32_w7mm`.
- `tqfp32_w7mm_h7mm` was refused because `w7mm` "changes nothing", though alone it does: `h7mm` sets both sizes. The
  words were not true of a name with two pieces.
- `pinrow6_rows2` is numbered round the part, as a chip is, where a real header of two rows, KiCad's, and every pinout
  of one (such as the programming header of the AVR) number across. The agent wrote the pads of its programming header
  by hand.
- The ATmega328P has its ground on pads 3, 5, and 21 and its supply on 4 and 6; `"GND": [3, 5, 21]` was refused with
  words that said what is ("is given the number of a pad") and not what to write. The agent named pads 5 and 21 by their
  numbers in the net, which a run does not know as the chip's ground.
- The part on the I2C bus drew 1 mA, said nowhere, and `amps` was refused on it. An LM75B draws a tenth of that; the
  1 mA was 21% of the run's average current, and so of the battery's hours.
- A copy of the board without its pull-up on the receiving pin found nothing, though the receiver was on.
- `nets` gave the light's pin `"rises": 3, "frequency": 25, "duty": 0.03`: the frequency of three blinks within the first
  80 ms and the duty over the two seconds of the run. Its serial pin gave `"rises": 0` though 8 bytes went out on it.
- A picture into a folder that was not there answered `"ok": true` beside an `"error"`, and exited with 1.
- The finding `not on the bus` had no `at`, though the skill says each finding has one.
- KiCad's check of the board BaseHalf exported found a pad of the ground plane, pad 2 of C7, joined by one spoke
  (`starved_thermal`), where KiCad asks two; D167 had left that difference open. The board's power nets asked traces of
  0.3 mm, which the KiCad project did not carry: KiCad would have drawn new traces of them 0.2 mm wide and held none to
  0.3.
- What the skill did not say: that `clock` is the frequency the chip runs at on the board, and that firmware built for
  another runs with its timing scaled by the ratio (built for 16 MHz and run at the 8 MHz the board's supply allows, it
  sent at 4800 baud and blinked for 40 ms); and that `hours` is the capacity over the average current, not what is left.

The owner left the professional details of the engine to its author on 2026-11-29; this decision and its reasons are
the author's, and the owner gave none of them.

**How the details were set.**
- **The pattern of a TQFP and an LQFP.** IPC-7351's own document was not read, as for D162. The pattern is worked out by
  its equations at density level B, toe 0.35, heel 0.35, and side 0.03 mm for a pitch above 0.625 mm and −0.02 at or
  below it, with 0.1 mm for the board's making and 0.05 mm for the part's placing, and rounded to 0.05 mm, from the
  outline Microchip draws in the ATmega328P's data sheet (DS40002061B, p. 636): leads 9.00 mm from end to end, feet of
  0.45 to 0.75 mm, leads 0.30 to 0.45 mm wide, a pitch of 0.80 mm. It gives pads 1.475 by 0.55 mm on rows 8.325 mm
  apart, which is KiCad 10.0.7's own footprint of the outline to the thousandth; KiCad's generator of such footprints
  works by the same standard from the outline the footprint names. The outlines of the other counts are MS-026's for
  their bodies, as KiCad's footprints name them, with the same feet, and leads of 0.17 to 0.27 mm at a pitch of 0.5 mm
  (that width not read); each pattern worked out so is KiCad's footprint of the outline to the thousandth. LQFP and TQFP
  differ only in thickness, so they have one pattern; KiCad's LQFP of 32 and of 100 pins are drawn from one maker's
  package and differ from it by up to 0.125 mm.
- **Where BaseHalf's pattern goes.** The library's plain name is kept where its pads are within 0.1 mm of the pattern
  (`tqfp64`, `tqfp80`, `lqfp64`, `lqfp80`, `lqfp144`, within 0.05), as the rules of the table say; elsewhere BaseHalf's
  pieces give the pattern exactly. `tqfp` alone, which the library reads as 64 pins with pads 0.25 mm square, gives the
  pads of `tqfp64`, as `soic` alone gives those of `soic8`.
- **A piece beside others.** Whether a piece is redundant or unread is told by asking the library once more, for the
  plain name with that piece alone: a piece that changes that changes the footprint, and changes nothing only beside the
  others. This asks nothing of the library's grammar, as the test of D162 does not. The `w` and `h` of a quad are one
  size where one is given, by the library's own rule; a size the file gives of either makes BaseHalf's `w` give way, so
  that `tqfp32_h7mm` is 7 by 7 mm as the library reads it, and `tqfp32_w7mm` too.
- **Across.** A header of two rows is numbered as KiCad's header of two rows is, turned a quarter turn counter to the
  clock, as BaseHalf's row of one is KiCad's row of one turned so: pin 1 at the left end of the lower row, pin 2 above
  it, the odd pins along the lower row and the even along the upper. Turned back, by `"rotate": -90`, the header stands
  as KiCad draws it and as pinouts print it, pin 1 at the upper left and pin 2 to its right. The numbers are given by the
  places of the pads after the library made them, as `msop`'s are, and pin 1 keeps its square pad. Numbering round the
  part, as the library did, puts pin 2 under pin 1 and pin 3 at the far end of the lower row; numbering across with pin 1
  at the upper left and pin 2 under it, as the library's piece `pinnumbering(columnmajor)` does, is the header seen from
  below. A name that gives `pinnumbering` keeps the library's numbers: it asks for them. A header with two pins in each
  of three or more rows stands upright already and is numbered as KiCad draws it, without the turn.
- **SON.** The library counts the right row of `son` from the top, as it did that of `msop`; KiCad 10.0.7's footprints of
  SON packages count it from the bottom, counter to the clock, as every package with two rows of pads is numbered.
- **A list of pads is one pin.** A pin named by a number of its list is that pin, as a pin named by its name and by its
  number was one pin; so no net can take one pad of a list and another net another. The first pad of the list in the
  footprint's order is the pin's number where one is needed. Two names that share a pad are one pin and give it the same
  pads, or are an error: a pad is one pin.
- **What a small part draws.** 1 mA stays the figure where the model gives none: a round figure for a small part, which
  errs toward a battery that lasts less. A part's data sheet gives its supply current; `amps` takes it.
- **The receiver.** A port read reads every pin of its port, used or not, so a pin in no net that a port read reads is
  no finding. The receiver reads one pin, its own, whenever it is on, and turns what it reads into bytes: such a pin in
  no net reads noise as text. A receiving pin on a net that leads off the board, through a connector or a test point,
  is driven from there, as an input that is read and a line of a bus are, and is not found so.
- **One span.** A frequency is that of the rises, and a duty that is over another span says what the signal is not; over
  the span from the first rise to the last, a signal whose rises are evenly spaced has the duty it has while it runs.
  `from` and `to` say where that is: the light of the trial blinked at 12.5 Hz for 0.16 s, not for the run.
- **Bytes.** The run moves no line of the chip's serial and bus hardware bit by bit, by D165; a line that is driven
  shows in `nets` all the same. A `note` beside such a net, where the hardware sent on it, says that its bytes are in
  their own lists.
- **At 0.** A finding has the time it was first so; what is so before the run is so from its start.
- **Two spokes.** KiCad 10.0.7's check asks two spokes of each pad that a zone joins by spokes, and does not count a pad
  with none, whose traces join it. A pad with one spoke hangs on that spoke; with none it is in `unreached`, which says
  that the plane does not reach it, and its traces join it as every net is still routed. A spoke that joins another
  pad's spoke and not the pour stands only while that pad's spokes do. KiCad's own fill of the trial's zone, when KiCad
  fills it again as its check offers to, gave pad 2 of C7 one spoke all the same; a pad with `(zone_connect 0)` it
  leaves, and so the KiCad board says of each pad the pours leave what BaseHalf's fill says.
- **Net classes.** KiCad's router draws a trace of a net as wide as its net class says, and its check holds a trace only
  to the least width of the board, not to its class: a class alone would draw the widths and hold none. A rule of
  KiCad's own, in the file beside the project that KiCad reads for its rules, holds each class's traces to its width;
  with it, KiCad 10.0.7's check found a trace of the trial's `BAT` made 0.25 mm wide, and without it did not. A net's
  class is given by a pattern of its name, which KiCad's Board Setup shows and changes. A board whose nets ask no width of
  their own writes the same two files as before.

**Considered.**
- A table of BaseHalf's own pads for each TQFP and LQFP. The library's pieces say each pattern exactly, and a piece of a
  file still changes one size of it.
- The pattern of a maker's drawing of each package, as KiCad's LQFP of 32 and 100 pins are. The outline of every count is
  MS-026's, which the makers' packages conform to; a maker whose land pattern differs gives it, and the agent writes it as
  pads.
- Numbering a header across with pin 1 at the upper left of the library's two rows: no numbering across does that
  without being the header seen from below.
- Standing a header of two rows upright, as KiCad draws it. A row of one would then lie and a header of two stand, and
  the library's `rows` would no longer be rows.
- A finding for a receiving pin on a net that leads off the board without a pull-up. A part without a model there, as a
  module that sends to the chip, drives it, and the run cannot see it; the board of D165's tests sends to its chip
  through a test point so.
- A frequency and a duty over the whole run: three blinks at the start would have a frequency of 1.5 Hz.
- Leaving a pad of one spoke to KiCad's check alone. The board BaseHalf checked would not be the board KiCad's check
  holds.
- A net's width as a rule of KiCad's alone, without a class: KiCad's router would draw new traces of the net at the
  default width.

**Consequences.** Measured on 2026-11-29 on one machine, the trial's own files run through the command before and
after:
- Its board, which names `tqfp32_w7mm` as the agent wrote it, checks `ok` as before, with the same 31 vias and
  474.723 mm of copper. The pour of `GND` on the top is 2085.501 mm² where it was 2086.269, and leaves `U1.GND`, `C2.2`,
  `C3.1`, `C6.2`, and `C7.2` unreached where it left `U1.GND` and `C3.1`; that of the bottom is 2391.869 mm² where it was
  2392.124, and leaves `J2.GND`. Each of the four that it now leaves had one spoke before, as a count of the spokes of each
  pad of the two fills showed; KiCad's check had found that of C7 alone, and finds none of the four now.
- Its run of 2 s has the same lights, text, and currents, and no finding. The light's net is `"rises": 3, "frequency":
  12.5, "duty": 0.5, "from": 0.001549, "to": 0.161556` where it was `"duty": 0.06`, and the serial pin's net says that its
  8 bytes are in `serial`. With the sensor's `"amps": 0.0001`, refused before, the supply gives 3.83 mA on average and the
  cell lasts 261 hours, where 1 mA gave 4.73 mA and 211 hours. With `"GND": [3, 5, 21]` and `"VCC": [4, 6]`, refused
  before, the board checks and runs as the board that named pads 5, 21, and 6 in its nets, to the last figure.
- `tqfp32` has its pads 4.1625 mm from the middle where it had 5.4375; `tqfp32_w7mm_h7mm` is refused in words that name
  `h7mm` and say that `w7mm` alone changes the footprint. A picture into a folder that is not there is written, `"ok":
  true`. A copy with the receiving pin in no net is `floating` at `U2.PD0` from 0.000002 s, when the firmware turns its
  receiver on; the copy without the pull-up on the header finds nothing, as before.
- KiCad 10.0.7's check of its KiCad board, with BaseHalf's fill and with KiCad's own (`--refill-zones`), finds nothing
  unconnected and no violation, where it found `starved_thermal` at pad 2 of C7 both ways. The project has the class
  `Width 0.3 mm` with `BAT` and `3V3`, which KiCad's `pcbnew` module reads so; with a trace of `BAT` made 0.25 mm wide,
  KiCad's check finds it as `track_width` with the rules file, and finds nothing without it. The measured board with
  `GND` poured on both sides, filled again by KiCad, no longer has the pad of its socket that KiCad's fill joined by one
  spoke (D167), and keeps the four pads of its socket near the socket's own holes; the trial board of D166 has nothing.
- Every board that names `tqfp32`, `tqfp44`, `tqfp48`, `tqfp100`, `tqfp144`, `lqfp32`, `lqfp44`, `lqfp48`, or `lqfp100`
  has other copper; the boards of the tests of running a board name `tqfp32` and are run, not routed. Every board of a
  header of two rows has other pin numbers on it: a file that named the pins of `pinrow6_rows2` by the old numbers names
  other pads now.
- The reports of runs change where a frequency is given (a duty over the span of the rises, with `from` and `to`), where a
  pin of the chip's serial or bus hardware is in `nets` (its `note`), and where a finding is so before the run (its
  `at`, 0); every finding now writes `at` before `message`. The KiCad export of a board whose nets ask widths writes three
  files.
- The window's worker of boards is 184 KiB.

## D176 — A vary searches every pair that moves, a board's part is named where it meets another object, and a part's leads stand out under the board (NEW, 2026-11-29)

**Decision.** `check` with `vary` searches between its poses every pair of objects whose places to each other change
along the way, whether or not the pair is named: a part that passes through another between two poses that are both
`ok` is found as D172 finds it for a pair that `gaps` names, with its two limits and the place where the two first
touch, and the world is not `ok`. Of a pair that nobody named the report tells only such a pass, so a `vary` of `ok`
poses between which the search finds nothing reports exactly as before. The search measures at most 1,000 gaps at the
poses for pairs that nobody named, and takes at most D172's 400 builds between them; where it stops short, `refined`
says how many places and pairs it left. Where one of two objects that share space or touch is a board, the report
names the step of the board's solid, after the object's name and a dot as `gaps` names faces: a part (`pcb.J2`), the
leads of a part (`pcb.J2-leads`), or the board itself (`pcb.board`), in the interferences of a check and of each pose,
in `limits`, and in `least`. Each plated hole of a part that is placed has a lead on the side of the board away from
the part, as wide as the hole and 1.5 mm long unless the part's `leads` says otherwise. [Worlds, "Between the
poses"](specs/worlds.md#between-the-poses), [worlds, "A board in a world"](specs/worlds.md#a-board-in-a-world), and
[boards, "The board file"](specs/boards.md#the-board-file) are the specification.

**Why.** An agent built a battery sensor in a hinged case from the skill's text alone. To see whether the check finds
a fault, it moved the hinge so that the opening lid sweeps through the board's tallest part, the header J2, between
22.2 and 55 degrees. `vary` at 0, 60, and 120 degrees said `"ok": true` with nothing else asked, and again with
`"near": 0.5`; only with `"gaps": [["lid", "pcb"]]` did it find the limits. D172 searched only the pairs that `gaps`
names and those that `near` lists at a pose, so that a `vary` of `ok` poses would report as before; the skill said
that between the poses the check works out the rest of the way, and the agent trusted it. The limit it found said
`{"a": "pcb", "b": "lid"}` where the part was J2, and the agent worked out by hand how far the leads of the board's
through-hole parts stand out below it: about 1.1 mm above its battery. The owner left the professional details of the
engine to its author on 2026-11-29; this decision and its reasons are the author's, and the owner gave none of them.

**How the details were set.**
- **The pairs that move.** An object moves where its body is not the same at every pose. Two objects keep their places
  to each other where neither moves, or where both are built by the same steps at every pose and the turn and move that
  takes the place of the one to the place of the other is the same at every pose, as a lid and a window set in it that
  turn on one hinge: no value between the poses brings them nearer. Every other pair is searched. Which objects may
  move is read from the file at each value before the poses are built, so that the gaps of their pairs are measured as
  each pose is built, as those of `gaps` are, and no pose is built twice.
- **As for a named pair.** The gap of each such pair is measured at each pose, and each pose where it is least is
  searched by golden sections, the nearest first, as D172 does: a pass between two poses is found where the poses show
  the two coming near. A rule that searched only the pairs that come near at a pose, by a distance, misses the blade of
  criterion 36, which is 5.1, 1.7, and 11.1 mm from the post at its three poses and passes through it between the
  first two.
- **What is told of a pair that nobody named.** A pass, which makes the world not `ok`: its two limits, and in `least`
  the value at which the two first touch, with its points, so that what to change is seen. Nothing else: the least gap
  of a pair nobody asked about would be a number for every moving part against every other, and a touch between two
  poses that does not pass is no fault. So a `vary` whose search finds nothing prints what it printed before.
- **The bound.** The gap of each pair that moves is measured at each pose, and each place where the poses show it coming
  near is searched, so the work grows with the pairs that move and with the poses. It is held to two numbers known
  before it starts: at most 1,000 gaps at the poses for the pairs that nobody named, as many pairs as fit at that many
  poses (90 at the 11 poses a `vary` has by default, 5 at its most, 200), and D172's 400 builds for all the work
  between the poses, the nearest places first. A usual product is far inside both: the trial's case has 4 pairs that
  move and criterion 30 has 2, so 44 and 14 gaps at 11 and 7 poses, and 28 and 11 builds. Where more pairs may move,
  those whose boxes come nearest at the first pose are measured and `refined` counts the others in `unsearched`; where
  the builds are spent, `refined` counts the places left in `unrefined`, as D172 did. `refined` is then in the report
  though nothing else was found, so that a report that did not search the whole way says so; `ok` says what was found.
  A count is the same on every machine, where a limit of time would not be.
- **The part that is named.** The name is the step of the board's solid whose own solid shares the space, and the volume
  is what that solid shares with the other object, so that a lid that two parts stand into says how far each does. The
  name is one that `gaps` takes, so a part a report names can be measured next. Where the two only touch, as where a
  limit is found, and in `least` for a pair named as a whole board, the step is the one whose face the point of touch
  lies on.
- **Leads.** IPC J-STD-001, as the author knows it (its text was not read for this decision), holds the end of a lead
  in a plated hole to be seen in the solder, and lets it stand out of the board at most 1.5 mm on a board of class 3 and
  2.5 mm on one of class 2. A lead that is cut after soldering is cut to within those; 1.5 mm, the most for class 3,
  is the length a check takes where the file says nothing, which errs to the safe side for every board whose leads are
  cut to it. A lead that is not cut, as the tail of a header, is written in `leads` from the part's drawing: the tail's
  length less the board's thickness. A lead is as wide as its hole, which is never narrower than the lead; a footprint
  of this format gives no lead's own width. It starts in the middle of the board, so that no face of it lies in the
  board's bottom, and the leads of one part that are the same solid are one step with a copy for each.

**Considered.**
- Searching only the pairs that come near at a pose, by a distance as `near` gives one: with the 0.5 the trial gave, it
  misses the trial's lid in the header, 0.85 mm away at its nearest pose, and the blade of criterion 36, 1.7.
- Leaving out the pairs whose boxes, each grown by how far a corner of it moves between two poses, never meet: that
  holds only where a part turns about one line by at most half a turn between two poses, or moves in a line, and the gap
  of two bodies far apart costs less than a millisecond, so it would save little (measured on the trial's case: 0.3 ms
  for the battery and the open lid, 7 to 13 mm apart, against 35 ms for the base and the lid, 0.4 mm apart).
- Stopping the search of a pair that nobody named once its gap cannot reach 0, by how fast the gap can change: how
  fast a part moves is known for a turn about one line or a move in a line, and not for a size, an expression, or two
  hinges at once.
- Telling the least gap of every pair that moves: the report of every `vary` would grow by a pair for each moving part
  against each other one, also where nothing was found.
- Naming the part by the faces of the space the two share: it needs no solid for each step, but gives no volume of
  each, and names nothing where one body lies inside the other.
- An entry for each lead: a header of 40 pins against a battery would be 40 entries. The leads of a part are one step.
- `pcb.J2` meaning the part with its leads in `gaps`: the rule of names would differ for boards alone, and the report
  names the leads as what they are.
- The lead's length as the part's whole pin: the length above the board is the part's body, and below it what the
  assembler leaves.

**Consequences.**
- Measured on 2026-11-29 on one machine while it was busy (a load of 20 to 27), the median of five runs in one process
  after the first, with the engine before this decision and after it, on the trial's own files:
  - With the hinge moved through the header, at 0, 60, and 120 degrees with nothing named: not `ok`, with the limits
    22.2 and 55 that the trial found only by naming the pair, each with `pcb.J2` and the lid, and `least` 0 at 22.3
    degrees; 49 builds, and 1.51 s where it took 0.66 s and said `ok`. With `near` of 0.5 the same, where it said `ok`
    too, 1.84 s where 1.29 s; with the pair named in `gaps`, the limits name `pcb.J2` where they named `pcb`, 1.46 s
    where 1.00 s.
  - Opened to its stop over 13 poses with `within` 0.001: the same report, `okUntil` 104.999 with the base and the lid,
    in 56 builds and 2.06 s where it took 14 and 1.09 s; with its two gaps named, 66 builds and 2.35 s where 24 and
    1.41 s. Over 11 poses up to 104 degrees, all `ok`: the same report, after 28 builds that find nothing, 1.58 s where
    0.79 s.
  - Closed: the same report but the board's, which has the leads of its battery socket and its header, two steps,
    reaches 1.5 lower, from 8 where it was 9.5, and is 1.0 mm from the battery at the header's leads, where it was 2.5;
    the agent had worked out 1.1 by hand. 0.58 s where 0.53 s, the leads 0.05 s of it.
- Criterion 30 over 7 poses: the same report; with nothing named, 11 builds where it took 12, since the stop's gap at the
  pose before the limit is now measured with the poses, 30 ms where 26; with the pair named, 11 builds as before, 31 ms
  where 28. Criterion 38 over 4 poses: the same bytes, after 8 builds that find nothing, 19 ms where 9.
- The measured board in a world has four steps more, the leads of the socket's two sizes of slot, of the button, and of
  the header, and its box reaches 1.5 below the board. A board that stood 1 mm over a floor now stands its leads 0.5 mm
  into it: the tray of the smoke suite `boards` holds its board 1 mm higher.
- A world with a board is pictured with its leads: the kept picture's format is 8.
- The skill says that `vary` searches every pair that moves, what `refined` says where it stopped short, the names of a
  board's parts in a report, the leads and `leads`, how a name in `gaps` reaches the faces that carry it and how one
  face is named, where `thin` lists its walls, and which way a turn goes, with an example.
- Not found, as before: a pass that the poses do not show as a place where the two come near.

## D177 — A pour may carry its net in place of traces, each pad joined to it by its hole, its copper, or a via beside the pad (NEW, 2026-11-29)

**Decision.** A pour of a board file may say `"carries": true`: it carries its net, and the router leaves that net out.
Each pad of the net reaches the pour by one of three ways. A pad with a hole, and a pad on the pour's side, is joined by
the pour as every pad of its net is. A pad without a hole on the other side gets its fanout before the other nets are
routed: a via of the board's `via` beside it, at the nearest place that keeps every rule, and a trace of the net's width
from the pad's middle to the via's, which the router is given and keeps clear of as of a pad. After the pours, each pad
that the pour joins neither by its copper nor through its via gets a via in an island of the pour, and where the fanout
changed the pours are made again. The check joins what the pour's copper touches, as it did; a carried net is connected
when its pads, its fanout, and the pour's islands are one piece, and a pad left alone or an island cut off is a piece
apart. The report counts the fanout's vias and the length of its traces apart from the router's, and says for each
carried net how its pads are joined, which found no place for a via, which are left alone, and which islands are cut
off. A pour that carries its net covers one side of the whole board; one pour carries a net, and a side carries one net.
In the KiCad board, every pad of a pour's net in its zone that no pour of the net touches has no connection to the
zones, not only the pads of `unreached`, and a pad with a hole that a pour joins on one side and that of the other side
leaves has a rule of KiCad's own that gives it none on that side's layer. [Boards, "A net carried by its
pour"](specs/boards.md#a-net-carried-by-its-pour) is the specification.

**Why.** Since D167 a pour added copper and replaced no trace: every net, ground too, was routed, and a ground plane
only joined what the traces of ground already joined. A real board does it the other way. One side, or an inner layer,
is a plane of ground, each pad of ground on the other side reaches it by a short trace to a via beside the pad, and
ground is never drawn as traces. That frees most of the routing room, since ground has the most pads; it gives every
part the shortest way back to ground, under its own pads; and it is the step before boards of four layers with planes
inside. D167 listed it as unresolved. The owner left the professional details of the engine to its author on 2026-11-29;
this decision and its reasons are the author's, and the owner gave none of them.

**How the details were set.**
- **One side of the whole board.** A plane that carries a net has to reach every place a pad of the net may be, so the
  pour has no `outline`, and a plane of one side is the one a board of two layers has. Two planes of one net, on both
  sides or in parts, would each need vias that join them, which this part does not lay; and a second net carried on the
  side of the first gets only what the first leaves, the clearance about its own vias, and is never one piece. So one
  pour carries a net and a side carries one net, and anything else is an error of the file that says what to write. A
  pour of the same net that does not carry it may lie on the other side: ground filled around the signals of the top
  joins the pads it touches and the fanout's vias, as any pour does.
- **Which pads need a via.** A pad with a hole goes through the board already, and a pad on the pour's side lies in it:
  the pour joins both as it joins every pad of its net, by spokes or solid. A pad without a hole on the other side has
  no copper on the pour's side and needs a via. Which pads of the pour's side the pour will not reach is known only once
  the pour is made, after routing, when the traces of other nets are drawn; so such a pad gets its via then, in the room
  the copper leaves, as does a pad that found no place before routing, and a pad whose via the traces of other nets on
  the pour's side cut off from the plane, whose via and trace are taken away for the new.
- **Where a via goes.** The via is placed before routing, so that the router routes around it as around a pad, at the
  nearest place that keeps every rule that a via and a trace are held to: `clearance` from every pad, its own pad too,
  so that no via lies in a pad, where solder would run into it; `holeGap` from every hole; `edge` from the edge and from
  each hole without copper; the trace `clearance` from every pad of another net. Each distance has 0.01 mm more, as the
  router is asked for every distance (D162): KiCad reads round corners as polygons. Nearest is by the length of the
  trace, the via's middle tried at distances that grow by 0.05 mm, and at each distance along the pad's own sides first,
  then at 45 degrees, then every 5 degrees, so that the via of a pad of a chip lies straight out from it or straight
  beside it where it can, as a person lays it. Within 3 mm of the pad: a via further away is a trace of its own.
- **No room of the plane's own about the vias.** The router keeps the board's `clearance` from what it is given, while
  the pour keeps its own clearance, 0.5 mm unless given; a trace of another net drawn close about a via on the pour's
  side could leave the via outside the plane. Giving the router each via grown by the pour's clearance and width was
  measured, and so was placing each via that far from the pads of other nets on the pour's side: on 48 boards moved at
  random the first made 39 `ok` where 42 were without it, the router losing room it needed, and the second changed the
  copper of none of 64; the pour reached every via either way. So neither is done, and a via the pour does not reach is
  laid again after the pours, where the plane is.
- **After the pours.** The pour's own copper is not changed by copper of its net: it runs over its vias and traces. So a
  via placed after the pours in an island of the pour is joined by it without the pour being made otherwise, and the
  pours are made again only so that an island of another pour of the net that the fanout touches is kept, as the rule of
  islands says, and a via that was taken away leaves the copper it was.
- **What the check says.** The check joined the islands of pours to what they touch since D167, and it does not ask how
  copper was drawn: a carried net is a net as any, connected when its pieces of copper are one. A pad that the pour and
  its fanout leave alone is a piece of the net by itself, in `connected` and its finding, as any pin that no copper
  joins: `unconnected` keeps its meaning, the pins that no net names. An island of the plane that traces of other nets
  cut off joins its pads to nothing else, and the net is in pieces; `carried` names that island by its box, which a
  picture's `region` takes, so that the cut is seen.
- **The count of the copper.** `vias` and `copperLength` stay the router's, and the fanout's are in `carried`: a board
  whose net is carried is then compared with the same board whose net is routed, and a board without a carried net
  reports as before, byte for byte.
- **No connection to the zones in KiCad.** D175 gave `(zone_connect 0)` to a pad of `unreached`, which lies in the pour
  and is not joined, so that KiCad's own fill leaves it as BaseHalf's does. A pad whose neighbours leave no room at the
  pour's clearance does not lie in the pour, and it was taken that KiCad's fill could not reach it either. The sensor of
  D175 with `GND` carried showed otherwise: the fanout's vias of pads 3 and 5 of its chip keep the copper of the top
  under the chip, and KiCad's own fill gave pad 21 one spoke from it, which its check found as `starved_thermal`;
  BaseHalf gives that pad none. So every pad of a pour's net with copper on the pour's side, within the zone's outline,
  that no pour of the net touches has the connection none. A pad with a hole that the plane of the bottom joins keeps
  its connection, which is one for all of a pad's sides in KiCad, also where a pour of the top leaves it: KiCad's own
  fill of the measured board with `GND` carried and poured on the top gave the shield's pad 1 of its socket one spoke on
  the top, and its check found `starved_thermal` again. KiCad's rules take a layer, so the file of rules beside the
  project gives such a pad no connection to the zones of that layer, `(layer "F.Cu")` with `A.memberOfFootprint('J1') &&
  A.Pad_Number == '1'`, which KiCad 10.0.7 holds, where it does not take `A.Parent.Reference`; D167 had left this open.

**Considered.**
- Leaving the pins of a net to its pour one by one, as each lies in it: a net would be part routed and part poured, and
  the router would route a net whose pads are already joined.
- A via for every pad of the net, also on the pour's side. Such a pad lies in the plane already, and its via would be a
  hole drilled for nothing.
- Placing every via after routing. The router would have taken the room beside the pads, which a via needs most.
- Telling the router which pads of the pour's side the pour must reach, by keeping the ways of their spokes free of
  other nets. The spokes' ways may hold pads of other nets, where the router could not reach those pads; the pour shows
  what it reaches once it is made.
- The router's own placing of vias for a plane: it has it for planes of inner layers alone, which a board of two layers
  has not.
- A via in the pad, as a person may lay it on a fine chip: it needs a via that is filled and capped, which a factory
  makes at a cost, and solder runs into an open one.
- Counting the fanout among `vias` and `copperLength`: the report of a board would change when its plane carries its
  net, while what the router did is what is compared.
- `(zone_connect 0)` for the pads of a carried net alone: the pads of the sensor with `GND` routed are the same pads,
  which KiCad's fill happened not to reach; one rule holds KiCad's fill to BaseHalf's for every board.

**Consequences.** Measured on 2026-11-29 on one machine, the trial boards through the command:
- The trial board of D166 with `"pours": [{ "net": "GND", "side": "bottom", "carries": true }]` is `ok`: the router drew
  1 via and 109.383 mm where it drew 12 and 229.135 mm with `GND` routed, and the fanout is 10 vias and 9.55 mm, so the
  board has 48 percent less copper and a via fewer; the plane joins the four pads of the socket's shield and the light
  of the bottom itself. The sensor of D175 with `GND` carried by the bottom and poured on the top is `ok`: 18 vias and
  318.016 mm of the router where 31 and 474.723 mm, and the fanout 20 vias and 20.05 mm, so 29 percent less copper and 7
  vias more, one beside each pad of ground of the top; the plane joins the three connectors, whose pads have holes. The
  measured board so: 8 vias and 149.723 mm where 20 and 256.587 mm, and 10 and 9.75 mm of fanout. On 16 boards of each
  moved at random, the router drew on average 50, 68, and 57 percent of the copper it drew with `GND` routed.
- A build takes less: the trial board 1.90 s where 2.44 s with its pour not carrying, the sensor 1.54 s where 3.70 s,
  and the measured board 0.71 s where 0.98 s, the median of five on a busy machine; the fanout takes 12 to 29 ms of it,
  and the router the rest of the difference.
- KiCad 10.0.7's check of the KiCad boards of the trial board and of the sensor with `GND` carried, with BaseHalf's fill
  and with KiCad's own, finds nothing unconnected and no violation, as of the same boards with `GND` routed.
- On 16 boards of each moved at random, 10 of the trial board were `ok` with `GND` carried and 8 with it routed, and
  every one of the sensor and of the measured board either way; what was not `ok` was the router's own copper at the
  fine pins of the trial's socket, a via it laid in a pin with `GND` carried, and a trace or a via across or beside them
  or near the socket's hole with `GND` routed, which the check found.
- The KiCad board of a board with pours has `(zone_connect 0)` on more pads where its pour reaches some pads of its net
  by no spoke, and a rule of KiCad's for a pad with a hole that one side's pour leaves: the sensor of D175 with `GND`
  routed has the connection none on pads 3, 5, and 21 of its chip and the rule for pad 1 of its header on the bottom,
  and KiCad's check of it finds what it found. The measured board with `GND` carried and poured on the top has the rule
  for its socket's pad 1 on the top, and KiCad's check of it, with either fill, finds what it finds of it with `GND`
  routed: four pads of the socket near the socket's own holes.
- A board without a carried net reports, pictures, and writes its factory files as before; its KiCad board changes only
  as the item above says.
- The skill says to carry ground whenever a board has a ground plane, and what the report then says.
- The window's worker of boards is 193 KiB.

## D178 — A hole is made by what goes in it, and a screw, nut, washer, or standoff is an object by its standard (NEW, 2026-11-29)

**Decision.** A `hole` may say what goes in it in place of its radius, by a metric thread of the coarse pitch from M1.6
to M8: `clearance` (ISO 273, in the `series` `fine`, `medium`, or `coarse`, and `medium` where it is left out), `tap`
(the usual tap drill of a cut thread, the diameter less the pitch to a drill of the usual sizes), `pilot` (0.8 of the diameter, a maker's
recommendation for a screw that forms its thread in a stiff plastic), or `insert` (the hole of a heat-set insert, a
maker's figure, with the insert's length). With `clearance`, `"counterbore": "ISO 4762"` and `"sink": "ISO 10642"` give
the mouth for the head of a socket head cap screw and of a countersunk screw. The report gives each such hole the sizes it
got. An object may be a fastener by its name, as a part of a board is a footprint by its name: `"fastener": "M2.5x8 ISO
4762"`, a socket head cap screw (ISO 4762), a countersunk screw (ISO 10642), a hex nut (ISO 4032), a plain washer (ISO
7089), or a hex standoff with a thread at both ends. Its body is built from the standard's sizes, the thread as its major
diameter, a plain cylinder; it weighs as steel unless its object says otherwise; and it is checked as every object is,
but that a screw in a hole, a nut, or a standoff of its own thread shares the thread with it, which is no interference.
`basehalf --world` says what a fastener and the holes of a thread are, without a world. An answer of the kernel's ways of
measuring shared space that no two bodies can have is not taken. [Worlds, "Holes by what goes in
them"](specs/worlds.md#holes-by-what-goes-in-them) and [worlds, "Fasteners"](specs/worlds.md#fasteners) are the
specification.

**Why.** The agent of the seventh trial built a battery sensor in a hinged case from the skill's text alone. Its board
lies on four posts of the case, and it worked out by hand "M2.5 self-tapping screws, 2.1 mm pilot holes": a pilot hole of
radius 1.05 in each post, and a hole of 2.7 in the board, from a table it knew. It could not put the screws in the world,
so nothing checked that a screw passes the board, reaches into its post, and stops short of the floor of its hole. A
board's footprint is named, and the engine gives its pads; a hole and the screw in it are named in a standard as plainly,
and an agent that names `M2.5` should get the hole the standard gives and the screw that goes into it. The owner left the
professional details of the engine to its author on 2026-11-29; this decision and its reasons are the author's, and the
owner gave none of them.

**How the details were set.**
- **The kind is the field.** A profile names its kind by its field (`rect`, `circle`), and so does a choice of edges
  (`between`, `along`): `"tap": "M3"` says what the hole is, one field is one choice, and an error has its place. A
  thread with a field for its kind would be two fields for one choice.
- **The threads.** The coarse pitch of ISO 261 only, as screws are sold for a product of this size, and M1.6 to M8,
  what such a product holds. A fine pitch and a larger thread come with a product that needs them.
- **The series of a clearance hole.** ISO 273's medium series is the one of ordinary assemblies, the one DIN 974-1's
  counterbores are drawn over, and the one a printed hole needs, which comes out a tenth or two narrower than it was
  drawn; the fine series is for parts that the screws place, and is written so.
- **The tap drill** is the diameter less the coarse pitch, to a drill of the usual sizes (6.75 for M8 is 6.8), the drill
  that ISO 2306 gives for a thread of class 6H as the author knows it. The thread is then cut in the part's wall between
  the drill and the thread's major diameter.
- **The pilot hole.** A maker of thread-forming screws for plastics gives the hole as a share of the screw's diameter,
  which differs by the plastic: about 0.8 for a stiff plastic such as ABS, less for a soft one, more for a brittle one.
  One figure is taken, 0.8, said to be the maker's; the trial's agent took 0.84 (2.1 for M2.5). A part of another plastic
  gives its hole its `radius`. The screw that forms its thread there is a thread-forming screw for plastics or a metric
  screw driven into a printed part, and both are put in the world as a screw of ISO 4762 or ISO 10642 of that thread.
- **The insert.** No standard fixes the hole of a heat-set insert; makers give it for their own inserts. The figures are
  those of one maker's inserts for printed parts as the author knows them, and its usual insert of each thread is the
  length a hole takes where the file names none. A hole less deep than its insert is an error of the file, since the
  insert would stand out of the part; how much deeper it is made is the designer's. No insert of M1.6 is in the table.
- **The mouth for a head.** DIN 974-1's row 1 is the counterbore of the heads of ISO 4762 without a washer, and the depth
  that the usual tables give beside it is the head's height and 0.4, or 0.6 from M8, so that the head lies below the
  face. ISO 10642's head is a cone of 90 degrees whose theoretical diameter is `dk`, its height `(dk − d) / 2`, which is
  the table's `k`; a countersink of that diameter takes every head of the standard flush with the face or below it. ISO
  15065 gives countersinks for the heads of ISO 7721, which are smaller, and is not used. ISO 10642 begins at M3, so a
  sink by its name below M3 is refused in words that say how to give its sizes. A head by its standard goes with a
  clearance hole only: a head sits on the part the screw passes through.
- **The name of a fastener** is as a list of parts writes it: the thread, the length where it has one, and the standard,
  `M2.5x8 ISO 4762`, one name as a footprint is. The length of a screw is one its standard gives that thread, so that a
  named screw is one that can be bought; a name outside them is refused with the lengths there are. The length of a cap
  screw is under its head and that of a countersunk screw with its head, as each standard measures it.
- **The standoff** has no standard. Makers make a hex standoff for a thread with the across flats of the nut of that
  thread, and that is taken, said to be no standard's; its thread goes from end to end, and its length is free from 1 to
  100.
- **The body.** The largest head the standard allows (`dk` max, `k` max) and the least socket (`t` min), so that what a
  part must make room for is never less than a screw of the standard. The thread is its major diameter, a plain
  cylinder: what a part must clear and what fills a thread, and a helix would make every check of a screw slower and say
  nothing more. A nut's corners are sharp, the largest a nut can be. A nut's and a standoff's thread is the hole of its
  tap drill, as a tapped hole is, so that one rule holds for every thread.
- **Where it stands.** `z = 0` is the face of the part the screw goes in from: a cap screw stands on it, a countersunk
  screw lies in it, and a nut, a washer, and a standoff lie below their face towards the screw's head. So an agent puts a
  screw where its hole begins, `at` the hole's `from`, and a nut where it bears under the part, all with no turn.
- **Steel.** A screw of a product is steel unless it is written otherwise, 7.85 g a cubic centimetre; a standoff of nylon
  or of brass gives its `density`.
- **A screw in its thread.** The major diameter of a screw in a tapped hole overlaps the wall of the tap drill by the
  depth of the thread, all along the hole; that overlap is the thread, and is meant. The check knows it so: a screw named
  by a standard has a thread, and so has each hole by `tap` or `pilot`, each nut, and each standoff; between a screw and
  an object with a hole of the screw's own thread, the space from that hole's wall out to the thread's major diameter,
  from its mouth to its floor, is taken out of the object before the space the two share is measured. So the rule holds
  where the screw is in the hole and nowhere else: a screw past the floor of its hole, beside its hole, of another thread,
  or in a hole too narrow for it is an interference, and so is material a later step puts back in the hole, since the
  thread's inner side is the hole's own wall. A hundredth of a millimetre on both sides of the thread keeps the faces of
  the screw and of what is taken out apart, and lets a screw stand a hundredth off its axis. Measured on 2026-11-29: a rod
  of the thread's major diameter on the axis of a blind tapped hole shares nothing with the part when it ends at the
  floor or above it, and 0.007069 mm³ when it ends 0.001 mm past the floor, π × 1.5² × 0.001.
- **Answers that cannot be.** Measured while the rule was built: a rod of radius 1.5 that stands from 0.011 to 0.5 mm off
  the axis of a bore of radius 1.51 or 1.7 through a plate makes the kernel refuse its intersection with the plate
  ("SM_ERR in SmApiBooleanIntersection") and the plate less the rod; the rod less the plate takes "the whole body away",
  and the union leaves the rod out, so that D172's way by the union gave the rod's whole volume, 56.55 mm³, as the space
  the two share, where it is 2.158. In a blind bore the intersection was the whole plate, 281.84 mm³, for a rod of 31.81,
  where the two share 1.079, which the rod less the plate gives. Two cylinders with parallel axes on their own are
  measured right, and so is the rod turned by a ten-thousandth of a degree, by every way alike. No two bodies share more
  than the smaller of them holds, nor the whole of a body whose box is not within the other's: such an answer is not
  taken, and the next way is asked. Where none is left, the pair shares space with its volume `null`, as where no way is
  a closed solid. This changes nothing in the kernel: the kernel's own intersection of such a pair needs a patch, as D174's.

**Considered.**
- Fields of size, length, and kind for a fastener: three fields for what a list of parts writes as one name, and a name
  that a seller and a drawing use is one an agent writes without looking it up.
- A hole named by one string, `"for": "M3 clearance"`: its parts would be errors at one place, and a series and a head
  would be words inside it.
- Naming in the file the hole each screw is in: an agent must write each pair, and a wrong name would hide a fault. The
  screw's thread and the hole's thread say it.
- A screw's shank as its minor diameter, so that it shares nothing with its tapped hole: such a screw would pass through a
  hole too small for it by up to the depth of the thread, and stand off a wall it touches.
- An insert as an object: its knurl is larger than its hole, which is how it holds, so it would share space with its
  part; it is the hole's, and a screw in its hole lies in air.
- A countersink a little wider than the head, so that a seated head touches nothing: the kernel measures a head in a
  countersink of its own cone, and a screw in a hole of its own diameter, as touching (shared 0), and a countersink of the
  head's diameter is what a drawing calls for.
- Thread-forming screws for plastics, with their own threads and heads, as fasteners of their own: they are each maker's,
  and a screw of ISO 4762 of the same diameter is the same body to a check.
- Measuring a pair the kernel refuses with one of the two turned by a ten-thousandth of a degree: it gave the space in
  every case tried, but it measures a shape beside the one that was built, and the kernel is the place to put it right.

**Consequences.**
- The case of the seventh trial, its files as the agent wrote them, with the pilot holes of its four posts by `"pilot":
  "M2.5"` and four M2.5x6 cap screws put in by name from the top of its board: `check` is `ok`, with no interference,
  the base's step `screw` with `"hole": { "pilot": "M2.5", "diameter": 2 }` where the agent drew 2.1, each screw 0.5134
  g of steel, and the world 61.789 g where it was 59.7274 (the base 16.1495 g where 16.1415, its holes being narrower).
  With `"near": 0.3` each screw is 0 from the board, its head on it. With M2.5x8 screws each goes 1.4 below the floor of
  its pilot hole, 5 deep, into its post: four interferences of the base and a screw of 6.872 mm³, π × 1.25² × 1.4, and
  the world is not `ok`. A picture of the case cut through two of the posts draws those four tips in red, and nothing of
  the threads.
- Measured on 2026-11-29 on one machine while it was busy (a load of 20 to 23), the median of five runs in one process
  after the first, the case as the agent left it and with its four screws: `check` 590 and 722 ms, with `"near": 0.3`
  822 and 1152 ms. Its `vary` of the lid from 0 to 120 degrees over 13 poses with `within` 0.001 and nothing named gives
  the same report, `okUntil` 104.999 with the base and the lid, in 118 builds and 2.90 s where it took 56 and 2.02 s: the
  four screws stand still and the lid moves past them, so they are four more pairs that move. Over 11 poses to 104
  degrees, all `ok`, 2.13 s where 1.54 s.
- A file of an earlier BaseHalf reads as before and builds the same bodies, and its report prints the same bytes: a step
  says the sizes of a hole only where the hole is made by what goes in it. A file that names a fastener or a hole by its
  thread was an error of the file before; the kept picture's format is 9, so that such a file's picture is made again.
- The builder's helpers that turn and move a body, which need nothing of the builder, are in a module of their own
  (`basehalfWorldPlacements.ts`), as they were, and the thread of a hole and the check of an answer with them
  (`basehalfWorldThreads.ts`), so that the builder stays below 1,500 lines.
- The skill says how to make holes by thread and kind and what the report gives them, how to put a screw, a nut, a
  washer, or a standoff in a world by its name and where its `z = 0` is, that a screw in its own thread is no
  interference and one past the floor of its hole is, and the two forms of the command; version 20 of its text, published.
- Not done here: the figures were not held against the documents of the standards and the makers, a board's hole is not
  yet made by what goes in it, and the kernel's intersection of two cylinders with parallel axes that cross is not
  patched (D179 patches it).

## D179 — The kernel keeps the lines along which two cylinders with parallel axes cross, where a face ends before its surface does (NEW, 2026-11-29)

**Decision.** BaseHalf patches the kernel's intersection of two cylinders whose axes are parallel: of the two lines along
which they cross, a line is kept where any of its length lies within the parameters of both faces, and not only where its
first point does (patch 0004 under `build/basehalf/world-kernel/patches`). D178's test of an answer that no two bodies can
give stays. The version of the module's operations stays 7. The kept picture's format is 10.
[Worlds, "Building"](specs/worlds.md#building) and ["Objects that share space"](specs/worlds.md#objects-that-share-space)
are the specification, and the kernel's [README](../build/basehalf/world-kernel/README.md) the record of the patch.

**Why.** D178 found a rod beside the axis of a bore breaking the kernel's intersection: refused through a plate, and the
whole plate in a blind bore. The cause is one test in `SmCone::IntersectWithCone` (`SMLib/src/SmCone.cpp`), in its branch
for two cylinders whose axes are parallel and apart.
- That branch lays the two lines along the length the two cylinders' surfaces share, worked out from the surfaces' own
  extents, and kept a line only where its first point lay within the parameters of both faces it was asked about. A face
  can end before its surface does. A hole step cuts its bore with a cylinder a hundredth of a millimetre longer than the
  part at each end (`BASEHALF_WORLD_HOLE_REACH`), and the face the cut leaves is on that cylinder's surface, so the bore's
  face ends 0.01 mm inside its surface at both ends. Wherever the shared length began beyond the bore's face, both lines
  were dropped, though they cross the face from end to end. Which end the length begins at depends on which body comes
  first: for a rod through a plate it lay beyond the face both ways round, for a rod through one face of the plate one
  way, and for a hole cut beside another always.
- With no curve where the two cylinders meet, the kernel took the rod's side for one that does not meet the bore. Through
  a plate the faces it kept did not close, and it refused; in a blind bore it kept the whole plate as what both hold; a hole
  cut into the side of another took the whole body away, which fails the step; and a screw put through its clearance hole
  0.5 off its axis, its head on the plate, shared nothing with the plate by the kernel's intersection, though the kernel's
  test of how the two lie said that they share space. The check then said nothing of the 2.88 mm³ the screw cuts into the
  wall, and D178's test could not see it, since nothing is an answer two bodies can give.
- Two solid cylinders, and a rod that ends at the plate's faces, were right, since there each face is as long as its
  surface or the shared length begins on it; and the rod turned by a ten-thousandth of a degree was right, since the kernel
  then intersects the two by its general method, which trims by the faces.

The owner left the professional details of the engine to its author on 2026-11-29; this decision and its reasons are the
author's, and the owner gave none of them.

**How the details were set.**
- **What is true.** Every result is held to the closed form: the area two discs share times the length the two cylinders
  share, and for a bore, the rod's disc less that area. The kernel's ways agreeing is no test: D174 found three of them
  agreeing on one wrong volume.
- **The patch** keeps the line as the branch makes it, over the length both surfaces share, and changes only which lines
  are kept. On each cylinder a line keeps one angle, and its parameters run straight from those of its first point to those
  of its last, so it meets a face's parameters where that segment meets them; the classification of the line against each
  face, which follows, trims it to the face, as it trimmed every line whose first point was inside. A line shorter than the
  tolerance is tested as before, and the last point takes the first point's angle, so that a line on a seam stays on its
  side of it.
- **Measured** on 2026-11-29 with the kernel built for this computer from the same sources, without fused multiply-adds as
  the module is, before and after the patch, against the closed form, a result being right where it is one closed solid
  within a millionth of the volume:
  - a rod of radius 1.5 beside a bore of radius 1.7, 1.51, 1.25, or 1.5 through a plate 3 thick, ending in a blind bore,
    and ending below its floor, two solid cylinders of those radii, and a second hole cut beside a first, at offsets from
    coaxial to beyond touching in sixtieths of the sum of the radii, with a thousandth and a hundred-thousandth on either
    side of each touch, in two directions: of the 1235 placements that cross by more than a hundred-thousandth of a
    millimetre, each of the seven results (what both hold and the union, either way round, both differences, and
    `bh_shared`) is right, within 0.000000001 mm³, where 5280 of the 8645 were wrong or refused; the 1050 results of the
    placements coaxial and apart are right before and after;
  - 1500 random placements of those kinds, with radii from 0.5 to 4.5, half of them turned in space: of the 991 that cross,
    every result of a bore and of two holes is right, where 4410 were not; one of two solid cylinders is a millionth off,
    before and after;
  - D174's 7500 random plates with up to three holes and a box whose side touches one of them, and 1500 without the touch:
    a hole that crossed an earlier one failed in 1897 of the 7500 plates, 2071 holes in all, and now every hole is cut and
    7499 plates hold the closed form of the area their discs cover to a millionth. The one left is open where three walls
    of its holes meet within 0.0015 mm of one point, closer than the 0.01 mm within which the kernel's booleans take points
    for one. Of the cases whose two bodies are the same before and after, 5603 and 1228, the four results are the same to
    the last figure;
  - every measurement of patches 0001 and 0002 is the same to the last figure. A first run of the kernel without the patch
    differed from its later runs in one rounding by 0.00008 mm³: the kernel seeds a sampling of points inside a face by the
    clock (`SmFace::GetPointsInFace`). Three runs of each since are the same as each other and as D174's record.
- **Within the kernel's tolerance.** Where the walls stand within a hundred-thousandth of a millimetre of touching, the
  kernel cannot tell well whether they cross, with the patch or without it. Of the 665 results of the 95 placements there,
  54 in one direction and 41 in the other are closed solids of another volume, some of them the whole of one body, where 62
  and 57 were, and D178's test of an answer keeps such answers out of what the builder measures. Results that were right
  only because the lines were dropped can now be refused or come out open, 19 and 20, where 28 and 35 that were wrong are
  now right. Over 1192 placements of a rod beside a bore and of a hole beside a hole that a world builds, the builder's
  share is right in 1174 where it was in 692; of the rest, all within a hundred-thousandth of touching, 7 are off by at most
  0.00009 mm³, a sliver a hundred-thousandth wide taken for nothing, before and after, and 11 have no volume or no closed
  body, where 493 had. Two holes whose walls touch exactly leave a wall of no thickness along the line where they touch; the
  kernel now holds it as it is, an edge of four faces, and the body is no manifold solid, which the report gives as not
  closed. The kernel as published kept it closed by leaving the line out.
- **The version** stays 7: an operation answers right where it answered wrong, in the same form. The kept picture's format
  is raised, as for D174, since a world whose cylinders cross is built otherwise.

**Considered.**
- Clipping each line to the part of it within both faces' parameters, as the kernel's intersection of a cylinder with a
  plane trims its lines by the plane: it would change every line kept today, and the plate whose three walls meet near a
  point stayed as open as before.
- Testing a line of tangency, where the two cylinders touch, by its first point as before: that line is as true an
  intersection as the two that cross, and leaving it out is what made two exactly touching holes look closed.
- Checking a share of nothing against the kernel's test of how the two bodies lie, which would have caught the screw: that
  test takes 6.6 to 9.9 ms a pair here where the intersection takes 1.5, and every pair whose boxes overlap and that only
  touches shares nothing. The kernel is the place to put it right.
- Leaving the kernel as published, with D178's test: through a plate such a pair has no volume, a screw that cuts into the
  wall of its clearance hole is not seen, and a hole beside a hole does not build.

**Consequences.**
- A screw off the axis of its hole is an interference with what it cuts into the wall: an M3 screw 0.3 and 0.5 off the axis
  of a clearance hole through a plate 4 thick and of the tapped hole under it shares 0.7067 and 2.8778 mm³ with the plate
  and 5.1284 and 8.7064 mm³ with the block, each its closed form (criterion 52). A rod 0.5 off the axis of a bore of radius
  1.7 through a plate 3 thick shares 2.158 mm³ with it, where D178 gave `null` (criterion 50).
- A hole may be cut beside another or across it, where the step failed in words (criterion 51).
- D174's product is the same: the space its lid and stop share at every degree from 0 to 150, closed at all 151 and within
  0.000108 mm³ of the volume worked out by integration, and their four results at the 501 tenths of a degree from 95 to
  145, are the same bytes as before. The case of D178's seventh trial reports what it did, with its four screws and without.
- Measured on 2026-11-29 on one machine while it was busy, the median of several runs in one process, before and after in
  turn: the product's base, lid, and case at 110 degrees build in 157, 64, and 365 ms before and 158, 64, and 364 after; the
  trial case's `check` takes 575 and 703 ms without and with its four screws, and 577 and 705; with `"near": 0.3`, 817 and
  1119, and 812 and 1121; its `vary` over 13 poses 2.00 and 2.87 s, and 2.00 and 2.88 s. The screw 0.5 off its holes is
  checked in 42 ms where it took 47. The module is 497 bytes larger, and a build of it from nothing took 29 s on the busy
  machine.
- The skill's text stays: it says that a screw off its hole's axis is an interference, which is now measured.

## D181 — A person looks inside a world, moves its joints without writing the file, and sees on the joint what the checks found along the way (NEW, 2026-11-30)

**Decision.** The world view shows a person what an agent built and checked. From the list of objects at the top of
the view's panel, each object can be hidden or seen through, and a section cuts every body at a plane across `x`, `y`,
or `z` that the person moves, the side towards the eye taken away and the cut filled in a darker tone of each body's
colour. A parameter may be written with a `range`, as `"open": { "value": 0, "range": [0, 120] }`: a parameter with a
range is one that moves parts, a joint. In the view each joint of the world's own file has a slider under its field:
moving it shows the world at that value and writes nothing, each body moved in the window by the change of its
placement where its shape stays as it is, and the pose checked for shared space in the worker; letting go keeps the
pose, **Write** writes the value as one step of undo, and **Reset** or Escape puts the world back as the file has it.
The values of the joints in the view are the view's own, held apart from the file's, so that more than a slider can set
them. For each joint the worker runs the check that `"vary": "open"` runs, a `vary` that names a parameter alone taking
its range, and the slider shows where the world is not ok, with what is wrong there, and the least gap of the parts
that move, with a line between its two points where the world is shown at that value. The panel stands beside the
world while the view is at least 900 pixels wide, as the reader's panels do, and lies over it in a narrower view.
[Worlds, "Looking inside"](specs/worlds.md#looking-inside) and [worlds, "Joints in the
view"](specs/worlds.md#joints-in-the-view) are the specification.

**Why.** The case of the seventh trial, a battery sensor in a hinged case that an agent built and checked from the
skill's text alone, was opened in a real window. A person saw a closed box and a panel of numbers. The board and the
screws inside could not be seen; the lid could be seen open only by typing an angle into `open`, which wrote the file
and left the design changed; what the agent's `vary` had found, where the lid meets its stop and how near it passes the
board's tallest part, was nowhere in the view; and the panel lay over the right of the model. The agent's half of a card
that opens into a world worked; the person's half did not show the product. The owner, 2026-11-30, on what worlds are
for: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互", and "让用户能看到系统在实际工作".
The author reads in this a running copy of a prototype, in which a board's firmware drives motors that move the joints
of the world and the world closes switches on the board, seen in the view as it runs. So a parameter that moves parts
is a joint the view can move many times a second, and its value in the view is not the file's. The owner left the
professional details to their author; the rest of this decision and its reasons are the author's, and the owner gave
none of them.

**How the details were set.**
- **Hiding and seeing through from a list.** A hidden object, or one inside another, cannot be clicked, so the objects
  are listed, each with two buttons, as a model's tree lists its bodies in mature 3D tools: one hides the object and
  one makes it seen through. A click on a name selects the object, as a line of the strip does. A body seen through is
  drawn in its colour at a quarter of its strength, with its edges, and a click passes through it to what is behind:
  what is seen through is pointed through. Neither changes the file, the card, or the checks: two objects share space
  whether or not one of them is hidden, and the space they share is still drawn.
- **The section.** Of each body the side of the plane towards the eye is taken away, as the command's picture does with
  `"section"`, so that the person and the agent see the same cut; it follows the eye when the view turns past the
  plane, and needs no button to turn it over. The cut is filled by the stencil: for each closed body, the part of the
  plane that lies inside it is where a line from the eye crosses the body's faces behind the plane an odd number of
  times, and it is drawn flat, at the plane, in the body's colour darkened to 0.62 of itself, the tone of the picture.
  The kernel's section is exact, but it is a cut of each body for each place of the plane: measured on the trial's
  case, 50 to 76 ms for its five bodies at each place, on one machine while it was busy, where a plane that follows the
  pointer is drawn at the frame rate. Colouring the inside of the faces shows the far wall's inside at its depth and
  lit there, so that a thin wall and a solid block look alike, and edges behind the cut show through. A body that is not
  closed has no inside and is not filled.
- **A joint is a parameter with a range, in the file.** The agent that writes a hinge knows how far it opens, and writes
  it once beside the parameter; `vary` takes the same range when it names the parameter alone, so the person and the
  agent check the same way. A range is two values, the lowest first, numbers or expressions of the parameters before
  it, and the value lies within it. A board's parameters and the sizes a file shares are no joints: the view moves the
  joints of the world it shows.
- **A pose costs its placements.** The world is read again at the joints' values in the window, and where every object
  is made by the same steps as in the world that is drawn, each body is moved by the change of its placement, one
  matrix, and nothing is built: the pose is drawn in the frame after the values changed. Measured in a window on the
  trial's case, on one machine while other work ran on it: the reading and the matrices of a pose took 0.2 to 0.5 ms, and
  while the lid's slider was dragged over its whole range the window drew every frame of its 120 Hz screen (half of the
  frames within 8.3 ms of the one before, none later than 10.3 ms). The same pose built by the engine took about 6 ms for
  the placements, 12 ms for the checks of shared space, and 10 ms for the mesh of the lid, and a trip to the worker more.
  Where a value changes the steps of an object, a size, the worker builds the pose, as a view's build, and the last pose
  stays in view until it comes. Whether a pose shares space is asked of the worker for the newest pose alone, with the
  bodies of the view, so that only what moved is placed again: its answer came 10 to 56 ms after the pose was drawn,
  and a slider dragged fast is not held up by the checks of the values it passed.
- **Writing is a step of its own.** A pose is not a change of the design: a lid opened to look inside is opened, not
  made to stand open. So letting go writes nothing, and **Write** writes the value into the file as a typed number is
  written, one step of undo, "Change open". **Reset** and Escape end the preview, Escape before it clears a selection.
  An object that a preview moved has no arrows: its `at` is written where the file has it, and a drag in the pose would
  move it another way.
- **What the check found, on the slider.** The worker runs, for each joint, the `vary` an agent runs with the joint's
  name alone: 11 poses over the range, the default `within`, D172's halving and golden sections and D176's search of
  every pair that moves, with their bounds. It runs with a builder of its own and gives way to the view's builds between
  each two of its builds, so that a pose's check waits for one build at most. Where the world is not ok the track of the
  slider is in the colour of a problem, and a line under it says what is wrong there and between which values. The least
  gap is of the pairs that move to each other, that never touch along the way, and whose gap changes along it: a lid
  resting on its base touches it, and a hinge pin's gap in its hole is the same at every angle, and neither says how
  near the lid passes the board. To find it, the check asks the least of every pair that moves, as `gaps` asks it of a
  named pair, where `vary` tells only a pass of such a pair. A press on a line moves the world there. On the trial's
  case the check of `open` from 0 to 120 took 43 builds and answered 1.6 s after the view was built: the lid and the
  base share space from 105 to 120, and the least gap is 1 mm, at 0, between the lid and the board's header, `pcb.J2`.
- **The panel beside the world.** The panel holds the objects, the section, and the numbers, and stands at the right,
  the height of the view, as the reader's panels stand beside the page: the world takes the room left of it and keeps
  its scale when the panel comes and goes. Below 900 pixels it lies over the world, as the reader's do.

**Considered.**
- Writing the value when the slider is let go, as an arrow writes `at`: a look inside would change the design, and a run
  that sets joints many times a second cannot write a file each time.
- A range that the person gives in the view: it is lost with the view, and `vary` does not know it. The agent that
  wrote the joint knows its travel.
- Taking every parameter used in a `turn` or an `at` as a joint: such a parameter has no range, and a size used in an
  `at` would become a joint.
- Building every pose in the worker: about 30 ms a pose on the trial's case with a mesh of the lid, and more for a world
  of more moving parts, where a run needs 30 poses a second and more.
- The kernel's section, and colouring the inside of the faces (above).
- A second panel at the left for the objects: two panels take twice the room from the world, and the list is short.
- Folding the panel, or fitting the world in the room the panel leaves while the panel lies over it: a zoom or a turn
  puts the world under the panel again.

**Consequences.**
- A world file may give a parameter a `range`; a file with one was an error before, so the kept picture's format is 11,
  and such a file's picture is made again. `vary` takes the name of a parameter alone.
- The view's panel is named **Panel**, with the icon of a panel at the right.
- The skill says that a person sees sections, hidden objects, and joints moved in the view, and what a parameter's
  `range` is for, and the published copy follows it. The text stays version 20: that version has not shipped, and the
  decisions since it on this line of work changed its text under the same number.
- The values of the joints in the view are a model of their own, which a run of the world can set as a slider does.

## D182 — A world runs its boards' firmware, and the actuators on them move its joints, which the boards sense back (NEW, 2026-11-30)

**Decision.** A world that holds boards runs. Every board in it runs its firmware, as its board run does (D163), and
the world links the boards to its joints by three lists of its file: `drives` link a board's motor, stepper, or servo to
a joint, with `per`, how far the joint moves for each turn, and `"slips": true` where the drive slips at the joint's
ends; `senses` set a board's switch from a condition of the joints (`closed`), a potentiometer's wiper (`wiper`), or an
encoder's contacts (`cycles`); and `controls` make an object of the world a button that presses a board's button. A
joint is a parameter with a `range` (D181); a parameter without one that a drive moves is a joint without ends. A board
file has seven more models, each with its rated figures and their defaults: `motor` (a DC motor), `bridge` (a motor
driver of the H-bridge kind), `stepper` (a step driver with its motor), `servo`, `mosfet`, `potentiometer`, and
`encoder`; a part off the board is the connector its wires plug into, with the model of what is at the other end. The
run of a world is a runner in common code, `startBaseHalfWorldRun`, in steps of a millisecond of the boards' own time,
with one place where a part's state follows time; `basehalf --world '{"run": …}'` runs it in a batch and reports each
joint, sense, and press, each board's report with its `actuators`, and the world's findings, `stalled` and `lost steps`.
[Running a world](specs/world-running.md) is the specification.

**Why.** The owner, 2026-11-30: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互。比如说用户设计了几个按钮：一个按钮对应电机运转，一个按钮对应灯光亮起，还有的按钮用来控制整个控制系统；然后有控制算法、电机、传送带、电源等等，这些东西都能整合在一起，让用户能看到系统在实际工作。再比如用户想造一台低成本的 3D 打印机，那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的，并不是我们预设了什么逻辑。" And: "你现在要做的事情是造这个引擎的东西，并不是说拿代码搓出来一个可以交互的原型就可以了。你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型。"

These two passages are the owner's words in this decision; the design and every reason below are the author's. Before
it, a board ran alone, lighting lights and reading buttons, and a world was a shape whose parameters moved only where a
check set them: nothing of a board could turn a motor, and nothing in a world could press a switch. A machine is the two
together, and what it does must be its firmware's, so the engine gives an agent the parts a machine is made of and the
links between them, and no behaviour of its own: a conveyor or a printer is files an agent writes and firmware a
compiler wrote, run by the same engine as any other.

**How the details were set.**
- **A joint is a parameter.** D181 made a parameter with a range a joint, and the parts follow it through `at` and
  `turn`, which they take already; the run changes the value, and nothing else of a joint is written. A joint without
  ends is a parameter without a range that a drive names, not one with `"wraps": true`: a range says where the ends
  are, so a thing that has none has none, and its value keeps how far it went, which a value that came round to its
  start would lose (the filament fed, the turns of a roller an encoder counts). No field was added to a joint; the
  reader of world files reads `drives`, `senses`, and `controls` in lines of their own beside D181's.
- **`slips` is the drive's.** Whether an end stops the actuator belongs to the link between the actuator and the joint:
  one motor drives a belt, whose carriage would stop it, and the box on the belt, which slips under it. A field on the
  joint or the motor could not say both.
- **What happens at an end.** A drive that does not slip stops its actuator, and every joint the actuator drives stops
  with it, as a carriage on a lead screw stops the screw: a DC motor stands and draws its stall current through what
  drives it, which the currents of its board hold to their ratings; a stepper loses the steps beyond the end; a servo
  holds there. A motor that only coasts into an end, or is held below what its friction asks, is not stalled.
- **The findings.** `stalled` and `lost steps` are findings even where a design stops at an end on purpose: a stepper
  that lost steps no longer stands where its firmware counts it, and a stalled motor heats and strains what it drives.
  A joint at its end through a drive that slips is no finding, since the file says it slips. Pushes of a stall less
  than 10 ms apart are one stall, so that a motor that a wave drives against an end, pushing in each pulse and coasting
  between them, has one stall and not one in each millisecond.
- **Actuators are models of the board file.** The board file is the one place that says what each pad is, and the run
  of a board has the circuit with its levels and its currents. A motor on the frame is written as the connector its
  wires plug into, with the model of what is at the other end: the connector is the copper a factory makes, and the run
  knows what is on its wires. A stepper's model is on its driver, the part with `STEP` and `DIR`, because the steps are
  what the firmware makes; a driver that steps by its own phases needs a model of coils, which is not made here.
- **The DC motor** is its winding, `volts` over `stall` ohms, in series with the voltage its turning makes, in the DC
  solve of its board, and a first-order lag of its speed: it draws its stall current held and its no-load current at
  its own speed, and on a voltage *v* comes to (*v* less `noLoad` times its winding) over what it makes for each turn
  a second. Those are the four figures a motor's sheet gives, and the model needs no mass or load, which come with the
  bodies. Its speed follows the circuit as it was over each stretch of time between two changes, exactly, so a wave
  of 976 Hz on a bridge's input drives it by each of its edges.
- **The bridge** follows the table of the common small bridges, as the DRV8833's: both inputs low coast, both high
  brake, one high drives that way; with `EN` named, its outputs are open while `EN` is low. A bridge of another table
  (a phase and an enable) is another model, made when one is needed.
- **The stepper** moves a microstep at each rising edge of `STEP` while it is enabled, forward while `DIR` is high,
  `EN` low enabling it as on the common carriers, and its microsteps are a field or the levels of `MS1` to `MS3` by the
  A4988's table. The run sees every edge at the moment the chip makes it: an edge on a net that only a driver's `STEP`,
  `DIR`, or `MS` pins or a servo's `SIG` read changes no level another part reads and leaves the currents as they are,
  so it is followed without working the circuit out again, which keeps a stepper at 10 kHz to a few per cent of the
  chip's own time.
- **The servo** goes to the angle its pulse asks, by `pulse` [544, 2400] microseconds for its two ends, the widths that
  most firmware sends for 0 and 180 degrees, at 60 degrees for each `speed` seconds, starting from the middle of its
  travel. A command less than 4 microseconds from the last moves nothing: the widths a chip makes fall on its
  instructions and differ by a microsecond or two, and without that band a servo held still dithered in the trials.
- **The figures** of the table are round figures typical of each kind as the author knows them, read from no data
  sheet for this decision; the specification says so, and the skill tells an agent to give the part's own.
- **Senses** are conditions and expressions of the joints, worked out again whenever a joint they name moves: at the
  step of a stepper, and at each moment a motor's or a servo's motion is followed. Senses by two bodies that touch need
  the kernel at each moment, and are left for a later part.
- **Time.** A motor's speed and a servo's angle are followed at each change of their board's circuit and at the end of
  each step of a millisecond, and not when the circuit is only asked again: that would make the run depend on how it
  was cut into pieces. This is the one place where a part's state follows time, and the heat of a body that a
  thermistor reads is to be added there. In each step the boards run in the order of the world's objects; what a
  board moves reaches a board after it at that moment and one before it at the end of the step, so the run is the same
  however it is advanced. A joint's value is kept to a thousand-millionth of its unit, so that 784 steps of 0.0125 mm
  from 10 come to 0.2, where a switch at 0.2 closes; without it, the switch closed a step late.
- **Where the runner is.** The engine of worlds imports nothing of boards (code organization), so the run of a world
  is `platform/basehalfBoards/common/basehalfWorldRun.ts`, beside the run of a board, and takes the world as the reader
  of worlds gives it. It imports nothing of Node or of the window; the board worker's bundle builds with it, so the
  next part can run it there as `BaseHalfBoardRuns` runs a board.
- **The report** gives each joint's start, end, least, most, and travel, its moves with their times, its ends, and its
  samples every `every` seconds, 201 at most: what an agent reads to judge a machine, without a sample of every step.

**Considered.**
- `"wraps": true` on a joint without ends: a field that says what a missing range already says, and a value that
  forgets how far it went.
- Actuators as objects of the world wired to a board's pins: a second list of wires beside the board's nets, and a
  board file that no longer says what its pads are joined to.
- A file of its own for a machine, naming its world and its boards: the world already holds its boards as objects.
- Masses, forces, and friction now: a motor that slows under its load, a belt that slips by its friction, a stepper
  that loses steps when stepped too hard. They need the bodies' masses and the motor's torque, and change nothing of
  the format; the electrical side and the ends come first.
- Running the world at every event of every chip in one queue: as deterministic, but steps of a millisecond let each
  board run in slices as the board view runs it, and the time a board's sense of another is late is bounded and said.
- Following a motor's speed only at the steps' ends: a wave of 1 kHz would be averaged by the step and not by its
  edges.

**Consequences.**
- Through the command, with firmware that `arduino-cli` 1.5.1 compiled with the AVR core 1.8.8 for an ATmega328P at
  16 MHz, kept in the tests as the lines of its HEX files with the sources beside them:
  - A conveyor whose start button, pressed at 0.5 s, runs its motor through a bridge by a wave of 80% at 976 Hz
    (`IN1` rose 2272 times in 4 s): the belt and the parcel move from 0.501 s, the motor reaches 192.7 rpm and draws
    0.943 A at its start, the switch at 290 mm closes at 2.825305 s, the firmware brakes, and the parcel stands at
    294.992416 mm, short of its end plate at 300; the serial text is `start` and `end` at 9615 baud, the light is lit
    from 0.500064 to 2.825327 s, and nothing is found.
  - With that switch where the parcel never comes, the parcel stops at its end plate at 2.903 s and stays there, while
    the belt runs on to 569.344744 mm at 5 s: the drive slips, and nothing is found. With a belt of 200 mm of travel
    and a drive that does not slip, the motor stalls at 2.124681 s: `stalled`, drawing 0.943 A there, one stall to
    the end of the run under the wave.
  - A printer's axis homed by a stepper at a sixteenth step, its `STEP` at 10,010 Hz at its fastest: 9560 steps back
    from 120 mm to its switch at 0.5 mm, which closes at 0.956076 s, then 4000 steps to 50.5 mm; `homed` and `done`,
    no step lost, the driver drawing 0.5 A. With the switch where the carriage never comes, it reaches the end at 0 at
    0.960076 s and loses 5399 steps: `lost steps`, and the command exits with 1.
  - A servo that a knob's potentiometer turns: at 135 degrees of the knob the wiper gives 2.5 V, read as 512, the
    firmware sends 1472 microseconds, and the arm stays at 90; at 270 it reads 1023 and the arm goes to 179.951509;
    at 0 it reaches 0 at 0.171 s.
- With a chip played by a script, in the unit tests: a press runs a belt; a box against its end plate slips; a carriage
  driven into its end stalls its motor, which draws 0.943 A there; a stepper homed at 10 kHz closes its switch at the
  step that reaches it; a stepper stepped into its end loses steps; two boards meet through the world in both orders;
  a run advanced in pieces reports the same, byte for byte, as one advanced at once.
- Speed, measured on 2026-11-30 in Node, the median of five runs of 10 s of the run's time with other work on the
  machine: a board whose chip steps a stepper at 10 kHz with its currents worked out takes 0.46 of real time, and as
  much in its world; two boards in one world 0.67; the table is in
  [running a world, "Speed"](specs/world-running.md#speed). The board
  worker's bundle is 218,077 bytes where it was 198,866, and 228,044 with the runner of a world in it too.
- Worlds and boards without the new fields check, picture, export, and run as before: the tests from before pass, with
  three expectations that list what there is (the models of a part, the fields of a world file, the forms of the
  command) now naming the new ones.
- The skill has a section "Running a world: a machine that works", with a worked example of a button that starts a
  motor that moves a belt, which a test reads with BaseHalf's own readers; version 21 of its text, published.
- Not done here: the world view does not play a run yet; touching bodies are no sense; heat, masses, and wires between
  boards are not modelled; the figures of the actuators are not held against data sheets; and the firmware of the
  servo makes its pulses with a timer, since the Servo library is not among the AVR core's own libraries.

## D183 — A board may run an ATmega2560: its 256 KB with the 22-bit program counter, eleven ports, six timers, four serial ports, and sixteen channels, by its data sheet (NEW, 2026-11-30)

**Decision.** `"is": "atmega2560"` is a microcontroller of a board that is run, beside the ATmega328P and the ATtiny85,
with `clock` and `firmware` as they have. Its table is written from Microchip's DS40002211A, the data sheet of the
ATmega640/1280/1281/2560/2561, each address from its register summary and each interrupt's place from its table of
vectors: 256 KB of program memory, which above 128 KB needs the 22-bit program counter; 8 KB of working memory and 4 KB
of EEPROM; the ports A to L with the 86 pins of its 100-pin package; timers 0 to 5 with their outputs on their pins;
USART0 to USART3, each sending and receiving as the ATmega328P's one does; the measuring of sixteen channels, those above
7 by the bit MUX5; its I2C and SPI hardware; and its outside and pin change interrupts. A run sends text to any of its
serial ports, by the port's receiving pin. Its figures for the currents are read from the data sheet, each with its
place. Where avr8js gets the chip wrong, BaseHalf's adapter puts it right: a return to an address whose lower 16 bits
are 0, and the third output of a timer of 16 bits in fast PWM. What avr8js does not do of the chip is said in the
specification. The skill lists the chip, its pins on its TQFP of 100 pins as `pins` to copy, its serial ports, and how
firmware is built with the Arduino command line. [Running a board, "The ATmega2560"](specs/board-running.md#the-atmega2560)
is the specification.

**Why.** The owner, 2026-11-30: "再比如用户想造一台低成本的 3D 打印机，那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的，并不是我们预设了什么逻辑",
and "你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型". The common boards of such printers and of small machines
run an ATmega2560: it has the pins for four stepper drivers, their end stops, heaters, thermistors, and fans, and their
firmware is larger than the 32 KB of an ATmega328P, often larger than 128 KB. Another round adds motors, drivers, and the
run of a world; this one gives boards the chip. The owner left the professional details of the engine to its author;
the rest of this decision and the details below are the author's.

**How the details were set.**
- **The program counter.** avr8js takes a program memory larger than 128 KB as one whose addresses need 22 bits: three
  bytes of return address on the stack for every call and interrupt, JMP and CALL of 22 bits, EIJMP and EICALL by EIND
  and Z, ELPM by RAMPZ and Z, each in the cycles of the data sheet's instruction set summary. One return it gets wrong:
  it takes one from the lower 16 bits of the address before it puts the upper ones beside them, so a RET or a RETI to an
  address whose lower 16 bits are 0 goes to address 0, the reset. Measured on 2026-11-30 with a firmware written by hand
  whose call returns to 0x10000 in words, where an interrupt is then taken: on avr8js alone it sent its text 213 times
  over in 2 s, starting at 0 at each such return; with the adapter making such a return itself, the firmware said its
  text once and its timer's light blinked four times. The adapter looks at each instruction for RET and RETI, one
  comparison, and makes the return itself only where the address's lower 16 bits are 0.
- **The third output in fast PWM.** avr8js sets or clears the first two outputs of a timer at the bottom of its count in
  fast PWM, and not the third, so `OC4C` of a sketch stayed low where it is high three quarters of the time. The adapter
  sets or clears it as avr8js does the first two, after avr8js counts: then it rose 1,000 times a second, high 0.749
  of the time. Timers 1, 3, 4, and 5 have a third output, and a board of a printer drives a heater or a fan from one.
- **Several serial ports.** `serial` of the run's request names the receiving pin of a text, `"pin": "U1.PJ0"`, as
  `analog` names a pin and as `serialIn` reports one; a text that names none goes to the first port, so every request
  written for one port means what it meant. Each port takes its texts in turn, apart from the others. A port by its
  number was set aside: the report names the pins, not the ports.
- **The figures.** Read on 2026-11-30 from the data sheet, its tables and the pictures of its curves: its own current
  10 mA at 8 MHz and 5 V (§31.1) and 20.3 mA at 16 MHz (Fig. 32-2), in proportion to the clock and to the supply as the
  other chips' are, within 7% of the data sheet's other points; a pin's drop at 3 V and 5 V (Figs 32-22 to 32-25), whose
  means, 37 and 25 Ω, are within 2 Ω of the ATmega328P's 35 and 25 Ω, which the run keeps for every chip so that an
  agent works a resistor out by one rule, as D173 kept them for the ATtiny85; its pull-up, 36 kΩ on its curves at 2.7 and
  5 V (Figs 32-17 and 32-18); 40 mA a pin, 6 V, and −0.5 V to its supply and 0.5 V as absolute maxima; 20 mA and 10 mA
  a pin at 5 V and 3 V as the currents of its output levels; its input levels, the ATmega328P's; and its speed grade,
  4.5 V at any clock up to 16 MHz (Fig. 31-4). Its modules draw some 2.9 mA more at 8 MHz with all of them on (Table
  32-1), which the run does not add, as it adds none to the ATmega328P.
- **Its supply pins.** The data sheet gives 200 mA for each VCC and GND pin, and the chip has four VCC pins; the run
  knows its `VCC` and its `GND` as one pin each and holds each to 800 mA, four of 200 mA, since it does not know how the
  current divides over the pins. Holding the chip to one pin's 200 mA, as the ATmega328P is held, would find a board
  whose ports give 300 mA together over a rating its data sheet does not make.
- **The groups of ports.** The data sheet's notes to its DC characteristics give sums of the currents that groups of
  pins sink and source: 200 mA for three groups and 100 mA for two. They are the conditions of the pins' output levels,
  as a pin's 20 mA is, so a group above its sum is a note beside the chip, from the time it was first so, as a pin above
  its recommended current is a note beside the pin.
- **The grade.** The ATmega2560 runs from 4.5 V up to 16 MHz, and the ATmega2560V from 2.7 V up to 8 MHz and from 1.8 V
  up to 2 MHz. The run does not tell them apart, as it does not tell the ATtiny85V apart, and holds every ATmega2560 to
  the grade without the V: the boards it is for run at 5 V and 16 MHz.
- **The EEPROM.** Firmware of a printer keeps its settings there; without it, a firmware that writes a second byte waits
  for good for the first to end. It is empty at the start of each run and kept by none, so a run stays the same for the
  same request. A write takes the data sheet's 3.4 ms (Table 9-1). The EEPROM of the ATmega328P and the ATtiny85 is left
  for a round of theirs.
- **Firmware for the tests.** A sketch built by the Arduino command line 1.5.1 with its AVR core 1.8.8 (avr-gcc 7.3.0),
  kept beside its HEX with those versions, so that the tests need no compiler; and a firmware written by hand where the
  place of each instruction is what is tested. The Arduino command line builds for the ATmega328P with
  `arduino:avr:uno` and for the ATmega2560 with `arduino:avr:mega`, and the file a board takes is `<sketch>.ino.hex`,
  without the bootloader, which the skill now says.

**Considered.**
- `atmega2560v` as a chip of its own, for its grade from 1.8 V. The boards the chip is for run at 5 V; a model of the
  same chip for its grade alone, and not for the ATtiny85V, would be a second way to say one thing.
- Putting right what avr8js does not do of the pin change interrupts, and an interrupt's two cycles where the data
  sheet has five. The first is the same on the ATmega328P, which runs firmware that sets its masks before it enables
  them; the second moves firmware interrupted 1,000 times a second 0.02% ahead. Each is said, and left.
- The EEPROM of all three chips at once. Each is one line of the adapter; the other chips' runs stay as they were in a
  round that is the ATmega2560's.

**Consequences.**
- A board of a small machine runs its firmware, built for the chip by the common command line, and an agent reads in
  the report what its timers, serial ports, buttons, and measured pins did.
- A request that sends text to an ATtiny85 is refused in words that name both chips that have a serial port, and the
  error of a model the engine does not have names the third chip.
- A third chip in the skill's table of models, its pins, and its figures; the skill grows by some lines.

## D184 — The world view plays a running world: its bodies posed from the joints in each frame, its controls pressed with the pointer, and its boards' lights lit and serial text read and answered (NEW, 2026-11-30)

**Decision.** The world view runs the world it shows, as the board view runs a board (D163): a world whose own file
holds a board, with a drive or a board that has a microcontroller or logic of its own, has Run after Fit, which is Stop
while it runs, with the world's time beside it. The run is D182's runner, advanced in the window's worker that builds
and runs boards, in step with real time, in the slices of a board's run. The window hands the worker the world as it
read it for the world it shows, and the text, the firmware, and the netlists of each board. At most 60 times a second
the worker tells the window what changed: the joints a drive moves, the lights, the serial text, the findings, and the
numbers of the run. The view sets the joints into D181's values of the joints all at once, and the bodies are posed by
their placements in the next frame. An object that the world's `controls` name is pressed with the pointer on its body
and let go when the button comes up, wherever the pointer is; a held control is drawn at 0.7 of its colour. A light of
a board is drawn lit on the faces of its part's body, in the board view's warm white at the board view's strength, with
a glow around it, and an object that the world's `lights` names, `"lights": [{ "object": "runLamp", "part": "pcb.D3" }]`,
is drawn lit with the light it shows, in its own colour. The serial text of each board stands in the strip with a
field that sends a line to the board. The
findings of the world and of each board are lines of the strip, and what the run says beyond joints and lights (each
sense, each joint without ends, each motor's speed) is one list at the top of the panel. A change of a file of the run
starts it again. [Running a world, "A run in the world view"](specs/world-running.md#a-run-in-the-world-view) is the
specification.

**Why.** The owner, 2026-11-30: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互。比如说用户设计了几个按钮：一个按钮对应电机运转，一个按钮对应灯光亮起，还有的按钮用来控制整个控制系统；然后有控制算法、电机、传送带、电源等等，这些东西都能整合在一起，让用户能看到系统在实际工作。"
And: "你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型。"

These two passages are the owner's words in this decision; the design and every reason below are the author's. D182
made a world run, and only an agent could see it, in a report of numbers. A twin that a person can try is the same run
played where the person looks: the parts move as the firmware moves them, a press on a button in 3D presses the board's
switch, and the board's lights and text answer. So the view plays the command's own runner, and an agent that builds a
machine from the skill's text and a person who tries it see one model.

**How the details were set.**
- **Where the world is read: in the window.** D182 left it open: the window could hand the worker the world as read,
  or the worker could read it, with the reader of world files in its bundle (some 31 KB). The window reads the world
  and every file it uses for the build it shows, and the world that runs must be that world, not a second reading of a
  file that may have changed since. A world as read is a structure the window already sends to the worker of worlds,
  so it goes to the worker of boards the same way, and that worker's bundle holds no reader of world files. The boards
  are read in the worker, which has the library of footprints, from the texts the window read for the build, with
  what makes the words of what is wrong in one module that the command takes too.
- **Where the joints start: where the view has them.** D182 left this open too. A machine keeps the place of its parts
  when its board is reset or flashed, and its twin keeps them likewise: a person who turned a knob or moved a carriage
  with a slider sees the firmware start from there, and Reset or Escape gives the file's set-up first. After Stop the
  world stands where the run left it, and Run goes on from there. A new start on a change of a file puts the joints
  that a drive moves back where they stood at Run, and leaves the others where the person left them: an agent's next
  firmware runs the machine from the same set-up, and the knob the person set stays set. The command starts where the
  file and `set` have the joints, so a view's run from the file's values, with presses at the same times, is the
  command's run.
- **Who moves which joint.** A joint that a drive moves is the run's: its slider shows the run's value and takes no
  drag, and Write and Reset are not offered. A joint that no drive moves is the person's hand, as without a run: a knob
  that a potentiometer reads, or a lid. Its slider sets it in the run at once, by a new method of the runner, `set`,
  which moves the joint where it is told, within its range, and works out again what senses it. The worker never tells
  the window such a joint, so a value that a drag set is not overtaken by an older one coming back.
- **A pose that needs a build is posed by its placements while the world runs.** A build of a changed object takes the
  worker of worlds tens of milliseconds and more, and the joints change many times a second, so built poses would show
  later and later; and nothing of a run depends on a body, since a sense is a condition of joints. While the world runs
  such an object keeps the body it was built with, moved by its placement, and the strip says so in one quiet line;
  after Stop the preview is built as any. What shares space is asked of the worker of worlds for a pose that has stood
  still for a tenth of a second: while the joints move, the answer for a pose always came when another was shown.
- **60 frames a second for what moves.** A board's run tells the window at most 30 times a second, for lights. A move
  told 30 times a second steps visibly on a screen of 60 or 120 frames, so a world's run tells its joints at most 60
  times a second, and its lights by the board view's rule, looked at at most 30 times a second, so that a light has
  the same strength in both views. The view draws once a frame however often it is told.
- **A control is held until the button comes up.** In the board view a pointer that leaves a button lets it go; a
  control in a world may stand on a part that moves, which would slip from under a pointer that stands still and end
  the press. A held control is drawn darker, at 0.7 of its colour: the file does not say which way a control moves
  when pressed, a move along the line of sight shows nothing in the view's parallel projection, and a tint of
  BaseHalf's own on the user's material would say "selected", which a control pressed while the world runs is not.
- **A light is its part's faces.** The body of a board in a world has the name of each part among the names of its
  faces (D162, "A board in a world"), so the faces of a light's part are drawn in the board view's warm white, not
  shaded since they give light, at the board view's strength; and since a small light is a few pixels in a view of a
  machine, a glow of twice its reach and at least 12 pixels stands around it, as the board view's has. In the real
  window the glow, drawn among the bodies, was cut in a straight line by the top of the carriage its lamp stands on; it
  is now drawn over what stands around the light while the middle of the light is seen, as a glow spreads in an eye or
  a camera, and not at all while something hides it, which the view's own pointing finds. It is asked again when the
  lights, the look, or what is hidden, seen through, or cut change, and while the bodies only move at most ten times a
  second: a pick for each light at each picture would cost a large world its pictures. A light whose part has no
  `height` has no body: the strip says so, and the skill tells agents to give a light a height.
- **A lamp of the world shows a board's light.** In a trial the same day, an agent that built a conveyor from the skill's
  text alone wired the two lamps of its control panel, objects of the world, to its board through a connector, and the
  world had no way to say that they were the board's lights: they stayed unlit while the board's run lit them. A lamp
  off the board is wired as a motor is, by its connector, and the world adds which of its objects gives that light, in
  the form of `controls`. The object is drawn lit over all its faces as the part is, with its strength, in its own
  colour at its full brightness: a green lamp lit is green. The board's own lights are the board view's warm white,
  since a part's `value` is free text and no colour is read from it; an object has the colour its author gave it. A
  part that is no light is refused when the world is run, as a control's part that is no button is, since the world
  file is read without its boards.
- **The serial text answers.** The board view only reads what a board sends; a printer's twin is driven by its G-code,
  so the world view's entry of each port has a field under it: Enter sends the line and a line feed, as a printer's
  host and most firmware expect, and the arrow keys recall the lines sent before, as a terminal does. A field stands
  for each board's first port from the start, since a firmware that waits for a command has sent nothing yet; another
  port has its field once it has sent.
- **One list for what the run says beyond joints and lights.** Each row is a name, a kind, and a value, told when it
  changes: the senses, the joints without ends, which have no slider, and the speed of each DC motor. The next part of
  the run, heat, adds a body's temperature as rows of the same list, without another mechanism.
- **The strip is drawn only when its lines change.** The world view drew its strip anew at every pose; at 60 poses a
  second a line under the pointer would be a new element between a press and its release, and the click would be
  lost, as on a card drawn again ([canvas card interaction continuity](specs/canvas-card-interaction-continuity.md)).

**Considered.**
- Reading the world in the worker: a second reading, 31 KB more in the bundle, and a run of what the file holds rather
  than of what is drawn.
- Starting every run from the file's values: a knob set before Run, and a carriage moved to see a homing from
  elsewhere, would jump back, and the sliders would set up nothing a run uses.
- Building the poses whose steps change while the world runs: they came late and fell further behind, and the world
  worker was kept busy with poses that were never shown.
- Moving a held control along the normal of the face that was pressed: in the parallel view a move toward the eye shows
  nothing, and a press on a side would push a button sideways.
- A field that sends to every port of a chip from the start: four fields for an ATmega2560 of which most firmware uses
  one.
- A colour of its own in an entry of `lights`: the object has its colour already, and a second one would say the
  same twice.
- Showing in the serial text what the person sent: it is what the board sends, as on the board view and in most
  monitors of a serial port; a firmware that echoes shows it.

**Consequences.**
- The worker that builds and runs boards runs worlds too; its bundle holds the runner of a world and what that worker
  does with it, and no reader of world files: 236,263 bytes, where it was 219,728.
- The runner has `set`. Its run of a world is unchanged, and the command's reports are as before, byte for byte.
- The board view keeps its own time and serial text, whose words the world view shares: they moved below both views,
  to `worlds/common/`.
- The skill says, in a few lines of its section on running a world, that a person runs a world in its view, watches it
  move, presses its controls, and sends text to its boards; that an object is pressable when `controls` names it, and
  a lamp of a board's light when `lights` names it; and that a light needs a `height` to be seen lit. The version of
  its text is set where this round meets the skill's split into files (D186).
- Measured in a real window on 2026-11-30, on a screen of 120 frames a second and one machine while other work ran on
  it (a load average of 8 to 14): a conveyor of an ATmega328P, a bridge, a DC motor, and an end switch drew 53.9
  pictures a second while its belt moved, at most 0.006 s behind real time; a printer's axis homed by a stepper at
  10 kHz 47.2, at most 0.012 s behind; and an axis on an ATmega2560 that took its G-code from the field 46.0, at most
  0.005 s behind. A pose took the window 0.2 to 0.5 ms, and the screen drew every one of its frames. Resting a
  board's 8 ms, the conveyor drew 43.2 pictures a second; resting until its next look, 49.4, under a load of 19 to 22
  and with each light asked at each picture whether it is seen.
  [Running a world, "Speed"](specs/world-running.md#in-the-window) has the table.
- Not done here: a control pressed by the keyboard; a control drawn moving in as it is pressed; the body of an object
  whose steps change, while the world runs; text sent to a port of a chip before it has sent.

## D185 — A board heats a body that its thermistor reads and its fan cools, and a world records the trail a point leaves while a joint feeds (NEW, 2026-11-30)

**Decision.** A board file may have `bodies`, each with its heat capacity (`capacity`, J/K), its loss to the air (`loss`,
W/K), the highest temperature it takes (`most`), and the one it starts at (`start`, the air's unless given). A part may
be a `heater`, a resistance of `ohms`, or of `watts` at `volts`, that turns the power the circuit gives it into the heat
of its `body`, and a `thermistor`, an NTC resistance of `ohms` at 25 °C with its `beta`, or of its maker's `table`, that
follows the temperature of the body it reads; a `motor` that `cools` a body adds its `loss` to the body's at its `rpm`,
in proportion to its speed. A body follows the closed form of a body heated in still air from each moment of the run to
the next, in the one place where a part's state follows time (D182), and the circuit is worked out again where a
thermistor's resistance has moved by more than a thousandth. The report of a board with bodies has `heat`, each body's
temperature over the run and each heater's share of time on and its energy; a body above its `most` is the finding
`too hot`, and a heater above its rating is `over rating`. A world may have `trails`: a point of an object whose path the
run records where the world's placements put it, while a joint moves forward or while a condition of the joints holds,
kept to 0.05 mm of its way; the report gives each trail's length, its box, its layers by height, and its path as
polylines of 1,000 points at most, and the runner gives the path so far. A run of the command may last 600 s, where it
was 60. [Running a world, "Heat" and "Trails"](specs/world-running.md#heat) is the specification.

**Why.** The owner, 2026-11-30: "再比如用户想造一台低成本的 3D 打印机，那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的，并不是我们预设了什么逻辑。"
And: "你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型。" These two passages are the owner's words in this decision;
the design and every reason below are the author's. After D182 a world's boards could move its joints, and D183 gave
boards the chip of a printer's board; what a printer needs beyond that is heat, a hot end and a bed heated through a
MOSFET, read back by thermistors on the chip's measured pins, and cooled by fans, with its firmware holding a
temperature; and a person and an agent need to see what it made. So the engine gives a body, a heater, a thermistor, and
a fan, each a general part with the figures its file gives, and the path of a point while a joint feeds, which serves a
pen, a cutter, and a glue gun as it serves a nozzle; what holds a temperature and what draws a layer is the firmware.

**How the details were set.**
- **A body is its board's.** The heater and the thermistor are parts on the board's wires, as a motor is (D182), and a
  body's temperature follows time where a motor's speed does, in the board's run. So a body is written in the board
  file beside them, and a board runs its heat alone, with `basehalf --board`, as it does in a world: an agent tests a
  hot end's control on its board before the printer exists. The object of a world that is the hot end is its shape.
- **No figure of its own.** A hot end's block and a bed differ by tens of times in their capacity and their loss, and a
  cartridge of 30 W and a bed of 200 W in their power, so a typical figure would hide one the file forgot: a heater gives
  its resistance, a thermistor its curve, a body its two figures. The skill's examples (a block of 13 J/K and 0.065 W/K,
  a bed of 350 J/K and 1 W/K, a fan's 0.05 W/K) were worked out from the masses of their metal and the power that holds
  such parts at a temperature, and the skill says to give one's own.
- **`start`.** A run lasts ten minutes at most; a bed takes minutes to reach 60 °C. A body that starts where it is warm
  runs the part of a print an agent wants without the wait.
- **The closed form.** Over each span between two moments of the run the power of the heaters and the loss are as they
  were, so the body goes the way of *T*∞ + (*T*0 − *T*∞) e^(−*t* *G* / *C*) exactly, *T*∞ = *T*air + *P* / *G*, and a run is
  the same however it is advanced. A fan's loss over the span is at its speed over it, its turns over the time. The time
  a body passes its `most` is worked out within its span by the same form, so `too hot` has its moment to a millionth of
  a second, whatever the moments the run followed it at.
- **The thermistor's share.** A divider of a pull-up *R*p and a thermistor *R* read in 1024 steps moves by 1024 *R* *R*p /
  (*R* + *R*p)² for each change of ln *R*, at most 256 where *R* = *R*p; a thousandth of the resistance moves the reading
  by 0.26 of a step at most against the chip's supply, and by 0.8 of a step at most against 1.1 V from a divider of 5 V.
  So the circuit is worked out again where the resistance moved by more than a thousandth, 4,902 times at most from 25 °C
  to 200 °C for a thermistor of 100 kΩ and a beta of 3950, and 4,714 times for a hot end heated by 38.9 W.
- **A heater's rating** is its `watts`, or the power of its `volts` across its `ohms`, held in each state as a resistor's
  `watts` are: a cartridge of 12 V on 24 V turns 156 W into heat while it is on, which is `over rating` whatever its duty,
  as its maker rates it at its voltage.
- **What is found.** `too hot` is a kind of its own, at the body, since its fix is a firmware's or a cooler's and not a
  part's: the message names the heaters, the temperature they would hold the body at, and the thermistors that read it,
  or that none does. A heater left on while its thermistor reads the air is not found as such: the run does not know what
  temperature a firmware means to hold, and a thermistor that does not follow its heater is what firmware's protection
  from thermal runaway finds. A thermistor without `body` reads the air, so that such a fault is written in the file.
- **A trail's `while`.** The joint whose forward motion makes it (the filament fed, a spindle that turns), or a
  condition of the joints, as a sense's `closed` is written (a pen that is down): a pen is down while nothing feeds, and
  a feed moves forward while it is made, so neither form alone serves both. A feed that pauses for more than 10 ms, the
  rest that ends a joint's move (D182), or that moves back, as a retraction, ends a stretch; the way after its last
  forward move is travel, and is kept aside until the feed moves forward again within 10 ms.
- **The path kept.** Every point of the way is within 0.05 mm of the polyline kept, by the rule of Douglas and Peucker
  on pieces of 4,096 points, and a point kept where two pieces meet is left out where it lies on the line between its
  neighbours. So the steps of a stepper are smoothed out as the mechanics smooth them: a diagonal of microsteps in turn
  of x and y is its straight line, 28.284 mm for 20 mm each way, where the steps' own way is 40 mm. The runner keeps
  100,000 points of a path, which the view draws; the report draws the path again to the least of 0.05 to 1.6 mm at which
  it fits in 1,000 points, and a layer is the trail at one height, to a thousandth of a millimetre.
- **The limit of a run.** A hot end reaches 200 °C in about a minute and a bed 60 °C in two to four, and a small print
  takes tens of seconds after: the command's 60 s fitted none of it, so a run of either command may last 600 s, which
  takes some 2 to 7 minutes of the machine's by what its chips do; the thermostat's board of the tests ran 600 s in
  122.5 s. Its report stays compact: 201 samples of a joint or a body, spaced by the run's length where the request gives
  no `every`, lists of 200, a path of 1,000 points, and a serial line's newest 100,000 characters with `sent`, how many it
  sent, where it sent more. A longer run, and `start` and `set` to begin from a hot machine where the heat-up is not what
  is tested, serve better than a faster clock of the run's own, which would no longer be the chip's.

**Considered.**
- Bodies in the world file, linked to the boards' parts as drives are. A body's temperature would then be followed by
  the world between the steps of its boards, a second place where a state follows time, and a board alone would not heat.
  Heat that crosses two boards is a limit, said in the specification.
- A body followed by small steps of its equation. It is not exact, and depends on the steps; the closed form of a span is
  exact, and costs one exponential.
- Working the circuit out again at every millisecond for a thermistor, or at every degree. The first costs a solve each
  millisecond of a run with nothing else changing; the second is no bound on what the chip reads, which the share is.
- A heater of a typical power and a thermistor of 100 kΩ and 3950 where the file gives none: the reasons above.
- `over rating` for a body above its `most`: the body is no part with a rating, and its fix is not a part's.
- A trail taken only at the forward moves of its feed: a feed that steps slowly cuts the corners of the path by the way
  between two of its steps.
- A trail kept at every step: a print of minutes would keep millions of points of microsteps.
- Capping a serial line at the 8,000 characters the board view keeps: an agent reads the whole text of a normal run, and
  100,000 characters hold ten minutes of a firmware that reports its temperatures every second.

**Consequences.**
- Through the command, with a sketch that `arduino-cli` 1.5.1 compiled with the AVR core 1.8.8 for an ATmega328P at
  16 MHz, kept in the tests as the lines of its HEX file with its source beside it: a hot end of 2 J/K and 0.065 W/K with
  a cartridge of 12 V and 40 W through a MOSFET, read by a thermistor of 100 kΩ and 3950 under 4.7 kΩ, and a firmware
  that switches the heater on below 149 °C and off above 151 °C, heats to 150 °C in 7.3 s along its closed form and holds
  149 to 151 °C, the heater on 0.687 of 12 s and 321 J, its serial text the temperature it reads every half second
  (`35.0 on` at 0.5 s); nothing is found. With its fan turned on by the serial input, the heater is on 0.792 of the time
  and the temperature holds. With the thermistor off its body and the block left at 200 °C, the firmware reads 25.0 °C
  and heats on, and the block is `too hot` past 285 °C at 6.891542 s. On 24 V the heater is `over rating` at 156 W.
- A world whose firmware steps a nozzle through a square of 20 mm at 0.2 and 0.4 mm while it feeds, and draws the
  filament back and lifts between the layers: a trail of 160 mm, its box from (10, 10, 0.2) to (30, 30, 0.4), two layers of
  80 mm, and a path of two polylines of five points; with the hot end's board beside it in the same world.
- A board without bodies, heaters, and thermistors, and a world without trails, run and report as before, byte for byte;
  check, picture, and export read `bodies` and `trails` and leave them out. The tests from before pass with no expectation
  changed but those that list what there is (the models, the fields of a board file and of a world file), the limit of
  a run, 600 s where it was 60, and the report of a runner that keeps only the newest of its serial text, which now says
  how many characters it `sent`.
- Speed, measured on 2026-11-30 in Node, the median of five with other work on the machine (a load of 16 to 30): the hot
  end held at 150 °C by its firmware, its fan turning, runs at 0.22 of real time, 7 to 10% beyond the same chip and firmware
  with resistors in their place; a square drawn by four steppers at 9 kHz with its trail at 0.16, 6% beyond the world
  without it; D182's runs as D182 measured them. A step where only time went on keeps the circuit's levels, and a state
  works each net's level out once (both exact, for every board that follows time); without them the hot end took 4 to 8%
  more. The board worker's bundle is 231,588 bytes, where it was 219,728, and the world worker's 191,010, where it was
  183,993. The table is in [running a world, "Speed"](specs/world-running.md#speed).
- The skill says how to write heat and a trail, with the figures of a low-cost printer's parts as examples.
- Not done: the world view does not draw a trail or a body's temperature yet (the next part); heat between two bodies, a
  body of two boards, a thermistor's own lag, and the volume a trail lays are not modelled.

## D186 — The agent skill holds worlds, boards, and running in files beside its core (NEW, 2026-11-30)

**Decision.** The agent skill is a folder of four files. `SKILL.md` keeps what every task in a BaseHalf workspace needs,
as it was: whether a folder is a workspace, a card's badge, what the user selected, the sections it shares with the
launch instruction, an image or a sound an agent makes, a note's files and formats, and comments. In place of the
sections of the hardware it ends with "Worlds, boards, and machines", a short section that says what a world, a board,
and a world that runs are and links the file beside it that holds each in full: `worlds.md` the world file and its
command, `boards.md` the board file and its command, and `running.md` the run of a board, with logic of one's own, and
the run of a world. Each of the three begins with a title and a line that says what it covers, and holds its sections
as `SKILL.md` held them. The files are put together from the same sources as before. BaseHalf writes every file into
its own copy and removes a file that the skill no longer has, the repository publishes every file, and Install takes
over a folder in an agent's folder that holds BaseHalf's `SKILL.md` and the files it names, as an installer of skills
copies the published folder. Version 22 of the text. See
[agent skill](specs/agent-skill.md#the-files-of-the-hardware).

**Why.** Version 21 of `SKILL.md` was 101,845 bytes in 488 lines, under the 500 lines that its specification allows
only because each paragraph is one line. An agent that uses the skill reads `SKILL.md` whole, for a note as for a
circuit board, and the hardware was 87,545 bytes of it: "Worlds: 3D parts" 23,554, "Boards: circuit boards" 19,871,
"Running a board" with "Logic of your own" 31,567, and "Running a world" 12,554, beside 14,300 for everything else.
The hardware grows with each round of its engines, and two rounds add to it at this moment. A skill may hold files
beside its `SKILL.md`, which an agent opens when the body says what they hold and the task needs them. The owner
leaves the professional details to the author; this decision and its reasons are the author's.

**How the details were set.**
- **Three files, by the task.** Making a shape, laying out a board, and making a machine work are the three tasks of
  the hardware, and each file holds one. A world file is complete without a board, and a board without a world.
- **Running a board is in `running.md`**, beside the run of a world, and not in `boards.md`, where it was a part. A
  board is laid out from `boards.md` alone: its file, footprints, nets, rules, pours, check, and files for a factory
  and for KiCad need nothing of a run. A run needs all of "Running a board", whether the board runs alone or in a
  world, and the run of a world is made of the runs of its boards: its report holds each board's run report, its
  actuators are models of the board file beside the others, and their currents are their board's. A board laid out
  now reads 20,283 bytes of `boards.md` where it would read 51,849 with its run; a board that runs reads `boards.md`
  and `running.md`, 64,832 bytes, 12,983 more than with its run in `boards.md`: the run of a world and the line under
  the title of `running.md`. A machine reads the same either way.
- **The names** are the words of the cards and of the commands: `worlds.md`, `boards.md`, and `running.md`, in lower
  case beside `SKILL.md`, whose capitals mark the one file a skill must have.
- **Links name the files.** Each file is named by a Markdown link whose target is its name, `[worlds.md](worlds.md)`:
  an agent reads such a link as a file beside the one it reads, a test reads the same links to hold that every file
  named is there and every file there is named, and the install reads them to know a copy of the skill. A link inside
  code, as the link of a note that "The formats a note keeps" spells out, names nothing.
- **The text of the sections is where it was.** The sources of the sections stay as they are, since two rounds add
  lines to them now, and the files only put them together: an array boundary where "Running a board" begins, and that
  heading a level up, beside "Running a world", since it is no longer a part of "Boards". The one cross-reference that
  a reader of one file would take for a section of that file, "(see Boards)" in the worlds, now names `boards.md`. The
  line under each title names `SKILL.md` and the files beside it: where things are, not an order of reading (D36). The
  short section says that `worlds.md` and `boards.md` describe what the record of the selection holds for a world and a
  board, since the core's section on the record names neither.
- **The copy.** BaseHalf writes each file that is missing or holds other bytes, each through a temporary file of its
  own, the files beside `SKILL.md` first and `SKILL.md` last, so that `SKILL.md` never names a file that is not there
  yet; then it removes a file that this text does not have. Every file is compared, not `SKILL.md` alone, so that a copy
  whose `SKILL.md` is current and another file is not, after a write that stopped or two BaseHalfs of one version and
  two texts, is put right at the next start or focus; only a file that differs is written, so that an agent that
  watches the folder sees a change only where there is one. A file whose name begins with a dot is the system's, and a
  temporary file can be another BaseHalf's write that has not ended: both are left. The version is `SKILL.md`'s and
  decides for the whole copy: a copy whose `SKILL.md` states a higher version keeps every file it has, since a newer
  text may have files that this one does not know.
- **A copy in an agent's folder** is BaseHalf's when it holds its `SKILL.md`, which names `basehalf` and states a
  version, and nothing but files that this `SKILL.md` names, whatever its version: an installer of skills copies the
  published folder whole, four files, and an earlier release wrote one. The names that count are the ones the copy's
  own `SKILL.md` gives, since a copy of another version has other files. Remove Agent Skill deletes the named files
  before `SKILL.md`, so that a removal that stops halfway leaves the `SKILL.md` that names what is left.
- **`SKILL.md` stays under 20,000 bytes**, which its test holds beside the 500 lines: it is 15,825 bytes in 167 lines,
  and the bound leaves room for the core to grow, and none for the hardware to come back.

**Considered.**
- Four files, the run of a board apart from the run of a world: a board that runs would read about 12,500 bytes less,
  but a machine reads both, "Running a world" builds on "Running a board" in nearly every paragraph, and a fourth name
  is one more place to look.
- Running a board in `boards.md`: no heading moves and no boundary in the source, but every board laid out would read
  51,849 bytes, 31,564 of them its run.
- A skill of its own for each kind, each with its description: every agent session on the machine reads every
  description, and each skill would be two more links to install and to keep.
- Shorter text in place of files: the text is what agents who built products from it asked for, round after round.
- A source file for each file of the skill, with the text moved into it: the two rounds that add to those sources now
  would meet moved text.
- Recognizing a copy in an agent's folder by the names of this text's files: a copy of an earlier or a later text has
  other files, and the copy says its own.
- Writing every file whenever one differs: simpler, but a watching agent would see changes of files that did not
  change.

**Consequences.**
- Measured on 2026-11-30: `SKILL.md` 15,825 bytes in 167 lines, where version 21 was 101,845 in 488; `worlds.md`
  23,942 in 76, `boards.md` 20,283 in 62, and `running.md` 44,549 in 202. A task on a note or a canvas reads 15,825
  bytes of the skill where it read 101,845. The four files hold 2,754 bytes more than version 21: the short section,
  the titles with their lines, and the link in the worlds.
- The skill's version is 22 and the plugin's 22.0.0; `skills/basehalf/` holds the four files.
- Refines D83 and D157: BaseHalf's own copy and the published copy are the four files of the skill, where each was
  `SKILL.md` alone, and a copy in an agent's folder that Install takes over holds `SKILL.md` and the files it names.
  The links, the offer, the version rule, and what BaseHalf leaves alone are as they were.
- An agent reaches the files beside `SKILL.md` through the link to BaseHalf's copy, as files of the folder it read
  `SKILL.md` from. Whether Claude Code and Codex open the file a task needs, from the short section alone, is not
  recorded yet; criterion 8 of the specification is recorded once per release of the text.
- The rounds that add to the hardware merge into the same sources, and what they add goes to the file of its section.
  A word that a test held against the section of boards is now held against the section of the run of a board where it
  is a word of the run.

## D187 — A part runs while it has power at every moment of a run, controls latch, buttons may be closed at rest, and what a run left silent is said (NEW, 2026-11-30)

**Decision.** A microcontroller runs only while it has power, at every moment of a run: while its `VCC` reaches a high
and its `GND` a low and, where the currents are worked out, while its supply is 1.8 V or more. A board whose chip has no
power at the start runs, and its chip starts from its reset when the power comes; when it goes, the chip stops, its pins
let go, and it counts no time; when it comes back the chip starts from its reset again, its working memory 0. Logic, a
clock, a reset, and a part on the I2C bus follow their power the same way, and a motor driver drives, a step driver
steps, and a servo moves only while its supply pins have power. The report's `chip` has `powered`, the spans of power,
and `no power` is said before the run only where nothing on the board could ever give the part power, and at the end of
the run where its power never came. A world's control may latch (`"latch": true`): a press turns it over and it stays.
A button may be closed at rest (`"normally": "closed"`). A motor's winding has inductance (`henries`), and its current
follows each state of its board by the time constant of its way; the run says each actuator's steady speed with its
mean current and its supply's. A regulator, a motor driver, and a step driver are held to the most voltage of their
input (`inputVolts`), by default the AP2112's, the DRV8833's, and the A4988's absolute maxima. A run says what it left
silent: a bridge without power that its inputs tell to drive, a drive that slipped at a joint's end, how much of what it
watched it kept. A net that two resistors hold has the level of its voltage. A world run may give a board another
firmware by its object. A `diode` conducts one way on the 1N4001's curve. The specifications are
[running a board, "Power over time"](specs/board-running.md#power-over-time) and
[running a world](specs/world-running.md#actuators-on-a-board).

**Why.** The owner, 2026-11-30: "比如说用户设计了几个按钮：一个按钮对应电机运转，一个按钮对应灯光亮起，还有的按钮用来控制整个控制系统",
and "运行逻辑是跟着芯片走的，并不是我们预设了什么逻辑". These two passages are the owner's words in this decision; the design
and every reason below are the author's. A button that controls the whole system is a key that powers it, and the
firmware's logic follows the chip only if the chip follows its power: it starts from its reset when its power comes and
stops when it goes, as on the desk. An agent built a bench conveyor from the skill alone, with a key switch ENABLE on
its regulator's enable, and found that the run could not hold it: a board whose chip had no power at 0 never ran, though
its key closed at 0.1 s; a chip whose supply went on running at 0 V, invented events in its serial text, and restarted
its belt by itself when its key came back, where a real chip boots into IDLE; no control could start off and stay on,
and no button could be closed at rest. It also found what the run left silent or misleading: a driver without its motor
supply said nothing, a drive that slipped at its end left no entry, `watched` kept 200 of 39,896 changes without saying
so, a 6 V regulator fed 12 V and a driver above its rating were no finding, the first pulse of 62.5 ns of a 20 kHz wave
was counted at rest as a stall of 1.47 A, the current with the belt at full speed could only be worked out from two
averages, and the gate of its lamp's MOSFET was shown `unknown` while the lamp was lit. And it could not give a world
run another firmware without copying its board file, nor model a diode.

**How the details were set.**
- **1.8 V.** The least supply at which the data sheets run any grade of the three chips at any clock (the ATmega328P up
  to 4 MHz, the ATtiny85V, the ATmega2560V up to 2 MHz), which is also the lowest level of their brown-out detectors. A
  chip between 1.8 V and what its clock needs runs and is `low supply`, as before; below 1.8 V it does not run, and is
  not `low supply`. A brown-out level that the fuses choose is not read: a run takes the fuses as the chip's default.
- **A power-up is a reset.** A new chip from the firmware's first address, with its working memory, its registers, and
  its pins as after a reset, and its cycles counted from the moment of its power, so that its time and `millis()` begin
  at 0 there. Its memory is 0, where a real chip's holds what it held by chance, so that a run is the same however it is
  cut; the ATmega2560's EEPROM keeps what was written, as the chip's does. The start-up time of its fuses is not run, as
  it is not at the start of a run.
- **At one moment** a chip powers up once and down once at most: a chip whose supply holds it before it runs and not
  while it runs, behind a battery of much inside resistance, starts and stops at that moment and tries again at the next
  change, with no span of power. The state worked out between the two, with the chip as it was on a supply that went,
  lasted no time, and what it would have found or noted is not found: without this the trial's conveyor was `dim` and
  four times `unknown` at the moment its key went off.
- **What could give a part power** is sought with every switch closed or open as suits each level, a level coming from a
  supply, a regulator that could give, and the pins of a part that could have power, through every switch, weakly
  through what carries a level as a resistor does, and one way through a diode, never into a net that a supply's pin
  holds to the other level. It is more than a run may reach, so what is found before the run is only what no run could
  change, as before: a supply pin in no net, a regulator whose enable is tied to the ground. Closing every button, as the
  first form of this round did, held the trial's key off, since its OFF contact closed is what holds the enable low.
- **A control that latches** is the control's, not the button's: the board's part is a contact, and whether a person's
  press stays is the panel's. Its part starts not pressed; a press presses it or lets it go, and a release does nothing,
  in the runner's `press` and `release`, so the world view, which presses through the runner, needs nothing more. A
  board's own run presses a key for the press's `for`. `presses` says `held` for each press of a latching control.
- **A button closed at rest** is a field of the button, `normally`, since the contact is the part's: a stop button and
  a key's OFF contact are such. A sense says when the contact is closed, whatever `normally` says; a person's press opens
  it while it is held.
- **The winding.** A motor's current through a wave of 20 kHz is the wave's mean, not its pulses at rest, because its
  winding's inductance holds it; the plain way to say that is the inductance itself. Each state is linear, so a second
  solve with the motor's turning voltage raised by 1 mV gives the time constant of its way and the share of every part
  on it, and the run follows each winding's current from state to state, exactly, by its exponential; a state worked out
  again for another speed of its motor, with the same pieces, takes them from the last time. A way that opens ends the
  current at once: on the desk it flows on through the driver's diodes for less than a state. `henries` is the motor's
  ohms times 0.0005 unless given, a time constant of 0.5 ms, a round figure of small gear motors as the author knew
  them, read from no data sheet ([unresolved](specs/world-running.md#unresolved)). The highest currents and a part over
  its rating are taken at the moments of the run's own, with three figures, so a ripple below them moves no time; and
  the motor's speed follows the mean current of its winding since it was last followed. So the D182 conveyor, whose
  wave of 976 Hz coasts between its pulses, turns at some 166 of its 200 rpm, where each pulse counted at rest had it
  near 200.
- **`steady`** is the last stretch of 0.1 s or more in which an actuator's speed stayed within 1% of where the stretch
  began, with its mean speed, its own mean current, and each supply's: what "the current with the belt at full speed"
  is, read from the report.
- **Input ratings.** The defaults are the absolute maxima of the parts the models already took their figures from: the
  AP2112's 6.5 V, the DRV8833's 11.8 V (TI SLVSAR1E §6.1), and the A4988's 35 V. A part for a higher supply gives its
  own, from its data sheet's absolute maximum ratings: the trial's TPS70950 takes 32 V on IN (TI SBVS186H §6.1, p. 4)
  and its DRV8871 50 V on VM (TI SLVSCY9B §6.1, p. 3). The trial's own files, which give none, are now `over rating`
  at both until they give their parts' own: the defaults are those of smaller parts, and the message says to give
  `inputVolts` from the data sheet.
- **A net that two resistors hold** has the level of its voltage between its two holders where the currents are worked
  out: high from 0.6 of the way, low to 0.3, and `unknown` between, the ATmega's own thresholds of an input as a share
  of its supply. The trial's gate, 100 ohms from a pin against 100 kΩ to the ground, is high; and the levels follow the
  MOSFETs that the currents have conduct, once more at most.
- **Another firmware** is the request's `"firmware"`, by the board's object, as `"firmware"` is for `basehalf --board`:
  a variant of a machine, a probe or a mistake planted on purpose, needs no copy of its board file. It is read from the
  folder the command runs in, as the board's own `firmware` is from the board file's.
- **A diode** is plain in the solve at rest, since it is a curve as a light is: a law of the shape of the 1N4001's
  forward characteristic (DS28002 Fig. 2), its forward voltage at its rated current less 0.07 V for each tenfold less
  current, and the drop of its resistance. In the levels a high goes from its anode to its cathode and a low back. Its
  uses are a supply's polarity and a motor's flyback; the second carries nothing at rest, since the run ends a winding's
  current at once.
- **A compare after the bottom.** avr8js, counting several counts at once after an instruction of several cycles, took
  the compare of a timer in fast PWM before its bottom where both passed, so the output kept the bottom's level for a
  whole period: the trial's ramp, from a duty of one count of 800, drove its motor fully for whole periods at times,
  once for a millisecond, in which its winding's current rose to 1.31 A. The adapter gives the compare's level after
  such a count, on every chip, and the ramp's motor carries a few milliamperes at its start.
- **A regulator's note** says the spans in which its enable held it off where it gave for some of the run, and "From
  0 s it gives nothing" as before where it gave nothing from then on.
- **The board view** runs a board whose chip could have power, behind a key, whose chip starts when the key is pressed
  in the view; a board whose chip nothing could power shows "No power", as before.

**Considered.**
- The brown-out level of each chip's fuses, 2.7 V or 4.3 V: the fuses are not in the board file, and a chip on the desk
  without its brown-out detector runs down to its least supply.
- Memory left as it was through a power-down, or filled at random at a power-up: the first is no chip's, and the second
  makes two runs of one request differ.
- Keeping the old rule, a chip powered at the start or never, with a press of a key before the run: a key that turns
  the system off and on again could not be run, and that was the trial's case.
- A state shorter than some bound not counted at rest: a bound is a second figure beside the motor's, and is wrong for
  a wave at its edge; the inductance is the part's own.
- Solving the circuit in time within a state, with its capacitors and the winding's current through the diodes: the
  states would no longer be worked out once, and a run of a 20 kHz wave would take many times longer.
- `latch` as a model of the button: the same contact latches in one panel and not in another, and the world view
  presses controls, not buttons.
- Trying every combination of the switches for what could give power: exponential in the buttons of a keypad.

**Consequences.**
- The trial's conveyor, its files as its agent wrote them but for the key made a latching control, its OFF contact a
  button closed at rest, and its parts' `inputVolts`, run through the command for 7 s: the key on at 0.1 s, `0 BOOT` and
  `0 STATE IDLE`, `408 STATE RUN` after START at 0.5 s, the box at the far switch at 3.925 s and `3824 STATE DONE`, the
  key off at 5 s and on at 5.5 s, and `0 BOOT` and `0 STATE IDLE` again; `"powered": [[0.1, 5], [5.5, 7]]`, nothing
  found, exit 0. Its supply's most is 0.222 A, while the belt gathers speed, where this round's base said 1.49 A at the
  ramp's first pulse; its motor carries 0.0999 A at its full 59.6 rpm, and the supply 0.12 A then. With the key off at
  2 s while the belt runs, the belt coasts to a stop at 2.746 s and stands after the key is on again. The agent's
  variant of its firmware that does not stop at the far switch, given by `"firmware"`, runs the box into its end stop at
  231, where the belt slips until the jam stops it at 8.508 s and its motor stands at 8.653 s.
- Boards and worlds that ran before run as before, but for what this round changed: the currents and speeds of motors
  on a wave, which follow their windings (the D182 conveyor's motor draws 0.776 A at most where it drew 0.943 A, and
  turns at some 166 rpm where it turned near 200), a stall's current said as what the motor draws "up to", a regulator,
  a bridge, or a stepper above its new input rating, and a board whose chip had no power at the start, which now runs.
  The tests from before pass with those expectations changed and the lists of what there is.
- Speed, measured on 2026-11-30 in Node with other work on the machine (a load of 17 to 24): the D182 conveyor's world
  for 10 s takes 1.99 s, where this round's base took 1.88 s, the median of five; the trial's board with its belt on a
  20 kHz wave for 3 s takes 4.6 s, where the base took 3.93 s, of three, the winding's solve once for each state and its
  pieces. The board worker's bundle is 274,608 bytes and the world worker's 192,727.
- The skill says how a key powers a machine, on the supply's line or on a regulator's enable, that a board starts
  without power and runs when its power comes, the rule of a net's name, and the rest of this round; its version stays
  22.
- Not done: the world view draws a latching control darker only while the pointer holds it, not while it is on; an
  enable is held to no rating of its own (the trial's
  TPS70950 takes 7 V at most on EN, and its board pulls EN to 12 V through 100 kΩ, which the skill now says); the
  undervoltage lockout of a regulator or a driver (the DRV8871 stops below about 6.4 V) is not run; a winding's current
  through a flyback diode after its way opens, and the motors' figures, the winding's among them, from a data sheet.

## D188 — The router is held to the board's rules: it is asked the board's own distances, draws each net at its width, and what breaks a rule is drawn again or is a finding of its own (NEW, 2026-11-30)

**Decision.** The engine asks the router for the distances of the board's rules and nothing more, draws the nets in
turns by the widths they ask, the widest first and each turn with its width as the router's least, and holds every
trace and via the router gives to the rules before it is drawn, measured as the check measures copper. A net whose
copper breaks a rule is drawn again in a turn of its own, with each thing it broke a rule at given to the router larger
by what was missing and 0.01 mm more, three times at most; of a net that still breaks one, each of the router's ways
that breaks it is not drawn. Such a net, and a net the router found no path for, is a finding of a new kind, `routed`,
before the check's findings: which net, between which pins, where it was stopped, what its copper came too near, and
how much more room it needs, with what would make it. The router's store of what it worked out is emptied before each
turn. After the pours, a via of a carried net that lies in an island of the plane cut off from the rest of the net is
laid again in the plane. [Boards, "Drawing the copper"](specs/boards.md#drawing-the-copper) is the specification.

**Why.** An agent built the board of a conveyor's controller from the skill's text alone on 2026-11-30: 90 by 60 mm, an
ATmega328P in its TQFP of 32 pins, a motor driver, a regulator, eleven connectors, 29 nets, of which four ask 0.8 mm,
one 0.6, and one 0.3, ground carried by a plane of the bottom. About ten of its checks, each 12 to 58 s, refused copper
the router drew: traces 0.023 to 0.12 mm from other copper where the rules ask 0.15 or 0.2, and in one check traces
through the ground pads of its four-pad crystal of 3225 and through the pad of a capacitor. It gave up the crystal for an
HC-49 and its 2×3 header for six pads to test at; moving parts, turning them, and a wider board did not help, since an
agent cannot move a trace. The check was right to refuse the copper. The owner leaves the professional details to the
author; this decision and its reasons are the author's.

What each failure came from, found by building the agent's boards as the log of its checks had them (the first board
and the one of its fourth check as it saved them, those of lines 23 to 31 rebuilt from the places their reports gave,
each built to the vias and length its check had, and the probe of line 62), and by holding the router's routes to the
rules after each stage of the router:
- **The distances asked.** From D162 every distance was asked larger by what the widest net is wider than the least
  width, so that a trace the router drew narrower and the engine widened would keep its gap. With nets of 0.8 mm that
  asked 0.76 mm from every pad and every other copper, where the pins of the TQFP are 0.25 mm apart, those of the crystal
  0.5 and 0.8, and those of the header 1.04. The router cannot keep 0.76 mm there, so its own check of its routes held
  nearly every trace beside a pin for an error. Its repairs (three stages that move routes until its check passes) then
  could not tell the routes that were inside the board's real clearance from the others, gave up with some of them, and
  took most of the time: on the first board 45 s of its 56 s in the last repair alone, 6 s in another. Asked the board's
  own distances, the router's copper broke no rule on any of the twelve boards, in 1.4 to 4.5 s each. Every gap and every
  short of the log came from this.
- **The widths.** The router routes every net at the least width it is given and widens a net that asks for more only
  where it finds the room, down to the width of a pad it ends on. The engine then widened every narrower stretch to its
  net's width, which closes gaps: with the board's own distances and the widening, the twelve boards had 2 to 35 findings
  each. The larger distances of D162 were the guard against this, and they caused the failures above.
- **The pads, the vias, and what is done after.** The pads are given as the boxes around them, which hold every shape
  and turn, so copper that keeps its distance from the box keeps it from the pad: no failure came from them. Pads of
  other nets and pads of no net are kept clear of by the distance asked, vias by the same distance from pads and by
  `holeGap` from each other. The engine does nothing to the router's routes but cut them into stretches by side and
  width, drop repeated points, round every number to a millionth of a millimetre, and widen them: no smoothing, merging,
  or cut corners.
- **The same copper.** The router keeps what it worked out in a store for the whole process and takes it up again: the
  measured board had 17 vias and 259.959 mm after another board, where it has 20 and 256.587 alone. The command builds one
  board in a process, the window's worker many, and the tests run many boards in one; the copper the tests held of
  boards whose nets ask several widths was that of boards routed after others. No failure of the trial came from it,
  since each of its checks was a process of its own.
- **A via cut off.** With the copper of the new turns, the board of line 24 had a via beside a ground pad of the crystal
  in an island of the plane that traces of the bottom cut off, and its ground in two pieces; the fanout after the pours
  laid a via again only where the pour did not reach it at all.

**How the details were set.**
- **Turns by width, the widest first.** The router has one least width for all it draws, so a net is drawn no narrower
  than it asks only in a turn whose least width is its own. The widest nets are the fewest, carry the current, and need
  the most room; the narrow ones route around them, as boards are laid out by hand. A board of one width is one turn, as
  before, and its copper is the same, byte for byte. Each turn after the first costs the router's fixed work, about 0.4 s
  on the conveyor's board: four turns there take 2.7 s, where one turn took 1.4 to 4.5 s with copper that the widening
  broke. Routing the nets together and drawing again those whose widened copper breaks a rule was considered: the trial's
  boards needed it for their power nets nearly every time, and a wide net drawn alone among copper kept as it is has the
  least room.
- **The hold is the check's measure.** Each trace and via of a turn is held, with the check's shapes, distances, and
  tenth of a micrometre, against every pad of another net or of none, the copper kept from before and the fanout of a
  carried net, the other nets of the turn, the board's edge, and the holes without copper, and the hole of each via
  against every other drilled hole. A test draws 300 boards of copper at random and finds that copper the hold passes is
  copper of which the check finds nothing, and the other way round. It is measured with a grid of 2 mm, a few
  milliseconds for a turn of the conveyor's board.
- **Drawn again, three times, larger by what was missing.** Making larger what a net broke a rule at is the one thing
  the engine can tell the router about a place; what was missing and 0.01 mm more, added each time, makes the router keep
  more room there than it did. Three times is enough for what a router's rounding misses, and each time costs a turn.
  Of two nets of a turn that are too near each other, the one with the most broken rules is drawn again, the later in the
  file of two with as many, so that one of the two keeps its copper.
- **Leaving out a way, not the net.** A way of the router joins two pins of its net; the ways of a net that break
  nothing stay, so that what is missing is where the net could not be routed, and the finding names those two pins.
- **No second try for a net without a path.** The router says that it found no path after it moved the ways of the
  other nets to make room; alone among their copper kept as it is, the net has less room. A try alone of the trapped net
  of the tests took 18 s more and found none.
- **`routed`, before the check's findings, and only for a net that is not connected.** The check stays what it was, the
  judge that does not know how copper was drawn, and still says which pins are apart. The new finding says why and what
  to do, in numbers: the room that is missing at the place, the parts there, and, for a net that asks a width of its own,
  a smaller width. A net that a pour joins all the same has none. The card counts such a net once, as a net that is not
  connected. A net without a path is no longer said in the report's `routing`, which is now only for copper not drawn to
  the end.
- **The store emptied.** It is the router's own and holds nothing a file says; emptying it before each turn makes a
  turn's copper what its input gives, whatever the process routed before.
- **A cut-off via laid again.** Which islands of the plane are apart is what the check says of the carried net
  (`apart`), read from the copper of the carried nets and the pours, about 0.2 s on the conveyor's board. Where the
  largest piece of the net holds no island, as a pad alone, the plane is the island of the piece with the most pads. A
  via in an island apart is taken away for a new one in the plane, and stays where the plane has no place for one within
  the reach of its pad, so that `apart` still says where the plane is cut.

**Considered.**
- Larger distances only where wide nets run. The router takes one set of distances for all it draws.
- Giving the router the true shapes of round and turned pads, which it takes as circles and turned rectangles. It would
  have more room beside them, and every board with a round pad would have other copper; no failure came from the boxes.
  It is in the specification's list of what is unresolved.
- Leaving the widths as the router draws them, narrower at a pad than the net asks. A net's width is a rule of the board,
  which the check holds; a net that cannot reach a pad at its width is told so.
- Moving or cutting the router's traces after it drew them. The engine would be a second router, without the router's
  knowledge of the board; the router is asked again instead, with more room where it failed.

**Consequences.** Measured on 2026-11-30 on one machine that other tasks kept busy (a load of 6 to 22), each board in a
process of its own, as the command builds it:
- The conveyor's boards, as the log had them: the first board (line 19) had 13 findings, all of the router's copper,
  and took 58.3 s, and now has none and 48 vias where 59, in 9.0 s; the boards of lines 22 to 31 had 1 to 5 findings of
  the router's copper each and took 12 to 34 s, and now have none, in 4.7 to 5.9 s, but for the parts the agent had put on
  each other in three of them, which the check finds as before. The board the agent left was `ok` in 12.3 s and is `ok`
  in 6.0 s; with its crystal of four pads and its 2×3 header put back it had a short and a gap and took 35.5 s, and is
  `ok` in 7.7 s. The probe of line 62 is `ok` in 4.4 s where it had a gap.
- Of a check now, on the board the agent left: the routing 2.7 s in four turns, the pours 1.4 s each time they are made,
  twice where the fanout changed after them, the fanout 0.3 s, the check 0.2 s, and the hold a few milliseconds a turn.
- KiCad 10.0.7's check of the KiCad boards of the twelve boards, exported before and after: before, `clearance` on every
  board the check refused (91 on the first board, piece by piece, 1 to 6 on the others) and `shorting_items` on the two
  whose traces crossed pads; after, neither, and no other finding of the copper but one `starved_thermal` on two boards,
  a pad whose two spokes reach two islands of the pour of the top, which the board as left had before too.
- Every board of the earlier trials and of the tests that was `ok` is `ok`, with no finding. A board whose nets ask one
  width has the copper it had, byte for byte; a board whose nets ask several widths has other copper (the sensor of D175
  25 vias and 461.159 mm where 31 and 474.723). The trial board of D166 moved at random 16 times, with ground carried and
  with ground routed: 10 and 9 of 16 were `ok` before, the others for the router's vias at the fine pins of its socket,
  which D177 had left open, and all 32 are `ok`.
- The tests that held the copper of a board whose nets ask several widths hold the copper of its file alone.
- The skill says that the router's copper is held to the rules, so that a gap of a trace is no finding to chase, and what
  a finding of `routed` says and what to do.

## D189 — The world view shows a running world's heated bodies, draws its trails as they grow, and sends text to every serial port (NEW, 2026-11-30)

**Decision.** While a world runs in its view, each body of its boards is a row of the numbers of the run, before the
senses, with its temperature to a tenth of a degree and a flame while a heater of it was on since the worker last
looked. A world may name an object that shows a body, `"heats": [{ "object": "hotend", "body": "pcb.hotend" }]`, read
with its other fields; while the world runs the object is drawn from its own colour at the air's temperature toward the
colour of heat, `#ff4814`, which it reaches at the body's `most`. Each trail is drawn in the world as it grows: a tube
0.4 mm across, the bore of the common nozzle, never thinner than 2 pixels, lit as the bodies are, in the trail's new
`color` or else its object's. In each frame the worker tells what the trail's path kept for good since it last told,
at most 10,000 points, and the stretch being made after them; the view adds them to a buffer whose drawn range grows,
and the GPU finds the tube in a square for each piece. A trail stays after Stop, the next Run draws on after it, Escape
and the Reset of a joint a drive moves take it away, and a new start puts it back as it was at Run. Every serial port of
a board's microcontroller has its field from the start of the run, one line each until it sends.
[Running a world, "A run in the world view"](specs/world-running.md#a-run-in-the-world-view) and
["Heats"](specs/world-running.md#heats) are the specification.

**Why.** The owner, 2026-11-30: "再比如用户想造一台低成本的 3D 打印机，那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的"
and "让用户能看到系统在实际工作". These two passages are the owner's words in this decision; the design and every reason
below are the author's. After D184 and D185 a person who ran a printer's twin in its view saw its axes move and its
lights, and nothing of the two things a printer is for: its hot end and bed heating as the firmware holds them, and the
part it prints. The runner knew each body's temperature and each trail's path, and the view showed neither. And D184
gave a port of a chip other than its first a field only once it had sent, so a firmware that listens on a second port
before it says anything, as one that takes a display's commands, could not be reached.

**How the details were set.**
- **A body is a row of the run's one list.** D184 made one list for what a run says beyond its joints and lights, and
  said that heat would be rows of it. A body's row comes first: a printer is read by its temperatures first, and the
  rows of a world without bodies are as they were. Every body of the board is a row, a heated one and one that only
  cools, since both have a temperature the firmware reads.
- **A heater is on since the last look.** A heater that a firmware switches by a wave of a few hundred hertz is on and
  off within every frame, and its state at the moment of a look would flicker at random; a share of time would be a
  power to read, where a person asks whether it heats. So the board's run keeps how long a heater of each body carried
  a current, a sum beside the body's temperature in `basehalfBoardHeat.ts`, and a row's flame is that sum having grown
  since the look before. The flame keeps its room while it is out, so that the figure does not move each time a rule
  switches the heater.
- **The colour by `most`.** The object of a body is drawn from its own colour toward the colour of heat by the share of
  the way from the air to the body's `most`: `most` is the one figure of the file that says how hot is too hot, so the
  object is drawn in the colour of heat whole where the run finds `too hot`, and a person reads how near the limit a
  body is. A fixed scale of degrees would draw a bed at its 60 °C as cold as a hot end's block at 60 °C, and a scale by
  the hottest the run has come would draw every body that holds its temperature as hot as it gets. A body without `most`
  has nothing to be measured against: its object keeps its own colour, and a quiet line says to give it `most`. The
  colour is mixed before the light of the view shades it, so the object stays a lit solid, and it is the same under
  every theme, as the world's own colours are. Stop draws it in its own colour again, as it puts the lights out: a
  body's temperature is the run's, and the next Run starts it where the board file has it.
- **`heats` in the world, the body in the board.** As `lights` (D184): the board file says what heats a body, and the
  world says which of its objects is the body's shape. A body the board does not have is refused when the world is run,
  by the runner the command and the window share, as a light whose part is no light is; the reader of world files
  knows no board.
- **A tube of 0.4 mm.** A trail is the path of a point; what it lays is not modelled (D185), so its width in the view is
  a choice of the view's. The height of the layers was the other: a trail of one layer, a pen's, has none, and the first
  layer's height over the bed is not known. 0.4 mm is the bore of the common nozzle, and a tube of it at layers 0.2 mm
  apart stacks into a wall whose layers stand out of one another in the light, as a printed wall's do. Never thinner
  than 2 pixels: a long trail of a machine seen whole stays a line.
- **The trail's `color` is a field of the trail.** The object of a trail is the nozzle or the pen, and the colour of a
  brass nozzle is not the colour of the filament it lays; a pen's ink is not its barrel's. A trail without `color` is
  drawn in its object's colour, which serves a pen whose body is the colour of its ink.
- **Points kept for good.** The path keeps its points within 0.05 mm by the rule of Douglas and Peucker on pieces of
  4,096 points, and the last point kept of the stretch being made gives way to the next where the three lie on a line
  (D185). So the worker tells only the points that nothing changes after, each once, through a new method of the path,
  `grown`, which the runner gives as `trailGrown` beside `trail`, with nothing of the run changed; the stretch being made
  is told apart, and the window writes it after the points kept, in place of the stretch told before. 10,000 points of
  a trail at most in one frame: a window that the worker could not reach for a while gets the rest in the frames after,
  and no frame carries more than 160 KB of the points a trail kept.
- **The stretch as it stands, piece by piece.** The first measure in the window drew 40.7 pictures a second while a
  zigzag's trail grew, where the same world drew 47 without its trail: the worker worked the stretch being made out
  anew from its whole buffer of up to 4,096 points at each look, 4.3 ms a look of the zigzag in Node. From the last
  point it kept before where it stood at the last look, what came since is kept to the tolerance again: every point of
  its way is still within 0.05 mm of it, a straight way stays two points, and a look takes 0.35 ms. The window then drew
  48.2 pictures a second while the trail grew. What is kept for good is worked out as D185 has it.
- **A buffer whose drawn range grows.** The view keeps four numbers a point, x, y, z, and 1 where it begins a polyline,
  with room for 100,000 points kept, 4,096 of the stretch being made, and one after the last that begins a polyline, so
  that the last piece ends. A frame's points are written after the points kept, and the GPU takes again only the
  numbers from the first that changed: a trail of 100,000 points costs a frame what a short one does. The view draws the
  first 100,000 points since the trail was last taken away, the runner's own limit, and a quiet line says so when a
  trail comes to them, as the machine goes on.
- **A tube found where the eye's line meets it.** Each piece is one instance of a square that faces the eye and covers
  the piece as wide as the tube; the fragment finds where the eye's line, in a parallel view along the view's depth,
  meets the cylinder of the piece or the ball at either end, writes its depth there, and lights it by its normal. So a
  trail of 100,000 pieces is 400,000 corners, a corner of a path and the end of a polyline are round, and a body before
  the trail hides it as a body hides a body. A section cuts it where the eye meets it, without a fill.
- **After Stop, as the pose.** A trail is what the run made, and the world stands where the run left it: the trail stays.
  Run goes on from there, as the joints do, and the next run's trail is drawn after it, as a printed part stays on its
  bed when the printer is started again. It goes with what puts the run's pose back: Escape, which puts the world back as
  the file has it, the Reset of a joint a drive moves, and an error of the file, which forgets the joints' preview; a new
  start puts it back as it was at Run, as it puts back the joints a drive moves. A hand that drags a joint leaves it.
- **Every port from the start, one line each until it sends.** D184 set aside a field for every port from the start as
  four fields for an ATmega2560 of which most firmware uses one. A port whose field comes once it has sent cannot be
  sent the command its firmware waits for, so each port has its field from the start, in the order of the chip's ports,
  and a port that has sent nothing is one line, its label and its field side by side: four lines for an ATmega2560
  until its ports send.

**Considered.**
- A temperature written over the object in the world, as a label: it stands where the panel's row says it already,
  and covers the machine at every look; the colour shows which object is hot.
- A fixed scale of degrees, and a scale by the hottest the run has come, for the colour (above).
- A flame by the heater's state at the moment of a look, and a heater's share of time as a figure (above).
- The trail in its object's colour, with no field: a printed part in the colour of its brass nozzle.
- The height of the layers as the trail's width (above).
- Telling the window the whole path in each frame, or asking the runner for `trail()` and comparing: `trail()` copies the
  polyline being made at each call, 100,000 points for a spiral of one stretch, and the window would draw all of it
  again.
- A tube of triangles, eight sides and a ball at each point: some six million triangles for 100,000 points at each
  picture. And the lines of LineMaterial, as wide as the tube in the world: flat, unlit, and a wall of layers one flat
  band.
- A port chosen in one field of a board: a second way to the same port, where each port's text has its own entry.

**Consequences.**
- Measured on 2026-11-30 in a real window of 1440 by 900 points on a screen of 120 frames a second, under a load average
  of 13 to 24 from other worktrees' agents: a printer of an ATmega328P heating its hot end and its bed by a simple rule
  drew 7.7 pictures a second, a picture for each hundredth of the way its block's colour came, at most 0.006 s behind;
  printing a square of 20 mm in 24 layers, 45.8, at most 0.005 s behind; a nozzle filling a patch, its trail growing by
  some 3,200 points a second, 48.2 at 10,000 and at 60,000 points, and 48.4 at 100,000, where the same world with no
  trail drew 46.4 and 47.1; zoomed to 495%, 47.9. The screen drew its 120 frames a second throughout, the longest frame
  10.4 to 12.7 ms. [Running a world, "In the window"](specs/world-running.md#in-the-window) has the table.
- The board worker's bundle is 257,348 bytes, where it was 254,953; the world worker's 193,010, where it was 191,771;
  the bundle of three.js 560,469, where it was 560,341.
- A world file may have `heats`, and a trail `color`; a file with either was an error before, so the kept picture's
  format is 12, and such a file's picture is made again.
- The board's run keeps how long a heater of each body carried a current; the runner refuses a body its board does not
  have, and gives what a trail's path grew by from a point on. Its run of a world and the command's reports are as
  before, byte for byte.
- The smoke's suite `worlds` has a step that runs a printer whose firmware the Arduino command line built from the
  sketches of D185's tests: its hot end's temperature rises in the panel, its block is drawn hotter, and its trail grows
  to a square of two layers, which stays after Stop and goes with Escape.
- The skill says what a person sees of heat and trails in the view, that `heats` shows a body on an object and needs the
  body's `most`, a trail's `color`, and that every serial port has its field; the published copy follows it, and the
  version of its text is set at the merge.
- Not done here: what a trail lays, drawn by the width and the height of the filament; a body's temperature shown by its
  own range where it has no `most`; and a trail picked by a click.

## D190 — A trail is made on the object that moves under it, at any speed of its feed, several to an object, and a board is sent its lines one at a time after each answer (NEW, 2026-11-30)

**Decision.** A trail may be made `on` another object of the world, `{ "name": "print", "object": "hotend", "point": [0,
0, 0], "while": "e", "on": "bed" }`: its path is in that object's own coordinates, those its `at`, `rotate`, and `turn`
move, worked out again from the joints as the trail's own object is, so that a printer whose bed moves along `y` under
a nozzle that moves along `x` prints its square on the bed, and the world view draws it moving with the bed. An object
may make several trails, each by its `name`, which is its object's name where none is given. A stretch of a trail made
while a joint feeds goes from one forward move of the joint to the next, however long the time between them: the way
of the point between two forward moves is the trail where it is no longer than twice the way between the two forward
moves before them, or than twice the way between the two after them; a longer way, as a travel, ends the stretch, and so
does a move back. The path keeps the first and the last point of each part of its way that stays at one height for more
than 0.05 mm, so that a layer holds all of its length. A request's `serial` may send a `file` or `lines` a line at a
time, each at the moment the board sends the line feed of a line that begins with `after`, as `ok`, with a `wait` that
bounds the time a line waits for its answer; a wait that runs out is the finding `no answer`, and the report says what
was sent in `streamed`. In the world view, `Send File…` beside each port's field sends a file of the workspace so, after
each `ok`, and says under the field what was sent. The world's `picture` and `export` make the folder they write in, and
an answer that wrote nothing is `"ok": false`. A MOSFET that never conducted, whose gate is on a pin of the chip that
the firmware never made an output, has a note beside it in the report's currents.
[Running a world, "Trails"](specs/world-running.md#trails) and ["A run in the world
view"](specs/world-running.md#a-run-in-the-world-view), and [running a board, "A line at a time, as a host
sends"](specs/board-running.md#a-line-at-a-time-as-a-host-sends) are the specification.

**Why.** The owner, 2026-11-30: "那么 3D 打印机的全部零件都要能在我们这里运行起来，并且运行逻辑是跟着芯片走的". This passage is
the owner's words in this decision; the design and every reason below are the author's. In a trial the same day an
agent built a running low-cost 3D printer from the skill's text alone. Its firmware homed it, heated it, and printed,
each figure within a second or half a degree of the agent's own, and what it printed could not be read from the run.
Its bed moves under its nozzle, so its square, recorded in the world, was a line of 20 mm, and a trail made on the bed
was refused. Its extruder stepped every 16 ms, and D185's rule, that a pause of 10 ms ends a stretch, made the print
495 pieces of one point, of no length and in no layer. An object made one trail at most. And the rule that keeps the
path to 0.05 mm joined the last 7.3 mm of the second layer to the start of the lift after it in one slanted piece, so
that the layer of 80 mm read 72.7. Its job could only be a schedule of texts at fixed times, where a host sends a line
when the last is answered: a firmware that reads its port into a buffer of 64 bytes, as the Arduino core's serial port
does, loses what comes while it homes. The world's export into a folder that was not there answered `"ok": true` with
nothing written, and a MOSFET whose gate's pin the firmware never set was off with nothing said beside it, where the
specification promised a note.

**How the details were set.**
- **`on` names the object the trail is made on.** A world has no tree of objects: each object's placement is its own
  expressions of the joints. So the trail names the second object as it names its own, and the run takes the point
  where the world's placements put it, as before, and back through the `on` object's placement at the same joints. The
  path, its box, and its layers are then in the bed's coordinates, as the job's G-code has them, and the report gives
  `object` and `on` beside the trail. A trail made on its own object would stand still in it, and is an error of the
  file.
- **Drawn through the object's placement.** The view keeps a trail made on an object in that object's coordinates in
  its buffer, as the worker tells it, and the scene draws the buffer through the object's placement at the values the
  joints stand at in the view, as it poses the object's body: one matrix, set once a pose, so that 100,000 points move
  with the bed for nothing more than a trail in the world costs. After Stop the trail stays where the bed is, and moves
  with it when a slider moves the bed.
- **A name, its object's by default.** A world whose objects make a trail each keeps its reports: the report's key is
  the object's name where no `name` is given, as before. Of two trails of one object one at least has a `name` of its
  own, and two trails of one name are an error of the file at the second, which says how to name it.
- **The way between forward moves, not the time.** A firmware spreads the extruder's steps of a move evenly over it, as
  the rule of Bresenham does, so they come each after the same way of the point at any speed of the move: 0.323 mm of
  the nozzle's way in the trial's printer, whatever the feed rate. The way from a move's last step to the next move's
  first is no more than that of two steps where the two moves feed alike, and a travel is millimetres with no step of
  the feed. Twice the way between the forward moves before a piece takes the corners; the way after it takes a move that
  feeds more or less filament to the millimetre than the one before, and the second forward move of a stretch, which has
  nothing before it. A time between steps would have to be scaled by each move's speed and its share of filament, which
  the way already is. A stretch that ends wherever the point moves while the feed stands would end after each step,
  since the point moves between any two.
- **A piece waits for the one after it.** Whether the way between two forward moves is trail is known at the next
  forward move, and where the piece before does not measure it, at the one after: the run keeps the way since the last
  forward move, up to 4,096 of its points whole and then to the path's tolerance, which is all a trail could take of it,
  thinned again each time it has twice the points it kept; and it holds one piece back. What the window is told of the
  stretch being made leaves the way that waits out.
- **A move back ends a stretch.** Filament drawn back, a retraction, is not printed, and a travel follows it: the next
  stretch begins at the next forward move. A firmware that draws its feed back while it slows a move, as one that
  advances its pressure, ends a stretch at each such move; that is left open.
- **Heights kept before the tolerance.** Douglas and Peucker keep a point where the way leaves the line by more than
  0.05 mm, and a lift of 0.2 mm after 7.3 mm of a layer leaves it by less. The path now keeps the first and the last point
  of every part of its way that stays at one height, to a millionth of the world's unit, for more than 0.05 mm, before
  the rule thins the rest, also across its pieces of 4,096 points. A layer holds its length, and a way at one height is
  kept as before: the tests' printers of D185 and D189 report as they did.
- **A host's rule, at the moment of the answer.** A line goes when the board sends the line feed that ends a line
  beginning with `after`, inside the chip's run, as a host that answers at once: the milliseconds of a cable and a
  computer are not modelled, and a firmware is never sent more than it answered. `after` is a text of the request,
  since firmware answer in their own words; the view sends after `ok`, the answer of most firmware of printers. `wait`
  may be left out: a heat-up of minutes is answered when it ends, and a firmware that answers nothing is then a run
  that ends with its line `waiting`. Where it is given and runs out, no more is sent, and the finding names the line and
  how many were not sent. A line of nothing but spaces and tabs is not sent, since most firmware answers none. One port
  takes one such entry in a run: two would send their lines between each other's answers.
- **`streamed` says each line.** The first 200 lines, the length of every list of a report, each with its number in the
  file, when it was sent and when its answer came, and how many of its bytes the receiver took where it took fewer.
  So an agent reads where a job stopped, and how long each line took, without counting answers in the serial text.
- **`Send File…` beside the field.** The view opens the dialog of files at the world's folder, as the workbench picks a
  file elsewhere, reads the file, and gives its lines to the worker, which sends them as the command does; while they
  go the button is `Stop Sending`. Under the field, a line says how many lines were sent of how many and a second line
  the line that waits for its answer. In the window it widened the port's entry with each line of the file at first:
  it now takes the entry's width while the world runs, each of its lines cut at its end where the entry is narrower, and
  is whole after the run. Nothing of it is written or kept: what was sent is the run's.
- **The folder made, as the board's command makes its own.** The world's `picture` and `export` make the folder of
  `out` before they write, as `basehalf --board` does; each answer with `"written": null`, the five ways a request
  writes nothing, is `"ok": false`, as D175 has it for an answer with an `error`.
- **A note beside a gate that was never driven.** D187's note says what a gate that the levels hold high and the
  currents below its threshold does. A pin that the firmware never made an output drives nothing, so the levels hold its
  gate low, and nothing was said. Now a MOSFET that never conducted in the run, whose gate is on a pin of the chip, or
  reaches one through resistors, that was never an output, has a note that names the pin and the gate's voltage. A pin
  that drove low the whole run is the firmware's choice, as a fan kept off, and is said nothing of.
- **The trial's printer is a fixture.** Its files as its agent wrote them but for its trails, its firmware as the lines
  of its HEX file beside its source, and its job: the tests run what the trial ran. A firmware with a buffer of 64
  bytes that never sets its heaters' and fan's pins was built with the Arduino command line from a sketch of the tests,
  and is kept as the lines of its HEX file beside the sketch.

**Considered.**
- A trail in the world with the joints beside each point, for the reader of the report to carry into the bed's
  coordinates: every reader would work the placement out again, and the view would draw the line.
- A time between steps scaled by speed, and a stretch that ends wherever the point moves while the feed stands (above).
- A host that sends ahead while it counts the bytes the firmware's buffer still holds: it needs the size of that buffer,
  which the files do not say, and sending after each answer serves every firmware that answers.
- A wait counted from what the board last sent, as some hosts count it: a firmware that says it is busy while it heats
  would then wait without end. It is left open, as the time a cable and a computer take.
- A path typed in a field of the view: the dialog of files is how the workbench picks a file.

**Consequences.**
- The trial's printer, run by the command from the tests' fixture: its job sent a line at a time after each `ok` prints
  its square on its bed in two layers of 79.838 and 79.85 mm, from (100, 100) to (120, 120) at 0.2 and 0.4 mm, one
  polyline whose 159.888 mm hold the lift of 0.2 mm between them; homing took from 0.058 s to 3.294 s; the trail of its
  nozzle in the world is the line of 20 mm along `x` that the nozzle went along; and the agent's own trail, made while a
  condition held, keeps 80 mm in its second layer where the trial read 72.725. The firmware of 64 bytes takes the 23
  lines of its job sent so and answers each, and prints the same square; the same job sent at once is taken whole by its
  receiver, 384 bytes, of which the firmware answers 10 lines and prints nothing.
- Measured in Node, the trial's printer for 20 s of its run takes 6.02 s with its three trails and 5.90 s without, the
  median of five; the same lines sent at the times the first run sent them, with one trail of the nozzle in the world,
  take 5.86 s on this round and 5.86 s on its base, whose trail has a length of 0. In a real window the printer drew 51.6
  pictures a second while it printed, at most 0.005 s behind real time, the screen at its 120 frames a second.
  [Running a world, "Speed"](specs/world-running.md#speed) has the tables.
- The board worker's bundle is 297,864 bytes, where it was 289,383; the world worker's 195,288, where it was 193,968.
- A world file may have a trail's `on` and `name`, and several trails of an object; a file with any was an error before,
  so the kept picture's format is 13, and such a file's picture is made again.
- The board's runner sends lines to a port as a host, through `basehalfBoardSerialHost.ts`, and its report has
  `streamed`; the finding kinds have `no answer`, and the currents the note of a gate never driven. The window's worker
  takes a file's lines for a port and tells, in the frames that changed it, how many were sent, the line that waits, and
  that they ended. The tests' printers of D185 and D189 report their trails as before.
- The skill says each of these where it belongs: a trail's `on` and `name` and the rule of the feed in the run of a
  world, sending a job a line at a time in the run of a board and of a world, `Send File…` in the view, the export's
  folder, and the gate's note; the published copy follows it, and the version of its text is set at the merge.
- Not done here: a firmware's feed drawn back while it slows a move; the way of a stretch before the feed's first step;
  the time a cable and a computer take between an answer and the next line, and a wait counted from the board's last
  line; and a file sent from the view with another answer than `ok`, or with a bound of time.

## D192 — A board's run keeps up with a fast wave by working each of its edges out exactly, and follows no wave by its share of time (NEW, 2026-11-30)

**Decision.** A run works its circuit out at each change of it, as before, and takes what it worked out before wherever
working it out again gives the same, to the last bit: the levels of each set of what the drivers do, kept by that set;
a state of a board with a motor, worked out again at each change for the motor's new speed, solved by the kept steps of
the elimination of its structure on its pieces; its windings by that plan; and the most of each part kept in places laid
out once. The engine's chip makes a timer's count in place where no compare, no overflow, no top, and no bottom falls in
it and nothing was written to the timer's count or its clock, and leaves every other count and event to avr8js, one at
a step, at the place in its list that avr8js gives it. A world's expressions are parsed once. No wave is followed by its
share of time over a span: every edge is run. A request gives the same report as before, byte for byte.
[Running a board, "How a run keeps up"](specs/board-running.md#how-a-run-keeps-up) is the specification.

**Why.** The owner, 2026-11-30: "让用户能看到系统在实际工作". That passage is the owner's words in this decision; the
design and every reason below are the author's. A twin that lags behind the clock is not the system at work. The
trial's conveyor, whose firmware ramps its belt's motor by a wave of 20 kHz through a bridge, fell 0.893 s behind real
time in its view within 1.3 s of START and as much as 1.862 s in the 1.5 s after them, and its board ran 3 s in 4.61 s of the
machine's through the command, as D187 measured it. A profile of a second of its ramp in Node gave three quarters of
2.85 s to the circuit at each of the wave's 40,000 edges, each worked out from nothing: its levels, a new solve of its
currents with the joining of its nodes and its elimination, and what each part carried, where the wave only goes
between two states solved before but for the motor's speed. The largest part of the chip's own time was its timer
without a prescaler, whose count avr8js takes out of its list of events and puts back after every instruction.

**How the details were set.**
- **Exact, and no wave by its share of time.** Where an exact run cannot keep up, a wave much faster than the motor it
  drives, whose electrical time constant is 0.47 ms and its turning's 50 ms, could be followed by its share of time on
  over a span. An exact run keeps up: the conveyor's board runs its 3 s in 1.78 s, its world its 7 s in 3.14 s, and in
  the window the conveyor stays within 0.030 s of real time while it ramps; a printer's ATmega2560 heats and prints at
  4.6 times real time. So no wave is averaged. A wave followed by its share would change what the report says of the
  board: the most current of each part on the motor's way and of the supply, which ripple with the wave, and when; the
  `changes` of a watched net and the count of a light's flashes; a part over its rating at the peak of a pulse; and
  what a firmware that reads a pin while the wave runs reads. A run that
  chose between the two by how fast the machine is would give two reports for one request on two machines, and a report
  is to be the same wherever it runs.
- **Taken only where it is what working it out gives.** Each thing that a step takes from what is kept is a function of
  what it is kept by, and of nothing else: the levels of a set of what the drivers do (each pin of the chip, each output
  of the other parts, each button, the MOSFETs that conduct by the currents), kept for 10,000 sets; the steps of an
  elimination, which do the same arithmetic in the same order on the new right side, so the answer is the one a new
  elimination gives, bit for bit, taken only where the elements have the structure the steps were made for; the windings
  of a state, which D187 keeps by the state and the pieces of its solve, taken by the plan of the solve, a key that
  names one state on one set of pieces, and kept by the plan only where D187 keeps them, so that beyond D187's 100,000
  they are worked out as before. The values that follow time are compared as numbers, as `${value}` writes them: 0
  and -0 alike, and NaN as NaN.
- **The chip's pins by what it said.** The chip tells each change of a pin as it happens, so a step reads again only the
  pins it said, and every pin where it said nothing or is new.
- **The counts in place, in avr8js's own list.** The first try kept each timer's count beside the list, ordered among
  its events by when each was put there; on the printer's ATmega2560, whose six timers count every 64 cycles, finding
  the earliest of them at each step cost more than avr8js's own list, and the printer ran at 3.5 times real time where
  the same runner with avr8js's steps ran at 3.7. Kept in the list, the step takes the first event as avr8js does, and a
  count in place is the same event put back where avr8js puts the new one, before the first event of its cycle or later.
  The adapter's two fixes of the timers (D183, D187) act only after a count that passed the bottom in fast PWM, which is
  never made in place; the mark of a write to the count that one of them keeps is cleared by the next count, and a
  write makes that count avr8js's own.
- **Held to avr8js by a test of its own.** The engine is built from its own sources by esbuild, outside the tests of
  the platform, so its test bundles the chip twice in memory, as the engine is built and with avr8js's own steps in the
  place of the counts in place, and holds every event and its cycle of one to the other on firmware that the Arduino
  command line built for every timer in every mode of both chips, and on the trial's conveyor. A count planted to pass
  a top, a bottom, or a third compare, and a list that puts an event after those of its cycle, each fail it.
- **Expressions parsed once.** A run of a world works its senses out again at each move of a joint, and a sense of the
  conveyor at each of the wave's edges. An expression is parsed once into steps that work it out in the order the
  evaluator worked it out while parsing, with the same errors; a text that does not parse is left to the evaluator,
  which says where it goes wrong.
- **What a step of the record keeps.** The most of each part and pin is kept in places laid out once for each structure
  of a state, with the figures it is held to, and its object kept by reference, so a record at each edge writes numbers
  in place.

**Considered.**
- A wave followed by its share of time on over a span (above).
- Each timer's count kept beside the list of events (above).
- A timer counted only at its next compare, overflow, top, or bottom, the counts between it left out: avr8js takes one
  event at a step, and the count of a timer without a prescaler is due at every step, so it makes another event due at
  that step wait for the next; leaving it out would bring that event, and the interrupt it raises, an instruction early.
- A state's answer as its answer at one speed and the speed times a second answer, as equations that are linear in it
  allow: one multiplication for each node in place of the steps, but its last bits are not those of the elimination,
  and a voltage kept to a thousand-millionth of a volt would at times round the other way, which a report says.
- A lean way through the currents for a state worked again only for its motor's speed, without the maps and texts a
  state is built of: some 30 to 40% of the circuit's time at each edge, but a rewrite of the code of the currents that
  two other rounds change at the same time (D190, D191).

**Consequences.**
- Measured on 2026-11-30 on one machine while other worktrees' agents kept it busy (a load of 11 to 30), in Node,
  against this round's base, the median of three: the trial's conveyor board through the command, 3 s in 1.78 s of the
  machine's where it took 4.61 s, 1.69 times as fast as real time; its world through the command, 7 s in 3.14 s where
  they took 6.79 s, 2.23 times; the same world through its runner as the window's worker runs it, 3 s in 1.52 s where
  they took 4.41 s, its ramp at 1.08 times real time and its belt at full speed at 3.2; a trial's printer heating and
  printing, 330 s in 71.7 s where they took 93.6 s, 4.60 times, and its print alone 4.82 times. In a real window
  the conveyor was at most 0.030 s behind real time in its first 1.3 s after START and 0.026 s over 2.6 s, drawing 41.5
  and 46.0 pictures a second, where at the base it fell 0.893 s behind and then as much as 1.862 s. [Running a
  board](specs/board-running.md#how-a-run-keeps-up) has the table and the profiles, and [running a world, "In the
  window"](specs/world-running.md#in-the-window) the window's.
- Every report is the same, byte for byte: the 361 runs of the commands that the tests of boards and worlds make, the
  seven requests of the trial's conveyor, and the printer's report after 330 s, on this round's base and on its code.
- The engine's bundle is 3,398,129 bytes, where it was 3,396,705; the board worker's 297,621, where it was 289,383; the
  world worker's 195,395, where it was 193,968.
- `npm run basehalf:test-board-steps` (`extensions/basehalf/test.boardSteps.mts`) is the test of the chip's steps, and
  the smoke runs it first; the firmware of every timer in every mode is kept as the lines of its HEX files beside its
  source. The solve by plans and the expressions have unit tests.
- The skill says that every edge of a wave is run, how fast a board that drives a motor by one and a printer run, and
  that the view keeps up with such a wave; the published copy follows it, and its version stays 22.
- Not done here: the ramp of the conveyor runs at about 1.08 times real time in Node on a busy machine, ahead of real
  time but not by half again, and in the window within 0.03 s; a board with several waves of 20 kHz, or one much
  faster, may fall behind again, and then the lean way through the currents above is the next step, and a wave by its
  share of time only with tests that bound what it changes.

## D191 — A route the router refuses is refused alone, footprints keep the pitch of their outlines, and a run holds the copper of each net to its current and a MOSFET to its heat (NEW, 2026-11-30)

**Decision.** Four changes, each where an agent's board was wrong or unheld:
- A route the router refuses, before it routes (its precheck) or while it routes, is refused alone. The engine reads
  each refused route and its two pads from what the router says, leaves out a net of two pads, or of a net of more pads
  the pad with less room around it (and the other pad of the route instead where the router then refuses a route from
  it), and asks the router again; every other net is drawn. Each is a finding of `routed` in D188's words with the
  route's two pins by their parts' names, at the pad left out. No message holds a name of the router's own: its names
  of pads are written as pins, of holes by their names.
- Every family of the footprint library whose pads lie at a pitch was held against its standard outline. `to220` has
  its leads 2.54 mm apart in holes of 1.1, where the library had 2.6 and 1.0, and `ssop14` to `ssop28` the pads of
  JEDEC MO-150 at 0.65, where the library had a SOIC's 1.27. A footprint by name whose pads of two pins meet is refused
  in words that name the two pins: `lcc`, `lga14`, and `smdpads3` at their plain sizes.
- A run holds the copper of each net to the most current a pin of it carries: the width the curves of IPC-2221 give
  for an outer layer, the board's `copper` (0.035 mm unless given), and its `rise` (10 °C unless given), against the
  net's `width`, or, for a net with a pour at a pin whose current needs more than its least copper, the narrowest
  cross-section of the built board's copper within 5 mm of the pin. Copper too narrow is `over rating` once for the
  net, at the pin where it is narrowest for its current, with the width it needs.
- A MOSFET's heat is its current squared times its `ohms` in each state and, where a wave switches it, half the
  voltage it switches times its current times its `switching`, twice each period, at the rate of the wave. Its
  junction is at the run's `ambient` and its heat times its package's resistance to the air (D168's table, or its
  `watts`), held to its `junction` (150 °C unless given) as `over rating`, and the report gives each MOSFET's `watts`
  and `junction`.

[Boards, "Drawing the copper"](specs/boards.md#drawing-the-copper) and ["Leads on a pitch"](specs/boards.md#leads-on-a-pitch),
and [running a board, "A MOSFET's heat"](specs/board-running.md#a-mosfets-heat) and ["The copper of a net and its
current"](specs/board-running.md#the-copper-of-a-net-and-its-current) are the specification.

**Why.** An agent built the board of a low-cost printer from the skill's text alone on 2026-11-30: 120 by 90 mm, an
ATmega2560 in its TQFP of 100 pins, four A4988 carriers, a hot end of 40 W and a bed of 120 W on 12 V, each switched to
ground by an IRLB8721 in a TO-220, a fan by an AO3400A, a regulator to 5 V, 58 nets, ground carried by the bottom's
plane. Four things went wrong or went unsaid:
- With its net `E_DIR` on `PK7`, a check of 26.1 s drew no copper at all: 55 findings of `connected`, and the only
  sign of why was `routing`, in the router's own names of pads: "Static reachability precheck failed: 1 route(s) have
  no legal path under the current reservation and start-region rules E_DIR (pad_81->pad_175)". The agent moved the
  net to `PA1`. The router holds each route to what the copper around its two ends leaves it before it routes, and
  stops with that sentence, naming five routes at most and how many more; D188 read only the router's sentence of a
  net without a path while it routes, and a precheck's sentence left the board without copper. `PK7` is pad 82 of the
  TQFP, between pad 81, of ground, and pad 83, `PK6`. The router ran eight times: its turn of 0.25 mm drew `E_DIR`
  with 35 other nets, its copper broke a rule then and when it was drawn again twice, the third time it was drawn
  again the precheck refused it, and all of the copper was dropped.
- Its TO-220s had their pads 2.6 mm apart, where the leads of a TO-220 are 2.54 apart. The library sets the pitch of
  `to220` from `w`, the width of the body it prints (0.4 of `w` over the gaps between the pins, at least 2.5), and
  reads `p` and passes over it, so its default body of 13 mm gives 2.6 and nothing the file could say gave 2.54.
- Nothing held its copper to its current: the bed's 9.9 A and the 13.3 A of ground at the supply's connector ran
  through traces of 1.5 mm and the spokes of a plane.
- Nothing said its MOSFETs' heat: the bed's IRLB8721 turns about 0.86 W into heat in a TO-220 without a heat sink.

The owner leaves the professional details to the author; this decision and its reasons are the author's.

**How the details were set.**
- **Leaving out the route.** The router draws nothing when it refuses a route, so the engine has to ask it again
  without it. A route of a net of two pads is the net. Of a net of more pads only one route is refused, so one pad is
  left out and the rest of the net is drawn, which keeps the copper of every pin that has room and says the one that
  has none. The router refuses a route where the copper around one end leaves it no way out, so the end with less room
  is taken first: the pad whose nearest pad of another net or of none is nearer, by the gap between the boxes around
  them. Where the router then refuses a route from the route's other pad, that pad is the one it cannot reach, and the
  two change places. On the printer's board `E_DIR` is a net of two pads, so the net is left out, and with it left
  out its turn has nothing more to draw.
- **What the router says.** Its sentence is read for each route it names, by the name of the route's connection (the
  net's name, or the net's name and `_mst` and a number for a route of a net of more pads) and its two pads, which the
  engine names `pad_` and their place in the layout. A sentence of a route without its pads takes them from the routes
  the router made of the nets, which it keeps in a field of its own. Every other sentence of a router that gives up is
  said in `routing` as before, with each of the engine's names of a pad written as its pin.
- **The pitches.** Each family with leads in a row was held against its outline, at its plain name and at the counts
  of the table of standard patterns: JEDEC's outlines and the makers' drawings as the author knows them, and the
  footprints of an open library of the outlines, read on the machine and not kept. Changed: `to220` (by `w12.7mm` and
  `id1.1mm`, the body of 12.7 mm giving 2.54) and `ssop14` to `ssop28` (MO-150, pads of 1.9 by 0.4 on rows 7.0 apart,
  the same at each count, within 0.2 mm of Microchip's land pattern of its SS package). Kept: every other family, each
  the pitch of its outline, in a table of the specification. Not verified, since their makers differ:
  `potentiometer`, `rj45`, `smdpushbutton`, `smdslideswitch`. `ssop8` keeps the library's 1.27: the one SSOP of 8 pins
  at that pitch was read, and no pads were held against it.
- **Pads that meet.** A footprint whose pads of two pins overlap or touch joins two nets in copper, and the check does
  not hold two pads of one footprint against each other, so the engine refuses the name, as it refuses one the library
  does not have. At their plain sizes the library's `lcc` lays pads 0.6 mm wide at a pitch of 0.5, its `lga14` lays the
  corner pads of two sides on each other, and `smdpads` lays pads 1 mm wide at a pitch of 1.
- **IPC-2221's curves.** Its chart of the current a conductor carries against its cross-section for a rise in its
  temperature is the rule boards are laid out by, and its curves are known by one equation, I = k × ΔT^0.44 ×
  A^0.725, A in square mils, k 0.048 for an outer layer and 0.024 for an inner one. A board of BaseHalf has two layers,
  both outer. IPC's own document was not read. IPC-2152, which replaced the chart in 2009, was not taken: its curves
  depend on the board's thickness, the planes in it, and the copper around a trace, which a board file does not say.
- **The defaults.** `copper` 0.035 mm, the 1 oz a factory makes a board with unless 2 oz is ordered; `rise` 10 °C, the
  rise boards are commonly laid out for. Then 0.875 A needs 0.25 mm, 1 A 0.30, 3.33 A 1.58, and 10 A 7.19.
- **The current at a pin.** At each state of the run, the current each pin of a part with a model puts into its net or
  takes from it. The most of a net's pins is the most its copper carries next to a pin, so a net is held once, at the
  pin where its copper is narrowest for its current, with the other pins that are measured and too narrow in the same
  finding. A net without a pour is as wide as its `width` at every pin: D188 draws every trace of a net at its width.
- **The copper of a net with a pour.** A pour carries current beside the traces as far as its copper lies there, so a
  pin whose current needs more than the narrower of the net's `width` and its pours' `width` is measured on the copper
  the check holds: the cut of least length that parts the pin's pads from the net's other pads and from the copper
  beyond 5 mm of them, on a grid of 0.05 mm, both sides joined at vias and at the holes of pads, each step to its eight
  neighbours weighed so that a cut's cost is its length, exactly along the grid and at 45 degrees, as the router draws,
  and up to 8.2% more at the angles between, less up to a step at the copper's edges; worked out as a flow of most
  value. Within 5 mm a pin's current is still in the copper beside it, as at the neck of a pad between pins of other
  nets; beyond, the current of a pin of many spreads over the net. The run builds the board for it, once, at the first
  such pin, in the command; a world's run does not, and says that such pins were not measured.
- **A MOSFET's heat.** Its conduction in a state, and the energy of its switches counted at each turn-on, which ends a
  period of its wave. A state's heat is held as if it lasted, at the rate of the wave as if it conducted all of the
  period: a junction follows the mean of a wave much faster than itself, and a state that lasts heats it the most. Its
  `switching` is 0.1 µs unless given, the order of a small logic-level MOSFET's drain switched from a pin through some
  100 ohms, for which no data sheet was read. Its `junction` is 150 °C unless given, the most of the common silicon
  MOSFETs' data sheets; the IRLB8721 is rated for 175. Its package's resistance to the air is D168's table (`to220` 62.5 °C/W,
  `sot23` 330, `dpak` 80, `d2pak` 50, `sot223` 100, `sot89` 160), or, with `watts`, the most power its data sheet lets
  it take with 25 °C around it, which makes the resistance `junction` less 25 over `watts`.

**Considered.**
- Leaving out the whole net of a refused route of a net of more pads, as D188 did for a net without a path. Its other
  pins would have no copper where they have room, and the finding would not say which pin had none.
- Asking the router again with the same route. Its precheck proves that no path keeps its rules; the same rules give
  the same answer.
- IPC-2152's curves, above. Measuring every net on the drawn copper: a net without a pour is as wide as its `width`,
  and every run would build its board, which takes the routing's time.
- A junction that warms over time by its package's transient resistance: the curve is in each data sheet and not in a
  file, and the steady state errs toward a hotter junction, which a design keeps within anyway.
- Giving `to220` its pitch by its `p` piece, which the library passes over.

**Consequences.** Measured on 2026-11-30 on one machine that other sessions kept busy:
- The printer's board with `E_DIR` on `PK7`: before, no copper, 55 findings of `connected`, and the router's sentence
  in `routing`, in 26.1 s; now 54 vias and 1968.987 mm of copper, `E_DIR` a finding of `routed` between `U1.PK7` and
  `UE.DIR` at [25.65, 15.11], and a finding of `connected` of ground, whose pad 81 of `U1` the copper drawn leaves in an
  island of the bottom's plane that its traces cut off, in 30.0 to 31.8 s, and no name of the router's own anywhere.
- The board as its agent left it, `E_DIR` on `PA1` and its TO-220s now at 2.54 with holes of 1.1: `ok`, 54 vias and
  2014.325 mm of copper, in 18.6 to 19.0 s (its agent's last check of it was `ok` in 18 s).
- A run of it for 0.05 s whose firmware switches both heaters on, in 19.6 to 20.4 s, of which the build is 18.9 s
  (11.4 s routing) and the six measures of copper 1.3 s (14 to 728 ms each): `HE_SW` at `QHE.D` carries 3.33 A, which
  needs 1.58 mm, on traces of 1.2; `V12` at `J1.V12` 3.35 A, which needs 1.59, on 1.5; the bed's 9.93 A needs 7.12 mm,
  where `BED_SW` has 1.47 at `JBED.2` and `QBED.D` (its pour of the top in two islands, its trace of the bottom
  between them), `VBED` 4.52 at `JBED.1` and `J1.VBED`, and ground 3.03 at `QBED.S`, the spokes of the plane, and 9.79
  at `J1.GND` for 13.3 A, which needs 10.6; and its regulator's input as before. `QBED` turns 0.858 W into heat, its
  junction at 78.6 °C, and `QHE` 0.0962 W at 31 °C: by hand 12 / 1.2087 = 9.928 A, 9.928² × 0.0087 = 0.858 W, and
  25 + 0.858 × 62.5 = 78.6 °C.
- KiCad 10.0.7's check of the KiCad board of the board as left, as BaseHalf writes it now and as the trial wrote it:
  the same findings in each, 113 and 112 of `hole_clearance`, one of `clearance` between the pours of `BED_SW` and
  ground at 0.499999 mm, 9 of `silk_overlap`, and no unconnected item. The `hole_clearance` are vias' holes 0.36 to
  0.49 mm from copper of other nets: the KiCad board's `min_hole_clearance` is the board's `edge`, 0.5 on this board,
  and KiCad holds every hole to it, where BaseHalf holds `edge` against holes without copper and a via by its pad.
  That is as it was before this decision and is left open. With `E_DIR` on `PK7`, two unconnected items, the net and
  the island.
- The boards of the earlier trials (the blinkers, the bar, the night lights, the sensor, and the conveyor) are `ok`
  with the copper they had (the sensor 25 vias and 461.159 mm, the conveyor 23 and 703.811 mm), and their runs have no
  finding of this decision: no net of theirs carries more than its width, and the conveyor's AO3400A carries no current
  in them.
- The tests' boards whose nets carried more than their width were given the width: the conveyor of the world tests
  (0.78 A on 0.2 mm, which needs 0.212) and of the window's worker (0.83 A) 0.3 mm; the printer of the trail tests,
  its drivers' 2 A, 0.8 mm; the hot ends of the trail tests and of the tests of heat, their 3.3 A, 1.6 and 2 mm, and
  their MOSFET of 0.05 ohms in a TO-220, where in a SOT-23 its 0.54 W put its junction at 203 °C; and the smoke's
  conveyor, 0.3 mm, and its printer, both of whose heaters are on together: the supply's 15.3 A, 13 mm, the bed's
  9.93 A, 7.2, the hot end's 1.6, and its two MOSFETs of 0.0087 ohms in TO-220s. The boards of the tests of currents
  that carry 1 A on 0.2 mm have that finding.
- The board worker's bundle is 303,960 bytes, where it was 289,383; the engine's bundle is 3,400,920 bytes and the
  world worker's 194,470 after it.
- A board file may have `copper` and `rise` in its `rules`, and a `mosfet` its `switching`, `junction`, and `watts`; a
  file with any of them was an error before.
- The skill says the rules of the copper, the pitch of the names with leads and the names refused, what a refused
  route is and what to do, the copper of each net against its current, and a MOSFET's heat with the bed's figures; the
  published copy follows it at version 22.
- Not done here: the copper of a net with a pour in a world's run, which builds no board; a check of a via's barrel and
  a pad's hole against their current; IPC's own documents and the IRLB8721's data sheet, which were not read here: its
  0.0087 ohms are the trial's figure and its 175 °C the author's knowledge of the part, and a MOSFET's on-resistance is
  higher with its gate at the board's 5 V than at the 10 V such a figure is commonly given for.

## D193 — A world runs under physics: rigid bodies with mass that gravity pulls, that touch, slide, and are carried, moved by actuators under load, and sensed by touch and by sensors (NEW, 2026-11-30)

**Decision.** Every world runs under rigid-body physics, with Rapier (`@dimforge/rapier3d-deterministic-compat` 0.20.0,
Apache-2.0) behind one module of BaseHalf's and in a bundle of its own. Its objects are bodies by their roles: fixed
where no joint moves them, moved by their joints, `"moves": "free"`, `"moves": "placed"`, or `"collides": false`; with
mass from `mass`, `density`, or water's, friction and bounce, and a belt as a fixed `surface` that a joint moves. Gravity
pulls, 9810 mm/s² down unless the file says. A slide or a hinge of each joint is found from the placements, and its ends
hold by force. A DC motor turns by the torque of its current against its friction and its load, a stepper is pulled to
its steps up to its torque at its speed and loses steps four full steps at a time beyond it, a servo turns by its own
loop, each with its rotor's inertia through its transmission; what holds one is said: an end, a body, or its load. Senses
read the bodies: `touch`, `accelerometer`, `gyroscope`, `distance`, and `force`, with `every`, `delay`, `noise`, and
`bias`. The physics steps a millisecond at a time, and the same files and request give the same report, byte for byte.
The report has free bodies' paths in `objects`, the bodies that met in `contacts`, and what the run made of the files in
`notes`; the world view draws each moving body where the physics has it. [World physics](specs/world-physics.md) is the
specification, with what changes in [running a world](specs/world-running.md).

**Why.** The owner approved the engine, 2026-11-30: "Yes, use Rapier", and on the old tests: "不用管旧的测试数据，直接删掉就行。我们重要的是把这个引擎做好，而不是为了兼容那些旧数据". The rest
of this decision and its reasons are the author's:
- A world that ran moved its parts where their placements put them at the joints' values, and a joint was stopped at
  its ends by a rule and slipped by another (`slips`): a parcel on a belt was a joint of the belt's motor. Nothing had
  mass, nothing fell or was carried, and a motor was unloaded until an end. A machine's behaviour that comes from its
  mechanics, a carriage too heavy for its motor, a part that slides off a pusher, a heavy gantry that falls when its
  motor lets go, could not be found.
- So physics is how every world runs, with no switch to turn it on, and the rules it does better are gone: a part
  slips where friction cannot hold it, a joint stops at its ends by their force, a motor stalls by what holds it.
  `slips` is no field of a drive; there is no reader of the old form.
- Rapier because it is open under Apache-2.0, runs in Node and in a worker as WebAssembly with no download, has a build
  that computes alike on every machine, and gives contacts, joints, and motors.

**What it is made of.**
- Inside the solver everything is SI, a length unit of a metre; the files stay in millimetres and degrees. Every body
  starts unturned at the solver's origin, its pose its move from the start. A moving body touches by its convex hull,
  by convex pieces where its solid fills less than 0.8 of the hull, and as a sphere, a box, or a cylinder where it is one
  step of one; a fixed body by its triangles. Rapier's contacts are at 300 Hz, its prediction distance 2 mm, with the
  internal edges of meshes fixed.
- A belt's friction is the run's: toward the surface's speed through the patch's mass at its point and its turn, up to
  the friction times the force, and its load goes onto its motor. The rollers its own motor turns touch it nowhere.
- Objects that share space at the start touch each other nowhere in the run, which a note says, as a screw in its nut.
- A slide's joint is anchored at its body's centre of mass, where a heavy body on an anchor aside crept along its axis.
- A stepper is damped critically for its rotor and its load, and its spring holds the place its steps were told at the
  mean of the substeps' starts, (n − 1) / 2n of the step, so that its rotor follows them neither ahead nor behind. With
  its coils off its detent torque holds it, a twentieth of its holding torque unless given; when they hold again, they
  hold it at the nearest place of their phase. A joint a stepper drives is sensed where its steps tell it, at the very
  step, as a switch at an axis's end is.
- A DC motor is driven against what holds it where its torque passes its friction by a tenth of its stall torque, so a
  ramp's first pulses are no stall.
- The run's steps are on a grid of milliseconds however it is advanced: a time within a nanosecond of a step's end is
  its end. The window's run, advanced in slices of real time, skipped a step where a caller's arithmetic fell short of a
  step's end, which a motor then made up as a step of six to ten milliseconds' current.
- A joint that no actuator drives, pressed against its end, rings by micrometres, which the report does not count as
  moves until it comes back 0.02 of its unit. A trail's feed goes by a stepper's steps; a layer is told by its height to
  a hundredth of a millimetre, and a stretch breaks where its ways differ by more than 10 micrometres, so the rotors'
  ringing breaks none.

**Measured.** In Node on the developer's machine: 36 free boxes falling into a box, 5 s of the world in 1.45 s after 0.31 s of building,
0.27 ms a step of a millisecond for 20 s of it; the sorter of its test, a firmware at 16 MHz and six bodies, 6 s in
2.75 s. The bundle is 2.89 MB.

**Tests.** New: the closed forms (a box dropped, a slope at its friction's angle, a pendulum's period and energy, a
ball's bounce), the actuators under load (a motor on its torque line, a stall by a block, a stepper within and beyond
its torque, a servo, a belt with light and heavy boxes), the sensors, a sorter whose firmware the Arduino command line
built, and determinism. Rewritten with right expectations under physics: the run of a world played by a script, its
power, its trails, the worlds run through the command, the trial's conveyor and printer as an agent writes them now, the
worker's runs, and the reader's tests of the new fields. Deleted: the test that a drive with `slips` slips at an end,
whose rule is gone (a parcel's slip under its belt is now friction's, tested so); the check that a trail of more than
10,000 points is told over several frames, which a run under physics cannot reach (a trail takes a point a millisecond,
and a run makes up at most 2 s); and the check that a line of 4,096 points keeps no point where two pieces meet, whose
pieces no longer meet. The five files of tests of a world's run in `common` became tests in `node`, since the physics'
bundle loads in Node.

**Not done here.** Couplings of two joints both ways and chains in reduced coordinates, which rapier.js 0.20 does not
expose; a gripper by suction or a magnet; friction that sticks harder than it slides, and a lead screw's own friction
(its stepper's detent stands for it); the figures of the stepper and the servo, which were read from no data sheet.

## D194 — A board has a schematic that BaseHalf draws from its parts and nets, and that shows the circuit working while the board runs (NEW, 2026-11-30)

**Decision.** A board file in Card Detail has a third projection, Schematic, between Board and Source. BaseHalf draws it
from the board file alone: each part as its symbol of IEC 60617, known by its run model, its pins' names, its value, its
footprint, and the letters of its name, in that order; a chip's pins with power on top, ground at the bottom, and its
ports in order; power and ground as flags at each pin; and the connections as wires where parts connect near each
other and as labels of a net's name where a net crosses the sheet. The layout is BaseHalf's own, with no library: each
head (a chip, a connector) carries its attached parts as branches from its pins, a part on power and ground alone stands
by the head nearest it on the board, and the head's blocks stand around the head they share the most nets with. The
worker that builds boards lays it out when it has read the board, before it draws the copper. Board and Schematic show
one selection, which the record writes with `view: "schematic"` and no point for a selection made in the schematic, and
one run: while the board runs, each net is drawn by its level, high wider than low, with its voltage in its tag, and a
net that switches faster than the eye follows in pieces of high over low by its share of the time high; the lights are
lit, the motors turn with their speed, and a part's mean current over the frame is read under the pointer.
`basehalf --board '{"schematic": "main.board.json", "out": "main.png"}'` writes it as a PNG, and an `out` ending in
`.svg` as SVG, the same file for the same board. [The schematic](specs/schematic.md) is the specification, with what
changes in [boards](specs/boards.md), [running a board](specs/board-running.md), and
[the selection agents can see](specs/selection-for-agents.md).

**Why.** The owner, 2026-11-30: "我想把我们的芯片设计功能做得更加 AI native 一点，不用去操作一些复杂的软件，直接用自然语言就可以",
and the owner's goal of the same day, "让用户能看到系统在实际工作". The rest of this decision and its reasons are the
author's:
- A person who asks an agent for a board sees copper in the board view and a part in 3D, and neither is the circuit:
  which pin goes to which part, where the power comes from, what the firmware drives. People review a circuit by its
  schematic.
- In the board programs people use, a person draws the schematic by hand, symbol by symbol and wire by wire, before
  anything else, and it is the most laborious part of them. A board file holds every part and every net, which is all
  a schematic is made of, so BaseHalf can draw it and no one has to.
- BaseHalf runs the board's firmware against its circuit, so the schematic can show the circuit at work: which nets
  are high, which lights are lit, which motor turns, and what current flows.

**How the details were set.**
- **No hint of the file.** A part's `group` would let an agent say where a part stands in the schematic. It is not
  read: the file already says what groups a schematic, which pins a part connects to and where it stands on the board,
  which an agent chooses by what it connects to; a field for the schematic alone is one more thing to keep in step
  with the nets, and a schematic that follows it is no longer drawn from the circuit.
- **IEC 60617.** The standard of the IEC, which Europe and Asia draw by and China's GB/T 4728 takes over; a resistor is
  a rectangle.
- **What a part is.** A run's model says what a part does, so it comes first; then the names of its pins (`A` and `K`,
  `G`, `D`, and `S`), its value (a capacitance, an inductance, a frequency, ohms, a maker's family of Zener diodes), its
  footprint (an electrolytic package, a crystal's, a row of pins), and the letters of its name, which IEEE 315 and
  IEC 81346-2 give a reference designator. A resistor of the run whose value names a fuse, a lamp, a heater, or a
  thermistor is drawn as what it is: the run models them as resistors.
- **Power and ground are flags.** A wire of a supply to forty pins crosses everything; a flag at each pin says the
  same, as schematics draw it. A net is power or ground by what is on it (a supply's pin, a regulator's output, a pin
  named as a supply or a ground) or by its name.
- **Heads and branches.** A chip or a connector is drawn as a box whose pins stand one step apart, and farther where
  what hangs from two pins would meet: a pull-up hangs up from the wire out of its pin, a pull-down and a capacitor to
  the ground hang down, a resistor stands in the wire with the light it feeds beyond it, and a MOSFET stands in the wire
  by its gate with its load above its drain. So every branch is one straight wire from its pin, and nothing hangs
  across another pin's wire.
- **A part on power alone** (a capacitor that decouples a supply) has no wire to tell where it belongs, so it stands by
  the head with a pin of its net that is nearest it on the board, beside that pin: a capacitor at a chip's supply pin
  stands at that pin.
- **Where blocks stand.** A head hangs on the head before it, in an order that puts the microcontroller first, with
  which it shares the most nets, on the side of those pins: the drivers beside the pins that drive them, a motor's
  connector beside its driver. A head that shares no net with one before it stands in a row above, in the order its
  part stands on the board: the power comes in at the top left.
- **The selection and the record.** One selection for the two views, so that switching keeps what is pointed at. A
  click in the schematic hits no place of the board, so the record has no `point`; it has `view: "schematic"`, which
  tells an agent that "this" is a part or a connection of the circuit BaseHalf draws, not a place of the copper to move.
- **One run.** The run belongs to the board, not to the view: Board and Schematic show the same run, and switching
  between them leaves it running, as switching between two views of one video would; Source in their place ends it,
  as another view did before.
- **States.** High is drawn wider than low, and a net of no state dashed, so that no level is told by colour alone; the
  colours are the theme's, each read on a light and a dark background. A voltage is written in a tag the layout keeps
  free for each net, since a net's colour cannot carry three figures. The worker sends with each frame only the nets and
  parts whose state changed, so a run of a quiet board costs the window nothing new.
- **A net that switches fast.** A clock, a pin that steps a motor, and a pin of PWM change level many times between two
  frames, so the level a frame finds is chance: drawn so, the net flickers at the rate of the frames and says nothing.
  Such a net is drawn as the board view draws a light the eye does not follow: by its share of the time high, taken
  over the last eight frames so that it stands still, as pieces of high over low whose length is that share. The run
  follows every change of a net's level it works out, at a chip's pin, at a clock, and after them in the circuit, so
  the share is the net's own time high and not a sample.
- **A part's current is its mean over the frame**, as a meter reads it, for the same reason: the light of a wave of a
  quarter read 0 A or its whole current by when the frame fell (seen in the window: "R1: 0 A" beside a light that
  glowed). The currents add up what each part carries over each stretch of a state, at a winding's current at each
  moment the run follows it, and the worker tells the difference of two looks over their time.
- **The command.** It lays the schematic out without the copper, so an agent has the picture at once, and says what
  each part was drawn as, so that an agent sees where BaseHalf took a part for something it is not; a box of `symbols`
  is a `region` of the picture, as `places` is for a board's.

**Considered.**
- A library of graph layout, weighed by what such libraries do and not read further: their layered layouts lay a
  schematic out as a graph of boxes and edges and route every net as wires; they know no flag, no pull-up, and no
  chip's pins in groups, so a board of 60 parts would be a web of long wires, and the flags, the branches, and the
  labels would be BaseHalf's own all the same. It would cost a dependency the owner's consent does not cover. None was
  installed or downloaded.
- A schematic of its own file, or `group` and places of symbols in the board file: what an agent would write for the
  schematic alone, above.
- A run of its own for the schematic: two runs of one board would differ in time, and a button pressed in one view
  would not press the other.
- Voltages as a colour from 0 V to the supply: no figure could be read from it.
- A net's level and a part's current as the moment of each frame found them: the flicker and the chance above.
- Each light in the colour its `value` names: the board view's lights are one colour, whatever the value, and a white
  or a yellow light filled in its own colour would not be seen on a light background. A lit light is one warm colour
  in both projections.

**Consequences.**
- **The layout.** The printer's board of D191, 53 parts with an ATmega2560 of 100 pins, is laid out in 13 ms in the
  window's worker (13.0 and 13.2 ms, measured in the hand-check window on 2026-11-30) and in about 15 ms under Node; the
  conveyor's of D188, 53 parts with an ATmega328P, in 8 ms. Both hold every rule of the check that is written apart from
  the layout: no symbols that overlap, no wire through a symbol or a text, no texts over each other, no power or ground
  drawn as a wire, and every pin joined to its net.
- **The command.** The printer's schematic as a PNG of 3147 by 4096 points in 0.63 s and as SVG in 0.14 s, the
  conveyor's PNG of 2448 by 3312 in 0.40 s, each with loading the engine; the same bytes each time.
- **The window.** A draw of the printer's whole sheet takes 1.2 ms (the median of 20), and Schematic is drawn 13 to 37
  ms after its button is pressed. While a board runs, the window keeps the screen's 120 frames a second (120.2 for the
  conveyor, 120.3 for the printer, 120.3 for a board of PWM), its longest frame 9.4 to 10.4 ms, and the schematic is
  drawn 12 to 14 times a second for the trials' boards and 24 for the board of PWM, as frames that changed something
  come.
- **The worker's bundle** grew from 322,191 to 370,472 bytes (315 to 362 KiB) with the layout, the following of each
  net's level, and the charges of the parts. The engine's bundle is as it was. The following of every net's level costs
  a run nothing measurable (a conveyor's run of 3 s of its time took about 1.9 s with it and without); the charges of
  the parts are added up only once a view asks for them, so the command's runs do not pay for them.
- **What looking at the real window changed** (both trials' boards and a small board of PWM, at rest and running, in a
  dark and a light theme): a motor's arrow was in the colour of a selection, and is in the colour of the lines; the
  printer's sheet fitted to the view showed no text at all, since a text below 3.5 pixels was left out, and texts are
  now drawn down to 2 pixels, so that the fitted sheet reads as a sheet with names (1.2 ms a draw, from 0.5); a resistor
  of PWM read "R1: 0 A" beside the light it dimmed, and a part's current became its mean over the frame ("R1: 2.06 mA",
  a quarter of what it carries while its pin is high). The tests found two more: a run that began without power showed
  its finding only with the next change of the strip, and a click told Card Detail its selection twice.
- **The record.** A click on QHE in the printer's schematic wrote `view: "schematic"` and `part: "QHE"` with no `point`;
  Board shown in its place wrote the board view's record of the same part.
- **Left for later**: the schematic of each board a running world runs ([unresolved](specs/schematic.md#unresolved)); a
  crystal or a motor between two pins of one chip drawn beside them, which is drawn in series with a label at its far
  end; a ground flag on a pin that points sideways is turned with it.

## D195 — What a sorter and a balancing robot found the engine doing wrong is fixed, and a board has analog sensors of their own and motor drivers of two bridges (NEW, 2026-11-30)

**Decision.** Two agents built machines in BaseHalf from the skill's text alone, a sorter that pushes blocks off a belt
into bins and a two-wheeled robot that balances; each fault they met that is the engine's is fixed, at its cause, and
tested by the smallest case that shows it:
- **The physics** ([world physics](specs/world-physics.md)):
  - the solver's tolerances are a thousandth of the machine's own size;
  - the ground is a body that is moved nowhere, and no body sleeps;
  - each pair's contacts are worked out again at every step, and a belt carries what touches its top alone;
  - an object `on` another with no joint of its own is fixed to that object's body, loose or not;
  - two objects may have a friction of their own (`pairs`);
  - a gearbox is held to what it passes to its load;
  - a stall is a motor driven one way and held;
  - an accelerometer, a gyroscope, a distance, and a force set a board's analog sensor;
  - a late sensor reads what it reads at the start until its first reading comes;
  - the report gives each loose body its mass, its parts, and its centre and turn at every sample, as far apart as
    `every` asks.
- **The circuit and the chip** ([running a board](specs/board-running.md)):
  - a winding's current goes on through a bridge's diodes, or a diode across its motor, where its bridge lets go;
  - a timer's output in fast PWM is constant where its compare is the top;
  - a regulator that gives nothing still takes a little from its input, so a diode ahead of it conducts;
  - `no power` says where the way from the supply stops, and why;
  - DIDR0, DIDR1, and DIDR2 turn a measured pin's digital input off;
  - the ADC reads against the reference pin the firmware chooses;
  - an enable on its regulator's own input is no floating input.
- **The tool**:
  - the schematic's `region` draws any box of the sheet;
  - a router that runs out of time keeps its copper and says each net it did not draw, with its pins, and `check`
    takes `"time"` up to 600 s;
  - a net too wide for a fine-pitch chip's own pitch is told the width that reaches the pin;
  - the check names the pad of a pin on several pads that is cut off;
  - `set` takes an expression of numbers;
  - a parameter whose `range` is wrong keeps its value, so its error brings none after it.
- **Two capabilities**:
  - an **analog sensor** is a part of its own, `"model": "sensor"`, with its data sheet's curve, which the run
    interpolates, and the figures of the GP2Y0A41SK0F, the ADXL335, and the ADXRS620 by its `value`; the schematic
    draws it as a sensor, and the potentiometer that stood for a sensor is gone;
  - a **motor driver of two bridges**, by the DRV8833's names of its pins.

Also kept, built whole by the first agent of this round and each tested: pictures of a world at moments of its run
(`pictures` of `run`), and the schematic's symbols of a push button and a crystal of four pads and of a servo.
[World physics](specs/world-physics.md), [running a world](specs/world-running.md),
[running a board](specs/board-running.md), [boards](specs/boards.md), and [the schematic](specs/schematic.md) say each.

**Why.** The owner's goal, 2026-11-30: "我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互" and "你的目的是为了做一个工具，方便其他 AI 去创造这样的硬件原型". And the owner's two rules for this round, the same day: "我们要修只修引擎的问题，不去修具体的项目的问题", and "不要为了做而做，我们差不多就结束了". The rest of this decision and its reasons are the author's:
- The trials are evidence, not targets. No trial's board, world, or firmware was edited or run as an acceptance test;
  each fault is reproduced by a case built for its test, and items about one machine's design (its geometry, its
  firmware, its parts and pads) were left to its agent.
- The two agents worked around each fault by changing their designs: a forced diode moved, a robot's parts held on
  joints of a range from 0 to 0.01, an ADC moved off its reference pin, a firmware that waited 48 ms for its sensors.
  A twin whose engine forces such changes teaches the wrong design.

**What each fault came from.**
- **The belt carried a block 8 mm clear of its edge**: Rapier keeps a pair's contact points while the two have moved
  less than some 5% of the length unit against each other, which at a length unit of a metre is 50 mm; the run took
  those points as the block's contact with the belt, and took a contact on the belt's side as one on its top.
- **Stacked blocks sank 0.5 mm**: the solver's tolerances were those of a length unit of a metre, a millimetre's
  allowed error, and a contact with Rapier's fixed body gave some 2 mm a newton whatever its stiffness.
- **A wheel stopped dead on a slope of half a degree**: Rapier puts a body to sleep after it has moved slowly for a
  while.
- **Parts `on` a loose chassis stood fixed in the air**: an object whose placement names no joint was taken as
  fixed, whatever it is on.
- **A short block caught at a seam of 1 mm** (not fixed): a body rests some micrometres into what it lies on, so its
  leading edge meets the second plate's face below its top, and the solver, which foresees contacts from 0.5 mm away,
  takes the contact on that face, against the slide.
- **A gearbox was over its rating at a start without a load**: the finding held the gearbox to the motor's whole
  torque, which at a start speeds up the motor's own rotor.
- **A coasting motor's current was zeroed** ("90% fast decay ran 466 rpm against about 1030"): where a bridge's
  outputs let go, the winding's current was set to its value at rest at once.
- **OCR = 255 gave a duty of 0.996**: avr8js clears a non-inverting output at the compare at the top and sets it at
  the bottom a count later.
- **A diode ahead of a regulator gave no power**: the solve took a regulator that gives nothing as taking nothing from
  its input, so the diode before it carried nothing, the input had no voltage, and the regulator never came on.
- **`no power` named no part**: the finding knew only the chip's supply pins.
- **A pin turned off by DIDR0 was `unknown`**: the run read every pin of a port when the firmware read the port, and
  did not model the registers that turn a pin's digital input off.
- **An external reference read as the supply**: the chip's table answered "the supply" for REFS = 00.
- **A regulator's enable was `floating` at a start with the power off**: the check looked at the enable's net alone,
  which at that start, the input's own net, had no level.
- **`stalled` at every slow reversal**: a stall was a shaft slower than 1% of its speed at no load for 10 ms while
  driven, which a shaft that turns round passes through.
- **A late sense read 0 before its first reading**: before it, its output was the first end of its range.
- **One bridge channel**: the model had one bridge.
- **The report**: `start` and `end` were a free object's origin, which for a block drawn in the world's coordinates
  stays at the world's origin; the samples had no orientation; `every` was raised to the run's time over 200; and the
  check's mass summary weighed only objects with a `density`.
- **Routing advice**: the advice did not look at whether what the net came near was a pad of the same part, the
  part's own pitch, which no move of a part changes; and the check named each piece of a split pin by the pin's name,
  which every piece had.
- **The schematic's `region`** filled a shape that lay wholly beside the box with a row of no width, and failed.
- **The router's time-out** returned the board with no copper and no finding.
- **`set` with an expression** was refused, as `set` took numbers alone.
- **A range from 0 to 0 brought 18 errors**: a parameter whose range was wrong was dropped, so every expression and
  every entry that named it, or an object placed by it, failed too.

**How the details were set.**
- **The length unit** is the size of the smallest moving part, the cube root of its solid's volume, from 5 mm to a
  metre: the solver's tolerance should be small against the smallest part it holds. Rapier's own `lengthUnit` stays a
  metre, since it also bounds how fast a joint's end pushes back a shaft that passed it: at a machine's size a servo's
  arm passed its end by 0.07 degrees and rang beyond it. The allowed error is set to a thousandth of the machine's
  unit, and shapes are foreseen from 0.5 mm.
- **No body sleeps**, rather than a sleep that a force wakes: a robot that balances is never at rest, and the solver's
  sleep of a body is a saving of time a run of a few bodies does not need.
- **`on` without a joint** is one body with what it is on, since that is what such a part is in a machine; a joint of
  no range to hold a part was the trial's own workaround, and is now said in the error of a range from 0 to 0.
- **Only the top of a belt carries**, by the normal of the contact within 45 degrees of the belt's `+z`.
- **A stall** is driven one way, with the shaft within a tenth of a degree, for 0.2 s: a motor turned round under a
  heavy flywheel stays within 1% of no speed for some 40 ms, and a held motor stands far longer.
- **The gearbox** is held to the mean over 10 ms of what it passes, its motor's torque less its rotor's acceleration
  and its friction: one step's push of a contact is no load a gearbox bears.
- **Coasting**: each diode of a bridge drops 0.8 V, a round figure of a small MOSFET's body diode at an ampere, read
  from no data sheet; the current falls by the winding's time constant toward `VM` and two drops against it, and stops
  at 0.
- **The timer at its top** holds the bottom's level; at the bottom an output is a spike a count long, which the run
  gives within some cycles, since an edge falls between two instructions of the chip.
- **A regulator that gives nothing** takes 100 GΩ from its input to its ground, a tenth of a nanoampere at 12 V, less
  than any current the run counts, by which its input has a voltage.
- **The analog sensor's figures** were written from the author's knowledge of each maker's data sheet, not copied,
  with the page each is from; each is to be held against the PDF before a release relies on it. Its noise and its
  delay belong to the part where its data sheet gives them (the GP2Y0A41SK0F's measurement every 16.5 ms and its 5 ms),
  and a world's sense may give its own.
- **Two bridges** are named by the DRV8833's own pins, `AIN1` to `BOUT2`, so an agent writes the chip as its data
  sheet names it; one bridge keeps `IN1` to `OUT2`.
- **`time` of `check`** goes up to 600 s, as a run's longest: a board whose copper is drawn within its time has the same
  copper whatever time it was given, so more time changes nothing that finished.
- **`every`** gives samples as far apart as it asks, 2001 at most, and a request that asks more is refused with the
  least `every` it may ask.

**Considered.**
- **Rounded corners for the seam**: a hull of 0.1 mm or 0.03 mm corners still caught at a gap of 1 mm, in a test of the
  solver alone, as Rapier clips the contact of a round shape by its faces. A prediction of 0.01 mm let the block pass
  there; it was not taken, since contacts would then be found only after two bodies had moved into each other by a
  step's travel, which is why D193 foresees them. rapier.js 0.20 gives no way to change a contact's normal. Left, with
  the measures in the specification's limits.
- **The AMS1117's dropout** (not done): the solve's regulator in dropout is a resistance from its input to its output,
  so its drop scales with its current, where the AMS1117 drops some 1 V at any current. A drop that does not scale is a
  voltage on the right side of the regulator's row and a change to its tests of when it is in dropout: not plain.
- **A servo's current from its load and a buck regulator** (not done): the first agent of this round had built
  neither, and the owner's second rule leaves them.
- **Keeping the potentiometer as the sensor's stand-in** with a curve on the sense: a sensor's curve, its current,
  and what it is are the part's, and the schematic drew the stand-in as a potentiometer.

**Measured.**
- A block of 33 g rests 0.003 mm into a plate, a stack of four sinks less than 0.05 mm in all, and the closed forms of
  D193 hold: a box dropped flat rests within 0.01 mm of where it rests by hand.
- On a slope of 22 degrees a block of 30 mm slides as by hand over one plate (388.5 mm at 0.8 s against 388.3), stops
  at a seam of 1 or 0.2 mm, passes one of 0.05 mm late (127 mm), and slows to half its speed where two plates touch.
- The bundles: the physics 2,897,574 bytes, as D193's; the board worker 428,659 bytes; the board engine 3,403,310.

**Tests.** New:
- the bodies of a run (a belt by its top, a stack, a wheel on a slope, a part `on` a loose body, a pair's friction, a
  slide's place, the report's samples, shapes that share space where their solids do not);
- pictures of a run;
- a gearbox under a start and a weight;
- a motor reversed under a flywheel;
- the chip's figures, from a firmware the Arduino command line built (the timer at its top and its bottom in both
  modes, a bridge that coasts on its diodes, DIDR0, and REFS against AVCC, 1.1 V, and AREF);
- a diode ahead of a regulator and one in backwards;
- the analog sensor;
- a driver of two bridges;
- the router's time-out and a net too wide for a chip's pitch;
- a region around each symbol;
- the symbols of four pads, a servo, and sensors;
- `set` with an expression;
- a range from 0 to 0.

Rewritten with right expectations: the reports by a body's centre of mass in place of its origin (the conveyor's
parcel at 305 in place of 290, the trial conveyor's box 35 mm along); a stall's words; the conveyor's coasting motor at
168 rpm in place of 166 and its most current; the smooth stops of the belt's tests as a pair of no friction, where a
stop of friction 0 had the mean of 0 and the box's 0.5; the sensors of the physics' test and the sorter of D193 as
sensor parts in place of potentiometers; a heated body's 301 samples as asked; the router's late words; the fields of a
reader's and a command's errors.

**Not done here**, in the specifications' Unresolved:
- the seam;
- the AMS1117's dropout;
- a servo's current from its load and a buck regulator;
- the figures of the three sensors held against their PDFs;
- a timer's spike at its bottom to the cycle;
- sensor chips on a bus.

The next round, in this worktree: arms, couplings of joints, a gripper, friction at rest and in motion, and the part
figures of steppers and servos.

## D196 — An engine of real physics and real circuits: the laws it keeps, a part's figures from its own data sheet or plainly none, and the mass of every object (NEW, 2026-11-30)

**Decision.** The engine of worlds and boards keeps physical law, and says which laws it keeps:
- **The invariant.** [Architecture invariants, "The engine of worlds and boards"](harness/architecture-invariants.md#the-engine-of-worlds-and-boards)
  holds the engine to the owner's sentence and its consequences: a file says what exists, never what happens; what
  happens comes only from physical law at the engine's level of description; every item has its own mass and follows
  the same law; parts are data the user brings; no invented figures; a part hides its inside only as the real part
  does; an approximation is a law too; the outside acts only at the machine's boundary; where physics cannot decide,
  the engine says so; and the engine states the laws it keeps and proves each one.
- **The laws, in tables.** [World physics, "The laws it keeps"](specs/world-physics.md#the-laws-it-keeps) and
  [running a board, "The laws it keeps"](specs/board-running.md#the-laws-it-keeps) list each law with its scope, its
  closed-form scene and tolerance, the test that holds it, and whether it is kept, partly kept, or not yet.
- **The audit**, below: every field and rule of the two formats and their runs, each with its verdict, and for each
  shortcut the physical form that replaces it. This round removes none of the shortcuts; each is the plan of the
  next rounds.
- **A part's figures are its own, or plainly none.** A part file (`parts/<name>.part.json`) holds one real part's
  figures, each with its place in its data sheet; a board names it in a part's model, `{ "file": … }`, and BaseHalf
  checks it: its format, its units and their physical sense, the figures its model needs, the place of each figure,
  its pins against the footprint's pads, and its package against the footprint. A figure a run cannot go without that
  a part does not give is the typical figure of its kind, said in the report's `figures` as assumed with the field
  that gives it; a rating is the part's own or none, and a rating not held is said there too. The engine holds no
  named part: D173's AP2112, D187's DRV8833 and A4988, the 1N4001, and D195's three sensors are typical figures of
  their kinds, with the data sheets they were taken from named in the specifications, or example part files.
- **A regulator's dropout is a line of its current**, `dropoutLeast` at no current to `dropout` at `amps`, so that a
  regulator whose drop is near one voltage at every current, as the AMS1117's, is its own. A bridge gives its
  diodes' drop as `diodeVolts`.
- **Every object weighs what its material or its part makes it.** An object may be of a `material` (PLA, PETG, nylon,
  aluminium, steel, stainless steel, brass, wood, rubber, glass), whose density and friction are physical constants
  read from published sources; an object that is the body of a board's motor, stepper, or servo (`"part": "pcb.M1"`)
  weighs that part's `mass`, its own or the typical one of its kind, said as assumed. An object of no material,
  density, or mass weighs as water, as before, said as an assumption.
[Running a board](specs/board-running.md), [running a world](specs/world-running.md), and
[world physics](specs/world-physics.md) are the specifications.

**Why.** The owner, 2026-11-30: "我们造的是一个有真实物理效果、有真实电路效果、能交互的3D世界引擎。" The owner's goal:
"我们的目的是让用户在我们这个产品里面，就能拥有一个数字孪生的硬件原型，并且可以正常交互" and "你的目的是为了做一个工具，方便其他 AI
去创造这样的硬件原型". On the rule of the engine: "你想一下更高层的事情，是不是所有东西都要符合物理规律呢？", "难道不是所有的物品都是
各有质量，每个部件都要符合物理定律吗？", and "我们是不是得把引擎修得符合所有这种力学定律呢？". On parts: "我们是不是不需要什么库呀？因为
用户本质上想要的是一个零件，能完成一部分功能，但是库绝对不是涵盖这个世界上所有的零件的。…比如用户想要一个电机、一个电池，那就是有一些基础
数据。如果用户明确想用哪个公司哪个型号的，那用户会说的吧，或者用户会上传这个产品手册…归根结底，我们是造一个引擎，具体的东西是用户自己往上放
的". On the mechanisms left for later: "机械臂、关节链、齿轮啮合、吸盘、夹爪这些应该都是物理引擎要做的事儿吧？只要它符合物理定律，它一定可以
啮合的呀". And the rules of the round: "我们要修只修引擎的问题，不去修具体的项目的问题", and "不要为了做而做，我们差不多就结束了".
These are the owner's words; the rest of this decision and its reasons are the author's:
- A trial agent's board was held to another part's figure without a word: a TPS70950, whose data sheet allows 32 V on
  its input, was found over a typical regulator's 6.5 V, said as "the AP2112's absolute maximum". A rating held to a
  figure that is not the part's is a finding the part may not deserve, and one the part deserves may go unseen; a
  rating not held, and said so, is the plain truth.
- A catalogue of named parts can never hold every part, and a part's figures are data: they belong in a file the user
  or an agent writes from the part's own data sheet, as a footprint file holds a footprint.
- A law the engine claims without a test of its own is a claim: the tables hold each to its closed form, and show
  where the engine is not yet what the owner's sentence says.

**The audit.** Each field and rule of the world and board formats and their runs, against the invariant: a **law**
at its level, an honest **abstraction** with its limits, or a **shortcut** to remove, with the form that replaces it.

| Field or rule | Verdict | Replacement or limit |
| --- | --- | --- |
| An object's steps, `file`, `board`, `fastener`, `at`, `rotate`, `turn` | law: what exists | — |
| `density`, `mass`, `material` (D196), `part` (D196) | law: what an object weighs | ABS, acrylic, and FR4 are no materials until a density is read |
| `friction`, a pair's `friction` (`pairs`) | abstraction: Coulomb's law with one coefficient | a coefficient for sticking and one for sliding |
| `bounce` | law: restitution | — |
| `moves: "free"` | law: a loose body | — |
| `moves: "placed"` | **shortcut**: prescribed motion | bodies by their joints and contacts; only a hand or a test fixture moves a body from outside, named so |
| `collides: false` | abstraction: a mark that is no matter | it weighs nothing and touches nothing, as a label or a trail's point |
| `on` with no joint | law: fastened to another object, one body | — |
| An object with no joint and no `on` stands fixed | **shortcut**: fixed as if bolted to the world | fixed only where the world says it is fastened; everything else lies on what is under it |
| A joint: a parameter with a `range`, its axis found from the placements | abstraction: a hinge or a slide, its ends by force | a placement that is no hinge or slide is placed (the shortcut above) |
| A joint's `friction` | abstraction: a bearing's friction, one coefficient | the bearing's own law of friction |
| `gravity` | law | — |
| A belt's `surface`, moved by a joint | **shortcut**: a surface whose travel a drive moves by `per` | the belt's surface driven by the roller it runs on, its load the roller's torque |
| `drives` with `per` | **shortcut**: a declared transmission | a motor turns its own shaft; beyond it only drawn mechanisms move anything: meshes, links, contact; a gear motor's gearbox, a servo, and a linear actuator stay as their parts are |
| One actuator that drives several joints, the second placed | **shortcut** | meshes between the bodies |
| `senses` with `closed` | **shortcut**: a condition says when a switch closes | `touch`: a body presses its lever with the switch's operating force |
| `senses` with `wiper` and `cycles` | **shortcut**: an expression of joints written by hand | the part's own law by its data sheet: a potentiometer's travel, an encoder's cycles a turn, on its joint |
| `senses` of bodies: `touch`, `accelerometer`, `gyroscope`, `distance`, `force`, with `every`, `delay`, `noise`, `bias` | law at its level, with the sensor's own curve and figures | — |
| `controls` | abstraction: a person's press at the boundary closes the part's contact | a force on the control's cap that closes it by its operating force |
| `latch` | abstraction: a key's mechanism | — |
| `lights`, `heats`, `trails` | law: what is seen and recorded, no outcome | — |
| The request's `press`, `serial`, `set`, `ambient`, `analog` | law: the outside at the boundary (a press, the serial line, the air, a voltage on a pin from outside) | — |
| A board's parts, footprints, nets, pins, rules, outline, holes, pours, `firmware` | law: what exists | — |
| `supply`, `resistor`, `led`, `diode`, `button`, `regulator`, `motor`, `bridge`, `mosfet`, `potentiometer`, `encoder`, `sensor`, `heater`, `thermistor` | law at its level: each part's own law | — |
| `clock`, `reset`, `i2c` | abstraction: an ideal oscillator, an ideal reset, a part that holds registers | a part that does more than hold registers |
| The chips (`atmega328p`, `attiny85`, `atmega2560`) and `logic` | law: the chip executes its instructions in time; gates | — |
| `stepper`, `servo` | abstraction: a part that hides its inside as the real part does, a driver's control of its current, a servo's loop | its own figures from its data sheet |
| A named part's figure taken for a part that gives none | **shortcut**, removed in D196 | the typical figure of its kind, said as assumed; a rating its own or none |
| A known sensor by its `value` (D195) | **shortcut**, removed in D196 | the sensor's own figures, in its part file or its board |
| A regulator's drop always in proportion to its current | **shortcut**, removed in D196 | the part's own line of its current |
| A stepper's detent that stands for a lead screw's own friction (D193) | **shortcut** | a nut on its screw by the law of its thread, which locks itself where μ ≥ tan λ |
| The physics in steps of a millisecond with four substeps; soft contacts and impulse joints | abstraction, with its limits in world physics | the laws not yet kept, with their tests |
| A belt that carries by the run's friction toward its surface's speed | abstraction: friction applied by the run, its load on its motor | the belt as the bodies it is |
| Bodies that share space at the start do not touch each other | abstraction: parts that share space on purpose, a screw in its nut | a part placed into another by mistake passes through it: `check` says where they share space |
| The currents of a state at rest; the winding's current between states | law at its level, with its limits: no capacitor charges within a state | an RC time constant |
| A body's one temperature, its heaters and its loss | law: lumped heat | heat between bodies |

**How the details were set.**
- **A part file and a board.** The part takes the part file's model and its pins, and the board gives beside `file`
  only what the part file does not: what this board makes of the part (a fan's body, a thermistor's body). A figure in
  both is an error, so that one place says each figure, as a footprint's pads are in one place. Its figures are read
  as a board's model is read, by the same reader, so the two cannot differ; the model and the part file together are
  read once more as one model, and what is wrong of the two together is said at the board. One mistake is one error:
  `pins` the board gives beside the part file's are refused and the part keeps the part file's, and a pin of the part
  file whose pad the footprint lacks is said there, not again as a pin its model lacks.
- **Each figure's place.** `from` holds the place of each figure by its field, beside the model, rather than each
  figure as an object of a value and a place: the model stays the board's model, read by the same code, and an agent
  copies a model between the two without rewriting it.
- **The checks of physical sense** are those a figure in the wrong unit fails: a regulator's own current not below the
  most it gives (55 for 55 µA), a dropout far above its output (250 for 250 mV), an input's most below its output, a
  drop at no current above its dropout.
- **The package** is held against the footprint's name, as letters and digits in lower case, the names one package
  goes by taken as one (a SOT25 is a SOT-23-5, a TO-252 a DPAK): the footprint's pads say no package.
- **The report's `figures`** lists only what a run uses: the circuit's figures where the currents are worked out, and
  a stepper's and a servo's torque and rotor in a world. A part whose figures are all its own is not listed.
- **The heat of a regulator or a MOSFET** is held where the part gives its `junction` or its `watts`: its package's
  resistance to the air is the typical one of its footprint, said as assumed, since a data sheet gives it for no one
  board. A resistor's heat stays held by the size of its footprint, which is the rating of that size of chip
  resistor, and a chip the engine executes keeps its own data sheet's ratings.
- **A material's friction** is its coefficient against steel from one published table, The Engineering ToolBox's: the
  sliding one where the table gives it, else the sticking one, the middle of a range. The engine has one coefficient
  until the two of Coulomb's law are kept; two materials meet with the mean, as two surfaces did; a pair the tables
  give by name is given with `pairs`. A material the table gives no figure of (PLA, PETG, rubber against steel) gives
  none, and its surface takes the typical 0.5, said in the notes.
- **The default density** stays water's, said as an assumption: a part of no material of the list is as likely
  plastic as metal, and water's is the stated, round one.
- **The bridge's diode drop** of D195, a round figure, is now the typical body diode's of a data sheet that gives one,
  Texas Instruments' SLVSCY9B (0.8 V typical at 1 A): the DRV8833's sheet gives none.
- **The stepper's typical figures** are the 17HS4401's of MotionKing's catalogue MK1301 Rev. 05 (p. 9): its holding
  torque of 40 N cm and rotor of 54 g cm² were D193's round figures and agree; its detent of 2.2 N cm takes the place
  of D193's twentieth of the holding torque. The typical micro servo's stall torque is the SG90's 1.8 kgf cm
  (0.1765 N m) in place of 0.18.

**Read on 2026-11-30**, each with the fetch and PDF tools, nothing saved into the repository:
- regulators: Advanced Monolithic Systems' AMS1117 (a copy hosted by a distributor; 15 V most input, 1.1 V of dropout
  at 0.8 A and decreasing at lower currents, 5 mA of its own, 125 °C); Texas Instruments' SNOSBT0L, the LM7805 (35 V,
  2 V at 1 A and some 1.4 V at no current, Fig. 11); its SBVS186H, the TPS70950 (32 V on IN and 7 V on EN, 245 mV at
  50 mA and 690 mV at 150 mA, in proportion to its current, §7.3.2); Diodes Incorporated's DS39724, the AP2112 (D173's
  figures, confirmed);
- drivers: Texas Instruments' SLVSAR1E (DRV8833: 11.8 V, 200 and 160 mΩ, 1.5 A, no diode drop given), SLVSCY9B
  (DRV8871: 50 V, 307 and 258 mΩ, a body diode of 0.8 V at 1 A), SLVSA73F (DRV8825: 47 V, 0.2 Ω, its own table of
  microsteps, Table 1, p. 13); Toshiba's TB6612FNG (15 V, 0.5 Ω both switches, 1 V diodes); Allegro's 4988-DS Rev. 8
  (35 V, 320 mΩ, 1.2 V diodes at most, Table 1 of microsteps);
- diodes and MOSFETs: Vishay's 88751 (SS34: 0.5 V at most at 3 A, 40 V); Alpha and Omega's AO3400A Rev. 3.1 (30 V,
  5.7 A, 26.5 mΩ at most at 10 V, 1.4 W); Infineon's IRLZ44NPbF Rev. 2.1 (55 V, 47 A at its case, 25 mΩ at 5 V, 175 °C,
  62 °C/W);
- servos, steppers, and a gear motor: Tower Pro's SG90 and MG996R pages (the SG90's stall current is given nowhere;
  the MG996R's 1400 mA of no stated voltage); MotionKing's 17HS4401; Kiatronics' 28BYJ-48; Pololu's micro metal
  gearmotors Rev. 6.2 (#1101: 310 rpm, 100 mA, 1.6 A and 17 kg mm at 6 V, its gearbox held to 20 kg mm);
- D195's sensors: Sharp's OP13008EN (the GP2Y0A41SK0F's curve, which D195 had as a line through two points, is 2.72 V
  at 40 mm and 1.27 V at 100 mm on its figure, where D195 had 2.65 and 1.134); Analog Devices' ADXL335 Rev. B and
  ADXRS620 Rev. B (as D195 had them; the ADXRS620's 180 kΩ is on its p. 9, not its Table 1);
- materials and cells: the sources of the materials' table; Energizer's E91 (23 g) and 522 (45 g), Panasonic's
  NCR18650B (48.5 g at most) and CR2032 (2.8 g), which a part file of a battery would hold, and which is not yet made.
These figures went into the typical figures, the example part files, and the specifications; none is the engine's
figure of a named part.

**Measured.** rapier.js 0.20's multibody joints, which the next round's chains would use: a single pendulum of 0.2 m
made of one crept down to hang without a swing within 3 s, at a step of a millisecond and of a sixtieth of a second
alike, with a fixed root and with one moved nowhere; their JavaScript gives them no motor and no limit of a hinge.
A double pendulum of impulse joints, as the engine joins bodies today, kept its joints within 0.02 mm over 10 s and
lost 12% of its fall in that time at four substeps, 6% at 8, 2.9% at 16, and 1% at 32. A cube of steel on a plate of
steel, through the command for 0.4 s, held at 20 and 22 degrees (0.01 mm), below the 22.8 whose tangent is steel's
0.42, and slid 18.52 mm at 24, 48.13 at 26, and 107.32 at 30, where g (sin θ − 0.42 cos θ) gives 18.09, 47.78, and
106.94: sliding friction of one coefficient is kept within 1% above 26 degrees and 2.4% near its angle.

**Tests.** New: part files read and checked, a board that uses one, a regulator whose drop is near one voltage at
every current, a part that gives nothing with its `figures`, and the old "AP2112's absolute maximum" gone
(`basehalfBoardPartFile.test.ts`); materials, a slope of steel held below its friction's angle and sliding above it
within 3% of the law, and the body of a board's motor (`basehalfWorldMaterials.test.ts`). Rewritten with right expectations: the sensors by their part files, at the
GP2Y0A41SK0F's curve of its data sheet; the schematic's sensors with their own figures; the ratings of a regulator, a
bridge, a step driver, a diode, a light, and a MOSFET's heat, each given its own figure and each once without it,
whose rating is then not held; the figures of the parts of a board; the reports that now have `figures`; the trial
printer's regulator, whose input is no longer held to another part's maximum; the DC solve's regulators, which carry
their drop at no current; the lights of the board view's two tests of a part over its rating, which now give their own
20 mA (`basehalfBoardRuns.test.ts`, `basehalfBoardRunState.test.ts`).

**Unresolved**, in the order of the next rounds ([world physics, "Unresolved"](specs/world-physics.md#unresolved),
[running a board, "Unresolved"](specs/board-running.md#unresolved)):
1. The laws not yet kept, ahead of the mechanisms, each with its own test: Newton and Euler for a free body and a
   top's precession; joints that do not drift and a chain's energy (a chain as one multibody once rapier.js's is
   measured right or worked round, else more substeps); Coulomb's two coefficients; rolling at its closed-form rate;
   an Atwood machine; a four-bar linkage by Freudenstein's equation; a gear pair through its teeth in contact; the
   laws Rapier lacks: suction, a magnet's pull against its distance, a spring by Hooke; and of circuits, a capacitor's
   RC within a state, a test that power in is power out and the losses, and a winding's freewheel through its diodes'
   curve.
2. The mechanisms, from the laws: arms, chains, linkages, cams, and two-finger grippers as bodies on joints and in
   contact; gears, racks, and toothed pulleys first by contact between their real teeth, drawn by their standard, the
   solver's step small enough to resolve a tooth and measured, and a law of the mesh only where contact is shown not
   to resolve it, stated as an approximation; a screw's thread and a belt's teeth, which contact is least likely to
   resolve, by the law of a thread as the expected outcome, to be measured, a lead screw locking itself where
   μ ≥ tan λ; a gripper by suction or a magnet; and the arm of three or four joints with a suction gripper, driven by
   a firmware the Arduino command line builds, as the fixture of that round.
3. The shortcuts of the audit, each once its mechanism exists: `per`, the senses by a condition and by an expression,
   `"moves": "placed"`, the second joint of an actuator, a belt's declared surface, and fixed only where fastened,
   which needs every world of the tests and the skill to stand on a fastened ground and the give of a frame on its
   feet measured: too large for this round.
4. Besides: a part file of a battery (its cells, its mass, its inside resistance) and a step driver's own table of
   microsteps; the typical figures still read from no data sheet (a small DC gear motor's but its mass, a step
   driver's draw, a micro servo's travel, draw, and rotor, a small MOSFET's, a small part's 1 mA); a servo's current
   from its motor under its load; the materials ABS, acrylic, and FR4; a control pressed as a force on its cap.

## D197 — The laws the engine did not keep yet, each proved against its closed form and made to hold where the solver lets it (NEW, 2026-11-30)

**Decision.** Each mechanical law that [world physics, "The laws it keeps"](specs/world-physics.md#the-laws-it-keeps)
marked "not yet" or "partly", in D196's order, and the board's balance of power in
[running a board, "The laws it keeps"](specs/board-running.md#the-laws-it-keeps), has a closed-form scene as a test of
its own, was measured, and was fixed at its cause where the cause is the engine's:
- **Newton and Euler.** Two free balls keep their momentum and part at their bounce's share of the speed they met at; a
  free box keeps its angular momentum about each principal axis and turns over about its middle one; a disc on a pivot
  of two hinges precesses at m g r / (I ω). Rapier's gyroscopic forces are its own and on (a body's
  `gyroscopic_forces_enabled` is true by default in Rapier's 3D build), and nothing was changed.
- **Rolling.** A ball rolls with 5/7 g sin θ and slides where μ is below (2/7) tan θ; a cylinder rolls with 2/3 g sin θ
  at 10° and steeper. Below that, Rapier's contact of a cylinder turns it on: kept partly.
- **Coulomb's two coefficients.** An object's `friction`, a material's, and a pair's are one coefficient or
  `{ "static": μs, "dynamic": μd }`. The solver holds the static one; the run gives back the difference while a contact
  slides, once it has slipped 0.01 mm since it last stood. A belt holds with the static and carries with the dynamic. The
  materials take their static figures from the table D196 read, read again: aluminium 0.61 and 0.47, steel and stainless
  steel 0.65 and 0.42, brass 0.51 and 0.44; nylon 0.4, wood 0.4, and glass 0.6 one coefficient for both, their rows
  giving one figure.
- **Joints that do not drift, and a chain's energy.** A chain stays on Rapier's impulse joints, and a chain of two or more
  hinges takes the substeps its own swing needs, decided by the engine from its masses, never by a file; only its island
  takes them.
- **A four-bar linkage.** A world's `pins` join two objects about a line where their joints do not: the pin that closes
  a loop of links.
- **A spring by Hooke.** A world's `springs` are parts between two bodies, by their rate, free length, and own damping.
- **Power in is power out.** The run counts each part's power in a state by all its elements; a sensor's output stage,
  held over its ground alone, gave its load power that no supply gave, and is fed by its own supply.
[World physics](specs/world-physics.md) and [running a board](specs/board-running.md) are the specifications.

**Why.** The owner, 2026-11-30: "我们是不是得把引擎修得符合所有这种力学定律呢？" and "机械臂、关节链、齿轮啮合、吸盘、夹爪这些应该都是物理
引擎要做的事儿吧？只要它符合物理定律，它一定可以啮合的呀". Those are the owner's words; the rest of this decision and its reasons are
the author's:
- Mechanisms come from laws: an arm, a linkage, and a gripper are bodies, joints, contact, and friction, and they can be
  trusted only where each of those keeps its law against a closed form.
- Where the cause of a failure is Rapier's own and rapier.js gives no way to change it, the law is kept as far as the
  solver lets it, its limit measured and written down, as the invariant's "an approximation is a law too" asks.

**What each failure came from.**
- **A multibody pendulum that creeps down without a swing** (D196's measurement): every hinge of a rapier.js 0.20
  multibody has a damping of 0.1 N·m·s a radian, measured as the same 0.1000 on pendulums of 0.04, 0.25, 0.4, and
  4 kg·m² from the rate their swing falls at; a pendulum of 0.2 m and 0.1 kg is 4.4 times critically damped by it. It is
  Rapier's own figure, which nothing in rapier.js's JavaScript sets, and its JavaScript gives a multibody joint no motor
  and no limit of a hinge. Not a parameter of ours, and not a use of the API.
- **A double pendulum that lost 12% of its energy in 10 s**: the solver keeps a joint by pushing its bodies back
  together after each substep, and a swinging body moved along the line of its speed, off its circle: the push takes
  energy in proportion to the square of the angle a body turns in a substep. More substeps take less; but Rapier's single
  precision grows a turning body's speed by some 1e-7 of itself in each substep, more the more there are.
- **A free body's angular momentum, kept to 0.4% in 10 s and not 0.1%**: the same single precision. A body turning with
  no force gains some 1e-7 of its speed in each substep, at any speed and any step, at four substeps 0.4% in 10 s and at
  16 1.6%; its linear speed is exact. Rapier's per-substep gyroscopic correction, which takes a body's turn into its
  principal axes and back, is where its source puts the only change of a free body's turn.
- **A cylinder that rolled 16% fast at 2°**: the change of its spin showed its contact's force acting some 0.06 to
  0.15 mm behind its axis as it rolls, which turns it on as a motor would; the points Rapier gives of the contact lag its
  lowest line by 0.2 to 0.4 mm and are not where its solver's force acts. A round cylinder, a mesh under it, a stiffer
  contact, another length unit, and a shape set again each step changed nothing; a correction of the force's turn about
  the points Rapier gives was tried and turned the cylinder back too far, so it is not kept.
- **A block that slid at 30° though its static friction holds to 33°**: Rapier lets a contact it has just made slip 1 mm/s
  for a step or two while it settles; the run gave back the difference to the dynamic coefficient on any slip, and the
  block that settled broke loose. A contact slides once it has slipped 0.01 mm since it last stood, as a real dry contact
  slips some micrometres before it slides.
- **A sensor's output gave power from nothing**: each output was a source over the sensor's ground, apart from its supply.
- **A gyroscope spun up in one step** by a torque on its spin joint, whose reaction falls on a gimbal ring of 1 g, came
  out of it with its rings whirling: Rapier's joints carry no such blow through so light a body. The precession's test
  spins the disc alone, on the solver, which a run of a world cannot ask; a world spins a disc by a motor.

**How the details were set.**
- **A chain's substeps.** The joints' loss falls with the substeps and the single precision's gain grows with them; on
  double pendulums of rods of 100, 200, and 500 mm the two balance where a substep turns the fastest swing by some
  0.0003 radians, so a chain takes as many substeps as do that, from four to 64: the swing of each hinge under gravity
  with all that hangs from it, √(M g d / I). It keeps those three within 0.28, 0.20, and 0.23% of 2 m g L over 10 s.
  The rule follows the balance of two errors, and a chain of another make may sit off it by some tenths of a percent.
- **Impulse joints, not multibody ones**: a multibody chain cannot be made right from rapier.js 0.20, its damping and its
  missing motors and limits being Rapier's JavaScript's. Undoing its damping by a torque the run gives was considered: the
  damping is taken implicitly in each substep, so a torque given once a step leaves it as an added inertia of 0.1 N·m·s
  times the step, a quarter of a small link's own.
- **Island substeps**: Rapier runs the island of a body with more solver iterations as that many substeps, so the run
  asks them of the chain's bodies alone, and works its islands out after each step to weigh their contacts' forces by
  their own substeps, (n + 1) / n.
- **A spring's force** is given once a step, taken where its ends will be (n − 1) / 2n of the step on, n the substeps of
  its island: the step then keeps the area of the spring's motion, where a force taken where the ends stand gives the
  swing 16% more energy a second at 3 Hz, and Rapier's own spring joint, a soft constraint, took 63% of it in 10 s. The
  step follows a spring well below some 150 Hz on the mass it moves, roughly up to 300, and not above, where its swing
  grows: a spring above 150 Hz is said in the report's notes, a part that stiff being a joint.
- **Two coefficients as one field**: `friction` stays a number for one coefficient, and is `{ "static", "dynamic" }`
  for two, so every file of one coefficient reads as before.
- **Pins in the world's coordinates**: a pin joins two objects at one place, which one point and one axis say; the
  world's parameters at the start put the two links where it joins them.
- **The sensor's output** is held over its `VCC` by its supply less what its curve gives: the same voltage over its
  ground while its supply is what it is made for, the current from its supply.

**Measured**, on 2026-11-30 in Node 24:
- Newton and Euler: momentum within 2e-8 N·s, the balls parting at −1.25 and 0.25 m/s as by hand; angular momentum within
  0.42, 0.30, and 0.35% over 10 s about the three axes; a disc of 1 kg at 600 rad/s on a pivot of two rings precessing at
  1.2974 rad/s against 1.2992 by hand, at its chain's 33 substeps, its spin grown 1.3% in 4 s.
- Rolling: a ball within 0.08%; a cylinder within 0.33 and 0.48% at 10° and 20°; sliding within 0.2%.
- Coulomb: steel on steel held at 32° and sliding with 0.4200 at 36° and 40°; a pair of 0.6 and 0.4 held at 29°,
  sliding with 0.4000; a rising pull set the block off at 1.014 of μs N, and it slid against 0.39999 m g.
- Chains: a double pendulum of rods of 200 mm within 0.20% of 2 m g L over 10 s at 29 substeps, its joints within
  0.00044 mm; four links held level by their motors, no joint moving by 1e-12° from 1 s to 60 s, their ends within
  0.00014 mm.
- A four-bar linkage within 0.0085° of Freudenstein over three turns; a spring's period within 0.002%, its swing 9.999 of
  10 mm after 10 s, and with damping falling at 2.007 a second against 2.
- Power: a board of fourteen parts in a state, the supply's 4.18 W against what its parts deliver and lose within 3e-9 of
  it.
- Speed, before and after in turn, under a load average of some 20: the 36 boxes, 5 s in 3.22 and 3.24 s, 20 s in 12.70
  and 12.71 s; the sorter, 6 s in 2.21 s both. The double pendulum, 10 s in 0.15 s at four substeps and 0.36 s at 29; in
  Rapier alone, impulse joints 68 ms at four and 258 ms at 29, multibody joints 59 ms at four.

**Tests.** New: the laws of the physics (`basehalfWorldLaws.test.ts`: two balls, a free box, a disc on a pivot, rolling,
a block on a slope of two coefficients, a rising pull, a double pendulum, four links held by their motors, a four-bar
linkage, a spring); two coefficients, pins, and springs read (`basehalfWorldRunFile.test.ts`); the balance of power and a
sensor's output fed by its supply (`basehalfBoardPowerBalance.test.ts`). Rewritten with right expectations: steel on
steel, now held below 33.0° and sliding with 0.42 above it (`basehalfWorldMaterials.test.ts`); the reader's list of a
world's fields and the words of a wrong `friction` (`basehalfWorldReader.test.ts`, `basehalfWorldRunFile.test.ts`,
`basehalfWorldBodies.test.ts`).

**Not done here**, in the specifications' Unresolved: an Atwood machine; a gear pair through its teeth in contact;
suction; a magnet's pull; an RC time constant, a capacitor's own state in the circuit; a diode's curve in a winding's
freewheel; a cylinder rolling on its side; Rapier's single precision and its clamp of a turn to 7,500 rpm; a chain in
reduced coordinates, once rapier.js gives a multibody its damping, a motor, and a limit.

## D198 — A gear is an object by its standard and a body that touches by its teeth, and a pair through its teeth in contact is measured and not yet kept (NEW, 2026-11-30)

**Decision.**
- **A gear is an object by its standard**, as a fastener is (D178): `"gear": { "module", "teeth", "width", "bore" }` or
  `"rack": { "module", "teeth", "width", "height" }`, the basic rack of ISO 53 at 20 degrees, its teeth drawn as their
  involutes and extruded by the kernel. It is a body as any other: its mass from its material, turning only on a joint or
  a pin, falling without one. Nothing in its file says how it meshes. In a run it touches by its teeth, each a convex piece
  of its own, with its hub or a rack's back one more.
- **An island in which teeth meet takes the substeps their passing needs**, set by the engine and never by a file: 20 for
  each tooth that passes in a step at the faster gear's tooth rate, from the world's four to 64.
- **The law "a gear pair through its teeth in contact" is not yet kept.** Measured on the pair the round asked for, contact
  through teeth jams, skips, and sinks by millimetres, because the solver's test of two convex pieces at the size of teeth
  finds them where they are not. No mesh law was added: the next round decides between that contact made right and the
  law of a mesh, with these numbers. A transmission stays a drive's `per` meanwhile.
[Worlds, "Gears"](specs/worlds.md#gears) and [world physics, "Gears"](specs/world-physics.md#gears) are the
specifications.

**Why.** The owner, 2026-11-30: "机械臂、关节链、齿轮啮合、吸盘、夹爪这些应该都是物理引擎要做的事儿吧？只要它符合物理定律，它一定可以啮合的呀". The
rest of this decision and its reasons are the author's:
- A mesh that follows from teeth in contact needs nothing designed for it, and the engine's invariant asks for that first:
  a law of a mesh is only the fallback, where contact is shown not to resolve teeth. This round shows it with numbers.
- The physical law is not what fails. Teeth that touch transmit their ratio; the solver's contact of the convex pieces they
  touch by is wrong at their size, and that is a defect of the engine's level of description, to be measured and written
  down as the invariant's "an approximation is a law too" asks, and not hidden by a field.

**Measured**, on 2026-11-30 in Node 24, a pinion of 20 teeth and a gear of 40, steel, on hinges in a fixed frame, the pinion
driven by a motor's line of a stall torque of 1 N·m at its no-load speed, the gear loaded by its hinge's friction of
0.1 N·m (0.05 N·m at the pinion), over 60 s:

| Pair | Speed | Mean ratio, against 2 | Speed's ripple, RMS | Teeth skipped | Teeth in each other, deepest and mean | Motor's mean torque, against 0.05 N·m | Run |
| --- | --- | --- | --- | --- | --- | --- | --- |
| module 1, 10 mm wide | 60 rpm | jammed at the start | | | 4.40, 1.09 mm | 1.00 N·m, its stall | 92 s |
| module 1 | 600 rpm (442) | 2.156 | 42% | 629 | 5.86, 0.47 mm | 0.26 N·m | 107 s |
| module 5, 50 mm wide | 60 rpm (44) | 1.999999 | 68% | none, within 1.8° | 20.9, 0.010 mm | 0.27 N·m | 24 s |
| module 5 | 600 rpm (262) | 1.999998 | 38% | none, within 2.0° | 15.2, 0.060 mm | 5.6 N·m | 26 s |

- Over 4 s at 60 rpm, the pair of module 2 turned at 5 rpm, of module 3 at 3.4 rpm, and of module 10 jammed: no size of
  tooth measured meshed steadily, so no limit of size can be given.
- A rack and pinion of module 1 at 60 rpm, loaded with 5 N: the rack moved 1.12 times the pinion's pitch line in 1.5 s
  and slipped 3.5 teeth.
- A gear with no axle placed in mesh fell 8.9 mm in its first 0.1 s (49 mm free), was thrown 32 mm sideways, and set a
  gear on a hinge beyond it spinning at 129 rpm.
- A gear of module 5 lifted out of mesh by a hand was driven no more from that step and coasted at 0.9°/s², its hinge's
  friction over its inertia giving some 1.0°/s².
- The substeps of teeth, on the pair of module 5 at 600 rpm for 10 s at 20, 100, and 300 a tooth: the mean ratio within
  5e-5, 7e-7, and 3e-5; the ripple 37, 65, and 74%; the run 4.4, 5.4, and 6.2 s.

**What failed and why.** The solver's test of two convex pieces, by which every moving body that is no ball, box, or
cylinder touches, finds pieces of a few millimetres where they are not:
- two straight-flanked teeth of module 1, 10 mm wide and 0.1 mm apart, were found 1.2 mm in each other, the depth of their
  overlap the other way, and pushed apart;
- a ray passing 0.1 to 0.2 mm beside a plate of 1 by 2 by 10 mm met it, where past a box of that size it did not;
- cubes of 3 and 12 mm as hulls of their corners came to rest 1.2 and 1.1 mm deep in another, and cubes of 5, 8, and 16 mm
  were thrown up 1.1, 0.3, and 2.1 mm, where cubes of 20 to 50 mm as hulls, and boxes of 1 to 10 mm, rest within 0.001 mm.
Tried and not kept:
- substeps up to 64 (above);
- foresight of contact from 0.5 down to 0.005 mm: the cubes came to rest as before;
- on the pair of module 1, a tooth leaning a micrometre across its width, so that two teeth are never parallel: 26% slow,
  its teeth 5.2 mm in each other;
- each hull moved about its own middle in the solver: it put right two cubes 0.02 mm in each other, found 3.98 mm deep the
  wrong way before, and changed nothing of the teeth;
- teeth cut across their width into pieces of two modules: their contact was not found at all, and the pinion turned
  through the gear.

**How the details were set.**
- **Teeth from 17**: a gear of fewer teeth at 20 degrees is undercut where it is cut (ISO 21771's 2 / sin² α is 17.1), and
  this drawing does not undercut it.
- **Backlash**: each tooth 0.025 of a module thinner than half the pitch at its pitch circle, so a pair at its standard
  distance has 0.05 of a module and does not bear on both flanks at once: the author's figure, not a standard's.
- **20 substeps a tooth**: more did not make the mesh steadier and cost up to 42% more; 20 costs nothing below 200 teeth
  passing a second.
- **The hub as one piece** with its bore filled, as the round asked: an axle through the bore is the joint's body, which a
  gear never touches.

**Tests.** New: `basehalfWorldGears.test.ts`: a gear and a rack read, and their errors at the field; the circles of
ISO 21771 and the involute at every flank point; a gear's mass at its material's density, and its fall with no joint as
g t² / 2. The skill test's words for a gear and a rack. The pair's measurements are the round's scripts, not tests, since
no test holds a law not kept.

**Not done here**, in the specifications' Unresolved: the contact of convex pieces of a few millimetres; a gear pair through
its teeth, and with it a rack, a toothed belt, and a nut on a screw; a gear taken from another file touching by its teeth.

## D199 — Rapier works in millimetres, so convex pieces of a few millimetres touch where they are, and a gear pair keeps its ratio through its teeth (NEW, 2026-11-30)

**Decision.**
- **The solver's unit of length is the millimetre.** `extensions/basehalf/physics-engine-src/physicsEngine.ts`, the one
  module that reaches Rapier, converts what the run gives it and what Rapier answers: lengths, places, speeds, and forces
  times 1000, torques and inertias times a million, masses in kilograms as they are. The interface of `src/` stays in SI,
  and the files and the report in millimetres and grams. Rapier's own `lengthUnit` is 1000, a metre in its millimetres, so
  that what it scales by it is what it was in metres: the depth a contact is left at, the distance from which contacts are
  foreseen, and how fast a contact pushes two shapes apart.
- **Contact that does not sink is kept by hulls and convex pieces of a few millimetres** as by boxes, and a test holds it.
- **A gear pair through its teeth in contact keeps its ratio and its phase**, at module 1 and 5 and at 60 and 600 rpm, and
  a rack moves its pinion's pitch line; a test holds both. The torque that reaches the motor is not kept where the speed
  ripples. No mesh law was added, and the skill keeps a transmission as a drive's `per` until the next round decides.
- **D197's rules stand unchanged**: the substeps of a chain (by its swing in radians a substep) and of teeth (by the teeth
  that pass in a step), and the share n / (n + 1) of a contact's impulses over a step, are numbers of no unit.
[World physics, "Units and the step"](specs/world-physics.md#units-and-the-step) is the specification.

**Why.** The rest of this decision and its reasons are the author's:
- D198 found the contact of convex pieces of a few millimetres wrong, and that of boxes, and of hulls from 20 mm, right. A
  tolerance of a fixed size in the solver's own unit gives that pattern, and running every length times 1000 tests it
  without touching Rapier's source. The probe found it so, and the change is in one module, with nothing for a file to say.
- Millimetres over centimetres, which were clean in the probe too: the millimetre is the unit of the files and the report,
  and a tolerance of a fixed size in the solver's unit is a thousandth of its size in metres rather than a hundredth.
  Single precision is relative, so a machine of a metre is held as finely in millimetres as in metres.
- `lengthUnit` at 1000 keeps every length Rapier scales by it. It also bounds how fast a joint's end pushes back a shaft,
  in radians a second, now a thousand times higher than in metres, where a lower bound let a servo's arm pass its end
  (D195).

**Probe**, on 2026-11-30 in Node 24, by the round's script: D198's cases through the physics bundle, with every length,
gravity, and inertia times k and Rapier's `lengthUnit` k.

| Case | Metres (k = 1, as before) | k = 100 | Millimetres (k = 1000) |
| --- | --- | --- | --- |
| Cubes of 3, 5, 8, 12, 16 mm as hulls, let go 0.001 mm over a hull cube, after 0.5 s | the cube of 3 mm fell through; the rest 0.0028 mm deep | all 0.0027 to 0.0028 mm deep | all 0.0027 to 0.0028 mm deep |
| The same over a box | 3 and 8 mm fell through; 5 and 12 mm sank 0.63 and 1.34 mm and were thrown 0.38 and 1.88 mm sideways; 16 mm thrown 0.024 mm | all 0.0027 to 0.0028 mm deep, within 0.0007 mm sideways | the same |
| Rays passing 0.01, 0.05, 0.1, 0.2, 0.3, 0.5 mm beside a plate of 1 by 2 by 10 mm as a hull | met it to 0.2 mm | met none | met it at 0.01 mm only |
| Two teeth of module 1, 10 mm wide, their flanks parallel 0.02 and 0.005 mm in each other, and 0.003 to 0.3 mm apart | found 1.2 mm deep along (0, −1, 0) at every gap to 0.1 mm | 0.020 and 0.005 mm deep along the flanks' normal (0.98, 0.18, 0); none apart | the same |

**Measured with the engine in millimetres**, over 60 s, D198's pair of 20 and 40 steel teeth on hinges, the pinion driven
by a motor's line, the gear loaded by 0.1 N·m, so 0.05 N·m at the pinion, by D198's scripts:

| Pair | Speed | Mean ratio | Ripple, RMS | Phase within | Teeth in each other, deepest | Motor's mean torque; with teeth of no friction | In metres (D198) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| module 1 | 60 rpm | 2.0000077 | 9.6% | 0.10° | 0.031 mm | 0.090 N·m; 0.084 | jammed |
| module 1 | 600 rpm | 2.0000005 | 2.0% | 0.16° | 0.029 mm | 0.067 N·m; 0.056 | 7.8% slow, 629 teeth skipped |
| module 5 | 60 rpm | 1.9999952 | 0.6% | 0.12° | 0.003 mm | 0.058 N·m; 0.052 | ripple 68%, 0.27 N·m |
| module 5 | 600 rpm, a stall of 10 N·m | 2.0000013 | 1.2% | 0.10° | 0.021 mm | 2.5 N·m; 1.03 | ripple 38%, 5.6 N·m |

A rack under the pinion at 60 rpm, loaded with 5 N, moved the pitch line within 7e-5 over 1.5 s and held its phase within
0.02 mm, where in metres it slipped 3.5 teeth. The runs took 97, 102, 24, and 33 s, where in metres 92, 107, 24, and 26 s.

**A limit measured again.** A cylinder that rolls on its side (D197) rolls by Rapier's contact of a cylinder, whose force
acts behind its axis; measured both ways from its way at 0.1, 0.3, and 0.5 s, its excess over 2/3 g sin θ at 2, 5, 10, 20,
and 30° is 22.3, 5.5, 0.3, −0.5, and −0.3% in metres and 20.7, 5.9, 1.2, 0.1, and 0.04% in millimetres. In millimetres a
ball rolls within 0.09% of 5/7 g sin θ, and a ball and a cylinder slide within 0.01% of g (sin θ − μ cos θ).

**Tests.**
- New, `basehalfWorldPhysics.test.ts`: cubes of 3 to 16 mm as hulls, one on a block of its size and one on it, rest
  within 0.01 and 0.02 mm, unthrown and unturned; in metres the cube of 3 mm fell 595 mm.
- New, `basehalfWorldGears.test.ts`: the pair of module 1 at 600 rpm for 1 s and the rack at 60 rpm for 1.5 s keep their
  ratio within 0.1% and slip less than half a tooth; in metres the pair turned at 0.915 of its ratio and slipped 94°.
- Changed, `basehalfWorldLaws.test.ts`: the cylinder that rolls at 10°, 1.2% fast in millimetres against the law's 1%, is
  replaced by one at 30°; at 20° it stays.

**Not done here**, in the specification's Unresolved: where the teeth's contact takes power where the speed ripples (the
motor giving 67% more than the load over the ratio at module 1 and 60 rpm, 21 times at module 5 and 600 rpm, with teeth
of no friction); a gear with no axle placed in mesh, and one lifted out of mesh, not measured again; a ray that meets a
shape it passes 0.01 mm outside; the skill's sentence that teeth do not hold their ratio, and whether a drawn pair takes
the place of a drive's `per`.

## D200 — A gear pair's teeth take power at speed through the contacts Rapier foresees across their play, measured, and the engine is not changed (NEW, 2026-12-01)

**Decision.**
- **Where the power goes is found, and the engine is not changed.** At 600 rpm the power a pair's motor gives above its
  load goes into the contacts Rapier foresees from 0.5 mm apart and holds through a step's substeps while the teeth turn
  on: the coast flanks, closer than that, carry force. No foresight serves a gear pair and a falling or rolling body
  alike, and rapier.js 0.20 offers no other way, so the foresight stays 0.5 mm and the probe below is the evidence for
  the round that changes Rapier's step or its source.
- **At 60 rpm the motor gives its load's torque over the ratio**, within 1 to 4% with teeth of no friction, and a test
  holds it. D199's 67% more at module 1 and 60 rpm was not the teeth's: D198's motor line on its rotor is steeper than a
  substep, a limit of the solver now written down.
[World physics, "Gears"](specs/world-physics.md#gears), its limits, and its law "a gear pair through its teeth in contact"
are the specification.

**Why.** The round was asked to find where the power of a pair through teeth of no friction goes, its motor giving 1.7 to
21 times the torque its load asks over the ratio, and to change the engine only for a plain and general cause. The rest
of this decision and its reasons are the author's:
- **Two causes, one at each end.** Over a run the hinges and frictionless teeth do no work and the pair stores none, so
  what the motor gives above the load, 0.31 J a tooth at module 5 and 600 rpm, the contacts take. The forces the solver
  reports of each touch cannot place it: each is a step's mean at the points of its last substep, and the torques they
  gave the pinion and the gear, 0.55 and 0.50 N·m, are not in the ratio of their base circles.
  - At 600 rpm, the foresight: the coast flanks, 0.24 mm apart at module 5 and 0.047 mm at module 1, carried force in
    58% and 24% of the steps. Foreseen from 0.2, 0.05, 0.02, and 0.01 mm the motor of module 5 gave 0.18, 0.12, 0.11,
    and 0.10 N·m against 1.03; more backlash, 0.69 and 0.32; contacts found four and ten times a step, 0.27 and 0.22.
  - At module 1 and 60 rpm, the motor: its line of 1 N·m of stall at 60 rpm on a rotor of 5e-6 kg·m² brings its shaft to
    its speed in some 40 µs, a sixth of a substep. Rapier solves it and then the contacts once in a substep, moves the
    bodies by the speed the contacts leave, and the next substep's motor gives it back: the pinion turned 3.6% slower than
    the solver's speed of it, 5.97 rad/s, at which the line gives 0.0497 N·m. At 16 substeps it gave 0.051, and on a
    rotor of 5e-4 kg·m² 0.050; the foresight changed nothing there.
- **Why not a narrower foresight.** It finds contacts late. At 0.02 mm the teeth of module 5 at 600 rpm sank 0.11 to
  0.18 mm in each other in every quarter second, where at 0.5 mm 0.02 to 0.03 mm; those of module 1 sank 0.36 mm as the
  pinion spun up; and a gear of module 1 falling through the mesh was thrown 23 mm along its axis and fell off its floor.
  Foreseen from 0.002 of the length unit, Rapier's own share (0.028 mm at module 1, 0.14 mm at module 5), the motor of
  module 5 gave 0.13 N·m, but a gear of module 5 that had landed and rolled on its teeth was thrown off its floor; fixed
  foresights of 0.1 and 0.05 mm threw it, and 0.5, 0.3, 0.2, 0.14, and 0.02 mm did not. Every worlds test passed at
  0.02 mm, so the tests do not hold either fault: the trade is the engine's, not a choice for one scene.
- **Why not more substeps or more passes for a steep motor.** A gearmotor's rotor seen at its shaft is heavier by the
  square of its gears' ratio, far from a substep; the steep line was the round's rig. More substeps for every motor in
  contact would cost every world that has one.

**Probe**, on 2026-12-01 in Node 24, by the round's script: D199's pair with teeth of no friction, the gear loaded by its
hinge's friction of 0.1 N·m, so 0.05 N·m at the pinion, the motor's mean torque read from its line at the shaft's speed
over 5 s past the first 0.5 s (3 s where marked), the solver as D199 left it but the one thing varied:

| Varied (as D199) | Module 5, 600 rpm, a stall of 10 N·m | Module 1, 60 rpm, a stall of 1 N·m |
| --- | --- | --- |
| Nothing | 1.03 | 0.084 |
| Points of a flank, 12, 16, 24 (6) | 1.03, —, 0.96 (48 did not build in 2 minutes) | 0.083 (3 s), 0.084 (3 s), 0.060 |
| Contacts' frequency, 30, 100, 1,000, 3,000, 10,000 Hz (300); their damping ratio, 10 by Rapier's `contact_erp`, rapier.js 0.20 does not set | 0.95, 0.99, 1.02, 1.00, 1.01 | 0.094 at 30, 0.085 at 3,000 |
| The solver's passes in a substep, 2, 4 (1) | 1.07, 1.08 | 0.066, 0.056 (3 s) |
| Restitution, 0.5, 1 (0) | 1.48; jammed at its stall | 0.083 at 0.5 |
| Backlash, 0.025, 0.1, 0.2 of a module (0.05) | 1.67, 0.69, 0.32 | 0.083 at 0.2 |
| Substeps a tooth, 100, 300 (20; 21 and 62 a step against 4) | 0.91, 0.92 | 0.084 (4 a step at 60 rpm) |
| Substeps of the world, 2, 16 (4) | — | 0.159, 0.051 (3 s) |
| Depth the solver leaves, 1 µm (some 70 and 14 µm) | 1.03 | 0.084 |
| Foresight, 0.2, 0.05, 0.02, 0.01 mm (0.5) | 0.18, 0.12, 0.11, 0.10 | 0.083 at 0.1 and at 0.02 |
| A step of 0.25 ms of one and of four substeps, of 0.1 ms of one (1 ms of four), over 2 s | 0.27, 0.26, 0.22; at a foresight of 0.02 mm 0.21 at 0.25 ms and 0.22 at 0.1 ms, against 0.11 | 0.113 at 0.25 ms |
| A rotor of 5e-5, 5e-4 kg·m² (5e-6) | — | 0.053 (3 s), 0.050 |
| The motor's line given as a torque from the last step's speed | 1.02 | 0.050 on a rotor of 5e-4 |
| A load of 1 and 10 N·m on the gear (0.1) | 1.38, 5.27 at 284 rpm, against 0.5 and 5 | 0.54 at 1, against 0.5 |

The pinion alone, a load of 0.05 N·m on its shaft, read 0.050 at both. At module 1 and 600 rpm (3 s) the motor gave
0.056; on a rotor of 5e-4, 0.055; at 16 substeps, 0.054; foreseen from 0.05 and 0.02 mm, 0.054 and 0.053. D199's table
over 60 s stands, the engine being as it left it.

**The two scenes of D198, measured again in millimetres**, by D198's script:
- A gear of module 1 placed in mesh with no axle fell 34 mm in its first 0.1 s, where it falls 49 mm free, lay on the
  floor by 0.2 s, and rolled away along it, within 0.8 mm of its plane; in metres it fell 8.9 mm and was thrown 32 mm
  sideways. As its teeth passed, they turned the gear of 20 on the hinge beyond it as a falling rack would, to 392 rpm,
  which its hinge of no friction kept; the pinion ran on at 60 rpm. Of module 5 it fell 41 mm in 0.1 s, lay on the floor
  by 0.3 s, and turned the gear beyond to 147 rpm.
- A gear of module 1 lifted out of mesh at 2 s, turning at 180°/s with its pinion at 360°/s, slowed to 154, 125, 95, and
  66°/s in the next 40 ms as its teeth left, and stood by 2.25 s; the pinion ran on at 360°/s. One of module 5 was driven
  no more from that step and coasted down from 179.4°/s at 0.9°/s², as in metres.

**Tests.** New, `basehalfWorldGears.test.ts`: the pair with teeth of no friction at 60 rpm, its motor's line of 1 N·m of
stall turning a rotor of 5e-4 kg·m², gives its motor the load's torque over the ratio within 2% from 0.5 to 1.5 s, 0.7%
measured; on D198's rotor of 5e-6 kg·m² it reads 0.085 N·m, 70% over.

**Not done here**, in the specification's Unresolved: a foreseen contact worked out again in each substep, a foresight
for each pair, or Rapier stepped more than once in the run's millisecond, any of which the next round chooses with this
probe; a motor whose line is steeper than a substep; the skill's sentence that teeth do not hold their ratio, and whether
a drawn pair takes the place of a drive's `per`.

## D201 — Rapier is BaseHalf's own code, built from its source at the commit of npm's 0.20.0, the same to the byte, and a multibody's hinges take their damping, motors, and limits (NEW, 2026-12-01)

**Decision.**
- **Rapier is BaseHalf's own code.** Rapier, Dimforge's rigid-body physics, with parry for its geometry and nalgebra for its
  algebra, and its JavaScript bindings (rapier.js) made by wasm-bindgen, is built by BaseHalf from its source, under the
  Apache License 2.0, in place of npm's `@dimforge/rapier3d-deterministic-compat` 0.20.0, which is no longer a dependency. A
  change the engine's laws need is a change of that source.
- **What is pinned.** https://github.com/dimforge/rapier at the tag `js-v0.20.0`, commit
  `3e12c2679cb1940a876bde93af9cec0cf2f57944`: Rapier 0.35.1 (the crate `rapier3d`) and rapier.js 0.20.0. The crates it builds
  from, among them parry3d 0.30.2, nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, simba 0.10.2, libm 0.2.16, and wasm-bindgen
  0.2.127, are pinned by version and checksum in `build/basehalf/rapier/Cargo.lock`, resolved as crates.io stood when npm's
  0.20.0 was built. wasm-bindgen's command line is at the crate's version.
- **Fetched at its commit and patched, not kept in the repository.** `build/basehalf/rapier/build.sh` fetches the commit, copies
  what it compiles, applies BaseHalf's patches to the copy in the order of their names, and builds. A patch adds at the top of
  each file it changes a line that says BaseHalf changed it and names the patch, as section 4(b) of the licence asks.
- **The same build as npm's**, the deterministic compat build with Rapier's features `serde-serialize`, `debug-render`,
  `profiler`, and `enhanced-determinism`, the WebAssembly within the physics' bundle's JavaScript. It differs only where
  the result is the same: no Binaryen optimizer (not installed here), the compiler BaseHalf has, esbuild in place of rollup,
  the module's bytes given to `init` by the bundle in place of base64-js, and the sources' paths in the module's messages
  written alike wherever it is built.
- **What is kept**: the module, rapier.js as one module of JavaScript with its declarations, the record of what they were
  built from, and the notices of all the module holds, in `extensions/basehalf/physics-engine-src/rapier/`, which the
  physics' bundle takes in and which does not ship. The bundle refuses a package of `node_modules` and carries those notices.
- **Every crate's licence is held to the dependency policy by the build**; the policy's check of npm packages could not see
  the crates inside npm's package. Two crates under permissive licences outside the allowlist, foldhash 0.2.0 (Zlib) and
  unicode-ident 1.0.24 (Unicode-3.0 with MIT OR Apache-2.0), are named for the owner's review; any other stops the build.
- **The first change, a multibody's hinges** (`0001-multibody-hinges.diff`): a joint of a multibody has no damping until it is
  given one, and takes its damping, its limits, and its motor from JavaScript, as an impulse joint takes its limits and its
  motor. The engine's chains stay impulse joints with D197's substeps; this round measured the multibody and did not switch.

[World physics, "Rapier, built from its source"](specs/world-physics.md#rapier-built-from-its-source) is the specification,
and `build/basehalf/rapier/README.md` says how the build is made and what differs from npm's.

**Why.** The owner, 2026-11-30: "先不合并main了，可以安装Rust工具，我们自己去改一下物理引擎的源码，就变成我们自己的代码了，因为它的协议是Apache 2.0".
The rest of this decision and its reasons are the author's:
- D196 to D199 found limits in Rapier that its JavaScript could not change: the damping of a multibody hinge and no motor or
  limit for it, no contact modification, single precision, and a body's spin held to π/4 a step.
- Kept as patches against a pinned commit, not as sources in the repository: what Rapier's module is built from is 2.7 MB of
  Rapier and its bindings and 62 MB of the 84 crates the build fetches, against which BaseHalf's changes are a few files. The
  repository then holds what is BaseHalf's, each change a diff with its reason, as the world kernel's sources are (D161), and
  a new Rapier is taken by applying the patches again. The dependency policy asks for exact versions: the commit pins Rapier,
  and the lock's checksums pin every crate.
- The output is kept, as the kernel's module is, so that a checkout builds BaseHalf without Rust.
- The compiler is the one BaseHalf has, Rust 1.100.1, and not npm's 1.97.1: with it every report is the same to the byte,
  so an older compiler was not installed. The record names the compiler of the module kept.
- The chains keep their impulse joints because a multibody does not keep a chain's energy at the world's four substeps, and
  keeps it less well than impulse joints at the same substeps (measured below).

**Found.**
- rapier.js moved into Rapier's own repository: the last tag of its old repository is `v0.19.3`, and its bindings are now
  `typescript/` of `dimforge/rapier`, released by tags `js-v*`. npm's record of provenance for 0.20.0 names `js-v0.20.0` at
  `3e12c26`, built by the repository's workflow `typescript-bindings.yml`, the commit of Rapier 0.35.1.
- Rapier keeps no `Cargo.lock`; its build resolves the crates when it runs. The lock was resolved with Cargo's publish time at
  2026-08-08 22:00 UTC, the hour npm's 0.20.0 was built. Every crate whose version npm's module names in the paths of its
  messages is at that version: parry3d 0.30.2, nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, indexmap 2.14.0, hashbrown 0.17.1,
  ena 0.14.4, smallvec 1.15.2, once_cell 1.21.4, js-sys 0.3.104, web-time 1.1.0, and wasm-bindgen 0.2.127. The same paths name
  the standard library of Rust 1.97.1 (commit `8bab26f`).
- rapier.js's TypeScript as its compat build generates it is what npm's was built from: the 34 files in npm's source map are
  the same to the byte. wasm-bindgen's JavaScript is the same to the byte, and the declarations differ only in two forms
  TypeScript 6 writes.
- The template of the bindings' crate pins parry3d 0.29, which the bindings do not use (they reach parry through Rapier's
  0.30.2). It is kept, so that the crates and their features are npm's.
- Rapier's default damping of a multibody hinge is 0.1 in its own units: 0.1 N·m·s a radian with the solver in metres, the
  overdamping D196 and D197 measured, and 1e-7 in millimetres since D199.

**Measured**, on 2026-12-01 in Node 24:
- **The same to the byte.** With BaseHalf's build, without a patch and with `0001`, the reports of the sorter of the
  specification's criterion 10 (6 s), the 36 boxes (5 s), D199's pair of gears and its rack (every tenth step of their
  joints), and the laws' scenes through the command (a double pendulum, a four-bar linkage, a spring, a block on a slope of
  steel, a cylinder rolling) are those of npm's build to the byte, nine reports. The tests of worlds, boards, and the
  workbench's node tests, run with a recorder in front of npm's build and of BaseHalf's without a patch that hashed every
  call to the solver with its arguments and its answer, asked 6,424,754 calls in 155 worlds (5,679,542 in 87, 661,880 in 58,
  and 83,332 in 10): the same with both builds, and 236, 466, and 1,657 tests passing with each. With `0001`, every check
  of the round passes.
- **The build.** From nothing, a new clone and a Cargo home with no crate (84 fetched), 59 s, 51 s of it compiling, and the
  module, its JavaScript, and its notices the same to the byte as the build before it; after a change of Rapier's sources,
  30 to 45 s.
- **Size and speed.** The module 2,135,405 bytes (2,138,664 with `0001`) against npm's 2,048,139; the physics' bundle
  3,020,698 bytes (3,026,701 with `0001`) against 2,903,723. The 36 boxes, 5 s in 3.54 s against 3.54 and 3.57 s with npm's;
  the sorter, 6 s in 2.50 s against 2.53 s; the pair of gears, 1 s in 3.61 s against 3.62 s.
- **A multibody's hinges**, in Rapier alone with the bodies placed as the engine places them (at the world's origin, their
  mass at their centres, their shapes of no density), over 10 s at a step of 1 ms:

| Scene | Multibody | Impulse joints |
| --- | --- | --- |
| D197's one-link pendulum: a rod of 200 mm and 100 g let go 30° below level | no damping: 0.14% of its swing's energy lost, back at its start height within 0.0005 mm in its last second, 45 ms; a damping of 0.1 in Rapier's units (npm's default in millimetres): 0.21% lost; of 0.1 N·m·s a radian (npm's default in metres): it hangs without a swing | 4.5% lost at four substeps, 41 ms; 0.8% gained at 29, 149 ms |
| D197's double pendulum: rods of 200 mm and 100 g let go level, the worst change of its energy against 2 m g L | 6.3% at four substeps, 1.7% at 8, 0.83% at 16, 0.43% at 29 (296 ms); its joints together within 0.0002 mm | 12% at four (67 ms), joints 0.019 mm apart; 0.09% at 29 (272 ms), 0.0005 mm; through the engine, 0.074% at its chain's 29 |
| D197's chain of four links held level by motors of 20 N·m a radian | no drift from 1 s to 60 s; the shoulder sags 1.32° against 1.12° by hand, the next joint 1.28° against 0.63° | D197: within 0.1° of the hand's figure, no drift |
| A hinge's limit at 20°, the rod let go level onto it | held at 20.0002° | |

So a lone hinge as a multibody keeps its swing at the world's four substeps, but a chain of two keeps its energy less well as
a multibody than on impulse joints at the same substeps, and a multibody's motor holds as a spring softer than its stiffness.
The engine keeps impulse joints with D197's substeps for its chains.

**Tests.** None changed: what the engine computes did not change, and it uses no multibody joint. The proofs are the round's
scripts, run once: the reports compared byte for byte, and the recorder of the solver's calls.

**Not done here**, for the rounds that follow, each a change of Rapier's source:
- contact modification: Rapier's own hook that changes a contact's points, normal, friction, and surface speed in the solver,
  given to the bindings, for a belt's surface and for a contact's static and dynamic friction in the solver itself;
- after it, D200's finding on a gear mesh at speed: Rapier foresees contacts from 0.5 mm away and holds each contact's points
  and normal through a step's substeps, so that flanks not yet touching carry force, and a narrower foresight finds contacts
  late. To be changed in the source: a foreseen contact's points and normal worked out again at each substep, or each pair's
  own distance of foresight;
- double precision, Rapier's and parry's crates of `f64` with the bindings;
- the spin held to π/4 a step, lifted for a body;
- a small cylinder's contact as it rolls, in parry;
- a multibody's motor that holds as a spring softer than its stiffness; whether a lone hinge becomes a multibody; and why, in
  Rapier alone, a chain on impulse joints at 29 substeps loses 1.4 to 1.7% of its energy where its bodies stand at their
  centres or have no shape, and 0.09% as the engine places them;
- Binaryen's optimizer, not installed: the module is 4% larger than npm's;
- the owner's review of foldhash and unicode-ident (dependency policy, "Awaiting review");
- the compiler is not pinned by the build; the record names it, and another one gave the same reports here.

## D203 — A contact of two convex shapes that turn against each other is worked out again at each substep, as the narrow phase works it out (NEW, 2026-12-01)

**Decision.**
- **A contact worked out again at each substep.** BaseHalf's Rapier (D201) takes a second patch,
  `build/basehalf/rapier/patches/0002-contacts-at-each-substep.diff`. A contact of two convex colliders without subshapes,
  whose bodies turned against each other by more than 0.01° since the step's start, is worked out again by parry at each
  substep after the first and in each relax pass, as the two shapes stand there: its separation, by which the separation of
  every point of the pair, as the solver follows it from the step's start, is raised or lowered; and, for a pair not in touch
  at the step's start (no point of the narrow phase's at most 0 apart), parry's normal, with the lever arms the narrow phase
  froze. A pair in touch keeps the narrow phase's normal. Every other contact is as Rapier has it.
- **Parry is asked as the narrow phase asks it.** Two support maps, neither of them a ball, are worked out by GJK, and by EPA
  for shapes in each other, started from the normal the narrow phase found for the pair, as Rapier's narrow phase
  (`contact_manifold_pfm_pfm`) starts them from its normal of the step before; balls and other shapes by
  `parry::query::contact`.

[World physics, "Gears"](specs/world-physics.md#gears) and "Rapier, built from its source", are the specification, and
`build/basehalf/rapier/README.md` holds the round's findings and the tries' numbers.

**Why.** The reasons are the author's:
- D200 found where a gear pair's power goes at speed: Rapier works a pair's contact out once a step and follows its points
  through the step's substeps along the normal of the step's start, and teeth at speed carry the points off the facets they
  were found on, so that flanks pushed while their gap was open. D202's trial, the contact worked out again at each substep,
  cut the motor's torque of the pair of module 5 at 600 rpm from 1.036 to 0.193 N·m, its load asking 0.05, and was not
  applied: a wheel on a slope of 0.5° turned 16° more than it rolled, and a cylinder sliding at 30° with a friction of 0.1
  was 7% slow.
- Each part of the trial broke one of them: parry's separation the wheel (13.4° with it alone), parry's normal the sliding
  cylinder (4.1% slow with it alone).
- The cause was how parry was asked. `parry::query::contact` starts GJK, and the EPA that follows it for shapes in each
  other, from the direction between the two shapes' origins. Of a cylinder lying in touch on a face, at the poses of each
  substep, it is exact to a millionth of a millimetre at the median, but in about one query in a hundred it gives the
  cylinder 0.004 to 0.047 mm less deep than it is, where the cylinder is 0.002 to 0.03 mm deep, and in 0.5 to 1% a normal
  turned by more than 0.1°, up to 9.3°. The narrow phase's manifold errs less in depth (0.013 mm at most for the wheel),
  though its normal too turns by over 0.1° in 3% of the wheel's steps, and it is worked out once a step, where the trial
  asked parry again at each substep after the first and in each relax pass. Asked as the narrow phase asks it, from its normal, both tests pass, and the gears keep their gain.
- A pair in touch keeps the narrow phase's normal. It found that normal from the shapes' features, a pair in touch does not
  turn it within the step, and the friction's directions, which stay those of the step's start, stay square to it. With
  parry's normal for every pair, the sliding cylinder was 0.55% slow, within its test's 1%; with this rule it is exact,
  and the gear of module 5 at 600 rpm takes the same 0.193 N·m: the normal that matters there is a foreseen pair's.

**Found.**
- The manifold of a cylinder lying on a face has three points: the two ends of its line of contact and the point GJK found,
  whose feature is unknown, which here lay at one end, twice there.
- The plain change the round began from, a pair in touch keeping the narrow phase's normal and taking parry's separation as
  before, leaves the wheel as it was with the separation alone (13.4°): the wheel is in touch throughout.

**Measured**, on 2026-12-01 in Node 24, with the scripts of `.build/d203/` named in the README: the wheel of
`basehalfWorldBodies.test.ts` (2 s), the sliding cylinder of `basehalfWorldLaws.test.ts`, and D198's gear scenes (10 s at
module 5 with the motor's stall at 10 N·m, 5 s at module 1, teeth of no friction; the free gear for 1 s, how far its middle
strays from its plane once it lies on the floor):

| Try | Wheel on 0.5°: turned past its way (2° allowed) | Cylinder sliding at 30°, μ 0.1 (4.055 m/s² by hand, 1%) | Module 5, 600 rpm | Module 1, 600 rpm | Free gear, module 5 and 1 |
| --- | --- | --- | --- | --- | --- |
| none | 0.14° | 4.056 | 1.036 N·m | 0.056 N·m | 3.78 and 0.75 mm |
| D202's trial | 16.24° | 3.763 | 0.193 | 0.054 | 0.43 and 0.30 |
| its separation alone | 13.43° | 4.056 | | | |
| its normal alone | 0.13° | 3.891 | | | |
| parry asked from the narrow phase's normal | 0.13° | 4.033 | 0.187 | 0.054 | 0.57 and 0.68 |
| a pair in touch keeps the narrow phase's normal | 13.43° | 4.056 | 0.186 | 0.054 | 5.11 and 0.13 |
| both, taken | 0.15° | 4.056 | 0.193 | 0.054 | 0.34 and 0.51 |

With steel's friction, the pair of module 5 at 600 rpm takes 0.525 N·m against 2.49. The pair of module 5 runs 10 s in
5.16 s against 4.65 s without the patch, 11% slower, on the developer's machine.

**Tests.** None changed: the two cylinder tests D202's trial failed hold the patch. With it, the worlds' node tests pass,
237 of 237; the boards' node tests, 466 of 466.

**Not done here:**
- the rest of the gear pair's loss at module 5 and 600 rpm, 0.193 N·m against the load's 0.05; a test that holds the pair's
  torque at 600 rpm;
- the workbench's node tests and the smoke, not run with the patch;
- whether a pair in touch should turn its friction's directions with a normal it takes, which no pair in touch does now;
- the cost, one query of parry for each pair that turned, at each substep after the first and in each relax pass: 11% on
  the pair of module 5, more where many convex pairs turn.

## D204 — A capacitor holds its charge: its voltage a state of the run, carried exactly between the run's moments (NEW, 2026-12-01)

**Decision.**
- **A model `capacitor`.** Between pads 1 and 2, its farads from its `value` (`100nF`, `4u7`, `10µF`) or `farads`; from
  its data sheet, where given, `ohms` (its equivalent series resistance), `volts` (its rated voltage), and `leakage` (the
  current it leaks at `volts`, a resistance across it). A part file may hold it (D196). With none of these it is the ideal
  law, held to no voltage, which the report's `figures` says.
- **Its voltage is a state**, as a winding's current is (D187): C·dv/dt = i. A state is worked out at rest as before, a
  capacitor carrying nothing; within it the circuit is linear on its pieces, and each capacitor sees the voltage at rest
  across its pads and the impedance Z of its way, found by one more pass of the state's own elimination (an ampere drawn
  at its pads, every source at 0), once for each structure on each set of pieces. With its series resistance on Z's
  diagonal, u(t) = u₀ + e^(−(Z·C)⁻¹·t)·(u(0) − u₀): one capacitor alone is e^(−t/τ), τ = Z·C; capacitors that share a way
  are carried together by the exponential of their matrix, by scaling and squaring. One without series resistance across
  what sources hold takes their voltage at once, with their charge; two without it on the same two nets are one. Every
  voltage and current of the state is its value at rest and its answer to what each capacitor carries.
- **Exact, not an implicit step.** Between the run's moments the circuit is linear with sources that hold still, so the
  answer has a closed form; the moments come 25 µs apart in a wave or seconds apart, and an exact answer costs the same
  for any span, where an implicit step costs the span over the smallest time constant (a decoupling capacitor's
  microsecond would take thousands of steps for each millisecond of a wave). Each state's capacitors are worked out from
  their voltages at its start, as a function of the time since, so a run asked at more moments gives the same report.
- **What the run reads.** A pin of the chip on a net a capacitor carries reads its voltage as a Schmitt trigger: high
  from 0.6 of the supply, low up to 0.3, and between, what it read last; `unknown` when read only where its voltage at
  rest lies between. The run finds the moment the voltage crosses the level that changes a reading (exactly for one
  capacitor, by halving otherwise) and makes it a moment of its own; a chip that runs past it stops there. A watched net
  is high and low by its voltage too; a measurement reads the voltage at its moment.
- **`RESET` holds the chip.** In no net, or reached by no source, it is high by the chip's own pull-up. With a voltage,
  the chip is held from 0.2 of its supply down and let go from 0.9 up (VRST, 0.2 to 0.9 of VCC); otherwise a low level
  holds it. The report's `chip.reset` gives the spans.
- **The report.** Each part's most current with the capacitors as they are at each moment of the run's own; a
  capacitor's own most current; the supplies' charges by C·Δu, exactly. A rating is held to what lasts, a part's current
  at rest and with its windings at the voltages at rest, as before; a capacitor to its rated voltage. Power in is power
  out counts what a capacitor stores, its voltage times its current.

[Running a board, "A capacitor"](specs/board-running.md#a-capacitor) is the specification, with "Power over time" for
`RESET` and the law's row in "The laws it keeps".

**Why.** The reasons are the author's:
- The law table marked the RC time constant not yet, and real boards need it: a power-on reset on `RESET`, a button's
  debounce, an RC that turns PWM into a voltage, a timing RC, the bulk capacitor on a rail.
- The run already carries a winding exactly between its moments; a capacitor is the same law turned about (a voltage
  that cannot step, where the winding's current cannot), and the same exactness keeps the report deterministic and the
  closed forms held to rounding, not to a step's error.
- Ratings of current and of heat are a part's for what lasts. The ideal law's peaks are real but short: a button closed
  across a charged 100 nF (its 0.1 Ω) carries 50 A for some 10 ns, and the copper's rating, IPC-2221's, found it; a
  supply of 0.1 Ω into an empty 100 µF gives 110 A at its first instant. Holding ratings to them would find faults no
  board has; holding them to what they were held to before weakens no check.

**Considered.**
- An implicit step (backward Euler) chosen from the smallest time constant: simple for every topology, but its cost is
  each span over the smallest τ, its error first order, and a stiff decoupling capacitor sets the step for the board.
- Each capacitor apart from the others, as each winding is: exact alone, and wrong for a ladder of two filters, which
  the matrix carries exactly; one capacitor alone keeps its closed form.
- A capacitor as a source in the solve at its present voltage: two without series resistance in parallel, or one across
  a supply, hold one node at two voltages, and the structure of the equations would change at every moment. Drawn at
  its pads as a current, it never conflicts, and the state at rest stays as it was.
- A series resistance for every capacitor, so that none is held: a figure no data sheet gave.

**Found.**
- A moment found while the chip ran ended its run there, but each solve sought a new one and the earliest was kept: a
  wave's later edges left the chip stopped at a moment that was no longer one, and the run took that for its end, the
  chip falling behind its board. Each solve's moment now takes the place of the one before, and each run of the chip in
  `advance` goes on after such a moment.
- A capacitor on a button's net starts empty, so the pin reads the button pressed until it charges (RC·ln 2.5): a board's
  start-up, as on the desk. The conveyor given an RC on its START saw a press at its start and ran its belt.

**Measured**, on 2026-12-01 in Node 24, the median of three, a load of 12 to 22 from other worktrees
(`.build/d204/speed.mjs`): the conveyor of `.build/exp/conv`, 3 s with START pressed at 0.5 s, in 0.67 s, 0.68 s at the
base; the printer of `.build/d190/printer`, 5 s idle, in 1.15 s, 1.14 s at the base. Both reports are the base's to the
byte but the sentence of what is not modelled. The conveyor with 100 µF on its 6 V, 100 nF on its 5 V, and 100 nF on its
light's pin, 0.72 s; the same on a supply of 0.1 Ω, whose rail capacitors then carry each of the wave's edges, 0.76 s.

**Tests.** `basehalfBoardCapacitor.test.ts`, eleven: the charge through 10 kΩ into 1 µF, 63.2% at τ and 99.3% at 5τ,
within 1 µV of the closed form, and with 1 kΩ of ESR; the crossing of a level at τ·ln 2.5 to 1e-12 s, and the same
voltage asked at more moments; a ladder of two filters against a step of 0.1 µs, within 1 µV, and the matrix exponential
against its closed form; the power at τ, given against lost and stored within 1e-9, the stored power the rate of ½CV²; a
1 kHz wave through RC, its mean within 2 mV and its ripple within 0.1 mV of the exact and 1% of V·D(1 − D)/(f·RC), at
duties 0.5 and 0.25; 10 kΩ and 1 µF on `RESET` letting the chip go at 23.026 ms, and a reset button; a bouncing button
read once with RC and at every bounce without; the same report however often the runner is asked; the reader's figures
and errors; a capacitor over its rated voltage. Rewritten: the list of models in the reader's error
(`basehalfBoardRunning.test.ts`), which now names `capacitor`. The skill's test holds its new line. With them the boards'
node tests pass, 476 of 476; the worlds', 237; the workbench's, 1658, and 2630 in Electron; the board steps, 3 of 3;
and the smoke suites `worlds` (16 steps) and `boards` (12).

**Not done here:**
- within a state, the pieces of lights, diodes, and regulators are those at rest, so a capacitor that carries a
  regulator's input below its dropout as the power comes on is not followed onto the other piece;
- a capacitor and a winding in one state are carried apart, each with the other as at rest: no LC ringing;
- a rating of a pulse, by its energy against a part's own: a pin into a large capacitor without a resistor is not found;
- logic, a bridge's and a driver's inputs, and a MOSFET's gate read their nets by the levels and the voltages at rest;
- the threshold of `RESET` and the inputs' levels as a Schmitt trigger's are the ATmega328P's, as BaseHalf's authors know
  its data sheet, not read again in this round; the reset pull-up of 30 to 60 kΩ is no element of the solve, and a chip
  held in reset draws nothing.

## D205 — A belt's surface speed and Coulomb's two coefficients are solved inside Rapier, by a hook that sets each contact's friction and surface speed (NEW, 2026-12-01)

**Decision.**
- **A hook of contact surfaces in BaseHalf's Rapier** (`build/basehalf/rapier/patches/0003-contact-surfaces.diff`). Rapier's
  own place for changing a contact before its solver takes it, `PhysicsHooks::modify_solver_contacts`, had no body in rapier.js.
  The bindings give it one, in Rust, reading a table that JavaScript fills, rapier.js's `ContactSurfaces`:
  - each collider's static and dynamic coefficient of friction;
  - each pair of colliders' own two;
  - each collider's surface speed, a vector in the collider's own coordinates, with the outward normal of the face that moves
    and the cosine of the cone about it within which a contact lies on that face.

  For each manifold of a collider in the table (`ActiveHooks.MODIFY_SOLVER_CONTACTS`), the hook sets each solver contact's
  tangent velocity to the difference of the two surfaces' speeds along the contact's surface, the speed the second body's
  surface is to have against the first's, and the manifold's friction to the pair's coefficients or the mean of the two
  colliders', static or dynamic by the contact's slip. `World.step` takes the table. The solver writes each manifold's
  friction impulse of its step, and a pair's contact force event gives it as `totalFrictionForce`.
- **Static or dynamic, by how far a contact has slipped.** A pair of colliders sticks with its static coefficient until it has
  slipped 0.01 mm since it last stood, slides with its dynamic one from then on, and stands again at a step whose slip is
  slower than 0.01 mm/s, D197's rule, now chosen in the solver's hook as each step starts. The slip is how fast the two bodies
  move past each other at the middle of the manifold's points, along its surface, less the difference of the surfaces'
  speeds. How far each pair has slipped is the table's, carried from step to step in Rust, a pair kept only while it slips.
- **Two surfaces meet with the mean** of their two, each coefficient alike, as before; `pairs` give their own.
- **The engine uses it.** A surface of two coefficients, a pair's two, and the speed of a belt's surface go to the table, and the
  solver holds them. **A belt's top is a body of the solver**: its actuator's rotor, a slide along the belt's travel of the
  rotor's inertia seen at the belt's surface, its shapes the belt's, which stand where the belt is while it slides, which turn
  not at all, and which touch only what moves by forces. An actuator that drives a belt takes its top as its shaft, its other
  drives following it, a roller among them. The belt's sides ride the same body and are given its speed back, so they stand. A
  belt that is no actuator's shaft (a second belt of one actuator, or of one joint) stands on the ground, takes the speed of
  its surface as each step starts, and gives its friction to the shaft a step later.
- **Removed**: the run's own force of a belt, the run's correction to the dynamic coefficient a step late, and the copies of
  shapes that held a pair's friction.

[World physics](specs/world-physics.md), "Coulomb's two coefficients", "A belt", and "Rapier, built from its source", is the
specification, and `build/basehalf/rapier/README.md` names the patch and the files it changes.

**Why.** The reasons are the author's:
- Two of the engine's laws were held by its layer around the solver, a step late. A belt was a surface with no friction in the
  solver, and the run gave what lay on its top a force toward the surface's speed: from each contact of the step before, as
  much as would stop the patch's slip in a step by the mass the patch had at its point, up to the static friction times the
  force it pressed with, else the dynamic one, with a torque that held the patch's turn; that force against the belt's travel
  was the motor's load at the next step (D193, D195). And Rapier held one coefficient, the static one, while the run gave back
  the difference to the dynamic one along the slip, as a force in the next step, capped by what would stop the slip in a step
  (D197). Rapier's own source has the place for both, a solver contact's `tangent_velocity` and its manifold's `friction`;
  solved there, each is part of the solver's one solve, equal and opposite, without a step's lag, and sticking is held by the
  solver's own friction.
- **By the slip, not by a speed alone.** Rapier's solver clamps a contact's friction to its coefficient times how hard it is
  pressed in each substep and keeps no state of sticking, so it has no test of its own to take. A speed alone breaks loose a
  block whose contact settles: with the pre-sliding slip taken out, a block of steel let go resting on a slope of 32°, below
  its 33.0°, slid 136.6 mm in 0.4 s. The slip a real dry contact makes before it slides, micrometres, is what lets the solver's
  settling go by.
- **The mean** stays: no law gives two surfaces' friction from each one's; a coefficient is a pair's, which `pairs` hold; the
  tables' metals, 0.4 to 0.65, give nearly the same under any rule of two; and the mean is what every file and the skill say.
- **A belt's top as a body.** With the belt standing and its top given its surface's speed alone, the box's friction was in the solve but
  its reaction reached the motor a step later, and a box heavier than the rotor seen at the belt rang with it: a box of 5 kg on
  a roller of 24 mm, the rotor 3.85 kg there, swung the belt's speed every few steps, and the motor ran to 207.2 rpm of its 200
  with no steady speed. A coupling a step late takes more than it gives where the driven mass is the larger. As a body of the
  solver, its actuator's rotor, the box, the belt, and the motor are one solve, and the same box rides smoothly with the motor
  at 200 rpm on 0.102 A. Taking the belt's top as the shaft of an actuator that also turns a roller puts the trial conveyor's
  belt and its drawn roller (D187) in the solve as well; the roller, placed by its turn, touches nothing in the run.

**Found.**
- Rapier 0.35.1 holds friction and restitution by manifold (its contact materials), not by solver contact, so the hook
  chooses a coefficient for each manifold.
- A cluster of manifolds of one pair (a mesh's triangles) is made anew at each step, its user data with it, so the slip is
  kept by the pair of colliders in the table, not in the manifold.
- The tangent velocity also moves the first body's anchor of friction within the step in Rapier's solver: it is the speed
  the second body's surface is to have against the first's, as Rapier's example of one-way platforms sets it.
- A contact force event's `total_force` is the force the first collider's body gave the second's; the engine's comment said it
  the other way round, and used only its size.
- What a belt's friction pushes against a stop stays pressed there once the belt stands: the belt's static friction holds what
  the stop pushes back with, about 0.3 N of the 0.39 to 0.49 N a parcel of 100 g was pushed with, so a switch it pressed stays
  closed. Rigid bodies pressed together with friction may stand with any force up to its limit; the run's own friction, which
  let go once the belt stood, let the switch open.

**Measured**, on 2026-12-01 in Node 24 with the round's scripts of `.build/d205/`:
- A belt of 75.4 mm a turn at 251.3 mm/s: a box of 1 kg rides it at 0.99994 of its speed and one of 5 kg at 0.99998, each from
  the belt's start, the motor steady at 200 rpm (on 0.102 A with 5 kg); before, 0.99999 and 0.99998, from 0.17 and 0.23 s,
  and with the surface's speed alone the box of 5 kg rang with the motor as above. Held by a stop, a box of 1 kg makes the
  motor draw 0.22800 A more against 0.22829 by hand for 0.5, and 0.18300 more against 0.18263 for a belt and a box of 0.6 and
  0.4. The same with a roller the motor also turns: 0.183 A more, and a box of 5 kg rides with the motor at 200 rpm.
- Coulomb's two coefficients in the solver: steel on steel held at 32°, moving 0.0033 mm in 0.4 s, and sliding at 36° and 40°
  with 0.42000 (2.4329 and 3.1495 m/s², as by hand); the pair of 0.6 and 0.4 held at 29° and sliding with 0.40000 and 0.39999;
  a pull that rises 0.5 N a second holds a block of 100 g to 1.96 µm, sets it off at 1.194 s against 1.177 s by hand, 1.43%
  late, and it slides against 0.40000 of its weight. Before, 0.41999 and 0.40001, and the same set-off.
- The sorter of criterion 10 sorts its part into its bin, the bin's switch closing at 2.628 s against 2.642 s before, its
  firmware's lines the same; the gears of D199 keep their ratio, 2.000067 against 2.000138, and the rack its pinion's
  turn times its radius, 86.24 mm against 86.27.
- A world with no belt, no pair, and no surface of two coefficients gives the same report to the byte as before: the 36
  boxes, a double pendulum, a four-bar linkage, a spring, and a cylinder rolling.
- The module 2,180,879 bytes against 2,163,651, the physics' bundle 3,082,999 against 3,060,017. Before and after in turn,
  three times, under a load average of 17 to 30 from the system's indexing: the 36 boxes 3.78 and 3.82 s (and 3.78 and 3.75 in
  a second round), the sorter 2.58 and 2.57 s, the gear pair 3.76 and 3.43 s, and the rack 4.74 and 3.99 s.

**Tests.** New (`basehalfWorldPhysicsRun.test.ts`): a box held by a stop beneath a belt of two coefficients, the motor
carrying the dynamic friction within 2%; a belt and its roller turned by one motor, the belt's top its shaft, a box of 5 kg
riding with the motor. Strengthened: the belt that carries a box of 1 kg and one of 5 kg holds the motor at its speed with no
overspeed. Rewritten with right expectations: the conveyor's switch, which stays closed after the belt stands
(`basehalfWorldRunning.test.ts`, `basehalfWorldRun.test.ts`); the trial conveyor's supply at full speed, 0.119 A where the
run's friction gave 0.120, and where its steady stretch begins (`basehalfWorldTrialConveyorRunning.test.ts`); the skill
test's words of a belt and of an actuator's shaft.

**Not done here:**
- a belt that is no actuator's shaft feels its load a step late, and rings with a load heavier than its rotor seen at it;
- the in-solver choice of a coefficient within a step: a contact that starts to slip slides with its static coefficient
  through the step it starts in;
- rolling friction; the seam between two fixed objects and a cylinder's contact, which the hook now could change.

## D206 — A capacitor and a winding ring together, a winding's freewheel follows its diodes' curve, and a pulse is held to its part's rating (NEW, 2026-12-01)

**Decision.**
- **One system.** Within a state the circuit is linear on its pieces with sources that hold still, so the voltages of its
  capacitors and the currents of its windings are carried together: the state *x* of each capacitor's voltage and each
  winding's current goes toward *x*₀, the state's at rest, by d*x*/d*t* = *D*·*H*⁻¹·(*x* − *x*₀), whose answer is
  *x*₀ + e^(*D*·*H*⁻¹·*t*)·(*x*(0) − *x*₀). *H* is found by one more pass of the state's own elimination for each capacitor
  (an ampere drawn at its pads) and each winding (a volt more in its row), every source at 0, once for each structure on
  each set of pieces; *D* holds the reciprocals of the capacitances and inductances. Its eigenvalues are the state's
  modes: a series RLC rings at √(1/LC − (R/2L)²)/2π and decays by e^(−Rt/2L). A capacitor alone keeps D204's closed form
  and a winding alone D187's.
- **A motor's turning**, its back EMF, is a source of the state, at the speed of the span's start, held for the span: it
  moves *x*₀, and the state is worked out again at each moment at which a speed changed, by the same plan.
- **An inductor** is a part: its henries by its value (`1mH`, `4u7H`) or `henries`, its resistance `ohms`, its rated
  current `amps`; at rest its resistance, in the levels a resistor's weak join.
- **A winding's freewheel** goes along its diodes' curve: a diode across it by its own, a bridge's two by the diode's law
  through `diodeVolts` at `diodeAmps` (1 A unless given), with `VM`. On each piece the way is a voltage and a resistance, so
  the current is an exponential, exactly, from piece to piece, to 0.
- **A pulse.** The peaks the run computes at its moments, with the capacitors' charge and the windings, are held to what a
  part takes in a pulse: a pin of the chip to its absolute maximum, 40 mA; a diode to its `surge`, given for
  `surgeSeconds`; a MOSFET to its `pulse`, for `pulseSeconds` where given; a capacitor's mean square current over each
  second to its `ripple`. A current above a diode's or a MOSFET's `amps` for longer than its width is said beside it. A part
  that gives no figure of a pulse is held to none, and its `figures` say so. Ratings of what a part takes for good stay
  held to what lasts.

[Running a board, "Capacitors and windings in one state"](specs/board-running.md#capacitors-and-windings-in-one-state),
["A winding"](specs/board-running.md#a-winding), ["A winding's freewheel"](specs/board-running.md#a-windings-freewheel),
and ["A pulse"](specs/board-running.md#a-pulse) are the specification, with the rows of "The laws it keeps".

**Why.** The reasons are the author's:
- D204 carried each capacitor with the windings at rest and each winding with the capacitors carrying nothing. A bulk
  capacitor on a motor's rail was carried as if the motor drew its current at rest at once, and the motor as if its rail
  stood still: the rail fell too fast, and no LC could ring. Between the run's moments the two are one linear system, so
  their exact answer is one exponential, as D204's was for capacitors alone, and a winding is the same law turned about.
- A winding's current through its diodes was held by one voltage, the first point of a diode's curve (0.42 V for a
  1N4001, which drops 0.93 V at 1 A) or 0.8 V a bridge's diode at any current. The run already holds a diode's curve as
  straight pieces; on each, the freewheel is exact, so the curve costs a logarithm a piece and no step.
- D204 held no peak, so a pin into a large capacitor without a resistor was not found. A peak is a fault only by what the
  part takes in a pulse, which its data sheet gives; held to the ratings of what lasts, the ideal law's nanosecond peaks
  would find faults no board has. A pin's absolute maximum is the chip's own figure, which the engine holds.

**Considered.**
- Each winding by its nudge, as before, beside the capacitors' matrix: no coupling, no ringing.
- The motor's speed as a state of the system: its friction is a law of signs and its load a world's, so it is followed at
  the run's moments as before, and the back EMF holds within a span.
- A diode across a motor carried in the system on its piece at rest: it is off at rest, and the piece it carries the
  freewheel on is another, which the pieces at rest do not follow.
- A capacitor's ripple held by its peak: a single charge at power-on would break any ripple rating.

**Found.**
- With windings in the system, a node a winding's way passes moves within a state, as a rail through a supply's
  resistance does while a motor starts; so a chip reads such a net by its voltage, and the run seeks its crossings. A bulk
  capacitor on such a rail and the motor became one group of two, whose crossings, sought by sampling, cost the battery-fed
  conveyor 41% more than at the base; a group of two with two real modes now finds them exactly (two exponentials, which turn
  once at most), and the steps of a search are kept, which brought it to 5%.
- D197's balance read the power at the first instant of a state, where D187 took a winding at its current at rest; in one
  system a winding carries nothing as its first state begins, so the test reads the power once the state is at rest.
- The light's pin of D204's conveyor with capacitors drives its 100 nF directly: 200 mA for microseconds, now `over rating` at
  the pin, as the rule of a pin's absolute maximum says.
- A diode that carries nothing at rest is off on the pieces at rest, so a capacitor behind it alone is not charged through it
  within a state; a rectifier's surge is found where a load keeps the diode on at rest, on its piece there, whose line, drawn
  on, lies above the curve: 63.6 A where the diode's law would give some 79 A.

**Measured**, on 2026-12-01 in Node 24, each the median of three runs of three, alternating with the base, a load of 17 to
27 from other worktrees (`.build/rt/speed.mjs`): the trial's conveyor, 3 s with START at 0.5 s, 0.74 s, 0.69 s at the base;
with its three capacitors, 0.75 s, 0.73 s; on a supply of 0.1 Ω, 0.83 s, 0.79 s; the printer, 5 s idle, 1.21 s, 1.17 s. The
closed forms against the run: a series RLC of 10 ohms, 1 mH, and 10 µF within 1 µV of its step response over 3 ms, ringing at
1378.3 Hz within 1e-5 by its crossings of 5 V, which the run finds within 2 ns of (π − atan(ω/α))/ω, and overshooting by
16.30%; a bulk capacitor of 1000 µF on 6 V and 0.5 ohms through a held motor's start within 1 µV of its closed form, where
D204's way was 0.114 V low at 1 ms; the same started by a firmware through a MOSFET, the held one's rail to a microvolt
through its first millisecond and 2.6 mV above it at 2 ms, as its turning begins; an LC of 10 mH and 10 µF behind a pin's
wave of 25 kHz within 1 µV of a fine step of Runge and Kutta, its mean V·D·100/125 within 1 mV, and its ripple 2.50003 mV
against 2.5 mV by hand at duty 0.5 and 1.87502 mV against 1.875 mV at 0.25; a held motor's freewheel through a 1N4001
within 1 nA of the exact answer on the diode's pieces, ending at 1.0744 ms, 0.02% from the law by a fine step at 1 mA, where
the one drop of 0.42 V ended it at 1.3557 ms, 26% later.

**Tests.** `basehalfBoardRinging.test.ts`, `basehalfBoardFreewheel.test.ts`, and `basehalfBoardPulse.test.ts`, sixteen: the
series RLC, its power, a held and a turning motor's start, an LC of a pin's wave, the systems of capacitors alone and of a
winding alone; the freewheel on the pieces, against the law and the old drop, and through a bridge's diodes into `VM`; a
pin's peak, a diode's surge and its width, a MOSFET's pulse, a capacitor's ripple and a run cut short, the square of a
current alone and in a ladder, the figures of a part without a pulse, and an inductor read and held. Rewritten: the reader's
figures of a capacitor and of a typical diode (`basehalfBoardCapacitor.test.ts`, `basehalfBoardPowerOverTime.test.ts`), the
list of models in the reader's error (`basehalfBoardRunning.test.ts`), the balance at rest (`basehalfBoardPowerBalance.test.ts`),
the conveyor's motor at 0.789 A (`basehalfWorldRunning.test.ts`), and two lines the skill's test holds, beside a test of
the skill's new lines. With them the boards' node tests pass, 492 of 492; the worlds', 237; the workbench's, 1659, and 2631
in Electron; the board steps, 3 of 3; and the smoke suites `worlds` (16 steps) and `boards` (12).

**Not done here:**
- the pieces of lights, diodes, and regulators within a state are those at rest: a capacitor across a motor in its
  freewheel, and a winding whose way opens with nothing to carry it (no spike: its current ends at once);
- a peak between two of the run's moments, the energy of a pulse against a part's curve of surge and width, an
  inductor's saturation, a bridge's peak current, and a winding's freewheel current in its diode's currents;
- the back EMF holds within a span.

## D207 — A sensor chip on a bus is a part file of its register map that reads the world, SPI is a bus of its own, and an SSD1306 shows its pixels (NEW, 2026-12-01)

**Decision.**
- **A part of registers, on I2C or on SPI.** The model `i2c` of D165 and a new `spi` are one part of registers: its
  `registers` by their numbers, each a byte or an object of its data sheet's register map (`name`, `holds` after a reset,
  `only: "read"`, `fields` by their bits, and in a part file `from`). On I2C its `address` is seven bits, or set by a pin
  (`{ "pin": "AD0", "low": "0x68", "high": "0x69" }`), with `multiple` where its register byte has a bit that moves the
  pointer; on SPI its `select` pin (`CS`), the `modes` it takes, the `read` bit and the `multiple` bit of its first byte.
  On both, `hertz` (the fastest clock it takes, a rating), `ready` (its start-up time), `resets` (a field that resets
  every register), and `amps`. A part file may hold it (D196), with the place of each register, field, and quantity.
- **A sensor chip** is such a part with `senses`: each quantity (`acceleration`, `rotation`, `temperature`, `distance`,
  `force`) with the registers of its outputs, their form (`bytes`, `order`, `signed`, `bits`, `left`), and its settings,
  each a number, an expression of its fields, or a table by its fields: `scale`, `zero`, `range`, `rate`, `bandwidth`,
  `delay`, `noise` (a density, so that its deviation follows the bandwidth its configuration chose), `bias`, and `on`.
  It reads at its rate while it is on, through a first-order low-pass at its bandwidth with the rest of its delay before
  it, with a seeded normal noise, held to its range, scaled, rounded, held to its bits, and written in its form; a
  transfer reads the readings as they were when it began, as a burst does. Its quantities are a world's senses
  (`accelerometer` and `gyroscope` set three axes at once, in the chip's directions on its object, `axes`), and on a
  board alone the request's `sense`, a number or an expression of `t` for each; its temperature is its board's body's
  or the air's.
- **SPI is a bus of its own.** A part on it is selected while its select pin's net is low; a transfer runs from the
  select's fall to its rise; a byte in a mode it does not take is `wrong mode`, and it takes nothing of it; two parts
  selected at once are `conflict`; a select or an address pin that no level reaches is `floating`; a clock beyond its
  `hertz` is `over rating`. The chip tells the run the mode and the order of its bits, read from SPCR itself.
- **An SSD1306 is built in**, as `"is": "ssd1306"` on I2C (`address` 60 or 61) or SPI (`CS`, `DC`), with `RES`, `rows`
  64 or 32, and `pump`: it keeps its frame from its commands and data as its data sheet says (its addressing modes, its
  column and page, contrast, on and off, inverse, all on, the segment remap, the start line, the multiplex ratio, the
  scan direction, the offset, the COM pins' configuration against its panel's wiring, and the charge pump), and its
  panel lights a pixel at the strength of its contrast while it is on and its panel has its voltage.
- **Its pixels are seen**: in the board view in the place of its part, in the schematic in the box of its symbol, on a
  world object's face by the world's `displays` (`object`, `part`, `face`, and `size` and `up` where wanted), each
  updated at most 30 times a second by the pages that changed, and in a picture of the command,
  `"pictures": [{ "part": "U5", "at": 0.5, "out": "oled.png" }]`, also for a board of a world (`"part": "pcb.U5"`).

[Running a board, "The buses"](specs/board-running.md#the-buses) is the specification, with "A part of registers",
"A sensor chip", and "A display"; [running a world, "Senses" and "Displays"](specs/world-running.md#displays) for the
world's side.

**Why.** The owner chose breadth on 2026-12-01: "可以做广度". Most prototypes people build now read their sensors and
draw on their screens over I2C and SPI, and a run knew those buses only as bytes to a part of plain registers (D165):
no sensor's register followed the world, no part answered on SPI, and nothing showed a screen. The rule of D196 decides
the shape: a specific sensor is data, the register map its data sheet prints, with each figure's page; what a sensor
reads comes from physical law, the world's quantity through its own scale, range, noise, rate, and filter as its
configuration registers set them; and a display's controller is behaviour, not data, so it is built in as the
microcontrollers are. A register map is how data sheets describe these chips, and it is how firmware sees them: the
part file is the register map an agent copies from the data sheet, and the firmware's mistakes (a sensor left asleep,
the wrong full scale, the wrong SPI mode, a burst read torn by single reads, a display whose charge pump was never
turned on) happen in the run as on the desk.

**Considered.**
- A model for each sensor by its maker's number, as libraries of simulators have: D196 forbids a library of named
  parts, and every such model is code to keep right; a register map is data any agent writes from its data sheet.
- A filter as the data sheet's delay alone, or as its bandwidth alone: the MPU-6050 gives both for each setting and
  neither the filter, so the low-pass at the bandwidth carries the attenuation and the delay before it the rest of the
  stated delay; where the stated delay is less than the low-pass's own, the low-pass's is kept, and the limit is said.
- The noise as a deviation of each reading: a deviation holds at one bandwidth; a density follows the configuration
  that chose the bandwidth, as the MPU-6050's 0.005 °/s for a root hertz gives its 0.05 °/s at 100 Hz.
- A byte in the wrong SPI mode taken shifted by a bit: what a part samples on the other edge depends on its timing,
  which the run does not have; the run says so and takes nothing.
- The SSD1306 as a part of registers whose writes the report lists, as D165 had it: the frame is what a person sees, and
  its commands decide it; only a model of the controller gives the pixels.

**Data sheets.** Read on 2026-12-01 with the fetch and PDF tools, each figure with its page in the part files of the
tests: InvenSense's MPU-6000/MPU-6050 Product Specification revision 3.1 and Register Map revision 4.0; Analog Devices'
ADXL345 data sheet Rev. G; Solomon Systech's SSD1306 Rev 1.1 and its application note of the charge pump, Rev 0.4. The
MPU-6050's `DLPF_CFG` 7 is reserved in its table (RM p. 13) and is written as its 0; the ADXL345's noise of 0.75 and
1.1 counts at 100 readings a second (p. 3) is a density of 414 and 608 µg for a root hertz over its bandwidth of 50 Hz.

**Found**, in the real window on port 9349 with a fixture whose case a servo tilts, and in the tests:
- A sense of a sensor chip showed `0 g` among the numbers of the run: a chip holds three axes, which the numbers now show
  each by its axis (`pcb.U2.x -0.865 g`).
- The schematic drew a display's pixels over its symbol's name, value, and pins' names: its box now keeps room for the
  panel, six steps wide under its title (schematic criterion 15).
- A panel drawn smaller than the screen's pixels lost the lines one pixel wide that firmware draws as a frame: a pixel of a
  panel is a square of its own while it is larger than a pixel of the view, and blended when smaller, in the board view,
  the schematic, and the world's face.
- A world's touch of a button was refused as a part of registers that senses nothing: the check is of parts of
  registers alone (the boards' node test of a world played by a script found it).
- The reader of a register map took the parser of JSON into the engine's own sources, whose stricter check refused it:
  the reader is apart, `basehalfBoardRegisterMapReader.ts`.
- A chip's distance that nothing gives is now nothing in front of it, 4 m within its range, as an analog distance
  sensor reads its far end; an accelerometer of a board alone reads 0 g, as one that falls, which the board view shows as
  a tilt of noise: an open question (running a board, "Unresolved").

**Measured**, on 2026-12-01 in Node 24, with firmware the Arduino command line 1.5.1 built (arduino:avr 1.8.8, the
core's Wire and SPI): the MPU-6050 at ±4 g, ±500 °/s, and 44 Hz, given a tilt of 30° and a turn of 30 °/s, read
`ax` 4069 to 4124 (4096 meant, its noise 21.7 counts), `az` 7067 to 7125 (7094), `gz` 1964 to 1969 (1965), and the air's
25 °C as -3920; given a tilt that turns at 100 °/s, it read late by 3.7 ms on average against the time the firmware
said, its filter's 4.9 ms less the 0.8 ms or so between that time and the burst. The ADXL345 in mode 3 read `DEVID`
0xE5, 0 in standby, 127, 0, 222 at full resolution (128, 0, 221.7), and 32, 0, 56 at 10 bits of 8 g (32, 0, 55.4); in
mode 0 nothing, and `wrong mode`. The SSD1306 drew 1855 pixels from 22 commands and 1072 bytes of data, the same frame on
I2C and on SPI, its picture byte for byte the frame worked out from the sketch. The world: a servo tilted the case 0 to
59.69° about x, the chip turned a quarter on its board; the world gave it -0.8636, 0, 0.5049 g in its own directions
at the end, its firmware read 60 and wrote it on the display; without `axes` it read 0 throughout. While the case moves
the firmware's readings are 0 to 3.5° behind the joint, 1.6° on average: the servo moves the case a step every 20 ms and
rings, and the chip reads that acceleration, up to 0.05 g, too; the world's acceleration at the chip follows the case's
turn within 0.07° on average. A run of 4.5 s of the world takes 1.8 s.

**Tests.** `basehalfBoardRegisterParts.test.ts`, nine: the part files of the MPU-6050 and the ADXL345
(`basehalfBoardTestSensorChips.ts`) read with each register, field, and quantity and its place; each wrong thing of a
part of registers at its place (criterion 107); I2C and SPI byte by byte with a chip played by a script (108); the
MPU-6050's readings through its scale, range, filter, and noise, a step through its filter, and its reset (109); a
distance nothing gives; `sense` refused in words. `basehalfBoardDisplay.test.ts`, nine: the SSD1306's addressing modes,
its panel as modules mount it, its COM pins, offset, start line, and multiplex ratio, inverse, all on, and contrast, its
charge pump, a panel of 32 rows and its reset, and its two buses. `basehalfBoardSensorChipsRunning.test.ts`, six, with
the firmware of `basehalfBoardSensorChipsFirmware.ts` (criteria 109 to 112), and `basehalfWorldSensorChipRunning.test.ts`,
three, with that of `basehalfWorldSensorChipFirmware.ts` (criterion 46), each HEX file beside its sketch. The readers of
`displays` and of `axes` (`basehalfWorldRunFile.test.ts`, criterion 47); where a panel lies on a face
(`basehalfWorldDisplayPlace.test.ts`); the room of a display in its symbol and its pixels drawn there
(`basehalfBoardSchematicSymbols.test.ts`, `basehalfBoardSchematicDrawing.test.ts`, schematic criterion 15); a display in
the board view's drawing (`basehalfBoardDrawing.test.ts`); the skill's new lines. Rewritten, for what this round changed:
the report's SPI `mode`, the words of an I2C address, of a register's byte, and of `registers`, and the fields of `i2c`
(`basehalfBoardBus.test.ts`, `basehalfBoardBusRunning.test.ts`, `basehalfBoardMegaRunning.test.ts`); the list of models
(`basehalfBoardRunning.test.ts`); the top fields of a world with `displays` (`basehalfWorldReader.test.ts`); the fields
of a picture with `part` (`basehalfWorldRunPictures.test.ts`); the skill's display on I2C and its table
(`basehalfAgentSkill.test.ts`). With them the boards' node tests pass, 500 of 500; the worlds', 241 of 241; the
workbench's, 1661, and 2633 in Electron; the board steps, 3 of 3; and the smoke suites `worlds` (16 steps) and
`boards` (12). In the real window on port 9349, with the fixture of `.build/d207/ws`: the tilt world running,
the case at 33° and at 60° with TILT and the degrees on its face and the chip's three axes among the numbers, and at
Stop the face its own colour again; the board view and the schematic of the tilt's board and of the pattern's board
running, the frame, the checkerboard, and BASEHALF in the module's place and in its symbol's room.

**Not done here:**
- a register map's own behaviour beyond its registers: a program in the chip, a FIFO, an interrupt line, a flag a read
  clears, a self-test; pressure as a quantity of the world; parts that write in pairs of an address and a byte;
- displays other than the SSD1306 and a scroll that moves; a read of the SSD1306's status, which its serial modes do not
  give;
- what a board alone senses where nothing gives it a quantity (falling, or lying on the desk), one choice for analog
  sensors and chips together;
- the world's gravity is 9810 mm/s² and an accelerometer's g 9806.65, so one at rest reads 1.00034 g: older than this
  round, and left as it is.
