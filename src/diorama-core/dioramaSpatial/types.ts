export type LotArchetypeId =
  | 'entry_courtyard'
  | 'pantry_boh'
  | 'brew_hall'
  | 'hearth_lounge'
  | 'glasshouse'
  | 'stone_patio'
  | 'connector';

export type ConnectorStyle = 'timber' | 'glass';

export type LotCategory = 'room' | 'connector';

export type LotRotation = 0 | 1 | 2 | 3;

export type CardinalDir = 'N' | 'E' | 'S' | 'W';

export type EdgeOrientation = 'H' | 'V';

export type BoundaryClass = 'EXTERIOR_PERIMETER' | 'SHARED_DIVIDER' | 'DISSOLVE_SEAM';

export type WallEdgeKind = 'outer' | 'divider' | 'archway' | 'merged';

export type CameraAngle = 'SE' | 'SW' | 'NW' | 'NE';

export type PlayMode = 'explore' | 'renovation' | 'props';

export type RoomSeamGroup =
  | 'entry'
  | 'back_of_house'
  | 'production'
  | 'guest_seating'
  | 'connector';

export type GameShellState = 'title' | 'playing' | 'paused';

export type OutlineHierarchyMode = 'composite_silhouette' | 'uniform_ink';

export type RenovationTool = 'rect' | 'brush' | 'erase' | 'place' | 'move' | 'remove';

export const WORLD_SCHEMA_VERSION = 3;

export interface GridCoord {
  x: number;
  y: number;
}

export interface GridRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  centerX: number;
  centerY: number;
}

export interface PlacedLot {
  id: string;
  archetypeId: LotArchetypeId;
  /** World grid top-left interior tile X */
  x: number;
  /** World grid top-left interior tile Y */
  y: number;
  /** 0 = 0°, 1 = 90° CW, 2 = 180°, 3 = 270° CW */
  rotation: LotRotation;
  /** Entrance anchor lot — origin of guest arrival and BFS reachability */
  isEntranceHub?: boolean;
  /** Data-driven remodeling lock (prevents move/delete until progression unlocks it) */
  locked?: boolean;
  /** Variable span length in tiles (3..16) for flexible 2x(3-16) connectors */
  spanLength?: number;
  /** Material finish for flexible connectors ('timber' | 'glass') */
  connectorStyle?: ConnectorStyle;
  /** Optional freeform painted interior tiles (bounded within 8×8 bbox). When omitted, uses getLotRect(lot). */
  paintedTiles?: GridCoord[];
  /** Optional per-lot Studio Art Style override ID (defaults to centralized preset config) */
  styleId?: import('../dioramaStyles/stylePresets').StudioArtStyleId;
  /** Optional per-lot Studio Art Style field overrides */
  styleOverride?: import('../dioramaStyles/stylePresets').StyleOverridePatch;
}

export interface LotPalette {
  floorBase: string;
  floorAlt: string;
  floorLine: string;
  wallOuter: string;
  wallInner: string;
  wallTop: string;
  trim: string;
  plinth: string;
  accent: string;
}

export interface LotRoleMetrics {
  queueCapacity: number;
  prepSupply: number;
  brewThroughput: number;
  seatCapacity: number;
  comfortScore: number;
  ambianceScore: number;
  baseDailyUpkeep: number;
}

export interface LotArchetypeDef {
  id: LotArchetypeId;
  name: string;
  shortName: string;
  category: LotCategory;
  /** Explicit seam-dissolution compatibility group */
  seamGroup: RoomSeamGroup;
  /** Systemic cafe role label (shown cleanly in catalog & inspector) */
  roleTag: string;
  /** Concise single-sentence systemic role description */
  roleSummary: string;
  /** Base interior width in tiles at rotation 0 */
  baseWidth: number;
  /** Base interior height in tiles at rotation 0 */
  baseHeight: number;
  /** Minimum variable span (connectors only) */
  minSpan?: number;
  /** Maximum variable span (connectors only) */
  maxSpan?: number;
  /** Base build cost in coins (for connectors, default 2x4 timber baseline) */
  buildCost: number;
  /** Whether the player can place new copies from the build palette */
  placeable: boolean;
  /** Whether this archetype can be deleted when unlocked */
  removable: boolean;
  /** Data-driven initial lock state (true for Entry / Courtyard anchor) */
  defaultLocked?: boolean;
  wallStyle: 'plaster' | 'glass' | 'low_stone' | 'breezeway';
  roleMetrics: LotRoleMetrics;
  palette: LotPalette;
}

export interface CafeMetricsSnapshot {
  connectedLotCount: number;
  queueCapacity: number;
  prepSupply: number;
  brewThroughput: number;
  effectiveThroughput: number;
  seatCapacity: number;
  comfortAverage: number;
  ambianceScore: number;
  estimatedDailyRevenue: number;
  bottleneckNote: string | null;
}

export interface TileCell {
  key: string;
  x: number;
  y: number;
  lotId: string;
  archetypeId: LotArchetypeId;
  connectorStyle?: ConnectorStyle;
  isEntranceTile: boolean;
  role: 'interior' | 'merged_seam' | 'archway_threshold';
}

export interface WallCell {
  key: string;
  x: number;
  y: number;
  orientation: EdgeOrientation | 'X';
  lotAId: string | null;
  archetypeA: LotArchetypeId | null;
  connectorStyleA?: ConnectorStyle;
  lotBId: string | null;
  archetypeB: LotArchetypeId | null;
  connectorStyleB?: ConnectorStyle;
}

export interface SolvedWallEdge {
  id: string;
  orientation: EdgeOrientation;
  x: number;
  y: number;
  kind: WallEdgeKind;
  boundaryClass: BoundaryClass;
  lotAId: string | null;
  archetypeA: LotArchetypeId | null;
  connectorStyleA?: ConnectorStyle;
  lotBId: string | null;
  archetypeB: LotArchetypeId | null;
  connectorStyleB?: ConnectorStyle;
  outwardDir: CardinalDir | null;
  isEntranceDoor: boolean;
  archPart: 0 | 1 | null;
  segmentIndex: number;
  segmentLength: number;
  /** True when this edge separates directly abutting freeform rooms with zero 1-tile seam column/row */
  isDirectBoundary?: boolean;
}

export interface SolvedWorldGeometry {
  lots: PlacedLot[];
  tiles: Map<string, TileCell>;
  wallCells: Map<string, WallCell>;
  edges: SolvedWallEdge[];
  edgeMap: Map<string, SolvedWallEdge>;
  entranceTile: GridCoord | null;
  /** Exterior sidewalk-end despawn/arrival anchor derived from locked Entry Courtyard doorway */
  exitTile: GridCoord | null;
  /** Both exterior sidewalk end tiles (West & East for South street) for full-length patron walks */
  sidewalkExitTiles: GridCoord[];
  /** Exterior sidewalk BFS walk tiles (strictly excluded from lot/prop buildable tiles) */
  exteriorWalkTiles: GridCoord[];
  /** Fast lookup keys for exterior sidewalk BFS walk tiles */
  exteriorWalkKeys: Set<string>;
  /** Interior doorway threshold tiles immediately behind the Entry Courtyard front arch */
  entranceDoorInnerKeys: Set<string>;
  bounds: WorldBounds;
  overlaps: Set<string>;
  overlapTiles: GridCoord[];
  /** True when the layout contains directly abutting freeform painted rooms (zero 1-tile seam gap) */
  isDirectBoundaryLayout?: boolean;
}

export type FootprintSize = '1x1' | '1x2' | '1x3' | '2x2' | '2x3';

export type InteractionSocketKind =
  | 'worker_node'
  | 'access_node'
  | 'seat_socket'
  | 'threshold_link';

export interface InteractionSocket {
  id: string;
  kind: InteractionSocketKind;
  localOffset: GridCoord;
  approachDir: CardinalDir;
  requiredWalkable: boolean;
}

export interface PlacedPropContract {
  id: string;
  blueprintId: string;
  name: string;
  lotId: string;
  x: number;
  y: number;
  rotation: LotRotation;
  footprint: FootprintSize;
  sockets: InteractionSocket[];
}

export interface PantryStorageItem {
  id: string;
  blueprintId: string;
  name: string;
  footprint: FootprintSize;
  stashedAtDay: number;
  reason: 'renovation_displaced' | 'manual_stash';
}

export interface ScheduledRenovation {
  id: string;
  targetLots: PlacedLot[];
  scheduledOnDay: number;
  completionDay: number;
  /** Net coins already deposited (positive) or refunded on schedule (negative) */
  depositPaid: number;
  newCount: number;
  movedCount: number;
  removedCount: number;
}

export interface WorldState {
  schemaVersion?: number;
  day: number;
  coins: number;
  lots: PlacedLot[];
  cameraAngle: CameraAngle;
  settingId?: import('./dioramaLayouts/worldSettings').WorldSettingId;
  parcels?: import('./parcels').ParcelState[];
  activeRenovation: ScheduledRenovation | null;
  placedProps: PlacedPropContract[];
  pantry: PantryStorageItem[];
  /** Onboarding phase: 'layout' (empty Renovation Mode), 'props' (furnish before opening), or 'complete' */
  starterPhase?: 'layout' | 'props' | 'complete';
  updatedAt: number;
}

export interface ChibiAgent {
  id: string;
  name: string;
  role: 'barista' | 'guest';
  /** World floating-point grid coordinates (tile center = x + 0.5, y + 0.5) */
  x: number;
  y: number;
  /** Active grid path */
  path: GridCoord[];
  pathIndex: number;
  speed: number;
  facing: CardinalDir;
  /** Walk phase for gentle bob animation */
  bobPhase: number;
  /** Wait timer when idling at a destination tile */
  idleTimer: number;
  shirtColor: string;
  apronColor: string;
  hairColor: string;
  skinColor: string;
}
