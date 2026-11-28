/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The bodies the module holds, how its operations fail, and what they all use.
// The operations themselves are in the files beside this one: solids, changes,
// queries, and mesh.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelShared.h"

#include <SmApiGeneral.h>
#include <SmApiQueries.h>
#include <SmApiSurfaces.h>
#include <SmBrep.h>
#include <SmCurve.h>
#include <SmEdge.h>
#include <SmFace.h>
#include <SmFaceuse.h>
#include <SmMessages.h>
#include <SmRegion.h>
#include <SmShell.h>

#include <cstdio>
#include <unordered_map>

namespace basehalf
{

namespace
{

std::unordered_map<int, Body> g_bodies;
int g_nextBody = 1;
std::string g_error;
// Where the kernel first reported an error during the running operation, as "File.cpp:123".
std::string g_kernelSite;
std::vector<double> g_doubles;
bool g_ready = false;

// The kernel calls this where it reports an error. A build without the kernel's
// debug code reports few of them, so a reason seldom has a place to name.
void kernelReports(SmStatus status, const TCHAR* file, ULONG line, const TCHAR*)
{
	if (status == SM_SUCCESS || status == SM_ERR_WARNING || status == SM_ERR_MESSAGE || !g_kernelSite.empty() || !file)
	{
		return;
	}
	const char* name = file;
	for (const char* at = file; *at; ++at)
	{
		if (*at == '/' || *at == '\\')
		{
			name = at + 1;
		}
	}
	g_kernelSite = std::string(name) + ":" + std::to_string(line);
}

const char* statusName(long status)
{
	switch (status)
	{
	case SM_ERR: return "SM_ERR";
	case SM_ERR_OUT_OF_MEMORY: return "SM_ERR_OUT_OF_MEMORY";
	case SM_ERR_UNKNOWN: return "SM_ERR_UNKNOWN";
	case SM_ERR_FATAL: return "SM_ERR_FATAL";
	case SM_ERR_ASSERT_FAILURE: return "SM_ERR_ASSERT_FAILURE";
	case SM_ERR_NULL_POINTER: return "SM_ERR_NULL_POINTER";
	case SM_ERR_INVALID_INPUT: return "SM_ERR_INVALID_INPUT";
	case SM_ERR_NON_NULL_OUTPUT_POINTER: return "SM_ERR_NON_NULL_OUTPUT_POINTER";
	case SM_ERR_ASSERTVALID_FAILURE: return "SM_ERR_ASSERTVALID_FAILURE";
	case SM_ERR_OUTSIDE_OF_DOMAIN: return "SM_ERR_OUTSIDE_OF_DOMAIN";
	case SM_ERR_NOT_WITHIN_TOLERANCE: return "SM_ERR_NOT_WITHIN_TOLERANCE";
	case SM_ERR_NOT_CONVERGING: return "SM_ERR_NOT_CONVERGING";
	case SM_ERR_AXIS_INSIDE_FACE: return "SM_ERR_AXIS_INSIDE_FACE";
	case SM_ERR_BAD_INTERSECTIONS: return "SM_ERR_BAD_INTERSECTIONS";
	case SM_ERR_BAD_COINCIDENT_VERTICES: return "SM_ERR_BAD_COINCIDENT_VERTICES";
	case SM_ERR_BAD_SURFACE_POINT: return "SM_ERR_BAD_SURFACE_POINT";
	case SM_ERR_BAD_TANGENT_DROP: return "SM_ERR_BAD_TANGENT_DROP";
	case SM_ERR_DEGENERATE_SURFACE: return "SM_ERR_DEGENERATE_SURFACE";
	case SM_ERR_METHOD_FAILURE_QUITING: return "SM_ERR_METHOD_FAILURE_QUITING";
	case SM_ERR_TESS_FAIL_FACE: return "SM_ERR_TESS_FAIL_FACE";
	default: return nullptr;
	}
}

// Lists the faces and edges of a body in the kernel's order, which stays the same
// for as long as the body is not changed, and a box around each face.
void list(Body& body)
{
	SmTArray<SmFace*> faces;
	check(SmApiGetFaces(body.brep, faces), "SmApiGetFaces");
	SmTArray<SmEdge*> edges;
	check(SmApiGetEdges(body.brep, edges), "SmApiGetEdges");
	body.faces.assign(faces.GetSize(), nullptr);
	body.faceBoxes.resize(faces.GetSize());
	for (ULONG i = 0; i < faces.GetSize(); ++i)
	{
		body.faces[i] = faces[i];
		SmPoint3d least, greatest;
		check(SmApiFaceBoundingBox(faces[i], FALSE, least, greatest), "SmApiFaceBoundingBox");
		// The kernel's quick box is taken a little larger, so that a point on the
		// face's edge is never outside it by rounding.
		const double grow = ON_FACE + 1e-9 * (std::fabs(greatest.x - least.x) + std::fabs(greatest.y - least.y) + std::fabs(greatest.z - least.z));
		Box& box = body.faceBoxes[i];
		box.min[0] = least.x - grow;
		box.min[1] = least.y - grow;
		box.min[2] = least.z - grow;
		box.max[0] = greatest.x + grow;
		box.max[1] = greatest.y + grow;
		box.max[2] = greatest.z + grow;
	}
	body.edges.assign(edges.GetSize(), nullptr);
	for (ULONG i = 0; i < edges.GetSize(); ++i)
	{
		body.edges[i] = edges[i];
	}
	body.listed = true;
}

}

void fail(const std::string& reason)
{
	throw Failure{ reason };
}

void check(long status, const char* call, const char* hint)
{
	if (status == SM_SUCCESS)
	{
		return;
	}
	const char* name = statusName(status);
	std::string reason = "the kernel refused (";
	reason += name ? std::string(name) : "status " + std::to_string(status);
	reason += " in ";
	reason += g_kernelSite.empty() ? call : g_kernelSite.c_str();
	reason += ")";
	if (hint)
	{
		reason += "; ";
		reason += hint;
	}
	fail(reason);
}

std::string number(double value)
{
	char text[40];
	snprintf(text, sizeof text, "%.9g", value);
	return text;
}

Body& bodyOf(int handle)
{
	const auto found = g_bodies.find(handle);
	if (found == g_bodies.end())
	{
		fail("the module holds no body with the number " + std::to_string(handle));
	}
	if (!found->second.listed)
	{
		list(found->second);
	}
	return found->second;
}

int keep(SmBrep* brep)
{
	const int handle = g_nextBody++;
	g_bodies[handle].brep = brep;
	return handle;
}

Owned::~Owned()
{
	delete m_brep;
}

SmBrep* copyOf(const Body& body)
{
	SmBrep* copy = nullptr;
	check(SmApiBrepCopy(body.brep, copy), "SmApiBrepCopy");
	if (!copy)
	{
		fail("the kernel made no copy of the body");
	}
	return copy;
}

bool isClosed(SmBrep* brep)
{
	SmBoolean closed = FALSE;
	check(SmApiBrepIsManifoldSolid(brep, closed), "SmApiBrepIsManifoldSolid");
	return closed == TRUE;
}

// The kernel keeps the direction of a face as that of its surface, and which side of
// the surface is empty as the region of the face's use on that side: the surface's
// own direction points out of the body where that region is empty space, which is the
// space around the body or a hollow inside it.
double outwardSign(SmFace* face)
{
	const SmFaceuse* above = face->GetUpwardFaceuse();
	const SmRegion* region = above && above->GetShell() ? above->GetShell()->GetRegion() : nullptr;
	if (!region)
	{
		fail("a face of the body has no side");
	}
	return region->IsInfiniteRegion() || region->IsVoid() == TRUE ? 1 : -1;
}

void outwardNormal(SmFace* face, const SmPoint3d& point, double normal[3])
{
	SmSurface* surface = face->GetSurface();
	SmPoint3d onSurface;
	SmTArray<SmPoint2d> parameters;
	double distance = 0;
	check(SmApiSurfaceClosestPoint(surface, point, onSurface, parameters, distance), "SmApiSurfaceClosestPoint");
	SmVector3d direction;
	check(SmApiEvaluateSurfaceNormal(surface, parameters[0], direction), "SmApiEvaluateSurfaceNormal");
	const double sign = outwardSign(face);
	const double size = std::sqrt(direction.x * direction.x + direction.y * direction.y + direction.z * direction.z);
	if (!(size > 0))
	{
		fail("a face of the body has no direction at one of its points");
	}
	normal[0] = sign * direction.x / size;
	normal[1] = sign * direction.y / size;
	normal[2] = sign * direction.z / size;
}

void edgePoints(SmEdge* edge, SmPoint3d& from, SmPoint3d& to, SmPoint3d& middle)
{
	const SmCurve* curve = edge->GetCurve();
	if (!curve)
	{
		fail("an edge of the body has no curve");
	}
	const SmExtent1d interval = edge->GetInterval();
	check(curve->EvaluatePoint(0.5 * (interval.GetMin() + interval.GetMax()), middle), "SmCurve::EvaluatePoint");
	// An edge that closes on itself begins and ends at its one vertex.
	const SmVertex* start = edge->GetStartVertex();
	const SmVertex* end = edge->GetEndVertex();
	if (start && end)
	{
		check(SmApiVertexGetPoint(start, from), "SmApiVertexGetPoint");
		check(SmApiVertexGetPoint(end, to), "SmApiVertexGetPoint");
	}
	else
	{
		check(curve->EvaluatePoint(interval.GetMin(), from), "SmCurve::EvaluatePoint");
		check(curve->EvaluatePoint(interval.GetMax(), to), "SmCurve::EvaluatePoint");
	}
}

std::vector<double>& doubles()
{
	return g_doubles;
}

int answerWith(int failure, int (*work)(void*), void* context)
{
	g_error.clear();
	g_kernelSite.clear();
	try
	{
		if (!g_ready)
		{
			SmApiCreateContext();
			smos_SetErrorCallback(kernelReports);
			g_ready = true;
		}
		return work(context);
	}
	catch (const Failure& failed)
	{
		g_error = failed.reason;
	}
	catch (const std::bad_alloc&)
	{
		g_error = "the engine ran out of memory";
	}
	catch (const std::exception& thrown)
	{
		g_error = std::string("the engine stopped on an error (") + thrown.what() + ")";
	}
	catch (...)
	{
		g_error = "the engine stopped on an error it does not name";
	}
	return failure;
}

}

using namespace basehalf;

extern "C"
{

int bh_version(void)
{
	return 4;
}

void bh_release(int body)
{
	const auto found = g_bodies.find(body);
	if (found != g_bodies.end())
	{
		delete found->second.brep;
		g_bodies.erase(found);
	}
}

int bh_bodies(void)
{
	return static_cast<int>(g_bodies.size());
}

const double* bh_doubles(void)
{
	return g_doubles.data();
}

const char* bh_error(void)
{
	return g_error.c_str();
}

}
