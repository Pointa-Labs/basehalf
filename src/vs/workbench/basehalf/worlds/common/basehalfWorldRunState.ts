/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { BASEHALF_BOARD_CHIP_PINS, BaseHalfBoardChipKind } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import { baseHalfBoardRunNames, IBaseHalfBoardRunNames } from '../../../../platform/basehalfBoards/common/basehalfBoardRunNames.js';
import { baseHalfWorldUsedPath } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, baseHalfWorldTrailName } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldColor } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { BaseHalfWorldColor, IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfWorldRunFindingData, IBaseHalfWorldRunNumber } from './basehalfWorldRunData.js';
import { baseHalfWorldStepOfFace, IBaseHalfWorldViewObject } from './basehalfWorldViewState.js';

/**
 * What the world view holds of a run of its world
 * (docs/specs/world-running.md, "A run in the world view"): whether the world
 * can run and with which boards, the words of the run's findings and its
 * numbers, where a light of a board is on the board's body, and what a field
 * of a serial port sends. Told by names, so that it is tested without a
 * window.
 */

/** A board of the world's own file that its run runs, with the files of its run as its text names them. */
export interface IBaseHalfWorldRunnableBoard {
	/** The object of the world that is the board. */
	readonly object: string;
	/** The path of the board file as the world names it, and the path of its address. */
	readonly file: string;
	readonly path: string;
	/** The text of the board file as the view read it; nothing for a file that is not there or cannot be read. */
	readonly text: string | undefined;
	readonly names: IBaseHalfBoardRunNames;
}

/**
 * The boards a world runs, when it can run: its own file holds a board, and
 * it has a drive or one of its boards has a microcontroller or logic of its
 * own; or it has a part that lies loose (`"moves": "free"`), which runs under
 * physics with the boards it holds, or none (D193). A board whose microcontroller names no firmware leaves it able to run:
 * its run says why it cannot begin. `boards` gives the text of each board
 * file by the path of its address, as the view read it; `path` is the path of
 * the world file's address.
 */
export function baseHalfWorldRunnable(world: IBaseHalfWorld | undefined, path: string, boards: ReadonlyMap<string, string> | undefined): readonly IBaseHalfWorldRunnableBoard[] | undefined {
	const held = (world?.objects ?? []).flatMap(object => {
		if (object.board === undefined) {
			return [];
		}
		const address = baseHalfWorldUsedPath(path, object.board);
		const text = boards?.get(address);
		return [{ object: object.name, file: object.board, path: address, text, names: text !== undefined ? baseHalfBoardRunNames(text) : { netlists: [] } }];
	});
	const runs = (world?.drives?.length ?? 0) > 0 || held.some(board => board.names.chip !== undefined || board.names.netlists.length > 0);
	// A world with a part that lies loose runs under physics without a board, as its parts fall and are carried (D193).
	const loose = (world?.objects ?? []).some(object => object.moves === 'free');
	return held.length > 0 && runs ? held : loose ? held : undefined;
}

/** The joints of a world that a drive moves, which a run alone sets while it runs. */
export function baseHalfWorldDrivenJoints(world: IBaseHalfWorld | undefined): ReadonlySet<string> {
	return new Set((world?.drives ?? []).map(drive => drive.joint));
}

/** The controls of a world, by their objects, each with the part of the board it presses as `pcb.SW1`. */
export function baseHalfWorldControls(world: IBaseHalfWorld | undefined): ReadonlyMap<string, string> {
	return new Map((world?.controls ?? []).map(control => [control.object, `${control.part.object}.${control.part.part}`]));
}

/** The objects of a world that show a body of a board, each with the body as `pcb.hotend`: those that `heats` names, in the order of the file (docs/specs/world-running.md, "Heats", D189). */
export function baseHalfWorldHeats(world: IBaseHalfWorld | undefined): ReadonlyMap<string, string> {
	return new Map((world?.heats ?? []).map(heat => [heat.object, `${heat.body.object}.${heat.body.body}`]));
}

/**
 * How far an object that shows a body is drawn toward the colour of heat
 * (docs/specs/world-running.md, "A run in the world view", D189): the share
 * of the way from the air to the body's `most` that its temperature has come,
 * from 0 to 1. Nothing for a body without `most`, which has nothing to be
 * measured against.
 */
export function baseHalfWorldHeatShare(celsius: number, air: number, most: number | undefined): number | undefined {
	if (most === undefined) {
		return undefined;
	}
	if (!(most > air)) {
		return celsius > air ? 1 : 0;
	}
	return Math.min(1, Math.max(0, (celsius - air) / (most - air)));
}

/** The line of an object that shows a body without `most`, which is drawn in its own colour while the world runs. */
export function baseHalfWorldUnmeasuredHeatLine(object: string, body: string): string {
	return localize('basehalf.world.run.noMost', "{0}: {1} has no \"most\", and is not drawn by its heat: give it the most it takes", object, body);
}

/** The line of a trail that has as many points as a trail is drawn with, while the world runs: the run goes on, and its trail is not drawn further. */
export function baseHalfWorldFullTrailLine(name: string, points: number): string {
	return localize('basehalf.world.run.trailFull', "{0}: its trail is drawn to its first {1} points", name, points.toLocaleString('en-US'));
}

/** The colour a trail is drawn in, by its name (docs/specs/world-running.md, "Trails", D189, D190): its `color`, or its object's, or the colour of a body that gives none. */
export function baseHalfWorldTrailColor(world: IBaseHalfWorld, name: string): BaseHalfWorldColor {
	const trail = world.trails?.find(each => baseHalfWorldTrailName(each) === name);
	return baseHalfWorldColor(trail?.color ?? world.objects.find(each => each.name === (trail?.object ?? name))?.color);
}

/**
 * What the line under a port's field says of a file sent to it a line at a
 * time (docs/specs/world-running.md, "A file sent to a port", D190): how many
 * of its lines were sent of how many and, on a line of its own, the text of
 * the line that waits for its answer; that each was answered; or where it was
 * stopped.
 */
export function baseHalfWorldStreamLine(file: string, stream: { readonly sent: number; readonly lines: number; readonly waiting?: { readonly line: number; readonly text: string }; readonly ended?: 'answered' | 'ran out' | 'stopped' }): string {
	if (stream.ended === 'answered') {
		return localize('basehalf.world.run.streamAnswered', "{0}: {1} lines sent, each answered", file, stream.sent);
	}
	if (stream.ended === 'stopped') {
		return localize('basehalf.world.run.streamStopped', "{0}: stopped after {1} of {2} lines", file, stream.sent, stream.lines);
	}
	if (stream.ended === 'ran out' && stream.waiting) {
		return localize('basehalf.world.run.streamRanOut', "{0}: {1} of {2} lines sent\nno answer to: {3}", file, stream.sent, stream.lines, stream.waiting.text);
	}
	return stream.waiting
		? localize('basehalf.world.run.streamWaits', "{0}: {1} of {2} lines sent\nwaiting for ok: {3}", file, stream.sent, stream.lines, stream.waiting.text)
		: localize('basehalf.world.run.streamSent', "{0}: {1} of {2} lines", file, stream.sent, stream.lines);
}

/** The lamps of a world, by the light of a board each shows, as `pcb.D3`: the objects that `lights` names, in the order of the file (docs/specs/world-running.md, "Lights"). */
export function baseHalfWorldLamps(world: IBaseHalfWorld | undefined): ReadonlyMap<string, readonly string[]> {
	const lamps = new Map<string, string[]>();
	for (const light of world?.lights ?? []) {
		const part = `${light.part.object}.${light.part.part}`;
		lamps.set(part, [...lamps.get(part) ?? [], light.object]);
	}
	return lamps;
}

/** A finding of a run as a line of the view's strip: the world's own as the report words it, a board's after the board's object, and the object a click selects. */
export function baseHalfWorldRunFindingLine(finding: IBaseHalfWorldRunFindingData): { readonly text: string; readonly object: string } {
	if (finding.board !== undefined) {
		return { text: `${finding.board}: ${finding.message}`, object: finding.board };
	}
	// The world's own are at an actuator, as `pcb.M1`: its board's object is before the dot.
	const dot = finding.where.indexOf('.');
	return { text: finding.message, object: dot > 0 ? finding.where.slice(0, dot) : finding.where };
}

/** What a number of the run holds, in words, for its row in the panel. */
export function baseHalfWorldRunNumberText(number: IBaseHalfWorldRunNumber): string {
	switch (number.kind) {
		case 'celsius': return localize('basehalf.world.run.celsius', "{0} \u00b0C", number.value.toFixed(1));
		case 'closed':
		case 'touch': return number.value ? localize('basehalf.world.run.closed', "closed") : localize('basehalf.world.run.open', "open");
		case 'wiper': return String(number.value);
		// What an analog sensor reads, in its unit (D195).
		case 'accelerometer': return localize('basehalf.world.run.acceleration', "{0} g", String(number.value));
		case 'gyroscope': return localize('basehalf.world.run.rotation', "{0} \u00b0/s", String(number.value));
		case 'distance': return localize('basehalf.world.run.distance', "{0} mm", String(number.value));
		case 'force': return localize('basehalf.world.run.force', "{0} N", String(number.value));
		case 'cycles': return localize('basehalf.world.run.cycles', "{0} cycles", String(number.value));
		case 'joint': return String(number.value);
		case 'rpm': return localize('basehalf.world.run.rpm', "{0} rpm", number.value.toFixed(1));
	}
}

/** The faces of a light's part on the body of its board, by their places in the body's faces: those whose step is the part. */
export function baseHalfWorldPartFaces(object: IBaseHalfWorldViewObject, part: string): number[] {
	const faces: number[] = [];
	object.faces.forEach((name, index) => {
		if (baseHalfWorldStepOfFace(name) === part) {
			faces.push(index);
		}
	});
	return faces;
}

/** The middle of the box of some faces of a body, and how far its corners reach from it, in the body's millimetres where it was built. */
export function baseHalfWorldFacesBox(mesh: IBaseHalfWorldMesh, faces: readonly number[]): { readonly middle: BaseHalfWorldVec3; readonly reach: number } | undefined {
	const wanted = new Set(faces);
	const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
	for (let triangle = 0; triangle < mesh.triangleFaces.length; triangle++) {
		if (!wanted.has(mesh.triangleFaces[triangle])) {
			continue;
		}
		for (let corner = 0; corner < 3; corner++) {
			const vertex = mesh.triangles[triangle * 3 + corner];
			for (let axis = 0; axis < 3; axis++) {
				const value = mesh.positions[vertex * 3 + axis];
				min[axis] = Math.min(min[axis], value);
				max[axis] = Math.max(max[axis], value);
			}
		}
	}
	if (!(min[0] <= max[0])) {
		return undefined;
	}
	const middle: BaseHalfWorldVec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
	return { middle, reach: Math.hypot(max[0] - middle[0], max[1] - middle[1], max[2] - middle[2]) };
}

/** The line of a board whose lights have no body to be drawn lit on, while the world runs. */
export function baseHalfWorldBodilessLightsLine(board: string, lights: readonly string[]): string {
	return lights.length === 1
		? localize('basehalf.world.run.bodilessLight', "{0}: {1} has no body, and is not drawn lit: give it a height", board, lights[0])
		: localize('basehalf.world.run.bodilessLights', "{0}: {1} have no body, and are not drawn lit: give each a height", board, lights.join(', '));
}

/** The line of an object that is moved by its placement alone while the world runs, since the joints change its steps. */
export function baseHalfWorldPlacedLine(object: string): string {
	return localize('basehalf.world.run.placed', "{0}: drawn as it was built, moved by its place alone while the world runs", object);
}

/** A serial port of a board's microcontroller, as the view shows it: the pin it sends on and the pin its receiver reads, by the chip's own names. */
export interface IBaseHalfWorldSerialPort {
	readonly out: string;
	readonly in: string;
}

/** The serial ports of a chip, in their order: the first is the one its field sends to from the start of the run. */
export function baseHalfWorldSerialPorts(chip: BaseHalfBoardChipKind): readonly IBaseHalfWorldSerialPort[] {
	return BASEHALF_BOARD_CHIP_PINS[chip].serial ?? [];
}

/** What the view says above the text of a serial port of a board: the board's object, the pin it sends on, and its speed once it sent. */
export function baseHalfWorldSerialLabel(board: string, pin: string, baud: number | undefined): string {
	return baud === undefined
		? localize('basehalf.world.run.serialPort', "{0}: {1}", board, pin)
		: localize('basehalf.world.run.serialLabel', "{0}: {1}, {2} baud", board, pin, baud);
}

/** Why a text is not sent: a character whose code is above 255, since each is a byte; nothing for a text that can be sent. */
export function baseHalfWorldSendProblem(text: string): string | undefined {
	const wide = [...text].find(letter => letter.length > 1 || letter.charCodeAt(0) > 0xff);
	return wide === undefined ? undefined : localize('basehalf.world.run.wide', "Each character is sent as one byte, and \"{0}\" has a code above 255.", wide);
}
