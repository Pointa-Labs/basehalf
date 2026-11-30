/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine } from '../../common/basehalfBoardEngine.js';
import { IBaseHalfBoard } from '../../common/basehalfBoardFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { layOutBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicLayout.js';
import { checkBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicRules.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { CONVEYOR_BOARD } from '../common/basehalfBoardTestConveyor.js';
import { PRINTER_BOARD, PRINTER_SIZES } from '../common/basehalfBoardTestPrinter.js';

/**
 * The schematics of the boards agents built in two trials (docs/specs/schematic.md,
 * criteria 4, 5, 11, and 12): the conveyor's of D188 and the printer's of
 * D191, as their agents left them, laid out with the engine's footprints;
 * and the command that writes a schematic as a picture and as SVG.
 */
suite('BaseHalf boards: the schematics of the trials\' boards, and the command that writes one (D194)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfBoardEngine;
	let folder: string;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-schematic-'));
		await fs.writeFile(join(folder, 'sizes.world.json'), PRINTER_SIZES);
		await fs.writeFile(join(folder, 'printer.board.json'), PRINTER_BOARD);
		await fs.writeFile(join(folder, 'conveyor.board.json'), CONVEYOR_BOARD);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	function read(text: string, shared?: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(text, name => engine.footprint(name), shared ? { path: 'printer.board.json', texts: new Map([['sizes.world.json', shared]]) } : undefined);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	test('criteria 4, 5, and 12: the two boards lay out holding to every rule, each part drawn as what it is, the same twice, and the printer\'s in less than a second', () => {
		const conveyor = read(CONVEYOR_BOARD);
		const printer = read(PRINTER_BOARD, PRINTER_SIZES);
		const began = performance.now();
		const schematic = layOutBaseHalfBoardSchematic(printer);
		const took = performance.now() - began;
		const kinds = (board: IBaseHalfBoard, parts: readonly string[]) => {
			const laid = layOutBaseHalfBoardSchematic(board);
			return Object.fromEntries(parts.map(part => [part, laid.symbols.find(symbol => symbol.part === part)?.is]));
		};
		assert.deepStrictEqual({
			faults: [checkBaseHalfBoardSchematic(layOutBaseHalfBoardSchematic(conveyor)), checkBaseHalfBoardSchematic(schematic)],
			symbols: [layOutBaseHalfBoardSchematic(conveyor).symbols.length, schematic.symbols.length],
			same: [JSON.stringify(layOutBaseHalfBoardSchematic(conveyor)) === JSON.stringify(layOutBaseHalfBoardSchematic(conveyor)), JSON.stringify(layOutBaseHalfBoardSchematic(printer)) === JSON.stringify(schematic)],
			conveyor: kinds(conveyor, ['U1', 'U2', 'U3', 'Q1', 'J2', 'J3', 'J9', 'J5', 'J4', 'J8', 'F1', 'D1', 'Y1', 'C1', 'TP1', 'J11', 'J1']),
			printer: kinds(printer, ['U1', 'UX', 'JMX', 'QHE', 'JHE', 'JT0', 'JFAN', 'DFAN', 'D1', 'JXMIN', 'C10', 'JSER', 'U2', 'J1']),
			power: [layOutBaseHalfBoardSchematic(conveyor).power, schematic.power],
			fast: took < 1000
		}, {
			faults: [[], []],
			symbols: [conveyor.parts.length, printer.parts.length],
			same: [true, true],
			conveyor: {
				U1: 'microcontroller', U2: 'regulator', U3: 'H-bridge', Q1: 'N-channel MOSFET', J2: 'DC motor', J3: 'lamp', J9: 'light', J5: 'push button',
				J4: 'switch', J8: 'switch', F1: 'fuse', D1: 'Zener diode', Y1: 'crystal', C1: 'polarized capacitor', TP1: 'test point', J11: 'connector', J1: 'connector'
			},
			printer: {
				U1: 'microcontroller', UX: 'step driver', JMX: 'stepper motor', QHE: 'N-channel MOSFET', JHE: 'heater', JT0: 'thermistor', JFAN: 'DC motor',
				DFAN: 'diode', D1: 'light', JXMIN: 'switch', C10: 'polarized capacitor', JSER: 'connector', U2: 'regulator', J1: 'connector'
			},
			power: [['VIN_RAW', 'V12', 'V5'], ['V12', 'VBED', '5V']],
			fast: true
		});
		// The ATmega2560's four supply pads stand on its top and its five ground pads at its bottom; the drivers' coils run straight to their motors.
		const chip = schematic.symbols.find(symbol => symbol.part === 'U1')!;
		assert.deepStrictEqual([chip.pins.filter(pin => pin.direction === 'up').map(pin => pin.numbers[0]), chip.pins.filter(pin => pin.direction === 'down').map(pin => pin.numbers[0])], [['10', '31', '61', '80', '100'], ['11', '32', '62', '81', '99']]);
		assert.ok(['X_1A', 'X_1B', 'X_2A', 'X_2B'].every(net => !schematic.labels.some(label => label.net === net)));
	});

	test('criterion 11: the command writes the schematic as a PNG and as an SVG, the same file twice, and says what each part is drawn as and where', async () => {
		const run = (request: object) => runBaseHalfBoardCommand(JSON.stringify(request), folder);
		const png = await run({ schematic: 'printer.board.json', out: 'out/printer.png' });
		const first = await fs.readFile(join(folder, 'out', 'printer.png'));
		await run({ schematic: 'printer.board.json', out: 'out/printer.png' });
		const second = await fs.readFile(join(folder, 'out', 'printer.png'));
		const svg = await run({ schematic: 'printer.board.json', out: 'printer.svg' });
		const text = await fs.readFile(join(folder, 'printer.svg'), 'utf8');
		await run({ schematic: 'printer.board.json', out: 'printer.svg' });
		const output = png.output as { ok: boolean; written: string; size: [number, number]; sheet: [number, number]; symbols: Record<string, { is: string; box: number[] }> };
		assert.deepStrictEqual({
			exit: [png.exitCode, svg.exitCode],
			ok: [output.ok, output.written, (svg.output as { written: string }).written],
			png: [first.subarray(1, 4).toString(), first.equals(second)],
			svg: [text.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), text === await fs.readFile(join(folder, 'printer.svg'), 'utf8'), text.includes('>ATmega2560-16AU</text>')],
			// The sheet at 24 points a step, and no side larger than 4096.
			size: [Math.max(...output.size) <= 4096, Math.abs(output.size[0] / output.size[1] - output.sheet[0] / output.sheet[1]) < 0.01],
			symbols: [Object.keys(output.symbols).length, output.symbols.U1.is, output.symbols.QBED.is, output.symbols.U1.box.length]
		}, {
			exit: [0, 0],
			ok: [true, 'out/printer.png', 'printer.svg'],
			png: ['PNG', true],
			svg: [true, true, true],
			size: [true, true],
			symbols: [53, 'microcontroller', 'N-channel MOSFET', 4]
		});
		// A box of `symbols` pictures that part of the sheet larger.
		const region = await run({ schematic: 'printer.board.json', out: 'u2.png', region: output.symbols.U2.box });
		const regionSize = (region.output as { size: [number, number] }).size;
		assert.ok(regionSize[0] < output.size[0] && regionSize[1] < output.size[1]);
	});

	test('a request that is not one says what one is, and a file with an error writes nothing', async () => {
		const run = (request: object) => runBaseHalfBoardCommand(JSON.stringify(request), folder);
		await fs.writeFile(join(folder, 'broken.board.json'), '{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [{ "name": "R1", "footprint": "0603", "at": [0, 0], "colour": "red" }] }');
		const broken = await run({ schematic: 'broken.board.json', out: 'broken.png' });
		assert.deepStrictEqual({
			out: (await run({ schematic: 'printer.board.json', out: 'printer.jpg' })).output,
			region: (await run({ schematic: 'printer.board.json', out: 'printer.png', region: [5, 5, 1, 1] })).output,
			broken: [broken.exitCode, (broken.output as { errors?: unknown[] }).errors?.length, await fs.access(join(folder, 'broken.png')).then(() => true, () => false)]
		}, {
			out: { ok: false, error: '"out" names the schematic to write: a picture whose name ends in .png, or an SVG whose name ends in .svg.' },
			region: { ok: false, error: '"region" is a box of the schematic\'s sheet in steps, [x1, y1, x2, y2], with x2 larger than x1 and y2 larger than y1: the box of a symbol in "symbols" is one.' },
			broken: [1, 1, false]
		});
	});
});
