import { CameraAngle, CardinalDir } from '../types';

export const CAMERA_ANGLES: readonly CameraAngle[] = ['SE', 'SW', 'NW', 'NE'] as const;

export function rotateCameraAngle(current: CameraAngle, delta: 1 | -1 = 1): CameraAngle {
  const idx = CAMERA_ANGLES.indexOf(current);
  const next = (idx + delta + CAMERA_ANGLES.length) % CAMERA_ANGLES.length;
  return CAMERA_ANGLES[next];
}

export function getCameraAngleRad(angle: CameraAngle): number {
  switch (angle) {
    case 'SE':
      return 0;
    case 'SW':
      return Math.PI * 0.5;
    case 'NW':
      return Math.PI;
    case 'NE':
      return Math.PI * 1.5;
  }
}

export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function getCameraAngleLabel(angle: CameraAngle): string {
  switch (angle) {
    case 'SE':
      return 'SE · Front-Right';
    case 'SW':
      return 'SW · Front-Left';
    case 'NW':
      return 'NW · Rear-Left';
    case 'NE':
      return 'NE · Rear-Right';
  }
}

/**
 * Returns the two outer-facing cardinal directions that face TOWARD the camera
 * and therefore drop to low cutaway height so interiors are never occluded.
 */
export function getFrontCutawayDirections(angle: CameraAngle): [CardinalDir, CardinalDir] {
  switch (angle) {
    case 'SE':
      return ['E', 'S'];
    case 'SW':
      return ['S', 'W'];
    case 'NW':
      return ['W', 'N'];
    case 'NE':
      return ['N', 'E'];
  }
}

export function isFrontCutawayDir(dir: CardinalDir | null, angle: CameraAngle): boolean {
  if (!dir) return false;
  const [d1, d2] = getFrontCutawayDirections(angle);
  return dir === d1 || dir === d2;
}

/**
 * Maps world grid coordinates (wx, wy) relative to pivot (cx, cy) into
 * camera-local isometric axes (u, v) where:
 *  +u projects down-right
 *  +v projects down-left
 *  depth = u + v (strictly increases toward viewer)
 *
 * Optional `yawRad` enables smooth eased 90° camera turns without losing exact discrete math at rest.
 */
export function worldToCameraUV(
  wx: number,
  wy: number,
  cx: number,
  cy: number,
  angle: CameraAngle,
  yawRad?: number,
  cosYaw?: number,
  sinYaw?: number
): { u: number; v: number } {
  const dx = wx - cx;
  const dy = wy - cy;
  if (yawRad !== undefined) {
    const c = cosYaw !== undefined ? cosYaw : Math.cos(yawRad);
    const s = sinYaw !== undefined ? sinYaw : Math.sin(yawRad);
    return {
      u: dx * c + dy * s,
      v: -dx * s + dy * c,
    };
  }
  switch (angle) {
    case 'SE':
      return { u: dx, v: dy };
    case 'SW':
      return { u: dy, v: -dx };
    case 'NW':
      return { u: -dx, v: -dy };
    case 'NE':
      return { u: -dy, v: dx };
  }
}

export function cameraUVToWorld(
  u: number,
  v: number,
  cx: number,
  cy: number,
  angle: CameraAngle,
  yawRad?: number,
  cosYaw?: number,
  sinYaw?: number
): { wx: number; wy: number } {
  if (yawRad !== undefined) {
    const c = cosYaw !== undefined ? cosYaw : Math.cos(yawRad);
    const s = sinYaw !== undefined ? sinYaw : Math.sin(yawRad);
    return {
      wx: cx + u * c - v * s,
      wy: cy + u * s + v * c,
    };
  }
  switch (angle) {
    case 'SE':
      return { wx: cx + u, wy: cy + v };
    case 'SW':
      return { wx: cx - v, wy: cy + u };
    case 'NW':
      return { wx: cx - u, wy: cy - v };
    case 'NE':
      return { wx: cx + v, wy: cy - u };
  }
}

export interface IsoViewport {
  width: number;
  height: number;
  panX: number;
  panY: number;
  zoom: number;
  angle: CameraAngle;
  /** Optional continuous yaw in radians used during eased 90° camera rotation transitions */
  yawRad?: number;
  /** Optional precomputed cos(yawRad) to eliminate per-vertex Math.cos during yaw frames */
  cosYaw?: number;
  /** Optional precomputed sin(yawRad) to eliminate per-vertex Math.sin during yaw frames */
  sinYaw?: number;
  pivotX: number;
  pivotY: number;
  /** Half-width of 1 isometric tile at zoom=1 */
  tileHalfW: number;
  /** Half-height of 1 isometric tile at zoom=1 (2:1 dimetric ratio) */
  tileHalfH: number;
  /** Optional screen-space frustum culling rect used during direct renders and viewport-scoped cache bakes */
  cullBounds?: { minSx: number; maxSx: number; minSy: number; maxSy: number };
}

export function worldToScreen(
  wx: number,
  wy: number,
  wz: number,
  vp: IsoViewport
): { sx: number; sy: number } {
  const dx = wx - vp.pivotX;
  const dy = wy - vp.pivotY;
  let u: number;
  let v: number;
  if (vp.yawRad !== undefined) {
    const c = vp.cosYaw !== undefined ? vp.cosYaw : Math.cos(vp.yawRad);
    const s = vp.sinYaw !== undefined ? vp.sinYaw : Math.sin(vp.yawRad);
    u = dx * c + dy * s;
    v = -dx * s + dy * c;
  } else {
    switch (vp.angle) {
      case 'SE':
        u = dx;
        v = dy;
        break;
      case 'SW':
        u = dy;
        v = -dx;
        break;
      case 'NW':
        u = -dx;
        v = -dy;
        break;
      case 'NE':
        u = -dy;
        v = dx;
        break;
    }
  }
  const hw = vp.tileHalfW * vp.zoom;
  const hh = vp.tileHalfH * vp.zoom;
  return {
    sx: vp.width * 0.5 + vp.panX + (u - v) * hw,
    sy: vp.height * 0.56 + vp.panY + (u + v) * hh - wz * hw,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  vp: IsoViewport
): { wx: number; wy: number; tileX: number; tileY: number } {
  const hw = vp.tileHalfW * vp.zoom;
  const hh = vp.tileHalfH * vp.zoom;
  const dx = (sx - (vp.width * 0.5 + vp.panX)) / hw;
  const dy = (sy - (vp.height * 0.56 + vp.panY)) / hh;
  const u = (dx + dy) * 0.5;
  const v = (dy - dx) * 0.5;
  const { wx, wy } = cameraUVToWorld(
    u,
    v,
    vp.pivotX,
    vp.pivotY,
    vp.angle,
    vp.yawRad,
    vp.cosYaw,
    vp.sinYaw
  );
  return {
    wx,
    wy,
    tileX: Math.floor(wx),
    tileY: Math.floor(wy),
  };
}

/**
 * Computes the exact viewport (panX, panY) required so that world ground point
 * (anchorWx, anchorWy, wz = 0) projects to exact screen coordinates (anchorSx, anchorSy)
 * across any continuous yawRad or discrete camera angle and zoom.
 */
export function computePanForLockedAnchor(
  anchorWx: number,
  anchorWy: number,
  anchorSx: number,
  anchorSy: number,
  vp: Pick<
    IsoViewport,
    | 'width'
    | 'height'
    | 'zoom'
    | 'angle'
    | 'yawRad'
    | 'cosYaw'
    | 'sinYaw'
    | 'pivotX'
    | 'pivotY'
    | 'tileHalfW'
    | 'tileHalfH'
  >
): { panX: number; panY: number } {
  const { u, v } = worldToCameraUV(
    anchorWx,
    anchorWy,
    vp.pivotX,
    vp.pivotY,
    vp.angle,
    vp.yawRad,
    vp.cosYaw,
    vp.sinYaw
  );
  const hw = vp.tileHalfW * vp.zoom;
  const hh = vp.tileHalfH * vp.zoom;
  return {
    panX: anchorSx - vp.width * 0.5 - (u - v) * hw,
    panY: anchorSy - vp.height * 0.56 - (u + v) * hh,
  };
}

