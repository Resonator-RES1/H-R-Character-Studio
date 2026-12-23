/**
 * Hearth & Roast — Shared 3D Architectural Mesh Batch Collector & Metrics
 *
 * Pure, DOM-free & WebGL-free geometry accumulator shared across `wallBuilder.ts`,
 * `timberBuilder.ts`, and `glasshouseBuilder.ts`. Enforces strict counter-clockwise
 * outward winding for `@pixi/3d` back-face culling.
 */

import { COMPOSITE_METRICS } from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import { ISO_3D_Y_SCALE } from '../dioramaSpatial/dioramaCamera/pixi3dCamera';

export interface CompiledAuxiliaryMeshBatch {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export interface Compiled3DMeshBatch extends CompiledAuxiliaryMeshBatch {
  slotId: MaterialSlotId;
}

export interface Compiled3DLineBatch {
  positions: Float32Array;
  segmentCount: number;
}

export interface SconceGlowAnchor3D {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  inX: number;
  inY: number;
  phase: number;
  /** Host plaster wall orientation ('H' runs along worldX, 'V' runs along worldY) */
  orientation: 'H' | 'V';
  /** Sconce center coordinate along host wall span axis */
  sCoord: number;
  /** Interior plaster wall face coordinate along perpendicular axis */
  wallFaceCoord: number;
  /** Clamped plaster span min/max along host wall so glow decals never overhang corners */
  wallMinS: number;
  wallMaxS: number;
}

export type AuxiliaryBatchId =
  | 'windowGlass'
  | 'sconceBrass'
  | 'sconceBulb'
  | 'sconceGlow'
  | 'closingDoor'
  | 'closingDoorSign'
  | 'baseboardAo';

export interface CompiledFixtureMetrics {
  archedWindows: number;
  vaultBays: number;
  cutawayCollars: number;
  sconces: number;
  stationToeKicks: number;
  stationRails: number;
  blankingPlugs: number;
}

export interface Compiled3DWorldMeshes {
  /** Opaque & translucent material batches grouped by MaterialSlotId */
  batches: Compiled3DMeshBatch[];
  /** Crisp espresso-ink architectural silhouette & structural edge line segments */
  inkLines: Compiled3DLineBatch;
  /** Dedicated dual-state arched window glass sub-mesh (clear daylight <-> night emissive amber) */
  windowGlassBatch: CompiledAuxiliaryMeshBatch | null;
  /** Dedicated 3D geometric brass wall sconce frames (#8B5E34) */
  sconceBrassBatch: CompiledAuxiliaryMeshBatch | null;
  /** Dedicated 3D emissive diffuser bulbs inside geometric wall sconces (#FFD97D) */
  sconceBulbBatch: CompiledAuxiliaryMeshBatch | null;
  /** Dedicated warm additive radial wall glow pools behind geometric sconces (#20) */
  sconceGlowBatch: CompiledAuxiliaryMeshBatch | null;
  /** Deterministic world-space anchors for additive radial sconce glow decals */
  sconceAnchors: SconceGlowAnchor3D[];
  /** Dedicated 3D wooden paneled entry door shown automatically during 22:45 Closing */
  closingDoorBatch: CompiledAuxiliaryMeshBatch | null;
  /** Dedicated UV-mapped "CLOSED" wooden sign hanging on the Closing entry door */
  closingDoorSignBatch: CompiledAuxiliaryMeshBatch | null;
  /** Z5 interior baseboard floor-contact AO strips (u=0 at wall -> u=1 clear floor) */
  baseboardAoBatch: CompiledAuxiliaryMeshBatch | null;
  /** Deterministic component emission counters for Tier 3 & Tier 4 architectural elements */
  fixtureMetrics: CompiledFixtureMetrics;
  totalTriangles: number;
  totalVertices: number;
}

/** Uniform full-height eave header top & bottom elevations (3.55T–4.00T) */
export const UNIFORM_WALL_PLATE_TOP_Z = COMPOSITE_METRICS.wallHeightFull; // 4.00T
export const UNIFORM_WALL_PLATE_BOT_Z = COMPOSITE_METRICS.eaveHeaderBottomZ; // 3.55T
/** Unified flat lower dado band datum (0.00T–1.00T) */
export const CONTINUOUS_BASEBOARD_H = COMPOSITE_METRICS.dadoBandHeight; // 1.00T
/** Canonical solid masonry wall half-thickness (0.45T / 2 = 0.225T) */
export const VISUAL_WALL_HALF_T = COMPOSITE_METRICS.wallThickness * 0.5; // 0.225T
export const GLASS_CURB_H = COMPOSITE_METRICS.glassCurbHeight; // 0.35T

export function junctionVertexKey(x: number, y: number): string {
  return `${Math.round(x * 100)},${Math.round(y * 100)}`;
}

export function newelPostKey(x: number, y: number): string {
  return `${Math.round(x * 5)},${Math.round(y * 5)}`;
}

interface MutableBatchBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

export class MeshBatchCollector {
  private readonly builders = new Map<MaterialSlotId, MutableBatchBuilder>();
  private readonly auxBuilders = new Map<AuxiliaryBatchId, MutableBatchBuilder>();
  readonly inkLinePositions: number[] = [];
  readonly sconceAnchors: SconceGlowAnchor3D[] = [];
  readonly emittedNewelKeys = new Set<string>();
  readonly emittedCutawayPostKeys = new Set<string>();
  readonly emittedPierKeys = new Set<string>();
  readonly fixtureMetrics: CompiledFixtureMetrics = {
    archedWindows: 0,
    vaultBays: 0,
    cutawayCollars: 0,
    sconces: 0,
    stationToeKicks: 0,
    stationRails: 0,
    blankingPlugs: 0,
  };

  private getBuilder(slotId: MaterialSlotId): MutableBatchBuilder {
    let b = this.builders.get(slotId);
    if (!b) {
      b = { positions: [], normals: [], uvs: [], indices: [] };
      this.builders.set(slotId, b);
    }
    return b;
  }

  private getAuxBuilder(auxId: AuxiliaryBatchId): MutableBatchBuilder {
    let b = this.auxBuilders.get(auxId);
    if (!b) {
      b = { positions: [], normals: [], uvs: [], indices: [] };
      this.auxBuilders.set(auxId, b);
    }
    return b;
  }

  hasAuxBatch(auxId: AuxiliaryBatchId): boolean {
    const b = this.auxBuilders.get(auxId);
    return b !== undefined && b.indices.length > 0;
  }

  addAuxWorldQuad(
    auxId: AuxiliaryBatchId,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    desiredNormal3D?: [number, number, number],
    explicitUvs?: [[number, number], [number, number], [number, number], [number, number]]
  ): void {
    const a: [number, number, number] = [p0[0], p0[2] * ISO_3D_Y_SCALE, p0[1]];
    const b: [number, number, number] = [p1[0], p1[2] * ISO_3D_Y_SCALE, p1[1]];
    const c: [number, number, number] = [p2[0], p2[2] * ISO_3D_Y_SCALE, p2[1]];
    const d: [number, number, number] = [p3[0], p3[2] * ISO_3D_Y_SCALE, p3[1]];

    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = c[0] - a[0];
    const e2y = c[1] - a[1];
    const e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-7) return;
    nx /= len;
    ny /= len;
    nz /= len;

    let flip = false;
    if (desiredNormal3D) {
      const dot = nx * desiredNormal3D[0] + ny * desiredNormal3D[1] + nz * desiredNormal3D[2];
      if (dot < 0) {
        flip = true;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }

    const batch = this.getAuxBuilder(auxId);
    const baseIdx = batch.positions.length / 3;
    const verts = flip ? [a, d, c, b] : [a, b, c, d];
    const uvSet = explicitUvs
      ? flip
        ? [explicitUvs[0], explicitUvs[3], explicitUvs[2], explicitUvs[1]]
        : explicitUvs
      : ([
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as Array<[number, number]>);

    for (let i = 0; i < 4; i++) {
      batch.positions.push(verts[i][0], verts[i][1], verts[i][2]);
      batch.normals.push(nx, ny, nz);
      batch.uvs.push(uvSet[i][0], uvSet[i][1]);
    }
    batch.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }

  addAuxWorldBox(
    auxId: AuxiliaryBatchId,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    options?: { skipBottom?: boolean; skipTop?: boolean; inkEdges?: boolean }
  ): void {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    if (maxX - minX < 1e-5 || maxY - minY < 1e-5 || maxZ - minZ < 1e-5) return;

    if (!options?.skipTop) {
      this.addAuxWorldQuad(
        auxId,
        [minX, minY, maxZ],
        [minX, maxY, maxZ],
        [maxX, maxY, maxZ],
        [maxX, minY, maxZ],
        [0, 1, 0]
      );
    }
    if (!options?.skipBottom) {
      this.addAuxWorldQuad(
        auxId,
        [minX, minY, minZ],
        [maxX, minY, minZ],
        [maxX, maxY, minZ],
        [minX, maxY, minZ],
        [0, -1, 0]
      );
    }
    this.addAuxWorldQuad(
      auxId,
      [minX, maxY, minZ],
      [maxX, maxY, minZ],
      [maxX, maxY, maxZ],
      [minX, maxY, maxZ],
      [0, 0, 1]
    );
    this.addAuxWorldQuad(
      auxId,
      [maxX, minY, minZ],
      [minX, minY, minZ],
      [minX, minY, maxZ],
      [maxX, minY, maxZ],
      [0, 0, -1]
    );
    this.addAuxWorldQuad(
      auxId,
      [maxX, maxY, minZ],
      [maxX, minY, minZ],
      [maxX, minY, maxZ],
      [maxX, maxY, maxZ],
      [1, 0, 0]
    );
    this.addAuxWorldQuad(
      auxId,
      [minX, minY, minZ],
      [minX, maxY, minZ],
      [minX, maxY, maxZ],
      [minX, minY, maxZ],
      [-1, 0, 0]
    );

    if (options?.inkEdges) {
      this.addInkSegment(minX, minY, maxZ, maxX, minY, maxZ);
      this.addInkSegment(maxX, minY, maxZ, maxX, maxY, maxZ);
      this.addInkSegment(maxX, maxY, maxZ, minX, maxY, maxZ);
      this.addInkSegment(minX, maxY, maxZ, minX, minY, maxZ);
      this.addInkSegment(minX, minY, minZ, minX, minY, maxZ);
      this.addInkSegment(maxX, minY, minZ, maxX, minY, maxZ);
      this.addInkSegment(maxX, maxY, minZ, maxX, maxY, maxZ);
      this.addInkSegment(minX, maxY, minZ, minX, maxY, maxZ);
    }
  }

  /**
   * Emits a Z5 floor-contact AO strip flush along an interior wall face (`z = 0.006`),
   * with `u = 0` at the wall seam and `u = 1` feathering cleanly `aoDepth` tiles inward.
   */
  addBaseboardAoStrip(
    orientation: 'H' | 'V',
    centerConst: number,
    halfT: number,
    s0: number,
    s1: number,
    inwardSign: 1 | -1,
    aoDepth = 0.36
  ): void {
    const a = Math.min(s0, s1);
    const b = Math.max(s0, s1);
    if (b - a < 0.04) return;
    const zAo = 0.006;
    const pNear = inwardSign > 0 ? halfT + 0.012 : -halfT - 0.012;
    const pFar = inwardSign > 0 ? pNear + aoDepth : pNear - aoDepth;

    const pt = (s: number, perp: number): [number, number, number] =>
      orientation === 'H' ? [s, centerConst + perp, zAo] : [centerConst + perp, s, zAo];

    this.addAuxWorldQuad(
      'baseboardAo',
      pt(a, pNear),
      pt(a, pFar),
      pt(b, pFar),
      pt(b, pNear),
      [0, 1, 0],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]
    );
  }

  addInkSegment(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ): void {
    this.inkLinePositions.push(
      ax,
      az * ISO_3D_Y_SCALE,
      ay,
      bx,
      bz * ISO_3D_Y_SCALE,
      by
    );
  }

  /**
   * World-space tile-locked UV density per material slot (repeats per world tile).
   * Ensures arbitrary freeform L/U-shaped rooms, walls, and roofs maintain uniform
   * texel density with zero stretching across non-8×8 polygons.
   */
  private getSlotUvScale(slotId: MaterialSlotId): number {
    switch (slotId) {
      case 'butter_cream_plaster':
        return 0.35;
      case 'oak_floorboards':
      case 'umber_timber':
        return 0.45;
      case 'flagstone':
        return 0.42;
      case 'tinted_glass':
        return 0.48;
      case 'cream_checker_tile':
      case 'terracotta_brick':
      case 'terracotta_pavers':
      case 'cut_stone':
      case 'plaster_cap':
      case 'sage_metal':
      default:
        return 0.5;
    }
  }

  addWorldQuad(
    slotId: MaterialSlotId,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    desiredNormal3D?: [number, number, number],
    explicitUvs?: [[number, number], [number, number], [number, number], [number, number]]
  ): void {
    const a: [number, number, number] = [p0[0], p0[2] * ISO_3D_Y_SCALE, p0[1]];
    const b: [number, number, number] = [p1[0], p1[2] * ISO_3D_Y_SCALE, p1[1]];
    const c: [number, number, number] = [p2[0], p2[2] * ISO_3D_Y_SCALE, p2[1]];
    const d: [number, number, number] = [p3[0], p3[2] * ISO_3D_Y_SCALE, p3[1]];
    this.addQuad3D(slotId, a, b, c, d, desiredNormal3D, explicitUvs);
  }

  addQuad3D(
    slotId: MaterialSlotId,
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    desiredNormal3D?: [number, number, number],
    explicitUvs?: [[number, number], [number, number], [number, number], [number, number]]
  ): void {
    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = c[0] - a[0];
    const e2y = c[1] - a[1];
    const e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) return;
    nx /= len;
    ny /= len;
    nz /= len;

    let flip = false;
    if (desiredNormal3D) {
      const dot = nx * desiredNormal3D[0] + ny * desiredNormal3D[1] + nz * desiredNormal3D[2];
      if (dot < 0) {
        flip = true;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }

    const batch = this.getBuilder(slotId);
    const baseIdx = batch.positions.length / 3;
    const verts = flip ? [a, d, c, b] : [a, b, c, d];
    const orderedUvs = explicitUvs
      ? flip
        ? [explicitUvs[0], explicitUvs[3], explicitUvs[2], explicitUvs[1]]
        : explicitUvs
      : null;

    const absNx = Math.abs(nx);
    const absNy = Math.abs(ny);
    const absNz = Math.abs(nz);
    const uvScale = this.getSlotUvScale(slotId);

    // Precompute vertical worldZ span for grain-aligned horizontal timber beams vs vertical posts
    let minWZ = Infinity;
    let maxWZ = -Infinity;
    let minHoriz = Infinity;
    let maxHoriz = -Infinity;
    if (!orderedUvs && (slotId === 'umber_timber' || slotId === 'sage_metal') && absNy < 0.7) {
      for (let i = 0; i < 4; i++) {
        const wz = verts[i][1] / ISO_3D_Y_SCALE;
        const wh = absNx >= absNz ? verts[i][2] : verts[i][0];
        if (wz < minWZ) minWZ = wz;
        if (wz > maxWZ) maxWZ = wz;
        if (wh < minHoriz) minHoriz = wh;
        if (wh > maxHoriz) maxHoriz = wh;
      }
    }
    const vertSpanZ = maxWZ - minWZ;
    const horizSpan = maxHoriz - minHoriz;

    for (let i = 0; i < 4; i++) {
      const vx = verts[i][0];
      const vy = verts[i][1];
      const vz = verts[i][2];
      batch.positions.push(vx, vy, vz);
      batch.normals.push(nx, ny, nz);

      if (orderedUvs) {
        batch.uvs.push(orderedUvs[i][0], orderedUvs[i][1]);
      } else if (absNy >= 0.7) {
        // Horizontal floors, wall caps, plinth rims: strict world-space (X, Y) tile-lock
        batch.uvs.push(vx * uvScale, vz * uvScale);
      } else {
        const worldZ = vy / ISO_3D_Y_SCALE;
        const horizCoord = absNx >= absNz ? vz : vx;
        const uCoord = horizCoord * uvScale;
        if (slotId === 'butter_cream_plaster') {
          // Lock plaster V strictly to world elevation [0..4.0T] so vertical gradient never stretches
          const vNorm = 0.98 - Math.max(0, Math.min(1, worldZ / UNIFORM_WALL_PLATE_TOP_Z)) * 0.96;
          batch.uvs.push(uCoord, vNorm);
        } else if (slotId === 'umber_timber' || slotId === 'sage_metal') {
          if (vertSpanZ <= 0.45 && horizSpan > vertSpanZ) {
            // Horizontal wall-plate / beam / rail: longitudinal grain runs along world horizontal span,
            // while top-bevel highlight locks to top edge (v=0.02) and contact shade to bottom (v=0.98).
            const vBeam =
              vertSpanZ > 1e-4 ? 0.98 - ((worldZ - minWZ) / vertSpanZ) * 0.96 : 0.5;
            batch.uvs.push(uCoord, vBeam);
          } else {
            // Vertical corner post / mullion: longitudinal grain runs vertically along worldZ
            const vPost =
              horizSpan > 1e-4 ? 0.04 + ((horizCoord - minHoriz) / horizSpan) * 0.92 : 0.5;
            batch.uvs.push(worldZ * uvScale, vPost);
          }
        } else {
          batch.uvs.push(uCoord, worldZ * uvScale);
        }
      }
    }

    batch.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }

  /**
   * Appends a single smooth triangle in Hearth & Roast world coords `(wx, wy, wz)`
   * wound counter-clockwise relative to `desiredNormal3D` (3D right-handed X/Y/Z).
   * Uses slope-aware tangent-plane world-space UVs so 45° hipped mitered glass
   * skylight facets maintain uniform, unstretched pane seams and specular sheen.
   */
  addWorldTri(
    slotId: MaterialSlotId,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    desiredNormal3D?: [number, number, number]
  ): void {
    const a: [number, number, number] = [p0[0], p0[2] * ISO_3D_Y_SCALE, p0[1]];
    const b: [number, number, number] = [p1[0], p1[2] * ISO_3D_Y_SCALE, p1[1]];
    const c: [number, number, number] = [p2[0], p2[2] * ISO_3D_Y_SCALE, p2[1]];

    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = c[0] - a[0];
    const e2y = c[1] - a[1];
    const e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) return;
    nx /= len;
    ny /= len;
    nz /= len;

    let flip = false;
    if (desiredNormal3D) {
      const dot = nx * desiredNormal3D[0] + ny * desiredNormal3D[1] + nz * desiredNormal3D[2];
      if (dot < 0) {
        flip = true;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }

    // Build orthonormal surface tangent frame (T horizontal along facet base, B up the slope)
    const horizLen = Math.hypot(nx, nz);
    const tx = horizLen > 1e-4 ? -nz / horizLen : 1;
    const ty = 0;
    const tz = horizLen > 1e-4 ? nx / horizLen : 0;
    const bx = ny * tz - nz * ty;
    const by = nz * tx - nx * tz;
    const bz = nx * ty - ny * tx;

    const batch = this.getBuilder(slotId);
    const baseIdx = batch.positions.length / 3;
    const verts = flip ? [a, c, b] : [a, b, c];
    const uvScale = this.getSlotUvScale(slotId);
    for (let i = 0; i < 3; i++) {
      const vx = verts[i][0];
      const vy = verts[i][1];
      const vz = verts[i][2];
      batch.positions.push(vx, vy, vz);
      batch.normals.push(nx, ny, nz);
      const uSlope = (vx * tx + vy * ty + vz * tz) * uvScale;
      const vSlope = (vx * bx + vy * by + vz * bz) * uvScale;
      batch.uvs.push(uSlope, vSlope);
    }
    batch.indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
  }

  /**
   * Emits a true smooth oriented 3D rectangular beam prism running along any arbitrary
   * sloped vector from `p0` to `p1` (world coords `[wx, wy, wz]`) — zero stair-stepped boxes.
   * Projects world-space arc-length UVs along the beam axis so wood/iron grain aligns naturally.
   */
  addOrientedBeam3D(
    slotId: MaterialSlotId,
    p0: [number, number, number],
    p1: [number, number, number],
    halfWidth: number,
    halfHeight: number
  ): void {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const horizLen = Math.hypot(dx, dy);
    const len3 = Math.hypot(dx, dy, dz);
    if (len3 < 1e-5) return;

    const rx = horizLen > 1e-5 ? (-dy / horizLen) * halfWidth : halfWidth;
    const ry = horizLen > 1e-5 ? (dx / horizLen) * halfWidth : 0;

    const ax = dx / len3;
    const ay = dy / len3;
    const az = dz / len3;
    const sx = horizLen > 1e-5 ? -dy / horizLen : 1;
    const sy = horizLen > 1e-5 ? dx / horizLen : 0;
    let ux = sy * az;
    let uy = -sx * az;
    let uz = sx * ay - sy * ax;
    if (uz < 0) {
      ux = -ux;
      uy = -uy;
      uz = -uz;
    }
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux = (ux / uLen) * halfHeight;
    uy = (uy / uLen) * halfHeight;
    uz = (uz / uLen) * halfHeight;

    const off = (p: [number, number, number], sr: number, su: number): [number, number, number] => [
      p[0] + rx * sr + ux * su,
      p[1] + ry * sr + uy * su,
      p[2] + uz * su,
    ];

    const a0 = off(p0, -1, -1);
    const a1 = off(p0, 1, -1);
    const a2 = off(p0, 1, 1);
    const a3 = off(p0, -1, 1);
    const b0 = off(p1, -1, -1);
    const b1 = off(p1, 1, -1);
    const b2 = off(p1, 1, 1);
    const b3 = off(p1, -1, 1);

    const uvScale = this.getSlotUvScale(slotId);
    const u0 = (p0[0] * ax + p0[1] * ay + p0[2] * az) * uvScale;
    const u1 = u0 + len3 * uvScale;
    const topUvs: [[number, number], [number, number], [number, number], [number, number]] = [
      [u0, 0.04],
      [u0, 0.32],
      [u1, 0.32],
      [u1, 0.04],
    ];
    const botUvs: [[number, number], [number, number], [number, number], [number, number]] = [
      [u0, 0.96],
      [u1, 0.96],
      [u1, 0.68],
      [u0, 0.68],
    ];
    const sidePosUvs: [[number, number], [number, number], [number, number], [number, number]] = [
      [u0, 0.96],
      [u1, 0.96],
      [u1, 0.04],
      [u0, 0.04],
    ];
    const sideNegUvs: [[number, number], [number, number], [number, number], [number, number]] = [
      [u0, 0.96],
      [u0, 0.04],
      [u1, 0.04],
      [u1, 0.96],
    ];

    this.addWorldQuad(slotId, a3, a2, b2, b3, [ux, uz, uy], topUvs);
    this.addWorldQuad(slotId, a0, b0, b1, a1, [-ux, -uz, -uy], botUvs);
    this.addWorldQuad(slotId, a1, b1, b2, a2, [rx, 0, ry], sidePosUvs);
    this.addWorldQuad(slotId, a0, a3, b3, b0, [-rx, 0, -ry], sideNegUvs);
    this.addWorldQuad(slotId, a0, a1, a2, a3, [-ax, -az, -ay]);
    this.addWorldQuad(slotId, b1, b0, b3, b2, [ax, az, ay]);
  }

  addWorldBox(
    slotId: MaterialSlotId,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    options?: {
      topSlot?: MaterialSlotId;
      skipBottom?: boolean;
      skipTop?: boolean;
      skipN?: boolean;
      skipS?: boolean;
      skipW?: boolean;
      skipE?: boolean;
      inkTop?: boolean;
    }
  ): void {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    if (maxX - minX < 1e-5 || maxY - minY < 1e-5 || maxZ - minZ < 1e-5) return;

    if (!options?.skipTop) {
      this.addWorldQuad(
        options?.topSlot ?? slotId,
        [minX, minY, maxZ],
        [minX, maxY, maxZ],
        [maxX, maxY, maxZ],
        [maxX, minY, maxZ],
        [0, 1, 0]
      );
      if (options?.inkTop) {
        const iz = maxZ + 0.01;
        this.addInkSegment(minX, minY, iz, maxX, minY, iz);
        this.addInkSegment(maxX, minY, iz, maxX, maxY, iz);
        this.addInkSegment(maxX, maxY, iz, minX, maxY, iz);
        this.addInkSegment(minX, maxY, iz, minX, minY, iz);
      }
    }
    if (!options?.skipBottom) {
      this.addWorldQuad(
        slotId,
        [minX, minY, minZ],
        [maxX, minY, minZ],
        [maxX, maxY, minZ],
        [minX, maxY, minZ],
        [0, -1, 0]
      );
    }
    if (!options?.skipS) {
      this.addWorldQuad(
        slotId,
        [minX, maxY, minZ],
        [maxX, maxY, minZ],
        [maxX, maxY, maxZ],
        [minX, maxY, maxZ],
        [0, 0, 1]
      );
    }
    if (!options?.skipN) {
      this.addWorldQuad(
        slotId,
        [maxX, minY, minZ],
        [minX, minY, minZ],
        [minX, minY, maxZ],
        [maxX, minY, maxZ],
        [0, 0, -1]
      );
    }
    if (!options?.skipE) {
      this.addWorldQuad(
        slotId,
        [maxX, maxY, minZ],
        [maxX, minY, minZ],
        [maxX, minY, maxZ],
        [maxX, maxY, maxZ],
        [1, 0, 0]
      );
    }
    if (!options?.skipW) {
      this.addWorldQuad(
        slotId,
        [minX, minY, minZ],
        [minX, maxY, minZ],
        [minX, maxY, maxZ],
        [minX, minY, maxZ],
        [-1, 0, 0]
      );
    }
  }

  addWallPrismSlice(
    bodySlot: MaterialSlotId,
    capSlot: MaterialSlotId,
    orientation: 'H' | 'V',
    centerConst: number,
    halfT: number,
    s0: number,
    s1: number,
    zBot0: number,
    zBot1: number,
    zTop0: number,
    zTop1: number,
    capStart: boolean,
    capEnd: boolean,
    includeTopCap: boolean,
    includeInkTop: boolean,
    endCapSlot: MaterialSlotId = bodySlot,
    includeInkEnds = false
  ): void {
    if (s1 - s0 < 1e-4) return;
    if (Math.max(zTop0 - zBot0, zTop1 - zBot1) < 1e-4) return;

    const pt = (s: number, perp: number, z: number): [number, number, number] =>
      orientation === 'H' ? [s, centerConst + perp, z] : [centerConst + perp, s, z];

    const nPos: [number, number, number] = orientation === 'H' ? [0, 0, 1] : [1, 0, 0];
    const nNeg: [number, number, number] = orientation === 'H' ? [0, 0, -1] : [-1, 0, 0];
    const nStart: [number, number, number] = orientation === 'H' ? [-1, 0, 0] : [0, 0, -1];
    const nEnd: [number, number, number] = orientation === 'H' ? [1, 0, 0] : [0, 0, 1];

    this.addWorldQuad(
      bodySlot,
      pt(s0, halfT, zBot0),
      pt(s1, halfT, zBot1),
      pt(s1, halfT, zTop1),
      pt(s0, halfT, zTop0),
      nPos
    );
    this.addWorldQuad(
      bodySlot,
      pt(s1, -halfT, zBot1),
      pt(s0, -halfT, zBot0),
      pt(s0, -halfT, zTop0),
      pt(s1, -halfT, zTop1),
      nNeg
    );
    if (includeTopCap) {
      this.addWorldQuad(
        capSlot,
        pt(s0, -halfT, zTop0),
        pt(s0, halfT, zTop0),
        pt(s1, halfT, zTop1),
        pt(s1, -halfT, zTop1),
        [0, 1, 0]
      );
      if (includeInkTop) {
        const pA0 = pt(s0, -halfT, zTop0 + 0.014);
        const pA1 = pt(s1, -halfT, zTop1 + 0.014);
        const pB0 = pt(s0, halfT, zTop0 + 0.014);
        const pB1 = pt(s1, halfT, zTop1 + 0.014);
        this.addInkSegment(pA0[0], pA0[1], pA0[2], pA1[0], pA1[1], pA1[2]);
        this.addInkSegment(pB0[0], pB0[1], pB0[2], pB1[0], pB1[1], pB1[2]);
      }
    }
    if (zBot0 > 0.02 || zBot1 > 0.02) {
      this.addWorldQuad(
        bodySlot,
        pt(s0, halfT, zBot0),
        pt(s0, -halfT, zBot0),
        pt(s1, -halfT, zBot1),
        pt(s1, halfT, zBot1),
        [0, -1, 0]
      );
    }
    if (capStart) {
      this.addWorldQuad(
        endCapSlot,
        pt(s0, -halfT, zBot0),
        pt(s0, halfT, zBot0),
        pt(s0, halfT, zTop0),
        pt(s0, -halfT, zTop0),
        nStart
      );
      if (includeInkEnds) {
        const c0 = pt(s0, -halfT, zBot0);
        const c1 = pt(s0, halfT, zBot0);
        const c2 = pt(s0, halfT, zTop0);
        const c3 = pt(s0, -halfT, zTop0);
        this.addInkSegment(c0[0], c0[1], c0[2], c3[0], c3[1], c3[2]);
        this.addInkSegment(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]);
        this.addInkSegment(c3[0], c3[1], c3[2], c2[0], c2[1], c2[2]);
      }
    }
    if (capEnd) {
      this.addWorldQuad(
        endCapSlot,
        pt(s1, halfT, zBot1),
        pt(s1, -halfT, zBot1),
        pt(s1, -halfT, zTop1),
        pt(s1, halfT, zTop1),
        nEnd
      );
      if (includeInkEnds) {
        const c0 = pt(s1, -halfT, zBot1);
        const c1 = pt(s1, halfT, zBot1);
        const c2 = pt(s1, halfT, zTop1);
        const c3 = pt(s1, -halfT, zTop1);
        this.addInkSegment(c0[0], c0[1], c0[2], c3[0], c3[1], c3[2]);
        this.addInkSegment(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]);
        this.addInkSegment(c3[0], c3[1], c3[2], c2[0], c2[1], c2[2]);
      }
    }
  }

  finalize(): Compiled3DWorldMeshes {
    const batches: Compiled3DMeshBatch[] = [];
    let totalTriangles = 0;
    let totalVertices = 0;

    const orderedKeys = Array.from(this.builders.keys()).sort((a, b) => {
      if (a === 'tinted_glass' && b !== 'tinted_glass') return 1;
      if (b === 'tinted_glass' && a !== 'tinted_glass') return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    });

    for (const slotId of orderedKeys) {
      const b = this.builders.get(slotId)!;
      if (b.indices.length === 0) continue;
      const vertexCount = b.positions.length / 3;
      const triangleCount = b.indices.length / 3;
      batches.push({
        slotId,
        positions: new Float32Array(b.positions),
        normals: new Float32Array(b.normals),
        uvs: new Float32Array(b.uvs),
        indices: new Uint32Array(b.indices),
        vertexCount,
        triangleCount,
      });
      totalTriangles += triangleCount;
      totalVertices += vertexCount;
    }

    const finalizeAux = (auxId: AuxiliaryBatchId): CompiledAuxiliaryMeshBatch | null => {
      const b = this.auxBuilders.get(auxId);
      if (!b || b.indices.length === 0) return null;
      return {
        positions: new Float32Array(b.positions),
        normals: new Float32Array(b.normals),
        uvs: new Float32Array(b.uvs),
        indices: new Uint32Array(b.indices),
        vertexCount: b.positions.length / 3,
        triangleCount: b.indices.length / 3,
      };
    };

    const inkPositions = new Float32Array(this.inkLinePositions);
    return {
      batches,
      inkLines: {
        positions: inkPositions,
        segmentCount: Math.floor(inkPositions.length / 6),
      },
      windowGlassBatch: finalizeAux('windowGlass'),
      sconceBrassBatch: finalizeAux('sconceBrass'),
      sconceBulbBatch: finalizeAux('sconceBulb'),
      sconceGlowBatch: finalizeAux('sconceGlow'),
      sconceAnchors: this.sconceAnchors,
      closingDoorBatch: finalizeAux('closingDoor'),
      closingDoorSignBatch: finalizeAux('closingDoorSign'),
      baseboardAoBatch: finalizeAux('baseboardAo'),
      fixtureMetrics: { ...this.fixtureMetrics },
      totalTriangles,
      totalVertices,
    };
  }
}
