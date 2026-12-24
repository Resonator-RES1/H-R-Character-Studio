import React from 'react';
import {
  Bug,
  CircleDot,
  Crosshair,
  Cuboid,
  Diamond,
  Ghost,
  Grid,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Sparkles,
  Wind,
} from 'lucide-react';
import { DIRECTION_META, SIMULATION_ANIM_PRESETS } from '../puppetEngine/constants';
import type { IsoStageOverlays } from '../puppetEngine/isoWorldGrid';
import { StudioSlider } from '../shell';
import type { ActiveViewFilter, AnimPresetId } from '../puppetEngine/types';

interface TestPanelProps {
  activeView: ActiveViewFilter;
  onSelectView: (view: ActiveViewFilter) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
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
  onScrubChange: (val: number) => void;
  onScrubRelease: () => void;
  onTriggerBounce: () => void;
  showRig: boolean;
  onToggleRig: () => void;
  showGhosts: boolean;
  onToggleGhosts: () => void;
  debugDepth: boolean;
  onToggleDebugDepth: () => void;
  useStickerFilter: boolean;
  onToggleSticker: () => void;
  isoOverlays: IsoStageOverlays;
  onToggleIsoOverlay: (key: keyof IsoStageOverlays) => void;
  linkedCamera: boolean;
  onToggleLinkedCamera: () => void;
}

const VIEW_OPTIONS: { id: ActiveViewFilter; label: string; sub: string }[] = [
  { id: 'ALL', label: 'All 4', sub: 'Turnaround' },
  { id: 'NE', label: 'NE', sub: DIRECTION_META.NE.subtitle },
  { id: 'NW', label: 'NW', sub: DIRECTION_META.NW.subtitle },
  { id: 'SE', label: 'SE', sub: DIRECTION_META.SE.subtitle },
  { id: 'SW', label: 'SW', sub: DIRECTION_META.SW.subtitle },
];

interface OverlayToggleRowProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  desc: string;
  checked: boolean;
  accent?: 'teal' | 'warm';
  onToggle: () => void;
}

function OverlayToggleRow({
  icon: Icon,
  label,
  desc,
  checked,
  accent = 'teal',
  onToggle,
}: OverlayToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 py-2.5 text-left group transition-colors"
    >
      <span className="flex items-start gap-2.5 min-w-0">
        <Icon
          className={`w-4 h-4 mt-0.5 shrink-0 transition-colors ${
            checked
              ? accent === 'warm'
                ? 'text-[#E88867]'
                : 'text-[#6CC7BB]'
              : 'text-[#F7F1E5]/40 group-hover:text-[#F7F1E5]/70'
          }`}
        />
        <span className="min-w-0">
          <span className="block text-xs font-medium text-[#F7F1E5]">{label}</span>
          <span className="block text-[11px] text-[#F7F1E5]/48">{desc}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`w-8 h-[18px] rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked
            ? accent === 'warm'
              ? 'bg-[#D4603A]'
              : 'bg-[#52B3A6]'
            : 'bg-white/12'
        }`}
      >
        <span
          className={`w-3.5 h-3.5 rounded-full bg-[#F7F1E5] transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

export const TestPanel = React.memo(function TestPanel({
  activeView,
  onSelectView,
  zoom,
  onZoomChange,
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
  showRig,
  onToggleRig,
  showGhosts,
  onToggleGhosts,
  debugDepth,
  onToggleDebugDepth,
  useStickerFilter,
  onToggleSticker,
  isoOverlays,
  onToggleIsoOverlay,
  linkedCamera,
  onToggleLinkedCamera,
}: TestPanelProps) {
  const activeAnimDef = SIMULATION_ANIM_PRESETS.find((p) => p.id === animPreset);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      <div className="shrink-0 px-4 py-3.5 border-b border-white/[0.07]">
        <h2 className="text-xs font-semibold text-[#F7F1E5]">Test Stage</h2>
        <p className="text-[11px] text-[#F7F1E5]/50 mt-0.5">
          Directions, animations, playback, and rig overlays
        </p>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-6">
        {/* 1. Camera & Facing */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#F7F1E5]/85">Direction</h3>
            <span className="text-[11px] font-mono text-[#F7F1E5]/45">
              {activeView === 'ALL' ? '4-Angle Sheet' : DIRECTION_META[activeView].orientation}
            </span>
          </div>

          <div
            role="group"
            aria-label="Camera turnaround directions"
            className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0B1213] border border-white/[0.06]"
          >
            {VIEW_OPTIONS.map((opt) => {
              const active = activeView === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.sub}
                  onClick={() => onSelectView(opt.id)}
                  className={`py-2 px-1 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1F3334] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <div className="flex-1">
              <StudioSlider
                label="Stage Zoom"
                ariaLabel="Stage zoom"
                value={zoom}
                defaultValue={1.0}
                min={0.65}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={onZoomChange}
                compact
              />
            </div>
            <button
              type="button"
              onClick={() => onZoomChange(1.0)}
              title="Reset zoom to 100%"
              aria-label="Reset zoom"
              className="mt-4 p-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* 2. Animations & Playback */}
        <section className="pt-5 border-t border-white/[0.07] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#F7F1E5]/85">Animations</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTriggerBounce}
                title="Trigger spring bounce on hair, hat, and apron"
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#8AE0D4] hover:bg-[#52B3A6]/15 transition-colors whitespace-nowrap"
              >
                <Wind className="w-3.5 h-3.5" />
                Bounce
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1D2E30] hover:bg-[#273E40] text-[11px] font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                {isPlaying && scrubTime === null ? (
                  <Pause className="w-3 h-3 text-[#6CC7BB]" />
                ) : (
                  <Play className="w-3 h-3 text-[#6CC7BB]" />
                )}
                {isPlaying && scrubTime === null ? 'Pause' : 'Play'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {SIMULATION_ANIM_PRESETS.map((presetDef) => {
              const active = animPreset === presetDef.id;
              return (
                <button
                  key={presetDef.id}
                  type="button"
                  onClick={() => onSelectAnimPreset(presetDef.id)}
                  className={`last:odd:col-span-2 px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                    active
                      ? 'bg-[#D4603A]/18 border-[#D4603A]/75 text-[#F7F1E5]'
                      : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/75 hover:bg-[#192627] hover:text-[#F7F1E5]'
                  }`}
                >
                  {presetDef.shortLabel}
                </button>
              );
            })}
          </div>

          {activeAnimDef && (
            <p className="text-[11px] leading-relaxed text-[#F7F1E5]/50">{activeAnimDef.desc}</p>
          )}

          {/* Timeline Scrubber */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#F7F1E5]/55">Timeline</span>
              <span
                ref={timelineLabelRef}
                className="font-mono tabular-nums text-[#F7F1E5]/70"
              >
                {(scrubTime ?? 0).toFixed(2)}s
              </span>
            </div>
            <input
              ref={timelineInputRef}
              type="range"
              aria-label="Animation timeline scrubber"
              min={0}
              max={timelineLoopSec}
              step={0.02}
              defaultValue={0}
              onChange={(e) => onScrubChange(parseFloat(e.target.value))}
              onPointerUp={onScrubRelease}
              className="w-full studio-slider-standalone"
            />
          </div>

          {/* Playback Speed */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-[#F7F1E5]/55">Speed</span>
            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#0B1213] border border-white/[0.06]">
              {[0.5, 1, 1.5].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onAnimSpeedChange(sp)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono tabular-nums transition-colors ${
                    animSpeed === sp
                      ? 'bg-[#1F3334] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3. World-Space Grid & Scale Overlays */}
        <section className="pt-5 border-t border-white/[0.07] space-y-1">
          <h3 className="text-xs font-semibold text-[#F7F1E5]/85 pb-1">
            Isometric Grid &amp; Scale
          </h3>
          <div className="divide-y divide-white/[0.05]">
            <OverlayToggleRow
              icon={Grid}
              label="Isometric Grid"
              desc="World-locked 2:1 floor grid per quadrant"
              checked={isoOverlays.isometricGrid}
              onToggle={() => onToggleIsoOverlay('isometricGrid')}
            />
            <OverlayToggleRow
              icon={Diamond}
              label="1×1 Tile Footprint"
              desc="Active ground tile diamond centered at (0,0)"
              checked={isoOverlays.tileFootprint}
              onToggle={() => onToggleIsoOverlay('tileFootprint')}
            />
            <OverlayToggleRow
              icon={Ruler}
              label="Height Ruler (2.5H)"
              desc="World ticks at 0.00H, 1.10H, and 2.50H"
              checked={isoOverlays.heightRuler}
              onToggle={() => onToggleIsoOverlay('heightRuler')}
            />
            <OverlayToggleRow
              icon={CircleDot}
              label="Master Root Ring"
              desc="Floor anchor ring and directional facing arrow"
              checked={isoOverlays.masterRootRing}
              onToggle={() => onToggleIsoOverlay('masterRootRing')}
            />
            <OverlayToggleRow
              icon={Cuboid}
              label="Ghost Workstation"
              desc="1×1 × 1.10H counter cube on adjacent front tile"
              checked={isoOverlays.ghostWorkstation}
              accent="warm"
              onToggle={() => onToggleIsoOverlay('ghostWorkstation')}
            />
            <OverlayToggleRow
              icon={Link2}
              label="Linked Camera"
              desc="Sync pan & zoom across all 4 angles"
              checked={linkedCamera}
              onToggle={onToggleLinkedCamera}
            />
          </div>
        </section>

        {/* 4. Overlays & Inspection */}
        <section className="pt-5 border-t border-white/[0.07] space-y-1">
          <h3 className="text-xs font-semibold text-[#F7F1E5]/85 pb-1">Overlays &amp; Bones</h3>
          <div className="divide-y divide-white/[0.05]">
            <OverlayToggleRow
              icon={Crosshair}
              label="Skeleton & Bones"
              desc="Show draggable pose nodes and facing arrow"
              checked={showRig}
              onToggle={onToggleRig}
            />
            <OverlayToggleRow
              icon={Ghost}
              label="Motion Ghost"
              desc="Display trailing frame silhouette"
              checked={showGhosts}
              onToggle={onToggleGhosts}
            />
            <OverlayToggleRow
              icon={Bug}
              label="Depth Order Debug"
              desc="Overlay live Z-stack ranks on stage"
              checked={debugDepth}
              accent="warm"
              onToggle={onToggleDebugDepth}
            />
            <OverlayToggleRow
              icon={Sparkles}
              label="Sticker Border"
              desc="Optional cream die-cut cardstock outline"
              checked={useStickerFilter}
              onToggle={onToggleSticker}
            />
          </div>
        </section>

        {/* Quiet Shortcut Legend */}
        <section className="pt-4 border-t border-white/[0.06]">
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10.5px] text-[#F7F1E5]/38">
            <span>Space · Play</span>
            <span>R · Bones</span>
            <span>[ · Panel</span>
            <span>Ctrl+Z · Undo</span>
          </div>
        </section>
      </div>
    </div>
  );
});
