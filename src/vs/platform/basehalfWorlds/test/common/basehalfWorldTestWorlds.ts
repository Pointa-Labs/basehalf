/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The measured part of docs/specs/worlds.md as a world file: the lower shell
 * of a small desk device, in nine steps. `wall` and `length` are parameters,
 * so that a test can change one and build again.
 */
export function enclosureWorld(parameters: { readonly wall?: number; readonly length?: number; readonly feet?: number } = {}): string {
	return `{
	"world": 1,
	"parameters": { "wall": ${parameters.wall ?? 2}, "length": ${parameters.length ?? 100}, "post_x": "length/2 - 10" },
	"objects": [
		{
			"name": "shell",
			"color": "#d9dde2",
			"steps": [
				{ "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] },
				{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },
				{ "name": "rim", "do": "fillet", "edges": { "around": "body.-z" }, "radius": 3 },
				{ "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] },
				{ "name": "post", "do": "cylinder", "from": ["post_x", 25, "wall"], "to": ["post_x", 25, 22], "radius": 3.5,
					"copies": [[0, -50, 0], ["-2 * post_x", 0, 0], ["-2 * post_x", -50, 0]] },
				{ "name": "hole", "do": "cylinder", "mode": "cut", "from": ["post_x", 25, 10], "to": ["post_x", 25, 22], "radius": 1.25,
					"copies": [[0, -50, 0], ["-2 * post_x", 0, 0], ["-2 * post_x", -50, 0]] },
				{ "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": ["length/2 - 6", 0, 12], "profile": { "slot": [9, 3.4] }, "span": [0, 12] },
				{ "name": "vent", "do": "cylinder", "mode": "cut", "from": [-15, -41, 15], "to": [-15, -29, 15], "radius": 1.5,
					"copies": [[10, 0, 0], [20, 0, 0], [30, 0, 0]] },
				{ "name": "feet", "do": "fillet", "edges": { "between": ["post.side", "hollow.inside.body.-z"] }, "radius": ${parameters.feet ?? 1} }
			]
		}
	]
}`;
}
