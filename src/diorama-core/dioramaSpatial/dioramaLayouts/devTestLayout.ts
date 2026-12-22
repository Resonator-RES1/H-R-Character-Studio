import { createInitialParcels, ParcelState } from '../parcels';
import { PlacedLot } from '../types';

export const DEV_TEST_COINS = 25000;

/**
 * Unlocks all 9 parcels in the bounded 3×3 neighborhood grid so every room wing
 * and connector can be built, moved, and stress-tested immediately.
 */
export function createAllUnlockedParcels(): ParcelState[] {
  return createInitialParcels().map((parcel) => ({
    ...parcel,
    status: 'owned_buildable',
    purchasedDay: null,
    clearDay: null,
  }));
}

/**
 * Complex 29-lot multi-wing test campus spanning all 9 parcels [0..48, 0..47].
 * Exercises:
 * - Every room archetype: entry_courtyard (4×4), pantry_boh, brew_hall, hearth_lounge,
 *   glasshouse, stone_patio, and connector
 * - Dissolved same-archetype double rooms (Brew Hall 15×7, Hearth Lounge 15×7)
 * - Cross-archetype 2-tile framed archways along stride-8 wall seams
 * - Variable-span connectors (7-tile & 15-tile), both orientations (vertical & horizontal),
 *   and both architectural styles ('timber' and 'glass')
 * - Full multi-loop BFS topology across all 3 rows and 3 columns of parcels
 */
export function createDevTestLots(): PlacedLot[] {
  return [
    // --- Row 5: Street-front arrival & grand main wing (y = 40..46, entry y = 43..46) ---
    {
      id: 'lot-dev-pantry-sw',
      archetypeId: 'pantry_boh',
      x: 0,
      y: 40,
      rotation: 0,
    },
    {
      id: 'lot-dev-brew-sw',
      archetypeId: 'brew_hall',
      x: 8,
      y: 40,
      rotation: 0,
    },
    {
      id: 'lot-dev-entry',
      archetypeId: 'entry_courtyard',
      x: 19,
      y: 43,
      rotation: 0,
      isEntranceHub: true,
      locked: true,
    },
    // Dissolved double-wide 15×7 Grand Brew Hall (seam at x = 31)
    {
      id: 'lot-dev-brew-main',
      archetypeId: 'brew_hall',
      x: 24,
      y: 40,
      rotation: 0,
    },
    {
      id: 'lot-dev-brew-east',
      archetypeId: 'brew_hall',
      x: 32,
      y: 40,
      rotation: 0,
    },
    {
      id: 'lot-dev-patio-se',
      archetypeId: 'stone_patio',
      x: 40,
      y: 40,
      rotation: 0,
    },

    // --- Row 4: Lower parlor & garden terrace belt (y = 32..38) ---
    // Dissolved double-wide 15×7 Fireside Hearth Lounge (seam at x = 7)
    {
      id: 'lot-dev-hearth-sw',
      archetypeId: 'hearth_lounge',
      x: 0,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-dev-hearth-w2',
      archetypeId: 'hearth_lounge',
      x: 8,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-dev-patio-center',
      archetypeId: 'stone_patio',
      x: 16,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-dev-glass-mid',
      archetypeId: 'glasshouse',
      x: 24,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-dev-pantry-east',
      archetypeId: 'pantry_boh',
      x: 32,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-dev-hearth-se',
      archetypeId: 'hearth_lounge',
      x: 40,
      y: 32,
      rotation: 0,
    },

    // --- Row 3: Vertical bridge corridor belt (y = 24..30) ---
    {
      id: 'lot-dev-conn-w-timber',
      archetypeId: 'connector',
      connectorStyle: 'timber',
      spanLength: 7,
      x: 2,
      y: 24,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-c-glass',
      archetypeId: 'connector',
      connectorStyle: 'glass',
      spanLength: 7,
      x: 18,
      y: 24,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-e-timber',
      archetypeId: 'connector',
      connectorStyle: 'timber',
      spanLength: 7,
      x: 42,
      y: 24,
      rotation: 0,
    },

    // --- Row 2: Mid-campus cloister & conservatory wings (y = 16..22) ---
    {
      id: 'lot-dev-glass-w',
      archetypeId: 'glasshouse',
      x: 0,
      y: 16,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-mid-w-glass',
      archetypeId: 'connector',
      connectorStyle: 'glass',
      spanLength: 7,
      x: 8,
      y: 18,
      rotation: 1,
    },
    {
      id: 'lot-dev-brew-mid',
      archetypeId: 'brew_hall',
      x: 16,
      y: 16,
      rotation: 0,
    },
    {
      id: 'lot-dev-hearth-mid',
      archetypeId: 'hearth_lounge',
      x: 24,
      y: 16,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-mid-e-timber',
      archetypeId: 'connector',
      connectorStyle: 'timber',
      spanLength: 7,
      x: 32,
      y: 18,
      rotation: 1,
    },
    {
      id: 'lot-dev-glass-e',
      archetypeId: 'glasshouse',
      x: 40,
      y: 16,
      rotation: 0,
    },

    // --- Row 1: North skybridge connectors (y = 8..14) ---
    {
      id: 'lot-dev-conn-nw-glass',
      archetypeId: 'connector',
      connectorStyle: 'glass',
      spanLength: 7,
      x: 2,
      y: 8,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-nc-timber',
      archetypeId: 'connector',
      connectorStyle: 'timber',
      spanLength: 7,
      x: 26,
      y: 8,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-ne-glass',
      archetypeId: 'connector',
      connectorStyle: 'glass',
      spanLength: 7,
      x: 42,
      y: 8,
      rotation: 0,
    },

    // --- Row 0: North roastery ridge with 15-tile grand timber skybridge (y = 0..6) ---
    {
      id: 'lot-dev-patio-nw',
      archetypeId: 'stone_patio',
      x: 0,
      y: 0,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-n-long-timber',
      archetypeId: 'connector',
      connectorStyle: 'timber',
      spanLength: 15,
      x: 8,
      y: 2,
      rotation: 1,
    },
    {
      id: 'lot-dev-pantry-n',
      archetypeId: 'pantry_boh',
      x: 24,
      y: 0,
      rotation: 0,
    },
    {
      id: 'lot-dev-conn-n-e-glass',
      archetypeId: 'connector',
      connectorStyle: 'glass',
      spanLength: 7,
      x: 32,
      y: 2,
      rotation: 1,
    },
    {
      id: 'lot-dev-brew-ne',
      archetypeId: 'brew_hall',
      x: 40,
      y: 0,
      rotation: 0,
    },
  ];
}

/** Anchor origin (col 1, row 1) for the compact 16×16 single-parcel Dev Showcase café. */
export const DEV_SHOWCASE_ORIGIN = { x: 16, y: 16 } as const;

function buildLocalRectTiles(
  x0: number,
  y0: number,
  width: number,
  height: number,
  originX = DEV_SHOWCASE_ORIGIN.x,
  originY = DEV_SHOWCASE_ORIGIN.y
): Array<{ x: number; y: number }> {
  const tiles: Array<{ x: number; y: number }> = [];
  for (let y = y0; y < y0 + height; y++) {
    for (let x = x0; x < x0 + width; x++) {
      tiles.push({ x: originX + x, y: originY + y });
    }
  }
  return tiles;
}

/**
 * Unlocks only the center parcel (col 1, row 1 · [16..31, 16..31]) and keeps all
 * 8 surrounding parcels unowned so light leaks, seams, and stray overlays stay visible.
 */
export function createDevShowcaseParcels(): ParcelState[] {
  return createInitialParcels().map((parcel) => {
    const isCenter =
      parcel.x === DEV_SHOWCASE_ORIGIN.x && parcel.y === DEV_SHOWCASE_ORIGIN.y;
    return {
      ...parcel,
      status: isCenter ? 'owned_buildable' : 'unowned',
      purchasedDay: null,
      clearDay: null,
      isStarter: isCenter,
    };
  });
}

/**
 * Compact 16×16 single-parcel Dev Showcase layout (`DEV_SHOWCASE_CAFE`) anchored at `(16, 16)`.
 * 5 disjoint direct-boundary rooms (every room >= 2×2 thick, bbox <= 8×8):
 * - Pantry (`lot-dev-pantry`, 5×5 = 25 tiles): local x 1..5, y 1..5
 * - Brew Hall (`lot-dev-brew`, 7×6 = 42 tiles): local x 6..12, y 1..6
 * - Timber Lounge (`lot-dev-lounge`, L-shape = 33 tiles): local x 1..5, y 6..10 ∪ x 6..7, y 7..10
 * - Entry Patio (`lot-dev-entry`, 3×6 = 18 tiles): local x 8..10, y 7..12 (South steps at 9..10, 12)
 * - Glasshouse (`lot-dev-glass`, L-shape = 22 tiles): local x 13..14, y 2..9 ∪ x 11..12, y 7..9
 * Leaves the SE courtyard pocket (local x 11..14, y 10..12) and all 8 neighbor parcels unbuilt.
 */
export function createDevShowcaseLots(): PlacedLot[] {
  const ox = DEV_SHOWCASE_ORIGIN.x;
  const oy = DEV_SHOWCASE_ORIGIN.y;

  const loungeTiles = [
    ...buildLocalRectTiles(1, 6, 5, 5, ox, oy),
    ...buildLocalRectTiles(6, 7, 2, 4, ox, oy),
  ];
  const glassTiles = [
    ...buildLocalRectTiles(13, 2, 2, 8, ox, oy),
    ...buildLocalRectTiles(11, 7, 2, 3, ox, oy),
  ];

  return [
    {
      id: 'lot-dev-pantry',
      archetypeId: 'pantry_boh',
      x: ox + 1,
      y: oy + 1,
      rotation: 0,
      paintedTiles: buildLocalRectTiles(1, 1, 5, 5, ox, oy),
    },
    {
      id: 'lot-dev-brew',
      archetypeId: 'brew_hall',
      x: ox + 6,
      y: oy + 1,
      rotation: 0,
      paintedTiles: buildLocalRectTiles(6, 1, 7, 6, ox, oy),
    },
    {
      id: 'lot-dev-lounge',
      archetypeId: 'hearth_lounge',
      x: ox + 1,
      y: oy + 6,
      rotation: 0,
      paintedTiles: loungeTiles,
    },
    {
      id: 'lot-dev-entry',
      archetypeId: 'entry_courtyard',
      x: ox + 8,
      y: oy + 7,
      rotation: 0,
      isEntranceHub: true,
      locked: true,
      paintedTiles: buildLocalRectTiles(8, 7, 3, 6, ox, oy),
    },
    {
      id: 'lot-dev-glass',
      archetypeId: 'glasshouse',
      x: ox + 11,
      y: oy + 2,
      rotation: 0,
      paintedTiles: glassTiles,
    },
  ];
}

export const DEV_SHOWCASE_CAFE: readonly PlacedLot[] = createDevShowcaseLots();

/**
 * Blueprint 5 Dressed Showcase Decor Layout for `DEV_SHOWCASE_CAFE` (origin 16, 16).
 * Populates all 5 mount domains (`FLOOR_CELL`, `FLOOR_DECAL`, `WALL_CELL`, `SURFACE_SLOT`,
 * `BEAM_OR_RIB`) across Pantry, Brew Hall, Lounge, Glasshouse, and Entry Patio with
 * Pack 05A swatches, animated foliage cards, sleeping ginger cat, and warm Night lights.
 */
export function createDevShowcaseDecorProps(
  smartProps: ReadonlyArray<{ id: string; archetypeId: string; tile: { x: number; y: number } }> = []
): import('../../dioramaSim/dioramaPlacement/propTypes').PlacedDecorProp[] {
  const ox = DEV_SHOWCASE_ORIGIN.x;
  const oy = DEV_SHOWCASE_ORIGIN.y;

  const props: import('../../dioramaSim/dioramaPlacement/propTypes').PlacedDecorProp[] = [
    // ── Pantry (local x 1..5, y 1..5) ─────────────────────────────────────────
    {
      instanceId: 'dev-decor-burlap-1',
      catalogId: 'burlap_sacks',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 2,
      tileY: oy + 4,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-pantry-shelf',
      catalogId: 'floating_oak_shelf',
      mountDomain: 'WALL_CELL',
      tileX: ox + 2,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 2, y: oy + 1, axis: 'N', side: 'A' }, u: 0, v: 5 },
    },
    {
      instanceId: 'dev-decor-pantry-rail',
      catalogId: 'brass_mug_rail',
      mountDomain: 'WALL_CELL',
      tileX: ox + 1,
      tileY: oy + 2,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 1, y: oy + 2, axis: 'W', side: 'A' }, u: 0, v: 2 },
    },

    // ── Brew Hall (local x 6..12, y 1..6) ─────────────────────────────────────
    {
      instanceId: 'dev-decor-chalkboard',
      catalogId: 'menu_chalkboard',
      mountDomain: 'WALL_CELL',
      tileX: ox + 8,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 8, y: oy + 1, axis: 'N', side: 'A' }, u: 0, v: 3 },
    },
    {
      instanceId: 'dev-decor-brew-shelf',
      catalogId: 'floating_oak_shelf',
      mountDomain: 'WALL_CELL',
      tileX: ox + 10,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 10, y: oy + 1, axis: 'N', side: 'A' }, u: 0, v: 5 },
    },
    {
      instanceId: 'dev-decor-brew-rail',
      catalogId: 'brass_mug_rail',
      mountDomain: 'WALL_CELL',
      tileX: ox + 10,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 10, y: oy + 1, axis: 'N', side: 'A' }, u: 0, v: 2 },
    },
    {
      instanceId: 'dev-decor-brew-fern',
      catalogId: 'hanging_wall_fern',
      mountDomain: 'WALL_CELL',
      tileX: ox + 6,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 6, y: oy + 1, axis: 'N', side: 'A' }, u: 1, v: 6 },
    },
    {
      instanceId: 'dev-decor-brew-clock',
      catalogId: 'cafe_wall_clock',
      mountDomain: 'WALL_CELL',
      tileX: ox + 7,
      tileY: oy + 1,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 7, y: oy + 1, axis: 'N', side: 'A' }, u: 0, v: 4 },
    },
    {
      instanceId: 'dev-decor-brew-planter',
      catalogId: 'terracotta_planter',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 6,
      tileY: oy + 5,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-welcome-mat',
      catalogId: 'entry_welcome_mat',
      mountDomain: 'FLOOR_DECAL',
      tileX: ox + 9,
      tileY: oy + 6,
      rotation: 0,
    },

    // ── Timber Lounge (local x 1..5, y 6..10 ∪ x 6..7, y 7..10) ──────────────
    {
      instanceId: 'dev-decor-lounge-rug',
      catalogId: 'woven_lounge_rug',
      mountDomain: 'FLOOR_DECAL',
      tileX: ox + 2,
      tileY: oy + 7,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-ginger-cat',
      catalogId: 'sleeping_ginger_cat',
      mountDomain: 'SURFACE_SLOT',
      tileX: ox + 2,
      tileY: oy + 7,
      rotation: 0,
      surfaceAnchor: {
        parentInstanceId: 'dev-decor-lounge-rug',
        parentKind: 'decor_prop',
        slotId: 'rug_center',
      },
    },
    {
      instanceId: 'dev-decor-reading-chair',
      catalogId: 'bistro_chair_cushion',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 1,
      tileY: oy + 9,
      rotation: 90,
    },
    {
      instanceId: 'dev-decor-botanical-art',
      catalogId: 'botanical_frame_art',
      mountDomain: 'WALL_CELL',
      tileX: ox + 1,
      tileY: oy + 7,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 1, y: oy + 7, axis: 'W', side: 'A' }, u: 0, v: 3 },
    },
    {
      instanceId: 'dev-decor-lounge-pothos',
      catalogId: 'trailing_pothos',
      mountDomain: 'WALL_CELL',
      tileX: ox + 1,
      tileY: oy + 9,
      rotation: 0,
      wallAnchor: { edge: { x: ox + 1, y: oy + 9, axis: 'W', side: 'A' }, u: 0, v: 6 },
    },
    {
      instanceId: 'dev-decor-lounge-planter',
      catalogId: 'terracotta_planter',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 6,
      tileY: oy + 9,
      rotation: 0,
    },

    // ── Glasshouse Conservatory (local x 13..14, y 2..9 ∪ x 11..12, y 7..9) ──
    {
      instanceId: 'dev-decor-glass-fig',
      catalogId: 'potted_fiddle_leaf',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 14,
      tileY: oy + 2,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-glass-planter',
      catalogId: 'terracotta_planter',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 11,
      tileY: oy + 9,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-glass-basket-1',
      catalogId: 'glasshouse_hanging_basket',
      mountDomain: 'BEAM_OR_RIB',
      tileX: ox + 13,
      tileY: oy + 5,
      rotation: 0,
      beamHeightZ: 3.15,
    },
    {
      instanceId: 'dev-decor-glass-basket-2',
      catalogId: 'glasshouse_hanging_basket',
      mountDomain: 'BEAM_OR_RIB',
      tileX: ox + 12,
      tileY: oy + 8,
      rotation: 0,
      beamHeightZ: 3.1,
    },
    {
      instanceId: 'dev-decor-glass-lights-1',
      catalogId: 'glasshouse_string_lights',
      mountDomain: 'BEAM_OR_RIB',
      tileX: ox + 13,
      tileY: oy + 3,
      rotation: 90,
      beamHeightZ: 3.25,
      spanTiles: 2.6,
    },
    {
      instanceId: 'dev-decor-glass-lights-2',
      catalogId: 'glasshouse_string_lights',
      mountDomain: 'BEAM_OR_RIB',
      tileX: ox + 11,
      tileY: oy + 7,
      rotation: 0,
      beamHeightZ: 3.2,
      spanTiles: 2.1,
    },

    // ── Entry Patio & SE Courtyard Border ─────────────────────────────────────
    {
      instanceId: 'dev-decor-aframe-sign',
      catalogId: 'a_frame_sign',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 8,
      tileY: oy + 11,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-patio-planter',
      catalogId: 'terracotta_planter',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 10,
      tileY: oy + 10,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-shrub-1',
      catalogId: 'outdoor_shrub',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 11,
      tileY: oy + 11,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-shrub-2',
      catalogId: 'outdoor_shrub',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 14,
      tileY: oy + 10,
      rotation: 0,
    },
    {
      instanceId: 'dev-decor-olive-tree',
      catalogId: 'courtyard_olive_tree',
      mountDomain: 'FLOOR_CELL',
      tileX: ox + 13,
      tileY: oy + 11,
      rotation: 0,
    },
  ];

  // Attach flickering tabletop candles onto existing lounge tables
  const loungeSeats = smartProps.filter((sp) => sp.archetypeId === 'lounge_seat');
  loungeSeats.slice(0, 3).forEach((seat, idx) => {
    props.push({
      instanceId: `dev-decor-candle-${idx + 1}`,
      catalogId: 'tabletop_candle',
      mountDomain: 'SURFACE_SLOT',
      tileX: seat.tile.x,
      tileY: seat.tile.y,
      rotation: 0,
      surfaceAnchor: {
        parentInstanceId: seat.id,
        parentKind: 'smart_prop',
        slotId: 'table_center',
      },
    });
  });

  return props;
}

