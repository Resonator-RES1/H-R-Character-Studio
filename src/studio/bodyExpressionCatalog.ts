/**
 * Hearth & Roast Studio — Body Expression Catalog
 *
 * Declarative registry of 12 expressive, non-stiff body posture presets that can be
 * applied independently of facial mood or paired with any of the 32 curated moods.
 */

import type { BodyExpressionPresetId, ExpressionConfig } from './types';

export interface BodyExpressionChannels {
  spineBend: number;
  chestPuff: number;
  shoulderShrug: number;
  shoulderTwist: number;
  armCurveNear: number;
  armCurveFar: number;
  armRaiseNear: number;
  armRaiseFar: number;
  headBob: number;
  bodyTilt: number;
  postureSquash: number;
  breathRate: number;
  breathDepth: number;
  shiverIntensity: number;
}

export interface BodyExpressionPresetDef {
  id: BodyExpressionPresetId;
  label: string;
  tagline: string;
  accentHex: string;
  channels: BodyExpressionChannels;
}

export const BODY_EXPRESSION_PRESETS: BodyExpressionPresetDef[] = [
  {
    id: 'relaxed_neutral',
    label: 'Relaxed Neutral',
    tagline: 'Easy upright stance with gentle breathing',
    accentHex: '#7DD4C8',
    channels: {
      spineBend: 0.04,
      chestPuff: 0.06,
      shoulderShrug: 0.0,
      shoulderTwist: 0.0,
      armCurveNear: 0.14,
      armCurveFar: -0.06,
      armRaiseNear: 0.0,
      armRaiseFar: 0.0,
      headBob: 0.0,
      bodyTilt: 0.0,
      postureSquash: 0.0,
      breathRate: 1.0,
      breathDepth: 1.0,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'cheerful_bounce',
    label: 'Cheerful Bounce',
    tagline: 'Perked tall stretch, lifted arms & upbeat tilt',
    accentHex: '#F3B469',
    channels: {
      spineBend: -0.22,
      chestPuff: 0.44,
      shoulderShrug: 0.28,
      shoulderTwist: 0.24,
      armCurveNear: 0.56,
      armCurveFar: 0.44,
      armRaiseNear: 0.58,
      armRaiseFar: 0.42,
      headBob: 0.36,
      bodyTilt: 0.26,
      postureSquash: 0.46,
      breathRate: 1.25,
      breathDepth: 1.15,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'celebrate_cheer',
    label: 'Arms Up Cheer',
    tagline: 'Both arms raised high in pure celebration',
    accentHex: '#F7D27A',
    channels: {
      spineBend: -0.34,
      chestPuff: 0.62,
      shoulderShrug: 0.42,
      shoulderTwist: 0.12,
      armCurveNear: 0.48,
      armCurveFar: 0.48,
      armRaiseNear: 0.94,
      armRaiseFar: 0.9,
      headBob: 0.52,
      bodyTilt: 0.18,
      postureSquash: 0.68,
      breathRate: 1.4,
      breathDepth: 1.25,
      shiverIntensity: 0.1,
    },
  },
  {
    id: 'proud_akimbo',
    label: 'Proud Puff',
    tagline: 'Arched back, puffed chest & jaunty confident sway',
    accentHex: '#D88E63',
    channels: {
      spineBend: -0.46,
      chestPuff: 0.8,
      shoulderShrug: 0.16,
      shoulderTwist: -0.4,
      armCurveNear: -0.62,
      armCurveFar: -0.58,
      armRaiseNear: 0.28,
      armRaiseFar: 0.22,
      headBob: 0.46,
      bodyTilt: -0.34,
      postureSquash: 0.38,
      breathRate: 0.88,
      breathDepth: 1.28,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'curious_lean',
    label: 'Curious Lean',
    tagline: 'Forward lean-in, playful side tilt & craned head',
    accentHex: '#6CC7BB',
    channels: {
      spineBend: 0.46,
      chestPuff: 0.1,
      shoulderShrug: 0.22,
      shoulderTwist: 0.46,
      armCurveNear: 0.54,
      armCurveFar: -0.32,
      armRaiseNear: 0.32,
      armRaiseFar: -0.18,
      headBob: 0.38,
      bodyTilt: 0.48,
      postureSquash: 0.14,
      breathRate: 0.96,
      breathDepth: 1.0,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'shy_hunch',
    label: 'Shy Tuck',
    tagline: 'Hunched shoulders, tucked arms & bashful squished posture',
    accentHex: '#EF848C',
    channels: {
      spineBend: 0.34,
      chestPuff: -0.36,
      shoulderShrug: 0.72,
      shoulderTwist: -0.28,
      armCurveNear: 0.82,
      armCurveFar: 0.78,
      armRaiseNear: -0.36,
      armRaiseFar: -0.32,
      headBob: -0.56,
      bodyTilt: -0.32,
      postureSquash: -0.44,
      breathRate: 1.48,
      breathDepth: 0.86,
      shiverIntensity: 0.26,
    },
  },
  {
    id: 'startled_recoil',
    label: 'Startled Recoil',
    tagline: 'Sudden jolt back, wide flung arms & tense shiver',
    accentHex: '#F29A7C',
    channels: {
      spineBend: -0.58,
      chestPuff: 0.52,
      shoulderShrug: 0.84,
      shoulderTwist: 0.18,
      armCurveNear: -0.78,
      armCurveFar: -0.74,
      armRaiseNear: 0.86,
      armRaiseFar: 0.82,
      headBob: 0.56,
      bodyTilt: -0.28,
      postureSquash: 0.62,
      breathRate: 1.85,
      breathDepth: 1.32,
      shiverIntensity: 0.52,
    },
  },
  {
    id: 'grumpy_stomp',
    label: 'Grumpy Hunker',
    tagline: 'Squished stubborn stance, puffed cheeks & braced arms',
    accentHex: '#D4603A',
    channels: {
      spineBend: -0.18,
      chestPuff: 0.46,
      shoulderShrug: 0.58,
      shoulderTwist: -0.34,
      armCurveNear: 0.84,
      armCurveFar: 0.8,
      armRaiseNear: 0.22,
      armRaiseFar: 0.18,
      headBob: -0.36,
      bodyTilt: -0.24,
      postureSquash: -0.52,
      breathRate: 1.42,
      breathDepth: 1.28,
      shiverIntensity: 0.2,
    },
  },
  {
    id: 'focused_brace',
    label: 'Focused Brace',
    tagline: 'Steady forward crouch, poised arms & locked balance',
    accentHex: '#E07A52',
    channels: {
      spineBend: 0.52,
      chestPuff: 0.34,
      shoulderShrug: 0.28,
      shoulderTwist: 0.24,
      armCurveNear: 0.68,
      armCurveFar: 0.6,
      armRaiseNear: 0.38,
      armRaiseFar: 0.24,
      headBob: -0.24,
      bodyTilt: 0.14,
      postureSquash: -0.26,
      breathRate: 1.12,
      breathDepth: 1.16,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'cozy_slouch',
    label: 'Cozy Slouch',
    tagline: 'Soft relaxed droop with slow comforting sway',
    accentHex: '#84A5A1',
    channels: {
      spineBend: 0.48,
      chestPuff: -0.44,
      shoulderShrug: -0.58,
      shoulderTwist: -0.18,
      armCurveNear: 0.26,
      armCurveFar: 0.22,
      armRaiseNear: -0.28,
      armRaiseFar: -0.24,
      headBob: -0.46,
      bodyTilt: -0.22,
      postureSquash: -0.36,
      breathRate: 0.68,
      breathDepth: 1.55,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'sleepy_droop',
    label: 'Sleepy Melt',
    tagline: 'Deep drowsy slump, heavy arms & slow breathing',
    accentHex: '#9BA8D9',
    channels: {
      spineBend: 0.68,
      chestPuff: -0.68,
      shoulderShrug: -0.82,
      shoulderTwist: -0.22,
      armCurveNear: -0.28,
      armCurveFar: -0.32,
      armRaiseNear: -0.48,
      armRaiseFar: -0.46,
      headBob: -0.68,
      bodyTilt: 0.36,
      postureSquash: -0.58,
      breathRate: 0.54,
      breathDepth: 1.8,
      shiverIntensity: 0.0,
    },
  },
  {
    id: 'dramatic_swoop',
    label: 'Dramatic Swoop',
    tagline: 'Theatrical leaning flourish with one lifted arm',
    accentHex: '#B695E8',
    channels: {
      spineBend: -0.32,
      chestPuff: 0.36,
      shoulderShrug: 0.24,
      shoulderTwist: 0.62,
      armCurveNear: 0.64,
      armCurveFar: -0.58,
      armRaiseNear: 0.78,
      armRaiseFar: -0.22,
      headBob: 0.32,
      bodyTilt: 0.54,
      postureSquash: 0.34,
      breathRate: 1.18,
      breathDepth: 1.2,
      shiverIntensity: 0.0,
    },
  },
];

export const BODY_EXPRESSION_BY_ID: Record<BodyExpressionPresetId, BodyExpressionPresetDef> =
  Object.fromEntries(BODY_EXPRESSION_PRESETS.map((p) => [p.id, p])) as Record<
    BodyExpressionPresetId,
    BodyExpressionPresetDef
  >;

/** Applies a body expression preset onto an existing ExpressionConfig while preserving facial mood */
export function applyBodyExpressionPreset(
  current: ExpressionConfig,
  bodyPresetId: BodyExpressionPresetId
): ExpressionConfig {
  const def = BODY_EXPRESSION_BY_ID[bodyPresetId];
  if (!def) return current;
  return {
    ...current,
    bodyPresetId,
    ...def.channels,
  };
}
