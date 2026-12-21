/**
 * Hearth & Roast Studio — Bespoke Expressive Face, Body-Language & Micro-Tell Engine
 *
 * Pure, deterministic, zero-Math.random() acting engine that couples:
 *   1. Parametric facial micro-channels (independent left/right eyelids, brows, gaze darts,
 *      pupil dilation, 10 eye shapes, 10 mouth shapes, and dynamic cheek blush).
 *   2. Organic plush body-language channels (spine C-curve bend, ribcage puff, shoulder shrug
 *      & contrapposto twist, upper-arm lift, curved nub-arm flex, side body tilt,
 *      posture squash/stretch, and head tuck/crane).
 *   3. Autonomous life & micro-tells (organic double-blink envelopes, saccadic eye-darts,
 *      breathing swell, shiver/tremor, and 14 diegetic emote tells).
 */

import {
  BODY_EXPRESSION_BY_ID,
  BODY_EXPRESSION_PRESETS,
  applyBodyExpressionPreset,
} from './bodyExpressionCatalog';
import {
  DEFAULT_EXPRESSION_BASE,
  EXPRESSION_PRESETS,
  EXPRESSION_PRESET_BY_ID,
  type ExpressionPresetDef,
} from './expressionPresetsCatalog';
import type {
  AnimPresetId,
  BodyExpressionPresetId,
  EvaluatedExpressionFrame,
  ExpressionConfig,
  ExpressionEyeShape,
  ExpressionMouthShape,
  ExpressionPresetId,
  ExpressionTellId,
  FaceStyleId,
  InferenceSmoothingMode,
} from './types';

export {
  BODY_EXPRESSION_BY_ID,
  BODY_EXPRESSION_PRESETS,
  EXPRESSION_PRESETS,
  EXPRESSION_PRESET_BY_ID,
  applyBodyExpressionPreset,
};
export type { ExpressionPresetDef };

function clampVal(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const DEFAULT_EXPRESSION: ExpressionConfig = DEFAULT_EXPRESSION_BASE;

export const EXPRESSION_TELL_OPTIONS: {
  id: ExpressionTellId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'none', label: 'None', shortLabel: 'None' },
  { id: 'sparkle', label: 'Sparkle', shortLabel: 'Sparkle' },
  { id: 'heart_pop', label: 'Heart', shortLabel: 'Heart' },
  { id: 'flower_bloom', label: 'Blossom', shortLabel: 'Bloom' },
  { id: 'music_note', label: 'Hum Note', shortLabel: 'Note' },
  { id: 'lightbulb', label: 'Idea Bulb', shortLabel: 'Idea' },
  { id: 'question_mark', label: 'Question', shortLabel: '?' },
  { id: 'exclamation', label: 'Surprise', shortLabel: '!' },
  { id: 'sweat_drop', label: 'Sweat Drop', shortLabel: 'Sweat' },
  { id: 'sigh_cloud', label: 'Sigh Puff', shortLabel: 'Sigh' },
  { id: 'steam_puff', label: 'Steam Puff', shortLabel: 'Steam' },
  { id: 'anger_vein', label: 'Cross Mark', shortLabel: 'Cross' },
  { id: 'gloom_lines', label: 'Gloom Lines', shortLabel: 'Gloom' },
  { id: 'sleep_zzz', label: 'Sleep Zzz', shortLabel: 'Zzz' },
];

export const EXPRESSION_EYE_SHAPE_OPTIONS: { id: ExpressionEyeShape; label: string }[] = [
  { id: 'neutral', label: 'Glossy' },
  { id: 'happy_arc', label: 'Happy Arc' },
  { id: 'tight_squeeze', label: 'Giggle > <' },
  { id: 'sparkle', label: 'Starry' },
  { id: 'heart', label: 'Heart' },
  { id: 'teary_gloss', label: 'Glistening' },
  { id: 'side_glint', label: 'Sly Glint' },
  { id: 'soft_droop', label: 'Soft Droop' },
  { id: 'wide', label: 'Wide' },
  { id: 'dizzy', label: 'Dizzy' },
];

export const EXPRESSION_MOUTH_SHAPE_OPTIONS: { id: ExpressionMouthShape; label: string }[] = [
  { id: 'curve', label: 'Smile' },
  { id: 'beaming_d', label: 'Big Grin' },
  { id: 'cat', label: 'Cat :3' },
  { id: 'tongue', label: 'Cheeky' },
  { id: 'o_sip', label: 'O / Sip' },
  { id: 'whistle', label: 'Whistle' },
  { id: 'yawn', label: 'Yawn' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'gritted', label: 'Gritted' },
  { id: 'flat', label: 'Flat Line' },
];

/** Maps a static wardrobe faceStyle onto its closest bespoke live ExpressionPresetId */
export function mapFaceStyleToExpressionPreset(faceStyle: FaceStyleId): ExpressionPresetId {
  switch (faceStyle) {
    case 'happy_beam':
    case 'grin_open':
      return 'joyful_beam';
    case 'sleepy_rest':
      return 'sleepy_drowsy';
    case 'sleepy_yawn':
      return 'cozy_yawn';
    case 'calm_focus':
    case 'focused_brows':
    case 'determined_spark':
      return 'determined_focus';
    case 'wink_cheer':
    case 'cheeky_tongue':
      return 'playful_wink';
    case 'whistle_tune':
      return 'whistle_stroll';
    case 'blush_shy':
      return 'flustered_shy';
    case 'surprised_dot':
      return 'startled_gasp';
    case 'dizzy_swirl':
      return 'overwhelmed_swirl';
    case 'cat_smile':
      return 'mischievous_cat';
    case 'pout_cute':
      return 'pouty_grump';
    case 'smug_grin':
      return 'proud_smug';
    case 'worried_sweat':
      return 'worried_nervous';
    case 'heart_eyes':
      return 'heart_flutter';
    case 'starstruck_awe':
    case 'sparkle_eyes':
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

  const validEyes = new Set<ExpressionEyeShape>(EXPRESSION_EYE_SHAPE_OPTIONS.map((o) => o.id));
  const validMouths = new Set<ExpressionMouthShape>(EXPRESSION_MOUTH_SHAPE_OPTIONS.map((o) => o.id));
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
    bodyPresetId:
      typeof raw.bodyPresetId === 'string' &&
      (raw.bodyPresetId === 'custom' || raw.bodyPresetId in BODY_EXPRESSION_BY_ID)
        ? (raw.bodyPresetId as BodyExpressionPresetId | 'custom')
        : d.bodyPresetId,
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
    bodyTilt: num(raw.bodyTilt, d.bodyTilt ?? 0, -1, 1),
    armRaiseNear: num(raw.armRaiseNear, d.armRaiseNear ?? 0, -1, 1),
    armRaiseFar: num(raw.armRaiseFar, d.armRaiseFar ?? 0, -1, 1),
    postureSquash: num(raw.postureSquash, d.postureSquash ?? 0, -1, 1),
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
    bodyPresetId: t < 0.5 ? (a.bodyPresetId ?? 'custom') : (b.bodyPresetId ?? 'custom'),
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
    bodyTilt: lerpVal(a.bodyTilt ?? 0, b.bodyTilt ?? 0, t),
    armRaiseNear: lerpVal(a.armRaiseNear ?? 0, b.armRaiseNear ?? 0, t),
    armRaiseFar: lerpVal(a.armRaiseFar ?? 0, b.armRaiseFar ?? 0, t),
    postureSquash: lerpVal(a.postureSquash ?? 0, b.postureSquash ?? 0, t),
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

  let blink = evalPulse(u - 2.85);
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

  const act = (val: number, neutral: number, min: number, max: number) =>
    clampVal(neutral + (val - neutral) * k, min, max);

  const breathArg = t * 2.05 * cfg.breathRate;
  const rawBreath = Math.sin(breathArg) * 0.72 + Math.sin(breathArg * 2 - 0.5) * 0.14;
  const breathSwell = staticPoseOnly ? 0 : rawBreath * 0.032 * cfg.breathDepth;

  const nonBlinkShapes =
    cfg.eyeShape === 'happy_arc' ||
    cfg.eyeShape === 'dizzy' ||
    cfg.eyeShape === 'tight_squeeze';
  const blinkWeight =
    !staticPoseOnly && cfg.autoBlink && !nonBlinkShapes ? sampleOrganicBlink(t) : 0;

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

  const shiverAmp = staticPoseOnly ? 0 : cfg.shiverIntensity * k;
  const shiverX = shiverAmp > 0.005 ? Math.sin(t * 46) * 1.45 * shiverAmp : 0;
  const shiverY = shiverAmp > 0.005 ? Math.cos(t * 53) * 0.75 * shiverAmp : 0;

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
    bodyTilt: act(cfg.bodyTilt ?? 0, d.bodyTilt ?? 0, -1, 1),
    armRaiseNear: act(cfg.armRaiseNear ?? 0, d.armRaiseNear ?? 0, -1, 1),
    armRaiseFar: act(cfg.armRaiseFar ?? 0, d.armRaiseFar ?? 0, -1, 1),
    postureSquash: act(cfg.postureSquash ?? 0, d.postureSquash ?? 0, -1, 1),
    breathSwell,
    shiverX,
    shiverY,
    tellId: k < 0.25 ? 'none' : cfg.tellId,
    tellPhase: t,
  };
}
