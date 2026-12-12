/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, getNodeValue } from '../../../base/common/json.js';
import { BASEHALF_WORLD_FILE_NOT_THERE } from '../../basehalfWorlds/common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_NAME, BaseHalfWorldFileFields, BaseHalfWorldFileReader } from '../../basehalfWorlds/common/basehalfWorldFileReader.js';
import { BaseHalfWorldProfile } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfWorldOutlineError } from '../../basehalfWorlds/common/basehalfWorldOutlines.js';
import { IBaseHalfWorldSharedFiles } from '../../basehalfWorlds/common/basehalfWorldShared.js';
import { BASEHALF_BOARD_DEFAULT_RULES, BASEHALF_BOARD_DEFAULT_THICKNESS, BASEHALF_BOARD_FORMAT_VERSION, BASEHALF_BOARD_MOST_NETS, BASEHALF_BOARD_MOST_PARTS, BASEHALF_BOARD_MOST_POURS, BASEHALF_BOARD_POUR_CLEARANCE, BASEHALF_BOARD_POUR_THERMAL, BASEHALF_BOARD_POUR_WIDTH, BaseHalfBoardFootprintLibrary, BaseHalfBoardReading, BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad, IBaseHalfBoardHole, IBaseHalfBoardNet, IBaseHalfBoardNetPin, IBaseHalfBoardPart, IBaseHalfBoardPour, IBaseHalfBoardRules, IBaseHalfBoardThermal } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_ACTUATOR_FIELDS, BASEHALF_BOARD_ACTUATOR_MODELS, BASEHALF_BOARD_MICROSTEPS, BASEHALF_BOARD_MOTOR, BASEHALF_BOARD_SERVO } from './basehalfBoardActuators.js';
import { baseHalfBoardSaturationOhms } from './basehalfBoardDiode.js';
import { BASEHALF_BOARD_BRIDGE_ONE, BASEHALF_BOARD_BRIDGE_TWO, BASEHALF_BOARD_CHIPS, BASEHALF_BOARD_CHIP_SUPPLY, BASEHALF_BOARD_DISPLAY_BUS_PINS, BASEHALF_BOARD_FLASH_MOST, BASEHALF_BOARD_I2C_ADDRESS_LEAST, BASEHALF_BOARD_I2C_ADDRESS_MOST, BASEHALF_BOARD_MODEL_PINS, BaseHalfBoardChipKind, BaseHalfBoardModel, BaseHalfBoardSensorQuantity, IBaseHalfBoardAddressPin, IBaseHalfBoardAddressPins, IBaseHalfBoardBody, IBaseHalfBoardFuses, baseHalfBoardAddressPins } from './basehalfBoardCircuit.js';
import { baseHalfBoardBrownOutReserved, baseHalfBoardStartUpReserved } from './basehalfBoardBrownOut.js';
import { baseHalfBoardTimeText } from './basehalfBoardRegisterCount.js';
import { readBaseHalfBoardRegisterMap } from './basehalfBoardRegisterMapReader.js';
import { BASEHALF_BOARD_TOLERANCE, baseHalfBoardOutlinePolygon, baseHalfBoardOutlinesMeet } from './basehalfBoardGeometry.js';
import { BASEHALF_BOARD_BODY_FIELDS, BASEHALF_BOARD_HEAT_FIELDS, BASEHALF_BOARD_HEAT_MODELS, BASEHALF_BOARD_KELVIN } from './basehalfBoardHeat.js';
import { BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX, BaseHalfBoardKicadFootprintReading, isBaseHalfBoardKicadFootprintName, readBaseHalfBoardKicadFootprint } from './basehalfBoardKicadFootprint.js';
import { BASEHALF_BOARD_SMALL_PART_AMPS, BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS } from './basehalfBoardRatings.js';
import { BASEHALF_BOARD_GIVEN_QUANTITY, BASEHALF_BOARD_GIVEN_UNIT_MOST, BASEHALF_BOARD_SENSED_QUANTITIES, BASEHALF_BOARD_SENSOR_FIELDS, BASEHALF_BOARD_SENSOR_OUTPUT, BASEHALF_BOARD_TEMPERATURE, baseHalfBoardSensorUnit, isBaseHalfBoardGivenQuantity } from './basehalfBoardSensors.js';
import { BASEHALF_BOARD_PART_FILE_KINDS, BASEHALF_BOARD_PART_FILE_SUFFIX, BASEHALF_BOARD_PART_FILE_VERSION, baseHalfBoardPackagesMatch, isBaseHalfBoardPartFileName } from './basehalfBoardPartFiles.js';

/** The supply pins a chip's model needs, by its kind: an AVR chip's VCC, an RP2040's IOVDD, DVDD, and VREG_VIN (D208). */
function baseHalfBoardSupplyPinsOf(kind: BaseHalfBoardChipKind): readonly string[] {
	const supply = BASEHALF_BOARD_CHIP_SUPPLY[kind];
	return [supply.vcc, ...supply.needs];
}

/**
 * Reads the text of a board file (docs/specs/boards.md, "The board file").
 * Every error names its place and its line, and a file with an error gives no
 * board. The library of footprints is asked for each footprint that is named;
 * the one who calls gives it. `set` gives parameters of the file numbers in
 * place of those the file gives them, as a run's `set` does
 * (docs/specs/board-running.md, "The command for agents"): a name that is no
 * parameter of the file is an error at `set.<name>`.
 */
export function readBaseHalfBoard(text: string, footprints: BaseHalfBoardFootprintLibrary, shared?: IBaseHalfWorldSharedFiles, set?: ReadonlyMap<string, number>): BaseHalfBoardReading {
	return new BoardReader(text, footprints, shared, set).read();
}

/** What the name of a net and of a pin is: as a name of a world file, and it may start with a digit, as `5V` and `3V3` do. */
const NET_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** The fields of a part of registers that keeps time, its fields not run, and its time at the start (D213). */
const BASEHALF_BOARD_TIME_FIELDS: readonly string[] = ['counts', 'crystal', 'battery', 'outputs', 'alarms', 'notRun', 'time'];

type Fields = BaseHalfWorldFileFields;

/**
 * A part as far as the nets need it: the numbers of its pads, the names the
 * file gives to pins, each with the number its pin is known by, and the pads
 * of each pin that `pins` gives several, by that number.
 */
interface IPartPins {
	readonly pads: ReadonlySet<string>;
	readonly names: ReadonlyMap<string, string>;
	/** The number a pad's pin is known by, for each pad of a pin of several pads. */
	readonly pinOfPad: ReadonlyMap<string, string>;
	/** The pads of each pin of several pads, by the number it is known by. */
	readonly padsOfPin: ReadonlyMap<string, readonly string[]>;
}

/**
 * A part file read and checked (docs/specs/board-running.md, "Part files",
 * D196): the part it is, its data sheet, its package and pins where it gives
 * them, its model's kind and figures as the file writes them, and the place
 * of each figure in the data sheet.
 */
interface IPartFileRead {
	readonly name: string;
	readonly datasheet: string;
	readonly package?: string;
	readonly pins?: readonly (readonly [string, readonly string[]])[];
	readonly is: string;
	readonly values: Readonly<Record<string, unknown>>;
	readonly from: ReadonlyMap<string, string>;
}

/** The fields of a model that are no figures of its data sheet: what it is, and the pins it names. */
const NOT_FIGURES: readonly string[] = ['is', 'enable', 'outputs', 'between'];
/**
 * And of a part of registers: its registers and its quantities, which say their own places, and the names of its select, its reset,
 * and its body (D207); and what a part that keeps time counts, its crystal, its battery, its outputs, and its alarms, which say their
 * own places too, the fields it does not run, and its time, which is the board's (D213).
 */
const NOT_FIGURES_OF_REGISTERS: readonly string[] = [...NOT_FIGURES, 'registers', 'senses', 'select', 'resets', 'body', 'counts', 'crystal', 'battery', 'alarms', 'notRun', 'time'];

/** What a value of `pins` is, in words, for a value that is no number of a pad and no list of them. */
function given(node: Node): string {
	switch (node.type) {
		case 'number': return Number.isInteger(node.value) ? `${node.value}` : `${node.value}, which is no whole number`;
		case 'boolean': return String(node.value);
		case 'null': return 'null';
		case 'object': return 'an object';
		default: return 'a value of another kind';
	}
}

/** A whole number that is not less than 0, as a number or as a text in tens or in sixteens (`"0x48"`): nothing for anything else. */
function wholeOf(value: unknown): number | undefined {
	if (typeof value === 'number') {
		return Number.isInteger(value) && value >= 0 ? value : undefined;
	}
	if (typeof value === 'string' && /^(0[xX][0-9a-fA-F]+|[0-9]+)$/.test(value)) {
		return Number(value);
	}
	return undefined;
}

function quoted(values: Iterable<string>): string {
	return [...values].map(value => `"${value}"`).join(', ');
}

class BoardReader extends BaseHalfWorldFileReader {

	/** The footprints that were asked for, by name, so that each is made once. */
	private readonly named = new Map<string, IBaseHalfBoardFootprint | string>();
	/** The footprint files that were read, by their paths, so that each is read once. */
	private readonly files = new Map<string, BaseHalfBoardKicadFootprintReading>();
	/** The part files that were read, by their paths, so that each is read once (D196). */
	private readonly partFiles = new Map<string, { readonly read?: IPartFileRead; readonly errors: readonly { readonly path: string; readonly line: number; readonly message: string }[] }>();
	/** The board's rules, which a footprint file's own clearance is held against. */
	private rules: IBaseHalfBoardRules = BASEHALF_BOARD_DEFAULT_RULES;
	/** Whether a part file is being read, whose registers and quantities of a part of registers say their places in its data sheet (D207). */
	private readingPartFile = false;
	/** The bodies of the board by name, which a heater, a thermistor, and a fan name (docs/specs/world-running.md, "Bodies"), with the node of each. */
	private readonly bodies = new Map<string, IBaseHalfBoardBody>();
	private readonly bodyNodes = new Map<string, Node>();

	constructor(text: string, private readonly footprints: BaseHalfBoardFootprintLibrary, shared?: IBaseHalfWorldSharedFiles, set?: ReadonlyMap<string, number>) {
		super(text, 'A board file', set, shared);
	}

	/** A board's parameters are sizes: a range makes a parameter of a world a joint (D181). */
	protected override takesRanges(): boolean {
		return false;
	}

	read(): BaseHalfBoardReading {
		const root = this.parse();
		if (!root) {
			return { errors: this.errors };
		}
		const top = this.fields(root, '', ['board', 'shared', 'parameters', 'outline', 'thickness', 'layers', 'rules', 'holes', 'parts', 'nets', 'open', 'pours', 'bodies']);
		if (!top) {
			return { errors: this.errors };
		}
		const version = top.get('board');
		if (!version) {
			this.fail('board', root, 'A board file says its version: "board": 1.');
		} else if (version.type !== 'number' || !Number.isInteger(version.value) || version.value < 1) {
			this.fail('board', version, '"board" is the version of the format, 1.');
		} else if (version.value > BASEHALF_BOARD_FORMAT_VERSION) {
			this.fail('board', version, `This board was written for a later BaseHalf (version ${version.value} of the format); this one reads version ${BASEHALF_BOARD_FORMAT_VERSION}.`);
			return { errors: this.errors };
		}
		const sharedFiles = top.get('shared');
		if (sharedFiles) {
			this.readShared(sharedFiles);
		}
		const parameters = top.get('parameters');
		if (parameters) {
			this.readParameters(parameters);
		}
		this.refuseUnknownSet(root);

		const outlineNode = top.get('outline');
		const outline = outlineNode ? this.readProfile(outlineNode, 'outline') : this.fail('outline', root, 'A board file has an "outline".');
		if (outline && outlineNode) {
			try {
				baseHalfBoardOutlinePolygon(outline);
			} catch (error) {
				if (!(error instanceof BaseHalfWorldOutlineError)) {
					throw error;
				}
				this.fail('outline', outlineNode, `The outline cannot be drawn: ${error.message}.`);
			}
		}

		let thickness = BASEHALF_BOARD_DEFAULT_THICKNESS;
		const thicknessNode = top.get('thickness');
		if (thicknessNode) {
			const value = this.number(thicknessNode, 'thickness');
			if (value !== undefined && !(value > 0)) {
				this.fail('thickness', thicknessNode, `"thickness" is larger than 0; it is ${value}.`);
			} else if (value !== undefined) {
				thickness = value;
			}
		}
		const layersNode = top.get('layers');
		if (layersNode && (layersNode.type !== 'number' || layersNode.value !== 2)) {
			this.fail('layers', layersNode, '"layers" is 2: a board of this version has copper on its two sides and nowhere between them.');
		}
		const rulesNode = top.get('rules');
		const rules = rulesNode ? this.readRules(rulesNode) : BASEHALF_BOARD_DEFAULT_RULES;
		this.rules = rules ?? BASEHALF_BOARD_DEFAULT_RULES;
		// The bodies before the parts, whose models name them.
		const bodiesNode = top.get('bodies');
		if (bodiesNode) {
			this.readBodies(bodiesNode);
		}

		// A part's name is unique among parts and holes.
		const names = new Set<string>();
		const holes: IBaseHalfBoardHole[] = [];
		const holesNode = top.get('holes');
		if (holesNode) {
			if (holesNode.type !== 'array') {
				this.fail('holes', holesNode, '"holes" is a list.');
			} else {
				(holesNode.children ?? []).forEach((node, index) => {
					const hole = this.readHole(node, `holes[${index}]`, names);
					if (hole) {
						holes.push(hole);
					}
				});
			}
		}

		const parts: IBaseHalfBoardPart[] = [];
		// Every part that has a name, also one with an error elsewhere, so that a net is not told its part is missing.
		const pinsOfPart = new Map<string, IPartPins | undefined>();
		const partsNode = top.get('parts');
		if (!partsNode) {
			this.fail('parts', root, 'A board file has a list of "parts".');
		} else if (partsNode.type !== 'array') {
			this.fail('parts', partsNode, '"parts" is a list.');
		} else {
			const count = (partsNode.children ?? []).length;
			if (count > BASEHALF_BOARD_MOST_PARTS) {
				this.fail('parts', partsNode, `A board has at most ${BASEHALF_BOARD_MOST_PARTS} parts; this one has ${count}.`);
			}
			(partsNode.children ?? []).forEach((node, index) => {
				const part = this.readPart(node, `parts[${index}]`, names, pinsOfPart);
				if (part) {
					// A board that is run has one microcontroller.
					const first = part.model?.is === 'chip' ? parts.find(other => other.model?.is === 'chip') : undefined;
					if (first) {
						this.fail(`parts[${index}].model`, node, `A board is run with one microcontroller, and "${first.name}" is one already.`);
					}
					parts.push(part);
				}
			});
		}

		const nets: IBaseHalfBoardNet[] = [];
		// The net each pin is in, by its part and the number of its pad.
		const netOfPin = new Map<string, string>();
		// The name of every net, also of one with an error elsewhere, so that a pour is not told its net is missing.
		const netNames = new Set<string>();
		const netsNode = top.get('nets');
		if (netsNode) {
			if (netsNode.type !== 'array') {
				this.fail('nets', netsNode, '"nets" is a list.');
			} else {
				const count = (netsNode.children ?? []).length;
				if (count > BASEHALF_BOARD_MOST_NETS) {
					this.fail('nets', netsNode, `A board has at most ${BASEHALF_BOARD_MOST_NETS} nets; this one has ${count}.`);
				}
				(netsNode.children ?? []).forEach((node, index) => {
					const net = this.readNet(node, `nets[${index}]`, netNames, pinsOfPart, netOfPin, rules?.width ?? BASEHALF_BOARD_DEFAULT_RULES.width);
					if (net) {
						nets.push(net);
					}
				});
			}
		}

		// The pins that are left open on purpose: none of them is a pin of a net, and none is said twice.
		const open: IBaseHalfBoardNetPin[] = [];
		const openNode = top.get('open');
		if (openNode && openNode.type !== 'array') {
			this.fail('open', openNode, '"open" is a list of the pins that are left without a connection on purpose, each written as "U1.4".');
		} else if (openNode) {
			const said = new Set<string>();
			(openNode.children ?? []).forEach((child, index) => {
				const pin = this.readPin(child, `open[${index}]`, pinsOfPart);
				if (!pin) {
					return;
				}
				const key = `${pin.part}.${pin.pin}`;
				const net = netOfPin.get(key);
				if (net !== undefined) {
					this.fail(`open[${index}]`, child, `"${pin.text}" is in the net "${net}"; a pin of a net is not left open.`);
				} else if (said.has(key)) {
					this.fail(`open[${index}]`, child, `"${pin.text}" is in "open" twice.`);
				} else {
					said.add(key);
					open.push(pin);
				}
			});
		}

		// The copper areas, each of a net the file names.
		let pours: IBaseHalfBoardPour[] | undefined;
		const poursNode = top.get('pours');
		if (poursNode && poursNode.type !== 'array') {
			this.fail('pours', poursNode, '"pours" is a list of copper areas, each with its "net" and its "side": [{ "net": "GND", "side": "both" }].');
		} else if (poursNode) {
			const count = (poursNode.children ?? []).length;
			if (count > BASEHALF_BOARD_MOST_POURS) {
				this.fail('pours', poursNode, `A board has at most ${BASEHALF_BOARD_MOST_POURS} pours; this one has ${count}.`);
			}
			pours = [];
			for (const [index, child] of (poursNode.children ?? []).entries()) {
				const pour = this.readPour(child, `pours[${index}]`, netNames, outline, pours);
				if (pour) {
					pours.push(pour);
				}
			}
		}

		// A body's name is no part's or hole's, so that what is found at it is told from what is found at a part.
		for (const [name, node] of this.bodyNodes) {
			if (names.has(name)) {
				this.fail(`bodies.${name}`, node, `"${name}" is the name of a part or a hole of the board too: give the body a name of its own.`);
			}
		}

		if (this.errors.length > 0 || !outline || !rules) {
			return { errors: this.errors };
		}
		return { board: { parameters: this.parameters, ...this.sharedParameters.size > 0 ? { sharedParameters: this.sharedParameters } : {}, outline, thickness, rules, holes, parts, nets, open, ...pours ? { pours } : {}, ...this.bodies.size > 0 ? { bodies: this.bodies } : {} } };
	}

	/**
	 * The bodies of the board (docs/specs/world-running.md, "Bodies"): each by
	 * its name, with its heat capacity and its loss to the air, both larger
	 * than 0, and the highest temperature it takes and the one it starts at,
	 * where the file gives them.
	 */
	private readBodies(node: Node): void {
		const example = '{ "hotend": { "capacity": 13, "loss": 0.065, "most": 285 } }';
		if (node.type !== 'object') {
			this.fail('bodies', node, `"bodies" are the bodies the board's heaters heat and its thermistors read, each by its name: ${example}.`);
			return;
		}
		for (const property of node.children ?? []) {
			const key = property.children?.[0];
			const value = property.children?.[1];
			const name = String(key?.value);
			const path = `bodies.${name}`;
			if (!BASEHALF_WORLD_NAME.test(name)) {
				this.fail(path, key ?? property, 'The name of a body is letters, digits, "-", and "_", and starts with a letter.');
				continue;
			}
			if (this.bodies.has(name) || this.bodyNodes.has(name)) {
				this.fail(path, key ?? property, `The body "${name}" is given twice.`);
				continue;
			}
			this.bodyNodes.set(name, key ?? property);
			if (!value || value.type !== 'object') {
				this.fail(path, value ?? property, `A body is its figures in braces: ${example}.`);
				continue;
			}
			const fields = this.fields(value, path, BASEHALF_BOARD_BODY_FIELDS);
			if (!fields) {
				continue;
			}
			const capacity = this.positive(fields, 'capacity', path, value);
			const loss = this.positive(fields, 'loss', path, value);
			// A temperature is above the absolute zero.
			const temperature = (field: 'most' | 'start'): number | undefined | false => {
				const valueNode = fields.get(field);
				if (!valueNode) {
					return undefined;
				}
				const degrees = this.number(valueNode, `${path}.${field}`);
				if (degrees !== undefined && !(degrees > -BASEHALF_BOARD_KELVIN)) {
					this.fail(`${path}.${field}`, valueNode, `"${field}" is a temperature in degrees Celsius, above ${-BASEHALF_BOARD_KELVIN}; it is ${degrees}.`);
					return false;
				}
				return degrees ?? false;
			};
			const most = temperature('most'), start = temperature('start');
			if (capacity !== undefined && loss !== undefined && most !== false && start !== false) {
				this.bodies.set(name, { capacity, loss, ...most !== undefined ? { most } : {}, ...start !== undefined ? { start } : {} });
			}
		}
	}

	/** The body a heater heats, a thermistor reads, or a fan cools, by its name, which is one of the board's bodies. */
	private bodyOf(node: Node, path: string): string | undefined {
		if (node.type === 'string' && this.bodies.has(node.value)) {
			return node.value;
		}
		const named = [...this.bodyNodes.keys()];
		return this.fail(path, node, `"${path.slice(path.lastIndexOf('.') + 1)}" names a body of the board's "bodies", in quotes${named.length > 0 ? `; its bodies are ${quoted(named)}` : ', and the board has none: give it "bodies", as "bodies": { "hotend": { "capacity": 13, "loss": 0.065 } }'}.`);
	}

	/**
	 * An analog sensor (docs/specs/board-running.md, "An analog sensor",
	 * D195): what it `senses` and its `curve` at least, from its data sheet,
	 * in its model or its part file (D196); the run knows no sensor by its
	 * name. Its supply, its ground, and its outputs are pins the part names.
	 */
	private readSensor(fields: Fields | undefined, path: string, node: Node, needs: (needed: readonly string[], who: string) => boolean): BaseHalfBoardModel | undefined {
		const example = '{ "is": "sensor", "senses": "distance", "curve": [[40, 2.72], [100, 1.27], [300, 0.43]] }';
		const sensesNode = fields?.get('senses');
		let senses: BaseHalfBoardSensorQuantity | undefined;
		if (sensesNode) {
			// One of the quantities a world works out, temperature, which the board's heat works out, or the name of one the run does not,
			// which a run is given (D210).
			if (sensesNode.type !== 'string' || !BASEHALF_BOARD_GIVEN_QUANTITY.test(sensesNode.value)) {
				return this.fail(`${path}.senses`, sensesNode, `"senses" is what the sensor senses: ${quoted(BASEHALF_BOARD_SENSED_QUANTITIES)}, which a world's "accelerometer", "gyroscope", "distance", or "force" sets; "temperature", of the body it is on or the air; or the name of a quantity the run does not work out, a word in lower case with its "unit", as "moisture" in "%", which a run is given.`);
			}
			senses = sensesNode.value as BaseHalfBoardSensorQuantity;
		}
		// The unit of a quantity the run does not work out, as its data sheet writes it (D210); the four a world works out have theirs.
		const unitNode = fields?.get('unit');
		let unit: string | undefined;
		if (unitNode) {
			if (unitNode.type !== 'string' || unitNode.value.trim().length === 0 || unitNode.value.length > BASEHALF_BOARD_GIVEN_UNIT_MOST) {
				return this.fail(`${path}.unit`, unitNode, `"unit" is the unit a quantity the run does not work out is in, as its data sheet writes it, ${BASEHALF_BOARD_GIVEN_UNIT_MOST} characters at most: "%", "lx", "ppm".`);
			}
			if (senses !== undefined && !isBaseHalfBoardGivenQuantity(senses)) {
				return this.fail(`${path}.unit`, unitNode, `"${senses}" is a quantity the run works out, in ${baseHalfBoardSensorUnit(senses, undefined)}: "unit" goes with a quantity the run does not work out, which a run is given.`);
			}
			unit = unitNode.value as string;
		}
		if (senses !== undefined && isBaseHalfBoardGivenQuantity(senses) && unit === undefined) {
			return this.fail(`${path}.senses`, sensesNode!, `"${senses}" is a quantity the run does not work out, which a run is given: give the unit its curve is in, "unit", as its data sheet writes it, as "%".`);
		}
		const curveNode = fields?.get('curve');
		const curve = curveNode ? this.readSensorCurve(curveNode, `${path}.curve`) : undefined;
		if (curveNode && !curve) {
			return undefined;
		}
		if (!senses || !curve) {
			return this.fail(path, node, `A sensor gives what it "senses" and its "curve" from its data sheet, in its model or in its part file: ${example}.`);
		}
		let wrong = false;
		const figure = (name: 'supply' | 'amps' | 'ohms' | 'every' | 'delay' | 'noise' | 'reads', positive: boolean): number | undefined => {
			const figureNode = fields?.get(name);
			if (!figureNode) {
				return undefined;
			}
			const figured = this.number(figureNode, `${path}.${name}`);
			if (figured === undefined) {
				wrong = true;
			} else if (name !== 'reads' && (positive ? !(figured > 0) : !(figured >= 0))) {
				wrong = true;
				this.fail(`${path}.${name}`, figureNode, `"${name}" is ${positive ? 'larger than 0' : 'not less than 0'}; it is ${figured}.`);
				return undefined;
			}
			return figured;
		};
		const supply = figure('supply', true), amps = figure('amps', true), ohms = figure('ohms', true), every = figure('every', true), delay = figure('delay', false), noise = figure('noise', false), reads = figure('reads', false);
		const outputsNode = fields?.get('outputs');
		let outputs: readonly string[] = [BASEHALF_BOARD_SENSOR_OUTPUT];
		if (outputsNode) {
			const names = outputsNode.type === 'array' ? (outputsNode.children ?? []).map(child => child.type === 'string' ? child.value as string : undefined) : undefined;
			if (!names || names.length === 0 || names.some(name => name === undefined || name === 'VCC' || name === 'GND') || new Set(names).size !== names.length) {
				return this.fail(`${path}.outputs`, outputsNode, '"outputs" names the pins of the sensor that give its curve, each once, and none of them its "VCC" or its "GND": ["XOUT", "YOUT", "ZOUT"].');
			}
			outputs = names as string[];
		}
		// The body of heat a sensor of temperature is on, as a thermistor's (D210); the air unless given.
		const bodyNode = fields?.get('body');
		let body: string | undefined;
		if (bodyNode) {
			if (senses !== BASEHALF_BOARD_TEMPERATURE) {
				return this.fail(`${path}.body`, bodyNode, `"body" is the body of heat a sensor of "temperature" is on, which it reads as a thermistor reads its body: a sensor of "${senses}" reads none.`);
			}
			body = this.bodyOf(bodyNode, `${path}.body`);
			if (body === undefined) {
				return undefined;
			}
		}
		if (wrong || !needs(['VCC', 'GND', ...outputs], 'A sensor')) {
			return undefined;
		}
		// What it draws and the resistance of its outputs are its own, or a typical small part's, said as assumed (D196).
		const typical = [...amps === undefined ? ['amps' as const] : [], ...ohms === undefined ? ['ohms' as const] : []];
		return {
			is: 'sensor', senses, ...unit !== undefined ? { unit } : {}, ...body !== undefined ? { body } : {}, curve, ...supply !== undefined ? { supply } : {}, outputs,
			amps: amps ?? BASEHALF_BOARD_SMALL_PART_AMPS, ohms: ohms ?? BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS,
			reads: reads ?? (senses === 'distance' ? curve[curve.length - 1][0] : 0),
			...every !== undefined ? { every } : {}, ...delay !== undefined ? { delay } : {}, ...noise !== undefined ? { noise } : {},
			...typical.length > 0 ? { typical } : {}
		};
	}

	/** A sensor's curve: at least two points, each what it senses and the volts of its output there, what it senses rising. */
	private readSensorCurve(node: Node, path: string): readonly (readonly [number, number])[] | undefined {
		if (node.type !== 'array' || (node.children ?? []).length < 2) {
			return this.fail(path, node, '"curve" is what the sensor senses against the volts of its output, from its data sheet, at least two points, what it senses rising: [[40, 2.65], [100, 1.13], [300, 0.4]].');
		}
		const points: (readonly [number, number])[] = [];
		for (const [index, child] of (node.children ?? []).entries()) {
			const at = `${path}[${index}]`;
			const pair = this.numbers(child, at, 2);
			if (!pair) {
				return undefined;
			}
			const before = points[points.length - 1];
			if (before && !(pair[0] > before[0])) {
				return this.fail(at, child, `What the sensor senses rises from point to point of its curve: ${pair[0]} comes after ${before[0]}.`);
			}
			if (!(pair[1] >= 0)) {
				return this.fail(at, child, `The volts of the sensor's output are not less than 0; they are ${pair[1]}.`);
			}
			points.push([pair[0], pair[1]]);
		}
		return points;
	}

	/**
	 * The drops of a bipolar bridge's switch from its data sheet (D235): one
	 * or two points, each the volts it drops at a current, the currents
	 * rising, and the second drop more than its junction's alone would be.
	 */
	private readSaturation(node: Node, path: string, which: 'source' | 'sink'): readonly (readonly [number, number])[] | undefined {
		const example = which === 'source' ? '[[1.35, 1], [2, 2]]' : '[[1.2, 1], [1.7, 2]]';
		if (node.type !== 'array' || !(node.children ?? []).length || (node.children ?? []).length > 2) {
			return this.fail(path, node, `"${which}" is what the switch ${which === 'source' ? 'from VM' : 'to GND'} drops, from the data sheet: one or two points, each its volts at a current, as ${example}.`);
		}
		const points: (readonly [number, number])[] = [];
		for (const [index, child] of (node.children ?? []).entries()) {
			const at = `${path}[${index}]`;
			const pair = this.numbers(child, at, 2);
			if (!pair) {
				return undefined;
			}
			if (!(pair[0] > 0) || !(pair[1] > 0)) {
				return this.fail(at, child, `A drop of the switch is its volts at a current, both above 0, as ${example}.`);
			}
			const before = points[points.length - 1];
			if (before && !(pair[1] > before[1])) {
				return this.fail(at, child, `The currents of the drops rise from point to point: ${pair[1]} comes after ${before[1]}.`);
			}
			points.push([pair[0], pair[1]]);
		}
		if (baseHalfBoardSaturationOhms(points) === undefined) {
			return this.fail(path, node, `A switch drops more at more current, by its junction and its resistance: ${points[1][0]} V at ${points[1][1]} A is too little after ${points[0][0]} V at ${points[0][1]} A.`);
		}
		return points;
	}

	/**
	 * A thermistor's table, as its maker gives it (docs/specs/world-running.md,
	 * "Heaters, thermistors, and fans"): at least two points, each a
	 * temperature in degrees Celsius and the resistance there, the
	 * temperatures rising and the resistances falling.
	 */
	private readThermistorTable(node: Node, path: string): readonly (readonly [number, number])[] | undefined {
		if (node.type !== 'array' || (node.children ?? []).length < 2) {
			return this.fail(path, node, '"table" is the maker\'s list of temperatures in degrees Celsius and the resistances there, at least two, the temperatures rising: [[25, 100000], [100, 6975], [200, 745]].');
		}
		const points: (readonly [number, number])[] = [];
		for (const [index, child] of (node.children ?? []).entries()) {
			const at = `${path}[${index}]`;
			const pair = this.numbers(child, at, 2);
			if (!pair) {
				return undefined;
			}
			const [celsius, ohms] = pair;
			const before = points[points.length - 1];
			if (!(celsius > -BASEHALF_BOARD_KELVIN)) {
				return this.fail(at, child, `A temperature of the table is in degrees Celsius, above ${-BASEHALF_BOARD_KELVIN}; it is ${celsius}.`);
			}
			if (!(ohms > 0)) {
				return this.fail(at, child, `A resistance of the table is larger than 0; it is ${ohms}.`);
			}
			if (before && !(celsius > before[0])) {
				return this.fail(at, child, `The temperatures of the table rise from point to point: ${celsius} comes after ${before[0]}.`);
			}
			if (before && !(ohms < before[1])) {
				return this.fail(at, child, `The resistance of an NTC thermistor falls as it warms: ${ohms} ohms at ${celsius} \u00b0C is not below the ${before[1]} ohms at ${before[0]} \u00b0C.`);
			}
			points.push([celsius, ohms]);
		}
		return points;
	}

	/**
	 * A copper area (docs/specs/boards.md, "Pours"): a net of the board, its
	 * sides, and what it keeps and leaves, each given or as KiCad gives a new
	 * zone, within the rules of the board.
	 */
	private readPour(node: Node, path: string, netNames: ReadonlySet<string>, board: BaseHalfWorldProfile | undefined, earlier: readonly IBaseHalfBoardPour[]): IBaseHalfBoardPour | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['net', 'side', 'clearance', 'thermal', 'width', 'outline', 'carries']);
		if (!fields) {
			return undefined;
		}
		let net: string | undefined;
		const netNode = this.required(fields, 'net', path, node);
		if (netNode && netNode.type !== 'string') {
			this.fail(`${path}.net`, netNode, '"net" is the name of a net of the board, in quotes: "GND".');
		} else if (netNode && !netNames.has(netNode.value)) {
			this.fail(`${path}.net`, netNode, netNames.size === 0
				? `"${netNode.value}" is no net of the board, which has none: a pour is copper of a net of "nets".`
				: `"${netNode.value}" is no net of the board; its nets are ${quoted(netNames)}.`);
		} else if (netNode) {
			net = netNode.value;
		}

		let sides: readonly BaseHalfBoardSide[] | undefined;
		const sideNode = this.required(fields, 'side', path, node);
		if (sideNode) {
			const value = sideNode.type === 'string' ? sideNode.value : undefined;
			sides = value === 'top' ? ['top'] : value === 'bottom' ? ['bottom'] : value === 'both' ? ['top', 'bottom'] : this.fail(`${path}.side`, sideNode, '"side" is "top", "bottom", or "both".');
		}

		// A pour keeps at least the board's clearance from copper of other nets.
		const least = this.rules.clearance;
		let clearance = Math.max(BASEHALF_BOARD_POUR_CLEARANCE, least);
		const clearanceNode = fields.get('clearance');
		if (clearanceNode) {
			const value = this.number(clearanceNode, `${path}.clearance`);
			if (value !== undefined && value < least - BASEHALF_BOARD_TOLERANCE) {
				this.fail(`${path}.clearance`, clearanceNode, `A pour keeps at least the board's clearance, ${least}, from copper of other nets; this one asks ${value}.`);
			} else if (value !== undefined) {
				clearance = value;
			}
		}

		let width = BASEHALF_BOARD_POUR_WIDTH;
		if (fields.has('width')) {
			const value = this.positive(fields, 'width', path, node);
			if (value !== undefined) {
				width = value;
			}
		}

		let thermal: IBaseHalfBoardThermal | undefined = BASEHALF_BOARD_POUR_THERMAL;
		const thermalNode = fields.get('thermal');
		if (thermalNode && thermalNode.type === 'boolean' && thermalNode.value === false) {
			thermal = undefined;
		} else if (thermalNode && thermalNode.type === 'object') {
			const thermalFields = this.fields(thermalNode, `${path}.thermal`, ['gap', 'width']);
			const gap = thermalFields?.has('gap') ? this.positive(thermalFields, 'gap', `${path}.thermal`, thermalNode) : BASEHALF_BOARD_POUR_THERMAL.gap;
			const spokes = thermalFields?.has('width') ? this.positive(thermalFields, 'width', `${path}.thermal`, thermalNode) : BASEHALF_BOARD_POUR_THERMAL.width;
			thermal = gap !== undefined && spokes !== undefined ? { gap, width: spokes } : undefined;
		} else if (thermalNode) {
			this.fail(`${path}.thermal`, thermalNode, '"thermal" is how a pad of the net is joined to the pour: { "gap": 0.5, "width": 0.5 }, the gap around the pad and the width of the spokes that cross it, or false for pads joined solid.');
		}
		if (thermal && this.errors.length === before && thermal.width < width - BASEHALF_BOARD_TOLERANCE) {
			this.fail(`${path}.thermal`, thermalNode ?? node, `The spokes of a thermal are at least as wide as the pour's least width, ${width}; these are ${thermal.width}.`);
		}

		let outline: BaseHalfWorldProfile | undefined;
		const outlineNode = fields.get('outline');
		if (outlineNode) {
			outline = this.readProfile(outlineNode, `${path}.outline`);
			let polygon: BaseHalfBoardVec2[] | undefined;
			try {
				polygon = outline && baseHalfBoardOutlinePolygon(outline);
			} catch (error) {
				if (!(error instanceof BaseHalfWorldOutlineError)) {
					throw error;
				}
				outline = this.fail(`${path}.outline`, outlineNode, `The outline cannot be drawn: ${error.message}.`);
			}
			let boardPolygon: BaseHalfBoardVec2[] | undefined;
			try {
				boardPolygon = board && baseHalfBoardOutlinePolygon(board);
			} catch {
				// The board's outline has its own error.
			}
			if (polygon && boardPolygon && !baseHalfBoardOutlinesMeet(polygon, boardPolygon)) {
				outline = this.fail(`${path}.outline`, outlineNode, 'The outline of the pour lies wholly outside the board: it pours no copper.');
			}
		}

		// A pour that carries its net covers one side of the whole board; one pour carries a net, and a side carries one net (D177).
		let carries = false;
		const carriesNode = fields.get('carries');
		if (carriesNode && carriesNode.type !== 'boolean') {
			this.fail(`${path}.carries`, carriesNode, '"carries" is true for a pour that carries its net in place of its traces, or false.');
		} else if (carriesNode?.value === true) {
			const sideNames = (one: readonly BaseHalfBoardSide[]) => one.length > 1 ? 'both sides' : `the ${one[0]}`;
			const side = sides?.length === 1 ? sides[0] : undefined;
			const byNet = net === undefined ? undefined : earlier.find(other => other.carries && other.net === net);
			const bySide = side === undefined ? undefined : earlier.find(other => other.carries && other.sides.length === 1 && other.sides[0] === side);
			if (sides && sides.length > 1) {
				this.fail(`${path}.carries`, carriesNode, `A pour that carries its net covers one side of the whole board, and this one is of both: carry the net on one side and pour it on the other, [{ "net": "${net ?? 'GND'}", "side": "bottom", "carries": true }, { "net": "${net ?? 'GND'}", "side": "top" }].`);
			} else if (outlineNode) {
				this.fail(`${path}.carries`, carriesNode, 'A pour that carries its net covers one side of the whole board, and this one has an "outline": leave the outline out, or let the pour add copper to the traces of its net without "carries".');
			} else if (byNet) {
				this.fail(`${path}.carries`, carriesNode, `"${net}" is carried by ${byNet.path} already, on ${sideNames(byNet.sides)}: a net is carried by one pour. Pour it here without "carries".`);
			} else if (bySide) {
				this.fail(`${path}.carries`, carriesNode, `The ${bySide.sides[0]} carries "${bySide.net}" by ${bySide.path} already: a side carries one net, whose plane it is.`);
			} else {
				carries = true;
			}
		}

		if (this.errors.length > before || net === undefined || !sides) {
			return undefined;
		}
		return { line: this.lineAt(node.offset), path, net, sides, clearance, thermal, width, outline, carries };
	}

	// --- values

	private requiredVec2(fields: Fields, name: string, path: string, owner: Node): BaseHalfBoardVec2 | undefined {
		const node = this.required(fields, name, path, owner);
		return node ? this.vec2(node, `${path}.${name}`) : undefined;
	}

	private words(fields: Fields, name: string, path: string): string | undefined {
		const node = fields.get(name);
		if (!node) {
			return undefined;
		}
		if (node.type !== 'string') {
			return this.fail(`${path}.${name}`, node, `"${name}" is text in quotes.`);
		}
		return node.value;
	}

	// --- rules and holes

	private readRules(node: Node): IBaseHalfBoardRules | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, 'rules', ['clearance', 'width', 'via', 'edge', 'holeGap', 'silkWidth', 'copper', 'rise']);
		if (!fields) {
			return undefined;
		}
		const defaults = BASEHALF_BOARD_DEFAULT_RULES;
		const clearance = fields.has('clearance') ? this.positive(fields, 'clearance', 'rules', node) : defaults.clearance;
		const width = fields.has('width') ? this.positive(fields, 'width', 'rules', node) : defaults.width;
		let via: BaseHalfBoardVec2 | undefined = defaults.via;
		const viaNode = fields.get('via');
		if (viaNode) {
			via = this.vec2(viaNode, 'rules.via');
			if (via && !(via[1] > 0 && via[0] > via[1])) {
				via = this.fail('rules.via', viaNode, '"via" is the pad and the drill of a via, as diameters: the drill is larger than 0 and the pad larger than the drill.');
			}
		}
		const edge = this.notNegative(fields, 'edge', defaults.edge);
		const holeGap = this.notNegative(fields, 'holeGap', defaults.holeGap);
		// 0 prints every line at the width its footprint gives it (Boards, "Printed lines").
		const silkWidth = this.notNegative(fields, 'silkWidth', defaults.silkWidth);
		// The copper's thickness and the rise it may warm by at its current, which a run holds it to (D191).
		const copper = fields.has('copper') ? this.positive(fields, 'copper', 'rules', node) : defaults.copper;
		const rise = fields.has('rise') ? this.positive(fields, 'rise', 'rules', node) : defaults.rise;
		if (this.errors.length > before || clearance === undefined || width === undefined || !via || edge === undefined || holeGap === undefined || silkWidth === undefined || copper === undefined || rise === undefined) {
			return undefined;
		}
		return { clearance, width, via, edge, holeGap, silkWidth, copper, rise };
	}

	/** A distance of the rules that may be 0: the one the file gives, or the default where it gives none. */
	private notNegative(fields: Fields, name: string, otherwise: number): number | undefined {
		const node = fields.get(name);
		if (!node) {
			return otherwise;
		}
		const value = this.number(node, `rules.${name}`);
		if (value !== undefined && value < 0) {
			return this.fail(`rules.${name}`, node, `"${name}" is not less than 0; it is ${value}.`);
		}
		return value;
	}

	private readHole(node: Node, path: string, names: Set<string>): IBaseHalfBoardHole | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'at', 'diameter']);
		if (!fields) {
			return undefined;
		}
		const nameNode = this.required(fields, 'name', path, node);
		const name = nameNode ? this.name(nameNode, `${path}.name`, names, 'a hole') : undefined;
		const at = this.requiredVec2(fields, 'at', path, node);
		const diameter = this.positive(fields, 'diameter', path, node);
		if (this.errors.length > before || name === undefined || !at || diameter === undefined) {
			return undefined;
		}
		return { name, line: this.lineAt(node.offset), path, at, diameter };
	}

	// --- parts

	private readPart(node: Node, path: string, names: Set<string>, pinsOfPart: Map<string, IPartPins | undefined>): IBaseHalfBoardPart | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'footprint', 'at', 'rotate', 'side', 'value', 'part', 'height', 'body', 'leads', 'pins', 'place', 'model']);
		if (!fields) {
			return undefined;
		}
		const nameNode = this.required(fields, 'name', path, node);
		const name = nameNode ? this.name(nameNode, `${path}.name`, names, 'a part') : undefined;
		// A part whose name is taken is a part all the same: a net that names it is not told that there is none.
		if (nameNode?.type === 'string' && !pinsOfPart.has(nameNode.value)) {
			pinsOfPart.set(nameNode.value, undefined);
		}

		let footprintName: string | undefined;
		let footprint: IBaseHalfBoardFootprint | undefined;
		const footprintNode = this.required(fields, 'footprint', path, node);
		if (footprintNode?.type === 'string' && isBaseHalfBoardKicadFootprintName(footprintNode.value)) {
			footprintName = footprintNode.value;
			footprint = this.footprintFile(footprintNode.value, footprintNode, `${path}.footprint`, false);
		} else if (footprintNode?.type === 'string') {
			footprintName = footprintNode.value;
			let found = this.named.get(footprintNode.value);
			if (found === undefined) {
				found = this.footprints(footprintNode.value);
				this.named.set(footprintNode.value, found);
			}
			// A path that does not end as a footprint file's does is taken for a name; the error says what a path is.
			const hint = typeof found === 'string' && footprintNode.value.includes('/') ? ` A KiCad footprint file is named by its path, which ends in ${BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX}.` : '';
			footprint = typeof found === 'string' ? this.fail(`${path}.footprint`, footprintNode, `${found}${hint}`) : found;
		} else if (footprintNode?.type === 'object') {
			const fileNode = footprintNode.children?.find(property => property.children?.[0]?.value === 'file')?.children?.[1];
			if (fileNode?.type === 'string') {
				footprintName = fileNode.value;
			}
			footprint = this.readFootprint(footprintNode, `${path}.footprint`);
		} else if (footprintNode) {
			this.fail(`${path}.footprint`, footprintNode, `"footprint" is the name of a footprint in quotes, such as "0603", the path of a KiCad footprint file, whose name ends in ${BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX}, or an object with its "pads".`);
		}

		const at = this.requiredVec2(fields, 'at', path, node);
		const rotateNode = fields.get('rotate');
		const rotate = rotateNode ? this.number(rotateNode, `${path}.rotate`) : 0;
		let side: BaseHalfBoardSide = 'top';
		const sideNode = fields.get('side');
		if (sideNode) {
			if (sideNode.type !== 'string' || (sideNode.value !== 'top' && sideNode.value !== 'bottom')) {
				this.fail(`${path}.side`, sideNode, '"side" is "top" or "bottom".');
			} else {
				side = sideNode.value;
			}
		}
		const value = this.words(fields, 'value', path);
		const partNumber = this.words(fields, 'part', path);
		let height: number | undefined;
		const heightNode = fields.get('height');
		if (heightNode) {
			height = this.number(heightNode, `${path}.height`);
			if (height !== undefined && height < 0) {
				this.fail(`${path}.height`, heightNode, `"height" is not less than 0; it is ${height}.`);
			}
		}
		const body = this.readBody(fields.get('body'), path, height, node);

		let placed = true;
		const placeNode = fields.get('place');
		if (placeNode) {
			if (placeNode.type !== 'boolean') {
				this.fail(`${path}.place`, placeNode, '"place" is false for a part on whose pads nothing is put, such as a pad to test at, or true.');
			} else {
				placed = placeNode.value;
			}
		}
		const leads = this.readLeads(fields.get('leads'), path, footprint, placed);

		// Each name of a pin with the number it is known by, the first of its pads in the footprint's order, and all of its pads.
		const pins = new Map<string, string>();
		const pinPads = new Map<string, readonly string[]>();
		const pinsNode = fields.get('pins');
		// A pad without a number is in no net, and no name in "pins" is given to it.
		const padNumbers = new Set(footprint?.pads.map(pad => pad.pin).filter(pin => pin !== ''));
		const order = [...padNumbers];
		// The part file a model names (D196), read first: its pins, from its data sheet, are the part's, and its package is the
		// footprint's.
		const modelNode = fields.get('model');
		const fileNode = modelNode?.type === 'object' ? (modelNode.children ?? []).find(property => property.children?.[0]?.value === 'file')?.children?.[1] : undefined;
		const partFile = fileNode ? this.partFile(fileNode, `${path}.model.file`) : undefined;
		// A part file whose pins do not fit the footprint is said wrong there, and its model is not held to pins it could not have.
		let pinsUnfit = false;
		if (partFile?.package !== undefined && footprintName !== undefined && footprintNode && !baseHalfBoardPackagesMatch(partFile.package, footprintName)) {
			this.fail(`${path}.footprint`, footprintNode, `The part file "${(fileNode!.value as string)}" says the part's package is "${partFile.package}", and the footprint "${footprintName}" is no footprint of it: give the footprint of that package.`);
		}
		if (partFile?.pins) {
			// The part's pins are its part file's alone: pins the board gives beside them are said once, and the part keeps its part
			// file's, so that nothing else is found wrong for want of them.
			if (pinsNode) {
				this.fail(`${path}.pins`, pinsNode, `The part's pins are those of its part file "${fileNode!.value as string}", from its data sheet: give them there, and not here.`);
			}
			for (const [pinName, numbers] of partFile.pins) {
				const missing = footprint ? numbers.find(number => !padNumbers.has(number)) : undefined;
				if (missing !== undefined) {
					this.fail(`${path}.model.file`, fileNode!, `The part file "${fileNode!.value as string}" gives the pin "${pinName}" the pad ${missing}, and the footprint has no pad numbered ${missing}; its pads are ${order.join(', ')}.`);
					pinsUnfit = true;
					continue;
				}
				const sorted = footprint ? order.filter(number => numbers.includes(number)) : [...numbers];
				pins.set(pinName, sorted[0]);
				pinPads.set(pinName, sorted);
			}
		} else if (pinsNode && pinsNode.type !== 'object') {
			this.fail(`${path}.pins`, pinsNode, '"pins" gives names to the pins of the part: an object in braces with each name and the number of its pad, or a list of the numbers of its pads for a pin on several pads, as { "VIN": 1, "GND": [2, 5] }.');
		} else if (pinsNode) {
			const said = new Set<string>();
			// The name each pad was first given to, so that two names that share a pad are held to the same pads.
			const nameOfPad = new Map<string, string>();
			for (const property of pinsNode.children ?? []) {
				const key = property.children?.[0];
				const valueNode = property.children?.[1];
				if (!key || !valueNode) {
					continue;
				}
				const pinName = String(key.value);
				const place = `${path}.pins.${pinName}`;
				if (!NET_NAME.test(pinName)) {
					this.fail(place, key, `"${pinName}" is no name of a pin, which is letters, digits, "-", and "_": write it as "VIN", "PB0", or "3V3".`);
					continue;
				}
				if (said.has(pinName)) {
					this.fail(place, key, `The pin "${pinName}" is given twice: give it once, with all of its pads in a list, as "${pinName}": [3, 5, 21].`);
					continue;
				}
				said.add(pinName);
				const numbers = this.padsOfName(valueNode, pinName, place);
				if (!numbers) {
					continue;
				}
				const missing = footprint ? numbers.find(number => !padNumbers.has(number)) : undefined;
				if (missing !== undefined) {
					this.fail(place, valueNode, `The footprint has no pad numbered ${missing}; its pads are ${order.join(', ')}. Give "${pinName}" the numbers of its pads among them.`);
					continue;
				}
				if (padNumbers.has(pinName) && !numbers.includes(pinName)) {
					this.fail(place, key, `"${pinName}" is the number of a pad of this footprint, so it names that pad's pin: give it that pad, or give this pin a name that is no number of a pad.`);
					continue;
				}
				// Two names that share a pad name one pin, and give it the same pads.
				const sorted = footprint ? order.filter(number => numbers.includes(number)) : [...numbers];
				const other = sorted.map(number => nameOfPad.get(number)).find(one => one !== undefined);
				const otherPads = other !== undefined ? pinPads.get(other) : undefined;
				if (other !== undefined && otherPads && (otherPads.length !== sorted.length || otherPads.some((number, index) => number !== sorted[index]))) {
					const shared = sorted.find(number => nameOfPad.has(number))!;
					this.fail(place, valueNode, `The pad ${shared} is given to "${other}" and to "${pinName}", whose pads differ: a pad is one pin, so give the two names the same pads, or the pad to one of them.`);
					continue;
				}
				for (const number of sorted) {
					if (!nameOfPad.has(number)) {
						nameOfPad.set(number, pinName);
					}
				}
				pins.set(pinName, sorted[0]);
				pinPads.set(pinName, sorted);
			}
		}

		const model = !modelNode ? undefined : fileNode ? (partFile ? this.modelWithFile(modelNode, partFile, fileNode.value as string, `${path}.model`, pins, padNumbers, pinsUnfit) : undefined) : this.readModel(modelNode, `${path}.model`, pins, padNumbers);

		if (this.errors.length > before || name === undefined || !footprint || !at || rotate === undefined) {
			return undefined;
		}
		// A pad of a pin of several pads is known by that pin's number, so that a net that names it names the pin.
		const pinOfPad = new Map<string, string>(), padsOfPin = new Map<string, readonly string[]>();
		for (const pads of pinPads.values()) {
			if (pads.length > 1) {
				padsOfPin.set(pads[0], pads);
				for (const pad of pads) {
					pinOfPad.set(pad, pads[0]);
				}
			}
		}
		pinsOfPart.set(name, { pads: padNumbers, names: pins, pinOfPad, padsOfPin });
		return { name, line: this.lineAt(node.offset), path, footprintName, footprint, at, rotate, side, value, part: partNumber, height, ...body ? { body } : {}, ...leads !== undefined ? { leads } : {}, pins, pinPads, placed, model };
	}

	/**
	 * How far the leads of a part's pads with holes stand out of the board, in
	 * a world (D176): a number, not less than 0, for a part that has a pad with
	 * a hole and is placed.
	 */
	private readLeads(node: Node | undefined, path: string, footprint: IBaseHalfBoardFootprint | undefined, placed: boolean): number | undefined {
		if (!node) {
			return undefined;
		}
		const leads = this.number(node, `${path}.leads`);
		if (leads === undefined) {
			return undefined;
		}
		if (leads < 0) {
			return this.fail(`${path}.leads`, node, `"leads" is how far the part's leads stand out of the board, not less than 0; it is ${leads}.`);
		}
		if (footprint && !footprint.pads.some(pad => pad.drill)) {
			return this.fail(`${path}.leads`, node, '"leads" is how far the leads of the part\'s pads with holes stand out of the board, and its footprint has no pad with a hole.');
		}
		if (!placed) {
			return this.fail(`${path}.leads`, node, 'A part that is not placed has no leads: nothing is put on its pads.');
		}
		return leads;
	}

	/**
	 * The numbers of the pads a name of `pins` is given: the number of its
	 * pad, a whole number or a text, or a list of such numbers, each once; or
	 * nothing, with the error said, for anything else.
	 */
	private padsOfName(node: Node, pinName: string, place: string): string[] | undefined {
		const how = `give it the number of its pad, as "${pinName}": 3, or a list of the numbers of its pads, as "${pinName}": [3, 5, 21]`;
		const numberOf = (one: Node) => one.type === 'number' && Number.isInteger(one.value) ? String(one.value) : one.type === 'string' ? one.value : undefined;
		const numbers: string[] = [];
		if (node.type === 'array') {
			const children = node.children ?? [];
			if (children.length === 0) {
				return this.fail(place, node, `"${pinName}" is given an empty list: give it the numbers of its pads, as "${pinName}": [3, 5, 21].`);
			}
			for (const child of children) {
				const number = numberOf(child);
				if (number === undefined) {
					return this.fail(place, child, `A list of "${pinName}" holds ${given(child)}: give each pad by its number, a whole number or letters and digits in quotes, as "${pinName}": [3, 5, 21].`);
				}
				if (numbers.includes(number)) {
					return this.fail(place, child, `The pad ${number} is in the list of "${pinName}" twice: give each pad once.`);
				}
				numbers.push(number);
			}
		} else {
			const number = numberOf(node);
			if (number === undefined) {
				return this.fail(place, node, `"${pinName}" is given ${given(node)}: ${how}.`);
			}
			numbers.push(number);
		}
		if (numbers.includes('')) {
			return this.fail(place, node, `A pad without a number is in no net, and no name is given to it: give "${pinName}" the number of a pad that has one.`);
		}
		return numbers;
	}

	/** The body of a part that the file gives: `[width, depth]`, or `size` with where its middle is from the footprint's origin. */
	private readBody(node: Node | undefined, path: string, height: number | undefined, owner: Node): { readonly size: BaseHalfBoardVec2; readonly at: BaseHalfBoardVec2 } | undefined {
		if (!node) {
			return undefined;
		}
		const what = '"body" is the part\'s own body seen from the top: its width and depth, [5, 2.5], or { "size": [5, 2.5], "at": [0, 1] } for one whose middle is not the footprint\'s origin.';
		let size: BaseHalfBoardVec2 | undefined, at: BaseHalfBoardVec2 | undefined = [0, 0];
		if (node.type === 'array') {
			size = this.vec2(node, `${path}.body`);
		} else if (node.type === 'object') {
			const fields = this.fields(node, `${path}.body`, ['size', 'at']);
			const sizeNode = fields && this.required(fields, 'size', `${path}.body`, node);
			size = sizeNode ? this.vec2(sizeNode, `${path}.body.size`) : undefined;
			const atNode = fields?.get('at');
			at = atNode ? this.vec2(atNode, `${path}.body.at`) : at;
		} else {
			return this.fail(`${path}.body`, node, what);
		}
		if (!size || !at) {
			return undefined;
		}
		if (size[0] <= 0 || size[1] <= 0) {
			return this.fail(`${path}.body`, node, `The width and the depth of a body are larger than 0; they are ${size[0]} and ${size[1]}.`);
		}
		if (height === undefined || height <= 0) {
			return this.fail(`${path}.body`, owner, 'A body stands on the board by the part\'s "height": give "height" too, larger than 0.');
		}
		return { size, at };
	}

	/**
	 * What a part does in the circuit of a board that is run
	 * (docs/specs/board-running.md, "What a part is"): the name of a model, or an
	 * object with `is` and what that model takes. A model that needs a pin its
	 * part does not have is an error here.
	 */
	private readModel(node: Node, path: string, pins: ReadonlyMap<string, string>, pads: ReadonlySet<string>, anyPins = false): BaseHalfBoardModel | undefined {
		const kinds = ['supply', 'regulator', 'resistor', 'capacitor', 'inductor', 'led', 'diode', 'button', 'clock', 'reset', 'logic', 'i2c', 'spi', 'ssd1306', 'flash', ...BASEHALF_BOARD_CHIPS, ...BASEHALF_BOARD_ACTUATOR_MODELS, 'sensor', ...BASEHALF_BOARD_HEAT_MODELS];
		const what = `"model" is what the part does in the circuit: one of ${quoted(kinds)}, or an object with "is" and what that model takes.`;
		let is: unknown;
		let fields: Fields | undefined;
		if (node.type === 'string') {
			is = node.value;
		} else if (node.type === 'object') {
			const isNode = (node.children ?? []).find(property => property.children?.[0]?.value === 'is')?.children?.[1];
			is = isNode?.value;
			const own: Readonly<Record<string, readonly string[]>> = {
				supply: ['volts', 'ohms', 'amps', 'capacity', 'cc', 'ccDetects', 'henries', 'pulse', 'pulseSeconds', 'curve', 'charge', 'limitAmps'], regulator: ['volts', 'amps', 'dropout', 'dropoutLeast', 'quiescent', 'watts', 'junction', 'enable', 'enableVolts', 'inputVolts'], resistor: ['watts', 'ohms'], capacitor: ['farads', 'ohms', 'volts', 'leakage', 'ripple'], inductor: ['henries', 'ohms', 'amps'], led: ['volts', 'amps'],
				diode: ['volts', 'amps', 'reverseVolts', 'surge', 'surgeSeconds'], button: ['between', 'normally'], clock: ['hertz', 'amps'], reset: ['seconds', 'amps'], logic: ['netlist', 'top', 'amps'],
				i2c: ['address', 'registers', 'pointer', 'senses', 'multiple', 'hertz', 'ready', 'resets', 'body', 'amps', ...BASEHALF_BOARD_TIME_FIELDS],
				spi: ['select', 'modes', 'read', 'multiple', 'registers', 'pointer', 'senses', 'hertz', 'ready', 'resets', 'body', 'amps', ...BASEHALF_BOARD_TIME_FIELDS],
				ssd1306: ['bus', 'address', 'rows', 'pump', 'amps'], flash: ['bytes', 'amps'], atmega328p: ['clock', 'firmware', 'eeprom', 'fuses'], attiny85: ['clock', 'firmware', 'eeprom', 'fuses'], atmega2560: ['clock', 'firmware', 'eeprom', 'fuses'], rp2040: ['clock', 'firmware', 'eeprom'],
				sensor: BASEHALF_BOARD_SENSOR_FIELDS, ...BASEHALF_BOARD_HEAT_FIELDS
			};
			fields = typeof is === 'string' && kinds.includes(is) ? this.fields(node, path, ['is', ...own[is] ?? BASEHALF_BOARD_ACTUATOR_FIELDS[is as typeof BASEHALF_BOARD_ACTUATOR_MODELS[number]] ?? []]) : undefined;
			if (typeof is === 'string' && kinds.includes(is) && !fields) {
				return undefined;
			}
		}
		if (typeof is !== 'string' || !kinds.includes(is)) {
			return this.fail(path, node, what);
		}
		// A pin of the model is a pin the part names, or the number of one of its pads.
		// A part file without pins is held to no pins: the board that names it gives them (D196).
		const has = (pin: string) => anyPins || pins.has(pin) || pads.has(pin);
		const needs = (needed: readonly string[], who: string): boolean => {
			const missing = needed.filter(pin => !has(pin));
			if (missing.length > 0) {
				this.fail(path, node, `${who} needs the ${missing.length === 1 ? 'pin' : 'pins'} ${quoted(missing)}, and the part has ${missing.length === 1 ? 'none of that name' : 'none of those names'}: name ${missing.length === 1 ? 'it' : 'them'} in "pins".`);
			}
			return missing.length === 0;
		};
		// The figures the currents of a run take where the file gives them (docs/specs/board-running.md, "The currents of a
		// run"): each larger than 0, or not less than 0 for those that may be nothing. A field that is wrong is an error here.
		let wrong = false;
		const figures = <K extends string>(names: readonly K[], none: readonly K[] = []): Partial<Record<K, number>> => {
			const given: Partial<Record<K, number>> = {};
			for (const name of names) {
				const valueNode = fields?.get(name);
				const value = valueNode ? this.number(valueNode, `${path}.${name}`) : undefined;
				if (valueNode && value === undefined) {
					wrong = true;
				} else if (valueNode && value !== undefined && (none.includes(name) ? !(value >= 0) : !(value > 0))) {
					wrong = true;
					this.fail(`${path}.${name}`, valueNode, `"${name}" is ${none.includes(name) ? 'not less than 0' : 'larger than 0'}; it is ${value}.`);
				} else if (value !== undefined) {
					given[name] = value;
				}
			}
			return given;
		};
		/** The name of a pin a field names, as `between` names one: a name of `pins` or the number of a pad, as text. */
		const pinOf = (valueNode: Node) => valueNode.type === 'string' || (valueNode.type === 'number' && Number.isInteger(valueNode.value)) ? String(valueNode.value) : undefined;
		switch (is) {
			case 'button': {
				// A button that is closed at rest, which a press opens (D187).
				const normallyNode = fields?.get('normally');
				if (normallyNode && normallyNode.value !== 'open' && normallyNode.value !== 'closed') {
					return this.fail(`${path}.normally`, normallyNode, '"normally" says what the button is while it is not pressed: "open", as most buttons are and as it is unless given, or "closed", for a switch that a press opens.');
				}
				const normally = normallyNode?.value === 'closed' ? { normally: 'closed' as const } : {};
				// A button of four pads has two of them on each side of its switch: the file says which two pins the switch joins.
				const betweenNode = fields?.get('between');
				if (!betweenNode) {
					return needs(BASEHALF_BOARD_MODEL_PINS[is], 'A button') ? { is, ...normally } : undefined;
				}
				const between = betweenNode.type === 'array' ? (betweenNode.children ?? []).map(pin => pin.type === 'string' || pin.type === 'number' ? String(pin.value) : undefined) : [];
				if (between.length !== 2 || between[0] === undefined || between[1] === undefined || between[0] === between[1]) {
					return this.fail(`${path}.between`, betweenNode, '"between" is the two pins the button joins while it is pressed, by their names or their pads\' numbers: [1, 3].');
				}
				return needs([between[0], between[1]], 'This button') ? { is, between: [between[0], between[1]], ...normally } : undefined;
			}
			case 'diode': {
				// A diode by its forward voltage at its rated current, and the most it takes backward (D187); the most it takes in a pulse,
				// with the width it is given for (D206).
				const given = figures(['volts', 'amps', 'reverseVolts', 'surge', 'surgeSeconds']);
				if (!wrong && given.surgeSeconds !== undefined && given.surge === undefined) {
					return this.fail(`${path}.surgeSeconds`, fields!.get('surgeSeconds')!, '"surgeSeconds" is the width of the pulse a diode\'s surge current is given for: give that current as "surge" too, as "surge": 30, "surgeSeconds": 0.0083.');
				}
				return needs(BASEHALF_BOARD_MODEL_PINS[is], 'A diode') && !wrong ? { is, ...given } : undefined;
			}
			case 'resistor': {
				// A sensor that is a resistor gives its ohms here, as a number or an expression over the file's parameters.
				const given = figures(['watts', 'ohms'], ['ohms']);
				return needs(BASEHALF_BOARD_MODEL_PINS[is], 'A resistor') && !wrong ? { is, ...given } : undefined;
			}
			case 'capacitor': {
				// Its farads, where it does not take them from its value; its equivalent series resistance, which may be nothing; the most
				// voltage it is rated for; and the current it leaks at that voltage (D204).
				const given = figures(['farads', 'ohms', 'volts', 'leakage', 'ripple'], ['ohms']);
				if (given.leakage !== undefined && given.volts === undefined && !wrong) {
					return this.fail(`${path}.leakage`, fields!.get('leakage')!, '"leakage" is the current the capacitor leaks at its rated voltage, as its data sheet gives it: give that voltage as "volts" too.');
				}
				return needs(BASEHALF_BOARD_MODEL_PINS[is], 'A capacitor') && !wrong ? { is, ...given } : undefined;
			}
			case 'inductor': {
				// Its henries, where it does not take them from its value; the resistance of its winding, which may be nothing; and its
				// rated current (D206).
				const given = figures(['henries', 'ohms', 'amps'], ['ohms']);
				return needs(BASEHALF_BOARD_MODEL_PINS[is], 'An inductor') && !wrong ? { is, ...given } : undefined;
			}
			case 'led': {
				const given = figures(['volts', 'amps']);
				return needs(BASEHALF_BOARD_MODEL_PINS[is], 'A led') && !wrong ? { is, ...given } : undefined;
			}
			case 'clock': {
				const hertz = fields ? this.positive(fields, 'hertz', path, node) : this.fail(path, node, 'A clock says how often it goes high in a second: { "is": "clock", "hertz": 1000000 }.');
				if (hertz !== undefined && !Number.isInteger(hertz)) {
					return this.fail(`${path}.hertz`, node, `"hertz" is a whole number; it is ${hertz}.`);
				}
				// The current a small part draws from its supply, where the file gives it (D175).
				const drawn = figures(['amps']);
				return hertz !== undefined && needs(BASEHALF_BOARD_MODEL_PINS.clock, 'A clock') && !wrong ? { is, hertz, ...drawn } : undefined;
			}
			case 'reset': {
				const held = fields ? this.positive(fields, 'seconds', path, node) : this.fail(path, node, 'A reset says for how long from the start it holds its line low: { "is": "reset", "seconds": 0.01 }.');
				const drawn = figures(['amps']);
				return held !== undefined && needs(BASEHALF_BOARD_MODEL_PINS.reset, 'A reset') && !wrong ? { is, seconds: held, ...drawn } : undefined;
			}
			case 'logic': {
				const netlistNode = fields?.get('netlist');
				if (!netlistNode || netlistNode.type !== 'string' || !/\.json$/i.test(netlistNode.value)) {
					return this.fail(netlistNode ? `${path}.netlist` : path, netlistNode ?? node, 'Logic names the netlist a synthesizer wrote, a file whose name ends in .json, by its path from the folder of this file: { "is": "logic", "netlist": "logic/top.json" }.');
				}
				const topNode = fields?.get('top');
				if (topNode && topNode.type !== 'string') {
					return this.fail(`${path}.top`, topNode, '"top" is the name of the module that is run, where the netlist has several.');
				}
				const drawn = figures(['amps']);
				return needs(['VCC', 'GND'], 'Logic') && !wrong ? { is, netlist: netlistNode.value, top: topNode?.value, ...drawn } : undefined;
			}
			case 'i2c':
			case 'spi': {
				// A part of registers on a bus, and a sensor chip by its register map (docs/specs/board-running.md, "A part of registers", D207),
				// and a part that keeps time ("A part that keeps time", D213).
				const example = is === 'i2c' ? '{ "is": "i2c", "address": 72, "registers": { "0": 25 } }' : '{ "is": "spi", "modes": [0, 3], "registers": { "0": 25 } }';
				const read = readBaseHalfBoardRegisterMap({
					fail: (at, failed, message) => this.fail(at, failed, message),
					fields: (of, at, allowed) => this.fields(of, at, allowed),
					number: (of, at) => this.number(of, at)
				}, path, {
					registers: fields?.get('registers'), senses: fields?.get('senses'), multiple: fields?.get('multiple'),
					hertz: fields?.get('hertz'), ready: fields?.get('ready'), resets: fields?.get('resets'), pointer: fields?.get('pointer'),
					counts: fields?.get('counts'), crystal: fields?.get('crystal'), battery: fields?.get('battery'), outputs: fields?.get('outputs'),
					alarms: fields?.get('alarms'), notRun: fields?.get('notRun')
				}, this.readingPartFile);
				const drawn = figures(['amps']);
				const bodyNode = fields?.get('body');
				const body = bodyNode ? this.bodyOf(bodyNode, `${path}.body`) : undefined;
				if (bodyNode && body === undefined) {
					wrong = true;
				}
				const map = read ? { ...read.map, ...body !== undefined ? { body } : {} } : undefined;
				// The date and time a part that keeps time holds at the run's start: the board's, never its part file's (D213).
				const timeNode = fields?.get('time');
				let time: string | undefined;
				if (timeNode) {
					const timeText = baseHalfBoardTimeText(timeNode.value);
					if (this.readingPartFile) {
						return this.fail(`${path}.time`, timeNode, '"time" is the date and time the part holds at the run\'s start, which is its board\'s or the request\'s and no figure of its data sheet: give it in the board\'s model beside "file".');
					}
					if (timeText.problem !== undefined) {
						return this.fail(`${path}.time`, timeNode, `"time" ${timeText.problem}.`);
					}
					if (read && !read.map.counts) {
						return this.fail(`${path}.time`, timeNode, '"time" is the date and time a part that keeps time holds at the run\'s start, and this part counts no time: it gives no "counts".');
					}
					time = timeText.time;
				}
				const kept = (part: { readonly names: ReadonlyMap<string, number>; readonly senses: ReadonlyMap<string, unknown>; readonly only: ReadonlySet<number> }) => part.names.size > 0 || part.senses.size > 0 || part.only.size > 0;
				const mapped = read !== undefined && (kept(read.map) || body !== undefined || read.map.multiple !== undefined || read.map.hertz !== undefined || read.map.ready !== undefined
					|| read.map.widths !== undefined || read.map.pointer !== undefined || read.map.counts !== undefined || read.map.battery !== undefined || read.map.outputs !== undefined || read.map.notRun !== undefined);
				if (is === 'i2c') {
					const addressNode = fields?.get('address');
					if (!addressNode) {
						return this.fail(path, node, `A part on the I2C bus says its address: ${example}, or the address a pin of it sets, as "address": { "pin": "AD0", "low": "0x68", "high": "0x69" }.`);
					}
					const addressOf = (valueNode: Node, at: string): number | undefined => {
						const address = wholeOf(valueNode.value);
						if (address === undefined || address < BASEHALF_BOARD_I2C_ADDRESS_LEAST || address > BASEHALF_BOARD_I2C_ADDRESS_MOST) {
							return this.fail(at, valueNode, `"${at.slice(at.lastIndexOf('.') + 1)}" is the seven bits of the part's address, from ${BASEHALF_BOARD_I2C_ADDRESS_LEAST} to ${BASEHALF_BOARD_I2C_ADDRESS_MOST}, as a number or as a text in sixteens ("0x48")${address !== undefined && address > BASEHALF_BOARD_I2C_ADDRESS_MOST && address <= 0xff ? `; ${address} may be the eight bits a data sheet prints, with the bit for read or write: the seven bits are ${address >> 1}` : ''}.`);
						}
						return address;
					};
					let address: number | IBaseHalfBoardAddressPin | IBaseHalfBoardAddressPins | undefined;
					if (addressNode.type === 'object' && (addressNode.children ?? []).some(property => property.children?.[0]?.value === 'pins')) {
						// An address that several pins set, each a bit of it, the first the highest (D213).
						const pinFields = this.fields(addressNode, `${path}.address`, ['pins', 'low']);
						const pinsNode = pinFields?.get('pins'), lowNode = pinFields?.get('low');
						const named = pinsNode?.type === 'array' ? (pinsNode.children ?? []).map(child => pinOf(child)) : undefined;
						if (!pinFields || !named || named.length === 0 || named.length > 3 || named.some(pin => pin === undefined) || new Set(named).size !== named.length || !lowNode) {
							return this.fail(`${path}.address`, addressNode, '"address" set by several pins gives them, each a bit of the address and the first the highest, and the address while all are low: { "pins": ["A2", "A1", "A0"], "low": "0x18" }.');
						}
						const low = addressOf(lowNode, `${path}.address.low`);
						if (low === undefined) {
							return undefined;
						}
						if (low + 2 ** named.length - 1 > BASEHALF_BOARD_I2C_ADDRESS_MOST || low % 2 ** named.length !== 0) {
							return this.fail(`${path}.address.low`, lowNode, `"low" is the address while its ${named.length} pins are low, a whole number of ${2 ** named.length}s, whose highest, ${low + 2 ** named.length - 1}, is at most ${BASEHALF_BOARD_I2C_ADDRESS_MOST}.`);
						}
						address = { pins: named as string[], low };
					} else if (addressNode.type === 'object') {
						const pinFields = this.fields(addressNode, `${path}.address`, ['pin', 'low', 'high']);
						const pinNode = pinFields?.get('pin'), lowNode = pinFields?.get('low'), highNode = pinFields?.get('high');
						const pin = pinNode ? pinOf(pinNode) : undefined;
						if (!pinFields || pin === undefined || !lowNode || !highNode) {
							return this.fail(`${path}.address`, addressNode, '"address" set by a pin gives the pin and the address while it is low and while it is high: { "pin": "AD0", "low": "0x68", "high": "0x69" }.');
						}
						const low = addressOf(lowNode, `${path}.address.low`), high = addressOf(highNode, `${path}.address.high`);
						if (low === undefined || high === undefined) {
							return undefined;
						}
						address = { pin, low, high };
					} else {
						address = addressOf(addressNode, `${path}.address`);
					}
					if (address === undefined) {
						return undefined;
					}
					const pinsNeeded = [...BASEHALF_BOARD_MODEL_PINS.i2c, ...address !== undefined ? baseHalfBoardAddressPins(address) : [], ...read?.pins ?? []];
					return needs(pinsNeeded, 'A part on the I2C bus') && !wrong && read ? { is, address, registers: read.registers, ...mapped ? { map: map! } : {}, ...drawn, ...time !== undefined ? { time } : {} } : undefined;
				}
				// On SPI: its select, the modes it takes, and the bit of its first byte that reads (D207).
				const selectNode = fields?.get('select');
				const select = selectNode ? pinOf(selectNode) : 'CS';
				if (select === undefined) {
					return this.fail(`${path}.select`, selectNode!, '"select" is the part\'s chip-select pin, which selects it while it is low, by its name in "pins": "CS".');
				}
				const modesNode = fields?.get('modes');
				const modes = modesNode?.type === 'array' ? (modesNode.children ?? []).map(child => child.value) : undefined;
				if (!modesNode || !modes || modes.length === 0 || !modes.every(mode => mode === 0 || mode === 1 || mode === 2 || mode === 3) || new Set(modes).size !== modes.length) {
					return this.fail(modesNode ? `${path}.modes` : path, modesNode ?? node, `A part on the SPI bus says the SPI modes it takes, from its data sheet, each 0 to 3, its clock's polarity times two and its phase: ${example}.`);
				}
				const readNode = fields?.get('read');
				const readBit = readNode ? readNode.value : 7;
				if (typeof readBit !== 'number' || !Number.isInteger(readBit) || readBit < 0 || readBit > 7) {
					return this.fail(`${path}.read`, readNode!, '"read" is the bit, from 0 to 7, of the first byte of a transfer that is 1 for a read and 0 for a write: 7 on most parts.');
				}
				if (read?.map.multiple !== undefined && read.map.multiple === readBit) {
					return this.fail(`${path}.multiple`, fields!.get('multiple')!, `"multiple" and "read" are two bits of the first byte, and both are ${readBit}.`);
				}
				return needs([...BASEHALF_BOARD_MODEL_PINS.spi, select, ...read?.pins ?? []], 'A part on the SPI bus') && !wrong && read ? { is, select, modes: modes as number[], read: readBit, registers: read.registers, map: map!, ...drawn, ...time !== undefined ? { time } : {} } : undefined;
			}
			case 'ssd1306': {
				// A display, built into the engine (docs/specs/board-running.md, "A display", D207).
				const example = '{ "is": "ssd1306", "bus": "i2c", "address": 60 }';
				const busNode = fields?.get('bus');
				const bus: unknown = busNode?.value;
				if (bus !== 'i2c' && bus !== 'spi') {
					return this.fail(busNode ? `${path}.bus` : path, busNode ?? node, `An SSD1306 says the bus it is on, "i2c" or "spi": ${example}.`);
				}
				const addressNode = fields?.get('address');
				const address = addressNode ? wholeOf(addressNode.value) : undefined;
				if (bus === 'i2c' && (address === undefined || (address !== 0x3c && address !== 0x3d))) {
					return this.fail(addressNode ? `${path}.address` : path, addressNode ?? node, `An SSD1306 on I2C answers at 60 (0x3C) or 61 (0x3D), as its SA0 is wired: ${example}.`);
				}
				if (bus === 'spi' && addressNode) {
					return this.fail(`${path}.address`, addressNode, 'An SSD1306 on SPI has no address: its "CS" selects it.');
				}
				const rowsNode = fields?.get('rows');
				const rows = rowsNode ? rowsNode.value : 64;
				if (rows !== 64 && rows !== 32) {
					return this.fail(`${path}.rows`, rowsNode!, '"rows" is the rows of its panel: 64, or 32 for a panel of 128 by 32.');
				}
				const pumpNode = fields?.get('pump');
				if (pumpNode && pumpNode.type !== 'boolean') {
					return this.fail(`${path}.pump`, pumpNode, '"pump" is true for a panel that takes its voltage from the chip\'s own charge pump, as a module that runs from 3.3 V or 5 V does, and false for one given its voltage from outside.');
				}
				const drawn = figures(['amps']);
				return needs([...BASEHALF_BOARD_MODEL_PINS.ssd1306, ...BASEHALF_BOARD_DISPLAY_BUS_PINS[bus]], `An SSD1306 on ${bus === 'i2c' ? 'I2C' : 'SPI'}`) && !wrong
					? { is, bus, ...address !== undefined ? { address } : {}, rows, pump: pumpNode?.value !== false, ...drawn } : undefined;
			}
			case 'flash': {
				// A flash on an RP2040's QSPI pins, which holds what the chip runs (docs/specs/board-running.md, "Its flash", D208).
				const example = '{ "is": "flash", "bytes": 2097152 }';
				const bytesNode = fields?.get('bytes');
				const bytes = wholeOf(bytesNode?.value);
				if (!bytesNode || bytes === undefined || bytes < 1024 || bytes > BASEHALF_BOARD_FLASH_MOST || (bytes & (bytes - 1)) !== 0) {
					return this.fail(bytesNode ? `${path}.bytes` : path, bytesNode ?? node, `A flash says what it holds, "bytes", a power of two from 1024 up to ${BASEHALF_BOARD_FLASH_MOST}, the most an RP2040 reads in place: ${example} for 2 MB.`);
				}
				const drawn = figures(['amps']);
				return needs(BASEHALF_BOARD_MODEL_PINS.flash, 'A flash') && !wrong ? { is, bytes, ...drawn } : undefined;
			}
			case 'motor': {
				// The actuators and the parts a world senses (docs/specs/world-running.md, "Actuators on a board").
				// Its winding's inductance, by which its current follows (D187).
				// Under physics, its stall torque and the most its gearbox takes, each from its data sheet (D193).
				const given = figures(['volts', 'rpm', 'stall', 'noLoad', 'seconds', 'loss', 'henries', 'torque', 'rated', 'mass'], ['noLoad']);
				const stall = given.stall ?? BASEHALF_BOARD_MOTOR.stall;
				if (!wrong && (given.noLoad ?? BASEHALF_BOARD_MOTOR.noLoad) >= stall) {
					return this.fail(`${path}.${given.noLoad !== undefined ? 'noLoad' : 'stall'}`, fields!.get(given.noLoad !== undefined ? 'noLoad' : 'stall')!, `A motor draws less turning free than held: "noLoad", its current with nothing on its shaft, is below "stall", its current with its shaft held, which is ${stall}.`);
				}
				// A fan names the body it cools and what it adds to its loss (docs/specs/world-running.md, "Heat").
				const coolsNode = fields?.get('cools');
				const cools = coolsNode ? this.bodyOf(coolsNode, `${path}.cools`) : undefined;
				if (!wrong && coolsNode && given.loss === undefined) {
					return this.fail(`${path}.cools`, coolsNode, 'A fan that cools a body gives the "loss" it adds to the body\'s at its "rpm", in watts for a kelvin: "cools": "hotend", "loss": 0.05.');
				}
				if (!wrong && !coolsNode && given.loss !== undefined) {
					return this.fail(`${path}.loss`, fields!.get('loss')!, '"loss" is what a fan adds to the loss of the body it cools: give the body with "cools" too, as "cools": "hotend".');
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.motor, 'A motor') && !wrong && (!coolsNode || cools !== undefined) ? { is, ...given, ...cools !== undefined ? { cools } : {} } : undefined;
			}
			case 'heater': {
				// Heat (docs/specs/world-running.md, "Heaters, thermistors, and fans"): its resistance, its rating, and its body.
				const given = figures(['ohms', 'watts', 'volts']);
				const bodyNode = fields?.get('body');
				const body = bodyNode ? this.bodyOf(bodyNode, `${path}.body`) : this.fail(path, node, 'A heater names the body it heats: { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" }.');
				if (!wrong && given.ohms !== undefined && given.watts !== undefined && given.volts !== undefined) {
					return this.fail(path, node, 'A heater gives its "ohms", or the "watts" it is made for at its "volts": all three say its resistance twice. Give its "watts" beside its "ohms" for its rating.');
				}
				if (!wrong && given.ohms === undefined && (given.watts === undefined || given.volts === undefined)) {
					return this.fail(path, node, 'A heater gives its resistance: its "ohms", or the "watts" it is made for at the "volts" it is made for, as { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" }.');
				}
				return body !== undefined && needs(BASEHALF_BOARD_MODEL_PINS.heater, 'A heater') && !wrong ? { is, body, ...given } : undefined;
			}
			case 'thermistor': {
				const given = figures(['ohms', 'beta']);
				const bodyNode = fields?.get('body');
				const body = bodyNode ? this.bodyOf(bodyNode, `${path}.body`) : undefined;
				const tableNode = fields?.get('table');
				const table = tableNode ? this.readThermistorTable(tableNode, `${path}.table`) : undefined;
				if (!wrong && tableNode && (given.ohms !== undefined || given.beta !== undefined)) {
					return this.fail(`${path}.table`, tableNode, '"table" takes the place of "ohms" and "beta": give the maker\'s table, or its resistance at 25 \u00b0C and its beta.');
				}
				if (!wrong && !tableNode && (given.ohms === undefined || given.beta === undefined)) {
					return this.fail(path, node, 'A thermistor gives its "ohms" at 25 \u00b0C and its "beta", or its maker\'s "table" of temperatures and resistances: { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" }.');
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.thermistor, 'A thermistor') && !wrong && (!bodyNode || body !== undefined) && (!tableNode || table !== undefined)
					? { is, ...body !== undefined ? { body } : {}, ...given, ...table ? { table } : {} } : undefined;
			}
			case 'bridge': {
				// The most voltage of its VM, its input (D187). A driver whose part names a pin of a second bridge has two (D195).
				const given = figures(['ohms', 'amps', 'inputVolts', 'diodeVolts', 'diodeAmps']);
				const two = BASEHALF_BOARD_BRIDGE_TWO.some(channel => [channel.in1, channel.in2, channel.out1, channel.out2].some(has));
				const bridges = (two ? BASEHALF_BOARD_BRIDGE_TWO : BASEHALF_BOARD_BRIDGE_ONE).flatMap(channel => [channel.in1, channel.in2, channel.out1, channel.out2]);
				// Its table, and the drops of a bipolar bridge's switches from its data sheet (D235).
				const tableNode = fields?.get('table');
				const table = tableNode?.type === 'string' && (tableNode.value === 'pair' || tableNode.value === 'halves') ? tableNode.value as 'pair' | 'halves' : undefined;
				if (tableNode && !table) {
					return this.fail(`${path}.table`, tableNode, '"table" is how the inputs drive the outputs: "pair", as the DRV8833\'s, whose two inputs low let its motor coast, or "halves", as the L298\'s and the L293\'s, each output following its own input.');
				}
				const sourceNode = fields?.get('source'), sinkNode = fields?.get('sink');
				if ((sourceNode === undefined) !== (sinkNode === undefined)) {
					const [at, missing] = sourceNode ? [sourceNode, 'sink'] : [sinkNode!, 'source'];
					return this.fail(`${path}.${sourceNode ? 'source' : 'sink'}`, at, `A bipolar bridge gives the drops of both its switches, its "source" from VM and its "sink" to GND: give its "${missing}" too, as "source": [[1.35, 1], [2, 2]], "sink": [[1.2, 1], [1.7, 2]].`);
				}
				const source = sourceNode && this.readSaturation(sourceNode, `${path}.source`, 'source');
				const sink = sinkNode && this.readSaturation(sinkNode, `${path}.sink`, 'sink');
				if ((sourceNode && !source) || (sinkNode && !sink)) {
					return undefined;
				}
				if (source && given.ohms !== undefined) {
					return this.fail(`${path}.ohms`, fields!.get('ohms')!, '"ohms" is the resistance of a MOSFET bridge\'s switches, and "source" and "sink" the drops of a bipolar one\'s: give the one its data sheet gives.');
				}
				return needs([...bridges, ...BASEHALF_BOARD_MODEL_PINS.bridge], two ? 'A motor driver of two bridges' : 'A motor driver') && !wrong
					? { is, ...given, ...two ? { channels: 2 as const } : {}, ...table ? { table } : {}, ...source && sink ? { source, sink } : {} } : undefined;
			}
			case 'mosfet': {
				// Its heat: the time its drain takes to switch, the most temperature of its junction, and the heat it takes (D191).
				const given = figures(['volts', 'ohms', 'amps', 'switching', 'junction', 'watts', 'pulse', 'pulseSeconds', 'diodeVolts', 'diodeAmps', 'drainVolts', 'avalanche']);
				if (!wrong && given.junction !== undefined && !(given.junction > 25)) {
					return this.fail(`${path}.junction`, fields!.get('junction')!, `"junction" is the most temperature of the MOSFET's junction, in degrees Celsius, above 25: 175 for a part whose data sheet gives that; it is ${given.junction}.`);
				}
				// Its pulsed drain current, with the width it is given for where its data sheet gives one (D206).
				if (!wrong && given.pulseSeconds !== undefined && given.pulse === undefined) {
					return this.fail(`${path}.pulseSeconds`, fields!.get('pulseSeconds')!, '"pulseSeconds" is the width of the pulse a MOSFET\'s pulsed drain current is given for: give that current as "pulse" too, as "pulse": 30.');
				}
				// Its body diode's drop is at a current (D211).
				if (!wrong && given.diodeAmps !== undefined && given.diodeVolts === undefined) {
					return this.fail(`${path}.diodeAmps`, fields!.get('diodeAmps')!, '"diodeAmps" is the current a MOSFET\'s body diode drops its "diodeVolts" at: give that drop as "diodeVolts" too, as "diodeVolts": 0.7.');
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.mosfet, 'A MOSFET') && !wrong ? { is, ...given } : undefined;
			}
			case 'stepper': {
				// Under physics, its holding torque, its rotor in g·cm^2, and its detent torque (D193); its coils' resistance, inductance, and
				// rated current, and the current its driver holds in each (D238).
				const given = figures(['steps', 'microsteps', 'limit', 'rated', 'ohms', 'henries', 'inputVolts', 'torque', 'inertia', 'detent', 'mass']);
				if (!wrong && given.steps !== undefined && !Number.isInteger(given.steps)) {
					return this.fail(`${path}.steps`, fields!.get('steps')!, `"steps" is the full steps of one turn of the motor, a whole number: 200 for a motor of 1.8 degrees a step; it is ${given.steps}.`);
				}
				if (!wrong && given.microsteps !== undefined && !BASEHALF_BOARD_MICROSTEPS.includes(given.microsteps)) {
					return this.fail(`${path}.microsteps`, fields!.get('microsteps')!, `"microsteps" is the steps of each full step, one of ${BASEHALF_BOARD_MICROSTEPS.join(', ')}; it is ${given.microsteps}.`);
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.stepper, 'A stepper') && !wrong ? { is, ...given } : undefined;
			}
			case 'servo': {
				// Under physics, its stall torque and its rotor through its gears in g·cm^2 (D193); its dead band in microseconds, which may be 0 (D214).
				// Its motor's currents at the voltage its figures are given at, and its electronics' at rest (D236): what turns it with
				// nothing on it is less than what it draws held.
				const given = figures(['angle', 'speed', 'volts', 'stall', 'noLoad', 'idle', 'torque', 'inertia', 'mass', 'deadBand'], ['deadBand', 'noLoad', 'idle']);
				const stall = given.stall ?? BASEHALF_BOARD_SERVO.stall, noLoad = given.noLoad ?? BASEHALF_BOARD_SERVO.noLoad;
				if (!wrong && !(noLoad < stall)) {
					return this.fail(`${path}.${given.noLoad !== undefined ? 'noLoad' : 'stall'}`, fields!.get(given.noLoad !== undefined ? 'noLoad' : 'stall')!, `A servo draws less turning with nothing on it than held: its "noLoad" of ${noLoad} A is not below its "stall" of ${stall} A.`);
				}
				const pulseNode = fields?.get('pulse');
				const pulse = pulseNode ? this.vec2(pulseNode, `${path}.pulse`) : undefined;
				if (pulseNode && pulse && !(pulse[0] > 0 && pulse[1] > pulse[0])) {
					return this.fail(`${path}.pulse`, pulseNode, `"pulse" is the widths of the pulse in microseconds at the two ends of the servo's travel, the lower first, as [544, 2400]; it is [${pulse[0]}, ${pulse[1]}].`);
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.servo, 'A servo') && !wrong && (!pulseNode || pulse) ? { is, ...given, ...pulse ? { pulse } : {} } : undefined;
			}
			case 'potentiometer': {
				const given = figures(['ohms', 'wiper'], ['wiper']);
				if (!wrong && given.wiper !== undefined && given.wiper > 1) {
					return this.fail(`${path}.wiper`, fields!.get('wiper')!, `"wiper" is where the wiper stands, from 0 at pad 1 to 1 at pad 3; it is ${given.wiper}.`);
				}
				return needs(BASEHALF_BOARD_MODEL_PINS.potentiometer, 'A potentiometer') && !wrong ? { is, ...given } : undefined;
			}
			case 'encoder':
				return needs(BASEHALF_BOARD_MODEL_PINS.encoder, 'An encoder') ? { is } : undefined;
			case 'sensor':
				return this.readSensor(fields, path, node, needs);
			case 'regulator': {
				const volts = fields ? this.positive(fields, 'volts', path, node) : this.fail(path, node, 'A regulator says the voltage it gives: { "is": "regulator", "volts": 3.3 }.');
				const given = figures(['amps', 'dropout', 'dropoutLeast', 'quiescent', 'watts', 'junction', 'enableVolts', 'inputVolts'], ['dropout', 'dropoutLeast', 'quiescent']);
				// The figures make physical sense together, so a figure in another unit is found (D196): a drop at no current not above
				// the dropout, an own current below the most it gives, and an input that may be above its output.
				const together = (field: string, sense: boolean, message: string) => !sense ? this.fail(`${path}.${field}`, fields!.get(field)!, message) : true;
				if (!wrong && given.dropoutLeast !== undefined && given.dropout === undefined) {
					return this.fail(`${path}.dropoutLeast`, fields!.get('dropoutLeast')!, '"dropoutLeast" is what the regulator drops at no current, which goes with its "dropout" at its "amps": give those too.');
				}
				if (!wrong && !(together('dropoutLeast', given.dropoutLeast === undefined || given.dropoutLeast <= given.dropout!, `"dropoutLeast", what it drops at no current, is not above its "dropout", ${given.dropout}; it is ${given.dropoutLeast}.`)
					&& together('quiescent', given.quiescent === undefined || given.amps === undefined || given.quiescent < given.amps, `"quiescent", its own current in amperes, is below "amps", the most it gives, ${given.amps}; it is ${given.quiescent}: a current of microamperes is written as 0.000055.`)
					&& together('inputVolts', given.inputVolts === undefined || volts === undefined || given.inputVolts > volts, `"inputVolts", the most voltage of its input, is above the ${volts} V it gives; it is ${given.inputVolts}.`)
					&& together('dropout', given.dropout === undefined || volts === undefined || given.dropout < volts + 3, `"dropout" is what the regulator drops from its input to its output, in volts; it is ${given.dropout}: a drop of millivolts is written as 0.25.`))) {
					return undefined;
				}
				// The most temperature of its inside is above the 25 degrees at which its "watts" are the heat it takes.
				if (given.junction !== undefined && !(given.junction > 25)) {
					return this.fail(`${path}.junction`, fields!.get('junction')!, `"junction" is the most temperature of the regulator's inside, in degrees Celsius, above 25: 150 for a part whose data sheet gives that; it is ${given.junction}.`);
				}
				// Its enable pin, which holds it off while it is low (docs/specs/board-running.md, "A regulator's enable").
				const enableNode = fields?.get('enable');
				const enable = enableNode ? pinOf(enableNode) : undefined;
				if (enableNode && enable === undefined) {
					return this.fail(`${path}.enable`, enableNode, '"enable" is the regulator\'s enable pin, by its name in "pins" or its pad\'s number: "EN".');
				}
				if (given.enableVolts !== undefined && enable === undefined) {
					return this.fail(`${path}.enableVolts`, fields!.get('enableVolts')!, '"enableVolts" is the voltage from which the regulator\'s enable turns it on: give the pin with "enable" too, as "enable": "EN".');
				}
				const pins = enable === undefined ? BASEHALF_BOARD_MODEL_PINS.regulator : [...BASEHALF_BOARD_MODEL_PINS.regulator, enable];
				return volts !== undefined && needs(pins, 'A regulator') && !wrong ? { is, volts, ...given, ...enable !== undefined ? { enable } : {} } : undefined;
			}
			case 'supply': {
				const voltsNode = fields?.get('volts');
				const given = voltsNode?.type === 'object' ? voltsNode.children ?? [] : [];
				if (given.length === 0) {
					return this.fail(path, node, 'A supply says the voltage of each of its pins: { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } }.');
				}
				const volts = new Map<string, number>();
				for (const property of given) {
					const pin = String(property.children?.[0]?.value);
					const valueNode = property.children?.[1];
					const value = valueNode ? this.number(valueNode, `${path}.volts.${pin}`) : undefined;
					if (value === undefined) {
						return undefined;
					}
					if (value < 0) {
						return this.fail(`${path}.volts.${pin}`, valueNode!, `A voltage here is not less than 0; it is ${value}.`);
					}
					volts.set(pin, value);
				}
				// Its voltages are over its own pin at 0 V, to which what it gives comes back (D234).
				if (![...volts.values()].includes(0)) {
					return this.fail(`${path}.volts`, voltsNode!, 'A supply has a pin at 0 V, the end its other pins\' voltages are over and to which its current comes back: { "VBUS": 5, "GND": 0 }.');
				}
				// Its lead's inductance, and the most current it gives in a pulse with the width it is given for (D211).
				const rated = figures(['ohms', 'amps', 'capacity', 'henries', 'pulse', 'pulseSeconds', 'limitAmps'], ['ohms', 'henries']);
				if (!wrong && rated.pulseSeconds !== undefined && rated.pulse === undefined) {
					return this.fail(`${path}.pulseSeconds`, fields!.get('pulseSeconds')!, '"pulseSeconds" is the width of the pulse a supply\'s "pulse" is given for: give that current as "pulse" too, as "pulse": 2.');
				}
				// The current it holds once a load would draw more, which a lead's winding would carry on (D244).
				if (!wrong && rated.limitAmps !== undefined && (rated.henries ?? 0) > 0) {
					return this.fail(`${path}.limitAmps`, fields!.get('limitAmps')!, '"limitAmps" is the current a supply holds once a load would draw more, which its lead\'s "henries" would carry on through it: give one of the two.');
				}
				// The CC pins of a USB-C receptacle, which give the supply only while one has its resistor to the ground.
				const ccNode = fields?.get('cc');
				const cc = ccNode?.type === 'array' && (ccNode.children ?? []).length === 2 ? (ccNode.children ?? []).map(pinOf) : undefined;
				if (ccNode && (!cc || cc[0] === undefined || cc[1] === undefined || cc[0] === cc[1] || volts.has(cc[0]) || volts.has(cc[1]))) {
					return this.fail(`${path}.cc`, ccNode, '"cc" is the two CC pins of a USB-C receptacle, by their names in "pins" or their pads\' numbers, and neither of them in "volts": ["CC1", "CC2"].');
				}
				// Whether the sink detects the current a source advertises on CC, which holds its Rd to 10%.
				const detectsNode = fields?.get('ccDetects');
				if (detectsNode && (detectsNode.type !== 'boolean' || !ccNode)) {
					return this.fail(`${path}.ccDetects`, detectsNode, detectsNode.type !== 'boolean'
						? '"ccDetects" is true for a sink that detects the current a USB-C source advertises on its CC pins, and false or left out for one that does not.'
						: '"ccDetects" says how the sink holds its CC pins: give the pins with "cc" too, as "cc": ["CC1", "CC2"].');
				}
				// A battery's open-circuit voltage after each charge it has given from full, and what it holds at the start (D243).
				const battery = this.readBattery(fields, path, rated.capacity, [...volts.values()].filter(each => each > 0).length);
				if (battery === false) {
					return undefined;
				}
				const pins = cc ? [...volts.keys(), cc[0]!, cc[1]!] : [...volts.keys()];
				return needs(pins, 'This supply') && !wrong ? { is, volts, ...rated, ...cc ? { cc: [cc[0]!, cc[1]!] as const } : {}, ...detectsNode?.value === true ? { ccDetects: true } : {}, ...battery } : undefined;
			}
			default: {
				// An RP2040's clock is its crystal's, whose frequency its firmware's PLLs make its own from (D208).
				const rp2040 = is === 'rp2040';
				const clock = fields ? this.positive(fields, 'clock', path, node) : this.fail(path, node, rp2040 ? 'An RP2040 says the frequency of its crystal in hertz: { "is": "rp2040", "clock": 12000000 }.' : `A microcontroller says its clock in hertz: { "is": "${is}", "clock": 8000000 }.`);
				const firmwareNode = fields?.get('firmware');
				if (firmwareNode && (firmwareNode.type !== 'string' || !(rp2040 ? /\.(uf2|bin)$/i : /\.hex$/i).test(firmwareNode.value))) {
					return this.fail(`${path}.firmware`, firmwareNode, rp2040
						? '"firmware" is the path of a UF2 file or of a binary image, whose name ends in .uf2 or .bin, from the folder of this file: what the Arduino command line writes beside the sketch, <sketch>.ino.uf2.'
						: '"firmware" is the path of an Intel HEX file, whose name ends in .hex, from the folder of this file.');
				}
				// What an AVR chip's EEPROM holds when the board is made: the Intel HEX file the Arduino command line writes beside
				// the HEX file of the firmware, <sketch>.ino.eep (D212). An RP2040 keeps its Arduino core's EEPROM in its flash.
				const eepromNode = fields?.get('eeprom');
				if (eepromNode && (rp2040 || eepromNode.type !== 'string' || !/\.(eep|hex)$/i.test(eepromNode.value))) {
					return this.fail(`${path}.eeprom`, eepromNode, rp2040
						? 'An RP2040 has no EEPROM: the Arduino core for the RP2040 keeps its EEPROM in the last sector of the flash, which the firmware writes, so "eeprom" is for the AVR chips alone.'
						: '"eeprom" is the path of the Intel HEX file the chip\'s EEPROM is written from, whose name ends in .eep or .hex, from the folder of this file: what the Arduino command line writes beside the sketch, <sketch>.ino.eep.');
				}
				// An AVR chip's fuse bytes, which choose its brown-out detector's level and its start-up time (D245).
				const fusesNode = fields?.get('fuses');
				const fuses = fusesNode ? this.readFuses(fusesNode, `${path}.fuses`, is as BaseHalfBoardChipKind) : undefined;
				if (fusesNode && !fuses) {
					return undefined;
				}
				const supplies = [...baseHalfBoardSupplyPinsOf(is as BaseHalfBoardChipKind), 'GND'];
				return clock !== undefined && needs(supplies, rp2040 ? 'An RP2040' : 'A microcontroller') ? { is: 'chip', chip: is as BaseHalfBoardChipKind, clock, firmware: firmwareNode?.value, ...eepromNode ? { eeprom: eepromNode.value as string } : {}, ...fuses ? { fuses } : {} } : undefined;
			}
		}
	}

	/**
	 * A battery's `curve` and `charge` (docs/specs/board-running.md, "A battery
	 * over time", D243): its open-circuit voltage after each charge it has
	 * given from full, as pairs of milliampere-hours and volts, the first at 0,
	 * each after the one before and none above it; and the milliampere-hours it
	 * holds at the start, up to its `capacity`. Nothing where neither is given,
	 * and false where one is wrong, which is said.
	 */
	private readBattery(fields: Fields | undefined, path: string, capacity: number | undefined, above: number): { readonly curve?: readonly (readonly [number, number])[]; readonly charge?: number } | false | undefined {
		const curveNode = fields?.get('curve');
		const chargeNode = fields?.get('charge');
		if (!curveNode && !chargeNode) {
			return undefined;
		}
		const example = '"curve": [[0, 3.0], [100, 2.92], [200, 2.75], [225, 2.0]]';
		let curve: [number, number][] | undefined;
		if (curveNode) {
			const points = curveNode.type === 'array' ? curveNode.children ?? [] : [];
			curve = [];
			for (const [index, point] of points.entries()) {
				const pair = point.type === 'array' && (point.children ?? []).length === 2 ? point.children! : undefined;
				const given = pair ? this.number(pair[0], `${path}.curve.${index}`) : undefined;
				const volts = pair ? this.number(pair[1], `${path}.curve.${index}`) : undefined;
				if (given === undefined || volts === undefined) {
					return pair ? false : this.fail(`${path}.curve.${index}`, point, `Each point of "curve" is the milliampere-hours the battery has given from full and its open-circuit voltage there, as its data sheet's discharge curve has them: ${example}.`) ?? false;
				}
				curve.push([given, volts]);
			}
			const wrong = curve.length < 2 ? 'has two points or more'
				: curve[0][0] !== 0 ? 'begins at 0 milliampere-hours given, the battery full'
					: curve.some(([given], index) => index > 0 && !(given > curve![index - 1][0])) ? 'has each point after the one before it, by the charge given'
						: curve.some(([, volts], index) => !(volts >= 0) || (index > 0 && volts > curve![index - 1][1])) ? 'has no voltage below 0 or above the one before it: a battery\'s voltage does not rise as it gives charge'
							: curve[0][1] <= 0 ? 'begins above 0 V' : undefined;
			if (wrong) {
				return this.fail(`${path}.curve`, curveNode, `"curve" ${wrong}: ${example}.`) ?? false;
			}
			if (above === 0) {
				return this.fail(`${path}.curve`, curveNode, 'A battery\'s "curve" moves the voltage of its pins above 0 V, and this supply has none.') ?? false;
			}
		}
		let charge: number | undefined;
		if (chargeNode) {
			charge = this.number(chargeNode, `${path}.charge`);
			if (charge === undefined) {
				return false;
			}
			if (capacity === undefined) {
				return this.fail(`${path}.charge`, chargeNode, '"charge" is what the battery holds at the start, out of its "capacity": give that too, as "capacity": 225.') ?? false;
			}
			if (!(charge >= 0) || charge > capacity) {
				return this.fail(`${path}.charge`, chargeNode, `"charge" is what the battery holds at the start, from 0 to its "capacity" of ${capacity} milliampere-hours; it is ${charge}.`) ?? false;
			}
		}
		return { ...curve ? { curve } : {}, ...charge !== undefined ? { charge } : {} };
	}

	/**
	 * An AVR chip's `fuses` (D245): its low, high, and extended fuse bytes as
	 * written to it, each a number from 0 to 255 or its text in hexadecimal,
	 * as the Arduino core's boards.txt gives them, "0xFD". A brown-out level
	 * that the chip's data sheet reserves is refused; an RP2040 has no fuses.
	 */
	private readFuses(node: Node, path: string, chip: BaseHalfBoardChipKind): IBaseHalfBoardFuses | undefined {
		if (chip === 'rp2040') {
			return this.fail(path, node, 'An RP2040 has no fuses: its brown-out detector is set by its registers, and its firmware sets it.');
		}
		const example = '"fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFD" }';
		if (node.type !== 'object') {
			return this.fail(path, node, `"fuses" is the chip's fuse bytes as written to it: ${example}.`);
		}
		const fuses: { low?: number; high?: number; extended?: number } = {};
		for (const property of node.children ?? []) {
			const name = String(property.children?.[0]?.value);
			const valueNode = property.children?.[1];
			if (name !== 'low' && name !== 'high' && name !== 'extended') {
				return this.fail(`${path}.${name}`, property, `A chip's fuses are its "low", "high", and "extended" bytes: ${example}.`);
			}
			const value = valueNode?.type === 'string' && /^0x[0-9a-f]{1,2}$/i.test(valueNode.value) ? parseInt(valueNode.value, 16)
				: valueNode?.type === 'number' && Number.isInteger(valueNode.value) ? valueNode.value as number : undefined;
			if (value === undefined || value < 0 || value > 255) {
				return this.fail(`${path}.${name}`, valueNode ?? property, `A fuse is a byte, from 0 to 255 or as "0xFD": ${example}.`);
			}
			fuses[name] = value;
		}
		const reserved = baseHalfBoardBrownOutReserved(chip, fuses);
		if (reserved !== undefined) {
			return this.fail(`${path}.${reserved.fuse}`, node, `BODLEVEL, bits 2 to 0 of the ${reserved.fuse} fuse, is ${reserved.code}, which the chip's data sheet reserves: 111 is the brown-out detector off, 110 is 1.8 V, 101 is 2.7 V, and 100 is 4.3 V.`);
		}
		// A clock source or a start-up its data sheet reserves (D245).
		const start = baseHalfBoardStartUpReserved(chip, fuses);
		if (start !== undefined) {
			return this.fail(`${path}.low`, node, `${start}, which the chip's data sheet reserves: an Uno's low fuse is "0xFF", a crystal with its slowest start-up, and a chip as it comes has "0x62", its internal 8 MHz oscillator divided by 8.`);
		}
		return fuses;
	}

	/**
	 * A part file a model names, by its path from the folder of the board file
	 * (docs/specs/board-running.md, "Part files", D196), read and checked once:
	 * nothing, with an error at `file`, for a file that is not there or that
	 * is wrong, its errors said with their places and lines in it.
	 */
	private partFile(node: Node, path: string): IPartFileRead | undefined {
		const name = node.type === 'string' ? node.value as string : undefined;
		if (name === undefined || !isBaseHalfBoardPartFileName(name)) {
			return this.fail(path, node, `"file" is the path of a part file, whose name ends in ${BASEHALF_BOARD_PART_FILE_SUFFIX}, from the folder of this file: "parts/AMS1117-3.3.part.json".`);
		}
		const file = this.namedFile(name);
		if (file.text === undefined) {
			return this.fail(path, node, `The part file "${name}" ${BASEHALF_WORLD_FILE_NOT_THERE}.`);
		}
		let reading = this.partFiles.get(file.path);
		if (!reading) {
			reading = new BoardReader(file.text, this.footprints).readPartFile();
			this.partFiles.set(file.path, reading);
		}
		if (!reading.read) {
			const said = reading.errors.slice(0, 3).map(error => `${error.path ? `At "${error.path}", on` : 'On'} line ${error.line}: ${error.message}`).join(' ');
			return this.fail(path, node, `The part file "${name}" is wrong. ${said}${reading.errors.length > 3 ? ` And ${reading.errors.length - 3} more.` : ''}`);
		}
		return reading.read;
	}

	/**
	 * A model from a part file, with what the board gives beside it: the
	 * figures of the board's own model that its part file does not give, as a
	 * fan's body or a regulator's enable on this board. A figure the board and
	 * its part file both give is an error: each figure is given once.
	 */
	private modelWithFile(node: Node, partFile: IPartFileRead, file: string, path: string, pins: ReadonlyMap<string, string>, pads: ReadonlySet<string>, anyPins: boolean): BaseHalfBoardModel | undefined {
		const own: Record<string, unknown> = {};
		for (const property of node.children ?? []) {
			const key = String(property.children?.[0]?.value);
			const valueNode = property.children?.[1];
			if (key === 'file' || !valueNode) {
				continue;
			}
			if (key === 'is' && valueNode.value === partFile.is) {
				continue;
			}
			if (key === 'is') {
				return this.fail(`${path}.is`, valueNode, `The part file "${file}" holds a part whose model is "${partFile.is}", and not "${String(valueNode.value)}".`);
			}
			if (Object.prototype.hasOwnProperty.call(partFile.values, key)) {
				return this.fail(`${path}.${key}`, property, `"${key}" is given in the part file "${file}": a figure is given once, there or here.`);
			}
			own[key] = getNodeValue(valueNode);
		}
		// The two together are read as one model, as a model the board gives is: what is wrong of them together is said here.
		const together = new BoardReader(JSON.stringify({ ...partFile.values, ...own }), this.footprints);
		// What the board gives beside the file may name a body of the board's: the body a fan cools, or a sensor's (D207).
		for (const [name, body] of this.bodies) {
			together.bodies.set(name, body);
		}
		for (const [name, bodyNode] of this.bodyNodes) {
			together.bodyNodes.set(name, bodyNode);
		}
		const root = together.parse();
		const model = root ? together.readModel(root, path, pins, pads, anyPins) : undefined;
		for (const error of together.errors) {
			this.errors.push({ path: error.path, line: this.lineAt(node.offset), message: `With its part file "${file}": ${error.message}` });
		}
		return together.errors.length > 0 ? undefined : model;
	}

	/**
	 * Reads this reader's text as a part file (docs/specs/board-running.md,
	 * "Part files", D196): its version, the part's name, its data sheet, its
	 * package and pins where it gives them, its model as a board's model is
	 * read, and where in the data sheet each figure of the model is from.
	 */
	readPartFile(): { readonly read?: IPartFileRead; readonly errors: readonly { readonly path: string; readonly line: number; readonly message: string }[] } {
		const root = this.parse();
		const top = root && this.fields(root, '', ['part', 'name', 'maker', 'datasheet', 'package', 'pins', 'model', 'from']);
		if (!root || !top) {
			return { errors: this.errors };
		}
		const version = top.get('part');
		if (!version) {
			this.fail('part', root, `A part file says the version of its format: "part": ${BASEHALF_BOARD_PART_FILE_VERSION}.`);
		} else if (version.value !== BASEHALF_BOARD_PART_FILE_VERSION) {
			this.fail('part', version, `"part" is the version of the format of a part file, ${BASEHALF_BOARD_PART_FILE_VERSION}.`);
		}
		const text = (field: string, what: string): string | undefined => {
			const node = top.get(field);
			if (!node) {
				return what ? this.fail(field, root, what) : undefined;
			}
			return node.type === 'string' && node.value.trim().length > 0 ? node.value as string : this.fail(field, node, `"${field}" is text in quotes.`);
		};
		const name = text('name', 'A part file names its part by its maker\'s number: "name": "AMS1117-3.3".');
		const datasheet = text('datasheet', 'A part file names the data sheet its figures are from, by its maker, its number, and its date or revision, or the path of the manual in the workspace: "datasheet": "Advanced Monolithic Systems, AMS1117, 1 A Low Dropout Voltage Regulator".');
		text('maker', '');
		const packageName = text('package', '');
		const pins = new Map<string, readonly string[]>();
		const pinsNode = top.get('pins');
		if (pinsNode && pinsNode.type !== 'object') {
			this.fail('pins', pinsNode, '"pins" gives the part\'s pins by their names in its data sheet, each with the number of its pad in its package, or a list of them: { "GND": 1, "VOUT": 2, "VIN": 3 }.');
		}
		for (const property of pinsNode?.type === 'object' ? pinsNode.children ?? [] : []) {
			const key = property.children?.[0], valueNode = property.children?.[1];
			const pinName = String(key?.value);
			if (!key || !valueNode) {
				continue;
			}
			if (!NET_NAME.test(pinName) || pins.has(pinName)) {
				this.fail(`pins.${pinName}`, key, pins.has(pinName) ? `The pin "${pinName}" is given twice.` : `"${pinName}" is no name of a pin, which is letters, digits, "-", and "_".`);
				continue;
			}
			const numbers = this.padsOfName(valueNode, pinName, `pins.${pinName}`);
			if (numbers) {
				pins.set(pinName, numbers);
			}
		}
		const modelNode = top.get('model');
		const is = modelNode?.type === 'object' ? (modelNode.children ?? []).find(property => property.children?.[0]?.value === 'is')?.children?.[1]?.value : undefined;
		let model: BaseHalfBoardModel | undefined;
		if (!modelNode) {
			this.fail('model', root, 'A part file gives the part\'s "model": what it is, and its figures, as { "is": "regulator", "volts": 3.3, "dropout": 1.1, "amps": 0.8 }.');
		} else if (typeof is !== 'string' || !BASEHALF_BOARD_PART_FILE_KINDS.includes(is)) {
			this.fail('model', modelNode, `"model" is an object with "is", one of ${quoted(BASEHALF_BOARD_PART_FILE_KINDS)}, and the model's figures from the part's data sheet.`);
		} else {
			// A part of registers in a part file says the place of each register and quantity in its data sheet (D207).
			this.readingPartFile = true;
			try {
				model = this.readModel(modelNode, 'model', new Map([...pins].map(([pin, pads]) => [pin, pads[0]])), new Set([...pins.values()].flat()), pins.size === 0);
			} finally {
				this.readingPartFile = false;
			}
		}
		// Each figure of the model says where in the data sheet it is from.
		const notFigures = is === 'i2c' || is === 'spi' ? NOT_FIGURES_OF_REGISTERS : NOT_FIGURES;
		const figures = modelNode?.type === 'object' ? (modelNode.children ?? []).map(property => String(property.children?.[0]?.value)).filter(field => !notFigures.includes(field)) : [];
		const from = new Map<string, string>();
		const fromNode = top.get('from');
		if (fromNode && fromNode.type !== 'object') {
			this.fail('from', fromNode, '"from" says where in the data sheet each figure of the model is from: { "dropout": "p. 3, Electrical Characteristics, Dropout Voltage" }.');
		}
		for (const property of fromNode?.type === 'object' ? fromNode.children ?? [] : []) {
			const key = property.children?.[0], valueNode = property.children?.[1];
			const field = String(key?.value);
			if (!key || !valueNode) {
				continue;
			}
			if (!figures.includes(field)) {
				this.fail(`from.${field}`, key, `"${field}" is no figure of the model; "from" says where each of them is from: ${figures.length > 0 ? quoted(figures) : 'the model gives none'}.`);
			} else if (valueNode.type !== 'string' || valueNode.value.trim().length === 0) {
				this.fail(`from.${field}`, valueNode, `The place of "${field}" in the data sheet is text in quotes: "p. 3, Table 1".`);
			} else {
				from.set(field, valueNode.value as string);
			}
		}
		const missing = figures.filter(field => !from.has(field));
		if (missing.length > 0 && (!fromNode || fromNode.type === 'object')) {
			this.fail('from', fromNode ?? root, `Each figure of a part file says where in its data sheet it is from, and ${quoted(missing)} ${missing.length === 1 ? 'does' : 'do'} not: give ${missing.length === 1 ? 'its place' : 'their places'} in "from", as "${missing[0]}": "p. 3, Table 1".`);
		}
		if (this.errors.length > 0 || !model || name === undefined || datasheet === undefined || modelNode === undefined) {
			return { errors: this.errors };
		}
		return { errors: [], read: { name, datasheet, ...packageName !== undefined ? { package: packageName } : {}, ...pins.size > 0 ? { pins: [...pins] } : {}, is: is as string, values: getNodeValue(modelNode), from } };
	}

	/**
	 * The footprint of a KiCad footprint file the board names, by its path
	 * from the folder of the board file (docs/specs/boards.md, "Footprints
	 * from KiCad files"); each file is read once. What the file has that a
	 * board of this version cannot hold is an error here, with the line of the
	 * footprint file in its words.
	 */
	private footprintFile(name: string, node: Node, path: string, overEdge: boolean): IBaseHalfBoardFootprint | undefined {
		const file = this.namedFile(name);
		if (file.text === undefined) {
			return this.fail(path, node, `The footprint file "${name}" ${BASEHALF_WORLD_FILE_NOT_THERE}.`);
		}
		let reading = this.files.get(file.path);
		if (!reading) {
			reading = readBaseHalfBoardKicadFootprint(file.text);
			this.files.set(file.path, reading);
		}
		if (!reading.kicad) {
			return this.fail(path, node, `The footprint file "${name}" cannot be used: ${reading.problem}, on line ${reading.line} of the file.`);
		}
		const own = reading.kicad.clearance;
		if (own && own.value > this.rules.clearance + BASEHALF_BOARD_TOLERANCE) {
			return this.fail(path, node, `The footprint file "${name}" asks a clearance of ${own.value} mm of its own, on line ${own.line} of the file, and a board holds every pad to its "clearance", which is ${this.rules.clearance}: give the board a clearance of ${own.value} or more.`);
		}
		return overEdge ? { ...reading.kicad.footprint, overEdge } : reading.kicad.footprint;
	}

	/** A footprint whose pads the file gives, or a footprint file with what its own format has no word for. */
	private readFootprint(node: Node, path: string): IBaseHalfBoardFootprint | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['pads', 'file', 'overEdge']);
		if (!fields) {
			return undefined;
		}
		let overEdge = false;
		const overEdgeNode = fields.get('overEdge');
		if (overEdgeNode) {
			if (overEdgeNode.type !== 'boolean') {
				this.fail(`${path}.overEdge`, overEdgeNode, '"overEdge" is true for a part that is made to hang over the board\'s edge, or false.');
			} else {
				overEdge = overEdgeNode.value;
			}
		}
		const fileNode = fields.get('file');
		if (fileNode) {
			if (fields.has('pads')) {
				return this.fail(`${path}.file`, fileNode, 'A footprint has its "pads" or its "file", and not both.');
			}
			if (fileNode.type !== 'string' || !isBaseHalfBoardKicadFootprintName(fileNode.value)) {
				return this.fail(`${path}.file`, fileNode, `"file" is the path of a KiCad footprint file from the folder of this file, whose name ends in ${BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX}.`);
			}
			return this.errors.length > before ? undefined : this.footprintFile(fileNode.value, fileNode, `${path}.file`, overEdge);
		}
		const pads: IBaseHalfBoardFootprintPad[] = [];
		const padsNode = this.required(fields, 'pads', path, node);
		if (padsNode && (padsNode.type !== 'array' || (padsNode.children ?? []).length === 0)) {
			this.fail(`${path}.pads`, padsNode, '"pads" is a list with at least one pad.');
		} else if (padsNode) {
			(padsNode.children ?? []).forEach((child, index) => {
				const pad = this.readPad(child, `${path}.pads[${index}]`);
				if (pad) {
					pads.push(pad);
				}
			});
		}
		return this.errors.length > before ? undefined : { pads, holes: [], lines: [], body: undefined, overEdge };
	}

	private readPad(node: Node, path: string): IBaseHalfBoardFootprintPad | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['pin', 'at', 'size', 'round', 'drill']);
		if (!fields) {
			return undefined;
		}
		let pin: string | undefined;
		const pinNode = this.required(fields, 'pin', path, node);
		if (pinNode) {
			if (pinNode.type === 'number' && Number.isInteger(pinNode.value) && pinNode.value >= 0) {
				pin = String(pinNode.value);
			} else if (pinNode.type === 'string' && NET_NAME.test(pinNode.value)) {
				pin = pinNode.value;
			} else {
				this.fail(`${path}.pin`, pinNode, '"pin" is the number of the pad\'s pin: a whole number, or letters and digits in quotes.');
			}
		}
		const at = this.requiredVec2(fields, 'at', path, node);
		const sizeNode = this.required(fields, 'size', path, node);
		let size = sizeNode ? this.vec2(sizeNode, `${path}.size`) : undefined;
		if (size && sizeNode && !(size[0] > 0 && size[1] > 0)) {
			size = this.fail(`${path}.size`, sizeNode, '"size" is a width and a height, each larger than 0.');
		}
		let round = 0;
		const roundNode = fields.get('round');
		if (roundNode) {
			const value = this.number(roundNode, `${path}.round`);
			if (value !== undefined && size && !(value >= 0 && value * 2 <= Math.min(size[0], size[1]))) {
				this.fail(`${path}.round`, roundNode, `"round" is the radius of the pad's corners, from 0 to half its shorter side, ${Math.min(size[0], size[1]) / 2}; it is ${value}.`);
			} else if (value !== undefined) {
				round = value;
			}
		}
		let drill: BaseHalfBoardVec2 | undefined;
		const drillNode = fields.get('drill');
		if (drillNode) {
			const value = this.number(drillNode, `${path}.drill`);
			if (value !== undefined && size && !(value > 0 && value < Math.min(size[0], size[1]))) {
				this.fail(`${path}.drill`, drillNode, `"drill" is the diameter of the pad's hole, larger than 0 and smaller than the pad's shorter side, ${Math.min(size[0], size[1])}; it is ${value}.`);
			} else if (value !== undefined) {
				drill = [value, value];
			}
		}
		if (this.errors.length > before || pin === undefined || !at || !size) {
			return undefined;
		}
		return { pin, at, size, round, rotate: 0, drill, corners: undefined };
	}

	// --- nets

	private readNet(node: Node, path: string, names: Set<string>, pinsOfPart: ReadonlyMap<string, IPartPins | undefined>, netOfPin: Map<string, string>, defaultWidth: number): IBaseHalfBoardNet | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'pins', 'width']);
		if (!fields) {
			return undefined;
		}
		let name: string | undefined;
		const nameNode = this.required(fields, 'name', path, node);
		if (nameNode) {
			if (nameNode.type !== 'string' || !NET_NAME.test(nameNode.value)) {
				this.fail(`${path}.name`, nameNode, 'The name of a net is letters, digits, "-", and "_", and begins with a letter or a digit: "V5", "5V", or "VCC_3V3", not "+5V".');
			} else if (names.has(nameNode.value)) {
				this.fail(`${path}.name`, nameNode, `The name "${nameNode.value}" is used twice.`);
			} else {
				const value: string = nameNode.value;
				name = value;
				names.add(value);
			}
		}
		const width = fields.has('width') ? this.positive(fields, 'width', path, node) : defaultWidth;
		const pins: IBaseHalfBoardNetPin[] = [];
		const pinsNode = this.required(fields, 'pins', path, node);
		if (pinsNode && pinsNode.type !== 'array') {
			this.fail(`${path}.pins`, pinsNode, '"pins" is a list of pins, each written as "R1.1" or "U1.VIN".');
		} else if (pinsNode) {
			const children = pinsNode.children ?? [];
			children.forEach((child, index) => {
				const pin = this.readPin(child, `${path}.pins[${index}]`, pinsOfPart);
				if (!pin) {
					return;
				}
				const key = `${pin.part}.${pin.pin}`;
				const other = netOfPin.get(key);
				if (other !== undefined) {
					this.fail(`${path}.pins[${index}]`, child, other === (name ?? '')
						? `"${pin.text}" is in this net twice.`
						: `"${pin.text}" is in the net "${other}" too; a pin is in at most one net.`);
					return;
				}
				netOfPin.set(key, name ?? '');
				pins.push(pin);
			});
			if (children.length < 2) {
				this.fail(`${path}.pins`, pinsNode, `A net connects at least two pins; ${name === undefined ? 'this one' : `"${name}"`} has ${children.length}.`);
			}
		}
		if (this.errors.length > before || name === undefined || width === undefined) {
			return undefined;
		}
		return { name, line: this.lineAt(node.offset), path, pins, width };
	}

	private readPin(node: Node, path: string, pinsOfPart: ReadonlyMap<string, IPartPins | undefined>): IBaseHalfBoardNetPin | undefined {
		const text = node.type === 'string' ? node.value : '';
		const dot = text.indexOf('.');
		if (dot <= 0 || dot === text.length - 1) {
			return this.fail(path, node, 'A pin is written as the name of its part, a dot, and the pin: "R1.1" or "U1.VIN".');
		}
		const partName = text.slice(0, dot);
		const pinName = text.slice(dot + 1);
		if (!pinsOfPart.has(partName)) {
			return this.fail(path, node, `"${text}" names no part: no part is named "${partName}".`);
		}
		const part = pinsOfPart.get(partName);
		if (!part) {
			// The part has an error of its own, which is told at its place.
			return undefined;
		}
		// A number of a pad of a pin of several pads names that pin.
		const pin = part.names.get(pinName) ?? (part.pads.has(pinName) ? part.pinOfPad.get(pinName) ?? pinName : undefined);
		if (pin === undefined) {
			return this.fail(path, node, `"${text}" names no pad of its part: "${partName}" has ${part.names.size > 0 ? `the pins ${quoted(part.names.keys())} and ` : ''}the pads ${[...part.pads].join(', ')}.`);
		}
		return { text, part: partName, pin, pads: part.padsOfPin.get(pin) ?? [pin] };
	}
}
