import { getLotDimensions, LOT_CATALOG } from './lotCatalog';
import { ParcelState } from '../parcels';
import { GridCoord, GridRect, LotArchetypeId, PlacedLot } from '../types';
import { STREET_FRAME } from './starterLayout';

export const FREEFORM_MAX_BBOX = 48;
export const FREEFORM_MAX_TILES = FREEFORM_MAX_BBOX * FREEFORM_MAX_BBOX; // uncapped inside owned land
export const FREEFORM_MIN_AREA_PATIO = 4;
export const FREEFORM_MIN_AREA_ROOM = 4;
export const FREEFORM_BASE_ROOM_FEE = 120;
export const FREEFORM_TILE_PAINT_COST = 15;
export const FREEFORM_TILE_ERASE_REFUND = 10;

export function tileCoordKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function getFreeformMinArea(archetypeId: LotArchetypeId): number {
  if (archetypeId === 'entry_courtyard' || archetypeId === 'stone_patio') {
    return FREEFORM_MIN_AREA_PATIO;
  }
  if (archetypeId === 'connector') return 6;
  return FREEFORM_MIN_AREA_ROOM;
}

/**
 * Returns the exact interior tile list for any lot — supports both freeform
 * `paintedTiles` and legacy rectangular rooms seamlessly.
 */
export function getLotInteriorTiles(lot: PlacedLot): GridCoord[] {
  if (lot.paintedTiles && lot.paintedTiles.length > 0) {
    const seen = new Set<string>();
    const out: GridCoord[] = [];
    for (const t of lot.paintedTiles) {
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      const k = tileCoordKey(tx, ty);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ x: tx, y: ty });
    }
    return out;
  }
  const dims = getLotDimensions(lot.archetypeId, lot.rotation, lot.spanLength);
  const rx = Math.round(lot.x);
  const ry = Math.round(lot.y);
  const out: GridCoord[] = [];
  for (let dy = 0; dy < dims.height; dy++) {
    for (let dx = 0; dx < dims.width; dx++) {
      out.push({ x: rx + dx, y: ry + dy });
    }
  }
  return out;
}

export function getTilesBoundingBox(tiles: readonly GridCoord[]): GridRect {
  if (tiles.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const t of tiles) {
    if (t.x < minX) minX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.x > maxX) maxX = t.x;
    if (t.y > maxY) maxY = t.y;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/**
 * BFS 4-neighbor contiguity check: every painted room must remain one connected region.
 */
export function isSingleConnectedComponent(tiles: readonly GridCoord[]): boolean {
  if (tiles.length <= 1) return true;
  const keys = new Set<string>(tiles.map((t) => tileCoordKey(t.x, t.y)));
  const visited = new Set<string>();
  const start = tiles[0];
  const queue: GridCoord[] = [start];
  visited.add(tileCoordKey(start.x, start.y));
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      const nk = tileCoordKey(nx, ny);
      if (keys.has(nk) && !visited.has(nk)) {
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return visited.size === keys.size;
}

/**
 * Enforces minimum 2-tile local thickness: every tile must participate in at least one
 * complete 2×2 block inside the room so 0.75× puppets never hit 1-tile spikes or pinches.
 */
export function hasMinimumTwoByTwoThickness(tiles: readonly GridCoord[]): boolean {
  if (tiles.length === 0) return true;
  const set = new Set<string>(tiles.map((t) => tileCoordKey(t.x, t.y)));
  for (const t of tiles) {
    let inAny2x2 = false;
    for (let oy = -1; oy <= 0; oy++) {
      for (let ox = -1; ox <= 0; ox++) {
        const bx = t.x + ox;
        const by = t.y + oy;
        if (
          set.has(tileCoordKey(bx, by)) &&
          set.has(tileCoordKey(bx + 1, by)) &&
          set.has(tileCoordKey(bx, by + 1)) &&
          set.has(tileCoordKey(bx + 1, by + 1))
        ) {
          inAny2x2 = true;
          break;
        }
      }
      if (inAny2x2) break;
    }
    if (!inAny2x2) return false;
  }
  return true;
}

export function computeFreeformRoomCost(tileCount: number): number {
  return FREEFORM_BASE_ROOM_FEE + Math.max(0, Math.round(tileCount)) * FREEFORM_TILE_PAINT_COST;
}

export function computeFreeformTileDeltaCost(prevCount: number, nextCount: number): number {
  const diff = nextCount - prevCount;
  if (diff > 0) return diff * FREEFORM_TILE_PAINT_COST;
  if (diff < 0) return diff * FREEFORM_TILE_ERASE_REFUND; // negative = partial refund
  return 0;
}

export interface FreeformBrushValidation {
  valid: boolean;
  reason: string;
  costDelta: number;
  nextTiles?: GridCoord[];
  nextBbox?: GridRect;
}

function isTileOnOwnedParcel(tile: GridCoord, parcels?: readonly ParcelState[]): boolean {
  if (tile.x < 0 || tile.y < 0 || tile.x >= 48 || tile.y >= STREET_FRAME.maxBuildInteriorY) {
    return false;
  }
  if (!parcels || parcels.length === 0) return true;
  return parcels.some(
    (p) =>
      p.status === 'owned_buildable' &&
      tile.x >= p.x &&
      tile.x < p.x + p.width &&
      tile.y >= p.y &&
      tile.y < p.y + p.height
  );
}

/**
 * Validates painting a single floor tile `(tx, ty)` onto an existing lot (or creating a new one).
 */
export function validateFreeformPaintTile(
  lot: PlacedLot,
  tile: GridCoord,
  allLots: readonly PlacedLot[],
  parcels?: readonly ParcelState[]
): FreeformBrushValidation {
  const tx = Math.round(tile.x);
  const ty = Math.round(tile.y);
  if (!isTileOnOwnedParcel({ x: tx, y: ty }, parcels)) {
    return { valid: false, reason: 'Outside owned buildable parcel', costDelta: 0 };
  }

  const currentTiles = getLotInteriorTiles(lot);
  const currentSet = new Set(currentTiles.map((t) => tileCoordKey(t.x, t.y)));
  const tk = tileCoordKey(tx, ty);
  if (currentSet.has(tk)) {
    return { valid: false, reason: 'Tile already painted', costDelta: 0 };
  }

  // Must not invade another lot's tile or its 1-tile shared wall margin improperly
  for (const other of allLots) {
    if (other.id === lot.id) continue;
    const otherTiles = getLotInteriorTiles(other);
    for (const ot of otherTiles) {
      if (ot.x === tx && ot.y === ty) {
        return {
          valid: false,
          reason: `Overlaps ${LOT_CATALOG[other.archetypeId].shortName}`,
          costDelta: 0,
        };
      }
      // Keep 1-tile wall band separation between separate rooms unless identical tile
      if (Math.abs(ot.x - tx) <= 0 && Math.abs(ot.y - ty) <= 0) {
        return { valid: false, reason: 'Too close to adjacent room', costDelta: 0 };
      }
    }
  }

  // Must be orthogonally adjacent to existing room tile (keeps single component)
  const touchesSelf =
    currentTiles.length === 0 ||
    currentSet.has(tileCoordKey(tx + 1, ty)) ||
    currentSet.has(tileCoordKey(tx - 1, ty)) ||
    currentSet.has(tileCoordKey(tx, ty + 1)) ||
    currentSet.has(tileCoordKey(tx, ty - 1));
  if (!touchesSelf) {
    return { valid: false, reason: 'Tile must connect to room edge', costDelta: 0 };
  }

  const nextTiles = [...currentTiles, { x: tx, y: ty }];
  const bbox = getTilesBoundingBox(nextTiles);

  return {
    valid: true,
    reason: `Paint tile (+${FREEFORM_TILE_PAINT_COST}c)`,
    costDelta: FREEFORM_TILE_PAINT_COST,
    nextTiles,
    nextBbox: bbox,
  };
}

/**
 * Validates erasing a single floor tile `(tx, ty)` from a room while enforcing:
 * - Prop & interaction node protection
 * - Minimum room area (9 patios / 16 rooms)
 * - Single-component BFS contiguity
 * - Minimum 2×2 local thickness (no 1-tile spikes or pinch points)
 */
export function validateFreeformEraseTile(
  lot: PlacedLot,
  tile: GridCoord,
  protectedTileKeys: ReadonlySet<string>
): FreeformBrushValidation {
  const tx = Math.round(tile.x);
  const ty = Math.round(tile.y);
  const tk = tileCoordKey(tx, ty);

  const currentTiles = getLotInteriorTiles(lot);
  if (!currentTiles.some((t) => t.x === tx && t.y === ty)) {
    return { valid: false, reason: 'Tile not in this room', costDelta: 0 };
  }

  if (protectedTileKeys.has(tk)) {
    return {
      valid: false,
      reason: 'Tile holds a prop or interaction node',
      costDelta: 0,
    };
  }

  const nextTiles = currentTiles.filter((t) => !(t.x === tx && t.y === ty));
  const minArea = getFreeformMinArea(lot.archetypeId);
  if (nextTiles.length < minArea) {
    return {
      valid: false,
      reason: `${LOT_CATALOG[lot.archetypeId].shortName} needs at least ${minArea} tiles`,
      costDelta: 0,
    };
  }

  if (!isSingleConnectedComponent(nextTiles)) {
    return {
      valid: false,
      reason: 'Erase would split room into islands',
      costDelta: 0,
    };
  }

  if (!hasMinimumTwoByTwoThickness(nextTiles)) {
    return {
      valid: false,
      reason: 'Minimum 2-tile thickness required (no 1-tile spikes)',
      costDelta: 0,
    };
  }

  return {
    valid: true,
    reason: `Erase tile (-${FREEFORM_TILE_ERASE_REFUND}c refund)`,
    costDelta: -FREEFORM_TILE_ERASE_REFUND,
    nextTiles,
    nextBbox: getTilesBoundingBox(nextTiles),
  };
}

/**
 * Applies a validated `nextTiles` list onto a `PlacedLot`, updating `x`/`y` origin to
 * match the painted bounding box so downstream code always stays synchronized.
 */
export function applyPaintedTilesToLot(lot: PlacedLot, nextTiles: GridCoord[]): PlacedLot {
  const bbox = getTilesBoundingBox(nextTiles);
  return {
    ...lot,
    x: bbox.x,
    y: bbox.y,
    paintedTiles: nextTiles.map((t) => ({ x: t.x, y: t.y })),
  };
}

/**
 * Decomposes any freeform (L-shaped, alcove, bay-window) Glasshouse footprint into
 * minimal non-overlapping rectangular roof bays via greedy horizontal-run merging so
 * mullioned skylight roofs lock cleanly onto exterior walls across SE / SW / NW / NE.
 */
export function decomposeTilesIntoRectangularBays(tiles: readonly GridCoord[]): GridRect[] {
  if (tiles.length === 0) return [];
  const bbox = getTilesBoundingBox(tiles);
  const occupied = new Set<string>(tiles.map((t) => tileCoordKey(t.x, t.y)));

  // Step 1: Extract maximal horizontal runs per row
  const rowRuns = new Map<number, Array<{ x0: number; x1: number }>>();
  for (let y = bbox.y; y < bbox.y + bbox.height; y++) {
    const runs: Array<{ x0: number; x1: number }> = [];
    let start = -1;
    for (let x = bbox.x; x <= bbox.x + bbox.width; x++) {
      const filled = occupied.has(tileCoordKey(x, y));
      if (filled && start === -1) {
        start = x;
      } else if (!filled && start !== -1) {
        runs.push({ x0: start, x1: x });
        start = -1;
      }
    }
    rowRuns.set(y, runs);
  }

  // Step 2: Merge identical-span consecutive rows into vertical rectangular bays
  const active = new Map<string, GridRect>();
  const finished: GridRect[] = [];

  for (let y = bbox.y; y < bbox.y + bbox.height; y++) {
    const runs = rowRuns.get(y) ?? [];
    const seenKeys = new Set<string>();
    for (const r of runs) {
      const key = `${r.x0}:${r.x1}`;
      seenKeys.add(key);
      const existing = active.get(key);
      if (existing) {
        existing.height += 1;
      } else {
        active.set(key, { x: r.x0, y, width: r.x1 - r.x0, height: 1 });
      }
    }
    for (const [k, rect] of [...active.entries()]) {
      if (!seenKeys.has(k)) {
        finished.push(rect);
        active.delete(k);
      }
    }
  }
  for (const rect of active.values()) {
    finished.push(rect);
  }
  return finished;
}
