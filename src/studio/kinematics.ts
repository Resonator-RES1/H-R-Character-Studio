import {
  BONE_BY_ID,
  BONE_HIERARCHY,
  DIRECTION_META,
  LAYER_MANIFEST,
  SKIN_TEMPLATE_REGISTRY,
} from './constants';
import {
  blendManualAndProceduralEuler,
  evaluateProceduralPose,
  ZERO_EULER_GROUPS,
  type AnimState,
} from './evaluatePose';
import type {
  AnimPresetId,
  BoneId,
  Direction,
  Direction4,
  DraggableNodeSpec,
  EulerAngles,
  Iso25DProjection,
  LayerOffsetsConfig,
  LocalBonePose,
  ParametricRigConfig,
  PostureRigConfig,
  RenderSlotId,
  RigEulerGroups,
  SolvedDepthResult,
  SpringBoneState,
  SpringRigRecord,
  Vec3,
  ViewOrientation,
  WorldBoneTransform,
} from './types';

export const ISO_ANGLE = (30 * Math.PI) / 180;
export const COS_30 = Math.cos(ISO_ANGLE);
export const SIN_30 = Math.sin(ISO_ANGLE);

/**
 * Projects a 3D joint coordinate + Euler group into 2.5D screen space
 * onto a 30° isometric ground plane with horizontal mirroring for SW/NW.
 */
export function projectIso25D(
  joint: Vec3,
  pivot: Vec3,
  euler: EulerAngles,
  direction: Direction
): Iso25DProjection {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const pitch = toRad(euler.pitch);
  const yaw = toRad(euler.yaw);
  const roll = toRad(euler.roll);

  // 1. Offset relative to parent group pivot
  const dx = joint.x - pivot.x;
  const dy = joint.y - pivot.y;
  const dz = joint.z - pivot.z;

  // 2. Apply 3D Euler rotation (Yaw -> Pitch -> Roll)
  // Yaw (Y-axis)
  const x1 = dx * Math.cos(yaw) + dz * Math.sin(yaw);
  const z1 = -dx * Math.sin(yaw) + dz * Math.cos(yaw);

  // Pitch (X-axis)
  const y2 = dy * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = dy * Math.sin(pitch) + z1 * Math.cos(pitch);

  // Roll (Z-axis)
  const x3 = x1 * Math.cos(roll) - y2 * Math.sin(roll);
  const y3 = x1 * Math.sin(roll) + y2 * Math.cos(roll);

  const worldX = pivot.x + x3;
  const worldY = pivot.y + y3;
  const worldZ = pivot.z + z2;

  // 3. Project onto 30° isometric ground plane (SE / NE base stance)
  let screenX = (worldX - worldZ) * COS_30;
  const screenY = worldY + (worldX + worldZ) * SIN_30;

  // 4. Horizontal mirror for West-facing views (SW mirrors SE; NW mirrors NE)
  const isMirrored = direction === 'SW' || direction === 'NW';
  if (isMirrored) {
    screenX = -screenX;
  }

  return {
    x: screenX,
    y: screenY,
    depth: worldX + worldZ,
    flipX: isMirrored ? -1 : 1,
    isRearView: direction === 'NE' || direction === 'NW',
  };
}

/**
 * Returns exact back-to-front layer draw order so near limbs always render
 * over the torso and far limbs always render behind the torso.
 */
export function getZOrder(direction: Direction): string[] {
  switch (direction) {
    case 'SE': // Front-Right: Right limbs in front, Left limbs behind
      return ['leftArm', 'leftLeg', 'pelvis', 'torso', 'head', 'rightLeg', 'rightArm'];

    case 'SW': // Front-Left: Mirror of SE (Left limbs in front, Right limbs behind)
      return ['rightArm', 'rightLeg', 'pelvis', 'torso', 'head', 'leftLeg', 'leftArm'];

    case 'NE': // Rear-Right: Screen-Right (anatomical Left) in front, Head behind Torso
      return ['rightArm', 'rightLeg', 'head', 'pelvis', 'torso', 'leftLeg', 'leftArm'];

    case 'NW': // Rear-Left: Mirror of NE (Screen-Left / anatomical Right in front)
      return ['leftArm', 'leftLeg', 'head', 'pelvis', 'torso', 'rightLeg', 'rightArm'];
  }
}

export function getEffectiveEulerGroups(postureParams: PostureRigConfig): RigEulerGroups {
  const g = postureParams.eulerGroups;
  return {
    headNeck: g?.headNeck ?? {
      pitch: postureParams.headPitch ?? 0,
      yaw: postureParams.headYaw ?? 0,
      roll: postureParams.headRoll ?? 0,
    },
    torsoPelvis: g?.torsoPelvis ?? {
      pitch: postureParams.bodyPitch ?? 0,
      yaw: postureParams.bodyYaw ?? 0,
      roll: postureParams.bodyRoll ?? 0,
    },
    arms: g?.arms ?? { pitch: 0, yaw: 0, roll: 0 },
    legs: g?.legs ?? { pitch: 0, yaw: 0, roll: 0 },
  };
}

/**
 * Projects a vertical downward limb segment (0, length, 0) through projectIso25D
 * to derive a 2.5D rotation delta and foreshortening scale from synchronized Euler angles.
 */
function projectLimbSegmentEuler(
  length: number,
  euler: EulerAngles,
  baseDir: 'SE' | 'NE',
  yawCouplingSign: 1 | -1
): { rotDelta: number; scaleY: number } {
  const isZero =
    Math.abs(euler.pitch) < 1e-4 &&
    Math.abs(euler.yaw) < 1e-4 &&
    Math.abs(euler.roll) < 1e-4;
  if (isZero || length <= 0.01) {
    return { rotDelta: 0, scaleY: 1 };
  }

  // Give yaw a natural anatomical lever arm so Y-axis turning shifts paired limbs cleanly in 2.5D
  const pivot: Vec3 = { x: 0, y: 0, z: 0 };
  const yawRad = (euler.yaw * Math.PI) / 180;
  const effectiveEuler: EulerAngles = {
    pitch: euler.pitch,
    yaw: euler.yaw,
    roll: euler.roll,
  };

  // Start from downward segment with subtle anatomical bend depth when yaw is active
  const baseJoint: Vec3 = {
    x: 0,
    y: length,
    z: Math.sin(yawRad) * length * 0.24 * yawCouplingSign,
  };

  const proj = projectIso25D(baseJoint, pivot, effectiveEuler, baseDir);
  const segLen = Math.hypot(proj.x, proj.y);
  const rotDelta = segLen > 0.5 ? Math.atan2(proj.y, proj.x) - Math.PI * 0.5 : 0;
  const scaleY = clamp(segLen / length, 0.45, 1.15);
  return { rotDelta, scaleY };
}

/**
 * Builds localized 1.0H chibi head SVG paths (Y = -100 crown .. 0 chin).
 * - Upper cranium dome (0%-50% height, Y = -100..-50) and ear-side jaw (-X) are 100% invariant to cheekPlushness.
 * - Cheek Plushness (0..1) pulls ONLY the lower face-facing cheek (+X, Y = 55%-90% -> -45..-10)
 *   outward (+0..+9px) and slightly downward (+0..+3px) in front views (03 SE / 04 SW),
 *   and at 25% intensity (+0..+2.25px X, +0..+0.75px Y) in rear views (01 NE / 02 NW).
 */
export function buildLocalizedHeadPaths(
  cheekPlushness: number,
  headCheekShiftX = 0
): {
  frontHeadPath: string;
  backHeadPath: string;
  frontCheekApex: { x: number; y: number };
  rearCheekApex: { x: number; y: number };
} {
  const plush = clamp(cheekPlushness, 0, 1);
  const sx = headCheekShiftX;

  const frontOutX = plush * 9.0;
  const frontDownY = plush * 3.0;
  const rearOutX = frontOutX * 0.25;
  const rearDownY = frontDownY * 0.25;

  const f = (n: number) => n.toFixed(2);

  // Front 3/4 (03 SE base; 04 SW mirrored horizontally via scale(-1 1))
  // Upper dome (0%-50%, Y = -100..-50) and ear-side jaw (-X) have ZERO plush dependence.
  const fApexX = 47.5 + frontOutX * 0.88 + sx * 0.54;
  const fApexY = -19.5 + frontDownY * 0.85;
  const frontHeadPath = [
    `M ${f(-2.0 + sx * 0.32)} -100`,
    `C ${f(31.0 + sx * 0.42)} -100, ${f(52.0 + sx * 0.52)} -79, ${f(52.2 + sx * 0.56)} -50`,
    `C ${f(52.4 + frontOutX * 0.55 + sx * 0.56)} ${f(-39.0 + frontDownY * 0.35)}, ${f(51.8 + frontOutX + sx * 0.56)} ${f(-28.0 + frontDownY * 0.75)}, ${f(fApexX)} ${f(fApexY)}`,
    `C ${f(42.8 + frontOutX * 0.65 + sx * 0.48)} ${f(-10.5 + frontDownY)}, ${f(28.5 + sx * 0.42)} 0.2, ${f(9.5 + sx * 0.38)} 0.6`,
    `C ${f(-22.0 + sx * 0.28)} 1.8, ${f(-49.5 + sx * 0.24)} -10.5, ${f(-52.2 + sx * 0.22)} -42.5`,
    `C ${f(-54.0 + sx * 0.20)} -77.5, ${f(-33.0 + sx * 0.24)} -100, ${f(-2.0 + sx * 0.32)} -100 Z`,
  ].join(' ');

  // Rear 3/4 (01 NE base; 02 NW mirrored horizontally via scale(-1 1))
  // Broad rear cranium (-X) & top dome (Y = -100..-50) stay invariant; subtle 25% cheek peeks past +X.
  const rApexX = 47.0 + rearOutX * 0.88 + sx * 0.52;
  const rApexY = -19.0 + rearDownY * 0.85;
  const backHeadPath = [
    `M ${f(2.0 + sx * 0.32)} -100`,
    `C ${f(33.0 + sx * 0.42)} -100, ${f(53.2 + sx * 0.52)} -78, ${f(52.0 + sx * 0.56)} -50`,
    `C ${f(51.8 + rearOutX * 0.55 + sx * 0.54)} ${f(-38.5 + rearDownY * 0.35)}, ${f(51.2 + rearOutX + sx * 0.54)} ${f(-27.5 + rearDownY * 0.75)}, ${f(rApexX)} ${f(rApexY)}`,
    `C ${f(42.0 + rearOutX * 0.65 + sx * 0.44)} ${f(-10.2 + rearDownY)}, ${f(21.0 + sx * 0.38)} 1.6, ${f(-9.5 + sx * 0.32)} 0.6`,
    `C ${f(-38.5 + sx * 0.24)} -1.0, ${f(-53.5 + sx * 0.22)} -16, ${f(-53.0 + sx * 0.22)} -46`,
    `C ${f(-52.5 + sx * 0.20)} -79, ${f(-31.0 + sx * 0.24)} -100, ${f(2.0 + sx * 0.32)} -100 Z`,
  ].join(' ');

  return {
    frontHeadPath,
    backHeadPath,
    frontCheekApex: { x: fApexX, y: fApexY },
    rearCheekApex: { x: rApexX, y: rApexY },
  };
}

/**
 * Rule 3: Returns true when the equipped back hair drapes down over the ears in rear 3/4 views
 * (01 NE / 02 NW), driven by template metadata (`coversRearEars: true`) so all current and future
 * medium/full hairstyles automatically occlude HEAD_EAR with zero ear slivers poking out.
 */
export function doesHairCoverRearEar(hairBackTemplateId: string): boolean {
  if (!hairBackTemplateId || hairBackTemplateId === 'none') return false;
  return Boolean(SKIN_TEMPLATE_REGISTRY[hairBackTemplateId]?.coversRearEars);
}

/**
 * Rule 3: Returns the front side-locks SVG template href (draped at Z17 in front of shoulders
 * in 03 SE / 04 SW) for any medium/long hairstyle whose rear curtain renders at Z01.
 */
export function getHairFrontSideLocksHref(hairBackTemplateId: string): string | null {
  if (!hairBackTemplateId || hairBackTemplateId === 'none') return null;
  return SKIN_TEMPLATE_REGISTRY[hairBackTemplateId]?.frontSideLocksHref ?? null;
}

/**
 * Rule 2: Computes live 3/4 isometric headwear transform so caps, beanies, berets, and visors
 * conform smoothly to the head's yaw and pitch around the cranium pivot (0, -68).
 */
export function computeHeadwearIsoTransform(
  headEuler: EulerAngles,
  isFront: boolean,
  faceParallaxX: number,
  faceParallaxY: number
): {
  translateX: number;
  translateY: number;
  rotateDeg: number;
  scaleX: number;
  scaleY: number;
} {
  const yawNorm = clamp(headEuler.yaw / 45, -1, 1);
  const pitchNorm = clamp(headEuler.pitch / 30, -1, 1);
  const dirSign = isFront ? 1 : -1;
  const translateX = faceParallaxX * 0.38 + yawNorm * 2.4 * dirSign;
  const translateY = faceParallaxY * 0.34 + pitchNorm * 2.2 * dirSign;
  const rotateDeg = yawNorm * 2.2 * dirSign;
  const scaleX = 1 - Math.abs(yawNorm) * 0.025;
  const scaleY = 1 - Math.abs(pitchNorm) * 0.04;
  return { translateX, translateY, rotateDeg, scaleX, scaleY };
}

/**
 * Rule 5: Returns rear-view (01 NE / 02 NW) outward wrist splay and prop offset so ANY primary
 * held prop (tray, mug, cup, book) clears the rear hip silhouette cleanly without clipping.
 */
export function getRearPropClearance(propTemplateId: string | boolean): {
  armSplayRad: number;
  propOffsetX: number;
} {
  if (!propTemplateId || propTemplateId === 'none') {
    return { armSplayRad: 0, propOffsetX: 0 };
  }
  if (propTemplateId === true) {
    // Backward-compatible boolean signature (serving tray clearance ~6px)
    return { armSplayRad: 0.145, propOffsetX: -6.0 };
  }
  const tpl = SKIN_TEMPLATE_REGISTRY[propTemplateId];
  const clearancePx = tpl?.rearClearancePx ?? 3.5;
  // Scale arm splay smoothly from ~4px (standard mug/book/bag) to ~6px (wide tray)
  const armSplayRad = clearancePx >= 5.5 ? 0.145 : 0.095;
  return { armSplayRad, propOffsetX: -clearancePx };
}

// Fixed simulation step for device/refresh-rate independent spring physics (30Hz, 60Hz, 120Hz, 144Hz)
export const PHYSICS_FIXED_DT = 1 / 120;
const MAX_FRAME_DT = 0.05;
const TELEPORT_THRESHOLD_PX = 28;
const MAX_SPRING_ANGLE_RAD = 0.52;
const MAX_SPRING_VEL_RAD = 12;

const FRONT_34_BASE_ORDER: RenderSlotId[] = [
  'hairBack',
  'base_farArm',
  'wardrobe_farSleeve',
  'outer_farSleeve',
  'base_farLeg',
  'wardrobe_farLeg',
  'base_torso',
  'base_nearLeg',
  'wardrobe_nearLeg',
  'wardrobe_top',
  'outer_apron',
  'outer_coat',
  'acc_satchel',
  'base_head',
  'faceFeatures',
  'acc_glasses',
  'hairFront',
  'acc_hat',
  'acc_prop',
  'base_nearArm',
  'wardrobe_nearSleeve',
  'outer_nearSleeve',
  'acc_gloves',
];

const BACK_34_BASE_ORDER: RenderSlotId[] = [
  'base_nearArm',
  'wardrobe_nearSleeve',
  'outer_nearSleeve',
  'acc_gloves',
  'base_nearLeg',
  'wardrobe_nearLeg',
  'base_head',
  'faceFeatures',
  'acc_glasses',
  'hairFront',
  'hairBack',
  'acc_hat',
  'base_torso',
  'wardrobe_top',
  'outer_apron',
  'outer_coat',
  'acc_satchel',
  'base_farLeg',
  'wardrobe_farLeg',
  'acc_prop',
  'base_farArm',
  'wardrobe_farSleeve',
  'outer_farSleeve',
];

const DEFAULT_MANIFEST_INDEX: Record<RenderSlotId, number> = Object.fromEntries(
  LAYER_MANIFEST.map((m, idx) => [m.id, idx])
) as Record<RenderSlotId, number>;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeAngleRad(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

export function solveDynamicDepthOrder(
  direction: Direction4,
  userLayerOrder: RenderSlotId[],
  useManualOrderOverride: boolean
): SolvedDepthResult {
  const meta = DIRECTION_META[direction];
  const isBack = meta.orientation === 'BACK_34';
  const culled = new Set<RenderSlotId>();

  let ordered: RenderSlotId[];
  if (useManualOrderOverride) {
    ordered = userLayerOrder.filter((id) => !culled.has(id));
  } else {
    const baseTable = isBack ? BACK_34_BASE_ORDER : FRONT_34_BASE_ORDER;
    const baseRank = Object.fromEntries(baseTable.map((id, idx) => [id, idx])) as Record<
      RenderSlotId,
      number
    >;
    const userIndex = Object.fromEntries(userLayerOrder.map((id, idx) => [id, idx])) as Record<
      RenderSlotId,
      number
    >;

    ordered = baseTable
      .filter((id) => !culled.has(id))
      .sort((a, b) => {
        const biasA = ((userIndex[a] ?? 0) - DEFAULT_MANIFEST_INDEX[a]) * 0.45;
        const biasB = ((userIndex[b] ?? 0) - DEFAULT_MANIFEST_INDEX[b]) * 0.45;
        return baseRank[a] + biasA - (baseRank[b] + biasB);
      });
  }

  const rankMap = {} as Record<RenderSlotId, number>;
  for (const entry of LAYER_MANIFEST) {
    rankMap[entry.id] = -1;
  }
  ordered.forEach((id, idx) => {
    rankMap[id] = idx + 1;
  });

  return {
    ordered,
    culled,
    rankMap,
    invertedLimbs: meta.mirror,
  };
}

export function createSpringStates(): SpringRigRecord {
  return {
    hairBackSpring: { angle: 0, vel: 0, prevParentX: 0, prevParentY: 0, initialized: false },
    apronSpring: { angle: 0, vel: 0, prevParentX: 0, prevParentY: 0, initialized: false },
  };
}

export function cloneSpringStates(src: SpringRigRecord): SpringRigRecord {
  return {
    hairBackSpring: { ...src.hairBackSpring },
    apronSpring: { ...src.apronSpring },
  };
}

export function applySpringImpulse(springs: SpringRigRecord, impulseVel = 4.6): void {
  springs.hairBackSpring.vel = clamp(
    springs.hairBackSpring.vel + impulseVel,
    -MAX_SPRING_VEL_RAD,
    MAX_SPRING_VEL_RAD
  );
  springs.apronSpring.vel = clamp(
    springs.apronSpring.vel - impulseVel * 0.72,
    -MAX_SPRING_VEL_RAD,
    MAX_SPRING_VEL_RAD
  );
}

/**
 * Deterministic, frame-rate-independent damped harmonic spring step.
 * Uses fixed 120Hz substeps with semi-implicit Euler integration and teleport suppression.
 */
export function stepSpringBone(
  spring: SpringBoneState,
  parentX: number,
  parentY: number,
  parentRot: number,
  dt: number,
  bounceMult: number,
  stiffness: number,
  damping: number
): number {
  if (!spring.initialized) {
    spring.prevParentX = parentX;
    spring.prevParentY = parentY;
    spring.initialized = true;
    return spring.angle;
  }

  const clampedDt = clamp(dt, 0, MAX_FRAME_DT);
  if (clampedDt <= 0.00001) {
    return spring.angle;
  }

  const moveX = parentX - spring.prevParentX;
  const moveY = parentY - spring.prevParentY;
  const moveDist = Math.hypot(moveX, moveY);
  spring.prevParentX = parentX;
  spring.prevParentY = parentY;

  // Suppress extreme impulses when teleporting between animation presets or scrubbing
  const vx = moveDist > TELEPORT_THRESHOLD_PX ? 0 : moveX / clampedDt;
  const vy = moveDist > TELEPORT_THRESHOLD_PX ? 0 : moveY / clampedDt;

  const impulse = clamp((-vx * 0.0042 + vy * 0.00045) * bounceMult, -0.58, 0.58);
  const targetAngle = clamp(impulse - parentRot * 0.34 * bounceMult, -MAX_SPRING_ANGLE_RAD, MAX_SPRING_ANGLE_RAD);

  const safeStiff = clamp(stiffness, 20, 220);
  const safeDamp = clamp(damping, 2, 24);

  let remaining = clampedDt;
  while (remaining > 1e-6) {
    const h = Math.min(PHYSICS_FIXED_DT, remaining);
    const accel = (targetAngle - spring.angle) * safeStiff - spring.vel * safeDamp;
    spring.vel = clamp(spring.vel + accel * h, -MAX_SPRING_VEL_RAD, MAX_SPRING_VEL_RAD);
    spring.angle += spring.vel * h;
    if (spring.angle > MAX_SPRING_ANGLE_RAD) {
      spring.angle = MAX_SPRING_ANGLE_RAD;
      if (spring.vel > 0) spring.vel *= -0.25;
    } else if (spring.angle < -MAX_SPRING_ANGLE_RAD) {
      spring.angle = -MAX_SPRING_ANGLE_RAD;
      if (spring.vel < 0) spring.vel *= -0.25;
    }
    remaining -= h;
  }

  return spring.angle;
}

export function solveSkeletonFK(
  orientation: ViewOrientation,
  poseOverrides: Partial<Record<BoneId, LocalBonePose>>,
  manualAngles: Partial<Record<BoneId, number>>,
  rigParams: ParametricRigConfig,
  postureParams: PostureRigConfig,
  layerOffsets: LayerOffsetsConfig,
  springs: SpringRigRecord,
  dt: number,
  stepPhysics = true,
  proceduralEuler?: RigEulerGroups | null,
  primaryHeldProp: string | boolean = false
): Record<BoneId, WorldBoneTransform> {
  const world = {} as Record<BoneId, WorldBoneTransform>;

  const legDeltaY = (rigParams.legLength - 1.0) * 40 - rigParams.floorContactY;
  const torsoHeightDelta = (rigParams.heightRatio - 1.0) * 24;
  const deg2rad = Math.PI / 180;
  const isBack34 = orientation === 'BACK_34';
  const baseDir: 'SE' | 'NE' = isBack34 ? 'NE' : 'SE';

  // Slider override blending: manualEulerOffset + proceduralEuler
  const euler = blendManualAndProceduralEuler(
    getEffectiveEulerGroups(postureParams),
    proceduralEuler
  );
  const headEuler = euler.headNeck;
  const torsoEuler = euler.torsoPelvis;
  const armsEuler = euler.arms;
  const legsEuler = euler.legs;

  const zeroPivot: Vec3 = { x: 0, y: 0, z: 0 };

  // 30° isometric ground-plane 3D joint coordinates for 2.1H chunky chibi (projected via projectIso25D)
  // Produces exact +6.0u vertical stagger between near & far shoulders/hips/feet along the 30° iso axis:
  // SE (Front-Right): Near (-X, +Z) sits lower/forward (+3u Y, +depth); Far (+X, -Z) sits higher/back (-3u Y, -depth)
  // NE (Rear-Right): Screen-Right (+X, -Z -> anatomical Left) sits lower/forward (+3u Y, +depth); Screen-Left (-X, +Z -> anatomical Right) sits higher/back (-3u Y, -depth)
  const shoulderScale = rigParams.shoulderWidth * (1 + rigParams.torsoTaper * 0.25);
  const shoulderA = 9.125 * shoulderScale;
  const shoulderB = 15.125 * shoulderScale;
  const hipA = 5.2 * rigParams.pelvisWidth;
  const hipB = 11.2 * rigParams.pelvisWidth;

  const farShoulder3D: Vec3 = isBack34
    ? { x: shoulderB, y: -17.0 * rigParams.heightRatio, z: -shoulderA }
    : { x: shoulderA, y: -17.0 * rigParams.heightRatio, z: -shoulderB };
  const nearShoulder3D: Vec3 = isBack34
    ? { x: -shoulderB, y: -17.0 * rigParams.heightRatio, z: shoulderA }
    : { x: -shoulderA, y: -17.0 * rigParams.heightRatio, z: shoulderB };

  const farHip3D: Vec3 = isBack34
    ? { x: hipB, y: 12.0, z: -hipA }
    : { x: hipA, y: 12.0, z: -hipB };
  const nearHip3D: Vec3 = isBack34
    ? { x: -hipB, y: 12.0, z: hipA }
    : { x: -hipA, y: 12.0, z: hipB };

  // Apply torsoPelvis Yaw + Pitch via projectIso25D (Roll handled cleanly on spine bones so limbs follow)
  const torsoYawPitchOnly: EulerAngles = {
    pitch: torsoEuler.pitch,
    yaw: torsoEuler.yaw,
    roll: 0,
  };
  const projFarShoulder = projectIso25D(farShoulder3D, zeroPivot, torsoYawPitchOnly, baseDir);
  const projNearShoulder = projectIso25D(nearShoulder3D, zeroPivot, torsoYawPitchOnly, baseDir);
  const projFarHip = projectIso25D(farHip3D, zeroPivot, torsoYawPitchOnly, baseDir);
  const projNearHip = projectIso25D(nearHip3D, zeroPivot, torsoYawPitchOnly, baseDir);
  const projChestOffset = projectIso25D(
    { x: 0, y: -23 * rigParams.heightRatio, z: 0 },
    zeroPivot,
    torsoYawPitchOnly,
    baseDir
  );
  const projNeckOffset = projectIso25D(
    { x: 0.6, y: -25 * rigParams.heightRatio, z: 0 },
    zeroPivot,
    torsoYawPitchOnly,
    baseDir
  );

  // Synchronized 3D Euler projection for Both Arms (22+23=45u) and Both Legs (22+18=40u)
  const armSegProj = projectLimbSegmentEuler(22, armsEuler, baseDir, isBack34 ? -1 : 1);
  const forearmSegProj = projectLimbSegmentEuler(23, armsEuler, baseDir, isBack34 ? -1 : 1);
  const legSegProj = projectLimbSegmentEuler(22, legsEuler, baseDir, isBack34 ? -1 : 1);
  const calfSegProj = projectLimbSegmentEuler(18, legsEuler, baseDir, isBack34 ? -1 : 1);

  const headPitchRad = headEuler.pitch * deg2rad;
  const headPitchScaleY = 1 - Math.abs(Math.sin(headPitchRad)) * 0.11;
  const bodyPitchRad = torsoEuler.pitch * deg2rad;

  for (const bone of BONE_HIERARCHY) {
    const ov = poseOverrides[bone.id];
    const manualRot = manualAngles[bone.id] ?? 0;

    let lx = bone.restX + (ov?.dx ?? 0);
    let ly = bone.restY + (ov?.dy ?? 0);
    let lrot = bone.restRotation + (ov?.rot ?? 0) + manualRot;
    let lsx = ov?.scaleX ?? 1;
    let lsy = ov?.scaleY ?? 1;

    if (bone.id === 'nearShoulder') {
      // Rule 5: In rear 3/4 views (01 NE / 02 NW), apply a subtle outward wrist clearance offset
      // for ANY equipped primary held prop so trays, mugs, cups, and books stay outside the hip silhouette.
      const rearPropClearance = isBack34 ? getRearPropClearance(primaryHeldProp).armSplayRad : 0;
      lrot += rigParams.armRestSplay * deg2rad + armSegProj.rotDelta + rearPropClearance;
    } else if (bone.id === 'farShoulder') {
      lrot -= rigParams.armRestSplay * deg2rad;
      lrot += armSegProj.rotDelta;
    } else if (bone.id === 'nearElbow' || bone.id === 'farElbow') {
      lrot += rigParams.elbowBendBias * deg2rad + (forearmSegProj.rotDelta - armSegProj.rotDelta) * 0.35;
    } else if (bone.id === 'nearHip' || bone.id === 'farHip') {
      lrot += legSegProj.rotDelta;
    } else if (bone.id === 'nearKnee' || bone.id === 'farKnee') {
      lrot += (calfSegProj.rotDelta - legSegProj.rotDelta) * 0.35;
    }

    if (bone.id === 'farShoulder') {
      lx = projFarShoulder.x + (ov?.dx ?? 0);
      ly = projFarShoulder.y + (ov?.dy ?? 0);
    } else if (bone.id === 'nearShoulder') {
      lx = projNearShoulder.x + (ov?.dx ?? 0);
      ly = projNearShoulder.y + (ov?.dy ?? 0);
    } else if (bone.id === 'farHip') {
      lx = projFarHip.x + (ov?.dx ?? 0);
      ly = projFarHip.y + (ov?.dy ?? 0);
    } else if (bone.id === 'nearHip') {
      lx = projNearHip.x + (ov?.dx ?? 0);
      ly = projNearHip.y + (ov?.dy ?? 0);
    } else if (bone.id === 'neck_pivot') {
      lx = projNeckOffset.x + (ov?.dx ?? 0);
      ly = projNeckOffset.y + (ov?.dy ?? 0);
    }

    if (bone.id === 'pelvis_root') {
      ly -= legDeltaY;
      lrot += (postureParams.wholeBodyTilt + torsoEuler.roll * 0.35) * deg2rad;
    } else if (bone.id === 'chest_pivot') {
      lx = projChestOffset.x * 0.45 + (ov?.dx ?? 0);
      ly = projChestOffset.y - torsoHeightDelta * 0.35 + (ov?.dy ?? 0);
      lrot += (postureParams.chestLean + torsoEuler.roll * 0.65) * deg2rad;
      lsy *= 1 - Math.abs(Math.sin(bodyPitchRad)) * 0.08;
    } else if (bone.id === 'neck_pivot') {
      lrot += (postureParams.headTilt * 0.35 + headEuler.roll * 0.32) * deg2rad;
    } else if (bone.id === 'head_pivot') {
      // Neck Sink (-4px..+4px): translates HEAD_PIVOT vertically into shoulders without shifting NECK_PIVOT attachments
      ly += clamp(rigParams.neckSink ?? 0, -4, 4);
      lrot += (postureParams.headTilt * 0.65 + headEuler.roll * 0.68) * deg2rad;
      lsx *= rigParams.headHeight;
      lsy *= rigParams.headHeight * headPitchScaleY;
    } else if (bone.id === 'hairBackSpring') {
      lx = bone.restX + (ov?.dx ?? 0);
      ly = bone.restY + (ov?.dy ?? 0);
    } else if (bone.id === 'farShoulder' || bone.id === 'nearShoulder') {
      lsy *= rigParams.armLength * armSegProj.scaleY;
    } else if (bone.id === 'farElbow' || bone.id === 'nearElbow') {
      ly = bone.restY * rigParams.armLength + (ov?.dy ?? 0);
    } else if (bone.id === 'farHand' || bone.id === 'nearHand') {
      ly = bone.restY * rigParams.armLength + (ov?.dy ?? 0);
      lsy /= rigParams.armLength * armSegProj.scaleY;
    } else if (bone.id === 'prop_socket') {
      lx += layerOffsets.propSocketX;
      ly += layerOffsets.propSocketY;
    } else if (bone.id === 'farHip' || bone.id === 'nearHip') {
      lsy *= rigParams.legLength * legSegProj.scaleY;
    } else if (bone.id === 'farKnee' || bone.id === 'nearKnee') {
      ly = bone.restY * rigParams.legLength + (ov?.dy ?? 0);
    } else if (bone.id === 'farFoot' || bone.id === 'nearFoot') {
      ly = bone.restY * rigParams.legLength + (ov?.dy ?? 0);
      lsy /= rigParams.legLength * legSegProj.scaleY;
    } else if (bone.id === 'apronSpring') {
      ly += layerOffsets.apronOffset;
    }

    if (bone.parent === null) {
      world[bone.id] = { x: lx, y: ly, rotation: lrot, scaleX: lsx, scaleY: lsy };
      continue;
    }

    const parentW = world[bone.parent];
    const cosP = Math.cos(parentW.rotation);
    const sinP = Math.sin(parentW.rotation);

    const wx = parentW.x + (lx * parentW.scaleX * cosP - ly * parentW.scaleY * sinP);
    const wy = parentW.y + (lx * parentW.scaleX * sinP + ly * parentW.scaleY * cosP);

    if (bone.isSpring && (bone.id === 'hairBackSpring' || bone.id === 'apronSpring')) {
      const spring = springs[bone.id];
      const bounceMult =
        bone.id === 'hairBackSpring' ? layerOffsets.hairBounce : layerOffsets.apronSway;
      if (stepPhysics) {
        lrot += stepSpringBone(
          spring,
          wx,
          wy,
          parentW.rotation,
          dt,
          bounceMult,
          layerOffsets.springStiffness,
          layerOffsets.springDamping
        );
      } else {
        lrot += spring.angle;
      }
    }

    let finalWorldRot = parentW.rotation + lrot;
    if (bone.id === 'prop_socket' && layerOffsets.propAutoLevel) {
      finalWorldRot = (ov?.rot ?? 0) + manualRot;
    }

    world[bone.id] = {
      x: wx,
      y: wy,
      rotation: finalWorldRot,
      scaleX: parentW.scaleX * lsx,
      scaleY: parentW.scaleY * lsy,
    };
  }

  return world;
}

const PRESET_TO_ANIM_STATE: Partial<Record<AnimPresetId, AnimState>> = {
  Idle: 'idle',
  Walk: 'walk',
  Sit: 'sit',
  Sip: 'sip',
};

export function evaluateAnimationPreset(
  animId: AnimPresetId,
  timeSec: number,
  orientation: ViewOrientation,
  legLengthScale = 1.0
): {
  pose: Partial<Record<BoneId, LocalBonePose>>;
  proceduralEuler: RigEulerGroups;
  isSitting: boolean;
} {
  const pose: Partial<Record<BoneId, LocalBonePose>> = {};
  let isSitting = false;
  const deg2rad = Math.PI / 180;
  const mappedState = PRESET_TO_ANIM_STATE[animId];

  if (mappedState) {
    const proc = evaluateProceduralPose(mappedState, timeSec, legLengthScale);
    const art = proc.articulation;

    // Pass headNeck & torsoPelvis 3-axis procedural Euler directly so live 2.5D sliders blend cleanly on top.
    // Limb pitch/stride is applied per-limb via `articulation` below to prevent double-rotation while preserving live manual arm/leg slider offsets.
    const proceduralEuler: RigEulerGroups = {
      headNeck: { ...proc.euler.headNeck },
      torsoPelvis: { ...proc.euler.torsoPelvis },
      arms: { pitch: 0, yaw: proc.euler.arms.yaw, roll: 0 },
      legs: { pitch: 0, yaw: proc.euler.legs.yaw, roll: 0 },
    };

    // Isometric Projection Sign Flip:
    // In SE/NE (facing +X), negative SVG bone rotation swings limbs FORWARD toward +X.
    // Existing scaleX(-1) handles SW and NW automatically.
    pose.pelvis_root = { dy: proc.rootOffsetY, rot: 0 };
    pose.chest_pivot = { rot: 0 };
    pose.neck_pivot = { rot: 0 };
    pose.head_pivot = { rot: 0 };

    if (mappedState === 'idle') {
      const splayDeltaRad = (proc.euler.arms.roll - 3.5) * deg2rad;
      pose.farHip = { dy: -proc.rootOffsetY * 0.45 };
      pose.nearHip = { dy: -proc.rootOffsetY * 0.45 };
      pose.nearShoulder = { rot: -art.nearArmSwing * deg2rad + splayDeltaRad };
      pose.farShoulder = { rot: -art.farArmSwing * deg2rad - splayDeltaRad };
      pose.nearElbow = { rot: -art.nearElbowBend * 0.35 * deg2rad };
      pose.farElbow = { rot: -art.farElbowBend * 0.35 * deg2rad };
    } else if (mappedState === 'walk') {
      const splayNeutralize = 0.55;
      const nearHipRot = -art.nearLegStride * deg2rad;
      const farHipRot = -art.farLegStride * deg2rad;
      const nearKneeRot = Math.abs(art.nearKneeBend) * deg2rad;
      const farKneeRot = Math.abs(art.farKneeBend) * deg2rad;

      const nearLiftPx = (art.nearKneeBend / 42.0) * 3.6 * legLengthScale;
      const farLiftPx = (art.farKneeBend / 42.0) * 3.6 * legLengthScale;

      pose.nearHip = { rot: nearHipRot, dy: -nearLiftPx };
      pose.nearKnee = { rot: nearKneeRot };
      pose.nearFoot = { rot: -(nearHipRot + nearKneeRot) * 0.45 };
      pose.nearToe = { rot: Math.max(0, -nearHipRot) * 0.45 };

      pose.farHip = { rot: farHipRot, dy: -farLiftPx };
      pose.farKnee = { rot: farKneeRot };
      pose.farFoot = { rot: -(farHipRot + farKneeRot) * 0.45 };
      pose.farToe = { rot: Math.max(0, -farHipRot) * 0.45 };

      pose.nearShoulder = {
        rot: -BONE_BY_ID.nearShoulder.restRotation * splayNeutralize - art.nearArmSwing * deg2rad,
      };
      pose.nearElbow = { rot: -art.nearElbowBend * deg2rad };
      pose.farShoulder = {
        rot: -BONE_BY_ID.farShoulder.restRotation * splayNeutralize - art.farArmSwing * deg2rad,
      };
      pose.farElbow = { rot: -art.farElbowBend * deg2rad };
    } else if (mappedState === 'sit') {
      isSitting = true;
      const nearHipRot = -art.nearLegStride * deg2rad;
      const farHipRot = -art.farLegStride * deg2rad;
      // Anatomical flexion: bends shin straight down (+84°) from horizontal thigh (-82°)
      const nearKneeRot = Math.abs(art.nearKneeBend) * deg2rad;
      const farKneeRot = Math.abs(art.farKneeBend) * deg2rad;

      pose.nearHip = { dx: 1.2, dy: 0.5, rot: nearHipRot, scaleY: 0.92 };
      pose.nearKnee = { rot: nearKneeRot, scaleY: 0.96 };
      pose.nearFoot = { rot: -(nearHipRot + nearKneeRot) * 0.65 };
      pose.nearToe = { rot: 0.04 };

      pose.farHip = { dx: 1.6, dy: 0.5, rot: farHipRot, scaleY: 0.90 };
      pose.farKnee = { rot: farKneeRot, scaleY: 0.96 };
      pose.farFoot = { rot: -(farHipRot + farKneeRot) * 0.65 };
      pose.farToe = { rot: 0.04 };

      pose.nearShoulder = {
        rot: -BONE_BY_ID.nearShoulder.restRotation * 0.72 - art.nearArmSwing * deg2rad,
      };
      pose.nearElbow = { rot: -art.nearElbowBend * deg2rad };
      pose.farShoulder = {
        rot: -BONE_BY_ID.farShoulder.restRotation * 0.72 - art.farArmSwing * deg2rad,
      };
      pose.farElbow = { rot: -art.farElbowBend * deg2rad };
    } else if (mappedState === 'sip') {
      const sipWave = Math.max(0, Math.sin(timeSec * 1.57));
      const sipEase = sipWave * sipWave * (3 - 2 * sipWave);

      pose.farHip = { dy: -proc.rootOffsetY * 0.45 };
      pose.nearHip = { dy: -proc.rootOffsetY * 0.45 };

      // Near arm raises WRIST_NEAR (PROP_SOCKET) directly to mouth height; off-hand stays relaxed at hip
      pose.nearShoulder = {
        dx: 2.5 * sipEase,
        dy: -1.5 * sipEase,
        rot: -BONE_BY_ID.nearShoulder.restRotation * sipEase - art.nearArmSwing * deg2rad,
      };
      pose.nearElbow = {
        rot: -BONE_BY_ID.nearElbow.restRotation * sipEase - art.nearElbowBend * deg2rad,
      };
      // Natural gentle sip tilt toward the mouth while keeping mug level at rest
      pose.prop_socket = { rot: -0.26 * sipEase };

      pose.farShoulder = { rot: -art.farArmSwing * deg2rad };
      pose.farElbow = { rot: -art.farElbowBend * 0.35 * deg2rad };
    }

    return { pose, proceduralEuler, isSitting };
  }

  if (animId === 'Wave') {
    const waveOsc = Math.sin(timeSec * 8.2);
    const breath = Math.sin(timeSec * 2.4);
    pose.pelvis_root = { dy: breath * 0.9 };
    pose.chest_pivot = { rot: 0.045 + waveOsc * 0.018 };
    pose.neck_pivot = { rot: -0.02 };
    pose.head_pivot = { rot: -0.09 + waveOsc * 0.035 };

    if (orientation === 'FRONT_34') {
      pose.nearShoulder = { rot: 2.08 + waveOsc * 0.12 };
      pose.nearElbow = { rot: 0.56 + waveOsc * 0.26 };
      pose.nearHand = { rot: waveOsc * 0.18 };
      pose.farShoulder = { rot: -0.08 };
      pose.farElbow = { rot: -0.12 };
    } else {
      pose.nearShoulder = { rot: 2.02 + waveOsc * 0.12 };
      pose.nearElbow = { rot: 0.50 + waveOsc * 0.24 };
      pose.farShoulder = { rot: -0.06 };
      pose.farElbow = { rot: -0.1 };
    }
  }

  return { pose, proceduralEuler: ZERO_EULER_GROUPS, isSitting };
}

/**
 * Smoothly blends two local bone pose maps using Hermite smoothstep easing.
 */
export function blendPoses(
  fromPose: Partial<Record<BoneId, LocalBonePose>>,
  toPose: Partial<Record<BoneId, LocalBonePose>>,
  rawT: number
): Partial<Record<BoneId, LocalBonePose>> {
  const t = clamp(rawT, 0, 1);
  if (t <= 0) return fromPose;
  if (t >= 1) return toPose;
  const s = t * t * (3 - 2 * t);

  const merged: Partial<Record<BoneId, LocalBonePose>> = {};
  const keys = new Set<BoneId>([
    ...(Object.keys(fromPose) as BoneId[]),
    ...(Object.keys(toPose) as BoneId[]),
  ]);

  for (const id of keys) {
    const a = fromPose[id] ?? {};
    const b = toPose[id] ?? {};
    const rotA = a.rot ?? 0;
    const rotB = b.rot ?? 0;
    const rotDelta = normalizeAngleRad(rotB - rotA);

    merged[id] = {
      dx: (a.dx ?? 0) + ((b.dx ?? 0) - (a.dx ?? 0)) * s,
      dy: (a.dy ?? 0) + ((b.dy ?? 0) - (a.dy ?? 0)) * s,
      rot: rotA + rotDelta * s,
      scaleX: (a.scaleX ?? 1) + ((b.scaleX ?? 1) - (a.scaleX ?? 1)) * s,
      scaleY: (a.scaleY ?? 1) + ((b.scaleY ?? 1) - (a.scaleY ?? 1)) * s,
    };
  }

  return merged;
}

/**
 * Pure 2-Bone Analytical Cosine-Law Inverse Kinematics Solver for Arms & Legs.
 */
export function solveTwoBoneIkChain(
  rootBoneId: BoneId,
  midBoneId: BoneId,
  targetX: number,
  targetY: number,
  world: Record<BoneId, WorldBoneTransform>,
  rigParams: ParametricRigConfig,
  bendDirectionSign: 1 | -1
): { rootLocalManual: number; midLocalManual: number; angleDeg: number } | null {
  const rootDef = BONE_BY_ID[rootBoneId];
  const midDef = BONE_BY_ID[midBoneId];
  const rootW = world[rootBoneId];
  const parentWorldRot = rootDef.parent ? world[rootDef.parent].rotation : 0;

  const isArm = rootBoneId === 'nearShoulder' || rootBoneId === 'farShoulder';
  const lenScale = isArm ? rigParams.armLength : rigParams.legLength;
  const L1 = rootDef.length * lenScale;
  const L2 = midDef.length * lenScale;

  const dx = targetX - rootW.x;
  const dy = targetY - rootW.y;
  const rawDist = Math.hypot(dx, dy);
  if (rawDist < 2) return null;

  const minReach = Math.max(4, Math.abs(L1 - L2) + 1.5);
  const maxReach = Math.max(minReach + 1, L1 + L2 - 1.2);
  const d = clamp(rawDist, minReach, maxReach);

  const cosMid = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const midBendRad = bendDirectionSign * Math.acos(cosMid);

  const cosShoulderOffset = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const shoulderOffsetRad = bendDirectionSign * Math.acos(cosShoulderOffset);

  const targetAimWorld = Math.atan2(dy, dx) - Math.PI * 0.5;
  const desiredRootWorld = targetAimWorld - shoulderOffsetRad;

  const splayOffset =
    rootBoneId === 'nearShoulder'
      ? (rigParams.armRestSplay * Math.PI) / 180
      : rootBoneId === 'farShoulder'
        ? (-rigParams.armRestSplay * Math.PI) / 180
        : 0;
  const elbowBiasOffset = isArm ? (rigParams.elbowBendBias * Math.PI) / 180 : 0;

  let rootLocalManual = normalizeAngleRad(
    desiredRootWorld - parentWorldRot - rootDef.restRotation - splayOffset
  );
  const rootMin = ((rootDef.minDeg ?? -150) * Math.PI) / 180;
  const rootMax = ((rootDef.maxDeg ?? 150) * Math.PI) / 180;
  rootLocalManual = clamp(rootLocalManual, rootMin, rootMax);

  let midLocalManual = normalizeAngleRad(midBendRad - midDef.restRotation - elbowBiasOffset);
  const midMin = ((midDef.minDeg ?? -135) * Math.PI) / 180;
  const midMax = ((midDef.maxDeg ?? 135) * Math.PI) / 180;
  midLocalManual = clamp(midLocalManual, midMin, midMax);

  return {
    rootLocalManual,
    midLocalManual,
    angleDeg: Math.round((midLocalManual * 180) / Math.PI),
  };
}

export function boneMatrix(b: WorldBoneTransform): string {
  const cos = Math.cos(b.rotation);
  const sin = Math.sin(b.rotation);
  const a = (cos * b.scaleX).toFixed(4);
  const bVal = (sin * b.scaleX).toFixed(4);
  const c = (-sin * b.scaleY).toFixed(4);
  const d = (cos * b.scaleY).toFixed(4);
  return `matrix(${a} ${bVal} ${c} ${d} ${b.x.toFixed(2)} ${b.y.toFixed(2)})`;
}

export function getInteractiveNodeWorldPos(
  node: DraggableNodeSpec,
  world: Record<BoneId, WorldBoneTransform>
): { x: number; y: number } {
  const b = world[node.boneForPosition];
  const ox = node.tipOffsetX ?? 0;
  const oy = node.tipOffsetY ?? 0;
  if (ox === 0 && oy === 0) {
    return { x: b.x, y: b.y };
  }
  const cos = Math.cos(b.rotation);
  const sin = Math.sin(b.rotation);
  return {
    x: b.x + ox * b.scaleX * cos - oy * b.scaleY * sin,
    y: b.y + ox * b.scaleX * sin + oy * b.scaleY * cos,
  };
}
