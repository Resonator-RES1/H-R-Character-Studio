/**
 * Hearth & Roast — Single-Source-of-Truth Curated Wardrobe Catalog Index
 *
 * Strictly derives every inspectable Ligne Claire silhouette and dye tone
 * directly from constants.ts (16-Layer Auto-Depth Stack + 3+1 Modular Hair).
 */

import {
  APRON_STYLES,
  BODY_ARCHETYPES,
  BOTTOM_STYLES,
  CAST_PRESETS,
  EYEWEAR_STYLES,
  FACE_STYLES,
  FOOTWEAR_STYLES,
  GARMENT_STYLES,
  HAIR_BACK_STYLES,
  HAIR_CROWN_STYLES,
  HAIR_EXTENSION_STYLES,
  HAIR_FRONT_STYLES,
  HAT_STYLES,
  LAYER_MANIFEST,
  LIGNE_CLAIRE_INK,
  PROP_STYLES,
  SCARF_BAG_STYLES,
  UNCLAD_WARDROBE,
  VECTOR_PATTERNS,
  WARDROBE_CATEGORIES,
  WOOL_BASE_SWATCHES,
} from './constants';
import type {
  CapsuleLayerId,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  ColorMediumId,
  Direction4,
  LayerManifestEntry,
  SleeveRule,
  StyleOptionDef,
  VectorPatternId,
  WardrobeCategoryId,
  WardrobeSlotId,
} from './types';

export interface CatalogPieceEntry {
  key: string;
  slotId: WardrobeSlotId;
  slotLabel: string;
  categoryId: WardrobeCategoryId;
  categoryLabel: string;
  pieceId: string;
  label: string;
  isSwatch: boolean;
  styleKey: keyof CapsuleWardrobeConfig | null;
  colorKey: keyof CapsuleWardrobeConfig | null;
  accentColorKey: keyof CapsuleWardrobeConfig | null;
  patternKey: keyof CapsuleWardrobeConfig | null;
  defaultColorHex: string | null;
  defaultAccentHex: string | null;
  defaultPattern: VectorPatternId | null;
  sleeveRule?: SleeveRule;
  layerId: CapsuleLayerId;
  layer: LayerManifestEntry;
  facingBehavior: string;
  culledInRear: boolean;
  recommendedDirection: Direction4;
  isRearShowcase: boolean;
  proportionsOverride?: CapsuleProportionsConfig;
}

const SLOT_LAYER_MAP: Record<WardrobeSlotId, CapsuleLayerId> = {
  bodyArchetype: 'L06',
  headwear: 'L14',
  hairCrown: 'L10',
  hairFront: 'L12',
  hairBack: 'L03',
  hairExtension: 'L13',
  face: 'L11',
  eyewear: 'L11',
  garment: 'L07',
  bottom: 'L07',
  apron: 'L08',
  scarfOrBag: 'L09',
  footwear: 'L02',
  woolBase: 'L06',
  feet: 'L02',
  mainProp: 'L16',
  offHandProp: 'L04',
};

const SLOT_FACING_NOTES: Record<WardrobeSlotId, string> = {
  bodyArchetype: 'Full-body capsule height, girth, head scale, and stance across NE/NW/SE/SW',
  headwear: 'Crown socket (L14) over L10/L12; auto-hides L13 hair extensions only',
  hairCrown: 'Full top dome & temples (L10) staying visible under hats and on hatless NE/NW views',
  hairFront: 'Forehead fringe (L12); peeks cleanly under hats; culled in NE/NW rear views',
  hairBack: 'Trailing back hair volume (L03) behind shoulders across all 4 angles',
  hairExtension: 'Top bun, ponytail, puffs, or ahoge (L13); auto-hides when L14 Headwear is equipped',
  face: 'Front expression & blush (L11); culled automatically in NE/NW rear views',
  eyewear: 'Front frames sitting cleanly over live expressions; culled in NE/NW rear views',
  garment: 'Worn torso volume (L07); automatically propagates sleeveRule to L05 & L15 Bézier arms',
  bottom: 'Worn lower-body volume (L07) sitting beneath tops & aprons with 4-angle rear details',
  apron: 'Front bib & pocket (SE/SW); dedicated crossed ties & bow (NE/NW)',
  scarfOrBag: 'Wraps cleanly over BOTH L07 garment and L08 apron straps across all 4 angles',
  footwear: 'Grounded 0.00H footwear conforming to walk lift & seated tuck across NE/NW/SE/SW',
  woolBase: 'Seamless mochi-bean capsule with flat 2-tone cel shadow & #2B1B17 espresso ink',
  feet: 'Grounded stub feet at 0.00H inside the 1×1 tile footprint',
  mainProp: 'Auto-leveled near-hand socket (L16) bound to near Bézier arm L15',
  offHandProp: 'Far-hand secondary socket (L04) tucked behind torso on far Bézier arm L05',
};

const SLOT_CONFIG_MAP: Record<
  WardrobeSlotId,
  {
    styles: StyleOptionDef[] | null;
    styleKey: keyof CapsuleWardrobeConfig | null;
    colorKey: keyof CapsuleWardrobeConfig | null;
    accentColorKey: keyof CapsuleWardrobeConfig | null;
    patternKey: keyof CapsuleWardrobeConfig | null;
  }
> = {
  bodyArchetype: {
    styles: null,
    styleKey: 'bodyArchetype',
    colorKey: null,
    accentColorKey: null,
    patternKey: null,
  },
  headwear: {
    styles: HAT_STYLES,
    styleKey: 'hatStyle',
    colorKey: 'hatHex',
    accentColorKey: 'hatAccentHex',
    patternKey: 'hatPattern',
  },
  hairCrown: {
    styles: HAIR_CROWN_STYLES,
    styleKey: 'hairCrownStyle',
    colorKey: 'hairHex',
    accentColorKey: 'hairAccentHex',
    patternKey: null,
  },
  hairFront: {
    styles: HAIR_FRONT_STYLES,
    styleKey: 'hairFrontStyle',
    colorKey: 'hairHex',
    accentColorKey: 'hairAccentHex',
    patternKey: null,
  },
  hairBack: {
    styles: HAIR_BACK_STYLES,
    styleKey: 'hairBackStyle',
    colorKey: 'hairHex',
    accentColorKey: 'hairAccentHex',
    patternKey: null,
  },
  hairExtension: {
    styles: HAIR_EXTENSION_STYLES,
    styleKey: 'hairExtensionStyle',
    colorKey: 'hairHex',
    accentColorKey: 'hairAccentHex',
    patternKey: null,
  },
  face: {
    styles: FACE_STYLES,
    styleKey: 'faceStyle',
    colorKey: null,
    accentColorKey: null,
    patternKey: null,
  },
  eyewear: {
    styles: EYEWEAR_STYLES,
    styleKey: 'eyewearStyle',
    colorKey: 'eyewearHex',
    accentColorKey: 'eyewearAccentHex',
    patternKey: null,
  },
  garment: {
    styles: GARMENT_STYLES,
    styleKey: 'garmentStyle',
    colorKey: 'garmentHex',
    accentColorKey: 'garmentAccentHex',
    patternKey: 'garmentPattern',
  },
  bottom: {
    styles: BOTTOM_STYLES,
    styleKey: 'bottomStyle',
    colorKey: 'bottomHex',
    accentColorKey: 'bottomAccentHex',
    patternKey: 'bottomPattern',
  },
  apron: {
    styles: APRON_STYLES,
    styleKey: 'apronStyle',
    colorKey: 'apronHex',
    accentColorKey: 'apronAccentHex',
    patternKey: 'apronPattern',
  },
  scarfOrBag: {
    styles: SCARF_BAG_STYLES,
    styleKey: 'scarfOrBagStyle',
    colorKey: 'scarfOrBagHex',
    accentColorKey: 'scarfOrBagAccentHex',
    patternKey: null,
  },
  footwear: {
    styles: FOOTWEAR_STYLES,
    styleKey: 'footwearStyle',
    colorKey: 'footwearHex',
    accentColorKey: 'footwearAccentHex',
    patternKey: 'footwearPattern',
  },
  woolBase: {
    styles: null,
    styleKey: null,
    colorKey: 'woolBaseHex',
    accentColorKey: null,
    patternKey: null,
  },
  feet: {
    styles: null,
    styleKey: null,
    colorKey: 'feetTintHex',
    accentColorKey: null,
    patternKey: null,
  },
  mainProp: {
    styles: PROP_STYLES,
    styleKey: 'mainPropStyle',
    colorKey: null,
    accentColorKey: null,
    patternKey: null,
  },
  offHandProp: {
    styles: PROP_STYLES,
    styleKey: 'offHandPropStyle',
    colorKey: null,
    accentColorKey: null,
    patternKey: null,
  },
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
            accentColorKey: null,
            patternKey: null,
            defaultColorHex: null,
            defaultAccentHex: null,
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
          entries.push({
            key: `woolBase:${tone.hex.toLowerCase()}`,
            slotId: slot.id,
            slotLabel: cleanSlotLabel,
            categoryId: cat.id,
            categoryLabel: cat.label,
            pieceId: tone.hex.toLowerCase(),
            label: tone.name,
            isSwatch: true,
            styleKey: null,
            colorKey: 'woolBaseHex',
            accentColorKey: null,
            patternKey: null,
            defaultColorHex: tone.hex,
            defaultAccentHex: null,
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
          entries.push({
            key: `feet:${tone.feetHex.toLowerCase()}`,
            slotId: slot.id,
            slotLabel: cleanSlotLabel,
            categoryId: cat.id,
            categoryLabel: cat.label,
            pieceId: tone.feetHex.toLowerCase(),
            label: `${tone.name} Nubs`,
            isSwatch: true,
            styleKey: null,
            colorKey: 'feetTintHex',
            accentColorKey: null,
            patternKey: null,
            defaultColorHex: tone.feetHex,
            defaultAccentHex: null,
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
        const defaultColor =
          opt.defaultColorHex ?? (cfg.colorKey ? String(UNCLAD_WARDROBE[cfg.colorKey] ?? '') : null);
        const defaultAccent =
          opt.defaultAccentHex ??
          (cfg.accentColorKey ? String(UNCLAD_WARDROBE[cfg.accentColorKey] ?? '') : null);
        const defaultPattern =
          opt.defaultPattern ??
          (cfg.patternKey ? (UNCLAD_WARDROBE[cfg.patternKey] as VectorPatternId) : null);

        const isRearShowcase = slot.id === 'hairBack' || slot.id === 'hairCrown';

        entries.push({
          key: `${slot.id}:${opt.id}`,
          slotId: slot.id,
          slotLabel: cleanSlotLabel,
          categoryId: cat.id,
          categoryLabel: cat.label,
          pieceId: opt.id,
          label: opt.label,
          isSwatch: false,
          styleKey: cfg.styleKey,
          colorKey: cfg.colorKey,
          accentColorKey: cfg.accentColorKey,
          patternKey: cfg.patternKey,
          defaultColorHex: defaultColor || null,
          defaultAccentHex: defaultAccent || null,
          defaultPattern,
          sleeveRule: opt.sleeveRule,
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
          inkHex: LIGNE_CLAIRE_INK,
          inkWidth: currentWardrobe.inkWidth,
          faceStyle: entry.slotId === 'eyewear' || entry.slotId === 'face' ? 'cozy_smile' : 'none',
        }
      : {
          ...currentWardrobe,
          colorMedium: overrideMedium ?? currentWardrobe.colorMedium ?? 'felted_wool',
          inkHex: LIGNE_CLAIRE_INK,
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
  if (entry.accentColorKey && entry.defaultAccentHex) {
    assignWardrobeField(
      base,
      entry.accentColorKey,
      entry.defaultAccentHex as CapsuleWardrobeConfig[typeof entry.accentColorKey]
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

  // Keep hair extensions visible in catalog previews by removing headwear temporarily
  if (entry.slotId === 'hairExtension' && baseMode === 'character') {
    base.hatStyle = 'none';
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
  return String(wardrobe[entry.styleKey] ?? 'none') === entry.pieceId;
}

export function findPresetsUsingPiece(
  entry: CatalogPieceEntry,
  customPresets: CapsuleRigPreset[] = []
): CapsuleRigPreset[] {
  const all = [...CAST_PRESETS, ...customPresets];
  return all.filter((p) => isPieceEquippedOnWardrobe(entry, p.wardrobe));
}

export function getPatternLabel(patternId: VectorPatternId | null): string {
  if (!patternId) return 'Flat Cel';
  return VECTOR_PATTERNS.find((p) => p.id === patternId)?.label ?? patternId;
}
