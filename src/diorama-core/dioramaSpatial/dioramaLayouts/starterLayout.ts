import { LotArchetypeId, PlacedLot } from '../types';

/**
 * Exterior Street & Sidewalk World Frame (South perimeter of the 48×48 playable world).
 * - Starter corner parcel [0, 2] spans x = 0..16, y = 32..48.
 * - Front 7×7 rooms sit at y = 40..47 (outer south wall edge y = 47.5).
 * - No lot interior may extend past y = 47 (i.e. rect.y + rect.height <= 47),
 *   so outer walls/plinths never encroach into the 6-tile decorative South street skirt.
 */
export const STREET_FRAME = {
  /** Maximum permitted interior south edge (rect.y + rect.height) */
  maxBuildInteriorY: 47,
  /** World Y where front row outer plinth meets the front sidewalk */
  sidewalkStartY: 47.5,
  /** Spacious sunlit flagstone sidewalk band */
  sidewalkEndY: 50.65,
  /** Granite street curb band */
  curbEndY: 51.2,
  /** Exterior main road carriageway (ends cleanly at outerSkirt = 48 + 6 = 54) */
  roadStartY: 51.2,
  roadEndY: 54.0,
  /** Default crosswalk aligned with Entry Courtyard at front-left (x = 0..7) */
  crosswalkMinX: 2.0,
  crosswalkMaxX: 5.0,
  /** Default horizontal sweep padding beyond geometry bounds */
  extraSpanX: 16,
} as const;

/**
 * Canonical stable camera pivot at the center of the corner starter parcel [0, 2]
 * (x = 0..16, y = 32..48). All 4-angle Tier B bakes and viewport projections share
 * this exact pivot so Tier A and Tier B align with 0.0px drift across rotations.
 */
export const WORLD_CAMERA_PIVOT = {
  x: 8.0,
  y: 40.0,
} as const;

export type StarterRoomChoice = Exclude<LotArchetypeId, 'entry_courtyard' | 'connector'>;
export type StarterPatioCorner = 'sw' | 'se';

export interface StarterAreaConfig {
  /** Room in rear-west quadrant (0, 32) */
  nw: StarterRoomChoice;
  /** Room in rear-east quadrant (8, 32) */
  ne: StarterRoomChoice;
  /** Room in front quadrant opposite the Entry Patio */
  frontOther: StarterRoomChoice;
  /** Street-front corner housing the locked Entry Patio ('sw' = (0, 40), 'se' = (8, 40)) */
  patioCorner: StarterPatioCorner;
}

export interface StarterPreset {
  id: string;
  label: string;
  subtitle: string;
  config: StarterAreaConfig;
}

export const STARTER_ROOM_CHOICES: readonly StarterRoomChoice[] = [
  'brew_hall',
  'hearth_lounge',
  'pantry_boh',
  'glasshouse',
  'stone_patio',
] as const;

export const DEFAULT_STARTER_CONFIG: StarterAreaConfig = {
  nw: 'pantry_boh',
  ne: 'hearth_lounge',
  frontOther: 'brew_hall',
  patioCorner: 'sw',
};

export const STARTER_PRESETS: readonly StarterPreset[] = [
  {
    id: 'classic_corner',
    label: 'Classic Corner',
    subtitle: 'Brew Hall · Hearth Lounge · Pantry · Entry Patio',
    config: {
      nw: 'pantry_boh',
      ne: 'hearth_lounge',
      frontOther: 'brew_hall',
      patioCorner: 'sw',
    },
  },
  {
    id: 'sunlit_conservatory',
    label: 'Sunlit Conservatory',
    subtitle: 'Brew Hall · Glasshouse · Pantry · Entry Patio',
    config: {
      nw: 'pantry_boh',
      ne: 'glasshouse',
      frontOther: 'brew_hall',
      patioCorner: 'sw',
    },
  },
  {
    id: 'terrace_roast',
    label: 'Terrace Roast',
    subtitle: 'Brew Hall · Hearth Lounge · Stone Patio · Entry Patio',
    config: {
      nw: 'stone_patio',
      ne: 'hearth_lounge',
      frontOther: 'brew_hall',
      patioCorner: 'sw',
    },
  },
] as const;

/**
 * Ensures any starter config keeps at least one Brew Hall so drink service always works.
 */
export function ensureValidStarterConfig(config: StarterAreaConfig): StarterAreaConfig {
  const hasBrew =
    config.nw === 'brew_hall' ||
    config.ne === 'brew_hall' ||
    config.frontOther === 'brew_hall';
  if (hasBrew) return config;
  return { ...config, frontOther: 'brew_hall' };
}

/**
 * Builds the exact 2×2 corner starter cluster anchored inside parcel [0, 2]
 * (x: 0..16, y: 32..48) using 7×7 walkable interiors with 1-tile shared walls
 * (stride 8, seams at x = 7 and y = 39):
 *   - Rear-West  (0, 32)
 *   - Rear-East  (8, 32)
 *   - Front-West (0, 40)
 *   - Front-East (8, 40)
 */
export function createStarterLotsFromConfig(rawConfig: StarterAreaConfig): PlacedLot[] {
  const cfg = ensureValidStarterConfig(rawConfig);
  const patioX = cfg.patioCorner === 'se' ? 8 : 3;
  const frontOtherX = cfg.patioCorner === 'se' ? 0 : 8;

  return [
    {
      id: 'lot-entry-courtyard',
      archetypeId: 'entry_courtyard',
      x: patioX,
      y: 43,
      rotation: 0,
      isEntranceHub: true,
      locked: true,
    },
    {
      id: `lot-slot-nw-${cfg.nw}`,
      archetypeId: cfg.nw,
      x: 0,
      y: 32,
      rotation: 0,
    },
    {
      id: `lot-slot-ne-${cfg.ne}`,
      archetypeId: cfg.ne,
      x: 8,
      y: 32,
      rotation: 0,
    },
    {
      id: `lot-slot-front-${cfg.frontOther}`,
      archetypeId: cfg.frontOther,
      x: frontOtherX,
      y: 40,
      rotation: 0,
    },
  ];
}

/**
 * Canonical default Day 1 starter café anchored in bottom-left corner parcel [0, 2].
 * Uses a compact 4×4 Entry Patio flush against the South sidewalk and Brew Hall,
 * plus 7×7 Brew Hall, Hearth Lounge, and Pantry & Prep inside the 16×16 corner parcel.
 */
export function createStarterLots(): PlacedLot[] {
  return [
    {
      id: 'lot-entry-courtyard',
      archetypeId: 'entry_courtyard',
      x: 3,
      y: 43,
      rotation: 0,
      isEntranceHub: true,
      locked: true,
    },
    {
      id: 'lot-pantry-boh',
      archetypeId: 'pantry_boh',
      x: 0,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-hearth-lounge',
      archetypeId: 'hearth_lounge',
      x: 8,
      y: 32,
      rotation: 0,
    },
    {
      id: 'lot-brew-hall',
      archetypeId: 'brew_hall',
      x: 8,
      y: 40,
      rotation: 0,
    },
  ];
}
