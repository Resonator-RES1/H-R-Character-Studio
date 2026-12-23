import {
  CANONICAL_WALL_HALF_T,
  CANONICAL_WALL_THICKNESS,
  classifyVertexCorner,
  classifyWallDividerStyle,
  isConservatoryArchetype,
  isOutdoorArchetype,
  isSolidFootprintCell,
  resolvePartitionMaterial,
  resolveThresholdSaddleSlot,
} from './boundarySolver';
import {
  decomposeTilesIntoRectangularBays,
  getLotInteriorTiles,
  resolveConnectorStyle,
  shouldDissolveSeam,
} from '../dioramaSpatial/dioramaLayouts/catalog';
import { getLotRect } from '../dioramaSpatial/gridSolver';
import { isFrontCutawayDir, worldToCameraUV } from '../dioramaSpatial/dioramaCamera/isoProjection';
import {
  MaterialSlotId,
  RoomArchetypePreset,
  StructuralRoofStyle,
  getRoomPreset,
} from '../dioramaMaterials/slots';
import {
  CameraAngle,
  CardinalDir,
  ConnectorStyle,
  EdgeOrientation,
  LotArchetypeId,
  SolvedWorldGeometry,
  TileCell,
} from '../dioramaSpatial/types';

export { CANONICAL_WALL_THICKNESS, CANONICAL_WALL_HALF_T };

/**
 * Single uniform canonical wall thickness (0.45T / ±0.225T) shared across outer perimeter walls,
 * shared interior partitions, WALL_CELL prop anchors, 0.5T wall sub-grid overlays, and station plinths.
 */
export const WALL_THICKNESS = CANONICAL_WALL_THICKNESS;
export const HALF_WALL_THICKNESS = CANONICAL_WALL_HALF_T;

/**
 * Exact canonical structural metrics for the unified Z0–Z5 Room Composite Backbone (2-tier gauge system).
 */
export const COMPOSITE_METRICS = {
  plinthHeight: 0.55,
  plinthOverhangExtra: 0.08,
  /** Flush exterior cut-stone perimeter walkway apron width (#2) */
  exteriorApronWidth: 0.55,
  /** Single canonical wall thickness (Inner === Outer = 0.45T) */
  wallThickness: CANONICAL_WALL_THICKNESS,
  /** Internal dividing walls match outer perimeter thickness strictly (0.45T) */
  dividerWallThickness: CANONICAL_WALL_THICKNESS,
  wallHeightFull: 4.0,
  wallHeightCutaway: 1.2,
  /** Height of open timber balustrades / patio railings (keeps full floor sightlines open) */
  openRailingHeight: 0.85,
  /** Grounded 0.35T cut-stone base curb height for enclosed glasshouse curtain walls */
  glassCurbHeight: 0.35,
  cutawayRampLength: 1.5,
  /** Unified flat lower dado band datum (0.00T–1.00T) */
  dadoBandHeight: 1.0,
  exteriorDadoHeight: 1.0,
  interiorBaseboardHeight: 1.0,
  /** Flush dado face relief (+0.018T -> ±0.243T, seating flush against 0.25T counters/toe-kicks) */
  dadoFaceRelief: 0.018,
  /** Primary masonry corner & T-/X-junction pier width (0.62T -> ±0.310T) */
  pierSize: 0.62,
  pierHalfSize: 0.31,
  /** Stepped pier footing base & eave capital width (0.68T -> ±0.340T) */
  pierStepSize: 0.68,
  pierStepHalfSize: 0.34,
  /** Stepped pier footing reveal height (0.00T–0.28T) */
  pierBaseHeight: 0.28,
  /** Continuous wall coping & eave header beam width (0.54T -> ±0.270T) × height (0.45T: 3.55T–4.00T) */
  eaveHeaderWidth: 0.54,
  eaveHeaderHalfWidth: 0.27,
  eaveHeaderHeight: 0.45,
  eaveHeaderBottomZ: 3.55,
  /** Portal doorway arch frame depth (0.52T -> ±0.260T) and jamb width (0.22T) */
  portalFrameDepth: 0.52,
  portalFrameHalfDepth: 0.26,
  portalJambWidth: 0.22,
  archWidth: 2.0,
  archHeight: 3.2,
  archSpringZ: 2.25,
  windowWidth: 1.5,
  windowHeight: 1.8,
  windowSillZ: 1.0,
  /** Secondary gauge — Window casing depth (0.50T -> ±0.250T) & jamb width (0.11T) */
  windowCasingDepth: 0.5,
  windowCasingHalfDepth: 0.25,
  windowCasingWidth: 0.11,
  /** Simple beveled window sill projection (+0.10T past wall face -> ±0.325T) */
  windowSillProjection: 0.1,
  /** Thickened window mullions (0.09T -> ±0.045T) with zero sub-tracery */
  windowMullionWidth: 0.09,
  /** Minimum clearance from any perpendicular T-junction wall or corner pier */
  windowJunctionBuffer: 1.0,
  /** Minimum clear unobstructed wall span required to place a window */
  windowMinClearSpan: 2.5,
  /** Secondary gauge — Glasshouse barrel-vault ribs (0.16T wide × 0.18T deep) */
  vaultRibWidth: 0.16,
  vaultRibDepth: 0.18,
  /** Secondary gauge — Dynamic Glasshouse Cutaway Collar (0.22T wide × 0.16T thick) */
  glasshouseCollarWidth: 0.22,
  glasshouseCollarThickness: 0.16,
  /** Tier 4 — Station toe-kick plinth height (0.14T) & utility wall rail elevation (1.65T) */
  stationToeKickHeight: 0.14,
  stationWallRailZ: 1.65,
  /** Tier 4 — Unused modular portal socket blanking plug width (2.00T) */
  blankingPlugWidth: 2.0,
  cornerPostSize: 0.62,
  headerBeamThickness: 0.45,
  vaultApexRise: 0.68,
} as const;

/**
 * Architectural boundary presentation mode for the Unified Cutaway Diorama:
 * - `solid`: Full-height 4.00T plaster wall or masonry partition
 * - `cutaway_half`: Camera-facing front wall dropped into a sculpted 1.20T S-curve half-wall
 * - `open_slab`: Open doorway gap or dropped outdoor courtyard edge flush with the floor slab
 * - `timber_beam`: Public ↔ Public open post-and-beam divider with open-zone floor inlay border
 * - `low_railing`: Indoor ↔ Outdoor Patio or rear patio low timber railing / planter curb
 * - `glass_curb`: Glasshouse ↔ Glasshouse iron mullions & low stone curb
 */
export type WallDividerStyle =
  | 'solid'
  | 'cutaway_half'
  | 'open_slab'
  | 'timber_beam'
  | 'low_railing'
  | 'glass_curb';

/**
 * Smooth cubic-Hermite S-curve ramp whose top tangent at dist=0 meets highZ (4.0T)
 * horizontally and whose bottom tangent at dist=rampLen meets lowZ (1.2T) horizontally
 * with zero vertical gap or kink.
 */
export function sampleSCurveRampZ(
  distFromHighEnd: number,
  highZ: number = COMPOSITE_METRICS.wallHeightFull,
  lowZ: number = COMPOSITE_METRICS.wallHeightCutaway,
  rampLen: number = COMPOSITE_METRICS.cutawayRampLength
): number {
  if (rampLen <= 0) return lowZ;
  const s = distFromHighEnd / rampLen;
  if (s <= 0) return highZ;
  if (s >= 1) return lowZ;
  const smooth = s * s * (3 - 2 * s);
  return highZ + (lowZ - highZ) * smooth;
}

/**
 * Samples wall height along a segment [0..1] whose endpoint vertex heights (hA, hB)
 * are solved vertex-first before any ramp generation. Guarantees exact endpoint height
 * continuity and zero pinched V-dips.
 */
export function sampleWallSegmentZ(
  t: number,
  length: number,
  rampAtA: 'none' | 'rise_to_full' | 'drop_to_cutaway',
  rampAtB: 'none' | 'rise_to_full' | 'drop_to_cutaway',
  baseHeight: number,
  cutawayLerp: number = 1,
  trimStart: number = 0,
  trimEnd: number = 0
): number {
  const fullH = COMPOSITE_METRICS.wallHeightFull;
  const cutH = COMPOSITE_METRICS.wallHeightCutaway;
  const lowH = fullH + (cutH - fullH) * cutawayLerp;
  const effectiveBase =
    baseHeight <= cutH + 0.01 ? lowH : baseHeight;

  const hasA = rampAtA !== 'none';
  const hasB = rampAtB !== 'none';
  if (!hasA && !hasB) return effectiveBase;

  const safeLen = Math.max(0.05, length);
  const netLen = Math.max(0.05, safeLen - trimStart - trimEnd);
  const maxRamp = hasA && hasB ? netLen * 0.45 : netLen;
  const rampLen = Math.min(COMPOSITE_METRICS.cutawayRampLength, maxRamp);
  const distA = Math.max(0, t * safeLen - trimStart);
  const distB = Math.max(0, (1 - t) * safeLen - trimEnd);

  if (rampAtA === 'rise_to_full' && distA < rampLen) {
    return sampleSCurveRampZ(distA, fullH, effectiveBase, rampLen);
  }
  if (rampAtB === 'rise_to_full' && distB < rampLen) {
    return sampleSCurveRampZ(distB, fullH, effectiveBase, rampLen);
  }
  if (rampAtA === 'drop_to_cutaway' && distA < rampLen) {
    return sampleSCurveRampZ(rampLen - distA, effectiveBase, lowH, rampLen);
  }
  if (rampAtB === 'drop_to_cutaway' && distB < rampLen) {
    return sampleSCurveRampZ(rampLen - distB, effectiveBase, lowH, rampLen);
  }
  return effectiveBase;
}

// ---------------------------------------------------------------------------
// Z0 · Foundation & Closed-Loop Mitered Perimeter Plinth
// ---------------------------------------------------------------------------

export interface Z0GroundShadow {
  lotId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Z0PerimeterVertex {
  x: number;
  y: number;
  /** Outward unit normal of incoming edge */
  nxPrev: number;
  nyPrev: number;
  /** Outward unit normal of outgoing edge */
  nxNext: number;
  nyNext: number;
  /** Miter point at outer wall face (+hw) */
  wallOuterX: number;
  wallOuterY: number;
  /** Miter point at top outer plinth rim (+hw + plinthOverhangExtra) */
  plinthTopX: number;
  plinthTopY: number;
  /** Miter point at bottom outer plinth base (slightly flared) */
  plinthBotX: number;
  plinthBotY: number;
  /** Miter point at outer edge of the 0.55T flush exterior perimeter apron (#2) */
  apronOuterX: number;
  apronOuterY: number;
  isConvex: boolean;
  isConcave: boolean;
}

export interface Z0PlinthSegment {
  id: string;
  /** Centerline start & end in world space */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Exact mitered inner top edge (outer wall face) */
  inA: { x: number; y: number };
  inB: { x: number; y: number };
  /** Exact mitered outer top edge of the 0.55T beveled cut-stone plinth */
  topA: { x: number; y: number };
  topB: { x: number; y: number };
  /** Exact mitered outer bottom edge of the 0.55T beveled cut-stone plinth */
  botA: { x: number; y: number };
  botB: { x: number; y: number };
  /** Exact mitered outer edge of the 0.55T flush exterior perimeter walkway apron (#2) */
  apronA: { x: number; y: number };
  apronB: { x: number; y: number };
  outwardDir: CardinalDir;
  length: number;
  slotId: MaterialSlotId;
  isCameraFront: boolean;
  isEntranceNotch: boolean;
  /** True when start/end is a concave miter corner (used for clean sorting) */
  concaveA: boolean;
  concaveB: boolean;
  /** True when start/end is a convex outer 90-degree corner */
  convexA: boolean;
  convexB: boolean;
  /** True when start/end abuts an open entrance step notch */
  exposedEndA: boolean;
  exposedEndB: boolean;
  depth: number;
}

export interface Z0PerimeterLoop {
  id: string;
  vertices: Z0PerimeterVertex[];
  segments: Z0PlinthSegment[];
}

export interface Z0EntranceSteps {
  id: string;
  orientation: EdgeOrientation;
  /** Flush doorway cheek coordinates on the half-integer perimeter centerline */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  outwardDir: CardinalDir;
  slotId: MaterialSlotId;
  isCameraFront: boolean;
  depth: number;
}

export type Z0PlinthQueueItem =
  | { kind: 'plinth_seg'; depth: number; segment: Z0PlinthSegment }
  | { kind: 'steps'; depth: number; steps: Z0EntranceSteps };

export interface Z0FoundationLayer {
  groundShadows: Z0GroundShadow[];
  perimeterLoops: Z0PerimeterLoop[];
  plinthQueue: Z0PlinthQueueItem[];
  entranceSteps: Z0EntranceSteps | null;
}

// ---------------------------------------------------------------------------
// Z1 · Floor System
// ---------------------------------------------------------------------------

export interface Z1SubfloorSlab {
  lotId: string;
  archetypeId: LotArchetypeId;
  x: number;
  y: number;
  width: number;
  height: number;
  floorSlot: MaterialSlotId;
}

export interface Z1FloorTile {
  cell: TileCell;
  floorSlot: MaterialSlotId;
  depth: number;
}

/**
 * Flush floor continuation strips around each lot's interior edge so
 * floors seat right up to the inner face of 0.45T walls with zero void gap.
 */
export interface Z1FloorSkirt {
  x: number;
  y: number;
  width: number;
  height: number;
  floorSlot: MaterialSlotId;
  lotId: string;
}

export interface Z1ThresholdSaddle {
  id: string;
  orientation: EdgeOrientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Centerline coordinates already sit on the half-integer lattice; inwardOffset = 0 */
  inwardOffset: number;
  thickness: number;
  slotId: MaterialSlotId;
  isEntranceDoor: boolean;
  depth: number;
}

/**
 * Component #6 — Open-Zone Floor Inlay Border separating open-plan interior zones
 * (e.g., Brew Hall ↔ Hearth Lounge or open patio/timber thresholds) cleanly flush on Z1.
 */
export interface Z1FloorInlayBorder {
  id: string;
  orientation: EdgeOrientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  slotId: MaterialSlotId;
  depth: number;
}

export interface Z1FloorLayer {
  subfloorSlabs: Z1SubfloorSlab[];
  floorSkirts: Z1FloorSkirt[];
  floorTiles: Z1FloorTile[];
  thresholdSaddles: Z1ThresholdSaddle[];
  floorInlays: Z1FloorInlayBorder[];
}

// ---------------------------------------------------------------------------
// Z2 · Wall Core, Trim & Topological Wall-Cap Graph
// ---------------------------------------------------------------------------

export type CapVertexKind = 'End' | 'Straight' | 'L' | 'T' | 'X';

export interface Z2WallSegment {
  id: string;
  orientation: EdgeOrientation;
  /** Exact wall centerline coordinates on the half-integer / integer doorway lattice */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  kind: 'outer' | 'divider';
  isCutaway: boolean;
  /** Architectural presentation mode for open diorama framing & sightlines */
  dividerStyle: WallDividerStyle;
  archetypeId: LotArchetypeId;
  outwardDir: CardinalDir | null;
  /** Centerline is already in (x1,y1)->(x2,y2), so inwardOffset is 0 */
  inwardOffset: number;
  /** Uniform WALL_THICKNESS (0.5T) for both outer & divider walls */
  thickness: number;
  /** Exact miter extensions for exterior face (+hw convex, -hw concave, 0 open end/T) */
  extOuterA: number;
  extOuterB: number;
  /** Exact miter extensions for interior face (-hw convex, +hw concave, -hw T-junction) */
  extInnerA: number;
  extInnerB: number;
  /** True when this end meets a co-planar archway opening (suppresses vertical plaster splice line) */
  abutsArchA: boolean;
  abutsArchB: boolean;
  /** True when this end connects into a fused topological junction */
  fusedCapA: boolean;
  fusedCapB: boolean;
  /** True when this end abuts a structural corner post */
  abutsPostA: boolean;
  abutsPostB: boolean;
  /** Vertex-first solved heights at endpoints A and B */
  heightA: number;
  heightB: number;
  /** Base target wall height (4.0T full or 1.2T cutaway/half) */
  baseHeight: number;
  /** Smooth 1.5T S-curve ramp at start (A) or end (B) connecting 4.0T <-> 1.2T */
  rampAtA: 'none' | 'rise_to_full' | 'drop_to_cutaway';
  rampAtB: 'none' | 'rise_to_full' | 'drop_to_cutaway';
  /** Material slots */
  wallBodySlot: MaterialSlotId;
  wallCapSlot: MaterialSlotId;
  exteriorDadoSlot: MaterialSlotId;
  interiorBaseboardSlot: MaterialSlotId;
  structuralFrameSlot: MaterialSlotId;
  /** Z3 window slots & layout attached to this outer wall span */
  windows: Z3WindowAperture[];
  /** Z4 outer perimeter header beam & knee braces attached strictly to outer perimeter spans */
  headerBeam: Z4HeaderBeam | null;
  kneeBraces: Z4KneeBrace[];
  depth: number;
  layerOrder: number;
}

export interface Z2CapJunction {
  id: string;
  vx: number;
  vy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  vertexKind: CapVertexKind;
  height: number;
  isCutaway: boolean;
  isConcave: boolean;
  isOuter: boolean;
  /** True when junction connects only open timber_beam / low_railing / glass_curb edges (no solid plaster wall) */
  isOpenFrame: boolean;
  /** True when junction connects only low_railing edges (renders as compact corner railing post) */
  isLowRailingOnly: boolean;
  wallBodySlot: MaterialSlotId;
  wallCapSlot: MaterialSlotId;
  exteriorDadoSlot: MaterialSlotId;
  interiorBaseboardSlot: MaterialSlotId;
  /** Which cardinal sides of this square junction connect to a fused co-height wall (no miter crease) */
  fusedN: boolean;
  fusedE: boolean;
  fusedS: boolean;
  fusedW: boolean;
  /** Which cardinal sides have a co-material wall edge (used for perimeter ink extraction) */
  sameMatN: boolean;
  sameMatE: boolean;
  sameMatS: boolean;
  sameMatW: boolean;
  depth: number;
}

export interface Z2CapRibbon {
  id: string;
  orientation: EdgeOrientation;
  /** Full centerline start & end */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  /** Trimmed start/end distance along centerline where ribbon meets junction squares (0 at open Ends) */
  trimStart: number;
  trimEnd: number;
  thickness: number;
  heightA: number;
  heightB: number;
  baseHeight: number;
  isCutaway: boolean;
  rampAtA: 'none' | 'rise_to_full' | 'drop_to_cutaway';
  rampAtB: 'none' | 'rise_to_full' | 'drop_to_cutaway';
  wallCapSlot: MaterialSlotId;
  isTimberTop: boolean;
  isArchwayCap: boolean;
  /** True when this ribbon sits on the exterior outer perimeter of the composite building */
  isOuter: boolean;
  outwardDir: CardinalDir | null;
  /** True when endpoint connects to a junction square (suppresses end-cap stroke) */
  fusedA: boolean;
  fusedB: boolean;
  /** True when endpoint connects to a co-material cap (suppresses highlight break & cross-ink) */
  sameMatA: boolean;
  sameMatB: boolean;
  /** Depth layer bucket: 'rear_low' (drawn before 4.0T walls in front), or 'unified' (topological cap pass) */
  passBucket: 'rear_low' | 'unified';
  depth: number;
}

export interface Z2TopologicalCapGraph {
  vertices: Map<string, { x: number; y: number; height: number; kind: CapVertexKind }>;
  junctions: Z2CapJunction[];
  ribbons: Z2CapRibbon[];
}

// ---------------------------------------------------------------------------
// Z3 · Apertures, Frames, Mullions & Glass
// ---------------------------------------------------------------------------

export interface Z3WindowAperture {
  id: string;
  /** Center fraction along parent wall segment (0..1) */
  centerFrac: number;
  /** World-space coordinate along the wall axis */
  centerCoord: number;
  widthTiles: number;
  heightTiles: number;
  sillZ: number;
  frameSlot: MaterialSlotId;
  mullionSlot: MaterialSlotId;
  glassSlot: MaterialSlotId;
}

export interface Z3ArchwayOpening {
  id: string;
  orientation: EdgeOrientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  archHeight: number;
  springZ: number;
  wallHeight: number;
  kind: 'archway' | 'entrance';
  isCutaway: boolean;
  isEntranceDoor: boolean;
  /** True when an indoor-to-entry-patio main archway hosts the 22:45 wooden CLOSED door */
  isClosingDoorArch?: boolean;
  /** True when both sides of this archway are conservatory_glass archetypes (open glasshouse portal) */
  isGlassPortal: boolean;
  /** Architectural presentation mode for open diorama framing & sightlines */
  dividerStyle: WallDividerStyle;
  archetypeId: LotArchetypeId;
  outwardDir: CardinalDir | null;
  inwardOffset: number;
  /** Clamped strictly to WALL_THICKNESS (0.5T) — zero overhanging cap lip */
  thickness: number;
  wallBodySlot: MaterialSlotId;
  wallCapSlot: MaterialSlotId;
  interiorBaseboardSlot: MaterialSlotId;
  structuralFrameSlot: MaterialSlotId;
  /** Outer perimeter rear entrance keeps a Z4 header beam; internal archways NEVER do */
  headerBeam: Z4HeaderBeam | null;
  depth: number;
  layerOrder: number;
}

// ---------------------------------------------------------------------------
// Z4 · Primary Structural Framing (Outer Perimeter Only)
// ---------------------------------------------------------------------------

export interface Z4CornerPost {
  id: string;
  vx: number;
  vy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  height: number;
  isCroppedCutaway: boolean;
  isConcave: boolean;
  slotId: MaterialSlotId;
  plinthBaseSlot: MaterialSlotId;
  depth: number;
}

export interface Z4KneeBrace {
  end: 'A' | 'B';
  spanTiles: number;
  dropTiles: number;
  slotId: MaterialSlotId;
}

export interface Z4HeaderBeam {
  thickness: number;
  slotId: MaterialSlotId;
  roofRibStyle: StructuralRoofStyle;
}

export interface Z4BarrelVaultRib {
  id: string;
  lotId: string;
  /** Walkable interior rect of the glasshouse */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Strict world-space clip bounds for ribs, roof glazing, and header plates (zero overhang) */
  clipMinX: number;
  clipMaxX: number;
  clipMinY: number;
  clipMaxY: number;
  /** Span axis along which arched ribs cross */
  archAxis: 'X' | 'Y';
  /** Camera-rear wall side where the barrel-vault eave seats */
  eaveSide: CardinalDir;
  /** True when the eave side is an EXTERIOR_PERIMETER wall */
  eaveIsOuter: boolean;
  /** Per-side inward insets relative to lot interior rect */
  insetN: number;
  insetE: number;
  insetS: number;
  insetW: number;
  /** Sides abutting a non-glass SHARED_DIVIDER that require a flush recessed bulkhead stop */
  bulkheadSides: Record<CardinalDir, boolean>;
  /** Sides abutting a same-archetype DISSOLVE_SEAM where roof bays merge cleanly */
  mergedSides: Record<CardinalDir, boolean>;
  /** Sides abutting another conservatory glass archetype (aligned sage rails & open portal) */
  glassPortalSides: Record<CardinalDir, boolean>;
  /** True when camera-quadrant-aware Dynamic Glasshouse Cutaway Collar (#19) is active */
  cutawayEnabled?: boolean;
  eaveZ: number;
  apexZ: number;
  frameSlot: MaterialSlotId;
  glassSlot: MaterialSlotId;
  depth: number;
}

// ---------------------------------------------------------------------------
// Z5 · Micro-Occlusion (Corner AO & Archway Intrados AO)
// ---------------------------------------------------------------------------

export interface Z5CornerAO {
  id: string;
  kind: 'wall_baseboard' | 'archway_intrados';
  orientation: EdgeOrientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  inwardOffset: number;
  thickness: number;
  spreadDirX: number;
  spreadDirY: number;
  depth: number;
}

// ---------------------------------------------------------------------------
// Unified Depth-Sorted Structural Queue & Compiled Scene Contract
// ---------------------------------------------------------------------------

export interface SolidJunctionSideInfo {
  hasWall: boolean;
  wallHeight: number;
  wallBodySlot: MaterialSlotId | null;
  wallCapSlot: MaterialSlotId | null;
  isExteriorFace: boolean;
  /** True when the face continues a co-planar wall face on the perpendicular axes */
  coplanarNeg: boolean;
  coplanarPos: boolean;
  /** True when the perpendicular wall along this face carries a timber/metal header beam */
  hasHeaderBeam: boolean;
  headerSlot: MaterialSlotId | null;
}

export interface CompiledSolidJunction {
  kind: 'solid_junction';
  id: string;
  vx: number;
  vy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  junction: Z2CapJunction | null;
  post: Z4CornerPost | null;
  sides: Record<CardinalDir, SolidJunctionSideInfo>;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  depth: number;
  layerOrder: number;
}

export interface CompiledSolidWall {
  kind: 'solid_wall';
  id: string;
  wall: Z2WallSegment;
  ribbon: Z2CapRibbon;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  depth: number;
  layerOrder: number;
}

export interface CompiledSolidArchway {
  kind: 'solid_archway';
  id: string;
  archway: Z3ArchwayOpening;
  ribbon: Z2CapRibbon | null;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  depth: number;
  layerOrder: number;
}

export type CompiledSolidItem =
  | CompiledSolidJunction
  | CompiledSolidWall
  | CompiledSolidArchway;

export type CompiledStructureItem =
  | { kind: 'z2_wall'; depth: number; layerOrder: number; wall: Z2WallSegment }
  | { kind: 'z3_archway'; depth: number; layerOrder: number; archway: Z3ArchwayOpening }
  | { kind: 'z4_corner_post'; depth: number; layerOrder: number; post: Z4CornerPost };

export interface CompiledCompositeScene {
  geometry: SolvedWorldGeometry;
  angle: CameraAngle;
  z0: Z0FoundationLayer;
  z1: Z1FloorLayer;
  z2: {
    walls: Z2WallSegment[];
    capJunctions: Z2CapJunction[];
    capGraph: Z2TopologicalCapGraph;
  };
  z3: {
    archways: Z3ArchwayOpening[];
    windows: Z3WindowAperture[];
  };
  z4: {
    cornerPosts: Z4CornerPost[];
    headerBeams: Z4HeaderBeam[];
    kneeBraces: Z4KneeBrace[];
    barrelVaults: Z4BarrelVaultRib[];
  };
  z5: {
    cornerAOs: Z5CornerAO[];
  };
  /** Legacy vertical body queue retained for backward contract compatibility */
  structureQueue: CompiledStructureItem[];
  /** Exact 2.5D disjoint-prism topological painter's queue (walls, archways, junctions + caps atomically) */
  solidQueue: CompiledSolidItem[];
}

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

function vKey(x: number, y: number): string {
  return `${Math.round(x * 2) / 2},${Math.round(y * 2) / 2}`;
}

export { classifyVertexCorner };

function miterOffset(
  vx: number,
  vy: number,
  nxPrev: number,
  nyPrev: number,
  nxNext: number,
  nyNext: number,
  d: number
): { x: number; y: number } {
  if (nxPrev === nxNext && nyPrev === nyNext) {
    return { x: vx + nxPrev * d, y: vy + nyPrev * d };
  }
  return { x: vx + (nxPrev + nxNext) * d, y: vy + (nyPrev + nyNext) * d };
}

interface ShiftedCell {
  ix: number;
  iy: number;
  lotId: string;
  archetypeId: LotArchetypeId;
  connectorStyle?: ConnectorStyle;
}

interface RawGraphEdge {
  id: string;
  orientation: EdgeOrientation;
  /** World coordinates along half-integer / integer doorway lattice (always x1<=x2, y1<=y2) */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'outer' | 'divider' | 'archway' | 'entrance';
  outwardDir: CardinalDir | null;
  archetypeA: LotArchetypeId | null;
  connectorStyleA?: ConnectorStyle;
  archetypeB: LotArchetypeId | null;
  connectorStyleB?: ConnectorStyle;
  lotAId: string | null;
  lotBId: string | null;
  isEntranceDoor: boolean;
}

interface DirectedPerimStep {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  outwardDir: CardinalDir;
  archetypeId: LotArchetypeId;
  connectorStyle?: ConnectorStyle;
  lotId: string;
}

/**
 * Places windows on a rear outer wall while strictly enforcing the 1.0-tile T-junction
 * & corner-post buffer and suppressing any window when the unobstructed span is < 2.5 tiles.
 */
function buildClearedWindowsForWall(
  wallId: string,
  orientation: EdgeOrientation,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: 'outer' | 'divider',
  isCutaway: boolean,
  preset: RoomArchetypePreset,
  obstructionCoords: number[],
  hasObstructionA: boolean,
  hasObstructionB: boolean,
  tallPerpOccludingA = false,
  tallPerpOccludingB = false
): Z3WindowAperture[] {
  if (kind !== 'outer' || isCutaway) return [];
  if (preset.windowLayout === 'none' || preset.windowLayout === 'glazed_shell') return [];

  const s0 = orientation === 'H' ? x1 : y1;
  const s1 = orientation === 'H' ? x2 : y2;
  const totalLen = s1 - s0;
  if (totalLen < COMPOSITE_METRICS.windowMinClearSpan) return [];

  const buffer = COMPOSITE_METRICS.windowJunctionBuffer;
  const winW = COMPOSITE_METRICS.windowWidth;
  const minClear = COMPOSITE_METRICS.windowMinClearSpan;
  const tallOcclusionExtra = 2.25;

  // Collect interior perpendicular obstructions strictly inside (s0, s1)
  const internalObs = obstructionCoords
    .filter((c) => c > s0 + 0.05 && c < s1 - 0.05)
    .sort((a, b) => a - b);

  // Deduplicate nearby obstructions
  const splitPts: Array<{ coord: number; obstructed: boolean; tallOccluding: boolean }> = [
    { coord: s0, obstructed: hasObstructionA, tallOccluding: tallPerpOccludingA },
  ];
  for (const c of internalObs) {
    if (c - splitPts[splitPts.length - 1].coord > 0.05) {
      splitPts.push({ coord: c, obstructed: true, tallOccluding: false });
    }
  }
  splitPts.push({ coord: s1, obstructed: hasObstructionB, tallOccluding: tallPerpOccludingB });

  const windows: Z3WindowAperture[] = [];
  let winIdx = 0;

  for (let i = 0; i < splitPts.length - 1; i++) {
    const a = splitPts[i];
    const b = splitPts[i + 1];
    const rawSpan = b.coord - a.coord;
    // Clear unobstructed span excluding exact wall half-widths (inner faces) at obstructed ends
    const clearStart = a.coord + (a.obstructed ? HALF_WALL_THICKNESS : 0);
    const clearEnd = b.coord - (b.obstructed ? HALF_WALL_THICKNESS : 0);
    const clearSpan = clearEnd - clearStart;

    if (clearSpan < minClear - 1e-6) continue;

    // Enforce strict 1.0-tile junction buffer measured from exact inner face (centerline ± HALF_WALL_THICKNESS)
    // plus isometric 4.0T perpendicular divider occlusion margin when a perpendicular divider projects across this wall.
    const safeStart =
      a.coord +
      (a.obstructed
        ? HALF_WALL_THICKNESS + buffer + (a.tallOccluding ? tallOcclusionExtra : 0)
        : HALF_WALL_THICKNESS);
    const safeEnd =
      b.coord -
      (b.obstructed
        ? HALF_WALL_THICKNESS + buffer + (b.tallOccluding ? tallOcclusionExtra : 0)
        : HALF_WALL_THICKNESS);
    const usableSpan = safeEnd - safeStart;
    if (usableSpan < winW - 1e-6) continue;

    const centers: number[] = [];
    if (rawSpan >= 13.0) {
      const bayPitch = preset.windowLayout === 'double' ? 4.4 : 6.0;
      const maxFit = Math.max(1, Math.floor((usableSpan + 1.1) / (winW + 1.1)));
      const targetCount = Math.min(maxFit, Math.max(2, Math.round(rawSpan / bayPitch)));
      const step = usableSpan / targetCount;
      for (let wi = 0; wi < targetCount; wi++) {
        centers.push(safeStart + step * (wi + 0.5));
      }
    } else if (preset.windowLayout === 'double' && usableSpan >= winW * 2 + 1.35 && rawSpan >= 6.0) {
      // Two balanced windows centered symmetrically inside the clear unobstructed span
      const offset = Math.min(usableSpan * 0.27, (usableSpan - winW) * 0.5);
      const mid = (safeStart + safeEnd) * 0.5;
      const c1 = mid - Math.max(winW * 0.5 + 0.45, offset);
      const c2 = mid + Math.max(winW * 0.5 + 0.45, offset);
      if (c1 - winW * 0.5 >= safeStart - 1e-6 && c2 + winW * 0.5 <= safeEnd + 1e-6) {
        centers.push(c1, c2);
      } else {
        centers.push(mid);
      }
    } else {
      // Shift window strictly to the center of the clear unobstructed span
      centers.push((safeStart + safeEnd) * 0.5);
    }

    for (const centerCoord of centers) {
      const centerFrac = (centerCoord - s0) / totalLen;
      windows.push({
        id: `${wallId}-win-${winIdx++}`,
        centerFrac,
        centerCoord,
        widthTiles: winW,
        heightTiles: COMPOSITE_METRICS.windowHeight,
        sillZ: COMPOSITE_METRICS.windowSillZ,
        frameSlot: preset.slots.windowFrame,
        mullionSlot: preset.slots.mullionGrid,
        glassSlot: preset.slots.glassPane,
      });
    }
  }

  return windows;
}

// ---------------------------------------------------------------------------
// Main Pure Deterministic Topological Multi-Pass Compiler (Z0 through Z5)
// ---------------------------------------------------------------------------

export function compileCompositeScene(
  geometry: SolvedWorldGeometry,
  angle: CameraAngle
): CompiledCompositeScene {
  const cx = geometry.bounds.centerX;
  const cy = geometry.bounds.centerY;
  const wallT = WALL_THICKNESS;
  const hw = HALF_WALL_THICKNESS;
  const plinthOuterDist = hw + COMPOSITE_METRICS.plinthOverhangExtra; // 0.305T
  const plinthBotDist = plinthOuterDist + 0.055; // 0.360T subtle beveled stone batter
  const apronOuterDist = plinthBotDist + COMPOSITE_METRICS.exteriorApronWidth; // +0.55T walkway apron

  // =========================================================================
  // 0. Build Unified Lot Footprint Grid
  //    - Legacy 1-tile-seam layouts: shifted half-integer cells [ix - 0.5, ix + 0.5] x [iy - 0.5, iy + 0.5]
  //    - Direct-boundary freeform layouts: exact integer tile cells [ix, ix + 1] x [iy, iy + 1]
  // =========================================================================
  const isDirectBoundary = Boolean(geometry.isDirectBoundaryLayout);
  const cellMinOff = isDirectBoundary ? 0 : -0.5;
  const cellMaxOff = isDirectBoundary ? 1 : 0.5;

  const shiftedCells = new Map<string, ShiftedCell>();
  const sKey = (ix: number, iy: number) => `${ix},${iy}`;

  for (const lot of geometry.lots) {
    const cStyle = resolveConnectorStyle(lot.archetypeId, lot.connectorStyle);
    if (isDirectBoundary) {
      for (const t of getLotInteriorTiles(lot)) {
        const k = sKey(t.x, t.y);
        if (!shiftedCells.has(k)) {
          shiftedCells.set(k, {
            ix: t.x,
            iy: t.y,
            lotId: lot.id,
            archetypeId: lot.archetypeId,
            connectorStyle: cStyle,
          });
        }
      }
    } else {
      const r = getLotRect(lot);
      for (let iy = r.y; iy <= r.y + r.height; iy++) {
        for (let ix = r.x; ix <= r.x + r.width; ix++) {
          const k = sKey(ix, iy);
          if (!shiftedCells.has(k)) {
            shiftedCells.set(k, {
              ix,
              iy,
              lotId: lot.id,
              archetypeId: lot.archetypeId,
              connectorStyle: cStyle,
            });
          }
        }
      }
    }
  }

  // Locate Entry Courtyard's designated 2.0T exterior entrance doorway from gridSolver
  const entranceEdge0 = geometry.edges.find((e) => e.isEntranceDoor && e.archPart === 0) ?? null;
  const entranceDoorInfo =
    entranceEdge0 && entranceEdge0.outwardDir
      ? (() => {
          const isH = entranceEdge0.orientation === 'H';
          const outDir = entranceEdge0.outwardDir;
          const lineCoord = isDirectBoundary
            ? isH
              ? entranceEdge0.y
              : entranceEdge0.x
            : isH
              ? outDir === 'N'
                ? entranceEdge0.y - 0.5
                : entranceEdge0.y + 0.5
              : outDir === 'W'
                ? entranceEdge0.x - 0.5
                : entranceEdge0.x + 0.5;
          const spanStart = isH ? entranceEdge0.x : entranceEdge0.y;
          const spanEnd = spanStart + 2.0;
          return {
            id: entranceEdge0.id,
            orientation: entranceEdge0.orientation,
            outwardDir: outDir,
            lineCoord,
            spanStart,
            spanEnd,
            x1: isH ? spanStart : lineCoord,
            y1: isH ? lineCoord : spanStart,
            x2: isH ? spanEnd : lineCoord,
            y2: isH ? lineCoord : spanEnd,
            archetypeId: entranceEdge0.archetypeA ?? entranceEdge0.archetypeB ?? 'entry_courtyard',
            connectorStyle: entranceEdge0.connectorStyleA ?? entranceEdge0.connectorStyleB,
          };
        })()
      : null;

  // Collect all 2.0T internal archway spans from gridSolver (mapped onto half-integer or direct-integer wall centerlines)
  interface ArchSpanSpec {
    id: string;
    orientation: EdgeOrientation;
    lineCoord: number;
    spanStart: number;
    spanEnd: number;
    archetypeA: LotArchetypeId | null;
    connectorStyleA?: ConnectorStyle;
    archetypeB: LotArchetypeId | null;
    connectorStyleB?: ConnectorStyle;
    lotAId: string | null;
    lotBId: string | null;
  }
  const internalArchSpecs: ArchSpanSpec[] = [];
  for (const edge of geometry.edges) {
    if (edge.kind === 'archway' && edge.archPart === 0) {
      const nextX = edge.orientation === 'H' ? edge.x + 1 : edge.x;
      const nextY = edge.orientation === 'V' ? edge.y + 1 : edge.y;
      const mate = geometry.edgeMap.get(`${edge.orientation}:${nextX},${nextY}`);
      const isH = edge.orientation === 'H';
      const lineCoord = edge.isDirectBoundary
        ? isH
          ? edge.y
          : edge.x
        : isH
          ? edge.y + 0.5
          : edge.x + 0.5;
      const spanStart = isH ? edge.x : edge.y;
      const spanEnd = spanStart + (mate ? 2.0 : 1.0);
      internalArchSpecs.push({
        id: edge.id,
        orientation: edge.orientation,
        lineCoord,
        spanStart,
        spanEnd,
        archetypeA: edge.archetypeA,
        connectorStyleA: edge.connectorStyleA,
        archetypeB: edge.archetypeB,
        connectorStyleB: edge.connectorStyleB,
        lotAId: edge.lotAId,
        lotBId: edge.lotBId,
      });
    }
  }

  // =========================================================================
  // 1. Extract Directed Outer Perimeter Steps & Unified Internal Divider Steps
  //    from the Shifted Footprint Lattice (Zero Duplicate Adjacent Walls!)
  // =========================================================================
  const directedPerimSteps: DirectedPerimStep[] = [];
  interface UnitBoundaryEdge {
    orientation: EdgeOrientation;
    lineCoord: number;
    s0: number;
    s1: number;
    kind: 'outer' | 'divider';
    outwardDir: CardinalDir | null;
    archetypeA: LotArchetypeId | null;
    connectorStyleA?: ConnectorStyle;
    archetypeB: LotArchetypeId | null;
    connectorStyleB?: ConnectorStyle;
    lotAId: string | null;
    lotBId: string | null;
  }
  const unitWallEdges: UnitBoundaryEdge[] = [];
  const seenInternalKey = new Set<string>();

  for (const cell of shiftedCells.values()) {
    const { ix, iy, lotId, archetypeId, connectorStyle } = cell;
    const wx0 = ix + cellMinOff;
    const wx1 = ix + cellMaxOff;
    const wy0 = iy + cellMinOff;
    const wy1 = iy + cellMaxOff;

    // North boundary (wy = wy0, span wx0..wx1)
    const nCell = shiftedCells.get(sKey(ix, iy - 1));
    if (!nCell) {
      directedPerimSteps.push({
        x1: wx0,
        y1: wy0,
        x2: wx1,
        y2: wy0,
        dx: 1,
        dy: 0,
        nx: 0,
        ny: -1,
        outwardDir: 'N',
        archetypeId,
        connectorStyle,
        lotId,
      });
      unitWallEdges.push({
        orientation: 'H',
        lineCoord: wy0,
        s0: wx0,
        s1: wx1,
        kind: 'outer',
        outwardDir: 'N',
        archetypeA: null,
        archetypeB: archetypeId,
        connectorStyleB: connectorStyle,
        lotAId: null,
        lotBId: lotId,
      });
    } else if (!shouldDissolveSeam(nCell.archetypeId, nCell.connectorStyle, archetypeId, connectorStyle)) {
      const ik = `H:${wy0}:${wx0}`;
      if (!seenInternalKey.has(ik)) {
        seenInternalKey.add(ik);
        unitWallEdges.push({
          orientation: 'H',
          lineCoord: wy0,
          s0: wx0,
          s1: wx1,
          kind: 'divider',
          outwardDir: null,
          archetypeA: nCell.archetypeId,
          connectorStyleA: nCell.connectorStyle,
          archetypeB: archetypeId,
          connectorStyleB: connectorStyle,
          lotAId: nCell.lotId,
          lotBId: lotId,
        });
      }
    }

    // South boundary (wy = wy1, span wx0..wx1)
    const sCell = shiftedCells.get(sKey(ix, iy + 1));
    if (!sCell) {
      directedPerimSteps.push({
        x1: wx1,
        y1: wy1,
        x2: wx0,
        y2: wy1,
        dx: -1,
        dy: 0,
        nx: 0,
        ny: 1,
        outwardDir: 'S',
        archetypeId,
        connectorStyle,
        lotId,
      });
      unitWallEdges.push({
        orientation: 'H',
        lineCoord: wy1,
        s0: wx0,
        s1: wx1,
        kind: 'outer',
        outwardDir: 'S',
        archetypeA: archetypeId,
        connectorStyleA: connectorStyle,
        archetypeB: null,
        lotAId: lotId,
        lotBId: null,
      });
    } else if (!shouldDissolveSeam(archetypeId, connectorStyle, sCell.archetypeId, sCell.connectorStyle)) {
      const ik = `H:${wy1}:${wx0}`;
      if (!seenInternalKey.has(ik)) {
        seenInternalKey.add(ik);
        unitWallEdges.push({
          orientation: 'H',
          lineCoord: wy1,
          s0: wx0,
          s1: wx1,
          kind: 'divider',
          outwardDir: null,
          archetypeA: archetypeId,
          connectorStyleA: connectorStyle,
          archetypeB: sCell.archetypeId,
          connectorStyleB: sCell.connectorStyle,
          lotAId: lotId,
          lotBId: sCell.lotId,
        });
      }
    }

    // West boundary (wx = wx0, span wy0..wy1)
    const wCell = shiftedCells.get(sKey(ix - 1, iy));
    if (!wCell) {
      directedPerimSteps.push({
        x1: wx0,
        y1: wy1,
        x2: wx0,
        y2: wy0,
        dx: 0,
        dy: -1,
        nx: -1,
        ny: 0,
        outwardDir: 'W',
        archetypeId,
        connectorStyle,
        lotId,
      });
      unitWallEdges.push({
        orientation: 'V',
        lineCoord: wx0,
        s0: wy0,
        s1: wy1,
        kind: 'outer',
        outwardDir: 'W',
        archetypeA: null,
        archetypeB: archetypeId,
        connectorStyleB: connectorStyle,
        lotAId: null,
        lotBId: lotId,
      });
    } else if (!shouldDissolveSeam(wCell.archetypeId, wCell.connectorStyle, archetypeId, connectorStyle)) {
      const ik = `V:${wx0}:${wy0}`;
      if (!seenInternalKey.has(ik)) {
        seenInternalKey.add(ik);
        unitWallEdges.push({
          orientation: 'V',
          lineCoord: wx0,
          s0: wy0,
          s1: wy1,
          kind: 'divider',
          outwardDir: null,
          archetypeA: wCell.archetypeId,
          connectorStyleA: wCell.connectorStyle,
          archetypeB: archetypeId,
          connectorStyleB: connectorStyle,
          lotAId: wCell.lotId,
          lotBId: lotId,
        });
      }
    }

    // East boundary (wx = wx1, span wy0..wy1)
    const eCell = shiftedCells.get(sKey(ix + 1, iy));
    if (!eCell) {
      directedPerimSteps.push({
        x1: wx1,
        y1: wy0,
        x2: wx1,
        y2: wy1,
        dx: 0,
        dy: 1,
        nx: 1,
        ny: 0,
        outwardDir: 'E',
        archetypeId,
        connectorStyle,
        lotId,
      });
      unitWallEdges.push({
        orientation: 'V',
        lineCoord: wx1,
        s0: wy0,
        s1: wy1,
        kind: 'outer',
        outwardDir: 'E',
        archetypeA: archetypeId,
        connectorStyleA: connectorStyle,
        archetypeB: null,
        lotAId: lotId,
        lotBId: null,
      });
    } else if (!shouldDissolveSeam(archetypeId, connectorStyle, eCell.archetypeId, eCell.connectorStyle)) {
      const ik = `V:${wx1}:${wy0}`;
      if (!seenInternalKey.has(ik)) {
        seenInternalKey.add(ik);
        unitWallEdges.push({
          orientation: 'V',
          lineCoord: wx1,
          s0: wy0,
          s1: wy1,
          kind: 'divider',
          outwardDir: null,
          archetypeA: archetypeId,
          connectorStyleA: connectorStyle,
          archetypeB: eCell.archetypeId,
          connectorStyleB: eCell.connectorStyle,
          lotAId: lotId,
          lotBId: eCell.lotId,
        });
      }
    }
  }

  // =========================================================================
  // 2. Z0 · Trace Closed-Loop Outer Perimeter Polylines & Miter Plinth + Flush Steps
  // =========================================================================
  const groundShadows: Z0GroundShadow[] = geometry.lots.map((lot) => {
    const r = getLotRect(lot);
    return {
      lotId: lot.id,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
    };
  });

  const outStepMap = new Map<string, DirectedPerimStep[]>();
  for (const step of directedPerimSteps) {
    const k = vKey(step.x1, step.y1);
    const arr = outStepMap.get(k);
    if (arr) arr.push(step);
    else outStepMap.set(k, [step]);
  }

  const usedStep = new Set<DirectedPerimStep>();
  const perimeterLoops: Z0PerimeterLoop[] = [];
  const outerCornerInfo = new Map<
    string,
    {
      isConvex: boolean;
      isConcave: boolean;
      nxPrev: number;
      nyPrev: number;
      nxNext: number;
      nyNext: number;
    }
  >();

  let loopIdx = 0;
  for (const startStep of directedPerimSteps) {
    if (usedStep.has(startStep)) continue;

    const rawSteps: DirectedPerimStep[] = [];
    let curr: DirectedPerimStep | undefined = startStep;
    let guard = 0;
    while (curr && !usedStep.has(curr) && guard < 10000) {
      guard++;
      usedStep.add(curr);
      rawSteps.push(curr);
      const nextList: DirectedPerimStep[] | undefined = outStepMap
        .get(vKey(curr.x2, curr.y2))
        ?.filter((s) => !usedStep.has(s));
      if (!nextList || nextList.length === 0) break;
      if (nextList.length === 1) {
        curr = nextList[0];
      } else {
        // At a diagonal pinch vertex, prefer turning right (cross > 0) to keep each room loop simple
        const prevDx = curr.dx;
        const prevDy = curr.dy;
        nextList.sort((a, b) => {
          const crossA = prevDx * a.dy - prevDy * a.dx;
          const crossB = prevDx * b.dy - prevDy * b.dx;
          return crossB - crossA;
        });
        curr = nextList[0];
      }
    }

    if (rawSteps.length < 4) continue;

    // Merge consecutive collinear steps of the same plinth slot (and split at entrance doorway)
    interface RawPerimSpan {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      dx: number;
      dy: number;
      nx: number;
      ny: number;
      outwardDir: CardinalDir;
      slotId: MaterialSlotId;
      isEntranceNotch: boolean;
    }

    const splitUnitSteps: RawPerimSpan[] = [];
    for (const st of rawSteps) {
      const slotId = getRoomPreset(st.archetypeId).slots.foundationPlinth;
      const isH = st.dy === 0;
      if (
        entranceDoorInfo &&
        entranceDoorInfo.outwardDir === st.outwardDir &&
        Math.abs((isH ? st.y1 : st.x1) - entranceDoorInfo.lineCoord) < 1e-4
      ) {
        // Split this 1.0-tile step at entranceDoorInfo.spanStart / spanEnd (which are integers!)
        const minC = isH ? Math.min(st.x1, st.x2) : Math.min(st.y1, st.y2);
        const maxC = isH ? Math.max(st.x1, st.x2) : Math.max(st.y1, st.y2);
        const cuts = [minC, maxC];
        if (entranceDoorInfo.spanStart > minC + 1e-4 && entranceDoorInfo.spanStart < maxC - 1e-4) {
          cuts.push(entranceDoorInfo.spanStart);
        }
        if (entranceDoorInfo.spanEnd > minC + 1e-4 && entranceDoorInfo.spanEnd < maxC - 1e-4) {
          cuts.push(entranceDoorInfo.spanEnd);
        }
        cuts.sort((a, b) => (isH ? (st.dx > 0 ? a - b : b - a) : st.dy > 0 ? a - b : b - a));
        for (let ci = 0; ci < cuts.length - 1; ci++) {
          const cA = cuts[ci];
          const cB = cuts[ci + 1];
          const mid = (cA + cB) * 0.5;
          const inDoor =
            mid > entranceDoorInfo.spanStart + 1e-4 && mid < entranceDoorInfo.spanEnd - 1e-4;
          splitUnitSteps.push({
            x1: isH ? cA : st.x1,
            y1: isH ? st.y1 : cA,
            x2: isH ? cB : st.x2,
            y2: isH ? st.y2 : cB,
            dx: st.dx,
            dy: st.dy,
            nx: st.nx,
            ny: st.ny,
            outwardDir: st.outwardDir,
            slotId,
            isEntranceNotch: inDoor,
          });
        }
      } else {
        splitUnitSteps.push({
          x1: st.x1,
          y1: st.y1,
          x2: st.x2,
          y2: st.y2,
          dx: st.dx,
          dy: st.dy,
          nx: st.nx,
          ny: st.ny,
          outwardDir: st.outwardDir,
          slotId,
          isEntranceNotch: false,
        });
      }
    }

    // Coalesce collinear spans with matching outwardDir, slotId, and isEntranceNotch
    const mergedSpans: RawPerimSpan[] = [];
    for (const sp of splitUnitSteps) {
      const prev = mergedSpans[mergedSpans.length - 1];
      if (
        prev &&
        prev.outwardDir === sp.outwardDir &&
        prev.slotId === sp.slotId &&
        prev.isEntranceNotch === sp.isEntranceNotch
      ) {
        prev.x2 = sp.x2;
        prev.y2 = sp.y2;
      } else {
        mergedSpans.push({ ...sp });
      }
    }
    // Wrap-around merge if last span matches first span
    if (
      mergedSpans.length > 1 &&
      mergedSpans[0].outwardDir === mergedSpans[mergedSpans.length - 1].outwardDir &&
      mergedSpans[0].slotId === mergedSpans[mergedSpans.length - 1].slotId &&
      mergedSpans[0].isEntranceNotch === mergedSpans[mergedSpans.length - 1].isEntranceNotch
    ) {
      const last = mergedSpans.pop()!;
      mergedSpans[0].x1 = last.x1;
      mergedSpans[0].y1 = last.y1;
    }

    // Compute exact mitered loop vertices (shared across adjacent spans -> ZERO dark triangular corner gaps!)
    const loopVerts: Z0PerimeterVertex[] = [];
    const n = mergedSpans.length;
    for (let i = 0; i < n; i++) {
      const prev = mergedSpans[(i - 1 + n) % n];
      const next = mergedSpans[i];
      const vx = next.x1;
      const vy = next.y1;
      const cross = prev.dx * next.dy - prev.dy * next.dx;
      const isConvex = cross > 0;
      const isConcave = cross < 0;

      const wallOuter = miterOffset(vx, vy, prev.nx, prev.ny, next.nx, next.ny, hw);
      const plinthTop = miterOffset(vx, vy, prev.nx, prev.ny, next.nx, next.ny, plinthOuterDist);
      const plinthBot = miterOffset(vx, vy, prev.nx, prev.ny, next.nx, next.ny, plinthBotDist);
      const apronOuter = miterOffset(vx, vy, prev.nx, prev.ny, next.nx, next.ny, apronOuterDist);

      loopVerts.push({
        x: vx,
        y: vy,
        nxPrev: prev.nx,
        nyPrev: prev.ny,
        nxNext: next.nx,
        nyNext: next.ny,
        wallOuterX: wallOuter.x,
        wallOuterY: wallOuter.y,
        plinthTopX: plinthTop.x,
        plinthTopY: plinthTop.y,
        plinthBotX: plinthBot.x,
        plinthBotY: plinthBot.y,
        apronOuterX: apronOuter.x,
        apronOuterY: apronOuter.y,
        isConvex,
        isConcave,
      });

      if (isConvex || isConcave) {
        outerCornerInfo.set(vKey(vx, vy), {
          isConvex,
          isConcave,
          nxPrev: prev.nx,
          nyPrev: prev.ny,
          nxNext: next.nx,
          nyNext: next.ny,
        });
      }
    }

    const loopSegments: Z0PlinthSegment[] = [];
    for (let i = 0; i < n; i++) {
      const sp = mergedSpans[i];
      const vA = loopVerts[i];
      const vB = loopVerts[(i + 1) % n];
      const isCamFront = isFrontCutawayDir(sp.outwardDir, angle);
      const len = Math.hypot(sp.x2 - sp.x1, sp.y2 - sp.y1);
      const mx = (vA.plinthTopX + vB.plinthTopX) * 0.5;
      const my = (vA.plinthTopY + vB.plinthTopY) * 0.5;
      const uv = worldToCameraUV(mx, my, cx, cy, angle);

      loopSegments.push({
        id: `plinth-loop-${loopIdx}-seg-${i}`,
        x1: sp.x1,
        y1: sp.y1,
        x2: sp.x2,
        y2: sp.y2,
        inA: { x: vA.wallOuterX, y: vA.wallOuterY },
        inB: { x: vB.wallOuterX, y: vB.wallOuterY },
        topA: { x: vA.plinthTopX, y: vA.plinthTopY },
        topB: { x: vB.plinthTopX, y: vB.plinthTopY },
        botA: { x: vA.plinthBotX, y: vA.plinthBotY },
        botB: { x: vB.plinthBotX, y: vB.plinthBotY },
        apronA: { x: vA.apronOuterX, y: vA.apronOuterY },
        apronB: { x: vB.apronOuterX, y: vB.apronOuterY },
        outwardDir: sp.outwardDir,
        length: len,
        slotId: sp.slotId,
        isCameraFront: isCamFront,
        isEntranceNotch: sp.isEntranceNotch,
        concaveA: vA.isConcave,
        concaveB: vB.isConcave,
        convexA: vA.isConvex,
        convexB: vB.isConvex,
        exposedEndA: false,
        exposedEndB: false,
        depth: uv.u + uv.v,
      });
    }

    perimeterLoops.push({
      id: `perimeter-loop-${loopIdx++}`,
      vertices: loopVerts,
      segments: loopSegments,
    });
  }

  // Compile flush Corner Hub exterior entrance steps
  let entranceSteps: Z0EntranceSteps | null = null;
  if (entranceDoorInfo) {
    const ux = entranceDoorInfo.outwardDir === 'E' ? 1 : entranceDoorInfo.outwardDir === 'W' ? -1 : 0;
    const uy = entranceDoorInfo.outwardDir === 'S' ? 1 : entranceDoorInfo.outwardDir === 'N' ? -1 : 0;
    const mx = (entranceDoorInfo.x1 + entranceDoorInfo.x2) * 0.5 + ux * (plinthOuterDist + 0.45);
    const my = (entranceDoorInfo.y1 + entranceDoorInfo.y2) * 0.5 + uy * (plinthOuterDist + 0.45);
    const uv = worldToCameraUV(mx, my, cx, cy, angle);
    const preset = getRoomPreset(entranceDoorInfo.archetypeId);

    entranceSteps = {
      id: `entrance-steps-${entranceDoorInfo.id}`,
      orientation: entranceDoorInfo.orientation,
      x1: entranceDoorInfo.x1,
      y1: entranceDoorInfo.y1,
      x2: entranceDoorInfo.x2,
      y2: entranceDoorInfo.y2,
      outwardDir: entranceDoorInfo.outwardDir,
      slotId: preset.slots.foundationPlinth,
      isCameraFront: isFrontCutawayDir(entranceDoorInfo.outwardDir, angle),
      depth: uv.u + uv.v,
    };
  }

  // Sync exposedEndA/B after entranceSteps is known
  for (const loop of perimeterLoops) {
    const segs = loop.segments;
    for (let i = 0; i < segs.length; i++) {
      const prevSeg = segs[(i - 1 + segs.length) % segs.length];
      const nextSeg = segs[(i + 1) % segs.length];
      segs[i].exposedEndA = Boolean(prevSeg.isEntranceNotch && (!entranceSteps || entranceSteps.isCameraFront));
      segs[i].exposedEndB = Boolean(nextSeg.isEntranceNotch && (!entranceSteps || entranceSteps.isCameraFront));
    }
  }

  const plinthQueue: Z0PlinthQueueItem[] = [];
  for (const loop of perimeterLoops) {
    for (const seg of loop.segments) {
      if (seg.isEntranceNotch && (!entranceSteps || entranceSteps.isCameraFront)) continue;
      plinthQueue.push({ kind: 'plinth_seg', depth: seg.depth, segment: seg });
    }
  }
  if (entranceSteps && entranceSteps.isCameraFront) {
    plinthQueue.push({ kind: 'steps', depth: entranceSteps.depth, steps: entranceSteps });
  }
  plinthQueue.sort((a, b) => a.depth - b.depth);

  // =========================================================================
  // 3. Z1 · Floor System (Subfloor Slabs, Wall-Flush Floor Skirts, Tiles, 0.5T Saddles)
  // =========================================================================
  const subfloorSlabs: Z1SubfloorSlab[] = [];
  for (const lot of geometry.lots) {
    const preset = getRoomPreset(lot.archetypeId, lot.connectorStyle);
    const bays =
      lot.paintedTiles && lot.paintedTiles.length > 0
        ? decomposeTilesIntoRectangularBays(lot.paintedTiles)
        : [getLotRect(lot)];
    for (const r of bays) {
      subfloorSlabs.push({
        lotId: lot.id,
        archetypeId: lot.archetypeId,
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        floorSlot: preset.slots.floorSurface,
      });
    }
  }

  // Add continuous subfloor backing under dissolved same-type seams and archway threshold tiles
  for (const cell of geometry.tiles.values()) {
    if (cell.role === 'interior') continue;
    const preset = getRoomPreset(cell.archetypeId, cell.connectorStyle);
    subfloorSlabs.push({
      lotId: cell.lotId,
      archetypeId: cell.archetypeId,
      x: cell.x,
      y: cell.y,
      width: 1,
      height: 1,
      floorSlot: preset.slots.floorSurface,
    });
  }

  // Emit floor skirts around each lot interior so rooms meet the 0.5T wall faces flush
  // (0.25T expansion on legacy 1-tile-seam layouts; exact 0.0T bays on direct-boundary freeform layouts)
  const floorSkirts: Z1FloorSkirt[] = [];
  const skirtPad = isDirectBoundary ? 0 : 0.5 - hw;
  for (const lot of geometry.lots) {
    const preset = getRoomPreset(lot.archetypeId, lot.connectorStyle);
    const bays =
      lot.paintedTiles && lot.paintedTiles.length > 0
        ? decomposeTilesIntoRectangularBays(lot.paintedTiles)
        : [getLotRect(lot)];
    for (const r of bays) {
      floorSkirts.push({
        lotId: lot.id,
        x: r.x - skirtPad,
        y: r.y - skirtPad,
        width: r.width + skirtPad * 2,
        height: r.height + skirtPad * 2,
        floorSlot: preset.slots.floorSurface,
      });
    }
  }

  const floorTiles: Z1FloorTile[] = Array.from(geometry.tiles.values())
    .map((cell) => {
      const uv = worldToCameraUV(cell.x + 0.5, cell.y + 0.5, cx, cy, angle);
      const preset = getRoomPreset(cell.archetypeId, cell.connectorStyle);
      return {
        cell,
        floorSlot: preset.slots.floorSurface,
        depth: uv.u + uv.v,
      };
    })
    .sort((a, b) => a.depth - b.depth);

  const thresholdSaddles: Z1ThresholdSaddle[] = [];
  const floorInlays: Z1FloorInlayBorder[] = [];

  // =========================================================================
  // 4. Split Unit Wall Edges by Perpendicular Junctions, Archways, and Entrance Doorway
  //    into Maximal Topological Graph Edges (Zero Duplicate Dividers!)
  // =========================================================================
  // First collect all perpendicular junction coordinates per line
  const vLinesAt = new Map<number, Array<[number, number]>>();
  const hLinesAt = new Map<number, Array<[number, number]>>();
  for (const u of unitWallEdges) {
    if (u.orientation === 'H') {
      const arr = hLinesAt.get(u.lineCoord);
      if (arr) arr.push([u.s0, u.s1]);
      else hLinesAt.set(u.lineCoord, [[u.s0, u.s1]]);
    } else {
      const arr = vLinesAt.get(u.lineCoord);
      if (arr) arr.push([u.s0, u.s1]);
      else vLinesAt.set(u.lineCoord, [[u.s0, u.s1]]);
    }
  }

  const hasPerpAt = (orientation: EdgeOrientation, vx: number, vy: number): boolean => {
    if (orientation === 'H') {
      const spans = vLinesAt.get(vx);
      if (!spans) return false;
      return spans.some(([a, b]) => vy >= a - 1e-4 && vy <= b + 1e-4);
    }
    const spans = hLinesAt.get(vy);
    if (!spans) return false;
    return spans.some(([a, b]) => vx >= a - 1e-4 && vx <= b + 1e-4);
  };

  // Group unit edges by collinear line, kind, outwardDir, and resolved material bucket
  interface CollinearChunk {
    orientation: EdgeOrientation;
    lineCoord: number;
    s0: number;
    s1: number;
    kind: 'outer' | 'divider';
    outwardDir: CardinalDir | null;
    archetypeA: LotArchetypeId | null;
    connectorStyleA?: ConnectorStyle;
    archetypeB: LotArchetypeId | null;
    connectorStyleB?: ConnectorStyle;
    lotAId: string | null;
    lotBId: string | null;
    primaryArch: LotArchetypeId;
    primaryStyle?: ConnectorStyle;
    isCutaway: boolean;
  }

  const rawChunks: CollinearChunk[] = [];
  for (const u of unitWallEdges) {
    const resolved =
      u.kind === 'divider'
        ? resolvePartitionMaterial(u.archetypeA, u.connectorStyleA, u.archetypeB, u.connectorStyleB)
        : {
            archetypeId: u.archetypeA ?? u.archetypeB ?? 'entry_courtyard',
            connectorStyle: u.archetypeA ? u.connectorStyleA : u.connectorStyleB,
          };
    const isCutaway = u.kind === 'outer' && isFrontCutawayDir(u.outwardDir, angle);
    rawChunks.push({
      ...u,
      primaryArch: resolved.archetypeId,
      primaryStyle: resolved.connectorStyle,
      isCutaway,
    });
  }

  // Subtract internal archway spans and entrance doorway span from unit chunks
  const subtractInterval = (
    chunk: CollinearChunk,
    cutA: number,
    cutB: number
  ): CollinearChunk[] => {
    if (cutB <= chunk.s0 + 1e-4 || cutA >= chunk.s1 - 1e-4) return [chunk];
    const out: CollinearChunk[] = [];
    if (cutA > chunk.s0 + 1e-4) {
      out.push({ ...chunk, s1: Math.min(chunk.s1, cutA) });
    }
    if (cutB < chunk.s1 - 1e-4) {
      out.push({ ...chunk, s0: Math.max(chunk.s0, cutB) });
    }
    return out;
  };

  let carvedChunks: CollinearChunk[] = [];
  for (const ch of rawChunks) {
    let pieces = [ch];
    if (ch.kind === 'divider') {
      for (const arch of internalArchSpecs) {
        if (
          arch.orientation === ch.orientation &&
          Math.abs(arch.lineCoord - ch.lineCoord) < 1e-4
        ) {
          pieces = pieces.flatMap((p) => subtractInterval(p, arch.spanStart, arch.spanEnd));
        }
      }
    } else if (
      ch.kind === 'outer' &&
      entranceDoorInfo &&
      entranceDoorInfo.orientation === ch.orientation &&
      entranceDoorInfo.outwardDir === ch.outwardDir &&
      Math.abs(entranceDoorInfo.lineCoord - ch.lineCoord) < 1e-4
    ) {
      pieces = pieces.flatMap((p) =>
        subtractInterval(p, entranceDoorInfo.spanStart, entranceDoorInfo.spanEnd)
      );
    }
    carvedChunks.push(...pieces);
  }

  // Merge contiguous chunks along the same line unless separated by a perpendicular junction
  // or a material/archetype change (front cutaway plaster merges smoothly across plaster lots)
  const chunkBuckets = new Map<string, CollinearChunk[]>();
  for (const ch of carvedChunks) {
    const preset = getRoomPreset(ch.primaryArch, ch.primaryStyle);
    const mergeKey =
      ch.isCutaway && preset.slots.wallBody === 'butter_cream_plaster'
        ? 'plaster_cutaway'
        : `${ch.primaryArch}:${ch.primaryStyle ?? ''}`;
    const bKey = `${ch.orientation}:${ch.lineCoord}:${ch.kind}:${ch.outwardDir ?? 'none'}:${mergeKey}:${ch.isCutaway ? 1 : 0}`;
    const list = chunkBuckets.get(bKey);
    if (list) list.push(ch);
    else chunkBuckets.set(bKey, [ch]);
  }

  const rawGraphEdges: RawGraphEdge[] = [];
  let edgeSeq = 0;

  for (const list of chunkBuckets.values()) {
    list.sort((a, b) => a.s0 - b.s0);
    let run = { ...list[0] };

    const pushRun = (r: CollinearChunk) => {
      if (r.s1 - r.s0 < 1e-4) return;
      const isH = r.orientation === 'H';
      rawGraphEdges.push({
        id: `wall-${r.orientation}-${r.lineCoord}-${r.s0}-${r.s1}-${edgeSeq++}`,
        orientation: r.orientation,
        x1: isH ? r.s0 : r.lineCoord,
        y1: isH ? r.lineCoord : r.s0,
        x2: isH ? r.s1 : r.lineCoord,
        y2: isH ? r.lineCoord : r.s1,
        kind: r.kind,
        outwardDir: r.outwardDir,
        archetypeA: r.archetypeA,
        connectorStyleA: r.connectorStyleA,
        archetypeB: r.archetypeB,
        connectorStyleB: r.connectorStyleB,
        lotAId: r.lotAId,
        lotBId: r.lotBId,
        isEntranceDoor: false,
      });
    };

    for (let i = 1; i < list.length; i++) {
      const next = list[i];
      const contiguous = Math.abs(next.s0 - run.s1) < 1e-4;
      const jx = run.orientation === 'H' ? next.s0 : run.lineCoord;
      const jy = run.orientation === 'H' ? run.lineCoord : next.s0;
      const perpHere = hasPerpAt(run.orientation, jx, jy);
      // Keep collinear plaster runs split at every perpendicular T-junction so the vertex-junction graph
      // has an exact vertex at every L, T, and X junction!
      if (contiguous && !perpHere) {
        run.s1 = next.s1;
      } else {
        pushRun(run);
        run = { ...next };
      }
    }
    pushRun(run);
  }

  // Add internal archway openings (one unified 2.0T archway per shared boundary)
  for (const arch of internalArchSpecs) {
    const isH = arch.orientation === 'H';
    rawGraphEdges.push({
      id: `arch-${arch.id}`,
      orientation: arch.orientation,
      x1: isH ? arch.spanStart : arch.lineCoord,
      y1: isH ? arch.lineCoord : arch.spanStart,
      x2: isH ? arch.spanEnd : arch.lineCoord,
      y2: isH ? arch.lineCoord : arch.spanEnd,
      kind: 'archway',
      outwardDir: null,
      archetypeA: arch.archetypeA,
      connectorStyleA: arch.connectorStyleA,
      archetypeB: arch.archetypeB,
      connectorStyleB: arch.connectorStyleB,
      lotAId: arch.lotAId,
      lotBId: arch.lotBId,
      isEntranceDoor: false,
    });
  }

  // Add Entry Courtyard exterior entrance opening
  if (entranceDoorInfo) {
    rawGraphEdges.push({
      id: `entrance-${entranceDoorInfo.id}`,
      orientation: entranceDoorInfo.orientation,
      x1: entranceDoorInfo.x1,
      y1: entranceDoorInfo.y1,
      x2: entranceDoorInfo.x2,
      y2: entranceDoorInfo.y2,
      kind: 'entrance',
      outwardDir: entranceDoorInfo.outwardDir,
      archetypeA: entranceDoorInfo.archetypeId,
      connectorStyleA: entranceDoorInfo.connectorStyle,
      archetypeB: null,
      lotAId: null,
      lotBId: null,
      isEntranceDoor: true,
    });
  }

  // =========================================================================
  // 5. Build Vertex-Junction Graph & Solve Vertex-First Cutaway Heights
  //    (Guarantees Zero Pinched V-Dips & Exact Continuity at Every Junction!)
  // =========================================================================
  interface GraphVertex {
    key: string;
    x: number;
    y: number;
    edges: RawGraphEdge[];
    dirEdges: Partial<Record<CardinalDir, RawGraphEdge>>;
    height: number;
    kind: CapVertexKind;
  }

  const graphVertices = new Map<string, GraphVertex>();
  const getOrCreateVertex = (x: number, y: number): GraphVertex => {
    const k = vKey(x, y);
    let v = graphVertices.get(k);
    if (!v) {
      v = {
        key: k,
        x,
        y,
        edges: [],
        dirEdges: {},
        height: COMPOSITE_METRICS.wallHeightFull,
        kind: 'End',
      };
      graphVertices.set(k, v);
    }
    return v;
  };

  for (const e of rawGraphEdges) {
    // Cutaway entrance doorway is an open gap, not a wall top-cap edge
    const isOpenCutawayDoor =
      e.kind === 'entrance' && isFrontCutawayDir(e.outwardDir, angle);
    if (isOpenCutawayDoor) continue;

    const vA = getOrCreateVertex(e.x1, e.y1);
    const vB = getOrCreateVertex(e.x2, e.y2);
    vA.edges.push(e);
    vB.edges.push(e);
    if (e.orientation === 'H') {
      vA.dirEdges.E = e;
      vB.dirEdges.W = e;
    } else {
      vA.dirEdges.S = e;
      vB.dirEdges.N = e;
    }
  }

  const getEdgePreset = (e: RawGraphEdge): { archetypeId: LotArchetypeId; preset: RoomArchetypePreset } => {
    const resolved =
      e.kind === 'divider' || e.kind === 'archway'
        ? resolvePartitionMaterial(e.archetypeA, e.connectorStyleA, e.archetypeB, e.connectorStyleB)
        : {
            archetypeId: e.archetypeA ?? e.archetypeB ?? 'entry_courtyard',
            connectorStyle: e.archetypeA ? e.connectorStyleA : e.connectorStyleB,
          };
    return {
      archetypeId: resolved.archetypeId,
      preset: getRoomPreset(resolved.archetypeId, resolved.connectorStyle),
    };
  };

  // Identify whether a Brew Hall borders the Patio; if not, promote the primary non-glass interior <-> patio seam
  // so ANY freeform café with an interior room attached to a patio hosts a solid EXTERIOR_ENTRY wall + 22:45 CLOSED door.
  const hasBrewPatioSeam = rawGraphEdges.some(
    (e) =>
      (e.kind === 'archway' || e.kind === 'divider') &&
      ((e.archetypeA === 'brew_hall' && isOutdoorArchetype(e.archetypeB)) ||
        (isOutdoorArchetype(e.archetypeA) && e.archetypeB === 'brew_hall'))
  );
  const fallbackPatioEntryLotPair = !hasBrewPatioSeam
    ? (() => {
        const candidate = rawGraphEdges.find(
          (e) =>
            e.kind === 'archway' &&
            ((isOutdoorArchetype(e.archetypeA) &&
              e.archetypeB !== null &&
              !isOutdoorArchetype(e.archetypeB) &&
              !isConservatoryArchetype(e.archetypeB, e.connectorStyleB)) ||
              (isOutdoorArchetype(e.archetypeB) &&
                e.archetypeA !== null &&
                !isOutdoorArchetype(e.archetypeA) &&
                !isConservatoryArchetype(e.archetypeA, e.connectorStyleA)))
        );
        if (!candidate) return null;
        return [candidate.lotAId ?? '', candidate.lotBId ?? ''].sort().join('|');
      })()
    : null;

  const isPrimaryPatioEntryEdge = (e: RawGraphEdge): boolean => {
    const isBrewPatio =
      (e.archetypeA === 'brew_hall' && isOutdoorArchetype(e.archetypeB)) ||
      (isOutdoorArchetype(e.archetypeA) && e.archetypeB === 'brew_hall');
    if (isBrewPatio) return true;
    if (!fallbackPatioEntryLotPair) return false;
    return [e.lotAId ?? '', e.lotBId ?? ''].sort().join('|') === fallbackPatioEntryLotPair;
  };

  const getEdgeDividerStyle = (e: RawGraphEdge): WallDividerStyle => {
    const isCut = (e.kind === 'outer' || e.kind === 'entrance') && isFrontCutawayDir(e.outwardDir, angle);
    return classifyWallDividerStyle(
      e.kind,
      isCut,
      e.archetypeA,
      e.connectorStyleA,
      e.archetypeB,
      e.connectorStyleB,
      e.orientation,
      angle,
      isDirectBoundary,
      isPrimaryPatioEntryEdge(e)
    );
  };

  const getEdgeNaturalHeight = (e: RawGraphEdge): number => {
    const style = getEdgeDividerStyle(e);
    if (style === 'open_slab') return 0;
    if (style === 'low_railing') return COMPOSITE_METRICS.openRailingHeight;
    if (style === 'cutaway_half') return COMPOSITE_METRICS.wallHeightCutaway;
    return COMPOSITE_METRICS.wallHeightFull;
  };

  // Pass 5a: Classify vertex kind (End, Straight, L, T, X) and compute vertex-first heights
  // Unified cutaway rules:
  // - Full rear walls & interior dividers anchor at 4.00T piers
  // - Camera-facing cutaway half-walls transition via 1.5T S-curves down to 1.20T cutaway piers
  // - Low patio railings terminate cleanly at 0.85T railing posts
  // - Open slab doorway gaps & dropped patio fronts sit flush at 0.00T
  for (const v of graphVertices.values()) {
    const hasN = Boolean(v.dirEdges.N);
    const hasE = Boolean(v.dirEdges.E);
    const hasS = Boolean(v.dirEdges.S);
    const hasW = Boolean(v.dirEdges.W);
    const deg = (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0);

    if (deg <= 1) {
      v.kind = 'End';
    } else if (deg === 2) {
      v.kind = (hasN && hasS) || (hasE && hasW) ? 'Straight' : 'L';
    } else if (deg === 3) {
      v.kind = 'T';
    } else {
      v.kind = 'X';
    }

    const activeHeights = v.edges.map((e) => getEdgeNaturalHeight(e));
    const maxH = activeHeights.length > 0 ? Math.max(...activeHeights) : 0;
    if (maxH >= COMPOSITE_METRICS.wallHeightFull - 0.01) {
      v.height = COMPOSITE_METRICS.wallHeightFull;
    } else if (maxH >= COMPOSITE_METRICS.wallHeightCutaway - 0.01) {
      v.height = COMPOSITE_METRICS.wallHeightCutaway;
    } else if (maxH >= COMPOSITE_METRICS.openRailingHeight - 0.01) {
      v.height = COMPOSITE_METRICS.openRailingHeight;
    } else {
      v.height = 0;
    }
  }

  // =========================================================================
  // 6. Compile Z2 Walls, Z3 Archways, Z3 Cleared Windows, Z4 Corner Posts, & Z5 AO
  // =========================================================================
  const walls: Z2WallSegment[] = [];
  const archways: Z3ArchwayOpening[] = [];
  const allWindows: Z3WindowAperture[] = [];
  const allHeaderBeams: Z4HeaderBeam[] = [];
  const allKneeBraces: Z4KneeBrace[] = [];
  const cornerPosts: Z4CornerPost[] = [];
  const cornerAOs: Z5CornerAO[] = [];

  const fullH = COMPOSITE_METRICS.wallHeightFull;
  const cutH = COMPOSITE_METRICS.wallHeightCutaway;

  // Track corner piers first so window placement knows exact pier coordinates
  const cornerPostVertices = new Set<string>();
  for (const v of graphVertices.values()) {
    const outerEdges = v.edges.filter((e) => e.kind === 'outer' || e.kind === 'entrance');
    if (outerEdges.length === 0) continue;

    // Open slab vertices drop flush to the floor slab
    if (v.height <= 0.05) continue;

    const cInfo = outerCornerInfo.get(v.key);
    const outerPresets = outerEdges.map((e) => getEdgePreset(e).preset);
    const allLowStone = outerPresets.every((p) => p.perimeterProfile === 'half');
    const hasGlass = outerPresets.some((p) => p.slots.structuralFrame === 'sage_metal');
    const anyFullOuter = outerEdges.some((e) => getEdgeNaturalHeight(e) >= fullH - 0.01);
    const anyFullDivider = v.edges.some(
      (e) =>
        (e.kind === 'divider' || e.kind === 'archway') &&
        getEdgeNaturalHeight(e) >= fullH - 0.01
    );
    const anyHalfOuter = outerPresets.some((p) => p.perimeterProfile === 'half');
    const hasDroppedFront = outerEdges.some(
      (e) => getEdgeDividerStyle(e) === 'open_slab' || getEdgeDividerStyle(e) === 'cutaway_half'
    );

    const postHalf = COMPOSITE_METRICS.pierHalfSize;
    const uv = worldToCameraUV(v.x, v.y, cx, cy, angle);

    if (cInfo?.isConvex && !allLowStone && v.height >= fullH - 0.01) {
      const postSlot: MaterialSlotId = 'umber_timber';
      cornerPostVertices.add(v.key);
      cornerPosts.push({
        id: `post-${v.key}`,
        vx: v.x,
        vy: v.y,
        x0: v.x - postHalf,
        y0: v.y - postHalf,
        x1: v.x + postHalf,
        y1: v.y + postHalf,
        height: fullH,
        isCroppedCutaway: false,
        isConcave: false,
        slotId: postSlot,
        plinthBaseSlot: 'cut_stone',
        depth: uv.u + uv.v,
      });
    } else if (cInfo?.isConvex && !allLowStone && v.height >= cutH - 0.01) {
      // Cropped 1.20T masonry corner pier where two front S-curve cutaway half-walls (or cutaway glass bays) meet
      const postSlot: MaterialSlotId = 'umber_timber';
      cornerPostVertices.add(v.key);
      cornerPosts.push({
        id: `post-cut-${v.key}`,
        vx: v.x,
        vy: v.y,
        x0: v.x - postHalf,
        y0: v.y - postHalf,
        x1: v.x + postHalf,
        y1: v.y + postHalf,
        height: cutH,
        isCroppedCutaway: true,
        isConcave: false,
        slotId: postSlot,
        plinthBaseSlot: 'cut_stone',
        depth: uv.u + uv.v,
      });
    } else if (cInfo?.isConcave && (anyFullOuter || anyFullDivider) && !allLowStone) {
      const postSlot: MaterialSlotId = 'umber_timber';
      cornerPostVertices.add(v.key);
      cornerPosts.push({
        id: `post-concave-${v.key}`,
        vx: v.x,
        vy: v.y,
        x0: v.x - postHalf,
        y0: v.y - postHalf,
        x1: v.x + postHalf,
        y1: v.y + postHalf,
        height: fullH,
        isCroppedCutaway: false,
        isConcave: true,
        slotId: postSlot,
        plinthBaseSlot: 'cut_stone',
        depth: uv.u + uv.v,
      });
    } else if (!cInfo && (anyFullOuter && anyHalfOuter) && !allLowStone) {
      // Rear full-to-half transition (e.g. Brew Hall 4.0T meeting Stone Courtyard railing)
      const postSlot: MaterialSlotId = 'umber_timber';
      cornerPostVertices.add(v.key);
      cornerPosts.push({
        id: `post-trans-${v.key}`,
        vx: v.x,
        vy: v.y,
        x0: v.x - postHalf,
        y0: v.y - postHalf,
        x1: v.x + postHalf,
        y1: v.y + postHalf,
        height: fullH,
        isCroppedCutaway: false,
        isConcave: false,
        slotId: postSlot,
        plinthBaseSlot: 'cut_stone',
        depth: uv.u + uv.v,
      });
    } else if (!cInfo && hasDroppedFront && anyFullDivider) {
      // Structural upright pier where an open overhead timber_beam terminates at a front cutaway edge
      const hasTimberBeamDiv = v.edges.some(
        (e) =>
          (e.kind === 'divider' || e.kind === 'archway') &&
          getEdgeDividerStyle(e) === 'timber_beam'
      );
      if (hasTimberBeamDiv && !hasGlass) {
        const postSlot: MaterialSlotId = 'umber_timber';
        cornerPostVertices.add(v.key);
        cornerPosts.push({
          id: `post-frame-${v.key}`,
          vx: v.x,
          vy: v.y,
          x0: v.x - postHalf,
          y0: v.y - postHalf,
          x1: v.x + postHalf,
          y1: v.y + postHalf,
          height: fullH,
          isCroppedCutaway: false,
          isConcave: false,
          slotId: postSlot,
          plinthBaseSlot: 'cut_stone',
          depth: uv.u + uv.v,
        });
      }
    }
  }

  // Compile all Archways & Entrances + Threshold Saddles (#5) + Open-Zone Floor Inlays (#6)
  for (const e of rawGraphEdges) {
    if (e.kind !== 'archway' && e.kind !== 'entrance') continue;

    const isOuter = e.kind === 'entrance';
    const isCutaway = isOuter && isFrontCutawayDir(e.outwardDir, angle);
    const dividerStyle = getEdgeDividerStyle(e);
    const { archetypeId: archId, preset } = getEdgePreset(e);
    const isGlassPortal =
      e.kind === 'archway' &&
      preset.slots.wallBody === 'tinted_glass';

    const midX = (e.x1 + e.x2) * 0.5;
    const midY = (e.y1 + e.y2) * 0.5;
    const uv = worldToCameraUV(midX, midY, cx, cy, angle);

    // Z1 Component #5 — Flush 0.45T Doorway Threshold Strip (or #6 Open-Zone Inlay for timber_beam)
    if (e.isEntranceDoor) {
      thresholdSaddles.push({
        id: `saddle-${e.id}`,
        orientation: e.orientation,
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        inwardOffset: 0,
        thickness: wallT,
        slotId: preset.slots.foundationPlinth,
        isEntranceDoor: true,
        depth: uv.u + uv.v,
      });
    } else if (e.archetypeA && e.archetypeB) {
      const presetA = getRoomPreset(e.archetypeA, e.connectorStyleA);
      const presetB = getRoomPreset(e.archetypeB, e.connectorStyleB);
      const saddleSlot = resolveThresholdSaddleSlot(presetA, presetB);
      if (dividerStyle === 'timber_beam') {
        floorInlays.push({
          id: `inlay-${e.id}`,
          orientation: e.orientation,
          x1: e.x1,
          y1: e.y1,
          x2: e.x2,
          y2: e.y2,
          width: 0.26,
          slotId: saddleSlot,
          depth: uv.u + uv.v,
        });
      } else {
        thresholdSaddles.push({
          id: `saddle-${e.id}`,
          orientation: e.orientation,
          x1: e.x1,
          y1: e.y1,
          x2: e.x2,
          y2: e.y2,
          inwardOffset: 0,
          thickness: wallT,
          slotId: saddleSlot,
          isEntranceDoor: false,
          depth: uv.u + uv.v,
        });
      }
    }

    // Open cross-section rule: drop front-facing entrance arches completely to the floor slab
    if (isOuter && isCutaway) {
      continue;
    }

    const wallHeight =
      dividerStyle === 'low_railing'
        ? COMPOSITE_METRICS.openRailingHeight
        : dividerStyle === 'open_slab'
          ? 0
          : dividerStyle === 'cutaway_half'
            ? cutH
            : fullH;

    // Half-height perimeter gateways (e.g. Entry Courtyard low railing) stay open
    // between low gate bollards at all 4 camera angles — never emit an overhead archway prism.
    if (e.isEntranceDoor && preset.perimeterProfile === 'half') {
      continue;
    }

    // Header beam ONLY on rear outer entrance doorway (timber_beam portals draw their own open tie-beam)
    let headerBeam: Z4HeaderBeam | null = null;
    if (isOuter && !isCutaway && dividerStyle === 'solid' && preset.roofRibStyle !== 'none') {
      headerBeam = {
        thickness: COMPOSITE_METRICS.headerBeamThickness,
        slotId: preset.slots.structuralFrame,
        roofRibStyle: preset.roofRibStyle,
      };
      allHeaderBeams.push(headerBeam);
    }

    const isClosingDoorArch =
      isDirectBoundary &&
      !isOuter &&
      dividerStyle === 'solid' &&
      isPrimaryPatioEntryEdge(e);

    archways.push({
      id: e.id,
      orientation: e.orientation,
      x1: e.x1,
      y1: e.y1,
      x2: e.x2,
      y2: e.y2,
      width: Math.max(Math.abs(e.x2 - e.x1), Math.abs(e.y2 - e.y1)),
      archHeight: COMPOSITE_METRICS.archHeight,
      springZ: COMPOSITE_METRICS.archSpringZ,
      wallHeight,
      kind: isOuter ? 'entrance' : 'archway',
      dividerStyle,
      isCutaway,
      isEntranceDoor: e.isEntranceDoor,
      isClosingDoorArch: isClosingDoorArch || undefined,
      isGlassPortal,
      archetypeId: archId,
      outwardDir: e.outwardDir,
      inwardOffset: 0,
      thickness: wallT,
      wallBodySlot: isGlassPortal ? 'tinted_glass' : preset.slots.wallBody,
      wallCapSlot:
        dividerStyle === 'timber_beam'
          ? 'umber_timber'
          : isGlassPortal
            ? 'sage_metal'
            : preset.slots.wallCap,
      interiorBaseboardSlot: preset.slots.interiorBaseboard,
      structuralFrameSlot:
        dividerStyle === 'timber_beam'
          ? 'umber_timber'
          : isGlassPortal
            ? 'sage_metal'
            : preset.slots.structuralFrame,
      headerBeam,
      depth: uv.u + uv.v,
      layerOrder: isOuter ? (isCutaway ? 2 : 0) : 1,
    });

    if (!isCutaway && dividerStyle === 'solid') {
      cornerAOs.push({
        id: `ao-${e.id}`,
        kind: 'archway_intrados',
        orientation: e.orientation,
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        inwardOffset: 0,
        thickness: wallT,
        spreadDirX: 0,
        spreadDirY: 0,
        depth: uv.u + uv.v,
      });
    }
  }

  // Helper to compute exact miter extensions for a wall's outer & inner vertical faces
  const computeFaceMiterExt = (
    e: RawGraphEdge,
    end: 'A' | 'B'
  ): { extOuter: number; extInner: number } => {
    const vx = end === 'A' ? e.x1 : e.x2;
    const vy = end === 'A' ? e.y1 : e.y2;
    const k = vKey(vx, vy);
    const v = graphVertices.get(k);
    if (!v || v.kind === 'End') return { extOuter: 0, extInner: 0 };

    if (e.kind === 'outer') {
      const cInfo = outerCornerInfo.get(k);
      if (cInfo?.isConvex) {
        return { extOuter: hw, extInner: -hw };
      }
      if (cInfo?.isConcave) {
        return { extOuter: -hw, extInner: hw };
      }
      // Straight or T-junction on outer perimeter
      return { extOuter: 0, extInner: 0 };
    }

    // Internal divider: stop vertical faces cleanly at the inner face of perpendicular walls (-hw)
    if (v.kind === 'T' || v.kind === 'X' || v.kind === 'L') {
      const hasPerp =
        e.orientation === 'H'
          ? Boolean(v.dirEdges.N || v.dirEdges.S)
          : Boolean(v.dirEdges.E || v.dirEdges.W);
      if (hasPerp) {
        return { extOuter: -hw, extInner: -hw };
      }
    }
    return { extOuter: 0, extInner: 0 };
  };

  // Compile all Z2 Wall Segments with Vertex-First S-Curve Ramps & T-Junction Cleared Windows
  for (const e of rawGraphEdges) {
    if (e.kind !== 'outer' && e.kind !== 'divider') continue;

    const length = Math.max(Math.abs(e.x2 - e.x1), Math.abs(e.y2 - e.y1));
    const { archetypeId: archId, preset } = getEdgePreset(e);
    const dividerStyle = getEdgeDividerStyle(e);
    const isCutaway =
      dividerStyle === 'cutaway_half' ||
      (e.kind === 'outer' && isFrontCutawayDir(e.outwardDir, angle));

    const vA = graphVertices.get(vKey(e.x1, e.y1))!;
    const vB = graphVertices.get(vKey(e.x2, e.y2))!;

    let rampAtA: 'none' | 'rise_to_full' | 'drop_to_cutaway' = 'none';
    let rampAtB: 'none' | 'rise_to_full' | 'drop_to_cutaway' = 'none';

    const railH = COMPOSITE_METRICS.openRailingHeight;
    let baseHeight: number = fullH;
    let heightA: number = fullH;
    let heightB: number = fullH;
    if (dividerStyle === 'open_slab') {
      baseHeight = 0;
      heightA = 0;
      heightB = 0;
    } else if (dividerStyle === 'low_railing') {
      baseHeight = railH;
      heightA = railH;
      heightB = railH;
    } else if (dividerStyle === 'cutaway_half') {
      baseHeight = cutH;
      heightA = Math.max(cutH, vA.height);
      heightB = Math.max(cutH, vB.height);
      if (heightA >= fullH - 0.01) {
        rampAtA = 'rise_to_full';
      }
      if (heightB >= fullH - 0.01) {
        rampAtB = 'rise_to_full';
      }
    }

    // Component #6 — Open-Zone Floor Inlay Border along open interior dividers (timber_beam / low_railing)
    if (
      e.kind === 'divider' &&
      (dividerStyle === 'timber_beam' || dividerStyle === 'low_railing') &&
      e.archetypeA &&
      e.archetypeB
    ) {
      const presetA = getRoomPreset(e.archetypeA, e.connectorStyleA);
      const presetB = getRoomPreset(e.archetypeB, e.connectorStyleB);
      const midXInlay = (e.x1 + e.x2) * 0.5;
      const midYInlay = (e.y1 + e.y2) * 0.5;
      const uvInlay = worldToCameraUV(midXInlay, midYInlay, cx, cy, angle);
      floorInlays.push({
        id: `inlay-${e.id}`,
        orientation: e.orientation,
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        width: 0.26,
        slotId: resolveThresholdSaddleSlot(presetA, presetB),
        depth: uvInlay.u + uvInlay.v,
      });
    }

    const { extOuter: extOuterA, extInner: extInnerA } = computeFaceMiterExt(e, 'A');
    const { extOuter: extOuterB, extInner: extInnerB } = computeFaceMiterExt(e, 'B');

    const abutsArchA = vA.edges.some(
      (oe) =>
        oe.kind === 'archway' &&
        oe.orientation === e.orientation &&
        getEdgeDividerStyle(oe) === 'solid'
    );
    const abutsArchB = vB.edges.some(
      (oe) =>
        oe.kind === 'archway' &&
        oe.orientation === e.orientation &&
        getEdgeDividerStyle(oe) === 'solid'
    );

    const fusedCapA = vA.kind !== 'End';
    const fusedCapB = vB.kind !== 'End';

    // Gather all perpendicular obstructions / corner piers along this wall for 1.0T window buffer
    const obsCoords: number[] = [];
    for (const v of graphVertices.values()) {
      const onLine =
        e.orientation === 'H'
          ? Math.abs(v.y - e.y1) < 1e-4 && v.x >= e.x1 - 1e-4 && v.x <= e.x2 + 1e-4
          : Math.abs(v.x - e.x1) < 1e-4 && v.y >= e.y1 - 1e-4 && v.y <= e.y2 + 1e-4;
      if (!onLine) continue;
      const isPerpOrPost =
        cornerPostVertices.has(v.key) ||
        (e.orientation === 'H'
          ? Boolean(v.dirEdges.N || v.dirEdges.S)
          : Boolean(v.dirEdges.E || v.dirEdges.W));
      if (isPerpOrPost) {
        obsCoords.push(e.orientation === 'H' ? v.x : v.y);
      }
    }

    const hasObsA =
      cornerPostVertices.has(vA.key) ||
      vA.kind === 'L' ||
      vA.kind === 'T' ||
      vA.kind === 'X' ||
      vA.edges.some((oe) => oe.kind === 'entrance') ||
      (entranceDoorInfo !== null &&
        Math.hypot(e.x1 - entranceDoorInfo.x2, e.y1 - entranceDoorInfo.y2) < 1e-4);
    const hasObsB =
      cornerPostVertices.has(vB.key) ||
      vB.kind === 'L' ||
      vB.kind === 'T' ||
      vB.kind === 'X' ||
      vB.edges.some((oe) => oe.kind === 'entrance') ||
      (entranceDoorInfo !== null &&
        Math.hypot(e.x2 - entranceDoorInfo.x1, e.y2 - entranceDoorInfo.y1) < 1e-4);

    // Detect SOLID perpendicular 4.0T interior dividers projecting across a rear outer wall in camera UV space
    // (Ignore open timber_beam, low_railing, and glass_curb dividers so rear windows stay bright and balanced!)
    const hasTallPerpOccluding = (v: GraphVertex, inwardStepX: number, inwardStepY: number): boolean => {
      if (e.kind !== 'outer' || isCutaway) return false;
      const wallUv0 = worldToCameraUV(0, 0, 0, 0, angle);
      const wallUvIn = worldToCameraUV(inwardStepX, inwardStepY, 0, 0, angle);
      const wallDirSx = wallUvIn.u - wallUvIn.v - (wallUv0.u - wallUv0.v);
      const perpDirs: CardinalDir[] = e.orientation === 'H' ? ['N', 'S'] : ['W', 'E'];
      for (const dir of perpDirs) {
        const pe = v.dirEdges[dir];
        if (!pe || (pe.kind !== 'divider' && pe.kind !== 'archway')) continue;
        if (getEdgeDividerStyle(pe) !== 'solid') continue;
        if (getEdgeNaturalHeight(pe) < fullH - 0.1) continue;
        const px = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
        const py = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
        const pUv = worldToCameraUV(px, py, 0, 0, angle);
        const perpDepth = pUv.u + pUv.v - (wallUv0.u + wallUv0.v);
        const perpSx = pUv.u - pUv.v - (wallUv0.u - wallUv0.v);
        if (perpDepth > 0.1 && perpSx * wallDirSx > 0.1) {
          return true;
        }
      }
      return false;
    };

    const tallPerpOccludingA = hasTallPerpOccluding(
      vA,
      e.orientation === 'H' ? 1 : 0,
      e.orientation === 'H' ? 0 : 1
    );
    const tallPerpOccludingB = hasTallPerpOccluding(
      vB,
      e.orientation === 'H' ? -1 : 0,
      e.orientation === 'H' ? 0 : -1
    );

    const windows =
      dividerStyle === 'solid'
        ? buildClearedWindowsForWall(
            e.id,
            e.orientation,
            e.x1,
            e.y1,
            e.x2,
            e.y2,
            e.kind,
            isCutaway,
            preset,
            obsCoords,
            hasObsA,
            hasObsB,
            tallPerpOccludingA,
            tallPerpOccludingB
          )
        : [];
    allWindows.push(...windows);

    // Z4 Header Beams (#14): rear full outer perimeter walls, full shared interior partitions,
    // and open timber_beam dividers (0.54T wide × 0.45T tall continuous eave header)
    let headerBeam: Z4HeaderBeam | null = null;
    if (dividerStyle === 'timber_beam') {
      headerBeam = {
        thickness: COMPOSITE_METRICS.eaveHeaderHeight,
        slotId: 'umber_timber',
        roofRibStyle: 'beam',
      };
      allHeaderBeams.push(headerBeam);
    } else if (
      dividerStyle === 'solid' &&
      !isCutaway &&
      preset.perimeterProfile === 'full' &&
      preset.roofRibStyle !== 'none'
    ) {
      headerBeam = {
        thickness: COMPOSITE_METRICS.eaveHeaderHeight,
        slotId: preset.slots.structuralFrame,
        roofRibStyle: preset.roofRibStyle,
      };
      allHeaderBeams.push(headerBeam);
    }

    // Ornate diagonal knee braces stripped under 2-tier Ligne Claire structural gauge unification
    const kneeBraces: Z4KneeBrace[] = [];

    const midX = (e.x1 + e.x2) * 0.5;
    const midY = (e.y1 + e.y2) * 0.5;
    const uv = worldToCameraUV(midX, midY, cx, cy, angle);

    walls.push({
      id: e.id,
      orientation: e.orientation,
      x1: e.x1,
      y1: e.y1,
      x2: e.x2,
      y2: e.y2,
      length,
      kind: e.kind,
      dividerStyle,
      isCutaway,
      archetypeId: archId,
      outwardDir: e.outwardDir,
      inwardOffset: 0,
      thickness: wallT,
      extOuterA,
      extOuterB,
      extInnerA,
      extInnerB,
      abutsArchA,
      abutsArchB,
      fusedCapA,
      fusedCapB,
      abutsPostA: cornerPostVertices.has(vA.key),
      abutsPostB: cornerPostVertices.has(vB.key),
      heightA,
      heightB,
      baseHeight,
      rampAtA,
      rampAtB,
      wallBodySlot: preset.slots.wallBody,
      wallCapSlot:
        dividerStyle === 'timber_beam'
          ? 'umber_timber'
          : headerBeam
            ? headerBeam.slotId
            : preset.slots.wallCap,
      exteriorDadoSlot: preset.slots.exteriorDado,
      interiorBaseboardSlot: preset.slots.interiorBaseboard,
      structuralFrameSlot:
        dividerStyle === 'timber_beam' ? 'umber_timber' : preset.slots.structuralFrame,
      windows,
      headerBeam,
      kneeBraces,
      depth: uv.u + uv.v,
      layerOrder: e.kind === 'outer' ? (isCutaway ? 2 : 0) : 1,
    });

    // Z5 Interior Wall Baseboard Micro-Occlusion (solid & low-railing boundaries only)
    if (!isCutaway && dividerStyle === 'solid') {
      if (e.kind === 'outer' && e.outwardDir) {
        const spreadDirX = e.outwardDir === 'W' ? 1 : e.outwardDir === 'E' ? -1 : 0;
        const spreadDirY = e.outwardDir === 'N' ? 1 : e.outwardDir === 'S' ? -1 : 0;
        cornerAOs.push({
          id: `ao-base-${e.id}`,
          kind: 'wall_baseboard',
          orientation: e.orientation,
          x1: e.x1,
          y1: e.y1,
          x2: e.x2,
          y2: e.y2,
          inwardOffset: 0,
          thickness: wallT,
          spreadDirX,
          spreadDirY,
          depth: uv.u + uv.v,
        });
      } else if (e.kind === 'divider') {
        const nx = e.orientation === 'H' ? 0 : 1;
        const ny = e.orientation === 'H' ? 1 : 0;
        cornerAOs.push(
          {
            id: `ao-base-${e.id}-p`,
            kind: 'wall_baseboard',
            orientation: e.orientation,
            x1: e.x1,
            y1: e.y1,
            x2: e.x2,
            y2: e.y2,
            inwardOffset: 0,
            thickness: wallT,
            spreadDirX: nx,
            spreadDirY: ny,
            depth: uv.u + uv.v,
          },
          {
            id: `ao-base-${e.id}-n`,
            kind: 'wall_baseboard',
            orientation: e.orientation,
            x1: e.x1,
            y1: e.y1,
            x2: e.x2,
            y2: e.y2,
            inwardOffset: 0,
            thickness: wallT,
            spreadDirX: -nx,
            spreadDirY: -ny,
            depth: uv.u + uv.v,
          }
        );
      }
    }
  }

  // =========================================================================
  // 7. Compile Topological Wall-Cap Graph (Unified Mitered Cap Polygons, Zero Creases)
  // =========================================================================
  const wallById = new Map(walls.map((w) => [w.id, w]));
  const archById = new Map(archways.map((a) => [a.id, a]));

  const getEdgeCapSlot = (e: RawGraphEdge): MaterialSlotId => {
    const w = wallById.get(e.id);
    if (w) return w.wallCapSlot;
    const a = archById.get(e.id);
    if (a) return a.headerBeam ? a.headerBeam.slotId : a.wallCapSlot;
    return 'plaster_cap';
  };

  const getEdgeBodySlot = (e: RawGraphEdge): MaterialSlotId => {
    const w = wallById.get(e.id);
    if (w) return w.wallBodySlot;
    const a = archById.get(e.id);
    if (a) return a.wallBodySlot;
    return 'butter_cream_plaster';
  };

  const capJunctions: Z2CapJunction[] = [];
  const capVertexSummary = new Map<
    string,
    { x: number; y: number; height: number; kind: CapVertexKind }
  >();
  const junctionSlotByKey = new Map<string, MaterialSlotId>();

  for (const v of graphVertices.values()) {
    capVertexSummary.set(v.key, { x: v.x, y: v.y, height: v.height, kind: v.kind });

    // Open cross-section rule: drop front-facing slab corners completely (zero junction stubs)
    if (v.height <= 0.05) continue;

    // Only L, T, X junctions (or mixed-material Straight vertices) need a junction square
    const activeEdges = v.edges.filter((e) => getEdgeDividerStyle(e) !== 'open_slab');
    const isSolidMasonryStyle = (style: WallDividerStyle) =>
      style === 'solid' || style === 'cutaway_half';
    const slots = activeEdges.map((e) => getEdgeCapSlot(e));
    const uniqueSlots = new Set(slots);
    const hasOpenFrameEdge = activeEdges.some((e) => !isSolidMasonryStyle(getEdgeDividerStyle(e)));
    const needsJunctionSquare =
      v.kind === 'L' ||
      v.kind === 'T' ||
      v.kind === 'X' ||
      (v.kind === 'Straight' && (uniqueSlots.size > 1 || hasOpenFrameEdge));
    if (!needsJunctionSquare) continue;

    const isOpenFrame = !activeEdges.some((e) => isSolidMasonryStyle(getEdgeDividerStyle(e)));
    const isLowRailingOnly = activeEdges.every(
      (e) => getEdgeDividerStyle(e) === 'low_railing'
    );

    // Choose authoritative junction cap material:
    const bodySlots = activeEdges.map((e) => getEdgeBodySlot(e));
    const chosenBodySlot: MaterialSlotId = bodySlots.includes('butter_cream_plaster')
      ? 'butter_cream_plaster'
      : bodySlots.includes('tinted_glass')
        ? 'tinted_glass'
        : 'cut_stone';

    const outerSlots = activeEdges
      .filter((e) => e.kind === 'outer' || e.kind === 'entrance')
      .map((e) => getEdgeCapSlot(e));
    const capPriority = (s: MaterialSlotId): number => {
      if (s === 'umber_timber') return 0;
      if (s === 'plaster_cap') return 1;
      if (s === 'sage_metal') return 2;
      return 3;
    };
    const outerHasPlasterOrTimber = outerSlots.some(
      (s) => s === 'umber_timber' || s === 'plaster_cap'
    );
    const anyHasPlasterOrTimber = slots.some(
      (s) => s === 'umber_timber' || s === 'plaster_cap'
    );
    const pool =
      outerSlots.length > 0 &&
      !(chosenBodySlot === 'butter_cream_plaster' && !outerHasPlasterOrTimber && anyHasPlasterOrTimber)
        ? outerSlots
        : slots;
    pool.sort((a, b) => capPriority(a) - capPriority(b));
    const chosenCapSlot =
      isOpenFrame && !isLowRailingOnly
        ? 'umber_timber'
        : v.height <= cutH + 0.01 && chosenBodySlot === 'butter_cream_plaster'
          ? 'plaster_cap'
          : (pool[0] ?? 'plaster_cap');
    junctionSlotByKey.set(v.key, chosenCapSlot);

    const cInfo = outerCornerInfo.get(v.key);
    const isOuter = v.edges.some((e) => e.kind === 'outer' || e.kind === 'entrance');
    const isCutaway = isLowRailingOnly || v.height <= cutH + 0.01;
    const uv = worldToCameraUV(v.x, v.y, cx, cy, angle);

    const checkDir = (dir: CardinalDir) => {
      const de = v.dirEdges[dir];
      if (!de || getEdgeDividerStyle(de) === 'open_slab') {
        return { fused: false, sameMat: false };
      }
      return {
        fused: true,
        sameMat: getEdgeCapSlot(de) === chosenCapSlot,
      };
    };

    const nState = checkDir('N');
    const eState = checkDir('E');
    const sState = checkDir('S');
    const wState = checkDir('W');

    const idPrefix =
      v.kind === 'X'
        ? 'cap-x'
        : v.kind === 'T' && isOuter
          ? 'cap-t-outer'
          : v.kind === 'T'
            ? 'cap-t-int'
            : v.kind === 'L'
              ? 'cap-l'
              : 'cap-seam';

    const interiorDadoSlots = activeEdges
      .map((e) => wallById.get(e.id)?.interiorBaseboardSlot ?? archById.get(e.id)?.interiorBaseboardSlot)
      .filter((s): s is MaterialSlotId => Boolean(s));
    const chosenInteriorDadoSlot: MaterialSlotId =
      chosenBodySlot === 'cut_stone'
        ? 'cut_stone'
        : interiorDadoSlots.includes('umber_timber')
          ? 'umber_timber'
          : (interiorDadoSlots[0] ?? 'terracotta_brick');

    capJunctions.push({
      id: `${idPrefix}-${v.key}`,
      vx: v.x,
      vy: v.y,
      x0: v.x - hw,
      y0: v.y - hw,
      x1: v.x + hw,
      y1: v.y + hw,
      vertexKind: v.kind,
      height: v.height,
      isCutaway,
      isConcave: Boolean(cInfo?.isConcave),
      isOuter,
      isOpenFrame,
      isLowRailingOnly,
      wallBodySlot: chosenBodySlot,
      wallCapSlot: chosenCapSlot,
      exteriorDadoSlot: chosenBodySlot === 'cut_stone' ? 'cut_stone' : 'terracotta_brick',
      interiorBaseboardSlot: chosenInteriorDadoSlot,
      fusedN: nState.fused,
      fusedE: eState.fused,
      fusedS: sState.fused,
      fusedW: wState.fused,
      sameMatN: nState.sameMat,
      sameMatE: eState.sameMat,
      sameMatS: sState.sameMat,
      sameMatW: wState.sameMat,
      depth: uv.u + uv.v,
    });
  }

  // Determine which flat low walls sit strictly BEHIND a 4.0T wall (e.g. rear Stone Courtyard)
  // so their cap ribbons don't overdraw a taller 4.0T wall standing directly in front of them.
  const fullWalls = walls.filter((w) => w.dividerStyle === 'solid' && w.baseHeight >= fullH - 0.1);
  const isBehindTallerWall = (midX: number, midY: number, d: number): boolean => {
    const uv = worldToCameraUV(midX, midY, cx, cy, angle);
    const screenCol = uv.u - uv.v;
    for (const fw of fullWalls) {
      if (fw.depth <= d + 0.5) continue;
      if (fw.depth - d > 7.5) continue;
      const uvA = worldToCameraUV(fw.x1, fw.y1, cx, cy, angle);
      const uvB = worldToCameraUV(fw.x2, fw.y2, cx, cy, angle);
      const colMin = Math.min(uvA.u - uvA.v, uvB.u - uvB.v) - 0.6;
      const colMax = Math.max(uvA.u - uvA.v, uvB.u - uvB.v) + 0.6;
      if (screenCol >= colMin && screenCol <= colMax) {
        return true;
      }
    }
    return false;
  };

  const capRibbons: Z2CapRibbon[] = [];

  const isOpenEntranceEdge = (oe: RawGraphEdge): boolean =>
    oe.isEntranceDoor &&
    (isFrontCutawayDir(oe.outwardDir, angle) ||
      getEdgePreset(oe).preset.perimeterProfile === 'half');

  for (const w of walls) {
    // Emit masonry cap ribbons for both full SOLID walls and sculpted CUTAWAY_HALF walls
    if (w.dividerStyle !== 'solid' && w.dividerStyle !== 'cutaway_half') continue;

    const kA = vKey(w.x1, w.y1);
    const kB = vKey(w.x2, w.y2);
    const jSlotA = junctionSlotByKey.get(kA);
    const jSlotB = junctionSlotByKey.get(kB);
    const vA = graphVertices.get(kA)!;
    const vB = graphVertices.get(kB)!;

    // Trim ribbon by +hw wherever it meets an L/T/X junction square so fills never double-draw
    const trimStart = jSlotA ? hw : 0;
    const trimEnd = jSlotB ? hw : 0;
    const isMasonryEdge = (oe: RawGraphEdge) => {
      const st = getEdgeDividerStyle(oe);
      return st === 'solid' || st === 'cutaway_half';
    };
    const fusedA = vA.edges.some(
      (oe) => oe.id !== w.id && !isOpenEntranceEdge(oe) && isMasonryEdge(oe)
    );
    const fusedB = vB.edges.some(
      (oe) => oe.id !== w.id && !isOpenEntranceEdge(oe) && isMasonryEdge(oe)
    );
    const sameMatA = jSlotA
      ? jSlotA === w.wallCapSlot
      : vA.edges.some(
          (oe) =>
            oe.id !== w.id &&
            !isOpenEntranceEdge(oe) &&
            isMasonryEdge(oe) &&
            getEdgeCapSlot(oe) === w.wallCapSlot
        );
    const sameMatB = jSlotB
      ? jSlotB === w.wallCapSlot
      : vB.edges.some(
          (oe) =>
            oe.id !== w.id &&
            !isOpenEntranceEdge(oe) &&
            isMasonryEdge(oe) &&
            getEdgeCapSlot(oe) === w.wallCapSlot
        );

    const isLowFlat =
      w.heightA <= cutH + 0.01 &&
      w.heightB <= cutH + 0.01 &&
      w.rampAtA === 'none' &&
      w.rampAtB === 'none';
    const passBucket: 'rear_low' | 'unified' =
      isLowFlat && !w.isCutaway && isBehindTallerWall((w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, w.depth)
        ? 'rear_low'
        : 'unified';

    capRibbons.push({
      id: `cap-${w.id}`,
      orientation: w.orientation,
      x1: w.x1,
      y1: w.y1,
      x2: w.x2,
      y2: w.y2,
      length: w.length,
      trimStart,
      trimEnd,
      thickness: wallT,
      heightA: w.heightA,
      heightB: w.heightB,
      baseHeight: w.baseHeight,
      isCutaway: w.isCutaway,
      rampAtA: w.rampAtA,
      rampAtB: w.rampAtB,
      wallCapSlot: w.wallCapSlot,
      isTimberTop: w.headerBeam !== null && w.wallCapSlot === 'umber_timber',
      isArchwayCap: false,
      isOuter: w.kind === 'outer',
      outwardDir: w.outwardDir,
      fusedA,
      fusedB,
      sameMatA,
      sameMatB,
      passBucket,
      depth: w.depth,
    });
  }

  // Add flush archway top caps strictly for SOLID archways clamped to WALL_THICKNESS (0.5T)
  for (const a of archways) {
    if (a.dividerStyle !== 'solid') continue;
    if (a.isEntranceDoor && (a.isCutaway || a.wallHeight <= cutH + 0.1)) continue;
    const kA = vKey(a.x1, a.y1);
    const kB = vKey(a.x2, a.y2);
    const jSlotA = junctionSlotByKey.get(kA);
    const jSlotB = junctionSlotByKey.get(kB);
    const vA = graphVertices.get(kA);
    const vB = graphVertices.get(kB);
    const capSlot = a.headerBeam ? a.headerBeam.slotId : a.wallCapSlot;

    const sameMatA = jSlotA
      ? jSlotA === capSlot
      : Boolean(
          vA?.edges.some(
            (oe) =>
              oe.id !== a.id &&
              getEdgeDividerStyle(oe) === 'solid' &&
              getEdgeCapSlot(oe) === capSlot
          )
        );
    const sameMatB = jSlotB
      ? jSlotB === capSlot
      : Boolean(
          vB?.edges.some(
            (oe) =>
              oe.id !== a.id &&
              getEdgeDividerStyle(oe) === 'solid' &&
              getEdgeCapSlot(oe) === capSlot
          )
        );

    capRibbons.push({
      id: `cap-${a.id}`,
      orientation: a.orientation,
      x1: a.x1,
      y1: a.y1,
      x2: a.x2,
      y2: a.y2,
      length: a.width,
      trimStart: jSlotA ? hw : 0,
      trimEnd: jSlotB ? hw : 0,
      thickness: wallT,
      heightA: a.wallHeight,
      heightB: a.wallHeight,
      baseHeight: a.wallHeight,
      isCutaway: false,
      rampAtA: 'none',
      rampAtB: 'none',
      wallCapSlot: capSlot,
      isTimberTop: a.headerBeam !== null && capSlot === 'umber_timber',
      isArchwayCap: true,
      isOuter: a.kind === 'entrance',
      outwardDir: a.outwardDir,
      fusedA: vA ? vA.kind !== 'End' : true,
      fusedB: vB ? vB.kind !== 'End' : true,
      sameMatA,
      sameMatB,
      passBucket: 'unified',
      depth: a.depth,
    });
  }

  const capGraph: Z2TopologicalCapGraph = {
    vertices: capVertexSummary,
    junctions: capJunctions,
    ribbons: capRibbons,
  };

  // =========================================================================
  // 8. Compile Z4 Barrel-Vault Roof Ribs for Conservatory Archetypes (Sage Glasshouse)
  //    Strictly clipped to each glasshouse's own tile bounds; flush bulkhead termination
  //    against plaster rooms/connectors; aligned sage header rails across glasshouse portals.
  // =========================================================================
  const barrelVaults: Z4BarrelVaultRib[] = [];

  const inspectGlassSide = (
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    lotArchetype: LotArchetypeId,
    lotConnectorStyle: ConnectorStyle | undefined,
    side: CardinalDir
  ): {
    hasNonGlassBulkhead: boolean;
    hasGlassPortal: boolean;
    allMerged: boolean;
    allOuter: boolean;
  } => {
    let total = 0;
    let nonGlassCount = 0;
    let glassPortalCount = 0;
    let mergedCount = 0;
    let outerCount = 0;

    if (side === 'N' || side === 'S') {
      const checkIy = side === 'N' ? ry - 1 : isDirectBoundary ? ry + rh : ry + rh + 1;
      const xEnd = isDirectBoundary ? rx + rw - 1 : rx + rw;
      for (let ix = rx; ix <= xEnd; ix++) {
        total++;
        const nbr = shiftedCells.get(sKey(ix, checkIy));
        if (!nbr) {
          outerCount++;
        } else if (shouldDissolveSeam(nbr.archetypeId, nbr.connectorStyle, lotArchetype, lotConnectorStyle)) {
          mergedCount++;
        } else if (isConservatoryArchetype(nbr.archetypeId, nbr.connectorStyle)) {
          glassPortalCount++;
        } else if (getRoomPreset(nbr.archetypeId, nbr.connectorStyle).perimeterProfile === 'full') {
          nonGlassCount++;
        }
      }
    } else {
      const checkIx = side === 'W' ? rx - 1 : isDirectBoundary ? rx + rw : rx + rw + 1;
      const yEnd = isDirectBoundary ? ry + rh - 1 : ry + rh;
      for (let iy = ry; iy <= yEnd; iy++) {
        total++;
        const nbr = shiftedCells.get(sKey(checkIx, iy));
        if (!nbr) {
          outerCount++;
        } else if (shouldDissolveSeam(nbr.archetypeId, nbr.connectorStyle, lotArchetype, lotConnectorStyle)) {
          mergedCount++;
        } else if (isConservatoryArchetype(nbr.archetypeId, nbr.connectorStyle)) {
          glassPortalCount++;
        } else if (getRoomPreset(nbr.archetypeId, nbr.connectorStyle).perimeterProfile === 'full') {
          nonGlassCount++;
        }
      }
    }

    return {
      hasNonGlassBulkhead: nonGlassCount > 0 && mergedCount === 0,
      hasGlassPortal: glassPortalCount > 0 && nonGlassCount === 0,
      allMerged: total > 0 && mergedCount === total,
      allOuter: total > 0 && outerCount === total,
    };
  };

  const rearSideY: CardinalDir = isFrontCutawayDir('S', angle) ? 'N' : 'S';
  const rearSideX: CardinalDir = isFrontCutawayDir('E', angle) ? 'W' : 'E';

  for (const lot of geometry.lots) {
    const cStyle = resolveConnectorStyle(lot.archetypeId, lot.connectorStyle);
    const preset = getRoomPreset(lot.archetypeId, cStyle);
    if (preset.roofRibStyle !== 'barrel_vault') continue;
    const bays =
      lot.paintedTiles && lot.paintedTiles.length > 0
        ? decomposeTilesIntoRectangularBays(lot.paintedTiles)
        : [getLotRect(lot)];

    for (let bayIdx = 0; bayIdx < bays.length; bayIdx++) {
      const r = bays[bayIdx];

    const sideInfo: Record<
      CardinalDir,
      { hasNonGlassBulkhead: boolean; hasGlassPortal: boolean; allMerged: boolean; allOuter: boolean }
    > = {
      N: inspectGlassSide(r.x, r.y, r.width, r.height, lot.archetypeId, cStyle, 'N'),
      E: inspectGlassSide(r.x, r.y, r.width, r.height, lot.archetypeId, cStyle, 'E'),
      S: inspectGlassSide(r.x, r.y, r.width, r.height, lot.archetypeId, cStyle, 'S'),
      W: inspectGlassSide(r.x, r.y, r.width, r.height, lot.archetypeId, cStyle, 'W'),
    };

    const bulkheadSides: Record<CardinalDir, boolean> = {
      N: sideInfo.N.hasNonGlassBulkhead,
      E: sideInfo.E.hasNonGlassBulkhead,
      S: sideInfo.S.hasNonGlassBulkhead,
      W: sideInfo.W.hasNonGlassBulkhead,
    };
    const mergedSides: Record<CardinalDir, boolean> = {
      N: sideInfo.N.allMerged,
      E: sideInfo.E.allMerged,
      S: sideInfo.S.allMerged,
      W: sideInfo.W.allMerged,
    };
    const glassPortalSides: Record<CardinalDir, boolean> = {
      N: sideInfo.N.hasGlassPortal,
      E: sideInfo.E.hasGlassPortal,
      S: sideInfo.S.hasGlassPortal,
      W: sideInfo.W.hasGlassPortal,
    };

    // Choose camera-rear eave side: connectors span along their long axis;
    // square 8x8 conservatories prefer an exterior rear side over a bulkhead or dissolved seam.
    let eaveSide: CardinalDir;
    if (r.width > r.height) {
      eaveSide = rearSideY;
    } else if (r.height > r.width) {
      eaveSide = rearSideX;
    } else if (sideInfo[rearSideY].allOuter && !sideInfo[rearSideX].allOuter) {
      eaveSide = rearSideY;
    } else if (sideInfo[rearSideX].allOuter && !sideInfo[rearSideY].allOuter) {
      eaveSide = rearSideX;
    } else if (!sideInfo[rearSideY].allMerged) {
      eaveSide = rearSideY;
    } else {
      eaveSide = rearSideX;
    }

    const eaveIsOuter = sideInfo[eaveSide].allOuter;
    const archAxis: 'X' | 'Y' = eaveSide === 'N' || eaveSide === 'S' ? 'Y' : 'X';

    // Strict clip bounds relative to lot footprint:
    // - Legacy 1-tile-seam: [r.x - 0.5, r.x + r.width + 0.5] (inset hw against solid bulkheads)
    // - Direct-boundary freeform: exact [r.x, r.x + r.width] so vaults sit flush with 45° miter caps
    const minPad = isDirectBoundary ? 0 : -0.5;
    const maxPad = isDirectBoundary ? 0 : 0.5;
    const bulkheadInset = isDirectBoundary ? 0 : hw;
    const clipMinX = bulkheadSides.W ? r.x + minPad + bulkheadInset : r.x + minPad;
    const clipMaxX = bulkheadSides.E ? r.x + r.width + maxPad - bulkheadInset : r.x + r.width + maxPad;
    const clipMinY = bulkheadSides.N ? r.y + minPad + bulkheadInset : r.y + minPad;
    const clipMaxY = bulkheadSides.S ? r.y + r.height + maxPad - bulkheadInset : r.y + r.height + maxPad;

    // Preserve positive inward inset metadata for bulkheads vs 0 for merged/portal sides
    const insetN = bulkheadSides.N ? hw : mergedSides.N || glassPortalSides.N ? 0 : 0.05;
    const insetS = bulkheadSides.S ? hw : mergedSides.S || glassPortalSides.S ? 0 : 0.05;
    const insetW = bulkheadSides.W ? hw : mergedSides.W || glassPortalSides.W ? 0 : 0.05;
    const insetE = bulkheadSides.E ? hw : mergedSides.E || glassPortalSides.E ? 0 : 0.05;

    const rearMidX = r.x + r.width * 0.5;
    const rearMidY = r.y + r.height * 0.5;
    const uv = worldToCameraUV(rearMidX, rearMidY, cx, cy, angle);
    barrelVaults.push({
      id: bays.length > 1 ? `vault-${lot.id}-bay-${bayIdx}` : `vault-${lot.id}`,
      lotId: lot.id,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      clipMinX,
      clipMaxX,
      clipMinY,
      clipMaxY,
      archAxis,
      eaveSide,
      eaveIsOuter,
      insetN,
      insetE,
      insetS,
      insetW,
      bulkheadSides,
      mergedSides,
      glassPortalSides,
      cutawayEnabled: true,
      eaveZ: fullH,
      apexZ: fullH + COMPOSITE_METRICS.vaultApexRise,
      frameSlot: preset.slots.structuralFrame,
      glassSlot: preset.slots.glassPane,
      depth: uv.u + uv.v,
    });
    }
  }
  barrelVaults.sort((a, b) => a.depth - b.depth);

  // =========================================================================
  // 8b. Anchor Glasshouse Barrel-Vault Corners in Unified 0.62T Masonry Piers (#9 / #18)
  //     - Every glasshouse vault perimeter corner anchors into a unified 0.62T masonry pier
  //       (full 4.00T at rear/flanking corners; cropped 1.20T cutaway pier at dead-front corner).
  //     - Suppress any Z4 corner post with 0 connected overhead header beams/timber beams
  //       and 0 connected glasshouse vault corners so no standalone orphan pillars remain.
  // =========================================================================
  const vaultCornerKeys = new Set<string>();
  const postHalfM = COMPOSITE_METRICS.pierHalfSize;
  for (const vault of barrelVaults) {
    const corners: Array<[number, number]> = [
      [vault.clipMinX, vault.clipMinY],
      [vault.clipMaxX, vault.clipMinY],
      [vault.clipMaxX, vault.clipMaxY],
      [vault.clipMinX, vault.clipMaxY],
    ];
    for (const [cxV, cyV] of corners) {
      const snappedX = Math.round(cxV * 2) / 2;
      const snappedY = Math.round(cyV * 2) / 2;
      const k = vKey(snappedX, snappedY);
      vaultCornerKeys.add(k);

      // Skip corners buried inside a dissolved glass-to-glass seam or double bulkhead
      const isMergedX =
        (Math.abs(cxV - vault.clipMinX) < 0.05 && vault.mergedSides.W) ||
        (Math.abs(cxV - vault.clipMaxX) < 0.05 && vault.mergedSides.E);
      const isMergedY =
        (Math.abs(cyV - vault.clipMinY) < 0.05 && vault.mergedSides.N) ||
        (Math.abs(cyV - vault.clipMaxY) < 0.05 && vault.mergedSides.S);
      if (isMergedX || isMergedY) continue;

      const isBulkheadX =
        (Math.abs(cxV - vault.clipMinX) < 0.05 && vault.bulkheadSides.W) ||
        (Math.abs(cxV - vault.clipMaxX) < 0.05 && vault.bulkheadSides.E);
      const isBulkheadY =
        (Math.abs(cyV - vault.clipMinY) < 0.05 && vault.bulkheadSides.N) ||
        (Math.abs(cyV - vault.clipMaxY) < 0.05 && vault.bulkheadSides.S);
      if (isBulkheadX && isBulkheadY) continue;

      const isFrontX =
        (Math.abs(cxV - vault.clipMinX) < 0.05 && isFrontCutawayDir('W', angle)) ||
        (Math.abs(cxV - vault.clipMaxX) < 0.05 && isFrontCutawayDir('E', angle));
      const isFrontY =
        (Math.abs(cyV - vault.clipMinY) < 0.05 && isFrontCutawayDir('N', angle)) ||
        (Math.abs(cyV - vault.clipMaxY) < 0.05 && isFrontCutawayDir('S', angle));
      const isDeadFrontCorner = isFrontX && isFrontY && !isBulkheadX && !isBulkheadY;

      if (!cornerPostVertices.has(k)) {
        cornerPostVertices.add(k);
        const uv = worldToCameraUV(snappedX, snappedY, cx, cy, angle);
        cornerPosts.push({
          id: isDeadFrontCorner ? `post-glass-cut-${k}` : `post-glass-${k}`,
          vx: snappedX,
          vy: snappedY,
          x0: snappedX - postHalfM,
          y0: snappedY - postHalfM,
          x1: snappedX + postHalfM,
          y1: snappedY + postHalfM,
          height: isDeadFrontCorner ? cutH : fullH,
          isCroppedCutaway: isDeadFrontCorner,
          isConcave: false,
          slotId: 'umber_timber',
          plinthBaseSlot: 'cut_stone',
          depth: uv.u + uv.v,
        });
      }
    }
  }

  // Collect all vertices supported by an overhead header beam, timber beam, solid wall, or cutaway_half wall
  const supportedPostKeys = new Set<string>(vaultCornerKeys);
  for (const w of walls) {
    if (w.dividerStyle === 'open_slab' || w.dividerStyle === 'low_railing') continue;
    if (
      w.headerBeam !== null ||
      w.dividerStyle === 'timber_beam' ||
      ((w.dividerStyle === 'solid' || w.dividerStyle === 'cutaway_half') && w.kind === 'outer')
    ) {
      supportedPostKeys.add(vKey(w.x1, w.y1));
      supportedPostKeys.add(vKey(w.x2, w.y2));
    }
  }
  for (const a of archways) {
    if (a.dividerStyle === 'open_slab' || a.dividerStyle === 'low_railing') continue;
    if (a.headerBeam !== null || a.dividerStyle === 'timber_beam' || (a.dividerStyle === 'solid' && a.kind === 'entrance')) {
      supportedPostKeys.add(vKey(a.x1, a.y1));
      supportedPostKeys.add(vKey(a.x2, a.y2));
    }
  }
  for (let i = cornerPosts.length - 1; i >= 0; i--) {
    const p = cornerPosts[i];
    const pk = vKey(p.vx, p.vy);
    if (!supportedPostKeys.has(pk)) {
      cornerPosts.splice(i, 1);
      cornerPostVertices.delete(pk);
    }
  }

  // =========================================================================
  // 9. Exact 2.5D Disjoint-Prism Topological Painter's Queue (solidQueue)
  //    Guarantees zero wall-behind-wall cap/body bleed-through across all angles
  //    and arbitrary concave/U/T/H layouts via Guibas-Yao DAG topological sort!
  // =========================================================================
  const structureQueue: CompiledStructureItem[] = [
    ...walls.map((wall) => ({
      kind: 'z2_wall' as const,
      depth: wall.depth,
      layerOrder: wall.layerOrder,
      wall,
    })),
    ...archways.map((archway) => ({
      kind: 'z3_archway' as const,
      depth: archway.depth,
      layerOrder: archway.layerOrder,
      archway,
    })),
    ...cornerPosts.map((post) => ({
      kind: 'z4_corner_post' as const,
      depth: post.depth,
      layerOrder: post.isCroppedCutaway ? 3 : 2,
      post,
    })),
  ];

  structureQueue.sort((a, b) => {
    if (Math.abs(a.depth - b.depth) > 0.001) return a.depth - b.depth;
    return a.layerOrder - b.layerOrder;
  });

  const computeWorldBoxUV = (
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): { uMin: number; uMax: number; vMin: number; vMax: number; depth: number } => {
    const c0 = worldToCameraUV(x0, y0, cx, cy, angle);
    const c1 = worldToCameraUV(x1, y0, cx, cy, angle);
    const c2 = worldToCameraUV(x1, y1, cx, cy, angle);
    const c3 = worldToCameraUV(x0, y1, cx, cy, angle);
    const uMin = Math.min(c0.u, c1.u, c2.u, c3.u);
    const uMax = Math.max(c0.u, c1.u, c2.u, c3.u);
    const vMin = Math.min(c0.v, c1.v, c2.v, c3.v);
    const vMax = Math.max(c0.v, c1.v, c2.v, c3.v);
    return {
      uMin,
      uMax,
      vMin,
      vMax,
      depth: (uMin + uMax + vMin + vMax) * 0.5,
    };
  };

  const ribbonByEdgeId = new Map<string, Z2CapRibbon>();
  for (const r of capRibbons) {
    ribbonByEdgeId.set(r.id.slice(4), r);
  }

  const junctionByVKey = new Map<string, Z2CapJunction>();
  for (const j of capJunctions) {
    junctionByVKey.set(vKey(j.vx, j.vy), j);
  }

  const postByVKey = new Map<string, Z4CornerPost>();
  for (const p of cornerPosts) {
    postByVKey.set(vKey(p.vx, p.vy), p);
  }

  const rawSolids: CompiledSolidItem[] = [];

  // 9a. Solid Junction Columns (every vertex with a Z2CapJunction or Z4CornerPost)
  const junctionKeys = new Set<string>([...junctionByVKey.keys(), ...postByVKey.keys()]);
  for (const k of junctionKeys) {
    const j = junctionByVKey.get(k) ?? null;
    const p = postByVKey.get(k) ?? null;
    const v = graphVertices.get(k);
    const vx = j?.vx ?? p?.vx ?? 0;
    const vy = j?.vy ?? p?.vy ?? 0;
    const x0 = vx - hw;
    const y0 = vy - hw;
    const x1 = vx + hw;
    const y1 = vy + hw;
    const uvBox = computeWorldBoxUV(x0, y0, x1, y1);

    const buildSide = (dir: CardinalDir): SolidJunctionSideInfo => {
      const de = v?.dirEdges[dir];
      const w = de ? wallById.get(de.id) : undefined;
      const a = de ? archById.get(de.id) : undefined;
      const hasWall = Boolean(de);
      let wallHeight = 0;
      let wallBodySlot: MaterialSlotId | null = null;
      let wallCapSlot: MaterialSlotId | null = null;
      if (w) {
        const atA = Math.hypot(w.x1 - vx, w.y1 - vy) < 1e-4;
        wallHeight = atA ? w.heightA : w.heightB;
        wallBodySlot = w.wallBodySlot;
        wallCapSlot = w.wallCapSlot;
      } else if (a) {
        wallHeight = a.wallHeight;
        wallBodySlot = a.wallBodySlot;
        wallCapSlot = a.headerBeam ? a.headerBeam.slotId : a.wallCapSlot;
      }

      // Check whether the face points out into empty exterior void vs inside a room
      let isExteriorFace = false;
      if (!hasWall) {
        const sampleX = dir === 'E' ? vx + 0.5 : dir === 'W' ? vx - 0.5 : vx;
        const sampleY = dir === 'S' ? vy + 0.5 : dir === 'N' ? vy - 0.5 : vy;
        // Sample the two shifted cells bordering this face outside the junction square
        const isOutside =
          dir === 'N' || dir === 'S'
            ? !shiftedCells.has(sKey(Math.round(sampleX - 0.5), Math.round(sampleY))) &&
              !shiftedCells.has(sKey(Math.round(sampleX + 0.5), Math.round(sampleY)))
            : !shiftedCells.has(sKey(Math.round(sampleX), Math.round(sampleY - 0.5))) &&
              !shiftedCells.has(sKey(Math.round(sampleX), Math.round(sampleY + 0.5)));
        isExteriorFace = isOutside;
      }

      // Co-planar wall arms running perpendicular to `dir` (for seamless continuous outer/inner faces)
      const perpNegDir: CardinalDir = dir === 'N' || dir === 'S' ? 'W' : 'N';
      const perpPosDir: CardinalDir = dir === 'N' || dir === 'S' ? 'E' : 'S';
      const eNeg = v?.dirEdges[perpNegDir];
      const ePos = v?.dirEdges[perpPosDir];
      const wNeg = eNeg ? wallById.get(eNeg.id) : undefined;
      const wPos = ePos ? wallById.get(ePos.id) : undefined;
      const aNeg = eNeg ? archById.get(eNeg.id) : undefined;
      const aPos = ePos ? archById.get(ePos.id) : undefined;

      const jBody = j?.wallBodySlot ?? 'butter_cream_plaster';
      const coplanarNeg = Boolean(
        !p &&
          ((wNeg && wNeg.wallBodySlot === jBody) || (aNeg && aNeg.wallBodySlot === jBody))
      );
      const coplanarPos = Boolean(
        !p &&
          ((wPos && wPos.wallBodySlot === jBody) || (aPos && aPos.wallBodySlot === jBody))
      );
      const headerBeam = wNeg?.headerBeam ?? wPos?.headerBeam ?? aNeg?.headerBeam ?? aPos?.headerBeam ?? null;

      return {
        hasWall,
        wallHeight,
        wallBodySlot,
        wallCapSlot,
        isExteriorFace,
        coplanarNeg,
        coplanarPos,
        hasHeaderBeam: headerBeam !== null && isExteriorFace,
        headerSlot: headerBeam?.slotId ?? null,
      };
    };

    rawSolids.push({
      kind: 'solid_junction',
      id: `solid-junc-${k}`,
      vx,
      vy,
      x0,
      y0,
      x1,
      y1,
      junction: j,
      post: p,
      sides: {
        N: buildSide('N'),
        E: buildSide('E'),
        S: buildSide('S'),
        W: buildSide('W'),
      },
      ...uvBox,
      layerOrder: p ? 1 : 0,
    });
  }

  // 9b. Solid Wall Prisms (skip open_slab completely; trim between junction squares)
  for (const w of walls) {
    if (w.dividerStyle === 'open_slab') continue;
    const kA = vKey(w.x1, w.y1);
    const kB = vKey(w.x2, w.y2);
    const existingRibbon = ribbonByEdgeId.get(w.id);
    const ribbon: Z2CapRibbon = existingRibbon ?? {
      id: `frame-cap-${w.id}`,
      orientation: w.orientation,
      x1: w.x1,
      y1: w.y1,
      x2: w.x2,
      y2: w.y2,
      length: w.length,
      trimStart: junctionSlotByKey.has(kA) ? hw : 0,
      trimEnd: junctionSlotByKey.has(kB) ? hw : 0,
      thickness: wallT,
      heightA: w.heightA,
      heightB: w.heightB,
      baseHeight: w.baseHeight,
      isCutaway: w.isCutaway,
      rampAtA: 'none',
      rampAtB: 'none',
      wallCapSlot: w.wallCapSlot,
      isTimberTop: w.dividerStyle === 'timber_beam',
      isArchwayCap: false,
      isOuter: w.kind === 'outer',
      outwardDir: w.outwardDir,
      fusedA: junctionSlotByKey.has(kA),
      fusedB: junctionSlotByKey.has(kB),
      sameMatA: false,
      sameMatB: false,
      passBucket: 'unified',
      depth: w.depth,
    };
    const isH = w.orientation === 'H';
    const x0 = isH ? w.x1 + ribbon.trimStart : w.x1 - hw;
    const x1 = isH ? w.x2 - ribbon.trimEnd : w.x1 + hw;
    const y0 = isH ? w.y1 - hw : w.y1 + ribbon.trimStart;
    const y1 = isH ? w.y1 + hw : w.y2 - ribbon.trimEnd;
    if (x1 - x0 <= 1e-4 || y1 - y0 <= 1e-4) continue;
    const uvBox = computeWorldBoxUV(x0, y0, x1, y1);
    rawSolids.push({
      kind: 'solid_wall',
      id: `solid-${w.id}`,
      wall: w,
      ribbon,
      ...uvBox,
      layerOrder: w.layerOrder,
    });
  }

  // 9c. Solid Archway Prisms (skip open_slab completely; strictly disjoint along wall run)
  for (const a of archways) {
    if (a.dividerStyle === 'open_slab') continue;
    if (a.isEntranceDoor && a.isCutaway) continue;
    const ribbon = ribbonByEdgeId.get(a.id) ?? null;
    const trimS = ribbon?.trimStart ?? (junctionSlotByKey.has(vKey(a.x1, a.y1)) ? hw : 0);
    const trimE = ribbon?.trimEnd ?? (junctionSlotByKey.has(vKey(a.x2, a.y2)) ? hw : 0);
    const isH = a.orientation === 'H';
    const x0 = isH ? a.x1 + trimS : a.x1 - hw;
    const x1 = isH ? a.x2 - trimE : a.x1 + hw;
    const y0 = isH ? a.y1 - hw : a.y1 + trimS;
    const y1 = isH ? a.y1 + hw : a.y2 - trimE;
    if (x1 - x0 <= 1e-4 || y1 - y0 <= 1e-4) continue;
    const uvBox = computeWorldBoxUV(x0, y0, x1, y1);
    rawSolids.push({
      kind: 'solid_archway',
      id: `solid-${a.id}`,
      archway: a,
      ribbon,
      ...uvBox,
      layerOrder: a.layerOrder,
    });
  }

  // 9d. Exact Guibas-Yao 2D Isometric Visibility DAG Topological Sort
  const nSolids = rawSolids.length;
  const adj: number[][] = Array.from({ length: nSolids }, () => []);
  const inDegree = new Int32Array(nSolids);
  const EPS = 1e-4;

  for (let i = 0; i < nSolids; i++) {
    const a = rawSolids[i];
    const sxA0 = a.uMin - a.vMax;
    const sxA1 = a.uMax - a.vMin;
    for (let j = i + 1; j < nSolids; j++) {
      const b = rawSolids[j];
      const sxB0 = b.uMin - b.vMax;
      const sxB1 = b.uMax - b.vMin;

      // Only constrain pairs whose screen-X projections actually overlap
      if (sxA1 <= sxB0 + EPS || sxB1 <= sxA0 + EPS) continue;

      const aBehindB = a.uMax <= b.uMin + EPS || a.vMax <= b.vMin + EPS;
      const bBehindA = b.uMax <= a.uMin + EPS || b.vMax <= a.vMin + EPS;

      if (aBehindB && !bBehindA) {
        adj[i].push(j);
        inDegree[j]++;
      } else if (bBehindA && !aBehindB) {
        adj[j].push(i);
        inDegree[i]++;
      }
    }
  }

  // Kahn's topological sort with deterministic depth tie-breaking
  const ready: number[] = [];
  for (let i = 0; i < nSolids; i++) {
    if (inDegree[i] === 0) ready.push(i);
  }
  const sortReady = () => {
    ready.sort((ia, ib) => {
      const a = rawSolids[ia];
      const b = rawSolids[ib];
      if (Math.abs(a.depth - b.depth) > 0.001) return a.depth - b.depth;
      return a.layerOrder - b.layerOrder;
    });
  };

  const solidQueue: CompiledSolidItem[] = [];
  const emitted = new Uint8Array(nSolids);
  sortReady();

  while (ready.length > 0) {
    const curr = ready.shift()!;
    emitted[curr] = 1;
    solidQueue.push(rawSolids[curr]);
    const neighbors = adj[curr];
    let pushed = false;
    for (let k = 0; k < neighbors.length; k++) {
      const next = neighbors[k];
      inDegree[next]--;
      if (inDegree[next] === 0) {
        ready.push(next);
        pushed = true;
      }
    }
    if (pushed) sortReady();
  }

  // Defensive fallback if any numerical tie ever left unemitted items
  if (solidQueue.length < nSolids) {
    const remaining: CompiledSolidItem[] = [];
    for (let i = 0; i < nSolids; i++) {
      if (!emitted[i]) remaining.push(rawSolids[i]);
    }
    remaining.sort((a, b) => a.depth - b.depth || a.layerOrder - b.layerOrder);
    solidQueue.push(...remaining);
  }

  return {
    geometry,
    angle,
    z0: {
      groundShadows,
      perimeterLoops,
      plinthQueue,
      entranceSteps,
    },
    z1: {
      subfloorSlabs,
      floorSkirts,
      floorTiles,
      thresholdSaddles,
      floorInlays,
    },
    z2: {
      walls,
      capJunctions,
      capGraph,
    },
    z3: {
      archways,
      windows: allWindows,
    },
    z4: {
      cornerPosts,
      headerBeams: allHeaderBeams,
      kneeBraces: allKneeBraces,
      barrelVaults,
    },
    z5: {
      cornerAOs,
    },
    structureQueue,
    solidQueue,
  };
}
