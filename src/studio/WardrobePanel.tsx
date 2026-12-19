import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  Eraser,
  Footprints,
  Palette,
  Plus,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  APRON_STYLES,
  CAST_PRESETS,
  EYEWEAR_STYLES,
  FACE_STYLES,
  GARMENT_STYLES,
  HAIR_BACK_STYLES,
  HAIR_FRONT_STYLES,
  HAT_STYLES,
  PROP_STYLES,
  SCARF_BAG_STYLES,
  STUDIO_COLOR_SWATCHES,
  UNCLAD_WARDROBE,
  VECTOR_PATTERNS,
  WARDROBE_CATEGORIES,
  WOOL_BASE_SWATCHES,
} from './constants';
import { StudioSlider } from './StudioSlider';
import type {
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  StyleOptionDef,
  VectorPatternId,
  WardrobeCategoryId,
  WardrobeSlotId,
} from './types';

interface WardrobePanelProps {
  selectedSlotId: WardrobeSlotId;
  onSelectSlot: (slotId: WardrobeSlotId) => void;
  wardrobe: CapsuleWardrobeConfig;
  onUpdateWardrobe: (patch: Partial<CapsuleWardrobeConfig>) => void;
  activePresetId: string | null;
  customPresets: CapsuleRigPreset[];
  onApplyPreset: (preset: CapsuleRigPreset) => void;
  onStripAll: () => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

const CATEGORY_TABS: {
  id: WardrobeCategoryId;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'HAIR', shortLabel: 'Hair', icon: Sparkles },
  { id: 'FACE', shortLabel: 'Face', icon: Smile },
  { id: 'OUTFIT', shortLabel: 'Outfit', icon: Shirt },
  { id: 'BASE_NUBS', shortLabel: 'Base & Nubs', icon: Footprints },
  { id: 'PROPS', shortLabel: 'Props', icon: Coffee },
];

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
    case 'woolBase':
      return {
        styleValue: null,
        styles: null,
        colorKey: 'woolBaseHex',
        patternKey: null,
        styleKey: null,
        summary: w.woolBaseHex.toUpperCase(),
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
        summary: w.feetTintHex.toUpperCase(),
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
  activePresetId,
  customPresets,
  onApplyPreset,
  onStripAll,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}: WardrobePanelProps) {
  const [category, setCategory] = useState<WardrobeCategoryId>('OUTFIT');
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [showWoolTray, setShowWoolTray] = useState(false);

  const allPresets = useMemo(() => [...CAST_PRESETS, ...customPresets], [customPresets]);

  const currentCategoryDef = useMemo(() => {
    const found = WARDROBE_CATEGORIES.find((c) => c.slots.some((s) => s.id === selectedSlotId));
    return found ?? WARDROBE_CATEGORIES.find((c) => c.id === category) ?? WARDROBE_CATEGORIES[0];
  }, [selectedSlotId, category]);

  const activeCategory = currentCategoryDef.id;
  const slotMeta = getSlotMeta(selectedSlotId, wardrobe);

  const hasEquippedItems = useMemo(
    () =>
      wardrobe.garmentStyle !== 'none' ||
      wardrobe.apronStyle !== 'none' ||
      wardrobe.scarfOrBagStyle !== 'none' ||
      wardrobe.hairBackStyle !== 'none' ||
      wardrobe.hairFrontStyle !== 'none' ||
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

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* 1. HEARTH & ROAST CAST PRESETS */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#F7F1E5]/85">Cast Presets</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onStripAll}
                disabled={!hasEquippedItems}
                title="Strip all hair, face, clothes, headwear, and props"
                className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 bg-[#0E1617]/80 hover:border-[#F29A7C]/60 hover:text-[#F29A7C] disabled:opacity-35 disabled:pointer-events-none text-[11px] font-medium text-[#F7F1E5]/75 transition-colors whitespace-nowrap"
              >
                <Eraser className="w-3 h-3" />
                Strip All
              </button>
              <button
                type="button"
                onClick={() => setShowSavePreset((v) => !v)}
                className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#A4E6DD] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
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
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border transition-colors duration-75 ${
                    isActive
                      ? 'bg-[#D4603A]/16 border-[#D4603A]/75 text-[#F7F1E5]'
                      : 'bg-[#0E1617]/70 border-white/[0.07] text-[#F7F1E5]/80 hover:bg-[#192627] hover:border-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    title={preset.subtitle}
                    className="flex-1 flex items-center gap-2 text-left min-w-0"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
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
        </section>

        {/* 2. WOOL BASE & OUTLINE INK TRAY */}
        <section className="pt-4 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => setShowWoolTray((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left py-1 text-xs font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-[#52B3A6]" />
              Felted Wool Base &amp; Ink
            </span>
            <span className="flex items-center gap-2 text-[11px] text-[#F7F1E5]/50">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/25"
                style={{ backgroundColor: wardrobe.woolBaseHex }}
              />
              <span className="font-mono tabular-nums">{wardrobe.inkWidth.toFixed(1)}px</span>
              {showWoolTray ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showWoolTray && (
            <div className="mt-3 space-y-3.5 pt-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#F7F1E5]/60">
                  <span>Wool Base Tone</span>
                  <span className="font-mono tabular-nums">
                    {wardrobe.woolBaseHex.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {WOOL_BASE_SWATCHES.map((tone) => {
                    const selected =
                      wardrobe.woolBaseHex.toLowerCase() === tone.hex.toLowerCase();
                    return (
                      <button
                        key={tone.hex}
                        type="button"
                        title={tone.name}
                        aria-label={`Wool base ${tone.name}`}
                        onClick={() =>
                          onUpdateWardrobe({ woolBaseHex: tone.hex, feetTintHex: tone.feetHex })
                        }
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
                    title="Custom wool color"
                    className="h-7 w-8 rounded-md bg-[#0E1617] border border-white/15 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <input
                      type="color"
                      aria-label="Custom wool base color"
                      value={wardrobe.woolBaseHex}
                      onChange={(e) => onUpdateWardrobe({ woolBaseHex: e.target.value })}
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
                    aria-label="Outline ink color"
                    value={wardrobe.inkHex}
                    onChange={(e) => onUpdateWardrobe({ inkHex: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <StudioSlider
                  label="Outline Weight"
                  ariaLabel="Global ink stroke width"
                  value={wardrobe.inkWidth}
                  defaultValue={UNCLAD_WARDROBE.inkWidth}
                  min={1.4}
                  max={3.4}
                  step={0.1}
                  formatValue={(v) => `${v.toFixed(1)}px`}
                  onChange={(v) => onUpdateWardrobe({ inkWidth: v })}
                  compact
                />
              </div>
            </div>
          )}
        </section>

        {/* 3. CATEGORY SELECTOR (Hair, Face, Outfit, Base & Nubs, Props) */}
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
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-0.5 rounded-md text-[10.5px] font-medium whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1D2E30] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]/90'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#52B3A6]' : ''}`} />
                  <span className="truncate max-w-full">{shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* 4. SLOTS LIST */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[#F7F1E5]/55">Equipped Parts</div>
            <div className="space-y-1">
              {currentCategoryDef.slots.map((slot) => {
                const meta = getSlotMeta(slot.id, wardrobe);
                const isSelected = selectedSlotId === slot.id;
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
                            backgroundColor: meta.isEquipped ? meta.swatchHex : 'transparent',
                          }}
                        />
                        <span className="text-xs font-medium truncate">{slot.label}</span>
                      </span>
                      <span className="text-[11px] text-[#F7F1E5]/50 shrink-0 truncate max-w-[100px]">
                        {meta.summary}
                      </span>
                    </button>
                    {meta.styleKey && meta.isEquipped && (
                      <button
                        type="button"
                        aria-label={`Remove ${slot.label}`}
                        title={`Clear ${slot.label}`}
                        onClick={() =>
                          onUpdateWardrobe({ [meta.styleKey!]: 'none' } as Partial<CapsuleWardrobeConfig>)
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
          </div>

          {/* 5. STYLE PICKER */}
          {slotMeta.styles && slotMeta.styleKey && (
            <div className="space-y-2 pt-3 border-t border-white/[0.07]">
              <div className="text-[11px] font-medium text-[#F7F1E5]/55">Style</div>
              <div className="grid grid-cols-2 gap-1.5">
                {slotMeta.styles.map((opt) => {
                  const isChosen = slotMeta.styleValue === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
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
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs text-left transition-colors border ${
                        isChosen
                          ? 'bg-[#52B3A6]/20 border-[#52B3A6] text-[#F7F1E5] font-semibold'
                          : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/75 hover:bg-[#192627] hover:text-[#F7F1E5]'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isChosen && <Check className="w-3.5 h-3.5 text-[#7DD4C8] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. COLOR & FABRIC TEXTURE */}
          {activeColorHex && slotMeta.colorKey && (
            <div className="space-y-3.5 pt-3 border-t border-white/[0.07]">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#F7F1E5]/55">Color</span>
                  <label className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#F7F1E5]/65 cursor-pointer hover:text-[#F7F1E5]">
                    <span>{activeColorHex.toUpperCase()}</span>
                    <input
                      type="color"
                      aria-label="Custom slot color"
                      value={activeColorHex}
                      onChange={(e) =>
                        onUpdateWardrobe({
                          [slotMeta.colorKey!]: e.target.value,
                        } as Partial<CapsuleWardrobeConfig>)
                      }
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {STUDIO_COLOR_SWATCHES.map((swatch) => {
                    const isSelected = activeColorHex.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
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
              </div>

              {activePattern && slotMeta.patternKey && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#F7F1E5]/55">Fabric Texture</div>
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
                          className={`py-1.5 px-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#1D2E30] border-[#52B3A6]/70 text-[#F7F1E5]'
                              : 'bg-[#0E1617]/75 border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                          }`}
                        >
                          {pat.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
});
