/**
 * Hearth & Roast Studio — Dedicated Unified Hair & Headwear Engine
 *
 * Single source of truth for:
 *   1. Unified Skull Coordinate Frame shared by L03 (back hair & rear wisps),
 *      L09 (front bangs, side locks, top extensions), and L10 (hats, rear
 *      extensions, hair clips/accessories) so zero pieces ever detach or drift.
 *   2. Anatomical Scalp & Hat-Rim Anchor Curves (crown, hairline, temples,
 *      occiput, brow clearance, and quadratic hat brim rimYAtX(x)).
 *   3. Hat Fit & Volume Interaction Solver (full-crown compression & hair-volume
 *      hat lift, open-band passthrough, rear-wrap tucking, peeking extension sockets).
 *   4. Coupled Multi-Band Hair Physics (back mid/tip inertia, damped under-hat bangs,
 *      temple-pinned side locks, lively crown extensions, surface-pinned accessories,
 *      and synced hat bounce/tilt).
 *
 * Pure, deterministic, zero DOM/React/PixiJS — sibling `./` imports only.
 */

import { clamp, getCapsuleHalfWidthAtY, type CapsuleGeometryMetrics } from './capsuleEngine';
import type {
  CapsulePhysicsConfig,
  CapsuleWardrobeConfig,
  HairBackStyleId,
  HairExtensionStyleId,
  HairFrontStyleId,
  HatStyleId,
} from './types';

export type HatFitKind = 'none' | 'full_crown' | 'open_band' | 'rear_wrap';

export type HairExtensionHatMode = 'normal' | 'under_hat_peek' | 'through_open_band' | 'tucked';

export interface HatFitProfile {
  kind: HatFitKind;
  /** Y coordinate of hat band / brim center relative to bodyCom in un-lifted skull space */
  rimBaseY: number;
  /** Vertical drop of curved brim at X = 0 (+ downward over brow in front, - upward in rear) */
  rimCurveDrop: number;
  /** Downward vertical compression applied to upper hair/bangs under this hat (px) */
  crownCompressY: number;
  /** Downward shift applied to forehead bangs under this hat (px) */
  bangOffsetY: number;
  /** Extra outward half-width tolerance along hair dome (negative pulls hair snugly inward) */
  hairWidthDelta: number;
  /** Extra upward cushion lift applied to the hat when worn over voluminous hair (px) */
  hatLiftY: number;
  /** True when the hat visually clamps full hair extensions/clips to the brim seam */
  clampsCrown: boolean;
  /** Half-width of the hat band at rimBaseY */
  rimHalfW: number;
  /** Exact Y along the quadratic hat brim curve at horizontal coordinate x */
  rimYAtX: (x: number) => number;
}

export interface HairVolumeProfile {
  /** 0 (none) -> 1 (waist-length curtain/mermaid waves) */
  lengthFactor: number;
  /** 0 (none/bald) -> 1 (afro puff / curly cloud / high buns) driving hat lift */
  crownVolume: number;
  /** Inertial weight multiplier controlling swing amplitude & phase lag */
  massInertia: number;
  /** True when a subtle continuous scalp cap bridges bangs, temples, and back hair */
  needsScalpBridge: boolean;
  /** True for sparse/balding/toddler styles that should never get a thick crown cap */
  isSparseCrown: boolean;
}

export interface HairSkullAnchors {
  /** Exact skull apex Y on the capsule silhouette */
  crownApexY: number;
  /** Top Y of the outer hair dome (compresses slightly under hats) */
  scalpTopY: number;
  /** Forehead hairline root line where bangs emerge */
  hairlineY: number;
  /** Left/right temple socket Y where side locks root directly INTO the skull */
  templeY: number;
  /** Safe lower brow clearance line for front bangs */
  browEdgeY: number;
  /** Rear occiput Y for rear hair accessories/bows */
  occiputY: number;
  /** Horizontal X offset of the primary 3/4 hair parting (+X front, -X rear) */
  partX: number;
  /** Exact skull half-width at crown dome */
  crownHW: number;
  /** Exact skull half-width at temple root socket */
  templeHW: number;
  /** Exact skull half-width at cheek framing height */
  cheekHW: number;
  /** Exact skull half-width at neck height */
  neckHW: number;
  /** Exact root coordinate for crown extensions (accounting for hat fit) */
  extRootX: number;
  extRootY: number;
  /** Exact pin coordinate for hair accessories/clips (flush on hair parting or hat cuff) */
  accPinX: number;
  accPinY: number;
  accRotRad: number;
  /** Exact horizontal X tuck offset pushing side lock roots slightly INTO skull edge */
  sideRootInsetPx: number;
}

export interface HairCoupledPhysics {
  /** Mid-curtain / upper-back hair horizontal shear (root pinned at scalp) */
  backMidShear: number;
  /** Hem / tip hair horizontal shear trailing behind backMidShear */
  backTipShear: number;
  /** Vertical secondary bob on back hair tips */
  backBounceY: number;
  /** Forehead-pinned tip shear for front bangs (damped under full-crown hats) */
  bangShear: number;
  /** Micro vertical tip lift on front bangs */
  bangBounceY: number;
  /** Temple-pinned cheek-lock shear (synchronized with back & bangs) */
  sideShear: number;
  /** Subtle vertical bounce on side locks */
  sideBounceY: number;
  /** Lively crown-pinned shear for top hair extensions (ahoge, cowlick, side-tail) */
  extShear: number;
  /** Vertical bounce for crown extensions */
  extBounceY: number;
  /** Tiny elastic surface-pinned angular flutter on hair clips/bows (never orbits skull!) */
  accFlutterRad: number;
  /** Subtle micro-bob on hair clips/bows tracking underlying hair */
  accBounceY: number;
  /** Hat vertical cushion lift + hop bounce offset (px, negative = up) */
  hatOffsetY: number;
  /** Subtle hat tilt coupling to hair swing & head turn (rad) */
  hatTiltRad: number;
  /** Ambient wind/breath wave (-1..+1) shared across locks */
  breathWave: number;
}

export interface HairRigSolution {
  /** Unified skull transform origin (shared by L03, L09, L10) */
  originX: number;
  originY: number;
  rotationRad: number;
  scaleX: number;
  scaleY: number;
  headFollowX: number;
  headFollowY: number;
  isFront: boolean;
  hasHat: boolean;
  hatFit: HatFitProfile;
  volume: HairVolumeProfile;
  extHatMode: HairExtensionHatMode;
  anchors: HairSkullAnchors;
  motion: HairCoupledPhysics;
  /** Hairline/scalp bridge flags */
  drawScalpBridge: boolean;
  /** Effective crown compression ratio (1.0 = unhatted, <1.0 = snugly tucked under hat) */
  crownHeightScale: number;
}

export interface SolveHairRigInput {
  m: CapsuleGeometryMetrics;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  bodyCom: { x: number; y: number; rotation: number; scaleX: number; scaleY: number };
  headFollowX: number;
  headFollowY: number;
  faceParallaxX: number;
  faceParallaxY: number;
  waddleRollRad: number;
  hairLagRad: number;
  hairTipLagRad?: number;
  crownLagRad?: number;
  crownLagY?: number;
  phase: number;
  isFront: boolean;
}

const OPEN_BAND_HATS = new Set<HatStyleId>([
  'headband_ribbon',
  'flower_crown',
  'ear_muffs',
  'crown_mini',
]);

const REAR_WRAP_HATS = new Set<HatStyleId>([
  'bandana_knot',
  'baker_bandana',
  'hijab_wrap',
  'turban_wrapped',
]);

const PEEKING_EXTENSIONS = new Set<HairExtensionStyleId>([
  'ahoge_sprout',
  'curly_cowlick',
  'high_side_tail',
  'twin_micro_tails',
]);

const SPARSE_BACK_STYLES = new Set<HairBackStyleId>([
  'none',
  'balding_fringe',
  'toddler_whisps',
  'short_crop',
]);

const SPARSE_FRONT_STYLES = new Set<HairFrontStyleId>([
  'none',
  'tuft_curl',
  'balding_tuft',
  'toddler_curl',
  'ahoge_twin',
  'spiky_tuft',
  'split_horn_tufts',
  'soft_receding_part',
]);

const LONG_BACK_STYLES = new Set<HairBackStyleId>([
  'long_curtain',
  'long_wavy_mermaid',
  'braid_single',
  'braids_twin',
  'ponytail_high',
  'ponytail_low',
  'bubble_ponytail',
  'ribbon_low_tail',
  'locs_shoulder',
  'pigtails_high',
  'pigtails_low',
  'drill_curls',
  'classic_mullet',
  'mullet_shag',
]);

const HIGH_VOLUME_BACK_STYLES = new Set<HairBackStyleId>([
  'fluffy_puff',
  'curly_cloud',
  'afro_puff_big',
  'space_buns_high',
  'dread_bun',
  'low_buns',
  'chignon_bun',
  'elder_silver_bun',
  'dutch_crown_braid',
  'french_twist',
]);

const VOLUMINOUS_EXTENSIONS = new Set<HairExtensionStyleId>([
  'top_knot_bun',
  'twin_mini_buns',
  'volume_crest',
  'ribbon_loop_puff',
  'braid_crown_halo',
  'cat_tuft_horns',
]);

/** Classifies physical volume, length, inertia, and scalp-cap needs for the active hair combo */
export function classifyHairVolume(
  hairBackStyle: HairBackStyleId,
  hairFrontStyle: HairFrontStyleId,
  hairExtensionStyle: HairExtensionStyleId = 'none',
  hairSideStyle: string = 'none'
): HairVolumeProfile {
  const isSparseBack = SPARSE_BACK_STYLES.has(hairBackStyle);
  const isSparseFront = SPARSE_FRONT_STYLES.has(hairFrontStyle);
  const hasFullHair =
    (!isSparseBack && hairBackStyle !== 'none') ||
    (!isSparseFront && hairFrontStyle !== 'none');

  let lengthFactor = 0.25;
  let massInertia = 0.55;
  let crownVolume = hasFullHair ? 0.35 : 0.08;

  if (hairBackStyle === 'none') {
    lengthFactor = hairSideStyle !== 'none' ? 0.42 : 0.18;
    massInertia = hairSideStyle !== 'none' ? 0.52 : 0.35;
  } else if (isSparseBack) {
    lengthFactor = 0.18;
    massInertia = 0.32;
    crownVolume = 0.04;
  } else if (LONG_BACK_STYLES.has(hairBackStyle)) {
    lengthFactor = hairBackStyle === 'long_curtain' || hairBackStyle === 'long_wavy_mermaid' ? 1.0 : 0.85;
    massInertia = hairBackStyle === 'long_curtain' ? 1.0 : 0.92;
    crownVolume = hairBackStyle === 'ponytail_high' || hairBackStyle === 'pigtails_high' ? 0.58 : 0.42;
  } else if (HIGH_VOLUME_BACK_STYLES.has(hairBackStyle)) {
    lengthFactor = hairBackStyle === 'afro_puff_big' || hairBackStyle === 'curly_cloud' ? 0.62 : 0.48;
    massInertia = 0.72;
    crownVolume =
      hairBackStyle === 'afro_puff_big' || hairBackStyle === 'curly_cloud'
        ? 1.0
        : hairBackStyle === 'space_buns_high' || hairBackStyle === 'dread_bun'
          ? 0.88
          : 0.68;
  } else {
    // Medium styles (soft_bob, wavy_shoulder, wolf_cut, bob_flipped_out, half_up_ribbon, etc.)
    lengthFactor = 0.58;
    massInertia = 0.74;
    crownVolume = 0.44;
  }

  if (VOLUMINOUS_EXTENSIONS.has(hairExtensionStyle)) {
    crownVolume = Math.max(crownVolume, 0.78);
    massInertia = Math.max(massInertia, 0.75);
  }
  if (hairFrontStyle === 'pompadour_puff' || hairFrontStyle === 'thick_quiff') {
    crownVolume = Math.max(crownVolume, 0.64);
  }

  const isSparseCrown = !hasFullHair;
  return {
    lengthFactor,
    crownVolume: clamp(crownVolume, 0, 1),
    massInertia: clamp(massInertia, 0.25, 1.1),
    needsScalpBridge: hasFullHair,
    isSparseCrown,
  };
}

/** Classifies how the active hat interacts physically with hair crown, bangs, and extensions */
export function resolveHatFitProfile(
  hatStyle: HatStyleId,
  m: CapsuleGeometryMetrics,
  volume: HairVolumeProfile,
  isFront: boolean
): HatFitProfile {
  const rimBaseY = m.crownLocalY + 26;
  const rimHalfW = (getCapsuleHalfWidthAtY(m, m.crownLocalY + 20) + 2.8) * 1.01;
  const rimCurveDrop = isFront ? 9.5 : -3.5;

  const mkRimYAtX = (baseY: number, drop: number, hw: number) => (x: number) => {
    const safeHW = Math.max(1, hw);
    const t = clamp(x / safeHW, -1, 1);
    return baseY + (1 - t * t) * drop;
  };

  if (hatStyle === 'none') {
    return {
      kind: 'none',
      rimBaseY: m.crownLocalY,
      rimCurveDrop: 0,
      crownCompressY: 0,
      bangOffsetY: 0,
      hairWidthDelta: 0,
      hatLiftY: 0,
      clampsCrown: false,
      rimHalfW,
      rimYAtX: () => m.crownLocalY,
    };
  }

  if (OPEN_BAND_HATS.has(hatStyle)) {
    return {
      kind: 'open_band',
      rimBaseY: m.crownLocalY + 22,
      rimCurveDrop: isFront ? 5.5 : -2.5,
      crownCompressY: 0.8,
      bangOffsetY: 0,
      hairWidthDelta: -0.4,
      hatLiftY: 0,
      clampsCrown: false,
      rimHalfW,
      rimYAtX: mkRimYAtX(m.crownLocalY + 22, isFront ? 5.5 : -2.5, rimHalfW),
    };
  }

  if (REAR_WRAP_HATS.has(hatStyle)) {
    return {
      kind: 'rear_wrap',
      rimBaseY: rimBaseY - 1.5,
      rimCurveDrop: isFront ? 6.5 : -3.0,
      crownCompressY: 2.8,
      bangOffsetY: 1.5,
      hairWidthDelta: -1.6,
      hatLiftY: 0,
      clampsCrown: true,
      rimHalfW,
      rimYAtX: mkRimYAtX(rimBaseY - 1.5, isFront ? 6.5 : -3.0, rimHalfW),
    };
  }

  // Full crown hats sit flush on the skull crown with zero floating gap
  return {
    kind: 'full_crown',
    rimBaseY,
    rimCurveDrop,
    crownCompressY: 3.4,
    bangOffsetY: 2.2,
    hairWidthDelta: -1.8,
    hatLiftY: 0,
    clampsCrown: true,
    rimHalfW,
    rimYAtX: mkRimYAtX(rimBaseY, rimCurveDrop, rimHalfW),
  };
}

/** Resolves whether a crown hair extension peeks under a hat rim, pokes through an open band, or tucks inside */
export function resolveExtensionHatMode(
  extStyle: HairExtensionStyleId,
  hatFit: HatFitProfile
): HairExtensionHatMode {
  if (extStyle === 'none') return 'normal';
  if (hatFit.kind === 'none') return 'normal';
  if (hatFit.kind === 'open_band') return 'through_open_band';
  if (PEEKING_EXTENSIONS.has(extStyle)) return 'under_hat_peek';
  return 'tucked';
}

/**
 * Computes the complete unified Hair & Headwear Rig for one evaluated character frame.
 * Every hair slot (`L03`, `L09`, `L10`) and hat reads from this single solution.
 */
export function solveHairRig(input: SolveHairRigInput): HairRigSolution {
  const {
    m,
    wardrobe,
    physics,
    bodyCom,
    headFollowX,
    headFollowY,
    faceParallaxX,
    faceParallaxY,
    waddleRollRad,
    hairLagRad,
    hairTipLagRad,
    crownLagRad = 0,
    crownLagY = 0,
    phase,
    isFront,
  } = input;

  const hairBackStyle = wardrobe.hairBackStyle ?? 'none';
  const hairFrontStyle = wardrobe.hairFrontStyle ?? 'none';
  const hairSideStyle = wardrobe.hairSideStyle ?? 'none';
  const hairExtensionStyle = wardrobe.hairExtensionStyle ?? 'none';
  const hatStyle = wardrobe.hatStyle ?? 'none';
  const hasHat = hatStyle !== 'none';

  const volume = classifyHairVolume(
    hairBackStyle,
    hairFrontStyle,
    hairExtensionStyle,
    hairSideStyle
  );
  const hatFit = resolveHatFitProfile(hatStyle, m, volume, isFront);
  const extHatMode = resolveExtensionHatMode(hairExtensionStyle, hatFit);

  const px = isFront ? faceParallaxX * 0.45 : 0;
  const py = isFront ? faceParallaxY * 0.25 : 0;

  // Anatomical skull anchor heights (no magic floating offsets!)
  const crownApexY = m.crownLocalY;
  const scalpTopY =
    crownApexY - (hasHat && hatFit.clampsCrown ? -hatFit.crownCompressY * 0.35 : 3.2);
  const templeY = m.faceLocalY - 9.2 + py * 0.35;
  const hairlineY = m.crownLocalY + (hasHat && hatFit.clampsCrown ? 9.5 : 4.5) + py * 0.2;
  const browEdgeY = m.faceLocalY - 11.2 + hatFit.bangOffsetY * 0.55 + py;
  const occiputY = m.crownLocalY + 28.0 + py * 0.2;

  const crownHW = getCapsuleHalfWidthAtY(m, crownApexY + 18) + (hasHat ? 1.0 : 2.8) + hatFit.hairWidthDelta * 0.4;
  const templeHW = getCapsuleHalfWidthAtY(m, templeY + 4) + (hasHat ? 0.6 : 1.6);
  const cheekHW = getCapsuleHalfWidthAtY(m, m.faceLocalY + 4) + (hasHat ? 1.2 : 2.6) + hatFit.hairWidthDelta * 0.35;
  const neckHW = m.neckHalfW + (hasHat ? 1.6 : 3.6) + hatFit.hairWidthDelta * 0.4;
  const partX = isFront ? 5.2 + px * 0.85 : -6.2;

  // Extension root snaps cleanly to the skull crown OR right beneath the hat rim edge
  const extRootX = isFront ? 4.2 + px * 0.4 : -9.0;
  let extRootY = crownApexY - 0.5 + py * 0.25;
  if (extHatMode === 'under_hat_peek') {
    const rimY = hatFit.rimYAtX(extRootX);
    if (hairExtensionStyle === 'ahoge_sprout' || hairExtensionStyle === 'curly_cowlick') {
      // Root tucked cleanly inside the crown seam of the hat (never floating above it!)
      extRootY = hatFit.rimBaseY - 22.0;
    } else {
      // High side-tail & twin micro-tails emerge right beneath the hat brim/cuff
      extRootY = rimY - 1.5;
    }
  } else if (extHatMode === 'through_open_band') {
    extRootY = crownApexY + 0.5 + py * 0.2;
  }

  // Hair accessory pins directly onto the visible temple/hairline (or onto the hat cuff edge!)
  const accSide = isFront ? 1 : -1;
  const accDomeW = getCapsuleHalfWidthAtY(m, crownApexY + 24);
  const accPinX = isFront ? accDomeW * 0.56 + px * 0.35 : -accDomeW * 0.58;
  const accPinY =
    hatFit.kind === 'full_crown' || hatFit.kind === 'rear_wrap'
      ? hatFit.rimYAtX(accPinX) - 1.8
      : crownApexY + 20.5 + py * 0.25;
  const accRotRad = accSide * (isFront ? -0.2 : -0.16);

  // Coupled multi-band secondary hair physics driven by ONE spring state
  const effectiveTipLag = hairTipLagRad ?? hairLagRad * 1.25;
  const bounceGain = clamp(physics.hairBounce, 0, 2.2);
  const twoPi = Math.PI * 2;
  const breathWave = Math.sin(phase * twoPi);
  const hatBangClamp = hatFit.clampsCrown ? 0.55 : 1.0;

  const backMidShear = clamp(
    (-hairLagRad * 0.58 * volume.massInertia +
      breathWave * 0.015 * bounceGain * volume.lengthFactor),
    -0.22,
    0.22
  );
  const backTipShear = clamp(
    (-effectiveTipLag * 0.72 * volume.massInertia +
      Math.sin(phase * twoPi + 0.6) * 0.024 * bounceGain * (0.55 + volume.lengthFactor * 0.65)),
    -0.30,
    0.30
  );
  const backBounceY = Math.sin(phase * twoPi + 0.2) * 1.15 * bounceGain * volume.lengthFactor;

  const bangShear = clamp(
    (-effectiveTipLag * 0.26 * hatBangClamp +
      Math.sin(phase * twoPi + 0.3) * 0.013 * bounceGain * hatBangClamp),
    -0.14,
    0.14
  );
  const bangBounceY = Math.sin(phase * twoPi + 0.45) * 0.65 * bounceGain * hatBangClamp;

  const sideShear = clamp(
    (-effectiveTipLag * 0.58 +
      Math.sin(phase * twoPi + 1.05) * 0.023 * bounceGain),
    -0.24,
    0.24
  );
  const sideBounceY = Math.sin(phase * twoPi + 0.85) * 0.85 * bounceGain;

  const extShear = clamp(
    (-effectiveTipLag * 0.68 +
      Math.sin(phase * twoPi + 0.7) * 0.028 * bounceGain) *
      (extHatMode === 'under_hat_peek' ? 0.78 : 1.0),
    -0.28,
    0.28
  );
  const extBounceY = Math.sin(phase * twoPi + 0.7) * 1.4 * bounceGain;

  // Hair clips stay PINNED to the scalp/hat cuff with only subtle elastic flutter
  const accFlutterRad = clamp(-hairLagRad * 0.16 + breathWave * 0.012 * bounceGain, -0.09, 0.09);
  const accBounceY = Math.sin(phase * twoPi + 0.5) * 0.45 * bounceGain;

  // Hat floats lightly on hair volume and inherits crown hop lag cleanly
  const hatOffsetY = hatFit.hatLiftY + crownLagY * 0.38;
  const hatTiltRad = clamp(crownLagRad * 0.85 - waddleRollRad * 0.04, -0.14, 0.14);

  // Subtle unstroked scalp bridge connects bare bangs & temples seamlessly; hidden under hats
  const hasVisibleHair =
    hairBackStyle !== 'none' || hairFrontStyle !== 'none' || hairSideStyle !== 'none';
  const drawScalpBridge = isFront && !hasHat && hasVisibleHair && volume.needsScalpBridge;

  return {
    originX: bodyCom.x,
    originY: bodyCom.y,
    rotationRad: bodyCom.rotation,
    scaleX: bodyCom.scaleX,
    scaleY: bodyCom.scaleY,
    headFollowX,
    headFollowY,
    isFront,
    hasHat,
    hatFit,
    volume,
    extHatMode,
    anchors: {
      crownApexY,
      scalpTopY,
      hairlineY,
      templeY,
      browEdgeY,
      occiputY,
      partX,
      crownHW,
      templeHW,
      cheekHW,
      neckHW,
      extRootX,
      extRootY,
      accPinX,
      accPinY,
      accRotRad,
      sideRootInsetPx: 4.4,
    },
    motion: {
      backMidShear,
      backTipShear,
      backBounceY,
      bangShear,
      bangBounceY,
      sideShear,
      sideBounceY,
      extShear,
      extBounceY,
      accFlutterRad,
      accBounceY,
      hatOffsetY,
      hatTiltRad,
      breathWave,
    },
    drawScalpBridge,
    crownHeightScale: hatFit.clampsCrown ? 0.94 : 1.0,
  };
}

/**
 * Applies the single unified skull coordinate transform shared by L03, L09, and L10.
 * Zero layer drift across headTilt, bodyRoll, squash/stretch, or spine bending!
 */
export function applyHairSkullFrame(
  ctx: CanvasRenderingContext2D,
  rig: HairRigSolution
): void {
  ctx.translate(rig.originX, rig.originY);
  ctx.rotate(rig.rotationRad);
  ctx.scale(rig.scaleX, rig.scaleY);
  ctx.translate(rig.headFollowX, rig.headFollowY);
}

/** Returns matching SVG transform attribute string for the unified skull frame */
export function buildHairSkullSvgTransform(rig: HairRigSolution): string {
  const f = (n: number) => n.toFixed(2);
  const deg = (rig.rotationRad * 180) / Math.PI;
  return `translate(${f(rig.originX)} ${f(rig.originY)}) rotate(${f(deg)}) scale(${f(rig.scaleX)} ${f(rig.scaleY)}) translate(${f(rig.headFollowX)} ${f(rig.headFollowY)})`;
}

/**
 * Draws a seamless curved hairline scalp cap tucked behind bangs/side locks so
 * left temple, forehead crown, and right temple visually read as ONE continuous head of hair.
 */
export function drawUnifiedScalpBridge(
  ctx: CanvasRenderingContext2D,
  rig: HairRigSolution,
  hairHex: string,
  _inkHex: string,
  _inkW: number,
  shadeHex: (hex: string, delta: number) => string
): void {
  if (!rig.drawScalpBridge || rig.hasHat) return;
  const { scalpTopY, templeY, templeHW, crownHW, partX } = rig.anchors;
  const sideInset = 1.0;
  const leftX = -templeHW - sideInset;
  const rightX = templeHW + sideInset;
  const capLowY = templeY + 9.0;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftX, capLowY);
  ctx.bezierCurveTo(
    -crownHW - 1.2,
    scalpTopY + 14,
    -crownHW * 0.72,
    scalpTopY,
    0,
    scalpTopY
  );
  ctx.bezierCurveTo(
    crownHW * 0.72,
    scalpTopY,
    crownHW + 1.2,
    scalpTopY + 14,
    rightX,
    capLowY
  );
  ctx.quadraticCurveTo(templeHW * 0.65, templeY + 1.5, partX, templeY - 3.0);
  ctx.quadraticCurveTo(-templeHW * 0.65, templeY + 1.5, leftX, capLowY);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, scalpTopY, 0, capLowY + 4);
  grad.addColorStop(0, shadeHex(hairHex, 8));
  grad.addColorStop(0.65, shadeHex(hairHex, -2));
  grad.addColorStop(1, shadeHex(hairHex, -12));
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

/** Matching unstroked SVG scalp bridge path uniting front bangs and side locks */
export function buildUnifiedScalpBridgeSvg(
  rig: HairRigSolution,
  hairHex: string,
  _inkHex: string,
  _inkW: number,
  shadeHex: (hex: string, delta: number) => string
): string {
  if (!rig.drawScalpBridge || rig.hasHat) return '';
  const f = (n: number) => n.toFixed(1);
  const { scalpTopY, templeY, templeHW, crownHW, partX } = rig.anchors;
  const sideInset = 1.0;
  const leftX = -templeHW - sideInset;
  const rightX = templeHW + sideInset;
  const capLowY = templeY + 9.0;
  const d =
    `M ${f(leftX)} ${f(capLowY)} ` +
    `C ${f(-crownHW - 1.2)} ${f(scalpTopY + 14)} ${f(-crownHW * 0.72)} ${f(scalpTopY)} 0 ${f(scalpTopY)} ` +
    `C ${f(crownHW * 0.72)} ${f(scalpTopY)} ${f(crownHW + 1.2)} ${f(scalpTopY + 14)} ${f(rightX)} ${f(capLowY)} ` +
    `Q ${f(templeHW * 0.65)} ${f(templeY + 1.5)} ${f(partX)} ${f(templeY - 3.0)} ` +
    `Q ${f(-templeHW * 0.65)} ${f(templeY + 1.5)} ${f(leftX)} ${f(capLowY)} Z`;
  return `<path data-hair-scalp-bridge="true" d="${d}" fill="${shadeHex(hairHex, -2)}"/>`;
}

/** Disabled floating brim contact bar to prevent mismatched dark bars cutting across bangs/hats */
export function drawHatRimContactShadow(
  _ctx: CanvasRenderingContext2D,
  _rig: HairRigSolution
): void {
  // Intentionally clean no-op: catalog hats draw their own contoured rim shadows.
}
