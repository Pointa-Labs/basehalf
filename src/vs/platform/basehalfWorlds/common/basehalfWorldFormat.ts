/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A world as its file gives it, after reading: every number worked out, every
 * default filled in (docs/specs/worlds.md, "The world file"). This module
 * imports nothing, so that every side of the engine can read it.
 */

/** The end of a world file's name, in lower case. */
export const BASEHALF_WORLD_FILE_SUFFIX = '.world.json';

/** The version of the format this BaseHalf reads and writes. */
export const BASEHALF_WORLD_FORMAT_VERSION = 1;

/** Whether a file of this name is a world file. */
export function isBaseHalfWorldFileName(name: string): boolean {
	return name.length > BASEHALF_WORLD_FILE_SUFFIX.length && name.toLowerCase().endsWith(BASEHALF_WORLD_FILE_SUFFIX);
}

/**
 * The end of a board file's name, in lower case. An object of a world may be
 * a board (docs/specs/worlds.md, "A board in a world"), so the reader of a
 * world file knows the name; what a board file holds is docs/specs/boards.md.
 */
export const BASEHALF_WORLD_BOARD_FILE_SUFFIX = '.board.json';

/** Whether a file of this name is a board file. */
export function isBaseHalfWorldBoardFileName(name: string): boolean {
	return name.length > BASEHALF_WORLD_BOARD_FILE_SUFFIX.length && name.toLowerCase().endsWith(BASEHALF_WORLD_BOARD_FILE_SUFFIX);
}

/** The colour of a board whose object gives none: the green of a board. */
export const BASEHALF_WORLD_BOARD_COLOR = '#1f6f43';

/** The colour of a fastener whose object gives none: the grey of steel (docs/specs/worlds.md, "Fasteners"). */
export const BASEHALF_WORLD_FASTENER_COLOR = '#8a8f96';

export type BaseHalfWorldVec2 = readonly [number, number];
export type BaseHalfWorldVec3 = readonly [number, number, number];

/** How the solid of a step joins the body: united with it, taken out of it, or what both hold. */
export type BaseHalfWorldMode = 'add' | 'cut' | 'keep';

/** A plane a profile is drawn in: where its origin lies, and its two directions, of length 1 and square to each other. */
export interface IBaseHalfWorldPlane {
	readonly origin: BaseHalfWorldVec3;
	readonly u: BaseHalfWorldVec3;
	readonly v: BaseHalfWorldVec3;
	/** `u × v`. */
	readonly normal: BaseHalfWorldVec3;
}

/**
 * A plane that is the plane of a flat face of the body, where the body's steps
 * before have put it. Its normal is the direction out of the body there.
 */
export interface IBaseHalfWorldPlaneOn {
	/** The name of the face. */
	readonly face: string;
	/** The profile's first direction, or nothing for `x`, and `y` where the face looks along `x`. */
	readonly right: BaseHalfWorldVec3 | undefined;
}

export type BaseHalfWorldProfile =
	| { readonly kind: 'rect'; readonly size: BaseHalfWorldVec2; readonly center: BaseHalfWorldVec2; readonly round: number }
	| { readonly kind: 'circle'; readonly radius: number; readonly center: BaseHalfWorldVec2 }
	| { readonly kind: 'slot'; readonly length: number; readonly width: number; readonly center: BaseHalfWorldVec2 }
	| { readonly kind: 'polygon'; readonly points: readonly BaseHalfWorldVec2[]; readonly round: number }
	/** Lines and arcs from `start` on: each piece goes to `to`, straight, or as the arc of a circle through `through`. */
	| { readonly kind: 'path'; readonly start: BaseHalfWorldVec2; readonly pieces: readonly { readonly through: BaseHalfWorldVec2 | undefined; readonly to: BaseHalfWorldVec2 }[] };

/** One choice of edges of a body. */
export type BaseHalfWorldEdgeChoice =
	| { readonly kind: 'between'; readonly a: string; readonly b: string }
	| { readonly kind: 'around'; readonly face: string }
	| { readonly kind: 'along'; readonly direction: BaseHalfWorldVec3; readonly of: string | undefined }
	| { readonly kind: 'near'; readonly point: BaseHalfWorldVec3 };

interface IStepBase {
	/** The step's name, unique in its object. */
	readonly name: string;
	/** The line of the file the step starts on, counted from 1. */
	readonly line: number;
	/** Where the step is in the file, such as `objects[0].steps[3]`. */
	readonly path: string;
}

/** Where the same solid is made again: as a mirror shows it, turned about a line, and then moved. */
export interface IBaseHalfWorldCopy {
	/** The mirrors, each the plane through `at` across one of the axes `x`, `y`, `z` (0, 1, 2), or nothing. */
	readonly mirror?: { readonly at: BaseHalfWorldVec3; readonly axes: readonly (0 | 1 | 2)[] };
	/** The turn, about the line through `at` along `axis` (of length 1) by `angle` degrees, or nothing. */
	readonly turn: { readonly at: BaseHalfWorldVec3; readonly axis: BaseHalfWorldVec3; readonly angle: number } | undefined;
	readonly move: BaseHalfWorldVec3;
}

/** The most copies one step makes. */
export const BASEHALF_WORLD_COPIES_MOST = 400;

interface IMakerBase extends IStepBase {
	readonly mode: BaseHalfWorldMode;
	/** Where the same solid is made again, each copy from where the step makes the first. */
	readonly copies: readonly IBaseHalfWorldCopy[];
	/**
	 * The colour of the faces the step makes, `#rrggbb`, where they are not the
	 * object's own colour. No file writes it: the steps that are made of a
	 * board give its parts a colour of their own, so that they are told from
	 * the board they stand on.
	 */
	readonly color?: string;
}

export interface IBaseHalfWorldBoxStep extends IMakerBase { readonly do: 'box'; readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 }
export interface IBaseHalfWorldCylinderStep extends IMakerBase { readonly do: 'cylinder'; readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3; readonly radius: number }
export interface IBaseHalfWorldConeStep extends IMakerBase { readonly do: 'cone'; readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3; readonly radius: BaseHalfWorldVec2 }
export interface IBaseHalfWorldSphereStep extends IMakerBase { readonly do: 'sphere'; readonly center: BaseHalfWorldVec3; readonly radius: number }
export interface IBaseHalfWorldTorusStep extends IMakerBase { readonly do: 'torus'; readonly center: BaseHalfWorldVec3; readonly axis: BaseHalfWorldVec3; readonly radius: number; readonly tube: number }
export interface IBaseHalfWorldExtrudeStep extends IMakerBase { readonly do: 'extrude'; readonly plane: IBaseHalfWorldPlane; readonly on: IBaseHalfWorldPlaneOn | undefined; readonly profile: BaseHalfWorldProfile; readonly span: BaseHalfWorldVec2 }
export interface IBaseHalfWorldRevolveStep extends IMakerBase { readonly do: 'revolve'; readonly plane: IBaseHalfWorldPlane; readonly on: IBaseHalfWorldPlaneOn | undefined; readonly profile: BaseHalfWorldProfile; readonly axis: 'u' | 'v'; readonly angle: number }
export interface IBaseHalfWorldFilletStep extends IStepBase { readonly do: 'fillet'; readonly edges: readonly BaseHalfWorldEdgeChoice[]; readonly radius: number }
export interface IBaseHalfWorldChamferStep extends IStepBase { readonly do: 'chamfer'; readonly edges: readonly BaseHalfWorldEdgeChoice[]; readonly distance: number }
export interface IBaseHalfWorldShellStep extends IStepBase { readonly do: 'shell'; readonly wall: number; readonly open: readonly string[] }

/** A step that makes a solid and joins it to the body. */
/**
 * A round hole from `from`, on the body's surface, to `to`, with a cone at its
 * mouth for a countersunk head (`sink`: the radius at the mouth and the angle
 * between the cone's sides) or a wider flat-bottomed bore (`counterbore`), or
 * neither. Its mode is `cut`.
 */
export interface IBaseHalfWorldHoleStep extends IMakerBase {
	readonly do: 'hole';
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
	readonly radius: number;
	/** Whether the hole goes on through whatever is beyond `to`. */
	readonly through: boolean;
	readonly sink: { readonly radius: number; readonly angle: number } | undefined;
	readonly counterbore: { readonly radius: number; readonly depth: number } | undefined;
	/** What goes in the hole, where the file says it in place of the sizes, which are then the table's. */
	readonly named?: IBaseHalfWorldHoleNamed;
}

/**
 * A thread as a file names it (docs/specs/worlds.md, "Holes by what goes in
 * them"): a metric one of the coarse pitch, or one of the unified inch
 * series of ASME B1.1, its size and its threads an inch (D214).
 */
export type BaseHalfWorldThread = 'M1.6' | 'M2' | 'M2.5' | 'M3' | 'M4' | 'M5' | 'M6' | 'M8' | '#2-56' | '#4-40' | '#6-32' | '#8-32' | '#10-24' | '#10-32' | '1/4-20' | '1/4-28';

/** The head a counterbore or a sink is made for by its standard: a metric screw's by its ISO standard, an inch screw's of ASME B18.3 by its name (D214). */
export type BaseHalfWorldHead = 'ISO 4762' | 'ISO 10642' | 'socket head' | 'flat head';

/** What goes in a hole that is made by it: a screw that passes, a thread that is cut, a screw that forms its thread, an insert. */
export type BaseHalfWorldHoleKind = 'clearance' | 'tap' | 'pilot' | 'insert';

/** The series of a clearance hole of ISO 273. */
export type BaseHalfWorldClearanceSeries = 'fine' | 'medium' | 'coarse';

/** A hole made by what goes in it, as its file says it. */
export interface IBaseHalfWorldHoleNamed {
	readonly kind: BaseHalfWorldHoleKind;
	readonly thread: BaseHalfWorldThread;
	/** Of a clearance hole: its series. */
	readonly series?: BaseHalfWorldClearanceSeries;
	/** Of the hole of an insert: the insert's length. */
	readonly length?: number;
	/** Of a clearance hole: the head its mouth is made for, by its standard. */
	readonly head?: BaseHalfWorldHead;
}

/**
 * A fastener by its standard (docs/specs/worlds.md, "Fasteners"): its `name`
 * as the file writes it, with the length as a number would be written, or
 * of an inch fastener as a length in inches is (D214); its `length` in
 * millimetres.
 */
export type BaseHalfWorldFastener =
	| { readonly kind: 'ISO 4762' | 'ISO 10642' | 'socket head' | 'flat head' | 'standoff'; readonly name: string; readonly thread: BaseHalfWorldThread; readonly length: number }
	| { readonly kind: 'ISO 4032' | 'ISO 7089' | 'hex nut' | 'washer'; readonly name: string; readonly thread: BaseHalfWorldThread; readonly length?: undefined };

/**
 * A gear by its standard (docs/specs/worlds.md, "Gears", D198): a spur gear
 * of its module, its teeth, its width, and its bore, or a rack of its module,
 * its teeth, its width, and its height from its back to its pitch line, in
 * millimetres, with the basic rack of ISO 53 at 20 degrees.
 */
export type BaseHalfWorldGear =
	| { readonly kind: 'spur'; readonly module: number; readonly teeth: number; readonly width: number; readonly bore: number }
	| { readonly kind: 'rack'; readonly module: number; readonly teeth: number; readonly width: number; readonly height: number };

/** How far before `from` the solid that a hole takes out begins, so that no face of it lies in the face the hole starts on. */
export const BASEHALF_WORLD_HOLE_REACH = 0.01;

/** The colour of the parts on a board that is an object of a world, where the board has the object's colour. */
export const BASEHALF_WORLD_BOARD_PART_COLOR = '#2b2f36';

export type BaseHalfWorldMakerStep =
	| IBaseHalfWorldBoxStep | IBaseHalfWorldCylinderStep | IBaseHalfWorldConeStep | IBaseHalfWorldSphereStep
	| IBaseHalfWorldTorusStep | IBaseHalfWorldExtrudeStep | IBaseHalfWorldRevolveStep | IBaseHalfWorldHoleStep;

/** A step that changes the body. */
export type BaseHalfWorldChangeStep = IBaseHalfWorldFilletStep | IBaseHalfWorldChamferStep | IBaseHalfWorldShellStep;

export type BaseHalfWorldStep = BaseHalfWorldMakerStep | BaseHalfWorldChangeStep;

/** The operations of a step, as `do` names them. */
export const BASEHALF_WORLD_MAKERS: readonly BaseHalfWorldMakerStep['do'][] = ['box', 'cylinder', 'cone', 'sphere', 'torus', 'extrude', 'revolve', 'hole'];
export const BASEHALF_WORLD_CHANGES: readonly BaseHalfWorldChangeStep['do'][] = ['fillet', 'chamfer', 'shell'];

export function isBaseHalfWorldMaker(step: BaseHalfWorldStep): step is BaseHalfWorldMakerStep {
	return (BASEHALF_WORLD_MAKERS as readonly string[]).includes(step.do);
}

export interface IBaseHalfWorldObject {
	/** The object's name, unique in its file. */
	readonly name: string;
	readonly line: number;
	readonly path: string;
	/** `#rrggbb` in lower case, or nothing for the colour BaseHalf gives it. */
	readonly color: string | undefined;
	/** What a cubic centimetre of the object weighs, in grams, where the file says it. */
	readonly density?: number;
	/** The point the body is moved to after it is turned. */
	readonly at: BaseHalfWorldVec3;
	/** Degrees about the fixed axes x, then y, then z, about the origin. */
	readonly rotate: BaseHalfWorldVec3;
	/** The turns about a line that follow `rotate` and `at`, in order: the hinges the object swings on. */
	readonly turns: readonly IBaseHalfWorldTurn[];
	/** The steps that make the body; none for an object that is taken from another file or that is a board. */
	readonly steps: readonly BaseHalfWorldStep[];
	/** The object of another world file that this object is, or nothing. */
	readonly source: IBaseHalfWorldSource | undefined;
	/** The board file that this object is, as its path from the folder of the file that names it, with forward slashes; or nothing. */
	readonly board: string | undefined;
	/** The fastener that this object is, by its standard, or nothing. */
	readonly fastener?: BaseHalfWorldFastener;
	/** The gear or the rack that this object is, by its standard, or nothing (D198). */
	readonly gear?: BaseHalfWorldGear;
	/**
	 * Where the object stands as its file writes it, for an object whose `at`,
	 * `rotate`, or `turn` has an expression: what a run works out again at the
	 * joints' values (docs/specs/world-physics.md, "Joints"). Nothing for an
	 * object whose placement is numbers alone.
	 */
	readonly placement?: IBaseHalfWorldWrittenPlacement;
	/** How it moves in a run where its placement does not say it (docs/specs/world-physics.md, "Bodies"): free, or placed. */
	readonly moves?: 'free' | 'placed';
	/** What it weighs, in grams, in place of what its density gives. */
	readonly mass?: number;
	/** The coefficient of friction of its surface at rest: the one coefficient where the file gives one. */
	readonly friction?: number;
	/** Its coefficient while it slides, not above `friction`, where the file gives it apart (D197). */
	readonly sliding?: number;
	/** The share of its speed it keeps along the line of an impact. */
	readonly bounce?: number;
	/** `false` for an object that touches nothing in a run and has no mass there. */
	readonly collides?: false;
	/** The object it hangs from by its joints, where they alone do not say it. */
	readonly on?: string;
	/** A belt: its surface moves along `along`, in its own coordinates, as the joint moves (docs/specs/world-physics.md, "A belt"). */
	readonly surface?: { readonly joint: string; readonly along: BaseHalfWorldVec3 };
	/** How its material gives under a load (docs/specs/world-physics.md, "Rolling resistance", D225): its own figures, as the engine holds no table of materials (D227). */
	readonly elastic?: IBaseHalfWorldElastic;
	/** The part of a board whose body this object is, off the board, as a motor's: it weighs that part's mass in a run (D196). */
	readonly part?: IBaseHalfWorldBoardPart;
}

/** A turn about the line through `at` along `axis` (of length 1) by `angle` degrees. */
export interface IBaseHalfWorldTurn {
	readonly at: BaseHalfWorldVec3;
	readonly axis: BaseHalfWorldVec3;
	readonly angle: number;
}

/** An object of another world file, as an object names it. */
export interface IBaseHalfWorldSource {
	/** The path of the world file from the folder of the file that names it, with forward slashes. */
	readonly file: string;
	/** The name of the object taken, or nothing for the one object of a file that has one. */
	readonly object: string | undefined;
}

export interface IBaseHalfWorld {
	/** The parameters by name: those of the files the file shares sizes with, then its own in the order of the file. */
	readonly parameters: ReadonlyMap<string, number>;
	/** For a file that takes parameters from files it shares sizes with: the file each of those is written in, by the parameter's name. */
	readonly sharedParameters?: ReadonlyMap<string, string>;
	/**
	 * The range of each of the file's own parameters that has one, the lowest
	 * value first: such a parameter is a joint (docs/specs/worlds.md, "The
	 * world file", D181). Nothing while none has.
	 */
	readonly ranges?: ReadonlyMap<string, readonly [number, number]>;
	readonly objects: readonly IBaseHalfWorldObject[];
	/**
	 * What runs the world (docs/specs/world-running.md): the drives that link
	 * the actuators of its boards to its joints, the senses that set the
	 * input parts of its boards from them, the objects that are buttons a
	 * person presses, and the objects that show a board's light. Nothing
	 * while the file has none of them.
	 */
	readonly drives?: readonly IBaseHalfWorldDrive[];
	readonly senses?: readonly IBaseHalfWorldSense[];
	readonly controls?: readonly IBaseHalfWorldControl[];
	/** The points of objects that leave a trail while the world runs (docs/specs/world-running.md, "Trails"). Nothing while the file has none. */
	readonly trails?: readonly IBaseHalfWorldTrail[];
	/** The objects that show a light of a board while the world runs (docs/specs/world-running.md, "Lights"). Nothing while the file has none. */
	readonly lights?: readonly IBaseHalfWorldLight[];
	/** The objects that show how hot a body of a board is while the world runs (docs/specs/world-running.md, "Heats", D189). Nothing while the file has none. */
	readonly heats?: readonly IBaseHalfWorldHeat[];
	/** The faces of objects that show a display of a board while the world runs (docs/specs/world-running.md, "Displays", D207). Nothing while the file has none. */
	readonly displays?: readonly IBaseHalfWorldDisplay[];
	/**
	 * The file's own parameters that are written as expressions, by name, in
	 * the order of the file, each as its text: those a run works out again
	 * when a joint they name changes. Nothing while none is, and none that is
	 * set from outside.
	 */
	readonly expressions?: ReadonlyMap<string, string>;
	/** The pull of gravity in a run, in millimetres per second squared, where the file gives it (docs/specs/world-physics.md, "Units and the step"). */
	readonly gravity?: BaseHalfWorldVec3;
	/** The friction of each joint that has one: newtons of a slide, newton-metres of a hinge (docs/specs/world-physics.md, "Joints"). */
	readonly frictions?: ReadonlyMap<string, number>;
	/** The friction of pairs of objects where they touch, in place of the mean of their two surfaces' (docs/specs/world-physics.md, "Surfaces", D195). Nothing while the file has none. */
	readonly pairs?: readonly IBaseHalfWorldPair[];
	/** The pins that join two objects about a line where their joints do not, as the pin that closes a loop of links (docs/specs/world-physics.md, "Pins", D197). Nothing while the file has none. */
	readonly pins?: readonly IBaseHalfWorldPin[];
	/** The springs between two objects (docs/specs/world-physics.md, "Springs", D197). Nothing while the file has none. */
	readonly springs?: readonly IBaseHalfWorldSpring[];
}

/**
 * How a material gives under a load (docs/specs/world-physics.md, "Rolling
 * resistance", D225): by these two round bodies touch over the width that
 * Hertz's contact gives, and resist rolling on each other.
 */
export interface IBaseHalfWorldElastic {
	/** Young's modulus, in gigapascals: above 0. */
	readonly modulus: number;
	/** Poisson's ratio: above -1 and at most 0.5. */
	readonly poisson: number;
	/** The loss tangent, the share of a cycle's elastic energy that turns to heat over 2 pi: from 0 to 1. */
	readonly loss: number;
}

/** Two objects whose surfaces touch with a friction of their own (docs/specs/world-physics.md, "Surfaces", D195). */
export interface IBaseHalfWorldPair {
	/** The two objects, by name: two of the file's own. */
	readonly objects: readonly [string, string];
	/** The coefficient of friction where they touch at rest, 0 or more: the one coefficient where the file gives one. */
	readonly friction: number;
	/** The coefficient while they slide, not above `friction`, where the file gives it apart (D197). */
	readonly sliding?: number;
}

/**
 * A pin (docs/specs/world-physics.md, "Pins", D197): a hinge that joins two
 * objects about a line, where the joints their placements name do not join
 * them, as the pin that closes a loop of links. It has no parameter: how far
 * it turns follows from the joints of the loop.
 */
export interface IBaseHalfWorldPin {
	/** The two objects, by name: two of the file's own. */
	readonly objects: readonly [string, string];
	/** A point of its line, in the world's millimetres where the objects stand at the start. */
	readonly at: BaseHalfWorldVec3;
	/** The direction of its line, in the world. */
	readonly axis: BaseHalfWorldVec3;
	/** Where it is in the file, such as `pins[0]`. */
	readonly path: string;
}

/**
 * A spring between two objects, by Hooke (docs/specs/world-physics.md,
 * "Springs", D197): what exists, its rate, its free length, and its own
 * damping, never a force to apply.
 */
export interface IBaseHalfWorldSpring {
	/** The two objects it joins, by name: two of the file's own. */
	readonly objects: readonly [string, string];
	/** Its ends on the first object and on the second, in the world's millimetres where the objects stand at the start. */
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
	/** Its rate, in newtons a millimetre. */
	readonly rate: number;
	/** Its free length, in millimetres. */
	readonly length: number;
	/** Its own damping, in newton-seconds a millimetre: 0 unless given. */
	readonly damping: number;
	/** Where it is in the file, such as `springs[0]`. */
	readonly path: string;
}

/** A part of a board the world holds, as a drive, a sense, and a control name it: the board's object and the part's name. */
export interface IBaseHalfWorldBoardPart {
	/** The name of the object of the world that is the board. */
	readonly object: string;
	/** The name of the part in the board file. */
	readonly part: string;
}

/** Where a drive, a sense, or a control is in the file. */
interface IBaseHalfWorldRunEntry {
	readonly line: number;
	/** Such as `drives[0]`. */
	readonly path: string;
}

/**
 * A drive (docs/specs/world-running.md, "Drives"): an actuator of a board
 * turns a joint by `per` of the joint's unit for each turn of its shaft,
 * through the transmission the drive is (docs/specs/world-physics.md,
 * "Actuators").
 */
export interface IBaseHalfWorldDrive extends IBaseHalfWorldRunEntry {
	readonly part: IBaseHalfWorldBoardPart;
	readonly joint: string;
	readonly per: number;
	/**
	 * The thread of a lead screw the drive is, where it is one (D252): its
	 * nut slides on its flanks, so its friction acts between the screw's turn
	 * and the nut's travel (docs/specs/world-physics.md, "A screw's thread").
	 */
	readonly thread?: IBaseHalfWorldDriveThread;
}

/**
 * The thread of a lead screw (D252), by its standard: `size` as written, its
 * pitch, its pitch diameter, and its flank's half angle, and the objects of
 * its screw and of its nut, whose two surfaces slide on each other.
 */
export interface IBaseHalfWorldDriveThread {
	/** As written: `Tr8x2`, a trapezoidal thread of ISO 2904; `M8x1` or `M8`, an ISO metric one; an inch one of ASME B1.1. */
	readonly size: string;
	/** Millimetres: the pitch, the distance from a flank to the next of its kind. */
	readonly pitch: number;
	/** Millimetres: where the thread's ridge and groove are of one width. */
	readonly pitchDiameter: number;
	/** Degrees: half the angle between a ridge's two flanks, 15 of a trapezoidal thread and 30 of a metric or an inch one. */
	readonly flank: number;
	readonly screw: string;
	readonly nut: string;
}

/** What every sense may give of the sensor it is (docs/specs/world-physics.md, "Senses"): the time between two readings, the time a reading takes to come out, its noise, and its bias, each in seconds or in the unit of its reading. */
interface IBaseHalfWorldSenseFigures {
	readonly every?: number;
	readonly delay?: number;
	readonly noise?: number;
	readonly bias?: number;
}

/**
 * A sense (docs/specs/world-running.md, "Senses"): a button closed while a
 * condition of the joints holds, the wiper of a potentiometer where an
 * expression puts it, or an encoder turned by as many cycles as an
 * expression says.
 */
export interface IBaseHalfWorldExpressionSense extends IBaseHalfWorldRunEntry, IBaseHalfWorldSenseFigures {
	readonly part: IBaseHalfWorldBoardPart;
	readonly is: 'closed' | 'wiper' | 'cycles';
	/** The condition or the expression, as the file writes it. */
	readonly text: string;
}

/**
 * A sense of bodies (docs/specs/world-physics.md, "Senses"): a button closed
 * while bodies press on an object, or what an analog sensor of a board reads
 * of an object, an acceleration, a turn rate, a distance, or a force, which
 * its curve turns into the voltage of its output (D195).
 */
export interface IBaseHalfWorldBodySense extends IBaseHalfWorldRunEntry, IBaseHalfWorldSenseFigures {
	readonly part: IBaseHalfWorldBoardPart;
	readonly is: 'touch' | 'accelerometer' | 'gyroscope' | 'distance' | 'force';
	/** The object it reads. */
	readonly object: string;
	/** Of a touch: the objects that press it, or nothing for any; and the force it closes at, in newtons. */
	readonly by?: readonly string[];
	readonly force?: number;
	/** The point of the object it reads at, and the axis it reads along, in the object's own coordinates; a distance's way out. */
	readonly at: BaseHalfWorldVec3;
	readonly axis: BaseHalfWorldVec3;
	/** Of a sensor of several outputs, the output it sets, by its pin's name (D195). */
	readonly output?: string;
	/** Of a sensor chip of three axes, the object's directions of the chip's x, y, and z, where the file gives them (D207). */
	readonly axes?: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3];
	/** Whether the file gave `axis` or `toward`, which a sensor chip refuses (D207). */
	readonly axisGiven?: boolean;
}

export type IBaseHalfWorldSense = IBaseHalfWorldExpressionSense | IBaseHalfWorldBodySense;

/** A control (docs/specs/world-running.md, "Controls"): an object of the world that presses a button of a board while it is held. */
export interface IBaseHalfWorldControl extends IBaseHalfWorldRunEntry {
	readonly object: string;
	readonly part: IBaseHalfWorldBoardPart;
	/** Whether a press turns it over and it stays, as a key or a toggle (D187): its part is pressed from one press to the next. */
	readonly latch?: boolean;
}

/** A number of a world file as it is written: a number, or the text of an expression. */
export type BaseHalfWorldWritten = number | string;

/** Three numbers of a world file as they are written. */
export type BaseHalfWorldWritten3 = readonly [BaseHalfWorldWritten, BaseHalfWorldWritten, BaseHalfWorldWritten];

/**
 * Where an object stands, as its file writes it: its `at`, its `rotate`, and
 * each `turn` about a line, with each number as it is written, so that a run
 * works it out again at the joints' values (docs/specs/world-running.md,
 * "Trails"). An axis written as `"x"` is its direction.
 */
export interface IBaseHalfWorldWrittenPlacement {
	readonly at: BaseHalfWorldWritten3;
	readonly rotate: BaseHalfWorldWritten3;
	readonly turns: readonly { readonly at: BaseHalfWorldWritten3; readonly axis: BaseHalfWorldWritten3; readonly angle: BaseHalfWorldWritten }[];
}

/**
 * A trail (docs/specs/world-running.md, "Trails"): the path that a point of
 * an object leaves while a joint moves forward, or while a condition of the
 * joints holds; with where the object stands as its file writes it, and the
 * object it is made on, if any (D190).
 */
export interface IBaseHalfWorldTrail extends IBaseHalfWorldRunEntry {
	/** Its name of its own, by which the report and the view say it, or nothing where it is named by its object (D190). */
	readonly name?: string;
	readonly object: string;
	/** The point, in the object's own coordinates: those its placement moves. */
	readonly point: BaseHalfWorldVec3;
	/** While what it is made: a joint of the file that moves forward, or a condition of the joints that holds, as the file writes it. */
	readonly while: { readonly is: 'joint'; readonly joint: string } | { readonly is: 'condition'; readonly condition: string };
	readonly placement: IBaseHalfWorldWrittenPlacement;
	/** The object the trail is made on, in whose own coordinates its path is, with where it stands as the file writes it; nothing for a trail in the world's coordinates (D190). */
	readonly on?: { readonly object: string; readonly placement: IBaseHalfWorldWrittenPlacement };
	/** The colour the world view draws it in, `#rrggbb` in lower case, or nothing for its object's (D189). */
	readonly color?: string;
}

/** The name of a trail, by which the report and the view say it: its own, or its object's (D190). */
export function baseHalfWorldTrailName(trail: Pick<IBaseHalfWorldTrail, 'name' | 'object'>): string {
	return trail.name ?? trail.object;
}

/** A light of the world (docs/specs/world-running.md, "Lights"): an object of the world, a lamp, that is lit while a light of a board is. */
export interface IBaseHalfWorldLight extends IBaseHalfWorldRunEntry {
	readonly object: string;
	readonly part: IBaseHalfWorldBoardPart;
}

/** A body of a board the world holds, as `heats` names it: the board's object and the body's name in the board file. */
export interface IBaseHalfWorldBoardBody {
	readonly object: string;
	readonly body: string;
}

/** An object of the world that shows how hot a body of a board is (docs/specs/world-running.md, "Heats", D189): the world view draws it by the body's temperature. */
/**
 * A face of an object that shows a display of a board while the world runs
 * (docs/specs/world-running.md, "Displays", D207): the object, the display by
 * its board and its part, the face by its name, and where given the size of
 * the panel's lit area in millimetres and the direction of its top.
 */
export interface IBaseHalfWorldDisplay extends IBaseHalfWorldRunEntry {
	readonly object: string;
	readonly part: IBaseHalfWorldBoardPart;
	readonly face: string;
	readonly size?: BaseHalfWorldVec2;
	readonly up?: BaseHalfWorldVec3;
}

export interface IBaseHalfWorldHeat extends IBaseHalfWorldRunEntry {
	readonly object: string;
	readonly body: IBaseHalfWorldBoardBody;
}

/** What is wrong with a world file, at one place of it. */
export interface IBaseHalfWorldFileError {
	/** Where in the file, such as `objects[0].steps[3].radius`, or nothing for the file as a whole. */
	readonly path: string;
	/** The line of the file, counted from 1. */
	readonly line: number;
	readonly message: string;
}

/** A world file read: the world, or what is wrong with the file. */
export type BaseHalfWorldReading =
	| { readonly world: IBaseHalfWorld; readonly errors?: undefined }
	| { readonly world?: undefined; readonly errors: readonly IBaseHalfWorldFileError[] };
