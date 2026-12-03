/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, clearNode } from '../../../../base/browser/dom.js';
import { Disposable, DisposableStore, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { BaseHalfWorldBodyLook, BaseHalfWorldLooks, baseHalfWorldSectionSpan, baseHalfWorldSectionText, formatBaseHalfWorldPlace, IBaseHalfWorldBox, IBaseHalfWorldSection } from '../common/basehalfWorldLooking.js';
import { baseHalfWorldSelectedObjects } from '../common/basehalfWorldViewState.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { BaseHalfWorldViewSlider } from './basehalfWorldViewSlider.js';

interface IObjectRow {
	readonly element: HTMLElement;
	readonly name: HTMLButtonElement;
	readonly through: HTMLButtonElement;
	readonly hide: HTMLButtonElement;
}

/**
 * Looking inside a world (docs/specs/worlds.md, "Looking inside", D181): the
 * objects of the world at the top of the panel, each of which can be hidden
 * or seen through, and the section under them, a plane across `x`, `y`, or
 * `z` that cuts every body where the person moves it. Nothing of it changes
 * a file, and all of it stays through every build until the view closes.
 *
 * A part of the world view: it keeps what is hidden, what is seen through,
 * and the section, and reaches the objects, the scene, and the selection
 * through `view`.
 */
export class BaseHalfWorldViewLooking extends Disposable {

	readonly looks = new BaseHalfWorldLooks();
	section: IBaseHalfWorldSection | undefined;

	private readonly objectsElement: HTMLElement;
	private readonly list: HTMLElement;
	private readonly rows = new Map<string, IObjectRow>();
	private readonly rowListeners = this._register(new DisposableStore());
	private readonly sectionElement: HTMLElement;
	private readonly axisButtons: HTMLButtonElement[] = [];
	private readonly sectionLine: HTMLElement;
	private readonly slider: BaseHalfWorldViewSlider;
	private readonly field: HTMLInputElement;
	private readonly fieldLabel: HTMLElement;
	/** Where the plane may stand along its axis: the box of the objects that are not hidden, when the section was put on. */
	private span: { readonly from: number; readonly to: number } | undefined;

	constructor(private readonly view: BaseHalfWorldView, parent: HTMLElement) {
		super();
		this.objectsElement = append(parent, $('.basehalf-world-view-panel-part.basehalf-world-view-objects'));
		this.objectsElement.setAttribute('data-testid', 'world-objects');
		const heading = append(this.objectsElement, $('.basehalf-world-view-numbers-heading'));
		heading.setAttribute('role', 'heading');
		heading.setAttribute('aria-level', '3');
		append(heading, $('span.basehalf-world-view-numbers-heading-name')).textContent = localize('basehalf.world.objects', "Objects");
		this.list = append(this.objectsElement, $('.basehalf-world-view-object-list'));
		this.list.setAttribute('role', 'list');

		this.sectionElement = append(parent, $('.basehalf-world-view-panel-part.basehalf-world-view-section'));
		this.sectionElement.setAttribute('data-testid', 'world-section');
		const line = append(this.sectionElement, $('.basehalf-world-view-section-head'));
		const name = append(line, $('span.basehalf-world-view-numbers-heading-name'));
		name.textContent = localize('basehalf.world.section', "Section");
		name.setAttribute('role', 'heading');
		name.setAttribute('aria-level', '3');
		const axes = append(line, $('.basehalf-world-view-section-axes'));
		axes.setAttribute('role', 'group');
		axes.setAttribute('aria-label', localize('basehalf.world.sectionAcross', "Section across"));
		for (const axis of [0, 1, 2] as const) {
			const button = append(axes, $<HTMLButtonElement>('button.basehalf-world-view-section-axis'));
			button.type = 'button';
			button.textContent = 'xyz'[axis];
			button.setAttribute('data-axis', 'xyz'[axis]);
			const label = localize('basehalf.world.sectionAxis', "Section across {0}", 'xyz'[axis]);
			button.setAttribute('aria-label', label);
			setBaseHalfHover(button, label);
			this._register(toDisposable(() => setBaseHalfHover(button, undefined)));
			this._register(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
			this._register(addDisposableListener(button, 'click', () => this.toggleSection(axis)));
			this.axisButtons.push(button);
		}
		this.sectionLine = append(this.sectionElement, $('.basehalf-world-view-section-line.hidden'));
		this.slider = this._register(new BaseHalfWorldViewSlider(this.sectionLine, {
			label: localize('basehalf.world.sectionPlace', "Where the section is"),
			format: value => this.section ? baseHalfWorldSectionText({ axis: this.section.axis, at: value }) : '',
			snap: value => Math.round(value * 100) / 100,
			moved: value => this.moveSection(value)
		}));
		this.fieldLabel = append(this.sectionLine, $('span.basehalf-world-view-section-label'));
		this.field = append(this.sectionLine, $<HTMLInputElement>('input.basehalf-world-view-number.basehalf-world-view-section-field'));
		this.field.type = 'text';
		this.field.spellcheck = false;
		this.field.autocomplete = 'off';
		this.field.setAttribute('data-testid', 'world-section-field');
		this._register(addDisposableListener(this.field, 'keydown', (event: KeyboardEvent) => {
			if (event.isComposing) {
				return;
			}
			if (event.key === 'Enter') {
				event.preventDefault();
				event.stopPropagation();
				this.typed();
			} else if (event.key === 'Escape') {
				// What the section has is put back, and the keyboard goes to the world.
				event.preventDefault();
				event.stopPropagation();
				this.showSection();
				this.view.focus();
			}
		}));
		this._register(addDisposableListener(this.field, 'blur', () => this.typed()));
	}

	/** How each object is drawn, by its place among the objects of the world that is shown. */
	bodyLooks(): BaseHalfWorldBodyLook[] {
		return this.view.objects.map(object => this.looks.lookOf(object.name));
	}

	/** Whether a click passes the body at a place: hidden, or seen through. */
	passes(body: number): boolean {
		const object = this.view.objects[body];
		return !!object && this.looks.lookOf(object.name) !== 'solid';
	}

	/** A build was shown: the rows follow the objects of the world, and what is hidden and seen through stays by the names that are left. */
	built(): void {
		this.looks.keep(this.view.objects.map(object => object.name));
		this.showRows();
		this.apply();
	}

	/** Nothing of a build is shown: no rows. What is hidden, seen through, and cut is kept for the file put right. */
	cleared(): void {
		this.rowListeners.clear();
		clearNode(this.list);
		this.rows.clear();
	}

	/** The selection changed: the row of each selected object is marked. */
	selectionChanged(): void {
		const selected = baseHalfWorldSelectedObjects(this.view.selection);
		for (const [name, row] of this.rows) {
			row.element.classList.toggle('selected', selected.includes(name));
			row.name.setAttribute('aria-current', String(selected.includes(name)));
		}
	}

	/** Tells the scene what is hidden, seen through, and cut, after a build or a change of them. */
	apply(): void {
		const scene = this.view.scene;
		scene?.setBodyLooks(this.bodyLooks());
		this.applySection();
		this.view.root.setAttribute('data-world-hidden', this.view.objects.filter(object => this.looks.isHidden(object.name)).map(object => object.name).join(' '));
		this.view.root.setAttribute('data-world-through', this.view.objects.filter(object => this.looks.isThrough(object.name)).map(object => object.name).join(' '));
		this.view.looksChanged();
	}

	/** The boxes of the objects that are not hidden, where they are shown. */
	shownBoxes(): IBaseHalfWorldBox[] {
		return this.view.objects.flatMap((object, body) => this.looks.isHidden(object.name) ? [] : this.view.boxOf(body) ?? []);
	}

	private showRows(): void {
		this.rowListeners.clear();
		clearNode(this.list);
		this.rows.clear();
		for (const object of this.view.objects) {
			const name = object.name;
			const element = append(this.list, $('.basehalf-world-view-object-row'));
			element.setAttribute('role', 'listitem');
			element.setAttribute('data-object', name);
			const nameButton = append(element, $<HTMLButtonElement>('button.basehalf-world-view-object-name'));
			nameButton.type = 'button';
			nameButton.textContent = name;
			const through = append(element, $<HTMLButtonElement>('button.basehalf-world-view-object-button.basehalf-world-view-object-through.codicon'));
			through.type = 'button';
			through.setAttribute('data-testid', 'world-object-through');
			const hide = append(element, $<HTMLButtonElement>('button.basehalf-world-view-object-button.basehalf-world-view-object-hide.codicon'));
			hide.type = 'button';
			hide.setAttribute('data-testid', 'world-object-hide');
			for (const button of [nameButton, through, hide]) {
				// A press on a row leaves the keyboard where it is.
				this.rowListeners.add(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
			}
			this.rowListeners.add(addDisposableListener(nameButton, 'click', (event: MouseEvent) => this.view.selectObject(name, event.shiftKey)));
			this.rowListeners.add(addDisposableListener(nameButton, 'dblclick', (event: MouseEvent) => {
				if (!event.shiftKey) {
					this.view.lookAtObject(name);
				}
			}));
			this.rowListeners.add(addDisposableListener(through, 'click', () => {
				this.looks.toggleThrough(name);
				this.showRow(name);
				this.apply();
			}));
			this.rowListeners.add(addDisposableListener(hide, 'click', () => {
				this.looks.toggleHidden(name);
				this.showRow(name);
				this.apply();
			}));
			this.rowListeners.add(toDisposable(() => {
				setBaseHalfHover(through, undefined);
				setBaseHalfHover(hide, undefined);
			}));
			this.rows.set(name, { element, name: nameButton, through, hide });
			this.showRow(name);
		}
		this.selectionChanged();
	}

	private showRow(name: string): void {
		const row = this.rows.get(name);
		if (!row) {
			return;
		}
		const hidden = this.looks.isHidden(name);
		const through = this.looks.isThrough(name);
		row.element.classList.toggle('hidden-object', hidden);
		// An open circle while the object is seen through, a full one while it is solid; the eye closed while it is hidden.
		row.through.classList.toggle('codicon-circle-large', through);
		row.through.classList.toggle('codicon-circle-large-filled', !through);
		row.hide.classList.toggle('codicon-eye-closed', hidden);
		row.hide.classList.toggle('codicon-eye', !hidden);
		row.through.setAttribute('aria-pressed', String(through));
		row.hide.setAttribute('aria-pressed', String(hidden));
		const seeThrough = localize('basehalf.world.seeThrough', "See Through");
		const hide = localize('basehalf.world.hide', "Hide");
		row.through.setAttribute('aria-label', localize('basehalf.world.objectAction', "{0} {1}", seeThrough, name));
		row.hide.setAttribute('aria-label', localize('basehalf.world.objectAction', "{0} {1}", hide, name));
		setBaseHalfHover(row.through, seeThrough);
		setBaseHalfHover(row.hide, hide);
	}

	// --- the section

	/** A press on an axis puts the section across it on, through the middle of what is shown; a press on the one that is on takes it away. */
	toggleSection(axis: 0 | 1 | 2): void {
		this.view.host.noteUserInteraction();
		if (this.section?.axis === axis) {
			this.section = undefined;
			this.span = undefined;
		} else {
			const span = baseHalfWorldSectionSpan(this.shownBoxes(), axis);
			if (!span) {
				// What is shown has no length along the axis: there is nothing to cut.
				return;
			}
			this.span = span;
			this.section = { axis, at: Math.round((span.from + span.to) / 2 * 100) / 100 };
		}
		this.showSection();
		this.applySection();
		this.view.requestDraw();
	}

	/** Moves the plane of the section to a place along its axis, within the box it may stand in. */
	moveSection(at: number): void {
		if (!this.section || !this.span) {
			return;
		}
		const place = Math.min(this.span.to, Math.max(this.span.from, at));
		if (place === this.section.at) {
			return;
		}
		this.section = { axis: this.section.axis, at: place };
		this.showSection();
		this.applySection();
		this.view.requestDraw();
	}

	private typed(): void {
		const section = this.section;
		if (!section) {
			return;
		}
		const typed = Number(this.field.value.trim());
		if (this.field.value.trim() !== '' && Number.isFinite(typed)) {
			this.moveSection(typed);
		}
		this.showSection();
	}

	private showSection(): void {
		const section = this.section;
		this.axisButtons.forEach((button, axis) => {
			button.setAttribute('aria-pressed', String(section?.axis === axis));
			button.classList.toggle('checked', section?.axis === axis);
		});
		this.sectionLine.classList.toggle('hidden', !section);
		if (!section || !this.span) {
			this.view.root.removeAttribute('data-world-section');
			return;
		}
		this.slider.setRange(this.span.from, this.span.to);
		this.slider.setValue(section.at);
		this.fieldLabel.textContent = `${'xyz'[section.axis]} =`;
		if (this.field.ownerDocument.activeElement !== this.field) {
			this.field.value = formatBaseHalfWorldPlace(section.at);
		}
		this.field.setAttribute('aria-label', localize('basehalf.world.sectionField', "Section at {0}, in millimetres", 'xyz'[section.axis]));
		this.view.root.setAttribute('data-world-section', baseHalfWorldSectionText(section));
	}

	/** Tells the scene the section, with the bodies whose cut is filled: those that are closed and solid. */
	private applySection(): void {
		const section = this.section;
		const scene = this.view.scene;
		if (!scene) {
			return;
		}
		if (!section) {
			scene.setSection(undefined);
			return;
		}
		const boxes = this.shownBoxes();
		const box = boxes.length > 0 ? {
			min: [0, 1, 2].map(axis => Math.min(...boxes.map(each => each.min[axis]))) as [number, number, number],
			max: [0, 1, 2].map(axis => Math.max(...boxes.map(each => each.max[axis]))) as [number, number, number]
		} : { min: [0, 0, 0] as const, max: [0, 0, 0] as const };
		const objects = this.view.shownObjects();
		scene.setSection({ axis: section.axis, at: section.at, box, filled: objects.map(object => object.closed === true && this.looks.lookOf(object.name) === 'solid') });
	}
}
