import {
  ConnectorStyle,
  LotArchetypeDef,
  LotArchetypeId,
  LotPalette,
  LotRotation,
  PlacedLot,
} from '../types';

export const ROAST_PALETTE = {
  paperBg: '#F7F1E5',
  paperWarm: '#FBF1DE',
  butterCream: '#FBF1DE',
  espresso: '#3A231C',
  inkUmber: '#2B1B17',
  terracotta: '#C4512D',
  terracottaDark: '#9A3B1E',
  honeyOak: '#D9A05B',
  honeyOakLight: '#E8BC80',
  honeyOakDark: '#B37A39',
  honeyDeep: '#C68534',
  sageGlass: '#9CC1A8',
  sageFrame: '#5C7C68',
  sageDark: '#3E5A49',
  creamPlaster: '#F3E7D2',
  creamPlasterShade: '#DECDB1',
  stoneLight: '#CFC6B8',
  stoneMid: '#B5AB9B',
  stoneDark: '#8E8475',
  pineDark: '#1C2922',
  blueprintTeal: '#3F767E',
  blueprintLight: '#A8D0D4',
  amberGold: '#E2A342',
  asphaltLight: '#7E7A74',
  asphaltMid: '#66635E',
  asphaltDark: '#4E4C48',
  sidewalkLight: '#E5DCCB',
  sidewalkTile: '#D8CEBA',
  sidewalkCurb: '#B9AEA0',
} as const;

export const CONNECTOR_MIN_SPAN = 3;
export const CONNECTOR_MAX_SPAN = 16;
export const CONNECTOR_DEFAULT_SPAN = 4;

export const STARTER_MAX_ROOM_LOTS = 4;
export const STARTER_MAX_CONNECTOR_LOTS = 2;

/**
 * Each lot has an exact whole-integer interior tile count (e.g. 8x8 or 2x3..16)
 * surrounded by a 0.5-tile perimeter wall enclosure on every side (+1 tile total).
 */
export const WALL_ENCLOSURE_MARGIN = 0.5;
export const LOT_FOOTPRINT_WALL_PADDING = 1;

export const GLASS_CONNECTOR_PALETTE: LotPalette = {
  floorBase: '#DCBDA0',
  floorAlt: '#D0AE8E',
  floorLine: '#B38E6F',
  wallOuter: '#7FA38D',
  wallInner: '#B7D5C1',
  wallTop: '#567563',
  trim: '#4A6856',
  plinth: '#A39887',
  accent: '#9CC1A8',
};

export const LOT_CATALOG: Record<LotArchetypeId, LotArchetypeDef> = {
  entry_courtyard: {
    id: 'entry_courtyard',
    name: 'Entry Patio',
    shortName: 'Entry Patio',
    category: 'room',
    seamGroup: 'entry',
    roleTag: 'Arrival · Optional Patio',
    roleSummary: 'Compact 4×4 street-facing arrival patio and outdoor threshold (or anchor entrance via Brew Hall).',
    baseWidth: 4,
    baseHeight: 4,
    buildCost: 0,
    placeable: false,
    removable: false,
    defaultLocked: false,
    wallStyle: 'low_stone',
    roleMetrics: {
      queueCapacity: 10,
      prepSupply: 0,
      brewThroughput: 0,
      seatCapacity: 2,
      comfortScore: 68,
      ambianceScore: 14,
      baseDailyUpkeep: 0,
    },
    palette: {
      floorBase: '#D9D0C0',
      floorAlt: '#CFC5B4',
      floorLine: '#B0A696',
      wallOuter: '#A79D8E',
      wallInner: '#C5BCB0',
      wallTop: '#CFC6B8',
      trim: '#8A8072',
      plinth: '#9A9081',
      accent: '#7D9E7A',
    },
  },
  pantry_boh: {
    id: 'pantry_boh',
    name: 'Pantry & Prep',
    shortName: 'Pantry',
    category: 'room',
    seamGroup: 'back_of_house',
    roleTag: 'Supply · Prep Anchor',
    roleSummary: 'Back-of-house bean storage, pastry prep, and restock anchor for Brew Halls.',
    baseWidth: 7,
    baseHeight: 7,
    buildCost: 480,
    placeable: true,
    removable: true,
    wallStyle: 'plaster',
    roleMetrics: {
      queueCapacity: 0,
      prepSupply: 24,
      brewThroughput: 4,
      seatCapacity: 0,
      comfortScore: 0,
      ambianceScore: 4,
      baseDailyUpkeep: 20,
    },
    palette: {
      floorBase: '#EFE3CD',
      floorAlt: '#E2D2B7',
      floorLine: '#C6B397',
      wallOuter: '#DFCBB0',
      wallInner: '#EFE1CB',
      wallTop: '#C9B395',
      trim: '#8A6340',
      plinth: '#A39989',
      accent: '#C9851E',
    },
  },
  brew_hall: {
    id: 'brew_hall',
    name: 'Brew Hall',
    shortName: 'Brew Hall',
    category: 'room',
    seamGroup: 'production',
    roleTag: 'Active Throughput',
    roleSummary: 'Espresso bar and pour-over counter driving active drink serving throughput.',
    baseWidth: 7,
    baseHeight: 7,
    buildCost: 620,
    placeable: true,
    removable: true,
    wallStyle: 'plaster',
    roleMetrics: {
      queueCapacity: 4,
      prepSupply: 4,
      brewThroughput: 22,
      seatCapacity: 4,
      comfortScore: 72,
      ambianceScore: 10,
      baseDailyUpkeep: 35,
    },
    palette: {
      floorBase: '#E5B473',
      floorAlt: '#DAA663',
      floorLine: '#BF8A48',
      wallOuter: '#E5D3B8',
      wallInner: '#F4E8D4',
      wallTop: '#D2BC9E',
      trim: '#A66F3A',
      plinth: '#A79D8E',
      accent: '#C4512D',
    },
  },
  hearth_lounge: {
    id: 'hearth_lounge',
    name: 'Hearth Lounge',
    shortName: 'Lounge',
    category: 'room',
    seamGroup: 'guest_seating',
    roleTag: 'High-Comfort Seating',
    roleSummary: 'Warm fireside seating with slower turnover, higher guest satisfaction, and better tips.',
    baseWidth: 7,
    baseHeight: 7,
    buildCost: 680,
    placeable: true,
    removable: true,
    wallStyle: 'plaster',
    roleMetrics: {
      queueCapacity: 2,
      prepSupply: 0,
      brewThroughput: 0,
      seatCapacity: 12,
      comfortScore: 92,
      ambianceScore: 22,
      baseDailyUpkeep: 30,
    },
    palette: {
      floorBase: '#D99E59',
      floorAlt: '#CE914B',
      floorLine: '#B37836',
      wallOuter: '#E2CEB0',
      wallInner: '#F2E5CF',
      wallTop: '#CCA87E',
      trim: '#8C582B',
      plinth: '#A29788',
      accent: '#D97B38',
    },
  },
  glasshouse: {
    id: 'glasshouse',
    name: 'Glasshouse',
    shortName: 'Glasshouse',
    category: 'room',
    seamGroup: 'guest_seating',
    roleTag: 'Botanical Ambiance',
    roleSummary: 'Sunlit conservatory boosting specialty ambiance and lingering botanical seating.',
    baseWidth: 7,
    baseHeight: 7,
    buildCost: 780,
    placeable: true,
    removable: true,
    wallStyle: 'glass',
    roleMetrics: {
      queueCapacity: 2,
      prepSupply: 0,
      brewThroughput: 0,
      seatCapacity: 10,
      comfortScore: 88,
      ambianceScore: 34,
      baseDailyUpkeep: 35,
    },
    palette: {
      floorBase: '#E3C3A3',
      floorAlt: '#D7B390',
      floorLine: '#BC9572',
      wallOuter: '#84A893',
      wallInner: '#B8D6C2',
      wallTop: '#5E7E6B',
      trim: '#4D6B59',
      plinth: '#A39887',
      accent: '#6E9A7E',
    },
  },
  stone_patio: {
    id: 'stone_patio',
    name: 'Stone Patio',
    shortName: 'Patio',
    category: 'room',
    seamGroup: 'guest_seating',
    roleTag: 'Open-Air Seating',
    roleSummary: 'Breezy flagstone terrace adding flexible outdoor tables distinct from the Glasshouse.',
    baseWidth: 7,
    baseHeight: 7,
    buildCost: 540,
    placeable: true,
    removable: true,
    wallStyle: 'low_stone',
    roleMetrics: {
      queueCapacity: 4,
      prepSupply: 0,
      brewThroughput: 0,
      seatCapacity: 10,
      comfortScore: 76,
      ambianceScore: 20,
      baseDailyUpkeep: 18,
    },
    palette: {
      floorBase: '#D5CCB9',
      floorAlt: '#C9BFAC',
      floorLine: '#ABA190',
      wallOuter: '#A79D8E',
      wallInner: '#C5BCB0',
      wallTop: '#CFC6B8',
      trim: '#8A8072',
      plinth: '#9A9081',
      accent: '#7D9E7A',
    },
  },
  connector: {
    id: 'connector',
    name: 'Connector',
    shortName: 'Connector',
    category: 'connector',
    seamGroup: 'connector',
    roleTag: 'Flexible 2×(3–16) Bridge',
    roleSummary: 'Variable-length timber or glass corridor linking wings cleanly without chaotic room resizing.',
    baseWidth: 2,
    baseHeight: CONNECTOR_DEFAULT_SPAN,
    minSpan: CONNECTOR_MIN_SPAN,
    maxSpan: CONNECTOR_MAX_SPAN,
    buildCost: 152,
    placeable: true,
    removable: true,
    wallStyle: 'breezeway',
    roleMetrics: {
      queueCapacity: 1,
      prepSupply: 0,
      brewThroughput: 0,
      seatCapacity: 0,
      comfortScore: 65,
      ambianceScore: 6,
      baseDailyUpkeep: 5,
    },
    palette: {
      floorBase: '#D2A26A',
      floorAlt: '#C5935A',
      floorLine: '#A67540',
      wallOuter: '#DFCCB0',
      wallInner: '#EFE1CA',
      wallTop: '#B88958',
      trim: '#8C6239',
      plinth: '#A39887',
      accent: '#C4512D',
    },
  },
};

export const PLACEABLE_ARCHETYPES: LotArchetypeDef[] = [
  LOT_CATALOG.pantry_boh,
  LOT_CATALOG.brew_hall,
  LOT_CATALOG.hearth_lounge,
  LOT_CATALOG.glasshouse,
  LOT_CATALOG.stone_patio,
  LOT_CATALOG.connector,
];

export function clampConnectorSpan(spanLength?: number): number {
  if (typeof spanLength !== 'number' || !Number.isFinite(spanLength)) {
    return CONNECTOR_DEFAULT_SPAN;
  }
  return Math.max(CONNECTOR_MIN_SPAN, Math.min(CONNECTOR_MAX_SPAN, Math.round(spanLength)));
}

export function resolveConnectorStyle(
  archetypeId: LotArchetypeId,
  connectorStyle?: ConnectorStyle
): ConnectorStyle | undefined {
  if (archetypeId !== 'connector') return undefined;
  return connectorStyle === 'glass' ? 'glass' : 'timber';
}

export function getLotPalette(
  archetypeId: LotArchetypeId,
  connectorStyle?: ConnectorStyle
): LotPalette {
  if (archetypeId === 'connector' && connectorStyle === 'glass') {
    return GLASS_CONNECTOR_PALETTE;
  }
  return LOT_CATALOG[archetypeId].palette;
}

export function isEntryEligibleArchetype(archetypeId: LotArchetypeId): boolean {
  return archetypeId === 'entry_courtyard' || archetypeId === 'brew_hall';
}

export function isLotLocked(lot: Pick<PlacedLot, 'archetypeId' | 'locked' | 'isEntranceHub'>): boolean {
  if (typeof lot.locked === 'boolean') return lot.locked;
  if (lot.isEntranceHub) return true;
  return Boolean(LOT_CATALOG[lot.archetypeId].defaultLocked);
}

/**
 * Determines whether two touching lots dissolve their shared interior wall into open floor.
 * - Same-archetype rooms (and connectors of the same material style) dissolve cleanly.
 * - Distinct architectural archetypes (including Hearth Lounge plaster, Glasshouse conservatory
 *   with barrel vault, and outdoor Stone Patio) retain a framed dividing wall with a 2-tile archway
 *   so glasshouse bulkheads clip cleanly and outdoor/indoor thresholds stay grounded.
 */
export function shouldDissolveSeam(
  archetypeA: LotArchetypeId,
  styleA: ConnectorStyle | undefined,
  archetypeB: LotArchetypeId,
  styleB: ConnectorStyle | undefined
): boolean {
  const isPatioA = archetypeA === 'entry_courtyard' || archetypeA === 'stone_patio';
  const isPatioB = archetypeB === 'entry_courtyard' || archetypeB === 'stone_patio';
  if (isPatioA && isPatioB) return true;
  const groupA = LOT_CATALOG[archetypeA].seamGroup;
  const groupB = LOT_CATALOG[archetypeB].seamGroup;
  if (groupA !== groupB) return false;
  if (groupA === 'connector') {
    return (styleA ?? 'timber') === (styleB ?? 'timber');
  }
  return archetypeA === archetypeB;
}

/**
 * Interior tile dimensions (whole integers) for a given archetype, rotation, and optional connector span.
 * - Rooms: always 7x7 interior tiles (enclosed by 8x8 outer footprint, stride 8 → 2x2 per 16x16 parcel).
 * - Connector: 2 x spanLength (3..16) at rotation 0/2, or spanLength x 2 at rotation 1/3.
 */
export function getLotDimensions(
  archetypeId: LotArchetypeId,
  rotation: LotRotation,
  spanLength?: number
): { width: number; height: number } {
  const def = LOT_CATALOG[archetypeId];
  const baseWidth = def.baseWidth;
  const baseHeight = archetypeId === 'connector' ? clampConnectorSpan(spanLength) : def.baseHeight;
  if (rotation % 2 === 1) {
    return { width: baseHeight, height: baseWidth };
  }
  return { width: baseWidth, height: baseHeight };
}

/**
 * Total outer wall-enclosed footprint dimensions (interior + 1 tile total perimeter band).
 */
export function getLotFootprintDimensions(
  archetypeId: LotArchetypeId,
  rotation: LotRotation,
  spanLength?: number
): { width: number; height: number } {
  const interior = getLotDimensions(archetypeId, rotation, spanLength);
  return {
    width: interior.width + LOT_FOOTPRINT_WALL_PADDING,
    height: interior.height + LOT_FOOTPRINT_WALL_PADDING,
  };
}
