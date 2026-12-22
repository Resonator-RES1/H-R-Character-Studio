/**
 * Hearth & Roast — Glasshouse & Conservatory Sub-Builder (`src/world/architecture/glasshouseBuilder.ts`)
 *
 * Emits:
 * - Full-height dark-sage (`#3C5042`) vertical curtain walls anchored to `0.35T` stone curbs
 * - Curved barrel vault glazing shells, structural ribs, ridge purlins, and exterior gable lunettes
 * - Smooth 45° hipped mitered corner skylight caps (`addWorldTri` + `addOrientedBeam3D`) at L/T junctions
 * - Glasshouse boundary vertex & seam index helpers
 */

import { COMPOSITE_METRICS, CompiledCompositeScene, Z4BarrelVaultRib } from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import type { CardinalDir } from '../dioramaSpatial/types';
import {
  GLASS_CURB_H,
  MeshBatchCollector,
  VISUAL_WALL_HALF_T,
  junctionVertexKey,
} from './meshCollector';

export interface GlasshouseBoundaryIndex {
  vertexKeys: Set<string>;
  isEdgeOnGlassSeam: (
    orientation: 'H' | 'V',
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => boolean;
}

/** Tracks glasshouse perimeter vertices and seams so abutting oak frames yield cleanly to dark-sage mullions */
export function buildGlasshouseBoundaryIndex(
  barrelVaults: readonly Z4BarrelVaultRib[]
): GlasshouseBoundaryIndex {
  const vertexKeys = new Set<string>();
  for (let i = 0; i < barrelVaults.length; i++) {
    const v = barrelVaults[i];
    const x0 = Math.round(v.clipMinX);
    const x1 = Math.round(v.clipMaxX);
    const y0 = Math.round(v.clipMinY);
    const y1 = Math.round(v.clipMaxY);
    for (let x = x0; x <= x1; x++) {
      vertexKeys.add(junctionVertexKey(x, v.clipMinY));
      vertexKeys.add(junctionVertexKey(x, v.clipMaxY));
    }
    for (let y = y0; y <= y1; y++) {
      vertexKeys.add(junctionVertexKey(v.clipMinX, y));
      vertexKeys.add(junctionVertexKey(v.clipMaxX, y));
    }
  }

  const isEdgeOnGlassSeam = (
    orientation: 'H' | 'V',
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): boolean => {
    const lineCoord = orientation === 'H' ? y1 : x1;
    const s0 = orientation === 'H' ? Math.min(x1, x2) : Math.min(y1, y2);
    const s1 = orientation === 'H' ? Math.max(x1, x2) : Math.max(y1, y2);
    for (let i = 0; i < barrelVaults.length; i++) {
      const v = barrelVaults[i];
      if (orientation === 'H') {
        const onLine =
          Math.abs(lineCoord - v.clipMinY) < 0.25 || Math.abs(lineCoord - v.clipMaxY) < 0.25;
        if (onLine && Math.min(s1, v.clipMaxX) - Math.max(s0, v.clipMinX) > 0.25) return true;
      } else {
        const onLine =
          Math.abs(lineCoord - v.clipMinX) < 0.25 || Math.abs(lineCoord - v.clipMaxX) < 0.25;
        if (onLine && Math.min(s1, v.clipMaxY) - Math.max(s0, v.clipMinY) > 0.25) return true;
      }
    }
    return false;
  };

  return { vertexKeys, isEdgeOnGlassSeam };
}

export function buildGlasshouseCurtainWall3D(
  collector: MeshBatchCollector,
  orientation: 'H' | 'V',
  lineCoord: number,
  s0: number,
  s1: number,
  eaveZ: number,
  glassSlot: MaterialSlotId,
  frameSlot: MaterialSlotId,
  doorGap?: { s0: number; s1: number } | null
): void {
  const minS = Math.min(s0, s1);
  const maxS = Math.max(s0, s1);
  const totalSpan = maxS - minS;
  if (totalSpan < 0.4) return;

  const isH = orientation === 'H';
  const curbHalf = 0.145;
  const sillTopZ = GLASS_CURB_H + 0.065;
  const mulHalf = 0.042;
  const transomZ = Math.min(eaveZ - 0.72, 2.75);

  const addRunBox = (
    slot: MaterialSlotId,
    a: number,
    b: number,
    pHalf: number,
    zA: number,
    zB: number,
    inkTop = false
  ) => {
    if (b - a < 0.02) return;
    if (isH) {
      collector.addWorldBox(slot, a, lineCoord - pHalf, zA, b, lineCoord + pHalf, zB, {
        skipBottom: zA <= 0.01,
        inkTop,
      });
    } else {
      collector.addWorldBox(slot, lineCoord - pHalf, a, zA, lineCoord + pHalf, b, zB, {
        skipBottom: zA <= 0.01,
        inkTop,
      });
    }
  };

  const spans: Array<[number, number]> =
    doorGap && doorGap.s1 > minS + 0.2 && doorGap.s0 < maxS - 0.2
      ? [
          [minS, Math.max(minS, doorGap.s0)],
          [Math.min(maxS, doorGap.s1), maxS],
        ]
      : [[minS, maxS]];

  for (const [a, b] of spans) {
    const span = b - a;
    if (span < 0.2) continue;

    addRunBox('cut_stone', a, b, curbHalf, 0, GLASS_CURB_H, true);
    addRunBox(frameSlot, a, b, mulHalf * 1.4, GLASS_CURB_H, sillTopZ, false);
    addRunBox(frameSlot, a, b, mulHalf * 1.35, eaveZ - 0.08, eaveZ + 0.04, true);
    addRunBox(frameSlot, a, b, mulHalf * 0.95, transomZ - 0.032, transomZ + 0.032, false);

    const bayCount = Math.max(1, Math.round(span / 1.45));
    const bayW = span / bayCount;
    for (let k = 0; k <= bayCount; k++) {
      const ms = a + k * bayW;
      const mHalf = k === 0 || k === bayCount ? mulHalf * 1.45 : mulHalf;
      addRunBox(frameSlot, ms - mHalf, ms + mHalf, mHalf, GLASS_CURB_H, eaveZ, false);
      if (isH) {
        collector.addInkSegment(ms, lineCoord + mHalf + 0.01, GLASS_CURB_H, ms, lineCoord + mHalf + 0.01, eaveZ);
        collector.addInkSegment(ms, lineCoord - mHalf - 0.01, GLASS_CURB_H, ms, lineCoord - mHalf - 0.01, eaveZ);
      } else {
        collector.addInkSegment(lineCoord + mHalf + 0.01, ms, GLASS_CURB_H, lineCoord + mHalf + 0.01, ms, eaveZ);
        collector.addInkSegment(lineCoord - mHalf - 0.01, ms, GLASS_CURB_H, lineCoord - mHalf - 0.01, ms, eaveZ);
      }
    }

    const archH = Math.min(0.46, bayW * 0.34);
    const archBaseZ = eaveZ - 0.08 - archH;
    for (let k = 0; k < bayCount; k++) {
      const b0 = a + k * bayW + mulHalf;
      const b1 = a + (k + 1) * bayW - mulHalf;
      const bMid = (b0 + b1) * 0.5;
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const sA = b0 + (b1 - b0) * t0;
        const sB = b0 + (b1 - b0) * t1;
        const zA = archBaseZ + Math.sin(Math.PI * t0) * archH;
        const zB = archBaseZ + Math.sin(Math.PI * t1) * archH;
        if (isH) {
          collector.addInkSegment(sA, lineCoord + 0.03, zA, sB, lineCoord + 0.03, zB);
          collector.addInkSegment(sA, lineCoord - 0.03, zA, sB, lineCoord - 0.03, zB);
        } else {
          collector.addInkSegment(lineCoord + 0.03, sA, zA, lineCoord + 0.03, sB, zB);
          collector.addInkSegment(lineCoord - 0.03, sA, zA, lineCoord - 0.03, sB, zB);
        }
      }
      if (isH) {
        collector.addInkSegment(bMid, lineCoord + 0.025, transomZ, bMid, lineCoord + 0.025, eaveZ - 0.08);
      } else {
        collector.addInkSegment(lineCoord + 0.025, bMid, transomZ, lineCoord + 0.025, bMid, eaveZ - 0.08);
      }
    }

    const nOut: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
    if (isH) {
      collector.addWorldQuad(
        glassSlot,
        [a + 0.02, lineCoord, sillTopZ],
        [b - 0.02, lineCoord, sillTopZ],
        [b - 0.02, lineCoord, eaveZ - 0.06],
        [a + 0.02, lineCoord, eaveZ - 0.06],
        nOut
      );
    } else {
      collector.addWorldQuad(
        glassSlot,
        [lineCoord, a + 0.02, sillTopZ],
        [lineCoord, b - 0.02, sillTopZ],
        [lineCoord, b - 0.02, eaveZ - 0.06],
        [lineCoord, a + 0.02, eaveZ - 0.06],
        nOut
      );
    }
  }

  if (doorGap && doorGap.s1 > minS + 0.2 && doorGap.s0 < maxS - 0.2) {
    const dA = Math.max(minS, doorGap.s0);
    const dB = Math.min(maxS, doorGap.s1);
    addRunBox(frameSlot, dA, dB, mulHalf * 1.35, eaveZ - 0.08, eaveZ + 0.04, true);
    addRunBox(frameSlot, dA, dB, mulHalf * 1.15, transomZ - 0.04, transomZ + 0.04, false);
    const nOut: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
    if (isH) {
      collector.addWorldQuad(
        glassSlot,
        [dA, lineCoord, transomZ + 0.04],
        [dB, lineCoord, transomZ + 0.04],
        [dB, lineCoord, eaveZ - 0.08],
        [dA, lineCoord, eaveZ - 0.08],
        nOut
      );
    } else {
      collector.addWorldQuad(
        glassSlot,
        [lineCoord, dA, transomZ + 0.04],
        [lineCoord, dB, transomZ + 0.04],
        [lineCoord, dB, eaveZ - 0.08],
        [lineCoord, dA, eaveZ - 0.08],
        nOut
      );
    }
  }
}

/**
 * Emits a smooth 45° hipped/mitered skylight corner cap over `[minX..maxX] x [minY..maxY]`
 * where perpendicular glasshouse barrel vaults meet at an L-corner or T-junction.
 */
export function buildMiteredGlassCornerCap3D(
  collector: MeshBatchCollector,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  eaveZ: number,
  apexZ: number,
  glassSlot: MaterialSlotId,
  frameSlot: MaterialSlotId
): void {
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const apex: [number, number, number] = [cx, cy, apexZ];
  const corners: Array<[number, number]> = [
    [minX, minY],
    [maxX, minY],
    [maxX, maxY],
    [minX, maxY],
  ];

  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const edgeMidX = (a[0] + b[0]) * 0.5 - cx;
    const edgeMidY = (a[1] + b[1]) * 0.5 - cy;
    const nLen = Math.hypot(edgeMidX, edgeMidY) || 1;
    const rise = Math.max(0.2, apexZ - eaveZ);
    const outNormal3D: [number, number, number] = [
      (edgeMidX / nLen) * 0.55,
      0.83,
      (edgeMidY / nLen) * 0.55,
    ];
    const dLen = Math.hypot(outNormal3D[0], outNormal3D[1], outNormal3D[2]) || 1;
    collector.addWorldTri(
      glassSlot,
      [a[0], a[1], eaveZ],
      [b[0], b[1], eaveZ],
      apex,
      [outNormal3D[0] / dLen, outNormal3D[1] / dLen, outNormal3D[2] / dLen]
    );

    collector.addOrientedBeam3D(
      frameSlot,
      [a[0], a[1], eaveZ + 0.01],
      [b[0], b[1], eaveZ + 0.01],
      0.042,
      0.04
    );

    const midZ = eaveZ + rise * 0.5;
    const ma: [number, number, number] = [a[0] + (cx - a[0]) * 0.5, a[1] + (cy - a[1]) * 0.5, midZ];
    const mb: [number, number, number] = [b[0] + (cx - b[0]) * 0.5, b[1] + (cy - b[1]) * 0.5, midZ];
    collector.addOrientedBeam3D(frameSlot, ma, mb, 0.028, 0.026);
    collector.addInkSegment(ma[0], ma[1], midZ + 0.028, mb[0], mb[1], midZ + 0.028);

    const baseMid: [number, number, number] = [a[0] + ex * 0.5, a[1] + ey * 0.5, eaveZ + 0.01];
    collector.addOrientedBeam3D(frameSlot, baseMid, apex, 0.024, 0.024);
  }

  for (const [kx, ky] of corners) {
    collector.addOrientedBeam3D(frameSlot, [kx, ky, eaveZ + 0.01], apex, 0.044, 0.048);
    collector.addInkSegment(kx, ky, eaveZ + 0.06, cx, cy, apexZ + 0.056);
  }

  collector.addWorldBox(
    frameSlot,
    cx - 0.065,
    cy - 0.065,
    apexZ - 0.02,
    cx + 0.065,
    cy + 0.065,
    apexZ + 0.085,
    { inkTop: true }
  );
}

export function buildBarrelVault3D(
  collector: MeshBatchCollector,
  vault: Z4BarrelVaultRib,
  trimBox?: { minX: number; maxX: number; minY: number; maxY: number },
  skipGables?: Partial<Record<CardinalDir, boolean>>
): void {
  const minX = trimBox ? trimBox.minX : vault.clipMinX;
  const maxX = trimBox ? trimBox.maxX : vault.clipMaxX;
  const minY = trimBox ? trimBox.minY : vault.clipMinY;
  const maxY = trimBox ? trimBox.maxY : vault.clipMaxY;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  if (spanX < 0.5 || spanY < 0.5) return;

  const archAlongX = vault.archAxis === 'X';
  const runStart = archAlongX ? minY : minX;
  const runEnd = archAlongX ? maxY : maxX;
  const archStart = archAlongX ? minX : minY;
  const archEnd = archAlongX ? maxX : maxY;
  const runLen = runEnd - runStart;
  const archSpan = archEnd - archStart;
  const rise = Math.max(0.25, vault.apexZ - vault.eaveZ);

  const curveSteps = 8;
  const pt = (archCoord: number, runCoord: number, z: number): [number, number, number] =>
    archAlongX ? [archCoord, runCoord, z] : [runCoord, archCoord, z];

  const glassUvScale = 0.48;
  let arcAcc = 0;
  for (let i = 0; i < curveSteps; i++) {
    const t0 = i / curveSteps;
    const t1 = (i + 1) / curveSteps;
    const a0 = archStart + archSpan * t0;
    const a1 = archStart + archSpan * t1;
    const z0 = vault.eaveZ + Math.sin(Math.PI * t0) * rise;
    const z1 = vault.eaveZ + Math.sin(Math.PI * t1) * rise;
    const segArc = Math.hypot(a1 - a0, z1 - z0);
    const v0 = arcAcc * glassUvScale;
    const v1 = (arcAcc + segArc) * glassUvScale;
    arcAcc += segArc;
    const u0 = runStart * glassUvScale;
    const u1 = runEnd * glassUvScale;

    collector.addWorldQuad(
      vault.glassSlot,
      pt(a0, runStart, z0),
      pt(a0, runEnd, z0),
      pt(a1, runEnd, z1),
      pt(a1, runStart, z1),
      [0, 1, 0],
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ]
    );
  }

  const closeGableEnd = (runCoord: number, isStartSide: boolean) => {
    const sideDir: CardinalDir = archAlongX ? (isStartSide ? 'N' : 'S') : isStartSide ? 'W' : 'E';
    if (
      vault.bulkheadSides[sideDir] ||
      vault.mergedSides[sideDir] ||
      vault.glassPortalSides[sideDir] ||
      skipGables?.[sideDir]
    ) {
      return;
    }
    const nOut: [number, number, number] = archAlongX
      ? [0, 0, isStartSide ? -1 : 1]
      : [isStartSide ? -1 : 1, 0, 0];
    for (let i = 0; i < curveSteps; i++) {
      const t0 = i / curveSteps;
      const t1 = (i + 1) / curveSteps;
      const a0 = archStart + archSpan * t0;
      const a1 = archStart + archSpan * t1;
      const z0 = vault.eaveZ + Math.sin(Math.PI * t0) * rise;
      const z1 = vault.eaveZ + Math.sin(Math.PI * t1) * rise;
      collector.addWorldQuad(
        vault.glassSlot,
        pt(a0, runCoord, vault.eaveZ),
        pt(a1, runCoord, vault.eaveZ),
        pt(a1, runCoord, z1),
        pt(a0, runCoord, z0),
        nOut
      );
      if (i > 0 && i % 2 === 0) {
        const pBot = pt(a0, runCoord, vault.eaveZ);
        const pTop = pt(a0, runCoord, z0);
        collector.addInkSegment(pBot[0], pBot[1], pBot[2], pTop[0], pTop[1], pTop[2]);
      }
    }
  };
  closeGableEnd(runStart, true);
  closeGableEnd(runEnd, false);

  const ribCount = Math.max(2, Math.round(runLen / 2.2) + 1);
  const ribHalfW = 0.048;
  const ribThicknessZ = 0.085;
  for (let r = 0; r < ribCount; r++) {
    const rf = ribCount === 1 ? 0.5 : r / (ribCount - 1);
    const runPos = runStart + rf * runLen;
    const r0 = Math.max(runStart, runPos - ribHalfW);
    const r1 = Math.min(runEnd, runPos + ribHalfW);

    for (let i = 0; i < curveSteps; i++) {
      const t0 = i / curveSteps;
      const t1 = (i + 1) / curveSteps;
      const a0 = archStart + archSpan * t0;
      const a1 = archStart + archSpan * t1;
      const z0 = vault.eaveZ + Math.sin(Math.PI * t0) * rise;
      const z1 = vault.eaveZ + Math.sin(Math.PI * t1) * rise;

      collector.addWallPrismSlice(
        vault.frameSlot,
        vault.frameSlot,
        archAlongX ? 'H' : 'V',
        (r0 + r1) * 0.5,
        Math.max(0.028, (r1 - r0) * 0.5),
        a0,
        a1,
        z0 - ribThicknessZ * 0.4,
        z1 - ribThicknessZ * 0.4,
        z0 + ribThicknessZ * 0.6,
        z1 + ribThicknessZ * 0.6,
        i === 0,
        i === curveSteps - 1,
        true,
        true
      );
    }
  }

  const ridgeS = (archStart + archEnd) * 0.5;
  const purlinHalf = 0.046;
  const addRail = (archPos: number, zCenter: number, inkTop = false) => {
    if (archAlongX) {
      collector.addWorldBox(
        vault.frameSlot,
        archPos - purlinHalf,
        runStart,
        zCenter - 0.042,
        archPos + purlinHalf,
        runEnd,
        zCenter + 0.052,
        { inkTop }
      );
    } else {
      collector.addWorldBox(
        vault.frameSlot,
        runStart,
        archPos - purlinHalf,
        zCenter - 0.042,
        runEnd,
        archPos + purlinHalf,
        zCenter + 0.052,
        { inkTop }
      );
    }
  };
  addRail(ridgeS, vault.apexZ + 0.02, true);
  addRail(archStart + archSpan * 0.25, vault.eaveZ + Math.sin(Math.PI * 0.25) * rise, false);
  addRail(archStart + archSpan * 0.75, vault.eaveZ + Math.sin(Math.PI * 0.75) * rise, false);
  addRail(archStart + 0.04, vault.eaveZ, false);
  addRail(archEnd - 0.04, vault.eaveZ, false);

  // Ornamental Victorian conservatory ridge cresting finials
  const crestSpan = Math.max(0.2, runEnd - runStart);
  const crestCount = Math.max(2, Math.round(crestSpan / 0.85));
  const crestBaseZ = vault.apexZ + 0.068;
  for (let c = 0; c <= crestCount; c++) {
    const pos = runStart + (crestSpan * c) / crestCount;
    const isEnd = c === 0 || c === crestCount;
    const fH = isEnd ? 0.24 : 0.14;
    const fHalf = isEnd ? 0.036 : 0.024;
    if (archAlongX) {
      collector.addWorldBox(
        vault.frameSlot,
        ridgeS - fHalf,
        pos - fHalf,
        crestBaseZ,
        ridgeS + fHalf,
        pos + fHalf,
        crestBaseZ + fH,
        { inkTop: isEnd }
      );
    } else {
      collector.addWorldBox(
        vault.frameSlot,
        pos - fHalf,
        ridgeS - fHalf,
        crestBaseZ,
        pos + fHalf,
        ridgeS + fHalf,
        crestBaseZ + fH,
        { inkTop: isEnd }
      );
    }
  }
}

/**
 * Component #15 — Roof-to-Wall Vault Bulkheads.
 * Emits solid 0.45T masonry arched gable bulkheads (capped with 0.54T curved coping)
 * wherever a Glasshouse barrel vault meets a solid masonry room wall, plus flush eave
 * flashing ledgers along eave-parallel masonry interfaces.
 */
export function buildVaultBulkheads3D(
  collector: MeshBatchCollector,
  vault: Z4BarrelVaultRib,
  trimBox?: { minX: number; maxX: number; minY: number; maxY: number }
): void {
  const minX = trimBox ? trimBox.minX : vault.clipMinX;
  const maxX = trimBox ? trimBox.maxX : vault.clipMaxX;
  const minY = trimBox ? trimBox.minY : vault.clipMinY;
  const maxY = trimBox ? trimBox.maxY : vault.clipMaxY;
  if (maxX - minX < 0.4 || maxY - minY < 0.4) return;

  const archAlongX = vault.archAxis === 'X';
  const archStart = archAlongX ? minX : minY;
  const archEnd = archAlongX ? maxX : maxY;
  const runStart = archAlongX ? minY : minX;
  const runEnd = archAlongX ? maxY : maxX;
  const archSpan = archEnd - archStart;
  const rise = Math.max(0.25, vault.apexZ - vault.eaveZ);
  const halfT = VISUAL_WALL_HALF_T; // 0.225T (0.45T wall thickness)
  const copingHalfT = COMPOSITE_METRICS.eaveHeaderHalfWidth; // 0.270T (0.54T coping)
  const curveSteps = 14;

  const emitGableBulkhead = (centerLineCoord: number) => {
    const orient: 'H' | 'V' = archAlongX ? 'H' : 'V';
    for (let i = 0; i < curveSteps; i++) {
      const t0 = i / curveSteps;
      const t1 = (i + 1) / curveSteps;
      const a0 = archStart + archSpan * t0;
      const a1 = archStart + archSpan * t1;
      const z0 = vault.eaveZ + Math.sin(Math.PI * t0) * rise;
      const z1 = vault.eaveZ + Math.sin(Math.PI * t1) * rise;

      // Solid 0.45T masonry bulkhead core rising from eaveZ (4.00T) to vault soffit
      collector.addWallPrismSlice(
        'butter_cream_plaster',
        'plaster_cap',
        orient,
        centerLineCoord,
        halfT,
        a0,
        a1,
        vault.eaveZ,
        vault.eaveZ,
        z0,
        z1,
        i === 0,
        i === curveSteps - 1,
        false,
        false
      );

      // Stepped 0.54T curved coping cap crowning the arched bulkhead
      collector.addWallPrismSlice(
        'plaster_cap',
        'plaster_cap',
        orient,
        centerLineCoord,
        copingHalfT,
        a0,
        a1,
        Math.max(vault.eaveZ, z0 - 0.08),
        Math.max(vault.eaveZ, z1 - 0.08),
        z0 + 0.06,
        z1 + 0.06,
        i === 0,
        i === curveSteps - 1,
        true,
        true
      );
    }
  };

  const emitEaveLedger = (lineCoord: number) => {
    const zBot = vault.eaveZ - 0.04;
    const zTop = vault.eaveZ + 0.14;
    if (archAlongX) {
      // Eave runs along Y (vertical line at x = lineCoord)
      collector.addWorldBox(
        'plaster_cap',
        lineCoord - copingHalfT,
        runStart,
        zBot,
        lineCoord + copingHalfT,
        runEnd,
        zTop,
        { inkTop: true }
      );
    } else {
      // Eave runs along X (horizontal line at y = lineCoord)
      collector.addWorldBox(
        'plaster_cap',
        runStart,
        lineCoord - copingHalfT,
        zBot,
        runEnd,
        lineCoord + copingHalfT,
        zTop,
        { inkTop: true }
      );
    }
  };

  if (archAlongX) {
    if (vault.bulkheadSides.N) emitGableBulkhead(minY);
    if (vault.bulkheadSides.S) emitGableBulkhead(maxY);
    if (vault.bulkheadSides.W) emitEaveLedger(minX);
    if (vault.bulkheadSides.E) emitEaveLedger(maxX);
  } else {
    if (vault.bulkheadSides.W) emitGableBulkhead(minX);
    if (vault.bulkheadSides.E) emitGableBulkhead(maxX);
    if (vault.bulkheadSides.N) emitEaveLedger(minY);
    if (vault.bulkheadSides.S) emitEaveLedger(maxY);
  }
}

export function buildBarrelVaults3D(
  collector: MeshBatchCollector,
  vaults: readonly Z4BarrelVaultRib[],
  scene: CompiledCompositeScene
): void {
  if (vaults.length === 0) return;

  const trimmedBoxes = vaults.map((v) => ({
    minX: v.clipMinX,
    maxX: v.clipMaxX,
    minY: v.clipMinY,
    maxY: v.clipMaxY,
    replacedByMiter: false,
  }));
  const miterCaps: Array<{
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    eaveZ: number;
    apexZ: number;
    glassSlot: MaterialSlotId;
    frameSlot: MaterialSlotId;
  }> = [];

  for (let i = 0; i < vaults.length; i++) {
    const a = vaults[i];
    const boxA = trimmedBoxes[i];
    if (boxA.replacedByMiter) continue;

    const hasMergedX = a.mergedSides.W || a.mergedSides.E;
    const hasMergedY = a.mergedSides.N || a.mergedSides.S;
    if (hasMergedX && hasMergedY) {
      boxA.replacedByMiter = true;
      miterCaps.push({
        minX: a.clipMinX,
        maxX: a.clipMaxX,
        minY: a.clipMinY,
        maxY: a.clipMaxY,
        eaveZ: a.eaveZ,
        apexZ: a.apexZ,
        glassSlot: a.glassSlot,
        frameSlot: a.frameSlot,
      });
      continue;
    }

    for (let j = i + 1; j < vaults.length; j++) {
      const b = vaults[j];
      const boxB = trimmedBoxes[j];
      if (boxB.replacedByMiter || a.archAxis === b.archAxis) continue;

      const ox0 = Math.max(boxA.minX, boxB.minX);
      const ox1 = Math.min(boxA.maxX, boxB.maxX);
      const oy0 = Math.max(boxA.minY, boxB.minY);
      const oy1 = Math.min(boxA.maxY, boxB.maxY);

      if (ox1 - ox0 > 0.4 && oy1 - oy0 > 0.4) {
        if (a.archAxis === 'X') {
          if (Math.abs(oy0 - boxA.minY) < 0.2) boxA.minY = oy1;
          else if (Math.abs(oy1 - boxA.maxY) < 0.2) boxA.maxY = oy0;
        } else {
          if (Math.abs(ox0 - boxA.minX) < 0.2) boxA.minX = ox1;
          else if (Math.abs(ox1 - boxA.maxX) < 0.2) boxA.maxX = ox0;
        }
        if (b.archAxis === 'X') {
          if (Math.abs(oy0 - boxB.minY) < 0.2) boxB.minY = oy1;
          else if (Math.abs(oy1 - boxB.maxY) < 0.2) boxB.maxY = oy0;
        } else {
          if (Math.abs(ox0 - boxB.minX) < 0.2) boxB.minX = ox1;
          else if (Math.abs(ox1 - boxB.maxX) < 0.2) boxB.maxX = ox0;
        }
        miterCaps.push({
          minX: ox0,
          maxX: ox1,
          minY: oy0,
          maxY: oy1,
          eaveZ: Math.min(a.eaveZ, b.eaveZ),
          apexZ: Math.max(a.apexZ, b.apexZ),
          glassSlot: a.glassSlot,
          frameSlot: a.frameSlot,
        });
      } else if (a.lotId === b.lotId) {
        const nsBay = a.archAxis === 'X' ? boxA : boxB;
        const ewBay = a.archAxis === 'Y' ? boxA : boxB;
        const touchY =
          Math.abs(nsBay.maxY - ewBay.minY) < 0.25 || Math.abs(ewBay.maxY - nsBay.minY) < 0.25;
        const xSpanOverlap0 = Math.max(nsBay.minX, ewBay.minX);
        const xSpanOverlap1 = Math.min(nsBay.maxX, ewBay.maxX);
        if (touchY && xSpanOverlap1 - xSpanOverlap0 > 0.8) {
          const capX0 = xSpanOverlap0;
          const capX1 = xSpanOverlap1;
          const capY0 = ewBay.minY;
          const capY1 = ewBay.maxY;
          if (Math.abs(capX1 - ewBay.maxX) < 0.25 && capX0 - ewBay.minX > 0.5) {
            ewBay.maxX = capX0;
            miterCaps.push({
              minX: capX0,
              maxX: capX1,
              minY: capY0,
              maxY: capY1,
              eaveZ: Math.min(a.eaveZ, b.eaveZ),
              apexZ: Math.max(a.apexZ, b.apexZ),
              glassSlot: a.glassSlot,
              frameSlot: a.frameSlot,
            });
          } else if (Math.abs(capX0 - ewBay.minX) < 0.25 && ewBay.maxX - capX1 > 0.5) {
            ewBay.minX = capX1;
            miterCaps.push({
              minX: capX0,
              maxX: capX1,
              minY: capY0,
              maxY: capY1,
              eaveZ: Math.min(a.eaveZ, b.eaveZ),
              apexZ: Math.max(a.apexZ, b.apexZ),
              glassSlot: a.glassSlot,
              frameSlot: a.frameSlot,
            });
          }
        } else {
          const touchX =
            Math.abs(ewBay.maxX - nsBay.minX) < 0.25 || Math.abs(nsBay.maxX - ewBay.minX) < 0.25;
          const ySpanOverlap0 = Math.max(nsBay.minY, ewBay.minY);
          const ySpanOverlap1 = Math.min(nsBay.maxY, ewBay.maxY);
          if (touchX && ySpanOverlap1 - ySpanOverlap0 > 0.8) {
            const capX0 = nsBay.minX;
            const capX1 = nsBay.maxX;
            const capY0 = ySpanOverlap0;
            const capY1 = ySpanOverlap1;
            if (Math.abs(capY1 - nsBay.maxY) < 0.25 && capY0 - nsBay.minY > 0.5) {
              nsBay.maxY = capY0;
              miterCaps.push({
                minX: capX0,
                maxX: capX1,
                minY: capY0,
                maxY: capY1,
                eaveZ: Math.min(a.eaveZ, b.eaveZ),
                apexZ: Math.max(a.apexZ, b.apexZ),
                glassSlot: a.glassSlot,
                frameSlot: a.frameSlot,
              });
            } else if (Math.abs(capY0 - nsBay.minY) < 0.25 && nsBay.maxY - capY1 > 0.5) {
              nsBay.minY = capY1;
              miterCaps.push({
                minX: capX0,
                maxX: capX1,
                minY: capY0,
                maxY: capY1,
                eaveZ: Math.min(a.eaveZ, b.eaveZ),
                apexZ: Math.max(a.apexZ, b.apexZ),
                glassSlot: a.glassSlot,
                frameSlot: a.frameSlot,
              });
            }
          }
        }
      }
    }
  }

  const findDoorGap = (
    orientation: 'H' | 'V',
    lineCoord: number
  ): { s0: number; s1: number } | null => {
    const steps = scene.z0.entranceSteps;
    if (steps && steps.orientation === orientation) {
      const sLine = orientation === 'H' ? steps.y1 : steps.x1;
      if (Math.abs(sLine - lineCoord) < 0.35) {
        return {
          s0: orientation === 'H' ? Math.min(steps.x1, steps.x2) : Math.min(steps.y1, steps.y2),
          s1: orientation === 'H' ? Math.max(steps.x1, steps.x2) : Math.max(steps.y1, steps.y2),
        };
      }
    }
    return null;
  };

  const subtractGlassIntervals = (
    orientation: 'H' | 'V',
    lineCoord: number,
    s0: number,
    s1: number,
    selfIdx: number
  ): Array<[number, number]> => {
    let spans: Array<[number, number]> = [[s0, s1]];
    const subtract = (c0: number, c1: number) => {
      const next: Array<[number, number]> = [];
      for (const [a0, a1] of spans) {
        if (c1 <= a0 + 0.05 || c0 >= a1 - 0.05) {
          next.push([a0, a1]);
        } else {
          if (c0 > a0 + 0.05) next.push([a0, Math.min(a1, c0)]);
          if (c1 < a1 - 0.05) next.push([Math.max(a0, c1), a1]);
        }
      }
      spans = next;
    };
    for (let k = 0; k < vaults.length; k++) {
      if (k === selfIdx) continue;
      const ov = vaults[k];
      if (orientation === 'H') {
        if (Math.abs(ov.clipMinY - lineCoord) < 0.15 || Math.abs(ov.clipMaxY - lineCoord) < 0.15) {
          subtract(ov.clipMinX, ov.clipMaxX);
        }
      } else {
        if (Math.abs(ov.clipMinX - lineCoord) < 0.15 || Math.abs(ov.clipMaxX - lineCoord) < 0.15) {
          subtract(ov.clipMinY, ov.clipMaxY);
        }
      }
    }
    for (let w = 0; w < scene.z2.walls.length; w++) {
      const wall = scene.z2.walls[w];
      if (wall.orientation !== orientation || wall.kind !== 'divider') continue;
      const wLine = orientation === 'H' ? wall.y1 : wall.x1;
      if (Math.abs(wLine - lineCoord) < 0.25) {
        subtract(
          orientation === 'H' ? Math.min(wall.x1, wall.x2) : Math.min(wall.y1, wall.y2),
          orientation === 'H' ? Math.max(wall.x1, wall.x2) : Math.max(wall.y1, wall.y2)
        );
      }
    }
    return spans.filter(([a0, a1]) => a1 - a0 > 0.25);
  };

  for (let i = 0; i < vaults.length; i++) {
    const v = vaults[i];
    if (!v.bulkheadSides.N && !v.mergedSides.N && !v.glassPortalSides.N) {
      for (const [s0, s1] of subtractGlassIntervals('H', v.clipMinY, v.clipMinX, v.clipMaxX, i)) {
        buildGlasshouseCurtainWall3D(
          collector,
          'H',
          v.clipMinY,
          s0,
          s1,
          v.eaveZ,
          v.glassSlot,
          v.frameSlot,
          findDoorGap('H', v.clipMinY)
        );
      }
    }
    if (!v.bulkheadSides.S && !v.mergedSides.S && !v.glassPortalSides.S) {
      for (const [s0, s1] of subtractGlassIntervals('H', v.clipMaxY, v.clipMinX, v.clipMaxX, i)) {
        buildGlasshouseCurtainWall3D(
          collector,
          'H',
          v.clipMaxY,
          s0,
          s1,
          v.eaveZ,
          v.glassSlot,
          v.frameSlot,
          findDoorGap('H', v.clipMaxY)
        );
      }
    }
    if (!v.bulkheadSides.W && !v.mergedSides.W && !v.glassPortalSides.W) {
      for (const [s0, s1] of subtractGlassIntervals('V', v.clipMinX, v.clipMinY, v.clipMaxY, i)) {
        buildGlasshouseCurtainWall3D(
          collector,
          'V',
          v.clipMinX,
          s0,
          s1,
          v.eaveZ,
          v.glassSlot,
          v.frameSlot,
          findDoorGap('V', v.clipMinX)
        );
      }
    }
    if (!v.bulkheadSides.E && !v.mergedSides.E && !v.glassPortalSides.E) {
      for (const [s0, s1] of subtractGlassIntervals('V', v.clipMaxX, v.clipMinY, v.clipMaxY, i)) {
        buildGlasshouseCurtainWall3D(
          collector,
          'V',
          v.clipMaxX,
          s0,
          s1,
          v.eaveZ,
          v.glassSlot,
          v.frameSlot,
          findDoorGap('V', v.clipMaxX)
        );
      }
    }
  }

  for (let i = 0; i < vaults.length; i++) {
    if (trimmedBoxes[i].replacedByMiter) continue;
    const tb = trimmedBoxes[i];
    const skipGables: Partial<Record<CardinalDir, boolean>> = {};
    for (const cap of miterCaps) {
      if (Math.abs(tb.maxY - cap.minY) < 0.25 && Math.min(tb.maxX, cap.maxX) - Math.max(tb.minX, cap.minX) > 0.5) {
        skipGables.S = true;
      }
      if (Math.abs(tb.minY - cap.maxY) < 0.25 && Math.min(tb.maxX, cap.maxX) - Math.max(tb.minX, cap.minX) > 0.5) {
        skipGables.N = true;
      }
      if (Math.abs(tb.maxX - cap.minX) < 0.25 && Math.min(tb.maxY, cap.maxY) - Math.max(tb.minY, cap.minY) > 0.5) {
        skipGables.E = true;
      }
      if (Math.abs(tb.minX - cap.maxX) < 0.25 && Math.min(tb.maxY, cap.maxY) - Math.max(tb.minY, cap.minY) > 0.5) {
        skipGables.W = true;
      }
    }
    buildBarrelVault3D(collector, vaults[i], tb, skipGables);
    buildVaultBulkheads3D(collector, vaults[i], tb);
  }
  for (const cap of miterCaps) {
    buildMiteredGlassCornerCap3D(
      collector,
      cap.minX,
      cap.maxX,
      cap.minY,
      cap.maxY,
      cap.eaveZ,
      cap.apexZ,
      cap.glassSlot,
      cap.frameSlot
    );
  }
}
