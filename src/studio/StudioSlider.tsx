import React from 'react';
import { RotateCcw } from 'lucide-react';

interface StudioSliderProps {
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  formatValue: (v: number) => string;
  onChange: (v: number) => void;
  ariaLabel?: string;
  tone?: 'teal' | 'warm';
  compact?: boolean;
}

export const StudioSlider = React.memo(function StudioSlider({
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  formatValue,
  onChange,
  ariaLabel,
  tone = 'teal',
  compact = false,
}: StudioSliderProps) {
  const isModified = Math.abs(value - defaultValue) > step * 0.45;
  const defaultPct = Math.min(100, Math.max(0, ((defaultValue - min) / (max - min)) * 100));
  const valuePct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  const fillColor = tone === 'warm' ? '#D4603A' : '#52B3A6';
  const valueTextClass =
    tone === 'warm'
      ? isModified
        ? 'text-[#F29A7C]'
        : 'text-[#F7F1E5]/60'
      : isModified
        ? 'text-[#7DD4C8]'
        : 'text-[#F7F1E5]/60';

  // Highlight fill from default mark when bipolar (min < defaultValue < max), else from left
  const isBipolar = defaultValue > min + (max - min) * 0.08 && defaultValue < max - (max - min) * 0.08;
  const trackLeft = isBipolar ? Math.min(defaultPct, valuePct) : 0;
  const trackWidth = isBipolar ? Math.abs(valuePct - defaultPct) : valuePct;

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2">
        <span className={`${compact ? 'text-[11.5px]' : 'text-xs'} text-[#F7F1E5]/85 truncate`}>
          {label}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {isModified && (
            <button
              type="button"
              aria-label={`Reset ${label}`}
              title={`Reset ${label} to default`}
              onClick={() => onChange(defaultValue)}
              className="p-0.5 rounded text-[#F7F1E5]/45 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          <span className={`font-mono text-[11px] tabular-nums ${valueTextClass}`}>
            {formatValue(value)}
          </span>
        </div>
      </div>

      <div className="relative flex items-center h-4">
        {/* Background rail */}
        <div className="absolute inset-x-0 h-[4px] rounded-full bg-white/[0.09] pointer-events-none" />
        {/* Active range fill */}
        <div
          className="absolute h-[4px] rounded-full pointer-events-none"
          style={{
            left: `${trackLeft}%`,
            width: `${trackWidth}%`,
            backgroundColor: fillColor,
            opacity: isModified ? 0.85 : 0.45,
          }}
        />
        {/* Subtle default tick */}
        {isBipolar && (
          <div
            className="absolute w-[2px] h-2 rounded-full bg-[#F7F1E5]/30 pointer-events-none -translate-x-1/2"
            style={{ left: `${defaultPct}%` }}
          />
        )}
        <input
          type="range"
          aria-label={ariaLabel ?? label}
          min={min}
          max={max}
          step={step}
          value={value}
          onDoubleClick={() => onChange(defaultValue)}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={`relative z-10 w-full studio-slider ${tone === 'warm' ? 'studio-slider-warm' : ''}`}
        />
      </div>
    </div>
  );
});
