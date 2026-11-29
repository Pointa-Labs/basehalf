/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The suites of the smoke, in the order the whole smoke runs them, and what each
// covers (README.md in this folder). Their steps are in suites.mts. This module
// imports nothing, so that scripts/basehalf-smoke.mts can read it without
// starting a run.

export const SUITE_LIST = [
	{ name: 'workbench', description: 'The window at startup, the surfaces BaseHalf hides, the Agent Area, Source Control, and Settings.' },
	{ name: 'canvas', description: 'The canvas: creating, editing Notes, renaming, cards that follow renames, connections, badges, selection, zoom, snapping, and the covers of PDFs and books.' },
	{ name: 'cardDetail', description: 'Card Detail and its projections: the rich Markdown editor, source, media, PDF, and books; the editors of a video, an image, and a sound; back and forward from it.' },
	{ name: 'navigation', description: 'Quick Text Search, the Explorer, back and forward between folders and cards, what happens to the files of the workspace, and the settings of the workbench that the surfaces of BaseHalf follow.' },
	{ name: 'worlds', description: 'Worlds: the world view of Card Detail, the face a click records for agents, a rewritten file built again where it is seen, and a world of two files, whose view and card follow the file of the part and show the objects that share space; and a world changed by hand, with the panel of numbers, the arrows that move an object, Delete, and undo, and with a size it shares with another file, changed in that file; and a hinged case whose lid is moved in a preview that writes nothing, with what the check of the joint found on its slider, a section, and a hidden object; and a conveyor whose board runs its firmware in the view, its start button pressed in 3D, its belt moving the parcel to the end switch, and its lamp lit, with no file changed; and a printer whose firmware heats its hot end, whose temperature rises in the panel, and prints a square of two layers, drawn as it grows and kept after Stop.' },
	{ name: 'boards', description: 'Boards: a window without a board loads no engine; the card of a board shows its picture, follows its file, and marks a board that is not right; a world that names a board has it on its card; the cards of a board and of a world follow the file they share their sizes with; and the board view records the part and the net a click meets, turns the board over, and lists what is not right with a ring at its place; a board with a microcontroller runs its firmware in its view, and a board with logic of its own runs with no microcontroller.' },
	{ name: 'video', description: 'Generation cards of images, videos, and sounds: drafts, the panel, the voice menu, generations against the local test provider, Providers, the starter template, and Sequence.' }
];
