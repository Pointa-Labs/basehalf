/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Bodies as a STEP file (ISO 10303-21, application protocol 214), so that a part made
// in a world can be machined and opened in a CAD program. Each body is written as the
// exact solid the kernel holds: its faces with their loops, edges and vertices, on the
// surfaces and curves that basehalfWorldKernelStepGeometry.cpp writes.
//
// The file says nothing of when it was written, and its entities are numbered in the
// order the kernel lists what they are written from, so the same bodies give the same bytes.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelStep.h"

#include <SmApiQueries.h>
#include <SmApiSurfaces.h>
#include <SmBrep.h>
#include <SmEdge.h>
#include <SmEdgeuse.h>
#include <SmFace.h>
#include <SmFaceuse.h>
#include <SmLoopuse.h>
#include <SmPointClass.h>
#include <SmRegion.h>
#include <SmShell.h>
#include <SmSurface.h>
#include <SmVertex.h>
#include <SmVertexuse.h>

#include <charconv>
#include <climits>
#include <map>
#include <unordered_map>

namespace basehalf
{

int StepText::add(const std::string& entity)
{
	m_lines += '#';
	m_lines += std::to_string(m_next);
	m_lines += '=';
	m_lines += entity;
	m_lines += ";\n";
	return m_next++;
}

std::string real(double value)
{
	if (!std::isfinite(value))
	{
		fail("a number of the body is not finite");
	}
	if (value == 0)
	{
		// Also for the 0 that carries a minus sign.
		return "0.";
	}
	char digits[40];
	const std::to_chars_result written = std::to_chars(digits, digits + sizeof digits, value);
	const std::string text(digits, written.ptr);
	// STEP wants a decimal point in every real, and E before the exponent.
	const size_t exponent = text.find('e');
	std::string mantissa = text.substr(0, exponent);
	if (mantissa.find('.') == std::string::npos)
	{
		mantissa += '.';
	}
	return exponent == std::string::npos ? mantissa : mantissa + 'E' + text.substr(exponent + 1);
}

std::string ref(int entity)
{
	return "#" + std::to_string(entity);
}

std::string refs(const std::vector<int>& entities)
{
	std::string list = "(";
	for (size_t i = 0; i < entities.size(); ++i)
	{
		list += (i ? ",#" : "#") + std::to_string(entities[i]);
	}
	return list + ")";
}

int stepPoint(StepText& text, const Triple& point)
{
	return text.add("CARTESIAN_POINT('',(" + real(point.x) + "," + real(point.y) + "," + real(point.z) + "))");
}

int stepDirection(StepText& text, const Triple& direction)
{
	return text.add("DIRECTION('',(" + real(direction.x) + "," + real(direction.y) + "," + real(direction.z) + "))");
}

int stepFrame(StepText& text, const Triple& origin, const Triple& axis, const Triple& start)
{
	const int at = stepPoint(text, origin);
	const int about = stepDirection(text, axis);
	const int from = stepDirection(text, start);
	return text.add("AXIS2_PLACEMENT_3D(''," + ref(at) + "," + ref(about) + "," + ref(from) + ")");
}

namespace
{

// The file the last bh_step wrote, read through bh_text.
std::string g_text;

// What is written of the bodies of one file. A vertex and an edge are written once
// and named by every loop that uses them, which is what makes the faces one solid.
struct Writing
{
	StepText text;
	StepCounts counts;
	std::unordered_map<const SmVertex*, int> vertices;
	std::unordered_map<const SmEdge*, int> edges;
};

// A text between apostrophes as STEP writes it: an apostrophe and a backslash are
// doubled, and a character outside printable ASCII is written by its number, in the
// \X2\ form for those of four hexadecimal digits and the \X4\ form for the others.
std::string quoted(const std::string& utf8)
{
	static const char* const HEX = "0123456789ABCDEF";
	const auto hex = [](unsigned long value, int digits) {
		std::string text;
		for (int shift = 4 * (digits - 1); shift >= 0; shift -= 4)
		{
			text += HEX[(value >> shift) & 15];
		}
		return text;
	};
	std::string text = "'";
	for (size_t i = 0; i < utf8.size();)
	{
		const unsigned char lead = static_cast<unsigned char>(utf8[i]);
		unsigned long character = lead;
		size_t length = 1;
		if (lead >= 0xF0 && lead < 0xF8)
		{
			character = lead & 0x07;
			length = 4;
		}
		else if (lead >= 0xE0)
		{
			character = lead & 0x0F;
			length = 3;
		}
		else if (lead >= 0xC0)
		{
			character = lead & 0x1F;
			length = 2;
		}
		bool whole = lead < 0x80 || (lead >= 0xC0 && lead < 0xF8 && i + length <= utf8.size());
		for (size_t more = 1; whole && more < length; ++more)
		{
			const unsigned char next = static_cast<unsigned char>(utf8[i + more]);
			whole = (next & 0xC0) == 0x80;
			character = (character << 6) | (next & 0x3F);
		}
		if (!whole)
		{
			// A byte that is no character of the text is written as a question mark.
			character = '?';
			length = 1;
		}
		i += length;
		if (character == '\'')
		{
			text += "''";
		}
		else if (character == '\\')
		{
			text += "\\\\";
		}
		else if (character >= 0x20 && character < 0x7F)
		{
			text += static_cast<char>(character);
		}
		else if (character <= 0xFFFF)
		{
			text += "\\X2\\" + hex(character, 4) + "\\X0\\";
		}
		else
		{
			text += "\\X4\\" + hex(character, 8) + "\\X0\\";
		}
	}
	return text + "'";
}

// The lines of a text; a null text has none.
std::vector<std::string> linesOf(const char* text)
{
	std::vector<std::string> lines;
	if (!text)
	{
		return lines;
	}
	std::string line;
	for (const char* at = text; *at; ++at)
	{
		if (*at == '\n')
		{
			lines.push_back(line);
			line.clear();
		}
		else if (*at != '\r')
		{
			line += *at;
		}
	}
	lines.push_back(line);
	return lines;
}

// A colour written #rrggbb as its three parts between 0 and 1.
Triple colourOf(const std::string& written, int body)
{
	double parts[3] = { 0, 0, 0 };
	bool right = written.size() == 7 && written[0] == '#';
	for (size_t i = 1; right && i < 7; ++i)
	{
		const char digit = written[i];
		const int value = digit >= '0' && digit <= '9' ? digit - '0' : digit >= 'a' && digit <= 'f' ? digit - 'a' + 10 : digit >= 'A' && digit <= 'F' ? digit - 'A' + 10 : -1;
		right = value >= 0;
		parts[(i - 1) / 2] = parts[(i - 1) / 2] * 16 + value;
	}
	if (!right)
	{
		fail("the colour of body " + std::to_string(body) + " is not written as #rrggbb");
	}
	return { parts[0] / 255, parts[1] / 255, parts[2] / 255 };
}

int writeVertex(Writing& writing, const SmVertex* vertex)
{
	const auto found = writing.vertices.find(vertex);
	if (found != writing.vertices.end())
	{
		return found->second;
	}
	const SmPoint3d point = vertex->GetPoint();
	const int entity = writing.text.add("VERTEX_POINT(''," + ref(stepPoint(writing.text, { point.x, point.y, point.z })) + ")");
	writing.vertices.emplace(vertex, entity);
	return entity;
}

int writeEdge(Writing& writing, SmEdge* edge)
{
	const auto found = writing.edges.find(edge);
	if (found != writing.edges.end())
	{
		return found->second;
	}
	const SmVertex* start = edge->GetStartVertex();
	const SmVertex* end = edge->GetEndVertex();
	if (!start || !end)
	{
		fail("an edge of the body has no vertex at one of its ends");
	}
	// The vertices come before the curve, so that the file reads from points to faces.
	const int from = writeVertex(writing, start);
	const int to = writeVertex(writing, end);
	const StepCurve curve = writeCurve(writing.text, edge, writing.counts);
	const int entity = writing.text.add("EDGE_CURVE(''," + ref(from) + "," + ref(to) + "," + ref(curve.entity) + (curve.along ? ",.T.)" : ",.F.)"));
	writing.edges.emplace(edge, entity);
	return entity;
}

// Whether a point is at one of the vertices of a face.
bool atVertex(const SmFace* face, const SmPoint3d& point)
{
	SmTArray<SmVertex*> vertices;
	face->GetVertices(vertices);
	for (ULONG i = 0; i < vertices.GetSize(); ++i)
	{
		const SmPoint3d corner = vertices[i]->GetPoint();
		if (size(Triple{ corner.x - point.x, corner.y - point.y, corner.z - point.z }) < 1e-7)
		{
			return true;
		}
	}
	return false;
}

// A point inside a face, and the direction of the kernel's surface there.
//
// The kernel finds a point inside a face, but for a cone whose tip is where its side
// begins it answers the tip, where the surface has no direction. A point that is at a
// vertex of the face is not taken: the face's own part of its surface is then
// searched, coarsely and then finer, for a point the kernel says is inside the outline.
void insideOf(SmFace* face, SmPoint3d& inside, SmVector3d& natural)
{
	SmSurface* surface = face->GetSurface();
	if (!surface)
	{
		fail("a face of the body has no surface");
	}
	check(SmApiFaceInternalPoint(face, inside), "SmApiFaceInternalPoint");
	if (!atVertex(face, inside))
	{
		SmPoint3d onSurface;
		SmTArray<SmPoint2d> parameters;
		double distance = 0;
		check(SmApiSurfaceClosestPoint(surface, inside, onSurface, parameters, distance), "SmApiSurfaceClosestPoint");
		check(SmApiEvaluateSurfaceNormal(surface, parameters[0], natural), "SmApiEvaluateSurfaceNormal");
		return;
	}
	const SmExtent2d domain = face->GetUVDomain();
	const double u0 = domain.GetMin().x, u1 = domain.GetMax().x, v0 = domain.GetMin().y, v1 = domain.GetMax().y;
	for (int steps = 2; steps <= 32; steps *= 2)
	{
		// Only the places that a coarser search did not try.
		for (int i = 1; i < steps; ++i)
		{
			for (int j = 1; j < steps; ++j)
			{
				if (steps > 2 && i % 2 == 0 && j % 2 == 0)
				{
					continue;
				}
				const SmPoint2d parameter(u0 + (u1 - u0) * i / steps, v0 + (v1 - v0) * j / steps);
				int where = SM_PC_UNKNOWN;
				if (SmApiFaceClassifyUV(face, parameter, where) != SM_SUCCESS || where != SM_PC_FACE)
				{
					continue;
				}
				if (surface->EvaluatePoint(parameter, inside) != SM_SUCCESS || atVertex(face, inside))
				{
					continue;
				}
				check(SmApiEvaluateSurfaceNormal(surface, parameter, natural), "SmApiEvaluateSurfaceNormal");
				return;
			}
		}
	}
	fail("no point was found inside a face of the body");
}

// Writes a face as one of its two sides sees it. The kernel keeps both sides of a
// face, each with the face's loops in the order that goes around the side's own
// direction: the outline first and counter-clockwise, the holes after it and
// clockwise. That is the order STEP wants for the side that looks out of the solid,
// so the loops are written as the side has them and every bound agrees with its loop.
int writeFace(Writing& writing, SmFace* face, SmFaceuse* side)
{
	// A point inside the face, the direction of the kernel's surface there, and with it the side's own.
	SmPoint3d inside;
	SmVector3d natural;
	insideOf(face, inside, natural);
	const double sign = side->GetOrientation() == SM_OT_SAME ? 1 : -1;
	const Triple outward = { sign * natural.x, sign * natural.y, sign * natural.z };

	Triple written;
	const int surfaceEntity = writeSurface(writing.text, face, { inside.x, inside.y, inside.z }, written, writing.counts);
	const double agreement = dot(outward, written);
	if (!(std::fabs(agreement) > 1e-6 * size(outward)))
	{
		fail("a face of the body has no direction at its inner point");
	}

	SmTArray<SmLoopuse*> loops;
	side->GetLoopuses(loops);
	if (loops.GetSize() == 0)
	{
		fail("a face of the body has no outline");
	}
	std::vector<int> bounds;
	for (ULONG i = 0; i < loops.GetSize(); ++i)
	{
		int loop = 0;
		if (loops[i]->IsVertexLoopuse())
		{
			// A loop of one vertex is the tip of a cone or the pole of a sphere inside a face.
			const SmVertexuse* use = loops[i]->GetVertexuse();
			loop = writing.text.add("VERTEX_LOOP(''," + ref(writeVertex(writing, use->GetVertex())) + ")");
		}
		else
		{
			SmTArray<SmEdgeuse*> uses;
			loops[i]->GetEdgeuses(uses);
			if (uses.GetSize() == 0)
			{
				fail("a loop of a face has no edge");
			}
			std::vector<int> oriented;
			for (ULONG use = 0; use < uses.GetSize(); ++use)
			{
				const int edge = writeEdge(writing, uses[use]->GetEdge());
				oriented.push_back(writing.text.add("ORIENTED_EDGE('',*,*," + ref(edge) + (uses[use]->GetOrientation() == SM_OT_SAME ? ",.T.)" : ",.F.)")));
			}
			loop = writing.text.add("EDGE_LOOP(''," + refs(oriented) + ")");
		}
		bounds.push_back(writing.text.add(std::string(i == 0 ? "FACE_OUTER_BOUND" : "FACE_BOUND") + "(''," + ref(loop) + ",.T.)"));
	}
	++writing.counts.faces;
	return writing.text.add("ADVANCED_FACE(''," + refs(bounds) + "," + ref(surfaceEntity) + (agreement > 0 ? ",.T.)" : ",.F.)"));
}

// What a body was written as: a solid, or a model of open surfaces.
struct Item
{
	int entity;
	bool solid;
};

// Writes the solids of a closed body: one for each part of space the body fills,
// with the hollows inside it.
void writeSolids(Writing& writing, const Body& body, const std::string& name, std::vector<Item>& items)
{
	SmTArray<SmRegion*> regions;
	body.brep->GetRegions(regions);
	for (ULONG i = 0; i < regions.GetSize(); ++i)
	{
		SmRegion* region = regions[i];
		if (region->IsInfiniteRegion() || region->IsVoid() == TRUE)
		{
			continue;
		}
		// The first shell of a filled region is its outside, and every other one is a hollow in it.
		SmTArray<SmShell*> shells;
		region->GetShells(shells);
		int outside = 0;
		std::vector<int> hollows;
		for (ULONG s = 0; s < shells.GetSize(); ++s)
		{
			if (!shells[s]->IsFaceuseShell())
			{
				fail("the body has an edge or a point that belongs to no face");
			}
			SmTArray<SmFaceuse*> sides;
			shells[s]->GetFaceuses(sides);
			std::vector<int> faces;
			for (ULONG f = 0; f < sides.GetSize(); ++f)
			{
				// The side of the face that belongs to the region looks into the solid,
				// and the other side out of it. The outside is written looking out. A
				// hollow is written looking into the solid and turned around as a
				// whole, which is how STEP writes a hollow.
				SmFaceuse* looksOut = sides[f]->GetMate();
				if (looksOut->GetRegion() == region)
				{
					fail("the body has a face with the solid on both of its sides");
				}
				faces.push_back(writeFace(writing, sides[f]->GetFace(), s == 0 ? looksOut : sides[f]));
			}
			const int shell = writing.text.add("CLOSED_SHELL(''," + refs(faces) + ")");
			if (s == 0)
			{
				outside = shell;
			}
			else
			{
				hollows.push_back(writing.text.add("ORIENTED_CLOSED_SHELL('',*," + ref(shell) + ",.F.)"));
			}
		}
		if (outside == 0)
		{
			continue;
		}
		const int solid = hollows.empty()
			? writing.text.add("MANIFOLD_SOLID_BREP(" + name + "," + ref(outside) + ")")
			: writing.text.add("BREP_WITH_VOIDS(" + name + "," + ref(outside) + "," + refs(hollows) + ")");
		items.push_back({ solid, true });
		++writing.counts.solids;
	}
}

// Writes a body that is no closed solid as its open surfaces: each connected set of
// faces is a shell, each face written once, looking the way its surface looks.
void writeSheets(Writing& writing, const Body& body, const std::string& name, std::vector<Item>& items)
{
	SmTArray<SmRegion*> regions;
	body.brep->GetRegions(regions);
	std::vector<int> open;
	for (ULONG i = 0; i < regions.GetSize(); ++i)
	{
		if (!regions[i]->IsInfiniteRegion())
		{
			fail("the body is partly a closed solid and partly an open surface, and such a body cannot be written");
		}
		SmTArray<SmShell*> shells;
		regions[i]->GetShells(shells);
		for (ULONG s = 0; s < shells.GetSize(); ++s)
		{
			if (!shells[s]->IsFaceuseShell())
			{
				fail("the body has an edge or a point that belongs to no face");
			}
			SmTArray<SmFaceuse*> sides;
			shells[s]->GetFaceuses(sides);
			std::vector<int> faces;
			for (ULONG f = 0; f < sides.GetSize(); ++f)
			{
				// Both sides of an open face are in the shell; the face is written from its first.
				if (sides[f]->GetOrientation() == SM_OT_SAME)
				{
					faces.push_back(writeFace(writing, sides[f]->GetFace(), sides[f]));
				}
			}
			if (!faces.empty())
			{
				open.push_back(writing.text.add("OPEN_SHELL(''," + refs(faces) + ")"));
				++writing.counts.sheets;
			}
		}
	}
	if (open.empty())
	{
		fail("the body has no face");
	}
	items.push_back({ writing.text.add("SHELL_BASED_SURFACE_MODEL(" + name + "," + refs(open) + ")"), false });
}

// The colour of an item, as the styled item that the readers of STEP show.
int writeColour(Writing& writing, std::map<std::string, int>& styles, const std::string& colour, int body, int item)
{
	auto found = styles.find(colour);
	if (found == styles.end())
	{
		const Triple parts = colourOf(colour, body);
		StepText& text = writing.text;
		const int rgb = text.add("COLOUR_RGB(''," + real(parts.x) + "," + real(parts.y) + "," + real(parts.z) + ")");
		const int fillColour = text.add("FILL_AREA_STYLE_COLOUR(''," + ref(rgb) + ")");
		const int fill = text.add("FILL_AREA_STYLE('',(" + ref(fillColour) + "))");
		const int area = text.add("SURFACE_STYLE_FILL_AREA(" + ref(fill) + ")");
		const int sideStyle = text.add("SURFACE_SIDE_STYLE('',(" + ref(area) + "))");
		const int usage = text.add("SURFACE_STYLE_USAGE(.BOTH.," + ref(sideStyle) + ")");
		const int assignment = text.add("PRESENTATION_STYLE_ASSIGNMENT((" + ref(usage) + "))");
		found = styles.emplace(colour, assignment).first;
	}
	return writing.text.add("STYLED_ITEM('color',(" + ref(found->second) + ")," + ref(item) + ")");
}

std::string write(const int* bodies, int count, const char* title, const char* names, const char* colours, StepCounts& counts)
{
	if (count < 1 || !bodies)
	{
		fail("there is no body to write");
	}
	const std::string titled = quoted(title && *title ? title : "world");
	const std::vector<std::string> named = linesOf(names);
	const std::vector<std::string> coloured = linesOf(colours);

	Writing writing;
	StepText& text = writing.text;
	// The part the file describes, in the least that the protocol asks for.
	const int application = text.add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
	text.add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000," + ref(application) + ")");
	const int productContext = text.add("PRODUCT_CONTEXT(''," + ref(application) + ",'mechanical')");
	const int product = text.add("PRODUCT(" + titled + "," + titled + ",'',(" + ref(productContext) + "))");
	text.add("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(" + ref(product) + "))");
	const int formation = text.add("PRODUCT_DEFINITION_FORMATION('',''," + ref(product) + ")");
	const int definitionContext = text.add("PRODUCT_DEFINITION_CONTEXT('part definition'," + ref(application) + ",'design')");
	const int definition = text.add("PRODUCT_DEFINITION('design',''," + ref(formation) + "," + ref(definitionContext) + ")");
	const int shape = text.add("PRODUCT_DEFINITION_SHAPE('',''," + ref(definition) + ")");
	// Millimetres, radians and steradians, and how near two points are the same point.
	const int millimetre = text.add("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))");
	const int radian = text.add("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))");
	const int steradian = text.add("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())");
	const int uncertainty = text.add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06)," + ref(millimetre) + ",'distance_accuracy_value','confusion accuracy')");
	const int context = text.add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((" + ref(uncertainty) + ")) GLOBAL_UNIT_ASSIGNED_CONTEXT((" + ref(millimetre) + "," + ref(radian) + "," + ref(steradian) + ")) REPRESENTATION_CONTEXT('','3D'))");
	const int frame = stepFrame(text, { 0, 0, 0 }, { 0, 0, 1 }, { 1, 0, 0 });

	std::vector<int> solids, surfaces, styled;
	std::map<std::string, int> styles;
	for (int i = 0; i < count; ++i)
	{
		const Body& body = bodyOf(bodies[i]);
		const std::string name = quoted(static_cast<size_t>(i) < named.size() ? named[i] : std::string());
		std::vector<Item> items;
		if (isClosed(body.brep))
		{
			writeSolids(writing, body, name, items);
		}
		else
		{
			writeSheets(writing, body, name, items);
		}
		if (items.empty())
		{
			fail("body " + std::to_string(i + 1) + " fills no space");
		}
		for (const Item& item : items)
		{
			(item.solid ? solids : surfaces).push_back(item.entity);
			if (static_cast<size_t>(i) < coloured.size() && !coloured[i].empty())
			{
				styled.push_back(writeColour(writing, styles, coloured[i], i + 1, item.entity));
			}
		}
	}

	// Solids and open surfaces are two kinds of shape in STEP. A file with only one of
	// them has that one as the part's shape; a file with both has a shape that the two belong to.
	const auto representation = [&](const char* kind, const std::vector<int>& items) {
		std::vector<int> all = { frame };
		all.insert(all.end(), items.begin(), items.end());
		return text.add(std::string(kind) + "(''," + refs(all) + "," + ref(context) + ")");
	};
	int whole = 0;
	if (surfaces.empty())
	{
		whole = representation("ADVANCED_BREP_SHAPE_REPRESENTATION", solids);
	}
	else if (solids.empty())
	{
		whole = representation("MANIFOLD_SURFACE_SHAPE_REPRESENTATION", surfaces);
	}
	else
	{
		whole = representation("SHAPE_REPRESENTATION", {});
		const int solid = representation("ADVANCED_BREP_SHAPE_REPRESENTATION", solids);
		const int surface = representation("MANIFOLD_SURFACE_SHAPE_REPRESENTATION", surfaces);
		text.add("SHAPE_REPRESENTATION_RELATIONSHIP('',''," + ref(whole) + "," + ref(solid) + ")");
		text.add("SHAPE_REPRESENTATION_RELATIONSHIP('',''," + ref(whole) + "," + ref(surface) + ")");
	}
	text.add("SHAPE_DEFINITION_REPRESENTATION(" + ref(shape) + "," + ref(whole) + ")");
	if (!styled.empty())
	{
		text.add("MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION(''," + refs(styled) + "," + ref(context) + ")");
	}

	// The header names the file after the part. Its time is a fixed one, because a
	// file that told when it was written would differ each time it is written.
	std::string file = "ISO-10303-21;\nHEADER;\n";
	file += "FILE_DESCRIPTION(('BaseHalf world'),'2;1');\n";
	file += "FILE_NAME(" + titled + ",'1970-01-01T00:00:00',(''),(''),'BaseHalf','BaseHalf','');\n";
	file += "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\n";
	file += "ENDSEC;\nDATA;\n";
	file += text.lines();
	file += "ENDSEC;\nEND-ISO-10303-21;\n";
	counts = writing.counts;
	return file;
}

}

}

using namespace basehalf;

extern "C"
{

int bh_step(const int* bodies, int count, const char* title, const char* names, const char* colours)
{
	return answer(-1, [&] {
		StepCounts counts;
		std::string file = write(bodies, count, title, names, colours, counts);
		if (file.size() > static_cast<size_t>(INT_MAX))
		{
			fail("the file would be longer than a length can say");
		}
		g_text.swap(file);
		doubles() = {
			static_cast<double>(counts.solids), static_cast<double>(counts.sheets), static_cast<double>(counts.faces),
			static_cast<double>(counts.approximatedSurfaces), static_cast<double>(counts.approximatedCurves)
		};
		return static_cast<int>(g_text.size());
	});
}

const char* bh_text(void)
{
	return g_text.c_str();
}

}
