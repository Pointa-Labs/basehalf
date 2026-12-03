/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewHandle.css';
import { $, append } from '../../../../base/browser/dom.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import {
	BASEHALF_WORLD_AXES,
	baseHalfWorldHandle,
	BaseHalfWorldHandleChange,
	BaseHalfWorldHandleDrag,
	baseHalfWorldHandleMatrix,
	baseHalfWorldHandlePartAt,
	BaseHalfWorldHandleSides,
	formatBaseHalfWorldHandleChange,
	IBaseHalfWorldHandle,
	IBaseHalfWorldHandlePart,
	isBaseHalfWorldHandleChangeNothing
} from '../common/basehalfWorldHandle.js';
import { BaseHalfWorldMatrix, baseHalfWorldMatrixAfter } from '../common/basehalfWorldJoints.js';
import { baseHalfWorldLookAxes, IBaseHalfWorldViewPoint } from '../common/basehalfWorldLook.js';
import { baseHalfWorldBoxesMiddle } from '../common/basehalfWorldLooking.js';
import { baseHalfWorldSelectedObjects } from '../common/basehalfWorldViewState.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { BASEHALF_WORLD_CLICK_SLOP, IBaseHalfWorldViewGrab } from './basehalfWorldViewGestures.js';

/** What the handle moves: the selected objects, the places of their bodies in the list, and the middle of the box around them. */
interface IHeld {
	readonly objects: readonly string[];
	readonly bodies: readonly number[];
	readonly origin: BaseHalfWorldVec3;
}

/** A drag of a part of the handle, from the press on. */
interface IDrag extends IHeld {
	readonly part: IBaseHalfWorldHandlePart;
	/** On which side of the middle the squares were when it began, and stay. */
	readonly sides: BaseHalfWorldHandleSides;
	readonly drag: BaseHalfWorldHandleDrag;
	/** How the bodies were moved by drags whose file is not built yet, when this one began. */
	readonly before: ReadonlyMap<number, BaseHalfWorldMatrix>;
	/** What it did so far, and where the pointer is: nothing while the pointer has gone no farther than a click does. */
	done: { readonly change: BaseHalfWorldHandleChange; readonly at: IBaseHalfWorldViewPoint } | undefined;
}

/** A part as it is drawn: a rim, and the part's own colour over it. */
interface IDrawnPart {
	readonly part: IBaseHalfWorldHandlePart;
	readonly element: SVGGElement;
	readonly rim: SVGPathElement;
	readonly mark: SVGPathElement;
	drawn: string;
}

/** The label stands this far from the place of the handle it belongs to, and from the edges of the view. */
const LABEL_BESIDE = 12;
const LABEL_ABOVE = 10;
const LABEL_INSIDE = 4;

function isSame(one: IBaseHalfWorldHandlePart | undefined, other: IBaseHalfWorldHandlePart | undefined): boolean {
	return one?.kind === other?.kind && one?.axis === other?.axis;
}

/** A line through places of the view, as a path writes it. */
function line(points: readonly IBaseHalfWorldViewPoint[]): string {
	return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join('');
}

/**
 * The handle that moves and turns what is selected in a world
 * (docs/specs/worlds.md, "Changing a world by hand", "Moving and turning an
 * object", D215): its arrows, squares, and rings at the middle of the box
 * around the selected objects. A drag of one moves or turns their bodies in
 * the view and says beside it how far; letting go writes their places into
 * the file, and Escape puts them back and writes nothing. A press that goes
 * no farther than a click is a click on what lies under the handle.
 *
 * It is drawn over the world in a drawing of its own, so that nothing of the
 * world hides it. A part of the world view: it keeps the drag and how bodies
 * are moved until their file is built, and reaches the look, the bodies, and
 * the writing through `view`.
 */
export class BaseHalfWorldViewHandle {

	private readonly drawing: SVGSVGElement;
	private readonly label: HTMLElement;
	private readonly parts: IDrawnPart[] = [];
	private arrowOrder = '';
	private drag: IDrag | undefined;
	/** How bodies are moved by a hand, by their places, until the world is built from the file that says so. */
	private readonly shifts = new Map<number, BaseHalfWorldMatrix>();
	/** The moves of the bodies with the shifts, as they were worked out last. */
	private shifted: { readonly of: readonly (BaseHalfWorldMatrix | undefined)[]; readonly moves: readonly (BaseHalfWorldMatrix | undefined)[] } | undefined;
	/** Counts the times the bodies were set anew. */
	private bodies = 0;
	/** The handle as it is drawn now. */
	private shown: IBaseHalfWorldHandle | undefined;
	/** The part the pointer is over. */
	private pointed: IBaseHalfWorldHandlePart | undefined;

	constructor(private readonly view: BaseHalfWorldView) {
		this.drawing = view.stageElement.appendChild($.SVG<SVGSVGElement>('svg', { class: 'basehalf-world-view-handle hidden', 'aria-hidden': 'true' }));
		for (const kind of ['ring', 'square', 'arrow'] as const) {
			for (const axis of BASEHALF_WORLD_AXES) {
				const element = this.drawing.appendChild($.SVG<SVGGElement>('g', { class: `${kind} ${'xyz'[axis]} hidden` }));
				this.parts.push({
					part: { kind, axis }, element, drawn: '',
					rim: element.appendChild($.SVG<SVGPathElement>('path', { class: 'rim' })),
					mark: element.appendChild($.SVG<SVGPathElement>('path', { class: 'mark' }))
				});
			}
		}
		this.label = append(view.stageElement, $('.basehalf-world-view-handle-label.hidden'));
		this.label.setAttribute('data-testid', 'world-handle-label');
		this.label.setAttribute('aria-hidden', 'true');
	}

	/** Whether a part of the handle is being dragged. */
	get dragging(): boolean {
		return !!this.drag?.done;
	}

	/** How each body is moved, by its place, with what a hand moved it by that the built file does not have yet. */
	withShifts(moves: readonly (BaseHalfWorldMatrix | undefined)[]): readonly (BaseHalfWorldMatrix | undefined)[] {
		if (this.shifts.size === 0) {
			return moves;
		}
		if (this.shifted?.of !== moves) {
			const next = [...moves];
			for (const [body, shift] of this.shifts) {
				const move = next[body];
				next[body] = move ? baseHalfWorldMatrixAfter(move, shift) : shift;
			}
			this.shifted = { of: moves, moves: next };
		}
		return this.shifted.moves;
	}

	/**
	 * What the handle moves now. Nothing has a handle while the view is in
	 * Run. Neither has an object that a pose of the joints moved, since its
	 * place is written where the file has it, a hidden one, and one without a
	 * body; nor do several while one of them has none.
	 */
	private held(): IHeld | undefined {
		const objects = baseHalfWorldSelectedObjects(this.view.selection);
		if (objects.length === 0 || this.view.states.inRun) {
			return undefined;
		}
		const bodies: number[] = [];
		for (const name of objects) {
			const body = this.view.objects.findIndex(object => object.name === name);
			if (body < 0 || this.view.movedInPose(body) || this.view.isHidden(name)) {
				return undefined;
			}
			bodies.push(body);
		}
		const boxes = bodies.map(body => this.view.boxOf(body));
		const origin = boxes.every(box => !!box) ? baseHalfWorldBoxesMiddle(boxes) : undefined;
		return origin && { objects, bodies, origin };
	}

	// --- what changes around it

	/** The bodies were set anew, as a build or a pose has them: a drag has nothing to hold on to any more. */
	bodiesSet(): void {
		this.bodies++;
		this.drag = undefined;
		this.shifts.clear();
		this.shifted = undefined;
	}

	/** What is selected, hidden, or posed changed, or the state of the view. */
	update(): void {
		const held = this.held();
		if (this.drag && (!held || held.objects.join('\n') !== this.drag.objects.join('\n'))) {
			this.putBack(this.drag);
			return;
		}
		this.place();
	}

	/** The look changed, or the size of the view. */
	lookChanged(): void {
		this.place();
	}

	/** The pointer is at a place of the view, or has left it: the part a press would take is drawn stronger, and the one that is dragged. */
	hover(at: IBaseHalfWorldViewPoint | undefined): void {
		const pointed = this.drag ? this.drag.part : at && this.shown ? baseHalfWorldHandlePartAt(this.shown, at) : undefined;
		if (!isSame(pointed, this.pointed)) {
			this.pointed = pointed;
			this.place();
		}
	}

	// --- a drag

	/** The main button went down: on a part of the handle, the drag is the handle's. */
	press(at: IBaseHalfWorldViewPoint): IBaseHalfWorldViewGrab | undefined {
		const look = this.view.look;
		const held = this.held();
		const handle = look && held ? baseHalfWorldHandle(look, this.view.size, held.origin) : undefined;
		const part = handle && baseHalfWorldHandlePartAt(handle, at);
		if (!look || !held || !part || this.drag) {
			return undefined;
		}
		const drag: IDrag = this.drag = { ...held, part, sides: handle.sides, drag: new BaseHalfWorldHandleDrag(part, held.origin, look, this.view.size, at), before: new Map(this.shifts), done: undefined };
		return {
			clicksThrough: true,
			move: (to, free) => {
				const current = this.view.look;
				if (this.drag !== drag || !current) {
					return;
				}
				if (!drag.done) {
					if (Math.hypot(to.x - at.x, to.y - at.y) <= BASEHALF_WORLD_CLICK_SLOP) {
						return;
					}
					this.view.host.noteUserInteraction();
				}
				drag.done = { change: drag.drag.to(current, this.view.size, to, free), at: to };
				this.moveBodies(drag);
			},
			end: completed => this.end(drag, completed)
		};
	}

	/** Escape while the handle is dragged: what it moved goes back, and nothing is written. Answers whether something was dragged. */
	cancel(): boolean {
		const drag = this.drag;
		if (!drag?.done) {
			return false;
		}
		this.putBack(drag);
		return true;
	}

	/** Draws the bodies where the drag has them. */
	private moveBodies(drag: IDrag): void {
		this.shifts.clear();
		for (const [body, shift] of drag.before) {
			this.shifts.set(body, shift);
		}
		const change = drag.done?.change;
		if (change && !isBaseHalfWorldHandleChangeNothing(change)) {
			const matrix = baseHalfWorldHandleMatrix(change, drag.origin);
			for (const body of drag.bodies) {
				const before = drag.before.get(body);
				this.shifts.set(body, before ? baseHalfWorldMatrixAfter(before, matrix) : matrix);
			}
		}
		this.shifted = undefined;
		this.view.bodiesMovedByHand();
		this.place();
	}

	/** The drag ends, and what it moved goes back. One that the pointer has not begun moved nothing. */
	private putBack(drag: IDrag): void {
		this.drag = undefined;
		if (drag.done) {
			drag.done = undefined;
			this.moveBodies(drag);
		} else {
			this.place();
		}
	}

	private end(drag: IDrag, completed: boolean): void {
		// A drag that Escape, or the bodies set anew, ended already.
		if (this.drag !== drag) {
			return;
		}
		const change = drag.done?.change;
		// One that was taken away, that ends where it began, or that was no drag, writes nothing.
		if (!completed || !change || isBaseHalfWorldHandleChangeNothing(change)) {
			this.putBack(drag);
			return;
		}
		this.drag = undefined;
		// The bodies stay where the hand left them until the world is built from the file.
		this.place();
		const bodies = this.bodies;
		void this.view.writePlaces(drag.objects, baseHalfWorldHandleMatrix(change, drag.origin), !!change.turn).then(problem => {
			if (problem !== undefined && bodies === this.bodies && !this.view.isDisposed) {
				// Nothing was written: they go back where the file has them.
				this.drag = undefined;
				this.shifts.clear();
				this.shifted = undefined;
				this.view.bodiesMovedByHand();
				this.place();
			}
		});
	}

	// --- what is drawn

	/** Where the middle of the handle is now: where a drag has moved it, or at the middle of what it moves. */
	private origin(): BaseHalfWorldVec3 | undefined {
		const drag = this.drag;
		if (!drag) {
			return this.held()?.origin;
		}
		const move = drag.done?.change.move;
		return move ? [drag.origin[0] + move[0], drag.origin[1] + move[1], drag.origin[2] + move[2]] : drag.origin;
	}

	/** Draws the handle for the look that is now: the one part that is dragged, or all of it. */
	private place(): void {
		const look = this.view.look;
		const origin = this.origin();
		const handle = this.shown = look && origin ? baseHalfWorldHandle(look, this.view.size, origin, this.drag?.sides) : undefined;
		this.drawing.classList.toggle('hidden', !handle);
		const done = this.drag?.done;
		for (const drawn of this.parts) {
			const path = handle && (!done || isSame(this.drag?.part, drawn.part)) ? this.pathOf(handle, drawn.part) : '';
			if (path !== drawn.drawn) {
				drawn.drawn = path;
				drawn.rim.setAttribute('d', path);
				drawn.mark.setAttribute('d', path);
				drawn.element.classList.toggle('hidden', path === '');
			}
			drawn.element.classList.toggle('pointed', isSame(this.pointed, drawn.part));
		}
		const root = this.view.root;
		if (look && handle) {
			// The arrow that points most towards the eye is drawn over the others.
			const { toEye } = baseHalfWorldLookAxes(look);
			const arrows = this.parts.filter(drawn => drawn.part.kind === 'arrow').sort((one, other) => toEye[one.part.axis] - toEye[other.part.axis]);
			const order = arrows.map(drawn => drawn.part.axis).join('');
			if (order !== this.arrowOrder) {
				this.arrowOrder = order;
				this.drawing.append(...arrows.map(drawn => drawn.element));
			}
			// What a check of the window reads: where the middle of the handle is in the view.
			root.setAttribute('data-world-handle', `${Math.round(handle.middle.x * 100) / 100} ${Math.round(handle.middle.y * 100) / 100}`);
		} else {
			root.removeAttribute('data-world-handle');
		}
		this.placeLabel(handle);
	}

	private pathOf(handle: IBaseHalfWorldHandle, part: IBaseHalfWorldHandlePart): string {
		if (part.kind === 'arrow') {
			const arrow = handle.arrows.find(each => each.axis === part.axis);
			return arrow ? `${line([arrow.from, arrow.to])}${line([arrow.to, arrow.head[0], arrow.head[1]])}Z` : '';
		}
		if (part.kind === 'square') {
			const square = handle.squares.find(each => each.axis === part.axis);
			return square ? `${line(square.corners)}Z` : '';
		}
		const ring = handle.rings.find(each => each.axis === part.axis);
		return ring ? line(ring.points) : '';
	}

	/** What a drag did stands beside the part that is dragged, inside the view also when the part has left it. */
	private placeLabel(handle: IBaseHalfWorldHandle | undefined): void {
		const drag = this.drag;
		const done = drag?.done;
		const root = this.view.root;
		if (!drag || !done) {
			this.label.classList.add('hidden');
			root.removeAttribute('data-world-handle-change');
			return;
		}
		const text = formatBaseHalfWorldHandleChange(drag.part, done.change);
		this.label.textContent = text;
		root.setAttribute('data-world-handle-change', text);
		const { kind, axis } = drag.part;
		const nearest = (points: readonly IBaseHalfWorldViewPoint[]) => points.reduce<IBaseHalfWorldViewPoint | undefined>((near, point) => !near || Math.hypot(point.x - done.at.x, point.y - done.at.y) < Math.hypot(near.x - done.at.x, near.y - done.at.y) ? point : near, undefined);
		const beside = kind === 'arrow' ? handle?.arrows.find(each => each.axis === axis)?.to
			: kind === 'square' ? handle?.squares.find(each => each.axis === axis)?.corners[2]
				: nearest(handle?.rings.find(each => each.axis === axis)?.points ?? []);
		const at = beside ?? handle?.middle;
		this.label.classList.toggle('hidden', !at);
		if (at) {
			const size = this.view.size;
			const x = Math.max(LABEL_INSIDE, Math.min(size.width - this.label.offsetWidth - LABEL_INSIDE, at.x + LABEL_BESIDE));
			const y = Math.max(LABEL_INSIDE, Math.min(size.height - this.label.offsetHeight - LABEL_INSIDE, at.y - LABEL_ABOVE));
			this.label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
		}
	}
}
