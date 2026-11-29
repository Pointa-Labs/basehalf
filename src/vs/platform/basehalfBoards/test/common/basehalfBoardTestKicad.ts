/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * KiCad footprint files written by hand for the tests (docs/specs/boards.md,
 * "Footprints from KiCad files"), in KiCad's format as KiCad 5, 8, 9, and 10
 * write it. None is taken from KiCad's library or a maker's, and none is the
 * land pattern of a part that is sold: the sizes are made up so that each
 * shape and each rule of the reader is met.
 */

/**
 * A socket of twelve pads on the top in a row, four shield pads with slots,
 * and two holes without copper, as KiCad 8 writes a footprint file: rounded
 * pads, `(hide yes)`, strokes, and `(fill none)`.
 */
export const KICAD8_SOCKET = `(footprint "test_socket"
	(version 20240108)
	(generator "pcbnew")
	(generator_version "8.0")
	(layer "F.Cu")
	(descr "A socket written by hand for the tests")
	(tags "test socket")
	(property "Reference" "REF**"
		(at 0 -5.8 0)
		(layer "F.SilkS")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Value" "test_socket"
		(at 0 5.2 0)
		(layer "F.Fab")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000002")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Footprint" ""
		(at 0 0 0)
		(unlocked yes)
		(layer "F.Fab")
		(hide yes)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000003")
		(effects
			(font
				(size 1.27 1.27)
				(thickness 0.15)
			)
		)
	)
	(attr smd)
	(fp_line
		(start -4.5 3.9)
		(end 4.5 3.9)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000004")
	)
	(fp_line
		(start -4.5 -0.2)
		(end -4.5 3.9)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000005")
	)
	(fp_line
		(start 4.5 -0.2)
		(end 4.5 3.9)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000006")
	)
	(fp_rect
		(start -5.3 -4.8)
		(end 5.3 4.2)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill none)
		(layer "F.CrtYd")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000007")
	)
	(fp_line
		(start -4.4 -3.8)
		(end 4.4 -3.8)
		(stroke
			(width 0.1)
			(type solid)
		)
		(layer "F.Fab")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000008")
	)
	(fp_text user "\${REFERENCE}"
		(at 0 0 0)
		(layer "F.Fab")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000009")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(pad "A1" smd roundrect
		(at -3.2 -3.6)
		(size 0.6 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(roundrect_rratio 0.25)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000010")
	)
	(pad "A4" smd roundrect
		(at -2.4 -3.6)
		(size 0.6 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(roundrect_rratio 0.25)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000011")
	)
	(pad "B8" smd rect
		(at -1.75 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000012")
	)
	(pad "A5" smd rect
		(at -1.25 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000013")
	)
	(pad "B7" smd rect
		(at -0.75 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000014")
	)
	(pad "A6" smd rect
		(at -0.25 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000015")
	)
	(pad "A7" smd rect
		(at 0.25 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000016")
	)
	(pad "B6" smd rect
		(at 0.75 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000017")
	)
	(pad "A8" smd rect
		(at 1.25 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000018")
	)
	(pad "B5" smd rect
		(at 1.75 -3.6)
		(size 0.3 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000019")
	)
	(pad "B4" smd roundrect
		(at 2.4 -3.6)
		(size 0.6 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(roundrect_rratio 0.25)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000020")
	)
	(pad "B1" smd roundrect
		(at 3.2 -3.6)
		(size 0.6 1.2)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(roundrect_rratio 0.25)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000021")
	)
	(pad "" np_thru_hole circle
		(at -2.9 -2.4)
		(size 0.65 0.65)
		(drill 0.65)
		(layers "*.Cu" "*.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000022")
	)
	(pad "" np_thru_hole circle
		(at 2.9 -2.4)
		(size 0.65 0.65)
		(drill 0.65)
		(layers "*.Cu" "*.Mask")
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000023")
	)
	(pad "S1" thru_hole oval
		(at -4.3 -2.9)
		(size 1 2.1)
		(drill oval 0.6 1.7)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000024")
	)
	(pad "S1" thru_hole oval
		(at 4.3 -2.9)
		(size 1 2.1)
		(drill oval 0.6 1.7)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000025")
	)
	(pad "S1" thru_hole oval
		(at -4.3 1.3)
		(size 1 1.6)
		(drill oval 0.6 1.2)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000026")
	)
	(pad "S1" thru_hole oval
		(at 4.3 1.3)
		(size 1 1.6)
		(drill oval 0.6 1.2)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "6a6f5a10-1111-4c7e-9a10-000000000027")
	)
	(model "\${KICAD8_3DMODEL_DIR}/test_socket.wrl"
		(offset
			(xyz 0 0 0)
		)
		(scale
			(xyz 1 1 1)
		)
		(rotate
			(xyz 0 0 0)
		)
	)
)
`;

/**
 * A part of three pads with holes that are slots, one of them turned by a
 * quarter, as KiCad 9 writes a footprint file: `(fill no)`, an arc printed
 * beside the part, a courtyard that is a polygon, and `(embedded_fonts no)`.
 */
export const KICAD9_SLOTTED = `(footprint "test_slotted"
	(version 20241229)
	(generator "pcbnew")
	(generator_version "9.0")
	(layer "F.Cu")
	(property "Reference" "REF**"
		(at 3 -3.5 0)
		(layer "F.SilkS")
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Value" "test_slotted"
		(at 3 8 0)
		(layer "F.Fab")
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000002")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Datasheet" ""
		(at 0 0 0)
		(layer "F.Fab")
		(hide yes)
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000003")
		(effects
			(font
				(size 1.27 1.27)
				(thickness 0.15)
			)
		)
	)
	(attr through_hole)
	(fp_arc
		(start -1.6 -2.2)
		(mid 3 -3.1)
		(end 7.6 -2.2)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000004")
	)
	(fp_line
		(start -1.6 2.4)
		(end -1.6 6.6)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000005")
	)
	(fp_poly
		(pts
			(xy -2 -3.4) (xy 8 -3.4) (xy 8 7.2) (xy -2 7.2)
		)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill no)
		(layer "F.CrtYd")
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000006")
	)
	(pad "1" thru_hole rect
		(at 0 0)
		(size 2.4 3.6)
		(drill oval 1 2.6)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000007")
	)
	(pad "2" thru_hole oval
		(at 6 0)
		(size 2.4 3.6)
		(drill oval 1 2.6)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000008")
	)
	(pad "3" thru_hole roundrect
		(at 3 4.7 90)
		(size 2.4 3.6)
		(drill oval 1 2.6)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers yes)
		(keep_end_layers yes)
		(roundrect_rratio 0.25)
		(uuid "7b7f6b20-2222-4d8e-8b20-000000000009")
	)
	(embedded_fonts no)
)
`;

/**
 * A part with a pad that is a polygon, a pad that is a trapezoid, a pad with
 * cut corners, a large pad without paste with windows of paste of its own,
 * and a pad turned by 30 degrees, as KiCad 10 writes a footprint file.
 */
export const KICAD10_SHAPES = `(footprint "test_shapes"
	(version 20260206)
	(generator "pcbnew")
	(generator_version "10.0")
	(layer "F.Cu")
	(property "Reference" "REF**"
		(at 0 -4 0)
		(layer "F.SilkS")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Value" "test_shapes"
		(at 0 4 0)
		(layer "F.Fab")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000002")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(property "Description" ""
		(at 0 0 0)
		(layer "F.Fab")
		(hide yes)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000003")
		(effects
			(font
				(size 1.27 1.27)
				(thickness 0.15)
			)
		)
	)
	(attr smd)
	(duplicate_pad_numbers_are_jumpers no)
	(fp_poly
		(pts
			(xy -3 -2.6) (xy 3 -2.6) (xy 3 -1.8) (xy -3 -1.8)
		)
		(stroke
			(width 0)
			(type solid)
		)
		(fill yes)
		(layer "F.SilkS")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000004")
	)
	(fp_circle
		(center -3.6 -2.9)
		(end -3.4 -2.9)
		(stroke
			(width 0.12)
			(type solid)
		)
		(fill no)
		(layer "F.SilkS")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000005")
	)
	(fp_line
		(start -4 -3.2)
		(end 4 -3.2)
		(stroke
			(width 0.05)
			(type solid)
		)
		(layer "F.CrtYd")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000006")
	)
	(fp_line
		(start 4 -3.2)
		(end 4 3.2)
		(stroke
			(width 0.05)
			(type solid)
		)
		(layer "F.CrtYd")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000007")
	)
	(fp_line
		(start -4 3.2)
		(end 4 3.2)
		(stroke
			(width 0.05)
			(type solid)
		)
		(layer "F.CrtYd")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000008")
	)
	(fp_line
		(start -4 -3.2)
		(end -4 3.2)
		(stroke
			(width 0.05)
			(type solid)
		)
		(layer "F.CrtYd")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000009")
	)
	(pad "1" smd custom
		(at -2.5 -1)
		(size 0.3 0.3)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(options
			(clearance outline)
			(anchor rect)
		)
		(primitives
			(gr_poly
				(pts
					(xy -0.5 -0.5) (xy 0.8 -0.5) (xy 0.8 0.1) (xy 0.2 0.1) (xy 0.2 0.6) (xy -0.5 0.6)
				)
				(width 0)
				(fill yes)
			)
		)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000010")
	)
	(pad "2" smd trapezoid
		(at -2.5 1.5)
		(size 1.2 0.8)
		(rect_delta 0 0.3)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000011")
	)
	(pad "3" smd roundrect
		(at 2.5 1.5)
		(size 1.2 0.8)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(roundrect_rratio 0)
		(chamfer_ratio 0.25)
		(chamfer top_left)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000012")
	)
	(pad "4" smd roundrect
		(at 2.5 -1 30)
		(size 1 0.5)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(roundrect_rratio 0.2)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000013")
	)
	(pad "EP" smd rect
		(at 0 0)
		(size 2 2)
		(layers "F.Cu" "F.Mask")
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000014")
	)
	(pad "" smd roundrect
		(at -0.5 -0.5)
		(size 0.8 0.8)
		(layers "F.Paste")
		(roundrect_rratio 0.25)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000015")
	)
	(pad "" smd roundrect
		(at 0.5 0.5)
		(size 0.8 0.8)
		(layers "F.Paste")
		(roundrect_rratio 0.25)
		(uuid "8c8f7c30-3333-4e9f-9c30-000000000016")
	)
	(embedded_fonts no)
)
`;

/**
 * A part as KiCad 5 writes a footprint file: `module`, names without
 * quotes, `(width)`, a bare `hide`, and an arc as its centre, the point it
 * starts at, and an angle.
 */
export const KICAD5_MODULE = [
	'(module test_legacy (layer F.Cu) (tedit 5B307E4C)',
	'  (descr "A part written by hand for the tests, as KiCad 5 writes one")',
	'  (attr smd)',
	'  (fp_text reference REF** (at 0 -1.6) (layer F.SilkS)',
	'    (effects (font (size 1 1) (thickness 0.15)))',
	'  )',
	'  (fp_text value test_legacy (at 0 1.6) (layer F.Fab) hide',
	'    (effects (font (size 1 1) (thickness 0.15)))',
	'  )',
	'  (fp_arc (start 0 0) (end 1.2 0) (angle 90) (layer F.SilkS) (width 0.12))',
	'  (fp_line (start -1.5 -0.9) (end 1.5 -0.9) (layer F.CrtYd) (width 0.05))',
	'  (fp_line (start 1.5 -0.9) (end 1.5 0.9) (layer F.CrtYd) (width 0.05))',
	'  (fp_line (start 1.5 0.9) (end -1.5 0.9) (layer F.CrtYd) (width 0.05))',
	'  (fp_line (start -1.5 0.9) (end -1.5 -0.9) (layer F.CrtYd) (width 0.05))',
	'  (pad 1 smd roundrect (at -0.8 0) (size 0.9 1.1) (layers F.Cu F.Paste F.Mask) (roundrect_rratio 0.25))',
	'  (pad 2 smd roundrect (at 0.8 0) (size 0.9 1.1) (layers F.Cu F.Paste F.Mask) (roundrect_rratio 0.25))',
	'  (model ${KISYS3DMOD}/test_legacy.wrl',
	'    (at (xyz 0 0 0))',
	'    (scale (xyz 1 1 1))',
	'    (rotate (xyz 0 0 0))',
	'  )',
	')',
	''
].join('\n');

/**
 * One small part written as KiCad 8, 9, and 10 write it, and as KiCad 5
 * did: each is read to the same footprint.
 */
export const KICAD_ONE_PART_IN_EACH_VERSION: Readonly<Record<string, string>> = {
	kicad5: [
		'(module test_one (layer F.Cu) (tedit 5B307E4C)',
		'  (fp_text reference REF** (at 0 -1.5) (layer F.SilkS) (effects (font (size 1 1) (thickness 0.15))))',
		'  (fp_line (start -1 -0.8) (end 1 -0.8) (layer F.SilkS) (width 0.12))',
		'  (fp_line (start -1.4 -1) (end 1.4 -1) (layer F.CrtYd) (width 0.05))',
		'  (fp_line (start 1.4 -1) (end 1.4 1) (layer F.CrtYd) (width 0.05))',
		'  (fp_line (start 1.4 1) (end -1.4 1) (layer F.CrtYd) (width 0.05))',
		'  (fp_line (start -1.4 1) (end -1.4 -1) (layer F.CrtYd) (width 0.05))',
		'  (pad 1 smd roundrect (at -0.75 0) (size 0.8 0.9) (layers F.Cu F.Paste F.Mask) (roundrect_rratio 0.25))',
		'  (pad 2 thru_hole circle (at 0.75 0) (size 0.9 0.9) (drill 0.5) (layers *.Cu *.Mask))',
		')',
		''
	].join('\n'),
	kicad8: `(footprint "test_one"
	(version 20240108)
	(generator "pcbnew")
	(generator_version "8.0")
	(layer "F.Cu")
	(property "Reference" "REF**"
		(at 0 -1.5 0)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(attr through_hole)
	(fp_line
		(start -1 -0.8)
		(end 1 -0.8)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000002")
	)
	(fp_rect
		(start -1.4 -1)
		(end 1.4 1)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill none)
		(layer "F.CrtYd")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000003")
	)
	(pad "1" smd roundrect
		(at -0.75 0)
		(size 0.8 0.9)
		(layers "F.Cu" "F.Paste" "F.Mask")
		(roundrect_rratio 0.25)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000004")
	)
	(pad "2" thru_hole circle
		(at 0.75 0)
		(size 0.9 0.9)
		(drill 0.5)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000005")
	)
)
`,
	kicad9: `(footprint "test_one"
	(version 20241229)
	(generator "pcbnew")
	(generator_version "9.0")
	(layer "F.Cu")
	(property "Reference" "REF**"
		(at 0 -1.5 0)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(attr through_hole)
	(fp_line
		(start -1 -0.8)
		(end 1 -0.8)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000002")
	)
	(fp_rect
		(start -1.4 -1)
		(end 1.4 1)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill no)
		(layer "F.CrtYd")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000003")
	)
	(pad "1" smd roundrect
		(at -0.75 0)
		(size 0.8 0.9)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(roundrect_rratio 0.25)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000004")
	)
	(pad "2" thru_hole circle
		(at 0.75 0)
		(size 0.9 0.9)
		(drill 0.5)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000005")
	)
	(embedded_fonts no)
)
`,
	kicad10: `(footprint "test_one"
	(version 20260206)
	(generator "pcbnew")
	(generator_version "10.0")
	(layer "F.Cu")
	(property "Reference" "REF**"
		(at 0 -1.5 0)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000001")
		(effects
			(font
				(size 1 1)
				(thickness 0.15)
			)
		)
	)
	(attr through_hole)
	(duplicate_pad_numbers_are_jumpers no)
	(fp_line
		(start -1 -0.8)
		(end 1 -0.8)
		(stroke
			(width 0.12)
			(type solid)
		)
		(layer "F.SilkS")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000002")
	)
	(fp_rect
		(start -1.4 -1)
		(end 1.4 1)
		(stroke
			(width 0.05)
			(type solid)
		)
		(fill no)
		(layer "F.CrtYd")
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000003")
	)
	(pad "1" smd roundrect
		(at -0.75 0)
		(size 0.8 0.9)
		(layers "F.Cu" "F.Mask" "F.Paste")
		(roundrect_rratio 0.25)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000004")
	)
	(pad "2" thru_hole circle
		(at 0.75 0)
		(size 0.9 0.9)
		(drill 0.5)
		(layers "*.Cu" "*.Mask")
		(remove_unused_layers no)
		(uuid "9d9f8d40-4444-4fa0-8d40-000000000005")
	)
	(embedded_fonts no)
)
`
};

/** A small footprint file with one thing in it that a board of this version does not hold, by what the error says of it. */
function withPad(pad: string, more = ''): string {
	return `(footprint "test_refused"
	(version 20240108)
	(generator "pcbnew")
	(layer "F.Cu")
	(pad "1" smd rect
		(at 0 0)
		(size 1 1)
		(layers "F.Cu" "F.Paste" "F.Mask")
	)
${pad}${more}
)
`;
}

/** Footprint files that are refused, each with the words of its error and the line it names. */
export const KICAD_REFUSED: readonly { readonly text: string; readonly words: string; readonly line: number }[] = [
	{ text: withPad('\t(pad "2" thru_hole circle (at 2 0) (size 1.6 1.6) (drill 0.8 (offset 0.2 0)) (layers "*.Cu" "*.Mask"))'), words: 'the pad "2" has its hole away from the middle of its copper', line: 10 },
	{ text: withPad('\t(pad "2" smd rect (at 2 0) (size 1 1) (layers "B.Cu" "B.Paste" "B.Mask"))'), words: 'the pad "2" has its copper on the other side of its part', line: 10 },
	{ text: withPad('\t(pad "2" smd rect (at 2 0) (size 1 1) (layers "In1.Cu"))'), words: 'the pad "2" has copper on inner layers', line: 10 },
	{ text: withPad('\t(pad "2" smd rect (at 2 0) (size 1 1) (layers "F.Cu" "B.Cu"))'), words: 'the pad "2" has copper on both sides and no hole', line: 10 },
	{ text: withPad('\t(pad "2" thru_hole circle (at 2 0) (size 1.6 1.6) (drill 0.8) (layers "F.Cu" "F.Mask"))'), words: 'the pad "2" has a hole and copper on one side alone', line: 10 },
	{ text: withPad('\t(pad "2" thru_hole circle (at 2 0) (size 1.6 1.6) (drill 1.6) (layers "*.Cu" "*.Mask"))'), words: 'the pad "2" has a hole no smaller than its copper', line: 10 },
	{ text: withPad('\t(pad "" np_thru_hole circle (at 2 0) (size 2 2) (drill 1) (layers "*.Cu" "*.Mask"))'), words: 'a pad without a number is a hole without plating with copper around it', line: 10 },
	{ text: withPad('\t(pad "" np_thru_hole oval (at 2 0) (size 1 2) (drill oval 1 2) (layers "*.Cu" "*.Mask"))'), words: 'a pad without a number is a hole without copper that is a slot', line: 10 },
	{ text: withPad('\t(pad "2" thru_hole circle (at 2 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu" "*.Mask") (remove_unused_layers yes) (keep_end_layers no))'), words: '"remove_unused_layers" without "keep_end_layers"', line: 10 },
	{ text: withPad('\t(pad "2" smd roundrect (at 2 0) (size 1 1) (layers "F.Cu") (roundrect_rratio 0.2) (chamfer_ratio 0.2) (chamfer top_left))'), words: 'the pad "2" has corners that are cut and corners that are rounded together', line: 10 },
	{ text: withPad('\t(pad "2" thru_hole trapezoid (at 2 0) (size 1.6 1.6) (rect_delta 0.2 0) (drill 0.8) (layers "*.Cu" "*.Mask"))'), words: 'the pad "2" has a hole and the shape of a trapezoid', line: 10 },
	{ text: withPad('\t(pad "2" smd custom (at 2 0) (size 0.4 0.4) (layers "F.Cu")\n\t\t(options (clearance outline) (anchor rect))\n\t\t(primitives (gr_poly (pts (xy -1 -1) (xy 1 -1) (xy 1 1) (xy -1 1)) (width 0.2) (fill yes))))'), words: 'the pad "2" is a shape drawn with lines 0.2 mm wide', line: 12 },
	{ text: withPad('\t(pad "2" smd custom (at 2 0) (size 0.4 0.4) (layers "F.Cu")\n\t\t(options (clearance outline) (anchor rect))\n\t\t(primitives (gr_poly (pts (xy -1 -1) (xy 1 -1) (xy 1 1)) (width 0) (fill yes)) (gr_circle (center 0 0) (end 0.5 0) (width 0) (fill yes))))'), words: 'the pad "2" is made of 2 shapes', line: 12 },
	{ text: withPad('\t(pad "2" smd custom (at 2 0) (size 0.4 0.4) (layers "F.Cu")\n\t\t(options (clearance outline) (anchor rect))\n\t\t(primitives (gr_poly (pts (xy 1 1) (xy 2 1) (xy 2 2) (xy 1 2)) (width 0) (fill yes))))'), words: 'the pad "2" is a shape that does not hold its anchor', line: 12 },
	{ text: withPad('\t(pad "2" thru_hole circle (at 2 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu" "*.Mask") (backdrill (size 1) (layers "F.Cu")))'), words: 'the pad "2" is a hole that is drilled again from one side', line: 10 },
	{ text: withPad('\t(pad "2" smd rect (at 2 0) (size 1 1) (layers "F.Cu") (sparkle yes))'), words: 'the pad "2" holds "sparkle", which this reader does not know', line: 10 },
	{ text: withPad('\t(pad "1/2" smd rect (at 2 0) (size 1 1) (layers "F.Cu"))'), words: 'the pad numbered "1/2" has a number that a pin of a board file cannot name', line: 10 },
	{ text: withPad('\t(fp_poly (pts (xy 0 0) (xy 1 0) (xy 1 1)) (stroke (width 0) (type solid)) (fill yes) (layer "F.Cu"))'), words: 'a "fp_poly" on the copper layer F.Cu, which is copper that is no pad', line: 10 },
	{ text: withPad('\t(fp_line (start 0 0) (end 1 0) (stroke (width 0.1) (type solid)) (layer "Edge.Cuts"))'), words: 'a "fp_line" on Edge.Cuts, which cuts a piece out of the board', line: 10 },
	{ text: withPad('\t(fp_text user "X" (at 0 2) (layer "F.Cu") (effects (font (size 1 1) (thickness 0.15))))'), words: 'text on the copper layer F.Cu', line: 10 },
	{ text: withPad('\t(zone (net 0) (net_name "") (layers "F.Cu") (hatch edge 0.5) (connect_pads (clearance 0)) (min_thickness 0.25)\n\t\t(keepout (tracks not_allowed) (vias not_allowed) (pads allowed) (copperpour not_allowed) (footprints allowed))\n\t\t(polygon (pts (xy -1 -1) (xy 1 -1) (xy 1 1) (xy -1 1))))'), words: 'an area that keeps copper out', line: 10 },
	{ text: withPad('\t(net_tie_pad_groups "1, 2")'), words: 'a net tie', line: 10 },
	{ text: withPad('\t(sparkle yes)'), words: 'the footprint holds "sparkle", which this reader does not know', line: 10 },
	{ text: '(footprint "test_empty"\n\t(layer "F.Cu")\n\t(pad "" smd rect (at 0 0) (size 1 1) (layers "F.Paste"))\n)\n', words: 'the footprint has no pad with copper', line: 1 },
	{ text: '(footprint "test_open"\n\t(layer "F.Cu")\n\t(pad "1" smd rect (at 0 0) (size 1 1) (layers "F.Cu")\n)\n', words: 'it is not a KiCad footprint file: a parenthesis is not closed', line: 1 },
	{ text: '(symbol "test_symbol")\n', words: 'it is no KiCad footprint: its list begins with "symbol"', line: 1 }
];

/** A footprint file with a clearance of its own, which a board holds against its rules. */
export const KICAD_OWN_CLEARANCE = withPad('\t(pad "2" smd rect (at 2 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask") (clearance 0.4))');
