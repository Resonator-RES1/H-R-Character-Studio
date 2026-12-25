/**
 * Hearth & Roast — Wall Prop Culler & 0.5T Wall-Face Raycaster
 *
 * Bridges `CompiledCompositeScene` (architecture) with the pure-sim 0.5T wall
 * occupancy engine and `@pixi/3d` camera raycasting:
 * - Extracts canonical tile-edge wall descriptors (`CanonicalWallSegmentDescriptor[]`)
 *   including all architectural openings (windows, archways, sconces) across full walls.
 * - Computes camera-aware visibility across all 4 rotations (`SE`, `SW`, `NW`, `NE`)
 *   so any `WALL_CELL` prop on a dropped foreground wall or hidden back face hides cleanly.
 * - Provides exact analytical orthographic raycasting onto visible wall faces, snapping
 *   to the 0.5T × 0.5T sub-grid (`u ∈ {0,1}`, `v ∈ {0..7}`).
 */

import {
  CanonicalWallEdge,
  CanonicalWallSegmentDescriptor,
  DECOR_PROP_CATALOG,
  PlacedDecorProp,
  WallArchitecturalReserve,
  WallSubGridAnchor,
  canonicalEdgeFacingTile,
  canonicalEdgeKey,
  canonicalEdgeNormal,
} from '../dioramaSim/dioramaPlacement';
import { lotArchetypeToRoomArchetype } from '../dioramaSim/dioramaRooms';
import {
  COMPOSITE_METRICS,
  CompiledCompositeScene,
  HALF_WALL_THICKNESS,
  Z2WallSegment,
} from '../dioramaArchitecture/compositeCompiler';
import { IsoViewport, getCameraAngleRad } from '../dioramaSpatial/dioramaCamera/isoProjection';
import {
  ISO_3D_COS_PITCH,
  ISO_3D_SIN_PITCH,
  ISO_3D_Y_SCALE,
  computePixi3DCameraPose,
} from '../dioramaSpatial/dioramaCamera/pixi3dCamera';
import type { CameraAngle, SolvedWorldGeometry } from '../dioramaSpatial/types';

export interface VisibleWallFaceInfo {
  edge: CanonicalWallEdge;
  /** World-space plane coordinate (wx for W walls, wy for N walls) on the inner plaster face */
  planeCoord: number;
  /** Outward face normal in world XY */
  nx: number;
  ny: number;
  /** True when the wall stands full-height (4.0T) and faces the active camera */
  visible: boolean;
  /** Underlying room archetype on the facing side */
  facingRoomArchetype: CanonicalWallSegmentDescriptor['facingRoomArchetype'];
}

export interface WallFaceRaycastHit {
  anchor: WallSubGridAnchor;
  worldX: number;
  worldY: number;
  worldZ: number;
  normalX: number;
  normalY: number;
  distanceT: number;
}

/**
 * Returns the camera's horizontal view-from direction `(fx, fy)` in world XY
 * (pointing from target toward camera) for any cardinal `CameraAngle`.
 */
export function getCameraForwardXY(angle: CameraAngle): { fx: number; fy: number } {
  const azimuth = getCameraAngleRad(angle) + Math.PI * 0.25;
  return { fx: Math.cos(azimuth), fy: Math.sin(azimuth) };
}

/**
 * Computes world-space anchor center `(wx, wy, wz)` + outward normal for any
 * `WallSubGridAnchor` and `wallSizeCells` footprint (`cols × rows` in 0.5T units).
 */
export function resolveWallAnchorWorldPose(
  anchor: WallSubGridAnchor,
  cols: number,
  rows: number,
  wallOffsetT: number,
  planeCoord?: number
): {
  wx: number;
  wy: number;
  wz: number;
  nx: number;
  ny: number;
  /** Yaw rotation in radians around 3D +Y so a local +Z front-facing card faces `(nx, ny)` */
  yawRad: number;
} {
  const { nx, ny } = canonicalEdgeNormal(anchor.edge);
  const faceDist = HALF_WALL_THICKNESS + wallOffsetT;
  const spanHalfT = cols * 0.25;
  const heightHalfT = rows * 0.25;
  const wz = anchor.v * 0.5 + heightHalfT;

  if (anchor.edge.axis === 'N') {
    const wx = anchor.edge.x + anchor.u * 0.5 + spanHalfT;
    const wy =
      planeCoord !== undefined ? planeCoord + ny * wallOffsetT : anchor.edge.y + ny * faceDist;
    // Local +Z faces +wy (South, ny=+1) at yaw 0; faces -wy (North, ny=-1) at yaw PI
    const yawRad = ny > 0 ? 0 : Math.PI;
    return { wx, wy, wz, nx, ny, yawRad };
  }

  const wx =
    planeCoord !== undefined ? planeCoord + nx * wallOffsetT : anchor.edge.x + nx * faceDist;
  const wy = anchor.edge.y + anchor.u * 0.5 + spanHalfT;
  // Local +Z faces +wx (East, nx=+1) at yaw +PI/2; faces -wx (West, nx=-1) at yaw -PI/2
  const yawRad = nx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  return { wx, wy, wz, nx, ny, yawRad };
}

/**
 * Extracts canonical wall segments + architectural opening reservations (`window`, `archway`,
 * `sconce`) from a `CompiledCompositeScene` and its `SolvedWorldGeometry`.
 *
 * Emits BOTH full-height walls AND dropped foreground walls (tagging visible full-height
 * walls cleanly in `visibleEdgeKeys`) so pure-sim wall validation always sees all physical
 * walls regardless of camera rotation, while `wallPropCuller` hides dropped foreground props!
 */
export function extractCanonicalWallsFromScene(
  scene: CompiledCompositeScene,
  geometry: SolvedWorldGeometry,
  cameraAngle: CameraAngle
): {
  allSegments: CanonicalWallSegmentDescriptor[];
  visibleFaces: Map<string, VisibleWallFaceInfo>;
} {
  const { fx, fy } = getCameraForwardXY(cameraAngle);
  const openingsByEdge = new Map<string, WallArchitecturalReserve[]>();

  const pushOpening = (edge: CanonicalWallEdge, reserve: WallArchitecturalReserve) => {
    const k = canonicalEdgeKey(edge);
    let list = openingsByEdge.get(k);
    if (!list) {
      list = [];
      openingsByEdge.set(k, list);
    }
    list.push(reserve);
  };

  const toCanonicalFixedCoord = (
    rawLineCoord: number,
    outwardDir: 'N' | 'S' | 'E' | 'W' | null
  ): number => {
    if (geometry.isDirectBoundaryLayout) return Math.round(rawLineCoord);
    if (outwardDir === 'S' || outwardDir === 'E') return Math.floor(rawLineCoord);
    if (outwardDir === 'N' || outwardDir === 'W') return Math.ceil(rawLineCoord);
    return Math.round(rawLineCoord);
  };

  // 1. Collect archway openings along both sides of their physical wall edge
  for (const arch of scene.z3.archways) {
    const axis: 'N' | 'W' = arch.orientation === 'H' ? 'N' : 'W';
    const minCoord = Math.floor(axis === 'N' ? Math.min(arch.x1, arch.x2) : Math.min(arch.y1, arch.y2));
    const maxCoord = Math.ceil(axis === 'N' ? Math.max(arch.x1, arch.x2) : Math.max(arch.y1, arch.y2));
    const fixedCoord = toCanonicalFixedCoord(axis === 'N' ? arch.y1 : arch.x1, arch.outwardDir);
    const vSpan = Math.min(7, Math.ceil(COMPOSITE_METRICS.archHeight * 2));

    for (let c = minCoord; c < maxCoord; c++) {
      for (const side of ['A', 'B'] as const) {
        const edge: CanonicalWallEdge =
          axis === 'N'
            ? { x: c, y: fixedCoord, axis: 'N', side }
            : { x: fixedCoord, y: c, axis: 'W', side };
        pushOpening(edge, {
          kind: 'archway',
          uStart: 0,
          uSpan: 2,
          vStart: 0,
          vSpan,
        });
      }
    }
  }

  // 2. Collect window apertures & inferred wall sconces from Z2 wall segments
  const registerWindowOpenings = (seg: Z2WallSegment) => {
    const axis: 'N' | 'W' = seg.orientation === 'H' ? 'N' : 'W';
    const fixedCoord = toCanonicalFixedCoord(axis === 'N' ? seg.y1 : seg.x1, seg.outwardDir);
    for (const win of seg.windows) {
      const halfW = win.widthTiles * 0.5;
      const startTile = Math.floor(win.centerCoord - halfW);
      const endTile = Math.ceil(win.centerCoord + halfW);
      const vStart = Math.max(1, Math.floor(win.sillZ * 2));
      const vEnd = Math.min(7, Math.ceil((win.sillZ + win.heightTiles) * 2));
      const vSpan = Math.max(1, vEnd - vStart);

      for (let c = startTile; c < endTile; c++) {
        const overlapMin = Math.max(c, win.centerCoord - halfW);
        const overlapMax = Math.min(c + 1, win.centerCoord + halfW);
        if (overlapMax - overlapMin < 0.05) continue;
        const u0 = overlapMin - c >= 0.48 ? 1 : 0;
        const u1 = overlapMax - c <= 0.52 ? 1 : 2;
        const uSpan = Math.max(1, u1 - u0) as 1 | 2;

        for (const side of ['A', 'B'] as const) {
          const edge: CanonicalWallEdge =
            axis === 'N'
              ? { x: c, y: fixedCoord, axis: 'N', side }
              : { x: fixedCoord, y: c, axis: 'W', side };
          pushOpening(edge, {
            kind: 'window',
            uStart: u0 as 0 | 1,
            uSpan,
            vStart,
            vSpan,
          });
        }
      }
    }
  };

  for (const seg of scene.z2.walls) {
    registerWindowOpenings(seg);
  }

  // 3. Build physical wall visibility map from Z2 wall segments (respecting cutaway_half & open_slab)
  const visibleSolidByPhysical = new Map<string, boolean>();
  const allSolidByPhysical = new Set<string>();
  const physicalCenterlineByKey = new Map<string, number>();

  for (const seg of scene.z2.walls) {
    const axis: 'N' | 'W' = seg.orientation === 'H' ? 'N' : 'W';
    const rawLineCoord = axis === 'N' ? seg.y1 : seg.x1;
    const fixedCoord = toCanonicalFixedCoord(rawLineCoord, seg.outwardDir);
    const minC = Math.floor(axis === 'N' ? Math.min(seg.x1, seg.x2) : Math.min(seg.y1, seg.y2));
    const maxC = Math.ceil(axis === 'N' ? Math.max(seg.x1, seg.x2) : Math.max(seg.y1, seg.y2));

    const isPlasterBody = seg.wallBodySlot === 'butter_cream_plaster';
    const isFullVisibleWall =
      seg.dividerStyle === 'solid' &&
      !seg.isCutaway &&
      seg.baseHeight >= 3.5 &&
      isPlasterBody;
    const isPhysicalPlasterWall =
      (seg.dividerStyle === 'solid' ||
        seg.dividerStyle === 'cutaway_half' ||
        seg.dividerStyle === 'open_slab') &&
      isPlasterBody;

    for (let c = minC; c < maxC; c++) {
      const pKey = axis === 'N' ? `${c},${fixedCoord}:N` : `${fixedCoord},${c}:W`;
      if (isPhysicalPlasterWall) {
        allSolidByPhysical.add(pKey);
        physicalCenterlineByKey.set(pKey, rawLineCoord);
      }
      if (isFullVisibleWall) {
        visibleSolidByPhysical.set(pKey, true);
      } else if (!visibleSolidByPhysical.has(pKey)) {
        visibleSolidByPhysical.set(pKey, false);
      }
    }
  }

  // 4. Emit canonical wall faces for every interior tile touching a solid plaster wall
  const allSegments: CanonicalWallSegmentDescriptor[] = [];
  const visibleFaces = new Map<string, VisibleWallFaceInfo>();
  const emittedKeys = new Set<string>();

  for (const cell of geometry.tiles.values()) {
    const roomArch = lotArchetypeToRoomArchetype(cell.archetypeId);
    if (roomArch === 'patio' || roomArch === 'glasshouse') continue;

    const candidates: CanonicalWallEdge[] = [
      { x: cell.x, y: cell.y, axis: 'N', side: 'A' },
      { x: cell.x, y: cell.y + 1, axis: 'N', side: 'B' },
      { x: cell.x, y: cell.y, axis: 'W', side: 'A' },
      { x: cell.x + 1, y: cell.y, axis: 'W', side: 'B' },
    ];

    for (const edge of candidates) {
      const eKey = canonicalEdgeKey(edge);
      if (emittedKeys.has(eKey)) continue;

      const pKey = `${edge.x},${edge.y}:${edge.axis}`;
      if (!allSolidByPhysical.has(pKey)) continue;

      emittedKeys.add(eKey);
      const { nx, ny } = canonicalEdgeNormal(edge);
      const isStandingFullHeight = visibleSolidByPhysical.get(pKey) === true;
      const facesCamera = nx * fx + ny * fy > 0.05;
      const visible = isStandingFullHeight && facesCamera;

      const lineCoord =
        physicalCenterlineByKey.get(pKey) ?? (edge.axis === 'N' ? edge.y : edge.x);
      const planeCoord =
        edge.axis === 'N'
          ? lineCoord + ny * HALF_WALL_THICKNESS
          : lineCoord + nx * HALF_WALL_THICKNESS;

      allSegments.push({
        edge,
        supportsWallProps: true,
        openings: openingsByEdge.get(eKey) ?? [],
        facingRoomArchetype: roomArch,
      });

      visibleFaces.set(eKey, {
        edge,
        planeCoord,
        nx,
        ny,
        visible,
        facingRoomArchetype: roomArch,
      });
    }
  }

  return { allSegments, visibleFaces };
}

/**
 * Pure visibility predicate for `WALL_CELL` props across all 4 camera angles (`SE/SW/NW/NE`).
 * Hides any wall-mounted prop whose parent wall has dropped to cutaway/open-slab or faces away
 * from the active camera—preventing floating chalkboards, shelves, or ferns.
 */
export function isWallPropVisible(
  prop: PlacedDecorProp,
  visibleFaces: ReadonlyMap<string, VisibleWallFaceInfo>
): boolean {
  if (prop.mountDomain !== 'WALL_CELL' || !prop.wallAnchor) return true;
  const entry = DECOR_PROP_CATALOG[prop.catalogId];
  const cols = entry?.wallSizeCells?.cols ?? 1;
  let edge = prop.wallAnchor.edge;
  let u = prop.wallAnchor.u;
  for (let i = 0; i < cols; i++) {
    const info = visibleFaces.get(canonicalEdgeKey(edge));
    if (!info || !info.visible) return false;
    if (i < cols - 1) {
      if (u === 0) {
        u = 1;
      } else {
        u = 0;
        edge = edge.axis === 'N' ? { ...edge, x: edge.x + 1 } : { ...edge, y: edge.y + 1 };
      }
    }
  }
  return true;
}

/**
 * Analytical 3D orthographic raycast against all currently visible full-height interior
 * plaster wall faces, snapping cleanly to the 0.5T × 0.5T wall sub-grid (`u ∈ {0,1}`, `v ∈ {0..7}`).
 */
export function raycastVisibleWallFace(
  sx: number,
  sy: number,
  vp: IsoViewport,
  visibleFaces: ReadonlyMap<string, VisibleWallFaceInfo>
): WallFaceRaycastHit | null {
  const safeW = Math.max(1, vp.width);
  const safeH = Math.max(1, vp.height);
  const pose = computePixi3DCameraPose(vp);

  const halfW = pose.orthographicSize;
  const aspect = safeW / safeH;
  const halfH = halfW / aspect;

  const ndcX = (sx / safeW) * 2 - 1;
  const ndcY = 1 - (sy / safeH) * 2;
  const camX = ndcX * halfW;
  const camY = ndcY * halfH;

  // Ray origin on camera-parallel plane passing through pose.target
  const p0x = pose.target.x + pose.right.x * camX + pose.up.x * camY;
  const p0y = pose.target.y + pose.right.y * camX + pose.up.y * camY;
  const p0z = pose.target.z + pose.right.z * camX + pose.up.z * camY;

  // Constant orthographic viewing direction (from camera toward scene)
  const dirX = -pose.forwardXZ.x * ISO_3D_COS_PITCH;
  const dirY = -ISO_3D_SIN_PITCH;
  const dirZ = -pose.forwardXZ.z * ISO_3D_COS_PITCH;

  let bestHit: WallFaceRaycastHit | null = null;
  let bestT = Infinity;

  for (const face of visibleFaces.values()) {
    if (!face.visible) continue;

    let t = Infinity;
    let hitWx = 0;
    let hitWy = 0;
    let hitWz = 0;
    let localAlong = 0;

    if (face.edge.axis === 'N') {
      if (Math.abs(dirZ) < 1e-6) continue;
      t = (face.planeCoord - p0z) / dirZ;
      hitWx = p0x + dirX * t;
      hitWy = face.planeCoord;
      hitWz = (p0y + dirY * t) / ISO_3D_Y_SCALE;
      localAlong = hitWx - face.edge.x;
    } else {
      if (Math.abs(dirX) < 1e-6) continue;
      t = (face.planeCoord - p0x) / dirX;
      hitWx = face.planeCoord;
      hitWy = p0z + dirZ * t;
      hitWz = (p0y + dirY * t) / ISO_3D_Y_SCALE;
      localAlong = hitWy - face.edge.y;
    }

    if (localAlong < -0.001 || localAlong > 1.001) continue;
    if (hitWz < 0 || hitWz > COMPOSITE_METRICS.wallHeightFull) continue;

    if (t < bestT) {
      bestT = t;
      const u = (localAlong >= 0.5 ? 1 : 0) as 0 | 1;
      const v = Math.max(0, Math.min(7, Math.floor(hitWz * 2)));
      bestHit = {
        anchor: {
          edge: face.edge,
          u,
          v,
        },
        worldX: hitWx,
        worldY: hitWy,
        worldZ: hitWz,
        normalX: face.nx,
        normalY: face.ny,
        distanceT: t,
      };
    }
  }

  return bestHit;
}

/**
 * Helper to look up the facing room tile of a canonical edge (re-exported for convenience).
 */
export { canonicalEdgeFacingTile };
