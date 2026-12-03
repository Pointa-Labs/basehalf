/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewAxes.css';
import { $, addDisposableListener, append } from '../../../../base/browser/dom.js';
import { Disposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { baseHalfWorldAxisEnds, IBaseHalfWorldAxisEnd, IBaseHalfWorldDirection } from '../common/basehalfWorldLook.js';

/** How long the figure's axes are, in pixels from its middle, when they lie across the line of sight. */
const AXIS_LENGTH = 28;
/** An end that is nearer to the eye lies over the letter of another whose middle is within this many pixels of its own. */
const LETTER_REACH = 10;

/** An end of an axis by its name, `+x`. */
function nameOf(end: IBaseHalfWorldAxisEnd): string {
	return `${end.sign > 0 ? '+' : '-'}${'xyz'[end.axis]}`;
}

/**
 * The axes at the corner of the world view (docs/specs/worlds.md, "The world
 * view", D215): a small figure of how the axes of the world lie in the view.
 * Each of the six ends is a button that looks straight along its axis. A press
 * leaves the keyboard with the world.
 */
export class BaseHalfWorldViewAxes extends Disposable {

	private readonly element: HTMLElement;
	private readonly lines: SVGLineElement[] = [];
	private readonly ends = new Map<string, HTMLButtonElement>();

	constructor(parent: HTMLElement, lookAlong: (end: IBaseHalfWorldAxisEnd) => void) {
		super();
		this.element = append(parent, $('.basehalf-world-view-axes.hidden'));
		this.element.setAttribute('role', 'group');
		this.element.setAttribute('aria-label', localize('basehalf.world.axes', "Axes"));
		this.element.setAttribute('data-testid', 'world-axes');
		const drawing = this.element.appendChild($.SVG<SVGSVGElement>('svg', { class: 'basehalf-world-view-axes-lines', 'aria-hidden': 'true' }));
		for (const axis of [0, 1, 2] as const) {
			this.lines.push(drawing.appendChild($.SVG<SVGLineElement>('line', { class: 'xyz'[axis] })));
			for (const sign of [1, -1] as const) {
				const end: IBaseHalfWorldAxisEnd = { axis, sign };
				const button = append(this.element, $<HTMLButtonElement>(`button.basehalf-world-view-axis-end.${'xyz'[axis]}`));
				button.type = 'button';
				button.classList.toggle('positive', sign > 0);
				append(button, $('span.basehalf-world-view-axis-mark')).textContent = sign > 0 ? 'xyz'[axis] : '';
				button.setAttribute('data-axis', nameOf(end));
				const label = localize('basehalf.world.lookFrom', "Look from {0}", nameOf(end));
				button.setAttribute('aria-label', label);
				setBaseHalfHover(button, label);
				this._register(toDisposable(() => setBaseHalfHover(button, undefined)));
				this._register(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
				this._register(addDisposableListener(button, 'click', () => lookAlong(end)));
				this.ends.set(nameOf(end), button);
			}
		}
	}

	setVisible(visible: boolean): void {
		this.element.classList.toggle('hidden', !visible);
	}

	/** Places the figure for a look: what is nearer to the eye is drawn over what is farther, and no letter is seen in pieces beside what covers it. */
	place(direction: IBaseHalfWorldDirection): void {
		const ends = baseHalfWorldAxisEnds(direction);
		ends.forEach((end, order) => {
			const x = end.x * AXIS_LENGTH, y = end.y * AXIS_LENGTH;
			const button = this.ends.get(nameOf(end));
			if (button) {
				button.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
				button.style.zIndex = String(order);
				button.classList.toggle('behind', end.towardsEye < -1e-9);
				button.classList.toggle('covered', ends.slice(order + 1).some(nearer => Math.hypot(nearer.x - end.x, nearer.y - end.y) * AXIS_LENGTH < LETTER_REACH));
			}
			if (end.sign > 0) {
				const line = this.lines[end.axis];
				line.setAttribute('x2', x.toFixed(2));
				line.setAttribute('y2', y.toFixed(2));
				// Drawn after the lines whose ends are farther.
				line.parentNode?.appendChild(line);
			}
		});
	}
}
