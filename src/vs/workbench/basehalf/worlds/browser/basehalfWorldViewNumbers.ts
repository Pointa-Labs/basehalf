/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewNumbers.css';
// The button in Card Detail's header has the look of the reader's buttons there.
import '../../cardDetail/browser/media/basehalfCardDetailProjections.css';
import { $, addDisposableListener, append, isHTMLInputElement } from '../../../../base/browser/dom.js';
import { Disposable, DisposableStore, toDisposable } from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import { localize } from '../../../../nls.js';
import { stepBaseHalfWorldNumberText } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { IBaseHalfWorldNumbersField, IBaseHalfWorldNumbersRow, IBaseHalfWorldNumbersSection } from '../common/basehalfWorldNumbers.js';

/** Whether the panel is shown, as the user left it. */
const NUMBERS_SHOWN_KEY = 'basehalf.world.numbers';

/** How wide the panel is, in pixels (docs/specs/worlds.md, "Changing a world by hand"). */
export const BASEHALF_WORLD_PANEL_WIDTH = 288;
/** From this width of the view on, the panel stands beside the world; in a narrower view it lies over it, as the reader's panels do. */
export const BASEHALF_WORLD_PANEL_BESIDE_FROM = 900;

/** What became of a text that was typed into a field: what the file now has there, or why nothing was written. */
export type BaseHalfWorldNumberWritten =
	| { readonly written: string; readonly problem?: undefined }
	| { readonly problem: string; readonly written?: undefined };

/** What the panel asks of the view it is a part of. */
export interface IBaseHalfWorldViewNumbersTarget {
	/** Checks what was typed into a field and writes it into the field's file as one step of undo. */
	write(field: IBaseHalfWorldNumbersField, typed: string): Promise<BaseHalfWorldNumberWritten>;
	/** Gives the keyboard back to the world. */
	returnKeyboard(): void;
	/** Undoes and redoes the steps of the canvas, for a field that holds nothing of its own to undo. */
	undo(): void;
	redo(): void;
	/** The panel was shown or hidden by its button. */
	shownChanged(shown: boolean): void;
	/** The element that stands under the row of a joint: its slider and what goes with it (docs/specs/worlds.md, "Joints in the view"). */
	jointElement(name: string): HTMLElement | undefined;
}

/**
 * One number of a file as a field of the panel (docs/specs/worlds.md,
 * "Changing a world by hand", "A field"). It shows what the file has, takes
 * a number or an expression, and writes at Enter, at leaving, and at an
 * arrow key. Its element lives as long as the file has the number, so that
 * a build after a write leaves the keyboard and the selection of its text
 * where they are.
 */
class NumberField {

	readonly input: HTMLInputElement;
	/** What the file has, as the field last learned it. */
	private written: string;
	private writes = 0;
	problem: string | undefined;

	constructor(
		parent: HTMLElement,
		private field: IBaseHalfWorldNumbersField,
		private readonly target: IBaseHalfWorldViewNumbersTarget,
		private readonly problemChanged: () => void,
		store: DisposableStore
	) {
		this.written = field.text;
		const input = this.input = append(parent, $<HTMLInputElement>('input.basehalf-world-view-number'));
		input.type = 'text';
		input.spellcheck = false;
		input.autocomplete = 'off';
		input.value = field.text;
		this.describe();
		store.add(addDisposableListener(input, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
		store.add(addDisposableListener(input, 'input', () => this.setProblem(undefined)));
		store.add(addDisposableListener(input, 'blur', () => {
			if (this.hasUnwrittenText()) {
				void this.commit(true);
			}
		}));
		store.add(toDisposable(() => setBaseHalfHover(input, undefined)));
	}

	/** The file was read again: the field shows what it has, unless a text is being typed into it. */
	update(field: IBaseHalfWorldNumbersField): void {
		const typing = this.hasKeyboard() && this.hasUnwrittenText();
		const changed = field.text !== this.written;
		this.field = field;
		this.written = field.text;
		this.describe();
		if (typing || this.input.value === field.text) {
			return;
		}
		this.input.value = field.text;
		if (changed) {
			this.setProblem(undefined);
		}
		// The field that has the keyboard keeps the selection of its text, as after a write of its own.
		if (this.hasKeyboard()) {
			this.input.select();
		}
	}

	private describe(): void {
		this.input.setAttribute('aria-label', this.field.label);
		this.input.setAttribute('data-place', `${this.field.file}:${this.field.place}`);
		this.input.classList.toggle('expression', this.field.expression);
		// An expression can be longer than its field: the hover says all of it.
		setBaseHalfHover(this.input, this.field.expression ? this.field.text : undefined);
	}

	/** Whether the field shows its number and takes no text (D215). A text that was typed and not written is written first, as when the field is left. */
	setReadOnly(readOnly: boolean): void {
		if (readOnly && !this.input.readOnly && this.hasUnwrittenText()) {
			void this.commit(true);
		}
		this.input.readOnly = readOnly;
	}

	private hasKeyboard(): boolean {
		return this.input.ownerDocument.activeElement === this.input;
	}

	private hasUnwrittenText(): boolean {
		return this.input.value.trim() !== this.written;
	}

	private setProblem(problem: string | undefined): void {
		if (this.problem !== problem) {
			this.problem = problem;
			this.input.classList.toggle('refused', problem !== undefined);
			this.input.setAttribute('aria-invalid', String(problem !== undefined));
			this.problemChanged();
		}
	}

	private onKeyDown(event: KeyboardEvent): void {
		if (event.isComposing) {
			return;
		}
		const command = isMacintosh ? event.metaKey : event.ctrlKey;
		if (event.key === 'Enter') {
			this.keep(event);
			if (!this.input.readOnly) {
				void this.commit(false);
			}
		} else if (event.key === 'Escape') {
			// What the file has is put back, and the keyboard goes to the world.
			this.keep(event);
			this.writes++;
			this.input.value = this.written;
			this.setProblem(undefined);
			this.target.returnKeyboard();
		} else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.ctrlKey && !event.metaKey && !this.input.readOnly) {
			// A number goes up and down by a step and is written at once; an expression takes the key as text.
			const step = (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : event.altKey ? 0.1 : 1);
			const next = stepBaseHalfWorldNumberText(this.input.value, step);
			if (next !== undefined) {
				this.keep(event);
				this.input.value = next;
				void this.commit(false);
			}
		} else if (command && !event.altKey && (event.key.toLowerCase() === 'z' || (!isMacintosh && event.key.toLowerCase() === 'y'))) {
			// The field undoes its own typing while it has text that is not written; otherwise the step before, as the world does.
			if (!this.hasUnwrittenText()) {
				this.keep(event);
				if (event.shiftKey || event.key.toLowerCase() === 'y') {
					this.target.redo();
				} else {
					this.target.undo();
				}
			}
		}
	}

	/** The key is the field's: neither the world nor a command of the window takes it. */
	private keep(event: KeyboardEvent): void {
		event.preventDefault();
		event.stopPropagation();
	}

	/**
	 * Writes what the field holds. A text that is refused stays in the field
	 * with the reason under it while the field has the keyboard; a field that
	 * was left shows what the file has again, and keeps the reason.
	 */
	private async commit(leaving: boolean): Promise<void> {
		const typed = this.input.value;
		if (!this.hasUnwrittenText()) {
			this.input.value = this.written;
			this.setProblem(undefined);
			this.selectIfKept(leaving);
			return;
		}
		const write = ++this.writes;
		const result = await this.target.write(this.field, typed);
		// A later write, or Escape, took this one's place in the field.
		if (write !== this.writes) {
			return;
		}
		if (result.problem !== undefined) {
			if (leaving || !this.hasKeyboard()) {
				this.input.value = this.written;
			}
			this.setProblem(result.problem);
			return;
		}
		this.written = result.written;
		// What was typed meanwhile stays; otherwise the field shows the value as the file has it.
		if (this.input.value === typed) {
			this.input.value = result.written;
			this.selectIfKept(leaving);
		}
		this.setProblem(undefined);
	}

	private selectIfKept(leaving: boolean): void {
		if (!leaving && this.hasKeyboard()) {
			this.input.select();
		}
	}
}

interface IShownRow {
	readonly element: HTMLElement;
	readonly name: HTMLElement;
	readonly problem: HTMLElement;
	readonly fields: Map<string, NumberField>;
	readonly store: DisposableStore;
	/** The places of the fields, in their order: a row with other places is another row. */
	key: string;
}

interface IShownSection {
	readonly element: HTMLElement;
	readonly from: HTMLElement;
	readonly name: HTMLElement;
	readonly detail: HTMLElement;
	readonly axes: HTMLElement;
	readonly rows: Map<string, IShownRow>;
}

/** Puts the children of an element into an order, moving none that stands where it should, and takes the others away. */
function arrange(parent: HTMLElement, children: readonly HTMLElement[], first: number): void {
	children.forEach((child, index) => {
		const at = parent.children[first + index];
		if (at !== child) {
			parent.insertBefore(child, at ?? null);
		}
	});
	while (parent.children.length > first + children.length) {
		parent.lastElementChild?.remove();
	}
}

/**
 * The panel of the world view (docs/specs/worlds.md, "Changing a world by
 * hand"): at its top the objects and the section (`head`, which the part that
 * looks inside fills, "Looking inside"), then the parameters of the world, a
 * joint's slider under its field, where the selected object stands, and the
 * numbers of the step that made the selected face, each a field that writes
 * into the file. It stands at the right of the view, as tall as the view,
 * and scrolls by itself. A button in Card Detail's header shows and hides it,
 * and the choice is remembered.
 */
export class BaseHalfWorldViewNumbers extends Disposable {

	readonly element: HTMLElement;
	/** The top of the panel, above its numbers: the objects of the world and the section. */
	readonly head: HTMLElement;
	private readonly notice: HTMLElement;
	private readonly sections: HTMLElement;
	private readonly quiet: HTMLElement;
	private readonly button: HTMLButtonElement | undefined;
	private readonly shownSections = new Map<string, IShownSection>();
	private wanted: boolean;
	/** Whether there is a built world whose numbers can be shown. */
	private available = false;
	private visible = true;
	/** Whether the fields take no text, as in Run (D215). */
	private readOnly = false;

	constructor(
		parent: HTMLElement,
		actions: HTMLElement | undefined,
		private readonly target: IBaseHalfWorldViewNumbersTarget,
		@IStorageService private readonly storageService: IStorageService
	) {
		super();
		this.wanted = storageService.getBoolean(NUMBERS_SHOWN_KEY, StorageScope.PROFILE, true);
		this.element = append(parent, $('.basehalf-world-view-numbers'));
		this.element.setAttribute('role', 'group');
		this.element.setAttribute('aria-label', localize('basehalf.world.panel', "Panel"));
		this.element.setAttribute('data-testid', 'world-numbers');
		this.notice = append(this.element, $('.basehalf-world-view-numbers-notice.hidden'));
		this.notice.setAttribute('role', 'alert');
		this.head = append(this.element, $('.basehalf-world-view-panel-head'));
		this.sections = append(this.element, $('.basehalf-world-view-numbers-sections'));
		this.quiet = append(this.element, $('.basehalf-world-view-numbers-quiet.hidden'));
		// A wheel over the panel scrolls the panel. A press beside its fields leaves the keyboard where it is: on the world, or in a field.
		this._register(addDisposableListener(this.element, 'wheel', event => event.stopPropagation(), { passive: true }));
		this._register(addDisposableListener(this.element, 'mousedown', event => {
			if (!isHTMLInputElement(event.target)) {
				event.preventDefault();
			}
		}));
		if (actions) {
			const button = this.button = append(actions, $<HTMLButtonElement>('button.basehalf-card-detail-reader-button.basehalf-world-view-numbers-button.codicon.codicon-layout-sidebar-right'));
			button.type = 'button';
			button.setAttribute('data-testid', 'world-numbers-button');
			// The press leaves the keyboard where it is.
			this._register(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
			this._register(addDisposableListener(button, 'click', () => this.toggle()));
			this._register(toDisposable(() => {
				setBaseHalfHover(button, undefined);
				button.remove();
			}));
		}
		this._register(toDisposable(() => this.clear()));
		this.apply();
	}

	/** Whether the panel is shown: the user wants it, and there is a world to show the numbers of. */
	get shown(): boolean {
		return this.wanted && this.available;
	}

	/** Whether a field of the panel has the keyboard. */
	get hasKeyboard(): boolean {
		const active = this.element.ownerDocument.activeElement;
		return !!active && this.element.contains(active);
	}

	/** A world is built and its numbers can be shown, or an error of the file took its place. */
	setAvailable(available: boolean): void {
		if (this.available !== available) {
			this.available = available;
			this.apply();
		}
	}

	/** The view is the projection Card Detail shows, or another is: the button is in the header only for the view. */
	setVisible(visible: boolean): void {
		this.visible = visible;
		this.apply();
	}

	/** In Run the fields show what the files have and take no text (D215). */
	setReadOnly(readOnly: boolean): void {
		this.readOnly = readOnly;
		this.element.classList.toggle('read-only', readOnly);
		for (const section of this.shownSections.values()) {
			for (const row of section.rows.values()) {
				for (const field of row.fields.values()) {
					field.setReadOnly(readOnly);
				}
			}
		}
	}

	/** Why a change that was not made in a field was not written, in a line at the top. Without a reason the line goes. */
	setNotice(text: string | undefined): void {
		this.notice.textContent = text ?? '';
		this.notice.classList.toggle('hidden', text === undefined);
	}

	/**
	 * Shows the numbers of the files as they are now. A field that the files
	 * still have keeps its element, with the keyboard and its text; the
	 * others are made and taken away. `quiet` is one line after the sections,
	 * such as that no object is selected.
	 */
	show(sections: readonly IBaseHalfWorldNumbersSection[], quiet: string | undefined): void {
		const hadKeyboard = this.hasKeyboard;
		const elements: HTMLElement[] = [];
		const kept = new Set<string>();
		for (const section of sections) {
			kept.add(section.id);
			let shown = this.shownSections.get(section.id);
			if (!shown) {
				const element = $('.basehalf-world-view-numbers-section');
				element.setAttribute('data-section', section.id);
				const from = append(element, $('.basehalf-world-view-numbers-from'));
				const heading = append(element, $('.basehalf-world-view-numbers-heading'));
				heading.setAttribute('role', 'heading');
				heading.setAttribute('aria-level', '3');
				const name = append(heading, $('span.basehalf-world-view-numbers-heading-name'));
				const detail = append(heading, $('span.basehalf-world-view-numbers-heading-detail'));
				const axes = append(element, $('.basehalf-world-view-numbers-axes'));
				axes.setAttribute('aria-hidden', 'true');
				append(axes, $('span'));
				for (const axis of ['x', 'y', 'z']) {
					append(axes, $('span')).textContent = axis;
				}
				shown = { element, from, name, detail, axes, rows: new Map() };
				this.shownSections.set(section.id, shown);
			}
			shown.from.textContent = section.from ?? '';
			shown.from.classList.toggle('hidden', section.from === undefined);
			shown.name.textContent = section.heading;
			shown.detail.textContent = section.detail ?? '';
			shown.axes.classList.toggle('hidden', !section.axes);
			this.showRows(shown, section.rows);
			elements.push(shown.element);
		}
		for (const [id, shown] of [...this.shownSections]) {
			if (!kept.has(id)) {
				this.disposeRows(shown, new Set());
				this.shownSections.delete(id);
			}
		}
		arrange(this.sections, elements, 0);
		this.quiet.textContent = quiet ?? '';
		this.quiet.classList.toggle('hidden', quiet === undefined);
		// The field that had the keyboard is gone with its number: the world takes the keyboard.
		if (hadKeyboard && !this.hasKeyboard) {
			this.target.returnKeyboard();
		}
	}

	private showRows(section: IShownSection, rows: readonly IBaseHalfWorldNumbersRow[]): void {
		const elements: HTMLElement[] = [];
		const kept = new Set<string>();
		for (const row of rows) {
			const key = row.fields.map(field => `${field.file}:${field.place}`).join(' ');
			let shown = section.rows.get(row.name);
			if (shown && shown.key !== key) {
				// Other numbers under the same name: another row.
				shown.store.dispose();
				shown = undefined;
			}
			if (!shown) {
				const element = $('.basehalf-world-view-numbers-row');
				element.setAttribute('data-row', row.name);
				const line = append(element, $('.basehalf-world-view-numbers-line'));
				const name = append(line, $('span.basehalf-world-view-numbers-name'));
				const problem = append(element, $('.basehalf-world-view-numbers-problem.hidden'));
				problem.setAttribute('role', 'alert');
				const store = new DisposableStore();
				const fields = new Map<string, NumberField>();
				const created: IShownRow = shown = { element, name, problem, fields, store, key };
				const problemChanged = () => {
					const text = [...fields.values()].find(field => field.problem !== undefined)?.problem;
					created.problem.textContent = text ?? '';
					created.problem.classList.toggle('hidden', text === undefined);
				};
				for (const field of row.fields) {
					const made = new NumberField(line, field, this.target, problemChanged, store);
					made.setReadOnly(this.readOnly);
					fields.set(`${field.file}:${field.place}`, made);
				}
				section.rows.set(row.name, shown);
			} else {
				for (const field of row.fields) {
					shown.fields.get(`${field.file}:${field.place}`)?.update(field);
				}
			}
			// A joint's slider stands under the row of its field.
			const joint = row.joint !== undefined ? this.target.jointElement(row.joint) : undefined;
			if (joint && joint.parentElement !== shown.element) {
				shown.element.appendChild(joint);
			}
			shown.name.textContent = row.name;
			kept.add(row.name);
			elements.push(shown.element);
		}
		this.disposeRows(section, kept);
		// After what the section has above its rows: the file, the heading, and the letters of the axes.
		arrange(section.element, elements, 3);
	}

	private disposeRows(section: IShownSection, kept: ReadonlySet<string>): void {
		for (const [name, row] of [...section.rows]) {
			if (!kept.has(name)) {
				row.store.dispose();
				section.rows.delete(name);
			}
		}
	}

	private clear(): void {
		for (const section of this.shownSections.values()) {
			this.disposeRows(section, new Set());
		}
		this.shownSections.clear();
	}

	private toggle(): void {
		this.wanted = !this.wanted;
		this.storageService.store(NUMBERS_SHOWN_KEY, this.wanted, StorageScope.PROFILE, StorageTarget.MACHINE);
		// A field that had the keyboard is hidden with the panel: the world takes it.
		const hadKeyboard = this.hasKeyboard;
		this.apply();
		if (hadKeyboard) {
			this.target.returnKeyboard();
		}
		this.target.shownChanged(this.shown);
	}

	private apply(): void {
		this.element.classList.toggle('hidden', !this.shown);
		const button = this.button;
		if (button) {
			const label = this.wanted ? localize('basehalf.world.panel.hide', "Hide Panel") : localize('basehalf.world.panel.show', "Show Panel");
			setBaseHalfHover(button, label);
			button.setAttribute('aria-label', label);
			button.setAttribute('aria-pressed', String(this.wanted));
			button.classList.toggle('checked', this.wanted);
			button.hidden = !this.visible;
			button.disabled = !this.available;
		}
	}
}
