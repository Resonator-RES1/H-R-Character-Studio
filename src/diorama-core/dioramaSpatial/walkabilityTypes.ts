/**
 * Minimal WalkabilityGrid contract extracted from Hearth & Roast 2's navigation layer.
 * Keeps src/diorama-core/ self-contained without pulling in BFS/A* pathfinding or agents.
 */

import type { GridCoord, SolvedWorldGeometry } from './types';

export interface WalkabilityGrid {
  version: number;
  entranceTile: GridCoord | null;
  exitTile: GridCoord | null;
  sidewalkExitTiles: GridCoord[];
  walkableKeys: Set<string>;
  reachableKeys: Set<string>;
  exteriorKeys: Set<string>;
  thresholdTileKeys: Set<string>;
  /** Optional tile keys blocked by solid placed SmartProps (walkable = false) */
  blockedPropKeys?: Set<string>;
  /** Flat typed-array cell flags for zero-GC O(1) lookups */
  walkFlags?: Uint8Array;
  /** Precomputed 4-bit cardinal passability mask (eliminates per-step wall checks in BFS) */
  edgeMask?: Uint8Array;
  /** True when every walkable tile fits inside the flat 64x64 typed-array grid */
  allCellsInFastGrid?: boolean;
  /** Snapshot reference to the solved geometry used to verify edge traversals */
  geometry: SolvedWorldGeometry;
}
