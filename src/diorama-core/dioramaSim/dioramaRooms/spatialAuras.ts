import { getLotRect, tileKey } from '../../dioramaSpatial/gridSolver';
import { GridCoord, SolvedWorldGeometry } from '../../dioramaSpatial/types';
import { SmartProp, SmartSimState } from '../dioramaSimTypes';

export const SINK_NOISE_RADIUS = 2;
export const SINK_NOISE_PENALTY = 12;
export const WINDOW_SUNLIT_RADIUS = 2;
export const SUNLIT_CLEAN_SEAT_BONUS = 12;

export interface SeatAuraEvaluation {
  isSunlit: boolean;
  isClean: boolean;
  hasSinkNoise: boolean;
  noiseSources: number;
  comfortDelta: number;
  secondOrderBonus: number;
}

function edgeBlocksSound(
  geometry: SolvedWorldGeometry,
  orientation: 'H' | 'V',
  x: number,
  y: number
): boolean {
  const edge = geometry.edgeMap.get(`${orientation}:${x},${y}`);
  if (!edge) return false;
  return edge.kind === 'outer' || edge.kind === 'divider';
}

/**
 * Checks whether an orthogonal or short diagonal segment between two tiles (radius <= 2)
 * crosses a solid interior divider or exterior wall (`edge.kind === 'divider' | 'outer'`).
 * Archways and dissolved seams transmit sound freely.
 */
export function isLineBlockedByWall(
  from: GridCoord,
  to: GridCoord,
  geometry: SolvedWorldGeometry
): boolean {
  if (from.x === to.x && from.y === to.y) return false;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
  let prevX = from.x;
  let prevY = from.y;

  for (let i = 1; i <= steps; i++) {
    const curX = Math.round(from.x + (dx * i) / steps);
    const curY = Math.round(from.y + (dy * i) / steps);
    if (curX === prevX && curY === prevY) continue;

    // Step along X crossing a vertical edge
    if (curX !== prevX) {
      const stepX = curX > prevX ? 1 : -1;
      for (let x = prevX; x !== curX; x += stepX) {
        const edgeX = stepX > 0 ? x + 1 : x;
        if (edgeBlocksSound(geometry, 'V', edgeX, prevY)) return true;
        if (geometry.wallCells.has(tileKey(x + stepX, prevY))) return true;
      }
    }
    // Step along Y crossing a horizontal edge
    if (curY !== prevY) {
      const stepY = curY > prevY ? 1 : -1;
      for (let y = prevY; y !== curY; y += stepY) {
        const edgeY = stepY > 0 ? y + 1 : y;
        if (edgeBlocksSound(geometry, 'H', curX, edgeY)) return true;
        if (geometry.wallCells.has(tileKey(curX, y + stepY))) return true;
      }
    }

    prevX = curX;
    prevY = curY;
  }

  return false;
}

/**
 * Returns every interior floor tile within `SINK_NOISE_RADIUS` of `sinkProp` that is
 * NOT shielded by a solid divider/exterior wall — used identically by both Utility AI
 * comfort scoring and the Props Mode / Debug zoning overlay.
 */
export function getSinkNoiseAuraTiles(
  sinkProp: SmartProp,
  geometry: SolvedWorldGeometry
): GridCoord[] {
  const out: GridCoord[] = [];
  for (let dy = -SINK_NOISE_RADIUS; dy <= SINK_NOISE_RADIUS; dy++) {
    for (let dx = -SINK_NOISE_RADIUS; dx <= SINK_NOISE_RADIUS; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (Math.hypot(dx, dy) > SINK_NOISE_RADIUS + 0.05) continue;
      const tile = { x: sinkProp.tile.x + dx, y: sinkProp.tile.y + dy };
      if (!geometry.tiles.has(tileKey(tile.x, tile.y))) continue;
      if (isLineBlockedByWall(sinkProp.tile, tile, geometry)) continue;
      out.push(tile);
    }
  }
  return out;
}

/**
 * True when `tile` lies inside a room with an exterior wall (excluding Entry doorway)
 * within `WINDOW_SUNLIT_RADIUS` tiles — matching our arched sunlit window walls.
 */
export function isTileWindowSunlit(
  tile: GridCoord,
  geometry: SolvedWorldGeometry
): boolean {
  const cell = geometry.tiles.get(tileKey(tile.x, tile.y));
  if (!cell) return false;
  const lot = geometry.lots.find((l) => l.id === cell.lotId);
  if (!lot) return false;
  const rect = getLotRect(lot);

  // Fast check: exterior room wall edges adjacent to this tile's lot within radius 2
  for (const edge of geometry.edges) {
    if (edge.kind !== 'outer' || edge.isEntranceDoor) continue;
    if (edge.lotAId !== lot.id && edge.lotBId !== lot.id) continue;

    // Exterior wall belongs to the same room; glasshouses & hearth lounges brighten generously
    const dist =
      edge.orientation === 'H'
        ? Math.hypot(tile.x + 0.5 - (edge.x + 0.5), tile.y + 0.5 - edge.y)
        : Math.hypot(tile.x + 0.5 - edge.x, tile.y + 0.5 - (edge.y + 0.5));
    const maxR =
      lot.archetypeId === 'glasshouse' ? WINDOW_SUNLIT_RADIUS + 1.5 : WINDOW_SUNLIT_RADIUS + 0.2;
    if (dist <= maxR) {
      // Ensure interior tile is truly inside the lot
      if (
        tile.x >= rect.x &&
        tile.x < rect.x + rect.width &&
        tile.y >= rect.y &&
        tile.y < rect.y + rect.height
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Counts actively washing `wash_sink` stations whose unblocked noise radius hits `tile`.
 */
export function getActiveSinkNoiseSourcesAtTile(
  tile: GridCoord,
  state: SmartSimState,
  geometry: SolvedWorldGeometry
): number {
  let count = 0;
  for (let i = 0; i < state.props.length; i++) {
    const p = state.props[i];
    if (p.archetypeId !== 'wash_sink' || !p.state.isWashingActive) continue;
    const dist = Math.hypot(tile.x - p.tile.x, tile.y - p.tile.y);
    if (dist > SINK_NOISE_RADIUS + 0.05) continue;
    if (!isLineBlockedByWall(p.tile, tile, geometry)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Evaluates full spatial aura synergy for a `lounge_seat` station (sunlit window bonus,
 * dirty mug penalty, and wall-clipped active `SINK` noise).
 */
export function evaluateSeatAura(
  seatProp: SmartProp,
  state: SmartSimState,
  geometry: SolvedWorldGeometry
): SeatAuraEvaluation {
  const isSunlit = isTileWindowSunlit(seatProp.tile, geometry);
  const isClean = seatProp.state.seatDirtyMugs <= 0;
  const noiseSources = getActiveSinkNoiseSourcesAtTile(seatProp.tile, state, geometry);
  const hasSinkNoise = noiseSources > 0;

  let comfortDelta = 0;
  if (isSunlit && isClean) comfortDelta += SUNLIT_CLEAN_SEAT_BONUS;
  if (!isClean) comfortDelta -= seatProp.state.seatDirtyMugs * 6;
  if (hasSinkNoise) comfortDelta -= SINK_NOISE_PENALTY * noiseSources;

  const secondOrderBonus = isSunlit && isClean && !hasSinkNoise ? 0.35 : isClean && !hasSinkNoise ? 0.12 : 0;

  return {
    isSunlit,
    isClean,
    hasSinkNoise,
    noiseSources,
    comfortDelta,
    secondOrderBonus,
  };
}
