import React, { useRef, useState } from 'react';
import {
  Eye,
  Link2,
  RotateCcw,
  Sparkles,
  Unlink2,
} from 'lucide-react';
import {
  EXPRESSION_EYE_SHAPE_OPTIONS,
  EXPRESSION_MOUTH_SHAPE_OPTIONS,
  EXPRESSION_PRESET_BY_ID,
  EXPRESSION_PRESETS,
  EXPRESSION_TELL_OPTIONS,
} from './expressionEngine';
import { INFERENCE_SMOOTHING_OPTIONS } from './expressionInference';
import { StudioSlider } from './StudioSlider';
import type {
  ExpressionConfig,
  ExpressionPresetId,
} from './types';

type ExpressionTab = 'MOODS' | 'FACE' | 'BODY';

interface ExpressionPanelProps {
  expression: ExpressionConfig;
  onSelectPreset: (presetId: ExpressionPresetId) => void;
  onUpdateExpression: (patch: Partial<ExpressionConfig>) => void;
  onCheckpoint?: () => void;
  onReset: () => void;
}

const MOOD_GROUPS: {
  id: 'WARM' | 'PLAYFUL' | 'THOUGHTFUL' | 'DRAMATIC';
  label: string;
}[] = [
  { id: 'WARM', label: 'Warm & Cozy' },
  { id: 'PLAYFUL', label: 'Playful & Cheeky' },
  { id: 'THOUGHTFUL', label: 'Thoughtful & Subtle' },
  { id: 'DRAMATIC', label: 'Dramatic & Comic' },
];

export function ExpressionPanel({
  expression,
  onSelectPreset,
  onUpdateExpression,
  onCheckpoint,
  onReset,
}: ExpressionPanelProps) {
  const [tab, setTab] = useState<ExpressionTab>('MOODS');
  const [lockSymmetry, setLockSymmetry] = useState<boolean>(true);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const gazePadRef = useRef<HTMLDivElement | null>(null);
  const isDraggingGazeRef = useRef<boolean>(false);

  const handleSelectTab = (nextTab: ExpressionTab) => {
    setTab(nextTab);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  };

  const activePreset =
    expression.presetId !== 'custom'
      ? EXPRESSION_PRESET_BY_ID[expression.presetId]
      : null;

  const updateGazeFromPointer = (clientX: number, clientY: number) => {
    const el = gazePadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    onUpdateExpression({
      gazeX: +Math.max(-1, Math.min(1, nx)).toFixed(2),
      gazeY: +Math.max(-1, Math.min(1, ny)).toFixed(2),
    });
  };

  const handleEyeOpenBoth = (v: number) => {
    onUpdateExpression({ eyeOpenLeft: v, eyeOpenRight: v });
  };

  const handleBrowHeightBoth = (v: number) => {
    onUpdateExpression({ browLeftHeight: v, browRightHeight: v });
  };

  const handleBrowTiltBoth = (v: number) => {
    onUpdateExpression({ browLeftTilt: v, browRightTilt: v });
  };

  return (
    <div className="flex flex-col h-full bg-[#0F1718] min-h-0">
      {/* Header */}
      <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold text-[#F7F1E5] truncate">
              {activePreset ? activePreset.label : 'Custom Expression'}
            </h2>
            <p className="text-[11px] text-[#F7F1E5]/50 truncate mt-0.5">
              {activePreset
                ? activePreset.tagline
                : 'Hand-sculpted facial & body acting'}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-pressed={expression.liveFaceEnabled}
              onClick={() => {
                onCheckpoint?.();
                onUpdateExpression({
                  presetId: expression.presetId,
                  liveFaceEnabled: !expression.liveFaceEnabled,
                });
              }}
              title="Toggle live parametric face engine vs static wardrobe face"
              className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                expression.liveFaceEnabled
                  ? 'bg-[#52B3A6]/20 border-[#52B3A6]/45 text-[#8AE0D4]'
                  : 'bg-[#142022] border-white/[0.08] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
              }`}
            >
              {expression.liveFaceEnabled ? 'Live Face' : 'Static Face'}
            </button>
            <button
              type="button"
              aria-label="Reset expression"
              title="Reset expression to Cozy Neutral"
              onClick={onReset}
              className="p-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          role="tablist"
          aria-label="Expression controls"
          className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0A1112] border border-white/[0.06]"
        >
          {(
            [
              { id: 'MOODS' as const, label: 'Moods' },
              { id: 'FACE' as const, label: 'Face' },
              { id: 'BODY' as const, label: 'Body' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(t.id)}
                className={`py-1.5 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1D2E30] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollBodyRef}
        className="flex-1 overflow-y-auto studio-scroll px-4 py-3.5 space-y-4"
      >
        {/* Acting Intensity + Micro-Tells strip on Moods tab */}
        {tab === 'MOODS' && (
        <div
          className="space-y-3 pb-3.5 border-b border-white/[0.07]"
          onPointerDown={() => onCheckpoint?.()}
        >
          <StudioSlider
            label="Acting Intensity"
            value={expression.intensity}
            defaultValue={1}
            min={0}
            max={1.35}
            step={0.05}
            tone="warm"
            compact
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onUpdateExpression({
                presetId: expression.presetId,
                intensity: v,
              })
            }
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#E3B261]" />
                Micro-Tell
              </span>
              {expression.tellId !== 'none' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateExpression({ presetId: expression.presetId, tellId: 'none' })
                  }
                  className="text-[10.5px] text-[#F7F1E5]/45 hover:text-[#F7F1E5]"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {EXPRESSION_TELL_OPTIONS.map((opt) => {
                const active = expression.tellId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateExpression({
                        presetId: expression.presetId,
                        tellId: opt.id,
                      })
                    }
                    className={`py-1.5 px-1 rounded-md text-[10.5px] font-medium border truncate transition-colors ${
                      active
                        ? 'bg-[#D4603A]/24 border-[#D4603A]/60 text-[#F7F1E5]'
                        : 'bg-[#121D1E] border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:border-white/15'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">
                Inference Smoothing
              </span>
              <span className="text-[10px] font-mono text-[#7DD4C8]/80">
                {INFERENCE_SMOOTHING_OPTIONS.find(
                  (o) => o.id === (expression.inferenceMode ?? 'natural')
                )?.label ?? 'Natural Acting'}
              </span>
            </div>
            <div
              role="group"
              aria-label="Expression inference smoothing"
              className="grid grid-cols-4 gap-1"
            >
              {INFERENCE_SMOOTHING_OPTIONS.map((opt) => {
                const active = (expression.inferenceMode ?? 'natural') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    title={opt.desc}
                    onClick={() =>
                      onUpdateExpression({
                        presetId: expression.presetId,
                        inferenceMode: opt.id,
                      })
                    }
                    className={`py-1.5 px-1 rounded-md text-[10.5px] font-medium border truncate transition-colors ${
                      active
                        ? 'bg-[#52B3A6]/22 border-[#52B3A6]/60 text-[#F7F1E5]'
                        : 'bg-[#121D1E] border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:border-white/15'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* TAB 1: MOOD PRESETS */}
        {tab === 'MOODS' && (
          <div className="space-y-4">
            {MOOD_GROUPS.map((group) => {
              const items = EXPRESSION_PRESETS.filter((p) => p.group === group.id);
              return (
                <section key={group.id} className="space-y-2">
                  <h3 className="text-[11px] font-semibold text-[#F7F1E5]/52">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {items.map((preset, idx) => {
                      const active = expression.presetId === preset.id;
                      const isTrailingOdd = items.length % 2 === 1 && idx === items.length - 1;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectPreset(preset.id)}
                          className={`text-left p-2.5 rounded-lg border transition-colors ${
                            isTrailingOdd ? 'col-span-2' : ''
                          } ${
                            active
                              ? 'bg-[#1B2D2F] border-[#52B3A6]/65 text-[#F7F1E5]'
                              : 'bg-[#121D1F] border-white/[0.06] text-[#F7F1E5]/80 hover:bg-[#172527] hover:border-white/15'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: preset.accentHex }}
                            />
                            <span className="text-[11.5px] font-semibold truncate">
                              {preset.label}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-[#F7F1E5]/48 mt-1 leading-snug line-clamp-2">
                            {preset.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* TAB 2: FACE SCULPT */}
        {tab === 'FACE' && (
          <div className="space-y-4" onPointerDown={() => onCheckpoint?.()}>
            {/* Interactive 2D Gaze Target Pad */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#F7F1E5]/60 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#7DD4C8]" />
                  Eye Gaze Direction
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateExpression({ gazeX: 0, gazeY: 0 })}
                  className="font-mono text-[10.5px] tabular-nums text-[#7DD4C8] hover:text-[#9EF3E8]"
                >
                  {expression.gazeX >= 0 ? '+' : ''}
                  {Math.round(expression.gazeX * 100)},{' '}
                  {expression.gazeY >= 0 ? '+' : ''}
                  {Math.round(expression.gazeY * 100)} · Center
                </button>
              </div>
              <div
                ref={gazePadRef}
                role="application"
                aria-label="Eye gaze direction pad"
                onPointerDown={(e) => {
                  isDraggingGazeRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateGazeFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDraggingGazeRef.current) return;
                  updateGazeFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  isDraggingGazeRef.current = false;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
                onDoubleClick={() => onUpdateExpression({ gazeX: 0, gazeY: 0 })}
                className="relative h-24 rounded-lg bg-[#0A1213] border border-white/[0.09] cursor-crosshair select-none touch-none overflow-hidden"
              >
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.07]" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-white/[0.07]" />
                <span className="absolute top-1 left-2 text-[9.5px] text-[#F7F1E5]/30">Up</span>
                <span className="absolute bottom-1 left-2 text-[9.5px] text-[#F7F1E5]/30">Down</span>
                <div
                  className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-[#52B3A6] border-2 border-[#F7F1E5] shadow pointer-events-none"
                  style={{
                    left: `${((expression.gazeX + 1) / 2) * 100}%`,
                    top: `${((expression.gazeY + 1) / 2) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Eyes Section */}
            <div className="space-y-3 pt-3 border-t border-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#F7F1E5]/60">
                  Eyes &amp; Brows
                </span>
                <button
                  type="button"
                  onClick={() => setLockSymmetry((v) => !v)}
                  className="flex items-center gap-1 text-[10.5px] font-medium text-[#7DD4C8] hover:text-[#9EF3E8]"
                >
                  {lockSymmetry ? (
                    <>
                      <Link2 className="w-3 h-3" />
                      Symmetric L/R
                    </>
                  ) : (
                    <>
                      <Unlink2 className="w-3 h-3 text-[#E3B261]" />
                      <span className="text-[#E3B261]">Independent L/R</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {EXPRESSION_EYE_SHAPE_OPTIONS.map((opt) => {
                  const active = expression.eyeShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateExpression({ eyeShape: opt.id })}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#1D2E30] border-[#52B3A6]/55 text-[#F7F1E5]'
                          : 'bg-[#121D1E] border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {lockSymmetry ? (
                <StudioSlider
                  label="Eye Openness"
                  value={(expression.eyeOpenLeft + expression.eyeOpenRight) * 0.5}
                  defaultValue={1}
                  min={0}
                  max={1.35}
                  step={0.05}
                  compact
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={handleEyeOpenBoth}
                />
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <StudioSlider
                    label="Left Eye"
                    value={expression.eyeOpenLeft}
                    defaultValue={1}
                    min={0}
                    max={1.35}
                    step={0.05}
                    compact
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ eyeOpenLeft: v })}
                  />
                  <StudioSlider
                    label="Right Eye"
                    value={expression.eyeOpenRight}
                    defaultValue={1}
                    min={0}
                    max={1.35}
                    step={0.05}
                    compact
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ eyeOpenRight: v })}
                  />
                </div>
              )}

              <StudioSlider
                label="Cheek Squint"
                value={expression.eyeSquint}
                defaultValue={0.08}
                min={0}
                max={1}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ eyeSquint: v })}
              />

              <StudioSlider
                label="Pupil Size"
                value={expression.pupilScale}
                defaultValue={1}
                min={0.55}
                max={1.3}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ pupilScale: v })}
              />
              <StudioSlider
                label="Eye Glisten / Dew"
                value={expression.eyeMoisture}
                defaultValue={0.06}
                min={0}
                max={1}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ eyeMoisture: v })}
              />

              {lockSymmetry ? (
                <>
                  <StudioSlider
                    label="Brow Height"
                    value={(expression.browLeftHeight + expression.browRightHeight) * 0.5}
                    defaultValue={0.06}
                    min={-1}
                    max={1}
                    step={0.05}
                    tone="warm"
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={handleBrowHeightBoth}
                  />
                  <StudioSlider
                    label="Brow Tilt (Furrow / Soft)"
                    value={(expression.browLeftTilt + expression.browRightTilt) * 0.5}
                    defaultValue={0.04}
                    min={-1}
                    max={1}
                    step={0.05}
                    tone="warm"
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={handleBrowTiltBoth}
                  />
                </>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-2.5">
                    <StudioSlider
                      label="L Brow Height"
                      value={expression.browLeftHeight}
                      defaultValue={0.06}
                      min={-1}
                      max={1}
                      step={0.05}
                      tone="warm"
                      compact
                      formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`}
                      onChange={(v) => onUpdateExpression({ browLeftHeight: v })}
                    />
                    <StudioSlider
                      label="R Brow Height"
                      value={expression.browRightHeight}
                      defaultValue={0.06}
                      min={-1}
                      max={1}
                      step={0.05}
                      tone="warm"
                      compact
                      formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`}
                      onChange={(v) => onUpdateExpression({ browRightHeight: v })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <StudioSlider
                      label="L Brow Tilt"
                      value={expression.browLeftTilt}
                      defaultValue={0.04}
                      min={-1}
                      max={1}
                      step={0.05}
                      tone="warm"
                      compact
                      formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`}
                      onChange={(v) => onUpdateExpression({ browLeftTilt: v })}
                    />
                    <StudioSlider
                      label="R Brow Tilt"
                      value={expression.browRightTilt}
                      defaultValue={0.04}
                      min={-1}
                      max={1}
                      step={0.05}
                      tone="warm"
                      compact
                      formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`}
                      onChange={(v) => onUpdateExpression({ browRightTilt: v })}
                    />
                  </div>
                </div>
              )}

              <StudioSlider
                label="Brow Furrow Knit"
                value={expression.browFurrow}
                defaultValue={0}
                min={0}
                max={1}
                step={0.05}
                tone="warm"
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ browFurrow: v })}
              />
            </div>

            {/* Mouth & Blush Section */}
            <div className="space-y-3 pt-3 border-t border-white/[0.07]">
              <span className="text-[11px] font-semibold text-[#F7F1E5]/60 block">
                Mouth &amp; Blush
              </span>

              <div className="grid grid-cols-3 gap-1">
                {EXPRESSION_MOUTH_SHAPE_OPTIONS.map((opt) => {
                  const active = expression.mouthShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateExpression({ mouthShape: opt.id })}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#1D2E30] border-[#52B3A6]/55 text-[#F7F1E5]'
                          : 'bg-[#121D1E] border-white/[0.06] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <StudioSlider
                label="Smile / Frown Curve"
                value={expression.mouthCurve}
                defaultValue={0.42}
                min={-1}
                max={1}
                step={0.05}
                tone="warm"
                compact
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ mouthCurve: v })}
              />
              <StudioSlider
                label="Mouth Open"
                value={expression.mouthOpen}
                defaultValue={0}
                min={0}
                max={1}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ mouthOpen: v })}
              />
              <StudioSlider
                label="Mouth Width"
                value={expression.mouthWidth}
                defaultValue={1}
                min={0.5}
                max={1.45}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ mouthWidth: v })}
              />
              <StudioSlider
                label="Smirk Skew"
                value={expression.mouthSkew}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                compact
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ mouthSkew: v })}
              />
              <StudioSlider
                label="Lip Purse / Pucker"
                value={expression.mouthPucker}
                defaultValue={0}
                min={0}
                max={1}
                step={0.05}
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ mouthPucker: v })}
              />
              <StudioSlider
                label="Cheek Lift / Puff"
                value={expression.cheekPuff}
                defaultValue={0.16}
                min={-0.3}
                max={1}
                step={0.05}
                tone="warm"
                compact
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ cheekPuff: v })}
              />
              <StudioSlider
                label="Cheek Blush"
                value={expression.blushIntensity}
                defaultValue={0.62}
                min={0}
                max={1.6}
                step={0.05}
                tone="warm"
                compact
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ blushIntensity: v })}
              />
            </div>

            {/* Organic Life Toggles */}
            <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-[#F7F1E5]/80">Organic auto-blink</span>
                <input
                  type="checkbox"
                  checked={expression.autoBlink}
                  onChange={(e) =>
                    onUpdateExpression({
                      presetId: expression.presetId,
                      autoBlink: e.target.checked,
                    })
                  }
                  className="accent-[#52B3A6] w-4 h-4 rounded"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-[#F7F1E5]/80">Eye-dart micro-saccades</span>
                <input
                  type="checkbox"
                  checked={expression.eyeDart}
                  onChange={(e) =>
                    onUpdateExpression({
                      presetId: expression.presetId,
                      eyeDart: e.target.checked,
                    })
                  }
                  className="accent-[#52B3A6] w-4 h-4 rounded"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 3: BODY LANGUAGE & RIG FLEX */}
        {tab === 'BODY' && (
          <div className="space-y-4" onPointerDown={() => onCheckpoint?.()}>
            <div className="space-y-3">
              <span className="text-[11px] font-semibold text-[#F7F1E5]/60 block">
                Spine &amp; Posture
              </span>
              <StudioSlider
                label="Spine C-Curve Bend"
                value={expression.spineBend}
                defaultValue={0.05}
                min={-1}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ spineBend: v })}
              />
              <StudioSlider
                label="Chest Puff / Deflate"
                value={expression.chestPuff}
                defaultValue={0.04}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ chestPuff: v })}
              />
              <StudioSlider
                label="Shoulder Shrug"
                value={expression.shoulderShrug}
                defaultValue={0}
                min={-0.6}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ shoulderShrug: v })}
              />
              <StudioSlider
                label="Shoulder Twist"
                value={expression.shoulderTwist}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ shoulderTwist: v })}
              />
              <StudioSlider
                label="Head Tuck / Crane"
                value={expression.headBob}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ headBob: v })}
              />
            </div>

            <div className="space-y-3 pt-3 border-t border-white/[0.07]">
              <span className="text-[11px] font-semibold text-[#F7F1E5]/60 block">
                Plush Arm Flex
              </span>
              <StudioSlider
                label="Near Arm Curve"
                value={expression.armCurveNear}
                defaultValue={0.1}
                min={-1}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armCurveNear: v })}
              />
              <StudioSlider
                label="Far Arm Curve"
                value={expression.armCurveFar}
                defaultValue={-0.06}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armCurveFar: v })}
              />
            </div>

            <div className="space-y-3 pt-3 border-t border-white/[0.07]">
              <span className="text-[11px] font-semibold text-[#F7F1E5]/60 block">
                Breathing &amp; Micro-Tremor
              </span>
              <StudioSlider
                label="Breath Depth"
                value={expression.breathDepth}
                defaultValue={0.45}
                min={0}
                max={1.4}
                step={0.05}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ breathDepth: v })}
              />
              <StudioSlider
                label="Breath Tempo"
                value={expression.breathRate}
                defaultValue={1}
                min={0.4}
                max={2.4}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}×`}
                onChange={(v) => onUpdateExpression({ breathRate: v })}
              />
              <StudioSlider
                label="Shiver / Tremor"
                value={expression.shiverIntensity}
                defaultValue={0}
                min={0}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ shiverIntensity: v })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
