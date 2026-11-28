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
import { IBaseHalfBoardBuilt, IBaseHalfBoardEngineService, IBaseHalfBoardWanted } from '../../browser/basehalfBoardEngineService.js';
import { IBaseHalfBoardCardPicture, IBaseHalfBoardPictureService } from '../../browser/basehalfBoardPictures.js';
import { BaseHalfBoardView } from '../../browser/basehalfBoardView.js';
import { IBaseHalfBoardPainterColors, IBaseHalfBoardViewPainter } from '../../browser/basehalfBoardViewPainter.js';
import { BaseHalfBoardDrawItem } from '../../common/basehalfBoardDrawing.js';
import { IBaseHalfBoardLook, IBaseHalfBoardViewSize } from '../../common/basehalfBoardLook.js';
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

/**
 * Reads a board with footprints written by hand and answers it with the
 * copper a test gives, laid out and checked: what the engine's worker
 * answers, without its libraries.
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
	async build(key: string, text: string, wanted: IBaseHalfBoardWanted): Promise<IBaseHalfBoardBuilt | undefined> {
		this.builds.push(key);
		this.texts.push(text);
		this.wanted.push(wanted);
		await this.hold?.p;
		if (this.failure !== undefined) {
			throw new Error(this.failure);
		}
		const nothing = { ok: false, unconnected: 0, findings: 0, routing: undefined, board: undefined, picture: undefined, took: 1 };
		// The board is read with the files the window gave with it, as the engine's worker reads it.
		const reading = readBaseHalfBoard(text, testFootprints, wanted.shared);
		if (!reading.board) {
			return { ...nothing, errors: reading.errors };
		}
		const layout = layOutBaseHalfBoard(reading.board);
		// The copper of the nets the board has.
		const copper = { nets: this.copper.nets.filter(net => layout.nets.some(candidate => candidate.name === net.net)) };
		const check = checkBaseHalfBoard(layout, copper);
		const unconnected = check.nets.filter(net => !net.connected).length;
		const findings = check.findings.filter(finding => finding.kind !== 'connected').length;
		return {
			errors: undefined, ok: unconnected === 0 && check.findings.length === 0 && this.routing === undefined, unconnected, findings, routing: this.routing,
			board: { layout, copper, check, parts: reading.board.parts.map(part => ({ name: part.name, value: part.value, footprint: part.footprintName })) },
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
	return { view, root, stage, painter, engine, told, state, write, until, pointer, click, key, shown, interactions: () => interactions, fileService };
}
