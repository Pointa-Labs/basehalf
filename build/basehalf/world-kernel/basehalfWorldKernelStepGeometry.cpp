/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The surfaces and the curves of a STEP file. A plane, a cylinder, a cone, a sphere
// and a torus are written as what they are, and so are a line, a circle and an
// ellipse; everything else is written as a B-spline with its knots, and with its
// weights where it has them.
//
// The kernel holds many plain surfaces in another form: what an outline leaves when
// it is pushed along a line or turned about one is a surface of extrusion or of
// revolution, and so is the round face of a rounded edge. Such a surface is written
// as the plain surface it is, found from the curve it was made of, so that a hole made
// by pushing a circle is a cylinder in the file and not a spline that happens to be
// round. Points of the kernel's surface are measured against the plain one first, and
// a surface that does not lie on it is written as the spline the kernel holds.

#include "basehalfWorldKernelStep.h"

#include <SmApiGeneral.h>
#include <SmApiQueries.h>
#include <SmApiSurfaces.h>
#include <SmAxis2Placement.h>
#include <SmBSplineCurve.h>
#include <SmBSplineSurface.h>
#include <SmCircle.h>
#include <SmCone.h>
#include <SmCrvOnSurf.h>
#include <SmCurve.h>
#include <SmCylinder.h>
#include <SmEdge.h>
#include <SmEllipse.h>
#include <SmFace.h>
#include <SmLine.h>
#include <SmOffsetSurface.h>
#include <SmPlane.h>
#include <SmSphere.h>
#include <SmSurfOfExtrusion.h>
#include <SmSurfOfRevolution.h>
#include <SmSurface.h>
#include <SmTol.h>
#include <SmTorus.h>

#include <algorithm>

namespace basehalf
{

namespace
{

const double PI = 3.14159265358979323846;

// Two directions of length 1 are the same when they differ by less than this.
const double SAME_DIRECTION = 1e-7;
// Two directions of length 1 are along or square to each other when they miss it by less than this.
const double SQUARE = 1e-12;
// A length below this, in millimetres, is taken for nothing.
const double NOTHING = 1e-9;
// A point of the kernel's surface lies on the plain surface it is written as when it
// is no farther from it than this for each millimetre of the surface's size: a
// hundred thousand times finer than what the file says two points may differ by.
const double ON_PLAIN = 1e-11;
// A spline that the kernel fitted to the line where two faces meet is that line when
// it is nowhere farther from it than this, in millimetres. The kernel fits to about a
// tenth of it.
const double FITTED = 1e-5;

// An object of the kernel that is made for the writing and deleted after it.
template <class Kind>
struct Temporary
{
	Kind* object = nullptr;
	Temporary() = default;
	Temporary(const Temporary&) = delete;
	Temporary& operator=(const Temporary&) = delete;
	~Temporary() { delete object; }
};

Triple triple(const SmVector3d& from)
{
	return { from.x, from.y, from.z };
}

Triple unit(const Triple& direction, const char* what)
{
	const double length = size(direction);
	if (!(length > 0) || !std::isfinite(length))
	{
		fail(std::string(what) + " has no direction");
	}
	return (1 / length) * direction;
}

// The frame of a plain surface or curve: its origin, the axis it turns about, and
// the two directions square to it.
struct Frame
{
	Triple origin, x, y, z;
};

Frame frameOf(const SmAxis2Placement& placement)
{
	return { triple(placement.GetOrigin()), triple(placement.GetXAxis()), triple(placement.GetYAxis()), triple(placement.GetZAxis()) };
}

// What points from the axis of a frame to a point, square to the axis.
Triple fromAxis(const Frame& frame, const Triple& point)
{
	const Triple offset = point - frame.origin;
	return offset - dot(offset, frame.z) * frame.z;
}

Triple pointOn(const SmCurve* curve, double parameter)
{
	SmPoint3d point;
	check(curve->EvaluatePoint(parameter, point), "SmCurve::EvaluatePoint");
	return triple(point);
}

Triple pointOn(const SmSurface* surface, double u, double v)
{
	SmPoint3d point;
	check(surface->EvaluatePoint(SmPoint2d(u, v), point), "SmSurface::EvaluatePoint");
	return triple(point);
}

std::string reals(const SmTArray<double>& values, ULONG from, ULONG count)
{
	std::string list = "(";
	for (ULONG i = 0; i < count; ++i)
	{
		list += (i ? "," : "") + real(values[from + i]);
	}
	return list + ")";
}

std::string wholes(const SmTArray<ULONG>& values)
{
	std::string list = "(";
	for (ULONG i = 0; i < values.GetSize(); ++i)
	{
		list += (i ? "," : "") + std::to_string(values[i]);
	}
	return list + ")";
}

// Weights that are all the same change nothing, and the spline is written without them.
bool weighs(const SmTArray<double>& weights)
{
	for (ULONG i = 1; i < weights.GetSize(); ++i)
	{
		if (weights[i] != weights[0])
		{
			return true;
		}
	}
	return false;
}

// The knots must hold one more than the points and the degree together, or a reader
// cannot build the spline.
void checkKnots(const SmTArray<ULONG>& multiplicities, const SmTArray<double>& knots, ULONG points, ULONG degree, const char* what)
{
	ULONG total = 0;
	for (ULONG i = 0; i < multiplicities.GetSize(); ++i)
	{
		total += multiplicities[i];
	}
	if (multiplicities.GetSize() != knots.GetSize() || total != points + degree + 1)
	{
		fail(std::string(what) + " has " + std::to_string(total) + " knots for " + std::to_string(points) + " points of degree " + std::to_string(degree));
	}
}

// --- what a curve is

// A line or a circle, however the kernel holds it.
struct PlainCurve
{
	enum Kind { None, Line, Circle };
	Kind kind = None;
	// A line: one of its points and its direction, of length 1.
	Triple point = { 0, 0, 0 }, direction = { 0, 0, 0 };
	// A circle: its centre, the axis it turns about, and its radius.
	Frame frame = { { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 } };
	double radius = 0;
};

PlainCurve plainCurveOf(const SmCurve* curve, const SmExtent1d& interval, bool again = true)
{
	PlainCurve plain;
	const SM_TYPE type = curve->GetType();
	if (type == SmLine_TYPE)
	{
		SmPoint3d point;
		SmVector3d along;
		double scale = 0;
		SmExtent1d domain;
		check(static_cast<const SmLine*>(curve)->GetCanonical(point, along, scale, domain), "SmLine::GetCanonical");
		plain.kind = PlainCurve::Line;
		plain.point = triple(point);
		plain.direction = unit(triple(along), "a line");
		return plain;
	}
	if (type == SmCircle_TYPE)
	{
		SmAxis2Placement placement;
		check(static_cast<const SmCircle*>(curve)->GetCanonical(placement, plain.radius), "SmCircle::GetCanonical");
		plain.kind = PlainCurve::Circle;
		plain.frame = frameOf(placement);
		return plain;
	}
	if (type == SmEllipse_TYPE || !curve->IsKindOf(SmBSplineCurve_TYPE))
	{
		return plain;
	}
	// The kernel knows a spline of two points for a line, and one of degree 2 with
	// the weights of an arc for a circle.
	if (again)
	{
		Temporary<SmCurve> found;
		if (curve->CreateAnalyticCurve(*SmApiGetOrCreateContext(), interval, found.object) == SM_SUCCESS && found.object)
		{
			const SM_TYPE foundType = found.object->GetType();
			if (foundType == SmLine_TYPE || foundType == SmCircle_TYPE)
			{
				return plainCurveOf(found.object, interval, false);
			}
		}
	}
	// A spline of any degree whose points all lie on one line is that line: the edge
	// of a flat cut is held so.
	ULONG dimension = 0, degree = 0;
	SmTArray<SmPoint3d> points;
	SmBSplineCurveForm form;
	SmTArray<ULONG> multiplicities;
	SmTArray<double> knots, weights;
	SmKnotType knotType;
	if (static_cast<const SmBSplineCurve*>(curve)->GetCanonical(dimension, degree, points, form, multiplicities, knots, knotType, weights) != SM_SUCCESS || points.GetSize() < 2)
	{
		return plain;
	}
	const Triple first = triple(points[0]);
	const Triple chord = triple(points[points.GetSize() - 1]) - first;
	const double length = size(chord);
	if (!(length > NOTHING))
	{
		return plain;
	}
	const Triple along = (1 / length) * chord;
	for (ULONG i = 1; i + 1 < points.GetSize(); ++i)
	{
		const Triple offset = triple(points[i]) - first;
		if (size(offset - dot(offset, along) * along) > ON_PLAIN * (1 + length))
		{
			return plain;
		}
	}
	plain.kind = PlainCurve::Line;
	plain.point = first;
	plain.direction = along;
	return plain;
}

// --- what a surface is

// A plane, a cylinder, a cone, a sphere or a torus, however the kernel holds it.
struct Plain
{
	enum Kind { None, Plane, Cylinder, Cone, Sphere, Torus };
	Kind kind = None;
	// The origin lies on the axis, and z is the axis; for a plane z is its direction.
	Frame frame = { { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 } };
	// The radius of a cylinder or a sphere, of a cone at its origin, and of the ring of a torus.
	double radius = 0;
	// Of a cone, how much its radius grows for each length along its axis; of a torus, the radius of its tube.
	double other = 0;
	// Where the kernel's own surface begins its turn about the axis, where the kernel says it.
	bool hasStart = false;
	Triple start = { 0, 0, 0 };
};

// The surface the kernel holds as one of its own plain kinds.
Plain plainOf(const SmSurface* surface)
{
	Plain plain;
	const SM_TYPE type = surface->GetType();
	SmAxis2Placement placement;
	if (type == SmPlane_TYPE)
	{
		check(static_cast<const SmPlane*>(surface)->GetCanonical(placement), "SmPlane::GetCanonical");
		plain.kind = Plain::Plane;
	}
	else if (type == SmCylinder_TYPE)
	{
		check(static_cast<const SmCylinder*>(surface)->GetCanonical(placement, plain.radius), "SmCylinder::GetCanonical");
		plain.kind = Plain::Cylinder;
	}
	else if (type == SmCone_TYPE)
	{
		double degrees = 0;
		check(static_cast<const SmCone*>(surface)->GetCanonical(placement, plain.radius, degrees), "SmCone::GetCanonical");
		plain.kind = degrees == 0 ? Plain::Cylinder : Plain::Cone;
		plain.other = degrees == 0 ? 0 : std::tan(degrees * PI / 180);
	}
	else if (type == SmSphere_TYPE)
	{
		check(static_cast<const SmSphere*>(surface)->GetCanonical(placement, plain.radius), "SmSphere::GetCanonical");
		plain.kind = Plain::Sphere;
	}
	else if (type == SmTorus_TYPE)
	{
		check(static_cast<const SmTorus*>(surface)->GetCanonical(placement, plain.radius, plain.other), "SmTorus::GetCanonical");
		plain.kind = Plain::Torus;
	}
	else
	{
		return plain;
	}
	plain.frame = frameOf(placement);
	if (plain.kind != Plain::Plane)
	{
		// The kernel counts the turn in degrees from the frame's own direction. A turn
		// that begins there is exactly that direction, and not one beside it.
		const double angle = surface->GetSTEPUVDomain().GetMin().x;
		plain.start = angle == 0 ? plain.frame.x : std::cos(angle * PI / 180) * plain.frame.x + std::sin(angle * PI / 180) * plain.frame.y;
		plain.hasStart = true;
	}
	return plain;
}

// A surface made by pushing a curve along a line: a plane where the curve is a
// line, and a cylinder where it is a circle about the line's direction.
Plain plainOfExtrusion(const SmSurfOfExtrusion* swept)
{
	Plain plain;
	const SmBSplineCurve* generator = swept->GetGenCurve();
	const Triple pushed = triple(swept->GetExtrusionVector());
	if (!generator || !(size(pushed) > 0))
	{
		return plain;
	}
	const Triple along = (1 / size(pushed)) * pushed;
	const PlainCurve curve = plainCurveOf(generator, generator->GetNaturalInterval());
	if (curve.kind == PlainCurve::Line)
	{
		const Triple normal = cross(curve.direction, along);
		if (size(normal) > SAME_DIRECTION)
		{
			plain.kind = Plain::Plane;
			plain.frame.origin = curve.point;
			plain.frame.z = (1 / size(normal)) * normal;
			plain.frame.x = curve.direction;
			plain.frame.y = cross(plain.frame.z, plain.frame.x);
		}
	}
	else if (curve.kind == PlainCurve::Circle && size(cross(curve.frame.z, along)) < SQUARE)
	{
		plain.kind = Plain::Cylinder;
		plain.frame = curve.frame;
		plain.radius = curve.radius;
	}
	return plain;
}

// A surface made by turning a curve about an axis in the curve's plane. A line gives
// a cylinder, a cone or a plane; a circle gives a sphere where its centre is on the
// axis and a torus where the whole circle is beside the axis.
Plain plainOfRevolution(const SmSurfOfRevolution* turned)
{
	Plain plain;
	const SmBSplineCurve* generator = turned->GetGenCurve();
	if (!generator)
	{
		return plain;
	}
	const Frame frame = frameOf(turned->GetPosition());
	const PlainCurve curve = plainCurveOf(generator, generator->GetNaturalInterval());
	if (curve.kind == PlainCurve::Line)
	{
		const double climbs = dot(curve.direction, frame.z);
		const Triple outwards = curve.direction - climbs * frame.z;
		const Triple fromFirst = fromAxis(frame, curve.point);
		const Triple fromSecond = fromAxis(frame, curve.point + curve.direction);
		// The line and the axis must lie in one plane.
		if (size(cross(fromFirst, outwards)) > SQUARE * (1 + size(fromFirst)))
		{
			return plain;
		}
		plain.frame = frame;
		plain.frame.origin = frame.origin + dot(curve.point - frame.origin, frame.z) * frame.z;
		if (size(outwards) < SQUARE)
		{
			plain.kind = Plain::Cylinder;
			plain.radius = size(fromFirst);
		}
		else if (std::fabs(climbs) < SQUARE)
		{
			plain.kind = Plain::Plane;
		}
		else
		{
			// The radius along the line, counted on the side of the axis the line begins on.
			const Triple side = size(fromFirst) > NOTHING ? (1 / size(fromFirst)) * fromFirst : (1 / size(fromSecond)) * fromSecond;
			plain.kind = Plain::Cone;
			plain.radius = dot(fromFirst, side);
			plain.other = (dot(fromSecond, side) - plain.radius) / climbs;
		}
	}
	else if (curve.kind == PlainCurve::Circle)
	{
		const Triple centre = curve.frame.origin;
		const double ring = size(fromAxis(frame, centre));
		if (std::fabs(dot(curve.frame.z, frame.z)) > SQUARE || std::fabs(dot(centre - frame.origin, curve.frame.z)) > NOTHING * (1 + ring))
		{
			return plain;
		}
		plain.frame = frame;
		if (ring < NOTHING)
		{
			plain.kind = Plain::Sphere;
			plain.frame.origin = centre;
			plain.radius = curve.radius;
		}
		else if (ring > curve.radius * (1 + SAME_DIRECTION))
		{
			plain.kind = Plain::Torus;
			plain.frame.origin = frame.origin + dot(centre - frame.origin, frame.z) * frame.z;
			plain.radius = ring;
			plain.other = curve.radius;
		}
	}
	return plain;
}

// How far a point is from a plain surface.
double offPlain(const Plain& plain, const Triple& point)
{
	const Triple offset = point - plain.frame.origin;
	const double height = dot(offset, plain.frame.z);
	const double out = size(fromAxis(plain.frame, point));
	switch (plain.kind)
	{
	case Plain::Plane: return std::fabs(height);
	case Plain::Cylinder: return std::fabs(out - plain.radius);
	case Plain::Cone: return std::fabs(out - std::fabs(plain.radius + height * plain.other)) / std::sqrt(1 + plain.other * plain.other);
	case Plain::Sphere: return std::fabs(size(offset) - plain.radius);
	case Plain::Torus: return std::fabs(std::hypot(out - plain.radius, height) - plain.other);
	default: return 0;
	}
}

// Whether the kernel's surface lies on the plain surface it was taken for: 36 of its
// points, over all of it, are measured.
bool liesOn(const Plain& plain, const SmSurface* held)
{
	const SmExtent2d domain = held->GetNaturalUVDomain();
	const double u0 = domain.GetMin().x, u1 = domain.GetMax().x, v0 = domain.GetMin().y, v1 = domain.GetMax().y;
	if (!std::isfinite(u0) || !std::isfinite(u1) || !std::isfinite(v0) || !std::isfinite(v1) || std::fabs(u1 - u0) > 1e30 || std::fabs(v1 - v0) > 1e30)
	{
		return false;
	}
	for (int i = 0; i <= 5; ++i)
	{
		for (int j = 0; j <= 5; ++j)
		{
			SmPoint3d point;
			if (held->EvaluatePoint(SmPoint2d(u0 + (u1 - u0) * i / 5, v0 + (v1 - v0) * j / 5), point) != SM_SUCCESS)
			{
				return false;
			}
			const Triple at = triple(point);
			if (!(offPlain(plain, at) <= ON_PLAIN * (1 + size(at - plain.frame.origin))))
			{
				return false;
			}
		}
	}
	return true;
}

// The plain surface a spline of the kernel is, or none.
Plain recognised(SmSurface* held)
{
	Plain plain;
	const SM_TYPE type = held->GetType();
	if (type == SmSurfOfExtrusion_TYPE)
	{
		plain = plainOfExtrusion(static_cast<const SmSurfOfExtrusion*>(held));
	}
	else if (type == SmSurfOfRevolution_TYPE)
	{
		plain = plainOfRevolution(static_cast<const SmSurfOfRevolution*>(held));
	}
	else if (type == SmBSplineSurface_TYPE)
	{
		// The kernel itself knows some splines for a plane, a cone or a sphere.
		Temporary<SmSurface> found;
		if (held->CopyAndAddAnalytics(*SmApiGetOrCreateContext(), found.object) == SM_SUCCESS && found.object)
		{
			plain = plainOf(found.object);
			// The copy turns from where the kernel chose, which need not be where the spline does.
			plain.hasStart = false;
		}
	}
	if (plain.kind != Plain::None && !liesOn(plain, held))
	{
		plain.kind = Plain::None;
	}
	return plain;
}

// Where a round surface is written to begin its turn about its axis, and the points
// of the face's edges that close the surface the other way.
//
// A face that goes all the way around a round surface has an edge where it meets
// itself, and that edge is twice in the face's outline. A reader takes such an edge
// for the place where the surface's own turn begins and ends, so the surface is
// written to begin its turn at that edge. A face that goes only part of the way has no
// such edge, and its surface begins where the kernel's begins, which the face does not cross.
struct Turn
{
	Triple start;
	std::vector<Triple> across;
};

Turn turnOf(SmFace* face, const SmSurface* held, const Plain& plain)
{
	const Frame& frame = plain.frame;
	Turn turn;
	turn.start = frame.x;
	if (plain.hasStart)
	{
		turn.start = plain.start;
	}
	else
	{
		// The spline's own beginning within the face: of its two directions, the one
		// along which a point goes around the axis is the turn.
		const SmExtent2d whole = held->GetNaturalUVDomain();
		const SmExtent2d part = face->GetUVDomain();
		const double u0 = std::fmax(whole.GetMin().x, std::fmin(part.GetMin().x, whole.GetMax().x));
		const double u1 = std::fmin(whole.GetMax().x, std::fmax(part.GetMax().x, whole.GetMin().x));
		const double v0 = std::fmax(whole.GetMin().y, std::fmin(part.GetMin().y, whole.GetMax().y));
		const double v1 = std::fmin(whole.GetMax().y, std::fmax(part.GetMax().y, whole.GetMin().y));
		const Triple first = fromAxis(frame, pointOn(held, u0, 0.5 * (v0 + v1)));
		const Triple middle = fromAxis(frame, pointOn(held, 0.5 * (u0 + u1), 0.5 * (v0 + v1)));
		const Triple other = fromAxis(frame, pointOn(held, 0.5 * (u0 + u1), v0));
		if (size(first) > NOTHING && size(middle) > NOTHING && size((1 / size(first)) * first - (1 / size(middle)) * middle) > SAME_DIRECTION)
		{
			turn.start = (1 / size(first)) * first;
		}
		else if (size(other) > NOTHING)
		{
			turn.start = (1 / size(other)) * other;
		}
		// A beginning on one of the frame's own directions is exactly that direction.
		const Triple own[4] = { frame.x, frame.y, -1.0 * frame.x, -1.0 * frame.y };
		for (const Triple& direction : own)
		{
			if (size(turn.start - direction) < SQUARE)
			{
				turn.start = direction;
			}
		}
	}
	SmTArray<SmEdge*> edges;
	face->GetEdges(edges);
	for (ULONG i = 0; i < edges.GetSize(); ++i)
	{
		SmEdge* edge = edges[i];
		if (edge->GetNumberFaceOccurances(face) < 2 || !edge->GetCurve())
		{
			continue;
		}
		const SmExtent1d interval = edge->GetInterval();
		const double length = interval.GetMax() - interval.GetMin();
		const Triple first = pointOn(edge->GetCurve(), interval.GetMin() + 0.3 * length);
		const Triple second = pointOn(edge->GetCurve(), interval.GetMin() + 0.7 * length);
		const Triple fromFirst = fromAxis(frame, first), fromSecond = fromAxis(frame, second);
		// An edge that stays at one angle about the axis is where the turn closes.
		if (size(fromFirst) > NOTHING && size(fromSecond) > NOTHING && size((1 / size(fromFirst)) * fromFirst - (1 / size(fromSecond)) * fromSecond) < SAME_DIRECTION)
		{
			const Triple seam = (1 / size(fromFirst)) * fromFirst;
			if (size(seam - turn.start) > SAME_DIRECTION)
			{
				turn.start = seam;
			}
		}
		else
		{
			turn.across.push_back(first);
		}
	}
	return turn;
}

// Writes a plain surface, and answers 0 for one that STEP cannot say.
int writePlain(StepText& text, SmFace* face, const SmSurface* held, Plain plain, const Triple& at, Triple& direction)
{
	Frame& frame = plain.frame;
	if (plain.kind == Plain::Plane)
	{
		direction = unit(frame.z, "a plane");
		return text.add("PLANE(''," + ref(stepFrame(text, frame.origin, frame.z, frame.x)) + ")");
	}
	const Turn turn = turnOf(face, held, plain);
	if (plain.kind == Plain::Cylinder)
	{
		direction = unit(fromAxis(frame, at), "a cylinder at a point of its face");
		return text.add("CYLINDRICAL_SURFACE(''," + ref(stepFrame(text, frame.origin, frame.z, turn.start)) + "," + real(plain.radius) + ")");
	}
	if (plain.kind == Plain::Cone)
	{
		// A cone is written with the radius it has at its origin and the angle between
		// its side and its axis, and it widens along its axis. The kernel's cone may
		// narrow along its axis, or have its tip at its origin; it is then written
		// from the other end.
		double radius = plain.radius, slope = plain.other;
		if (slope < 0)
		{
			frame.z = -1.0 * frame.z;
			slope = -slope;
		}
		// The radius of the cone at the height of the face's point is more than 0 on
		// the half of the cone the face lies on.
		const double height = dot(at - frame.origin, frame.z);
		if (!(radius > NOTHING) || !(radius + height * slope > NOTHING))
		{
			// The tip, and from it the half of the cone the face lies on.
			const Triple tip = frame.origin - (radius / slope) * frame.z;
			if (dot(at - tip, frame.z) < 0)
			{
				frame.z = -1.0 * frame.z;
			}
			const double above = dot(at - tip, frame.z);
			frame.origin = tip + above * frame.z;
			radius = above * slope;
			if (!(radius > NOTHING))
			{
				fail("a face of a cone has its inner point at the cone's tip");
			}
		}
		const Triple out = unit(fromAxis(frame, at), "a cone at a point of its face");
		direction = unit(out - slope * frame.z, "a cone");
		return text.add("CONICAL_SURFACE(''," + ref(stepFrame(text, frame.origin, frame.z, turn.start)) + "," + real(radius) + "," + real(std::atan(slope)) + ")");
	}
	if (plain.kind == Plain::Sphere)
	{
		direction = unit(at - frame.origin, "a sphere at a point of its face");
		return text.add("SPHERICAL_SURFACE(''," + ref(stepFrame(text, frame.origin, frame.z, turn.start)) + "," + real(plain.radius) + ")");
	}
	if (plain.kind == Plain::Torus)
	{
		// A torus closes twice: about its axis, and around its tube. STEP begins the
		// turn around the tube on the outside of the ring and gives no way to say
		// otherwise, so a face that closes around the tube anywhere else cannot be
		// written as a torus, and is written as the spline the kernel holds.
		const double ring = plain.radius, tube = plain.other;
		for (const Triple& point : turn.across)
		{
			const double fromRing = size(fromAxis(frame, point)) - (ring + tube);
			const double above = dot(point - frame.origin, frame.z);
			if (std::fabs(fromRing) > SAME_DIRECTION * (ring + tube) || std::fabs(above) > SAME_DIRECTION * (ring + tube))
			{
				return 0;
			}
		}
		const Triple out = unit(fromAxis(frame, at), "a torus at a point of its face");
		direction = unit(at - (frame.origin + ring * out), "a torus at a point of its face");
		return text.add("TOROIDAL_SURFACE(''," + ref(stepFrame(text, frame.origin, frame.z, turn.start)) + "," + real(ring) + "," + real(tube) + ")");
	}
	return 0;
}

int writeSplineSurface(StepText& text, SmSurface* held, const Triple& at, Triple& direction, StepCounts& counts)
{
	const SmContext& context = *SmApiGetOrCreateContext();
	Temporary<SmBSplineSurface> spline;
	if (held->IsKindOf(SmBSplineSurface_TYPE))
	{
		// A surface of extrusion or of revolution holds its spline; the copy is that spline alone.
		spline.object = new (context) SmBSplineSurface(*static_cast<SmBSplineSurface*>(held));
	}
	else if (held->GetType() == SmOffsetSurface_TYPE)
	{
		// A surface at a distance from another has no exact spline; the kernel fits one.
		const SmOffsetSurface* offset = static_cast<SmOffsetSurface*>(held);
		SmSurface* base = offset->GetBaseSurface();
		if (!base || !base->IsKindOf(SmBSplineSurface_TYPE))
		{
			fail("a face lies on a surface at a distance from one that is no spline, which cannot be written");
		}
		check(static_cast<SmBSplineSurface*>(base)->ApproximateOffsetSurface(context, offset->GetOffsetDistance(), SmTol::GetApproxTol3d(&context), spline.object, 1), "SmBSplineSurface::ApproximateOffsetSurface");
		++counts.approximatedSurfaces;
	}
	if (!spline.object)
	{
		fail("a face lies on a surface of a kind that cannot be written (kind " + std::to_string(held->GetType()) + ")");
	}

	ULONG degreeU = 0, degreeV = 0;
	SmTArray<SmPoint3d> points;
	SmBSplineSurfaceForm form;
	SmTArray<ULONG> multiplicitiesU, multiplicitiesV;
	SmTArray<double> knotsU, knotsV, weights;
	SmKnotType knotType;
	check(spline.object->GetCanonical(degreeU, degreeV, points, form, multiplicitiesU, multiplicitiesV, knotsU, knotsV, knotType, weights), "SmBSplineSurface::GetCanonical");
	const ULONG countU = spline.object->GetNumberControlPoints(SM_SP_U);
	const ULONG countV = spline.object->GetNumberControlPoints(SM_SP_V);
	if (countU * countV != points.GetSize() || countU == 0 || countV == 0)
	{
		fail("a spline surface has " + std::to_string(points.GetSize()) + " points for a net of " + std::to_string(countU) + " by " + std::to_string(countV));
	}
	checkKnots(multiplicitiesU, knotsU, countU, degreeU, "a spline surface");
	checkKnots(multiplicitiesV, knotsV, countV, degreeV, "a spline surface");

	// The points row by row: the kernel keeps them in the order STEP lists them.
	std::string net = "(";
	for (ULONG u = 0; u < countU; ++u)
	{
		std::vector<int> row;
		for (ULONG v = 0; v < countV; ++v)
		{
			row.push_back(stepPoint(text, triple(points[u * countV + v])));
		}
		net += (u ? "," : "") + refs(row);
	}
	net += ")";
	const std::string shape = std::to_string(degreeU) + "," + std::to_string(degreeV) + "," + net + ",.UNSPECIFIED.,.U.,.U.,.U.";
	const std::string knots = wholes(multiplicitiesU) + "," + wholes(multiplicitiesV) + "," + reals(knotsU, 0, knotsU.GetSize()) + "," + reals(knotsV, 0, knotsV.GetSize()) + ",.UNSPECIFIED.";
	int entity = 0;
	if (weights.GetSize() == points.GetSize() && weighs(weights))
	{
		std::string rows = "(";
		for (ULONG u = 0; u < countU; ++u)
		{
			rows += (u ? "," : "") + reals(weights, u * countV, countV);
		}
		rows += ")";
		entity = text.add("(BOUNDED_SURFACE() B_SPLINE_SURFACE(" + shape + ") B_SPLINE_SURFACE_WITH_KNOTS(" + knots + ") GEOMETRIC_REPRESENTATION_ITEM() RATIONAL_B_SPLINE_SURFACE(" + rows + ") REPRESENTATION_ITEM('') SURFACE())");
	}
	else
	{
		entity = text.add("B_SPLINE_SURFACE_WITH_KNOTS(''," + shape + "," + knots + ")");
	}

	// The direction of the spline at the face's point is that of its own two directions there.
	SmPoint3d onSurface;
	SmTArray<SmPoint2d> parameters;
	double distance = 0;
	check(SmApiSurfaceClosestPoint(spline.object, SmPoint3d(at.x, at.y, at.z), onSurface, parameters, distance), "SmApiSurfaceClosestPoint");
	SmVector3d normal;
	check(SmApiEvaluateSurfaceNormal(spline.object, parameters[0], normal), "SmApiEvaluateSurfaceNormal");
	direction = unit(triple(normal), "a spline surface at a point of its face");
	return entity;
}

// --- curves

// The plain surface a face lies on, or none.
Plain plainOfFace(const SmFace* face)
{
	SmSurface* held = face->GetSurface();
	if (!held)
	{
		return Plain();
	}
	const Plain plain = plainOf(held);
	return plain.kind == Plain::None && held->IsKindOf(SmBSplineSurface_TYPE) ? recognised(held) : plain;
}

// The circle in which the two faces of an edge meet, where one face is a plane and the
// other is round about the plane's own direction: the rim of a hole, or of a hollowed
// body. Hollowing and rounding leave such an edge as a spline the kernel fitted, of
// many points and a little beside the circle. Both faces are written as the exact
// surfaces they are, so the edge is written as the exact circle they meet in, once the
// kernel's spline is found to lie along it.
bool meetInCircle(SmEdge* edge, const SmCurve* held, double from, double to, Frame& frame, double& radius)
{
	SmTArray<SmFace*> faces;
	edge->GetFaces(faces);
	if (faces.GetSize() != 2)
	{
		return false;
	}
	Plain flat = plainOfFace(faces[0]), round = plainOfFace(faces[1]);
	if (round.kind == Plain::Plane)
	{
		std::swap(flat, round);
	}
	if (flat.kind != Plain::Plane || round.kind == Plain::Plane || round.kind == Plain::None || size(cross(flat.frame.z, round.frame.z)) > SQUARE)
	{
		return false;
	}
	const Triple axis = round.frame.z;
	const double height = dot(flat.frame.origin - round.frame.origin, axis);
	const Triple centre = round.frame.origin + height * axis;
	const Triple begins = pointOn(held, from + 0.5 * (to - from));
	const double out = size(fromAxis(round.frame, begins));
	switch (round.kind)
	{
	case Plain::Cylinder:
		radius = round.radius;
		break;
	case Plain::Cone:
		radius = std::fabs(round.radius + height * round.other);
		break;
	case Plain::Sphere:
		radius = std::sqrt(std::fmax(0.0, round.radius * round.radius - height * height));
		break;
	case Plain::Torus:
	{
		// A plane across a torus meets it in two circles; the edge is along the nearer one.
		const double reach = std::sqrt(std::fmax(0.0, round.other * round.other - height * height));
		radius = std::fabs(out - (round.radius + reach)) < std::fabs(out - (round.radius - reach)) ? round.radius + reach : round.radius - reach;
		break;
	}
	default:
		return false;
	}
	if (!(radius > NOTHING) || !(out > NOTHING))
	{
		return false;
	}
	frame.origin = centre;
	frame.z = axis;
	const int samples = 64;
	for (int i = 0; i <= samples; ++i)
	{
		const Triple point = pointOn(held, from + (to - from) * i / samples);
		const Triple across = fromAxis(frame, point);
		if (!(std::hypot(dot(point - centre, axis), size(across) - radius) <= FITTED))
		{
			return false;
		}
	}
	// The circle's angles are counted from where the edge begins.
	const Triple first = fromAxis(frame, pointOn(held, from));
	frame.x = (1 / size(first)) * first;
	frame.y = cross(frame.z, frame.x);
	return true;
}

int writeSplineCurve(StepText& text, const SmBSplineCurve* spline)
{
	ULONG dimension = 0, degree = 0;
	SmTArray<SmPoint3d> points;
	SmBSplineCurveForm form;
	SmTArray<ULONG> multiplicities;
	SmTArray<double> knots, weights;
	SmKnotType knotType;
	check(spline->GetCanonical(dimension, degree, points, form, multiplicities, knots, knotType, weights), "SmBSplineCurve::GetCanonical");
	if (points.GetSize() == 0)
	{
		fail("a spline curve has no point");
	}
	checkKnots(multiplicities, knots, points.GetSize(), degree, "a spline curve");
	std::vector<int> polygon;
	for (ULONG i = 0; i < points.GetSize(); ++i)
	{
		polygon.push_back(stepPoint(text, triple(points[i])));
	}
	const std::string shape = std::to_string(degree) + "," + refs(polygon) + ",.UNSPECIFIED.,.U.,.U.";
	const std::string knotted = wholes(multiplicities) + "," + reals(knots, 0, knots.GetSize()) + ",.UNSPECIFIED.";
	if (weights.GetSize() == points.GetSize() && weighs(weights))
	{
		return text.add("(BOUNDED_CURVE() B_SPLINE_CURVE(" + shape + ") B_SPLINE_CURVE_WITH_KNOTS(" + knotted + ") CURVE() GEOMETRIC_REPRESENTATION_ITEM() RATIONAL_B_SPLINE_CURVE(" + reals(weights, 0, weights.GetSize()) + ") REPRESENTATION_ITEM(''))");
	}
	return text.add("B_SPLINE_CURVE_WITH_KNOTS(''," + shape + "," + knotted + ")");
}

// Whether an edge runs the way angles are counted about the axis of the frame its
// curve lies in. Two points of the edge a fifth of it apart say it: they are less
// than half a turn apart.
bool turnsWithFrame(const Frame& frame, const SmCurve* held, double from, double to)
{
	const Triple earlier = pointOn(held, from + 0.4 * (to - from)), later = pointOn(held, from + 0.6 * (to - from));
	return dot(cross(earlier - frame.origin, later - frame.origin), frame.z) > 0;
}

}

int faceSurface(const SmFace* face, double numbers[8])
{
	const Plain plain = plainOfFace(face);
	if (plain.kind == Plain::None)
	{
		return 0;
	}
	const double values[8] = { plain.frame.origin.x, plain.frame.origin.y, plain.frame.origin.z, plain.frame.z.x, plain.frame.z.y, plain.frame.z.z, plain.radius, plain.other };
	std::copy(values, values + 8, numbers);
	return faceKind(face);
}

int faceKind(const SmFace* face)
{
	switch (plainOfFace(face).kind)
	{
		case Plain::Plane: return 1;
		case Plain::Cylinder: return 2;
		case Plain::Cone: return 3;
		case Plain::Sphere: return 4;
		case Plain::Torus: return 5;
		default: return 0;
	}
}

int writeSurface(StepText& text, SmFace* face, const Triple& at, Triple& direction, StepCounts& counts)
{
	SmSurface* held = face->GetSurface();
	if (!held)
	{
		fail("a face of the body has no surface");
	}
	Plain plain = plainOf(held);
	if (plain.kind == Plain::None && held->IsKindOf(SmBSplineSurface_TYPE))
	{
		plain = recognised(held);
	}
	int entity = 0;
	if (plain.kind != Plain::None)
	{
		entity = writePlain(text, face, held, plain, at, direction);
	}
	if (entity == 0)
	{
		entity = writeSplineSurface(text, held, at, direction, counts);
	}
	return entity;
}

StepCurve writeCurve(StepText& text, SmEdge* edge, StepCounts& counts)
{
	SmCurve* held = edge->GetCurve();
	if (!held)
	{
		fail("an edge of the body has no curve");
	}
	const SmContext& context = *SmApiGetOrCreateContext();
	const SmExtent1d interval = edge->GetInterval();
	const double from = interval.GetMin(), to = interval.GetMax();
	const PlainCurve plain = plainCurveOf(held, interval);
	if (plain.kind == PlainCurve::Line)
	{
		// The line is written from where the edge begins, in the direction the edge runs.
		const Triple begin = pointOn(held, from), end = pointOn(held, to);
		const Triple direction = dot(plain.direction, end - begin) < 0 ? -1.0 * plain.direction : plain.direction;
		const int vector = text.add("VECTOR(''," + ref(stepDirection(text, direction)) + ",1.)");
		return { text.add("LINE(''," + ref(stepPoint(text, begin)) + "," + ref(vector) + ")"), true };
	}
	if (plain.kind == PlainCurve::Circle)
	{
		const Frame& frame = plain.frame;
		return { text.add("CIRCLE(''," + ref(stepFrame(text, frame.origin, frame.z, frame.x)) + "," + real(plain.radius) + ")"), turnsWithFrame(frame, held, from, to) };
	}
	if (held->GetType() == SmEllipse_TYPE)
	{
		SmAxis2Placement placement;
		double first = 0, second = 0;
		check(static_cast<const SmEllipse*>(held)->GetCanonical(placement, first, second), "SmEllipse::GetCanonical");
		Frame frame = frameOf(placement);
		const bool along = turnsWithFrame(frame, held, from, to);
		if (first == second)
		{
			return { text.add("CIRCLE(''," + ref(stepFrame(text, frame.origin, frame.z, frame.x)) + "," + real(first) + ")"), along };
		}
		// An ellipse is written with its longer half first, along the frame's own direction.
		if (first < second)
		{
			const Triple longer = frame.y;
			frame.y = -1.0 * frame.x;
			frame.x = longer;
			std::swap(first, second);
		}
		return { text.add("ELLIPSE(''," + ref(stepFrame(text, frame.origin, frame.z, frame.x)) + "," + real(first) + "," + real(second) + ")"), along };
	}

	Temporary<SmBSplineCurve> spline;
	if (held->IsKindOf(SmBSplineCurve_TYPE))
	{
		Frame frame = { { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 } };
		double radius = 0;
		if (meetInCircle(edge, held, from, to, frame, radius))
		{
			return { text.add("CIRCLE(''," + ref(stepFrame(text, frame.origin, frame.z, frame.x)) + "," + real(radius) + ")"), turnsWithFrame(frame, held, from, to) };
		}
		spline.object = new (context) SmBSplineCurve(*static_cast<SmBSplineCurve*>(held));
		// Only the part of the curve that the edge uses is written, so that a reader
		// need not find the edge's ends on a longer curve.
		const SmExtent1d whole = spline.object->GetNaturalInterval();
		const double slack = 1e-12 * (std::fabs(whole.GetMax() - whole.GetMin()) + 1);
		if (from > whole.GetMin() + slack || to < whole.GetMax() - slack)
		{
			SmExtent1d part(from, to);
			check(spline.object->Trim(part), "SmBSplineCurve::Trim");
		}
	}
	else if (held->IsKindOf(SmCrvOnSurf_TYPE))
	{
		// A curve drawn on a surface has no exact spline in space; the kernel fits one.
		const SmCrvOnSurf* drawn = static_cast<const SmCrvOnSurf*>(held);
		const SmSurface* base = drawn->GetBaseSurface();
		const SmCurve* flat = drawn->GetUVCurve();
		if (!base || !flat || !flat->IsKindOf(SmBSplineCurve_TYPE))
		{
			fail("an edge has a curve drawn on a surface that cannot be written");
		}
		double farthest = 0;
		check(base->LiftCurve(context, base->GetNaturalUVDomain(), *static_cast<const SmBSplineCurve*>(flat), interval, SmTol::GetApproxTol3d(&context), farthest, spline.object), "SmSurface::LiftCurve");
		++counts.approximatedCurves;
	}
	else
	{
		// Any other curve is fitted by the kernel between the ends of the edge.
		SmTArray<double> knots;
		check(held->GetKnots(knots), "SmCurve::GetKnots");
		SmTArray<double> breaks;
		breaks.Add(from);
		for (ULONG i = 0; i < knots.GetSize(); ++i)
		{
			if (knots[i] > from && knots[i] < to)
			{
				breaks.Add(knots[i]);
			}
		}
		breaks.Add(to);
		double farthest = 0;
		check(held->ApproximateCurve(context, breaks, SmTol::GetApproxTol3d(&context), farthest, spline.object, FALSE), "SmCurve::ApproximateCurve");
		++counts.approximatedCurves;
	}
	if (!spline.object)
	{
		fail("the kernel made no spline of an edge's curve (kind " + std::to_string(held->GetType()) + ")");
	}
	return { writeSplineCurve(text, spline.object), true };
}

}
