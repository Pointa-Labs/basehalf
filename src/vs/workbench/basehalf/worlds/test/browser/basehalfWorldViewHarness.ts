/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore, IDisposable, toDisposable } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { IAccessibilityService } from '../../../../../platform/accessibility/common/accessibility.js';
import { TestAccessibilityService } from '../../../../../platform/accessibility/test/common/testAccessibilityService.js';
import { baseHalfWorldUsedPath } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldBoxStep } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfWorldBuiltObjectData, IBaseHalfWorldInterferenceData, IBaseHalfWorldJointCheck } from '../../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import type { IBaseHalfBoardStreamLine } from '../../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import { IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileContent, IFileService, IReadFileOptions } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { MockContextKeyService, MockKeybindingService } from '../../../../../platform/keybinding/test/common/mockKeybindingService.js';
import { ILogService, NullLogService } from '../../../../../platform/log/common/log.js';
import { InMemoryStorageService, IStorageService } from '../../../../../platform/storage/common/storage.js';
import { errorForeground } from '../../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { TestColorTheme, TestThemeService } from '../../../../../platform/theme/test/common/testThemeService.js';
import { BaseHalfAgentSelectionDetail } from '../../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailFileChange, IBaseHalfCardDetailHost } from '../../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { BASEHALF_WORLD_AXIS_RIM, BASEHALF_WORLD_AXIS_X, BASEHALF_WORLD_AXIS_Y, BASEHALF_WORLD_AXIS_Z, BASEHALF_WORLD_GRID, BASEHALF_WORLD_SELECTED_EDGE, BASEHALF_WORLD_SELECTED_FACE } from '../../../ui/common/basehalfColors.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldCheckInput, IBaseHalfWorldEngineService, IBaseHalfWorldWanted } from '../../browser/basehalfWorldEngineService.js';
import { IBaseHalfWorldRunFiles } from '../../common/basehalfWorldRunData.js';
import { IBaseHalfWorldRun, IBaseHalfWorldRunEvents, IBaseHalfWorldRunService } from '../../common/basehalfWorldRunService.js';
import { BaseHalfWorldView } from '../../browser/basehalfWorldView.js';
import { IBaseHalfWorldSceneBody, IBaseHalfWorldSceneColors, IBaseHalfWorldSceneDisplay, IBaseHalfWorldSceneHeat, IBaseHalfWorldSceneLight, IBaseHalfWorldSceneMark, IBaseHalfWorldSceneSection, IBaseHalfWorldSceneTrail, IBaseHalfWorldViewScene } from '../../browser/basehalfWorldViewScene.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix } from '../../common/basehalfWorldJoints.js';
import { BaseHalfWorldBodyLook } from '../../common/basehalfWorldLooking.js';
import { BASEHALF_WORLD_ARROW, BASEHALF_WORLD_RING, BASEHALF_WORLD_SQUARE, IBaseHalfWorldHandlePart } from '../../common/basehalfWorldHandle.js';
import { baseHalfWorldLookAxes, baseHalfWorldPointInView, baseHalfWorldToEyeFrom, IBaseHalfWorldDepths, IBaseHalfWorldLook, IBaseHalfWorldPointInView, IBaseHalfWorldViewPoint, IBaseHalfWorldViewSize } from '../../common/basehalfWorldLook.js';

/** What draws the world, without a graphics context: it keeps what it was told. */
export class TestScene implements IBaseHalfWorldViewScene {
	readonly element = mainWindow.document.createElement('canvas');
	bodies: readonly (IBaseHalfWorldSceneBody | undefined)[] = [];
	marks: readonly IBaseHalfWorldSceneMark[] = [];
	/** What is drawn as selected, while that is one body. */
	get mark(): IBaseHalfWorldSceneMark | undefined { return this.marks.length === 1 ? this.marks[0] : undefined; }
	/** Whether the grid on the ground and the axes are drawn (D215). */
	ground: boolean | undefined;
	colors: IBaseHalfWorldSceneColors | undefined;
	size: IBaseHalfWorldViewSize | undefined;
	looks: IBaseHalfWorldLook[] = [];
	depths: IBaseHalfWorldDepths | undefined;
	bodiesSet = 0;
	disposed = false;
	sharedSpaces: readonly IBaseHalfWorldMesh[] = [];
	/** How a pose of the joints, or a hand, moves each body, by its place. */
	moves: readonly (BaseHalfWorldMatrix | undefined)[] = [];
	/** Where a point of a body is drawn. */
	at(body: number, point: BaseHalfWorldVec3): BaseHalfWorldVec3 {
		const move = this.moves[body];
		const drawn = move ? applyBaseHalfWorldMatrix(move, point) : point;
		return [0, 1, 2].map(axis => Math.round(drawn[axis] * 1e6) / 1e6 || 0) as [number, number, number];
	}
	/** How each body is drawn, by its place. */
	bodyLooks: readonly BaseHalfWorldBodyLook[] = [];
	section: IBaseHalfWorldSceneSection | undefined;
	gapLine: { readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 } | undefined;
	/** The lights a run lights, and the body of the control that is held. */
	lights: readonly IBaseHalfWorldSceneLight[] = [];
	pressed: number | undefined;
	setLights(lights: readonly IBaseHalfWorldSceneLight[]): void { this.lights = lights; }
	/** Whether the middle of each light was seen when the world was last drawn. */
	glowsSeen: readonly boolean[] = [];
	setGlowsSeen(seen: readonly boolean[]): void { this.glowsSeen = seen; }
	setPressed(body: number | undefined): void { this.pressed = body; }
	/** The objects drawn by how hot their bodies are (D189). */
	heats: readonly IBaseHalfWorldSceneHeat[] = [];
	setHeats(heats: readonly IBaseHalfWorldSceneHeat[]): void { this.heats = heats; }
	/** The displays' panels drawn on faces of bodies (D207). */
	displays: readonly IBaseHalfWorldSceneDisplay[] = [];
	setDisplays(displays: readonly IBaseHalfWorldSceneDisplay[]): void { this.displays = displays; }
	/** The trails as the scene was last told them, and each range of points, from one to before another, that it was told to take again (D189). */
	trails: readonly IBaseHalfWorldSceneTrail[] = [];
	readonly taken: { readonly trail: number; readonly from: number; readonly to: number }[] = [];
	setTrails(trails: readonly IBaseHalfWorldSceneTrail[]): void {
		trails.forEach((trail, index) => {
			if (trail.changed <= trail.count) {
				this.taken.push({ trail: index, from: trail.changed, to: trail.count + 1 });
			}
		});
		this.trails = trails;
	}
	/** A trail as it is drawn: its polylines, each a list of points, from its numbers. */
	polylines(trail: number): number[][][] {
		const told = this.trails[trail];
		const polylines: number[][][] = [];
		for (let point = 0; told && point < told.count; point++) {
			const at = [...told.points.subarray(point * 4, point * 4 + 3)].map(value => Math.round(value * 1000) / 1000);
			if (told.points[point * 4 + 3] > 0.5 || polylines.length === 0) {
				polylines.push([at]);
			} else {
				polylines[polylines.length - 1].push(at);
			}
		}
		return polylines;
	}
	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void { this.bodies = bodies; this.bodiesSet++; this.moves = []; this.bodyLooks = []; }
	setBodyMoves(moves: readonly (BaseHalfWorldMatrix | undefined)[]): void { this.moves = moves; }
	setBodyLooks(looks: readonly BaseHalfWorldBodyLook[]): void { this.bodyLooks = looks; }
	setSection(section: IBaseHalfWorldSceneSection | undefined): void { this.section = section; }
	setGapLine(line: { readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 } | undefined): void { this.gapLine = line; }
	setMarks(marks: readonly IBaseHalfWorldSceneMark[]): void { this.marks = marks; }
	setGround(shown: boolean): void { this.ground = shown; }
	setSharedSpaces(spaces: readonly IBaseHalfWorldMesh[]): void { this.sharedSpaces = spaces; }
	setColors(colors: IBaseHalfWorldSceneColors): void { this.colors = colors; }
	setSize(size: IBaseHalfWorldViewSize): void { this.size = size; }
	draw(look: IBaseHalfWorldLook, depths: IBaseHalfWorldDepths): void { this.looks.push(look); this.depths = depths; }
	dispose(): void { this.disposed = true; this.element.remove(); }
	get look(): IBaseHalfWorldLook | undefined { return this.looks.at(-1); }
}

/**
 * Builds each object as the box of its first step, with the six faces of that
 * step, where the object stands. An object of another file is the first
 * object of that file as it was given with the world, and two boxes that
 * overlap share the space of their overlap, whose mesh comes with the pair
 * when the meshes were asked for.
 */
export class TestEngine implements IBaseHalfWorldEngineService {
	declare readonly _serviceBrand: undefined;
	builds: string[] = [];
	wanted: IBaseHalfWorldWanted[] = [];
	worlds: IBaseHalfWorld[] = [];
	forgotten: string[] = [];
	failure: string | undefined;
	/** While set, a build does not answer before it is completed. */
	hold: DeferredPromise<void> | undefined;
	/** The names of the six faces of a board's plate, in the order -x, +x, -y, +y, -z, +z: those of `board` unless given, as a part on the board names its own. */
	boardFaces: readonly string[] | undefined;
	async build(key: string, world: IBaseHalfWorld, wanted: IBaseHalfWorldWanted): Promise<IBaseHalfWorldBuilt | undefined> {
		this.builds.push(key);
		this.wanted.push(wanted);
		this.worlds.push(world);
		await this.hold?.p;
		if (this.failure !== undefined) {
			throw new Error(this.failure);
		}
		const objects: IBaseHalfWorldBuiltObjectData[] = world.objects.map(object => {
			let steps = object.steps;
			let from: IBaseHalfWorldBuiltObjectData['from'];
			if (object.board !== undefined) {
				// A board is built from the text the window read of its file: a plate as wide as the rectangle of its outline.
				const text = wanted.boards?.get(baseHalfWorldUsedPath(wanted.used?.path ?? '', object.board));
				if (text === undefined) {
					return { name: object.name, color: object.color, from: undefined, error: `The file ${object.board} ${wanted.used?.boards?.get(baseHalfWorldUsedPath(wanted.used?.path ?? '', object.board))?.problem ?? 'was not read'}.`, steps: [], faces: [], bounds: undefined, mesh: undefined };
				}
				const width = Number(/"rect": \[(\d+)/.exec(text)?.[1] ?? 10);
				const corners: [BaseHalfWorldVec3, BaseHalfWorldVec3] = [[object.at[0], object.at[1], object.at[2]], [object.at[0] + width, object.at[1] + 30, object.at[2] + 1.6]];
				return { name: object.name, color: object.color, from: undefined, error: undefined, steps: [{ name: 'board', state: 'built' as const }], faces: this.boardFaces ?? ['-x', '+x', '-y', '+y', '-z', '+z'].map(face => `board.${face}`), bounds: { min: corners[0], max: corners[1], closed: true, pieces: 1 }, mesh: boxMesh(corners[0], corners[1]) };
			}
			if (object.source) {
				const file = baseHalfWorldUsedPath(wanted.used?.path ?? '', object.source.file);
				const found = wanted.used?.files.get(file);
				if (!found?.world) {
					return { name: object.name, color: object.color, from: undefined, error: `The file ${object.source.file} ${found?.problem ?? 'is not there or cannot be read'}.`, steps: [], faces: [], bounds: undefined, mesh: undefined };
				}
				steps = found.world.objects[0].steps;
				from = { file, object: found.world.objects[0].name };
			}
			const box = steps[0] as IBaseHalfWorldBoxStep;
			const moved = (corner: BaseHalfWorldVec3): BaseHalfWorldVec3 => [corner[0] + object.at[0], corner[1] + object.at[1], corner[2] + object.at[2]];
			return {
				name: object.name,
				color: object.color,
				from,
				error: undefined,
				steps: steps.map((step, index) => index === 0 ? { name: step.name, state: 'built' as const } : { name: step.name, state: 'failed' as const, error: 'the radius is too large' }),
				faces: ['-x', '+x', '-y', '+y', '-z', '+z'].map(face => `${box.name}.${face}`),
				bounds: { min: moved(box.from), max: moved(box.to), closed: true, pieces: 1 },
				mesh: boxMesh(moved(box.from), moved(box.to))
			};
		});
		const interferences: IBaseHalfWorldInterferenceData[] = [];
		if (wanted.checks) {
			objects.forEach((a, index) => objects.slice(index + 1).forEach(b => {
				if (!a.bounds || !b.bounds) {
					return;
				}
				const from = [0, 1, 2].map(axis => Math.max(a.bounds!.min[axis], b.bounds!.min[axis])) as [number, number, number];
				const to = [0, 1, 2].map(axis => Math.min(a.bounds!.max[axis], b.bounds!.max[axis])) as [number, number, number];
				const volume = [0, 1, 2].reduce((shared, axis) => shared * Math.max(0, to[axis] - from[axis]), 1);
				if (volume > 0) {
					interferences.push({ a: a.name, b: b.name, volume, ...(wanted.meshes || wanted.spaces ? { mesh: boxMesh(from, to) } : {}) });
				}
			}));
		}
		return { ok: interferences.length === 0, objects, interferences, picture: undefined, took: 1 };
	}
	forget(key: string): void { this.forgotten.push(key); }
	/** The checks of joints asked, each with whether it was stopped, and what answers it: a test answers each joint. */
	checks: { readonly key: string; readonly world: IBaseHalfWorldCheckInput; readonly answer: (check: IBaseHalfWorldJointCheck) => void; stopped: boolean }[] = [];
	check(key: string, world: IBaseHalfWorldCheckInput, answer: (check: IBaseHalfWorldJointCheck) => void): IDisposable {
		const asked = { key, world, answer, stopped: false };
		this.checks.push(asked);
		return toDisposable(() => asked.stopped = true);
	}
}

/** A run of a world that the test plays: what the view started it with, what it was told, and the events by which the test answers. */
export interface ITestRun {
	readonly files: IBaseHalfWorldRunFiles;
	readonly events: IBaseHalfWorldRunEvents;
	readonly presses: { readonly object: string; readonly down: boolean }[];
	readonly sent: { readonly board: string; readonly text: string; readonly pin?: string }[];
	/** The files sent a line at a time, and the sendings stopped (D190). */
	readonly streamed: { readonly board: string; readonly pin?: string; readonly lines: readonly IBaseHalfBoardStreamLine[]; readonly after: string; readonly file: string }[];
	readonly stopped: { readonly board: string; readonly pin?: string }[];
	readonly set: ReadonlyMap<string, number>[];
	/** What a hand pulled, and each time it let go (D217). */
	readonly pulls: ({ readonly object: string; readonly point: readonly [number, number, number]; readonly to: readonly [number, number, number] } | undefined)[];
	disposed: boolean;
}

/** Runs worlds in place of the worker: each run is kept for the test to answer. */
export class TestRunService implements IBaseHalfWorldRunService {
	declare readonly _serviceBrand: undefined;
	readonly runs: ITestRun[] = [];
	get last(): ITestRun | undefined {
		return this.runs.at(-1);
	}
	run(files: IBaseHalfWorldRunFiles, events: IBaseHalfWorldRunEvents): IBaseHalfWorldRun {
		const run: ITestRun = { files, events, presses: [], sent: [], streamed: [], stopped: [], set: [], pulls: [], disposed: false };
		this.runs.push(run);
		return {
			press: (object, down) => { run.presses.push({ object, down }); },
			send: (board, text, pin) => { run.sent.push({ board, text, ...(pin !== undefined ? { pin } : {}) }); },
			stream: (board, pin, lines, after, file) => { run.streamed.push({ board, ...(pin !== undefined ? { pin } : {}), lines, after, file }); },
			stopStream: (board, pin) => { run.stopped.push({ board, ...(pin !== undefined ? { pin } : {}) }); },
			set: values => { run.set.push(new Map(values)); },
			pull: pull => { run.pulls.push(pull); },
			dispose: () => { run.disposed = true; }
		};
	}
}

/** A world of a shell with steps of its own and a lid that is the object of the file of the lid. */
export const deviceText = (lidAt: readonly number[] = [0, 0, 0]): string => JSON.stringify({
	world: 1,
	objects: [
		{ name: 'shell', steps: [{ name: 'body', do: 'box', from: [-50, -35, 0], to: [50, 35, 30] }] },
		{ name: 'lid', file: 'parts/lid.world.json', at: lidAt }
	]
});

/** The file of the lid: a plate that lies on the shell, from 30 up to a height. */
export const lidText = (top = 32): string => JSON.stringify({ world: 1, objects: [{ name: 'lid', steps: [{ name: 'plate', do: 'box', from: [-50, -35, 30], to: [50, 35, top] }] }] });

/** A file service whose files keep the time they were first written at: writing what a file holds leaves its version as it was. */
class SameTimeFileService extends FileService {
	override async readFile(resource: URI, options?: IReadFileOptions): Promise<IFileContent> {
		return { ...await super.readFile(resource, options), mtime: 1 };
	}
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

export const worldText = (step: string, to: readonly number[], more = ''): string => JSON.stringify({
	world: 1,
	objects: [{ name: 'shell', steps: [{ name: step, do: 'box', from: [-50, -35, 0], to }, ...(more ? [{ name: more, do: 'fillet', edges: { along: 'z' }, radius: 80 }] : [])] }]
});

export const WORLD_RESOURCE = URI.from({ scheme: Schemas.inMemory, path: '/device/enclosure.world.json' });
export const LID_RESOURCE = URI.from({ scheme: Schemas.inMemory, path: '/device/parts/lid.world.json' });

/** The size of the view the world is drawn in. */
export const VIEW_SIZE: IBaseHalfWorldViewSize = { width: 800, height: 600 };

/** Where a point of the world is in the view of a look. */
export function inView(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): IBaseHalfWorldPointInView {
	const place = baseHalfWorldPointInView(look, VIEW_SIZE, point);
	assert.ok(place, `${point} is not before the eye`);
	return place;
}

/** The axes of a square or a ring of the handle, in the order in which a turn goes. */
const PLANE = [[1, 2], [2, 0], [0, 1]] as const;

/**
 * Where a person takes a part of the handle whose middle is at a point of the
 * world: the middle of an arrow's line, the middle of a square, and the
 * middle of the half of a ring that is nearer to the eye, whose angle is then
 * counted on by `degrees`.
 */
export function onHandle(look: IBaseHalfWorldLook, origin: BaseHalfWorldVec3, part: IBaseHalfWorldHandlePart, degrees = 0): IBaseHalfWorldViewPoint {
	const middle = inView(look, origin);
	const { right, up, toEye } = baseHalfWorldLookAxes(look);
	// The handle is as large at every zoom, along the axes of the world as they are seen where it stands.
	const aslant = (pixels: number) => look.focal === Infinity ? 0 : pixels / look.focal;
	const across = (axis: number, pixels: number) => ({
		x: (right[axis] + aslant(middle.x - VIEW_SIZE.width / 2) * toEye[axis]) * pixels,
		y: -(up[axis] + aslant(VIEW_SIZE.height / 2 - middle.y) * toEye[axis]) * pixels
	});
	const of = (first: number, a: number, second: number, b: number): IBaseHalfWorldViewPoint => ({ x: middle.x + across(first, a).x + across(second, b).x, y: middle.y + across(first, a).y + across(second, b).y });
	if (part.kind === 'arrow') {
		return of(part.axis, (BASEHALF_WORLD_ARROW.from + BASEHALF_WORLD_ARROW.to) / 2, part.axis, 0);
	}
	const [first, second] = PLANE[part.axis];
	const eye = baseHalfWorldToEyeFrom(look, origin);
	if (part.kind === 'square') {
		// On the side of the middle that is nearer to the eye.
		const half = (BASEHALF_WORLD_SQUARE.from + BASEHALF_WORLD_SQUARE.to) / 2;
		return of(first, eye[first] < 0 ? -half : half, second, eye[second] < 0 ? -half : half);
	}
	const angle = Math.atan2(eye[second], eye[first]) + degrees * Math.PI / 180;
	return of(first, BASEHALF_WORLD_RING * Math.cos(angle), second, BASEHALF_WORLD_RING * Math.sin(angle));
}

/** A step that the view made through Card Detail: what it changed, and what the file held before. */
export interface ITestStep {
	readonly label: string;
	readonly resource: URI;
	readonly before: string;
	readonly after: string;
}

/**
 * The world view over files in memory, with what draws it, the engine, and
 * Card Detail replaced. Card Detail's host changes files as the canvas's
 * service does, a step each, and undoes the last one. The world is drawn
 * 800 by 600 pixels: in a view wide enough for the panel to stand beside it
 * (`beside`, 1088 pixels with the panel), or in one that is not, where the
 * panel lies over it (`over`, D181).
 */
export async function createWorldView(store: Pick<DisposableStore, 'add'>, text: string, lidFile?: string, sameTime = false, panel: 'beside' | 'over' = 'beside', motionReduced = true) {
	const fileService = store.add(sameTime ? new SameTimeFileService(new NullLogService()) : new TickingFileService(new NullLogService()));
	store.add(fileService.registerProvider(Schemas.inMemory, store.add(new InMemoryFileSystemProvider())));
	await fileService.writeFile(WORLD_RESOURCE, VSBuffer.fromString(text));
	if (lidFile !== undefined) {
		await fileService.writeFile(LID_RESOURCE, VSBuffer.fromString(lidFile));
	}
	const engine = new TestEngine();
	const scene = new TestScene();
	const runs = new TestRunService();
	const told: (BaseHalfAgentSelectionDetail | undefined)[] = [];
	let interactions = 0;
	const steps: ITestStep[] = [];
	const undone: ITestStep[] = [];
	const refusal: { reason: string | undefined } = { reason: undefined };
	const actions = mainWindow.document.createElement('div');
	const read = async (file: URI) => (await fileService.readFile(file)).value.toString();
	const host: IBaseHalfCardDetailHost = {
		setSaveStatus: () => undefined,
		setSelectionForAgents: selected => { told.push(selected); },
		noteUserInteraction: () => { interactions++; },
		close: () => undefined,
		modeActions: actions,
		editActions: mainWindow.document.createElement('div'),
		leadingActions: mainWindow.document.createElement('div'),
		closeBadgePopover: () => undefined,
		takeFormatCommands: () => [],
		createDocumentBranch: async () => undefined,
		changeFiles: async (changes: readonly IBaseHalfCardDetailFileChange[], label: string) => {
			if (refusal.reason !== undefined) {
				throw new Error(refusal.reason);
			}
			for (const change of changes) {
				steps.push({ label, resource: change.resource, before: await read(change.resource), after: change.contents.toString() });
				await fileService.writeFile(change.resource, change.contents);
			}
			undone.length = 0;
		},
		undo: () => {
			const step = steps.pop();
			if (step) {
				undone.push(step);
				void fileService.writeFile(step.resource, VSBuffer.fromString(step.before));
			}
		},
		redo: () => {
			const step = undone.pop();
			if (step) {
				steps.push(step);
				void fileService.writeFile(step.resource, VSBuffer.fromString(step.after));
			}
		}
	};
	const instantiationService = store.add(new TestInstantiationService());
	instantiationService.stub(IFileService, fileService);
	instantiationService.stub(IBaseHalfWorldEngineService, engine);
	instantiationService.stub(IBaseHalfWorldRunService, runs);
	// The dialog of files answers the file a test gives it (D190).
	const dialog: { picked: URI | undefined; asked: number } = { picked: undefined, asked: 0 };
	instantiationService.stub(IFileDialogService, { showOpenDialog: async () => { dialog.asked++; return dialog.picked ? [dialog.picked] : undefined; } });
	// The theme's values stand in for the registered colours of what BaseHalf draws on a world.
	instantiationService.stub(IThemeService, new TestThemeService(new TestColorTheme({
		[BASEHALF_WORLD_SELECTED_FACE]: '#3388ff80', [BASEHALF_WORLD_SELECTED_EDGE]: '#1f6fe0', [errorForeground]: '#f85149',
		[BASEHALF_WORLD_AXIS_X]: '#e5484d', [BASEHALF_WORLD_AXIS_Y]: '#2fa84f', [BASEHALF_WORLD_AXIS_Z]: '#2f7de1', [BASEHALF_WORLD_AXIS_RIM]: '#ffffff', [BASEHALF_WORLD_GRID]: '#808080'
	})));
	instantiationService.stub(IAccessibilityService, new class extends TestAccessibilityService {
		override isMotionReduced(): boolean { return motionReduced; }
	}());
	instantiationService.stub(IConfigurationService, new TestConfigurationService());
	instantiationService.stub(IContextKeyService, store.add(new MockContextKeyService()));
	instantiationService.stub(IKeybindingService, new MockKeybindingService());
	instantiationService.stub(IStorageService, store.add(new InMemoryStorageService()));
	instantiationService.stub(ILogService, new NullLogService());
	const container = mainWindow.document.createElement('div');
	container.style.cssText = `position: fixed; left: 0; top: 0; width: ${panel === 'beside' ? 1088 : 800}px; height: 600px;`;
	mainWindow.document.body.appendChild(container);
	store.add({ dispose: () => container.remove() });
	const view = store.add(instantiationService.createInstance(BaseHalfWorldView, container, host, async () => scene));
	const root = container.querySelector<HTMLElement>('.basehalf-world-view')!;
	const stage = container.querySelector<HTMLElement>('.basehalf-world-view-stage')!;
	// The tests load no stylesheet: the view and the world fill their room as the stylesheet makes them, the world the room left of a panel beside it.
	root.style.cssText = scene.element.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%;';
	stage.style.cssText = 'position: absolute; left: 0; top: 0; width: 800px; height: 100%;';
	const state: IBaseHalfCardDetailState = { workspaceFolder: URI.from({ scheme: Schemas.inMemory, path: '/device' }), resource: WORLD_RESOURCE, relativePath: 'enclosure.world.json', source: 'explorer', projection: 'world' };
	const write = (next: string) => fileService.writeFile(WORLD_RESOURCE, VSBuffer.fromString(next));
	const writeLid = (next: string) => fileService.writeFile(LID_RESOURCE, VSBuffer.fromString(next));
	const deleteLid = () => fileService.del(LID_RESOURCE);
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
	const press = (x: number, y: number, more: PointerEventInit = {}): void => {
		pointer('pointerdown', x, y, more);
		pointer('pointerup', x, y, more);
	};
	/** A drag of the main button, with a move half the way. */
	const drag = (from: IBaseHalfWorldViewPoint, to: IBaseHalfWorldViewPoint, more: PointerEventInit = {}): void => {
		pointer('pointerdown', from.x, from.y, more);
		pointer('pointermove', (from.x + to.x) / 2, (from.y + to.y) / 2, more);
		pointer('pointermove', to.x, to.y, more);
		pointer('pointerup', to.x, to.y, more);
	};
	/** A double click: two clicks and then what the window adds. */
	const doubleClick = (x: number, y: number): void => {
		press(x, y);
		press(x, y);
		const box = stage.getBoundingClientRect();
		stage.dispatchEvent(new MouseEvent('dblclick', { clientX: box.left + x, clientY: box.top + y, button: 0, bubbles: true, cancelable: true }));
	};
	const key = (name: string, more: KeyboardEventInit = {}, target: HTMLElement = stage): KeyboardEvent => {
		const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
		target.dispatchEvent(event);
		return event;
	};
	/** The text beside the part of the handle that is dragged. */
	const change = (): string | undefined => {
		const label = root.querySelector<HTMLElement>('[data-testid="world-handle-label"]')!;
		return label.classList.contains('hidden') ? undefined : label.textContent ?? undefined;
	};
	/** The parts of the handle that are drawn, such as `arrow z`. */
	const drawn = (): string[] => [...root.querySelectorAll('.basehalf-world-view-handle:not(.hidden) > g:not(.hidden)')].map(part => [...part.classList].filter(name => name !== 'pointed').join(' ')).sort();
	/** Where the middle of the handle is in the view, or nothing without one. */
	const handleAt = (): IBaseHalfWorldViewPoint | undefined => {
		const said = root.getAttribute('data-world-handle')?.split(' ').map(Number);
		return said && { x: said[0], y: said[1] };
	};
	return { view, root, stage, scene, engine, runs, told, state, write, writeLid, deleteLid, until, press, pointer, drag, doubleClick, key, change, drawn, handleAt, interactions: () => interactions, fileService, steps, refusal, actions, read, container, dialog };
}
