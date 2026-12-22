import {
  getLotDimensions,
  getLotInteriorTiles,
  getTilesBoundingBox,
  isEntryEligibleArchetype,
  LOT_FOOTPRINT_WALL_PADDING,
  resolveConnectorStyle,
  shouldDissolveSeam,
  WALL_ENCLOSURE_MARGIN,
} from './dioramaLayouts/catalog';
import {
  CardinalDir,
  ConnectorStyle,
  EdgeOrientation,
  GridCoord,
  LotArchetypeId,
  PlacedLot,
  SolvedWallEdge,
  SolvedWorldGeometry,
  TileCell,
  WallCell,
  WorldBounds,
} from './types';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function edgeKey(orientation: EdgeOrientation, x: number, y: number): string {
  return `${orientation}:${x},${y}`;
}

/**
 * Exact whole-integer walkable interior rect of a lot:
 * - 8x8 rooms occupy [x, x+8) x [y, y+8) (64 unsplit walkable tiles)
 * - 2x4 connectors occupy strictly 2x4 or 4x2 whole walkable tiles
 */
export function getLotRect(
  lot: Pick<PlacedLot, 'archetypeId' | 'x' | 'y' | 'rotation' | 'spanLength' | 'paintedTiles'>
): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (lot.paintedTiles && lot.paintedTiles.length > 0) {
    return getTilesBoundingBox(lot.paintedTiles);
  }
  const { width, height } = getLotDimensions(lot.archetypeId, lot.rotation, lot.spanLength);
  return {
    x: Math.round(lot.x),
    y: Math.round(lot.y),
    width,
    height,
  };
}

/**
 * Selects the café's entrance hub lot:
 * 1. Explicitly flagged `isEntranceHub` lot
 * 2. Most street-front entry-eligible lot (`entry_courtyard` or `brew_hall`, maximizing south edge y+height;
 *    ties favor `entry_courtyard` over `brew_hall`)
 * 3. First placed lot fallback
 */
export function selectEntranceHubLot(lots: readonly PlacedLot[]): PlacedLot | null {
  if (lots.length === 0) return null;
  const flagged = lots.find((l) => l.isEntranceHub);
  if (flagged) return flagged;

  let best: PlacedLot | null = null;
  let bestSouth = -Infinity;
  for (let i = 0; i < lots.length; i++) {
    const lot = lots[i];
    if (!isEntryEligibleArchetype(lot.archetypeId)) continue;
    const rect = getLotRect(lot);
    const southEdge = rect.y + rect.height;
    if (
      best === null ||
      southEdge > bestSouth ||
      (southEdge === bestSouth &&
        lot.archetypeId === 'entry_courtyard' &&
        best.archetypeId !== 'entry_courtyard')
    ) {
      best = lot;
      bestSouth = southEdge;
    }
  }
  return best ?? lots[0];
}

/**
 * Total grid footprint including the 0.5-tile perimeter wall enclosure on all 4 sides:
 * - 8x8 room -> exact 9x9 grid footprint [x - 0.5, x + 8.5) x [y - 0.5, y + 8.5)
 * - 2x4 connector -> exact 3x5 (or 5x3) grid footprint, never shortening its 4-tile length
 */
export function getLotFootprintRect(lot: PlacedLot): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const interior = getLotRect(lot);
  return {
    x: interior.x - WALL_ENCLOSURE_MARGIN,
    y: interior.y - WALL_ENCLOSURE_MARGIN,
    width: interior.width + LOT_FOOTPRINT_WALL_PADDING,
    height: interior.height + LOT_FOOTPRINT_WALL_PADDING,
  };
}

/**
 * Two lots overlap if their wall-enclosed footprints intersect.
 * Flush adjacency occurs when two lots are separated by the exact 1-tile shared wall band
 * (stride 9 for 8x8 rooms, or +1 beyond interior span for any lot/connector).
 */
export function doLotsOverlap(a: PlacedLot, b: PlacedLot): boolean {
  const hasFreeformA = Boolean(a.paintedTiles && a.paintedTiles.length > 0);
  const hasFreeformB = Boolean(b.paintedTiles && b.paintedTiles.length > 0);
  if (hasFreeformA || hasFreeformB) {
    const tilesA = getLotInteriorTiles(a);
    const tilesB = getLotInteriorTiles(b);
    const setA = new Set<string>();
    for (let i = 0; i < tilesA.length; i++) {
      setA.add(tileKey(tilesA[i].x, tilesA[i].y));
    }
    for (let i = 0; i < tilesB.length; i++) {
      if (setA.has(tileKey(tilesB[i].x, tilesB[i].y))) return true;
    }
    return false;
  }
  const ra = getLotRect(a);
  const rb = getLotRect(b);
  return (
    ra.x < rb.x + rb.width + LOT_FOOTPRINT_WALL_PADDING &&
    ra.x + ra.width + LOT_FOOTPRINT_WALL_PADDING > rb.x &&
    ra.y < rb.y + rb.height + LOT_FOOTPRINT_WALL_PADDING &&
    ra.y + ra.height + LOT_FOOTPRINT_WALL_PADDING > rb.y
  );
}

export function hasCollision(
  candidate: PlacedLot,
  existingLots: PlacedLot[],
  ignoreLotId?: string
): boolean {
  for (const other of existingLots) {
    if (ignoreLotId && other.id === ignoreLotId) continue;
    if (doLotsOverlap(candidate, other)) return true;
  }
  return false;
}

interface RawDiffSeamCell {
  orientation: EdgeOrientation;
  x: number;
  y: number;
  lotA: PlacedLot;
  lotB: PlacedLot;
  isDirectBoundary?: boolean;
}

/**
 * Pure deterministic solver enforcing strict integer-tile & 8x8/9x9 invariants:
 * 1. Every lot keeps 100% of its whole-integer interior floor tiles unsplit (`role: 'interior'`).
 * 2. Flush adjacent lots sit at stride `interiorSpan + 1`, sharing a dedicated whole 1-tile seam band:
 *    - Same archetype adjacent -> seam tiles dissolve into whole walkable `merged_seam` floor tiles
 *      (`boundaryClass: 'DISSOLVE_SEAM'`), including 4-way interior corners of 2x2 same-type merges.
 *    - Different archetypes or room+connector adjacent -> groups contiguous seam runs; carves a centered
 *      2-tile `archway_threshold` walkable passage (where run length >= 2) and assigns remaining seam cells
 *      to non-walkable 1x1 `wallCells` (`SHARED_DIVIDER`) so walls never consume interior floor tiles
 *      and 2x4 connectors keep their exact 4-tile length.
 * 3. Outer perimeter walls (`EXTERIOR_PERIMETER`, 0.5-tile thick) wrap strictly outside the solid footprint
 *    `S = tiles ∪ wallCells`, yielding an exact 9x9 total footprint for every 8x8 room.
 */
export function solveWorldGeometry(lots: PlacedLot[]): SolvedWorldGeometry {
  const tiles = new Map<string, TileCell>();
  const wallCells = new Map<string, WallCell>();
  const overlaps = new Set<string>();
  const overlapTileSet = new Set<string>();
  const overlapTiles: GridCoord[] = [];

  const normalizedLots = lots.map((lot) => ({
    ...lot,
    x: Math.round(lot.x),
    y: Math.round(lot.y),
  }));

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const updateBounds = (tx: number, ty: number) => {
    minX = Math.min(minX, tx);
    minY = Math.min(minY, ty);
    maxX = Math.max(maxX, tx + 1);
    maxY = Math.max(maxY, ty + 1);
  };

  // 1. Detect pairwise footprint overlaps (including 1-tile wall-margin invasions)
  for (let i = 0; i < normalizedLots.length; i++) {
    const a = normalizedLots[i];
    const ra = getLotRect(a);
    for (let j = i + 1; j < normalizedLots.length; j++) {
      const b = normalizedLots[j];
      if (!doLotsOverlap(a, b)) continue;
      overlaps.add(a.id);
      overlaps.add(b.id);
      const rb = getLotRect(b);

      // Highlight integer tiles of lot B invading lot A's wall-enclosed footprint
      const ox0 = Math.max(rb.x, ra.x - 1);
      const ox1 = Math.min(rb.x + rb.width, ra.x + ra.width + 1);
      const oy0 = Math.max(rb.y, ra.y - 1);
      const oy1 = Math.min(rb.y + rb.height, ra.y + ra.height + 1);
      for (let ty = oy0; ty < oy1; ty++) {
        for (let tx = ox0; tx < ox1; tx++) {
          const k = tileKey(tx, ty);
          if (!overlapTileSet.has(k)) {
            overlapTileSet.add(k);
            overlapTiles.push({ x: tx, y: ty });
          }
        }
      }
    }
  }

  // 2. Rasterize every lot's unsplit whole-integer interior floor tiles (supports freeform paintedTiles)
  const lotTileKeys = new Map<string, Set<string>>();
  const tileOwner = new Map<string, { lot: PlacedLot; style?: ConnectorStyle }>();
  for (const lot of normalizedLots) {
    const cStyle = resolveConnectorStyle(lot.archetypeId, lot.connectorStyle);
    const interiorTiles = getLotInteriorTiles(lot);
    const ownSet = new Set<string>();
    lotTileKeys.set(lot.id, ownSet);
    for (const t of interiorTiles) {
      const tx = t.x;
      const ty = t.y;
      updateBounds(tx, ty);
      const key = tileKey(tx, ty);
      ownSet.add(key);
      if (!tiles.has(key)) {
        tiles.set(key, {
          key,
          x: tx,
          y: ty,
          lotId: lot.id,
          archetypeId: lot.archetypeId,
          connectorStyle: cStyle,
          isEntranceTile: false,
          role: 'interior',
        });
        tileOwner.set(key, { lot, style: cStyle });
      }
    }
  }

  const edgeMap = new Map<string, SolvedWallEdge>();
  const diffSeamCells: RawDiffSeamCell[] = [];
  const seenDiffCellKeys = new Set<string>();

  // 3. Resolve flush lot pairs across the dedicated 1-tile shared wall band OR
  //    direct edge-to-edge boundaries for compact freeform painted room layouts.
  const hasAnyFreeform = normalizedLots.some((l) => l.paintedTiles && l.paintedTiles.length > 0);
  let isDirectBoundaryLayout = false;
  if (hasAnyFreeform) {
    const seenMergedSeamKeys = new Set<string>();
    const registerFreeformSeam = (
      orientation: EdgeOrientation,
      sx: number,
      sy: number,
      lotA: PlacedLot,
      styleA: ConnectorStyle | undefined,
      lotB: PlacedLot,
      styleB: ConnectorStyle | undefined,
      isDirectBoundary: boolean
    ) => {
      const sk = edgeKey(orientation, sx, sy);
      if (!isDirectBoundary && tiles.has(tileKey(sx, sy))) return;
      if (isDirectBoundary) {
        isDirectBoundaryLayout = true;
      }
      if (shouldDissolveSeam(lotA.archetypeId, styleA, lotB.archetypeId, styleB)) {
        if (seenMergedSeamKeys.has(sk)) return;
        seenMergedSeamKeys.add(sk);
        if (!isDirectBoundary) {
          updateBounds(sx, sy);
          tiles.set(tileKey(sx, sy), {
            key: tileKey(sx, sy),
            x: sx,
            y: sy,
            lotId: lotA.id,
            archetypeId: lotA.archetypeId,
            connectorStyle: styleA,
            isEntranceTile: false,
            role: 'merged_seam',
          });
        }
        edgeMap.set(sk, {
          id: sk,
          orientation,
          x: sx,
          y: sy,
          kind: 'merged',
          boundaryClass: 'DISSOLVE_SEAM',
          lotAId: lotA.id,
          archetypeA: lotA.archetypeId,
          connectorStyleA: styleA,
          lotBId: lotB.id,
          archetypeB: lotB.archetypeId,
          connectorStyleB: styleB,
          outwardDir: null,
          isEntranceDoor: false,
          archPart: null,
          segmentIndex: 0,
          segmentLength: 1,
          isDirectBoundary: isDirectBoundary || undefined,
        });
      } else if (!seenDiffCellKeys.has(sk)) {
        seenDiffCellKeys.add(sk);
        diffSeamCells.push({ orientation, x: sx, y: sy, lotA, lotB, isDirectBoundary });
      }
    };

    for (const [key, ownerA] of tileOwner.entries()) {
      const [xs, ys] = key.split(',');
      const x = Number(xs);
      const y = Number(ys);

      const eastDirect = tileOwner.get(tileKey(x + 1, y));
      if (eastDirect && eastDirect.lot.id !== ownerA.lot.id) {
        registerFreeformSeam(
          'V',
          x + 1,
          y,
          ownerA.lot,
          ownerA.style,
          eastDirect.lot,
          eastDirect.style,
          true
        );
      } else if (!eastDirect) {
        const eastNeighbor = tileOwner.get(tileKey(x + 2, y));
        if (eastNeighbor && eastNeighbor.lot.id !== ownerA.lot.id) {
          registerFreeformSeam(
            'V',
            x + 1,
            y,
            ownerA.lot,
            ownerA.style,
            eastNeighbor.lot,
            eastNeighbor.style,
            false
          );
        }
      }

      const southDirect = tileOwner.get(tileKey(x, y + 1));
      if (southDirect && southDirect.lot.id !== ownerA.lot.id) {
        registerFreeformSeam(
          'H',
          x,
          y + 1,
          ownerA.lot,
          ownerA.style,
          southDirect.lot,
          southDirect.style,
          true
        );
      } else if (!southDirect) {
        const southNeighbor = tileOwner.get(tileKey(x, y + 2));
        if (southNeighbor && southNeighbor.lot.id !== ownerA.lot.id) {
          registerFreeformSeam(
            'H',
            x,
            y + 1,
            ownerA.lot,
            ownerA.style,
            southNeighbor.lot,
            southNeighbor.style,
            false
          );
        }
      }
    }
  } else {
    for (let i = 0; i < normalizedLots.length; i++) {
      const a = normalizedLots[i];
      const ra = getLotRect(a);
      for (let j = i + 1; j < normalizedLots.length; j++) {
        const b = normalizedLots[j];
        const rb = getLotRect(b);

      // Vertical seam column (one lot directly West of the other across 1-tile band)
      if (ra.x + ra.width + 1 === rb.x || rb.x + rb.width + 1 === ra.x) {
        const westLot = ra.x + ra.width + 1 === rb.x ? a : b;
        const eastLot = westLot === a ? b : a;
        const rWest = getLotRect(westLot);
        const rEast = getLotRect(eastLot);
        const seamX = rWest.x + rWest.width;
        const sy0 = Math.max(rWest.y, rEast.y);
        const sy1 = Math.min(rWest.y + rWest.height, rEast.y + rEast.height);

        if (sy1 > sy0) {
          const wStyle = resolveConnectorStyle(westLot.archetypeId, westLot.connectorStyle);
          const eStyle = resolveConnectorStyle(eastLot.archetypeId, eastLot.connectorStyle);
          if (shouldDissolveSeam(westLot.archetypeId, wStyle, eastLot.archetypeId, eStyle)) {
            for (let y = sy0; y < sy1; y++) {
              const tk = tileKey(seamX, y);
              if (!tiles.has(tk)) {
                updateBounds(seamX, y);
                tiles.set(tk, {
                  key: tk,
                  x: seamX,
                  y,
                  lotId: westLot.id,
                  archetypeId: westLot.archetypeId,
                  connectorStyle: wStyle,
                  isEntranceTile: false,
                  role: 'merged_seam',
                });
              }
              const ek = edgeKey('V', seamX, y);
              edgeMap.set(ek, {
                id: ek,
                orientation: 'V',
                x: seamX,
                y,
                kind: 'merged',
                boundaryClass: 'DISSOLVE_SEAM',
                lotAId: westLot.id,
                archetypeA: westLot.archetypeId,
                connectorStyleA: wStyle,
                lotBId: eastLot.id,
                archetypeB: eastLot.archetypeId,
                connectorStyleB: eStyle,
                outwardDir: null,
                isEntranceDoor: false,
                archPart: null,
                segmentIndex: y - sy0,
                segmentLength: sy1 - sy0,
              });
            }
          } else {
            for (let y = sy0; y < sy1; y++) {
              const dk = edgeKey('V', seamX, y);
              if (!seenDiffCellKeys.has(dk)) {
                seenDiffCellKeys.add(dk);
                diffSeamCells.push({
                  orientation: 'V',
                  x: seamX,
                  y,
                  lotA: westLot,
                  lotB: eastLot,
                });
              }
            }
          }
        }
      }

      // Horizontal seam row (one lot directly North of the other across 1-tile band)
      if (ra.y + ra.height + 1 === rb.y || rb.y + rb.height + 1 === ra.y) {
        const northLot = ra.y + ra.height + 1 === rb.y ? a : b;
        const southLot = northLot === a ? b : a;
        const rNorth = getLotRect(northLot);
        const rSouth = getLotRect(southLot);
        const seamY = rNorth.y + rNorth.height;
        const sx0 = Math.max(rNorth.x, rSouth.x);
        const sx1 = Math.min(rNorth.x + rNorth.width, rSouth.x + rSouth.width);

        if (sx1 > sx0) {
          const nStyle = resolveConnectorStyle(northLot.archetypeId, northLot.connectorStyle);
          const sStyle = resolveConnectorStyle(southLot.archetypeId, southLot.connectorStyle);
          if (shouldDissolveSeam(northLot.archetypeId, nStyle, southLot.archetypeId, sStyle)) {
            for (let x = sx0; x < sx1; x++) {
              const tk = tileKey(x, seamY);
              if (!tiles.has(tk)) {
                updateBounds(x, seamY);
                tiles.set(tk, {
                  key: tk,
                  x,
                  y: seamY,
                  lotId: northLot.id,
                  archetypeId: northLot.archetypeId,
                  connectorStyle: nStyle,
                  isEntranceTile: false,
                  role: 'merged_seam',
                });
              }
              const ek = edgeKey('H', x, seamY);
              edgeMap.set(ek, {
                id: ek,
                orientation: 'H',
                x,
                y: seamY,
                kind: 'merged',
                boundaryClass: 'DISSOLVE_SEAM',
                lotAId: northLot.id,
                archetypeA: northLot.archetypeId,
                connectorStyleA: nStyle,
                lotBId: southLot.id,
                archetypeB: southLot.archetypeId,
                connectorStyleB: sStyle,
                outwardDir: null,
                isEntranceDoor: false,
                archPart: null,
                segmentIndex: x - sx0,
                segmentLength: sx1 - sx0,
              });
            }
          } else {
            for (let x = sx0; x < sx1; x++) {
              const dk = edgeKey('H', x, seamY);
              if (!seenDiffCellKeys.has(dk)) {
                seenDiffCellKeys.add(dk);
                diffSeamCells.push({
                  orientation: 'H',
                  x,
                  y: seamY,
                  lotA: northLot,
                  lotB: southLot,
                });
              }
            }
          }
        }
      }
    }
  }
  }

  // 4. Group different-archetype shared seams into maximal contiguous runs & carve centered 2-tile archways
  const pairGroups = new Map<string, RawDiffSeamCell[]>();
  for (const raw of diffSeamCells) {
    const [id1, id2] =
      raw.lotA.id < raw.lotB.id ? [raw.lotA.id, raw.lotB.id] : [raw.lotB.id, raw.lotA.id];
    const lineCoord = raw.orientation === 'H' ? raw.y : raw.x;
    const groupKey = `${raw.orientation}:${lineCoord}:${id1}|${id2}:${raw.isDirectBoundary ? 1 : 0}`;
    const list = pairGroups.get(groupKey);
    if (list) list.push(raw);
    else pairGroups.set(groupKey, [raw]);
  }

  for (const group of pairGroups.values()) {
    group.sort((a, b) => (a.orientation === 'H' ? a.x - b.x : a.y - b.y));

    const runs: RawDiffSeamCell[][] = [];
    let currentRun: RawDiffSeamCell[] = [];
    for (const item of group) {
      if (currentRun.length === 0) {
        currentRun.push(item);
      } else {
        const prev = currentRun[currentRun.length - 1];
        const prevCoord = prev.orientation === 'H' ? prev.x : prev.y;
        const currCoord = item.orientation === 'H' ? item.x : item.y;
        if (currCoord === prevCoord + 1) {
          currentRun.push(item);
        } else {
          runs.push(currentRun);
          currentRun = [item];
        }
      }
    }
    if (currentRun.length > 0) runs.push(currentRun);

    for (const run of runs) {
      const len = run.length;
      const firstRaw = run[0];
      const isDirect = Boolean(firstRaw?.isDirectBoundary);
      const pairArchs = new Set([firstRaw?.lotA.archetypeId, firstRaw?.lotB.archetypeId]);
      // On direct-boundary freeform layouts, align Brew Hall <-> Entry Patio (len 3) with the East-aligned
      // entry steps corridor (indices 1..2) and shift Brew Hall <-> Glasshouse (len 5) clear of counter row y=3.
      let archStart = len >= 2 ? Math.floor((len - 2) / 2) : -1;
      if (isDirect && len === 3 && pairArchs.has('brew_hall') && pairArchs.has('entry_courtyard')) {
        archStart = 1;
      } else if (isDirect && len === 5 && pairArchs.has('brew_hall') && pairArchs.has('glasshouse')) {
        archStart = 2;
      }

      for (let i = 0; i < len; i++) {
        const raw = run[i];
        const isArch0 = archStart >= 0 && i === archStart;
        const isArch1 = archStart >= 0 && i === archStart + 1;
        const kind = isArch0 || isArch1 ? 'archway' : 'divider';
        const tk = tileKey(raw.x, raw.y);

        const styleA = resolveConnectorStyle(raw.lotA.archetypeId, raw.lotA.connectorStyle);
        const styleB = resolveConnectorStyle(raw.lotB.archetypeId, raw.lotB.connectorStyle);
        if (!raw.isDirectBoundary) {
          updateBounds(raw.x, raw.y);
          if (kind === 'archway') {
            if (!tiles.has(tk)) {
              tiles.set(tk, {
                key: tk,
                x: raw.x,
                y: raw.y,
                lotId: raw.lotA.id,
                archetypeId: raw.lotA.archetypeId,
                connectorStyle: styleA,
                isEntranceTile: false,
                role: 'archway_threshold',
              });
            }
          } else if (!tiles.has(tk) && !wallCells.has(tk)) {
            wallCells.set(tk, {
              key: tk,
              x: raw.x,
              y: raw.y,
              orientation: raw.orientation,
              lotAId: raw.lotA.id,
              archetypeA: raw.lotA.archetypeId,
              connectorStyleA: styleA,
              lotBId: raw.lotB.id,
              archetypeB: raw.lotB.archetypeId,
              connectorStyleB: styleB,
            });
          }
        }

        const ek = edgeKey(raw.orientation, raw.x, raw.y);
        edgeMap.set(ek, {
          id: ek,
          orientation: raw.orientation,
          x: raw.x,
          y: raw.y,
          kind,
          boundaryClass: 'SHARED_DIVIDER',
          lotAId: raw.lotA.id,
          archetypeA: raw.lotA.archetypeId,
          connectorStyleA: styleA,
          lotBId: raw.lotB.id,
          archetypeB: raw.lotB.archetypeId,
          connectorStyleB: styleB,
          outwardDir: null,
          isEntranceDoor: false,
          archPart: isArch0 ? 0 : isArch1 ? 1 : null,
          segmentIndex: i,
          segmentLength: len,
          isDirectBoundary: raw.isDirectBoundary || undefined,
        });
      }
    }
  }

  // 5. Resolve 4-way interior junction cells (2x2 same-type merges -> walkable floor;
  //    mixed 2x2 or T-junctions -> solid 1x1 'X' WallCell)
  const isSolid = (x: number, y: number): boolean => {
    const k = tileKey(x, y);
    return tiles.has(k) || wallCells.has(k);
  };

  const candidateJunctions = new Map<string, GridCoord>();
  const collectNeighbors = (x: number, y: number) => {
    const deltas = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of deltas) {
      const nx = x + dx;
      const ny = y + dy;
      const nk = tileKey(nx, ny);
      if (!isSolid(nx, ny) && !candidateJunctions.has(nk)) {
        candidateJunctions.set(nk, { x: nx, y: ny });
      }
    }
  };

  for (const wc of wallCells.values()) {
    collectNeighbors(wc.x, wc.y);
  }
  for (const tc of tiles.values()) {
    if (tc.role !== 'interior') {
      collectNeighbors(tc.x, tc.y);
    }
  }

  for (const { x, y } of candidateJunctions.values()) {
    const k = tileKey(x, y);
    if (isSolid(x, y)) continue;
    if (
      !isSolid(x - 1, y) ||
      !isSolid(x + 1, y) ||
      !isSolid(x, y - 1) ||
      !isSolid(x, y + 1)
    ) {
      continue;
    }

    const tW = tiles.get(tileKey(x - 1, y));
    const tE = tiles.get(tileKey(x + 1, y));
    const tN = tiles.get(tileKey(x, y - 1));
    const tS = tiles.get(tileKey(x, y + 1));

    if (
      tW &&
      tE &&
      tN &&
      tS &&
      shouldDissolveSeam(tW.archetypeId, tW.connectorStyle, tE.archetypeId, tE.connectorStyle) &&
      shouldDissolveSeam(tW.archetypeId, tW.connectorStyle, tN.archetypeId, tN.connectorStyle) &&
      shouldDissolveSeam(tW.archetypeId, tW.connectorStyle, tS.archetypeId, tS.connectorStyle)
    ) {
      updateBounds(x, y);
      tiles.set(k, {
        key: k,
        x,
        y,
        lotId: tW.lotId,
        archetypeId: tW.archetypeId,
        connectorStyle: tW.connectorStyle,
        isEntranceTile: false,
        role: 'merged_seam',
      });
    } else {
      const wRef =
        wallCells.get(tileKey(x - 1, y)) ??
        wallCells.get(tileKey(x + 1, y)) ??
        wallCells.get(tileKey(x, y - 1)) ??
        wallCells.get(tileKey(x, y + 1));
      const tRef = tW ?? tE ?? tN ?? tS;
      updateBounds(x, y);
      wallCells.set(k, {
        key: k,
        x,
        y,
        orientation: 'X',
        lotAId: wRef?.lotAId ?? tRef?.lotId ?? null,
        archetypeA: wRef?.archetypeA ?? tRef?.archetypeId ?? null,
        connectorStyleA: wRef?.connectorStyleA ?? tRef?.connectorStyle,
        lotBId: wRef?.lotBId ?? null,
        archetypeB: wRef?.archetypeB ?? null,
        connectorStyleB: wRef?.connectorStyleB,
      });
    }
  }

  const bounds: WorldBounds =
    normalizedLots.length === 0 || !Number.isFinite(minX)
      ? { minX: 0, minY: 0, maxX: 16, maxY: 16, centerX: 8, centerY: 8 }
      : {
          minX,
          minY,
          maxX,
          maxY,
          centerX: (minX + maxX) * 0.5,
          centerY: (minY + maxY) * 0.5,
        };

  // 6. Emit EXTERIOR_PERIMETER outer edges strictly outside the solid footprint S = tiles ∪ wallCells
  const getSolidMeta = (
    x: number,
    y: number
  ): {
    lotId: string | null;
    archetypeId: LotArchetypeId | null;
    connectorStyle?: ConnectorStyle;
    isInterior: boolean;
  } | null => {
    const k = tileKey(x, y);
    const tc = tiles.get(k);
    if (tc) {
      return {
        lotId: tc.lotId,
        archetypeId: tc.archetypeId,
        connectorStyle: tc.connectorStyle,
        isInterior: tc.role === 'interior',
      };
    }
    const wc = wallCells.get(k);
    if (wc) {
      return {
        lotId: wc.lotAId ?? wc.lotBId,
        archetypeId: wc.archetypeA ?? wc.archetypeB,
        connectorStyle: wc.connectorStyleA ?? wc.connectorStyleB,
        isInterior: false,
      };
    }
    return null;
  };

  const registerOuterEdge = (
    orientation: EdgeOrientation,
    ex: number,
    ey: number,
    outwardDir: CardinalDir,
    lotAId: string | null,
    archetypeA: LotArchetypeId | null,
    connectorStyleA: ConnectorStyle | undefined,
    lotBId: string | null,
    archetypeB: LotArchetypeId | null,
    connectorStyleB: ConnectorStyle | undefined
  ) => {
    const k = edgeKey(orientation, ex, ey);
    if (edgeMap.has(k)) return;
    edgeMap.set(k, {
      id: k,
      orientation,
      x: ex,
      y: ey,
      kind: 'outer',
      boundaryClass: 'EXTERIOR_PERIMETER',
      lotAId,
      archetypeA,
      connectorStyleA,
      lotBId,
      archetypeB,
      connectorStyleB,
      outwardDir,
      isEntranceDoor: false,
      archPart: null,
      segmentIndex: 0,
      segmentLength: 1,
    });
  };

  const scanSolidCell = (x: number, y: number) => {
    const meta = getSolidMeta(x, y);
    if (!meta) return;

    // North outer face H(x, y)
    if (!isSolid(x, y - 1)) {
      registerOuterEdge('H', x, y, 'N', null, null, undefined, meta.lotId, meta.archetypeId, meta.connectorStyle);
    }
    // South outer face H(x, y + 1)
    if (!isSolid(x, y + 1)) {
      registerOuterEdge('H', x, y + 1, 'S', meta.lotId, meta.archetypeId, meta.connectorStyle, null, null, undefined);
    }
    // West outer face V(x, y)
    if (!isSolid(x - 1, y)) {
      registerOuterEdge('V', x, y, 'W', null, null, undefined, meta.lotId, meta.archetypeId, meta.connectorStyle);
    }
    // East outer face V(x + 1, y)
    if (!isSolid(x + 1, y)) {
      registerOuterEdge('V', x + 1, y, 'E', meta.lotId, meta.archetypeId, meta.connectorStyle, null, null, undefined);
    }
  };

  for (const tc of tiles.values()) {
    scanSolidCell(tc.x, tc.y);
  }
  for (const wc of wallCells.values()) {
    scanSolidCell(wc.x, wc.y);
  }

  // 7. Mark entrance tile & 2-tile front doorway centered on the entrance hub's sidewalk-facing wall
  const hubLot = selectEntranceHubLot(normalizedLots);

  let entranceTile: GridCoord | null = null;
  if (hubLot) {
    const rect = getLotRect(hubLot);
    const centerTileX = rect.x + Math.floor(rect.width / 2);
    const centerTileY = rect.y + Math.floor(rect.height / 2);
    entranceTile = { x: centerTileX, y: centerTileY };
    const centerCell = tiles.get(tileKey(centerTileX, centerTileY));
    if (centerCell) {
      centerCell.isEntranceTile = true;
    }

    // Only consider outer edges directly adjacent to the entrance hub's interior floor tiles
    const hubOuterEdges = Array.from(edgeMap.values()).filter((e) => {
      if (e.kind !== 'outer') return false;
      if (e.lotAId !== hubLot.id && e.lotBId !== hubLot.id) return false;
      const innerX = e.orientation === 'V' && e.outwardDir === 'E' ? e.x - 1 : e.x;
      const innerY = e.orientation === 'H' && e.outwardDir === 'S' ? e.y - 1 : e.y;
      const cell = tiles.get(tileKey(innerX, innerY));
      return cell !== undefined && cell.lotId === hubLot.id && cell.role === 'interior';
    });

    // Both Entry Patio and Brew Hall face the South front sidewalk by default so arrival steps meet the sidewalk cleanly
    const baseDirs: CardinalDir[] =
      hubLot.isEntranceHub || isEntryEligibleArchetype(hubLot.archetypeId)
        ? ['S', 'W', 'N', 'E']
        : ['N', 'E', 'S', 'W'];
    const rotIdx = ((hubLot.rotation % 4) + 4) % 4;
    const preferredDirs: CardinalDir[] = [
      baseDirs[rotIdx],
      baseDirs[(rotIdx + 3) % 4],
      baseDirs[(rotIdx + 2) % 4],
      baseDirs[(rotIdx + 1) % 4],
    ];

    const hubOuterRuns: SolvedWallEdge[][] = [];
    for (const dir of preferredDirs) {
      const dirEdges = hubOuterEdges
        .filter((e) => e.outwardDir === dir)
        .sort((a, b) => (a.orientation === 'H' ? a.x - b.x : a.y - b.y));
      if (dirEdges.length < 2) continue;

      const contiguousRuns: SolvedWallEdge[][] = [];
      let currRun: SolvedWallEdge[] = [];
      for (const edge of dirEdges) {
        if (currRun.length === 0) {
          currRun.push(edge);
        } else {
          const prev = currRun[currRun.length - 1];
          const prevCoord = prev.orientation === 'H' ? prev.x : prev.y;
          const currCoord = edge.orientation === 'H' ? edge.x : edge.y;
          if (currCoord === prevCoord + 1) {
            currRun.push(edge);
          } else {
            contiguousRuns.push(currRun);
            currRun = [edge];
          }
        }
      }
      if (currRun.length > 0) contiguousRuns.push(currRun);

      const validRuns = contiguousRuns
        .filter((run) => run.length >= 2)
        .sort((a, b) => b.length - a.length);
      if (validRuns.length > 0) {
        hubOuterRuns.push(validRuns[0]);
        break;
      }
    }

    let exitTile: GridCoord | null = null;
    const sidewalkExitTiles: GridCoord[] = [];
    const exteriorWalkTiles: GridCoord[] = [];
    const exteriorWalkKeys = new Set<string>();
    const entranceDoorInnerKeys = new Set<string>();

    if (hubOuterRuns.length > 0) {
      const run = hubOuterRuns[0];
      const start =
        isDirectBoundaryLayout && run.length === 3
          ? 1
          : Math.floor((run.length - 2) / 2);
      const d0 = run[start];
      const d1 = run[start + 1];
      d0.isEntranceDoor = true;
      d0.archPart = 0;
      d1.isEntranceDoor = true;
      d1.archPart = 1;

      // Derive exterior sidewalk walkway + dual sidewalk-end spawn/despawn tiles from doorway orientation
      const outDir = d0.outwardDir ?? 'S';
      const outDx = outDir === 'E' ? 1 : outDir === 'W' ? -1 : 0;
      const outDy = outDir === 'S' ? 1 : outDir === 'N' ? -1 : 0;
      // Lateral curb walk vector along the sidewalk (Eastbound for South-facing street)
      const curbDx = outDir === 'S' ? 1 : outDir === 'N' ? -1 : 0;
      const curbDy = outDir === 'E' ? 1 : outDir === 'W' ? -1 : 0;

      const addExteriorTile = (tx: number, ty: number) => {
        const k = tileKey(tx, ty);
        if (tiles.has(k) || wallCells.has(k) || exteriorWalkKeys.has(k)) return;
        exteriorWalkKeys.add(k);
        exteriorWalkTiles.push({ x: tx, y: ty });
      };

      // Inner doorway threshold tiles immediately inside the 2-tile entrance arch
      const doorPairs = [d0, d1];
      for (const de of doorPairs) {
        const innerX = de.orientation === 'V' && outDir === 'E' ? de.x - 1 : de.x;
        const innerY = de.orientation === 'H' && outDir === 'S' ? de.y - 1 : de.y;
        entranceDoorInnerKeys.add(tileKey(innerX, innerY));

        // Step 1 (doorstep on sidewalk edge) and Step 2 (outer curb sidewalk lane)
        addExteriorTile(innerX + outDx, innerY + outDy);
        addExteriorTile(innerX + outDx * 2, innerY + outDy * 2);
      }

      // Extend full-length sidewalk walk lane so patrons spawn & despawn at either end
      const anchorEdge = d1;
      const anchorInnerX = anchorEdge.orientation === 'V' && outDir === 'E' ? anchorEdge.x - 1 : anchorEdge.x;
      const anchorInnerY = anchorEdge.orientation === 'H' && outDir === 'S' ? anchorEdge.y - 1 : anchorEdge.y;
      const laneX = anchorInnerX + outDx * 2;
      const laneY = anchorInnerY + outDy * 2;

      if (outDir === 'S') {
        const minLaneX = Math.min(-5, laneX - 6);
        const maxLaneX = Math.max(52, laneX + 6);
        for (let tx = minLaneX; tx <= maxLaneX; tx++) {
          addExteriorTile(tx, laneY);
        }
        const westEnd: GridCoord = { x: minLaneX, y: laneY };
        const eastEnd: GridCoord = { x: maxLaneX, y: laneY };
        sidewalkExitTiles.push(westEnd, eastEnd);
        exitTile = westEnd;
      } else {
        const SIDEWALK_END_STEPS = 4;
        for (let step = -SIDEWALK_END_STEPS; step <= SIDEWALK_END_STEPS; step++) {
          if (step === 0) continue;
          addExteriorTile(laneX + curbDx * step, laneY + curbDy * step);
        }
        const startEnd: GridCoord = {
          x: laneX - curbDx * SIDEWALK_END_STEPS,
          y: laneY - curbDy * SIDEWALK_END_STEPS,
        };
        const farEnd: GridCoord = {
          x: laneX + curbDx * SIDEWALK_END_STEPS,
          y: laneY + curbDy * SIDEWALK_END_STEPS,
        };
        sidewalkExitTiles.push(startEnd, farEnd);
        exitTile = farEnd;
      }
    }

    return {
      lots: normalizedLots,
      tiles,
      wallCells,
      edges: Array.from(edgeMap.values()),
      edgeMap,
      entranceTile,
      exitTile,
      sidewalkExitTiles,
      exteriorWalkTiles,
      exteriorWalkKeys,
      entranceDoorInnerKeys,
      bounds,
      overlaps,
      overlapTiles,
      isDirectBoundaryLayout: isDirectBoundaryLayout || undefined,
    };
  }

  return {
    lots: normalizedLots,
    tiles,
    wallCells,
    edges: Array.from(edgeMap.values()),
    edgeMap,
    entranceTile,
    exitTile: null,
    sidewalkExitTiles: [],
    exteriorWalkTiles: [],
    exteriorWalkKeys: new Set<string>(),
    entranceDoorInnerKeys: new Set<string>(),
    bounds,
    overlaps,
    overlapTiles,
    isDirectBoundaryLayout: isDirectBoundaryLayout || undefined,
  };
}

/**
 * Checks whether movement from tile (x1, y1) to orthogonally adjacent tile (x2, y2)
 * is passable across the unified integer tile grid (open interior, dissolved merged seam,
 * 2-tile archway threshold, or the exterior sidewalk bridge through the Entry Courtyard doorway).
 * Divider wall cells are absent from `geometry.tiles` and impassable.
 */
export function canStepBetweenTiles(
  geometry: SolvedWorldGeometry,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  if (
    !Number.isFinite(x1) ||
    !Number.isFinite(y1) ||
    !Number.isFinite(x2) ||
    !Number.isFinite(y2)
  ) {
    return false;
  }
  const ix1 = Math.floor(x1);
  const iy1 = Math.floor(y1);
  const ix2 = Math.floor(x2);
  const iy2 = Math.floor(y2);
  const dx = ix2 - ix1;
  const dy = iy2 - iy1;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;

  const k1 = tileKey(ix1, iy1);
  const k2 = tileKey(ix2, iy2);

  const ext1 = geometry.exteriorWalkKeys.has(k1);
  const ext2 = geometry.exteriorWalkKeys.has(k2);

  // Exterior sidewalk-to-sidewalk step
  if (ext1 && ext2) return true;

  // Crossing between Entry Courtyard front doorway inner threshold and exterior sidewalk doorstep
  if (ext1 && geometry.entranceDoorInnerKeys.has(k2)) return true;
  if (ext2 && geometry.entranceDoorInnerKeys.has(k1)) return true;
  if (ext1 || ext2) return false;

  const { minX, minY, maxX, maxY } = geometry.bounds;
  if (
    ix1 < minX ||
    ix1 >= maxX ||
    iy1 < minY ||
    iy1 >= maxY ||
    ix2 < minX ||
    ix2 >= maxX ||
    iy2 < minY ||
    iy2 >= maxY
  ) {
    return false;
  }

  const cell1 = geometry.tiles.get(k1);
  const cell2 = geometry.tiles.get(k2);
  if (!cell1 || !cell2) return false;

  // Crossing directly between two distinct lots' interior tiles is only permitted across an open
  // direct-boundary archway or dissolved seam (prevents walking through walls or invalid overlaps).
  if (cell1.role === 'interior' && cell2.role === 'interior' && cell1.lotId !== cell2.lotId) {
    const sharedKey =
      dx !== 0
        ? edgeKey('V', Math.max(ix1, ix2), iy1)
        : edgeKey('H', ix1, Math.max(iy1, iy2));
    const edge = geometry.edgeMap.get(sharedKey);
    return Boolean(edge && edge.isDirectBoundary && (edge.kind === 'archway' || edge.kind === 'merged'));
  }

  return true;
}

export function getEdgePrimaryArchetype(edge: SolvedWallEdge): LotArchetypeId {
  return edge.archetypeA ?? edge.archetypeB ?? 'entry_courtyard';
}

// ---------------------------------------------------------------------------
// Renovation Mode Magnetic Grid & Edge Snapping + Clean Live Seam Previews
// ---------------------------------------------------------------------------

export interface MagneticSnapGuide {
  orientation: EdgeOrientation;
  /** World-space line segment for rendering subtle magnetic grid alignment ticks */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface MagneticSnapResult {
  x: number;
  y: number;
  snappedX: boolean;
  snappedY: boolean;
  guides: MagneticSnapGuide[];
}

export const MAGNETIC_SNAP_THRESHOLD = 0.65;

/**
 * Snaps a candidate ghost lot origin to whole integer coordinates with magnetic attraction
 * to flush wall-enclosed abutments (stride interior + 1) and flush/centered lot edges.
 */
export function computeMagneticGhostSnap(
  rawX: number,
  rawY: number,
  width: number,
  height: number,
  existingLots: PlacedLot[],
  ignoreLotId?: string,
  threshold: number = MAGNETIC_SNAP_THRESHOLD
): MagneticSnapResult {
  let bestX = Math.round(rawX);
  let bestDistX = threshold + 1e-6;
  let snappedX = false;
  let snapXLine: { coord: number; otherMinY: number; otherMaxY: number } | null = null;

  let bestY = Math.round(rawY);
  let bestDistY = threshold + 1e-6;
  let snappedY = false;
  let snapYLine: { coord: number; otherMinX: number; otherMaxX: number } | null = null;

  for (const other of existingLots) {
    if (ignoreLotId && other.id === ignoreLotId) continue;
    const r = getLotRect(other);

    // X magnetic candidates (whole integer interior origins):
    // East flush abutment (shared 1-tile seam at r.x + r.width), West flush abutment,
    // flush West edge, flush East edge, and centered alignment.
    const xCandidates: Array<{ x: number; guideX: number }> = [
      { x: r.x + r.width + 1, guideX: r.x + r.width + 0.5 },
      { x: r.x - width - 1, guideX: r.x - 0.5 },
      { x: r.x, guideX: r.x - 0.5 },
      { x: r.x + r.width - width, guideX: r.x + r.width + 0.5 },
    ];
    if ((r.width - width) % 2 === 0) {
      const centeredX = r.x + (r.width - width) / 2;
      xCandidates.push({ x: centeredX, guideX: r.x + r.width * 0.5 });
    }

    const yProximity = Math.max(0, r.y - (rawY + height), rawY - (r.y + r.height));
    if (yProximity <= 11) {
      for (const cand of xCandidates) {
        const d = Math.abs(rawX - cand.x);
        if (d <= threshold && d < bestDistX) {
          bestDistX = d;
          bestX = Math.round(cand.x);
          snappedX = true;
          snapXLine = {
            coord: cand.guideX,
            otherMinY: r.y - WALL_ENCLOSURE_MARGIN,
            otherMaxY: r.y + r.height + WALL_ENCLOSURE_MARGIN,
          };
        }
      }
    }

    // Y magnetic candidates (whole integer interior origins)
    const yCandidates: Array<{ y: number; guideY: number }> = [
      { y: r.y + r.height + 1, guideY: r.y + r.height + 0.5 },
      { y: r.y - height - 1, guideY: r.y - 0.5 },
      { y: r.y, guideY: r.y - 0.5 },
      { y: r.y + r.height - height, guideY: r.y + r.height + 0.5 },
    ];
    if ((r.height - height) % 2 === 0) {
      const centeredY = r.y + (r.height - height) / 2;
      yCandidates.push({ y: centeredY, guideY: r.y + r.height * 0.5 });
    }

    const xProximity = Math.max(0, r.x - (rawX + width), rawX - (r.x + r.width));
    if (xProximity <= 11) {
      for (const cand of yCandidates) {
        const d = Math.abs(rawY - cand.y);
        if (d <= threshold && d < bestDistY) {
          bestDistY = d;
          bestY = Math.round(cand.y);
          snappedY = true;
          snapYLine = {
            coord: cand.guideY,
            otherMinX: r.x - WALL_ENCLOSURE_MARGIN,
            otherMaxX: r.x + r.width + WALL_ENCLOSURE_MARGIN,
          };
        }
      }
    }
  }

  const guides: MagneticSnapGuide[] = [];
  if (snapXLine) {
    guides.push({
      orientation: 'V',
      x1: snapXLine.coord,
      y1: Math.min(bestY - WALL_ENCLOSURE_MARGIN, snapXLine.otherMinY) - 0.5,
      x2: snapXLine.coord,
      y2: Math.max(bestY + height + WALL_ENCLOSURE_MARGIN, snapXLine.otherMaxY) + 0.5,
    });
  }
  if (snapYLine) {
    guides.push({
      orientation: 'H',
      x1: Math.min(bestX - WALL_ENCLOSURE_MARGIN, snapYLine.otherMinX) - 0.5,
      y1: snapYLine.coord,
      x2: Math.max(bestX + width + WALL_ENCLOSURE_MARGIN, snapYLine.otherMaxX) + 0.5,
      y2: snapYLine.coord,
    });
  }

  return { x: bestX, y: bestY, snappedX, snappedY, guides };
}

export type GhostSeamKind = 'merge_seam' | 'archway_link' | 'blocked_edge';

export interface GhostSeamPreview {
  orientation: EdgeOrientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Whole-integer coordinate of the 1-tile shared seam column/row */
  seamCellCoord: number;
  /** First tile index along the seam where the 2-tile archway opens (-1 if none) */
  archStart: number;
  overlapLength: number;
  kind: GhostSeamKind;
  aligned: boolean;
  label: string;
}

/**
 * Evaluates all shared 1-tile boundary seams between a candidate ghost lot and existing lots,
 * returning live preview metadata (`Merge Seam`, `Archway Link`, or `Blocked Edge`)
 * plus exact whole-integer overlap tiles when colliding.
 */
export function evaluateGhostSeams(
  candidate: PlacedLot,
  existingLots: PlacedLot[],
  ignoreLotId?: string
): { seams: GhostSeamPreview[]; overlapTiles: GridCoord[] } {
  const cRect = getLotRect(candidate);
  const seams: GhostSeamPreview[] = [];
  const overlapSet = new Set<string>();
  const overlapTiles: GridCoord[] = [];

  for (const other of existingLots) {
    if (ignoreLotId && other.id === ignoreLotId) continue;
    const oRect = getLotRect(other);

    if (doLotsOverlap(candidate, other)) {
      const ox0 = Math.max(cRect.x, oRect.x - 1);
      const ox1 = Math.min(cRect.x + cRect.width, oRect.x + oRect.width + 1);
      const oy0 = Math.max(cRect.y, oRect.y - 1);
      const oy1 = Math.min(cRect.y + cRect.height, oRect.y + oRect.height + 1);
      for (let ty = oy0; ty < oy1; ty++) {
        for (let tx = ox0; tx < ox1; tx++) {
          const k = tileKey(tx, ty);
          if (!overlapSet.has(k)) {
            overlapSet.add(k);
            overlapTiles.push({ x: tx, y: ty });
          }
        }
      }
      continue;
    }

    const sameArchetype = shouldDissolveSeam(
      candidate.archetypeId,
      resolveConnectorStyle(candidate.archetypeId, candidate.connectorStyle),
      other.archetypeId,
      resolveConnectorStyle(other.archetypeId, other.connectorStyle)
    );

    // Shared Vertical 1-tile seam (candidate East + 1 == other West OR other East + 1 == candidate West)
    if (cRect.x + cRect.width + 1 === oRect.x || oRect.x + oRect.width + 1 === cRect.x) {
      const seamCellX =
        cRect.x + cRect.width + 1 === oRect.x ? cRect.x + cRect.width : oRect.x + oRect.width;
      const seamCenterX = seamCellX + 0.5;
      const sy0 = Math.max(cRect.y, oRect.y);
      const sy1 = Math.min(cRect.y + cRect.height, oRect.y + oRect.height);
      const overlapLength = sy1 - sy0;
      if (overlapLength >= 1) {
        const kind: GhostSeamKind = sameArchetype
          ? 'merge_seam'
          : overlapLength >= 2
            ? 'archway_link'
            : 'blocked_edge';
        const archStart =
          kind === 'archway_link' ? sy0 + Math.floor((overlapLength - 2) / 2) : -1;
        seams.push({
          orientation: 'V',
          x1: seamCenterX,
          y1: sy0,
          x2: seamCenterX,
          y2: sy1,
          seamCellCoord: seamCellX,
          archStart,
          overlapLength,
          kind,
          aligned: kind !== 'blocked_edge',
          label:
            kind === 'merge_seam'
              ? 'Seamless Merge'
              : kind === 'archway_link'
                ? 'Archway Link'
                : 'Blocked Edge',
        });
      }
    }

    // Shared Horizontal 1-tile seam (candidate South + 1 == other North OR other South + 1 == candidate North)
    if (cRect.y + cRect.height + 1 === oRect.y || oRect.y + oRect.height + 1 === cRect.y) {
      const seamCellY =
        cRect.y + cRect.height + 1 === oRect.y ? cRect.y + cRect.height : oRect.y + oRect.height;
      const seamCenterY = seamCellY + 0.5;
      const sx0 = Math.max(cRect.x, oRect.x);
      const sx1 = Math.min(cRect.x + cRect.width, oRect.x + oRect.width);
      const overlapLength = sx1 - sx0;
      if (overlapLength >= 1) {
        const kind: GhostSeamKind = sameArchetype
          ? 'merge_seam'
          : overlapLength >= 2
            ? 'archway_link'
            : 'blocked_edge';
        const archStart =
          kind === 'archway_link' ? sx0 + Math.floor((overlapLength - 2) / 2) : -1;
        seams.push({
          orientation: 'H',
          x1: sx0,
          y1: seamCenterY,
          x2: sx1,
          y2: seamCenterY,
          seamCellCoord: seamCellY,
          archStart,
          overlapLength,
          kind,
          aligned: kind !== 'blocked_edge',
          label:
            kind === 'merge_seam'
              ? 'Seamless Merge'
              : kind === 'archway_link'
                ? 'Archway Link'
                : 'Blocked Edge',
        });
      }
    }
  }

  return { seams, overlapTiles };
}
