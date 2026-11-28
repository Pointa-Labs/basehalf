/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { URI } from '../../../../../base/common/uri.js';
import { FileType, IFileStat } from '../../../../../platform/files/common/files.js';
import {
	BASEHALF_CANVAS_CHILD_LIMIT,
	baseHalfCanvasAnchorPoint,
	baseHalfCanvasCardBuiltConnections,
	BASEHALF_CANVAS_DOCUMENT_CARD_RATIO,
	baseHalfCanvasCardResizes,
	baseHalfCanvasCardToggleConnections,
	baseHalfCanvasDrawnLineSides,
	baseHalfCanvasEdgeCurve,
	baseHalfCanvasEdgeLayouts,
	baseHalfCanvasEdgesWithUpstream,
	baseHalfCanvasCenteredPlace,
	baseHalfCanvasEdgePath,
	baseHalfCanvasDraftStat,
	baseHalfCanvasEndPlace,
	baseHalfCanvasFolderWithDrafts,
	baseHalfCanvasGenerationCardSize,
	baseHalfCanvasItemsFromStat,
	baseHalfCanvasItemsShareFileVersion,
	baseHalfCanvasItemsSharePreviewVersion,
	baseHalfCanvasItemBounds,
	baseHalfCanvasKindCardRatio,
	baseHalfCanvasLineSides,
	baseHalfCanvasLineSidesFace,
	baseHalfCanvasModelFromStat,
	baseHalfCanvasNewCardSize,
	baseHalfCanvasOpenPosition,
	baseHalfCanvasPictureCardSize,
	baseHalfCanvasPictureKind,
	baseHalfCanvasPlaceAppearing,
	baseHalfCanvasPlaceBeside,
	baseHalfCanvasPosition,
	baseHalfCanvasRowSpan,
	baseHalfCanvasShowsDocument,
	baseHalfCanvasShowsBoard,
	baseHalfCanvasShowsWorld,
	baseHalfCanvasTransferPlaces,
	baseHalfCanvasTransferPosition,
	IBaseHalfCanvasBounds,
	IBaseHalfCanvasCard,
	IBaseHalfCanvasItemRelationships
} from '../../common/basehalfCanvasModel.js';
import { baseHalfItemRules } from '../../../workspace/common/basehalfItemRules.js';

suite('BaseHalfCanvasModel', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('shows what Files shows: no card for what is never an item or what files.exclude leaves out', () => {
		const root = folder('/workspace', [
			folder('/workspace/src'),
			folder('/workspace/build'),
			folder('/workspace/node_modules'),
			folder('/workspace/drafts'),
			folder('/workspace/.bh'),
			folder('/workspace/.git'),
			file('/workspace/README.md'),
			file('/workspace/AGENTS.md'),
			file('/workspace/.DS_Store')
		]);

		assert.deepStrictEqual({
			withoutSettings: baseHalfCanvasItemsFromStat(root, true).map(item => item.name),
			withSettings: baseHalfCanvasModelFromStat(root, { rootLevel: true, rules: baseHalfItemRules({ 'drafts': true, '**/node_modules': true }) }).items.map(item => item.name)
		}, {
			withoutSettings: ['build', 'drafts', 'node_modules', 'src', 'README.md'],
			withSettings: ['build', 'src', 'README.md']
		});
	});

	test('sorts folders first then files alphabetically', () => {
		const root = folder('/workspace', [
			file('/workspace/z.md'),
			folder('/workspace/b'),
			file('/workspace/a.md'),
			folder('/workspace/a')
		]);

		assert.deepStrictEqual(baseHalfCanvasItemsFromStat(root, true).map(item => item.name), ['a', 'b', 'a.md', 'z.md']);
	});

	test('reuses hydrated previews only while the resource version is unchanged', () => {
		const previous = {
			path: 'notes.md',
			name: 'notes.md',
			kind: 'file' as const,
			stat: { ...file('/workspace/notes.md'), etag: 'v1', mtime: 10, size: 12 }
		};

		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(previous, {
			...previous,
			card: { path: 'notes.md', kind: 'file', x: 400, y: 300, width: 300, height: 220 },
			stat: { ...previous.stat }
		}), true);
		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(previous, {
			...previous,
			stat: { ...previous.stat, etag: 'v2', mtime: 11 }
		}), false);
		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(previous, {
			...previous,
			path: 'renamed.md',
			name: 'renamed.md',
			stat: { ...previous.stat, resource: URI.file('/workspace/renamed.md') }
		}), false);

		const withoutEtag = { ...previous, stat: { ...previous.stat, etag: undefined } };
		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(withoutEtag, {
			...withoutEtag,
			stat: { ...withoutEtag.stat }
		}), true);
		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(withoutEtag, {
			...withoutEtag,
			stat: { ...withoutEtag.stat, size: 13 }
		}), false);
		assert.strictEqual(baseHalfCanvasItemsSharePreviewVersion(
			{ ...withoutEtag, stat: { ...withoutEtag.stat, mtime: undefined } },
			{ ...withoutEtag, stat: { ...withoutEtag.stat, mtime: undefined } }
		), false);
	});

	test('takes a renamed file at its version for the file it was, while its extension stays', () => {
		const previous = {
			path: 'untitled.md',
			name: 'untitled.md',
			kind: 'file' as const,
			stat: { ...file('/workspace/untitled.md'), etag: 'v1', mtime: 10, size: 12 }
		};
		const renamed = (name: string, version: { etag?: string; mtime?: number; size?: number } = {}) => ({
			...previous,
			path: name,
			name,
			stat: { ...previous.stat, resource: URI.file(`/workspace/${name}`), ...version }
		});
		assert.deepStrictEqual([
			baseHalfCanvasItemsShareFileVersion(previous, renamed('Anatomy.md')),
			baseHalfCanvasItemsShareFileVersion(previous, renamed('Anatomy.md', { etag: 'v2', mtime: 11 })),
			baseHalfCanvasItemsShareFileVersion(previous, renamed('Anatomy.txt')),
			baseHalfCanvasItemsSharePreviewVersion(previous, renamed('Anatomy.md'))
		], [true, false, false, false]);
	});

	test('a file renamed into a world file, or out of one, is another kind of card though its extension stays', () => {
		const item = (name: string) => ({
			path: name,
			name,
			kind: 'file' as const,
			stat: { ...file(`/workspace/${name}`), etag: 'v1', mtime: 10, size: 12 }
		});
		assert.deepStrictEqual([
			baseHalfCanvasItemsShareFileVersion(item('enclosure.json'), item('enclosure.world.json')),
			baseHalfCanvasItemsShareFileVersion(item('enclosure.world.json'), item('enclosure.json')),
			baseHalfCanvasItemsShareFileVersion(item('enclosure.world.json'), item('lid.world.json')),
			// A board file is another kind of card than a world file and than any other JSON file.
			baseHalfCanvasItemsShareFileVersion(item('main.json'), item('main.board.json')),
			baseHalfCanvasItemsShareFileVersion(item('main.world.json'), item('main.board.json')),
			baseHalfCanvasItemsShareFileVersion(item('main.board.json'), item('spare.board.json')),
			baseHalfCanvasItemsShareFileVersion(item('enclosure.json'), item('lid.json'))
		], [false, false, true, false, false, true, true]);
	});

	test('returns stable grid positions', () => {
		assert.deepStrictEqual(baseHalfCanvasPosition(0, 8), { x: 370, y: 550 });
		assert.deepStrictEqual(baseHalfCanvasPosition(5, 8), { x: 370, y: 830 });
	});

	test('lays out imported groups as a compact grid from the drop point', () => {
		const origin = { x: 100, y: 200 };
		assert.deepStrictEqual(baseHalfCanvasTransferPosition(origin, 0, 5), { x: 100, y: 200 });
		assert.deepStrictEqual(baseHalfCanvasTransferPosition(origin, 1, 5), { x: 440, y: 200 });
		assert.deepStrictEqual(baseHalfCanvasTransferPosition(origin, 2, 5), { x: 780, y: 200 });
		assert.deepStrictEqual(baseHalfCanvasTransferPosition(origin, 3, 5), { x: 100, y: 480 });
	});

	test('places sequential new cards around the preferred point without overlap', () => {
		const size = { width: 300, height: 220 };
		const preferred = { x: 500, y: 400 };
		const source = { ...preferred, ...size };
		const first = baseHalfCanvasOpenPosition(preferred, size, [source]);
		const second = baseHalfCanvasOpenPosition(preferred, size, [source, { ...first, ...size }]);
		const third = baseHalfCanvasOpenPosition(preferred, size, [source, { ...first, ...size }, { ...second, ...size }]);

		assert.deepStrictEqual(first, { x: 840, y: 400 });
		assert.deepStrictEqual(second, { x: 500, y: 680 });
		assert.deepStrictEqual(third, { x: 500, y: 120 });
	});

	test('keeps non-overlapping create positions inside the visible canvas when possible', () => {
		const size = { width: 300, height: 220 };
		const preferred = { x: 500, y: 400 };
		const viewport = { x: 160, y: 100, width: 640, height: 800 };
		const source = { ...preferred, ...size };
		const first = baseHalfCanvasOpenPosition(preferred, size, [source], viewport);
		const second = baseHalfCanvasOpenPosition(preferred, size, [source, { ...first, ...size }], viewport);
		const third = baseHalfCanvasOpenPosition(preferred, size, [source, { ...first, ...size }, { ...second, ...size }], viewport);

		assert.deepStrictEqual(first, { x: 500, y: 680 });
		assert.deepStrictEqual(second, { x: 500, y: 120 });
		assert.deepStrictEqual(third, { x: 160, y: 400 });
	});

	test('a card created without a point is centered on the middle of the visible part', () => {
		// The visible part at 80%: a video card of 720 by 405 fits it, but not from its middle down and to the right.
		const viewport = { x: 0, y: 0, width: 1250, height: 750 };
		const middle = { x: 625, y: 375 };
		const video = { width: 720, height: 405 };
		const centered = baseHalfCanvasCenteredPlace(middle, video);
		assert.deepStrictEqual({
			centered,
			placed: baseHalfCanvasOpenPosition(centered, video, [], viewport),
			// A corner at the middle reaches past the right and bottom edges, and comes back inside along them.
			fromTheMiddle: baseHalfCanvasOpenPosition(middle, video, [], viewport)
		}, {
			centered: { x: 265, y: 172.5 },
			placed: { x: 265, y: 172.5 },
			fromTheMiddle: { x: 530, y: 345 }
		});
	});

	test('a step past an edge of the visible part comes back inside it, so a large card finds the room in sight', () => {
		// As in the smoke: a video card whose centered place is taken by a card
		// at the middle; the whole steps right, below, above, and left all leave
		// the visible part, which has room below the middle all the same.
		const viewport = { x: -772, y: -64, width: 1109, height: 863 };
		const video = { width: 720, height: 405 };
		const image = { x: 0, y: 0, width: 300, height: 220 };
		const placed = baseHalfCanvasOpenPosition({ x: -577, y: 149 }, video, [image], viewport);
		assert.deepStrictEqual({ placed, inside: placed.x >= viewport.x && placed.y >= viewport.y && placed.x + video.width <= viewport.x + viewport.width && placed.y + video.height <= viewport.y + viewport.height }, {
			placed: { x: -577, y: 394 },
			inside: true
		});
		// Larger than the visible part: no place in it, the end of the canvas.
		assert.deepStrictEqual(baseHalfCanvasOpenPosition({ x: 0, y: 0 }, { width: 2000, height: 405 }, [image], viewport), baseHalfCanvasEndPlace([image], { width: 2000, height: 405 }, baseHalfCanvasRowSpan([image], 1)));
	});

	test('merges saved canvas card geometry by workspace-relative path', () => {
		const root = folder('/workspace', [
			folder('/workspace/docs'),
			file('/workspace/README.md')
		]);

		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				size: { width: 1200, height: 800 },
				cards: [{ path: 'docs', kind: 'folder', x: 320, y: 180, width: 260, height: 140 }],
				edges: []
			}
		});

		assert.deepStrictEqual(model.size, { width: 1200, height: 800 });
		assert.deepStrictEqual(model.edges, []);
		assert.deepStrictEqual(
			model.items.find(item => item.path === 'docs')?.card,
			{ path: 'docs', kind: 'folder', x: 320, y: 180, width: 260, height: 140 }
		);
		// The file has no row yet: it appears beside the folder card, as a row BaseHalf chose.
		assert.deepStrictEqual(model.items.find(item => item.path === 'README.md')?.card, { path: 'README.md', kind: 'file', x: 660, y: 180, width: 300, height: 220, auto: true });
		assert.deepStrictEqual(model.appeared.map(card => card.path), ['README.md']);
	});

	test('uses folder relative paths when matching saved card geometry inside subfolders', () => {
		const docs = folder('/workspace/docs', [
			file('/workspace/docs/chapter-01.md')
		]);

		const model = baseHalfCanvasModelFromStat(docs, {
			rootLevel: false,
			folderRelativePath: 'docs',
			canvas: {
				path: 'docs',
				cards: [{ path: 'docs/chapter-01.md', kind: 'file', x: 10, y: 20, width: 260, height: 140 }],
				edges: []
			}
		});

		assert.strictEqual(model.items[0]?.path, 'docs/chapter-01.md');
		assert.deepStrictEqual(
			model.items[0]?.card,
			{ path: 'docs/chapter-01.md', kind: 'file', x: 10, y: 20, width: 260, height: 140 }
		);
	});

	test('attaches badge descriptions and connections by workspace-relative path', () => {
		const root = folder('/workspace', [
			file('/workspace/README.md'),
			file('/workspace/plain.md')
		]);

		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			badges: new Map([
				['README.md', { description: 'Project overview', orphan: true }]
			]),
			relationships: new Map([
				['README.md', relationships({ upstream: ['docs/spec.md'], downstream: ['index.md'] })],
				// A card without connections or issues carries no relationships.
				['plain.md', relationships({})]
			])
		});

		assert.deepStrictEqual(model.items.map(item => ({ path: item.path, badge: item.badge, relationships: item.relationships })), [
			{ path: 'plain.md', badge: undefined, relationships: undefined },
			{
				path: 'README.md',
				badge: { description: 'Project overview', orphan: true },
				relationships: { upstream: ['docs/spec.md'], downstream: ['index.md'], issueCount: 0 }
			}
		]);
	});

	test('a card is built from its connections only while its badge face lists them; a connection drawn or removed changes its toggle alone', () => {
		const one = relationships({ upstream: ['a.png'] });
		const two = relationships({ upstream: ['a.png'], downstream: ['shot.mp4'] });
		assert.deepStrictEqual({
			closed: [baseHalfCanvasCardBuiltConnections(undefined, false), baseHalfCanvasCardBuiltConnections(one, false), baseHalfCanvasCardBuiltConnections(two, false)],
			issues: baseHalfCanvasCardBuiltConnections({ ...two, issueCount: 2 }, false),
			open: baseHalfCanvasCardBuiltConnections(two, true),
			toggle: [baseHalfCanvasCardToggleConnections(undefined), baseHalfCanvasCardToggleConnections(one), baseHalfCanvasCardToggleConnections(two)]
		}, {
			closed: [0, 0, 0],
			issues: 2,
			open: two,
			toggle: ['', '1 0', '1 1']
		});
	});

	test('derives edges from each card\'s own upstream list, anchored by canvas.yaml rows where available', () => {
		const root = folder('/workspace', [
			file('/workspace/a.md'),
			file('/workspace/b.md'),
			file('/workspace/c.md')
		]);

		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([
				// b and c list a upstream. b's anchors are remembered below; c has
				// no row (default anchors). c also lists a node in another folder
				// (not drawable here) and itself (never drawn).
				['b.md', relationships({ upstream: ['a.md'] })],
				['c.md', relationships({ upstream: ['a.md', 'docs/far.md', 'c.md'] })]
			]),
			canvas: {
				path: '',
				cards: [],
				edges: [
					{ from: 'a.md', from_anchor: 'east', to: 'b.md', to_anchor: 'west' },
					// A row without a live reference is anchor memory only: it draws nothing.
					{ from: 'b.md', from_anchor: 'south', to: 'c.md', to_anchor: 'north' }
				]
			}
		});

		// b and c appear beside a, the card they follow. b's row is drawn and
		// named as what the layout remembers.
		assert.deepStrictEqual(model.edges, [
			{ from: 'a.md', from_anchor: 'east', to: 'b.md', to_anchor: 'west', remembered: { from_anchor: 'east', to_anchor: 'west' } },
			{ from: 'a.md', from_anchor: 'east', to: 'c.md', to_anchor: 'west' }
		]);
	});

	test('derives the edges again for a card\'s new upstream list from the drawn cards, as the model does', () => {
		const root = folder('/workspace', [
			file('/workspace/a.md'),
			file('/workspace/b.md'),
			file('/workspace/c.md')
		]);
		const styled = [
			{ from: 'a.md', from_anchor: 'east' as const, to: 'b.md', to_anchor: 'west' as const },
			// Anchor memory of a pair that is not connected: it anchors the pair once it is.
			{ from: 'b.md', from_anchor: 'south' as const, to: 'c.md', to_anchor: 'north' as const }
		];
		// b stands beside a, and c below b.
		const cards: IBaseHalfCanvasCard[] = [
			{ path: 'a.md', kind: 'file', x: 0, y: 0, width: 300, height: 220 },
			{ path: 'b.md', kind: 'file', x: 420, y: 0, width: 300, height: 220 },
			{ path: 'c.md', kind: 'file', x: 420, y: 280, width: 300, height: 220 }
		];
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([
				['b.md', relationships({ upstream: ['a.md'] })],
				['c.md', relationships({ upstream: ['a.md'] })]
			]),
			canvas: { path: '', cards, edges: styled }
		});
		// c takes b too, and names itself and a card of another folder, which draw nothing.
		const connected = baseHalfCanvasEdgesWithUpstream(model.items, styled, 'c.md', ['a.md', 'b.md', 'c.md', 'docs/far.md']);
		// b's list empties, and a card without relationships gets a list.
		const removed = baseHalfCanvasEdgesWithUpstream(model.items, styled, 'b.md', []);
		const added = baseHalfCanvasEdgesWithUpstream(model.items, styled, 'a.md', ['c.md']);
		const viaModel = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([
				['b.md', relationships({ upstream: ['a.md'] })],
				['c.md', relationships({ upstream: ['a.md', 'b.md', 'c.md', 'docs/far.md'] })]
			]),
			canvas: { path: '', cards, edges: styled }
		}).edges;
		const eastWest = { from_anchor: 'east', to_anchor: 'west' };
		assert.deepStrictEqual({ connected, sameAsModel: JSON.stringify(connected) === JSON.stringify(viaModel), removed, added }, {
			connected: [
				{ from: 'a.md', ...eastWest, to: 'b.md', remembered: eastWest },
				{ from: 'a.md', ...eastWest, to: 'c.md' },
				{ from: 'b.md', from_anchor: 'south', to: 'c.md', to_anchor: 'north', remembered: { from_anchor: 'south', to_anchor: 'north' } }
			],
			sameAsModel: true,
			removed: [
				{ from: 'a.md', ...eastWest, to: 'c.md' }
			],
			added: [
				{ from: 'c.md', from_anchor: 'west', to: 'a.md', to_anchor: 'east' },
				{ from: 'a.md', ...eastWest, to: 'b.md', remembered: eastWest },
				{ from: 'a.md', ...eastWest, to: 'c.md' }
			]
		});
	});

	test('draws no edges without the index and never from a downstream list alone', () => {
		const root = folder('/workspace', [file('/workspace/a.md'), file('/workspace/b.md')]);
		assert.deepStrictEqual(baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: { path: '', cards: [], edges: [{ from: 'a.md', from_anchor: 'east', to: 'b.md', to_anchor: 'west' }] }
		}).edges, []);
		assert.deepStrictEqual(baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([['a.md', relationships({ downstream: ['b.md'] })]])
		}).edges, []);
	});

	test('keeps connected cards when the child cap holds filler back', () => {
		const children = Array.from({ length: BASEHALF_CANVAS_CHILD_LIMIT + 2 }, (_, index) => file(`/workspace/${String(index).padStart(3, '0')}.md`));
		const root = folder('/workspace', children);
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([['301.md', relationships({ downstream: ['000.md'] })]])
		});

		assert.strictEqual(model.items.some(item => item.path === '301.md'), true);
		assert.strictEqual(model.truncated, 2);
	});

	test('chooses default edge anchors from relative card geometry', () => {
		const root = folder('/workspace', [file('/workspace/a.md'), file('/workspace/b.md')]);
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			relationships: new Map([['b.md', relationships({ upstream: ['a.md'] })]]),
			canvas: {
				path: '',
				cards: [
					{ path: 'a.md', kind: 'file', x: 400, y: 400, width: 300, height: 220 },
					{ path: 'b.md', kind: 'file', x: 400, y: 100, width: 300, height: 220 }
				],
				edges: []
			}
		});

		assert.deepStrictEqual(model.edges, [
			{ from: 'a.md', from_anchor: 'north', to: 'b.md', to_anchor: 'south' }
		]);
	});

	test('a line takes the sides that face each other by where one card lies from the other, not by how far apart their centres are', () => {
		const card = (x: number, y: number, width = 300, height = 220): IBaseHalfCanvasBounds => ({ x, y, width, height });
		const sides = (from: IBaseHalfCanvasBounds, to: IBaseHalfCanvasBounds) => { const line = baseHalfCanvasLineSides(from, to); return `${line.from_anchor}>${line.to_anchor}`; };
		const from = card(0, 0);
		assert.deepStrictEqual({
			// One column to the right, level, far above, and far below: always sideways.
			besideLevel: sides(from, card(420, 0)),
			besideFarAbove: sides(from, card(420, -1400)),
			besideFarBelow: sides(from, card(420, 1960)),
			// The other card on the left.
			leftFarBelow: sides(from, card(-420, 900)),
			// One above the other.
			below: sides(from, card(0, 280)),
			belowAndAside: sides(from, card(250, 280)),
			above: sides(from, card(100, -400)),
			// Beside, but nearer than two cards of the plain grid stand side by side.
			nearBesideBelow: sides(from, card(320, 280)),
			nearBesideLevel: sides(from, card(310, 100)),
			gridNeighbour: sides(from, card(340, 0)),
			gridDiagonal: sides(from, card(340, 280)),
			// Lying over each other: the centres decide, as before.
			overSideways: sides(from, card(200, 50)),
			overDownwards: sides(from, card(50, 150)),
			overUpwards: sides(from, card(50, -150))
		}, {
			besideLevel: 'east>west',
			besideFarAbove: 'east>west',
			besideFarBelow: 'east>west',
			leftFarBelow: 'west>east',
			below: 'south>north',
			belowAndAside: 'south>north',
			above: 'north>south',
			nearBesideBelow: 'south>north',
			nearBesideLevel: 'east>west',
			gridNeighbour: 'east>west',
			gridDiagonal: 'east>west',
			overSideways: 'east>west',
			overDownwards: 'south>north',
			overUpwards: 'north>south'
		});
	});

	test('remembered sides are drawn while they face each other, the line\'s own sides when they do not, and again when the cards are back', () => {
		const card = (x: number, y: number): IBaseHalfCanvasBounds => ({ x, y, width: 300, height: 220 });
		const remembered = { from_anchor: 'south', to_anchor: 'north' } as const;
		const from = card(0, 0);
		const drawn = (to: IBaseHalfCanvasBounds) => { const line = baseHalfCanvasDrawnLineSides(from, to, remembered); return `${line.from_anchor}>${line.to_anchor}`; };
		assert.deepStrictEqual({
			below: [baseHalfCanvasLineSidesFace(from, card(0, 280), remembered), drawn(card(0, 280))],
			// Below and one column aside: the sides still face, and stay as the user drew them.
			belowAside: [baseHalfCanvasLineSidesFace(from, card(420, 280), remembered), drawn(card(420, 280))],
			// Moved up beside the card: the bottom side faces away.
			beside: [baseHalfCanvasLineSidesFace(from, card(420, 0), remembered), drawn(card(420, 0))],
			above: [baseHalfCanvasLineSidesFace(from, card(0, -400), remembered), drawn(card(0, -400))],
			backBelow: drawn(card(0, 280)),
			// Without a row the line takes its own sides.
			noRow: baseHalfCanvasDrawnLineSides(from, card(420, 280))
		}, {
			below: [true, 'south>north'],
			belowAside: [true, 'south>north'],
			beside: [false, 'east>west'],
			above: [false, 'north>south'],
			backBelow: 'south>north',
			noRow: { from_anchor: 'east', to_anchor: 'west' }
		});
	});

	test('the curve of a line stays between two sides that face each other, and reaches around for an end that lies behind', () => {
		const curve = (from: { x: number; y: number }, fromAnchor: 'north' | 'east' | 'south' | 'west', to: { x: number; y: number }, toAnchor: 'north' | 'east' | 'south' | 'west') =>
			baseHalfCanvasEdgeCurve(from, fromAnchor, to, toAnchor).slice(1, 3).map(point => `${point.x},${point.y}`).join(' ');
		assert.deepStrictEqual({
			// Two columns one wide gap apart: both ends reach to the middle of the gap, however far down the other card is.
			column: curve({ x: 300, y: 110 }, 'east', { x: 420, y: 110 }, 'west'),
			columnFarBelow: curve({ x: 300, y: 110 }, 'east', { x: 420, y: 2070 }, 'west'),
			// A long way: half of it each.
			far: curve({ x: 300, y: 110 }, 'east', { x: 1300, y: 600 }, 'west'),
			// The gap of the plain grid: at least 24, and both ends stay inside the gap.
			gridGap: curve({ x: 300, y: 110 }, 'east', { x: 340, y: 390 }, 'west'),
			// Nearer than that: never past the other end.
			tight: curve({ x: 300, y: 110 }, 'east', { x: 310, y: 210 }, 'west'),
			downwards: curve({ x: 150, y: 220 }, 'south', { x: 400, y: 500 }, 'north'),
			// An end drawn to a point that lies behind its side reaches around, as before.
			behind: curve({ x: 300, y: 110 }, 'east', { x: 100, y: 400 }, 'west')
		}, {
			column: '360,110 360,110',
			columnFarBelow: '360,110 360,2070',
			far: '800,110 800,600',
			gridGap: '324,110 316,390',
			tight: '310,110 300,210',
			downwards: '150,360 400,360',
			behind: '520,110 -120,400'
		});
	});

	test('a card that appears beside the card it follows: one wide gap to its right, level with it, below the cards that follow it already, and further down past what is in the way', () => {
		const card = (x: number, y: number, width = 300, height = 220): IBaseHalfCanvasBounds => ({ x, y, width, height });
		const size = { width: 300, height: 220 };
		const leader = card(100, 50);
		const first = card(520, 50);
		const second = card(520, 330);
		assert.deepStrictEqual({
			first: baseHalfCanvasPlaceBeside(leader, size, [], [leader]),
			second: baseHalfCanvasPlaceBeside(leader, size, [first], [leader, first]),
			third: baseHalfCanvasPlaceBeside(leader, size, [first, second], [leader, first, second]),
			// A card that follows it but stands elsewhere does not count: only the ones in that column.
			followerElsewhere: baseHalfCanvasPlaceBeside(leader, size, [card(-400, 900)], [leader, card(-400, 900)]),
			// Something else in that column, level with the card: the first open place going down.
			inTheWay: baseHalfCanvasPlaceBeside(leader, size, [], [leader, card(560, 0, 200, 150)]),
			// Room between two cards that is too low for the card is passed, and room that holds it is taken.
			passesNarrowRoom: baseHalfCanvasPlaceBeside(leader, size, [], [leader, card(520, 50), card(520, 430)]),
			takesRoom: baseHalfCanvasPlaceBeside(leader, size, [], [leader, card(520, 50), card(520, 700)]),
			// The size of the card it follows decides the column, and a wider card is as far from it.
			wideLeader: baseHalfCanvasPlaceBeside(card(0, 0, 533, 300), { width: 248, height: 188 }, [], [card(0, 0, 533, 300)])
		}, {
			first: { x: 520, y: 50 },
			second: { x: 520, y: 330 },
			third: { x: 520, y: 610 },
			followerElsewhere: { x: 520, y: 50 },
			inTheWay: { x: 520, y: 210 },
			passesNarrowRoom: { x: 520, y: 710 },
			takesRoom: { x: 520, y: 330 },
			wideLeader: { x: 653, y: 0 }
		});
	});

	test('a map grows as a tree, whether its notes come one by one, all at once, or in any order of names', () => {
		// The mind map of the launch film: a root, four notes after it, two after each of those.
		const follows = new Map<string, string[]>([
			['anatomy.md', ['black-holes.md']], ['how-they-end.md', ['black-holes.md']], ['how-they-form.md', ['black-holes.md']], ['how-we-detect-them.md', ['black-holes.md']],
			['event-horizon.md', ['anatomy.md']], ['singularity.md', ['anatomy.md']],
			['evaporation.md', ['how-they-end.md']], ['hawking-radiation.md', ['how-they-end.md']],
			['stellar-collapse.md', ['how-they-form.md']], ['supermassive-growth.md', ['how-they-form.md']],
			['first-image.md', ['how-we-detect-them.md']], ['gravitational-waves.md', ['how-we-detect-them.md']]
		]);
		const size = { kind: 'file' as const, width: 300, height: 220 };
		const text = (rows: Iterable<IBaseHalfCanvasCard>) => [...rows].map(row => `${row.path.replace('.md', '')}@${row.x},${row.y}`).sort().join(' ');
		// One by one, as an agent writes them: each drawing places one card against the layout so far.
		const oneByOne = (order: readonly string[]): string => {
			const layout: IBaseHalfCanvasCard[] = [];
			for (const path of order) {
				layout.push(...baseHalfCanvasPlaceAppearing([{ path, ...size }], layout, { placed: new Map(layout.map(row => [row.path, row])), follows: other => follows.get(other) ?? [] }));
			}
			return text(layout);
		};
		const written = ['black-holes.md', 'anatomy.md', 'how-they-form.md', 'how-they-end.md', 'how-we-detect-them.md',
			'event-horizon.md', 'singularity.md', 'stellar-collapse.md', 'supermassive-growth.md', 'hawking-radiation.md', 'evaporation.md', 'first-image.md', 'gravitational-waves.md'];
		// All at once, in list order: the root is not the first name.
		const atOnce = text(baseHalfCanvasPlaceAppearing([...follows.keys(), 'black-holes.md'].sort().map(path => ({ path, ...size })), [], { placed: new Map(), follows: other => follows.get(other) ?? [] }));
		assert.deepStrictEqual({ oneByOne: oneByOne(written), atOnce }, {
			// Three columns one wide gap apart, from the middle of the canvas, where a first card goes. The
			// second column follows the order of writing, and the third the order of the cards its cards follow.
			oneByOne: [
				'anatomy@1470,690', 'black-holes@1050,690',
				'evaporation@1890,2090', 'event-horizon@1890,690', 'first-image@1890,2370', 'gravitational-waves@1890,2650',
				'hawking-radiation@1890,1810', 'how-they-end@1470,1250', 'how-they-form@1470,970', 'how-we-detect-them@1470,1530',
				'singularity@1890,970', 'stellar-collapse@1890,1250', 'supermassive-growth@1890,1530'
			].join(' '),
			// The same three columns, each in list order and in the order of the cards its cards follow: no line crosses another.
			atOnce: [
				'anatomy@790,410', 'black-holes@370,410',
				'evaporation@1210,970', 'event-horizon@1210,410', 'first-image@1210,2090', 'gravitational-waves@1210,2370',
				'hawking-radiation@1210,1250', 'how-they-end@790,690', 'how-they-form@790,970', 'how-we-detect-them@790,1250',
				'singularity@1210,690', 'stellar-collapse@1210,1530', 'supermassive-growth@1210,1810'
			].join(' ')
		});
	});

	test('places the cards that appear together: beside the rightmost card each follows, a tree at a time, and a circle from its first card', () => {
		const size = { kind: 'file' as const, width: 300, height: 220 };
		const place = (paths: readonly string[], taken: readonly IBaseHalfCanvasCard[], follows: Record<string, string[]>) =>
			baseHalfCanvasPlaceAppearing(paths.map(path => ({ path, ...size })), taken, { placed: new Map(taken.map(row => [row.path, row])), follows: path => follows[path] ?? [] })
				.map(row => `${row.path}@${row.x},${row.y}${row.auto ? '' : ' user'}`);
		const row = (path: string, x: number, y: number): IBaseHalfCanvasCard => ({ path, kind: 'file', x, y, width: 300, height: 220 });
		assert.deepStrictEqual({
			// A card that follows two cards stands beside the one further right, and beside the upper of two as far right.
			rightmost: place(['new'], [row('left', 0, 0), row('right', 420, 300)], { new: ['left', 'right'] }),
			uppermost: place(['new'], [row('low', 420, 600), row('high', 420, 0)], { new: ['low', 'high'] }),
			// A card that follows nothing of the canvas goes to the end of the canvas, as before, and so does one whose only upstream is elsewhere.
			noUpstream: place(['new', 'other'], [row('a', 0, 0), row('b', 340, 0)], { other: ['docs/far.md'] }),
			// Two trees and a single that appear together: each tree is placed whole before the next card.
			twoTrees: place(['a', 'a1', 'b', 'b1', 'single'], [], { a1: ['a'], b1: ['b'] }),
			// A card that follows a card which appears after it in list order waits for it.
			childFirst: place(['a-child', 'z-parent'], [row('there', 0, 0)], { 'a-child': ['z-parent'] }),
			// Two cards that follow each other: the first in list order is placed first, the other beside it.
			circle: place(['one', 'two'], [], { one: ['two'], two: ['one'] }),
			// A card names itself: that entry is passed over.
			itself: place(['self'], [row('a', 0, 0)], { self: ['self'] })
		}, {
			rightmost: ['new@840,300'],
			uppermost: ['new@840,0'],
			noUpstream: ['new@680,0', 'other@1020,0'],
			twoTrees: ['a@370,690', 'a1@790,690', 'b@1130,690', 'b1@1550,690', 'single@370,970'],
			childFirst: ['a-child@760,0', 'z-parent@340,0'],
			circle: ['one@880,690', 'two@1300,690'],
			itself: ['self@340,0']
		});
	});

	test('a card that appears is placed by the list its file holds, and by the reference index\'s when none was read for it', () => {
		const root = folder('/workspace', [file('/workspace/a.md'), file('/workspace/b.md'), file('/workspace/c.md')]);
		const canvas = { path: '', cards: [{ path: 'a.md', kind: 'file' as const, x: 0, y: 0, width: 300, height: 220 }], edges: [] };
		const places = (model: ReturnType<typeof baseHalfCanvasModelFromStat>) => model.items.map(item => `${item.path}@${item.card?.x},${item.card?.y}${item.card?.auto ? ' chosen' : ''}`);
		assert.deepStrictEqual({
			// The index is still building: no relationships, and no lines, but the list read for the drawing places the card.
			read: places(baseHalfCanvasModelFromStat(root, { rootLevel: true, canvas, appearingUpstream: new Map([['b.md', ['a.md']], ['c.md', ['b.md']]]) })),
			indexed: places(baseHalfCanvasModelFromStat(root, { rootLevel: true, canvas, relationships: new Map([['b.md', relationships({ upstream: ['a.md'] })]]) })),
			neither: places(baseHalfCanvasModelFromStat(root, { rootLevel: true, canvas }))
		}, {
			read: ['a.md@0,0', 'b.md@420,0 chosen', 'c.md@840,0 chosen'],
			indexed: ['a.md@0,0', 'b.md@420,0 chosen', 'c.md@760,0 chosen'],
			neither: ['a.md@0,0', 'b.md@340,0 chosen', 'c.md@680,0 chosen']
		});
	});

	test('computes card bounds from saved geometry or the stable grid fallback', () => {
		const root = folder('/workspace', [
			file('/workspace/a.md'),
			file('/workspace/b.md')
		]);
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				cards: [{ path: 'a.md', kind: 'file', x: 12, y: 24, width: 280, height: 160 }],
				edges: []
			}
		});

		assert.deepStrictEqual(baseHalfCanvasItemBounds(model.items[0], 0, model.items.length), { x: 12, y: 24, width: 280, height: 160 });
		// b.md has no row: it appears beside the last card and keeps the size of a new card.
		assert.deepStrictEqual(baseHalfCanvasItemBounds(model.items[1], 1, model.items.length), { x: 352, y: 24, width: 300, height: 220 });
	});

	/** The rows a first drawing of these files writes: the plain grid, as chosen rows. */
	function firstDrawing(names: readonly string[]) {
		return baseHalfCanvasModelFromStat(folder('/workspace', names.map(name => file(`/workspace/${name}`))), { rootLevel: true });
	}

	function place(card: { readonly x: number; readonly y: number } | undefined): [number, number] | undefined {
		return card ? [card.x, card.y] : undefined;
	}

	test('the first drawing of a folder is the plain grid, and every card gets a chosen row', () => {
		const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(name => `${name}.md`);
		const model = firstDrawing(names);

		assert.deepStrictEqual({
			drawn: model.items.map(item => place(item.card)),
			rows: model.appeared.map(card => [card.path, card.width, card.height, card.auto])
		}, {
			drawn: names.map((_, index) => place(baseHalfCanvasPosition(index, names.length))),
			rows: names.map(name => [name, 300, 220, true])
		});
	});

	test('a card that appears goes to the end of the canvas, and no row that is there changes', () => {
		const twelve = Array.from({ length: 12 }, (_, index) => `${String.fromCharCode(98 + index)}.md`);
		const ten = twelve.slice(0, 10);
		const rowsOf = (names: readonly string[]) => [...firstDrawing(names).appeared];
		const after = (rows: readonly IBaseHalfCanvasCard[], names: readonly string[]) => baseHalfCanvasModelFromStat(
			folder('/workspace', names.map(name => file(`/workspace/${name}`))),
			{ rootLevel: true, canvas: { path: '', cards: rows, edges: [] } }
		);
		const added = (rows: readonly IBaseHalfCanvasCard[], names: readonly string[], ...more: string[]) => after(rows, [...names, ...more]).appeared.map(card => [card.path, card.x, card.y]);
		const dragged = rowsOf(twelve).map((card, index) => index === 0 ? { ...card, x: card.x - 100, y: card.y - 37, auto: undefined } : card);
		const kept = after(rowsOf(twelve), [...twelve, 'a.md']);

		assert.deepStrictEqual({
			// The last row has room. A name that sorts first is not sorted in.
			besideTheLast: added(rowsOf(twelve), twelve, 'a.md'),
			rowsUntouched: kept.items.filter(item => item.path !== 'a.md').map(item => item.card),
			// The same after the user moved the first card a little: the row goes on.
			afterADrag: added(dragged, twelve, 'a.md'),
			// The last row is full: a new row starts under the first column.
			newRow: added(rowsOf(ten), ten, 'a.md'),
			// Several at once follow each other in list order.
			together: added(rowsOf(ten), ten, 'x.md', 'a.md', 'y.md', 'z1.md', 'z2.md', 'z3.md', 'z4.md'),
			// An empty stretch between the user's cards stays empty.
			gapKept: added([
				{ path: 'b.md', kind: 'file', x: 0, y: 0, width: 300, height: 220 },
				{ path: 'c.md', kind: 'file', x: 1360, y: 0, width: 300, height: 220 }
			], ['b.md', 'c.md'], 'd.md'),
			// The user's cards are wider than five cells: the rows of new cards are that wide.
			wide: added([
				{ path: 'b.md', kind: 'file', x: 0, y: 0, width: 300, height: 220 },
				{ path: 'c.md', kind: 'file', x: 2040, y: 0, width: 300, height: 220 },
				{ path: 'd.md', kind: 'file', x: 0, y: 280, width: 300, height: 220 }
			], ['b.md', 'c.md', 'd.md'], 'e.md', 'f.md', 'g.md', 'h.md', 'i.md', 'j.md', 'k.md')
		}, {
			besideTheLast: [['a.md', 1050, 970]],
			rowsUntouched: rowsOf(twelve),
			afterADrag: [['a.md', 1050, 970]],
			newRow: [['a.md', 370, 1110]],
			together: [['a.md', 370, 1110], ['x.md', 710, 1110], ['y.md', 1050, 1110], ['z1.md', 1390, 1110], ['z2.md', 1730, 1110], ['z3.md', 370, 1390], ['z4.md', 710, 1390]],
			gapKept: [['d.md', 0, 280]],
			wide: [['e.md', 340, 280], ['f.md', 680, 280], ['g.md', 1020, 280], ['h.md', 1360, 280], ['i.md', 1700, 280], ['j.md', 2040, 280], ['k.md', 0, 560]]
		});
	});

	test('a draft is an item of its folder with a stat made from its path, marked as a draft, and drawn with the ratio of its kind while its shape is not known', () => {
		const shots = folder('/workspace/shots', [file('/workspace/shots/brief.md'), file('/workspace/shots/hero.png')]);
		const withDrafts = baseHalfCanvasFolderWithDrafts(shots, [
			{ resource: URI.file('/workspace/shots/video.mp4'), name: 'video.mp4' },
			{ resource: URI.file('/workspace/shots/image.png'), name: 'image.png' },
			{ resource: URI.file('/workspace/shots/audio.mp3'), name: 'audio.mp3' },
			// An item that has the name is no draft.
			{ resource: URI.file('/workspace/shots/HERO.png'), name: 'HERO.png' }
		]);
		const model = baseHalfCanvasModelFromStat(withDrafts, {
			rootLevel: false,
			folderRelativePath: 'shots',
			generationCards: new Map([
				['shots/video.mp4', { kind: 'video', draft: true }],
				['shots/image.png', { kind: 'image', draft: true }],
				['shots/audio.mp3', { kind: 'audio', draft: true }],
				['shots/hero.png', { kind: 'image', draft: false }]
			])
		});
		assert.deepStrictEqual(model.items.map(item => [item.path, item.stat.isFile, item.generation, item.card?.width, item.card?.height]), [
			// A sound has no picture: its draft has the size of a file card (D78).
			['shots/audio.mp3', true, { kind: 'audio', draft: true }, 300, 220],
			['shots/brief.md', true, undefined, 300, 220],
			['shots/hero.png', true, { kind: 'image', draft: false }, 300, 300],
			['shots/image.png', true, { kind: 'image', draft: true }, 300, 300],
			['shots/video.mp4', true, { kind: 'video', draft: true }, 533, 300]
		]);
	});

	test('a draft keeps its preview until it gets its file, which is read anew', () => {
		const draft = { path: 'video.mp4', name: 'video.mp4', kind: 'file' as const, stat: baseHalfCanvasDraftStat(URI.file('/workspace/video.mp4'), 'video.mp4'), generation: { kind: 'video' as const, draft: true } };
		const drawnAgain = { ...draft, stat: baseHalfCanvasDraftStat(URI.file('/workspace/video.mp4'), 'video.mp4') };
		const withFile = { ...draft, stat: file('/workspace/video.mp4'), generation: { kind: 'video' as const, draft: false } };
		assert.deepStrictEqual([
			baseHalfCanvasItemsSharePreviewVersion(draft, drawnAgain),
			baseHalfCanvasItemsSharePreviewVersion(draft, withFile)
		], [true, false]);
	});

	test('a card that is larger than a cell keeps the next cards clear of it', () => {
		const root = folder('/workspace', ['a.mp4', 'b.md', 'c.md', 'd.md'].map(name => file(`/workspace/${name}`)));
		// A video of 3:1 is drawn at 900 × 300.
		const model = baseHalfCanvasModelFromStat(root, { rootLevel: true, pictureRatios: new Map([['a.mp4', 3]]) });

		assert.deepStrictEqual(model.appeared.map(card => [card.path, card.x, card.y, card.width, card.height]), [
			['a.mp4', 540, 690, 900, 300],
			// Beside it, 40 beyond its right edge.
			['b.md', 1480, 690, 300, 220],
			// The row of four cells is full: a new row, 60 below the lowest edge.
			['c.md', 540, 1050, 300, 220],
			['d.md', 880, 1050, 300, 220]
		]);
	});

	test('the card of an image or a video has its picture\'s shape: a short side of 300, and a long side of at most three times that', () => {
		assert.deepStrictEqual([16 / 9, 9 / 16, 1, 3 / 4, 4, 1 / 4, Number.NaN, 0].map(ratio => baseHalfCanvasPictureCardSize(ratio)), [
			{ width: 533, height: 300 },
			{ width: 300, height: 533 },
			{ width: 300, height: 300 },
			{ width: 300, height: 400 },
			{ width: 900, height: 300 },
			{ width: 300, height: 900 },
			{ width: 300, height: 300 },
			{ width: 300, height: 300 }
		]);
	});

	test('only the cards of an image, a video, a sound, a PDF, and a book keep their shape; every other card resizes', () => {
		const item = (path: string, kind: 'file' | 'folder' = 'file', generation?: { readonly kind: 'image' | 'video' | 'audio'; readonly draft: boolean }) => ({ kind, stat: { resource: URI.file(`/workspace/${path}`) }, ...(generation ? { generation } : {}) });
		assert.deepStrictEqual(
			[item('note.md'), item('code.ts'), item('paper.pdf'), item('book.EPUB'), item('data.bin'), item('shots', 'folder'), item('shelf.pdf', 'folder'), item('still.PNG'), item('take.mov'), item('take.mkv'), item('voice.wav'), item('video.mp4', 'file', { kind: 'video', draft: true }), item('audio.mp3', 'file', { kind: 'audio', draft: true })]
				.map(entry => [baseHalfCanvasCardResizes(entry), baseHalfCanvasPictureKind(entry), baseHalfCanvasShowsDocument(entry)]),
			[[true, undefined, false], [true, undefined, false], [false, undefined, true], [false, undefined, true], [true, undefined, false], [true, undefined, false], [true, undefined, false], [false, 'image', false], [false, 'video', false], [false, 'video', false], [false, undefined, false], [false, 'video', false], [false, undefined, false]]
		);
		// A sound's card keeps the size of a file card, whatever ratio is asked (D78).
		assert.deepStrictEqual([baseHalfCanvasGenerationCardSize('audio', 16 / 9), baseHalfCanvasGenerationCardSize('video')], [{ width: 300, height: 220 }, { width: 533, height: 300 }]);
	});

	test('the card of a PDF or a book is 300 × 400, and where it is as large as the room at its corner allows', () => {
		const item = (path: string) => ({ kind: 'file' as const, stat: { resource: URI.file(`/workspace/${path}`) } });
		const root = folder('/workspace', ['below.md', 'old.pdf', 'roomy.epub', 'new.mobi'].map(name => file(`/workspace/${name}`)));
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				cards: [
					// The plain grid of an earlier rule: a PDF with a note 60 below it.
					{ path: 'old.pdf', kind: 'file', x: 100, y: 50, width: 300, height: 220, auto: true },
					{ path: 'below.md', kind: 'file', x: 100, y: 330, width: 300, height: 220 },
					// A book with nothing near: it takes its full shape.
					{ path: 'roomy.epub', kind: 'file', x: 1000, y: 50, width: 300, height: 220, auto: true }
				],
				edges: []
			},
			// The renderer gives every document the ratio of its card.
			pictureRatios: new Map([['old.pdf', BASEHALF_CANVAS_DOCUMENT_CARD_RATIO], ['roomy.epub', BASEHALF_CANVAS_DOCUMENT_CARD_RATIO], ['new.mobi', BASEHALF_CANVAS_DOCUMENT_CARD_RATIO]])
		});
		const size = (path: string) => {
			const card = model.items.find(candidate => candidate.path === path)?.card;
			return card && { width: card.width, height: card.height };
		};
		assert.deepStrictEqual({
			newCard: baseHalfCanvasNewCardSize(item('paper.pdf')),
			old: size('old.pdf'),
			roomy: size('roomy.epub'),
			appeared: size('new.mobi')
		}, {
			newCard: { width: 300, height: 400 },
			old: { width: 165, height: 220 },
			roomy: { width: 300, height: 400 },
			appeared: { width: 300, height: 400 }
		});
	});

	test('the card of a world is 400 by 300, keeps its shape, and where it is as large as the room at its corner allows', () => {
		const item = (path: string, kind: 'file' | 'folder' = 'file') => ({ kind, stat: { resource: URI.file(`/workspace/${path}`) } });
		// A world file is one by the end of its name: its extension alone is a code file's.
		assert.deepStrictEqual(
			[item('enclosure.world.json'), item('Lid.WORLD.JSON'), item('world.json'), item('enclosure.json'), item('parts.world.json', 'folder'), item('paper.pdf')]
				.map(entry => [baseHalfCanvasShowsWorld(entry), baseHalfCanvasCardResizes(entry), baseHalfCanvasKindCardRatio(entry), baseHalfCanvasNewCardSize(entry)]),
			[
				[true, false, 4 / 3, { width: 400, height: 300 }],
				[true, false, 4 / 3, { width: 400, height: 300 }],
				[false, true, undefined, { width: 300, height: 220 }],
				[false, true, undefined, { width: 300, height: 220 }],
				[false, true, undefined, { width: 248, height: 188 }],
				[false, false, BASEHALF_CANVAS_DOCUMENT_CARD_RATIO, { width: 300, height: 400 }]
			]
		);
		// The card of a board has the shape of a world's card, and a board file is one by the end of its name too.
		assert.deepStrictEqual(
			[item('main.board.json'), item('Main.BOARD.JSON'), item('board.json'), item('main.board.json', 'folder'), item('enclosure.world.json')]
				.map(entry => [baseHalfCanvasShowsBoard(entry), baseHalfCanvasShowsWorld(entry), baseHalfCanvasCardResizes(entry), baseHalfCanvasKindCardRatio(entry), baseHalfCanvasNewCardSize(entry)]),
			[
				[true, false, false, 4 / 3, { width: 400, height: 300 }],
				[true, false, false, 4 / 3, { width: 400, height: 300 }],
				[false, false, true, undefined, { width: 300, height: 220 }],
				[false, false, true, undefined, { width: 248, height: 188 }],
				[false, true, false, 4 / 3, { width: 400, height: 300 }]
			]
		);
		// A world is no picture to measure, and no document.
		assert.deepStrictEqual([baseHalfCanvasPictureKind(item('enclosure.world.json')), baseHalfCanvasShowsDocument(item('enclosure.world.json'))], [undefined, false]);

		const root = folder('/workspace', ['below.md', 'old.world.json', 'roomy.world.json', 'new.world.json'].map(name => file(`/workspace/${name}`)));
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				cards: [
					// The row of a file card, as the file had before it was a world's: a note 60 below it.
					{ path: 'old.world.json', kind: 'file', x: 100, y: 50, width: 300, height: 220, auto: true },
					{ path: 'below.md', kind: 'file', x: 100, y: 330, width: 300, height: 220 },
					// A world with nothing near: it takes its full shape.
					{ path: 'roomy.world.json', kind: 'file', x: 1000, y: 50, width: 300, height: 220, auto: true }
				],
				edges: []
			},
			// The renderer gives every world the ratio of its card.
			pictureRatios: new Map(['old.world.json', 'roomy.world.json', 'new.world.json'].map(path => [path, baseHalfCanvasKindCardRatio(item(path))!]))
		});
		const size = (path: string) => {
			const card = model.items.find(candidate => candidate.path === path)?.card;
			return card && { width: card.width, height: card.height };
		};
		assert.deepStrictEqual({ old: size('old.world.json'), roomy: size('roomy.world.json'), appeared: size('new.world.json') }, {
			old: { width: 293, height: 220 },
			roomy: { width: 400, height: 300 },
			appeared: { width: 400, height: 300 }
		});
	});

	test('the card of a picture has its picture\'s shape where it is, as large as the room at its corner allows up to the full shape', () => {
		const names = ['base.md', 'below.md', 'beside.md', 'close.png', 'grown.mp4', 'large.mp4', 'lonely.png', 'narrow.png', 'note.md', 'shot.mp4', 'squeezed.mp4', 'stacked.png', 'still.png', 'tall.png', 'three-four.png', 'under.md', 'wall.md'];
		const root = folder('/workspace', names.map(name => file(`/workspace/${name}`)));
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				cards: [
					// A grid of an earlier rule: a note right of the video, an image below it.
					{ path: 'shot.mp4', kind: 'file', x: 100, y: 50, width: 300, height: 220, auto: true },
					{ path: 'note.md', kind: 'file', x: 440, y: 50, width: 300, height: 220 },
					{ path: 'still.png', kind: 'file', x: 100, y: 330, width: 300, height: 220 },
					// Larger than the full shape.
					{ path: 'large.mp4', kind: 'file', x: 1000, y: 50, width: 720, height: 405 },
					// Of its picture's ratio, with a note 40 to its right, and with nothing near.
					{ path: 'squeezed.mp4', kind: 'file', x: 1000, y: 1000, width: 300, height: 169 },
					{ path: 'wall.md', kind: 'file', x: 1340, y: 1000, width: 300, height: 220 },
					{ path: 'grown.mp4', kind: 'file', x: 5000, y: 50, width: 300, height: 169 },
					{ path: 'lonely.png', kind: 'file', x: 2000, y: 2000, width: 300, height: 220 },
					// Put by hand 20 from a note, and laid over a note.
					{ path: 'close.png', kind: 'file', x: 3000, y: 50, width: 300, height: 220 },
					{ path: 'beside.md', kind: 'file', x: 3320, y: 50, width: 300, height: 220 },
					{ path: 'stacked.png', kind: 'file', x: 3000, y: 2100, width: 300, height: 220 },
					{ path: 'under.md', kind: 'file', x: 3100, y: 2200, width: 300, height: 220 },
					// Tall pictures in cells of the grid with a note below each.
					{ path: 'narrow.png', kind: 'file', x: 6000, y: 50, width: 300, height: 220 },
					{ path: 'below.md', kind: 'file', x: 6000, y: 330, width: 300, height: 220 },
					{ path: 'three-four.png', kind: 'file', x: 7000, y: 50, width: 300, height: 220 },
					{ path: 'base.md', kind: 'file', x: 7000, y: 330, width: 300, height: 220 }
				],
				edges: []
			},
			pictureRatios: new Map([
				['shot.mp4', 16 / 9], ['still.png', 3 / 4], ['large.mp4', 16 / 9], ['squeezed.mp4', 16 / 9], ['grown.mp4', 16 / 9],
				['lonely.png', 9 / 16], ['close.png', 16 / 9], ['stacked.png', 1], ['tall.png', 9 / 16], ['narrow.png', 9 / 16], ['three-four.png', 3 / 4]
			])
		});
		assert.deepStrictEqual({
			cards: model.items.map(entry => [entry.path, entry.card?.x, entry.card?.y, entry.card?.width, entry.card?.height]),
			reshaped: model.reshaped.map(card => [card.path, card.width, card.height, card.auto === true])
		}, {
			cards: [
				['base.md', 7000, 330, 300, 220],
				['below.md', 6000, 330, 300, 220],
				['beside.md', 3320, 50, 300, 220],
				// 20 from the note: no closer than that.
				['close.png', 3000, 50, 300, 169],
				// Room has come free: it grows.
				['grown.mp4', 5000, 50, 533, 300],
				['large.mp4', 1000, 50, 533, 300],
				// Nothing near it: the full shape.
				['lonely.png', 2000, 2000, 300, 533],
				// 124 × 220 would have its shape: it is as wide as a card can be at least, the image fitted inside.
				['narrow.png', 6000, 50, 140, 220],
				['note.md', 440, 50, 300, 220],
				// The note 40 to its right: as wide as the room there, and as high as 16:9 makes it.
				['shot.mp4', 100, 50, 300, 169],
				['squeezed.mp4', 1000, 1000, 300, 169],
				// Over a note already: its picture inside it, no further over the note.
				['stacked.png', 3000, 2100, 220, 220],
				// Nothing below it: the full shape, down to 400.
				['still.png', 100, 330, 300, 400],
				// A card that appears has its full shape at the end of the canvas, beside the last card.
				['tall.png', 3440, 2200, 300, 533],
				// As high as the note below it allows.
				['three-four.png', 7000, 50, 165, 220],
				['under.md', 3100, 2200, 300, 220],
				['wall.md', 1340, 1000, 300, 220]
			],
			// Each keeps its place and whether BaseHalf chose it.
			reshaped: [
				['close.png', 300, 169, false], ['grown.mp4', 533, 300, false], ['large.mp4', 533, 300, false], ['lonely.png', 300, 533, false],
				['narrow.png', 140, 220, false], ['shot.mp4', 300, 169, true], ['stacked.png', 220, 220, false], ['still.png', 300, 400, false],
				['three-four.png', 165, 220, false]
			]
		});
	});

	test('a group dropped at a point keeps its block, and a card whose slot is taken goes beside it', () => {
		const size = { width: 300, height: 220 };
		const origin = { x: 100, y: 200 };

		assert.deepStrictEqual({
			open: baseHalfCanvasTransferPlaces(origin, Array.from({ length: 5 }, () => size), []),
			// The first slot is taken. The other four stay, and the first card goes above the block.
			firstTaken: baseHalfCanvasTransferPlaces(origin, Array.from({ length: 5 }, () => size), [{ ...origin, ...size }])
		}, {
			open: [{ x: 100, y: 200 }, { x: 440, y: 200 }, { x: 780, y: 200 }, { x: 100, y: 480 }, { x: 440, y: 480 }],
			firstTaken: [{ x: 100, y: -80 }, { x: 440, y: 200 }, { x: 780, y: 200 }, { x: 100, y: 480 }, { x: 440, y: 480 }]
		});
	});

	test('when nothing near a point is open, the card goes to the end of the canvas', () => {
		const size = { width: 300, height: 220 };
		const taken = [{ x: 0, y: 0, ...size }, { x: 340, y: 0, ...size }];
		// The visible part holds one card and it is taken.
		const viewport = { x: 0, y: 0, width: 300, height: 220 };

		assert.deepStrictEqual({
			place: baseHalfCanvasOpenPosition({ x: 0, y: 0 }, size, taken, viewport),
			end: baseHalfCanvasEndPlace(taken, size, baseHalfCanvasRowSpan(taken, 1))
		}, {
			place: { x: 680, y: 0 },
			end: { x: 680, y: 0 }
		});
	});

	test('a place that waits for a write is kept and counts as taken, and a row is found whatever the spelling', () => {
		const root = folder('/workspace', ['a.md', 'b.md', 'c.md'].map(name => file(`/workspace/${name}`)));
		const waiting = { path: 'b.md', kind: 'file' as const, x: 340, y: 0, width: 300, height: 220, auto: true as const };
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: { path: '', cards: [{ path: 'A.md', kind: 'file', x: 0, y: 0, width: 300, height: 220 }], edges: [] },
			waiting: new Map([['b.md', waiting]]),
			pathKey: path => path.toLowerCase()
		});

		assert.deepStrictEqual({
			drawn: model.items.map(item => [item.path, ...place(item.card)!]),
			appeared: model.appeared.map(card => card.path),
			// The row of `A.md` is the row of `a.md`: it is neither new nor gone, and takes the new spelling.
			respelled: model.respelled
		}, {
			drawn: [['a.md', 0, 0], ['b.md', 340, 0], ['c.md', 680, 0]],
			appeared: ['b.md', 'c.md'],
			respelled: [{ from: 'A.md', to: 'a.md' }]
		});
	});

	test('an item appears only while a canvas has room, and takes the place at the end when a card goes', () => {
		const names = Array.from({ length: BASEHALF_CANVAS_CHILD_LIMIT + 20 }, (_, index) => `${String(index).padStart(3, '0')}.md`);
		const first = firstDrawing(names);
		const canvas = { path: '', cards: first.appeared, edges: [] };
		const again = (list: readonly string[]) => baseHalfCanvasModelFromStat(folder('/workspace', list.map(name => file(`/workspace/${name}`))), { rootLevel: true, canvas });
		const full = again([...names, '000a.md']);
		const oneGone = again(names.filter(name => name !== '005.md'));
		const last = first.appeared[first.appeared.length - 1];

		assert.deepStrictEqual({
			rows: first.appeared.length,
			held: first.truncated,
			noCardWhileFull: [full.items.length, full.appeared.length, full.items.some(item => item.path === '000a.md')],
			// The first file that had no card gets one, beside the last card. The row of the file that is gone still counts.
			afterOneWent: oneGone.appeared.map(card => [card.path, card.x - last.x, card.y - last.y])
		}, {
			rows: BASEHALF_CANVAS_CHILD_LIMIT,
			held: 20,
			noCardWhileFull: [BASEHALF_CANVAS_CHILD_LIMIT, 0, false],
			afterOneWent: [[`${BASEHALF_CANVAS_CHILD_LIMIT}.md`, 340, 0]]
		});
	});

	test('keeps saved card positions in unbounded canvas coordinates', () => {
		const root = folder('/workspace', [
			file('/workspace/a.md')
		]);
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			canvas: {
				path: '',
				cards: [{ path: 'a.md', kind: 'file', x: -120, y: -80, width: 280, height: 160 }],
				edges: []
			}
		});

		assert.deepStrictEqual(baseHalfCanvasItemBounds(model.items[0], 0, model.items.length), { x: -120, y: -80, width: 280, height: 160 });
	});

	test('computes anchor points and routed edge paths', () => {
		const bounds = { x: 10, y: 20, width: 200, height: 100 };

		assert.deepStrictEqual(baseHalfCanvasAnchorPoint(bounds, 'north'), { x: 110, y: 20 });
		assert.deepStrictEqual(baseHalfCanvasAnchorPoint(bounds, 'east'), { x: 210, y: 70 });
		assert.deepStrictEqual(baseHalfCanvasAnchorPoint(bounds, 'south'), { x: 110, y: 120 });
		assert.deepStrictEqual(baseHalfCanvasAnchorPoint(bounds, 'west'), { x: 10, y: 70 });
		assert.strictEqual(
			baseHalfCanvasEdgePath({ x: 210, y: 70 }, 'east', { x: 320, y: 70 }, 'west'),
			'M 210 70 C 265 70 265 70 320 70'
		);
	});

	test('lays out edge paths for visible endpoints', () => {
		const root = folder('/workspace', [
			file('/workspace/a.md'),
			file('/workspace/b.md')
		]);
		const model = baseHalfCanvasModelFromStat(root, {
			rootLevel: true,
			// The edge derives from b's upstream list; canvas.yaml supplies anchors.
			relationships: new Map([['b.md', relationships({ upstream: ['a.md'] })]]),
			canvas: {
				path: '',
				cards: [
					{ path: 'a.md', kind: 'file', x: 10, y: 20, width: 200, height: 100 },
					{ path: 'b.md', kind: 'file', x: 320, y: 20, width: 200, height: 100 }
				],
				edges: [
					{ from: 'a.md', from_anchor: 'east', to: 'b.md', to_anchor: 'west' }
				]
			}
		});

		assert.deepStrictEqual(baseHalfCanvasEdgeLayouts(model.edges, model.items), {
			dropped: 0,
			edges: [{
				edge: { from: 'a.md', from_anchor: 'east', to: 'b.md', to_anchor: 'west', remembered: { from_anchor: 'east', to_anchor: 'west' } },
				from: { x: 210, y: 70 },
				to: { x: 320, y: 70 },
				path: 'M 210 70 C 265 70 265 70 320 70'
			}]
		});
	});

	test('caps very large folders and reports how many canvas entries were held back', () => {
		const children = Array.from({ length: BASEHALF_CANVAS_CHILD_LIMIT + 2 }, (_, index) => file(`/workspace/${String(index).padStart(3, '0')}.md`));
		const root = folder('/workspace', children);

		const model = baseHalfCanvasModelFromStat(root, { rootLevel: true });

		assert.strictEqual(model.items.length, BASEHALF_CANVAS_CHILD_LIMIT);
		assert.strictEqual(model.truncated, 2);
	});

	function relationships(value: Partial<IBaseHalfCanvasItemRelationships>): IBaseHalfCanvasItemRelationships {
		return { upstream: [], downstream: [], issueCount: 0, ...value };
	}

	function folder(path: string, children: IFileStat[] = []): IFileStat {
		return stat(path, FileType.Directory, children);
	}

	function file(path: string): IFileStat {
		return stat(path, FileType.File);
	}

	function stat(path: string, type: FileType, children?: IFileStat[]): IFileStat {
		const resource = URI.file(path);
		return {
			resource,
			name: resource.path.split('/').pop() ?? '',
			isFile: type === FileType.File,
			isDirectory: type === FileType.Directory,
			isSymbolicLink: false,
			mtime: 0,
			ctime: 0,
			size: 0,
			children
		};
	}
});
