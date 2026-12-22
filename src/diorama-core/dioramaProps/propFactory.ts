/**
 * Hearth & Roast — Procedural 3D Modular Prop Block Mesh Factory for @pixi/3d
 *
 * Pure, DOM-free & WebGL-free compiler converting all 11 `SmartPropArchetypeId`s
 * into modular 3D cel-shaded meshes with crisp `#2B1B17` espresso-ink edge lines:
 *
 *   - 4-bit counter fusing (`resolveFusedCounterFaces`): adjacent counters suppress
 *     internal abutting side walls and extend countertops, cream paneling, and
 *     dark toe-kicks seamlessly around straight runs, corners, and T-junctions.
 *   - Full 3D appliances (`order_register`, `service_counter`, `work_counter`,
 *     `coffee_block`, `pour_over_bar`, `pastry_display`, `wash_sink`) with live
 *     3D state props (ready cups, pastries under translucent glass, bean hopper,
 *     rinse water, dirty mugs).
 *   - Standalone 3D blocks (`bean_crate`, `keg`, `break_nook`, `lounge_seat`):
 *     `lounge_seat` renders a true 3D round oak bistro table + felt crescent
 *     chair so seated 0.75× Style 4 puppets tuck naturally beneath the tabletop
 *     via WebGL hardware Z-buffering with zero split-sprite hacks.
 */

import type { PropMaterialId } from '../dioramaMaterials/feltedProps';
import { ISO_3D_Y_SCALE } from '../dioramaSpatial/dioramaCamera/pixi3dCamera';
import { SMART_PROP_CATALOG } from '../dioramaSim/dioramaPlacement/smartPropCatalog';
import type { SmartProp } from '../dioramaSim/dioramaSimTypes';
import { resolveFusedCounterFaces } from './counterFuser';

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
        const iz = maxZ + 0.008;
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
    sides = 10,
    options?: { topMat?: PropMaterialId; inkTop?: boolean }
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
      if (options?.inkTop) {
        this.addInkSegment(
          topPts[i][0],
          topPts[i][1],
          z1 + 0.006,
          topPts[j][0],
          topPts[j][1],
          z1 + 0.006
        );
      }
    }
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
 * Builds the 4-bit fused counter cabinet base (`z = 0 .. 0.92`) with:
 * - Dark recessed toe-kick (`0.00 .. 0.14`)
 * - Warm cream cabinet body with oak framing (`0.14 .. 0.80`)
 * - Overhanging honey-oak countertop (`0.80 .. 0.92`)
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
  const tkPad = 0.11;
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
  c.addBox(
    'cream_panel',
    tx + (hasW ? 0 : bodyPad),
    ty + (hasN ? 0 : bodyPad),
    0.14,
    tx + (hasE ? 1 : 1 - bodyPad),
    ty + (hasS ? 1 : 1 - bodyPad),
    0.80,
    {
      skipBottom: true,
      skipTop: true,
      skipN: hasN,
      skipE: hasE,
      skipS: hasS,
      skipW: hasW,
      inkVerts: true,
    }
  );

  // Oak corner stiles strictly on outer corners
  const stileW = 0.065;
  const corners: Array<[boolean, number, number]> = [
    [outerCornerNW, tx + bodyPad - 0.01, ty + bodyPad - 0.01],
    [outerCornerNE, tx + 1 - bodyPad - stileW + 0.01, ty + bodyPad - 0.01],
    [outerCornerSE, tx + 1 - bodyPad - stileW + 0.01, ty + 1 - bodyPad - stileW + 0.01],
    [outerCornerSW, tx + bodyPad - 0.01, ty + 1 - bodyPad - stileW + 0.01],
  ];
  for (const [show, sx, sy] of corners) {
    if (!show) continue;
    c.addBox('oak_dark', sx, sy, 0.14, sx + stileW, sy + stileW, 0.80, {
      skipBottom: true,
      skipTop: true,
    });
  }

  // Honey-oak overhanging countertop slab (fuses flush to 0..1 on connected edges!)
  const topPad = 0.04;
  c.addBox(
    'oak_dark',
    tx + (hasW ? 0 : topPad),
    ty + (hasN ? 0 : topPad),
    0.80,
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
  hasCoffee = true
): void {
  c.addCylinder('ceramic_white', cx, cy, baseZ, baseZ + 0.16, 0.065, 0.075, 8, {
    topMat: hasCoffee ? 'coffee_liquid' : 'ceramic_white',
    inkTop: true,
  });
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
    inkTop = true
  ) => {
    const [x0, y0, x1, y1] = rotateLocalBox(tx, ty, lx0, ly0, lx1, ly1, rot);
    c.addBox(mat, x0, y0, z0, x1, y1, z1, {
      topMat,
      skipBottom: true,
      inkTop,
      inkVerts: true,
    });
  };

  switch (prop.archetypeId) {
    case 'order_register': {
      addRotBox('espresso_metal', 0.22, 0.24, topZ, 0.78, 0.74, topZ + 0.12, 'espresso_metal');
      addRotBox('oak_dark', 0.28, 0.30, topZ + 0.12, 0.72, 0.56, topZ + 0.44, 'brass_accent');
      addRotBox('cream_panel', 0.33, 0.54, topZ + 0.18, 0.67, 0.60, topZ + 0.40, 'cream_panel', false);
      addRotBox('ceramic_white', 0.66, 0.26, topZ + 0.12, 0.76, 0.36, topZ + 0.28, 'ceramic_white', false);
      break;
    }

    case 'service_counter': {
      addRotBox('oak_dark', 0.16, 0.22, topZ, 0.84, 0.78, topZ + 0.04, 'cream_panel', true);
      const [bx, by] = rotateLocalPt(tx, ty, 0.76, 0.32, rot);
      c.addCylinder('brass_accent', bx, by, topZ + 0.04, topZ + 0.14, 0.07, 0.04, 8, {
        inkTop: false,
      });
      if (prop.state.readyCupTicketId) {
        const [cx, cy] = rotateLocalPt(tx, ty, 0.44, 0.48, rot);
        addCeramicCup3D(c, cx, cy, topZ + 0.04, true);
      }
      break;
    }

    case 'coffee_block': {
      addRotBox('prop_brass', 0.14, 0.18, topZ, 0.86, 0.68, topZ + 0.48, 'prop_brass');
      addRotBox('toe_kick', 0.18, 0.68, topZ, 0.82, 0.84, topZ + 0.08, 'espresso_metal', false);
      addRotBox('prop_copper', 0.26, 0.66, topZ + 0.28, 0.44, 0.78, topZ + 0.40, 'prop_copper', false);
      addRotBox('prop_copper', 0.56, 0.66, topZ + 0.28, 0.74, 0.78, topZ + 0.40, 'prop_copper', false);
      const [hx, hy] = rotateLocalPt(tx, ty, 0.5, 0.38, rot);
      const beanRatio =
        prop.state.maxBeans > 0
          ? Math.max(0.12, Math.min(1, prop.state.beanCount / prop.state.maxBeans))
          : 0.6;
      if (prop.state.beanCount > 0) {
        c.addCylinder('coffee_liquid', hx, hy, topZ + 0.48, topZ + 0.48 + 0.24 * beanRatio, 0.11, 0.15, 8);
      }
      c.addCylinder('prop_glass', hx, hy, topZ + 0.48, topZ + 0.76, 0.13, 0.17, 8, { inkTop: true });
      break;
    }

    case 'pour_over_bar': {
      addRotBox('espresso_metal', 0.20, 0.26, topZ, 0.28, 0.36, topZ + 0.42, 'espresso_metal', false);
      addRotBox('espresso_metal', 0.72, 0.26, topZ, 0.80, 0.36, topZ + 0.42, 'espresso_metal', false);
      addRotBox('oak_dark', 0.18, 0.24, topZ + 0.38, 0.82, 0.40, topZ + 0.46, 'oak_top', true);
      const [dx, dy] = rotateLocalPt(tx, ty, 0.42, 0.32, rot);
      c.addCylinder('prop_ceramic', dx, dy, topZ + 0.46, topZ + 0.62, 0.05, 0.12, 8, {
        topMat: 'coffee_liquid',
        inkTop: true,
      });
      c.addCylinder(
        prop.state.readyTeaTicketId ? 'coffee_liquid' : 'prop_glass',
        dx,
        dy,
        topZ,
        topZ + 0.28,
        0.11,
        0.08,
        8,
        { inkTop: true }
      );
      const [kx, ky] = rotateLocalPt(tx, ty, 0.70, 0.64, rot);
      c.addCylinder('prop_copper', kx, ky, topZ, topZ + 0.28, 0.12, 0.08, 8, { inkTop: true });
      break;
    }

    case 'pastry_display': {
      addRotBox('oak_dark', 0.12, 0.14, topZ, 0.88, 0.86, topZ + 0.06, 'cream_panel', true);
      const pastryCount = Math.min(4, Math.max(0, prop.state.pastryCount));
      const pastryPos: Array<[number, number]> = [
        [0.34, 0.36],
        [0.64, 0.36],
        [0.34, 0.64],
        [0.64, 0.64],
      ];
      for (let i = 0; i < pastryCount; i++) {
        const [px, py] = rotateLocalPt(tx, ty, pastryPos[i][0], pastryPos[i][1], rot);
        c.addCylinder('pastry_gold', px, py, topZ + 0.06, topZ + 0.22, 0.10, 0.07, 8, {
          inkTop: false,
        });
      }
      addRotBox('prop_glass', 0.14, 0.16, topZ + 0.06, 0.86, 0.84, topZ + 0.48, 'prop_glass', true);
      break;
    }

    case 'wash_sink': {
      addRotBox('espresso_metal', 0.14, 0.16, topZ - 0.01, 0.86, 0.84, topZ + 0.06, 'water_basin', true);
      addRotBox('brass_accent', 0.46, 0.16, topZ + 0.04, 0.54, 0.24, topZ + 0.46, 'brass_accent', false);
      addRotBox('brass_accent', 0.46, 0.16, topZ + 0.40, 0.54, 0.44, topZ + 0.47, 'brass_accent', true);
      const dirtyCount = Math.min(3, Math.max(0, prop.state.dirtyMugCount));
      for (let i = 0; i < dirtyCount; i++) {
        const [mx, my] = rotateLocalPt(tx, ty, 0.26 + i * 0.16, 0.72, rot);
        addCeramicCup3D(c, mx, my, topZ + 0.06, false);
      }
      break;
    }

    case 'work_counter':
    default: {
      if (isSelected) {
        addRotBox('cream_panel', 0.25, 0.25, topZ, 0.75, 0.75, topZ + 0.03, 'cream_panel', false);
      }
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
      const crateTop = isSelected ? 'highlight_amber' : 'oak_top';
      c.addBox('oak_dark', tx + 0.12, ty + 0.12, 0, tx + 0.88, ty + 0.88, 0.72, {
        topMat: 'coffee_liquid',
        skipBottom: true,
        inkTop: true,
        inkVerts: true,
      });
      for (const [bx, by] of [
        [tx + 0.10, ty + 0.10],
        [tx + 0.80, ty + 0.10],
        [tx + 0.80, ty + 0.80],
        [tx + 0.10, ty + 0.80],
      ]) {
        c.addBox(crateTop, bx, by, 0, bx + 0.10, by + 0.10, 0.76, {
          skipBottom: true,
          inkTop: false,
        });
      }
      c.addCylinder('coffee_liquid', tx + 0.5, ty + 0.5, 0.64, 0.88, 0.30, 0.16, 8, {
        inkTop: false,
      });
      break;
    }

    case 'keg': {
      c.addBox('oak_dark', tx + 0.16, ty + 0.24, 0, tx + 0.84, ty + 0.76, 0.16, {
        skipBottom: true,
      });
      c.addCylinder(
        isSelected ? 'highlight_amber' : 'oak_top',
        tx + 0.5,
        ty + 0.5,
        0.14,
        0.96,
        0.34,
        0.34,
        12,
        { topMat: 'oak_dark', inkTop: true }
      );
      c.addCylinder('espresso_metal', tx + 0.5, ty + 0.5, 0.28, 0.35, 0.355, 0.355, 12);
      c.addCylinder('espresso_metal', tx + 0.5, ty + 0.5, 0.74, 0.81, 0.355, 0.355, 12);
      const [tapX, tapY] = rotateLocalPt(tx, ty, 0.5, 0.66, rot);
      c.addCylinder('brass_accent', tapX, tapY, 0.96, 1.32, 0.06, 0.055, 8, { inkTop: true });
      const [spX, spY] = rotateLocalPt(tx, ty, 0.5, 0.78, rot);
      c.addCylinder('espresso_metal', spX, spY, 1.16, 1.24, 0.035, 0.035, 6);
      if (prop.state.readyColdBrewTicketId) {
        const [gx, gy] = rotateLocalPt(tx, ty, 0.5, 0.80, rot);
        addCeramicCup3D(c, gx, gy, 0.96, true);
      }
      break;
    }

    case 'break_nook': {
      const [sx0, sy0, sx1, sy1] = rotateLocalBox(tx, ty, 0.12, 0.24, 0.88, 0.80, rot);
      c.addBox('oak_dark', sx0, sy0, 0, sx1, sy1, 0.34, {
        topMat: isSelected ? 'highlight_amber' : 'sage_fabric',
        skipBottom: true,
        inkVerts: true,
      });
      c.addBox('sage_fabric', sx0 + 0.02, sy0 + 0.02, 0.34, sx1 - 0.02, sy1 - 0.02, 0.48, {
        skipBottom: true,
        inkTop: true,
      });
      const [bx0, by0, bx1, by1] = rotateLocalBox(tx, ty, 0.12, 0.16, 0.88, 0.34, rot);
      c.addBox('sage_fabric', bx0, by0, 0.44, bx1, by1, 0.96, {
        skipBottom: true,
        inkTop: true,
        inkVerts: true,
      });
      break;
    }

    case 'lounge_seat': {
      const [tabX, tabY] = rotateLocalPt(tx, ty, 0.5, 0.66, rot);
      c.addBox('oak_dark', tabX - 0.20, tabY - 0.06, 0, tabX + 0.20, tabY + 0.06, 0.08, {
        skipBottom: true,
      });
      c.addBox('oak_dark', tabX - 0.06, tabY - 0.20, 0, tabX + 0.06, tabY + 0.20, 0.08, {
        skipBottom: true,
      });
      c.addCylinder('oak_dark', tabX, tabY, 0.08, 0.76, 0.075, 0.065, 8);
      c.addCylinder(
        'oak_dark',
        tabX,
        tabY,
        0.76,
        0.85,
        0.34,
        0.34,
        12,
        { topMat: isSelected ? 'highlight_amber' : 'oak_top', inkTop: true }
      );

      const [chX, chY] = rotateLocalPt(tx, ty, 0.5, 0.24, rot);
      for (const [lx, ly] of [
        [0.34, 0.14],
        [0.66, 0.14],
        [0.34, 0.34],
        [0.66, 0.34],
      ]) {
        const [px, py] = rotateLocalPt(tx, ty, lx, ly, rot);
        c.addBox('oak_dark', px - 0.035, py - 0.035, 0, px + 0.035, py + 0.035, 0.42, {
          skipBottom: true,
        });
      }
      c.addCylinder('terracotta_felt', chX, chY, 0.40, 0.50, 0.21, 0.21, 10, { inkTop: true });
      const [rb0, rby0, rb1, rby1] = rotateLocalBox(tx, ty, 0.28, 0.08, 0.72, 0.18, rot);
      c.addBox('terracotta_felt', rb0, rby0, 0.48, rb1, rby1, 0.90, {
        topMat: 'oak_dark',
        skipBottom: true,
        inkTop: true,
        inkVerts: true,
      });

      const dirtyCount = Math.min(2, Math.max(0, prop.state.seatDirtyMugs));
      for (let i = 0; i < dirtyCount; i++) {
        const [mx, my] = rotateLocalPt(tx, ty, 0.42 + i * 0.16, 0.64, rot);
        addCeramicCup3D(c, mx, my, 0.85, false);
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
