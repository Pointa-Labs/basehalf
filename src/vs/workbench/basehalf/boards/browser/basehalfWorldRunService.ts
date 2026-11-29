/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { IBaseHalfWorldRunFiles } from '../../worlds/common/basehalfWorldRunData.js';
import { IBaseHalfWorldRun, IBaseHalfWorldRunEvents, IBaseHalfWorldRunService } from '../../worlds/common/basehalfWorldRunService.js';
import { IBaseHalfBoardEngineService } from './basehalfBoardEngineService.js';

/**
 * Runs the worlds of the world view (docs/specs/world-running.md, "A run in
 * the world view") in the worker that builds and runs boards, which holds the
 * runner of a world and the library of footprints its boards are read with.
 * The world view comes before the boards in the order of the folders, so it
 * reaches this through the interface of `worlds/common/`.
 */
export class BaseHalfWorldRunService implements IBaseHalfWorldRunService {
	declare readonly _serviceBrand: undefined;

	constructor(@IBaseHalfBoardEngineService private readonly engineService: IBaseHalfBoardEngineService) { }

	run(files: IBaseHalfWorldRunFiles, events: IBaseHalfWorldRunEvents): IBaseHalfWorldRun {
		return this.engineService.runWorld(files, events);
	}
}

registerSingleton(IBaseHalfWorldRunService, BaseHalfWorldRunService, InstantiationType.Delayed);
