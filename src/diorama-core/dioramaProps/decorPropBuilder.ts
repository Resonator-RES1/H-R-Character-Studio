/**
 * Hearth & Roast — Unified 3D Decor Prop Builder (`mesh_3d` / `card_animated` / `hybrid_rig`)
 *
 * Compiles all 5 mount domains (`FLOOR_CELL`, `FLOOR_DECAL`, `WALL_CELL`, `SURFACE_SLOT`,
 * `BEAM_OR_RIB`) into `@pixi/3d` `Container3D` nodes bound to Texture Pack 05A & Pack 02
 * materials, registers zero-allocation animation handles into `PropAnimator`, and tags
 * `WALL_CELL` nodes for instant camera-angle culling via `wallPropCuller.ts`.
 */

import { Container3D, FlatMaterial, Geometry3D, Material3D, Mesh3D } from '@pixi/3d';
import {
  DECOR_PROP_CATALOG,
  PlacedDecorProp,
  collectAllSurfaceSlots,
  resolveWindZoneForRoom,
} from '../dioramaSim/dioramaPlacement';
import { lotArchetypeToRoomArchetype } from '../dioramaSim/dioramaRooms';
import type { RoomArchetype } from '../dioramaSim/dioramaRooms/roomZone';
import { tileKey } from '../dioramaSpatial/gridSolver';
import {
  MaterialRegistry,
  PropMaterialId,
  enforceTranslucentDepthState,
} from '../dioramaMaterials';
import { ISO_3D_Y_SCALE } from '../dioramaSpatial/dioramaCamera/pixi3dCamera';
import type { SmartProp } from '../dioramaSim/dioramaSimTypes';
import type { SolvedWorldGeometry } from '../dioramaSpatial/types';
import {
  CARD_DEPTH_OFFSETS,
  buildCrossedFoliageCluster,
  buildWallCardRig,
} from './cardBuilder';
import { PropAnimator, hashPropPhase } from './propAnimator';
import { PropMeshCollector } from './propFactory';
import { VisibleWallFaceInfo, isWallPropVisible, resolveWallAnchorWorldPose } from './wallPropCuller';

export interface BuiltDecorPropNode {
  prop: PlacedDecorProp;
  container: Container3D;
}

export interface BuiltDecorPropScene {
  root: Container3D;
  nodes: BuiltDecorPropNode[];
  ownedGeometries: Geometry3D[];
  ownedMaterials: Array<Material3D | FlatMaterial>;
  dispose(): void;
}

function finalizeCollectorIntoContainer(
  collector: PropMeshCollector,
  registry: MaterialRegistry,
  target: Container3D,
  ownedGeometries: Geometry3D[]
): void {
  const compiled = collector.finalize();
  for (const batch of compiled.batches) {
    if (batch.vertexCount === 0 || batch.triangleCount === 0) continue;
    const geom = new Geometry3D({
      positions: batch.positions,
      normals: batch.normals,
      uvs: batch.uvs,
      indices: batch.indices,
    });
    ownedGeometries.push(geom);
    const mat = registry.getMaterial(batch.materialId);
    target.addChild(new Mesh3D({ geometry: geom, material: mat }));
  }
  if (compiled.inkLines.segmentCount > 0) {
    const lineGeom = new Geometry3D({
      positions: compiled.inkLines.positions,
      topology: 'line-list',
    });
    ownedGeometries.push(lineGeom);
    target.addChild(new Mesh3D({ geometry: lineGeom, material: registry.getMaterial('ink_line') }));
  }
}

function createSmallBoxMesh(
  w: number,
  h: number,
  d: number,
  mat: Material3D | FlatMaterial,
  ownedGeometries: Geometry3D[]
): Mesh3D {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const col = new PropMeshCollector();
  col.addBox('oak_dark', -hw, -hd, -hh / ISO_3D_Y_SCALE, hw, hd, hh / ISO_3D_Y_SCALE);
  const compiled = col.finalize();
  const b = compiled.batches[0];
  const geom = new Geometry3D({
    positions: b.positions,
    normals: b.normals,
    uvs: b.uvs,
    indices: b.indices,
  });
  ownedGeometries.push(geom);
  return new Mesh3D({ geometry: geom, material: mat });
}

function resolveRoomArchetypeAt(
  wx: number,
  wy: number,
  geometry: SolvedWorldGeometry
): RoomArchetype | 'exterior' {
  const cell = geometry.tiles.get(tileKey(Math.floor(wx), Math.floor(wy)));
  if (!cell) return 'exterior';
  return lotArchetypeToRoomArchetype(cell.archetypeId);
}

/**
 * Builds the complete `@pixi/3d` décor prop scene graph for all placed `PlacedDecorProp[]`
 * across all 5 mount domains, wiring `PropAnimator` handles and initial wall culling state.
 */
export function buildDecorProps3DScene(options: {
  decorProps: readonly PlacedDecorProp[];
  smartProps: readonly SmartProp[];
  geometry: SolvedWorldGeometry;
  registry: MaterialRegistry;
  animator: PropAnimator;
  visibleWallFaces: ReadonlyMap<string, VisibleWallFaceInfo>;
}): BuiltDecorPropScene {
  const { decorProps, smartProps, geometry, registry, animator, visibleWallFaces } = options;
  const root = new Container3D();
  const nodes: BuiltDecorPropNode[] = [];
  const ownedGeometries: Geometry3D[] = [];
  const ownedMaterials: Array<Material3D | FlatMaterial> = [];

  animator.clear();
  const resolvedSlots = collectAllSurfaceSlots(smartProps, decorProps);
  const slotMap = new Map(
    resolvedSlots.map((s) => [`${s.parentKind}:${s.parentInstanceId}:${s.slotId}`, s])
  );

  for (const prop of decorProps) {
    const entry = DECOR_PROP_CATALOG[prop.catalogId];
    if (!entry) continue;

    const container = new Container3D();
    const phaseHash = hashPropPhase(prop.instanceId);

    // 1. Resolve world-space placement & microclimate wind zone
    let wx = prop.tileX + entry.footprint.width * 0.5;
    let wy = prop.tileY + entry.footprint.height * 0.5;
    let wz = 0;
    let yawDeg = -prop.rotation;

    if (prop.mountDomain === 'WALL_CELL' && prop.wallAnchor) {
      const cols = entry.wallSizeCells?.cols ?? 1;
      const rows = entry.wallSizeCells?.rows ?? 1;
      const offsetT = entry.wallOffsetT ?? CARD_DEPTH_OFFSETS.wallBoardT;
      const pose = resolveWallAnchorWorldPose(prop.wallAnchor, cols, rows, offsetT);
      wx = pose.wx;
      wy = pose.wy;
      wz = pose.wz;
      yawDeg = (pose.yawRad * 180) / Math.PI;
    } else if (prop.mountDomain === 'SURFACE_SLOT' && prop.surfaceAnchor) {
      const slot = slotMap.get(
        `${prop.surfaceAnchor.parentKind}:${prop.surfaceAnchor.parentInstanceId}:${prop.surfaceAnchor.slotId}`
      );
      if (slot) {
        wx = slot.worldX;
        wy = slot.worldY;
        wz = slot.elevationZ;
      } else {
        // Skip orphaned surface slot props cleanly
        continue;
      }
    } else if (prop.mountDomain === 'BEAM_OR_RIB') {
      wz = prop.beamHeightZ ?? 3.15;
    }

    container.position.set(wx, wz * ISO_3D_Y_SCALE, wy);
    container.angle.set(0, yawDeg, 0);

    const roomArch = resolveRoomArchetypeAt(wx, wy, geometry);
    const windZone = resolveWindZoneForRoom(roomArch);
    const windScale = entry.windSwayScale ?? 1.0;

    // 2. Dispatch geometry & animated cards by catalogId / renderMode
    const col = new PropMeshCollector();

    switch (prop.catalogId) {
      case 'burlap_sacks': {
        // Two plump coarse-burlap coffee bean sacks with cinched necks & dark cord ties
        col.addCylinder('prop_burlap', -0.14, -0.06, 0.0, 0.52, 0.25, 0.19, 10, { inkTop: true });
        col.addCylinder('oak_dark', -0.14, -0.06, 0.46, 0.51, 0.15, 0.14, 8);
        col.addCylinder('prop_burlap', -0.14, -0.06, 0.51, 0.63, 0.14, 0.19, 8);
        col.addCylinder('prop_burlap', 0.16, 0.1, 0.0, 0.43, 0.22, 0.17, 10, { inkTop: true });
        col.addCylinder('oak_dark', 0.16, 0.1, 0.37, 0.42, 0.13, 0.12, 8);
        col.addCylinder('prop_burlap', 0.16, 0.1, 0.42, 0.52, 0.12, 0.16, 8);
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'terracotta_planter':
      case 'potted_fiddle_leaf': {
        const potMat: PropMaterialId =
          prop.catalogId === 'terracotta_planter' ? 'prop_terracotta_pot' : 'prop_ceramic';
        const potH = prop.catalogId === 'terracotta_planter' ? 0.42 : 0.48;
        const potR = prop.catalogId === 'terracotta_planter' ? 0.23 : 0.22;
        col.addCylinder(potMat, 0, 0, 0, potH, potR * 0.78, potR, 10, { inkTop: true });
        col.addCylinder(potMat, 0, 0, potH - 0.07, potH + 0.02, potR + 0.03, potR + 0.035, 10, {
          topMat: 'oak_dark',
          inkTop: true,
        });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        const foliage = buildCrossedFoliageCluster({
          artId: 'broadleaf_cluster',
          widthT: prop.catalogId === 'potted_fiddle_leaf' ? 0.92 : 0.78,
          heightT: prop.catalogId === 'potted_fiddle_leaf' ? 1.18 : 0.85,
          pivotBottom: true,
        });
        foliage.position.set(0, (potH - 0.02) * ISO_3D_Y_SCALE, 0);
        container.addChild(foliage);
        animator.register({
          kind: 'foliage_sway',
          target: foliage,
          phaseHash,
          windZone,
          windSwayScale: windScale,
          baseYawDeg: 0,
          maxAmplitudeDeg: 4.8,
        });
        break;
      }

      case 'a_frame_sign': {
        // Hand-hewn oak A-frame easel + Pack 05A slate chalkboard face
        col.addBox('oak_dark', -0.28, -0.18, 0.0, 0.28, -0.1, 0.88, { inkTop: true, inkVerts: true });
        col.addBox('oak_dark', -0.28, 0.1, 0.0, 0.28, 0.18, 0.88, { inkTop: true, inkVerts: true });
        col.addBox('oak_dark', -0.3, -0.2, 0.84, 0.3, 0.2, 0.92, { inkTop: true });
        col.addBox('prop_chalkboard', -0.22, -0.2, 0.18, 0.22, -0.17, 0.8, { skipTop: true });
        col.addBox('prop_chalkboard', -0.22, 0.17, 0.18, 0.22, 0.2, 0.8, { skipTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'outdoor_shrub': {
        const shrub = buildCrossedFoliageCluster({
          artId: 'outdoor_shrub',
          widthT: 0.92,
          heightT: 0.78,
          pivotBottom: true,
        });
        container.addChild(shrub);
        animator.register({
          kind: 'foliage_sway',
          target: shrub,
          phaseHash,
          windZone: 'patio',
          windSwayScale: windScale,
          baseYawDeg: 0,
          maxAmplitudeDeg: 5.5,
        });
        break;
      }

      case 'courtyard_olive_tree': {
        col.addCylinder('prop_terracotta_pot', 0, 0, 0, 0.44, 0.22, 0.28, 10, {
          topMat: 'oak_dark',
          inkTop: true,
        });
        col.addCylinder('oak_dark', 0, 0, 0.38, 1.32, 0.09, 0.06, 8);
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        const canopy = buildCrossedFoliageCluster({
          artId: 'olive_canopy',
          widthT: 1.45,
          heightT: 1.35,
          pivotBottom: true,
        });
        canopy.position.set(0, 1.05 * ISO_3D_Y_SCALE, 0);
        container.addChild(canopy);
        animator.register({
          kind: 'foliage_sway',
          target: canopy,
          phaseHash,
          windZone: 'patio',
          windSwayScale: windScale,
          baseYawDeg: 0,
          maxAmplitudeDeg: 4.4,
        });
        break;
      }

      case 'bistro_chair_cushion': {
        // Hand-hewn oak reading chair with plush felted terracotta seat & backrest
        const legOff = 0.24;
        for (const [lx, ly] of [
          [-legOff, -legOff],
          [legOff, -legOff],
          [-legOff, legOff],
          [legOff, legOff],
        ]) {
          col.addBox('oak_dark', lx - 0.04, ly - 0.04, 0, lx + 0.04, ly + 0.04, 0.42);
        }
        col.addBox('oak_top', -0.28, -0.28, 0.38, 0.28, 0.28, 0.45, { inkTop: true });
        col.addBox('terracotta_felt', -0.24, -0.24, 0.45, 0.24, 0.24, 0.54, { inkTop: true });
        col.addBox('oak_dark', -0.28, -0.28, 0.45, 0.28, -0.2, 0.94, { inkTop: true, inkVerts: true });
        col.addBox('terracotta_felt', -0.22, -0.2, 0.52, 0.22, -0.14, 0.88);
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'woven_lounge_rug':
      case 'entry_welcome_mat': {
        const hw = entry.footprint.width * 0.46;
        const hh = entry.footprint.height * 0.46;
        const matId: PropMaterialId =
          prop.catalogId === 'woven_lounge_rug' ? 'prop_rug' : 'prop_burlap';
        col.addBox(matId, -hw, -hh, 0.008, hw, hh, 0.026, { skipBottom: true, inkTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'menu_chalkboard':
      case 'botanical_frame_art': {
        const cols = entry.wallSizeCells?.cols ?? 2;
        const rows = entry.wallSizeCells?.rows ?? 2;
        const rig = buildWallCardRig({
          artId: prop.catalogId,
          widthT: cols * 0.46,
          heightT: rows * 0.46,
          wallOffsetT: entry.wallOffsetT ?? CARD_DEPTH_OFFSETS.wallBoardT,
          pivotTop: false,
          includeContactShadow: true,
        });
        container.addChild(rig.root);
        break;
      }

      case 'floating_oak_shelf': {
        // Honey-oak plank + iron brackets + glazed ceramic canisters
        col.addBox('oak_top', -0.46, -0.02, -0.04, 0.46, 0.22, 0.04, { inkTop: true, inkVerts: true });
        col.addBox('oak_dark', -0.34, -0.02, -0.18, -0.28, 0.16, -0.04);
        col.addBox('oak_dark', 0.28, -0.02, -0.18, 0.34, 0.16, -0.04);
        // Built-in glazed stoneware canisters & copper spice pot
        col.addCylinder('prop_ceramic', -0.24, 0.1, 0.04, 0.24, 0.075, 0.072, 8, { inkTop: true });
        col.addCylinder('oak_dark', -0.24, 0.1, 0.24, 0.27, 0.08, 0.075, 8);
        col.addCylinder('prop_ceramic', 0.02, 0.1, 0.04, 0.2, 0.068, 0.065, 8, { inkTop: true });
        col.addCylinder('prop_copper', 0.26, 0.1, 0.04, 0.22, 0.07, 0.065, 8, { inkTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'brass_mug_rail': {
        // Horizontal burnished brass bar + 4 hanging ceramic mugs
        col.addBox('prop_brass', -0.44, 0.01, -0.02, 0.44, 0.07, 0.04, { inkTop: true });
        for (const mx of [-0.3, -0.1, 0.1, 0.3]) {
          col.addCylinder('prop_ceramic', mx, 0.07, -0.15, -0.03, 0.052, 0.058, 8);
        }
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'hanging_wall_fern':
      case 'trailing_pothos': {
        const potMat: PropMaterialId =
          prop.catalogId === 'hanging_wall_fern' ? 'prop_terracotta_pot' : 'prop_ceramic';
        col.addCylinder(potMat, 0, 0.02, -0.08, 0.12, 0.09, 0.12, 8, { inkTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        const isPothos = prop.catalogId === 'trailing_pothos';
        const rig = buildWallCardRig({
          artId: prop.catalogId,
          widthT: isPothos ? 0.56 : 0.52,
          heightT: isPothos ? 1.05 : 0.72,
          wallOffsetT: entry.wallOffsetT ?? CARD_DEPTH_OFFSETS.wallFoliageT,
          pivotTop: true,
          includeContactShadow: true,
        });
        rig.root.position.set(0, (isPothos ? -0.35 : -0.2) * ISO_3D_Y_SCALE, 0.02);
        container.addChild(rig.root);

        animator.register({
          kind: 'foliage_sway',
          target: rig.swayPivot,
          phaseHash,
          windZone,
          windSwayScale: windScale,
          baseYawDeg: 0,
          maxAmplitudeDeg: isPothos ? 5.8 : 4.6,
        });
        break;
      }

      case 'cafe_wall_clock': {
        // Burnished brass bezel + cream ceramic dial + live moving hour & minute hands
        col.addBox('prop_brass', -0.2, -0.02, -0.2, 0.2, 0.05, 0.2, { inkTop: true, inkVerts: true });
        col.addBox('prop_ceramic', -0.16, 0.04, -0.16, 0.16, 0.065, 0.16);
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        const handMat = registry.getMaterial<FlatMaterial>('ink_line');
        const hourPivot = new Container3D();
        hourPivot.position.set(0, 0, 0.075);
        const hourBar = createSmallBoxMesh(0.024, 0.11 * ISO_3D_Y_SCALE, 0.012, handMat, ownedGeometries);
        hourBar.position.set(0, 0.045 * ISO_3D_Y_SCALE, 0);
        hourPivot.addChild(hourBar);

        const minPivot = new Container3D();
        minPivot.position.set(0, 0, 0.082);
        const minBar = createSmallBoxMesh(0.018, 0.15 * ISO_3D_Y_SCALE, 0.012, handMat, ownedGeometries);
        minBar.position.set(0, 0.065 * ISO_3D_Y_SCALE, 0);
        minPivot.addChild(minBar);

        container.addChild(hourPivot);
        container.addChild(minPivot);
        animator.register({ kind: 'clock', hourHand: hourPivot, minuteHand: minPivot });
        break;
      }

      case 'artisan_espresso_unit':
      case 'copper_pourover_set': {
        if (prop.catalogId === 'artisan_espresso_unit') {
          col.addBox('prop_brass', -0.26, -0.16, 0, 0.26, 0.16, 0.34, { inkTop: true, inkVerts: true });
          col.addBox('prop_copper', -0.22, 0.14, 0.08, 0.22, 0.2, 0.28);
          col.addCylinder('prop_ceramic', -0.1, 0.14, 0, 0.09, 0.045, 0.05, 8);
          col.addCylinder('prop_ceramic', 0.1, 0.14, 0, 0.09, 0.045, 0.05, 8);
        } else {
          col.addBox('oak_dark', -0.16, -0.12, 0, 0.16, 0.12, 0.04, { inkTop: true });
          col.addCylinder('prop_copper', -0.08, 0, 0.04, 0.22, 0.09, 0.06, 8, { inkTop: true });
          col.addCylinder('prop_ceramic', 0.1, 0, 0.04, 0.18, 0.065, 0.075, 8, { inkTop: true });
        }
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        // Subtle rising steam puff animated via PropAnimator
        const steamMat = new FlatMaterial({
          baseColor: 0xfff8ec,
          alphaMode: 'blend',
          alpha: 0.38,
          doubleSided: true,
        });
        enforceTranslucentDepthState(steamMat, 'normal');
        ownedMaterials.push(steamMat);

        const steamPivot = new Container3D();
        steamPivot.position.set(0, 0.34 * ISO_3D_Y_SCALE, 0);
        const puff = createSmallBoxMesh(0.08, 0.08 * ISO_3D_Y_SCALE, 0.08, steamMat, ownedGeometries);
        steamPivot.addChild(puff);
        container.addChild(steamPivot);
        animator.register({
          kind: 'steam',
          target: steamPivot,
          baseY: 0.34 * ISO_3D_Y_SCALE,
          phaseHash,
        });
        break;
      }

      case 'ceramic_jar_trio': {
        col.addCylinder('prop_ceramic', -0.11, -0.02, 0, 0.18, 0.065, 0.06, 8, { inkTop: true });
        col.addCylinder('oak_dark', -0.11, -0.02, 0.18, 0.205, 0.07, 0.065, 8);
        col.addCylinder('prop_ceramic', 0.04, 0.05, 0, 0.15, 0.058, 0.055, 8, { inkTop: true });
        col.addCylinder('oak_dark', 0.04, 0.05, 0.15, 0.175, 0.062, 0.058, 8);
        col.addCylinder('prop_copper', 0.14, -0.05, 0, 0.14, 0.052, 0.048, 8, { inkTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'counter_pastry_cloche': {
        col.addCylinder('prop_ceramic', 0, 0, 0, 0.06, 0.18, 0.18, 10, { inkTop: true });
        col.addCylinder('pastry_gold', -0.05, 0.02, 0.06, 0.13, 0.06, 0.04, 8);
        col.addCylinder('pastry_gold', 0.06, -0.03, 0.06, 0.12, 0.055, 0.035, 8);
        col.addCylinder('prop_glass', 0, 0, 0.06, 0.24, 0.165, 0.145, 10);
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);
        break;
      }

      case 'tabletop_candle': {
        col.addCylinder('prop_brass', 0, 0, 0, 0.025, 0.085, 0.09, 8, { inkTop: true });
        col.addCylinder('prop_ceramic', 0, 0, 0.025, 0.13, 0.045, 0.042, 8, { inkTop: true });
        finalizeCollectorIntoContainer(col, registry, container, ownedGeometries);

        const flameMat = new Material3D({
          baseColor: 0xffe49e,
          roughness: 0.4,
          metallic: 0,
          alphaMode: 'opaque',
          emissive: { color: 0xffd27a, strength: 0 },
        });
        ownedMaterials.push(flameMat);
        const flameMesh = createSmallBoxMesh(0.035, 0.07 * ISO_3D_Y_SCALE, 0.035, flameMat, ownedGeometries);
        flameMesh.position.set(0, 0.165 * ISO_3D_Y_SCALE, 0);
        container.addChild(flameMesh);

        const glowMat = new FlatMaterial({
          baseColor: 0xffcf70,
          baseColorTexture: registry.getDecalTexture('radial_glow'),
          alphaMode: 'blend',
          alpha: 0,
          doubleSided: true,
        });
        enforceTranslucentDepthState(glowMat, 'add');
        ownedMaterials.push(glowMat);
        const glowQuad = new Mesh3D({
          geometry: new Geometry3D({
            positions: new Float32Array([-0.42, 0, -0.42, 0.42, 0, -0.42, 0.42, 0, 0.42, -0.42, 0, 0.42]),
            normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
            uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
            indices: new Uint32Array([0, 3, 2, 0, 2, 1]),
          }),
          material: glowMat,
        });
        ownedGeometries.push(glowQuad.geometry);
        glowQuad.position.set(0, 0.02 * ISO_3D_Y_SCALE, 0);
        container.addChild(glowQuad);

        animator.register({
          kind: 'candle_flicker',
          flameMesh,
          glowQuad,
          emissiveMat: flameMat,
          glowMat,
          phaseHash,
          baseGlowAlpha: 0.34,
          baseEmissiveStrength: 2.2,
        });
        break;
      }

      case 'sleeping_ginger_cat': {
        // Curled-up marmalade house cat with breathing torso pivot, ears & curled tail
        const bodyPivot = new Container3D();
        col.addCylinder('terracotta_felt', 0, 0, 0, 0.16, 0.21, 0.18, 10, { inkTop: true });
        col.addCylinder('cream_panel', 0.11, 0.06, 0.02, 0.15, 0.1, 0.09, 8);
        // Cute pointed ears + tucked tail
        col.addBox('terracotta_felt', 0.09, 0.01, 0.14, 0.14, 0.05, 0.21);
        col.addBox('terracotta_felt', 0.14, 0.07, 0.14, 0.19, 0.11, 0.21);
        col.addBox('terracotta_felt', -0.22, -0.05, 0.02, -0.1, 0.16, 0.09);
        finalizeCollectorIntoContainer(col, registry, bodyPivot, ownedGeometries);
        container.addChild(bodyPivot);
        animator.register({
          kind: 'cat_breathe',
          bodyPivot,
          phaseHash,
          baseScaleY: 1,
        });
        break;
      }

      case 'glasshouse_hanging_basket': {
        // Suspended brass hanger rod + terracotta hanging pot + trailing vine canopy
        const swayPivot = new Container3D();
        swayPivot.position.set(0, 0.55 * ISO_3D_Y_SCALE, 0);

        const basketCol = new PropMeshCollector();
        basketCol.addCylinder('prop_brass', 0, 0, -0.58, 0.0, 0.02, 0.02, 6);
        basketCol.addCylinder('prop_terracotta_pot', 0, 0, -0.78, -0.54, 0.14, 0.2, 10, {
          topMat: 'oak_dark',
          inkTop: true,
        });
        finalizeCollectorIntoContainer(basketCol, registry, swayPivot, ownedGeometries);

        const vines = buildCrossedFoliageCluster({
          artId: 'hanging_basket_vines',
          widthT: 0.85,
          heightT: 0.78,
          pivotBottom: false,
        });
        vines.position.set(0, -0.68 * ISO_3D_Y_SCALE, 0);
        swayPivot.addChild(vines);
        container.addChild(swayPivot);

        animator.register({
          kind: 'foliage_sway',
          target: swayPivot,
          phaseHash,
          windZone,
          windSwayScale: windScale,
          baseYawDeg: 0,
          maxAmplitudeDeg: 5.0,
        });
        break;
      }

      case 'glasshouse_string_lights': {
        // Catenary brass wire + 5 Edison bulbs that glow warmly at Dusk & Night
        const span = prop.spanTiles ?? entry.footprint.width;
        const bulbCount = 5;
        const cordCol = new PropMeshCollector();
        for (let i = 0; i < bulbCount - 1; i++) {
          const f0 = i / (bulbCount - 1) - 0.5;
          const f1 = (i + 1) / (bulbCount - 1) - 0.5;
          const sag0 = -Math.cos(f0 * Math.PI) * 0.22;
          const sag1 = -Math.cos(f1 * Math.PI) * 0.22;
          cordCol.addInkSegment(f0 * span, 0, sag0, f1 * span, 0, sag1);
        }
        finalizeCollectorIntoContainer(cordCol, registry, container, ownedGeometries);

        const bulbMat = new Material3D({
          baseColor: 0xffe5a8,
          roughness: 0.3,
          metallic: 0,
          alphaMode: 'opaque',
          emissive: { color: 0xffd27a, strength: 0 },
        });
        ownedMaterials.push(bulbMat);

        const bulbGlowMat = new FlatMaterial({
          baseColor: 0xffd47d,
          baseColorTexture: registry.getDecalTexture('radial_glow'),
          alphaMode: 'blend',
          alpha: 0,
          doubleSided: true,
        });
        enforceTranslucentDepthState(bulbGlowMat, 'add');
        ownedMaterials.push(bulbGlowMat);

        for (let i = 0; i < bulbCount; i++) {
          const f = i / (bulbCount - 1) - 0.5;
          const sag = -Math.cos(f * Math.PI) * 0.22 - 0.08;
          const bx = f * span;
          const bulb = createSmallBoxMesh(0.075, 0.1 * ISO_3D_Y_SCALE, 0.075, bulbMat, ownedGeometries);
          bulb.position.set(bx, sag * ISO_3D_Y_SCALE, 0);
          container.addChild(bulb);
        }

        // Shared floor/canopy warm glow quad beneath string lights
        const glowQuad = new Mesh3D({
          geometry: new Geometry3D({
            positions: new Float32Array([
              -span * 0.55, 0, -0.65,
               span * 0.55, 0, -0.65,
               span * 0.55, 0,  0.65,
              -span * 0.55, 0,  0.65,
            ]),
            normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
            uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
            indices: new Uint32Array([0, 3, 2, 0, 2, 1]),
          }),
          material: bulbGlowMat,
        });
        ownedGeometries.push(glowQuad.geometry);
        glowQuad.position.set(0, -0.22 * ISO_3D_Y_SCALE, 0);
        container.addChild(glowQuad);

        animator.register({
          kind: 'candle_flicker',
          flameMesh: null,
          glowQuad,
          emissiveMat: bulbMat,
          glowMat: bulbGlowMat,
          phaseHash,
          baseGlowAlpha: 0.26,
          baseEmissiveStrength: 2.0,
        });
        break;
      }
    }

    // Apply initial camera-aware wall culling for WALL_CELL props
    container.visible = isWallPropVisible(prop, visibleWallFaces);
    root.addChild(container);
    nodes.push({ prop, container });
  }

  return {
    root,
    nodes,
    ownedGeometries,
    ownedMaterials,
    dispose() {
      animator.clear();
      for (const g of ownedGeometries) {
        try {
          g.destroy?.();
        } catch {
          // Non-fatal
        }
      }
      for (const m of ownedMaterials) {
        try {
          m.destroy?.();
        } catch {
          // Non-fatal
        }
      }
      ownedGeometries.length = 0;
      ownedMaterials.length = 0;
      root.destroy({ children: true });
    },
  };
}

/**
 * Fast visibility sync when the player rotates the camera (`SE / SW / NW / NE`):
 * toggles `.visible` on `WALL_CELL` containers without rebuilding any geometry.
 */
export function syncWallPropCullingVisibility(
  scene: BuiltDecorPropScene | null,
  visibleWallFaces: ReadonlyMap<string, VisibleWallFaceInfo>
): void {
  if (!scene) return;
  for (let i = 0; i < scene.nodes.length; i++) {
    const node = scene.nodes[i];
    if (node.prop.mountDomain === 'WALL_CELL') {
      node.container.visible = isWallPropVisible(node.prop, visibleWallFaces);
    }
  }
}
