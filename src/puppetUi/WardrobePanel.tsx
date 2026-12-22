import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  Eraser,
  Footprints,
  LayoutGrid,
  Paintbrush,
  Palette,
  Plus,
  Search,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  APRON_STYLES,
  ARTIST_COLOR_PALETTES,
  BODY_ARCHETYPE_BY_ID,
  BODY_ARCHETYPE_STYLES,
  CAST_PRESETS,
  COLOR_MEDIUMS,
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
} from '../puppetEngine/constants';
import { StudioSlider } from '../shell/StudioSlider';
import type {
  BodyArchetypeId,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  ColorMediumId,
  StyleOptionDef,
  SwatchPaletteId,
  VectorPatternId,
  WardrobeCategoryId,
  WardrobeSlotId,
} from '../puppetEngine/types';

interface WardrobePanelProps {
  selectedSlotId: WardrobeSlotId;
  onSelectSlot: (slotId: WardrobeSlotId) => void;
  wardrobe: CapsuleWardrobeConfig;
  onUpdateWardrobe: (patch: Partial<CapsuleWardrobeConfig>) => void;
  onSelectBodyArchetype: (id: BodyArchetypeId) => void;
  activePresetId: string | null;
  customPresets: CapsuleRigPreset[];
  onApplyPreset: (preset: CapsuleRigPreset) => void;
  onStripAll: () => void;
  onOpenCatalog?: () => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

const CATEGORY_TABS: {
  id: WardrobeCategoryId;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'ARCHETYPE', shortLabel: 'Body', icon: UserRound },
  { id: 'HAIR', shortLabel: 'Hair', icon: Sparkles },
  { id: 'FACE', shortLabel: 'Face', icon: Smile },
  { id: 'OUTFIT', shortLabel: 'Outfit', icon: Shirt },
  { id: 'FOOTWEAR', shortLabel: 'Shoes', icon: Footprints },
  { id: 'BASE_NUBS', shortLabel: 'Skin', icon: Palette },
  { id: 'PROPS', shortLabel: 'Props', icon: Coffee },
];

const FRIENDLY_SLOT_LABELS: Record<WardrobeSlotId, string> = {
  bodyArchetype: 'Body Shape',
  headwear: 'Hat',
  hairFront: 'Bangs',
  hairSide: 'Side Hair',
  hairExtension: 'Top Hair',
  hairAccessory: 'Clips',
  hairBack: 'Back Hair',
  face: 'Expression',
  eyewear: 'Glasses',
  facialHair: 'Beard & Mustache',
  faceDetail: 'Face Marks',
  garment: 'Top',
  outerwear: 'Jacket',
  apron: 'Apron',
  neckwear: 'Collar & Tie',
  waistBelt: 'Belt',
  scarfOrBag: 'Scarf & Bag',
  footwear: 'Shoes',
  legwear: 'Socks',
  woolBase: 'Skin & Fur',
  feet: 'Foot Color',
  mainProp: 'Right Hand',
  offHandProp: 'Left Hand',
  wristwear: 'Gloves',
};

function getSlotMeta(slotId: WardrobeSlotId, w: CapsuleWardrobeConfig): {
  styleValue: string | null;
  styles: StyleOptionDef[] | null;
  colorKey: keyof CapsuleWardrobeConfig | null;
  patternKey: keyof CapsuleWardrobeConfig | null;
  styleKey: keyof CapsuleWardrobeConfig | null;
  summary: string;
  isEquipped: boolean;
  swatchHex: string;
} {
  const findLabel = (list: StyleOptionDef[], val: string) =>
    list.find((o) => o.id === val)?.label ?? val;

  switch (slotId) {
    case 'bodyArchetype': {
      const archId: BodyArchetypeId = w.bodyArchetype ?? 'classic_bean';
      const archDef = BODY_ARCHETYPE_BY_ID[archId] ?? BODY_ARCHETYPE_BY_ID.classic_bean;
      return {
        styleValue: archDef.id,
        styles: BODY_ARCHETYPE_STYLES,
        colorKey: null,
        patternKey: null,
        styleKey: 'bodyArchetype',
        summary: archDef.label,
        isEquipped: true,
        swatchHex: w.woolBaseHex,
      };
    }
    case 'headwear':
      return {
        styleValue: w.hatStyle,
        styles: HAT_STYLES,
        colorKey: 'hatHex',
        patternKey: 'hatPattern',
        styleKey: 'hatStyle',
        summary: findLabel(HAT_STYLES, w.hatStyle),
        isEquipped: w.hatStyle !== 'none',
        swatchHex: w.hatHex,
      };
    case 'hairFront':
      return {
        styleValue: w.hairFrontStyle,
        styles: HAIR_FRONT_STYLES,
        colorKey: 'hairHex',
        patternKey: null,
        styleKey: 'hairFrontStyle',
        summary: findLabel(HAIR_FRONT_STYLES, w.hairFrontStyle),
        isEquipped: w.hairFrontStyle !== 'none',
        swatchHex: w.hairHex,
      };
    case 'hairSide': {
      const val = w.hairSideStyle ?? 'none';
      return {
        styleValue: val,
        styles: HAIR_SIDE_STYLES,
        colorKey: 'hairHex',
        patternKey: null,
        styleKey: 'hairSideStyle',
        summary: findLabel(HAIR_SIDE_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: w.hairHex,
      };
    }
    case 'hairExtension': {
      const val = w.hairExtensionStyle ?? 'none';
      return {
        styleValue: val,
        styles: HAIR_EXTENSION_STYLES,
        colorKey: 'hairHex',
        patternKey: null,
        styleKey: 'hairExtensionStyle',
        summary: findLabel(HAIR_EXTENSION_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: w.hairHex,
      };
    }
    case 'hairAccessory': {
      const val = w.hairAccessoryStyle ?? 'none';
      const hex = w.hairAccessoryHex ?? '#E6B86A';
      return {
        styleValue: val,
        styles: HAIR_ACCESSORY_STYLES,
        colorKey: 'hairAccessoryHex',
        patternKey: null,
        styleKey: 'hairAccessoryStyle',
        summary: findLabel(HAIR_ACCESSORY_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'hairBack':
      return {
        styleValue: w.hairBackStyle,
        styles: HAIR_BACK_STYLES,
        colorKey: 'hairHex',
        patternKey: null,
        styleKey: 'hairBackStyle',
        summary: findLabel(HAIR_BACK_STYLES, w.hairBackStyle),
        isEquipped: w.hairBackStyle !== 'none',
        swatchHex: w.hairHex,
      };
    case 'face':
      return {
        styleValue: w.faceStyle,
        styles: FACE_STYLES,
        colorKey: null,
        patternKey: null,
        styleKey: 'faceStyle',
        summary: findLabel(FACE_STYLES, w.faceStyle),
        isEquipped: w.faceStyle !== 'none',
        swatchHex: w.inkHex,
      };
    case 'eyewear':
      return {
        styleValue: w.eyewearStyle,
        styles: EYEWEAR_STYLES,
        colorKey: 'eyewearHex',
        patternKey: null,
        styleKey: 'eyewearStyle',
        summary: findLabel(EYEWEAR_STYLES, w.eyewearStyle),
        isEquipped: w.eyewearStyle !== 'none',
        swatchHex: w.eyewearHex,
      };
    case 'facialHair': {
      const val = w.facialHairStyle ?? 'none';
      const hex = w.facialHairHex ?? '#5A3B2A';
      return {
        styleValue: val,
        styles: FACIAL_HAIR_STYLES,
        colorKey: 'facialHairHex',
        patternKey: null,
        styleKey: 'facialHairStyle',
        summary: findLabel(FACIAL_HAIR_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'faceDetail': {
      const val = w.faceDetailStyle ?? 'none';
      const hex = w.faceDetailHex ?? '#B67A5A';
      return {
        styleValue: val,
        styles: FACE_DETAIL_STYLES,
        colorKey: 'faceDetailHex',
        patternKey: null,
        styleKey: 'faceDetailStyle',
        summary: findLabel(FACE_DETAIL_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'garment':
      return {
        styleValue: w.garmentStyle,
        styles: GARMENT_STYLES,
        colorKey: 'garmentHex',
        patternKey: 'garmentPattern',
        styleKey: 'garmentStyle',
        summary: findLabel(GARMENT_STYLES, w.garmentStyle),
        isEquipped: w.garmentStyle !== 'none',
        swatchHex: w.garmentHex,
      };
    case 'outerwear': {
      const val = w.outerwearStyle ?? 'none';
      const hex = w.outerwearHex ?? '#7D5B47';
      return {
        styleValue: val,
        styles: OUTERWEAR_STYLES,
        colorKey: 'outerwearHex',
        patternKey: 'outerwearPattern',
        styleKey: 'outerwearStyle',
        summary: findLabel(OUTERWEAR_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'apron':
      return {
        styleValue: w.apronStyle,
        styles: APRON_STYLES,
        colorKey: 'apronHex',
        patternKey: 'apronPattern',
        styleKey: 'apronStyle',
        summary: findLabel(APRON_STYLES, w.apronStyle),
        isEquipped: w.apronStyle !== 'none',
        swatchHex: w.apronHex,
      };
    case 'neckwear': {
      const val = w.neckwearStyle ?? 'none';
      const hex = w.neckwearHex ?? '#C85A38';
      return {
        styleValue: val,
        styles: NECKWEAR_STYLES,
        colorKey: 'neckwearHex',
        patternKey: null,
        styleKey: 'neckwearStyle',
        summary: findLabel(NECKWEAR_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'waistBelt': {
      const val = w.waistBeltStyle ?? 'none';
      const hex = w.waistBeltHex ?? '#6A4730';
      return {
        styleValue: val,
        styles: WAIST_BELT_STYLES,
        colorKey: 'waistBeltHex',
        patternKey: null,
        styleKey: 'waistBeltStyle',
        summary: findLabel(WAIST_BELT_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'scarfOrBag':
      return {
        styleValue: w.scarfOrBagStyle,
        styles: SCARF_BAG_STYLES,
        colorKey: 'scarfOrBagHex',
        patternKey: null,
        styleKey: 'scarfOrBagStyle',
        summary: findLabel(SCARF_BAG_STYLES, w.scarfOrBagStyle),
        isEquipped: w.scarfOrBagStyle !== 'none',
        swatchHex: w.scarfOrBagHex,
      };
    case 'footwear':
      return {
        styleValue: w.footwearStyle ?? 'none',
        styles: FOOTWEAR_STYLES,
        colorKey: 'footwearHex',
        patternKey: 'footwearPattern',
        styleKey: 'footwearStyle',
        summary: findLabel(FOOTWEAR_STYLES, w.footwearStyle ?? 'none'),
        isEquipped: (w.footwearStyle ?? 'none') !== 'none',
        swatchHex: w.footwearHex ?? '#5C4334',
      };
    case 'legwear': {
      const val = w.legwearStyle ?? 'none';
      const hex = w.legwearHex ?? '#EAE0D0';
      return {
        styleValue: val,
        styles: LEGWEAR_STYLES,
        colorKey: 'legwearHex',
        patternKey: null,
        styleKey: 'legwearStyle',
        summary: findLabel(LEGWEAR_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'wristwear': {
      const val = w.wristwearStyle ?? 'none';
      const hex = w.wristwearHex ?? '#6A4730';
      return {
        styleValue: val,
        styles: WRISTWEAR_STYLES,
        colorKey: 'wristwearHex',
        patternKey: null,
        styleKey: 'wristwearStyle',
        summary: findLabel(WRISTWEAR_STYLES, val),
        isEquipped: val !== 'none',
        swatchHex: hex,
      };
    }
    case 'woolBase':
      return {
        styleValue: null,
        styles: null,
        colorKey: 'woolBaseHex',
        patternKey: null,
        styleKey: null,
        summary: 'Pick a warm tone',
        isEquipped: true,
        swatchHex: w.woolBaseHex,
      };
    case 'feet':
      return {
        styleValue: null,
        styles: null,
        colorKey: 'feetTintHex',
        patternKey: null,
        styleKey: null,
        summary: 'Pick a foot color',
        isEquipped: true,
        swatchHex: w.feetTintHex,
      };
    case 'mainProp':
      return {
        styleValue: w.mainPropStyle,
        styles: PROP_STYLES,
        colorKey: null,
        patternKey: null,
        styleKey: 'mainPropStyle',
        summary: findLabel(PROP_STYLES, w.mainPropStyle),
        isEquipped: w.mainPropStyle !== 'none',
        swatchHex: '#E3B261',
      };
    case 'offHandProp':
      return {
        styleValue: w.offHandPropStyle,
        styles: PROP_STYLES,
        colorKey: null,
        patternKey: null,
        styleKey: 'offHandPropStyle',
        summary: findLabel(PROP_STYLES, w.offHandPropStyle),
        isEquipped: w.offHandPropStyle !== 'none',
        swatchHex: '#E3B261',
      };
  }
}

export const WardrobePanel = React.memo(function WardrobePanel({
  selectedSlotId,
  onSelectSlot,
  wardrobe,
  onUpdateWardrobe,
  onSelectBodyArchetype,
  activePresetId,
  customPresets,
  onApplyPreset,
  onStripAll,
  onOpenCatalog,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}: WardrobePanelProps) {
  const [category, setCategory] = useState<WardrobeCategoryId>('OUTFIT');
  const [showCastTray, setShowCastTray] = useState(false);
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [showFinishTray, setShowFinishTray] = useState(false);
  const [styleSearch, setStyleSearch] = useState('');
  const [activePaletteId, setActivePaletteId] = useState<SwatchPaletteId>('hearth_roast');

  useEffect(() => {
    setStyleSearch('');
  }, [selectedSlotId]);

  const allPresets = useMemo(() => [...CAST_PRESETS, ...customPresets], [customPresets]);
  const activePreset = useMemo(
    () => allPresets.find((p) => p.id === activePresetId) ?? null,
    [allPresets, activePresetId]
  );

  const currentCategoryDef = useMemo(() => {
    const found = WARDROBE_CATEGORIES.find((c) => c.slots.some((s) => s.id === selectedSlotId));
    return found ?? WARDROBE_CATEGORIES.find((c) => c.id === category) ?? WARDROBE_CATEGORIES[0];
  }, [selectedSlotId, category]);

  const activeCategory = currentCategoryDef.id;
  const slotMeta = getSlotMeta(selectedSlotId, wardrobe);
  const activeMedium: ColorMediumId = wardrobe.colorMedium ?? 'felted_wool';
  const activeMediumDef =
    COLOR_MEDIUMS.find((m) => m.id === activeMedium) ?? COLOR_MEDIUMS[0];

  const activePalette = useMemo(
    () => ARTIST_COLOR_PALETTES.find((p) => p.id === activePaletteId) ?? ARTIST_COLOR_PALETTES[0],
    [activePaletteId]
  );

  const hasEquippedItems = useMemo(
    () =>
      wardrobe.garmentStyle !== 'none' ||
      wardrobe.apronStyle !== 'none' ||
      wardrobe.scarfOrBagStyle !== 'none' ||
      (wardrobe.footwearStyle ?? 'none') !== 'none' ||
      wardrobe.hairBackStyle !== 'none' ||
      wardrobe.hairFrontStyle !== 'none' ||
      (wardrobe.hairSideStyle ?? 'none') !== 'none' ||
      (wardrobe.hairExtensionStyle ?? 'none') !== 'none' ||
      (wardrobe.hairAccessoryStyle ?? 'none') !== 'none' ||
      wardrobe.faceStyle !== 'none' ||
      wardrobe.eyewearStyle !== 'none' ||
      wardrobe.hatStyle !== 'none' ||
      wardrobe.mainPropStyle !== 'none' ||
      wardrobe.offHandPropStyle !== 'none',
    [wardrobe]
  );

  const handleSelectCategory = (nextCat: WardrobeCategoryId) => {
    setCategory(nextCat);
    const catDef = WARDROBE_CATEGORIES.find((c) => c.id === nextCat);
    if (catDef && !catDef.slots.some((s) => s.id === selectedSlotId)) {
      onSelectSlot(catDef.slots[0].id);
    }
  };

  const activeColorHex = slotMeta.colorKey ? String(wardrobe[slotMeta.colorKey]) : null;
  const activePattern = slotMeta.patternKey
    ? (wardrobe[slotMeta.patternKey] as VectorPatternId)
    : null;

  const filteredStyles = useMemo(() => {
    if (!slotMeta.styles) return null;
    const q = styleSearch.trim().toLowerCase();
    if (!q) return slotMeta.styles;
    return slotMeta.styles.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.id.toLowerCase().includes(q)
    );
  }, [slotMeta.styles, styleSearch]);

  const matchedSwatch = useMemo(() => {
    if (!activeColorHex) return null;
    const needle = activeColorHex.toLowerCase();
    for (const pal of ARTIST_COLOR_PALETTES) {
      const hit = pal.swatches.find((s) => s.hex.toLowerCase() === needle);
      if (hit) return hit;
    }
    return null;
  }, [activeColorHex]);

  const cleanSlotLabel = (slotId: WardrobeSlotId, fallback: string) =>
    FRIENDLY_SLOT_LABELS[slotId] ?? fallback.replace(/\s*\(L\d+\)/g, '').trim();

  const characterSwatch =
    wardrobe.apronStyle !== 'none'
      ? wardrobe.apronHex
      : wardrobe.garmentStyle !== 'none'
        ? wardrobe.garmentHex
        : wardrobe.woolBaseHex;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#111A1B]">
      {/* Compact Character Switcher + Catalog Trigger */}
      <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-white/[0.07] space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showCastTray}
            onClick={() => setShowCastTray((v) => !v)}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0A1112] hover:bg-[#152224] border border-white/[0.08] transition-colors text-left"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                style={{ backgroundColor: characterSwatch }}
              />
              <span className="text-xs font-semibold text-[#F7F1E5] truncate">
                {activePreset ? activePreset.label : 'Custom Character'}
              </span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#F7F1E5]/50 shrink-0 transition-transform ${
                showCastTray ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Collapsible Cast & Saved Presets Tray */}
        {showCastTray && (
          <div className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#F7F1E5]/50">
                Characters &amp; Saved Looks
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onStripAll();
                    setShowCastTray(false);
                  }}
                  disabled={!hasEquippedItems}
                  title="Clear all outfit, hair, and props"
                  className="flex items-center gap-1 text-[11px] font-medium text-[#F7F1E5]/60 hover:text-[#F29A7C] disabled:opacity-30 transition-colors whitespace-nowrap"
                >
                  <Eraser className="w-3 h-3" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setShowSavePreset((v) => !v)}
                  className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#A4E6DD] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  Save Look
                </button>
              </div>
            </div>

            {showSavePreset && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = newPresetName.trim();
                  if (!trimmed) return;
                  onSaveCustomPreset(trimmed);
                  setNewPresetName('');
                  setShowSavePreset(false);
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  aria-label="Custom preset name"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Name this look..."
                  autoFocus
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0A1112] border border-white/12 text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
                />
                <button
                  type="submit"
                  disabled={!newPresetName.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] disabled:opacity-40 text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
                >
                  Save
                </button>
              </form>
            )}

            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto studio-scroll pr-0.5">
              {allPresets.map((preset) => {
                const isActive = activePresetId === preset.id;
                const swatch =
                  preset.wardrobe.apronStyle !== 'none'
                    ? preset.wardrobe.apronHex
                    : preset.wardrobe.garmentStyle !== 'none'
                      ? preset.wardrobe.garmentHex
                      : preset.wardrobe.woolBaseHex;

                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[#D4603A]/20 text-[#F7F1E5] ring-1 ring-[#D4603A]/60'
                        : 'bg-white/[0.03] text-[#F7F1E5]/78 hover:bg-white/[0.07]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset);
                        setShowCastTray(false);
                      }}
                      title={preset.subtitle}
                      className="flex-1 flex items-center gap-2 text-left min-w-0"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: swatch }}
                      />
                      <span className="text-xs font-medium truncate">{preset.label}</span>
                    </button>
                    {preset.isCustom && (
                      <button
                        type="button"
                        aria-label={`Delete preset ${preset.label}`}
                        onClick={() => onDeleteCustomPreset(preset.id)}
                        className="p-1 rounded text-[#F7F1E5]/40 hover:text-[#F29A7C] hover:bg-white/5 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Balanced 4x2 Category Strip — 7 categories + Browse All */}
        <div
          role="tablist"
          aria-label="Outfit categories"
          className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0A1112]"
        >
          {CATEGORY_TABS.map(({ id, shortLabel, icon: Icon }) => {
            const isActive = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectCategory(id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-1.5 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#1C2C2E] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#52B3A6]' : ''}`} />
                <span className="truncate">{shortLabel}</span>
              </button>
            );
          })}
          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              title="See every item with pictures"
              className="flex items-center justify-center gap-1.5 py-1.5 px-1.5 rounded-md text-[11.5px] font-medium whitespace-nowrap text-[#7DD4C8] hover:text-[#A4E6DD] hover:bg-white/[0.05] transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">All</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Wardrobe Workspace */}
      <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
        {/* 1. Balanced 2-Column Item Selector */}
        {currentCategoryDef.slots.length > 1 && (
          <section className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {currentCategoryDef.slots.map((slot) => {
                const meta = getSlotMeta(slot.id, wardrobe);
                const isSelected = selectedSlotId === slot.id;
                const label = cleanSlotLabel(slot.id, slot.label);
                return (
                  <div
                    key={slot.id}
                    className={`flex items-center justify-between min-w-0 rounded-lg transition-colors ${
                      isSelected
                        ? 'bg-[#1C2C2E] text-[#F7F1E5] ring-1 ring-[#52B3A6]/60'
                        : 'bg-white/[0.03] text-[#F7F1E5]/74 hover:bg-white/[0.07] hover:text-[#F7F1E5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSlot(slot.id)}
                      className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-left"
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          meta.isEquipped ? 'border border-white/25' : 'border border-white/20 opacity-30'
                        }`}
                        style={{
                          backgroundColor: meta.isEquipped ? meta.swatchHex : 'transparent',
                        }}
                      />
                      <span className="truncate">{label}</span>
                    </button>
                    {meta.styleKey && meta.isEquipped && slot.id !== 'bodyArchetype' && (
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        title={`Remove ${label}`}
                        onClick={() =>
                          onUpdateWardrobe({ [meta.styleKey!]: 'none' } as Partial<CapsuleWardrobeConfig>)
                        }
                        className="pr-2 pl-1 py-2 text-[#F7F1E5]/35 hover:text-[#F29A7C] transition-colors shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. Style Designs Picker */}
        {filteredStyles && slotMeta.styles && slotMeta.styleKey && (
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F7F1E5]/90">
                {cleanSlotLabel(
                  selectedSlotId,
                  currentCategoryDef.slots.find((s) => s.id === selectedSlotId)?.label ?? 'Style'
                )}
              </span>
              <span className="text-[11px] text-[#F7F1E5]/48 truncate">{slotMeta.summary}</span>
            </div>

            {selectedSlotId === 'bodyArchetype' && (
              <p className="text-[11.5px] text-[#F7F1E5]/52 leading-relaxed">
                {BODY_ARCHETYPE_BY_ID[wardrobe.bodyArchetype ?? 'classic_bean']?.desc}
              </p>
            )}

            {slotMeta.styles.length > 10 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#F7F1E5]/35 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Filter designs"
                  value={styleSearch}
                  onChange={(e) => setStyleSearch(e.target.value)}
                  placeholder={`Search ${slotMeta.styles.length - 1} designs...`}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0A1112] border border-white/[0.08] text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto studio-scroll pr-0.5">
              {filteredStyles.map((opt) => {
                const isChosen = slotMeta.styleValue === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={
                      selectedSlotId === 'bodyArchetype'
                        ? BODY_ARCHETYPE_BY_ID[opt.id as BodyArchetypeId]?.desc
                        : undefined
                    }
                    onClick={() => {
                      if (selectedSlotId === 'bodyArchetype') {
                        onSelectBodyArchetype(opt.id as BodyArchetypeId);
                        return;
                      }
                      const patch: Partial<CapsuleWardrobeConfig> = {
                        [slotMeta.styleKey!]: opt.id,
                      };
                      if (opt.defaultColorHex && slotMeta.colorKey && opt.id !== 'none') {
                        (patch as Record<string, unknown>)[slotMeta.colorKey] = opt.defaultColorHex;
                      }
                      if (opt.defaultPattern && slotMeta.patternKey && opt.id !== 'none') {
                        (patch as Record<string, unknown>)[slotMeta.patternKey] = opt.defaultPattern;
                      }
                      onUpdateWardrobe(patch);
                    }}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs text-left transition-colors ${
                      isChosen
                        ? 'bg-[#52B3A6]/20 ring-1 ring-[#52B3A6]/75 text-[#F7F1E5] font-semibold'
                        : 'bg-white/[0.03] text-[#F7F1E5]/75 hover:bg-white/[0.07] hover:text-[#F7F1E5]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isChosen && <Check className="w-3.5 h-3.5 text-[#7DD4C8] shrink-0" />}
                  </button>
                );
              })}
              {filteredStyles.length === 0 && (
                <p className="col-span-2 py-4 text-center text-xs text-[#F7F1E5]/45">
                  No designs match “{styleSearch}”
                </p>
              )}
            </div>
          </section>
        )}

        {/* 3. Color & Fabric Texture */}
        {activeColorHex && slotMeta.colorKey && (
          <section className="space-y-3.5 pt-4 border-t border-white/[0.07]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-[#F7F1E5]/90">Color</span>
                  <span className="text-[11px] text-[#F7F1E5]/48 truncate">
                    {matchedSwatch ? matchedSwatch.name : 'Custom color'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label="Color set"
                    value={activePalette.id}
                    onChange={(e) => setActivePaletteId(e.target.value as SwatchPaletteId)}
                    className="px-2 py-1 rounded-md bg-[#0A1112] border border-white/[0.09] text-[11px] text-[#F7F1E5]/80 focus:outline-none focus:border-[#52B3A6]"
                  >
                    {ARTIST_COLOR_PALETTES.map((pal) => (
                      <option key={pal.id} value={pal.id}>
                        {pal.label}
                      </option>
                    ))}
                  </select>
                  <label
                    title="Pick any custom color"
                    className="flex items-center justify-center w-6 h-6 rounded-md border border-white/15 overflow-hidden cursor-pointer shrink-0"
                    style={{ backgroundColor: activeColorHex }}
                  >
                    <input
                      type="color"
                      aria-label="Custom color"
                      value={activeColorHex}
                      onChange={(e) =>
                        onUpdateWardrobe({
                          [slotMeta.colorKey!]: e.target.value,
                        } as Partial<CapsuleWardrobeConfig>)
                      }
                      className="opacity-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {activePalette.swatches.map((swatch) => {
                  const isSelected = activeColorHex.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={`${activePalette.id}-${swatch.hex}-${swatch.name}`}
                      type="button"
                      aria-label={`Color ${swatch.name}`}
                      title={swatch.name}
                      onClick={() =>
                        onUpdateWardrobe({
                          [slotMeta.colorKey!]: swatch.hex,
                        } as Partial<CapsuleWardrobeConfig>)
                      }
                      className={`h-7 rounded-md border transition-transform ${
                        isSelected
                          ? 'border-[#F7F1E5] scale-110 ring-2 ring-[#52B3A6]'
                          : 'border-white/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>

              {activePalette.recommendedMedium !== activeMedium && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#F7F1E5]/48">
                  <span className="truncate">
                    Pairs well with{' '}
                    {COLOR_MEDIUMS.find((m) => m.id === activePalette.recommendedMedium)?.label}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWardrobe({ colorMedium: activePalette.recommendedMedium })
                    }
                    className="text-[#7DD4C8] hover:underline whitespace-nowrap shrink-0 font-medium"
                  >
                    Match style
                  </button>
                </div>
              )}
            </div>

            {activePattern && slotMeta.patternKey && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-[#F7F1E5]/52">Material</div>
                <div className="grid grid-cols-5 gap-1">
                  {VECTOR_PATTERNS.map((pat) => {
                    const active = activePattern === pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        title={`${pat.label} — ${pat.desc}`}
                        onClick={() =>
                          onUpdateWardrobe({
                            [slotMeta.patternKey!]: pat.id,
                          } as Partial<CapsuleWardrobeConfig>)
                        }
                        className={`py-1.5 px-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1D2E30] text-[#F7F1E5] ring-1 ring-[#52B3A6]/60'
                            : 'bg-white/[0.03] text-[#F7F1E5]/58 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                        }`}
                      >
                        {pat.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 4. Collapsible Finish, Wool Base & Outline Ink (progressive disclosure) */}
        <section className="pt-4 border-t border-white/[0.07]">
          <button
            type="button"
            aria-expanded={showFinishTray}
            onClick={() => setShowFinishTray((v) => !v)}
            className="w-full flex items-center justify-between gap-2 py-1 text-left text-xs font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Paintbrush className="w-3.5 h-3.5 text-[#52B3A6]" />
              <span>Art Style &amp; Colors</span>
            </span>
            <span className="flex items-center gap-2 text-[11px] text-[#F7F1E5]/48">
              <span className="truncate max-w-[110px]">{activeMediumDef.shortLabel}</span>
              <span
                className="w-3 h-3 rounded-full border border-white/25"
                style={{ backgroundColor: wardrobe.woolBaseHex }}
              />
              {showFinishTray ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showFinishTray && (
            <div className="space-y-4 pt-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#F7F1E5]/55">Art Style</span>
                  <span className="text-[#F7F1E5]/75">{activeMediumDef.label}</span>
                </div>
                <div
                  role="group"
                  aria-label="Art style"
                  className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0A1112]"
                >
                  {COLOR_MEDIUMS.map((m) => {
                    const active = activeMedium === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        title={`${m.label} — ${m.desc}`}
                        onClick={() => onUpdateWardrobe({ colorMedium: m.id })}
                        className={`py-1.5 px-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#1D2E30] text-[#F7F1E5]'
                            : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                        }`}
                      >
                        {m.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#F7F1E5]/55">
                  <span>Skin &amp; Fur Color</span>
                  <label className="flex items-center gap-1.5 cursor-pointer hover:text-[#F7F1E5]">
                    <span>Custom</span>
                    <input
                      type="color"
                      aria-label="Custom skin color"
                      value={wardrobe.woolBaseHex}
                      onChange={(e) => onUpdateWardrobe({ woolBaseHex: e.target.value })}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {WOOL_BASE_SWATCHES.map((tone) => {
                    const selected =
                      wardrobe.woolBaseHex.toLowerCase() === tone.hex.toLowerCase();
                    return (
                      <button
                        key={tone.hex}
                        type="button"
                        title={tone.name}
                        aria-label={`Skin color ${tone.name}`}
                        onClick={() =>
                          onUpdateWardrobe({ woolBaseHex: tone.hex, feetTintHex: tone.feetHex })
                        }
                        className={`h-6 rounded-md border transition-transform ${
                          selected
                            ? 'border-[#F7F1E5] ring-2 ring-[#52B3A6] scale-105'
                            : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: tone.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-[auto_1fr] items-center gap-3">
                <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0A1112] border border-white/[0.08] text-xs cursor-pointer">
                  <span className="text-[#F7F1E5]/75">Outline</span>
                  <input
                    type="color"
                    aria-label="Outline color"
                    value={wardrobe.inkHex}
                    onChange={(e) => onUpdateWardrobe({ inkHex: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <StudioSlider
                  label="Line Thickness"
                  ariaLabel="Line thickness"
                  value={wardrobe.inkWidth}
                  defaultValue={UNCLAD_WARDROBE.inkWidth}
                  min={1.4}
                  max={3.4}
                  step={0.1}
                  formatValue={(v) => `${Math.round(((v - 1.4) / 2.0) * 100)}%`}
                  onChange={(v) => onUpdateWardrobe({ inkWidth: v })}
                  compact
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
});
