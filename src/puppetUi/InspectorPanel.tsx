import React, { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  BODY_ARCHETYPE_BY_ID,
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PROPORTIONS,
  QUICK_POSE_PRESETS,
} from '../puppetEngine/constants';
import { StudioSlider } from '../shell/StudioSlider';
import type {
  BodyArchetypeId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapturedPoseKeyframe,
  MannequinFinishId,
} from '../puppetEngine/types';

export type TechnicalSubTab = 'SCULPT' | 'ANGLES' | 'PHYSICS' | 'LAYERS';

interface InspectorPanelProps {
  finish: MannequinFinishId;
  onSelectFinish: (finish: MannequinFinishId) => void;
  activeArchetypeId?: BodyArchetypeId;
  proportions: CapsuleProportionsConfig;
  onUpdateProportions: (patch: Partial<CapsuleProportionsConfig>) => void;
  pose: CapsulePoseConfig;
  onUpdatePose: (patch: Partial<CapsulePoseConfig>) => void;
  physics: CapsulePhysicsConfig;
  onUpdatePhysics: (patch: Partial<CapsulePhysicsConfig>) => void;
  onResetProportions: () => void;
  onResetPose: () => void;
  onTriggerPhysicsImpulse: () => void;
  capturedKeyframes: CapturedPoseKeyframe[];
  onCaptureKeyframe: (name?: string) => void;
  onApplyKeyframe: (kf: CapturedPoseKeyframe) => void;
  onDeleteKeyframe: (id: string) => void;
  layersSlot?: React.ReactNode;
}

export const InspectorPanel = React.memo(function InspectorPanel({
  finish,
  onSelectFinish,
  activeArchetypeId,
  proportions,
  onUpdateProportions,
  pose,
  onUpdatePose,
  physics,
  onUpdatePhysics,
  onResetProportions,
  onResetPose,
  onTriggerPhysicsImpulse,
  capturedKeyframes,
  onCaptureKeyframe,
  onApplyKeyframe,
  onDeleteKeyframe,
  layersSlot,
}: InspectorPanelProps) {
  const [subTab, setSubTab] = useState<TechnicalSubTab>('SCULPT');
  const [newPoseName, setNewPoseName] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    head: true,
    capsule: true,
    nubs: false,
    springs: false,
    propSocket: false,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeArchetypeLabel =
    BODY_ARCHETYPE_BY_ID[activeArchetypeId ?? 'classic_bean']?.label ?? 'Classic Bean';

  const tabs: { id: TechnicalSubTab; label: string }[] = layersSlot
    ? [
        { id: 'SCULPT', label: 'Shape' },
        { id: 'ANGLES', label: 'Pose' },
        { id: 'PHYSICS', label: 'Bounce' },
        { id: 'LAYERS', label: 'Order' },
      ]
    : [
        { id: 'SCULPT', label: 'Shape' },
        { id: 'ANGLES', label: 'Pose' },
        { id: 'PHYSICS', label: 'Bounce' },
      ];

  const tabBar = (
    <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-white/[0.07] space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-[#F7F1E5]">Body &amp; Pose</h2>
        <span className="text-[11px] text-[#F7F1E5]/48 truncate">{activeArchetypeLabel}</span>
      </div>
      <div
        role="tablist"
        aria-label="Body and pose sections"
        className={`grid ${layersSlot ? 'grid-cols-4' : 'grid-cols-3'} gap-1 p-1 rounded-lg bg-[#0A1112]`}
      >
        {tabs.map(({ id, label }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`py-1.5 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#1D2E30] text-[#F7F1E5]'
                  : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (subTab === 'LAYERS' && layersSlot) {
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#111A1B]">
        {tabBar}
        <div className="flex-1 min-h-0 flex flex-col">{layersSlot}</div>
      </div>
    );
  }

  if (subTab === 'SCULPT') {
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#111A1B]">
        {tabBar}
        <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
          {/* Mannequin Finish */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F7F1E5]/85">Preview Look</span>
              <button
                type="button"
                onClick={onResetProportions}
                className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#A4E6DD] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Shape
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectFinish('FELTED_WOOL')}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  finish === 'FELTED_WOOL'
                    ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/65 text-[#F7F1E5]'
                    : 'bg-white/[0.03] text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                }`}
              >
                Full Color
              </button>
              <button
                type="button"
                onClick={() => onSelectFinish('GREYSCALE_STUDY')}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  finish === 'GREYSCALE_STUDY'
                    ? 'bg-[#1D2E30] ring-1 ring-[#52B3A6]/65 text-[#F7F1E5]'
                    : 'bg-white/[0.03] text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.06]'
                }`}
              >
                Plain Clay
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
                  label="Head Size"
                  value={proportions.headScale}
                  defaultValue={DEFAULT_PROPORTIONS.headScale}
                  min={0.85}
                  max={1.15}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ headScale: v })}
                />
                <StudioSlider
                  label="Cheek Roundness"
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
                  label="Neck Height"
                  value={proportions.neckSink}
                  defaultValue={DEFAULT_PROPORTIONS.neckSink}
                  min={-4}
                  max={4}
                  step={0.5}
                  formatValue={(v) => (v === 0 ? 'Normal' : v > 0 ? `Lower ${v.toFixed(1)}` : `Higher ${Math.abs(v).toFixed(1)}`)}
                  onChange={(v) => onUpdateProportions({ neckSink: v })}
                />
                <StudioSlider
                  label="Head Turn Feel"
                  value={proportions.faceParallax}
                  defaultValue={DEFAULT_PROPORTIONS.faceParallax}
                  min={0}
                  max={2.0}
                  step={0.05}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ faceParallax: v })}
                  tone="warm"
                />
              </div>
            )}
          </section>

          {/* Group 2: Body */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleGroup('capsule')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Body Shape</span>
              {openGroups.capsule ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.capsule && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Tallness"
                  value={proportions.capsuleHeight}
                  defaultValue={DEFAULT_PROPORTIONS.capsuleHeight}
                  min={1.15}
                  max={1.45}
                  step={0.01}
                  formatValue={(v) => `${Math.round((v / 1.3) * 100)}%`}
                  onChange={(v) => onUpdateProportions({ capsuleHeight: v })}
                />
                <StudioSlider
                  label="Width"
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

          {/* Group 3: Arms & Feet */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleGroup('nubs')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Arms &amp; Feet</span>
              {openGroups.nubs ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.nubs && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Arm Length"
                  value={proportions.nubArmLength}
                  defaultValue={DEFAULT_PROPORTIONS.nubArmLength}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateProportions({ nubArmLength: v })}
                />
                <StudioSlider
                  label="Arm Spread"
                  value={proportions.armRestSplay}
                  defaultValue={DEFAULT_PROPORTIONS.armRestSplay}
                  min={-14}
                  max={26}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
                  onChange={(v) => onUpdateProportions({ armRestSplay: v })}
                />
                <StudioSlider
                  label="Foot Size"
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

  // POSE + PHYSICS WORKSPACE
  return (
    <div className="flex flex-col h-full min-h-0 bg-[#111A1B]">
      {tabBar}

      {/* SUB-TAB: POSE */}
      {subTab === 'ANGLES' && (
        <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F7F1E5]/85">Quick Poses</span>
              <button
                type="button"
                onClick={onResetPose}
                className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:text-[#A4E6DD]"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_POSE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdatePose(preset.pose)}
                  className="py-1.5 px-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors whitespace-nowrap truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {/* Head */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <div className="text-xs font-semibold text-[#F7F1E5]/85">Head</div>
            <StudioSlider
              label="Turn Left / Right"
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
              label="Look Up / Down"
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

          {/* Torso */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <div className="text-xs font-semibold text-[#F7F1E5]/85">Body</div>
            <StudioSlider
              label="Side Sway"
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
              label="Forward Lean"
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

          {/* Arms */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <div className="text-xs font-semibold text-[#F7F1E5]/85">Arms</div>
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
              label="Arm Reach"
              value={pose.armReach}
              defaultValue={DEFAULT_POSE.armReach}
              min={-25}
              max={55}
              step={1}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
              onChange={(v) => onUpdatePose({ armReach: v })}
              compact
            />
            <StudioSlider
              label="Elbow Bend"
              value={pose.armElbow ?? 0}
              defaultValue={DEFAULT_POSE.armElbow}
              min={-90}
              max={135}
              step={1}
              formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
              onChange={(v) => onUpdatePose({ armElbow: v })}
              tone="warm"
              compact
            />
          </section>

          {/* Saved Poses */}
          <section className="space-y-2.5 pt-4 border-t border-white/[0.07]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F7F1E5]/85 flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5 text-[#52B3A6]" />
                Saved Poses
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/45">
                {capturedKeyframes.length}
              </span>
            </div>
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
                aria-label="Pose name"
                value={newPoseName}
                onChange={(e) => setNewPoseName(e.target.value)}
                placeholder="Name this pose..."
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0A1112] border border-white/[0.09] text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                Save
              </button>
            </form>

            {capturedKeyframes.length === 0 ? (
              <p className="text-[11px] text-[#F7F1E5]/45 leading-relaxed">
                Turn on Handles on the bottom bar to move your character directly, then save your favorite poses here.
              </p>
            ) : (
              <div className="space-y-1.5">
                {capturedKeyframes.map((kf) => (
                  <div
                    key={kf.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] transition-colors"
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
                      aria-label={`Delete pose ${kf.name}`}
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

      {/* SUB-TAB: PHYSICS */}
      {subTab === 'PHYSICS' && (
        <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-[#F7F1E5]/85">Bounce &amp; Sway</h2>
              <button
                type="button"
                onClick={onTriggerPhysicsImpulse}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#52B3A6]/18 hover:bg-[#52B3A6]/28 text-[11px] font-semibold text-[#7DD4C8] transition-colors whitespace-nowrap"
              >
                <Wind className="w-3 h-3" />
                Test Bounce
              </button>
            </div>

            <div className="space-y-3">
              <StudioSlider
                label="Walk Sway"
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
                formatValue={(v) => `${v.toFixed(2)}×`}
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
                formatValue={(v) => `${v.toFixed(2)}×`}
                onChange={(v) => onUpdatePhysics({ hairBounce: v })}
              />
              <StudioSlider
                label="Apron Sway"
                value={physics.apronSway}
                defaultValue={DEFAULT_PHYSICS.apronSway}
                min={0}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}×`}
                onChange={(v) => onUpdatePhysics({ apronSway: v })}
              />
            </div>
          </section>

          {/* Collapsible Bounciness */}
          <section className="pt-4 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() => toggleGroup('springs')}
              className="w-full flex items-center justify-between py-1 text-xs font-medium text-[#F7F1E5]/72 hover:text-[#F7F1E5]"
            >
              <span>Bounciness</span>
              {openGroups.springs ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.springs && (
              <div className="space-y-3 pt-3">
                <StudioSlider
                  label="Snappiness"
                  value={physics.springStiffness}
                  defaultValue={DEFAULT_PHYSICS.springStiffness}
                  min={35}
                  max={160}
                  step={1}
                  compact
                  formatValue={(v) => `${Math.round(((v - 35) / 125) * 100)}%`}
                  onChange={(v) => onUpdatePhysics({ springStiffness: v })}
                />
                <StudioSlider
                  label="Settle Smoothness"
                  value={physics.springDamping}
                  defaultValue={DEFAULT_PHYSICS.springDamping}
                  min={3}
                  max={18}
                  step={0.2}
                  compact
                  formatValue={(v) => `${Math.round(((v - 3) / 15) * 100)}%`}
                  onChange={(v) => onUpdatePhysics({ springDamping: v })}
                />
              </div>
            )}
          </section>

          {/* Collapsible Hand Item Position */}
          <section className="pt-4 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() => toggleGroup('propSocket')}
              className="w-full flex items-center justify-between py-1 text-xs font-medium text-[#F7F1E5]/72 hover:text-[#F7F1E5]"
            >
              <span>Hand Item Position</span>
              {openGroups.propSocket ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openGroups.propSocket && (
              <div className="space-y-3 pt-3">
                <StudioSlider
                  label="Left / Right"
                  value={physics.propSocketX}
                  defaultValue={DEFAULT_PHYSICS.propSocketX}
                  min={-16}
                  max={16}
                  step={0.5}
                  compact
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`}
                  onChange={(v) => onUpdatePhysics({ propSocketX: v })}
                  tone="warm"
                />
                <StudioSlider
                  label="Up / Down"
                  value={physics.propSocketY}
                  defaultValue={DEFAULT_PHYSICS.propSocketY}
                  min={-16}
                  max={16}
                  step={0.5}
                  compact
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`}
                  onChange={(v) => onUpdatePhysics({ propSocketY: v })}
                  tone="warm"
                />
                <label className="flex items-center justify-between pt-1 text-xs cursor-pointer">
                  <span className="text-[#F7F1E5]/82">Keep Item Upright</span>
                  <input
                    type="checkbox"
                    checked={physics.propAutoLevel}
                    onChange={(e) => onUpdatePhysics({ propAutoLevel: e.target.checked })}
                    className="w-4 h-4 accent-[#52B3A6] rounded"
                  />
                </label>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
});
