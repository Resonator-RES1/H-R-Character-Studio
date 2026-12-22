import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TexturePackConfig } from '../../diorama-core/dioramaMaterials';
import type {
  StylePackId,
  SwatchOverridesRecord,
} from '../../diorama-core/swatches';
import { computeBlueprintCalloutLayout } from './blueprintLayout';
import {
  getBlueprintSwatchDisplayName,
  type BlueprintDomain,
  type BlueprintMaterialSlot,
  type ProjectedBlueprintAnchor,
} from './materialSlot';
import { BlueprintSwatchThumb } from './BlueprintSwatchThumb';

export interface BlueprintOverlayProps {
  domain: BlueprintDomain;
  slots: readonly BlueprintMaterialSlot[];
  anchors: readonly ProjectedBlueprintAnchor[];
  hoveredSlotId: string | null;
  selectedSlotId: string | null;
  onHoverSlot: (slotId: string | null) => void;
  onSelectSlot: (slotId: string | null) => void;
  textureConfig?: TexturePackConfig;
  activePackId?: StylePackId;
  swatchOverrides?: SwatchOverridesRecord;
}

/**
 * Unobstructed Exploded-View Blueprint overlay rendering fixed Left/Right vertical
 * callout rails (16px inset) and clean two-segment elbow SVG leader lines.
 * Selecting any callout routes swatch editing directly to the right-hand Materials
 * sidebar so the 3D viewport stays 100% clear.
 */
export const BlueprintOverlay: React.FC<BlueprintOverlayProps> = ({
  domain,
  slots,
  anchors,
  hoveredSlotId,
  selectedSlotId,
  onHoverSlot,
  onSelectSlot,
  textureConfig,
  activePackId,
  swatchOverrides,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sync = () => {
      setBounds({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const slotById = useMemo(() => {
    const map = new Map<string, BlueprintMaterialSlot>();
    for (const s of slots) map.set(s.slotId, s);
    return map;
  }, [slots]);

  const layoutNodes = useMemo(() => {
    if (bounds.width < 220 || bounds.height < 180) return [];
    return computeBlueprintCalloutLayout(anchors, {
      width: bounds.width,
      height: bounds.height,
      cardWidth: bounds.width < 820 ? 162 : 184,
      cardHeight: 46,
      minVerticalGap: 12,
      topSafeMargin: 84,
      bottomSafeMargin: 118,
      sideMargin: 16,
      elbowStubLength: 24,
    });
  }, [anchors, bounds.width, bounds.height]);

  // Paint selected/hovered elbow leader lines cleanly above idle lines
  const sortedSvgNodes = useMemo(() => {
    return [...layoutNodes].sort((a, b) => {
      const aActive = a.slotId === selectedSlotId || a.slotId === hoveredSlotId ? 1 : 0;
      const bActive = b.slotId === selectedSlotId || b.slotId === hoveredSlotId ? 1 : 0;
      return aActive - bActive;
    });
  }, [layoutNodes, hoveredSlotId, selectedSlotId]);

  return (
    <div
      ref={containerRef}
      data-testid="blueprint-overlay"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* Clean Two-Segment Elbow SVG Leader Lines & Compact Anchor Pins */}
      {bounds.width > 0 && bounds.height > 0 && (
        <svg
          width={bounds.width}
          height={bounds.height}
          viewBox={`0 0 ${bounds.width} ${bounds.height}`}
          className="pointer-events-none absolute inset-0 block"
        >
          {sortedSvgNodes.map((node) => {
            const isSelected = node.slotId === selectedSlotId;
            const isHovered = node.slotId === hoveredSlotId;
            const isActive = isSelected || isHovered;
            const stroke = isActive ? '#E58058' : '#8EB5B0';
            const lineOpacity = isActive ? 1 : 0.45;
            const strokeWidth = isActive ? 1.75 : 1.15;
            const points = `${node.connectX},${node.connectY} ${node.elbowX},${node.elbowY} ${node.anchorX},${node.anchorY}`;

            return (
              <g key={node.slotId} data-testid={`blueprint-leader-${node.slotId}`}>
                {/* Subtle dark backing stroke for contrast across bright plaster/brass */}
                <polyline
                  points={points}
                  fill="none"
                  stroke="#071011"
                  strokeOpacity={isActive ? 0.72 : 0.36}
                  strokeWidth={strokeWidth + 2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Primary two-segment elbow drafting line */}
                <polyline
                  points={points}
                  fill="none"
                  stroke={stroke}
                  strokeOpacity={lineOpacity}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Subtle warm halo on active anchor pin */}
                {isActive && (
                  <circle
                    cx={node.anchorX}
                    cy={node.anchorY}
                    r={6.5}
                    fill="#E58058"
                    fillOpacity={0.26}
                  />
                )}
                {/* Compact 4-5px anchor dot on the 3D sub-mesh */}
                <circle
                  cx={node.anchorX}
                  cy={node.anchorY}
                  r={isActive ? 2.6 : 2.1}
                  fill={isActive ? '#FFCCB5' : '#D9E5E3'}
                  fillOpacity={lineOpacity}
                  stroke={isActive ? '#E58058' : '#0A1314'}
                  strokeWidth={isActive ? 1.1 : 0.8}
                  strokeOpacity={isActive ? 1 : 0.6}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* Deterministic Left / Right Vertical Rail Callout Pills */}
      {layoutNodes.map((node) => {
        const slot = slotById.get(node.slotId);
        if (!slot) return null;
        const isSelected = slot.slotId === selectedSlotId;
        const isHovered = slot.slotId === hoveredSlotId;
        const isLeft = node.side === 'left';

        return (
          <button
            key={slot.slotId}
            type="button"
            data-testid={`blueprint-callout-${slot.slotId}`}
            data-rail={node.side}
            aria-pressed={isSelected}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => onHoverSlot(slot.slotId)}
            onMouseLeave={() => onHoverSlot(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSlot(slot.slotId);
            }}
            style={{
              width: node.cardWidth,
              height: node.cardHeight,
              transform: `translate3d(${Math.round(node.cardX)}px, ${Math.round(node.cardY)}px, 0)`,
            }}
            className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-2.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
              isLeft ? 'flex-row-reverse text-right' : 'flex-row text-left'
            } ${
              isSelected
                ? 'bg-[#1B2B2C]/96 border-[#E58058] shadow-[0_0_0_1px_rgba(229,128,88,0.55),0_0_22px_rgba(229,128,88,0.22),0_10px_24px_rgba(4,9,10,0.62)]'
                : isHovered
                  ? 'bg-[#142324]/95 border-[#D68562] shadow-[0_8px_18px_rgba(4,9,10,0.52)]'
                  : 'bg-[#0D1819]/92 border-[#253E3C] hover:border-[#406865] shadow-[0_6px_14px_rgba(4,9,10,0.44)]'
            }`}
          >
            <BlueprintSwatchThumb
              domain={domain}
              swatchId={slot.swatchId}
              activePackId={activePackId}
              swatchOverrides={swatchOverrides}
              size={28}
              textureConfig={textureConfig}
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-semibold text-[#F4EFE4] truncate leading-tight">
                {slot.label}
              </div>
              <div className="text-[10px] text-[#8DA9A7] truncate leading-tight mt-0.5">
                {getBlueprintSwatchDisplayName(domain, slot.swatchId, activePackId)}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
