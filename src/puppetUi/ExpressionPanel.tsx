import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  Link2,
  RotateCcw,
  Sparkles,
  Unlink2,
} from 'lucide-react';
import {
  applyBodyExpressionPreset,
  BODY_EXPRESSION_PRESETS,
  EXPRESSION_EYE_SHAPE_OPTIONS,
  EXPRESSION_MOUTH_SHAPE_OPTIONS,
  EXPRESSION_PRESET_BY_ID,
  EXPRESSION_PRESETS,
  EXPRESSION_TELL_OPTIONS,
} from '../puppetEngine/expressionEngine';
import { INFERENCE_SMOOTHING_OPTIONS } from '../puppetEngine/expressionInference';
import { StudioSlider } from '../shell/StudioSlider';
import type {
  BodyExpressionPresetId,
  ExpressionConfig,
  ExpressionPresetId,
} from '../puppetEngine/types';

type ExpressionTab = 'MOODS' | 'FACE' | 'BODY';
type MoodFilterId = 'ALL' | 'WARM' | 'PLAYFUL' | 'THOUGHTFUL' | 'DRAMATIC';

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
  const [moodFilter, setMoodFilter] = useState<MoodFilterId>('ALL');
  const [lockSymmetry, setLockSymmetry] = useState<boolean>(true);
  const [showMoodExtras, setShowMoodExtras] = useState<boolean>(false);
  const [showEyeDetails, setShowEyeDetails] = useState<boolean>(false);
  const [showMouthDetails, setShowMouthDetails] = useState<boolean>(false);
  const [showUpperBodyDetails, setShowUpperBodyDetails] = useState<boolean>(false);
  const [showBreathDetails, setShowBreathDetails] = useState<boolean>(false);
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

  const activeTell = EXPRESSION_TELL_OPTIONS.find((o) => o.id === expression.tellId);
  const activeFeel = INFERENCE_SMOOTHING_OPTIONS.find(
    (o) => o.id === (expression.inferenceMode ?? 'natural')
  );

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

  const handleSelectBodyPreset = (bodyPresetId: BodyExpressionPresetId) => {
    onCheckpoint?.();
    const next = applyBodyExpressionPreset(expression, bodyPresetId);
    onUpdateExpression({
      bodyPresetId: next.bodyPresetId,
      spineBend: next.spineBend,
      chestPuff: next.chestPuff,
      shoulderShrug: next.shoulderShrug,
      shoulderTwist: next.shoulderTwist,
      armCurveNear: next.armCurveNear,
      armCurveFar: next.armCurveFar,
      armRaiseNear: next.armRaiseNear,
      armRaiseFar: next.armRaiseFar,
      headBob: next.headBob,
      bodyTilt: next.bodyTilt,
      postureSquash: next.postureSquash,
      breathDepth: next.breathDepth,
      breathRate: next.breathRate,
      shiverIntensity: next.shiverIntensity,
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#111A1B] min-h-0">
      {/* Calm Header */}
      <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-white/[0.07] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold text-[#F7F1E5] truncate">
              {activePreset ? activePreset.label : 'Custom Expression'}
            </h2>
            <p className="text-[11px] text-[#F7F1E5]/48 truncate mt-0.5">
              {activePreset ? activePreset.tagline : 'Custom face & body acting'}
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
              title="Switch between animated moods and a simple still face"
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                expression.liveFaceEnabled
                  ? 'bg-[#52B3A6]/20 text-[#8AE0D4]'
                  : 'bg-white/[0.05] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
              }`}
            >
              {expression.liveFaceEnabled ? 'Animated' : 'Simple'}
            </button>
            <button
              type="button"
              aria-label="Reset expression"
              title="Reset to Cozy Neutral"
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
          className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0A1112]"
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
        className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5"
      >
        {/* TAB 1: MOODS (Clean Strength + Collapsible Extras + Mood Grid) */}
        {tab === 'MOODS' && (
          <>
            <div className="space-y-3" onPointerDown={() => onCheckpoint?.()}>
              <StudioSlider
                label="Mood Strength"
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

              {/* Collapsible Acting Extras (Tell + Transition Feel) */}
              <div className="pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  aria-expanded={showMoodExtras}
                  onClick={() => setShowMoodExtras((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 py-1 text-left text-xs font-medium text-[#F7F1E5]/78 hover:text-[#F7F1E5] transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E3B261]" />
                    <span>Little Touches &amp; Feel</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-[#F7F1E5]/48">
                    <span>
                      {activeTell && activeTell.id !== 'none' ? activeTell.shortLabel : 'None'} ·{' '}
                      {activeFeel?.shortLabel ?? 'Natural'}
                    </span>
                    {showMoodExtras ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {showMoodExtras && (
                  <div className="space-y-3.5 pt-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#F7F1E5]/55">
                          Little Touch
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
                              className={`py-1.5 px-1 rounded-md text-[10.5px] font-medium truncate transition-colors ${
                                active
                                  ? 'bg-[#D4603A]/24 ring-1 ring-[#D4603A]/60 text-[#F7F1E5]'
                                  : 'bg-white/[0.04] text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.07]'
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
                          Movement Feel
                        </span>
                        <span className="text-[11px] text-[#7DD4C8]/80">
                          {activeFeel?.label ?? 'Natural'}
                        </span>
                      </div>
                      <div
                        role="group"
                        aria-label="Movement feel"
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
                              className={`py-1.5 px-1 rounded-md text-[10.5px] font-medium truncate transition-colors ${
                                active
                                  ? 'bg-[#52B3A6]/22 ring-1 ring-[#52B3A6]/60 text-[#F7F1E5]'
                                  : 'bg-white/[0.04] text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.07]'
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
              </div>
            </div>

            <div className="space-y-3.5 pt-3 border-t border-white/[0.07]">
              <div
                role="group"
                aria-label="Filter moods by category"
                className="grid grid-cols-5 gap-1"
              >
                {(
                  [
                    { id: 'ALL' as const, label: 'All' },
                    { id: 'WARM' as const, label: 'Warm' },
                    { id: 'PLAYFUL' as const, label: 'Playful' },
                    { id: 'THOUGHTFUL' as const, label: 'Subtle' },
                    { id: 'DRAMATIC' as const, label: 'Big' },
                  ] as const
                ).map((f) => {
                  const active = moodFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMoodFilter(f.id)}
                      className={`py-1 px-1 rounded-md text-[10.5px] font-medium truncate transition-colors ${
                        active
                          ? 'bg-[#1D2E30] text-[#F7F1E5] ring-1 ring-[#52B3A6]/60'
                          : 'bg-white/[0.03] text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {MOOD_GROUPS.filter((g) => moodFilter === 'ALL' || g.id === moodFilter).map((group) => {
                const items = EXPRESSION_PRESETS.filter((p) => p.group === group.id);
                return (
                  <section key={group.id} className="space-y-2">
                    <h3 className="text-[11px] font-semibold text-[#F7F1E5]/50">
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
                            className={`text-left px-2.5 py-2 rounded-lg transition-colors ${
                              isTrailingOdd ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/70 text-[#F7F1E5]'
                                : 'bg-white/[0.03] text-[#F7F1E5]/82 hover:bg-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: preset.accentHex }}
                              />
                              <span className="text-xs font-medium truncate">
                                {preset.label}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 2: FACE SCULPT (Core controls visible; micro-details tucked cleanly) */}
        {tab === 'FACE' && (
          <div className="space-y-5" onPointerDown={() => onCheckpoint?.()}>
            {/* Interactive 2D Gaze Target Pad */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F7F1E5]/85 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#7DD4C8]" />
                  Eye Direction
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateExpression({ gazeX: 0, gazeY: 0 })}
                  className="text-[11px] font-medium text-[#7DD4C8] hover:text-[#9EF3E8]"
                >
                  Center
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
                className="relative h-22 rounded-lg bg-[#0A1112] border border-white/[0.08] cursor-crosshair select-none touch-none overflow-hidden"
              >
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.07]" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-white/[0.07]" />
                <div
                  className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-[#52B3A6] border-2 border-[#F7F1E5] shadow pointer-events-none"
                  style={{
                    left: `${((expression.gazeX + 1) / 2) * 100}%`,
                    top: `${((expression.gazeY + 1) / 2) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Core Eyes & Mouth */}
            <div className="space-y-3 pt-4 border-t border-white/[0.07]">
              <span className="text-xs font-semibold text-[#F7F1E5]/85 block">Eyes</span>
              <div className="grid grid-cols-2 gap-1">
                {EXPRESSION_EYE_SHAPE_OPTIONS.map((opt) => {
                  const active = expression.eyeShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateExpression({ eyeShape: opt.id })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium truncate transition-colors ${
                        active
                          ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/65 text-[#F7F1E5]'
                          : 'bg-white/[0.03] text-[#F7F1E5]/62 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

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

              {/* Collapsible Eye & Brow Fine Details */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={showEyeDetails}
                  onClick={() => setShowEyeDetails((v) => !v)}
                  className="w-full flex items-center justify-between py-1 text-[11.5px] font-medium text-[#F7F1E5]/65 hover:text-[#F7F1E5]"
                >
                  <span>More Eye &amp; Brow Controls</span>
                  {showEyeDetails ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
                  )}
                </button>

                {showEyeDetails && (
                  <div className="space-y-3 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#F7F1E5]/50">Move Sides</span>
                      <button
                        type="button"
                        onClick={() => setLockSymmetry((v) => !v)}
                        className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#9EF3E8]"
                      >
                        {lockSymmetry ? (
                          <>
                            <Link2 className="w-3 h-3" />
                            Both Together
                          </>
                        ) : (
                          <>
                            <Unlink2 className="w-3 h-3 text-[#E3B261]" />
                            <span className="text-[#E3B261]">Each Side</span>
                          </>
                        )}
                      </button>
                    </div>

                    {!lockSymmetry && (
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
                      label="Eye Size"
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
                      label="Eye Sparkle"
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
                          label="Brow Tilt"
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
                      <div className="space-y-2.5">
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
                      label="Brow Squeeze"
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
                )}
              </div>
            </div>

            {/* Mouth & Blush Section */}
            <div className="space-y-3 pt-4 border-t border-white/[0.07]">
              <span className="text-xs font-semibold text-[#F7F1E5]/85 block">
                Mouth &amp; Cheeks
              </span>

              <div className="grid grid-cols-2 gap-1">
                {EXPRESSION_MOUTH_SHAPE_OPTIONS.map((opt) => {
                  const active = expression.mouthShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateExpression({ mouthShape: opt.id })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium truncate transition-colors ${
                        active
                          ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/65 text-[#F7F1E5]'
                          : 'bg-white/[0.03] text-[#F7F1E5]/62 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <StudioSlider
                label="Smile / Frown"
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

              {/* Collapsible Mouth & Living Motion Fine Details */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={showMouthDetails}
                  onClick={() => setShowMouthDetails((v) => !v)}
                  className="w-full flex items-center justify-between py-1 text-[11.5px] font-medium text-[#F7F1E5]/65 hover:text-[#F7F1E5]"
                >
                  <span>More Mouth &amp; Blinks</span>
                  {showMouthDetails ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
                  )}
                </button>

                {showMouthDetails && (
                  <div className="space-y-3 pt-2.5">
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
                      label="Smile Tilt"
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
                      label="Pout"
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
                      label="Cheek Lift"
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
                    <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs text-[#F7F1E5]/80">Natural blinking</span>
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
                        <span className="text-xs text-[#F7F1E5]/80">Natural glancing</span>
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
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BODY LANGUAGE & LIVELY POSES */}
        {tab === 'BODY' && (
          <div className="space-y-5" onPointerDown={() => onCheckpoint?.()}>
            {/* Composable 12-Preset Body Pose Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F7F1E5]/85">Body Pose</span>
                <span className="text-[11px] text-[#F7F1E5]/45">Mix with any face</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BODY_EXPRESSION_PRESETS.map((bp) => {
                  const active = (expression.bodyPresetId ?? 'relaxed_neutral') === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      aria-pressed={active}
                      title={bp.tagline}
                      onClick={() => handleSelectBodyPreset(bp.id)}
                      className={`text-left px-2.5 py-2 rounded-lg transition-colors ${
                        active
                          ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/70 text-[#F7F1E5]'
                          : 'bg-white/[0.03] text-[#F7F1E5]/80 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: bp.accentHex }}
                        />
                        <span className="text-xs font-medium truncate">{bp.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/[0.07]">
              <span className="text-xs font-semibold text-[#F7F1E5]/85 block">
                Posture &amp; Arms
              </span>
              <StudioSlider
                label="Forward / Back Lean"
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
                label="Side Tilt"
                value={expression.bodyTilt ?? 0}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ bodyTilt: v })}
              />
              <StudioSlider
                label="Squash & Stretch"
                value={expression.postureSquash ?? 0}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                tone="warm"
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ postureSquash: v })}
              />
              <StudioSlider
                label="Front Arm Lift"
                value={expression.armRaiseNear ?? 0}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armRaiseNear: v })}
              />
              <StudioSlider
                label="Back Arm Lift"
                value={expression.armRaiseFar ?? 0}
                defaultValue={0}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armRaiseFar: v })}
              />
              <StudioSlider
                label="Front Arm Bend"
                value={expression.armCurveNear}
                defaultValue={0.1}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armCurveNear: v })}
              />
              <StudioSlider
                label="Back Arm Bend"
                value={expression.armCurveFar}
                defaultValue={-0.06}
                min={-1}
                max={1}
                step={0.05}
                formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateExpression({ armCurveFar: v })}
              />
            </div>

            <div className="pt-4 border-t border-white/[0.07]">
              <button
                type="button"
                aria-expanded={showUpperBodyDetails}
                onClick={() => setShowUpperBodyDetails((v) => !v)}
                className="w-full flex items-center justify-between py-1 text-xs font-medium text-[#F7F1E5]/72 hover:text-[#F7F1E5]"
              >
                <span>Shoulders, Chest &amp; Chin</span>
                {showUpperBodyDetails ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
                )}
              </button>
              {showUpperBodyDetails && (
                <div className="space-y-3 pt-3">
                  <StudioSlider
                    label="Shoulder Shrug"
                    value={expression.shoulderShrug}
                    defaultValue={0}
                    min={-0.6}
                    max={1}
                    step={0.05}
                    tone="warm"
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ shoulderShrug: v })}
                  />
                  <StudioSlider
                    label="Chest Out"
                    value={expression.chestPuff}
                    defaultValue={0.04}
                    min={-1}
                    max={1}
                    step={0.05}
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ chestPuff: v })}
                  />
                  <StudioSlider
                    label="Shoulder Twist"
                    value={expression.shoulderTwist}
                    defaultValue={0}
                    min={-1}
                    max={1}
                    step={0.05}
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ shoulderTwist: v })}
                  />
                  <StudioSlider
                    label="Chin Tuck"
                    value={expression.headBob}
                    defaultValue={0}
                    min={-1}
                    max={1}
                    step={0.05}
                    compact
                    formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ headBob: v })}
                  />
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/[0.07]">
              <button
                type="button"
                aria-expanded={showBreathDetails}
                onClick={() => setShowBreathDetails((v) => !v)}
                className="w-full flex items-center justify-between py-1 text-xs font-medium text-[#F7F1E5]/72 hover:text-[#F7F1E5]"
              >
                <span>Breathing &amp; Shiver</span>
                {showBreathDetails ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
                )}
              </button>
              {showBreathDetails && (
                <div className="space-y-3 pt-3">
                  <StudioSlider
                    label="Breath Depth"
                    value={expression.breathDepth}
                    defaultValue={0.45}
                    min={0}
                    max={1.4}
                    step={0.05}
                    compact
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ breathDepth: v })}
                  />
                  <StudioSlider
                    label="Breath Pace"
                    value={expression.breathRate}
                    defaultValue={1}
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    compact
                    formatValue={(v) => `${v.toFixed(1)}×`}
                    onChange={(v) => onUpdateExpression({ breathRate: v })}
                  />
                  <StudioSlider
                    label="Shiver"
                    value={expression.shiverIntensity}
                    defaultValue={0}
                    min={0}
                    max={1}
                    step={0.05}
                    tone="warm"
                    compact
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => onUpdateExpression({ shiverIntensity: v })}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
