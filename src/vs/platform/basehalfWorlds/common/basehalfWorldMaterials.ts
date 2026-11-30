/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The materials an object of a world may be of (docs/specs/world-physics.md,
 * "Materials", D196): physical constants, each figure with the published
 * source it was read from on 2026-11-30. A material gives an object its
 * density and its surface's coefficient of friction; an object's own
 * `density`, `mass`, and `friction` take their place where it gives them.
 */
export interface IBaseHalfWorldMaterial {
	/** The name a world file writes. */
	readonly name: string;
	/** What a cubic centimetre weighs, in grams, and where that was read. */
	readonly density: number;
	readonly densityFrom: string;
	/**
	 * Its coefficient of dry friction against steel, the counterface the
	 * tables give most, where a table gives one, and where: the sliding one
	 * where the table gives it, else the sticking one, the middle of a range.
	 * A material no table gives against steel has none, and its surface takes
	 * the typical 0.5, said as assumed.
	 */
	readonly friction?: number;
	readonly frictionFrom?: string;
}

/** The table of friction read: The Engineering ToolBox, "Friction - Coefficients for Common Materials and Surfaces". */
const TOOLBOX = 'The Engineering ToolBox, "Friction - Coefficients for Common Materials and Surfaces"';
const WOOD_HANDBOOK = 'USDA Forest Products Laboratory, Wood Handbook, FPL-GTR-282 (2021)';

export const BASEHALF_WORLD_MATERIALS: readonly IBaseHalfWorldMaterial[] = [
	{ name: 'PLA', density: 1.24, densityFrom: 'NatureWorks, Ingeo Biopolymer 3D850 Technical Data Sheet (NW3D850_090716V1), p. 1, by ASTM D792' },
	{ name: 'PETG', density: 1.27, densityFrom: 'Eastman, Eastar copolyester 6763 product data sheet (2021-02-18), by ISO 1183' },
	{ name: 'nylon', density: 1.13, densityFrom: 'BASF, Ultramid B3S (a PA6) processing data sheet (09/2026), p. 2, by ISO 1183', friction: 0.4, frictionFrom: `${TOOLBOX}: nylon on steel, 0.4 sticking (no sliding figure)` },
	{ name: 'aluminium', density: 2.7, densityFrom: `${WOOD_HANDBOOK}, ch. 4, p. 4-11: aluminium at room temperature`, friction: 0.47, frictionFrom: `${TOOLBOX}: aluminium on mild steel, 0.61 sticking and 0.47 sliding` },
	{ name: 'steel', density: 7.8, densityFrom: `${WOOD_HANDBOOK}, ch. 4, p. 4-11: steel at room temperature`, friction: 0.42, frictionFrom: `${TOOLBOX}: steel on steel, 0.5 to 0.8 sticking and 0.42 sliding` },
	{ name: 'stainless steel', density: 8.03, densityFrom: 'Cleveland-Cliffs, 304/304L Stainless Steel product data bulletin (May 2021), p. 4: 0.29 lb/in^3', friction: 0.42, frictionFrom: `${TOOLBOX}: the table's steel on steel, 0.42 sliding, which a stainless steel takes as a steel; no stainless row is given` },
	{ name: 'brass', density: 8.53, densityFrom: 'Aurubis, CuZn30 (C26000) material data sheet (EN_2026_01), p. 1', friction: 0.44, frictionFrom: `${TOOLBOX}: brass on steel, 0.51 sticking and 0.44 sliding` },
	{ name: 'wood', density: 0.717, densityFrom: `${WOOD_HANDBOOK}, ch. 4, Table 4-6a: beech at 12% moisture, of specific gravity 0.64 (ch. 5, Table 5-3b)`, friction: 0.4, frictionFrom: `${TOOLBOX}: wood on metal, 0.2 to 0.6 sticking (no sliding figure)` },
	{ name: 'rubber', density: 0.93, densityFrom: 'TSE Industries, Natural Rubber Material Properties: a typical natural rubber compound, specific gravity 0.93' },
	{ name: 'glass', density: 2.5, densityFrom: 'AGC, Planibel technical data sheet (11/2024), p. 4, section 3.2: soda-lime glass at 18 \u00b0C', friction: 0.6, frictionFrom: `${TOOLBOX}: glass on metal, 0.5 to 0.7 sticking (no sliding figure)` }
];

/** The material a file names, by its name, or nothing for a name that is none. */
export function baseHalfWorldMaterial(name: string | undefined): IBaseHalfWorldMaterial | undefined {
	return name === undefined ? undefined : BASEHALF_WORLD_MATERIALS.find(material => material.name === name);
}
