#!/bin/sh
#---------------------------------------------------------------------------------------------
#  Copyright (c) Pointa Labs. All rights reserved.
#  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
#---------------------------------------------------------------------------------------------

# Builds the world engine's WebAssembly module: the geometry kernel of NVIDIA USD BRep
# (SMLib and SM_API) with BaseHalf's operations, as one file with no JavaScript beside it.
# README.md in this folder says what is pinned and what differs from the kernel as published.
#
# Usage: sh build/basehalf/world-kernel/build.sh
#   BASEHALF_KERNEL_SOURCE  a checkout of the kernel at the pinned commit; when it is not
#                           set, the script fetches one into .build/world-kernel/source.
#   BASEHALF_KERNEL_JOBS    how many files to compile at once (by default, one per processor).

set -eu

KERNEL_URL=https://github.com/NVIDIA-Omniverse/usd-brep.git
KERNEL_TAG=v1.0.2
KERNEL_COMMIT=9701dd0cf4b8f4fe379290b3032e9407deb220df

# -O2 is the measured choice; exceptions are WebAssembly's own, which need no JavaScript.
COMPILE_FLAGS="-std=c++17 -O2 -fwasm-exceptions -DNDEBUG -DSM_API_EXPORTS -w"
LINK_FLAGS="-O2 -fwasm-exceptions -sSTANDALONE_WASM --no-entry -sALLOW_MEMORY_GROWTH -sSTACK_SIZE=4MB"

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
WORK=$ROOT/.build/world-kernel
OUT=$ROOT/extensions/basehalf/world-kernel
MODULE=$OUT/basehalfWorldKernel.wasm

if ! command -v em++ >/dev/null 2>&1; then
	echo "em++ is not on PATH. Install Emscripten and activate it in this shell:" >&2
	echo "  git clone https://github.com/emscripten-core/emsdk.git && cd emsdk" >&2
	echo "  ./emsdk install latest && ./emsdk activate latest && . ./emsdk_env.sh" >&2
	exit 1
fi

# The kernel's sources, at the pinned commit.
SOURCE=${BASEHALF_KERNEL_SOURCE:-}
if [ -z "$SOURCE" ]; then
	SOURCE=$WORK/source
	if [ ! -d "$SOURCE/.git" ]; then
		mkdir -p "$WORK"
		git clone --depth 1 --branch "$KERNEL_TAG" "$KERNEL_URL" "$SOURCE"
	fi
fi
if [ ! -d "$SOURCE/source/SMLib/src" ] || [ ! -d "$SOURCE/source/SM_API/src" ]; then
	echo "$SOURCE does not hold the kernel's sources (source/SMLib and source/SM_API)." >&2
	exit 1
fi
HEAD_COMMIT=$(git -C "$SOURCE" rev-parse HEAD)
case "$HEAD_COMMIT" in
	"$KERNEL_COMMIT"*) ;;
	*)
		echo "$SOURCE is at $HEAD_COMMIT, and the pinned commit is $KERNEL_COMMIT ($KERNEL_TAG)." >&2
		exit 1
		;;
esac

sha256() {
	if command -v sha256sum >/dev/null 2>&1; then
		sha256sum "$1" | cut -d ' ' -f 1
	else
		shasum -a 256 "$1" | cut -d ' ' -f 1
	fi
}

mkdir -p "$WORK/obj" "$OUT"

# BaseHalf's changes to the kernel's sources, in the order of their names. The checkout
# is left as it is: each file a patch changes is copied, the patches are applied to the
# copies, and a copy is compiled in place of the file it is a copy of.
PATCHED=$WORK/patched
rm -rf "$PATCHED"
mkdir -p "$PATCHED/source/SMLib/inc" "$PATCHED/source/SM_API/inc"
PATCHES=
for patch in "$HERE"/patches/*.diff; do
	[ -f "$patch" ] || continue
	for changed in $(sed -n 's|^+++ b/||p' "$patch"); do
		if [ ! -f "$PATCHED/$changed" ]; then
			mkdir -p "$PATCHED/$(dirname "$changed")"
			cp "$SOURCE/$changed" "$PATCHED/$changed"
		fi
	done
	if ! patch -s -p1 -d "$PATCHED" < "$patch"; then
		echo "$(basename "$patch") does not apply to the kernel at the pinned commit." >&2
		exit 1
	fi
	PATCHES="$PATCHES $(basename "$patch"):$(sha256 "$patch")"
done
find "$PATCHED" -name '*.orig' -delete

# The stand-in for TBB comes first, so that the kernel's includes of tbb/ find it.
INCLUDES="-I$HERE/shim -I$PATCHED/source/SMLib/inc -I$PATCHED/source/SM_API/inc -I$SOURCE/source/SMLib/inc -I$SOURCE/source/SM_API/inc"
# The kernel keeps the names of its source files for its messages. They are written
# without the folders they happen to be in, so that the same sources give the same
# module wherever they are built.
INCLUDES="$INCLUDES -ffile-prefix-map=$PATCHED=kernel -ffile-prefix-map=$SOURCE=kernel -ffile-prefix-map=$HERE=world-kernel"

# Objects compiled with other flags, or by another compiler, are compiled again.
EMSCRIPTEN_VERSION=$(em++ -dumpversion)
STAMP="$EMSCRIPTEN_VERSION | $COMPILE_FLAGS | $INCLUDES |$PATCHES"
if [ ! -f "$WORK/obj/stamp.txt" ] || [ "$(cat "$WORK/obj/stamp.txt")" != "$STAMP" ]; then
	rm -f "$WORK"/obj/*.o
	printf '%s\n' "$STAMP" > "$WORK/obj/stamp.txt"
fi

# One line for each file: its object's name and its source. The kernel's two StdAfx.cpp
# only build a precompiled header for another compiler.
{
	for library in SMLib SM_API; do
		for file in "$SOURCE/source/$library/src"/*.cpp; do
			name=$(basename "$file" .cpp)
			[ "$name" = StdAfx ] && continue
			# A file that a patch changed is compiled from its changed copy.
			[ -f "$PATCHED/source/$library/src/$name.cpp" ] && file=$PATCHED/source/$library/src/$name.cpp
			printf '%s\n' "${library}_$name.o $file"
		done
	done
	for file in "$HERE"/*.cpp; do
		printf '%s\n' "basehalf_$(basename "$file" .cpp).o $file"
	done
} > "$WORK/files.txt"

# Compiles one file unless its object is newer than it. BaseHalf's own files are compiled
# every time, because their headers change with them.
cat > "$WORK/compile-one.sh" <<'COMPILE_ONE'
object=$BASEHALF_OBJECTS/$1
source=$2
extra=
case "$1" in
	basehalf_*) rm -f "$object"; extra="-I$BASEHALF_HERE" ;;
	# The kernel's own build gives this file its includes through a precompiled header.
	SM_API_SmApiImportExport.o) extra="-include SmApiGeneral.h" ;;
esac
if [ -f "$object" ] && [ -z "$(find "$source" -newer "$object")" ]; then
	exit 0
fi
if ! em++ $BASEHALF_COMPILE_FLAGS $BASEHALF_INCLUDES $extra -c "$source" -o "$object" 2> "$object.log"; then
	rm -f "$object"
	echo "FAILED $source" >&2
	head -30 "$object.log" >&2
	exit 1
fi
rm -f "$object.log"
COMPILE_ONE

JOBS=${BASEHALF_KERNEL_JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
export BASEHALF_OBJECTS="$WORK/obj" BASEHALF_HERE="$HERE" BASEHALF_COMPILE_FLAGS="$COMPILE_FLAGS" BASEHALF_INCLUDES="$INCLUDES"
echo "Compiling $(wc -l < "$WORK/files.txt" | tr -d ' ') files, $JOBS at once."
if ! xargs -P "$JOBS" -L 1 sh "$WORK/compile-one.sh" < "$WORK/files.txt"; then
	echo "The module was not built: a file did not compile." >&2
	exit 1
fi

# Every operation of the header is exported, with what the loader needs to pass lists.
EXPORTS=_malloc,_free
for name in $(sed -n 's/^[a-z].*[ *]\(bh_[a-z_]*\)(.*/\1/p' "$HERE/basehalfWorldKernel.h"); do
	EXPORTS=$EXPORTS,_$name
done
sed 's/ .*//; s|^|'"$WORK"'/obj/|' "$WORK/files.txt" > "$WORK/objects.rsp"
echo "Linking."
em++ $LINK_FLAGS -sEXPORTED_FUNCTIONS="$EXPORTS" "@$WORK/objects.rsp" -o "$MODULE"
# The linker marks the module as a program to run; it is a file that is loaded.
chmod 644 "$MODULE"

# What the module was built from.
{
	printf '{\n'
	printf '\t"kernel": {\n'
	printf '\t\t"name": "NVIDIA USD BRep (SMLib and SM_API)",\n'
	printf '\t\t"repository": "%s",\n' "$KERNEL_URL"
	printf '\t\t"tag": "%s",\n' "$KERNEL_TAG"
	printf '\t\t"commit": "%s"\n' "$HEAD_COMMIT"
	printf '\t},\n'
	printf '\t"emscripten": "%s",\n' "$EMSCRIPTEN_VERSION"
	printf '\t"compileFlags": "%s",\n' "$COMPILE_FLAGS"
	printf '\t"linkFlags": "%s",\n' "$LINK_FLAGS"
	printf '\t"exports": "%s",\n' "$EXPORTS"
	printf '\t"module": {\n'
	printf '\t\t"file": "basehalfWorldKernel.wasm",\n'
	printf '\t\t"bytes": %s,\n' "$(wc -c < "$MODULE" | tr -d ' ')"
	printf '\t\t"sha256": "%s"\n' "$(sha256 "$MODULE")"
	printf '\t},\n'
	printf '\t"patches": {'
	separator=
	for patch in "$HERE"/patches/*.diff; do
		[ -f "$patch" ] || continue
		printf '%s\n\t\t"%s": "%s"' "$separator" "$(basename "$patch")" "$(sha256 "$patch")"
		separator=,
	done
	printf '\n\t},\n'
	printf '\t"sources": {\n'
	separator=
	for file in "$HERE"/*.h "$HERE"/*.cpp "$HERE"/shim/tbb/*.h; do
		printf '%s\t\t"%s": "%s"' "$separator" "${file#"$HERE"/}" "$(sha256 "$file")"
		separator=',
'
	done
	printf '\n\t}\n'
	printf '}\n'
} > "$OUT/basehalfWorldKernel.json"

# The kernel's licence, and of its notices what concerns the two libraries in the module.
{
	printf '%s\n\n' "basehalfWorldKernel.wasm holds SMLib and SM_API, the solid modelling kernel of NVIDIA USD BRep $KERNEL_TAG, compiled from $KERNEL_URL at commit $HEAD_COMMIT."
	printf '%s\n\n' "The module holds no code of any other component of USD BRep. SMLib calls oneTBB in three places; the module is compiled with a single-thread stand-in written for BaseHalf and holds no code of oneTBB. Its entry in the kernel's notices is kept below, because the kernel's sources name it."
	printf '%s\n\n' "BaseHalf changes files of SMLib before it compiles them. The changes are the files under build/basehalf/world-kernel/patches of BaseHalf's sources, each of which names the files it changes; they are under the licence of the files they change."
	printf '%s\n\n' "---- LICENSE of USD BRep ----"
	cat "$SOURCE/LICENSE"
	printf '\n%s\n\n' "---- From THIRD_PARTY_NOTICES.md of USD BRep ----"
	# Its opening statement, up to the first rule.
	awk '/^---$/ { exit } { print }' "$SOURCE/THIRD_PARTY_NOTICES.md"
	# The entry of oneTBB, up to the next entry.
	awk '/^## / { inside = /oneTBB/ } inside { print }' "$SOURCE/THIRD_PARTY_NOTICES.md"
} > "$OUT/basehalfWorldKernelNotices.txt"

echo "Wrote $MODULE ($(wc -c < "$MODULE" | tr -d ' ') bytes), basehalfWorldKernel.json and basehalfWorldKernelNotices.txt."
