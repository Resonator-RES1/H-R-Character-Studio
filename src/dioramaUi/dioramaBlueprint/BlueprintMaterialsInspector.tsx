import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { dioramaMaterials, dioramaSwatches } from '../../diorama-core';
import type { PropMaterialId, TexturePackConfig } from '../../diorama-core/dioramaMaterials';
import type {
  StylePackId,
  SwatchCategory,
  SwatchOverridesRecord,
} from '../../diorama-core/swatches';
import { StudioSlider, playStudioSfx, unlockStudioAudio } from '../../shell';
import {
  ROOM_SWATCH_LABELS,
  getBlueprintSwatchDisplayName,
  serializeBlueprintSlotJson,
  type BlueprintDomain,
  type BlueprintMaterialSlot,
  type BlueprintProceduralOverride,
  type RoomBlueprintSourceKey,
} from './materialSlot';
import { BlueprintSwatchThumb } from './BlueprintSwatchThumb';

export interface BlueprintMaterialsInspectorProps {
  domain: BlueprintDomain;
  slot: BlueprintMaterialSlot;
  allSlots: readonly BlueprintMaterialSlot[];
  activePackId: StylePackId;
  swatchOverrides?: SwatchOverridesRecord;
  applyToAllMatching: boolean;
  onToggleApplyToAllMatching: (next: boolean) => void;
  onSelectSwatch: (slotId: string, nextSwatchId: string) => void;
  onChangeProcedural: (slotId: string, next: BlueprintProceduralOverride | undefined) => void;
  onResetSlot: (slotId: string) => void;
  onDeselectSlot?: () => void;
  onManageInSwatches?: (swatchId: string) => void;
  textureConfig?: TexturePackConfig;
}

const COMPACT_CATEGORY_TABS: readonly { id: SwatchCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'plaster', label: 'Plaster' },
  { id: 'timber', label: 'Timber' },
  { id: 'masonry', label: 'Stone' },
  { id: 'metals', label: 'Metals' },
  { id: 'ceramic_glass', label: 'Glass' },
  { id: 'textiles_foliage', label: 'Fabric' },
];

function getSwatchSubtitle(
  domain: BlueprintDomain,
  swatchId: string,
  activePackId: StylePackId,
  swatchOverrides?: SwatchOverridesRecord
): string {
  if (swatchId.includes('.')) {
    const sw = dioramaSwatches.getSwatch(swatchId, activePackId, swatchOverrides);
    if (sw) {
      const catLabel = dioramaSwatches.SWATCH_CATEGORY_MAP[sw.category]?.label ?? sw.category;
      const modeTag = sw.shadingModel === 'flat_2d' ? ' · Flat 2D' : '';
      return `${sw.baseColor.toUpperCase()} · ${catLabel}${modeTag}`;
    }
  }
  if (domain === 'room') {
    return ROOM_SWATCH_LABELS[swatchId as RoomBlueprintSourceKey]?.pack ?? 'Architectural Pack';
  }
  const spec = dioramaMaterials.PROP_MATERIAL_SPECS[swatchId as PropMaterialId];
  const hex =
    spec?.color !== undefined
      ? `#${spec.color.toString(16).padStart(6, '0').toUpperCase()}`
      : '#888888';
  const finish = spec?.metallicAccent
    ? 'Metallic'
    : spec?.translucent
      ? 'Translucent'
      : spec?.alphaCard
        ? 'Alpha Card'
        : 'Matte';
  return `${hex} · ${finish}`;
}

/**
 * Right-hand Materials sidebar inspector for a selected Exploded-View Blueprint
 * component slot. Pulls swatches directly from the unified `swatchRegistry` for
 * the active Style Pack and links straight to the Swatches Studio tab.
 */
export const BlueprintMaterialsInspector: React.FC<BlueprintMaterialsInspectorProps> = ({
  domain,
  slot,
  allSlots,
  activePackId,
  swatchOverrides,
  applyToAllMatching,
  onToggleApplyToAllMatching,
  onSelectSwatch,
  onChangeProcedural,
  onResetSlot,
  onDeselectSlot,
  onManageInSwatches,
  textureConfig,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<SwatchCategory | 'all'>('all');
  const [showProcedural, setShowProcedural] = useState(false);
  const [copiedSlotJson, setCopiedSlotJson] = useState(false);

  const packSwatches = useMemo(
    () =>
      dioramaSwatches.getSwatchesByCategory(categoryFilter, activePackId, swatchOverrides),
    [categoryFilter, activePackId, swatchOverrides]
  );

  // Resolve legacy IDs to their canonical pack equivalent for active tile highlighting
  const resolvedCanonicalActiveId = useMemo(
    () => dioramaSwatches.resolveLegacySwatchId(slot.swatchId, activePackId),
    [slot.swatchId, activePackId]
  );

  const activeRegistrySwatch = useMemo(
    () => dioramaSwatches.getSwatch(slot.swatchId, activePackId, swatchOverrides),
    [slot.swatchId, activePackId, swatchOverrides]
  );
  const isFlat2dSlot = activeRegistrySwatch?.shadingModel === 'flat_2d';

  const matchingCount = allSlots.filter((s) => s.swatchId === slot.swatchId).length;
  const hasProcedural =
    slot.proceduralOverride !== undefined &&
    (slot.proceduralOverride.brushGrain !== undefined ||
      slot.proceduralOverride.seamContrast !== undefined ||
      slot.proceduralOverride.roughness !== undefined);
  const isModified = slot.swatchId !== slot.defaultSwatchId || hasProcedural;

  const updateProceduralField = (
    field: keyof BlueprintProceduralOverride,
    value: number
  ) => {
    const next: BlueprintProceduralOverride = {
      ...(slot.proceduralOverride ?? {}),
      [field]: value,
    };
    onChangeProcedural(slot.slotId, next);
  };

  const handleCopySlotJson = async () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.78);
    const payload = serializeBlueprintSlotJson(domain, slot);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedSlotJson(true);
      window.setTimeout(() => setCopiedSlotJson(false), 1800);
    } catch {
      setCopiedSlotJson(false);
    }
  };

  return (
    <section
      data-testid="blueprint-sidebar-inspector"
      className="space-y-3"
    >
      {/* Active Slot Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.11em] text-[#7D9B99] shrink-0">
            Active Slot:
          </span>
          <span
            data-testid="blueprint-active-slot-label"
            className="text-[11.5px] font-semibold text-[#FFF4E8] truncate"
          >
            {slot.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            title={isModified ? 'Modified swatch' : 'Active slot'}
            className="w-2 h-2 rounded-full bg-[#E07955]"
          />
          {onDeselectSlot && (
            <button
              type="button"
              onClick={onDeselectSlot}
              title="Clear slot selection"
              aria-label="Clear slot selection"
              className="w-5 h-5 rounded flex items-center justify-center text-[#7A9896] hover:text-[#EAE4D6] hover:bg-[#162728] transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Selected Swatch Hero Readout */}
      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0A1313] border border-[#1E3231]">
        <BlueprintSwatchThumb
          domain={domain}
          swatchId={slot.swatchId}
          activePackId={activePackId}
          swatchOverrides={swatchOverrides}
          size={44}
          textureConfig={textureConfig}
        />
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-semibold text-[#F7F1E5] truncate">
            {getBlueprintSwatchDisplayName(domain, slot.swatchId, activePackId)}
          </div>
          <div className="text-[10.5px] text-[#7E9B99] truncate mt-0.5">
            {getSwatchSubtitle(domain, slot.swatchId, activePackId, swatchOverrides)}
          </div>
          {onManageInSwatches && (
            <button
              type="button"
              data-testid="blueprint-manage-in-swatches"
              onClick={() => onManageInSwatches(slot.swatchId)}
              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#E58A63] hover:text-[#FFB38E] transition-colors mt-1 cursor-pointer"
            >
              <span>Manage in Swatches</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Category Filter Strip */}
      <div className="flex flex-wrap gap-1">
        {COMPACT_CATEGORY_TABS.map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2 py-0.5 rounded text-[9.5px] font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#D4603A]/20 border-[#D4603A]/70 text-[#FFF5EA]'
                  : 'bg-[#0A1313] border-[#1B2E2D] text-[#7E9B99] hover:text-[#DCE6E4]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Registry Swatch Picker Tile Grid */}
      <div className="grid grid-cols-4 gap-1.5">
        {packSwatches.map((swatch) => {
          const active =
            slot.swatchId === swatch.id || resolvedCanonicalActiveId === swatch.id;
          return (
            <button
              key={swatch.id}
              type="button"
              data-testid={`blueprint-swatch-option-${swatch.id}`}
              onClick={() => onSelectSwatch(slot.slotId, swatch.id)}
              title={`${swatch.label} (${swatch.id})`}
              className={`group relative flex flex-col items-center gap-1 px-1 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1C3030] border-[#E07955] shadow-[0_0_0_1px_rgba(224,121,85,0.45)]'
                  : 'bg-[#0A1313] border-[#1D302F] hover:border-[#3A5E5B] hover:bg-[#111F20]'
              }`}
            >
              <div className="relative">
                <BlueprintSwatchThumb
                  domain={domain}
                  swatchId={swatch.id}
                  swatchDefinition={swatch}
                  size={38}
                />
                {active && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#E07955] text-[#0B1415] flex items-center justify-center shadow">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <span
                className={`text-[9px] leading-[1.2] text-center w-full line-clamp-2 min-h-[21px] ${
                  active
                    ? 'text-[#FFF5EA] font-semibold'
                    : 'text-[#8EAAA8] group-hover:text-[#DCE5E3]'
                }`}
              >
                {swatch.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional Per-Slot Surface Finish Overrides */}
      <div className="rounded-lg border border-[#1C2F2E] bg-[#0A1313] px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => setShowProcedural((prev) => !prev)}
          className="w-full flex items-center justify-between py-1 text-[10.5px] font-medium text-[#8BA9A7] hover:text-[#EAE4D6] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3 h-3" />
            Per-Slot Surface Finish
            {hasProcedural && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#E07955]" />
            )}
          </span>
          {showProcedural ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>

        {showProcedural && (
          <div className="pt-2 pb-1 space-y-2.5 border-t border-[#182928] mt-1">
            <StudioSlider
              compact
              tone="warm"
              label="Brush Grain"
              value={slot.proceduralOverride?.brushGrain ?? textureConfig?.grainIntensity ?? 1.0}
              defaultValue={textureConfig?.grainIntensity ?? 1.0}
              min={0.2}
              max={1.8}
              step={0.05}
              formatValue={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => updateProceduralField('brushGrain', v)}
            />
            <StudioSlider
              compact
              tone="warm"
              label="Seam Contrast"
              value={slot.proceduralOverride?.seamContrast ?? textureConfig?.seamOpacityScale ?? 1.0}
              defaultValue={textureConfig?.seamOpacityScale ?? 1.0}
              min={0.2}
              max={1.6}
              step={0.05}
              formatValue={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => updateProceduralField('seamContrast', v)}
            />
            {!isFlat2dSlot && (
              <StudioSlider
                compact
                tone="teal"
                label="Roughness"
                value={slot.proceduralOverride?.roughness ?? 0.58}
                defaultValue={0.58}
                min={0.1}
                max={0.96}
                step={0.02}
                formatValue={(v) => v.toFixed(2)}
                onChange={(v) => updateProceduralField('roughness', v)}
              />
            )}
          </div>
        )}
      </div>

      {/* Apply to All Matching + Slot Actions */}
      <div className="rounded-xl border border-[#1E3231] bg-[#0B1516] p-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 cursor-pointer text-[11px] text-[#C5D6D4] hover:text-[#FFF5EA]">
            <input
              type="checkbox"
              data-testid="blueprint-apply-all-matching"
              checked={applyToAllMatching}
              onChange={(e) => onToggleApplyToAllMatching(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[#E07955] cursor-pointer"
            />
            <span>Apply to All Matching</span>
          </label>
          {matchingCount > 1 && (
            <span className="text-[10px] font-mono text-[#7EA3A0]">
              {matchingCount} slots
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="blueprint-reset-slot"
            disabled={!isModified}
            onClick={() => onResetSlot(slot.slotId)}
            className={`inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-[10.5px] font-medium whitespace-nowrap border transition-colors ${
              isModified
                ? 'bg-[#142324] border-[#2C4846] text-[#EAE4D6] hover:bg-[#1B2F30] hover:border-[#416865] cursor-pointer'
                : 'bg-[#0D1718] border-[#1A2B2A] text-[#516A68] cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            Reset Slot
          </button>

          <button
            type="button"
            data-testid="blueprint-copy-slot-json"
            onClick={handleCopySlotJson}
            className="inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-[10.5px] font-medium whitespace-nowrap bg-[#182B2C] border border-[#2F4E4C] text-[#EAE4D6] hover:bg-[#203839] hover:border-[#497572] transition-colors cursor-pointer"
          >
            {copiedSlotJson ? (
              <>
                <Check className="w-3 h-3 text-[#6AC7B7] shrink-0" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 shrink-0" />
                Copy Slot JSON
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
