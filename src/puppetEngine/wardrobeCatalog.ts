/**
 * Hearth & Roast — Single-Source-of-Truth Wardrobe Catalog Index
 *
 * Derives every inspectable wardrobe silhouette and base wool/feet tone
 * directly from constants.ts so the Catalog Inspector stays 100% synced with
 * the runtime Style 4 rig. Zero colorway-clone padding: every piece is a
 * genuinely distinct silhouette or base tone, freely recolorable in any
 * artistic medium and swatch palette.
 */

import {
  APRON_STYLES,
  BODY_ARCHETYPES,
  CAST_PRESETS,
  EYEWEAR_STYLES,
  FACE_DETAIL_STYLES,
  FACE_STYLES,
  FACIAL_HAIR_STYLES,
  FOOTWEAR_STYLES,
  GARMENT_STYLES,
  HAIR_ACCESSORY_STYLES,
  HAIR_BACK_STYLES,
  HAIR_EXTENSION_STYLES,
  HAIR_FRONT_STYLES,
  HAIR_SIDE_STYLES,
  HAT_STYLES,
  LAYER_MANIFEST,
  LEGWEAR_STYLES,
  NECKWEAR_STYLES,
  OUTERWEAR_STYLES,
  PROP_STYLES,
  SCARF_BAG_STYLES,
  UNCLAD_WARDROBE,
  VECTOR_PATTERNS,
  WAIST_BELT_STYLES,
  WARDROBE_CATEGORIES,
  WOOL_BASE_SWATCHES,
  WRISTWEAR_STYLES,
} from './constants';
import type {
  CapsuleLayerId,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  ColorMediumId,
  Direction4,
  LayerManifestEntry,
  StyleOptionDef,
  VectorPatternId,
  WardrobeCategoryId,
  WardrobeSlotId,
} from './types';

export interface CatalogPieceEntry {
  /** Unique catalog key `${slotId}:${pieceId}` */
  key: string;
  slotId: WardrobeSlotId;
  slotLabel: string;
  categoryId: WardrobeCategoryId;
  categoryLabel: string;
  pieceId: string;
  label: string;
  /** True when the entry is a wool/feet base tone rather than a geometry toggle */
  isSwatch: boolean;
  /** Corresponding key in CapsuleWardrobeConfig for geometry style (null for wool/feet tones) */
  styleKey: keyof CapsuleWardrobeConfig | null;
  colorKey: keyof CapsuleWardrobeConfig | null;
  patternKey: keyof CapsuleWardrobeConfig | null;
  defaultColorHex: string | null;
  defaultPattern: VectorPatternId | null;
  layerId: CapsuleLayerId;
  layer: LayerManifestEntry;
  /** Concise facing-awareness summary derived from layer manifest & renderer behavior */
  facingBehavior: string;
  /** Whether the piece is culled completely in NE/NW rear views */
  culledInRear: boolean;
  /** Best showcase angle in the Catalog Inspector ('NE' for back hair & rear packs, 'SE' otherwise) */
  recommendedDirection: Direction4;
  /** True when the piece's primary visual silhouette lives on the rear of the puppet */
  isRearShowcase: boolean;
  /** Optional proportions override (populated for Body Archetype catalog entries) */
  proportionsOverride?: CapsuleProportionsConfig;
}

const REAR_PRIMARY_ACCESSORY_IDS = new Set<string>([
  'mini_backpack',
  'drawstring_pack',
  'guitar_strap_pack',
  'kids_animal_backpack',
  'school_randoseru',
]);

const SLOT_LAYER_MAP: Record<WardrobeSlotId, CapsuleLayerId> = {
  bodyArchetype: 'L05',
  headwear: 'L10',
  hairFront: 'L09',
  hairSide: 'L09',
  hairExtension: 'L09',
  hairAccessory: 'L10',
  hairBack: 'L03',
  face: 'L08',
  eyewear: 'L08',
  facialHair: 'L08',
  faceDetail: 'L08',
  garment: 'L06',
  outerwear: 'L06',
  apron: 'L07',
  neckwear: 'L07',
  waistBelt: 'L07',
  scarfOrBag: 'L07',
  footwear: 'L02',
  legwear: 'L02',
  wristwear: 'L11',
  woolBase: 'L05',
  feet: 'L02',
  mainProp: 'L12',
  offHandProp: 'L04',
};

const SLOT_FACING_NOTES: Record<WardrobeSlotId, string> = {
  bodyArchetype: 'Full-body capsule height, girth, head scale, and nub stance across NE/NW/SE/SW',
  headwear: 'Front brim/band in SE/SW; rear crown, tie, or peeking visor in NE/NW',
  hairFront: 'Front bangs only; culled automatically in NE/NW rear views',
  hairSide: 'Cheek-framing locks in SE/SW; subtle foreshortened tips peek behind cheeks in NE/NW',
  hairExtension: 'Crown ahoge, buns & side-tails oriented 3/4 across SE/SW and visible behind in NE/NW',
  hairAccessory: 'Clips & ribbons bias toward temple in SE/SW and nape/side-crown in NE/NW',
  hairBack: 'Full rear drape covering back crown in NE/NW; frames silhouette behind L05 in SE/SW',
  face: 'Front expression & blush; culled automatically in NE/NW rear views',
  eyewear: 'Front frames, bridge & temple wrap arms; culled automatically in NE/NW rear views',
  facialHair: 'Mustaches, stubble & beards anchored to front face; culled automatically in NE/NW',
  faceDetail: 'Freckles, dimples, laugh lines & stickers anchored to front face; culled in NE/NW',
  garment: 'Wraps 360° around capsule body; collars, hoods & flaps adapt smoothly in NE/NW',
  outerwear: 'Second torso layer clipped cleanly over garments with 3/4 lapels & rear drapes',
  apron: 'Full wrap-around skirt; front bib & rear X-straps/tied bow meet at shoulders',
  neckwear: 'Curved 3/4 collar ring, bows, bibs & pendants wrapping cleanly around neck pinch',
  waistBelt: 'Curved 3/4 waistband, buckles, pouches & sashes with rear obi knots and bows',
  scarfOrBag: 'Rear scarf shows knit ring only; rear bags flip cleanly to back panel or pack',
  footwear: 'Conforms snugly to both stub feet across NE/NW/SE/SW, walk lift, and seated tuck',
  legwear: 'Socks, tights & legwarmers rendered seamlessly underneath shoes on both stub legs',
  wristwear: 'Watches, mittens, cuffs & bracelets locked to both curved nub arm wrists',
  woolBase: 'Seamless teardrop capsule silhouette (no neck seam or ears)',
  feet: 'Zero-joint oval nubs; alternate lift & forward stride during Walk Waddle',
  mainProp: 'Auto-leveled near-hand socket (L12); mirrors cleanly across NW/SW',
  offHandProp: 'Far-hand secondary socket paired to far arm crossbar',
};

const SLOT_CONFIG_MAP: Record<
  WardrobeSlotId,
  {
    styles: StyleOptionDef[] | null;
    styleKey: keyof CapsuleWardrobeConfig | null;
    colorKey: keyof CapsuleWardrobeConfig | null;
    patternKey: keyof CapsuleWardrobeConfig | null;
  }
> = {
  bodyArchetype: { styles: null, styleKey: 'bodyArchetype', colorKey: null, patternKey: null },
  headwear: { styles: HAT_STYLES, styleKey: 'hatStyle', colorKey: 'hatHex', patternKey: 'hatPattern' },
  hairFront: { styles: HAIR_FRONT_STYLES, styleKey: 'hairFrontStyle', colorKey: 'hairHex', patternKey: null },
  hairSide: { styles: HAIR_SIDE_STYLES, styleKey: 'hairSideStyle', colorKey: 'hairHex', patternKey: null },
  hairExtension: { styles: HAIR_EXTENSION_STYLES, styleKey: 'hairExtensionStyle', colorKey: 'hairHex', patternKey: null },
  hairAccessory: { styles: HAIR_ACCESSORY_STYLES, styleKey: 'hairAccessoryStyle', colorKey: 'hairAccessoryHex', patternKey: null },
  hairBack: { styles: HAIR_BACK_STYLES, styleKey: 'hairBackStyle', colorKey: 'hairHex', patternKey: null },
  face: { styles: FACE_STYLES, styleKey: 'faceStyle', colorKey: null, patternKey: null },
  eyewear: { styles: EYEWEAR_STYLES, styleKey: 'eyewearStyle', colorKey: 'eyewearHex', patternKey: null },
  facialHair: { styles: FACIAL_HAIR_STYLES, styleKey: 'facialHairStyle', colorKey: 'facialHairHex', patternKey: null },
  faceDetail: { styles: FACE_DETAIL_STYLES, styleKey: 'faceDetailStyle', colorKey: 'faceDetailHex', patternKey: null },
  garment: { styles: GARMENT_STYLES, styleKey: 'garmentStyle', colorKey: 'garmentHex', patternKey: 'garmentPattern' },
  outerwear: { styles: OUTERWEAR_STYLES, styleKey: 'outerwearStyle', colorKey: 'outerwearHex', patternKey: 'outerwearPattern' },
  apron: { styles: APRON_STYLES, styleKey: 'apronStyle', colorKey: 'apronHex', patternKey: 'apronPattern' },
  neckwear: { styles: NECKWEAR_STYLES, styleKey: 'neckwearStyle', colorKey: 'neckwearHex', patternKey: null },
  waistBelt: { styles: WAIST_BELT_STYLES, styleKey: 'waistBeltStyle', colorKey: 'waistBeltHex', patternKey: null },
  scarfOrBag: { styles: SCARF_BAG_STYLES, styleKey: 'scarfOrBagStyle', colorKey: 'scarfOrBagHex', patternKey: null },
  footwear: { styles: FOOTWEAR_STYLES, styleKey: 'footwearStyle', colorKey: 'footwearHex', patternKey: 'footwearPattern' },
  legwear: { styles: LEGWEAR_STYLES, styleKey: 'legwearStyle', colorKey: 'legwearHex', patternKey: null },
  wristwear: { styles: WRISTWEAR_STYLES, styleKey: 'wristwearStyle', colorKey: 'wristwearHex', patternKey: null },
  woolBase: { styles: null, styleKey: null, colorKey: 'woolBaseHex', patternKey: null },
  feet: { styles: null, styleKey: null, colorKey: 'feetTintHex', patternKey: null },
  mainProp: { styles: PROP_STYLES, styleKey: 'mainPropStyle', colorKey: null, patternKey: null },
  offHandProp: { styles: PROP_STYLES, styleKey: 'offHandPropStyle', colorKey: null, patternKey: null },
};

const LAYER_BY_ID = new Map<CapsuleLayerId, LayerManifestEntry>(
  LAYER_MANIFEST.map((entry) => [entry.id, entry])
);

function buildCatalogEntries(): CatalogPieceEntry[] {
  const entries: CatalogPieceEntry[] = [];

  for (const cat of WARDROBE_CATEGORIES) {
    for (const slot of cat.slots) {
      const cfg = SLOT_CONFIG_MAP[slot.id];
      const layerId = SLOT_LAYER_MAP[slot.id];
      const layer = LAYER_BY_ID.get(layerId)!;
      const culledInRear = layer.backZ === null;
      const cleanSlotLabel = slot.label.replace(/\s*\(L\d+\)$/, '');

      if (slot.id === 'bodyArchetype') {
        for (const arch of BODY_ARCHETYPES) {
          entries.push({
            key: `bodyArchetype:${arch.id}`,
            slotId: slot.id,
            slotLabel: cleanSlotLabel,
            categoryId: cat.id,
            categoryLabel: cat.label,
            pieceId: arch.id,
            label: arch.label,
            isSwatch: false,
            styleKey: 'bodyArchetype',
            colorKey: null,
            patternKey: null,
            defaultColorHex: null,
            defaultPattern: null,
            layerId,
            layer,
            facingBehavior: arch.desc,
            culledInRear,
            recommendedDirection: 'SE',
            isRearShowcase: false,
            proportionsOverride: arch.proportions,
          });
        }
        continue;
      }

      if (slot.id === 'woolBase') {
        for (const tone of WOOL_BASE_SWATCHES) {
          const key = `woolBase:${tone.hex.toLowerCase()}`;
          entries.push({
            key,
            slotId: slot.id,
            slotLabel: cleanSlotLabel,
            categoryId: cat.id,
            categoryLabel: cat.label,
            pieceId: tone.hex.toLowerCase(),
            label: tone.name,
            isSwatch: true,
            styleKey: null,
            colorKey: 'woolBaseHex',
            patternKey: null,
            defaultColorHex: tone.hex,
            defaultPattern: null,
            layerId,
            layer,
            facingBehavior: SLOT_FACING_NOTES[slot.id],
            culledInRear,
            recommendedDirection: 'SE',
            isRearShowcase: false,
          });
        }
        continue;
      }

      if (slot.id === 'feet') {
        for (const tone of WOOL_BASE_SWATCHES) {
          const key = `feet:${tone.feetHex.toLowerCase()}`;
          entries.push({
            key,
            slotId: slot.id,
            slotLabel: cleanSlotLabel,
            categoryId: cat.id,
            categoryLabel: cat.label,
            pieceId: tone.feetHex.toLowerCase(),
            label: `${tone.name} Nubs`,
            isSwatch: true,
            styleKey: null,
            colorKey: 'feetTintHex',
            patternKey: null,
            defaultColorHex: tone.feetHex,
            defaultPattern: null,
            layerId,
            layer,
            facingBehavior: SLOT_FACING_NOTES[slot.id],
            culledInRear,
            recommendedDirection: 'SE',
            isRearShowcase: false,
          });
        }
        continue;
      }

      if (!cfg.styles) continue;

      for (const opt of cfg.styles) {
        if (opt.id === 'none') continue;
        const key = `${slot.id}:${opt.id}`;
        const defaultColor =
          opt.defaultColorHex ?? (cfg.colorKey ? String(UNCLAD_WARDROBE[cfg.colorKey]) : null);
        const defaultPattern =
          opt.defaultPattern ??
          (cfg.patternKey ? (UNCLAD_WARDROBE[cfg.patternKey] as VectorPatternId) : null);

        const isRearShowcase =
          slot.id === 'hairBack' ||
          (slot.id === 'scarfOrBag' && REAR_PRIMARY_ACCESSORY_IDS.has(opt.id));

        entries.push({
          key,
          slotId: slot.id,
          slotLabel: cleanSlotLabel,
          categoryId: cat.id,
          categoryLabel: cat.label,
          pieceId: opt.id,
          label: opt.label,
          isSwatch: false,
          styleKey: cfg.styleKey,
          colorKey: cfg.colorKey,
          patternKey: cfg.patternKey,
          defaultColorHex: defaultColor,
          defaultPattern,
          layerId,
          layer,
          facingBehavior: SLOT_FACING_NOTES[slot.id],
          culledInRear,
          recommendedDirection: isRearShowcase ? 'NE' : 'SE',
          isRearShowcase,
        });
      }
    }
  }

  return entries;
}

export const WARDROBE_CATALOG: CatalogPieceEntry[] = buildCatalogEntries();

export function getCatalogPieceByKey(key: string): CatalogPieceEntry | undefined {
  return WARDROBE_CATALOG.find((e) => e.key === key);
}

function assignWardrobeField<K extends keyof CapsuleWardrobeConfig>(
  target: CapsuleWardrobeConfig,
  key: K,
  value: CapsuleWardrobeConfig[K]
): void {
  target[key] = value;
}

/** Builds an isolated or layered CapsuleWardrobeConfig to preview a specific catalog entry */
export function buildPreviewWardrobe(
  entry: CatalogPieceEntry,
  baseMode: 'mannequin' | 'character',
  currentWardrobe: CapsuleWardrobeConfig,
  overrideColorHex?: string | null,
  overridePattern?: VectorPatternId | null,
  overrideMedium?: ColorMediumId | null
): CapsuleWardrobeConfig {
  const base: CapsuleWardrobeConfig =
    baseMode === 'mannequin'
      ? {
          ...UNCLAD_WARDROBE,
          colorMedium: overrideMedium ?? currentWardrobe.colorMedium ?? 'felted_wool',
          woolBaseHex: currentWardrobe.woolBaseHex,
          feetTintHex: currentWardrobe.feetTintHex,
          inkHex: currentWardrobe.inkHex,
          inkWidth: currentWardrobe.inkWidth,
          // Keep cozy smile visible in mannequin mode for eyewear so frames sit naturally on eyes
          faceStyle: entry.slotId === 'eyewear' ? 'cozy_smile' : 'none',
        }
      : {
          ...currentWardrobe,
          colorMedium: overrideMedium ?? currentWardrobe.colorMedium ?? 'felted_wool',
        };

  if (entry.isSwatch && entry.colorKey && entry.defaultColorHex) {
    assignWardrobeField(
      base,
      entry.colorKey,
      (overrideColorHex ?? entry.defaultColorHex) as CapsuleWardrobeConfig[typeof entry.colorKey]
    );
    return base;
  }

  if (entry.styleKey) {
    assignWardrobeField(
      base,
      entry.styleKey,
      entry.pieceId as CapsuleWardrobeConfig[typeof entry.styleKey]
    );
  }
  const colorToUse = overrideColorHex ?? entry.defaultColorHex;
  if (entry.colorKey && colorToUse) {
    assignWardrobeField(
      base,
      entry.colorKey,
      colorToUse as CapsuleWardrobeConfig[typeof entry.colorKey]
    );
  }
  const patternToUse = overridePattern ?? entry.defaultPattern;
  if (entry.patternKey && patternToUse) {
    assignWardrobeField(
      base,
      entry.patternKey,
      patternToUse as CapsuleWardrobeConfig[typeof entry.patternKey]
    );
  }

  return base;
}

export function isPieceEquippedOnWardrobe(
  entry: CatalogPieceEntry,
  wardrobe: CapsuleWardrobeConfig
): boolean {
  if (entry.isSwatch && entry.colorKey && entry.defaultColorHex) {
    return String(wardrobe[entry.colorKey]).toLowerCase() === entry.defaultColorHex.toLowerCase();
  }
  if (entry.slotId === 'bodyArchetype') {
    return (wardrobe.bodyArchetype ?? 'classic_bean') === entry.pieceId;
  }
  if (!entry.styleKey) return false;
  return String(wardrobe[entry.styleKey]) === entry.pieceId;
}

/** Returns all built-in and custom presets that currently equip this silhouette */
export function findPresetsUsingPiece(
  entry: CatalogPieceEntry,
  customPresets: CapsuleRigPreset[] = []
): CapsuleRigPreset[] {
  const all = [...CAST_PRESETS, ...customPresets];
  return all.filter((p) => isPieceEquippedOnWardrobe(entry, p.wardrobe));
}

export function getPatternLabel(patternId: VectorPatternId | null): string {
  if (!patternId) return 'Default';
  return VECTOR_PATTERNS.find((p) => p.id === patternId)?.label ?? patternId;
}
