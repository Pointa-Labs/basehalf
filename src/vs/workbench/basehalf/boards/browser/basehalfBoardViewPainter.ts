/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $ } from '../../../../base/browser/dom.js';
import { Color, RGBA } from '../../../../base/common/color.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';
import {
	BASEHALF_BOARD_PICTURE_BOARD,
	BASEHALF_BOARD_PICTURE_BOTTOM,
	BASEHALF_BOARD_PICTURE_LINE,
	BASEHALF_BOARD_PICTURE_NAME,
	BASEHALF_BOARD_PICTURE_NAME_PLATE,
	BASEHALF_BOARD_PICTURE_PAD,
	BASEHALF_BOARD_PICTURE_TOP,
	BASEHALF_BOARD_PICTURE_VIA
} from '../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import { BaseHalfBoardDrawItem, BaseHalfBoardInk } from '../common/basehalfBoardDrawing.js';
import { paintBaseHalfBoardDisplay } from './basehalfBoardDisplayPainting.js';
import { baseHalfBoardPointInView, IBaseHalfBoardLook, IBaseHalfBoardViewPoint, IBaseHalfBoardViewSize } from '../common/basehalfBoardLook.js';

/** The colours of what BaseHalf draws on a board, as the theme has them. */
export interface IBaseHalfBoardPainterColors {
	/** The rim around what is selected. */
	readonly selected: string;
	/** The marks of what is not right, and the ring around a finding's place. */
	readonly warning: string;
}

/** What draws a board in its view. Tests give one that needs no canvas. */
export interface IBaseHalfBoardViewPainter extends IDisposable {
	/** The element the board is drawn on. */
	readonly element: HTMLElement;
	setSize(size: IBaseHalfBoardViewSize, pixelRatio: number): void;
	setColors(colors: IBaseHalfBoardPainterColors): void;
	/** Draws the list, in its order, as a look sees it. */
	draw(items: readonly BaseHalfBoardDrawItem[], look: IBaseHalfBoardLook): void;
}

/** A name is this many millimetres of the board high, and never smaller or larger on the screen than the two sizes after it, in pixels. */
const NAME_HEIGHT = 0.75;
const NAME_MIN_PIXELS = 9;
const NAME_MAX_PIXELS = 14;
/** How much of what is under a name's plate the plate covers, as in the picture. */
const NAME_PLATE_OPACITY = 0.6;
/** The mark of a finding and the ring around the place of one, in pixels of the screen. */
const MARK_RADIUS = 4;
/** The dark rim of a mark, which keeps it apart from a pad, whose colour is near a warning's. */
const MARK_RIM = 2.5;
const RING_RADIUS = 22;
const RING_WIDTH = 3;
const RING_RIM = 1.5;
/**
 * A lit light (docs/specs/board-running.md, "A run in the board view"): a
 * warm white, the board's own and the same under every theme, which the dark
 * board, the copper, and the pads all stand off from. Its glow reaches this
 * many times as far as its part does from its middle, and never less than so
 * many pixels; the glow is this strong at the middle and half that at the
 * part's rim.
 */
const LIGHT: readonly [number, number, number] = [255, 242, 196];
const LIGHT_GLOW_REACH = 2;
const LIGHT_GLOW_MIN_PIXELS = 12;
const LIGHT_GLOW_OPACITY = 0.7;
/** A pressed button has its place filled with the colour of what is selected, at this share. */
const PRESSED_OPACITY = 1 / 3;

function css(color: readonly [number, number, number], opacity = 1): string {
	return Color.Format.CSS.format(new Color(new RGBA(color[0], color[1], color[2], opacity)));
}

/**
 * Draws a board with the window's flat drawing (docs/specs/boards.md, "The
 * board view", "Drawing"): every shape is drawn anew at the pixels of the
 * screen for each look, so the board is sharp at every zoom. The board's own
 * colours are the ones its picture has, the same under every theme; nothing
 * is drawn behind the board, so Card Detail's background shows around it and
 * through its holes.
 */
export class BaseHalfBoardCanvasPainter implements IBaseHalfBoardViewPainter {

	readonly element: HTMLCanvasElement;
	private readonly context: CanvasRenderingContext2D;
	private size: IBaseHalfBoardViewSize = { width: 0, height: 0 };
	private pixelRatio = 1;
	private colors: IBaseHalfBoardPainterColors | undefined;
	private readonly inks: Record<Exclude<BaseHalfBoardInk, 'selected' | 'warning'>, string> = {
		board: css(BASEHALF_BOARD_PICTURE_BOARD),
		top: css(BASEHALF_BOARD_PICTURE_TOP),
		bottom: css(BASEHALF_BOARD_PICTURE_BOTTOM),
		pad: css(BASEHALF_BOARD_PICTURE_PAD),
		via: css(BASEHALF_BOARD_PICTURE_VIA),
		place: css(BASEHALF_BOARD_PICTURE_LINE)
	};
	private readonly name = css(BASEHALF_BOARD_PICTURE_NAME);
	private readonly faintName = css(BASEHALF_BOARD_PICTURE_NAME, 0.6);
	private readonly plate = css(BASEHALF_BOARD_PICTURE_NAME_PLATE, NAME_PLATE_OPACITY);
	private readonly dark = css(BASEHALF_BOARD_PICTURE_NAME_PLATE);

	constructor() {
		this.element = $('canvas.basehalf-board-view-canvas') as HTMLCanvasElement;
		const context = this.element.getContext('2d');
		if (!context) {
			throw new Error('The window gave no canvas to draw the board on.');
		}
		this.context = context;
	}

	setSize(size: IBaseHalfBoardViewSize, pixelRatio: number): void {
		this.size = size;
		this.pixelRatio = pixelRatio;
		// Setting the size clears the canvas, also to the same size: the view draws again after it.
		this.element.width = Math.max(1, Math.round(size.width * pixelRatio));
		this.element.height = Math.max(1, Math.round(size.height * pixelRatio));
	}

	setColors(colors: IBaseHalfBoardPainterColors): void {
		this.colors = colors;
	}

	dispose(): void {
		// The canvas gives its memory back when it has no size.
		this.element.width = this.element.height = 0;
		this.element.remove();
	}

	private ink(ink: BaseHalfBoardInk): string {
		if (ink === 'selected') {
			return this.colors?.selected ?? this.name;
		}
		if (ink === 'warning') {
			return this.colors?.warning ?? this.name;
		}
		return this.inks[ink];
	}

	draw(items: readonly BaseHalfBoardDrawItem[], look: IBaseHalfBoardLook): void {
		const context = this.context;
		const size = this.size;
		context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
		context.clearRect(0, 0, size.width, size.height);
		const at = (point: readonly [number, number]) => baseHalfBoardPointInView(look, size, point);
		const fontFamily = this.element.ownerDocument.defaultView?.getComputedStyle(this.element).fontFamily || 'sans-serif';
		const nameHeight = Math.max(NAME_MIN_PIXELS, Math.min(NAME_MAX_PIXELS, NAME_HEIGHT * look.scale));
		// Where the marks of findings are: a name that one would lie on stands under it, so that both can be read.
		const marks = items.flatMap(item => item.kind === 'mark' ? [at(item.at)] : []);
		const markReach = MARK_RADIUS + MARK_RIM + 1;
		for (const item of items) {
			switch (item.kind) {
				case 'shape':
					this.fill(item.shape.points.map(at), item.shape.radius * look.scale + item.grow, this.ink(item.ink));
					break;
				case 'pour': {
					// The rings of an island, its holes left out of it; the rim of what is selected is a line about them.
					context.beginPath();
					for (const ring of item.polygon) {
						ring.forEach((point, index) => {
							const place = at(point);
							if (index === 0) {
								context.moveTo(place.x, place.y);
							} else {
								context.lineTo(place.x, place.y);
							}
						});
						context.closePath();
					}
					context.globalAlpha = item.opacity;
					context.fillStyle = context.strokeStyle = this.ink(item.ink);
					if (item.grow > 0) {
						context.lineJoin = 'round';
						context.lineWidth = item.grow * 2;
						context.stroke();
					}
					context.fill('evenodd');
					context.globalAlpha = 1;
					break;
				}
				case 'hole':
					// What was drawn there is taken away, so that what is behind the board shows.
					context.globalCompositeOperation = 'destination-out';
					this.fill(item.shape.points.map(at), item.shape.radius * look.scale, this.dark);
					context.globalCompositeOperation = 'source-over';
					break;
				case 'place': {
					const points = item.points.map(at);
					if (points.length < 2) {
						break;
					}
					context.beginPath();
					points.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
					context.closePath();
					context.lineJoin = 'miter';
					context.lineWidth = item.width;
					context.setLineDash(item.dashed ? [4, 3] : []);
					context.strokeStyle = this.ink(item.ink);
					context.stroke();
					context.setLineDash([]);
					break;
				}
				case 'pressed': {
					context.globalAlpha = PRESSED_OPACITY;
					this.fill(item.points.map(at), 0, this.ink('selected'));
					context.globalAlpha = 1;
					break;
				}
				case 'light': {
					const points = item.points.map(at);
					const middle = at(item.at);
					const reach = Math.max(...points.map(point => Math.hypot(point.x - middle.x, point.y - middle.y)));
					const glow = Math.max(reach * LIGHT_GLOW_REACH, LIGHT_GLOW_MIN_PIXELS);
					const gradient = context.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, glow);
					gradient.addColorStop(0, css(LIGHT, LIGHT_GLOW_OPACITY * item.strength));
					gradient.addColorStop(Math.min(1, reach / glow), css(LIGHT, LIGHT_GLOW_OPACITY / 2 * item.strength));
					gradient.addColorStop(1, css(LIGHT, 0));
					context.fillStyle = gradient;
					context.beginPath();
					context.arc(middle.x, middle.y, glow, 0, Math.PI * 2);
					context.fill();
					this.fill(points, 0, css(LIGHT, item.strength));
					break;
				}
				case 'display':
					paintBaseHalfBoardDisplay(context, item.shown, [at(item.corners[0]), at(item.corners[1]), at(item.corners[2])], item.faint);
					break;
				case 'mark': {
					const point = at(item.at);
					for (const [radius, style] of [[MARK_RADIUS + MARK_RIM, this.dark], [MARK_RADIUS, this.ink('warning')]] as const) {
						context.beginPath();
						context.arc(point.x, point.y, radius, 0, Math.PI * 2);
						context.fillStyle = style;
						context.fill();
					}
					break;
				}
				case 'ring': {
					const point = at(item.at);
					// A dark line under the ring keeps it apart from copper of its own lightness.
					for (const [width, style] of [[RING_WIDTH + 2 * RING_RIM, this.dark], [RING_WIDTH, this.ink('warning')]] as const) {
						context.beginPath();
						context.arc(point.x, point.y, RING_RADIUS, 0, Math.PI * 2);
						context.lineWidth = width;
						context.strokeStyle = style;
						context.stroke();
					}
					break;
				}
				case 'name': {
					let point = at(item.at);
					context.font = `600 ${nameHeight}px ${fontFamily}`;
					context.textAlign = 'center';
					context.textBaseline = 'middle';
					const width = context.measureText(item.text).width;
					const covered = marks.find(mark => Math.abs(mark.x - point.x) < width / 2 + 3 + markReach && Math.abs(mark.y - point.y) < nameHeight / 2 + 2 + markReach);
					if (covered) {
						point = { x: point.x, y: covered.y + markReach + nameHeight / 2 + 3 };
					}
					context.fillStyle = this.plate;
					context.fillRect(Math.round(point.x - width / 2 - 3), Math.round(point.y - nameHeight / 2 - 2), Math.round(width + 6), Math.round(nameHeight + 4));
					context.fillStyle = item.faint ? this.faintName : this.name;
					context.fillText(item.text, point.x, point.y + 0.5);
					break;
				}
			}
		}
	}

	/** Fills a shape of the list: a point, a line piece, or a polygon, each grown by a radius, in pixels. */
	private fill(points: readonly IBaseHalfBoardViewPoint[], radius: number, style: string): void {
		const context = this.context;
		context.fillStyle = context.strokeStyle = style;
		if (points.length === 1) {
			context.beginPath();
			context.arc(points[0].x, points[0].y, Math.max(radius, 0.5), 0, Math.PI * 2);
			context.fill();
			return;
		}
		context.lineCap = context.lineJoin = 'round';
		context.lineWidth = Math.max(radius * 2, 1);
		context.beginPath();
		points.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
		if (points.length === 2) {
			context.stroke();
			return;
		}
		context.closePath();
		context.fill();
		if (radius > 0) {
			context.stroke();
		}
	}
}
