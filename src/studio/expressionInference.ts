/**
 * Hearth & Roast Studio — Advanced Expression Inference & Second-Order Spring Acting Solver
 *
 * Pure, deterministic, zero-DOM / zero-Math.random() real-time acting inference layer.
 * Sits between discrete ExpressionConfig targets and CapsuleEvaluatedFrame to deliver:
 *   1. Staggered biological lead / follow-through spring dynamics:
 *      Eyes & Gaze lead -> Brows & Mouth follow -> Spine/Chest/Shoulders/Arms settle with wool weight
 *      -> Blush & Eye Moisture bloom organically.
 *   2. Involuntary transition blinks that mask discrete eyeShape / mouthShape swaps at peak lid closure
 *      (bypassed on sudden wide-eyed startle so gasps snap open cleanly).
 *   3. Contextual micro-expression inference:
 *      - Lid-gaze coupling (looking down droops upper lids; looking up lifts lids & brows)
 *      - Duchenne smile coupling (warm smiles naturally lift lower cheeks & eye squint)
 *      - Gaze-to-posture contrapposto (sideways look subtly twists shoulders & shifts headBob)
 *      - Animation-state contextual modulation (Carry Serve, Wash Sink, Sit & Sip, Break Rest)
 */

import { DEFAULT_EXPRESSION, evaluateExpressionFrame } from './expressionEngine';
import type {
  AnimPresetId,
  EvaluatedExpressionFrame,
  ExpressionConfig,
  ExpressionEyeShape,
  ExpressionMouthShape,
  ExpressionTellId,
  InferenceSmoothingMode,
} from './types';

function clampNum(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export interface InferenceModeSpec {
  id: InferenceSmoothingMode;
  label: string;
  shortLabel: string;
  desc: string;
  /** Eye & gaze spring stiffness / damping (fastest group — eyes lead!) */
  eyeStiff: number;
  eyeDamp: number;
  /** Brow & mouth spring stiffness / damping (mid group — lively follow-through) */
  faceStiff: number;
  faceDamp: number;
  /** Spine, chest, shoulders, arms & headBob (slowest weighty felted-wool inertia) */
  bodyStiff: number;
  bodyDamp: number;
  /** Exponential bloom rate (1/s) for blush & emotional eye moisture */
  bloomRate: number;
  /** Transition blink duration in seconds */
  blinkDurSec: number;
}

export const INFERENCE_SMOOTHING_MODES: Record<InferenceSmoothingMode, InferenceModeSpec> = {
  instant: {
    id: 'instant',
    label: 'Instant Snap',
    shortLabel: 'Instant',
    desc: 'Zero spring lag (ideal for frame-exact stop-motion keyframing)',
    eyeStiff: 1000,
    eyeDamp: 100,
    faceStiff: 1000,
    faceDamp: 100,
    bodyStiff: 1000,
    bodyDamp: 100,
    bloomRate: 100,
    blinkDurSec: 0,
  },
  responsive: {
    id: 'responsive',
    label: 'Snappy Gameplay',
    shortLabel: 'Snappy',
    desc: 'Crisp ~0.18s reaction curve tuned for live café simulation',
    eyeStiff: 340,
    eyeDamp: 30,
    faceStiff: 220,
    faceDamp: 23,
    bodyStiff: 120,
    bodyDamp: 17.5,
    bloomRate: 6.2,
    blinkDurSec: 0.145,
  },
  natural: {
    id: 'natural',
    label: 'Natural Acting',
    shortLabel: 'Natural',
    desc: 'Organic staggered lead/follow-through with involuntary transition blinks',
    eyeStiff: 220,
    eyeDamp: 24,
    faceStiff: 130,
    faceDamp: 17.5,
    bodyStiff: 64,
    bodyDamp: 13.0,
    bloomRate: 3.4,
    blinkDurSec: 0.175,
  },
  cinematic: {
    id: 'cinematic',
    label: 'Cinematic Plush',
    shortLabel: 'Cinema',
    desc: 'Lush weighty follow-through, gentle overshoot & slow emotional blush bloom',
    eyeStiff: 135,
    eyeDamp: 18.5,
    faceStiff: 78,
    faceDamp: 13.2,
    bodyStiff: 36,
    bodyDamp: 9.6,
    bloomRate: 1.9,
    blinkDurSec: 0.21,
  },
};

export const INFERENCE_SMOOTHING_OPTIONS: InferenceModeSpec[] = [
  INFERENCE_SMOOTHING_MODES.instant,
  INFERENCE_SMOOTHING_MODES.responsive,
  INFERENCE_SMOOTHING_MODES.natural,
  INFERENCE_SMOOTHING_MODES.cinematic,
];

interface SpringScalar {
  value: number;
  velocity: number;
}

export interface ExpressionInferenceState {
  initialized: boolean;
  // Group 1: Eyes & Gaze (fastest)
  eyeOpenLeft: SpringScalar;
  eyeOpenRight: SpringScalar;
  eyeSquint: SpringScalar;
  pupilScale: SpringScalar;
  gazeX: SpringScalar;
  gazeY: SpringScalar;
  // Group 2: Brows, Mouth & Cheeks (mid-fast)
  browLeftHeight: SpringScalar;
  browRightHeight: SpringScalar;
  browLeftTilt: SpringScalar;
  browRightTilt: SpringScalar;
  browFurrow: SpringScalar;
  mouthCurve: SpringScalar;
  mouthOpen: SpringScalar;
  mouthWidth: SpringScalar;
  mouthSkew: SpringScalar;
  mouthPucker: SpringScalar;
  cheekPuff: SpringScalar;
  // Group 3: Plush Body-Language (weighty wool follow-through)
  spineBend: SpringScalar;
  chestPuff: SpringScalar;
  shoulderShrug: SpringScalar;
  shoulderTwist: SpringScalar;
  armCurveNear: SpringScalar;
  armCurveFar: SpringScalar;
  headBob: SpringScalar;
  bodyTilt: SpringScalar;
  armRaiseNear: SpringScalar;
  armRaiseFar: SpringScalar;
  postureSquash: SpringScalar;
  // Group 4: Organic Emotional Bloom (slow exponential)
  blushIntensity: number;
  eyeMoisture: number;
  // Discrete shapes masked cleanly across transition blinks
  activeEyeShape: ExpressionEyeShape;
  activeMouthShape: ExpressionMouthShape;
  activeTellId: ExpressionTellId;
  // Involuntary transition blink state
  transitionBlinkTimer: number;
  transitionBlinkDuration: number;
  // Last target snapshot for detecting expressive beat jumps
  lastPresetSignature: string;
  lastTargetGazeX: number;
  lastTargetMouthCurve: number;
  lastTargetBrowH: number;
}

function mkScalar(v: number): SpringScalar {
  return { value: v, velocity: 0 };
}

function stepSecondOrder(
  ch: SpringScalar,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  minVal: number,
  maxVal: number
): void {
  const safeDt = clampNum(dt, 0.0005, 0.05);
  const substeps = 2;
  const h = safeDt / substeps;
  for (let i = 0; i < substeps; i++) {
    const accel = (target - ch.value) * stiffness - ch.velocity * damping;
    ch.velocity += accel * h;
    ch.value += ch.velocity * h;
  }
  if (ch.value < minVal) {
    ch.value = minVal;
    if (ch.velocity < 0) ch.velocity *= -0.15;
  } else if (ch.value > maxVal) {
    ch.value = maxVal;
    if (ch.velocity > 0) ch.velocity *= -0.15;
  }
}

function stepBloom(curr: number, target: number, rate: number, dt: number): number {
  const alpha = 1 - Math.exp(-rate * clampNum(dt, 0.0005, 0.05));
  return curr + (target - curr) * alpha;
}

function evalTransitionBlinkPulse(timer: number, duration: number): number {
  if (duration <= 0 || timer <= 0 || timer >= duration) return 0;
  const peakFrac = 0.42;
  const u = timer / duration;
  if (u < peakFrac) {
    const k = u / peakFrac;
    return k * k;
  }
  const k = (u - peakFrac) / (1 - peakFrac);
  return 1 - k * (2 - k);
}

function snapStateToFrame(
  state: ExpressionInferenceState,
  frame: EvaluatedExpressionFrame,
  signature: string
): void {
  const setS = (s: SpringScalar, v: number) => {
    s.value = v;
    s.velocity = 0;
  };
  setS(state.eyeOpenLeft, frame.eyeOpenLeft);
  setS(state.eyeOpenRight, frame.eyeOpenRight);
  setS(state.eyeSquint, frame.eyeSquint);
  setS(state.pupilScale, frame.pupilScale);
  setS(state.gazeX, frame.gazeX);
  setS(state.gazeY, frame.gazeY);
  setS(state.browLeftHeight, frame.browLeftHeight);
  setS(state.browRightHeight, frame.browRightHeight);
  setS(state.browLeftTilt, frame.browLeftTilt);
  setS(state.browRightTilt, frame.browRightTilt);
  setS(state.browFurrow, frame.browFurrow);
  setS(state.mouthCurve, frame.mouthCurve);
  setS(state.mouthOpen, frame.mouthOpen);
  setS(state.mouthWidth, frame.mouthWidth);
  setS(state.mouthSkew, frame.mouthSkew);
  setS(state.mouthPucker, frame.mouthPucker);
  setS(state.cheekPuff, frame.cheekPuff);
  setS(state.spineBend, frame.spineBend);
  setS(state.chestPuff, frame.chestPuff);
  setS(state.shoulderShrug, frame.shoulderShrug);
  setS(state.shoulderTwist, frame.shoulderTwist);
  setS(state.armCurveNear, frame.armCurveNear);
  setS(state.armCurveFar, frame.armCurveFar);
  setS(state.headBob, frame.headBob);
  setS(state.bodyTilt, frame.bodyTilt);
  setS(state.armRaiseNear, frame.armRaiseNear);
  setS(state.armRaiseFar, frame.armRaiseFar);
  setS(state.postureSquash, frame.postureSquash);
  state.blushIntensity = frame.blushIntensity;
  state.eyeMoisture = frame.eyeMoisture;
  state.activeEyeShape = frame.eyeShape;
  state.activeMouthShape = frame.mouthShape;
  state.activeTellId = frame.tellId;
  state.transitionBlinkTimer = 0;
  state.transitionBlinkDuration = 0;
  state.lastPresetSignature = signature;
  state.lastTargetGazeX = frame.gazeX;
  state.lastTargetMouthCurve = frame.mouthCurve;
  state.lastTargetBrowH = (frame.browLeftHeight + frame.browRightHeight) * 0.5;
  state.initialized = true;
}

export function createExpressionInferenceState(
  initial?: ExpressionConfig | null
): ExpressionInferenceState {
  const cfg = initial ?? DEFAULT_EXPRESSION;
  const base = evaluateExpressionFrame(cfg, 0, 'Idle', true);
  const state: ExpressionInferenceState = {
    initialized: false,
    eyeOpenLeft: mkScalar(base.eyeOpenLeft),
    eyeOpenRight: mkScalar(base.eyeOpenRight),
    eyeSquint: mkScalar(base.eyeSquint),
    pupilScale: mkScalar(base.pupilScale),
    gazeX: mkScalar(base.gazeX),
    gazeY: mkScalar(base.gazeY),
    browLeftHeight: mkScalar(base.browLeftHeight),
    browRightHeight: mkScalar(base.browRightHeight),
    browLeftTilt: mkScalar(base.browLeftTilt),
    browRightTilt: mkScalar(base.browRightTilt),
    browFurrow: mkScalar(base.browFurrow),
    mouthCurve: mkScalar(base.mouthCurve),
    mouthOpen: mkScalar(base.mouthOpen),
    mouthWidth: mkScalar(base.mouthWidth),
    mouthSkew: mkScalar(base.mouthSkew),
    mouthPucker: mkScalar(base.mouthPucker),
    cheekPuff: mkScalar(base.cheekPuff),
    spineBend: mkScalar(base.spineBend),
    chestPuff: mkScalar(base.chestPuff),
    shoulderShrug: mkScalar(base.shoulderShrug),
    shoulderTwist: mkScalar(base.shoulderTwist),
    armCurveNear: mkScalar(base.armCurveNear),
    armCurveFar: mkScalar(base.armCurveFar),
    headBob: mkScalar(base.headBob),
    bodyTilt: mkScalar(base.bodyTilt),
    armRaiseNear: mkScalar(base.armRaiseNear),
    armRaiseFar: mkScalar(base.armRaiseFar),
    postureSquash: mkScalar(base.postureSquash),
    blushIntensity: base.blushIntensity,
    eyeMoisture: base.eyeMoisture,
    activeEyeShape: base.eyeShape,
    activeMouthShape: base.mouthShape,
    activeTellId: base.tellId,
    transitionBlinkTimer: 0,
    transitionBlinkDuration: 0,
    lastPresetSignature: `${cfg.presetId}|${cfg.eyeShape}|${cfg.mouthShape}`,
    lastTargetGazeX: base.gazeX,
    lastTargetMouthCurve: base.mouthCurve,
    lastTargetBrowH: (base.browLeftHeight + base.browRightHeight) * 0.5,
  };
  if (initial) {
    state.initialized = true;
  }
  return state;
}

/**
 * Advances the expression inference solver by `dt` seconds and emits an organic,
 * frame-rate-independent EvaluatedExpressionFrame ready for evaluateCapsuleRig().
 */
export function stepExpressionInference(
  state: ExpressionInferenceState,
  targetConfig: ExpressionConfig | undefined | null,
  animState: AnimPresetId,
  phaseSec: number,
  dt: number,
  modeOverride?: InferenceSmoothingMode,
  staticPoseOnly = false
): EvaluatedExpressionFrame {
  const cfg = targetConfig ?? DEFAULT_EXPRESSION;
  const mode: InferenceSmoothingMode = modeOverride ?? cfg.inferenceMode ?? 'natural';
  const spec = INFERENCE_SMOOTHING_MODES[mode] ?? INFERENCE_SMOOTHING_MODES.natural;

  // Evaluate raw target without blink baked in (blink is composited after spring integration)
  const rawBase = evaluateExpressionFrame(
    { ...cfg, autoBlink: false },
    phaseSec,
    animState,
    staticPoseOnly
  );
  const rawWithBlink = evaluateExpressionFrame(cfg, phaseSec, animState, staticPoseOnly);
  const signature = `${cfg.presetId}|${cfg.eyeShape}|${cfg.mouthShape}`;

  if (staticPoseOnly || mode === 'instant' || !state.initialized) {
    snapStateToFrame(state, rawBase, signature);
    return rawWithBlink;
  }

  const safeDt = clampNum(dt, 0.0005, 0.05);

  // Detect meaningful expressive transitions to fire an involuntary natural transition blink
  const shapeChanged =
    rawBase.eyeShape !== state.activeEyeShape || rawBase.mouthShape !== state.activeMouthShape;
  const avgBrowTarget = (rawBase.browLeftHeight + rawBase.browRightHeight) * 0.5;
  const bigShift =
    Math.abs(rawBase.gazeX - state.lastTargetGazeX) * 0.8 +
      Math.abs(rawBase.mouthCurve - state.lastTargetMouthCurve) * 0.65 +
      Math.abs(avgBrowTarget - state.lastTargetBrowH) * 0.55 >
    0.72;
  const isSuddenShock = rawBase.eyeShape === 'wide' || rawBase.eyeOpenLeft > 1.24;

  if ((shapeChanged || (bigShift && signature !== state.lastPresetSignature)) && spec.blinkDurSec > 0) {
    if (isSuddenShock) {
      // Shock / startle snaps open immediately without blinking
      state.activeEyeShape = rawBase.eyeShape;
      state.activeMouthShape = rawBase.mouthShape;
      state.transitionBlinkTimer = 0;
      state.transitionBlinkDuration = 0;
    } else if (state.transitionBlinkDuration <= 0) {
      state.transitionBlinkTimer = 0.0001;
      state.transitionBlinkDuration = spec.blinkDurSec;
    }
  }

  state.lastPresetSignature = signature;
  state.lastTargetGazeX = rawBase.gazeX;
  state.lastTargetMouthCurve = rawBase.mouthCurve;
  state.lastTargetBrowH = avgBrowTarget;

  // Advance involuntary transition blink and swap discrete topologies cleanly at peak closure
  let transitionBlink = 0;
  if (state.transitionBlinkDuration > 0) {
    state.transitionBlinkTimer += safeDt;
    transitionBlink = evalTransitionBlinkPulse(
      state.transitionBlinkTimer,
      state.transitionBlinkDuration
    );
    if (state.transitionBlinkTimer >= state.transitionBlinkDuration * 0.38) {
      state.activeEyeShape = rawBase.eyeShape;
      state.activeMouthShape = rawBase.mouthShape;
    }
    if (state.transitionBlinkTimer >= state.transitionBlinkDuration) {
      state.transitionBlinkTimer = 0;
      state.transitionBlinkDuration = 0;
      state.activeEyeShape = rawBase.eyeShape;
      state.activeMouthShape = rawBase.mouthShape;
    }
  } else {
    state.activeEyeShape = rawBase.eyeShape;
    state.activeMouthShape = rawBase.mouthShape;
  }
  state.activeTellId = rawBase.tellId;

  // Group 1: Eyes & Gaze (fastest biological lead)
  stepSecondOrder(state.eyeOpenLeft, rawBase.eyeOpenLeft, spec.eyeStiff, spec.eyeDamp, safeDt, 0, 1.38);
  stepSecondOrder(state.eyeOpenRight, rawBase.eyeOpenRight, spec.eyeStiff, spec.eyeDamp, safeDt, 0, 1.38);
  stepSecondOrder(state.eyeSquint, rawBase.eyeSquint, spec.eyeStiff * 0.85, spec.eyeDamp, safeDt, 0, 1);
  stepSecondOrder(state.pupilScale, rawBase.pupilScale, spec.eyeStiff * 0.9, spec.eyeDamp, safeDt, 0.45, 1.45);
  stepSecondOrder(state.gazeX, rawBase.gazeX, spec.eyeStiff * 1.08, spec.eyeDamp * 1.04, safeDt, -1, 1);
  stepSecondOrder(state.gazeY, rawBase.gazeY, spec.eyeStiff * 1.08, spec.eyeDamp * 1.04, safeDt, -1, 1);

  // Group 2: Brows, Mouth & Cheeks (mid-fast expressive follow-through)
  stepSecondOrder(state.browLeftHeight, rawBase.browLeftHeight, spec.faceStiff, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.browRightHeight, rawBase.browRightHeight, spec.faceStiff, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.browLeftTilt, rawBase.browLeftTilt, spec.faceStiff, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.browRightTilt, rawBase.browRightTilt, spec.faceStiff, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.browFurrow, rawBase.browFurrow, spec.faceStiff * 0.85, spec.faceDamp, safeDt, 0, 1);
  stepSecondOrder(state.mouthCurve, rawBase.mouthCurve, spec.faceStiff, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.mouthOpen, rawBase.mouthOpen, spec.faceStiff * 1.08, spec.faceDamp, safeDt, 0, 1);
  stepSecondOrder(state.mouthWidth, rawBase.mouthWidth, spec.faceStiff * 0.92, spec.faceDamp, safeDt, 0.45, 1.45);
  stepSecondOrder(state.mouthSkew, rawBase.mouthSkew, spec.faceStiff * 0.92, spec.faceDamp, safeDt, -1, 1);
  stepSecondOrder(state.mouthPucker, rawBase.mouthPucker, spec.faceStiff * 0.9, spec.faceDamp, safeDt, 0, 1);
  stepSecondOrder(state.cheekPuff, rawBase.cheekPuff, spec.faceStiff * 0.8, spec.faceDamp, safeDt, -0.3, 1.0);

  // Group 3: Plush Body-Language (weighty felted-wool inertia)
  stepSecondOrder(state.spineBend, rawBase.spineBend, spec.bodyStiff, spec.bodyDamp, safeDt, -1.1, 1.1);
  stepSecondOrder(state.chestPuff, rawBase.chestPuff, spec.bodyStiff, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.shoulderShrug, rawBase.shoulderShrug, spec.bodyStiff * 1.12, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.shoulderTwist, rawBase.shoulderTwist, spec.bodyStiff * 1.05, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.armCurveNear, rawBase.armCurveNear, spec.bodyStiff * 1.18, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.armCurveFar, rawBase.armCurveFar, spec.bodyStiff * 1.18, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.headBob, rawBase.headBob, spec.bodyStiff * 1.25, spec.bodyDamp * 1.02, safeDt, -1, 1);
  stepSecondOrder(state.bodyTilt, rawBase.bodyTilt, spec.bodyStiff * 0.96, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.armRaiseNear, rawBase.armRaiseNear, spec.bodyStiff * 1.24, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.armRaiseFar, rawBase.armRaiseFar, spec.bodyStiff * 1.24, spec.bodyDamp, safeDt, -1, 1);
  stepSecondOrder(state.postureSquash, rawBase.postureSquash, spec.bodyStiff * 1.08, spec.bodyDamp, safeDt, -1, 1);

  // Group 4: Organic Blush & Eye Moisture Bloom
  state.blushIntensity = stepBloom(state.blushIntensity, rawBase.blushIntensity, spec.bloomRate, safeDt);
  state.eyeMoisture = stepBloom(state.eyeMoisture, rawBase.eyeMoisture, spec.bloomRate * 0.9, safeDt);

  // Contextual micro-expression inference couplings:
  // 1. Lid-gaze coupling (looking down droops upper lid gently; looking up lifts lid & brows)
  const gX = state.gazeX.value;
  const gY = state.gazeY.value;
  const lidGazeDelta = gY > 0 ? -gY * 0.16 : -gY * 0.08;
  const browGazeLift = gY < 0 ? -gY * 0.11 : -gY * 0.05;

  // 2. Duchenne smile-to-cheek coupling (warm smiles naturally push lower cheeks & subtle squint)
  const smileBoost = Math.max(0, state.mouthCurve.value - 0.35) * 0.22;
  const inferredCheekPuff = clampNum(state.cheekPuff.value + smileBoost * 0.55, -0.3, 1.0);
  const inferredSquint = clampNum(state.eyeSquint.value + smileBoost * 0.32, 0, 1);

  // 3. Gaze-to-posture contrapposto (sideways gaze adds subtle natural shoulder twist)
  const inferredTwist = clampNum(state.shoulderTwist.value + gX * 0.09, -1, 1);
  const inferredHeadBob = clampNum(state.headBob.value - gY * 0.08, -1, 1);

  // 4. Composite organic auto-blink + involuntary transition blink
  const combinedBlink = clampNum(
    Math.max(rawWithBlink.blinkWeight, transitionBlink),
    0,
    1
  );
  const eyeOpenLeft = clampNum(
    (state.eyeOpenLeft.value + lidGazeDelta) * (1 - combinedBlink * 0.96),
    0,
    1.35
  );
  const eyeOpenRight = clampNum(
    (state.eyeOpenRight.value + lidGazeDelta) * (1 - combinedBlink * 0.96),
    0,
    1.35
  );

  // 5. Subtle breath anticipation coupled to sudden chest velocity
  const breathSwell = clampNum(
    rawBase.breathSwell + state.chestPuff.velocity * 0.004,
    -0.09,
    0.09
  );

  return {
    liveFaceEnabled: cfg.liveFaceEnabled,
    eyeOpenLeft,
    eyeOpenRight,
    blinkWeight: combinedBlink,
    eyeSquint: inferredSquint,
    eyeShape: state.activeEyeShape,
    pupilScale: clampNum(state.pupilScale.value, 0.45, 1.45),
    gazeX: clampNum(gX, -1, 1),
    gazeY: clampNum(gY, -1, 1),
    browLeftHeight: clampNum(state.browLeftHeight.value + browGazeLift, -1, 1),
    browRightHeight: clampNum(state.browRightHeight.value + browGazeLift, -1, 1),
    browLeftTilt: clampNum(state.browLeftTilt.value, -1, 1),
    browRightTilt: clampNum(state.browRightTilt.value, -1, 1),
    browFurrow: clampNum(state.browFurrow.value, 0, 1),
    mouthCurve: clampNum(state.mouthCurve.value, -1, 1),
    mouthOpen: clampNum(state.mouthOpen.value, 0, 1),
    mouthWidth: clampNum(state.mouthWidth.value, 0.45, 1.45),
    mouthSkew: clampNum(state.mouthSkew.value, -1, 1),
    mouthPucker: clampNum(state.mouthPucker.value, 0, 1),
    mouthShape: state.activeMouthShape,
    blushIntensity: clampNum(state.blushIntensity, 0, 1.5),
    cheekPuff: inferredCheekPuff,
    eyeMoisture: clampNum(state.eyeMoisture, 0, 1),
    spineBend: clampNum(state.spineBend.value, -1, 1),
    chestPuff: clampNum(state.chestPuff.value, -1, 1),
    shoulderShrug: clampNum(state.shoulderShrug.value, -1, 1),
    shoulderTwist: inferredTwist,
    armCurveNear: clampNum(state.armCurveNear.value, -1, 1),
    armCurveFar: clampNum(state.armCurveFar.value, -1, 1),
    headBob: inferredHeadBob,
    bodyTilt: clampNum(state.bodyTilt.value + gX * 0.06, -1, 1),
    armRaiseNear: clampNum(state.armRaiseNear.value, -1, 1),
    armRaiseFar: clampNum(state.armRaiseFar.value, -1, 1),
    postureSquash: clampNum(state.postureSquash.value, -1, 1),
    breathSwell,
    shiverX: rawBase.shiverX,
    shiverY: rawBase.shiverY,
    tellId: state.activeTellId,
    tellPhase: rawBase.tellPhase,
  };
}

/**
 * Returns true when all expression springs, blush/moisture bloom, and transition blinks
 * have converged to target so demand-driven render loops can sleep cleanly at 0% CPU.
 */
export function isExpressionInferenceSettled(
  state: ExpressionInferenceState,
  targetConfig: ExpressionConfig | undefined | null,
  animState: AnimPresetId = 'Idle',
  phaseSec = 0,
  staticPoseOnly = true
): boolean {
  if (!state.initialized) return false;
  if (state.transitionBlinkDuration > 0) return false;
  const cfg = targetConfig ?? DEFAULT_EXPRESSION;
  if ((cfg.inferenceMode ?? 'natural') === 'instant') return true;
  const target = evaluateExpressionFrame(
    { ...cfg, autoBlink: false },
    phaseSec,
    animState,
    staticPoseOnly
  );
  if (state.activeEyeShape !== target.eyeShape || state.activeMouthShape !== target.mouthShape) {
    return false;
  }

  const eps = 0.008;
  const vEps = 0.015;
  const settled = (ch: SpringScalar, goal: number) =>
    Math.abs(ch.value - goal) < eps && Math.abs(ch.velocity) < vEps;

  return (
    settled(state.eyeOpenLeft, target.eyeOpenLeft) &&
    settled(state.eyeOpenRight, target.eyeOpenRight) &&
    settled(state.eyeSquint, target.eyeSquint) &&
    settled(state.pupilScale, target.pupilScale) &&
    settled(state.gazeX, target.gazeX) &&
    settled(state.gazeY, target.gazeY) &&
    settled(state.browLeftHeight, target.browLeftHeight) &&
    settled(state.browRightHeight, target.browRightHeight) &&
    settled(state.browLeftTilt, target.browLeftTilt) &&
    settled(state.browRightTilt, target.browRightTilt) &&
    settled(state.browFurrow, target.browFurrow) &&
    settled(state.mouthCurve, target.mouthCurve) &&
    settled(state.mouthOpen, target.mouthOpen) &&
    settled(state.mouthWidth, target.mouthWidth) &&
    settled(state.mouthSkew, target.mouthSkew) &&
    settled(state.mouthPucker, target.mouthPucker) &&
    settled(state.cheekPuff, target.cheekPuff) &&
    settled(state.spineBend, target.spineBend) &&
    settled(state.chestPuff, target.chestPuff) &&
    settled(state.shoulderShrug, target.shoulderShrug) &&
    settled(state.shoulderTwist, target.shoulderTwist) &&
    settled(state.armCurveNear, target.armCurveNear) &&
    settled(state.armCurveFar, target.armCurveFar) &&
    settled(state.headBob, target.headBob) &&
    settled(state.bodyTilt, target.bodyTilt) &&
    settled(state.armRaiseNear, target.armRaiseNear) &&
    settled(state.armRaiseFar, target.armRaiseFar) &&
    settled(state.postureSquash, target.postureSquash) &&
    Math.abs(state.blushIntensity - target.blushIntensity) < 0.012 &&
    Math.abs(state.eyeMoisture - target.eyeMoisture) < 0.012
  );
}
