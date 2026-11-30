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
`/tmp/basehalf-rapier/work`, applies the patches there, and compiles with
`cargo build --release --locked` into `/tmp/basehalf-rapier/target`, so that the lock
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
in the order of the names to the copy in `/tmp/basehalf-rapier/work`, never to the
checkout. A patch adds, at the top of each file it changes, a line that says
BaseHalf changed the file and names the patch, as section 4(b) of the Apache
License 2.0 asks, and says in its own comments what it changes and why. The
record names each patch with its hash, and the notices name the files changed.
To make one: run the build, change the files in `/tmp/basehalf-rapier/work`, and take
`diff -ru` of the changed files against the checkout's into a new patch.

A new version of Rapier is taken with each patch applied again or dropped
because Rapier has it, and with the reports of the world requests compared
before and after.

| Patch | What it changes | Why |
| --- | --- | --- |
| `0001-multibody-hinges.diff` | `src/dynamics/joint/multibody_joint/multibody_joint.rs`, `typescript/src/dynamics/multibody_joint.rs`, `typescript/src.ts/dynamics/multibody_joint.ts` | A joint of a multibody had a damping of 0.1 in Rapier's units on each free angular coordinate, which nothing in JavaScript changed, and no motor or limit in JavaScript (D196, D197). A joint now has no damping until it is given one, `setDamping` and `damping` of a multibody's joint read and set it, and a hinge's or a slide's multibody joint takes its limits (`setLimits`) and its motor (`configureMotorModel`, `configureMotor`, `configureMotorVelocity`, `configureMotorPosition`, `setMotorMaxForce`) as an impulse joint does. The engine uses no multibody joint yet, and every report is the same to the byte with it (D201). |

## Work in progress: a contact through a step's substeps (D202)

The round that looked for why a contact Rapier foresees pushes while its gap is still open (D200) left a patch that is
not applied, `0002-contacts-at-each-substep.diff`, kept with its scripts and their logs in `.build/d202/` of the worktree
it was made in, outside the repository and outside `patches/`, so that `build.sh` does not take it in. The engine uses none of it. To build with it,
copy it into `patches/`; the scripts and logs named below were in `.build/d202/` unless said otherwise.

- **How Rapier follows a contact through the substeps.** The narrow phase works each pair's contacts out once a step, at
  the poses of its start, and keeps a point when the shapes are closer than the prediction distance (0.5 mm here):
  `src/geometry/narrow_phase/pair_update.rs`, `keep_solver_contact`, where it also freezes each point's lever arms at
  the midpoint of its two contact points (`solver_dp1`, `solver_dp2`). The solver's contact builder
  (`src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs`, the friction model rapier.js uses) keeps
  that midpoint as a point of each body, and in each substep's `update` moves the point's separation on by the two
  points' motion along the normal of the step's start: `dist = info.dist + (p1 - p2)·dir1`. The speculative part,
  `rhs_wo_bias = max(dist, 0) / dt`, lets the point push as soon as the bodies approach faster than that separation
  closes in the substep; the relax pass (`refresh_rhs_wo_bias`) does the same at the poses after the substep's move,
  so a point also pushes when its gap would close in the next substep. The normal and the lever arms are those of the
  step's start throughout. Recycling of contacts across steps is off for every shape of the engine (its hook, D195).
- **What that separation is worth for teeth at speed** (`tracked.mjs`: each tooth pair's points after a step, the
  solver's separation worked out again at the start of each substep with the bodies' poses between the step's start
  and end, against parry's separation of the two teeth at the same poses; module 5, 600 rpm, 0.5 s): it falls short of
  the teeth's by more than 0.02 mm in 3.5%, 11%, and 20% of the tooth pairs at the second, third, and fourth substep,
  by 0.011, 0.044, and 0.091 mm at the 95th percentile, and runs past it by up to 0.03 mm (5th percentile at the fourth
  substep). The teeth slide along each other about a millimetre a step: the two points leave the facets the narrow
  phase found them on. Turning the normal with either body does not close the shortfall.
- **Which pushes are open** (`substeps.mjs` with the logging patch `0003-debug-log.diff`, kept in `.build/d202/`): of
  the impulse of the pair's points, 26% came from points met at the substep's start (within 0.025 mm), 41% from points
  open at its start that met in its move, and 33% from points still open by more than 0.025 mm after the move, most in
  the last substep: by the shortfall above, and by the relax pass.
- **Measured** (`results.txt`: `contacts.mjs`, D200's pair at module 5 and 600 rpm, a stall of 10 N·m, teeth of no
  friction, the motor's mean torque over 0.8 s from 0.2 s, against the load's 0.05 N·m): 1.18 N·m as the engine is.
  - No warm start for a point open at its substep: 1.20. Dropping a foreseen point once the bodies turned 1° against
    each other (`0002-experiment-drop.diff`): 1.12, with teeth found late, 0.087 mm deep. The separation of the two
    shapes worked out again by parry at each substep for foreseen points alone: 1.22. So a foreseen point pushing on a
    short separation is not where the power goes.
  - Every contact of two convex shapes worked out again at each substep after the first and in each relax pass by
    `parry::query::contact`, in touch or apart: its separation alone, 0.71; with the normal and lever arms turned with
    the bodies, 0.60; with the shapes' own normal and the lever arms riding the bodies, 0.41; with the arms moved to the
    shapes' closest point, 0.38; with the shapes' normal and the frozen arms (the patch left), 0.47. The narrow phase
    every 0.25 ms instead (D200's step of 0.25 ms of one substep, `vary.sh`): 0.27; with 24 points a flank, 0.26.
- **The patch left**, `0002-contacts-at-each-substep.diff`: for a pair of two convex colliders without subshapes
  whose bodies turned against each other by more than 0.01° since the step's start, at each substep after the first and
  in each relax pass, the separation of the two shapes as they stand (by parry), added to every point of the lane, and
  in `update` the shapes' normal with the lever arms the narrow phase froze. The solver is given the colliders
  (`init_and_solve`, its shared context, the three calls of `update` and the one of `refresh_rhs_wo_bias`), and
  `ManifoldStore::pair` reads a manifold's pair. With it, by D198's script (`measure.sh`, 10 s, 5 s at module 1 and
  600 rpm; `measure-base.txt` and `measure-final2.txt`), against the engine as it is:
  - the motor at module 5 and 600 rpm, against the load's 0.05 N·m: 0.193 N·m against 1.036 with teeth of no friction,
    0.568 against 2.49 with steel; at module 1 and 600 rpm 0.054 against 0.056; at 60 rpm 0.084 and 0.052 as before;
  - the speed's ripple at 600 rpm 1.4% against 2.6% (module 1) and 0.48% against 0.86% (module 5); the teeth at most
    0.014 and 0.009 mm in each other against 0.018 and 0.029 mm;
  - the free gear lands by 0.2 s (module 1) and 0.3 s (module 5) as before, and rolls on along the floor within 0.3 and
    0.4 mm of its plane, against 0.75 and 3.5 mm; not thrown;
  - 16% slower: the pair of module 5 at 600 rpm, 10 s in 5.4 s against 4.6 s;
  - the worlds tests (`worlds-tests-final2.log`): 235 of 237 pass; two fail, both of a cylinder: the wheel on a slope of
    half a degree turns 16° more than it rolls (2° allowed), and a cylinder sliding down 30° with a friction of 0.1
    accelerates at 3.76 m/s² against 4.06 by hand (1% allowed). With the arms riding the bodies a ball rolling at 10°
    was 1% fast as well. Not run with it: the boards' tests, the workbench's, the smoke.
- **Built in this worktree** from the same sources, `patches/` holding `0001` alone, the module had the size of the one
  checked in and another hash (`1ead93e4…` against `9abd1207…`): Cargo hashes the path of the crates it compiles from
  a folder into their symbols, and the functions' order in the module follows them. Since then the build compiles at one
  path, `/tmp/basehalf-rapier`, in every worktree and on every machine, and two worktrees give one module. Before that, the round compared its runs with a module it
  built itself and with the one checked in, which gave the same motor torque (1.179 N·m).
- **Left for the next round.** Why the cylinder's contact goes wrong when worked out at each substep: parry's
  `contact` of a cylinder in touch (a line of contact, a depth of a thousandth of a millimetre) may give a normal or a
  point off the narrow phase's manifold of it, and the friction's directions stay those of the step's start while the
  normal turns. Whether a pair in touch should keep the narrow phase's normal and take the shapes' separation alone;
  the friction's directions turned with the normal; and the cost, one query of parry for each lane and substep twice.
  The rest of the gap to the narrow phase every 0.25 ms (0.47 against 0.27), and from there to the load's 0.05: D200's
  step of 0.1 ms gave 0.22.
