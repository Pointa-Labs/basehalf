/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The operations of BaseHalf's world engine, as its WebAssembly module exports them
// (docs/specs/worlds.md, "The engine and what ships"). The module is the geometry
// kernel with these operations written against it. Lengths are millimetres and
// angles degrees.
//
// A body is a solid the module holds, named by a number larger than 0. No
// operation changes a body it is given: each returns a new one. Whoever gets a
// body releases it with bh_release.
//
// What can fail returns 0 (where it returns a body) or -1 (where it returns a
// count), and bh_error then gives the reason in plain words, until the next call.
//
// Lists of numbers that an operation answers with are read from bh_doubles; they
// stay until the next call that answers with a list.

#ifndef BASEHALF_WORLD_KERNEL_H
#define BASEHALF_WORLD_KERNEL_H

#ifdef __cplusplus
extern "C" {
#endif

// The version of these operations. A module of another version is not loaded.
int bh_version(void);

// --- solids

// A box between two opposite corners, the least and the greatest.
int bh_box(double x0, double y0, double z0, double x1, double y1, double z1);
// A cylinder about the line from one point to another.
int bh_cylinder(double fx, double fy, double fz, double tx, double ty, double tz, double radius);
// A cone about the line from one point to another, with a radius at each; one of them may be 0.
int bh_cone(double fx, double fy, double fz, double tx, double ty, double tz, double radiusFrom, double radiusTo);
int bh_sphere(double cx, double cy, double cz, double radius);
// A torus about a centre: `radius` of the ring, `tube` of what goes around it; the axis has length 1.
int bh_torus(double cx, double cy, double cz, double ax, double ay, double az, double radius, double tube);

// A plane is 12 numbers: its origin, its directions u and v, and its normal u x v.
// An outline is `count` pieces of 6 numbers each, closed and in order:
//   a line:  0, fromU, fromV, toU, toV, 0
//   an arc:  1, centreU, centreV, radius, start, sweep
//            (angles counted from u towards v; a sweep of 360 is a whole circle and then the only piece)
// The outline pushed along the normal, from the distance `from` to the distance `to`.
int bh_extrude(const double* plane, const double* outline, int count, double from, double to);
// The outline turned by `angle` about the line through the plane's origin along u (axis 0) or v (axis 1).
int bh_revolve(const double* plane, const double* outline, int count, int axis, double angle);

// --- bodies from bodies

// The body turned about the fixed axes x, then y, then z, about the origin, and then moved.
int bh_placed(int body, double rx, double ry, double rz, double mx, double my, double mz);
// The body as a mirror shows it, the mirror being the plane through a point that
// looks along a direction.
int bh_mirrored(int body, double px, double py, double pz, double nx, double ny, double nz);
// mode 0: the two united; 1: the tool taken out of the body; 2: what both hold.
int bh_combine(int body, int tool, int mode);
// The edges, by their places in bh_edges, rounded to a radius.
int bh_fillet(int body, const int* edges, int count, double radius);
// The edges cut flat, `distance` back from the edge on each of its two faces.
int bh_chamfer(int body, const int* edges, int count, double distance);
// The body hollowed to a wall, with the faces by their places in bh_faces taken away.
int bh_shell(int body, const int* faces, int count, double wall);

// --- what a body is

// The faces. Answers with 7 numbers for each: a point of the face that is not on
// its edge, the direction out of the body there, of length 1, and what the face's
// surface is: 1 a plane, 2 a cylinder, 3 a cone, 4 a sphere, 5 a torus, 0 anything
// else. Returns their count.
int bh_faces(int body);
// The edges. Answers with 12 numbers for each: the places in bh_faces of the two
// faces it lies between (the same twice where a face meets itself), where it
// begins, where it ends, the point half way along it, and 1 for a straight line
// or 0. Returns their count.
int bh_edges(int body);
// The place in bh_faces of the face a point lies on (within a thousandth of a
// micrometre, and inside the face's own outline), or -1 for none. -2 on failure.
int bh_face_at(int body, double x, double y, double z);
// The place in bh_edges of the edge nearest to a point, among the edges that lie
// between two faces. -1 on failure.
int bh_edge_near(int body, double x, double y, double z);
// Answers with 8 numbers: the least and the greatest corner of the box that holds
// the body, 1 for a closed solid or 0, and the count of pieces the body is in:
// the spaces it fills that do not touch. This is cheap.
int bh_bounds(int body);
// Answers with 5 numbers: the volume and the surface area, each to the relative
// accuracy asked for (such as 1e-8), and the middle of the body's mass as x, y,
// and z, which is 0, 0, 0 for a body that is no closed solid. The finer, the longer it takes: at 1e-9 the
// measured part takes several hundred milliseconds, at 1e-6 a few tens.
int bh_measure(int body, double accuracy);

// Answers with 1 number: the volume of the space two bodies both hold, to the
// relative accuracy asked for, and 0 when they share none. Both bodies are closed
// solids. That space may be in pieces that meet along an edge, as where a round
// hole of one is tangent to a flat face of the other, and is measured all the same.
// Where the kernel leaves faces that close no space, which an open result does, and
// which two bodies that only touch can leave, it fails with "what the two hold is
// not a closed solid": how the two lie (bh_distance) tells which.
int bh_shared(int body, int other, double accuracy);
// The plain surface of each face, in the order of bh_faces. Answers with 9 numbers
// for each: what it is as bh_faces says it, and for a plain surface a point of its
// axis (of a plane, a point of it; of a sphere, its middle), the direction of the
// axis, of length 1 (of a plane, the direction out of the body), its radius (of a
// cylinder or a sphere; of a cone, at that point; of a torus, of its ring), and one
// more (of a cone, how much the radius grows for each length along the axis; of a
// torus, the radius of its tube). The eight are 0 for any other surface. Returns
// the count of faces.
int bh_surfaces(int body);
// Answers with 2 numbers: the least distance between the surfaces of two bodies,
// and how they lie: 0 apart, 1 touching, 2 sharing space, 3 the second inside the
// first, 4 the first inside the second. The distance is 0 for bodies that touch or
// share space, and the least wall between them where one is inside the other.
int bh_distance(int body, int other);

// Answers with 7 numbers: the least distance between some faces of one body and
// some faces of another, by their places in bh_faces, and the point of each where
// they are that near. A count of 0 means every face of that body. The two bodies
// may be one and the same.
int bh_gap(int body, const int* faces, int count, int other, const int* otherFaces, int otherCount);

// Triangles within `tolerance` of the body, and its edges. Afterwards bh_buffer
// and bh_buffer_count give:
//   0: the corners, 3 numbers of 32 bits each (count: numbers)
//   1: the direction out of the body at each corner, 3 numbers of 32 bits each
//   2: the triangles, 3 corners each, as whole numbers of 32 bits
//   3: for each triangle, the place in bh_faces of its face
//   4: the edges as line pieces, 6 numbers of 32 bits each: from and to
// A corner belongs to one face, so that the direction at it is that face's.
// Returns the count of triangles.
int bh_mesh(int body, double tolerance);
const void* bh_buffer(int which);
int bh_buffer_count(int which);

// --- files

// The bodies as one STEP file (ISO 10303-21, application protocol 214), each body a
// solid of its own with its exact faces: planes, cylinders, cones, spheres and tori
// as what they are, every other surface as a B-spline. Lengths are millimetres.
// `title` names the part; `names` holds the bodies' names, one on each line, and
// `colours` their colours, each written #rrggbb, with an empty line for a body
// without one. Each of the three is text in UTF-8 that ends with a 0, and may be null.
// A body that is no closed solid is written as its open surfaces. The same bodies
// give the same bytes: the file says nothing of when it was written.
// Returns the length of the file in bytes, which bh_text then gives, or -1.
// Afterwards bh_doubles gives 5 numbers: the solids, the open shells and the faces
// that were written, and how many surfaces and how many curves were written as the
// kernel's approximation, because it holds them in a form that has no exact B-spline.
int bh_step(const int* bodies, int count, const char* title, const char* names, const char* colours);
// The text the last bh_step wrote. It stays until the next call that answers with text.
const char* bh_text(void);

void bh_release(int body);
// How many bodies the module holds, for finding one that was not released.
int bh_bodies(void);

const double* bh_doubles(void);
const char* bh_error(void);

#ifdef __cplusplus
}
#endif

#endif
