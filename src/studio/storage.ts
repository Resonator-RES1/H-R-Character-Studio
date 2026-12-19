import {
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PRESET,
  DEFAULT_PROPORTIONS,
  UNCLAD_WARDROBE,
} from './constants';
import type {
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  CapturedPoseKeyframe,
  MannequinFinishId,
} from './types';

/** Versioned key isolates Style 4 state cleanly from legacy 2.1H localStorage */
const STORAGE_KEY = 'hearth_roast_capsule_studio_v4';

export interface PersistedStudioData {
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
  capturedKeyframes: CapturedPoseKeyframe[];
  customPresets: CapsuleRigPreset[];
}

export function loadStudioData(): PersistedStudioData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedStudioData>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      finish: parsed.finish === 'GREYSCALE_STUDY' ? 'GREYSCALE_STUDY' : 'FELTED_WOOL',
      proportions: { ...DEFAULT_PROPORTIONS, ...(parsed.proportions ?? {}) },
      wardrobe: { ...UNCLAD_WARDROBE, ...(parsed.wardrobe ?? DEFAULT_PRESET.wardrobe) },
      physics: { ...DEFAULT_PHYSICS, ...(parsed.physics ?? {}) },
      pose: { ...DEFAULT_POSE, ...(parsed.pose ?? {}) },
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
    // Ignore storage quota or private browsing restrictions silently
  }
}
