/**
 * Hearth & Roast — Walls, Plinths, Floors, Archways & Closing Door Builder
 * (`src/world/architecture/wallBuilder.ts`)
 *
 * Emits:
 * - Z0 3-tier exterior cross-section plinths & stepped stone entrance stairs
 * - Z1 textured room floors & flush threshold saddles
 * - Z2 solid plaster walls, continuous `#C4512D` terracotta baseboards & Z5 floor-crease AO
 * - Z3 recessed arched windows + dual-state glass panes
 * - Wall-mounted antique brass lantern sconces (`Z = 2.4T`, flush at `wallNormalOffset = 0.055T`)
 * - Z3 walk-through archways & dynamic 22:45 `CLOSED` wooden entry door + hanging plaque
 */

import {
  CANONICAL_WALL_HALF_T,
  CANONICAL_WALL_THICKNESS,
  COMPOSITE_METRICS,
  CompiledCompositeScene,
  Z2WallSegment,
  Z3ArchwayOpening,
  Z3WindowAperture,
  sampleWallSegmentZ,
} from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import {
  CONTINUOUS_BASEBOARD_H,
  INK_CORNER_FACE_BIAS,
  INK_HAIRLINE_LIFT_Z,
  INK_OUTWARD_CLEARANCE_BIAS,
  MeshBatchCollector,
  UNIFORM_WALL_PLATE_BOT_Z,
  UNIFORM_WALL_PLATE_TOP_Z,
  VISUAL_WALL_HALF_T,
  junctionVertexKey,
} from './meshCollector';
import {
  addMergedRailingNewelPost,
  buildLowRailingOrTimberBeam3D,
} from './timberBuilder';

export function buildFoundationPlinthAndSteps3D(
  collector: MeshBatchCollector,
  scene: CompiledCompositeScene
): void {
  const zGround = -COMPOSITE_METRICS.plinthHeight; // -0.55T
  const zBevel = -0.09; // Crisp top bevel chamfer on unified stone plinth
  const zFloor = 0.0;
  const zApronBot = zGround - 0.08; // Flush 0.08T stone apron curb thickness

  for (const loop of scene.z0.perimeterLoops) {
    for (const seg of loop.segments) {
      const nx = seg.outwardDir === 'E' ? 1 : seg.outwardDir === 'W' ? -1 : 0;
      const nz = seg.outwardDir === 'S' ? 1 : seg.outwardDir === 'N' ? -1 : 0;
      const outN: [number, number, number] = [nx, 0, nz];

      // Component #1 — Unified Beveled Cut-Stone Foundation Plinth (-0.55T..0.00T, +0.08T overhang)
      // Top rim bridging wall outer face (inA/inB) to plinth outer top lip (topA/topB)
      collector.addWorldQuad(
        'cut_stone',
        [seg.inA.x, seg.inA.y, zFloor],
        [seg.inB.x, seg.inB.y, zFloor],
        [seg.topB.x, seg.topB.y, zFloor],
        [seg.topA.x, seg.topA.y, zFloor],
        [0, 1, 0]
      );
      // Upper 45° beveled stone shoulder (topA/topB at zFloor -> botA/botB at zBevel)
      collector.addWorldQuad(
        'cut_stone',
        [seg.botA.x, seg.botA.y, zBevel],
        [seg.botB.x, seg.botB.y, zBevel],
        [seg.topB.x, seg.topB.y, zFloor],
        [seg.topA.x, seg.topA.y, zFloor],
        [nx * 0.78, 0.62, nz * 0.78]
      );
      // Clean vertical cut-stone foundation skirt (zGround .. zBevel)
      collector.addWorldQuad(
        'cut_stone',
        [seg.botA.x, seg.botA.y, zGround],
        [seg.botB.x, seg.botB.y, zGround],
        [seg.botB.x, seg.botB.y, zBevel],
        [seg.botA.x, seg.botA.y, zBevel],
        outN
      );

      // Component #2 — Narrow Flush Exterior Perimeter Apron (0.55T wide mitered walkway at zGround)
      collector.addWorldQuad(
        'cut_stone',
        [seg.botA.x, seg.botA.y, zGround],
        [seg.botB.x, seg.botB.y, zGround],
        [seg.apronB.x, seg.apronB.y, zGround],
        [seg.apronA.x, seg.apronA.y, zGround],
        [0, 1, 0]
      );
      // Outer apron stone curb vertical face (zApronBot .. zGround)
      collector.addWorldQuad(
        'cut_stone',
        [seg.apronA.x, seg.apronA.y, zApronBot],
        [seg.apronB.x, seg.apronB.y, zApronBot],
        [seg.apronB.x, seg.apronB.y, zGround],
        [seg.apronA.x, seg.apronA.y, zGround],
        outN
      );

      // Tier 1 Heavy espresso-ink plinth rim, footing base & exterior apron outer curb
      collector.addInkSegment(seg.topA.x, seg.topA.y, zFloor + 0.006, seg.topB.x, seg.topB.y, zFloor + 0.006, 'heavy');
      collector.addInkSegment(seg.botA.x, seg.botA.y, zGround + 0.006, seg.botB.x, seg.botB.y, zGround + 0.006, 'heavy');
      collector.addInkSegment(seg.apronA.x, seg.apronA.y, zGround + 0.006, seg.apronB.x, seg.apronB.y, zGround + 0.006, 'heavy');
      if (seg.convexA) {
        collector.addInkSegment(seg.botA.x, seg.botA.y, zGround, seg.botA.x, seg.botA.y, zBevel, 'heavy');
        collector.addInkSegment(seg.botA.x, seg.botA.y, zBevel, seg.topA.x, seg.topA.y, zFloor, 'heavy');
        collector.addInkSegment(seg.apronA.x, seg.apronA.y, zApronBot, seg.apronA.x, seg.apronA.y, zGround, 'heavy');
      }
    }
  }

  // Component #3 — Clean Stepped Cut-Stone Entrance Stairs descending from 0.00T to -0.55T across the apron
  const steps = scene.z0.entranceSteps;
  if (steps) {
    const ux = steps.outwardDir === 'E' ? 1 : steps.outwardDir === 'W' ? -1 : 0;
    const uy = steps.outwardDir === 'S' ? 1 : steps.outwardDir === 'N' ? -1 : 0;
    const isH = steps.orientation === 'H';
    const baseOut = CANONICAL_WALL_HALF_T + COMPOSITE_METRICS.plinthOverhangExtra + 0.055;
    const treadCount = 3;
    const treadDepth = COMPOSITE_METRICS.exteriorApronWidth / treadCount;

    for (let t = 0; t < treadCount; t++) {
      const zTop = zFloor - (t / treadCount) * COMPOSITE_METRICS.plinthHeight;
      const d0 = baseOut + t * treadDepth;
      const d1 = baseOut + (t + 1) * treadDepth;
      if (isH) {
        const yA = steps.y1 + uy * d0;
        const yB = steps.y1 + uy * d1;
        collector.addWorldBox(
          'cut_stone',
          Math.min(steps.x1, steps.x2) - 0.04,
          Math.min(yA, yB),
          zGround,
          Math.max(steps.x1, steps.x2) + 0.04,
          Math.max(yA, yB),
          zTop,
          { skipBottom: true, inkTop: 'heavy' }
        );
      } else {
        const xA = steps.x1 + ux * d0;
        const xB = steps.x1 + ux * d1;
        collector.addWorldBox(
          'cut_stone',
          Math.min(xA, xB),
          Math.min(steps.y1, steps.y2) - 0.04,
          zGround,
          Math.max(xA, xB),
          Math.max(steps.y1, steps.y2) + 0.04,
          zTop,
          { skipBottom: true, inkTop: 'heavy' }
        );
      }
    }
  }
}

export function buildFloorsAndThresholds3D(
  collector: MeshBatchCollector,
  scene: CompiledCompositeScene
): void {
  // Component #4 — Watertight Floor Slabs strictly bounded on their own side of wall centerlines
  // (Legacy 1-tile-seam skirts already sit at inner wall faces ±0.275T, so padding by halfT-0.01 = 0.215T
  // stops 0.01T shy of shared divider centerlines with zero bleed across doorways.)
  const isDirectBoundary = Boolean(scene.geometry.isDirectBoundaryLayout);
  const tiles = scene.geometry.tiles;
  const edgePad = CANONICAL_WALL_HALF_T - 0.01; // 0.215T

  for (const skirt of scene.z1.floorSkirts) {
    let padW = edgePad;
    let padE = edgePad;
    let padN = edgePad;
    let padS = edgePad;
    if (isDirectBoundary && tiles.size > 0) {
      const midX = Math.floor(skirt.x + skirt.width * 0.5);
      const midY = Math.floor(skirt.y + skirt.height * 0.5);
      if (tiles.has(`${Math.floor(skirt.x) - 1},${midY}`)) padW = 0;
      if (tiles.has(`${Math.ceil(skirt.x + skirt.width)},${midY}`)) padE = 0;
      if (tiles.has(`${midX},${Math.floor(skirt.y) - 1}`)) padN = 0;
      if (tiles.has(`${midX},${Math.ceil(skirt.y + skirt.height)}`)) padS = 0;
    }
    const x0 = skirt.x - padW;
    const y0 = skirt.y - padN;
    const x1 = skirt.x + skirt.width + padE;
    const y1 = skirt.y + skirt.height + padS;
    collector.addWorldQuad(
      skirt.floorSlot,
      [x0, y0, 0.0],
      [x0, y1, 0.0],
      [x1, y1, 0.0],
      [x1, y0, 0.0],
      [0, 1, 0]
    );
  }

  // Seam-cell underlayment sits strictly beneath room floorSkirts (z = -0.002) so doorway seam
  // tiles never bleed one room's pattern past a shared partition threshold into the neighbor room.
  for (const slab of scene.z1.subfloorSlabs) {
    if (slab.width !== 1 || slab.height !== 1) continue;
    const x0 = slab.x - 0.02;
    const y0 = slab.y - 0.02;
    const x1 = slab.x + 1.02;
    const y1 = slab.y + 1.02;
    collector.addWorldQuad(
      slab.floorSlot,
      [x0, y0, -0.002],
      [x0, y1, -0.002],
      [x1, y1, -0.002],
      [x1, y0, -0.002],
      [0, 1, 0]
    );
  }

  // Tier 3 Hairline (1px WebGL line-list) floor tile grid lifted +0.004T above floor slab
  const emittedFloorEdges = new Set<string>();
  const addFloorHairline = (ax: number, ay: number, bx: number, by: number) => {
    const x0 = ax < bx || (ax === bx && ay <= by) ? ax : bx;
    const y0 = ax < bx || (ax === bx && ay <= by) ? ay : by;
    const x1 = x0 === ax && y0 === ay ? bx : ax;
    const y1 = x0 === ax && y0 === ay ? by : ay;
    const key = `${Math.round(x0 * 10)},${Math.round(y0 * 10)}-${Math.round(x1 * 10)},${Math.round(y1 * 10)}`;
    if (emittedFloorEdges.has(key)) return;
    emittedFloorEdges.add(key);
    collector.addInkSegment(x0, y0, INK_HAIRLINE_LIFT_Z, x1, y1, INK_HAIRLINE_LIFT_Z, 'hairline');
  };

  if (scene.z1.floorTiles.length > 0) {
    for (const tile of scene.z1.floorTiles) {
      const tx = tile.cell.x;
      const ty = tile.cell.y;
      addFloorHairline(tx, ty, tx + 1, ty);
      addFloorHairline(tx + 1, ty, tx + 1, ty + 1);
      addFloorHairline(tx + 1, ty + 1, tx, ty + 1);
      addFloorHairline(tx, ty + 1, tx, ty);
    }
  } else {
    for (const slab of scene.z1.subfloorSlabs) {
      const x0 = Math.round(slab.x);
      const y0 = Math.round(slab.y);
      const x1 = Math.round(slab.x + slab.width);
      const y1 = Math.round(slab.y + slab.height);
      for (let gx = x0; gx <= x1; gx++) {
        addFloorHairline(gx, y0, gx, y1);
      }
      for (let gy = y0; gy <= y1; gy++) {
        addFloorHairline(x0, gy, x1, gy);
      }
    }
  }

  // Component #6 — Open-Zone Floor Inlay Borders (z = 0.005T, below thresholds, above slab -> zero z-fighting)
  for (const inlay of scene.z1.floorInlays) {
    const halfW = inlay.width * 0.5;
    const isH = inlay.orientation === 'H';
    const x0 = isH ? Math.min(inlay.x1, inlay.x2) : inlay.x1 - halfW;
    const x1 = isH ? Math.max(inlay.x1, inlay.x2) : inlay.x1 + halfW;
    const y0 = isH ? inlay.y1 - halfW : Math.min(inlay.y1, inlay.y2);
    const y1 = isH ? inlay.y1 + halfW : Math.max(inlay.y1, inlay.y2);
    collector.addWorldQuad(
      inlay.slotId,
      [x0, y0, 0.005],
      [x0, y1, 0.005],
      [x1, y1, 0.005],
      [x1, y0, 0.005],
      [0, 1, 0]
    );
    if (isH) {
      collector.addInkSegment(x0, y0, 0.009, x1, y0, 0.009, 'hairline');
      collector.addInkSegment(x0, y1, 0.009, x1, y1, 0.009, 'hairline');
    } else {
      collector.addInkSegment(x0, y0, 0.009, x0, y1, 0.009, 'hairline');
      collector.addInkSegment(x1, y0, 0.009, x1, y1, 0.009, 'hairline');
    }
  }

  // Component #5 — Grounded 0.45T Doorway Threshold Strips (-0.004T..0.010T, zero sill gap)
  for (const saddle of scene.z1.thresholdSaddles) {
    const halfT = saddle.thickness * 0.5;
    const isH = saddle.orientation === 'H';
    const x0 = isH ? Math.min(saddle.x1, saddle.x2) : saddle.x1 - halfT;
    const x1 = isH ? Math.max(saddle.x1, saddle.x2) : saddle.x1 + halfT;
    const y0 = isH ? saddle.y1 - halfT : Math.min(saddle.y1, saddle.y2);
    const y1 = isH ? saddle.y1 + halfT : Math.max(saddle.y1, saddle.y2);
    collector.addWorldBox(saddle.slotId, x0, y0, -0.004, x1, y1, 0.01, {
      skipBottom: true,
      inkTop: 'medium',
    });
  }
}

/**
 * Component #20 — Simplified Geometric Ligne Claire Wall Sconce + Warm Glow Pool.
 * Replaces multi-tier pagoda lanterns with a crisp rectangular brass backplate, clean
 * L-arm bracket, geometric cap shade, warm diffuser globe, and wall-hugging radial glow pool.
 */
export function buildWallBrassSconce3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  centerConst: number,
  halfT: number,
  sCoord: number,
  wallMinS: number,
  wallMaxS: number,
  inSign: 1 | -1,
  idx: number
): void {
  const isH = wall.orientation === 'H';
  const zMount = 2.42;
  const wallFacePerp = inSign * halfT;
  const wallNormalOffset = 0.095;
  const armPerp = inSign * (halfT + wallNormalOffset);
  const wx = isH ? sCoord : centerConst + armPerp;
  const wy = isH ? centerConst + armPerp : sCoord;

  // 1. Crisp rectangular brass backplate flush on the 0.45T interior wall face
  const bpP0 = wallFacePerp;
  const bpP1 = wallFacePerp + inSign * 0.024;
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.06 : Math.min(bpP0, bpP1) + centerConst,
    isH ? Math.min(bpP0, bpP1) + centerConst : sCoord - 0.06,
    zMount - 0.11,
    isH ? sCoord + 0.06 : Math.max(bpP0, bpP1) + centerConst,
    isH ? Math.max(bpP0, bpP1) + centerConst : sCoord + 0.06,
    zMount + 0.11,
    { inkEdges: true }
  );

  // 2. Minimal horizontal L-arm bracket (zero scroll struts)
  const armP0 = wallFacePerp + inSign * 0.018;
  const armP1 = wallFacePerp + inSign * (wallNormalOffset + 0.018);
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.018 : Math.min(armP0, armP1) + centerConst,
    isH ? Math.min(armP0, armP1) + centerConst : sCoord - 0.018,
    zMount + 0.055,
    isH ? sCoord + 0.018 : Math.max(armP0, armP1) + centerConst,
    isH ? Math.max(armP0, armP1) + centerConst : sCoord + 0.018,
    zMount + 0.092,
    { inkEdges: false }
  );

  // 3. Clean geometric brass shade cap & lower diffuser collar (zero pagoda tiers or finials)
  const capR = 0.082;
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - capR,
    wy - capR,
    zMount + 0.01,
    wx + capR,
    wy + capR,
    zMount + 0.062,
    { inkEdges: true }
  );
  const rimR = 0.064;
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - rimR,
    wy - rimR,
    zMount - 0.185,
    wx + rimR,
    wy + rimR,
    zMount - 0.16,
    { inkEdges: true }
  );

  // 4. Geometric warm diffuser globe
  const bulbR = 0.054;
  collector.addAuxWorldBox(
    'sconceBulb',
    wx - bulbR,
    wy - bulbR,
    zMount - 0.16,
    wx + bulbR,
    wy + bulbR,
    zMount + 0.01
  );

  // 5. Wall-hugging warm additive radial glow pool (clamped strictly inside host wall span)
  const glowHalfW = 0.62;
  const glowS0 = Math.max(wallMinS + 0.14, sCoord - glowHalfW);
  const glowS1 = Math.min(wallMaxS - 0.14, sCoord + glowHalfW);
  const glowZ0 = 1.55;
  const glowZ1 = 3.25;
  if (glowS1 - glowS0 > 0.25) {
    const glowPerp = wallFacePerp + inSign * 0.016;
    const ptGlow = (s: number, z: number): [number, number, number] =>
      isH ? [s, centerConst + glowPerp, z] : [centerConst + glowPerp, s, z];
    const nIn: [number, number, number] = isH ? [0, 0, inSign] : [inSign, 0, 0];
    const u0 = (glowS0 - (sCoord - glowHalfW)) / (glowHalfW * 2);
    const u1 = (glowS1 - (sCoord - glowHalfW)) / (glowHalfW * 2);
    collector.addAuxWorldQuad(
      'sconceGlow',
      ptGlow(glowS0, glowZ0),
      ptGlow(glowS1, glowZ0),
      ptGlow(glowS1, glowZ1),
      ptGlow(glowS0, glowZ1),
      nIn,
      [
        [u0, 0],
        [u1, 0],
        [u1, 1],
        [u0, 1],
      ]
    );
  }

  collector.fixtureMetrics.sconces += 1;

  const inX = isH ? 0 : inSign;
  const inY = isH ? inSign : 0;
  collector.sconceAnchors.push({
    id: `sconce-${wall.id}-${idx}`,
    worldX: wx,
    worldY: wy,
    worldZ: zMount - 0.08,
    inX,
    inY,
    phase: Math.abs(wx * 13.7 + wy * 7.3) % (Math.PI * 2),
    orientation: wall.orientation,
    sCoord,
    wallFaceCoord: centerConst + wallFacePerp,
    wallMinS,
    wallMaxS,
  });
}

/**
 * Component #21 — Station Toe-Kick Plinths & Wall Rails.
 * - Grounded `0.14T` dark-timber toe-kick plinth seated flush along the interior dado face
 *   (`0.243T -> 0.252T`, locking right up to the `0.25T` quarter-tile counter boundary)
 * - Clean horizontal timber cleat + cantilevered brass utility rail at `z = 1.65T` on
 *   unobstructed full-height interior service walls (strictly hidden on clipped cutaway faces).
 */
export function buildStationToeKickAndWallRails3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  centerConst: number,
  halfT: number,
  effMin: number,
  effMax: number,
  isFullHeightSolid: boolean,
  winRanges: ReadonlyArray<{ s0: number; s1: number }>
): void {
  const isServiceArchetype =
    wall.archetypeId === 'brew_hall' ||
    wall.archetypeId === 'pantry_boh' ||
    wall.archetypeId === 'hearth_lounge';
  if (!isServiceArchetype || effMax - effMin < 0.6) return;

  const isH = wall.orientation === 'H';
  const dadoRelief = COMPOSITE_METRICS.dadoFaceRelief; // 0.018T
  const toeKickH = COMPOSITE_METRICS.stationToeKickHeight; // 0.14T
  const toeKickDepth = 0.012;
  const sides: Array<1 | -1> =
    wall.kind === 'divider'
      ? [-1, 1]
      : wall.outwardDir === 'S' || wall.outwardDir === 'E'
        ? [-1]
        : [1];

  // 1. Grounded Station Toe-Kick Plinth along interior dado base (0.00T..0.14T)
  for (const side of sides) {
    const faceBase = halfT + dadoRelief; // 0.243T
    const p0 = side > 0 ? faceBase : -faceBase - toeKickDepth;
    const p1 = side > 0 ? faceBase + toeKickDepth : -faceBase;
    if (isH) {
      collector.addWorldBox(
        'umber_timber',
        effMin,
        centerConst + p0,
        0,
        effMax,
        centerConst + p1,
        toeKickH,
        { skipBottom: true }
      );
      collector.addInkSegment(
        effMin,
        centerConst + (side > 0 ? p1 : p0),
        toeKickH,
        effMax,
        centerConst + (side > 0 ? p1 : p0),
        toeKickH
      );
    } else {
      collector.addWorldBox(
        'umber_timber',
        centerConst + p0,
        effMin,
        0,
        centerConst + p1,
        effMax,
        toeKickH,
        { skipBottom: true }
      );
      collector.addInkSegment(
        centerConst + (side > 0 ? p1 : p0),
        effMin,
        toeKickH,
        centerConst + (side > 0 ? p1 : p0),
        effMax,
        toeKickH
      );
    }
    collector.fixtureMetrics.stationToeKicks += 1;
  }

  // 2. Interior Station Wall Rail on unobstructed full-height service/prep walls only
  if (!isFullHeightSolid || (wall.archetypeId !== 'brew_hall' && wall.archetypeId !== 'pantry_boh')) {
    return;
  }

  // Compute unobstructed non-window sub-spans along [effMin..effMax]
  const clearRuns: Array<[number, number]> = [];
  let cursor = effMin + 0.22;
  for (const wr of winRanges) {
    if (wr.s0 - 0.14 > cursor) {
      clearRuns.push([cursor, wr.s0 - 0.14]);
    }
    cursor = Math.max(cursor, wr.s1 + 0.14);
  }
  if (effMax - 0.22 > cursor) {
    clearRuns.push([cursor, effMax - 0.22]);
  }

  const railZ = COMPOSITE_METRICS.stationWallRailZ; // 1.65T
  for (const [r0, r1] of clearRuns) {
    const span = r1 - r0;
    if (span < 0.95) continue;
    const clampedSpan = Math.min(span, 2.6);
    const mid = (r0 + r1) * 0.5;
    const a = mid - clampedSpan * 0.5;
    const b = mid + clampedSpan * 0.5;

    for (const side of sides) {
      const cleatP0 = side > 0 ? halfT : -halfT - 0.024;
      const cleatP1 = side > 0 ? halfT + 0.024 : -halfT;
      const barP0 = side > 0 ? halfT + 0.048 : -halfT - 0.072;
      const barP1 = side > 0 ? halfT + 0.072 : -halfT - 0.048;

      // Horizontal timber backing rail cleat
      if (isH) {
        collector.addWorldBox(
          'umber_timber',
          a,
          centerConst + cleatP0,
          railZ - 0.032,
          b,
          centerConst + cleatP1,
          railZ + 0.032,
          { inkTop: true }
        );
      } else {
        collector.addWorldBox(
          'umber_timber',
          centerConst + cleatP0,
          a,
          railZ - 0.032,
          centerConst + cleatP1,
          b,
          railZ + 0.032,
          { inkTop: true }
        );
      }

      // Cantilevered brass rail bar + 2 end standoff pegs
      collector.addAuxWorldBox(
        'sconceBrass',
        isH ? a + 0.06 : centerConst + barP0,
        isH ? centerConst + barP0 : a + 0.06,
        railZ - 0.014,
        isH ? b - 0.06 : centerConst + barP1,
        isH ? centerConst + barP1 : b - 0.06,
        railZ + 0.014,
        { inkEdges: false }
      );
      for (const pegS of [a + 0.12, b - 0.12]) {
        const pegP0 = side > 0 ? halfT + 0.02 : -halfT - 0.056;
        const pegP1 = side > 0 ? halfT + 0.056 : -halfT - 0.02;
        collector.addAuxWorldBox(
          'sconceBrass',
          isH ? pegS - 0.016 : centerConst + pegP0,
          isH ? centerConst + pegP0 : pegS - 0.016,
          railZ - 0.016,
          isH ? pegS + 0.016 : centerConst + pegP1,
          isH ? centerConst + pegP1 : pegS + 0.016,
          railZ + 0.016,
          { inkEdges: false }
        );
      }
      collector.fixtureMetrics.stationRails += 1;
    }
  }
}

/**
 * Component #22 — Module Joinery & Blanking Plugs.
 * Seals unused centered 2.00T modular portal sockets on full-height outer walls:
 * - Windowless outer bays: full `0.00T..3.20T` recessed masonry portal blanking plug & tie-plate
 * - Windowed outer bays: lower-dado `0.00T..1.00T` portal-socket threshold blanking plug & joinery
 *   expansion seams seated cleanly beneath the window sill datum (`1.00T`)
 * Automatically hidden on cutaway walls.
 */
export function buildModuleBlankingPlug3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  centerConst: number,
  halfT: number,
  effMin: number,
  effMax: number,
  isFullHeightSolid: boolean,
  winRanges: ReadonlyArray<{ s0: number; s1: number }>
): { s0: number; s1: number } | null {
  if (!isFullHeightSolid || wall.kind !== 'outer' || !wall.outwardDir) return null;
  if (
    wall.wallBodySlot === 'tinted_glass' ||
    wall.archetypeId === 'stone_patio' ||
    wall.archetypeId === 'entry_courtyard'
  ) {
    return null;
  }

  // Reserve extra clearance on any wall end abutting a portal archway jamb (0.22T)
  const rawS0 = wall.orientation === 'H' ? wall.x1 : wall.y1;
  const rawS1 = wall.orientation === 'H' ? wall.x2 : wall.y2;
  const forward = rawS1 >= rawS0;
  const archClearMin = (forward ? wall.abutsArchA : wall.abutsArchB) ? COMPOSITE_METRICS.portalJambWidth + 0.14 : 0;
  const archClearMax = (forward ? wall.abutsArchB : wall.abutsArchA) ? COMPOSITE_METRICS.portalJambWidth + 0.14 : 0;
  const clearMin = effMin + archClearMin;
  const clearMax = effMax - archClearMax;
  const availSpan = clearMax - clearMin;
  if (availSpan < 2.15) return null;

  const plugW = Math.min(COMPOSITE_METRICS.blankingPlugWidth, availSpan - 0.35); // up to 2.00T
  const midS = (clearMin + clearMax) * 0.5;
  const pMin = midS - plugW * 0.5;
  const pMax = midS + plugW * 0.5;
  const windowOverlapsSocket = winRanges.some((wr) => wr.s1 > pMin - 0.25 && wr.s0 < pMax + 0.25);

  const isH = wall.orientation === 'H';
  const plugBotZ = COMPOSITE_METRICS.dadoBandHeight; // 1.00T
  const plugTopZ = COMPOSITE_METRICS.archHeight; // 3.20T
  const jambW = 0.11;
  const trimHalfD = halfT + 0.018; // ±0.243T flush with dado relief

  const addPlugBox = (
    slot: MaterialSlotId,
    sA: number,
    sB: number,
    pHalf: number,
    zA: number,
    zB: number,
    inkTop = false
  ) => {
    if (isH) {
      collector.addWorldBox(slot, sA, centerConst - pHalf, zA, sB, centerConst + pHalf, zB, {
        skipBottom: zA <= 0.01,
        inkTop,
      });
    } else {
      collector.addWorldBox(slot, centerConst - pHalf, sA, zA, centerConst + pHalf, sB, zB, {
        skipBottom: zA <= 0.01,
        inkTop,
      });
    }
  };

  // Lower modular portal socket base tie-plate (0.00T..0.24T) sealing unused doorway threshold
  addPlugBox('cut_stone', pMin - 0.04, pMax + 0.04, trimHalfD + 0.008, 0, 0.24, true);

  if (windowOverlapsSocket) {
    // Lower-dado modular joinery seams flanking the sealed 2.00T socket beneath the 1.00T sill
    for (const side of [-1, 1] as const) {
      const faceP = centerConst + side * (trimHalfD + 0.006);
      if (isH) {
        collector.addInkSegment(pMin, faceP, 0.24, pMin, faceP, plugBotZ);
        collector.addInkSegment(pMax, faceP, 0.24, pMax, faceP, plugBotZ);
      } else {
        collector.addInkSegment(faceP, pMin, 0.24, faceP, pMin, plugBotZ);
        collector.addInkSegment(faceP, pMax, 0.24, faceP, pMax, plugBotZ);
      }
    }
    collector.fixtureMetrics.blankingPlugs += 1;
    return null;
  }

  // Full-height windowless modular blanking plug surround (1.00T..3.20T)
  addPlugBox('cut_stone', pMin - 0.04, pMax + 0.04, trimHalfD + 0.008, plugBotZ - 0.04, plugBotZ + 0.05, true);
  addPlugBox('plaster_cap', pMin, pMin + jambW, trimHalfD, plugBotZ + 0.05, plugTopZ - 0.11, false);
  addPlugBox('plaster_cap', pMax - jambW, pMax, trimHalfD, plugBotZ + 0.05, plugTopZ - 0.11, false);
  addPlugBox('plaster_cap', pMin - 0.03, pMax + 0.03, trimHalfD + 0.008, plugTopZ - 0.11, plugTopZ, true);

  for (const side of [-1, 1] as const) {
    const faceP = centerConst + side * (trimHalfD + 0.006);
    if (isH) {
      collector.addInkSegment(pMin, faceP, 0.24, pMin, faceP, plugTopZ);
      collector.addInkSegment(pMax, faceP, 0.24, pMax, faceP, plugTopZ);
      collector.addInkSegment(pMin, faceP, plugTopZ, pMax, faceP, plugTopZ);
    } else {
      collector.addInkSegment(faceP, pMin, 0.24, faceP, pMin, plugTopZ);
      collector.addInkSegment(faceP, pMax, 0.24, faceP, pMax, plugTopZ);
      collector.addInkSegment(faceP, pMin, plugTopZ, faceP, pMax, plugTopZ);
    }
  }

  collector.fixtureMetrics.blankingPlugs += 1;
  return { s0: pMin - 0.06, s1: pMax + 0.06 };
}

export function buildWallSegment3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  junctionKeys: ReadonlySet<string>,
  cornerPostKeys: ReadonlySet<string>,
  isGlassSeam: boolean,
  stubRailingWallIds: ReadonlySet<string>,
  pierKeys: ReadonlySet<string> = cornerPostKeys,
  junctionHeights?: ReadonlyMap<string, number>
): void {
  if (wall.dividerStyle === 'open_slab') return;
  if (wall.dividerStyle === 'low_railing' && stubRailingWallIds.has(wall.id)) return;
  if (wall.wallBodySlot === 'tinted_glass') return;

  const halfT = VISUAL_WALL_HALF_T; // 0.225T (0.45T wall)
  const isH = wall.orientation === 'H';
  const centerConst = isH ? wall.y1 : wall.x1;
  const rawS0 = isH ? wall.x1 : wall.y1;
  const rawS1 = isH ? wall.x2 : wall.y2;
  const sMin = Math.min(rawS0, rawS1);
  const sMax = Math.max(rawS0, rawS1);
  const segLen = Math.max(0.05, sMax - sMin);
  const forward = rawS1 >= rawS0;

  const keyA = junctionVertexKey(wall.x1, wall.y1);
  const keyB = junctionVertexKey(wall.x2, wall.y2);
  const hasPierA = pierKeys.has(keyA);
  const hasPierB = pierKeys.has(keyB);
  const hasJuncA = hasPierA || junctionKeys.has(keyA);
  const hasJuncB = hasPierB || junctionKeys.has(keyB);

  // Patio low railings run full span to their exact endpoint centers so rails & stone curbs
  // seat solidly into both 0.085T wooden newel posts and 0.225T/0.310T masonry piers (zero air gap).
  if (wall.dividerStyle === 'low_railing') {
    buildLowRailingOrTimberBeam3D(
      collector,
      wall,
      centerConst,
      sMin,
      sMax,
      hasJuncA,
      hasJuncB,
      false
    );
    return;
  }

  const trimA = hasPierA ? COMPOSITE_METRICS.pierHalfSize : hasJuncA ? halfT : 0;
  const trimB = hasPierB ? COMPOSITE_METRICS.pierHalfSize : hasJuncB ? halfT : 0;
  const effMin = sMin + (forward ? trimA : trimB);
  const effMax = sMax - (forward ? trimB : trimA);
  if (effMax - effMin < 0.02) return;

  if (wall.dividerStyle === 'timber_beam' || wall.dividerStyle === 'glass_curb') {
    buildLowRailingOrTimberBeam3D(
      collector,
      wall,
      centerConst,
      effMin,
      effMax,
      hasJuncA,
      hasJuncB,
      isGlassSeam || wall.dividerStyle === 'glass_curb'
    );
    return;
  }

  const minEndKey = forward ? keyA : keyB;
  const maxEndKey = forward ? keyB : keyA;
  const minHasJunc = forward ? hasJuncA : hasJuncB;
  const maxHasJunc = forward ? hasJuncB : hasJuncA;
  const minAbutsArch = forward ? wall.abutsArchA : wall.abutsArchB;
  const maxAbutsArch = forward ? wall.abutsArchB : wall.abutsArchA;
  const minJuncH = junctionHeights ? (junctionHeights.get(minEndKey) ?? 0) : minHasJunc ? 4.0 : 0;
  const maxJuncH = junctionHeights ? (junctionHeights.get(maxEndKey) ?? 0) : maxHasJunc ? 4.0 : 0;
  const wallStartH = forward ? wall.heightA : wall.heightB;
  const wallEndH = forward ? wall.heightB : wall.heightA;
  // Only skip vertical wall-body end-caps when a co-height solid masonry pier/seam seals the full height
  const fusedMin = minHasJunc && minJuncH >= wallStartH - 0.08;
  const fusedMax = maxHasJunc && maxJuncH >= wallEndH - 0.08;
  // Eave headers (3.55T..4.00T) are sealed by co-height masonry junctions OR solid abutting archways
  const eaveFusedMin = (minHasJunc && minJuncH >= 3.5) || minAbutsArch;
  const eaveFusedMax = (maxHasJunc && maxJuncH >= 3.5) || maxAbutsArch;

  const sampleZAtS = (s: number): number => {
    const t = forward ? (s - rawS0) / segLen : (rawS0 - s) / segLen;
    return sampleWallSegmentZ(
      Math.max(0, Math.min(1, t)),
      segLen,
      wall.rampAtA,
      wall.rampAtB,
      wall.baseHeight,
      1,
      trimA,
      trimB
    );
  };

  const hasRamp = wall.rampAtA !== 'none' || wall.rampAtB !== 'none';
  const isFullHeightSolid = !wall.isCutaway && !hasRamp && wall.baseHeight >= 3.5;
  const hasContinuousWallPlate =
    isFullHeightSolid &&
    (wall.headerBeam !== null || wall.kind === 'outer' || wall.kind === 'divider');
  const wallBodyCeilingZ = hasContinuousWallPlate ? UNIFORM_WALL_PLATE_BOT_Z : wall.baseHeight;

  const windows: Z3WindowAperture[] =
    !wall.isCutaway && wall.windows.length > 0
      ? [...wall.windows].sort((a, b) => a.centerCoord - b.centerCoord)
      : [];

  const breakSet = new Set<number>([effMin, effMax]);
  if (hasRamp) {
    const netLen = Math.max(0.05, effMax - effMin);
    const hasBothRamps = wall.rampAtA !== 'none' && wall.rampAtB !== 'none';
    const rampLen = Math.min(
      COMPOSITE_METRICS.cutawayRampLength,
      hasBothRamps ? netLen * 0.45 : netLen
    );
    const rampSubdivisions = 12;
    const addRampSamples = (atStartOfSorted: boolean) => {
      for (let i = 1; i <= rampSubdivisions; i++) {
        const d = (rampLen * i) / rampSubdivisions;
        const coord = atStartOfSorted ? effMin + d : effMax - d;
        if (coord > effMin + 1e-4 && coord < effMax - 1e-4) {
          breakSet.add(coord);
        }
      }
    };
    if (wall.rampAtA !== 'none') addRampSamples(forward);
    if (wall.rampAtB !== 'none') addRampSamples(!forward);
  }
  const winRanges: Array<{ s0: number; s1: number; win: Z3WindowAperture }> = [];
  for (const w of windows) {
    const ws0 = Math.max(effMin + 0.08, w.centerCoord - w.widthTiles * 0.5);
    const ws1 = Math.min(effMax - 0.08, w.centerCoord + w.widthTiles * 0.5);
    if (ws1 - ws0 > 0.25) {
      winRanges.push({ s0: ws0, s1: ws1, win: w });
      breakSet.add(ws0);
      breakSet.add(ws1);
    }
  }

  const breaks = Array.from(breakSet).sort((a, b) => a - b);
  const dadoH = COMPOSITE_METRICS.dadoBandHeight;
  const ptWall = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];
  const hostBinormal: [number, number, number] = isH ? [0, 1, 0] : [1, 0, 0];
  const useCurvedTopRibbon = !hasContinuousWallPlate && (wall.isCutaway || hasRamp);

  for (let i = 0; i < breaks.length - 1; i++) {
    const a = breaks[i];
    const b = breaks[i + 1];
    if (b - a < 1e-4) continue;
    const mid = (a + b) * 0.5;
    const rawZ0 = sampleZAtS(a);
    const rawZ1 = sampleZAtS(b);
    const z0 = hasContinuousWallPlate ? Math.min(rawZ0, wallBodyCeilingZ) : rawZ0;
    const z1 = hasContinuousWallPlate ? Math.min(rawZ1, wallBodyCeilingZ) : rawZ1;

    const hitWin = winRanges.find((wr) => mid >= wr.s0 && mid <= wr.s1);
    if (hitWin && Math.min(z0, z1) > hitWin.win.sillZ + hitWin.win.heightTiles + 0.12) {
      const w = hitWin.win;
      const sillZ = w.sillZ;
      const headZ = w.sillZ + w.heightTiles;
      const winSpan = b - a;
      const archRise = Math.min(winSpan * 0.44, w.heightTiles * 0.36);
      const springZ = headZ - archRise;
      const archSteps = 14;

      collector.fixtureMetrics.archedWindows += 1;

      // Lower masonry wall beneath window sill (0.00T..sillZ)
      collector.addWallPrismSlice(
        wall.wallBodySlot,
        wall.wallBodySlot,
        wall.orientation,
        centerConst,
        halfT,
        a,
        b,
        0,
        0,
        sillZ,
        sillZ,
        i === 0 && !fusedMin,
        i === breaks.length - 2 && !fusedMax,
        true,
        false
      );

      // Arched masonry spandrel above window soffit (14 uniform angular segments)
      const archPtsPos: Array<[number, number, number]> = [];
      const archPtsNeg: Array<[number, number, number]> = [];
      for (let k = 0; k < archSteps; k++) {
        const t0 = k / archSteps;
        const t1 = (k + 1) / archSteps;
        const s0 = a + winSpan * t0;
        const s1 = a + winSpan * t1;
        const soffit0 = springZ + Math.sin(Math.PI * t0) * archRise;
        const soffit1 = springZ + Math.sin(Math.PI * t1) * archRise;

        collector.addWallPrismSlice(
          wall.wallBodySlot,
          wall.wallCapSlot,
          wall.orientation,
          centerConst,
          halfT,
          s0,
          s1,
          soffit0,
          soffit1,
          z0,
          z1,
          k === 0,
          k === archSteps - 1,
          true,
          !hasContinuousWallPlate && !useCurvedTopRibbon
        );

        if (k === 0) {
          archPtsPos.push(ptWall(s0, halfT + 0.015, soffit0));
          archPtsNeg.push(ptWall(s0, -halfT - 0.015, soffit0));
        }
        archPtsPos.push(ptWall(s1, halfT + 0.015, soffit1));
        archPtsNeg.push(ptWall(s1, -halfT - 0.015, soffit1));
      }
      // Tier 2 Medium continuous twist-free 3D ink ribbons along both arched window soffit flanks
      collector.addInkRibbonPolyline('medium', archPtsPos, hostBinormal, {
        outwardRefWorld: [0, 0, 1],
        outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
        cornerFaceBias: INK_CORNER_FACE_BIAS,
      });
      collector.addInkRibbonPolyline('medium', archPtsNeg, hostBinormal, {
        outwardRefWorld: [0, 0, 1],
        outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
        cornerFaceBias: -INK_CORNER_FACE_BIAS,
      });

      // Component #16 & #17 — Simplified Arched Window Casing (0.50T deep × 0.11T wide)
      // & Beveled Projecting Window Sill (+0.10T projection; zero corbels, zero keystones)
      const casingW = COMPOSITE_METRICS.windowCasingWidth; // 0.11T
      const casingHalfD = COMPOSITE_METRICS.windowCasingHalfDepth; // 0.250T (0.50T deep)
      const sillProj = COMPOSITE_METRICS.windowSillProjection; // +0.10T past 0.225T wall face
      const addWinBox = (
        slot: MaterialSlotId,
        sA: number,
        sB: number,
        pA: number,
        pB: number,
        zA: number,
        zB: number,
        inkTop = false
      ) => {
        if (isH) {
          collector.addWorldBox(slot, sA, centerConst + pA, zA, sB, centerConst + pB, zB, {
            inkTop,
          });
        } else {
          collector.addWorldBox(slot, centerConst + pA, sA, zA, centerConst + pB, sB, zB, {
            inkTop,
          });
        }
      };

      // #17 Simple beveled projecting sill ledge (+0.10T projection, zero under-sill corbels)
      addWinBox(
        w.frameSlot,
        a - 0.06,
        b + 0.06,
        -halfT - sillProj * 0.78,
        halfT + sillProj * 0.78,
        sillZ - 0.02,
        sillZ + 0.055,
        false
      );
      addWinBox(
        w.frameSlot,
        a - 0.08,
        b + 0.08,
        -halfT - sillProj,
        halfT + sillProj,
        sillZ + 0.055,
        sillZ + 0.105,
        true
      );

      // Clean 0.50T deep × 0.11T wide outer side casings (zero carved crown keystone)
      addWinBox(w.frameSlot, a, a + casingW, -casingHalfD, casingHalfD, sillZ + 0.105, springZ);
      addWinBox(w.frameSlot, b - casingW, b, -casingHalfD, casingHalfD, sillZ + 0.105, springZ);

      // 14-segment arched head casing ring (0.50T deep × 0.11T thick)
      for (let k = 0; k < archSteps; k++) {
        const t0 = k / archSteps;
        const t1 = (k + 1) / archSteps;
        const s0 = a + winSpan * t0;
        const s1 = a + winSpan * t1;
        const soffit0 = springZ + Math.sin(Math.PI * t0) * archRise;
        const soffit1 = springZ + Math.sin(Math.PI * t1) * archRise;
        collector.addWallPrismSlice(
          w.frameSlot,
          w.frameSlot,
          wall.orientation,
          centerConst,
          casingHalfD,
          s0,
          s1,
          Math.max(sillZ + 0.105, soffit0 - casingW),
          Math.max(sillZ + 0.105, soffit1 - casingW),
          soffit0 + 0.01,
          soffit1 + 0.01,
          false,
          false,
          false,
          false
        );
      }

      // Thickened 0.09T primary cross-mullions (1 vertical + 1 transom; zero decorative sub-tracery)
      const mulHalf = COMPOSITE_METRICS.windowMullionWidth * 0.5; // 0.045T (0.09T wide)
      const mulDepthHalf = 0.085;
      const transomZ = springZ - 0.02;
      addWinBox(
        w.mullionSlot,
        mid - mulHalf,
        mid + mulHalf,
        -mulDepthHalf,
        mulDepthHalf,
        sillZ + 0.105,
        headZ - casingW * 0.75
      );
      addWinBox(
        w.mullionSlot,
        a + casingW,
        b - casingW,
        -mulDepthHalf,
        mulDepthHalf,
        transomZ - mulHalf,
        transomZ + mulHalf
      );

      // Translucent arched window glass pane (14 segments matching soffit chord exactly)
      const gS0 = a + casingW * 0.85;
      const gS1 = b - casingW * 0.85;
      const gSpan = Math.max(0.1, gS1 - gS0);
      const glassBotZ = sillZ + 0.105;
      const nPos: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
      const nNeg: [number, number, number] = isH ? [0, 0, -1] : [-1, 0, 0];
      for (let k = 0; k < archSteps; k++) {
        const t0 = k / archSteps;
        const t1 = (k + 1) / archSteps;
        const gs0 = gS0 + gSpan * t0;
        const gs1 = gS0 + gSpan * t1;
        const top0 = Math.max(glassBotZ + 0.05, springZ + Math.sin(Math.PI * t0) * (archRise - 0.04));
        const top1 = Math.max(glassBotZ + 0.05, springZ + Math.sin(Math.PI * t1) * (archRise - 0.04));
        collector.addAuxWorldQuad(
          'windowGlass',
          ptWall(gs0, 0.018, glassBotZ),
          ptWall(gs1, 0.018, glassBotZ),
          ptWall(gs1, 0.018, top1),
          ptWall(gs0, 0.018, top0),
          nPos
        );
        collector.addAuxWorldQuad(
          'windowGlass',
          ptWall(gs1, -0.018, glassBotZ),
          ptWall(gs0, -0.018, glassBotZ),
          ptWall(gs0, -0.018, top0),
          ptWall(gs1, -0.018, top1),
          nNeg
        );
      }
    } else {
      const capStart =
        (i === 0 && !fusedMin) || winRanges.some((wr) => Math.abs(wr.s1 - a) < 1e-3);
      const capEnd =
        (i === breaks.length - 2 && !fusedMax) || winRanges.some((wr) => Math.abs(wr.s0 - b) < 1e-3);
      const isExposedStart = i === 0 && !fusedMin;
      const isExposedEnd = i === breaks.length - 2 && !fusedMax;
      // Component #8 — Solid enclosed cutaway cross-section caps (top & exposed vertical ends)
      collector.addWallPrismSlice(
        wall.wallBodySlot,
        wall.wallCapSlot,
        wall.orientation,
        centerConst,
        halfT,
        a,
        b,
        0,
        0,
        z0,
        z1,
        capStart,
        capEnd,
        true,
        !hasContinuousWallPlate && !useCurvedTopRibbon,
        isExposedStart || isExposedEnd ? wall.wallCapSlot : wall.wallBodySlot,
        isExposedStart || isExposedEnd,
        wall.isCutaway || hasRamp || isExposedStart || isExposedEnd ? 'heavy' : 'medium'
      );
    }

    // Component #7 & #12 — Flat Lower Dado Band (0.00T–1.00T, +0.018T flush relief -> ±0.243T)
    // Runs cleanly across rear walls, S-curve cutaway walls, and BOTH faces of shared partitions.
    const dadoRelief = COMPOSITE_METRICS.dadoFaceRelief; // 0.018T
    const dadoTop = Math.min(dadoH, Math.min(z0, z1) - 0.1);
    if (wall.kind === 'outer' && wall.outwardDir && wall.exteriorDadoSlot !== wall.wallBodySlot) {
      if (dadoTop > 0.1) {
        const outSign = wall.outwardDir === 'S' || wall.outwardDir === 'E' ? 1 : -1;
        const p0 = outSign > 0 ? halfT : -halfT - dadoRelief;
        const p1 = outSign > 0 ? halfT + dadoRelief : -halfT;
        if (isH) {
          collector.addWorldBox(wall.exteriorDadoSlot, a, centerConst + p0, 0, b, centerConst + p1, dadoTop, {
            skipBottom: true,
          });
          collector.addInkSegment(
            a,
            centerConst + (outSign > 0 ? p1 : p0),
            dadoTop,
            b,
            centerConst + (outSign > 0 ? p1 : p0),
            dadoTop
          );
        } else {
          collector.addWorldBox(wall.exteriorDadoSlot, centerConst + p0, a, 0, centerConst + p1, b, dadoTop, {
            skipBottom: true,
          });
          collector.addInkSegment(
            centerConst + (outSign > 0 ? p1 : p0),
            a,
            dadoTop,
            centerConst + (outSign > 0 ? p1 : p0),
            b,
            dadoTop
          );
        }
      }
    }

    // Interior lower dado band (0.00T–1.00T, ±0.243T) + Z5 floor-contact AO strip (chair rails stripped)
    const trimTop = Math.min(CONTINUOUS_BASEBOARD_H, Math.min(z0, z1) - 0.1);
    if (trimTop > 0.08) {
      const sides: Array<1 | -1> =
        wall.kind === 'divider'
          ? [-1, 1]
          : wall.outwardDir === 'S' || wall.outwardDir === 'E'
            ? [-1]
            : [1];
      const baseboardSlot: MaterialSlotId =
        wall.interiorBaseboardSlot === wall.wallBodySlot ? 'terracotta_brick' : wall.interiorBaseboardSlot;
      for (const side of sides) {
        const p0 = side > 0 ? halfT : -halfT - dadoRelief;
        const p1 = side > 0 ? halfT + dadoRelief : -halfT;
        if (isH) {
          collector.addWorldBox(baseboardSlot, a, centerConst + p0, 0, b, centerConst + p1, trimTop, {
            skipBottom: true,
          });
          collector.addInkSegment(
            a,
            centerConst + (side > 0 ? p1 : p0),
            trimTop,
            b,
            centerConst + (side > 0 ? p1 : p0),
            trimTop
          );
        } else {
          collector.addWorldBox(baseboardSlot, centerConst + p0, a, 0, centerConst + p1, b, trimTop, {
            skipBottom: true,
          });
          collector.addInkSegment(
            centerConst + (side > 0 ? p1 : p0),
            a,
            trimTop,
            centerConst + (side > 0 ? p1 : p0),
            b,
            trimTop
          );
        }
        collector.addBaseboardAoStrip(wall.orientation, centerConst, halfT + dadoRelief, a, b, side, 0.36);
      }
    }
  }

  // Tier 1 Heavy continuous twist-free 3D ink ribbons along S-curve cutaway wall profiles (#8 / §5)
  if (useCurvedTopRibbon && breaks.length >= 2) {
    const topPos: Array<[number, number, number]> = [];
    const topNeg: Array<[number, number, number]> = [];
    for (let i = 0; i < breaks.length; i++) {
      const s = breaks[i];
      const z = sampleZAtS(s);
      topPos.push(ptWall(s, halfT, z));
      topNeg.push(ptWall(s, -halfT, z));
    }
    collector.addInkRibbonPolyline('heavy', topPos, hostBinormal, {
      outwardRefWorld: [0, 0, 1],
      outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
      cornerFaceBias: INK_CORNER_FACE_BIAS,
    });
    collector.addInkRibbonPolyline('heavy', topNeg, hostBinormal, {
      outwardRefWorld: [0, 0, 1],
      outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
      cornerFaceBias: -INK_CORNER_FACE_BIAS,
    });
  }

  // Component #14 — Continuous Wall Coping & Eave Header Beam (0.54T wide ±0.270T × 0.45T tall 3.55T–4.00T)
  if (hasContinuousWallPlate) {
    const eaveHalf = COMPOSITE_METRICS.eaveHeaderHalfWidth; // 0.270T (+0.045T proud of 0.45T wall)
    const beamSlot: MaterialSlotId = wall.headerBeam?.slotId ?? 'umber_timber';
    if (isH) {
      collector.addWorldBox(
        beamSlot,
        effMin,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipW: eaveFusedMin, skipE: eaveFusedMax, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.006;
      collector.addInkSegment(effMin, centerConst - eaveHalf, iz, effMax, centerConst - eaveHalf, iz, 'heavy');
      collector.addInkSegment(effMin, centerConst + eaveHalf, iz, effMax, centerConst + eaveHalf, iz, 'heavy');
      if (!eaveFusedMin) {
        collector.addInkSegment(effMin, centerConst - eaveHalf, iz, effMin, centerConst + eaveHalf, iz, 'heavy');
      }
      if (!eaveFusedMax) {
        collector.addInkSegment(effMax, centerConst - eaveHalf, iz, effMax, centerConst + eaveHalf, iz, 'heavy');
      }
      collector.addInkSegment(
        effMin,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        'medium'
      );
      collector.addInkSegment(
        effMin,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        'medium'
      );
    } else {
      collector.addWorldBox(
        beamSlot,
        centerConst - eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipN: eaveFusedMin, skipS: eaveFusedMax, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.006;
      collector.addInkSegment(centerConst - eaveHalf, effMin, iz, centerConst - eaveHalf, effMax, iz, 'heavy');
      collector.addInkSegment(centerConst + eaveHalf, effMin, iz, centerConst + eaveHalf, effMax, iz, 'heavy');
      if (!eaveFusedMin) {
        collector.addInkSegment(centerConst - eaveHalf, effMin, iz, centerConst + eaveHalf, effMin, iz, 'heavy');
      }
      if (!eaveFusedMax) {
        collector.addInkSegment(centerConst - eaveHalf, effMax, iz, centerConst + eaveHalf, effMax, iz, 'heavy');
      }
      collector.addInkSegment(
        centerConst - eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst - eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z,
        'medium'
      );
      collector.addInkSegment(
        centerConst + eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z,
        'medium'
      );
    }
  }

  // Component #22 — Module Joinery & Blanking Plugs sealing unused centered 2.00T portal sockets
  // Emitted before station rails so brass utility rails cleanly avoid full-height blanking plug frames.
  const centeredPlugRange = buildModuleBlankingPlug3D(
    collector,
    wall,
    centerConst,
    halfT,
    effMin,
    effMax,
    isFullHeightSolid,
    winRanges
  );
  const railObstructedRanges = centeredPlugRange
    ? [...winRanges, centeredPlugRange].sort((a, b) => a.s0 - b.s0)
    : winRanges;

  // Component #21 — Station Toe-Kick Plinths & Wall Rails (aligned to canonical 0.45T wall face)
  buildStationToeKickAndWallRails3D(
    collector,
    wall,
    centerConst,
    halfT,
    effMin,
    effMax,
    isFullHeightSolid,
    railObstructedRanges
  );

  // Component #20 — Simplified Geometric Wall Sconces + Warm Glow Pools (hidden on cutaway faces)
  if (
    isFullHeightSolid &&
    wall.kind === 'outer' &&
    wall.outwardDir &&
    effMax - effMin >= 1.9
  ) {
    const inSign: 1 | -1 = wall.outwardDir === 'S' || wall.outwardDir === 'E' ? -1 : 1;
    const midS = (effMin + effMax) * 0.5;
    const candidateS: number[] = [];
    if (winRanges.length > 0) {
      for (const wr of winRanges) {
        candidateS.push(wr.s0 - 0.52);
        candidateS.push(wr.s1 + 0.52);
      }
    } else if (centeredPlugRange) {
      // Flank the sealed 2.00T modular blanking plug cleanly
      candidateS.push(centeredPlugRange.s0 - 0.36);
      candidateS.push(centeredPlugRange.s1 + 0.36);
    } else {
      candidateS.push(midS);
    }

    const placedS: number[] = [];
    for (const s of candidateS) {
      if (s < effMin + 0.45 || s > effMax - 0.45) continue;
      if (sampleZAtS(s) < 3.45) continue;
      if (winRanges.some((wr) => s >= wr.s0 - 0.3 && s <= wr.s1 + 0.3)) continue;
      if (placedS.some((ps) => Math.abs(ps - s) < 2.2)) continue;
      placedS.push(s);
      buildWallBrassSconce3D(collector, wall, centerConst, halfT, s, effMin, effMax, inSign, placedS.length);
    }
  }
}

export function buildClosingDoor3D(
  collector: MeshBatchCollector,
  arch: Pick<Z3ArchwayOpening, 'orientation' | 'x1' | 'y1'>,
  openS0: number,
  openS1: number,
  springZ: number,
  archRise: number,
  isFullArched: boolean
): void {
  const isH = arch.orientation === 'H';
  const centerConst = isH ? arch.y1 : arch.x1;
  const openSpan = Math.max(0.4, openS1 - openS0);
  const doorHalfT = 0.055;
  const midS = (openS0 + openS1) * 0.5;
  const pt = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];

  if (isFullArched) {
    const steps = 8;
    const nPos: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
    const nNeg: [number, number, number] = isH ? [0, 0, -1] : [-1, 0, 0];
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const a0 = openS0 + openSpan * t0;
      const a1 = openS0 + openSpan * t1;
      const top0 = springZ + Math.sin(Math.PI * t0) * archRise;
      const top1 = springZ + Math.sin(Math.PI * t1) * archRise;
      collector.addAuxWorldQuad(
        'closingDoor',
        pt(a0, doorHalfT, 0.02),
        pt(a1, doorHalfT, 0.02),
        pt(a1, doorHalfT, top1),
        pt(a0, doorHalfT, top0),
        nPos
      );
      collector.addAuxWorldQuad(
        'closingDoor',
        pt(a1, -doorHalfT, 0.02),
        pt(a0, -doorHalfT, 0.02),
        pt(a0, -doorHalfT, top0),
        pt(a1, -doorHalfT, top1),
        nNeg
      );
      collector.addAuxWorldQuad(
        'closingDoor',
        pt(a0, -doorHalfT, top0),
        pt(a0, doorHalfT, top0),
        pt(a1, doorHalfT, top1),
        pt(a1, -doorHalfT, top1),
        [0, 1, 0]
      );
    }
  } else {
    const doorTopZ = 1.48;
    collector.addAuxWorldBox(
      'closingDoor',
      isH ? openS0 : centerConst - doorHalfT,
      isH ? centerConst - doorHalfT : openS0,
      0.02,
      isH ? openS1 : centerConst + doorHalfT,
      isH ? centerConst + doorHalfT : openS1,
      doorTopZ,
      { skipBottom: true }
    );
  }

  const signHalfW = Math.min(0.46, openSpan * 0.34);
  const signBotZ = isFullArched ? 1.42 : 0.72;
  const signTopZ = signBotZ + 0.44;
  const signPerp = doorHalfT + 0.026;
  const nPos: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
  const nNeg: [number, number, number] = isH ? [0, 0, -1] : [-1, 0, 0];
  const signUvs: [[number, number], [number, number], [number, number], [number, number]] = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  collector.addAuxWorldQuad(
    'closingDoorSign',
    pt(midS - signHalfW, signPerp, signBotZ),
    pt(midS + signHalfW, signPerp, signBotZ),
    pt(midS + signHalfW, signPerp, signTopZ),
    pt(midS - signHalfW, signPerp, signTopZ),
    nPos,
    signUvs
  );
  collector.addAuxWorldQuad(
    'closingDoorSign',
    pt(midS + signHalfW, -signPerp, signBotZ),
    pt(midS - signHalfW, -signPerp, signBotZ),
    pt(midS - signHalfW, -signPerp, signTopZ),
    pt(midS + signHalfW, -signPerp, signTopZ),
    nNeg,
    signUvs
  );
}

export function buildArchway3D(
  collector: MeshBatchCollector,
  arch: Z3ArchwayOpening,
  junctionKeys: ReadonlySet<string>,
  isGlassSeam: boolean,
  activeRailingVertexKeys: ReadonlySet<string>,
  pierKeys: ReadonlySet<string> = junctionKeys
): void {
  const isH = arch.orientation === 'H';
  const centerConst = isH ? arch.y1 : arch.x1;
  const halfT = VISUAL_WALL_HALF_T; // 0.225T (0.45T wall)
  const rawS0 = isH ? arch.x1 : arch.y1;
  const rawS1 = isH ? arch.x2 : arch.y2;
  const forward = rawS1 >= rawS0;
  const sMin = Math.min(rawS0, rawS1);
  const sMax = Math.max(rawS0, rawS1);

  const keyA = junctionVertexKey(arch.x1, arch.y1);
  const keyB = junctionVertexKey(arch.x2, arch.y2);
  const hasPierA = pierKeys.has(keyA);
  const hasPierB = pierKeys.has(keyB);
  const hasJuncA = hasPierA || junctionKeys.has(keyA);
  const hasJuncB = hasPierB || junctionKeys.has(keyB);
  const trimA = hasPierA ? COMPOSITE_METRICS.pierHalfSize : hasJuncA ? halfT : 0;
  const trimB = hasPierB ? COMPOSITE_METRICS.pierHalfSize : hasJuncB ? halfT : 0;
  const effMin = sMin + (forward ? trimA : trimB);
  const effMax = sMax - (forward ? trimB : trimA);
  const span = Math.max(0.4, effMax - effMin);
  const jambW = COMPOSITE_METRICS.portalJambWidth; // 0.22T
  const frameHalfD = COMPOSITE_METRICS.portalFrameHalfDepth; // 0.260T (0.52T deep)

  if (arch.dividerStyle === 'open_slab') {
    if (arch.isEntranceDoor) {
      buildClosingDoor3D(collector, arch, effMin, effMax, 1.48, 0.36, true);
    }
    return;
  }

  if (arch.dividerStyle === 'low_railing') {
    const h = COMPOSITE_METRICS.openRailingHeight + 0.08;
    // Place gate newel posts at exact raw endpoints so they weld & deduplicate cleanly with
    // abutting railing segments (zero double-jammed posts and zero railing air gaps).
    if (activeRailingVertexKeys.has(keyA) && !hasJuncA) {
      addMergedRailingNewelPost(collector, arch.x1, arch.y1, h);
    }
    if (activeRailingVertexKeys.has(keyB) && !hasJuncB) {
      addMergedRailingNewelPost(collector, arch.x2, arch.y2, h);
    }
    return;
  }

  if (arch.dividerStyle === 'timber_beam') {
    const beamSlot: MaterialSlotId = isGlassSeam ? 'sage_metal' : 'umber_timber';
    const bHalf = isGlassSeam ? 0.068 : COMPOSITE_METRICS.eaveHeaderHalfWidth;
    const beamBot = isGlassSeam ? UNIFORM_WALL_PLATE_TOP_Z - 0.16 : UNIFORM_WALL_PLATE_BOT_Z;
    collector.addWorldBox(
      beamSlot,
      isH ? effMin : centerConst - bHalf,
      isH ? centerConst - bHalf : effMin,
      beamBot,
      isH ? effMax : centerConst + bHalf,
      isH ? centerConst + bHalf : effMax,
      UNIFORM_WALL_PLATE_TOP_Z,
      { inkTop: true }
    );
    return;
  }

  const dadoRelief = COMPOSITE_METRICS.dadoFaceRelief;
  const addJambBaseboard = (a: number, b: number, maxZ: number) => {
    const trimTop = Math.min(CONTINUOUS_BASEBOARD_H, maxZ - 0.1);
    if (trimTop <= 0.08 || arch.isGlassPortal || b - a < 0.02) return;
    const sides: Array<1 | -1> = !arch.isEntranceDoor
      ? [-1, 1]
      : arch.outwardDir === 'S' || arch.outwardDir === 'E'
        ? [-1]
        : [1];
    const dadoSlot: MaterialSlotId =
      arch.interiorBaseboardSlot === arch.wallBodySlot ? 'terracotta_brick' : arch.interiorBaseboardSlot;
    for (const side of sides) {
      const p0 = side > 0 ? halfT : -halfT - dadoRelief;
      const p1 = side > 0 ? halfT + dadoRelief : -halfT;
      if (isH) {
        collector.addWorldBox(
          dadoSlot,
          a,
          centerConst + p0,
          0,
          b,
          centerConst + p1,
          trimTop,
          { skipBottom: true }
        );
      } else {
        collector.addWorldBox(
          dadoSlot,
          centerConst + p0,
          a,
          0,
          centerConst + p1,
          b,
          trimTop,
          { skipBottom: true }
        );
      }
      collector.addBaseboardAoStrip(arch.orientation, centerConst, halfT + dadoRelief, a, b, side, 0.36);
    }
  };

  if (arch.isCutaway || arch.wallHeight <= COMPOSITE_METRICS.wallHeightCutaway + 0.25) {
    const lowH = Math.min(arch.wallHeight, COMPOSITE_METRICS.wallHeightCutaway);
    const stubW = Math.min(jambW, span * 0.2);
    collector.addWallPrismSlice(
      arch.wallBodySlot,
      arch.wallCapSlot,
      arch.orientation,
      centerConst,
      halfT,
      effMin,
      effMin + stubW,
      0,
      0,
      lowH,
      lowH,
      false,
      true,
      true,
      true,
      arch.wallCapSlot,
      true,
      'heavy'
    );
    collector.addWallPrismSlice(
      arch.wallBodySlot,
      arch.wallCapSlot,
      arch.orientation,
      centerConst,
      halfT,
      effMax - stubW,
      effMax,
      0,
      0,
      lowH,
      lowH,
      true,
      false,
      true,
      true,
      arch.wallCapSlot,
      true,
      'heavy'
    );
    addJambBaseboard(effMin, effMin + stubW, lowH);
    addJambBaseboard(effMax - stubW, effMax, lowH);
    if (arch.isEntranceDoor) {
      buildClosingDoor3D(collector, arch, effMin + stubW, effMax - stubW, lowH + 0.25, 0, false);
    }
    return;
  }

  // Component #11 — Clean Portal Doorway Arch Frame (0.52T deep, 0.22T jamb, clear 2.00T opening, 3.20T apex, zero keystones)
  const hasUniformPlate = !arch.isGlassPortal && arch.wallHeight >= 3.5;
  const bodyTopZ = hasUniformPlate ? UNIFORM_WALL_PLATE_BOT_Z : arch.wallHeight;
  const openS0 = effMin;
  const openS1 = effMax;
  const openSpan = Math.max(0.4, openS1 - openS0);
  const springZ = Math.min(arch.springZ, arch.archHeight - 0.15); // 2.25T
  const crownZ = Math.min(arch.archHeight, bodyTopZ - 0.15); // 3.20T
  const archRise = Math.max(0.15, crownZ - springZ);
  const bodySlot = arch.isGlassPortal ? arch.structuralFrameSlot : arch.wallBodySlot;
  const trimSlot: MaterialSlotId = arch.isGlassPortal
    ? arch.structuralFrameSlot
    : arch.isEntranceDoor
      ? 'cut_stone'
      : 'plaster_cap';

  // Spandrel wall above the clear 2.00T arch opening (z = soffit .. bodyTopZ 3.55T)
  const archSteps = 14;
  const pt = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];
  const archHostBinormal: [number, number, number] = isH ? [0, 1, 0] : [1, 0, 0];
  const portalArchPos: Array<[number, number, number]> = [];
  const portalArchNeg: Array<[number, number, number]> = [];

  const nPosArch: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
  const nNegArch: [number, number, number] = isH ? [0, 0, -1] : [-1, 0, 0];
  const outerS0 = openS0 - jambW;
  const outerS1 = openS1 + jambW;
  const outerSpan = outerS1 - outerS0;
  const outerRise = Math.min(bodyTopZ - springZ, archRise + 0.18);

  for (let i = 0; i < archSteps; i++) {
    const t0 = i / archSteps;
    const t1 = (i + 1) / archSteps;
    const a0 = openS0 + openSpan * t0;
    const a1 = openS0 + openSpan * t1;
    const soffit0 = springZ + Math.sin(Math.PI * t0) * archRise;
    const soffit1 = springZ + Math.sin(Math.PI * t1) * archRise;

    const oa0 = outerS0 + outerSpan * t0;
    const oa1 = outerS0 + outerSpan * t1;
    const extrados0 = Math.min(bodyTopZ, springZ + Math.sin(Math.PI * t0) * outerRise);
    const extrados1 = Math.min(bodyTopZ, springZ + Math.sin(Math.PI * t1) * outerRise);

    collector.addWallPrismSlice(
      bodySlot,
      arch.wallCapSlot,
      arch.orientation,
      centerConst,
      halfT,
      a0,
      a1,
      soffit0,
      soffit1,
      bodyTopZ,
      bodyTopZ,
      false,
      false,
      true,
      !hasUniformPlate
    );

    // Continuous radial portal arch surround band (0.52T deep ±0.260T, meeting the 0.22T jamb
    // piers flush at springZ with zero rectangular step or notched springline).
    collector.addWorldQuad(
      trimSlot,
      pt(a0, frameHalfD, soffit0),
      pt(a1, frameHalfD, soffit1),
      pt(oa1, frameHalfD, extrados1),
      pt(oa0, frameHalfD, extrados0),
      nPosArch
    );
    collector.addWorldQuad(
      trimSlot,
      pt(a1, -frameHalfD, soffit1),
      pt(a0, -frameHalfD, soffit0),
      pt(oa0, -frameHalfD, extrados0),
      pt(oa1, -frameHalfD, extrados1),
      nNegArch
    );
    // Outer extrados edge thickness & inner intrados soffit thickness
    const extDx = oa1 - oa0;
    const extDz = extrados1 - extrados0;
    const extLen = Math.hypot(extDx, extDz) || 1;
    const extNormS = -extDz / extLen;
    const extNormZ = extDx / extLen;
    const nExt: [number, number, number] = isH
      ? [extNormS, extNormZ, 0]
      : [0, extNormZ, extNormS];
    collector.addWorldQuad(
      trimSlot,
      pt(oa0, -frameHalfD, extrados0),
      pt(oa0, frameHalfD, extrados0),
      pt(oa1, frameHalfD, extrados1),
      pt(oa1, -frameHalfD, extrados1),
      nExt
    );
    collector.addWorldQuad(
      trimSlot,
      pt(a0, frameHalfD, soffit0),
      pt(a0, -frameHalfD, soffit0),
      pt(a1, -frameHalfD, soffit1),
      pt(a1, frameHalfD, soffit1),
      [0, -1, 0]
    );

    if (i === 0) {
      portalArchPos.push(pt(a0, frameHalfD + 0.012, soffit0));
      portalArchNeg.push(pt(a0, -frameHalfD - 0.012, soffit0));
    }
    portalArchPos.push(pt(a1, frameHalfD + 0.012, soffit1));
    portalArchNeg.push(pt(a1, -frameHalfD - 0.012, soffit1));
  }
  // Tier 2 Medium continuous twist-free 3D ink ribbons along portal archway soffits
  collector.addInkRibbonPolyline('medium', portalArchPos, archHostBinormal, {
    outwardRefWorld: [0, 0, 1],
    outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
    cornerFaceBias: INK_CORNER_FACE_BIAS,
  });
  collector.addInkRibbonPolyline('medium', portalArchNeg, archHostBinormal, {
    outwardRefWorld: [0, 0, 1],
    outwardBias: INK_OUTWARD_CLEARANCE_BIAS,
    cornerFaceBias: -INK_CORNER_FACE_BIAS,
  });

  // Flanking 0.22T × 0.52T portal jamb casings seated cleanly outside the 2.00T clear opening
  // and welded flush at z = springZ to the radial arch surround band.
  const jambLeft0 = openS0 - jambW;
  const jambLeft1 = openS0 + 0.01;
  const jambRight0 = openS1 - 0.01;
  const jambRight1 = openS1 + jambW;
  if (isH) {
    collector.addWorldBox(
      trimSlot,
      jambLeft0,
      centerConst - frameHalfD,
      0,
      jambLeft1,
      centerConst + frameHalfD,
      springZ,
      { skipBottom: true, skipTop: true }
    );
    collector.addWorldBox(
      trimSlot,
      jambRight0,
      centerConst - frameHalfD,
      0,
      jambRight1,
      centerConst + frameHalfD,
      springZ,
      { skipBottom: true, skipTop: true }
    );
  } else {
    collector.addWorldBox(
      trimSlot,
      centerConst - frameHalfD,
      jambLeft0,
      0,
      centerConst + frameHalfD,
      jambLeft1,
      springZ,
      { skipBottom: true, skipTop: true }
    );
    collector.addWorldBox(
      trimSlot,
      centerConst - frameHalfD,
      jambRight0,
      0,
      centerConst + frameHalfD,
      jambRight1,
      springZ,
      { skipBottom: true, skipTop: true }
    );
  }

  for (const s of [openS0, openS1]) {
    for (const side of [frameHalfD + 0.012, -frameHalfD - 0.012]) {
      const bot = pt(s, side, 0.02);
      const top = pt(s, side, springZ);
      collector.addInkSegment(bot[0], bot[1], bot[2], top[0], top[1], top[2]);
    }
  }

  // Component #14 — Continuous 0.54T × 0.45T Eave Header spanning seamlessly above the portal
  if (hasUniformPlate && span > 0.2) {
    const eaveHalf = COMPOSITE_METRICS.eaveHeaderHalfWidth; // 0.270T
    const plateSlot: MaterialSlotId = arch.headerBeam?.slotId ?? 'umber_timber';
    if (isH) {
      collector.addWorldBox(
        plateSlot,
        effMin,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipW: true, skipE: true, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(effMin, centerConst - eaveHalf, iz, effMax, centerConst - eaveHalf, iz);
      collector.addInkSegment(effMin, centerConst + eaveHalf, iz, effMax, centerConst + eaveHalf, iz);
      collector.addInkSegment(
        effMin,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst - eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z
      );
      collector.addInkSegment(
        effMin,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + eaveHalf,
        UNIFORM_WALL_PLATE_BOT_Z
      );
    } else {
      collector.addWorldBox(
        plateSlot,
        centerConst - eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipN: true, skipS: true, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(centerConst - eaveHalf, effMin, iz, centerConst - eaveHalf, effMax, iz);
      collector.addInkSegment(centerConst + eaveHalf, effMin, iz, centerConst + eaveHalf, effMax, iz);
      collector.addInkSegment(
        centerConst - eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst - eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z
      );
      collector.addInkSegment(
        centerConst + eaveHalf,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + eaveHalf,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z
      );
    }
  }

  if (arch.isEntranceDoor || arch.isClosingDoorArch) {
    buildClosingDoor3D(collector, arch, openS0, openS1, springZ, archRise, true);
  }
}
