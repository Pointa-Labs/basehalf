/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_INCH_THREADS, BASEHALF_WORLD_METRIC_THREADS, BASEHALF_WORLD_THREADS, baseHalfWorldFastenerSteps, describeBaseHalfWorldFastener, describeBaseHalfWorldHoles, readBaseHalfWorldFastener } from '../../common/basehalfWorldFasteners.js';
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

	/** The inch threads of ASME B1.1 (D214), and the threads of the table in words. */
	const INCH_THREADS = ['#2-56', '#4-40', '#6-32', '#8-32', '#10-24', '#10-32', '1/4-20', '1/4-28'];
	const THREADS_SAID = 'the metric threads of the coarse pitch, "M1.6", "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8", and the inch threads of ASME B1.1, "#2-56", "#4-40", "#6-32", "#8-32", "#10-24", "#10-32", "1/4-20", and "1/4-28"';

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
		assert.deepStrictEqual(BASEHALF_WORLD_METRIC_THREADS, THREADS);
		assert.deepStrictEqual(BASEHALF_WORLD_THREADS, [...THREADS, ...INCH_THREADS]);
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
			thread: `"M7" is no thread here: the threads are ${THREADS_SAID}.`,
			standoff: 'A standoff is from 1 to 100 long; "M3x120 standoff" is 120.',
			unknown: '"M3x10 DIN 912" is no fastener BaseHalf knows. A fastener of a metric thread is named as "M3x10 ISO 4762" (a socket head cap screw, 10 long under its head), "M3x10 ISO 10642" (a countersunk screw, 10 long with its head), "M3 ISO 4032" (a hex nut), "M3 ISO 7089" (a plain washer), or "M3x10 standoff" (a hex standoff with a thread inside it from end to end); one of an inch thread as "1/4-20x1/2 socket head", "1/4-20x1/2 flat head", "1/4-20 hex nut", "1/4-20 washer", or "1/4-20x1/2 standoff", its length in inches.'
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
			seriesValue: 'objects[0].steps[1].series: "series" is "fine", "medium", or "coarse", the series of ISO 273, or for an inch thread the close, normal, and loose fits of ASME B18.2.8, and "medium" where it is left out.',
			thread: `objects[0].steps[1].tap: "tap" is a thread, one of ${THREADS_SAID}; it is "M7".`,
			threadLength: `objects[0].steps[1].tap: "tap" is a thread, one of ${THREADS_SAID}; it is "M3x4".`,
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
	/** The table of "Inch threads", in inches, a value for each thread (D214); an inch is 25.4 mm. */
	const INCH_HOLES = {
		diameter: [0.086, 0.112, 0.138, 0.164, 0.190, 0.190, 0.250, 0.250],
		perInch: [56, 40, 32, 32, 24, 32, 20, 28],
		fine: [0.094, 0.120, 0.154, 0.180, 0.206, 0.206, 0.266, 0.266],
		medium: [0.102, 0.128, 0.170, 0.196, 0.221, 0.221, 0.281, 0.281],
		coarse: [0.116, 0.144, 0.185, 0.213, 0.238, 0.238, 0.297, 0.297],
		tap: [0.0700, 0.0890, 0.1065, 0.1360, 0.1495, 0.1590, 0.2010, 0.2130],
		drill: ['#50', '#43', '#36', '#29', '#25', '#21', '#7', '#3'],
		counterbore: [3 / 16, 7 / 32, 9 / 32, 5 / 16, 3 / 8, 3 / 8, 7 / 16, 7 / 16],
		counterboreDepth: [0.086, 0.112, 0.138, 0.164, 0.190, 0.190, 0.250, 0.250],
		sink: [undefined, 0.255, 0.307, 0.359, 0.411, 0.411, 0.531, 0.531]
	};
	/** The table of the inch fasteners, in inches, a value for each thread, its sizes those of its size. */
	const INCH_FASTENERS = {
		capHead: [0.140, 0.183, 0.226, 0.270, 0.312, 0.312, 0.375, 0.375],
		capHeight: [0.086, 0.112, 0.138, 0.164, 0.190, 0.190, 0.250, 0.250],
		capSocket: [5 / 64, 3 / 32, 7 / 64, 9 / 64, 5 / 32, 5 / 32, 3 / 16, 3 / 16],
		capDepth: [0.038, 0.051, 0.064, 0.077, 0.090, 0.090, 0.120, 0.120],
		capLengths: [['1/8', '1'], ['1/8', '1-1/2'], ['1/8', '2'], ['1/8', '2-1/2'], ['1/8', '3'], ['1/8', '3'], ['1/4', '3'], ['1/4', '3']],
		flatHead: [undefined, 0.255, 0.307, 0.359, 0.411, 0.411, 0.531, 0.531],
		flatHeight: [undefined, 0.083, 0.097, 0.112, 0.127, 0.127, 0.161, 0.161],
		flatSocket: [undefined, 1 / 16, 5 / 64, 3 / 32, 1 / 8, 1 / 8, 5 / 32, 5 / 32],
		flatDepth: [undefined, 0.055, 0.066, 0.076, 0.087, 0.087, 0.111, 0.111],
		flatLengths: [undefined, ['3/16', '1'], ['1/4', '1-1/4'], ['1/4', '1-1/2'], ['3/8', '2'], ['3/8', '2'], ['1/2', '2-1/2'], ['1/2', '2-1/2']],
		nutAcross: [0.188, 0.250, 0.312, 0.344, 0.375, 0.375, 0.438, 0.438],
		nutHeight: [0.066, 0.098, 0.114, 0.130, 0.130, 0.130, 0.193, 0.193],
		washerHole: [0.094, 0.125, 0.156, 0.188, 0.219, 0.219, 0.281, 0.281],
		washerOutside: [0.250, 0.312, 0.375, 0.438, 0.500, 0.500, 0.625, 0.625],
		washerThickness: [0.020, 0.032, 0.049, 0.049, 0.049, 0.049, 0.065, 0.065]
	};
	const INCH_SERIES = ['1/8', '3/16', '1/4', '5/16', '3/8', '7/16', '1/2', '5/8', '3/4', '7/8', '1', '1-1/4', '1-1/2', '1-3/4', '2', '2-1/4', '2-1/2', '2-3/4', '3'];
	/** Inches in millimetres, as the engine holds them, to a millionth of a millimetre, and the command gives them, to 4 places: 7/32 is 5.55625, and 5.5563. */
	const mm = (inches: number | undefined) => inches === undefined ? undefined : Math.round(Math.round(inches * 25.4 * 1e6) / 1e6 * 1e4) / 1e4 + 0;
	const inchRow = <T>(of: (thread: string) => T): T[] => INCH_THREADS.map(of);

	test('the inch threads of ASME B1.1 have the holes of the table "Inch threads", in millimetres at 25.4 to the inch (D214)', () => {
		assert.deepStrictEqual(BASEHALF_WORLD_INCH_THREADS, INCH_THREADS);
		assert.deepStrictEqual({
			diameter: inchRow(thread => holes(thread).diameter),
			perInch: inchRow(thread => holes(thread).threadsPerInch),
			fine: inchRow(thread => holes(thread).clearance.fine),
			medium: inchRow(thread => holes(thread).clearance.medium),
			coarse: inchRow(thread => holes(thread).clearance.coarse),
			tap: inchRow(thread => holes(thread).tap.diameter),
			drill: inchRow(thread => holes(thread).tap.drill),
			counterbore: inchRow(thread => holes(thread).counterbore.diameter),
			counterboreDepth: inchRow(thread => holes(thread).counterbore.depth),
			sink: inchRow(thread => holes(thread).sink?.diameter)
		}, {
			...INCH_HOLES, diameter: INCH_HOLES.diameter.map(mm), fine: INCH_HOLES.fine.map(mm), medium: INCH_HOLES.medium.map(mm), coarse: INCH_HOLES.coarse.map(mm), tap: INCH_HOLES.tap.map(mm),
			counterbore: INCH_HOLES.counterbore.map(mm), counterboreDepth: INCH_HOLES.counterboreDepth.map(mm), sink: INCH_HOLES.sink.map(mm)
		});
		// The pitch is an inch over the threads an inch; the pilot hole 0.8 of the diameter; the flat head's sink 82 degrees; the tap drill
		// that of a thread of 75%, the diameter less 0.975 over the threads an inch, to the nearest drill, within 0.003 inch.
		assert.deepStrictEqual(inchRow(thread => holes(thread).pitch), INCH_HOLES.perInch.map(each => mm(1 / each)));
		assert.deepStrictEqual(inchRow(thread => holes(thread).pilot.diameter), INCH_HOLES.diameter.map(each => mm(0.8 * each)));
		assert.deepStrictEqual(inchRow(thread => holes(thread).sink?.angle), [undefined, 82, 82, 82, 82, 82, 82, 82]);
		assert.ok(INCH_THREADS.every((_, at) => Math.abs(INCH_HOLES.diameter[at] - 0.975 / INCH_HOLES.perInch[at] - INCH_HOLES.tap[at]) < 0.003));
		assert.deepStrictEqual([holes('1/4-20').standard, holes('#10-32').standard, holes('1/4-20').counterbore.for, holes('1/4-20').sink?.for, holes('1/4-20').insert],
			['ASME B1.1, the unified coarse series (UNC), 20 threads an inch', 'ASME B1.1, the unified fine series (UNF), 32 threads an inch', 'socket head', 'flat head', undefined]);
	});

	test('each inch fastener of each thread has the sizes of its table (D214)', () => {
		const lengthsOf = (range: readonly string[] | undefined) => range && INCH_SERIES.slice(INCH_SERIES.indexOf(range[0]), INCH_SERIES.indexOf(range[1]) + 1);
		const cap = (thread: string) => fastener(`${thread}x1/2 socket head`)!;
		const flat = (thread: string) => thread === '#2-56' ? undefined : fastener(`${thread}x1/2 flat head`);
		assert.deepStrictEqual({
			capHead: inchRow(thread => cap(thread).head?.diameter),
			capHeight: inchRow(thread => cap(thread).head?.height),
			capSocket: inchRow(thread => cap(thread).socket?.across),
			capDepth: inchRow(thread => cap(thread).socket?.depth),
			capLengths: inchRow(thread => cap(thread).lengths),
			flatHead: inchRow(thread => flat(thread)?.head?.diameter),
			flatHeight: inchRow(thread => flat(thread)?.head?.height),
			flatSocket: inchRow(thread => flat(thread)?.socket?.across),
			flatDepth: inchRow(thread => flat(thread)?.socket?.depth),
			flatLengths: inchRow(thread => flat(thread)?.lengths),
			nutAcross: inchRow(thread => fastener(`${thread} hex nut`)!.across),
			nutHeight: inchRow(thread => fastener(`${thread} hex nut`)!.height),
			washerHole: inchRow(thread => fastener(`${thread} washer`)!.hole),
			washerOutside: inchRow(thread => fastener(`${thread} washer`)!.outside),
			washerThickness: inchRow(thread => fastener(`${thread} washer`)!.thickness)
		}, Object.fromEntries(Object.entries(INCH_FASTENERS).map(([key, values]) => [key, key.endsWith('Lengths') ? (values as (readonly string[] | undefined)[]).map(lengthsOf) : (values as (number | undefined)[]).map(mm)])));
		// A flat head's height is its cone of 82 degrees from its head's diameter down to the shank's, within 0.002 inch.
		assert.ok(INCH_THREADS.every((_, at) => at === 0 || Math.abs((INCH_FASTENERS.flatHead[at]! - INCH_HOLES.diameter[at]) / 2 / Math.tan(41 * Math.PI / 180) - INCH_FASTENERS.flatHeight[at]!) < 0.002));
		assert.deepStrictEqual(fastener('1/4-20x1/2 socket head'), {
			fastener: '1/4-20x1/2 socket head', is: 'a socket head cap screw of ASME B18.3', standard: 'ASME B18.3', thread: '1/4-20', pitch: 1.27, threadsPerInch: 20,
			head: { diameter: 9.525, height: 6.35 }, socket: { across: 4.7625, depth: 3.048 }, length: 12.7, lengths: lengthsOf(['1/4', '3']),
			box: { min: [-4.7625, -4.7625, -12.7], max: [4.7625, 4.7625, 6.35] }
		});
		assert.deepStrictEqual([fastener('1/4-20 hex nut')?.standard, fastener('1/4-20 washer')?.standard, fastener('#4-40x1/2 standoff')?.standard.startsWith('none fixes its sizes: its across flats are those of the nut of its thread, ASME B18.6.3')],
			['ASME B18.6.3', 'ASME B18.22.1, type A', true]);
		assert.deepStrictEqual(fastener('#4-40x3/8 flat head')?.head, { diameter: 6.477, height: 2.1082, angle: 82 });
	});

	test('an inch fastener\'s name is read with its length in inches, or refused in words that say what is written (D214)', () => {
		const problem = (name: string) => readBaseHalfWorldFastener(name).problem;
		assert.deepStrictEqual(readBaseHalfWorldFastener('1/4-20x1/2 socket head').fastener, { kind: 'socket head', name: '1/4-20x1/2 socket head', thread: '1/4-20', length: 12.7 });
		assert.deepStrictEqual(readBaseHalfWorldFastener('#10-32x1-1/4 socket head').fastener, { kind: 'socket head', name: '#10-32x1-1/4 socket head', thread: '#10-32', length: 31.75 });
		assert.deepStrictEqual(readBaseHalfWorldFastener('#4-40x0.375 flat head').fastener, { kind: 'flat head', name: '#4-40x3/8 flat head', thread: '#4-40', length: 9.525 });
		assert.deepStrictEqual(readBaseHalfWorldFastener('1/4-20 hex nut').fastener, { kind: 'hex nut', name: '1/4-20 hex nut', thread: '1/4-20' });
		assert.deepStrictEqual(readBaseHalfWorldFastener('#6-32x3/4 standoff').fastener, { kind: 'standoff', name: '#6-32x3/4 standoff', thread: '#6-32', length: 19.05 });
		assert.deepStrictEqual({
			metricKind: problem('M3x10 socket head'),
			inchKind: problem('1/4-20x1/2 ISO 4762'),
			length: problem('1/4-20x5 socket head'),
			notInches: problem('1/4-20x12mm socket head'),
			flat: problem('#2-56x1/4 flat head'),
			thread: problem('#5-40x1/4 socket head'),
			standoff: problem('#4-40x5 standoff')
		}, {
			metricKind: '"M3" is a metric thread, whose fasteners are named "M3x10 ISO 4762", "M3x10 ISO 10642", "M3 ISO 4032", "M3 ISO 7089", and "M3x10 standoff": "socket head" names an inch one.',
			inchKind: '"1/4-20" is an inch thread, whose fasteners are named "1/4-20x1/2 socket head", "1/4-20x1/2 flat head", "1/4-20 hex nut", "1/4-20 washer", and "1/4-20x1/2 standoff": "ISO 4762" names a metric one.',
			length: 'A socket head screw of 1/4-20 is made 1/4, 5/16, 3/8, 7/16, 1/2, 5/8, 3/4, 7/8, 1, 1-1/4, 1-1/2, 1-3/4, 2, 2-1/4, 2-1/2, 2-3/4, and 3 inches long under its head, and not 5.',
			notInches: '"1/4-20x12mm socket head": the length of an inch fastener is in inches, as "1", "3/8", or "1-1/4"; "12mm" is none.',
			flat: 'The flat heads of ASME B18.3 in BaseHalf\'s table are of "#4-40", "#6-32", "#8-32", "#10-24", "#10-32", "1/4-20", and "1/4-28", and none of #2-56.',
			thread: `"#5-40" is no thread here: the threads are ${THREADS_SAID}.`,
			standoff: 'An inch standoff is from 1/8 to 4 inches long; "#4-40x5 standoff" is 5.'
		});
	});

	test('holes of an inch thread get the radius and the mouth of the table, and a head of the other kind of thread is refused (D214)', () => {
		const read = holesOf(
			'{ "name": "t", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "tap": "1/4-20" }',
			'{ "name": "c", "do": "hole", "from": [5, 0, 10], "to": [5, 0, 0], "through": true, "clearance": "1/4-20", "series": "fine", "counterbore": "socket head" }',
			'{ "name": "s", "do": "hole", "from": [-5, 0, 10], "to": [-5, 0, 0], "through": true, "clearance": "#10-32", "sink": "flat head" }',
			'{ "name": "p", "do": "hole", "from": [0, 5, 10], "to": [0, 5, 0], "pilot": "#4-40" }');
		assert.deepStrictEqual(read.errors, undefined);
		assert.deepStrictEqual(read.holes!.map(hole => Number((hole.radius * 2).toFixed(4))), [5.1054, 6.7564, 5.6134, 2.2758]);
		assert.deepStrictEqual(read.holes!.map(hole => hole.named), [{ kind: 'tap', thread: '1/4-20' }, { kind: 'clearance', thread: '1/4-20', series: 'fine', head: 'socket head' }, { kind: 'clearance', thread: '#10-32', series: 'medium', head: 'flat head' }, { kind: 'pilot', thread: '#4-40' }]);
		assert.deepStrictEqual([read.holes![1].counterbore, read.holes![2].sink], [{ radius: 5.55625, depth: 6.35 }, { radius: 5.2197, angle: 82 }]);
		const error = (fields: string) => {
			const refused = holesOf(`{ "name": "h", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], ${fields} }`);
			return refused.errors && `${refused.errors[0].path}: ${refused.errors[0].message}`;
		};
		assert.deepStrictEqual({
			metricHead: error('"through": true, "clearance": "1/4-20", "counterbore": "ISO 4762"'),
			inchHead: error('"through": true, "clearance": "M3", "sink": "flat head"'),
			insert: error('"insert": "1/4-20"'),
			flat: error('"through": true, "clearance": "#2-56", "sink": "flat head"')
		}, {
			metricHead: 'objects[0].steps[1].counterbore: "ISO 4762" is the head of a metric screw, and 1/4-20 is an inch thread: its counterbore is "socket head".',
			inchHead: 'objects[0].steps[1].sink: "flat head" is the head of an inch screw, and M3 is a metric thread: its sink is "ISO 10642".',
			insert: 'objects[0].steps[1].insert: No heat-set insert of an inch thread, 1/4-20, is in BaseHalf\'s table, which has inserts of "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8": give the hole the "radius" of the insert\'s own drawing.',
			flat: 'objects[0].steps[1].sink: The flat heads of ASME B18.3 in BaseHalf\'s table are of "#4-40", "#6-32", "#8-32", "#10-24", "#10-32", "1/4-20", and "1/4-28", and none of #2-56: give the sink its sizes from the drawing of the screw\'s head, { "radius": 2.5, "angle": 82 }.'
		});
	});
});
