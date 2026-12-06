#!/bin/sh
#---------------------------------------------------------------------------------------------
#  Copyright (c) Pointa Labs. All rights reserved.
#  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
#---------------------------------------------------------------------------------------------

# Builds Rapier, the solver of a running world's physics, from its source: its WebAssembly module and the JavaScript of its
# bindings, rapier.js, as rapier.js's deterministic compat build makes them, into extensions/basehalf/physics-engine-src/rapier.
# README.md in this folder says what is pinned and what differs from npm's build of the same sources.
#
# Usage: sh build/basehalf/rapier/build.sh
#   BASEHALF_RAPIER_SOURCE  a checkout of rapier at the pinned commit; when it is not set, the script fetches one into
#                           .build/rapier/source.

set -eu

RAPIER_URL=https://github.com/dimforge/rapier.git
RAPIER_TAG=js-v0.20.0
RAPIER_COMMIT=3e12c2679cb1940a876bde93af9cec0cf2f57944
WASM_BINDGEN_VERSION=0.2.127
PARRY_VERSION=0.30.2
PARRY_URL=https://static.crates.io/crates/parry3d-f64/parry3d-f64-$PARRY_VERSION.crate
PARRY_SHA256=8c5f71cd1d7f0c475116a52c61baa8d0de69fc258bc4debf86cb4c4ca8f35f3f
TARGET=wasm32-unknown-unknown
FEATURES="serde-serialize debug-render profiler enhanced-determinism"

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
WORK=$ROOT/.build/rapier
# What is compiled lies at one absolute path on every machine and in every worktree: Cargo hashes the path of the crates it
# compiles from a folder into their symbols, and their order in the module follows those, so another path gave another
# module (the same functions in another order). BASEHALF_RAPIER_BUILD moves it, and then the module is not the record's.
BUILD=${BASEHALF_RAPIER_BUILD:-/tmp/basehalf-rapier}
OUT=$ROOT/extensions/basehalf/physics-engine-src/rapier
CARGO_HOME=${CARGO_HOME:-$HOME/.cargo}
TSC=$ROOT/node_modules/typescript/bin/tsc
ESBUILD=$ROOT/extensions/node_modules/.bin/esbuild

missing() {
	echo "$1" >&2
	exit 1
}
for tool in git cargo rustc node; do
	command -v "$tool" >/dev/null 2>&1 || missing "$tool is not on PATH. Rust comes from https://rustup.rs: rustup target add $TARGET."
done
[ -d "$(rustc --print sysroot)/lib/rustlib/$TARGET" ] || missing "Rust has no standard library for $TARGET: rustup target add $TARGET."
command -v wasm-bindgen >/dev/null 2>&1 || missing "wasm-bindgen is not on PATH: cargo install wasm-bindgen-cli --version $WASM_BINDGEN_VERSION --locked."
[ "$(wasm-bindgen --version)" = "wasm-bindgen $WASM_BINDGEN_VERSION" ] || missing "$(wasm-bindgen --version) is on PATH, and the crate is wasm-bindgen $WASM_BINDGEN_VERSION: cargo install wasm-bindgen-cli --version $WASM_BINDGEN_VERSION --locked."
[ -f "$TSC" ] && [ -x "$ESBUILD" ] || missing "TypeScript and esbuild are not installed: npm ci at the repository's root and in extensions."

# Rapier's sources, at the pinned commit.
SOURCE=${BASEHALF_RAPIER_SOURCE:-}
if [ -z "$SOURCE" ]; then
	SOURCE=$WORK/source
	if [ ! -d "$SOURCE/.git" ]; then
		mkdir -p "$WORK"
		git -c advice.detachedHead=false clone --depth 1 --branch "$RAPIER_TAG" "$RAPIER_URL" "$SOURCE"
	fi
fi
[ -f "$SOURCE/crates/rapier3d-f64/Cargo.toml" ] && [ -f "$SOURCE/typescript/src/lib.rs" ] || missing "$SOURCE does not hold Rapier's sources (crates/rapier3d-f64 and typescript/)."
HEAD_COMMIT=$(git -C "$SOURCE" rev-parse HEAD)
[ "$HEAD_COMMIT" = "$RAPIER_COMMIT" ] || missing "$SOURCE is at $HEAD_COMMIT, and the pinned commit is $RAPIER_COMMIT ($RAPIER_TAG)."

sha256() {
	if command -v sha256sum >/dev/null 2>&1; then
		sha256sum "$1" | cut -d ' ' -f 1
	else
		shasum -a 256 "$1" | cut -d ' ' -f 1
	fi
}

# A copy of what is compiled, BaseHalf's changes applied to it in the order of their names; the checkout is left as it is. The
# root manifest comes along because crates/rapier3d-f64 takes its version, edition, and dependencies from it.
COPY=$BUILD/work
rm -rf "$COPY"
mkdir -p "$COPY/crates" "$COPY/typescript/builds/rapier3d-deterministic"
cp "$SOURCE/Cargo.toml" "$SOURCE/LICENSE" "$COPY/"
cp -R "$SOURCE/src" "$COPY/src"
cp -R "$SOURCE/crates/rapier3d-f64" "$COPY/crates/rapier3d-f64"
cp -R "$SOURCE/typescript/src" "$SOURCE/typescript/src.ts" "$COPY/typescript/"
cp "$SOURCE/typescript/LICENSE" "$COPY/typescript/"

# parry, Rapier's geometry, as crates.io publishes it at the version Rapier asks: BaseHalf's patches change it too, so it is
# compiled from the copy, beside Rapier. Cargo's own copy of the crate's file serves where it has one, and else the file is
# fetched; either way it is the file of the hash below, which is the checksum the lock had of it.
PARRY=$WORK/parry3d-f64-$PARRY_VERSION.crate
if [ ! -f "$PARRY" ]; then
	mkdir -p "$WORK"
	CACHED=$(find "$CARGO_HOME/registry/cache" -name "parry3d-f64-$PARRY_VERSION.crate" 2>/dev/null | head -n 1)
	if [ -n "$CACHED" ]; then
		cp "$CACHED" "$PARRY"
	else
		command -v curl >/dev/null 2>&1 || missing "curl is not on PATH, and Cargo holds no parry3d-f64-$PARRY_VERSION.crate to take."
		curl -sSfL "$PARRY_URL" -o "$PARRY"
	fi
fi
[ "$(sha256 "$PARRY")" = "$PARRY_SHA256" ] || missing "$PARRY is not parry3d-f64 $PARRY_VERSION as crates.io publishes it (its hash is not $PARRY_SHA256)."
tar -xzf "$PARRY" -C "$COPY/crates"
mv "$COPY/crates/parry3d-f64-$PARRY_VERSION" "$COPY/crates/parry3d"

PATCHES=
for patch in "$HERE"/patches/*.diff; do
	[ -f "$patch" ] || continue
	patch -s -p1 -d "$COPY" < "$patch" || missing "$(basename "$patch") does not apply to Rapier at the pinned commit and parry $PARRY_VERSION."
	PATCHES="$PATCHES $patch"
done
find "$COPY" -name '*.orig' -delete

# The bindings in double precision (D221): rapier.js is written for Rapier in single precision, and BaseHalf compiles
# Rapier in double (the crates rapier3d-f64 and parry3d-f64, which are the same sources). So the bindings name that crate,
# every f32 of theirs is an f64, and every Float32Array a Float64Array, in their Rust and in their TypeScript: a number of
# JavaScript, which is a double, reaches the solver and comes back as it is. The patches of patches/doubles then change the
# few lines that this leaves wrong (a voxel's place in its grid, a colour of the debug lines).
find "$COPY/typescript/src" -type f -name '*.rs' -exec sed -i.bak -e 's/extern crate rapier3d as rapier;/extern crate rapier3d_f64 as rapier;/' -e 's/f32/f64/g' -e 's/Float32Array/Float64Array/g' {} +
find "$COPY/typescript/src.ts" -type f -name '*.ts' -exec sed -i.bak -e 's/Float32Array/Float64Array/g' {} +
find "$COPY/typescript" -name '*.bak' -delete
grep -q 'extern crate rapier3d_f64 as rapier;' "$COPY/typescript/src/lib.rs" || missing "The bindings' lib.rs does not name rapier3d as it did: the line that names the crate was not found."
for patch in "$HERE"/patches/doubles/*.diff; do
	[ -f "$patch" ] || continue
	patch -s -p1 -d "$COPY" < "$patch" || missing "doubles/$(basename "$patch") does not apply to the bindings of the pinned commit in double precision."
	PATCHES="$PATCHES $patch"
done
find "$COPY" -name '*.orig' -delete

# The bindings' crate, compiled with its lock. The paths of the sources in the module's messages are written without the
# folders they happen to be in, so that the same sources give the same module wherever they are built.
cp "$HERE/Cargo.toml" "$HERE/Cargo.lock" "$COPY/typescript/builds/rapier3d-deterministic/"
MANIFEST=$COPY/typescript/builds/rapier3d-deterministic/Cargo.toml
export CARGO_TARGET_DIR="$BUILD/target"
export RUSTFLAGS="--remap-path-prefix=$COPY=/rapier --remap-path-prefix=$CARGO_HOME/registry/src=/cargo/registry/src"
echo "Compiling Rapier for $TARGET."
cargo build --lib --release --locked --target "$TARGET" --manifest-path "$MANIFEST"
COMPILED=$CARGO_TARGET_DIR/$TARGET/release/rapier_wasm3d.wasm

# wasm-bindgen's JavaScript for the web, as rapier.js's compat build asks it of wasm-pack.
PKG=$WORK/pkg
rm -rf "$PKG"
wasm-bindgen "$COMPILED" --out-dir "$PKG" --typescript --target web

# rapier.js's TypeScript of three dimensions, as its compat build generates it (rapier-compat/gen_src.sh): its lines of two
# dimensions taken out, and its own init in place of the compat package's, which decoded the module from base64. The bundle
# that takes rapier.js in gives the module's bytes (extensions/basehalf/esbuild.physicsEngine.mts).
GEN=$WORK/gen3d
rm -rf "$GEN"
mkdir -p "$GEN"
cp -R "$COPY/typescript/src.ts/." "$GEN/"
rm -f "$GEN/raw.ts" "$GEN/init.ts"
find "$GEN" -type f -name '*.ts' -exec sed -i.bak '\:#if DIM2:,\:#endif:d' {} +
find "$GEN" -name '*.bak' -delete
sed 's/import.meta.url/"<deleted>"/g' "$PKG/rapier_wasm3d.js" > "$GEN/rapier_wasm3d.js"
cp "$PKG/rapier_wasm3d.d.ts" "$GEN/"
printf '%s\n' 'export * from "./rapier_wasm3d";' > "$GEN/raw.ts"
cat > "$GEN/init.ts" <<'INIT'
// Changed by BaseHalf (Pointa Labs), build/basehalf/rapier/build.sh: rapier.js's rapier-compat/src3d/init.ts, given the
// module's bytes by the bundle that takes rapier.js in, in place of the module in base64 that base64-js decoded.
// @ts-ignore: the bundler gives a .wasm file's bytes.
import module from "./rapier.wasm";
import wasmInit from "./rapier_wasm3d";

/**
 * Initializes RAPIER.
 * Has to be called and awaited before using any library methods.
 */
export async function init() {
    await wasmInit({ module_or_path: module });
}
INIT

# Its declarations, as rapier.js's own settings of TypeScript give them, and its JavaScript as one module.
rm -rf "$WORK/types"
node "$TSC" "$GEN/rapier.ts" --declaration --emitDeclarationOnly --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom --strict false --noImplicitAny --noImplicitThis --strictFunctionTypes --skipLibCheck --rootDir "$GEN" --outDir "$WORK/types"
(cd "$WORK" && "$ESBUILD" gen3d/rapier.ts --bundle --format=esm --platform=neutral --target=es2022 --external:./rapier.wasm --legal-comments=none --log-level=warning \
	--banner:js="// rapier.js 0.20.0, the JavaScript bindings of Rapier, with the JavaScript of wasm-bindgen for rapier.wasm: built by build/basehalf/rapier/build.sh from the sources named in rapier.json (D201). BaseHalf changed its init, which takes the module's bytes from the bundle that takes this file in, and the files its patches name." \
	--outfile="$WORK/rapier.js")

# What is kept: the module, its JavaScript and declarations, the record, and the notices.
rm -rf "$OUT"
mkdir -p "$OUT"
cp "$PKG/rapier_wasm3d_bg.wasm" "$OUT/rapier.wasm"
chmod 644 "$OUT/rapier.wasm"
cp "$WORK/rapier.js" "$OUT/rapier.js"
cp -R "$WORK/types/." "$OUT/"
cp "$PKG/rapier_wasm3d.d.ts" "$OUT/"

{
	printf '{\n'
	printf '\t"rapier": {\n'
	printf '\t\t"name": "Rapier in double precision (rapier3d-f64 0.35.1) and its JavaScript bindings (rapier.js 0.20.0)",\n'
	printf '\t\t"repository": "%s",\n' "$RAPIER_URL"
	printf '\t\t"tag": "%s",\n' "$RAPIER_TAG"
	printf '\t\t"commit": "%s"\n' "$HEAD_COMMIT"
	printf '\t},\n'
	printf '\t"parry": {\n'
	printf '\t\t"name": "parry3d-f64 %s, compiled from the copy with the patches",\n' "$PARRY_VERSION"
	printf '\t\t"crate": "%s",\n' "$PARRY_URL"
	printf '\t\t"sha256": "%s"\n' "$PARRY_SHA256"
	printf '\t},\n'
	printf '\t"rustc": "%s",\n' "$(rustc --version)"
	printf '\t"target": "%s",\n' "$TARGET"
	printf '\t"features": "%s",\n' "$FEATURES"
	printf '\t"rustflags": "--remap-path-prefix=<the copy>=/rapier --remap-path-prefix=<CARGO_HOME>/registry/src=/cargo/registry/src",\n'
	printf '\t"wasmBindgen": "%s",\n' "$WASM_BINDGEN_VERSION"
	printf '\t"wasmOpt": "none",\n'
	printf '\t"typescript": "%s",\n' "$(node -p "require('$ROOT/node_modules/typescript/package.json').version")"
	printf '\t"esbuild": "%s",\n' "$("$ESBUILD" --version)"
	printf '\t"module": {\n'
	printf '\t\t"file": "rapier.wasm",\n'
	printf '\t\t"bytes": %s,\n' "$(wc -c < "$OUT/rapier.wasm" | tr -d ' ')"
	printf '\t\t"sha256": "%s"\n' "$(sha256 "$OUT/rapier.wasm")"
	printf '\t},\n'
	printf '\t"javascript": {\n'
	printf '\t\t"file": "rapier.js",\n'
	printf '\t\t"bytes": %s,\n' "$(wc -c < "$OUT/rapier.js" | tr -d ' ')"
	printf '\t\t"sha256": "%s"\n' "$(sha256 "$OUT/rapier.js")"
	printf '\t},\n'
	printf '\t"patches": {'
	separator=
	for patch in $PATCHES; do
		printf '%s\n\t\t"%s": "%s"' "$separator" "${patch#"$HERE"/patches/}" "$(sha256 "$patch")"
		separator=,
	done
	printf '\n\t},\n'
	printf '\t"sources": {\n'
	printf '\t\t"Cargo.toml": "%s",\n' "$(sha256 "$HERE/Cargo.toml")"
	printf '\t\t"Cargo.lock": "%s",\n' "$(sha256 "$HERE/Cargo.lock")"
	printf '\t\t"build.sh": "%s",\n' "$(sha256 "$HERE/build.sh")"
	printf '\t\t"notices.mts": "%s"\n' "$(sha256 "$HERE/notices.mts")"
	printf '\t}\n'
	printf '}\n'
} > "$OUT/rapier.json"

# Rapier's licence and those of the crates the module holds, each held to the dependency policy.
cargo metadata --format-version 1 --locked --filter-platform "$TARGET" --manifest-path "$MANIFEST" > "$WORK/metadata.json"
# shellcheck disable=SC2086
node "$HERE/notices.mts" "$WORK/metadata.json" "$COPY" "$OUT/rapierNotices.txt" \
	"rapier.wasm and rapier.js hold Rapier 0.35.1 in double precision (the crate rapier3d-f64) and rapier.js 0.20.0, its JavaScript bindings, compiled from $RAPIER_URL at commit $HEAD_COMMIT (tag $RAPIER_TAG) with the features $FEATURES, and the JavaScript of wasm-bindgen $WASM_BINDGEN_VERSION." $PATCHES

echo "Wrote $OUT: rapier.wasm ($(wc -c < "$OUT/rapier.wasm" | tr -d ' ') bytes), rapier.js, its declarations, rapier.json, and rapierNotices.txt."
