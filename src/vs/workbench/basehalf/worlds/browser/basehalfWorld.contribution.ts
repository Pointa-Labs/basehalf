/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, append } from '../../../../base/browser/dom.js';
import { KeyCode, KeyMod } from '../../../../base/common/keyCodes.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { BASEHALF_WORLD_FILE_SUFFIX } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { InputFocusedContext } from '../../../../platform/contextkey/common/contextkeys.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { KeybindingsRegistry, KeybindingWeight } from '../../../../platform/keybinding/common/keybindingsRegistry.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IBaseHalfCardDetailSurfaceRegistryService } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardProjectionRegistryService } from '../../cardDetail/common/basehalfCardDetail.js';
import { BASEHALF_WORLD_PROJECTION_ID } from '../common/basehalfWorlds.js';
import { BaseHalfWorldObjectSelectedContext, BaseHalfWorldView, BaseHalfWorldViewFocusContext } from './basehalfWorldView.js';
import { BASEHALF_WORLD_FIT_COMMAND_ID, BASEHALF_WORLD_ZOOM_IN_COMMAND_ID, BASEHALF_WORLD_ZOOM_OUT_COMMAND_ID } from './basehalfWorldViewControls.js';

/**
 * The world view of Card Detail (docs/specs/worlds.md, "The world view"): a
 * world file opens in it, and keeps Source as its other projection. Its
 * descriptor and how it is drawn are registered from here, as Changes and
 * Sequence register theirs, before the window restores Card Detail.
 */
export class BaseHalfWorldContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.basehalf.world';

	constructor(
		@IBaseHalfCardProjectionRegistryService projectionRegistryService: IBaseHalfCardProjectionRegistryService,
		@IBaseHalfCardDetailSurfaceRegistryService surfaceRegistryService: IBaseHalfCardDetailSurfaceRegistryService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this._register(projectionRegistryService.registerProjection({
			id: BASEHALF_WORLD_PROJECTION_ID,
			label: localize('basehalf.world.projection', "World"),
			icon: 'codicon-symbol-method',
			// A world file has the extension of every JSON file: it is told by the end of its name.
			selector: { fileNameSuffixes: [BASEHALF_WORLD_FILE_SUFFIX] },
			order: 300,
			defaultPriority: 200
		}));
		this._register(surfaceRegistryService.registerProvider(BASEHALF_WORLD_PROJECTION_ID, {
			create: (parent, _state, host) => {
				const element = append(parent, $('.basehalf-card-detail-surface'));
				return { host: element, instance: instantiationService.createInstance(BaseHalfWorldView, element, host, undefined) };
			}
		}));
	}
}

registerWorkbenchContribution2(BaseHalfWorldContribution.ID, BaseHalfWorldContribution, WorkbenchPhase.BlockRestore);

// The keys that zoom the canvas zoom the world while its view has the keyboard, and not the window, which
// would zoom on the same keys (each part zooms by itself, rule 1). Cmd+0, the canvas's Zoom to 100%, fits
// the world to the view: fitted is the world's 100%. Keyboard Shortcuts lists them by the names in
// basehalfKeyedCommands.ts.
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_WORLD_ZOOM_IN_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfWorldViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Equal,
	secondary: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Equal, KeyMod.CtrlCmd | KeyCode.NumpadAdd],
	handler: () => BaseHalfWorldView.withKeyboard?.zoomBy(1)
});
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_WORLD_ZOOM_OUT_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfWorldViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Minus,
	secondary: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Minus, KeyMod.CtrlCmd | KeyCode.NumpadSubtract],
	handler: () => BaseHalfWorldView.withKeyboard?.zoomBy(-1)
});
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_WORLD_FIT_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfWorldViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Digit0,
	secondary: [KeyMod.CtrlCmd | KeyCode.Numpad0],
	handler: () => BaseHalfWorldView.withKeyboard?.fit()
});

// Delete and Backspace take the selected objects out of the world's file while the keyboard is on the world and
// the view is in Arrange, and edit the text of a field of the panel of numbers while it is there
// (docs/specs/worlds.md, "Changing a world by hand"). The key is a command, as the canvas's Delete is: a user
// gives it another key or takes it away.
export const BASEHALF_WORLD_REMOVE_OBJECT_COMMAND_ID = 'basehalf.world.removeObject';
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_WORLD_REMOVE_OBJECT_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: ContextKeyExpr.and(BaseHalfWorldViewFocusContext, BaseHalfWorldObjectSelectedContext, InputFocusedContext.toNegated()),
	primary: KeyCode.Delete,
	secondary: [KeyCode.Backspace],
	mac: { primary: KeyCode.Delete, secondary: [KeyCode.Backspace, KeyMod.CtrlCmd | KeyCode.Backspace] },
	handler: () => BaseHalfWorldView.withKeyboard?.removeSelectedObjects()
});
