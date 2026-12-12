// rapier.js 0.20.0, the JavaScript bindings of Rapier, with the JavaScript of wasm-bindgen for rapier.wasm: built by build/basehalf/rapier/build.sh from the sources named in rapier.json (D201). BaseHalf changed its init, which takes the module's bytes from the bundle that takes this file in, and the files its patches name.
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// gen3d/exports.ts
var exports_exports = {};
__export(exports_exports, {
  ActiveCollisionTypes: () => ActiveCollisionTypes,
  ActiveEvents: () => ActiveEvents,
  ActiveHooks: () => ActiveHooks,
  Ball: () => Ball,
  BroadPhase: () => BroadPhase,
  CCDSolver: () => CCDSolver,
  Capsule: () => Capsule,
  CharacterCollision: () => CharacterCollision,
  CoefficientCombineRule: () => CoefficientCombineRule,
  Collider: () => Collider2,
  ColliderDesc: () => ColliderDesc2,
  ColliderSet: () => ColliderSet,
  ColliderShapeCastHit: () => ColliderShapeCastHit,
  Compound: () => Compound,
  Cone: () => Cone,
  ContactSurfaces: () => ContactSurfaces,
  ConvexPolyhedron: () => ConvexPolyhedron,
  Cuboid: () => Cuboid,
  Cylinder: () => Cylinder,
  DebugRenderBuffers: () => DebugRenderBuffers,
  DebugRenderPipeline: () => DebugRenderPipeline,
  DynamicRayCastVehicleController: () => DynamicRayCastVehicleController,
  EventQueue: () => EventQueue,
  FeatureType: () => FeatureType,
  FixedImpulseJoint: () => FixedImpulseJoint,
  FixedMultibodyJoint: () => FixedMultibodyJoint,
  GenericImpulseJoint: () => GenericImpulseJoint,
  HalfSpace: () => HalfSpace,
  HeightFieldFlags: () => HeightFieldFlags,
  Heightfield: () => Heightfield,
  ImpulseJoint: () => ImpulseJoint,
  ImpulseJointSet: () => ImpulseJointSet,
  IntegrationParameters: () => IntegrationParameters,
  IslandManager: () => IslandManager,
  JointAxesMask: () => JointAxesMask,
  JointAxis: () => JointAxis,
  JointData: () => JointData,
  JointType: () => JointType,
  KinematicCharacterController: () => KinematicCharacterController,
  MassPropsMode: () => MassPropsMode,
  MotorModel: () => MotorModel,
  MultibodyJoint: () => MultibodyJoint,
  MultibodyJointSet: () => MultibodyJointSet,
  NarrowPhase: () => NarrowPhase,
  PhysicsPipeline: () => PhysicsPipeline,
  PidAxesMask: () => PidAxesMask,
  PidController: () => PidController,
  PointColliderProjection: () => PointColliderProjection,
  PointProjection: () => PointProjection,
  Polyline: () => Polyline,
  PrismaticImpulseJoint: () => PrismaticImpulseJoint,
  PrismaticMultibodyJoint: () => PrismaticMultibodyJoint,
  Quaternion: () => Quaternion,
  QueryFilterFlags: () => QueryFilterFlags,
  Ray: () => Ray,
  RayColliderHit: () => RayColliderHit,
  RayColliderIntersection: () => RayColliderIntersection,
  RayIntersection: () => RayIntersection,
  RevoluteImpulseJoint: () => RevoluteImpulseJoint,
  RevoluteMultibodyJoint: () => RevoluteMultibodyJoint,
  RigidBody: () => RigidBody,
  RigidBodyDesc: () => RigidBodyDesc,
  RigidBodySet: () => RigidBodySet,
  RigidBodyType: () => RigidBodyType,
  RopeImpulseJoint: () => RopeImpulseJoint,
  RotationOps: () => RotationOps,
  RoundCone: () => RoundCone,
  RoundConvexPolyhedron: () => RoundConvexPolyhedron,
  RoundCuboid: () => RoundCuboid,
  RoundCylinder: () => RoundCylinder,
  RoundTriangle: () => RoundTriangle,
  SdpMatrix3: () => SdpMatrix3,
  SdpMatrix3Ops: () => SdpMatrix3Ops,
  Segment: () => Segment,
  SerializationPipeline: () => SerializationPipeline,
  Shape: () => Shape,
  ShapeCastHit: () => ShapeCastHit,
  ShapeContact: () => ShapeContact,
  ShapeType: () => ShapeType,
  SolverFlags: () => SolverFlags,
  SphericalImpulseJoint: () => SphericalImpulseJoint,
  SphericalMultibodyJoint: () => SphericalMultibodyJoint,
  SpringImpulseJoint: () => SpringImpulseJoint,
  TempContactForceEvent: () => TempContactForceEvent,
  TempContactManifold: () => TempContactManifold,
  TriMesh: () => TriMesh,
  TriMeshFlags: () => TriMeshFlags,
  Triangle: () => Triangle,
  UnitImpulseJoint: () => UnitImpulseJoint,
  UnitMultibodyJoint: () => UnitMultibodyJoint,
  Vector3: () => Vector3,
  VectorOps: () => VectorOps,
  Voxels: () => Voxels,
  World: () => World,
  init: () => init,
  reserveMemory: () => reserveMemory,
  scratchBuffer: () => scratchBuffer,
  version: () => version2
});

// gen3d/rapier_wasm3d.js
var RawBroadPhase = class _RawBroadPhase {
  static __wrap(ptr) {
    const obj = Object.create(_RawBroadPhase.prototype);
    obj.__wbg_ptr = ptr;
    RawBroadPhaseFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawBroadPhaseFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawbroadphase_free(ptr, 0);
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {RawRayColliderHit | undefined}
   */
  castRay(narrow_phase, bodies, colliders, rayOrig, rayDir, maxToi, solid, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(rayOrig, RawVector);
      _assertClass(rayDir, RawVector);
      const ret = wasm.rawbroadphase_castRay(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      return ret === 0 ? void 0 : RawRayColliderHit.__wrap(ret);
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {RawRayColliderIntersection | undefined}
   */
  castRayAndGetNormal(narrow_phase, bodies, colliders, rayOrig, rayDir, maxToi, solid, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(rayOrig, RawVector);
      _assertClass(rayDir, RawVector);
      const ret = wasm.rawbroadphase_castRayAndGetNormal(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      return ret === 0 ? void 0 : RawRayColliderIntersection.__wrap(ret);
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} shapeVel
   * @param {RawShape} shape
   * @param {number} target_distance
   * @param {number} maxToi
   * @param {boolean} stop_at_penetration
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {RawColliderShapeCastHit | undefined}
   */
  castShape(narrow_phase, bodies, colliders, shapePos, shapeRot, shapeVel, shape, target_distance, maxToi, stop_at_penetration, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(shapePos, RawVector);
      _assertClass(shapeRot, RawRotation);
      _assertClass(shapeVel, RawVector);
      _assertClass(shape, RawShape);
      const ret = wasm.rawbroadphase_castShape(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, shapeVel.__wbg_ptr, shape.__wbg_ptr, target_distance, maxToi, stop_at_penetration, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      return ret === 0 ? void 0 : RawColliderShapeCastHit.__wrap(ret);
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} aabbCenter
   * @param {RawVector} aabbHalfExtents
   * @param {Function} callback
   */
  collidersWithAabbIntersectingAabb(narrow_phase, bodies, colliders, aabbCenter, aabbHalfExtents, callback) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(aabbCenter, RawVector);
      _assertClass(aabbHalfExtents, RawVector);
      wasm.rawbroadphase_collidersWithAabbIntersectingAabb(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, aabbCenter.__wbg_ptr, aabbHalfExtents.__wbg_ptr, addBorrowedObject(callback));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawShape} shape
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {number | undefined}
   */
  intersectionWithShape(narrow_phase, bodies, colliders, shapePos, shapeRot, shape, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(shapePos, RawVector);
      _assertClass(shapeRot, RawRotation);
      _assertClass(shape, RawShape);
      wasm.rawbroadphase_intersectionWithShape(retptr, this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, shape.__wbg_ptr, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} point
   * @param {Function} callback
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   */
  intersectionsWithPoint(narrow_phase, bodies, colliders, point, callback, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(point, RawVector);
      wasm.rawbroadphase_intersectionsWithPoint(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, point.__wbg_ptr, addBorrowedObject(callback), filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @param {Function} callback
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   */
  intersectionsWithRay(narrow_phase, bodies, colliders, rayOrig, rayDir, maxToi, solid, callback, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(rayOrig, RawVector);
      _assertClass(rayDir, RawVector);
      wasm.rawbroadphase_intersectionsWithRay(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid, addBorrowedObject(callback), filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawShape} shape
   * @param {Function} callback
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   */
  intersectionsWithShape(narrow_phase, bodies, colliders, shapePos, shapeRot, shape, callback, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(shapePos, RawVector);
      _assertClass(shapeRot, RawRotation);
      _assertClass(shape, RawShape);
      wasm.rawbroadphase_intersectionsWithShape(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, shape.__wbg_ptr, addBorrowedObject(callback), filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
      heap[stack_pointer++] = void 0;
    }
  }
  constructor() {
    const ret = wasm.rawbroadphase_new();
    this.__wbg_ptr = ret;
    RawBroadPhaseFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} point
   * @param {boolean} solid
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {RawPointColliderProjection | undefined}
   */
  projectPoint(narrow_phase, bodies, colliders, point, solid, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(point, RawVector);
      const ret = wasm.rawbroadphase_projectPoint(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, point.__wbg_ptr, solid, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      return ret === 0 ? void 0 : RawPointColliderProjection.__wrap(ret);
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawVector} point
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {number | null | undefined} filter_exclude_collider
   * @param {number | null | undefined} filter_exclude_rigid_body
   * @param {Function} filter_predicate
   * @returns {RawPointColliderProjection | undefined}
   */
  projectPointAndGetFeature(narrow_phase, bodies, colliders, point, filter_flags, filter_groups, filter_exclude_collider, filter_exclude_rigid_body, filter_predicate) {
    try {
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(point, RawVector);
      const ret = wasm.rawbroadphase_projectPointAndGetFeature(this.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, point.__wbg_ptr, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, !isLikeNone(filter_exclude_collider), isLikeNone(filter_exclude_collider) ? 0 : filter_exclude_collider, !isLikeNone(filter_exclude_rigid_body), isLikeNone(filter_exclude_rigid_body) ? 0 : filter_exclude_rigid_body, addBorrowedObject(filter_predicate));
      return ret === 0 ? void 0 : RawPointColliderProjection.__wrap(ret);
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawBroadPhase.prototype[Symbol.dispose] = RawBroadPhase.prototype.free;
var RawCCDSolver = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawCCDSolverFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawccdsolver_free(ptr, 0);
  }
  constructor() {
    const ret = wasm.rawccdsolver_new();
    this.__wbg_ptr = ret;
    RawCCDSolverFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) RawCCDSolver.prototype[Symbol.dispose] = RawCCDSolver.prototype.free;
var RawCharacterCollision = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawCharacterCollisionFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcharactercollision_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  handle() {
    const ret = wasm.rawcharactercollision_handle(this.__wbg_ptr);
    return ret;
  }
  constructor() {
    const ret = wasm.rawcharactercollision_new();
    this.__wbg_ptr = ret;
    RawCharacterCollisionFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {number}
   */
  toi() {
    const ret = wasm.rawcharactercollision_toi(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  translationDeltaApplied(scratch_buffer) {
    try {
      wasm.rawcharactercollision_translationDeltaApplied(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  translationDeltaRemaining(scratch_buffer) {
    try {
      wasm.rawcharactercollision_translationDeltaRemaining(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  worldNormal1(scratch_buffer) {
    try {
      wasm.rawcharactercollision_worldNormal1(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  worldNormal2(scratch_buffer) {
    try {
      wasm.rawcharactercollision_worldNormal2(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  worldWitness1(scratch_buffer) {
    try {
      wasm.rawcharactercollision_worldWitness1(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  worldWitness2(scratch_buffer) {
    try {
      wasm.rawcharactercollision_worldWitness2(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawCharacterCollision.prototype[Symbol.dispose] = RawCharacterCollision.prototype.free;
var RawColliderSet = class _RawColliderSet {
  static __wrap(ptr) {
    const obj = Object.create(_RawColliderSet.prototype);
    obj.__wbg_ptr = ptr;
    RawColliderSetFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawColliderSetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcolliderset_free(ptr, 0);
  }
  /**
   * The collision types enabled for this collider.
   * @param {number} handle
   * @returns {number}
   */
  coActiveCollisionTypes(handle) {
    const ret = wasm.rawcolliderset_coActiveCollisionTypes(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The events enabled for this collider.
   * @param {number} handle
   * @returns {number}
   */
  coActiveEvents(handle) {
    const ret = wasm.rawcolliderset_coActiveEvents(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The physics hooks enabled for this collider.
   * @param {number} handle
   * @returns {number}
   */
  coActiveHooks(handle) {
    const ret = wasm.rawcolliderset_coActiveHooks(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * @param {number} handle
   * @param {RawVector} collider1Vel
   * @param {number} collider2handle
   * @param {RawVector} collider2Vel
   * @param {number} target_distance
   * @param {number} max_toi
   * @param {boolean} stop_at_penetration
   * @returns {RawColliderShapeCastHit | undefined}
   */
  coCastCollider(handle, collider1Vel, collider2handle, collider2Vel, target_distance, max_toi, stop_at_penetration) {
    _assertClass(collider1Vel, RawVector);
    _assertClass(collider2Vel, RawVector);
    const ret = wasm.rawcolliderset_coCastCollider(this.__wbg_ptr, handle, collider1Vel.__wbg_ptr, collider2handle, collider2Vel.__wbg_ptr, target_distance, max_toi, stop_at_penetration);
    return ret === 0 ? void 0 : RawColliderShapeCastHit.__wrap(ret);
  }
  /**
   * @param {number} handle
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @returns {number}
   */
  coCastRay(handle, rayOrig, rayDir, maxToi, solid) {
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawcolliderset_coCastRay(this.__wbg_ptr, handle, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid);
    return ret;
  }
  /**
   * @param {number} handle
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @returns {RawRayIntersection | undefined}
   */
  coCastRayAndGetNormal(handle, rayOrig, rayDir, maxToi, solid) {
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawcolliderset_coCastRayAndGetNormal(this.__wbg_ptr, handle, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid);
    return ret === 0 ? void 0 : RawRayIntersection.__wrap(ret);
  }
  /**
   * @param {number} handle
   * @param {RawVector} colliderVel
   * @param {RawShape} shape2
   * @param {RawVector} shape2Pos
   * @param {RawRotation} shape2Rot
   * @param {RawVector} shape2Vel
   * @param {number} target_distance
   * @param {number} maxToi
   * @param {boolean} stop_at_penetration
   * @returns {RawShapeCastHit | undefined}
   */
  coCastShape(handle, colliderVel, shape2, shape2Pos, shape2Rot, shape2Vel, target_distance, maxToi, stop_at_penetration) {
    _assertClass(colliderVel, RawVector);
    _assertClass(shape2, RawShape);
    _assertClass(shape2Pos, RawVector);
    _assertClass(shape2Rot, RawRotation);
    _assertClass(shape2Vel, RawVector);
    const ret = wasm.rawcolliderset_coCastShape(this.__wbg_ptr, handle, colliderVel.__wbg_ptr, shape2.__wbg_ptr, shape2Pos.__wbg_ptr, shape2Rot.__wbg_ptr, shape2Vel.__wbg_ptr, target_distance, maxToi, stop_at_penetration);
    return ret === 0 ? void 0 : RawShapeCastHit.__wrap(ret);
  }
  /**
   * The collision groups of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coCollisionGroups(handle) {
    const ret = wasm.rawcolliderset_coCollisionGroups(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * @param {number} handle1
   * @param {number} handle2
   * @param {number} shift_x
   * @param {number} shift_y
   * @param {number} shift_z
   */
  coCombineVoxelStates(handle1, handle2, shift_x, shift_y, shift_z) {
    wasm.rawcolliderset_coCombineVoxelStates(this.__wbg_ptr, handle1, handle2, shift_x, shift_y, shift_z);
  }
  /**
   * @param {number} handle
   * @param {number} collider2handle
   * @param {number} prediction
   * @returns {RawShapeContact | undefined}
   */
  coContactCollider(handle, collider2handle, prediction) {
    const ret = wasm.rawcolliderset_coContactCollider(this.__wbg_ptr, handle, collider2handle, prediction);
    return ret === 0 ? void 0 : RawShapeContact.__wrap(ret);
  }
  /**
   * The total force magnitude beyond which a contact force event can be emitted.
   * @param {number} handle
   * @returns {number}
   */
  coContactForceEventThreshold(handle) {
    const ret = wasm.rawcolliderset_coContactForceEventThreshold(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @param {RawShape} shape2
   * @param {RawVector} shapePos2
   * @param {RawRotation} shapeRot2
   * @param {number} prediction
   * @returns {RawShapeContact | undefined}
   */
  coContactShape(handle, shape2, shapePos2, shapeRot2, prediction) {
    _assertClass(shape2, RawShape);
    _assertClass(shapePos2, RawVector);
    _assertClass(shapeRot2, RawRotation);
    const ret = wasm.rawcolliderset_coContactShape(this.__wbg_ptr, handle, shape2.__wbg_ptr, shapePos2.__wbg_ptr, shapeRot2.__wbg_ptr, prediction);
    return ret === 0 ? void 0 : RawShapeContact.__wrap(ret);
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  coContactSkin(handle) {
    const ret = wasm.rawcolliderset_coContactSkin(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @param {RawVector} point
   * @returns {boolean}
   */
  coContainsPoint(handle, point) {
    _assertClass(point, RawVector);
    const ret = wasm.rawcolliderset_coContainsPoint(this.__wbg_ptr, handle, point.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * The density of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coDensity(handle) {
    const ret = wasm.rawcolliderset_coDensity(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The friction coefficient of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coFriction(handle) {
    const ret = wasm.rawcolliderset_coFriction(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  coFrictionCombineRule(handle) {
    const ret = wasm.rawcolliderset_coFrictionCombineRule(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The half-extents of this collider if it has a cuboid shape.
   *
   * Returns `false` if it doesn’t have a cuboid shape.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  coHalfExtents(handle, scratch_buffer) {
    try {
      const ret = wasm.rawcolliderset_coHalfExtents(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The half height of this collider if it is a capsule, cylinder, or cone shape.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coHalfHeight(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coHalfHeight(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * The outward normal of this collider if it has a half-space shape.
   *
   * Returns `false` if it doesn’t have a half-space shape.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  coHalfspaceNormal(handle, scratch_buffer) {
    try {
      const ret = wasm.rawcolliderset_coHalfspaceNormal(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @returns {number | undefined}
   */
  coHeightFieldFlags(handle) {
    const ret = wasm.rawcolliderset_coHeightFieldFlags(this.__wbg_ptr, handle);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * The height of this heightfield if it is one.
   * @param {number} handle
   * @returns {Float64Array | undefined}
   */
  coHeightfieldHeights(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coHeightfieldHeights(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * The number of columns on this heightfield's height matrix, if it is one.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coHeightfieldNCols(handle) {
    const ret = wasm.rawcolliderset_coHeightfieldNCols(this.__wbg_ptr, handle);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * The number of rows on this heightfield's height matrix, if it is one.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coHeightfieldNRows(handle) {
    const ret = wasm.rawcolliderset_coHeightfieldNRows(this.__wbg_ptr, handle);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * The scaling factor applied to this heightfield if it is one.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  coHeightfieldScale(handle, scratch_buffer) {
    try {
      const ret = wasm.rawcolliderset_coHeightfieldScale(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The indices of this triangle mesh, polyline, or convex polyhedron, if it is one.
   *
   * For convex polyhedra, the indices refer to the convex hull recomputed with
   * `try_convex_hull` (matching `coVertices`), not to the original input mesh.
   * @param {number} handle
   * @returns {Uint32Array | undefined}
   */
  coIndices(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coIndices(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayU32FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 4, 4);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} handle
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @returns {boolean}
   */
  coIntersectsRay(handle, rayOrig, rayDir, maxToi) {
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawcolliderset_coIntersectsRay(this.__wbg_ptr, handle, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi);
    return ret !== 0;
  }
  /**
   * @param {number} handle
   * @param {RawShape} shape2
   * @param {RawVector} shapePos2
   * @param {RawRotation} shapeRot2
   * @returns {boolean}
   */
  coIntersectsShape(handle, shape2, shapePos2, shapeRot2) {
    _assertClass(shape2, RawShape);
    _assertClass(shapePos2, RawVector);
    _assertClass(shapeRot2, RawRotation);
    const ret = wasm.rawcolliderset_coIntersectsShape(this.__wbg_ptr, handle, shape2.__wbg_ptr, shapePos2.__wbg_ptr, shapeRot2.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @param {number} handle
   * @returns {boolean}
   */
  coIsEnabled(handle) {
    const ret = wasm.rawcolliderset_coIsEnabled(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is this collider a sensor?
   * @param {number} handle
   * @returns {boolean}
   */
  coIsSensor(handle) {
    const ret = wasm.rawcolliderset_coIsSensor(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * The mass of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coMass(handle) {
    const ret = wasm.rawcolliderset_coMass(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The unique integer identifier of the collider this collider is attached to.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coParent(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coParent(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} handle
   * @param {RawVector} point
   * @param {boolean} solid
   * @returns {RawPointProjection}
   */
  coProjectPoint(handle, point, solid) {
    _assertClass(point, RawVector);
    const ret = wasm.rawcolliderset_coProjectPoint(this.__wbg_ptr, handle, point.__wbg_ptr, solid);
    return RawPointProjection.__wrap(ret);
  }
  /**
   * @param {number} handle1
   * @param {number} handle2
   * @param {number} ix
   * @param {number} iy
   * @param {number} iz
   * @param {number} shift_x
   * @param {number} shift_y
   * @param {number} shift_z
   */
  coPropagateVoxelChange(handle1, handle2, ix, iy, iz, shift_x, shift_y, shift_z) {
    wasm.rawcolliderset_coPropagateVoxelChange(this.__wbg_ptr, handle1, handle2, ix, iy, iz, shift_x, shift_y, shift_z);
  }
  /**
   * The radius of this collider if it is a ball, capsule, cylinder, or cone shape.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coRadius(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coRadius(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * The restitution coefficient of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coRestitution(handle) {
    const ret = wasm.rawcolliderset_coRestitution(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  coRestitutionCombineRule(handle) {
    const ret = wasm.rawcolliderset_coRestitutionCombineRule(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The world-space orientation of this collider.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  coRotation(handle, scratch_buffer) {
    try {
      wasm.rawcolliderset_coRotation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The orientation of this collider relative to its parent rigid-body.
   *
   * Returns `false` if it doesn’t have a parent.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  coRotationWrtParent(handle, scratch_buffer) {
    try {
      const ret = wasm.rawcolliderset_coRotationWrtParent(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The radius of the round edges of this collider.
   * @param {number} handle
   * @returns {number | undefined}
   */
  coRoundRadius(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coRoundRadius(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} handle
   * @param {number} types
   */
  coSetActiveCollisionTypes(handle, types) {
    wasm.rawcolliderset_coSetActiveCollisionTypes(this.__wbg_ptr, handle, types);
  }
  /**
   * @param {number} handle
   * @param {number} events
   */
  coSetActiveEvents(handle, events) {
    wasm.rawcolliderset_coSetActiveEvents(this.__wbg_ptr, handle, events);
  }
  /**
   * @param {number} handle
   * @param {number} hooks
   */
  coSetActiveHooks(handle, hooks) {
    wasm.rawcolliderset_coSetActiveHooks(this.__wbg_ptr, handle, hooks);
  }
  /**
   * @param {number} handle
   * @param {number} groups
   */
  coSetCollisionGroups(handle, groups) {
    wasm.rawcolliderset_coSetCollisionGroups(this.__wbg_ptr, handle, groups);
  }
  /**
   * @param {number} handle
   * @param {number} threshold
   */
  coSetContactForceEventThreshold(handle, threshold) {
    wasm.rawcolliderset_coSetContactForceEventThreshold(this.__wbg_ptr, handle, threshold);
  }
  /**
   * @param {number} handle
   * @param {number} contact_skin
   */
  coSetContactSkin(handle, contact_skin) {
    wasm.rawcolliderset_coSetContactSkin(this.__wbg_ptr, handle, contact_skin);
  }
  /**
   * @param {number} handle
   * @param {number} density
   */
  coSetDensity(handle, density) {
    wasm.rawcolliderset_coSetDensity(this.__wbg_ptr, handle, density);
  }
  /**
   * @param {number} handle
   * @param {boolean} enabled
   */
  coSetEnabled(handle, enabled) {
    wasm.rawcolliderset_coSetEnabled(this.__wbg_ptr, handle, enabled);
  }
  /**
   * @param {number} handle
   * @param {number} friction
   */
  coSetFriction(handle, friction) {
    wasm.rawcolliderset_coSetFriction(this.__wbg_ptr, handle, friction);
  }
  /**
   * @param {number} handle
   * @param {number} rule
   */
  coSetFrictionCombineRule(handle, rule) {
    wasm.rawcolliderset_coSetFrictionCombineRule(this.__wbg_ptr, handle, rule);
  }
  /**
   * Set the half-extents of this collider if it has a cuboid shape.
   * @param {number} handle
   * @param {RawVector} newHalfExtents
   */
  coSetHalfExtents(handle, newHalfExtents) {
    _assertClass(newHalfExtents, RawVector);
    wasm.rawcolliderset_coSetHalfExtents(this.__wbg_ptr, handle, newHalfExtents.__wbg_ptr);
  }
  /**
   * Set the half height of this collider if it is a capsule, cylinder, or cone shape.
   * @param {number} handle
   * @param {number} newHalfheight
   */
  coSetHalfHeight(handle, newHalfheight) {
    wasm.rawcolliderset_coSetHalfHeight(this.__wbg_ptr, handle, newHalfheight);
  }
  /**
   * @param {number} handle
   * @param {number} mass
   */
  coSetMass(handle, mass) {
    wasm.rawcolliderset_coSetMass(this.__wbg_ptr, handle, mass);
  }
  /**
   * @param {number} handle
   * @param {number} mass
   * @param {RawVector} centerOfMass
   * @param {RawVector} principalAngularInertia
   * @param {RawRotation} angularInertiaFrame
   */
  coSetMassProperties(handle, mass, centerOfMass, principalAngularInertia, angularInertiaFrame) {
    _assertClass(centerOfMass, RawVector);
    _assertClass(principalAngularInertia, RawVector);
    _assertClass(angularInertiaFrame, RawRotation);
    wasm.rawcolliderset_coSetMassProperties(this.__wbg_ptr, handle, mass, centerOfMass.__wbg_ptr, principalAngularInertia.__wbg_ptr, angularInertiaFrame.__wbg_ptr);
  }
  /**
   * Set the radius of this collider if it is a ball, capsule, cylinder, or cone shape.
   * @param {number} handle
   * @param {number} newRadius
   */
  coSetRadius(handle, newRadius) {
    wasm.rawcolliderset_coSetRadius(this.__wbg_ptr, handle, newRadius);
  }
  /**
   * @param {number} handle
   * @param {number} restitution
   */
  coSetRestitution(handle, restitution) {
    wasm.rawcolliderset_coSetRestitution(this.__wbg_ptr, handle, restitution);
  }
  /**
   * @param {number} handle
   * @param {number} rule
   */
  coSetRestitutionCombineRule(handle, rule) {
    wasm.rawcolliderset_coSetRestitutionCombineRule(this.__wbg_ptr, handle, rule);
  }
  /**
   * Sets the rotation quaternion of this collider.
   *
   * This does nothing if a zero quaternion is provided.
   *
   * # Parameters
   * - `x`: the first vector component of the quaternion.
   * - `y`: the second vector component of the quaternion.
   * - `z`: the third vector component of the quaternion.
   * - `w`: the scalar component of the quaternion.
   * - `wakeUp`: forces the collider to wake-up so it is properly affected by forces if it
   * wasn't moving before modifying its position.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} w
   */
  coSetRotation(handle, x, y, z, w) {
    wasm.rawcolliderset_coSetRotation(this.__wbg_ptr, handle, x, y, z, w);
  }
  /**
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} w
   */
  coSetRotationWrtParent(handle, x, y, z, w) {
    wasm.rawcolliderset_coSetRotationWrtParent(this.__wbg_ptr, handle, x, y, z, w);
  }
  /**
   * Set the radius of the round edges of this collider.
   * @param {number} handle
   * @param {number} newBorderRadius
   */
  coSetRoundRadius(handle, newBorderRadius) {
    wasm.rawcolliderset_coSetRoundRadius(this.__wbg_ptr, handle, newBorderRadius);
  }
  /**
   * @param {number} handle
   * @param {boolean} is_sensor
   */
  coSetSensor(handle, is_sensor) {
    wasm.rawcolliderset_coSetSensor(this.__wbg_ptr, handle, is_sensor);
  }
  /**
   * @param {number} handle
   * @param {RawShape} shape
   */
  coSetShape(handle, shape) {
    _assertClass(shape, RawShape);
    wasm.rawcolliderset_coSetShape(this.__wbg_ptr, handle, shape.__wbg_ptr);
  }
  /**
   * @param {number} handle
   * @param {number} groups
   */
  coSetSolverGroups(handle, groups) {
    wasm.rawcolliderset_coSetSolverGroups(this.__wbg_ptr, handle, groups);
  }
  /**
   * Sets the translation of this collider.
   *
   * # Parameters
   * - `x`: the world-space position of the collider along the `x` axis.
   * - `y`: the world-space position of the collider along the `y` axis.
   * - `z`: the world-space position of the collider along the `z` axis.
   * - `wakeUp`: forces the collider to wake-up so it is properly affected by forces if it
   * wasn't moving before modifying its position.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  coSetTranslation(handle, x, y, z) {
    wasm.rawcolliderset_coSetTranslation(this.__wbg_ptr, handle, x, y, z);
  }
  /**
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  coSetTranslationWrtParent(handle, x, y, z) {
    wasm.rawcolliderset_coSetTranslationWrtParent(this.__wbg_ptr, handle, x, y, z);
  }
  /**
   * @param {number} handle
   * @param {number} ix
   * @param {number} iy
   * @param {number} iz
   * @param {boolean} filled
   */
  coSetVoxel(handle, ix, iy, iz, filled) {
    wasm.rawcolliderset_coSetVoxel(this.__wbg_ptr, handle, ix, iy, iz, filled);
  }
  /**
   * @param {number} handle
   * @returns {RawShape}
   */
  coShape(handle) {
    const ret = wasm.rawcolliderset_coShape(this.__wbg_ptr, handle);
    return RawShape.__wrap(ret);
  }
  /**
   * The type of the shape of this collider.
   * @param {number} handle
   * @returns {RawShapeType}
   */
  coShapeType(handle) {
    const ret = wasm.rawcolliderset_coShapeType(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The solver groups of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coSolverGroups(handle) {
    const ret = wasm.rawcolliderset_coSolverGroups(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The world-space translation of this collider.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  coTranslation(handle, scratch_buffer) {
    try {
      wasm.rawcolliderset_coTranslation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The translation of this collider relative to its parent rigid-body.
   *
   * Returns `false` if it doesn’t have a parent.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  coTranslationWrtParent(handle, scratch_buffer) {
    try {
      const ret = wasm.rawcolliderset_coTranslationWrtParent(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @returns {number | undefined}
   */
  coTriMeshFlags(handle) {
    const ret = wasm.rawcolliderset_coTriMeshFlags(this.__wbg_ptr, handle);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * The vertices of this triangle mesh, polyline, convex polyhedron, segment, triangle or convex polyhedron, if it is one.
   *
   * For convex polyhedra, this returns the vertices of a convex hull recomputed with
   * `try_convex_hull`, so they may differ in count and order from the points the shape
   * was built from. This guarantees the result can be used to reconstruct the shape.
   * @param {number} handle
   * @returns {Float64Array | undefined}
   */
  coVertices(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coVertices(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * The volume of this collider.
   * @param {number} handle
   * @returns {number}
   */
  coVolume(handle) {
    const ret = wasm.rawcolliderset_coVolume(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @returns {Int32Array | undefined}
   */
  coVoxelData(handle) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawcolliderset_coVoxelData(retptr, this.__wbg_ptr, handle);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayI32FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 4, 4);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} handle
   * @returns {RawVector | undefined}
   */
  coVoxelSize(handle) {
    const ret = wasm.rawcolliderset_coVoxelSize(this.__wbg_ptr, handle);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @param {number} handle
   * @returns {boolean}
   */
  contains(handle) {
    const ret = wasm.rawcolliderset_contains(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @param {boolean} enabled
   * @param {RawShape} shape
   * @param {RawVector} translation
   * @param {RawRotation} rotation
   * @param {number} massPropsMode
   * @param {number} mass
   * @param {RawVector} centerOfMass
   * @param {RawVector} principalAngularInertia
   * @param {RawRotation} angularInertiaFrame
   * @param {number} density
   * @param {number} friction
   * @param {number} restitution
   * @param {number} frictionCombineRule
   * @param {number} restitutionCombineRule
   * @param {boolean} isSensor
   * @param {number} collisionGroups
   * @param {number} solverGroups
   * @param {number} activeCollisionTypes
   * @param {number} activeHooks
   * @param {number} activeEvents
   * @param {number} contactForceEventThreshold
   * @param {number} contactSkin
   * @param {boolean} hasParent
   * @param {number} parent
   * @param {RawRigidBodySet} bodies
   * @returns {number | undefined}
   */
  createCollider(enabled, shape, translation, rotation, massPropsMode, mass, centerOfMass, principalAngularInertia, angularInertiaFrame, density, friction, restitution, frictionCombineRule, restitutionCombineRule, isSensor, collisionGroups, solverGroups, activeCollisionTypes, activeHooks, activeEvents, contactForceEventThreshold, contactSkin, hasParent, parent, bodies) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      _assertClass(shape, RawShape);
      _assertClass(translation, RawVector);
      _assertClass(rotation, RawRotation);
      _assertClass(centerOfMass, RawVector);
      _assertClass(principalAngularInertia, RawVector);
      _assertClass(angularInertiaFrame, RawRotation);
      _assertClass(bodies, RawRigidBodySet);
      wasm.rawcolliderset_createCollider(retptr, this.__wbg_ptr, enabled, shape.__wbg_ptr, translation.__wbg_ptr, rotation.__wbg_ptr, massPropsMode, mass, centerOfMass.__wbg_ptr, principalAngularInertia.__wbg_ptr, angularInertiaFrame.__wbg_ptr, density, friction, restitution, frictionCombineRule, restitutionCombineRule, isSensor, collisionGroups, solverGroups, activeCollisionTypes, activeHooks, activeEvents, contactForceEventThreshold, contactSkin, hasParent, parent, bodies.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * Applies the given JavaScript function to the integer handle of each collider managed by this collider set.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each collider managed by this collider set. Called as `f(handle)`.
   * @param {Function} f
   */
  forEachColliderHandle(f) {
    try {
      wasm.rawcolliderset_forEachColliderHandle(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Checks if a collider with the given integer handle exists.
   * @param {number} handle
   * @returns {boolean}
   */
  isHandleValid(handle) {
    const ret = wasm.rawcolliderset_isHandleValid(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  len() {
    const ret = wasm.rawcolliderset_len(this.__wbg_ptr);
    return ret >>> 0;
  }
  constructor() {
    const ret = wasm.rawcolliderset_new();
    this.__wbg_ptr = ret;
    RawColliderSetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * Removes a collider from this set and wake-up the rigid-body it is attached to.
   * @param {number} handle
   * @param {RawIslandManager} islands
   * @param {RawRigidBodySet} bodies
   * @param {boolean} wakeUp
   */
  remove(handle, islands, bodies, wakeUp) {
    _assertClass(islands, RawIslandManager);
    _assertClass(bodies, RawRigidBodySet);
    wasm.rawcolliderset_remove(this.__wbg_ptr, handle, islands.__wbg_ptr, bodies.__wbg_ptr, wakeUp);
  }
};
if (Symbol.dispose) RawColliderSet.prototype[Symbol.dispose] = RawColliderSet.prototype.free;
var RawColliderShapeCastHit = class _RawColliderShapeCastHit {
  static __wrap(ptr) {
    const obj = Object.create(_RawColliderShapeCastHit.prototype);
    obj.__wbg_ptr = ptr;
    RawColliderShapeCastHitFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawColliderShapeCastHitFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcollidershapecasthit_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  colliderHandle() {
    const ret = wasm.rawcollidershapecasthit_colliderHandle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  getComponents(scratch_buffer) {
    try {
      wasm.rawcollidershapecasthit_getComponents(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawColliderShapeCastHit.prototype[Symbol.dispose] = RawColliderShapeCastHit.prototype.free;
var RawContactForceEvent = class _RawContactForceEvent {
  static __wrap(ptr) {
    const obj = Object.create(_RawContactForceEvent.prototype);
    obj.__wbg_ptr = ptr;
    RawContactForceEventFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawContactForceEventFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcontactforceevent_free(ptr, 0);
  }
  /**
   * The first collider involved in the contact.
   * @returns {number}
   */
  collider1() {
    const ret = wasm.rawcontactforceevent_collider1(this.__wbg_ptr);
    return ret;
  }
  /**
   * The second collider involved in the contact.
   * @returns {number}
   */
  collider2() {
    const ret = wasm.rawcontactforceevent_collider2(this.__wbg_ptr);
    return ret;
  }
  /**
   * The world-space (unit) direction of the force with strongest magnitude.
   * @param {Float64Array} scratch_buffer
   */
  max_force_direction(scratch_buffer) {
    try {
      wasm.rawcontactforceevent_max_force_direction(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The magnitude of the largest force at a contact point of this contact pair.
   * @returns {number}
   */
  max_force_magnitude() {
    const ret = wasm.rawcontactforceevent_max_force_magnitude(this.__wbg_ptr);
    return ret;
  }
  /**
   * The sum of all the forces between the two colliders.
   * @param {Float64Array} scratch_buffer
   */
  total_force(scratch_buffer) {
    try {
      wasm.rawcontactforceevent_total_force(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The sum of the magnitudes of each force between the two colliders.
   *
   * Note that this is **not** the same as the magnitude of `self.total_force`.
   * Here we are summing the magnitude of all the forces, instead of taking
   * the magnitude of their sum.
   * @returns {number}
   */
  total_force_magnitude() {
    const ret = wasm.rawcontactforceevent_total_force_magnitude(this.__wbg_ptr);
    return ret;
  }
  /**
   * BaseHalf (0003): the sum of the friction forces the first collider gave the second over the step, along their
   * surfaces: what `total_force`, along the normals alone, leaves out.
   * @param {Float64Array} scratch_buffer
   */
  total_friction_force(scratch_buffer) {
    try {
      wasm.rawcontactforceevent_total_friction_force(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawContactForceEvent.prototype[Symbol.dispose] = RawContactForceEvent.prototype.free;
var RawContactManifold = class _RawContactManifold {
  static __wrap(ptr) {
    const obj = Object.create(_RawContactManifold.prototype);
    obj.__wbg_ptr = ptr;
    RawContactManifoldFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawContactManifoldFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcontactmanifold_free(ptr, 0);
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_dist(i) {
    const ret = wasm.rawcontactmanifold_contact_dist(this.__wbg_ptr, i);
    return ret;
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_fid1(i) {
    const ret = wasm.rawcontactmanifold_contact_fid1(this.__wbg_ptr, i);
    return ret >>> 0;
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_fid2(i) {
    const ret = wasm.rawcontactmanifold_contact_fid2(this.__wbg_ptr, i);
    return ret >>> 0;
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_impulse(i) {
    const ret = wasm.rawcontactmanifold_contact_impulse(this.__wbg_ptr, i);
    return ret;
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  contact_local_p1(i, scratch_buffer) {
    try {
      const ret = wasm.rawcontactmanifold_contact_local_p1(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  contact_local_p2(i, scratch_buffer) {
    try {
      const ret = wasm.rawcontactmanifold_contact_local_p2(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_tangent_impulse_x(i) {
    const ret = wasm.rawcontactmanifold_contact_tangent_impulse_x(this.__wbg_ptr, i);
    return ret;
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  contact_tangent_impulse_y(i) {
    const ret = wasm.rawcontactmanifold_contact_tangent_impulse_y(this.__wbg_ptr, i);
    return ret;
  }
  /**
   * @returns {number}
   */
  friction() {
    const ret = wasm.rawcontactmanifold_friction(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  local_n1(scratch_buffer) {
    try {
      wasm.rawcontactmanifold_local_n1(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  local_n2(scratch_buffer) {
    try {
      wasm.rawcontactmanifold_local_n2(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  normal(scratch_buffer) {
    try {
      wasm.rawcontactmanifold_normal(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @returns {number}
   */
  num_contacts() {
    const ret = wasm.rawcontactmanifold_num_contacts(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  num_solver_contacts() {
    const ret = wasm.rawcontactmanifold_num_solver_contacts(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  restitution() {
    const ret = wasm.rawcontactmanifold_restitution(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {number} i
   * @returns {number}
   */
  solver_contact_dist(i) {
    const ret = wasm.rawcontactmanifold_solver_contact_dist(this.__wbg_ptr, i);
    return ret;
  }
  /**
   * @param {RawRigidBodySet} bodies
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  solver_contact_point(bodies, i, scratch_buffer) {
    try {
      _assertClass(bodies, RawRigidBodySet);
      const ret = wasm.rawcontactmanifold_solver_contact_point(this.__wbg_ptr, bodies.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   */
  solver_contact_tangent_velocity(i, scratch_buffer) {
    try {
      wasm.rawcontactmanifold_solver_contact_tangent_velocity(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @returns {number}
   */
  subshape1() {
    const ret = wasm.rawcontactmanifold_subshape1(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  subshape2() {
    const ret = wasm.rawcontactmanifold_subshape2(this.__wbg_ptr);
    return ret >>> 0;
  }
};
if (Symbol.dispose) RawContactManifold.prototype[Symbol.dispose] = RawContactManifold.prototype.free;
var RawContactPair = class _RawContactPair {
  static __wrap(ptr) {
    const obj = Object.create(_RawContactPair.prototype);
    obj.__wbg_ptr = ptr;
    RawContactPairFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawContactPairFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcontactpair_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  collider1() {
    const ret = wasm.rawcontactpair_collider1(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  collider2() {
    const ret = wasm.rawcontactpair_collider2(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {number} i
   * @returns {RawContactManifold | undefined}
   */
  contactManifold(i) {
    const ret = wasm.rawcontactpair_contactManifold(this.__wbg_ptr, i);
    return ret === 0 ? void 0 : RawContactManifold.__wrap(ret);
  }
  /**
   * @returns {number}
   */
  numContactManifolds() {
    const ret = wasm.rawcontactpair_numContactManifolds(this.__wbg_ptr);
    return ret >>> 0;
  }
};
if (Symbol.dispose) RawContactPair.prototype[Symbol.dispose] = RawContactPair.prototype.free;
var RawContactSurfaces = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawContactSurfacesFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawcontactsurfaces_free(ptr, 0);
  }
  /**
   * A table with no surface in it: `still`, the speed of slip below which a contact stands, and `breakLoose`, the slip
   * after which it slides, in the world's units.
   * @param {number} still
   * @param {number} breakLoose
   */
  constructor(still, breakLoose) {
    const ret = wasm.rawcontactsurfaces_new(still, breakLoose);
    this.__wbg_ptr = ret;
    RawContactSurfacesFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * BaseHalf (0010): the collider's material under a load: its Young's modulus, in the world's units of force over
   * area, its Poisson's ratio, and its loss tangent, the share of a cycle's elastic energy that turns to heat over 2 pi.
   * Two colliders that both have them resist rolling on each other (see `rolling`).
   * @param {number} handle
   * @param {number} modulus
   * @param {number} poisson
   * @param {number} loss
   */
  setElastic(handle, modulus, poisson, loss) {
    wasm.rawcontactsurfaces_setElastic(this.__wbg_ptr, handle, modulus, poisson, loss);
  }
  /**
   * The collider's coefficients of friction at rest and while it slides, the second not above the first.
   * @param {number} handle
   * @param {number} staticFriction
   * @param {number} dynamicFriction
   */
  setFriction(handle, staticFriction, dynamicFriction) {
    wasm.rawcontactsurfaces_setFriction(this.__wbg_ptr, handle, staticFriction, dynamicFriction);
  }
  /**
   * The coefficients of friction where the two colliders touch, at rest and while they slide, in place of the mean of
   * their own.
   * @param {number} handle1
   * @param {number} handle2
   * @param {number} staticFriction
   * @param {number} dynamicFriction
   */
  setPairFriction(handle1, handle2, staticFriction, dynamicFriction) {
    wasm.rawcontactsurfaces_setPairFriction(this.__wbg_ptr, handle1, handle2, staticFriction, dynamicFriction);
  }
  /**
   * The speed of the collider's face that moves, against its body, in the collider's own coordinates; the outward
   * normal of that face, in the same coordinates, of length 1; and the cosine of the cone about it within which a
   * contact is on that face (a belt's top).
   * @param {number} handle
   * @param {RawVector} velocity
   * @param {RawVector} facing
   * @param {number} within
   */
  setVelocity(handle, velocity, facing, within) {
    _assertClass(velocity, RawVector);
    _assertClass(facing, RawVector);
    wasm.rawcontactsurfaces_setVelocity(this.__wbg_ptr, handle, velocity.__wbg_ptr, facing.__wbg_ptr, within);
  }
};
if (Symbol.dispose) RawContactSurfaces.prototype[Symbol.dispose] = RawContactSurfaces.prototype.free;
var RawConvexMeshData = class _RawConvexMeshData {
  static __wrap(ptr) {
    const obj = Object.create(_RawConvexMeshData.prototype);
    obj.__wbg_ptr = ptr;
    RawConvexMeshDataFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawConvexMeshDataFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawconvexmeshdata_free(ptr, 0);
  }
  /**
   * @returns {Uint32Array}
   */
  get indices() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.__wbg_get_rawconvexmeshdata_indices(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      var v1 = getArrayU32FromWasm0(r0, r1).slice();
      wasm.__wbindgen_export2(r0, r1 * 4, 4);
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {Float64Array}
   */
  get vertices() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.__wbg_get_rawconvexmeshdata_vertices(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      var v1 = getArrayF64FromWasm0(r0, r1).slice();
      wasm.__wbindgen_export2(r0, r1 * 8, 8);
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {Uint32Array} arg0
   */
  set indices(arg0) {
    const ptr0 = passArray32ToWasm0(arg0, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rawconvexmeshdata_indices(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * @param {Float64Array} arg0
   */
  set vertices(arg0) {
    const ptr0 = passArrayF64ToWasm0(arg0, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    wasm.__wbg_set_rawconvexmeshdata_vertices(this.__wbg_ptr, ptr0, len0);
  }
};
if (Symbol.dispose) RawConvexMeshData.prototype[Symbol.dispose] = RawConvexMeshData.prototype.free;
var RawDebugRenderPipeline = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawDebugRenderPipelineFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawdebugrenderpipeline_free(ptr, 0);
  }
  /**
   * @returns {Float64Array}
   */
  colors() {
    const ret = wasm.rawdebugrenderpipeline_colors(this.__wbg_ptr);
    return takeObject(ret);
  }
  constructor() {
    const ret = wasm.rawdebugrenderpipeline_new();
    this.__wbg_ptr = ret;
    RawDebugRenderPipelineFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} impulse_joints
   * @param {RawMultibodyJointSet} multibody_joints
   * @param {RawNarrowPhase} narrow_phase
   * @param {number} filter_flags
   * @param {Function} filter_predicate
   */
  render(bodies, colliders, impulse_joints, multibody_joints, narrow_phase, filter_flags, filter_predicate) {
    try {
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(impulse_joints, RawImpulseJointSet);
      _assertClass(multibody_joints, RawMultibodyJointSet);
      _assertClass(narrow_phase, RawNarrowPhase);
      wasm.rawdebugrenderpipeline_render(this.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, impulse_joints.__wbg_ptr, multibody_joints.__wbg_ptr, narrow_phase.__wbg_ptr, filter_flags, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @returns {Float64Array}
   */
  vertices() {
    const ret = wasm.rawdebugrenderpipeline_vertices(this.__wbg_ptr);
    return takeObject(ret);
  }
};
if (Symbol.dispose) RawDebugRenderPipeline.prototype[Symbol.dispose] = RawDebugRenderPipeline.prototype.free;
var RawDeserializedWorld = class _RawDeserializedWorld {
  static __wrap(ptr) {
    const obj = Object.create(_RawDeserializedWorld.prototype);
    obj.__wbg_ptr = ptr;
    RawDeserializedWorldFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawDeserializedWorldFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawdeserializedworld_free(ptr, 0);
  }
  /**
   * @returns {RawRigidBodySet | undefined}
   */
  takeBodies() {
    const ret = wasm.rawdeserializedworld_takeBodies(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawRigidBodySet.__wrap(ret);
  }
  /**
   * @returns {RawBroadPhase | undefined}
   */
  takeBroadPhase() {
    const ret = wasm.rawdeserializedworld_takeBroadPhase(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawBroadPhase.__wrap(ret);
  }
  /**
   * @returns {RawColliderSet | undefined}
   */
  takeColliders() {
    const ret = wasm.rawdeserializedworld_takeColliders(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawColliderSet.__wrap(ret);
  }
  /**
   * @returns {RawVector | undefined}
   */
  takeGravity() {
    const ret = wasm.rawdeserializedworld_takeGravity(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @returns {RawImpulseJointSet | undefined}
   */
  takeImpulseJoints() {
    const ret = wasm.rawdeserializedworld_takeImpulseJoints(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawImpulseJointSet.__wrap(ret);
  }
  /**
   * @returns {RawIntegrationParameters | undefined}
   */
  takeIntegrationParameters() {
    const ret = wasm.rawdeserializedworld_takeIntegrationParameters(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawIntegrationParameters.__wrap(ret);
  }
  /**
   * @returns {RawIslandManager | undefined}
   */
  takeIslandManager() {
    const ret = wasm.rawdeserializedworld_takeIslandManager(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawIslandManager.__wrap(ret);
  }
  /**
   * @returns {RawMultibodyJointSet | undefined}
   */
  takeMultibodyJoints() {
    const ret = wasm.rawdeserializedworld_takeMultibodyJoints(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawMultibodyJointSet.__wrap(ret);
  }
  /**
   * @returns {RawNarrowPhase | undefined}
   */
  takeNarrowPhase() {
    const ret = wasm.rawdeserializedworld_takeNarrowPhase(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawNarrowPhase.__wrap(ret);
  }
};
if (Symbol.dispose) RawDeserializedWorld.prototype[Symbol.dispose] = RawDeserializedWorld.prototype.free;
var RawDynamicRayCastVehicleController = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawDynamicRayCastVehicleControllerFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawdynamicraycastvehiclecontroller_free(ptr, 0);
  }
  /**
   * @param {RawVector} chassis_connection_cs
   * @param {RawVector} direction_cs
   * @param {RawVector} axle_cs
   * @param {number} suspension_rest_length
   * @param {number} radius
   */
  add_wheel(chassis_connection_cs, direction_cs, axle_cs, suspension_rest_length, radius) {
    _assertClass(chassis_connection_cs, RawVector);
    _assertClass(direction_cs, RawVector);
    _assertClass(axle_cs, RawVector);
    wasm.rawdynamicraycastvehiclecontroller_add_wheel(this.__wbg_ptr, chassis_connection_cs.__wbg_ptr, direction_cs.__wbg_ptr, axle_cs.__wbg_ptr, suspension_rest_length, radius);
  }
  /**
   * @returns {number}
   */
  chassis() {
    const ret = wasm.rawdynamicraycastvehiclecontroller_chassis(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  current_vehicle_speed() {
    const ret = wasm.rawdynamicraycastvehiclecontroller_current_vehicle_speed(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  index_forward_axis() {
    const ret = wasm.rawdynamicraycastvehiclecontroller_index_forward_axis(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  index_up_axis() {
    const ret = wasm.rawdynamicraycastvehiclecontroller_index_up_axis(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @param {number} chassis
   */
  constructor(chassis) {
    const ret = wasm.rawdynamicraycastvehiclecontroller_new(chassis);
    this.__wbg_ptr = ret;
    RawDynamicRayCastVehicleControllerFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {number}
   */
  num_wheels() {
    const ret = wasm.rawdynamicraycastvehiclecontroller_num_wheels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @param {number} axis
   */
  set_index_forward_axis(axis) {
    wasm.rawdynamicraycastvehiclecontroller_set_index_forward_axis(this.__wbg_ptr, axis);
  }
  /**
   * @param {number} axis
   */
  set_index_up_axis(axis) {
    wasm.rawdynamicraycastvehiclecontroller_set_index_up_axis(this.__wbg_ptr, axis);
  }
  /**
   * @param {number} i
   * @param {RawVector} value
   */
  set_wheel_axle_cs(i, value) {
    _assertClass(value, RawVector);
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_axle_cs(this.__wbg_ptr, i, value.__wbg_ptr);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_brake(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_brake(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {RawVector} value
   */
  set_wheel_chassis_connection_point_cs(i, value) {
    _assertClass(value, RawVector);
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_chassis_connection_point_cs(this.__wbg_ptr, i, value.__wbg_ptr);
  }
  /**
   * @param {number} i
   * @param {RawVector} value
   */
  set_wheel_direction_cs(i, value) {
    _assertClass(value, RawVector);
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_direction_cs(this.__wbg_ptr, i, value.__wbg_ptr);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_engine_force(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_engine_force(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_friction_slip(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_friction_slip(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_max_suspension_force(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_max_suspension_force(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_max_suspension_travel(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_max_suspension_travel(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_radius(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_radius(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} stiffness
   */
  set_wheel_side_friction_stiffness(i, stiffness) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_side_friction_stiffness(this.__wbg_ptr, i, stiffness);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_steering(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_steering(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_suspension_compression(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_suspension_compression(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_suspension_relaxation(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_suspension_relaxation(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_suspension_rest_length(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_suspension_rest_length(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} i
   * @param {number} value
   */
  set_wheel_suspension_stiffness(i, value) {
    wasm.rawdynamicraycastvehiclecontroller_set_wheel_suspension_stiffness(this.__wbg_ptr, i, value);
  }
  /**
   * @param {number} dt
   * @param {RawBroadPhase} broad_phase
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {Function} filter_predicate
   */
  update_vehicle(dt, broad_phase, narrow_phase, bodies, colliders, filter_flags, filter_groups, filter_predicate) {
    try {
      _assertClass(broad_phase, RawBroadPhase);
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      wasm.rawdynamicraycastvehiclecontroller_update_vehicle(this.__wbg_ptr, dt, broad_phase.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_axle_cs(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_axle_cs(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_brake(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_brake(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_chassis_connection_point_cs(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_chassis_connection_point_cs(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_contact_normal_ws(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_contact_normal_ws(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_contact_point_ws(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_contact_point_ws(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_direction_cs(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_direction_cs(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_engine_force(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_engine_force(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_forward_impulse(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_forward_impulse(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_friction_slip(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_friction_slip(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_ground_object(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_ground_object(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @param {Float64Array} scratch_buffer
   * @returns {boolean}
   */
  wheel_hard_point_ws(i, scratch_buffer) {
    try {
      const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_hard_point_ws(this.__wbg_ptr, i, addBorrowedObject(scratch_buffer));
      return ret !== 0;
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @returns {boolean}
   */
  wheel_is_in_contact(i) {
    const ret = wasm.rawdynamicraycastvehiclecontroller_wheel_is_in_contact(this.__wbg_ptr, i);
    return ret !== 0;
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_max_suspension_force(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_max_suspension_force(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_max_suspension_travel(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_max_suspension_travel(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_radius(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_radius(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_rotation(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_rotation(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_side_friction_stiffness(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_side_friction_stiffness(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_side_impulse(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_side_impulse(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_steering(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_steering(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_compression(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_compression(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_force(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_force(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_length(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_length(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_relaxation(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_relaxation(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_rest_length(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_rest_length(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} i
   * @returns {number | undefined}
   */
  wheel_suspension_stiffness(i) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawdynamicraycastvehiclecontroller_wheel_suspension_stiffness(retptr, this.__wbg_ptr, i);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
};
if (Symbol.dispose) RawDynamicRayCastVehicleController.prototype[Symbol.dispose] = RawDynamicRayCastVehicleController.prototype.free;
var RawEventQueue = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawEventQueueFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_raweventqueue_free(ptr, 0);
  }
  /**
   * Removes all events contained by this collector.
   */
  clear() {
    wasm.raweventqueue_clear(this.__wbg_ptr);
  }
  /**
   * Applies the given javascript closure on each collision event of this collector, then clear
   * the internal collision event buffer.
   *
   * # Parameters
   * - `f(handle1, handle2, started)`:  JavaScript closure applied to each collision event. The
   * closure should take three arguments: two integers representing the handles of the colliders
   * involved in the collision, and a boolean indicating if the collision started (true) or stopped
   * (false).
   * @param {Function} f
   */
  drainCollisionEvents(f) {
    try {
      wasm.raweventqueue_drainCollisionEvents(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {Function} f
   */
  drainContactForceEvents(f) {
    try {
      wasm.raweventqueue_drainContactForceEvents(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Creates a new event collector.
   *
   * # Parameters
   * - `autoDrain`: setting this to `true` is strongly recommended. If true, the collector will
   * be automatically drained before each `world.step(collector)`. If false, the collector will
   * keep all events in memory unless it is manually drained/cleared; this may lead to unbounded use of
   * RAM if no drain is performed.
   * @param {boolean} autoDrain
   */
  constructor(autoDrain) {
    const ret = wasm.raweventqueue_new(autoDrain);
    this.__wbg_ptr = ret;
    RawEventQueueFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) RawEventQueue.prototype[Symbol.dispose] = RawEventQueue.prototype.free;
var RawFeatureType = Object.freeze({
  Vertex: 0,
  "0": "Vertex",
  Edge: 1,
  "1": "Edge",
  Face: 2,
  "2": "Face",
  Unknown: 3,
  "3": "Unknown"
});
var RawGenericJoint = class _RawGenericJoint {
  static __wrap(ptr) {
    const obj = Object.create(_RawGenericJoint.prototype);
    obj.__wbg_ptr = ptr;
    RawGenericJointFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawGenericJointFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawgenericjoint_free(ptr, 0);
  }
  /**
   * Creates a new joint descriptor that builds a Fixed joint.
   *
   * A fixed joint removes all the degrees of freedom between the affected bodies.
   * @param {RawVector} anchor1
   * @param {RawRotation} axes1
   * @param {RawVector} anchor2
   * @param {RawRotation} axes2
   * @returns {RawGenericJoint}
   */
  static fixed(anchor1, axes1, anchor2, axes2) {
    _assertClass(anchor1, RawVector);
    _assertClass(axes1, RawRotation);
    _assertClass(anchor2, RawVector);
    _assertClass(axes2, RawRotation);
    const ret = wasm.rawgenericjoint_fixed(anchor1.__wbg_ptr, axes1.__wbg_ptr, anchor2.__wbg_ptr, axes2.__wbg_ptr);
    return _RawGenericJoint.__wrap(ret);
  }
  /**
   * Creates a new joint descriptor that builds generic joints.
   *
   * Generic joints allow arbitrary axes of freedom to be selected
   * for the joint from the available 6 degrees of freedom.
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @param {RawVector} axis
   * @param {number} lockedAxes
   * @returns {RawGenericJoint | undefined}
   */
  static generic(anchor1, anchor2, axis, lockedAxes) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    _assertClass(axis, RawVector);
    const ret = wasm.rawgenericjoint_generic(anchor1.__wbg_ptr, anchor2.__wbg_ptr, axis.__wbg_ptr, lockedAxes);
    return ret === 0 ? void 0 : _RawGenericJoint.__wrap(ret);
  }
  /**
   * Creates a new joint descriptor that builds a Prismatic joint.
   *
   * A prismatic joint removes all the degrees of freedom between the
   * affected bodies, except for the translation along one axis.
   *
   * Returns `None` if any of the provided axes cannot be normalized.
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @param {RawVector} axis
   * @param {boolean} limitsEnabled
   * @param {number} limitsMin
   * @param {number} limitsMax
   * @returns {RawGenericJoint | undefined}
   */
  static prismatic(anchor1, anchor2, axis, limitsEnabled, limitsMin, limitsMax) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    _assertClass(axis, RawVector);
    const ret = wasm.rawgenericjoint_prismatic(anchor1.__wbg_ptr, anchor2.__wbg_ptr, axis.__wbg_ptr, limitsEnabled, limitsMin, limitsMax);
    return ret === 0 ? void 0 : _RawGenericJoint.__wrap(ret);
  }
  /**
   * Create a new joint descriptor that builds Revolute joints.
   *
   * A revolute joint removes all degrees of freedom between the affected
   * bodies except for the rotation along one axis.
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @param {RawVector} axis
   * @returns {RawGenericJoint | undefined}
   */
  static revolute(anchor1, anchor2, axis) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    _assertClass(axis, RawVector);
    const ret = wasm.rawgenericjoint_revolute(anchor1.__wbg_ptr, anchor2.__wbg_ptr, axis.__wbg_ptr);
    return ret === 0 ? void 0 : _RawGenericJoint.__wrap(ret);
  }
  /**
   * Create a new joint descriptor that builds Revolute joints with
   * independent local axes for each attached rigid-body.
   *
   * This is equivalent to a revolute generic joint with all linear axes
   * locked and only angular X free, but it preserves the local hinge axis
   * on each body instead of assuming they are identical.
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @param {RawVector} axis1
   * @param {RawVector} axis2
   * @returns {RawGenericJoint | undefined}
   */
  static revoluteWithAxes(anchor1, anchor2, axis1, axis2) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    _assertClass(axis1, RawVector);
    _assertClass(axis2, RawVector);
    const ret = wasm.rawgenericjoint_revoluteWithAxes(anchor1.__wbg_ptr, anchor2.__wbg_ptr, axis1.__wbg_ptr, axis2.__wbg_ptr);
    return ret === 0 ? void 0 : _RawGenericJoint.__wrap(ret);
  }
  /**
   * @param {number} length
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @returns {RawGenericJoint}
   */
  static rope(length, anchor1, anchor2) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    const ret = wasm.rawgenericjoint_rope(length, anchor1.__wbg_ptr, anchor2.__wbg_ptr);
    return _RawGenericJoint.__wrap(ret);
  }
  /**
   * Create a new joint descriptor that builds spherical joints.
   *
   * A spherical joints allows three relative rotational degrees of freedom
   * by preventing any relative translation between the anchors of the
   * two attached rigid-bodies.
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @returns {RawGenericJoint}
   */
  static spherical(anchor1, anchor2) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    const ret = wasm.rawgenericjoint_spherical(anchor1.__wbg_ptr, anchor2.__wbg_ptr);
    return _RawGenericJoint.__wrap(ret);
  }
  /**
   * @param {number} rest_length
   * @param {number} stiffness
   * @param {number} damping
   * @param {RawVector} anchor1
   * @param {RawVector} anchor2
   * @returns {RawGenericJoint}
   */
  static spring(rest_length, stiffness, damping, anchor1, anchor2) {
    _assertClass(anchor1, RawVector);
    _assertClass(anchor2, RawVector);
    const ret = wasm.rawgenericjoint_spring(rest_length, stiffness, damping, anchor1.__wbg_ptr, anchor2.__wbg_ptr);
    return _RawGenericJoint.__wrap(ret);
  }
};
if (Symbol.dispose) RawGenericJoint.prototype[Symbol.dispose] = RawGenericJoint.prototype.free;
var RawImpulseJointSet = class _RawImpulseJointSet {
  static __wrap(ptr) {
    const obj = Object.create(_RawImpulseJointSet.prototype);
    obj.__wbg_ptr = ptr;
    RawImpulseJointSetFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawImpulseJointSetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawimpulsejointset_free(ptr, 0);
  }
  /**
   * @param {number} handle
   * @returns {boolean}
   */
  contains(handle) {
    const ret = wasm.rawimpulsejointset_contains(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @param {RawGenericJoint} params
   * @param {number} parent1
   * @param {number} parent2
   * @param {boolean} wake_up
   * @returns {number}
   */
  createJoint(params, parent1, parent2, wake_up) {
    _assertClass(params, RawGenericJoint);
    const ret = wasm.rawimpulsejointset_createJoint(this.__wbg_ptr, params.__wbg_ptr, parent1, parent2, wake_up);
    return ret;
  }
  /**
   * Applies the given JavaScript function to the integer handle of each joint attached to the given rigid-body.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each joint attached to the rigid-body. Called as `f(collider)`.
   * @param {number} body
   * @param {Function} f
   */
  forEachJointAttachedToRigidBody(body, f) {
    try {
      wasm.rawimpulsejointset_forEachJointAttachedToRigidBody(this.__wbg_ptr, body, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Applies the given JavaScript function to the integer handle of each joint managed by this physics world.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each joint managed by this set. Called as `f(collider)`.
   * @param {Function} f
   */
  forEachJointHandle(f) {
    try {
      wasm.rawimpulsejointset_forEachJointHandle(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The position of the second anchor of this joint.
   *
   * The second anchor gives the position of the points application point on the
   * local frame of the second rigid-body it is attached to.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  jointAnchor1(handle, scratch_buffer) {
    try {
      wasm.rawimpulsejointset_jointAnchor1(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The position of the second anchor of this joint.
   *
   * The second anchor gives the position of the points application point on the
   * local frame of the second rigid-body it is attached to.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  jointAnchor2(handle, scratch_buffer) {
    try {
      wasm.rawimpulsejointset_jointAnchor2(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The unique integer identifier of the first rigid-body this joint it attached to.
   * @param {number} handle
   * @returns {number}
   */
  jointBodyHandle1(handle) {
    const ret = wasm.rawimpulsejointset_jointBodyHandle1(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The unique integer identifier of the second rigid-body this joint is attached to.
   * @param {number} handle
   * @returns {number}
   */
  jointBodyHandle2(handle) {
    const ret = wasm.rawimpulsejointset_jointBodyHandle2(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetPos
   * @param {number} targetVel
   * @param {number} stiffness
   * @param {number} damping
   */
  jointConfigureMotor(handle, axis, targetPos, targetVel, stiffness, damping) {
    wasm.rawimpulsejointset_jointConfigureMotor(this.__wbg_ptr, handle, axis, targetPos, targetVel, stiffness, damping);
  }
  /**
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {RawMotorModel} model
   */
  jointConfigureMotorModel(handle, axis, model) {
    wasm.rawimpulsejointset_jointConfigureMotorModel(this.__wbg_ptr, handle, axis, model);
  }
  /**
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetPos
   * @param {number} stiffness
   * @param {number} damping
   */
  jointConfigureMotorPosition(handle, axis, targetPos, stiffness, damping) {
    wasm.rawimpulsejointset_jointConfigureMotorPosition(this.__wbg_ptr, handle, axis, targetPos, stiffness, damping);
  }
  /**
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetVel
   * @param {number} factor
   */
  jointConfigureMotorVelocity(handle, axis, targetVel, factor) {
    wasm.rawimpulsejointset_jointConfigureMotorVelocity(this.__wbg_ptr, handle, axis, targetVel, factor);
  }
  /**
   * Are contacts between the rigid-bodies attached by this joint enabled?
   * @param {number} handle
   * @returns {boolean}
   */
  jointContactsEnabled(handle) {
    const ret = wasm.rawimpulsejointset_jointContactsEnabled(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * The angular part of the joint’s local frame relative to the first rigid-body it is attached to.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  jointFrameX1(handle, scratch_buffer) {
    try {
      wasm.rawimpulsejointset_jointFrameX1(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The angular part of the joint’s local frame relative to the second rigid-body it is attached to.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  jointFrameX2(handle, scratch_buffer) {
    try {
      wasm.rawimpulsejointset_jointFrameX2(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * BaseHalf (0018): the impulse the friction of a degree of freedom gave it in the last substep of the last step.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointFrictionImpulse(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointFrictionImpulse(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * BaseHalf (0017): the impulse the end of a degree of freedom gave it in the last substep of the last step: more than 0
   * at its upper end, less than 0 at its lower, and 0 where neither holds it.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointLimitImpulse(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointLimitImpulse(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * Are the limits for this joint enabled?
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {boolean}
   */
  jointLimitsEnabled(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointLimitsEnabled(this.__wbg_ptr, handle, axis);
    return ret !== 0;
  }
  /**
   * If this is a prismatic joint, returns its upper limit.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointLimitsMax(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointLimitsMax(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * Return the lower limit along the given joint axis.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointLimitsMin(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointLimitsMin(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * BaseHalf (0018): the impulse the motor of a degree of freedom gave it in the last substep of the last step.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointMotorImpulse(handle, axis) {
    const ret = wasm.rawimpulsejointset_jointMotorImpulse(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * Sets the position of the first local anchor
   * @param {number} handle
   * @param {RawVector} newPos
   */
  jointSetAnchor1(handle, newPos) {
    _assertClass(newPos, RawVector);
    wasm.rawimpulsejointset_jointSetAnchor1(this.__wbg_ptr, handle, newPos.__wbg_ptr);
  }
  /**
   * Sets the position of the second local anchor
   * @param {number} handle
   * @param {RawVector} newPos
   */
  jointSetAnchor2(handle, newPos) {
    _assertClass(newPos, RawVector);
    wasm.rawimpulsejointset_jointSetAnchor2(this.__wbg_ptr, handle, newPos.__wbg_ptr);
  }
  /**
   * BaseHalf (0004): the armature of a degree of freedom, the inertia of a rotor geared to it as it sees it.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} armature
   */
  jointSetArmature(handle, axis, armature) {
    wasm.rawimpulsejointset_jointSetArmature(this.__wbg_ptr, handle, axis, armature);
  }
  /**
   * BaseHalf (0004): the force or torque a motor gives the rotor of a degree of freedom's armature.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} torque
   */
  jointSetArmatureTorque(handle, axis, torque) {
    wasm.rawimpulsejointset_jointSetArmatureTorque(this.__wbg_ptr, handle, axis, torque);
  }
  /**
   * Sets whether contacts are enabled between the rigid-bodies attached by this joint.
   * @param {number} handle
   * @param {boolean} enabled
   */
  jointSetContactsEnabled(handle, enabled) {
    wasm.rawimpulsejointset_jointSetContactsEnabled(this.__wbg_ptr, handle, enabled);
  }
  /**
   * Sets the angular part of the joint's local frame relative to the first rigid-body.
   * @param {number} handle
   * @param {RawRotation} newRot
   */
  jointSetFrameX1(handle, newRot) {
    _assertClass(newRot, RawRotation);
    wasm.rawimpulsejointset_jointSetFrameX1(this.__wbg_ptr, handle, newRot.__wbg_ptr);
  }
  /**
   * Sets the angular part of the joint's local frame relative to the second rigid-body.
   * @param {number} handle
   * @param {RawRotation} newRot
   */
  jointSetFrameX2(handle, newRot) {
    _assertClass(newRot, RawRotation);
    wasm.rawimpulsejointset_jointSetFrameX2(this.__wbg_ptr, handle, newRot.__wbg_ptr);
  }
  /**
   * BaseHalf (0004): the Coulomb friction of a degree of freedom, the most force or torque it holds it with.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} friction
   */
  jointSetFriction(handle, axis, friction) {
    wasm.rawimpulsejointset_jointSetFriction(this.__wbg_ptr, handle, axis, friction);
  }
  /**
   * Enables and sets the joint limits
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} min
   * @param {number} max
   */
  jointSetLimits(handle, axis, min, max) {
    wasm.rawimpulsejointset_jointSetLimits(this.__wbg_ptr, handle, axis, min, max);
  }
  /**
   * Sets the full local frame (anchor + rotation) for the first rigid-body attachment.
   * @param {number} handle
   * @param {RawVector} anchor
   * @param {RawRotation} rot
   */
  jointSetLocalFrame1(handle, anchor, rot) {
    _assertClass(anchor, RawVector);
    _assertClass(rot, RawRotation);
    wasm.rawimpulsejointset_jointSetLocalFrame1(this.__wbg_ptr, handle, anchor.__wbg_ptr, rot.__wbg_ptr);
  }
  /**
   * Sets the full local frame (anchor + rotation) for the second rigid-body attachment.
   * @param {number} handle
   * @param {RawVector} anchor
   * @param {RawRotation} rot
   */
  jointSetLocalFrame2(handle, anchor, rot) {
    _assertClass(anchor, RawVector);
    _assertClass(rot, RawRotation);
    wasm.rawimpulsejointset_jointSetLocalFrame2(this.__wbg_ptr, handle, anchor.__wbg_ptr, rot.__wbg_ptr);
  }
  /**
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} maxForce
   */
  jointSetMotorMaxForce(handle, axis, maxForce) {
    wasm.rawimpulsejointset_jointSetMotorMaxForce(this.__wbg_ptr, handle, axis, maxForce);
  }
  /**
   * The type of this joint.
   * @param {number} handle
   * @returns {RawJointType}
   */
  jointType(handle) {
    const ret = wasm.rawimpulsejointset_jointType(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * @returns {number}
   */
  len() {
    const ret = wasm.rawimpulsejointset_len(this.__wbg_ptr);
    return ret >>> 0;
  }
  constructor() {
    const ret = wasm.rawimpulsejointset_new();
    this.__wbg_ptr = ret;
    RawImpulseJointSetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {number} handle
   * @param {boolean} wakeUp
   */
  remove(handle, wakeUp) {
    wasm.rawimpulsejointset_remove(this.__wbg_ptr, handle, wakeUp);
  }
};
if (Symbol.dispose) RawImpulseJointSet.prototype[Symbol.dispose] = RawImpulseJointSet.prototype.free;
var RawIntegrationParameters = class _RawIntegrationParameters {
  static __wrap(ptr) {
    const obj = Object.create(_RawIntegrationParameters.prototype);
    obj.__wbg_ptr = ptr;
    RawIntegrationParametersFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawIntegrationParametersFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawintegrationparameters_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get contact_erp() {
    const ret = wasm.rawintegrationparameters_contact_erp(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get dt() {
    const ret = wasm.rawintegrationparameters_dt(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get lengthUnit() {
    const ret = wasm.rawintegrationparameters_lengthUnit(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get maxCcdSubsteps() {
    const ret = wasm.rawintegrationparameters_maxCcdSubsteps(this.__wbg_ptr);
    return ret >>> 0;
  }
  constructor() {
    const ret = wasm.rawintegrationparameters_new();
    this.__wbg_ptr = ret;
    RawIntegrationParametersFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {number}
   */
  get normalizedAllowedLinearError() {
    const ret = wasm.rawintegrationparameters_normalizedAllowedLinearError(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get normalizedPredictionDistance() {
    const ret = wasm.rawintegrationparameters_normalizedPredictionDistance(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get numInternalPgsIterations() {
    const ret = wasm.rawintegrationparameters_numInternalPgsIterations(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get numSolverIterations() {
    const ret = wasm.rawintegrationparameters_numSolverIterations(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @param {number} value
   */
  set contact_natural_frequency(value) {
    wasm.rawintegrationparameters_set_contact_natural_frequency(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set dt(value) {
    wasm.rawintegrationparameters_set_dt(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set lengthUnit(value) {
    wasm.rawintegrationparameters_set_lengthUnit(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set maxCcdSubsteps(value) {
    wasm.rawintegrationparameters_set_maxCcdSubsteps(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set normalizedAllowedLinearError(value) {
    wasm.rawintegrationparameters_set_normalizedAllowedLinearError(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set normalizedPredictionDistance(value) {
    wasm.rawintegrationparameters_set_normalizedPredictionDistance(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set numInternalPgsIterations(value) {
    wasm.rawintegrationparameters_set_numInternalPgsIterations(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  set numSolverIterations(value) {
    wasm.rawintegrationparameters_set_numSolverIterations(this.__wbg_ptr, value);
  }
};
if (Symbol.dispose) RawIntegrationParameters.prototype[Symbol.dispose] = RawIntegrationParameters.prototype.free;
var RawIslandManager = class _RawIslandManager {
  static __wrap(ptr) {
    const obj = Object.create(_RawIslandManager.prototype);
    obj.__wbg_ptr = ptr;
    RawIslandManagerFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawIslandManagerFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawislandmanager_free(ptr, 0);
  }
  /**
   * Applies the given JavaScript function to the integer handle of each active rigid-body
   * managed by this island manager.
   *
   * After a short time of inactivity, a rigid-body is automatically deactivated ("asleep") by
   * the physics engine in order to save computational power. A sleeping rigid-body never moves
   * unless it is moved manually by the user.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each active rigid-body managed by this
   *   set. Called as `f(collider)`.
   * @param {Function} f
   */
  forEachActiveRigidBodyHandle(f) {
    try {
      wasm.rawislandmanager_forEachActiveRigidBodyHandle(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  constructor() {
    const ret = wasm.rawislandmanager_new();
    this.__wbg_ptr = ret;
    RawIslandManagerFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) RawIslandManager.prototype[Symbol.dispose] = RawIslandManager.prototype.free;
var RawJointAxis = Object.freeze({
  LinX: 0,
  "0": "LinX",
  LinY: 1,
  "1": "LinY",
  LinZ: 2,
  "2": "LinZ",
  AngX: 3,
  "3": "AngX",
  AngY: 4,
  "4": "AngY",
  AngZ: 5,
  "5": "AngZ"
});
var RawJointType = Object.freeze({
  Revolute: 0,
  "0": "Revolute",
  Fixed: 1,
  "1": "Fixed",
  Prismatic: 2,
  "2": "Prismatic",
  Rope: 3,
  "3": "Rope",
  Spring: 4,
  "4": "Spring",
  Spherical: 5,
  "5": "Spherical",
  Generic: 6,
  "6": "Generic"
});
var RawKinematicCharacterController = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawKinematicCharacterControllerFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawkinematiccharactercontroller_free(ptr, 0);
  }
  /**
   * @returns {boolean}
   */
  autostepEnabled() {
    const ret = wasm.rawkinematiccharactercontroller_autostepEnabled(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {boolean | undefined}
   */
  autostepIncludesDynamicBodies() {
    const ret = wasm.rawkinematiccharactercontroller_autostepIncludesDynamicBodies(this.__wbg_ptr);
    return ret === 16777215 ? void 0 : ret !== 0;
  }
  /**
   * @returns {number | undefined}
   */
  autostepMaxHeight() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawkinematiccharactercontroller_autostepMaxHeight(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {number | undefined}
   */
  autostepMinWidth() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawkinematiccharactercontroller_autostepMinWidth(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} dt
   * @param {RawBroadPhase} broad_phase
   * @param {RawNarrowPhase} narrow_phase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {number} collider_handle
   * @param {RawVector} desired_translation_delta
   * @param {boolean} apply_impulses_to_dynamic_bodies
   * @param {number | null | undefined} character_mass
   * @param {number} filter_flags
   * @param {number | null | undefined} filter_groups
   * @param {Function} filter_predicate
   */
  computeColliderMovement(dt, broad_phase, narrow_phase, bodies, colliders, collider_handle, desired_translation_delta, apply_impulses_to_dynamic_bodies, character_mass, filter_flags, filter_groups, filter_predicate) {
    try {
      _assertClass(broad_phase, RawBroadPhase);
      _assertClass(narrow_phase, RawNarrowPhase);
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(colliders, RawColliderSet);
      _assertClass(desired_translation_delta, RawVector);
      wasm.rawkinematiccharactercontroller_computeColliderMovement(this.__wbg_ptr, dt, broad_phase.__wbg_ptr, narrow_phase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, collider_handle, desired_translation_delta.__wbg_ptr, apply_impulses_to_dynamic_bodies, !isLikeNone(character_mass), isLikeNone(character_mass) ? 0 : character_mass, filter_flags, isLikeNone(filter_groups) ? Number.MAX_SAFE_INTEGER : filter_groups >>> 0, addBorrowedObject(filter_predicate));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} i
   * @param {RawCharacterCollision} collision
   * @returns {boolean}
   */
  computedCollision(i, collision) {
    _assertClass(collision, RawCharacterCollision);
    const ret = wasm.rawkinematiccharactercontroller_computedCollision(this.__wbg_ptr, i, collision.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {boolean}
   */
  computedGrounded() {
    const ret = wasm.rawkinematiccharactercontroller_computedGrounded(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  computedMovement(scratch_buffer) {
    try {
      wasm.rawkinematiccharactercontroller_computedMovement(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  disableAutostep() {
    wasm.rawkinematiccharactercontroller_disableAutostep(this.__wbg_ptr);
  }
  disableSnapToGround() {
    wasm.rawkinematiccharactercontroller_disableSnapToGround(this.__wbg_ptr);
  }
  /**
   * @param {number} maxHeight
   * @param {number} minWidth
   * @param {boolean} includeDynamicBodies
   */
  enableAutostep(maxHeight, minWidth, includeDynamicBodies) {
    wasm.rawkinematiccharactercontroller_enableAutostep(this.__wbg_ptr, maxHeight, minWidth, includeDynamicBodies);
  }
  /**
   * @param {number} distance
   */
  enableSnapToGround(distance) {
    wasm.rawkinematiccharactercontroller_enableSnapToGround(this.__wbg_ptr, distance);
  }
  /**
   * @returns {number}
   */
  maxSlopeClimbAngle() {
    const ret = wasm.rawkinematiccharactercontroller_maxSlopeClimbAngle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  minSlopeSlideAngle() {
    const ret = wasm.rawkinematiccharactercontroller_minSlopeSlideAngle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {number} offset
   */
  constructor(offset) {
    const ret = wasm.rawkinematiccharactercontroller_new(offset);
    this.__wbg_ptr = ret;
    RawKinematicCharacterControllerFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {number}
   */
  normalNudgeFactor() {
    const ret = wasm.rawkinematiccharactercontroller_normalNudgeFactor(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  numComputedCollisions() {
    const ret = wasm.rawkinematiccharactercontroller_numComputedCollisions(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  offset() {
    const ret = wasm.rawkinematiccharactercontroller_offset(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {number} angle
   */
  setMaxSlopeClimbAngle(angle) {
    wasm.rawkinematiccharactercontroller_setMaxSlopeClimbAngle(this.__wbg_ptr, angle);
  }
  /**
   * @param {number} angle
   */
  setMinSlopeSlideAngle(angle) {
    wasm.rawkinematiccharactercontroller_setMinSlopeSlideAngle(this.__wbg_ptr, angle);
  }
  /**
   * @param {number} value
   */
  setNormalNudgeFactor(value) {
    wasm.rawkinematiccharactercontroller_setNormalNudgeFactor(this.__wbg_ptr, value);
  }
  /**
   * @param {number} value
   */
  setOffset(value) {
    wasm.rawkinematiccharactercontroller_setOffset(this.__wbg_ptr, value);
  }
  /**
   * @param {boolean} enabled
   */
  setSlideEnabled(enabled) {
    wasm.rawkinematiccharactercontroller_setSlideEnabled(this.__wbg_ptr, enabled);
  }
  /**
   * @param {RawVector} vector
   */
  setUp(vector) {
    _assertClass(vector, RawVector);
    wasm.rawkinematiccharactercontroller_setUp(this.__wbg_ptr, vector.__wbg_ptr);
  }
  /**
   * @returns {boolean}
   */
  slideEnabled() {
    const ret = wasm.rawkinematiccharactercontroller_slideEnabled(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number | undefined}
   */
  snapToGroundDistance() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawkinematiccharactercontroller_snapToGroundDistance(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {boolean}
   */
  snapToGroundEnabled() {
    const ret = wasm.rawkinematiccharactercontroller_snapToGroundEnabled(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {RawVector}
   */
  up() {
    const ret = wasm.rawkinematiccharactercontroller_up(this.__wbg_ptr);
    return RawVector.__wrap(ret);
  }
};
if (Symbol.dispose) RawKinematicCharacterController.prototype[Symbol.dispose] = RawKinematicCharacterController.prototype.free;
var RawMotorModel = Object.freeze({
  AccelerationBased: 0,
  "0": "AccelerationBased",
  ForceBased: 1,
  "1": "ForceBased"
});
var RawMultibodyJointSet = class _RawMultibodyJointSet {
  static __wrap(ptr) {
    const obj = Object.create(_RawMultibodyJointSet.prototype);
    obj.__wbg_ptr = ptr;
    RawMultibodyJointSetFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawMultibodyJointSetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawmultibodyjointset_free(ptr, 0);
  }
  /**
   * @param {number} handle
   * @returns {boolean}
   */
  contains(handle) {
    const ret = wasm.rawmultibodyjointset_contains(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @param {RawGenericJoint} params
   * @param {number} parent1
   * @param {number} parent2
   * @param {boolean} wakeUp
   * @returns {number}
   */
  createJoint(params, parent1, parent2, wakeUp) {
    _assertClass(params, RawGenericJoint);
    const ret = wasm.rawmultibodyjointset_createJoint(this.__wbg_ptr, params.__wbg_ptr, parent1, parent2, wakeUp);
    return ret;
  }
  /**
   * Applies the given JavaScript function to the integer handle of each joint attached to the given rigid-body.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each joint attached to the rigid-body. Called as `f(collider)`.
   * @param {number} body
   * @param {Function} f
   */
  forEachJointAttachedToRigidBody(body, f) {
    try {
      wasm.rawmultibodyjointset_forEachJointAttachedToRigidBody(this.__wbg_ptr, body, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Applies the given JavaScript function to the integer handle of each joint managed by this physics world.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each joint managed by this set. Called as `f(collider)`.
   * @param {Function} f
   */
  forEachJointHandle(f) {
    try {
      wasm.rawmultibodyjointset_forEachJointHandle(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The position of the first anchor of this joint.
   *
   * The first anchor gives the position of the points application point on the
   * local frame of the first rigid-body it is attached to.
   * @param {number} handle
   * @returns {RawVector}
   */
  jointAnchor1(handle) {
    const ret = wasm.rawmultibodyjointset_jointAnchor1(this.__wbg_ptr, handle);
    return RawVector.__wrap(ret);
  }
  /**
   * The position of the second anchor of this joint.
   *
   * The second anchor gives the position of the points application point on the
   * local frame of the second rigid-body it is attached to.
   * @param {number} handle
   * @returns {RawVector}
   */
  jointAnchor2(handle) {
    const ret = wasm.rawmultibodyjointset_jointAnchor2(this.__wbg_ptr, handle);
    return RawVector.__wrap(ret);
  }
  /**
   * Sets the motor of this joint along the given axis, and enables it.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetPos
   * @param {number} targetVel
   * @param {number} stiffness
   * @param {number} damping
   */
  jointConfigureMotor(handle, axis, targetPos, targetVel, stiffness, damping) {
    wasm.rawmultibodyjointset_jointConfigureMotor(this.__wbg_ptr, handle, axis, targetPos, targetVel, stiffness, damping);
  }
  /**
   * Sets the model of the motor of this joint along the given axis.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {RawMotorModel} model
   */
  jointConfigureMotorModel(handle, axis, model) {
    wasm.rawmultibodyjointset_jointConfigureMotorModel(this.__wbg_ptr, handle, axis, model);
  }
  /**
   * Sets the motor of this joint along the given axis toward a place.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetPos
   * @param {number} stiffness
   * @param {number} damping
   */
  jointConfigureMotorPosition(handle, axis, targetPos, stiffness, damping) {
    wasm.rawmultibodyjointset_jointConfigureMotorPosition(this.__wbg_ptr, handle, axis, targetPos, stiffness, damping);
  }
  /**
   * Sets the motor of this joint along the given axis toward a speed.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} targetVel
   * @param {number} factor
   */
  jointConfigureMotorVelocity(handle, axis, targetVel, factor) {
    wasm.rawmultibodyjointset_jointConfigureMotorVelocity(this.__wbg_ptr, handle, axis, targetVel, factor);
  }
  /**
   * Are contacts between the rigid-bodies attached by this joint enabled?
   * @param {number} handle
   * @returns {boolean}
   */
  jointContactsEnabled(handle) {
    const ret = wasm.rawmultibodyjointset_jointContactsEnabled(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * The damping of this joint's free coordinates: a force, or a torque, against each one's speed.
   * @param {number} handle
   * @returns {number}
   */
  jointDamping(handle) {
    const ret = wasm.rawmultibodyjointset_jointDamping(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The angular part of the joint’s local frame relative to the first rigid-body it is attached to.
   * @param {number} handle
   * @returns {RawRotation}
   */
  jointFrameX1(handle) {
    const ret = wasm.rawmultibodyjointset_jointFrameX1(this.__wbg_ptr, handle);
    return RawRotation.__wrap(ret);
  }
  /**
   * The angular part of the joint’s local frame relative to the second rigid-body it is attached to.
   * @param {number} handle
   * @returns {RawRotation}
   */
  jointFrameX2(handle) {
    const ret = wasm.rawmultibodyjointset_jointFrameX2(this.__wbg_ptr, handle);
    return RawRotation.__wrap(ret);
  }
  /**
   * Are the limits for this joint enabled?
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {boolean}
   */
  jointLimitsEnabled(handle, axis) {
    const ret = wasm.rawmultibodyjointset_jointLimitsEnabled(this.__wbg_ptr, handle, axis);
    return ret !== 0;
  }
  /**
   * If this is a prismatic joint, returns its upper limit.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointLimitsMax(handle, axis) {
    const ret = wasm.rawmultibodyjointset_jointLimitsMax(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * Return the lower limit along the given joint axis.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @returns {number}
   */
  jointLimitsMin(handle, axis) {
    const ret = wasm.rawmultibodyjointset_jointLimitsMin(this.__wbg_ptr, handle, axis);
    return ret;
  }
  /**
   * Sets whether contacts are enabled between the rigid-bodies attached by this joint.
   * @param {number} handle
   * @param {boolean} enabled
   */
  jointSetContactsEnabled(handle, enabled) {
    wasm.rawmultibodyjointset_jointSetContactsEnabled(this.__wbg_ptr, handle, enabled);
  }
  /**
   * Sets the damping of each of this joint's free coordinates.
   * @param {number} handle
   * @param {number} damping
   */
  jointSetDamping(handle, damping) {
    wasm.rawmultibodyjointset_jointSetDamping(this.__wbg_ptr, handle, damping);
  }
  /**
   * Sets the limits of this joint along the given axis, and enables them.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} min
   * @param {number} max
   */
  jointSetLimits(handle, axis, min, max) {
    wasm.rawmultibodyjointset_jointSetLimits(this.__wbg_ptr, handle, axis, min, max);
  }
  /**
   * Sets the largest force, or torque, the motor of this joint along the given axis gives.
   * @param {number} handle
   * @param {RawJointAxis} axis
   * @param {number} maxForce
   */
  jointSetMotorMaxForce(handle, axis, maxForce) {
    wasm.rawmultibodyjointset_jointSetMotorMaxForce(this.__wbg_ptr, handle, axis, maxForce);
  }
  /**
   * The type of this joint.
   * @param {number} handle
   * @returns {RawJointType}
   */
  jointType(handle) {
    const ret = wasm.rawmultibodyjointset_jointType(this.__wbg_ptr, handle);
    return ret;
  }
  constructor() {
    const ret = wasm.rawmultibodyjointset_new();
    this.__wbg_ptr = ret;
    RawMultibodyJointSetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {number} handle
   * @param {boolean} wakeUp
   */
  remove(handle, wakeUp) {
    wasm.rawmultibodyjointset_remove(this.__wbg_ptr, handle, wakeUp);
  }
};
if (Symbol.dispose) RawMultibodyJointSet.prototype[Symbol.dispose] = RawMultibodyJointSet.prototype.free;
var RawNarrowPhase = class _RawNarrowPhase {
  static __wrap(ptr) {
    const obj = Object.create(_RawNarrowPhase.prototype);
    obj.__wbg_ptr = ptr;
    RawNarrowPhaseFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawNarrowPhaseFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawnarrowphase_free(ptr, 0);
  }
  /**
   * @param {number} handle1
   * @param {number} handle2
   * @returns {RawContactPair | undefined}
   */
  contact_pair(handle1, handle2) {
    const ret = wasm.rawnarrowphase_contact_pair(this.__wbg_ptr, handle1, handle2);
    return ret === 0 ? void 0 : RawContactPair.__wrap(ret);
  }
  /**
   * @param {number} handle1
   * @param {Function} f
   */
  contact_pairs_with(handle1, f) {
    wasm.rawnarrowphase_contact_pairs_with(this.__wbg_ptr, handle1, addHeapObject(f));
  }
  /**
   * @param {number} handle1
   * @param {number} handle2
   * @returns {boolean}
   */
  intersection_pair(handle1, handle2) {
    const ret = wasm.rawnarrowphase_intersection_pair(this.__wbg_ptr, handle1, handle2);
    return ret !== 0;
  }
  /**
   * @param {number} handle1
   * @param {Function} f
   */
  intersection_pairs_with(handle1, f) {
    wasm.rawnarrowphase_intersection_pairs_with(this.__wbg_ptr, handle1, addHeapObject(f));
  }
  constructor() {
    const ret = wasm.rawnarrowphase_new();
    this.__wbg_ptr = ret;
    RawNarrowPhaseFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) RawNarrowPhase.prototype[Symbol.dispose] = RawNarrowPhase.prototype.free;
var RawPhysicsPipeline = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawPhysicsPipelineFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawphysicspipeline_free(ptr, 0);
  }
  /**
   * @returns {boolean}
   */
  is_profiler_enabled() {
    const ret = wasm.rawphysicspipeline_is_profiler_enabled(this.__wbg_ptr);
    return ret !== 0;
  }
  constructor() {
    const ret = wasm.rawphysicspipeline_new();
    this.__wbg_ptr = ret;
    RawPhysicsPipelineFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {boolean} enabled
   */
  set_profiler_enabled(enabled) {
    wasm.rawphysicspipeline_set_profiler_enabled(this.__wbg_ptr, enabled);
  }
  /**
   * @param {RawVector} gravity
   * @param {RawIntegrationParameters} integrationParameters
   * @param {RawIslandManager} islands
   * @param {RawBroadPhase} broadPhase
   * @param {RawNarrowPhase} narrowPhase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} joints
   * @param {RawMultibodyJointSet} articulations
   * @param {RawCCDSolver} ccd_solver
   */
  step(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, joints, articulations, ccd_solver) {
    _assertClass(gravity, RawVector);
    _assertClass(integrationParameters, RawIntegrationParameters);
    _assertClass(islands, RawIslandManager);
    _assertClass(broadPhase, RawBroadPhase);
    _assertClass(narrowPhase, RawNarrowPhase);
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(colliders, RawColliderSet);
    _assertClass(joints, RawImpulseJointSet);
    _assertClass(articulations, RawMultibodyJointSet);
    _assertClass(ccd_solver, RawCCDSolver);
    wasm.rawphysicspipeline_step(this.__wbg_ptr, gravity.__wbg_ptr, integrationParameters.__wbg_ptr, islands.__wbg_ptr, broadPhase.__wbg_ptr, narrowPhase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, joints.__wbg_ptr, articulations.__wbg_ptr, ccd_solver.__wbg_ptr);
  }
  /**
   * @param {RawVector} gravity
   * @param {RawIntegrationParameters} integrationParameters
   * @param {RawIslandManager} islands
   * @param {RawBroadPhase} broadPhase
   * @param {RawNarrowPhase} narrowPhase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} joints
   * @param {RawMultibodyJointSet} articulations
   * @param {RawCCDSolver} ccd_solver
   * @param {RawEventQueue} eventQueue
   * @param {object} hookObject
   * @param {Function} hookFilterContactPair
   * @param {Function} hookFilterIntersectionPair
   */
  stepWithEvents(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, joints, articulations, ccd_solver, eventQueue, hookObject, hookFilterContactPair, hookFilterIntersectionPair) {
    _assertClass(gravity, RawVector);
    _assertClass(integrationParameters, RawIntegrationParameters);
    _assertClass(islands, RawIslandManager);
    _assertClass(broadPhase, RawBroadPhase);
    _assertClass(narrowPhase, RawNarrowPhase);
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(colliders, RawColliderSet);
    _assertClass(joints, RawImpulseJointSet);
    _assertClass(articulations, RawMultibodyJointSet);
    _assertClass(ccd_solver, RawCCDSolver);
    _assertClass(eventQueue, RawEventQueue);
    wasm.rawphysicspipeline_stepWithEvents(this.__wbg_ptr, gravity.__wbg_ptr, integrationParameters.__wbg_ptr, islands.__wbg_ptr, broadPhase.__wbg_ptr, narrowPhase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, joints.__wbg_ptr, articulations.__wbg_ptr, ccd_solver.__wbg_ptr, eventQueue.__wbg_ptr, addHeapObject(hookObject), addHeapObject(hookFilterContactPair), addHeapObject(hookFilterIntersectionPair));
  }
  /**
   * BaseHalf (0003): a step as `stepWithEvents` takes it, whose contacts take their friction and their surfaces' speeds
   * from `surfaces` (`RawContactSurfaces`) where a collider asks the hook of its contacts.
   * @param {RawVector} gravity
   * @param {RawIntegrationParameters} integrationParameters
   * @param {RawIslandManager} islands
   * @param {RawBroadPhase} broadPhase
   * @param {RawNarrowPhase} narrowPhase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} joints
   * @param {RawMultibodyJointSet} articulations
   * @param {RawCCDSolver} ccd_solver
   * @param {RawEventQueue} eventQueue
   * @param {object} hookObject
   * @param {Function} hookFilterContactPair
   * @param {Function} hookFilterIntersectionPair
   * @param {RawContactSurfaces} surfaces
   */
  stepWithSurfaces(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, joints, articulations, ccd_solver, eventQueue, hookObject, hookFilterContactPair, hookFilterIntersectionPair, surfaces) {
    _assertClass(gravity, RawVector);
    _assertClass(integrationParameters, RawIntegrationParameters);
    _assertClass(islands, RawIslandManager);
    _assertClass(broadPhase, RawBroadPhase);
    _assertClass(narrowPhase, RawNarrowPhase);
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(colliders, RawColliderSet);
    _assertClass(joints, RawImpulseJointSet);
    _assertClass(articulations, RawMultibodyJointSet);
    _assertClass(ccd_solver, RawCCDSolver);
    _assertClass(eventQueue, RawEventQueue);
    _assertClass(surfaces, RawContactSurfaces);
    wasm.rawphysicspipeline_stepWithSurfaces(this.__wbg_ptr, gravity.__wbg_ptr, integrationParameters.__wbg_ptr, islands.__wbg_ptr, broadPhase.__wbg_ptr, narrowPhase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, joints.__wbg_ptr, articulations.__wbg_ptr, ccd_solver.__wbg_ptr, eventQueue.__wbg_ptr, addHeapObject(hookObject), addHeapObject(hookFilterContactPair), addHeapObject(hookFilterIntersectionPair), surfaces.__wbg_ptr);
  }
  /**
   * @returns {number}
   */
  timing_broad_phase() {
    const ret = wasm.rawphysicspipeline_timing_broad_phase(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_ccd() {
    const ret = wasm.rawphysicspipeline_timing_ccd(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_ccd_broad_phase() {
    const ret = wasm.rawphysicspipeline_timing_ccd_broad_phase(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_ccd_narrow_phase() {
    const ret = wasm.rawphysicspipeline_timing_ccd_narrow_phase(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_ccd_solver() {
    const ret = wasm.rawphysicspipeline_timing_ccd_solver(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_ccd_toi_computation() {
    const ret = wasm.rawphysicspipeline_timing_ccd_toi_computation(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_collision_detection() {
    const ret = wasm.rawphysicspipeline_timing_collision_detection(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_island_construction() {
    const ret = wasm.rawphysicspipeline_timing_island_construction(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_narrow_phase() {
    const ret = wasm.rawphysicspipeline_timing_narrow_phase(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_solver() {
    const ret = wasm.rawphysicspipeline_timing_solver(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_step() {
    const ret = wasm.rawphysicspipeline_timing_step(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_user_changes() {
    const ret = wasm.rawphysicspipeline_timing_user_changes(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_velocity_assembly() {
    const ret = wasm.rawphysicspipeline_timing_velocity_assembly(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_velocity_resolution() {
    const ret = wasm.rawphysicspipeline_timing_velocity_resolution(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_velocity_update() {
    const ret = wasm.rawphysicspipeline_timing_velocity_update(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timing_velocity_writeback() {
    const ret = wasm.rawphysicspipeline_timing_velocity_writeback(this.__wbg_ptr);
    return ret;
  }
};
if (Symbol.dispose) RawPhysicsPipeline.prototype[Symbol.dispose] = RawPhysicsPipeline.prototype.free;
var RawPidController = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawPidControllerFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawpidcontroller_free(ptr, 0);
  }
  /**
   * @param {number} dt
   * @param {RawRigidBodySet} bodies
   * @param {number} rb_handle
   * @param {RawRotation} target_rotation
   * @param {RawVector} target_angvel
   * @param {Float64Array} scratch_buffer
   */
  angular_correction(dt, bodies, rb_handle, target_rotation, target_angvel, scratch_buffer) {
    try {
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(target_rotation, RawRotation);
      _assertClass(target_angvel, RawVector);
      wasm.rawpidcontroller_angular_correction(this.__wbg_ptr, dt, bodies.__wbg_ptr, rb_handle, target_rotation.__wbg_ptr, target_angvel.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} dt
   * @param {RawRigidBodySet} bodies
   * @param {number} rb_handle
   * @param {RawRotation} target_rotation
   * @param {RawVector} target_angvel
   */
  apply_angular_correction(dt, bodies, rb_handle, target_rotation, target_angvel) {
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(target_rotation, RawRotation);
    _assertClass(target_angvel, RawVector);
    wasm.rawpidcontroller_apply_angular_correction(this.__wbg_ptr, dt, bodies.__wbg_ptr, rb_handle, target_rotation.__wbg_ptr, target_angvel.__wbg_ptr);
  }
  /**
   * @param {number} dt
   * @param {RawRigidBodySet} bodies
   * @param {number} rb_handle
   * @param {RawVector} target_translation
   * @param {RawVector} target_linvel
   */
  apply_linear_correction(dt, bodies, rb_handle, target_translation, target_linvel) {
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(target_translation, RawVector);
    _assertClass(target_linvel, RawVector);
    wasm.rawpidcontroller_apply_linear_correction(this.__wbg_ptr, dt, bodies.__wbg_ptr, rb_handle, target_translation.__wbg_ptr, target_linvel.__wbg_ptr);
  }
  /**
   * @param {number} dt
   * @param {RawRigidBodySet} bodies
   * @param {number} rb_handle
   * @param {RawVector} target_translation
   * @param {RawVector} target_linvel
   * @param {Float64Array} scratch_buffer
   */
  linear_correction(dt, bodies, rb_handle, target_translation, target_linvel, scratch_buffer) {
    try {
      _assertClass(bodies, RawRigidBodySet);
      _assertClass(target_translation, RawVector);
      _assertClass(target_linvel, RawVector);
      wasm.rawpidcontroller_linear_correction(this.__wbg_ptr, dt, bodies.__wbg_ptr, rb_handle, target_translation.__wbg_ptr, target_linvel.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} kp
   * @param {number} ki
   * @param {number} kd
   * @param {number} axes_mask
   */
  constructor(kp, ki, kd, axes_mask) {
    const ret = wasm.rawpidcontroller_new(kp, ki, kd, axes_mask);
    this.__wbg_ptr = ret;
    RawPidControllerFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  reset_integrals() {
    wasm.rawpidcontroller_reset_integrals(this.__wbg_ptr);
  }
  /**
   * @param {number} axes_mask
   */
  set_axes_mask(axes_mask) {
    wasm.rawpidcontroller_set_axes_mask(this.__wbg_ptr, axes_mask);
  }
  /**
   * @param {number} kd
   * @param {number} axes
   */
  set_kd(kd, axes) {
    wasm.rawpidcontroller_set_kd(this.__wbg_ptr, kd, axes);
  }
  /**
   * @param {number} ki
   * @param {number} axes
   */
  set_ki(ki, axes) {
    wasm.rawpidcontroller_set_ki(this.__wbg_ptr, ki, axes);
  }
  /**
   * @param {number} kp
   * @param {number} axes
   */
  set_kp(kp, axes) {
    wasm.rawpidcontroller_set_kp(this.__wbg_ptr, kp, axes);
  }
};
if (Symbol.dispose) RawPidController.prototype[Symbol.dispose] = RawPidController.prototype.free;
var RawPointColliderProjection = class _RawPointColliderProjection {
  static __wrap(ptr) {
    const obj = Object.create(_RawPointColliderProjection.prototype);
    obj.__wbg_ptr = ptr;
    RawPointColliderProjectionFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawPointColliderProjectionFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawpointcolliderprojection_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  colliderHandle() {
    const ret = wasm.rawpointcolliderprojection_colliderHandle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number | undefined}
   */
  featureId() {
    const ret = wasm.rawpointcolliderprojection_featureId(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @returns {RawFeatureType}
   */
  featureType() {
    const ret = wasm.rawpointcolliderprojection_featureType(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {boolean}
   */
  isInside() {
    const ret = wasm.rawpointcolliderprojection_isInside(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * Writes the projected point components into the given scratch buffer.
   * @param {Float64Array} scratch_buffer
   */
  point(scratch_buffer) {
    try {
      wasm.rawpointcolliderprojection_point(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawPointColliderProjection.prototype[Symbol.dispose] = RawPointColliderProjection.prototype.free;
var RawPointProjection = class _RawPointProjection {
  static __wrap(ptr) {
    const obj = Object.create(_RawPointProjection.prototype);
    obj.__wbg_ptr = ptr;
    RawPointProjectionFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawPointProjectionFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawpointprojection_free(ptr, 0);
  }
  /**
   * @returns {boolean}
   */
  isInside() {
    const ret = wasm.rawpointprojection_isInside(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * Writes the projected point components into the given scratch buffer.
   * @param {Float64Array} scratch_buffer
   */
  point(scratch_buffer) {
    try {
      wasm.rawpointprojection_point(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawPointProjection.prototype[Symbol.dispose] = RawPointProjection.prototype.free;
var RawRayColliderHit = class _RawRayColliderHit {
  static __wrap(ptr) {
    const obj = Object.create(_RawRayColliderHit.prototype);
    obj.__wbg_ptr = ptr;
    RawRayColliderHitFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRayColliderHitFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawraycolliderhit_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  colliderHandle() {
    const ret = wasm.rawraycolliderhit_colliderHandle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  timeOfImpact() {
    const ret = wasm.rawraycolliderhit_timeOfImpact(this.__wbg_ptr);
    return ret;
  }
};
if (Symbol.dispose) RawRayColliderHit.prototype[Symbol.dispose] = RawRayColliderHit.prototype.free;
var RawRayColliderIntersection = class _RawRayColliderIntersection {
  static __wrap(ptr) {
    const obj = Object.create(_RawRayColliderIntersection.prototype);
    obj.__wbg_ptr = ptr;
    RawRayColliderIntersectionFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRayColliderIntersectionFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawraycolliderintersection_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  colliderHandle() {
    const ret = wasm.rawraycolliderintersection_colliderHandle(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number | undefined}
   */
  featureId() {
    const ret = wasm.rawraycolliderintersection_featureId(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @returns {RawFeatureType}
   */
  featureType() {
    const ret = wasm.rawraycolliderintersection_featureType(this.__wbg_ptr);
    return ret;
  }
  /**
   * Writes the hit normal components into the given scratch buffer.
   * @param {Float64Array} scratch_buffer
   */
  normal(scratch_buffer) {
    try {
      wasm.rawraycolliderintersection_normal(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @returns {number}
   */
  time_of_impact() {
    const ret = wasm.rawraycolliderintersection_time_of_impact(this.__wbg_ptr);
    return ret;
  }
};
if (Symbol.dispose) RawRayColliderIntersection.prototype[Symbol.dispose] = RawRayColliderIntersection.prototype.free;
var RawRayIntersection = class _RawRayIntersection {
  static __wrap(ptr) {
    const obj = Object.create(_RawRayIntersection.prototype);
    obj.__wbg_ptr = ptr;
    RawRayIntersectionFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRayIntersectionFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawrayintersection_free(ptr, 0);
  }
  /**
   * @returns {number | undefined}
   */
  featureId() {
    const ret = wasm.rawrayintersection_featureId(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @returns {RawFeatureType}
   */
  featureType() {
    const ret = wasm.rawrayintersection_featureType(this.__wbg_ptr);
    return ret;
  }
  /**
   * Writes the hit normal components into the given scratch buffer.
   * @param {Float64Array} scratch_buffer
   */
  normal(scratch_buffer) {
    try {
      wasm.rawrayintersection_normal(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @returns {number}
   */
  time_of_impact() {
    const ret = wasm.rawrayintersection_time_of_impact(this.__wbg_ptr);
    return ret;
  }
};
if (Symbol.dispose) RawRayIntersection.prototype[Symbol.dispose] = RawRayIntersection.prototype.free;
var RawRigidBodySet = class _RawRigidBodySet {
  static __wrap(ptr) {
    const obj = Object.create(_RawRigidBodySet.prototype);
    obj.__wbg_ptr = ptr;
    RawRigidBodySetFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRigidBodySetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawrigidbodyset_free(ptr, 0);
  }
  /**
   * Checks if a rigid-body with the given integer handle exists.
   * @param {number} handle
   * @returns {boolean}
   */
  contains(handle) {
    const ret = wasm.rawrigidbodyset_contains(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @param {boolean} enabled
   * @param {RawVector} translation
   * @param {RawRotation} rotation
   * @param {number} gravityScale
   * @param {number} mass
   * @param {boolean} massOnly
   * @param {RawVector} centerOfMass
   * @param {RawVector} linvel
   * @param {RawVector} angvel
   * @param {RawVector} principalAngularInertia
   * @param {RawRotation} angularInertiaFrame
   * @param {boolean} translationEnabledX
   * @param {boolean} translationEnabledY
   * @param {boolean} translationEnabledZ
   * @param {boolean} rotationEnabledX
   * @param {boolean} rotationEnabledY
   * @param {boolean} rotationEnabledZ
   * @param {number} linearDamping
   * @param {number} angularDamping
   * @param {RawRigidBodyType} rb_type
   * @param {boolean} canSleep
   * @param {boolean} sleeping
   * @param {number} softCcdPrediction
   * @param {boolean} ccdEnabled
   * @param {number} dominanceGroup
   * @param {number} additional_solver_iterations
   * @returns {number}
   */
  createRigidBody(enabled, translation, rotation, gravityScale, mass, massOnly, centerOfMass, linvel, angvel, principalAngularInertia, angularInertiaFrame, translationEnabledX, translationEnabledY, translationEnabledZ, rotationEnabledX, rotationEnabledY, rotationEnabledZ, linearDamping, angularDamping, rb_type, canSleep, sleeping, softCcdPrediction, ccdEnabled, dominanceGroup, additional_solver_iterations) {
    _assertClass(translation, RawVector);
    _assertClass(rotation, RawRotation);
    _assertClass(centerOfMass, RawVector);
    _assertClass(linvel, RawVector);
    _assertClass(angvel, RawVector);
    _assertClass(principalAngularInertia, RawVector);
    _assertClass(angularInertiaFrame, RawRotation);
    const ret = wasm.rawrigidbodyset_createRigidBody(this.__wbg_ptr, enabled, translation.__wbg_ptr, rotation.__wbg_ptr, gravityScale, mass, massOnly, centerOfMass.__wbg_ptr, linvel.__wbg_ptr, angvel.__wbg_ptr, principalAngularInertia.__wbg_ptr, angularInertiaFrame.__wbg_ptr, translationEnabledX, translationEnabledY, translationEnabledZ, rotationEnabledX, rotationEnabledY, rotationEnabledZ, linearDamping, angularDamping, rb_type, canSleep, sleeping, softCcdPrediction, ccdEnabled, dominanceGroup, additional_solver_iterations);
    return ret;
  }
  /**
   * Applies the given JavaScript function to the integer handle of each rigid-body managed by this set.
   *
   * # Parameters
   * - `f(handle)`: the function to apply to the integer handle of each rigid-body managed by this set. Called as `f(collider)`.
   * @param {Function} f
   */
  forEachRigidBodyHandle(f) {
    try {
      wasm.rawrigidbodyset_forEachRigidBodyHandle(this.__wbg_ptr, addBorrowedObject(f));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The number of rigid-bodies on this set.
   * @returns {number}
   */
  len() {
    const ret = wasm.rawrigidbodyset_len(this.__wbg_ptr);
    return ret >>> 0;
  }
  constructor() {
    const ret = wasm.rawrigidbodyset_new();
    this.__wbg_ptr = ret;
    RawRigidBodySetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {RawColliderSet} colliders
   */
  propagateModifiedBodyPositionsToColliders(colliders) {
    _assertClass(colliders, RawColliderSet);
    wasm.rawrigidbodyset_propagateModifiedBodyPositionsToColliders(this.__wbg_ptr, colliders.__wbg_ptr);
  }
  /**
   * Adds a force at the center-of-mass of this rigid-body.
   *
   * # Parameters
   * - `force`: the world-space force to apply on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} force
   * @param {boolean} wakeUp
   */
  rbAddForce(handle, force, wakeUp) {
    _assertClass(force, RawVector);
    wasm.rawrigidbodyset_rbAddForce(this.__wbg_ptr, handle, force.__wbg_ptr, wakeUp);
  }
  /**
   * Adds a force at the given world-space point of this rigid-body.
   *
   * # Parameters
   * - `force`: the world-space force to apply on the rigid-body.
   * - `point`: the world-space point where the impulse is to be applied on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} force
   * @param {RawVector} point
   * @param {boolean} wakeUp
   */
  rbAddForceAtPoint(handle, force, point, wakeUp) {
    _assertClass(force, RawVector);
    _assertClass(point, RawVector);
    wasm.rawrigidbodyset_rbAddForceAtPoint(this.__wbg_ptr, handle, force.__wbg_ptr, point.__wbg_ptr, wakeUp);
  }
  /**
   * Adds a torque at the center-of-mass of this rigid-body.
   *
   * # Parameters
   * - `torque`: the world-space torque to apply on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} torque
   * @param {boolean} wakeUp
   */
  rbAddTorque(handle, torque, wakeUp) {
    _assertClass(torque, RawVector);
    wasm.rawrigidbodyset_rbAddTorque(this.__wbg_ptr, handle, torque.__wbg_ptr, wakeUp);
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  rbAdditionalSolverIterations(handle) {
    const ret = wasm.rawrigidbodyset_rbAdditionalSolverIterations(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The angular damping coefficient of this rigid-body.
   * @param {number} handle
   * @returns {number}
   */
  rbAngularDamping(handle) {
    const ret = wasm.rawrigidbodyset_rbAngularDamping(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The angular velocity of this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbAngvel(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbAngvel(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Applies an impulse at the center-of-mass of this rigid-body.
   *
   * # Parameters
   * - `impulse`: the world-space impulse to apply on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} impulse
   * @param {boolean} wakeUp
   */
  rbApplyImpulse(handle, impulse, wakeUp) {
    _assertClass(impulse, RawVector);
    wasm.rawrigidbodyset_rbApplyImpulse(this.__wbg_ptr, handle, impulse.__wbg_ptr, wakeUp);
  }
  /**
   * Applies an impulse at the given world-space point of this rigid-body.
   *
   * # Parameters
   * - `impulse`: the world-space impulse to apply on the rigid-body.
   * - `point`: the world-space point where the impulse is to be applied on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} impulse
   * @param {RawVector} point
   * @param {boolean} wakeUp
   */
  rbApplyImpulseAtPoint(handle, impulse, point, wakeUp) {
    _assertClass(impulse, RawVector);
    _assertClass(point, RawVector);
    wasm.rawrigidbodyset_rbApplyImpulseAtPoint(this.__wbg_ptr, handle, impulse.__wbg_ptr, point.__wbg_ptr, wakeUp);
  }
  /**
   * Applies an impulsive torque at the center-of-mass of this rigid-body.
   *
   * # Parameters
   * - `torque impulse`: the world-space torque impulse to apply on the rigid-body.
   * - `wakeUp`: should the rigid-body be automatically woken-up?
   * @param {number} handle
   * @param {RawVector} torque_impulse
   * @param {boolean} wakeUp
   */
  rbApplyTorqueImpulse(handle, torque_impulse, wakeUp) {
    _assertClass(torque_impulse, RawVector);
    wasm.rawrigidbodyset_rbApplyTorqueImpulse(this.__wbg_ptr, handle, torque_impulse.__wbg_ptr, wakeUp);
  }
  /**
   * The status of this rigid-body: fixed, dynamic, or kinematic.
   * @param {number} handle
   * @returns {RawRigidBodyType}
   */
  rbBodyType(handle) {
    const ret = wasm.rawrigidbodyset_rbBodyType(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * Retrieves the `i-th` collider attached to this rigid-body.
   *
   * # Parameters
   * - `at`: The index of the collider to retrieve. Must be a number in `[0, this.numColliders()[`.
   *         This index is **not** the same as the unique identifier of the collider.
   * @param {number} handle
   * @param {number} at
   * @returns {number}
   */
  rbCollider(handle, at) {
    const ret = wasm.rawrigidbodyset_rbCollider(this.__wbg_ptr, handle, at);
    return ret;
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  rbDominanceGroup(handle) {
    const ret = wasm.rawrigidbodyset_rbDominanceGroup(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The effective world-space angular inertia (that takes the potential rotation locking into account) of
   * this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbEffectiveAngularInertia(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbEffectiveAngularInertia(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The inverse mass taking into account translation locking.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbEffectiveInvMass(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbEffectiveInvMass(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The world-space inverse angular inertia tensor of the rigid-body,
   * taking into account rotation locking.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbEffectiveWorldInvInertia(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbEffectiveWorldInvInertia(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @param {boolean} enabled
   */
  rbEnableCcd(handle, enabled) {
    wasm.rawrigidbodyset_rbEnableCcd(this.__wbg_ptr, handle, enabled);
  }
  /**
   * BaseHalf (0005): whether this body's gyroscopic forces are worked out, Rapier's own switch of them.
   * @param {number} handle
   * @param {boolean} enabled
   */
  rbEnableGyroscopicForces(handle, enabled) {
    wasm.rawrigidbodyset_rbEnableGyroscopicForces(this.__wbg_ptr, handle, enabled);
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  rbGravityScale(handle) {
    const ret = wasm.rawrigidbodyset_rbGravityScale(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The inverse of the mass of a rigid-body.
   *
   * If this is zero, the rigid-body is assumed to have infinite mass.
   * @param {number} handle
   * @returns {number}
   */
  rbInvMass(handle) {
    const ret = wasm.rawrigidbodyset_rbInvMass(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The inverse of the principal angular inertia of the rigid-body.
   *
   * Components set to zero are assumed to be infinite along the corresponding principal axis.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbInvPrincipalInertia(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbInvPrincipalInertia(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Is Continuous Collision Detection enabled for this rigid-body?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsCcdEnabled(handle) {
    const ret = wasm.rawrigidbodyset_rbIsCcdEnabled(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is this rigid-body dynamic?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsDynamic(handle) {
    const ret = wasm.rawrigidbodyset_rbIsDynamic(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsEnabled(handle) {
    const ret = wasm.rawrigidbodyset_rbIsEnabled(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is this rigid-body fixed?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsFixed(handle) {
    const ret = wasm.rawrigidbodyset_rbIsFixed(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is this rigid-body kinematic?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsKinematic(handle) {
    const ret = wasm.rawrigidbodyset_rbIsKinematic(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is the velocity of this rigid-body not zero?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsMoving(handle) {
    const ret = wasm.rawrigidbodyset_rbIsMoving(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * Is this rigid-body sleeping?
   * @param {number} handle
   * @returns {boolean}
   */
  rbIsSleeping(handle) {
    const ret = wasm.rawrigidbodyset_rbIsSleeping(this.__wbg_ptr, handle);
    return ret !== 0;
  }
  /**
   * The linear damping coefficient of this rigid-body.
   * @param {number} handle
   * @returns {number}
   */
  rbLinearDamping(handle) {
    const ret = wasm.rawrigidbodyset_rbLinearDamping(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The linear velocity of this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbLinvel(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbLinvel(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The center of mass of a rigid-body expressed in its local-space.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbLocalCom(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbLocalCom(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @param {boolean} locked
   * @param {boolean} wake_up
   */
  rbLockRotations(handle, locked, wake_up) {
    wasm.rawrigidbodyset_rbLockRotations(this.__wbg_ptr, handle, locked, wake_up);
  }
  /**
   * @param {number} handle
   * @param {boolean} locked
   * @param {boolean} wake_up
   */
  rbLockTranslations(handle, locked, wake_up) {
    wasm.rawrigidbodyset_rbLockTranslations(this.__wbg_ptr, handle, locked, wake_up);
  }
  /**
   * The mass of this rigid-body.
   * @param {number} handle
   * @returns {number}
   */
  rbMass(handle) {
    const ret = wasm.rawrigidbodyset_rbMass(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The world-space predicted orientation of this rigid-body.
   *
   * If this rigid-body is kinematic this value is set by the `setNextKinematicRotation`
   * method and is used for estimating the kinematic body velocity at the next timestep.
   * For non-kinematic bodies, this value is currently unspecified.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbNextRotation(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbNextRotation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The world-space predicted translation of this rigid-body.
   *
   * If this rigid-body is kinematic this value is set by the `setNextKinematicTranslation`
   * method and is used for estimating the kinematic body velocity at the next timestep.
   * For non-kinematic bodies, this value is currently unspecified.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbNextTranslation(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbNextTranslation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The number of colliders attached to this rigid-body.
   * @param {number} handle
   * @returns {number}
   */
  rbNumColliders(handle) {
    const ret = wasm.rawrigidbodyset_rbNumColliders(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * The angular inertia along the principal inertia axes of the rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbPrincipalInertia(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbPrincipalInertia(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The principal vectors of the local angular inertia tensor of the rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbPrincipalInertiaLocalFrame(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbPrincipalInertiaLocalFrame(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @param {RawColliderSet} colliders
   */
  rbRecomputeMassPropertiesFromColliders(handle, colliders) {
    _assertClass(colliders, RawColliderSet);
    wasm.rawrigidbodyset_rbRecomputeMassPropertiesFromColliders(this.__wbg_ptr, handle, colliders.__wbg_ptr);
  }
  /**
   * Resets to zero all user-added forces added to this rigid-body.
   * @param {number} handle
   * @param {boolean} wakeUp
   */
  rbResetForces(handle, wakeUp) {
    wasm.rawrigidbodyset_rbResetForces(this.__wbg_ptr, handle, wakeUp);
  }
  /**
   * Resets to zero all user-added torques added to this rigid-body.
   * @param {number} handle
   * @param {boolean} wakeUp
   */
  rbResetTorques(handle, wakeUp) {
    wasm.rawrigidbodyset_rbResetTorques(this.__wbg_ptr, handle, wakeUp);
  }
  /**
   * The world-space orientation of this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbRotation(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbRotation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @param {number} mass
   * @param {boolean} wake_up
   */
  rbSetAdditionalMass(handle, mass, wake_up) {
    wasm.rawrigidbodyset_rbSetAdditionalMass(this.__wbg_ptr, handle, mass, wake_up);
  }
  /**
   * @param {number} handle
   * @param {number} mass
   * @param {RawVector} centerOfMass
   * @param {RawVector} principalAngularInertia
   * @param {RawRotation} angularInertiaFrame
   * @param {boolean} wake_up
   */
  rbSetAdditionalMassProperties(handle, mass, centerOfMass, principalAngularInertia, angularInertiaFrame, wake_up) {
    _assertClass(centerOfMass, RawVector);
    _assertClass(principalAngularInertia, RawVector);
    _assertClass(angularInertiaFrame, RawRotation);
    wasm.rawrigidbodyset_rbSetAdditionalMassProperties(this.__wbg_ptr, handle, mass, centerOfMass.__wbg_ptr, principalAngularInertia.__wbg_ptr, angularInertiaFrame.__wbg_ptr, wake_up);
  }
  /**
   * @param {number} handle
   * @param {number} iters
   */
  rbSetAdditionalSolverIterations(handle, iters) {
    wasm.rawrigidbodyset_rbSetAdditionalSolverIterations(this.__wbg_ptr, handle, iters);
  }
  /**
   * @param {number} handle
   * @param {number} factor
   */
  rbSetAngularDamping(handle, factor) {
    wasm.rawrigidbodyset_rbSetAngularDamping(this.__wbg_ptr, handle, factor);
  }
  /**
   * Sets the angular velocity of this rigid-body.
   * @param {number} handle
   * @param {RawVector} angvel
   * @param {boolean} wakeUp
   */
  rbSetAngvel(handle, angvel, wakeUp) {
    _assertClass(angvel, RawVector);
    wasm.rawrigidbodyset_rbSetAngvel(this.__wbg_ptr, handle, angvel.__wbg_ptr, wakeUp);
  }
  /**
   * Set a new status for this rigid-body: fixed, dynamic, or kinematic.
   * @param {number} handle
   * @param {RawRigidBodyType} status
   * @param {boolean} wake_up
   */
  rbSetBodyType(handle, status, wake_up) {
    wasm.rawrigidbodyset_rbSetBodyType(this.__wbg_ptr, handle, status, wake_up);
  }
  /**
   * @param {number} handle
   * @param {number} group
   */
  rbSetDominanceGroup(handle, group) {
    wasm.rawrigidbodyset_rbSetDominanceGroup(this.__wbg_ptr, handle, group);
  }
  /**
   * @param {number} handle
   * @param {boolean} enabled
   */
  rbSetEnabled(handle, enabled) {
    wasm.rawrigidbodyset_rbSetEnabled(this.__wbg_ptr, handle, enabled);
  }
  /**
   * @param {number} handle
   * @param {boolean} allow_x
   * @param {boolean} allow_y
   * @param {boolean} allow_z
   * @param {boolean} wake_up
   */
  rbSetEnabledRotations(handle, allow_x, allow_y, allow_z, wake_up) {
    wasm.rawrigidbodyset_rbSetEnabledRotations(this.__wbg_ptr, handle, allow_x, allow_y, allow_z, wake_up);
  }
  /**
   * @param {number} handle
   * @param {boolean} allow_x
   * @param {boolean} allow_y
   * @param {boolean} allow_z
   * @param {boolean} wake_up
   */
  rbSetEnabledTranslations(handle, allow_x, allow_y, allow_z, wake_up) {
    wasm.rawrigidbodyset_rbSetEnabledTranslations(this.__wbg_ptr, handle, allow_x, allow_y, allow_z, wake_up);
  }
  /**
   * @param {number} handle
   * @param {number} factor
   * @param {boolean} wakeUp
   */
  rbSetGravityScale(handle, factor, wakeUp) {
    wasm.rawrigidbodyset_rbSetGravityScale(this.__wbg_ptr, handle, factor, wakeUp);
  }
  /**
   * BaseHalf (0005): the part of this body's inertia about a line of its own that is an armature, which its gyroscopic
   * forces leave out.
   * @param {number} handle
   * @param {RawVector} axis
   * @param {number} armature
   */
  rbSetGyroscopicArmature(handle, axis, armature) {
    _assertClass(axis, RawVector);
    wasm.rawrigidbodyset_rbSetGyroscopicArmature(this.__wbg_ptr, handle, axis.__wbg_ptr, armature);
  }
  /**
   * @param {number} handle
   * @param {number} factor
   */
  rbSetLinearDamping(handle, factor) {
    wasm.rawrigidbodyset_rbSetLinearDamping(this.__wbg_ptr, handle, factor);
  }
  /**
   * Sets the linear velocity of this rigid-body.
   * @param {number} handle
   * @param {RawVector} linvel
   * @param {boolean} wakeUp
   */
  rbSetLinvel(handle, linvel, wakeUp) {
    _assertClass(linvel, RawVector);
    wasm.rawrigidbodyset_rbSetLinvel(this.__wbg_ptr, handle, linvel.__wbg_ptr, wakeUp);
  }
  /**
   * If this rigid body is kinematic, sets its future rotation after the next timestep integration.
   *
   * This should be used instead of `rigidBody.setRotation` to make the dynamic object
   * interacting with this kinematic body behave as expected. Internally, Rapier will compute
   * an artificial velocity for this rigid-body from its current position and its next kinematic
   * position. This velocity will be used to compute forces on dynamic bodies interacting with
   * this body.
   *
   * # Parameters
   * - `x`: the first vector component of the quaternion.
   * - `y`: the second vector component of the quaternion.
   * - `z`: the third vector component of the quaternion.
   * - `w`: the scalar component of the quaternion.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} w
   */
  rbSetNextKinematicRotation(handle, x, y, z, w) {
    wasm.rawrigidbodyset_rbSetNextKinematicRotation(this.__wbg_ptr, handle, x, y, z, w);
  }
  /**
   * If this rigid body is kinematic, sets its future translation after the next timestep integration.
   *
   * This should be used instead of `rigidBody.setTranslation` to make the dynamic object
   * interacting with this kinematic body behave as expected. Internally, Rapier will compute
   * an artificial velocity for this rigid-body from its current position and its next kinematic
   * position. This velocity will be used to compute forces on dynamic bodies interacting with
   * this body.
   *
   * # Parameters
   * - `x`: the world-space position of the rigid-body along the `x` axis.
   * - `y`: the world-space position of the rigid-body along the `y` axis.
   * - `z`: the world-space position of the rigid-body along the `z` axis.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  rbSetNextKinematicTranslation(handle, x, y, z) {
    wasm.rawrigidbodyset_rbSetNextKinematicTranslation(this.__wbg_ptr, handle, x, y, z);
  }
  /**
   * Sets the rotation quaternion of this rigid-body.
   *
   * This does nothing if a zero quaternion is provided.
   *
   * # Parameters
   * - `x`: the first vector component of the quaternion.
   * - `y`: the second vector component of the quaternion.
   * - `z`: the third vector component of the quaternion.
   * - `w`: the scalar component of the quaternion.
   * - `wakeUp`: forces the rigid-body to wake-up so it is properly affected by forces if it
   * wasn't moving before modifying its position.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} w
   * @param {boolean} wakeUp
   */
  rbSetRotation(handle, x, y, z, w, wakeUp) {
    wasm.rawrigidbodyset_rbSetRotation(this.__wbg_ptr, handle, x, y, z, w, wakeUp);
  }
  /**
   * @param {number} handle
   * @param {number} prediction
   */
  rbSetSoftCcdPrediction(handle, prediction) {
    wasm.rawrigidbodyset_rbSetSoftCcdPrediction(this.__wbg_ptr, handle, prediction);
  }
  /**
   * Sets the translation of this rigid-body.
   *
   * # Parameters
   * - `x`: the world-space position of the rigid-body along the `x` axis.
   * - `y`: the world-space position of the rigid-body along the `y` axis.
   * - `z`: the world-space position of the rigid-body along the `z` axis.
   * - `wakeUp`: forces the rigid-body to wake-up so it is properly affected by forces if it
   * wasn't moving before modifying its position.
   * @param {number} handle
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {boolean} wakeUp
   */
  rbSetTranslation(handle, x, y, z, wakeUp) {
    wasm.rawrigidbodyset_rbSetTranslation(this.__wbg_ptr, handle, x, y, z, wakeUp);
  }
  /**
   * Sets the user-defined 32-bit integer of this rigid-body.
   *
   * # Parameters
   * - `data`: an arbitrary user-defined 32-bit integer.
   * @param {number} handle
   * @param {number} data
   */
  rbSetUserData(handle, data) {
    wasm.rawrigidbodyset_rbSetUserData(this.__wbg_ptr, handle, data);
  }
  /**
   * Put the given rigid-body to sleep.
   * @param {number} handle
   */
  rbSleep(handle) {
    wasm.rawrigidbodyset_rbSleep(this.__wbg_ptr, handle);
  }
  /**
   * @param {number} handle
   * @returns {number}
   */
  rbSoftCcdPrediction(handle) {
    const ret = wasm.rawrigidbodyset_rbSoftCcdPrediction(this.__wbg_ptr, handle);
    return ret;
  }
  /**
   * The world-space translation of this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbTranslation(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbTranslation(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * An arbitrary user-defined 32-bit integer
   * @param {number} handle
   * @returns {number}
   */
  rbUserData(handle) {
    const ret = wasm.rawrigidbodyset_rbUserData(this.__wbg_ptr, handle);
    return ret >>> 0;
  }
  /**
   * Retrieves the constant force(s) the user added to this rigid-body.
   * Returns zero if the rigid-body is not dynamic.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbUserForce(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbUserForce(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Retrieves the constant torque(s) the user added to this rigid-body.
   * Returns zero if the rigid-body is not dynamic.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbUserTorque(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbUserTorque(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * The velocity of the given world-space point on this rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {RawVector} point
   * @param {Float64Array} scratch_buffer
   */
  rbVelocityAtPoint(handle, point, scratch_buffer) {
    try {
      _assertClass(point, RawVector);
      wasm.rawrigidbodyset_rbVelocityAtPoint(this.__wbg_ptr, handle, point.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * Wakes this rigid-body up.
   *
   * A dynamic rigid-body that does not move during several consecutive frames will
   * be put to sleep by the physics engine, i.e., it will stop being simulated in order
   * to avoid useless computations.
   * This method forces a sleeping rigid-body to wake-up. This is useful, e.g., before modifying
   * the position of a dynamic body so that it is properly simulated afterwards.
   * @param {number} handle
   */
  rbWakeUp(handle) {
    wasm.rawrigidbodyset_rbWakeUp(this.__wbg_ptr, handle);
  }
  /**
   * The world-space center of mass of the rigid-body.
   *
   * # Parameters
   * - `scratch_buffer`: The array to be populated.
   * @param {number} handle
   * @param {Float64Array} scratch_buffer
   */
  rbWorldCom(handle, scratch_buffer) {
    try {
      wasm.rawrigidbodyset_rbWorldCom(this.__wbg_ptr, handle, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
  /**
   * @param {number} handle
   * @param {RawIslandManager} islands
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} joints
   * @param {RawMultibodyJointSet} articulations
   */
  remove(handle, islands, colliders, joints, articulations) {
    _assertClass(islands, RawIslandManager);
    _assertClass(colliders, RawColliderSet);
    _assertClass(joints, RawImpulseJointSet);
    _assertClass(articulations, RawMultibodyJointSet);
    wasm.rawrigidbodyset_remove(this.__wbg_ptr, handle, islands.__wbg_ptr, colliders.__wbg_ptr, joints.__wbg_ptr, articulations.__wbg_ptr);
  }
};
if (Symbol.dispose) RawRigidBodySet.prototype[Symbol.dispose] = RawRigidBodySet.prototype.free;
var RawRigidBodyType = Object.freeze({
  Dynamic: 0,
  "0": "Dynamic",
  Fixed: 1,
  "1": "Fixed",
  KinematicPositionBased: 2,
  "2": "KinematicPositionBased",
  KinematicVelocityBased: 3,
  "3": "KinematicVelocityBased"
});
var RawRotation = class _RawRotation {
  static __wrap(ptr) {
    const obj = Object.create(_RawRotation.prototype);
    obj.__wbg_ptr = ptr;
    RawRotationFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRotationFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawrotation_free(ptr, 0);
  }
  /**
   * The identity quaternion.
   * @returns {RawRotation}
   */
  static identity() {
    const ret = wasm.rawrotation_identity();
    return _RawRotation.__wrap(ret);
  }
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} w
   */
  constructor(x, y, z, w) {
    const ret = wasm.rawrotation_new(x, y, z, w);
    this.__wbg_ptr = ret;
    RawRotationFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * The `w` component of this quaternion.
   * @returns {number}
   */
  get w() {
    const ret = wasm.rawrotation_w(this.__wbg_ptr);
    return ret;
  }
  /**
   * The `x` component of this quaternion.
   * @returns {number}
   */
  get x() {
    const ret = wasm.rawrotation_x(this.__wbg_ptr);
    return ret;
  }
  /**
   * The `y` component of this quaternion.
   * @returns {number}
   */
  get y() {
    const ret = wasm.rawrotation_y(this.__wbg_ptr);
    return ret;
  }
  /**
   * The `z` component of this quaternion.
   * @returns {number}
   */
  get z() {
    const ret = wasm.rawrotation_z(this.__wbg_ptr);
    return ret;
  }
};
if (Symbol.dispose) RawRotation.prototype[Symbol.dispose] = RawRotation.prototype.free;
var RawSdpMatrix3 = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawSdpMatrix3Finalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawsdpmatrix3_free(ptr, 0);
  }
  /**
   * Row major list of the upper-triangular part of the symmetric matrix.
   * @returns {Float64Array}
   */
  elements() {
    const ret = wasm.rawsdpmatrix3_elements(this.__wbg_ptr);
    return takeObject(ret);
  }
};
if (Symbol.dispose) RawSdpMatrix3.prototype[Symbol.dispose] = RawSdpMatrix3.prototype.free;
var RawSerializationPipeline = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawSerializationPipelineFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawserializationpipeline_free(ptr, 0);
  }
  /**
   * @param {Uint8Array} data
   * @returns {RawDeserializedWorld | undefined}
   */
  deserializeAll(data) {
    const ret = wasm.rawserializationpipeline_deserializeAll(this.__wbg_ptr, addHeapObject(data));
    return ret === 0 ? void 0 : RawDeserializedWorld.__wrap(ret);
  }
  constructor() {
    const ret = wasm.rawserializationpipeline_new();
    this.__wbg_ptr = ret;
    RawSerializationPipelineFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {RawVector} gravity
   * @param {RawIntegrationParameters} integrationParameters
   * @param {RawIslandManager} islands
   * @param {RawBroadPhase} broadPhase
   * @param {RawNarrowPhase} narrowPhase
   * @param {RawRigidBodySet} bodies
   * @param {RawColliderSet} colliders
   * @param {RawImpulseJointSet} impulse_joints
   * @param {RawMultibodyJointSet} multibody_joints
   * @returns {Uint8Array | undefined}
   */
  serializeAll(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, impulse_joints, multibody_joints) {
    _assertClass(gravity, RawVector);
    _assertClass(integrationParameters, RawIntegrationParameters);
    _assertClass(islands, RawIslandManager);
    _assertClass(broadPhase, RawBroadPhase);
    _assertClass(narrowPhase, RawNarrowPhase);
    _assertClass(bodies, RawRigidBodySet);
    _assertClass(colliders, RawColliderSet);
    _assertClass(impulse_joints, RawImpulseJointSet);
    _assertClass(multibody_joints, RawMultibodyJointSet);
    const ret = wasm.rawserializationpipeline_serializeAll(this.__wbg_ptr, gravity.__wbg_ptr, integrationParameters.__wbg_ptr, islands.__wbg_ptr, broadPhase.__wbg_ptr, narrowPhase.__wbg_ptr, bodies.__wbg_ptr, colliders.__wbg_ptr, impulse_joints.__wbg_ptr, multibody_joints.__wbg_ptr);
    return takeObject(ret);
  }
};
if (Symbol.dispose) RawSerializationPipeline.prototype[Symbol.dispose] = RawSerializationPipeline.prototype.free;
var RawShape = class _RawShape {
  static __wrap(ptr) {
    const obj = Object.create(_RawShape.prototype);
    obj.__wbg_ptr = ptr;
    RawShapeFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  static __unwrap(jsValue) {
    if (!(jsValue instanceof _RawShape)) {
      return 0;
    }
    return jsValue.__destroy_into_raw();
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawShapeFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawshape_free(ptr, 0);
  }
  /**
   * @param {number} radius
   * @returns {RawShape}
   */
  static ball(radius) {
    const ret = wasm.rawshape_ball(radius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {number} halfHeight
   * @param {number} radius
   * @returns {RawShape}
   */
  static capsule(halfHeight, radius) {
    const ret = wasm.rawshape_capsule(halfHeight, radius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @returns {number}
   */
  castRay(shapePos, shapeRot, rayOrig, rayDir, maxToi, solid) {
    _assertClass(shapePos, RawVector);
    _assertClass(shapeRot, RawRotation);
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawshape_castRay(this.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid);
    return ret;
  }
  /**
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @param {boolean} solid
   * @returns {RawRayIntersection | undefined}
   */
  castRayAndGetNormal(shapePos, shapeRot, rayOrig, rayDir, maxToi, solid) {
    _assertClass(shapePos, RawVector);
    _assertClass(shapeRot, RawRotation);
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawshape_castRayAndGetNormal(this.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi, solid);
    return ret === 0 ? void 0 : RawRayIntersection.__wrap(ret);
  }
  /**
   * @param {RawVector} shapePos1
   * @param {RawRotation} shapeRot1
   * @param {RawVector} shapeVel1
   * @param {RawShape} shape2
   * @param {RawVector} shapePos2
   * @param {RawRotation} shapeRot2
   * @param {RawVector} shapeVel2
   * @param {number} target_distance
   * @param {number} maxToi
   * @param {boolean} stop_at_penetration
   * @returns {RawShapeCastHit | undefined}
   */
  castShape(shapePos1, shapeRot1, shapeVel1, shape2, shapePos2, shapeRot2, shapeVel2, target_distance, maxToi, stop_at_penetration) {
    _assertClass(shapePos1, RawVector);
    _assertClass(shapeRot1, RawRotation);
    _assertClass(shapeVel1, RawVector);
    _assertClass(shape2, _RawShape);
    _assertClass(shapePos2, RawVector);
    _assertClass(shapeRot2, RawRotation);
    _assertClass(shapeVel2, RawVector);
    const ret = wasm.rawshape_castShape(this.__wbg_ptr, shapePos1.__wbg_ptr, shapeRot1.__wbg_ptr, shapeVel1.__wbg_ptr, shape2.__wbg_ptr, shapePos2.__wbg_ptr, shapeRot2.__wbg_ptr, shapeVel2.__wbg_ptr, target_distance, maxToi, stop_at_penetration);
    return ret === 0 ? void 0 : RawShapeCastHit.__wrap(ret);
  }
  /**
   * @param {RawShape[]} shapes
   * @param {Float64Array} positions
   * @param {Float64Array} rotations
   * @returns {RawShape}
   */
  static compound(shapes, positions, rotations) {
    const ptr0 = passArrayJsValueToWasm0(shapes, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(positions, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(rotations, wasm.__wbindgen_export3);
    const len2 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_compound(ptr0, len0, ptr1, len1, ptr2, len2);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {number | undefined}
   */
  compoundLen() {
    const ret = wasm.rawshape_compoundLen(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @param {number} index
   * @returns {RawRotation | undefined}
   */
  compoundRotation(index) {
    const ret = wasm.rawshape_compoundRotation(this.__wbg_ptr, index);
    return ret === 0 ? void 0 : RawRotation.__wrap(ret);
  }
  /**
   * @param {number} index
   * @returns {RawShape | undefined}
   */
  compoundShape(index) {
    const ret = wasm.rawshape_compoundShape(this.__wbg_ptr, index);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {number} index
   * @returns {RawVector | undefined}
   */
  compoundTranslation(index) {
    const ret = wasm.rawshape_compoundTranslation(this.__wbg_ptr, index);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @param {number} halfHeight
   * @param {number} radius
   * @returns {RawShape}
   */
  static cone(halfHeight, radius) {
    const ret = wasm.rawshape_cone(halfHeight, radius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {RawVector} shapePos1
   * @param {RawRotation} shapeRot1
   * @param {RawShape} shape2
   * @param {RawVector} shapePos2
   * @param {RawRotation} shapeRot2
   * @param {number} prediction
   * @returns {RawShapeContact | undefined}
   */
  contactShape(shapePos1, shapeRot1, shape2, shapePos2, shapeRot2, prediction) {
    _assertClass(shapePos1, RawVector);
    _assertClass(shapeRot1, RawRotation);
    _assertClass(shape2, _RawShape);
    _assertClass(shapePos2, RawVector);
    _assertClass(shapeRot2, RawRotation);
    const ret = wasm.rawshape_contactShape(this.__wbg_ptr, shapePos1.__wbg_ptr, shapeRot1.__wbg_ptr, shape2.__wbg_ptr, shapePos2.__wbg_ptr, shapeRot2.__wbg_ptr, prediction);
    return ret === 0 ? void 0 : RawShapeContact.__wrap(ret);
  }
  /**
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} point
   * @returns {boolean}
   */
  containsPoint(shapePos, shapeRot, point) {
    _assertClass(shapePos, RawVector);
    _assertClass(shapeRot, RawRotation);
    _assertClass(point, RawVector);
    const ret = wasm.rawshape_containsPoint(this.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, point.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @returns {RawShape | undefined}
   */
  static convexDecomposition(vertices, indices) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_convexDecomposition(ptr0, len0, ptr1, len1);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @param {RawVHACDParameters} params
   * @returns {RawShape | undefined}
   */
  static convexDecompositionWithParams(vertices, indices, params) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    _assertClass(params, RawVHACDParameters);
    const ret = wasm.rawshape_convexDecompositionWithParams(ptr0, len0, ptr1, len1, params.__wbg_ptr);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} points
   * @returns {RawShape | undefined}
   */
  static convexHull(points) {
    const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_convexHull(ptr0, len0);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @returns {RawShape | undefined}
   */
  static convexMesh(vertices, indices) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_convexMesh(ptr0, len0, ptr1, len1);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * The vertices and indices of the convex hull of this convex polyhedron, recomputed
   * with `try_convex_hull` so that the result can always be fed back to
   * `RawShape::convexMesh`.
   *
   * This computes the convex hull only once, unlike calling both `vertices()` and
   * `indices()`.
   * @returns {RawConvexMeshData | undefined}
   */
  convexMeshData() {
    const ret = wasm.rawshape_convexMeshData(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawConvexMeshData.__wrap(ret);
  }
  /**
   * @param {number} hx
   * @param {number} hy
   * @param {number} hz
   * @returns {RawShape}
   */
  static cuboid(hx, hy, hz) {
    const ret = wasm.rawshape_cuboid(hx, hy, hz);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {number} halfHeight
   * @param {number} radius
   * @returns {RawShape}
   */
  static cylinder(halfHeight, radius) {
    const ret = wasm.rawshape_cylinder(halfHeight, radius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {RawVector | undefined}
   */
  halfExtents() {
    const ret = wasm.rawshape_halfExtents(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @returns {number | undefined}
   */
  halfHeight() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_halfHeight(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {RawVector} normal
   * @returns {RawShape}
   */
  static halfspace(normal) {
    _assertClass(normal, RawVector);
    const ret = wasm.rawshape_halfspace(normal.__wbg_ptr);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {RawVector | undefined}
   */
  halfspaceNormal() {
    const ret = wasm.rawshape_halfspaceNormal(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @returns {number | undefined}
   */
  heightFieldFlags() {
    const ret = wasm.rawshape_heightFieldFlags(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @param {number} nrows
   * @param {number} ncols
   * @param {Float64Array} heights
   * @param {RawVector} scale
   * @param {number} flags
   * @returns {RawShape}
   */
  static heightfield(nrows, ncols, heights, scale, flags) {
    const ptr0 = passArrayF64ToWasm0(heights, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    _assertClass(scale, RawVector);
    const ret = wasm.rawshape_heightfield(nrows, ncols, ptr0, len0, scale.__wbg_ptr, flags);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {Float64Array | undefined}
   */
  heightfieldHeights() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_heightfieldHeights(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {number | undefined}
   */
  heightfieldNCols() {
    const ret = wasm.rawshape_heightfieldNCols(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @returns {number | undefined}
   */
  heightfieldNRows() {
    const ret = wasm.rawshape_heightfieldNRows(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @returns {RawVector | undefined}
   */
  heightfieldScale() {
    const ret = wasm.rawshape_heightfieldScale(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @returns {Uint32Array | undefined}
   */
  indices() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_indices(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayU32FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 4, 4);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} rayOrig
   * @param {RawVector} rayDir
   * @param {number} maxToi
   * @returns {boolean}
   */
  intersectsRay(shapePos, shapeRot, rayOrig, rayDir, maxToi) {
    _assertClass(shapePos, RawVector);
    _assertClass(shapeRot, RawRotation);
    _assertClass(rayOrig, RawVector);
    _assertClass(rayDir, RawVector);
    const ret = wasm.rawshape_intersectsRay(this.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, rayOrig.__wbg_ptr, rayDir.__wbg_ptr, maxToi);
    return ret !== 0;
  }
  /**
   * @param {RawVector} shapePos1
   * @param {RawRotation} shapeRot1
   * @param {RawShape} shape2
   * @param {RawVector} shapePos2
   * @param {RawRotation} shapeRot2
   * @returns {boolean}
   */
  intersectsShape(shapePos1, shapeRot1, shape2, shapePos2, shapeRot2) {
    _assertClass(shapePos1, RawVector);
    _assertClass(shapeRot1, RawRotation);
    _assertClass(shape2, _RawShape);
    _assertClass(shapePos2, RawVector);
    _assertClass(shapeRot2, RawRotation);
    const ret = wasm.rawshape_intersectsShape(this.__wbg_ptr, shapePos1.__wbg_ptr, shapeRot1.__wbg_ptr, shape2.__wbg_ptr, shapePos2.__wbg_ptr, shapeRot2.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @returns {RawShape}
   */
  static polyline(vertices, indices) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_polyline(ptr0, len0, ptr1, len1);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {RawVector} shapePos
   * @param {RawRotation} shapeRot
   * @param {RawVector} point
   * @param {boolean} solid
   * @returns {RawPointProjection}
   */
  projectPoint(shapePos, shapeRot, point, solid) {
    _assertClass(shapePos, RawVector);
    _assertClass(shapeRot, RawRotation);
    _assertClass(point, RawVector);
    const ret = wasm.rawshape_projectPoint(this.__wbg_ptr, shapePos.__wbg_ptr, shapeRot.__wbg_ptr, point.__wbg_ptr, solid);
    return RawPointProjection.__wrap(ret);
  }
  /**
   * @returns {number | undefined}
   */
  radius() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_radius(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {number} halfHeight
   * @param {number} radius
   * @param {number} borderRadius
   * @returns {RawShape}
   */
  static roundCone(halfHeight, radius, borderRadius) {
    const ret = wasm.rawshape_roundCone(halfHeight, radius, borderRadius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} points
   * @param {number} borderRadius
   * @returns {RawShape | undefined}
   */
  static roundConvexHull(points, borderRadius) {
    const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_roundConvexHull(ptr0, len0, borderRadius);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @param {number} borderRadius
   * @returns {RawShape | undefined}
   */
  static roundConvexMesh(vertices, indices, borderRadius) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_roundConvexMesh(ptr0, len0, ptr1, len1, borderRadius);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * @param {number} hx
   * @param {number} hy
   * @param {number} hz
   * @param {number} borderRadius
   * @returns {RawShape}
   */
  static roundCuboid(hx, hy, hz, borderRadius) {
    const ret = wasm.rawshape_roundCuboid(hx, hy, hz, borderRadius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {number} halfHeight
   * @param {number} radius
   * @param {number} borderRadius
   * @returns {RawShape}
   */
  static roundCylinder(halfHeight, radius, borderRadius) {
    const ret = wasm.rawshape_roundCylinder(halfHeight, radius, borderRadius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {number | undefined}
   */
  roundRadius() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_roundRadius(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
      return r0 === 0 ? void 0 : r2;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @param {RawVector} p1
   * @param {RawVector} p2
   * @param {RawVector} p3
   * @param {number} borderRadius
   * @returns {RawShape}
   */
  static roundTriangle(p1, p2, p3, borderRadius) {
    _assertClass(p1, RawVector);
    _assertClass(p2, RawVector);
    _assertClass(p3, RawVector);
    const ret = wasm.rawshape_roundTriangle(p1.__wbg_ptr, p2.__wbg_ptr, p3.__wbg_ptr, borderRadius);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {RawVector} p1
   * @param {RawVector} p2
   * @returns {RawShape}
   */
  static segment(p1, p2) {
    _assertClass(p1, RawVector);
    _assertClass(p2, RawVector);
    const ret = wasm.rawshape_segment(p1.__wbg_ptr, p2.__wbg_ptr);
    return _RawShape.__wrap(ret);
  }
  /**
   * @returns {RawShapeType}
   */
  shapeType() {
    const ret = wasm.rawshape_shapeType(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number | undefined}
   */
  triMeshFlags() {
    const ret = wasm.rawshape_triMeshFlags(this.__wbg_ptr);
    return ret === Number.MAX_SAFE_INTEGER ? void 0 : ret;
  }
  /**
   * @param {RawVector} p1
   * @param {RawVector} p2
   * @param {RawVector} p3
   * @returns {RawShape}
   */
  static triangle(p1, p2, p3) {
    _assertClass(p1, RawVector);
    _assertClass(p2, RawVector);
    _assertClass(p3, RawVector);
    const ret = wasm.rawshape_triangle(p1.__wbg_ptr, p2.__wbg_ptr, p3.__wbg_ptr);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {Float64Array} vertices
   * @param {Uint32Array} indices
   * @param {number} flags
   * @returns {RawShape | undefined}
   */
  static trimesh(vertices, indices, flags) {
    const ptr0 = passArrayF64ToWasm0(vertices, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_export3);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_trimesh(ptr0, len0, ptr1, len1, flags);
    return ret === 0 ? void 0 : _RawShape.__wrap(ret);
  }
  /**
   * The vertices of this shape, if it is vertex-based.
   *
   * For convex polyhedra, this returns the vertices of a convex hull recomputed with
   * `try_convex_hull` (so they may differ in count and order from the points the shape
   * was built from), ensuring the result can be fed back to `RawShape::convexMesh`.
   * If both `vertices` and `indices` are needed, prefer `convexMeshData` which computes
   * the convex hull only once.
   * @returns {Float64Array | undefined}
   */
  vertices() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_vertices(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {Int32Array | undefined}
   */
  voxelData() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.rawshape_voxelData(retptr, this.__wbg_ptr);
      var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
      var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
      let v1;
      if (r0 !== 0) {
        v1 = getArrayI32FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 4, 4);
      }
      return v1;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
   * @returns {RawVector | undefined}
   */
  voxelSize() {
    const ret = wasm.rawshape_voxelSize(this.__wbg_ptr);
    return ret === 0 ? void 0 : RawVector.__wrap(ret);
  }
  /**
   * @param {RawVector} voxel_size
   * @param {Int32Array} grid_coords
   * @returns {RawShape}
   */
  static voxels(voxel_size, grid_coords) {
    _assertClass(voxel_size, RawVector);
    const ptr0 = passArray32ToWasm0(grid_coords, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_voxels(voxel_size.__wbg_ptr, ptr0, len0);
    return _RawShape.__wrap(ret);
  }
  /**
   * @param {RawVector} voxel_size
   * @param {Float64Array} points
   * @returns {RawShape}
   */
  static voxelsFromPoints(voxel_size, points) {
    _assertClass(voxel_size, RawVector);
    const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_export3);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rawshape_voxelsFromPoints(voxel_size.__wbg_ptr, ptr0, len0);
    return _RawShape.__wrap(ret);
  }
};
if (Symbol.dispose) RawShape.prototype[Symbol.dispose] = RawShape.prototype.free;
var RawShapeCastHit = class _RawShapeCastHit {
  static __wrap(ptr) {
    const obj = Object.create(_RawShapeCastHit.prototype);
    obj.__wbg_ptr = ptr;
    RawShapeCastHitFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawShapeCastHitFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawshapecasthit_free(ptr, 0);
  }
  /**
   * @param {Float64Array} scratch_buffer
   */
  getComponents(scratch_buffer) {
    try {
      wasm.rawshapecasthit_getComponents(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawShapeCastHit.prototype[Symbol.dispose] = RawShapeCastHit.prototype.free;
var RawShapeContact = class _RawShapeContact {
  static __wrap(ptr) {
    const obj = Object.create(_RawShapeContact.prototype);
    obj.__wbg_ptr = ptr;
    RawShapeContactFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawShapeContactFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawshapecontact_free(ptr, 0);
  }
  /**
   * Writes the contact components into the given scratch buffer.
   *
   * Layout: `[distance, point1, point2, normal1, normal2]`.
   * @param {Float64Array} scratch_buffer
   */
  getComponents(scratch_buffer) {
    try {
      wasm.rawshapecontact_getComponents(this.__wbg_ptr, addBorrowedObject(scratch_buffer));
    } finally {
      heap[stack_pointer++] = void 0;
    }
  }
};
if (Symbol.dispose) RawShapeContact.prototype[Symbol.dispose] = RawShapeContact.prototype.free;
var RawShapeType = Object.freeze({
  Ball: 0,
  "0": "Ball",
  Cuboid: 1,
  "1": "Cuboid",
  Capsule: 2,
  "2": "Capsule",
  Segment: 3,
  "3": "Segment",
  Polyline: 4,
  "4": "Polyline",
  Triangle: 5,
  "5": "Triangle",
  TriMesh: 6,
  "6": "TriMesh",
  HeightField: 7,
  "7": "HeightField",
  Compound: 8,
  "8": "Compound",
  ConvexPolyhedron: 9,
  "9": "ConvexPolyhedron",
  Cylinder: 10,
  "10": "Cylinder",
  Cone: 11,
  "11": "Cone",
  RoundCuboid: 12,
  "12": "RoundCuboid",
  RoundTriangle: 13,
  "13": "RoundTriangle",
  RoundCylinder: 14,
  "14": "RoundCylinder",
  RoundCone: 15,
  "15": "RoundCone",
  RoundConvexPolyhedron: 16,
  "16": "RoundConvexPolyhedron",
  HalfSpace: 17,
  "17": "HalfSpace",
  Voxels: 18,
  "18": "Voxels"
});
var RawVHACDParameters = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawVHACDParametersFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawvhacdparameters_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get alpha() {
    const ret = wasm.rawvhacdparameters_alpha(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get beta() {
    const ret = wasm.rawvhacdparameters_beta(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get concavity() {
    const ret = wasm.rawvhacdparameters_concavity(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {boolean}
   */
  get convex_hull_approximation() {
    const ret = wasm.rawvhacdparameters_convex_hull_approximation(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get convex_hull_downsampling() {
    const ret = wasm.rawvhacdparameters_convex_hull_downsampling(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get max_convex_hulls() {
    const ret = wasm.rawvhacdparameters_max_convex_hulls(this.__wbg_ptr);
    return ret >>> 0;
  }
  constructor() {
    const ret = wasm.rawvhacdparameters_new();
    this.__wbg_ptr = ret;
    RawVHACDParametersFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {number}
   */
  get plane_downsampling() {
    const ret = wasm.rawvhacdparameters_plane_downsampling(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get resolution() {
    const ret = wasm.rawvhacdparameters_resolution(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @param {number} val
   */
  set alpha(val) {
    wasm.rawvhacdparameters_set_alpha(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set beta(val) {
    wasm.rawvhacdparameters_set_beta(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set concavity(val) {
    wasm.rawvhacdparameters_set_concavity(this.__wbg_ptr, val);
  }
  /**
   * @param {boolean} val
   */
  set convex_hull_approximation(val) {
    wasm.rawvhacdparameters_set_convex_hull_approximation(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set convex_hull_downsampling(val) {
    wasm.rawvhacdparameters_set_convex_hull_downsampling(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set max_convex_hulls(val) {
    wasm.rawvhacdparameters_set_max_convex_hulls(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set plane_downsampling(val) {
    wasm.rawvhacdparameters_set_plane_downsampling(this.__wbg_ptr, val);
  }
  /**
   * @param {number} val
   */
  set resolution(val) {
    wasm.rawvhacdparameters_set_resolution(this.__wbg_ptr, val);
  }
};
if (Symbol.dispose) RawVHACDParameters.prototype[Symbol.dispose] = RawVHACDParameters.prototype.free;
var RawVector = class _RawVector {
  static __wrap(ptr) {
    const obj = Object.create(_RawVector.prototype);
    obj.__wbg_ptr = ptr;
    RawVectorFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawVectorFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawvector_free(ptr, 0);
  }
  /**
   * Creates a new 3D vector from its two components.
   *
   * # Parameters
   * - `x`: the `x` component of this 3D vector.
   * - `y`: the `y` component of this 3D vector.
   * - `z`: the `z` component of this 3D vector.
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  constructor(x, y, z) {
    const ret = wasm.rawvector_new(x, y, z);
    this.__wbg_ptr = ret;
    RawVectorFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * Sets the `x` component of this vector.
   * @param {number} x
   */
  set x(x) {
    wasm.rawvector_set_x(this.__wbg_ptr, x);
  }
  /**
   * Sets the `y` component of this vector.
   * @param {number} y
   */
  set y(y) {
    wasm.rawvector_set_y(this.__wbg_ptr, y);
  }
  /**
   * Sets the `z` component of this vector.
   * @param {number} z
   */
  set z(z) {
    wasm.rawvector_set_z(this.__wbg_ptr, z);
  }
  /**
   * The `x` component of this vector.
   * @returns {number}
   */
  get x() {
    const ret = wasm.rawvector_x(this.__wbg_ptr);
    return ret;
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{x, y, z}`.
   *
   * This will effectively return a copy of `this`. This method exist for completeness with the
   * other swizzling functions.
   * @returns {RawVector}
   */
  xyz() {
    const ret = wasm.rawvector_xyz(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{x, z, y}`.
   * @returns {RawVector}
   */
  xzy() {
    const ret = wasm.rawvector_xzy(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
  /**
   * The `y` component of this vector.
   * @returns {number}
   */
  get y() {
    const ret = wasm.rawvector_y(this.__wbg_ptr);
    return ret;
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{y, x, z}`.
   * @returns {RawVector}
   */
  yxz() {
    const ret = wasm.rawvector_yxz(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{y, z, x}`.
   * @returns {RawVector}
   */
  yzx() {
    const ret = wasm.rawvector_yzx(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
  /**
   * The `z` component of this vector.
   * @returns {number}
   */
  get z() {
    const ret = wasm.rawvector_z(this.__wbg_ptr);
    return ret;
  }
  /**
   * Creates a new vector filled with zeros.
   * @returns {RawVector}
   */
  static zero() {
    const ret = wasm.rawvector_zero();
    return _RawVector.__wrap(ret);
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{z, x, y}`.
   * @returns {RawVector}
   */
  zxy() {
    const ret = wasm.rawvector_zxy(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
  /**
   * Create a new 3D vector from this vector with its components rearranged as `{z, y, x}`.
   * @returns {RawVector}
   */
  zyx() {
    const ret = wasm.rawvector_zyx(this.__wbg_ptr);
    return _RawVector.__wrap(ret);
  }
};
if (Symbol.dispose) RawVector.prototype[Symbol.dispose] = RawVector.prototype.free;
function reserve_memory(extra_bytes_count) {
  wasm.reserve_memory(extra_bytes_count);
}
function version() {
  let deferred1_0;
  let deferred1_1;
  try {
    const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
    wasm.version(retptr);
    var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
    var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
    deferred1_0 = r0;
    deferred1_1 = r1;
    return getStringFromWasm0(r0, r1);
  } finally {
    wasm.__wbindgen_add_to_stack_pointer(16);
    wasm.__wbindgen_export2(deferred1_0, deferred1_1, 1);
  }
}
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_boolean_get_c9c83ebd41b34df3: function(arg0) {
      const v = getObject(arg0);
      const ret = typeof v === "boolean" ? v : void 0;
      return isLikeNone(ret) ? 16777215 : ret ? 1 : 0;
    },
    __wbg___wbindgen_is_function_5e4570eb24ffa122: function(arg0) {
      const ret = typeof getObject(arg0) === "function";
      return ret;
    },
    __wbg___wbindgen_is_undefined_6cff064c44e0d823: function(arg0) {
      const ret = getObject(arg0) === void 0;
      return ret;
    },
    __wbg___wbindgen_number_get_136b9679cab35cfb: function(arg0, arg1) {
      const obj = getObject(arg1);
      const ret = typeof obj === "number" ? obj : void 0;
      getDataViewMemory0().setFloat64(arg0 + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, !isLikeNone(ret), true);
    },
    __wbg___wbindgen_throw_bb96b2010945f0bc: function(arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbg_bind_f0a9af73583d6566: function(arg0, arg1, arg2, arg3) {
      const ret = getObject(arg0).bind(getObject(arg1), getObject(arg2), getObject(arg3));
      return addHeapObject(ret);
    },
    __wbg_call_0f2a9af232c18fd2: function() {
      return handleError(function(arg0, arg1, arg2, arg3) {
        const ret = getObject(arg0).call(getObject(arg1), getObject(arg2), getObject(arg3));
        return addHeapObject(ret);
      }, arguments);
    },
    __wbg_call_35dba3c747ad7521: function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = getObject(arg0).call(getObject(arg1), getObject(arg2));
        return addHeapObject(ret);
      }, arguments);
    },
    __wbg_call_39f824e18d9d2414: function() {
      return handleError(function(arg0, arg1, arg2, arg3, arg4) {
        const ret = getObject(arg0).call(getObject(arg1), getObject(arg2), getObject(arg3), getObject(arg4));
        return addHeapObject(ret);
      }, arguments);
    },
    __wbg_length_36bd29c6848c2144: function(arg0) {
      const ret = getObject(arg0).length;
      return ret;
    },
    __wbg_length_46f80504ebb6ebb4: function(arg0) {
      const ret = getObject(arg0).length;
      return ret;
    },
    __wbg_new_from_slice_3eea173078478cfe: function(arg0, arg1) {
      const ret = new Uint8Array(getArrayU8FromWasm0(arg0, arg1));
      return addHeapObject(ret);
    },
    __wbg_new_with_length_c6dc3c01aae43e21: function(arg0) {
      const ret = new Float64Array(arg0 >>> 0);
      return addHeapObject(ret);
    },
    __wbg_now_e7c6795a7f81e10f: function(arg0) {
      const ret = getObject(arg0).now();
      return ret;
    },
    __wbg_performance_3fcf6e32a7e1ed0a: function(arg0) {
      const ret = getObject(arg0).performance;
      return addHeapObject(ret);
    },
    __wbg_prototypesetcall_de8e0d9553586985: function(arg0, arg1, arg2) {
      Uint8Array.prototype.set.call(getArrayU8FromWasm0(arg0, arg1), getObject(arg2));
    },
    __wbg_rawcontactforceevent_new: function(arg0) {
      const ret = RawContactForceEvent.__wrap(arg0);
      return addHeapObject(ret);
    },
    __wbg_rawraycolliderintersection_new: function(arg0) {
      const ret = RawRayColliderIntersection.__wrap(arg0);
      return addHeapObject(ret);
    },
    __wbg_rawshape_unwrap: function(arg0) {
      const ret = RawShape.__unwrap(getObject(arg0));
      return ret;
    },
    __wbg_set_22c3e3730946c809: function(arg0, arg1, arg2) {
      getObject(arg0).set(getArrayF64FromWasm0(arg1, arg2));
    },
    __wbg_set_index_62f35f223fae1b0f: function(arg0, arg1, arg2) {
      getObject(arg0)[arg1 >>> 0] = arg2;
    },
    __wbg_static_accessor_GLOBAL_THIS_466428f93b4eaa76: function() {
      const ret = typeof globalThis === "undefined" ? null : globalThis;
      return isLikeNone(ret) ? 0 : addHeapObject(ret);
    },
    __wbg_static_accessor_GLOBAL_c7aea38d4de089bc: function() {
      const ret = typeof global === "undefined" ? null : global;
      return isLikeNone(ret) ? 0 : addHeapObject(ret);
    },
    __wbg_static_accessor_SELF_42d4fae05e59267a: function() {
      const ret = typeof self === "undefined" ? null : self;
      return isLikeNone(ret) ? 0 : addHeapObject(ret);
    },
    __wbg_static_accessor_WINDOW_e0db14a0eba6a812: function() {
      const ret = typeof window === "undefined" ? null : window;
      return isLikeNone(ret) ? 0 : addHeapObject(ret);
    },
    __wbindgen_cast_0000000000000001: function(arg0) {
      const ret = arg0;
      return addHeapObject(ret);
    },
    __wbindgen_object_clone_ref: function(arg0) {
      const ret = getObject(arg0);
      return addHeapObject(ret);
    },
    __wbindgen_object_drop_ref: function(arg0) {
      takeObject(arg0);
    }
  };
  return {
    __proto__: null,
    "./rapier_wasm3d_bg.js": import0
  };
}
var RawBroadPhaseFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawbroadphase_free(ptr, 1));
var RawCCDSolverFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawccdsolver_free(ptr, 1));
var RawCharacterCollisionFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcharactercollision_free(ptr, 1));
var RawColliderSetFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcolliderset_free(ptr, 1));
var RawColliderShapeCastHitFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcollidershapecasthit_free(ptr, 1));
var RawContactForceEventFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcontactforceevent_free(ptr, 1));
var RawContactManifoldFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcontactmanifold_free(ptr, 1));
var RawContactPairFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcontactpair_free(ptr, 1));
var RawContactSurfacesFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawcontactsurfaces_free(ptr, 1));
var RawConvexMeshDataFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawconvexmeshdata_free(ptr, 1));
var RawDebugRenderPipelineFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawdebugrenderpipeline_free(ptr, 1));
var RawDeserializedWorldFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawdeserializedworld_free(ptr, 1));
var RawDynamicRayCastVehicleControllerFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawdynamicraycastvehiclecontroller_free(ptr, 1));
var RawEventQueueFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_raweventqueue_free(ptr, 1));
var RawGenericJointFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawgenericjoint_free(ptr, 1));
var RawImpulseJointSetFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawimpulsejointset_free(ptr, 1));
var RawIntegrationParametersFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawintegrationparameters_free(ptr, 1));
var RawIslandManagerFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawislandmanager_free(ptr, 1));
var RawKinematicCharacterControllerFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawkinematiccharactercontroller_free(ptr, 1));
var RawMultibodyJointSetFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawmultibodyjointset_free(ptr, 1));
var RawNarrowPhaseFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawnarrowphase_free(ptr, 1));
var RawPhysicsPipelineFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawphysicspipeline_free(ptr, 1));
var RawPidControllerFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawpidcontroller_free(ptr, 1));
var RawPointColliderProjectionFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawpointcolliderprojection_free(ptr, 1));
var RawPointProjectionFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawpointprojection_free(ptr, 1));
var RawRayColliderHitFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawraycolliderhit_free(ptr, 1));
var RawRayColliderIntersectionFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawraycolliderintersection_free(ptr, 1));
var RawRayIntersectionFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawrayintersection_free(ptr, 1));
var RawRigidBodySetFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawrigidbodyset_free(ptr, 1));
var RawRotationFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawrotation_free(ptr, 1));
var RawSdpMatrix3Finalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawsdpmatrix3_free(ptr, 1));
var RawSerializationPipelineFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawserializationpipeline_free(ptr, 1));
var RawShapeFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawshape_free(ptr, 1));
var RawShapeCastHitFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawshapecasthit_free(ptr, 1));
var RawShapeContactFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawshapecontact_free(ptr, 1));
var RawVHACDParametersFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawvhacdparameters_free(ptr, 1));
var RawVectorFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rawvector_free(ptr, 1));
function addHeapObject(obj) {
  if (heap_next === heap.length) heap.push(heap.length + 1);
  const idx = heap_next;
  heap_next = heap[idx];
  heap[idx] = obj;
  return idx;
}
function _assertClass(instance, klass) {
  if (!(instance instanceof klass)) {
    throw new Error(`expected instance of ${klass.name}`);
  }
}
function addBorrowedObject(obj) {
  if (stack_pointer == 1) throw new Error("out of js stack");
  heap[--stack_pointer] = obj;
  return stack_pointer;
}
function dropObject(idx) {
  if (idx < 1028) return;
  heap[idx] = heap_next;
  heap_next = idx;
}
function getArrayF64FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}
function getArrayI32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}
function getArrayU32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}
function getArrayU8FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}
var cachedDataViewMemory0 = null;
function getDataViewMemory0() {
  if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || cachedDataViewMemory0.buffer.detached === void 0 && cachedDataViewMemory0.buffer !== wasm.memory.buffer) {
    cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
  }
  return cachedDataViewMemory0;
}
var cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
  if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
    cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
  }
  return cachedFloat64ArrayMemory0;
}
var cachedInt32ArrayMemory0 = null;
function getInt32ArrayMemory0() {
  if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
    cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
  }
  return cachedInt32ArrayMemory0;
}
function getStringFromWasm0(ptr, len) {
  return decodeText(ptr >>> 0, len);
}
var cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
  if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
    cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
  }
  return cachedUint32ArrayMemory0;
}
var cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}
function getObject(idx) {
  return heap[idx];
}
function handleError(f, args) {
  try {
    return f.apply(this, args);
  } catch (e) {
    wasm.__wbindgen_export(addHeapObject(e));
  }
}
var heap = new Array(1024).fill(void 0);
heap.push(void 0, null, true, false);
var heap_next = heap.length;
function isLikeNone(x) {
  return x === void 0 || x === null;
}
function passArray32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getUint32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function passArrayF64ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 8, 8) >>> 0;
  getFloat64ArrayMemory0().set(arg, ptr / 8);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function passArrayJsValueToWasm0(array, malloc) {
  const ptr = malloc(array.length * 4, 4) >>> 0;
  const mem = getDataViewMemory0();
  for (let i = 0; i < array.length; i++) {
    mem.setUint32(ptr + 4 * i, addHeapObject(array[i]), true);
  }
  WASM_VECTOR_LEN = array.length;
  return ptr;
}
var stack_pointer = 1024;
function takeObject(idx) {
  const ret = getObject(idx);
  dropObject(idx);
  return ret;
}
var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
var MAX_SAFARI_DECODE_BYTES = 2146435072;
var numBytesDecoded = 0;
function decodeText(ptr, len) {
  numBytesDecoded += len;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
    cachedTextDecoder.decode();
    numBytesDecoded = len;
  }
  return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
var WASM_VECTOR_LEN = 0;
var wasmModule;
var wasmInstance;
var wasm;
function __wbg_finalize_init(instance, module2) {
  wasmInstance = instance;
  wasm = instance.exports;
  wasmModule = module2;
  cachedDataViewMemory0 = null;
  cachedFloat64ArrayMemory0 = null;
  cachedInt32ArrayMemory0 = null;
  cachedUint32ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  return wasm;
}
async function __wbg_load(module2, imports) {
  if (typeof Response === "function" && module2 instanceof Response) {
    if (!module2.ok) {
      throw new Error(`failed to fetch Wasm: ${module2.status} ${module2.statusText} fetching '${module2.url}'`);
    }
    if (typeof WebAssembly.instantiateStreaming === "function") {
      try {
        return await WebAssembly.instantiateStreaming(module2, imports);
      } catch (e) {
        const validResponse = expectedResponseType(module2.type);
        if (validResponse && module2.headers.get("Content-Type") !== "application/wasm") {
          console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);
        } else {
          throw e;
        }
      }
    }
    const bytes = await module2.arrayBuffer();
    return await WebAssembly.instantiate(bytes, imports);
  } else {
    const instance = await WebAssembly.instantiate(module2, imports);
    if (instance instanceof WebAssembly.Instance) {
      return { instance, module: module2 };
    } else {
      return instance;
    }
  }
  function expectedResponseType(type) {
    switch (type) {
      case "basic":
      case "cors":
      case "default":
        return true;
    }
    return false;
  }
}
async function __wbg_init(module_or_path) {
  if (wasm !== void 0) return wasm;
  if (module_or_path !== void 0) {
    if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
      ({ module_or_path } = module_or_path);
    } else {
      console.warn("using deprecated parameters for the initialization function; pass a single object instead");
    }
  }
  if (module_or_path === void 0) {
    module_or_path = new URL("rapier_wasm3d_bg.wasm", "<deleted>");
  }
  const imports = __wbg_get_imports();
  if (typeof module_or_path === "string" || typeof Request === "function" && module_or_path instanceof Request || typeof URL === "function" && module_or_path instanceof URL) {
    module_or_path = fetch(module_or_path);
  }
  const { instance, module: module2 } = await __wbg_load(await module_or_path, imports);
  return __wbg_finalize_init(instance, module2);
}

// gen3d/math.ts
var scratchBuffer = new Float64Array(16);
var Vector3 = class {
  x;
  y;
  z;
  constructor(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
};
var VectorOps = class _VectorOps {
  static new(x, y, z) {
    return new Vector3(x, y, z);
  }
  static intoRaw(v) {
    return new RawVector(v.x, v.y, v.z);
  }
  static zeros() {
    return _VectorOps.new(0, 0, 0);
  }
  static fromBuffer(buffer, target) {
    if (!buffer) return null;
    target ??= _VectorOps.zeros();
    target.x = buffer[0];
    target.y = buffer[1];
    target.z = buffer[2];
    return target;
  }
  // FIXME: type ram: RawVector?
  static fromRaw(raw) {
    if (!raw) return null;
    let res = _VectorOps.new(raw.x, raw.y, raw.z);
    raw.free();
    return res;
  }
  static copy(out, input) {
    out.x = input.x;
    out.y = input.y;
    out.z = input.z;
  }
};
var Quaternion = class {
  x;
  y;
  z;
  w;
  constructor(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }
};
var RotationOps = class _RotationOps {
  static identity() {
    return new Quaternion(0, 0, 0, 1);
  }
  static fromBuffer(buffer, target) {
    if (!buffer) return null;
    target ??= _RotationOps.identity();
    target.x = buffer[0];
    target.y = buffer[1];
    target.z = buffer[2];
    target.w = buffer[3];
    return target;
  }
  static fromRaw(raw) {
    if (!raw) return null;
    let res = new Quaternion(raw.x, raw.y, raw.z, raw.w);
    raw.free();
    return res;
  }
  static intoRaw(rot) {
    return new RawRotation(rot.x, rot.y, rot.z, rot.w);
  }
  static copy(out, input) {
    out.x = input.x;
    out.y = input.y;
    out.z = input.z;
    out.w = input.w;
  }
};
var SdpMatrix3 = class {
  /**
   * Row major list of the upper-triangular part of the symmetric matrix.
   */
  elements;
  /**
   * Matrix element at row 1, column 1.
   */
  get m11() {
    return this.elements[0];
  }
  /**
   * Matrix element at row 1, column 2.
   */
  get m12() {
    return this.elements[1];
  }
  /**
   * Matrix element at row 2, column 1.
   */
  get m21() {
    return this.m12;
  }
  /**
   * Matrix element at row 1, column 3.
   */
  get m13() {
    return this.elements[2];
  }
  /**
   * Matrix element at row 3, column 1.
   */
  get m31() {
    return this.m13;
  }
  /**
   * Matrix element at row 2, column 2.
   */
  get m22() {
    return this.elements[3];
  }
  /**
   * Matrix element at row 2, column 3.
   */
  get m23() {
    return this.elements[4];
  }
  /**
   * Matrix element at row 3, column 2.
   */
  get m32() {
    return this.m23;
  }
  /**
   * Matrix element at row 3, column 3.
   */
  get m33() {
    return this.elements[5];
  }
  constructor(elements) {
    this.elements = elements;
  }
};
var SdpMatrix3Ops = class {
  static fromBuffer(buffer, target) {
    if (!buffer) return null;
    target ??= new SdpMatrix3(buffer);
    target.elements[0] = buffer[0];
    target.elements[1] = buffer[1];
    target.elements[2] = buffer[2];
    target.elements[3] = buffer[3];
    target.elements[4] = buffer[4];
    target.elements[5] = buffer[5];
    return target;
  }
  static fromRaw(raw) {
    const sdpMatrix3 = new SdpMatrix3(raw.elements());
    raw.free();
    return sdpMatrix3;
  }
};

// gen3d/dynamics/rigid_body.ts
var RigidBodyType = /* @__PURE__ */ ((RigidBodyType3) => {
  RigidBodyType3[RigidBodyType3["Dynamic"] = 0] = "Dynamic";
  RigidBodyType3[RigidBodyType3["Fixed"] = 1] = "Fixed";
  RigidBodyType3[RigidBodyType3["KinematicPositionBased"] = 2] = "KinematicPositionBased";
  RigidBodyType3[RigidBodyType3["KinematicVelocityBased"] = 3] = "KinematicVelocityBased";
  return RigidBodyType3;
})(RigidBodyType || {});
var RigidBody = class {
  rawSet;
  // The RigidBody won't need to free this.
  colliderSet;
  handle;
  /**
   * An arbitrary user-defined object associated with this rigid-body.
   */
  userData;
  constructor(rawSet, colliderSet, handle) {
    this.rawSet = rawSet;
    this.colliderSet = colliderSet;
    this.handle = handle;
  }
  /** @internal */
  finalizeDeserialization(colliderSet) {
    this.colliderSet = colliderSet;
  }
  /**
   * Checks if this rigid-body is still valid (i.e. that it has
   * not been deleted from the rigid-body set yet.
   */
  isValid() {
    return this.rawSet.contains(this.handle);
  }
  /**
   * Locks or unlocks the ability of this rigid-body to translate.
   *
   * @param locked - If `true`, this rigid-body will no longer translate due to forces and impulses.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   */
  lockTranslations(locked, wakeUp) {
    return this.rawSet.rbLockTranslations(this.handle, locked, wakeUp);
  }
  /**
   * Locks or unlocks the ability of this rigid-body to rotate.
   *
   * @param locked - If `true`, this rigid-body will no longer rotate due to torques and impulses.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   */
  lockRotations(locked, wakeUp) {
    return this.rawSet.rbLockRotations(this.handle, locked, wakeUp);
  }
  // #if DIM3
  /**
   * Locks or unlocks the ability of this rigid-body to translate along individual coordinate axes.
   *
   * @param enableX - If `false`, this rigid-body will no longer translate due to torques and impulses, along the X coordinate axis.
   * @param enableY - If `false`, this rigid-body will no longer translate due to torques and impulses, along the Y coordinate axis.
   * @param enableZ - If `false`, this rigid-body will no longer translate due to torques and impulses, along the Z coordinate axis.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   */
  setEnabledTranslations(enableX, enableY, enableZ, wakeUp) {
    return this.rawSet.rbSetEnabledTranslations(
      this.handle,
      enableX,
      enableY,
      enableZ,
      wakeUp
    );
  }
  /**
   * Locks or unlocks the ability of this rigid-body to translate along individual coordinate axes.
   *
   * @param enableX - If `false`, this rigid-body will no longer translate due to torques and impulses, along the X coordinate axis.
   * @param enableY - If `false`, this rigid-body will no longer translate due to torques and impulses, along the Y coordinate axis.
   * @param enableZ - If `false`, this rigid-body will no longer translate due to torques and impulses, along the Z coordinate axis.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   * @deprecated use `this.setEnabledTranslations` with the same arguments instead.
   */
  restrictTranslations(enableX, enableY, enableZ, wakeUp) {
    this.setEnabledTranslations(enableX, enableY, enableZ, wakeUp);
  }
  /**
   * Locks or unlocks the ability of this rigid-body to rotate along individual coordinate axes.
   *
   * @param enableX - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the X coordinate axis.
   * @param enableY - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the Y coordinate axis.
   * @param enableZ - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the Z coordinate axis.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   */
  setEnabledRotations(enableX, enableY, enableZ, wakeUp) {
    return this.rawSet.rbSetEnabledRotations(
      this.handle,
      enableX,
      enableY,
      enableZ,
      wakeUp
    );
  }
  /**
   * Locks or unlocks the ability of this rigid-body to rotate along individual coordinate axes.
   *
   * @param enableX - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the X coordinate axis.
   * @param enableY - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the Y coordinate axis.
   * @param enableZ - If `false`, this rigid-body will no longer rotate due to torques and impulses, along the Z coordinate axis.
   * @param wakeUp - If `true`, this rigid-body will be automatically awaken if it is currently asleep.
   * @deprecated use `this.setEnabledRotations` with the same arguments instead.
   */
  restrictRotations(enableX, enableY, enableZ, wakeUp) {
    this.setEnabledRotations(enableX, enableY, enableZ, wakeUp);
  }
  // #endif
  /**
   * The dominance group, in [-127, +127] this rigid-body is part of.
   */
  dominanceGroup() {
    return this.rawSet.rbDominanceGroup(this.handle);
  }
  /**
   * Sets the dominance group of this rigid-body.
   *
   * @param group - The dominance group of this rigid-body. Must be a signed integer in the range [-127, +127].
   */
  setDominanceGroup(group) {
    this.rawSet.rbSetDominanceGroup(this.handle, group);
  }
  /**
   * The number of additional solver iterations that will be run for this
   * rigid-body and everything that interacts with it directly or indirectly
   * through contacts or joints.
   */
  additionalSolverIterations() {
    return this.rawSet.rbAdditionalSolverIterations(this.handle);
  }
  /**
   * Sets the number of additional solver iterations that will be run for this
   * rigid-body and everything that interacts with it directly or indirectly
   * through contacts or joints.
   *
   * Compared to increasing the global `World.numSolverIteration`, setting this
   * value lets you increase accuracy on only a subset of the scene, resulting in reduced
   * performance loss.
   *
   * @param iters - The new number of additional solver iterations (default: 0).
   */
  setAdditionalSolverIterations(iters) {
    this.rawSet.rbSetAdditionalSolverIterations(this.handle, iters);
  }
  /**
   * BaseHalf (0005): the part of this body's inertia about a line of its own that is an armature, the inertia of a
   * rotor geared to the joint that turns it about that line: its gyroscopic forces leave it out.
   * @param axis - The line, of length 1, in the body's own coordinates.
   * @param armature - Its inertia, in the world's units; 0 for none.
   */
  setGyroscopicArmature(axis, armature) {
    const rawAxis = VectorOps.intoRaw(axis);
    this.rawSet.rbSetGyroscopicArmature(this.handle, rawAxis, armature);
    rawAxis.free();
  }
  /**
   * BaseHalf (0005): whether this body's gyroscopic forces are worked out, which Rapier does unless told not to.
   * @param enabled - `false` for a body that turns about one line of its own alone, where they take no part.
   */
  enableGyroscopicForces(enabled) {
    this.rawSet.rbEnableGyroscopicForces(this.handle, enabled);
  }
  /**
   * Enable or disable CCD (Continuous Collision Detection) for this rigid-body.
   *
   * @param enabled - If `true`, CCD will be enabled for this rigid-body.
   */
  enableCcd(enabled) {
    this.rawSet.rbEnableCcd(this.handle, enabled);
  }
  /**
   * Sets the soft-CCD prediction distance for this rigid-body.
   *
   * See the documentation of `RigidBodyDesc.setSoftCcdPrediction` for
   * additional details.
   */
  setSoftCcdPrediction(distance) {
    this.rawSet.rbSetSoftCcdPrediction(this.handle, distance);
  }
  /**
   * Gets the soft-CCD prediction distance for this rigid-body.
   *
   * See the documentation of `RigidBodyDesc.setSoftCcdPrediction` for
   * additional details.
   */
  softCcdPrediction() {
    return this.rawSet.rbSoftCcdPrediction(this.handle);
  }
  /**
   * The world-space translation of this rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  translation(target) {
    this.rawSet.rbTranslation(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  /**
   * The world-space orientation of this rigid-body.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  rotation(target) {
    this.rawSet.rbRotation(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  /**
   * The world-space next translation of this rigid-body.
   *
   * If this rigid-body is kinematic this value is set by the `setNextKinematicTranslation`
   * method and is used for estimating the kinematic body velocity at the next timestep.
   * For non-kinematic bodies, this value is currently unspecified.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  nextTranslation(target) {
    this.rawSet.rbNextTranslation(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  /**
   * The world-space next orientation of this rigid-body.
   *
   * If this rigid-body is kinematic this value is set by the `setNextKinematicRotation`
   * method and is used for estimating the kinematic body velocity at the next timestep.
   * For non-kinematic bodies, this value is currently unspecified.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  nextRotation(target) {
    this.rawSet.rbNextRotation(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  /**
   * Sets the translation of this rigid-body.
   *
   * @param tra - The world-space position of the rigid-body.
   * @param wakeUp - Forces the rigid-body to wake-up so it is properly affected by forces if it
   *                 wasn't moving before modifying its position.
   */
  setTranslation(tra, wakeUp) {
    this.rawSet.rbSetTranslation(this.handle, tra.x, tra.y, tra.z, wakeUp);
  }
  /**
   * Sets the linear velocity of this rigid-body.
   *
   * @param vel - The linear velocity to set.
   * @param wakeUp - Forces the rigid-body to wake-up if it was asleep.
   */
  setLinvel(vel, wakeUp) {
    let rawVel = VectorOps.intoRaw(vel);
    this.rawSet.rbSetLinvel(this.handle, rawVel, wakeUp);
    rawVel.free();
  }
  /**
   * The scale factor applied to the gravity affecting
   * this rigid-body.
   */
  gravityScale() {
    return this.rawSet.rbGravityScale(this.handle);
  }
  /**
   * Sets the scale factor applied to the gravity affecting
   * this rigid-body.
   *
   * @param factor - The scale factor to set. A value of 0.0 means
   *   that this rigid-body will on longer be affected by gravity.
   * @param wakeUp - Forces the rigid-body to wake-up if it was asleep.
   */
  setGravityScale(factor, wakeUp) {
    this.rawSet.rbSetGravityScale(this.handle, factor, wakeUp);
  }
  // #if DIM3
  /**
   * Sets the rotation quaternion of this rigid-body.
   *
   * This does nothing if a zero quaternion is provided.
   *
   * @param rotation - The rotation to set.
   * @param wakeUp - Forces the rigid-body to wake-up so it is properly affected by forces if it
   * wasn't moving before modifying its position.
   */
  setRotation(rot, wakeUp) {
    this.rawSet.rbSetRotation(
      this.handle,
      rot.x,
      rot.y,
      rot.z,
      rot.w,
      wakeUp
    );
  }
  /**
   * Sets the angular velocity for this rigid-body.
   *
   * @param vel - The angular velocity to set.
   * @param wakeUp - Forces the rigid-body to wake-up if it was asleep.
   */
  setAngvel(vel, wakeUp) {
    let rawVel = VectorOps.intoRaw(vel);
    this.rawSet.rbSetAngvel(this.handle, rawVel, wakeUp);
    rawVel.free();
  }
  // #endif
  /**
   * If this rigid body is kinematic, sets its future translation after the next timestep integration.
   *
   * This should be used instead of `rigidBody.setTranslation` to make the dynamic object
   * interacting with this kinematic body behave as expected. Internally, Rapier will compute
   * an artificial velocity for this rigid-body from its current position and its next kinematic
   * position. This velocity will be used to compute forces on dynamic bodies interacting with
   * this body.
   *
   * @param t - The kinematic translation to set.
   */
  setNextKinematicTranslation(t) {
    this.rawSet.rbSetNextKinematicTranslation(this.handle, t.x, t.y, t.z);
  }
  // #if DIM3
  /**
   * If this rigid body is kinematic, sets its future rotation after the next timestep integration.
   *
   * This should be used instead of `rigidBody.setRotation` to make the dynamic object
   * interacting with this kinematic body behave as expected. Internally, Rapier will compute
   * an artificial velocity for this rigid-body from its current position and its next kinematic
   * position. This velocity will be used to compute forces on dynamic bodies interacting with
   * this body.
   *
   * @param rot - The kinematic rotation to set.
   */
  setNextKinematicRotation(rot) {
    this.rawSet.rbSetNextKinematicRotation(
      this.handle,
      rot.x,
      rot.y,
      rot.z,
      rot.w
    );
  }
  // #endif
  /**
   * The linear velocity of this rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  linvel(target) {
    this.rawSet.rbLinvel(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The velocity of the given world-space point on this rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  velocityAtPoint(point, target) {
    const rawPoint = VectorOps.intoRaw(point);
    this.rawSet.rbVelocityAtPoint(this.handle, rawPoint, scratchBuffer);
    rawPoint.free();
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  /**
   * The angular velocity of this rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  angvel(target) {
    this.rawSet.rbAngvel(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  /**
   * The mass of this rigid-body.
   */
  mass() {
    return this.rawSet.rbMass(this.handle);
  }
  /**
   * The inverse mass taking into account translation locking.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  effectiveInvMass(target) {
    this.rawSet.rbEffectiveInvMass(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The inverse of the mass of a rigid-body.
   *
   * If this is zero, the rigid-body is assumed to have infinite mass.
   */
  invMass() {
    return this.rawSet.rbInvMass(this.handle);
  }
  /**
   * The center of mass of a rigid-body expressed in its local-space.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  localCom(target) {
    this.rawSet.rbLocalCom(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The world-space center of mass of the rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  worldCom(target) {
    this.rawSet.rbWorldCom(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  /**
   * The inverse of the principal angular inertia of the rigid-body.
   *
   * Components set to zero are assumed to be infinite along the corresponding principal axis.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  invPrincipalInertia(target) {
    this.rawSet.rbInvPrincipalInertia(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The angular inertia along the principal inertia axes of the rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  principalInertia(target) {
    this.rawSet.rbPrincipalInertia(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The principal vectors of the local angular inertia tensor of the rigid-body.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  principalInertiaLocalFrame(target) {
    this.rawSet.rbPrincipalInertiaLocalFrame(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The world-space inverse angular inertia tensor of the rigid-body,
   * taking into account rotation locking.
   *
   * @param {SdpMatrix3?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  effectiveWorldInvInertia(target) {
    this.rawSet.rbEffectiveWorldInvInertia(this.handle, scratchBuffer);
    return SdpMatrix3Ops.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The effective world-space angular inertia (that takes the potential rotation locking into account) of
   * this rigid-body.
   *
   * @param {SdpMatrix3?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  effectiveAngularInertia(target) {
    this.rawSet.rbEffectiveAngularInertia(this.handle, scratchBuffer);
    return SdpMatrix3Ops.fromBuffer(scratchBuffer, target);
  }
  // #endif
  /**
   * Put this rigid body to sleep.
   *
   * A sleeping body no longer moves and is no longer simulated by the physics engine unless
   * it is waken up. It can be woken manually with `this.wakeUp()` or automatically due to
   * external forces like contacts.
   */
  sleep() {
    this.rawSet.rbSleep(this.handle);
  }
  /**
   * Wakes this rigid-body up.
   *
   * A dynamic rigid-body that does not move during several consecutive frames will
   * be put to sleep by the physics engine, i.e., it will stop being simulated in order
   * to avoid useless computations.
   * This methods forces a sleeping rigid-body to wake-up. This is useful, e.g., before modifying
   * the position of a dynamic body so that it is properly simulated afterwards.
   */
  wakeUp() {
    this.rawSet.rbWakeUp(this.handle);
  }
  /**
   * Is CCD enabled for this rigid-body?
   */
  isCcdEnabled() {
    return this.rawSet.rbIsCcdEnabled(this.handle);
  }
  /**
   * The number of colliders attached to this rigid-body.
   */
  numColliders() {
    return this.rawSet.rbNumColliders(this.handle);
  }
  /**
   * Retrieves the `i-th` collider attached to this rigid-body.
   *
   * @param i - The index of the collider to retrieve. Must be a number in `[0, this.numColliders()[`.
   *         This index is **not** the same as the unique identifier of the collider.
   */
  collider(i) {
    return this.colliderSet.get(this.rawSet.rbCollider(this.handle, i));
  }
  /**
   * Sets whether this rigid-body is enabled or not.
   *
   * @param enabled - Set to `false` to disable this rigid-body and all its attached colliders.
   */
  setEnabled(enabled) {
    this.rawSet.rbSetEnabled(this.handle, enabled);
  }
  /**
   * Is this rigid-body enabled?
   */
  isEnabled() {
    return this.rawSet.rbIsEnabled(this.handle);
  }
  /**
   * The status of this rigid-body: static, dynamic, or kinematic.
   */
  bodyType() {
    return this.rawSet.rbBodyType(this.handle);
  }
  /**
   * Set a new status for this rigid-body: static, dynamic, or kinematic.
   */
  setBodyType(type, wakeUp) {
    return this.rawSet.rbSetBodyType(
      this.handle,
      type,
      wakeUp
    );
  }
  /**
   * Is this rigid-body sleeping?
   */
  isSleeping() {
    return this.rawSet.rbIsSleeping(this.handle);
  }
  /**
   * Is the velocity of this rigid-body not zero?
   */
  isMoving() {
    return this.rawSet.rbIsMoving(this.handle);
  }
  /**
   * Is this rigid-body static?
   */
  isFixed() {
    return this.rawSet.rbIsFixed(this.handle);
  }
  /**
   * Is this rigid-body kinematic?
   */
  isKinematic() {
    return this.rawSet.rbIsKinematic(this.handle);
  }
  /**
   * Is this rigid-body dynamic?
   */
  isDynamic() {
    return this.rawSet.rbIsDynamic(this.handle);
  }
  /**
   * The linear damping coefficient of this rigid-body.
   */
  linearDamping() {
    return this.rawSet.rbLinearDamping(this.handle);
  }
  /**
   * The angular damping coefficient of this rigid-body.
   */
  angularDamping() {
    return this.rawSet.rbAngularDamping(this.handle);
  }
  /**
   * Sets the linear damping factor applied to this rigid-body.
   *
   * @param factor - The damping factor to set.
   */
  setLinearDamping(factor) {
    this.rawSet.rbSetLinearDamping(this.handle, factor);
  }
  /**
   * Recompute the mass-properties of this rigid-bodies based on its currently attached colliders.
   */
  recomputeMassPropertiesFromColliders() {
    this.rawSet.rbRecomputeMassPropertiesFromColliders(
      this.handle,
      this.colliderSet.raw
    );
  }
  /**
   * Sets the rigid-body's additional mass.
   *
   * The total angular inertia of the rigid-body will be scaled automatically based on this additional mass. If this
   * scaling effect isn’t desired, use Self::additional_mass_properties instead of this method.
   *
   * This is only the "additional" mass because the total mass of the rigid-body is equal to the sum of this
   * additional mass and the mass computed from the colliders (with non-zero densities) attached to this rigid-body.
   *
   * That total mass (which includes the attached colliders’ contributions) will be updated at the name physics step,
   * or can be updated manually with `this.recomputeMassPropertiesFromColliders`.
   *
   * This will override any previous additional mass-properties set by `this.setAdditionalMass`,
   * `this.setAdditionalMassProperties`, `RigidBodyDesc::setAdditionalMass`, or
   * `RigidBodyDesc.setAdditionalMassfProperties` for this rigid-body.
   *
   * @param mass - The additional mass to set.
   * @param wakeUp - If `true` then the rigid-body will be woken up if it was put to sleep because it did not move for a while.
   */
  setAdditionalMass(mass, wakeUp) {
    this.rawSet.rbSetAdditionalMass(this.handle, mass, wakeUp);
  }
  // #if DIM3
  /**
   * Sets the rigid-body's additional mass-properties.
   *
   * This is only the "additional" mass-properties because the total mass-properties of the rigid-body is equal to the
   * sum of this additional mass-properties and the mass computed from the colliders (with non-zero densities) attached
   * to this rigid-body.
   *
   * That total mass-properties (which include the attached colliders’ contributions) will be updated at the name
   * physics step, or can be updated manually with `this.recomputeMassPropertiesFromColliders`.
   *
   * This will override any previous mass-properties set by `this.setAdditionalMass`,
   * `this.setAdditionalMassProperties`, `RigidBodyDesc.setAdditionalMass`, or `RigidBodyDesc.setAdditionalMassProperties`
   * for this rigid-body.
   *
   * If `wake_up` is true then the rigid-body will be woken up if it was put to sleep because it did not move for a while.
   */
  setAdditionalMassProperties(mass, centerOfMass, principalAngularInertia, angularInertiaLocalFrame, wakeUp) {
    let rawCom = VectorOps.intoRaw(centerOfMass);
    let rawPrincipalInertia = VectorOps.intoRaw(principalAngularInertia);
    let rawInertiaFrame = RotationOps.intoRaw(angularInertiaLocalFrame);
    this.rawSet.rbSetAdditionalMassProperties(
      this.handle,
      mass,
      rawCom,
      rawPrincipalInertia,
      rawInertiaFrame,
      wakeUp
    );
    rawCom.free();
    rawPrincipalInertia.free();
    rawInertiaFrame.free();
  }
  // #endif
  /**
   * Sets the linear damping factor applied to this rigid-body.
   *
   * @param factor - The damping factor to set.
   */
  setAngularDamping(factor) {
    this.rawSet.rbSetAngularDamping(this.handle, factor);
  }
  /**
   * Resets to zero the user forces (but not torques) applied to this rigid-body.
   *
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  resetForces(wakeUp) {
    this.rawSet.rbResetForces(this.handle, wakeUp);
  }
  /**
   * Resets to zero the user torques applied to this rigid-body.
   *
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  resetTorques(wakeUp) {
    this.rawSet.rbResetTorques(this.handle, wakeUp);
  }
  /**
   * Adds a force at the center-of-mass of this rigid-body.
   *
   * @param force - the world-space force to add to the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  addForce(force, wakeUp) {
    const rawForce = VectorOps.intoRaw(force);
    this.rawSet.rbAddForce(this.handle, rawForce, wakeUp);
    rawForce.free();
  }
  /**
   * Applies an impulse at the center-of-mass of this rigid-body.
   *
   * @param impulse - the world-space impulse to apply on the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  applyImpulse(impulse, wakeUp) {
    const rawImpulse = VectorOps.intoRaw(impulse);
    this.rawSet.rbApplyImpulse(this.handle, rawImpulse, wakeUp);
    rawImpulse.free();
  }
  // #if DIM3
  /**
   * Adds a torque at the center-of-mass of this rigid-body.
   *
   * @param torque - the world-space torque to add to the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  addTorque(torque, wakeUp) {
    const rawTorque = VectorOps.intoRaw(torque);
    this.rawSet.rbAddTorque(this.handle, rawTorque, wakeUp);
    rawTorque.free();
  }
  // #endif
  // #if DIM3
  /**
   * Applies an impulsive torque at the center-of-mass of this rigid-body.
   *
   * @param torqueImpulse - the world-space torque impulse to apply on the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  applyTorqueImpulse(torqueImpulse, wakeUp) {
    const rawTorqueImpulse = VectorOps.intoRaw(torqueImpulse);
    this.rawSet.rbApplyTorqueImpulse(this.handle, rawTorqueImpulse, wakeUp);
    rawTorqueImpulse.free();
  }
  // #endif
  /**
   * Adds a force at the given world-space point of this rigid-body.
   *
   * @param force - the world-space force to add to the rigid-body.
   * @param point - the world-space point where the impulse is to be applied on the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  addForceAtPoint(force, point, wakeUp) {
    const rawForce = VectorOps.intoRaw(force);
    const rawPoint = VectorOps.intoRaw(point);
    this.rawSet.rbAddForceAtPoint(this.handle, rawForce, rawPoint, wakeUp);
    rawForce.free();
    rawPoint.free();
  }
  /**
   * Applies an impulse at the given world-space point of this rigid-body.
   *
   * @param impulse - the world-space impulse to apply on the rigid-body.
   * @param point - the world-space point where the impulse is to be applied on the rigid-body.
   * @param wakeUp - should the rigid-body be automatically woken-up?
   */
  applyImpulseAtPoint(impulse, point, wakeUp) {
    const rawImpulse = VectorOps.intoRaw(impulse);
    const rawPoint = VectorOps.intoRaw(point);
    this.rawSet.rbApplyImpulseAtPoint(
      this.handle,
      rawImpulse,
      rawPoint,
      wakeUp
    );
    rawImpulse.free();
    rawPoint.free();
  }
  /**
   * Retrieves the constant force(s) the user added to this rigid-body
   * Returns zero if the rigid-body is not dynamic.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  userForce(target) {
    this.rawSet.rbUserForce(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  /**
   * Retrieves the constant torque(s) the user added to this rigid-body
   * Returns zero if the rigid-body is not dynamic.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  userTorque(target) {
    this.rawSet.rbUserTorque(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
};
var RigidBodyDesc = class _RigidBodyDesc {
  enabled;
  translation;
  rotation;
  gravityScale;
  mass;
  massOnly;
  centerOfMass;
  translationsEnabledX;
  translationsEnabledY;
  linvel;
  // #if DIM3
  angvel;
  principalAngularInertia;
  angularInertiaLocalFrame;
  translationsEnabledZ;
  rotationsEnabledX;
  rotationsEnabledY;
  rotationsEnabledZ;
  // #endif
  linearDamping;
  angularDamping;
  status;
  canSleep;
  sleeping;
  ccdEnabled;
  softCcdPrediction;
  dominanceGroup;
  additionalSolverIterations;
  userData;
  constructor(status) {
    this.enabled = true;
    this.status = status;
    this.translation = VectorOps.zeros();
    this.rotation = RotationOps.identity();
    this.gravityScale = 1;
    this.linvel = VectorOps.zeros();
    this.mass = 0;
    this.massOnly = false;
    this.centerOfMass = VectorOps.zeros();
    this.translationsEnabledX = true;
    this.translationsEnabledY = true;
    this.angvel = VectorOps.zeros();
    this.principalAngularInertia = VectorOps.zeros();
    this.angularInertiaLocalFrame = RotationOps.identity();
    this.translationsEnabledZ = true;
    this.rotationsEnabledX = true;
    this.rotationsEnabledY = true;
    this.rotationsEnabledZ = true;
    this.linearDamping = 0;
    this.angularDamping = 0;
    this.canSleep = true;
    this.sleeping = false;
    this.ccdEnabled = false;
    this.softCcdPrediction = 0;
    this.dominanceGroup = 0;
    this.additionalSolverIterations = 0;
  }
  /**
   * A rigid-body descriptor used to build a dynamic rigid-body.
   */
  static dynamic() {
    return new _RigidBodyDesc(0 /* Dynamic */);
  }
  /**
   * A rigid-body descriptor used to build a position-based kinematic rigid-body.
   */
  static kinematicPositionBased() {
    return new _RigidBodyDesc(2 /* KinematicPositionBased */);
  }
  /**
   * A rigid-body descriptor used to build a velocity-based kinematic rigid-body.
   */
  static kinematicVelocityBased() {
    return new _RigidBodyDesc(3 /* KinematicVelocityBased */);
  }
  /**
   * A rigid-body descriptor used to build a fixed rigid-body.
   */
  static fixed() {
    return new _RigidBodyDesc(1 /* Fixed */);
  }
  /**
   * A rigid-body descriptor used to build a dynamic rigid-body.
   *
   * @deprecated The method has been renamed to `.dynamic()`.
   */
  static newDynamic() {
    return new _RigidBodyDesc(0 /* Dynamic */);
  }
  /**
   * A rigid-body descriptor used to build a position-based kinematic rigid-body.
   *
   * @deprecated The method has been renamed to `.kinematicPositionBased()`.
   */
  static newKinematicPositionBased() {
    return new _RigidBodyDesc(2 /* KinematicPositionBased */);
  }
  /**
   * A rigid-body descriptor used to build a velocity-based kinematic rigid-body.
   *
   * @deprecated The method has been renamed to `.kinematicVelocityBased()`.
   */
  static newKinematicVelocityBased() {
    return new _RigidBodyDesc(3 /* KinematicVelocityBased */);
  }
  /**
   * A rigid-body descriptor used to build a fixed rigid-body.
   *
   * @deprecated The method has been renamed to `.fixed()`.
   */
  static newStatic() {
    return new _RigidBodyDesc(1 /* Fixed */);
  }
  setDominanceGroup(group) {
    this.dominanceGroup = group;
    return this;
  }
  /**
   * Sets the number of additional solver iterations that will be run for this
   * rigid-body and everything that interacts with it directly or indirectly
   * through contacts or joints.
   *
   * Compared to increasing the global `World.numSolverIteration`, setting this
   * value lets you increase accuracy on only a subset of the scene, resulting in reduced
   * performance loss.
   *
   * @param iters - The new number of additional solver iterations (default: 0).
   */
  setAdditionalSolverIterations(iters) {
    this.additionalSolverIterations = iters;
    return this;
  }
  /**
   * Sets whether the created rigid-body will be enabled or disabled.
   * @param enabled − If set to `false` the rigid-body will be disabled at creation.
   */
  setEnabled(enabled) {
    this.enabled = enabled;
    return this;
  }
  // #if DIM3
  /**
   * Sets the initial translation of the rigid-body to create.
   *
   * @param tra - The translation to set.
   */
  setTranslation(x, y, z) {
    if (typeof x != "number" || typeof y != "number" || typeof z != "number")
      throw TypeError("The translation components must be numbers.");
    this.translation = { x, y, z };
    return this;
  }
  // #endif
  /**
   * Sets the initial rotation of the rigid-body to create.
   *
   * @param rot - The rotation to set.
   */
  setRotation(rot) {
    RotationOps.copy(this.rotation, rot);
    return this;
  }
  /**
   * Sets the scale factor applied to the gravity affecting
   * the rigid-body being built.
   *
   * @param scale - The scale factor. Set this to `0.0` if the rigid-body
   *   needs to ignore gravity.
   */
  setGravityScale(scale) {
    this.gravityScale = scale;
    return this;
  }
  /**
   * Sets the initial mass of the rigid-body being built, before adding colliders' contributions.
   *
   * @param mass − The initial mass of the rigid-body to create.
   */
  setAdditionalMass(mass) {
    this.mass = mass;
    this.massOnly = true;
    return this;
  }
  // #if DIM3
  /**
   * Sets the initial linear velocity of the rigid-body to create.
   *
   * @param x - The linear velocity to set along the `x` axis.
   * @param y - The linear velocity to set along the `y` axis.
   * @param z - The linear velocity to set along the `z` axis.
   */
  setLinvel(x, y, z) {
    if (typeof x != "number" || typeof y != "number" || typeof z != "number")
      throw TypeError("The linvel components must be numbers.");
    this.linvel = { x, y, z };
    return this;
  }
  /**
   * Sets the initial angular velocity of the rigid-body to create.
   *
   * @param vel - The angular velocity to set.
   */
  setAngvel(vel) {
    VectorOps.copy(this.angvel, vel);
    return this;
  }
  /**
   * Sets the mass properties of the rigid-body being built.
   *
   * Note that the final mass properties of the rigid-bodies depends
   * on the initial mass-properties of the rigid-body (set by this method)
   * to which is added the contributions of all the colliders with non-zero density
   * attached to this rigid-body.
   *
   * Therefore, if you want your provided mass properties to be the final
   * mass properties of your rigid-body, don't attach colliders to it, or
   * only attach colliders with densities equal to zero.
   *
   * @param mass − The initial mass of the rigid-body to create.
   * @param centerOfMass − The initial center-of-mass of the rigid-body to create.
   * @param principalAngularInertia − The initial principal angular inertia of the rigid-body to create.
   *                                  These are the eigenvalues of the angular inertia matrix.
   * @param angularInertiaLocalFrame − The initial local angular inertia frame of the rigid-body to create.
   *                                   These are the eigenvectors of the angular inertia matrix.
   */
  setAdditionalMassProperties(mass, centerOfMass, principalAngularInertia, angularInertiaLocalFrame) {
    this.mass = mass;
    VectorOps.copy(this.centerOfMass, centerOfMass);
    VectorOps.copy(this.principalAngularInertia, principalAngularInertia);
    RotationOps.copy(
      this.angularInertiaLocalFrame,
      angularInertiaLocalFrame
    );
    this.massOnly = false;
    return this;
  }
  /**
   * Allow translation of this rigid-body only along specific axes.
   * @param translationsEnabledX - Are translations along the X axis enabled?
   * @param translationsEnabledY - Are translations along the y axis enabled?
   * @param translationsEnabledZ - Are translations along the Z axis enabled?
   */
  enabledTranslations(translationsEnabledX, translationsEnabledY, translationsEnabledZ) {
    this.translationsEnabledX = translationsEnabledX;
    this.translationsEnabledY = translationsEnabledY;
    this.translationsEnabledZ = translationsEnabledZ;
    return this;
  }
  /**
   * Allow translation of this rigid-body only along specific axes.
   * @param translationsEnabledX - Are translations along the X axis enabled?
   * @param translationsEnabledY - Are translations along the y axis enabled?
   * @param translationsEnabledZ - Are translations along the Z axis enabled?
   * @deprecated use `this.enabledTranslations` with the same arguments instead.
   */
  restrictTranslations(translationsEnabledX, translationsEnabledY, translationsEnabledZ) {
    return this.enabledTranslations(
      translationsEnabledX,
      translationsEnabledY,
      translationsEnabledZ
    );
  }
  /**
   * Locks all translations that would have resulted from forces on
   * the created rigid-body.
   */
  lockTranslations() {
    return this.enabledTranslations(false, false, false);
  }
  /**
   * Allow rotation of this rigid-body only along specific axes.
   * @param rotationsEnabledX - Are rotations along the X axis enabled?
   * @param rotationsEnabledY - Are rotations along the y axis enabled?
   * @param rotationsEnabledZ - Are rotations along the Z axis enabled?
   */
  enabledRotations(rotationsEnabledX, rotationsEnabledY, rotationsEnabledZ) {
    this.rotationsEnabledX = rotationsEnabledX;
    this.rotationsEnabledY = rotationsEnabledY;
    this.rotationsEnabledZ = rotationsEnabledZ;
    return this;
  }
  /**
   * Allow rotation of this rigid-body only along specific axes.
   * @param rotationsEnabledX - Are rotations along the X axis enabled?
   * @param rotationsEnabledY - Are rotations along the y axis enabled?
   * @param rotationsEnabledZ - Are rotations along the Z axis enabled?
   * @deprecated use `this.enabledRotations` with the same arguments instead.
   */
  restrictRotations(rotationsEnabledX, rotationsEnabledY, rotationsEnabledZ) {
    return this.enabledRotations(
      rotationsEnabledX,
      rotationsEnabledY,
      rotationsEnabledZ
    );
  }
  /**
   * Locks all rotations that would have resulted from forces on
   * the created rigid-body.
   */
  lockRotations() {
    return this.restrictRotations(false, false, false);
  }
  // #endif
  /**
   * Sets the linear damping of the rigid-body to create.
   *
   * This will progressively slowdown the translational movement of the rigid-body.
   *
   * @param damping - The angular damping coefficient. Should be >= 0. The higher this
   *                  value is, the stronger the translational slowdown will be.
   */
  setLinearDamping(damping) {
    this.linearDamping = damping;
    return this;
  }
  /**
   * Sets the angular damping of the rigid-body to create.
   *
   * This will progressively slowdown the rotational movement of the rigid-body.
   *
   * @param damping - The angular damping coefficient. Should be >= 0. The higher this
   *                  value is, the stronger the rotational slowdown will be.
   */
  setAngularDamping(damping) {
    this.angularDamping = damping;
    return this;
  }
  /**
   * Sets whether or not the rigid-body to create can sleep.
   *
   * @param can - true if the rigid-body can sleep, false if it can't.
   */
  setCanSleep(can) {
    this.canSleep = can;
    return this;
  }
  /**
   * Sets whether or not the rigid-body is to be created asleep.
   *
   * @param can - true if the rigid-body should be in sleep, default false.
   */
  setSleeping(sleeping) {
    this.sleeping = sleeping;
    return this;
  }
  /**
   * Sets whether Continuous Collision Detection (CCD) is enabled for this rigid-body.
   *
   * @param enabled - true if the rigid-body has CCD enabled.
   */
  setCcdEnabled(enabled) {
    this.ccdEnabled = enabled;
    return this;
  }
  /**
   * Sets the maximum prediction distance Soft Continuous Collision-Detection.
   *
   * When set to 0, soft-CCD is disabled. Soft-CCD helps prevent tunneling especially of
   * slow-but-thin to moderately fast objects. The soft CCD prediction distance indicates how
   * far in the object’s path the CCD algorithm is allowed to inspect. Large values can impact
   * performance badly by increasing the work needed from the broad-phase.
   *
   * It is a generally cheaper variant of regular CCD (that can be enabled with
   * `RigidBodyDesc::setCcdEnabled` since it relies on predictive constraints instead of
   * shape-cast and substeps.
   */
  setSoftCcdPrediction(distance) {
    this.softCcdPrediction = distance;
    return this;
  }
  /**
   * Sets the user-defined object of this rigid-body.
   *
   * @param userData - The user-defined object to set.
   */
  setUserData(data) {
    this.userData = data;
    return this;
  }
};

// gen3d/coarena.ts
var Coarena = class {
  fconv;
  uconv;
  data;
  size;
  constructor() {
    this.fconv = new Float64Array(1);
    this.uconv = new Uint32Array(this.fconv.buffer);
    this.data = new Array();
    this.size = 0;
  }
  set(handle, data) {
    let i = this.index(handle);
    while (this.data.length <= i) {
      this.data.push(null);
    }
    if (this.data[i] == null) this.size += 1;
    this.data[i] = data;
  }
  len() {
    return this.size;
  }
  delete(handle) {
    let i = this.index(handle);
    if (i < this.data.length) {
      if (this.data[i] != null) this.size -= 1;
      this.data[i] = null;
    }
  }
  clear() {
    this.data = new Array();
  }
  get(handle) {
    let i = this.index(handle);
    if (i < this.data.length) {
      return this.data[i];
    } else {
      return null;
    }
  }
  forEach(f) {
    for (const elt of this.data) {
      if (elt != null) f(elt);
    }
  }
  getAll() {
    return this.data.filter((elt) => elt != null);
  }
  index(handle) {
    this.fconv[0] = handle;
    return this.uconv[0];
  }
};

// gen3d/dynamics/rigid_body_set.ts
var RigidBodySet = class {
  raw;
  map;
  /**
   * Release the WASM memory occupied by this rigid-body set.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
    if (!!this.map) {
      this.map.clear();
    }
    this.map = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawRigidBodySet();
    this.map = new Coarena();
    if (raw) {
      raw.forEachRigidBodyHandle((handle) => {
        this.map.set(handle, new RigidBody(raw, null, handle));
      });
    }
  }
  /**
   * Internal method, do not call this explicitly.
   */
  finalizeDeserialization(colliderSet) {
    this.map.forEach((rb) => rb.finalizeDeserialization(colliderSet));
  }
  /**
   * Creates a new rigid-body and return its integer handle.
   *
   * @param desc - The description of the rigid-body to create.
   */
  createRigidBody(colliderSet, desc) {
    let rawTra = VectorOps.intoRaw(desc.translation);
    let rawRot = RotationOps.intoRaw(desc.rotation);
    let rawLv = VectorOps.intoRaw(desc.linvel);
    let rawCom = VectorOps.intoRaw(desc.centerOfMass);
    let rawAv = VectorOps.intoRaw(desc.angvel);
    let rawPrincipalInertia = VectorOps.intoRaw(
      desc.principalAngularInertia
    );
    let rawInertiaFrame = RotationOps.intoRaw(
      desc.angularInertiaLocalFrame
    );
    let handle = this.raw.createRigidBody(
      desc.enabled,
      rawTra,
      rawRot,
      desc.gravityScale,
      desc.mass,
      desc.massOnly,
      rawCom,
      rawLv,
      // #if DIM3
      rawAv,
      rawPrincipalInertia,
      rawInertiaFrame,
      desc.translationsEnabledX,
      desc.translationsEnabledY,
      desc.translationsEnabledZ,
      desc.rotationsEnabledX,
      desc.rotationsEnabledY,
      desc.rotationsEnabledZ,
      // #endif
      desc.linearDamping,
      desc.angularDamping,
      desc.status,
      desc.canSleep,
      desc.sleeping,
      desc.softCcdPrediction,
      desc.ccdEnabled,
      desc.dominanceGroup,
      desc.additionalSolverIterations
    );
    rawTra.free();
    rawRot.free();
    rawLv.free();
    rawCom.free();
    rawAv.free();
    rawPrincipalInertia.free();
    rawInertiaFrame.free();
    const body = new RigidBody(this.raw, colliderSet, handle);
    body.userData = desc.userData;
    this.map.set(handle, body);
    return body;
  }
  /**
   * Removes a rigid-body from this set.
   *
   * This will also remove all the colliders and joints attached to the rigid-body.
   *
   * @param handle - The integer handle of the rigid-body to remove.
   * @param colliders - The set of colliders that may contain colliders attached to the removed rigid-body.
   * @param impulseJoints - The set of impulse joints that may contain joints attached to the removed rigid-body.
   * @param multibodyJoints - The set of multibody joints that may contain joints attached to the removed rigid-body.
   */
  remove(handle, islands, colliders, impulseJoints, multibodyJoints) {
    for (let i = 0; i < this.raw.rbNumColliders(handle); i += 1) {
      colliders.unmap(this.raw.rbCollider(handle, i));
    }
    impulseJoints.forEachJointHandleAttachedToRigidBody(
      handle,
      (handle2) => impulseJoints.unmap(handle2)
    );
    multibodyJoints.forEachJointHandleAttachedToRigidBody(
      handle,
      (handle2) => multibodyJoints.unmap(handle2)
    );
    this.raw.remove(
      handle,
      islands.raw,
      colliders.raw,
      impulseJoints.raw,
      multibodyJoints.raw
    );
    this.map.delete(handle);
  }
  /**
   * The number of rigid-bodies on this set.
   */
  len() {
    return this.map.len();
  }
  /**
   * Does this set contain a rigid-body with the given handle?
   *
   * @param handle - The rigid-body handle to check.
   */
  contains(handle) {
    return this.get(handle) != null;
  }
  /**
   * Gets the rigid-body with the given handle.
   *
   * @param handle - The handle of the rigid-body to retrieve.
   */
  get(handle) {
    return this.map.get(handle);
  }
  /**
   * Applies the given closure to each rigid-body contained by this set.
   *
   * @param f - The closure to apply.
   */
  forEach(f) {
    this.map.forEach(f);
  }
  /**
   * Applies the given closure to each active rigid-bodies contained by this set.
   *
   * A rigid-body is active if it is not sleeping, i.e., if it moved recently.
   *
   * @param f - The closure to apply.
   */
  forEachActiveRigidBody(islands, f) {
    islands.forEachActiveRigidBodyHandle((handle) => {
      f(this.get(handle));
    });
  }
  /**
   * Gets all rigid-bodies in the list.
   *
   * @returns rigid-bodies list.
   */
  getAll() {
    return this.map.getAll();
  }
};

// gen3d/dynamics/integration_parameters.ts
var IntegrationParameters = class {
  raw;
  constructor(raw) {
    this.raw = raw || new RawIntegrationParameters();
  }
  /**
   * Free the WASM memory used by these integration parameters.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  /**
   * The timestep length (default: `1.0 / 60.0`)
   */
  get dt() {
    return this.raw.dt;
  }
  /**
   * The Error Reduction Parameter in `[0, 1]` is the proportion of
   * the positional error to be corrected at each time step (default: `0.2`).
   */
  get contact_erp() {
    return this.raw.contact_erp;
  }
  get lengthUnit() {
    return this.raw.lengthUnit;
  }
  /**
   * Normalized amount of penetration the engine won’t attempt to correct (default: `0.001m`).
   *
   * This threshold considered by the physics engine is this value multiplied by the `lengthUnit`.
   */
  get normalizedAllowedLinearError() {
    return this.raw.normalizedAllowedLinearError;
  }
  /**
   * The maximal normalized distance separating two objects that will generate predictive contacts (default: `0.002`).
   *
   * This threshold considered by the physics engine is this value multiplied by the `lengthUnit`.
   */
  get normalizedPredictionDistance() {
    return this.raw.normalizedPredictionDistance;
  }
  /**
   * The number of solver iterations run by the constraints solver for calculating forces (default: `4`).
   */
  get numSolverIterations() {
    return this.raw.numSolverIterations;
  }
  /**
   * Number of internal Project Gauss Seidel (PGS) iterations run at each solver iteration (default: `1`).
   */
  get numInternalPgsIterations() {
    return this.raw.numInternalPgsIterations;
  }
  /**
   * Maximum number of substeps performed by the  solver (default: `1`).
   */
  get maxCcdSubsteps() {
    return this.raw.maxCcdSubsteps;
  }
  set dt(value) {
    this.raw.dt = value;
  }
  set contact_natural_frequency(value) {
    this.raw.contact_natural_frequency = value;
  }
  set lengthUnit(value) {
    this.raw.lengthUnit = value;
  }
  set normalizedAllowedLinearError(value) {
    this.raw.normalizedAllowedLinearError = value;
  }
  set normalizedPredictionDistance(value) {
    this.raw.normalizedPredictionDistance = value;
  }
  /**
   * Sets the number of solver iterations run by the constraints solver for calculating forces (default: `4`).
   */
  set numSolverIterations(value) {
    this.raw.numSolverIterations = value;
  }
  /**
   * Sets the number of internal Project Gauss Seidel (PGS) iterations run at each solver iteration (default: `1`).
   */
  set numInternalPgsIterations(value) {
    this.raw.numInternalPgsIterations = value;
  }
  set maxCcdSubsteps(value) {
    this.raw.maxCcdSubsteps = value;
  }
};

// gen3d/dynamics/impulse_joint.ts
var JointType = /* @__PURE__ */ ((JointType3) => {
  JointType3[JointType3["Revolute"] = 0] = "Revolute";
  JointType3[JointType3["Fixed"] = 1] = "Fixed";
  JointType3[JointType3["Prismatic"] = 2] = "Prismatic";
  JointType3[JointType3["Rope"] = 3] = "Rope";
  JointType3[JointType3["Spring"] = 4] = "Spring";
  JointType3[JointType3["Spherical"] = 5] = "Spherical";
  JointType3[JointType3["Generic"] = 6] = "Generic";
  return JointType3;
})(JointType || {});
var MotorModel = /* @__PURE__ */ ((MotorModel2) => {
  MotorModel2[MotorModel2["AccelerationBased"] = 0] = "AccelerationBased";
  MotorModel2[MotorModel2["ForceBased"] = 1] = "ForceBased";
  return MotorModel2;
})(MotorModel || {});
var JointAxis = /* @__PURE__ */ ((JointAxis2) => {
  JointAxis2[JointAxis2["LinX"] = 0] = "LinX";
  JointAxis2[JointAxis2["LinY"] = 1] = "LinY";
  JointAxis2[JointAxis2["LinZ"] = 2] = "LinZ";
  JointAxis2[JointAxis2["AngX"] = 3] = "AngX";
  JointAxis2[JointAxis2["AngY"] = 4] = "AngY";
  JointAxis2[JointAxis2["AngZ"] = 5] = "AngZ";
  return JointAxis2;
})(JointAxis || {});
var JointAxesMask = /* @__PURE__ */ ((JointAxesMask2) => {
  JointAxesMask2[JointAxesMask2["LinX"] = 1] = "LinX";
  JointAxesMask2[JointAxesMask2["LinY"] = 2] = "LinY";
  JointAxesMask2[JointAxesMask2["LinZ"] = 4] = "LinZ";
  JointAxesMask2[JointAxesMask2["AngX"] = 8] = "AngX";
  JointAxesMask2[JointAxesMask2["AngY"] = 16] = "AngY";
  JointAxesMask2[JointAxesMask2["AngZ"] = 32] = "AngZ";
  return JointAxesMask2;
})(JointAxesMask || {});
var ImpulseJoint = class _ImpulseJoint {
  rawSet;
  // The ImpulseJoint won't need to free this.
  bodySet;
  // The ImpulseJoint won’t need to free this.
  handle;
  constructor(rawSet, bodySet, handle) {
    this.rawSet = rawSet;
    this.bodySet = bodySet;
    this.handle = handle;
  }
  static newTyped(rawSet, bodySet, handle) {
    switch (rawSet.jointType(handle)) {
      case RawJointType.Revolute:
        return new RevoluteImpulseJoint(rawSet, bodySet, handle);
      case RawJointType.Prismatic:
        return new PrismaticImpulseJoint(rawSet, bodySet, handle);
      case RawJointType.Fixed:
        return new FixedImpulseJoint(rawSet, bodySet, handle);
      case RawJointType.Spring:
        return new SpringImpulseJoint(rawSet, bodySet, handle);
      case RawJointType.Rope:
        return new RopeImpulseJoint(rawSet, bodySet, handle);
      // #if DIM3
      case RawJointType.Spherical:
        return new SphericalImpulseJoint(rawSet, bodySet, handle);
      case RawJointType.Generic:
        return new GenericImpulseJoint(rawSet, bodySet, handle);
      // #endif
      default:
        return new _ImpulseJoint(rawSet, bodySet, handle);
    }
  }
  /** @internal */
  finalizeDeserialization(bodySet) {
    this.bodySet = bodySet;
  }
  /**
   * Checks if this joint is still valid (i.e. that it has
   * not been deleted from the joint set yet).
   */
  isValid() {
    return this.rawSet.contains(this.handle);
  }
  /**
   * The first rigid-body this joint it attached to.
   */
  body1() {
    return this.bodySet.get(this.rawSet.jointBodyHandle1(this.handle));
  }
  /**
   * The second rigid-body this joint is attached to.
   */
  body2() {
    return this.bodySet.get(this.rawSet.jointBodyHandle2(this.handle));
  }
  /**
   * The type of this joint given as a string.
   */
  type() {
    return this.rawSet.jointType(this.handle);
  }
  // #if DIM3
  /**
   * The rotation quaternion that aligns this joint's first local axis to the `x` axis.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  frameX1(target) {
    this.rawSet.jointFrameX1(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The rotation matrix that aligns this joint's second local axis to the `x` axis.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  frameX2(target) {
    this.rawSet.jointFrameX2(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  /**
   * The position of the first anchor of this joint.
   *
   * The first anchor gives the position of the application point on the
   * local frame of the first rigid-body it is attached to.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  anchor1(target) {
    this.rawSet.jointAnchor1(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The position of the second anchor of this joint.
   *
   * The second anchor gives the position of the application point on the
   * local frame of the second rigid-body it is attached to.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  anchor2(target) {
    this.rawSet.jointAnchor2(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * Sets the position of the first anchor of this joint.
   *
   * The first anchor gives the position of the application point on the
   * local frame of the first rigid-body it is attached to.
   */
  setAnchor1(newPos) {
    const rawPoint = VectorOps.intoRaw(newPos);
    this.rawSet.jointSetAnchor1(this.handle, rawPoint);
    rawPoint.free();
  }
  /**
   * Sets the position of the second anchor of this joint.
   *
   * The second anchor gives the position of the application point on the
   * local frame of the second rigid-body it is attached to.
   */
  setAnchor2(newPos) {
    const rawPoint = VectorOps.intoRaw(newPos);
    this.rawSet.jointSetAnchor2(this.handle, rawPoint);
    rawPoint.free();
  }
  // #if DIM3
  /**
   * Sets the rotation quaternion that aligns this joint's first local axis to the `x` axis.
   */
  setFrameX1(rot) {
    const rawRot = RotationOps.intoRaw(rot);
    this.rawSet.jointSetFrameX1(this.handle, rawRot);
    rawRot.free();
  }
  /**
   * Sets the rotation quaternion that aligns this joint's second local axis to the `x` axis.
   */
  setFrameX2(rot) {
    const rawRot = RotationOps.intoRaw(rot);
    this.rawSet.jointSetFrameX2(this.handle, rawRot);
    rawRot.free();
  }
  /**
   * Sets the full local frame (anchor position and rotation) for the first rigid-body attachment.
   */
  setLocalFrame1(anchor, rot) {
    const rawAnchor = VectorOps.intoRaw(anchor);
    const rawRot = RotationOps.intoRaw(rot);
    this.rawSet.jointSetLocalFrame1(this.handle, rawAnchor, rawRot);
    rawAnchor.free();
    rawRot.free();
  }
  /**
   * Sets the full local frame (anchor position and rotation) for the second rigid-body attachment.
   */
  setLocalFrame2(anchor, rot) {
    const rawAnchor = VectorOps.intoRaw(anchor);
    const rawRot = RotationOps.intoRaw(rot);
    this.rawSet.jointSetLocalFrame2(this.handle, rawAnchor, rawRot);
    rawAnchor.free();
    rawRot.free();
  }
  // #endif
  /**
   * Controls whether contacts are computed between colliders attached
   * to the rigid-bodies linked by this joint.
   */
  setContactsEnabled(enabled) {
    this.rawSet.jointSetContactsEnabled(this.handle, enabled);
  }
  /**
   * Indicates if contacts are enabled between colliders attached
   * to the rigid-bodies linked by this joint.
   */
  contactsEnabled() {
    return this.rawSet.jointContactsEnabled(this.handle);
  }
};
var UnitImpulseJoint = class extends ImpulseJoint {
  /**
   * Are the limits enabled for this joint?
   */
  limitsEnabled() {
    return this.rawSet.jointLimitsEnabled(this.handle, this.rawAxis());
  }
  /**
   * The min limit of this joint.
   */
  limitsMin() {
    return this.rawSet.jointLimitsMin(this.handle, this.rawAxis());
  }
  /**
   * The max limit of this joint.
   */
  limitsMax() {
    return this.rawSet.jointLimitsMax(this.handle, this.rawAxis());
  }
  /**
   * Sets the limits of this joint.
   *
   * @param min - The minimum bound of this joint’s free coordinate.
   * @param max - The maximum bound of this joint’s free coordinate.
   */
  setLimits(min, max) {
    this.rawSet.jointSetLimits(this.handle, this.rawAxis(), min, max);
  }
  configureMotorModel(model) {
    this.rawSet.jointConfigureMotorModel(
      this.handle,
      this.rawAxis(),
      model
    );
  }
  setMotorMaxForce(maxForce) {
    this.rawSet.jointSetMotorMaxForce(
      this.handle,
      this.rawAxis(),
      maxForce
    );
  }
  /**
   * BaseHalf (0004): the armature of the joint's degree of freedom, the inertia of a rotor geared to it as the degree of
   * freedom sees it: it resists the change of the degree of freedom's speed, solved with the joint's rows.
   * @param armature - kg along a slide, kg·m² about a hinge, in the world's units; 0 for none.
   */
  setArmature(armature) {
    this.rawSet.jointSetArmature(this.handle, this.rawAxis(), armature);
  }
  /**
   * BaseHalf (0004): the force or torque a motor gives the rotor of the joint's armature, in the world's units: it turns
   * the rotor, and through the armature's row the joint's degree of freedom, the joint's bodies taking the reaction. It
   * acts where the degree of freedom has an armature, until it is set again.
   * @param torque - the force along a slide, or the torque about a hinge; 0 for none.
   */
  setArmatureTorque(torque) {
    this.rawSet.jointSetArmatureTorque(this.handle, this.rawAxis(), torque);
  }
  /**
   * BaseHalf (0004): the Coulomb friction of the joint's degree of freedom: it holds it still, or slows it, with as much
   * as is needed, up to this much, solved with the joint's rows.
   * @param friction - the most force along a slide, or torque about a hinge; 0 for none.
   */
  setFriction(friction) {
    this.rawSet.jointSetFriction(this.handle, this.rawAxis(), friction);
  }
  /**
   * BaseHalf (0017): the impulse the end of the joint's degree of freedom gave it in the last substep of the last step,
   * in the world's units: more than 0 at its upper end, less than 0 at its lower, and 0 where neither end holds it.
   */
  limitImpulse() {
    return this.rawSet.jointLimitImpulse(this.handle, this.rawAxis());
  }
  /**
   * BaseHalf (0018): the impulse the motor of the joint's degree of freedom gave it in the last substep of the last step,
   * in the world's units.
   */
  motorImpulse() {
    return this.rawSet.jointMotorImpulse(this.handle, this.rawAxis());
  }
  /**
   * BaseHalf (0018): the impulse the friction of the joint's degree of freedom gave it in the last substep of the last
   * step, in the world's units.
   */
  frictionImpulse() {
    return this.rawSet.jointFrictionImpulse(this.handle, this.rawAxis());
  }
  configureMotorVelocity(targetVel, factor) {
    this.rawSet.jointConfigureMotorVelocity(
      this.handle,
      this.rawAxis(),
      targetVel,
      factor
    );
  }
  configureMotorPosition(targetPos, stiffness, damping) {
    this.rawSet.jointConfigureMotorPosition(
      this.handle,
      this.rawAxis(),
      targetPos,
      stiffness,
      damping
    );
  }
  configureMotor(targetPos, targetVel, stiffness, damping) {
    this.rawSet.jointConfigureMotor(
      this.handle,
      this.rawAxis(),
      targetPos,
      targetVel,
      stiffness,
      damping
    );
  }
};
var FixedImpulseJoint = class extends ImpulseJoint {
};
var RopeImpulseJoint = class extends ImpulseJoint {
};
var SpringImpulseJoint = class extends ImpulseJoint {
};
var PrismaticImpulseJoint = class extends UnitImpulseJoint {
  rawAxis() {
    return RawJointAxis.LinX;
  }
};
var RevoluteImpulseJoint = class extends UnitImpulseJoint {
  rawAxis() {
    return RawJointAxis.AngX;
  }
};
var GenericImpulseJoint = class extends ImpulseJoint {
};
var SphericalImpulseJoint = class extends ImpulseJoint {
  /**
   * Sets the motor model of one of this joint's angular axes.
   *
   * @param axis - The angular axis (`JointAxis.AngX/AngY/AngZ`) to configure.
   * @param model - The motor model to apply to that axis.
   */
  configureMotorModel(axis, model) {
    this.rawSet.jointConfigureMotorModel(
      this.handle,
      axis,
      model
    );
  }
  /**
   * Sets the maximum force/torque the motor of the given angular axis can deliver.
   *
   * @param axis - The angular axis (`JointAxis.AngX/AngY/AngZ`) to configure.
   * @param maxForce - The maximum torque the axis motor can deliver.
   */
  setMotorMaxForce(axis, maxForce) {
    this.rawSet.jointSetMotorMaxForce(
      this.handle,
      axis,
      maxForce
    );
  }
  /**
   * Makes the motor of the given angular axis target a specific angular velocity.
   *
   * @param axis - The angular axis (`JointAxis.AngX/AngY/AngZ`) to configure.
   * @param targetVel - The target angular velocity along the axis, in radians per second.
   * @param factor - The strength used to reach the target velocity (a damping coefficient).
   */
  configureMotorVelocity(axis, targetVel, factor) {
    this.rawSet.jointConfigureMotorVelocity(
      this.handle,
      axis,
      targetVel,
      factor
    );
  }
  /**
   * Makes the motor of the given angular axis target a specific angle.
   *
   * @param axis - The angular axis (`JointAxis.AngX/AngY/AngZ`) to configure.
   * @param targetPos - The target angle along the axis, in radians.
   * @param stiffness - The spring-like stiffness used to reach the target angle.
   * @param damping - The damping applied to the axis' angular velocity.
   */
  configureMotorPosition(axis, targetPos, stiffness, damping) {
    this.rawSet.jointConfigureMotorPosition(
      this.handle,
      axis,
      targetPos,
      stiffness,
      damping
    );
  }
  /**
   * Configures the motor of the given angular axis with both an angle and an
   * angular-velocity target.
   *
   * @param axis - The angular axis (`JointAxis.AngX/AngY/AngZ`) to configure.
   * @param targetPos - The target angle along the axis, in radians.
   * @param targetVel - The target angular velocity along the axis, in radians per second.
   * @param stiffness - The spring-like stiffness used to reach the target angle.
   * @param damping - The damping applied to the axis' angular velocity.
   */
  configureMotor(axis, targetPos, targetVel, stiffness, damping) {
    this.rawSet.jointConfigureMotor(
      this.handle,
      axis,
      targetPos,
      targetVel,
      stiffness,
      damping
    );
  }
};
var JointData = class _JointData {
  anchor1;
  anchor2;
  axis;
  // #if DIM3
  axis1;
  axis2;
  // #endif
  frame1;
  frame2;
  jointType;
  limitsEnabled;
  limits;
  axesMask;
  stiffness;
  damping;
  length;
  constructor() {
  }
  /**
   * Creates a new joint descriptor that builds a Fixed joint.
   *
   * A fixed joint removes all the degrees of freedom between the affected bodies, ensuring their
   * anchor and local frames coincide in world-space.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param frame1 - The reference orientation of the joint wrt. the first rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param frame2 - The reference orientation of the joint wrt. the second rigid-body.
   */
  static fixed(anchor1, frame1, anchor2, frame2) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.frame1 = frame1;
    res.frame2 = frame2;
    res.jointType = 1 /* Fixed */;
    return res;
  }
  static spring(rest_length, stiffness, damping, anchor1, anchor2) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.length = rest_length;
    res.stiffness = stiffness;
    res.damping = damping;
    res.jointType = 4 /* Spring */;
    return res;
  }
  static rope(length, anchor1, anchor2) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.length = length;
    res.jointType = 3 /* Rope */;
    return res;
  }
  // #if DIM3
  /**
   * Create a new joint descriptor that builds generic joints.
   *
   * A generic joint allows customizing its degrees of freedom
   * by supplying a mask of the joint axes that should remain locked.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param axis - The X axis of the joint, expressed in the local-space of the rigid-bodies it is attached to.
   * @param axesMask - Mask representing the locked axes of the joint. You can use logical OR to select these from
   *                   the JointAxesMask enum. For example, passing (JointAxesMask.AngX || JointAxesMask.AngY) will
   *                   create a joint locked in the X and Y rotational axes.
   */
  static generic(anchor1, anchor2, axis, axesMask) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.axis = axis;
    res.axesMask = axesMask;
    res.jointType = 6 /* Generic */;
    return res;
  }
  /**
   * Create a new joint descriptor that builds spherical joints.
   *
   * A spherical joint allows three relative rotational degrees of freedom
   * by preventing any relative translation between the anchors of the
   * two attached rigid-bodies.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   */
  static spherical(anchor1, anchor2) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.jointType = 5 /* Spherical */;
    return res;
  }
  /**
   * Creates a new joint descriptor that builds a Prismatic joint.
   *
   * A prismatic joint removes all the degrees of freedom between the
   * affected bodies, except for the translation along one axis.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param axis - Axis of the joint, expressed in the local-space of the rigid-bodies it is attached to.
   */
  static prismatic(anchor1, anchor2, axis) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.axis = axis;
    res.jointType = 2 /* Prismatic */;
    return res;
  }
  /**
   * Create a new joint descriptor that builds Revolute joints.
   *
   * A revolute joint removes all degrees of freedom between the affected
   * bodies except for the rotation along one axis.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param axis - Axis of the joint, expressed in the local-space of the rigid-bodies it is attached to.
   */
  static revolute(anchor1, anchor2, axis) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.axis = axis;
    res.jointType = 0 /* Revolute */;
    return res;
  }
  /**
   * Create a new joint descriptor that builds Revolute joints with independent
   * local axes for each attached rigid-body.
   *
   * This is useful when the same world-space hinge axis is represented by
   * different local axes on the two bodies.
   *
   * @param anchor1 - Point where the joint is attached on the first rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param anchor2 - Point where the joint is attached on the second rigid-body affected by this joint. Expressed in the
   *                  local-space of the rigid-body.
   * @param axis1 - Axis of the joint, expressed in the local-space of the first rigid-body.
   * @param axis2 - Axis of the joint, expressed in the local-space of the second rigid-body.
   */
  static revoluteWithAxes(anchor1, anchor2, axis1, axis2) {
    let res = new _JointData();
    res.anchor1 = anchor1;
    res.anchor2 = anchor2;
    res.axis = axis1;
    res.axis1 = axis1;
    res.axis2 = axis2;
    res.jointType = 0 /* Revolute */;
    return res;
  }
  // #endif
  intoRaw() {
    let rawA1 = VectorOps.intoRaw(this.anchor1);
    let rawA2 = VectorOps.intoRaw(this.anchor2);
    let rawAx;
    let result;
    let limitsEnabled = false;
    let limitsMin = 0;
    let limitsMax = 0;
    switch (this.jointType) {
      case 1 /* Fixed */:
        let rawFra1 = RotationOps.intoRaw(this.frame1);
        let rawFra2 = RotationOps.intoRaw(this.frame2);
        result = RawGenericJoint.fixed(rawA1, rawFra1, rawA2, rawFra2);
        rawFra1.free();
        rawFra2.free();
        break;
      case 4 /* Spring */:
        result = RawGenericJoint.spring(
          this.length,
          this.stiffness,
          this.damping,
          rawA1,
          rawA2
        );
        break;
      case 3 /* Rope */:
        result = RawGenericJoint.rope(this.length, rawA1, rawA2);
        break;
      case 2 /* Prismatic */:
        rawAx = VectorOps.intoRaw(this.axis);
        if (!!this.limitsEnabled) {
          limitsEnabled = true;
          limitsMin = this.limits[0];
          limitsMax = this.limits[1];
        }
        result = RawGenericJoint.prismatic(
          rawA1,
          rawA2,
          rawAx,
          limitsEnabled,
          limitsMin,
          limitsMax
        );
        rawAx.free();
        break;
      // #if DIM3
      case 6 /* Generic */:
        rawAx = VectorOps.intoRaw(this.axis);
        let rawAxesMask = this.axesMask;
        result = RawGenericJoint.generic(
          rawA1,
          rawA2,
          rawAx,
          rawAxesMask
        );
        break;
      case 5 /* Spherical */:
        result = RawGenericJoint.spherical(rawA1, rawA2);
        break;
      case 0 /* Revolute */:
        if (!!this.axis1 && !!this.axis2) {
          let rawAx1 = VectorOps.intoRaw(this.axis1);
          let rawAx2 = VectorOps.intoRaw(this.axis2);
          result = RawGenericJoint.revoluteWithAxes(
            rawA1,
            rawA2,
            rawAx1,
            rawAx2
          );
          rawAx1.free();
          rawAx2.free();
        } else {
          rawAx = VectorOps.intoRaw(this.axis);
          result = RawGenericJoint.revolute(rawA1, rawA2, rawAx);
          rawAx.free();
        }
        break;
    }
    rawA1.free();
    rawA2.free();
    return result;
  }
};

// gen3d/dynamics/impulse_joint_set.ts
var ImpulseJointSet = class {
  raw;
  map;
  /**
   * Release the WASM memory occupied by this joint set.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
    if (!!this.map) {
      this.map.clear();
    }
    this.map = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawImpulseJointSet();
    this.map = new Coarena();
    if (raw) {
      raw.forEachJointHandle((handle) => {
        this.map.set(handle, ImpulseJoint.newTyped(raw, null, handle));
      });
    }
  }
  /** @internal */
  finalizeDeserialization(bodies) {
    this.map.forEach((joint) => joint.finalizeDeserialization(bodies));
  }
  /**
   * Creates a new joint and return its integer handle.
   *
   * @param bodies - The set of rigid-bodies containing the bodies the joint is attached to.
   * @param desc - The joint's parameters.
   * @param parent1 - The handle of the first rigid-body this joint is attached to.
   * @param parent2 - The handle of the second rigid-body this joint is attached to.
   * @param wakeUp - Should the attached rigid-bodies be awakened?
   */
  createJoint(bodies, desc, parent1, parent2, wakeUp) {
    const rawParams = desc.intoRaw();
    const handle = this.raw.createJoint(
      rawParams,
      parent1,
      parent2,
      wakeUp
    );
    rawParams.free();
    let joint = ImpulseJoint.newTyped(this.raw, bodies, handle);
    this.map.set(handle, joint);
    return joint;
  }
  /**
   * Remove a joint from this set.
   *
   * @param handle - The integer handle of the joint.
   * @param wakeUp - If `true`, the rigid-bodies attached by the removed joint will be woken-up automatically.
   */
  remove(handle, wakeUp) {
    this.raw.remove(handle, wakeUp);
    this.unmap(handle);
  }
  /**
   * Calls the given closure with the integer handle of each impulse joint attached to this rigid-body.
   *
   * @param f - The closure called with the integer handle of each impulse joint attached to the rigid-body.
   */
  forEachJointHandleAttachedToRigidBody(handle, f) {
    this.raw.forEachJointAttachedToRigidBody(handle, f);
  }
  /**
   * Internal function, do not call directly.
   * @param handle
   */
  unmap(handle) {
    this.map.delete(handle);
  }
  /**
   * The number of joints on this set.
   */
  len() {
    return this.map.len();
  }
  /**
   * Does this set contain a joint with the given handle?
   *
   * @param handle - The joint handle to check.
   */
  contains(handle) {
    return this.get(handle) != null;
  }
  /**
   * Gets the joint with the given handle.
   *
   * Returns `null` if no joint with the specified handle exists.
   *
   * @param handle - The integer handle of the joint to retrieve.
   */
  get(handle) {
    return this.map.get(handle);
  }
  /**
   * Applies the given closure to each joint contained by this set.
   *
   * @param f - The closure to apply.
   */
  forEach(f) {
    this.map.forEach(f);
  }
  /**
   * Gets all joints in the list.
   *
   * @returns joint list.
   */
  getAll() {
    return this.map.getAll();
  }
};

// gen3d/dynamics/multibody_joint.ts
var MultibodyJoint = class _MultibodyJoint {
  rawSet;
  // The MultibodyJoint won't need to free this.
  handle;
  constructor(rawSet, handle) {
    this.rawSet = rawSet;
    this.handle = handle;
  }
  static newTyped(rawSet, handle) {
    switch (rawSet.jointType(handle)) {
      case RawJointType.Revolute:
        return new RevoluteMultibodyJoint(rawSet, handle);
      case RawJointType.Prismatic:
        return new PrismaticMultibodyJoint(rawSet, handle);
      case RawJointType.Fixed:
        return new FixedMultibodyJoint(rawSet, handle);
      // #if DIM3
      case RawJointType.Spherical:
        return new SphericalMultibodyJoint(rawSet, handle);
      // #endif
      default:
        return new _MultibodyJoint(rawSet, handle);
    }
  }
  /**
   * Checks if this joint is still valid (i.e. that it has
   * not been deleted from the joint set yet).
   */
  isValid() {
    return this.rawSet.contains(this.handle);
  }
  // /**
  //  * The unique integer identifier of the first rigid-body this joint it attached to.
  //  */
  // public bodyHandle1(): RigidBodyHandle {
  //     return this.rawSet.jointBodyHandle1(this.handle);
  // }
  //
  // /**
  //  * The unique integer identifier of the second rigid-body this joint is attached to.
  //  */
  // public bodyHandle2(): RigidBodyHandle {
  //     return this.rawSet.jointBodyHandle2(this.handle);
  // }
  //
  // /**
  //  * The type of this joint given as a string.
  //  */
  // public type(): JointType {
  //     return this.rawSet.jointType(this.handle);
  // }
  //
  // // #if DIM3
  // /**
  //  * The rotation quaternion that aligns this joint's first local axis to the `x` axis.
  //  */
  // public frameX1(): Rotation {
  //     return RotationOps.fromRaw(this.rawSet.jointFrameX1(this.handle));
  // }
  //
  // // #endif
  //
  // // #if DIM3
  // /**
  //  * The rotation matrix that aligns this joint's second local axis to the `x` axis.
  //  */
  // public frameX2(): Rotation {
  //     return RotationOps.fromRaw(this.rawSet.jointFrameX2(this.handle));
  // }
  //
  // // #endif
  //
  // /**
  //  * The position of the first anchor of this joint.
  //  *
  //  * The first anchor gives the position of the points application point on the
  //  * local frame of the first rigid-body it is attached to.
  //  */
  // public anchor1(): Vector {
  //     return VectorOps.fromRaw(this.rawSet.jointAnchor1(this.handle));
  // }
  //
  // /**
  //  * The position of the second anchor of this joint.
  //  *
  //  * The second anchor gives the position of the points application point on the
  //  * local frame of the second rigid-body it is attached to.
  //  */
  // public anchor2(): Vector {
  //     return VectorOps.fromRaw(this.rawSet.jointAnchor2(this.handle));
  // }
  /**
   * Controls whether contacts are computed between colliders attached
   * to the rigid-bodies linked by this joint.
   */
  setContactsEnabled(enabled) {
    this.rawSet.jointSetContactsEnabled(this.handle, enabled);
  }
  /**
   * Indicates if contacts are enabled between colliders attached
   * to the rigid-bodies linked by this joint.
   */
  contactsEnabled() {
    return this.rawSet.jointContactsEnabled(this.handle);
  }
  /**
   * The damping of this joint's free coordinates: a force, or a torque, against each one's speed.
   */
  damping() {
    return this.rawSet.jointDamping(this.handle);
  }
  /**
   * Sets the damping of each of this joint's free coordinates. A joint has none until it is set.
   *
   * @param damping - The force, or the torque, a unit of speed of each free coordinate meets.
   */
  setDamping(damping) {
    this.rawSet.jointSetDamping(this.handle, damping);
  }
};
var UnitMultibodyJoint = class extends MultibodyJoint {
  /**
   * Are the limits enabled for this joint?
   */
  limitsEnabled() {
    return this.rawSet.jointLimitsEnabled(this.handle, this.rawAxis());
  }
  /**
   * The min limit of this joint.
   */
  limitsMin() {
    return this.rawSet.jointLimitsMin(this.handle, this.rawAxis());
  }
  /**
   * The max limit of this joint.
   */
  limitsMax() {
    return this.rawSet.jointLimitsMax(this.handle, this.rawAxis());
  }
  /**
   * Sets the limits of this joint.
   *
   * @param min - The minimum bound of this joint's free coordinate.
   * @param max - The maximum bound of this joint's free coordinate.
   */
  setLimits(min, max) {
    this.rawSet.jointSetLimits(this.handle, this.rawAxis(), min, max);
  }
  configureMotorModel(model) {
    this.rawSet.jointConfigureMotorModel(
      this.handle,
      this.rawAxis(),
      model
    );
  }
  setMotorMaxForce(maxForce) {
    this.rawSet.jointSetMotorMaxForce(
      this.handle,
      this.rawAxis(),
      maxForce
    );
  }
  configureMotorVelocity(targetVel, factor) {
    this.rawSet.jointConfigureMotorVelocity(
      this.handle,
      this.rawAxis(),
      targetVel,
      factor
    );
  }
  configureMotorPosition(targetPos, stiffness, damping) {
    this.rawSet.jointConfigureMotorPosition(
      this.handle,
      this.rawAxis(),
      targetPos,
      stiffness,
      damping
    );
  }
  configureMotor(targetPos, targetVel, stiffness, damping) {
    this.rawSet.jointConfigureMotor(
      this.handle,
      this.rawAxis(),
      targetPos,
      targetVel,
      stiffness,
      damping
    );
  }
};
var FixedMultibodyJoint = class extends MultibodyJoint {
};
var PrismaticMultibodyJoint = class extends UnitMultibodyJoint {
  rawAxis() {
    return RawJointAxis.LinX;
  }
};
var RevoluteMultibodyJoint = class extends UnitMultibodyJoint {
  rawAxis() {
    return RawJointAxis.AngX;
  }
};
var SphericalMultibodyJoint = class extends MultibodyJoint {
  /* Unsupported by this alpha release.
      public configureMotorModel(model: MotorModel) {
          this.rawSet.jointConfigureMotorModel(this.handle, model);
      }
  
      public configureMotorVelocity(targetVel: Vector, factor: number) {
          this.rawSet.jointConfigureBallMotorVelocity(this.handle, targetVel.x, targetVel.y, targetVel.z, factor);
      }
  
      public configureMotorPosition(targetPos: Quaternion, stiffness: number, damping: number) {
          this.rawSet.jointConfigureBallMotorPosition(this.handle, targetPos.w, targetPos.x, targetPos.y, targetPos.z, stiffness, damping);
      }
  
      public configureMotor(targetPos: Quaternion, targetVel: Vector, stiffness: number, damping: number) {
          this.rawSet.jointConfigureBallMotor(this.handle,
              targetPos.w, targetPos.x, targetPos.y, targetPos.z,
              targetVel.x, targetVel.y, targetVel.z,
              stiffness, damping);
      }
       */
};

// gen3d/dynamics/multibody_joint_set.ts
var MultibodyJointSet = class {
  raw;
  map;
  /**
   * Release the WASM memory occupied by this joint set.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
    if (!!this.map) {
      this.map.clear();
    }
    this.map = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawMultibodyJointSet();
    this.map = new Coarena();
    if (raw) {
      raw.forEachJointHandle((handle) => {
        this.map.set(handle, MultibodyJoint.newTyped(this.raw, handle));
      });
    }
  }
  /**
   * Creates a new joint and return its integer handle.
   *
   * @param desc - The joint's parameters.
   * @param parent1 - The handle of the first rigid-body this joint is attached to.
   * @param parent2 - The handle of the second rigid-body this joint is attached to.
   * @param wakeUp - Should the attached rigid-bodies be awakened?
   */
  createJoint(desc, parent1, parent2, wakeUp) {
    const rawParams = desc.intoRaw();
    const handle = this.raw.createJoint(
      rawParams,
      parent1,
      parent2,
      wakeUp
    );
    rawParams.free();
    let joint = MultibodyJoint.newTyped(this.raw, handle);
    this.map.set(handle, joint);
    return joint;
  }
  /**
   * Remove a joint from this set.
   *
   * @param handle - The integer handle of the joint.
   * @param wake_up - If `true`, the rigid-bodies attached by the removed joint will be woken-up automatically.
   */
  remove(handle, wake_up) {
    this.raw.remove(handle, wake_up);
    this.map.delete(handle);
  }
  /**
   * Internal function, do not call directly.
   * @param handle
   */
  unmap(handle) {
    this.map.delete(handle);
  }
  /**
   * The number of joints on this set.
   */
  len() {
    return this.map.len();
  }
  /**
   * Does this set contain a joint with the given handle?
   *
   * @param handle - The joint handle to check.
   */
  contains(handle) {
    return this.get(handle) != null;
  }
  /**
   * Gets the joint with the given handle.
   *
   * Returns `null` if no joint with the specified handle exists.
   *
   * @param handle - The integer handle of the joint to retrieve.
   */
  get(handle) {
    return this.map.get(handle);
  }
  /**
   * Applies the given closure to each joint contained by this set.
   *
   * @param f - The closure to apply.
   */
  forEach(f) {
    this.map.forEach(f);
  }
  /**
   * Calls the given closure with the integer handle of each multibody joint attached to this rigid-body.
   *
   * @param f - The closure called with the integer handle of each multibody joint attached to the rigid-body.
   */
  forEachJointHandleAttachedToRigidBody(handle, f) {
    this.raw.forEachJointAttachedToRigidBody(handle, f);
  }
  /**
   * Gets all joints in the list.
   *
   * @returns joint list.
   */
  getAll() {
    return this.map.getAll();
  }
};

// gen3d/dynamics/coefficient_combine_rule.ts
var CoefficientCombineRule = /* @__PURE__ */ ((CoefficientCombineRule2) => {
  CoefficientCombineRule2[CoefficientCombineRule2["Average"] = 0] = "Average";
  CoefficientCombineRule2[CoefficientCombineRule2["Min"] = 1] = "Min";
  CoefficientCombineRule2[CoefficientCombineRule2["Multiply"] = 2] = "Multiply";
  CoefficientCombineRule2[CoefficientCombineRule2["Max"] = 3] = "Max";
  return CoefficientCombineRule2;
})(CoefficientCombineRule || {});

// gen3d/dynamics/ccd_solver.ts
var CCDSolver = class {
  raw;
  /**
   * Release the WASM memory occupied by this narrow-phase.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawCCDSolver();
  }
};

// gen3d/dynamics/island_manager.ts
var IslandManager = class {
  raw;
  /**
   * Release the WASM memory occupied by this narrow-phase.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawIslandManager();
  }
  /**
   * Applies the given closure to the handle of each active rigid-bodies contained by this set.
   *
   * A rigid-body is active if it is not sleeping, i.e., if it moved recently.
   *
   * @param f - The closure to apply.
   */
  forEachActiveRigidBodyHandle(f) {
    this.raw.forEachActiveRigidBodyHandle(f);
  }
};

// gen3d/geometry/feature.ts
var FeatureType = /* @__PURE__ */ ((FeatureType2) => {
  FeatureType2[FeatureType2["Vertex"] = 0] = "Vertex";
  FeatureType2[FeatureType2["Edge"] = 1] = "Edge";
  FeatureType2[FeatureType2["Face"] = 2] = "Face";
  FeatureType2[FeatureType2["Unknown"] = 3] = "Unknown";
  return FeatureType2;
})(FeatureType || {});

// gen3d/geometry/ray.ts
var Ray = class {
  /**
   * The starting point of the ray.
   */
  origin;
  /**
   * The direction of propagation of the ray.
   */
  dir;
  /**
   * Builds a ray from its origin and direction.
   *
   * @param origin - The ray's starting point.
   * @param dir - The ray's direction of propagation.
   */
  constructor(origin, dir) {
    this.origin = origin;
    this.dir = dir;
  }
  pointAt(t) {
    return {
      x: this.origin.x + this.dir.x * t,
      y: this.origin.y + this.dir.y * t,
      // #if DIM3
      z: this.origin.z + this.dir.z * t
      // #endif
    };
  }
};
var RayIntersection = class _RayIntersection {
  /**
   * The time-of-impact of the ray with the collider.
   *
   * The hit point is obtained from the ray's origin and direction: `origin + dir * timeOfImpact`.
   */
  timeOfImpact;
  /**
   * The normal of the collider at the hit point.
   */
  normal;
  /**
   * The type of the geometric feature the point was projected on.
   */
  featureType = 3 /* Unknown */;
  /**
   * The id of the geometric feature the point was projected on.
   */
  featureId = void 0;
  constructor(timeOfImpact, normal, featureType, featureId) {
    this.timeOfImpact = timeOfImpact;
    this.normal = normal;
    if (featureId !== void 0) this.featureId = featureId;
    if (featureType !== void 0) this.featureType = featureType;
  }
  /**
   * @param raw - The raw intersection returned by the WASM query. It is freed by this method.
   * @param target - If provided, this object is populated and returned instead of
   * allocating a new one.
   */
  static fromBuffer(raw, target) {
    if (!raw) return null;
    raw.normal(scratchBuffer);
    target ??= new _RayIntersection(0, VectorOps.zeros());
    target.timeOfImpact = raw.time_of_impact();
    target.normal = VectorOps.fromBuffer(scratchBuffer, target.normal);
    target.featureType = raw.featureType();
    target.featureId = raw.featureId();
    raw.free();
    return target;
  }
};
var RayColliderIntersection = class _RayColliderIntersection {
  /**
   * The collider hit by the ray.
   */
  collider;
  /**
   * The time-of-impact of the ray with the collider.
   *
   * The hit point is obtained from the ray's origin and direction: `origin + dir * timeOfImpact`.
   */
  timeOfImpact;
  /**
   * The normal of the collider at the hit point.
   */
  normal;
  /**
   * The type of the geometric feature the point was projected on.
   */
  featureType = 3 /* Unknown */;
  /**
   * The id of the geometric feature the point was projected on.
   */
  featureId = void 0;
  constructor(collider, timeOfImpact, normal, featureType, featureId) {
    this.collider = collider;
    this.timeOfImpact = timeOfImpact;
    this.normal = normal;
    if (featureId !== void 0) this.featureId = featureId;
    if (featureType !== void 0) this.featureType = featureType;
  }
  /**
   * @param colliderSet - The set the hit collider belongs to.
   * @param raw - The raw intersection returned by the WASM query. It is freed by this method.
   * @param target - If provided, this object is populated and returned instead of
   * allocating a new one.
   */
  static fromBuffer(colliderSet, raw, target) {
    if (!raw) return null;
    raw.normal(scratchBuffer);
    target ??= new _RayColliderIntersection(null, 0, VectorOps.zeros());
    target.collider = colliderSet.get(raw.colliderHandle());
    target.timeOfImpact = raw.time_of_impact();
    target.normal = VectorOps.fromBuffer(scratchBuffer, target.normal);
    target.featureType = raw.featureType();
    target.featureId = raw.featureId();
    raw.free();
    return target;
  }
};
var RayColliderHit = class _RayColliderHit {
  /**
   * The handle of the collider hit by the ray.
   */
  collider;
  /**
   * The time-of-impact of the ray with the collider.
   *
   * The hit point is obtained from the ray's origin and direction: `origin + dir * timeOfImpact`.
   */
  timeOfImpact;
  constructor(collider, timeOfImpact) {
    this.collider = collider;
    this.timeOfImpact = timeOfImpact;
  }
  static fromRaw(colliderSet, raw) {
    if (!raw) return null;
    const result = new _RayColliderHit(
      colliderSet.get(raw.colliderHandle()),
      raw.timeOfImpact()
    );
    raw.free();
    return result;
  }
};

// gen3d/geometry/point.ts
var PointProjection = class _PointProjection {
  /**
   * The projection of the point on the collider.
   */
  point;
  /**
   * Is the point inside of the collider?
   */
  isInside;
  constructor(point, isInside) {
    this.point = point;
    this.isInside = isInside;
  }
  /**
   * @param raw - The raw projection returned by the WASM query. It is freed by this method.
   * @param target - If provided, this object is populated and returned instead of
   * allocating a new one.
   */
  static fromBuffer(raw, target) {
    if (!raw) return null;
    raw.point(scratchBuffer);
    target ??= new _PointProjection(VectorOps.zeros(), false);
    target.point = VectorOps.fromBuffer(scratchBuffer, target.point);
    target.isInside = raw.isInside();
    raw.free();
    return target;
  }
};
var PointColliderProjection = class _PointColliderProjection {
  /**
   * The collider hit by the ray.
   */
  collider;
  /**
   * The projection of the point on the collider.
   */
  point;
  /**
   * Is the point inside of the collider?
   */
  isInside;
  /**
   * The type of the geometric feature the point was projected on.
   */
  featureType = 3 /* Unknown */;
  /**
   * The id of the geometric feature the point was projected on.
   */
  featureId = void 0;
  constructor(collider, point, isInside, featureType, featureId) {
    this.collider = collider;
    this.point = point;
    this.isInside = isInside;
    if (featureId !== void 0) this.featureId = featureId;
    if (featureType !== void 0) this.featureType = featureType;
  }
  /**
   * @param colliderSet - The set the projected-on collider belongs to.
   * @param raw - The raw projection returned by the WASM query. It is freed by this method.
   * @param target - If provided, this object is populated and returned instead of
   * allocating a new one.
   */
  static fromBuffer(colliderSet, raw, target) {
    if (!raw) return null;
    raw.point(scratchBuffer);
    target ??= new _PointColliderProjection(null, VectorOps.zeros(), false);
    target.collider = colliderSet.get(raw.colliderHandle());
    target.point = VectorOps.fromBuffer(scratchBuffer, target.point);
    target.isInside = raw.isInside();
    target.featureType = raw.featureType();
    target.featureId = raw.featureId();
    raw.free();
    return target;
  }
};

// gen3d/geometry/toi.ts
var ShapeCastHit = class _ShapeCastHit {
  /**
   * The time of impact of the two shapes.
   */
  time_of_impact;
  /**
   * The local-space contact point on the first shape, at
   * the time of impact.
   */
  witness1;
  /**
   * The local-space contact point on the second shape, at
   * the time of impact.
   */
  witness2;
  /**
   * The local-space normal on the first shape, at
   * the time of impact.
   */
  normal1;
  /**
   * The local-space normal on the second shape, at
   * the time of impact.
   */
  normal2;
  constructor(time_of_impact, witness1, witness2, normal1, normal2) {
    this.time_of_impact = time_of_impact;
    this.witness1 = witness1;
    this.witness2 = witness2;
    this.normal1 = normal1;
    this.normal2 = normal2;
  }
  static fromBuffer(collider, buffer, target) {
    if (!buffer) return null;
    target ??= new _ShapeCastHit(
      0,
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros()
    );
    target.time_of_impact = buffer[0];
    target.witness1.x = buffer[1];
    target.witness1.y = buffer[2];
    target.witness1.z = buffer[3];
    target.witness2.x = buffer[4];
    target.witness2.y = buffer[5];
    target.witness2.z = buffer[6];
    target.normal1.x = buffer[7];
    target.normal1.y = buffer[8];
    target.normal1.z = buffer[9];
    target.normal2.x = buffer[10];
    target.normal2.y = buffer[11];
    target.normal2.z = buffer[12];
    return target;
  }
};
var ColliderShapeCastHit = class _ColliderShapeCastHit extends ShapeCastHit {
  /**
   * The handle of the collider hit by the ray.
   */
  collider;
  constructor(collider, time_of_impact, witness1, witness2, normal1, normal2) {
    super(time_of_impact, witness1, witness2, normal1, normal2);
    this.collider = collider;
  }
  static fromBuffer(collider, buffer, target) {
    if (!buffer) return null;
    target ??= new _ColliderShapeCastHit(
      null,
      0,
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros()
    );
    target.collider = collider;
    target.time_of_impact = buffer[0];
    target.witness1.x = buffer[1];
    target.witness1.y = buffer[2];
    target.witness1.z = buffer[3];
    target.witness2.x = buffer[4];
    target.witness2.y = buffer[5];
    target.witness2.z = buffer[6];
    target.normal1.x = buffer[7];
    target.normal1.y = buffer[8];
    target.normal1.z = buffer[9];
    target.normal2.x = buffer[10];
    target.normal2.y = buffer[11];
    target.normal2.z = buffer[12];
    return target;
  }
};

// gen3d/geometry/broad_phase.ts
var BroadPhase = class {
  raw;
  /**
   * Release the WASM memory occupied by this broad-phase.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawBroadPhase();
  }
  /**
   * Find the closest intersection between a ray and a set of collider.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   * @param filter - The callback to filter out which collider will be hit.
   */
  castRay(narrowPhase, bodies, colliders, ray, maxToi, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let result = RayColliderHit.fromRaw(
      colliders,
      this.raw.castRay(
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        rawOrig,
        rawDir,
        maxToi,
        solid,
        filterFlags,
        filterGroups,
        filterExcludeCollider,
        filterExcludeRigidBody,
        filterPredicate
      )
    );
    rawOrig.free();
    rawDir.free();
    return result;
  }
  /**
   * Find the closest intersection between a ray and a set of collider.
   *
   * This also computes the normal at the hit point.
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   */
  castRayAndGetNormal(narrowPhase, bodies, colliders, ray, maxToi, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate, target) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let result = RayColliderIntersection.fromBuffer(
      colliders,
      this.raw.castRayAndGetNormal(
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        rawOrig,
        rawDir,
        maxToi,
        solid,
        filterFlags,
        filterGroups,
        filterExcludeCollider,
        filterExcludeRigidBody,
        filterPredicate
      ),
      target
    );
    rawOrig.free();
    rawDir.free();
    return result;
  }
  /**
   * Cast a ray and collects all the intersections between a ray and the scene.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   * @param callback - The callback called once per hit (in no particular order) between a ray and a collider.
   *   If this callback returns `false`, then the cast will stop and no further hits will be detected/reported.
   */
  intersectionsWithRay(narrowPhase, bodies, colliders, ray, maxToi, solid, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let rawCallback = (rawInter) => {
      return callback(
        RayColliderIntersection.fromBuffer(colliders, rawInter)
      );
    };
    this.raw.intersectionsWithRay(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawOrig,
      rawDir,
      maxToi,
      solid,
      rawCallback,
      filterFlags,
      filterGroups,
      filterExcludeCollider,
      filterExcludeRigidBody,
      filterPredicate
    );
    rawOrig.free();
    rawDir.free();
  }
  /**
   * Gets the handle of up to one collider intersecting the given shape.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param shapePos - The position of the shape used for the intersection test.
   * @param shapeRot - The orientation of the shape used for the intersection test.
   * @param shape - The shape used for the intersection test.
   * @param groups - The bit groups and filter associated to the ray, in order to only
   *   hit the colliders with collision groups compatible with the ray's group.
   */
  intersectionWithShape(narrowPhase, bodies, colliders, shapePos, shapeRot, shape, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawShape = shape.intoRaw();
    let result = this.raw.intersectionWithShape(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawPos,
      rawRot,
      rawShape,
      filterFlags,
      filterGroups,
      filterExcludeCollider,
      filterExcludeRigidBody,
      filterPredicate
    );
    rawPos.free();
    rawRot.free();
    rawShape.free();
    return result;
  }
  /**
   * Find the projection of a point on the closest collider.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param point - The point to project.
   * @param solid - If this is set to `true` then the collider shapes are considered to
   *   be plain (if the point is located inside of a plain shape, its projection is the point
   *   itself). If it is set to `false` the collider shapes are considered to be hollow
   *   (if the point is located inside of an hollow shape, it is projected on the shape's
   *   boundary).
   * @param groups - The bit groups and filter associated to the point to project, in order to only
   *   project on colliders with collision groups compatible with the ray's group.
   */
  projectPoint(narrowPhase, bodies, colliders, point, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate, target) {
    let rawPoint = VectorOps.intoRaw(point);
    let result = PointColliderProjection.fromBuffer(
      colliders,
      this.raw.projectPoint(
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        rawPoint,
        solid,
        filterFlags,
        filterGroups,
        filterExcludeCollider,
        filterExcludeRigidBody,
        filterPredicate
      ),
      target
    );
    rawPoint.free();
    return result;
  }
  /**
   * Find the projection of a point on the closest collider.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param point - The point to project.
   * @param groups - The bit groups and filter associated to the point to project, in order to only
   *   project on colliders with collision groups compatible with the ray's group.
   */
  projectPointAndGetFeature(narrowPhase, bodies, colliders, point, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate, target) {
    let rawPoint = VectorOps.intoRaw(point);
    let result = PointColliderProjection.fromBuffer(
      colliders,
      this.raw.projectPointAndGetFeature(
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        rawPoint,
        filterFlags,
        filterGroups,
        filterExcludeCollider,
        filterExcludeRigidBody,
        filterPredicate
      ),
      target
    );
    rawPoint.free();
    return result;
  }
  /**
   * Find all the colliders containing the given point.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param point - The point used for the containment test.
   * @param groups - The bit groups and filter associated to the point to test, in order to only
   *   test on colliders with collision groups compatible with the ray's group.
   * @param callback - A function called with the handles of each collider with a shape
   *   containing the `point`.
   */
  intersectionsWithPoint(narrowPhase, bodies, colliders, point, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let rawPoint = VectorOps.intoRaw(point);
    this.raw.intersectionsWithPoint(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawPoint,
      callback,
      filterFlags,
      filterGroups,
      filterExcludeCollider,
      filterExcludeRigidBody,
      filterPredicate
    );
    rawPoint.free();
  }
  /**
   * Casts a shape at a constant linear velocity and retrieve the first collider it hits.
   * This is similar to ray-casting except that we are casting a whole shape instead of
   * just a point (the ray origin).
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param shapePos - The initial position of the shape to cast.
   * @param shapeRot - The initial rotation of the shape to cast.
   * @param shapeVel - The constant velocity of the shape to cast (i.e. the cast direction).
   * @param shape - The shape to cast.
   * @param targetDistance − If the shape moves closer to this distance from a collider, a hit
   *                       will be returned.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the distance traveled by the shape to `shapeVel.norm() * maxToi`.
   * @param stopAtPenetration - If set to `false`, the linear shape-cast won’t immediately stop if
   *   the shape is penetrating another shape at its starting point **and** its trajectory is such
   *   that it’s on a path to exit that penetration state.
   * @param groups - The bit groups and filter associated to the shape to cast, in order to only
   *   test on colliders with collision groups compatible with this group.
   * @param {ColliderShapeCastHit?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  castShape(narrowPhase, bodies, colliders, shapePos, shapeRot, shapeVel, shape, targetDistance, maxToi, stopAtPenetration, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate, target) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawVel = VectorOps.intoRaw(shapeVel);
    let rawShape = shape.intoRaw();
    const rawColliderShapeCastHit = this.raw.castShape(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawPos,
      rawRot,
      rawVel,
      rawShape,
      targetDistance,
      maxToi,
      stopAtPenetration,
      filterFlags,
      filterGroups,
      filterExcludeCollider,
      filterExcludeRigidBody,
      filterPredicate
    );
    let result = null;
    if (rawColliderShapeCastHit) {
      const colliderHandle = rawColliderShapeCastHit.colliderHandle();
      rawColliderShapeCastHit.getComponents(scratchBuffer);
      result = ColliderShapeCastHit.fromBuffer(
        colliders.get(colliderHandle),
        scratchBuffer,
        target
      );
      rawColliderShapeCastHit.free();
    }
    rawPos.free();
    rawRot.free();
    rawVel.free();
    rawShape.free();
    return result;
  }
  /**
   * Retrieve all the colliders intersecting the given shape.
   *
   * @param colliders - The set of colliders taking part in this pipeline.
   * @param shapePos - The position of the shape to test.
   * @param shapeRot - The orientation of the shape to test.
   * @param shape - The shape to test.
   * @param groups - The bit groups and filter associated to the shape to test, in order to only
   *   test on colliders with collision groups compatible with this group.
   * @param callback - A function called with the handles of each collider intersecting the `shape`.
   */
  intersectionsWithShape(narrowPhase, bodies, colliders, shapePos, shapeRot, shape, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawShape = shape.intoRaw();
    this.raw.intersectionsWithShape(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawPos,
      rawRot,
      rawShape,
      callback,
      filterFlags,
      filterGroups,
      filterExcludeCollider,
      filterExcludeRigidBody,
      filterPredicate
    );
    rawPos.free();
    rawRot.free();
    rawShape.free();
  }
  /**
   * Finds the handles of all the colliders with an AABB intersecting the given AABB.
   *
   * @param aabbCenter - The center of the AABB to test.
   * @param aabbHalfExtents - The half-extents of the AABB to test.
   * @param callback - The callback that will be called with the handles of all the colliders
   *                   currently intersecting the given AABB.
   */
  collidersWithAabbIntersectingAabb(narrowPhase, bodies, colliders, aabbCenter, aabbHalfExtents, callback) {
    let rawCenter = VectorOps.intoRaw(aabbCenter);
    let rawHalfExtents = VectorOps.intoRaw(aabbHalfExtents);
    this.raw.collidersWithAabbIntersectingAabb(
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      rawCenter,
      rawHalfExtents,
      callback
    );
    rawCenter.free();
    rawHalfExtents.free();
  }
};

// gen3d/geometry/narrow_phase.ts
var NarrowPhase = class {
  raw;
  tempManifold;
  /**
   * Release the WASM memory occupied by this narrow-phase.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawNarrowPhase();
    this.tempManifold = new TempContactManifold(null);
  }
  /**
   * Enumerates all the colliders potentially in contact with the given collider.
   *
   * @param collider1 - The second collider involved in the contact.
   * @param f - Closure that will be called on each collider that is in contact with `collider1`.
   */
  contactPairsWith(collider1, f) {
    this.raw.contact_pairs_with(collider1, f);
  }
  /**
   * Enumerates all the colliders intersecting the given colliders, assuming one of them
   * is a sensor.
   */
  intersectionPairsWith(collider1, f) {
    this.raw.intersection_pairs_with(collider1, f);
  }
  /**
   * Iterates through all the contact manifolds between the given pair of colliders.
   *
   * @param collider1 - The first collider involved in the contact.
   * @param collider2 - The second collider involved in the contact.
   * @param bodies - The set of rigid-bodies the colliders are attached to. Solver contacts are
   *                 anchored in body-local space, so this is needed to read them back in world-space.
   * @param f - Closure that will be called on each contact manifold between the two colliders. If the second argument
   *            passed to this closure is `true`, then the contact manifold data is flipped, i.e., methods like `localNormal1`
   *            actually apply to the `collider2` and fields like `localNormal2` apply to the `collider1`.
   */
  contactPair(collider1, collider2, bodies, f) {
    const rawPair = this.raw.contact_pair(collider1, collider2);
    if (!!rawPair) {
      const flipped = rawPair.collider1() != collider1;
      let i;
      for (i = 0; i < rawPair.numContactManifolds(); ++i) {
        this.tempManifold.bodies = bodies;
        this.tempManifold.raw = rawPair.contactManifold(i);
        if (!!this.tempManifold.raw) {
          f(this.tempManifold, flipped);
        }
        this.tempManifold.free();
      }
      rawPair.free();
    }
  }
  /**
   * Returns `true` if `collider1` and `collider2` intersect and at least one of them is a sensor.
   * @param collider1 − The first collider involved in the intersection.
   * @param collider2 − The second collider involved in the intersection.
   */
  intersectionPair(collider1, collider2) {
    return this.raw.intersection_pair(collider1, collider2);
  }
};
var TempContactManifold = class {
  raw;
  /** The bodies the manifold's solver contacts are anchored to. */
  bodies;
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw, bodies) {
    this.raw = raw;
    this.bodies = bodies;
  }
  /**
   * The contact normal of the manifold, expressed in world-space.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  normal(target) {
    this.raw.normal(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The contact normal of the manifold, expressed in the local-space of the first shape.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  localNormal1(target) {
    this.raw.local_n1(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The contact normal of the manifold, expressed in the local-space of the second shape.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  localNormal2(target) {
    this.raw.local_n2(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  subshape1() {
    return this.raw.subshape1();
  }
  subshape2() {
    return this.raw.subshape2();
  }
  numContacts() {
    return this.raw.num_contacts();
  }
  /**
   * The local-space contact point on the first shape, for the `i`-th contact.
   *
   * @param {number} i - The index of the contact to read.
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  localContactPoint1(i, target) {
    const exists = this.raw.contact_local_p1(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   * The local-space contact point on the second shape, for the `i`-th contact.
   *
   * @param {number} i - The index of the contact to read.
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  localContactPoint2(i, target) {
    const exists = this.raw.contact_local_p2(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  contactDist(i) {
    return this.raw.contact_dist(i);
  }
  contactFid1(i) {
    return this.raw.contact_fid1(i);
  }
  contactFid2(i) {
    return this.raw.contact_fid2(i);
  }
  contactImpulse(i) {
    return this.raw.contact_impulse(i);
  }
  // #if DIM3
  contactTangentImpulseX(i) {
    return this.raw.contact_tangent_impulse_x(i);
  }
  contactTangentImpulseY(i) {
    return this.raw.contact_tangent_impulse_y(i);
  }
  // #endif
  numSolverContacts() {
    return this.raw.num_solver_contacts();
  }
  /**
   * The world-space position of the `i`-th solver contact point.
   *
   * @param {number} i - The index of the solver contact to read.
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  solverContactPoint(i, target) {
    const exists = this.raw.solver_contact_point(
      this.bodies.raw,
      i,
      scratchBuffer
    );
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  solverContactDist(i) {
    return this.raw.solver_contact_dist(i);
  }
  /**
   * The friction coefficient applied to this manifold's solver contacts. It is combined
   * once per manifold, so every solver contact of this manifold shares it.
   */
  friction() {
    return this.raw.friction();
  }
  /**
   * The restitution coefficient applied to this manifold's solver contacts. It is
   * combined once per manifold, so every solver contact of this manifold shares it.
   */
  restitution() {
    return this.raw.restitution();
  }
  /**
   * The tangent (surface) velocity of the `i`-th solver contact point.
   *
   * @param {number} i - The index of the solver contact to read.
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  solverContactTangentVelocity(i, target) {
    this.raw.solver_contact_tangent_velocity(i, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
};

// gen3d/geometry/contact.ts
var ShapeContact = class _ShapeContact {
  /**
   * Distance between the two contact points.
   * If this is negative, this contact represents a penetration.
   */
  distance;
  /**
   * Position of the contact on the first shape.
   */
  point1;
  /**
   * Position of the contact on the second shape.
   */
  point2;
  /**
   * Contact normal, pointing towards the exterior of the first shape.
   */
  normal1;
  /**
   * Contact normal, pointing towards the exterior of the second shape.
   * If these contact data are expressed in world-space, this normal is equal to -normal1.
   */
  normal2;
  constructor(dist, point1, point2, normal1, normal2) {
    this.distance = dist;
    this.point1 = point1;
    this.point2 = point2;
    this.normal1 = normal1;
    this.normal2 = normal2;
  }
  /**
   * @param raw - The raw contact returned by the WASM query. It is freed by this method.
   * @param target - If provided, this object is populated and returned instead of
   * allocating a new one.
   */
  static fromBuffer(raw, target) {
    if (!raw) return null;
    raw.getComponents(scratchBuffer);
    raw.free();
    target ??= new _ShapeContact(
      0,
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros(),
      VectorOps.zeros()
    );
    target.distance = scratchBuffer[0];
    target.point1.x = scratchBuffer[1];
    target.point1.y = scratchBuffer[2];
    target.point1.z = scratchBuffer[3];
    target.point2.x = scratchBuffer[4];
    target.point2.y = scratchBuffer[5];
    target.point2.z = scratchBuffer[6];
    target.normal1.x = scratchBuffer[7];
    target.normal1.y = scratchBuffer[8];
    target.normal1.z = scratchBuffer[9];
    target.normal2.x = scratchBuffer[10];
    target.normal2.y = scratchBuffer[11];
    target.normal2.z = scratchBuffer[12];
    return target;
  }
};

// gen3d/geometry/shape.ts
var Shape = class {
  /**
   * instant mode without cache
   */
  static fromRaw(rawSet, handle) {
    const rawType = rawSet.coShapeType(handle);
    if (rawType === RawShapeType.Compound) {
      return Compound.fromRawShape(rawSet.coShape(handle));
    }
    let borderRadius;
    let vs;
    let indices;
    let halfHeight;
    let radius;
    let normal;
    switch (rawType) {
      case RawShapeType.Ball:
        return new Ball(rawSet.coRadius(handle));
      case RawShapeType.Cuboid:
        rawSet.coHalfExtents(handle, scratchBuffer);
        return new Cuboid(
          scratchBuffer[0],
          scratchBuffer[1],
          scratchBuffer[2]
        );
      // #endif
      case RawShapeType.RoundCuboid:
        borderRadius = rawSet.coRoundRadius(handle);
        rawSet.coHalfExtents(handle, scratchBuffer);
        return new RoundCuboid(
          scratchBuffer[0],
          scratchBuffer[1],
          scratchBuffer[2],
          borderRadius
        );
      // #endif
      case RawShapeType.Capsule:
        halfHeight = rawSet.coHalfHeight(handle);
        radius = rawSet.coRadius(handle);
        return new Capsule(halfHeight, radius);
      case RawShapeType.Segment:
        vs = rawSet.coVertices(handle);
        return new Segment(
          VectorOps.new(vs[0], vs[1], vs[2]),
          VectorOps.new(vs[3], vs[4], vs[5])
        );
      // #endif
      case RawShapeType.Polyline:
        vs = rawSet.coVertices(handle);
        indices = rawSet.coIndices(handle);
        return new Polyline(vs, indices);
      case RawShapeType.Triangle:
        vs = rawSet.coVertices(handle);
        return new Triangle(
          VectorOps.new(vs[0], vs[1], vs[2]),
          VectorOps.new(vs[3], vs[4], vs[5]),
          VectorOps.new(vs[6], vs[7], vs[8])
        );
      // #endif
      case RawShapeType.RoundTriangle:
        vs = rawSet.coVertices(handle);
        borderRadius = rawSet.coRoundRadius(handle);
        return new RoundTriangle(
          VectorOps.new(vs[0], vs[1], vs[2]),
          VectorOps.new(vs[3], vs[4], vs[5]),
          VectorOps.new(vs[6], vs[7], vs[8]),
          borderRadius
        );
      // #endif
      case RawShapeType.HalfSpace:
        rawSet.coHalfspaceNormal(handle, scratchBuffer);
        normal = VectorOps.fromBuffer(scratchBuffer);
        return new HalfSpace(normal);
      case RawShapeType.Voxels:
        const vox_data = rawSet.coVoxelData(handle);
        const vox_size = rawSet.coVoxelSize(handle);
        return new Voxels(vox_data, vox_size);
      case RawShapeType.TriMesh:
        vs = rawSet.coVertices(handle);
        indices = rawSet.coIndices(handle);
        const tri_flags = rawSet.coTriMeshFlags(handle);
        return new TriMesh(vs, indices, tri_flags);
      case RawShapeType.HeightField:
        const heights = rawSet.coHeightfieldHeights(handle);
        rawSet.coHeightfieldScale(handle, scratchBuffer);
        const scale = {
          x: scratchBuffer[0],
          y: scratchBuffer[1],
          z: scratchBuffer[2]
        };
        const nrows = rawSet.coHeightfieldNRows(handle);
        const ncols = rawSet.coHeightfieldNCols(handle);
        const hf_flags = rawSet.coHeightFieldFlags(handle);
        return new Heightfield(nrows, ncols, heights, scale, hf_flags);
      // #endif
      // #if DIM3
      case RawShapeType.ConvexPolyhedron:
        vs = rawSet.coVertices(handle);
        indices = rawSet.coIndices(handle);
        return new ConvexPolyhedron(vs, indices);
      case RawShapeType.RoundConvexPolyhedron:
        vs = rawSet.coVertices(handle);
        indices = rawSet.coIndices(handle);
        borderRadius = rawSet.coRoundRadius(handle);
        return new RoundConvexPolyhedron(vs, indices, borderRadius);
      case RawShapeType.Cylinder:
        halfHeight = rawSet.coHalfHeight(handle);
        radius = rawSet.coRadius(handle);
        return new Cylinder(halfHeight, radius);
      case RawShapeType.RoundCylinder:
        halfHeight = rawSet.coHalfHeight(handle);
        radius = rawSet.coRadius(handle);
        borderRadius = rawSet.coRoundRadius(handle);
        return new RoundCylinder(halfHeight, radius, borderRadius);
      case RawShapeType.Cone:
        halfHeight = rawSet.coHalfHeight(handle);
        radius = rawSet.coRadius(handle);
        return new Cone(halfHeight, radius);
      case RawShapeType.RoundCone:
        halfHeight = rawSet.coHalfHeight(handle);
        radius = rawSet.coRadius(handle);
        borderRadius = rawSet.coRoundRadius(handle);
        return new RoundCone(halfHeight, radius, borderRadius);
      // #endif
      default:
        throw new Error("unknown shape type: " + rawType);
    }
  }
  static fromRawShape(rawShape) {
    if (!rawShape) return null;
    let extents;
    let borderRadius;
    let vs;
    let indices;
    let halfHeight;
    let radius;
    let normal;
    const rawType = rawShape.shapeType();
    try {
      switch (rawType) {
        case RawShapeType.Ball:
          return new Ball(rawShape.radius());
        case RawShapeType.Cuboid:
          extents = VectorOps.fromRaw(rawShape.halfExtents());
          return new Cuboid(extents.x, extents.y, extents.z);
        // #endif
        case RawShapeType.RoundCuboid:
          extents = VectorOps.fromRaw(rawShape.halfExtents());
          borderRadius = rawShape.roundRadius();
          return new RoundCuboid(
            extents.x,
            extents.y,
            extents.z,
            borderRadius
          );
        // #endif
        case RawShapeType.Capsule:
          halfHeight = rawShape.halfHeight();
          radius = rawShape.radius();
          return new Capsule(halfHeight, radius);
        case RawShapeType.Segment:
          vs = rawShape.vertices();
          return new Segment(
            VectorOps.new(vs[0], vs[1], vs[2]),
            VectorOps.new(vs[3], vs[4], vs[5])
          );
        // #endif
        case RawShapeType.Polyline:
          vs = rawShape.vertices();
          indices = rawShape.indices();
          return new Polyline(vs, indices);
        case RawShapeType.Triangle:
          vs = rawShape.vertices();
          return new Triangle(
            VectorOps.new(vs[0], vs[1], vs[2]),
            VectorOps.new(vs[3], vs[4], vs[5]),
            VectorOps.new(vs[6], vs[7], vs[8])
          );
        // #endif
        case RawShapeType.RoundTriangle:
          vs = rawShape.vertices();
          borderRadius = rawShape.roundRadius();
          return new RoundTriangle(
            VectorOps.new(vs[0], vs[1], vs[2]),
            VectorOps.new(vs[3], vs[4], vs[5]),
            VectorOps.new(vs[6], vs[7], vs[8]),
            borderRadius
          );
        // #endif
        case RawShapeType.HalfSpace:
          normal = VectorOps.fromRaw(rawShape.halfspaceNormal());
          return new HalfSpace(normal);
        case RawShapeType.Voxels:
          const vox_data = rawShape.voxelData();
          const vox_size = VectorOps.fromRaw(rawShape.voxelSize());
          return new Voxels(vox_data, vox_size);
        case RawShapeType.TriMesh:
          vs = rawShape.vertices();
          indices = rawShape.indices();
          const tri_flags = rawShape.triMeshFlags();
          return new TriMesh(vs, indices, tri_flags);
        case RawShapeType.HeightField:
          const scale = VectorOps.fromRaw(
            rawShape.heightfieldScale()
          );
          const heights = rawShape.heightfieldHeights();
          const nrows = rawShape.heightfieldNRows();
          const ncols = rawShape.heightfieldNCols();
          const hf_flags = rawShape.heightFieldFlags();
          return new Heightfield(
            nrows,
            ncols,
            heights,
            scale,
            hf_flags
          );
        // #endif
        // #if DIM3
        case RawShapeType.ConvexPolyhedron: {
          const mesh = rawShape.convexMeshData();
          if (!mesh) {
            throw new Error(
              "Failed to compute the convex hull of a convex polyhedron shape."
            );
          }
          vs = mesh.vertices;
          indices = mesh.indices;
          mesh.free();
          return new ConvexPolyhedron(vs, indices);
        }
        case RawShapeType.RoundConvexPolyhedron: {
          const mesh = rawShape.convexMeshData();
          if (!mesh) {
            throw new Error(
              "Failed to compute the convex hull of a convex polyhedron shape."
            );
          }
          vs = mesh.vertices;
          indices = mesh.indices;
          mesh.free();
          borderRadius = rawShape.roundRadius();
          return new RoundConvexPolyhedron(vs, indices, borderRadius);
        }
        case RawShapeType.Cylinder:
          halfHeight = rawShape.halfHeight();
          radius = rawShape.radius();
          return new Cylinder(halfHeight, radius);
        case RawShapeType.RoundCylinder:
          halfHeight = rawShape.halfHeight();
          radius = rawShape.radius();
          borderRadius = rawShape.roundRadius();
          return new RoundCylinder(halfHeight, radius, borderRadius);
        case RawShapeType.Cone:
          halfHeight = rawShape.halfHeight();
          radius = rawShape.radius();
          return new Cone(halfHeight, radius);
        case RawShapeType.RoundCone:
          halfHeight = rawShape.halfHeight();
          radius = rawShape.radius();
          borderRadius = rawShape.roundRadius();
          return new RoundCone(halfHeight, radius, borderRadius);
        // #endif
        case RawShapeType.Compound:
          return Compound.fromRawShape(rawShape);
        default:
          throw new Error("unknown shape type: " + rawType);
      }
    } finally {
      if (rawType !== RawShapeType.Compound) {
        rawShape.free();
      }
    }
  }
  /**
   * Computes the time of impact between two moving shapes.
   * @param shapePos1 - The initial position of this shape.
   * @param shapeRot1 - The rotation of this shape.
   * @param shapeVel1 - The velocity of this shape.
   * @param shape2 - The second moving shape.
   * @param shapePos2 - The initial position of the second shape.
   * @param shapeRot2 - The rotation of the second shape.
   * @param shapeVel2 - The velocity of the second shape.
   * @param targetDistance − If the shape moves closer to this distance from a collider, a hit
   *                         will be returned.
   * @param maxToi - The maximum time when the impact can happen.
   * @param stopAtPenetration - If set to `false`, the linear shape-cast won’t immediately stop if
   *   the shape is penetrating another shape at its starting point **and** its trajectory is such
   *   that it’s on a path to exit that penetration state.
   * @param {ShapeCastHit?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   * @returns If the two moving shapes collider at some point along their trajectories, this returns the
   *  time at which the two shape collider as well as the contact information during the impact. Returns
   *  `null` if the two shapes never collide along their paths.
   */
  castShape(shapePos1, shapeRot1, shapeVel1, shape2, shapePos2, shapeRot2, shapeVel2, targetDistance, maxToi, stopAtPenetration, target) {
    let rawPos1 = VectorOps.intoRaw(shapePos1);
    let rawRot1 = RotationOps.intoRaw(shapeRot1);
    let rawVel1 = VectorOps.intoRaw(shapeVel1);
    let rawPos2 = VectorOps.intoRaw(shapePos2);
    let rawRot2 = RotationOps.intoRaw(shapeRot2);
    let rawVel2 = VectorOps.intoRaw(shapeVel2);
    let rawShape1 = this.intoRaw();
    let rawShape2 = shape2.intoRaw();
    const rawShapeCastHit = rawShape1.castShape(
      rawPos1,
      rawRot1,
      rawVel1,
      rawShape2,
      rawPos2,
      rawRot2,
      rawVel2,
      targetDistance,
      maxToi,
      stopAtPenetration
    );
    let result = null;
    if (rawShapeCastHit) {
      rawShapeCastHit.getComponents(scratchBuffer);
      result = ShapeCastHit.fromBuffer(null, scratchBuffer, target);
      rawShapeCastHit.free();
    }
    rawPos1.free();
    rawRot1.free();
    rawVel1.free();
    rawPos2.free();
    rawRot2.free();
    rawVel2.free();
    rawShape1.free();
    rawShape2.free();
    return result;
  }
  /**
   * Tests if this shape intersects another shape.
   *
   * @param shapePos1 - The position of this shape.
   * @param shapeRot1 - The rotation of this shape.
   * @param shape2  - The second shape to test.
   * @param shapePos2 - The position of the second shape.
   * @param shapeRot2 - The rotation of the second shape.
   * @returns `true` if the two shapes intersect, `false` if they don’t.
   */
  intersectsShape(shapePos1, shapeRot1, shape2, shapePos2, shapeRot2) {
    let rawPos1 = VectorOps.intoRaw(shapePos1);
    let rawRot1 = RotationOps.intoRaw(shapeRot1);
    let rawPos2 = VectorOps.intoRaw(shapePos2);
    let rawRot2 = RotationOps.intoRaw(shapeRot2);
    let rawShape1 = this.intoRaw();
    let rawShape2 = shape2.intoRaw();
    let result = rawShape1.intersectsShape(
      rawPos1,
      rawRot1,
      rawShape2,
      rawPos2,
      rawRot2
    );
    rawPos1.free();
    rawRot1.free();
    rawPos2.free();
    rawRot2.free();
    rawShape1.free();
    rawShape2.free();
    return result;
  }
  /**
   * Computes one pair of contact points between two shapes.
   *
   * @param shapePos1 - The initial position of this sahpe.
   * @param shapeRot1 - The rotation of this shape.
   * @param shape2 - The second shape.
   * @param shapePos2 - The initial position of the second shape.
   * @param shapeRot2 - The rotation of the second shape.
   * @param prediction - The prediction value, if the shapes are separated by a distance greater than this value, test will fail.
   * @returns `null` if the shapes are separated by a distance greater than prediction, otherwise contact details. The result is given in world-space.
   */
  contactShape(shapePos1, shapeRot1, shape2, shapePos2, shapeRot2, prediction, target) {
    let rawPos1 = VectorOps.intoRaw(shapePos1);
    let rawRot1 = RotationOps.intoRaw(shapeRot1);
    let rawPos2 = VectorOps.intoRaw(shapePos2);
    let rawRot2 = RotationOps.intoRaw(shapeRot2);
    let rawShape1 = this.intoRaw();
    let rawShape2 = shape2.intoRaw();
    let result = ShapeContact.fromBuffer(
      rawShape1.contactShape(
        rawPos1,
        rawRot1,
        rawShape2,
        rawPos2,
        rawRot2,
        prediction
      ),
      target
    );
    rawPos1.free();
    rawRot1.free();
    rawPos2.free();
    rawRot2.free();
    rawShape1.free();
    rawShape2.free();
    return result;
  }
  containsPoint(shapePos, shapeRot, point) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawPoint = VectorOps.intoRaw(point);
    let rawShape = this.intoRaw();
    let result = rawShape.containsPoint(rawPos, rawRot, rawPoint);
    rawPos.free();
    rawRot.free();
    rawPoint.free();
    rawShape.free();
    return result;
  }
  projectPoint(shapePos, shapeRot, point, solid, target) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawPoint = VectorOps.intoRaw(point);
    let rawShape = this.intoRaw();
    let result = PointProjection.fromBuffer(
      rawShape.projectPoint(rawPos, rawRot, rawPoint, solid),
      target
    );
    rawPos.free();
    rawRot.free();
    rawPoint.free();
    rawShape.free();
    return result;
  }
  intersectsRay(ray, shapePos, shapeRot, maxToi) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawRayOrig = VectorOps.intoRaw(ray.origin);
    let rawRayDir = VectorOps.intoRaw(ray.dir);
    let rawShape = this.intoRaw();
    let result = rawShape.intersectsRay(
      rawPos,
      rawRot,
      rawRayOrig,
      rawRayDir,
      maxToi
    );
    rawPos.free();
    rawRot.free();
    rawRayOrig.free();
    rawRayDir.free();
    rawShape.free();
    return result;
  }
  castRay(ray, shapePos, shapeRot, maxToi, solid) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawRayOrig = VectorOps.intoRaw(ray.origin);
    let rawRayDir = VectorOps.intoRaw(ray.dir);
    let rawShape = this.intoRaw();
    let result = rawShape.castRay(
      rawPos,
      rawRot,
      rawRayOrig,
      rawRayDir,
      maxToi,
      solid
    );
    rawPos.free();
    rawRot.free();
    rawRayOrig.free();
    rawRayDir.free();
    rawShape.free();
    return result;
  }
  castRayAndGetNormal(ray, shapePos, shapeRot, maxToi, solid, target) {
    let rawPos = VectorOps.intoRaw(shapePos);
    let rawRot = RotationOps.intoRaw(shapeRot);
    let rawRayOrig = VectorOps.intoRaw(ray.origin);
    let rawRayDir = VectorOps.intoRaw(ray.dir);
    let rawShape = this.intoRaw();
    let result = RayIntersection.fromBuffer(
      rawShape.castRayAndGetNormal(
        rawPos,
        rawRot,
        rawRayOrig,
        rawRayDir,
        maxToi,
        solid
      ),
      target
    );
    rawPos.free();
    rawRot.free();
    rawRayOrig.free();
    rawRayDir.free();
    rawShape.free();
    return result;
  }
};
var ShapeType = /* @__PURE__ */ ((ShapeType3) => {
  ShapeType3[ShapeType3["Ball"] = 0] = "Ball";
  ShapeType3[ShapeType3["Cuboid"] = 1] = "Cuboid";
  ShapeType3[ShapeType3["Capsule"] = 2] = "Capsule";
  ShapeType3[ShapeType3["Segment"] = 3] = "Segment";
  ShapeType3[ShapeType3["Polyline"] = 4] = "Polyline";
  ShapeType3[ShapeType3["Triangle"] = 5] = "Triangle";
  ShapeType3[ShapeType3["TriMesh"] = 6] = "TriMesh";
  ShapeType3[ShapeType3["HeightField"] = 7] = "HeightField";
  ShapeType3[ShapeType3["Compound"] = 8] = "Compound";
  ShapeType3[ShapeType3["ConvexPolyhedron"] = 9] = "ConvexPolyhedron";
  ShapeType3[ShapeType3["Cylinder"] = 10] = "Cylinder";
  ShapeType3[ShapeType3["Cone"] = 11] = "Cone";
  ShapeType3[ShapeType3["RoundCuboid"] = 12] = "RoundCuboid";
  ShapeType3[ShapeType3["RoundTriangle"] = 13] = "RoundTriangle";
  ShapeType3[ShapeType3["RoundCylinder"] = 14] = "RoundCylinder";
  ShapeType3[ShapeType3["RoundCone"] = 15] = "RoundCone";
  ShapeType3[ShapeType3["RoundConvexPolyhedron"] = 16] = "RoundConvexPolyhedron";
  ShapeType3[ShapeType3["HalfSpace"] = 17] = "HalfSpace";
  ShapeType3[ShapeType3["Voxels"] = 18] = "Voxels";
  return ShapeType3;
})(ShapeType || {});
var HeightFieldFlags = /* @__PURE__ */ ((HeightFieldFlags3) => {
  HeightFieldFlags3[HeightFieldFlags3["FIX_INTERNAL_EDGES"] = 1] = "FIX_INTERNAL_EDGES";
  return HeightFieldFlags3;
})(HeightFieldFlags || {});
var TriMeshFlags = /* @__PURE__ */ ((TriMeshFlags3) => {
  TriMeshFlags3[TriMeshFlags3["DELETE_BAD_TOPOLOGY_TRIANGLES"] = 4] = "DELETE_BAD_TOPOLOGY_TRIANGLES";
  TriMeshFlags3[TriMeshFlags3["ORIENTED"] = 8] = "ORIENTED";
  TriMeshFlags3[TriMeshFlags3["MERGE_DUPLICATE_VERTICES"] = 16] = "MERGE_DUPLICATE_VERTICES";
  TriMeshFlags3[TriMeshFlags3["DELETE_DEGENERATE_TRIANGLES"] = 32] = "DELETE_DEGENERATE_TRIANGLES";
  TriMeshFlags3[TriMeshFlags3["DELETE_DUPLICATE_TRIANGLES"] = 64] = "DELETE_DUPLICATE_TRIANGLES";
  TriMeshFlags3[TriMeshFlags3["FIX_INTERNAL_EDGES"] = 144] = "FIX_INTERNAL_EDGES";
  return TriMeshFlags3;
})(TriMeshFlags || {});
var Ball = class extends Shape {
  type = 0 /* Ball */;
  /**
   * The balls radius.
   */
  radius;
  /**
   * Creates a new ball with the given radius.
   * @param radius - The balls radius.
   */
  constructor(radius) {
    super();
    this.radius = radius;
  }
  intoRaw() {
    return RawShape.ball(this.radius);
  }
};
var HalfSpace = class extends Shape {
  type = 17 /* HalfSpace */;
  /**
   * The outward normal of the half-space.
   */
  normal;
  /**
   * Creates a new halfspace delimited by an infinite plane.
   *
   * @param normal - The outward normal of the plane.
   */
  constructor(normal) {
    super();
    this.normal = normal;
  }
  intoRaw() {
    let n = VectorOps.intoRaw(this.normal);
    let result = RawShape.halfspace(n);
    n.free();
    return result;
  }
};
var Cuboid = class extends Shape {
  type = 1 /* Cuboid */;
  /**
   * The half extent of the cuboid along each coordinate axis.
   */
  halfExtents;
  // #if DIM3
  /**
   * Creates a new 3D cuboid.
   * @param hx - The half width of the cuboid.
   * @param hy - The half height of the cuboid.
   * @param hz - The half depth of the cuboid.
   */
  constructor(hx, hy, hz) {
    super();
    this.halfExtents = VectorOps.new(hx, hy, hz);
  }
  // #endif
  intoRaw() {
    return RawShape.cuboid(
      this.halfExtents.x,
      this.halfExtents.y,
      this.halfExtents.z
    );
  }
};
var RoundCuboid = class extends Shape {
  type = 12 /* RoundCuboid */;
  /**
   * The half extent of the cuboid along each coordinate axis.
   */
  halfExtents;
  /**
   * The radius of the cuboid's round border.
   */
  borderRadius;
  // #if DIM3
  /**
   * Creates a new 3D cuboid.
   * @param hx - The half width of the cuboid.
   * @param hy - The half height of the cuboid.
   * @param hz - The half depth of the cuboid.
   * @param borderRadius - The radius of the borders of this cuboid. This will
   *   effectively increase the half-extents of the cuboid by this radius.
   */
  constructor(hx, hy, hz, borderRadius) {
    super();
    this.halfExtents = VectorOps.new(hx, hy, hz);
    this.borderRadius = borderRadius;
  }
  // #endif
  intoRaw() {
    return RawShape.roundCuboid(
      this.halfExtents.x,
      this.halfExtents.y,
      this.halfExtents.z,
      this.borderRadius
    );
  }
};
var Capsule = class extends Shape {
  type = 2 /* Capsule */;
  /**
   * The radius of the capsule's basis.
   */
  radius;
  /**
   * The capsule's half height, along the `y` axis.
   */
  halfHeight;
  /**
   * Creates a new capsule with the given radius and half-height.
   * @param halfHeight - The balls half-height along the `y` axis.
   * @param radius - The balls radius.
   */
  constructor(halfHeight, radius) {
    super();
    this.halfHeight = halfHeight;
    this.radius = radius;
  }
  intoRaw() {
    return RawShape.capsule(this.halfHeight, this.radius);
  }
};
var Segment = class extends Shape {
  type = 3 /* Segment */;
  /**
   * The first point of the segment.
   */
  a;
  /**
   * The second point of the segment.
   */
  b;
  /**
   * Creates a new segment shape.
   * @param a - The first point of the segment.
   * @param b - The second point of the segment.
   */
  constructor(a, b) {
    super();
    this.a = a;
    this.b = b;
  }
  intoRaw() {
    let ra = VectorOps.intoRaw(this.a);
    let rb = VectorOps.intoRaw(this.b);
    let result = RawShape.segment(ra, rb);
    ra.free();
    rb.free();
    return result;
  }
};
var Triangle = class extends Shape {
  type = 5 /* Triangle */;
  /**
   * The first point of the triangle.
   */
  a;
  /**
   * The second point of the triangle.
   */
  b;
  /**
   * The second point of the triangle.
   */
  c;
  /**
   * Creates a new triangle shape.
   *
   * @param a - The first point of the triangle.
   * @param b - The second point of the triangle.
   * @param c - The third point of the triangle.
   */
  constructor(a, b, c) {
    super();
    this.a = a;
    this.b = b;
    this.c = c;
  }
  intoRaw() {
    let ra = VectorOps.intoRaw(this.a);
    let rb = VectorOps.intoRaw(this.b);
    let rc = VectorOps.intoRaw(this.c);
    let result = RawShape.triangle(ra, rb, rc);
    ra.free();
    rb.free();
    rc.free();
    return result;
  }
};
var RoundTriangle = class extends Shape {
  type = 13 /* RoundTriangle */;
  /**
   * The first point of the triangle.
   */
  a;
  /**
   * The second point of the triangle.
   */
  b;
  /**
   * The second point of the triangle.
   */
  c;
  /**
   * The radius of the triangles's rounded edges and vertices.
   * In 3D, this is also equal to half the thickness of the round triangle.
   */
  borderRadius;
  /**
   * Creates a new triangle shape with round corners.
   *
   * @param a - The first point of the triangle.
   * @param b - The second point of the triangle.
   * @param c - The third point of the triangle.
   * @param borderRadius - The radius of the borders of this triangle. In 3D,
   *   this is also equal to half the thickness of the triangle.
   */
  constructor(a, b, c, borderRadius) {
    super();
    this.a = a;
    this.b = b;
    this.c = c;
    this.borderRadius = borderRadius;
  }
  intoRaw() {
    let ra = VectorOps.intoRaw(this.a);
    let rb = VectorOps.intoRaw(this.b);
    let rc = VectorOps.intoRaw(this.c);
    let result = RawShape.roundTriangle(ra, rb, rc, this.borderRadius);
    ra.free();
    rb.free();
    rc.free();
    return result;
  }
};
var Polyline = class extends Shape {
  type = 4 /* Polyline */;
  /**
   * The vertices of the polyline.
   */
  vertices;
  /**
   * The indices of the segments.
   */
  indices;
  /**
   * Creates a new polyline shape.
   *
   * @param vertices - The coordinates of the polyline's vertices.
   * @param indices - The indices of the polyline's segments. If this is `null` or not provided, then
   *    the vertices are assumed to form a line strip.
   */
  constructor(vertices, indices) {
    super();
    this.vertices = vertices;
    this.indices = indices ?? new Uint32Array(0);
  }
  intoRaw() {
    return RawShape.polyline(this.vertices, this.indices);
  }
};
var Voxels = class extends Shape {
  type = 18 /* Voxels */;
  /**
   * The points or grid coordinates used to initialize the voxels.
   */
  data;
  /**
   * The dimensions of each voxel.
   */
  voxelSize;
  /**
   * Creates a new shape made of voxels.
   *
   * @param data - Defines the set of voxels. If this is a `Int32Array` then
   *               each voxel is defined from its (signed) grid coordinates,
   *               with 3 (resp 2) contiguous integers per voxel in 3D (resp 2D).
   *               If this is a `Float64Array`, each voxel will be such that
   *               they contain at least one point from this array (where each
   *               point is defined from 3 (resp 2) contiguous numbers per point
   *               in 3D (resp 2D).
   * @param voxelSize - The size of each voxel.
   */
  constructor(data, voxelSize) {
    super();
    this.data = data;
    this.voxelSize = voxelSize;
  }
  intoRaw() {
    let voxelSize = VectorOps.intoRaw(this.voxelSize);
    let result;
    if (this.data instanceof Int32Array) {
      result = RawShape.voxels(voxelSize, this.data);
    } else {
      result = RawShape.voxelsFromPoints(voxelSize, this.data);
    }
    voxelSize.free();
    return result;
  }
};
var Compound = class _Compound extends Shape {
  type = 8 /* Compound */;
  /**
   * The shapes composing this compound shape.
   */
  shapes;
  /**
   * The positions of each sub-shape relative to the compound's origin.
   */
  positions;
  /**
   * The rotations of each sub-shape relative to the compound's orientation.
   */
  rotations;
  /**
   * Creates a new compound shape.
   *
   * @param shapes - The array of shapes composing this compound. Must not be empty,
   *                 and must not contain other compound shapes (nested compound shapes
   *                 are not allowed).
   * @param positions - The array of positions for each shape.
   * @param rotations - The array of rotations for each shape.
   */
  constructor(shapes, positions, rotations) {
    super();
    if (shapes.length !== positions.length || shapes.length !== rotations.length) {
      throw new Error(
        "shapes, positions, and rotations arrays must have the same length"
      );
    }
    if (shapes.length === 0) {
      throw new Error("a compound shape must contain at least one shape");
    }
    if (shapes.some((shape) => shape.type === 8 /* Compound */)) {
      throw new Error("nested compound shapes are not allowed");
    }
    this.shapes = shapes;
    this.positions = positions;
    this.rotations = rotations;
  }
  /**
   * Reconstructs a compound shape from its raw representation.
   *
   * This takes ownership of `rawShape` and always frees it before returning.
   */
  static fromRawShape(rawShape) {
    try {
      const numShapes = rawShape.compoundLen();
      if (numShapes == null) {
        throw new Error("Expected a raw compound shape.");
      }
      const shapes = new Array(numShapes);
      const positions = new Array(numShapes);
      const rotations = new Array(numShapes);
      for (let i = 0; i < numShapes; i++) {
        shapes[i] = Shape.fromRawShape(rawShape.compoundShape(i));
        positions[i] = VectorOps.fromRaw(
          rawShape.compoundTranslation(i)
        );
        rotations[i] = RotationOps.fromRaw(
          rawShape.compoundRotation(i)
        );
      }
      return new _Compound(shapes, positions, rotations);
    } finally {
      rawShape.free();
    }
  }
  intoRaw() {
    const rawShapes = this.shapes.map((s) => s.intoRaw());
    const positions = new Float64Array(this.positions.length * 3);
    this.positions.forEach((pos, i) => {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
    });
    const rotations = new Float64Array(this.rotations.length * 4);
    this.rotations.forEach((rot, i) => {
      rotations[i * 4] = rot.x;
      rotations[i * 4 + 1] = rot.y;
      rotations[i * 4 + 2] = rot.z;
      rotations[i * 4 + 3] = rot.w;
    });
    return RawShape.compound(rawShapes, positions, rotations);
  }
};
var TriMesh = class extends Shape {
  type = 6 /* TriMesh */;
  /**
   * The vertices of the triangle mesh.
   */
  vertices;
  /**
   * The indices of the triangles.
   */
  indices;
  /**
   * The triangle mesh flags.
   */
  flags;
  /**
   * Creates a new triangle mesh shape.
   *
   * @param vertices - The coordinates of the triangle mesh's vertices.
   * @param indices - The indices of the triangle mesh's triangles.
   */
  constructor(vertices, indices, flags) {
    super();
    this.vertices = vertices;
    this.indices = indices;
    this.flags = flags;
  }
  intoRaw() {
    return RawShape.trimesh(this.vertices, this.indices, this.flags);
  }
};
var ConvexPolyhedron = class extends Shape {
  type = 9 /* ConvexPolyhedron */;
  /**
   * The vertices of the convex polygon.
   */
  vertices;
  /**
   * The indices of the convex polygon.
   */
  indices;
  /**
   * Creates a new convex polygon shape.
   *
   * @param vertices - The coordinates of the convex polygon's vertices.
   * @param indices - The index buffer of this convex mesh. If this is `null`
   *   or `undefined`, the convex-hull of the input vertices will be computed
   *   automatically. Otherwise, it will be assumed that the mesh you provide
   *   is already convex.
   */
  constructor(vertices, indices) {
    super();
    this.vertices = vertices;
    this.indices = indices;
  }
  intoRaw() {
    if (!!this.indices) {
      return RawShape.convexMesh(this.vertices, this.indices);
    } else {
      return RawShape.convexHull(this.vertices);
    }
  }
};
var RoundConvexPolyhedron = class extends Shape {
  type = 16 /* RoundConvexPolyhedron */;
  /**
   * The vertices of the convex polygon.
   */
  vertices;
  /**
   * The indices of the convex polygon.
   */
  indices;
  /**
   * The radius of the convex polyhedron's rounded edges and vertices.
   */
  borderRadius;
  /**
   * Creates a new convex polygon shape.
   *
   * @param vertices - The coordinates of the convex polygon's vertices.
   * @param indices - The index buffer of this convex mesh. If this is `null`
   *   or `undefined`, the convex-hull of the input vertices will be computed
   *   automatically. Otherwise, it will be assumed that the mesh you provide
   *   is already convex.
   * @param borderRadius - The radius of the borders of this convex polyhedron.
   */
  constructor(vertices, indices, borderRadius) {
    super();
    this.vertices = vertices;
    this.indices = indices;
    this.borderRadius = borderRadius;
  }
  intoRaw() {
    if (!!this.indices) {
      return RawShape.roundConvexMesh(
        this.vertices,
        this.indices,
        this.borderRadius
      );
    } else {
      return RawShape.roundConvexHull(this.vertices, this.borderRadius);
    }
  }
};
var Heightfield = class extends Shape {
  type = 7 /* HeightField */;
  /**
   * The number of rows in the heights matrix.
   */
  nrows;
  /**
   * The number of columns in the heights matrix.
   */
  ncols;
  /**
   * The heights of the heightfield along its local `y` axis,
   * provided as a matrix stored in column-major order.
   */
  heights;
  /**
   * The dimensions of the heightfield's local `x,z` plane.
   */
  scale;
  /**
   * Flags applied to the heightfield.
   */
  flags;
  /**
   * Creates a new heightfield shape.
   *
   * @param nrows − The number of rows in the heights matrix.
   * @param ncols - The number of columns in the heights matrix.
   * @param heights - The heights of the heightfield along its local `y` axis,
   *                  provided as a matrix stored in column-major order.
   * @param scale - The dimensions of the heightfield's local `x,z` plane.
   */
  constructor(nrows, ncols, heights, scale, flags) {
    super();
    this.nrows = nrows;
    this.ncols = ncols;
    this.heights = heights;
    this.scale = scale;
    this.flags = flags;
  }
  intoRaw() {
    let rawScale = VectorOps.intoRaw(this.scale);
    let rawShape = RawShape.heightfield(
      this.nrows,
      this.ncols,
      this.heights,
      rawScale,
      this.flags
    );
    rawScale.free();
    return rawShape;
  }
};
var Cylinder = class extends Shape {
  type = 10 /* Cylinder */;
  /**
   * The radius of the cylinder's basis.
   */
  radius;
  /**
   * The cylinder's half height, along the `y` axis.
   */
  halfHeight;
  /**
   * Creates a new cylinder with the given radius and half-height.
   * @param halfHeight - The balls half-height along the `y` axis.
   * @param radius - The balls radius.
   */
  constructor(halfHeight, radius) {
    super();
    this.halfHeight = halfHeight;
    this.radius = radius;
  }
  intoRaw() {
    return RawShape.cylinder(this.halfHeight, this.radius);
  }
};
var RoundCylinder = class extends Shape {
  type = 14 /* RoundCylinder */;
  /**
   * The radius of the cylinder's basis.
   */
  radius;
  /**
   * The cylinder's half height, along the `y` axis.
   */
  halfHeight;
  /**
   * The radius of the cylinder's rounded edges and vertices.
   */
  borderRadius;
  /**
   * Creates a new cylinder with the given radius and half-height.
   * @param halfHeight - The balls half-height along the `y` axis.
   * @param radius - The balls radius.
   * @param borderRadius - The radius of the borders of this cylinder.
   */
  constructor(halfHeight, radius, borderRadius) {
    super();
    this.borderRadius = borderRadius;
    this.halfHeight = halfHeight;
    this.radius = radius;
  }
  intoRaw() {
    return RawShape.roundCylinder(
      this.halfHeight,
      this.radius,
      this.borderRadius
    );
  }
};
var Cone = class extends Shape {
  type = 11 /* Cone */;
  /**
   * The radius of the cone's basis.
   */
  radius;
  /**
   * The cone's half height, along the `y` axis.
   */
  halfHeight;
  /**
   * Creates a new cone with the given radius and half-height.
   * @param halfHeight - The balls half-height along the `y` axis.
   * @param radius - The balls radius.
   */
  constructor(halfHeight, radius) {
    super();
    this.halfHeight = halfHeight;
    this.radius = radius;
  }
  intoRaw() {
    return RawShape.cone(this.halfHeight, this.radius);
  }
};
var RoundCone = class extends Shape {
  type = 15 /* RoundCone */;
  /**
   * The radius of the cone's basis.
   */
  radius;
  /**
   * The cone's half height, along the `y` axis.
   */
  halfHeight;
  /**
   * The radius of the cylinder's rounded edges and vertices.
   */
  borderRadius;
  /**
   * Creates a new cone with the given radius and half-height.
   * @param halfHeight - The balls half-height along the `y` axis.
   * @param radius - The balls radius.
   * @param borderRadius - The radius of the borders of this cone.
   */
  constructor(halfHeight, radius, borderRadius) {
    super();
    this.halfHeight = halfHeight;
    this.radius = radius;
    this.borderRadius = borderRadius;
  }
  intoRaw() {
    return RawShape.roundCone(
      this.halfHeight,
      this.radius,
      this.borderRadius
    );
  }
};

// gen3d/pipeline/physics_pipeline.ts
var PhysicsPipeline = class {
  raw;
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawPhysicsPipeline();
  }
  step(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, impulseJoints, multibodyJoints, ccdSolver, eventQueue, hooks, surfaces) {
    let rawG = VectorOps.intoRaw(gravity);
    if (!!eventQueue && !!surfaces) {
      this.raw.stepWithSurfaces(
        rawG,
        integrationParameters.raw,
        islands.raw,
        broadPhase.raw,
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        impulseJoints.raw,
        multibodyJoints.raw,
        ccdSolver.raw,
        eventQueue.raw,
        hooks,
        !!hooks ? hooks.filterContactPair : null,
        !!hooks ? hooks.filterIntersectionPair : null,
        surfaces.raw
      );
    } else if (!!eventQueue) {
      this.raw.stepWithEvents(
        rawG,
        integrationParameters.raw,
        islands.raw,
        broadPhase.raw,
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        impulseJoints.raw,
        multibodyJoints.raw,
        ccdSolver.raw,
        eventQueue.raw,
        hooks,
        !!hooks ? hooks.filterContactPair : null,
        !!hooks ? hooks.filterIntersectionPair : null
      );
    } else {
      this.raw.step(
        rawG,
        integrationParameters.raw,
        islands.raw,
        broadPhase.raw,
        narrowPhase.raw,
        bodies.raw,
        colliders.raw,
        impulseJoints.raw,
        multibodyJoints.raw,
        ccdSolver.raw
      );
    }
    rawG.free();
  }
};

// gen3d/pipeline/serialization_pipeline.ts
var SerializationPipeline = class {
  raw;
  /**
   * Release the WASM memory occupied by this serialization pipeline.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawSerializationPipeline();
  }
  /**
   * Serialize a complete physics state into a single byte array.
   * @param gravity - The current gravity affecting the simulation.
   * @param integrationParameters - The integration parameters of the simulation.
   * @param broadPhase - The broad-phase of the simulation.
   * @param narrowPhase - The narrow-phase of the simulation.
   * @param bodies - The rigid-bodies taking part into the simulation.
   * @param colliders - The colliders taking part into the simulation.
   * @param impulseJoints - The impulse joints taking part into the simulation.
   * @param multibodyJoints - The multibody joints taking part into the simulation.
   */
  serializeAll(gravity, integrationParameters, islands, broadPhase, narrowPhase, bodies, colliders, impulseJoints, multibodyJoints) {
    let rawGra = VectorOps.intoRaw(gravity);
    const res = this.raw.serializeAll(
      rawGra,
      integrationParameters.raw,
      islands.raw,
      broadPhase.raw,
      narrowPhase.raw,
      bodies.raw,
      colliders.raw,
      impulseJoints.raw,
      multibodyJoints.raw
    );
    rawGra.free();
    return res;
  }
  /**
   * Deserialize the complete physics state from a single byte array.
   *
   * @param data - The byte array to deserialize.
   */
  deserializeAll(data) {
    return World.fromRaw(this.raw.deserializeAll(data));
  }
};

// gen3d/pipeline/debug_render_pipeline.ts
var DebugRenderBuffers = class {
  /**
   * The lines to render. This is a flat array containing all the lines
   * to render. Each line is described as two consecutive point. Each
   * point is described as two (in 2D) or three (in 3D) consecutive
   * floats. For example, in 2D, the array: `[1, 2, 3, 4, 5, 6, 7, 8]`
   * describes the two segments `[[1, 2], [3, 4]]` and `[[5, 6], [7, 8]]`.
   */
  vertices;
  /**
   * The color buffer. There is one color per vertex, and each color
   * has four consecutive components (in RGBA format).
   */
  colors;
  constructor(vertices, colors) {
    this.vertices = vertices;
    this.colors = colors;
  }
};
var DebugRenderPipeline = class {
  raw;
  vertices;
  colors;
  /**
   * Release the WASM memory occupied by this serialization pipeline.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
    this.vertices = void 0;
    this.colors = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawDebugRenderPipeline();
  }
  render(bodies, colliders, impulse_joints, multibody_joints, narrow_phase, filterFlags, filterPredicate) {
    this.raw.render(
      bodies.raw,
      colliders.raw,
      impulse_joints.raw,
      multibody_joints.raw,
      narrow_phase.raw,
      filterFlags,
      colliders.castClosure(filterPredicate)
    );
    this.vertices = this.raw.vertices();
    this.colors = this.raw.colors();
  }
};

// gen3d/control/character_controller.ts
var CharacterCollision = class {
  /** The collider involved in the collision. Null if the collider no longer exists in the physics world. */
  collider;
  /** The translation delta applied to the character before this collision took place. */
  translationDeltaApplied;
  /** The translation delta the character would move after this collision if there is no other obstacles. */
  translationDeltaRemaining;
  /** The time-of-impact between the character and the obstacles. */
  toi;
  /** The world-space contact point on the collider when the collision happens. */
  witness1;
  /** The local-space contact point on the character when the collision happens. */
  witness2;
  /** The world-space outward contact normal on the collider when the collision happens. */
  normal1;
  /** The local-space outward contact normal on the character when the collision happens. */
  normal2;
};
var KinematicCharacterController = class {
  raw;
  rawCharacterCollision;
  params;
  broadPhase;
  narrowPhase;
  bodies;
  colliders;
  _applyImpulsesToDynamicBodies;
  _characterMass;
  constructor(offset, params, broadPhase, narrowPhase, bodies, colliders) {
    this.params = params;
    this.bodies = bodies;
    this.colliders = colliders;
    this.broadPhase = broadPhase;
    this.narrowPhase = narrowPhase;
    this.raw = new RawKinematicCharacterController(offset);
    this.rawCharacterCollision = new RawCharacterCollision();
    this._applyImpulsesToDynamicBodies = false;
    this._characterMass = null;
  }
  /** @internal */
  free() {
    if (!!this.raw) {
      this.raw.free();
      this.rawCharacterCollision.free();
    }
    this.raw = void 0;
    this.rawCharacterCollision = void 0;
  }
  /**
   * The direction that goes "up". Used to determine where the floor is, and the floor’s angle.
   */
  up() {
    return this.raw.up();
  }
  /**
   * Sets the direction that goes "up". Used to determine where the floor is, and the floor’s angle.
   */
  setUp(vector) {
    let rawVect = VectorOps.intoRaw(vector);
    return this.raw.setUp(rawVect);
    rawVect.free();
  }
  applyImpulsesToDynamicBodies() {
    return this._applyImpulsesToDynamicBodies;
  }
  setApplyImpulsesToDynamicBodies(enabled) {
    this._applyImpulsesToDynamicBodies = enabled;
  }
  /**
   * Returns the custom value of the character mass, if it was set by `this.setCharacterMass`.
   */
  characterMass() {
    return this._characterMass;
  }
  /**
   * Set the mass of the character to be used for impulse resolution if `self.applyImpulsesToDynamicBodies`
   * is set to `true`.
   *
   * If no character mass is set explicitly (or if it is set to `null`) it is automatically assumed to be equal
   * to the mass of the rigid-body the character collider is attached to; or equal to 0 if the character collider
   * isn’t attached to any rigid-body.
   *
   * @param mass - The mass to set.
   */
  setCharacterMass(mass) {
    this._characterMass = mass;
  }
  /**
   * A small gap to preserve between the character and its surroundings.
   *
   * This value should not be too large to avoid visual artifacts, but shouldn’t be too small
   * (must not be zero) to improve numerical stability of the character controller.
   */
  offset() {
    return this.raw.offset();
  }
  /**
   * Sets a small gap to preserve between the character and its surroundings.
   *
   * This value should not be too large to avoid visual artifacts, but shouldn’t be too small
   * (must not be zero) to improve numerical stability of the character controller.
   */
  setOffset(value) {
    this.raw.setOffset(value);
  }
  /// Increase this number if your character appears to get stuck when sliding against surfaces.
  ///
  /// This is a small distance applied to the movement toward the contact normals of shapes hit
  /// by the character controller. This helps shape-casting not getting stuck in an always-penetrating
  /// state during the sliding calculation.
  ///
  /// This value should remain fairly small since it can introduce artificial "bumps" when sliding
  /// along a flat surface.
  normalNudgeFactor() {
    return this.raw.normalNudgeFactor();
  }
  /// Increase this number if your character appears to get stuck when sliding against surfaces.
  ///
  /// This is a small distance applied to the movement toward the contact normals of shapes hit
  /// by the character controller. This helps shape-casting not getting stuck in an always-penetrating
  /// state during the sliding calculation.
  ///
  /// This value should remain fairly small since it can introduce artificial "bumps" when sliding
  /// along a flat surface.
  setNormalNudgeFactor(value) {
    this.raw.setNormalNudgeFactor(value);
  }
  /**
   * Is sliding against obstacles enabled?
   */
  slideEnabled() {
    return this.raw.slideEnabled();
  }
  /**
   * Enable or disable sliding against obstacles.
   */
  setSlideEnabled(enabled) {
    this.raw.setSlideEnabled(enabled);
  }
  /**
   * The maximum step height a character can automatically step over.
   */
  autostepMaxHeight() {
    return this.raw.autostepMaxHeight();
  }
  /**
   * The minimum width of free space that must be available after stepping on a stair.
   */
  autostepMinWidth() {
    return this.raw.autostepMinWidth();
  }
  /**
   * Can the character automatically step over dynamic bodies too?
   */
  autostepIncludesDynamicBodies() {
    return this.raw.autostepIncludesDynamicBodies();
  }
  /**
   * Is automatically stepping over small objects enabled?
   */
  autostepEnabled() {
    return this.raw.autostepEnabled();
  }
  /**
   * Enabled automatically stepping over small objects.
   *
   * @param maxHeight - The maximum step height a character can automatically step over.
   * @param minWidth - The minimum width of free space that must be available after stepping on a stair.
   * @param includeDynamicBodies - Can the character automatically step over dynamic bodies too?
   */
  enableAutostep(maxHeight, minWidth, includeDynamicBodies) {
    this.raw.enableAutostep(maxHeight, minWidth, includeDynamicBodies);
  }
  /**
   * Disable automatically stepping over small objects.
   */
  disableAutostep() {
    return this.raw.disableAutostep();
  }
  /**
   * The maximum angle (radians) between the floor’s normal and the `up` vector that the
   * character is able to climb.
   */
  maxSlopeClimbAngle() {
    return this.raw.maxSlopeClimbAngle();
  }
  /**
   * Sets the maximum angle (radians) between the floor’s normal and the `up` vector that the
   * character is able to climb.
   */
  setMaxSlopeClimbAngle(angle) {
    this.raw.setMaxSlopeClimbAngle(angle);
  }
  /**
   * The minimum angle (radians) between the floor’s normal and the `up` vector before the
   * character starts to slide down automatically.
   */
  minSlopeSlideAngle() {
    return this.raw.minSlopeSlideAngle();
  }
  /**
   * Sets the minimum angle (radians) between the floor’s normal and the `up` vector before the
   * character starts to slide down automatically.
   */
  setMinSlopeSlideAngle(angle) {
    this.raw.setMinSlopeSlideAngle(angle);
  }
  /**
   * If snap-to-ground is enabled, should the character be automatically snapped to the ground if
   * the distance between the ground and its feet are smaller than the specified threshold?
   */
  snapToGroundDistance() {
    return this.raw.snapToGroundDistance();
  }
  /**
   * Enables automatically snapping the character to the ground if the distance between
   * the ground and its feet are smaller than the specified threshold.
   */
  enableSnapToGround(distance) {
    this.raw.enableSnapToGround(distance);
  }
  /**
   * Disables automatically snapping the character to the ground.
   */
  disableSnapToGround() {
    this.raw.disableSnapToGround();
  }
  /**
   * Is automatically snapping the character to the ground enabled?
   */
  snapToGroundEnabled() {
    return this.raw.snapToGroundEnabled();
  }
  /**
   * Computes the movement the given collider is able to execute after hitting and sliding on obstacles.
   *
   * @param collider - The collider to move.
   * @param desiredTranslationDelta - The desired collider movement.
   * @param filterFlags - Flags for excluding whole subsets of colliders from the obstacles taken into account.
   * @param filterGroups - Groups for excluding colliders with incompatible collision groups from the obstacles
   *                       taken into account.
   * @param filterPredicate - Any collider for which this closure returns `false` will be excluded from the
   *                          obstacles taken into account.
   */
  computeColliderMovement(collider, desiredTranslationDelta, filterFlags, filterGroups, filterPredicate) {
    let rawTranslationDelta = VectorOps.intoRaw(desiredTranslationDelta);
    this.raw.computeColliderMovement(
      this.params.dt,
      this.broadPhase.raw,
      this.narrowPhase.raw,
      this.bodies.raw,
      this.colliders.raw,
      collider.handle,
      rawTranslationDelta,
      this._applyImpulsesToDynamicBodies,
      this._characterMass,
      filterFlags,
      filterGroups,
      this.colliders.castClosure(filterPredicate)
    );
    rawTranslationDelta.free();
  }
  /**
   * The movement computed by the last call to `this.computeColliderMovement`.
   */
  computedMovement(target) {
    this.raw.computedMovement(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The result of ground detection computed by the last call to `this.computeColliderMovement`.
   */
  computedGrounded() {
    return this.raw.computedGrounded();
  }
  /**
   * The number of collisions against obstacles detected along the path of the last call
   * to `this.computeColliderMovement`.
   */
  numComputedCollisions() {
    return this.raw.numComputedCollisions();
  }
  /**
   * Returns the collision against one of the obstacles detected along the path of the last
   * call to `this.computeColliderMovement`.
   *
   * @param i - The i-th collision will be returned.
   * @param out - If this argument is set, it will be filled with the collision information.
   */
  computedCollision(i, out) {
    if (!this.raw.computedCollision(i, this.rawCharacterCollision)) {
      return null;
    } else {
      let c = this.rawCharacterCollision;
      out = out ?? new CharacterCollision();
      c.translationDeltaApplied(scratchBuffer);
      out.translationDeltaApplied = VectorOps.fromBuffer(
        scratchBuffer,
        out.translationDeltaApplied
      );
      c.translationDeltaRemaining(scratchBuffer);
      out.translationDeltaRemaining = VectorOps.fromBuffer(
        scratchBuffer,
        out.translationDeltaRemaining
      );
      out.toi = c.toi();
      c.worldWitness1(scratchBuffer);
      out.witness1 = VectorOps.fromBuffer(scratchBuffer, out.witness1);
      c.worldWitness2(scratchBuffer);
      out.witness2 = VectorOps.fromBuffer(scratchBuffer, out.witness2);
      c.worldNormal1(scratchBuffer);
      out.normal1 = VectorOps.fromBuffer(scratchBuffer, out.normal1);
      c.worldNormal2(scratchBuffer);
      out.normal2 = VectorOps.fromBuffer(scratchBuffer, out.normal2);
      out.collider = this.colliders.get(c.handle());
      return out;
    }
  }
};

// gen3d/control/pid_controller.ts
var PidAxesMask = /* @__PURE__ */ ((PidAxesMask3) => {
  PidAxesMask3[PidAxesMask3["None"] = 0] = "None";
  PidAxesMask3[PidAxesMask3["LinX"] = 1] = "LinX";
  PidAxesMask3[PidAxesMask3["LinY"] = 2] = "LinY";
  PidAxesMask3[PidAxesMask3["LinZ"] = 4] = "LinZ";
  PidAxesMask3[PidAxesMask3["AngX"] = 8] = "AngX";
  PidAxesMask3[PidAxesMask3["AngY"] = 16] = "AngY";
  PidAxesMask3[PidAxesMask3["AngZ"] = 32] = "AngZ";
  PidAxesMask3[PidAxesMask3["AllLin"] = 7] = "AllLin";
  PidAxesMask3[PidAxesMask3["AllAng"] = 56] = "AllAng";
  PidAxesMask3[PidAxesMask3["All"] = 63] = "All";
  return PidAxesMask3;
})(PidAxesMask || {});
var PidController = class {
  raw;
  params;
  bodies;
  constructor(params, bodies, kp, ki, kd, axes) {
    this.params = params;
    this.bodies = bodies;
    this.raw = new RawPidController(kp, ki, kd, axes);
  }
  /** @internal */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  setKp(kp, axes) {
    this.raw.set_kp(kp, axes);
  }
  setKi(ki, axes) {
    this.raw.set_kp(ki, axes);
  }
  setKd(kd, axes) {
    this.raw.set_kp(kd, axes);
  }
  setAxes(axes) {
    this.raw.set_axes_mask(axes);
  }
  resetIntegrals() {
    this.raw.reset_integrals();
  }
  applyLinearCorrection(body, targetPosition, targetLinvel) {
    let rawPos = VectorOps.intoRaw(targetPosition);
    let rawVel = VectorOps.intoRaw(targetLinvel);
    this.raw.apply_linear_correction(
      this.params.dt,
      this.bodies.raw,
      body.handle,
      rawPos,
      rawVel
    );
    rawPos.free();
    rawVel.free();
  }
  // #if DIM3
  applyAngularCorrection(body, targetRotation, targetAngVel) {
    let rawPos = RotationOps.intoRaw(targetRotation);
    let rawVel = VectorOps.intoRaw(targetAngVel);
    this.raw.apply_angular_correction(
      this.params.dt,
      this.bodies.raw,
      body.handle,
      rawPos,
      rawVel
    );
    rawPos.free();
    rawVel.free();
  }
  // #endif
  linearCorrection(body, targetPosition, targetLinvel, target) {
    let rawPos = VectorOps.intoRaw(targetPosition);
    let rawVel = VectorOps.intoRaw(targetLinvel);
    this.raw.linear_correction(
      this.params.dt,
      this.bodies.raw,
      body.handle,
      rawPos,
      rawVel,
      scratchBuffer
    );
    rawPos.free();
    rawVel.free();
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #if DIM3
  angularCorrection(body, targetRotation, targetAngVel, target) {
    let rawPos = RotationOps.intoRaw(targetRotation);
    let rawVel = VectorOps.intoRaw(targetAngVel);
    this.raw.angular_correction(
      this.params.dt,
      this.bodies.raw,
      body.handle,
      rawPos,
      rawVel,
      scratchBuffer
    );
    rawPos.free();
    rawVel.free();
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
};

// gen3d/control/ray_cast_vehicle_controller.ts
var DynamicRayCastVehicleController = class {
  raw;
  broadPhase;
  narrowPhase;
  bodies;
  colliders;
  _chassis;
  constructor(chassis, broadPhase, narrowPhase, bodies, colliders) {
    this.raw = new RawDynamicRayCastVehicleController(chassis.handle);
    this.broadPhase = broadPhase;
    this.narrowPhase = narrowPhase;
    this.bodies = bodies;
    this.colliders = colliders;
    this._chassis = chassis;
  }
  /** @internal */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  /**
   * Updates the vehicle’s velocity based on its suspension, engine force, and brake.
   *
   * This directly updates the velocity of its chassis rigid-body.
   *
   * @param dt - Time increment used to integrate forces.
   * @param filterFlags - Flag to exclude categories of objects from the wheels’ ray-cast.
   * @param filterGroups - Only colliders compatible with these groups will be hit by the wheels’ ray-casts.
   * @param filterPredicate - Callback to filter out which collider will be hit by the wheels’ ray-casts.
   */
  updateVehicle(dt, filterFlags, filterGroups, filterPredicate) {
    this.raw.update_vehicle(
      dt,
      this.broadPhase.raw,
      this.narrowPhase.raw,
      this.bodies.raw,
      this.colliders.raw,
      filterFlags,
      filterGroups,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * The current forward speed of the vehicle.
   */
  currentVehicleSpeed() {
    return this.raw.current_vehicle_speed();
  }
  /**
   * The rigid-body used as the chassis.
   */
  chassis() {
    return this._chassis;
  }
  /**
   * The chassis’ local _up_ direction (`0 = x, 1 = y, 2 = z`).
   */
  get indexUpAxis() {
    return this.raw.index_up_axis();
  }
  /**
   * Sets the chassis’ local _up_ direction (`0 = x, 1 = y, 2 = z`).
   */
  set indexUpAxis(axis) {
    this.raw.set_index_up_axis(axis);
  }
  /**
   * The chassis’ local _forward_ direction (`0 = x, 1 = y, 2 = z`).
   */
  get indexForwardAxis() {
    return this.raw.index_forward_axis();
  }
  /**
   * Sets the chassis’ local _forward_ direction (`0 = x, 1 = y, 2 = z`).
   */
  set setIndexForwardAxis(axis) {
    this.raw.set_index_forward_axis(axis);
  }
  /**
   * Adds a new wheel attached to this vehicle.
   * @param chassisConnectionCs  - The position of the wheel relative to the chassis.
   * @param directionCs - The direction of the wheel’s suspension, relative to the chassis. The ray-casting will
   *                      happen following this direction to detect the ground.
   * @param axleCs - The wheel’s axle axis, relative to the chassis.
   * @param suspensionRestLength - The rest length of the wheel’s suspension spring.
   * @param radius - The wheel’s radius.
   */
  addWheel(chassisConnectionCs, directionCs, axleCs, suspensionRestLength, radius) {
    let rawChassisConnectionCs = VectorOps.intoRaw(chassisConnectionCs);
    let rawDirectionCs = VectorOps.intoRaw(directionCs);
    let rawAxleCs = VectorOps.intoRaw(axleCs);
    this.raw.add_wheel(
      rawChassisConnectionCs,
      rawDirectionCs,
      rawAxleCs,
      suspensionRestLength,
      radius
    );
    rawChassisConnectionCs.free();
    rawDirectionCs.free();
    rawAxleCs.free();
  }
  /**
   * The number of wheels attached to this vehicle.
   */
  numWheels() {
    return this.raw.num_wheels();
  }
  /*
   *
   * Access to wheel properties.
   *
   */
  /*
   * Getters + setters
   */
  /**
   * The position of the i-th wheel, relative to the chassis.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelChassisConnectionPointCs(i, target) {
    const exists = this.raw.wheel_chassis_connection_point_cs(
      i,
      scratchBuffer
    );
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   * Sets the position of the i-th wheel, relative to the chassis.
   */
  setWheelChassisConnectionPointCs(i, value) {
    let rawValue = VectorOps.intoRaw(value);
    this.raw.set_wheel_chassis_connection_point_cs(i, rawValue);
    rawValue.free();
  }
  /**
   * The rest length of the i-th wheel’s suspension spring.
   */
  wheelSuspensionRestLength(i) {
    return this.raw.wheel_suspension_rest_length(i);
  }
  /**
   * Sets the rest length of the i-th wheel’s suspension spring.
   */
  setWheelSuspensionRestLength(i, value) {
    this.raw.set_wheel_suspension_rest_length(i, value);
  }
  /**
   * The maximum distance the i-th wheel suspension can travel before and after its resting length.
   */
  wheelMaxSuspensionTravel(i) {
    return this.raw.wheel_max_suspension_travel(i);
  }
  /**
   * Sets the maximum distance the i-th wheel suspension can travel before and after its resting length.
   */
  setWheelMaxSuspensionTravel(i, value) {
    this.raw.set_wheel_max_suspension_travel(i, value);
  }
  /**
   * The i-th wheel’s radius.
   */
  wheelRadius(i) {
    return this.raw.wheel_radius(i);
  }
  /**
   * Sets the i-th wheel’s radius.
   */
  setWheelRadius(i, value) {
    this.raw.set_wheel_radius(i, value);
  }
  /**
   * The i-th wheel’s suspension stiffness.
   *
   * Increase this value if the suspension appears to not push the vehicle strong enough.
   */
  wheelSuspensionStiffness(i) {
    return this.raw.wheel_suspension_stiffness(i);
  }
  /**
   * Sets the i-th wheel’s suspension stiffness.
   *
   * Increase this value if the suspension appears to not push the vehicle strong enough.
   */
  setWheelSuspensionStiffness(i, value) {
    this.raw.set_wheel_suspension_stiffness(i, value);
  }
  /**
   * The i-th wheel’s suspension’s damping when it is being compressed.
   */
  wheelSuspensionCompression(i) {
    return this.raw.wheel_suspension_compression(i);
  }
  /**
   * The i-th wheel’s suspension’s damping when it is being compressed.
   */
  setWheelSuspensionCompression(i, value) {
    this.raw.set_wheel_suspension_compression(i, value);
  }
  /**
   * The i-th wheel’s suspension’s damping when it is being released.
   *
   * Increase this value if the suspension appears to overshoot.
   */
  wheelSuspensionRelaxation(i) {
    return this.raw.wheel_suspension_relaxation(i);
  }
  /**
   * Sets the i-th wheel’s suspension’s damping when it is being released.
   *
   * Increase this value if the suspension appears to overshoot.
   */
  setWheelSuspensionRelaxation(i, value) {
    this.raw.set_wheel_suspension_relaxation(i, value);
  }
  /**
   * The maximum force applied by the i-th wheel’s suspension.
   */
  wheelMaxSuspensionForce(i) {
    return this.raw.wheel_max_suspension_force(i);
  }
  /**
   * Sets the maximum force applied by the i-th wheel’s suspension.
   */
  setWheelMaxSuspensionForce(i, value) {
    this.raw.set_wheel_max_suspension_force(i, value);
  }
  /**
   * The maximum amount of braking impulse applied on the i-th wheel to slow down the vehicle.
   */
  wheelBrake(i) {
    return this.raw.wheel_brake(i);
  }
  /**
   * Set the maximum amount of braking impulse applied on the i-th wheel to slow down the vehicle.
   */
  setWheelBrake(i, value) {
    this.raw.set_wheel_brake(i, value);
  }
  /**
   * The steering angle (radians) for the i-th wheel.
   */
  wheelSteering(i) {
    return this.raw.wheel_steering(i);
  }
  /**
   * Sets the steering angle (radians) for the i-th wheel.
   */
  setWheelSteering(i, value) {
    this.raw.set_wheel_steering(i, value);
  }
  /**
   * The forward force applied by the i-th wheel on the chassis.
   */
  wheelEngineForce(i) {
    return this.raw.wheel_engine_force(i);
  }
  /**
   * Sets the forward force applied by the i-th wheel on the chassis.
   */
  setWheelEngineForce(i, value) {
    this.raw.set_wheel_engine_force(i, value);
  }
  /**
   * The direction of the i-th wheel’s suspension, relative to the chassis.
   *
   * The ray-casting will happen following this direction to detect the ground.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelDirectionCs(i, target) {
    const exists = this.raw.wheel_direction_cs(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   * Sets the direction of the i-th wheel’s suspension, relative to the chassis.
   *
   * The ray-casting will happen following this direction to detect the ground.
   */
  setWheelDirectionCs(i, value) {
    let rawValue = VectorOps.intoRaw(value);
    this.raw.set_wheel_direction_cs(i, rawValue);
    rawValue.free();
  }
  /**
   * The i-th wheel’s axle axis, relative to the chassis.
   *
   * The axis index defined as 0 = X, 1 = Y, 2 = Z.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelAxleCs(i, target) {
    const exists = this.raw.wheel_axle_cs(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   * Sets the i-th wheel’s axle axis, relative to the chassis.
   *
   * The axis index defined as 0 = X, 1 = Y, 2 = Z.
   */
  setWheelAxleCs(i, value) {
    let rawValue = VectorOps.intoRaw(value);
    this.raw.set_wheel_axle_cs(i, rawValue);
    rawValue.free();
  }
  /**
   * Parameter controlling how much traction the tire has.
   *
   * The larger the value, the more instantaneous braking will happen (with the risk of
   * causing the vehicle to flip if it’s too strong).
   */
  wheelFrictionSlip(i) {
    return this.raw.wheel_friction_slip(i);
  }
  /**
   * Sets the parameter controlling how much traction the tire has.
   *
   * The larger the value, the more instantaneous braking will happen (with the risk of
   * causing the vehicle to flip if it’s too strong).
   */
  setWheelFrictionSlip(i, value) {
    this.raw.set_wheel_friction_slip(i, value);
  }
  /**
   * The multiplier of friction between a tire and the collider it’s on top of.
   *
   * The larger the value, the stronger side friction will be.
   */
  wheelSideFrictionStiffness(i) {
    return this.raw.wheel_side_friction_stiffness(i);
  }
  /**
   * The multiplier of friction between a tire and the collider it’s on top of.
   *
   * The larger the value, the stronger side friction will be.
   */
  setWheelSideFrictionStiffness(i, value) {
    this.raw.set_wheel_side_friction_stiffness(i, value);
  }
  /*
   * Getters only.
   */
  /**
   *  The i-th wheel’s current rotation angle (radians) on its axle.
   */
  wheelRotation(i) {
    return this.raw.wheel_rotation(i);
  }
  /**
   *  The forward impulses applied by the i-th wheel on the chassis.
   */
  wheelForwardImpulse(i) {
    return this.raw.wheel_forward_impulse(i);
  }
  /**
   *  The side impulses applied by the i-th wheel on the chassis.
   */
  wheelSideImpulse(i) {
    return this.raw.wheel_side_impulse(i);
  }
  /**
   *  The force applied by the i-th wheel suspension.
   */
  wheelSuspensionForce(i) {
    return this.raw.wheel_suspension_force(i);
  }
  /**
   *  The (world-space) contact normal between the i-th wheel and the floor.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelContactNormal(i, target) {
    const exists = this.raw.wheel_contact_normal_ws(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   *  The (world-space) point hit by the wheel’s ray-cast for the i-th wheel.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelContactPoint(i, target) {
    const exists = this.raw.wheel_contact_point_ws(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   *  The suspension length for the i-th wheel.
   */
  wheelSuspensionLength(i) {
    return this.raw.wheel_suspension_length(i);
  }
  /**
   *  The (world-space) starting point of the ray-cast for the i-th wheel.
   *
   * @param {number} i
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  wheelHardPoint(i, target) {
    const exists = this.raw.wheel_hard_point_ws(i, scratchBuffer);
    return exists ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   *  Is the i-th wheel in contact with the ground?
   */
  wheelIsInContact(i) {
    return this.raw.wheel_is_in_contact(i);
  }
  /**
   *  The collider hit by the ray-cast for the i-th wheel.
   */
  wheelGroundObject(i) {
    return this.colliders.get(this.raw.wheel_ground_object(i));
  }
};

// gen3d/pipeline/world.ts
var World = class _World {
  gravity;
  integrationParameters;
  islands;
  broadPhase;
  narrowPhase;
  bodies;
  colliders;
  impulseJoints;
  multibodyJoints;
  ccdSolver;
  physicsPipeline;
  serializationPipeline;
  debugRenderPipeline;
  characterControllers;
  pidControllers;
  // #if DIM3
  vehicleControllers;
  // #endif
  /**
   * Release the WASM memory occupied by this physics world.
   *
   * All the fields of this physics world will be freed as well,
   * so there is no need to call their `.free()` methods individually.
   */
  free() {
    this.integrationParameters.free();
    this.islands.free();
    this.broadPhase.free();
    this.narrowPhase.free();
    this.bodies.free();
    this.colliders.free();
    this.impulseJoints.free();
    this.multibodyJoints.free();
    this.ccdSolver.free();
    this.physicsPipeline.free();
    this.serializationPipeline.free();
    this.debugRenderPipeline.free();
    this.characterControllers.forEach((controller) => controller.free());
    this.pidControllers.forEach((controller) => controller.free());
    this.vehicleControllers.forEach((controller) => controller.free());
    this.integrationParameters = void 0;
    this.islands = void 0;
    this.broadPhase = void 0;
    this.narrowPhase = void 0;
    this.bodies = void 0;
    this.colliders = void 0;
    this.ccdSolver = void 0;
    this.impulseJoints = void 0;
    this.multibodyJoints = void 0;
    this.physicsPipeline = void 0;
    this.serializationPipeline = void 0;
    this.debugRenderPipeline = void 0;
    this.characterControllers = void 0;
    this.pidControllers = void 0;
    this.vehicleControllers = void 0;
  }
  constructor(gravity, rawIntegrationParameters, rawIslands, rawBroadPhase, rawNarrowPhase, rawBodies, rawColliders, rawImpulseJoints, rawMultibodyJoints, rawCCDSolver, rawPhysicsPipeline, rawSerializationPipeline, rawDebugRenderPipeline) {
    this.gravity = gravity;
    this.integrationParameters = new IntegrationParameters(
      rawIntegrationParameters
    );
    this.islands = new IslandManager(rawIslands);
    this.broadPhase = new BroadPhase(rawBroadPhase);
    this.narrowPhase = new NarrowPhase(rawNarrowPhase);
    this.bodies = new RigidBodySet(rawBodies);
    this.colliders = new ColliderSet(rawColliders);
    this.impulseJoints = new ImpulseJointSet(rawImpulseJoints);
    this.multibodyJoints = new MultibodyJointSet(rawMultibodyJoints);
    this.ccdSolver = new CCDSolver(rawCCDSolver);
    this.physicsPipeline = new PhysicsPipeline(rawPhysicsPipeline);
    this.serializationPipeline = new SerializationPipeline(
      rawSerializationPipeline
    );
    this.debugRenderPipeline = new DebugRenderPipeline(
      rawDebugRenderPipeline
    );
    this.characterControllers = /* @__PURE__ */ new Set();
    this.pidControllers = /* @__PURE__ */ new Set();
    this.vehicleControllers = /* @__PURE__ */ new Set();
    this.impulseJoints.finalizeDeserialization(this.bodies);
    this.bodies.finalizeDeserialization(this.colliders);
    this.colliders.finalizeDeserialization(this.bodies);
  }
  static fromRaw(raw) {
    if (!raw) return null;
    return new _World(
      VectorOps.fromRaw(raw.takeGravity()),
      raw.takeIntegrationParameters(),
      raw.takeIslandManager(),
      raw.takeBroadPhase(),
      raw.takeNarrowPhase(),
      raw.takeBodies(),
      raw.takeColliders(),
      raw.takeImpulseJoints(),
      raw.takeMultibodyJoints()
    );
  }
  /**
   * Takes a snapshot of this world.
   *
   * Use `World.restoreSnapshot` to create a new physics world with a state identical to
   * the state when `.takeSnapshot()` is called.
   */
  takeSnapshot() {
    return this.serializationPipeline.serializeAll(
      this.gravity,
      this.integrationParameters,
      this.islands,
      this.broadPhase,
      this.narrowPhase,
      this.bodies,
      this.colliders,
      this.impulseJoints,
      this.multibodyJoints
    );
  }
  /**
   * Creates a new physics world from a snapshot.
   *
   * This new physics world will be an identical copy of the snapshoted physics world.
   */
  static restoreSnapshot(data) {
    let deser = new SerializationPipeline();
    return deser.deserializeAll(data);
  }
  /**
   * Computes all the lines (and their colors) needed to render the scene.
   *
   * @param filterFlags - Flags for excluding whole subsets of colliders from rendering.
   * @param filterPredicate - Any collider for which this closure returns `false` will be excluded from the
   *                          debug rendering.
   */
  debugRender(filterFlags, filterPredicate) {
    this.debugRenderPipeline.render(
      this.bodies,
      this.colliders,
      this.impulseJoints,
      this.multibodyJoints,
      this.narrowPhase,
      filterFlags,
      filterPredicate
    );
    return new DebugRenderBuffers(
      this.debugRenderPipeline.vertices,
      this.debugRenderPipeline.colors
    );
  }
  /**
   * Advance the simulation by one time step.
   *
   * All events generated by the physics engine are ignored.
   *
   * @param EventQueue - (optional) structure responsible for collecting
   *   events generated by the physics engine.
   * @param surfaces - (optional, BaseHalf 0003) the table of contact surfaces whose hook sets the friction and the
   *   surfaces' speeds of the contacts of the colliders that ask it; taken with an event queue.
   */
  step(eventQueue, hooks, surfaces) {
    this.physicsPipeline.step(
      this.gravity,
      this.integrationParameters,
      this.islands,
      this.broadPhase,
      this.narrowPhase,
      this.bodies,
      this.colliders,
      this.impulseJoints,
      this.multibodyJoints,
      this.ccdSolver,
      eventQueue,
      hooks,
      surfaces
    );
  }
  /**
   * Update colliders positions after rigid-bodies moved.
   *
   * When a rigid-body moves, the positions of the colliders attached to it need to be updated. This update is
   * generally automatically done at the beginning and the end of each simulation step with World.step.
   * If the positions need to be updated without running a simulation step this method can be called manually.
   */
  propagateModifiedBodyPositionsToColliders() {
    this.bodies.raw.propagateModifiedBodyPositionsToColliders(
      this.colliders.raw
    );
  }
  // TODO: This needs to trigger a broad-phase update but without emitting collision events?
  // /**
  //  * Ensure subsequent scene queries take into account the collider positions set before this method is called.
  //  *
  //  * This does not step the physics simulation forward.
  //  */
  // public updateSceneQueries() {
  //     this.propagateModifiedBodyPositionsToColliders();
  //     this.queryPipeline.update(this.colliders);
  // }
  /**
   * The current simulation timestep.
   */
  get timestep() {
    return this.integrationParameters.dt;
  }
  /**
   * Sets the new simulation timestep.
   *
   * The simulation timestep governs by how much the physics state of the world will
   * be integrated. A simulation timestep should:
   * - be as small as possible. Typical values evolve around 0.016 (assuming the chosen unit is milliseconds,
   * corresponds to the time between two frames of a game running at 60FPS).
   * - not vary too much during the course of the simulation. A timestep with large variations may
   * cause instabilities in the simulation.
   *
   * @param dt - The timestep length, in seconds.
   */
  set timestep(dt) {
    this.integrationParameters.dt = dt;
  }
  /**
   * The approximate size of most dynamic objects in the scene.
   *
   * See the documentation of the `World.lengthUnit` setter for further details.
   */
  get lengthUnit() {
    return this.integrationParameters.lengthUnit;
  }
  /**
   * The approximate size of most dynamic objects in the scene.
   *
   * This value is used internally to estimate some length-based tolerance. In particular, the
   * values `IntegrationParameters.allowedLinearError`,
   * `IntegrationParameters.maxPenetrationCorrection`,
   * `IntegrationParameters.predictionDistance`, `RigidBodyActivation.linearThreshold`
   * are scaled by this value implicitly.
   *
   * This value can be understood as the number of units-per-meter in your physical world compared
   * to a human-sized world in meter. For example, in a 2d game, if your typical object size is 100
   * pixels, set the `[`Self::length_unit`]` parameter to 100.0. The physics engine will interpret
   * it as if 100 pixels is equivalent to 1 meter in its various internal threshold.
   * (default `1.0`).
   */
  set lengthUnit(unitsPerMeter) {
    this.integrationParameters.lengthUnit = unitsPerMeter;
  }
  /**
   * The number of solver iterations run by the constraints solver for calculating forces (default: `4`).
   */
  get numSolverIterations() {
    return this.integrationParameters.numSolverIterations;
  }
  /**
   * Sets the number of solver iterations run by the constraints solver for calculating forces (default: `4`).
   *
   * The greater this value is, the most rigid and realistic the physics simulation will be.
   * However a greater number of iterations is more computationally intensive.
   *
   * @param niter - The new number of solver iterations.
   */
  set numSolverIterations(niter) {
    this.integrationParameters.numSolverIterations = niter;
  }
  /**
   * Number of internal Project Gauss Seidel (PGS) iterations run at each solver iteration (default: `1`).
   */
  get numInternalPgsIterations() {
    return this.integrationParameters.numInternalPgsIterations;
  }
  /**
   * Sets the Number of internal Project Gauss Seidel (PGS) iterations run at each solver iteration (default: `1`).
   *
   * Increasing this parameter will improve stability of the simulation. It will have a lesser effect than
   * increasing `numSolverIterations` but is also less computationally expensive.
   *
   * @param niter - The new number of internal PGS iterations.
   */
  set numInternalPgsIterations(niter) {
    this.integrationParameters.numInternalPgsIterations = niter;
  }
  /**
   * The number of substeps continuous collision-detection can run (default: `1`).
   */
  get maxCcdSubsteps() {
    return this.integrationParameters.maxCcdSubsteps;
  }
  /**
   * Sets the number of substeps continuous collision-detection can run (default: `1`).
   *
   * CCD operates using a "motion clamping" mechanism where all fast-moving object trajectories will
   * be truncated to their first impact on their path. The number of CCD substeps beyond 1 indicate how
   * many times that trajectory will be updated and continued after a hit. This can results in smoother
   * paths, but at a significant computational cost.
   *
   * @param niter - The new maximum number of CCD substeps. Setting to `0` disables CCD entirely.
   */
  set maxCcdSubsteps(substeps) {
    this.integrationParameters.maxCcdSubsteps = substeps;
  }
  /**
   * Creates a new rigid-body from the given rigid-body descriptor.
   *
   * @param body - The description of the rigid-body to create.
   */
  createRigidBody(body) {
    return this.bodies.createRigidBody(this.colliders, body);
  }
  /**
   * Creates a new character controller.
   *
   * @param offset - The artificial gap added between the character’s chape and its environment.
   */
  createCharacterController(offset) {
    let controller = new KinematicCharacterController(
      offset,
      this.integrationParameters,
      this.broadPhase,
      this.narrowPhase,
      this.bodies,
      this.colliders
    );
    this.characterControllers.add(controller);
    return controller;
  }
  /**
   * Removes a character controller from this world.
   *
   * @param controller - The character controller to remove.
   */
  removeCharacterController(controller) {
    this.characterControllers.delete(controller);
    controller.free();
  }
  /**
   * Creates a new PID (Proportional-Integral-Derivative) controller.
   *
   * @param kp - The Proportional gain applied to the instantaneous linear position errors.
   *             This is usually set to a multiple of the inverse of simulation step time
   *             (e.g. `60` if the delta-time is `1.0 / 60.0`).
   * @param ki - The linear gain applied to the Integral part of the PID controller.
   * @param kd - The Derivative gain applied to the instantaneous linear velocity errors.
   *             This is usually set to a value in `[0.0, 1.0]` where `0.0` implies no damping
   *             (no correction of velocity errors) and `1.0` implies complete damping (velocity errors
   *             are corrected in a single simulation step).
   * @param axes - The axes affected by this controller.
   *               Only coordinate axes with a bit flags set to `true` will be taken into
   *               account when calculating the errors and corrections.
   */
  createPidController(kp, ki, kd, axes) {
    let controller = new PidController(
      this.integrationParameters,
      this.bodies,
      kp,
      ki,
      kd,
      axes
    );
    this.pidControllers.add(controller);
    return controller;
  }
  /**
   * Removes a PID controller from this world.
   *
   * @param controller - The PID controller to remove.
   */
  removePidController(controller) {
    this.pidControllers.delete(controller);
    controller.free();
  }
  // #if DIM3
  /**
   * Creates a new vehicle controller.
   *
   * @param chassis - The rigid-body used as the chassis of the vehicle controller. When the vehicle
   *                  controller is updated, it will change directly the rigid-body’s velocity. This
   *                  rigid-body must be a dynamic or kinematic-velocity-based rigid-body.
   */
  createVehicleController(chassis) {
    let controller = new DynamicRayCastVehicleController(
      chassis,
      this.broadPhase,
      this.narrowPhase,
      this.bodies,
      this.colliders
    );
    this.vehicleControllers.add(controller);
    return controller;
  }
  /**
   * Removes a vehicle controller from this world.
   *
   * @param controller - The vehicle controller to remove.
   */
  removeVehicleController(controller) {
    this.vehicleControllers.delete(controller);
    controller.free();
  }
  // #endif
  /**
   * Creates a new collider.
   *
   * @param desc - The description of the collider.
   * @param parent - The rigid-body this collider is attached to.
   */
  createCollider(desc, parent) {
    let parentHandle = parent ? parent.handle : void 0;
    return this.colliders.createCollider(this.bodies, desc, parentHandle);
  }
  /**
   * Creates a new impulse joint from the given joint descriptor.
   *
   * @param params - The description of the joint to create.
   * @param parent1 - The first rigid-body attached to this joint.
   * @param parent2 - The second rigid-body attached to this joint.
   * @param wakeUp - Should the attached rigid-bodies be awakened?
   */
  createImpulseJoint(params, parent1, parent2, wakeUp) {
    return this.impulseJoints.createJoint(
      this.bodies,
      params,
      parent1.handle,
      parent2.handle,
      wakeUp
    );
  }
  /**
   * Creates a new multibody joint from the given joint descriptor.
   *
   * @param params - The description of the joint to create.
   * @param parent1 - The first rigid-body attached to this joint.
   * @param parent2 - The second rigid-body attached to this joint.
   * @param wakeUp - Should the attached rigid-bodies be awakened?
   */
  createMultibodyJoint(params, parent1, parent2, wakeUp) {
    return this.multibodyJoints.createJoint(
      params,
      parent1.handle,
      parent2.handle,
      wakeUp
    );
  }
  /**
   * Retrieves a rigid-body from its handle.
   *
   * @param handle - The integer handle of the rigid-body to retrieve.
   */
  getRigidBody(handle) {
    return this.bodies.get(handle);
  }
  /**
   * Retrieves a collider from its handle.
   *
   * @param handle - The integer handle of the collider to retrieve.
   */
  getCollider(handle) {
    return this.colliders.get(handle);
  }
  /**
   * Retrieves an impulse joint from its handle.
   *
   * @param handle - The integer handle of the impulse joint to retrieve.
   */
  getImpulseJoint(handle) {
    return this.impulseJoints.get(handle);
  }
  /**
   * Retrieves an multibody joint from its handle.
   *
   * @param handle - The integer handle of the multibody joint to retrieve.
   */
  getMultibodyJoint(handle) {
    return this.multibodyJoints.get(handle);
  }
  /**
   * Removes the given rigid-body from this physics world.
   *
   * This will remove this rigid-body as well as all its attached colliders and joints.
   * Every other bodies touching or attached by joints to this rigid-body will be woken-up.
   *
   * @param body - The rigid-body to remove.
   */
  removeRigidBody(body) {
    if (this.bodies) {
      this.bodies.remove(
        body.handle,
        this.islands,
        this.colliders,
        this.impulseJoints,
        this.multibodyJoints
      );
    }
  }
  /**
   * Removes the given collider from this physics world.
   *
   * @param collider - The collider to remove.
   * @param wakeUp - If set to `true`, the rigid-body this collider is attached to will be awaken.
   */
  removeCollider(collider, wakeUp) {
    if (this.colliders) {
      this.colliders.remove(
        collider.handle,
        this.islands,
        this.bodies,
        wakeUp
      );
    }
  }
  /**
   * Removes the given impulse joint from this physics world.
   *
   * @param joint - The impulse joint to remove.
   * @param wakeUp - If set to `true`, the rigid-bodies attached by this joint will be awaken.
   */
  removeImpulseJoint(joint, wakeUp) {
    if (this.impulseJoints) {
      this.impulseJoints.remove(joint.handle, wakeUp);
    }
  }
  /**
   * Removes the given multibody joint from this physics world.
   *
   * @param joint - The multibody joint to remove.
   * @param wakeUp - If set to `true`, the rigid-bodies attached by this joint will be awaken.
   */
  removeMultibodyJoint(joint, wakeUp) {
    if (this.impulseJoints) {
      this.multibodyJoints.remove(joint.handle, wakeUp);
    }
  }
  /**
   * Applies the given closure to each collider managed by this physics world.
   *
   * @param f(collider) - The function to apply to each collider managed by this physics world. Called as `f(collider)`.
   */
  forEachCollider(f) {
    this.colliders.forEach(f);
  }
  /**
   * Applies the given closure to each rigid-body managed by this physics world.
   *
   * @param f(body) - The function to apply to each rigid-body managed by this physics world. Called as `f(collider)`.
   */
  forEachRigidBody(f) {
    this.bodies.forEach(f);
  }
  /**
   * Applies the given closure to each active rigid-body managed by this physics world.
   *
   * After a short time of inactivity, a rigid-body is automatically deactivated ("asleep") by
   * the physics engine in order to save computational power. A sleeping rigid-body never moves
   * unless it is moved manually by the user.
   *
   * @param f - The function to apply to each active rigid-body managed by this physics world. Called as `f(collider)`.
   */
  forEachActiveRigidBody(f) {
    this.bodies.forEachActiveRigidBody(this.islands, f);
  }
  /**
   * Find the closest intersection between a ray and the physics world.
   *
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   * @param filter - The callback to filter out which collider will be hit.
   */
  castRay(ray, maxToi, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    return this.broadPhase.castRay(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      ray,
      maxToi,
      solid,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Find the closest intersection between a ray and the physics world.
   *
   * This also computes the normal at the hit point.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   */
  castRayAndGetNormal(ray, maxToi, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    return this.broadPhase.castRayAndGetNormal(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      ray,
      maxToi,
      solid,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Cast a ray and collects all the intersections between a ray and the scene.
   *
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @param groups - Used to filter the colliders that can or cannot be hit by the ray.
   * @param callback - The callback called once per hit (in no particular order) between a ray and a collider.
   *   If this callback returns `false`, then the cast will stop and no further hits will be detected/reported.
   */
  intersectionsWithRay(ray, maxToi, solid, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    this.broadPhase.intersectionsWithRay(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      ray,
      maxToi,
      solid,
      callback,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Gets the handle of up to one collider intersecting the given shape.
   *
   * @param shapePos - The position of the shape used for the intersection test.
   * @param shapeRot - The orientation of the shape used for the intersection test.
   * @param shape - The shape used for the intersection test.
   * @param groups - The bit groups and filter associated to the ray, in order to only
   *   hit the colliders with collision groups compatible with the ray's group.
   */
  intersectionWithShape(shapePos, shapeRot, shape, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    let handle = this.broadPhase.intersectionWithShape(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      shapePos,
      shapeRot,
      shape,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
    return handle != null ? this.colliders.get(handle) : null;
  }
  /**
   * Find the projection of a point on the closest collider.
   *
   * @param point - The point to project.
   * @param solid - If this is set to `true` then the collider shapes are considered to
   *   be plain (if the point is located inside of a plain shape, its projection is the point
   *   itself). If it is set to `false` the collider shapes are considered to be hollow
   *   (if the point is located inside of an hollow shape, it is projected on the shape's
   *   boundary).
   * @param groups - The bit groups and filter associated to the point to project, in order to only
   *   project on colliders with collision groups compatible with the ray's group.
   */
  projectPoint(point, solid, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    return this.broadPhase.projectPoint(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      point,
      solid,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Find the projection of a point on the closest collider.
   *
   * @param point - The point to project.
   * @param groups - The bit groups and filter associated to the point to project, in order to only
   *   project on colliders with collision groups compatible with the ray's group.
   */
  projectPointAndGetFeature(point, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    return this.broadPhase.projectPointAndGetFeature(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      point,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Find all the colliders containing the given point.
   *
   * @param point - The point used for the containment test.
   * @param groups - The bit groups and filter associated to the point to test, in order to only
   *   test on colliders with collision groups compatible with the ray's group.
   * @param callback - A function called with the handles of each collider with a shape
   *   containing the `point`.
   */
  intersectionsWithPoint(point, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    this.broadPhase.intersectionsWithPoint(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      point,
      this.colliders.castClosure(callback),
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Casts a shape at a constant linear velocity and retrieve the first collider it hits.
   * This is similar to ray-casting except that we are casting a whole shape instead of
   * just a point (the ray origin).
   *
   * @param shapePos - The initial position of the shape to cast.
   * @param shapeRot - The initial rotation of the shape to cast.
   * @param shapeVel - The constant velocity of the shape to cast (i.e. the cast direction).
   * @param shape - The shape to cast.
   * @param targetDistance − If the shape moves closer to this distance from a collider, a hit
   *                         will be returned.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the distance traveled by the shape to `shapeVel.norm() * maxToi`.
   * @param stopAtPenetration - If set to `false`, the linear shape-cast won’t immediately stop if
   *   the shape is penetrating another shape at its starting point **and** its trajectory is such
   *   that it’s on a path to exit that penetration state.
   * @param groups - The bit groups and filter associated to the shape to cast, in order to only
   *   test on colliders with collision groups compatible with this group.
   */
  castShape(shapePos, shapeRot, shapeVel, shape, targetDistance, maxToi, stopAtPenetration, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    return this.broadPhase.castShape(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      shapePos,
      shapeRot,
      shapeVel,
      shape,
      targetDistance,
      maxToi,
      stopAtPenetration,
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Retrieve all the colliders intersecting the given shape.
   *
   * @param shapePos - The position of the shape to test.
   * @param shapeRot - The orientation of the shape to test.
   * @param shape - The shape to test.
   * @param groups - The bit groups and filter associated to the shape to test, in order to only
   *   test on colliders with collision groups compatible with this group.
   * @param callback - A function called with the handles of each collider intersecting the `shape`.
   */
  intersectionsWithShape(shapePos, shapeRot, shape, callback, filterFlags, filterGroups, filterExcludeCollider, filterExcludeRigidBody, filterPredicate) {
    this.broadPhase.intersectionsWithShape(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      shapePos,
      shapeRot,
      shape,
      this.colliders.castClosure(callback),
      filterFlags,
      filterGroups,
      filterExcludeCollider ? filterExcludeCollider.handle : null,
      filterExcludeRigidBody ? filterExcludeRigidBody.handle : null,
      this.colliders.castClosure(filterPredicate)
    );
  }
  /**
   * Finds the handles of all the colliders with an AABB intersecting the given AABB.
   *
   * @param aabbCenter - The center of the AABB to test.
   * @param aabbHalfExtents - The half-extents of the AABB to test.
   * @param callback - The callback that will be called with the handles of all the colliders
   *                   currently intersecting the given AABB.
   */
  collidersWithAabbIntersectingAabb(aabbCenter, aabbHalfExtents, callback) {
    this.broadPhase.collidersWithAabbIntersectingAabb(
      this.narrowPhase,
      this.bodies,
      this.colliders,
      aabbCenter,
      aabbHalfExtents,
      this.colliders.castClosure(callback)
    );
  }
  /**
   * Enumerates all the colliders potentially in contact with the given collider.
   *
   * @param collider1 - The second collider involved in the contact.
   * @param f - Closure that will be called on each collider that is in contact with `collider1`.
   */
  contactPairsWith(collider1, f) {
    this.narrowPhase.contactPairsWith(
      collider1.handle,
      this.colliders.castClosure(f)
    );
  }
  /**
   * Enumerates all the colliders intersecting the given colliders, assuming one of them
   * is a sensor.
   */
  intersectionPairsWith(collider1, f) {
    this.narrowPhase.intersectionPairsWith(
      collider1.handle,
      this.colliders.castClosure(f)
    );
  }
  /**
   * Iterates through all the contact manifolds between the given pair of colliders.
   *
   * @param collider1 - The first collider involved in the contact.
   * @param collider2 - The second collider involved in the contact.
   * @param f - Closure that will be called on each contact manifold between the two colliders. If the second argument
   *            passed to this closure is `true`, then the contact manifold data is flipped, i.e., methods like `localNormal1`
   *            actually apply to the `collider2` and fields like `localNormal2` apply to the `collider1`.
   */
  contactPair(collider1, collider2, f) {
    this.narrowPhase.contactPair(
      collider1.handle,
      collider2.handle,
      this.bodies,
      f
    );
  }
  /**
   * Returns `true` if `collider1` and `collider2` intersect and at least one of them is a sensor.
   * @param collider1 − The first collider involved in the intersection.
   * @param collider2 − The second collider involved in the intersection.
   */
  intersectionPair(collider1, collider2) {
    return this.narrowPhase.intersectionPair(
      collider1.handle,
      collider2.handle
    );
  }
  /**
   * Sets whether internal performance profiling is enabled (default: false).
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  set profilerEnabled(enabled) {
    this.physicsPipeline.raw.set_profiler_enabled(enabled);
  }
  /**
   * Indicates if the internal performance profiling is enabled.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  get profilerEnabled() {
    return this.physicsPipeline.raw.is_profiler_enabled();
  }
  /**
   * The time spent in milliseconds by the last step to run the entire simulation step.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingStep() {
    return this.physicsPipeline.raw.timing_step();
  }
  /**
   * The time spent in milliseconds by the last step to run the collision-detection
   * (broad-phase + narrow-phase).
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCollisionDetection() {
    return this.physicsPipeline.raw.timing_collision_detection();
  }
  /**
   * The time spent in milliseconds by the last step to run the broad-phase.
   *
   * This timing is included in `timingCollisionDetection`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingBroadPhase() {
    return this.physicsPipeline.raw.timing_broad_phase();
  }
  /**
   * The time spent in milliseconds by the last step to run the narrow-phase.
   *
   * This timing is included in `timingCollisionDetection`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingNarrowPhase() {
    return this.physicsPipeline.raw.timing_narrow_phase();
  }
  /**
   * The time spent in milliseconds by the last step to run the constraint solver.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingSolver() {
    return this.physicsPipeline.raw.timing_solver();
  }
  /**
   * The time spent in milliseconds by the last step to run the constraint
   * initialization.
   *
   * This timing is included in `timingSolver`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingVelocityAssembly() {
    return this.physicsPipeline.raw.timing_velocity_assembly();
  }
  /**
   * The time spent in milliseconds by the last step to run the constraint
   * resolution.
   *
   * This timing is included in `timingSolver`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingVelocityResolution() {
    return this.physicsPipeline.raw.timing_velocity_resolution();
  }
  /**
   * The time spent in milliseconds by the last step to run the rigid-body
   * velocity update.
   *
   * This timing is included in `timingSolver`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingVelocityUpdate() {
    return this.physicsPipeline.raw.timing_velocity_update();
  }
  /**
   * The time spent in milliseconds by writing rigid-body velocities
   * calculated by the solver back into the rigid-bodies.
   *
   * This timing is included in `timingSolver`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingVelocityWriteback() {
    return this.physicsPipeline.raw.timing_velocity_writeback();
  }
  /**
   * The total time spent in CCD detection and resolution.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCcd() {
    return this.physicsPipeline.raw.timing_ccd();
  }
  /**
   * The total time spent searching for the continuous hits during CCD.
   *
   * This timing is included in `timingCcd`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCcdToiComputation() {
    return this.physicsPipeline.raw.timing_ccd_toi_computation();
  }
  /**
   * The total time spent in the broad-phase during CCD.
   *
   * This timing is included in `timingCcd`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCcdBroadPhase() {
    return this.physicsPipeline.raw.timing_ccd_broad_phase();
  }
  /**
   * The total time spent in the narrow-phase during CCD.
   *
   * This timing is included in `timingCcd`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCcdNarrowPhase() {
    return this.physicsPipeline.raw.timing_ccd_narrow_phase();
  }
  /**
   * The total time spent in the constraints resolution during CCD.
   *
   * This timing is included in `timingCcd`.
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingCcdSolver() {
    return this.physicsPipeline.raw.timing_ccd_solver();
  }
  /**
   * The total time spent in the islands calculation during CCD.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingIslandConstruction() {
    return this.physicsPipeline.raw.timing_island_construction();
  }
  /**
   * The total time spent propagating detected user changes.
   *
   * Only works if the internal profiler is enabled with `World.profilerEnabled = true`.
   */
  timingUserChanges() {
    return this.physicsPipeline.raw.timing_user_changes();
  }
};

// gen3d/pipeline/event_queue.ts
var ActiveEvents = /* @__PURE__ */ ((ActiveEvents2) => {
  ActiveEvents2[ActiveEvents2["NONE"] = 0] = "NONE";
  ActiveEvents2[ActiveEvents2["COLLISION_EVENTS"] = 1] = "COLLISION_EVENTS";
  ActiveEvents2[ActiveEvents2["CONTACT_FORCE_EVENTS"] = 2] = "CONTACT_FORCE_EVENTS";
  return ActiveEvents2;
})(ActiveEvents || {});
var TempContactForceEvent = class {
  raw;
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  /**
   * The first collider involved in the contact.
   */
  collider1() {
    return this.raw.collider1();
  }
  /**
   * The second collider involved in the contact.
   */
  collider2() {
    return this.raw.collider2();
  }
  /**
   * The sum of all the forces between the two colliders.
   */
  totalForce(target) {
    this.raw.total_force(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * BaseHalf (0003): the sum of the friction forces the first collider gave the second over the step, along their
   * surfaces: what `totalForce`, along the normals alone, leaves out.
   */
  totalFrictionForce(target) {
    this.raw.total_friction_force(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The sum of the magnitudes of each force between the two colliders.
   *
   * Note that this is **not** the same as the magnitude of `self.total_force`.
   * Here we are summing the magnitude of all the forces, instead of taking
   * the magnitude of their sum.
   */
  totalForceMagnitude() {
    return this.raw.total_force_magnitude();
  }
  /**
   * The world-space (unit) direction of the force with strongest magnitude.
   */
  maxForceDirection(target) {
    this.raw.max_force_direction(scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The magnitude of the largest force at a contact point of this contact pair.
   */
  maxForceMagnitude() {
    return this.raw.max_force_magnitude();
  }
};
var EventQueue = class {
  raw;
  /**
   * Creates a new event collector.
   *
   * @param autoDrain -setting this to `true` is strongly recommended. If true, the collector will
   * be automatically drained before each `world.step(collector)`. If false, the collector will
   * keep all events in memory unless it is manually drained/cleared; this may lead to unbounded use of
   * RAM if no drain is performed.
   */
  constructor(autoDrain, raw) {
    this.raw = raw || new RawEventQueue(autoDrain);
  }
  /**
   * Release the WASM memory occupied by this event-queue.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  /**
   * Applies the given javascript closure on each collision event of this collector, then clear
   * the internal collision event buffer.
   *
   * @param f - JavaScript closure applied to each collision event. The
   * closure must take three arguments: two integers representing the handles of the colliders
   * involved in the collision, and a boolean indicating if the collision started (true) or stopped
   * (false).
   */
  drainCollisionEvents(f) {
    this.raw.drainCollisionEvents(f);
  }
  /**
   * Applies the given javascript closure on each contact force event of this collector, then clear
   * the internal collision event buffer.
   *
   * @param f - JavaScript closure applied to each collision event. The
   *            closure must take one `TempContactForceEvent` argument.
   */
  drainContactForceEvents(f) {
    let event = new TempContactForceEvent();
    this.raw.drainContactForceEvents((raw) => {
      event.raw = raw;
      f(event);
      event.free();
    });
  }
  /**
   * Removes all events contained by this collector
   */
  clear() {
    this.raw.clear();
  }
};

// gen3d/pipeline/physics_hooks.ts
var ActiveHooks = /* @__PURE__ */ ((ActiveHooks2) => {
  ActiveHooks2[ActiveHooks2["NONE"] = 0] = "NONE";
  ActiveHooks2[ActiveHooks2["FILTER_CONTACT_PAIRS"] = 1] = "FILTER_CONTACT_PAIRS";
  ActiveHooks2[ActiveHooks2["FILTER_INTERSECTION_PAIRS"] = 2] = "FILTER_INTERSECTION_PAIRS";
  ActiveHooks2[ActiveHooks2["MODIFY_SOLVER_CONTACTS"] = 4] = "MODIFY_SOLVER_CONTACTS";
  return ActiveHooks2;
})(ActiveHooks || {});
var SolverFlags = /* @__PURE__ */ ((SolverFlags2) => {
  SolverFlags2[SolverFlags2["EMPTY"] = 0] = "EMPTY";
  SolverFlags2[SolverFlags2["COMPUTE_IMPULSE"] = 1] = "COMPUTE_IMPULSE";
  return SolverFlags2;
})(SolverFlags || {});
var ContactSurfaces = class {
  raw;
  /**
   * @param still - the speed of slip below which a contact stands, in the world's units.
   * @param breakLoose - how far a contact slips before it slides, in the world's units.
   */
  constructor(still, breakLoose) {
    this.raw = new RawContactSurfaces(still, breakLoose);
  }
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
  }
  /**
   * The collider's coefficients of friction at rest and while it slides, the second not above the first.
   */
  setFriction(collider, staticFriction, dynamicFriction) {
    this.raw.setFriction(collider, staticFriction, dynamicFriction);
  }
  /**
   * The collider's material under a load: its Young's modulus, in the world's units of force over area, its Poisson's
   * ratio, and its loss tangent. Two colliders that both have them resist rolling on each other where a ball lies on a
   * flat or on a ball, or a cylinder's side on a flat or along a cylinder's side: by the half-width of Hertz's contact
   * under the load and the share of the work of pressing it that the two materials do not give back.
   */
  setElastic(collider, modulus, poisson, loss) {
    this.raw.setElastic(collider, modulus, poisson, loss);
  }
  /**
   * The speed of the collider's face that moves, against its body, in the collider's own coordinates; the outward
   * normal of that face, in the same coordinates, of length 1; and the cosine of the cone about it within which a
   * contact is on that face.
   */
  setSurfaceVelocity(collider, velocity, facing, within) {
    const rawVelocity = VectorOps.intoRaw(velocity);
    const rawFacing = VectorOps.intoRaw(facing);
    this.raw.setVelocity(collider, rawVelocity, rawFacing, within);
    rawVelocity.free();
    rawFacing.free();
  }
  /**
   * The coefficients of friction where the two colliders touch, at rest and while they slide, in place of the mean of
   * their own.
   */
  setPairFriction(collider1, collider2, staticFriction, dynamicFriction) {
    this.raw.setPairFriction(collider1, collider2, staticFriction, dynamicFriction);
  }
};

// gen3d/pipeline/query_pipeline.ts
var QueryFilterFlags = /* @__PURE__ */ ((QueryFilterFlags2) => {
  QueryFilterFlags2[QueryFilterFlags2["EXCLUDE_FIXED"] = 1] = "EXCLUDE_FIXED";
  QueryFilterFlags2[QueryFilterFlags2["EXCLUDE_KINEMATIC"] = 2] = "EXCLUDE_KINEMATIC";
  QueryFilterFlags2[QueryFilterFlags2["EXCLUDE_DYNAMIC"] = 4] = "EXCLUDE_DYNAMIC";
  QueryFilterFlags2[QueryFilterFlags2["EXCLUDE_SENSORS"] = 8] = "EXCLUDE_SENSORS";
  QueryFilterFlags2[QueryFilterFlags2["EXCLUDE_SOLIDS"] = 16] = "EXCLUDE_SOLIDS";
  QueryFilterFlags2[QueryFilterFlags2["ONLY_DYNAMIC"] = 3] = "ONLY_DYNAMIC";
  QueryFilterFlags2[QueryFilterFlags2["ONLY_KINEMATIC"] = 5] = "ONLY_KINEMATIC";
  QueryFilterFlags2[QueryFilterFlags2["ONLY_FIXED"] = 6] = "ONLY_FIXED";
  return QueryFilterFlags2;
})(QueryFilterFlags || {});

// gen3d/geometry/collider.ts
var ActiveCollisionTypes = /* @__PURE__ */ ((ActiveCollisionTypes2) => {
  ActiveCollisionTypes2[ActiveCollisionTypes2["DYNAMIC_DYNAMIC"] = 1] = "DYNAMIC_DYNAMIC";
  ActiveCollisionTypes2[ActiveCollisionTypes2["DYNAMIC_KINEMATIC"] = 12] = "DYNAMIC_KINEMATIC";
  ActiveCollisionTypes2[ActiveCollisionTypes2["DYNAMIC_FIXED"] = 2] = "DYNAMIC_FIXED";
  ActiveCollisionTypes2[ActiveCollisionTypes2["KINEMATIC_KINEMATIC"] = 52224] = "KINEMATIC_KINEMATIC";
  ActiveCollisionTypes2[ActiveCollisionTypes2["KINEMATIC_FIXED"] = 8704] = "KINEMATIC_FIXED";
  ActiveCollisionTypes2[ActiveCollisionTypes2["FIXED_FIXED"] = 32] = "FIXED_FIXED";
  ActiveCollisionTypes2[ActiveCollisionTypes2["DEFAULT"] = 15] = "DEFAULT";
  ActiveCollisionTypes2[ActiveCollisionTypes2["ALL"] = 60943] = "ALL";
  return ActiveCollisionTypes2;
})(ActiveCollisionTypes || {});
var Collider2 = class {
  colliderSet;
  // The Collider won't need to free this.
  handle;
  _shape;
  // TODO: deprecate/remove this since it isn’t a reliable way of getting the latest shape properties.
  _parent;
  constructor(colliderSet, handle, parent, shape) {
    this.colliderSet = colliderSet;
    this.handle = handle;
    this._parent = parent;
    this._shape = shape;
  }
  /** @internal */
  finalizeDeserialization(bodies) {
    if (this.handle != null) {
      this._parent = bodies.get(
        this.colliderSet.raw.coParent(this.handle)
      );
    }
  }
  ensureShapeIsCached() {
    if (!this._shape)
      this._shape = Shape.fromRaw(this.colliderSet.raw, this.handle);
  }
  /**
   * The shape of this collider.
   */
  get shape() {
    this.ensureShapeIsCached();
    return this._shape;
  }
  /**
   * Set the internal cached JS shape to null.
   *
   * This can be useful if you want to free some memory (assuming you are not
   * holding any other references to the shape object), or in order to force
   * the recalculation of the JS shape (the next time the `shape` getter is
   * accessed) from the WASM source of truth.
   */
  clearShapeCache() {
    this._shape = null;
  }
  /**
   * Checks if this collider is still valid (i.e. that it has
   * not been deleted from the collider set yet).
   */
  isValid() {
    return this.colliderSet.raw.contains(this.handle);
  }
  /**
   * The world-space translation of this collider.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  translation(target) {
    this.colliderSet.raw.coTranslation(this.handle, scratchBuffer);
    return VectorOps.fromBuffer(scratchBuffer, target);
  }
  /**
   * The translation of this collider relative to its parent rigid-body.
   *
   * Returns `null` if the collider doesn’t have a parent rigid-body.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  translationWrtParent(target) {
    const hasParent = this.colliderSet.raw.coTranslationWrtParent(
      this.handle,
      scratchBuffer
    );
    return hasParent ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  // #if DIM3
  /**
   * The world-space orientation of this collider.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  rotation(target) {
    this.colliderSet.raw.coRotation(this.handle, scratchBuffer);
    return RotationOps.fromBuffer(scratchBuffer, target);
  }
  // #endif
  // #if DIM3
  /**
   * The orientation of this collider relative to its parent rigid-body.
   *
   * Returns `null` if the collider doesn’t have a parent rigid-body.
   *
   * @param {Rotation?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  rotationWrtParent(target) {
    const hasParent = this.colliderSet.raw.coRotationWrtParent(
      this.handle,
      scratchBuffer
    );
    return hasParent ? RotationOps.fromBuffer(scratchBuffer, target) : null;
  }
  // #endif
  /**
   * Is this collider a sensor?
   */
  isSensor() {
    return this.colliderSet.raw.coIsSensor(this.handle);
  }
  /**
   * Sets whether this collider is a sensor.
   * @param isSensor - If `true`, the collider will be a sensor.
   */
  setSensor(isSensor) {
    this.colliderSet.raw.coSetSensor(this.handle, isSensor);
  }
  /**
   * Sets the new shape of the collider.
   * @param shape - The collider’s new shape.
   */
  setShape(shape) {
    let rawShape = shape.intoRaw();
    this.colliderSet.raw.coSetShape(this.handle, rawShape);
    rawShape.free();
    this._shape = shape;
  }
  /**
   * Sets whether this collider is enabled or not.
   *
   * @param enabled - Set to `false` to disable this collider (its parent rigid-body won’t be disabled automatically by this).
   */
  setEnabled(enabled) {
    this.colliderSet.raw.coSetEnabled(this.handle, enabled);
  }
  /**
   * Is this collider enabled?
   */
  isEnabled() {
    return this.colliderSet.raw.coIsEnabled(this.handle);
  }
  /**
   * Sets the restitution coefficient of the collider to be created.
   *
   * @param restitution - The restitution coefficient in `[0, 1]`. A value of 0 (the default) means no bouncing behavior
   *                   while 1 means perfect bouncing (though energy may still be lost due to numerical errors of the
   *                   constraints solver).
   */
  setRestitution(restitution) {
    this.colliderSet.raw.coSetRestitution(this.handle, restitution);
  }
  /**
   * Sets the friction coefficient of the collider to be created.
   *
   * @param friction - The friction coefficient. Must be greater or equal to 0. This is generally smaller than 1. The
   *                   higher the coefficient, the stronger friction forces will be for contacts with the collider
   *                   being built.
   */
  setFriction(friction) {
    this.colliderSet.raw.coSetFriction(this.handle, friction);
  }
  /**
   * Gets the rule used to combine the friction coefficients of two colliders
   * colliders involved in a contact.
   */
  frictionCombineRule() {
    return this.colliderSet.raw.coFrictionCombineRule(this.handle);
  }
  /**
   * Sets the rule used to combine the friction coefficients of two colliders
   * colliders involved in a contact.
   *
   * @param rule − The combine rule to apply.
   */
  setFrictionCombineRule(rule) {
    this.colliderSet.raw.coSetFrictionCombineRule(this.handle, rule);
  }
  /**
   * Gets the rule used to combine the restitution coefficients of two colliders
   * colliders involved in a contact.
   */
  restitutionCombineRule() {
    return this.colliderSet.raw.coRestitutionCombineRule(this.handle);
  }
  /**
   * Sets the rule used to combine the restitution coefficients of two colliders
   * colliders involved in a contact.
   *
   * @param rule − The combine rule to apply.
   */
  setRestitutionCombineRule(rule) {
    this.colliderSet.raw.coSetRestitutionCombineRule(this.handle, rule);
  }
  /**
   * Sets the collision groups used by this collider.
   *
   * Two colliders will interact iff. their collision groups are compatible.
   * See the documentation of `InteractionGroups` for details on the used bit pattern.
   *
   * @param groups - The collision groups used for the collider being built.
   */
  setCollisionGroups(groups) {
    this.colliderSet.raw.coSetCollisionGroups(this.handle, groups);
  }
  /**
   * Sets the solver groups used by this collider.
   *
   * Forces between two colliders in contact will be computed iff their solver
   * groups are compatible.
   * See the documentation of `InteractionGroups` for details on the used bit pattern.
   *
   * @param groups - The solver groups used for the collider being built.
   */
  setSolverGroups(groups) {
    this.colliderSet.raw.coSetSolverGroups(this.handle, groups);
  }
  /**
   * Sets the contact skin for this collider.
   *
   * See the documentation of `ColliderDesc.setContactSkin` for additional details.
   */
  contactSkin() {
    return this.colliderSet.raw.coContactSkin(this.handle);
  }
  /**
   * Sets the contact skin for this collider.
   *
   * See the documentation of `ColliderDesc.setContactSkin` for additional details.
   *
   * @param thickness - The contact skin thickness.
   */
  setContactSkin(thickness) {
    return this.colliderSet.raw.coSetContactSkin(this.handle, thickness);
  }
  /**
   * Get the physics hooks active for this collider.
   */
  activeHooks() {
    return this.colliderSet.raw.coActiveHooks(this.handle);
  }
  /**
   * Set the physics hooks active for this collider.
   *
   * Use this to enable custom filtering rules for contact/intersecstion pairs involving this collider.
   *
   * @param activeHooks - The hooks active for contact/intersection pairs involving this collider.
   */
  setActiveHooks(activeHooks) {
    this.colliderSet.raw.coSetActiveHooks(this.handle, activeHooks);
  }
  /**
   * The events active for this collider.
   */
  activeEvents() {
    return this.colliderSet.raw.coActiveEvents(this.handle);
  }
  /**
   * Set the events active for this collider.
   *
   * Use this to enable contact and/or intersection event reporting for this collider.
   *
   * @param activeEvents - The events active for contact/intersection pairs involving this collider.
   */
  setActiveEvents(activeEvents) {
    this.colliderSet.raw.coSetActiveEvents(this.handle, activeEvents);
  }
  /**
   * Gets the collision types active for this collider.
   */
  activeCollisionTypes() {
    return this.colliderSet.raw.coActiveCollisionTypes(this.handle);
  }
  /**
   * Sets the total force magnitude beyond which a contact force event can be emitted.
   *
   * @param threshold - The new force threshold.
   */
  setContactForceEventThreshold(threshold) {
    return this.colliderSet.raw.coSetContactForceEventThreshold(
      this.handle,
      threshold
    );
  }
  /**
   * The total force magnitude beyond which a contact force event can be emitted.
   */
  contactForceEventThreshold() {
    return this.colliderSet.raw.coContactForceEventThreshold(this.handle);
  }
  /**
   * Set the collision types active for this collider.
   *
   * @param activeCollisionTypes - The hooks active for contact/intersection pairs involving this collider.
   */
  setActiveCollisionTypes(activeCollisionTypes) {
    this.colliderSet.raw.coSetActiveCollisionTypes(
      this.handle,
      activeCollisionTypes
    );
  }
  /**
   * Sets the uniform density of this collider.
   *
   * This will override any previous mass-properties set by `this.setDensity`,
   * `this.setMass`, `this.setMassProperties`, `ColliderDesc.density`,
   * `ColliderDesc.mass`, or `ColliderDesc.massProperties` for this collider.
   *
   * The mass and angular inertia of this collider will be computed automatically based on its
   * shape.
   */
  setDensity(density) {
    this.colliderSet.raw.coSetDensity(this.handle, density);
  }
  /**
   * Sets the mass of this collider.
   *
   * This will override any previous mass-properties set by `this.setDensity`,
   * `this.setMass`, `this.setMassProperties`, `ColliderDesc.density`,
   * `ColliderDesc.mass`, or `ColliderDesc.massProperties` for this collider.
   *
   * The angular inertia of this collider will be computed automatically based on its shape
   * and this mass value.
   */
  setMass(mass) {
    this.colliderSet.raw.coSetMass(this.handle, mass);
  }
  // #if DIM3
  /**
   * Sets the mass of this collider.
   *
   * This will override any previous mass-properties set by `this.setDensity`,
   * `this.setMass`, `this.setMassProperties`, `ColliderDesc.density`,
   * `ColliderDesc.mass`, or `ColliderDesc.massProperties` for this collider.
   */
  setMassProperties(mass, centerOfMass, principalAngularInertia, angularInertiaLocalFrame) {
    let rawCom = VectorOps.intoRaw(centerOfMass);
    let rawPrincipalInertia = VectorOps.intoRaw(principalAngularInertia);
    let rawInertiaFrame = RotationOps.intoRaw(angularInertiaLocalFrame);
    this.colliderSet.raw.coSetMassProperties(
      this.handle,
      mass,
      rawCom,
      rawPrincipalInertia,
      rawInertiaFrame
    );
    rawCom.free();
    rawPrincipalInertia.free();
    rawInertiaFrame.free();
  }
  // #endif
  /**
   * Sets the translation of this collider.
   *
   * @param tra - The world-space position of the collider.
   */
  setTranslation(tra) {
    this.colliderSet.raw.coSetTranslation(this.handle, tra.x, tra.y, tra.z);
  }
  /**
   * Sets the translation of this collider relative to its parent rigid-body.
   *
   * Does nothing if this collider isn't attached to a rigid-body.
   *
   * @param tra - The new translation of the collider relative to its parent.
   */
  setTranslationWrtParent(tra) {
    this.colliderSet.raw.coSetTranslationWrtParent(
      this.handle,
      tra.x,
      tra.y,
      tra.z
    );
  }
  // #if DIM3
  /**
   * Sets the rotation quaternion of this collider.
   *
   * This does nothing if a zero quaternion is provided.
   *
   * @param rotation - The rotation to set.
   */
  setRotation(rot) {
    this.colliderSet.raw.coSetRotation(
      this.handle,
      rot.x,
      rot.y,
      rot.z,
      rot.w
    );
  }
  /**
   * Sets the rotation quaternion of this collider relative to its parent rigid-body.
   *
   * This does nothing if a zero quaternion is provided or if this collider isn't
   * attached to a rigid-body.
   *
   * @param rotation - The rotation to set.
   */
  setRotationWrtParent(rot) {
    this.colliderSet.raw.coSetRotationWrtParent(
      this.handle,
      rot.x,
      rot.y,
      rot.z,
      rot.w
    );
  }
  // #endif
  /**
   * The type of the shape of this collider.
   */
  shapeType() {
    return this.colliderSet.raw.coShapeType(
      this.handle
    );
  }
  /**
   * The half-extents of this collider if it is a cuboid shape.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  halfExtents(target) {
    const isCuboid = this.colliderSet.raw.coHalfExtents(
      this.handle,
      scratchBuffer
    );
    return isCuboid ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  /**
   * Sets the half-extents of this collider if it is a cuboid shape.
   *
   * @param newHalfExtents - desired half extents.
   */
  setHalfExtents(newHalfExtents) {
    const rawPoint = VectorOps.intoRaw(newHalfExtents);
    this.colliderSet.raw.coSetHalfExtents(this.handle, rawPoint);
  }
  /**
   * The radius of this collider if it is a ball, cylinder, capsule, or cone shape.
   */
  radius() {
    return this.colliderSet.raw.coRadius(this.handle);
  }
  /**
   * Sets the radius of this collider if it is a ball, cylinder, capsule, or cone shape.
   *
   * @param newRadius - desired radius.
   */
  setRadius(newRadius) {
    this.colliderSet.raw.coSetRadius(this.handle, newRadius);
  }
  /**
   * The radius of the round edges of this collider if it is a round cylinder.
   */
  roundRadius() {
    return this.colliderSet.raw.coRoundRadius(this.handle);
  }
  /**
   * Sets the radius of the round edges of this collider if it has round edges.
   *
   * @param newBorderRadius - desired round edge radius.
   */
  setRoundRadius(newBorderRadius) {
    this.colliderSet.raw.coSetRoundRadius(this.handle, newBorderRadius);
  }
  /**
   * The half height of this collider if it is a cylinder, capsule, or cone shape.
   */
  halfHeight() {
    return this.colliderSet.raw.coHalfHeight(this.handle);
  }
  /**
   * Sets the half height of this collider if it is a cylinder, capsule, or cone shape.
   *
   * @param newHalfheight - desired half height.
   */
  setHalfHeight(newHalfheight) {
    this.colliderSet.raw.coSetHalfHeight(this.handle, newHalfheight);
  }
  /**
   * If this collider has a Voxels shape, this will mark the voxel at the
   * given grid coordinates as filled or empty (depending on the `filled`
   * argument).
   *
   * Each input value is assumed to be an integer.
   *
   * The operation is O(1), unless the provided coordinates are out of the
   * bounds of the currently allocated internal grid in which case the grid
   * will be grown automatically.
   */
  setVoxel(ix, iy, iz, filled) {
    this.colliderSet.raw.coSetVoxel(
      this.handle,
      ix,
      iy,
      // #if DIM3
      iz,
      // #endif
      filled
    );
    this._shape = null;
  }
  /**
   * If this and `voxels2` are voxel colliders, and a voxel from `this` was
   * modified with `setVoxel`, this will ensure that a
   * moving object transitioning across the boundaries of these colliders
   * won’t suffer from the "internal edges" artifact.
   *
   * The indices `ix, iy, iz` indicate the integer coordinates of the voxel in
   * the local coordinate frame of `this`.
   *
   * If the voxels in `voxels2` live in a different coordinate space from `this`,
   * then the `shift_*` argument indicate the distance, in voxel units, between
   * the origin of `this` to the origin of `voxels2`.
   *
   * This method is intended to be called between `this` and all the other
   * voxels colliders with a domain intersecting `this` or sharing a domain
   * boundary. This is an incremental maintenance of the effect of
   * `combineVoxelStates`.
   */
  propagateVoxelChange(voxels2, ix, iy, iz, shift_x, shift_y, shift_z) {
    this.colliderSet.raw.coPropagateVoxelChange(
      this.handle,
      voxels2.handle,
      ix,
      iy,
      // #if DIM3
      iz,
      // #endif
      shift_x,
      shift_y,
      // #if DIM3
      shift_z
      // #endif
    );
    this._shape = null;
  }
  /**
   * If this and `voxels2` are voxel colliders, this will ensure that a
   * moving object transitioning across the boundaries of these colliders
   * won’t suffer from the "internal edges" artifact.
   *
   * If the voxels in `voxels2` live in a different coordinate space from `this`,
   * then the `shift_*` argument indicate the distance, in voxel units, between
   * the origin of `this` to the origin of `voxels2`.
   *
   * This method is intended to be called once between all pairs of voxels
   * colliders with intersecting domains or shared boundaries.
   *
   * If either voxels collider is then modified with `setVoxel`, the
   * `propagateVoxelChange` method must be called to maintain the coupling
   * between the voxels shapes after the modification.
   */
  combineVoxelStates(voxels2, shift_x, shift_y, shift_z) {
    this.colliderSet.raw.coCombineVoxelStates(
      this.handle,
      voxels2.handle,
      shift_x,
      shift_y,
      // #if DIM3
      shift_z
      // #endif
    );
    this._shape = null;
  }
  /**
   * If this collider has a triangle mesh, polyline, convex polygon, or convex polyhedron shape,
   * this returns the vertex buffer of said shape.
   */
  vertices() {
    return this.colliderSet.raw.coVertices(this.handle);
  }
  /**
   * If this collider has a triangle mesh, polyline, or convex polyhedron shape,
   * this returns the index buffer of said shape.
   */
  indices() {
    return this.colliderSet.raw.coIndices(this.handle);
  }
  /**
   * If this collider has a heightfield shape, this returns the heights buffer of
   * the heightfield.
   * In 3D, the returned height matrix is provided in column-major order.
   */
  heightfieldHeights() {
    return this.colliderSet.raw.coHeightfieldHeights(this.handle);
  }
  /**
   * If this collider has a heightfield shape, this returns the scale
   * applied to it.
   *
   * @param {Vector?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  heightfieldScale(target) {
    const isHeightfield = this.colliderSet.raw.coHeightfieldScale(
      this.handle,
      scratchBuffer
    );
    return isHeightfield ? VectorOps.fromBuffer(scratchBuffer, target) : null;
  }
  // #if DIM3
  /**
   * If this collider has a heightfield shape, this returns the number of
   * rows of its height matrix.
   */
  heightfieldNRows() {
    return this.colliderSet.raw.coHeightfieldNRows(this.handle);
  }
  /**
   * If this collider has a heightfield shape, this returns the number of
   * columns of its height matrix.
   */
  heightfieldNCols() {
    return this.colliderSet.raw.coHeightfieldNCols(this.handle);
  }
  // #endif
  /**
   * The rigid-body this collider is attached to.
   */
  parent() {
    return this._parent;
  }
  /**
   * The friction coefficient of this collider.
   */
  friction() {
    return this.colliderSet.raw.coFriction(this.handle);
  }
  /**
   * The restitution coefficient of this collider.
   */
  restitution() {
    return this.colliderSet.raw.coRestitution(this.handle);
  }
  /**
   * The density of this collider.
   */
  density() {
    return this.colliderSet.raw.coDensity(this.handle);
  }
  /**
   * The mass of this collider.
   */
  mass() {
    return this.colliderSet.raw.coMass(this.handle);
  }
  /**
   * The volume of this collider.
   */
  volume() {
    return this.colliderSet.raw.coVolume(this.handle);
  }
  /**
   * The collision groups of this collider.
   */
  collisionGroups() {
    return this.colliderSet.raw.coCollisionGroups(this.handle);
  }
  /**
   * The solver groups of this collider.
   */
  solverGroups() {
    return this.colliderSet.raw.coSolverGroups(this.handle);
  }
  /**
   * Tests if this collider contains a point.
   *
   * @param point - The point to test.
   */
  containsPoint(point) {
    let rawPoint = VectorOps.intoRaw(point);
    let result = this.colliderSet.raw.coContainsPoint(
      this.handle,
      rawPoint
    );
    rawPoint.free();
    return result;
  }
  /**
   * Find the projection of a point on this collider.
   *
   * @param point - The point to project.
   * @param solid - If this is set to `true` then the collider shapes are considered to
   *   be plain (if the point is located inside of a plain shape, its projection is the point
   *   itself). If it is set to `false` the collider shapes are considered to be hollow
   *   (if the point is located inside of an hollow shape, it is projected on the shape's
   *   boundary).
   */
  projectPoint(point, solid, target) {
    let rawPoint = VectorOps.intoRaw(point);
    let result = PointProjection.fromBuffer(
      this.colliderSet.raw.coProjectPoint(this.handle, rawPoint, solid),
      target
    );
    rawPoint.free();
    return result;
  }
  /**
   * Tests if this collider intersects the given ray.
   *
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   */
  intersectsRay(ray, maxToi) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let result = this.colliderSet.raw.coIntersectsRay(
      this.handle,
      rawOrig,
      rawDir,
      maxToi
    );
    rawOrig.free();
    rawDir.free();
    return result;
  }
  /**
   * Computes the smallest time between this and the given shape under translational movement are separated by a distance smaller or equal to distance.
   *
   * @param collider1Vel - The constant velocity of the current shape to cast (i.e. the cast direction).
   * @param shape2 - The shape to cast against.
   * @param shape2Pos - The position of the second shape.
   * @param shape2Rot - The rotation of the second shape.
   * @param shape2Vel - The constant velocity of the second shape.
   * @param targetDistance − If the shape moves closer to this distance from a collider, a hit
   *                         will be returned.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the distance traveled by the shape to `collider1Vel.norm() * maxToi`.
   * @param stopAtPenetration - If set to `false`, the linear shape-cast won’t immediately stop if
   *   the shape is penetrating another shape at its starting point **and** its trajectory is such
   *   that it’s on a path to exit that penetration state.
   * @param {ShapeCastHit?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  castShape(collider1Vel, shape2, shape2Pos, shape2Rot, shape2Vel, targetDistance, maxToi, stopAtPenetration, target) {
    let rawCollider1Vel = VectorOps.intoRaw(collider1Vel);
    let rawShape2Pos = VectorOps.intoRaw(shape2Pos);
    let rawShape2Rot = RotationOps.intoRaw(shape2Rot);
    let rawShape2Vel = VectorOps.intoRaw(shape2Vel);
    let rawShape2 = shape2.intoRaw();
    const rawShapeCastHit = this.colliderSet.raw.coCastShape(
      this.handle,
      rawCollider1Vel,
      rawShape2,
      rawShape2Pos,
      rawShape2Rot,
      rawShape2Vel,
      targetDistance,
      maxToi,
      stopAtPenetration
    );
    let result = null;
    if (rawShapeCastHit) {
      rawShapeCastHit.getComponents(scratchBuffer);
      result = ShapeCastHit.fromBuffer(null, scratchBuffer, target);
      rawShapeCastHit.free();
    }
    rawCollider1Vel.free();
    rawShape2Pos.free();
    rawShape2Rot.free();
    rawShape2Vel.free();
    rawShape2.free();
    return result;
  }
  /**
   * Computes the smallest time between this and the given collider under translational movement are separated by a distance smaller or equal to distance.
   *
   * @param collider1Vel - The constant velocity of the current collider to cast (i.e. the cast direction).
   * @param collider2 - The collider to cast against.
   * @param collider2Vel - The constant velocity of the second collider.
   * @param targetDistance − If the shape moves closer to this distance from a collider, a hit
   *                         will be returned.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the distance traveled by the shape to `shapeVel.norm() * maxToi`.
   * @param stopAtPenetration - If set to `false`, the linear shape-cast won’t immediately stop if
   *   the shape is penetrating another shape at its starting point **and** its trajectory is such
   *   that it’s on a path to exit that penetration state.
   * @param {ColliderShapeCastHit?} target - The object to be populated. If provided,
   * the function returns this object instead of creating a new one.
   */
  castCollider(collider1Vel, collider2, collider2Vel, targetDistance, maxToi, stopAtPenetration, target) {
    let rawCollider1Vel = VectorOps.intoRaw(collider1Vel);
    let rawCollider2Vel = VectorOps.intoRaw(collider2Vel);
    const rawColliderShapeCastHit = this.colliderSet.raw.coCastCollider(
      this.handle,
      rawCollider1Vel,
      collider2.handle,
      rawCollider2Vel,
      targetDistance,
      maxToi,
      stopAtPenetration
    );
    let result = null;
    if (rawColliderShapeCastHit) {
      const colliderHandle = rawColliderShapeCastHit.colliderHandle();
      rawColliderShapeCastHit.getComponents(scratchBuffer);
      result = ColliderShapeCastHit.fromBuffer(
        this.colliderSet.get(colliderHandle),
        scratchBuffer,
        target
      );
      rawColliderShapeCastHit.free();
    }
    rawCollider1Vel.free();
    rawCollider2Vel.free();
    return result;
  }
  intersectsShape(shape2, shapePos2, shapeRot2) {
    let rawPos2 = VectorOps.intoRaw(shapePos2);
    let rawRot2 = RotationOps.intoRaw(shapeRot2);
    let rawShape2 = shape2.intoRaw();
    let result = this.colliderSet.raw.coIntersectsShape(
      this.handle,
      rawShape2,
      rawPos2,
      rawRot2
    );
    rawPos2.free();
    rawRot2.free();
    rawShape2.free();
    return result;
  }
  /**
   * Computes one pair of contact points between the shape owned by this collider and the given shape.
   *
   * @param shape2 - The second shape.
   * @param shape2Pos - The initial position of the second shape.
   * @param shape2Rot - The rotation of the second shape.
   * @param prediction - The prediction value, if the shapes are separated by a distance greater than this value, test will fail.
   * @returns `null` if the shapes are separated by a distance greater than prediction, otherwise contact details. The result is given in world-space.
   */
  contactShape(shape2, shape2Pos, shape2Rot, prediction, target) {
    let rawPos2 = VectorOps.intoRaw(shape2Pos);
    let rawRot2 = RotationOps.intoRaw(shape2Rot);
    let rawShape2 = shape2.intoRaw();
    let result = ShapeContact.fromBuffer(
      this.colliderSet.raw.coContactShape(
        this.handle,
        rawShape2,
        rawPos2,
        rawRot2,
        prediction
      ),
      target
    );
    rawPos2.free();
    rawRot2.free();
    rawShape2.free();
    return result;
  }
  /**
   * Computes one pair of contact points between the collider and the given collider.
   *
   * @param collider2 - The second collider.
   * @param prediction - The prediction value, if the shapes are separated by a distance greater than this value, test will fail.
   * @returns `null` if the shapes are separated by a distance greater than prediction, otherwise contact details. The result is given in world-space.
   */
  contactCollider(collider2, prediction, target) {
    let result = ShapeContact.fromBuffer(
      this.colliderSet.raw.coContactCollider(
        this.handle,
        collider2.handle,
        prediction
      ),
      target
    );
    return result;
  }
  /**
   * Find the closest intersection between a ray and this collider.
   *
   * This also computes the normal at the hit point.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   * @returns The time-of-impact between this collider and the ray, or `-1` if there is no intersection.
   */
  castRay(ray, maxToi, solid) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let result = this.colliderSet.raw.coCastRay(
      this.handle,
      rawOrig,
      rawDir,
      maxToi,
      solid
    );
    rawOrig.free();
    rawDir.free();
    return result;
  }
  /**
   * Find the closest intersection between a ray and this collider.
   *
   * This also computes the normal at the hit point.
   * @param ray - The ray to cast.
   * @param maxToi - The maximum time-of-impact that can be reported by this cast. This effectively
   *   limits the length of the ray to `ray.dir.norm() * maxToi`.
   * @param solid - If `false` then the ray will attempt to hit the boundary of a shape, even if its
   *   origin already lies inside of a shape. In other terms, `true` implies that all shapes are plain,
   *   whereas `false` implies that all shapes are hollow for this ray-cast.
   */
  castRayAndGetNormal(ray, maxToi, solid, target) {
    let rawOrig = VectorOps.intoRaw(ray.origin);
    let rawDir = VectorOps.intoRaw(ray.dir);
    let result = RayIntersection.fromBuffer(
      this.colliderSet.raw.coCastRayAndGetNormal(
        this.handle,
        rawOrig,
        rawDir,
        maxToi,
        solid
      ),
      target
    );
    rawOrig.free();
    rawDir.free();
    return result;
  }
};
var MassPropsMode = /* @__PURE__ */ ((MassPropsMode2) => {
  MassPropsMode2[MassPropsMode2["Density"] = 0] = "Density";
  MassPropsMode2[MassPropsMode2["Mass"] = 1] = "Mass";
  MassPropsMode2[MassPropsMode2["MassProps"] = 2] = "MassProps";
  return MassPropsMode2;
})(MassPropsMode || {});
var ColliderDesc2 = class _ColliderDesc {
  enabled;
  shape;
  massPropsMode;
  mass;
  centerOfMass;
  // #if DIM3
  principalAngularInertia;
  angularInertiaLocalFrame;
  // #endif
  density;
  friction;
  restitution;
  rotation;
  translation;
  isSensor;
  collisionGroups;
  solverGroups;
  frictionCombineRule;
  restitutionCombineRule;
  activeEvents;
  activeHooks;
  activeCollisionTypes;
  contactForceEventThreshold;
  contactSkin;
  /**
   * Initializes a collider descriptor from the collision shape.
   *
   * @param shape - The shape of the collider being built.
   */
  constructor(shape) {
    this.enabled = true;
    this.shape = shape;
    this.massPropsMode = 0 /* Density */;
    this.density = 1;
    this.friction = 0.5;
    this.restitution = 0;
    this.rotation = RotationOps.identity();
    this.translation = VectorOps.zeros();
    this.isSensor = false;
    this.collisionGroups = 4294967295;
    this.solverGroups = 4294967295;
    this.frictionCombineRule = 0 /* Average */;
    this.restitutionCombineRule = 0 /* Average */;
    this.activeCollisionTypes = 15 /* DEFAULT */;
    this.activeEvents = 0 /* NONE */;
    this.activeHooks = 0 /* NONE */;
    this.mass = 0;
    this.centerOfMass = VectorOps.zeros();
    this.contactForceEventThreshold = 0;
    this.contactSkin = 0;
    this.principalAngularInertia = VectorOps.zeros();
    this.angularInertiaLocalFrame = RotationOps.identity();
  }
  /**
   * Create a new collider descriptor with a ball shape.
   *
   * @param radius - The radius of the ball.
   */
  static ball(radius) {
    const shape = new Ball(radius);
    return new _ColliderDesc(shape);
  }
  /**
   * Create a new collider descriptor with a capsule shape.
   *
   * @param halfHeight - The half-height of the capsule, along the `y` axis.
   * @param radius - The radius of the capsule basis.
   */
  static capsule(halfHeight, radius) {
    const shape = new Capsule(halfHeight, radius);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new segment shape.
   *
   * @param a - The first point of the segment.
   * @param b - The second point of the segment.
   */
  static segment(a, b) {
    const shape = new Segment(a, b);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new triangle shape.
   *
   * @param a - The first point of the triangle.
   * @param b - The second point of the triangle.
   * @param c - The third point of the triangle.
   */
  static triangle(a, b, c) {
    const shape = new Triangle(a, b, c);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new triangle shape with round corners.
   *
   * @param a - The first point of the triangle.
   * @param b - The second point of the triangle.
   * @param c - The third point of the triangle.
   * @param borderRadius - The radius of the borders of this triangle. In 3D,
   *   this is also equal to half the thickness of the triangle.
   */
  static roundTriangle(a, b, c, borderRadius) {
    const shape = new RoundTriangle(a, b, c, borderRadius);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a polyline shape.
   *
   * @param vertices - The coordinates of the polyline's vertices.
   * @param indices - The indices of the polyline's segments. If this is `undefined` or `null`,
   *    the vertices are assumed to describe a line strip.
   */
  static polyline(vertices, indices) {
    const shape = new Polyline(vertices, indices);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a shape made of voxels.
   *
   * @param data - Defines the set of voxels. If this is a `Int32Array` then
   *               each voxel is defined from its (signed) grid coordinates,
   *               with 3 (resp 2) contiguous integers per voxel in 3D (resp 2D).
   *               If this is a `Float64Array`, each voxel will be such that
   *               they contain at least one point from this array (where each
   *               point is defined from 3 (resp 2) contiguous numbers per point
   *               in 3D (resp 2D).
   * @param voxelSize - The size of each voxel.
   */
  static voxels(voxels, voxelSize) {
    const shape = new Voxels(voxels, voxelSize);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a triangle mesh shape.
   *
   * @param vertices - The coordinates of the triangle mesh's vertices.
   * @param indices - The indices of the triangle mesh's triangles.
   */
  static trimesh(vertices, indices, flags) {
    const shape = new TriMesh(vertices, indices, flags);
    return new _ColliderDesc(shape);
  }
  // #if DIM3
  /**
   * Creates a new collider descriptor with a cuboid shape.
   *
   * @param hx - The half-width of the rectangle along its local `x` axis.
   * @param hy - The half-width of the rectangle along its local `y` axis.
   * @param hz - The half-width of the rectangle along its local `z` axis.
   */
  static cuboid(hx, hy, hz) {
    const shape = new Cuboid(hx, hy, hz);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a rectangular shape with round borders.
   *
   * @param hx - The half-width of the rectangle along its local `x` axis.
   * @param hy - The half-width of the rectangle along its local `y` axis.
   * @param hz - The half-width of the rectangle along its local `z` axis.
   * @param borderRadius - The radius of the cuboid's borders.
   */
  static roundCuboid(hx, hy, hz, borderRadius) {
    const shape = new RoundCuboid(hx, hy, hz, borderRadius);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a heightfield shape.
   *
   * @param nrows − The number of rows in the heights matrix.
   * @param ncols - The number of columns in the heights matrix.
   * @param heights - The heights of the heightfield along its local `y` axis,
   *                  provided as a matrix stored in column-major order.
   * @param scale - The scale factor applied to the heightfield.
   */
  static heightfield(nrows, ncols, heights, scale, flags) {
    const shape = new Heightfield(nrows, ncols, heights, scale, flags);
    return new _ColliderDesc(shape);
  }
  /**
   * Create a new collider descriptor with a cylinder shape.
   *
   * @param halfHeight - The half-height of the cylinder, along the `y` axis.
   * @param radius - The radius of the cylinder basis.
   */
  static cylinder(halfHeight, radius) {
    const shape = new Cylinder(halfHeight, radius);
    return new _ColliderDesc(shape);
  }
  /**
   * Create a new collider descriptor with a cylinder shape with rounded corners.
   *
   * @param halfHeight - The half-height of the cylinder, along the `y` axis.
   * @param radius - The radius of the cylinder basis.
   * @param borderRadius - The radius of the cylinder's rounded edges and vertices.
   */
  static roundCylinder(halfHeight, radius, borderRadius) {
    const shape = new RoundCylinder(halfHeight, radius, borderRadius);
    return new _ColliderDesc(shape);
  }
  /**
   * Create a new collider descriptor with a cone shape.
   *
   * @param halfHeight - The half-height of the cone, along the `y` axis.
   * @param radius - The radius of the cone basis.
   */
  static cone(halfHeight, radius) {
    const shape = new Cone(halfHeight, radius);
    return new _ColliderDesc(shape);
  }
  /**
   * Create a new collider descriptor with a cone shape with rounded corners.
   *
   * @param halfHeight - The half-height of the cone, along the `y` axis.
   * @param radius - The radius of the cone basis.
   * @param borderRadius - The radius of the cone's rounded edges and vertices.
   */
  static roundCone(halfHeight, radius, borderRadius) {
    const shape = new RoundCone(halfHeight, radius, borderRadius);
    return new _ColliderDesc(shape);
  }
  /**
   * Computes the convex-hull of the given points and use the resulting
   * convex polyhedron as the shape for this new collider descriptor.
   *
   * @param points - The point that will be used to compute the convex-hull.
   */
  static convexHull(points) {
    const shape = new ConvexPolyhedron(points, null);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor that uses the given set of points assumed
   * to form a convex polyline (no convex-hull computation will be done).
   *
   * @param vertices - The vertices of the convex polyline.
   */
  static convexMesh(vertices, indices) {
    const shape = new ConvexPolyhedron(vertices, indices);
    return new _ColliderDesc(shape);
  }
  /**
   * Computes the convex-hull of the given points and use the resulting
   * convex polyhedron as the shape for this new collider descriptor. A
   * border is added to that convex polyhedron to give it round corners.
   *
   * @param points - The point that will be used to compute the convex-hull.
   * @param borderRadius - The radius of the round border added to the convex polyhedron.
   */
  static roundConvexHull(points, borderRadius) {
    const shape = new RoundConvexPolyhedron(points, null, borderRadius);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor that uses the given set of points assumed
   * to form a round convex polyline (no convex-hull computation will be done).
   *
   * @param vertices - The vertices of the convex polyline.
   * @param borderRadius - The radius of the round border added to the convex polyline.
   */
  static roundConvexMesh(vertices, indices, borderRadius) {
    const shape = new RoundConvexPolyhedron(
      vertices,
      indices,
      borderRadius
    );
    return new _ColliderDesc(shape);
  }
  // #endif
  /**
   * Creates a new collider descriptor with a compound shape.
   *
   * @param shapes - The array of shapes composing this compound. Must not be empty, and
   *                 must not contain other compound shapes (nested compound shapes are
   *                 not allowed).
   * @param positions - The array of positions for each shape (relative to the compound's origin).
   * @param rotations - The array of rotations for each shape (relative to the compound's orientation).
   */
  static compound(shapes, positions, rotations) {
    const shape = new Compound(shapes, positions, rotations);
    return new _ColliderDesc(shape);
  }
  /**
   * Creates a new collider descriptor with a compound shape automatically created
   * from a convex decomposition of the given triangle mesh (in 3D) or polyline (in 2D).
   *
   * @param vertices - The coordinates of the mesh's vertices.
   * @param indices - The indices of the mesh's triangles (in 3D) or segments (in 2D).
   * @param params - Optional VHACD parameters to control the decomposition.
   * @returns The collider descriptor, or `null` if the decomposition did not produce
   *          any convex part (e.g. if the input mesh is degenerate).
   */
  static convexDecomposition(vertices, indices, params) {
    let rawShape;
    if (params) {
      const rawParams = new RawVHACDParameters();
      if (params.alpha !== void 0) rawParams.alpha = params.alpha;
      if (params.beta !== void 0) rawParams.beta = params.beta;
      if (params.concavity !== void 0)
        rawParams.concavity = params.concavity;
      if (params.planeDownsampling !== void 0)
        rawParams.plane_downsampling = params.planeDownsampling;
      if (params.convexHullDownsampling !== void 0)
        rawParams.convex_hull_downsampling = params.convexHullDownsampling;
      if (params.maxConvexHulls !== void 0)
        rawParams.max_convex_hulls = params.maxConvexHulls;
      if (params.resolution !== void 0)
        rawParams.resolution = params.resolution;
      if (params.convexHullApproximation !== void 0)
        rawParams.convex_hull_approximation = params.convexHullApproximation;
      rawShape = RawShape.convexDecompositionWithParams(
        vertices,
        indices,
        rawParams
      );
      rawParams.free();
    } else {
      rawShape = RawShape.convexDecomposition(vertices, indices);
    }
    if (!rawShape) {
      return null;
    }
    const shape = Shape.fromRawShape(rawShape);
    return new _ColliderDesc(shape);
  }
  // #if DIM3
  /**
   * Sets the position of the collider to be created relative to the rigid-body it is attached to.
   */
  setTranslation(x, y, z) {
    if (typeof x != "number" || typeof y != "number" || typeof z != "number")
      throw TypeError("The translation components must be numbers.");
    this.translation = { x, y, z };
    return this;
  }
  // #endif
  /**
   * Sets the rotation of the collider to be created relative to the rigid-body it is attached to.
   *
   * @param rot - The rotation of the collider to be created relative to the rigid-body it is attached to.
   */
  setRotation(rot) {
    RotationOps.copy(this.rotation, rot);
    return this;
  }
  /**
   * Sets whether or not the collider being created is a sensor.
   *
   * A sensor collider does not take part of the physics simulation, but generates
   * proximity events.
   *
   * @param sensor - Set to `true` of the collider built is to be a sensor.
   */
  setSensor(sensor) {
    this.isSensor = sensor;
    return this;
  }
  /**
   * Sets whether the created collider will be enabled or disabled.
   * @param enabled − If set to `false` the collider will be disabled at creation.
   */
  setEnabled(enabled) {
    this.enabled = enabled;
    return this;
  }
  /**
   * Sets the contact skin of the collider.
   *
   * The contact skin acts as if the collider was enlarged with a skin of width `skin_thickness`
   * around it, keeping objects further apart when colliding.
   *
   * A non-zero contact skin can increase performance, and in some cases, stability. However
   * it creates a small gap between colliding object (equal to the sum of their skin). If the
   * skin is sufficiently small, this might not be visually significant or can be hidden by the
   * rendering assets.
   */
  setContactSkin(thickness) {
    this.contactSkin = thickness;
    return this;
  }
  /**
   * Sets the density of the collider being built.
   *
   * The mass and angular inertia tensor will be computed automatically based on this density and the collider’s shape.
   *
   * @param density - The density to set, must be greater or equal to 0. A density of 0 means that this collider
   *                  will not affect the mass or angular inertia of the rigid-body it is attached to.
   */
  setDensity(density) {
    this.massPropsMode = 0 /* Density */;
    this.density = density;
    return this;
  }
  /**
   * Sets the mass of the collider being built.
   *
   * The angular inertia tensor will be computed automatically based on this mass and the collider’s shape.
   *
   * @param mass - The mass to set, must be greater or equal to 0.
   */
  setMass(mass) {
    this.massPropsMode = 1 /* Mass */;
    this.mass = mass;
    return this;
  }
  // #if DIM3
  /**
   * Sets the mass properties of the collider being built.
   *
   * This replaces the mass-properties automatically computed from the collider's density and shape.
   * These mass-properties will be added to the mass-properties of the rigid-body this collider will be attached to.
   *
   * @param mass − The mass of the collider to create.
   * @param centerOfMass − The center-of-mass of the collider to create.
   * @param principalAngularInertia − The initial principal angular inertia of the collider to create.
   *                                  These are the eigenvalues of the angular inertia matrix.
   * @param angularInertiaLocalFrame − The initial local angular inertia frame of the collider to create.
   *                                   These are the eigenvectors of the angular inertia matrix.
   */
  setMassProperties(mass, centerOfMass, principalAngularInertia, angularInertiaLocalFrame) {
    this.massPropsMode = 2 /* MassProps */;
    this.mass = mass;
    VectorOps.copy(this.centerOfMass, centerOfMass);
    VectorOps.copy(this.principalAngularInertia, principalAngularInertia);
    RotationOps.copy(
      this.angularInertiaLocalFrame,
      angularInertiaLocalFrame
    );
    return this;
  }
  // #endif
  /**
   * Sets the restitution coefficient of the collider to be created.
   *
   * @param restitution - The restitution coefficient in `[0, 1]`. A value of 0 (the default) means no bouncing behavior
   *                   while 1 means perfect bouncing (though energy may still be lost due to numerical errors of the
   *                   constraints solver).
   */
  setRestitution(restitution) {
    this.restitution = restitution;
    return this;
  }
  /**
   * Sets the friction coefficient of the collider to be created.
   *
   * @param friction - The friction coefficient. Must be greater or equal to 0. This is generally smaller than 1. The
   *                   higher the coefficient, the stronger friction forces will be for contacts with the collider
   *                   being built.
   */
  setFriction(friction) {
    this.friction = friction;
    return this;
  }
  /**
   * Sets the rule used to combine the friction coefficients of two colliders
   * colliders involved in a contact.
   *
   * @param rule − The combine rule to apply.
   */
  setFrictionCombineRule(rule) {
    this.frictionCombineRule = rule;
    return this;
  }
  /**
   * Sets the rule used to combine the restitution coefficients of two colliders
   * colliders involved in a contact.
   *
   * @param rule − The combine rule to apply.
   */
  setRestitutionCombineRule(rule) {
    this.restitutionCombineRule = rule;
    return this;
  }
  /**
   * Sets the collision groups used by this collider.
   *
   * Two colliders will interact iff. their collision groups are compatible.
   * See the documentation of `InteractionGroups` for details on the used bit pattern.
   *
   * @param groups - The collision groups used for the collider being built.
   */
  setCollisionGroups(groups) {
    this.collisionGroups = groups;
    return this;
  }
  /**
   * Sets the solver groups used by this collider.
   *
   * Forces between two colliders in contact will be computed iff their solver
   * groups are compatible.
   * See the documentation of `InteractionGroups` for details on the used bit pattern.
   *
   * @param groups - The solver groups used for the collider being built.
   */
  setSolverGroups(groups) {
    this.solverGroups = groups;
    return this;
  }
  /**
   * Set the physics hooks active for this collider.
   *
   * Use this to enable custom filtering rules for contact/intersecstion pairs involving this collider.
   *
   * @param activeHooks - The hooks active for contact/intersection pairs involving this collider.
   */
  setActiveHooks(activeHooks) {
    this.activeHooks = activeHooks;
    return this;
  }
  /**
   * Set the events active for this collider.
   *
   * Use this to enable contact and/or intersection event reporting for this collider.
   *
   * @param activeEvents - The events active for contact/intersection pairs involving this collider.
   */
  setActiveEvents(activeEvents) {
    this.activeEvents = activeEvents;
    return this;
  }
  /**
   * Set the collision types active for this collider.
   *
   * @param activeCollisionTypes - The hooks active for contact/intersection pairs involving this collider.
   */
  setActiveCollisionTypes(activeCollisionTypes) {
    this.activeCollisionTypes = activeCollisionTypes;
    return this;
  }
  /**
   * Sets the total force magnitude beyond which a contact force event can be emitted.
   *
   * @param threshold - The force threshold to set.
   */
  setContactForceEventThreshold(threshold) {
    this.contactForceEventThreshold = threshold;
    return this;
  }
};

// gen3d/geometry/collider_set.ts
var ColliderSet = class {
  raw;
  map;
  /**
   * Release the WASM memory occupied by this collider set.
   */
  free() {
    if (!!this.raw) {
      this.raw.free();
    }
    this.raw = void 0;
    if (!!this.map) {
      this.map.clear();
    }
    this.map = void 0;
  }
  constructor(raw) {
    this.raw = raw || new RawColliderSet();
    this.map = new Coarena();
    if (raw) {
      raw.forEachColliderHandle((handle) => {
        this.map.set(handle, new Collider2(this, handle, null));
      });
    }
  }
  /** @internal */
  castClosure(f) {
    return (handle) => {
      if (!!f) {
        return f(this.get(handle));
      } else {
        return void 0;
      }
    };
  }
  /** @internal */
  finalizeDeserialization(bodies) {
    this.map.forEach(
      (collider) => collider.finalizeDeserialization(bodies)
    );
  }
  /**
   * Creates a new collider and return its integer handle.
   *
   * @param bodies - The set of bodies where the collider's parent can be found.
   * @param desc - The collider's description.
   * @param parentHandle - The integer handle of the rigid-body this collider is attached to.
   */
  createCollider(bodies, desc, parentHandle) {
    let hasParent = parentHandle != void 0 && parentHandle != null;
    if (hasParent && isNaN(parentHandle))
      throw Error(
        "Cannot create a collider with a parent rigid-body handle that is not a number."
      );
    let rawShape = desc.shape.intoRaw();
    let rawTra = VectorOps.intoRaw(desc.translation);
    let rawRot = RotationOps.intoRaw(desc.rotation);
    let rawCom = VectorOps.intoRaw(desc.centerOfMass);
    let rawPrincipalInertia = VectorOps.intoRaw(
      desc.principalAngularInertia
    );
    let rawInertiaFrame = RotationOps.intoRaw(
      desc.angularInertiaLocalFrame
    );
    let handle = this.raw.createCollider(
      desc.enabled,
      rawShape,
      rawTra,
      rawRot,
      desc.massPropsMode,
      desc.mass,
      rawCom,
      // #if DIM3
      rawPrincipalInertia,
      rawInertiaFrame,
      // #endif
      desc.density,
      desc.friction,
      desc.restitution,
      desc.frictionCombineRule,
      desc.restitutionCombineRule,
      desc.isSensor,
      desc.collisionGroups,
      desc.solverGroups,
      desc.activeCollisionTypes,
      desc.activeHooks,
      desc.activeEvents,
      desc.contactForceEventThreshold,
      desc.contactSkin,
      hasParent,
      hasParent ? parentHandle : 0,
      bodies.raw
    );
    rawShape.free();
    rawTra.free();
    rawRot.free();
    rawCom.free();
    rawPrincipalInertia.free();
    rawInertiaFrame.free();
    let parent = hasParent ? bodies.get(parentHandle) : null;
    let collider = new Collider2(this, handle, parent, desc.shape);
    this.map.set(handle, collider);
    return collider;
  }
  /**
   * Remove a collider from this set.
   *
   * @param handle - The integer handle of the collider to remove.
   * @param bodies - The set of rigid-body containing the rigid-body the collider is attached to.
   * @param wakeUp - If `true`, the rigid-body the removed collider is attached to will be woken-up automatically.
   */
  remove(handle, islands, bodies, wakeUp) {
    this.raw.remove(handle, islands.raw, bodies.raw, wakeUp);
    this.unmap(handle);
  }
  /**
   * Internal function, do not call directly.
   * @param handle
   */
  unmap(handle) {
    this.map.delete(handle);
  }
  /**
   * Gets the rigid-body with the given handle.
   *
   * @param handle - The handle of the rigid-body to retrieve.
   */
  get(handle) {
    return this.map.get(handle);
  }
  /**
   * The number of colliders on this set.
   */
  len() {
    return this.map.len();
  }
  /**
   * Does this set contain a collider with the given handle?
   *
   * @param handle - The collider handle to check.
   */
  contains(handle) {
    return this.get(handle) != null;
  }
  /**
   * Applies the given closure to each collider contained by this set.
   *
   * @param f - The closure to apply.
   */
  forEach(f) {
    this.map.forEach(f);
  }
  /**
   * Gets all colliders in the list.
   *
   * @returns collider list.
   */
  getAll() {
    return this.map.getAll();
  }
};

// gen3d/init.ts
import module from "./rapier.wasm";
async function init() {
  await __wbg_init({ module_or_path: module });
}

// gen3d/exports.ts
function version2() {
  return version();
}
function reserveMemory(extraBytesCount) {
  reserve_memory(extraBytesCount);
}

// gen3d/rapier.ts
var rapier_default = exports_exports;
export {
  ActiveCollisionTypes,
  ActiveEvents,
  ActiveHooks,
  Ball,
  BroadPhase,
  CCDSolver,
  Capsule,
  CharacterCollision,
  CoefficientCombineRule,
  Collider2 as Collider,
  ColliderDesc2 as ColliderDesc,
  ColliderSet,
  ColliderShapeCastHit,
  Compound,
  Cone,
  ContactSurfaces,
  ConvexPolyhedron,
  Cuboid,
  Cylinder,
  DebugRenderBuffers,
  DebugRenderPipeline,
  DynamicRayCastVehicleController,
  EventQueue,
  FeatureType,
  FixedImpulseJoint,
  FixedMultibodyJoint,
  GenericImpulseJoint,
  HalfSpace,
  HeightFieldFlags,
  Heightfield,
  ImpulseJoint,
  ImpulseJointSet,
  IntegrationParameters,
  IslandManager,
  JointAxesMask,
  JointAxis,
  JointData,
  JointType,
  KinematicCharacterController,
  MassPropsMode,
  MotorModel,
  MultibodyJoint,
  MultibodyJointSet,
  NarrowPhase,
  PhysicsPipeline,
  PidAxesMask,
  PidController,
  PointColliderProjection,
  PointProjection,
  Polyline,
  PrismaticImpulseJoint,
  PrismaticMultibodyJoint,
  Quaternion,
  QueryFilterFlags,
  Ray,
  RayColliderHit,
  RayColliderIntersection,
  RayIntersection,
  RevoluteImpulseJoint,
  RevoluteMultibodyJoint,
  RigidBody,
  RigidBodyDesc,
  RigidBodySet,
  RigidBodyType,
  RopeImpulseJoint,
  RotationOps,
  RoundCone,
  RoundConvexPolyhedron,
  RoundCuboid,
  RoundCylinder,
  RoundTriangle,
  SdpMatrix3,
  SdpMatrix3Ops,
  Segment,
  SerializationPipeline,
  Shape,
  ShapeCastHit,
  ShapeContact,
  ShapeType,
  SolverFlags,
  SphericalImpulseJoint,
  SphericalMultibodyJoint,
  SpringImpulseJoint,
  TempContactForceEvent,
  TempContactManifold,
  TriMesh,
  TriMeshFlags,
  Triangle,
  UnitImpulseJoint,
  UnitMultibodyJoint,
  Vector3,
  VectorOps,
  Voxels,
  World,
  rapier_default as default,
  init,
  reserveMemory,
  scratchBuffer,
  version2 as version
};
