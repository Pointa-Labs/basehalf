/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The operations that make a body from bodies. The kernel changes the body it is
// given, and a failed change may leave it half changed, so each operation here works
// on a copy and the bodies it was given stay as they were.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelShared.h"

#include <SmApiBrep.h>
#include <SmApiGeneral.h>
#include <SmApiQueries.h>
#include <SmAxis2Placement.h>
#include <SmBrep.h>
#include <SmEdge.h>
#include <SmFace.h>
#include <SmFaceuse.h>
#include <SmRegion.h>
#include <SmShell.h>

#include <algorithm>

using namespace basehalf;

namespace
{

// Two points are the same place when they are closer than this, in millimetres.
const double SAME_PLACE = 1e-7;

bool samePlace(const SmPoint3d& a, const SmPoint3d& b)
{
	return std::fabs(a.x - b.x) < SAME_PLACE && std::fabs(a.y - b.y) < SAME_PLACE && std::fabs(a.z - b.z) < SAME_PLACE;
}

// The places of a list, each checked to be one of `size` and listed once.
std::vector<int> places(const int* list, int count, size_t size, const char* what)
{
	std::vector<int> chosen;
	for (int i = 0; i < count; ++i)
	{
		if (list[i] < 0 || static_cast<size_t>(list[i]) >= size)
		{
			fail(std::string("it was given ") + what + " " + std::to_string(list[i]) + ", and the body has " + std::to_string(size));
		}
		if (std::find(chosen.begin(), chosen.end(), list[i]) == chosen.end())
		{
			chosen.push_back(list[i]);
		}
	}
	return chosen;
}

// The edges of a copy that are the chosen edges of the body it was copied from. The
// kernel does not promise that a copy lists its edges in the same order, so an edge is
// found by where it begins, ends, and passes half way; the same place in the list is
// tried first.
void edgesOfCopy(const Body& body, const std::vector<int>& chosen, SmBrep* copy, SmTArray<SmEdge*>& found)
{
	SmTArray<SmEdge*> edges;
	check(SmApiGetEdges(copy, edges), "SmApiGetEdges");
	const auto same = [](SmEdge* edge, const SmPoint3d& from, const SmPoint3d& to, const SmPoint3d& middle) {
		SmPoint3d itsFrom, itsTo, itsMiddle;
		edgePoints(edge, itsFrom, itsTo, itsMiddle);
		return samePlace(itsMiddle, middle) && ((samePlace(itsFrom, from) && samePlace(itsTo, to)) || (samePlace(itsFrom, to) && samePlace(itsTo, from)));
	};
	for (const int place : chosen)
	{
		SmPoint3d from, to, middle;
		edgePoints(body.edges[static_cast<size_t>(place)], from, to, middle);
		SmEdge* match = nullptr;
		if (static_cast<ULONG>(place) < edges.GetSize() && same(edges[static_cast<ULONG>(place)], from, to, middle))
		{
			match = edges[static_cast<ULONG>(place)];
		}
		for (ULONG i = 0; !match && i < edges.GetSize(); ++i)
		{
			if (same(edges[i], from, to, middle))
			{
				match = edges[i];
			}
		}
		if (!match)
		{
			fail("the copy of the body has no edge where edge " + std::to_string(place) + " is");
		}
		found.Add(match);
	}
}

// The two faces of an edge that can be rounded or cut flat. Fails in words for an edge
// that lies in one face only.
void facesOfEdge(SmEdge* edge, int place, SmFace*& first, SmFace*& second)
{
	SmTArray<SmFace*> faces;
	edge->GetFaces(faces);
	if (faces.GetSize() != 2 || faces[0] == faces[1])
	{
		fail("edge " + std::to_string(place) + " does not lie between two faces");
	}
	first = faces[0];
	second = faces[1];
}

// Whether a body has no face left. The kernel's own list of faces is asked, because
// its call for applications refuses a body without faces.
bool isEmpty(SmBrep* brep)
{
	SmTArray<SmFace*> faces;
	brep->GetFaces(faces);
	return faces.GetSize() == 0;
}

// Whether a body holds space and is closed around it: every face has solid on one
// side and empty space on the other. A face missing leaves the solid open to the
// space around the body, which is then on both sides of the faces beside the gap.
// The kernel takes such a body for a manifold solid only where each edge lies
// between two faces; a body whose two pieces meet along an edge, as where a round
// hole is tangent to a flat face of the other solid of an intersection, is closed
// all the same and holds the space of its pieces.
bool holdsSpace(SmBrep* brep)
{
	SmTArray<SmFace*> faces;
	brep->GetFaces(faces);
	const auto solid = [](const SmFaceuse* use) {
		const SmRegion* region = use && use->GetShell() ? use->GetShell()->GetRegion() : nullptr;
		return region && !region->IsInfiniteRegion() && region->IsVoid() != TRUE;
	};
	for (ULONG i = 0; i < faces.GetSize(); ++i)
	{
		const SmFaceuse* above = faces[i]->GetUpwardFaceuse();
		if (!above || solid(above) == solid(above->GetMate()))
		{
			return false;
		}
	}
	return faces.GetSize() > 0;
}

// After a change, the body is kept only when it is still a solid where it was one.
int keepChanged(const Body& before, Owned& changed, const char* hint)
{
	if (isEmpty(changed.get()))
	{
		fail(std::string("nothing of the body would be left; ") + hint);
	}
	if (isClosed(before.brep) && !isClosed(changed.get()))
	{
		fail(std::string("the body would no longer be one closed solid; ") + hint);
	}
	return keep(changed.release());
}

// Rounds the chosen edges to a radius, or cuts them flat `size` back on each face.
//
// The kernel has one call for both. It rolls a ball of the given radius along the
// edge, and its "linear" cross section joins the two lines where the ball touches the
// faces with a flat face. The ball touches each face radius * tan(angle / 2) from the
// edge, where `angle` is the angle between the directions out of the two faces: a
// square edge has an angle of 90 degrees and is cut back by the radius itself. So an
// edge is cut `size` back with a ball of radius size / tan(angle / 2), the angle taken
// half way along the edge.
int edged(int body, const int* edges, int count, double size, bool flat)
{
	const char* hint = flat ? "the distance may be too large for these edges" : "the radius may be too large for these edges";
	if (!(size > 0) || !std::isfinite(size))
	{
		fail(std::string(flat ? "the distance" : "the radius") + " must be more than 0, and it is " + number(size));
	}
	if (count < 1)
	{
		fail("it was given no edge");
	}
	const Body& before = bodyOf(body);
	const std::vector<int> chosen = places(edges, count, before.edges.size(), "edge");
	SmTArray<double> radii;
	bool oneRadius = true;
	for (const int place : chosen)
	{
		SmEdge* edge = before.edges[static_cast<size_t>(place)];
		SmFace* first = nullptr;
		SmFace* second = nullptr;
		facesOfEdge(edge, place, first, second);
		double radius = size;
		if (flat)
		{
			SmPoint3d from, to, middle;
			edgePoints(edge, from, to, middle);
			double outOfFirst[3], outOfSecond[3];
			outwardNormal(first, middle, outOfFirst);
			outwardNormal(second, middle, outOfSecond);
			const double cosine = dot(outOfFirst, outOfSecond);
			if (cosine > 1 - 1e-9)
			{
				fail("the two faces of edge " + std::to_string(place) + " meet smoothly, and there is no corner to cut");
			}
			// tan(angle / 2), which is exactly 1 for two faces at a right angle.
			radius = size / std::sqrt((1 - cosine) / (1 + cosine));
		}
		oneRadius = oneRadius && (radii.GetSize() == 0 || std::fabs(radius - radii[0]) <= 1e-12 * radius);
		radii.Add(radius);
	}

	Owned copy(copyOf(before));
	SmTArray<SmEdge*> itsEdges;
	edgesOfCopy(before, chosen, copy.get(), itsEdges);
	if (oneRadius)
	{
		// 0 is the flat cross section and 1 the round one; the last two numbers are for a third kind.
		check(SmApiFilletEdges(copy.get(), itsEdges, radii[0], flat ? 0 : 1, 1, 1.0), "SmApiFilletEdges");
	}
	else
	{
		SmTArray<SmFilletSurfaceGeneratorType> kinds;
		for (ULONG i = 0; i < radii.GetSize(); ++i)
		{
			kinds.Add(SM_FSG_LINEAR);
		}
		check(SmApiFilletEdgesPerEdge(copy.get(), itsEdges, radii, kinds, 1, 1.0), "SmApiFilletEdgesPerEdge");
	}
	return keepChanged(before, copy, hint);
}

}

extern "C"
{

int bh_placed(int body, double rx, double ry, double rz, double mx, double my, double mz)
{
	return answer(0, [&] {
		Owned copy(copyOf(bodyOf(body)));
		const double turns[3] = { rx, ry, rz };
		const SmVector3d axes[3] = { SmVector3d(1, 0, 0), SmVector3d(0, 1, 0), SmVector3d(0, 0, 1) };
		for (int axis = 0; axis < 3; ++axis)
		{
			if (turns[axis] != 0)
			{
				check(SmApiRotate(copy.get(), SmVector3d(0, 0, 0), axes[axis], turns[axis]), "SmApiRotate");
			}
		}
		if (mx != 0 || my != 0 || mz != 0)
		{
			check(SmApiTranslate(copy.get(), SmVector3d(mx, my, mz)), "SmApiTranslate");
		}
		return keep(copy.release());
	});
}

int bh_mirrored(int body, double px, double py, double pz, double nx, double ny, double nz)
{
	return answer(0, [&] {
		const double size = std::sqrt(nx * nx + ny * ny + nz * nz);
		if (!(size > 1e-12) || !std::isfinite(size))
		{
			fail("the direction a mirror looks along is not all 0");
		}
		Owned copy(copyOf(bodyOf(body)));
		// The kernel's plane is the points x with n . x + d = 0.
		const SmVector3d normal(nx / size, ny / size, nz / size);
		const SmAxis2Placement plane(normal, -(normal.x * px + normal.y * py + normal.z * pz));
		check(copy.get()->Mirror(plane), "SmBrep::Mirror");
		return keep(copy.release());
	});
}

int bh_combine(int body, int tool, int mode)
{
	return answer(0, [&] {
		if (mode < 0 || mode > 2)
		{
			fail("it was asked for a way of combining that it does not have, " + std::to_string(mode));
		}
		Owned first(copyOf(bodyOf(body)));
		Owned second(copyOf(bodyOf(tool)));
		SmBrep* result = nullptr;
		const long status = mode == 0 ? SmApiBooleanUnion(first.get(), second.get(), result)
			: mode == 1 ? SmApiBooleanDifference(first.get(), second.get(), result)
			: SmApiBooleanIntersection(first.get(), second.get(), result);
		// The kernel deletes the second body when it succeeds, and leaves both when it fails.
		if (status == SM_SUCCESS)
		{
			second.release();
		}
		check(status, mode == 0 ? "SmApiBooleanUnion" : mode == 1 ? "SmApiBooleanDifference" : "SmApiBooleanIntersection");
		// The result is the first body, changed. Should the kernel answer with another, that one is kept.
		if (result && result != first.get())
		{
			Owned changed(result);
			std::swap(first.slot(), changed.slot());
		}
		if (isEmpty(first.get()))
		{
			fail(mode == 1 ? "the solid takes the whole body away" : mode == 2 ? "the solid and the body share no space" : "nothing is left");
		}
		return keep(first.release());
	});
}

int bh_shared(int body, int other, double accuracy)
{
	return answer(-1, [&] {
		if (!(accuracy > 0) || !(accuracy < 1))
		{
			fail("the accuracy must be more than 0 and less than 1, and it is " + number(accuracy));
		}
		const Body& one = bodyOf(body);
		const Body& two = bodyOf(other);
		if (!isClosed(one.brep) || !isClosed(two.brep))
		{
			fail("only two closed solids share a volume");
		}
		Owned first(copyOf(one));
		Owned second(copyOf(two));
		SmBrep* result = nullptr;
		const long status = SmApiBooleanIntersection(first.get(), second.get(), result);
		// The kernel deletes the second body when it succeeds, and leaves both when it fails.
		if (status == SM_SUCCESS)
		{
			second.release();
		}
		check(status, "SmApiBooleanIntersection");
		if (result && result != first.get())
		{
			Owned changed(result);
			std::swap(first.slot(), changed.slot());
		}
		double volume = 0;
		// Bodies that are apart leave nothing. Faces that hold no space, as two bodies
		// that only touch can leave, and a result that is open are not nothing: the
		// caller tells them apart, by how the two bodies lie.
		if (!isEmpty(first.get()))
		{
			if (!holdsSpace(first.get()))
			{
				fail("what the two hold is not a closed solid");
			}
			// The kernel's sum over the faces of the solid; its call for mass properties
			// refuses a body that is not a manifold solid.
			check(SmApiBrepComputeVolume(first.get(), accuracy, volume), "SmApiBrepComputeVolume");
		}
		doubles() = { volume };
		return 0;
	});
}

int bh_fillet(int body, const int* edges, int count, double radius)
{
	return answer(0, [&] { return edged(body, edges, count, radius, false); });
}

int bh_chamfer(int body, const int* edges, int count, double distance)
{
	return answer(0, [&] { return edged(body, edges, count, distance, true); });
}

int bh_shell(int body, const int* faces, int count, double wall)
{
	return answer(0, [&] {
		const char* hint = "the wall may be too thick for the body";
		if (!(wall > 0) || !std::isfinite(wall))
		{
			fail("the wall must be thicker than 0, and it is " + number(wall));
		}
		const Body& before = bodyOf(body);
		SmTArray<const SmFace*> open;
		for (const int place : places(faces, count < 0 ? 0 : count, before.faces.size(), "face"))
		{
			open.Add(before.faces[static_cast<size_t>(place)]);
		}
		// The kernel leaves the body and its faces as they are and answers with a new one.
		// A distance less than 0 puts the wall inside the body.
		Owned hollow;
		check(SmApiShellBrepFull(before.brep, -wall, TRUE, TRUE, TRUE, open, hollow.slot()), "SmApiShellBrepFull", hint);
		if (!hollow.get())
		{
			fail(std::string("the kernel made no body; ") + hint);
		}
		return keepChanged(before, hollow, hint);
	});
}

}
