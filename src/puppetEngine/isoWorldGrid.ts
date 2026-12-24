/**
 * Hearth & Roast — Canonical World-Space Isometric Grid & Scale Projection
 *
 * Pure, headless, framework-agnostic coordinate system shared by both the
 * isometric drafting grid renderer AND the mochi-bean capsule puppet renderer.
 *
 * Units:
 *   - 1.0 tile  = one 1x1 isometric floor diamond on the Y = 0 ground plane
 *   - 1.0 H     = one canonical vertical height unit rising straight up (+Y)
 *   - Puppet    = anchored strictly at world origin (0, 0, 0) on Y = 0
 *                 default rest crown height = 2.50H (124 puppet px -> 49.6 px/H)
 *   - Counter   = adjacent 1x1 tile directly in front of facing vector, 1.10H tall
 *
 * Zero React, zero DOM, zero rendering-library dependencies.
 */

import { clamp } from './capsuleEngine';
import type { Direction4 } from './types';

export interface WorldPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface ScreenPoint2D {
  x: number;
  y: number;
}

export interface IsoCameraState {
  /** Camera pan offset along screen X in base (zoom=1) logical pixels */
  panX: number;
  /** Camera pan offset along screen Y in base (zoom=1) logical pixels */
  panY: number;
  /** Uniform camera zoom factor (clamped to [0.5, 2.5]) */
  zoom: number;
}

export interface IsoViewportRect {
  dir: Direction4;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface IsoProjectionContext {
  dir: Direction4;
  rect: IsoViewportRect;
  /** Projected screen coordinate of world origin (0, 0, 0) */
  originX: number;
  originY: number;
  /** Puppet uniform scale factor in logical CSS pixels */
  puppetScale: number;
  /** Horizontal half-diagonal of a 1x1 floor tile diamond in logical CSS pixels */
  tileHalfW: number;
  /** Vertical half-diagonal of a 1x1 floor tile diamond in logical CSS pixels */
  tileHalfH: number;
  /** Vertical pixels per 1.0H world height unit in logical CSS pixels */
  heightUnitPx: number;
  /** Effective camera zoom */
  zoom: number;
}

export interface IsoStageOverlays {
  isometricGrid: boolean;
  tileFootprint: boolean;
  heightRuler: boolean;
  masterRootRing: boolean;
  ghostWorkstation: boolean;
}

export const DEFAULT_ISO_CAMERA: IsoCameraState = {
  panX: 0,
  panY: 0,
  zoom: 1.0,
};

export const DEFAULT_ISO_OVERLAYS: IsoStageOverlays = {
  isometricGrid: true,
  tileFootprint: true,
  heightRuler: true,
  masterRootRing: true,
  ghostWorkstation: false,
};

/** Default unscaled puppet height in capsuleEngine local px (crownApex to floor datum at capsuleHeight=1.30) */
export const DEFAULT_PUPPET_REST_HEIGHT_PX = 124.0;
/** Canonical in-game character height in H units */
export const CANONICAL_PUPPET_HEIGHT_H = 2.5;
/** Canonical café counter / workstation reference height in H units */
export const CANONICAL_COUNTER_HEIGHT_H = 1.1;
/** Overhang countertop lip thickness in H units */
export const COUNTER_TOP_THICKNESS_H = 0.085;
/** Vertical pixels per 1.0H unit at puppetScale = 1.0 (124 / 2.5 = 49.6) */
export const ISO_HEIGHT_UNIT_PX = DEFAULT_PUPPET_REST_HEIGHT_PX / CANONICAL_PUPPET_HEIGHT_H;
/**
 * 1x1 isometric tile diamond half-diagonals at puppetScale = 1.0 (exact 2:1 isometric ratio).
 * Default puppet base width (~89 px) spans ~67.4% of the 132 px tile diamond width.
 */
export const ISO_TILE_HALF_W = 66;
export const ISO_TILE_HALF_H = 33;

export const MIN_ISO_ZOOM = 0.5;
export const MAX_ISO_ZOOM = 2.5;

export const DIRECTION_WORLD_FORWARD: Record<
  Direction4,
  { x: number; z: number; isRearView: boolean; rulerSide: 'left' | 'right' }
> = {
  // (+1, 0) projects to (+halfW, +halfH) -> SE front-right
  SE: { x: 1, z: 0, isRearView: false, rulerSide: 'left' },
  // (0, +1) projects to (-halfW, +halfH) -> SW front-left
  SW: { x: 0, z: 1, isRearView: false, rulerSide: 'right' },
  // (0, -1) projects to (+halfW, -halfH) -> NE rear-right
  NE: { x: 0, z: -1, isRearView: true, rulerSide: 'left' },
  // (-1, 0) projects to (-halfW, -halfH) -> NW rear-left
  NW: { x: -1, z: 0, isRearView: true, rulerSide: 'right' },
};

export const QUAD_VIEWPORT_ORDER: Direction4[] = ['NE', 'NW', 'SE', 'SW'];

export function createInitialQuadCameras(): Record<Direction4, IsoCameraState> {
  return {
    NE: { ...DEFAULT_ISO_CAMERA },
    NW: { ...DEFAULT_ISO_CAMERA },
    SE: { ...DEFAULT_ISO_CAMERA },
    SW: { ...DEFAULT_ISO_CAMERA },
  };
}

export function clampIsoCamera(camera: IsoCameraState): IsoCameraState {
  return {
    panX: clamp(camera.panX, -420, 420),
    panY: clamp(camera.panY, -320, 320),
    zoom: clamp(camera.zoom, MIN_ISO_ZOOM, MAX_ISO_ZOOM),
  };
}

/**
 * Computes responsive viewport cell rectangles.
 * - `activeView === 'ALL'`: crisp 2x2 quad-viewport (NE top-left, NW top-right, SE bottom-left, SW bottom-right)
 * - single direction: full-stage 1x1 viewport
 */
export function computeIsoViewportRects(
  stageW: number,
  stageH: number,
  activeView: 'ALL' | Direction4
): IsoViewportRect[] {
  if (activeView !== 'ALL') {
    return [{ dir: activeView, x: 0, y: 0, w: stageW, h: stageH }];
  }
  const halfW = Math.floor(stageW * 0.5);
  const halfH = Math.floor(stageH * 0.5);
  const rightW = stageW - halfW;
  const bottomH = stageH - halfH;
  return [
    { dir: 'NE', x: 0, y: 0, w: halfW, h: halfH },
    { dir: 'NW', x: halfW, y: 0, w: rightW, h: halfH },
    { dir: 'SE', x: 0, y: halfH, w: halfW, h: bottomH },
    { dir: 'SW', x: halfW, y: halfH, w: rightW, h: bottomH },
  ];
}

/** Builds a locked-step IsoProjectionContext for one drafting cell and camera state */
export function createIsoProjectionContext(
  rect: IsoViewportRect,
  camera: IsoCameraState,
  isSingleView: boolean
): IsoProjectionContext {
  const safeZoom = clamp(camera.zoom, MIN_ISO_ZOOM, MAX_ISO_ZOOM);
  // Reserve comfortable space for 2.50H crown ruler, adjacent 1x1 workstation, and top cell caption
  const refW = isSingleView ? 380 : 320;
  const refH = isSingleView ? 260 : 250;
  const baseScale = clamp(Math.min(rect.w / refW, rect.h / refH), 0.48, 2.2);
  const puppetScale = baseScale * safeZoom;

  const tileHalfW = ISO_TILE_HALF_W * puppetScale;
  const tileHalfH = ISO_TILE_HALF_H * puppetScale;
  const heightUnitPx = ISO_HEIGHT_UNIT_PX * puppetScale;

  // Frame the character + 1x1 tile + 2.50H ruler comfortably centered in the cell
  const baseOriginX = rect.x + rect.w * 0.5;
  const topHeaderOffset = isSingleView ? 18 : 26;
  const usableH = Math.max(80, rect.h - topHeaderOffset);
  const baseOriginY =
    rect.y + topHeaderOffset + usableH * 0.5 + DEFAULT_PUPPET_REST_HEIGHT_PX * baseScale * 0.44;

  // Scale pan with zoom so the world origin stays locked cleanly relative to camera zoom
  const originX = baseOriginX + camera.panX * safeZoom;
  const originY = baseOriginY + camera.panY * safeZoom;

  return {
    dir: rect.dir,
    rect,
    originX,
    originY,
    puppetScale,
    tileHalfW,
    tileHalfH,
    heightUnitPx,
    zoom: safeZoom,
  };
}

/** Projects a 3D world point (x tile, y height in H units, z tile) to logical screen CSS pixels */
export function worldToScreen(
  wx: number,
  wy: number,
  wz: number,
  vp: IsoProjectionContext
): ScreenPoint2D {
  return {
    x: vp.originX + (wx - wz) * vp.tileHalfW,
    y: vp.originY + (wx + wz) * vp.tileHalfH - wy * vp.heightUnitPx,
  };
}

/** Analytical exact inverse of worldToScreen onto a horizontal plane at height `wy` (in H units) */
export function screenToWorld(
  sx: number,
  sy: number,
  wy: number,
  vp: IsoProjectionContext
): WorldPoint3D {
  const dx = (sx - vp.originX) / vp.tileHalfW;
  const dy = (sy - vp.originY + wy * vp.heightUnitPx) / vp.tileHalfH;
  return {
    x: (dx + dy) * 0.5,
    y: wy,
    z: (dy - dx) * 0.5,
  };
}

/** Returns the 4 projected floor corners [N, E, S, W] of the 1x1 tile centered at (tileX, tileZ) */
export function getTileDiamondCorners(
  tileX: number,
  tileZ: number,
  vp: IsoProjectionContext,
  elevationH = 0
): [ScreenPoint2D, ScreenPoint2D, ScreenPoint2D, ScreenPoint2D] {
  return [
    worldToScreen(tileX - 0.5, elevationH, tileZ - 0.5, vp), // N (top)
    worldToScreen(tileX + 0.5, elevationH, tileZ - 0.5, vp), // E (right)
    worldToScreen(tileX + 0.5, elevationH, tileZ + 0.5, vp), // S (bottom)
    worldToScreen(tileX - 0.5, elevationH, tileZ + 0.5, vp), // W (left)
  ];
}

export interface GhostWorkstationBounds {
  tileX: number;
  tileZ: number;
  heightH: number;
  isRearOfCharacter: boolean;
  base: [ScreenPoint2D, ScreenPoint2D, ScreenPoint2D, ScreenPoint2D];
  top: [ScreenPoint2D, ScreenPoint2D, ScreenPoint2D, ScreenPoint2D];
  lipBottom: [ScreenPoint2D, ScreenPoint2D, ScreenPoint2D, ScreenPoint2D];
}

/**
 * Computes the adjacent 1x1 x 1.10H Ghost Workstation counter volume directly in front
 * of the character's facing vector (guaranteed zero overlap with the (0,0) actor tile).
 */
export function getGhostWorkstationBounds(
  dir: Direction4,
  vp: IsoProjectionContext,
  heightH = CANONICAL_COUNTER_HEIGHT_H
): GhostWorkstationBounds {
  const fwd = DIRECTION_WORLD_FORWARD[dir];
  const tileX = fwd.x;
  const tileZ = fwd.z;
  return {
    tileX,
    tileZ,
    heightH,
    isRearOfCharacter: fwd.isRearView,
    base: getTileDiamondCorners(tileX, tileZ, vp, 0),
    lipBottom: getTileDiamondCorners(tileX, tileZ, vp, Math.max(0, heightH - COUNTER_TOP_THICKNESS_H)),
    top: getTileDiamondCorners(tileX, tileZ, vp, heightH),
  };
}

export interface HeightRulerProjection {
  side: 'left' | 'right';
  basePt: ScreenPoint2D;
  counterPt: ScreenPoint2D;
  crownPt: ScreenPoint2D;
  floorAxisPt: ScreenPoint2D;
  counterAxisPt: ScreenPoint2D;
  crownAxisPt: ScreenPoint2D;
  ticks: { h: number; pt: ScreenPoint2D; isMajor: boolean }[];
}

/** Computes world-locked vertical height ruler ticks at 0.00H, 1.10H, and 2.50H */
export function getHeightRulerProjection(
  dir: Direction4,
  vp: IsoProjectionContext
): HeightRulerProjection {
  const side = DIRECTION_WORLD_FORWARD[dir].rulerSide;
  // Place along the screen-horizontal axis (wx + wz = 0) so wy=0 aligns strictly with originY
  const offset = side === 'left' ? -0.92 : 0.92;
  const rx = offset;
  const rz = -offset;

  const tickHeights = [0, 0.25, 0.5, 0.75, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5];
  const majorSet = new Set([0, 1.1, 2.5]);

  return {
    side,
    basePt: worldToScreen(rx, 0, rz, vp),
    counterPt: worldToScreen(rx, CANONICAL_COUNTER_HEIGHT_H, rz, vp),
    crownPt: worldToScreen(rx, CANONICAL_PUPPET_HEIGHT_H, rz, vp),
    floorAxisPt: worldToScreen(0, 0, 0, vp),
    counterAxisPt: worldToScreen(0, CANONICAL_COUNTER_HEIGHT_H, 0, vp),
    crownAxisPt: worldToScreen(0, CANONICAL_PUPPET_HEIGHT_H, 0, vp),
    ticks: tickHeights.map((h) => ({
      h,
      pt: worldToScreen(rx, h, rz, vp),
      isMajor: majorSet.has(h),
    })),
  };
}

/** Finds which viewport cell contains the given logical canvas point `(px, py)` */
export function hitTestIsoViewport(
  px: number,
  py: number,
  rects: IsoViewportRect[]
): IsoViewportRect | null {
  for (const r of rects) {
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) {
      return r;
    }
  }
  return rects[0] ?? null;
}

/** Projects a floor-plane circle of radius `radiusTiles` centered at (0, 0, 0) */
export function getMasterRootRingPoints(
  vp: IsoProjectionContext,
  radiusTiles = 0.41,
  segments = 36
): ScreenPoint2D[] {
  const pts: ScreenPoint2D[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(worldToScreen(Math.cos(theta) * radiusTiles, 0, Math.sin(theta) * radiusTiles, vp));
  }
  return pts;
}

/** Computes world-space floor facing pointer arrow aligned strictly with the quadrant's heading vector */
export function getMasterRootArrowPoints(
  dir: Direction4,
  vp: IsoProjectionContext
): { start: ScreenPoint2D; tip: ScreenPoint2D; wingL: ScreenPoint2D; wingR: ScreenPoint2D } {
  const fwd = DIRECTION_WORLD_FORWARD[dir];
  const perpX = -fwd.z;
  const perpZ = fwd.x;

  const start = worldToScreen(fwd.x * 0.34, 0, fwd.z * 0.34, vp);
  const tip = worldToScreen(fwd.x * 0.64, 0, fwd.z * 0.64, vp);
  const wingL = worldToScreen(fwd.x * 0.49 + perpX * 0.1, 0, fwd.z * 0.49 + perpZ * 0.1, vp);
  const wingR = worldToScreen(fwd.x * 0.49 - perpX * 0.1, 0, fwd.z * 0.49 - perpZ * 0.1, vp);
  return { start, tip, wingL, wingR };
}
