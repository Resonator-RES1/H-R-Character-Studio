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
import { DIRECTION_META, LAYER_BY_ID, LAYER_GROUPS } from '../puppetEngine/constants';
import { StudioSlider } from '../shell';
import type {
  CapsuleLayerId,
  Direction4,
  LayerGroupId,
  SolvedCapsuleDepthResult,
} from '../puppetEngine/types';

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
  hatEquipped?: boolean;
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
  hatEquipped = false,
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
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      <div className="shrink-0 p-4 pb-3 border-b border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-[#F7F1E5]">L01–L16 Stack (L07a/b)</h2>
            <p className="text-[11px] text-[#F7F1E5]/50">
              {DIRECTION_META[inspectDir].shortLabel} ·{' '}
              {useManualOrderOverride ? 'Manual Order' : 'Auto Depth'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {soloLayers.size > 0 && (
              <button
                type="button"
                onClick={onClearSolo}
                className="px-2 py-1 rounded-md bg-[#D4603A]/20 text-[#F29A7C] text-[11px] font-medium hover:bg-[#D4603A]/30 whitespace-nowrap"
              >
                Clear Solo
              </button>
            )}
            <button
              type="button"
              aria-label="Reset all layers"
              onClick={onResetLayers}
              title="Reset layer order, visibility, and opacity"
              className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0E1617] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              if (useManualOrderOverride) onToggleManualOrderOverride();
            }}
            className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              !useManualOrderOverride
                ? 'bg-[#1D2E30] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Auto Depth
          </button>
          <button
            type="button"
            onClick={() => {
              if (!useManualOrderOverride) onToggleManualOrderOverride();
            }}
            className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              useManualOrderOverride
                ? 'bg-[#1D2E30] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Manual Order
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#F7F1E5]/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Filter layers"
            value={layerQuery}
            onChange={(e) => setLayerQuery(e.target.value)}
            placeholder="Search 16 layers..."
            className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#0E1617] border border-white/10 text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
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
                  m.label.toLowerCase().includes(normalizedQuery) ||
                  m.id.toLowerCase().includes(normalizedQuery))
            );
          if (entries.length === 0) return null;

          const allHidden = entries.every((m) => hiddenLayers.has(m.id));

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
                  <span className="truncate">{group.label}</span>
                  <span className="font-mono text-[10px] text-[#F7F1E5]/40 tabular-nums">
                    {entries.length}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Toggle visibility for ${group.label}`}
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
                            <span className="font-mono text-[10px] tabular-nums text-[#52B3A6]/85 shrink-0">
                              {entry.id}
                            </span>
                            <span className="text-xs text-[#F7F1E5]/90 truncate">
                              {entry.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <span
                              className={`font-mono text-[10px] tabular-nums mr-1 ${
                                isCulled ? 'text-[#F29A7C]/70' : 'text-[#F7F1E5]/45'
                              }`}
                            >
                              {isCulled || rank === null
                                ? entry.id === 'L13' && hatEquipped
                                  ? 'Hat Hide'
                                  : 'Culled'
                                : `Z${String(rank).padStart(2, '0')}`}
                            </span>
                            {useManualOrderOverride && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Move ${entry.label} up`}
                                  onClick={() => onNudgeLayerOrder(entry.id, -1)}
                                  className="p-1 rounded hover:bg-white/10 text-[#F7F1E5]/50 hover:text-[#F7F1E5]"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${entry.label} down`}
                                  onClick={() => onNudgeLayerOrder(entry.id, 1)}
                                  className="p-1 rounded hover:bg-white/10 text-[#F7F1E5]/50 hover:text-[#F7F1E5]"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              aria-label={`Adjust opacity for ${entry.label}`}
                              title="Opacity"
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
                              aria-label={`Solo ${entry.label}`}
                              title="Solo layer"
                              onClick={() => onToggleLayerSolo(entry.id)}
                              className={`w-5 h-5 rounded text-[10px] font-mono font-semibold transition-colors ${
                                isSolo
                                  ? 'bg-[#D4603A] text-[#F7F1E5]'
                                  : 'text-[#F7F1E5]/50 hover:text-[#F7F1E5] hover:bg-white/10'
                              }`}
                            >
                              S
                            </button>
                            <button
                              type="button"
                              aria-label={`Toggle ${entry.label} visibility`}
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
                          <div className="pl-4 pr-1 pt-0.5">
                            <StudioSlider
                              label="Opacity"
                              ariaLabel={`${entry.label} opacity`}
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
