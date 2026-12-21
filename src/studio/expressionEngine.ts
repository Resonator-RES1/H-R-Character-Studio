/**
 * Hearth & Roast Studio — Bespoke Expressive Face, Body-Language & Micro-Tell Engine
 *
 * Pure, deterministic, zero-Math.random() acting engine that couples:
 *   1. Parametric facial micro-channels (independent left/right eyelids, brows, gaze darts,
 *      pupil dilation, smile/smirk/aperture mouth shaping, and dynamic cheek blush).
 *   2. Organic plush body-language channels (spine C-curve bend, ribcage puff, shoulder shrug
 *      & contrapposto twist, curved nub-arm flex, head tuck/crane).
 *   3. Autonomous life & micro-tells (organic double-blink envelopes, saccadic eye-darts,
 *      breathing swell, shiver/tremor, and 9 diegetic emote tells).
 */

import type {
  AnimPresetId,
  EvaluatedExpressionFrame,
  ExpressionConfig,
  ExpressionEyeShape,
  ExpressionMouthShape,
  ExpressionPresetId,
  ExpressionTellId,
  FaceStyleId,
  InferenceSmoothingMode,
} from './types';

function clampVal(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const DEFAULT_EXPRESSION: ExpressionConfig = {
  presetId: 'neutral_cozy',
  intensity: 1.0,
  liveFaceEnabled: true,
  inferenceMode: 'natural',
  eyeOpenLeft: 1.0,
  eyeOpenRight: 1.0,
  eyeSquint: 0.08,
  eyeShape: 'neutral',
  pupilScale: 1.0,
  gazeX: 0.0,
  gazeY: 0.0,
  browLeftHeight: 0.05,
  browRightHeight: 0.05,
  browLeftTilt: 0.0,
  browRightTilt: 0.0,
  browFurrow: 0.0,
  mouthCurve: 0.58,
  mouthOpen: 0.0,
  mouthWidth: 0.96,
  mouthSkew: 0.0,
  mouthPucker: 0.0,
  mouthShape: 'curve',
  blushIntensity: 0.72,
  cheekPuff: 0.16,
  eyeMoisture: 0.06,
  spineBend: 0.04,
  chestPuff: 0.05,
  shoulderShrug: 0.0,
  shoulderTwist: 0.0,
  armCurveNear: 0.12,
  armCurveFar: -0.08,
  headBob: 0.0,
  tellId: 'none',
  shiverIntensity: 0.0,
  breathRate: 1.0,
  breathDepth: 1.0,
  autoBlink: true,
  eyeDart: true,
};

export interface ExpressionPresetDef {
  id: ExpressionPresetId;
  label: string;
  group: 'WARM' | 'PLAYFUL' | 'THOUGHTFUL' | 'DRAMATIC';
  tagline: string;
  accentHex: string;
  config: ExpressionConfig;
}

function makePreset(
  id: ExpressionPresetId,
  overrides: Partial<ExpressionConfig>
): ExpressionConfig {
  return {
    ...DEFAULT_EXPRESSION,
    ...overrides,
    presetId: id,
    liveFaceEnabled: true,
  };
}

export const EXPRESSION_PRESETS: ExpressionPresetDef[] = [
  // WARM
  {
    id: 'neutral_cozy',
    label: 'Cozy Warm',
    group: 'WARM',
    tagline: 'Soft attentive smile, organic blink & relaxed posture',
    accentHex: '#7DD4C8',
    config: makePreset('neutral_cozy', {}),
  },
  {
    id: 'joyful_beam',
    label: 'Joyful Beam',
    group: 'WARM',
    tagline: 'Laughing eye arcs, wide beaming grin, lifted chest & sparkle',
    accentHex: '#F3B469',
    config: makePreset('joyful_beam', {
      eyeOpenLeft: 0.92,
      eyeOpenRight: 0.92,
      eyeSquint: 0.85,
      eyeShape: 'happy_arc',
      browLeftHeight: 0.42,
      browRightHeight: 0.42,
      browLeftTilt: -0.15,
      browRightTilt: -0.15,
      mouthCurve: 0.95,
      mouthOpen: 0.72,
      mouthWidth: 1.18,
      blushIntensity: 1.15,
      cheekPuff: 0.72,
      eyeMoisture: 0.24,
      spineBend: -0.22,
      chestPuff: 0.45,
      shoulderShrug: 0.34,
      shoulderTwist: 0.18,
      armCurveNear: 0.55,
      armCurveFar: 0.48,
      headBob: 0.35,
      tellId: 'sparkle',
      breathRate: 1.25,
      breathDepth: 1.15,
    }),
  },
  {
    id: 'soft_empathy',
    label: 'Soft Empathy',
    group: 'WARM',
    tagline: 'Tender softened brows, warm glistening eyes & comforting lean-in',
    accentHex: '#E5A38C',
    config: makePreset('soft_empathy', {
      eyeOpenLeft: 0.88,
      eyeOpenRight: 0.88,
      eyeSquint: 0.36,
      eyeShape: 'neutral',
      pupilScale: 1.14,
      gazeX: 0.12,
      gazeY: 0.08,
      browLeftHeight: 0.34,
      browRightHeight: 0.34,
      browLeftTilt: -0.52,
      browRightTilt: -0.52,
      browFurrow: 0.28,
      mouthCurve: 0.42,
      mouthOpen: 0.0,
      mouthWidth: 0.84,
      mouthSkew: 0.12,
      mouthPucker: 0.14,
      blushIntensity: 0.92,
      cheekPuff: 0.44,
      eyeMoisture: 0.62,
      spineBend: 0.26,
      chestPuff: 0.08,
      shoulderShrug: 0.14,
      shoulderTwist: 0.24,
      armCurveNear: 0.44,
      armCurveFar: 0.32,
      headBob: -0.16,
      tellId: 'none',
      breathRate: 0.84,
      breathDepth: 1.25,
    }),
  },
  {
    id: 'blissful_sip',
    label: 'Blissful Savor',
    group: 'WARM',
    tagline: 'Serene closed arcs, warm flush, slow exhale & floating heart',
    accentHex: '#E88B7B',
    config: makePreset('blissful_sip', {
      eyeOpenLeft: 0.08,
      eyeOpenRight: 0.08,
      eyeSquint: 0.65,
      eyeShape: 'happy_arc',
      browLeftHeight: 0.25,
      browRightHeight: 0.25,
      browLeftTilt: -0.25,
      browRightTilt: -0.25,
      mouthCurve: 0.78,
      mouthOpen: 0.08,
      mouthWidth: 0.86,
      blushIntensity: 1.25,
      cheekPuff: 0.64,
      eyeMoisture: 0.18,
      spineBend: -0.14,
      chestPuff: 0.24,
      shoulderShrug: 0.16,
      shoulderTwist: -0.14,
      armCurveNear: 0.45,
      armCurveFar: -0.25,
      headBob: -0.18,
      tellId: 'heart_pop',
      breathRate: 0.72,
      breathDepth: 1.35,
      autoBlink: false,
      eyeDart: false,
    }),
  },
  {
    id: 'starstruck_awe',
    label: 'Starstruck Awe',
    group: 'WARM',
    tagline: 'Starry dilated eyes, gasping smile, excited micro-flutter',
    accentHex: '#F7D27A',
    config: makePreset('starstruck_awe', {
      eyeOpenLeft: 1.24,
      eyeOpenRight: 1.24,
      eyeSquint: 0.12,
      eyeShape: 'sparkle',
      pupilScale: 1.38,
      gazeY: -0.18,
      browLeftHeight: 0.72,
      browRightHeight: 0.72,
      browLeftTilt: -0.2,
      browRightTilt: -0.2,
      mouthCurve: 0.85,
      mouthOpen: 0.64,
      mouthWidth: 0.92,
      blushIntensity: 1.1,
      cheekPuff: 0.52,
      eyeMoisture: 0.76,
      spineBend: -0.26,
      chestPuff: 0.52,
      shoulderShrug: 0.42,
      armCurveNear: 0.68,
      armCurveFar: 0.62,
      headBob: 0.42,
      tellId: 'sparkle',
      shiverIntensity: 0.22,
      breathRate: 1.45,
      breathDepth: 1.1,
    }),
  },

  // PLAYFUL
  {
    id: 'playful_wink',
    label: 'Playful Wink',
    group: 'PLAYFUL',
    tagline: 'Cheeky wink, asymmetric grin, jaunty shoulder twist & tune',
    accentHex: '#E3B261',
    config: makePreset('playful_wink', {
      eyeOpenLeft: 1.05,
      eyeOpenRight: 0.05,
      eyeSquint: 0.42,
      eyeShape: 'neutral',
      pupilScale: 1.08,
      gazeX: 0.25,
      browLeftHeight: 0.36,
      browRightHeight: -0.12,
      browLeftTilt: -0.12,
      browRightTilt: 0.18,
      mouthCurve: 0.82,
      mouthOpen: 0.38,
      mouthWidth: 1.04,
      mouthSkew: 0.35,
      mouthShape: 'tongue',
      blushIntensity: 0.95,
      spineBend: 0.18,
      chestPuff: 0.2,
      shoulderShrug: 0.18,
      shoulderTwist: 0.58,
      armCurveNear: 0.62,
      armCurveFar: -0.35,
      headBob: 0.22,
      tellId: 'music_note',
      breathRate: 1.15,
    }),
  },
  {
    id: 'proud_smug',
    label: 'Proud & Smug',
    group: 'PLAYFUL',
    tagline: 'Puffed chest, arched spine, half-lidded eyes & cocky smirk',
    accentHex: '#D88E63',
    config: makePreset('proud_smug', {
      eyeOpenLeft: 0.64,
      eyeOpenRight: 0.64,
      eyeSquint: 0.36,
      eyeShape: 'neutral',
      pupilScale: 0.92,
      gazeX: 0.32,
      gazeY: 0.15,
      browLeftHeight: 0.48,
      browRightHeight: 0.14,
      browLeftTilt: -0.18,
      browRightTilt: 0.28,
      mouthCurve: 0.62,
      mouthOpen: 0.0,
      mouthWidth: 1.08,
      mouthSkew: 0.68,
      blushIntensity: 0.52,
      spineBend: -0.48,
      chestPuff: 0.78,
      shoulderShrug: 0.15,
      shoulderTwist: -0.38,
      armCurveNear: -0.58,
      armCurveFar: -0.54,
      headBob: 0.48,
      tellId: 'sparkle',
      breathRate: 0.85,
      breathDepth: 1.25,
    }),
  },
  {
    id: 'mischievous_cat',
    label: 'Mischievous :3',
    group: 'PLAYFUL',
    tagline: 'Sly cat-grin, narrowed eyes, scheming lean-in & shoulder quirk',
    accentHex: '#B695E8',
    config: makePreset('mischievous_cat', {
      eyeOpenLeft: 0.74,
      eyeOpenRight: 0.74,
      eyeSquint: 0.46,
      eyeShape: 'neutral',
      pupilScale: 1.05,
      gazeX: 0.45,
      gazeY: -0.08,
      browLeftHeight: -0.15,
      browRightHeight: 0.25,
      browLeftTilt: 0.48,
      browRightTilt: 0.32,
      mouthCurve: 0.72,
      mouthOpen: 0.0,
      mouthWidth: 1.12,
      mouthSkew: 0.28,
      mouthShape: 'cat',
      blushIntensity: 0.82,
      spineBend: 0.42,
      chestPuff: 0.1,
      shoulderShrug: 0.32,
      shoulderTwist: 0.44,
      armCurveNear: 0.72,
      armCurveFar: 0.56,
      headBob: -0.22,
      tellId: 'none',
      breathRate: 1.18,
    }),
  },
  {
    id: 'flustered_shy',
    label: 'Flustered & Shy',
    group: 'PLAYFUL',
    tagline: 'Glowing blush, darting eyes, wavy mouth, hunched shrug & tremor',
    accentHex: '#EF848C',
    config: makePreset('flustered_shy', {
      eyeOpenLeft: 0.86,
      eyeOpenRight: 0.86,
      eyeSquint: 0.24,
      eyeShape: 'neutral',
      pupilScale: 1.12,
      gazeX: -0.52,
      gazeY: 0.22,
      browLeftHeight: 0.36,
      browRightHeight: 0.36,
      browLeftTilt: -0.68,
      browRightTilt: -0.68,
      mouthCurve: -0.12,
      mouthOpen: 0.08,
      mouthWidth: 0.72,
      mouthShape: 'wavy',
      blushIntensity: 1.48,
      cheekPuff: 0.48,
      eyeMoisture: 0.38,
      browFurrow: 0.22,
      spineBend: 0.34,
      chestPuff: -0.35,
      shoulderShrug: 0.72,
      shoulderTwist: -0.26,
      armCurveNear: 0.78,
      armCurveFar: 0.74,
      headBob: -0.58,
      tellId: 'sweat_drop',
      shiverIntensity: 0.36,
      breathRate: 1.55,
      breathDepth: 0.85,
    }),
  },
  {
    id: 'bright_idea',
    label: 'Bright Idea!',
    group: 'PLAYFUL',
    tagline: 'Sudden spark, crisp lifted brows, lively grin & perked posture',
    accentHex: '#F5CB64',
    config: makePreset('bright_idea', {
      eyeOpenLeft: 1.18,
      eyeOpenRight: 1.14,
      eyeSquint: 0.18,
      eyeShape: 'sparkle',
      pupilScale: 1.16,
      gazeX: 0.18,
      gazeY: -0.24,
      browLeftHeight: 0.78,
      browRightHeight: 0.66,
      browLeftTilt: -0.18,
      browRightTilt: -0.12,
      mouthCurve: 0.82,
      mouthOpen: 0.36,
      mouthWidth: 0.98,
      mouthSkew: 0.26,
      blushIntensity: 0.84,
      cheekPuff: 0.46,
      eyeMoisture: 0.34,
      spineBend: -0.32,
      chestPuff: 0.48,
      shoulderShrug: 0.26,
      shoulderTwist: 0.36,
      armCurveNear: -0.52,
      armCurveFar: 0.28,
      headBob: 0.56,
      tellId: 'sparkle',
      breathRate: 1.35,
      breathDepth: 1.1,
    }),
  },

  // THOUGHTFUL
  {
    id: 'curious_tilt',
    label: 'Curious Tilt',
    group: 'THOUGHTFUL',
    tagline: 'One raised brow, craned neck, forward lean & bobbing question',
    accentHex: '#6CC7BB',
    config: makePreset('curious_tilt', {
      eyeOpenLeft: 1.14,
      eyeOpenRight: 0.94,
      eyeSquint: 0.04,
      eyeShape: 'neutral',
      pupilScale: 1.15,
      gazeX: 0.36,
      gazeY: -0.16,
      browLeftHeight: 0.68,
      browRightHeight: -0.06,
      browLeftTilt: -0.22,
      browRightTilt: 0.14,
      mouthCurve: 0.14,
      mouthOpen: 0.22,
      mouthWidth: 0.68,
      mouthShape: 'o_sip',
      blushIntensity: 0.55,
      spineBend: 0.44,
      chestPuff: 0.08,
      shoulderShrug: 0.22,
      shoulderTwist: 0.48,
      armCurveNear: 0.52,
      armCurveFar: -0.28,
      headBob: 0.38,
      tellId: 'question_mark',
      breathRate: 0.95,
    }),
  },
  {
    id: 'skeptical_sideeye',
    label: 'Skeptical Side-Eye',
    group: 'THOUGHTFUL',
    tagline: 'Split arched/furrowed brows, sharp sideways glare & dry quirk',
    accentHex: '#8FB2C9',
    config: makePreset('skeptical_sideeye', {
      eyeOpenLeft: 0.62,
      eyeOpenRight: 0.52,
      eyeSquint: 0.48,
      eyeShape: 'neutral',
      pupilScale: 0.84,
      gazeX: -0.78,
      gazeY: -0.05,
      browLeftHeight: 0.62,
      browRightHeight: -0.44,
      browLeftTilt: -0.18,
      browRightTilt: 0.58,
      mouthCurve: -0.16,
      mouthOpen: 0.0,
      mouthWidth: 0.86,
      mouthSkew: -0.66,
      mouthShape: 'flat',
      blushIntensity: 0.25,
      spineBend: -0.36,
      chestPuff: -0.06,
      shoulderShrug: 0.26,
      shoulderTwist: -0.45,
      armCurveNear: -0.36,
      armCurveFar: 0.24,
      headBob: -0.15,
      tellId: 'none',
      breathRate: 0.82,
      eyeDart: false,
    }),
  },
  {
    id: 'determined_focus',
    label: 'Determined Focus',
    group: 'THOUGHTFUL',
    tagline: 'Sharp angled brows, locked gaze, forward crouch & braced arms',
    accentHex: '#E07A52',
    config: makePreset('determined_focus', {
      eyeOpenLeft: 0.84,
      eyeOpenRight: 0.84,
      eyeSquint: 0.34,
      eyeShape: 'neutral',
      pupilScale: 0.9,
      gazeX: 0.22,
      gazeY: 0.06,
      browLeftHeight: -0.36,
      browRightHeight: -0.36,
      browLeftTilt: 0.72,
      browRightTilt: 0.72,
      browFurrow: 0.78,
      mouthCurve: 0.05,
      mouthOpen: 0.0,
      mouthWidth: 0.84,
      mouthPucker: 0.18,
      mouthShape: 'flat',
      blushIntensity: 0.42,
      spineBend: 0.52,
      chestPuff: 0.32,
      shoulderShrug: 0.28,
      shoulderTwist: 0.22,
      armCurveNear: 0.65,
      armCurveFar: 0.58,
      headBob: -0.24,
      tellId: 'none',
      breathRate: 1.12,
      breathDepth: 1.15,
    }),
  },
  {
    id: 'quiet_awe',
    label: 'Quiet Awe',
    group: 'THOUGHTFUL',
    tagline: 'Hushed wonder, luminous shimmer, parted lips & held breath',
    accentHex: '#89D3D0',
    config: makePreset('quiet_awe', {
      eyeOpenLeft: 1.12,
      eyeOpenRight: 1.12,
      eyeSquint: 0.08,
      eyeShape: 'neutral',
      pupilScale: 1.32,
      gazeX: 0.14,
      gazeY: -0.22,
      browLeftHeight: 0.52,
      browRightHeight: 0.52,
      browLeftTilt: -0.28,
      browRightTilt: -0.28,
      mouthCurve: 0.22,
      mouthOpen: 0.26,
      mouthWidth: 0.64,
      mouthPucker: 0.36,
      mouthShape: 'o_sip',
      blushIntensity: 0.76,
      cheekPuff: 0.28,
      eyeMoisture: 0.78,
      spineBend: -0.14,
      chestPuff: 0.28,
      shoulderShrug: 0.18,
      shoulderTwist: 0.12,
      armCurveNear: 0.36,
      armCurveFar: 0.32,
      headBob: 0.28,
      tellId: 'none',
      breathRate: 0.68,
      breathDepth: 1.3,
    }),
  },
  {
    id: 'sleepy_drowsy',
    label: 'Sleepy Drowsy',
    group: 'THOUGHTFUL',
    tagline: 'Heavy drooping lids, slumped spine, deep slow breaths & Zzz',
    accentHex: '#9BA8D9',
    config: makePreset('sleepy_drowsy', {
      eyeOpenLeft: 0.22,
      eyeOpenRight: 0.22,
      eyeSquint: 0.28,
      eyeShape: 'soft_droop',
      pupilScale: 0.94,
      gazeY: 0.35,
      browLeftHeight: -0.18,
      browRightHeight: -0.18,
      browLeftTilt: -0.38,
      browRightTilt: -0.38,
      mouthCurve: 0.08,
      mouthOpen: 0.24,
      mouthWidth: 0.62,
      mouthPucker: 0.24,
      mouthShape: 'o_sip',
      blushIntensity: 0.58,
      cheekPuff: -0.05,
      spineBend: 0.48,
      chestPuff: -0.42,
      shoulderShrug: -0.68,
      shoulderTwist: -0.16,
      armCurveNear: -0.18,
      armCurveFar: -0.22,
      headBob: -0.52,
      tellId: 'sleep_zzz',
      breathRate: 0.56,
      breathDepth: 1.65,
      autoBlink: true,
      eyeDart: false,
    }),
  },

  // DRAMATIC
  {
    id: 'startled_gasp',
    label: 'Startled Gasp',
    group: 'DRAMATIC',
    tagline: 'Wide pinprick eyes, sky-high brows, O-gasp, spine recoil & jolt',
    accentHex: '#F29A7C',
    config: makePreset('startled_gasp', {
      eyeOpenLeft: 1.32,
      eyeOpenRight: 1.32,
      eyeSquint: 0.0,
      eyeShape: 'wide',
      pupilScale: 0.52,
      gazeY: -0.12,
      browLeftHeight: 0.95,
      browRightHeight: 0.95,
      browLeftTilt: -0.32,
      browRightTilt: -0.32,
      mouthCurve: -0.2,
      mouthOpen: 0.82,
      mouthWidth: 0.72,
      mouthShape: 'o_sip',
      blushIntensity: 0.28,
      spineBend: -0.58,
      chestPuff: 0.55,
      shoulderShrug: 0.85,
      shoulderTwist: 0.14,
      armCurveNear: -0.75,
      armCurveFar: -0.72,
      headBob: 0.55,
      tellId: 'sweat_drop',
      shiverIntensity: 0.55,
      breathRate: 1.85,
      breathDepth: 1.3,
      autoBlink: false,
    }),
  },
  {
    id: 'heavy_sigh',
    label: 'Heavy Sigh',
    group: 'DRAMATIC',
    tagline: 'Deflated ribcage, dropped shoulders, slow slump & exhale puff',
    accentHex: '#84A5A1',
    config: makePreset('heavy_sigh', {
      eyeOpenLeft: 0.14,
      eyeOpenRight: 0.14,
      eyeSquint: 0.32,
      eyeShape: 'soft_droop',
      browLeftHeight: -0.05,
      browRightHeight: -0.05,
      browLeftTilt: -0.62,
      browRightTilt: -0.62,
      mouthCurve: -0.58,
      mouthOpen: 0.3,
      mouthWidth: 0.82,
      mouthShape: 'curve',
      blushIntensity: 0.34,
      spineBend: 0.62,
      chestPuff: -0.68,
      shoulderShrug: -0.82,
      shoulderTwist: 0.08,
      armCurveNear: 0.26,
      armCurveFar: 0.22,
      headBob: -0.62,
      tellId: 'sigh_cloud',
      breathRate: 0.62,
      breathDepth: 1.85,
      autoBlink: false,
      eyeDart: false,
    }),
  },
  {
    id: 'pouty_grump',
    label: 'Pouty Grump',
    group: 'DRAMATIC',
    tagline: 'Furrowed brows, puffed cheeks, tiny frown & rising steam puff',
    accentHex: '#D4603A',
    config: makePreset('pouty_grump', {
      eyeOpenLeft: 0.78,
      eyeOpenRight: 0.78,
      eyeSquint: 0.42,
      eyeShape: 'neutral',
      pupilScale: 0.86,
      gazeX: -0.32,
      gazeY: -0.1,
      browLeftHeight: -0.58,
      browRightHeight: -0.58,
      browLeftTilt: 0.86,
      browRightTilt: 0.86,
      browFurrow: 0.88,
      mouthCurve: -0.76,
      mouthOpen: 0.0,
      mouthWidth: 0.62,
      mouthSkew: -0.22,
      mouthPucker: 0.72,
      blushIntensity: 1.05,
      cheekPuff: 0.92,
      spineBend: -0.18,
      chestPuff: 0.42,
      shoulderShrug: 0.56,
      shoulderTwist: -0.32,
      armCurveNear: 0.82,
      armCurveFar: 0.78,
      headBob: -0.34,
      tellId: 'steam_puff',
      shiverIntensity: 0.24,
      breathRate: 1.4,
      breathDepth: 1.25,
    }),
  },
  {
    id: 'worried_nervous',
    label: 'Worried & Tense',
    group: 'DRAMATIC',
    tagline: 'Sad upturned brows, darting pupils, tucked posture & sweat drop',
    accentHex: '#7FA9C2',
    config: makePreset('worried_nervous', {
      eyeOpenLeft: 1.06,
      eyeOpenRight: 1.06,
      eyeSquint: 0.16,
      eyeShape: 'neutral',
      pupilScale: 0.78,
      gazeX: 0.48,
      gazeY: 0.16,
      browLeftHeight: 0.44,
      browRightHeight: 0.44,
      browLeftTilt: -0.88,
      browRightTilt: -0.88,
      browFurrow: 0.62,
      mouthCurve: -0.54,
      mouthOpen: 0.16,
      mouthWidth: 0.74,
      mouthShape: 'wavy',
      blushIntensity: 0.48,
      eyeMoisture: 0.58,
      spineBend: 0.36,
      chestPuff: -0.45,
      shoulderShrug: 0.64,
      shoulderTwist: 0.16,
      armCurveNear: 0.66,
      armCurveFar: 0.62,
      headBob: -0.42,
      tellId: 'sweat_drop',
      shiverIntensity: 0.44,
      breathRate: 1.65,
      breathDepth: 0.9,
    }),
  },
  {
    id: 'exhausted_melt',
    label: 'Exhausted Melt',
    group: 'DRAMATIC',
    tagline: 'Total post-rush flop, heavy drooped lids, deep slump & weary puff',
    accentHex: '#7F9099',
    config: makePreset('exhausted_melt', {
      eyeOpenLeft: 0.28,
      eyeOpenRight: 0.24,
      eyeSquint: 0.38,
      eyeShape: 'soft_droop',
      pupilScale: 0.88,
      gazeX: -0.18,
      gazeY: 0.48,
      browLeftHeight: -0.32,
      browRightHeight: -0.26,
      browLeftTilt: -0.72,
      browRightTilt: -0.68,
      browFurrow: 0.34,
      mouthCurve: -0.42,
      mouthOpen: 0.22,
      mouthWidth: 0.76,
      mouthSkew: -0.28,
      mouthPucker: 0.22,
      mouthShape: 'wavy',
      blushIntensity: 0.3,
      cheekPuff: -0.22,
      eyeMoisture: 0.32,
      spineBend: 0.76,
      chestPuff: -0.78,
      shoulderShrug: -0.88,
      shoulderTwist: -0.24,
      armCurveNear: -0.32,
      armCurveFar: -0.36,
      headBob: -0.76,
      tellId: 'sigh_cloud',
      breathRate: 0.52,
      breathDepth: 1.95,
      autoBlink: true,
      eyeDart: false,
    }),
  },
];

export const EXPRESSION_PRESET_BY_ID: Record<ExpressionPresetId, ExpressionPresetDef> =
  Object.fromEntries(EXPRESSION_PRESETS.map((p) => [p.id, p])) as Record<
    ExpressionPresetId,
    ExpressionPresetDef
  >;

export const EXPRESSION_TELL_OPTIONS: {
  id: ExpressionTellId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'none', label: 'No Tell', shortLabel: 'None' },
  { id: 'sweat_drop', label: 'Sweat Drop', shortLabel: 'Sweat' },
  { id: 'sparkle', label: 'Sparkle Twinkle', shortLabel: 'Sparkle' },
  { id: 'sigh_cloud', label: 'Sigh Puff', shortLabel: 'Sigh' },
  { id: 'steam_puff', label: 'Steam Puff', shortLabel: 'Steam' },
  { id: 'question_mark', label: 'Question Mark', shortLabel: '?' },
  { id: 'heart_pop', label: 'Warm Heart', shortLabel: 'Heart' },
  { id: 'anger_vein', label: 'Cross Vein', shortLabel: 'Vein' },
  { id: 'sleep_zzz', label: 'Sleep Zzz', shortLabel: 'Zzz' },
  { id: 'music_note', label: 'Hum Note', shortLabel: 'Note' },
];

export const EXPRESSION_EYE_SHAPE_OPTIONS: { id: ExpressionEyeShape; label: string }[] = [
  { id: 'neutral', label: 'Glossy' },
  { id: 'happy_arc', label: 'Happy Arc' },
  { id: 'soft_droop', label: 'Soft Droop' },
  { id: 'sparkle', label: 'Starry' },
  { id: 'wide', label: 'Wide' },
  { id: 'dizzy', label: 'Dizzy' },
];

export const EXPRESSION_MOUTH_SHAPE_OPTIONS: { id: ExpressionMouthShape; label: string }[] = [
  { id: 'curve', label: 'Curve' },
  { id: 'cat', label: 'Cat :3' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'o_sip', label: 'O / Sip' },
  { id: 'tongue', label: 'Cheeky' },
  { id: 'flat', label: 'Dry Line' },
];

/** Maps a static wardrobe faceStyle onto its closest bespoke live ExpressionPresetId */
export function mapFaceStyleToExpressionPreset(faceStyle: FaceStyleId): ExpressionPresetId {
  switch (faceStyle) {
    case 'happy_beam':
    case 'grin_open':
      return 'joyful_beam';
    case 'sleepy_rest':
    case 'sleepy_yawn':
      return 'sleepy_drowsy';
    case 'calm_focus':
    case 'focused_brows':
    case 'determined_spark':
      return 'determined_focus';
    case 'wink_cheer':
    case 'cheeky_tongue':
    case 'whistle_tune':
      return 'playful_wink';
    case 'blush_shy':
      return 'flustered_shy';
    case 'surprised_dot':
    case 'dizzy_swirl':
      return 'startled_gasp';
    case 'cat_smile':
      return 'mischievous_cat';
    case 'pout_cute':
      return 'pouty_grump';
    case 'smug_grin':
      return 'proud_smug';
    case 'worried_sweat':
      return 'worried_nervous';
    case 'starstruck_awe':
    case 'sparkle_eyes':
    case 'heart_eyes':
      return 'starstruck_awe';
    case 'sip_o':
    case 'blissful_sip':
    case 'content_hum':
      return 'blissful_sip';
    case 'cozy_smile':
    case 'none':
    default:
      return 'neutral_cozy';
  }
}

export function cloneExpressionConfig(cfg: ExpressionConfig): ExpressionConfig {
  return { ...cfg };
}

export function clampExpressionConfig(raw?: Partial<ExpressionConfig> | null): ExpressionConfig {
  if (!raw || typeof raw !== 'object') return cloneExpressionConfig(DEFAULT_EXPRESSION);
  const d = DEFAULT_EXPRESSION;
  const num = (v: unknown, fb: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clampVal(v, min, max) : fb;

  const validEyes = new Set<ExpressionEyeShape>([
    'neutral',
    'happy_arc',
    'soft_droop',
    'sparkle',
    'wide',
    'dizzy',
  ]);
  const validMouths = new Set<ExpressionMouthShape>([
    'curve',
    'cat',
    'wavy',
    'o_sip',
    'tongue',
    'flat',
  ]);
  const validTells = new Set<ExpressionTellId>(EXPRESSION_TELL_OPTIONS.map((t) => t.id));
  const validModes = new Set<InferenceSmoothingMode>([
    'instant',
    'responsive',
    'natural',
    'cinematic',
  ]);

  return {
    presetId:
      typeof raw.presetId === 'string' &&
      (raw.presetId === 'custom' || raw.presetId in EXPRESSION_PRESET_BY_ID)
        ? (raw.presetId as ExpressionConfig['presetId'])
        : d.presetId,
    intensity: num(raw.intensity, d.intensity, 0, 1.35),
    liveFaceEnabled: typeof raw.liveFaceEnabled === 'boolean' ? raw.liveFaceEnabled : d.liveFaceEnabled,
    inferenceMode:
      raw.inferenceMode && validModes.has(raw.inferenceMode)
        ? raw.inferenceMode
        : d.inferenceMode,
    eyeOpenLeft: num(raw.eyeOpenLeft, d.eyeOpenLeft, 0, 1.35),
    eyeOpenRight: num(raw.eyeOpenRight, d.eyeOpenRight, 0, 1.35),
    eyeSquint: num(raw.eyeSquint, d.eyeSquint, 0, 1),
    eyeShape: raw.eyeShape && validEyes.has(raw.eyeShape) ? raw.eyeShape : d.eyeShape,
    pupilScale: num(raw.pupilScale, d.pupilScale, 0.45, 1.45),
    gazeX: num(raw.gazeX, d.gazeX, -1, 1),
    gazeY: num(raw.gazeY, d.gazeY, -1, 1),
    browLeftHeight: num(raw.browLeftHeight, d.browLeftHeight, -1, 1),
    browRightHeight: num(raw.browRightHeight, d.browRightHeight, -1, 1),
    browLeftTilt: num(raw.browLeftTilt, d.browLeftTilt, -1, 1),
    browRightTilt: num(raw.browRightTilt, d.browRightTilt, -1, 1),
    browFurrow: num(raw.browFurrow, d.browFurrow, 0, 1),
    mouthCurve: num(raw.mouthCurve, d.mouthCurve, -1, 1),
    mouthOpen: num(raw.mouthOpen, d.mouthOpen, 0, 1),
    mouthWidth: num(raw.mouthWidth, d.mouthWidth, 0.45, 1.35),
    mouthSkew: num(raw.mouthSkew, d.mouthSkew, -1, 1),
    mouthPucker: num(raw.mouthPucker, d.mouthPucker, 0, 1),
    mouthShape: raw.mouthShape && validMouths.has(raw.mouthShape) ? raw.mouthShape : d.mouthShape,
    blushIntensity: num(raw.blushIntensity, d.blushIntensity, 0, 1.5),
    cheekPuff: num(raw.cheekPuff, d.cheekPuff, -0.3, 1.0),
    eyeMoisture: num(raw.eyeMoisture, d.eyeMoisture, 0, 1),
    spineBend: num(raw.spineBend, d.spineBend, -1, 1),
    chestPuff: num(raw.chestPuff, d.chestPuff, -1, 1),
    shoulderShrug: num(raw.shoulderShrug, d.shoulderShrug, -1, 1),
    shoulderTwist: num(raw.shoulderTwist, d.shoulderTwist, -1, 1),
    armCurveNear: num(raw.armCurveNear, d.armCurveNear, -1, 1),
    armCurveFar: num(raw.armCurveFar, d.armCurveFar, -1, 1),
    headBob: num(raw.headBob, d.headBob, -1, 1),
    tellId: raw.tellId && validTells.has(raw.tellId) ? raw.tellId : d.tellId,
    shiverIntensity: num(raw.shiverIntensity, d.shiverIntensity, 0, 1),
    breathRate: num(raw.breathRate, d.breathRate, 0.5, 2.0),
    breathDepth: num(raw.breathDepth, d.breathDepth, 0.3, 2.0),
    autoBlink: typeof raw.autoBlink === 'boolean' ? raw.autoBlink : d.autoBlink,
    eyeDart: typeof raw.eyeDart === 'boolean' ? raw.eyeDart : d.eyeDart,
  };
}

/** Smoothly blends two ExpressionConfigs (used in stop-motion keyframe interpolation & live transitions) */
export function blendExpressionConfigs(
  a: ExpressionConfig,
  b: ExpressionConfig,
  rawT: number
): ExpressionConfig {
  const t = clampVal(rawT, 0, 1);
  return {
    presetId: t < 0.5 ? a.presetId : b.presetId,
    intensity: lerpVal(a.intensity, b.intensity, t),
    liveFaceEnabled: t < 0.5 ? a.liveFaceEnabled : b.liveFaceEnabled,
    inferenceMode: t < 0.5 ? a.inferenceMode ?? 'natural' : b.inferenceMode ?? 'natural',
    eyeOpenLeft: lerpVal(a.eyeOpenLeft, b.eyeOpenLeft, t),
    eyeOpenRight: lerpVal(a.eyeOpenRight, b.eyeOpenRight, t),
    eyeSquint: lerpVal(a.eyeSquint, b.eyeSquint, t),
    eyeShape: t < 0.5 ? a.eyeShape : b.eyeShape,
    pupilScale: lerpVal(a.pupilScale, b.pupilScale, t),
    gazeX: lerpVal(a.gazeX, b.gazeX, t),
    gazeY: lerpVal(a.gazeY, b.gazeY, t),
    browLeftHeight: lerpVal(a.browLeftHeight, b.browLeftHeight, t),
    browRightHeight: lerpVal(a.browRightHeight, b.browRightHeight, t),
    browLeftTilt: lerpVal(a.browLeftTilt, b.browLeftTilt, t),
    browRightTilt: lerpVal(a.browRightTilt, b.browRightTilt, t),
    browFurrow: lerpVal(a.browFurrow ?? 0, b.browFurrow ?? 0, t),
    mouthCurve: lerpVal(a.mouthCurve, b.mouthCurve, t),
    mouthOpen: lerpVal(a.mouthOpen, b.mouthOpen, t),
    mouthWidth: lerpVal(a.mouthWidth, b.mouthWidth, t),
    mouthSkew: lerpVal(a.mouthSkew, b.mouthSkew, t),
    mouthPucker: lerpVal(a.mouthPucker ?? 0, b.mouthPucker ?? 0, t),
    mouthShape: t < 0.5 ? a.mouthShape : b.mouthShape,
    blushIntensity: lerpVal(a.blushIntensity, b.blushIntensity, t),
    cheekPuff: lerpVal(a.cheekPuff ?? DEFAULT_EXPRESSION.cheekPuff, b.cheekPuff ?? DEFAULT_EXPRESSION.cheekPuff, t),
    eyeMoisture: lerpVal(a.eyeMoisture ?? DEFAULT_EXPRESSION.eyeMoisture, b.eyeMoisture ?? DEFAULT_EXPRESSION.eyeMoisture, t),
    spineBend: lerpVal(a.spineBend, b.spineBend, t),
    chestPuff: lerpVal(a.chestPuff, b.chestPuff, t),
    shoulderShrug: lerpVal(a.shoulderShrug, b.shoulderShrug, t),
    shoulderTwist: lerpVal(a.shoulderTwist, b.shoulderTwist, t),
    armCurveNear: lerpVal(a.armCurveNear, b.armCurveNear, t),
    armCurveFar: lerpVal(a.armCurveFar, b.armCurveFar, t),
    headBob: lerpVal(a.headBob, b.headBob, t),
    tellId: t < 0.5 ? a.tellId : b.tellId,
    shiverIntensity: lerpVal(a.shiverIntensity, b.shiverIntensity, t),
    breathRate: lerpVal(a.breathRate, b.breathRate, t),
    breathDepth: lerpVal(a.breathDepth, b.breathDepth, t),
    autoBlink: t < 0.5 ? a.autoBlink : b.autoBlink,
    eyeDart: t < 0.5 ? a.eyeDart : b.eyeDart,
  };
}

/**
 * Deterministic organic blink envelope (0 = open, 1 = fully closed).
 * Uses an irregular-feeling 3.9s beat with fast 85ms snap-shut, 140ms soft re-open,
 * and an authentic double-blink every 3rd cycle — zero Math.random().
 */
export function sampleOrganicBlink(timeSec: number): number {
  const safeT = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const period = 3.9;
  const cycleIdx = Math.floor(safeT / period);
  const u = safeT - cycleIdx * period;

  const evalPulse = (local: number): number => {
    if (local < 0 || local > 0.225) return 0;
    if (local < 0.085) {
      const k = local / 0.085;
      return k * k;
    }
    const k = (local - 0.085) / 0.14;
    return 1 - k * (2 - k);
  };

  // Primary blink near t = 2.85s inside each 3.9s cycle
  let blink = evalPulse(u - 2.85);
  // Occasional authentic double-blink on every 3rd cycle
  if (cycleIdx % 3 === 2) {
    blink = Math.max(blink, evalPulse(u - 3.18));
  }
  return clampVal(blink, 0, 1);
}

/**
 * Deterministic saccadic eye-dart micro-life (holds gaze calmly, then makes crisp
 * small micro-saccades like a real living character reading a room).
 */
export function sampleSaccadeGaze(timeSec: number): { dx: number; dy: number } {
  const safeT = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const stepDur = 1.65;
  const idx = Math.floor(safeT / stepDur);
  const local = (safeT - idx * stepDur) / stepDur;
  // Crisp 90ms saccade transition followed by calm fixation hold
  const blend = clampVal(local / 0.06, 0, 1);
  const smooth = blend * blend * (3 - 2 * blend);

  const targets: [number, number][] = [
    [0.0, 0.0],
    [0.24, -0.06],
    [0.06, 0.04],
    [-0.22, -0.04],
    [0.0, 0.08],
    [0.18, 0.02],
  ];
  const prev = targets[(idx - 1 + targets.length) % targets.length];
  const curr = targets[idx % targets.length];
  return {
    dx: lerpVal(prev[0], curr[0], smooth),
    dy: lerpVal(prev[1], curr[1], smooth),
  };
}

/**
 * Evaluates a complete real-time facial + body-language + micro-tell frame.
 * Scales nuance cleanly by `intensity` relative to calm neutral baseline, and weaves
 * organic breathing, blinks, saccades, and shiver deterministically from `timeSec`.
 */
export function evaluateExpressionFrame(
  rawConfig: ExpressionConfig | undefined | null,
  timeSec: number,
  animState: AnimPresetId,
  staticPoseOnly = false
): EvaluatedExpressionFrame {
  const cfg = rawConfig ?? DEFAULT_EXPRESSION;
  const d = DEFAULT_EXPRESSION;
  const k = clampVal(cfg.intensity, 0, 1.35);
  const t = staticPoseOnly ? 0 : Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);

  // Scale delta away from neutral baseline by master acting intensity
  const act = (val: number, neutral: number, min: number, max: number) =>
    clampVal(neutral + (val - neutral) * k, min, max);

  // Autonomous breathing wave (smooth asymmetric inhale -> softer exhale)
  const breathArg = t * 2.05 * cfg.breathRate;
  const rawBreath = Math.sin(breathArg) * 0.72 + Math.sin(breathArg * 2 - 0.5) * 0.14;
  const breathSwell = staticPoseOnly ? 0 : rawBreath * 0.032 * cfg.breathDepth;

  // Organic blinking & micro-saccades
  const blinkWeight =
    !staticPoseOnly && cfg.autoBlink && cfg.eyeShape !== 'happy_arc' && cfg.eyeShape !== 'dizzy'
      ? sampleOrganicBlink(t)
      : 0;

  const saccade =
    !staticPoseOnly && cfg.eyeDart ? sampleSaccadeGaze(t) : { dx: 0, dy: 0 };

  // Subtle animation-state micro-breathing/mood boost when using neutral_cozy
  let animBrowDelta = 0;
  let animSquintDelta = 0;
  let animSpineDelta = 0;
  let animArmFlexDelta = 0;
  if (!staticPoseOnly && cfg.presetId === 'neutral_cozy') {
    if (animState === 'Walk Waddle') {
      animArmFlexDelta = 0.24;
      animSpineDelta = 0.08;
    } else if (animState === 'Sit & Sip') {
      animSquintDelta = 0.22;
      animSpineDelta = 0.1;
    } else if (animState === 'Break Rest') {
      animBrowDelta = -0.1;
      animSpineDelta = 0.2;
    } else if (animState === 'Wash Sink') {
      animBrowDelta = -0.14;
      animSpineDelta = 0.28;
      animArmFlexDelta = 0.34;
    }
  }

  // Deterministic high-frequency micro-tremor for flustered / startled / cold tells
  const shiverAmp = staticPoseOnly ? 0 : cfg.shiverIntensity * k;
  const shiverX = shiverAmp > 0.005 ? Math.sin(t * 46) * 1.45 * shiverAmp : 0;
  const shiverY = shiverAmp > 0.005 ? Math.cos(t * 53) * 0.75 * shiverAmp : 0;

  // Apply organic blink closure to both eyelids cleanly
  const baseOpenL = act(cfg.eyeOpenLeft, d.eyeOpenLeft, 0, 1.35);
  const baseOpenR = act(cfg.eyeOpenRight, d.eyeOpenRight, 0, 1.35);
  const eyeOpenLeft = clampVal(baseOpenL * (1 - blinkWeight * 0.96), 0, 1.35);
  const eyeOpenRight = clampVal(baseOpenR * (1 - blinkWeight * 0.96), 0, 1.35);

  return {
    liveFaceEnabled: cfg.liveFaceEnabled,
    eyeOpenLeft,
    eyeOpenRight,
    blinkWeight,
    eyeSquint: clampVal(act(cfg.eyeSquint, d.eyeSquint, 0, 1) + animSquintDelta, 0, 1),
    eyeShape: cfg.eyeShape,
    pupilScale: act(cfg.pupilScale, d.pupilScale, 0.45, 1.45),
    gazeX: clampVal(act(cfg.gazeX, 0, -1, 1) + saccade.dx * 0.65, -1, 1),
    gazeY: clampVal(act(cfg.gazeY, 0, -1, 1) + saccade.dy * 0.55, -1, 1),
    browLeftHeight: clampVal(act(cfg.browLeftHeight, d.browLeftHeight, -1, 1) + animBrowDelta, -1, 1),
    browRightHeight: clampVal(act(cfg.browRightHeight, d.browRightHeight, -1, 1) + animBrowDelta, -1, 1),
    browLeftTilt: act(cfg.browLeftTilt, d.browLeftTilt, -1, 1),
    browRightTilt: act(cfg.browRightTilt, d.browRightTilt, -1, 1),
    browFurrow: act(cfg.browFurrow ?? d.browFurrow, d.browFurrow, 0, 1),
    mouthCurve: act(cfg.mouthCurve, d.mouthCurve, -1, 1),
    mouthOpen: clampVal(act(cfg.mouthOpen, d.mouthOpen, 0, 1) + Math.max(0, breathSwell) * 1.1, 0, 1),
    mouthWidth: act(cfg.mouthWidth, d.mouthWidth, 0.45, 1.35),
    mouthSkew: act(cfg.mouthSkew, d.mouthSkew, -1, 1),
    mouthPucker: act(cfg.mouthPucker ?? d.mouthPucker, d.mouthPucker, 0, 1),
    mouthShape: cfg.mouthShape,
    blushIntensity: act(cfg.blushIntensity, d.blushIntensity, 0, 1.5),
    cheekPuff: act(cfg.cheekPuff ?? d.cheekPuff, d.cheekPuff, -0.3, 1.0),
    eyeMoisture: act(cfg.eyeMoisture ?? d.eyeMoisture, d.eyeMoisture, 0, 1),
    spineBend: clampVal(act(cfg.spineBend, d.spineBend, -1, 1) + animSpineDelta, -1, 1),
    chestPuff: clampVal(act(cfg.chestPuff, d.chestPuff, -1, 1) + breathSwell * 9.5, -1, 1),
    shoulderShrug: clampVal(
      act(cfg.shoulderShrug, d.shoulderShrug, -1, 1) + breathSwell * 4.5,
      -1,
      1
    ),
    shoulderTwist: act(cfg.shoulderTwist, d.shoulderTwist, -1, 1),
    armCurveNear: clampVal(act(cfg.armCurveNear, d.armCurveNear, -1, 1) + animArmFlexDelta, -1, 1),
    armCurveFar: clampVal(act(cfg.armCurveFar, d.armCurveFar, -1, 1) + animArmFlexDelta * 0.8, -1, 1),
    headBob: act(cfg.headBob, d.headBob, -1, 1),
    breathSwell,
    shiverX,
    shiverY,
    tellId: k < 0.25 ? 'none' : cfg.tellId,
    tellPhase: t,
  };
}
