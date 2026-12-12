# Rapier, built from its source

This folder builds Rapier, the solver of a running world's physics
([docs/specs/world-physics.md](../../../docs/specs/world-physics.md), "Rapier,
built from its source", D201), from its source: its WebAssembly module and the
JavaScript of its bindings, rapier.js, as rapier.js's deterministic compat
build makes them, but in double precision (D221, below). Rapier is Dimforge's
rigid-body physics, under the Apache License 2.0, with parry for its geometry
and nalgebra for its algebra, and its bindings are made by wasm-bindgen.

| File | What it is |
| --- | --- |
| `Cargo.toml` | The bindings' crate for three dimensions and determinism: rapier.js's template as its `prepare_builds` writes it for `-d dim3 -f deterministic`, with the release profile and the patch of the bindings' workspace, and with Rapier's and parry's crates of double precision in place of those of single precision. |
| `Cargo.lock` | Every crate it is built from, at its version and checksum. |
| `build.sh` | Fetches Rapier at the pinned commit and parry as crates.io publishes it, applies the patches to a copy, writes the bindings for double precision, compiles, makes the JavaScript, and writes the files below with their record and notices. |
| `notices.mts` | Writes the notices of everything the module holds, and holds each crate's licence to the [dependency policy](../../../docs/dependency-policy.md). |
| `patches/` | BaseHalf's changes to Rapier's and parry's sources, each a diff against the pinned commit and the published crate (below). |
| `patches/doubles/` | What the bindings need by hand once they are written for double precision (below). |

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
  root, esbuild in `extensions/`);
- `curl`, where Cargo's home holds no `parry3d-f64-0.30.2.crate` yet: the
  build takes parry from there, or from crates.io, and stops unless its hash
  is the one `build.sh` names, which is the checksum of crates.io's index.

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
Those are D201's figures, of single precision; in double precision a build
after a change of the sources takes some 40 s.

## What is pinned

| | |
| --- | --- |
| Rapier and its bindings | https://github.com/dimforge/rapier, tag `js-v0.20.0`, commit `3e12c2679cb1940a876bde93af9cec0cf2f57944`: rapier3d-f64 0.35.1 (`src/`, `crates/rapier3d-f64/`), the crate of double precision of the sources that are rapier3d 0.35.1 (D221), and rapier.js 0.20.0 (`typescript/`). npm's record of provenance for `@dimforge/rapier3d-deterministic-compat` 0.20.0 names this commit, built by the repository's workflow `typescript-bindings.yml`. |
| parry | parry3d-f64 0.30.2, the crate of double precision of the sources that are parry3d 0.30.2, as crates.io publishes it (`https://static.crates.io/crates/parry3d-f64/parry3d-f64-0.30.2.crate`, sha256 `8c5f71cd1d7f0c475116a52c61baa8d0de69fc258bc4debf86cb4c4ca8f35f3f`, the checksum of crates.io's index), unpacked beside Rapier in the copy and compiled from there with BaseHalf's patches (D222). Its `src/` is the same as parry3d's to the byte. |
| The other crates | from crates.io, by `Cargo.lock`: with parry, 67 crates compiled into the module, among them nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, simba 0.10.2, libm 0.2.16, and wasm-bindgen 0.2.127. |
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
patch is. For double precision (D221) the lock was written again without the
network (`cargo build --offline` in the copy, from the crates Cargo held): it
names `rapier3d-f64` and `parry3d-f64` where it named `rapier3d` and
`parry3d`, no crate it did not name before, and no longer the parry3d 0.29.0
that only the template's own line for parry asked.

## What differs from npm's build

One thing changes what the module computes, beside the patches:

- **Double precision** (D221). npm's build computes in single precision
  (the crates `rapier3d` and `parry3d`); this one in double (`rapier3d-f64`
  and `parry3d-f64`, which Rapier's and parry's repositories publish from the
  same sources with another feature). rapier.js publishes no build of double
  precision, and its bindings are written for single: `build.sh` writes `f64`
  for `f32` and `Float64Array` for `Float32Array` in every file of
  `typescript/src` and `typescript/src.ts`, names the crate `rapier3d_f64` in
  `lib.rs`, and applies `patches/doubles/`, the few places that need more
  than that. A number of JavaScript, which is a double, reaches the solver
  and comes back as it is. With the patches up to the seventh the module is 2.31 MB
  (2,307,093 bytes) against 2.20 MB in single precision.

The rest is the same sources and the same crates, built the way rapier.js's
own scripts build them (`typescript/builds/prepare_builds` and
`typescript/rapier-compat`), but for these, none of which changes what the
module computes:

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

Each change is a patch in `patches/`, a diff against the pinned commit, or,
for a file under `crates/parry3d/`, against parry3d-f64 as crates.io publishes
it, applied in the order of the names to the copy in
`/tmp/basehalf-rapier/work`, never to the checkout. The patches of
`patches/doubles/` are applied after the bindings were written for double
precision, and are diffs against the bindings as they stand then. A patch adds, at the top of each file it changes, a line that says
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
| `0002-contacts-at-each-substep.diff` | `src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs`, `src/dynamics/solver/manifold_store.rs`, `src/dynamics/solver/staged_island_solver/init.rs`, `mod.rs`, `solve.rs`, and `worker.rs` there, `src/pipeline/physics_pipeline/solve.rs` | Rapier works a pair's contact out once a step and follows its points through the step's substeps along the normal of the step's start, so that teeth at speed, which carry the points off the facets they were found on, pushed while their gap was open (D200, D202). A contact of two convex colliders without subshapes whose bodies turned against each other since the step's start is worked out again at each substep after the first and in each relax pass: its separation, by parry, as the two shapes stand, and, for a pair not in touch at the step's start, parry's normal. Parry is asked as the narrow phase asks it, from the normal the narrow phase found; asked from the direction between the shapes' origins it got a cylinder in touch wrong in one query in a hundred (D203). A gear pair of module 5 at 600 rpm takes 0.193 N·m of its motor against 1.036, its load asking 0.05. |
| `0003-contact-surfaces.diff` | `typescript/src/pipeline/physics_hooks.rs`, `physics_pipeline.rs`, and `event_queue.rs` there; `typescript/src.ts/pipeline/physics_hooks.ts`, `physics_pipeline.ts`, `world.ts`, and `event_queue.ts` there; `src/geometry/contact_pair.rs`, `src/geometry/mod.rs`, `src/geometry/narrow_phase/pair_update.rs`, `src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs` | rapier.js gave no body to Rapier's hook that changes a contact before the solver takes it (`PhysicsHooks::modify_solver_contacts`), so a belt's surface and Coulomb's two coefficients were held by the engine around the solver, a step late (D193, D195, D197). A table JavaScript fills, `ContactSurfaces` (`RawContactSurfaces` in Rust), holds each collider's static and dynamic coefficient, each pair of colliders' own two, and each collider's surface speed in its own coordinates with the face it moves on; a hook in Rust sets each contact's tangent velocity from the two surfaces' speeds and its friction from the two colliders' coefficients, their mean or their pair's, static until the pair has slipped a set distance since it last stood and dynamic from then on, keeping how far each pair has slipped from step to step. `World.step` takes the table, and `ActiveHooks.MODIFY_SOLVER_CONTACTS` asks the hook. The solver writes each manifold's friction impulse of its step, and a contact force event gives it as `totalFrictionForce`. A world with no belt, no pair, and no surface of two coefficients gives the same report to the byte with it (D205). |
| `0004-joint-armature-and-friction.diff` | `src/dynamics/joint/generic_joint.rs`; `src/dynamics/solver/joint_constraint/generic_joint_constraint.rs`, `joint_constraint_builder.rs`, `joint_constraint_helper.rs`, and `joint_velocity_constraint.rs` there; `src/dynamics/solver/staged_island_solver/solve.rs`, `init.rs`, and `mod.rs` there; `typescript/src/dynamics/impulse_joint.rs`, `typescript/src.ts/dynamics/impulse_joint.ts` | An impulse joint's motors were solved in a group before its locked axes, which took back a part of their impulse: a motor that held a joint at no speed against a weight let it creep at a speed of its own, so a joint's friction held nothing (D209). A joint's rows are now one group: its locked axes first, made orthogonal to each other by Rapier's own pass, then each free degree of freedom's armature, motor, friction, and limit, each made orthogonal to the locked axes; the friction after the motor, so that a motor weaker than the friction moves nothing, where the friction first let such a motor move the joint by its impulse in each substep (a hand's 0.4 N·m turned a knob that 0.5 N·m held a full turn in 0.2 s). A degree of freedom has a friction (`GenericJoint::frictions`), a row that holds its speed at none up to the friction times the substep, warm-started; and an armature (`GenericJoint::armatures`), a flywheel of the rotor's inertia as the joint sees it, whose speed the joint keeps from step to step, held to the degree of freedom's speed by a row of no bound, so that the rotor's inertia is the joint's and no body's. A motor's torque on a degree of freedom's armature (`GenericJoint::armature_torques`) speeds the flywheel up at each substep, and the armature's row turns the degree of freedom with it, so that a light body a geared motor turns is not sped up by many times what the armature lets it keep within a substep. A step takes the joints forward and the next backward, every pass of a step in one order (the order kept in `staged_island_solver/mod.rs` and turned in `init.rs`), so that two joints that share a body are each solved first as often as the other: two wheels driven alike on a free chassis turned 4.7% apart, and now within 0.03%. rapier.js's `UnitImpulseJoint` takes them, `setArmature`, `setArmatureTorque`, and `setFriction`; such a joint is solved by the scalar rows. |
| `0005-gyroscopic-armature.diff` | `src/dynamics/rigid_body.rs`, `src/dynamics/rigid_body_components.rs`, `src/dynamics/solver/staged_island_solver/worker.rs`, `src/dynamics/solver/velocity_solver.rs`, `typescript/src/dynamics/rigid_body.rs`, `typescript/src.ts/dynamics/rigid_body.ts` | A rotor in a body's inertia, a thousand times the body's own, was in its gyroscopic forces, whose explicit term turned the body's spin about its joint into the axes across it within a substep: a gimbal of 0.07 g and a servo's horn of 1 g left physics (D209). A body may say how much of its inertia about a line of its own is an armature (`RigidBody::set_gyroscopic_armature`, rapier.js's `setGyroscopicArmature`), which its gyroscopic forces leave out; with none it is Rapier's correction. rapier.js also gets Rapier's own switch of a body's gyroscopic forces (`enableGyroscopicForces`). |
| `0006-ccd-jointed-pairs.diff` | `src/dynamics/ccd/sweeps.rs`, `src/dynamics/ccd/ccd_solver.rs`, `src/pipeline/physics_pipeline/substep.rs` | Rapier sweeps a fast body through each step so that it does not pass through what it meets within one (its continuous collision detection), and a body that moves free is swept against every body that is not swept: the bodies jointed to it among them, whose contacts with it the narrow phase leaves out where the joint turns contacts off. A chassis whose axle reaches into its wheels, falling at some 16 m/s as it tumbled, was held where it was in a step while its wheels went on, and the hinges between them came 28.7 mm apart (the balancing robot of the trials, off the end of its floor, left physics so). A sweep now skips a pair a joint keeps from touching by the narrow phase's own rules (`geometry/narrow_phase/pair_update.rs`): an impulse joint with its contacts off, or two links of one multibody without self-contacts or joined by a joint with its contacts off. The continuous pass and the splitter of its substeps are given the joints. The tumbling chassis keeps its hinges within 0.003 mm, as with no sweep at all; which bodies are swept is as before. |
| `0007-contact-points-of-curved-shapes.diff` | of parry: `crates/parry3d/src/query/contact_manifolds/contact_manifolds_pfm_pfm.rs` and `contact_manifolds_cuboid_capsule.rs` there, `crates/parry3d/src/shape/polygonal_feature_map.rs`, `convex_polygon.rs`, and `convex_polyhedron.rs` there | parry kept the points of a contact of two convex shapes as points of the two shapes, each riding its shape, until the shapes had turned a degree against each other. That is what a point of a flat face does; a cylinder that rolls touches by its lowest line, and the kept points were lines it had rolled past, up to a degree behind. The floor held it up from behind its axis and turned it on: a cylinder lying on a level floor rolled away by itself at some 35 to 40 mm/s² whatever its radius, and one on a slope of 2° rolled a fifth too fast (D197's limit, D219's finding). And GJK and EPA give a contact's direction within a tolerance of a thousandth of the shapes' size: the normal of a cylinder lying on a face came out turned by more than 0.1° in one step in thirty, and the line of its side up to 0.16 mm beside its lowest line. Now a contact one of whose shapes has a curved feature (the side or the rim of a cylinder or a cone, a capsule's side) is worked out again at every step, its impulses still carried over; where a face of a shape of flat features has the other shape's deepest part over it, the contact's normal is that face's normal exactly, and otherwise the better, by the shapes' separation, of the direction found and the normal of the step before; the line of a cylinder's or a cone's side toward a direction is the one at the direction's own azimuth; and the point GJK found is a point of the contact only where it lies deeper than every point of the features. A cylinder at rest stays, and one on a slope rolls by 2/3 g sin θ from half a degree up (D222). |
| `0008-inertia-at-each-substep.diff` | `src/dynamics/solver/velocity_solver.rs`, `src/dynamics/solver/staged_island_solver/worker.rs` and `helpers.rs` there, `src/dynamics/solver/joint_constraint/joint_constraint_builder.rs`, `src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs` | A body's inverse inertia in the world is the body's own turned with it. Rapier worked it out once, where the body stood as the step started, and its joints, its contacts, and a torque given to the body acted through that one in every substep while the body turned on, by up to a whole step's turn however many the substeps. A disc spinning at 600 rad/s on a pivot, its axle turned round by its weight at 1.3 rad/s, gained 0.15 to 0.16% of its spin a second with nothing about its axle to give it, at 121 substeps as at 484; one at 60 rad/s, 3.8% in its first second. Now the inertia is worked out again after each substep's move, from the body's principal moments and where it stands, the joints take it as it is then (the wide builder kept the first substep's), each row of a contact works its share of it out again past the first substep (its effective masses, the pair of two points solved together, the friction's and the twist's), and a torque from outside acts through it: the first disc loses 0.0006% a second at 121 substeps, the second 0.015%. With the joints alone taking it, a lid on a hinge that fell onto its post was thrown back a half turn: one body answered two rows of a substep through two inertias. Not for a body with a rotation locked or a multibody's link, nor for the contact model of a friction row for each point, which the engine does not use (D223). |
| `0009-time-symmetric-step.diff` | `src/dynamics/solver/staged_island_solver/worker.rs`, `solve.rs`, `init.rs`, and `mod.rs` there; `src/dynamics/solver/velocity_solver.rs`; `src/dynamics/solver/joint_constraint/joint_constraint_builder.rs`, `joint_constraint_helper.rs`, and `joint_velocity_constraint.rs` there; `src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs` and `contact_constraint_element.rs` there; `src/dynamics/rigid_body.rs`, `src/dynamics/joint/generic_joint.rs`, `src/dynamics/integration_parameters.rs` | A substep of Rapier's took the whole of gravity's and the forces' increment, solved its rows once with their push to place, moved the bodies, and solved once more without the push, each joint by itself and from no force. Taken backward that is another step, so its error was the first power of the substep, and a chain's joints, each pushed back by itself after the move, gave under what they held by the square of the substep: two links of 60 mm on upright hinges sank 0.092 mm at their end in 2 s at four substeps, and a double pendulum lost 6.7% of its fall's energy in 10 s (D218, D221). Now a substep is half its increment, its solve, its move, the other half, and its solve again where the bodies then stand: the same taken from either end, off by the square of the substep. **Joints:** the rows are built again after the move, each for half the substep; a row keeps its force apart from its push to its place, starts each pass from the force it held, and all the rows of a group's joints are solved together, by conjugate gradients on the rows with each row's own share of inertia as the preconditioner, until what they are off by is 1e-9 of what they hold, the rows that come to a bound or leave one found in at most eight rounds; a limit is the joint's nearer end foreseen, and takes back after the move what it gave to push the joint back. The links' end sinks 3.8e-8 mm at four substeps, the double pendulum keeps its energy within 0.013%, its rods' ends within 0.005 mm. No joint is solved on the wide rows. **Contacts:** a row gives half of what it kept before each of the two passes, takes its bodies' inertia again after the move, and friction is solved in both passes with no pull to where its points stood at the pair's last full update, which is no force of friction: a parcel a belt presses on a stop stays pressed with 0.45 N of its 0.49 once the belt stands, where the press fell to 0.20 N. **The gyroscopic term** of each half increment is taken at the middle of the turn rates before and after it, settled with the rows in at most eight rounds until the work it does, which is none, is 1e-9 of the body's energy of turning: a disc of 600 rad/s on a pivot keeps its spin to 1.2e-9 over 4 s at four substeps and keeps the nod it starts with, 2.13 degrees against 2.118 by hand, where 121 substeps were needed and the nod died. **A motor's place** moves at the motor's speed through the step: a mass held to a place that moves is on it, with no lag. Costs: 36 boxes that fall into a bin, 5 s of the world in 5.6 s, 2% more than before. Not adapted: Rapier's contact rows without the twist row, and its wide joint rows, which this build does not use. |
| `0010-rolling-resistance.diff` | `src/geometry/contact_pair.rs`, `src/pipeline/physics_hooks.rs`, `src/geometry/narrow_phase/pair_update.rs`, `src/dynamics/solver/contact_constraint/contact_with_twist_friction.rs`, `typescript/src/pipeline/physics_hooks.rs`, `typescript/src.ts/pipeline/physics_hooks.ts` | Rapier has no resistance to rolling. A contact manifold gains a factor, a line, and the impulses its rolling rows held; the hook that sets a contact's friction may set the first two, and the bindings' table of surfaces holds each shape's (1 − ν²)/E and loss tangent (`setElastic`) and works the factor out where a ball touches a flat or a ball and where a cylinder's side lies on a flat or along another: Hertz's contact and the loss of a material whose loss tangent is the same at every rate. The contact with a twist row gains two rows about its tangents (one, about the line, for a line), solved after the normal rows and before the friction in both passes, bounded by the factor times J (J/t)^(1/3) or J (J/t)^(1/2), J the manifold's normal impulse in the pass and t its time. A manifold whose factor is 0 is solved as before: a pile of 24 balls, cylinders, and boxes without figures ends 2.5 s the same to the bit (D225). |
| `0011-normal-of-shapes-that-just-touch.diff` | of parry: `crates/parry3d/src/query/contact_manifolds/contact_manifolds_pfm_pfm.rs` | Two convex shapes that touch exactly give GJK no direction, and the contact's normal was what its last step left: a cylinder laid along a larger one was pressed along (0.457, 0.762, 0.457) in its first step. Where the two touch within the rounding of their sizes and the contact is on no face, the normal is found with the second shape drawn a thousandth of its size away, four times, and taken only where it parts the shapes better than the one at hand (D226). |
| `0012-faces-of-more-than-four-corners.diff` | of parry: `crates/parry3d/src/shape/polygonal_feature3d.rs`, `crates/parry3d/src/shape/convex_polyhedron.rs`, `crates/parry3d/src/shape/cuboid.rs`, `crates/parry3d/src/query/contact_manifolds/contact_manifolds_pfm_pfm.rs` | A face is given to a contact as a feature of four corners at most, and a hull gave a face of more as its first four, a sliver at one side of it: a solid whose end is drawn with 64 flats wandered 28 mm in 5 s on a level floor, slid on a slope its friction holds, and fell from a table with its middle within the edge. A feature carries the corners after its fourth, a hull gives all of a face's, and a contact's points and a face's normal are found by all of them. A contact of features of four corners or fewer is found as before (D229). |
| `0013-normal-of-a-first-contact.diff` | of parry: `crates/parry3d/src/query/contact_manifolds/contact_manifolds_pfm_pfm.rs` | Two shapes that touch exactly are in each other by nothing, and EPA then starts from a simplex of no volume: for a prism of six sides in the middle of a box's top it gave a direction along the top, in which the two are 111.5 mm in each other, and the run kept the two apart as sharing space. Where two shapes meet with no normal of a step before and the direction found leaves them in each other, the axes of each shape are looked at: one along which they are less in each other by more than a thousandth of their size is one more direction to look for a face's normal toward, and the normal where no face is found (D229). |
| `0014-a-point-where-both-shapes-are.diff` | of parry: `crates/parry3d/src/query/contact_manifolds/contact_manifolds_pfm_pfm.rs` | The seventh patch's one more point, a shape's deepest, was given with the spot of the other shape's plane before it, whether or not the other shape is there: a tube whose middle was 1 mm past a table's edge was held up by a corner 1.66 mm past it (D230). The point is one of the contact only where the spot before it lies on the other shape's feature; else the other shape's farthest point is asked the same way; else there is none. A contact of no point keeps the one it had. |
| `0015-friction-against-the-slip.diff` | `src/dynamics/solver/contact_constraint/contact_constraint_element.rs` | A contact that slides had the impulse that would stop its slip cut to the size the normal force allows, which is against the slip only where an impulse changes the slip alike along both tangents: a box of 12 by 31 mm went 2 degrees to the side of the way down a slope of 39 degrees (D230). It has the impulse of that size against the slip that is left, `-s (1 + s K)^-1 w`, with `s` found by forty halvings. A contact that sticks is solved as it was. |
| `0016-no-contact-by-what-another-gives.diff` | `src/geometry/narrow_phase/pair_update.rs`, `src/geometry/narrow_phase/contacts.rs`, `src/dynamics/ccd/ccd_solver.rs`, `src/dynamics/ccd/sweeps.rs` | A body that lies on a table lies some micrometres in it, and by that depth met the side of a table that stands flush beside the first: it stopped at the line where the two meet (D195, D231). A contact that is there only by what another contact of the same body gives is given no solver contacts: none of its points is on both shapes when the body is moved, along the contact's plane, by one and a half times the other's depth. And a fast body is swept from where it would be if its contacts gave nothing. |
| `0017-the-force-of-a-joints-end.diff` | `src/dynamics/solver/joint_constraint/joint_velocity_constraint.rs`, `typescript/src/dynamics/impulse_joint.rs`, `typescript/src.ts/dynamics/impulse_joint.ts` | The motor of a slide was given its joint's limits and slowed to what would bring the joint to its end in the substep, so its push faded to nothing there, and a friction held the joint short of its end (D237). No motor is given limits: each pushes into its end, and the end's row holds it. The bindings give the impulse a joint's end gave it in the last substep. |
| `0018-the-force-a-joints-motor-and-friction-gave.diff` | `typescript/src/dynamics/impulse_joint.rs`, `typescript/src.ts/dynamics/impulse_joint.ts` | A lead screw's thread presses its nut with a force that follows from what the joint's motor and friction held, which JavaScript could not read (D252). The bindings give the impulses of a joint's motor and friction rows in the last substep, as 0017 gives its end's. The solver is not changed. |
| `doubles/0001-bindings-in-doubles.diff` | of the bindings, after they were written for double precision: `typescript/src/pipeline/debug_render_pipeline.rs`, `typescript/src/geometry/collider.rs`, `typescript/src/geometry/shape.rs` | Three places where `f64` for `f32` is not enough (D221): the colours of Rapier's debug drawing stay single precision, and are given to JavaScript as doubles; and a voxel's place in its grid is an `i64` in double precision, where the bindings take and give `i32`. The engine uses neither. |

## Tried in D221 and not applied then: joints that start a substep from the forces they held

A joint gives under what it holds, by the square of the substep (D218). Measured in double precision on D218's two
links of 60 mm on upright hinges, bent 90 degrees, the end's sag is as 1 over the sweeps of the solver in a substep and
over the square of the substeps: at four substeps 0.092 mm with one sweep, 0.023 with four, 0.0054 with sixteen; at
eight substeps and one sweep 0.023. Each substep solves the joints from no impulse with one sweep, so a chain that
holds a load is held by what one sweep reaches.

- **Rapier's own switch changes nothing.** `IntegrationParameters::warmstart_joints` gives each row's kept impulse back
  right before that row is solved, and a row solved right after its own kept impulse was given back comes to what it
  comes to from none. With the switch on (read back as on, by a getter added to the bindings) every figure of the arm
  was the same to the last digit.
- **Every joint's kept impulse given back before the first is solved** (in
  `src/dynamics/solver/staged_island_solver/solve.rs`, with the switch on): the arm was thrown about, its shoulder by
  hundreds of degrees. Not applied, and why it throws the arm was not found.

The patch as tried is `0008-warm-started-joints-tried.diff`, kept in `.build/d220/tried/` of the checkout it was made
in, outside the repository. It gave back what a row had kept, its force and its push to its place as one figure.
Patch 0009 (D224) keeps the two apart, gives back the force alone, and solves a group's joints together: the give is
gone at the world's four substeps, and a chain takes no substeps of its own
([docs/specs/world-physics.md](../../../docs/specs/world-physics.md), "Chains").

## Tried and not applied: a contact pass repeated until it settles (D224)

One sweep over the contacts leaves a plate that lies free a turn rate by the order its corners are swept in, 5e-4 mm/s
of a ball or a cylinder in its middle, which nothing then takes away; with 8 sweeps it is 7e-8 mm/s, with 32 1e-16. So
each of a substep's two passes was repeated until the contacts' impulses changed by less than 1e-9 of the largest held.
The creep went, 5e-4 to 5e-12 mm/s; a box at rest moved 4.7e-16 mm; a dropped tower of four was thrown 0.008 to
0.03 mm aside, where it is 0.02 to 0.22. Not applied, for three reasons measured:

- 36 boxes that fall into a bin took 25 s for 5 s of the world, where one pass takes 5.6 s.
- At rest a pass is no fixed point of itself: the pass with the push to depth changes a resting box's impulses by more
  than a thousandth each time, so the rounds run to their most.
- A count of rounds that changes from step to step made towers rock, in a cycle of two steps, by 0.005 to 0.05 mm/s.

What would take the creep away is the contacts' forces solved together and apart from their push to depth, as the
joints' are since patch 0009. The patch as tried is `tried-settled-passes-0009.diff`, kept in `.build/d224/` of the
checkout it was made in, outside the repository.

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

### D203: which part of D202's patch breaks a cylinder

D203 applies the patch, changed as the last finding below says, as `patches/0002-contacts-at-each-substep.diff`; D202's
paragraphs above say what it was before.

This round's scripts and logs are in `.build/d203/` of the worktree it was made in (outside the repository): `try.sh`
builds with one trial patch and runs `cylinders.mjs` (the wheel of `basehalfWorldBodies.test.ts` and the six rolling laws
of `basehalfWorldLaws.test.ts`, through the command), `gears.sh` runs D202's gear measurements, and `results.txt` holds
every line. The trial patches are `t-*.diff` there.

- **Reproduced** with `0002-contacts-at-each-substep.diff` as D202 left it: the wheel on 0.5° rolls 184.218 mm and turns
  368.07° (16.24° more than its way over its radius, 2° allowed); the cylinder at 30° with μ 0.1 accelerates at
  3.763 m/s², 7.2% under 4.055. Without the patch: 0.14° and 4.056.
- **Which part** (`t-sep.diff` and `t-normal.diff`, the patch with one of its two parts switched off):
  - parry's separation alone, the normal of the step's start kept: the wheel turns 13.43° more than it rolls (fails);
    the sliding cylinder 4.056 (passes);
  - parry's normal alone, the followed separation kept: the wheel 0.13° (passes); the sliding cylinder 3.891, 4.1%
    slow (fails).
  - So the wheel is broken by the separation, and the sliding cylinder by the normal; with both, each is worse.
    The balls and the rolling cylinders (μ 0.5 at 20° and 30°) pass with each part.
- **Why: parry's `contact` of a cylinder in touch is wrong in about one query in a hundred** (`parry.mjs`: the wheel
  and the sliding cylinder run as the engine is, and parry asked at the poses of each step's start and of the starts of
  its second, third, and fourth substeps, against the exact answer of a cylinder on a plane). It is exact to a millionth
  of a millimetre at the median, but in 1% of the queries it gives the cylinder 0.004 to 0.019 mm less deep than it is
  (up to 0.047 mm; the cylinder is 0.002 to 0.03 mm deep), nearly always less deep (at the first percentile 0.00008 mm
  deeper); and in 0.5 to 1% a normal turned by more than 0.1°, up to 9.3°. The narrow phase's manifold, at the poses of
  each step's start, errs less in depth (the wheel's least point 0.005 mm too shallow at the 99th percentile, 0.013 mm at
  most; the sliding cylinder's 0.0015 and 0.007), though its normal turned by more than 0.1° in 3% of the wheel's steps
  (up to 9.6°) and 1.2% of the sliding cylinder's (up to 1.2°), and it is worked out once a step, where the patch asks
  parry again at each substep after the first and in each relax pass. `parry::query::contact` starts GJK, and the EPA that follows it for shapes in each other, from the direction
  between the two shapes' origins (for the ramp, its middle, up to 2 m away), where the narrow phase
  (`contact_manifold_pfm_pfm`) starts it from the normal it found the step before. A depth that comes out too small lifts
  the points of the pair for that substep; a normal turned by degrees pushes the cylinder along the ramp. (The manifold
  of a cylinder lying on a face has three points: the two ends of its line, and the point GJK found, by feature 0.)
- **Try `t-warm.diff`: parry asked as the narrow phase asks it.** For two support maps neither of which is a ball,
  `contact_support_map_support_map_with_params` with the manifold's `local_n1` as the starting direction, in place of
  `parry::query::contact` (balls, and other shapes, as before); the rest of D202's patch as it was. The wheel turns
  0.13° more than it rolls (passes), the sliding cylinder 4.033 m/s², 0.55% slow (passes, within 1%); the balls and
  the rolling cylinders as before. The wheel rolls 189.0 mm in 2 s, against 197.6 without the patch (by hand
  2/3 g sin 0.5° gives 114 mm: Rapier's cylinder is fast on a gentle slope, D199's limit).
- **Try `t-touch.diff`: the brief's plain change, with parry asked as before.** A pair in touch at the step's start (a
  point of the narrow phase at most 0 apart) keeps the narrow phase's normal and takes parry's separation; a pair foreseen
  from apart takes both. The wheel 13.43° (fails, as with the separation alone: it is in touch throughout), the sliding
  cylinder 4.056 (passes). Gears (`gears.sh`): module 5 at 600 rpm 0.186 N·m, module 1 0.054; the free gear of module 5
  wanders 5.1 mm off its plane (3.8 without the patch).
- **Try `t-touch-warm.diff`: the same, with parry asked as the narrow phase asks it.** The wheel 0.15° (passes), the
  sliding cylinder 4.056 (+0.01%, passes); balls and rolling cylinders as before.
- **The gears of each try** (`gears.sh`, D198's scenes, teeth of no friction; the motor's torque against the load's
  0.05 N·m; the free gear's landing, and how far its middle strays from its plane once down):

  | Try | Module 5, 600 rpm | Module 1, 600 rpm | Free gear, module 5 | Free gear, module 1 |
  | --- | --- | --- | --- | --- |
  | none (the engine as it is) | 1.036 N·m | 0.056 | 0.4 s, 3.78 mm | 0.2 s, 0.75 mm |
  | D202's patch | 0.193 | 0.054 | 0.3 s, 0.43 mm | 0.2 s, 0.30 mm |
  | `t-warm.diff` | 0.187 | 0.054 | 0.4 s, 0.57 mm | 0.2 s, 0.68 mm |
  | `t-touch.diff` | 0.186 | 0.054 | 0.4 s, 5.11 mm | 0.2 s, 0.13 mm |
  | `t-touch-warm.diff` | 0.193 | 0.054 | 0.3 s, 0.34 mm | 0.2 s, 0.51 mm |

  (Landing: the first tenth of a second at which the middle is within half a module of where it rests.)
- **Taken: `t-touch-warm.diff`.** Both tries with parry asked from the narrow phase's normal pass every measure; the one
  that also keeps the narrow phase's normal for a pair in touch leaves the sliding cylinder exact (0.01% against 0.55%)
  and the free gear nearer its plane, and keeps the gears' gain. A pair in touch has the narrow phase's normal from the
  features it found, and its normal does not turn in the step, so the friction's directions of the step's start stay
  square to it; a pair foreseen from apart takes parry's normal as D202's patch did.
- **Applied** as `patches/0002-contacts-at-each-substep.diff` (the try's code, its switches taken out, its comments
  saying what it changes and why), and built at `/tmp/basehalf-rapier`: the module 2,163,651 bytes. The same numbers as
  the try: the wheel 0.15°, the sliding cylinder 4.056, the gears 0.193 and 0.054 N·m. The worlds' node tests
  (`worlds-tests.log`): 237 passing, none failing.
- **Left.** The rest of the loss at module 5 and 600 rpm (0.193 N·m against the load's 0.05); a test that holds the pair's torque at 600 rpm; the workbench's node tests and the smoke with
  the patch; whether a pair in touch that took parry's normal would need its friction's directions turned with it (none
  takes it now); the cost of a query of parry for each pair that turned, at each substep after the first and in each relax
  pass.
- **The boards' node tests** with the patch (`boards-tests.log`): 466 passing, none failing.
- **Steel's friction and the cost**, measured alone on an idle machine: the pair of module 5 at 600 rpm with teeth of
  steel takes 0.525 N·m against 2.49 without the patch (D202's 0.568); 10 s of the pair of module 5 at 600 rpm run in
  5.15 and 5.17 s against 4.64 and 4.65 s, 11% slower.
