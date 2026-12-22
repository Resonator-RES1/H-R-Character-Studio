import type { ParcelState } from '../../dioramaSpatial/parcels';
import type { SmartProp } from '../dioramaSimTypes';
import type { GridCoord } from '../../dioramaSpatial/types';
import { STREET_FRAME } from '../../dioramaSpatial/dioramaLayouts/starterLayout';
import {
  applyTileMutation,
  deduplicateTiles,
  isTileInOwnedLand,
  type OwnedLandRect,
  ROOM_ARCHETYPE_META,
  RoomZone,
  tileKey,
  TileMutationFailureReason,
  TileMutationOp,
} from './roomZone';

export interface TileMutationResult {
  valid: boolean;
  reason?: TileMutationFailureReason;
  affectedRoomIds: string[];
  invalidTiles: Array<{ x: number; y: number }>;
}

export interface RoomMutationContext {
  /** Decoupled owned-land progression rectangles; tiles must lie inside ownedLand when provided */
  ownedLand?: readonly OwnedLandRect[];
  /** Owned land parcel boundaries; tiles must lie inside an `owned_buildable` parcel when provided */
  ownedParcels?: readonly ParcelState[];
  /** Live placed props for erase/overwrite safety guardrails */
  props?: readonly SmartProp[];
  /** When true (e.g. Shift+drag or confirmed stash), allows erasing/overwriting prop tiles and returns stashedPropIds */
  allowAutoStashProps?: boolean;
  /** World grid size (default 48) */
  worldSize?: number;
  /** Maximum buildable interior Y exclusive (default STREET_FRAME.maxBuildInteriorY = 47) */
  maxBuildY?: number;
}

export interface ValidatedRoomMutation extends TileMutationResult {
  nextZones: RoomZone[];
  stashedPropIds: string[];
  tooltip: string;
  costDelta: number;
}

/**
 * Returns every tile `(x, y)` in `tiles` that does NOT belong to at least one complete
 * 2×2 square of tiles in the same `RoomZone`.
 */
export function findThinTilesUnder2x2(tiles: readonly GridCoord[]): GridCoord[] {
  if (tiles.length === 0) return [];
  const set = new Set<string>(tiles.map((t) => tileKey(t.x, t.y)));
  const invalid: GridCoord[] = [];

  for (const raw of tiles) {
    const x = Math.round(raw.x);
    const y = Math.round(raw.y);
    let inAny2x2 = false;
    for (let oy = -1; oy <= 0; oy++) {
      for (let ox = -1; ox <= 0; ox++) {
        const bx = x + ox;
        const by = y + oy;
        if (
          set.has(`${bx},${by}`) &&
          set.has(`${bx + 1},${by}`) &&
          set.has(`${bx},${by + 1}`) &&
          set.has(`${bx + 1},${by + 1}`)
        ) {
          inAny2x2 = true;
          break;
        }
      }
      if (inAny2x2) break;
    }
    if (!inAny2x2) {
      invalid.push({ x, y });
    }
  }

  return deduplicateTiles(invalid);
}

/**
 * Computes all contiguous shared orthogonal border span lengths between two room zones.
 * Horizontal boundaries group by `(yEdge)` and count contiguous `x` runs;
 * vertical boundaries group by `(xEdge)` and count contiguous `y` runs.
 */
export function computeSharedEdgeSpanLengths(
  tilesA: readonly GridCoord[],
  tilesB: readonly GridCoord[]
): number[] {
  const setB = new Set<string>(tilesB.map((t) => tileKey(t.x, t.y)));
  const horizByRow = new Map<string, number[]>();
  const vertByCol = new Map<string, number[]>();

  for (const raw of tilesA) {
    const x = Math.round(raw.x);
    const y = Math.round(raw.y);

    // East boundary: A at (x, y), B at (x + 1, y)
    if (setB.has(`${x + 1},${y}`)) {
      const k = `E:${x + 1}`;
      const arr = vertByCol.get(k) ?? [];
      arr.push(y);
      vertByCol.set(k, arr);
    }
    // West boundary: A at (x, y), B at (x - 1, y)
    if (setB.has(`${x - 1},${y}`)) {
      const k = `W:${x}`;
      const arr = vertByCol.get(k) ?? [];
      arr.push(y);
      vertByCol.set(k, arr);
    }
    // South boundary: A at (x, y), B at (x, y + 1)
    if (setB.has(`${x},${y + 1}`)) {
      const k = `S:${y + 1}`;
      const arr = horizByRow.get(k) ?? [];
      arr.push(x);
      horizByRow.set(k, arr);
    }
    // North boundary: A at (x, y), B at (x, y - 1)
    if (setB.has(`${x},${y - 1}`)) {
      const k = `N:${y}`;
      const arr = horizByRow.get(k) ?? [];
      arr.push(x);
      horizByRow.set(k, arr);
    }
  }

  const spans: number[] = [];
  const collectRuns = (coords: number[]) => {
    const sorted = [...new Set(coords)].sort((a, b) => a - b);
    let run = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (i === 0 || sorted[i] === sorted[i - 1] + 1) {
        run += 1;
      } else {
        spans.push(run);
        run = 1;
      }
    }
    if (run > 0) spans.push(run);
  };

  for (const xs of horizByRow.values()) collectRuns(xs);
  for (const ys of vertByCol.values()) collectRuns(ys);

  return spans;
}

/**
 * True when two distinct room zones share at least one contiguous orthogonal edge of
 * length `>= minSpan` tiles (default 2 tiles for walkable archways / openings).
 */
export function roomsShareValidOpening(
  tilesA: readonly GridCoord[],
  tilesB: readonly GridCoord[],
  minSpan = 2
): boolean {
  const spans = computeSharedEdgeSpanLengths(tilesA, tilesB);
  return spans.some((len) => len >= minSpan);
}

/**
 * Selects the primary street-connected entry anchor room zone (preferring `isPrimaryEntry`
 * patio, then any southernmost patio, then the southernmost zone overall).
 */
export function resolvePrimaryEntryZone(zones: readonly RoomZone[]): RoomZone | null {
  if (zones.length === 0) return null;
  const flagged = zones.find((z) => z.isPrimaryEntry && z.archetype === 'patio');
  if (flagged) return flagged;

  const patios = zones.filter((z) => z.archetype === 'patio');
  const pool = patios.length > 0 ? patios : zones;

  let best = pool[0];
  let bestMaxY = -Infinity;
  for (const z of pool) {
    const maxY = z.tiles.reduce((m, t) => Math.max(m, t.y), -Infinity);
    if (maxY > bestMaxY) {
      bestMaxY = maxY;
      best = z;
    }
  }
  return best;
}

/**
 * Contiguous Reachability BFS:
 * Every room zone must be reachable from the primary patio / street entry via shared
 * room-to-room edges of length >= 2 tiles.
 */
export function findDisconnectedRoomZones(zones: readonly RoomZone[]): RoomZone[] {
  if (zones.length <= 1) return [];
  const root = resolvePrimaryEntryZone(zones);
  if (!root) return [];

  const visited = new Set<string>([root.id]);
  const queue: RoomZone[] = [root];

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const candidate of zones) {
      if (visited.has(candidate.id)) continue;
      if (roomsShareValidOpening(curr.tiles, candidate.tiles, 2)) {
        visited.add(candidate.id);
        queue.push(candidate);
      }
    }
  }

  return zones.filter((z) => !visited.has(z.id));
}

function isTileInsideOwnedLand(
  tile: GridCoord,
  ctx: RoomMutationContext
): boolean {
  const worldSize = ctx.worldSize ?? 48;
  const maxBuildY = ctx.maxBuildY ?? STREET_FRAME.maxBuildInteriorY;
  const x = Math.round(tile.x);
  const y = Math.round(tile.y);
  if (x < 0 || y < 0 || x >= worldSize || y >= maxBuildY) {
    return false;
  }
  if (ctx.ownedLand && ctx.ownedLand.length > 0) {
    return isTileInOwnedLand({ x, y }, ctx.ownedLand);
  }
  if (!ctx.ownedParcels || ctx.ownedParcels.length === 0) {
    return true;
  }
  return ctx.ownedParcels.some(
    (p) =>
      p.status === 'owned_buildable' &&
      x >= p.x &&
      x < p.x + p.width &&
      y >= p.y &&
      y < p.y + p.height
  );
}

/**
 * Deterministic Room Mutation Validator:
 * Enforces owned-land bounds, prop conflict safety, automatic archetype fusion/split,
 * strict 2×2 minimum thickness on every zone, and BFS connectivity from the primary patio.
 */
export function validateRoomMutation(
  currentZones: readonly RoomZone[],
  op: TileMutationOp,
  ctx: RoomMutationContext = {}
): ValidatedRoomMutation {
  const targetTiles = deduplicateTiles(op.tiles);

  if (targetTiles.length === 0) {
    return {
      valid: false,
      affectedRoomIds: [],
      invalidTiles: [],
      nextZones: [...currentZones],
      stashedPropIds: [],
      tooltip: 'Select tiles to edit',
      costDelta: 0,
    };
  }

  // 1. Owned land & world boundary check
  if (op.kind === 'paint_tiles') {
    const outOfBounds = targetTiles.filter((t) => !isTileInsideOwnedLand(t, ctx));
    if (outOfBounds.length > 0) {
      return {
        valid: false,
        reason: 'OUT_OF_BOUNDS',
        affectedRoomIds: [],
        invalidTiles: outOfBounds,
        nextZones: [...currentZones],
        stashedPropIds: [],
        tooltip: 'Outside owned land',
        costDelta: 0,
      };
    }
  }

  // Build current tile -> archetype lookup
  const currentTileArch = new Map<string, RoomZone['archetype']>();
  for (const z of currentZones) {
    for (const t of z.tiles) {
      currentTileArch.set(tileKey(t.x, t.y), z.archetype);
    }
  }

  // 2. Prop safety check on erase or archetype overwrite
  const blockingProps: SmartProp[] = [];
  if (ctx.props && ctx.props.length > 0) {
    const targetKeys = new Set(targetTiles.map((t) => tileKey(t.x, t.y)));
    for (const prop of ctx.props) {
      const pk = tileKey(prop.tile.x, prop.tile.y);
      if (!targetKeys.has(pk)) continue;
      if (op.kind === 'erase_tiles') {
        blockingProps.push(prop);
      } else {
        const existingArch = currentTileArch.get(pk);
        if (existingArch && existingArch !== op.archetype) {
          blockingProps.push(prop);
        }
      }
    }
  }

  if (blockingProps.length > 0 && !ctx.allowAutoStashProps) {
    return {
      valid: false,
      reason: 'PROP_CONFLICT',
      affectedRoomIds: [],
      invalidTiles: deduplicateTiles(blockingProps.map((p) => ({ x: p.tile.x, y: p.tile.y }))),
      nextZones: [...currentZones],
      stashedPropIds: [],
      tooltip: 'Prop on tile',
      costDelta: 0,
    };
  }

  const stashedPropIds = blockingProps.map((p) => p.id);

  // 3. Apply mutation + automatic archetype fusion / split
  const { nextZones, affectedRoomIds, changedTiles } = applyTileMutation(currentZones, op);

  // Compute deterministic coin delta based on changed tiles
  let costDelta = 0;
  if (op.kind === 'paint_tiles') {
    const perTile = ROOM_ARCHETYPE_META[op.archetype].tilePaintCost;
    costDelta = changedTiles.length * perTile;
  } else {
    for (const t of changedTiles) {
      const prevArch = currentTileArch.get(tileKey(t.x, t.y));
      if (prevArch) {
        costDelta -= ROOM_ARCHETYPE_META[prevArch].tileEraseRefund;
      }
    }
  }

  // Prevent completely demolishing the primary patio while interior rooms still exist
  const hadPrimaryPatio = currentZones.some((z) => z.archetype === 'patio');
  const hasPatioAfter = nextZones.some((z) => z.archetype === 'patio');
  if (hadPrimaryPatio && !hasPatioAfter && nextZones.length > 0) {
    return {
      valid: false,
      reason: 'DISCONNECTED_ROOM',
      affectedRoomIds,
      invalidTiles: targetTiles,
      nextZones: [...currentZones],
      stashedPropIds: [],
      tooltip: 'Keep entry patio',
      costDelta: 0,
    };
  }

  // 4. Strict 2×2 minimum thickness on EVERY resulting RoomZone
  const thinTiles: GridCoord[] = [];
  for (const zone of nextZones) {
    const offending = findThinTilesUnder2x2(zone.tiles);
    for (const tile of offending) {
      thinTiles.push(tile);
    }
  }
  if (thinTiles.length > 0) {
    return {
      valid: false,
      reason: 'THICKNESS_UNDER_2X2',
      affectedRoomIds,
      invalidTiles: deduplicateTiles(thinTiles),
      nextZones: [...currentZones],
      stashedPropIds: [],
      tooltip: 'Min 2×2 thickness',
      costDelta: 0,
    };
  }

  // 5. Contiguous BFS reachability from primary patio via shared edges >= 2 tiles
  const disconnected = findDisconnectedRoomZones(nextZones);
  if (disconnected.length > 0) {
    const disconnectedTiles = deduplicateTiles(disconnected.flatMap((z) => z.tiles));
    return {
      valid: false,
      reason: 'DISCONNECTED_ROOM',
      affectedRoomIds,
      invalidTiles: disconnectedTiles,
      nextZones: [...currentZones],
      stashedPropIds: [],
      tooltip: 'Room must connect',
      costDelta: 0,
    };
  }

  const label =
    op.kind === 'paint_tiles'
      ? `${ROOM_ARCHETYPE_META[op.archetype].shortLabel} · ${changedTiles.length} tile${changedTiles.length === 1 ? '' : 's'}${costDelta > 0 ? ` (+${costDelta}c)` : ''}`
      : `Erase ${changedTiles.length} tile${changedTiles.length === 1 ? '' : 's'}${costDelta < 0 ? ` (${costDelta}c)` : ''}`;

  return {
    valid: true,
    affectedRoomIds,
    invalidTiles: [],
    nextZones,
    stashedPropIds,
    tooltip: changedTiles.length === 0 ? 'Already painted' : label,
    costDelta,
  };
}
