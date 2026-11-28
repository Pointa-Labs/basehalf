/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../../base/browser/dom.js';
import { combinedDisposable, IDisposable } from '../../../../base/common/lifecycle.js';

/** Whether the Ctrl key itself is down in a window: it went down and has not come up. */
export interface IBaseHalfControlKey extends IDisposable {
	readonly down: boolean;
}

/**
 * Follows the Ctrl key of a window. A pinch of the trackpad arrives as a
 * wheel event that says Ctrl is held; where Ctrl is also the key that makes
 * the wheel zoom, only the key itself tells the two apart (canvas wheel
 * gestures, "Terms"). The canvas and the world view both read the wheel so.
 */
export function followBaseHalfControlKey(targetWindow: Window): IBaseHalfControlKey {
	let down = false;
	const listeners = combinedDisposable(
		addDisposableListener(targetWindow, 'keydown', (event: KeyboardEvent) => down = event.ctrlKey, true),
		addDisposableListener(targetWindow, 'keyup', (event: KeyboardEvent) => down = event.ctrlKey, true),
		addDisposableListener(targetWindow, 'blur', () => down = false)
	);
	return {
		get down() { return down; },
		dispose: () => listeners.dispose()
	};
}
