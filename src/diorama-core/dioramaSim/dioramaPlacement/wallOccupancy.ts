/**
 * Hearth & Roast — 0.5T × 0.5T Wall Sub-Grid Occupancy Engine (Pure Simulation)
 *
 * Keyed by canonical tile edge `{ x, y, axis: 'N' | 'W', side: 'A' | 'B' }` so
 * wall-mounted props survive freeform room merges/splits whenever their physical
 * wall edge survives.
 *
 * Reserves Row 0 (`BASEBOARD`), Row 7 (`WALL_PLATE`), arched windows, archways,
 * and architectural brass sconces inside the exact same 8-row occupancy buffer
 * used by player-placed `WALL_CELL` décor, and checks downward `overhangDownCells`
 * clearance for hanging foliage.
 */

import { DECOR_PROP_CATALOG } from './decorPropCatalog';
import {
  CanonicalWallEdge,
  CanonicalWallSegmentDescriptor,
  DecorPropId,
  PlacedDecorProp,
  WALL_SUBGRID_COLS_PER_TILE,
  WALL_SUBGRID_ROWS,
  WallBandId,
  WallGridCellStatus,
  WallSubGridAnchor,
  canonicalEdgeKey,
  stepWallSubCell,
} from './propTypes';

export interface WallCellOccupancyRecord {
  status: WallGridCellStatus;
  occupantInstanceId?: string;
}

export class WallOccupancyGrid {
  private readonly edges = new Map<string, CanonicalWallSegmentDescriptor>();
  private readonly cells = new Map<string, WallCellOccupancyRecord[]>();

  constructor(segments: readonly CanonicalWallSegmentDescriptor[]) {
    for (const seg of segments) {
      this.registerEdge(seg);
    }
  }

  private createBlankEdgeBuffer(): WallCellOccupancyRecord[] {
    const buf: WallCellOccupancyRecord[] = new Array(
      WALL_SUBGRID_COLS_PER_TILE * WALL_SUBGRID_ROWS
    );
    for (let i = 0; i < buf.length; i++) {
      buf[i] = { status: 'empty' };
    }
    // Permanently reserve Row 0 (BASEBOARD) and Row 7 (WALL_PLATE)
    for (let u = 0; u < WALL_SUBGRID_COLS_PER_TILE; u++) {
      buf[this.cellIdx(u as 0 | 1, WallBandId.BASEBOARD)] = { status: 'reserved_baseboard' };
      buf[this.cellIdx(u as 0 | 1, WallBandId.WALL_PLATE)] = { status: 'reserved_wall_plate' };
    }
    return buf;
  }

  private cellIdx(u: 0 | 1, v: number): number {
    return v * WALL_SUBGRID_COLS_PER_TILE + u;
  }

  private registerEdge(seg: CanonicalWallSegmentDescriptor): void {
    const key = canonicalEdgeKey(seg.edge);
    this.edges.set(key, seg);
    const buf = this.createBlankEdgeBuffer();

    for (const op of seg.openings) {
      const status: WallGridCellStatus =
        op.kind === 'window'
          ? 'reserved_window'
          : op.kind === 'archway'
            ? 'reserved_archway'
            : op.kind === 'sconce'
              ? 'reserved_sconce'
              : op.kind === 'baseboard'
                ? 'reserved_baseboard'
                : 'reserved_wall_plate';
      for (let dv = 0; dv < op.vSpan; dv++) {
        const v = op.vStart + dv;
        if (v < 0 || v >= WALL_SUBGRID_ROWS) continue;
        for (let du = 0; du < op.uSpan; du++) {
          const u = op.uStart + du;
          if (u < 0 || u >= WALL_SUBGRID_COLS_PER_TILE) continue;
          buf[this.cellIdx(u as 0 | 1, v)] = { status };
        }
      }
    }

    this.cells.set(key, buf);
  }

  hasMountableEdge(edge: CanonicalWallEdge): boolean {
    const seg = this.edges.get(canonicalEdgeKey(edge));
    return Boolean(seg && seg.supportsWallProps);
  }

  getEdgeDescriptor(edge: CanonicalWallEdge): CanonicalWallSegmentDescriptor | undefined {
    return this.edges.get(canonicalEdgeKey(edge));
  }

  getAllEdges(): CanonicalWallSegmentDescriptor[] {
    return [...this.edges.values()];
  }

  getCell(edge: CanonicalWallEdge, u: 0 | 1, v: number): WallCellOccupancyRecord | null {
    if (v < 0 || v >= WALL_SUBGRID_ROWS) return null;
    const buf = this.cells.get(canonicalEdgeKey(edge));
    if (!buf) return null;
    return buf[this.cellIdx(u, v)] ?? null;
  }

  /**
   * Checks whether a `WALL_CELL` prop can be mounted at `anchor`.
   * Evaluates:
   * 1. Wall existence & mountability across every horizontal 0.5T cell spanned
   * 2. `allowedWallBands` vertical band enforcement
   * 3. Architectural reservations (baseboard, wall-plate, windows, archways, sconces)
   * 4. Existing wall props (excluding `ignoreInstanceId` when moving)
   * 5. Soft downward `overhangDownCells` clearance below hanging foliage
   */
  canPlaceWallProp(
    catalogId: DecorPropId,
    anchor: WallSubGridAnchor,
    ignoreInstanceId?: string
  ): {
    valid: boolean;
    reason?:
      | 'NO_WALL_SURFACE'
      | 'WALL_BAND_DISALLOWED'
      | 'WALL_CELL_OCCUPIED'
      | 'WALL_OVERHANG_BLOCKED';
    tooltip: string;
    wallCells: Array<{ edge: CanonicalWallEdge; u: 0 | 1; v: number; blocked: boolean }>;
    overhangCells: Array<{ edge: CanonicalWallEdge; u: 0 | 1; v: number; blocked: boolean }>;
  } {
    const entry = DECOR_PROP_CATALOG[catalogId];
    const cols = entry.wallSizeCells?.cols ?? 1;
    const rows = entry.wallSizeCells?.rows ?? 1;
    const overhangRows = entry.overhangDownCells ?? 0;

    const wallCells: Array<{ edge: CanonicalWallEdge; u: 0 | 1; v: number; blocked: boolean }> = [];
    const overhangCells: Array<{ edge: CanonicalWallEdge; u: 0 | 1; v: number; blocked: boolean }> = [];

    let hasMissingWall = false;
    let hasDisallowedBand = false;
    let hasOccupiedCell = false;
    let occupiedReasonDetail = 'Wall space occupied';

    // 1. Validate primary occupied cells
    for (let dv = 0; dv < rows; dv++) {
      for (let du = 0; du < cols; du++) {
        const sub = stepWallSubCell(anchor, du, dv);
        const seg = this.edges.get(canonicalEdgeKey(sub.edge));
        let blocked = false;

        if (!seg || !seg.supportsWallProps || sub.v < 0 || sub.v >= WALL_SUBGRID_ROWS) {
          blocked = true;
          hasMissingWall = true;
        } else {
          if (
            entry.allowedWallBands &&
            entry.allowedWallBands.length > 0 &&
            !entry.allowedWallBands.includes(sub.v as WallBandId)
          ) {
            blocked = true;
            hasDisallowedBand = true;
          }

          const cell = this.getCell(sub.edge, sub.u, sub.v);
          if (!cell) {
            blocked = true;
            hasMissingWall = true;
          } else if (
            cell.status !== 'empty' &&
            cell.status !== 'overhang_soft' &&
            !(cell.status === 'occupied_prop' && cell.occupantInstanceId === ignoreInstanceId)
          ) {
            blocked = true;
            hasOccupiedCell = true;
            if (cell.status === 'reserved_wall_plate') {
              occupiedReasonDetail = 'Reserved for timber wall-plate (Row 7)';
            } else if (cell.status === 'reserved_baseboard') {
              occupiedReasonDetail = 'Reserved for terracotta baseboard (Row 0)';
            } else if (cell.status === 'reserved_window') {
              occupiedReasonDetail = 'Blocked by arched window';
            } else if (cell.status === 'reserved_archway') {
              occupiedReasonDetail = 'Blocked by archway opening';
            } else if (cell.status === 'reserved_sconce') {
              occupiedReasonDetail = 'Blocked by brass wall sconce';
            } else {
              occupiedReasonDetail = 'Blocked by another wall prop';
            }
          }
        }

        wallCells.push({ edge: sub.edge, u: sub.u, v: sub.v, blocked });
      }
    }

    // 2. Validate downward soft overhang clearance (hanging ferns, trailing pothos)
    let hasBlockedOverhang = false;
    for (let oh = 1; oh <= overhangRows; oh++) {
      for (let du = 0; du < cols; du++) {
        const sub = stepWallSubCell(anchor, du, -oh);
        const cell = this.getCell(sub.edge, sub.u, sub.v);
        let blocked = false;
        if (!cell) {
          blocked = true;
          hasBlockedOverhang = true;
        } else if (
          cell.status === 'reserved_window' ||
          cell.status === 'reserved_archway' ||
          cell.status === 'reserved_sconce' ||
          (cell.status === 'occupied_prop' && cell.occupantInstanceId !== ignoreInstanceId)
        ) {
          blocked = true;
          hasBlockedOverhang = true;
        }
        overhangCells.push({ edge: sub.edge, u: sub.u, v: sub.v, blocked });
      }
    }

    if (hasMissingWall) {
      return {
        valid: false,
        reason: 'NO_WALL_SURFACE',
        tooltip: 'Needs a solid plaster wall surface',
        wallCells,
        overhangCells,
      };
    }
    if (hasOccupiedCell) {
      return {
        valid: false,
        reason: 'WALL_CELL_OCCUPIED',
        tooltip: occupiedReasonDetail,
        wallCells,
        overhangCells,
      };
    }
    if (hasDisallowedBand) {
      return {
        valid: false,
        reason: 'WALL_BAND_DISALLOWED',
        tooltip: `${entry.shortLabel} cannot mount at this wall height`,
        wallCells,
        overhangCells,
      };
    }
    if (hasBlockedOverhang) {
      return {
        valid: false,
        reason: 'WALL_OVERHANG_BLOCKED',
        tooltip: 'Trailing foliage overhang is blocked below',
        wallCells,
        overhangCells,
      };
    }

    return {
      valid: true,
      tooltip: `Place ${entry.shortLabel} on wall (0.5T grid)`,
      wallCells,
      overhangCells,
    };
  }

  /** Commit a validated `WALL_CELL` prop into this occupancy buffer */
  occupyWallProp(prop: PlacedDecorProp): boolean {
    if (prop.mountDomain !== 'WALL_CELL' || !prop.wallAnchor) return false;
    const check = this.canPlaceWallProp(prop.catalogId, prop.wallAnchor, prop.instanceId);
    if (!check.valid) return false;

    for (const c of check.wallCells) {
      const buf = this.cells.get(canonicalEdgeKey(c.edge));
      if (!buf) continue;
      buf[this.cellIdx(c.u, c.v)] = {
        status: 'occupied_prop',
        occupantInstanceId: prop.instanceId,
      };
    }

    for (const oh of check.overhangCells) {
      const buf = this.cells.get(canonicalEdgeKey(oh.edge));
      if (!buf) continue;
      const idx = this.cellIdx(oh.u, oh.v);
      if (buf[idx]?.status === 'empty') {
        buf[idx] = {
          status: 'overhang_soft',
          occupantInstanceId: prop.instanceId,
        };
      }
    }

    return true;
  }
}

/**
 * Convenience builder: constructs a `WallOccupancyGrid` from architectural wall
 * descriptors and populates all currently placed `WALL_CELL` décor props.
 */
export function buildWallOccupancyGrid(
  segments: readonly CanonicalWallSegmentDescriptor[],
  placedDecorProps: readonly PlacedDecorProp[]
): WallOccupancyGrid {
  const grid = new WallOccupancyGrid(segments);
  for (const prop of placedDecorProps) {
    if (prop.mountDomain === 'WALL_CELL' && prop.wallAnchor) {
      grid.occupyWallProp(prop);
    }
  }
  return grid;
}
