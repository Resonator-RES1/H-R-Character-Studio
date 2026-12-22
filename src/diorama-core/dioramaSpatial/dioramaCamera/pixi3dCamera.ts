/**
 * Hearth & Roast — Exact 2:1 Dimetric Orthographic Camera Bridge for @pixi/3d
 *
 * Establishes a 0.00px mathematical isomorphism between Hearth & Roast's
 * 2D isometric viewport (`IsoViewport` / `worldToScreen` / `screenToWorld`)
 * and `@pixi/3d`'s right-handed 3D `Camera3D` in orthographic mode:
 *
 *   World (wx, wy, wz)  <-->  3D (X = wx, Y = wz * ISO_3D_Y_SCALE, Z = wy)
 *
 * Where `ISO_3D_Y_SCALE = Math.sqrt(2 / 3)` and camera pitch `phi = 30° (PI/6)`
 * yields an exact 2:1 dimetric ratio matching `BASE_TILE_HALF_W : BASE_TILE_HALF_H`
 * across all 4 cardinal angles AND continuous 360° camera yaw orbits.
 */

import {
  IsoViewport,
  getCameraAngleRad,
  screenToWorld,
} from './isoProjection';

/** Exact 2:1 dimetric camera elevation angle (30 degrees above XZ ground plane) */
export const ISO_3D_PITCH_RAD = Math.PI / 6;
export const ISO_3D_COS_PITCH = Math.cos(ISO_3D_PITCH_RAD); // sqrt(3) / 2
export const ISO_3D_SIN_PITCH = Math.sin(ISO_3D_PITCH_RAD); // 0.5

/**
 * Vertical scale factor mapping Hearth & Roast tile elevation (`wz`) to 3D `+Y`
 * so `1.0` tile of height projects to `tileHalfW * zoom` screen pixels vertically,
 * matching `worldToScreen` identically.
 */
export const ISO_3D_Y_SCALE = Math.sqrt(2 / 3);

/**
 * Compensation multiplier for strictly vertical (`cylindrical`) `Sprite3D` billboards
 * so their foreshortened projection under the 30° pitch matches exact 2D sprite pixel height.
 */
export const ISO_3D_BILLBOARD_HEIGHT_SCALE = 1 / ISO_3D_COS_PITCH; // 2 / sqrt(3)

/** Default camera pullback distance from the ground target along the viewing axis */
export const ISO_3D_CAMERA_DISTANCE = 140;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface Pixi3DCameraPose {
  position: Vec3Tuple;
  target: Vec3Tuple;
  /** Half-width of the orthographic frustum in 3D world units (`camera.orthographicSize`) */
  orthographicSize: number;
  near: number;
  far: number;
  /** Unit camera basis vectors in 3D world space (used for billboard offsets & unit tests) */
  right: Vec3Tuple;
  up: Vec3Tuple;
  /** Horizontal unit vector in XZ pointing FROM target TOWARD the camera */
  forwardXZ: Vec3Tuple;
  /** CSS pixels per 1.0 horizontal 3D world unit on screen */
  pixelsPerWorldUnit: number;
  /** Camera azimuth angle in radians (`yawRad + PI / 4`) */
  azimuthRad: number;
}

/**
 * Converts Hearth & Roast world coordinates `(wx, wy, wz)` into `@pixi/3d` coordinates `(x, y, z)`.
 */
export function worldToPixi3D(wx: number, wy: number, wz = 0): Vec3Tuple {
  return {
    x: wx,
    y: wz * ISO_3D_Y_SCALE,
    z: wy,
  };
}

/**
 * Computes the exact `@pixi/3d` orthographic `Camera3D` pose that matches
 * `worldToScreen(wx, wy, wz, vp)` with optional screen-space shake and rotation pulse.
 */
export function computePixi3DCameraPose(
  vp: IsoViewport,
  shakeX = 0,
  shakeY = 0,
  pulseScale = 1
): Pixi3DCameraPose {
  const safeW = Math.max(1, vp.width);
  const safeH = Math.max(1, vp.height);
  const effectiveZoom = Math.max(0.05, vp.zoom * pulseScale);

  // Build an effective viewport incorporating screen shake & pulse scale around screen center
  const effVp: IsoViewport =
    shakeX === 0 && shakeY === 0 && pulseScale === 1
      ? vp
      : {
          ...vp,
          zoom: effectiveZoom,
          panX: vp.panX * pulseScale + shakeX,
          panY:
            vp.panY * pulseScale +
            shakeY +
            safeH * 0.06 * (pulseScale - 1),
        };

  // Exact world ground point sitting at the geometric center (width/2, height/2) of the view
  const center = screenToWorld(safeW * 0.5, safeH * 0.5, effVp);
  const yawRad = effVp.yawRad !== undefined ? effVp.yawRad : getCameraAngleRad(effVp.angle);
  const azimuthRad = yawRad + Math.PI * 0.25;

  const cosAz = Math.cos(azimuthRad);
  const sinAz = Math.sin(azimuthRad);

  // Direction from target toward camera
  const dirX = cosAz * ISO_3D_COS_PITCH;
  const dirY = ISO_3D_SIN_PITCH;
  const dirZ = sinAz * ISO_3D_COS_PITCH;

  const target: Vec3Tuple = { x: center.wx, y: 0, z: center.wy };
  const position: Vec3Tuple = {
    x: target.x + dirX * ISO_3D_CAMERA_DISTANCE,
    y: target.y + dirY * ISO_3D_CAMERA_DISTANCE,
    z: target.z + dirZ * ISO_3D_CAMERA_DISTANCE,
  };

  // Exact pixels per 1.0 unit along camera Right axis:
  // In worldToScreen: sx = (u - v) * tileHalfW * zoom; along Right, dot((wx, 0, wy), Right) = (u - v) / sqrt(2)
  const pixelsPerWorldUnit = Math.max(1e-4, effVp.tileHalfW * effectiveZoom * Math.SQRT2);
  const orthographicSize = (safeW * 0.5) / pixelsPerWorldUnit;

  // Orthonormal camera basis matching lookAt(target) with worldUp = (0, 1, 0)
  const right: Vec3Tuple = { x: sinAz, y: 0, z: -cosAz };
  const up: Vec3Tuple = {
    x: -cosAz * ISO_3D_SIN_PITCH,
    y: ISO_3D_COS_PITCH,
    z: -sinAz * ISO_3D_SIN_PITCH,
  };
  const forwardXZ: Vec3Tuple = { x: cosAz, y: 0, z: sinAz };

  return {
    position,
    target,
    orthographicSize,
    near: 1,
    far: 380,
    right,
    up,
    forwardXZ,
    pixelsPerWorldUnit,
    azimuthRad,
  };
}

/**
 * Pure orthographic projection reference matching `@pixi/3d` `Camera3D` for deterministic
 * unit testing of screen-space alignment against `worldToScreen`.
 */
export function projectWorldPointWithPose(
  wx: number,
  wy: number,
  wz: number,
  pose: Pixi3DCameraPose,
  viewWidth: number,
  viewHeight: number
): { sx: number; sy: number } {
  const p = worldToPixi3D(wx, wy, wz);
  const rx = p.x - pose.target.x;
  const ry = p.y - pose.target.y;
  const rz = p.z - pose.target.z;

  const camX = rx * pose.right.x + ry * pose.right.y + rz * pose.right.z;
  const camY = rx * pose.up.x + ry * pose.up.y + rz * pose.up.z;

  const halfW = pose.orthographicSize;
  const aspect = Math.max(1, viewWidth) / Math.max(1, viewHeight);
  const halfH = halfW / aspect;

  const ndcX = camX / halfW;
  const ndcY = camY / halfH;

  return {
    sx: (ndcX * 0.5 + 0.5) * viewWidth,
    sy: (0.5 - ndcY * 0.5) * viewHeight,
  };
}

export interface Pixi3DGroundHit {
  wx: number;
  wy: number;
  tileX: number;
  tileY: number;
}

/**
 * Analytical orthographic ray-to-ground-plane (`y = 0`) intersection matching
 * `@pixi/3d`'s `View3D.screenToWorld(point, new Plane(new Vector3(0, 1, 0), 0))`.
 *
 * Uses the exact `Pixi3DCameraPose` basis so pointer picking, drag-painting,
 * prop placement, and deterministic Node unit tests share one single 3D camera
 * matrix with zero 2D isometric drift.
 */
export function raycastGroundPlaneFromPose(
  sx: number,
  sy: number,
  pose: Pixi3DCameraPose,
  viewWidth: number,
  viewHeight: number
): Pixi3DGroundHit {
  const safeW = Math.max(1, viewWidth);
  const safeH = Math.max(1, viewHeight);
  const halfW = pose.orthographicSize;
  const aspect = safeW / safeH;
  const halfH = halfW / aspect;

  const ndcX = (sx / safeW) * 2 - 1;
  const ndcY = 1 - (sy / safeH) * 2;
  const camX = ndcX * halfW;
  const camY = ndcY * halfH;

  // Point on camera-parallel plane passing through pose.target (y = 0)
  const p0x = pose.target.x + pose.right.x * camX + pose.up.x * camY;
  const p0y = pose.target.y + pose.right.y * camX + pose.up.y * camY;
  const p0z = pose.target.z + pose.right.z * camX + pose.up.z * camY;

  // Constant orthographic viewing direction (from camera position toward target)
  const dirX = -pose.forwardXZ.x * ISO_3D_COS_PITCH;
  const dirY = -ISO_3D_SIN_PITCH;
  const dirZ = -pose.forwardXZ.z * ISO_3D_COS_PITCH;

  const t = -p0y / dirY;
  const wx = p0x + dirX * t;
  const wy = p0z + dirZ * t;

  return {
    wx,
    wy,
    tileX: Math.floor(wx + 1e-7),
    tileY: Math.floor(wy + 1e-7),
  };
}

/**
 * Convenience wrapper that computes the active orthographic 3D camera pose for
 * `vp` (including optional shake/pulse) and intersects the cursor ray with `y = 0`.
 */
export function raycastGroundPlaneForViewport(
  sx: number,
  sy: number,
  vp: IsoViewport,
  shakeX = 0,
  shakeY = 0,
  pulseScale = 1
): Pixi3DGroundHit {
  const pose = computePixi3DCameraPose(vp, shakeX, shakeY, pulseScale);
  return raycastGroundPlaneFromPose(sx, sy, pose, vp.width, vp.height);
}

