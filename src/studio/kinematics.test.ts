import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BONE_BY_ID,
  DEFAULT_LAYER_OFFSETS,
  DEFAULT_POSTURE_PARAMS,
  DEFAULT_RIG_PARAMS,
  LAYER_MANIFEST,
} from './constants';
import {
  applySpringImpulse,
  blendPoses,
  buildLocalizedHeadPaths,
  computeHeadwearIsoTransform,
  COS_30,
  createSpringStates,
  doesHairCoverRearEar,
  evaluateAnimationPreset,
  getHairFrontSideLocksHref,
  getRearPropClearance,
  getZOrder,
  projectIso25D,
  SIN_30,
  solveDynamicDepthOrder,
  solveSkeletonFK,
  solveTwoBoneIkChain,
  stepSpringBone,
} from './kinematics';

test('2.1H ultra-chibi mannequin bone hierarchy enforces normalized 1.0H/0.6H/0.5H proportions (210px total)', () => {
  assert.equal(BONE_BY_ID.pelvis_root.restY, -62);
  assert.equal(BONE_BY_ID.chest_pivot.restY, -23);
  assert.equal(BONE_BY_ID.neck_pivot.restY, -25);
  assert.equal(BONE_BY_ID.head_pivot.length, 100);
  assert.equal(BONE_BY_ID.farShoulder.length, 22);
  assert.equal(BONE_BY_ID.nearShoulder.length, 22);
  assert.equal(BONE_BY_ID.farElbow.length, 23);
  assert.equal(BONE_BY_ID.nearElbow.length, 23);
  assert.equal(BONE_BY_ID.farHip.length, 22);
  assert.equal(BONE_BY_ID.nearHip.length, 22);
  assert.equal(BONE_BY_ID.farKnee.length, 18);
  assert.equal(BONE_BY_ID.nearKnee.length, 18);
  assert.equal(BONE_BY_ID.farFoot.length, 10);
  assert.equal(BONE_BY_ID.nearFoot.length, 10);
});

test('Idle and Walk lock pelvis, chest, neck, and head rotations to 0 for dead-straight upright balance', () => {
  const times = [0, 0.25, 0.65, 1.3];
  for (const animId of ['Idle', 'Walk'] as const) {
    for (const orientation of ['FRONT_34', 'BACK_34'] as const) {
      for (const t of times) {
        const { pose } = evaluateAnimationPreset(animId, t, orientation);
        assert.equal(pose.pelvis_root?.rot ?? 0, 0, `${animId} ${orientation} t=${t} pelvis_root.rot`);
        assert.equal(pose.chest_pivot?.rot ?? 0, 0, `${animId} ${orientation} t=${t} chest_pivot.rot`);
        assert.equal(pose.neck_pivot?.rot ?? 0, 0, `${animId} ${orientation} t=${t} neck_pivot.rot`);
        assert.equal(pose.head_pivot?.rot ?? 0, 0, `${animId} ${orientation} t=${t} head_pivot.rot`);
      }
    }
  }
});

test('spring physics is frame-rate independent across 30Hz, 60Hz, and 120Hz', () => {
  const simulate = (hz: number) => {
    const spring = createSpringStates().hairBackSpring;
    const dt = 1 / hz;
    stepSpringBone(spring, 0, 0, 0, dt, 1.0, 82, 8.4);
    for (let i = 1; i <= hz; i++) {
      const t = i * dt;
      const px = Math.sin(t * 6.6) * 8;
      const py = -Math.abs(Math.sin(t * 6.6)) * 3;
      stepSpringBone(spring, px, py, 0.05 * Math.sin(t * 6.6), dt, 1.0, 82, 8.4);
    }
    return spring.angle;
  };

  const angle30 = simulate(30);
  const angle60 = simulate(60);
  const angle120 = simulate(120);

  assert.equal(Number.isFinite(angle30), true);
  assert.equal(Number.isFinite(angle60), true);
  assert.equal(Number.isFinite(angle120), true);
  assert.ok(Math.abs(angle120 - angle60) < 0.015, `120Hz (${angle120}) vs 60Hz (${angle60})`);
  assert.ok(Math.abs(angle120 - angle30) < 0.03, `120Hz (${angle120}) vs 30Hz (${angle30})`);
});

test('spring physics suppresses extreme teleport jumps and lag spikes without NaN or blowup', () => {
  const spring = createSpringStates().hairBackSpring;
  stepSpringBone(spring, 0, 0, 0, 0.016, 1.5, 100, 8);
  const angleAfterTeleport = stepSpringBone(spring, 200, -150, 0, 1.5, 1.5, 100, 8);
  assert.equal(Number.isFinite(angleAfterTeleport), true);
  assert.ok(Math.abs(angleAfterTeleport) <= 0.52);

  const rigSprings = createSpringStates();
  applySpringImpulse(rigSprings, 6.0);
  for (let i = 0; i < 180; i++) {
    stepSpringBone(rigSprings.hairBackSpring, 0, 0, 0, 1 / 60, 1.0, 82, 8.4);
  }
  assert.ok(Math.abs(rigSprings.hairBackSpring.angle) < 0.01);
});

test('2-bone analytical cosine-law IK reaches target wrist accurately on 2.1H stubby arm', () => {
  const springs = createSpringStates();
  const baseWorld = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false
  );

  // Target comfortably within 15+14=29px stubby arm reach
  const shoulder = baseWorld.nearShoulder;
  const targetX = shoulder.x + 15;
  const targetY = shoulder.y + 14;

  const solved = solveTwoBoneIkChain(
    'nearShoulder',
    'nearElbow',
    targetX,
    targetY,
    baseWorld,
    DEFAULT_RIG_PARAMS,
    -1
  );
  assert.ok(solved !== null, 'IK should return a valid solution');

  const posedWorld = solveSkeletonFK(
    'FRONT_34',
    {},
    {
      nearShoulder: solved!.rootLocalManual,
      nearElbow: solved!.midLocalManual,
    },
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false
  );

  const err = Math.hypot(posedWorld.nearHand.x - targetX, posedWorld.nearHand.y - targetY);
  assert.ok(err < 1.5, `Expected wrist within 1.5px of target, got ${err.toFixed(3)}px`);
});

test('dynamic depth solver swaps hairBack, keeps hairFront and acc_glasses unculled in BACK_34, and marks mirrored limbs', () => {
  const defaultOrder = LAYER_MANIFEST.map((m) => m.id);
  const frontSE = solveDynamicDepthOrder('SE', defaultOrder, false);
  const frontSW = solveDynamicDepthOrder('SW', defaultOrder, false);
  const backNE = solveDynamicDepthOrder('NE', defaultOrder, false);

  assert.equal(frontSE.invertedLimbs, false);
  assert.equal(frontSW.invertedLimbs, true);
  assert.ok(
    frontSE.rankMap.hairBack < frontSE.rankMap.base_head,
    'In FRONT_34 hairBack renders behind base_head'
  );
  assert.ok(
    backNE.rankMap.hairBack > backNE.rankMap.base_head,
    'In BACK_34 hairBack renders in front of base_head'
  );
  assert.equal(backNE.culled.has('hairFront'), false, 'hairFront remains unculled in BACK_34');
  assert.equal(backNE.culled.has('acc_glasses'), false, 'acc_glasses remains unculled in BACK_34');
  assert.ok(backNE.rankMap.hairFront > 0);
  assert.ok(backNE.rankMap.acc_glasses > 0);
});

test('pose crossfade blending smoothly interpolates between Idle and Sit', () => {
  const idle = evaluateAnimationPreset('Idle', 0.2, 'FRONT_34').pose;
  const sit = evaluateAnimationPreset('Sit', 0.2, 'FRONT_34').pose;

  const mid = blendPoses(idle, sit, 0.5);
  assert.ok(mid.pelvis_root && typeof mid.pelvis_root.dy === 'number');
  const expectedMidDy = ((idle.pelvis_root?.dy ?? 0) + (sit.pelvis_root?.dy ?? 0)) * 0.5;
  assert.ok(Math.abs((mid.pelvis_root!.dy ?? 0) - expectedMidDy) < 0.001);
});

test('projectIso25D projects onto 30-degree isometric ground plane and mirrors SW/NW exactly', () => {
  const joint = { x: 10, y: -20, z: 4 };
  const pivot = { x: 0, y: 0, z: 0 };
  const zero = { pitch: 0, yaw: 0, roll: 0 };

  const se = projectIso25D(joint, pivot, zero, 'SE');
  const sw = projectIso25D(joint, pivot, zero, 'SW');
  const ne = projectIso25D(joint, pivot, zero, 'NE');
  const nw = projectIso25D(joint, pivot, zero, 'NW');

  assert.ok(Math.abs(se.x - (10 - 4) * COS_30) < 1e-6);
  assert.ok(Math.abs(se.y - (-20 + (10 + 4) * SIN_30)) < 1e-6);
  assert.equal(se.depth, 14);
  assert.equal(se.flipX, 1);
  assert.equal(se.isRearView, false);

  assert.ok(Math.abs(sw.x + se.x) < 1e-6, 'SW mirrors SE screenX');
  assert.ok(Math.abs(sw.y - se.y) < 1e-6, 'SW preserves screenY');
  assert.equal(sw.flipX, -1);
  assert.equal(sw.isRearView, false);

  assert.ok(Math.abs(nw.x + ne.x) < 1e-6, 'NW mirrors NE screenX');
  assert.equal(ne.isRearView, true);
  assert.equal(nw.isRearView, true);
});

test('getZOrder returns exact back-to-front draw orders for SE, SW, NE, and NW', () => {
  assert.deepEqual(getZOrder('SE'), [
    'leftArm',
    'leftLeg',
    'pelvis',
    'torso',
    'head',
    'rightLeg',
    'rightArm',
  ]);
  assert.deepEqual(getZOrder('SW'), [
    'rightArm',
    'rightLeg',
    'pelvis',
    'torso',
    'head',
    'leftLeg',
    'leftArm',
  ]);
  assert.deepEqual(getZOrder('NE'), [
    'rightArm',
    'rightLeg',
    'head',
    'pelvis',
    'torso',
    'leftLeg',
    'leftArm',
  ]);
  assert.deepEqual(getZOrder('NW'), [
    'leftArm',
    'leftLeg',
    'head',
    'pelvis',
    'torso',
    'rightLeg',
    'rightArm',
  ]);
});

test('30-degree isometric projection staggers near/far limbs vertically and synchronizes paired Euler limb groups', () => {
  const springs = createSpringStates();
  const frontRest = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false
  );
  const backRest = solveSkeletonFK(
    'BACK_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false
  );

  // SE (FRONT_34): near (screen-left) limbs sit ~6u lower (+Y) than far (screen-right) limbs
  assert.ok(
    frontRest.nearFoot.y > frontRest.farFoot.y + 5.5,
    `SE nearFoot (${frontRest.nearFoot.y.toFixed(1)}) should sit ~6u lower than farFoot (${frontRest.farFoot.y.toFixed(1)})`
  );
  assert.ok(
    frontRest.nearShoulder.y > frontRest.farShoulder.y + 5.5,
    `SE nearShoulder (${frontRest.nearShoulder.y.toFixed(1)}) should sit ~6u lower than farShoulder (${frontRest.farShoulder.y.toFixed(1)})`
  );

  // NE (BACK_34): screen-right (far bone = anatomical left) sits ~6u lower (+Y) than screen-left (near bone = anatomical right)
  assert.ok(
    backRest.farFoot.y > backRest.nearFoot.y + 5.5,
    `NE screen-right foot (${backRest.farFoot.y.toFixed(1)}) should sit ~6u lower than screen-left foot (${backRest.nearFoot.y.toFixed(1)})`
  );

  // Synchronized Both Arms & Both Legs Euler groups rotate paired limbs identically
  const posed = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    {
      ...DEFAULT_POSTURE_PARAMS,
      eulerGroups: {
        headNeck: { pitch: 0, yaw: 0, roll: 0 },
        torsoPelvis: { pitch: 0, yaw: 0, roll: 0 },
        arms: { pitch: 35, yaw: 15, roll: 20 },
        legs: { pitch: -25, yaw: 10, roll: 12 },
      },
    },
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false
  );

  const nearArmDelta = posed.nearShoulder.rotation - frontRest.nearShoulder.rotation;
  const farArmDelta = posed.farShoulder.rotation - frontRest.farShoulder.rotation;
  assert.ok(
    Math.abs(nearArmDelta) > 0.1 && Math.abs(nearArmDelta - farArmDelta) < 1e-6,
    `Paired arms must share identical Euler rotation delta (near=${nearArmDelta.toFixed(4)}, far=${farArmDelta.toFixed(4)})`
  );

  const nearLegDelta = posed.nearHip.rotation - frontRest.nearHip.rotation;
  const farLegDelta = posed.farHip.rotation - frontRest.farHip.rotation;
  assert.ok(
    Math.abs(nearLegDelta) > 0.1 && Math.abs(nearLegDelta - farLegDelta) < 1e-6,
    `Paired legs must share identical Euler rotation delta (near=${nearLegDelta.toFixed(4)}, far=${farLegDelta.toFixed(4)})`
  );
});

test('evaluateProceduralPose drives idle, walk, sit, and sip curves with legLengthScale support', async () => {
  const { evaluateProceduralPose, blendManualAndProceduralEuler } = await import('./evaluatePose');

  const idle = evaluateProceduralPose('idle', 0.5, 1.0);
  assert.equal(idle.articulation.nearLegStride, 0);
  assert.equal(idle.articulation.farLegStride, 0);
  assert.ok(Math.abs(idle.rootOffsetY) <= 1.85);

  const walk = evaluateProceduralPose('walk', Math.PI / (2 * 7.5), 0.9);
  assert.ok(walk.articulation.nearLegStride > 20, 'Walk stride swings near leg forward at peak');
  assert.ok(walk.articulation.farLegStride < -20, 'Walk stride swings far leg backward at peak');
  assert.ok(walk.articulation.nearArmSwing < -20, 'Walk near arm counter-swings opposite near leg');
  assert.ok(walk.articulation.farArmSwing > 20, 'Walk far arm counter-swings opposite far leg');

  const sit10 = evaluateProceduralPose('sit', 0, 1.0);
  const sit09 = evaluateProceduralPose('sit', 0, 0.9);
  assert.ok(sit10.rootOffsetY > sit09.rootOffsetY, 'Sit seat drop scales with legLengthScale');
  assert.equal(sit10.articulation.nearLegStride, 82.0);
  assert.equal(sit10.articulation.nearKneeBend, -84.0);

  const sipPeak = evaluateProceduralPose('sip', 1.0, 1.0);
  assert.ok(sipPeak.euler.headNeck.pitch < -8, 'Sip tilts head back at peak');
  assert.ok(sipPeak.articulation.nearArmSwing > 55, 'Sip raises near arm toward mouth');
  assert.ok(sipPeak.articulation.nearElbowBend > 85, 'Sip bends near elbow to mouth height');

  const blended = blendManualAndProceduralEuler(
    {
      headNeck: { pitch: 10, yaw: -15, roll: 5 },
      torsoPelvis: { pitch: 4, yaw: 6, roll: -3 },
      arms: { pitch: -20, yaw: 0, roll: 5 },
      legs: { pitch: 12, yaw: 4, roll: 0 },
    },
    sipPeak.euler
  );
  assert.ok(Math.abs(blended.headNeck.pitch - (10 + sipPeak.euler.headNeck.pitch)) < 1e-6);
  assert.ok(Math.abs(blended.headNeck.yaw - (-15 + sipPeak.euler.headNeck.yaw)) < 1e-6);
  assert.ok(Math.abs(blended.arms.pitch - (-20 + sipPeak.euler.arms.pitch)) < 1e-6);
});

test('prop_socket is locked to WRIST_NEAR (nearHand) and rises to mouth height during Sip while Sit points shins vertically down', () => {
  assert.equal(BONE_BY_ID.prop_socket.parent, 'nearHand');

  const springs = createSpringStates();
  const restEval = evaluateAnimationPreset('Idle', 0, 'FRONT_34', 1.0);
  const sipEval = evaluateAnimationPreset('Sip', 1.0, 'FRONT_34', 1.0);
  const sitEval = evaluateAnimationPreset('Sit', 0.0, 'FRONT_34', 1.0);

  const restWorld = solveSkeletonFK(
    'FRONT_34',
    restEval.pose,
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    springs,
    0.016,
    false,
    restEval.proceduralEuler
  );
  const sipWorld = solveSkeletonFK(
    'FRONT_34',
    sipEval.pose,
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    sipEval.proceduralEuler
  );
  const sitWorld = solveSkeletonFK(
    'FRONT_34',
    sitEval.pose,
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    sitEval.proceduralEuler
  );

  assert.ok(
    sipWorld.prop_socket.y < restWorld.prop_socket.y - 45,
    `Expected Sip prop_socket (${sipWorld.prop_socket.y.toFixed(1)}) to rise >=45u above rest (${restWorld.prop_socket.y.toFixed(1)})`
  );
  assert.ok(
    sitWorld.nearKnee.x > sitWorld.nearHip.x + 15,
    `Sit thigh should pitch forward toward +X (hip.x=${sitWorld.nearHip.x.toFixed(1)}, knee.x=${sitWorld.nearKnee.x.toFixed(1)})`
  );
  assert.ok(
    Math.abs(sitWorld.nearFoot.x - sitWorld.nearKnee.x) < 6,
    `Sit shin should hang nearly straight down vertically (knee.x=${sitWorld.nearKnee.x.toFixed(1)}, foot.x=${sitWorld.nearFoot.x.toFixed(1)})`
  );
});

test('buildLocalizedHeadPaths isolates Cheek Plushness to lower face-facing cheek (25% in rear view) while keeping upper dome and ear-side jaw invariant', () => {
  const zero = buildLocalizedHeadPaths(0, 0);
  const full = buildLocalizedHeadPaths(1, 0);

  // Upper 0%-50% dome (M .. first C segment to Y=-50) must be bit-for-bit identical
  const getSegments = (d: string) => d.split(' C ');
  const fZero = getSegments(zero.frontHeadPath);
  const fFull = getSegments(full.frontHeadPath);
  assert.equal(fZero[0], fFull[0], 'Crown start point stays invariant');
  assert.equal(fZero[1], fFull[1], 'Upper 0%-50% front dome stays untouched by Cheek Plushness');
  assert.equal(fZero[4], fFull[4], 'Ear-side lower jaw curve (-X) stays strictly anchored');
  assert.equal(fZero[5], fFull[5], 'Ear-side upper dome (-X) stays strictly anchored');

  // Rear upper dome and broad back cranium (-X) stay invariant
  const bZero = getSegments(zero.backHeadPath);
  const bFull = getSegments(full.backHeadPath);
  assert.equal(bZero[0], bFull[0], 'Rear crown start stays invariant');
  assert.equal(bZero[1], bFull[1], 'Rear upper 0%-50% dome stays invariant');
  assert.equal(bZero[4], bFull[4], 'Rear cranium lower -X stays invariant');
  assert.equal(bZero[5], bFull[5], 'Rear cranium upper -X stays invariant');

  // Front cheek expands outward (~+7.92px at apex from +9px handle) and downward (~+2.55px at apex from +3px handle)
  const frontDx = full.frontCheekApex.x - zero.frontCheekApex.x;
  const frontDy = full.frontCheekApex.y - zero.frontCheekApex.y;
  assert.ok(frontDx > 7.5 && frontDx < 8.5, `Expected front cheek apex +X ~7.92px, got ${frontDx.toFixed(2)}`);
  assert.ok(frontDy > 2.2 && frontDy < 2.9, `Expected front cheek apex +Y ~2.55px, got ${frontDy.toFixed(2)}`);

  // Rear cheek receives exact 25% intensity
  const rearDx = full.rearCheekApex.x - zero.rearCheekApex.x;
  const rearDy = full.rearCheekApex.y - zero.rearCheekApex.y;
  assert.ok(Math.abs(rearDx - frontDx * 0.25) < 0.05, `Expected rear cheek X to be 25% of front (${rearDx.toFixed(2)} vs ${(frontDx * 0.25).toFixed(2)})`);
  assert.ok(Math.abs(rearDy - frontDy * 0.25) < 0.05, `Expected rear cheek Y to be 25% of front (${rearDy.toFixed(2)} vs ${(frontDy * 0.25).toFixed(2)})`);
});

test('neckSink translates HEAD_PIVOT vertically without shifting NECK_PIVOT attachments', () => {
  const base = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    { ...DEFAULT_RIG_PARAMS, neckSink: 0 },
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false
  );
  const sunk = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    { ...DEFAULT_RIG_PARAMS, neckSink: 4 },
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false
  );
  const raised = solveSkeletonFK(
    'FRONT_34',
    {},
    {},
    { ...DEFAULT_RIG_PARAMS, neckSink: -4 },
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false
  );

  assert.equal(sunk.neck_pivot.y, base.neck_pivot.y, 'NECK_PIVOT must not shift with positive neckSink');
  assert.equal(raised.neck_pivot.y, base.neck_pivot.y, 'NECK_PIVOT must not shift with negative neckSink');
  assert.ok(Math.abs(sunk.head_pivot.y - (base.head_pivot.y + 4)) < 1e-4, 'HEAD_PIVOT sinks +4px');
  assert.ok(Math.abs(raised.head_pivot.y - (base.head_pivot.y - 4)) < 1e-4, 'HEAD_PIVOT lifts -4px');
});

test('rear views (01 NE / 02 NW) offset WRIST_NEAR outward by ~6px when holding a serving tray', () => {
  const noTray = solveSkeletonFK(
    'BACK_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    null,
    false
  );
  const withTray = solveSkeletonFK(
    'BACK_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    null,
    true
  );

  // In BACK_34 unmirrored NE, nearHand is on local -X; outward clearance pushes nearHand.x further negative (~-6px)
  const outwardShift = noTray.nearHand.x - withTray.nearHand.x;
  assert.ok(
    outwardShift >= 5.0 && outwardShift <= 8.0,
    `Expected rear tray outward wrist offset ~6px, got ${outwardShift.toFixed(2)}px`
  );
});

test('doesHairCoverRearEar and getHairFrontSideLocksHref drive Rule 3 hair occlusion and Z01/Z17 split from template metadata', () => {
  assert.equal(doesHairCoverRearEar('short_bob_back'), true);
  assert.equal(doesHairCoverRearEar('wavy_long_back'), true);
  assert.equal(doesHairCoverRearEar('low_bun_back'), false);
  assert.equal(doesHairCoverRearEar('none'), false);

  assert.equal(getHairFrontSideLocksHref('short_bob_back'), '#tpl_short_bob_sidelocks_front34');
  assert.equal(getHairFrontSideLocksHref('wavy_long_back'), '#tpl_wavy_long_sidelocks_front34');
  assert.equal(getHairFrontSideLocksHref('low_bun_back'), null);
  assert.equal(getHairFrontSideLocksHref('none'), null);
});

test('computeHeadwearIsoTransform conforms headwear smoothly to head yaw/pitch across front and rear views', () => {
  const neutralFront = computeHeadwearIsoTransform({ pitch: 0, yaw: 0, roll: 0 }, true, 0, 0);
  assert.equal(neutralFront.translateX, 0);
  assert.equal(neutralFront.rotateDeg, 0);
  assert.equal(neutralFront.scaleX, 1);

  const yawRightFront = computeHeadwearIsoTransform({ pitch: 15, yaw: 30, roll: 0 }, true, 4, 2);
  const yawRightRear = computeHeadwearIsoTransform({ pitch: 15, yaw: 30, roll: 0 }, false, 4, 2);
  assert.ok(yawRightFront.rotateDeg > 0, 'Front headwear tilts subtly with positive head yaw');
  assert.ok(yawRightRear.rotateDeg < 0, 'Rear headwear mirrors yaw tilt sign opposite front view');
  assert.ok(yawRightFront.scaleY < 1, 'Pitch subtly foreshortens headwear vertical dome');
});

test('getRearPropClearance and solveSkeletonFK apply outward rear-view wrist clearance for ALL single held props', () => {
  assert.equal(getRearPropClearance('none').armSplayRad, 0);
  assert.equal(getRearPropClearance('none').propOffsetX, 0);
  assert.ok(getRearPropClearance('prop_latte_mug').armSplayRad > 0);
  assert.ok(getRearPropClearance('prop_paperback_book').propOffsetX < 0);
  assert.ok(getRearPropClearance('prop_pastry_bag').propOffsetX < 0);
  assert.ok(
    Math.abs(getRearPropClearance('prop_serving_tray').propOffsetX) >
      Math.abs(getRearPropClearance('prop_latte_mug').propOffsetX),
    'Wide tray gets larger rear clearance than compact mug'
  );

  const bareRear = solveSkeletonFK(
    'BACK_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    null,
    'none'
  );
  const mugRear = solveSkeletonFK(
    'BACK_34',
    {},
    {},
    DEFAULT_RIG_PARAMS,
    DEFAULT_POSTURE_PARAMS,
    DEFAULT_LAYER_OFFSETS,
    createSpringStates(),
    0.016,
    false,
    null,
    'prop_latte_mug'
  );
  const outwardShift = bareRear.nearHand.x - mugRear.nearHand.x;
  assert.ok(
    outwardShift >= 3.0 && outwardShift <= 6.0,
    `Expected subtle ~4px rear outward wrist clearance for latte mug, got ${outwardShift.toFixed(2)}px`
  );
});



