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
  GLASS_CURB_H,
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
    { inkTop: true }
  );
  collector.addInkSegment(x - pHalf, y - pHalf, 0, x - pHalf, y - pHalf, topZ - 0.12);
  collector.addInkSegment(x + pHalf, y - pHalf, 0, x + pHalf, y - pHalf, topZ - 0.12);
  collector.addInkSegment(x + pHalf, y + pHalf, 0, x + pHalf, y + pHalf, topZ - 0.12);
  collector.addInkSegment(x - pHalf, y + pHalf, 0, x - pHalf, y + pHalf, topZ - 0.12);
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

    const runLen = effMax - effMin;
    const balCount = Math.max(1, Math.floor(runLen / 0.85));
    const bHalf = 0.034;
    for (let bi = 1; bi < balCount; bi++) {
      const bs = effMin + (runLen * bi) / balCount;
      const bx0 = isH ? bs - bHalf : centerConst - bHalf;
      const bx1 = isH ? bs + bHalf : centerConst + bHalf;
      const by0 = isH ? centerConst - bHalf : bs - bHalf;
      const by1 = isH ? centerConst + bHalf : bs + bHalf;
      collector.addWorldBox('umber_timber', bx0, by0, 0.16, bx1, by1, railH - 0.1, {
        skipBottom: true,
        skipTop: true,
      });
    }
    if (!hasJuncA) {
      addMergedRailingNewelPost(collector, wall.x1, wall.y1, railH + 0.08);
    }
    if (!hasJuncB) {
      addMergedRailingNewelPost(collector, wall.x2, wall.y2, railH + 0.08);
    }
    return;
  }

  // Open timber_beam interior divider: when shared with a Glasshouse, replace bulky oak header
  // with a sleek dark-sage conservatory frame member so it reads as ONE unified mullion system.
  const beamSlot: MaterialSlotId = isGlassSeam ? 'sage_metal' : 'umber_timber';
  const bHalf = isGlassSeam ? 0.068 : 0.105;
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

  if (!isGlassSeam) {
    buildKneeBraces3D(collector, wall, centerConst, effMin, effMax, UNIFORM_WALL_PLATE_BOT_Z + 0.02);
  }
}

export function buildKneeBraces3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  centerConst: number,
  effMin: number,
  effMax: number,
  topZ: number
): void {
  if (wall.kneeBraces.length === 0 || effMax - effMin < 1.0) return;
  const isH = wall.orientation === 'H';
  const braceHalf = 0.064;
  const strutThick = 0.11;

  const pt = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];

  for (const kb of wall.kneeBraces) {
    const span = Math.min(kb.spanTiles, (effMax - effMin) * 0.35);
    const drop = Math.min(kb.dropTiles, topZ - 1.2);
    if (span < 0.2 || drop < 0.2) continue;

    const atStart = kb.end === 'A';
    const sPost = atStart ? effMin + 0.02 : effMax - 0.02;
    const sBeam = atStart ? effMin + span : effMax - span;
    const zLow = topZ - drop;
    const zHigh = topZ;

    const pLow = pt(sPost, 0, zLow + strutThick * 0.45);
    const pHigh = pt(sBeam, 0, zHigh - strutThick * 0.22);
    collector.addOrientedBeam3D(kb.slotId, pLow, pHigh, braceHalf, strutThick * 0.48);

    const a0 = pt(sPost, braceHalf, zLow);
    const a1 = pt(sBeam, braceHalf, zHigh - strutThick * 0.4);
    const b0 = pt(sPost, -braceHalf, zLow);
    const b1 = pt(sBeam, -braceHalf, zHigh - strutThick * 0.4);
    collector.addInkSegment(a0[0], a0[1], a0[2], a1[0], a1[1], a1[2]);
    collector.addInkSegment(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2]);
  }
}

export function buildCapJunction3D(
  collector: MeshBatchCollector,
  j: Z2CapJunction,
  glasshouseVertexKeys: ReadonlySet<string>,
  activeRailingVertexKeys: ReadonlySet<string>
): void {
  if (j.height <= 0.05) return;
  if (j.wallBodySlot === 'tinted_glass' && !j.isOpenFrame) return;
  const vKeyStr = junctionVertexKey(j.vx, j.vy);
  if (j.isOpenFrame) {
    if (j.isLowRailingOnly) {
      if (activeRailingVertexKeys.has(vKeyStr)) {
        addMergedRailingNewelPost(collector, j.vx, j.vy, COMPOSITE_METRICS.openRailingHeight + 0.08);
      }
      return;
    }
    if (glasshouseVertexKeys.has(vKeyStr)) {
      return;
    }
    const pHalf = 0.125;
    const h = Math.min(j.height, UNIFORM_WALL_PLATE_TOP_Z);
    collector.addWorldBox(
      'umber_timber',
      j.vx - pHalf,
      j.vy - pHalf,
      0,
      j.vx + pHalf,
      j.vy + pHalf,
      h,
      { skipBottom: true, inkTop: true }
    );
    return;
  }

  const jx0 = j.vx - VISUAL_WALL_HALF_T;
  const jx1 = j.vx + VISUAL_WALL_HALF_T;
  const jy0 = j.vy - VISUAL_WALL_HALF_T;
  const jy1 = j.vy + VISUAL_WALL_HALF_T;

  const hasUniformPlate = j.isOuter && j.height >= 3.5 && j.wallBodySlot !== 'tinted_glass';
  const bodyTop = hasUniformPlate ? UNIFORM_WALL_PLATE_BOT_Z : j.height;

  collector.addWorldBox(j.wallBodySlot, jx0, jy0, 0, jx1, jy1, bodyTop, {
    topSlot: j.wallCapSlot,
    skipBottom: true,
    skipTop: hasUniformPlate,
    inkTop: false,
  });

  if (hasUniformPlate) {
    const pad = 0.022;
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
    const iz = j.height + 0.022;
    if (!j.fusedN) collector.addInkSegment(jx0, jy0, iz, jx1, jy0, iz);
    if (!j.fusedS) collector.addInkSegment(jx0, jy1, iz, jx1, jy1, iz);
    if (!j.fusedW) collector.addInkSegment(jx0, jy0, iz, jx0, jy1, iz);
    if (!j.fusedE) collector.addInkSegment(jx1, jy0, iz, jx1, jy1, iz);
  }

  if (j.wallBodySlot !== 'tinted_glass' && j.height > 0.5) {
    const bPad = 0.022;
    collector.addWorldBox(
      'terracotta_brick',
      jx0 - (j.fusedW ? 0 : bPad),
      jy0 - (j.fusedN ? 0 : bPad),
      0,
      jx1 + (j.fusedE ? 0 : bPad),
      jy1 + (j.fusedS ? 0 : bPad),
      CONTINUOUS_BASEBOARD_H,
      { skipBottom: true }
    );
  }

  if (j.isOuter && j.exteriorDadoSlot !== j.wallBodySlot && j.height > 0.7) {
    const dadoTop = Math.min(COMPOSITE_METRICS.exteriorDadoHeight, j.height - 0.12);
    const pad = 0.025;
    collector.addWorldBox(
      j.exteriorDadoSlot,
      jx0 - (j.fusedW ? 0 : pad),
      jy0 - (j.fusedN ? 0 : pad),
      0,
      jx1 + (j.fusedE ? 0 : pad),
      jy1 + (j.fusedS ? 0 : pad),
      dadoTop,
      { skipBottom: true }
    );
  }
}

export function buildCornerPost3D(collector: MeshBatchCollector, post: Z4CornerPost): void {
  if (post.height <= 0.1) return;
  if (post.slotId === 'sage_metal') {
    const sHalf = 0.088;
    const topZ = Math.min(post.height, UNIFORM_WALL_PLATE_TOP_Z);
    collector.addWorldBox(
      'cut_stone',
      post.vx - sHalf - 0.03,
      post.vy - sHalf - 0.03,
      0,
      post.vx + sHalf + 0.03,
      post.vy + sHalf + 0.03,
      GLASS_CURB_H,
      { skipBottom: true, inkTop: true }
    );
    collector.addWorldBox(
      post.slotId,
      post.vx - sHalf,
      post.vy - sHalf,
      GLASS_CURB_H,
      post.vx + sHalf,
      post.vy + sHalf,
      topZ,
      { skipBottom: true, inkTop: true }
    );
    collector.addInkSegment(post.vx - sHalf, post.vy - sHalf, 0, post.vx - sHalf, post.vy - sHalf, topZ);
    collector.addInkSegment(post.vx + sHalf, post.vy + sHalf, 0, post.vx + sHalf, post.vy + sHalf, topZ);
    return;
  }

  const isOpenTimberFrame = post.id.startsWith('post-frame-');
  const halfSize = isOpenTimberFrame ? 0.145 : 0.178;
  const topZ = post.isCroppedCutaway ? post.height : Math.min(post.height, UNIFORM_WALL_PLATE_TOP_Z);
  const shoeHalf = halfSize + 0.028;
  collector.addWorldBox(
    post.plinthBaseSlot,
    post.vx - shoeHalf,
    post.vy - shoeHalf,
    0,
    post.vx + shoeHalf,
    post.vy + shoeHalf,
    CONTINUOUS_BASEBOARD_H,
    { skipBottom: true }
  );
  // Secondary chamfered plinth collar just above baseboard
  collector.addWorldBox(
    'cut_stone',
    post.vx - halfSize - 0.015,
    post.vy - halfSize - 0.015,
    CONTINUOUS_BASEBOARD_H,
    post.vx + halfSize + 0.015,
    post.vy + halfSize + 0.015,
    CONTINUOUS_BASEBOARD_H + 0.12,
    { skipBottom: true, inkTop: true }
  );
  collector.addWorldBox(
    post.slotId,
    post.vx - halfSize,
    post.vy - halfSize,
    CONTINUOUS_BASEBOARD_H + 0.12,
    post.vx + halfSize,
    post.vy + halfSize,
    topZ,
    { skipBottom: true, inkTop: false }
  );
  // Carved timber capital corbel collar just below top wall plate
  if (topZ >= 3.2) {
    const capH = halfSize + 0.032;
    collector.addWorldBox(
      post.slotId,
      post.vx - capH,
      post.vy - capH,
      UNIFORM_WALL_PLATE_BOT_Z - 0.14,
      post.vx + capH,
      post.vy + capH,
      UNIFORM_WALL_PLATE_BOT_Z,
      { inkTop: false }
    );
  }
  collector.addInkSegment(post.vx - halfSize, post.vy - halfSize, 0, post.vx - halfSize, post.vy - halfSize, topZ);
  collector.addInkSegment(post.vx + halfSize, post.vy - halfSize, 0, post.vx + halfSize, post.vy - halfSize, topZ);
  collector.addInkSegment(post.vx + halfSize, post.vy + halfSize, 0, post.vx + halfSize, post.vy + halfSize, topZ);
  collector.addInkSegment(post.vx - halfSize, post.vy + halfSize, 0, post.vx - halfSize, post.vy + halfSize, topZ);
}
