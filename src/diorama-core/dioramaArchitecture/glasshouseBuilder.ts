/**
 * Hearth & Roast — Glasshouse & Conservatory Sub-Builder
 *
 * Emits:
 * - Component #18: Vaulted Canopy & Wall Glass Bays anchored inside unified 0.62T masonry
 *   corner piers and 0.54T × 0.45T continuous eave headers (zero Victorian finials, excess
 *   purlins, decorative sub-tracery, or gable lunette bars)
 * - Component #19: Camera-quadrant-aware Dynamic Glasshouse Cutaway Collar (0.22T × 0.16T)
 *   clipping front glass walls and obstructing front barrel-vault sections cleanly across
 *   SE / SW / NW / NE while preserving rear vault bays
 * - Component #15: Cutaway-synchronized Roof-to-Wall Vault Bulkheads
 */

import { COMPOSITE_METRICS, CompiledCompositeScene, Z4BarrelVaultRib } from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import { isFrontCutawayDir } from '../dioramaSpatial/dioramaCamera/isoProjection';
import type { CameraAngle, CardinalDir } from '../dioramaSpatial/types';
import {
  GLASS_CURB_H,
  INK_CORNER_FACE_BIAS,
  INK_OUTWARD_CLEARANCE_BIAS,
  MeshBatchCollector,
  UNIFORM_WALL_PLATE_BOT_Z,
  UNIFORM_WALL_PLATE_TOP_Z,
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

export interface VaultCutawayClip {
  cutawayActive: boolean;
  archAlongX: boolean;
  thetaStart: number;
  thetaEnd: number;
  isHalfClipped: boolean;
  effRunStart: number;
  effRunEnd: number;
  clippedRunStart: boolean;
  clippedRunEnd: boolean;
}

/**
 * Deterministic 4-quadrant (`SE / SW / NW / NE`) cutaway clip solver shared by
 * `#18` Barrel Vaults, `#19` Dynamic Glasshouse Cutaway Collars, and `#15` Vault Bulkheads.
 */
export function resolveVaultCutawayClip(
  vault: Z4BarrelVaultRib,
  angle: CameraAngle,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): VaultCutawayClip {
  const cutawayActive = vault.cutawayEnabled !== false;
  const archAlongX = vault.archAxis === 'X';
  const runStart = archAlongX ? minY : minX;
  const runEnd = archAlongX ? maxY : maxX;
  const runLen = Math.max(0.1, runEnd - runStart);

  if (!cutawayActive) {
    return {
      cutawayActive: false,
      archAlongX,
      thetaStart: 0,
      thetaEnd: Math.PI,
      isHalfClipped: false,
      effRunStart: runStart,
      effRunEnd: runEnd,
      clippedRunStart: false,
      clippedRunEnd: false,
    };
  }

  // Across archAxis: retain rear half-vault away from camera, clip obstructing front half at ridge (π/2)
  const frontArchStart = archAlongX
    ? isFrontCutawayDir('W', angle)
    : isFrontCutawayDir('N', angle);
  const frontArchEnd = archAlongX
    ? isFrontCutawayDir('E', angle)
    : isFrontCutawayDir('S', angle);

  let thetaStart = 0;
  let thetaEnd = Math.PI;
  if (frontArchEnd && !frontArchStart) {
    thetaStart = 0;
    thetaEnd = Math.PI * 0.5;
  } else if (frontArchStart && !frontArchEnd) {
    thetaStart = Math.PI * 0.5;
    thetaEnd = Math.PI;
  }
  const isHalfClipped = thetaStart > 0.01 || thetaEnd < Math.PI - 0.01;

  // Along run axis: clip open exterior front gable overhang cleanly behind a curved Cutaway Collar
  const startSideDir: CardinalDir = archAlongX ? 'N' : 'W';
  const endSideDir: CardinalDir = archAlongX ? 'S' : 'E';
  const canClipStart =
    isFrontCutawayDir(startSideDir, angle) &&
    !vault.bulkheadSides[startSideDir] &&
    !vault.mergedSides[startSideDir] &&
    !vault.glassPortalSides[startSideDir];
  const canClipEnd =
    isFrontCutawayDir(endSideDir, angle) &&
    !vault.bulkheadSides[endSideDir] &&
    !vault.mergedSides[endSideDir] &&
    !vault.glassPortalSides[endSideDir];

  const runCutInset = runLen >= 2.2 ? Math.min(1.5, runLen * 0.24) : 0;
  const effRunStart = canClipStart ? runStart + runCutInset : runStart;
  const effRunEnd = canClipEnd ? runEnd - runCutInset : runEnd;

  return {
    cutawayActive: true,
    archAlongX,
    thetaStart,
    thetaEnd,
    isHalfClipped,
    effRunStart,
    effRunEnd,
    clippedRunStart: canClipStart && runCutInset > 0.05,
    clippedRunEnd: canClipEnd && runCutInset > 0.05,
  };
}

/** Tracks glasshouse perimeter vertices and seams */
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

/**
 * Component #18 (Wall Glass Bays) & #19 (Front Glasshouse Cutaway Collar):
 * - Rear / full walls: 0.45T cut-stone base curb (0.00T–0.35T), thickened 0.09T sage vertical
 *   mullions + single horizontal transom (zero decorative sub-tracery), translucent glazing,
 *   crowned by the unified 0.54T × 0.45T continuous eave header (3.55T–4.00T) anchored cleanly
 *   between 0.62T masonry corner piers.
 * - Camera-facing cutaway front walls: dropped cleanly to 1.20T glazed knee-wall capped by the
 *   0.22T wide × 0.16T thick Dynamic Glasshouse Cutaway Collar (#19).
 */
export function buildGlasshouseCurtainWall3D(
  collector: MeshBatchCollector,
  orientation: 'H' | 'V',
  lineCoord: number,
  s0: number,
  s1: number,
  eaveZ: number,
  glassSlot: MaterialSlotId,
  frameSlot: MaterialSlotId,
  doorGap?: { s0: number; s1: number } | null,
  isCutawayFront = false,
  pierKeys?: ReadonlySet<string>
): void {
  const rawMin = Math.min(s0, s1);
  const rawMax = Math.max(s0, s1);
  const isH = orientation === 'H';
  const pierHalf = COMPOSITE_METRICS.pierHalfSize; // 0.310T

  const hasPierStart = Boolean(
    pierKeys &&
      pierKeys.has(isH ? junctionVertexKey(rawMin, lineCoord) : junctionVertexKey(lineCoord, rawMin))
  );
  const hasPierEnd = Boolean(
    pierKeys &&
      pierKeys.has(isH ? junctionVertexKey(rawMax, lineCoord) : junctionVertexKey(lineCoord, rawMax))
  );
  const minS = rawMin + (hasPierStart ? pierHalf : 0);
  const maxS = rawMax - (hasPierEnd ? pierHalf : 0);
  if (maxS - minS < 0.25) return;

  const curbHalf = VISUAL_WALL_HALF_T; // Canonical 0.45T wall gauge (±0.225T)
  const sillTopZ = GLASS_CURB_H + 0.09; // 0.44T
  const mulHalf = COMPOSITE_METRICS.windowMullionWidth * 0.5; // 0.045T (0.09T wide)
  const eaveHalf = COMPOSITE_METRICS.eaveHeaderHalfWidth; // 0.270T (0.54T wide)
  const collarHalf = COMPOSITE_METRICS.glasshouseCollarWidth * 0.5; // 0.110T (0.22T wide)
  const collarH = COMPOSITE_METRICS.glasshouseCollarThickness; // 0.16T thick
  const cutTopZ = COMPOSITE_METRICS.wallHeightCutaway; // 1.20T
  const headerBotZ = Math.min(UNIFORM_WALL_PLATE_BOT_Z, eaveZ - COMPOSITE_METRICS.eaveHeaderHeight);
  const headerTopZ = Math.min(UNIFORM_WALL_PLATE_TOP_Z, eaveZ);
  const transomZ = 2.55;

  const addRunBox = (
    slot: MaterialSlotId,
    a: number,
    b: number,
    pHalf: number,
    zA: number,
    zB: number,
    inkTop: boolean | 'heavy' | 'medium' = false
  ) => {
    if (b - a < 0.02 || zB - zA < 0.01) return;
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

  const nOut: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];

  for (const [a, b] of spans) {
    const span = b - a;
    if (span < 0.18) continue;

    // Grounded canonical 0.45T stone base curb (0.00T–0.35T) + 0.09T sage sill bar
    addRunBox('cut_stone', a, b, curbHalf, 0, GLASS_CURB_H, 'medium');
    addRunBox(frameSlot, a, b, mulHalf * 1.45, GLASS_CURB_H, sillTopZ, false);

    const bayCount = Math.max(1, Math.round(span / 2.2));
    const bayW = span / bayCount;

    if (isCutawayFront) {
      // Component #19 — Dynamic Glasshouse Cutaway Collar capping front cutaway wall at 1.20T
      const collarBotZ = cutTopZ - collarH; // 1.04T
      addRunBox(frameSlot, a, b, collarHalf, collarBotZ, cutTopZ, 'heavy');
      if (isH) {
        collector.addInkSegment(a, lineCoord - collarHalf, collarBotZ, b, lineCoord - collarHalf, collarBotZ, 'heavy');
        collector.addInkSegment(a, lineCoord + collarHalf, collarBotZ, b, lineCoord + collarHalf, collarBotZ, 'heavy');
      } else {
        collector.addInkSegment(lineCoord - collarHalf, a, collarBotZ, lineCoord - collarHalf, b, collarBotZ, 'heavy');
        collector.addInkSegment(lineCoord + collarHalf, a, collarBotZ, lineCoord + collarHalf, b, collarBotZ, 'heavy');
      }
      collector.fixtureMetrics.cutawayCollars += 1;

      for (let k = 0; k <= bayCount; k++) {
        const ms = a + k * bayW;
        const mHalf = k === 0 || k === bayCount ? mulHalf * 1.25 : mulHalf;
        addRunBox(frameSlot, Math.max(a, ms - mHalf), Math.min(b, ms + mHalf), mHalf, sillTopZ, collarBotZ, false);
      }

      if (isH) {
        collector.addWorldQuad(
          glassSlot,
          [a + 0.02, lineCoord, sillTopZ],
          [b - 0.02, lineCoord, sillTopZ],
          [b - 0.02, lineCoord, collarBotZ],
          [a + 0.02, lineCoord, collarBotZ],
          nOut
        );
      } else {
        collector.addWorldQuad(
          glassSlot,
          [lineCoord, a + 0.02, sillTopZ],
          [lineCoord, b - 0.02, sillTopZ],
          [lineCoord, b - 0.02, collarBotZ],
          [lineCoord, a + 0.02, collarBotZ],
          nOut
        );
      }
      continue;
    }

    // Rear / full-height wall glass bay anchored cleanly under the 0.54T × 0.45T continuous eave header
    addRunBox('umber_timber', a, b, eaveHalf, headerBotZ, headerTopZ, 'heavy');
    if (isH) {
      collector.addInkSegment(a, lineCoord - eaveHalf, headerBotZ, b, lineCoord - eaveHalf, headerBotZ, 'medium');
      collector.addInkSegment(a, lineCoord + eaveHalf, headerBotZ, b, lineCoord + eaveHalf, headerBotZ, 'medium');
    } else {
      collector.addInkSegment(lineCoord - eaveHalf, a, headerBotZ, lineCoord - eaveHalf, b, headerBotZ, 'medium');
      collector.addInkSegment(lineCoord + eaveHalf, a, headerBotZ, lineCoord + eaveHalf, b, headerBotZ, 'medium');
    }

    // Single crisp horizontal transom bar (0.09T) — zero decorative arched sub-tracery
    addRunBox(frameSlot, a, b, mulHalf, transomZ - mulHalf, transomZ + mulHalf, false);

    // Primary 0.09T vertical mullions
    for (let k = 0; k <= bayCount; k++) {
      const ms = a + k * bayW;
      const mHalf = k === 0 || k === bayCount ? mulHalf * 1.25 : mulHalf;
      addRunBox(
        frameSlot,
        Math.max(a, ms - mHalf),
        Math.min(b, ms + mHalf),
        mHalf,
        sillTopZ,
        headerBotZ,
        false
      );
      if (isH) {
        collector.addInkSegment(ms, lineCoord + mHalf + 0.01, sillTopZ, ms, lineCoord + mHalf + 0.01, headerBotZ);
        collector.addInkSegment(ms, lineCoord - mHalf - 0.01, sillTopZ, ms, lineCoord - mHalf - 0.01, headerBotZ);
      } else {
        collector.addInkSegment(lineCoord + mHalf + 0.01, ms, sillTopZ, lineCoord + mHalf + 0.01, ms, headerBotZ);
        collector.addInkSegment(lineCoord - mHalf - 0.01, ms, sillTopZ, lineCoord - mHalf - 0.01, ms, headerBotZ);
      }
    }

    if (isH) {
      collector.addWorldQuad(
        glassSlot,
        [a + 0.02, lineCoord, sillTopZ],
        [b - 0.02, lineCoord, sillTopZ],
        [b - 0.02, lineCoord, headerBotZ],
        [a + 0.02, lineCoord, headerBotZ],
        nOut
      );
    } else {
      collector.addWorldQuad(
        glassSlot,
        [lineCoord, a + 0.02, sillTopZ],
        [lineCoord, b - 0.02, sillTopZ],
        [lineCoord, b - 0.02, headerBotZ],
        [lineCoord, a + 0.02, headerBotZ],
        nOut
      );
    }
  }

  // Rear doorway framing (cutaway front doorway stays completely open for foreground sightlines)
  if (!isCutawayFront && doorGap && doorGap.s1 > minS + 0.2 && doorGap.s0 < maxS - 0.2) {
    const dA = Math.max(minS, doorGap.s0);
    const dB = Math.min(maxS, doorGap.s1);
    const jambW = COMPOSITE_METRICS.portalJambWidth; // 0.22T
    const jambHalfD = COMPOSITE_METRICS.portalFrameHalfDepth; // 0.260T (0.52T deep)
    addRunBox('umber_timber', dA, dB, eaveHalf, headerBotZ, headerTopZ, 'heavy');
    addRunBox('cut_stone', dA - jambW * 0.5, dA + jambW * 0.5, jambHalfD, 0, headerBotZ, false);
    addRunBox('cut_stone', dB - jambW * 0.5, dB + jambW * 0.5, jambHalfD, 0, headerBotZ, false);
    addRunBox(frameSlot, dA, dB, mulHalf * 1.15, transomZ - mulHalf, transomZ + mulHalf, false);
    if (isH) {
      collector.addWorldQuad(
        glassSlot,
        [dA, lineCoord, transomZ + mulHalf],
        [dB, lineCoord, transomZ + mulHalf],
        [dB, lineCoord, headerBotZ],
        [dA, lineCoord, headerBotZ],
        nOut
      );
    } else {
      collector.addWorldQuad(
        glassSlot,
        [lineCoord, dA, transomZ + mulHalf],
        [lineCoord, dB, transomZ + mulHalf],
        [lineCoord, dB, headerBotZ],
        [lineCoord, dA, headerBotZ],
        nOut
      );
    }
  }
}

/**
 * Emits a simplified 45° hipped/mitered skylight corner cap over `[minX..maxX] x [minY..maxY]`
 * where perpendicular glasshouse barrel vaults meet at an L-corner or T-junction
 * (Victorian apex finial and excess sub-bars stripped; camera-front hip faces clipped in cutaway).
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
  frameSlot: MaterialSlotId,
  angle: CameraAngle,
  cutawayActive: boolean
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
  const sideDirs: readonly CardinalDir[] = ['N', 'E', 'S', 'W'];

  for (let i = 0; i < 4; i++) {
    const sideDir = sideDirs[i];
    if (cutawayActive && isFrontCutawayDir(sideDir, angle)) continue;

    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const edgeMidX = (a[0] + b[0]) * 0.5 - cx;
    const edgeMidY = (a[1] + b[1]) * 0.5 - cy;
    const nLen = Math.hypot(edgeMidX, edgeMidY) || 1;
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
      [a[0], a[1], eaveZ + 0.02],
      [b[0], b[1], eaveZ + 0.02],
      0.08,
      0.08
    );
  }

  for (let i = 0; i < 4; i++) {
    const [kx, ky] = corners[i];
    const adjA = sideDirs[i];
    const adjB = sideDirs[(i + 3) % 4];
    if (cutawayActive && isFrontCutawayDir(adjA, angle) && isFrontCutawayDir(adjB, angle)) {
      continue;
    }
    const isCollarHip =
      cutawayActive && (isFrontCutawayDir(adjA, angle) || isFrontCutawayDir(adjB, angle));
    const ribW = isCollarHip
      ? COMPOSITE_METRICS.glasshouseCollarWidth * 0.5
      : COMPOSITE_METRICS.vaultRibWidth * 0.5;
    const ribH = isCollarHip
      ? COMPOSITE_METRICS.glasshouseCollarThickness * 0.5
      : COMPOSITE_METRICS.vaultRibDepth * 0.5;
    collector.addOrientedBeam3D(frameSlot, [kx, ky, eaveZ + 0.02], apex, ribW, ribH);
    collector.addInkSegment(
      kx,
      ky,
      eaveZ + ribH + 0.02,
      cx,
      cy,
      apexZ + ribH + 0.02,
      isCollarHip ? 'heavy' : 'medium'
    );
  }
}

/**
 * Component #18 (Vaulted Canopy) & #19 (Dynamic Glasshouse Cutaway Collar):
 * - 14 uniform angular curve segments (`θ ∈ [0, π]` full; `[0, π/2]` or `[π/2, π]` when cutaway)
 * - Thickened `0.16T` wide × `0.18T` deep structural vault ribs
 * - Zero Victorian ridge finials, zero excess intermediate purlins, zero gable lunette bars
 * - Sealed along clipped ridge & open front arch edges with `0.22T` × `0.16T` Cutaway Collars
 */
export function buildBarrelVault3D(
  collector: MeshBatchCollector,
  vault: Z4BarrelVaultRib,
  angle: CameraAngle,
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

  const clip = resolveVaultCutawayClip(vault, angle, minX, maxX, minY, maxY);
  const {
    cutawayActive,
    archAlongX,
    thetaStart,
    thetaEnd,
    isHalfClipped,
    effRunStart,
    effRunEnd,
    clippedRunStart,
    clippedRunEnd,
  } = clip;

  const archStart = archAlongX ? minX : minY;
  const archEnd = archAlongX ? maxX : maxY;
  const runLen = effRunEnd - effRunStart;
  const archSpan = archEnd - archStart;
  if (runLen < 0.35 || archSpan < 0.4) return;

  const rise = Math.max(0.25, vault.apexZ - vault.eaveZ);
  const curveSteps = 14;
  const thetaSpan = thetaEnd - thetaStart;
  const vaultBinormal: [number, number, number] = archAlongX ? [0, 1, 0] : [1, 0, 0];

  const pt = (archCoord: number, runCoord: number, z: number): [number, number, number] =>
    archAlongX ? [archCoord, runCoord, z] : [runCoord, archCoord, z];

  const sampleArch = (k: number): { a: number; z: number } => {
    const theta = thetaStart + (thetaSpan * k) / curveSteps;
    const u = theta / Math.PI;
    return {
      a: archStart + archSpan * u,
      z: vault.eaveZ + Math.sin(theta) * rise,
    };
  };

  collector.fixtureMetrics.vaultBays += 1;

  // 1. Curved barrel-vault glazing shell (14 angular segments across [thetaStart, thetaEnd])
  const glassUvScale = 0.48;
  let arcAcc = 0;
  for (let i = 0; i < curveSteps; i++) {
    const p0 = sampleArch(i);
    const p1 = sampleArch(i + 1);
    const segArc = Math.hypot(p1.a - p0.a, p1.z - p0.z);
    const v0 = arcAcc * glassUvScale;
    const v1 = (arcAcc + segArc) * glassUvScale;
    arcAcc += segArc;
    const u0 = effRunStart * glassUvScale;
    const u1 = effRunEnd * glassUvScale;

    collector.addWorldQuad(
      vault.glassSlot,
      pt(p0.a, effRunStart, p0.z),
      pt(p0.a, effRunEnd, p0.z),
      pt(p1.a, effRunEnd, p1.z),
      pt(p1.a, effRunStart, p1.z),
      [0, 1, 0],
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ]
    );
  }

  // 2. Clean exterior rear gable glass (never on front-cutaway sides; zero decorative lunette bars)
  const closeRearGableEnd = (runCoord: number, isStartSide: boolean) => {
    const sideDir: CardinalDir = archAlongX ? (isStartSide ? 'N' : 'S') : isStartSide ? 'W' : 'E';
    if (
      vault.bulkheadSides[sideDir] ||
      vault.mergedSides[sideDir] ||
      vault.glassPortalSides[sideDir] ||
      skipGables?.[sideDir] ||
      (cutawayActive && isFrontCutawayDir(sideDir, angle))
    ) {
      return;
    }
    const nOut: [number, number, number] = archAlongX
      ? [0, 0, isStartSide ? -1 : 1]
      : [isStartSide ? -1 : 1, 0, 0];
    for (let i = 0; i < curveSteps; i++) {
      const p0 = sampleArch(i);
      const p1 = sampleArch(i + 1);
      collector.addWorldQuad(
        vault.glassSlot,
        pt(p0.a, runCoord, vault.eaveZ),
        pt(p1.a, runCoord, vault.eaveZ),
        pt(p1.a, runCoord, p1.z),
        pt(p0.a, runCoord, p0.z),
        nOut
      );
    }
  };
  closeRearGableEnd(effRunStart, true);
  closeRearGableEnd(effRunEnd, false);

  // 3. Thickened structural barrel-vault ribs (0.16T wide × 0.18T deep, 14 angular segments)
  const ribHalfW = COMPOSITE_METRICS.vaultRibWidth * 0.5; // 0.08T (0.16T wide)
  const ribThicknessZ = COMPOSITE_METRICS.vaultRibDepth; // 0.18T deep
  const collarHalfW = COMPOSITE_METRICS.glasshouseCollarWidth * 0.5; // 0.11T (0.22T wide)
  const collarThicknessZ = COMPOSITE_METRICS.glasshouseCollarThickness; // 0.16T thick

  const startSideDir: CardinalDir = archAlongX ? 'N' : 'W';
  const endSideDir: CardinalDir = archAlongX ? 'S' : 'E';
  const ribCount = Math.max(2, Math.round(runLen / 2.4) + 1);
  for (let r = 0; r < ribCount; r++) {
    const rf = ribCount === 1 ? 0.5 : r / (ribCount - 1);
    const runPos = effRunStart + rf * runLen;
    const isStartCollar = r === 0 && clippedRunStart;
    const isEndCollar = r === ribCount - 1 && clippedRunEnd;
    const isCollarArch = isStartCollar || isEndCollar;

    // When a vault end terminates cleanly into a solid masonry gable bulkhead (#15), omit the
    // redundant overlapping iron arch rib so sage iron never slices through the plaster coping.
    if (r === 0 && !isStartCollar && vault.bulkheadSides[startSideDir]) continue;
    if (r === ribCount - 1 && !isEndCollar && vault.bulkheadSides[endSideDir]) continue;

    const halfW = isCollarArch ? collarHalfW : ribHalfW;
    const thickZ = isCollarArch ? collarThicknessZ : ribThicknessZ;
    const r0 = Math.max(effRunStart - (isStartCollar ? 0.02 : 0), runPos - halfW);
    const r1 = Math.min(effRunEnd + (isEndCollar ? 0.02 : 0), runPos + halfW);
    const ribCenterRun = (r0 + r1) * 0.5;

    const ribTopPts: Array<[number, number, number]> = [];
    for (let i = 0; i < curveSteps; i++) {
      const p0 = sampleArch(i);
      const p1 = sampleArch(i + 1);
      collector.addWallPrismSlice(
        vault.frameSlot,
        vault.frameSlot,
        archAlongX ? 'H' : 'V',
        ribCenterRun,
        Math.max(0.05, (r1 - r0) * 0.5),
        p0.a,
        p1.a,
        p0.z - thickZ * 0.42,
        p1.z - thickZ * 0.42,
        p0.z + thickZ * 0.58,
        p1.z + thickZ * 0.58,
        i === 0,
        i === curveSteps - 1,
        true,
        false
      );
      if (i === 0) {
        ribTopPts.push(pt(p0.a, ribCenterRun, p0.z + thickZ * 0.58));
      }
      ribTopPts.push(pt(p1.a, ribCenterRun, p1.z + thickZ * 0.58));
    }
    // Twist-free 4-sided chamfered 3D ink ribbon crowning each barrel-vault arch rib (§5)
    collector.addInkRibbonPolyline(isCollarArch ? 'heavy' : 'medium', ribTopPts, vaultBinormal, {
      outwardRefWorld: [0, 0, 1],
      outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
    });
    if (isCollarArch) {
      collector.fixtureMetrics.cutawayCollars += 1;
    }
  }

  // 4. Longitudinal Ridge Beam / Dynamic Glasshouse Cutaway Collar (#19) + Rear Eave Rail(s)
  //    (Excess quarter-span purlins and Victorian ridge cresting finials are stripped.)
  const ridgeS = (archStart + archEnd) * 0.5;
  const addLongitudinalBeam = (
    archPos: number,
    halfW: number,
    zBot: number,
    zTop: number,
    inkTop: boolean | 'heavy' | 'medium' = true
  ) => {
    if (archAlongX) {
      collector.addWorldBox(
        vault.frameSlot,
        archPos - halfW,
        effRunStart,
        zBot,
        archPos + halfW,
        effRunEnd,
        zTop,
        { inkTop }
      );
    } else {
      collector.addWorldBox(
        vault.frameSlot,
        effRunStart,
        archPos - halfW,
        zBot,
        effRunEnd,
        archPos + halfW,
        zTop,
        { inkTop }
      );
    }
  };

  if (isHalfClipped) {
    // Component #19 — Longitudinal 0.22T × 0.16T Cutaway Collar sealing clipped barrel-vault crown
    addLongitudinalBeam(
      ridgeS,
      collarHalfW,
      vault.apexZ - collarThicknessZ * 0.38,
      vault.apexZ + collarThicknessZ * 0.62,
      'heavy'
    );
    collector.fixtureMetrics.cutawayCollars += 1;
  } else {
    // Clean unornamented structural ridge beam (zero Victorian finials)
    addLongitudinalBeam(
      ridgeS,
      ribHalfW,
      vault.apexZ - ribThicknessZ * 0.4,
      vault.apexZ + ribThicknessZ * 0.55,
      'medium'
    );
  }

  // Retained rear eave sill rails seating the curved ribs cleanly onto the 0.54T eave headers
  if (thetaStart <= 0.01) {
    addLongitudinalBeam(archStart + 0.08, 0.075, vault.eaveZ - 0.04, vault.eaveZ + 0.09, false);
  }
  if (thetaEnd >= Math.PI - 0.01) {
    addLongitudinalBeam(archEnd - 0.08, 0.075, vault.eaveZ - 0.04, vault.eaveZ + 0.09, false);
  }
}

/**
 * Component #15 — Roof-to-Wall Vault Bulkheads.
 * Emits solid 0.45T masonry arched gable bulkheads (capped with 0.54T curved coping)
 * wherever a Glasshouse barrel vault meets a solid masonry room wall, plus flush eave
 * flashing ledgers along eave-parallel masonry interfaces. Synchronizes strictly with
 * the Dynamic Glasshouse Cutaway Collar clip range so zero floating masonry overhangs cutaway air.
 */
export function buildVaultBulkheads3D(
  collector: MeshBatchCollector,
  vault: Z4BarrelVaultRib,
  angle: CameraAngle,
  trimBox?: { minX: number; maxX: number; minY: number; maxY: number }
): void {
  const minX = trimBox ? trimBox.minX : vault.clipMinX;
  const maxX = trimBox ? trimBox.maxX : vault.clipMaxX;
  const minY = trimBox ? trimBox.minY : vault.clipMinY;
  const maxY = trimBox ? trimBox.maxY : vault.clipMaxY;
  if (maxX - minX < 0.4 || maxY - minY < 0.4) return;

  const clip = resolveVaultCutawayClip(vault, angle, minX, maxX, minY, maxY);
  const { archAlongX, thetaStart, thetaEnd, effRunStart, effRunEnd } = clip;

  const archStart = archAlongX ? minX : minY;
  const archEnd = archAlongX ? maxX : maxY;
  const archSpan = archEnd - archStart;
  const rise = Math.max(0.25, vault.apexZ - vault.eaveZ);
  const halfT = VISUAL_WALL_HALF_T; // 0.225T (0.45T wall thickness)
  const copingHalfT = VISUAL_WALL_HALF_T + 0.02; // 0.245T (seats cleanly inside 0.270T eave header)
  const curveSteps = 14;
  const thetaSpan = thetaEnd - thetaStart;
  const bulkheadBinormal: [number, number, number] = archAlongX ? [0, 1, 0] : [1, 0, 0];

  const emitGableBulkhead = (centerLineCoord: number) => {
    const orient: 'H' | 'V' = archAlongX ? 'H' : 'V';
    const ptBulk = (archCoord: number, perp: number, z: number): [number, number, number] =>
      archAlongX ? [archCoord, centerLineCoord + perp, z] : [centerLineCoord + perp, archCoord, z];
    const copingPos: Array<[number, number, number]> = [];
    const copingNeg: Array<[number, number, number]> = [];

    for (let i = 0; i < curveSteps; i++) {
      const th0 = thetaStart + (thetaSpan * i) / curveSteps;
      const th1 = thetaStart + (thetaSpan * (i + 1)) / curveSteps;
      const a0 = archStart + archSpan * (th0 / Math.PI);
      const a1 = archStart + archSpan * (th1 / Math.PI);
      const z0 = vault.eaveZ + Math.sin(th0) * rise;
      const z1 = vault.eaveZ + Math.sin(th1) * rise;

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

      // Clean curved coping cap crowning the arched bulkhead above the glazing seam
      collector.addWallPrismSlice(
        'plaster_cap',
        'plaster_cap',
        orient,
        centerLineCoord,
        copingHalfT,
        a0,
        a1,
        Math.max(vault.eaveZ, z0 - 0.06),
        Math.max(vault.eaveZ, z1 - 0.06),
        z0 + 0.085,
        z1 + 0.085,
        i === 0,
        i === curveSteps - 1,
        true,
        false
      );

      if (i === 0) {
        copingPos.push(ptBulk(a0, copingHalfT, z0 + 0.085));
        copingNeg.push(ptBulk(a0, -copingHalfT, z0 + 0.085));
      }
      copingPos.push(ptBulk(a1, copingHalfT, z1 + 0.085));
      copingNeg.push(ptBulk(a1, -copingHalfT, z1 + 0.085));
    }

    // Tier 1 Heavy twist-free curved 3D ink ribbons crowning the arched bulkhead coping
    collector.addInkRibbonPolyline('heavy', copingPos, bulkheadBinormal, {
      outwardRefWorld: [0, 0, 1],
      outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
      cornerFaceBias: INK_CORNER_FACE_BIAS,
    });
    collector.addInkRibbonPolyline('heavy', copingNeg, bulkheadBinormal, {
      outwardRefWorld: [0, 0, 1],
      outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
      cornerFaceBias: -INK_CORNER_FACE_BIAS,
    });
  };

  const emitEaveLedger = (lineCoord: number) => {
    if (effRunEnd - effRunStart < 0.2) return;
    const zBot = vault.eaveZ - 0.04;
    const zTop = vault.eaveZ + 0.14;
    if (archAlongX) {
      collector.addWorldBox(
        'plaster_cap',
        lineCoord - copingHalfT,
        effRunStart,
        zBot,
        lineCoord + copingHalfT,
        effRunEnd,
        zTop,
        { inkTop: 'heavy' }
      );
    } else {
      collector.addWorldBox(
        'plaster_cap',
        effRunStart,
        lineCoord - copingHalfT,
        zBot,
        effRunEnd,
        lineCoord + copingHalfT,
        zTop,
        { inkTop: 'heavy' }
      );
    }
  };

  // Vault clip bounds are inset by `vault.inset*` (`hw = 0.225T` on legacy 1-tile-seam layouts)
  // to stop glass panes flush against the masonry wall face. Recover the exact masonry wall
  // centerline so the 0.45T bulkhead core and curved coping sit squarely centered on the wall
  // and 0.54T eave header below (zero offset overhang into the conservatory bay).
  const wallCenterN = minY - vault.insetN;
  const wallCenterS = maxY + vault.insetS;
  const wallCenterW = minX - vault.insetW;
  const wallCenterE = maxX + vault.insetE;

  if (archAlongX) {
    if (vault.bulkheadSides.N) emitGableBulkhead(wallCenterN);
    if (vault.bulkheadSides.S) emitGableBulkhead(wallCenterS);
    if (vault.bulkheadSides.W && thetaStart <= 0.01) emitEaveLedger(wallCenterW);
    if (vault.bulkheadSides.E && thetaEnd >= Math.PI - 0.01) emitEaveLedger(wallCenterE);
  } else {
    if (vault.bulkheadSides.W) emitGableBulkhead(wallCenterW);
    if (vault.bulkheadSides.E) emitGableBulkhead(wallCenterE);
    if (vault.bulkheadSides.N && thetaStart <= 0.01) emitEaveLedger(wallCenterN);
    if (vault.bulkheadSides.S && thetaEnd >= Math.PI - 0.01) emitEaveLedger(wallCenterS);
  }
}

export function buildBarrelVaults3D(
  collector: MeshBatchCollector,
  vaults: readonly Z4BarrelVaultRib[],
  scene: CompiledCompositeScene,
  pierKeys?: ReadonlySet<string>
): void {
  if (vaults.length === 0) return;

  const angle = scene.angle;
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
    cutawayActive: boolean;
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
        cutawayActive: a.cutawayEnabled !== false,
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
          cutawayActive: a.cutawayEnabled !== false || b.cutawayEnabled !== false,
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
              cutawayActive: a.cutawayEnabled !== false || b.cutawayEnabled !== false,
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
              cutawayActive: a.cutawayEnabled !== false || b.cutawayEnabled !== false,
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
                cutawayActive: a.cutawayEnabled !== false || b.cutawayEnabled !== false,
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
                cutawayActive: a.cutawayEnabled !== false || b.cutawayEnabled !== false,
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
    const cutawayActive = v.cutawayEnabled !== false;
    if (!v.bulkheadSides.N && !v.mergedSides.N && !v.glassPortalSides.N) {
      const isCutN = cutawayActive && isFrontCutawayDir('N', angle);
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
          findDoorGap('H', v.clipMinY),
          isCutN,
          pierKeys
        );
      }
    }
    if (!v.bulkheadSides.S && !v.mergedSides.S && !v.glassPortalSides.S) {
      const isCutS = cutawayActive && isFrontCutawayDir('S', angle);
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
          findDoorGap('H', v.clipMaxY),
          isCutS,
          pierKeys
        );
      }
    }
    if (!v.bulkheadSides.W && !v.mergedSides.W && !v.glassPortalSides.W) {
      const isCutW = cutawayActive && isFrontCutawayDir('W', angle);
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
          findDoorGap('V', v.clipMinX),
          isCutW,
          pierKeys
        );
      }
    }
    if (!v.bulkheadSides.E && !v.mergedSides.E && !v.glassPortalSides.E) {
      const isCutE = cutawayActive && isFrontCutawayDir('E', angle);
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
          findDoorGap('V', v.clipMaxX),
          isCutE,
          pierKeys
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
    buildBarrelVault3D(collector, vaults[i], angle, tb, skipGables);
    buildVaultBulkheads3D(collector, vaults[i], angle, tb);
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
      cap.frameSlot,
      angle,
      cap.cutawayActive
    );
  }
}
