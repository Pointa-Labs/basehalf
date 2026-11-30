/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, append } from '../../../../base/browser/dom.js';
import { KeyCode, KeyMod } from '../../../../base/common/keyCodes.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { BASEHALF_BOARD_FILE_SUFFIX } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { KeybindingsRegistry, KeybindingWeight } from '../../../../platform/keybinding/common/keybindingsRegistry.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IBaseHalfCardDetailSurfaceRegistryService } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardProjectionRegistryService } from '../../cardDetail/common/basehalfCardDetail.js';
import { BASEHALF_BOARD_PROJECTION_ID } from '../common/basehalfBoards.js';
import { BASEHALF_BOARD_SCHEMATIC_PROJECTION_ID, BaseHalfBoardSchematicView } from './basehalfBoardSchematicView.js';
import { BaseHalfBoardView, BaseHalfBoardViewFocusContext } from './basehalfBoardView.js';
import { BASEHALF_BOARD_FIT_COMMAND_ID, BASEHALF_BOARD_ZOOM_IN_COMMAND_ID, BASEHALF_BOARD_ZOOM_OUT_COMMAND_ID } from './basehalfBoardViewControls.js';
// The world view runs its worlds through the worker of boards: the service it reaches is registered here.
import './basehalfWorldRunService.js';

/**
 * The board view of Card Detail (docs/specs/boards.md, "The board view"): a
 * board file opens in it, and has its schematic and Source as its other
 * projections (docs/specs/schematic.md). Its
 * descriptor and how it is drawn are registered from here, as the world view
 * registers its own, before the window restores Card Detail. Registering
 * loads nothing of the engine: its worker starts with the first board that
 * is built.
 */
export class BaseHalfBoardContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.basehalf.board';

	constructor(
		@IBaseHalfCardProjectionRegistryService projectionRegistryService: IBaseHalfCardProjectionRegistryService,
		@IBaseHalfCardDetailSurfaceRegistryService surfaceRegistryService: IBaseHalfCardDetailSurfaceRegistryService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this._register(projectionRegistryService.registerProjection({
			id: BASEHALF_BOARD_PROJECTION_ID,
			label: localize('basehalf.board.projection', "Board"),
			icon: 'codicon-circuit-board',
			// A board file has the extension of every JSON file: it is told by the end of its name.
			selector: { fileNameSuffixes: [BASEHALF_BOARD_FILE_SUFFIX] },
			order: 300,
			defaultPriority: 200
		}));
		this._register(surfaceRegistryService.registerProvider(BASEHALF_BOARD_PROJECTION_ID, {
			create: (parent, _state, host) => {
				const element = append(parent, $('.basehalf-card-detail-surface'));
				return { host: element, instance: instantiationService.createInstance(BaseHalfBoardView, element, host, undefined) };
			}
		}));
		// The schematic, which BaseHalf draws from the board's parts and nets, between the board and its source
		// (docs/specs/schematic.md, "The projection").
		this._register(projectionRegistryService.registerProjection({
			id: BASEHALF_BOARD_SCHEMATIC_PROJECTION_ID,
			label: localize('basehalf.board.schematicProjection', "Schematic"),
			icon: 'codicon-symbol-structure',
			selector: { fileNameSuffixes: [BASEHALF_BOARD_FILE_SUFFIX] },
			order: 250
		}));
		this._register(surfaceRegistryService.registerProvider(BASEHALF_BOARD_SCHEMATIC_PROJECTION_ID, {
			create: (parent, _state, host) => {
				const element = append(parent, $('.basehalf-card-detail-surface'));
				return { host: element, instance: instantiationService.createInstance(BaseHalfBoardSchematicView, element, host, undefined) };
			}
		}));
	}
}

registerWorkbenchContribution2(BaseHalfBoardContribution.ID, BaseHalfBoardContribution, WorkbenchPhase.BlockRestore);

// The keys that zoom the canvas zoom the board while its view has the keyboard, and not the window, which
// would zoom on the same keys (each part zooms by itself, rule 1). Cmd+0, the canvas's Zoom to 100%, fits
// the board to the view: fitted is the board's 100%. Keyboard Shortcuts lists them by the names in
// basehalfKeyedCommands.ts.
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_BOARD_ZOOM_IN_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfBoardViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Equal,
	secondary: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Equal, KeyMod.CtrlCmd | KeyCode.NumpadAdd],
	handler: () => BaseHalfBoardView.withKeyboard?.zoomBy(1)
});
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_BOARD_ZOOM_OUT_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfBoardViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Minus,
	secondary: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Minus, KeyMod.CtrlCmd | KeyCode.NumpadSubtract],
	handler: () => BaseHalfBoardView.withKeyboard?.zoomBy(-1)
});
KeybindingsRegistry.registerCommandAndKeybindingRule({
	id: BASEHALF_BOARD_FIT_COMMAND_ID,
	weight: KeybindingWeight.WorkbenchContrib + 1,
	when: BaseHalfBoardViewFocusContext,
	primary: KeyMod.CtrlCmd | KeyCode.Digit0,
	secondary: [KeyMod.CtrlCmd | KeyCode.Numpad0],
	handler: () => BaseHalfBoardView.withKeyboard?.fit()
});
