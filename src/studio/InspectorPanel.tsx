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
  DEFAULT_EULER_GROUPS,
  DEFAULT_LAYER_OFFSETS,
  DEFAULT_POSTURE_PARAMS,
  DEFAULT_RIG_PARAMS,
} from './constants';
import { getEffectiveEulerGroups } from './kinematics';
import { StudioSlider } from './StudioSlider';
import type {
  CapturedPoseKeyframe,
  CastPresetId,
  CharacterSkinState,
  EulerAngles,
  LayerOffsetsConfig,
  ParametricRigConfig,
  PostureRigConfig,
  RigEulerGroups,
} from './types';

export type InspectorWorkspace = 'SCULPT' | 'POSE';
type PoseSubTab = 'ANGLES' | 'POSES' | 'PHYSICS';

interface InspectorPanelProps {
  workspace: InspectorWorkspace;
  characterSkinState: CharacterSkinState;
  onUpdateSkinRoot: (patch: Partial<Pick<CharacterSkinState, 'headScale' | 'cheekPlushness'>>) => void;
  castPreset: CastPresetId;
  onSelectCastBase: (base: CastPresetId) => void;
  rigParams: ParametricRigConfig;
  onUpdateRigParams: (patch: Partial<ParametricRigConfig>) => void;
  postureParams: PostureRigConfig;
  onUpdatePostureParams: (patch: Partial<PostureRigConfig>) => void;
  layerOffsets: LayerOffsetsConfig;
  onUpdateLayerOffsets: (patch: Partial<LayerOffsetsConfig>) => void;
  onResetProportions: () => void;
  onResetOrientation: () => void;
  onResetManualPose: () => void;
  manualJointCount: number;
  onTriggerPhysicsImpulse: () => void;
  capturedKeyframes: CapturedPoseKeyframe[];
  onCaptureKeyframe: (name?: string) => void;
  onApplyKeyframe: (kf: CapturedPoseKeyframe) => void;
  onDeleteKeyframe: (id: string) => void;
}

const QUICK_POSE_MOODS: {
  id: string;
  label: string;
  eulerGroups: RigEulerGroups;
}[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    eulerGroups: DEFAULT_EULER_GROUPS,
  },
  {
    id: 'hero',
    label: 'Hero Turn',
    eulerGroups: {
      headNeck: { pitch: -4, yaw: 14, roll: 5 },
      torsoPelvis: { pitch: 4, yaw: 12, roll: -3 },
      arms: { pitch: 10, yaw: 6, roll: 8 },
      legs: { pitch: 0, yaw: 6, roll: 0 },
    },
  },
  {
    id: 'cozy',
    label: 'Cozy Tilt',
    eulerGroups: {
      headNeck: { pitch: 6, yaw: -8, roll: -10 },
      torsoPelvis: { pitch: 5, yaw: -5, roll: -4 },
      arms: { pitch: 16, yaw: 0, roll: -6 },
      legs: { pitch: 0, yaw: 0, roll: 0 },
    },
  },
  {
    id: 'peek',
    label: 'Peek Back',
    eulerGroups: {
      headNeck: { pitch: -6, yaw: -22, roll: 6 },
      torsoPelvis: { pitch: -4, yaw: -14, roll: 4 },
      arms: { pitch: -8, yaw: -10, roll: 6 },
      legs: { pitch: 0, yaw: -8, roll: 0 },
    },
  },
];

export const InspectorPanel = React.memo(function InspectorPanel({
  workspace,
  characterSkinState,
  onUpdateSkinRoot,
  castPreset,
  onSelectCastBase,
  rigParams,
  onUpdateRigParams,
  postureParams,
  onUpdatePostureParams,
  layerOffsets,
  onUpdateLayerOffsets,
  onResetProportions,
  onResetOrientation,
  onResetManualPose,
  manualJointCount,
  onTriggerPhysicsImpulse,
  capturedKeyframes,
  onCaptureKeyframe,
  onApplyKeyframe,
  onDeleteKeyframe,
}: InspectorPanelProps) {
  const [poseSubTab, setPoseSubTab] = useState<PoseSubTab>('ANGLES');
  const [newPoseName, setNewPoseName] = useState('');
  const [openSculptGroups, setOpenSculptGroups] = useState<Record<string, boolean>>({
    head: true,
    torso: true,
    limbs: true,
  });

  const toggleSculptGroup = (key: string) => {
    setOpenSculptGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (workspace === 'SCULPT') {
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-[#F7F1E5]">Body &amp; Proportions</h2>
            <p className="text-[11px] text-[#F7F1E5]/50">2.1H ultra-chibi rig sculptor</p>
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
          {/* Base Mannequin Finish */}
          <section className="space-y-2">
            <div className="text-[11px] font-medium text-[#F7F1E5]/55">Mannequin Finish</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectCastBase('STANDARD_21H')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  castPreset === 'STANDARD_21H'
                    ? 'bg-[#1D2E30] border-[#52B3A6]/70 text-[#F7F1E5]'
                    : 'bg-[#0E1617]/75 border-white/[0.07] text-[#F7F1E5]/65 hover:text-[#F7F1E5]'
                }`}
              >
                Ivory Clay
              </button>
              <button
                type="button"
                onClick={() => onSelectCastBase('GREYSCALE_MANNEQUIN')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  castPreset === 'GREYSCALE_MANNEQUIN'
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
              onClick={() => toggleSculptGroup('head')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Head &amp; Cheeks</span>
              {openSculptGroups.head ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openSculptGroups.head && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Head Scale"
                  value={characterSkinState.headScale}
                  defaultValue={1.0}
                  min={0.85}
                  max={1.15}
                  step={0.01}
                  formatValue={(v) => `${v.toFixed(2)}x`}
                  onChange={(v) => onUpdateSkinRoot({ headScale: v })}
                />
                <StudioSlider
                  label="Cheek Plushness"
                  value={characterSkinState.cheekPlushness}
                  defaultValue={0.55}
                  min={0}
                  max={1}
                  step={0.02}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateSkinRoot({ cheekPlushness: v })}
                  tone="warm"
                />
                <StudioSlider
                  label="Neck Sink"
                  value={rigParams.neckSink}
                  defaultValue={DEFAULT_RIG_PARAMS.neckSink}
                  min={-4}
                  max={4}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
                  onChange={(v) => onUpdateRigParams({ neckSink: v })}
                />
              </div>
            )}
          </section>

          {/* Group 2: Torso & Silhouette */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleSculptGroup('torso')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Torso &amp; Silhouette</span>
              {openSculptGroups.torso ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openSculptGroups.torso && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Shoulder Width"
                  value={rigParams.shoulderWidth}
                  defaultValue={DEFAULT_RIG_PARAMS.shoulderWidth}
                  min={0.8}
                  max={1.25}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ shoulderWidth: v })}
                />
                <StudioSlider
                  label="Torso Taper"
                  value={rigParams.torsoTaper}
                  defaultValue={DEFAULT_RIG_PARAMS.torsoTaper}
                  min={-0.25}
                  max={0.35}
                  step={0.01}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ torsoTaper: v })}
                />
                <StudioSlider
                  label="Torso Height"
                  value={rigParams.heightRatio}
                  defaultValue={DEFAULT_RIG_PARAMS.heightRatio}
                  min={0.85}
                  max={1.18}
                  step={0.01}
                  formatValue={(v) => `${v.toFixed(2)}x`}
                  onChange={(v) => onUpdateRigParams({ heightRatio: v })}
                />
                <StudioSlider
                  label="Pelvis Width"
                  value={rigParams.pelvisWidth}
                  defaultValue={DEFAULT_RIG_PARAMS.pelvisWidth}
                  min={0.82}
                  max={1.26}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ pelvisWidth: v })}
                />
                <StudioSlider
                  label="Torso Belly Depth"
                  value={rigParams.torsoBellyDepth}
                  defaultValue={DEFAULT_RIG_PARAMS.torsoBellyDepth}
                  min={0}
                  max={1}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ torsoBellyDepth: v })}
                  tone="warm"
                />
              </div>
            )}
          </section>

          {/* Group 3: Limbs & Stance */}
          <section className="pt-4 border-t border-white/[0.07] space-y-3">
            <button
              type="button"
              onClick={() => toggleSculptGroup('limbs')}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#F7F1E5]/85"
            >
              <span>Limbs &amp; Stance</span>
              {openSculptGroups.limbs ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#52B3A6]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#F7F1E5]/45" />
              )}
            </button>
            {openSculptGroups.limbs && (
              <div className="space-y-3 pt-1">
                <StudioSlider
                  label="Arm Length"
                  value={rigParams.armLength}
                  defaultValue={DEFAULT_RIG_PARAMS.armLength}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ armLength: v })}
                />
                <StudioSlider
                  label="Leg Length (Floor Lock)"
                  value={rigParams.legLength}
                  defaultValue={DEFAULT_RIG_PARAMS.legLength}
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ legLength: v })}
                />
                <StudioSlider
                  label="Limb Thickness"
                  value={rigParams.limbThickness}
                  defaultValue={DEFAULT_RIG_PARAMS.limbThickness}
                  min={0.85}
                  max={1.2}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => onUpdateRigParams({ limbThickness: v })}
                />
                <StudioSlider
                  label="Arm Rest Splay"
                  value={rigParams.armRestSplay}
                  defaultValue={DEFAULT_RIG_PARAMS.armRestSplay}
                  min={-14}
                  max={26}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
                  onChange={(v) => onUpdateRigParams({ armRestSplay: v })}
                />
                <StudioSlider
                  label="Elbow Bend Bias"
                  value={rigParams.elbowBendBias}
                  defaultValue={DEFAULT_RIG_PARAMS.elbowBendBias}
                  min={-28}
                  max={12}
                  step={0.5}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
                  onChange={(v) => onUpdateRigParams({ elbowBendBias: v })}
                />
                <StudioSlider
                  label="Foot Toe-Out"
                  value={rigParams.footToeOut}
                  defaultValue={DEFAULT_RIG_PARAMS.footToeOut}
                  min={0}
                  max={26}
                  step={0.5}
                  formatValue={(v) => `${v.toFixed(1)}°`}
                  onChange={(v) => onUpdateRigParams({ footToeOut: v })}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // POSE & 2.5D WORKSPACE (Sub-tabbed: 2.5D Angles | Saved Poses | Physics)
  // =========================================================================
  const eulerGroups = getEffectiveEulerGroups(postureParams);

  const updateEulerGroup = (
    groupKey: keyof RigEulerGroups,
    axis: keyof EulerAngles,
    value: number
  ) => {
    const nextGroup: EulerAngles = {
      ...eulerGroups[groupKey],
      [axis]: value,
    };
    const nextGroups: RigEulerGroups = {
      ...eulerGroups,
      [groupKey]: nextGroup,
    };
    const patch: Partial<PostureRigConfig> = { eulerGroups: nextGroups };
    if (groupKey === 'headNeck') {
      patch.headPitch = nextGroup.pitch;
      patch.headYaw = nextGroup.yaw;
      patch.headRoll = nextGroup.roll;
    } else if (groupKey === 'torsoPelvis') {
      patch.bodyPitch = nextGroup.pitch;
      patch.bodyYaw = nextGroup.yaw;
      patch.bodyRoll = nextGroup.roll;
    }
    onUpdatePostureParams(patch);
  };

  const applyEulerPreset = (groups: RigEulerGroups) => {
    onUpdatePostureParams({
      eulerGroups: groups,
      headPitch: groups.headNeck.pitch,
      headYaw: groups.headNeck.yaw,
      headRoll: groups.headNeck.roll,
      bodyPitch: groups.torsoPelvis.pitch,
      bodyYaw: groups.torsoPelvis.yaw,
      bodyRoll: groups.torsoPelvis.roll,
    });
  };

  const zeroEulerGroup = (groupKey: keyof RigEulerGroups) => {
    const zeroed: EulerAngles = { ...DEFAULT_EULER_GROUPS[groupKey] };
    const nextGroups: RigEulerGroups = {
      ...eulerGroups,
      [groupKey]: zeroed,
    };
    const patch: Partial<PostureRigConfig> = { eulerGroups: nextGroups };
    if (groupKey === 'headNeck') {
      patch.headPitch = 0;
      patch.headYaw = 0;
      patch.headRoll = 0;
    } else if (groupKey === 'torsoPelvis') {
      patch.bodyPitch = 0;
      patch.bodyYaw = 0;
      patch.bodyRoll = 0;
    }
    onUpdatePostureParams(patch);
  };

  const EULER_GROUP_SPECS: {
    key: keyof RigEulerGroups;
    title: string;
    subtitle: string;
    tone: 'teal' | 'warm';
    limits: { pitch: number; yaw: number; roll: number };
  }[] = [
    {
      key: 'headNeck',
      title: 'Head & Neck',
      subtitle: 'Skull & collar pivot',
      tone: 'teal',
      limits: { pitch: 35, yaw: 45, roll: 30 },
    },
    {
      key: 'torsoPelvis',
      title: 'Torso & Pelvis',
      subtitle: '3/4 centerline & depth',
      tone: 'warm',
      limits: { pitch: 30, yaw: 45, roll: 30 },
    },
    {
      key: 'arms',
      title: 'Both Arms (Synced)',
      subtitle: 'Shoulders to mittens',
      tone: 'teal',
      limits: { pitch: 75, yaw: 45, roll: 65 },
    },
    {
      key: 'legs',
      title: 'Both Legs (Synced)',
      subtitle: 'Hips to clogs',
      tone: 'warm',
      limits: { pitch: 60, yaw: 45, roll: 35 },
    },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#131D1E]">
      {/* Sub-tab header */}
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

      {/* SUB-TAB 1: 2.5D EULER ANGLES */}
      {poseSubTab === 'ANGLES' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
          {/* Quick Mood Presets */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">Quick 2.5D Poses</span>
              <button
                type="button"
                onClick={onResetOrientation}
                className="flex items-center gap-1 text-[11px] font-medium text-[#7DD4C8] hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                Center All
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_POSE_MOODS.map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => applyEulerPreset(mood.eulerGroups)}
                  className="py-1.5 px-1.5 rounded-md bg-[#0E1617]/80 hover:bg-[#1D2E30] border border-white/[0.07] text-[11px] font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] transition-colors whitespace-nowrap truncate"
                >
                  {mood.label}
                </button>
              ))}
            </div>
          </section>

          {/* 4 Euler Control Groups */}
          <section className="space-y-2.5">
            {EULER_GROUP_SPECS.map((group) => {
              const angles = eulerGroups[group.key];
              const isGroupModified =
                Math.abs(angles.pitch) > 0.1 ||
                Math.abs(angles.yaw) > 0.1 ||
                Math.abs(angles.roll) > 0.1;

              return (
                <div
                  key={group.key}
                  className="p-3 rounded-lg bg-[#0E1617]/70 border border-white/[0.07] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F7F1E5] truncate">
                        {group.title}
                      </div>
                      <div className="text-[10.5px] text-[#F7F1E5]/45 truncate">
                        {group.subtitle}
                      </div>
                    </div>
                    {isGroupModified && (
                      <button
                        type="button"
                        onClick={() => zeroEulerGroup(group.key)}
                        className="text-[11px] font-medium text-[#7DD4C8] hover:underline shrink-0"
                      >
                        Zero
                      </button>
                    )}
                  </div>

                  {(
                    [
                      { axis: 'pitch' as const, label: 'Pitch (X)', limit: group.limits.pitch },
                      { axis: 'yaw' as const, label: 'Yaw (Y)', limit: group.limits.yaw },
                      { axis: 'roll' as const, label: 'Roll (Z)', limit: group.limits.roll },
                    ] as const
                  ).map(({ axis, label, limit }) => (
                    <StudioSlider
                      key={axis}
                      label={label}
                      ariaLabel={`${group.title} ${label}`}
                      value={angles[axis]}
                      defaultValue={0}
                      min={-limit}
                      max={limit}
                      step={0.5}
                      formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
                      onChange={(v) => updateEulerGroup(group.key, axis, v)}
                      tone={group.tone}
                      compact
                    />
                  ))}
                </div>
              );
            })}
          </section>

          <section className="pt-3 border-t border-white/[0.07]">
            <StudioSlider
              label="Face Parallax Depth"
              value={postureParams.faceParallax}
              defaultValue={DEFAULT_POSTURE_PARAMS.faceParallax}
              min={0}
              max={2.0}
              step={0.05}
              formatValue={(v) => `${v.toFixed(2)}x`}
              onChange={(v) => onUpdatePostureParams({ faceParallax: v })}
              tone="warm"
            />
          </section>
        </div>
      )}

      {/* SUB-TAB 2: SAVED POSES & DIRECT IK/FK */}
      {poseSubTab === 'POSES' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-[#F7F1E5]">Save Current Pose</h2>
              {manualJointCount > 0 && (
                <button
                  type="button"
                  onClick={onResetManualPose}
                  className="text-[11px] font-medium text-[#F29A7C] hover:underline whitespace-nowrap"
                >
                  Clear {manualJointCount} Joint{manualJointCount === 1 ? '' : 's'}
                </button>
              )}
            </div>
            <p className="text-xs text-[#F7F1E5]/55 leading-relaxed">
              Drag any orange or cyan joint directly on the puppet stage (wrists and ankles use
              2-bone IK), then capture the pose to recall it anytime.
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
              <div className="p-5 rounded-lg bg-[#0E1617]/60 border border-white/[0.07] text-center space-y-1">
                <div className="text-xs font-medium text-[#F7F1E5]/75">No saved poses yet</div>
                <div className="text-[11px] text-[#F7F1E5]/45">
                  Drag joints or tweak 2.5D angles and click Capture.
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
                        {kf.capturedAt} · {Object.keys(kf.manualBoneAngles).length} joints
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

      {/* SUB-TAB 3: SPRING PHYSICS & PROP SOCKET */}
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
                label="Hair Bounce"
                value={layerOffsets.hairBounce}
                defaultValue={DEFAULT_LAYER_OFFSETS.hairBounce}
                min={0}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => onUpdateLayerOffsets({ hairBounce: v })}
              />
              <StudioSlider
                label="Apron Sway"
                value={layerOffsets.apronSway}
                defaultValue={DEFAULT_LAYER_OFFSETS.apronSway}
                min={0}
                max={2.2}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}x`}
                onChange={(v) => onUpdateLayerOffsets({ apronSway: v })}
              />
              <StudioSlider
                label="Spring Stiffness"
                value={layerOffsets.springStiffness}
                defaultValue={DEFAULT_LAYER_OFFSETS.springStiffness}
                min={35}
                max={160}
                step={1}
                formatValue={(v) => `${Math.round(v)}`}
                onChange={(v) => onUpdateLayerOffsets({ springStiffness: v })}
              />
              <StudioSlider
                label="Spring Damping"
                value={layerOffsets.springDamping}
                defaultValue={DEFAULT_LAYER_OFFSETS.springDamping}
                min={3}
                max={18}
                step={0.2}
                formatValue={(v) => `${v.toFixed(1)}`}
                onChange={(v) => onUpdateLayerOffsets({ springDamping: v })}
              />
            </div>
          </section>

          <section className="space-y-3 pt-4 border-t border-white/[0.07]">
            <h2 className="text-xs font-semibold text-[#F7F1E5]">Held Prop Socket</h2>
            <StudioSlider
              label="Prop Offset X"
              value={layerOffsets.propSocketX}
              defaultValue={DEFAULT_LAYER_OFFSETS.propSocketX}
              min={-16}
              max={16}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
              onChange={(v) => onUpdateLayerOffsets({ propSocketX: v })}
              tone="warm"
            />
            <StudioSlider
              label="Prop Offset Y"
              value={layerOffsets.propSocketY}
              defaultValue={DEFAULT_LAYER_OFFSETS.propSocketY}
              min={-16}
              max={16}
              step={0.5}
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`}
              onChange={(v) => onUpdateLayerOffsets({ propSocketY: v })}
              tone="warm"
            />
            <label className="flex items-center justify-between pt-1 text-xs cursor-pointer">
              <span className="text-[#F7F1E5]/85">Auto-Level Held Prop</span>
              <input
                type="checkbox"
                checked={layerOffsets.propAutoLevel}
                onChange={(e) => onUpdateLayerOffsets({ propAutoLevel: e.target.checked })}
                className="w-4 h-4 accent-[#52B3A6] rounded"
              />
            </label>
          </section>
        </div>
      )}
    </div>
  );
});
