import React, { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Compass,
  RotateCcw,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PROPORTIONS,
  QUICK_POSE_PRESETS,
  SIMULATION_ANIM_PRESETS,
} from './constants';
import { StudioSlider } from './StudioSlider';
import type {
  AnimPresetId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapturedPoseKeyframe,
  MannequinFinishId,
} from './types';

export type InspectorWorkspace = 'SCULPT' | 'POSE';
type PoseSubTab = 'ANGLES' | 'POSES' | 'PHYSICS';

interface InspectorPanelProps {
  workspace: InspectorWorkspace;
  finish: MannequinFinishId;
  onSelectFinish: (finish: MannequinFinishId) => void;
  proportions: CapsuleProportionsConfig;
  onUpdateProportions: (patch: Partial<CapsuleProportionsConfig>) => void;
  pose: CapsulePoseConfig;
  onUpdatePose: (patch: Partial<CapsulePoseConfig>) => void;
  physics: CapsulePhysicsConfig;
  onUpdatePhysics: (patch: Partial<CapsulePhysicsConfig>) => void;
  animPreset: AnimPresetId;
  onSelectAnimPreset: (preset: AnimPresetId) => void;
  onResetProportions: () => void;
  onResetPose: () => void;
  onTriggerPhysicsImpulse: () => void;
  capturedKeyframes: CapturedPoseKeyframe[];
  onCaptureKeyframe: (name?: string) => void;
  onApplyKeyframe: (kf: CapturedPoseKeyframe) => void;
  onDeleteKeyframe: (id: string) => void;
}

export const InspectorPanel = React.memo(function InspectorPanel({
  workspace,
  finish,
  onSelectFinish,
  proportions,
  onUpdateProportions,
  pose,
  onUpdatePose,
  physics,
  onUpdatePhysics,
  animPreset,
  onSelectAnimPreset,
  onResetProportions,
  onResetPose,
  onTriggerPhysicsImpulse,
  capturedKeyframes,
  onCaptureKeyframe,
  onApplyKeyframe,
  onDeleteKeyframe,
}: InspectorPanelProps) {
  const [poseSubTab, setPoseSubTab] = useState<PoseSubTab>('ANGLES');
  const [newPoseName, setNewPoseName] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    head: true,
    capsule: true,
    nubs: true,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (workspace === 'SCULPT') {
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
        <div className="shrink-0 px-4 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-[#F7F1E5]">Capsule Proportions</h2>
            <p className="text-[11px] text-[#F7F1E5]/50">Style 4 felted wool sculptor</p>
          </div>
          <button
            type="button"
            onClick={onResetProportions}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#7DD4C8] hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Reset All
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
          {/* Mannequin Finish */}
          <section className="space-y-2">
            <div className="text-[11px] font-medium text-[#F7F1E5]/55">Mannequin Finish</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectFinish('FELTED_WOOL')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  finish === 'FELTED_WOOL'
                    ? 'bg-[#1D2E30] border-[#52B3A6]/70 text-[#F7F1E5]'
                    : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/65 hover:text-[#F7F1E5]'
                }`}
              >
                Felted Wool
              </button>
              <button
                type="button"
                onClick={() => onSelectFinish('GREYSCALE_STUDY')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  finish === 'GREYSCALE_STUDY'
                    ? 'bg-[#1D2E30] border-[#52B3A6]/70 text-[#F7F1E5]'
                    : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/65 hover:text-[#F7F1E5]'
                }`}
              >
                Greyscale Study
              </button>
            </div>
          </section>

          {/* Group 1: Head & Face */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleGroup('head')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Head &amp; Face</span>
              {openGroups.head ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.head && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Head Scale"
                  value={proportions.headScale}
                  defaultValue={DEFAULT_PROPORTIONS.headScale}
                  min={0.85}
                  max={1.15}
                  step={0.01}
                  formatValue={(v) => `${v.toFixed(2)}x`}
                  onChange={(v) => onUpdateProportions({ headScale: v })}
                />
                <StudioSlider
                  label="Cheek Plushness"
                  value={proportions.cheekPlushness}
                  defaultValue={DEFAULT_PROPORTIONS.cheekPlushness}
                  min={0}
                  max={1}
                  step={0.02}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ cheekPlushness: v })}
                  tone="warm"
                />
                <StudioSlider
                  label="Neck Sink"
                  value={proportions.neckSink}
                  defaultValue={DEFAULT_PROPORTIONS.neckSink}
                  min={-4}
                  max={4}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
                  onChange={(v) => onUpdateProportions({ neckSink: v })}
                />
                <StudioSlider
                  label="Face Parallax Depth"
                  value={proportions.faceParallax}
                  defaultValue={DEFAULT_PROPORTIONS.faceParallax}
                  min={0}
                  max={2.0}
                  step={0.05}
                  formatValue={(v) => `${v.toFixed(2)}x`}
                  onChange={(v) => onUpdateProportions({ faceParallax: v })}
                  tone="warm"
                />
              </div>
            )}
          </section>

          {/* Group 2: Capsule Body */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleGroup('capsule')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Capsule Body</span>
              {openGroups.capsule ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.capsule && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Capsule Height"
                  value={proportions.capsuleHeight}
                  defaultValue={DEFAULT_PROPORTIONS.capsuleHeight}
                  min={1.15}
                  max={1.45}
                  step={0.01}
                  formatValue={(v) => `${v.toFixed(2)}H`}
                  onChange={(v) => onUpdateProportions({ capsuleHeight: v })}
                />
                <StudioSlider
                  label="Capsule Width / Girth"
                  value={proportions.capsuleWidth}
                  defaultValue={DEFAULT_PROPORTIONS.capsuleWidth}
                  min={0.82}
                  max={1.24}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ capsuleWidth: v })}
                  tone="warm"
                />
              </div>
            )}
          </section>

          {/* Group 3: Base & Nubs */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleGroup('nubs')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Base &amp; Nubs</span>
              {openGroups.nubs ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.nubs && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Nub Arm Length"
                  value={proportions.nubArmLength}
                  defaultValue={DEFAULT_PROPORTIONS.nubArmLength}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ nubArmLength: v })}
                />
                <StudioSlider
                  label="Arm Rest Splay"
                  value={proportions.armRestSplay}
                  defaultValue={DEFAULT_PROPORTIONS.armRestSplay}
                  min={-14}
                  max={26}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
                  onChange={(v) => onUpdateProportions({ armRestSplay: v })}
                />
                <StudioSlider
                  label="Stub Feet Scale"
                  value={proportions.stubFeetScale}
                  defaultValue={DEFAULT_PROPORTIONS.stubFeetScale}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ stubFeetScale: v })}
                />
                <StudioSlider
                  label="Stance Width"
                  value={proportions.stanceWidth}
                  defaultValue={DEFAULT_PROPORTIONS.stanceWidth}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ stanceWidth: v })}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // POSE & 2.5D WORKSPACE
  return (
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      <div className="shrink-0 p-3 border-b border-white/[0.07]">
        <div
          role="tablist"
          aria-label="Pose controls"
          className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0E1617] border border-white/[0.06]"
        >
          {(
            [
              { id: 'ANGLES' as const, label: '2.5D Angles', icon: Compass },
              { id: 'POSES' as const, label: 'Poses', icon: Bookmark },
              { id: 'PHYSICS' as const, label: 'Physics', icon: Wind },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = poseSubTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPoseSubTab(id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1D2E30] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#52B3A6]' : ''}`} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: SIMPLIFIED CAPSULE 2.5D ANGLES */}
      {poseSubTab === 'ANGLES' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">Quick Poses</span>
              <button
                type="button"
                onClick={onResetPose}
                className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                Center All
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_POSE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdatePose(preset.pose)}
                  className="py-1.5 px-1.5 rounded-md bg-[#0E1617]/80 hover:bg-[#1D2E30] border border-white/[0.07] text-[11px] font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors whitespace-nowrap truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {/* Head & Face Look-At + Subtle Tilt */}
          <section className="p-3 rounded-lg bg-[#0E1617]/70 border border-white/[0.07] space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-[#F7F1E5]">Head &amp; Face</div>
              <div className="text-[10.5px] text-[#F7F1E5]/45">
                Look-At parallax swivel (±20%) &amp; tilt
              </div>
            </div>
            <StudioSlider
              label="Look-At X"
              value={pose.headLookX}
              defaultValue={DEFAULT_POSE.headLookX}
              min={-1}
              max={1}
              step={0.05}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 20)}%`}
              onChange={(v) => onUpdatePose({ headLookX: v })}
              compact
            />
            <StudioSlider
              label="Look-At Y"
              value={pose.headLookY}
              defaultValue={DEFAULT_POSE.headLookY}
              min={-1}
              max={1}
              step={0.05}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 20)}%`}
              onChange={(v) => onUpdatePose({ headLookY: v })}
              compact
            />
            <StudioSlider
              label="Head Tilt"
              value={pose.headTilt}
              defaultValue={DEFAULT_POSE.headTilt}
              min={-18}
              max={18}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
              onChange={(v) => onUpdatePose({ headTilt: v })}
              compact
            />
          </section>

          {/* Torso / Capsule Body */}
          <section className="p-3 rounded-lg bg-[#0E1617]/70 border border-white/[0.07] space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-[#F7F1E5]">Capsule Body</div>
              <div className="text-[10.5px] text-[#F7F1E5]/45">Waddle roll Z &amp; lean pitch X</div>
            </div>
            <StudioSlider
              label="Waddle Roll (Z)"
              value={pose.bodyRoll}
              defaultValue={DEFAULT_POSE.bodyRoll}
              min={-18}
              max={18}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
              onChange={(v) => onUpdatePose({ bodyRoll: v })}
              tone="warm"
              compact
            />
            <StudioSlider
              label="Lean Pitch (X)"
              value={pose.bodyPitch}
              defaultValue={DEFAULT_POSE.bodyPitch}
              min={-18}
              max={18}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
              onChange={(v) => onUpdatePose({ bodyPitch: v })}
              tone="warm"
              compact
            />
          </section>

          {/* Both Arms (Synced) */}
          <section className="p-3 rounded-lg bg-[#0E1617]/70 border border-white/[0.07] space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-[#F7F1E5]">Both Arms (Synced)</div>
              <div className="text-[10.5px] text-[#F7F1E5]/45">
                Felted nub swing &amp; carry reach
              </div>
            </div>
            <StudioSlider
              label="Arm Swing"
              value={pose.armSwing}
              defaultValue={DEFAULT_POSE.armSwing}
              min={-45}
              max={45}
              step={1}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
              onChange={(v) => onUpdatePose({ armSwing: v })}
              compact
            />
            <StudioSlider
              label="Arm Reach / Carry"
              value={pose.armReach}
              defaultValue={DEFAULT_POSE.armReach}
              min={-25}
              max={55}
              step={1}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
              onChange={(v) => onUpdatePose({ armReach: v })}
              compact
            />
          </section>

          <section className="pt-3 border-t border-white/[0.07]">
            <StudioSlider
              label="Face Parallax Depth"
              value={proportions.faceParallax}
              defaultValue={DEFAULT_PROPORTIONS.faceParallax}
              min={0}
              max={2.0}
              step={0.05}
              formatValue={(v) => `${v.toFixed(2)}x`}
              onChange={(v) => onUpdateProportions({ faceParallax: v })}
              tone="warm"
            />
          </section>
        </div>
      )}

      {/* SUB-TAB 2: MAIN-GAME SIMULATION POSES & SAVED KEYFRAMES */}
      {poseSubTab === 'POSES' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
          <section className="space-y-2.5">
            <div>
              <h2 className="text-xs font-semibold text-[#F7F1E5]">Simulation Pose Previews</h2>
              <p className="text-[11px] text-[#F7F1E5]/50">
                Main-game café action states for live sign-off
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SIMULATION_ANIM_PRESETS.map((item) => {
                const active = animPreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.desc}
                    onClick={() => onSelectAnimPreset(item.id)}
                    className={`last:odd:col-span-2 px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                      active
                        ? 'bg-[#D4603A]/20 border-[#D4603A]/80 text-[#F7F1E5]'
                        : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/75 hover:bg-[#192627] hover:text-[#F7F1E5]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5 pt-4 border-t border-white/[0.07]">
            <h2 className="text-xs font-semibold text-[#F7F1E5]">Save Current Pose</h2>
            <p className="text-xs text-[#F7F1E5]/55 leading-relaxed">
              Toggle Skeleton to drag Head Look-At, Body Roll, or Hand Sockets directly on stage,
              then capture poses to recall anytime.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCaptureKeyframe(newPoseName.trim() || undefined);
                setNewPoseName('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                aria-label="Pose keyframe name"
                value={newPoseName}
                onChange={(e) => setNewPoseName(e.target.value)}
                placeholder="Pose name (optional)"
                className="flex-1 min-w-0 px-2.5 py-2 rounded-md bg-[#0E1617] border border-white/10 text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-md bg-[#D4603A] hover:bg-[#DF6D47] text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                Capture
              </button>
            </form>
          </section>

          <section className="space-y-2 pt-3 border-t border-white/[0.07]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F7F1E5]/80">Saved Keyframes</span>
              <span className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/45">
                {capturedKeyframes.length}
              </span>
            </div>

            {capturedKeyframes.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#0E1617]/60 border border-white/[0.07] text-center space-y-1">
                <div className="text-xs font-medium text-[#F7F1E5]/75">No saved poses yet</div>
                <div className="text-[11px] text-[#F7F1E5]/45">
                  Tweak angles or drag skeleton nodes and click Capture.
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {capturedKeyframes.map((kf) => (
                  <div
                    key={kf.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0E1617]/75 border border-white/[0.08] hover:border-[#52B3A6]/45 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyKeyframe(kf)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="text-xs font-medium text-[#F7F1E5] truncate">{kf.name}</div>
                      <div className="font-mono text-[10px] tabular-nums text-[#F7F1E5]/45">
                        {kf.capturedAt} · {kf.animPreset}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete keyframe ${kf.name}`}
                      onClick={() => onDeleteKeyframe(kf.id)}
                      className="p-1.5 rounded text-[#F7F1E5]/40 hover:text-[#F29A7C] hover:bg-white/5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 3: SECONDARY MOTION, LOCOMOTION & PROP SOCKETS */}
      {poseSubTab === 'PHYSICS' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-[#F7F1E5]">Secondary Motion</h2>
              <button
                type="button"
                onClick={onTriggerPhysicsImpulse}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#52B3A6]/18 hover:bg-[#52B3A6]/28 text-[11px] font-semibold text-[#7DD4C8] transition-colors whitespace-nowrap"
              >
                <Wind className="w-3 h-3" />
                Test Bounce
              </button>
            </div>

            <div className="space-y-3">
              <StudioSlider
                label="Waddle Tilt"
                value={physics.waddleTilt}
                defaultValue={DEFAULT_PHYSICS.waddleTilt}
                min={0}
                max={2.0}
                step={0.05}
                formatValue={(v) => `${Math.round(v * 12)}°`}
                onChange={(v) => onUpdatePhysics({ waddleTilt: v })}
                tone="warm"
              />
              <StudioSlider
                label="Hop Bounce"
                value={physics.hopBounce}
                defaultValue={DEFAULT_PHYSICS.hopBounce}
                min={0}
                max={2.0}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => onUpdatePhysics({ hopBounce: v })}
                tone="warm"
              />
              <StudioSlider
                label="Hair Bounce"
                value={physics.hairBounce}
                defaultValue={DEFAULT_PHYSICS.hairBounce}
                min={0}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => onUpdatePhysics({ hairBounce: v })}
              />
              <StudioSlider
                label="Apron Sway"
                value={physics.apronSway}
                defaultValue={DEFAULT_PHYSICS.apronSway}
                min={0}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => onUpdatePhysics({ apronSway: v })}
              />
              <StudioSlider
                label="Spring Stiffness"
                value={physics.springStiffness}
                defaultValue={DEFAULT_PHYSICS.springStiffness}
                min={35}
                max={160}
                step={1}
                formatValue={(v) => `${Math.round(v)}`}
                onChange={(v) => onUpdatePhysics({ springStiffness: v })}
              />
              <StudioSlider
                label="Spring Damping"
                value={physics.springDamping}
                defaultValue={DEFAULT_PHYSICS.springDamping}
                min={3}
                max={18}
                step={0.2}
                formatValue={(v) => `${v.toFixed(1)}`}
                onChange={(v) => onUpdatePhysics({ springDamping: v })}
              />
            </div>
          </section>

          <section className="space-y-3 pt-4 border-t border-white/[0.07]">
            <h2 className="text-xs font-semibold text-[#F7F1E5]">Held Prop Socket</h2>
            <StudioSlider
              label="Prop Offset X"
              value={physics.propSocketX}
              defaultValue={DEFAULT_PHYSICS.propSocketX}
              min={-16}
              max={16}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
              onChange={(v) => onUpdatePhysics({ propSocketX: v })}
              tone="warm"
            />
            <StudioSlider
              label="Prop Offset Y"
              value={physics.propSocketY}
              defaultValue={DEFAULT_PHYSICS.propSocketY}
              min={-16}
              max={16}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
              onChange={(v) => onUpdatePhysics({ propSocketY: v })}
              tone="warm"
            />
            <label className="flex items-center justify-between pt-1 text-xs cursor-pointer">
              <span className="text-[#F7F1E5]/85">Auto-Level Held Prop</span>
              <input
                type="checkbox"
                checked={physics.propAutoLevel}
                onChange={(e) => onUpdatePhysics({ propAutoLevel: e.target.checked })}
                className="w-4 h-4 accent-[#52B3A6] rounded"
              />
            </label>
          </section>
        </div>
      )}
    </div>
  );
});
