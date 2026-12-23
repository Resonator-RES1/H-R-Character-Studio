/**
 * Hearth & Roast — Procedural 3D Modular Prop Block Mesh Factory for @pixi/3d
 *
 * Pure, DOM-free & WebGL-free compiler converting all 11 `SmartPropArchetypeId`s
 * into sculpted miniature diorama 3D meshes with crisp `#2B1B17` espresso-ink edge lines:
 *
 *   - 4-bit counter fusing (`resolveFusedCounterFaces`): adjacent counters suppress
 *     internal abutting side walls and extend beveled countertops, recessed Shaker
 *     cabinet panels, brass pulls, and dark toe-kicks seamlessly around straight runs,
 *     corners, and T-junctions.
 *   - Full sculpted 3D appliances (`order_register`, `service_counter`, `work_counter`,
 *     `coffee_block`, `pour_over_bar`, `pastry_display`, `wash_sink`) with live
 *     3D state props (ready cups, tiered pastries under framed glass, bean hopper,
 *     gooseneck brass faucet, dirty mugs).
 *   - Standalone sculpted 3D blocks (`bean_crate`, `keg`, `break_nook`, `lounge_seat`)
 *     built for crisp readability from all four isometric quadrants.
 */

import type { PropMaterialId } from '../dioramaMaterials/feltedProps';
import { ISO_3D_Y_SCALE } from '../dioramaSpatial/dioramaCamera/pixi3dCamera';
import { SMART_PROP_CATALOG } from '../dioramaSim/dioramaPlacement/smartPropCatalog';
import type { SmartProp } from '../dioramaSim/dioramaSimTypes';
import { resolveFusedCounterFaces } from './counterFuser';

/**
 * Domain 2 Minimum Structural Gauge (world tile units) for thin prop rods,
 * mug handles, steam wands, cup rails, chair stretchers, and hanger cords so
 * every bar retains a crisp solid fill between `#2B1B17` ink outlines at game zoom.
 */
export const MIN_PROP_STRUCTURAL_GAUGE = 0.016;

export function clampPropGaugeRadius(radius: number): number {
  return Math.max(MIN_PROP_STRUCTURAL_GAUGE, radius);
}

export interface CompiledProp3DMeshBatch {
  materialId: PropMaterialId;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export interface CompiledProp3DMeshes {
  batches: CompiledProp3DMeshBatch[];
  inkLines: {
    positions: Float32Array;
    segmentCount: number;
  };
  totalTriangles: number;
  totalVertices: number;
}

interface MutablePropBatch {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

export class PropMeshCollector {
  private readonly builders = new Map<PropMaterialId, MutablePropBatch>();
  readonly inkLinePositions: number[] = [];

  private getBuilder(id: PropMaterialId): MutablePropBatch {
    let b = this.builders.get(id);
    if (!b) {
      b = { positions: [], normals: [], uvs: [], indices: [] };
      this.builders.set(id, b);
    }
    return b;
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

  addWorldQuad(
    matId: PropMaterialId,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    desiredNormal3D?: [number, number, number]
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

    const batch = this.getBuilder(matId);
    const baseIdx = batch.positions.length / 3;
    const verts = flip ? [a, d, c, b] : [a, b, c, d];
    const uvs: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];

    for (let i = 0; i < 4; i++) {
      batch.positions.push(verts[i][0], verts[i][1], verts[i][2]);
      batch.normals.push(nx, ny, nz);
      batch.uvs.push(uvs[i][0], uvs[i][1]);
    }
    batch.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }

  addBox(
    matId: PropMaterialId,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    options?: {
      topMat?: PropMaterialId;
      skipBottom?: boolean;
      skipTop?: boolean;
      skipN?: boolean;
      skipS?: boolean;
      skipW?: boolean;
      skipE?: boolean;
      inkTop?: boolean;
      inkVerts?: boolean;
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
        options?.topMat ?? matId,
        [minX, minY, maxZ],
        [minX, maxY, maxZ],
        [maxX, maxY, maxZ],
        [maxX, minY, maxZ],
        [0, 1, 0]
      );
      if (options?.inkTop) {
        const iz = maxZ + 0.006;
        if (!options.skipN) this.addInkSegment(minX, minY, iz, maxX, minY, iz);
        if (!options.skipE) this.addInkSegment(maxX, minY, iz, maxX, maxY, iz);
        if (!options.skipS) this.addInkSegment(maxX, maxY, iz, minX, maxY, iz);
        if (!options.skipW) this.addInkSegment(minX, maxY, iz, minX, minY, iz);
      }
    }
    if (!options?.skipBottom) {
      this.addWorldQuad(
        matId,
        [minX, minY, minZ],
        [maxX, minY, minZ],
        [maxX, maxY, minZ],
        [minX, maxY, minZ],
        [0, -1, 0]
      );
    }
    if (!options?.skipS) {
      this.addWorldQuad(
        matId,
        [minX, maxY, minZ],
        [maxX, maxY, minZ],
        [maxX, maxY, maxZ],
        [minX, maxY, maxZ],
        [0, 0, 1]
      );
    }
    if (!options?.skipN) {
      this.addWorldQuad(
        matId,
        [maxX, minY, minZ],
        [minX, minY, minZ],
        [minX, minY, maxZ],
        [maxX, minY, maxZ],
        [0, 0, -1]
      );
    }
    if (!options?.skipE) {
      this.addWorldQuad(
        matId,
        [maxX, maxY, minZ],
        [maxX, minY, minZ],
        [maxX, minY, maxZ],
        [maxX, maxY, maxZ],
        [1, 0, 0]
      );
    }
    if (!options?.skipW) {
      this.addWorldQuad(
        matId,
        [minX, minY, minZ],
        [minX, maxY, minZ],
        [minX, maxY, maxZ],
        [minX, minY, maxZ],
        [-1, 0, 0]
      );
    }

    if (options?.inkVerts) {
      if (!options.skipN && !options.skipW) this.addInkSegment(minX, minY, minZ, minX, minY, maxZ);
      if (!options.skipN && !options.skipE) this.addInkSegment(maxX, minY, minZ, maxX, minY, maxZ);
      if (!options.skipS && !options.skipE) this.addInkSegment(maxX, maxY, minZ, maxX, maxY, maxZ);
      if (!options.skipS && !options.skipW) this.addInkSegment(minX, maxY, minZ, minX, maxY, maxZ);
    }
  }

  /**
   * Adds an N-sided vertical cylinder (used for round oak bistro tables, mugs, kegs, hoppers).
   */
  addCylinder(
    matId: PropMaterialId,
    cx: number,
    cy: number,
    z0: number,
    z1: number,
    radiusBot: number,
    radiusTop = radiusBot,
    sides = 12,
    options?: { topMat?: PropMaterialId; inkTop?: boolean; skipTop?: boolean; skipBottom?: boolean }
  ): void {
    if (z1 - z0 < 1e-4) return;
    const step = (Math.PI * 2) / sides;
    const topPts: Array<[number, number]> = [];
    const botPts: Array<[number, number]> = [];
    for (let i = 0; i < sides; i++) {
      const a = i * step;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      botPts.push([cx + ca * radiusBot, cy + sa * radiusBot]);
      topPts.push([cx + ca * radiusTop, cy + sa * radiusTop]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const midA = (i + 0.5) * step;
      this.addWorldQuad(
        matId,
        [botPts[i][0], botPts[i][1], z0],
        [botPts[j][0], botPts[j][1], z0],
        [topPts[j][0], topPts[j][1], z1],
        [topPts[i][0], topPts[i][1], z1],
        [Math.cos(midA), 0, Math.sin(midA)]
      );
      if (options?.inkTop && !options?.skipTop) {
        this.addInkSegment(
          topPts[i][0],
          topPts[i][1],
          z1 + 0.005,
          topPts[j][0],
          topPts[j][1],
          z1 + 0.005
        );
      }
    }
    if (!options?.skipTop && radiusTop > 1e-4) {
      const topMat = options?.topMat ?? matId;
      for (let i = 0; i < sides; i += 2) {
        const i1 = (i + 1) % sides;
        const i2 = (i + 2) % sides;
        this.addWorldQuad(
          topMat,
          [cx, cy, z1],
          [topPts[i2][0], topPts[i2][1], z1],
          [topPts[i1][0], topPts[i1][1], z1],
          [topPts[i][0], topPts[i][1], z1],
          [0, 1, 0]
        );
      }
    }
    if (!options?.skipBottom && radiusBot > 1e-4) {
      for (let i = 0; i < sides; i += 2) {
        const i1 = (i + 1) % sides;
        const i2 = (i + 2) % sides;
        this.addWorldQuad(
          matId,
          [cx, cy, z0],
          [botPts[i][0], botPts[i][1], z0],
          [botPts[i1][0], botPts[i1][1], z0],
          [botPts[i2][0], botPts[i2][1], z0],
          [0, -1, 0]
        );
      }
    }
  }

  /**
   * Adds an N-sided horizontal cylinder aligned along the tile Y axis (e.g., wall clocks,
   * circular pressure gauges, front-facing dial bezels).
   */
  addCylinderAlongY(
    matId: PropMaterialId,
    cx: number,
    y0: number,
    y1: number,
    cz: number,
    radiusBack: number,
    radiusFront = radiusBack,
    sides = 14,
    options?: { frontMat?: PropMaterialId; inkFront?: boolean; skipBack?: boolean }
  ): void {
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    if (maxY - minY < 1e-4) return;
    const step = (Math.PI * 2) / sides;
    const backPts: Array<[number, number]> = [];
    const frontPts: Array<[number, number]> = [];
    // Account for ISO_3D_Y_SCALE on Z so circular clocks/gauges look geometrically round in 3D space
    const zScaleInv = 1 / ISO_3D_Y_SCALE;
    for (let i = 0; i < sides; i++) {
      const a = i * step;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      backPts.push([cx + ca * radiusBack, cz + sa * radiusBack * zScaleInv]);
      frontPts.push([cx + ca * radiusFront, cz + sa * radiusFront * zScaleInv]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const midA = (i + 0.5) * step;
      this.addWorldQuad(
        matId,
        [backPts[i][0], minY, backPts[i][1]],
        [backPts[j][0], minY, backPts[j][1]],
        [frontPts[j][0], maxY, frontPts[j][1]],
        [frontPts[i][0], maxY, frontPts[i][1]],
        [Math.cos(midA), Math.sin(midA), 0]
      );
      if (options?.inkFront) {
        this.addInkSegment(
          frontPts[i][0],
          maxY + 0.004,
          frontPts[i][1],
          frontPts[j][0],
          maxY + 0.004,
          frontPts[j][1]
        );
      }
    }
    const frontMat = options?.frontMat ?? matId;
    if (radiusFront > 1e-4) {
      for (let i = 0; i < sides; i += 2) {
        const i1 = (i + 1) % sides;
        const i2 = (i + 2) % sides;
        this.addWorldQuad(
          frontMat,
          [cx, maxY, cz],
          [frontPts[i][0], maxY, frontPts[i][1]],
          [frontPts[i1][0], maxY, frontPts[i1][1]],
          [frontPts[i2][0], maxY, frontPts[i2][1]],
          [0, 0, 1]
        );
      }
    }
    if (!options?.skipBack && radiusBack > 1e-4) {
      for (let i = 0; i < sides; i += 2) {
        const i1 = (i + 1) % sides;
        const i2 = (i + 2) % sides;
        this.addWorldQuad(
          matId,
          [cx, minY, cz],
          [backPts[i2][0], minY, backPts[i2][1]],
          [backPts[i1][0], minY, backPts[i1][1]],
          [backPts[i][0], minY, backPts[i][1]],
          [0, 0, -1]
        );
      }
    }
  }

  /**
   * Adds an N-sided horizontal cylinder aligned along the tile X axis (e.g., espresso boiler
   * drum, brass mug rail bar, rolling pin).
   */
  addCylinderAlongX(
    matId: PropMaterialId,
    x0: number,
    x1: number,
    cy: number,
    cz: number,
    radiusLeft: number,
    radiusRight = radiusLeft,
    sides = 12,
    options?: { capMat?: PropMaterialId }
  ): void {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    if (maxX - minX < 1e-4) return;
    const step = (Math.PI * 2) / sides;
    const leftPts: Array<[number, number]> = [];
    const rightPts: Array<[number, number]> = [];
    const zScaleInv = 1 / ISO_3D_Y_SCALE;
    for (let i = 0; i < sides; i++) {
      const a = i * step;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      leftPts.push([cy + ca * radiusLeft, cz + sa * radiusLeft * zScaleInv]);
      rightPts.push([cy + ca * radiusRight, cz + sa * radiusRight * zScaleInv]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const midA = (i + 0.5) * step;
      this.addWorldQuad(
        matId,
        [minX, leftPts[i][0], leftPts[i][1]],
        [minX, leftPts[j][0], leftPts[j][1]],
        [maxX, rightPts[j][0], rightPts[j][1]],
        [maxX, rightPts[i][0], rightPts[i][1]],
        [0, Math.sin(midA), Math.cos(midA)]
      );
    }
    const capMat = options?.capMat ?? matId;
    for (let i = 0; i < sides; i += 2) {
      const i1 = (i + 1) % sides;
      const i2 = (i + 2) % sides;
      if (radiusRight > 1e-4) {
        this.addWorldQuad(
          capMat,
          [maxX, cy, cz],
          [maxX, rightPts[i][0], rightPts[i][1]],
          [maxX, rightPts[i1][0], rightPts[i1][1]],
          [maxX, rightPts[i2][0], rightPts[i2][1]],
          [1, 0, 0]
        );
      }
      if (radiusLeft > 1e-4) {
        this.addWorldQuad(
          capMat,
          [minX, cy, cz],
          [minX, leftPts[i2][0], leftPts[i2][1]],
          [minX, leftPts[i1][0], leftPts[i1][1]],
          [minX, leftPts[i][0], leftPts[i][1]],
          [-1, 0, 0]
        );
      }
    }
  }

  /**
   * Adds a tapered prism/rod connecting two arbitrary 3D tile-space endpoints
   * (used for gooseneck spouts, steam wands, angled A-frame legs, hanger rods, and cables).
   */
  addRod(
    matId: PropMaterialId,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    radiusA: number,
    radiusB = radiusA,
    sides = 6
  ): void {
    const a3: [number, number, number] = [ax, az * ISO_3D_Y_SCALE, ay];
    const b3: [number, number, number] = [bx, bz * ISO_3D_Y_SCALE, by];
    const dx = b3[0] - a3[0];
    const dy = b3[1] - a3[1];
    const dz = b3[2] - a3[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;
    const tx = dx / len;
    const ty = dy / len;
    const tz = dz / len;

    // Build orthonormal basis (u, v) perpendicular to tangent t
    const ref: [number, number, number] = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let ux = ty * ref[2] - tz * ref[1];
    let uy = tz * ref[0] - tx * ref[2];
    let uz = tx * ref[1] - ty * ref[0];
    const uLen = Math.hypot(ux, uy, uz);
    if (uLen < 1e-6) return;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;

    const rA = clampPropGaugeRadius(radiusA);
    const rB = clampPropGaugeRadius(radiusB);
    const ringA: Array<[number, number, number]> = [];
    const ringB: Array<[number, number, number]> = [];
    const step = (Math.PI * 2) / sides;
    const zScaleInv = 1 / ISO_3D_Y_SCALE;
    for (let i = 0; i < sides; i++) {
      const ang = i * step;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const nx = c * ux + s * vx;
      const ny = c * uy + s * vy;
      const nz = c * uz + s * vz;
      ringA.push([
        ax + nx * rA,
        ay + nz * rA,
        az + ny * rA * zScaleInv,
      ]);
      ringB.push([
        bx + nx * rB,
        by + nz * rB,
        bz + ny * rB * zScaleInv,
      ]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const ang = (i + 0.5) * step;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      this.addWorldQuad(
        matId,
        ringA[i],
        ringA[j],
        ringB[j],
        ringB[i],
        [c * ux + s * vx, c * uy + s * vy, c * uz + s * vz]
      );
    }
    if (sides >= 4) {
      this.addWorldQuad(matId, ringB[0], ringB[1], ringB[2], ringB[3], [tx, ty, tz]);
      this.addWorldQuad(matId, ringA[3], ringA[2], ringA[1], ringA[0], [-tx, -ty, -tz]);
    }
  }

  /**
   * Adds a smooth multi-tier dome/hemisphere cap (used for espresso boilers, cloches, bells).
   */
  addDome(
    matId: PropMaterialId,
    cx: number,
    cy: number,
    baseZ: number,
    radius: number,
    height: number,
    sides = 12,
    rings = 3
  ): void {
    for (let r = 0; r < rings; r++) {
      const t0 = r / rings;
      const t1 = (r + 1) / rings;
      const a0 = t0 * (Math.PI * 0.5);
      const a1 = t1 * (Math.PI * 0.5);
      const rad0 = Math.cos(a0) * radius;
      const rad1 = Math.max(0.004, Math.cos(a1) * radius);
      const z0 = baseZ + Math.sin(a0) * height;
      const z1 = baseZ + Math.sin(a1) * height;
      this.addCylinder(matId, cx, cy, z0, z1, rad0, rad1, sides, {
        skipBottom: true,
        skipTop: r < rings - 1,
      });
    }
  }

  finalize(): CompiledProp3DMeshes {
    const batches: CompiledProp3DMeshBatch[] = [];
    let totalTriangles = 0;
    let totalVertices = 0;

    // Emit opaque materials first, translucent `prop_glass` last
    const keys = Array.from(this.builders.keys()).sort((a, b) => {
      if (a === 'prop_glass' && b !== 'prop_glass') return 1;
      if (b === 'prop_glass' && a !== 'prop_glass') return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    });

    for (const materialId of keys) {
      const b = this.builders.get(materialId)!;
      if (b.indices.length === 0) continue;
      const vertexCount = b.positions.length / 3;
      const triangleCount = b.indices.length / 3;
      batches.push({
        materialId,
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

    const inkPositions = new Float32Array(this.inkLinePositions);
    return {
      batches,
      inkLines: {
        positions: inkPositions,
        segmentCount: Math.floor(inkPositions.length / 6),
      },
      totalTriangles,
      totalVertices,
    };
  }
}

/**
 * Rotates a tile-local coordinate `(lx, ly)` in `[0..1] x [0..1]` around `(0.5, 0.5)`
 * according to `prop.rotation` (`0=S, 1=W, 2=N, 3=E`).
 */
function rotateLocalBox(
  tileX: number,
  tileY: number,
  lx0: number,
  ly0: number,
  lx1: number,
  ly1: number,
  rotation: 0 | 1 | 2 | 3
): [number, number, number, number] {
  const rotPt = (lx: number, ly: number): [number, number] => {
    const dx = lx - 0.5;
    const dy = ly - 0.5;
    if (rotation === 0) return [tileX + 0.5 + dx, tileY + 0.5 + dy];
    if (rotation === 1) return [tileX + 0.5 - dy, tileY + 0.5 + dx];
    if (rotation === 2) return [tileX + 0.5 - dx, tileY + 0.5 - dy];
    return [tileX + 0.5 + dy, tileY + 0.5 - dx];
  };
  const [ax, ay] = rotPt(lx0, ly0);
  const [bx, by] = rotPt(lx1, ly1);
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
}

function rotateLocalPt(
  tileX: number,
  tileY: number,
  lx: number,
  ly: number,
  rotation: 0 | 1 | 2 | 3
): [number, number] {
  const dx = lx - 0.5;
  const dy = ly - 0.5;
  if (rotation === 0) return [tileX + 0.5 + dx, tileY + 0.5 + dy];
  if (rotation === 1) return [tileX + 0.5 - dy, tileY + 0.5 + dx];
  if (rotation === 2) return [tileX + 0.5 - dx, tileY + 0.5 - dy];
  return [tileX + 0.5 + dy, tileY + 0.5 - dx];
}

/**
 * Builds the 4-bit fused Shaker counter cabinet base (`z = 0 .. 0.92`) with:
 * - Dark recessed toe-kick (`0.00 .. 0.14`)
 * - Warm cream cabinet body with framed Shaker panels, drawer rails & brass pulls (`0.14 .. 0.80`)
 * - Sculpted two-step overhanging honey-oak countertop (`0.78 .. 0.92`)
 */
export function buildFusedCounterBase(
  c: PropMeshCollector,
  prop: SmartProp,
  mask: number,
  isSelected: boolean
): void {
  const { hasN, hasE, hasS, hasW, outerCornerNW, outerCornerNE, outerCornerSE, outerCornerSW } =
    resolveFusedCounterFaces(mask);

  const tx = prop.tile.x;
  const ty = prop.tile.y;

  // Toe-kick recessed base
  const tkPad = 0.115;
  c.addBox(
    'toe_kick',
    tx + (hasW ? 0 : tkPad),
    ty + (hasN ? 0 : tkPad),
    0,
    tx + (hasE ? 1 : 1 - tkPad),
    ty + (hasS ? 1 : 1 - tkPad),
    0.14,
    {
      skipBottom: true,
      skipTop: true,
      skipN: hasN,
      skipE: hasE,
      skipS: hasS,
      skipW: hasW,
    }
  );

  // Cream cabinet carcass
  const bodyPad = 0.08;
  const bx0 = tx + (hasW ? 0 : bodyPad);
  const bx1 = tx + (hasE ? 1 : 1 - bodyPad);
  const by0 = ty + (hasN ? 0 : bodyPad);
  const by1 = ty + (hasS ? 1 : 1 - bodyPad);
  c.addBox('cream_panel', bx0, by0, 0.14, bx1, by1, 0.78, {
    skipBottom: true,
    skipTop: true,
    skipN: hasN,
    skipE: hasE,
    skipS: hasS,
    skipW: hasW,
    inkVerts: true,
  });

  // Sculpted Shaker panel trim + drawer divider rail + burnished brass pulls on exposed cabinet sides
  const trimOut = 0.018;
  const addExposedCabinetDetail = (face: 'S' | 'N' | 'E' | 'W') => {
    if (face === 'S' || face === 'N') {
      const yA = face === 'S' ? by1 : by0 - trimOut;
      const yB = face === 'S' ? by1 + trimOut : by0;
      const pullY0 = face === 'S' ? by1 + trimOut : by0 - trimOut - 0.022;
      const pullY1 = face === 'S' ? by1 + trimOut + 0.022 : by0 - trimOut;
      // Top & bottom Shaker rails + drawer divider
      c.addBox('oak_dark', tx + 0.12, yA, 0.14, tx + 0.88, yB, 0.20, { skipBottom: true });
      c.addBox('oak_dark', tx + 0.12, yA, 0.57, tx + 0.88, yB, 0.62, { skipBottom: true });
      c.addBox('oak_dark', tx + 0.12, yA, 0.74, tx + 0.88, yB, 0.78, { skipBottom: true });
      // Center vertical mullion splitting twin cabinet doors
      c.addBox('oak_dark', tx + 0.475, yA, 0.20, tx + 0.525, yB, 0.57, { skipBottom: true });
      // Brass drawer handle + door knobs
      c.addBox('prop_brass', tx + 0.42, pullY0, 0.665, tx + 0.58, pullY1, 0.695);
      c.addBox('prop_brass', tx + 0.41, pullY0, 0.43, tx + 0.45, pullY1, 0.49);
      c.addBox('prop_brass', tx + 0.55, pullY0, 0.43, tx + 0.59, pullY1, 0.49);
    } else {
      const xA = face === 'E' ? bx1 : bx0 - trimOut;
      const xB = face === 'E' ? bx1 + trimOut : bx0;
      const pullX0 = face === 'E' ? bx1 + trimOut : bx0 - trimOut - 0.022;
      const pullX1 = face === 'E' ? bx1 + trimOut + 0.022 : bx0 - trimOut;
      c.addBox('oak_dark', xA, ty + 0.12, 0.14, xB, ty + 0.88, 0.20, { skipBottom: true });
      c.addBox('oak_dark', xA, ty + 0.12, 0.57, xB, ty + 0.88, 0.62, { skipBottom: true });
      c.addBox('oak_dark', xA, ty + 0.12, 0.74, xB, ty + 0.88, 0.78, { skipBottom: true });
      c.addBox('oak_dark', xA, ty + 0.475, 0.20, xB, ty + 0.525, 0.57, { skipBottom: true });
      c.addBox('prop_brass', pullX0, ty + 0.42, 0.665, pullX1, ty + 0.58, 0.695);
      c.addBox('prop_brass', pullX0, ty + 0.41, 0.43, pullX1, ty + 0.45, 0.49);
      c.addBox('prop_brass', pullX0, ty + 0.55, 0.43, pullX1, ty + 0.59, 0.49);
    }
  };
  if (!hasS) addExposedCabinetDetail('S');
  if (!hasN) addExposedCabinetDetail('N');
  if (!hasE) addExposedCabinetDetail('E');
  if (!hasW) addExposedCabinetDetail('W');

  // Oak corner stiles strictly on outer corners
  const stileW = 0.072;
  const corners: Array<[boolean, number, number]> = [
    [outerCornerNW, tx + bodyPad - 0.015, ty + bodyPad - 0.015],
    [outerCornerNE, tx + 1 - bodyPad - stileW + 0.015, ty + bodyPad - 0.015],
    [outerCornerSE, tx + 1 - bodyPad - stileW + 0.015, ty + 1 - bodyPad - stileW + 0.015],
    [outerCornerSW, tx + bodyPad - 0.015, ty + 1 - bodyPad - stileW + 0.015],
  ];
  for (const [show, sx, sy] of corners) {
    if (!show) continue;
    c.addBox('oak_dark', sx, sy, 0.13, sx + stileW, sy + stileW, 0.79, {
      skipBottom: true,
      skipTop: true,
    });
  }

  // Under-counter bevel apron
  const apronPad = 0.056;
  c.addBox(
    'oak_dark',
    tx + (hasW ? 0 : apronPad),
    ty + (hasN ? 0 : apronPad),
    0.78,
    tx + (hasE ? 1 : 1 - apronPad),
    ty + (hasS ? 1 : 1 - apronPad),
    0.825,
    {
      skipBottom: true,
      skipTop: true,
      skipN: hasN,
      skipE: hasE,
      skipS: hasS,
      skipW: hasW,
    }
  );

  // Honey-oak overhanging countertop slab (fuses flush to 0..1 on connected edges)
  const topPad = 0.036;
  c.addBox(
    'oak_dark',
    tx + (hasW ? 0 : topPad),
    ty + (hasN ? 0 : topPad),
    0.825,
    tx + (hasE ? 1 : 1 - topPad),
    ty + (hasS ? 1 : 1 - topPad),
    0.92,
    {
      topMat: isSelected ? 'highlight_amber' : 'oak_top',
      skipN: hasN,
      skipE: hasE,
      skipS: hasS,
      skipW: hasW,
      inkTop: true,
    }
  );
}

function addCeramicCup3D(
  c: PropMeshCollector,
  cx: number,
  cy: number,
  baseZ: number,
  hasCoffee = true,
  withSaucer = false
): void {
  let cupBase = baseZ;
  if (withSaucer) {
    c.addCylinder('ceramic_white', cx, cy, baseZ, baseZ + 0.022, 0.088, 0.105, 10, {
      inkTop: false,
      skipBottom: true,
    });
    cupBase = baseZ + 0.02;
  }
  c.addCylinder('ceramic_white', cx, cy, cupBase, cupBase + 0.145, 0.056, 0.068, 10, {
    topMat: hasCoffee ? 'coffee_liquid' : 'ceramic_white',
    inkTop: true,
    skipBottom: true,
  });
  // Cup handle loop
  c.addRod('ceramic_white', cx + 0.06, cy, cupBase + 0.115, cx + 0.095, cy, cupBase + 0.08, 0.013, 0.013, 6);
  c.addRod('ceramic_white', cx + 0.095, cy, cupBase + 0.08, cx + 0.056, cy, cupBase + 0.04, 0.013, 0.013, 6);
}

export function buildPropApplianceTop(
  c: PropMeshCollector,
  prop: SmartProp,
  isSelected: boolean
): void {
  const tx = prop.tile.x;
  const ty = prop.tile.y;
  const rot = prop.rotation;
  const topZ = 0.92;
  const addRotBox = (
    mat: PropMaterialId,
    lx0: number,
    ly0: number,
    z0: number,
    lx1: number,
    ly1: number,
    z1: number,
    topMat?: PropMaterialId,
    inkTop = true,
    inkVerts = true
  ) => {
    const [x0, y0, x1, y1] = rotateLocalBox(tx, ty, lx0, ly0, lx1, ly1, rot);
    c.addBox(mat, x0, y0, z0, x1, y1, z1, {
      topMat,
      skipBottom: true,
      inkTop,
      inkVerts,
    });
  };
  const addRotRod = (
    mat: PropMaterialId,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    ra: number,
    rb = ra
  ) => {
    const [pAx, pAy] = rotateLocalPt(tx, ty, ax, ay, rot);
    const [pBx, pBy] = rotateLocalPt(tx, ty, bx, by, rot);
    c.addRod(mat, pAx, pAy, az, pBx, pBy, bz, ra, rb, 6);
  };

  switch (prop.archetypeId) {
    case 'order_register': {
      // Vintage brass & oak cafe cash register with cash drawer, stepped key bank,
      // angled display hood, receipt roll, and stoneware tip jar.
      addRotBox('oak_dark', 0.16, 0.22, topZ, 0.78, 0.78, topZ + 0.13, 'oak_top', true, true);
      // Brass drawer faceplate & curved drawer pull
      addRotBox('prop_brass', 0.21, 0.77, topZ + 0.025, 0.73, 0.805, topZ + 0.11, 'prop_brass', false, false);
      addRotBox('oak_dark', 0.40, 0.795, topZ + 0.055, 0.54, 0.835, topZ + 0.085, 'prop_brass', false, false);
      // Stepped register body housing (antique brass)
      addRotBox('prop_brass', 0.20, 0.24, topZ + 0.13, 0.74, 0.56, topZ + 0.44, 'prop_brass', true, true);
      // Sloped keyboard deck with 3 rows of porcelain key caps
      addRotBox('espresso_metal', 0.22, 0.54, topZ + 0.13, 0.72, 0.74, topZ + 0.24, 'espresso_metal', false, false);
      for (let row = 0; row < 3; row++) {
        const ky = 0.57 + row * 0.055;
        const kz = topZ + 0.24 - row * 0.022;
        for (let col = 0; col < 4; col++) {
          const kx = 0.28 + col * 0.105;
          const [px, py] = rotateLocalPt(tx, ty, kx, ky, rot);
          c.addCylinder('ceramic_white', px, py, kz, kz + 0.032, 0.026, 0.024, 6, { skipBottom: true });
        }
      }
      // Price marquee & cream glass display faceplate
      addRotBox('oak_dark', 0.24, 0.28, topZ + 0.44, 0.70, 0.44, topZ + 0.54, 'prop_brass', true, false);
      addRotBox('cream_panel', 0.27, 0.43, topZ + 0.455, 0.67, 0.46, topZ + 0.525, 'cream_panel', false, false);
      // Side crank handle + brass knob
      addRotRod('prop_brass', 0.74, 0.40, topZ + 0.26, 0.81, 0.40, topZ + 0.26, 0.018);
      addRotRod('oak_dark', 0.81, 0.40, topZ + 0.26, 0.81, 0.52, topZ + 0.34, 0.022, 0.026);
      // Stoneware tip jar beside register
      const [jx, jy] = rotateLocalPt(tx, ty, 0.86, 0.68, rot);
      c.addCylinder('prop_ceramic', jx, jy, topZ, topZ + 0.19, 0.072, 0.064, 10, {
        topMat: 'oak_dark',
        inkTop: true,
        skipBottom: true,
      });
      break;
    }

    case 'service_counter': {
      // Beveled walnut pickup tray with raised rim rails
      addRotBox('oak_dark', 0.12, 0.18, topZ, 0.88, 0.82, topZ + 0.035, 'cream_panel', true, false);
      addRotBox('oak_dark', 0.12, 0.18, topZ + 0.035, 0.88, 0.22, topZ + 0.065, 'oak_top', false, false);
      addRotBox('oak_dark', 0.12, 0.78, topZ + 0.035, 0.88, 0.82, topZ + 0.065, 'oak_top', false, false);
      // Antique domed brass call bell with plunger finial
      const [bx, by] = rotateLocalPt(tx, ty, 0.76, 0.34, rot);
      c.addCylinder('espresso_metal', bx, by, topZ + 0.035, topZ + 0.055, 0.088, 0.082, 10, { skipBottom: true });
      c.addDome('prop_brass', bx, by, topZ + 0.055, 0.076, 0.072, 10, 3);
      c.addCylinder('prop_brass', bx, by, topZ + 0.125, topZ + 0.155, 0.016, 0.022, 8, { skipBottom: true });
      // Napkin caddy & stir-stick pot
      addRotBox('oak_dark', 0.18, 0.24, topZ + 0.035, 0.34, 0.38, topZ + 0.18, 'oak_top', true, false);
      addRotBox('cream_panel', 0.20, 0.27, topZ + 0.06, 0.32, 0.35, topZ + 0.21, 'cream_panel', false, false);
      const [sx, sy] = rotateLocalPt(tx, ty, 0.24, 0.56, rot);
      c.addCylinder('prop_ceramic', sx, sy, topZ + 0.035, topZ + 0.16, 0.048, 0.052, 8, {
        topMat: 'oak_top',
        skipBottom: true,
      });
      // Featured latte cup on saucer (always render saucer; add steaming cup when ready or solo specimen)
      const [cx, cy] = rotateLocalPt(tx, ty, 0.52, 0.54, rot);
      addCeramicCup3D(c, cx, cy, topZ + 0.035, Boolean(prop.state.readyCupTicketId) || true, true);
      break;
    }

    case 'coffee_block': {
      // Hero dual-group brass & aged copper espresso machine with raised feet,
      // slotted drip tray, twin group heads with walnut portafilters, side steam wand,
      // boiler dome, cup warming rail + stacked cups, and glass bean hopper!
      // Four cast-iron machine feet
      for (const [fx, fy] of [
        [0.18, 0.20],
        [0.82, 0.20],
        [0.18, 0.78],
        [0.82, 0.78],
      ]) {
        const [px, py] = rotateLocalPt(tx, ty, fx, fy, rot);
        c.addCylinder('toe_kick', px, py, topZ, topZ + 0.05, 0.045, 0.038, 8, { skipBottom: true });
      }
      // Lower chassis deck + slotted front drip tray grate
      addRotBox('espresso_metal', 0.14, 0.18, topZ + 0.04, 0.86, 0.82, topZ + 0.11, 'espresso_metal', true, false);
      addRotBox('prop_brass', 0.18, 0.62, topZ + 0.105, 0.82, 0.80, topZ + 0.135, 'prop_brass', true, false);
      // Sculpted drip-grate bars
      for (let i = 0; i < 5; i++) {
        const gx = 0.24 + i * 0.125;
        addRotBox('toe_kick', gx, 0.64, topZ + 0.132, gx + 0.03, 0.78, topZ + 0.146, 'toe_kick', false, false);
      }
      // Sculpted main brass boiler chassis with copper side cheeks
      addRotBox('prop_brass', 0.15, 0.18, topZ + 0.11, 0.85, 0.56, topZ + 0.52, 'prop_brass', true, true);
      addRotBox('prop_copper', 0.12, 0.20, topZ + 0.14, 0.16, 0.54, topZ + 0.50, 'prop_copper', false, false);
      addRotBox('prop_copper', 0.84, 0.20, topZ + 0.14, 0.88, 0.54, topZ + 0.50, 'prop_copper', false, false);
      // Recessed front brew apron & upper angled gauge fascia
      addRotBox('oak_dark', 0.20, 0.55, topZ + 0.12, 0.80, 0.61, topZ + 0.36, 'oak_dark', false, false);
      addRotBox('prop_brass', 0.18, 0.54, topZ + 0.35, 0.82, 0.66, topZ + 0.50, 'prop_brass', true, false);
      // Pressure gauge dial on center fascia
      const [gx, gy] = rotateLocalPt(tx, ty, 0.50, 0.66, rot);
      c.addCylinder('prop_copper', gx, gy, topZ + 0.39, topZ + 0.47, 0.048, 0.048, 10, {
        topMat: 'ceramic_white',
        skipBottom: true,
      });
      // Twin copper group heads + walnut portafilter handles
      for (const lx of [0.33, 0.67]) {
        const [px, py] = rotateLocalPt(tx, ty, lx, 0.68, rot);
        c.addCylinder('prop_copper', px, py, topZ + 0.32, topZ + 0.43, 0.068, 0.062, 10, { skipBottom: true });
        c.addCylinder('espresso_metal', px, py, topZ + 0.27, topZ + 0.33, 0.056, 0.062, 10, { skipBottom: true });
        addRotRod('oak_dark', lx, 0.72, topZ + 0.30, lx, 0.89, topZ + 0.27, 0.022, 0.028);
      }
      // Side articulated steam wand
      addRotRod('prop_brass', 0.80, 0.62, topZ + 0.42, 0.86, 0.72, topZ + 0.34, 0.015, 0.012);
      addRotRod('prop_brass', 0.86, 0.72, topZ + 0.34, 0.84, 0.76, topZ + 0.20, 0.012, 0.01);
      // Cup warming gallery rails on top deck
      addRotBox('prop_copper', 0.17, 0.20, topZ + 0.52, 0.83, 0.23, topZ + 0.60, 'prop_copper', false, false);
      addRotBox('prop_copper', 0.17, 0.20, topZ + 0.52, 0.20, 0.54, topZ + 0.60, 'prop_copper', false, false);
      addRotBox('prop_copper', 0.80, 0.20, topZ + 0.52, 0.83, 0.54, topZ + 0.60, 'prop_copper', false, false);
      // Warmed ceramic cups on top & one cup brewing on drip tray
      const [tc1x, tc1y] = rotateLocalPt(tx, ty, 0.28, 0.34, rot);
      const [tc2x, tc2y] = rotateLocalPt(tx, ty, 0.72, 0.34, rot);
      const [bcx, bcy] = rotateLocalPt(tx, ty, 0.33, 0.71, rot);
      c.addCylinder('prop_ceramic', tc1x, tc1y, topZ + 0.52, topZ + 0.63, 0.048, 0.044, 8, { skipBottom: true });
      c.addCylinder('prop_ceramic', tc2x, tc2y, topZ + 0.52, topZ + 0.63, 0.048, 0.044, 8, { skipBottom: true });
      addCeramicCup3D(c, bcx, bcy, topZ + 0.14, true, false);
      // Glass bean hopper with roasted bean fill & brass lid
      const [hx, hy] = rotateLocalPt(tx, ty, 0.50, 0.38, rot);
      const beanRatio =
        prop.state.maxBeans > 0
          ? Math.max(0.22, Math.min(1, prop.state.beanCount / prop.state.maxBeans))
          : 0.72;
      c.addCylinder('prop_brass', hx, hy, topZ + 0.52, topZ + 0.57, 0.08, 0.10, 10, { skipBottom: true });
      if (prop.state.beanCount > 0) {
        c.addCylinder('coffee_liquid', hx, hy, topZ + 0.56, topZ + 0.56 + 0.21 * beanRatio, 0.095, 0.135, 10, {
          skipBottom: true,
        });
      }
      c.addCylinder('prop_glass', hx, hy, topZ + 0.56, topZ + 0.82, 0.115, 0.16, 10, {
        inkTop: true,
        skipBottom: true,
      });
      c.addDome('prop_brass', hx, hy, topZ + 0.82, 0.155, 0.05, 10, 2);
      break;
    }

    case 'pour_over_bar': {
      // Sculpted oak & wrought-iron dual-station pour-over bridge with brass dripper rings,
      // fluted ceramic cones, glass carafes, and copper gooseneck kettle with angled spout + handle.
      addRotBox('oak_dark', 0.14, 0.18, topZ, 0.86, 0.50, topZ + 0.045, 'oak_top', true, false);
      // Twin cast-iron uprights with arched top brace
      const [p1x, p1y] = rotateLocalPt(tx, ty, 0.20, 0.34, rot);
      const [p2x, p2y] = rotateLocalPt(tx, ty, 0.80, 0.34, rot);
      c.addCylinder('espresso_metal', p1x, p1y, topZ + 0.04, topZ + 0.44, 0.028, 0.024, 8, { skipBottom: true });
      c.addCylinder('espresso_metal', p2x, p2y, topZ + 0.04, topZ + 0.44, 0.028, 0.024, 8, { skipBottom: true });
      addRotBox('oak_dark', 0.16, 0.25, topZ + 0.40, 0.84, 0.43, topZ + 0.465, 'oak_top', true, false);

      // Two pour-over brewer stations
      for (const sx of [0.38, 0.62]) {
        const [dx, dy] = rotateLocalPt(tx, ty, sx, 0.34, rot);
        // Brass collar ring
        c.addCylinder('prop_brass', dx, dy, topZ + 0.46, topZ + 0.495, 0.088, 0.095, 10, { skipBottom: true });
        // Fluted ceramic V60 dripper cone
        c.addCylinder('prop_ceramic', dx, dy, topZ + 0.48, topZ + 0.65, 0.042, 0.105, 10, {
          topMat: 'coffee_liquid',
          inkTop: true,
          skipBottom: true,
        });
        // Glass server carafe + brewed coffee inside
        c.addCylinder('coffee_liquid', dx, dy, topZ + 0.05, topZ + 0.17, 0.085, 0.072, 10, { skipBottom: true });
        c.addCylinder('prop_glass', dx, dy, topZ + 0.045, topZ + 0.29, 0.10, 0.068, 10, {
          inkTop: true,
          skipBottom: true,
        });
        c.addCylinder('oak_dark', dx, dy, topZ + 0.24, topZ + 0.285, 0.076, 0.076, 10, { skipBottom: true });
      }

      // Sculpted copper gooseneck kettle in foreground
      const [kx, ky] = rotateLocalPt(tx, ty, 0.68, 0.70, rot);
      c.addCylinder('prop_copper', kx, ky, topZ, topZ + 0.24, 0.12, 0.075, 12, {
        topMat: 'prop_copper',
        inkTop: true,
        skipBottom: true,
      });
      c.addDome('prop_copper', kx, ky, topZ + 0.24, 0.074, 0.036, 10, 2);
      c.addCylinder('oak_dark', kx, ky, topZ + 0.275, topZ + 0.315, 0.022, 0.026, 8, { skipBottom: true });
      // Swan-neck pouring spout
      addRotRod('prop_copper', 0.58, 0.70, topZ + 0.06, 0.48, 0.70, topZ + 0.22, 0.018, 0.013);
      addRotRod('prop_copper', 0.48, 0.70, topZ + 0.22, 0.44, 0.70, topZ + 0.26, 0.013, 0.011);
      // Black wood D-handle
      addRotRod('oak_dark', 0.76, 0.70, topZ + 0.20, 0.85, 0.70, topZ + 0.17, 0.016, 0.016);
      addRotRod('oak_dark', 0.85, 0.70, topZ + 0.17, 0.80, 0.70, topZ + 0.06, 0.016, 0.016);
      // Ceramic tasting cup beside kettle
      const [cx, cy] = rotateLocalPt(tx, ty, 0.30, 0.72, rot);
      addCeramicCup3D(c, cx, cy, topZ, true, true);
      break;
    }

    case 'pastry_display': {
      // Framed brass-and-oak patisserie vitrine with two interior tiers & sculpted pastries
      addRotBox('oak_dark', 0.10, 0.12, topZ, 0.90, 0.88, topZ + 0.06, 'cream_panel', true, false);
      // Interior raised walnut & brass shelf tier
      addRotBox('oak_top', 0.18, 0.20, topZ + 0.24, 0.82, 0.52, topZ + 0.275, 'cream_panel', false, false);
      for (const [sx, sy] of [
        [0.22, 0.24],
        [0.78, 0.24],
        [0.22, 0.48],
        [0.78, 0.48],
      ]) {
        const [px, py] = rotateLocalPt(tx, ty, sx, sy, rot);
        c.addCylinder('prop_brass', px, py, topZ + 0.06, topZ + 0.24, 0.016, 0.016, 6, { skipBottom: true });
      }
      // Sculpted golden croissants, brioches & tarts across both tiers
      const pastryCount = Math.max(4, Math.min(6, prop.state.pastryCount || 6));
      const pastrySpots: Array<[number, number, number]> = [
        [0.32, 0.68, topZ + 0.06],
        [0.52, 0.68, topZ + 0.06],
        [0.72, 0.68, topZ + 0.06],
        [0.34, 0.36, topZ + 0.275],
        [0.54, 0.36, topZ + 0.275],
        [0.72, 0.36, topZ + 0.275],
      ];
      for (let i = 0; i < pastryCount; i++) {
        const [lx, ly, pz] = pastrySpots[i];
        const [px, py] = rotateLocalPt(tx, ty, lx, ly, rot);
        // White paper doily
        c.addCylinder('ceramic_white', px, py, pz, pz + 0.012, 0.085, 0.085, 10, { skipBottom: true });
        // Sculpted dome pastry
        c.addDome('pastry_gold', px, py, pz + 0.01, 0.072, 0.095, 10, 3);
      }
      // Brass corner mullions framing the glass dome case
      for (const [fx, fy] of [
        [0.13, 0.15],
        [0.87, 0.15],
        [0.13, 0.85],
        [0.87, 0.85],
      ]) {
        const [px, py] = rotateLocalPt(tx, ty, fx, fy, rot);
        c.addCylinder('prop_brass', px, py, topZ + 0.06, topZ + 0.56, 0.018, 0.018, 6, { skipBottom: true });
      }
      addRotBox('prop_brass', 0.12, 0.14, topZ + 0.54, 0.88, 0.86, topZ + 0.575, 'prop_brass', true, false);
      // Translucent glass vitrine panels
      addRotBox('prop_glass', 0.14, 0.16, topZ + 0.06, 0.86, 0.84, topZ + 0.54, 'prop_glass', false, false);
      break;
    }

    case 'wash_sink': {
      // Raised porcelain farmhouse sink rim with recessed rinse water, curved gooseneck brass
      // faucet, dual cross-handles, soap dispenser, and drying rack with stacked mugs.
      addRotBox('ceramic_white', 0.10, 0.14, topZ, 0.90, 0.86, topZ + 0.09, 'ceramic_white', true, true);
      // Recessed water surface framed inside basin rim
      addRotBox('water_basin', 0.17, 0.24, topZ + 0.055, 0.66, 0.78, topZ + 0.098, 'water_basin', false, false);
      // Curved gooseneck brass faucet + twin cross-handles
      const [fx, fy] = rotateLocalPt(tx, ty, 0.42, 0.18, rot);
      c.addCylinder('prop_brass', fx, fy, topZ + 0.09, topZ + 0.42, 0.028, 0.022, 8, { skipBottom: true });
      addRotRod('prop_brass', 0.42, 0.18, topZ + 0.42, 0.42, 0.30, topZ + 0.48, 0.02, 0.018);
      addRotRod('prop_brass', 0.42, 0.30, topZ + 0.48, 0.42, 0.40, topZ + 0.38, 0.018, 0.016);
      for (const hx of [0.31, 0.53]) {
        const [px, py] = rotateLocalPt(tx, ty, hx, 0.18, rot);
        c.addCylinder('prop_brass', px, py, topZ + 0.09, topZ + 0.16, 0.02, 0.018, 8, { skipBottom: true });
        addRotBox('prop_brass', hx - 0.045, 0.165, topZ + 0.15, hx + 0.045, 0.195, topZ + 0.175, 'prop_brass', false, false);
      }
      // Drying mat & mug stack on right side of basin
      addRotBox('espresso_metal', 0.69, 0.24, topZ + 0.09, 0.86, 0.78, topZ + 0.115, 'espresso_metal', false, false);
      const dirtyCount = Math.max(2, Math.min(3, prop.state.dirtyMugCount || 2));
      for (let i = 0; i < dirtyCount; i++) {
        const [mx, my] = rotateLocalPt(tx, ty, 0.77, 0.34 + i * 0.19, rot);
        addCeramicCup3D(c, mx, my, topZ + 0.115, false, false);
      }
      break;
    }

    case 'work_counter':
    default: {
      // Inlaid butcher-block prep board, wooden rolling pin, & brass towel rail on front
      addRotBox('oak_top', 0.16, 0.22, topZ, 0.74, 0.76, topZ + 0.048, isSelected ? 'highlight_amber' : 'oak_top', true, false);
      // Striped hardwood accent inlay across cutting board
      addRotBox('oak_dark', 0.20, 0.32, topZ + 0.045, 0.70, 0.36, topZ + 0.052, 'oak_dark', false, false);
      addRotBox('oak_dark', 0.20, 0.62, topZ + 0.045, 0.70, 0.66, topZ + 0.052, 'oak_dark', false, false);
      // Wooden rolling pin resting at edge
      addRotRod('oak_top', 0.24, 0.48, topZ + 0.082, 0.64, 0.48, topZ + 0.082, 0.035, 0.035);
      addRotRod('oak_dark', 0.17, 0.48, topZ + 0.082, 0.24, 0.48, topZ + 0.082, 0.018, 0.018);
      addRotRod('oak_dark', 0.64, 0.48, topZ + 0.082, 0.71, 0.48, topZ + 0.082, 0.018, 0.018);
      // Stoneware crock with wooden spoons
      const [px, py] = rotateLocalPt(tx, ty, 0.83, 0.30, rot);
      c.addCylinder('prop_ceramic', px, py, topZ, topZ + 0.18, 0.068, 0.062, 10, {
        topMat: 'oak_dark',
        inkTop: true,
        skipBottom: true,
      });
      addRotRod('oak_top', 0.81, 0.28, topZ + 0.15, 0.78, 0.24, topZ + 0.31, 0.014, 0.018);
      addRotRod('oak_top', 0.85, 0.32, topZ + 0.15, 0.89, 0.35, topZ + 0.29, 0.014, 0.018);
      break;
    }
  }
}

export function buildStandaloneProp3D(
  c: PropMeshCollector,
  prop: SmartProp,
  isSelected: boolean
): void {
  const tx = prop.tile.x;
  const ty = prop.tile.y;
  const rot = prop.rotation;

  switch (prop.archetypeId) {
    case 'bean_crate': {
      // Slatted roastery timber crate with corner posts, raised slats, burlap inner liner,
      // rounded mound of roasted coffee beans, and brass-banded wooden scoop.
      const slatMat: PropMaterialId = isSelected ? 'highlight_amber' : 'oak_top';
      // Recessed inner burlap liner box
      c.addBox('prop_burlap', tx + 0.16, ty + 0.16, 0.06, tx + 0.84, ty + 0.84, 0.66, {
        topMat: 'coffee_liquid',
        skipBottom: true,
      });
      // Four sturdy corner posts
      for (const [bx, by] of [
        [tx + 0.11, ty + 0.11],
        [tx + 0.79, ty + 0.11],
        [tx + 0.79, ty + 0.79],
        [tx + 0.11, ty + 0.79],
      ]) {
        c.addBox('oak_dark', bx, by, 0, bx + 0.10, by + 0.10, 0.76, {
          topMat: slatMat,
          skipBottom: true,
          inkTop: true,
          inkVerts: true,
        });
      }
      // Three horizontal slatted bands wrapping all four sides
      for (const zBand of [0.06, 0.30, 0.54]) {
        c.addBox(slatMat, tx + 0.12, ty + 0.115, zBand, tx + 0.88, ty + 0.165, zBand + 0.17, { skipBottom: true });
        c.addBox(slatMat, tx + 0.12, ty + 0.835, zBand, tx + 0.88, ty + 0.885, zBand + 0.17, { skipBottom: true });
        c.addBox(slatMat, tx + 0.115, ty + 0.12, zBand, tx + 0.165, ty + 0.88, zBand + 0.17, { skipBottom: true });
        c.addBox(slatMat, tx + 0.835, ty + 0.12, zBand, tx + 0.885, ty + 0.88, zBand + 0.17, { skipBottom: true });
      }
      // Heaped mound of glossy roasted coffee beans
      c.addDome('coffee_liquid', tx + 0.5, ty + 0.5, 0.64, 0.33, 0.25, 12, 3);
      // Brass & oak coffee scoop tucked into the beans
      c.addRod('oak_top', tx + 0.56, ty + 0.52, 0.82, tx + 0.78, ty + 0.68, 0.98, 0.022, 0.018, 6);
      c.addCylinder('prop_brass', tx + 0.50, ty + 0.47, 0.76, 0.85, 0.065, 0.055, 8, { skipBottom: true });
      break;
    }

    case 'keg': {
      // Sculpted cold-brew oak cask on beveled cradle chocks with 3 iron hoops, brass draft
      // column, curved wooden tap handle, brass drip tray, and waiting tumbler.
      // Cradle chocks
      c.addBox('oak_dark', tx + 0.16, ty + 0.20, 0, tx + 0.84, ty + 0.34, 0.14, { skipBottom: true });
      c.addBox('oak_dark', tx + 0.16, ty + 0.66, 0, tx + 0.84, ty + 0.80, 0.14, { skipBottom: true });
      // Bulged staved oak barrel (3-tier silhouette for authentic coopered belly)
      const bodyMat: PropMaterialId = isSelected ? 'highlight_amber' : 'oak_top';
      c.addCylinder(bodyMat, tx + 0.5, ty + 0.5, 0.12, 0.38, 0.30, 0.355, 14, { skipTop: true });
      c.addCylinder(bodyMat, tx + 0.5, ty + 0.5, 0.38, 0.70, 0.355, 0.355, 14, { skipTop: true, skipBottom: true });
      c.addCylinder(bodyMat, tx + 0.5, ty + 0.5, 0.70, 0.96, 0.355, 0.305, 14, {
        topMat: 'oak_dark',
        inkTop: true,
        skipBottom: true,
      });
      // Three riveted dark-iron barrel hoops
      c.addCylinder('espresso_metal', tx + 0.5, ty + 0.5, 0.20, 0.26, 0.335, 0.345, 14, { skipTop: true, skipBottom: true });
      c.addCylinder('espresso_metal', tx + 0.5, ty + 0.5, 0.51, 0.57, 0.368, 0.368, 14, { skipTop: true, skipBottom: true });
      c.addCylinder('espresso_metal', tx + 0.5, ty + 0.5, 0.80, 0.86, 0.345, 0.332, 14, { skipTop: true, skipBottom: true });
      // Brass flange & draft tower
      const [tapX, tapY] = rotateLocalPt(tx, ty, 0.50, 0.44, rot);
      c.addCylinder('prop_brass', tapX, tapY, 0.96, 1.02, 0.11, 0.085, 10, { skipBottom: true });
      c.addCylinder('prop_brass', tapX, tapY, 1.02, 1.38, 0.058, 0.052, 10, { inkTop: true, skipBottom: true });
      c.addDome('prop_brass', tapX, tapY, 1.38, 0.052, 0.04, 10, 2);
      // Forward faucet spout + tilted wooden pull handle
      const [spX, spY] = rotateLocalPt(tx, ty, 0.50, 0.62, rot);
      const [hTopX, hTopY] = rotateLocalPt(tx, ty, 0.50, 0.56, rot);
      c.addRod('prop_brass', tapX, tapY, 1.24, spX, spY, 1.24, 0.022, 0.018, 8);
      c.addRod('prop_brass', spX, spY, 1.24, spX, spY, 1.13, 0.018, 0.014, 6);
      c.addRod('oak_dark', spX, spY, 1.26, hTopX, hTopY, 1.48, 0.016, 0.028, 6);
      // Recessed brass drip tray + cold-brew cup
      const [gx, gy] = rotateLocalPt(tx, ty, 0.50, 0.64, rot);
      c.addCylinder('espresso_metal', gx, gy, 0.96, 0.985, 0.105, 0.105, 10, { skipBottom: true });
      if (prop.state.readyColdBrewTicketId || true) {
        addCeramicCup3D(c, gx, gy, 0.985, true, false);
      }
      break;
    }

    case 'break_nook': {
      // Cozy upholstered cafe banquette bench with tapered walnut legs, curved oak armrests,
      // segmented tufted sage cushions, and warm terracotta throw pillow.
      const legOffsets: Array<[number, number]> = [
        [0.14, 0.22],
        [0.86, 0.22],
        [0.14, 0.78],
        [0.86, 0.78],
      ];
      for (const [lx, ly] of legOffsets) {
        const [px, py] = rotateLocalPt(tx, ty, lx, ly, rot);
        c.addCylinder('oak_dark', px, py, 0, 0.22, 0.036, 0.048, 8, { skipBottom: true });
      }
      // Solid oak bench plinth frame
      const [fx0, fy0, fx1, fy1] = rotateLocalBox(tx, ty, 0.10, 0.18, 0.90, 0.82, rot);
      c.addBox('oak_dark', fx0, fy0, 0.20, fx1, fy1, 0.32, {
        topMat: isSelected ? 'highlight_amber' : 'oak_top',
        skipBottom: true,
        inkVerts: true,
      });
      // Twin plush sage seat cushions
      const [c1x0, c1y0, c1x1, c1y1] = rotateLocalBox(tx, ty, 0.14, 0.28, 0.49, 0.80, rot);
      const [c2x0, c2y0, c2x1, c2y1] = rotateLocalBox(tx, ty, 0.51, 0.28, 0.86, 0.80, rot);
      c.addBox('sage_fabric', c1x0, c1y0, 0.32, c1x1, c1y1, 0.48, { skipBottom: true, inkTop: true });
      c.addBox('sage_fabric', c2x0, c2y0, 0.32, c2x1, c2y1, 0.48, { skipBottom: true, inkTop: true });
      // Sculpted oak backrest & segmented tufted cushions
      const [bfx0, bfy0, bfx1, bfy1] = rotateLocalBox(tx, ty, 0.10, 0.14, 0.90, 0.24, rot);
      c.addBox('oak_dark', bfx0, bfy0, 0.30, bfx1, bfy1, 1.00, {
        topMat: 'oak_top',
        skipBottom: true,
        inkTop: true,
        inkVerts: true,
      });
      const [bc1x0, bc1y0, bc1x1, bc1y1] = rotateLocalBox(tx, ty, 0.14, 0.22, 0.49, 0.34, rot);
      const [bc2x0, bc2y0, bc2x1, bc2y1] = rotateLocalBox(tx, ty, 0.51, 0.22, 0.86, 0.34, rot);
      c.addBox('sage_fabric', bc1x0, bc1y0, 0.48, bc1x1, bc1y1, 0.94, { skipBottom: true, inkTop: true });
      c.addBox('sage_fabric', bc2x0, bc2y0, 0.48, bc2x1, bc2y1, 0.94, { skipBottom: true, inkTop: true });
      // Side oak armrests
      const [alx0, aly0, alx1, aly1] = rotateLocalBox(tx, ty, 0.08, 0.22, 0.15, 0.78, rot);
      const [arx0, ary0, arx1, ary1] = rotateLocalBox(tx, ty, 0.85, 0.22, 0.92, 0.78, rot);
      c.addBox('oak_top', alx0, aly0, 0.32, alx1, aly1, 0.62, { skipBottom: true, inkTop: true });
      c.addBox('oak_top', arx0, ary0, 0.32, arx1, ary1, 0.62, { skipBottom: true, inkTop: true });
      // Accent terracotta throw pillow tucked in left corner
      const [px0, py0, px1, py1] = rotateLocalBox(tx, ty, 0.18, 0.33, 0.38, 0.49, rot);
      c.addBox('terracotta_felt', px0, py0, 0.48, px1, py1, 0.74, { skipBottom: true, inkTop: true });
      break;
    }

    case 'lounge_seat': {
      // Turned-pedestal round cafe bistro table with brass foot ring & saucer cup +
      // bentwood spindle cafe chair with tufted terracotta cushion!
      const [tabX, tabY] = rotateLocalPt(tx, ty, 0.50, 0.66, rot);
      // Cast-iron pedestal base + decorative brass collar ring
      c.addCylinder('espresso_metal', tabX, tabY, 0.0, 0.07, 0.23, 0.14, 12, { skipBottom: true });
      c.addCylinder('prop_brass', tabX, tabY, 0.07, 0.11, 0.13, 0.09, 12, { skipBottom: true });
      // Turned pedestal column with mid-knop
      c.addCylinder('oak_dark', tabX, tabY, 0.11, 0.44, 0.068, 0.056, 10, { skipBottom: true });
      c.addCylinder('oak_top', tabX, tabY, 0.42, 0.50, 0.088, 0.088, 10, { skipBottom: true });
      c.addCylinder('oak_dark', tabX, tabY, 0.50, 0.74, 0.056, 0.078, 10, { skipBottom: true });
      // Beveled round honey-oak tabletop with brass edge lip
      c.addCylinder('prop_brass', tabX, tabY, 0.74, 0.78, 0.33, 0.35, 14, { skipBottom: true });
      c.addCylinder('oak_dark', tabX, tabY, 0.78, 0.85, 0.355, 0.355, 14, {
        topMat: isSelected ? 'highlight_amber' : 'oak_top',
        inkTop: true,
        skipBottom: true,
      });

      // Bentwood café chair facing the bistro table
      const [chX, chY] = rotateLocalPt(tx, ty, 0.50, 0.24, rot);
      for (const [lx, ly] of [
        [0.34, 0.13],
        [0.66, 0.13],
        [0.34, 0.35],
        [0.66, 0.35],
      ]) {
        const [px, py] = rotateLocalPt(tx, ty, lx, ly, rot);
        c.addCylinder('oak_dark', px, py, 0, 0.41, 0.026, 0.032, 8, { skipBottom: true });
      }
      // Circular wooden seat hoop + plump tufted terracotta cushion
      c.addCylinder('oak_top', chX, chY, 0.38, 0.44, 0.215, 0.22, 12, { inkTop: true, skipBottom: true });
      c.addCylinder('terracotta_felt', chX, chY, 0.44, 0.515, 0.19, 0.175, 12, { inkTop: true, skipBottom: true });
      // Bentwood spindle backrest uprights + curved top rail
      for (const sx of [0.33, 0.44, 0.56, 0.67]) {
        const [px, py] = rotateLocalPt(tx, ty, sx, 0.11, rot);
        c.addCylinder('oak_dark', px, py, 0.43, 0.86, 0.018, 0.016, 6, { skipBottom: true });
      }
      const [rb0, rby0, rb1, rby1] = rotateLocalBox(tx, ty, 0.29, 0.08, 0.71, 0.16, rot);
      c.addBox('oak_top', rb0, rby0, 0.83, rb1, rby1, 0.92, {
        topMat: 'oak_top',
        skipBottom: true,
        inkTop: true,
        inkVerts: true,
      });

      // Cozy saucer latte cup + small tabletop vase on bistro table
      const dirtyCount = Math.max(1, Math.min(2, prop.state.seatDirtyMugs || 1));
      for (let i = 0; i < dirtyCount; i++) {
        const [mx, my] = rotateLocalPt(tx, ty, 0.43 + i * 0.17, 0.64, rot);
        addCeramicCup3D(c, mx, my, 0.85, i === 0, true);
      }
      break;
    }

    default:
      break;
  }
}

/**
 * Compiles all placed SmartProps into batched 3D cel-shaded geometry & espresso-ink lines.
 */
export function buildSmartProps3DMeshBatches(
  props: readonly SmartProp[],
  bitmaskMap: ReadonlyMap<string, number>,
  selectedPropId: string | null = null,
  movingPropId: string | null = null
): CompiledProp3DMeshes {
  const collector = new PropMeshCollector();

  for (let i = 0; i < props.length; i++) {
    const prop = props[i];
    if (movingPropId && prop.id === movingPropId) continue;

    const def = SMART_PROP_CATALOG[prop.archetypeId];
    const isSelected = prop.id === selectedPropId;
    if (def?.connectsCounter) {
      const mask = bitmaskMap.get(prop.id) ?? 0;
      buildFusedCounterBase(collector, prop, mask, isSelected);
      buildPropApplianceTop(collector, prop, isSelected);
    } else {
      buildStandaloneProp3D(collector, prop, isSelected);
    }
  }

  return collector.finalize();
}
