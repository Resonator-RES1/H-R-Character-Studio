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
import { DEFAULT_EXPRESSION, evaluateExpressionFrame } from './expressionEngine';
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
  StopMotionPose,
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
  /** Total height of the capsule doll body above its bottom hip arch */
  bodyHeight: number;
  /** Local Y of crown apex relative to Body COM */
  crownLocalY: number;
  /** Local Y of bottom belly/hip arch relative to Body COM */
  bottomLocalY: number;
  /** Local Y of face center relative to Body COM */
  faceLocalY: number;
  /** Local Y of sculpted soft neck joint relative to Body COM */
  neckLocalY: number;
  /** Local Y of chest crossbar / shoulder yoke relative to Body COM */
  chestLocalY: number;
  /** Local Y of pelvis center node relative to Body COM */
  pelvisLocalY: number;
  /** Local Y of hip joint sockets relative to Body COM */
  hipLocalY: number;
  /** Half-width at upper head dome */
  topHalfW: number;
  /** Half-width at plush rounded cheeks */
  cheekHalfW: number;
  /** Half-width at gentle sculpted neck hollow */
  neckHalfW: number;
  /** Half-width at mid torso / upper belly */
  midHalfW: number;
  /** Half-width at softly rounded lower capsule torso */
  baseHalfW: number;
  /** Shoulder crossbar half-span */
  shoulderHalfW: number;
  /** Total straight-extension nub arm length */
  armLength: number;
  /** Upper arm segment length (shoulder -> elbow) */
  upperArmLength: number;
  /** Forearm segment length (elbow -> hand socket) */
  forearmLength: number;
  /** Fixed contiguous pelvis-hip-to-foot bone length (enforces zero leg separation) */
  legBoneLength: number;
  /** Body COM resting Y above floor datum (negative = up) */
  restComY: number;
}

/**
 * Shared parametric geometry metrics for the Spec 1 Unified 2.5D Chubby Capsule Rig:
 * 1:1.2 head-to-torso ratio, nested round head (zero thin neck), bottom-heavy pear torso,
 * stubby rounded nub arms, and permanently attached contiguous stubby feet.
 */
export function computeCapsuleMetrics(p: CapsuleProportionsConfig): CapsuleGeometryMetrics {
  const heightNorm = p.capsuleHeight / 1.3;
  const bodyHeight = 124 * heightNorm;
  const crownLocalY = -bodyHeight * 0.54;
  const bottomLocalY = bodyHeight * 0.46;
  // Spec 1 1:1.2 head-to-torso ratio: head = 1.0/2.2 (45.5%), torso = 1.2/2.2 (54.5%)
  const faceLocalY = crownLocalY + bodyHeight * 0.258 + p.neckSink * 0.55;
  const neckLocalY = crownLocalY + bodyHeight * 0.455 + p.neckSink * 0.35;
  const chestLocalY = crownLocalY + bodyHeight * 0.545 + p.neckSink * 0.32;
  const pelvisLocalY = bottomLocalY - bodyHeight * 0.165;
  // Tuck hip sockets slightly inside the pear base so stubby legs stay blended across full stride
  const hipLocalY = bottomLocalY - bodyHeight * 0.085;

  const headFactor = 0.66 + 0.34 * p.headScale;
  // Plush, genuinely round head dome (Spec 1 & Spec 3)
  const topHalfW = 31.4 * p.capsuleWidth * headFactor;
  const cheekHalfW = (35.4 + p.cheekPlushness * 1.1) * p.capsuleWidth * (0.76 + 0.24 * p.headScale);
  // Soft rounded chin-nesting hollow (~0.75x cheek width — clearly round head, zero sharp thin neck!)
  const pinchRatio = clamp(0.75 + p.neckSink * 0.01, 0.70, 0.85);
  const neckHalfW = cheekHalfW * pinchRatio;
  // Chubby pear-shaped bottom-heavy torso wider than the head at lower belly (fits cleanly inside 1x1 tile)
  const midHalfW = (33.8 + p.neckSink * 0.22) * p.capsuleWidth;
  const baseHalfW = 39.6 * p.capsuleWidth;
  // Place shoulder sockets squarely on the upper torso flanks so stubby arms clearly frame both sides
  const shoulderHalfW = Math.max(neckHalfW * 1.02, midHalfW * 0.90);
  // Short, plump rounded stubby nub arms
  const armLength = 30.5 * p.nubArmLength;
  const upperArmLength = armLength * 0.5;
  const forearmLength = armLength * 0.5;
  // Fixed contiguous hip-to-foot bone length permanently anchoring stubby feet into lower pelvis
  const legBoneLength = 15.8 * p.stubFeetScale;
  const footClearance = 10.8 * p.stubFeetScale;
  const restComY = -(footClearance + bottomLocalY);

  return {
    bodyHeight,
    crownLocalY,
    bottomLocalY,
    faceLocalY,
    neckLocalY,
    chestLocalY,
    pelvisLocalY,
    hipLocalY,
    topHalfW,
    cheekHalfW,
    neckHalfW,
    midHalfW,
    baseHalfW,
    shoulderHalfW,
    armLength,
    upperArmLength,
    forearmLength,
    legBoneLength,
    restComY,
  };
}

export interface BentArmLocalGeometry {
  topR: number;
  elbowR: number;
  tipR: number;
  bendRad: number;
  elbowY: number;
  handX: number;
  handY: number;
  tipCx: number;
  tipCy: number;
  u2x: number;
  u2y: number;
  n2Rx: number;
  n2Ry: number;
  innerCornerX: number;
  innerCornerY: number;
  innerForearmX: number;
  innerForearmY: number;
  innerUpperX: number;
  innerUpperY: number;
  wristLeftX: number;
  wristLeftY: number;
  wristRightX: number;
  wristRightY: number;
  elbowLeftX: number;
  elbowLeftY: number;
  elbowRightX: number;
  elbowRightY: number;
  creaseStartX: number;
  creaseStartY: number;
  creaseEndX: number;
  creaseEndY: number;
  showCrease: boolean;
}

/**
 * Single-source-of-truth local-space 2-segment bent arm geometry shared by Canvas2D & SVG export.
 * Shoulder sits at (0, 0), upper arm extends along +Y to (0, upperLen), forearm bends by bendRad.
 */
export function computeBentArmGeometry(
  upperLen: number,
  forearmLen: number,
  rawBendRad: number
): BentArmLocalGeometry {
  const bendRad = clamp(rawBendRad, -145 * DEG_TO_RAD, 115 * DEG_TO_RAD);
  const topR = 9.4;
  const elbowR = 8.2;
  const tipR = 6.5;

  const u2x = -Math.sin(bendRad);
  const u2y = Math.cos(bendRad);
  const n2Rx = Math.cos(bendRad);
  const n2Ry = Math.sin(bendRad);

  const elbowY = upperLen;
  const handX = u2x * forearmLen;
  const handY = elbowY + u2y * forearmLen;
  const tipCx = handX - u2x * (tipR * 0.2);
  const tipCy = handY - u2y * (tipR * 0.2);

  const wristLeftX = tipCx - n2Rx * tipR;
  const wristLeftY = tipCy - n2Ry * tipR;
  const wristRightX = tipCx + n2Rx * tipR;
  const wristRightY = tipCy + n2Ry * tipR;

  const elbowLeftX = -n2Rx * elbowR;
  const elbowLeftY = elbowY - n2Ry * elbowR;
  const elbowRightX = n2Rx * elbowR;
  const elbowRightY = elbowY + n2Ry * elbowR;

  const half = bendRad * 0.5;
  const innerSign = bendRad <= 0 ? 1 : -1;
  const innerDist = elbowR / Math.max(0.48, Math.cos(half));
  const innerCornerX = innerSign * Math.cos(half) * innerDist;
  const innerCornerY = elbowY + innerSign * Math.sin(half) * innerDist;

  const innerWristX = bendRad <= 0 ? wristRightX : wristLeftX;
  const innerWristY = bendRad <= 0 ? wristRightY : wristLeftY;
  const innerShoulderX = bendRad <= 0 ? topR : -topR;
  const innerForearmX = lerp(innerCornerX, innerWristX, 0.36);
  const innerForearmY = lerp(innerCornerY, innerWristY, 0.36);
  const innerUpperX = lerp(innerCornerX, innerShoulderX, 0.36);
  const innerUpperY = lerp(innerCornerY, 0, 0.36);

  const cornerPeakX = 0.25 * innerForearmX + 0.5 * innerCornerX + 0.25 * innerUpperX;
  const cornerPeakY = 0.25 * innerForearmY + 0.5 * innerCornerY + 0.25 * innerUpperY;

  const showCrease = Math.abs(bendRad) > 0.36;
  const creaseStartX = cornerPeakX;
  const creaseStartY = cornerPeakY;
  const creaseEndX = lerp(cornerPeakX, 0, 0.48);
  const creaseEndY = lerp(cornerPeakY, elbowY, 0.48);

  return {
    topR,
    elbowR,
    tipR,
    bendRad,
    elbowY,
    handX,
    handY,
    tipCx,
    tipCy,
    u2x,
    u2y,
    n2Rx,
    n2Ry,
    innerCornerX,
    innerCornerY,
    innerForearmX,
    innerForearmY,
    innerUpperX,
    innerUpperY,
    wristLeftX,
    wristLeftY,
    wristRightX,
    wristRightY,
    elbowLeftX,
    elbowLeftY,
    elbowRightX,
    elbowRightY,
    creaseStartX,
    creaseStartY,
    creaseEndX,
    creaseEndY,
    showCrease,
  };
}

export interface CapsuleContourSegment {
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
  x: number;
  y: number;
}

export interface CapsuleContourGeometry {
  startX: number;
  startY: number;
  segments: CapsuleContourSegment[];
}

/**
 * Single-source-of-truth cubic Bezier silhouette for the Style 4 Soft-Capsule Figure:
 * Plush round head dome -> gentle cozy chin-nesting crease (zero sharp neck pinch!)
 * -> softly sloping shoulders -> plump bottom-heavy pear belly -> smooth pelvis base.
 */
export function computeCapsuleContour(
  m: CapsuleGeometryMetrics,
  spineBend = 0,
  chestPuff = 0
): CapsuleContourGeometry {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = m.bodyHeight;
  const cheekY = topY + h * 0.245;
  const neckY = m.neckLocalY;
  const bellyY = topY + h * 0.76;
  const hipY = botY - h * 0.085;

  const rTop = m.topHalfW;
  const rCheek = m.cheekHalfW * (1 + chestPuff * 0.018);
  const rNeck = m.neckHalfW * (1 + chestPuff * 0.024);
  const rBelly = m.baseHalfW * (1 + chestPuff * 0.036);
  const rHip = m.baseHalfW * 0.88;

  // Quadratic spine C-curve horizontal shift: 0 at grounded hips, max at crown apex
  const shiftAt = (y: number) => {
    const u = clamp((botY - y) / Math.max(1, h), 0, 1);
    return spineBend * 13.5 * u * u;
  };

  const sTop = shiftAt(topY);
  const sUpper = shiftAt(topY + h * 0.075);
  const sCheek = shiftAt(cheekY);
  const sJaw = shiftAt(topY + h * 0.375);
  const sNeck = shiftAt(neckY);
  const sShoulder = shiftAt(topY + h * 0.54);
  const sBelly = shiftAt(bellyY);
  const sHip = shiftAt(hipY);

  const segments: CapsuleContourSegment[] = [
    // 1. Crown apex -> Full plush round head dome
    {
      cp1x: sTop + rTop * 0.62,
      cp1y: topY,
      cp2x: sUpper + rCheek * 1.00,
      cp2y: topY + h * 0.095,
      x: sCheek + rCheek,
      y: cheekY,
    },
    // 2. Right cheek -> Soft cozy nesting hollow (rounded tangent, zero sharp pinch cusp!)
    {
      cp1x: sJaw + rCheek * 0.98,
      cp1y: topY + h * 0.375,
      cp2x: sNeck + rNeck * 1.06,
      cp2y: neckY - h * 0.02,
      x: sNeck + rNeck,
      y: neckY,
    },
    // 3. Nested hollow -> Sloping plump shoulder flaring gracefully into chubby pear belly
    {
      cp1x: sShoulder + rNeck * 1.04,
      cp1y: neckY + h * 0.055,
      cp2x: sBelly + rBelly * 1.00,
      cp2y: topY + h * 0.62,
      x: sBelly + rBelly,
      y: bellyY,
    },
    // 4. Right pear belly -> Soft lower hip curve
    {
      cp1x: sBelly + rBelly * 1.01,
      cp1y: topY + h * 0.855,
      cp2x: sHip + rHip * 1.05,
      cp2y: hipY - h * 0.015,
      x: sHip + rHip,
      y: hipY,
    },
    // 5. Right hip -> Smooth contiguous pelvic base arch cradling the two attached stubby feet
    {
      cp1x: sHip + rHip * 0.72,
      cp1y: botY + 1.4,
      cp2x: rHip * 0.30,
      cp2y: botY + 0.6,
      x: 0,
      y: botY - 0.6,
    },
    // 6. Pelvis base center -> Left lower rounded hip corner
    {
      cp1x: -rHip * 0.30,
      cp1y: botY + 0.6,
      cp2x: sHip - rHip * 0.72,
      cp2y: botY + 1.4,
      x: sHip - rHip,
      y: hipY,
    },
    // 7. Left hip -> Left chubby pear belly
    {
      cp1x: sHip - rHip * 1.05,
      cp1y: hipY - h * 0.015,
      cp2x: sBelly - rBelly * 1.01,
      cp2y: topY + h * 0.855,
      x: sBelly - rBelly,
      y: bellyY,
    },
    // 8. Left pear belly -> Softly sloping left shoulder & cozy nested hollow
    {
      cp1x: sBelly - rBelly * 1.00,
      cp1y: topY + h * 0.62,
      cp2x: sShoulder - rNeck * 1.04,
      cp2y: neckY + h * 0.055,
      x: sNeck - rNeck,
      y: neckY,
    },
    // 9. Left nested hollow -> Curves warmly outward to full round left cheek
    {
      cp1x: sNeck - rNeck * 1.06,
      cp1y: neckY - h * 0.02,
      cp2x: sJaw - rCheek * 0.98,
      cp2y: topY + h * 0.375,
      x: sCheek - rCheek,
      y: cheekY,
    },
    // 10. Left cheek -> Back to crown apex
    {
      cp1x: sUpper - rCheek * 1.00,
      cp1y: topY + h * 0.095,
      cp2x: sTop - rTop * 0.62,
      cp2y: topY,
      x: sTop,
      y: topY,
    },
  ];

  return { startX: sTop, startY: topY, segments };
}

/**
 * Exact horizontal half-width approximation matching computeCapsuleContour at local Y
 * (relative to Body COM = 0). Keeps all collars, scarves, aprons, hair & hats snug!
 */
export function getCapsuleHalfWidthAtY(m: CapsuleGeometryMetrics, y: number): number {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = Math.max(1, botY - topY);
  const t = clamp((y - topY) / h, 0, 1);
  const tNeck = clamp((m.neckLocalY - topY) / h, 0.36, 0.52);

  if (t < 0.245) {
    // Plush round head dome from apex (0) to cheekHalfW
    const u = t / 0.245;
    const dome = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
    return m.cheekHalfW * (dome * 0.94 + Math.pow(u, 0.58) * 0.06);
  }
  if (t < tNeck) {
    // Soft nested chin-to-torso crease fillet
    const u = (t - 0.245) / Math.max(0.01, tNeck - 0.245);
    const s = u * u * (3 - 2 * u);
    return m.cheekHalfW + (m.neckHalfW - m.cheekHalfW) * s;
  }
  if (t < 0.76) {
    // Sloping rounded shoulders flaring smoothly into chubby pear belly
    const u = (t - tNeck) / Math.max(0.01, 0.76 - tNeck);
    const s = u * u * (3 - 2 * u);
    return m.neckHalfW + (m.baseHalfW - m.neckHalfW) * s;
  }
  if (t < 0.915) {
    // Gentle lower hip curve down to pelvic base
    const u = (t - 0.76) / 0.155;
    const s = u * u * (3 - 2 * u);
    return m.baseHalfW + (m.baseHalfW * 0.88 - m.baseHalfW) * s;
  }
  // Contiguous lower pelvic base arch
  const u = (t - 0.915) / 0.085;
  return m.baseHalfW * 0.88 * Math.sqrt(Math.max(0, 1 - u * u * 0.35));
}

export interface StubFootLocalGeometry {
  hipLX: number;
  hipLY: number;
  legTopY: number;
  topLeftX: number;
  topRightX: number;
  heelX: number;
  toeX: number;
  soleY: number;
  toeTipY: number;
  heelCornerY: number;
}

/**
 * Single-source-of-truth local-space plump tapered stubby foot geometry anchored directly
 * to the parent pelvic hip socket (zero rectangular pegs, zero floating gaps across waddle frames).
 */
export function computeStubFootLocalGeometry(
  hipWorld: { x: number; y: number } | undefined,
  footNode: { x: number; y: number; rotation: number; scaleX: number; scaleY: number } | undefined,
  isFront: boolean
): StubFootLocalGeometry {
  let hipLX = 0;
  let hipLY = -15.0;
  if (hipWorld && footNode) {
    const dx = hipWorld.x - footNode.x;
    const dy = hipWorld.y - footNode.y;
    const cosR = Math.cos(-footNode.rotation);
    const sinR = Math.sin(-footNode.rotation);
    const sx = Math.max(0.25, footNode.scaleX);
    const sy = Math.max(0.25, footNode.scaleY);
    hipLX = (dx * cosR - dy * sinR) / sx;
    hipLY = (dx * sinR + dy * cosR) / sy;
  }

  // Plump rounded little foot pads pointing subtly forward (+X) inside the 1x1 footprint
  const heelX = isFront ? -6.8 : -7.2;
  const toeX = isFront ? 8.8 : 7.6;
  const soleY = 3.8;
  // Wide rounded thigh root tucked well inside the pear pelvic base so swinging never exposes gaps
  const legTopY = Math.min(-21.5, hipLY - 8.5);
  const topLeftX = hipLX - 9.2;
  const topRightX = hipLX + 9.4;

  return {
    hipLX,
    hipLY,
    legTopY,
    topLeftX,
    topRightX,
    heelX,
    toeX,
    soleY,
    toeTipY: 1.8,
    heelCornerY: 1.9,
  };
}

/** Builds a clean seamless SVG path string (centered around Body COM = 0,0) with organic spine C-curve & chest puff */
export function buildCapsuleSvgPath(
  m: CapsuleGeometryMetrics,
  spineBend = 0,
  chestPuff = 0
): string {
  const contour = computeCapsuleContour(m, spineBend, chestPuff);
  const f = (n: number) => n.toFixed(2);
  const parts = [`M ${f(contour.startX)} ${f(contour.startY)}`];
  for (const seg of contour.segments) {
    parts.push(
      `C ${f(seg.cp1x)} ${f(seg.cp1y)} ${f(seg.cp2x)} ${f(seg.cp2y)} ${f(seg.x)} ${f(seg.y)}`
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

/** Create deterministic initial spring state for live studio playback */
export function createCapsuleSprings(): CapsuleSpringRigState {
  return {
    hairLag: { value: 0, velocity: 0 },
    hairTipLag: { value: 0, velocity: 0 },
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
  if (!springs.hairTipLag) {
    springs.hairTipLag = { value: springs.hairLag.value * 0.8, velocity: 0 };
  }
  stepChannel(
    springs.hairTipLag,
    springs.hairLag.value * 1.25 + targets.hairTarget * 0.35,
    physics.springStiffness * 0.56,
    physics.springDamping * 0.72,
    dt,
    0.72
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
  if (springs.hairTipLag) {
    springs.hairTipLag.velocity += 2.2 * strength;
  }
  springs.apronLag.velocity -= 3.2 * strength;
  springs.crownLag.velocity -= 55 * strength;
  if (includeHopTurn) {
    springs.hopTurn.value = Math.max(springs.hopTurn.value, 0.12);
    springs.hopTurn.velocity = 11.5 * strength;
  }
}

export function areCapsuleSpringsSettled(springs: CapsuleSpringRigState): boolean {
  const eps = 0.0012;
  const tipSettled =
    !springs.hairTipLag ||
    (Math.abs(springs.hairTipLag.value) < eps && Math.abs(springs.hairTipLag.velocity) < eps);
  return (
    Math.abs(springs.hairLag.value) < eps &&
    Math.abs(springs.hairLag.velocity) < eps &&
    tipSettled &&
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
  nearElbowDeg: number;
  farElbowDeg: number;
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
      // Spec 2 3-Step Waddle Walk Kinematics:
      // 1. Waddle Sway Arc (plump torso & head sway warmly side-to-side together)
      // 2. Attached Ground Pivot (hip-locked stubby feet pivot & step with zero detachment)
      // 3. Contiguous Joint Stretch & Y-Spring (volume-preserving squash & stretch at footfalls)
      const w = phase * Math.PI * 2.4;
      const farStride = Math.sin(w);
      const nearStride = Math.sin(w + Math.PI);
      const farSwing = Math.max(0, Math.cos(w));
      const nearSwing = Math.max(0, Math.cos(w + Math.PI));
      const stepWave = Math.abs(Math.sin(w));

      const hopY = stepWave * 2.5 * hScale;
      const stretch = (stepWave - 0.46) * 0.056 * hScale;
      const squashY = 1 + stretch;
      const squashX = 1 / Math.sqrt(Math.max(0.84, squashY));
      const waddleRollDeg = farStride * 8.4 * wScale;

      return {
        hopY,
        seatDropY: 0,
        squashX,
        squashY,
        waddleRollDeg,
        bodyPitchDeg: 1.6,
        // Swing lift indicator synced to hip hinge rotation (never translates feet off the pelvis)
        farFootBobY: farSwing * 4.2 * hScale,
        nearFootBobY: nearSwing * 4.2 * hScale,
        // Bounded hip-hinge swing keeps stubby feet tucked beneath pear pelvis (zero peg separation!)
        farFootStrideX: farStride * 5.8,
        nearFootStrideX: nearStride * 5.8,
        farFootPitchRad: -farSwing * Math.cos(w) * 0.2,
        nearFootPitchRad: -nearSwing * Math.cos(w + Math.PI) * 0.2,
        footForwardTuckX: 0,
        // Warm cozy contrapposto nub-arm swing
        nearArmDeg: farStride * 22,
        farArmDeg: nearStride * 22,
        nearElbowDeg: 14 + Math.max(0, farStride) * 18,
        farElbowDeg: 14 + Math.max(0, nearStride) * 18,
        headTiltDeg: farStride * 2.0 * wScale,
        lookOffsetX: farStride * 0.04,
        lookOffsetY: -stepWave * 0.025,
        isSitting: false,
        hairDriverRad: -farStride * 0.11 * physics.hairBounce,
        apronDriverRad: -farStride * 0.095 * physics.apronSway,
        crownDriverY: (0.46 - stepWave) * 2.2 * hScale,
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
      let elbowFlex = 14;
      let footBob = 0;
      if (u < 0.14) {
        const k = Math.sin((u / 0.14) * Math.PI);
        squashY = 1 - 0.065 * k * hScale;
        armLift = -5 * k;
        elbowFlex = 14 + 16 * k;
      } else if (u < 0.56) {
        const air = (u - 0.14) / 0.42;
        const arc = Math.sin(air * Math.PI);
        hopY = arc * 13 * hScale;
        squashY = 1 + arc * 0.06 * hScale;
        waddleRollDeg = Math.sin(air * Math.PI * 2) * 4 * wScale;
        armLift = arc * 22;
        elbowFlex = 18 + arc * 26;
        footBob = arc * 7 * hScale;
      } else if (u < 0.78) {
        const land = (u - 0.56) / 0.22;
        const impact = Math.sin(land * Math.PI) * Math.exp(-land * 1.4);
        squashY = 1 - 0.08 * impact * hScale;
        armLift = -4 * impact;
        elbowFlex = 14 + 18 * impact;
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
        nearElbowDeg: elbowFlex,
        farElbowDeg: elbowFlex * 0.9,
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
      // Steady, attentive tray/mug carry: calm torso + bent cradle elbows + crisp lifted stride footsteps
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
        // Both articulated arms bent cleanly at the elbow in a balanced tray/cup carry cradle
        nearArmDeg: 18 + farStride * 1.5,
        farArmDeg: 15 - farStride * 1.5,
        nearElbowDeg: 46 + farStride * 2.5,
        farElbowDeg: 44 - farStride * 2.5,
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
        nearArmDeg: 22 + scrub * 10,
        farArmDeg: 22 - scrub * 10,
        nearElbowDeg: 44 + scrub * 20,
        farElbowDeg: 44 - scrub * 20,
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
        nearArmDeg: 10 + sipPulse * 24,
        farArmDeg: 8,
        nearElbowDeg: 24 + sipPulse * 56,
        farElbowDeg: 26,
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
        nearElbowDeg: 18 + slow * 3,
        farElbowDeg: 18 - slow * 3,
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
        nearElbowDeg: 10 + breath * 2.4,
        farElbowDeg: 8 - breath * 2.4,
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
  /** Explicit stop-motion keyframe pose driving independent limbs, body squash, and prop tilt */
  customMotion?: StopMotionPose | null;
  /** Optional pre-solved smooth expression frame from expressionInference.ts */
  inferredExpression?: import('./types').EvaluatedExpressionFrame | null;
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

  const custom = options.customMotion ?? null;
  const rawExpression =
    custom?.expression ??
    preset.expression ??
    { ...DEFAULT_EXPRESSION, liveFaceEnabled: false };
  const expressionFrame =
    options.inferredExpression ??
    evaluateExpressionFrame(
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
        nearElbowDeg: custom.nearElbowDeg ?? 0,
        farElbowDeg: custom.farElbowDeg ?? 0,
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
  const breathSqY = expressionFrame.breathSwell * 0.55;
  const exprSquash = clamp(expressionFrame.postureSquash ?? 0, -1, 1);
  const exprSquashY = exprSquash * 0.075;
  const exprSquashX = -exprSquash * 0.052;
  const squashY = clamp(proc.squashY + turnSquash + breathSqY + exprSquashY, 0.72, 1.32);
  const squashX = clamp(
    proc.squashX - turnSquash * 0.72 + expressionFrame.breathSwell * 0.75 + exprSquashX,
    0.72,
    1.32
  );

  const poseRoll = custom ? 0 : pose.bodyRoll;
  const posePitch = custom ? 0 : pose.bodyPitch;
  const exprTiltDeg = clamp(expressionFrame.bodyTilt ?? 0, -1, 1) * 9.5;
  const waddleRollDeg = clamp(proc.waddleRollDeg + poseRoll + exprTiltDeg, -34, 34);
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
  const armRaiseNear = clamp(expressionFrame.armRaiseNear ?? 0, -1, 1);
  const armRaiseFar = clamp(expressionFrame.armRaiseFar ?? 0, -1, 1);

  // Inverse-scale shadow smoothly with Y-Hop height
  const shadowScale = clamp(1 - hopY / 72, 0.56, 1.06);

  // Secondary motion: live spring channels when provided, else analytical phase lag (100% deterministic)
  const hairLagRad = options.springs
    ? options.springs.hairLag.value * physics.hairBounce
    : proc.hairDriverRad;
  const hairTipLagRad = options.springs?.hairTipLag
    ? options.springs.hairTipLag.value * physics.hairBounce
    : options.staticPoseOnly
      ? 0
      : proc.hairDriverRad * 1.42 +
        Math.sin(phase * Math.PI * 2 - 0.85) * 0.032 * physics.hairBounce;
  const apronLagRad = options.springs
    ? options.springs.apronLag.value * physics.apronSway
    : proc.apronDriverRad;
  const crownLagY = options.springs
    ? clamp(options.springs.crownLag.value, -10, 10)
    : proc.crownDriverY;
  const crownLagRad = hairLagRad * 0.45;

  // 01. Root (Floor Datum, Y = 0)
  const rootNode: NodeTransform2D = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

  // 02 & 03. Contiguous 5-Node Rig + Fixed-Length Pelvis-to-Foot Kinematics (Zero Separation!)
  const expressiveStanceBias = options.staticPoseOnly
    ? 1
    : 1 + clamp(chestPuff * 0.055 - Math.max(0, shoulderShrug) * 0.04, -0.07, 0.09);
  const chestFacingBiasX = isFront ? 5.8 : -5.2;
  const hipHalfSpanX = clamp(
    metrics.baseHalfW * 0.42 * proportions.stanceWidth * expressiveStanceBias,
    12.5,
    20.0
  );
  const farHipLocalX = chestFacingBiasX * 0.08 + (isFront ? hipHalfSpanX : -hipHalfSpanX);
  const nearHipLocalX = chestFacingBiasX * 0.08 + (isFront ? -hipHalfSpanX : hipHalfSpanX);
  const farHipLocalY = metrics.hipLocalY - 1.8;
  const nearHipLocalY = metrics.hipLocalY + 0.6;

  // Bounded hip-hinge swing angles (feet rotate strictly from pelvic hip sockets — never detached pegs!)
  const tuckAngle = clamp((proc.footForwardTuckX / 24) * (isFront ? 1 : -1), -0.38, 0.38);
  const farLegSwingRad = clamp((proc.farFootStrideX / 18) * 0.90 + tuckAngle, -0.36, 0.36);
  const nearLegSwingRad = clamp((proc.nearFootStrideX / 18) * 0.90 + tuckAngle, -0.36, 0.36);
  const farLegBoneAngleRad = waddleRollRad * 0.22 + farLegSwingRad;
  const nearLegBoneAngleRad = waddleRollRad * 0.22 + nearLegSwingRad;
  // Subtle contiguous joint stretch synced to Torso Core Y-spring
  const effectiveLegBoneLength = metrics.legBoneLength * (0.45 + 0.55 * squashY);

  const cosB = Math.cos(waddleRollRad);
  const sinB = Math.sin(waddleRollRad);
  const spineShiftAtLocalY = (ly: number): number => {
    const u = clamp((metrics.bottomLocalY - ly) / Math.max(1, metrics.bodyHeight), 0, 1);
    return spineBend * 13.5 * u * u;
  };
  const localHipYOffset = (lx: number, ly: number): number => {
    const u = clamp((metrics.bottomLocalY - ly) / Math.max(1, metrics.bodyHeight), 0, 1);
    const puffScale = 1 + chestPuff * 0.065 * Math.sin(u * Math.PI);
    const curvedX = lx * puffScale + spineShiftAtLocalY(ly);
    const sx = curvedX * squashX;
    const sy = ly * squashY;
    return sx * sinB + sy * cosB;
  };

  // Frame 2 Ground Lock: keep the lowest planted foot pad kissed onto the floor datum (Y = 0)
  // while shifting the entire contiguous body+feet assembly together (zero separation!)
  const baseBodyComY =
    metrics.restComY - hopY + proc.seatDropY + (1 - squashY) * metrics.bottomLocalY * 0.65;
  let groundLockDeltaY = 0;
  if (!proc.isSitting && turnHop < 0.01) {
    const rawNearFootY =
      baseBodyComY +
      localHipYOffset(nearHipLocalX, nearHipLocalY) +
      Math.cos(nearLegBoneAngleRad) * effectiveLegBoneLength;
    const rawFarFootY =
      baseBodyComY +
      localHipYOffset(farHipLocalX, farHipLocalY) +
      Math.cos(farLegBoneAngleRad) * effectiveLegBoneLength;
    // Target floor datum for planted near/far pads (with 3/4 isometric stagger + subtle walk hop)
    const targetGroundY = -hopY * 0.58;
    const lowestPadError = Math.max(rawNearFootY - targetGroundY, rawFarFootY - (targetGroundY - 3.0));
    // Apply smooth ground-lock offset when standing/waddling; preserve airborne arc during Hop Turn
    if (animState !== 'Hop Turn') {
      groundLockDeltaY = -lowestPadError;
    }
  }

  // 03. Torso Core / Body COM (Waddle Sway Arc + Y-Spring Squash & Stretch + Micro-Shiver)
  const pitchShiftX = Math.sin(bodyPitchRad) * 6.8;
  const waddleSwayArcX = options.staticPoseOnly ? 0 : Math.sin(waddleRollRad) * 9.5;
  const bodyComNode: NodeTransform2D = {
    x: pitchShiftX + waddleSwayArcX + expressionFrame.shiverX,
    y: baseBodyComY + groundLockDeltaY + expressionFrame.shiverY,
    rotation: waddleRollRad,
    scaleX: squashX,
    scaleY: squashY,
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

  // 03b. Pelvic Base Root & Hip Yoke (Anchored directly on lower torso volume)
  const pelvisPos = toWorldFromBody(chestFacingBiasX * 0.16, metrics.pelvisLocalY);
  const pelvisCenterNode: NodeTransform2D = {
    x: pelvisPos.x,
    y: pelvisPos.y,
    rotation: waddleRollRad + spineBend * 0.04,
    scaleX: 1,
    scaleY: 1,
  };
  const farHipPos = toWorldFromBody(farHipLocalX, farHipLocalY);
  const nearHipPos = toWorldFromBody(nearHipLocalX, nearHipLocalY);
  const farHipNode: NodeTransform2D = {
    x: farHipPos.x,
    y: farHipPos.y,
    rotation: waddleRollRad,
    scaleX: 1,
    scaleY: 1,
  };
  const nearHipNode: NodeTransform2D = {
    x: nearHipPos.x,
    y: nearHipPos.y,
    rotation: waddleRollRad,
    scaleX: 1,
    scaleY: 1,
  };

  // 02a / 02b. Permanently Attached Contiguous Foot Joints (Strict Fixed-Length Pelvis-to-Foot Bones)
  const farFootX = farHipNode.x + Math.sin(farLegBoneAngleRad) * effectiveLegBoneLength;
  const farFootY = farHipNode.y + Math.cos(farLegBoneAngleRad) * effectiveLegBoneLength;
  const nearFootX = nearHipNode.x + Math.sin(nearLegBoneAngleRad) * effectiveLegBoneLength;
  const nearFootY = nearHipNode.y + Math.cos(nearLegBoneAngleRad) * effectiveLegBoneLength;

  // Grounded foot pad counter-levels to stay flat on the floor datum; swinging foot follows its hip bone
  const farPadRot = clamp(
    -farLegBoneAngleRad * (proc.farFootBobY > 0.3 ? 0.52 : 0.18) + proc.farFootPitchRad * 0.3,
    -0.3,
    0.3
  );
  const nearPadRot = clamp(
    -nearLegBoneAngleRad * (proc.nearFootBobY > 0.3 ? 0.52 : 0.18) + proc.nearFootPitchRad * 0.3,
    -0.3,
    0.3
  );
  const farFootNode: NodeTransform2D = {
    x: farFootX,
    y: farFootY,
    rotation: farPadRot,
    scaleX: proportions.stubFeetScale,
    scaleY: proportions.stubFeetScale,
  };
  const nearFootNode: NodeTransform2D = {
    x: nearFootX,
    y: nearFootY,
    rotation: nearPadRot,
    scaleX: proportions.stubFeetScale,
    scaleY: proportions.stubFeetScale,
  };

  // Exact bone-attachment invariant check: guaranteed === 0 across every frame, pose, and direction
  const farBoneErr = Math.abs(
    Math.hypot(farFootNode.x - farHipNode.x, farFootNode.y - farHipNode.y) - effectiveLegBoneLength
  );
  const nearBoneErr = Math.abs(
    Math.hypot(nearFootNode.x - nearHipNode.x, nearFootNode.y - nearHipNode.y) - effectiveLegBoneLength
  );
  const legSeparationDistance =
    farBoneErr < 1e-6 && nearBoneErr < 1e-6 ? 0 : Math.max(farBoneErr, nearBoneErr);

  // 04. Chest Crossbar (Expressive shoulder yoke following curved spine & shrug)
  const chestLocalY = metrics.chestLocalY - shoulderShrug * 5.2;
  const chestPos = toWorldFromBody(chestFacingBiasX, chestLocalY);
  const chestCrossbarNode: NodeTransform2D = {
    x: chestPos.x,
    y: chestPos.y,
    rotation: waddleRollRad + spineBend * 0.08 + shoulderTwist * 0.1,
    scaleX: 1,
    scaleY: 1,
  };

  // 04a & 04b. Far & Near 2-Joint Articulated Arms (Shoulder -> Elbow -> Forearm -> Hand Socket)
  const nearSideSign = isFront ? -1 : 1;
  const farSideSign = -nearSideSign;

  const nearShoulderLocalX = chestFacingBiasX * 0.14 + nearSideSign * metrics.shoulderHalfW + shoulderTwist * 2.0;
  const farShoulderLocalX = chestFacingBiasX * 0.14 + farSideSign * metrics.shoulderHalfW - shoulderTwist * 2.0;
  const nearShoulderLocalY = metrics.chestLocalY + 2.8 - shoulderShrug * 5.6 - shoulderTwist * 3.2;
  const farShoulderLocalY = metrics.chestLocalY - 0.8 - shoulderShrug * 5.2 + shoulderTwist * 3.2;

  // Soft outward mitten-nub arm drape framing both flanks of the pear torso (Spec 1 & Spec 3)
  const splayRad = clamp(proportions.armRestSplay + 2.5, 4, 38) * DEG_TO_RAD;
  const rearForwardScale = custom ? 1.0 : isFront ? 1.0 : animState === 'Walk Waddle' ? 0.62 : 0.46;
  const nearSwingDeg = custom
    ? proc.nearArmDeg
    : (proc.nearArmDeg + pose.armSwing + pose.armReach) * rearForwardScale;
  const farSwingDeg = custom
    ? proc.farArmDeg
    : (proc.farArmDeg - pose.armSwing + pose.armReach * 0.85) * rearForwardScale;

  // Upper arm angle measured downward (0 = straight down; +rot swings left/-X, -rot swings right/+X)
  // Expressive armRaiseNear/Far lifts arms cheerfully high (+108 deg) or tucks them shyly inward (-30 deg)
  const exprArmRaiseNearRad =
    (armRaiseNear >= 0 ? armRaiseNear * 108 : armRaiseNear * 30) * DEG_TO_RAD;
  const exprArmRaiseFarRad =
    (armRaiseFar >= 0 ? armRaiseFar * 108 : armRaiseFar * 30) * DEG_TO_RAD;
  const nearArmLocalRot =
    waddleRollRad - nearSideSign * (splayRad + exprArmRaiseNearRad) - nearSwingDeg * DEG_TO_RAD;
  const farArmLocalRot =
    waddleRollRad - farSideSign * (splayRad + exprArmRaiseFarRad) - farSwingDeg * DEG_TO_RAD;

  // 2-joint elbow flexion angle (positive bends forearm forward toward +X; combines pose/motion + expression curve)
  const poseElbowDeg = custom ? 0 : (pose.armElbow ?? 0);
  const baseNearElbowDeg = options.staticPoseOnly && !custom && !preset.expression ? 0 : proc.nearElbowDeg;
  const baseFarElbowDeg = options.staticPoseOnly && !custom && !preset.expression ? 0 : proc.farElbowDeg;
  const nearElbowDeg = clamp(
    baseNearElbowDeg + poseElbowDeg + armCurveNear * 26,
    -110,
    145
  );
  const farElbowDeg = clamp(
    baseFarElbowDeg + poseElbowDeg + armCurveFar * 26,
    -110,
    145
  );
  const nearElbowBendRad = -nearElbowDeg * DEG_TO_RAD;
  const farElbowBendRad = -farElbowDeg * DEG_TO_RAD;
  const nearForearmRot = nearArmLocalRot + nearElbowBendRad;
  const farForearmRot = farArmLocalRot + farElbowBendRad;

  const nearShoulderWorld = toWorldFromBody(nearShoulderLocalX, nearShoulderLocalY);
  const farShoulderWorld = toWorldFromBody(farShoulderLocalX, farShoulderLocalY);

  // Exact 2-segment forward kinematics so elbow handles, wrists, and held props align bit-for-bit
  const computeTwoBoneArmWorld = (
    sx: number,
    sy: number,
    upperRot: number,
    forearmRot: number
  ): { ex: number; ey: number; hx: number; hy: number } => {
    const ex = sx - Math.sin(upperRot) * metrics.upperArmLength;
    const ey = sy + Math.cos(upperRot) * metrics.upperArmLength;
    const hx = ex - Math.sin(forearmRot) * metrics.forearmLength;
    const hy = ey + Math.cos(forearmRot) * metrics.forearmLength;
    return { ex, ey, hx, hy };
  };

  const nearArmChain = computeTwoBoneArmWorld(
    nearShoulderWorld.x,
    nearShoulderWorld.y,
    nearArmLocalRot,
    nearForearmRot
  );
  const farArmChain = computeTwoBoneArmWorld(
    farShoulderWorld.x,
    farShoulderWorld.y,
    farArmLocalRot,
    farForearmRot
  );

  const nearElbowNode: NodeTransform2D = {
    x: nearArmChain.ex,
    y: nearArmChain.ey,
    rotation: nearForearmRot,
    scaleX: 1,
    scaleY: 1,
  };
  const farElbowNode: NodeTransform2D = {
    x: farArmChain.ex,
    y: farArmChain.ey,
    rotation: farForearmRot,
    scaleX: 1,
    scaleY: 1,
  };

  const nearHandNode: NodeTransform2D = {
    x: nearArmChain.hx,
    y: nearArmChain.hy,
    rotation: physics.propAutoLevel ? 0 : nearForearmRot,
    scaleX: 1,
    scaleY: 1,
  };
  const farHandNode: NodeTransform2D = {
    x: farArmChain.hx,
    y: farArmChain.hy,
    rotation: physics.propAutoLevel ? 0 : farForearmRot,
    scaleX: 1,
    scaleY: 1,
  };

  // 04c. Cervical Neck Joint (Bridges Chest Yoke directly to Head Pivot; anchors collars & scarves)
  const headBobY = -expressionFrame.headBob * 5.2;
  const neckPos = toWorldFromBody(
    chestFacingBiasX * 0.65,
    metrics.neckLocalY + headBobY * 0.35 - shoulderShrug * 2.2
  );
  const neckJointNode: NodeTransform2D = {
    x: neckPos.x,
    y: neckPos.y,
    rotation: waddleRollRad + spineBend * 0.11,
    scaleX: 1,
    scaleY: 1,
  };

  // 05. Head / Face Node (Follows curved spine + chin tuck/crane headBob + 3/4 yaw bias)
  const headPos = toWorldFromBody(isFront ? 8.0 : -5.5, metrics.faceLocalY + headBobY);
  const spineHeadTiltRad = spineBend * 0.14 + (expressionFrame.bodyTilt ?? 0) * 0.08;
  const headTiltRad =
    ((custom ? 0 : pose.headTilt) + proc.headTiltDeg) * DEG_TO_RAD + spineHeadTiltRad;
  const headFaceNode: NodeTransform2D = {
    x: headPos.x,
    y: headPos.y,
    rotation: waddleRollRad + headTiltRad,
    scaleX: proportions.headScale,
    scaleY: proportions.headScale,
  };

  // Face Parallax Look-At (±20% horizontal/vertical shift on Facial Features)
  const rawLookX = clamp((custom ? 0 : pose.headLookX) + proc.lookOffsetX, -1, 1);
  const rawLookY = clamp((custom ? 0 : pose.headLookY) + proc.lookOffsetY, -1, 1);
  const faceParallaxX = rawLookX * metrics.cheekHalfW * 0.24 * proportions.faceParallax;
  const faceParallaxY = rawLookY * (metrics.bodyHeight * 0.10) * proportions.faceParallax;

  // 06. Crown Anchor (Headwear / Pom-Pom following curved spine + headBob + hop-landing tip lag)
  const crownPos = toWorldFromBody(0, metrics.crownLocalY + headBobY * 0.72);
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
    farHip: farHipNode,
    nearHip: nearHipNode,
    pelvisCenter: pelvisCenterNode,
    bodyCom: bodyComNode,
    chestCrossbar: chestCrossbarNode,
    neckJoint: neckJointNode,
    farElbow: farElbowNode,
    nearElbow: nearElbowNode,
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
      rotation: (physics.propAutoLevel ? 0 : nearForearmRot) + (custom ? custom.propTiltDeg * DEG_TO_RAD : 0),
    }),
  };

  // Forward Orientation Arrow projecting from 05. Head / Face Node along active heading
  // Computed in local unmirrored puppet space so horizontal mirrorX renders NW and SW identically!
  const localHeadingX = 0.88 + rawLookX * 0.14;
  const localHeadingY = (isFront ? 0.34 : -0.36) + rawLookY * 0.18;
  const hLen = Math.hypot(localHeadingX, localHeadingY) || 1;
  const arrowLen = 28;
  const arrowOriginX = headFaceNode.x + (isFront ? 17 : 13);
  const arrowOriginY = headFaceNode.y - (isFront ? 2 : 9);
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
    hairTipLagRad,
    apronLagRad,
    crownLagY,
    crownLagRad,
    farFootBobY: proc.farFootBobY,
    nearFootBobY: proc.nearFootBobY,
    footForwardTuckX: proc.footForwardTuckX,
    farLegBoneAngleRad,
    nearLegBoneAngleRad,
    effectiveLegBoneLength,
    legSeparationDistance,
    spineBend,
    chestPuff,
    shoulderShrug,
    shoulderTwist,
    armCurveNear,
    armCurveFar,
    nearElbowBendRad,
    farElbowBendRad,
    expression: expressionFrame,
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

  // Stub Feet / Footwear (L02)
  if (
    Math.hypot(lx - frame.nodes.nearFoot.x, ly - frame.nodes.nearFoot.y) < 16 ||
    Math.hypot(lx - frame.nodes.farFoot.x, ly - frame.nodes.farFoot.y) < 16
  ) {
    return wardrobe.footwearStyle !== 'none' ? 'footwear' : 'feet';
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
