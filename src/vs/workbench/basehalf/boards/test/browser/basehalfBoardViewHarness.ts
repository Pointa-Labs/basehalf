/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Event } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { checkBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper } from '../../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import { layOutBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { layOutBaseHalfBoardSchematic } from '../../../../../platform/basehalfBoards/common/basehalfBoardSchematicLayout.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileContent, IFileService, IReadFileOptions } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { MockContextKeyService, MockKeybindingService } from '../../../../../platform/keybinding/test/common/mockKeybindingService.js';
import { ILogService, NullLogService } from '../../../../../platform/log/common/log.js';
import { editorWarningForeground } from '../../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { TestColorTheme, TestThemeService } from '../../../../../platform/theme/test/common/testThemeService.js';
import { BaseHalfAgentSelectionDetail } from '../../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost } from '../../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { BASEHALF_BOARD_SELECTED } from '../../../ui/common/basehalfColors.js';
import { IBaseHalfBoardBuilt, IBaseHalfBoardEngineService, IBaseHalfBoardRun, IBaseHalfBoardRunEvents, IBaseHalfBoardRunFiles, IBaseHalfBoardWanted } from '../../browser/basehalfBoardEngineService.js';
import { IBaseHalfBoardCardPicture, IBaseHalfBoardPictureService } from '../../browser/basehalfBoardPictures.js';
import { IBaseHalfBoardSchematicColors, IBaseHalfBoardSchematicPainter } from '../../browser/basehalfBoardSchematicPainter.js';
import { BaseHalfBoardSchematicView } from '../../browser/basehalfBoardSchematicView.js';
import { BaseHalfBoardSessions, IBaseHalfBoardSessions } from '../../browser/basehalfBoardSession.js';
import { BaseHalfBoardView } from '../../browser/basehalfBoardView.js';
import { IBaseHalfBoardPainterColors, IBaseHalfBoardViewPainter } from '../../browser/basehalfBoardViewPainter.js';
import { BaseHalfBoardDrawItem } from '../../common/basehalfBoardDrawing.js';
import { IBaseHalfBoardLook, IBaseHalfBoardViewSize } from '../../common/basehalfBoardLook.js';
import { BaseHalfBoardSchematicDrawItem } from '../../common/basehalfBoardSchematicDrawing.js';
import { IBaseHalfBoardSchematicLook } from '../../common/basehalfBoardSchematicLook.js';
import { baseHalfBoardPartData } from '../../common/basehalfBoardWorkerProtocol.js';
import { TEST_BOARD_COPPER } from '../common/basehalfBoardTestData.js';

/** What draws the board, without a canvas: it keeps what it was told. */
export class TestPainter implements IBaseHalfBoardViewPainter {
	readonly element = mainWindow.document.createElement('div');
	colors: IBaseHalfBoardPainterColors | undefined;
	size: IBaseHalfBoardViewSize | undefined;
	draws: { readonly items: readonly BaseHalfBoardDrawItem[]; readonly look: IBaseHalfBoardLook }[] = [];
	disposed = false;
	setSize(size: IBaseHalfBoardViewSize): void { this.size = size; }
	setColors(colors: IBaseHalfBoardPainterColors): void { this.colors = colors; }
	draw(items: readonly BaseHalfBoardDrawItem[], look: IBaseHalfBoardLook): void { this.draws.push({ items, look }); }
	dispose(): void { this.disposed = true; this.element.remove(); }
	get look(): IBaseHalfBoardLook | undefined { return this.draws.at(-1)?.look; }
}

/** What draws a schematic, without a canvas: it keeps what it was told. */
export class TestSchematicPainter implements IBaseHalfBoardSchematicPainter {
	readonly element = mainWindow.document.createElement('div');
	colors: IBaseHalfBoardSchematicColors | undefined;
	size: IBaseHalfBoardViewSize | undefined;
	draws: { readonly items: readonly BaseHalfBoardSchematicDrawItem[]; readonly look: IBaseHalfBoardSchematicLook }[] = [];
	disposed = false;
	setSize(size: IBaseHalfBoardViewSize): void { this.size = size; }
	setColors(colors: IBaseHalfBoardSchematicColors): void { this.colors = colors; }
	draw(items: readonly BaseHalfBoardSchematicDrawItem[], look: IBaseHalfBoardSchematicLook): void { this.draws.push({ items, look }); }
	dispose(): void { this.disposed = true; this.element.remove(); }
	get look(): IBaseHalfBoardSchematicLook | undefined { return this.draws.at(-1)?.look; }
	get items(): readonly BaseHalfBoardSchematicDrawItem[] { return this.draws.at(-1)?.items ?? []; }
}

/** A run the view asked of the engine: what it was given, what it was told to do, and the way to tell it what the worker would. */
export class TestRun {
	/** The buttons that went down and were let go, in their order: `SW1 down`. */
	readonly presses: string[] = [];
	disposed = false;
	constructor(readonly files: IBaseHalfBoardRunFiles, readonly events: IBaseHalfBoardRunEvents) { }
	/** The text of the board file the run was given. */
	get text(): string { return this.files.text; }
	/** The program the run was given: nothing for a board without a microcontroller. */
	get firmware(): Uint8Array { return this.files.firmware ?? new Uint8Array(0); }
	/** The run begins, as the worker says it: with the microcontroller of the tests' board, or with none for a board that runs logic alone. */
	started(powered = true, findings: Parameters<IBaseHalfBoardRunEvents['started']>[0]['findings'] = [], chip = this.files.firmware !== undefined): void {
		this.events.started({ type: 'basehalf.board.run.started', id: 1, ...(chip ? { chip: { part: 'U1', is: 'attiny85', clock: 1000 } } : {}), powered, findings });
	}
	frame(time: number, more: Partial<Parameters<IBaseHalfBoardRunEvents['frame']>[0]> = {}): void {
		this.events.frame({ type: 'basehalf.board.run.frame', id: 1, time, behind: 0, lights: {}, serial: [], findings: [], ...more });
	}
}

/**
 * Reads a board with footprints written by hand and answers it with the
 * copper a test gives, laid out and checked: what the engine's worker
 * answers, without its libraries. The schematic is told first, before a
 * build that is held answers, as the worker tells it before it draws the
 * copper. It runs no board: it keeps each run the view asks for, and a test
 * tells the view what the worker would.
 */
export class TestEngine implements IBaseHalfBoardEngineService {
	declare readonly _serviceBrand: undefined;
	builds: string[] = [];
	texts: string[] = [];
	wanted: IBaseHalfBoardWanted[] = [];
	forgotten: string[] = [];
	failure: string | undefined;
	copper: IBaseHalfBoardCopper = TEST_BOARD_COPPER;
	/** Why the copper was not drawn to the end, when a test says so. */
	routing: string | undefined;
	/** While set, a build does not answer before it is completed. */
	hold: DeferredPromise<void> | undefined;
	/** For a board whose copper no test wrote: the check says that copper joins every net, as it does of a board that is routed. */
	joined = false;
	/** The runs the view asked for, in their order. */
	readonly runs: TestRun[] = [];
	run(files: IBaseHalfBoardRunFiles, events: IBaseHalfBoardRunEvents): IBaseHalfBoardRun {
		const run = new TestRun(files, events);
		this.runs.push(run);
		return {
			press: (part, down) => { run.presses.push(`${part} ${down ? 'down' : 'up'}`); },
			dispose: () => { run.disposed = true; }
		};
	}
	runWorld(): never { throw new Error('the board view runs no world'); }
	async build(key: string, text: string, wanted: IBaseHalfBoardWanted): Promise<IBaseHalfBoardBuilt | undefined> {
		this.builds.push(key);
		this.texts.push(text);
		this.wanted.push(wanted);
		if (this.failure === undefined && wanted.schematic) {
			const read = readBaseHalfBoard(text, testFootprints, wanted.shared);
			if (read.board) {
				wanted.schematic({ type: 'basehalf.board.schematic', id: this.builds.length, schematic: layOutBaseHalfBoardSchematic(read.board), took: 1 });
			}
		}
		await this.hold?.p;
		if (this.failure !== undefined) {
			throw new Error(this.failure);
		}
		const nothing = { ok: false, unconnected: 0, findings: 0, routing: undefined, holds: true, board: undefined, picture: undefined, took: 1 };
		// The board is read with the files the window gave with it, as the engine's worker reads it.
		const reading = readBaseHalfBoard(text, testFootprints, wanted.shared);
		if (!reading.board) {
			return { ...nothing, errors: reading.errors };
		}
		const layout = layOutBaseHalfBoard(reading.board);
		// The copper of the nets the board has.
		const copper = { nets: this.copper.nets.filter(net => layout.nets.some(candidate => candidate.name === net.net)) };
		const checked = checkBaseHalfBoard(layout, copper);
		const check = this.joined ? { ...checked, nets: checked.nets.map(net => ({ ...net, connected: true })), findings: checked.findings.filter(finding => finding.kind !== 'connected') } : checked;
		const unconnected = check.nets.filter(net => !net.connected).length;
		const findings = check.findings.filter(finding => finding.kind !== 'connected').length;
		return {
			errors: undefined, ok: unconnected === 0 && check.findings.length === 0 && this.routing === undefined, unconnected, findings, routing: this.routing, holds: true,
			board: { layout, copper, check, parts: reading.board.parts.map(baseHalfBoardPartData) },
			picture: undefined, took: 1
		};
	}
	forget(key: string): void { this.forgotten.push(key); }
}

/** A file service whose every write has a time of its own, as the files of a disk have: two writes in one millisecond are two versions. */
class TickingFileService extends FileService {
	private readonly times = new Map<string, number>();
	private ticks = 1;
	override async writeFile(...args: Parameters<FileService['writeFile']>): ReturnType<FileService['writeFile']> {
		this.times.set(args[0].toString(), ++this.ticks);
		return super.writeFile(...args);
	}
	override async readFile(resource: URI, options?: IReadFileOptions): Promise<IFileContent> {
		return { ...await super.readFile(resource, options), mtime: this.times.get(resource.toString()) ?? 1 };
	}
}

export const BOARD_RESOURCE = URI.from({ scheme: Schemas.inMemory, path: '/device/main.board.json' });

/**
 * The board view over a file in memory, with what draws it, the engine, the
 * pictures of cards, and Card Detail replaced. The view is 800 by 600.
 */
export async function createBoardView(store: Pick<DisposableStore, 'add'>, text: string, cardPicture?: IBaseHalfBoardCardPicture) {
	const fileService = store.add(new TickingFileService(new NullLogService()));
	store.add(fileService.registerProvider(Schemas.inMemory, store.add(new InMemoryFileSystemProvider())));
	await fileService.writeFile(BOARD_RESOURCE, VSBuffer.fromString(text));
	const engine = new TestEngine();
	const painter = new TestPainter();
	const told: (BaseHalfAgentSelectionDetail | undefined)[] = [];
	let interactions = 0;
	const host: IBaseHalfCardDetailHost = {
		setSaveStatus: () => undefined,
		setSelectionForAgents: selected => { told.push(selected); },
		noteUserInteraction: () => { interactions++; },
		close: () => undefined,
		modeActions: mainWindow.document.createElement('div'),
		editActions: mainWindow.document.createElement('div'),
		leadingActions: mainWindow.document.createElement('div'),
		closeBadgePopover: () => undefined,
		takeFormatCommands: () => [],
		createDocumentBranch: async () => undefined,
		changeFiles: async () => undefined,
		undo: () => undefined,
		redo: () => undefined
	};
	const pictures: IBaseHalfBoardPictureService = {
		_serviceBrand: undefined,
		onDidChangeBoard: Event.None,
		peek: () => cardPicture,
		last: () => cardPicture,
		picture: async () => cardPicture ?? { ok: true, unconnected: 0, findings: 0 }
	};
	const instantiationService = store.add(new TestInstantiationService());
	instantiationService.stub(IFileService, fileService);
	instantiationService.stub(IBaseHalfBoardEngineService, engine);
	instantiationService.stub(IBaseHalfBoardPictureService, pictures);
	// The theme's values stand in for the registered colours of what BaseHalf draws on a board.
	instantiationService.stub(IThemeService, new TestThemeService(new TestColorTheme({ [BASEHALF_BOARD_SELECTED]: '#ffffff', [editorWarningForeground]: '#cca700' })));
	instantiationService.stub(IConfigurationService, new TestConfigurationService());
	instantiationService.stub(IContextKeyService, store.add(new MockContextKeyService()));
	instantiationService.stub(IKeybindingService, new MockKeybindingService());
	instantiationService.stub(ILogService, new NullLogService());
	// The board's views share the session of their file, as Card Detail's Board and Schematic do.
	instantiationService.stub(IBaseHalfBoardSessions, instantiationService.createInstance(BaseHalfBoardSessions));
	const container = mainWindow.document.createElement('div');
	container.style.cssText = 'position: fixed; left: 0; top: 0; width: 800px; height: 600px;';
	mainWindow.document.body.appendChild(container);
	store.add({ dispose: () => container.remove() });
	const view = store.add(instantiationService.createInstance(BaseHalfBoardView, container, host, () => painter));
	const root = container.querySelector<HTMLElement>('.basehalf-board-view')!;
	const stage = container.querySelector<HTMLElement>('.basehalf-board-view-stage')!;
	// The tests load no stylesheet: the view and the board fill their room as the stylesheet makes them.
	root.style.cssText = stage.style.cssText = painter.element.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%;';
	const state: IBaseHalfCardDetailState = { workspaceFolder: URI.from({ scheme: Schemas.inMemory, path: '/device' }), resource: BOARD_RESOURCE, relativePath: 'main.board.json', source: 'explorer', projection: 'board' };
	const write = (next: string) => fileService.writeFile(BOARD_RESOURCE, VSBuffer.fromString(next));
	/** Waits until the view says so, as a change of the file reaches it after a moment. */
	const until = async (condition: () => boolean, what: string): Promise<void> => {
		for (let waited = 0; !condition(); waited += 10) {
			assert.ok(waited < 3000, `the view never showed ${what}`);
			await timeout(10);
		}
	};
	const pointer = (type: string, x: number, y: number, more: PointerEventInit = {}): void => {
		const box = stage.getBoundingClientRect();
		stage.dispatchEvent(new PointerEvent(type, { clientX: box.left + x, clientY: box.top + y, button: 0, pointerId: 77, bubbles: true, cancelable: true, ...more }));
	};
	/** A press and release at a place of the board, in its millimetres, as the view shows it now. */
	const click = (x: number, y: number): void => {
		const look = view.look!;
		const down = look.side === 'top' ? -1 : 1;
		const at = [400 + (x - look.center[0]) * look.scale, 300 + down * (y - look.center[1]) * look.scale];
		pointer('pointerdown', at[0], at[1]);
		pointer('pointerup', at[0], at[1]);
	};
	const key = (name: string, more: KeyboardEventInit = {}, target: HTMLElement = stage): KeyboardEvent => {
		const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
		target.dispatchEvent(event);
		return event;
	};
	const text_ = (selector: string) => [...root.querySelectorAll(selector)].map(element => element.textContent);
	const shown = () => ({
		state: root.getAttribute('data-board-state'),
		selected: root.querySelector('.basehalf-board-view-selected')!.classList.contains('hidden') ? undefined : text_('.basehalf-board-view-selected > span'),
		problems: root.querySelector('.basehalf-board-view-problems')!.classList.contains('hidden') ? [] : text_('.basehalf-board-view-problem')
	});
	/**
	 * The schematic of the same file, as Card Detail makes it beside the
	 * board view, in a container of the same size: its view, what draws it,
	 * and a click at a place of the sheet, in its steps, as the view shows it
	 * now.
	 */
	const openSchematic = async () => {
		const schematicContainer = mainWindow.document.createElement('div');
		schematicContainer.style.cssText = 'position: fixed; left: 0; top: 0; width: 800px; height: 600px;';
		mainWindow.document.body.appendChild(schematicContainer);
		store.add({ dispose: () => schematicContainer.remove() });
		const schematicPainter = new TestSchematicPainter();
		const schematicView = store.add(instantiationService.createInstance(BaseHalfBoardSchematicView, schematicContainer, host, () => schematicPainter));
		const schematicRoot = schematicContainer.querySelector<HTMLElement>('.basehalf-board-schematic')!;
		const schematicStage = schematicRoot.querySelector<HTMLElement>('.basehalf-board-view-stage')!;
		schematicRoot.style.cssText = schematicStage.style.cssText = schematicPainter.element.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%;';
		await schematicView.open({ ...state, projection: 'schematic' });
		const at = (x: number, y: number) => {
			const look = schematicView.look!;
			return [400 + (x - look.center[0]) * look.scale, 300 + (y - look.center[1]) * look.scale] as const;
		};
		const schematicPointer = (type: string, x: number, y: number) => {
			const box = schematicStage.getBoundingClientRect();
			const [left, top] = at(x, y);
			schematicStage.dispatchEvent(new PointerEvent(type, { clientX: box.left + left, clientY: box.top + top, button: 0, pointerId: 78, bubbles: true, cancelable: true }));
		};
		const schematicClick = (x: number, y: number) => {
			schematicPointer('pointerdown', x, y);
			schematicPointer('pointerup', x, y);
		};
		return { view: schematicView, root: schematicRoot, stage: schematicStage, painter: schematicPainter, pointer: schematicPointer, click: schematicClick };
	};
	return { view, root, stage, painter, engine, told, state, write, until, pointer, click, key, shown, interactions: () => interactions, fileService, openSchematic };
}
