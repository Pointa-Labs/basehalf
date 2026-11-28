/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The triangles and the edges of a body, for drawing it.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelShared.h"

#include <SmApiBrep.h>
#include <SmBrep.h>
#include <SmEdge.h>
#include <SmFace.h>
#include <SmPoly.h>

#include <cstdint>
#include <unordered_map>

using namespace basehalf;

namespace
{

// A surface and an edge curve are cut into pieces that turn by no more than these
// angles, in degrees, whatever the tolerance: a small hole is still drawn round.
const double SURFACE_TURN = 15;
const double CURVE_TURN = 15;
const double EDGE_LINE_TURN = 5;

// How many numbers are kept for a corner while the mesh is made.
const size_t PER_CORNER = 9;

std::vector<float> g_positions;
std::vector<float> g_normals;
std::vector<uint32_t> g_triangles;
std::vector<uint32_t> g_triangleFaces;
std::vector<float> g_edges;

// The kernel's triangles, deleted when the mesh has been read from them.
struct Triangles
{
	SmPolyBrep* poly = nullptr;
	~Triangles() { delete poly; }
};

// One corner of the mesh: a point of the kernel's triangles as one face has it.
struct CornerKey
{
	const SmPolyVertex* vertex;
	uint32_t face;
	bool operator==(const CornerKey& other) const { return vertex == other.vertex && face == other.face; }
};

struct CornerHash
{
	size_t operator()(const CornerKey& key) const
	{
		return std::hash<const void*>()(key.vertex) ^ (std::hash<uint32_t>()(key.face) * 0x9e3779b1u);
	}
};

void triangles(const Body& body, double tolerance)
{
	SmTessellationParams quality;
	quality.dChordHeightTol = tolerance;
	quality.dCurveAngleTolDeg = CURVE_TURN;
	quality.dSurfaceAngleTolDeg = SURFACE_TURN;
	Triangles made;
	check(SmApiTessellate(body.brep, made.poly, quality), "SmApiTessellate");
	if (!made.poly)
	{
		fail("the kernel made no triangles");
	}
	std::unordered_map<const SmFace*, uint32_t> places;
	for (size_t i = 0; i < body.faces.size(); ++i)
	{
		places[body.faces[i]] = static_cast<uint32_t>(i);
	}

	SmTArray<SmPolyFace*> polygons;
	made.poly->GetPolyFaces(polygons);
	std::unordered_map<CornerKey, uint32_t, CornerHash> corners;
	// For each corner: its point, the sum of its triangles' own directions, each
	// weighted by its area, and the direction of the face's surface there, which the
	// kernel keeps with its triangles (all 0 where it keeps none).
	std::vector<double> sums;
	for (ULONG i = 0; i < polygons.GetSize(); ++i)
	{
		const SmPolyLoop* loop = polygons[i]->GetOuterPolyLoop();
		if (!loop)
		{
			continue;
		}
		const auto place = places.find(polygons[i]->GetOriginalFace());
		if (place == places.end())
		{
			fail("the kernel made a triangle of no face of the body");
		}
		SmTArray<SmPolyEdge*> sides;
		loop->GetPolyEdges(sides);
		if (sides.GetSize() < 3)
		{
			continue;
		}
		std::vector<uint32_t> ring(sides.GetSize());
		for (ULONG side = 0; side < sides.GetSize(); ++side)
		{
			const SmPolyVertex* vertex = sides[side]->GetStartPolyVertex();
			const CornerKey key = { vertex, place->second };
			const auto found = corners.find(key);
			if (found != corners.end())
			{
				ring[side] = found->second;
				continue;
			}
			const uint32_t corner = static_cast<uint32_t>(g_positions.size() / 3);
			corners.emplace(key, corner);
			ring[side] = corner;
			const SmPoint3d point = vertex->GetPoint();
			g_positions.push_back(static_cast<float>(point.x));
			g_positions.push_back(static_cast<float>(point.y));
			g_positions.push_back(static_cast<float>(point.z));
			const SmPolyVertAuxData* kept = sides[side]->GetAuxData();
			const SmVector3d ofSurface = kept ? kept->m_vNormal : SmVector3d(0, 0, 0);
			sums.insert(sums.end(), { point.x, point.y, point.z, 0, 0, 0, ofSurface.x, ofSurface.y, ofSurface.z });
		}
		// The kernel answers with triangles; a polygon of more corners is cut into a fan.
		for (size_t side = 1; side + 1 < ring.size(); ++side)
		{
			const uint32_t triangle[3] = { ring[0], ring[side], ring[side + 1] };
			const double* a = &sums[triangle[0] * PER_CORNER];
			const double* b = &sums[triangle[1] * PER_CORNER];
			const double* c = &sums[triangle[2] * PER_CORNER];
			const double ab[3] = { b[0] - a[0], b[1] - a[1], b[2] - a[2] };
			const double ac[3] = { c[0] - a[0], c[1] - a[1], c[2] - a[2] };
			const double across[3] = { ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0] };
			for (const uint32_t corner : triangle)
			{
				g_triangles.push_back(corner);
				for (int axis = 0; axis < 3; ++axis)
				{
					sums[corner * PER_CORNER + 3 + axis] += across[axis];
				}
			}
			g_triangleFaces.push_back(place->second);
		}
	}
	// The triangles are wound counter-clockwise seen from outside, so their own
	// directions point out of the body. A corner's direction is the surface's own there,
	// exact and not that of flat triangles, turned to the side its triangles face.
	g_normals.resize(g_positions.size());
	for (size_t corner = 0; corner < g_positions.size() / 3; ++corner)
	{
		const double* sum = &sums[corner * PER_CORNER + 3];
		const double* ofSurface = sum + 3;
		const double exact = length(ofSurface);
		const bool known = exact > 0.999 && exact < 1.001 && dot(ofSurface, sum) != 0;
		const double* direction = known ? ofSurface : sum;
		const double size = (known && dot(ofSurface, sum) < 0 ? -1 : 1) * length(direction);
		for (int axis = 0; axis < 3; ++axis)
		{
			g_normals[corner * 3 + axis] = size != 0 ? static_cast<float>(direction[axis] / size) : 0;
		}
	}
}

// The edges as short lines. An edge where a face meets itself, such as the seam of a
// round face, is no edge to draw.
void edgeLines(const Body& body)
{
	SmTArray<SmPoint3d> points;
	SmTArray<ULONG> counts;
	SmTArray<SmEdge*> edges;
	check(SmApiTessellateBoundaries(body.brep, EDGE_LINE_TURN, points, counts, edges), "SmApiTessellateBoundaries");
	ULONG first = 0;
	for (ULONG i = 0; i < counts.GetSize(); ++i)
	{
		SmTArray<SmFace*> faces;
		edges[i]->GetFaces(faces);
		const bool seam = faces.GetSize() == 1 && edges[i]->IsManifold();
		for (ULONG at = first; !seam && at + 1 < first + counts[i]; ++at)
		{
			const SmPoint3d& from = points[at];
			const SmPoint3d& to = points[at + 1];
			const float line[6] = { static_cast<float>(from.x), static_cast<float>(from.y), static_cast<float>(from.z), static_cast<float>(to.x), static_cast<float>(to.y), static_cast<float>(to.z) };
			g_edges.insert(g_edges.end(), line, line + 6);
		}
		first += counts[i];
	}
}

}

extern "C"
{

int bh_mesh(int body, double tolerance)
{
	g_positions.clear();
	g_normals.clear();
	g_triangles.clear();
	g_triangleFaces.clear();
	g_edges.clear();
	const int count = answer(-1, [&] {
		if (!(tolerance > 0) || !std::isfinite(tolerance))
		{
			fail("the tolerance must be more than 0, and it is " + number(tolerance));
		}
		const Body& from = bodyOf(body);
		triangles(from, tolerance);
		edgeLines(from);
		return static_cast<int>(g_triangleFaces.size());
	});
	if (count < 0)
	{
		// A mesh that failed half way is no mesh.
		g_positions.clear();
		g_normals.clear();
		g_triangles.clear();
		g_triangleFaces.clear();
		g_edges.clear();
	}
	return count;
}

const void* bh_buffer(int which)
{
	switch (which)
	{
	case 0: return g_positions.data();
	case 1: return g_normals.data();
	case 2: return g_triangles.data();
	case 3: return g_triangleFaces.data();
	case 4: return g_edges.data();
	default: return nullptr;
	}
}

int bh_buffer_count(int which)
{
	switch (which)
	{
	case 0: return static_cast<int>(g_positions.size());
	case 1: return static_cast<int>(g_normals.size());
	case 2: return static_cast<int>(g_triangles.size());
	case 3: return static_cast<int>(g_triangleFaces.size());
	case 4: return static_cast<int>(g_edges.size());
	default: return 0;
	}
}

}
