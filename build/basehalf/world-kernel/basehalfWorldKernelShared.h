/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// What the files of the world engine's operations share: the bodies the module
// holds, how an operation fails, and the list an operation answers with.
// basehalfWorldKernel.h says what each operation takes and answers.

#ifndef BASEHALF_WORLD_KERNEL_SHARED_H
#define BASEHALF_WORLD_KERNEL_SHARED_H

#include <SmApiTypes.h>
#include <SmVector3d.h>

#include <cmath>
#include <exception>
#include <new>
#include <string>
#include <vector>

class SmBrep;
class SmEdge;
class SmFace;

namespace basehalf
{

// A point lies on a face when it is no farther from it than this, in millimetres.
constexpr double ON_FACE = 1e-6;

// An operation that cannot be done. The reason completes a sentence such as
// "The engine could not round these edges: <reason>."
struct Failure
{
	std::string reason;
};

[[noreturn]] void fail(const std::string& reason);

// Fails with the kernel's status and the call that returned it, unless the status is success.
// `hint` is added in plain words where the usual cause is known.
void check(long status, const char* call, const char* hint = nullptr);

// A number as a reason prints it: without a tail of zeros.
std::string number(double value);

// The least and the greatest corner of a box.
struct Box
{
	double min[3];
	double max[3];
};

// One face as bh_faces answers: a point inside it, the direction out of the body
// there, and what its surface is.
struct FacePoint
{
	double point[3];
	double normal[3];
	int kind;
};

// A solid the module holds. The kernel's body is never changed once it is here, so
// what was worked out about it is kept beside it.
struct Body
{
	SmBrep* brep = nullptr;
	// The faces and edges, in the order every operation counts them.
	bool listed = false;
	std::vector<SmFace*> faces;
	std::vector<SmEdge*> edges;
	// A box around each face, a little larger than the face.
	std::vector<Box> faceBoxes;
	// Filled by the first bh_faces.
	bool described = false;
	std::vector<FacePoint> facePoints;
};

// The body of a number, with its faces and edges listed. Fails for a number that names none.
Body& bodyOf(int handle);
// Takes a body of the kernel into the module and returns its number.
int keep(SmBrep* brep);

// A body of the kernel that is deleted unless it is kept or given away.
class Owned
{
public:
	Owned() = default;
	explicit Owned(SmBrep* brep) : m_brep(brep) {}
	Owned(const Owned&) = delete;
	Owned& operator=(const Owned&) = delete;
	~Owned();
	SmBrep* get() const { return m_brep; }
	// For the kernel's calls that answer with a new body.
	SmBrep*& slot() { return m_brep; }
	// The kernel deleted the body, or the module keeps it.
	SmBrep* release()
	{
		SmBrep* brep = m_brep;
		m_brep = nullptr;
		return brep;
	}

private:
	SmBrep* m_brep = nullptr;
};

// A copy of a body, made by the kernel's own copy.
SmBrep* copyOf(const Body& body);
// Whether the kernel takes the body for one closed solid.
bool isClosed(SmBrep* brep);
// 1 where the direction of a face's surface points out of the body, and -1 where it points in.
double outwardSign(SmFace* face);
// The direction out of the body at a point of a face.
void outwardNormal(SmFace* face, const SmPoint3d& point, double normal[3]);
// What the surface of a face is: 1 a plane, 2 a cylinder, 3 a cone, 4 a sphere,
// 5 a torus, and 0 anything else. The writer of STEP files finds it, also where the
// kernel holds a plain surface in another form.
int faceKind(const SmFace* face);
// The plain surface of a face as 8 numbers: a point of its axis (of a plane, a point
// of it; of a sphere, its middle), the direction of the axis, of length 1 (of a plane,
// the surface's own direction), its radius (of a cylinder or a sphere; of a cone, at
// that point; of a torus, of its ring), and one more (of a cone, how much the radius
// grows for each length along the axis; of a torus, the radius of its tube). Returns
// the kind as faceKind does, and 0 with nothing written for any other surface.
int faceSurface(const SmFace* face, double numbers[8]);
// Where an edge begins and ends, and the point half way along its curve.
void edgePoints(SmEdge* edge, SmPoint3d& from, SmPoint3d& to, SmPoint3d& middle);

// The list an operation answers with, read through bh_doubles.
std::vector<double>& doubles();

// Runs one operation: readies the kernel, forgets the reason of the call before, and
// turns everything thrown into `failure` with the reason set.
int answerWith(int failure, int (*work)(void*), void* context);

template <class Work>
int answer(int failure, Work work)
{
	return answerWith(failure, [](void* context) { return (*static_cast<Work*>(context))(); }, &work);
}

inline double dot(const double a[3], const double b[3])
{
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

inline double length(const double a[3])
{
	return std::sqrt(dot(a, a));
}

}

#endif
