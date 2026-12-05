/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewPull.css';
import { $ } from '../../../../base/browser/dom.js';
import { localize } from '../../../../nls.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_HAND_FORCE } from '../../../../platform/basehalfWorlds/common/basehalfWorldHand.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix } from '../common/basehalfWorldJoints.js';
import { baseHalfWorldPointInView, IBaseHalfWorldViewPoint } from '../common/basehalfWorldLook.js';
import { baseHalfWorldPullPlace } from '../common/basehalfWorldPull.js';
import type { IBaseHalfWorldRun } from '../common/basehalfWorldRunService.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { BASEHALF_WORLD_CLICK_SLOP, IBaseHalfWorldViewGrab } from './basehalfWorldViewGestures.js';

/** What a hand has of a world that runs. */
interface IHeld {
	readonly run: IBaseHalfWorldRun;
	readonly object: string;
	readonly body: number;
	/** The point the hand took, where its body was built, and where the world had it when the run began. */
	readonly built: BaseHalfWorldVec3;
	readonly atRun: BaseHalfWorldVec3;
	/** Where the pointer went down, and where the hand pulls the point to now: nothing until the pointer moved. */
	readonly from: IBaseHalfWorldViewPoint;
	to: BaseHalfWorldVec3 | undefined;
	/** The force the hand gives, in newtons, as the run last told it. */
	force: number | undefined;
}

/**
 * A person's hand in a world that runs (docs/specs/world-running.md, "A run
 * in the world view", D217): the pointer takes a body that the run moves at
 * the point under it and pulls that point after it, with a person's force,
 * a dot marks the point it has, a line from the dot to the pointer shows how
 * far the hand is ahead of what it pulls, and beside the pointer stands the
 * force the hand gives.
 */
export class BaseHalfWorldViewPull {
	private readonly drawing: SVGSVGElement;
	private readonly line: SVGLineElement;
	private readonly point: SVGCircleElement;
	private readonly force: SVGTextElement;
	private held: IHeld | undefined;

	constructor(private readonly view: BaseHalfWorldView) {
		this.drawing = view.stageElement.appendChild($.SVG<SVGSVGElement>('svg', { class: 'basehalf-world-view-pull hidden', 'aria-hidden': 'true' }));
		this.line = this.drawing.appendChild($.SVG<SVGLineElement>('line'));
		this.point = this.drawing.appendChild($.SVG<SVGCircleElement>('circle', { r: '3.5' }));
		this.force = this.drawing.appendChild($.SVG<SVGTextElement>('text'));
	}

	/** The object the hand has, once it pulls. */
	get object(): string | undefined {
		return this.held?.to ? this.held.object : undefined;
	}

	/**
	 * The hand takes a body at the place it was met. It pulls from the
	 * pointer's first move on; a press that is let go where it began is a
	 * click, which takes nothing.
	 */
	take(run: IBaseHalfWorldRun, object: string, body: number, built: BaseHalfWorldVec3, atRun: BaseHalfWorldMatrix | undefined, from: IBaseHalfWorldViewPoint): IBaseHalfWorldViewGrab {
		this.letGo();
		const held: IHeld = this.held = { run, object, body, built, atRun: atRun ? applyBaseHalfWorldMatrix(atRun, built) : built, from, to: undefined, force: undefined };
		return {
			clicksThrough: true,
			move: at => {
				if (this.held !== held || (!held.to && Math.hypot(at.x - held.from.x, at.y - held.from.y) <= BASEHALF_WORLD_CLICK_SLOP)) {
					return;
				}
				const look = this.view.look;
				const to = look && baseHalfWorldPullPlace(look, this.view.size, at, this.now(held));
				if (!to) {
					return;
				}
				if (!held.to) {
					this.view.host.noteUserInteraction();
					this.view.stageElement.classList.add('pulling');
					this.view.root.setAttribute('data-world-pulled', held.object);
				}
				held.to = to;
				run.pull({ object: held.object, point: held.atRun, to });
				this.show();
			},
			end: () => {
				if (this.held === held) {
					this.letGo();
				}
			}
		};
	}

	/** The hand lets go: of a run that ended too, which hears nothing. */
	letGo(): void {
		const held = this.held;
		this.held = undefined;
		if (held?.to) {
			held.run.pull(undefined);
			this.view.stageElement.classList.remove('pulling');
			this.view.root.removeAttribute('data-world-pulled');
		}
		this.show();
	}

	/** The run tells the force the hand gives, in newtons: shown beside the pointer for as long as the hand pulls. */
	given(force: number): void {
		if (this.held?.to) {
			this.held.force = force;
			this.show();
		}
	}

	/** Where the point the hand took is drawn now. */
	private now(held: IHeld): BaseHalfWorldVec3 {
		const move = this.view.shownMoves()[held.body];
		return move ? applyBaseHalfWorldMatrix(move, held.built) : held.built;
	}

	/** Draws the dot at the point the hand took and the line from it to where the hand pulls it: after a frame of the run, and after the pointer moved. */
	show(): void {
		const held = this.held;
		const look = this.view.look;
		const from = held?.to && look ? baseHalfWorldPointInView(look, this.view.size, this.now(held)) : undefined;
		const to = held?.to && look ? baseHalfWorldPointInView(look, this.view.size, held.to) : undefined;
		this.drawing.classList.toggle('hidden', !from || !to);
		if (!from || !to) {
			this.force.textContent = '';
		} else {
			this.line.setAttribute('x1', from.x.toFixed(1));
			this.line.setAttribute('y1', from.y.toFixed(1));
			this.line.setAttribute('x2', to.x.toFixed(1));
			this.line.setAttribute('y2', to.y.toFixed(1));
			this.point.setAttribute('cx', from.x.toFixed(1));
			this.point.setAttribute('cy', from.y.toFixed(1));
			// The force stands above and to the right of the pointer's place, clear of the hand that is drawn there.
			this.force.setAttribute('x', (to.x + 12).toFixed(1));
			this.force.setAttribute('y', (to.y - 12).toFixed(1));
			this.force.textContent = held!.force === undefined ? '' : localize('basehalf.world.pullForce', "{0} N", String(held!.force));
			this.force.classList.toggle('most', held!.force !== undefined && held!.force >= BASEHALF_WORLD_HAND_FORCE);
		}
	}
}
