# Rapier, built from its source

This folder builds Rapier, the solver of a running world's physics
([docs/specs/world-physics.md](../../../docs/specs/world-physics.md), "Rapier,
built from its source", D201), from its source: its WebAssembly module and the
JavaScript of its bindings, rapier.js, as rapier.js's deterministic compat
build makes them. Rapier is Dimforge's rigid-body physics, under the Apache
License 2.0, with parry for its geometry and nalgebra for its algebra, and its
bindings are made by wasm-bindgen.

| File | What it is |
| --- | --- |
| `Cargo.toml` | The bindings' crate for three dimensions and determinism: rapier.js's template as its `prepare_builds` writes it for `-d dim3 -f deterministic`, with the release profile and the patch of the bindings' workspace. |
| `Cargo.lock` | Every crate it is built from, at its version and checksum. |
| `build.sh` | Fetches Rapier at the pinned commit, applies the patches to a copy, compiles it, makes its JavaScript, and writes the files below with their record and notices. |
| `notices.mts` | Writes the notices of everything the module holds, and holds each crate's licence to the [dependency policy](../../../docs/dependency-policy.md). |
| `patches/` | BaseHalf's changes to Rapier's sources, each a diff against the pinned commit (below). |

The sources are not in this repository. What the build writes is, under
`extensions/basehalf/physics-engine-src/rapier/`:

| File | What it is |
| --- | --- |
| `rapier.wasm` | The module. |
| `rapier.js` | rapier.js's API with wasm-bindgen's JavaScript, one module; its `init` takes the module's bytes from the bundle that takes it in. |
| `rapier.d.ts`, and those it names | rapier.js's declarations. |
| `rapier.json` | What they were built from, and the module's hash. |
| `rapierNotices.txt` | Rapier's licence and those of the crates the module holds. |

`extensions/basehalf/esbuild.physicsEngine.mts` takes `rapier.js` and the
module into the physics' bundle, the module's bytes within its JavaScript, and
copies the notices beside it.

## Building again

```sh
sh build/basehalf/rapier/build.sh
```

It needs on `PATH`:

- `cargo` and `rustc` with the target `wasm32-unknown-unknown` (from
  https://rustup.rs, then `rustup target add wasm32-unknown-unknown`);
- `wasm-bindgen` at the version of the crate in the lock,
  `cargo install wasm-bindgen-cli --version 0.2.127 --locked`;
- `node`, with the repository's `node_modules` installed (TypeScript at the
  root, esbuild in `extensions/`).

Without `BASEHALF_RAPIER_SOURCE` it fetches the pinned commit into
`.build/rapier/source`; with it, it uses that checkout. In both cases it stops
unless the checkout is at the pinned commit. It copies what is compiled into
`.build/rapier/work`, applies the patches there, and compiles with
`cargo build --release --locked` into `.build/rapier/target`, so that the lock
cannot change. It stops when a crate's licence is outside the dependency
policy and not named in `notices.mts` for review.

A build from nothing, a new clone and a Cargo home with no crate in it
(84 crates fetched), took 59 s on the developer's machine, 51 s of it
compiling; a build after a change of Rapier's sources, 30 to 45 s. Built again
from the same sources by the same tools, from nothing and into another Cargo
home, the module, its JavaScript, and its notices were the same to the byte.

## What is pinned

| | |
| --- | --- |
| Rapier and its bindings | https://github.com/dimforge/rapier, tag `js-v0.20.0`, commit `3e12c2679cb1940a876bde93af9cec0cf2f57944`: rapier3d 0.35.1 (`src/`, `crates/rapier3d/`) and rapier.js 0.20.0 (`typescript/`). npm's record of provenance for `@dimforge/rapier3d-deterministic-compat` 0.20.0 names this commit, built by the repository's workflow `typescript-bindings.yml`. |
| The crates | from crates.io, by `Cargo.lock`: 67 crates compiled into the module, among them parry3d 0.30.2, nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, simba 0.10.2, libm 0.2.16, and wasm-bindgen 0.2.127. |
| wasm-bindgen's command line | 0.2.127, the version of the crate. |
| Rust | any version that compiles the sources (they ask 1.86 at least); the record names the one that built the module. npm's 0.20.0 was built by 1.97.1, the module checked in by 1.100.1, and every world request gives the same report to the byte with both. |

rapier's repository keeps no `Cargo.lock`, and its build resolves the crates
as crates.io stands when it runs. This lock was resolved as crates.io stood
when npm's 0.20.0 was built, with `cargo generate-lockfile -Zunstable-options
--publish-time 2026-08-08T22:00:00Z`, an option Cargo 1.100 has only on its
nightly channel, which `__CARGO_TEST_CHANNEL_OVERRIDE_DO_NOT_USE_THIS=nightly`
let the stable Cargo take once, to write the lock. Every crate whose version
npm's module names in its messages (parry3d, nalgebra, glam, glamx, indexmap,
hashbrown, ena, smallvec, once_cell, js-sys, web-time, wasm-bindgen) is at the
version it names. A change of a crate's version is a change of this lock,
made with `cargo update` in the copy and taken back here, and measured as a
patch is.

## What differs from npm's build

The same sources and the same crates, built the way rapier.js's own scripts
build them (`typescript/builds/prepare_builds` and `typescript/rapier-compat`),
but for these, none of which changes what the module computes:

- **No `wasm-opt`.** rapier.js's build runs Binaryen's optimizer over the
  module with `-O4`. It is not installed here; the module is 2.14 MB against
  npm's 2.05 MB, and the physics' bundle 3.02 MB against 2.90.
- **The compiler** may be another version of Rust (above).
- **esbuild bundles** rapier.js's TypeScript, in place of rollup with its
  TypeScript plug-in and terser, and **the module's bytes reach `init` from
  the bundle**, which holds them within its JavaScript, in place of base64
  in rapier.js's file and base64-js to decode it. rapier.js's own `init.ts`
  of the compat package is replaced by one that takes the bytes; its other
  TypeScript is compiled as it is published.
- **The paths of the sources** in the module's messages are written as
  `/rapier` and `/cargo/registry/src`.
- **One manifest.** The template's crate and its workspace's profile and patch
  are in one `Cargo.toml`, with the same resolver.

## BaseHalf's changes

Each change is a patch in `patches/`, a diff against the pinned commit, applied
in the order of the names to the copy in `.build/rapier/work`, never to the
checkout. A patch adds, at the top of each file it changes, a line that says
BaseHalf changed the file and names the patch, as section 4(b) of the Apache
License 2.0 asks, and says in its own comments what it changes and why. The
record names each patch with its hash, and the notices name the files changed.
To make one: run the build, change the files in `.build/rapier/work`, and take
`diff -ru` of the changed files against the checkout's into a new patch.

A new version of Rapier is taken with each patch applied again or dropped
because Rapier has it, and with the reports of the world requests compared
before and after.

| Patch | What it changes | Why |
| --- | --- | --- |
| `0001-multibody-hinges.diff` | `src/dynamics/joint/multibody_joint/multibody_joint.rs`, `typescript/src/dynamics/multibody_joint.rs`, `typescript/src.ts/dynamics/multibody_joint.ts` | A joint of a multibody had a damping of 0.1 in Rapier's units on each free angular coordinate, which nothing in JavaScript changed, and no motor or limit in JavaScript (D196, D197). A joint now has no damping until it is given one, `setDamping` and `damping` of a multibody's joint read and set it, and a hinge's or a slide's multibody joint takes its limits (`setLimits`) and its motor (`configureMotorModel`, `configureMotor`, `configureMotorVelocity`, `configureMotorPosition`, `setMotorMaxForce`) as an impulse joint does. The engine uses no multibody joint yet, and every report is the same to the byte with it (D201). |
