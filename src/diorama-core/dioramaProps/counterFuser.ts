/**
 * Hearth & Roast — 4-Bit Auto-Connecting Counter Fuser
 *
 * Centralizes cardinal 4-bit counter fusing (`COUNTER_BIT_N/E/S/W`) and
 * outer-corner stile resolution for `propFactory.ts` so straight runs,
 * 90° L-corners, T-junctions, and 4-way islands fuse with zero seams.
 */

export {
  COUNTER_BIT_E,
  COUNTER_BIT_N,
  COUNTER_BIT_S,
  COUNTER_BIT_W,
  computeCounterBitmask,
  computeCounterBitmaskAt,
  computeCounterBitmaskMap,
  formatCounterBitmaskBinary,
} from '../dioramaSim/dioramaPlacement/counterBitmask';

export { isCounterConnectable } from '../dioramaSim/dioramaPlacement/smartPropCatalog';

import {
  COUNTER_BIT_E,
  COUNTER_BIT_N,
  COUNTER_BIT_S,
  COUNTER_BIT_W,
} from '../dioramaSim/dioramaPlacement/counterBitmask';

export interface FusedCounterFaces {
  readonly mask: number;
  readonly hasN: boolean;
  readonly hasE: boolean;
  readonly hasS: boolean;
  readonly hasW: boolean;
  readonly outerCornerNW: boolean;
  readonly outerCornerNE: boolean;
  readonly outerCornerSE: boolean;
  readonly outerCornerSW: boolean;
  readonly connectionCount: number;
}

/**
 * Decodes a 4-bit cardinal counter mask into explicit side-suppression flags
 * and outer-corner oak stile placement booleans.
 */
export function resolveFusedCounterFaces(mask: number): FusedCounterFaces {
  const hasN = (mask & COUNTER_BIT_N) !== 0;
  const hasE = (mask & COUNTER_BIT_E) !== 0;
  const hasS = (mask & COUNTER_BIT_S) !== 0;
  const hasW = (mask & COUNTER_BIT_W) !== 0;
  return {
    mask: mask & 0x0f,
    hasN,
    hasE,
    hasS,
    hasW,
    outerCornerNW: !hasN && !hasW,
    outerCornerNE: !hasN && !hasE,
    outerCornerSE: !hasS && !hasE,
    outerCornerSW: !hasS && !hasW,
    connectionCount: (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0),
  };
}
