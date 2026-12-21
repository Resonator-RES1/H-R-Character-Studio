/**
 * Hearth & Roast Studio — Body-Shape-Adaptive Geometry & Outline Contract
 *
 * Single-source-of-truth adapter driven by live CapsuleGeometryMetrics, proportions,
 * and expressive posture (spineBend, chestPuff, headBob).
 * Ensures every wardrobe garment, apron, scarf, hair layer, hat, face feature, and outline
 * automatically resizes, tracks spine/head curves, and stays crisp across ANY body archetype.
 */

import { clamp, lerp, type CapsuleGeometryMetrics } from './capsuleEngine';
import type { CapsuleProportionsConfig } from './types';

export type OutlineWeightTier = 'outer' | 'garment' | 'detail' | 'hairline';

export interface BodyBandSample {
  /** Spine-shifted horizontal center at localY */
  cx: number;
  /** Capsule contour half-width at localY (including chestPuff expansion) */
  hw: number;
  /** Left contour X coordinate at localY */
  left: number;
  /** Right contour X coordinate at localY */
  right: number;
}

export interface BodyAdaptationFrame {
  /** Normalized head width scale relative to classic egg-capsule (1.0 at baseline) */
  headScaleX: number;
  /** Normalized height scale relative to classic egg-capsule (1.0 at baseline) */
  headScaleY: number;
  /** Normalized torso width scale relative to classic egg-capsule (1.0 at baseline) */
  torsoScaleX: number;
  /** Normalized torso height scale relative to classic egg-capsule (1.0 at baseline) */
  torsoScaleY: number;
  /** Balanced face feature scale so eyes/mouth/brows stay genuine on toddler, chibi, broad, or tall bodies */
  faceScale: number;
  /** Adaptive inter-ocular spread (half-distance between left and right eyes in face space) */
  eyeSpread: number;
  /** Minimum safe local Y for eyebrows in face space so lifted brows never clip into hairline/bangs */
  browSafeMinY: number;
  /** Head/hair horizontal follow offset in COM local space from spineBend */
  headFollowX: number;
  /** Head/hair vertical follow offset in COM local space from headBob */
  headFollowY: number;
  /** Torso/collar horizontal follow offset in COM local space from spineBend */
  torsoFollowX: number;
  /** Crown apex local Y */
  crownApexY: number;
  /** Forehead hairline anchor local Y */
  foreheadY: number;
  /** Cheek fullness local Y */
  cheekY: number;
  /** Collar / neckline anchor local Y */
  collarBandY: number;
  /** Chest / bib top anchor local Y */
  chestBandY: number;
  /** Natural waist anchor local Y */
  waistBandY: number;
  /** Hip anchor local Y */
  hipBandY: number;
  /** Bottom hem local Y */
  hemY: number;
  /** Exact quadratic spine C-curve horizontal shift at any local Y */
  spineShiftAtY: (localY: number) => number;
  /** Continuous capsule contour half-width at any local Y (matching computeCapsuleContour) */
  halfWidthAtY: (localY: number) => number;
  /** Sample center, half-width, and left/right edges at any local Y */
  bandAt: (localY: number) => BodyBandSample;
  /** Proportional, crisp outline stroke width for each visual hierarchy tier */
  outlineWidth: (baseInkW: number, tier: OutlineWeightTier) => number;
}

const BASE_BODY_HEIGHT = 124;
const BASE_CHEEK_HALF_W = 33.0;
const BASE_BELLY_HALF_W = 39.2;

export function computeBodyAdaptationFrame(
  m: CapsuleGeometryMetrics,
  proportions: CapsuleProportionsConfig,
  spineBend = 0,
  chestPuff = 0,
  headBob = 0
): BodyAdaptationFrame {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = Math.max(1, m.bodyHeight);

  const cheekY = topY + h * 0.285;
  const foreheadY = topY + h * 0.145;
  const collarBandY = m.neckLocalY;
  const chestBandY = m.chestLocalY;
  const waistBandY = topY + h * 0.67;
  const bellyY = topY + h * 0.74;
  const hipBandY = botY - h * 0.095;

  const rTop = m.topHalfW;
  const rCheek = m.cheekHalfW * (1 + chestPuff * 0.018);
  const rNeck = m.neckHalfW * (1 + chestPuff * 0.024);
  const rBelly = m.baseHalfW * (1 + chestPuff * 0.04);
  const rHip = m.baseHalfW * 0.86;

  // Exact match to computeCapsuleContour() quadratic spine bend
  const spineShiftAtY = (localY: number): number => {
    const u = clamp((botY - localY) / h, 0, 1);
    return spineBend * 13.5 * u * u;
  };

  // Smooth continuous egg-capsule contour width sampler across all Y landmarks
  const halfWidthAtY = (localY: number): number => {
    const y = clamp(localY, topY, botY);
    if (y <= topY + h * 0.12) {
      // Smooth rounded egg crown dome cap
      const t = clamp((y - topY) / (h * 0.12), 0, 1);
      const domeArc = Math.sqrt(Math.max(0.08, 1 - (1 - t) * (1 - t)));
      return rTop * domeArc;
    }
    if (y <= cheekY) {
      const t = clamp((y - (topY + h * 0.12)) / Math.max(1, cheekY - (topY + h * 0.12)), 0, 1);
      const s = t * t * (3 - 2 * t);
      return lerp(rTop, rCheek, s);
    }
    if (y <= collarBandY) {
      const t = clamp((y - cheekY) / Math.max(1, collarBandY - cheekY), 0, 1);
      const s = t * t * (3 - 2 * t);
      return lerp(rCheek, rNeck, s);
    }
    if (y <= bellyY) {
      const t = clamp((y - collarBandY) / Math.max(1, bellyY - collarBandY), 0, 1);
      const s = t * t * (3 - 2 * t);
      return lerp(rNeck, rBelly, s);
    }
    if (y <= hipBandY) {
      const t = clamp((y - bellyY) / Math.max(1, hipBandY - bellyY), 0, 1);
      const s = t * t * (3 - 2 * t);
      return lerp(rBelly, rHip, s);
    }
    const t = clamp((y - hipBandY) / Math.max(1, botY - hipBandY), 0, 1);
    return rHip * Math.sqrt(Math.max(0.12, 1 - t * t * 0.85));
  };

  const bandAt = (localY: number): BodyBandSample => {
    const cx = spineShiftAtY(localY);
    const hw = halfWidthAtY(localY);
    return {
      cx,
      hw,
      left: cx - hw,
      right: cx + hw,
    };
  };

  const headScaleX = clamp(m.cheekHalfW / BASE_CHEEK_HALF_W, 0.72, 1.38);
  const headScaleY = clamp(h / BASE_BODY_HEIGHT, 0.76, 1.28);
  const torsoScaleX = clamp(m.baseHalfW / BASE_BELLY_HALF_W, 0.76, 1.35);
  const torsoScaleY = headScaleY;

  // Balanced face scale: adapts smoothly when switching between chibi, toddler, broad, and slim archetypes
  const headWeight = clamp(0.65 * headScaleX + 0.35 * proportions.headScale, 0.78, 1.28);
  const faceScale = clamp(headWeight * 0.62 + headScaleY * 0.38, 0.8, 1.22);

  // Inter-ocular spread keeps classic 12.6px at default cheekHalfW=33.0, scales harmoniously on wider/slimmer heads
  const eyeSpread = clamp(m.cheekHalfW * 0.382, 9.8, 15.8);

  // Maximum safe upward brow height in face-local coordinates before touching bangs/forehead band
  const foreheadClearance = Math.max(10.0, (m.faceLocalY - foreheadY) / Math.max(0.78, faceScale));
  const browSafeMinY = -Math.min(11.2, Math.max(8.6, foreheadClearance * 0.64));

  const headFollowX = spineShiftAtY(m.faceLocalY);
  const headFollowY = -headBob * 5.2;
  const torsoFollowX = spineShiftAtY(chestBandY);

  const scaleInkFactor = clamp(0.84 + 0.16 * (torsoScaleX * 0.5 + torsoScaleY * 0.5), 0.86, 1.16);
  const outlineWidth = (baseInkW: number, tier: OutlineWeightTier): number => {
    const base = Math.max(1.2, baseInkW);
    switch (tier) {
      case 'outer':
        return base * scaleInkFactor;
      case 'garment':
        return Math.max(1.45, base * 0.88 * scaleInkFactor);
      case 'detail':
        return Math.max(1.05, base * 0.62 * scaleInkFactor);
      case 'hairline':
        return Math.max(0.85, base * 0.44 * scaleInkFactor);
    }
  };

  return {
    headScaleX,
    headScaleY,
    torsoScaleX,
    torsoScaleY,
    faceScale,
    eyeSpread,
    browSafeMinY,
    headFollowX,
    headFollowY,
    torsoFollowX,
    crownApexY: topY,
    foreheadY,
    cheekY,
    collarBandY,
    chestBandY,
    waistBandY,
    hipBandY,
    hemY: botY,
    spineShiftAtY,
    halfWidthAtY,
    bandAt,
    outlineWidth,
  };
}
