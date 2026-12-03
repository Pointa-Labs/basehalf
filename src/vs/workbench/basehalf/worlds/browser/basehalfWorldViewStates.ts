/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewStates.css';
import { $, addDisposableListener, append } from '../../../../base/browser/dom.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';

/** The states of the view of a world that can run: a hand arranges the world, or it runs. */
export type BaseHalfWorldViewState = 'arrange' | 'run';

const STATES: readonly BaseHalfWorldViewState[] = ['arrange', 'run'];

/**
 * The two states of the world view (docs/specs/world-running.md, "A run in
 * the world view", "The two states", D215) and the switch at its top, which
 * only a world that can run has: in Arrange a hand changes the world, and in
 * Run it runs. Going to Run starts the run, and going back to Arrange ends it
 * and puts the world back as it was. A press of the switch leaves the
 * keyboard with the world.
 *
 * A part of the world view: it keeps the state, and reaches the run and what
 * follows the state through `view`.
 */
export class BaseHalfWorldViewStates extends Disposable {

	private state: BaseHalfWorldViewState = 'arrange';
	/** Whether the world can run, and whether it is shown. */
	private runnable = false;
	private shown = false;
	private readonly element: HTMLElement;
	private readonly words = new Map<BaseHalfWorldViewState, HTMLButtonElement>();

	constructor(private readonly view: BaseHalfWorldView, parent: HTMLElement) {
		super();
		this.element = append(parent, $('.basehalf-world-view-states'));
		this.element.setAttribute('role', 'radiogroup');
		this.element.setAttribute('aria-label', localize('basehalf.world.states', "State of the world"));
		this.element.setAttribute('data-testid', 'world-states');
		for (const state of STATES) {
			const word = append(this.element, $<HTMLButtonElement>('button.basehalf-world-view-state'));
			word.type = 'button';
			word.setAttribute('role', 'radio');
			word.setAttribute('data-testid', `world-state-${state}`);
			word.textContent = state === 'arrange' ? localize('basehalf.world.arrange', "Arrange") : localize('basehalf.world.runState', "Run");
			this._register(addDisposableListener(word, 'mousedown', event => event.preventDefault()));
			this._register(addDisposableListener(word, 'click', () => this.choose(state)));
			this._register(addDisposableListener(word, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
			this.words.set(state, word);
		}
		this.show();
	}

	/** Whether the view is in Run, where no hand changes the files of the world. */
	get inRun(): boolean {
		return this.state === 'run';
	}

	/** Whether the world that is shown can run. One that a change of its file left with nothing to run goes to Arrange. */
	setRunnable(runnable: boolean): void {
		this.runnable = runnable;
		if (!runnable && this.inRun) {
			this.goTo('arrange');
		}
		this.show();
	}

	/** A world is shown, or an error of its file took its place: the state is kept for the file put right. */
	setShown(shown: boolean): void {
		this.shown = shown;
		this.show();
	}

	/** Goes from Run to Arrange. Answers whether a world was shown in Run. */
	leaveRun(): boolean {
		if (!this.inRun || !this.shown) {
			return false;
		}
		this.choose('arrange');
		return true;
	}

	private choose(state: BaseHalfWorldViewState): void {
		if (state !== this.state) {
			this.view.host.noteUserInteraction();
			this.goTo(state);
		}
	}

	private goTo(state: BaseHalfWorldViewState): void {
		// What a hand holds on to goes back, so that the run begins with the world as its files have it.
		this.view.endDrag();
		this.state = state;
		this.show();
		if (state === 'run') {
			this.view.run.enter();
		} else {
			this.view.run.leave();
		}
		this.view.stateChanged();
	}

	private onKeyDown(event: KeyboardEvent): void {
		const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0;
		if (step === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		// The choice goes with the keyboard, as in every group of choices.
		this.choose(STATES[(STATES.indexOf(this.state) + step + STATES.length) % STATES.length]);
	}

	private show(): void {
		const shown = this.runnable && this.shown;
		this.element.classList.toggle('hidden', !shown);
		this.view.root.classList.toggle('states-shown', shown);
		this.view.root.setAttribute('data-world-mode', this.state);
		const focused = this.element.contains(this.element.ownerDocument.activeElement);
		for (const [state, word] of this.words) {
			const holds = state === this.state;
			word.classList.toggle('checked', holds);
			word.setAttribute('aria-checked', String(holds));
			// The Tab key reaches the word that holds, and the arrow keys the other.
			word.tabIndex = holds ? 0 : -1;
			if (holds && focused) {
				word.focus();
			}
		}
	}
}
