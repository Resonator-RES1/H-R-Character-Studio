import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  Layers2,
  Move,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SIMULATION_ANIM_PRESETS } from '../puppetEngine/constants';
import type { StageRenderMode } from '../shell/stage/dioramaMath';
import {
  applyStudioLightingPreset,
  STUDIO_LIGHTING_PRESET_LIST,
  STUDIO_LIGHTING_PRESETS,
  STUDIO_SHADER_MODE_OPTIONS,
  type StudioLightingShaderConfig,
} from '../shell/studioLighting';
import type { ActiveViewFilter, AnimPresetId, Direction4 } from '../puppetEngine/types';

const VIEW_OPTIONS: { id: ActiveViewFilter; label: string; title: string }[] = [
  { id: 'ALL', label: 'All', title: 'Show all 4 angles' },
  { id: 'SE', label: 'Front R', title: 'Front right' },
  { id: 'SW', label: 'Front L', title: 'Front left' },
  { id: 'NE', label: 'Back R', title: 'Back right' },
  { id: 'NW', label: 'Back L', title: 'Back left' },
];

const DIRECTION_FRIENDLY: Record<Direction4, string> = {
  SE: 'Front R',
  SW: 'Front L',
  NE: 'Back R',
  NW: 'Back L',
};

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

interface StageToolbarProps {
  activeView: ActiveViewFilter;
  onSelectView: (view: ActiveViewFilter) => void;
  stageMode: StageRenderMode;
  onStageModeChange: (mode: StageRenderMode) => void;
  dioramaDir: Direction4;
  onReset3DCamera: () => void;
  animPreset: AnimPresetId;
  onSelectAnimPreset: (preset: AnimPresetId) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  animSpeed: number;
  onAnimSpeedChange: (speed: number) => void;
  scrubTime: number | null;
  timelineLoopSec: number;
  timelineInputRef: React.RefObject<HTMLInputElement | null>;
  timelineLabelRef: React.RefObject<HTMLSpanElement | null>;
  onScrubChange: (t: number) => void;
  onScrubRelease: () => void;
  onTriggerBounce: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  showRig: boolean;
  onToggleRig: () => void;
  showGhosts: boolean;
  onToggleGhosts: () => void;
  debugDepth: boolean;
  onToggleDebugDepth: () => void;
  useStickerFilter: boolean;
  onToggleSticker: () => void;
  lightingConfig?: StudioLightingShaderConfig;
  onLightingConfigChange?: (next: StudioLightingShaderConfig) => void;
}

type OpenPopover = 'MOTION' | 'VIEW' | 'LIGHT' | 'DISPLAY' | null;

export const StageToolbar = React.memo(function StageToolbar({
  activeView,
  onSelectView,
  stageMode,
  onStageModeChange,
  dioramaDir,
  onReset3DCamera,
  animPreset,
  onSelectAnimPreset,
  isPlaying,
  onTogglePlay,
  animSpeed,
  onAnimSpeedChange,
  scrubTime,
  timelineLoopSec,
  timelineInputRef,
  timelineLabelRef,
  onScrubChange,
  onScrubRelease,
  onTriggerBounce,
  zoom,
  onZoomChange,
  showRig,
  onToggleRig,
  showGhosts,
  onToggleGhosts,
  debugDepth,
  onToggleDebugDepth,
  useStickerFilter,
  onToggleSticker,
  lightingConfig,
  onLightingConfigChange,
}: StageToolbarProps) {
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPopover]);

  const activeAnimShort =
    SIMULATION_ANIM_PRESETS.find((p) => p.id === animPreset)?.shortLabel ?? animPreset;
  const activeViewLabel = VIEW_OPTIONS.find((v) => v.id === activeView)?.label ?? 'All';
  const hasDisplayOverlay = showGhosts || debugDepth || useStickerFilter || Math.abs(zoom - 1) > 0.02;

  return (
    <div
      ref={rootRef}
      className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-16px)]"
    >
      {/* Motion & Playback Popover */}
      {openPopover === 'MOTION' && (
        <div
          role="dialog"
          aria-label="Motion and playback controls"
          className="absolute bottom-full left-0 mb-2.5 w-[290px] sm:w-[316px] max-w-[calc(100vw-24px)] rounded-xl bg-[#10191A]/98 border border-white/[0.11] shadow-[0_16px_44px_rgba(0,0,0,0.58)] p-3.5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F7F1E5]">Movement Preview</span>
            <button
              type="button"
              onClick={onTriggerBounce}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.11] text-[11px] font-medium text-[#8AE0D4] transition-colors whitespace-nowrap"
            >
              <Wind className="w-3 h-3" />
              Bounce
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {SIMULATION_ANIM_PRESETS.map((preset) => {
              const active = animPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectAnimPreset(preset.id)}
                  className={`px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors truncate ${
                    active
                      ? 'bg-[#D4603A] text-[#F7F1E5]'
                      : 'bg-white/[0.04] text-[#F7F1E5]/75 hover:bg-white/[0.08] hover:text-[#F7F1E5]'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">Speed</span>
              <div className="flex items-center gap-1">
                {SPEED_OPTIONS.map((spd) => {
                  const active = Math.abs(animSpeed - spd) < 0.05;
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onAnimSpeedChange(spd)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums transition-colors ${
                        active
                          ? 'bg-[#52B3A6]/25 text-[#8AE0D4] font-semibold'
                          : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                      }`}
                    >
                      {spd}×
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/55">Preview Time</span>
                <span
                  ref={timelineLabelRef}
                  className="font-mono tabular-nums text-[#8AE0D4]"
                >
                  {(scrubTime ?? 0).toFixed(2)}s
                </span>
              </div>
              <input
                ref={timelineInputRef}
                type="range"
                aria-label="Preview time slider"
                min={0}
                max={timelineLoopSec}
                step={0.02}
                defaultValue={0}
                onChange={(e) => onScrubChange(parseFloat(e.target.value))}
                onPointerUp={onScrubRelease}
                onTouchEnd={onScrubRelease}
                className="w-full studio-slider-standalone"
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Angle Picker Popover */}
      {openPopover === 'VIEW' && stageMode === '2D' && (
        <div
          role="dialog"
          aria-label="Select turnaround angle"
          className="sm:hidden absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 rounded-xl bg-[#10191A]/98 border border-white/[0.11] shadow-[0_16px_44px_rgba(0,0,0,0.58)] p-2 flex items-center gap-1"
        >
          {VIEW_OPTIONS.map((opt) => {
            const active = activeView === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSelectView(opt.id);
                  setOpenPopover(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#D4603A] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Studio Lighting & Shader Popover (Synced across Puppet, Rooms, Props & Swatches) */}
      {openPopover === 'LIGHT' && lightingConfig && onLightingConfigChange && (
        <div
          role="dialog"
          aria-label="Studio lighting and shader options"
          className="absolute bottom-full right-0 mb-2.5 w-[292px] max-w-[calc(100vw-24px)] rounded-xl bg-[#10191A]/98 border border-white/[0.11] shadow-[0_16px_44px_rgba(0,0,0,0.58)] p-3.5 space-y-3"
        >
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-[#F7F1E5]/55">Shader Mode</span>
            <div className="grid grid-cols-3 gap-1">
              {STUDIO_SHADER_MODE_OPTIONS.map((opt) => {
                const active = lightingConfig.shaderMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.summary}
                    onClick={() =>
                      onLightingConfigChange({ ...lightingConfig, shaderMode: opt.id })
                    }
                    className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#D4603A] text-[#F7F1E5]'
                        : 'bg-white/[0.05] text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.1]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
            <span className="text-[11px] font-medium text-[#F7F1E5]/55">Lighting Rig</span>
            <div className="grid grid-cols-3 gap-1">
              {STUDIO_LIGHTING_PRESET_LIST.map((rig) => {
                const active = lightingConfig.presetId === rig.id;
                return (
                  <button
                    key={rig.id}
                    type="button"
                    title={rig.description}
                    onClick={() =>
                      onLightingConfigChange(applyStudioLightingPreset(lightingConfig, rig.id))
                    }
                    className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#52B3A6]/28 text-[#8AE0D4] border border-[#52B3A6]/40'
                        : 'bg-white/[0.05] text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.1]'
                    }`}
                  >
                    {rig.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.07]">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/70">Sun Angle</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {Math.round(lightingConfig.keyAzimuthDeg)}°
                </span>
              </div>
              <input
                type="range"
                aria-label="Sun angle"
                min={-180}
                max={180}
                step={2}
                value={lightingConfig.keyAzimuthDeg}
                onChange={(e) =>
                  onLightingConfigChange({
                    ...lightingConfig,
                    keyAzimuthDeg: parseFloat(e.target.value),
                  })
                }
                className="w-full studio-slider-standalone"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/70">Elevation</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {Math.round(lightingConfig.keyElevationDeg)}°
                </span>
              </div>
              <input
                type="range"
                aria-label="Sun elevation"
                min={15}
                max={82}
                step={1}
                value={lightingConfig.keyElevationDeg}
                onChange={(e) =>
                  onLightingConfigChange({
                    ...lightingConfig,
                    keyElevationDeg: parseFloat(e.target.value),
                  })
                }
                className="w-full studio-slider-standalone"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/70">Exposure</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {lightingConfig.exposure.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                aria-label="Exposure"
                min={0.55}
                max={1.45}
                step={0.02}
                value={lightingConfig.exposure}
                onChange={(e) =>
                  onLightingConfigChange({
                    ...lightingConfig,
                    exposure: parseFloat(e.target.value),
                  })
                }
                className="w-full studio-slider-standalone"
              />
            </div>
            {lightingConfig.shaderMode === 'storybook_toon' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#F7F1E5]/70">Cel Bands</span>
                  <span className="font-mono tabular-nums text-[#8AE0D4]">
                    {Math.round(lightingConfig.toonBands)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Cel bands"
                  min={2}
                  max={5}
                  step={1}
                  value={lightingConfig.toonBands}
                  onChange={(e) =>
                    onLightingConfigChange({
                      ...lightingConfig,
                      toonBands: parseFloat(e.target.value),
                    })
                  }
                  className="w-full studio-slider-standalone"
                />
              </div>
            )}
            {(lightingConfig.shaderMode === 'studio_pbr' ||
              lightingConfig.shaderMode === 'gouache_phong') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#F7F1E5]/70">Roughness</span>
                  <span className="font-mono tabular-nums text-[#8AE0D4]">
                    {lightingConfig.roughnessScale.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Roughness"
                  min={0.35}
                  max={1.6}
                  step={0.05}
                  value={lightingConfig.roughnessScale}
                  onChange={(e) =>
                    onLightingConfigChange({
                      ...lightingConfig,
                      roughnessScale: parseFloat(e.target.value),
                    })
                  }
                  className="w-full studio-slider-standalone"
                />
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/70">Rim</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {lightingConfig.rimScale.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                aria-label="Rim strength"
                min={0}
                max={2.0}
                step={0.05}
                value={lightingConfig.rimScale}
                onChange={(e) =>
                  onLightingConfigChange({
                    ...lightingConfig,
                    rimScale: parseFloat(e.target.value),
                  })
                }
                className="w-full studio-slider-standalone"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/70">Warm Lamps</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {lightingConfig.warmLampIntensity.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                aria-label="Warm lamps"
                min={0}
                max={10}
                step={0.2}
                value={lightingConfig.warmLampIntensity}
                onChange={(e) =>
                  onLightingConfigChange({
                    ...lightingConfig,
                    warmLampIntensity: parseFloat(e.target.value),
                  })
                }
                className="w-full studio-slider-standalone"
              />
            </div>
            <div className="flex items-center justify-between pt-0.5 text-[11px] text-[#F7F1E5]/80">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lightingConfig.showInkLines}
                  onChange={(e) =>
                    onLightingConfigChange({
                      ...lightingConfig,
                      showInkLines: e.target.checked,
                    })
                  }
                  className="w-3.5 h-3.5 accent-[#52B3A6] rounded"
                />
                <span>Ink Lines</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lightingConfig.shadowsEnabled}
                  onChange={(e) =>
                    onLightingConfigChange({
                      ...lightingConfig,
                      shadowsEnabled: e.target.checked,
                    })
                  }
                  className="w-3.5 h-3.5 accent-[#52B3A6] rounded"
                />
                <span>Ground Shadow</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Display & Overlays Popover */}
      {openPopover === 'DISPLAY' && (
        <div
          role="dialog"
          aria-label="Stage display options"
          className="absolute bottom-full right-0 mb-2.5 w-[264px] max-w-[calc(100vw-24px)] rounded-xl bg-[#10191A]/98 border border-white/[0.11] shadow-[0_16px_44px_rgba(0,0,0,0.58)] p-3.5 space-y-3"
        >
          {stageMode === '2D' && (
            <div className="space-y-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#F7F1E5]/85">Zoom</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => onZoomChange(Math.max(0.6, +(zoom - 0.15).toFixed(2)))}
                    className="p-1 rounded hover:bg-white/[0.08] text-[#F7F1E5]/65 hover:text-[#F7F1E5]"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoomChange(1.0)}
                    title="Reset zoom to 100%"
                    className="px-1.5 py-0.5 rounded font-mono text-[11px] tabular-nums text-[#8AE0D4] hover:bg-white/[0.08]"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => onZoomChange(Math.min(2.2, +(zoom + 0.15).toFixed(2)))}
                    className="p-1 rounded hover:bg-white/[0.08] text-[#F7F1E5]/65 hover:text-[#F7F1E5]"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                aria-label="Stage zoom"
                min={0.6}
                max={2.2}
                step={0.05}
                value={zoom}
                onChange={(e) => onZoomChange(parseFloat(e.target.value))}
                className="w-full studio-slider-standalone"
              />
            </div>
          )}

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#F7F1E5]/48">Display Extras</span>
            <label className="flex items-center justify-between py-1.5 cursor-pointer text-xs text-[#F7F1E5]/85 hover:text-[#F7F1E5]">
              <span>Movement Trails</span>
              <input
                type="checkbox"
                checked={showGhosts}
                onChange={onToggleGhosts}
                className="w-4 h-4 accent-[#52B3A6] rounded"
              />
            </label>
            <label
              className={`flex items-center justify-between py-1.5 text-xs ${
                stageMode === '3D'
                  ? 'opacity-50 cursor-not-allowed text-[#F7F1E5]/60'
                  : 'cursor-pointer text-[#F7F1E5]/85 hover:text-[#F7F1E5]'
              }`}
              title={
                stageMode === '3D'
                  ? 'Sticker Border is automatically disabled in 3D World Mode'
                  : 'Die-cut sticker border (Portrait / UI only)'
              }
            >
              <span>
                Sticker Border{' '}
                {stageMode === '3D' && (
                  <span className="text-[10px] text-[#8AE0D4]">(Off in 3D)</span>
                )}
              </span>
              <input
                type="checkbox"
                checked={stageMode === '3D' ? false : useStickerFilter}
                disabled={stageMode === '3D'}
                onChange={onToggleSticker}
                className="w-4 h-4 accent-[#52B3A6] rounded"
              />
            </label>
            <label className="flex items-center justify-between py-1.5 cursor-pointer text-xs text-[#F7F1E5]/85 hover:text-[#F7F1E5]">
              <span>Show Part Count</span>
              <input
                type="checkbox"
                checked={debugDepth}
                onChange={onToggleDebugDepth}
                className="w-4 h-4 accent-[#52B3A6] rounded"
              />
            </label>
          </div>
        </div>
      )}

      {/* Main Unified Stage Bar */}
      <div
        role="toolbar"
        aria-label="Stage controls"
        className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-xl bg-[#10191A]/95 border border-white/[0.1] shadow-[0_10px_32px_rgba(0,0,0,0.48)]"
      >
        {/* 1. Play + Motion selector */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            aria-label={isPlaying && scrubTime === null ? 'Pause animation' : 'Play animation'}
            title={isPlaying && scrubTime === null ? 'Pause (Space)' : 'Play (Space)'}
            onClick={onTogglePlay}
            className="p-1.5 rounded-lg bg-[#52B3A6]/18 hover:bg-[#52B3A6]/28 text-[#8AE0D4] transition-colors"
          >
            {isPlaying && scrubTime === null ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            aria-expanded={openPopover === 'MOTION'}
            onClick={() => setOpenPopover((cur) => (cur === 'MOTION' ? null : 'MOTION'))}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              openPopover === 'MOTION'
                ? 'bg-white/[0.1] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/82 hover:bg-white/[0.06] hover:text-[#F7F1E5]'
            }`}
          >
            <span>{activeAnimShort}</span>
            <ChevronDown className="w-3 h-3 text-[#F7F1E5]/45" />
          </button>
        </div>

        <div aria-hidden="true" className="h-4 w-px bg-white/[0.09] shrink-0" />

        {/* 2. Angle switcher (2D) or Orbit readout (3D) */}
        {stageMode === '2D' ? (
          <>
            {/* Compact mobile angle trigger */}
            <button
              type="button"
              aria-expanded={openPopover === 'VIEW'}
              onClick={() => setOpenPopover((cur) => (cur === 'VIEW' ? null : 'VIEW'))}
              className="sm:hidden flex items-center gap-1 px-2 py-1 rounded-md bg-[#D4603A] text-[#F7F1E5] text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              <span>{activeViewLabel}</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {/* Full desktop angle buttons */}
            <div role="group" aria-label="View angle" className="hidden sm:flex items-center gap-0.5 shrink-0">
              {VIEW_OPTIONS.map((opt) => {
                const active = activeView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    aria-pressed={active}
                    onClick={() => onSelectView(opt.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#D4603A] text-[#F7F1E5]'
                        : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-1.5 px-1.5 shrink-0">
            <span className="text-[11px] font-medium text-[#8AE0D4] whitespace-nowrap">
              3D · {DIRECTION_FRIENDLY[dioramaDir]}
            </span>
            <button
              type="button"
              onClick={onReset3DCamera}
              title="Center 3D view"
              aria-label="Center 3D view"
              className="p-1 rounded-md text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div aria-hidden="true" className="h-4 w-px bg-white/[0.09] shrink-0" />

        {/* 3. 2D / 3D Switcher */}
        <div
          role="group"
          aria-label="Stage render mode"
          className="flex items-center p-0.5 rounded-lg bg-[#091112] border border-white/[0.06] shrink-0"
        >
          <button
            type="button"
            aria-pressed={stageMode === '2D'}
            onClick={() => onStageModeChange('2D')}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              stageMode === '2D'
                ? 'bg-[#52B3A6]/24 text-[#8AE0D4]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            <Layers2 className="w-3 h-3" />
            <span>2D</span>
          </button>
          <button
            type="button"
            aria-pressed={stageMode === '3D'}
            onClick={() => onStageModeChange('3D')}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              stageMode === '3D'
                ? 'bg-[#D4603A]/28 text-[#F5B097]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            <Box className="w-3 h-3" />
            <span>3D</span>
          </button>
        </div>

        <div aria-hidden="true" className="h-4 w-px bg-white/[0.09] shrink-0" />

        {/* 4. Lighting/Shader + Bones + Display popover */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {lightingConfig && onLightingConfigChange && (
            <button
              type="button"
              aria-expanded={openPopover === 'LIGHT'}
              onClick={() => setOpenPopover((cur) => (cur === 'LIGHT' ? null : 'LIGHT'))}
              title={`Shader: ${lightingConfig.shaderMode} · Rig: ${STUDIO_LIGHTING_PRESETS[lightingConfig.presetId]?.label ?? lightingConfig.presetId}`}
              className={`flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                openPopover === 'LIGHT'
                  ? 'bg-[#E3B261]/22 text-[#F2CA85]'
                  : 'text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-[#E3B261]" />
              <span className="hidden md:inline">
                {STUDIO_SHADER_MODE_OPTIONS.find((o) => o.id === lightingConfig.shaderMode)?.shortLabel ??
                  'Ligne Claire'}
              </span>
            </button>
          )}
          <button
            type="button"
            aria-pressed={showRig}
            onClick={onToggleRig}
            title="Show pose handles"
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
              showRig
                ? 'bg-[#E3B261]/20 text-[#F2CA85]'
                : 'text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Handles</span>
          </button>
          <button
            type="button"
            aria-label="Display and zoom options"
            aria-expanded={openPopover === 'DISPLAY'}
            onClick={() => setOpenPopover((cur) => (cur === 'DISPLAY' ? null : 'DISPLAY'))}
            title="Zoom and display extras"
            className={`relative p-1.5 rounded-lg transition-colors ${
              openPopover === 'DISPLAY' || hasDisplayOverlay
                ? 'bg-white/[0.1] text-[#8AE0D4]'
                : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});
