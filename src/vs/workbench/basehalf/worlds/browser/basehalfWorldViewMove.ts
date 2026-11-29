/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldView.css';
import { $, append } from '../../../../base/browser/dom.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldPointInView, IBaseHalfWorldViewPoint } from '../common/basehalfWorldLook.js';
import { BASEHALF_WORLD_ARROW_LENGTH, BaseHalfWorldAxis, baseHalfWorldArrowAt, baseHalfWorldBoxMiddle, baseHalfWorldMoveAlongAxis, formatBaseHalfWorldMove, snapBaseHalfWorldMove } from '../common/basehalfWorldMove.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { IBaseHalfWorldViewGrab } from './basehalfWorldViewGestures.js';

interface IDrag {
	readonly object: string;
	/** The place of the object's body in the list. */
	readonly body: number;
	readonly axis: BaseHalfWorldAxis;
	/** Where the arrows were when the drag began, and where the pointer was. */
	readonly origin: BaseHalfWorldVec3;
	readonly start: IBaseHalfWorldViewPoint;
	/** How far the object has moved along the axis, in millimetres. */
	distance: number;
	/** Escape put the object back: what the pointer does until it is let go moves nothing. */
	cancelled: boolean;
}

/**
 * The arrows that move the selected object of a world
 * (docs/specs/worlds.md, "Changing a world by hand", "Moving an object"):
 * three at the middle of its box, along `x`, `y`, and `z`. A drag of one
 * moves the object's body in the view along it, by whole tenths of a
 * millimetre or, with the zoom key held, by any amount, and says how far
 * beside the arrow. Letting go writes the object's `at`; Escape puts the
 * object back and writes nothing.
 *
 * A part of the world view: it keeps the drag, and reaches the look, the
 * scene, and the writing through `view`.
 */
export class BaseHalfWorldViewMove {

	private readonly distance: HTMLElement;
	private drag: IDrag | undefined;
	/** How far a body is drawn from where it was built, in millimetres: the eye stands that much farther back, so that it is before the body still. */
	reach = 0;

	constructor(private readonly view: BaseHalfWorldView) {
		this.distance = append(view.root, $('.basehalf-world-view-move-distance.hidden'));
		this.distance.setAttribute('data-testid', 'world-move-distance');
		this.distance.setAttribute('aria-hidden', 'true');
	}

	/** Whether an arrow is being dragged. */
	get dragging(): boolean {
		return !!this.drag && !this.drag.cancelled;
	}

	/**
	 * The middle of the box of the selected object, where its arrows are, and
	 * the place of its body in the list. An object that a pose of the joints
	 * moved, and a hidden one, have no arrows: an `at` written from where it
	 * is shown would move it another way than the file has it.
	 */
	private selected(): { readonly object: string; readonly body: number; readonly origin: BaseHalfWorldVec3 } | undefined {
		const selection = this.view.selection;
		const body = selection ? this.view.objects.findIndex(object => object.name === selection.object) : -1;
		if (body < 0 || this.view.movedInPose(body) || this.view.isHidden(selection!.object)) {
			return undefined;
		}
		const mesh = this.view.meshes[body];
		const origin = mesh ? baseHalfWorldBoxMiddle(mesh.positions) : undefined;
		return selection && origin ? { object: selection.object, body, origin } : undefined;
	}

	/** Tells the scene the arrows of what is selected now: after a selection and after a build. */
	update(): void {
		// A build drew the bodies where the file has them: a drag that still runs has nothing to hold on to.
		if (this.drag) {
			this.drag.cancelled = true;
			this.drag = undefined;
			this.distance.classList.add('hidden');
			this.view.root.removeAttribute('data-world-move');
		}
		this.reach = 0;
		const selected = this.selected();
		this.view.scene?.setArrows(selected ? { origin: selected.origin } : undefined);
		this.say(selected?.origin);
	}

	/** The look changed: the scene places the arrows anew when it draws, and what is said of them follows. */
	lookChanged(): void {
		if (!this.drag) {
			this.say(this.selected()?.origin);
		}
	}

	/** What a check of the window reads: where the arrows begin, in the view's pixels. */
	private say(origin: BaseHalfWorldVec3 | undefined): void {
		const look = this.view.look;
		const at = origin && look ? baseHalfWorldPointInView(look, this.view.size, origin) : undefined;
		if (at) {
			this.view.root.setAttribute('data-world-arrows', `${Math.round(at.x * 100) / 100} ${Math.round(at.y * 100) / 100}`);
		} else {
			this.view.root.removeAttribute('data-world-arrows');
		}
	}

	/** The main button went down: on an arrow, the drag is the arrow's. */
	press(at: IBaseHalfWorldViewPoint): IBaseHalfWorldViewGrab | undefined {
		const look = this.view.look;
		const selected = this.selected();
		if (!look || !selected || this.drag) {
			return undefined;
		}
		const axis = baseHalfWorldArrowAt(look, this.view.size, selected.origin, at);
		if (axis === undefined) {
			return undefined;
		}
		this.view.host.noteUserInteraction();
		const drag: IDrag = this.drag = { ...selected, axis, start: at, distance: 0, cancelled: false };
		this.show(drag);
		return {
			move: (to, free) => {
				const current = this.view.look;
				if (drag.cancelled || !current) {
					return;
				}
				const distance = snapBaseHalfWorldMove(baseHalfWorldMoveAlongAxis(current, axis, to.x - drag.start.x, to.y - drag.start.y), free);
				if (distance !== drag.distance) {
					drag.distance = distance;
					this.show(drag);
				}
			},
			end: completed => this.end(drag, completed)
		};
	}

	/** Escape while an arrow is dragged: the object goes back, and nothing is written. Answers whether a drag ran. */
	cancel(): boolean {
		const drag = this.drag;
		if (!drag || drag.cancelled) {
			return false;
		}
		drag.cancelled = true;
		this.putBack(drag);
		return true;
	}

	private offset(drag: IDrag): BaseHalfWorldVec3 {
		return [drag.axis === 0 ? drag.distance : 0, drag.axis === 1 ? drag.distance : 0, drag.axis === 2 ? drag.distance : 0];
	}

	/** Draws the object where the drag has it, with the one arrow that is dragged and the distance beside its point. */
	private show(drag: IDrag): void {
		const look = this.view.look;
		const offset = this.offset(drag);
		const origin: BaseHalfWorldVec3 = [drag.origin[0] + offset[0], drag.origin[1] + offset[1], drag.origin[2] + offset[2]];
		this.view.scene?.setBodyOffset(drag.body, drag.distance === 0 ? undefined : offset);
		this.view.scene?.setArrows({ origin, only: drag.axis });
		this.reach = Math.abs(drag.distance);
		if (look) {
			const length = BASEHALF_WORLD_ARROW_LENGTH / look.scale;
			const point = baseHalfWorldPointInView(look, this.view.size, [origin[0] + (drag.axis === 0 ? length : 0), origin[1] + (drag.axis === 1 ? length : 0), origin[2] + (drag.axis === 2 ? length : 0)]);
			this.distance.textContent = formatBaseHalfWorldMove(drag.distance);
			this.distance.classList.remove('hidden');
			// Beside the point of the arrow, and inside the view also when the arrow has left it.
			const size = this.view.size;
			const x = Math.max(4, Math.min(size.width - this.distance.offsetWidth - 4, point.x + 12));
			const y = Math.max(4, Math.min(size.height - this.distance.offsetHeight - 4, point.y - 10));
			this.distance.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
		}
		this.view.root.setAttribute('data-world-move', String(drag.distance));
		this.view.requestDraw();
	}

	private putBack(drag: IDrag): void {
		this.view.scene?.setBodyOffset(drag.body, undefined);
		this.distance.classList.add('hidden');
		this.view.root.removeAttribute('data-world-move');
		if (this.drag === drag) {
			this.drag = undefined;
		}
		this.update();
		this.view.requestDraw();
	}

	private end(drag: IDrag, completed: boolean): void {
		if (drag.cancelled) {
			if (this.drag === drag) {
				this.drag = undefined;
			}
			return;
		}
		this.distance.classList.add('hidden');
		this.view.root.removeAttribute('data-world-move');
		// A drag that was taken away, or that ends where it began, writes nothing.
		if (!completed || drag.distance === 0) {
			this.putBack(drag);
			return;
		}
		this.drag = undefined;
		// The body stays where the hand left it until the file with its new place is built.
		this.view.scene?.setArrows({ origin: [drag.origin[0] + this.offset(drag)[0], drag.origin[1] + this.offset(drag)[1], drag.origin[2] + this.offset(drag)[2]] });
		this.view.requestDraw();
		void this.view.writeMove(drag.object, drag.axis, drag.distance).then(problem => {
			if (problem !== undefined) {
				this.view.scene?.setBodyOffset(drag.body, undefined);
				this.update();
				this.view.requestDraw();
			}
		});
	}
}
