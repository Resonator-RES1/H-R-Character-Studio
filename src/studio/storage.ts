import {
  DEFAULT_CHARACTER_SKIN_STATE,
  DEFAULT_EULER_GROUPS,
  DEFAULT_LAYER_OFFSETS,
  DEFAULT_POSTURE_PARAMS,
  DEFAULT_RIG_PARAMS,
} from './constants';
import type {
  BoneId,
  CapturedPoseKeyframe,
  CastPresetId,
  CharacterSkinState,
  LayerOffsetsConfig,
  ParametricRigConfig,
  PostureRigConfig,
  QuickCafeCastPreset,
} from './types';

const STORAGE_KEY = 'hearth_roast_puppet_studio_v2';

export interface PersistedStudioData {
  characterSkinState: CharacterSkinState;
  rigParams: ParametricRigConfig;
  postureParams: PostureRigConfig;
  layerOffsets: LayerOffsetsConfig;
  manualBoneAngles: Partial<Record<BoneId, number>>;
  castPreset: CastPresetId;
  capturedKeyframes: CapturedPoseKeyframe[];
  customPresets: QuickCafeCastPreset[];
}

export function loadStudioData(): PersistedStudioData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedStudioData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const rawPosture = parsed.postureParams;
    const rawEuler = rawPosture?.eulerGroups;
    return {
      characterSkinState: {
        ...DEFAULT_CHARACTER_SKIN_STATE,
        ...(parsed.characterSkinState ?? {}),
        slots: {
          ...DEFAULT_CHARACTER_SKIN_STATE.slots,
          ...(parsed.characterSkinState?.slots ?? {}),
        },
      },
      rigParams: { ...DEFAULT_RIG_PARAMS, ...(parsed.rigParams ?? {}) },
      postureParams: {
        ...DEFAULT_POSTURE_PARAMS,
        ...(rawPosture ?? {}),
        eulerGroups: {
          headNeck: {
            ...DEFAULT_EULER_GROUPS.headNeck,
            pitch: rawEuler?.headNeck?.pitch ?? rawPosture?.headPitch ?? 0,
            yaw: rawEuler?.headNeck?.yaw ?? rawPosture?.headYaw ?? 0,
            roll: rawEuler?.headNeck?.roll ?? rawPosture?.headRoll ?? 0,
          },
          torsoPelvis: {
            ...DEFAULT_EULER_GROUPS.torsoPelvis,
            pitch: rawEuler?.torsoPelvis?.pitch ?? rawPosture?.bodyPitch ?? 0,
            yaw: rawEuler?.torsoPelvis?.yaw ?? rawPosture?.bodyYaw ?? 0,
            roll: rawEuler?.torsoPelvis?.roll ?? rawPosture?.bodyRoll ?? 0,
          },
          arms: {
            ...DEFAULT_EULER_GROUPS.arms,
            ...(rawEuler?.arms ?? {}),
          },
          legs: {
            ...DEFAULT_EULER_GROUPS.legs,
            ...(rawEuler?.legs ?? {}),
          },
        },
      },
      layerOffsets: { ...DEFAULT_LAYER_OFFSETS, ...(parsed.layerOffsets ?? {}) },
      manualBoneAngles: parsed.manualBoneAngles ?? {},
      castPreset: parsed.castPreset === 'GREYSCALE_MANNEQUIN' ? 'GREYSCALE_MANNEQUIN' : 'STANDARD_21H',
      capturedKeyframes: Array.isArray(parsed.capturedKeyframes) ? parsed.capturedKeyframes : [],
      customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
    };
  } catch {
    return null;
  }
}

export function saveStudioData(data: PersistedStudioData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-browsing failures silently
  }
}
