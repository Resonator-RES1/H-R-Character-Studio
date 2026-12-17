import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  Footprints,
  Link2,
  Link2Off,
  Palette,
  Plus,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  LIMB_SYMMETRY_PAIRS,
  QUICK_CAFE_CAST_PRESETS,
  SKIN_TEMPLATE_REGISTRY,
  STUDIO_COLOR_SWATCHES,
  VECTOR_PATTERNS,
  WARDROBE_CATEGORIES,
} from './constants';
import { StudioSlider } from './StudioSlider';
import type {
  BoneSlotId,
  CharacterSkinSlotConfig,
  CharacterSkinState,
  QuickCafeCastPreset,
  VectorPatternId,
  WardrobeCategoryId,
} from './types';

interface WardrobePanelProps {
  selectedSlotId: BoneSlotId;
  onSelectSlot: (slotId: BoneSlotId) => void;
  characterSkinState: CharacterSkinState;
  onUpdateSlot: (
    slotId: BoneSlotId,
    patch: Partial<CharacterSkinSlotConfig>,
    mirrorSymmetry: boolean
  ) => void;
  onBatchUpdateSlots: (
    updates: Partial<Record<BoneSlotId, Partial<CharacterSkinSlotConfig>>>
  ) => void;
  onUpdateInk: (patch: Partial<Pick<CharacterSkinState, 'inkHex' | 'inkWidth'>>) => void;
  customPresets: QuickCafeCastPreset[];
  onApplyCastPreset: (preset: QuickCafeCastPreset) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

type PairedLimbGroup = 'SLEEVES' | 'TROUSERS' | 'FOOTWEAR';

const SKIN_TONE_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Porcelain', hex: '#F4E7D8' },
  { name: 'Warm Cream', hex: '#F1D9BE' },
  { name: 'Honey Biscuit', hex: '#E1BC96' },
  { name: 'Caramel', hex: '#C69168' },
  { name: 'Espresso', hex: '#8F5E42' },
  { name: 'Greyscale', hex: '#D8DCE0' },
];

const CATEGORY_TABS: {
  id: WardrobeCategoryId;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'HEAD_HAIR', shortLabel: 'Hair', icon: Sparkles },
  { id: 'FACE', shortLabel: 'Face', icon: Smile },
  { id: 'OUTFIT', shortLabel: 'Outfit', icon: Shirt },
  { id: 'LIMBS_SHOES', shortLabel: 'Limbs', icon: Footprints },
  { id: 'PROPS', shortLabel: 'Props', icon: Coffee },
];

const PATTERN_SHORT_LABELS: Record<VectorPatternId, string> = {
  flat_matte: 'Matte',
  ribbed_knit: 'Knit',
  striped_cotton: 'Stripes',
  woven_canvas: 'Canvas',
  soft_wool: 'Wool',
};

const SLEEVE_SLOTS: BoneSlotId[] = [
  'slot_near_sleeve_upper',
  'slot_far_sleeve_upper',
  'slot_near_sleeve_lower',
  'slot_far_sleeve_lower',
];
const TROUSER_SLOTS: BoneSlotId[] = [
  'slot_near_leg_upper',
  'slot_far_leg_upper',
  'slot_near_leg_lower',
  'slot_far_leg_lower',
];
const FOOTWEAR_SLOTS: BoneSlotId[] = ['slot_near_shoe', 'slot_far_shoe'];

function inferPairedLimbGroup(slotId: BoneSlotId): PairedLimbGroup {
  if (SLEEVE_SLOTS.includes(slotId)) return 'SLEEVES';
  if (TROUSER_SLOTS.includes(slotId)) return 'TROUSERS';
  return 'FOOTWEAR';
}

export const WardrobePanel = React.memo(function WardrobePanel({
  selectedSlotId,
  onSelectSlot,
  characterSkinState,
  onUpdateSlot,
  onBatchUpdateSlots,
  onUpdateInk,
  customPresets,
  onApplyCastPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}: WardrobePanelProps) {
  const [category, setCategory] = useState<WardrobeCategoryId>('OUTFIT');
  const [syncLimbSymmetry, setSyncLimbSymmetry] = useState<boolean>(true);
  const [splitLimbParts, setSplitLimbParts] = useState<boolean>(false);
  const [syncHairColor, setSyncHairColor] = useState<boolean>(true);
  const [showSavePreset, setShowSavePreset] = useState<boolean>(false);
  const [newPresetName, setNewPresetName] = useState<string>('');
  const [showBaseControls, setShowBaseControls] = useState<boolean>(false);

  const allPresets = useMemo(
    () => [...QUICK_CAFE_CAST_PRESETS, ...customPresets],
    [customPresets]
  );

  // Sync category whenever user clicks directly on a puppet body part on stage
  const currentCategoryDef = useMemo(() => {
    const found = WARDROBE_CATEGORIES.find((c) => c.slots.some((s) => s.id === selectedSlotId));
    return found ?? WARDROBE_CATEGORIES.find((c) => c.id === category) ?? WARDROBE_CATEGORIES[0];
  }, [selectedSlotId, category]);

  const activeCategory = currentCategoryDef.id;
  const activeSlotConfig = characterSkinState.slots[selectedSlotId];
  const isBaseStructuralSlot =
    selectedSlotId === 'slot_head_base' || selectedSlotId === 'slot_torso_base';
  const hasSymmetryPartner = Boolean(LIMB_SYMMETRY_PAIRS[selectedSlotId]);
  const isHairSlot =
    selectedSlotId === 'slot_hair_front' || selectedSlotId === 'slot_hair_back';
  const isPairedLimbView = activeCategory === 'LIMBS_SHOES' && !splitLimbParts;
  const activeLimbGroup = inferPairedLimbGroup(selectedSlotId);

  const compatibleTemplates = useMemo(() => {
    return Object.values(SKIN_TEMPLATE_REGISTRY).filter(
      (tpl) =>
        tpl.id === activeSlotConfig.templateId ||
        (!isBaseStructuralSlot &&
          (tpl.compatibleSlots === 'ALL' || tpl.compatibleSlots.includes(selectedSlotId)))
    );
  }, [activeSlotConfig.templateId, isBaseStructuralSlot, selectedSlotId]);

  const handleSelectCategory = (nextCat: WardrobeCategoryId) => {
    setCategory(nextCat);
    const catDef = WARDROBE_CATEGORIES.find((c) => c.id === nextCat);
    if (catDef && !catDef.slots.some((s) => s.id === selectedSlotId)) {
      onSelectSlot(catDef.slots[0].id);
    }
  };

  // Current paired limb summary for Sleeves / Trousers / Footwear
  const sleeveMode: 'none' | 'short' | 'long' = useMemo(() => {
    const up = characterSkinState.slots.slot_near_sleeve_upper.templateId;
    const lo = characterSkinState.slots.slot_near_sleeve_lower.templateId;
    if (up === 'none' && lo === 'none') return 'none';
    if (lo === 'none') return 'short';
    return 'long';
  }, [characterSkinState.slots]);

  const trouserMode: 'none' | 'shorts' | 'full' = useMemo(() => {
    const up = characterSkinState.slots.slot_near_leg_upper.templateId;
    const lo = characterSkinState.slots.slot_near_leg_lower.templateId;
    if (up === 'none' && lo === 'none') return 'none';
    if (lo === 'none') return 'shorts';
    return 'full';
  }, [characterSkinState.slots]);

  const footwearTemplateId = characterSkinState.slots.slot_near_shoe.templateId;

  const applyPairedLimbStyle = (group: PairedLimbGroup, mode: string) => {
    if (group === 'SLEEVES') {
      const currentColor = characterSkinState.slots.slot_near_sleeve_upper.colorHex;
      const currentPattern = characterSkinState.slots.slot_near_sleeve_upper.patternId;
      const upTpl = mode === 'none' ? 'none' : 'tpl_chibi_sleeve_upper_cuff';
      const loTpl = mode === 'long' ? 'tpl_chibi_sleeve_lower_cuff' : 'none';
      const patchBase =
        mode === 'none'
          ? {}
          : {
              colorHex:
                characterSkinState.slots.slot_near_sleeve_upper.templateId === 'none'
                  ? '#F7F1E5'
                  : currentColor,
              patternId:
                characterSkinState.slots.slot_near_sleeve_upper.templateId === 'none'
                  ? ('ribbed_knit' as VectorPatternId)
                  : currentPattern,
            };
      onBatchUpdateSlots({
        slot_near_sleeve_upper: { templateId: upTpl, ...patchBase },
        slot_far_sleeve_upper: { templateId: upTpl, ...patchBase },
        slot_near_sleeve_lower: { templateId: loTpl, ...patchBase },
        slot_far_sleeve_lower: { templateId: loTpl, ...patchBase },
      });
    } else if (group === 'TROUSERS') {
      const currentColor = characterSkinState.slots.slot_near_leg_upper.colorHex;
      const currentPattern = characterSkinState.slots.slot_near_leg_upper.patternId;
      const upTpl = mode === 'none' ? 'none' : 'tpl_chibi_leg_upper_drape';
      const loTpl = mode === 'full' ? 'tpl_chibi_leg_lower_cuff' : 'none';
      const patchBase =
        mode === 'none'
          ? {}
          : {
              colorHex:
                characterSkinState.slots.slot_near_leg_upper.templateId === 'none'
                  ? '#6E5341'
                  : currentColor,
              patternId:
                characterSkinState.slots.slot_near_leg_upper.templateId === 'none'
                  ? ('woven_canvas' as VectorPatternId)
                  : currentPattern,
            };
      onBatchUpdateSlots({
        slot_near_leg_upper: { templateId: upTpl, ...patchBase },
        slot_far_leg_upper: { templateId: upTpl, ...patchBase },
        slot_near_leg_lower: { templateId: loTpl, ...patchBase },
        slot_far_leg_lower: { templateId: loTpl, ...patchBase },
      });
    } else {
      const tpl = SKIN_TEMPLATE_REGISTRY[mode];
      const patch: Partial<CharacterSkinSlotConfig> = {
        templateId: mode,
        ...(tpl?.defaultColorHex ? { colorHex: tpl.defaultColorHex } : {}),
        ...(tpl?.defaultPatternId ? { patternId: tpl.defaultPatternId } : {}),
      };
      onBatchUpdateSlots({
        slot_near_shoe: patch,
        slot_far_shoe: patch,
      });
    }
  };

  // Unified color / pattern / scale updater honoring Paired Limbs & Sync Hair Color
  const applyAppearancePatch = (patch: Partial<CharacterSkinSlotConfig>) => {
    if (isPairedLimbView) {
      const targets =
        activeLimbGroup === 'SLEEVES'
          ? SLEEVE_SLOTS
          : activeLimbGroup === 'TROUSERS'
            ? TROUSER_SLOTS
            : FOOTWEAR_SLOTS;
      const batch: Partial<Record<BoneSlotId, Partial<CharacterSkinSlotConfig>>> = {};
      targets.forEach((id) => {
        batch[id] = patch;
      });
      onBatchUpdateSlots(batch);
      return;
    }

    if (isHairSlot && syncHairColor && patch.colorHex) {
      onBatchUpdateSlots({
        slot_hair_front: patch,
        slot_hair_back: patch,
      });
      return;
    }

    onUpdateSlot(selectedSlotId, patch, syncLimbSymmetry && hasSymmetryPartner);
  };

  const applySkinTone = (hex: string) => {
    onBatchUpdateSlots({
      slot_head_base: { colorHex: hex },
      slot_torso_base: { colorHex: hex },
    });
  };

  const skinColorHex = characterSkinState.slots.slot_head_base.colorHex;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* ================================================================ */}
        {/* 1. QUICK CAST PRESETS (Always 1 click away)                      */}
        {/* ================================================================ */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#F7F1E5]/85">Cast Presets</h2>
            <button
              type="button"
              onClick={() => setShowSavePreset((v) => !v)}
              className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#A4E6DD] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Look
            </button>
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
                placeholder="Name your character..."
                autoFocus
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#0E1617] border border-white/12 text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
              />
              <button
                type="submit"
                disabled={!newPresetName.trim()}
                className="px-3 py-1.5 rounded-md bg-[#D4603A] hover:bg-[#DF6D47] disabled:opacity-40 text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                Save
              </button>
            </form>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {allPresets.map((preset) => {
              const isActive =
                characterSkinState.slots.slot_hair_back.templateId ===
                  preset.slots.slot_hair_back?.templateId &&
                characterSkinState.slots.slot_top_garment.templateId ===
                  preset.slots.slot_top_garment?.templateId &&
                characterSkinState.slots.slot_headwear.templateId ===
                  preset.slots.slot_headwear?.templateId;

              const accentSwatch =
                preset.slots.slot_top_garment?.colorHex ||
                preset.slots.slot_headwear?.colorHex ||
                '#F4E7D8';

              return (
                <div
                  key={preset.id}
                  className={`last:odd:col-span-2 group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border transition-colors duration-75 ${
                    isActive
                      ? 'bg-[#D4603A]/16 border-[#D4603A]/75 text-[#F7F1E5]'
                      : 'bg-[#0E1617]/70 border-white/[0.07] text-[#F7F1E5]/80 hover:bg-[#192627] hover:border-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onApplyCastPreset(preset)}
                    className="flex-1 flex items-center gap-2 text-left min-w-0"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: accentSwatch }}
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
        </section>

        {/* ================================================================ */}
        {/* 2. SKIN TONE & INK QUICK TRAY (Collapsible, 1-click sync)        */}
        {/* ================================================================ */}
        <section className="pt-4 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => setShowBaseControls((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left py-1 text-xs font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-[#52B3A6]" />
              Skin Tone &amp; Outline Ink
            </span>
            <span className="flex items-center gap-2 text-[11px] text-[#F7F1E5]/50">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/25"
                style={{ backgroundColor: skinColorHex }}
              />
              <span className="font-mono tabular-nums">
                {characterSkinState.inkWidth.toFixed(1)}px
              </span>
              {showBaseControls ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showBaseControls && (
            <div className="mt-3 space-y-3.5 pt-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#F7F1E5]/60">
                  <span>Skin Tone (Head &amp; Body)</span>
                  <span className="font-mono tabular-nums">{skinColorHex.toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {SKIN_TONE_SWATCHES.map((tone) => {
                    const selected = skinColorHex.toLowerCase() === tone.hex.toLowerCase();
                    return (
                      <button
                        key={tone.hex}
                        type="button"
                        title={tone.name}
                        aria-label={`Skin tone ${tone.name}`}
                        onClick={() => applySkinTone(tone.hex)}
                        className={`flex-1 h-7 rounded-md border transition-transform ${
                          selected
                            ? 'border-[#F7F1E5] ring-2 ring-[#52B3A6] scale-105'
                            : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: tone.hex }}
                      />
                    );
                  })}
                  <label
                    title="Custom skin color"
                    className="h-7 w-8 rounded-md bg-[#0E1617] border border-white/15 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <input
                      type="color"
                      aria-label="Custom skin tone"
                      value={skinColorHex}
                      onChange={(e) => applySkinTone(e.target.value)}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-[auto_1fr] items-center gap-3">
                <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0E1617] border border-white/10 text-xs cursor-pointer">
                  <span className="text-[#F7F1E5]/75">Ink</span>
                  <input
                    type="color"
                    aria-label="Global outline ink color"
                    value={characterSkinState.inkHex}
                    onChange={(e) => onUpdateInk({ inkHex: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <StudioSlider
                  label="Outline Weight"
                  ariaLabel="Global ink stroke width"
                  value={characterSkinState.inkWidth}
                  defaultValue={2.3}
                  min={1.4}
                  max={3.4}
                  step={0.1}
                  formatValue={(v) => `${v.toFixed(1)}px`}
                  onChange={(v) => onUpdateInk({ inkWidth: v })}
                  compact
                />
              </div>
            </div>
          )}
        </section>

        {/* ================================================================ */}
        {/* 3. CATEGORY SELECTOR (5 tactile icon tabs)                       */}
        {/* ================================================================ */}
        <section className="space-y-3 pt-4 border-t border-white/[0.07]">
          <div
            role="tablist"
            aria-label="Wardrobe categories"
            className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0E1617] border border-white/[0.06]"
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
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1D2E30] text-[#F7F1E5] shadow-xs'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]/90'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#52B3A6]' : ''}`} />
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* ============================================================== */}
          {/* 4. BODY SLOTS (Smart Paired for Limbs, 1-click Clear)          */}
          {/* ============================================================== */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">
                {isPairedLimbView ? 'Limb Set' : 'Equipped Parts'}
              </span>

              {activeCategory === 'LIMBS_SHOES' && (
                <button
                  type="button"
                  onClick={() => setSplitLimbParts((v) => !v)}
                  className="text-[11px] font-medium text-[#7DD4C8] hover:underline whitespace-nowrap"
                >
                  {splitLimbParts ? 'Back to Simple Sets' : 'Individual Parts'}
                </button>
              )}

              {activeCategory === 'LIMBS_SHOES' && splitLimbParts && hasSymmetryPartner && (
                <button
                  type="button"
                  onClick={() => setSyncLimbSymmetry((v) => !v)}
                  className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded transition-colors ${
                    syncLimbSymmetry
                      ? 'bg-[#52B3A6]/20 text-[#7DD4C8]'
                      : 'text-[#F7F1E5]/50 hover:text-[#F7F1E5]'
                  }`}
                >
                  {syncLimbSymmetry ? (
                    <Link2 className="w-3 h-3" />
                  ) : (
                    <Link2Off className="w-3 h-3" />
                  )}
                  Mirror L/R
                </button>
              )}

              {isHairSlot && (
                <button
                  type="button"
                  onClick={() => setSyncHairColor((v) => !v)}
                  className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded transition-colors ${
                    syncHairColor
                      ? 'bg-[#52B3A6]/20 text-[#7DD4C8]'
                      : 'text-[#F7F1E5]/50 hover:text-[#F7F1E5]'
                  }`}
                  title="Keep front fringe and back hair color matched"
                >
                  {syncHairColor ? (
                    <Link2 className="w-3 h-3" />
                  ) : (
                    <Link2Off className="w-3 h-3" />
                  )}
                  Match Hair Color
                </button>
              )}
            </div>

            {isPairedLimbView ? (
              <div className="space-y-1">
                {(
                  [
                    {
                      group: 'SLEEVES' as const,
                      label: 'Sleeves (Both Arms)',
                      repSlot: 'slot_near_sleeve_upper' as BoneSlotId,
                      summary:
                        sleeveMode === 'long'
                          ? 'Long Sleeves'
                          : sleeveMode === 'short'
                            ? 'Short Sleeves'
                            : 'Bare Arms',
                      color: characterSkinState.slots.slot_near_sleeve_upper.colorHex,
                      equipped: sleeveMode !== 'none',
                    },
                    {
                      group: 'TROUSERS' as const,
                      label: 'Trousers (Both Legs)',
                      repSlot: 'slot_near_leg_upper' as BoneSlotId,
                      summary:
                        trouserMode === 'full'
                          ? 'Full Trousers'
                          : trouserMode === 'shorts'
                            ? 'Shorts'
                            : 'Bare Legs',
                      color: characterSkinState.slots.slot_near_leg_upper.colorHex,
                      equipped: trouserMode !== 'none',
                    },
                    {
                      group: 'FOOTWEAR' as const,
                      label: 'Footwear (Both Feet)',
                      repSlot: 'slot_near_shoe' as BoneSlotId,
                      summary:
                        SKIN_TEMPLATE_REGISTRY[footwearTemplateId]?.shortLabel ?? 'Bare Clogs',
                      color: characterSkinState.slots.slot_near_shoe.colorHex,
                      equipped: footwearTemplateId !== 'none',
                    },
                  ] as const
                ).map((item) => {
                  const isSelected = activeLimbGroup === item.group;
                  return (
                    <div
                      key={item.group}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#1D2E30] border-[#52B3A6]/65 text-[#F7F1E5]'
                          : 'bg-[#0E1617]/60 border-transparent hover:border-white/10 text-[#F7F1E5]/80 hover:bg-[#182526]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSlot(item.repSlot)}
                        className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-xs font-medium truncate">{item.label}</span>
                        </span>
                        <span className="text-[11px] text-[#F7F1E5]/50 shrink-0">
                          {item.summary}
                        </span>
                      </button>
                      {item.equipped && (
                        <button
                          type="button"
                          aria-label={`Remove ${item.label}`}
                          title={`Clear ${item.label}`}
                          onClick={() => applyPairedLimbStyle(item.group, 'none')}
                          className="p-1 rounded text-[#F7F1E5]/40 hover:text-[#F29A7C] hover:bg-white/5 shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-1">
                {currentCategoryDef.slots
                  .filter(
                    (slot) =>
                      // Hide redundant base structural slots from everyday wardrobe list (Skin Tone bar handles them cleanly!)
                      slot.id !== 'slot_head_base' && slot.id !== 'slot_torso_base'
                  )
                  .map((slot) => {
                    const cfg = characterSkinState.slots[slot.id];
                    const tpl = SKIN_TEMPLATE_REGISTRY[cfg.templateId];
                    const isSelected = selectedSlotId === slot.id;
                    const isEquipped = cfg.templateId !== 'none';
                    return (
                      <div
                        key={slot.id}
                        className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-lg border transition-colors ${
                          isSelected
                            ? 'bg-[#1D2E30] border-[#52B3A6]/65 text-[#F7F1E5]'
                            : 'bg-[#0E1617]/60 border-transparent hover:border-white/10 text-[#F7F1E5]/80 hover:bg-[#182526]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectSlot(slot.id)}
                          className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                              style={{
                                backgroundColor: isEquipped ? cfg.colorHex : 'transparent',
                              }}
                            />
                            <span className="text-xs font-medium truncate">{slot.label}</span>
                          </span>
                          <span className="text-[11px] text-[#F7F1E5]/50 shrink-0 truncate max-w-[92px]">
                            {tpl ? tpl.shortLabel : 'None'}
                          </span>
                        </button>
                        {isEquipped && (
                          <button
                            type="button"
                            aria-label={`Remove ${slot.label}`}
                            title={`Remove ${slot.label}`}
                            onClick={() =>
                              onUpdateSlot(
                                slot.id,
                                { templateId: 'none' },
                                syncLimbSymmetry && Boolean(LIMB_SYMMETRY_PAIRS[slot.id])
                              )
                            }
                            className="p-1 rounded text-[#F7F1E5]/40 hover:text-[#F29A7C] hover:bg-white/5 shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* 5. STYLE PICKER                                                */}
          {/* ============================================================== */}
          {isPairedLimbView ? (
            <div className="space-y-2 pt-3 border-t border-white/[0.07]">
              <div className="text-[11px] font-medium text-[#F7F1E5]/55">Style</div>
              {activeLimbGroup === 'SLEEVES' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Bare Arms' },
                      { id: 'short', label: 'Short' },
                      { id: 'long', label: 'Long' },
                    ] as const
                  ).map((opt) => {
                    const active = sleeveMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPairedLimbStyle('SLEEVES', opt.id)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#52B3A6]/20 border-[#52B3A6] text-[#F7F1E5]'
                            : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-[#192627]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeLimbGroup === 'TROUSERS' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Bare Legs' },
                      { id: 'shorts', label: 'Shorts' },
                      { id: 'full', label: 'Full Pants' },
                    ] as const
                  ).map((opt) => {
                    const active = trouserMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPairedLimbStyle('TROUSERS', opt.id)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#52B3A6]/20 border-[#52B3A6] text-[#F7F1E5]'
                            : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-[#192627]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeLimbGroup === 'FOOTWEAR' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Bare Clogs' },
                      { id: 'tpl_chibi_boot_overlay', label: 'Boots' },
                      { id: 'tpl_chibi_sneaker_overlay', label: 'Sneakers' },
                    ] as const
                  ).map((opt) => {
                    const active = footwearTemplateId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPairedLimbStyle('FOOTWEAR', opt.id)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#52B3A6]/20 border-[#52B3A6] text-[#F7F1E5]'
                            : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-[#192627]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            !isBaseStructuralSlot && (
              <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                <div className="text-[11px] font-medium text-[#F7F1E5]/55">Style</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {compatibleTemplates.map((tpl) => {
                    const isChosen = activeSlotConfig.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          onUpdateSlot(
                            selectedSlotId,
                            {
                              templateId: tpl.id,
                              ...(tpl.defaultColorHex && !isHairSlot
                                ? { colorHex: tpl.defaultColorHex }
                                : {}),
                              ...(tpl.defaultPatternId ? { patternId: tpl.defaultPatternId } : {}),
                            },
                            syncLimbSymmetry && hasSymmetryPartner
                          )
                        }
                        className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs text-left transition-colors border ${
                          isChosen
                            ? 'bg-[#52B3A6]/20 border-[#52B3A6] text-[#F7F1E5] font-semibold'
                            : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/75 hover:bg-[#192627] hover:text-[#F7F1E5]'
                        }`}
                      >
                        <span className="truncate">{tpl.shortLabel}</span>
                        {isChosen && <Check className="w-3.5 h-3.5 text-[#7DD4C8] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {/* ============================================================== */}
          {/* 6. COLOR, FABRIC TEXTURE & SCALE                               */}
          {/* ============================================================== */}
          <div className="space-y-3.5 pt-3 border-t border-white/[0.07]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#F7F1E5]/55">Color</span>
                <label className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#F7F1E5]/65 cursor-pointer hover:text-[#F7F1E5]">
                  <span>{activeSlotConfig.colorHex.toUpperCase()}</span>
                  <input
                    type="color"
                    aria-label="Custom slot color"
                    value={activeSlotConfig.colorHex}
                    onChange={(e) => applyAppearancePatch({ colorHex: e.target.value })}
                    className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {STUDIO_COLOR_SWATCHES.map((swatch) => {
                  const isSelected =
                    activeSlotConfig.colorHex.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      aria-label={`Color ${swatch.name}`}
                      title={swatch.name}
                      onClick={() => applyAppearancePatch({ colorHex: swatch.hex })}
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
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[#F7F1E5]/55">Fabric Texture</div>
              <div className="grid grid-cols-5 gap-1">
                {VECTOR_PATTERNS.map((pat) => {
                  const active = activeSlotConfig.patternId === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      title={`${pat.label} — ${pat.desc}`}
                      onClick={() => applyAppearancePatch({ patternId: pat.id })}
                      className={`py-1.5 px-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#1D2E30] border-[#52B3A6]/70 text-[#F7F1E5]'
                          : 'bg-[#0E1617]/75 border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {PATTERN_SHORT_LABELS[pat.id]}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedSlotId !== 'slot_head_base' && (
              <StudioSlider
                label="Part Scale"
                ariaLabel="Slot Scale"
                value={activeSlotConfig.scale}
                defaultValue={1.0}
                min={0.8}
                max={1.25}
                step={0.01}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => applyAppearancePatch({ scale: v })}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
});
