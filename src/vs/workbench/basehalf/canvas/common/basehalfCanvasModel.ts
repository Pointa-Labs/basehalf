/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { basename, extname } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { IFileStat } from '../../../../platform/files/common/files.js';
import { baseHalfRenderableContentKind } from '../../workspace/common/basehalfContentRendering.js';
import type { BaseHalfGenerationKind } from '../../generation/common/basehalfGenerationInfo.js';
import { BASEHALF_ITEM_RULES_WITHOUT_SETTINGS, baseHalfShownEntries, IBaseHalfItemRules } from '../../workspace/common/basehalfItemRules.js';
import { BASEHALF_BOARD_CARD_RATIO, isBaseHalfBoardResource } from '../../boards/common/basehalfBoards.js';
import { BASEHALF_WORLD_CARD_RATIO, isBaseHalfWorldResource } from '../../worlds/common/basehalfWorlds.js';

export const BASEHALF_CANVAS_CHILD_LIMIT = 300;
export const BASEHALF_CANVAS_DEFAULT_FILE_CARD_WIDTH = 300;
export const BASEHALF_CANVAS_DEFAULT_FILE_CARD_HEIGHT = 220;
export const BASEHALF_CANVAS_DEFAULT_FOLDER_CARD_WIDTH = 248;
export const BASEHALF_CANVAS_DEFAULT_FOLDER_CARD_HEIGHT = 188;
/**
 * The short side of the card of an image or a video, whose picture's ratio
 * gives the long side (canvas card placement, "The card of an image or a
 * video has its picture's shape").
 */
export const BASEHALF_CANVAS_PICTURE_CARD_SHORT_SIDE = 300;
/** The long side of such a card is at most this many times its short side: a longer picture is fitted inside. */
export const BASEHALF_CANVAS_PICTURE_CARD_MAX_RATIO = 3;
/** The ratio, width to height, of a picture that is not known yet, and of a draft whose settings choose none. */
export const BASEHALF_CANVAS_PICTURE_DEFAULT_RATIO: Readonly<Record<'image' | 'video', number>> = Object.freeze({ image: 1, video: 16 / 9 });
/**
 * The ratio of the card of a PDF or a book, a card of a picture whose shape is
 * always 3:4: its cover is drawn inside it (PDFs and books, "The card").
 */
export const BASEHALF_CANVAS_DOCUMENT_CARD_RATIO = 3 / 4;
export const BASEHALF_CANVAS_MIN_CARD_WIDTH = 140;
export const BASEHALF_CANVAS_MIN_CARD_HEIGHT = 48;
export const BASEHALF_CANVAS_DEFAULT_WIDTH = 2400;
export const BASEHALF_CANVAS_DEFAULT_HEIGHT = 1600;
export const BASEHALF_CANVAS_GRID_COLUMN_GAP = 40;
export const BASEHALF_CANVAS_GRID_ROW_GAP = 60;
/**
 * The wide gap: between the columns of a tidied group, where a connection and
 * its arrowhead are drawn, and between a card and the card that appears
 * beside it because it follows it (canvas card placement, "Beside the card it
 * follows").
 */
export const BASEHALF_CANVAS_WIDE_GAP = 120;
const BASEHALF_CANVAS_DEFAULT_PADDING = 96;
export type BaseHalfCanvasItemKind = 'file' | 'folder';
export type BaseHalfCanvasAnchor = 'north' | 'east' | 'south' | 'west';

export interface IBaseHalfCanvasSize {
	readonly width: number;
	readonly height: number;
}

export interface IBaseHalfCanvasCard {
	readonly path: string;
	readonly kind: BaseHalfCanvasItemKind;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
	/**
	 * BaseHalf chose this place and the user has not changed it since (canvas
	 * card placement). Only such a row gives way to the row that follows a
	 * moved item, and only such a row is removed when its item is gone.
	 */
	readonly auto?: true;
}

/**
 * The human-authored part of a node's `badge.yaml`: its one-line description
 * and the orphan flag. References are not badge metadata (D37); they live in
 * the downstream node's own upstream list.
 */
export interface IBaseHalfCanvasBadgeMetadata {
	readonly description?: string;
	readonly orphan?: boolean;
}

/**
 * A card's connections, derived from the reference index (D37). The canvas
 * never stores them.
 */
export interface IBaseHalfCanvasItemRelationships {
	/**
	 * Workspace-relative paths of the nodes this card's valid, non-dangling
	 * upstream entries name, in list order. An entry that names a sibling card
	 * is spelled exactly like that card's path, so edges can be derived by path.
	 */
	readonly upstream: readonly string[];
	/** Workspace-relative paths of the nodes whose upstream lists name this card. */
	readonly downstream: readonly string[];
	/** Warning rows of this card's Upstream list plus store-level issues. */
	readonly issueCount: number;
}

export interface IBaseHalfCanvasEdge {
	readonly from: string;
	readonly from_anchor: BaseHalfCanvasAnchor;
	readonly to: string;
	readonly to_anchor: BaseHalfCanvasAnchor;
}

/** The two sides of a line: where it leaves the upstream card and where it enters the downstream card. */
export type IBaseHalfCanvasLineSides = Pick<IBaseHalfCanvasEdge, 'from_anchor' | 'to_anchor'>;

/**
 * A connection as a canvas draws it: with the sides its line takes where the
 * cards are, and the sides the layout remembers for the pair when it has a row
 * (the line of a connection).
 */
export interface IBaseHalfCanvasDrawnEdge extends IBaseHalfCanvasEdge {
	readonly remembered?: IBaseHalfCanvasLineSides;
}

export interface IBaseHalfCanvasFile {
	readonly path: string;
	readonly size?: IBaseHalfCanvasSize;
	readonly cards: readonly IBaseHalfCanvasCard[];
	readonly edges: readonly IBaseHalfCanvasEdge[];
}

/** The workspace-relative path of `name` in the folder at `parent`; `name` itself at the root. */
export function baseHalfCanvasChildPath(parent: string, name: string): string {
	return parent ? `${parent}/${name}` : name;
}

/** What the canvas knows of a generation card (generation cards): what it makes, and whether it has its file yet. */
export interface IBaseHalfCanvasGenerationCard {
	readonly kind: BaseHalfGenerationKind;
	/** A draft has no file: the item's stat is made from its path ({@link baseHalfCanvasDraftStat}). */
	readonly draft: boolean;
}

export interface IBaseHalfCanvasItem {
	readonly path: string;
	readonly name: string;
	readonly kind: BaseHalfCanvasItemKind;
	readonly stat: IFileStat;
	/** Present when the item is a generation card: a draft, or a file with generation information. */
	readonly generation?: IBaseHalfCanvasGenerationCard;
	/**
	 * The card's row. Every item of a folder model has one: the row of the
	 * layout, or the place BaseHalf chose for a card that appeared (canvas card
	 * placement).
	 */
	readonly card?: IBaseHalfCanvasCard;
	readonly badge?: IBaseHalfCanvasBadgeMetadata;
	/** Present when the card has upstream or downstream connections or issues. */
	readonly relationships?: IBaseHalfCanvasItemRelationships;
}

/**
 * A canvas geometry or badge refresh rebuilds the scene model even when the
 * underlying file did not change. In that case the already-hydrated preview is
 * still valid and must be kept instead of flashing the loading placeholder.
 *
 * Providers do not have to expose an etag. Fall back to resolved modification
 * metadata, but fail closed when there is no usable version signal.
 */
export function baseHalfCanvasItemsSharePreviewVersion(
	previous: IBaseHalfCanvasItem,
	current: IBaseHalfCanvasItem
): boolean {
	return previous.path === current.path
		&& previous.name === current.name
		&& previous.stat.resource.toString() === current.stat.resource.toString()
		&& baseHalfCanvasItemsShareFileVersion(previous, current);
}

/**
 * Whether `current` is the file `previous` was, at the version it had, under
 * any name: a rename keeps a file's version, and its card shows what it
 * showed (canvas card name, "After the rename"). The kind of the face is
 * the same only for the same extension, and a world file and a board file
 * are each one by more of its name than its extension.
 */
export function baseHalfCanvasItemsShareFileVersion(
	previous: IBaseHalfCanvasItem,
	current: IBaseHalfCanvasItem
): boolean {
	if (previous.kind !== current.kind
		|| !!previous.generation?.draft !== !!current.generation?.draft
		|| extname(previous.stat.resource).toLowerCase() !== extname(current.stat.resource).toLowerCase()
		|| isBaseHalfWorldResource(previous.stat.resource) !== isBaseHalfWorldResource(current.stat.resource)
		|| isBaseHalfBoardResource(previous.stat.resource) !== isBaseHalfBoardResource(current.stat.resource)
		|| previous.stat.isFile !== current.stat.isFile
		|| previous.stat.isDirectory !== current.stat.isDirectory
		|| previous.stat.isSymbolicLink !== current.stat.isSymbolicLink) {
		return false;
	}

	const previousEtag = previous.stat.etag;
	const currentEtag = current.stat.etag;
	if (previousEtag !== undefined || currentEtag !== undefined) {
		return previousEtag !== undefined && previousEtag === currentEtag;
	}
	if (previous.stat.mtime === undefined || current.stat.mtime === undefined
		|| previous.stat.mtime !== current.stat.mtime) {
		return false;
	}
	if (current.stat.isFile) {
		return previous.stat.size !== undefined
			&& previous.stat.size === current.stat.size;
	}
	return true;
}

export interface IBaseHalfCanvasPosition {
	readonly x: number;
	readonly y: number;
}

export interface IBaseHalfCanvasBounds extends IBaseHalfCanvasPosition {
	readonly width: number;
	readonly height: number;
}

export interface IBaseHalfCanvasEdgeLayout {
	readonly edge: IBaseHalfCanvasEdge;
	readonly from: IBaseHalfCanvasPosition;
	readonly to: IBaseHalfCanvasPosition;
	readonly path: string;
}

export interface IBaseHalfCanvasEdgeLayoutResult {
	readonly edges: readonly IBaseHalfCanvasEdgeLayout[];
	readonly dropped: number;
}

export interface IBaseHalfCanvasFolderModel {
	readonly items: readonly IBaseHalfCanvasItem[];
	readonly edges: readonly IBaseHalfCanvasDrawnEdge[];
	readonly truncated: number;
	readonly size?: IBaseHalfCanvasSize;
	/**
	 * The rows of the shown cards that the layout does not hold, in list order:
	 * the cards that appeared in this model and the ones whose place still waits
	 * for a write.
	 */
	readonly appeared: readonly IBaseHalfCanvasCard[];
	/** The rows whose item is spelled differently now, on a volume where both spellings are the same path. */
	readonly respelled: readonly { readonly from: string; readonly to: string }[];
	/**
	 * The rows of the layout whose card changed size in this model to have its
	 * picture's shape, with the new size and the same place: they are saved
	 * with the next write, so that the layout stores what the canvas shows.
	 */
	readonly reshaped: readonly IBaseHalfCanvasCard[];
}

export interface IBaseHalfCanvasModelOptions {
	readonly rootLevel: boolean;
	readonly folderRelativePath?: string;
	readonly canvas?: IBaseHalfCanvasFile | null;
	/** Badge descriptions by workspace-relative path. */
	readonly badges?: ReadonlyMap<string, IBaseHalfCanvasBadgeMetadata>;
	/** Connections by workspace-relative path, from the reference index. Edges
	 *  are drawn only from these; omit them while the index is building. */
	readonly relationships?: ReadonlyMap<string, IBaseHalfCanvasItemRelationships>;
	/** The places BaseHalf chose for this folder and could not save yet, by path. */
	readonly waiting?: ReadonlyMap<string, IBaseHalfCanvasCard>;
	/**
	 * The generation cards of the folder by path, from the card store. A draft
	 * is among the folder's children with a stat made from its path
	 * ({@link baseHalfCanvasFolderWithDrafts}).
	 */
	readonly generationCards?: ReadonlyMap<string, IBaseHalfCanvasGenerationCard>;
	/**
	 * The ratio, width to height, of the picture of each image or video item
	 * whose ratio the caller knows, by path: measured for a file, chosen by its
	 * settings for a draft. A card that appears is placed with its full shape
	 * ({@link baseHalfCanvasPictureCardSize}); a card that has a place takes
	 * the shape there as large as the room allows
	 * ({@link baseHalfCanvasPictureCardSizeAt}).
	 */
	readonly pictureRatios?: ReadonlyMap<string, number>;
	/**
	 * The upstream lists of cards that appear, as the paths of cards of this
	 * folder, read from their files for this drawing: a card that appears goes
	 * beside a card it follows also before the reference index has read its
	 * file (canvas card placement, "Beside the card it follows"). The list of
	 * `relationships` is used for a card that this leaves out.
	 */
	readonly appearingUpstream?: ReadonlyMap<string, readonly string[]>;
	/** Maps a path to what two spellings of the same path share. Defaults to the path. */
	readonly pathKey?: (path: string) => string;
	/** The settings that decide which entries have a card. Without them only what is never an item is left out. */
	readonly rules?: IBaseHalfItemRules;
	/**
	 * Paths of rows that BaseHalf chose and whose items are gone. The next save
	 * removes them, so their places are open for a card that appears.
	 */
	readonly released?: ReadonlySet<string>;
}

export function baseHalfCanvasModelFromStat(folder: IFileStat, options: IBaseHalfCanvasModelOptions): IBaseHalfCanvasFolderModel {
	const eligibleChildren = baseHalfShownEntries(options.rules ?? BASEHALF_ITEM_RULES_WITHOUT_SETTINGS, options.folderRelativePath ?? '', folder.children ?? [], options.rootLevel)
		.sort((a, b) => {
			if (a.isDirectory !== b.isDirectory) {
				return a.isDirectory ? -1 : 1;
			}

			return basename(a.resource).localeCompare(basename(b.resource));
		});

	const pathKey = options.pathKey ?? (path => path);
	const cardByPath = new Map((options.canvas?.cards ?? []).map(card => [pathKey(card.path), card]));
	const respelled: { from: string; to: string }[] = [];
	const folderRelativePath = options.folderRelativePath ?? '';
	const allItems = eligibleChildren.map(stat => {
		const name = basename(stat.resource);
		const path = childPath(folderRelativePath, name);
		const kind: BaseHalfCanvasItemKind = stat.isDirectory ? 'folder' : 'file';
		// A row belongs to an item when their paths are the same path. An item
		// that was renamed in letter case only, on a volume that ignores case, is
		// still that item: it keeps its row, which takes the new spelling.
		const row = cardByPath.get(pathKey(path));
		if (row && row.path !== path) {
			respelled.push({ from: row.path, to: path });
		}
		const card = row ? (row.path === path ? row : { ...row, path }) : options.waiting?.get(path);
		const badge = options.badges?.get(path);
		const relationships = options.relationships?.get(path);
		const generation = kind === 'file' ? options.generationCards?.get(path) : undefined;
		return {
			path,
			name,
			kind,
			stat,
			...(generation ? { generation } : {}),
			...(card ? { card } : {}),
			...(badge ? { badge } : {}),
			...(relationships && baseHalfCanvasRelationshipsArePresent(relationships) ? { relationships } : {})
		};
	});

	// The child cap only ever cuts UN-annotated filler: a child the user has
	// touched — described, connected, placed, or orphaned — is part of the
	// curated set and always survives, no matter how large the flat folder is.
	let items = allItems;
	if (allItems.length > BASEHALF_CANVAS_CHILD_LIMIT) {
		const annotated = allItems.filter(item => isAnnotatedItem(item));
		const plain = allItems.filter(item => !isAnnotatedItem(item));
		items = [...annotated, ...plain.slice(0, Math.max(0, BASEHALF_CANVAS_CHILD_LIMIT - annotated.length))]
			.sort((a, b) => {
				if (a.kind !== b.kind) {
					return a.kind === 'folder' ? -1 : 1;
				}

				return a.name.localeCompare(b.name);
			});
	}

	// The card of a picture has the picture's shape where it is, as large as
	// the room at its corner allows up to the full shape (canvas card
	// placement, "The card of an image or a video has its picture's shape").
	// A row of the layout that changes size is saved again.
	const reshaped = new Map<string, IBaseHalfCanvasCard>();
	const ratios = options.pictureRatios;
	if (ratios?.size) {
		const stored = new Set((options.canvas?.cards ?? []).map(card => pathKey(card.path)));
		const rects = new Map<string, IBaseHalfCanvasBounds>();
		for (const card of options.canvas?.cards ?? []) {
			if (!options.released?.has(card.path)) {
				rects.set(pathKey(card.path), card);
			}
		}
		for (const item of items) {
			if (item.card) {
				rects.set(pathKey(item.path), item.card);
			}
		}
		items = items.map(item => {
			const ratio = ratios.get(item.path);
			if (!item.card || ratio === undefined) {
				return item;
			}
			const key = pathKey(item.path);
			const others = [...rects].filter(([other]) => other !== key).map(([, rect]) => rect);
			const size = baseHalfCanvasPictureCardSizeAt(item.card, ratio, others);
			if (size.width === item.card.width && size.height === item.card.height) {
				return item;
			}
			const card = { ...item.card, ...size };
			rects.set(key, card);
			if (stored.has(key)) {
				reshaped.set(key, card);
			}
			return { ...item, card };
		});
	}

	// Every card has a place (canvas card placement). A card without a row
	// appears: it gets its place now, beside a card it follows or at the end
	// of the canvas, and keeps it.
	// What is taken is every row of the layout, also of an item that is gone,
	// and the places that still wait for a write. A row that is about to be
	// removed takes nothing.
	const rows = (options.canvas?.cards ?? [])
		.filter(card => !options.released?.has(card.path))
		.map(card => reshaped.get(pathKey(card.path)) ?? card);
	const inLayout = new Set(rows.map(card => pathKey(card.path)));
	const isWaiting = (item: IBaseHalfCanvasItem) => item.card !== undefined && !inLayout.has(pathKey(item.path));
	// A card that follows a card of the canvas goes beside it. What a card
	// follows is its upstream list: the one read for this drawing when it
	// appears, and else the reference index's.
	const follows = (path: string): readonly string[] => options.appearingUpstream?.get(path) ?? options.relationships?.get(path)?.upstream ?? [];
	const chosen = new Map(baseHalfCanvasPlaceAppearing(
		items.filter(item => !item.card).map(item => {
			const ratio = ratios?.get(item.path);
			return { path: item.path, kind: item.kind, ...(ratio !== undefined ? baseHalfCanvasPictureCardSize(ratio) : baseHalfCanvasNewCardSize(item)) };
		}),
		[...rows, ...items.flatMap(item => isWaiting(item) ? [item.card!] : [])],
		{ placed: new Map(items.flatMap(item => item.card ? [[item.path, item.card] as const] : [])), follows }
	).map(card => [card.path, card]));
	items = items.map(item => item.card ? item : { ...item, card: chosen.get(item.path) });
	return {
		items,
		edges: deriveCanvasEdges(items, options.canvas?.edges ?? []),
		truncated: Math.max(0, allItems.length - items.length),
		size: options.canvas?.size,
		appeared: items.flatMap(item => isWaiting(item) ? [item.card!] : []),
		respelled: respelled.filter(row => items.some(item => item.path === row.to)),
		reshaped: [...reshaped.values()]
	};
}

/** Whether a card has any connection or connection issue worth keeping on the canvas. */
export function baseHalfCanvasRelationshipsArePresent(relationships: IBaseHalfCanvasItemRelationships): boolean {
	return relationships.upstream.length > 0 || relationships.downstream.length > 0 || relationships.issueCount > 0;
}

/**
 * What of a card's connections its element is built from: all of them while
 * its badge face lists them, and else only the number of its issues. What
 * else it shows of them is its badge toggle's, which is drawn again in place,
 * so a connection drawn or removed keeps the card (canvas card interaction
 * continuity, "A change of connections").
 */
export function baseHalfCanvasCardBuiltConnections(relationships: IBaseHalfCanvasItemRelationships | undefined, badgeOpen: boolean): IBaseHalfCanvasItemRelationships | number | undefined {
	return badgeOpen ? relationships : relationships?.issueCount ?? 0;
}

/** What a card's badge toggle shows of its connections: how many it has upstream and downstream. */
export function baseHalfCanvasCardToggleConnections(relationships: IBaseHalfCanvasItemRelationships | undefined): string {
	return relationships ? `${relationships.upstream.length} ${relationships.downstream.length}` : '';
}

function isAnnotatedItem(item: IBaseHalfCanvasItem): boolean {
	return item.card !== undefined
		|| item.badge !== undefined // badges are pruned when empty, so presence = authored content
		|| item.relationships !== undefined; // a connected card is never cut by the child cap
}

/**
 * The edge set is DERIVED from the downstream-owned upstream lists (D37): for
 * each card `T` and each valid, non-dangling upstream entry `F` of `T` that is
 * a sibling card, the canvas draws `F -> T` (context flows from F into T).
 * `canvas.yaml` edge rows are anchor memory only: a row supplies the anchors
 * of its pair when that pair is drawn, and a row with no live reference is
 * ignored (and kept). Entries naming nodes outside this folder draw nothing;
 * they appear in the badge editor and the toggle counts.
 */
function deriveCanvasEdges(
	items: readonly IBaseHalfCanvasItem[],
	styled: readonly IBaseHalfCanvasEdge[]
): IBaseHalfCanvasDrawnEdge[] {
	const itemPaths = new Set(items.map(item => item.path));
	const boundsByPath = new Map(items.map((item, index) => [item.path, baseHalfCanvasItemBounds(item, index, items.length)]));
	const styleByPair = new Map(styled.map(edge => [edgePairKey(edge.from, edge.to), edge]));
	const edges: IBaseHalfCanvasDrawnEdge[] = [];
	const drawn = new Set<string>();
	for (const target of items) {
		for (const from of target.relationships?.upstream ?? []) {
			const key = edgePairKey(from, target.path);
			if (from === target.path || !itemPaths.has(from) || drawn.has(key)) {
				continue;
			}
			drawn.add(key);
			const row = styleByPair.get(key);
			const remembered = row ? { from_anchor: row.from_anchor, to_anchor: row.to_anchor } : undefined;
			const sides = baseHalfCanvasDrawnLineSides(boundsByPath.get(from)!, boundsByPath.get(target.path)!, remembered);
			edges.push({ from, from_anchor: sides.from_anchor, to: target.path, to_anchor: sides.to_anchor, ...(remembered ? { remembered } : {}) });
		}
	}

	return edges;
}

/**
 * The edges of a folder model's cards once the card at `path` has the
 * upstream list `upstream`, spelled as the cards' paths, derived as the model
 * derives them: a panel that draws a card's inputs anew draws the card's
 * lines from the same list before the folder is read again (generation
 * cards, "The line on the canvas changes with the tile"). `styled` is the
 * layout's anchor memory.
 */
export function baseHalfCanvasEdgesWithUpstream(
	items: readonly IBaseHalfCanvasItem[],
	styled: readonly IBaseHalfCanvasEdge[],
	path: string,
	upstream: readonly string[]
): IBaseHalfCanvasDrawnEdge[] {
	return deriveCanvasEdges(items.map(item => item.path !== path ? item : {
		...item,
		relationships: { downstream: [], issueCount: 0, ...item.relationships, upstream }
	}), styled);
}

/** A line runs sideways between two cards that stand at least this far apart side by side: the gap of the plain grid. */
const BASEHALF_CANVAS_LINE_SIDEWAYS_GAP = BASEHALF_CANVAS_GRID_COLUMN_GAP;

/**
 * The sides a line takes by itself, from where its two cards are (the line of
 * a connection, "The sides a line takes by itself"):
 *
 * - One card lies wholly beside the other, at least the gap of the plain grid
 *   away, or nearer while neither lies wholly above the other: the line runs
 *   sideways, however far up or down the other card is.
 * - Otherwise one card lies wholly above the other: the line runs up or down.
 * - Otherwise the cards lie over each other: the centres decide, sideways
 *   when they are at least as far apart sideways as up and down.
 */
export function baseHalfCanvasLineSides(from: IBaseHalfCanvasBounds, to: IBaseHalfCanvasBounds): IBaseHalfCanvasLineSides {
	const gapBeside = Math.max(to.x - (from.x + from.width), from.x - (to.x + to.width));
	const gapAbove = Math.max(to.y - (from.y + from.height), from.y - (to.y + to.height));
	const deltaX = to.x + to.width / 2 - (from.x + from.width / 2);
	const deltaY = to.y + to.height / 2 - (from.y + from.height / 2);
	const sideways = gapBeside > 0
		? gapBeside >= BASEHALF_CANVAS_LINE_SIDEWAYS_GAP || gapAbove <= 0
		: gapAbove <= 0 && Math.abs(deltaX) >= Math.abs(deltaY);
	if (sideways) {
		return (gapBeside > 0 ? to.x >= from.x + from.width : deltaX >= 0)
			? { from_anchor: 'east', to_anchor: 'west' }
			: { from_anchor: 'west', to_anchor: 'east' };
	}
	return (gapAbove > 0 ? to.y >= from.y + from.height : deltaY >= 0)
		? { from_anchor: 'south', to_anchor: 'north' }
		: { from_anchor: 'north', to_anchor: 'south' };
}

/**
 * Whether the two sides of a line face each other where the cards are: the
 * end of the line on the other card lies ahead of each side, beyond the line
 * that the side lies on.
 */
export function baseHalfCanvasLineSidesFace(from: IBaseHalfCanvasBounds, to: IBaseHalfCanvasBounds, sides: IBaseHalfCanvasLineSides): boolean {
	const start = baseHalfCanvasAnchorPoint(from, sides.from_anchor);
	const end = baseHalfCanvasAnchorPoint(to, sides.to_anchor);
	return aheadOfSide(start, sides.from_anchor, end) > 0 && aheadOfSide(end, sides.to_anchor, start) > 0;
}

/**
 * The sides a line is drawn with: the remembered sides of its pair while they
 * face each other, and else the sides it takes by itself. The row stays, so
 * cards that are moved back have their remembered sides again.
 */
export function baseHalfCanvasDrawnLineSides(from: IBaseHalfCanvasBounds, to: IBaseHalfCanvasBounds, remembered?: IBaseHalfCanvasLineSides): IBaseHalfCanvasLineSides {
	return remembered && baseHalfCanvasLineSidesFace(from, to, remembered)
		? { from_anchor: remembered.from_anchor, to_anchor: remembered.to_anchor }
		: baseHalfCanvasLineSides(from, to);
}

/** How far `other` lies ahead of the side `anchor` that `point` is on: beyond the line of the side, outward. */
function aheadOfSide(point: IBaseHalfCanvasPosition, anchor: BaseHalfCanvasAnchor, other: IBaseHalfCanvasPosition): number {
	switch (anchor) {
		case 'north':
			return point.y - other.y;
		case 'east':
			return other.x - point.x;
		case 'south':
			return other.y - point.y;
		case 'west':
			return point.x - other.x;
	}
}

function edgePairKey(from: string, to: string): string {
	// JSON framing so paths containing spaces cannot collide across the pair.
	return JSON.stringify([from, to]);
}

export function baseHalfCanvasItemsFromStat(folder: IFileStat, rootLevel: boolean): IBaseHalfCanvasItem[] {
	return [...baseHalfCanvasModelFromStat(folder, { rootLevel }).items];
}

const BASEHALF_CANVAS_CELL_WIDTH = BASEHALF_CANVAS_DEFAULT_FILE_CARD_WIDTH + BASEHALF_CANVAS_GRID_COLUMN_GAP;
const BASEHALF_CANVAS_CELL_HEIGHT = BASEHALF_CANVAS_DEFAULT_FILE_CARD_HEIGHT + BASEHALF_CANVAS_GRID_ROW_GAP;
/** A row of new cards is at least this wide: five cells without the last gap. */
const BASEHALF_CANVAS_MIN_ROW_WIDTH = 5 * BASEHALF_CANVAS_CELL_WIDTH - BASEHALF_CANVAS_GRID_COLUMN_GAP;

/** The number of columns of the plain grid for this many cards. */
export function baseHalfCanvasPlainGridColumns(total: number): number {
	return Math.max(5, Math.ceil(Math.sqrt(1.34 * Math.max(1, total))));
}

/** The grid of a folder whose cards all appear together. */
function plainGrid(total: number): { readonly cols: number; readonly originX: number; readonly originY: number; readonly width: number } {
	const cols = baseHalfCanvasPlainGridColumns(total);
	const usedCols = Math.max(1, Math.min(total, cols));
	const rows = Math.max(1, Math.ceil(Math.max(1, total) / cols));
	const width = (usedCols - 1) * BASEHALF_CANVAS_CELL_WIDTH + BASEHALF_CANVAS_DEFAULT_FILE_CARD_WIDTH;
	const height = (rows - 1) * BASEHALF_CANVAS_CELL_HEIGHT + BASEHALF_CANVAS_DEFAULT_FILE_CARD_HEIGHT;
	return {
		cols,
		originX: Math.max(BASEHALF_CANVAS_DEFAULT_PADDING, (BASEHALF_CANVAS_DEFAULT_WIDTH - width) / 2),
		originY: Math.max(BASEHALF_CANVAS_DEFAULT_PADDING, (BASEHALF_CANVAS_DEFAULT_HEIGHT - height) / 2),
		width
	};
}

export function baseHalfCanvasPosition(index: number, total: number): IBaseHalfCanvasPosition {
	const grid = plainGrid(total);
	return {
		x: roundCanvasNumber(grid.originX + (index % grid.cols) * BASEHALF_CANVAS_CELL_WIDTH),
		y: roundCanvasNumber(grid.originY + Math.floor(index / grid.cols) * BASEHALF_CANVAS_CELL_HEIGHT)
	};
}

/** The left and right edge of the rows that the new cards of one drawing continue. */
export interface IBaseHalfCanvasRowSpan {
	readonly start: number;
	readonly end: number;
	/** Where the first card goes when nothing is taken. */
	readonly first: IBaseHalfCanvasPosition;
}

/**
 * The rows that new cards continue, fixed for one drawing from what is taken
 * when it starts. With cards on the canvas the rows are as wide as those
 * cards, and at least five cells. On an empty canvas they are the plain grid
 * for the cards that appear together.
 */
export function baseHalfCanvasRowSpan(taken: readonly IBaseHalfCanvasBounds[], appearing: number): IBaseHalfCanvasRowSpan {
	const grid = plainGrid(appearing);
	const first = { x: roundCanvasNumber(grid.originX), y: roundCanvasNumber(grid.originY) };
	if (taken.length === 0) {
		return { start: first.x, end: roundCanvasNumber(grid.originX + grid.width), first };
	}
	const start = Math.min(...taken.map(bounds => bounds.x));
	return { start, end: Math.max(Math.max(...taken.map(bounds => bounds.x + bounds.width)), start + BASEHALF_CANVAS_MIN_ROW_WIDTH), first };
}

/**
 * Where a card goes that nobody pointed at: the end of the canvas. That is
 * beside the last card, the one furthest down and then furthest right, or at
 * the start of a new row below everything. Nothing is put between the cards
 * that are there: an empty stretch between the user's cards is theirs.
 */
export function baseHalfCanvasEndPlace(taken: readonly IBaseHalfCanvasBounds[], size: IBaseHalfCanvasSize, span: IBaseHalfCanvasRowSpan): IBaseHalfCanvasPosition {
	if (taken.length === 0) {
		return span.first;
	}
	const last = taken.reduce((found, bounds) => bounds.y > found.y || (bounds.y === found.y && bounds.x > found.x) ? bounds : found);
	const beside = {
		x: roundCanvasNumber(Math.max(last.x + BASEHALF_CANVAS_CELL_WIDTH, last.x + last.width + BASEHALF_CANVAS_GRID_COLUMN_GAP)),
		y: last.y
	};
	if (beside.x + size.width <= span.end && baseHalfCanvasIsOpen({ ...beside, ...size }, taken)) {
		return beside;
	}
	const bottom = Math.max(...taken.map(bounds => bounds.y + bounds.height));
	return {
		x: span.start,
		y: roundCanvasNumber(Math.max(last.y + BASEHALF_CANVAS_CELL_HEIGHT, bottom + BASEHALF_CANVAS_GRID_ROW_GAP))
	};
}

/** A card that appears in a drawing: where it goes depends on its size. */
export interface IBaseHalfCanvasAppearingCard extends IBaseHalfCanvasSize {
	readonly path: string;
	readonly kind: BaseHalfCanvasItemKind;
}

/** What a drawing knows of the connections of its cards when it places the ones that appear. */
export interface IBaseHalfCanvasAppearingConnections {
	/** The cards of the canvas that have a place, by path. */
	readonly placed: ReadonlyMap<string, IBaseHalfCanvasBounds>;
	/** The cards of the canvas that a card follows: its upstream list, as the paths of cards. */
	readonly follows: (path: string) => readonly string[];
}

/**
 * Where a card goes that appears and follows a card of the canvas: beside that
 * card, in the column one wide gap to its right (canvas card placement,
 * "Beside the card it follows").
 *
 * - Level with the top of the card it follows, or below the lowest of
 *   `siblings`, the cards that follow the same card, that stands in that
 *   column.
 * - Further down, past whatever is in the way, until the place is open. It
 *   never leaves the column: room is always left below.
 */
export function baseHalfCanvasPlaceBeside(
	leader: IBaseHalfCanvasBounds,
	size: IBaseHalfCanvasSize,
	siblings: readonly IBaseHalfCanvasBounds[],
	taken: readonly IBaseHalfCanvasBounds[]
): IBaseHalfCanvasPosition {
	const x = roundCanvasNumber(leader.x + leader.width + BASEHALF_CANVAS_WIDE_GAP);
	let y = leader.y;
	for (const sibling of siblings) {
		if (sibling.x < x + size.width && sibling.x + sibling.width > x) {
			y = Math.max(y, sibling.y + sibling.height + BASEHALF_CANVAS_GRID_ROW_GAP);
		}
	}
	for (; ;) {
		const bounds = { x, y, ...size };
		// Whatever is in the way reaches below the top of the card, so each step goes down.
		const below = taken.filter(other => canvasBoundsOverlap(bounds, other)).map(other => other.y + other.height + BASEHALF_CANVAS_GRID_ROW_GAP);
		if (below.length === 0) {
			return { x, y: roundCanvasNumber(y) };
		}
		y = Math.min(...below);
	}
}

/**
 * The rows of the cards that appear in one drawing, in the order given, which
 * is list order. They are chosen rows: BaseHalf picked the place, not the
 * user. Each place counts as taken for the next.
 *
 * A card that follows a card with a place goes beside it
 * ({@link baseHalfCanvasPlaceBeside}): beside the rightmost such card, and
 * among those the uppermost. Every other card goes to the end of the canvas.
 * The cards are placed one after the other:
 *
 * 1. First a card that follows a card with a place and follows none that
 *    still waits for one: the one whose card to follow stands highest, then
 *    furthest left, then the first in list order. So the cards after one card
 *    stand in list order, a column is filled before the next, and the cards
 *    of a column stand in the order of the cards they follow.
 * 2. Else the first card in list order that follows none that still waits:
 *    it goes to the end of the canvas, and the cards that follow it come
 *    next, by 1.
 * 3. Else every card left follows one that waits, in a circle: the first in
 *    list order goes beside a card it follows that has a place, or to the
 *    end of the canvas.
 *
 * Without `connections` every card goes to the end of the canvas in order.
 */
export function baseHalfCanvasPlaceAppearing(
	appearing: readonly IBaseHalfCanvasAppearingCard[],
	taken: readonly IBaseHalfCanvasBounds[],
	connections?: IBaseHalfCanvasAppearingConnections
): IBaseHalfCanvasCard[] {
	const span = baseHalfCanvasRowSpan(taken, appearing.length);
	const all = [...taken];
	const placed = new Map(connections?.placed ?? []);
	const waiting = new Map(appearing.map((item, index) => [item.path, { item, index }]));
	const rows = new Map<string, IBaseHalfCanvasCard>();
	const follows = (path: string): readonly string[] => (connections?.follows(path) ?? []).filter(other => other !== path);
	const waits = (path: string): boolean => follows(path).some(other => waiting.has(other));
	// The card to stand beside: the rightmost card it follows that has a place, among those the uppermost.
	const leader = (path: string): { readonly path: string; readonly bounds: IBaseHalfCanvasBounds } | undefined => {
		let found: { readonly path: string; readonly bounds: IBaseHalfCanvasBounds } | undefined;
		for (const other of follows(path)) {
			const bounds = placed.get(other);
			if (bounds && (!found
				|| bounds.x + bounds.width > found.bounds.x + found.bounds.width
				|| (bounds.x + bounds.width === found.bounds.x + found.bounds.width && bounds.y < found.bounds.y))) {
				found = { path: other, bounds };
			}
		}
		return found;
	};
	while (waiting.size > 0) {
		let next: { readonly item: IBaseHalfCanvasAppearingCard; readonly index: number; readonly beside?: { readonly path: string; readonly bounds: IBaseHalfCanvasBounds } } | undefined;
		for (const entry of waiting.values()) {
			const beside = waits(entry.item.path) ? undefined : leader(entry.item.path);
			if (beside && (!next?.beside
				|| beside.bounds.y < next.beside.bounds.y
				|| (beside.bounds.y === next.beside.bounds.y && beside.bounds.x < next.beside.bounds.x))) {
				next = { ...entry, beside };
			}
		}
		if (!next) {
			for (const entry of waiting.values()) {
				if (!waits(entry.item.path)) {
					next = entry;
					break;
				}
			}
		}
		if (!next) {
			const [entry] = waiting.values();
			next = { ...entry, beside: leader(entry.item.path) };
		}
		const { item, beside } = next;
		const size = { width: item.width, height: item.height };
		const place = beside
			? baseHalfCanvasPlaceBeside(beside.bounds, size, [...placed].flatMap(([path, bounds]) => follows(path).includes(beside.path) ? [bounds] : []), all)
			: baseHalfCanvasEndPlace(all, size, span);
		const card: IBaseHalfCanvasCard = { path: item.path, kind: item.kind, ...place, ...size, auto: true };
		all.push(card);
		placed.set(item.path, card);
		rows.set(item.path, card);
		waiting.delete(item.path);
	}
	return appearing.map(item => rows.get(item.path)!);
}

/** Places a group imported at one pointer location as a readable compact grid. */
export function baseHalfCanvasTransferPosition(origin: IBaseHalfCanvasPosition, index: number, total: number): IBaseHalfCanvasPosition {
	const cols = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(Math.max(1, total)))));
	return {
		x: roundCanvasNumber(origin.x + (index % cols) * (BASEHALF_CANVAS_DEFAULT_FILE_CARD_WIDTH + BASEHALF_CANVAS_GRID_COLUMN_GAP)),
		y: roundCanvasNumber(origin.y + Math.floor(index / cols) * (BASEHALF_CANVAS_DEFAULT_FILE_CARD_HEIGHT + BASEHALF_CANVAS_GRID_ROW_GAP))
	};
}

/**
 * The point a group pasted without a point starts at: its block of cells is
 * centered on `center`, the middle of the visible part of the canvas, as a
 * card made with a keyboard command is (canvas card placement, "Pointing").
 */
export function baseHalfCanvasCenteredTransferOrigin(center: IBaseHalfCanvasPosition, sizes: readonly IBaseHalfCanvasSize[]): IBaseHalfCanvasPosition {
	let right = 0;
	let bottom = 0;
	sizes.forEach((size, index) => {
		const slot = baseHalfCanvasTransferPosition({ x: 0, y: 0 }, index, sizes.length);
		right = Math.max(right, slot.x + size.width);
		bottom = Math.max(bottom, slot.y + size.height);
	});
	return { x: roundCanvasNumber(center.x - right / 2), y: roundCanvasNumber(center.y - bottom / 2) };
}

/**
 * The places of a group that the user dropped at one point. The group keeps
 * its block where the block is open: the cards whose slots are open take them
 * first, then the others take, in order, the nearest open place to their slot.
 */
export function baseHalfCanvasTransferPlaces(origin: IBaseHalfCanvasPosition, sizes: readonly IBaseHalfCanvasSize[], taken: readonly IBaseHalfCanvasBounds[]): IBaseHalfCanvasPosition[] {
	const slots = sizes.map((_, index) => baseHalfCanvasTransferPosition(origin, index, sizes.length));
	const inSlot = slots.map((slot, index) => baseHalfCanvasIsOpen({ ...slot, ...sizes[index] }, taken));
	const all = [...taken, ...slots.flatMap((slot, index) => inSlot[index] ? [{ ...slot, ...sizes[index] }] : [])];
	return slots.map((slot, index) => {
		if (inSlot[index]) {
			return slot;
		}
		const place = baseHalfCanvasOpenPosition(slot, sizes[index], all);
		all.push({ ...place, ...sizes[index] });
		return place;
	});
}

/**
 * The top left corner of a card of `size` that is centered on `center`: the
 * place BaseHalf computes for a card the user creates without a point is the
 * middle of the visible part of the canvas (canvas card placement,
 * "Pointing").
 */
export function baseHalfCanvasCenteredPlace(center: IBaseHalfCanvasPosition, size: IBaseHalfCanvasSize): IBaseHalfCanvasPosition {
	return { x: roundCanvasNumber(center.x - size.width / 2), y: roundCanvasNumber(center.y - size.height / 2) };
}

/**
 * Finds a readable position for a newly created card without moving existing
 * user-authored geometry. Candidates grow to the right first because default
 * context-flow edges leave a source card from its east anchor. With a
 * `viewport`, only places inside it count, and a step that reaches past one
 * of its edges is moved back inside along that edge, so that the room in
 * sight is found also for a card as large as a video card (canvas card
 * placement, "The nearest open place").
 */
export function baseHalfCanvasOpenPosition(
	preferred: IBaseHalfCanvasPosition,
	size: { readonly width: number; readonly height: number },
	occupied: readonly IBaseHalfCanvasBounds[],
	viewport?: IBaseHalfCanvasBounds
): IBaseHalfCanvasPosition {
	const columnStep = size.width + BASEHALF_CANVAS_GRID_COLUMN_GAP;
	const rowStep = size.height + BASEHALF_CANVAS_GRID_ROW_GAP;
	const offsets: [number, number][] = [[0, 0]];
	for (let ring = 1; ring < 32; ring++) {
		offsets.push(
			[ring, 0], [0, ring], [0, -ring], [-ring, 0],
			[ring, ring], [ring, -ring], [-ring, ring], [-ring, -ring]
		);
	}
	// A card larger than the visible part has no place inside it.
	const fits = !viewport || (size.width <= viewport.width && size.height <= viewport.height);
	for (const [column, row] of fits ? offsets : []) {
		const step = {
			x: roundCanvasNumber(preferred.x + column * columnStep),
			y: roundCanvasNumber(preferred.y + row * rowStep)
		};
		const candidate = viewport ? baseHalfCanvasInside(step, size, viewport) : step;
		const bounds = { ...candidate, ...size };
		if ((!viewport || canvasBoundsContain(viewport, bounds)) && occupied.every(other => !canvasBoundsOverlap(bounds, other))) {
			return candidate;
		}
	}
	// Nothing near the point is open: the card goes where any new card goes.
	return baseHalfCanvasEndPlace(occupied, size, baseHalfCanvasRowSpan(occupied, 1));
}

/** `position` moved inside `viewport` along the edges it reaches past, rounded inward so that the card stays inside. */
function baseHalfCanvasInside(position: IBaseHalfCanvasPosition, size: { readonly width: number; readonly height: number }, viewport: IBaseHalfCanvasBounds): IBaseHalfCanvasPosition {
	const inward = (value: number, min: number, max: number) => Math.min(Math.max(value, Math.ceil(min * 10_000) / 10_000), Math.floor(max * 10_000) / 10_000);
	return {
		x: inward(position.x, viewport.x, viewport.x + viewport.width - size.width),
		y: inward(position.y, viewport.y, viewport.y + viewport.height - size.height)
	};
}

/** Whether two cards lie over each other: they share more than an edge. */
export function baseHalfCanvasBoundsCross(a: IBaseHalfCanvasBounds, b: IBaseHalfCanvasBounds): boolean {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/**
 * Whether a card can be put somewhere: it is at least the column gap away to
 * the side, or the row gap away above or below, from everything that is taken.
 */
export function baseHalfCanvasIsOpen(bounds: IBaseHalfCanvasBounds, taken: readonly IBaseHalfCanvasBounds[]): boolean {
	return taken.every(other => !canvasBoundsOverlap(bounds, other));
}

/** The size at which a card of a kind is drawn when it is new. */
export function baseHalfCanvasDefaultCardSize(kind: BaseHalfCanvasItemKind): IBaseHalfCanvasSize {
	return { width: defaultCardWidth(kind), height: defaultCardHeight(kind) };
}

/**
 * The size of the card of a picture `ratio` times as wide as it is high: a
 * short side of 300, and a long side that follows the ratio up to three times
 * the short side (canvas card placement, "The card of an image or a video has
 * its picture's shape"). A ratio that is not a number gives a square.
 */
export function baseHalfCanvasPictureCardSize(ratio: number): IBaseHalfCanvasSize {
	const short = BASEHALF_CANVAS_PICTURE_CARD_SHORT_SIDE;
	const bounded = boundedPictureRatio(ratio);
	return bounded >= 1
		? { width: Math.round(short * bounded), height: short }
		: { width: short, height: Math.round(short / bounded) };
}

/** The ratio of the card of a picture of `ratio`: the picture's, at most three times as long as high either way, and square for a ratio that is no number. */
function boundedPictureRatio(ratio: number): number {
	const longest = BASEHALF_CANVAS_PICTURE_CARD_MAX_RATIO;
	return Number.isFinite(ratio) && ratio > 0 ? Math.min(Math.max(ratio, 1 / longest), longest) : 1;
}

/**
 * The size of the card of a picture of `ratio` where the card is (canvas card
 * placement, "The card of an image or a video has its picture's shape"):
 * from its top left corner, the shape of `ratio` as large as it can be up to
 * the full shape, without coming closer to a card of `taken` than the gaps
 * of the plain grid (40 to the side, 60 above or below), or than it already
 * is. It is never smaller than that shape fitted into the card as it is, as
 * far as the full shape goes, which is also its size when it already reaches
 * into a card of `taken`. So a card grows when room comes free at its corner,
 * and keeps its size when a card comes near it. Like every card it is at
 * least 140 × 48: a picture whose shape would be smaller is fitted inside.
 */
export function baseHalfCanvasPictureCardSizeAt(card: IBaseHalfCanvasBounds, ratio: number, taken: readonly IBaseHalfCanvasBounds[]): IBaseHalfCanvasSize {
	const short = BASEHALF_CANVAS_PICTURE_CARD_SHORT_SIDE;
	const bounded = boundedPictureRatio(ratio);
	// The full shape before it is rounded, so that each size of it has the ratio.
	const full = bounded >= 1 ? { width: short * bounded, height: short } : { width: short, height: short / bounded };
	const right = card.x + card.width;
	const bottom = card.y + card.height;
	let scale = 1;
	for (const other of taken) {
		// Left of the card or above it, a card stays as far away as it is, however large the card grows.
		if (other.x + other.width <= card.x || other.y + other.height <= card.y) {
			continue;
		}
		// A card it reaches into already: it grows no further into it.
		if (other.x < right && other.y < bottom) {
			scale = 0;
			break;
		}
		// Clear of it to its left or above it, by the grid's gap or by the less it had: as large as one of the two allows.
		const besideGap = other.x >= right ? Math.min(BASEHALF_CANVAS_GRID_COLUMN_GAP, other.x - right) : BASEHALF_CANVAS_GRID_COLUMN_GAP;
		const aboveGap = other.y >= bottom ? Math.min(BASEHALF_CANVAS_GRID_ROW_GAP, other.y - bottom) : BASEHALF_CANVAS_GRID_ROW_GAP;
		scale = Math.min(scale, Math.max((other.x - besideGap - card.x) / full.width, (other.y - aboveGap - card.y) / full.height));
	}
	const fitted = Math.min(1, Math.max(scale, Math.min(card.width / full.width, card.height / full.height)));
	return {
		width: Math.max(Math.round(full.width * fitted), BASEHALF_CANVAS_MIN_CARD_WIDTH),
		height: Math.max(Math.round(full.height * fitted), BASEHALF_CANVAS_MIN_CARD_HEIGHT)
	};
}

/**
 * The size of a generation card of a kind: the shape of `ratio`, the ratio of
 * its picture or, for a draft, the one its settings choose, and the ratio of
 * its kind while that is not known. A sound has no picture: its card has the
 * size of a file card (canvas card placement, "The card of an image or a
 * video has its picture's shape").
 */
export function baseHalfCanvasGenerationCardSize(kind: BaseHalfGenerationKind, ratio?: number): IBaseHalfCanvasSize {
	return kind === 'audio'
		? baseHalfCanvasDefaultCardSize('file')
		: baseHalfCanvasPictureCardSize(ratio ?? BASEHALF_CANVAS_PICTURE_DEFAULT_RATIO[kind]);
}

/** What decides the shape of an item's card: its kind, its file's name, and whether it is a generation card. */
export type BaseHalfCanvasShapedItem = Pick<IBaseHalfCanvasItem, 'kind' | 'generation'> & { readonly stat: Pick<IFileStat, 'resource'> };

/** The kind of the picture that the card of an item shows: an image or a video file, a generation card among them. A sound shows none. */
export function baseHalfCanvasPictureKind(item: BaseHalfCanvasShapedItem): 'image' | 'video' | undefined {
	if (item.kind !== 'file') {
		return undefined;
	}
	if (item.generation) {
		return item.generation.kind === 'audio' ? undefined : item.generation.kind;
	}
	const kind = baseHalfRenderableContentKind(item.stat.resource);
	return kind === 'image' || kind === 'video' ? kind : undefined;
}

/** Whether the card of an item is the card of a PDF or a book, which shows its cover (PDFs and books, "The card"). */
export function baseHalfCanvasShowsDocument(item: BaseHalfCanvasShapedItem): boolean {
	if (item.kind !== 'file' || item.generation) {
		return false;
	}
	const kind = baseHalfRenderableContentKind(item.stat.resource);
	return kind === 'pdf' || kind === 'book';
}

/**
 * Whether the card of an item is the card of a world, which shows the picture
 * of the built world (worlds, "The card"). A world file is one by the end of
 * its name, `.world.json`, which its extension alone does not tell.
 */
export function baseHalfCanvasShowsWorld(item: BaseHalfCanvasShapedItem): boolean {
	return item.kind === 'file' && !item.generation && isBaseHalfWorldResource(item.stat.resource);
}

/**
 * Whether the card of an item is the card of a board, which shows the picture
 * of the board (boards, "The card"). A board file is one by the end of its
 * name, `.board.json`, which its extension alone does not tell.
 */
export function baseHalfCanvasShowsBoard(item: BaseHalfCanvasShapedItem): boolean {
	return item.kind === 'file' && !item.generation && isBaseHalfBoardResource(item.stat.resource);
}

/**
 * The ratio, width to height, of a card whose kind alone gives it its shape,
 * with nothing to measure: 3:4 for a PDF or a book, and 4:3 for a world or a board. Such
 * a card is a card of a picture of that ratio (canvas card placement, "The
 * card of an image or a video has its picture's shape"). Nothing for every
 * other card.
 */
export function baseHalfCanvasKindCardRatio(item: BaseHalfCanvasShapedItem): number | undefined {
	if (baseHalfCanvasShowsWorld(item)) {
		return BASEHALF_WORLD_CARD_RATIO;
	}
	if (baseHalfCanvasShowsBoard(item)) {
		return BASEHALF_BOARD_CARD_RATIO;
	}
	return baseHalfCanvasShowsDocument(item) ? BASEHALF_CANVAS_DOCUMENT_CARD_RATIO : undefined;
}

/**
 * Whether the user resizes the card of an item: the card of a note, of
 * another text or code file, of another file, and of a folder. The card of
 * an image, a video, a sound, a PDF, a book, a world, or a board keeps its shape
 * (canvas card resize, "Which cards resize").
 */
export function baseHalfCanvasCardResizes(item: BaseHalfCanvasShapedItem): boolean {
	return baseHalfCanvasPictureKind(item) === undefined
		&& baseHalfCanvasKindCardRatio(item) === undefined
		&& !(item.kind === 'file' && baseHalfRenderableContentKind(item.stat.resource) === 'audio');
}

/**
 * The size at which the card of an item is drawn when it appears and the
 * shape of its picture is not known: the ratio of its kind for a picture,
 * 300 × 400 for a PDF or a book, and 400 × 300 for a world or a board.
 */
export function baseHalfCanvasNewCardSize(item: BaseHalfCanvasShapedItem): IBaseHalfCanvasSize {
	const picture = baseHalfCanvasPictureKind(item);
	if (picture) {
		return baseHalfCanvasGenerationCardSize(picture);
	}
	const ratio = baseHalfCanvasKindCardRatio(item);
	return ratio !== undefined ? baseHalfCanvasPictureCardSize(ratio) : baseHalfCanvasDefaultCardSize(item.kind);
}

/** The version every draft's made-up stat has: a draft has no file whose content could change. */
const DRAFT_STAT_ETAG = 'basehalf-draft';

/**
 * The stat of a draft, made from its path: a file that is not there yet
 * (generation cards, "Drafts and missing files"). Its version never changes,
 * so the card of a draft keeps its element while the folder is drawn again.
 */
export function baseHalfCanvasDraftStat(resource: URI, name: string): IFileStat {
	return { resource, name, isFile: true, isDirectory: false, isSymbolicLink: false, children: undefined, etag: DRAFT_STAT_ETAG };
}

/** The folder's stat with its drafts among its children, after its items; a name an item has is not a draft. */
export function baseHalfCanvasFolderWithDrafts(folder: IFileStat, drafts: readonly { readonly resource: URI; readonly name: string }[]): IFileStat {
	if (!drafts.length) {
		return folder;
	}
	const names = new Set((folder.children ?? []).map(child => basename(child.resource).toLowerCase()));
	const added = drafts.filter(draft => !names.has(draft.name.toLowerCase())).map(draft => baseHalfCanvasDraftStat(draft.resource, draft.name));
	return added.length ? { ...folder, children: [...(folder.children ?? []), ...added] } : folder;
}

function canvasBoundsContain(container: IBaseHalfCanvasBounds, child: IBaseHalfCanvasBounds): boolean {
	return child.x >= container.x
		&& child.y >= container.y
		&& child.x + child.width <= container.x + container.width
		&& child.y + child.height <= container.y + container.height;
}

function canvasBoundsOverlap(a: IBaseHalfCanvasBounds, b: IBaseHalfCanvasBounds): boolean {
	return a.x < b.x + b.width + BASEHALF_CANVAS_GRID_COLUMN_GAP
		&& a.x + a.width + BASEHALF_CANVAS_GRID_COLUMN_GAP > b.x
		&& a.y < b.y + b.height + BASEHALF_CANVAS_GRID_ROW_GAP
		&& a.y + a.height + BASEHALF_CANVAS_GRID_ROW_GAP > b.y;
}

export function baseHalfCanvasItemBounds(item: IBaseHalfCanvasItem, index: number, total: number): IBaseHalfCanvasBounds {
	const fallbackPosition = baseHalfCanvasPosition(index, total);
	return {
		x: item.card?.x ?? fallbackPosition.x,
		y: item.card?.y ?? fallbackPosition.y,
		width: Math.max(item.card?.width ?? defaultCardWidth(item.kind), BASEHALF_CANVAS_MIN_CARD_WIDTH),
		height: Math.max(item.card?.height ?? defaultCardHeight(item.kind), BASEHALF_CANVAS_MIN_CARD_HEIGHT)
	};
}

function defaultCardWidth(kind: BaseHalfCanvasItemKind): number {
	return kind === 'folder' ? BASEHALF_CANVAS_DEFAULT_FOLDER_CARD_WIDTH : BASEHALF_CANVAS_DEFAULT_FILE_CARD_WIDTH;
}

function defaultCardHeight(kind: BaseHalfCanvasItemKind): number {
	return kind === 'folder' ? BASEHALF_CANVAS_DEFAULT_FOLDER_CARD_HEIGHT : BASEHALF_CANVAS_DEFAULT_FILE_CARD_HEIGHT;
}

export function baseHalfCanvasEdgeLayouts(edges: readonly IBaseHalfCanvasEdge[], items: readonly IBaseHalfCanvasItem[]): IBaseHalfCanvasEdgeLayoutResult {
	const boundsByPath = new Map<string, IBaseHalfCanvasBounds>();
	for (let index = 0; index < items.length; index++) {
		const item = items[index];
		boundsByPath.set(item.path, baseHalfCanvasItemBounds(item, index, items.length));
	}

	const layouts: IBaseHalfCanvasEdgeLayout[] = [];
	let dropped = 0;
	for (const edge of edges) {
		const fromBounds = boundsByPath.get(edge.from);
		const toBounds = boundsByPath.get(edge.to);
		if (!fromBounds || !toBounds) {
			dropped++;
			continue;
		}

		const from = baseHalfCanvasAnchorPoint(fromBounds, edge.from_anchor);
		const to = baseHalfCanvasAnchorPoint(toBounds, edge.to_anchor);

		layouts.push({
			edge,
			from,
			to,
			path: baseHalfCanvasEdgePath(from, edge.from_anchor, to, edge.to_anchor)
		});
	}

	return { edges: layouts, dropped };
}

export function baseHalfCanvasAnchorPoint(bounds: IBaseHalfCanvasBounds, anchor: IBaseHalfCanvasEdge['from_anchor']): IBaseHalfCanvasPosition {
	switch (anchor) {
		case 'north':
			return { x: roundCanvasNumber(bounds.x + bounds.width / 2), y: roundCanvasNumber(bounds.y) };
		case 'east':
			return { x: roundCanvasNumber(bounds.x + bounds.width), y: roundCanvasNumber(bounds.y + bounds.height / 2) };
		case 'south':
			return { x: roundCanvasNumber(bounds.x + bounds.width / 2), y: roundCanvasNumber(bounds.y + bounds.height) };
		case 'west':
			return { x: roundCanvasNumber(bounds.x), y: roundCanvasNumber(bounds.y + bounds.height / 2) };
	}
}

/** A line leaves its side at least this far before it turns, where the other end is at least that far ahead. */
const BASEHALF_CANVAS_LINE_MIN_REACH = 24;

/**
 * The cubic curve of an edge: its two ends and, between them, the control
 * points that leave each end at a right angle to its card's side (the line of
 * a connection, "The curve").
 *
 * An end whose other end lies ahead of its side reaches half of that distance,
 * at least {@link BASEHALF_CANVAS_LINE_MIN_REACH} and never past the other
 * end: between two sides that face each other the curve stays between them.
 * An end whose other end lies behind its side reaches out far enough to turn
 * back, as before.
 */
export function baseHalfCanvasEdgeCurve(
	from: IBaseHalfCanvasPosition,
	fromAnchor: IBaseHalfCanvasEdge['from_anchor'],
	to: IBaseHalfCanvasPosition,
	toAnchor: IBaseHalfCanvasEdge['to_anchor']
): readonly [IBaseHalfCanvasPosition, IBaseHalfCanvasPosition, IBaseHalfCanvasPosition, IBaseHalfCanvasPosition] {
	const around = Math.min(220, Math.max(48, (Math.abs(to.x - from.x) + Math.abs(to.y - from.y)) / 2));
	const reach = (point: IBaseHalfCanvasPosition, anchor: BaseHalfCanvasAnchor, other: IBaseHalfCanvasPosition): number => {
		const ahead = aheadOfSide(point, anchor, other);
		return ahead > 0 ? Math.min(ahead, Math.max(ahead / 2, BASEHALF_CANVAS_LINE_MIN_REACH)) : around;
	};
	return [from, controlPoint(from, fromAnchor, reach(from, fromAnchor, to)), controlPoint(to, toAnchor, reach(to, toAnchor, from)), to];
}

export function baseHalfCanvasEdgePath(
	from: IBaseHalfCanvasPosition,
	fromAnchor: IBaseHalfCanvasEdge['from_anchor'],
	to: IBaseHalfCanvasPosition,
	toAnchor: IBaseHalfCanvasEdge['to_anchor']
): string {
	const [, fromControl, toControl] = baseHalfCanvasEdgeCurve(from, fromAnchor, to, toAnchor);
	return [
		'M',
		formatCanvasNumber(from.x),
		formatCanvasNumber(from.y),
		'C',
		formatCanvasNumber(fromControl.x),
		formatCanvasNumber(fromControl.y),
		formatCanvasNumber(toControl.x),
		formatCanvasNumber(toControl.y),
		formatCanvasNumber(to.x),
		formatCanvasNumber(to.y)
	].join(' ');
}

function childPath(folderRelativePath: string, name: string): string {
	return folderRelativePath ? `${folderRelativePath}/${name}` : name;
}

function controlPoint(point: IBaseHalfCanvasPosition, anchor: IBaseHalfCanvasEdge['from_anchor'], distance: number): IBaseHalfCanvasPosition {
	switch (anchor) {
		case 'north':
			return { x: point.x, y: roundCanvasNumber(point.y - distance) };
		case 'east':
			return { x: roundCanvasNumber(point.x + distance), y: point.y };
		case 'south':
			return { x: point.x, y: roundCanvasNumber(point.y + distance) };
		case 'west':
			return { x: roundCanvasNumber(point.x - distance), y: point.y };
	}
}

function formatCanvasNumber(value: number): string {
	return String(roundCanvasNumber(value));
}

function roundCanvasNumber(value: number): number {
	return Number(value.toFixed(4));
}
