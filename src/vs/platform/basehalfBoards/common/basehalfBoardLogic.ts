/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Logic of one's own on a board that is run (docs/specs/board-running.md,
 * "Logic of one's own"): the netlist of gates a synthesizer wrote, read and
 * run. A value is 0, 1, or unknown; gates take no time; a register takes at
 * an edge of its clock the input it had before the change that made the
 * edge.
 *
 * The netlist is the file Yosys writes with `write_json` for a design it has
 * brought down to the gates of its own library. BaseHalf has no synthesizer.
 */

/** A value inside the logic: 0, 1, or unknown. */
export type BaseHalfBoardLogicValue = 0 | 1 | 2;

/** The value that is not known. */
export const BASEHALF_BOARD_LOGIC_UNKNOWN = 2;

/** After how many rounds of registers changing each other logic that has not come to rest is said not to settle. */
export const BASEHALF_BOARD_LOGIC_ROUNDS = 1000;

/** What writes a netlist BaseHalf reads, as an error says it. */
export const BASEHALF_BOARD_LOGIC_RECIPE = 'yosys -p "read_verilog top.v; synth -flatten -top top; write_json top.json"';

const enum Gate {
	Buf, Not, And, Nand, Or, Nor, Xor, Xnor, AndNot, OrNot, Mux, NMux, Aoi3, Oai3, Aoi4, Oai4
}

/** The gates of the synthesizer's library that have no memory, each with its inputs in the order they are worked with. */
const GATES: Readonly<Record<string, { readonly gate: Gate; readonly inputs: readonly string[] }>> = {
	'$_BUF_': { gate: Gate.Buf, inputs: ['A'] },
	'$_NOT_': { gate: Gate.Not, inputs: ['A'] },
	'$_AND_': { gate: Gate.And, inputs: ['A', 'B'] },
	'$_NAND_': { gate: Gate.Nand, inputs: ['A', 'B'] },
	'$_OR_': { gate: Gate.Or, inputs: ['A', 'B'] },
	'$_NOR_': { gate: Gate.Nor, inputs: ['A', 'B'] },
	'$_XOR_': { gate: Gate.Xor, inputs: ['A', 'B'] },
	'$_XNOR_': { gate: Gate.Xnor, inputs: ['A', 'B'] },
	'$_ANDNOT_': { gate: Gate.AndNot, inputs: ['A', 'B'] },
	'$_ORNOT_': { gate: Gate.OrNot, inputs: ['A', 'B'] },
	'$_MUX_': { gate: Gate.Mux, inputs: ['A', 'B', 'S'] },
	'$_NMUX_': { gate: Gate.NMux, inputs: ['A', 'B', 'S'] },
	'$_AOI3_': { gate: Gate.Aoi3, inputs: ['A', 'B', 'C'] },
	'$_OAI3_': { gate: Gate.Oai3, inputs: ['A', 'B', 'C'] },
	'$_AOI4_': { gate: Gate.Aoi4, inputs: ['A', 'B', 'C', 'D'] },
	'$_OAI4_': { gate: Gate.Oai4, inputs: ['A', 'B', 'C', 'D'] }
};

/** How a register is reset. */
const enum Reset {
	None,
	/** At any time, while the reset is held. */
	Any,
	/** With the clock, before the enable is asked. */
	Clocked,
	/** With the clock, and only while the register is enabled. */
	Enabled
}

interface IRegister {
	/** The net of the clock, and whether the rising edge is the one that counts. */
	readonly clock: number;
	readonly rising: boolean;
	readonly input: number;
	readonly output: number;
	/** The net of the enable and the level at which it enables, or -1 for a register that is always enabled. */
	readonly enable: number;
	readonly enabledAt: 0 | 1;
	readonly reset: Reset;
	readonly resetNet: number;
	readonly resetAt: 0 | 1;
	/** What the register holds when it is reset. */
	readonly resetTo: 0 | 1;
	/** The net that sets the register to 1 at any time, and the level at which it does, or -1. */
	readonly setNet: number;
	readonly setAt: 0 | 1;
	/** What the description calls what the register holds, as `count[2]`, and where it is written, as `top.v:12`: each where the netlist says it. */
	readonly name?: string;
	readonly source?: string;
}

/** The registers of the synthesizer's library, by how their names are built. */
const REGISTERS: readonly { readonly name: RegExp; readonly of: (letters: readonly string[]) => ReturnType<typeof register> }[] = [
	{ name: /^\$_DFF_([NP])_$/, of: ([c]) => register(c) },
	{ name: /^\$_DFFE_([NP])([NP])_$/, of: ([c, e]) => register(c, { enable: e }) },
	{ name: /^\$_DFF_([NP])([NP])([01])_$/, of: ([c, r, v]) => register(c, { reset: Reset.Any, resetAt: r, resetTo: v }) },
	{ name: /^\$_DFFE_([NP])([NP])([01])([NP])_$/, of: ([c, r, v, e]) => register(c, { reset: Reset.Any, resetAt: r, resetTo: v, enable: e }) },
	{ name: /^\$_SDFF_([NP])([NP])([01])_$/, of: ([c, r, v]) => register(c, { reset: Reset.Clocked, resetAt: r, resetTo: v }) },
	{ name: /^\$_SDFFE_([NP])([NP])([01])([NP])_$/, of: ([c, r, v, e]) => register(c, { reset: Reset.Clocked, resetAt: r, resetTo: v, enable: e }) },
	{ name: /^\$_SDFFCE_([NP])([NP])([01])([NP])_$/, of: ([c, r, v, e]) => register(c, { reset: Reset.Enabled, resetAt: r, resetTo: v, enable: e }) },
	{ name: /^\$_DFFSR_([NP])([NP])([NP])_$/, of: ([c, s, r]) => register(c, { reset: Reset.Any, resetAt: r, resetTo: '0', set: s }) },
	{ name: /^\$_DFFSRE_([NP])([NP])([NP])([NP])_$/, of: ([c, s, r, e]) => register(c, { reset: Reset.Any, resetAt: r, resetTo: '0', set: s, enable: e }) }
];

function register(clock: string, more: { readonly enable?: string; readonly reset?: Reset; readonly resetAt?: string; readonly resetTo?: string; readonly set?: string } = {}) {
	return {
		rising: clock === 'P',
		enabled: more.enable !== undefined, enabledAt: (more.enable === 'N' ? 0 : 1) as 0 | 1,
		reset: more.reset ?? Reset.None, resetAt: (more.resetAt === 'N' ? 0 : 1) as 0 | 1, resetTo: (more.resetTo === '1' ? 1 : 0) as 0 | 1,
		set: more.set !== undefined, setAt: (more.set === 'N' ? 0 : 1) as 0 | 1
	};
}

/** A port of the logic as a board knows it: one bit, by the name of the part's pin. */
export interface IBaseHalfBoardLogicPort {
	/** The port's name for a port of one bit, and `name_i` for bit `i` of a wider one. */
	readonly name: string;
	readonly net: number;
}

/** A netlist as it was read: nets by their number from 0, of which 0, 1, and 2 are always 0, 1, and unknown. */
export interface IBaseHalfBoardNetlist {
	/** The name of the module. */
	readonly name: string;
	readonly nets: number;
	readonly inputs: readonly IBaseHalfBoardLogicPort[];
	readonly outputs: readonly IBaseHalfBoardLogicPort[];
	/** The gates in an order in which each comes after the gates whose outputs it reads: for each its kind, its output, and four inputs of which those it has not are 0. */
	readonly gates: Int32Array;
	readonly registers: readonly IRegister[];
	/** The value each net begins with: unknown, or what the netlist gives the output of a register. */
	readonly begins: Uint8Array;
	/** The signals the description names, each with the nets of its bits from the lowest: ports, registers, and wires that the synthesizer kept. */
	readonly signals: ReadonlyMap<string, readonly number[]>;
}

export type BaseHalfBoardNetlistReading =
	| { readonly netlist: IBaseHalfBoardNetlist; readonly problem?: undefined }
	| { readonly netlist?: undefined; readonly problem: string };

const GATE_FIELDS = 6;
const ZERO = 0, ONE = 1, UNKNOWN_NET = 2;

interface IWrittenCell {
	readonly type?: unknown;
	readonly attributes?: { readonly src?: unknown };
	readonly connections?: Readonly<Record<string, unknown>>;
}

interface IWrittenModule {
	readonly attributes?: { readonly top?: unknown };
	readonly ports?: Readonly<Record<string, { readonly direction?: unknown; readonly bits?: unknown }>>;
	readonly cells?: Readonly<Record<string, IWrittenCell>>;
	readonly netnames?: Readonly<Record<string, { readonly hide_name?: unknown; readonly bits?: unknown; readonly attributes?: { readonly init?: unknown } }>>;
}

/**
 * Reads the text of a netlist. `top` names the module where the file has
 * several and none is marked as the top. What cannot be run is said in a
 * sentence that follows the file's name.
 */
export function readBaseHalfBoardNetlist(text: string, top?: string): BaseHalfBoardNetlistReading {
	const how = `Write it with: ${BASEHALF_BOARD_LOGIC_RECIPE}`;
	let written: { readonly modules?: Readonly<Record<string, IWrittenModule>> };
	try {
		written = JSON.parse(text);
	} catch {
		return { problem: `is not a netlist: it is not JSON. ${how}` };
	}
	const modules = written && typeof written === 'object' && written.modules && typeof written.modules === 'object' ? written.modules : undefined;
	const names = Object.keys(modules ?? {});
	if (!modules || names.length === 0) {
		return { problem: `is not a netlist: it has no "modules". ${how}` };
	}
	let name = top;
	if (name === undefined) {
		const marked = names.filter(each => Number.parseInt(String(modules[each].attributes?.top ?? '0'), 2) > 0);
		name = marked.length === 1 ? marked[0] : names.length === 1 ? names[0] : undefined;
		if (name === undefined) {
			return { problem: `has the modules ${names.map(each => `"${each}"`).join(', ')}, and none is marked as the top: name one with "top".` };
		}
	} else if (!modules[name]) {
		return { problem: `has no module named "${name}"; it has ${names.map(each => `"${each}"`).join(', ')}.` };
	}
	const design = modules[name];

	// The nets by the numbers the file gives them; a bit that is written as a text is always 0, 1, or unknown.
	const netOf = new Map<number, number>();
	let nets = 3;
	const net = (bit: unknown): number | undefined => {
		if (bit === '0') {
			return ZERO;
		}
		if (bit === '1') {
			return ONE;
		}
		if (bit === 'x') {
			return UNKNOWN_NET;
		}
		if (typeof bit !== 'number' || !Number.isInteger(bit)) {
			return undefined;
		}
		let known = netOf.get(bit);
		if (known === undefined) {
			known = nets++;
			netOf.set(bit, known);
		}
		return known;
	};
	const bitsOf = (bits: unknown): unknown[] => Array.isArray(bits) ? bits : [];

	const inputs: IBaseHalfBoardLogicPort[] = [];
	const outputs: IBaseHalfBoardLogicPort[] = [];
	const portNames = new Set<string>();
	for (const [port, { direction, bits }] of Object.entries(design.ports ?? {})) {
		const all = bitsOf(bits);
		for (let index = 0; index < all.length; index++) {
			const pin = all.length === 1 ? port : `${port}_${index}`;
			if (portNames.has(pin)) {
				return { problem: `has two ports that are the pin "${pin}": bit ${index} of "${port}", and a port of that name.` };
			}
			portNames.add(pin);
			const of = net(all[index]);
			if (direction === 'inout' || of === undefined) {
				return { problem: `has the port "${port}" that goes both ways or is of three states, which is not run: give the logic inputs and outputs.` };
			}
			(direction === 'input' ? inputs : outputs).push({ name: pin, net: of });
		}
	}

	// The cells: gates and registers. A cell that only says where something is from is passed over.
	interface IGate { readonly gate: Gate; readonly output: number; readonly inputs: number[] }
	const gates: IGate[] = [];
	const registers: IRegister[] = [];
	const driven = new Map<number, string>();
	for (const [cellName, cell] of Object.entries(design.cells ?? {})) {
		const type = String(cell.type);
		if (type === '$scopeinfo') {
			continue;
		}
		const from = typeof cell.attributes?.src === 'string' ? ` (${cell.attributes.src})` : '';
		const pin = (port: string): number | undefined => {
			const bits = bitsOf(cell.connections?.[port]);
			return bits.length === 1 ? net(bits[0]) : undefined;
		};
		const need = (ports: readonly string[]): number[] | undefined => {
			const found = ports.map(pin);
			return found.every(each => each !== undefined) ? found as number[] : undefined;
		};
		const drives = (output: number): string | undefined => {
			if (output < 3 || driven.has(output)) {
				return `has a net that two cells drive, "${cellName}" and "${driven.get(output) ?? 'a constant'}".`;
			}
			driven.set(output, cellName);
			return undefined;
		};
		const gate = GATES[type];
		if (gate) {
			const ins = need(gate.inputs), out = pin('Y');
			if (!ins || out === undefined) {
				return { problem: `has the cell "${cellName}" of the kind ${type} without the connections such a gate has.` };
			}
			const twice = drives(out);
			if (twice) {
				return { problem: twice };
			}
			gates.push({ gate: gate.gate, output: out, inputs: ins });
			continue;
		}
		let kind: ReturnType<typeof register> | undefined;
		for (const each of REGISTERS) {
			const match = each.name.exec(type);
			if (match) {
				kind = each.of(match.slice(1));
				break;
			}
		}
		if (!kind) {
			// What to do about it: a latch is in the description, and the other cells are in how the netlist was written.
			const latch = /^\$_DLATCH|^\$_SR_|^\$dlatch|^\$sr$/.test(type);
			const what = latch ? 'a latch: a value that is kept without a clock, as when a branch of the description says nothing of a signal'
				: /^\$_TBUF_|^\$tribuf/.test(type) ? 'a gate of three states'
					: /^\$mem|^\$_?MEM/i.test(type) ? 'a memory that was not brought down to registers'
						: /^\$_/.test(type) ? 'a gate that is not run'
							: /^\$/.test(type) ? 'a cell that was not brought down to gates' : 'a maker\'s cell, or a module that was not flattened';
			return { problem: `has the cell "${cellName}" of the kind ${type}${from}, ${what}. A netlist that is run holds the plain gates and the clocked registers of the synthesizer's own library. ${latch ? 'Give the signal a value on every path of its block, and write the netlist again.' : how}` };
		}
		const base = need(['C', 'D', 'Q']);
		const enable = kind.enabled ? pin('E') : -1;
		const resetNet = kind.reset === Reset.None ? -1 : pin('R');
		const setNet = kind.set ? pin('S') : -1;
		if (!base || enable === undefined || resetNet === undefined || setNet === undefined) {
			return { problem: `has the cell "${cellName}" of the kind ${type} without the connections such a register has.` };
		}
		const twice = drives(base[2]);
		if (twice) {
			return { problem: twice };
		}
		const source = typeof cell.attributes?.src === 'string' ? /^(.*?:\d+)/.exec(cell.attributes.src)?.[1] : undefined;
		registers.push({ clock: base[0], input: base[1], output: base[2], rising: kind.rising, enable, enabledAt: kind.enabledAt, reset: kind.reset, resetNet, resetAt: kind.resetAt, resetTo: kind.resetTo, setNet, setAt: kind.setAt, ...source ? { source } : {} });
	}
	for (const input of inputs) {
		if (driven.has(input.net)) {
			return { problem: `has the input "${input.name}" driven from inside by the cell "${driven.get(input.net)}".` };
		}
	}

	// The gates in the order of their levels: each after those it reads. What is left over feeds itself.
	const gateOf = new Map<number, number>();
	gates.forEach((gate, index) => gateOf.set(gate.output, index));
	const waits = gates.map(gate => gate.inputs.filter(input => gateOf.has(input)).length);
	const readers = new Map<number, number[]>();
	gates.forEach((gate, index) => {
		for (const input of gate.inputs) {
			if (gateOf.has(input)) {
				readers.set(input, [...readers.get(input) ?? [], index]);
			}
		}
	});
	const order: number[] = [];
	const ready = gates.map((_, index) => index).filter(index => waits[index] === 0);
	for (let next = ready.pop(); next !== undefined; next = ready.pop()) {
		order.push(next);
		for (const reader of readers.get(gates[next].output) ?? []) {
			if (--waits[reader] === 0) {
				ready.push(reader);
			}
		}
	}
	if (order.length < gates.length) {
		const stuck = Object.entries(design.cells ?? {}).filter(([, cell]) => GATES[String(cell.type)]).map(([cellName]) => cellName).filter((_, index) => waits[index] > 0);
		return { problem: `has logic that feeds itself without a register between, through ${stuck.length} gates (one is "${stuck[0]}"): such a loop has no value that can be worked out.` };
	}
	const packed = new Int32Array(order.length * GATE_FIELDS);
	order.forEach((index, at) => {
		const gate = gates[index];
		packed.set([gate.gate, gate.output, gate.inputs[0], gate.inputs[1] ?? ZERO, gate.inputs[2] ?? ZERO, gate.inputs[3] ?? ZERO], at * GATE_FIELDS);
	});

	// What the netlist gives a register to begin with is written on the net of its output, the last bit first.
	const begins = new Uint8Array(nets).fill(BASEHALF_BOARD_LOGIC_UNKNOWN);
	begins[ZERO] = 0;
	begins[ONE] = 1;
	const held = new Set(registers.map(each => each.output));
	for (const { bits, attributes } of Object.values(design.netnames ?? {})) {
		const init = typeof attributes?.init === 'string' ? attributes.init : undefined;
		const all = bitsOf(bits);
		if (init === undefined) {
			continue;
		}
		for (let index = 0; index < all.length; index++) {
			const letter = init[init.length - 1 - index];
			const of = net(all[index]);
			if (of !== undefined && of < nets && held.has(of) && (letter === '0' || letter === '1')) {
				begins[of] = letter === '1' ? 1 : 0;
			}
		}
	}
	// The signals the description names, and by them what each register holds.
	const signals = new Map<string, number[]>();
	const nameOf = new Map<number, string>();
	for (const [signal, { hide_name: hidden, bits }] of Object.entries(design.netnames ?? {})) {
		if (hidden === 1 || hidden === '1') {
			continue;
		}
		const of = bitsOf(bits).map(net);
		if (of.length === 0 || of.some(each => each === undefined)) {
			continue;
		}
		signals.set(signal, of as number[]);
		(of as number[]).forEach((each, index) => {
			if (each >= 3 && !nameOf.has(each)) {
				nameOf.set(each, of.length === 1 ? signal : `${signal}[${index}]`);
			}
		});
	}
	const named = registers.map(each => nameOf.has(each.output) ? { ...each, name: nameOf.get(each.output)! } : each);
	return { netlist: { name, nets, inputs, outputs, gates: packed, registers: named, begins, signals } };
}

function not(a: number): number {
	return a === 2 ? 2 : 1 - a;
}

function and(a: number, b: number): number {
	return a === 0 || b === 0 ? 0 : a === 1 && b === 1 ? 1 : 2;
}

function or(a: number, b: number): number {
	return a === 1 || b === 1 ? 1 : a === 0 && b === 0 ? 0 : 2;
}

function xor(a: number, b: number): number {
	return a === 2 || b === 2 ? 2 : a ^ b;
}

function mux(a: number, b: number, s: number): number {
	return s === 0 ? a : s === 1 ? b : a === b ? a : 2;
}

function work(gate: number, a: number, b: number, c: number, d: number): number {
	switch (gate) {
		case Gate.Buf: return a;
		case Gate.Not: return not(a);
		case Gate.And: return and(a, b);
		case Gate.Nand: return not(and(a, b));
		case Gate.Or: return or(a, b);
		case Gate.Nor: return not(or(a, b));
		case Gate.Xor: return xor(a, b);
		case Gate.Xnor: return not(xor(a, b));
		case Gate.AndNot: return and(a, not(b));
		case Gate.OrNot: return or(a, not(b));
		case Gate.Mux: return mux(a, b, c);
		case Gate.NMux: return not(mux(a, b, c));
		case Gate.Aoi3: return not(or(and(a, b), c));
		case Gate.Oai3: return not(and(or(a, b), c));
		case Gate.Aoi4: return not(or(and(a, b), and(c, d)));
		default: return not(and(or(a, b), or(c, d)));
	}
}

/** Whether a level is the one that counts: 1 for yes, 0 for no, 2 where the level is not known. */
function at(value: number, level: 0 | 1): number {
	return value === 2 ? 2 : value === level ? 1 : 0;
}

/**
 * A netlist that runs. Inputs are set, `settle` works out what follows, and
 * outputs are read. Between two calls of `settle` any number of inputs may be
 * set: they change at one moment.
 *
 * Only what a change reaches is worked out: the gates that read a changed
 * net, level by level, and the registers a changed net clocks, resets, or
 * sets.
 */
export class BaseHalfBoardLogic {

	private readonly values: Uint8Array;
	/** The values before the round that is being worked out. */
	private readonly before: Uint8Array;
	private readonly inputNets: ReadonlyMap<string, number>;
	private readonly outputNets: ReadonlyMap<string, number>;
	/** For each net, the places of the gates that read it. */
	private readonly readers: readonly Int32Array[];
	/** For each net, the registers that take its rising edge, those that take its falling edge, and those it resets or sets at any time. */
	private readonly rising: readonly Int32Array[];
	private readonly falling: readonly Int32Array[];
	private readonly holding: readonly Int32Array[];
	/** The level of each gate: one more than the highest level among the gates it reads. */
	private readonly levels: Int32Array;
	/** The gates that wait to be worked out, by their level. */
	private readonly waiting: number[][];
	private lowest: number;
	private readonly dirty: Uint8Array;
	private readonly touched: number[] = [];
	private readonly isTouched: Uint8Array;
	/** The registers asked in a round, each once: the round in which a register was last asked. */
	private readonly askedIn: Uint32Array;
	private readonly asked: Int32Array;
	private readonly nextNets: Int32Array;
	private readonly nextValues: Uint8Array;
	private round = 0;
	private taken = 0;

	constructor(private readonly netlist: IBaseHalfBoardNetlist) {
		this.values = Uint8Array.from(netlist.begins);
		this.before = new Uint8Array(netlist.nets);
		this.isTouched = new Uint8Array(netlist.nets);
		this.inputNets = new Map(netlist.inputs.map(port => [port.name, port.net]));
		this.outputNets = new Map(netlist.outputs.map(port => [port.name, port.net]));
		const lists = () => Array.from({ length: netlist.nets }, (): number[] => []);
		const add = (list: number[], value: number) => {
			if (!list.includes(value)) {
				list.push(value);
			}
		};
		const readers = lists();
		const count = netlist.gates.length / GATE_FIELDS;
		// The gates are in an order in which each comes after those it reads, so a level is known when its gate is reached.
		const levelOfNet = new Int32Array(netlist.nets);
		this.levels = new Int32Array(count);
		let levels = 1;
		for (let gate = 0; gate < count; gate++) {
			let level = 0;
			for (let input = 2; input < GATE_FIELDS; input++) {
				const net = netlist.gates[gate * GATE_FIELDS + input];
				add(readers[net], gate);
				level = Math.max(level, levelOfNet[net]);
			}
			this.levels[gate] = level;
			levelOfNet[netlist.gates[gate * GATE_FIELDS + 1]] = level + 1;
			levels = Math.max(levels, level + 1);
		}
		this.readers = readers.map(list => Int32Array.from(list));
		this.waiting = Array.from({ length: levels }, (): number[] => []);
		this.lowest = levels;
		const rising = lists(), falling = lists(), holding = lists();
		netlist.registers.forEach((each, index) => {
			add((each.rising ? rising : falling)[each.clock], index);
			if (each.reset === Reset.Any) {
				add(holding[each.resetNet], index);
			}
			if (each.setNet >= 0) {
				add(holding[each.setNet], index);
			}
		});
		this.rising = rising.map(list => Int32Array.from(list));
		this.falling = falling.map(list => Int32Array.from(list));
		this.holding = holding.map(list => Int32Array.from(list));
		this.askedIn = new Uint32Array(netlist.registers.length);
		this.asked = new Int32Array(netlist.registers.length);
		this.nextNets = new Int32Array(netlist.registers.length);
		this.nextValues = new Uint8Array(netlist.registers.length);
		this.dirty = new Uint8Array(count);
		// At the beginning every gate is worked out once, and no register sees an edge.
		for (let gate = 0; gate < count; gate++) {
			this.dirty[gate] = 1;
			this.waiting[this.levels[gate]].push(gate);
		}
		this.lowest = 0;
		this.workGates();
		this.endRound();
		this.before.set(this.values);
	}

	/** The names of the inputs and of the outputs, as the pins of a part. */
	get inputs(): readonly string[] {
		return this.netlist.inputs.map(port => port.name);
	}

	get outputs(): readonly string[] {
		return this.netlist.outputs.map(port => port.name);
	}

	get gates(): number {
		return this.netlist.gates.length / GATE_FIELDS;
	}

	get registers(): number {
		return this.netlist.registers.length;
	}

	/** How many edges of clocks registers have taken. */
	get edges(): number {
		return this.taken;
	}

	/** The signals the description names. */
	get signals(): readonly string[] {
		return [...this.netlist.signals.keys()];
	}

	/** How many bits a signal has, or 0 for a name that is none. */
	width(signal: string): number {
		return this.netlist.signals.get(signal)?.length ?? 0;
	}

	/** A signal as a number, its first bit the lowest, or nothing while a bit of it is not known. */
	value(signal: string): number | undefined {
		const nets = this.netlist.signals.get(signal);
		if (!nets) {
			return undefined;
		}
		let value = 0;
		for (let bit = nets.length - 1; bit >= 0; bit--) {
			const of = this.values[nets[bit]];
			if (of === BASEHALF_BOARD_LOGIC_UNKNOWN) {
				return undefined;
			}
			value = value * 2 + of;
		}
		return value;
	}

	/** The inputs that are not known now. */
	unknownInputs(): string[] {
		return this.netlist.inputs.filter(port => this.values[port.net] === BASEHALF_BOARD_LOGIC_UNKNOWN).map(port => port.name);
	}

	/** The registers that hold no known value now, each with its name and where it is written, as far as the netlist says them. */
	unknownRegisters(): { readonly name: string | undefined; readonly source: string | undefined }[] {
		return this.netlist.registers.filter(each => this.values[each.output] === BASEHALF_BOARD_LOGIC_UNKNOWN).map(each => ({ name: each.name, source: each.source }));
	}

	/** Gives an input its value from now on. A name that is no input changes nothing. */
	set(input: string, value: BaseHalfBoardLogicValue): void {
		const net = this.inputNets.get(input);
		if (net !== undefined && net >= 3) {
			this.change(net, value);
		}
	}

	/** The value of an output, or unknown for a name that is none. */
	output(name: string): BaseHalfBoardLogicValue {
		const net = this.outputNets.get(name);
		return (net === undefined ? BASEHALF_BOARD_LOGIC_UNKNOWN : this.values[net]) as BaseHalfBoardLogicValue;
	}

	/**
	 * Works out what follows from the inputs that were set: the gates, then
	 * the registers whose clocks had their edge, then what follows from
	 * those, until nothing changes. Answers whether it came to rest.
	 */
	settle(): boolean {
		const { registers } = this.netlist;
		const { values, before, asked, askedIn, nextNets, nextValues } = this;
		for (let rounds = 0; rounds < BASEHALF_BOARD_LOGIC_ROUNDS; rounds++) {
			this.workGates();
			// The registers that a changed net clocks with the edge they take, resets, or sets, each once.
			const round = ++this.round;
			let count = 0;
			const ask = (list: Int32Array) => {
				for (let i = 0; i < list.length; i++) {
					const index = list[i];
					if (askedIn[index] !== round) {
						askedIn[index] = round;
						asked[count++] = index;
					}
				}
			};
			for (let i = 0; i < this.touched.length; i++) {
				const net = this.touched[i];
				const from = before[net], to = values[net];
				// An edge that is surely the other one asks nothing of a register.
				if (!(from === 1 && to === 0) && this.rising[net].length > 0) {
					ask(this.rising[net]);
					this.taken += from === 0 && to === 1 ? 1 : 0;
				}
				if (!(from === 0 && to === 1) && this.falling[net].length > 0) {
					ask(this.falling[net]);
					this.taken += from === 1 && to === 0 ? 1 : 0;
				}
				if (this.holding[net].length > 0) {
					ask(this.holding[net]);
				}
			}
			let changes = 0;
			for (let i = 0; i < count; i++) {
				const each = registers[asked[i]];
				const value = this.next(each);
				if (value !== values[each.output]) {
					nextNets[changes] = each.output;
					nextValues[changes++] = value;
				}
			}
			this.endRound();
			if (changes === 0) {
				return true;
			}
			for (let i = 0; i < changes; i++) {
				this.change(nextNets[i], nextValues[i]);
			}
		}
		return false;
	}

	private change(net: number, value: number): void {
		if (this.values[net] === value) {
			return;
		}
		this.values[net] = value;
		if (!this.isTouched[net]) {
			this.isTouched[net] = 1;
			this.touched.push(net);
		}
		const readers = this.readers[net];
		for (let i = 0; i < readers.length; i++) {
			const gate = readers[i];
			if (!this.dirty[gate]) {
				this.dirty[gate] = 1;
				const level = this.levels[gate];
				this.waiting[level].push(gate);
				if (level < this.lowest) {
					this.lowest = level;
				}
			}
		}
	}

	/** Works out the gates that wait, level by level: what a gate changes is read at higher levels alone. */
	private workGates(): void {
		const gates = this.netlist.gates, values = this.values;
		for (let level = this.lowest; level < this.waiting.length; level++) {
			const now = this.waiting[level];
			for (let i = 0; i < now.length; i++) {
				const gate = now[i];
				this.dirty[gate] = 0;
				const of = gate * GATE_FIELDS;
				this.change(gates[of + 1], work(gates[of], values[gates[of + 2]], values[gates[of + 3]], values[gates[of + 4]], values[gates[of + 5]]));
			}
			now.length = 0;
		}
		this.lowest = this.waiting.length;
	}

	/** What was changed in a round becomes what was before the next. */
	private endRound(): void {
		for (let i = 0; i < this.touched.length; i++) {
			const net = this.touched[i];
			this.before[net] = this.values[net];
			this.isTouched[net] = 0;
		}
		this.touched.length = 0;
	}

	/** Whether the clock of a register had its edge in this round: 1 for yes, 0 for no, 2 where a level is not known. */
	private edge(each: IRegister): number {
		const from = this.before[each.clock], to = this.values[each.clock];
		const low = each.rising ? 0 : 1, high = 1 - low;
		if (from === low && to === high) {
			return 1;
		}
		// From the level before the edge to an unknown one there may have been an edge. A clock that was not known and
		// becomes known made none: a line that is driven for the first time comes to rest, it does not pulse.
		return from === low && to === 2 ? 2 : 0;
	}

	/** What a register holds after this round. */
	private next(each: IRegister): number {
		const held = this.values[each.output];
		// What holds at any time: a reset wins over a set.
		const reset = each.reset === Reset.Any ? at(this.values[each.resetNet], each.resetAt) : 0;
		const set = each.setNet >= 0 ? at(this.values[each.setNet], each.setAt) : 0;
		if (reset === 1) {
			return each.resetTo;
		}
		if (set === 1 && reset === 0) {
			return 1;
		}
		const edge = this.edge(each);
		let value = held;
		if (edge !== 0) {
			// At the edge the register takes what its inputs were before the change that made it.
			const input = this.before[each.input];
			const enabled = each.enable >= 0 ? at(this.before[each.enable], each.enabledAt) : 1;
			const clocked = each.reset === Reset.Clocked || each.reset === Reset.Enabled ? at(this.before[each.resetNet], each.resetAt) : 0;
			const taken = clocked === 1 ? each.resetTo : clocked === 0 ? input : input === each.resetTo ? input : 2;
			if (each.reset === Reset.Clocked && clocked === 1) {
				value = each.resetTo;
			} else {
				value = enabled === 1 ? taken : enabled === 0 ? held : taken === held ? held : 2;
			}
			if (edge === 2 && value !== held) {
				value = 2;
			}
		}
		// A reset or a set whose level is not known leaves the register known only where it would change nothing.
		if (reset === 2 && value !== each.resetTo) {
			return 2;
		}
		if (set === 2 && value !== 1) {
			return 2;
		}
		return value;
	}
}
