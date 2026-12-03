# Specifications in development and source-tree isolation

Status: Active (source-tree guard revised 2026-09-27 for D35–D37; the required
development sequence replaced 2026-12-03 by D216)

This specification defines how specifications are used in the development of
BaseHalf and what the guide for coding agents holds. It also separates the
BaseHalf source tree from the user workspaces in which the product keeps
`.bh/` project metadata and runs its legacy cleanup.

## Goals

- Keep required behavior, the reasons for it, and the checks that hold it
  findable without a conversation's history.
- Give coding agents one short guide that is always loaded, and leave every
  other development document to be opened when a task needs it.
- Say what only the project knows, and leave how a task is done to the person
  or the agent doing it.
- Prevent BaseHalf from initializing its own source directories as product
  workspaces.
- Keep `.bh/` data, including legacy focus files, from influencing work on
  BaseHalf itself.

## Non-goals

- This specification does not define product behavior in normal user
  workspaces. [Workspace state and legacy cleanup](workspace-state-and-legacy-cleanup.md),
  [reference graph](reference-graph.md), and
  [agent launch context](agent-launch-context.md) own it.
- It does not replace decision documents. Decisions record why a direction was
  chosen; specifications define the behavior that the current implementation
  must satisfy.
- It does not prescribe the steps of a task: what to read first, when to plan,
  or how to review. Those are for the person or the agent doing it.

## How specifications are used

A specification under `docs/specs/` says what BaseHalf must do in one topic,
with acceptance criteria that a test or a named check by hand can show. A
conversation, a plan, a decision, or the code as it is does not replace it.
Where code and its specification differ, one of them is wrong, and the change
that finds the difference corrects the wrong one.

A change of required behavior changes the owning specification in the same
commit as the implementation, or in an earlier one.

### When the specification comes first

The specification is written or changed before the implementation when a
change

- sets behavior that no specification covers yet, in more than a detail;
- changes a file that BaseHalf keeps in a user's workspace, or its format: a
  file under `.bh/`, a note's frontmatter, a document BaseHalf saves;
- changes what agents or other programs rely on: the skill, the selection
  record, the command line, the install command, the update feed;
- spans several features; or
- cannot be taken back after a release.

Such a specification settles the scope, the states a user can see, what
happens on failure and cancellation, and the acceptance criteria before code
is written against it. Files and contracts outlive the code that wrote them,
and a direction taken across several features costs more to take back than to
write down first.

### When the code comes first

A fix that restores specified behavior, a refactor that changes none, a test,
a change of tooling, and a correction of a document start from the code.

Before a fix is designed, what the owning specification says about the
behavior is read, with the specification of each shared contract that the
change touches. Details were decided there that the code does not show: what
is saved before a file is replaced, which step an undo takes back, what is
written before Card Detail closes. The shared contracts are:

- [mirror file resilience](mirror-file-resilience.md), when a file under
  `.bh/` is written, moved, or deleted;
- [exact undo](exact-undo.md), when something is deleted or a step can be
  undone;
- [following moved items](following-moved-items.md), when a file is renamed or
  moved, in BaseHalf or outside it;
- [opening and closing Card Detail](card-detail-opening.md) and
  [where the keyboard returns](keyboard-return.md), when Card Detail closes or
  the keyboard goes elsewhere.

### What holds a change

What will show that a change works is decided before the change is made, and
it runs: a unit test, a step of the smoke, or a script. What only a window can
show is a check by hand that the specification's verification section names.
[Verification and delivery](../harness/verification-and-delivery.md) has the
commands.

## Specification location and format

- Public product and engineering specifications live under `docs/specs/`.
- Development documents that apply across specifications live under
  `docs/harness/`: the index of every specification and development document,
  the architecture invariants, code organization, the development host, and
  verification and delivery.
- Internal specifications may live under an appropriate directory in
  `private-docs/`. The index names an internal document that current work
  depends on.
- A specification is ordinary Markdown. It does not use `.bh/` mirror YAML or
  require YAML frontmatter.
- Prefer one owned topic per document. Link related specifications and decision
  documents instead of copying their contents.

A specification contains, as applicable:

- status and ownership;
- problem and goals;
- scope and non-goals;
- terminology and source of truth;
- required behavior and complete UI or lifecycle states;
- persistence, security, and compatibility boundaries;
- failure, cancellation, retry, and recovery behavior;
- acceptance criteria and verification;
- unresolved questions that block implementation.

## BaseHalf source-tree boundary

The repository root is BaseHalf's implementation source tree, not a user
workspace, also when it is opened directly as the development host's
workspace. It is VS Code's tree with BaseHalf's code inside it (D158). Until
D158 that tree was the folder `vscode-base/`, a second source tree; a worktree
of a branch made before D158 still has it, with its own marker.

The root must track `.basehalf-no-workspace-setup`. Presence of this
marker in a workspace folder root is the authoritative opt-out from the product
workspace writes listed below. Markers in subdirectories have no effect, and a
folder whose marker existence cannot be determined is treated as marked.

These services honor the marker:

- **Legacy cleanup** writes nothing in a marked folder and returns
  `skipped: 'marker'`. It deletes no earlier `.bh/` artifact and offers no
  root agent-file removal there
  ([workspace state and legacy cleanup](workspace-state-and-legacy-cleanup.md#legacy-cleanup)).
- **Migration** of legacy badge pairs does not run
  ([reference graph](reference-graph.md#source-tree-guard)).
- **Sidecar writes**: BaseHalf writes no `upstream.yaml` and refuses
  connections whose target needs a sidecar store, a generation card included.
  An explicitly requested Markdown upstream edit is an ordinary user edit; it
  writes only that store, with no `canvas.yaml` anchor row, no `adhd.yaml`,
  and nothing else under `.bh/`. The rename refactor always prompts.
- **Generation information**: BaseHalf writes no `generation.yaml`, no
  `made.yaml`, and no task record, so no draft is created and no card
  generates there ([generation cards](generation-cards.md)).
- **Legacy record**: BaseHalf writes no `.bh/legacy-references.yaml`.
- **Git's exclude file**: BaseHalf adds nothing to a repository's `info/exclude`
  ([files the system makes](../git-scm-github-gitgraph.md#files-the-system-makes)).
- **Agent launch context**: Agent Area sessions whose workspace has any marked
  folder receive no BaseHalf launch instruction
  ([agent launch context](agent-launch-context.md#scope)).

BaseHalf writes no `.bh/current_focus.yaml`, `focus.yaml`,
`.bh/agent-harness/`, a BaseHalf section in `AGENTS.md` or `CLAUDE.md`, a new
root agent guide, or a `.gitignore` edit in any workspace (D35, D36). Canvas
viewports live in VS Code workspace storage, outside the tree.

**Known gap.** The passive canvas layout (`canvas.yaml`), appearance, and ADHD
writers do not consult the marker; the reference graph lists this as a
non-goal. Moving cards, changing a card's appearance, or marking reading aids
in a source directory opened as a workspace can still write `.bh/mirror/`
there. The disposable-fixture rule below is what keeps the source trees clean.

The gap covers only what a user action writes. The places that BaseHalf
chooses for cards by itself are never written in a marked folder: showing a
canvas there writes nothing
([canvas card placement](canvas-card-placement.md#when-a-place-cannot-be-saved)).
A card that the user moves there saves the places of that canvas with it.

Coding agents working on BaseHalf must not read or follow any `.bh/` data found
in these source directories, including legacy `current_focus.yaml` or
`focus.yaml` files. Such data is accidental generated contamination, not
development context or product truth. Agents should report it and remove it
only when the user authorizes cleanup.

Development launches, smoke tests, and legacy cleanup or migration tests must
use disposable fixture workspaces. They must never exercise product workspace
behavior against the repository root. A fixture workspace lives outside the
repository, as a user's own workspace does. It never lives inside the
repository, not even in an ignored directory such as `.build/`.

## The guide for coding agents

`AGENTS.md` at the root is the one guide loaded into every session of a coding
agent. `CLAUDE.md` holds only the line that imports it, for the agent that
reads that name. Both are written by hand. BaseHalf writes instructions into
no workspace's `AGENTS.md` or `CLAUDE.md` (D36), and the marker keeps legacy
cleanup from offering to edit these two files.

The guide holds what an agent cannot work out from the code and needs in most
tasks:

- what the repository is and where BaseHalf's own code is;
- the prohibition on setting up the source tree as a workspace;
- which document answers which kind of question, and which specifications
  hold contracts that many features share;
- when a specification comes first;
- the commands of the everyday checks, and what makes them fail in an agent's
  shell;
- the rules of delivery that are easy to miss.

It holds no route that must be followed before work, no summary of the
architecture, no subsystem contract, no index of decisions, and no history,
and it has fewer than 120 lines. A rule is added when work went wrong without
it, and removed when it no longer changes what an agent does.

Every other development document is opened when a task needs it, and none
requires another to be read first:

1. `docs/harness/README.md` has a line for every specification and
   development document, saying what it covers.
2. `docs/specs/` defines required behavior and acceptance criteria.
3. `docs/harness/` holds the architecture invariants, code organization, the
   development host, and verification and delivery.
4. `docs/decisions.md` and `private-docs/decisions/` record why directions were
   chosen and preserve historical alternatives.

The `.bh/agent-harness/` that earlier releases installed into user
workspaces is a different, retired system (D36). The product no longer
installs it, and legacy cleanup removes the files it wrote. It must never be
used as the development harness for BaseHalf's own source tree.

## Acceptance criteria

- Opening the repository root in BaseHalf does not change any file.
- Opening the source tree adds no `.bh/`, generated `CLAUDE.md`, injected
  workspace-hint block, or `.gitignore` edit. The passive layout, appearance,
  and ADHD writers remain the known gap described above.
- Installing the source tree's dependencies writes nothing into `.claude/`:
  VS Code's instructions and skills for its own agents are not in the tree, and
  no link to them is made.
- Coding agents use this repository's specifications and decisions as context,
  never `.bh/` data or legacy focus files.
- `AGENTS.md` has fewer than 120 lines and requires no document to be read
  before work starts. `CLAUDE.md` is the one line `@AGENTS.md`.
- The guide does not enumerate the decisions or copy architecture, delivery,
  or subsystem contracts.
- `docs/harness/README.md` has a line for every file directly under
  `docs/specs/`, for the folder of the providers, and for every other document
  of `docs/harness/`.
- Every link from one of the development documents to another leads to a file
  that exists and, where it names one, to a heading that the file has.
- A change of required behavior comes with the change of its specification, in
  the same commit or after it.
- Development-only guidance lives in `docs/harness/`; BaseHalf no longer
  generates `.bh/agent-harness/` in any workspace.
- The harness documents a development-host launch that opens a disposable
  fixture workspace outside the repository, and that procedure never opens the
  repository root as a product workspace.
- Normal user workspaces without the opt-out marker follow
  [workspace state and legacy cleanup](workspace-state-and-legacy-cleanup.md)
  and [reference graph](reference-graph.md).
- In a marked folder, legacy cleanup returns `skipped: 'marker'` and changes
  nothing, migration does not run, no sidecar or legacy-record file is written,
  and Agent Area sessions receive no launch context.

## Verification

- Confirm the opt-out marker file is tracked at the root.
- After a change of the guide, of the index, or of a link between documents,
  run `npm run basehalf:docs-check`. It fails when the guide has 120 lines or
  more, when `CLAUDE.md` holds more than the import, when a specification has
  no line in the index, and when a link leads nowhere. GitHub's CI runs it.
- Exercise the marker tests of legacy cleanup, migration and sidecar writes,
  and the agent launch configuration.
- Run a development-host smoke with the repository root protected, then
  confirm `git status` remains unchanged.
- After `npm ci`, confirm that `.claude/` holds no `CLAUDE.md` and no `skills`
  link.
