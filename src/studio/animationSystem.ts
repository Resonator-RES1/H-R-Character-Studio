import { clamp, sampleProceduralMotion } from './capsuleEngine';
import {
  blendExpressionConfigs,
  clampExpressionConfig,
  cloneExpressionConfig,
  DEFAULT_EXPRESSION,
  EXPRESSION_PRESET_BY_ID,
} from './expressionEngine';
import type {
  AnimationClip,
  AnimationKeyframe,
  AnimationSheetPayload,
  AnimPresetId,
  CapsulePhysicsConfig,
  KeyframeEasing,
  StopMotionPose,
} from './types';

export const ANIMATION_SCHEMA_VERSION = 'style4-anim-v1' as const;

export const STOP_MOTION_FPS_OPTIONS = [6, 8, 12, 24] as const;

export const KEYFRAME_EASING_OPTIONS: { id: KeyframeEasing; label: string; shortLabel: string }[] = [
  { id: 'step', label: 'Step (Hold)', shortLabel: 'Step' },
  { id: 'smooth', label: 'Smooth', shortLabel: 'Smooth' },
  { id: 'linear', label: 'Linear', shortLabel: 'Linear' },
  { id: 'easeIn', label: 'Ease In', shortLabel: 'In' },
  { id: 'easeOut', label: 'Ease Out', shortLabel: 'Out' },
];

const RAD_TO_DEG = 180 / Math.PI;

export function createNeutralStopMotionPose(
  overrides: Partial<StopMotionPose> = {}
): StopMotionPose {
  return {
    hopY: 0,
    seatDropY: 0,
    squashX: 1,
    squashY: 1,
    bodyRollDeg: 0,
    bodyPitchDeg: 0,
    headTiltDeg: 0,
    headLookX: 0,
    headLookY: 0,
    nearArmDeg: 0,
    farArmDeg: 0,
    nearElbowDeg: 0,
    farElbowDeg: 0,
    nearFootBobY: 0,
    farFootBobY: 0,
    nearFootStrideX: 0,
    farFootStrideX: 0,
    nearFootPitchDeg: 0,
    farFootPitchDeg: 0,
    footForwardTuckX: 0,
    propTiltDeg: 0,
    isSitting: false,
    ...overrides,
  };
}

export function cloneStopMotionPose(pose: StopMotionPose): StopMotionPose {
  return {
    ...pose,
    ...(pose.expression ? { expression: cloneExpressionConfig(pose.expression) } : {}),
  };
}

export function clampStopMotionPose(pose: Partial<StopMotionPose>): StopMotionPose {
  const base = createNeutralStopMotionPose();
  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;

  return {
    hopY: num(pose.hopY, base.hopY, -12, 42),
    seatDropY: num(pose.seatDropY, base.seatDropY, 0, 20),
    squashX: num(pose.squashX, base.squashX, 0.72, 1.32),
    squashY: num(pose.squashY, base.squashY, 0.72, 1.32),
    bodyRollDeg: num(pose.bodyRollDeg, base.bodyRollDeg, -32, 32),
    bodyPitchDeg: num(pose.bodyPitchDeg, base.bodyPitchDeg, -28, 28),
    headTiltDeg: num(pose.headTiltDeg, base.headTiltDeg, -30, 30),
    headLookX: num(pose.headLookX, base.headLookX, -1, 1),
    headLookY: num(pose.headLookY, base.headLookY, -1, 1),
    nearArmDeg: num(pose.nearArmDeg, base.nearArmDeg, -70, 155),
    farArmDeg: num(pose.farArmDeg, base.farArmDeg, -70, 155),
    nearElbowDeg: num(pose.nearElbowDeg, base.nearElbowDeg, -110, 145),
    farElbowDeg: num(pose.farElbowDeg, base.farElbowDeg, -110, 145),
    nearFootBobY: num(pose.nearFootBobY, base.nearFootBobY, 0, 24),
    farFootBobY: num(pose.farFootBobY, base.farFootBobY, 0, 24),
    nearFootStrideX: num(pose.nearFootStrideX, base.nearFootStrideX, -28, 28),
    farFootStrideX: num(pose.farFootStrideX, base.farFootStrideX, -28, 28),
    nearFootPitchDeg: num(pose.nearFootPitchDeg, base.nearFootPitchDeg, -45, 45),
    farFootPitchDeg: num(pose.farFootPitchDeg, base.farFootPitchDeg, -45, 45),
    footForwardTuckX: num(pose.footForwardTuckX, base.footForwardTuckX, -10, 18),
    propTiltDeg: num(pose.propTiltDeg, base.propTiltDeg, -55, 55),
    isSitting: typeof pose.isSitting === 'boolean' ? pose.isSitting : base.isSitting,
    ...(pose.expression ? { expression: clampExpressionConfig(pose.expression) } : {}),
  };
}

export function mirrorStopMotionPose(pose: StopMotionPose): StopMotionPose {
  return {
    ...pose,
    bodyRollDeg: -pose.bodyRollDeg,
    headTiltDeg: -pose.headTiltDeg,
    headLookX: -pose.headLookX,
    nearArmDeg: pose.farArmDeg,
    farArmDeg: pose.nearArmDeg,
    nearElbowDeg: pose.farElbowDeg,
    farElbowDeg: pose.nearElbowDeg,
    nearFootBobY: pose.farFootBobY,
    farFootBobY: pose.nearFootBobY,
    nearFootStrideX: -pose.farFootStrideX,
    farFootStrideX: -pose.nearFootStrideX,
    nearFootPitchDeg: -pose.farFootPitchDeg,
    farFootPitchDeg: -pose.nearFootPitchDeg,
    propTiltDeg: -pose.propTiltDeg,
    ...(pose.expression
      ? {
          expression: {
            ...pose.expression,
            eyeOpenLeft: pose.expression.eyeOpenRight,
            eyeOpenRight: pose.expression.eyeOpenLeft,
            browLeftHeight: pose.expression.browRightHeight,
            browRightHeight: pose.expression.browLeftHeight,
            browLeftTilt: pose.expression.browRightTilt,
            browRightTilt: pose.expression.browLeftTilt,
            gazeX: -pose.expression.gazeX,
            mouthSkew: -pose.expression.mouthSkew,
            shoulderTwist: -pose.expression.shoulderTwist,
            armCurveNear: pose.expression.armCurveFar,
            armCurveFar: pose.expression.armCurveNear,
            ...(pose.expression.bodyTilt !== undefined ? { bodyTilt: -pose.expression.bodyTilt } : {}),
            ...(pose.expression.armRaiseNear !== undefined || pose.expression.armRaiseFar !== undefined
              ? {
                  armRaiseNear: pose.expression.armRaiseFar ?? 0,
                  armRaiseFar: pose.expression.armRaiseNear ?? 0,
                }
              : {}),
          },
        }
      : {}),
  };
}

export function applyEasing(t: number, easing: KeyframeEasing): number {
  const u = clamp(t, 0, 1);
  switch (easing) {
    case 'step':
      return u < 1 ? 0 : 1;
    case 'linear':
      return u;
    case 'easeIn':
      return u * u;
    case 'easeOut':
      return 1 - (1 - u) * (1 - u);
    case 'smooth':
    default:
      return u * u * (3 - 2 * u);
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateStopMotionPose(
  a: StopMotionPose,
  b: StopMotionPose,
  rawT: number,
  easing: KeyframeEasing
): StopMotionPose {
  const t = applyEasing(rawT, easing);
  const blendedExpr =
    a.expression || b.expression
      ? blendExpressionConfigs(
          a.expression ?? DEFAULT_EXPRESSION,
          b.expression ?? DEFAULT_EXPRESSION,
          t
        )
      : undefined;

  return {
    hopY: lerp(a.hopY, b.hopY, t),
    seatDropY: lerp(a.seatDropY, b.seatDropY, t),
    squashX: lerp(a.squashX, b.squashX, t),
    squashY: lerp(a.squashY, b.squashY, t),
    bodyRollDeg: lerp(a.bodyRollDeg, b.bodyRollDeg, t),
    bodyPitchDeg: lerp(a.bodyPitchDeg, b.bodyPitchDeg, t),
    headTiltDeg: lerp(a.headTiltDeg, b.headTiltDeg, t),
    headLookX: lerp(a.headLookX, b.headLookX, t),
    headLookY: lerp(a.headLookY, b.headLookY, t),
    nearArmDeg: lerp(a.nearArmDeg, b.nearArmDeg, t),
    farArmDeg: lerp(a.farArmDeg, b.farArmDeg, t),
    nearElbowDeg: lerp(a.nearElbowDeg ?? 0, b.nearElbowDeg ?? 0, t),
    farElbowDeg: lerp(a.farElbowDeg ?? 0, b.farElbowDeg ?? 0, t),
    nearFootBobY: lerp(a.nearFootBobY, b.nearFootBobY, t),
    farFootBobY: lerp(a.farFootBobY, b.farFootBobY, t),
    nearFootStrideX: lerp(a.nearFootStrideX, b.nearFootStrideX, t),
    farFootStrideX: lerp(a.farFootStrideX, b.farFootStrideX, t),
    nearFootPitchDeg: lerp(a.nearFootPitchDeg, b.nearFootPitchDeg, t),
    farFootPitchDeg: lerp(a.farFootPitchDeg, b.farFootPitchDeg, t),
    footForwardTuckX: lerp(a.footForwardTuckX, b.footForwardTuckX, t),
    propTiltDeg: lerp(a.propTiltDeg, b.propTiltDeg, t),
    isSitting: t < 0.5 ? a.isSitting : b.isSitting,
    ...(blendedExpr ? { expression: blendedExpr } : {}),
  };
}

export function sortKeyframes(keyframes: AnimationKeyframe[]): AnimationKeyframe[] {
  return [...keyframes].sort((a, b) => a.timeSec - b.timeSec);
}

export function snapTimeToFrame(timeSec: number, fps: number, durationSec: number): number {
  const safeFps = clamp(Math.round(fps || 12), 1, 60);
  const clamped = clamp(timeSec, 0, Math.max(0.1, durationSec));
  const frameIdx = Math.round(clamped * safeFps);
  return +clamp(frameIdx / safeFps, 0, durationSec).toFixed(3);
}

export function normalizeClipTime(clip: AnimationClip, timeSec: number): number {
  const dur = Math.max(0.1, clip.durationSec);
  if (!Number.isFinite(timeSec)) return 0;
  if (clip.loop) {
    return ((timeSec % dur) + dur) % dur;
  }
  return clamp(timeSec, 0, dur);
}

export function quantizeStopMotionTime(clip: AnimationClip, timeSec: number): number {
  const localT = normalizeClipTime(clip, timeSec);
  const safeFps = clamp(Math.round(clip.fps || 12), 1, 60);
  const stepped = Math.floor(localT * safeFps + 1e-6) / safeFps;
  return clamp(stepped, 0, clip.durationSec);
}

/** Deterministic pose evaluator for stop-motion clips (zero Math.random, handles step holds & looping) */
export function evaluateAnimationClipPose(
  clip: AnimationClip,
  timeSec: number,
  quantizeToFps = false
): StopMotionPose {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length === 0) return createNeutralStopMotionPose();
  if (kfs.length === 1) return cloneStopMotionPose(kfs[0].pose);

  const t = quantizeToFps ? quantizeStopMotionTime(clip, timeSec) : normalizeClipTime(clip, timeSec);

  if (t <= kfs[0].timeSec) {
    if (clip.loop) {
      const last = kfs[kfs.length - 1];
      const first = kfs[0];
      const wrapSpan = Math.max(0.0001, clip.durationSec - last.timeSec + first.timeSec);
      const wrapElapsed = clip.durationSec - last.timeSec + t;
      return interpolateStopMotionPose(last.pose, first.pose, wrapElapsed / wrapSpan, last.easing);
    }
    return cloneStopMotionPose(kfs[0].pose);
  }

  const last = kfs[kfs.length - 1];
  if (t >= last.timeSec) {
    if (clip.loop) {
      const first = kfs[0];
      const wrapSpan = Math.max(0.0001, clip.durationSec - last.timeSec + first.timeSec);
      const wrapElapsed = t - last.timeSec;
      return interpolateStopMotionPose(last.pose, first.pose, wrapElapsed / wrapSpan, last.easing);
    }
    return cloneStopMotionPose(last.pose);
  }

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (t >= a.timeSec && t <= b.timeSec) {
      const span = Math.max(0.0001, b.timeSec - a.timeSec);
      return interpolateStopMotionPose(a.pose, b.pose, (t - a.timeSec) / span, a.easing);
    }
  }

  return cloneStopMotionPose(last.pose);
}

export function getAdjacentKeyframes(
  clip: AnimationClip,
  timeSec: number
): { prev: AnimationKeyframe | null; next: AnimationKeyframe | null } {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length <= 1) return { prev: null, next: null };

  const t = normalizeClipTime(clip, timeSec);
  const eps = 0.008;
  let prev: AnimationKeyframe | null = null;
  let next: AnimationKeyframe | null = null;

  for (const kf of kfs) {
    if (kf.timeSec < t - eps) prev = kf;
    if (kf.timeSec > t + eps && !next) next = kf;
  }

  if (clip.loop) {
    if (!prev) prev = kfs[kfs.length - 1];
    if (!next) next = kfs[0];
  }

  if (prev && next && prev.id === next.id) {
    next = null;
  }
  return { prev, next };
}

/** Single-source-of-truth lookup for keyframe parked beneath the playhead */
export function findNearestKeyframe(
  clip: AnimationClip,
  timeSec: number,
  thresholdSec?: number
): AnimationKeyframe | null {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length === 0) return null;
  const tol = thresholdSec ?? Math.max(0.03, 0.45 / Math.max(1, clip.fps));
  let best: AnimationKeyframe | null = null;
  let bestDist = Infinity;
  for (const kf of kfs) {
    const d = Math.abs(kf.timeSec - timeSec);
    if (d <= tol && d < bestDist) {
      bestDist = d;
      best = kf;
    }
  }
  return best;
}

/** Step cleanly to the previous or next keyframe timestamp (wrapping when clip loops) */
export function getNeighborKeyframeTarget(
  clip: AnimationClip,
  timeSec: number,
  delta: -1 | 1
): AnimationKeyframe | null {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length === 0) return null;
  const eps = 0.015;
  if (delta === -1) {
    for (let i = kfs.length - 1; i >= 0; i--) {
      if (kfs[i].timeSec < timeSec - eps) return kfs[i];
    }
    return clip.loop ? kfs[kfs.length - 1] : kfs[0];
  }
  for (let i = 0; i < kfs.length; i++) {
    if (kfs[i].timeSec > timeSec + eps) return kfs[i];
  }
  return clip.loop ? kfs[0] : kfs[kfs.length - 1];
}

/** Snap dragged keyframe to FPS grid while preventing exact stacking on another keyframe */
export function nudgeFreeKeyframeTime(
  clip: AnimationClip,
  movingKfId: string,
  desiredTimeSec: number
): number {
  const dur = Math.max(0.2, clip.durationSec);
  const fps = clamp(Math.round(clip.fps || 12), 1, 60);
  const base = snapTimeToFrame(desiredTimeSec, fps, dur);
  const minGap = 1 / fps;
  const taken = clip.keyframes.filter((k) => k.id !== movingKfId).map((k) => k.timeSec);
  const isFree = (t: number) => taken.every((ot) => Math.abs(ot - t) >= minGap * 0.48);

  if (isFree(base)) return base;

  for (let step = 1; step <= Math.ceil(dur * fps); step++) {
    const right = snapTimeToFrame(base + step * minGap, fps, dur);
    if (right <= dur && isFree(right)) return right;
    const left = snapTimeToFrame(base - step * minGap, fps, dur);
    if (left >= 0 && isFree(left)) return left;
  }
  return base;
}

/** Volume-preserving squash & stretch helper (keeps felt silhouette mass consistent) */
export function applyVolumeSquash(stretchAmount: number): { squashX: number; squashY: number } {
  const squashY = clamp(+(1 + stretchAmount).toFixed(3), 0.72, 1.32);
  const squashX = clamp(+(1 / Math.sqrt(squashY)).toFixed(3), 0.72, 1.32);
  return { squashX, squashY };
}

/** Reverse keyframe order across the clip duration while shifting easing cleanly */
export function reverseClipKeyframes(clip: AnimationClip): AnimationClip {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length <= 1) return clip;
  const dur = Math.max(0.2, clip.durationSec);
  const reversed = [...kfs].reverse().map((kf, idx, arr) => {
    const nextOrigEasing = arr[idx + 1]?.easing ?? kf.easing;
    return {
      ...kf,
      timeSec: +clamp(dur - kf.timeSec, 0, dur).toFixed(3),
      easing: nextOrigEasing,
      pose: cloneStopMotionPose(kf.pose),
    };
  });
  return { ...clip, keyframes: sortKeyframes(reversed) };
}

/** Distribute keyframes evenly across duration (reserving one loop beat when looping) */
export function spaceKeyframesEvenly(clip: AnimationClip): AnimationClip {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length <= 1) return clip;
  const dur = Math.max(0.2, clip.durationSec);
  const denom = clip.loop ? kfs.length : Math.max(1, kfs.length - 1);
  const spaced = kfs.map((kf, idx) => ({
    ...kf,
    timeSec: snapTimeToFrame((idx / denom) * dur, clip.fps, dur),
    pose: cloneStopMotionPose(kf.pose),
  }));
  return { ...clip, keyframes: spaced };
}

/** Append mirrored return keyframes so a one-shot action loops smoothly back and forth */
export function buildPingPongClip(clip: AnimationClip): AnimationClip {
  const kfs = sortKeyframes(clip.keyframes);
  if (kfs.length <= 1) return clip;
  const dur = Math.max(0.2, clip.durationSec);
  const newDur = +(dur * 2).toFixed(2);
  const idBase = `${clip.id}_pp_${Date.now()}`;
  const mirroredTail = kfs
    .slice(1, -1)
    .reverse()
    .map((kf, idx) => ({
      ...kf,
      id: `${idBase}_r${idx}`,
      label: kf.label ? `${kf.label} ↩` : `R${idx + 1}`,
      timeSec: +clamp(newDur - kf.timeSec, 0, newDur).toFixed(3),
      pose: cloneStopMotionPose(kf.pose),
    }));
  const firstHalf = kfs.map((kf) => ({ ...kf, pose: cloneStopMotionPose(kf.pose) }));
  return {
    ...clip,
    name: `${clip.name} (Ping-Pong)`,
    durationSec: newDur,
    loop: true,
    keyframes: sortKeyframes([...firstHalf, ...mirroredTail]),
  };
}

export function createBlankClip(name = 'New Action', fps = 12, durationSec = 1.6): AnimationClip {
  const id = `clip_${Date.now()}_${Math.floor(durationSec * 100)}`;
  return {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id,
    name,
    description: 'Hand-sculpted stop-motion action',
    durationSec,
    fps,
    loop: true,
    isBuiltIn: false,
    keyframes: [
      {
        id: `${id}_k0`,
        timeSec: 0,
        label: 'Start',
        easing: 'smooth',
        pose: createNeutralStopMotionPose(),
      },
      {
        id: `${id}_k1`,
        timeSec: +(durationSec * 0.5).toFixed(2),
        label: 'Peak',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 6,
          squashX: 0.96,
          squashY: 1.05,
          nearArmDeg: 32,
          farArmDeg: -8,
          nearElbowDeg: 38,
          farElbowDeg: 18,
        }),
      },
    ],
  };
}

/** Bake any of the 7 built-in procedural motions straight into editable stop-motion keyframes */
export function bakeProceduralPresetToClip(
  animPreset: AnimPresetId,
  physics: CapsulePhysicsConfig,
  sampleCount = 8,
  durationSec?: number
): AnimationClip {
  const defaultDur =
    animPreset === 'Walk Waddle'
      ? 2.0 / 2.4
      : animPreset === 'Hop Turn'
        ? 1.15
        : animPreset === 'Carry Serve'
          ? 2.0 / 2.05
          : animPreset === 'Wash Sink'
            ? 2.0 / 3.0
            : animPreset === 'Sit & Sip'
              ? 2.86
              : animPreset === 'Break Rest'
                ? 2.4
                : 2.0;

  const dur = +(durationSec ?? defaultDur).toFixed(2);
  const count = clamp(Math.round(sampleCount), 2, 16);
  const id = `bake_${animPreset.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;

  const keyframes: AnimationKeyframe[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const t = +(u * dur).toFixed(3);
    const sample = sampleProceduralMotion(animPreset, t, physics);
    keyframes.push({
      id: `${id}_k${i}`,
      timeSec: t,
      label: `F${i + 1}`,
      easing: 'smooth',
      pose: clampStopMotionPose({
        hopY: +sample.hopY.toFixed(2),
        seatDropY: +sample.seatDropY.toFixed(2),
        squashX: +sample.squashX.toFixed(3),
        squashY: +sample.squashY.toFixed(3),
        bodyRollDeg: +sample.waddleRollDeg.toFixed(2),
        bodyPitchDeg: +sample.bodyPitchDeg.toFixed(2),
        headTiltDeg: +sample.headTiltDeg.toFixed(2),
        headLookX: +sample.lookOffsetX.toFixed(3),
        headLookY: +sample.lookOffsetY.toFixed(3),
        nearArmDeg: +sample.nearArmDeg.toFixed(2),
        farArmDeg: +sample.farArmDeg.toFixed(2),
        nearElbowDeg: +sample.nearElbowDeg.toFixed(2),
        farElbowDeg: +sample.farElbowDeg.toFixed(2),
        nearFootBobY: +sample.nearFootBobY.toFixed(2),
        farFootBobY: +sample.farFootBobY.toFixed(2),
        nearFootStrideX: +sample.nearFootStrideX.toFixed(2),
        farFootStrideX: +sample.farFootStrideX.toFixed(2),
        nearFootPitchDeg: +(sample.nearFootPitchRad * RAD_TO_DEG).toFixed(2),
        farFootPitchDeg: +(sample.farFootPitchRad * RAD_TO_DEG).toFixed(2),
        footForwardTuckX: +sample.footForwardTuckX.toFixed(2),
        propTiltDeg: 0,
        isSitting: sample.isSitting,
      }),
    });
  }

  return {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id,
    name: `${animPreset} (Sculpt)`,
    description: `Baked ${count} editable keyframes from ${animPreset}`,
    durationSec: dur,
    fps: 12,
    loop: true,
    isBuiltIn: false,
    keyframes,
  };
}

export const STARTER_ANIMATION_CLIPS: AnimationClip[] = [
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_friendly_wave',
    name: 'Friendly Wave',
    description: 'Bright stop-motion greeting with a bouncy shoulder wave',
    durationSec: 1.6,
    fps: 12,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'fw_0',
        timeSec: 0.0,
        label: 'Rest',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          nearArmDeg: 4,
          farArmDeg: -4,
          nearElbowDeg: 12,
          farElbowDeg: 10,
          headLookX: 0.08,
        }),
      },
      {
        id: 'fw_1',
        timeSec: 0.25,
        label: 'Lift',
        easing: 'easeOut',
        pose: createNeutralStopMotionPose({
          hopY: 5,
          squashX: 0.96,
          squashY: 1.05,
          bodyRollDeg: -4,
          headTiltDeg: 5,
          headLookX: 0.16,
          headLookY: -0.08,
          nearArmDeg: 108,
          farArmDeg: -10,
          nearElbowDeg: 56,
          farElbowDeg: 16,
          propTiltDeg: -12,
        }),
      },
      {
        id: 'fw_2',
        timeSec: 0.55,
        label: 'Wave Out',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 2.5,
          bodyRollDeg: -6,
          headTiltDeg: 7,
          headLookX: 0.18,
          nearArmDeg: 126,
          farArmDeg: -12,
          nearElbowDeg: 36,
          farElbowDeg: 18,
          propTiltDeg: 14,
        }),
      },
      {
        id: 'fw_3',
        timeSec: 0.85,
        label: 'Wave In',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 4,
          bodyRollDeg: -3,
          headTiltDeg: 4,
          headLookX: 0.14,
          nearArmDeg: 92,
          farArmDeg: -8,
          nearElbowDeg: 74,
          farElbowDeg: 14,
          propTiltDeg: -14,
        }),
      },
      {
        id: 'fw_4',
        timeSec: 1.15,
        label: 'Wave Out',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 2,
          bodyRollDeg: -5,
          headTiltDeg: 6,
          headLookX: 0.16,
          nearArmDeg: 122,
          farArmDeg: -10,
          nearElbowDeg: 42,
          farElbowDeg: 16,
          propTiltDeg: 12,
        }),
      },
    ],
  },
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_happy_bounce',
    name: 'Happy Bounce',
    description: 'Anticipation squash, joyful air stretch, and plush cushion landing',
    durationSec: 1.2,
    fps: 12,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'hb_0',
        timeSec: 0.0,
        label: 'Squash',
        easing: 'easeOut',
        pose: createNeutralStopMotionPose({
          hopY: 0,
          squashX: 1.12,
          squashY: 0.89,
          bodyPitchDeg: 4,
          nearArmDeg: -18,
          farArmDeg: -14,
          nearElbowDeg: 34,
          farElbowDeg: 30,
          headLookY: 0.16,
        }),
      },
      {
        id: 'hb_1',
        timeSec: 0.25,
        label: 'Launch',
        easing: 'easeOut',
        pose: createNeutralStopMotionPose({
          hopY: 20,
          squashX: 0.91,
          squashY: 1.12,
          bodyPitchDeg: -2,
          nearArmDeg: 72,
          farArmDeg: 62,
          nearElbowDeg: 28,
          farElbowDeg: 24,
          nearFootBobY: 11,
          farFootBobY: 13,
          nearFootPitchDeg: -20,
          farFootPitchDeg: -18,
          headLookY: -0.18,
        }),
      },
      {
        id: 'hb_2',
        timeSec: 0.55,
        label: 'Apex',
        easing: 'easeIn',
        pose: createNeutralStopMotionPose({
          hopY: 24,
          squashX: 0.98,
          squashY: 1.03,
          bodyRollDeg: 5,
          headTiltDeg: -6,
          nearArmDeg: 95,
          farArmDeg: 85,
          nearElbowDeg: 46,
          farElbowDeg: 42,
          nearFootBobY: 13,
          farFootBobY: 9,
          nearFootStrideX: -5,
          farFootStrideX: 5,
        }),
      },
      {
        id: 'hb_3',
        timeSec: 0.85,
        label: 'Land',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 0,
          squashX: 1.14,
          squashY: 0.86,
          bodyRollDeg: -3,
          nearArmDeg: -16,
          farArmDeg: -12,
          nearElbowDeg: 32,
          farElbowDeg: 28,
          headLookY: 0.14,
        }),
      },
    ],
  },
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_quick_bow',
    name: 'Quick Bow',
    description: 'Polite café greeting with warm forward tilt and tucked feet',
    durationSec: 1.5,
    fps: 10,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'qb_0',
        timeSec: 0.0,
        label: 'Ready',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({ headLookX: 0.1 }),
      },
      {
        id: 'qb_1',
        timeSec: 0.4,
        label: 'Bow',
        easing: 'step',
        pose: createNeutralStopMotionPose({
          seatDropY: 4,
          squashX: 1.05,
          squashY: 0.94,
          bodyPitchDeg: 14,
          bodyRollDeg: 5,
          headTiltDeg: 12,
          headLookY: 0.35,
          nearArmDeg: 28,
          farArmDeg: 24,
          nearElbowDeg: 42,
          farElbowDeg: 38,
          footForwardTuckX: 2,
        }),
      },
      {
        id: 'qb_2',
        timeSec: 0.95,
        label: 'Hold',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          seatDropY: 4,
          squashX: 1.05,
          squashY: 0.94,
          bodyPitchDeg: 14,
          bodyRollDeg: 5,
          headTiltDeg: 12,
          headLookY: 0.35,
          nearArmDeg: 28,
          farArmDeg: 24,
          nearElbowDeg: 42,
          farElbowDeg: 38,
          footForwardTuckX: 2,
        }),
      },
      {
        id: 'qb_3',
        timeSec: 1.25,
        label: 'Rise',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 3,
          squashX: 0.97,
          squashY: 1.03,
          headTiltDeg: -4,
          nearArmDeg: 14,
          farArmDeg: 8,
          nearElbowDeg: 18,
          farElbowDeg: 12,
        }),
      },
    ],
  },
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_stopmo_sip',
    name: 'Stop-Mo Sip',
    description: 'Stepped claymation hold cycle for cozy seated coffee breaks',
    durationSec: 2.0,
    fps: 8,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'ss_0',
        timeSec: 0.0,
        label: 'Seated',
        easing: 'step',
        pose: createNeutralStopMotionPose({
          isSitting: true,
          seatDropY: 10.5,
          squashX: 1.04,
          squashY: 0.96,
          footForwardTuckX: 9.5,
          nearArmDeg: 18,
          farArmDeg: 14,
          nearElbowDeg: 28,
          farElbowDeg: 24,
          nearFootBobY: 1.5,
          farFootBobY: 1.5,
          headLookX: 0.1,
        }),
      },
      {
        id: 'ss_1',
        timeSec: 0.5,
        label: 'Lift Mug',
        easing: 'step',
        pose: createNeutralStopMotionPose({
          isSitting: true,
          seatDropY: 10.5,
          squashX: 1.03,
          squashY: 0.97,
          footForwardTuckX: 9.5,
          bodyPitchDeg: 3,
          headTiltDeg: 4,
          nearArmDeg: 42,
          farArmDeg: 14,
          nearElbowDeg: 62,
          farElbowDeg: 26,
          nearFootBobY: 1.5,
          farFootBobY: 1.5,
          propTiltDeg: -16,
          headLookY: -0.05,
        }),
      },
      {
        id: 'ss_2',
        timeSec: 1.0,
        label: 'Sip',
        easing: 'step',
        pose: createNeutralStopMotionPose({
          isSitting: true,
          seatDropY: 11,
          squashX: 1.06,
          squashY: 0.94,
          footForwardTuckX: 10,
          bodyPitchDeg: 4,
          bodyRollDeg: -3,
          headTiltDeg: 6,
          nearArmDeg: 52,
          farArmDeg: 16,
          nearElbowDeg: 82,
          farElbowDeg: 28,
          nearFootBobY: 2.5,
          farFootBobY: 1.5,
          propTiltDeg: -28,
          headLookY: -0.14,
        }),
      },
      {
        id: 'ss_3',
        timeSec: 1.5,
        label: 'Satisfied',
        easing: 'step',
        pose: createNeutralStopMotionPose({
          isSitting: true,
          seatDropY: 10.5,
          squashX: 1.02,
          squashY: 0.98,
          footForwardTuckX: 9.5,
          bodyRollDeg: 2,
          headTiltDeg: -4,
          nearArmDeg: 22,
          farArmDeg: 14,
          nearElbowDeg: 32,
          farElbowDeg: 24,
          nearFootBobY: 1.5,
          farFootBobY: 1.5,
          headLookX: 0.14,
        }),
      },
    ],
  },
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_double_take',
    name: 'Expressive Double-Take',
    description: 'Curious glance, startled recoil with curved spine, then skeptical side-eye',
    durationSec: 2.2,
    fps: 12,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'dt_0',
        timeSec: 0.0,
        label: 'Curious',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          bodyPitchDeg: 4,
          headTiltDeg: 9,
          headLookX: 0.22,
          nearArmDeg: 18,
          farArmDeg: -6,
          nearElbowDeg: 24,
          farElbowDeg: 12,
          expression: EXPRESSION_PRESET_BY_ID.curious_tilt.config,
        }),
      },
      {
        id: 'dt_1',
        timeSec: 0.55,
        label: 'Gasp Jolt',
        easing: 'easeOut',
        pose: createNeutralStopMotionPose({
          hopY: 11,
          squashX: 0.92,
          squashY: 1.1,
          bodyRollDeg: -7,
          bodyPitchDeg: -8,
          headTiltDeg: -6,
          headLookX: -0.1,
          headLookY: -0.15,
          nearArmDeg: 66,
          farArmDeg: 58,
          nearElbowDeg: 74,
          farElbowDeg: 68,
          nearFootBobY: 6,
          farFootBobY: 7,
          expression: EXPRESSION_PRESET_BY_ID.startled_gasp.config,
        }),
      },
      {
        id: 'dt_2',
        timeSec: 1.25,
        label: 'Side-Eye',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 0,
          squashX: 1.04,
          squashY: 0.96,
          bodyRollDeg: -4,
          bodyPitchDeg: -5,
          headTiltDeg: -8,
          headLookX: -0.45,
          nearArmDeg: -10,
          farArmDeg: 12,
          nearElbowDeg: 38,
          farElbowDeg: 32,
          expression: EXPRESSION_PRESET_BY_ID.skeptical_sideeye.config,
        }),
      },
      {
        id: 'dt_3',
        timeSec: 1.85,
        label: 'Warm Settle',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          headLookX: 0.08,
          nearArmDeg: 6,
          farArmDeg: -4,
          nearElbowDeg: 12,
          farElbowDeg: 8,
          expression: EXPRESSION_PRESET_BY_ID.neutral_cozy.config,
        }),
      },
    ],
  },
  {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'starter_cozy_sigh',
    name: 'Cozy Sigh & Smile',
    description: 'Deep chest inhale, slumped exhale with sigh cloud, then warm blissful recover',
    durationSec: 2.4,
    fps: 12,
    loop: true,
    isBuiltIn: true,
    keyframes: [
      {
        id: 'cs_0',
        timeSec: 0.0,
        label: 'Inhale',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 2.5,
          squashX: 1.03,
          squashY: 1.04,
          bodyPitchDeg: -4,
          headTiltDeg: -5,
          headLookY: -0.18,
          nearArmDeg: 16,
          farArmDeg: 14,
          nearElbowDeg: 28,
          farElbowDeg: 24,
          expression: {
            ...EXPRESSION_PRESET_BY_ID.neutral_cozy.config,
            eyeOpenLeft: 0.55,
            eyeOpenRight: 0.55,
            chestPuff: 0.72,
            shoulderShrug: 0.48,
            spineBend: -0.28,
            headBob: 0.32,
          },
        }),
      },
      {
        id: 'cs_1',
        timeSec: 0.75,
        label: 'Heavy Sigh',
        easing: 'easeOut',
        pose: createNeutralStopMotionPose({
          seatDropY: 4.5,
          squashX: 1.07,
          squashY: 0.92,
          bodyPitchDeg: 7,
          headTiltDeg: 8,
          headLookY: 0.22,
          nearArmDeg: -10,
          farArmDeg: -12,
          nearElbowDeg: 12,
          farElbowDeg: 10,
          expression: EXPRESSION_PRESET_BY_ID.heavy_sigh.config,
        }),
      },
      {
        id: 'cs_2',
        timeSec: 1.55,
        label: 'Blissful',
        easing: 'smooth',
        pose: createNeutralStopMotionPose({
          hopY: 1,
          squashX: 1.0,
          squashY: 1.01,
          bodyRollDeg: 3,
          headTiltDeg: -6,
          nearArmDeg: 28,
          farArmDeg: -6,
          nearElbowDeg: 46,
          farElbowDeg: 16,
          expression: EXPRESSION_PRESET_BY_ID.blissful_sip.config,
        }),
      },
    ],
  },
];

export function exportActionIdSlug(name: string): string {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return clean || 'action';
}

export function buildSingleClipPayload(clip: AnimationClip): AnimationClip {
  return {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: clip.id,
    name: clip.name,
    description: clip.description,
    durationSec: +Math.max(0.2, clip.durationSec).toFixed(3),
    fps: clamp(Math.round(clip.fps), 1, 60),
    loop: Boolean(clip.loop),
    keyframes: sortKeyframes(clip.keyframes).map((kf) => ({
      id: kf.id,
      timeSec: +clamp(kf.timeSec, 0, clip.durationSec).toFixed(3),
      label: kf.label,
      easing: kf.easing,
      pose: clampStopMotionPose(kf.pose),
    })),
  };
}

export function buildAnimationSheetPayload(clips: AnimationClip[]): AnimationSheetPayload {
  return {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    exportedFrom: 'Hearth & Roast Style 4 Capsule Rig Studio',
    clips: clips.map(buildSingleClipPayload),
  };
}

function hydrateClip(raw: unknown, idx: number): AnimationClip {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid animation clip at index ${idx}.`);
  }
  const obj = raw as Partial<AnimationClip>;
  if (obj.schemaVersion !== ANIMATION_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported animation schemaVersion "${String(obj.schemaVersion)}". Expected "${ANIMATION_SCHEMA_VERSION}".`
    );
  }
  if (!Array.isArray(obj.keyframes) || obj.keyframes.length === 0) {
    throw new Error(`Animation clip "${obj.name ?? idx}" must contain at least one keyframe.`);
  }
  const durationSec =
    typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec)
      ? clamp(obj.durationSec, 0.2, 20)
      : 1.6;
  const fps =
    typeof obj.fps === 'number' && Number.isFinite(obj.fps) ? clamp(Math.round(obj.fps), 1, 60) : 12;

  const validEasings = new Set<KeyframeEasing>(['step', 'linear', 'smooth', 'easeIn', 'easeOut']);
  const keyframes = sortKeyframes(
    obj.keyframes.map((kf, kIdx) => {
      const k = kf as Partial<AnimationKeyframe>;
      return {
        id: typeof k.id === 'string' && k.id ? k.id : `imp_kf_${Date.now()}_${kIdx}`,
        timeSec:
          typeof k.timeSec === 'number' && Number.isFinite(k.timeSec)
            ? clamp(k.timeSec, 0, durationSec)
            : 0,
        label: typeof k.label === 'string' ? k.label : undefined,
        easing: k.easing && validEasings.has(k.easing) ? k.easing : 'smooth',
        pose: clampStopMotionPose(k.pose ?? {}),
      };
    })
  );

  return {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: typeof obj.id === 'string' && obj.id ? obj.id : `imp_clip_${Date.now()}_${idx}`,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : `Imported Action ${idx + 1}`,
    description: typeof obj.description === 'string' ? obj.description : undefined,
    durationSec,
    fps,
    loop: typeof obj.loop === 'boolean' ? obj.loop : true,
    isBuiltIn: false,
    keyframes,
  };
}

/** Accepts either a single style4-anim-v1 clip OR a full AnimationSheetPayload JSON */
export function parseAnimationSheetJson(text: string): AnimationClip[] {
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Animation JSON must be an object.');
  }
  const obj = parsed as Partial<AnimationSheetPayload> & Partial<AnimationClip>;
  if (obj.schemaVersion !== ANIMATION_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported animation schemaVersion "${String(obj.schemaVersion)}". Expected "${ANIMATION_SCHEMA_VERSION}".`
    );
  }
  if (Array.isArray(obj.clips)) {
    if (obj.clips.length === 0) {
      throw new Error('Animation sheet JSON contains zero clips.');
    }
    return obj.clips.map((c, idx) => hydrateClip(c, idx));
  }
  return [hydrateClip(obj, 0)];
}
