import React from 'react';
import { Layers, RotateCcw } from 'lucide-react';

export interface BlueprintExplodeBarProps {
  explodePercent: number;
  onChangeExplodePercent: (next: number) => void;
  slotCount: number;
  modifiedCount: number;
  onResetAllOverrides: () => void;
}

/**
 * Compact floating Explode % slider bar rendered directly above DioramaStageBar
 * whenever Exploded-View Blueprint Mode is active.
 */
export const BlueprintExplodeBar: React.FC<BlueprintExplodeBarProps> = ({
  explodePercent,
  onChangeExplodePercent,
  slotCount,
  modifiedCount,
  onResetAllOverrides,
}) => {
  return (
    <div
      data-testid="blueprint-explode-bar"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto inline-flex items-center gap-3 h-9 px-3.5 rounded-lg bg-[#0F1A1B] border border-[#31504E] shadow-[0_8px_24px_rgba(3,8,9,0.68)] text-[#EAE4D6] select-none"
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F0D5C6] shrink-0">
        <Layers className="w-3.5 h-3.5 text-[#E07955]" />
        <span>Explode</span>
        <span className="font-mono text-[11px] text-[#E8A586] w-8 text-right tabular-nums">
          {Math.round(explodePercent)}%
        </span>
      </div>

      <input
        type="range"
        data-testid="blueprint-explode-slider"
        aria-label="Blueprint explode percentage"
        min={0}
        max={100}
        step={1}
        value={Math.round(explodePercent)}
        onChange={(e) => onChangeExplodePercent(Number(e.target.value))}
        className="w-36 sm:w-44 h-1.5 accent-[#E07955] cursor-pointer"
      />

      <span className="text-[10.5px] text-[#7D9C9A] whitespace-nowrap hidden sm:inline">
        {slotCount} parts
      </span>

      {modifiedCount > 0 && (
        <>
          <div className="w-px h-4 bg-[#223938]" />
          <button
            type="button"
            data-testid="blueprint-reset-all"
            onClick={onResetAllOverrides}
            title="Reset all custom swatches on this asset"
            className="inline-flex items-center gap-1 h-6 px-2 rounded text-[10.5px] font-medium bg-[#18292A] border border-[#345452] text-[#EAE4D6] hover:bg-[#213738] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3 text-[#E07955]" />
            Reset {modifiedCount}
          </button>
        </>
      )}
    </div>
  );
};
