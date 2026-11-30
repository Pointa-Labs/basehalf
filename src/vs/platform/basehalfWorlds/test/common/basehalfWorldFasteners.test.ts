/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_THREADS, baseHalfWorldFastenerSteps, describeBaseHalfWorldFastener, describeBaseHalfWorldHoles, readBaseHalfWorldFastener } from '../../common/basehalfWorldFasteners.js';
import { BaseHalfWorldThread, IBaseHalfWorldHoleStep } from '../../common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';

/**
 * Holes by what goes in them and fasteners by their standards, without the
 * engine (docs/specs/worlds.md, "Holes by what goes in them" and
 * "Fasteners", D178): each figure of the specification's two tables as the
 * code holds it, the names of fasteners, and the errors of the reader.
 */
suite('BaseHalf worlds: holes by what goes in them and fasteners by their standards (D178)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The columns of the tables: M1.6, M2, M2.5, M3, M4, M5, M6, M8. */
	const THREADS = ['M1.6', 'M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8'];

	/** The holes of the table of "Holes by what goes in them", in diameters. */
	const HOLES = {
		pitch: [0.35, 0.4, 0.45, 0.5, 0.7, 0.8, 1, 1.25],
		fine: [1.7, 2.2, 2.7, 3.2, 4.3, 5.3, 6.4, 8.4],
		medium: [1.8, 2.4, 2.9, 3.4, 4.5, 5.5, 6.6, 9],
		coarse: [2, 2.6, 3.1, 3.6, 4.8, 5.8, 7, 10],
		tap: [1.25, 1.6, 2.05, 2.5, 3.3, 4.2, 5, 6.8],
		pilot: [1.28, 1.6, 2, 2.4, 3.2, 4, 4.8, 6.4],
		insert: [undefined, 3.2, 3.6, 4, 5.6, 6.4, 8, 9.7],
		insertLength: [undefined, 3, 4, 5.7, 8.1, 9.5, 12.7, 12.7],
		counterbore: [3.5, 4.4, 5.5, 6.5, 8, 10, 11, 15],
		counterboreDepth: [2, 2.4, 2.9, 3.4, 4.4, 5.4, 6.4, 8.6],
		sink: [undefined, undefined, undefined, 6.72, 8.96, 11.2, 13.44, 17.92]
	};

	/** The fasteners of the table of "Fasteners". */
	const FASTENERS = {
		capHead: [3, 3.8, 4.5, 5.5, 7, 8.5, 10, 13],
		capHeight: [1.6, 2, 2.5, 3, 4, 5, 6, 8],
		capSocket: [1.5, 1.5, 2, 2.5, 3, 4, 5, 6],
		capDepth: [0.7, 1, 1.1, 1.3, 2, 2.5, 3, 4],
		capLengths: [[2.5, 16], [3, 20], [4, 25], [5, 30], [6, 40], [8, 50], [10, 60], [12, 80]],
		sunkHead: [undefined, undefined, undefined, 6.72, 8.96, 11.2, 13.44, 17.92],
		sunkHeight: [undefined, undefined, undefined, 1.86, 2.48, 3.1, 3.72, 4.96],
		sunkSocket: [undefined, undefined, undefined, 2, 2.5, 3, 4, 5],
		sunkDepth: [undefined, undefined, undefined, 1.1, 1.5, 1.9, 2.2, 3],
		sunkLengths: [undefined, undefined, undefined, [8, 30], [8, 40], [8, 50], [8, 60], [10, 80]],
		nutAcross: [3.2, 4, 5, 5.5, 7, 8, 10, 13],
		nutHeight: [1.3, 1.6, 2, 2.4, 3.2, 4.7, 5.2, 6.8],
		washerHole: [1.7, 2.2, 2.7, 3.2, 4.3, 5.3, 6.4, 8.4],
		washerOutside: [4, 5, 6, 7, 9, 10, 12, 16],
		washerThickness: [0.3, 0.3, 0.5, 0.5, 0.8, 1, 1.6, 1.6]
	};

	const SERIES = [2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80];

	/** A table's row as the code gives it, one value for each thread. */
	function row<T>(of: (thread: string) => T): T[] {
		return THREADS.map(of);
	}

	const holes = (thread: string) => describeBaseHalfWorldHoles(thread as BaseHalfWorldThread);
	const fastener = (name: string) => {
		const read = readBaseHalfWorldFastener(name);
		return read.fastener && describeBaseHalfWorldFastener(read.fastener);
	};

	test('the threads are those of the tables, and each hole of each thread has the figure of the table', () => {
		assert.deepStrictEqual(BASEHALF_WORLD_THREADS, THREADS);
		assert.deepStrictEqual({
			pitch: row(thread => holes(thread).pitch),
			fine: row(thread => holes(thread).clearance.fine),
			medium: row(thread => holes(thread).clearance.medium),
			coarse: row(thread => holes(thread).clearance.coarse),
			tap: row(thread => holes(thread).tap.diameter),
			pilot: row(thread => holes(thread).pilot.diameter),
			insert: row(thread => holes(thread).insert?.diameter),
			insertLength: row(thread => holes(thread).insert?.length),
			counterbore: row(thread => holes(thread).counterbore.diameter),
			counterboreDepth: row(thread => holes(thread).counterbore.depth),
			sink: row(thread => holes(thread).sink?.diameter)
		}, HOLES);
		// The usual tap drill is the diameter less the pitch, to a drill of the usual sizes (6.8 for M8), the pilot hole 0.8 of
		// the diameter, and the countersink's angle 90 degrees.
		assert.deepStrictEqual(row(thread => Number((holes(thread).diameter - holes(thread).pitch).toFixed(4))), [...HOLES.tap.slice(0, 7), 6.75]);
		assert.deepStrictEqual(row(thread => Number((holes(thread).diameter * 0.8).toFixed(4))), HOLES.pilot);
		assert.deepStrictEqual(row(thread => holes(thread).sink?.angle), [undefined, undefined, undefined, 90, 90, 90, 90, 90]);
		// Each says where it is from, and a maker's figure says so.
		assert.deepStrictEqual([holes('M3').clearance.standard, holes('M3').standard, holes('M3').counterbore.for, holes('M3').sink?.for], ['ISO 273', 'ISO 261, the coarse pitch', 'ISO 4762', 'ISO 10642']);
		assert.ok(holes('M3').pilot.standard.startsWith('a maker\'s recommendation') && holes('M3').insert?.standard.startsWith('a maker\'s recommendation'));
	});

	test('each fastener of each thread has the sizes of the table', () => {
		const cap = (thread: string) => fastener(`${thread}x${FASTENERS.capLengths[THREADS.indexOf(thread)][0]} ISO 4762`)!;
		const sunk = (thread: string) => FASTENERS.sunkLengths[THREADS.indexOf(thread)] ? fastener(`${thread}x${FASTENERS.sunkLengths[THREADS.indexOf(thread)]![0]} ISO 10642`) : undefined;
		const lengthsOf = (range: readonly number[] | undefined) => range && SERIES.filter(length => length >= range[0] && length <= range[1]);
		assert.deepStrictEqual({
			capHead: row(thread => cap(thread).head?.diameter),
			capHeight: row(thread => cap(thread).head?.height),
			capSocket: row(thread => cap(thread).socket?.across),
			capDepth: row(thread => cap(thread).socket?.depth),
			capLengths: row(thread => cap(thread).lengths),
			sunkHead: row(thread => sunk(thread)?.head?.diameter),
			sunkHeight: row(thread => sunk(thread)?.head?.height),
			sunkSocket: row(thread => sunk(thread)?.socket?.across),
			sunkDepth: row(thread => sunk(thread)?.socket?.depth),
			sunkLengths: row(thread => sunk(thread)?.lengths),
			nutAcross: row(thread => fastener(`${thread} ISO 4032`)!.across),
			nutHeight: row(thread => fastener(`${thread} ISO 4032`)!.height),
			washerHole: row(thread => fastener(`${thread} ISO 7089`)!.hole),
			washerOutside: row(thread => fastener(`${thread} ISO 7089`)!.outside),
			washerThickness: row(thread => fastener(`${thread} ISO 7089`)!.thickness)
		}, { ...FASTENERS, capLengths: FASTENERS.capLengths.map(lengthsOf), sunkLengths: FASTENERS.sunkLengths.map(lengthsOf) });
		// A countersunk head's height is (dk - d) / 2, a cone of 90 degrees; a standoff has the nut's across flats and the bore of the tap drill.
		assert.deepStrictEqual(row(thread => sunk(thread) && Number(((sunk(thread)!.head!.diameter - Number(thread.slice(1))) / 2).toFixed(4))), FASTENERS.sunkHeight);
		assert.deepStrictEqual(row(thread => fastener(`${thread}x10 standoff`)!.across), FASTENERS.nutAcross);
		assert.deepStrictEqual(row(thread => fastener(`${thread}x10 standoff`)!.bore), HOLES.tap);
	});

	test('what the command says of a fastener: its sizes, its standard, and the box that says where its z = 0 is', () => {
		assert.deepStrictEqual(fastener('M2.5x8 ISO 4762'), {
			fastener: 'M2.5x8 ISO 4762', is: 'a socket head cap screw', standard: 'ISO 4762', thread: 'M2.5', pitch: 0.45,
			head: { diameter: 4.5, height: 2.5 }, socket: { across: 2, depth: 1.1 }, length: 8, lengths: [4, 5, 6, 8, 10, 12, 16, 20, 25],
			box: { min: [-2.25, -2.25, -8], max: [2.25, 2.25, 2.5] }
		});
		assert.deepStrictEqual(fastener('M3x10 ISO 10642')?.box, { min: [-3.36, -3.36, -10], max: [3.36, 3.36, 0] });
		assert.deepStrictEqual(fastener('M3 ISO 4032'), {
			fastener: 'M3 ISO 4032', is: 'a hex nut', standard: 'ISO 4032', thread: 'M3', pitch: 0.5, across: 5.5, height: 2.4, bore: 2.5,
			box: { min: [-3.1754, -2.75, -2.4], max: [3.1754, 2.75, 0] }
		});
		assert.deepStrictEqual(fastener('M3 ISO 7089'), {
			fastener: 'M3 ISO 7089', is: 'a plain washer', standard: 'ISO 7089', thread: 'M3', pitch: 0.5, hole: 3.2, outside: 7, thickness: 0.5,
			box: { min: [-3.5, -3.5, -0.5], max: [3.5, 3.5, 0] }
		});
		const standoff = fastener('M2.5x11 standoff')!;
		assert.deepStrictEqual([standoff.length, standoff.across, standoff.bore, standoff.standard.startsWith('none fixes its sizes')], [11, 5, 2.05, true]);
		assert.deepStrictEqual(fastener('M2.5x11 standoff')?.box, { min: [-2.8868, -2.5, -11], max: [2.8868, 2.5, 0] });
	});

	test('a fastener\'s name is read or refused in words that say what is written', () => {
		const problem = (name: string) => readBaseHalfWorldFastener(name).problem;
		assert.deepStrictEqual(readBaseHalfWorldFastener('M2.5x8 ISO 4762').fastener, { kind: 'ISO 4762', name: 'M2.5x8 ISO 4762', thread: 'M2.5', length: 8 });
		assert.deepStrictEqual(readBaseHalfWorldFastener('M3 ISO 4032').fastener, { kind: 'ISO 4032', name: 'M3 ISO 4032', thread: 'M3' });
		assert.deepStrictEqual(readBaseHalfWorldFastener('M3x10.0 standoff').fastener, { kind: 'standoff', name: 'M3x10 standoff', thread: 'M3', length: 10 });
		assert.deepStrictEqual({
			length: problem('M2.5x7 ISO 4762'),
			noLength: problem('M3 ISO 4762'),
			nutLength: problem('M3x5 ISO 4032'),
			small: problem('M2.5x8 ISO 10642'),
			thread: problem('M7x10 ISO 4762'),
			standoff: problem('M3x120 standoff'),
			unknown: problem('M3x10 DIN 912')
		}, {
			length: 'ISO 4762 gives a screw of M2.5 the lengths 4, 5, 6, 8, 10, 12, 16, 20, and 25 under its head, and not 7.',
			noLength: '"M3 ISO 4762" has no length: a socket head cap screw is named with its length after its thread, as "M3x10 ISO 4762".',
			nutLength: '"M3x5 ISO 4032": a hex nut has no length; it is "M3 ISO 4032".',
			small: 'ISO 10642 has countersunk screws of "M3", "M4", "M5", "M6", and "M8", and none of M2.5.',
			thread: '"M7" is no thread here: the threads are "M1.6", "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8", of the coarse pitch.',
			standoff: 'A standoff is from 1 to 100 long; "M3x120 standoff" is 120.',
			unknown: '"M3x10 DIN 912" is no fastener BaseHalf knows. A fastener is named as "M3x10 ISO 4762" (a socket head cap screw, 10 long under its head), "M3x10 ISO 10642" (a countersunk screw, 10 long with its head), "M3 ISO 4032" (a hex nut), "M3 ISO 7089" (a plain washer), or "M3x10 standoff" (a hex standoff with a thread inside it from end to end).'
		});
	});

	/** The holes of one object, read from steps written as JSON after a box. */
	function holesOf(...steps: string[]) {
		const reading = readBaseHalfWorld(`{ "world": 1, "objects": [ { "name": "part", "steps": [ { "name": "body", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] }, ${steps.join(', ')} ] } ] }`);
		return { errors: reading.errors, holes: reading.world?.objects[0].steps.slice(1) as IBaseHalfWorldHoleStep[] | undefined };
	}

	test('holes of M2, M2.5, and M3 by what goes in them get the radius and the mouth of the table', () => {
		for (const thread of ['M2', 'M2.5', 'M3']) {
			const at = THREADS.indexOf(thread);
			let count = 0;
			const hole = (fields: string) => `{ "name": "h${++count}", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, ${fields} }`;
			const read = holesOf(
				hole(`"clearance": "${thread}", "series": "fine"`), hole(`"clearance": "${thread}"`), hole(`"clearance": "${thread}", "series": "coarse"`),
				hole(`"tap": "${thread}"`), hole(`"pilot": "${thread}"`), hole(`"insert": "${thread}"`), hole(`"insert": "${thread}x2"`),
				hole(`"clearance": "${thread}", "counterbore": "ISO 4762"`));
			assert.deepStrictEqual(read.errors, undefined, thread);
			assert.deepStrictEqual(read.holes!.map(each => each.radius * 2).map(value => Number(value.toFixed(4))),
				[HOLES.fine[at], HOLES.medium[at], HOLES.coarse[at], HOLES.tap[at], HOLES.pilot[at], HOLES.insert[at], HOLES.insert[at], HOLES.medium[at]], thread);
			assert.deepStrictEqual(read.holes!.map(each => each.named), [
				{ kind: 'clearance', thread, series: 'fine' }, { kind: 'clearance', thread, series: 'medium' }, { kind: 'clearance', thread, series: 'coarse' },
				{ kind: 'tap', thread }, { kind: 'pilot', thread }, { kind: 'insert', thread, length: HOLES.insertLength[at] }, { kind: 'insert', thread, length: 2 },
				{ kind: 'clearance', thread, series: 'medium', head: 'ISO 4762' }
			], thread);
			assert.deepStrictEqual(read.holes![7].counterbore, { radius: HOLES.counterbore[at] / 2, depth: HOLES.counterboreDepth[at] }, thread);
		}
		const sunk = holesOf('{ "name": "flat", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "M3", "sink": "ISO 10642" }');
		assert.deepStrictEqual([sunk.errors, sunk.holes?.[0].sink, sunk.holes?.[0].named], [undefined, { radius: 3.36, angle: 90 }, { kind: 'clearance', thread: 'M3', series: 'medium', head: 'ISO 10642' }]);
	});

	test('what a hole by what goes in it is refused for, at its place', () => {
		const error = (fields: string, to = 0) => {
			const read = holesOf(`{ "name": "h", "do": "hole", "from": [0, 0, 10], "to": [0, 0, ${to}], ${fields} }`);
			return read.errors && `${read.errors[0].path}: ${read.errors[0].message}`;
		};
		assert.deepStrictEqual({
			small: error('"through": true, "clearance": "M2.5", "sink": "ISO 10642"'),
			tapHead: error('"tap": "M3", "counterbore": "ISO 4762"'),
			radiusAndKind: error('"radius": 1.5, "clearance": "M3"'),
			twoKinds: error('"tap": "M3", "pilot": "M3"'),
			none: error('"through": true'),
			series: error('"tap": "M3", "series": "fine"'),
			seriesValue: error('"clearance": "M3", "series": "loose"'),
			thread: error('"tap": "M7"'),
			threadLength: error('"tap": "M3x4"'),
			insertSmall: error('"insert": "M1.6"'),
			insertShallow: error('"insert": "M3"', 5),
			otherHead: error('"clearance": "M3", "counterbore": "ISO 4032"'),
			deepBore: error('"clearance": "M3", "counterbore": "ISO 4762"', 7)
		}, {
			small: 'objects[0].steps[1].sink: ISO 10642 has countersunk screws of "M3", "M4", "M5", "M6", and "M8", and none of M2.5: give the sink its sizes from the drawing of the screw\'s head, { "radius": 2.5, "angle": 90 }.',
			tapHead: 'objects[0].steps[1].counterbore: "counterbore": "ISO 4762" goes with "clearance", the hole a screw passes through, since the head sits on that part. A counterbore of another hole is given its sizes, { "radius": 4, "depth": 3 }.',
			radiusAndKind: 'objects[0].steps[1].clearance: A hole has one size: its "radius", or what goes in it, one of "clearance", "tap", "pilot", and "insert", with a thread such as "M3".',
			twoKinds: 'objects[0].steps[1].pilot: A hole has one size: its "radius", or what goes in it, one of "clearance", "tap", "pilot", and "insert", with a thread such as "M3".',
			none: 'objects[0].steps[1].radius: A hole has one size: its "radius", or what goes in it, one of "clearance", "tap", "pilot", and "insert", with a thread such as "M3".',
			series: 'objects[0].steps[1].series: "series" goes with "clearance": it is the series of ISO 273 that the hole is of.',
			seriesValue: 'objects[0].steps[1].series: "series" is "fine", "medium", or "coarse", the series of ISO 273, and "medium" where it is left out.',
			thread: 'objects[0].steps[1].tap: "tap" is a thread of the coarse pitch, "M1.6", "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8"; it is "M7".',
			threadLength: 'objects[0].steps[1].tap: "tap" is a thread of the coarse pitch, "M1.6", "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8"; it is "M3x4".',
			insertSmall: 'objects[0].steps[1].insert: No heat-set insert of M1.6 is in BaseHalf\'s table, which has inserts of "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8": give the hole the "radius" of the insert\'s own drawing.',
			insertShallow: 'objects[0].steps[1].to: The hole of an M3 insert 5.7 long is at least 5.7 deep, and this one is 5: make it deeper, or name the insert by its length, as "M3x5".',
			otherHead: 'objects[0].steps[1].counterbore: "counterbore" is its sizes, { "radius": 4, "depth": 3 }, or the head it is for by its standard, "ISO 4762".',
			deepBore: 'objects[0].steps[1].counterbore: The counterbore for the head of an M3 screw of ISO 4762 is 3.4 deep, and the hole 3: the hole goes on below its counterbore.'
		});
	});

	test('an object is a fastener by its name, one of steps, a file, a board, and a fastener, and its name is refused at its place', () => {
		const objects = (written: string) => readBaseHalfWorld(`{ "world": 1, "objects": [ ${written} ] }`);
		const screw = objects('{ "name": "s", "fastener": "M3x10 ISO 4762", "at": [1, 2, 3] }');
		assert.deepStrictEqual([screw.errors, screw.world?.objects[0].fastener, screw.world?.objects[0].steps, screw.world?.objects[0].at], [undefined, { kind: 'ISO 4762', name: 'M3x10 ISO 4762', thread: 'M3', length: 10 }, [], [1, 2, 3]]);
		assert.deepStrictEqual(objects('{ "name": "s", "fastener": "M3x10 ISO 4762", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] }').errors,
			[{ path: 'objects[0].fastener', line: 1, message: 'An object has "steps" of its own, or is taken from a "file", or is a "board", a "fastener", a "gear", or a "rack": one of the six.' }]);
		assert.deepStrictEqual(objects('{ "name": "s", "fastener": "M2.5x7 ISO 4762" }').errors,
			[{ path: 'objects[0].fastener', line: 1, message: 'ISO 4762 gives a screw of M2.5 the lengths 4, 5, 6, 8, 10, 12, 16, 20, and 25 under its head, and not 7.' }]);
		assert.deepStrictEqual(objects('{ "name": "s", "fastener": 3 }').errors,
			[{ path: 'objects[0].fastener', line: 1, message: '"fastener" is the name of a fastener in quotes, such as "M3x10 ISO 4762".' }]);
	});

	test('the steps of a fastener stand on its axis along z, z = 0 the face it is put in from, and a thread inside is a tapped hole', () => {
		const steps = (name: string) => baseHalfWorldFastenerSteps(readBaseHalfWorldFastener(name).fastener!, 4, 'objects[2].fastener');
		assert.deepStrictEqual(steps('M3x10 ISO 4762').map(step => [step.name, step.do, step.line, step.path]), [
			['head', 'cylinder', 4, 'objects[2].fastener'], ['shank', 'cylinder', 4, 'objects[2].fastener'], ['socket', 'extrude', 4, 'objects[2].fastener']]);
		assert.deepStrictEqual(steps('M3x10 ISO 10642').map(step => step.do), ['cone', 'cylinder', 'extrude']);
		assert.deepStrictEqual(steps('M3 ISO 4032').map(step => [step.name, step.do, step.do === 'hole' ? step.named : undefined]), [['nut', 'extrude', undefined], ['thread', 'hole', { kind: 'tap', thread: 'M3' }]]);
		assert.deepStrictEqual(steps('M3 ISO 7089').map(step => [step.name, step.do, step.do === 'hole' ? step.named : undefined]), [['washer', 'cylinder', undefined], ['hole', 'hole', undefined]]);
		assert.deepStrictEqual(steps('M3x10 standoff').map(step => [step.name, step.do]), [['standoff', 'extrude'], ['thread', 'hole']]);
	});
});
