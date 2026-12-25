import { canStepBetweenTiles, tileKey } from './gridSolver';
import { WalkabilityGrid } from './walkabilityTypes';
import {
  CardinalDir,
  FootprintSize,
  GridCoord,
  InteractionSocket,
  LotRotation,
  PantryStorageItem,
  PlacedPropContract,
  SolvedWorldGeometry,
} from './types';

export const FOOTPRINT_DIMENSIONS: Record<
  FootprintSize,
  { width: number; height: number }
> = {
  '1x1': { width: 1, height: 1 },
  '1x2': { width: 2, height: 1 },
  '1x3': { width: 3, height: 1 },
  '2x2': { width: 2, height: 2 },
  '2x3': { width: 3, height: 2 },
};

const DIRS: readonly CardinalDir[] = ['N', 'E', 'S', 'W'] as const;

export function getFootprintDimensions(
  footprint: FootprintSize,
  rotation: LotRotation
): { width: number; height: number } {
  const base = FOOTPRINT_DIMENSIONS[footprint];
  const swapped = rotation % 2 === 1;
  return {
    width: swapped ? base.height : base.width,
    height: swapped ? base.width : base.height,
  };
}

export function getOccupiedFootprintTiles(
  x: number,
  y: number,
  footprint: FootprintSize,
  rotation: LotRotation
): GridCoord[] {
  const { width, height } = getFootprintDimensions(footprint, rotation);
  const out: GridCoord[] = [];
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      out.push({ x: x + dx, y: y + dy });
    }
  }
  return out;
}

export function rotateLocalOffset(
  localOffset: GridCoord,
  footprint: FootprintSize,
  rotation: LotRotation
): GridCoord {
  const base = FOOTPRINT_DIMENSIONS[footprint];
  const rot = ((rotation % 4) + 4) % 4;
  switch (rot) {
    case 0:
      return { x: localOffset.x, y: localOffset.y };
    case 1:
      return { x: base.height - 1 - localOffset.y, y: localOffset.x };
    case 2:
      return { x: base.width - 1 - localOffset.x, y: base.height - 1 - localOffset.y };
    case 3:
      return { x: localOffset.y, y: base.width - 1 - localOffset.x };
    default:
      return localOffset;
  }
}

export function rotateCardinalDir(dir: CardinalDir, rotation: LotRotation): CardinalDir {
  const idx = DIRS.indexOf(dir);
  return DIRS[(idx + ((rotation % 4) + 4)) % 4];
}

export interface ResolvedWorldSocket extends InteractionSocket {
  worldTile: GridCoord;
  worldApproachDir: CardinalDir;
}

export function resolvePropWorldSockets(
  prop: PlacedPropContract
): ResolvedWorldSocket[] {
  return prop.sockets.map((socket) => {
    const rotated = rotateLocalOffset(socket.localOffset, prop.footprint, prop.rotation);
    return {
      ...socket,
      worldTile: { x: prop.x + rotated.x, y: prop.y + rotated.y },
      worldApproachDir: rotateCardinalDir(socket.approachDir, prop.rotation),
    };
  });
}

export interface DoorwayThresholdLink {
  edgeId: string;
  tileA: GridCoord;
  tileB: GridCoord;
  isEntranceDoor: boolean;
}

/**
 * Extracts all 2-tile archway & Corner Hub entrance threshold_link pairs
 * so furniture placement never blocks doorway traversal lanes.
 */
export function extractDoorwayThresholds(
  geometry: SolvedWorldGeometry
): DoorwayThresholdLink[] {
  const links: DoorwayThresholdLink[] = [];
  for (const edge of geometry.edges) {
    if (edge.kind !== 'archway' && !edge.isEntranceDoor) continue;
    if (edge.kind === 'archway') {
      if (edge.isDirectBoundary) {
        if (edge.orientation === 'H') {
          links.push({
            edgeId: edge.id,
            tileA: { x: edge.x, y: edge.y - 1 },
            tileB: { x: edge.x, y: edge.y },
            isEntranceDoor: false,
          });
        } else {
          links.push({
            edgeId: edge.id,
            tileA: { x: edge.x - 1, y: edge.y },
            tileB: { x: edge.x, y: edge.y },
            isEntranceDoor: false,
          });
        }
      } else if (edge.orientation === 'H') {
        links.push({
          edgeId: edge.id,
          tileA: { x: edge.x, y: edge.y - 1 },
          tileB: { x: edge.x, y: edge.y + 1 },
          isEntranceDoor: false,
        });
      } else {
        links.push({
          edgeId: edge.id,
          tileA: { x: edge.x - 1, y: edge.y },
          tileB: { x: edge.x + 1, y: edge.y },
          isEntranceDoor: false,
        });
      }
    } else if (edge.orientation === 'H') {
      links.push({
        edgeId: edge.id,
        tileA: { x: edge.x, y: edge.y - 1 },
        tileB: { x: edge.x, y: edge.y },
        isEntranceDoor: true,
      });
    } else {
      links.push({
        edgeId: edge.id,
        tileA: { x: edge.x - 1, y: edge.y },
        tileB: { x: edge.x, y: edge.y },
        isEntranceDoor: true,
      });
    }
  }
  return links;
}

export interface PropPlacementValidation {
  valid: boolean;
  reason: string | null;
  minWalkwayClearance: number;
}

/**
 * Validates a station/furniture footprint & its interaction sockets against:
 * 1. Unified floor tile occupancy & zero straddling across divider walls,
 * 2. Overlap against existing props,
 * 3. Preserving >= 2.0-tile walkway clearances around thresholds and lanes,
 * 4. Walkability of all required worker/customer/seat sockets in WalkabilityGrid.
 */
export function validatePropPlacement(
  geometry: SolvedWorldGeometry,
  walkGrid: WalkabilityGrid,
  candidate: PlacedPropContract,
  existingProps: PlacedPropContract[],
  minClearanceTiles = 2
): PropPlacementValidation {
  const occupiedTiles = getOccupiedFootprintTiles(
    candidate.x,
    candidate.y,
    candidate.footprint,
    candidate.rotation
  );

  const occupiedOtherSet = new Set<string>();
  for (const other of existingProps) {
    if (other.id === candidate.id) continue;
    for (const t of getOccupiedFootprintTiles(
      other.x,
      other.y,
      other.footprint,
      other.rotation
    )) {
      occupiedOtherSet.add(tileKey(t.x, t.y));
    }
  }

  // 1. All footprint tiles must exist in the solved grid, not overlap another prop,
  //    must not occupy threshold portal tiles, and must be mutually connected inside the room.
  const firstTile = occupiedTiles[0];
  for (const t of occupiedTiles) {
    const k = tileKey(t.x, t.y);
    if (!geometry.tiles.has(k)) {
      return { valid: false, reason: 'Outside room floor', minWalkwayClearance: 0 };
    }
    if (occupiedOtherSet.has(k)) {
      return { valid: false, reason: 'Overlaps existing furniture', minWalkwayClearance: 0 };
    }
    if (walkGrid.thresholdTileKeys.has(k)) {
      return {
        valid: false,
        reason: 'Blocks 2-tile doorway threshold clearance',
        minWalkwayClearance: 0,
      };
    }
  }

  // Ensure multi-tile prop never straddles an impassable divider wall
  if (occupiedTiles.length > 1) {
    const tileSet = new Set(occupiedTiles.map((t) => tileKey(t.x, t.y)));
    for (const t of occupiedTiles) {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const nx = t.x + dx;
        const ny = t.y + dy;
        if (tileSet.has(tileKey(nx, ny)) && !canStepBetweenTiles(geometry, t.x, t.y, nx, ny)) {
          return {
            valid: false,
            reason: 'Footprint cannot straddle a divider wall',
            minWalkwayClearance: 0,
          };
        }
      }
    }
    if (!geometry.tiles.has(tileKey(firstTile.x, firstTile.y))) {
      return { valid: false, reason: 'Invalid origin', minWalkwayClearance: 0 };
    }
  }

  // 2. Enforce 2.0-tile clearance lane between this prop and opposing props / thresholds
  //    when a prop sits directly between two walls or another prop with only a 1-tile gap.
  const candidateTileSet = new Set(occupiedTiles.map((t) => tileKey(t.x, t.y)));
  let minClearance = 99;

  for (const t of occupiedTiles) {
    // Check 4 cardinal rays up to minClearanceTiles for pinching against another prop
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      let openSteps = 0;
      for (let step = 1; step <= minClearanceTiles; step++) {
        const sx = t.x + dx * step;
        const sy = t.y + dy * step;
        const sk = tileKey(sx, sy);
        if (candidateTileSet.has(sk)) {
          openSteps = minClearanceTiles + 1;
          break;
        }
        if (!canStepBetweenTiles(geometry, sx - dx, sy - dy, sx, sy)) {
          // Wall at step distance: 0-tile flush against wall is allowed for wall counters,
          // whereas 1-tile pinch between prop and wall/other prop violates 2-tile walkway clearance!
          if (openSteps > 0 && openSteps < minClearanceTiles) {
            minClearance = Math.min(minClearance, openSteps);
          }
          break;
        }
        if (occupiedOtherSet.has(sk)) {
          // 0-tile flush modular counters/benches are allowed; 1-tile pinched lanes violate clearance
          if (openSteps > 0 && openSteps < minClearanceTiles) {
            minClearance = Math.min(minClearance, openSteps);
          }
          break;
        }
        openSteps++;
      }
    }
  }

  if (minClearance < minClearanceTiles) {
    return {
      valid: false,
      reason: `Requires ${minClearanceTiles}.0-tile walkway clearance`,
      minWalkwayClearance: minClearance,
    };
  }

  // 3. Validate every interaction socket (worker_node, access_node, seat_socket)
  const sockets = resolvePropWorldSockets(candidate);
  for (const s of sockets) {
    if (!s.requiredWalkable) continue;
    const sk = tileKey(s.worldTile.x, s.worldTile.y);
    if (!walkGrid.reachableKeys.has(sk)) {
      return {
        valid: false,
        reason: `Socket ${s.kind} is unreachable from entrance`,
        minWalkwayClearance: 0,
      };
    }
    if (occupiedOtherSet.has(sk) || candidateTileSet.has(sk)) {
      return {
        valid: false,
        reason: `Socket ${s.kind} is blocked by furniture`,
        minWalkwayClearance: 0,
      };
    }
  }

  return {
    valid: true,
    reason: null,
    minWalkwayClearance: minClearance === 99 ? minClearanceTiles : minClearance,
  };
}

/**
 * Day 2 Commit Hook: stashes any props/stations displaced by remodeled rooms,
 * deleted lots, relocated lots, or broken sockets safely into Pantry storage.
 */
export function stashDisplacedPropsToPantry(
  geometry: SolvedWorldGeometry,
  walkGrid: WalkabilityGrid,
  props: PlacedPropContract[],
  pantry: PantryStorageItem[],
  day: number
): {
  keptProps: PlacedPropContract[];
  nextPantry: PantryStorageItem[];
  stashedIds: string[];
} {
  const keptProps: PlacedPropContract[] = [];
  const nextPantry = [...pantry];
  const stashedIds: string[] = [];

  for (const prop of props) {
    const originCell = geometry.tiles.get(tileKey(prop.x, prop.y));
    const lotOwnsOrigin = !prop.lotId || (originCell !== undefined && originCell.lotId === prop.lotId);
    const check = lotOwnsOrigin
      ? validatePropPlacement(geometry, walkGrid, prop, keptProps, 1)
      : { valid: false, reason: 'Parent lot moved or removed', minWalkwayClearance: 0 };

    if (check.valid) {
      keptProps.push(prop);
    } else {
      stashedIds.push(prop.id);
      nextPantry.push({
        id: `pantry-${prop.id}-${day}`,
        blueprintId: prop.blueprintId,
        name: prop.name,
        footprint: prop.footprint,
        stashedAtDay: day,
        reason: 'renovation_displaced',
      });
    }
  }

  return { keptProps, nextPantry, stashedIds };
}
