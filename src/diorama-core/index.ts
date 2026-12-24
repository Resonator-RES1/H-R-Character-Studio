/**
 * Hearth & Roast — Isolated Building, Room, Prop & Procedural Material Core
 *
 * Extracted from Resonator-RES1/Hearth-and-Roast-2- (main) with zero game-loop,
 * UI, DB/persistence, audio, agent, or puppet dependencies.
 *
 * Exported as namespaced sub-domains plus convenient top-level re-exports for
 * the primary compilers, catalogs, and registries to prevent symbol collisions.
 */

export * as dioramaRooms from './dioramaSim/dioramaRooms';
export * as dioramaPlacement from './dioramaSim/dioramaPlacement';
export * as dioramaSpatial from './dioramaSpatial/types';
export * as dioramaGrid from './dioramaSpatial/gridSolver';
export * as dioramaLayouts from './dioramaSpatial/dioramaLayouts/catalog';
export * as dioramaCamera from './dioramaSpatial/dioramaCamera/isoProjection';
export * as dioramaPixi3DCamera from './dioramaSpatial/dioramaCamera/pixi3dCamera';
export * as dioramaMaterials from './dioramaMaterials';
export * as dioramaSwatches from './swatches';
export * as dioramaStyles from './dioramaStyles';
export * as dioramaArchitecture from './dioramaArchitecture';
export * as dioramaProps from './dioramaProps';

export { buildCafe3DMeshBatches } from './dioramaArchitecture';
export {
  compileCompositeScene,
  type CompiledCompositeScene,
} from './dioramaArchitecture/compositeCompiler';
export {
  MaterialRegistry,
  type PropMaterialId,
} from './dioramaMaterials';
export {
  DECOR_PROP_CATALOG,
  SMART_PROP_CATALOG,
  PLACEABLE_SMART_PROPS,
} from './dioramaSim/dioramaPlacement';
export {
  PropAnimator,
  buildDecorProps3DScene,
  buildWallCardRig,
  extractCanonicalWallsFromScene,
  isWallPropVisible,
  raycastVisibleWallFace,
  syncWallPropCullingVisibility,
} from './dioramaProps';
