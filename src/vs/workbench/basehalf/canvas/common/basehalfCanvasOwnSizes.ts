/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfCanvasCard, IBaseHalfCanvasSize } from './basehalfCanvasModel.js';

/** How many sizes a window remembers, over all its layouts. */
const REMEMBERED_SIZES = 10_000;

interface IBaseHalfCanvasOwnSize {
	readonly layout: string;
	readonly path: string;
	readonly before: IBaseHalfCanvasSize;
	readonly after: IBaseHalfCanvasSize;
	/** The mark this size came after. */
	readonly mark: number;
}

/**
 * The sizes that cards took by themselves in this window, in the order in
 * which they were saved (canvas card placement, "An undo takes such a size
 * back"). Stored nowhere.
 *
 * A step of the canvas's undo keeps the mark of the moment it was done. The
 * sizes taken after that mark came from the step, and go back with it.
 */
export class BaseHalfCanvasOwnSizes {
	private readonly sizes: IBaseHalfCanvasOwnSize[] = [];
	private taken = 0;

	/** Now, among the sizes that cards take by themselves. */
	get mark(): number {
		return this.taken;
	}

	/** The card of `path` took the size `after` by itself. `layout` names the layout that holds its row. */
	took(layout: string, path: string, before: IBaseHalfCanvasSize, after: IBaseHalfCanvasSize): void {
		this.sizes.push({ layout, path, before: sizeOf(before), after: sizeOf(after), mark: this.taken++ });
		if (this.sizes.length > REMEMBERED_SIZES) {
			this.sizes.shift();
		}
	}

	/**
	 * The rows of a layout with the sizes that cards took by themselves since
	 * `mark` taken back, the last one first. A row that has another size than
	 * its card took stays as it is.
	 */
	takenBack(layout: string, rows: readonly IBaseHalfCanvasCard[], mark: number): readonly IBaseHalfCanvasCard[] {
		const back = new Map(rows.map(row => [row.path, row]));
		for (let index = this.sizes.length - 1; index >= 0 && this.sizes[index].mark >= mark; index--) {
			const { path, before, after } = this.sizes[index];
			const row = this.sizes[index].layout === layout ? back.get(path) : undefined;
			if (row && sizesEqual(row, after)) {
				back.set(path, { ...row, ...before });
			}
		}
		return rows.map(row => back.get(row.path)!);
	}

	/** Whether the row of `path` came from the size `before` to the size `after` only by sizes its card took by itself. */
	tookFrom(layout: string, path: string, before: IBaseHalfCanvasSize, after: IBaseHalfCanvasSize): boolean {
		let size = after;
		for (let index = this.sizes.length - 1; index >= 0 && !sizesEqual(size, before); index--) {
			const taken = this.sizes[index];
			if (taken.layout === layout && taken.path === path && sizesEqual(size, taken.after)) {
				size = taken.before;
			}
		}
		return sizesEqual(size, before);
	}
}

function sizeOf({ width, height }: IBaseHalfCanvasSize): IBaseHalfCanvasSize {
	return { width, height };
}

function sizesEqual(first: IBaseHalfCanvasSize, second: IBaseHalfCanvasSize): boolean {
	return first.width === second.width && first.height === second.height;
}
