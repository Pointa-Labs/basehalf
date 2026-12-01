# What the package holds

Status: Active (2026-11-05). Implemented. Revised 2026-11-21 (D142): the two extensions of
JSON's language service ship.
Decision: [D122](../decisions.md#d122--the-package-holds-what-basehalf-runs-new-2026-11-05)
Related: [app update](app-update.md) (the limit on an archive),
[built-in AI Video and no plugins](built-in-ai-video-and-no-plugins.md) (which
extensions run and install),
[dependency policy](../dependency-policy.md),
[verification and delivery](../harness/verification-and-delivery.md),
[the upstream record](../vscode-upstream.md) (what a base
update has to do again)

## The rule

**The package holds what BaseHalf runs, and nothing else.**

One list says which built-in extensions run and which ship. What the package
declares decides which npm packages ship, not what happens to lie in
`node_modules` on the machine that builds it.

## Problem

The archive of 0.6.1 was 462 MiB, of the 500 that installed applications accept.
Measured in that archive, by what is compressed and what is unpacked:

| What | In the archive | Unpacked | Why it never ran |
| --- | --- | --- | --- |
| `node_modules/@embedpdf`, among it five families of fonts | 131 MiB | 171 MiB | The reader runs its own bundle in `extensions/basehalf/content-viewer-out`, with the one font it uses. Nothing loads this copy. |
| Source maps | 71 MiB | 330 MiB | Only a build on a CI service stripped them, and BaseHalf packages on a maintainer's machine. |
| 42 built-in extensions outside the allowlist, and `extensions/node_modules` | 28 MiB | 107 MiB | The allowlist does not let them run. |
| The runtime of `@github/copilot` | 25 MiB | 87 MiB | The agent host it serves is switched off. |
| `@microsoft/mxc-sdk` | 17 MiB | 46 MiB | Tools of a terminal sandbox on other systems. |
| Native files of other systems in `node_modules` | 6 MiB | 23 MiB | They cannot load here. |
| The bundle of VS Code's Agents window | 4 MiB | 18 MiB | No entry opens it. |
| **Together** | **281 MiB** | **781 MiB** | |

Three more things came out of the same measurements:

- `npm ls --omit=dev`, which lists what ships, also lists packages that nobody
  declares and that only happen to lie in `node_modules`. There were 127 of them
  on the machine that built 0.6.1, 33 MiB unpacked. What shipped depended on the
  machine.
- `@vscode/vsce-sign` was one of them. Its license allows it only with
  Microsoft's products. It shipped by accident and without its program, so that
  **Install Codex Extension and Install Claude Code Extension always failed in a
  packaged BaseHalf**, with "Signature verification failed with 'ENOENT' error."
  A development host does not check signatures, so nobody saw it.
- `extensions/copilot` did not ship, and `compile` and `watch` still built it. In
  development its watchers held about 2.7 GB of memory and its `node_modules` 1.3
  GB of disk. `src/vs/sessions` was 506 files of a window BaseHalf never opens.

## Goals

- A download and an installed application about two thirds smaller.
- A package that is the same whatever else is in `node_modules`.
- A check that refuses a package holding what it should not, before it is signed.
- The agent extensions install in a packaged BaseHalf.
- A development machine that does not build and watch `extensions/copilot`, which never
  shipped. The other extensions that do not ship still build there: they cost little, and
  admitting one takes no change to the watchers.

## Non-goals

- Taking Chat, Notebook, Debug, Testing, or Tasks out of the workbench. They are
  about 5.5 of the 18.5 MiB of the main bundle, 1.5 MiB of the download, and an
  estimated 50 to 60 ms of a start of about 0.95 s, and taking them out means
  changing 83 of VS Code's files and its extension API, which D76 keeps. See
  [D122](../decisions.md#d122--the-package-holds-what-basehalf-runs-new-2026-11-05).
- Deleting the source of the extensions that do not run. They do not ship and
  cost nothing, and admitting one later takes one line.
- Updating Electron or the base.
- Admitting another built-in extension. That is a product decision of its own, as D123
  made one for two of them and D142 for the two of JSON's language service.

## Terms

- **The package**: the application bundle, and the archive and the disk image
  made from it.
- **Runs**: is loaded in a process of BaseHalf in any state a user can reach
  without changing a setting that BaseHalf turns off.
- **Declared**: reachable from `dependencies` in `package.json`.

## Required behavior

### What the package holds

1. **Built-in extensions.** The package holds exactly the built-in extensions of
   the allowlist, and `extensions/basehalf`, which holds bundles and fonts and runs
   no code, without what they are built from. `basehalfBuiltInExtensions.ts` is the one list: the allowlist reads it
   to decide what runs and the build reads it to decide what ships.
   `extensions/node_modules` does not ship: the extensions that run have bundled
   what they need. `product.json` names no extension to download into the package.
2. **No source maps.** No `.map` file ships. The packaging script keeps them
   beside the archive, as `BaseHalf-<version>-darwin-<arch>-sourcemaps.zip`, to read
   a stack from a report. This file is not a release asset.
3. **Declared npm packages only.** What is not declared does not ship, whatever
   lies in `node_modules`.
4. **`dependencies` is what runs from `node_modules`.** What a bundle takes in
   when it is built, or what only gives types to code that does not run, is in
   `devDependencies`. So are:
   - `@embedpdf/fonts-sc`, `@embedpdf/models`, `@embedpdf/pdfium`, the engine,
     the core, and the plugins of EmbedPDF that the PDF reader uses, and `preact`,
     which the reader's bundle takes in (D135), and `yjs`, of which the workbench
     has a bundle in `markdown/common/vendor`;
   - in `extensions/basehalf`, the libraries of the board engine (footprints, the
     router, and the writer of Gerber files, with what they need, and the
     microcontroller of a board that is run), which the engine's bundle
     `board-engine-out/boardEngine.js` takes in (D162, D163). Rapier, the
     physics of a running world, is no npm package since D201: BaseHalf builds
     it from its source into `physics-engine-src/rapier/`, which
     `physics-engine-out/physicsEngine.js` takes in, and which does not ship,
     as nothing a bundle is built from does;
   - `@github/copilot`, `@github/copilot-sdk`, `@vscode/copilot-api`,
     `@anthropic-ai/sdk`, `@microsoft/dev-tunnels-*`, `ssh2`, and `zod`, of the agent
     host and of its tunnels;
   - `@microsoft/mxc-sdk` and `@vscode/sandbox-runtime`, of the terminal sandbox of
     the chat's tools;
   - `playwright-core`, of the chat's browser tools.
5. **Native files of this system and this architecture.** `node-pty` ships the
   prebuilt program of the system and architecture of the package only.
6. **No Agents window and no agent host.** Their bundles, page, and resources do not ship.
7. **Notices.** What leaves `node_modules` takes its license text with it, so its notices
   stay in the package: those of what the reader's bundle holds beside it, as
   `content-viewer-out/pdfViewerNotices.txt`, that of three.js beside the bundle the
   world view draws with, as `world-view-vendor-out/worldViewVendorNotices.txt`, those of
   the libraries of the board engine beside its bundle, as
   `board-engine-out/boardEngineNotices.txt`, which also lists the packages the router
   carries within its own file with the license of each, and the licences of rp2040js
   and of the RP2040's boot ROM, whose code BaseHalf's own RP2040 holds (D208), those of Rapier and of
   every crate its module holds beside the physics' bundle, as
   `physics-engine-out/physicsEngineNotices.txt` (D193, D201), and
   those of `yjs` and `lib0`, which the workbench bundles, in `ThirdPartyNotices.txt`.

The list of rule 1 holds, since D142, JSON's language service
(`json-language-features`) and the extension that tells it which files are
settings (`configuration-editing`). Each ships as its bundle: the client and
the server of the service, 652 and 364 KB, and one bundle of 128 KB, with
their manifests and icons, 1,175,247 bytes in 13 files, about 0.3 MiB of
the archive. Neither needs `extensions/node_modules`.

### What the tree holds

8. `extensions/copilot` is not in the tree. `compile`, `watch`, and the
   packaging build nothing of it.
9. `src/vs/sessions` holds only `common/theme.ts` and `common/sizes.ts`,
   which register colors and sizes that the workbench reads
   (`--vscode-agents-fontWeight-semiBold` among them).
10. **What asks for the Agents window gets an ordinary window.** `--agents`, and the
    command behind it, give what a start without arguments gives, and one more empty
    window when BaseHalf is running. Help does not list `--agents`. No window loads the
    page of the Agents window, also not a window restored from a state that an earlier
    build saved.

### The signature of an extension

11. BaseHalf verifies no signature of an extension, and `extensions.verifySignature` is
    not a setting. The check that VS Code has needs `@vscode/vsce-sign`, which BaseHalf may
    not ship. What may install is fixed by its exact identity, name and id ([built-in AI
    Video and no plugins](built-in-ai-video-and-no-plugins.md), rule 11), and it comes from
    the gallery over HTTPS. Its updates keep VS Code's delay, two hours by default, so that
    an upload that is withdrawn soon does not reach anyone.

### Installing an agent extension

12. **The user installs an agent extension, with one click.** The agent extensions do
    not ship and nothing installs them by itself. Choosing Codex Extension or Claude Code
    Extension in the Agent Area shows Install, and one click on it installs the extension
    and starts the session. Nothing asks anything between: BaseHalf has chosen these two by
    their identity, so the question whether to trust their publishers is not the user's.
    The install skips the question for itself. `trustedExtensionPublishers` in `product.json`
    stays empty, because it would also take away the delay of their updates (rule 11).
13. **The session is the only place the extension shows.** Its view fills the Agent Area
    from the first moment, also right after the install. No icon comes for it beside Files,
    Git, and Search, and no entry in the status bar opens it over the canvas.
14. Before the install the session says "Not installed." and has one button.

## Failure and recovery

- A package that breaks 1 to 6 is refused by the layout check that the packaging
  script runs before it makes the archive. The script stops, and nothing is signed.
- A feature that cannot be reached and that would load a package that does not ship
  does so where it is used, so that nothing fails at a start. If a setting that BaseHalf
  turns off is turned on by hand, such a feature fails there, with the error in its log.
  The agent host, for one, is a process whose program does not ship. BaseHalf does not
  repair this.
- An extension that the gallery serves damaged fails where it is unpacked, as it
  always did. The installation is not left half done.

## Compatibility

- An update replaces the whole application, so nothing that left the package stays
  behind, and a user's data does not name any of it.
- A user who installed an agent extension keeps it. No user of a packaged build could
  have, as long as the install failed.
- A worktree or a checkout keeps the ignored folders of what left the tree
  (`extensions/copilot/node_modules`, `out/vs/sessions`) until they are deleted by
  hand. Nothing reads them.
- A watcher started before this change has `watch-copilot` in it and has to be
  restarted.

## Acceptance criteria

1. In a package, no file ends in `.map`.
2. Every extension in the package is on the allowlist or is `extensions/basehalf`, and
   every built-in extension of the allowlist is in the package.
3. Every declared npm package is in the package, but for what `build/.moduleignore` takes
   out and `tslib`, which nothing that ships requires. A package holds neither `extensions/node_modules`, nor `node_modules/@embedpdf`,
   `@github/copilot*`, `@microsoft/mxc-sdk`, `@microsoft/dev-tunnels-*`,
   `@vscode/copilot-api`, `@vscode/sandbox-runtime`, `@vscode/vsce`,
   `@vscode/vsce-sign*`, `playwright-core`, `@anthropic-ai/sdk`, `yjs`, or `lib0`.
4. A package holds no `out/vs/sessions` and no `out/vs/platform/agentHost`. `extensions/basehalf`
   holds nothing it is built from. `ThirdPartyNotices.txt` holds the licenses of `yjs` and `lib0`.
5. `node-pty/prebuilds` holds the folder of the package's system and architecture
   only.
6. Two builds from two `node_modules` that differ by a package nobody declares hold
   the same list of npm packages.
7. The archive is under 200 MiB.
8. In a packaged window: BaseHalf starts with no error of a missing module in its
   logs; a PDF with Chinese text in fonts it does not embed opens and shows its text;
   the Agent Area's terminal runs; Search finds text; Source Control shows a change.
9. In a packaged window with a new profile, one click on Install Claude Code Extension,
   and one on Install Codex Extension, installs it with no dialog. The session's view is as
   high as the session, the sidebar shows Files, Git, and Search, and no status bar entry
   opens the extension.
10. `basehalf --agents` opens an ordinary window, one more empty one when BaseHalf is running,
    and a window state that holds the workspace of the Agents window opens an ordinary one too.
11. `npm run compile` and `npm run watch` start nothing of `extensions/copilot`, and a
    development host starts.
12. The full gate of [verification and delivery](../harness/verification-and-delivery.md)
    is green, the smoke also against the packaged application.
13. An installed 0.6.1 is updated to the package for real.

## Verification

```bash
build/basehalf/package-darwin.sh arm64 --notes-file <notes>   # runs the layout check
npm run basehalf:package:layout-check -- --app VSCode-darwin-arm64/BaseHalf.app
npm run basehalf:package:agent-install -- --app VSCode-darwin-arm64/BaseHalf.app
npm run basehalf:package:agent-install -- --app VSCode-darwin-arm64/BaseHalf.app --agent codex
npm run basehalf:smoke-no-compile -- --packaged-app VSCode-darwin-arm64/BaseHalf.app
```

`basehalf:package:agent-install` needs the network, downloads about 150 MiB, and opens a
window on a new profile. It is not part of CI.
