/**
 * Hearth & Roast — Architectural Boundary Solver
 *
 * Single source of truth for:
 * - Room archetype classification (`isConservatoryArchetype`, `isOutdoorArchetype`, `isEnclosedInteriorArchetype`)
 * - Camera-aware front wall & interior partition drop rules across all 4 rotations (`SE/SW/NW/NE`)
 * - Partition material & threshold saddle slot resolution
 * - Vertex corner convexity/concavity classification
 * - Interior room floor-polygon / bounce-rect extraction for Z1 light containment
 */

import { decomposeTilesIntoRectangularBays } from '../dioramaSpatial/dioramaLayouts/catalog';
import { getLotRect, tileKey } from '../dioramaSpatial/gridSolver';
import { isFrontCutawayDir } from '../dioramaSpatial/dioramaCamera/isoProjection';
import {
  MaterialSlotId,
  RoomArchetypePreset,
  getRoomPreset,
} from '../dioramaMaterials/slots';
import type {
  CameraAngle,
  CardinalDir,
  ConnectorStyle,
  EdgeOrientation,
  LotArchetypeId,
  SolvedWorldGeometry,
} from '../dioramaSpatial/types';

/**
 * Single canonical wall thickness locked across all architecture builders,
 * wall-prop anchor solvers, 0.5T wall sub-grid overlays, and station plinths.
 */
export const CANONICAL_WALL_THICKNESS = 0.45;
export const CANONICAL_WALL_HALF_T = CANONICAL_WALL_THICKNESS * 0.5; // 0.225T

export type BoundaryWallDividerStyle =
  | 'solid'
  | 'cutaway_half'
  | 'open_slab'
  | 'low_railing'
  | 'timber_beam'
  | 'glass_curb';

export type BoundarySeamRule =
  | 'DISSOLVE_SEAM'
  | 'SOLID_ARCHWAY'
  | 'OPEN_TIMBER'
  | 'CONSERVATORY_FRAME'
  | 'EXTERIOR_ENTRY'
  | 'LOW_RAILING'
  | 'EXTERIOR_PERIMETER';

export interface InteriorRoomFloorBounds {
  lotId: string;
  archetypeId: LotArchetypeId;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  warmthWeight: number;
}

export interface InteriorFloorPolygon {
  lotId: string;
  archetypeId: LotArchetypeId;
  /** Clockwise world-space `(wx, wy)` vertices of the inset room floor bay */
  vertices: ReadonlyArray<readonly [number, number]>;
  bounds: InteriorRoomFloorBounds;
}

export function isConservatoryArchetype(
  id: LotArchetypeId | null,
  connectorStyle?: ConnectorStyle
): boolean {
  if (!id) return false;
  return getRoomPreset(id, connectorStyle).slots.wallBody === 'tinted_glass';
}

export function isOutdoorArchetype(id: LotArchetypeId | null): boolean {
  return id === 'stone_patio' || id === 'entry_courtyard';
}

export function isEnclosedInteriorArchetype(id: LotArchetypeId | null): boolean {
  return id !== null && !isOutdoorArchetype(id);
}

/**
 * Deterministic architectural edge transition matrix for arbitrary freeform room polygons.
 * Maps any pair of adjacent room archetypes `(archA, archB)` (where `null` = unbuilt / street)
 * to its canonical boundary rule.
 */
export function resolveBoundarySeam(
  archA: LotArchetypeId | null,
  archB: LotArchetypeId | null,
  styleA?: ConnectorStyle,
  styleB?: ConnectorStyle
): BoundarySeamRule {
  // Unbuilt / Street perimeter edges
  if (archA === null || archB === null) {
    const present = archA ?? archB;
    if (isOutdoorArchetype(present)) {
      return 'LOW_RAILING';
    }
    return 'EXTERIOR_PERIMETER';
  }

  // Same logical archetype (treat entry_courtyard & stone_patio as patio)
  if (
    archA === archB ||
    (isOutdoorArchetype(archA) && isOutdoorArchetype(archB))
  ) {
    return 'DISSOLVE_SEAM';
  }

  // Any Interior <-> Patio
  if (isOutdoorArchetype(archA) || isOutdoorArchetype(archB)) {
    return 'EXTERIOR_ENTRY';
  }

  // Any Interior <-> Glasshouse (or glass connector)
  if (isConservatoryArchetype(archA, styleA) || isConservatoryArchetype(archB, styleB)) {
    return 'CONSERVATORY_FRAME';
  }

  // Pantry <-> Brew Hall / Lounge
  if (archA === 'pantry_boh' || archB === 'pantry_boh') {
    return 'SOLID_ARCHWAY';
  }

  // Brew Hall <-> Lounge (and timber open-plan interiors)
  return 'OPEN_TIMBER';
}

/**
 * Classifies how an outer perimeter edge or room-to-room divider should be built,
 * enforcing the deterministic transition matrix and camera-aware foreground drops
 * across all 4 rotations (`SE/SW/NW/NE`).
 */
export function classifyWallDividerStyle(
  kind: 'outer' | 'divider' | 'archway' | 'entrance',
  isCutaway: boolean,
  archA: LotArchetypeId | null,
  styleA: ConnectorStyle | undefined,
  archB: LotArchetypeId | null,
  styleB: ConnectorStyle | undefined,
  orientation?: EdgeOrientation,
  angle?: CameraAngle,
  isDirectBoundaryLayout?: boolean,
  isPrimaryPatioEntry?: boolean,
  cutawayEnabled = true
): BoundaryWallDividerStyle {
  if (kind === 'outer' || kind === 'entrance') {
    const outerArch = archA ?? archB;
    const outerStyle = archA ? styleA : styleB;
    const isHalfPerimeter = Boolean(
      outerArch && getRoomPreset(outerArch, outerStyle).perimeterProfile === 'half'
    );
    if (cutawayEnabled && isCutaway) {
      // Entrance doorways and open-air patio perimeters stay open_slab; enclosed walls
      // transition into sculpted 1.20T S-curved cutaway half-walls across SE/SW/NW/NE.
      if (kind === 'entrance' || isHalfPerimeter) {
        return 'open_slab';
      }
      return 'cutaway_half';
    }
    if (isHalfPerimeter) {
      return 'low_railing';
    }
    return 'solid';
  }

  const seamRule = resolveBoundarySeam(archA, archB, styleA, styleB);

  // Pantry <-> Brew Hall / Lounge: plastered partition with double-faced dado & centered portal;
  // drops cleanly to a 1.20T cutaway half-wall when camera-facing in cutaway mode only.
  if (seamRule === 'SOLID_ARCHWAY') {
    if (cutawayEnabled && orientation && angle && archA !== archB) {
      const pantryOutwardDir: CardinalDir =
        orientation === 'H'
          ? archA === 'pantry_boh'
            ? 'S'
            : 'N'
          : archA === 'pantry_boh'
            ? 'E'
            : 'W';
      if (isFrontCutawayDir(pantryOutwardDir, angle)) {
        return kind === 'archway' ? 'open_slab' : 'cutaway_half';
      }
      if (isDirectBoundaryLayout) {
        const publicOutwardDir: CardinalDir =
          pantryOutwardDir === 'N'
            ? 'S'
            : pantryOutwardDir === 'S'
              ? 'N'
              : pantryOutwardDir === 'E'
                ? 'W'
                : 'E';
        if (isFrontCutawayDir(publicOutwardDir, angle)) {
          return kind === 'archway' ? 'open_slab' : 'cutaway_half';
        }
      }
    }
    return 'solid';
  }

  // Any Interior <-> Patio
  if (seamRule === 'EXTERIOR_ENTRY') {
    // Glasshouse <-> Patio keeps sleek dark-sage conservatory frame & 0.35T curb
    if (isConservatoryArchetype(archA, styleA) || isConservatoryArchetype(archB, styleB)) {
      return 'glass_curb';
    }
    // Direct-boundary primary Interior <-> Patio seam uses full-height plaster entry wall
    // with the main arched doorway (flanked by brass sconces and hosting the 22:45 CLOSED door).
    const isBrewPatio =
      (archA === 'brew_hall' && isOutdoorArchetype(archB)) ||
      (isOutdoorArchetype(archA) && archB === 'brew_hall');
    if (isDirectBoundaryLayout && (isBrewPatio || isPrimaryPatioEntry)) {
      return 'solid';
    }
    // Secondary interior <-> patio seams use a low timber railing / open threshold
    return 'low_railing';
  }

  // Any Interior <-> Glasshouse:
  // - Conservatory <-> Conservatory (e.g. Glasshouse <-> Glass Connector): open sage frame & curb
  // - Solid Masonry Room <-> Glasshouse (e.g. Brew Hall <-> Glasshouse): solid 0.45T masonry partition
  //   with centered Portal Doorway Arch (#11), Threshold Strip (#5), and grounded Vault Bulkhead (#15).
  if (seamRule === 'CONSERVATORY_FRAME') {
    if (isConservatoryArchetype(archA, styleA) && isConservatoryArchetype(archB, styleB)) {
      return 'glass_curb';
    }
    return 'solid';
  }

  // Brew Hall <-> Lounge (OPEN_TIMBER): open oak post-and-beam header with corner-only Z4 posts
  return 'timber_beam';
}

export function resolvePartitionMaterial(
  archA: LotArchetypeId | null,
  styleA: ConnectorStyle | undefined,
  archB: LotArchetypeId | null,
  styleB: ConnectorStyle | undefined
): { archetypeId: LotArchetypeId; connectorStyle?: ConnectorStyle } {
  const slotPriority = (id: LotArchetypeId | null, style?: ConnectorStyle): number => {
    if (!id) return 99;
    const body = getRoomPreset(id, style).slots.wallBody;
    if (body === 'butter_cream_plaster') return 0;
    if (body === 'tinted_glass') return 1;
    return 2;
  };
  const pA = slotPriority(archA, styleA);
  const pB = slotPriority(archB, styleB);
  if (pA !== pB) {
    return pA < pB
      ? { archetypeId: archA!, connectorStyle: styleA }
      : { archetypeId: archB!, connectorStyle: styleB };
  }
  if (archA) return { archetypeId: archA, connectorStyle: styleA };
  if (archB) return { archetypeId: archB, connectorStyle: styleB };
  return { archetypeId: 'entry_courtyard', connectorStyle: undefined };
}

export function resolveThresholdSaddleSlot(
  presetA: RoomArchetypePreset,
  presetB: RoomArchetypePreset
): MaterialSlotId {
  if (presetA.perimeterProfile === 'half' && presetB.perimeterProfile === 'half') {
    return 'cut_stone';
  }
  if (
    presetA.slots.floorSurface === 'oak_floorboards' ||
    presetB.slots.floorSurface === 'oak_floorboards' ||
    presetA.slots.floorSurface === 'cream_checker_tile' ||
    presetB.slots.floorSurface === 'cream_checker_tile'
  ) {
    return 'umber_timber';
  }
  return 'cut_stone';
}

export function isSolidFootprintCell(
  geometry: SolvedWorldGeometry,
  x: number,
  y: number
): boolean {
  const k = `${x},${y}`;
  return geometry.tiles.has(k) || geometry.wallCells.has(k);
}

export function classifyVertexCorner(
  geometry: SolvedWorldGeometry,
  vx: number,
  vy: number
): {
  nw: boolean;
  ne: boolean;
  sw: boolean;
  se: boolean;
  count: number;
  isConvex: boolean;
  isConcave: boolean;
} {
  const nw = isSolidFootprintCell(geometry, vx - 1, vy - 1);
  const ne = isSolidFootprintCell(geometry, vx, vy - 1);
  const sw = isSolidFootprintCell(geometry, vx - 1, vy);
  const se = isSolidFootprintCell(geometry, vx, vy);
  const count = (nw ? 1 : 0) + (ne ? 1 : 0) + (sw ? 1 : 0) + (se ? 1 : 0);
  return {
    nw,
    ne,
    sw,
    se,
    count,
    isConvex: count === 1,
    isConcave: count === 3,
  };
}

const roomFloorBoundsCache = new WeakMap<SolvedWorldGeometry, InteriorRoomFloorBounds[]>();

/**
 * Extracts strictly enclosed interior room rectangles (inset cleanly inside interior
 * walls) so warm amber Night/Closing bounce washes and station pools stay contained
 * inside café rooms without leaking across exterior streets or unbuilt parcels.
 */
export function extractInteriorRoomFloorBounds(
  geometry: SolvedWorldGeometry
): readonly InteriorRoomFloorBounds[] {
  const cached = roomFloorBoundsCache.get(geometry);
  if (cached) return cached;

  const rects: InteriorRoomFloorBounds[] = [];
  const wallInset = CANONICAL_WALL_HALF_T + 0.06;

  for (let i = 0; i < geometry.lots.length; i++) {
    const lot = geometry.lots[i];
    if (!isEnclosedInteriorArchetype(lot.archetypeId)) continue;
    const bays =
      lot.paintedTiles && lot.paintedTiles.length > 0
        ? decomposeTilesIntoRectangularBays(lot.paintedTiles)
        : [getLotRect(lot)];
    const inset = geometry.isDirectBoundaryLayout ? CANONICAL_WALL_HALF_T * 0.55 : wallInset;
    for (let b = 0; b < bays.length; b++) {
      const r = bays[b];
      const x0 = r.x + inset;
      const y0 = r.y + inset;
      const x1 = r.x + r.width - inset;
      const y1 = r.y + r.height - inset;
      if (x1 - x0 < 0.4 || y1 - y0 < 0.4) continue;
      rects.push({
        lotId: bays.length > 1 ? `${lot.id}-bay-${b}` : lot.id,
        archetypeId: lot.archetypeId,
        x0,
        y0,
        x1,
        y1,
        cx: (x0 + x1) * 0.5,
        cy: (y0 + y1) * 0.5,
        width: x1 - x0,
        height: y1 - y0,
        warmthWeight: lot.archetypeId === 'glasshouse' ? 0.68 : 1.0,
      });
    }
  }

  roomFloorBoundsCache.set(geometry, rects);
  return rects;
}

/** Extracts inset Z1 floor polygons per enclosed room bay for light/decal containment */
export function extractInteriorFloorPolygons(
  geometry: SolvedWorldGeometry
): InteriorFloorPolygon[] {
  return extractInteriorRoomFloorBounds(geometry).map((bounds) => ({
    lotId: bounds.lotId,
    archetypeId: bounds.archetypeId,
    vertices: [
      [bounds.x0, bounds.y0],
      [bounds.x1, bounds.y0],
      [bounds.x1, bounds.y1],
      [bounds.x0, bounds.y1],
    ],
    bounds,
  }));
}

/** O(1) indoor/outdoor world-point classifier for 0.75× puppet tinting and Z1 light containment */
export function isWorldPointInsideInteriorRoom(
  wx: number,
  wy: number,
  geometry: SolvedWorldGeometry
): boolean {
  const tile = geometry.tiles.get(tileKey(Math.floor(wx), Math.floor(wy)));
  if (!tile) return false;
  return isEnclosedInteriorArchetype(tile.archetypeId);
}
