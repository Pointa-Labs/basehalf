/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, clearNode } from '../../../../base/browser/dom.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { baseHalfBoardSerialLabel, baseHalfBoardSerialShown } from '../../worlds/common/basehalfRunText.js';
import { IBaseHalfBoardProblem } from '../common/basehalfBoardViewState.js';
import { BaseHalfBoardSession } from './basehalfBoardSession.js';

/**
 * The strip at the top of a board's views (docs/specs/boards.md, "The board
 * view", "What is not right"; docs/specs/schematic.md, "What is not right"):
 * a failure of the engine or of the schematic's layout, a line for each
 * finding of the check, among which each net that is not connected, why a
 * run cannot begin, shown whole, a line for each finding of a run, and last
 * what a run says that is no finding, quiet and whole. A click on a line
 * that has a place puts the ring around it. What a running board sends
 * stands under the lines. Both views draw it from their session.
 */
export class BaseHalfBoardStrip extends Disposable {

	readonly element: HTMLElement;
	/** The lines of the strip, and under them what a running board sends. */
	private readonly lines: HTMLElement;
	private readonly serialBox: HTMLElement;
	private readonly serialTexts = new Map<string, { readonly label: HTMLElement; readonly text: HTMLElement }>();
	private readonly listeners = this._register(new DisposableStore());

	constructor(parent: HTMLElement, private readonly showPlaceOf: (problem: IBaseHalfBoardProblem) => void) {
		super();
		this.element = append(parent, $('.basehalf-board-view-problems.hidden'));
		this.element.setAttribute('role', 'group');
		this.element.setAttribute('aria-label', localize('basehalf.board.problems', "What is not right"));
		this.lines = append(this.element, $('.basehalf-board-view-problem-lines'));
		this.serialBox = append(this.element, $('.basehalf-board-view-serial.hidden'));
		this.serialBox.setAttribute('role', 'log');
		this.serialBox.setAttribute('aria-label', localize('basehalf.board.run.serial', "What the board sends"));
	}

	/** Draws the lines of a session; `failure` is a line of the view's own before them, such as a schematic that could not be laid out. */
	showLines(session: BaseHalfBoardSession, failure?: string): void {
		clearNode(this.lines);
		this.listeners.clear();
		const words = (text: string, whole = false) => {
			const line = append(this.lines, $('.basehalf-board-view-problem'));
			line.textContent = text;
			line.classList.toggle('whole', whole);
			return line;
		};
		// A line that is no finding is quiet, in the colour of text, and read to its end.
		const lines = (problems: readonly IBaseHalfBoardProblem[], quiet = false) => {
			for (const problem of problems) {
				if (!problem.at) {
					words(problem.text, quiet).classList.toggle('quiet', quiet);
					continue;
				}
				const line = append(this.lines, $('button.basehalf-board-view-problem')) as HTMLButtonElement;
				line.type = 'button';
				line.textContent = problem.text;
				line.classList.toggle('quiet', quiet);
				line.classList.toggle('whole', quiet);
				line.setAttribute('aria-pressed', String(session.ring?.id === problem.id));
				// The press leaves the keyboard with the view.
				this.listeners.add(addDisposableListener(line, 'mousedown', event => event.preventDefault()));
				this.listeners.add(addDisposableListener(line, 'click', () => this.showPlaceOf(problem)));
			}
		};
		if (session.engineFailure !== undefined) {
			words(localize('basehalf.board.engineFailed', "The engine failed: {0}", session.engineFailure));
		}
		if (failure !== undefined) {
			words(failure);
		}
		lines(session.problems);
		if (session.runLine !== undefined) {
			// Why a run cannot begin is read to its end: the line names the file, what is wrong with it, and how it is written.
			words(session.runLine, true);
		}
		lines(session.runProblems);
		lines(session.runNotes, true);
		this.showStrip(session);
	}

	/**
	 * What the board sent, under the lines of the strip: each serial line
	 * with its pin and its speed. The text stays at its end as it grows,
	 * unless it was scrolled up.
	 */
	showSerial(session: BaseHalfBoardSession): void {
		for (const [pin, shown] of this.serialTexts) {
			if (!session.serial.some(line => line.pin === pin)) {
				shown.label.remove();
				shown.text.remove();
				this.serialTexts.delete(pin);
			}
		}
		for (const line of session.serial) {
			let shown = this.serialTexts.get(line.pin);
			if (!shown) {
				shown = { label: append(this.serialBox, $('.basehalf-board-view-serial-label')), text: append(this.serialBox, $('pre.basehalf-board-view-serial-text')) };
				shown.text.tabIndex = 0;
				this.serialTexts.set(line.pin, shown);
			}
			const label = baseHalfBoardSerialLabel(line);
			if (shown.label.textContent !== label) {
				shown.label.textContent = label;
			}
			const text = baseHalfBoardSerialShown(line.text);
			if (shown.text.textContent !== text) {
				const atEnd = shown.text.scrollTop + shown.text.clientHeight >= shown.text.scrollHeight - 4;
				shown.text.textContent = text;
				if (atEnd) {
					shown.text.scrollTop = shown.text.scrollHeight;
				}
			}
		}
		this.serialBox.classList.toggle('hidden', session.serial.length === 0);
		this.showStrip(session);
	}

	/** The strip shows while it has a line or text of a serial line. */
	private showStrip(session: BaseHalfBoardSession): void {
		this.element.classList.toggle('hidden', !this.lines.firstChild && session.serial.length === 0);
	}

	hide(): void {
		this.element.classList.add('hidden');
	}
}
