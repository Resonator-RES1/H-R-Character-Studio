import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { LAYER_BY_ID, LAYER_GROUPS } from '../puppetEngine/constants';
import { StudioSlider } from '../shell/StudioSlider';
import type {
  CapsuleLayerId,
  Direction4,
  LayerGroupId,
  SolvedCapsuleDepthResult,
} from '../puppetEngine/types';

const FRIENDLY_DIRECTION: Record<Direction4, string> = {
  SE: 'Front Right',
  SW: 'Front Left',
  NE: 'Back Right',
  NW: 'Back Left',
};

const FRIENDLY_GROUP_LABELS: Record<LayerGroupId, string> = {
  BASE: 'Feet & Shadow',
  BODY: 'Body & Clothes',
  FACE_HAIR: 'Face & Hair',
  PROPS: 'Hands & Items',
};

const FRIENDLY_LAYER_LABELS: Record<CapsuleLayerId, string> = {
  L01: 'Floor Shadow',
  L02: 'Feet',
  L03: 'Back Hair',
  L04: 'Back Arm',
  L05: 'Body',
  L06: 'Clothes',
  L07: 'Apron & Scarf',
  L08: 'Face',
  L09: 'Bangs & Front Hair',
  L10: 'Hat',
  L11: 'Front Arm',
  L12: 'Held Item',
};

interface LayersPanelProps {
  inspectDir: Direction4;
  inspectedDepth: SolvedCapsuleDepthResult;
  userLayerOrder: CapsuleLayerId[];
  useManualOrderOverride: boolean;
  onToggleManualOrderOverride: () => void;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  onToggleLayerHidden: (id: CapsuleLayerId) => void;
  onToggleLayerSolo: (id: CapsuleLayerId) => void;
  onClearSolo: () => void;
  onToggleGroupVisibility: (group: LayerGroupId) => void;
  onReorderLayer: (src: CapsuleLayerId, dest: CapsuleLayerId) => void;
  onNudgeLayerOrder: (id: CapsuleLayerId, delta: -1 | 1) => void;
  onChangeLayerOpacity: (id: CapsuleLayerId, opacity: number) => void;
  onResetLayers: () => void;
  embedded?: boolean;
}

export const LayersPanel = React.memo(function LayersPanel({
  inspectDir,
  inspectedDepth,
  userLayerOrder,
  useManualOrderOverride,
  onToggleManualOrderOverride,
  hiddenLayers,
  soloLayers,
  layerOpacity,
  onToggleLayerHidden,
  onToggleLayerSolo,
  onClearSolo,
  onToggleGroupVisibility,
  onReorderLayer,
  onNudgeLayerOrder,
  onChangeLayerOpacity,
  onResetLayers,
  embedded = false,
}: LayersPanelProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<LayerGroupId>>(new Set());
  const [draggedLayerId, setDraggedLayerId] = useState<CapsuleLayerId | null>(null);
  const [expandedOpacityId, setExpandedOpacityId] = useState<CapsuleLayerId | null>(null);
  const [layerQuery, setLayerQuery] = useState('');

  const toggleGroupCollapse = (group: LayerGroupId) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const normalizedQuery = layerQuery.trim().toLowerCase();

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#111A1B]">
      <div className="shrink-0 px-4 py-3 border-b border-white/[0.07] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            {!embedded && <h2 className="text-xs font-semibold text-[#F7F1E5]">Part Order</h2>}
            <p className="text-[11px] text-[#F7F1E5]/50 truncate">
              {FRIENDLY_DIRECTION[inspectDir]} ·{' '}
              {useManualOrderOverride ? 'Custom Order' : 'Automatic'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {soloLayers.size > 0 && (
              <button
                type="button"
                onClick={onClearSolo}
                className="px-2 py-1 rounded-md bg-[#D4603A]/20 text-[#F29A7C] text-[11px] font-medium hover:bg-[#D4603A]/30 whitespace-nowrap"
              >
                Show All
              </button>
            )}
            <button
              type="button"
              aria-label="Reset part order"
              onClick={onResetLayers}
              title="Reset order, visibility, and fade"
              className="p-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0A1112]">
          <button
            type="button"
            onClick={() => {
              if (useManualOrderOverride) onToggleManualOrderOverride();
            }}
            className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              !useManualOrderOverride
                ? 'bg-[#1D2E30] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Automatic
          </button>
          <button
            type="button"
            onClick={() => {
              if (!useManualOrderOverride) onToggleManualOrderOverride();
            }}
            className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              useManualOrderOverride
                ? 'bg-[#1D2E30] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Custom Order
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#F7F1E5]/35 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Find a part"
            value={layerQuery}
            onChange={(e) => setLayerQuery(e.target.value)}
            placeholder="Find a part..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0A1112] border border-white/[0.08] text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-white/[0.06]">
        {LAYER_GROUPS.map((group) => {
          const isCollapsed = collapsedGroups.has(group.id);
          const entries = userLayerOrder
            .map((id) => LAYER_BY_ID[id])
            .filter(
              (m) =>
                m &&
                m.group === group.id &&
                (!normalizedQuery ||
                  FRIENDLY_LAYER_LABELS[m.id].toLowerCase().includes(normalizedQuery) ||
                  m.label.toLowerCase().includes(normalizedQuery))
            );
          if (entries.length === 0) return null;

          const allHidden = entries.every((m) => hiddenLayers.has(m.id));
          const groupTitle = FRIENDLY_GROUP_LABELS[group.id] ?? group.label;

          return (
            <div key={group.id}>
              <div className="px-4 py-2 bg-[#0E1617]/55 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleGroupCollapse(group.id)}
                  className="flex items-center gap-1.5 text-left min-w-0 flex-1 text-xs font-semibold text-[#F7F1E5]/85"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5 text-[#52B3A6]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
                  )}
                  <span className="truncate">{groupTitle}</span>
                  <span className="text-[10.5px] text-[#F7F1E5]/40 tabular-nums">
                    {entries.length}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Show or hide ${groupTitle}`}
                  onClick={() => onToggleGroupVisibility(group.id)}
                  className="p-1 rounded hover:bg-white/10"
                >
                  {allHidden ? (
                    <EyeOff className="w-3.5 h-3.5 text-[#D4603A]" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[#52B3A6]" />
                  )}
                </button>
              </div>

              {!isCollapsed && (
                <div className="divide-y divide-white/[0.04]">
                  {entries.map((entry) => {
                    const rank = inspectedDepth.rankMap[entry.id];
                    const isCulled = inspectedDepth.culled.has(entry.id);
                    const isSolo = soloLayers.has(entry.id);
                    const isHidden =
                      isCulled ||
                      (soloLayers.size > 0 && !isSolo) ||
                      hiddenLayers.has(entry.id);
                    const opacityVal = layerOpacity[entry.id] ?? 1;
                    const showOpacity = expandedOpacityId === entry.id || opacityVal < 0.99;

                    return (
                      <div
                        key={entry.id}
                        draggable={useManualOrderOverride}
                        onDragStart={() => setDraggedLayerId(entry.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedLayerId) onReorderLayer(draggedLayerId, entry.id);
                          setDraggedLayerId(null);
                        }}
                        onDragEnd={() => setDraggedLayerId(null)}
                        className={`px-3.5 py-2 space-y-2 transition-colors ${
                          draggedLayerId === entry.id
                            ? 'bg-[#D4603A]/20'
                            : isHidden
                              ? 'opacity-45 bg-[#0E1617]/30'
                              : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {useManualOrderOverride && (
                              <GripVertical className="w-3.5 h-3.5 text-[#F7F1E5]/30 cursor-grab shrink-0" />
                            )}
                            <span className="text-xs text-[#F7F1E5]/90 truncate">
                              {FRIENDLY_LAYER_LABELS[entry.id] ?? entry.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {(isCulled || rank === null) ? (
                              <span className="text-[10px] text-[#F29A7C]/70 mr-1 whitespace-nowrap">
                                Hidden
                              </span>
                            ) : useManualOrderOverride ? (
                              <span className="text-[10px] tabular-nums text-[#F7F1E5]/40 mr-1">
                                #{rank}
                              </span>
                            ) : null}
                            {useManualOrderOverride && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Move ${FRIENDLY_LAYER_LABELS[entry.id]} behind`}
                                  title="Move behind"
                                  onClick={() => onNudgeLayerOrder(entry.id, -1)}
                                  className="p-1 rounded hover:bg-white/10 text-[#F7F1E5]/50 hover:text-[#F7F1E5]"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${FRIENDLY_LAYER_LABELS[entry.id]} in front`}
                                  title="Move in front"
                                  onClick={() => onNudgeLayerOrder(entry.id, 1)}
                                  className="p-1 rounded hover:bg-white/10 text-[#F7F1E5]/50 hover:text-[#F7F1E5]"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              aria-label={`Adjust fade for ${FRIENDLY_LAYER_LABELS[entry.id]}`}
                              title="Fade"
                              onClick={() =>
                                setExpandedOpacityId((cur) => (cur === entry.id ? null : entry.id))
                              }
                              className={`p-1 rounded transition-colors ${
                                showOpacity
                                  ? 'text-[#7DD4C8] bg-white/10'
                                  : 'text-[#F7F1E5]/45 hover:text-[#F7F1E5] hover:bg-white/10'
                              }`}
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Show only ${FRIENDLY_LAYER_LABELS[entry.id]}`}
                              title="Show only this part"
                              onClick={() => onToggleLayerSolo(entry.id)}
                              className={`px-1.5 h-5 rounded text-[10px] font-medium transition-colors ${
                                isSolo
                                  ? 'bg-[#D4603A] text-[#F7F1E5]'
                                  : 'text-[#F7F1E5]/50 hover:text-[#F7F1E5] hover:bg-white/10'
                              }`}
                            >
                              Only
                            </button>
                            <button
                              type="button"
                              aria-label={`Show or hide ${FRIENDLY_LAYER_LABELS[entry.id]}`}
                              onClick={() => onToggleLayerHidden(entry.id)}
                              className="p-1 rounded hover:bg-white/10"
                            >
                              {hiddenLayers.has(entry.id) ? (
                                <EyeOff className="w-3.5 h-3.5 text-[#D4603A]" />
                              ) : (
                                <Eye className="w-3.5 h-3.5 text-[#52B3A6]" />
                              )}
                            </button>
                          </div>
                        </div>

                        {showOpacity && (
                          <div className="pl-2 pr-1 pt-0.5">
                            <StudioSlider
                              label="Fade"
                              ariaLabel={`${FRIENDLY_LAYER_LABELS[entry.id]} fade`}
                              value={opacityVal}
                              defaultValue={1}
                              min={0}
                              max={1}
                              step={0.05}
                              formatValue={(v) => `${Math.round(v * 100)}%`}
                              onChange={(v) => onChangeLayerOpacity(entry.id, v)}
                              compact
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
