/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Writes the notices of Rapier's module (docs/specs/world-physics.md, "Rapier, built from its source", D201): Rapier's
// licence, and that of every crate the module holds, which is every crate the bindings' crate depends on for its code, but
// for the macros that run while it compiles. Each crate's licence is held to the dependency policy
// (docs/dependency-policy.md): a crate under no licence of its allowlist, and not named below for review, stops the build.
//
// Usage: node build/basehalf/rapier/notices.mts <cargo metadata> <copy of the sources> <notices to write> <what the module is> [<patch>...]

import fs from 'fs';
import path from 'path';
import process from 'process';

interface IPackage {
	readonly id: string;
	readonly name: string;
	readonly version: string;
	readonly license: string | null;
	readonly repository: string | null;
	readonly source: string | null;
	readonly manifest_path: string;
	readonly targets: readonly { readonly kind: readonly string[] }[];
}

interface IMetadata {
	readonly packages: readonly IPackage[];
	readonly resolve: {
		readonly root: string;
		readonly nodes: readonly { readonly id: string; readonly deps: readonly { readonly pkg: string; readonly dep_kinds: readonly { readonly kind: string | null }[] }[] }[];
	};
}

const [metadataFile, copy, output, preamble, ...patches] = process.argv.slice(2);
if (!metadataFile || !copy || !output || !preamble) {
	throw new Error('Usage: node build/basehalf/rapier/notices.mts <cargo metadata> <copy of the sources> <notices to write> <what the module is> [<patch>...]');
}

/** The licences of the dependency policy's allowlist, by their SPDX names. */
const ALLOWED = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'CC0-1.0', 'Unlicense']);
/**
 * Crates under a permissive licence the policy's allowlist does not name, held for the owner's review (D201). They were in
 * npm's build of the module as well. Any other such crate stops the build.
 */
const FOR_REVIEW = new Map([
	['foldhash 0.2.0', 'Zlib'],
	['unicode-ident 1.0.24', 'Unicode-3.0, with MIT OR Apache-2.0'],
]);
/** Which of a crate's licences its notice gives, the first that it offers. */
const PREFERRED = ['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause', 'ISC', 'Unlicense', '0BSD', 'CC0-1.0', 'Zlib', 'Unicode-3.0'];

/** A licence expression as its terms that all hold, each the licences of which any one may be taken. */
function termsOf(expression: string): string[][] {
	return expression.replace(/\//g, ' OR ').split(/\s+AND\s+/).map(term => term.replace(/[()]/g, ' ').split(/\s+OR\s+/).map(each => each.trim()).filter(each => each.length > 0));
}

/** The file of a crate's folder that holds the text of one of its licences, where there is one. */
function licenceFile(folder: string, licence: string, only: boolean): string | undefined {
	const files = fs.readdirSync(folder).sort();
	const named: Record<string, RegExp> = {
		'MIT': /^licen[cs]e[-_]mit(\.md|\.txt)?$/i,
		'Apache-2.0': /^licen[cs]e[-_]apache(\.md|\.txt)?$/i,
		'Zlib': /^licen[cs]e[-_]zlib(\.md|\.txt)?$/i,
		'Unicode-3.0': /^licen[cs]e[-_]unicode(\.md|\.txt)?$/i,
		'Unlicense': /^unlicen[cs]e(\.md|\.txt)?$/i,
	};
	const own = named[licence] && files.find(file => named[licence].test(file));
	if (own) {
		return path.join(folder, own);
	}
	// A crate under one licence keeps its text in a file of a plain name.
	const plain = only ? files.find(file => /^(licen[cs]e|copying)(\.md|\.txt)?$/i.test(file)) : undefined;
	return plain ? path.join(folder, plain) : undefined;
}

const metadata: IMetadata = JSON.parse(fs.readFileSync(metadataFile, 'utf8'));
const byId = new Map(metadata.packages.map(each => [each.id, each]));
const nodes = new Map(metadata.resolve.nodes.map(each => [each.id, each]));

// The crates the module holds: those the root depends on for its code, and theirs, but for macros, which run while it compiles.
const held = new Set<string>();
const waiting = [metadata.resolve.root];
while (waiting.length > 0) {
	const id = waiting.pop()!;
	for (const dependency of nodes.get(id)?.deps ?? []) {
		const crate = byId.get(dependency.pkg)!;
		const forCode = dependency.dep_kinds.some(kind => kind.kind === null);
		const macro = crate.targets.some(target => target.kind.includes('proc-macro'));
		if (forCode && !macro && !held.has(crate.id)) {
			held.add(crate.id);
			waiting.push(crate.id);
		}
	}
}
// Rapier's own crate is compiled from the copy and is under Rapier's licence, at the top; parry is compiled from the copy too,
// and is listed with the crates.
const crates = [...held].map(id => byId.get(id)!).filter(crate => crate.source !== null || crate.name !== 'rapier3d').sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version, undefined, { numeric: true }));

const refused: string[] = [];
const reviewed: string[] = [];
const entries: string[] = [];
for (const crate of crates) {
	const named = `${crate.name} ${crate.version}`;
	const expression = crate.license ?? '';
	const terms = termsOf(expression);
	const allowed = terms.length > 0 && terms.every(term => term.some(licence => ALLOWED.has(licence)));
	if (!allowed) {
		if (FOR_REVIEW.has(named)) {
			reviewed.push(`${named} (${expression})`);
		} else {
			refused.push(`${named} (${expression || 'no licence named'})`);
			continue;
		}
	}
	const folder = path.dirname(crate.manifest_path);
	const texts: string[] = [];
	const taken: string[] = [];
	const used = new Set<string>();
	for (const term of terms) {
		const choices = [...term].sort((a, b) => (PREFERRED.indexOf(a) + 1 || 99) - (PREFERRED.indexOf(b) + 1 || 99));
		// The first licence offered whose text the crate holds, or else Apache-2.0, whose text is at the top of the notices.
		const chosen = choices.find(licence => licenceFile(folder, licence, term.length === 1 && terms.length === 1)) ?? (term.includes('Apache-2.0') ? 'Apache-2.0' : choices[0]);
		taken.push(chosen);
		const file = licenceFile(folder, chosen, term.length === 1 && terms.length === 1);
		if (file) {
			used.add(file);
		}
		texts.push(file ? fs.readFileSync(file, 'utf8').trim() : chosen === 'Apache-2.0' ? 'The crate holds no text of its licence. Its licence is the Apache License 2.0, whose text is at the top of these notices.' : `The crate holds no text of its licence, ${chosen}.`);
	}
	// A crate's notice of its copyright, where it keeps one apart from its licences' texts, goes with them.
	for (const file of fs.readdirSync(folder).sort()) {
		if (/^(notice|copying|copyright)(\.md|\.txt)?$/i.test(file) && !used.has(path.join(folder, file))) {
			texts.push(fs.readFileSync(path.join(folder, file), 'utf8').trim());
		}
	}
	const from = crate.repository ? `, ${crate.repository}` : '';
	entries.push(`---- ${named} (${expression}; here under ${taken.join(' and ')}${from}) ----\n\n${texts.join('\n\n')}\n`);
}
if (refused.length > 0) {
	throw new Error(`The module would hold crates under a licence outside the dependency policy: ${refused.join(', ')}.`);
}
for (const each of reviewed) {
	console.log(`Held for the owner's review (docs/dependency-policy.md): ${each}.`);
}

// Rapier's own licence, of the engine and of the bindings, which differ in their line of copyright only.
const engineLicence = fs.readFileSync(path.join(copy, 'LICENSE'), 'utf8').trim();
const bindingsLicence = fs.readFileSync(path.join(copy, 'typescript', 'LICENSE'), 'utf8').trim();
const changed = patches.flatMap(patch => [...fs.readFileSync(patch, 'utf8').matchAll(/^\+\+\+ b\/(\S+)/gm)].map(match => match[1]));
const parts = [
	preamble,
	changed.length > 0
		? `BaseHalf changed these files of Rapier, of its bindings, and of parry (crates/parry3d, the crate parry3d-f64 as crates.io publishes it) before it compiled them, each marked so at its top: ${[...new Set(changed)].join(', ')}. The changes are the files under build/basehalf/rapier/patches of BaseHalf's sources, under the licence of the files they change. The bindings, which are written for single precision, are compiled for double precision: in every file of typescript/src and typescript/src.ts, f32 is written as f64 and Float32Array as Float64Array, by build/basehalf/rapier/build.sh.`
		: 'BaseHalf compiles Rapier\'s sources as they are published, changing none of them.',
	`The module also holds the code of the ${crates.length} crates below, each from crates.io at the version and checksum of build/basehalf/rapier/Cargo.lock (parry3d-f64 at the checksum build.sh names, with the changes above), under the licence each names, and Rust's standard library of the compiler named in rapier.json, under the Apache License 2.0 or the MIT license at its users' option, Copyright The Rust Project Developers.`,
	`---- LICENSE of Rapier (rapier3d, src/ and crates/) ----\n\n${engineLicence}`,
	`---- LICENSE of rapier.js, Rapier's JavaScript bindings (typescript/) ----\n\n${bindingsLicence}`,
	...entries,
];
fs.writeFileSync(output, parts.join('\n\n').replace(/\r\n/g, '\n').replace(/\n*$/, '\n'));
console.log(`Wrote the notices of Rapier and of ${crates.length} crates.`);
