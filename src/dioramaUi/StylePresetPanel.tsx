import React from 'react';
import { Palette, RotateCcw, ShieldCheck } from 'lucide-react';
import { dioramaStyles } from '../diorama-core';

export interface StylePresetPanelProps {
  /** Target label shown in header (e.g. "Brew Hall" or "Potted Fiddle Leaf") */
  targetLabel: string;
  /** Whether the user is editing a room/lot or prop override */
  targetScope: 'lot' | 'prop';
  /** Currently active preset ID for this lot or prop */
  activeStyleId: dioramaStyles.StudioArtStyleId;
  /** Default preset ID this target resets to (e.g. `hearth_roast_default` or `blocky_toy_diorama`) */
  defaultStyleId: dioramaStyles.StudioArtStyleId;
  /** Optional fine-grained style override patch */
  styleOverride?: dioramaStyles.StyleOverridePatch;
  /** True if an explicit per-lot or per-prop override is persisted in IndexedDB */
  hasPersistedOverride: boolean;
  /** Called whenever the user picks a different preset (unlocked selector) */
  onSelectStyle: (styleId: dioramaStyles.StudioArtStyleId) => void;
  /** Called when the user clicks "Reset to Default" */
  onResetToDefault: () => void;
  /** Optional test ID suffix */
  testIdPrefix?: string;
}

const PALETTE_SWATCH_LABELS: ReadonlyArray<{
  key: keyof dioramaStyles.StudioArtStylePalette;
  label: string;
}> = [
  { key: 'ink', label: 'Ink' },
  { key: 'cream', label: 'Cream' },
  { key: 'artbookTrimCream', label: 'Trim' },
  { key: 'terracotta', label: 'Terracotta' },
  { key: 'legacyTerracotta', label: 'Legacy' },
  { key: 'sage', label: 'Sage' },
  { key: 'cocoa', label: 'Cocoa' },
  { key: 'mustard', label: 'Mustard' },
];

/**
 * Shared unlocked Studio Art Rules & Preset selector panel for Rooms and Props.
 * Loads all rules from `dioramaStyles` (never hardcoded in renderers).
 */
export const StylePresetPanel: React.FC<StylePresetPanelProps> = ({
  targetLabel,
  targetScope,
  activeStyleId,
  defaultStyleId,
  styleOverride,
  hasPersistedOverride,
  onSelectStyle,
  onResetToDefault,
  testIdPrefix = 'style-preset',
}) => {
  const presets = dioramaStyles.listStylePresets();
  const effective = dioramaStyles.resolveEffectiveStyle({
    styleId: activeStyleId,
    styleOverride,
  });
  const isOverridden =
    hasPersistedOverride ||
    activeStyleId !== defaultStyleId ||
    Boolean(styleOverride && Object.keys(styleOverride).length > 0);
  const defaultPreset = dioramaStyles.getStylePreset(defaultStyleId);

  return (
    <div
      data-testid={`${testIdPrefix}-panel`}
      className="rounded-lg bg-[#0A1313] border border-[#1E3130] p-3 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAE4D6]">
            <Palette className="w-3.5 h-3.5 text-[#E3B261] shrink-0" />
            <span className="truncate">Studio Art Rules</span>
          </div>
          <p className="text-[10px] text-[#7D9B99] mt-0.5 truncate">
            {targetScope === 'lot' ? 'Lot' : 'Prop'} override: {targetLabel}
          </p>
        </div>
        <button
          type="button"
          data-testid={`${testIdPrefix}-reset`}
          onClick={onResetToDefault}
          disabled={!isOverridden}
          title={`Reset to ${defaultPreset.label}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium border border-[#2C4442] text-[#9CD4CC] hover:bg-[#162726] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Reset to Default
        </button>
      </div>

      {/* Unlocked preset selector */}
      <div className="space-y-1">
        <label
          htmlFor={`${testIdPrefix}-select`}
          className="flex items-center justify-between text-[10px] text-[#8FA8A6]"
        >
          <span>Preset (Unlocked)</span>
          <span className="text-[#7D9B99]">
            {isOverridden ? 'Custom override' : `Default · ${defaultPreset.shortLabel}`}
          </span>
        </label>
        <select
          id={`${testIdPrefix}-select`}
          data-testid={`${testIdPrefix}-select`}
          value={activeStyleId}
          onChange={(e) => onSelectStyle(e.target.value as dioramaStyles.StudioArtStyleId)}
          className="w-full px-2.5 py-1.5 rounded-md bg-[#0E1818] border border-[#28403E] text-[11.5px] font-medium text-[#F7F1E5] focus:outline-none focus:border-[#52B3A6] cursor-pointer"
        >
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
              {preset.id === defaultStyleId ? ' (Default)' : ''}
            </option>
          ))}
        </select>
        <p className="text-[10px] leading-snug text-[#7D9B99]">{effective.description}</p>
      </div>

      {/* Active Palette Lock swatches */}
      <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between text-[10px] text-[#8FA8A6]">
          <span>Palette Lock</span>
          <span className="font-mono text-[#EAE4D6]/75">Ink {effective.palette.ink}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {PALETTE_SWATCH_LABELS.map(({ key, label }) => {
            const hex = effective.palette[key];
            return (
              <div
                key={key}
                title={`${label}: ${hex}`}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded bg-[#0E1818] border border-white/[0.06]"
              >
                <span
                  className="w-3 h-3 rounded-xs border border-white/20 shrink-0"
                  style={{ backgroundColor: hex }}
                />
                <div className="min-w-0 leading-none">
                  <div className="text-[8.5px] text-[#B8CBC9] truncate">{label}</div>
                  <div className="text-[7.5px] font-mono text-[#6E8B89] truncate">{hex}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Foliage & rule summary */}
      <div className="pt-1 border-t border-white/[0.06] space-y-1 text-[10px] text-[#8FA8A6]">
        <div className="flex items-center justify-between gap-2">
          <span>Value / Edge</span>
          <span className="text-[#EAE4D6]/85">
            {effective.valueSeparation.replace(/_/g, ' ')} ·{' '}
            {effective.edgeDefinition.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Foliage Mode</span>
          <span className="text-[#EAE4D6]/85">
            {effective.foliageMode.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Ground Anchor</span>
          <span className="text-[#EAE4D6]/85">
            {effective.cutoutContract.groundAnchor} (y = {effective.cutoutContract.groundY})
          </span>
        </div>
        <div className="flex items-start gap-1.5 pt-1 text-[9.5px] text-[#7D9B99]">
          <ShieldCheck className="w-3 h-3 text-[#6F8F72] shrink-0 mt-0.5" />
          <span>
            2D paper-cutout chibis, characters &amp; wardrobe pieces are exempt from these rules.
          </span>
        </div>
      </div>
    </div>
  );
};
