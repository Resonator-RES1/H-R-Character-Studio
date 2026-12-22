import { LotArchetypeId } from '../dioramaSpatial/types';

/**
 * Centralized material slot IDs for the Z0–Z5 Room Composite Backbone.
 * Every structural sub-part routes its fill/stroke through MaterialStyleResolver(slotId)
 * so the upcoming watercolor/gouache procedural texture pass can swap flat fills
 * for cached CanvasPattern textures without touching geometry math.
 */
export type MaterialSlotId =
  | 'butter_cream_plaster'
  | 'plaster_cap'
  | 'oak_floorboards'
  | 'cream_checker_tile'
  | 'terracotta_pavers'
  | 'flagstone'
  | 'terracotta_brick'
  | 'cut_stone'
  | 'umber_timber'
  | 'sage_metal'
  | 'tinted_glass';

export const ALL_MATERIAL_SLOTS: readonly MaterialSlotId[] = [
  'butter_cream_plaster',
  'plaster_cap',
  'oak_floorboards',
  'cream_checker_tile',
  'terracotta_pavers',
  'flagstone',
  'terracotta_brick',
  'cut_stone',
  'umber_timber',
  'sage_metal',
  'tinted_glass',
] as const;

export type SurfaceShade = 'base' | 'alt' | 'shadow' | 'highlight';

export type MaterialSurfaceTier =
  | 'matte_plaster_stone'
  | 'satin_timber_trim'
  | 'gloss_glass_metal';

export interface MaterialResolvedStyle {
  slotId: MaterialSlotId;
  /** Physical shader/roughness tier for Roast & Glow finish (Sheet 05 of 08) */
  surfaceTier: MaterialSurfaceTier;
  /** Normalized surface roughness (0 = mirror gloss, 1 = chalky matte paper/stone) */
  roughness: number;
  /** Primary sunlit surface fill */
  fill: string;
  /** Secondary alternating surface fill (checker tiles, plank variation, brick parity) */
  fillAlt: string;
  /** Shaded / oblique face fill */
  fillShadow: string;
  /** Top bevel / specular highlight fill */
  fillHighlight: string;
  /** Primary outline ink stroke */
  stroke: string;
  /** Subtle seam / grout / grain accent stroke */
  accentLine: string;
  /** Surface opacity (1.0 for opaque, 0.25–0.35 for translucent glass) */
  alpha: number;
  /** Hook key for future procedural watercolor/gouache CanvasPattern cache */
  patternKey: string;
  /**
   * Resolves a CanvasRenderingContext2D fillStyle (either a registered procedural
   * CanvasPattern or the deterministic fallback flat pigment color).
   */
  resolveFillStyle: (
    ctx: CanvasRenderingContext2D,
    shade?: SurfaceShade
  ) => string | CanvasPattern;
}

export type MaterialPatternProvider = (
  ctx: CanvasRenderingContext2D,
  slotId: MaterialSlotId,
  shade: SurfaceShade
) => CanvasPattern | null;

let activePatternProvider: MaterialPatternProvider | null = null;

/**
 * Registers an optional procedural watercolor/gouache pattern provider for Z5 texture passes.
 * Pass null to restore flat Roast & Glow pigment fills.
 */
export function registerMaterialPatternProvider(
  provider: MaterialPatternProvider | null
): void {
  activePatternProvider = provider;
}

interface RawMaterialSpec {
  surfaceTier: MaterialSurfaceTier;
  roughness: number;
  fill: string;
  fillAlt: string;
  fillShadow: string;
  fillHighlight: string;
  stroke: string;
  accentLine: string;
  alpha: number;
}

const MATERIAL_SPECS: Record<MaterialSlotId, RawMaterialSpec> = {
  butter_cream_plaster: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.92,
    fill: '#FBF1DE',
    fillAlt: '#F6E7CA',
    fillShadow: '#EBD7B4',
    fillHighlight: '#FFF8EB',
    stroke: '#2B1B17',
    accentLine: 'rgba(146, 112, 74, 0.22)',
    alpha: 1,
  },
  plaster_cap: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.9,
    fill: '#FCF4E4',
    fillAlt: '#F7EBD3',
    fillShadow: '#E7D4B1',
    fillHighlight: 'rgba(255, 253, 248, 0.82)',
    stroke: '#2B1B17',
    accentLine: 'rgba(164, 128, 86, 0.24)',
    alpha: 1,
  },
  oak_floorboards: {
    surfaceTier: 'satin_timber_trim',
    roughness: 0.46,
    fill: '#D99E59',
    fillAlt: '#C98B48',
    fillShadow: '#B97B3A',
    fillHighlight: '#E6B373',
    stroke: '#2B1B17',
    accentLine: 'rgba(84, 52, 28, 0.34)',
    alpha: 1,
  },
  cream_checker_tile: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.78,
    fill: '#F2E7D3',
    fillAlt: '#E3D4BC',
    fillShadow: '#D4C2A7',
    fillHighlight: '#FAF3E4',
    stroke: '#2B1B17',
    accentLine: 'rgba(118, 98, 76, 0.28)',
    alpha: 1,
  },
  terracotta_pavers: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.88,
    fill: '#D4875E',
    fillAlt: '#C2744C',
    fillShadow: '#AA5E3A',
    fillHighlight: '#E39F78',
    stroke: '#2B1B17',
    accentLine: 'rgba(92, 46, 26, 0.34)',
    alpha: 1,
  },
  flagstone: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.94,
    fill: '#C8C0B2',
    fillAlt: '#B6AEA0',
    fillShadow: '#A69D8F',
    fillHighlight: '#DAD3C6',
    stroke: '#2B1B17',
    accentLine: 'rgba(92, 84, 72, 0.34)',
    alpha: 1,
  },
  terracotta_brick: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.9,
    fill: '#C4512D',
    fillAlt: '#B44726',
    fillShadow: '#9A3B1E',
    fillHighlight: '#D96A46',
    stroke: '#2B1B17',
    accentLine: 'rgba(72, 44, 34, 0.34)',
    alpha: 1,
  },
  cut_stone: {
    surfaceTier: 'matte_plaster_stone',
    roughness: 0.95,
    fill: '#B6AEA0',
    fillAlt: '#C2BAB0',
    fillShadow: '#9B9386',
    fillHighlight: '#D4CDC1',
    stroke: '#2B1B17',
    accentLine: 'rgba(66, 58, 48, 0.32)',
    alpha: 1,
  },
  umber_timber: {
    surfaceTier: 'satin_timber_trim',
    roughness: 0.48,
    fill: '#6E452A',
    fillAlt: '#54331C',
    fillShadow: '#422614',
    fillHighlight: '#8D5E3C',
    stroke: '#2B1B17',
    accentLine: 'rgba(43, 27, 23, 0.36)',
    alpha: 1,
  },
  sage_metal: {
    surfaceTier: 'gloss_glass_metal',
    roughness: 0.28,
    fill: '#3C5042',
    fillAlt: '#314437',
    fillShadow: '#233228',
    fillHighlight: '#5A7864',
    stroke: '#2B1B17',
    accentLine: 'rgba(43, 27, 23, 0.38)',
    alpha: 1,
  },
  tinted_glass: {
    surfaceTier: 'gloss_glass_metal',
    roughness: 0.08,
    fill: '#A8CFC9',
    fillAlt: '#BEDFD9',
    fillShadow: '#8EB9B2',
    fillHighlight: 'rgba(255, 254, 248, 0.68)',
    stroke: '#2B1B17',
    accentLine: 'rgba(255, 255, 255, 0.52)',
    alpha: 0.27,
  },
};

const resolvedCache = new Map<MaterialSlotId, MaterialResolvedStyle>();

/**
 * Centralized material style resolver for the Z0–Z5 Room Composite Backbone.
 */
export function MaterialStyleResolver(slotId: MaterialSlotId): MaterialResolvedStyle {
  const existing = resolvedCache.get(slotId);
  if (existing) return existing;

  const spec = MATERIAL_SPECS[slotId];
  const resolved: MaterialResolvedStyle = {
    slotId,
    surfaceTier: spec.surfaceTier,
    roughness: spec.roughness,
    fill: spec.fill,
    fillAlt: spec.fillAlt,
    fillShadow: spec.fillShadow,
    fillHighlight: spec.fillHighlight,
    stroke: spec.stroke,
    accentLine: spec.accentLine,
    alpha: spec.alpha,
    patternKey: `roast-slot:${slotId}`,
    resolveFillStyle(ctx: CanvasRenderingContext2D, shade: SurfaceShade = 'base') {
      if (activePatternProvider) {
        const pattern = activePatternProvider(ctx, slotId, shade);
        if (pattern) return pattern;
      }
      switch (shade) {
        case 'alt':
          return spec.fillAlt;
        case 'shadow':
          return spec.fillShadow;
        case 'highlight':
          return spec.fillHighlight;
        default:
          return spec.fill;
      }
    },
  };

  resolvedCache.set(slotId, resolved);
  return resolved;
}

export type PerimeterWallProfile = 'full' | 'half';
export type StructuralRoofStyle = 'beam' | 'barrel_vault' | 'none';

/**
 * Declarative slot configuration mapping every Z0–Z5 structural sub-part of a room
 * or connector archetype to a MaterialSlotId.
 */
export interface RoomCompositeSlots {
  /** Z0 Foundation plinth skirt (0.5T) */
  foundationPlinth: MaterialSlotId;
  /** Z1 Walkable floor tile surface */
  floorSurface: MaterialSlotId;
  /** Z1 Flush transition saddle centered inside 2.0T archways between different floors */
  thresholdSaddle: MaterialSlotId;
  /** Z2 Exterior lower wall skirting (0.6T) */
  exteriorDado: MaterialSlotId;
  /** Z2 Interior continuous baseboard trim (0.25T) */
  interiorBaseboard: MaterialSlotId;
  /** Z2 Main wall core material */
  wallBody: MaterialSlotId;
  /** Z2 Rounded bullnose / rail / coping wall top cap */
  wallCap: MaterialSlotId;
  /** Z3 Window casing & projecting sill */
  windowFrame: MaterialSlotId;
  /** Z3 Slender muntin / mullion bars */
  mullionGrid: MaterialSlotId;
  /** Z3 Translucent glazing */
  glassPane: MaterialSlotId;
  /** Z4 Outer perimeter posts, knee braces, header beams / vault ribs */
  structuralFrame: MaterialSlotId;
}

export interface RoomArchetypePreset {
  archetypeId: LotArchetypeId;
  perimeterProfile: PerimeterWallProfile;
  roofRibStyle: StructuralRoofStyle;
  /** Whether rear 8x8 outer walls receive arched 1.5x1.8 storybook windows */
  windowLayout: 'none' | 'single' | 'double' | 'glazed_shell';
  slots: RoomCompositeSlots;
}

export const GLASS_CONNECTOR_PRESET: RoomArchetypePreset = {
  archetypeId: 'connector',
  perimeterProfile: 'full',
  roofRibStyle: 'barrel_vault',
  windowLayout: 'glazed_shell',
  slots: {
    foundationPlinth: 'cut_stone',
    floorSurface: 'terracotta_pavers',
    thresholdSaddle: 'cut_stone',
    exteriorDado: 'terracotta_brick',
    interiorBaseboard: 'terracotta_brick',
    wallBody: 'tinted_glass',
    wallCap: 'sage_metal',
    windowFrame: 'sage_metal',
    mullionGrid: 'sage_metal',
    glassPane: 'tinted_glass',
    structuralFrame: 'sage_metal',
  },
};

export const ROOM_ARCHETYPE_PRESETS: Record<LotArchetypeId, RoomArchetypePreset> = {
  entry_courtyard: {
    archetypeId: 'entry_courtyard',
    perimeterProfile: 'half',
    roofRibStyle: 'none',
    windowLayout: 'none',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'flagstone',
      thresholdSaddle: 'cut_stone',
      exteriorDado: 'cut_stone',
      interiorBaseboard: 'cut_stone',
      wallBody: 'cut_stone',
      wallCap: 'cut_stone',
      windowFrame: 'cut_stone',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'cut_stone',
    },
  },
  pantry_boh: {
    archetypeId: 'pantry_boh',
    perimeterProfile: 'full',
    roofRibStyle: 'beam',
    windowLayout: 'single',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'cream_checker_tile',
      thresholdSaddle: 'umber_timber',
      exteriorDado: 'terracotta_brick',
      interiorBaseboard: 'terracotta_brick',
      wallBody: 'butter_cream_plaster',
      wallCap: 'plaster_cap',
      windowFrame: 'umber_timber',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'umber_timber',
    },
  },
  brew_hall: {
    archetypeId: 'brew_hall',
    perimeterProfile: 'full',
    roofRibStyle: 'beam',
    windowLayout: 'double',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'oak_floorboards',
      thresholdSaddle: 'umber_timber',
      exteriorDado: 'terracotta_brick',
      interiorBaseboard: 'terracotta_brick',
      wallBody: 'butter_cream_plaster',
      wallCap: 'plaster_cap',
      windowFrame: 'umber_timber',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'umber_timber',
    },
  },
  hearth_lounge: {
    archetypeId: 'hearth_lounge',
    perimeterProfile: 'full',
    roofRibStyle: 'beam',
    windowLayout: 'single',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'oak_floorboards',
      thresholdSaddle: 'umber_timber',
      exteriorDado: 'terracotta_brick',
      interiorBaseboard: 'umber_timber',
      wallBody: 'butter_cream_plaster',
      wallCap: 'plaster_cap',
      windowFrame: 'umber_timber',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'umber_timber',
    },
  },
  glasshouse: {
    archetypeId: 'glasshouse',
    perimeterProfile: 'full',
    roofRibStyle: 'barrel_vault',
    windowLayout: 'glazed_shell',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'flagstone',
      thresholdSaddle: 'umber_timber',
      exteriorDado: 'cut_stone',
      interiorBaseboard: 'cut_stone',
      wallBody: 'tinted_glass',
      wallCap: 'sage_metal',
      windowFrame: 'sage_metal',
      mullionGrid: 'sage_metal',
      glassPane: 'tinted_glass',
      structuralFrame: 'sage_metal',
    },
  },
  stone_patio: {
    archetypeId: 'stone_patio',
    perimeterProfile: 'half',
    roofRibStyle: 'none',
    windowLayout: 'none',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'flagstone',
      thresholdSaddle: 'cut_stone',
      exteriorDado: 'cut_stone',
      interiorBaseboard: 'cut_stone',
      wallBody: 'cut_stone',
      wallCap: 'cut_stone',
      windowFrame: 'cut_stone',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'cut_stone',
    },
  },
  connector: {
    archetypeId: 'connector',
    perimeterProfile: 'full',
    roofRibStyle: 'beam',
    windowLayout: 'single',
    slots: {
      foundationPlinth: 'cut_stone',
      floorSurface: 'oak_floorboards',
      thresholdSaddle: 'umber_timber',
      exteriorDado: 'terracotta_brick',
      interiorBaseboard: 'umber_timber',
      wallBody: 'butter_cream_plaster',
      wallCap: 'plaster_cap',
      windowFrame: 'umber_timber',
      mullionGrid: 'umber_timber',
      glassPane: 'tinted_glass',
      structuralFrame: 'umber_timber',
    },
  },
};

export function getRoomPreset(
  archetypeId: LotArchetypeId,
  connectorStyle?: 'timber' | 'glass'
): RoomArchetypePreset {
  if (archetypeId === 'connector' && connectorStyle === 'glass') {
    return GLASS_CONNECTOR_PRESET;
  }
  return ROOM_ARCHETYPE_PRESETS[archetypeId];
}
