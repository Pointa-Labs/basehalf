# BaseHalf

The guide for people and coding agents developing BaseHalf itself. `CLAUDE.md`
only imports it.

## The repository

The repository is VS Code's source tree with BaseHalf's code in it (D158).
BaseHalf's own code is in `src/vs/workbench/basehalf/`,
`src/vs/platform/basehalf*/`, `extensions/basehalf/`, `scripts/basehalf-*`, and
`build/basehalf/`; beside the tree are `docs/`, `skills/`, and
`packages/install/`. The rest is VS Code's: a change there is small and is
marked with a `// BaseHalf:` comment.

## Never set up the repository as a workspace

The root is a source tree, not a BaseHalf workspace. Keep its tracked
`.basehalf-no-workspace-setup` marker. Never initialize it, create or change
`.bh/` in it, or use any `.bh/` YAML found in it as context. A development
host, a smoke run, and a setup test open a disposable fixture workspace outside
the repository
([source-tree boundary](docs/specs/spec-driven-development.md#basehalf-source-tree-boundary)).

## Documents

Open a document when the task needs it. None has to be read before work
starts. Most are long: find the sections for what you change by their
headings, and read those sections whole.

- `docs/specs/`: what BaseHalf must do, one topic per file. The
  [index](docs/harness/README.md) has a line for each.
- `docs/decisions.md`: why, by number (`## D82`). It is about 1.1 MB: search
  it, never read it whole.
- [Code organization](docs/harness/code-organization.md): where new code goes
  and which folder may import which. A new behavior of the canvas is a folder
  of its own under `canvasContrib/`, not more code in the canvas. eslint
  enforces the order of the folders.
- [Architecture invariants](docs/harness/architecture-invariants.md): what
  holds across features, and what counts as done.
- [Development host](docs/harness/development-host.md): running from source.
- [Verification and delivery](docs/harness/verification-and-delivery.md):
  every check by kind of change, the commit hook, CI, pushing, and releases.

## Specifications

The specifications are the record of required behavior. Where code and its
specification differ, one of them is wrong: find out which before building on
either. A change of required behavior changes the specification in the same
commit.

Write the specification before the code when a change

- sets behavior that no specification covers yet, in more than a detail;
- changes a file that BaseHalf keeps in a user's workspace, or its format
  (`.bh/`, a note's frontmatter);
- changes what agents or other programs rely on (the skill, the selection
  record, the command line, the install command, the update feed);
- spans several features, or cannot be taken back after a release.

A fix that restores specified behavior, a refactor, a test, and tooling start
from the code
([how specifications are used](docs/specs/spec-driven-development.md#how-specifications-are-used)).
Before a fix is designed, read what the owning specification says about the
behavior, and each of these that the change touches. Details were decided
there that the code does not show.

- A file under `.bh/` is written, moved, or deleted:
  [mirror file resilience](docs/specs/mirror-file-resilience.md).
- Something is deleted, or a step can be undone:
  [exact undo](docs/specs/exact-undo.md).
- A file is renamed or moved, in BaseHalf or outside it:
  [following moved items](docs/specs/following-moved-items.md).
- Card Detail closes, or the keyboard goes elsewhere:
  [Card Detail](docs/specs/card-detail-opening.md),
  [the keyboard](docs/specs/keyboard-return.md).

## Checks

Decide what will show that a change works before making it: a unit test, a
step of the smoke, or, for what only a window shows, a check by hand that the
specification names. Then run it.

```bash
npm run typecheck-client
./scripts/test.sh --run src/vs/<path>/<name>.test.ts
./scripts/test.sh --runGlob "vs/workbench/basehalf/**/*.test.js"
npm run basehalf:smoke-no-compile -- --suite canvas,cardDetail
```

- Use the Node of `.nvmrc`. In an agent's shell, `unset ELECTRON_RUN_AS_NODE`
  before the unit tests or a development host.
- The unit tests run `out/`, not `src/`. Unless `npm run watch` is running,
  run `npm run transpile-client` first.
- The suites of the smoke: `workbench`, `canvas`, `cardDetail`, `navigation`,
  `worlds`, `boards`, `video`.
- The commit hook checks the staged files. Fix what it finds, and never pass
  `--no-verify`.

## Delivery

- Done means usable: the normal, empty, loading, error, and cancelled states
  that apply work, and nothing is a dead control, fake data, or a seam that
  only holds a TODO (D23).
- A local commit is not permission to push. Push only when asked. Before a
  push, eslint, the type check, and the whole unit suite pass; after it, read
  CI's result for the pushed commit.
