/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The operations that make a solid from numbers: the box, the round solids, and an
// outline pushed along a line or turned about one.

#include "basehalfWorldKernel.h"
#include "basehalfWorldKernelShared.h"

#include <SmApiBrep.h>
#include <SmApiCurves.h>
#include <SmApiGeneral.h>
#include <SmApiPrimitives.h>
#include <SmAxis2Placement.h>
#include <SmBSplineCurve.h>
#include <SmBrep.h>
#include <SmLine.h>

using namespace basehalf;

namespace
{

// Two ends of an outline's pieces meet when they are closer than this, in millimetres.
const double MEETS = 1e-7;

struct Vector
{
	double x, y, z;
};

Vector operator+(const Vector& a, const Vector& b) { return { a.x + b.x, a.y + b.y, a.z + b.z }; }
Vector operator*(double scale, const Vector& a) { return { scale * a.x, scale * a.y, scale * a.z }; }
SmVector3d kernelVector(const Vector& a) { return SmVector3d(a.x, a.y, a.z); }

Vector cross(const Vector& a, const Vector& b)
{
	return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x };
}

void requirePositive(double value, const char* what)
{
	if (!(value > 0) || !std::isfinite(value))
	{
		fail(std::string(what) + " must be more than 0, and it is " + number(value));
	}
}

// The cosine and sine of an angle in degrees, exact at every quarter turn, so that an
// arc that begins on an axis begins exactly there.
void turn(double degrees, double& cosine, double& sine)
{
	const double quarters = degrees / 90;
	if (quarters == std::floor(quarters))
	{
		static const double cosines[4] = { 1, 0, -1, 0 };
		static const double sines[4] = { 0, 1, 0, -1 };
		const int quarter = static_cast<int>(std::fmod(std::fmod(quarters, 4) + 4, 4));
		cosine = cosines[quarter];
		sine = sines[quarter];
		return;
	}
	const double radians = degrees * 3.14159265358979323846 / 180;
	cosine = std::cos(radians);
	sine = std::sin(radians);
}

// Moves a solid the kernel made at the origin about the z axis to stand at `from` about
// the direction `along`, of length 1. The frame is built from the direction itself and
// not from angles, so that a solid along a world axis is placed exactly.
void stand(SmBrep* brep, const Vector& from, const Vector& along)
{
	if (!(along.x == 0 && along.y == 0 && along.z == 1))
	{
		// The world axis the direction leans on least gives the frame's first direction.
		const double leanX = std::fabs(along.x), leanY = std::fabs(along.y), leanZ = std::fabs(along.z);
		const Vector axis = leanX <= leanY && leanX <= leanZ ? Vector{ 1, 0, 0 } : leanY <= leanZ ? Vector{ 0, 1, 0 } : Vector{ 0, 0, 1 };
		const double lean = axis.x * along.x + axis.y * along.y + axis.z * along.z;
		Vector first = axis + (-lean) * along;
		const double size = std::sqrt(first.x * first.x + first.y * first.y + first.z * first.z);
		first = (1 / size) * first;
		const Vector second = cross(along, first);
		SmAxis2Placement frame;
		check(frame.SetCanonical(SmPoint3d(0, 0, 0), kernelVector(first), kernelVector(second)), "SmAxis2Placement::SetCanonical");
		check(SmApiTransform(brep, frame), "SmApiTransform");
	}
	if (from.x != 0 || from.y != 0 || from.z != 0)
	{
		check(SmApiTranslate(brep, kernelVector(from)), "SmApiTranslate");
	}
}

// The line from one point to another as where it begins, its direction of length 1, and its length.
double axisOf(double fx, double fy, double fz, double tx, double ty, double tz, Vector& along)
{
	const Vector line = { tx - fx, ty - fy, tz - fz };
	const double size = std::sqrt(line.x * line.x + line.y * line.y + line.z * line.z);
	if (!(size > 1e-9) || !std::isfinite(size))
	{
		fail("its two ends are the same point");
	}
	along = (1 / size) * line;
	return size;
}

// The curves of an outline, which the kernel's sweeps copy and leave to their owner.
struct Curves
{
	SmTArray<SmCurve*> list;
	Curves() = default;
	Curves(const Curves&) = delete;
	Curves& operator=(const Curves&) = delete;
	~Curves()
	{
		for (ULONG i = 0; i < list.GetSize(); ++i)
		{
			delete list[i];
		}
	}
};

struct Plane
{
	Vector origin, u, v, normal;
};

Plane readPlane(const double* numbers)
{
	return {
		{ numbers[0], numbers[1], numbers[2] }, { numbers[3], numbers[4], numbers[5] },
		{ numbers[6], numbers[7], numbers[8] }, { numbers[9], numbers[10], numbers[11] }
	};
}

// Makes the curves of an outline in the plane, moved by `lift` along its normal, and
// checks that the pieces are whole and meet end to end.
void outlineCurves(const Plane& plane, const double* outline, int count, double lift, Curves& curves)
{
	if (count < 1)
	{
		fail("the outline has no piece");
	}
	const Vector base = plane.origin + lift * plane.normal;
	const auto at = [&](double u, double v) { return base + u * plane.u + v * plane.v; };
	// Where each piece begins and ends, in the plane.
	std::vector<double> ends(static_cast<size_t>(count) * 4);
	for (int i = 0; i < count; ++i)
	{
		const double* piece = outline + i * 6;
		double* end = &ends[static_cast<size_t>(i) * 4];
		const std::string which = "piece " + std::to_string(i + 1) + " of the outline";
		if (piece[0] == 0)
		{
			end[0] = piece[1];
			end[1] = piece[2];
			end[2] = piece[3];
			end[3] = piece[4];
			if (std::hypot(end[2] - end[0], end[3] - end[1]) < MEETS)
			{
				fail(which + " is a line with no length");
			}
			SmLine* line = nullptr;
			check(SmApiCreateLineSegment(kernelVector(at(end[0], end[1])), kernelVector(at(end[2], end[3])), line), "SmApiCreateLineSegment");
			curves.list.Add(line);
		}
		else if (piece[0] == 1)
		{
			const double radius = piece[3], start = piece[4], sweep = piece[5];
			if (!(radius > MEETS))
			{
				fail(which + " is an arc with no radius");
			}
			if (!(std::fabs(sweep) > 1e-9) || std::fabs(sweep) > 360 + 1e-9)
			{
				fail(which + " is an arc that turns by " + number(sweep) + " degrees, and an arc turns by more than 0 and at most 360");
			}
			const bool whole = std::fabs(sweep) > 360 - 1e-9;
			if (whole && count > 1)
			{
				fail(which + " is a whole circle, and a whole circle is the only piece of its outline");
			}
			double cosine, sine;
			turn(start, cosine, sine);
			end[0] = piece[1] + radius * cosine;
			end[1] = piece[2] + radius * sine;
			double endCosine, endSine;
			turn(start + sweep, endCosine, endSine);
			end[2] = piece[1] + radius * endCosine;
			end[3] = piece[2] + radius * endSine;
			// The arc is drawn in a frame of its own: from the frame's first direction,
			// which points at the arc's beginning, towards its second, which is the way the arc turns.
			const Vector first = cosine * plane.u + sine * plane.v;
			const Vector second = (sweep > 0 ? 1.0 : -1.0) * ((-sine) * plane.u + cosine * plane.v);
			SmAxis2Placement frame;
			check(frame.SetCanonical(kernelVector(at(piece[1], piece[2])), kernelVector(first), kernelVector(second)), "SmAxis2Placement::SetCanonical");
			SmBSplineCurve* arc = nullptr;
			check(SmBSplineCurve::CreateCircleSegment(*SmApiGetOrCreateContext(), 3, frame, radius, 0, whole ? 360 : std::fabs(sweep), SM_CO_QUADRATIC, arc), "SmBSplineCurve::CreateCircleSegment");
			curves.list.Add(arc);
		}
		else
		{
			fail(which + " is neither a line nor an arc");
		}
	}
	for (int i = 0; i < count; ++i)
	{
		const double* end = &ends[static_cast<size_t>(i) * 4];
		const double* next = &ends[static_cast<size_t>((i + 1) % count) * 4];
		if (std::hypot(next[0] - end[2], next[1] - end[3]) > MEETS)
		{
			fail("the outline is open: piece " + std::to_string(i + 1) + " does not end where piece " + std::to_string((i + 1) % count + 1) + " begins");
		}
	}
}

int kept(Owned& solid, const char* call)
{
	if (!solid.get())
	{
		fail(std::string("the kernel made no solid (") + call + ")");
	}
	return keep(solid.release());
}

}

extern "C"
{

int bh_box(double x0, double y0, double z0, double x1, double y1, double z1)
{
	return answer(0, [&] {
		if (!(x1 > x0) || !(y1 > y0) || !(z1 > z0))
		{
			fail("its second corner is not greater than its first along every axis");
		}
		Owned solid;
		check(SmApiCreateBox(SmVector3d(x0, y0, z0), x1 - x0, y1 - y0, z1 - z0, solid.slot()), "SmApiCreateBox");
		return kept(solid, "SmApiCreateBox");
	});
}

int bh_cylinder(double fx, double fy, double fz, double tx, double ty, double tz, double radius)
{
	return answer(0, [&] {
		requirePositive(radius, "its radius");
		Vector along;
		const double height = axisOf(fx, fy, fz, tx, ty, tz, along);
		Owned solid;
		check(SmApiCreateCylinder(SmVector3d(0, 0, 0), radius, height, solid.slot()), "SmApiCreateCylinder");
		stand(solid.get(), { fx, fy, fz }, along);
		return kept(solid, "SmApiCreateCylinder");
	});
}

int bh_cone(double fx, double fy, double fz, double tx, double ty, double tz, double radiusFrom, double radiusTo)
{
	return answer(0, [&] {
		if (!(radiusFrom >= 0) || !(radiusTo >= 0) || !(radiusFrom + radiusTo > 0) || !std::isfinite(radiusFrom + radiusTo))
		{
			fail("its two radii are " + number(radiusFrom) + " and " + number(radiusTo) + ", and neither may be less than 0 nor both be 0");
		}
		Vector along;
		const double height = axisOf(fx, fy, fz, tx, ty, tz, along);
		Owned solid;
		if (radiusFrom == radiusTo)
		{
			check(SmApiCreateCylinder(SmVector3d(0, 0, 0), radiusFrom, height, solid.slot()), "SmApiCreateCylinder");
		}
		else
		{
			check(SmApiCreateCone(SmVector3d(0, 0, 0), radiusFrom, radiusTo, height, solid.slot()), "SmApiCreateCone");
		}
		stand(solid.get(), { fx, fy, fz }, along);
		return kept(solid, "SmApiCreateCone");
	});
}

int bh_sphere(double cx, double cy, double cz, double radius)
{
	return answer(0, [&] {
		requirePositive(radius, "its radius");
		Owned solid;
		check(SmApiCreateSphere(SmVector3d(cx, cy, cz), radius, solid.slot()), "SmApiCreateSphere");
		return kept(solid, "SmApiCreateSphere");
	});
}

int bh_torus(double cx, double cy, double cz, double ax, double ay, double az, double radius, double tube)
{
	return answer(0, [&] {
		requirePositive(radius, "the radius of its ring");
		requirePositive(tube, "the radius of its tube");
		if (!(tube < radius))
		{
			fail("its tube, of radius " + number(tube) + ", is not thinner than its ring, of radius " + number(radius));
		}
		Vector along;
		axisOf(0, 0, 0, ax, ay, az, along);
		Owned solid;
		check(SmApiCreateTorus(SmVector3d(0, 0, 0), radius, tube, solid.slot()), "SmApiCreateTorus");
		stand(solid.get(), { cx, cy, cz }, along);
		return kept(solid, "SmApiCreateTorus");
	});
}

int bh_extrude(const double* plane, const double* outline, int count, double from, double to)
{
	return answer(0, [&] {
		const double least = from < to ? from : to;
		const double height = std::fabs(to - from);
		if (!(height > 1e-9) || !std::isfinite(height))
		{
			fail("it begins and ends at the same distance, " + number(from));
		}
		const Plane in = readPlane(plane);
		Curves curves;
		outlineCurves(in, outline, count, least, curves);
		Owned solid;
		check(SmApiCreateLinearSweep(curves.list, kernelVector(in.normal), height, TRUE, solid.slot()), "SmApiCreateLinearSweep");
		return kept(solid, "SmApiCreateLinearSweep");
	});
}

int bh_revolve(const double* plane, const double* outline, int count, int axis, double angle)
{
	return answer(0, [&] {
		if (axis != 0 && axis != 1)
		{
			fail("its axis is neither the plane's first direction nor its second");
		}
		if (!(std::fabs(angle) > 1e-9) || std::fabs(angle) > 360 + 1e-9)
		{
			fail("it turns by " + number(angle) + " degrees, and a solid turns by more than 0 and at most 360");
		}
		const Plane in = readPlane(plane);
		Curves curves;
		outlineCurves(in, outline, count, 0, curves);
		// A turn the other way is a turn about the opposite direction.
		const Vector about = (angle < 0 ? -1.0 : 1.0) * (axis == 0 ? in.u : in.v);
		const double turned = std::fabs(angle) > 360 ? 360 : std::fabs(angle);
		Owned solid;
		check(SmApiCreateRotationalSweep(curves.list, kernelVector(in.origin), kernelVector(about), turned, TRUE, solid.slot()), "SmApiCreateRotationalSweep");
		return kept(solid, "SmApiCreateRotationalSweep");
	});
}

}
