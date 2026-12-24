import React, { useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers2,
  Move,
  Pause,
  Play,
  Plus,
  Repeat,
  Save,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import {
  findNearestKeyframe,
  KEYFRAME_EASING_OPTIONS,
  nudgeFreeKeyframeTime,
  snapTimeToFrame,
  sortKeyframes,
} from '../puppetEngine/animationSystem';
import { clamp } from '../puppetEngine/capsuleEngine';
import type { AnimationClip, AnimationKeyframe, KeyframeEasing } from '../puppetEngine/types';

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

interface TimelineDockProps {
  clip: AnimationClip;
  playheadTime: number;
  isPlaying: boolean;
  playbackSpeed: number;
  selectedKeyframeId: string | null;
  showOnionSkin: boolean;
  showRigHandles: boolean;
  onTogglePlay: () => void;
  onPlaybackSpeedChange: (speed: number) => void;
  onStepFrame: (delta: -1 | 1) => void;
  onJumpKeyframe: (delta: -1 | 1) => void;
  onSeek: (timeSec: number) => void;
  onSelectKeyframe: (kf: AnimationKeyframe) => void;
  onAddKeyframeAtPlayhead: () => void;
  onDuplicateSelectedKeyframe: () => void;
  onDeleteSelectedKeyframe: () => void;
  onMoveKeyframeStart?: () => void;
  onMoveKeyframe: (kfId: string, nextTimeSec: number) => void;
  onChangeKeyframeEasing: (kfId: string, easing: KeyframeEasing) => void;
  onToggleOnionSkin: () => void;
  onToggleLoop: () => void;
  onToggleRigHandles: () => void;
  onSaveClipCopy: () => void;
}

export function TimelineDock({
  clip,
  playheadTime,
  isPlaying,
  playbackSpeed,
  selectedKeyframeId,
  showOnionSkin,
  showRigHandles,
  onTogglePlay,
  onPlaybackSpeedChange,
  onStepFrame,
  onJumpKeyframe,
  onSeek,
  onSelectKeyframe,
  onAddKeyframeAtPlayhead,
  onDuplicateSelectedKeyframe,
  onDeleteSelectedKeyframe,
  onMoveKeyframeStart,
  onMoveKeyframe,
  onChangeKeyframeEasing,
  onToggleOnionSkin,
  onToggleLoop,
  onToggleRigHandles,
  onSaveClipCopy,
}: TimelineDockProps) {
  const outerTrackRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ type: 'PLAYHEAD' | 'KF'; kfId?: string } | null>(null);

  const sortedKfs = useMemo(() => sortKeyframes(clip.keyframes), [clip.keyframes]);
  const selectedKf = sortedKfs.find((k) => k.id === selectedKeyframeId) ?? null;
  const parkedKf = useMemo(
    () => findNearestKeyframe(clip, playheadTime),
    [clip, playheadTime]
  );

  const duration = Math.max(0.2, clip.durationSec);
  const totalFrames = Math.max(1, Math.round(duration * clip.fps));
  const currentFrame = Math.min(totalFrames, Math.floor(playheadTime * clip.fps + 1e-4) + 1);
  const playheadPct = clamp((playheadTime / duration) * 100, 0, 100);

  const tickMarks = useMemo(() => {
    const step = duration <= 1.6 ? 0.2 : duration <= 3.5 ? 0.5 : 1.0;
    const major: number[] = [];
    for (let t = 0; t <= duration + 1e-4; t += step) {
      major.push(+Math.min(t, duration).toFixed(2));
    }
    return major;
  }, [duration]);

  const frameGridTicks = useMemo(() => {
    const count = Math.min(totalFrames, 64);
    const out: number[] = [];
    for (let i = 1; i < count; i++) {
      out.push((i / count) * 100);
    }
    return out;
  }, [totalFrames]);

  const timeFromClientX = (clientX: number): number => {
    const el = railRef.current ?? outerTrackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const u = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return snapTimeToFrame(u * duration, clip.fps, duration);
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = { type: 'PLAYHEAD' };
    onSeek(timeFromClientX(e.clientX));
  };

  const handleKfPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    kf: AnimationKeyframe
  ) => {
    e.stopPropagation();
    onSelectKeyframe(kf);
    onMoveKeyframeStart?.();
    outerTrackRef.current?.setPointerCapture(e.pointerId);
    draggingRef.current = { type: 'KF', kfId: kf.id };
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag) return;
    const rawT = timeFromClientX(e.clientX);
    if (drag.type === 'PLAYHEAD') {
      onSeek(rawT);
    } else if (drag.type === 'KF' && drag.kfId) {
      const safeT = nudgeFreeKeyframeTime(clip, drag.kfId, rawT);
      onMoveKeyframe(drag.kfId, safeT);
      onSeek(safeT);
    }
  };

  const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    draggingRef.current = null;
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackSpeed as (typeof SPEED_OPTIONS)[number]);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onPlaybackSpeedChange(next);
  };

  return (
    <div
      data-testid="stop-motion-timeline"
      className="shrink-0 bg-[#0B1415] border-t border-white/[0.09] px-3.5 py-2.5 space-y-2 select-none"
    >
      {/* Row 1: Transport, frame readout, key actions, easing, and toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Transport cluster */}
          <div className="flex items-center gap-0.5 pr-2 border-r border-white/[0.08]">
            <button
              type="button"
              aria-label="Previous keyframe"
              title="Previous keyframe"
              onClick={() => onJumpKeyframe(-1)}
              className="p-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Previous frame"
              title="Previous frame (Left Arrow)"
              onClick={() => onStepFrame(-1)}
              className="p-1.5 rounded-md text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              onClick={onTogglePlay}
              className="p-1.5 rounded-md bg-[#D4603A] hover:bg-[#DF6D47] text-[#F7F1E5] transition-colors"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              aria-label="Next frame"
              title="Next frame (Right Arrow)"
              onClick={() => onStepFrame(1)}
              className="p-1.5 rounded-md text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next keyframe"
              title="Next keyframe"
              onClick={() => onJumpKeyframe(1)}
              className="p-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/85 pl-1.5 whitespace-nowrap">
              F{String(currentFrame).padStart(2, '0')}/{String(totalFrames).padStart(2, '0')} ·{' '}
              {playheadTime.toFixed(2)}s
            </span>
            <button
              type="button"
              onClick={cycleSpeed}
              title="Cycle playback speed"
              className="ml-1 px-1.5 py-0.5 rounded bg-[#121E20] hover:bg-[#1B2C2E] border border-white/[0.07] font-mono text-[10.5px] tabular-nums text-[#8AE0D4] transition-colors"
            >
              {playbackSpeed}×
            </button>
          </div>

          {/* Keyframe actions */}
          <div className="flex items-center gap-1 pr-2 border-r border-white/[0.08]">
            <button
              type="button"
              onClick={onAddKeyframeAtPlayhead}
              title="Add keyframe at playhead (K)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap transition-colors ${
                parkedKf
                  ? 'bg-[#D4603A]/20 border-[#D4603A]/45 text-[#F29A7C]'
                  : 'bg-[#162728] hover:bg-[#1E3536] border-[#52B3A6]/35 text-[#8AE0D4]'
              }`}
            >
              <Plus className="w-3 h-3" />
              {parkedKf ? 'On Key' : 'Key'}
            </button>
            <button
              type="button"
              disabled={!selectedKf}
              onClick={onDuplicateSelectedKeyframe}
              title="Duplicate selected keyframe"
              className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.08] disabled:opacity-30 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!selectedKf || sortedKfs.length <= 1}
              onClick={onDeleteSelectedKeyframe}
              title="Delete selected keyframe"
              className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F29A7C] hover:bg-white/[0.08] disabled:opacity-30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Easing selector (segmented on desktop, compact select on mobile) */}
          {selectedKf && (
            <>
              <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-md bg-[#0A1112] border border-white/[0.07]">
                {KEYFRAME_EASING_OPTIONS.map((opt) => {
                  const active = selectedKf.easing === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => onChangeKeyframeEasing(selectedKf.id, opt.id)}
                      className={`px-2 py-0.5 rounded text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#213638] text-[#F7F1E5]'
                          : 'text-[#F7F1E5]/48 hover:text-[#F7F1E5]/85'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <select
                aria-label="Keyframe easing"
                value={selectedKf.easing}
                onChange={(e) =>
                  onChangeKeyframeEasing(selectedKf.id, e.target.value as KeyframeEasing)
                }
                className="md:hidden px-2 py-1 rounded-md bg-[#0A1112] border border-white/10 text-[11px] text-[#F7F1E5]"
              >
                {KEYFRAME_EASING_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* Right utility toggles */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleOnionSkin}
            title="Toggle Onion Skin prev/next ghosts and motion arcs (O)"
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border whitespace-nowrap transition-colors ${
              showOnionSkin
                ? 'bg-[#52B3A6]/20 border-[#52B3A6]/50 text-[#8AE0D4]'
                : 'bg-[#121D1E] border-white/[0.07] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            <Layers2 className="w-3 h-3" />
            Onion
          </button>
          <button
            type="button"
            onClick={onToggleRigHandles}
            title="Show or hide draggable joint handles (R)"
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border whitespace-nowrap transition-colors ${
              showRigHandles
                ? 'bg-[#E3B261]/18 border-[#E3B261]/45 text-[#F2CA85]'
                : 'bg-[#121D1E] border-white/[0.07] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            <Move className="w-3 h-3" />
            Joints
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title="Toggle looping playback"
            className={`p-1.5 rounded-md border transition-colors ${
              clip.loop
                ? 'bg-[#162728] border-[#52B3A6]/40 text-[#8AE0D4]'
                : 'bg-[#121D1E] border-white/[0.07] text-[#F7F1E5]/45 hover:text-[#F7F1E5]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSaveClipCopy}
            title="Save a duplicate action preset"
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#162728] hover:bg-[#1E3536] border border-white/[0.1] text-[11px] font-medium text-[#F7F1E5]/85 whitespace-nowrap transition-colors"
          >
            <Save className="w-3 h-3 text-[#7DD4C8]" />
            Save
          </button>
        </div>
      </div>

      {/* Row 2: Inner-padded scrubber track so edge diamonds never clip */}
      <div
        ref={outerTrackRef}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerUp}
        onPointerCancel={handleTrackPointerUp}
        className="relative h-12 rounded-lg bg-[#070D0E] border border-white/[0.08] px-3.5 cursor-pointer touch-none"
      >
        <div ref={railRef} className="relative w-full h-full">
          {/* Subtle FPS frame ticks */}
          {frameGridTicks.map((pct, i) => (
            <div
              key={i}
              className="absolute top-[56%] h-[6px] w-px bg-white/[0.06] pointer-events-none"
              style={{ left: `${pct}%` }}
            />
          ))}

          {/* Ruler labels */}
          {tickMarks.map((t, idx) => {
            const pct = (t / duration) * 100;
            const isLast = idx === tickMarks.length - 1;
            return (
              <div
                key={t}
                className="absolute top-0 bottom-0 pointer-events-none"
                style={{ left: `${pct}%` }}
              >
                <div className="w-px h-2 bg-white/20" />
                <span
                  className={`absolute top-1 font-mono text-[9.5px] tabular-nums text-[#F7F1E5]/38 whitespace-nowrap ${
                    isLast ? 'right-1' : 'left-1'
                  }`}
                >
                  {isLast ? `${t.toFixed(1)}s` : t.toFixed(1)}
                </span>
              </div>
            );
          })}

          {/* Center rail */}
          <div className="absolute inset-x-0 top-[68%] h-[2px] bg-white/[0.09] pointer-events-none" />

          {/* Progress highlight */}
          <div
            className="absolute left-0 top-[68%] h-[2px] bg-[#D4603A]/60 pointer-events-none"
            style={{ width: `${playheadPct}%` }}
          />

          {/* Draggable keyframe diamonds (color-coded by easing: gold = Step hold, teal = Smooth/Linear/Ease) */}
          {sortedKfs.map((kf) => {
            const pct = clamp((kf.timeSec / duration) * 100, 0, 100);
            const isSelected = selectedKf?.id === kf.id;
            const isStep = kf.easing === 'step';
            return (
              <button
                key={kf.id}
                type="button"
                aria-label={`Keyframe at ${kf.timeSec.toFixed(2)}s (${kf.easing})`}
                title={`${kf.label ?? 'Key'} · ${kf.timeSec.toFixed(2)}s · ${kf.easing} (drag to retime)`}
                onPointerDown={(e) => handleKfPointerDown(e, kf)}
                className="group absolute top-[68%] -translate-x-1/2 -translate-y-1/2 p-2.5 z-10 cursor-ew-resize"
                style={{ left: `${pct}%` }}
              >
                <span
                  className={`block w-3 h-3 rotate-45 border transition-transform ${
                    isSelected
                      ? 'bg-[#D4603A] border-[#F7F1E5] scale-125 shadow-[0_0_8px_rgba(212,96,58,0.55)]'
                      : isStep
                        ? 'bg-[#E3B261] border-[#0A1313] group-hover:scale-115'
                        : 'bg-[#52B3A6] border-[#0A1313] group-hover:scale-115'
                  }`}
                />
              </button>
            );
          })}

          {/* Vertical terracotta playhead */}
          <div
            className="absolute top-0 bottom-0 -translate-x-1/2 pointer-events-none z-20"
            style={{ left: `${playheadPct}%` }}
          >
            <div className="w-2.5 h-2 rounded-b-sm bg-[#D4603A] mx-auto" />
            <div className="w-[1.5px] h-full bg-[#D4603A] mx-auto -mt-0.5" />
          </div>
        </div>
      </div>
    </div>
  );
}
