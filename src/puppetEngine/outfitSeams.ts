/**
 * Hearth & Roast — Shared 3-Point Quadratic Bézier Outfit Seam Rig
 *
 * Pure headless TS module (zero React/DOM/Canvas/Pixi dependencies).
 * Provides single-source-of-truth seam splines shared by:
 *   - L07a (Lower Body Garment)
 *   - L07b (Upper Body Garment)
 *   - L08  (Apron Overlay — anchored to masterWaistSeam)
 *   - L09  (Neckwear / Scarf — anchored to collarAnchor)
 *   - L05 / L15 (Far / Near Arms — driven by armholeSocket & sleeveCuff)
 *
 * Perspective polarity rule:
 *   - Back views (NW / NE): curvePolarity = -1 (P1.y offset negative — arches UPWARD)
 *   - Front views (SW / SE): curvePolarity = +1 (P1.y offset positive — arches DOWNWARD)
 */

import type {
  ArmholeSocketAnchor,
  ArmSleeveSeamAnchor,
  BezierArmGeometry,
  CapsuleWardrobeAnchors,
  OutfitSeamAnchors,
  QuadraticSeamSpline,
  SleeveRule,
} from './types';

/** Overlap bleed (px) extending L07a upward above masterWaistSeam underneath L07b when untucked. */
export const LOWER_WAIST_BLEED_PX = 8;

/** Evaluates a point along a 3-point quadratic Bézier seam spline at t in [0, 1]. */
export function evalQuadraticSeamPoint(
  spline: QuadraticSeamSpline,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * spline.p0.x + 2 * u * t * spline.p1.x + t * t * spline.p2.x,
    y: u * u * spline.p0.y + 2 * u * t * spline.p1.y + t * t * spline.p2.y,
  };
}

/** Shifts a 3-point quadratic Bézier spline vertically while preserving its curvature polarity. */
export function offsetSeamSplineY(
  spline: QuadraticSeamSpline,
  dy: number
): QuadraticSeamSpline {
  return {
    p0: { x: spline.p0.x, y: spline.p0.y + dy },
    p1: { x: spline.p1.x, y: spline.p1.y + dy },
    p2: { x: spline.p2.x, y: spline.p2.y + dy },
  };
}

/** Scales the horizontal span of a spline around its midpoint while keeping Y polarity intact. */
export function scaleSeamSplineSpanX(
  spline: QuadraticSeamSpline,
  extraHalfW: number
): QuadraticSeamSpline {
  const cx = (spline.p0.x + spline.p2.x) * 0.5;
  const signLeft = spline.p0.x <= cx ? -1 : 1;
  return {
    p0: { x: spline.p0.x + signLeft * extraHalfW, y: spline.p0.y },
    p1: { x: spline.p1.x, y: spline.p1.y },
    p2: { x: spline.p2.x - signLeft * extraHalfW, y: spline.p2.y },
  };
}

/** Formats a spline as an SVG quadratic Bézier command fragment (`M x0 y0 Q cx cy x2 y2`). */
export function formatSeamSplineSvgD(spline: QuadraticSeamSpline): string {
  const f = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0');
  return `M ${f(spline.p0.x)} ${f(spline.p0.y)} Q ${f(spline.p1.x)} ${f(spline.p1.y)} ${f(spline.p2.x)} ${f(spline.p2.y)}`;
}

/** Formats the continuation (`Q cx cy x2 y2`) of a spline starting from its end or start point. */
export function formatSeamSplineSvgQ(
  spline: QuadraticSeamSpline,
  reverse = false
): string {
  const f = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0');
  const end = reverse ? spline.p0 : spline.p2;
  return `Q ${f(spline.p1.x)} ${f(spline.p1.y)} ${f(end.x)} ${f(end.y)}`;
}

function makeHorizontalSeam(
  centerX: number,
  y: number,
  halfW: number,
  ctrlOffsetX: number,
  ctrlOffsetY: number
): QuadraticSeamSpline {
  return {
    p0: { x: centerX - halfW, y },
    p1: { x: centerX + ctrlOffsetX, y: y + ctrlOffsetY },
    p2: { x: centerX + halfW, y },
  };
}

function sleeveSplitT(rule: SleeveRule): number {
  switch (rule) {
    case 'short':
      return 0.5;
    case 'cuffed':
      return 0.74;
    case 'long':
      return 0.76;
    case 'bare':
    default:
      return 0;
  }
}

function evalArmPointAndTangent(
  curve: BezierArmGeometry,
  t: number
): { x: number; y: number; angle: number } {
  const u = 1 - t;
  const x = u * u * curve.shoulder.x + 2 * u * t * curve.elbow.x + t * t * curve.hand.x;
  const y = u * u * curve.shoulder.y + 2 * u * t * curve.elbow.y + t * t * curve.hand.y;
  const dx = 2 * u * (curve.elbow.x - curve.shoulder.x) + 2 * t * (curve.hand.x - curve.elbow.x);
  const dy = 2 * u * (curve.elbow.y - curve.shoulder.y) + 2 * t * (curve.hand.y - curve.elbow.y);
  return { x, y, angle: Math.atan2(dy, dx) };
}

/** Builds an ArmSleeveSeamAnchor (socket oval + cuff 3-pt Bézier spline) from a solved arm curve. */
export function computeArmSleeveSeamAnchor(
  curve: BezierArmGeometry,
  armDiam: number,
  sleeveRule: SleeveRule,
  curvePolarity: 1 | -1
): ArmSleeveSeamAnchor {
  const socket: ArmholeSocketAnchor = {
    cx: curve.shoulder.x,
    cy: curve.shoulder.y,
    rx: armDiam * 0.56,
    ry: armDiam * 0.86,
    rotation: curve.baseRotation,
  };

  const splitT = sleeveSplitT(sleeveRule);
  const cuffCenter = evalArmPointAndTangent(curve, splitT > 0 ? splitT : 0.76);
  const nx = -Math.sin(cuffCenter.angle);
  const ny = Math.cos(cuffCenter.angle);
  const tx = Math.cos(cuffCenter.angle);
  const ty = Math.sin(cuffCenter.angle);
  const halfW = (sleeveRule === 'short' ? armDiam + 2.4 : armDiam + 1.6) * 0.52;
  const bow = 2.6 * curvePolarity;

  const cuff: QuadraticSeamSpline = {
    p0: { x: cuffCenter.x - nx * halfW, y: cuffCenter.y - ny * halfW },
    p1: { x: cuffCenter.x + tx * bow, y: cuffCenter.y + ty * bow },
    p2: { x: cuffCenter.x + nx * halfW, y: cuffCenter.y + ny * halfW },
  };

  return { socket, cuff, splitT };
}

/**
 * Computes the complete shared 3-point quadratic Bézier outfit seam contract
 * for the active facing direction and body-local capsule anchors.
 */
export function computeOutfitSeamAnchors(params: {
  anchors: CapsuleWardrobeAnchors;
  isFront: boolean;
  farArmCurve?: BezierArmGeometry;
  nearArmCurve?: BezierArmGeometry;
  sleeveRule?: SleeveRule;
}): OutfitSeamAnchors {
  const { anchors, isFront } = params;
  // Back views (NW/NE): negative P1.y offset arches UPWARD.
  // Front views (SW/SE): positive P1.y offset arches DOWNWARD.
  const curvePolarity: 1 | -1 = isFront ? 1 : -1;
  const hScale = anchors.heightScale;

  // Center X removes yaw offset so P0 & P2 sit cleanly on L06's left/right silhouette edges,
  // while P1 shifts slightly toward the 3/4 facing axis for true isometric perspective wrap.
  const collarCx = anchors.neckCollar.x - anchors.torsoYawOffsetX * 0.72;
  const waistCx = anchors.waistLine.x - anchors.torsoYawOffsetX * 0.9;
  const hemCx = anchors.bellyBottom.x;

  const collarArcY = curvePolarity * 7.2 * hScale;
  const waistArcY = curvePolarity * 8.4 * hScale;
  const hemArcY = curvePolarity * 11.2 * hScale;

  const collarAnchor = makeHorizontalSeam(
    collarCx,
    anchors.neckCollar.y,
    anchors.neckCollar.halfW,
    anchors.torsoYawOffsetX * 0.35,
    collarArcY
  );

  const masterWaistSeam = makeHorizontalSeam(
    waistCx,
    anchors.waistLine.y,
    anchors.waistLine.halfW,
    anchors.torsoYawOffsetX * 0.42,
    waistArcY
  );

  // Lower bean hem sits near L06's rounded bottom edge above the detached floating feet gap
  const lowerHemY = anchors.bellyBottom.y - Math.max(4, 10 * hScale);
  const lowerBeanHem = makeHorizontalSeam(
    hemCx,
    lowerHemY,
    anchors.bellyBottom.halfW * 0.9,
    anchors.torsoYawOffsetX * 0.28,
    hemArcY
  );

  const rule: SleeveRule = params.sleeveRule ?? 'bare';
  const defaultCurve: BezierArmGeometry = {
    shoulder: { x: 0, y: anchors.shoulderLine.y },
    elbow: { x: 0, y: anchors.waistLine.y },
    hand: { x: 0, y: anchors.hipLine.y },
    midpoint: { x: 0, y: anchors.waistLine.y },
    tangentAngle: Math.PI * 0.5,
    bendDeg: 0,
    length: 30,
    baseRotation: 0,
  };

  const farArmSleeve = computeArmSleeveSeamAnchor(
    params.farArmCurve ?? defaultCurve,
    anchors.armDiam,
    rule,
    curvePolarity
  );
  const nearArmSleeve = computeArmSleeveSeamAnchor(
    params.nearArmCurve ?? defaultCurve,
    anchors.armDiam,
    rule,
    curvePolarity
  );

  return {
    curvePolarity,
    lowerBleedPx: LOWER_WAIST_BLEED_PX,
    collarAnchor,
    masterWaistSeam,
    lowerBeanHem,
    farArmSleeve,
    nearArmSleeve,
  };
}
