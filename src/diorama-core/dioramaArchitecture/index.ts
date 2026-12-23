/**
 * Hearth & Roast — Lot Composite Architecture Orchestrator (`src/world/architecture/index.ts`)
 *
 * Thin orchestrator wiring `boundarySolver.ts`, `wallBuilder.ts`, `timberBuilder.ts`,
 * and `glasshouseBuilder.ts` to produce batched `@pixi/3d` architectural geometry.
 */

import type { CompiledCompositeScene } from './compositeCompiler';
import {
  buildBarrelVaults3D,
  buildGlasshouseBoundaryIndex,
} from './glasshouseBuilder';
import {
  Compiled3DWorldMeshes,
  MeshBatchCollector,
  junctionVertexKey,
} from './meshCollector';
import {
  analyzePatioRailings,
  buildCapJunction3D,
  buildCornerPost3D,
} from './timberBuilder';
import {
  buildArchway3D,
  buildClosingDoor3D,
  buildFloorsAndThresholds3D,
  buildFoundationPlinthAndSteps3D,
  buildWallSegment3D,
} from './wallBuilder';

export * from './boundarySolver';
export * from './meshCollector';
export * from './timberBuilder';
export * from './wallBuilder';
export * from './glasshouseBuilder';

/**
 * Compiles all 3D architectural geometry (Z0 plinths & steps, Z1 textured floors &
 * threshold saddles, Z2 walls/junctions, Z3 walk-through archways & glazed windows,
 * Z4 corner posts, header beams, diagonal knee braces & glasshouse barrel vaults)
 * from `CompiledCompositeScene` into batched indexed typed arrays ready for `@pixi/3d`.
 */
export function buildCafe3DMeshBatches(scene: CompiledCompositeScene): Compiled3DWorldMeshes {
  const collector = new MeshBatchCollector();

  // Z0 Foundation plinths, exposed cross-section slabs & stepped entrance stairs
  buildFoundationPlinthAndSteps3D(collector, scene);

  // Z1 Textured room floor slabs & doorway threshold saddles
  buildFloorsAndThresholds3D(collector, scene);

  const junctionKeys = new Set<string>();
  const pierKeys = new Set<string>();
  for (let i = 0; i < scene.z2.capGraph.junctions.length; i++) {
    const j = scene.z2.capGraph.junctions[i];
    if (j.height > 0.05) {
      const k = junctionVertexKey(j.vx, j.vy);
      junctionKeys.add(k);
      const isMasonryPier =
        !j.isLowRailingOnly &&
        (j.vertexKind === 'L' || j.vertexKind === 'T' || j.vertexKind === 'X' || j.isOpenFrame);
      if (isMasonryPier) {
        pierKeys.add(k);
      }
    }
  }

  const cornerPostKeys = new Set<string>();
  for (let i = 0; i < scene.z4.cornerPosts.length; i++) {
    const p = scene.z4.cornerPosts[i];
    if (p.height > 0.1) {
      const k = junctionVertexKey(p.vx, p.vy);
      cornerPostKeys.add(k);
      pierKeys.add(k);
    }
  }

  const solidArchEndKeys = new Set<string>();
  for (let i = 0; i < scene.z3.archways.length; i++) {
    const a = scene.z3.archways[i];
    if (
      !a.isCutaway &&
      a.dividerStyle === 'solid' &&
      a.wallHeight > 1.5
    ) {
      solidArchEndKeys.add(junctionVertexKey(a.x1, a.y1));
      solidArchEndKeys.add(junctionVertexKey(a.x2, a.y2));
    }
  }

  const glassIndex = buildGlasshouseBoundaryIndex(scene.z4.barrelVaults);
  const { stubRailingWallIds, activeRailingVertexKeys } = analyzePatioRailings(scene.z2.walls);

  // Z2 Walls, S-curve cutaways, flat dado bands, windows, sconces, rails & eave headers
  for (let i = 0; i < scene.z2.walls.length; i++) {
    const w = scene.z2.walls[i];
    const glassSeam =
      w.dividerStyle === 'timber_beam' &&
      glassIndex.isEdgeOnGlassSeam(w.orientation, w.x1, w.y1, w.x2, w.y2);
    buildWallSegment3D(
      collector,
      w,
      junctionKeys,
      cornerPostKeys,
      glassSeam,
      stubRailingWallIds,
      pierKeys,
      solidArchEndKeys
    );
  }

  // Z2 Unified 0.62T masonry Corner Piers (#9), T-/X-Junction Piers (#10) & straight seam caps
  for (let i = 0; i < scene.z2.capGraph.junctions.length; i++) {
    buildCapJunction3D(
      collector,
      scene.z2.capGraph.junctions[i],
      glassIndex.vertexKeys,
      activeRailingVertexKeys
    );
  }

  // Z3 Portal Doorway Arches (#11) & automatic 22:45 CLOSED door
  for (let i = 0; i < scene.z3.archways.length; i++) {
    const a = scene.z3.archways[i];
    const glassSeam =
      a.dividerStyle === 'timber_beam' &&
      glassIndex.isEdgeOnGlassSeam(a.orientation, a.x1, a.y1, a.x2, a.y2);
    buildArchway3D(
      collector,
      a,
      junctionKeys,
      glassSeam,
      activeRailingVertexKeys,
      pierKeys
    );
  }

  // Fallback Closing door across `scene.z0.entranceSteps` when entrance is cutaway
  if (!collector.hasAuxBatch('closingDoor') && scene.z0.entranceSteps) {
    const steps = scene.z0.entranceSteps;
    const isH = steps.orientation === 'H';
    const sMin = isH ? Math.min(steps.x1, steps.x2) : Math.min(steps.y1, steps.y2);
    const sMax = isH ? Math.max(steps.x1, steps.x2) : Math.max(steps.y1, steps.y2);
    const pad = Math.min(0.14, (sMax - sMin) * 0.1);
    buildClosingDoor3D(collector, steps, sMin + pad, sMax - pad, 1.56, 0.36, true);
  }

  // Z4 Corner piers (skipping interior posts that would clip through glasshouse vaults)
  for (let i = 0; i < scene.z4.cornerPosts.length; i++) {
    const post = scene.z4.cornerPosts[i];
    if (scene.z4.barrelVaults.length > 0) {
      const clipsInteriorVault = scene.z4.barrelVaults.some(
        (v) =>
          post.vx > v.clipMinX + 0.35 &&
          post.vx < v.clipMaxX - 0.35 &&
          post.vy > v.clipMinY + 0.35 &&
          post.vy < v.clipMaxY - 0.35
      );
      if (clipsInteriorVault) continue;
    }
    buildCornerPost3D(collector, post);
  }

  // Z4 Enclosed glasshouse curtain walls, barrel vaults (#18), cutaway collars (#19) & bulkheads (#15)
  buildBarrelVaults3D(collector, scene.z4.barrelVaults, scene, pierKeys);

  return collector.finalize();
}
