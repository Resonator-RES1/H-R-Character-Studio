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
} from './constants';
import type {
  AnimPresetId,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsulePhysicsConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleSpringChannel,
  CapsuleSpringRigState,
  Direction4,
  LayerTransform2D,
  NodeTransform2D,
  SolvedCapsuleDepthResult,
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

/** Deterministic 12-layer Auto-Depth or Manual Order solver for NE / NW / SE / SW */
export function solveCapsuleDepthOrder(
  dir: Direction4,
  userLayerOrder?: CapsuleLayerId[],
  useManualOrderOverride = false
): SolvedCapsuleDepthResult {
  const isFront = DIRECTION_META[dir].orientation === 'FRONT_34';
  const culled = new Set<CapsuleLayerId>();
  if (!isFront) {
    culled.add('L08');
    culled.add('L09');
  }

  let ordered: CapsuleLayerId[];
  if (useManualOrderOverride && userLayerOrder && userLayerOrder.length === LAYER_MANIFEST.length) {
    ordered = userLayerOrder.filter((id) => !culled.has(id));
  } else {
    ordered = isFront ? [...FRONT_AUTO_DEPTH_ORDER] : [...BACK_AUTO_DEPTH_ORDER];
  }

  const rankMap = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, null])
  ) as Record<CapsuleLayerId, number | null>;

  ordered.forEach((id, idx) => {
    rankMap[id] = idx + 1;
  });

  return { ordered, culled, rankMap };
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

/** Builds a clean seamless SVG path string (centered around Body COM = 0,0) for the Style 4 teardrop bean */
export function buildCapsuleSvgPath(m: CapsuleGeometryMetrics): string {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = m.bodyHeight;
  const cheekY = topY + h * 0.36;
  const midY = topY + h * 0.64;
  const rTop = m.topHalfW;
  const rCheek = m.cheekHalfW;
  const rMid = m.midHalfW;
  const rBase = m.baseHalfW;

  const f = (n: number) => n.toFixed(2);
  return [
    `M 0 ${f(topY)}`,
    // Right upper crown to plush cheek
    `C ${f(rTop * 0.68)} ${f(topY)} ${f(rCheek * 0.96)} ${f(topY + h * 0.13)} ${f(rCheek)} ${f(cheekY)}`,
    // Right cheek seamlessly down into plump lower belly
    `C ${f(rCheek * 1.03)} ${f(topY + h * 0.50)} ${f(rBase * 1.04)} ${f(midY + h * 0.14)} ${f(rBase * 0.92)} ${f(botY - h * 0.12)}`,
    // Rounded wool base across bottom center
    `C ${f(rBase * 0.78)} ${f(botY + 1.5)} ${f(rBase * 0.36)} ${f(botY + 3.2)} 0 ${f(botY + 3.2)}`,
    `C ${f(-rBase * 0.36)} ${f(botY + 3.2)} ${f(-rBase * 0.78)} ${f(botY + 1.5)} ${f(-rBase * 0.92)} ${f(botY - h * 0.12)}`,
    // Left lower belly seamlessly up to left cheek
    `C ${f(-rBase * 1.04)} ${f(midY + h * 0.14)} ${f(-rCheek * 1.03)} ${f(topY + h * 0.50)} ${f(-rCheek)} ${f(cheekY)}`,
    // Left cheek smoothly back to crown apex
    `C ${f(-rCheek * 0.96)} ${f(topY + h * 0.13)} ${f(-rTop * 0.68)} ${f(topY)} 0 ${f(topY)}`,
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

interface ProceduralMotionSample {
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
  headTiltDeg: number;
  lookOffsetX: number;
  lookOffsetY: number;
  isSitting: boolean;
  hairDriverRad: number;
  apronDriverRad: number;
  crownDriverY: number;
}

/** Pure deterministic procedural pose sampler across all 7 main-game simulation states */
function sampleProceduralMotion(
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
        // Natural contrapposto arm swing paired with opposite striding foot
        nearArmDeg: farStride * 26,
        farArmDeg: nearStride * 26,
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
      // Steady, attentive tray/mug carry: calm torso + crisp lifted stride footsteps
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
        // Both nub arms raised steadily in a balanced carry arc
        nearArmDeg: 40 + farStride * 1.8,
        farArmDeg: 36 - farStride * 1.8,
        headTiltDeg: -farStride * 1.0 * wScale,
        lookOffsetX: 0.1,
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
      const breath = Math.sin(phase * 2.0);
      return {
        hopY: 0,
        seatDropY: 10.5,
        squashX: 1.035 + breath * 0.008,
        squashY: 0.965 - breath * 0.008,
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
        headTiltDeg: sipPulse * 4.2,
        lookOffsetX: 0.08,
        lookOffsetY: 0.12 - sipPulse * 0.1,
        isSitting: true,
        hairDriverRad: -sipPulse * 0.05 * physics.hairBounce,
        apronDriverRad: 0.04 * physics.apronSway,
        crownDriverY: sipPulse * 1.1,
      };
    }

    case 'Break Rest': {
      const slow = Math.sin(phase * 1.35);
      return {
        hopY: 0,
        seatDropY: 5,
        squashX: 1.04 - slow * 0.015,
        squashY: 0.96 + slow * 0.015,
        waddleRollDeg: slow * 1.2 * wScale,
        bodyPitchDeg: 2.5,
        farFootBobY: 0,
        nearFootBobY: 0,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 2.5,
        nearArmDeg: -4 + slow * 2.5,
        farArmDeg: -4 - slow * 2.5,
        headTiltDeg: -4 + slow * 1.6,
        lookOffsetX: -0.04,
        lookOffsetY: 0.18,
        isSitting: false,
        hairDriverRad: -slow * 0.03 * physics.hairBounce,
        apronDriverRad: -slow * 0.025 * physics.apronSway,
        crownDriverY: -slow * 0.8,
      };
    }

    case 'Idle':
    default: {
      const breath = Math.sin(phase * 2.1);
      const sway = Math.sin(phase * 1.05);
      return {
        hopY: Math.max(0, breath) * 0.9 * hScale,
        seatDropY: 0,
        squashX: 1 - breath * 0.014,
        squashY: 1 + breath * 0.014,
        waddleRollDeg: sway * 1.0 * wScale,
        bodyPitchDeg: 0,
        farFootBobY: 0,
        nearFootBobY: 0,
        farFootStrideX: 0,
        nearFootStrideX: 0,
        farFootPitchRad: 0,
        nearFootPitchRad: 0,
        footForwardTuckX: 0,
        nearArmDeg: breath * 2.2,
        farArmDeg: -breath * 2.2,
        headTiltDeg: sway * 1.1,
        lookOffsetX: sway * 0.04,
        lookOffsetY: -breath * 0.02,
        isSitting: false,
        hairDriverRad: -sway * 0.035 * physics.hairBounce,
        apronDriverRad: -sway * 0.03 * physics.apronSway,
        crownDriverY: -breath * 0.65,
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

  const { proportions, physics, pose } = preset;
  const metrics = computeCapsuleMetrics(proportions);
  const depth = solveCapsuleDepthOrder(
    direction,
    options.userLayerOrder,
    options.useManualOrderOverride
  );

  const proc = options.staticPoseOnly
    ? sampleProceduralMotion('Idle', 0, { ...physics, waddleTilt: 0, hopBounce: 0 })
    : sampleProceduralMotion(animState, phase, physics);

  // Add optional Hop-to-Face micro-hop impulse from live springs
  const turnHop = options.springs ? Math.max(0, options.springs.hopTurn.value) : 0;
  const turnSquash = options.springs
    ? clamp(-options.springs.hopTurn.value * 0.14 + options.springs.hopTurn.velocity * 0.01, -0.14, 0.14)
    : 0;

  const hopY = proc.hopY + turnHop * 16 * physics.hopBounce;
  const squashY = clamp(proc.squashY + turnSquash, 0.8, 1.24);
  const squashX = clamp(proc.squashX - turnSquash * 0.72, 0.8, 1.24);

  const waddleRollDeg = clamp(proc.waddleRollDeg + pose.bodyRoll, -24, 24);
  const bodyPitchDeg = clamp(proc.bodyPitchDeg + pose.bodyPitch, -22, 22);
  const waddleRollRad = waddleRollDeg * DEG_TO_RAD;
  const bodyPitchRad = bodyPitchDeg * DEG_TO_RAD;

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

  // 03. Body COM (Y-Hop + Squash & Stretch + Waddle Roll)
  const pitchShiftX = Math.sin(bodyPitchRad) * 9;
  const bodyComY = metrics.restComY - hopY + proc.seatDropY + (1 - squashY) * metrics.bottomLocalY * 0.65;
  const bodyComNode: NodeTransform2D = {
    x: pitchShiftX,
    y: bodyComY,
    rotation: waddleRollRad,
    scaleX: squashX,
    scaleY: squashY,
  };

  const cosB = Math.cos(waddleRollRad);
  const sinB = Math.sin(waddleRollRad);
  const toWorldFromBody = (lx: number, ly: number): { x: number; y: number } => {
    const sx = lx * squashX;
    const sy = ly * squashY;
    return {
      x: bodyComNode.x + sx * cosB - sy * sinB,
      y: bodyComNode.y + sx * sinB + sy * cosB,
    };
  };

  // 04. Chest Crossbar (Rigid shoulder yoke stabilizing arms & apron, yaw-shifted to match 3/4 facing arrow)
  const chestFacingBiasX = isFront ? 7.5 : -6.0;
  const chestPos = toWorldFromBody(chestFacingBiasX, metrics.chestLocalY);
  const chestCrossbarNode: NodeTransform2D = {
    x: chestPos.x,
    y: chestPos.y,
    rotation: waddleRollRad,
    scaleX: 1,
    scaleY: 1,
  };

  // 04a & 04b. Far & Near Hand / Item Sockets (solid felted nubs from Chest Crossbar)
  // In SE (Front-3/4, facing +X): Near shoulder is screen-left (-X), Far shoulder is screen-right (+X).
  // In NE (Back-3/4, facing +X away): Far shoulder is screen-left (-X), Near shoulder is screen-right (+X).
  const nearSideSign = isFront ? -1 : 1;
  const farSideSign = -nearSideSign;

  const nearShoulderLocalX = chestFacingBiasX * 0.45 + nearSideSign * metrics.shoulderHalfW;
  const farShoulderLocalX = chestFacingBiasX * 0.45 + farSideSign * metrics.shoulderHalfW;
  const nearShoulderLocalY = metrics.chestLocalY + 2;
  const farShoulderLocalY = metrics.chestLocalY - 3;

  const splayRad = proportions.armRestSplay * DEG_TO_RAD;
  const rearForwardScale = isFront ? 1.0 : animState === 'Walk Waddle' ? 0.62 : 0.46;
  const nearSwingDeg = (proc.nearArmDeg + pose.armSwing + pose.armReach) * rearForwardScale;
  const farSwingDeg = (proc.farArmDeg - pose.armSwing + pose.armReach * 0.85) * rearForwardScale;

  // Arm angle measured downward (0 = straight down; +rot swings left/-X, -rot swings right/+X)
  const nearArmLocalRot =
    waddleRollRad - nearSideSign * splayRad - nearSwingDeg * DEG_TO_RAD;
  const farArmLocalRot =
    waddleRollRad - farSideSign * splayRad - farSwingDeg * DEG_TO_RAD;

  const nearShoulderWorld = toWorldFromBody(nearShoulderLocalX, nearShoulderLocalY);
  const farShoulderWorld = toWorldFromBody(farShoulderLocalX, farShoulderLocalY);

  const nearHandX = nearShoulderWorld.x - Math.sin(nearArmLocalRot) * metrics.armLength;
  const nearHandY = nearShoulderWorld.y + Math.cos(nearArmLocalRot) * metrics.armLength;
  const farHandX = farShoulderWorld.x - Math.sin(farArmLocalRot) * metrics.armLength;
  const farHandY = farShoulderWorld.y + Math.cos(farArmLocalRot) * metrics.armLength;

  const nearHandNode: NodeTransform2D = {
    x: nearHandX,
    y: nearHandY,
    rotation: physics.propAutoLevel ? 0 : nearArmLocalRot,
    scaleX: 1,
    scaleY: 1,
  };
  const farHandNode: NodeTransform2D = {
    x: farHandX,
    y: farHandY,
    rotation: physics.propAutoLevel ? 0 : farArmLocalRot,
    scaleX: 1,
    scaleY: 1,
  };

  // 05. Head / Face Node (Forward Orientation Arrow + 3/4 yaw bias + Face Parallax ±20%)
  const headPos = toWorldFromBody(isFront ? 8.5 : -5.5, metrics.faceLocalY);
  const headTiltRad = (pose.headTilt + proc.headTiltDeg) * DEG_TO_RAD;
  const headFaceNode: NodeTransform2D = {
    x: headPos.x,
    y: headPos.y,
    rotation: waddleRollRad + headTiltRad,
    scaleX: proportions.headScale,
    scaleY: proportions.headScale,
  };

  // Face Parallax Look-At (±20% horizontal/vertical shift on Facial Features)
  const rawLookX = clamp(pose.headLookX + proc.lookOffsetX, -1, 1);
  const rawLookY = clamp(pose.headLookY + proc.lookOffsetY, -1, 1);
  const faceParallaxX = rawLookX * metrics.cheekHalfW * 0.24 * proportions.faceParallax;
  const faceParallaxY = rawLookY * (metrics.bodyHeight * 0.10) * proportions.faceParallax;

  // 06. Crown Anchor (Headwear / Pom-Pom + hop-landing tip lag)
  const crownPos = toWorldFromBody(0, metrics.crownLocalY);
  const crownAnchorNode: NodeTransform2D = {
    x: crownPos.x,
    y: crownPos.y + crownLagY * 0.45,
    rotation: waddleRollRad + headTiltRad * 0.65 + crownLagRad,
    scaleX: squashX * (0.76 + 0.24 * proportions.headScale),
    scaleY: squashY * (0.76 + 0.24 * proportions.headScale),
  };

  const nodes: Record<CapsuleNodeId, NodeTransform2D> = {
    root: rootNode,
    farFoot: farFootNode,
    nearFoot: nearFootNode,
    bodyCom: bodyComNode,
    chestCrossbar: chestCrossbarNode,
    farHand: farHandNode,
    nearHand: nearHandNode,
    headFace: headFaceNode,
    crownAnchor: crownAnchorNode,
  };

  // Build world-ready transforms for all 12 consolidated layers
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
    L03: mkLayer('L03', headFaceNode, { rotation: headFaceNode.rotation + hairLagRad }),
    L04: mkLayer('L04', {
      x: farShoulderWorld.x,
      y: farShoulderWorld.y,
      rotation: farArmLocalRot,
      scaleX: 1,
      scaleY: 1,
    }),
    L05: mkLayer('L05', bodyComNode),
    L06: mkLayer('L06', bodyComNode),
    L07: mkLayer('L07', chestCrossbarNode, {
      x: bodyComNode.x,
      y: bodyComNode.y,
      rotation: waddleRollRad + apronLagRad * 0.45,
      scaleX: squashX,
      scaleY: squashY,
    }),
    L08: mkLayer('L08', headFaceNode, {
      x: headFaceNode.x + faceParallaxX,
      y: headFaceNode.y + faceParallaxY,
    }),
    L09: mkLayer('L09', headFaceNode, {
      x: headFaceNode.x + faceParallaxX * 0.45,
      y: headFaceNode.y + faceParallaxY * 0.35,
      rotation: headFaceNode.rotation + hairLagRad * 0.4,
    }),
    L10: mkLayer('L10', crownAnchorNode),
    L11: mkLayer('L11', {
      x: nearShoulderWorld.x,
      y: nearShoulderWorld.y,
      rotation: nearArmLocalRot,
      scaleX: 1,
      scaleY: 1,
    }),
    L12: mkLayer('L12', nearHandNode, {
      x: nearHandNode.x + physics.propSocketX,
      y: nearHandNode.y + physics.propSocketY,
      rotation: physics.propAutoLevel ? 0 : nearArmLocalRot,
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

  // Held Props (L12)
  if (wardrobe.mainPropStyle !== 'none') {
    const p = frame.layers.L12;
    if (Math.hypot(lx - p.x, ly - p.y) < 24) return 'mainProp';
  }
  if (wardrobe.offHandPropStyle !== 'none') {
    const fh = frame.nodes.farHand;
    if (Math.hypot(lx - fh.x, ly - fh.y) < 22) return 'offHandProp';
  }

  // Headwear (L10)
  const crown = frame.nodes.crownAnchor;
  if (wardrobe.hatStyle !== 'none' && Math.hypot(lx - crown.x, ly - (crown.y + 8)) < 36) {
    return 'headwear';
  }

  // Face & Eyewear (L08) in front views
  const head = frame.nodes.headFace;
  if (isFront && Math.hypot(lx - head.x, ly - head.y) < 26) {
    return wardrobe.eyewearStyle !== 'none' ? 'eyewear' : 'face';
  }

  // Stub Feet (L02)
  if (
    Math.hypot(lx - frame.nodes.nearFoot.x, ly - frame.nodes.nearFoot.y) < 16 ||
    Math.hypot(lx - frame.nodes.farFoot.x, ly - frame.nodes.farFoot.y) < 16
  ) {
    return 'feet';
  }

  // Capsule Body / Apron / Garment
  const com = frame.nodes.bodyCom;
  const dx = (lx - com.x) / (m.baseHalfW * 1.15);
  const dy = (ly - com.y) / (m.bodyHeight * 0.56);
  if (dx * dx + dy * dy <= 1.05) {
    if (ly > com.y - 6 && wardrobe.apronStyle !== 'none') return 'apron';
    if (wardrobe.scarfOrBagStyle !== 'none' && Math.abs(ly - frame.nodes.chestCrossbar.y) < 14) {
      return 'scarfOrBag';
    }
    if (wardrobe.garmentStyle !== 'none' && ly > com.y - 16) return 'garment';
    if (!isFront && wardrobe.hairBackStyle !== 'none' && ly < com.y + 12) return 'hairBack';
    return 'woolBase';
  }

  return null;
}
