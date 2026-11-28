/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// What the two files that write a STEP file share: the text of the file while it is
// written, and the writers of a face's surface and an edge's curve.
// basehalfWorldKernelStep.cpp writes the file and its topology, and
// basehalfWorldKernelStepGeometry.cpp the surfaces and the curves.

#ifndef BASEHALF_WORLD_KERNEL_STEP_H
#define BASEHALF_WORLD_KERNEL_STEP_H

#include "basehalfWorldKernelShared.h"

#include <cmath>
#include <string>
#include <vector>

class SmEdge;
class SmFace;

namespace basehalf
{

// A point or a direction.
struct Triple
{
	double x, y, z;
};

inline Triple operator+(const Triple& a, const Triple& b) { return { a.x + b.x, a.y + b.y, a.z + b.z }; }
inline Triple operator-(const Triple& a, const Triple& b) { return { a.x - b.x, a.y - b.y, a.z - b.z }; }
inline Triple operator*(double scale, const Triple& a) { return { scale * a.x, scale * a.y, scale * a.z }; }
inline double dot(const Triple& a, const Triple& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline double size(const Triple& a) { return std::sqrt(dot(a, a)); }
inline Triple cross(const Triple& a, const Triple& b)
{
	return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x };
}

// The data section of a STEP file while it is written: one entity on each line,
// numbered from 1 in the order they are added, so that the same bodies give the same text.
class StepText
{
public:
	// Adds an entity, written without its number, and returns its number.
	int add(const std::string& entity);
	const std::string& lines() const { return m_lines; }

private:
	std::string m_lines;
	int m_next = 1;
};

// A number as STEP writes a real: the shortest text that reads back as the same
// number, always with a decimal point, whatever the language of the machine.
std::string real(double value);
// The reference to an entity, "#12".
std::string ref(int entity);
// A list of references, "(#1,#2)".
std::string refs(const std::vector<int>& entities);

// A point, a direction of length 1, and a frame of an origin, an axis and the
// direction square to it from which angles are counted. Each returns its entity.
int stepPoint(StepText& text, const Triple& point);
int stepDirection(StepText& text, const Triple& direction);
int stepFrame(StepText& text, const Triple& origin, const Triple& axis, const Triple& start);

// What was written, answered through bh_doubles.
struct StepCounts
{
	int solids = 0;
	int sheets = 0;
	int faces = 0;
	// The surfaces and curves that the kernel holds in a form with no exact B-spline
	// and that were written as the kernel's approximation of them.
	int approximatedSurfaces = 0;
	int approximatedCurves = 0;
};

// Writes the surface a face lies on and returns its entity. `at` is a point inside
// the face; `direction` receives the direction of the written surface there, of
// length 1, which the face is then said to agree with or to oppose.
int writeSurface(StepText& text, SmFace* face, const Triple& at, Triple& direction, StepCounts& counts);

// The curve of an edge as it was written.
struct StepCurve
{
	int entity;
	// Whether the written curve runs the way the edge runs.
	bool along;
};

StepCurve writeCurve(StepText& text, SmEdge* edge, StepCounts& counts);

}

#endif
