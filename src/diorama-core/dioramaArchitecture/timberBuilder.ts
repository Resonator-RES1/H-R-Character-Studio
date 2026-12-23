/**
 * Hearth & Roast — Timber & Patio Railing Sub-Builder (`src/world/architecture/timberBuilder.ts`)
 *
 * Emits:
 * - Uniform 4.0T mitered dark-umber wall-plate corner junctions (`buildCapJunction3D`)
 * - Corner-only Z4 oak & dark-sage posts (`buildCornerPost3D`)
 * - Chamfered cutaway wall end-posts (`addChamferedCutawayEndPost3D`)
 * - True 45° diagonal timber knee braces (`buildKneeBraces3D`)
 * - Merged patio railings, balusters, newel posts & 1-tile stub suppression (`detectStubRailings`, `buildLowRailingOrTimberBeam3D`)
 */

import {
  COMPOSITE_METRICS,
  Z2CapJunction,
  Z2WallSegment,
  Z4CornerPost,
} from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import {
  CONTINUOUS_BASEBOARD_H,
  MeshBatchCollector,
  UNIFORM_WALL_PLATE_BOT_Z,
  UNIFORM_WALL_PLATE_TOP_Z,
  VISUAL_WALL_HALF_T,
  junctionVertexKey,
  newelPostKey,
} from './meshCollector';

/**
 * Emits a single merged chamfered oak patio railing newel post (with stone shoe & beveled cap)
 * deduplicated across railing corners, junctions, and gate openings.
 */
export function addMergedRailingNewelPost(
  collector: MeshBatchCollector,
  x: number,
  y: number,
  height: number = COMPOSITE_METRICS.openRailingHeight + 0.08
): void {
  const key = newelPostKey(x, y);
  if (collector.emittedNewelKeys.has(key)) return;
  collector.emittedNewelKeys.add(key);

  const pHalf = 0.085;
  const capHalf = pHalf + 0.018;
  collector.addWorldBox(
    'cut_stone',
    x - pHalf - 0.012,
    y - pHalf - 0.012,
    0,
    x + pHalf + 0.012,
    y + pHalf + 0.012,
    0.16,
    { skipBottom: true }
  );
  collector.addWorldBox(
    'umber_timber',
    x - pHalf,
    y - pHalf,
    0.16,
    x + pHalf,
    y + pHalf,
    height - 0.05,
    { skipBottom: true, skipTop: true }
  );
  collector.addWorldBox(
    'umber_timber',
    x - capHalf,
    y - capHalf,
    height - 0.05,
    x + capHalf,
    y + capHalf,
    height,
    { inkTop: true }
  );
  collector.addInkSegment(x - pHalf, y - pHalf, 0, x - pHalf, y - pHalf, height - 0.05);
  collector.addInkSegment(x + pHalf, y - pHalf, 0, x + pHalf, y - pHalf, height - 0.05);
  collector.addInkSegment(x + pHalf, y + pHalf, 0, x + pHalf, y + pHalf, height - 0.05);
  collector.addInkSegment(x - pHalf, y + pHalf, 0, x - pHalf, y + pHalf, height - 0.05);
}

/**
 * Emits a finished chamfered oak end-post (Swatch A) capping a full-height plaster wall
 * cleanly where it drops to an open cutaway front slab.
 */
export function addChamferedCutawayEndPost3D(
  collector: MeshBatchCollector,
  x: number,
  y: number,
  topZ: number
): void {
  const key = junctionVertexKey(x, y);
  if (collector.emittedCutawayPostKeys.has(key)) return;
  collector.emittedCutawayPostKeys.add(key);

  const pHalf = VISUAL_WALL_HALF_T + 0.028;
  const shoeHalf = pHalf + 0.025;
  const capHalf = pHalf + 0.032;
  collector.addWorldBox(
    'cut_stone',
    x - shoeHalf,
    y - shoeHalf,
    0,
    x + shoeHalf,
    y + shoeHalf,
    0.3,
    { skipBottom: true, inkTop: true }
  );
  collector.addWorldBox(
    'umber_timber',
    x - pHalf,
    y - pHalf,
    0.3,
    x + pHalf,
    y + pHalf,
    topZ - 0.12,
    { skipBottom: true, skipTop: true }
  );
  collector.addWorldBox(
    'umber_timber',
    x - capHalf,
    y - capHalf,
    topZ - 0.12,
    x + capHalf,
    y + capHalf,
    topZ - 0.04,
    { inkTop: false }
  );
  collector.addWorldBox(
    'umber_timber',
    x - pHalf * 0.86,
    y - pHalf * 0.86,
    topZ - 0.04,
    x + pHalf * 0.86,
    y + pHalf * 0.86,
    topZ + 0.02,
    { inkTop: 'heavy' }
  );
  collector.addInkSegment(x - pHalf, y - pHalf, 0, x - pHalf, y - pHalf, topZ - 0.12, 'heavy');
  collector.addInkSegment(x + pHalf, y - pHalf, 0, x + pHalf, y - pHalf, topZ - 0.12, 'heavy');
  collector.addInkSegment(x + pHalf, y + pHalf, 0, x + pHalf, y + pHalf, topZ - 0.12, 'heavy');
  collector.addInkSegment(x - pHalf, y + pHalf, 0, x - pHalf, y + pHalf, topZ - 0.12, 'heavy');
}

/**
 * Detects isolated 1-tile `low_railing` divider stubs that crowd adjacent bistro tables
 * and collects vertices belonging to real continuous patio railings.
 */
export function analyzePatioRailings(walls: readonly Z2WallSegment[]): {
  stubRailingWallIds: Set<string>;
  activeRailingVertexKeys: Set<string>;
} {
  const railingWalls = walls.filter((w) => w.dividerStyle === 'low_railing');
  const stubRailingWallIds = new Set<string>();
  const activeRailingVertexKeys = new Set<string>();

  for (const rw of railingWalls) {
    const len = Math.max(Math.abs(rw.x2 - rw.x1), Math.abs(rw.y2 - rw.y1));
    const hasCollinearNeighbor = railingWalls.some((other) => {
      if (other.id === rw.id || other.orientation !== rw.orientation) return false;
      const sameLine =
        rw.orientation === 'H'
          ? Math.abs(other.y1 - rw.y1) < 0.15
          : Math.abs(other.x1 - rw.x1) < 0.15;
      if (!sameLine) return false;
      return (
        Math.hypot(other.x1 - rw.x1, other.y1 - rw.y1) < 0.15 ||
        Math.hypot(other.x2 - rw.x1, other.y2 - rw.y1) < 0.15 ||
        Math.hypot(other.x1 - rw.x2, other.y1 - rw.y2) < 0.15 ||
        Math.hypot(other.x2 - rw.x2, other.y2 - rw.y2) < 0.15
      );
    });
    if (rw.kind === 'divider' && len <= 1.05 && !hasCollinearNeighbor) {
      stubRailingWallIds.add(rw.id);
    } else {
      activeRailingVertexKeys.add(junctionVertexKey(rw.x1, rw.y1));
      activeRailingVertexKeys.add(junctionVertexKey(rw.x2, rw.y2));
    }
  }

  return { stubRailingWallIds, activeRailingVertexKeys };
}

/**
 * Emits either a low timber patio railing (with stone shoe, rails, balusters, and merged newel posts)
 * or an open interior overhead timber/sage cross-beam with 45° diagonal knee braces.
 */
export function buildLowRailingOrTimberBeam3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  centerConst: number,
  effMin: number,
  effMax: number,
  hasJuncA: boolean,
  hasJuncB: boolean,
  isGlassSeam: boolean
): void {
  const isH = wall.orientation === 'H';

  if (wall.dividerStyle === 'low_railing') {
    const rHalf = 0.068;
    const railH = COMPOSITE_METRICS.openRailingHeight;
    const x0 = isH ? effMin : centerConst - rHalf;
    const x1 = isH ? effMax : centerConst + rHalf;
    const y0 = isH ? centerConst - rHalf : effMin;
    const y1 = isH ? centerConst + rHalf : effMax;

    collector.addWorldBox('cut_stone', x0, y0, 0, x1, y1, 0.16, { skipBottom: true });
    collector.addWorldBox('umber_timber', x0, y0, railH - 0.1, x1, y1, railH, { inkTop: true });
    collector.addWorldBox('umber_timber', x0, y0, railH * 0.44, x1, y1, railH * 0.52, {
      skipBottom: true,
    });

    const balStart = effMin + 0.16;
    const balEnd = effMax - 0.16;
    const runLen = Math.max(0, balEnd - balStart);
    const balCount = Math.max(1, Math.floor((effMax - effMin) / 0.85));
    const bHalf = 0.034;
    if (runLen > 0.2) {
      for (let bi = 1; bi < balCount; bi++) {
        const bs = balStart + (runLen * bi) / balCount;
        const bx0 = isH ? bs - bHalf : centerConst - bHalf;
        const bx1 = isH ? bs + bHalf : centerConst + bHalf;
        const by0 = isH ? centerConst - bHalf : bs - bHalf;
        const by1 = isH ? centerConst + bHalf : bs + bHalf;
        collector.addWorldBox('umber_timber', bx0, by0, 0.16, bx1, by1, railH - 0.1, {
          skipBottom: true,
          skipTop: true,
        });
      }
    }
    if (!hasJuncA) {
      addMergedRailingNewelPost(collector, wall.x1, wall.y1, railH + 0.08);
    }
    if (!hasJuncB) {
      addMergedRailingNewelPost(collector, wall.x2, wall.y2, railH + 0.08);
    }
    return;
  }

  // Open timber_beam interior divider: continuous 0.54T × 0.45T eave header beam (#14)
  // (or sleek dark-sage conservatory frame member along glass seams; knee braces stripped)
  const beamSlot: MaterialSlotId = isGlassSeam ? 'sage_metal' : 'umber_timber';
  const bHalf = isGlassSeam ? 0.068 : COMPOSITE_METRICS.eaveHeaderHalfWidth;
  const beamBot = isGlassSeam ? UNIFORM_WALL_PLATE_TOP_Z - 0.16 : UNIFORM_WALL_PLATE_BOT_Z;
  const bx0 = isH ? effMin : centerConst - bHalf;
  const bx1 = isH ? effMax : centerConst + bHalf;
  const by0 = isH ? centerConst - bHalf : effMin;
  const by1 = isH ? centerConst + bHalf : effMax;
  collector.addWorldBox(beamSlot, bx0, by0, beamBot, bx1, by1, UNIFORM_WALL_PLATE_TOP_Z, {
    inkTop: true,
  });
  if (isH) {
    collector.addInkSegment(
      effMin,
      centerConst - bHalf,
      beamBot,
      effMax,
      centerConst - bHalf,
      beamBot
    );
    collector.addInkSegment(
      effMin,
      centerConst + bHalf,
      beamBot,
      effMax,
      centerConst + bHalf,
      beamBot
    );
  } else {
    collector.addInkSegment(
      centerConst - bHalf,
      effMin,
      beamBot,
      centerConst - bHalf,
      effMax,
      beamBot
    );
    collector.addInkSegment(
      centerConst + bHalf,
      effMin,
      beamBot,
      centerConst + bHalf,
      effMax,
      beamBot
    );
  }
}

export function buildKneeBraces3D(
  _collector: MeshBatchCollector,
  _wall: Z2WallSegment,
  _centerConst: number,
  _effMin: number,
  _effMax: number,
  _topZ: number
): void {
  // Ornate diagonal knee braces are stripped under the 2-tier Ligne Claire structural gauge rules.
}

/**
 * Emits a unified primary masonry pier (Components #9 Corner Pier & #10 T-/X-Junction Pier):
 * - Stepped cut-stone footing base: 0.68T × 0.68T (±0.340T), z = 0.00T–0.28T
 * - Wrap-around lower dado band: 0.62T × 0.62T (±0.310T + 0.018T relief on exposed faces), z = 0.28T–1.00T
 * - Primary masonry shaft: 0.62T × 0.62T (±0.310T), stepping 0.085T proud of 0.45T walls
 * - Full-height stepped eave capital: 0.68T × 0.68T (±0.340T), z = 3.55T–4.00T
 * - Cropped cutaway piers (1.20T): solid enclosed plaster_cap cutaway top (#8)
 */
export function buildUnifiedMasonryPier3D(
  collector: MeshBatchCollector,
  vx: number,
  vy: number,
  height: number,
  wallBodySlot: MaterialSlotId,
  wallCapSlot: MaterialSlotId,
  dadoSlot: MaterialSlotId,
  eaveCapitalSlot: MaterialSlotId,
  fused: { N: boolean; E: boolean; S: boolean; W: boolean },
  isFreestanding = false
): void {
  if (height <= 0.05) return;
  const pKey = junctionVertexKey(vx, vy);
  if (collector.emittedPierKeys.has(pKey)) return;
  collector.emittedPierKeys.add(pKey);

  const halfT = VISUAL_WALL_HALF_T; // 0.225T (flush with interior wall faces)
  const eaveHalf = COMPOSITE_METRICS.eaveHeaderHalfWidth; // 0.270T
  const pierHalf = COMPOSITE_METRICS.pierHalfSize; // 0.310T (proud exterior buttress)
  const stepHalf = COMPOSITE_METRICS.pierStepHalfSize; // 0.340T (proud exterior footing & capital)
  const baseH = Math.min(COMPOSITE_METRICS.pierBaseHeight, height * 0.5); // 0.28T
  const dadoRelief = COMPOSITE_METRICS.dadoFaceRelief; // 0.018T
  const isFullHeight = height >= 3.5;
  const shaftTopZ = isFullHeight ? UNIFORM_WALL_PLATE_BOT_Z : height; // 3.55T or 1.20T
  const dadoTopZ = Math.min(COMPOSITE_METRICS.dadoBandHeight, shaftTopZ - 0.08);
  const bodySlot: MaterialSlotId = wallBodySlot === 'tinted_glass' ? 'cut_stone' : wallBodySlot;

  // Keep unfused exterior faces proud (0.310T shaft / 0.340T footing & capital) while locking
  // fused interior room-facing sides flush to 0.225T so cut-stone footings and exterior brick
  // never protrude into timber-wainscoted or pantry room corners.
  const extW = !isFreestanding && fused.W ? halfT : pierHalf;
  const extE = !isFreestanding && fused.E ? halfT : pierHalf;
  const extN = !isFreestanding && fused.N ? halfT : pierHalf;
  const extS = !isFreestanding && fused.S ? halfT : pierHalf;

  const baseW = !isFreestanding && fused.W ? halfT : stepHalf;
  const baseE = !isFreestanding && fused.E ? halfT : stepHalf;
  const baseN = !isFreestanding && fused.N ? halfT : stepHalf;
  const baseS = !isFreestanding && fused.S ? halfT : stepHalf;

  const capW = !isFreestanding && fused.W ? eaveHalf : stepHalf;
  const capE = !isFreestanding && fused.E ? eaveHalf : stepHalf;
  const capN = !isFreestanding && fused.N ? eaveHalf : stepHalf;
  const capS = !isFreestanding && fused.S ? eaveHalf : stepHalf;

  const sx0 = vx - extW;
  const sx1 = vx + extE;
  const sy0 = vy - extN;
  const sy1 = vy + extS;

  // 1. Stepped cut-stone pier footing base (proud on exterior/freestanding faces, flush inside)
  collector.addWorldBox(
    'cut_stone',
    vx - baseW,
    vy - baseN,
    0,
    vx + baseE,
    vy + baseS,
    baseH,
    { skipBottom: true, inkTop: isFreestanding || !fused.N || !fused.S || !fused.E || !fused.W }
  );

  // 2. Wrap-around lower dado band (0.28T–1.00T) with +0.018T flush relief on unfused faces only
  if (dadoTopZ > baseH + 0.02) {
    const dx0 = sx0 - (fused.W ? 0 : dadoRelief);
    const dx1 = sx1 + (fused.E ? 0 : dadoRelief);
    const dy0 = sy0 - (fused.N ? 0 : dadoRelief);
    const dy1 = sy1 + (fused.S ? 0 : dadoRelief);
    collector.addWorldBox(dadoSlot, dx0, dy0, baseH, dx1, dy1, dadoTopZ, {
      skipBottom: true,
      inkTop: isFreestanding || !fused.N || !fused.S || !fused.E || !fused.W,
    });
  }

  // 3. Primary masonry pier shaft from dadoTopZ to shaftTopZ
  const upperStartZ = Math.max(baseH, dadoTopZ);
  if (shaftTopZ > upperStartZ + 0.01) {
    collector.addWorldBox(
      bodySlot,
      sx0,
      sy0,
      upperStartZ,
      sx1,
      sy1,
      shaftTopZ,
      {
        topSlot: isFullHeight ? bodySlot : wallCapSlot,
        skipBottom: true,
        skipTop: isFullHeight,
        inkTop: !isFullHeight ? 'heavy' : false,
      }
    );
  }

  // Tier 1 Heavy vertical corner ink edges ONLY on exterior/exposed corners (never inside interior room corners)
  if (isFreestanding || !fused.W || !fused.N) {
    collector.addInkSegment(sx0, sy0, baseH, sx0, sy0, shaftTopZ, 'heavy');
  }
  if (isFreestanding || !fused.E || !fused.N) {
    collector.addInkSegment(sx1, sy0, baseH, sx1, sy0, shaftTopZ, 'heavy');
  }
  if (isFreestanding || !fused.E || !fused.S) {
    collector.addInkSegment(sx1, sy1, baseH, sx1, sy1, shaftTopZ, 'heavy');
  }
  if (isFreestanding || !fused.W || !fused.S) {
    collector.addInkSegment(sx0, sy1, baseH, sx0, sy1, shaftTopZ, 'heavy');
  }

  // 4. Full-height stepped eave capital (3.55T–4.00T, proud outside, flush with 0.54T eave headers inside)
  if (isFullHeight) {
    const cx0 = vx - capW;
    const cx1 = vx + capE;
    const cy0 = vy - capN;
    const cy1 = vy + capS;
    collector.addWorldBox(
      eaveCapitalSlot,
      cx0,
      cy0,
      UNIFORM_WALL_PLATE_BOT_Z,
      cx1,
      cy1,
      UNIFORM_WALL_PLATE_TOP_Z,
      { inkTop: 'heavy' }
    );
    const bz = UNIFORM_WALL_PLATE_BOT_Z;
    if (isFreestanding || !fused.N) collector.addInkSegment(cx0, cy0, bz, cx1, cy0, bz, 'medium');
    if (isFreestanding || !fused.E) collector.addInkSegment(cx1, cy0, bz, cx1, cy1, bz, 'medium');
    if (isFreestanding || !fused.S) collector.addInkSegment(cx1, cy1, bz, cx0, cy1, bz, 'medium');
    if (isFreestanding || !fused.W) collector.addInkSegment(cx0, cy1, bz, cx0, cy0, bz, 'medium');
  }
}

export function buildCapJunction3D(
  collector: MeshBatchCollector,
  j: Z2CapJunction,
  glasshouseVertexKeys: ReadonlySet<string>,
  activeRailingVertexKeys: ReadonlySet<string>
): void {
  if (j.height <= 0.05) return;
  const vKeyStr = junctionVertexKey(j.vx, j.vy);

  if (j.isOpenFrame) {
    if (j.isLowRailingOnly) {
      if (activeRailingVertexKeys.has(vKeyStr)) {
        addMergedRailingNewelPost(collector, j.vx, j.vy, COMPOSITE_METRICS.openRailingHeight + 0.08);
      }
      return;
    }
    buildUnifiedMasonryPier3D(
      collector,
      j.vx,
      j.vy,
      Math.min(j.height, UNIFORM_WALL_PLATE_TOP_Z),
      'butter_cream_plaster',
      'plaster_cap',
      'terracotta_brick',
      'umber_timber',
      { N: j.fusedN, E: j.fusedE, S: j.fusedS, W: j.fusedW },
      true
    );
    return;
  }

  const isPierVertex = j.vertexKind === 'L' || j.vertexKind === 'T' || j.vertexKind === 'X';
  if (isPierVertex) {
    const bodySlot: MaterialSlotId =
      j.wallBodySlot === 'tinted_glass' ? 'butter_cream_plaster' : j.wallBodySlot;
    const capSlot: MaterialSlotId =
      j.wallCapSlot === 'sage_metal' ? 'plaster_cap' : j.wallCapSlot;
    const dadoSlot: MaterialSlotId =
      j.wallBodySlot === 'tinted_glass' || j.exteriorDadoSlot === 'tinted_glass'
        ? 'cut_stone'
        : !j.isOuter
          ? j.interiorBaseboardSlot
          : j.exteriorDadoSlot;
    const eaveSlot: MaterialSlotId =
      j.wallBodySlot === 'cut_stone' ? 'cut_stone' : 'umber_timber';
    buildUnifiedMasonryPier3D(
      collector,
      j.vx,
      j.vy,
      j.height,
      bodySlot,
      capSlot,
      dadoSlot,
      eaveSlot,
      { N: j.fusedN, E: j.fusedE, S: j.fusedS, W: j.fusedW },
      false
    );
    return;
  }

  if (j.wallBodySlot === 'tinted_glass' || glasshouseVertexKeys.has(vKeyStr)) return;

  // Straight co-planar seam junction (same 0.45T thickness as host wall)
  const jx0 = j.vx - VISUAL_WALL_HALF_T;
  const jx1 = j.vx + VISUAL_WALL_HALF_T;
  const jy0 = j.vy - VISUAL_WALL_HALF_T;
  const jy1 = j.vy + VISUAL_WALL_HALF_T;

  const hasUniformPlate = j.height >= 3.5;
  const bodyTop = hasUniformPlate ? UNIFORM_WALL_PLATE_BOT_Z : j.height;

  collector.addWorldBox(j.wallBodySlot, jx0, jy0, 0, jx1, jy1, bodyTop, {
    topSlot: j.wallCapSlot,
    skipBottom: true,
    skipTop: hasUniformPlate,
    inkTop: false,
  });

  if (hasUniformPlate) {
    const pad = COMPOSITE_METRICS.eaveHeaderHalfWidth - VISUAL_WALL_HALF_T; // +0.045T
    const wx0 = jx0 - (j.fusedW ? 0 : pad);
    const wx1 = jx1 + (j.fusedE ? 0 : pad);
    const wy0 = jy0 - (j.fusedN ? 0 : pad);
    const wy1 = jy1 + (j.fusedS ? 0 : pad);
    collector.addWorldBox(
      'umber_timber',
      wx0,
      wy0,
      UNIFORM_WALL_PLATE_BOT_Z,
      wx1,
      wy1,
      UNIFORM_WALL_PLATE_TOP_Z,
      {
        skipN: j.fusedN,
        skipS: j.fusedS,
        skipW: j.fusedW,
        skipE: j.fusedE,
        inkTop: false,
      }
    );
    const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
    if (!j.fusedN) collector.addInkSegment(wx0, wy0, iz, wx1, wy0, iz);
    if (!j.fusedS) collector.addInkSegment(wx0, wy1, iz, wx1, wy1, iz);
    if (!j.fusedW) collector.addInkSegment(wx0, wy0, iz, wx0, wy1, iz);
    if (!j.fusedE) collector.addInkSegment(wx1, wy0, iz, wx1, wy1, iz);
  } else {
    const iz = j.height + 0.014;
    if (!j.fusedN) collector.addInkSegment(jx0, jy0, iz, jx1, jy0, iz);
    if (!j.fusedS) collector.addInkSegment(jx0, jy1, iz, jx1, jy1, iz);
    if (!j.fusedW) collector.addInkSegment(jx0, jy0, iz, jx0, jy1, iz);
    if (!j.fusedE) collector.addInkSegment(jx1, jy0, iz, jx1, jy1, iz);
  }

  if (j.height > 0.5) {
    const dadoTop = Math.min(COMPOSITE_METRICS.dadoBandHeight, j.height - 0.1);
    const relief = COMPOSITE_METRICS.dadoFaceRelief;
    collector.addWorldBox(
      j.exteriorDadoSlot,
      jx0 - (j.fusedW ? 0 : relief),
      jy0 - (j.fusedN ? 0 : relief),
      0,
      jx1 + (j.fusedE ? 0 : relief),
      jy1 + (j.fusedS ? 0 : relief),
      dadoTop,
      { skipBottom: true }
    );
  }
}

export function buildCornerPost3D(collector: MeshBatchCollector, post: Z4CornerPost): void {
  if (post.height <= 0.1) return;
  const pKey = junctionVertexKey(post.vx, post.vy);
  if (collector.emittedPierKeys.has(pKey)) return;

  const topZ = post.isCroppedCutaway ? post.height : Math.min(post.height, UNIFORM_WALL_PLATE_TOP_Z);
  const capitalSlot: MaterialSlotId =
    post.slotId === 'sage_metal' ? 'umber_timber' : post.slotId;
  buildUnifiedMasonryPier3D(
    collector,
    post.vx,
    post.vy,
    topZ,
    'butter_cream_plaster',
    'plaster_cap',
    post.slotId === 'sage_metal' ? 'cut_stone' : 'terracotta_brick',
    capitalSlot,
    { N: false, E: false, S: false, W: false },
    true
  );
}
