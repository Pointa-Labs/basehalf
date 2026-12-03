/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { getWindow, scheduleAtNextAnimationFrame } from '../../../../base/browser/dom.js';
import { Disposable, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { IAccessibilityService } from '../../../../platform/accessibility/common/accessibility.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import {
	BASEHALF_WORLD_MAX_ZOOM,
	BASEHALF_WORLD_MIN_ZOOM,
	BASEHALF_WORLD_ZOOM_STEP,
	baseHalfWorldAxisDirection,
	baseHalfWorldAxisOfLook,
	baseHalfWorldLookBetween,
	baseHalfWorldLookFrom,
	baseHalfWorldLookThrough,
	baseHalfWorldOpeningDirection,
	baseHalfWorldPlaceAt,
	baseHalfWorldScaleAt,
	baseHalfWorldZoom,
	fitBaseHalfWorldLook,
	IBaseHalfWorldAxisEnd,
	IBaseHalfWorldDirection,
	IBaseHalfWorldLook,
	IBaseHalfWorldViewPoint,
	isBaseHalfWorldInView,
	isBaseHalfWorldLookParallel,
	panBaseHalfWorldLook,
	turnBaseHalfWorldLook,
	zoomBaseHalfWorldLook
} from '../common/basehalfWorldLook.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';

/** A look that goes to its place is there after this long. */
const GO_MS = 200;
/** Steps of a scroll or a pinch that come within this time of each other are one gesture, while the pointer rests. */
const GESTURE_MS = 200;
/** The pointer rests while it stays within this many pixels. */
const REST_PIXELS = 4;

/**
 * The eye of the world view (docs/specs/worlds.md, "The world view", D215):
 * the look the world is seen with, and how a gesture, a key, Fit, a
 * double-click on an object, and the axes at the corner change it. A gesture
 * holds on to the point of the world that is under the pointer, or in the
 * middle of the view, when it begins. Fit, the look at one object, and a look
 * along an axis go to their place in a fifth of a second, and a gesture on the
 * way takes over.
 *
 * A part of the world view: it keeps the look, and reaches the bodies, the
 * size, and what is drawn through `view`.
 */
export class BaseHalfWorldViewEye extends Disposable {

	/** Nothing until the first bodies are fitted. */
	look: IBaseHalfWorldLook | undefined;
	/** The scale at which the whole world last fitted the view: the control's 100%. */
	private fitScale = 1;
	/** How far the eye of the last fit with near and far is, in pixels: a turn from a look along an axis gives that width back. */
	private focal: number | undefined;
	/** What the look was last fitted to, all that is shown or some objects, until a hand moves or zooms it. */
	private fitted: 'all' | readonly string[] | undefined;
	/** A look on its way, from one to another, with the point that stays where it is. */
	private going: { readonly from: IBaseHalfWorldLook; readonly to: IBaseHalfWorldLook; readonly pivot: BaseHalfWorldVec3 | undefined; readonly started: number } | undefined;
	private readonly frame = this._register(new MutableDisposable());
	/** The point a turn is about. */
	private pivot: BaseHalfWorldVec3 | undefined;
	/** The point of the world a move or a zoom holds on to, and until when the next step is of the same gesture. */
	private held: { readonly kind: 'pan' | 'zoom'; readonly at: IBaseHalfWorldViewPoint; readonly point: BaseHalfWorldVec3; until: number } | undefined;

	constructor(
		private readonly view: BaseHalfWorldView,
		@IAccessibilityService private readonly accessibilityService: IAccessibilityService
	) {
		super();
	}

	/** The zoom the control shows. */
	get zoom(): number {
		return this.look ? baseHalfWorldZoom(this.look, this.fitScale) : 1;
	}

	// --- what goes to its place

	/**
	 * Fits the world to the view from the direction it is seen from: the
	 * objects that are not hidden, where they are shown, in the room the panel
	 * leaves. A look straight along an axis stays one.
	 */
	fit(): void {
		this.fitAll(this.going?.to ?? this.look ?? baseHalfWorldOpeningDirection(), this.isParallel());
	}

	/** Fits objects to the view as Fit fits the world. 100% stays the size at which the whole world fits. */
	lookAt(objects: readonly string[]): void {
		const direction = this.going?.to ?? this.look;
		if (direction) {
			this.fitObjects(objects, direction, this.isParallel());
		}
	}

	/**
	 * Looks straight along an axis with the eye at an end of it, and from the
	 * other end when it is there already: at what the look was fitted to, or
	 * at all that is shown when that is in the view. Where a hand has gone into
	 * the world, what is in the middle of the view stays there, at its size.
	 */
	lookAlong(end: IBaseHalfWorldAxisEnd): void {
		const look = this.look;
		if (!look) {
			return;
		}
		const target = this.going?.to ?? look;
		const at = baseHalfWorldAxisOfLook(target);
		const there = at?.axis === end.axis && at.sign === end.sign;
		const direction = baseHalfWorldAxisDirection(there ? { axis: end.axis, sign: end.sign > 0 ? -1 : 1 } : end);
		const fitted = this.fitted ?? (isBaseHalfWorldInView(target, this.view.positions(), this.view.size, this.view.room()) ? 'all' : undefined);
		if (fitted && (fitted === 'all' ? this.fitAll(direction, true) : this.fitObjects(fitted, direction, true))) {
			return;
		}
		const pivot = this.middle(look);
		// The same picture, with its middle in the plane of the pivot: what is there keeps its size as the eye goes far away.
		const from = baseHalfWorldLookThrough(look, pivot);
		this.goTo({ ...baseHalfWorldLookFrom(from, direction, pivot), scale: this.within(from.scale), focal: Infinity }, { from, pivot });
	}

	/** Fits all that is shown from a direction. Answers whether there is something to fit, and room for it. */
	private fitAll(direction: IBaseHalfWorldDirection, parallel: boolean): boolean {
		const positions = this.view.positions();
		const size = this.view.size, room = this.view.room();
		const to = fitBaseHalfWorldLook(direction, positions, size, room, parallel);
		if (!to) {
			return false;
		}
		this.fitScale = to.scale;
		this.focal = (parallel ? fitBaseHalfWorldLook(direction, positions, size, room)?.focal : to.focal) ?? this.focal;
		this.fitted = 'all';
		this.goTo(to);
		return true;
	}

	private fitObjects(objects: readonly string[], direction: IBaseHalfWorldDirection, parallel: boolean): boolean {
		const to = fitBaseHalfWorldLook(direction, this.view.positions(objects), this.view.size, this.view.room(), parallel);
		if (!to) {
			return false;
		}
		this.focal = parallel ? this.focal : to.focal;
		this.fitted = objects;
		this.goTo({ ...to, scale: this.within(to.scale) });
		return true;
	}

	private isParallel(): boolean {
		const look = this.going?.to ?? this.look;
		return !!look && isBaseHalfWorldLookParallel(look);
	}

	private goTo(to: IBaseHalfWorldLook, about?: { readonly from: IBaseHalfWorldLook; readonly pivot: BaseHalfWorldVec3 }): void {
		this.stop();
		this.held = undefined;
		const from = about?.from ?? this.look;
		if (!from || this.accessibilityService.isMotionReduced()) {
			this.set(to);
			return;
		}
		this.going = { from, to, pivot: about?.pivot, started: this.now() };
		this.nextStep();
	}

	private nextStep(): void {
		this.frame.value = scheduleAtNextAnimationFrame(getWindow(this.view.root), () => {
			const going = this.going;
			if (!going) {
				return;
			}
			const gone = Math.min(1, (this.now() - going.started) / GO_MS);
			if (gone < 1) {
				this.set(baseHalfWorldLookBetween(going.from, going.to, gone * gone * (3 - 2 * gone), going.pivot));
				this.nextStep();
			} else {
				this.going = undefined;
				this.set(going.to);
			}
			// Drawn in the frame that moved the eye.
			this.view.drawNow();
		});
	}

	/** A gesture takes over from where the look is. */
	private stop(): void {
		this.going = undefined;
		this.frame.clear();
	}

	// --- gestures

	/**
	 * A turn begins. A look straight along an axis gets its near and far back:
	 * what is at the pivot keeps its place and its size.
	 */
	beginTurn(): void {
		this.stop();
		const look = this.look;
		if (!look) {
			return;
		}
		const pivot = this.pivot = this.middle(look);
		if (this.focal !== undefined && look.focal !== this.focal) {
			this.look = { ...baseHalfWorldLookThrough(look, pivot), focal: this.focal };
		}
	}

	turn(dx: number, dy: number): void {
		this.change(look => turnBaseHalfWorldLook(look, dx, dy, this.pivot));
	}

	/** A drag that began at a place is about to move the world. */
	beginPan(at: IBaseHalfWorldViewPoint): void {
		this.stop();
		this.held = undefined;
		this.hold('pan', at);
	}

	/** Moves the world, so that what was under the pointer stays under it: for a step of a scroll, the pointer rests at `at`. */
	pan(dx: number, dy: number, at?: IBaseHalfWorldViewPoint): void {
		this.stop();
		this.fitted = undefined;
		const point = at ? this.hold('pan', at) : this.held?.point;
		this.change(look => panBaseHalfWorldLook(look, dx, dy, point && baseHalfWorldScaleAt(look, point)));
	}

	/** The eye goes to what is under a place of the view, or away from it. */
	zoomAt(factor: number, at: IBaseHalfWorldViewPoint): void {
		this.stop();
		this.fitted = undefined;
		const point = this.hold('zoom', at);
		if (point) {
			this.change(look => zoomBaseHalfWorldLook(look, factor, point, this.limits()));
		}
	}

	/** One step larger for 1 and one smaller for -1, about the middle of the view. */
	zoomBy(steps: number): void {
		this.zoomAt(Math.pow(BASEHALF_WORLD_ZOOM_STEP, steps), { x: this.view.size.width / 2, y: this.view.size.height / 2 });
	}

	/** The point a gesture at a place holds on to: what is under the place when it begins, or else the place in the plane of the middle. */
	private hold(kind: 'pan' | 'zoom', at: IBaseHalfWorldViewPoint): BaseHalfWorldVec3 | undefined {
		const look = this.look;
		if (!look) {
			return undefined;
		}
		const now = this.now();
		const held = this.held;
		if (held?.kind === kind && now <= held.until && Math.hypot(at.x - held.at.x, at.y - held.at.y) <= REST_PIXELS) {
			held.until = now + GESTURE_MS;
			return held.point;
		}
		const point = this.view.pick(at)?.point ?? baseHalfWorldPlaceAt(look, this.view.size, at);
		this.held = { kind, at, point, until: now + GESTURE_MS };
		return point;
	}

	/**
	 * What a turn is about: the middle of what the look was fitted to, or,
	 * where a hand has gone, the body in the middle of the view, or else the
	 * middle of the bodies while it is before the eye.
	 */
	private middle(look: IBaseHalfWorldLook): BaseHalfWorldVec3 {
		const beforeTheEye = (point: BaseHalfWorldVec3 | undefined) => point && baseHalfWorldScaleAt(look, point) !== undefined ? point : undefined;
		const fitted = this.fitted && beforeTheEye(this.view.middleOfBodies(this.fitted === 'all' ? undefined : this.fitted));
		if (fitted) {
			return fitted;
		}
		const size = this.view.size;
		return this.view.pick({ x: size.width / 2, y: size.height / 2 })?.point ?? beforeTheEye(this.view.middleOfBodies()) ?? look.center;
	}

	private limits(): { readonly min: number; readonly max: number } {
		return { min: this.fitScale * BASEHALF_WORLD_MIN_ZOOM, max: this.fitScale * BASEHALF_WORLD_MAX_ZOOM };
	}

	private within(scale: number): number {
		const { min, max } = this.limits();
		return Math.max(min, Math.min(max, scale));
	}

	private change(change: (look: IBaseHalfWorldLook) => IBaseHalfWorldLook): void {
		if (this.look) {
			this.set(change(this.look));
		}
	}

	private set(look: IBaseHalfWorldLook): void {
		if (look !== this.look) {
			this.look = look;
			this.view.lookChanged();
		}
	}

	private now(): number {
		return getWindow(this.view.root).performance.now();
	}
}
