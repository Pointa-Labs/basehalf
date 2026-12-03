/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { applyBaseHalfWorldMatrix } from '../../common/basehalfWorldJoints.js';
import { baseHalfWorldAxisDirection, baseHalfWorldLookAxes, baseHalfWorldOpeningDirection, baseHalfWorldPointInView, fitBaseHalfWorldLook, IBaseHalfWorldLook, IBaseHalfWorldViewPoint } from '../../common/basehalfWorldLook.js';
import {
	BASEHALF_WORLD_ARROW,
	BASEHALF_WORLD_ARROW_HEAD,
	BASEHALF_WORLD_AXES,
	BASEHALF_WORLD_RING,
	BASEHALF_WORLD_SQUARE,
	BaseHalfWorldAxis,
	baseHalfWorldHandle,
	BaseHalfWorldHandleChange,
	BaseHalfWorldHandleDrag,
	baseHalfWorldHandleMatrix,
	baseHalfWorldHandlePartAt,
	formatBaseHalfWorldHandleChange,
	IBaseHalfWorldHandlePart,
	IBaseHalfWorldHandleSquare,
	isBaseHalfWorldHandleChangeNothing,
	snapBaseHalfWorldMove,
	snapBaseHalfWorldTurn
} from '../../common/basehalfWorldHandle.js';

const near = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);
const nearAll = (actual: readonly number[], expected: readonly number[], tolerance = 1e-9) => actual.forEach((value, index) => near(value, expected[index], tolerance));

/** Whether a place of the view is in a figure with corners, on whichever side of it they go around. */
const isInside = (at: IBaseHalfWorldViewPoint, corners: readonly IBaseHalfWorldViewPoint[]) => {
	const sides = corners.map((corner, index) => {
		const next = corners[(index + 1) % corners.length];
		return (next.x - corner.x) * (at.y - corner.y) - (next.y - corner.y) * (at.x - corner.x);
	});
	return sides.every(side => side > 0) || sides.every(side => side < 0);
};

suite('BaseHalf: moving and turning an object of a world by its handle', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const size = { width: 800, height: 600 };
	const box = boxMesh([-50, -35, 0], [50, 35, 30]);
	/** The look a world opens with, and the same with nothing larger for being near. */
	const opening = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
	const parallel = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size, size.width, true)!;
	/** From the front, level: `y` points away from the eye, four pixels are a millimetre, and there is no near and far. */
	const front: IBaseHalfWorldLook = { ...baseHalfWorldAxisDirection({ axis: 1, sign: -1 }), center: [0, 0, 0], scale: 4, focal: Infinity };
	const looks: readonly IBaseHalfWorldLook[] = [opening, parallel, { ...opening, turn: 1.1, tilt: -0.4 }, { ...parallel, turn: 1.1, tilt: -0.4, scale: 9.5 }];
	const origin: BaseHalfWorldVec3 = [20, -10, 12];

	const along = (axis: number, distance: number, from: BaseHalfWorldVec3 = origin): BaseHalfWorldVec3 => [from[0] + (axis === 0 ? distance : 0), from[1] + (axis === 1 ? distance : 0), from[2] + (axis === 2 ? distance : 0)];
	const inView = (look: IBaseHalfWorldLook, point: BaseHalfWorldVec3) => {
		const place = baseHalfWorldPointInView(look, size, point);
		assert.ok(place, `${point} is not before the eye`);
		return place;
	};
	const handleOf = (look: IBaseHalfWorldLook, at = origin) => {
		const handle = baseHalfWorldHandle(look, size, at);
		assert.ok(handle);
		return handle;
	};
	const cornersOf = (square: IBaseHalfWorldHandleSquare) => square.corners.map(corner => `${Math.round(corner.x)},${Math.round(corner.y)}`).sort();
	const middleOf = (square: IBaseHalfWorldHandleSquare): IBaseHalfWorldViewPoint => ({ x: square.corners.reduce((sum, corner) => sum + corner.x, 0) / 4, y: square.corners.reduce((sum, corner) => sum + corner.y, 0) / 4 });
	const others = (axis: BaseHalfWorldAxis): readonly [BaseHalfWorldAxis, BaseHalfWorldAxis] => axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1];
	/** What a drag did that went from one place to another, by the places between. */
	const drag = (part: IBaseHalfWorldHandlePart, look: IBaseHalfWorldLook, places: readonly IBaseHalfWorldViewPoint[], free = true): BaseHalfWorldHandleChange => {
		const dragged = new BaseHalfWorldHandleDrag(part, origin, look, size, places[0]);
		let change: BaseHalfWorldHandleChange | undefined;
		for (const place of places.slice(1)) {
			change = dragged.to(look, size, place, free);
		}
		return change!;
	};

	test('the handle is as large at every zoom, and lies along the axes as the eye sees them where it stands', () => {
		for (const look of looks) {
			for (const scale of [0.5, 4, 60]) {
				// Zoomed about the middle of the handle, which stays where it is.
				const zoomed = { ...look, scale, center: [0, 1, 2].map(axis => origin[axis] + (look.center[axis] - origin[axis]) * look.scale / scale) as [number, number, number] };
				const handle = handleOf(zoomed), first = handleOf(look);
				near(handle.middle.x, first.middle.x, 1e-6);
				near(handle.middle.y, first.middle.y, 1e-6);
				assert.deepStrictEqual(handle.arrows.map(arrow => arrow.axis), first.arrows.map(arrow => arrow.axis));
				handle.arrows.forEach((arrow, index) => nearAll([arrow.to.x, arrow.to.y, arrow.from.x, arrow.from.y], [first.arrows[index].to.x, first.arrows[index].to.y, first.arrows[index].from.x, first.arrows[index].from.y], 1e-6));
			}
			const handle = handleOf(look);
			for (const arrow of handle.arrows) {
				// The arrow points where its axis goes in the view, from the place the handle stands at.
				const there = inView(look, along(arrow.axis, 1e-4));
				const way = { x: there.x - handle.middle.x, y: there.y - handle.middle.y };
				const arrowWay = { x: arrow.to.x - handle.middle.x, y: arrow.to.y - handle.middle.y };
				near(way.x * arrowWay.y - way.y * arrowWay.x, 0, 1e-3);
				assert.ok(way.x * arrowWay.x + way.y * arrowWay.y > 0);
				// A millimetre of the axis here is that many pixels, and the arrow is as long as as many pixels of the handle would be.
				near(Math.hypot(arrowWay.x, arrowWay.y), Math.hypot(way.x, way.y) / 1e-4 / inView(look, origin).scale * BASEHALF_WORLD_ARROW.to, 0.05);
				near(Math.hypot(arrow.from.x - handle.middle.x, arrow.from.y - handle.middle.y) / Math.hypot(arrowWay.x, arrowWay.y), BASEHALF_WORLD_ARROW.from / BASEHALF_WORLD_ARROW.to);
				// The head is as wide in the view whichever way the arrow points.
				near(Math.hypot(arrow.head[0].x - arrow.head[1].x, arrow.head[0].y - arrow.head[1].y), BASEHALF_WORLD_ARROW_HEAD.halfWidth * 2, 1e-6);
			}
		}
	});

	test('an axis that points at the eye has no arrow, a plane that is seen from its side no square, and a ring that faces the eye is whole', () => {
		const handle = handleOf(front, [0, 0, 0]);
		assert.deepStrictEqual(handle.arrows.map(arrow => arrow.axis), [0, 2]);
		assert.deepStrictEqual(handle.squares.map(square => square.axis), [1]);
		// From the front: x to the right and z up, with the numbers of the handle.
		const [x, z] = handle.arrows;
		nearAll([x.from.x, x.from.y, x.to.x, x.to.y], [400 + 60, 300, 400 + 96, 300], 1e-9);
		nearAll([z.from.x, z.from.y, z.to.x, z.to.y], [400, 300 - 60, 400, 300 - 96], 1e-9);
		assert.deepStrictEqual(cornersOf(handle.squares[0]), ['410,270', '410,290', '430,270', '430,290']);
		assert.deepStrictEqual([BASEHALF_WORLD_SQUARE.from, BASEHALF_WORLD_SQUARE.to, BASEHALF_WORLD_RING], [10, 30, 52]);
		// The ring about y is a whole circle; those about x and z are lines of the half before the eye.
		const rings = handle.rings.map(ring => ring.points);
		assert.ok(rings[1].every(point => Math.abs(Math.hypot(point.x - 400, point.y - 300) - BASEHALF_WORLD_RING) < 1e-9));
		near(rings[1][0].x, rings[1][rings[1].length - 1].x, 1e-9);
		near(rings[1][0].y, rings[1][rings[1].length - 1].y, 1e-9);
		assert.ok(rings[0].every(point => Math.abs(point.x - 400) < 1e-9 && Math.abs(point.y - 300) <= BASEHALF_WORLD_RING + 1e-9));
		assert.ok(rings[2].every(point => Math.abs(point.y - 300) < 1e-9));
		// In the opening look every ring is the half of it that is nearer to the eye.
		const eye = opening;
		for (const ring of handleOf(eye).rings) {
			assert.ok(Math.hypot(ring.points[0].x - ring.points[ring.points.length - 1].x, ring.points[0].y - ring.points[ring.points.length - 1].y) > BASEHALF_WORLD_RING);
		}
	});

	test('a handle that is not before the eye is none', () => {
		const behind = handleOf(opening);
		assert.ok(behind);
		const eye: BaseHalfWorldVec3 = [200, -400, 400];
		assert.strictEqual(baseHalfWorldHandle(opening, size, [eye[0] * 5, eye[1] * 5, eye[2] * 5]), undefined);
	});

	test('a square lies on the side of the middle that is nearer to the eye, where no ring runs over it, and stays on the side it is said to', () => {
		// From every side a person may look: the squares lie where the axes of their plane point towards the eye, and no drawn ring comes into one.
		for (let turn = -3; turn <= 3; turn += 0.37) {
			for (const tilt of [-1.4, -0.9, -0.35, 0.1, 0.5, 1, 1.45]) {
				for (const focal of [Infinity, opening.focal]) {
					const look: IBaseHalfWorldLook = { ...opening, turn, tilt, focal, center: origin };
					const handle = handleOf(look);
					for (const square of handle.squares) {
						const [first, second] = others(square.axis);
						// The far corner is nearer to the eye than the middle of the handle is: the sides it goes along are those of the eye.
						const toEye = baseHalfWorldLookAxes(look).toEye;
						assert.deepStrictEqual([handle.sides[first], handle.sides[second]], [first, second].map(axis => toEye[axis] < 0 ? -1 : 1));
						for (const ring of handle.rings) {
							const within = ring.points.filter(point => isInside(point, square.corners));
							assert.deepStrictEqual(within, [], `the ring about ${ring.axis} runs over the square across ${square.axis} at turn ${turn} and tilt ${tilt}`);
						}
					}
				}
			}
		}
		// From the right and the back as from the front: the other side of the view, or the same side that was said.
		const back: IBaseHalfWorldLook = { ...front, ...baseHalfWorldAxisDirection({ axis: 1, sign: 1 }), turn: Math.PI / 2 + 0.2 };
		assert.deepStrictEqual(handleOf(back, [0, 0, 0]).sides, [-1, 1, 1]);
		assert.deepStrictEqual(baseHalfWorldHandle(back, size, [0, 0, 0], [1, 1, 1])!.sides, [1, 1, 1]);
		const said = baseHalfWorldHandle(front, size, [0, 0, 0], [-1, 1, 1])!;
		assert.deepStrictEqual(cornersOf(said.squares[0]), ['370,270', '370,290', '390,270', '390,290']);
	});

	test('a press takes what is drawn under it, or the nearest arrow or ring within its reach, and nothing elsewhere', () => {
		for (const look of looks) {
			const handle = handleOf(look);
			const { x, y } = handle.middle;
			for (const arrow of handle.arrows) {
				const way = { x: arrow.to.x - x, y: arrow.to.y - y };
				const length = Math.hypot(way.x, way.y);
				const tip = (beside: number, share = 0.97) => ({ x: x + way.x * share - way.y / length * beside, y: y + way.y * share + way.x / length * beside });
				assert.deepStrictEqual(baseHalfWorldHandlePartAt(handle, tip(0)), { kind: 'arrow', axis: arrow.axis });
				assert.deepStrictEqual(baseHalfWorldHandlePartAt(handle, tip(6)), { kind: 'arrow', axis: arrow.axis });
				// Beside its reach and beyond its point is no arrow.
				assert.strictEqual(baseHalfWorldHandlePartAt(handle, tip(0, 1.4)), undefined);
			}
			for (const square of handle.squares) {
				assert.deepStrictEqual(baseHalfWorldHandlePartAt(handle, middleOf(square)), { kind: 'square', axis: square.axis });
			}
			for (const ring of handle.rings) {
				const at = ring.points[Math.round(ring.points.length * 0.3)];
				const taken = baseHalfWorldHandlePartAt(handle, at);
				// Where two parts cross, the nearer one is taken: on the ring's own line that is the ring, or one that passes there.
				assert.ok(taken && taken.kind !== 'square', JSON.stringify(taken));
			}
			// The middle of the box itself is the object's: a click there selects a face.
			assert.strictEqual(baseHalfWorldHandlePartAt(handle, handle.middle), undefined);
			assert.strictEqual(baseHalfWorldHandlePartAt(handle, { x: 5, y: 5 }), undefined);
		}
		const flat = handleOf(front, [0, 0, 0]);
		assert.deepStrictEqual(baseHalfWorldHandlePartAt(flat, { x: 400 + 20, y: 300 - 20 }), { kind: 'square', axis: 1 });
		// The ring passes the far corner of the square by 10 pixels: the corner is the square's, and beyond it the ring is.
		assert.deepStrictEqual(baseHalfWorldHandlePartAt(flat, { x: 400 + 29.9, y: 300 - 29.9 }), { kind: 'square', axis: 1 });
		assert.deepStrictEqual(baseHalfWorldHandlePartAt(flat, { x: 400 + 33, y: 300 - 33 }), { kind: 'ring', axis: 1 });
		assert.strictEqual(baseHalfWorldHandlePartAt(flat, { x: 400 + 30.2, y: 300 - 30.2 }), undefined);
		assert.strictEqual(baseHalfWorldHandlePartAt(flat, { x: 400 + 50, y: 300 - 50 }), undefined);
		// An arrow that points away from the eye is drawn over the square it is seen through: on its line it is taken, and beside it the square is.
		const steep = handleOf({ turn: Math.PI / 4, tilt: -1.1, center: [0, 0, 0], scale: 4, focal: Infinity }, [0, 0, 0]);
		const arrow = steep.arrows.find(each => each.axis === 2)!, square = steep.squares.find(each => each.axis === 2)!;
		const beside = (pixels: number) => ({ x: arrow.from.x + pixels, y: arrow.from.y });
		assert.deepStrictEqual([0, 4, 6, 12].map(pixels => isInside(beside(pixels), square.corners)), [true, true, true, false]);
		assert.deepStrictEqual([0, 4, 6, 8, 12].map(pixels => baseHalfWorldHandlePartAt(steep, beside(pixels))?.kind), ['arrow', 'arrow', 'square', 'square', undefined]);
	});

	test('a drag of an arrow moves by the place of its axis the pointer is nearest to, however near and far it is', () => {
		for (const look of looks) {
			for (const { axis } of handleOf(look).arrows) {
				const part: IBaseHalfWorldHandlePart = { kind: 'arrow', axis };
				const pressed = inView(look, along(axis, 3));
				for (const distance of [12, -9.5, 40]) {
					// A pointer that follows the point of the axis it was pressed on moves the object as far as that point goes.
					const there = inView(look, along(axis, 3 + distance));
					const change = drag(part, look, [pressed, there]);
					near(change.move![axis], distance, 2e-6);
					assert.deepStrictEqual(BASEHALF_WORLD_AXES.filter(other => other !== axis).map(other => change.move![other]), [0, 0]);
					// A movement across the arrow moves nothing more.
					const middle = inView(look, origin), step = { x: there.x - middle.x, y: there.y - middle.y };
					const length = Math.hypot(step.x, step.y);
					near(drag(part, look, [pressed, { x: there.x - step.y / length * 50, y: there.y + step.x / length * 50 }]).move![axis], distance, 1e-5);
				}
			}
		}
		// From the front: 48 pixels to the right are 12 mm along x, and 48 up are 12 mm along z.
		assert.deepStrictEqual(drag({ kind: 'arrow', axis: 0 }, front, [{ x: 500, y: 250 }, { x: 548, y: 250 }], false), { move: [12, 0, 0] });
		assert.deepStrictEqual(drag({ kind: 'arrow', axis: 2 }, front, [{ x: 500, y: 250 }, { x: 500, y: 202 }], false), { move: [0, 0, 12] });
		// Along an axis that points at the eye nothing moves, however far the pointer goes.
		assert.deepStrictEqual(drag({ kind: 'arrow', axis: 1 }, front, [{ x: 500, y: 250 }, { x: 900, y: 20 }], false), { move: [0, 0, 0] });
	});

	test('a pointer that goes past the end of an axis, at the horizon, moves a finite way', () => {
		// The axis x goes away from the eye to its end in the view; the pointer goes on past it.
		const look: IBaseHalfWorldLook = { turn: Math.PI * 0.8, tilt: 0.2, center: [0, 0, 0], scale: 2, focal: 800 };
		const part: IBaseHalfWorldHandlePart = { kind: 'arrow', axis: 0 };
		const pressed = inView(look, along(0, 3)), far = inView(look, along(0, 50000));
		const beyond = { x: far.x + (far.x - pressed.x) * 3, y: far.y + (far.y - pressed.y) * 3 };
		const moved = drag(part, look, [pressed, beyond]).move![0];
		assert.ok(Number.isFinite(moved) && moved > 0, String(moved));
	});

	test('a drag of a square moves in its plane with the place that was pressed under the pointer', () => {
		for (const look of looks) {
			for (const { axis } of handleOf(look).squares) {
				const part: IBaseHalfWorldHandlePart = { kind: 'square', axis };
				const [first, second] = others(axis);
				const place = (a: number, b: number): BaseHalfWorldVec3 => along(second, b, along(first, a));
				const change = drag(part, look, [inView(look, place(2, 3)), inView(look, place(40, -20)), inView(look, place(14.5, -8))]);
				near(change.move![first], 12.5, 2e-6);
				near(change.move![second], -11, 2e-6);
				assert.strictEqual(change.move![axis], 0);
			}
		}
		// The plane's horizon gives no place: what the drag did last stays.
		const low: IBaseHalfWorldLook = { turn: -Math.PI / 2, tilt: 0.3, center: [0, 0, 0], scale: 2, focal: 800 };
		const on = (a: number, b: number) => inView(low, along(1, b, along(0, a)));
		const dragged = new BaseHalfWorldHandleDrag({ kind: 'square', axis: 2 }, origin, low, size, on(0, 0));
		const last = dragged.to(low, size, on(5, 7), false);
		assert.deepStrictEqual(last, { move: [5, 7, 0] });
		assert.deepStrictEqual(dragged.to(low, size, { x: 400, y: -500 }, false), last);
	});

	test('a drag of a ring turns by the angle the pointer goes around in its plane, and counts whole turns', () => {
		for (const look of looks) {
			for (const axis of BASEHALF_WORLD_AXES) {
				const part: IBaseHalfWorldHandlePart = { kind: 'ring', axis };
				const [first, second] = others(axis);
				const place = (degrees: number, radius = 15) => inView(look, along(second, radius * Math.sin(degrees * Math.PI / 180), along(first, radius * Math.cos(degrees * Math.PI / 180))));
				near(drag(part, look, [place(20), place(50), place(95)]).turn!.degrees, 75, 1e-6);
				near(drag(part, look, [place(20), place(-30), place(-95)]).turn!.degrees, -115, 1e-6);
				// The way around counts, and not the radius the pointer goes at.
				const round = [20, 110, 200, 290, 380, 470].map((degrees, index) => place(degrees, 8 + index));
				near(drag(part, look, round).turn!.degrees, 450, 1e-6);
				// By steps of 15 degrees without the zoom key.
				assert.deepStrictEqual(drag(part, look, [place(20), place(50), place(95)], false), { turn: { axis, degrees: 75 } });
				assert.deepStrictEqual(drag(part, look, [place(20), place(50), place(88)], false), { turn: { axis, degrees: 75 } });
			}
		}
	});

	test('a ring that is seen from its side turns by the way along it', () => {
		// From the front the ring about z is a line from the left to the right, whose nearest place goes to the right as z turns on.
		const turned = (dx: number, dy = 0) => drag({ kind: 'ring', axis: 2 }, front, [{ x: 410, y: 300 }, { x: 410 + dx, y: 300 + dy }]).turn!.degrees;
		near(turned(BASEHALF_WORLD_RING * Math.PI / 2), 90, 0.1);
		near(turned(-BASEHALF_WORLD_RING * Math.PI / 4, 70), -45, 0.1);
		// More than half a turn in one step is no smaller turn the other way.
		near(turned(BASEHALF_WORLD_RING * Math.PI * 1.5), 270, 0.1);
	});

	test('moves are whole tenths and turns whole steps of 15 degrees, and any amount and tenths while the zoom key is held', () => {
		assert.deepStrictEqual([12.04, 11.96, 0.04, -0.04, -0.26, 3.25001].map(distance => snapBaseHalfWorldMove(distance, false)), [12, 12, 0, 0, -0.3, 3.3]);
		assert.deepStrictEqual([12.04, 0.04, -0.2600004, 0.00000004].map(distance => snapBaseHalfWorldMove(distance, true)), [12.04, 0.04, -0.26, 0]);
		assert.deepStrictEqual([7, 8, -22, 367, -0.2].map(degrees => snapBaseHalfWorldTurn(degrees, false)), [0, 15, -15, 360, 0]);
		assert.deepStrictEqual([7.04, 8.06, -22.349].map(degrees => snapBaseHalfWorldTurn(degrees, true)), [7, 8.1, -22.3]);
		// No distance is a zero with a sign.
		assert.ok(Object.is(snapBaseHalfWorldMove(-0.01, false), 0) && Object.is(snapBaseHalfWorldTurn(-1, false), 0));
	});

	test('what a drag did is written beside the handle, and a drag that ends where it began did nothing', () => {
		assert.deepStrictEqual([
			formatBaseHalfWorldHandleChange({ kind: 'arrow', axis: 0 }, { move: [12, 0, 0] }),
			formatBaseHalfWorldHandleChange({ kind: 'arrow', axis: 2 }, { move: [0, 0, -0.30000000000000004] }),
			formatBaseHalfWorldHandleChange({ kind: 'square', axis: 2 }, { move: [12, -3.25, 0] }),
			formatBaseHalfWorldHandleChange({ kind: 'square', axis: 0 }, { move: [0, 4, 0] }),
			formatBaseHalfWorldHandleChange({ kind: 'ring', axis: 1 }, { turn: { axis: 1, degrees: -45 } })
		], ['12 mm', '-0.3 mm', '12, -3.25 mm', '4, 0 mm', '-45°']);
		assert.deepStrictEqual([{ move: [0, 0, 0] }, { move: [0, 0.1, 0] }, { turn: { axis: 0, degrees: 0 } }, { turn: { axis: 0, degrees: 360 } }, { turn: { axis: 0, degrees: 15 } }].map(change => isBaseHalfWorldHandleChangeNothing(change as BaseHalfWorldHandleChange)), [true, false, true, true, false]);
	});

	test('a turn leaves the middle of the handle where it is, and quarter turns are exact', () => {
		for (const axis of BASEHALF_WORLD_AXES) {
			const [first, second] = others(axis);
			for (const degrees of [15, -45, 90, 180, 270, -90, 360]) {
				const matrix = baseHalfWorldHandleMatrix({ turn: { axis, degrees } }, origin);
				nearAll(applyBaseHalfWorldMatrix(matrix, origin), origin, 1e-12);
				// A point along the first axis goes towards the second.
				const turned = applyBaseHalfWorldMatrix(matrix, along(first, 10));
				nearAll([turned[first] - origin[first], turned[second] - origin[second], turned[axis] - origin[axis]], [10 * Math.cos(degrees * Math.PI / 180), 10 * Math.sin(degrees * Math.PI / 180), 0], 1e-12);
			}
			const quarter = baseHalfWorldHandleMatrix({ turn: { axis, degrees: 90 } }, [0, 0, 0]);
			assert.ok(quarter.every(value => value === 0 || value === 1 || value === -1));
		}
		assert.deepStrictEqual(applyBaseHalfWorldMatrix(baseHalfWorldHandleMatrix({ move: [1, 2, 3] }, origin), [10, 20, 30]), [11, 22, 33]);
	});
});
