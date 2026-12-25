/**
 * Hearth & Roast — Style 4: Felted Wool Capsule Rig Deterministic Engine
 *
 * Pure, framework-agnostic, deterministic kinematics & depth solver.
 * Zero Math.random(), zero DOM/React dependencies — ready for drop-in use
 * inside Hearth & Roast's main PixiJS puppetLayer.
 */

import {
  BACK_AUTO_DEPTH_ORDER,
  DIRECTION_META,
  FRONT_AUTO_DEPTH_ORDER,
  LAYER_MANIFEST,
  resolveSleeveRule,
} from './constants';
import { DEFAULT_EXPRESSION, evaluateExpressionFrame } from './expressionEngine';
import { computeOutfitSeamAnchors, LOWER_WAIST_BLEED_PX } from './outfitSeams';
import type {
  AnimPresetId,
  BezierArmGeometry,
  BodyAnchorPoint,
  BottomStyleId,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsulePhysicsConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleSpringChannel,
  CapsuleSpringRigState,
  CapsuleWardrobeAnchors,
  CapsuleWardrobeConfig,
  Direction4,
  GarmentStyleId,
  LayerTransform2D,
  NodeTransform2D,
  SolvedCapsuleDepthResult,
  StopMotionPose,
  WardrobeLayerFitContext,
} from './types';

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic L01–L16 Auto-Depth or Manual Order solver for NE / NW / SE / SW (with L07a/L07b split).
 * - Rear views (NE/NW) automatically cull L11 (Face & Eyewear) and L12 (Front Fringe).
 * - Equipping Headwear (L14) automatically suppresses L13 (Hair Extension) while keeping L10 & L12 visible.
 * - Tuck state swaps Lower Body (L07a) and Upper Body (L07b):
 *     untucked (default): L07a below L07b (L07b overlaps L07a's top bleed)
 *     tucked:             L07b below L07a (L07a overlaps L07b with visible waistband stroke)
 */
export function solveCapsuleDepthOrder(
  dir: Direction4,
  userLayerOrder?: CapsuleLayerId[],
  useManualOrderOverride = false,
  options?: { hatEquipped?: boolean; tucked?: boolean }
): SolvedCapsuleDepthResult {
  const isFront = DIRECTION_META[dir].orientation === 'FRONT_34';
  const tucked = Boolean(options?.tucked);
  const culled = new Set<CapsuleLayerId>();
  if (!isFront) {
    culled.add('L11');
    culled.add('L12');
  }
  if (options?.hatEquipped) {
    culled.add('L13');
  }

  const swapL07Order = (list: CapsuleLayerId[]): CapsuleLayerId[] => {
    const idxA = list.indexOf('L07a');
    const idxB = list.indexOf('L07b');
    if (idxA === -1 || idxB === -1) return list;
    const out = [...list];
    const shouldABeBelow = !tucked;
    if ((shouldABeBelow && idxA > idxB) || (!shouldABeBelow && idxA < idxB)) {
      out[idxA] = 'L07b';
      out[idxB] = 'L07a';
    }
    return out;
  };

  let ordered: CapsuleLayerId[];
  if (useManualOrderOverride && userLayerOrder && userLayerOrder.length > 0) {
    // Gracefully migrate any legacy 'L07' token saved in old payloads
    const expanded: CapsuleLayerId[] = [];
    for (const rawId of userLayerOrder as string[]) {
      if (rawId === 'L07') {
        expanded.push(tucked ? 'L07b' : 'L07a', tucked ? 'L07a' : 'L07b');
      } else {
        expanded.push(rawId as CapsuleLayerId);
      }
    }
    if (expanded.length === LAYER_MANIFEST.length) {
      ordered = expanded.filter((id) => !culled.has(id));
    } else {
      const base = swapL07Order(isFront ? FRONT_AUTO_DEPTH_ORDER : BACK_AUTO_DEPTH_ORDER);
      ordered = base.filter((id) => !culled.has(id));
    }
  } else {
    const base = swapL07Order(isFront ? FRONT_AUTO_DEPTH_ORDER : BACK_AUTO_DEPTH_ORDER);
    ordered = base.filter((id) => !culled.has(id));
  }

  const rankMap = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, null])
  ) as Record<CapsuleLayerId, number | null>;

  ordered.forEach((id, idx) => {
    rankMap[id] = idx + 1;
  });

  return { ordered, culled, rankMap };
}

/**
 * Computes a single continuous quadratic Bézier arm curve (Shoulder S → Elbow C → Hand H)
 * and exposes the exact t = 0.5 midpoint & tangent angle for Torso Garment short-sleeve breaks.
 */
export function computeBezierArmGeometry(
  sx: number,
  sy: number,
  baseRotation: number,
  armLength: number,
  bendDeg: number,
  bendSign: 1 | -1
): BezierArmGeometry {
  const clampedBend = clamp(bendDeg, -95, 95);
  const absBendRad = Math.abs(clampedBend) * DEG_TO_RAD;
  // Slightly contract chord distance on sharper bends so total arc length remains constant
  const chordLen = armLength * (1 - clamp(absBendRad * 0.16, 0, 0.28));
  const dirX = -Math.sin(baseRotation);
  const dirY = Math.cos(baseRotation);
  // Perpendicular outward/forward normal
  const perpX = Math.cos(baseRotation);
  const perpY = Math.sin(baseRotation);

  const hx = sx + dirX * chordLen;
  const hy = sy + dirY * chordLen;

  // Control point sits at half-chord pushed laterally along elbow bend normal
  const bendMag = Math.sin(Math.abs(clampedBend) * 0.5 * DEG_TO_RAD) * armLength * 0.78;
  const signedMag = bendMag * (clampedBend >= 0 ? bendSign : -bendSign);
  const cx = sx + dirX * chordLen * 0.5 + perpX * signedMag;
  const cy = sy + dirY * chordLen * 0.5 + perpY * signedMag;

  // Exact quadratic Bézier midpoint at t = 0.5
  const mx = 0.25 * sx + 0.5 * cx + 0.25 * hx;
  const my = 0.25 * sy + 0.5 * cy + 0.25 * hy;

  // Exact derivative at t = 0.5 is (H - S)
  const tangentAngle = Math.atan2(hy - sy, hx - sx);

  return {
    shoulder: { x: sx, y: sy },
    elbow: { x: cx, y: cy },
    hand: { x: hx, y: hy },
    midpoint: { x: mx, y: my },
    tangentAngle,
    bendDeg: clampedBend,
    length: chordLen,
    baseRotation,
  };
}

export interface CapsuleGeometryMetrics {
  /** Total height of the capsule bean body above its bottom curve */
  bodyHeight: number;
  /** Local Y of crown apex relative to Body COM */
  crownLocalY: number;
  /** Local Y of bottom belly relative to Body COM */
  bottomLocalY: number;
  /** Local Y of face center relative to Body COM */
  faceLocalY: number;
  /** Local Y of chest crossbar relative to Body COM */
  chestLocalY: number;
  /** Half-width at upper dome */
  topHalfW: number;
  /** Half-width at plush cheeks */
  cheekHalfW: number;
  /** Half-width at mid torso */
  midHalfW: number;
  /** Half-width at lower base */
  baseHalfW: number;
  /** Shoulder crossbar half-span */
  shoulderHalfW: number;
  /** Nub arm length */
  armLength: number;
  /** Body COM resting Y above floor datum (negative = up) */
  restComY: number;
}

/** Shared parametric geometry metrics for seamless 1.25H–1.35H teardrop capsule */
export function computeCapsuleMetrics(p: CapsuleProportionsConfig): CapsuleGeometryMetrics {
  const heightNorm = p.capsuleHeight / 1.3;
  const bodyHeight = 114 * heightNorm;
  const crownLocalY = -bodyHeight * 0.54;
  const bottomLocalY = bodyHeight * 0.46;
  const faceLocalY = crownLocalY + bodyHeight * 0.34 + p.neckSink * 1.1;
  const chestLocalY = crownLocalY + bodyHeight * 0.56 + p.neckSink * 0.55;

  const headFactor = 0.62 + 0.38 * p.headScale;
  const topHalfW = 34 * p.capsuleWidth * headFactor;
  const cheekHalfW = (38.5 + p.cheekPlushness * 4.8) * p.capsuleWidth * (0.72 + 0.28 * p.headScale);
  const midHalfW = (41.5 + p.neckSink * 0.65) * p.capsuleWidth;
  const baseHalfW = 44.5 * p.capsuleWidth;
  const shoulderHalfW = midHalfW * 0.9;
  const armLength = 34 * p.nubArmLength;
  const footClearance = 10 * p.stubFeetScale;
  const restComY = -(footClearance + bottomLocalY);

  return {
    bodyHeight,
    crownLocalY,
    bottomLocalY,
    faceLocalY,
    chestLocalY,
    topHalfW,
    cheekHalfW,
    midHalfW,
    baseHalfW,
    shoulderHalfW,
    armLength,
    restComY,
  };
}

/** Exact half-width contour of the seamless mochi-bean capsule at local Y */
export function sampleCapsuleHalfWidth(m: CapsuleGeometryMetrics, y: number): number {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = Math.max(1, botY - topY);
  const t = clamp((y - topY) / h, 0, 1);

  if (t < 0.36) {
    const u = t / 0.36;
    const dome = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
    const blended = dome * 0.72 + Math.pow(u, 0.55) * 0.28;
    return m.cheekHalfW * blended;
  }
  if (t < 0.64) {
    const u = (t - 0.36) / 0.28;
    const s = u * u * (3 - 2 * u);
    return m.cheekHalfW + (m.midHalfW - m.cheekHalfW) * s;
  }
  if (t < 0.88) {
    const u = (t - 0.64) / 0.24;
    const s = u * u * (3 - 2 * u);
    return m.midHalfW + (m.baseHalfW * 0.99 - m.midHalfW) * s;
  }
  const u = (t - 0.88) / 0.12;
  return m.baseHalfW * 0.99 * Math.sqrt(Math.max(0, 1 - u * u * 0.92));
}

/** Single-source-of-truth radial worn-volume flares for each L07 Torso Garment */
export function getGarmentLayerFlares(style: GarmentStyleId): { top: number; bot: number } {
  switch (style) {
    case 'chore_jacket':
      return { top: 4.2, bot: 4.8 };
    case 'open_cardigan':
      return { top: 3.8, bot: 4.4 };
    case 'knit_sweater':
      return { top: 3.4, bot: 5.2 };
    case 'cafe_shirt':
      return { top: 3.0, bot: 4.0 };
    case 'none':
    default:
      return { top: 0, bot: 0 };
  }
}

/** Single-source-of-truth radial flares & hem length ratio for each lower-body piece */
export function getBottomLayerSpec(style: BottomStyleId): {
  topFlare: number;
  botFlare: number;
  /** Offset from bellyBottom as fraction of bodyHeight (negative = above feet, positive = drapes slightly over foot top) */
  hemOffsetFrac: number;
  isSkirt: boolean;
} {
  switch (style) {
    case 'straight_chinos':
      return { topFlare: 2.2, botFlare: 1.8, hemOffsetFrac: 0.048, isSkirt: false };
    case 'rolled_denim':
      return { topFlare: 2.6, botFlare: 2.4, hemOffsetFrac: 0.052, isSkirt: false };
    case 'pleated_skirt':
      return { topFlare: 2.6, botFlare: 7.4, hemOffsetFrac: 0.042, isSkirt: true };
    case 'aline_mini_skirt':
      return { topFlare: 2.4, botFlare: 5.8, hemOffsetFrac: 0.014, isSkirt: true };
    case 'cuffed_shorts':
      return { topFlare: 2.4, botFlare: 3.0, hemOffsetFrac: -0.008, isSkirt: false };
    case 'wide_culottes':
      return { topFlare: 2.8, botFlare: 6.2, hemOffsetFrac: 0.032, isSkirt: false };
    case 'cozy_joggers':
      return { topFlare: 2.8, botFlare: 1.6, hemOffsetFrac: 0.05, isSkirt: false };
    case 'corduroy_trousers':
      return { topFlare: 2.5, botFlare: 2.2, hemOffsetFrac: 0.05, isSkirt: false };
    case 'overalls_skirt':
      return { topFlare: 2.8, botFlare: 7.8, hemOffsetFrac: 0.038, isSkirt: true };
    case 'none':
    default:
      return { topFlare: 0, botFlare: 0, hemOffsetFrac: 0, isSkirt: false };
  }
}

/**
 * Canonical body-local anchor points (origin = Body COM 0,0) derived purely from capsule geometry.
 * Ensures every wardrobe piece shares centered, archetype-aware fit points with strict Y ordering:
 * crownTop < hatRim < browLine < faceCenter < napeLine < neckCollar < shoulderLine < chestCenter
 * < waistLine < hipLine < garmentHem <= apronHem <= bellyBottom
 */
export function computeCapsuleAnchors(
  m: CapsuleGeometryMetrics,
  p: CapsuleProportionsConfig,
  spineBend = 0,
  chestPuff = 0,
  isFront = true
): CapsuleWardrobeAnchors {
  const h = Math.max(1, m.bodyHeight);
  const heightScale = p.capsuleHeight / 1.3;
  const widthScale = p.capsuleWidth;
  const headScale = p.headScale;
  const dirSign = isFront ? 1 : -1;

  const spineAt = (y: number) => {
    const u = clamp((m.bottomLocalY - y) / h, 0, 1);
    return spineBend * 13.5 * u * u;
  };
  const puffFactorAt = (y: number) => {
    const u = clamp((m.bottomLocalY - y) / h, 0, 1);
    return 1 + chestPuff * 0.055 * Math.sin(u * Math.PI);
  };
  const makeAnchor = (y: number, yawBias = 0): BodyAnchorPoint => ({
    x: spineAt(y) + yawBias,
    y,
    halfW: sampleCapsuleHalfWidth(m, y) * puffFactorAt(y),
  });

  const crownTopY = m.crownLocalY;
  const hatRimY = crownTopY + h * 0.145;
  const browLineY = m.faceLocalY - h * 0.098;
  const faceCenterY = m.faceLocalY;
  const napeLineY = Math.min(m.chestLocalY - h * 0.135, faceCenterY + h * 0.175);
  const neckCollarY = m.chestLocalY - h * 0.105;
  const shoulderLineY = m.chestLocalY - h * 0.055;
  const chestCenterY = m.chestLocalY + h * 0.025;
  const waistLineY = m.chestLocalY + h * 0.11;
  const hipLineY = m.bottomLocalY - h * 0.19;
  const garmentHemY = m.bottomLocalY - h * 0.082;
  const apronHemY = m.bottomLocalY - h * 0.054;
  const bellyBottomY = m.bottomLocalY;

  const faceHalfW = sampleCapsuleHalfWidth(m, faceCenterY) * puffFactorAt(faceCenterY);
  const torsoRefHalfW = sampleCapsuleHalfWidth(m, chestCenterY) * puffFactorAt(chestCenterY);
  const faceYawOffsetX = dirSign * faceHalfW * (isFront ? 0.185 : 0.135);
  const torsoYawOffsetX = dirSign * torsoRefHalfW * (isFront ? 0.19 : 0.145);

  const armDiam = 15.0 * clamp(Math.pow(widthScale, 0.35), 0.9, 1.12);

  return {
    crownTop: {
      x: spineAt(crownTopY),
      y: crownTopY,
      halfW: m.topHalfW,
    },
    hatRim: makeAnchor(hatRimY, 0),
    browLine: makeAnchor(browLineY, faceYawOffsetX * 0.8),
    faceCenter: makeAnchor(faceCenterY, faceYawOffsetX),
    napeLine: makeAnchor(napeLineY, 0),
    neckCollar: makeAnchor(neckCollarY, torsoYawOffsetX * 0.72),
    shoulderLine: makeAnchor(shoulderLineY, torsoYawOffsetX * 0.35),
    chestCenter: makeAnchor(chestCenterY, torsoYawOffsetX),
    waistLine: makeAnchor(waistLineY, torsoYawOffsetX * 0.9),
    hipLine: makeAnchor(hipLineY, torsoYawOffsetX * 0.75),
    garmentHem: makeAnchor(garmentHemY, torsoYawOffsetX * 0.65),
    apronHem: makeAnchor(apronHemY, torsoYawOffsetX * 0.7),
    bellyBottom: {
      x: 0,
      y: bellyBottomY,
      halfW: m.baseHalfW,
    },
    widthScale,
    heightScale,
    headScale,
    headWidth: faceHalfW * 2,
    headHeight: Math.max(12, napeLineY - crownTopY),
    faceYawOffsetX,
    torsoYawOffsetX,
    armDiam,
  };
}

/**
 * Computes layer-aware radial clearances so every over-garment physically wraps outside
 * whatever is worn beneath it (Apron > Garment, Scarf/Satchel > Apron + Garment, Hat > Hair).
 */
export function computeWardrobeLayerFit(
  m: CapsuleGeometryMetrics,
  p: CapsuleProportionsConfig,
  wardrobe: CapsuleWardrobeConfig,
  spineBend = 0,
  chestPuff = 0,
  isFront = true
): WardrobeLayerFitContext {
  const anchors = computeCapsuleAnchors(m, p, spineBend, chestPuff, isFront);
  const bottomStyle: BottomStyleId = wardrobe.bottomStyle ?? 'none';
  const hasGarment = wardrobe.garmentStyle !== 'none';
  const hasBottom = bottomStyle !== 'none';
  const hasAnyApron = wardrobe.apronStyle !== 'none';
  const hasBibApron =
    wardrobe.apronStyle === 'full_bib_apron' || wardrobe.apronStyle === 'pinafore_cross_back';
  const hasScarf = wardrobe.scarfOrBagStyle !== 'none';
  const hasBackHair = wardrobe.hairBackStyle !== 'none';
  const hasHat = wardrobe.hatStyle !== 'none';
  const hasHairUnderHat =
    hasBackHair ||
    Boolean(wardrobe.hairCrownStyle && wardrobe.hairCrownStyle !== 'none') ||
    wardrobe.hairFrontStyle !== 'none';

  const bSpec = getBottomLayerSpec(bottomStyle);
  const tucked = Boolean(wardrobe.tucked);
  // Untucked L07a bleeds 8px above masterWaistSeam underneath L07b so bobbing never exposes bare skin
  const bottomTopY = tucked
    ? anchors.waistLine.y
    : anchors.waistLine.y - LOWER_WAIST_BLEED_PX;
  const bottomHemY = anchors.bellyBottom.y - Math.max(4, 10 * anchors.heightScale);
  const bottomFlareTop = bSpec.topFlare;
  const bottomFlareBot = bSpec.botFlare;

  // When a lower-body piece is worn, top garment hem anchors cleanly to masterWaistSeam
  const topHemY = hasBottom
    ? anchors.waistLine.y
    : anchors.garmentHem.y;

  const seamAnchors = computeOutfitSeamAnchors({
    anchors,
    isFront,
    sleeveRule: resolveSleeveRule(wardrobe.garmentStyle),
  });

  const gFlares = getGarmentLayerFlares(wardrobe.garmentStyle);
  const spanG = Math.max(1, topHemY - anchors.neckCollar.y);
  const lerpFlareAt = (y: number) => {
    const u = clamp((y - anchors.neckCollar.y) / spanG, 0, 1);
    return gFlares.top + (gFlares.bot - gFlares.top) * u;
  };

  const garmentFlareTop = gFlares.top;
  const garmentWaistFlare = hasGarment ? lerpFlareAt(anchors.waistLine.y) : 0;
  const garmentHipFlare = hasGarment ? lerpFlareAt(anchors.hipLine.y) : 0;
  const garmentFlareBot = gFlares.bot;

  // Apron strictly wraps OUTSIDE the active garment AND active lower-body volume
  const innerWaistFlare = Math.max(hasGarment ? garmentWaistFlare : 0, hasBottom ? bottomFlareTop : 0);
  const innerBotFlare = Math.max(
    hasGarment && !hasBottom ? garmentFlareBot : 0,
    hasBottom ? bottomFlareBot * (bSpec.isSkirt ? 0.85 : 1.0) : 0
  );
  const apronSkirtTopFlare = hasGarment || hasBottom ? innerWaistFlare + 2.8 : 3.4;
  const apronSkirtBotFlare = hasGarment || hasBottom ? innerBotFlare + 3.0 : 4.8;
  const apronBibHalfW = clamp(
    (anchors.chestCenter.halfW + (hasGarment ? garmentWaistFlare : 0)) * 0.56,
    14,
    30
  );

  // Scarf/collar strictly clears garment top flare + apron bib/straps
  const scarfClearance = garmentFlareTop + (hasBibApron ? 2.6 : 0) + 4.4;
  const neckWrapHalfW = anchors.neckCollar.halfW + scarfClearance;

  // Crossbody satchel strap/pouch clears garment + bottom + apron skirt cleanly
  const hipWrapHalfW =
    anchors.hipLine.halfW +
    Math.max(garmentHipFlare, hasBottom ? (bottomFlareTop + bottomFlareBot) * 0.5 : 0) +
    (hasAnyApron ? 3.2 : 0) +
    2.2;

  // Hat rim expands gracefully over underlying hair crown/back hair/fringe
  const hatBaseHalfW = Math.max(anchors.hatRim.halfW, anchors.crownTop.halfW * 1.04);
  const hatRimHalfW = hatBaseHalfW + (hasHairUnderHat ? 5.6 : 2.8) + 2.2;

  return {
    anchors,
    garmentStyle: wardrobe.garmentStyle,
    bottomStyle,
    apronStyle: wardrobe.apronStyle,
    scarfOrBagStyle: wardrobe.scarfOrBagStyle,
    hasGarment,
    hasBottom,
    hasAnyApron,
    hasBibApron,
    hasScarf,
    hasHairUnderHat,
    hasBackHair,
    hasHat,
    garmentFlareTop,
    garmentWaistFlare,
    garmentHipFlare,
    garmentFlareBot,
    topHemY,
    bottomTopY,
    bottomHemY,
    bottomFlareTop,
    bottomFlareBot,
    apronSkirtTopFlare,
    apronSkirtBotFlare,
    apronBibHalfW,
    neckWrapHalfW,
    hipWrapHalfW,
    hatRimHalfW,
    tucked,
    seamAnchors,
    isFront,
    spineBend,
  };
}

/** Builds a clean seamless SVG path string (centered around Body COM = 0,0) with organic spine C-curve & chest puff */
export function buildCapsuleSvgPath(
  m: CapsuleGeometryMetrics,
  spineBend = 0,
  chestPuff = 0
): string {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = m.bodyHeight;
  const cheekY = topY + h * 0.36;
  const midY = topY + h * 0.64;
  const rTop = m.topHalfW;
  const rCheek = m.cheekHalfW * (1 + chestPuff * 0.045);
  const rMid = m.midHalfW * (1 + chestPuff * 0.075);
  const rBase = m.baseHalfW;

  // Quadratic spine curve horizontal shift: 0 at grounded belly, max at crown apex
  const shiftAt = (y: number) => {
    const u = clamp((botY - y) / Math.max(1, h), 0, 1);
    return spineBend * 13.5 * u * u;
  };
  const sTop = shiftAt(topY);
  const sUpper = shiftAt(topY + h * 0.13);
  const sCheek = shiftAt(cheekY);
  const sMid = shiftAt(topY + h * 0.5);
  const sLow = shiftAt(midY + h * 0.14);
  const sBase = shiftAt(botY - h * 0.12);

  const f = (n: number) => n.toFixed(2);
  return [
    `M ${f(sTop)} ${f(topY)}`,
    // Right upper crown to plush cheek
    `C ${f(sTop + rTop * 0.68)} ${f(topY)} ${f(sUpper + rCheek * 0.96)} ${f(topY + h * 0.13)} ${f(sCheek + rCheek)} ${f(cheekY)}`,
    // Right cheek seamlessly down into plump lower belly (with subtle ribcage puff)
    `C ${f(sMid + Math.max(rCheek, rMid) * 1.03)} ${f(topY + h * 0.50)} ${f(sLow + rBase * 1.04)} ${f(midY + h * 0.14)} ${f(sBase + rBase * 0.92)} ${f(botY - h * 0.12)}`,
    // Rounded wool base across bottom center
    `C ${f(rBase * 0.78)} ${f(botY + 1.5)} ${f(rBase * 0.36)} ${f(botY + 3.2)} 0 ${f(botY + 3.2)}`,
    `C ${f(-rBase * 0.36)} ${f(botY + 3.2)} ${f(-rBase * 0.78)} ${f(botY + 1.5)} ${f(sBase - rBase * 0.92)} ${f(botY - h * 0.12)}`,
    // Left lower belly seamlessly up to left cheek
    `C ${f(sLow - rBase * 1.04)} ${f(midY + h * 0.14)} ${f(sMid - Math.max(rCheek, rMid) * 1.03)} ${f(topY + h * 0.50)} ${f(sCheek - rCheek)} ${f(cheekY)}`,
    // Left cheek smoothly back to crown apex
    `C ${f(sUpper - rCheek * 0.96)} ${f(topY + h * 0.13)} ${f(sTop - rTop * 0.68)} ${f(topY)} ${f(sTop)} ${f(topY)}`,
    'Z',
  ].join(' ');
}

/** Create deterministic initial spring state for live studio playback */
export function createCapsuleSprings(): CapsuleSpringRigState {
  return {
    hairLag: { value: 0, velocity: 0 },
    apronLag: { value: 0, velocity: 0 },
    crownLag: { value: 0, velocity: 0 },
    hopTurn: { value: 0, velocity: 0 },
    initialized: true,
  };
}

function stepChannel(
  ch: CapsuleSpringChannel,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  maxAbs: number
): void {
  const safeDt = clamp(dt, 0.0005, 0.033);
  const substeps = 2;
  const h = safeDt / substeps;
  for (let i = 0; i < substeps; i++) {
    const accel = (target - ch.value) * stiffness - ch.velocity * damping;
    ch.velocity += accel * h;
    ch.value += ch.velocity * h;
  }
  ch.value = clamp(ch.value, -maxAbs, maxAbs);
  ch.velocity = clamp(ch.velocity, -maxAbs * 14, maxAbs * 14);
}

/** Frame-rate independent spring integrator for secondary motion & Hop-to-Face turns */
export function stepCapsuleSprings(
  springs: CapsuleSpringRigState,
  targets: {
    hairTarget: number;
    apronTarget: number;
    crownTarget: number;
  },
  physics: CapsulePhysicsConfig,
  dt: number
): void {
  stepChannel(
    springs.hairLag,
    targets.hairTarget,
    physics.springStiffness,
    physics.springDamping,
    dt,
    0.55
  );
  stepChannel(
    springs.apronLag,
    targets.apronTarget,
    physics.springStiffness * 0.85,
    physics.springDamping * 0.92,
    dt,
    0.55
  );
  stepChannel(
    springs.crownLag,
    targets.crownTarget,
    physics.springStiffness * 1.15,
    physics.springDamping * 0.88,
    dt,
    18
  );
  stepChannel(
    springs.hopTurn,
    0,
    180,
    14.5,
    dt,
    1.6
  );
}

/** Fires an energetic spring impulse (for Test Bounce, preset swaps, and Hop-to-Face turns) */
export function applyCapsuleSpringImpulse(
  springs: CapsuleSpringRigState,
  strength = 1.0,
  includeHopTurn = false
): void {
  springs.hairLag.velocity += 3.8 * strength;
  springs.apronLag.velocity -= 3.2 * strength;
  springs.crownLag.velocity -= 55 * strength;
  if (includeHopTurn) {
    springs.hopTurn.value = Math.max(springs.hopTurn.value, 0.12);
    springs.hopTurn.velocity = 11.5 * strength;
  }
}

export function areCapsuleSpringsSettled(springs: CapsuleSpringRigState): boolean {
  const eps = 0.0012;
  return (
    Math.abs(springs.hairLag.value) < eps &&
    Math.abs(springs.hairLag.velocity) < eps &&
    Math.abs(springs.apronLag.value) < eps &&
    Math.abs(springs.apronLag.velocity) < eps &&
    Math.abs(springs.crownLag.value) < 0.05 &&
    Math.abs(springs.crownLag.velocity) < 0.05 &&
    Math.abs(springs.hopTurn.value) < eps &&
    Math.abs(springs.hopTurn.velocity) < eps
  );
}

export interface ProceduralMotionSample {
  hopY: number;
  seatDropY: number;
  squashX: number;
  squashY: number;
  waddleRollDeg: number;
  bodyPitchDeg: number;
  farFootBobY: number;
  nearFootBobY: number;
  farFootStrideX: number;
  nearFootStrideX: number;
  farFootPitchRad: number;
  nearFootPitchRad: number;
  footForwardTuckX: number;
  nearArmDeg: number;
  farArmDeg: number;
  /** Soft-bend elbow curvature angle in degrees (5–10° relaxed Idle/Walk, 45–90° Carry/Pour/Wave) */
  nearElbowBendDeg: number;
  farElbowBendDeg: number;
  headTiltDeg: number;
  lookOffsetX: number;
  lookOffsetY: number;
  isSitting: boolean;
  hairDriverRad: number;
  apronDriverRad: number;
  crownDriverY: number;
}

/** Pure deterministic procedural pose sampler across all 7 main-game simulation states */
export function sampleProceduralMotion(
  animState: AnimPresetId,
  phase: number,
  physics: CapsulePhysicsConfig
): ProceduralMotionSample {
  const wScale = physics.waddleTilt;
  const hScale = physics.hopBounce;

  switch (animState) {
    case 'Walk Waddle': {
      // Brisk, grounded cozy walk: steady torso while arms & clearly lifting/striding feet carry the motion
      const w = phase * Math.PI * 2.4;
      const farStride = Math.sin(w);
      const nearStride = Math.sin(w + Math.PI);
      const farSwing = Math.max(0, Math.cos(w));
      const nearSwing = Math.max(0, Math.cos(w + Math.PI));
      const stepWave = Math.abs(Math.sin(w));

      const hopY = stepWave * 4.0 * hScale;
      const stretch = (stepWave - 0.45) * 0.03 * hScale;
      const waddleRollDeg = farStride * 3.4 * wScale;

      return {
        hopY,
        seatDropY: 0,
        squashX: 1 - stretch * 0.72,
        squashY: 1 + stretch,
        waddleRollDeg,
        bodyPitchDeg: 2.0,
        // Cap lift to 6.8px while widening horizontal stride to ±14.5px so lifted feet clear the floor AND stay visible past the belly
        farFootBobY: farSwing * 6.8 * hScale,
        nearFootBobY: nearSwing * 6.8 * hScale,
        farFootStrideX: farStride * 14.5,
        nearFootStrideX: nearStride * 14.5,
        farFootPitchRad: -farSwing * Math.cos(w) * 0.24,
        nearFootPitchRad: -nearSwing * Math.cos(w + Math.PI) * 0.24,
        footForwardTuckX: 0,
        // Natural contrapposto arm swing paired with opposite striding foot + relaxed 6°–10° elbow bend
        nearArmDeg: farStride * 26,
        farArmDeg: nearStride * 26,
        nearElbowBendDeg: 6.5 + Math.abs(farStride) * 3.5,
        farElbowBendDeg: 6.5 + Math.abs(nearStride) * 3.5,
        headTiltDeg: -farStride * 1.3 * wScale,
        lookOffsetX: farStride * 0.04,
        lookOffsetY: -stepWave * 0.03,
        isSitting: false,
        hairDriverRad: -farStride * 0.1 * physics.hairBounce,
        apronDriverRad: -farStride * 0.09 * physics.apronSway,
        crownDriverY: (0.4 - stepWave) * 2.0 * hScale,
      };
    }

    case 'Hop Turn': {
      // Snappy, controlled 90-degree pivot micro-hop with crisp damped landing squash
      const cycle = ((phase % 1.15) + 1.15) % 1.15;
      const u = cycle / 1.15;
      let hopY = 0;
      let squashY = 1;
      let waddleRollDeg = 0;
      let armLift = 0;
      let footBob = 0;
      if (u < 0.14) {
        const k = Math.sin((u / 0.14) * Math.PI);
        squashY = 1 - 0.065 * k * hScale;
        armLift = -5 * k;
      } else if (u < 0.56) {
        const air = (u - 0.14) / 0.42;
        const arc = Math.sin(air * Math.PI);
        hopY = arc * 13 * hScale;
        squashY = 1 + arc * 0.06 * hScale;
        waddleRollDeg = Math.sin(air * Math.PI * 2) * 4 * wScale;
        armLift = arc * 22;
        footBob = arc * 7 * hScale;
      } else if (u < 0.78) {
        const land = (u - 0.56) / 0.22;
        const impact = Math.sin(land * Math.PI) * Math.exp(-land * 1.4);
        squashY = 1 - 0.08 * impact * hScale;
        armLift = -4 * impact;
      }
      const squashX = 1 / Math.sqrt(Math.max(0.82, squashY));
      return {
        hopY,
        seatDropY: 0,
        squashX,
        squashY,
        waddleRollDeg,
        bodyPitchDeg: hopY > 2 ? 2.2 : 0,
        farFootBobY: footBob,
        nearFootBobY: footBob * 0.92,
        farFootStrideX: footBob * 0.2,
        nearFootStrideX: -footBob * 0.2,
        farFootPitchRad: footBob * 0.02,
        nearFootPitchRad: footBob * 0.02,
        footForwardTuckX: 0,
        nearArmDeg: armLift,
        farArmDeg: armLift * 0.85,
        nearElbowBendDeg: 10 + Math.abs(armLift) * 0.9,
        farElbowBendDeg: 10 + Math.abs(armLift) * 0.75,
        headTiltDeg: waddleRollDeg * 0.25,
        lookOffsetX: Math.sin(u * Math.PI * 2) * 0.16,
        lookOffsetY: hopY > 1 ? -0.08 : 0.03,
        isSitting: false,
        hairDriverRad: -waddleRollDeg * 0.014 * physics.hairBounce,
        apronDriverRad: -waddleRollDeg * 0.012 * physics.apronSway,
        crownDriverY: (1 - squashY) * 18,
      };
    }

    case 'Carry Serve': {
      // Steady, attentive tray/mug carry: calm torso + crisp lifted stride footsteps + 45° elbow cradle
      const w = phase * Math.PI * 2.05;
      const farStride = Math.sin(w);
      const nearStride = Math.sin(w + Math.PI);
      const farSwing = Math.max(0, Math.cos(w));
      const nearSwing = Math.max(0, Math.cos(w + Math.PI));
      const stepWave = Math.abs(Math.sin(w));

      const hopY = stepWave * 2.6 * hScale;
      const stretch = (stepWave - 0.42) * 0.025 * hScale;
      const waddleRollDeg = farStride * 2.8 * wScale;
      return {
        hopY,
        seatDropY: 0,
        squashX: 1 - stretch * 0.7,
        squashY: 1 + stretch,
        waddleRollDeg,
        bodyPitchDeg: 3.2,
        farFootBobY: farSwing * 7.5 * hScale,
        nearFootBobY: nearSwing * 7.5 * hScale,
        farFootStrideX: farStride * 8.5,
        nearFootStrideX: nearStride * 8.5,
        farFootPitchRad: -farSwing * Math.cos(w) * 0.2,
        nearFootPitchRad: -nearSwing * Math.cos(w + Math.PI) * 0.2,
        footForwardTuckX: 0,
        nearArmDeg: 74 + farStride * 1.8,
        farArmDeg: 26 - farStride * 1.6,
        nearElbowBendDeg: 48 + farStride * 2.5,
        farElbowBendDeg: 45 - farStride * 2.5,
        headTiltDeg: -farStride * 1.0 * wScale,
        lookOffsetX: 0.12,
        lookOffsetY: 0.04,
        isSitting: false,
        hairDriverRad: -farStride * 0.08 * physics.hairBounce,
        apronDriverRad: -farStride * 0.07 * physics.apronSway,
        crownDriverY: (0.4 - stepWave) * 1.6 * hScale,
      };
    }

    case 'Wash Sink': {
      const w = phase * Math.PI * 3.0;
      const scrub = Math.sin(w);
      const bob = Math.sin(w * 2) * 0.5 + 0.5;
      return {
        hopY: bob * 1.4 * hScale,
        seatDropY: 1.5,
        squashX: 1 + (0.5 - bob) * 0.02,
        squashY: 1 - (0.5 - bob) * 0.02,
        waddleRollDeg: scrub * 2.2 * wScale,
        bodyPitchDeg: 6.5,
        farFootBobY: 0,
        nearFootBobY: 0,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 0,
        nearArmDeg: 34 + scrub * 14,
        farArmDeg: 34 - scrub * 14,
        nearElbowBendDeg: 64 + scrub * 10,
        farElbowBendDeg: 62 - scrub * 10,
        headTiltDeg: 3.5 + scrub * 1.5,
        lookOffsetX: 0.1,
        lookOffsetY: 0.24,
        isSitting: false,
        hairDriverRad: -scrub * 0.07 * physics.hairBounce,
        apronDriverRad: -scrub * 0.06 * physics.apronSway,
        crownDriverY: (0.5 - bob) * 1.2,
      };
    }

    case 'Sit & Sip': {
      const cycle = phase * Math.PI * 0.7;
      const sipPulse = smoothstep(0.18, 0.92, Math.sin(cycle) * 0.5 + 0.5);
      const breath = Math.sin(phase * 1.85);
      return {
        hopY: 0,
        seatDropY: 10.5,
        squashX: 1.028 + breath * 0.004,
        squashY: 0.972 - breath * 0.004,
        waddleRollDeg: -sipPulse * 1.8 * wScale,
        bodyPitchDeg: 1.8 + sipPulse * 2.2,
        farFootBobY: 1.5,
        nearFootBobY: 1.5,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 9.5,
        nearArmDeg: 18 + sipPulse * 48,
        farArmDeg: 14,
        nearElbowBendDeg: 45 + sipPulse * 35,
        farElbowBendDeg: 18,
        headTiltDeg: sipPulse * 4.2,
        lookOffsetX: 0.08,
        lookOffsetY: 0.12 - sipPulse * 0.1,
        isSitting: true,
        hairDriverRad: -sipPulse * 0.05 * physics.hairBounce,
        apronDriverRad: 0.04 * physics.apronSway,
        crownDriverY: sipPulse * 0.9,
      };
    }

    case 'Break Rest': {
      const slow = Math.sin(phase * 1.25);
      return {
        hopY: 0,
        seatDropY: 5,
        squashX: 1.018 - slow * 0.005,
        squashY: 0.982 + slow * 0.005,
        waddleRollDeg: slow * 0.9 * wScale,
        bodyPitchDeg: 2.2,
        farFootBobY: 0,
        nearFootBobY: 0,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 2.5,
        nearArmDeg: 48 + slow * 1.6,
        farArmDeg: 10 - slow * 1.2,
        nearElbowBendDeg: 44 + slow * 1.8,
        farElbowBendDeg: 12 - slow * 1.1,
        headTiltDeg: -3 + slow * 1.2,
        lookOffsetX: 0.04,
        lookOffsetY: 0.14,
        isSitting: false,
        hairDriverRad: -slow * 0.025 * physics.hairBounce,
        apronDriverRad: -slow * 0.02 * physics.apronSway,
        crownDriverY: -slow * 0.35,
      };
    }

    case 'Idle':
    default: {
      const breath = Math.sin(phase * 1.85);
      const sway = Math.sin(phase * 0.95);
      return {
        hopY: Math.max(0, breath) * 0.35 * hScale,
        seatDropY: 0,
        squashX: 1 - breath * 0.005,
        squashY: 1 + breath * 0.005,
        waddleRollDeg: sway * 0.75 * wScale,
        bodyPitchDeg: 0,
        farFootBobY: 0,
        nearFootBobY: 0,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 0,
        nearArmDeg: breath * 1.5,
        farArmDeg: -breath * 1.5,
        nearElbowBendDeg: 6.5 + breath * 1.0,
        farElbowBendDeg: 6.5 - breath * 1.0,
        headTiltDeg: sway * 0.85,
        lookOffsetX: sway * 0.035,
        lookOffsetY: -breath * 0.015,
        isSitting: false,
        hairDriverRad: -sway * 0.028 * physics.hairBounce,
        apronDriverRad: -sway * 0.022 * physics.apronSway,
        crownDriverY: -breath * 0.28,
      };
    }
  }
}

export interface EvaluateCapsuleOptions {
  direction?: Direction4;
  userLayerOrder?: CapsuleLayerId[];
  useManualOrderOverride?: boolean;
  /** Optional live studio springs (if omitted, pure deterministic analytical secondary sway is used) */
  springs?: CapsuleSpringRigState | null;
  /** Disable procedural motion when explicitly posing static joints */
  staticPoseOnly?: boolean;
  /** Explicit stop-motion keyframe pose driving independent limbs, body squash, and prop tilt */
  customMotion?: StopMotionPose | null;
}

/**
 * Pure deterministic Style 4 Capsule Rig pose evaluator.
 *
 * Signature matches main-game readiness contract:
 *   evaluateCapsuleRig(preset, animState, phase, options?)
 * Returns world-ready 2D local transforms for all 9 skeleton nodes + 12 layers + Auto-Depth Z-order.
 */
export function evaluateCapsuleRig(
  preset: CapsuleRigPreset,
  animState: AnimPresetId,
  phase: number,
  options: EvaluateCapsuleOptions = {}
): CapsuleEvaluatedFrame {
  const direction: Direction4 = options.direction ?? 'SE';
  const meta = DIRECTION_META[direction];
  const isFront = meta.orientation === 'FRONT_34';
  const mirrorX: 1 | -1 = meta.mirror ? -1 : 1;

  const { proportions, physics, pose, wardrobe } = preset;
  const hatEquipped = wardrobe.hatStyle !== 'none';
  const tucked = Boolean(wardrobe.tucked);
  const sleeveRule = resolveSleeveRule(wardrobe.garmentStyle);
  const metrics = computeCapsuleMetrics(proportions);
  const depth = solveCapsuleDepthOrder(
    direction,
    options.userLayerOrder,
    options.useManualOrderOverride,
    { hatEquipped, tucked }
  );

  const custom = options.customMotion ?? null;
  const rawExpression =
    custom?.expression ??
    preset.expression ??
    { ...DEFAULT_EXPRESSION, liveFaceEnabled: false };
  const expressionFrame = evaluateExpressionFrame(
    rawExpression,
    phase,
    animState,
    Boolean(options.staticPoseOnly)
  );
  const proc: ProceduralMotionSample = custom
    ? {
        hopY: custom.hopY,
        seatDropY: custom.seatDropY,
        squashX: custom.squashX,
        squashY: custom.squashY,
        waddleRollDeg: custom.bodyRollDeg,
        bodyPitchDeg: custom.bodyPitchDeg,
        farFootBobY: custom.farFootBobY,
        nearFootBobY: custom.nearFootBobY,
        farFootStrideX: custom.farFootStrideX,
        nearFootStrideX: custom.nearFootStrideX,
        farFootPitchRad: custom.farFootPitchDeg * DEG_TO_RAD,
        nearFootPitchRad: custom.nearFootPitchDeg * DEG_TO_RAD,
        footForwardTuckX: custom.footForwardTuckX,
        nearArmDeg: custom.nearArmDeg,
        farArmDeg: custom.farArmDeg,
        nearElbowBendDeg: clamp(Math.abs(custom.nearArmDeg) * 0.9 + 6, 6, 85),
        farElbowBendDeg: clamp(Math.abs(custom.farArmDeg) * 0.9 + 6, 6, 85),
        headTiltDeg: custom.headTiltDeg,
        lookOffsetX: custom.headLookX,
        lookOffsetY: custom.headLookY,
        isSitting: custom.isSitting,
        hairDriverRad: -custom.bodyRollDeg * 0.012 * physics.hairBounce,
        apronDriverRad: -custom.bodyRollDeg * 0.01 * physics.apronSway,
        crownDriverY: (1 - custom.squashY) * 14,
      }
    : options.staticPoseOnly
      ? sampleProceduralMotion('Idle', 0, { ...physics, waddleTilt: 0, hopBounce: 0 })
      : sampleProceduralMotion(animState, phase, physics);

  // Add optional Hop-to-Face micro-hop impulse from live springs
  const turnHop = options.springs ? Math.max(0, options.springs.hopTurn.value) : 0;
  const turnSquash = options.springs
    ? clamp(-options.springs.hopTurn.value * 0.14 + options.springs.hopTurn.velocity * 0.01, -0.14, 0.14)
    : 0;

  const hopY = proc.hopY + turnHop * 16 * physics.hopBounce;
  // Subtle volume-preserving breathing squash/stretch (never inflates/shrinks both axes together)
  const breathSqY = expressionFrame.breathSwell * 0.35;
  const breathSqX = -breathSqY * 0.55;
  const squashY = clamp(proc.squashY + turnSquash + breathSqY, 0.72, 1.32);
  const squashX = clamp(proc.squashX - turnSquash * 0.72 + breathSqX, 0.72, 1.32);

  const poseRoll = custom ? 0 : pose.bodyRoll;
  const posePitch = custom ? 0 : pose.bodyPitch;
  const waddleRollDeg = clamp(proc.waddleRollDeg + poseRoll, -32, 32);
  const bodyPitchDeg = clamp(proc.bodyPitchDeg + posePitch, -28, 28);
  const waddleRollRad = waddleRollDeg * DEG_TO_RAD;
  const bodyPitchRad = bodyPitchDeg * DEG_TO_RAD;

  // Expressive curved spine & ribcage channels (keeps staticPoseOnly cleanly calibrated)
  const spineBend = options.staticPoseOnly
    ? clamp(expressionFrame.spineBend, -1, 1)
    : clamp(expressionFrame.spineBend + (bodyPitchDeg / 28) * 0.24, -1.15, 1.15);
  const chestPuff = clamp(expressionFrame.chestPuff, -1, 1);
  const shoulderShrug = clamp(expressionFrame.shoulderShrug, -1, 1);
  const shoulderTwist = clamp(expressionFrame.shoulderTwist, -1, 1);
  const armCurveNear = clamp(expressionFrame.armCurveNear, -1, 1);
  const armCurveFar = clamp(expressionFrame.armCurveFar, -1, 1);

  // Inverse-scale shadow smoothly with Y-Hop height
  const shadowScale = clamp(1 - hopY / 72, 0.56, 1.06);

  // Secondary motion: live spring channels when provided, else analytical phase lag (100% deterministic)
  const hairLagRad = options.springs
    ? options.springs.hairLag.value * physics.hairBounce
    : proc.hairDriverRad;
  const apronLagRad = options.springs
    ? options.springs.apronLag.value * physics.apronSway
    : proc.apronDriverRad;
  const crownLagY = options.springs
    ? clamp(options.springs.crownLag.value, -10, 10)
    : proc.crownDriverY;
  const crownLagRad = hairLagRad * 0.45;

  // 01. Root (Floor Datum, Y = 0)
  const rootNode: NodeTransform2D = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

  // 02a / 02b. Zero-IK Stub Feet pinned near Root datum with 30° isometric stagger & real floor-plane stride
  const footSpreadX = 16.5 * proportions.stanceWidth * proportions.capsuleWidth;
  const footTuck = proc.footForwardTuckX;
  const isoSlopeY = isFront ? 0.22 : -0.22;
  const farFootX = (isFront ? footSpreadX * 0.92 : -footSpreadX * 0.92) + footTuck + proc.farFootStrideX;
  const nearFootX = (isFront ? -footSpreadX * 0.92 : footSpreadX * 0.92) + footTuck + proc.nearFootStrideX;
  const farFootNode: NodeTransform2D = {
    x: farFootX,
    y: -5.5 + proc.farFootStrideX * isoSlopeY - proc.farFootBobY - turnHop * 7,
    rotation: proc.farFootPitchRad,
    scaleX: proportions.stubFeetScale,
    scaleY: proportions.stubFeetScale,
  };
  const nearFootNode: NodeTransform2D = {
    x: nearFootX,
    y: 0.5 + proc.nearFootStrideX * isoSlopeY - proc.nearFootBobY - turnHop * 7,
    rotation: proc.nearFootPitchRad,
    scaleX: proportions.stubFeetScale,
    scaleY: proportions.stubFeetScale,
  };

  // 03. Body COM (Y-Hop + Squash & Stretch + Waddle Roll + Micro-Shiver)
  const pitchShiftX = Math.sin(bodyPitchRad) * 9;
  const bodyComY = metrics.restComY - hopY + proc.seatDropY + (1 - squashY) * metrics.bottomLocalY * 0.65;
  const bodyComNode: NodeTransform2D = {
    x: pitchShiftX + expressionFrame.shiverX,
    y: bodyComY + expressionFrame.shiverY,
    rotation: waddleRollRad,
    scaleX: squashX,
    scaleY: squashY,
  };

  const cosB = Math.cos(waddleRollRad);
  const sinB = Math.sin(waddleRollRad);
  const spineShiftAtLocalY = (ly: number): number => {
    const u = clamp((metrics.bottomLocalY - ly) / Math.max(1, metrics.bodyHeight), 0, 1);
    return spineBend * 13.5 * u * u;
  };
  const toWorldFromBody = (lx: number, ly: number): { x: number; y: number } => {
    const u = clamp((metrics.bottomLocalY - ly) / Math.max(1, metrics.bodyHeight), 0, 1);
    const puffScale = 1 + chestPuff * 0.065 * Math.sin(u * Math.PI);
    const curvedX = lx * puffScale + spineShiftAtLocalY(ly);
    const sx = curvedX * squashX;
    const sy = ly * squashY;
    return {
      x: bodyComNode.x + sx * cosB - sy * sinB,
      y: bodyComNode.y + sx * sinB + sy * cosB,
    };
  };

  // 04. Chest Crossbar (Expressive shoulder yoke following curved spine & shrug)
  const chestFacingBiasX = isFront ? 7.5 : -6.0;
  const chestLocalY = metrics.chestLocalY - shoulderShrug * 5.2;
  const chestPos = toWorldFromBody(chestFacingBiasX, chestLocalY);
  const chestCrossbarNode: NodeTransform2D = {
    x: chestPos.x,
    y: chestPos.y,
    rotation: waddleRollRad + spineBend * 0.08 + shoulderTwist * 0.1,
    scaleX: 1,
    scaleY: 1,
  };

  // 04a & 04b. Far & Near Hand / Item Sockets (articulated plush nubs with shrug, twist & elbow curve)
  const nearSideSign = isFront ? -1 : 1;
  const farSideSign = -nearSideSign;

  const isCarryPose = !custom && animState === 'Carry Serve';
  const isBreakPose = !custom && animState === 'Break Rest';
  const isForwardWorkPose =
    !custom &&
    (animState === 'Carry Serve' ||
      animState === 'Wash Sink' ||
      animState === 'Sit & Sip' ||
      animState === 'Break Rest');

  const nearShoulderLocalX =
    chestFacingBiasX * 0.45 +
    nearSideSign * metrics.shoulderHalfW +
    shoulderTwist * 2.4 +
    (isCarryPose ? (isFront ? 4.5 : 2.0) : 0);
  const farShoulderLocalX =
    chestFacingBiasX * 0.45 +
    farSideSign * metrics.shoulderHalfW -
    shoulderTwist * 2.4 +
    (isCarryPose ? (isFront ? -3.5 : 2.5) : 0);
  const nearShoulderLocalY = metrics.chestLocalY + 2 - shoulderShrug * 6.2 - shoulderTwist * 3.6;
  const farShoulderLocalY = metrics.chestLocalY - 3 - shoulderShrug * 5.8 + shoulderTwist * 3.6;

  const splayRad = proportions.armRestSplay * DEG_TO_RAD;
  const rearForwardScale = custom
    ? 1.0
    : isFront
      ? 1.0
      : animState === 'Carry Serve'
        ? 0.82
        : animState === 'Break Rest'
          ? 0.78
          : animState === 'Walk Waddle'
            ? 0.62
            : 0.46;
  const nearSwingDeg = custom
    ? proc.nearArmDeg
    : (proc.nearArmDeg + pose.armSwing + pose.armReach) * rearForwardScale;
  const farSwingDeg = custom
    ? proc.farArmDeg
    : (proc.farArmDeg - pose.armSwing + pose.armReach * 0.85) *
      (isCarryPose && !isFront ? 0.55 : rearForwardScale);

  // Arm angle measured downward (0 = straight down; +rot swings left/-X, -rot swings right/+X)
  // During Carry Serve / Break Rest, suppress outward rest splay on far arm so it never flares sideways
  const nearSplay = isCarryPose || isBreakPose ? splayRad * 0.25 : splayRad;
  const farSplay = isCarryPose ? -splayRad * 0.2 : isBreakPose ? splayRad * 0.25 : splayRad;
  const nearArmLocalRot =
    waddleRollRad - nearSideSign * nearSplay - nearSwingDeg * DEG_TO_RAD;
  const farArmLocalRot =
    waddleRollRad - farSideSign * farSplay - farSwingDeg * DEG_TO_RAD;

  const nearShoulderWorld = toWorldFromBody(nearShoulderLocalX, nearShoulderLocalY);
  const farShoulderWorld = toWorldFromBody(farShoulderLocalX, farShoulderLocalY);

  // Soft-bend quadratic Bézier arms (Shoulder S → Elbow control C → Hand H)
  const nearBendDeg = clamp(
    proc.nearElbowBendDeg + armCurveNear * 24 + (custom ? 0 : Math.max(0, pose.armReach) * 0.6),
    -90,
    90
  );
  const farBendDeg = clamp(
    proc.farElbowBendDeg + armCurveFar * 24 + (custom ? 0 : Math.max(0, pose.armReach) * 0.55),
    -90,
    90
  );

  // Perspective foreshortening for the far arm reaching forward in 3/4 view (prevents broken-wing flare)
  const nearArmLen =
    metrics.armLength * (isCarryPose && !isFront ? 0.84 : 1.0);
  const farArmLen =
    metrics.armLength * (isCarryPose && isFront ? 0.68 : isForwardWorkPose && isFront ? 0.82 : 1.0);

  // Anatomical elbow-drop bend sign:
  // Because character faces +X in unmirrored local space (both SE and NE),
  // -perp drops the elbow naturally down-back under the forearm rather than flaring upward/outward!
  const nearBendSign: 1 | -1 = -1;
  const farBendSign: 1 | -1 = isForwardWorkPose || isFront ? -1 : -1;

  const nearArmCurve = computeBezierArmGeometry(
    nearShoulderWorld.x,
    nearShoulderWorld.y,
    nearArmLocalRot,
    nearArmLen,
    nearBendDeg,
    nearBendSign
  );
  const farArmCurve = computeBezierArmGeometry(
    farShoulderWorld.x,
    farShoulderWorld.y,
    farArmLocalRot,
    farArmLen,
    farBendDeg,
    farBendSign
  );

  const nearElbowNode: NodeTransform2D = {
    x: nearArmCurve.midpoint.x,
    y: nearArmCurve.midpoint.y,
    rotation: nearArmCurve.tangentAngle,
    scaleX: 1,
    scaleY: 1,
  };
  const farElbowNode: NodeTransform2D = {
    x: farArmCurve.midpoint.x,
    y: farArmCurve.midpoint.y,
    rotation: farArmCurve.tangentAngle,
    scaleX: 1,
    scaleY: 1,
  };

  const nearHandNode: NodeTransform2D = {
    x: nearArmCurve.hand.x,
    y: nearArmCurve.hand.y,
    rotation: physics.propAutoLevel ? 0 : nearArmLocalRot,
    scaleX: 1,
    scaleY: 1,
  };
  const farHandNode: NodeTransform2D = {
    x: farArmCurve.hand.x,
    y: farArmCurve.hand.y,
    rotation: physics.propAutoLevel ? 0 : farArmLocalRot,
    scaleX: 1,
    scaleY: 1,
  };

  // Canonical body-local wardrobe anchor map & shared 3-pt quadratic Bézier seam rig
  const anchors = computeCapsuleAnchors(metrics, proportions, spineBend, chestPuff, isFront);
  const seamAnchors = computeOutfitSeamAnchors({
    anchors,
    isFront,
    farArmCurve,
    nearArmCurve,
    sleeveRule,
  });

  // 05. Head / Face Node (Follows curved spine + chin tuck/crane headBob + proportional 3/4 yaw bias)
  const headBobY = -expressionFrame.headBob * 5.2;
  const headPos = toWorldFromBody(anchors.faceYawOffsetX, metrics.faceLocalY + headBobY);
  const spineHeadTiltRad = spineBend * 0.14;
  const headTiltRad =
    ((custom ? 0 : pose.headTilt) + proc.headTiltDeg) * DEG_TO_RAD + spineHeadTiltRad;
  // Gentle feature scale avoids double-multiplying headScale on top of already-scaled headWidth/cheekHalfW
  const faceFeatureScale = clamp(
    (anchors.headWidth / 82) * 0.65 + (0.86 + 0.14 * proportions.headScale) * 0.35,
    0.76,
    1.18
  );
  const headFaceNode: NodeTransform2D = {
    x: headPos.x,
    y: headPos.y,
    rotation: waddleRollRad + headTiltRad,
    scaleX: faceFeatureScale,
    scaleY: faceFeatureScale,
  };

  // Face Parallax Look-At (±20% horizontal/vertical shift on Facial Features)
  const rawLookX = clamp((custom ? 0 : pose.headLookX) + proc.lookOffsetX, -1, 1);
  const rawLookY = clamp((custom ? 0 : pose.headLookY) + proc.lookOffsetY, -1, 1);
  const faceParallaxX = rawLookX * metrics.cheekHalfW * 0.24 * proportions.faceParallax;
  const faceParallaxY = rawLookY * (metrics.bodyHeight * 0.10) * proportions.faceParallax;

  // 06. Crown Anchor (Headwear / Extensions — anchored at hatRim/crownTop without double-scaling headScale!)
  const crownPos = toWorldFromBody(0, metrics.crownLocalY + headBobY * 0.72);
  const crownAnchorNode: NodeTransform2D = {
    x: crownPos.x,
    y: crownPos.y + crownLagY * 0.45,
    rotation: waddleRollRad + headTiltRad * 0.55 + crownLagRad,
    scaleX: squashX,
    scaleY: squashY,
  };

  const nodes: Record<CapsuleNodeId, NodeTransform2D> = {
    root: rootNode,
    farFoot: farFootNode,
    nearFoot: nearFootNode,
    bodyCom: bodyComNode,
    chestCrossbar: chestCrossbarNode,
    farElbow: farElbowNode,
    nearElbow: nearElbowNode,
    farHand: farHandNode,
    nearHand: nearHandNode,
    headFace: headFaceNode,
    crownAnchor: crownAnchorNode,
  };

  // Build world-ready transforms for all 16 Auto-Depth layers (Spec 2.0)
  const mkLayer = (
    layerId: CapsuleLayerId,
    node: NodeTransform2D,
    overrides?: Partial<Omit<LayerTransform2D, 'layerId' | 'zIndex' | 'visible'>>
  ): LayerTransform2D => ({
    layerId,
    zIndex: depth.rankMap[layerId] ?? 0,
    visible: !depth.culled.has(layerId),
    x: overrides?.x ?? node.x,
    y: overrides?.y ?? node.y,
    rotation: overrides?.rotation ?? node.rotation,
    scaleX: overrides?.scaleX ?? node.scaleX,
    scaleY: overrides?.scaleY ?? node.scaleY,
  });

  const layers: Record<CapsuleLayerId, LayerTransform2D> = {
    L01: mkLayer('L01', rootNode, { scaleX: shadowScale, scaleY: shadowScale }),
    L02: mkLayer('L02', rootNode),
    L03: mkLayer('L03', bodyComNode, {
      y: bodyComNode.y + headBobY * 0.55 * squashY,
      rotation: waddleRollRad + headTiltRad * 0.35 + hairLagRad * 0.45,
    }),
    L04: mkLayer('L04', farHandNode, {
      x: farHandNode.x - physics.propSocketX * 0.65,
      y: farHandNode.y + physics.propSocketY,
      rotation: (physics.propAutoLevel ? 0 : farArmLocalRot) + (custom ? custom.propTiltDeg * DEG_TO_RAD : 0),
    }),
    L05: mkLayer('L05', {
      x: farShoulderWorld.x,
      y: farShoulderWorld.y,
      rotation: farArmLocalRot,
      scaleX: 1,
      scaleY: 1,
    }),
    L06: mkLayer('L06', bodyComNode),
    L07a: mkLayer('L07a', bodyComNode),
    L07b: mkLayer('L07b', bodyComNode),
    L08: mkLayer('L08', chestCrossbarNode, {
      x: bodyComNode.x,
      y: bodyComNode.y,
      rotation: waddleRollRad + apronLagRad * 0.38,
      scaleX: squashX,
      scaleY: squashY,
    }),
    L09: mkLayer('L09', chestCrossbarNode, {
      x: bodyComNode.x,
      y: bodyComNode.y,
      rotation: waddleRollRad + apronLagRad * 0.28,
      scaleX: squashX,
      scaleY: squashY,
    }),
    L10: mkLayer('L10', bodyComNode, {
      x: bodyComNode.x + faceParallaxX * 0.12,
      y: bodyComNode.y + headBobY * 0.62 * squashY + faceParallaxY * 0.1,
      rotation: waddleRollRad + headTiltRad * 0.42,
    }),
    L11: mkLayer('L11', headFaceNode, {
      x: headFaceNode.x + faceParallaxX,
      y: headFaceNode.y + faceParallaxY,
    }),
    L12: mkLayer('L12', bodyComNode, {
      x: bodyComNode.x + faceParallaxX * 0.32,
      y: bodyComNode.y + headBobY * 0.65 * squashY + faceParallaxY * 0.22,
      rotation: waddleRollRad + headTiltRad * 0.45 + hairLagRad * 0.25,
    }),
    L13: mkLayer('L13', crownAnchorNode, {
      rotation: crownAnchorNode.rotation + hairLagRad * 0.5,
    }),
    L14: mkLayer('L14', crownAnchorNode),
    L15: mkLayer('L15', {
      x: nearShoulderWorld.x,
      y: nearShoulderWorld.y,
      rotation: nearArmLocalRot,
      scaleX: 1,
      scaleY: 1,
    }),
    L16: mkLayer('L16', nearHandNode, {
      x:
        nearHandNode.x +
        physics.propSocketX +
        (isCarryPose ? (isFront ? 13 : 5) : isBreakPose ? (isFront ? 6 : 4) : 0),
      y:
        nearHandNode.y +
        physics.propSocketY +
        (isCarryPose ? -2 : 0),
      rotation: (physics.propAutoLevel ? 0 : nearArmLocalRot) + (custom ? custom.propTiltDeg * DEG_TO_RAD : 0),
    }),
  };

  // Forward Orientation Arrow projecting from 05. Head / Face Node along active isometric heading
  // Computed in local unmirrored puppet space so horizontal mirrorX renders NW and SW identically!
  const localHeadingX = 0.88 + rawLookX * 0.14;
  const localHeadingY = (isFront ? 0.34 : -0.36) + rawLookY * 0.18;
  const hLen = Math.hypot(localHeadingX, localHeadingY) || 1;
  const arrowLen = 48;
  const arrowOriginX = headFaceNode.x + (isFront ? 10 : 12);
  const arrowOriginY = headFaceNode.y - (isFront ? 2 : 12);
  const arrowTipX = arrowOriginX + (localHeadingX / hLen) * arrowLen;
  const arrowTipY = arrowOriginY + (localHeadingY / hLen) * arrowLen;

  return {
    direction,
    orientation: meta.orientation,
    mirrorX,
    animState,
    phase,
    isSitting: proc.isSitting,
    hopY,
    squashX,
    squashY,
    shadowScale,
    waddleRollRad,
    bodyPitchRad,
    faceParallaxX,
    faceParallaxY,
    hairLagRad,
    apronLagRad,
    crownLagY,
    crownLagRad,
    farFootBobY: proc.farFootBobY,
    nearFootBobY: proc.nearFootBobY,
    footForwardTuckX: proc.footForwardTuckX,
    spineBend,
    chestPuff,
    shoulderShrug,
    shoulderTwist,
    armCurveNear,
    armCurveFar,
    farArmCurve,
    nearArmCurve,
    sleeveRule,
    tucked,
    seamAnchors,
    hairExtensionHiddenByHat: hatEquipped,
    expression: expressionFrame,
    anchors,
    nodes,
    layers,
    drawOrder: depth.ordered,
    orientationArrow: {
      originX: arrowOriginX,
      originY: arrowOriginY,
      tipX: arrowTipX,
      tipY: arrowTipY,
      angleRad: Math.atan2(arrowTipY - arrowOriginY, arrowTipX - arrowOriginX),
    },
  };
}

/** Deterministic stage click hit-testing mapping pointer coordinates to a WardrobeSlotId */
export function hitTestCapsuleWardrobeSlot(
  lx: number,
  ly: number,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset
): import('./types').WardrobeSlotId | null {
  const { wardrobe, proportions } = preset;
  const m = computeCapsuleMetrics(proportions);
  const isFront = frame.orientation === 'FRONT_34';

  // Main-Hand Prop (L16) & Off-Hand Prop (L04)
  if (wardrobe.mainPropStyle !== 'none') {
    const p = frame.layers.L16;
    if (Math.hypot(lx - p.x, ly - p.y) < 24) return 'mainProp';
  }
  if (wardrobe.offHandPropStyle !== 'none') {
    const fh = frame.layers.L04;
    if (Math.hypot(lx - fh.x, ly - fh.y) < 22) return 'offHandProp';
  }

  // Headwear (L14)
  const crown = frame.nodes.crownAnchor;
  if (wardrobe.hatStyle !== 'none' && Math.hypot(lx - crown.x, ly - (crown.y + 8)) < 36) {
    return 'headwear';
  }

  // Hair Extension (L13) when hatless
  if (
    !frame.hairExtensionHiddenByHat &&
    wardrobe.hairExtensionStyle &&
    wardrobe.hairExtensionStyle !== 'none' &&
    Math.hypot(lx - crown.x, ly - (crown.y - 6)) < 26
  ) {
    return 'hairExtension';
  }

  // Face & Eyewear (L11) in front views
  const head = frame.nodes.headFace;
  if (isFront && Math.hypot(lx - head.x, ly - head.y) < 26) {
    return wardrobe.eyewearStyle !== 'none' ? 'eyewear' : 'face';
  }

  // Stub Feet / Footwear (L02)
  if (
    Math.hypot(lx - frame.nodes.nearFoot.x, ly - frame.nodes.nearFoot.y) < 16 ||
    Math.hypot(lx - frame.nodes.farFoot.x, ly - frame.nodes.farFoot.y) < 16
  ) {
    return wardrobe.footwearStyle !== 'none' ? 'footwear' : 'feet';
  }

  // Capsule Body / Apron / Scarf / Garment
  const com = frame.nodes.bodyCom;
  const dx = (lx - com.x) / (m.baseHalfW * 1.15);
  const dy = (ly - com.y) / (m.bodyHeight * 0.56);
  if (dx * dx + dy * dy <= 1.05) {
    if (wardrobe.scarfOrBagStyle !== 'none' && Math.abs(ly - frame.nodes.chestCrossbar.y) < 14) {
      return 'scarfOrBag';
    }
    if (ly > com.y - 6 && wardrobe.apronStyle !== 'none') return 'apron';
    if (wardrobe.bottomStyle && wardrobe.bottomStyle !== 'none' && ly > com.y + 22) return 'bottom';
    if (wardrobe.garmentStyle !== 'none' && ly > com.y - 16) return 'garment';
    if (!isFront && wardrobe.hairBackStyle !== 'none' && ly < com.y + 12) return 'hairBack';
    if (wardrobe.hairCrownStyle && wardrobe.hairCrownStyle !== 'none' && ly < com.y - 12) {
      return 'hairCrown';
    }
    return 'woolBase';
  }

  return null;
}
