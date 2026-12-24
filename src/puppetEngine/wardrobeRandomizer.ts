/**
 * Hearth & Roast — Deterministic Wardrobe & Look Randomizer
 *
 * Pure headless helper (zero React/DOM/Pixi). Produces cohesive café-palette
 * outfits tailored across all 10 Body Archetypes and 16-layer wardrobe rules.
 */

import {
  APRON_STYLES,
  BODY_ARCHETYPES,
  BOTTOM_STYLES,
  EYEWEAR_STYLES,
  FACE_STYLES,
  FOOTWEAR_STYLES,
  GARMENT_STYLES,
  HAIR_BACK_STYLES,
  HAIR_CROWN_STYLES,
  HAIR_EXTENSION_STYLES,
  HAIR_FRONT_STYLES,
  HAT_STYLES,
  LIGNE_CLAIRE_INK,
  PROP_STYLES,
  ROAST_AND_GLOW_SWATCHES,
  SCARF_BAG_STYLES,
  UNCLAD_WARDROBE,
  WOOL_BASE_SWATCHES,
} from './constants';
import type {
  BodyArchetypeId,
  CapsuleProportionsConfig,
  CapsuleWardrobeConfig,
  ColorMediumId,
  StyleOptionDef,
} from './types';

export interface RandomizedLookResult {
  bodyArchetype: BodyArchetypeId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
}

const HAIR_SWATCH_HEXES = [
  '#3B2621',
  '#593A2B',
  '#7A5442',
  '#9E6846',
  '#C99B66',
  '#8A7B70',
];

const ACCENT_NEUTRALS = ['#F2E6D5', '#3B2621', '#D9A13B', '#7A5442'];

/** Fast deterministic Mulberry32 PRNG */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

function pickNonNone<T extends string>(
  rng: () => number,
  defs: readonly StyleOptionDef<T>[]
): T {
  const pool = defs.filter((d) => d.id !== 'none');
  return pick(rng, pool).id;
}

function pickDifferentHex(rng: () => number, avoidHex: string, pool: readonly string[]): string {
  const candidates = pool.filter((h) => h.toLowerCase() !== avoidHex.toLowerCase());
  return candidates.length > 0 ? pick(rng, candidates) : pool[0];
}

export function generateRandomCharacterLook(options?: {
  seed?: number;
  preserveMedium?: ColorMediumId;
  inkWidth?: number;
  roleMode?: 'any' | 'staff' | 'patron';
}): RandomizedLookResult {
  const seed = options?.seed ?? Math.floor(Math.random() * 0xffffffff);
  const rng = createRng(seed);
  const roleMode = options?.roleMode ?? 'any';

  const archetypeDef = pick(rng, BODY_ARCHETYPES);
  const wool = pick(rng, WOOL_BASE_SWATCHES);
  const hairHex = pick(rng, HAIR_SWATCH_HEXES);
  const hairAccentHex = pickDifferentHex(rng, hairHex, [...HAIR_SWATCH_HEXES, '#C85A3A', '#9E4758', '#D9A13B']);

  const paletteHexes = ROAST_AND_GLOW_SWATCHES.map((s) => s.hex);
  const garmentHex = pick(rng, paletteHexes);
  const garmentAccentHex = pickDifferentHex(rng, garmentHex, ACCENT_NEUTRALS);
  const bottomHex = pickDifferentHex(rng, garmentHex, paletteHexes);
  const bottomAccentHex = pickDifferentHex(rng, bottomHex, ACCENT_NEUTRALS);

  const includeApron = roleMode === 'staff' ? true : roleMode === 'patron' ? rng() < 0.12 : rng() < 0.34;
  const apronStyle = includeApron ? pickNonNone(rng, APRON_STYLES) : 'none';
  const apronHex = pickDifferentHex(rng, garmentHex, paletteHexes);
  const apronAccentHex = pickDifferentHex(rng, apronHex, ACCENT_NEUTRALS);

  const includeScarf = rng() < 0.42;
  const scarfOrBagStyle = includeScarf ? pickNonNone(rng, SCARF_BAG_STYLES) : 'none';
  const scarfOrBagHex = pickDifferentHex(rng, garmentHex, paletteHexes);
  const scarfOrBagAccentHex = pickDifferentHex(rng, scarfOrBagHex, ACCENT_NEUTRALS);

  const includeHat = rng() < 0.42;
  const hatStyle = includeHat ? pickNonNone(rng, HAT_STYLES) : 'none';
  const hatHex = pick(rng, paletteHexes);
  const hatAccentHex = pickDifferentHex(rng, hatHex, ACCENT_NEUTRALS);

  const includeEyewear = rng() < 0.35;
  const eyewearStyle = includeEyewear ? pickNonNone(rng, EYEWEAR_STYLES) : 'none';
  const eyewearHex = pick(rng, ['#3B2621', '#7A5442', '#4B636E']);
  const eyewearAccentHex = pickDifferentHex(rng, eyewearHex, ['#D9A13B', '#F2E6D5']);

  const hairCrownStyle = rng() < 0.9 ? pickNonNone(rng, HAIR_CROWN_STYLES) : 'none';
  const hairFrontStyle =
    hairCrownStyle !== 'none' && rng() < 0.85 ? pickNonNone(rng, HAIR_FRONT_STYLES) : 'none';
  const hairBackStyle = rng() < 0.72 ? pickNonNone(rng, HAIR_BACK_STYLES) : 'none';
  const hairExtensionStyle =
    !includeHat && rng() < 0.45 ? pickNonNone(rng, HAIR_EXTENSION_STYLES) : 'none';

  const footwearStyle = rng() < 0.92 ? pickNonNone(rng, FOOTWEAR_STYLES) : 'none';
  const footwearHex = pick(rng, ['#3B2621', '#7A5442', '#F2E6D5', '#4B636E', '#6F8F72']);
  const footwearAccentHex = pickDifferentHex(rng, footwearHex, ACCENT_NEUTRALS);

  const mainPropStyle = rng() < 0.72 ? pickNonNone(rng, PROP_STYLES) : 'none';
  const offHandPropStyle =
    mainPropStyle !== 'none' && mainPropStyle !== 'wooden_serving_tray' && rng() < 0.25
      ? pickNonNone(rng, PROP_STYLES.filter((p) => p.id !== 'wooden_serving_tray' && p.id !== mainPropStyle))
      : 'none';

  const wardrobe: CapsuleWardrobeConfig = {
    ...UNCLAD_WARDROBE,
    bodyArchetype: archetypeDef.id,
    colorMedium: options?.preserveMedium ?? 'felted_wool',
    woolBaseHex: wool.hex,
    feetTintHex: wool.feetHex,
    inkHex: LIGNE_CLAIRE_INK,
    inkWidth: options?.inkWidth ?? UNCLAD_WARDROBE.inkWidth,
    garmentStyle: pickNonNone(rng, GARMENT_STYLES),
    garmentHex,
    garmentAccentHex,
    bottomStyle: pickNonNone(rng, BOTTOM_STYLES),
    bottomHex,
    bottomAccentHex,
    apronStyle,
    apronHex,
    apronAccentHex,
    scarfOrBagStyle,
    scarfOrBagHex,
    scarfOrBagAccentHex,
    hairCrownStyle,
    hairFrontStyle,
    hairBackStyle,
    hairExtensionStyle,
    hairHex,
    hairAccentHex,
    faceStyle: pickNonNone(rng, FACE_STYLES),
    eyewearStyle,
    eyewearHex,
    eyewearAccentHex,
    hatStyle,
    hatHex,
    hatAccentHex,
    footwearStyle,
    footwearHex,
    footwearAccentHex,
    mainPropStyle,
    offHandPropStyle,
  };

  return {
    bodyArchetype: archetypeDef.id,
    proportions: { ...archetypeDef.proportions },
    wardrobe,
  };
}
