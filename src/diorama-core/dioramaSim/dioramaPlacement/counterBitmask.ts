import type { GridCoord } from '../../dioramaSpatial/types';
import { isCounterConnectable } from './smartPropCatalog';
import type { CounterBitmask, SmartProp } from '../dioramaSimTypes';

/** Cardinal 4-bit neighbor flags matching the Hearth & Roast auto-connecting counter spec */
export const COUNTER_BIT_N = 1; // dy = -1
export const COUNTER_BIT_E = 2; // dx = +1
export const COUNTER_BIT_S = 4; // dy = +1
export const COUNTER_BIT_W = 8; // dx = -1

/**
 * Computes the 4-bit cardinal neighbor bitmask (`0..15`) for any counter block at `tile`,
 * inspecting adjacent placed props with `connectsCounter === true`.
 * Optionally ignores `ignorePropId` (used during live move ghost previews).
 */
export function computeCounterBitmaskAt(
  tile: GridCoord,
  props: readonly SmartProp[],
  ignorePropId?: string
): CounterBitmask {
  let mask = 0;
  for (let i = 0; i < props.length; i++) {
    const other = props[i];
    if (ignorePropId && other.id === ignorePropId) continue;
    if (!isCounterConnectable(other.archetypeId)) continue;
    const dx = other.tile.x - tile.x;
    const dy = other.tile.y - tile.y;
    if (dx === 0 && dy === -1) mask |= COUNTER_BIT_N;
    else if (dx === 1 && dy === 0) mask |= COUNTER_BIT_E;
    else if (dx === 0 && dy === 1) mask |= COUNTER_BIT_S;
    else if (dx === -1 && dy === 0) mask |= COUNTER_BIT_W;
  }
  return mask;
}

/**
 * Computes the 4-bit cardinal neighbor bitmask (`0..15`) for a placed SmartProp.
 * Non-counter props (`connectsCounter === false`) always return `0`.
 */
export function computeCounterBitmask(
  prop: SmartProp,
  props: readonly SmartProp[]
): CounterBitmask {
  if (!isCounterConnectable(prop.archetypeId)) return 0;
  return computeCounterBitmaskAt(prop.tile, props, prop.id);
}

/**
 * Computes a fast O(N) lookup map of `prop.id -> CounterBitmask` for the full prop list.
 * Recomputed deterministically whenever props are placed, moved, rotated, or removed.
 */
export function computeCounterBitmaskMap(
  props: readonly SmartProp[],
  extraVirtualCounter?: { id?: string; tile: GridCoord; ignorePropId?: string }
): Map<string, CounterBitmask> {
  const occupied = new Set<string>();
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (extraVirtualCounter?.ignorePropId && p.id === extraVirtualCounter.ignorePropId) {
      continue;
    }
    if (isCounterConnectable(p.archetypeId)) {
      occupied.add(`${p.tile.x},${p.tile.y}`);
    }
  }
  if (extraVirtualCounter) {
    occupied.add(`${extraVirtualCounter.tile.x},${extraVirtualCounter.tile.y}`);
  }

  const out = new Map<string, CounterBitmask>();
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!isCounterConnectable(p.archetypeId)) {
      out.set(p.id, 0);
      continue;
    }
    let mask = 0;
    if (occupied.has(`${p.tile.x},${p.tile.y - 1}`)) mask |= COUNTER_BIT_N;
    if (occupied.has(`${p.tile.x + 1},${p.tile.y}`)) mask |= COUNTER_BIT_E;
    if (occupied.has(`${p.tile.x},${p.tile.y + 1}`)) mask |= COUNTER_BIT_S;
    if (occupied.has(`${p.tile.x - 1},${p.tile.y}`)) mask |= COUNTER_BIT_W;
    out.set(p.id, mask);
  }
  return out;
}

/**
 * Formats a 4-bit counter mask as `[WSEN]` binary (e.g. `[0110]` for E+S corner joint).
 */
export function formatCounterBitmaskBinary(mask: CounterBitmask): string {
  return `[${(mask & 0x0f).toString(2).padStart(4, '0')}]`;
}
