/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $ } from '../../../../base/browser/dom.js';
import { Color } from '../../../../base/common/color.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';
import { BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_SCHEMATIC_TEXT, baseHalfBoardSchematicBoxesMeet, baseHalfBoardSchematicShapeBox, BaseHalfBoardSchematicShape } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { IBaseHalfBoardViewSize } from '../common/basehalfBoardLook.js';
import { BaseHalfBoardSchematicDrawItem, BaseHalfBoardSchematicInk, BaseHalfBoardSchematicWeight } from '../common/basehalfBoardSchematicDrawing.js';
import { paintBaseHalfBoardDisplay } from './basehalfBoardDisplayPainting.js';
import { baseHalfBoardSchematicPointInView, IBaseHalfBoardSchematicLook } from '../common/basehalfBoardSchematicLook.js';

/** The colours of a schematic, as the theme has them, and the background its readings stand on. */
export interface IBaseHalfBoardSchematicColors extends Readonly<Record<BaseHalfBoardSchematicInk, string>> {
	readonly paper: string;
}

/** What draws a schematic in its view. Tests give one that needs no canvas. */
export interface IBaseHalfBoardSchematicPainter extends IDisposable {
	readonly element: HTMLElement;
	setSize(size: IBaseHalfBoardViewSize, pixelRatio: number): void;
	setColors(colors: IBaseHalfBoardSchematicColors): void;
	draw(items: readonly BaseHalfBoardSchematicDrawItem[], look: IBaseHalfBoardSchematicLook): void;
}

/** A line of a symbol is this many steps wide, a wire this many, and a strong wire half as wide again; never thinner than a pixel. */
const LINE = 0.07;
const WIRE = 0.09;
const STRONG = 1.6;
/** The pieces of a net that switches fast repeat every this many steps, and never more closely than this many pixels. */
const PULSE = 0.8;
const PULSE_LEAST = 10;
/** A text smaller than this many pixels is not drawn: it could not be read, and the sheet is zoomed in to read it. */
const LEAST_TEXT = 2;
/** A font of one width has its capitals about this share of its size high. */
const CAPITALS = 0.72;
/** The mark of a finding and the ring around the place of one, in pixels of the screen, as the board view draws them. */
const MARK_RADIUS = 4;
const RING_RADIUS = 22;
const RING_WIDTH = 3;

/**
 * Draws a schematic with the window's flat drawing (docs/specs/schematic.md,
 * "The projection"): every shape anew at the pixels of the screen for each
 * look, in the theme's colours, on Card Detail's own background. What lies
 * outside the view is not drawn.
 */
export class BaseHalfBoardSchematicCanvasPainter implements IBaseHalfBoardSchematicPainter {

	readonly element: HTMLCanvasElement;
	private readonly context: CanvasRenderingContext2D;
	private size: IBaseHalfBoardViewSize = { width: 0, height: 0 };
	private pixelRatio = 1;
	private colors: IBaseHalfBoardSchematicColors | undefined;
	private fontFamily: string | undefined;

	constructor() {
		this.element = $('canvas.basehalf-board-view-canvas') as HTMLCanvasElement;
		const context = this.element.getContext('2d');
		if (!context) {
			throw new Error('The window gave no canvas to draw the schematic on.');
		}
		this.context = context;
	}

	setSize(size: IBaseHalfBoardViewSize, pixelRatio: number): void {
		this.size = size;
		this.pixelRatio = pixelRatio;
		this.element.width = Math.max(1, Math.round(size.width * pixelRatio));
		this.element.height = Math.max(1, Math.round(size.height * pixelRatio));
	}

	setColors(colors: IBaseHalfBoardSchematicColors): void {
		this.colors = colors;
	}

	dispose(): void {
		this.element.width = this.element.height = 0;
		this.element.remove();
	}

	draw(items: readonly BaseHalfBoardSchematicDrawItem[], look: IBaseHalfBoardSchematicLook): void {
		const context = this.context;
		const colors = this.colors;
		context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
		context.clearRect(0, 0, this.size.width, this.size.height);
		if (!colors) {
			return;
		}
		// The editor's font of one width, whose letters take the room the layout kept for them.
		this.fontFamily ??= (this.element.ownerDocument.defaultView?.getComputedStyle(this.element).getPropertyValue('--monaco-monospace-font').trim() || 'Menlo, Consolas, "DejaVu Sans Mono", monospace');
		const at = (point: BaseHalfBoardVec2) => baseHalfBoardSchematicPointInView(look, this.size, point);
		// What the view shows of the sheet, with a margin, in steps.
		const half = [this.size.width / 2 / look.scale + 2, this.size.height / 2 / look.scale + 2];
		const shown = [look.center[0] - half[0], look.center[1] - half[1], look.center[0] + half[0], look.center[1] + half[1]] as const;
		const widthOf = (weight: BaseHalfBoardSchematicWeight) => weight === 'line' ? Math.max(1, LINE * look.scale) : weight === 'wire' ? Math.max(1.25, WIRE * look.scale) : Math.max(2, WIRE * STRONG * look.scale);
		context.lineCap = 'round';
		context.lineJoin = 'round';
		for (const item of items) {
			switch (item.kind) {
				case 'shape': {
					if (!baseHalfBoardSchematicBoxesMeet(baseHalfBoardSchematicShapeBox(item.shape), shown)) {
						break;
					}
					const ink = colors[item.ink];
					context.globalAlpha = item.ink === 'unknown' ? 0.55 : 1;
					if (item.pulses !== undefined) {
						// A net that switches fast: pieces of a step, high its share of the time, over the line of a low net.
						const period = Math.max(PULSE_LEAST, PULSE * look.scale);
						context.setLineDash([item.pulses * period, (1 - item.pulses) * period]);
					} else {
						context.setLineDash(item.dashed ? [Math.max(3, 0.25 * look.scale), Math.max(2, 0.18 * look.scale)] : []);
					}
					this.shape(item.shape, ink, widthOf(item.weight), look, at);
					context.setLineDash([]);
					context.globalAlpha = 1;
					break;
				}
				case 'light': {
					const middle = at(item.at);
					const reach = Math.max(item.radius * look.scale, 10);
					const gradient = context.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, reach);
					gradient.addColorStop(0, withAlpha(colors.lit, 0.55 * item.strength));
					gradient.addColorStop(1, withAlpha(colors.lit, 0));
					context.fillStyle = gradient;
					context.beginPath();
					context.arc(middle.x, middle.y, reach, 0, Math.PI * 2);
					context.fill();
					context.globalAlpha = item.strength;
					context.fillStyle = colors.lit;
					this.path(item.polygon.map(at), true);
					context.fill();
					context.globalAlpha = 1;
					break;
				}
				case 'display':
					paintBaseHalfBoardDisplay(context, item.shown, [at(item.corners[0]), at(item.corners[1]), at(item.corners[2])]);
					break;
				case 'turning': {
					// Three quarters of a circle around the motor and an arrowhead at its end, the way it turns, in the colour of the
					// sheet's lines: neither a level nor a selection.
					const middle = at(item.at);
					const radius = item.radius * look.scale;
					const width = widthOf('line');
					context.strokeStyle = context.fillStyle = colors.line;
					context.lineWidth = width;
					const start = -Math.PI * 0.75, end = start + Math.PI * 1.5;
					context.beginPath();
					context.arc(middle.x, middle.y, radius, item.forward ? start : end, item.forward ? end : start, !item.forward);
					context.stroke();
					const tip = item.forward ? end : start;
					const point = { x: middle.x + radius * Math.cos(tip), y: middle.y + radius * Math.sin(tip) };
					// Along the circle the way it turns: with the clock as the screen is seen for forward.
					const along = item.forward ? { x: -Math.sin(tip), y: Math.cos(tip) } : { x: Math.sin(tip), y: -Math.cos(tip) };
					const size = Math.max(5, 0.3 * look.scale);
					context.beginPath();
					context.moveTo(point.x + along.x * size, point.y + along.y * size);
					context.lineTo(point.x - along.y * size * 0.55, point.y + along.x * size * 0.55);
					context.lineTo(point.x + along.y * size * 0.55, point.y - along.x * size * 0.55);
					context.closePath();
					context.fill();
					break;
				}
				case 'reading': {
					const type = BASEHALF_SCHEMATIC_TEXT.normal;
					const size = type.height * look.scale / CAPITALS;
					if (size < LEAST_TEXT) {
						break;
					}
					const place = at(item.at);
					context.font = `${size}px ${this.fontFamily}`;
					const width = context.measureText(item.text).width;
					const left = item.align === 'left' ? place.x : item.align === 'center' ? place.x - width / 2 : place.x - width;
					// On a plate of the background, so that it reads over a wire.
					context.fillStyle = colors.paper;
					context.fillRect(left - 2, place.y - type.height * look.scale - 2, width + 4, (type.height + type.descent) * look.scale + 4);
					context.fillStyle = colors[item.ink];
					context.textAlign = 'left';
					context.textBaseline = 'alphabetic';
					context.fillText(item.text, left, place.y);
					break;
				}
				case 'mark': {
					const point = at(item.at);
					context.fillStyle = colors.paper;
					context.beginPath();
					context.arc(point.x, point.y, MARK_RADIUS + 2, 0, Math.PI * 2);
					context.fill();
					context.fillStyle = colors.warning;
					context.beginPath();
					context.arc(point.x, point.y, MARK_RADIUS, 0, Math.PI * 2);
					context.fill();
					break;
				}
				case 'ring': {
					const point = at(item.at);
					context.strokeStyle = colors.warning;
					context.lineWidth = RING_WIDTH;
					context.beginPath();
					context.arc(point.x, point.y, RING_RADIUS, 0, Math.PI * 2);
					context.stroke();
					break;
				}
			}
		}
	}

	private path(points: readonly { readonly x: number; readonly y: number }[], close: boolean): void {
		const context = this.context;
		context.beginPath();
		points.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
		if (close) {
			context.closePath();
		}
	}

	private shape(shape: BaseHalfBoardSchematicShape, ink: string, width: number, look: IBaseHalfBoardSchematicLook, at: (point: BaseHalfBoardVec2) => { readonly x: number; readonly y: number }): void {
		const context = this.context;
		context.strokeStyle = context.fillStyle = ink;
		context.lineWidth = width;
		switch (shape.kind) {
			case 'line':
				this.path(shape.points.map(at), false);
				context.stroke();
				break;
			case 'polygon':
				this.path(shape.points.map(at), true);
				if (shape.fill) {
					context.fill();
				} else {
					context.stroke();
				}
				break;
			case 'circle': {
				const middle = at(shape.at);
				context.beginPath();
				context.arc(middle.x, middle.y, Math.max(0.5, shape.radius * look.scale), 0, Math.PI * 2);
				if (shape.fill) {
					context.fill();
				} else {
					context.stroke();
				}
				break;
			}
			case 'arc': {
				// Counter to the clock as the sheet is seen: the screen's angles go the other way.
				const middle = at(shape.at);
				context.beginPath();
				context.arc(middle.x, middle.y, shape.radius * look.scale, -shape.from * Math.PI / 180, -shape.to * Math.PI / 180, true);
				context.stroke();
				break;
			}
			case 'text': {
				const type = BASEHALF_SCHEMATIC_TEXT[shape.size];
				const size = type.height * look.scale / CAPITALS;
				if (size < LEAST_TEXT) {
					break;
				}
				const place = at(shape.at);
				context.font = `${shape.role === 'name' ? '600 ' : ''}${size}px ${this.fontFamily}`;
				context.textAlign = shape.align;
				context.textBaseline = 'alphabetic';
				context.fillText(shape.text, place.x, place.y);
				break;
			}
		}
	}
}

/** A colour of the theme, as the view gives it, with a share of its opacity. */
function withAlpha(color: string, alpha: number): string {
	const parsed = Color.Format.CSS.parseHex(color);
	return parsed ? Color.Format.CSS.format(parsed.transparent(alpha)) : color;
}
