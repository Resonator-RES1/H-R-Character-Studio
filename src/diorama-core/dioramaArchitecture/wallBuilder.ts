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
  COMPOSITE_METRICS,
  CompiledCompositeScene,
  HALF_WALL_THICKNESS,
  Z2WallSegment,
  Z3ArchwayOpening,
  Z3WindowAperture,
  sampleWallSegmentZ,
} from './compositeCompiler';
import type { MaterialSlotId } from '../dioramaMaterials/slots';
import {
  CONTINUOUS_BASEBOARD_H,
  MeshBatchCollector,
  UNIFORM_WALL_PLATE_BOT_Z,
  UNIFORM_WALL_PLATE_TOP_Z,
  VISUAL_WALL_HALF_T,
  junctionVertexKey,
} from './meshCollector';
import {
  addChamferedCutawayEndPost3D,
  addMergedRailingNewelPost,
  buildKneeBraces3D,
  buildLowRailingOrTimberBeam3D,
} from './timberBuilder';

export function buildFoundationPlinthAndSteps3D(
  collector: MeshBatchCollector,
  scene: CompiledCompositeScene
): void {
  const zGround = -COMPOSITE_METRICS.plinthHeight; // -0.50
  const zTerraBot = -0.22;
  const zWoodBot = -0.07;
  const zFloor = 0.0;

  for (const loop of scene.z0.perimeterLoops) {
    for (const seg of loop.segments) {
      const nx = seg.outwardDir === 'E' ? 1 : seg.outwardDir === 'W' ? -1 : 0;
      const nz = seg.outwardDir === 'S' ? 1 : seg.outwardDir === 'N' ? -1 : 0;
      const outN: [number, number, number] = [nx, 0, nz];
      const footRecess = 0.042;
      const footTopAx = seg.topA.x - nx * footRecess;
      const footTopAy = seg.topA.y - nz * footRecess;
      const footTopBx = seg.topB.x - nx * footRecess;
      const footTopBy = seg.topB.y - nz * footRecess;
      const footBotAx = seg.botA.x - nx * footRecess;
      const footBotAy = seg.botA.y - nz * footRecess;
      const footBotBx = seg.botB.x - nx * footRecess;
      const footBotBy = seg.botB.y - nz * footRecess;

      // Tier 1: Recessed, chiseled #B6AEA0 stone footing (zGround .. zTerraBot)
      collector.addWorldQuad(
        'cut_stone',
        [footBotAx, footBotAy, zGround],
        [footBotBx, footBotBy, zGround],
        [footTopBx, footTopBy, zTerraBot],
        [footTopAx, footTopAy, zTerraBot],
        outN
      );
      // Subtle overhanging plinth soffit lip between terracotta band and recessed stone footing
      collector.addWorldQuad(
        'terracotta_brick',
        [seg.topA.x, seg.topA.y, zTerraBot],
        [seg.topB.x, seg.topB.y, zTerraBot],
        [footTopBx, footTopBy, zTerraBot],
        [footTopAx, footTopAy, zTerraBot],
        [0, -1, 0]
      );

      // Tier 2: Continuous terracotta brick plinth band (zTerraBot .. zWoodBot)
      collector.addWorldQuad(
        'terracotta_brick',
        [seg.topA.x, seg.topA.y, zTerraBot],
        [seg.topB.x, seg.topB.y, zTerraBot],
        [seg.topB.x, seg.topB.y, zWoodBot],
        [seg.topA.x, seg.topA.y, zWoodBot],
        outN
      );

      // Tier 3: Exposed wood floor trim lip (zWoodBot .. zFloor)
      collector.addWorldQuad(
        'umber_timber',
        [seg.topA.x, seg.topA.y, zWoodBot],
        [seg.topB.x, seg.topB.y, zWoodBot],
        [seg.topB.x, seg.topB.y, zFloor],
        [seg.topA.x, seg.topA.y, zFloor],
        outN
      );

      // Top rim bridging plinth outer rim to floor slab
      collector.addWorldQuad(
        seg.isCameraFront ? 'umber_timber' : 'cut_stone',
        [seg.inA.x, seg.inA.y, zFloor],
        [seg.inB.x, seg.inB.y, zFloor],
        [seg.topB.x, seg.topB.y, zFloor],
        [seg.topA.x, seg.topA.y, zFloor],
        [0, 1, 0]
      );

      // Crisp #2B1B17 espresso-ink exposed floor-slab rim, terracotta plinth drip line & stone footing base
      collector.addInkSegment(seg.topA.x, seg.topA.y, zFloor + 0.008, seg.topB.x, seg.topB.y, zFloor + 0.008);
      collector.addInkSegment(seg.topA.x, seg.topA.y, zTerraBot, seg.topB.x, seg.topB.y, zTerraBot);
      collector.addInkSegment(footBotAx, footBotAy, zGround + 0.01, footBotBx, footBotBy, zGround + 0.01);
      if (seg.convexA) {
        collector.addInkSegment(footBotAx, footBotAy, zGround, footTopAx, footTopAy, zTerraBot);
        collector.addInkSegment(seg.topA.x, seg.topA.y, zTerraBot, seg.topA.x, seg.topA.y, zFloor);
      }
    }
  }

  // Z0 Stepped stone entrance stairs descending flush from entrance doorway to ground
  const steps = scene.z0.entranceSteps;
  if (steps) {
    const ux = steps.outwardDir === 'E' ? 1 : steps.outwardDir === 'W' ? -1 : 0;
    const uy = steps.outwardDir === 'S' ? 1 : steps.outwardDir === 'N' ? -1 : 0;
    const isH = steps.orientation === 'H';
    const baseOut = HALF_WALL_THICKNESS + COMPOSITE_METRICS.plinthOverhangExtra;
    const treadCount = 3;
    const treadDepth = 0.28;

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
          { skipBottom: true, inkTop: true }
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
          { skipBottom: true, inkTop: true }
        );
      }
    }
  }
}

export function buildFloorsAndThresholds3D(
  collector: MeshBatchCollector,
  scene: CompiledCompositeScene
): void {
  for (const skirt of scene.z1.floorSkirts) {
    // Extend floor backing cleanly under the plinth inner edge (`HALF_WALL_THICKNESS * 2` = 0.50T)
    // so open_slab cutaway edges meet the plinth rim watertight with zero perimeter void.
    const edgePad = HALF_WALL_THICKNESS * 2 + 0.02;
    const x0 = skirt.x - edgePad;
    const y0 = skirt.y - edgePad;
    const x1 = skirt.x + skirt.width + edgePad;
    const y1 = skirt.y + skirt.height + edgePad;
    collector.addWorldQuad(
      skirt.floorSlot,
      [x0, y0, -0.001],
      [x0, y1, -0.001],
      [x1, y1, -0.001],
      [x1, y0, -0.001],
      [0, 1, 0]
    );
  }

  for (const slab of scene.z1.subfloorSlabs) {
    if (slab.width !== 1 || slab.height !== 1) continue;
    const x0 = slab.x - 0.02;
    const y0 = slab.y - 0.02;
    const x1 = slab.x + 1.02;
    const y1 = slab.y + 1.02;
    collector.addWorldQuad(
      slab.floorSlot,
      [x0, y0, 0.002],
      [x0, y1, 0.002],
      [x1, y1, 0.002],
      [x1, y0, 0.002],
      [0, 1, 0]
    );
  }

  for (const saddle of scene.z1.thresholdSaddles) {
    const halfT = saddle.thickness * 0.5;
    const isH = saddle.orientation === 'H';
    const x0 = isH ? Math.min(saddle.x1, saddle.x2) : saddle.x1 - halfT;
    const x1 = isH ? Math.max(saddle.x1, saddle.x2) : saddle.x1 + halfT;
    const y0 = isH ? saddle.y1 - halfT : Math.min(saddle.y1, saddle.y2);
    const y1 = isH ? saddle.y1 + halfT : Math.max(saddle.y1, saddle.y2);
    collector.addWorldQuad(
      saddle.slotId,
      [x0, y0, 0.008],
      [x0, y1, 0.008],
      [x1, y1, 0.008],
      [x1, y0, 0.008],
      [0, 1, 0]
    );
    collector.addInkSegment(x0, y0, 0.012, x1, y0, 0.012);
    collector.addInkSegment(x1, y0, 0.012, x1, y1, 0.012);
    collector.addInkSegment(x1, y1, 0.012, x0, y1, 0.012);
    collector.addInkSegment(x0, y1, 0.012, x0, y0, 0.012);
  }
}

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
  const zMount = 2.4;
  const wallFacePerp = inSign * halfT;
  const wallNormalOffset = 0.088;
  const armPerp = inSign * (halfT + wallNormalOffset);
  const wx = isH ? sCoord : centerConst + armPerp;
  const wy = isH ? centerConst + armPerp : sCoord;

  // 1. Stepped octagonal wall rosette escutcheon & mounting plinth
  const bpP0 = wallFacePerp;
  const bpP1 = wallFacePerp + inSign * 0.024;
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.072 : Math.min(bpP0, bpP1) + centerConst,
    isH ? Math.min(bpP0, bpP1) + centerConst : sCoord - 0.072,
    zMount - 0.12,
    isH ? sCoord + 0.072 : Math.max(bpP0, bpP1) + centerConst,
    isH ? Math.max(bpP0, bpP1) + centerConst : sCoord + 0.072,
    zMount + 0.16,
    { inkEdges: true }
  );
  // Inner raised brass boss
  const bossP1 = wallFacePerp + inSign * 0.04;
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.042 : Math.min(bpP1, bossP1) + centerConst,
    isH ? Math.min(bpP1, bossP1) + centerConst : sCoord - 0.042,
    zMount - 0.06,
    isH ? sCoord + 0.042 : Math.max(bpP1, bossP1) + centerConst,
    isH ? Math.max(bpP1, bossP1) + centerConst : sCoord + 0.042,
    zMount + 0.11,
    { inkEdges: false }
  );

  // 2. Curved swan-neck bracket arm + lower scroll strut
  const armP0 = wallFacePerp + inSign * 0.015;
  const armP1 = wallFacePerp + inSign * (wallNormalOffset + 0.016);
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.024 : Math.min(armP0, armP1) + centerConst,
    isH ? Math.min(armP0, armP1) + centerConst : sCoord - 0.024,
    zMount + 0.08,
    isH ? sCoord + 0.024 : Math.max(armP0, armP1) + centerConst,
    isH ? Math.max(armP0, armP1) + centerConst : sCoord + 0.024,
    zMount + 0.125,
    { inkEdges: false }
  );
  const strutP1 = wallFacePerp + inSign * (wallNormalOffset * 0.62);
  collector.addAuxWorldBox(
    'sconceBrass',
    isH ? sCoord - 0.018 : Math.min(armP0, strutP1) + centerConst,
    isH ? Math.min(armP0, strutP1) + centerConst : sCoord - 0.018,
    zMount - 0.02,
    isH ? sCoord + 0.018 : Math.max(armP0, strutP1) + centerConst,
    isH ? Math.max(armP0, strutP1) + centerConst : sCoord + 0.018,
    zMount + 0.08,
    { inkEdges: false }
  );

  // 3. Tiered pagoda lantern hood + spire finial
  const eaveR = 0.145;
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - eaveR,
    wy - eaveR,
    zMount + 0.01,
    wx + eaveR,
    wy + eaveR,
    zMount + 0.06,
    { inkEdges: true }
  );
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - 0.095,
    wy - 0.095,
    zMount + 0.06,
    wx + 0.095,
    wy + 0.095,
    zMount + 0.115,
    { inkEdges: true }
  );
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - 0.036,
    wy - 0.036,
    zMount + 0.115,
    wx + 0.036,
    wy + 0.036,
    zMount + 0.175,
    { inkEdges: false }
  );

  // 4. Tapered lower gallery + drop finial
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - 0.092,
    wy - 0.092,
    zMount - 0.27,
    wx + 0.092,
    wy + 0.092,
    zMount - 0.215,
    { inkEdges: true }
  );
  collector.addAuxWorldBox(
    'sconceBrass',
    wx - 0.042,
    wy - 0.042,
    zMount - 0.33,
    wx + 0.042,
    wy + 0.042,
    zMount - 0.27,
    { inkEdges: false }
  );

  // 5. Four delicate corner lantern mullions + glowing warm filament glass globe
  const cageR = 0.102;
  for (const [dx, dy] of [
    [-cageR, -cageR],
    [cageR, -cageR],
    [cageR, cageR],
    [-cageR, cageR],
  ]) {
    collector.addInkSegment(wx + dx, wy + dy, zMount - 0.215, wx + dx, wy + dy, zMount + 0.01);
  }

  const bulbR = 0.078;
  collector.addAuxWorldBox(
    'sconceBulb',
    wx - bulbR,
    wy - bulbR,
    zMount - 0.205,
    wx + bulbR,
    wy + bulbR,
    zMount - 0.005
  );

  const inX = isH ? 0 : inSign;
  const inY = isH ? inSign : 0;
  collector.sconceAnchors.push({
    id: `sconce-${wall.id}-${idx}`,
    worldX: wx,
    worldY: wy,
    worldZ: zMount - 0.1,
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

export function buildWallSegment3D(
  collector: MeshBatchCollector,
  wall: Z2WallSegment,
  junctionKeys: ReadonlySet<string>,
  cornerPostKeys: ReadonlySet<string>,
  isGlassSeam: boolean,
  stubRailingWallIds: ReadonlySet<string>
): void {
  if (wall.dividerStyle === 'open_slab') return;
  if (wall.dividerStyle === 'low_railing' && stubRailingWallIds.has(wall.id)) return;
  if (wall.wallBodySlot === 'tinted_glass') return;

  const halfT = VISUAL_WALL_HALF_T;
  const isH = wall.orientation === 'H';
  const centerConst = isH ? wall.y1 : wall.x1;
  const rawS0 = isH ? wall.x1 : wall.y1;
  const rawS1 = isH ? wall.x2 : wall.y2;
  const sMin = Math.min(rawS0, rawS1);
  const sMax = Math.max(rawS0, rawS1);
  const segLen = Math.max(0.05, sMax - sMin);
  const forward = rawS1 >= rawS0;

  const hasJuncA = junctionKeys.has(junctionVertexKey(wall.x1, wall.y1));
  const hasJuncB = junctionKeys.has(junctionVertexKey(wall.x2, wall.y2));
  const trimA = hasJuncA ? halfT : 0;
  const trimB = hasJuncB ? halfT : 0;
  const effMin = sMin + (forward ? trimA : trimB);
  const effMax = sMax - (forward ? trimB : trimA);
  const fusedMin = forward ? hasJuncA || wall.abutsArchA : hasJuncB || wall.abutsArchB;
  const fusedMax = forward ? hasJuncB || wall.abutsArchB : hasJuncA || wall.abutsArchA;
  if (effMax - effMin < 0.02) return;

  if (
    wall.dividerStyle === 'low_railing' ||
    wall.dividerStyle === 'timber_beam' ||
    wall.dividerStyle === 'glass_curb'
  ) {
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

  const sampleZAtS = (s: number): number => {
    const t = forward ? (s - rawS0) / segLen : (rawS0 - s) / segLen;
    return sampleWallSegmentZ(
      Math.max(0, Math.min(1, t)),
      segLen,
      wall.rampAtA,
      wall.rampAtB,
      wall.baseHeight,
      1
    );
  };

  const hasRamp = wall.rampAtA !== 'none' || wall.rampAtB !== 'none';
  const isFullHeightSolid = !wall.isCutaway && !hasRamp && wall.baseHeight >= 3.5;
  const hasContinuousWallPlate =
    isFullHeightSolid && (wall.headerBeam !== null || wall.kind === 'outer');
  const wallBodyCeilingZ = hasContinuousWallPlate ? UNIFORM_WALL_PLATE_BOT_Z : wall.baseHeight;

  const windows: Z3WindowAperture[] =
    !wall.isCutaway && wall.windows.length > 0
      ? [...wall.windows].sort((a, b) => a.centerCoord - b.centerCoord)
      : [];

  const breakSet = new Set<number>([effMin, effMax]);
  if (hasRamp) {
    const steps = Math.max(8, Math.ceil((effMax - effMin) * 4));
    for (let i = 1; i < steps; i++) {
      breakSet.add(effMin + ((effMax - effMin) * i) / steps);
    }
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
  const dadoH = COMPOSITE_METRICS.exteriorDadoHeight;
  const ptWall = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];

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

      const archSteps = 8;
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
          !hasContinuousWallPlate
        );

        const f0 = ptWall(s0, halfT + 0.015, soffit0);
        const f1 = ptWall(s1, halfT + 0.015, soffit1);
        const b0 = ptWall(s0, -halfT - 0.015, soffit0);
        const b1 = ptWall(s1, -halfT - 0.015, soffit1);
        collector.addInkSegment(f0[0], f0[1], f0[2], f1[0], f1[1], f1[2]);
        collector.addInkSegment(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2]);
      }

      const frameT = 0.075;
      const frameHalfT = halfT * 0.68;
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

      // Projecting chiseled timber/stone window sill with dual corbel brackets & arch keystone
      const sillOverhang = 0.075;
      addWinBox(
        w.frameSlot,
        a - 0.065,
        b + 0.065,
        -halfT - sillOverhang,
        halfT + sillOverhang,
        sillZ - 0.02,
        sillZ + 0.105,
        true
      );
      // Under-sill timber corbel brackets (left & right)
      addWinBox(
        w.frameSlot,
        a + 0.04,
        a + 0.16,
        -halfT - sillOverhang * 0.72,
        halfT + sillOverhang * 0.72,
        sillZ - 0.12,
        sillZ - 0.02
      );
      addWinBox(
        w.frameSlot,
        b - 0.16,
        b - 0.04,
        -halfT - sillOverhang * 0.72,
        halfT + sillOverhang * 0.72,
        sillZ - 0.12,
        sillZ - 0.02
      );
      // Molded projecting outer side casings
      addWinBox(w.frameSlot, a - 0.02, a + frameT, -halfT - 0.022, halfT + 0.022, sillZ + 0.1, springZ);
      addWinBox(w.frameSlot, b - frameT, b + 0.02, -halfT - 0.022, halfT + 0.022, sillZ + 0.1, springZ);
      // Carved stone keystone at the crown of the window arch
      addWinBox(
        'cut_stone',
        mid - 0.095,
        mid + 0.095,
        -halfT - 0.036,
        halfT + 0.036,
        headZ - 0.07,
        headZ + 0.12,
        true
      );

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
          frameHalfT,
          s0,
          s1,
          Math.max(sillZ + 0.1, soffit0 - 0.062),
          Math.max(sillZ + 0.1, soffit1 - 0.062),
          soffit0 + 0.01,
          soffit1 + 0.01,
          false,
          false,
          false,
          false
        );
      }

      const mulT = 0.036;
      const transomZ = springZ - 0.02;
      addWinBox(
        w.mullionSlot,
        mid - mulT,
        mid + mulT,
        -frameHalfT * 0.62,
        frameHalfT * 0.62,
        sillZ + 0.1,
        headZ - 0.05
      );
      addWinBox(
        w.mullionSlot,
        a + frameT,
        b - frameT,
        -frameHalfT * 0.62,
        frameHalfT * 0.62,
        transomZ - mulT,
        transomZ + mulT
      );
      const lowMuntinZ = sillZ + (transomZ - sillZ) * 0.52;
      addWinBox(
        w.mullionSlot,
        a + frameT,
        b - frameT,
        -frameHalfT * 0.55,
        frameHalfT * 0.55,
        lowMuntinZ - mulT * 0.8,
        lowMuntinZ + mulT * 0.8
      );

      const gS0 = a + frameT * 0.85;
      const gS1 = b - frameT * 0.85;
      const gSpan = Math.max(0.1, gS1 - gS0);
      const glassBotZ = sillZ + 0.1;
      const nPos: [number, number, number] = isH ? [0, 0, 1] : [1, 0, 0];
      const nNeg: [number, number, number] = isH ? [0, 0, -1] : [-1, 0, 0];
      for (let k = 0; k < archSteps; k++) {
        const t0 = k / archSteps;
        const t1 = (k + 1) / archSteps;
        const gs0 = gS0 + gSpan * t0;
        const gs1 = gS0 + gSpan * t1;
        const top0 = Math.max(glassBotZ + 0.05, springZ + Math.sin(Math.PI * t0) * (archRise - 0.03));
        const top1 = Math.max(glassBotZ + 0.05, springZ + Math.sin(Math.PI * t1) * (archRise - 0.03));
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
        !hasContinuousWallPlate
      );
    }

    if (wall.kind === 'outer' && wall.outwardDir && wall.exteriorDadoSlot !== wall.wallBodySlot) {
      const dadoTop = Math.min(dadoH, Math.min(z0, z1) - 0.12);
      if (dadoTop > 0.1) {
        const outSign = wall.outwardDir === 'S' || wall.outwardDir === 'E' ? 1 : -1;
        const p0 = outSign > 0 ? halfT : -halfT - 0.025;
        const p1 = outSign > 0 ? halfT + 0.025 : -halfT;
        if (isH) {
          collector.addWorldBox(wall.exteriorDadoSlot, a, centerConst + p0, 0, b, centerConst + p1, dadoTop, {
            skipBottom: true,
          });
        } else {
          collector.addWorldBox(wall.exteriorDadoSlot, centerConst + p0, a, 0, centerConst + p1, b, dadoTop, {
            skipBottom: true,
          });
        }
      }
    }

    // Continuous interior terracotta baseboard (#C4512D, H=0.22T) + Z5 floor-contact AO strip
    const trimTop = Math.min(CONTINUOUS_BASEBOARD_H, Math.min(z0, z1) - 0.12);
    if (trimTop > 0.08) {
      const sides: Array<1 | -1> =
        wall.kind === 'divider'
          ? [-1, 1]
          : wall.outwardDir === 'S' || wall.outwardDir === 'E'
            ? [-1]
            : [1];
      const baseboardSlot: MaterialSlotId = 'terracotta_brick';
      for (const side of sides) {
        const p0 = side > 0 ? halfT : -halfT - 0.022;
        const p1 = side > 0 ? halfT + 0.022 : -halfT;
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
        collector.addBaseboardAoStrip(wall.orientation, centerConst, halfT, a, b, side, 0.36);

        // Interior wainscot chair-rail moulding (z = 0.96..1.04T) on solid plaster walls
        const chairZ0 = 0.96;
        const chairZ1 = 1.035;
        const canAddChairRail =
          wall.wallBodySlot === 'butter_cream_plaster' &&
          Math.min(z0, z1) >= 2.2 &&
          !hitWin;
        if (canAddChairRail) {
          const cp0 = side > 0 ? halfT : -halfT - 0.028;
          const cp1 = side > 0 ? halfT + 0.028 : -halfT;
          if (isH) {
            collector.addWorldBox('umber_timber', a, centerConst + cp0, chairZ0, b, centerConst + cp1, chairZ1, {
              skipBottom: false,
            });
          } else {
            collector.addWorldBox('umber_timber', centerConst + cp0, a, chairZ0, centerConst + cp1, b, chairZ1, {
              skipBottom: false,
            });
          }
        }
      }
    }
  }

  if (hasContinuousWallPlate) {
    const pad = 0.022;
    const beamSlot: MaterialSlotId = wall.headerBeam?.slotId ?? 'umber_timber';
    if (isH) {
      collector.addWorldBox(
        beamSlot,
        effMin,
        centerConst - halfT - pad,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + halfT + pad,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipW: fusedMin, skipE: fusedMax, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(effMin, centerConst - halfT - pad, iz, effMax, centerConst - halfT - pad, iz);
      collector.addInkSegment(effMin, centerConst + halfT + pad, iz, effMax, centerConst + halfT + pad, iz);
      collector.addInkSegment(
        effMin,
        centerConst - halfT - pad,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst - halfT - pad,
        UNIFORM_WALL_PLATE_BOT_Z
      );
      collector.addInkSegment(
        effMin,
        centerConst + halfT + pad,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + halfT + pad,
        UNIFORM_WALL_PLATE_BOT_Z
      );
    } else {
      collector.addWorldBox(
        beamSlot,
        centerConst - halfT - pad,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + halfT + pad,
        effMax,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipN: fusedMin, skipS: fusedMax, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(centerConst - halfT - pad, effMin, iz, centerConst - halfT - pad, effMax, iz);
      collector.addInkSegment(centerConst + halfT + pad, effMin, iz, centerConst + halfT + pad, effMax, iz);
      collector.addInkSegment(
        centerConst - halfT - pad,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst - halfT - pad,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z
      );
      collector.addInkSegment(
        centerConst + halfT + pad,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + halfT + pad,
        effMax,
        UNIFORM_WALL_PLATE_BOT_Z
      );
    }
    if (wall.kneeBraces.length > 0) {
      buildKneeBraces3D(collector, wall, centerConst, effMin, effMax, UNIFORM_WALL_PLATE_BOT_Z + 0.02);
    }
  }

  if (isFullHeightSolid) {
    if (
      !fusedMin &&
      !cornerPostKeys.has(junctionVertexKey(isH ? sMin : centerConst, isH ? centerConst : sMin))
    ) {
      addChamferedCutawayEndPost3D(
        collector,
        isH ? sMin : centerConst,
        isH ? centerConst : sMin,
        UNIFORM_WALL_PLATE_TOP_Z
      );
    }
    if (
      !fusedMax &&
      !cornerPostKeys.has(junctionVertexKey(isH ? sMax : centerConst, isH ? centerConst : sMax))
    ) {
      addChamferedCutawayEndPost3D(
        collector,
        isH ? sMax : centerConst,
        isH ? centerConst : sMax,
        UNIFORM_WALL_PLATE_TOP_Z
      );
    }
  }

  if (
    isFullHeightSolid &&
    wall.kind === 'outer' &&
    wall.outwardDir &&
    effMax - effMin >= 1.9
  ) {
    const inSign: 1 | -1 = wall.outwardDir === 'S' || wall.outwardDir === 'E' ? -1 : 1;
    const candidateS: number[] = [];
    if (winRanges.length > 0) {
      for (const wr of winRanges) {
        candidateS.push(wr.s0 - 0.52);
        candidateS.push(wr.s1 + 0.52);
      }
    } else {
      candidateS.push((effMin + effMax) * 0.5);
    }

    const placedS: number[] = [];
    for (const s of candidateS) {
      if (s < effMin + 0.55 || s > effMax - 0.55) continue;
      if (winRanges.some((wr) => s >= wr.s0 - 0.3 && s <= wr.s1 + 0.3)) continue;
      if (placedS.some((ps) => Math.abs(ps - s) < 2.35)) continue;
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
  activeRailingVertexKeys: ReadonlySet<string>
): void {
  const isH = arch.orientation === 'H';
  const centerConst = isH ? arch.y1 : arch.x1;
  const halfT = VISUAL_WALL_HALF_T;
  const rawS0 = isH ? arch.x1 : arch.y1;
  const rawS1 = isH ? arch.x2 : arch.y2;
  const forward = rawS1 >= rawS0;
  const sMin = Math.min(rawS0, rawS1);
  const sMax = Math.max(rawS0, rawS1);

  const hasJuncA = junctionKeys.has(junctionVertexKey(arch.x1, arch.y1));
  const hasJuncB = junctionKeys.has(junctionVertexKey(arch.x2, arch.y2));
  const trimA = hasJuncA ? halfT : 0;
  const trimB = hasJuncB ? halfT : 0;
  const effMin = sMin + (forward ? trimA : trimB);
  const effMax = sMax - (forward ? trimB : trimA);
  const span = Math.max(0.4, effMax - effMin);
  const jambW = Math.min(0.16, span * 0.14);

  if (arch.dividerStyle === 'open_slab') {
    if (arch.isEntranceDoor) {
      buildClosingDoor3D(collector, arch, effMin + jambW, effMax - jambW, 1.48, 0.36, true);
    }
    return;
  }

  if (arch.dividerStyle === 'low_railing') {
    const h = COMPOSITE_METRICS.openRailingHeight + 0.08;
    const xA = isH ? effMin : centerConst;
    const yA = isH ? centerConst : effMin;
    const xB = isH ? effMax : centerConst;
    const yB = isH ? centerConst : effMax;
    if (activeRailingVertexKeys.has(junctionVertexKey(arch.x1, arch.y1))) {
      addMergedRailingNewelPost(collector, xA, yA, h);
    }
    if (activeRailingVertexKeys.has(junctionVertexKey(arch.x2, arch.y2))) {
      addMergedRailingNewelPost(collector, xB, yB, h);
    }
    return;
  }

  if (arch.dividerStyle === 'timber_beam') {
    const beamSlot: MaterialSlotId = isGlassSeam ? 'sage_metal' : 'umber_timber';
    const bHalf = isGlassSeam ? 0.068 : 0.105;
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

  const addJambBaseboard = (a: number, b: number, maxZ: number) => {
    const trimTop = Math.min(CONTINUOUS_BASEBOARD_H, maxZ - 0.12);
    if (trimTop <= 0.08 || arch.isGlassPortal) return;
    const sides: Array<1 | -1> = !arch.isEntranceDoor
      ? [-1, 1]
      : arch.outwardDir === 'S' || arch.outwardDir === 'E'
        ? [-1]
        : [1];
    for (const side of sides) {
      const p0 = side > 0 ? halfT : -halfT - 0.022;
      const p1 = side > 0 ? halfT + 0.022 : -halfT;
      if (isH) {
        collector.addWorldBox(
          'terracotta_brick',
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
          'terracotta_brick',
          centerConst + p0,
          a,
          0,
          centerConst + p1,
          b,
          trimTop,
          { skipBottom: true }
        );
      }
      collector.addBaseboardAoStrip(arch.orientation, centerConst, halfT, a, b, side, 0.36);
    }
  };

  if (arch.isCutaway || arch.wallHeight <= COMPOSITE_METRICS.wallHeightCutaway + 0.25) {
    const lowH = Math.min(arch.wallHeight, COMPOSITE_METRICS.wallHeightCutaway);
    collector.addWallPrismSlice(
      arch.wallBodySlot,
      arch.wallCapSlot,
      arch.orientation,
      centerConst,
      halfT,
      effMin,
      effMin + jambW,
      0,
      0,
      lowH,
      lowH,
      false,
      true,
      true,
      true
    );
    collector.addWallPrismSlice(
      arch.wallBodySlot,
      arch.wallCapSlot,
      arch.orientation,
      centerConst,
      halfT,
      effMax - jambW,
      effMax,
      0,
      0,
      lowH,
      lowH,
      true,
      false,
      true,
      true
    );
    addJambBaseboard(effMin, effMin + jambW, lowH);
    addJambBaseboard(effMax - jambW, effMax, lowH);
    if (arch.isEntranceDoor) {
      buildClosingDoor3D(collector, arch, effMin + jambW, effMax - jambW, lowH + 0.25, 0, false);
    }
    return;
  }

  const hasUniformPlate =
    !arch.isGlassPortal && arch.wallHeight >= 3.5 && (arch.headerBeam !== null || arch.isEntranceDoor);
  const bodyTopZ = hasUniformPlate ? UNIFORM_WALL_PLATE_BOT_Z : arch.wallHeight;
  const openS0 = effMin + jambW;
  const openS1 = effMax - jambW;
  const openSpan = Math.max(0.4, openS1 - openS0);
  const springZ = Math.min(arch.springZ, arch.archHeight - 0.15);
  const crownZ = Math.min(arch.archHeight, bodyTopZ - 0.16);
  const archRise = Math.max(0.15, crownZ - springZ);
  const bodySlot = arch.isGlassPortal ? arch.structuralFrameSlot : arch.wallBodySlot;

  collector.addWallPrismSlice(
    bodySlot,
    arch.wallCapSlot,
    arch.orientation,
    centerConst,
    halfT,
    effMin,
    openS0,
    0,
    0,
    bodyTopZ,
    bodyTopZ,
    false,
    true,
    true,
    !hasUniformPlate
  );
  collector.addWallPrismSlice(
    bodySlot,
    arch.wallCapSlot,
    arch.orientation,
    centerConst,
    halfT,
    openS1,
    effMax,
    0,
    0,
    bodyTopZ,
    bodyTopZ,
    true,
    false,
    true,
    !hasUniformPlate
  );
  addJambBaseboard(effMin, openS0, bodyTopZ);
  addJambBaseboard(openS1, effMax, bodyTopZ);

  const archSteps = 12;
  for (let i = 0; i < archSteps; i++) {
    const t0 = i / archSteps;
    const t1 = (i + 1) / archSteps;
    const a0 = openS0 + openSpan * t0;
    const a1 = openS0 + openSpan * t1;
    const soffit0 = springZ + Math.sin(Math.PI * t0) * archRise;
    const soffit1 = springZ + Math.sin(Math.PI * t1) * archRise;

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

    const pt = (s: number, perp: number, z: number): [number, number, number] =>
      isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];
    const f0 = pt(a0, halfT + 0.015, soffit0);
    const f1 = pt(a1, halfT + 0.015, soffit1);
    const b0 = pt(a0, -halfT - 0.015, soffit0);
    const b1 = pt(a1, -halfT - 0.015, soffit1);
    collector.addInkSegment(f0[0], f0[1], f0[2], f1[0], f1[1], f1[2]);
    collector.addInkSegment(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2]);
  }

  const trimT = 0.042;
  const trimSlot: MaterialSlotId = arch.isGlassPortal
    ? arch.structuralFrameSlot
    : arch.isEntranceDoor
      ? 'cut_stone'
      : 'plaster_cap';
  if (isH) {
    collector.addWorldBox(
      trimSlot,
      openS0 - trimT,
      centerConst - halfT - 0.018,
      0,
      openS0 + 0.018,
      centerConst + halfT + 0.018,
      springZ,
      { skipBottom: true }
    );
    collector.addWorldBox(
      trimSlot,
      openS1 - 0.018,
      centerConst - halfT - 0.018,
      0,
      openS1 + trimT,
      centerConst + halfT + 0.018,
      springZ,
      { skipBottom: true }
    );
  } else {
    collector.addWorldBox(
      trimSlot,
      centerConst - halfT - 0.018,
      openS0 - trimT,
      0,
      centerConst + halfT + 0.018,
      openS0 + 0.018,
      springZ,
      { skipBottom: true }
    );
    collector.addWorldBox(
      trimSlot,
      centerConst - halfT - 0.018,
      openS1 - 0.018,
      0,
      centerConst + halfT + 0.018,
      openS1 + trimT,
      springZ,
      { skipBottom: true }
    );
  }

  const ptJamb = (s: number, perp: number, z: number): [number, number, number] =>
    isH ? [s, centerConst + perp, z] : [centerConst + perp, s, z];
  for (const s of [openS0, openS1]) {
    for (const side of [halfT + 0.022, -halfT - 0.022]) {
      const bot = ptJamb(s, side, 0.02);
      const top = ptJamb(s, side, springZ);
      collector.addInkSegment(bot[0], bot[1], bot[2], top[0], top[1], top[2]);
    }
  }

  if (hasUniformPlate && span > 0.2) {
    const pad = 0.022;
    const plateSlot: MaterialSlotId = arch.headerBeam?.slotId ?? 'umber_timber';
    if (isH) {
      collector.addWorldBox(
        plateSlot,
        effMin,
        centerConst - halfT - pad,
        UNIFORM_WALL_PLATE_BOT_Z,
        effMax,
        centerConst + halfT + pad,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipW: true, skipE: true, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(effMin, centerConst - halfT - pad, iz, effMax, centerConst - halfT - pad, iz);
      collector.addInkSegment(effMin, centerConst + halfT + pad, iz, effMax, centerConst + halfT + pad, iz);
    } else {
      collector.addWorldBox(
        plateSlot,
        centerConst - halfT - pad,
        effMin,
        UNIFORM_WALL_PLATE_BOT_Z,
        centerConst + halfT + pad,
        effMax,
        UNIFORM_WALL_PLATE_TOP_Z,
        { skipN: true, skipS: true, inkTop: false }
      );
      const iz = UNIFORM_WALL_PLATE_TOP_Z + 0.012;
      collector.addInkSegment(centerConst - halfT - pad, effMin, iz, centerConst - halfT - pad, effMax, iz);
      collector.addInkSegment(centerConst + halfT + pad, effMin, iz, centerConst + halfT + pad, effMax, iz);
    }
  }

  if (arch.isEntranceDoor || arch.isClosingDoorArch) {
    buildClosingDoor3D(collector, arch, openS0, openS1, springZ, archRise, true);
  }
}
