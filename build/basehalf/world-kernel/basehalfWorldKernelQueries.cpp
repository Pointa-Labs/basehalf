/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The operations that say what a body is: its faces and edges, the face a point lies
// on, the edge nearest to a point, its box, and its measures.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelShared.h"

#include <SmApiQueries.h>
#include <SmBrep.h>
#include <SmCurve.h>
#include <SmEdge.h>
#include <SmFace.h>
#include <SmPointClass.h>
#include <SmRegion.h>
#include <SmShape.h>
#include <SmTopologySolver.h>
#include <SmVertex.h>
#include <SmTol.h>

#include <algorithm>

using namespace basehalf;

namespace
{

// A point of each face and the direction out of the body there, worked out once for a body.
const std::vector<FacePoint>& facePoints(Body& body)
{
	if (!body.described)
	{
		std::vector<FacePoint> points(body.faces.size());
		for (size_t i = 0; i < body.faces.size(); ++i)
		{
			SmPoint3d inside;
			check(SmApiFaceInternalPoint(body.faces[i], inside), "SmApiFaceInternalPoint");
			points[i].point[0] = inside.x;
			points[i].point[1] = inside.y;
			points[i].point[2] = inside.z;
			outwardNormal(body.faces[i], inside, points[i].normal);
			points[i].kind = faceKind(body.faces[i]);
		}
		body.facePoints.swap(points);
		body.described = true;
	}
	return body.facePoints;
}

// Whether a point lies on a face: no farther than ON_FACE from its surface, and
// inside the face's outline or on it. The kernel finds the point of the surface within
// the face's own part of it and says on which side of the outline that point is.
// `inside` says whether the point is inside the outline and not on it.
bool liesOn(SmFace* face, const SmPoint3d& point, bool& inside)
{
	SmPointClassification where;
	check(face->Point3DClassify(point, SmTol::GetZoneTol3d(face), TRUE, where), "SmFace::Point3DClassify");
	const SmPointClassificationType kind = where.GetPointClass();
	if (kind != SM_PC_FACE && kind != SM_PC_EDGE && kind != SM_PC_VERTEX)
	{
		return false;
	}
	inside = kind == SM_PC_FACE;
	return where.GetGap3d() <= ON_FACE;
}

}

extern "C"
{

int bh_faces(int body)
{
	return answer(-1, [&] {
		const std::vector<FacePoint>& points = facePoints(bodyOf(body));
		std::vector<double>& list = doubles();
		list.clear();
		for (const FacePoint& face : points)
		{
			list.insert(list.end(), face.point, face.point + 3);
			list.insert(list.end(), face.normal, face.normal + 3);
			list.push_back(face.kind);
		}
		return static_cast<int>(points.size());
	});
}

int bh_surfaces(int body)
{
	return answer(-1, [&] {
		Body& from = bodyOf(body);
		const std::vector<FacePoint>& points = facePoints(from);
		std::vector<double> list;
		for (size_t place = 0; place < from.faces.size(); ++place)
		{
			double numbers[8] = { 0, 0, 0, 0, 0, 0, 0, 0 };
			const int kind = faceSurface(from.faces[place], numbers);
			if (kind == 1)
			{
				// A plane is told by the direction out of the body, which every point of it has.
				std::copy(points[place].normal, points[place].normal + 3, numbers + 3);
			}
			list.push_back(kind);
			list.insert(list.end(), numbers, numbers + 8);
		}
		doubles().swap(list);
		return static_cast<int>(from.faces.size());
	});
}

int bh_edges(int body)
{
	return answer(-1, [&] {
		const Body& from = bodyOf(body);
		std::vector<double> list;
		for (SmEdge* edge : from.edges)
		{
			SmTArray<SmFace*> faces;
			edge->GetFaces(faces);
			if (faces.GetSize() < 1)
			{
				fail("an edge of the body lies in no face");
			}
			// An edge where a face meets itself has that face on both its sides.
			for (ULONG side = 0; side < 2; ++side)
			{
				SmFace* face = faces[side < faces.GetSize() ? side : 0];
				size_t place = 0;
				while (place < from.faces.size() && from.faces[place] != face)
				{
					++place;
				}
				if (place == from.faces.size())
				{
					fail("an edge of the body lies in a face the body does not list");
				}
				list.push_back(static_cast<double>(place));
			}
			SmPoint3d begin, end, middle;
			edgePoints(edge, begin, end, middle);
			const double points[9] = { begin.x, begin.y, begin.z, end.x, end.y, end.z, middle.x, middle.y, middle.z };
			list.insert(list.end(), points, points + 9);
			list.push_back(edge->GetCurve()->IsLinear(1e-9) ? 1 : 0);
		}
		doubles().swap(list);
		return static_cast<int>(from.edges.size());
	});
}

int bh_face_at(int body, double x, double y, double z)
{
	return answer(-2, [&] {
		const Body& from = bodyOf(body);
		const double point[3] = { x, y, z };
		const SmPoint3d kernelPoint(x, y, z);
		// A point on the edge between two faces lies on both: the face it is inside
		// of comes first, and without one the first face whose outline it is on.
		int onOutline = -1;
		for (size_t i = 0; i < from.faces.size(); ++i)
		{
			const Box& box = from.faceBoxes[i];
			if (point[0] < box.min[0] || point[1] < box.min[1] || point[2] < box.min[2] || point[0] > box.max[0] || point[1] > box.max[1] || point[2] > box.max[2])
			{
				continue;
			}
			bool inside = false;
			if (liesOn(from.faces[i], kernelPoint, inside))
			{
				if (inside)
				{
					return static_cast<int>(i);
				}
				if (onOutline < 0)
				{
					onOutline = static_cast<int>(i);
				}
			}
		}
		return onOutline;
	});
}

int bh_edge_near(int body, double x, double y, double z)
{
	return answer(-1, [&] {
		const Body& from = bodyOf(body);
		const SmPoint3d point(x, y, z);
		int nearest = -1;
		double least = 0;
		for (size_t i = 0; i < from.edges.size(); ++i)
		{
			// The line where a round face meets itself is no edge of the shape.
			SmTArray<SmFace*> faces;
			from.edges[i]->GetFaces(faces);
			if (faces.GetSize() < 2 || faces[0] == faces[1])
			{
				continue;
			}
			SmPoint3d onEdge;
			double parameter = 0, distance = 0;
			check(SmApiEdgeClosestPoint(from.edges[i], point, onEdge, parameter, distance), "SmApiEdgeClosestPoint");
			if (nearest < 0 || distance < least)
			{
				nearest = static_cast<int>(i);
				least = distance;
			}
		}
		if (nearest < 0)
		{
			fail("the body has no edge between two faces");
		}
		return nearest;
	});
}

int bh_bounds(int body)
{
	return answer(-1, [&] {
		const Body& from = bodyOf(body);
		SmPoint3d least, greatest;
		check(SmApiBrepBoundingBox(from.brep, TRUE, least, greatest), "SmApiBrepBoundingBox");
		const double closed = isClosed(from.brep) ? 1 : 0;
		// A piece is a space the body fills: a region that is neither the space around
		// the body nor a hollow inside it.
		SmTArray<SmRegion*> regions;
		from.brep->GetRegions(regions);
		double pieces = 0;
		for (ULONG i = 0; i < regions.GetSize(); ++i)
		{
			if (!regions[i]->IsInfiniteRegion() && regions[i]->IsVoid() != TRUE)
			{
				++pieces;
			}
		}
		// The kernel finds the tight box by a search that stops about 1e-12 from the true
		// one, so a body that stands on a plane begins at -4e-13 and not at 0. The box is
		// answered to a millionth of a micrometre, far finer than ON_FACE.
		const auto settled = [](double value) { return std::round(value * 1e9) / 1e9 + 0.0; };
		doubles() = { settled(least.x), settled(least.y), settled(least.z), settled(greatest.x), settled(greatest.y), settled(greatest.z), closed, pieces };
		return 0;
	});
}

int bh_measure(int body, double accuracy)
{
	return answer(-1, [&] {
		if (!(accuracy > 0) || !(accuracy < 1))
		{
			fail("the accuracy must be more than 0 and less than 1, and it is " + number(accuracy));
		}
		const char* hint = "its sums may not settle at this accuracy, and a coarser one, such as 1e-6, may be reached";
		const Body& from = bodyOf(body);
		double volume = 0, area = 0;
		// The middle of the body's mass, for a body of one density: only a closed solid has one.
		SmPoint3d centre(0, 0, 0);
		if (isClosed(from.brep))
		{
			// One pass over the faces gives all three; the other numbers it gives are not asked for.
			double mass = 0;
			SmVector3d moments, products;
			check(SmApiBrepComputeMassProperties(from.brep, accuracy, 1.0, SmPoint3d(0, 0, 0), area, volume, mass, centre, moments, products), "SmApiBrepComputeMassProperties", hint);
		}
		else
		{
			// Only a closed solid holds a volume; the area is that of every face.
			check(SmApiBrepComputeArea(from.brep, accuracy, area), "SmApiBrepComputeArea", hint);
		}
		doubles() = { volume, area, centre.x, centre.y, centre.z };
		return 0;
	});
}

int bh_gap(int body, const int* faces, int count, int other, const int* otherFaces, int otherCount)
{
	return answer(-1, [&] {
		const Body& one = bodyOf(body);
		const Body& two = bodyOf(other);
		// The faces that are meant of a body: those named, or all of them.
		const auto meant = [](const Body& from, const int* places, int howMany, SmTArray<SmFace*>& list) {
			for (int i = 0; i < howMany; ++i)
			{
				if (places[i] < 0 || static_cast<size_t>(places[i]) >= from.faces.size())
				{
					fail("it was given face " + std::to_string(places[i]) + ", and the body has " + std::to_string(from.faces.size()));
				}
				list.Add(from.faces[static_cast<size_t>(places[i])]);
			}
			if (howMany == 0)
			{
				for (SmFace* face : from.faces)
				{
					list.Add(face);
				}
			}
		};
		SmTArray<SmFace*> first, second;
		meant(one, faces, count, first);
		meant(two, otherFaces, otherCount, second);
		const SmTArray<SmBrep*> noBreps;
		const SmTArray<SmEdge*> noEdges;
		const SmTArray<SmVertex*> noVertices;
		const SmShape shapeOne(noBreps, first, noEdges, noVertices);
		const SmShape shapeTwo(noBreps, second, noEdges, noVertices);
		SmSolutionArray solutions;
		const double far = 1.0e+20;
		check(SmTopologySolver::ShapeShapeSolve(&shapeOne, &shapeTwo, SM_SO_MINIMIZE, SM_SR_SINGLE, SM_ZONE_TOL_3D, far * far, nullptr, solutions), "SmTopologySolver::ShapeShapeSolve");
		if (solutions.GetSize() < 1)
		{
			fail("the kernel found no nearest points of the two");
		}
		SmPoint3d onOne, onTwo;
		check(solutions[0].GetPoint(0, onOne), "SmSolution::GetPoint");
		check(solutions[0].GetPoint(1, onTwo), "SmSolution::GetPoint");
		doubles() = { solutions[0].m_vStart.m_dSolutionValue, onOne.x, onOne.y, onOne.z, onTwo.x, onTwo.y, onTwo.z };
		return 0;
	});
}

int bh_distance(int body, int other)
{
	return answer(-1, [&] {
		const Body& one = bodyOf(body);
		const Body& two = bodyOf(other);
		int relationship = 0;
		double distance = 0;
		check(SmApiBrepRelationship(one.brep, two.brep, relationship, distance), "SmApiBrepRelationship");
		doubles() = { distance, static_cast<double>(relationship) };
		return 0;
	});
}

}
