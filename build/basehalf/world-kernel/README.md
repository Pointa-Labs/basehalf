# The world engine's kernel module

This folder builds `extensions/basehalf/world-kernel/basehalfWorldKernel.wasm`,
the one WebAssembly module of BaseHalf's world engine
([docs/specs/worlds.md](../../../docs/specs/worlds.md), "The engine and what
ships"). The module is the geometry kernel of NVIDIA USD BRep, its two
libraries SMLib and SM_API, with BaseHalf's operations written against it.

| File | What it is |
| --- | --- |
| `basehalfWorldKernel.h` | The operations the module exports: the contract with `src/vs/platform/basehalfWorlds/common/basehalfWorldKernelModule.ts`. |
| `basehalfWorldKernelShared.h` | What the files of the operations share: the bodies the module holds and how an operation fails. |
| `basehalfWorldKernel.cpp` | The bodies, the reasons of failures, and the helpers every file uses. |
| `basehalfWorldKernelSolids.cpp` | Box, cylinder, cone, sphere, torus, extrude, revolve. |
| `basehalfWorldKernelChanges.cpp` | Placing, mirroring, combining, rounding and cutting edges, hollowing. |
| `basehalfWorldKernelQueries.cpp` | Faces, edges, the face at a point, the edge near a point, the box, the measures. |
| `basehalfWorldKernelMesh.cpp` | Triangles and edge lines for drawing. |
| `basehalfWorldKernelStep.h` | What the two files that write a STEP file share: the text while it is written. |
| `basehalfWorldKernelStep.cpp` | Bodies as a STEP file: the header, the part, the faces with their loops, edges and vertices, names and colours. |
| `basehalfWorldKernelStepGeometry.cpp` | The surfaces and curves of a STEP file: plain ones as what they are, the others as B-splines. |
| `shim/tbb/` | A single-thread stand-in for the three calls SMLib makes to oneTBB. |
| `patches/` | BaseHalf's changes to the kernel's sources, each a diff against the pinned commit. |
| `build.sh` | Applies the patches to copies of the files they change, compiles all of it into the module, and writes the two files beside it. |

The kernel's sources are not in this repository. The module, the record of
what it was built from (`basehalfWorldKernel.json`), and the kernel's licence
and notices (`basehalfWorldKernelNotices.txt`) are checked in under
`extensions/basehalf/world-kernel/`.

## Building again

```sh
sh build/basehalf/world-kernel/build.sh
```

It needs `em++` of Emscripten on `PATH` (the script says how to get it when it
is missing) and `git`. Without `BASEHALF_KERNEL_SOURCE` it fetches the pinned
commit into `.build/world-kernel/source`; with it, it uses that checkout. In
both cases it stops unless the checkout is at the pinned commit. Objects go to
`.build/world-kernel/obj`, and a file is compiled again only when it is newer
than its object, or when the flags or the compiler's version changed.
BaseHalf's own files are compiled every time. Paths with spaces in them are
not handled.

A build from nothing compiles 242 files and takes about 15 s on a machine
with 16 processors; a build after a change of BaseHalf's files, about 3 s.

## What is pinned

| | |
| --- | --- |
| Kernel | https://github.com/NVIDIA-Omniverse/usd-brep.git, tag `v1.0.2`, commit `9701dd0cf4b8f4fe379290b3032e9407deb220df` |
| Libraries compiled | `source/SMLib/src/*.cpp` and `source/SM_API/src/*.cpp`, without the two `StdAfx.cpp` |
| Compiler | Emscripten; the version that built the checked-in module is in `basehalfWorldKernel.json` |

A new version of the kernel or of Emscripten changes the module: build it,
run `src/vs/platform/basehalfWorlds/test/node/basehalfWorldEngine.test.ts`,
and check in the module with its record.

## What differs from the kernel as published

The kernel's sources are compiled as they are, but for the files the
patches under `patches/` change. The script leaves the checkout alone: it
copies each file a patch changes into `.build/world-kernel/patched`, applies
the patches there in the order of their names, and compiles a copy in place
of its file. The record names each patch with its hash, and the notices say
that files were changed.

| Patch | What it changes | Why |
| --- | --- | --- |
| `0001-rounding-at-a-seam.diff` | `SMLib/src/SmFilletSolver.cpp`, `SMLib/src/SmFilletCorner.cpp` | Rounding the arc where a flat face meets a cylinder failed, at any radius, whenever the arc began far from the cylinder's seam or ended on it: a rib or an arm that runs into a round boss. The span of the round's torus had the arc's start angle taken from it twice, and a seam at the end of the arc was taken for an edge to carry the round around, which a seam cannot be. Measured on 2026-11-29 over 83 shapes: 39 built before and 79 after, every one a closed solid with the volume its formula gives, and the shapes that built before are the same to the last figure but two, which differ by 3 parts in a million of a cubic millimetre. |
| `0002-flat-cut-on-a-circle-is-a-cone.diff` | `SMLib/src/SmFilletSolver.cpp` | A flat cut (a chamfer) along a circle, as on the end of a pin or the rim of a hole, was a spline fitted to the cone within 0.00004 mm, and its rims were splines fitted to circles. The faces beside it were then trimmed by curves that are not their true edges, so the body was open by a hair: its volume read up to 28 parts in a million too small and changed with the way the body lay, and a STEP file held a spline of 124 by 2 points where a cone is. A flat cross-section on a circular arc now takes the exact way a round takes, with the line between the two rails turned about the arc's axis. Measured on 2026-11-29: a pin with both ends cut flat is true to 5.3 parts in ten million in seven directions, 45 of 46 flat cuts build where 39 did, each with the volume its formula gives, and every round is the same to the last byte. |
| `0003-a-curve-that-leaves-a-hole-goes-into-the-face.diff` | `SMLib/src/SmFace.cpp` | Where a curve of a boolean's intersection leaves the edge of a hole in a face from a point where it touches that edge, as where a round hole of one solid is tangent to a flat face of the other, `SectorClassifyCurveOn` steps along both to tell whether the curve goes into the face. Where the curve ends before the stepping can tell, within about 0.16 mm here, it tests a point of the curve against the loop of the edge, and it took that loop for the face's outer one: a point outside the hole was outside the face. The piece of the intersection was then left out, and with it the space beside it: the lid of a case turned through a stop whose side its button's opening touches shared 0.95 mm³ too little with it at 112.3 degrees in the intersection and in both differences alike, the lid less the stop came out open at 126, and the union was refused. A point outside an inner loop is now on the face's side of it, as `PointClassify` of a face has it. Measured on 2026-11-29 on that lid at every tenth of a degree from 95 to 145: the intersection, the lid less the stop, and the union are each a closed solid within 0.0003 mm³ of the volume worked out by integration at all 501 angles, where 5, 5 and 0 were wrong by up to 0.99 mm³ and 9, 9 and 27 were not closed solids. The stop less the lid is right wherever it is a closed solid, where it was wrong at 14, and is not one at 8, where an edge of the stop meets a face of the lid within 0.0003 mm of the opening's edge: 3 are open, and at 5 the kernel says that nothing is left. Built for this computer from the same sources, without fused multiply-adds as the module is: over 7500 plates with holes that a box's side touches, the four results agree in 7484 where they did in 7413, and 1500 booleans without such a touch, and every measurement of the two patches above, are the same to the last figure. |

A patch is kept small and says in its own comments what was wrong. A new
version of the kernel is taken with each patch applied again or dropped
because the kernel has it.

Beyond the patches, what differs is how the sources are built:

- **Compiler and flags.** The kernel is published for its own build with
  premake, for desktop compilers. Here each file is compiled by `em++` with
  `-std=c++17 -O2 -fwasm-exceptions -DNDEBUG -DSM_API_EXPORTS -w`, and linked
  with `-O2 -fwasm-exceptions -sSTANDALONE_WASM --no-entry
  -sALLOW_MEMORY_GROWTH -sSTACK_SIZE=4MB` into a module with no JavaScript
  beside it. The stack is 4 MB because rounding edges fails with the default
  of 64 KB. Exceptions are WebAssembly's own, so that an operation can catch
  what the kernel throws when memory runs out.
- **One include given on the command line.** `SM_API/src/SmApiImportExport.cpp`
  is compiled with `-include SmApiGeneral.h`. The kernel's own build gives it
  that header through a precompiled header.
- **No oneTBB.** SMLib calls `tbb::parallel_for`, `tbb::task_arena`, and
  TBB's scalable allocator. `shim/tbb/` comes first on the include path and
  answers them on one thread with the C allocator. The module holds no code
  of oneTBB.
- **Only two libraries.** Nothing of the kernel's USD, Python, or import and
  export libraries is compiled.
- **What is exported.** `malloc`, `free`, `_initialize`, and every operation
  of `basehalfWorldKernel.h`; the script reads their names from the header.
  The kernel's own functions are not exported.

The module asks its host for ten functions: a clock, writing, reading,
closing, seeking and duplicating a file, the environment, ending, and a
notice that its memory grew. The loader gives it the clock, drops what it
writes, and answers the rest with "not here".
