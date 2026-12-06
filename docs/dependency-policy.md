# Dependency & license policy

Why this exists: BaseHalf is open source (Apache-2.0) **and** intended to be
commercialized (open-core). Both depend on us being able to **relicense** the
code and ship proprietary editions. A single incompatible dependency can break
that. This policy keeps the dependency tree clean. It also operationalizes a
rule we already committed to legally: the founder CIIAA (§2.9) forbids pulling
copyleft code into company software.

## License categories

| Category | Licenses | Rule |
|---|---|---|
| ✅ **Allowed** | MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, CC0, Unlicense, public domain | Use freely. |
| ⚠️ **Review needed** | MPL-2.0, LGPL-2.1/3.0 (weak copyleft); CC-BY-4.0 for what is not code (fonts, icons) | Allowed only after a maintainer reviews *how* it's used. Modifications to MPL files must stay open; LGPL must stay dynamically linked/replaceable; CC-BY needs its attribution in the notices that ship. An accepted package is an exception by name and version in the CI check, not a license added to the allowlist. |
| ⛔ **Not accepted** | GPL, AGPL, SSPL, BSL/BUSL, Elastic License, **and any "source-available" / non-commercial license** | These either force us to open-source proprietary code or require a separate commercial license — both kill relicensing/commercialization. |

When in doubt, open an issue before adding the dependency.

## Canvas / editor stack (the libraries we actually use)

[D8](decisions.md) covers the production stack decision. The picks below are
locked in; the rest are kept here as license guidance for anything else that
gets considered.

**Locked-in for v0:**

| Library | Role | License | Status |
|---|---|---|---|
| **React Flow** (`@xyflow/react`) | Canvas (free-position + edges) | MIT | ✅ Locked in |
| **BlockNote** | Block editor (Notion-style; MD round-trip) | MIT | ✅ Locked in |
| **EmbedPDF** (`@embedpdf/core`, `@embedpdf/engines`, `@embedpdf/plugin-*`, `@embedpdf/pdfium`) | The engine and headless parts under BaseHalf's own PDF reader (D135); bundles PDFium WASM | MIT (PDFium: Apache-2.0) | ✅ Locked in |
| **Preact** (`preact`) | The components of EmbedPDF's headless parts that draw the pages of the PDF reader | MIT | ✅ Locked in |
| **foliate-js** | Book reader: EPUB, MOBI, KF8, FictionBook, comic book archives (D81). Taken from its author's repository at a fixed commit; the npm package of that name is someone else's | MIT (with zip.js: BSD-3-Clause, fflate: MIT) | ✅ Locked in |
| **three.js** (`three`) | Draws the world view of Card Detail with WebGL (D161). Taken into a bundle of its own that holds only what the view uses, with its notice beside it; its types (`@types/three`) only type the view | MIT | ✅ Locked in |
| **tscircuit's board libraries** (`@tscircuit/footprinter` 0.0.452, `@tscircuit/capacity-autorouter` 0.0.1169, `circuit-json-to-gerber` 0.0.126, `circuit-json` 0.0.563) | The board engine (D162): footprints by name, the router that draws the copper, and the writer of Gerber and drill files. Each at an exact version, behind one module, taken into one bundle with their notices beside it. The router is used in its default pipeline, which asks no network; the build fails if the pipelines that ask a server reach the bundle. Nothing of them that needs React is taken: the package for the router's debug pictures is left out, and the lists of parts and positions are BaseHalf's own | MIT (`circuit-json`: ISC; `@tscircuit/footprinter` says ISC in its `package.json` and MIT in its license file) | ✅ Locked in |
| **What the board libraries need** (`@tscircuit/solver-utils`, `@tscircuit/circuit-json-util`, `@tscircuit/math-utils`, `@tscircuit/mm`, `@tscircuit/alphabet`, `format-si-unit`, `zod` 3, `@flatten-js/core`, `object-hash`, `fast-json-stable-stringify`, `transformation-matrix`) | Taken into the same bundle. `zod` stays at version 3, which the footprint library needs. The router's own file carries 58 more packages without their notices; `boardEngineNotices.txt` lists each with its license, and the build fails when the list changes | MIT (among what the router carries, `circuit-json`, `flatbush`, `flatqueue`, and `quickselect`: ISC) | ✅ Locked in |
| **polygon-clipping** 0.15.7 (with `splaytree` and `robust-predicates`) | The unions, differences, and intersections of polygons that the pours of a board are made with (D167), behind the board engine's one module, which puts every point on a grid of 2^-20 mm before each operation. A direct dependency at an exact version; the Gerber library had taken it into the same bundle before, for its own use | MIT (`robust-predicates`: Unlicense) | ✅ Locked in |
| **avr8js** 0.21.1 | Runs the firmware of a board's microcontroller (D163): the instruction set of the AVR family and the parts of a chip (ports, timers, a serial port, and, with D165, the hardware of the I2C and the SPI bus and the measuring of voltages). At an exact version, in the board engine's bundle with its notice beside it; no dependencies of its own, no file that is not its code. Which parts a chip has, at which addresses, is BaseHalf's own table | MIT | ✅ Locked in |
| **Rapier** (rapier3d-f64 0.35.1, the crate of double precision of rapier3d's sources (D221), and its JavaScript bindings, rapier.js 0.20.0) | The rigid-body physics of a running world (D193): bodies with mass, gravity, friction, contacts, joints, and their motors. BaseHalf's own code since D201: built from its source, https://github.com/dimforge/rapier at commit `3e12c2679cb1940a876bde93af9cec0cf2f57944` (tag `js-v0.20.0`, the commit npm's `@dimforge/rapier3d-deterministic-compat` 0.20.0 was built from), by `build/basehalf/rapier/build.sh`, as its build that computes alike on every machine. The sources are fetched at that commit and not kept; BaseHalf's changes are patches against it, each file they change marked so, and the bindings are written for double precision by the build. The module, its JavaScript and declarations, their record, and their notices are kept in `extensions/basehalf/physics-engine-src/rapier/`; behind one module of BaseHalf's (`physics-engine-src/physicsEngine.ts`), taken into a bundle of its own with its WebAssembly inlined and its notices beside it, which the build refuses where it asks a network or takes in a package of `node_modules` | Apache-2.0 | ✅ Locked in |
| **What Rapier's module holds** (parry3d-f64 0.30.2, nalgebra 0.35.0, glam 0.33.3, glamx 0.3.0, simba 0.10.2, libm 0.2.16, wasm-bindgen 0.2.127, and the rest of the 67 crates that `build/basehalf/rapier/Cargo.lock` names for the module) | Rapier's geometry (parry), its algebra (nalgebra, glam, simba), and its bindings (wasm-bindgen), compiled into its module from crates.io, each at its version and checksum; parry, the crate of double precision of parry3d's sources, at the checksum `build.sh` names, compiled with BaseHalf's patches of it (D222), each file they change marked so. Their licences are in `rapierNotices.txt`, and the build holds each to this policy (D201) | MIT, Apache-2.0, or either; bytemuck and wide: Zlib OR Apache-2.0 OR MIT; byteorder: Unlicense OR MIT; foldhash and unicode-ident: [awaiting review](#awaiting-review) | ✅ Locked in, two awaiting review |
| **rp2040js** 1.4.3 | The RP2040 of a board's run (D208): the ARMv6-M core, the chip's peripheral blocks, and the chip assembled from its description. BaseHalf's own code since D208: its source at the tag `v1.4.3`, commit `a4068f7b65aafd313a9bf41c1256252f7a0df0c6` (the `gitHead` of npm's `rp2040js` 1.4.3), taken into `extensions/basehalf/board-engine-src/chips/` with its licence beside it and its record in that folder's `README.md`, each file BaseHalf changed marked so. No package of `node_modules`: it is compiled into the board engine's bundle with BaseHalf's source, its licence in the notices beside it | MIT | ✅ Locked in |
| **The RP2040's boot ROM**, revision B1 (`chips/rp2040/bootrom.ts`) | What the chip runs from its reset, before the firmware (D208): the ROM as rp2040js 1.4.3 holds it, built from Raspberry Pi Ltd's `pico-bootrom` at commit `00a4a19114195e20fb817bdfbca1165e157eef37`, its licence in `chips/rp2040/BOOTROM-LICENSE` and in the notices beside the bundle. **Without its floating point library**: the sources' `bootrom/mufplib.S` and `bootrom/mufplib-double.S` are licensed for use on an RP2040 device alone or under the GPL version 2, so their bytes are 0 in BaseHalf's copy and BaseHalf's own functions run in their place | BSD-3-Clause; the floating point library, not taken: RP2040-only or GPL-2.0 | ✅ Locked in, without the floating point library |
| **VS Code workbench services** | Files, watching, working copies, UI state | MIT | ✅ Lower application substrate |

**Other vetted libraries (reference for future decisions):**

| Library | License | Verdict |
|---|---|---|
| **tldraw** | "tldraw license" — source-available, requires a commercial license for production use | ⛔ Not compatible with our Apache-2.0 + open-core path; we use React Flow instead. |
| **Excalidraw** (`@excalidraw/excalidraw`) | MIT | ✅ OK if we ever need free-form sketch (different from React Flow's node/graph). |
| **Konva** / **Fabric.js** | MIT | ✅ Lower-level 2D canvas. |
| **maxGraph** | Apache-2.0 | ✅ Diagramming. |
| **`@vscode/vsce-sign`** | Microsoft Software License Terms: "only with" Microsoft's products | ⛔ Must not ship. BaseHalf verifies no signature of an extension instead (D122). |
| **BlockSuite** | MPL-2.0 (weak copyleft) | ⚠️ OK with care — but we picked BlockNote instead (smaller, Notion-shaped, MIT). |
| **ProseMirror / Tiptap** | MIT | ✅ Underlying engine — BlockNote sits on top. |
| **Yjs** | MIT | ✅ Local per-file rich-editor projection; multi-user sync remains deferred (D6). |
| **pdf.js** | Apache-2.0 | ✅ Safe renderer fallback, but not the product viewer; a direct integration would require rebuilding the viewer UX EmbedPDF already supplies. |
| **chokidar / Zustand** | MIT | ✅ Safe libraries, but retired from desktop orchestration now that BaseHalf runs on VS Code's native file and workbench services. |
| **SQLite** | Public domain | ✅ Reserved for the >5k-files-in-workspace storage swap (D8). |
| **Tantivy** (Rust) | MIT/Apache | ✅ Reserved for v1+ full-text search if needed. |

## Reviewed exceptions

Packages outside the allowlist that a maintainer has reviewed. Each is named
with its version in the CI check, so a new version is reviewed again
([D160](decisions.md)).

| Package | License | How BaseHalf uses it | What the license asks, and where it is met |
|---|---|---|---|
| **jschardet** 3.1.4 | LGPL-2.1+ | VS Code's guess of a file's encoding (`src/vs/workbench/services/textfile/common/encoding.ts`). The library is not changed and not bundled: it ships as the separate file `node_modules/jschardet/dist/jschardet.min.js`, loaded when a file's encoding is guessed, and can be replaced by another build of it | A notice that the library is used and under which license, and the license's text: its entry in `ThirdPartyNotices.txt` and the `LICENSE` beside the library, both in the application. That the user may replace the library and study the program to that end: no terms of BaseHalf's may forbid it. The license does not reach BaseHalf's own code |
| **@vscode/codicons** 0.0.46-21 | CC-BY-4.0 (the font; its code is MIT) | The icon font of the workbench | Attribution: the entry `vscode-codicons` in `ThirdPartyNotices.txt`, which is VS Code's and names the version VS Code recorded, 0.0.46-0 |

Reviewed by the owner on 2026-11-27. Neither stands in the way of a
commercial or closed edition: LGPL-2.1 binds the library, and CC-BY-4.0 allows
commercial use. This is the project's reading of the licenses, not legal
advice.

### Awaiting review

Two crates that Rapier's module holds are under permissive licenses that the
allowlist does not name. They were in npm's build of the module too, unseen,
and came to light when BaseHalf built it from its source (D201). Until the owner
reviews them, `build/basehalf/rapier/notices.mts` names them, says so at each
build, and stops on any other crate outside the allowlist.

| Crate | License | How the module uses it | What the license asks, and where it is met |
|---|---|---|---|
| **foldhash** 0.2.0 | Zlib | A hasher that parry uses for its tables, and hashbrown's by default | That its notice stays in its source and that a changed source says so; nothing of a binary. Its license is in `rapierNotices.txt` |
| **unicode-ident** 1.0.24 | (MIT OR Apache-2.0) AND Unicode-3.0 | wasm-bindgen's check of names, a dependency of its shared crate | Unicode's notice with the data's copies: in `rapierNotices.txt`, with its MIT license |

### The firmware of the tests

The tests and the smoke run firmware that was compiled from sketches of
BaseHalf's own with Arduino's cores, so each holds code of a core and of the
libraries under it. It is data of the tests, which they read as they read any
firmware: a program for another processor, with which no code of BaseHalf's is
linked. Neither the application nor a package of `packages/` holds it. What it
holds of others, file by file, is in
`src/vs/platform/basehalfBoards/test/testFirmwareNotices.txt`, which each file
of firmware names.

| Library | License | What the license asks, and where it is met |
|---|---|---|
| **Arduino's AVR core** 1.8.8 with Wire, EEPROM, and SPI; **the Arduino core for the RP2040** 6.4.0 with Wire, SPI, Keyboard, and HID_Keyboard; **ArduinoCore-API** | LGPL-2.1+ (the AVR core's SPI: LGPL-2.1 or GPL-2.0, taken under the first) | A notice that the library is used and under which license, and the license's text: the notices, and the line in each file that names them. That the library can be changed and the firmware built with it again: the sketch and the command stand beside each firmware, and the notices say where the library's source is at its version. That the user may change the firmware for their own use and take it apart to that end: the notices say so. The license does not reach BaseHalf's own code |
| **avr-libc** 2.0.0, **the Raspberry Pi Pico SDK** 2.3.1, **TinyUSB** 0.18.0, **littlefs**, **uzlib**, **newlib** 4.6.0 | BSD-3-Clause, MIT, Zlib, and for newlib those of its parts | Their notices with a binary: in the notices |
| **libgcc** and **libstdc++** of GCC 7.3.0 and 16.1.0 | GPL-3.0 with the GCC Runtime Library Exception 3.1 | Nothing of what GCC compiled |

The libraries' sources are not kept in the repository; the notices point to
where their publishers keep them. LGPL-2.1 speaks of access to them from the
same place. A file of firmware comes with its entry in the notices, and one
that takes in a library which is not in them comes to review first. This is
the project's reading of the licenses, not legal advice.

**Hard rule:** if a candidate requires a commercial license (tldraw), **replace
it with a permissive one** (React Flow or Excalidraw, both MIT). We'd rather
switch libraries than take on a commercialization blocker.

## Process

1. **Propose** a new runtime dependency in an issue; note its license.
2. CI runs **`license-check`** ([.github/workflows/license-check.yml](../.github/workflows/license-check.yml))
   and fails the PR on anything outside the ✅ allowlist. It checks the
   production dependencies of the product, from `package.json` at the root,
   which are what runs from `node_modules` in the application, and those of
   `packages/install/`.
3. To add a ⚠️ review-needed dependency, a maintainer adds it to
   [the reviewed exceptions](#reviewed-exceptions) and, by name and version,
   to `--excludePackages` in that workflow, in the same PR.
4. `ThirdPartyNotices.txt` at the root ships in the application. It is VS
   Code's list of what its source incorporates, and holds an entry for each
   reviewed exception whose license asks for a notice. The other packages in
   `node_modules` ship with their own license files.
5. What runs from `node_modules` goes in `dependencies`. What a bundle takes in when
   it is built goes in `devDependencies`, with its notices beside the bundle
   ([what the package holds](specs/what-the-package-holds.md)). Only what is declared
   ships: a package that merely lies in `node_modules` does not.
6. The crates of Rust compiled into Rapier's module are not npm packages, and the CI
   check does not see them. Rapier's build holds each to the allowlist
   (`build/basehalf/rapier/notices.mts`) and stops on one outside it, unless the crate is
   named there by name and version for review ([awaiting review](#awaiting-review)), and
   writes the license of each into the notices beside the physics' bundle (D201).

Dev-only tooling (test runners, linters) is lower-risk but should still avoid
copyleft where it could leak into shipped artifacts.
