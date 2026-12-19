import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAST_PRESETS,
  DIRECTIONS,
  FRONT_AUTO_DEPTH_ORDER,
  BACK_AUTO_DEPTH_ORDER,
  LAYER_MANIFEST,
  RIG_VERSION,
  SIMULATION_ANIM_PRESETS,
} from './constants';
import { evaluateCapsuleRig, solveCapsuleDepthOrder } from './capsuleEngine';
import { buildCapsuleRigPresetPayload, parseCapsuleRigPresetJson } from './exporters';
import type { CapsuleLayerId, CapsuleRigPreset } from './types';

function getPresetById(id: string): CapsuleRigPreset {
  const found = CAST_PRESETS.find((p) => p.id === id);
  assert.ok(found, `Expected preset "${id}" to exist in CAST_PRESETS`);
  return found;
}

test('evaluateCapsuleRig is pure, deterministic, and produces finite values across all 7 simulation poses and 4 directions', () => {
  const barista = getPresetById('b1_terracotta');

  for (const animDef of SIMULATION_ANIM_PRESETS) {
    for (const dir of DIRECTIONS) {
      const a = evaluateCapsuleRig(barista, animDef.id, 1.37, { direction: dir });
      const b = evaluateCapsuleRig(barista, animDef.id, 1.37, { direction: dir });

      assert.deepStrictEqual(a, b, `Mismatch for ${animDef.id} @ ${dir}`);
      assert.equal(Number.isFinite(a.hopY), true);
      assert.equal(Number.isFinite(a.waddleRollRad), true);
      assert.equal(Number.isFinite(a.orientationArrow.tipX), true);
      assert.equal(Number.isFinite(a.orientationArrow.tipY), true);

      for (const layer of Object.values(a.layers)) {
        assert.equal(Number.isFinite(layer.x), true, `NaN x in ${layer.layerId}`);
        assert.equal(Number.isFinite(layer.y), true, `NaN y in ${layer.layerId}`);
        assert.equal(Number.isFinite(layer.rotation), true, `NaN rotation in ${layer.layerId}`);
      }
    }
  }
});

test('12-layer Auto-Depth enforces Front (SE/SW) and Back (NE/NW) order with L08/L09 culled in rear views', () => {
  const defaultOrder = LAYER_MANIFEST.map((m) => m.id) as CapsuleLayerId[];

  const se = solveCapsuleDepthOrder('SE', defaultOrder, false);
  const sw = solveCapsuleDepthOrder('SW', defaultOrder, false);
  assert.deepStrictEqual(se.ordered, FRONT_AUTO_DEPTH_ORDER);
  assert.deepStrictEqual(sw.ordered, FRONT_AUTO_DEPTH_ORDER);
  assert.equal(se.culled.size, 0);

  const ne = solveCapsuleDepthOrder('NE', defaultOrder, false);
  const nw = solveCapsuleDepthOrder('NW', defaultOrder, false);
  assert.deepStrictEqual(ne.ordered, BACK_AUTO_DEPTH_ORDER);
  assert.deepStrictEqual(nw.ordered, BACK_AUTO_DEPTH_ORDER);
  assert.equal(ne.culled.has('L08'), true);
  assert.equal(ne.culled.has('L09'), true);
  assert.equal(ne.culled.size, 2);
});

test('Auto-Level Held Prop locks L12 rotation to 0 during peak Walk Waddle roll and unlocks when disabled', () => {
  const barista = getPresetById('b1_terracotta');
  // Peak waddle occurs near sin(phase * PI * 2.4) = 1 -> phase = 0.5 / 2.4
  const peakPhase = 0.5 / 2.4;

  const leveled = evaluateCapsuleRig(barista, 'Walk Waddle', peakPhase, { direction: 'SE' });
  assert.ok(
    Math.abs(leveled.waddleRollRad) > 0.04 && Math.abs(leveled.waddleRollRad) <= 0.11,
    `Expected steady waddle roll (0.04..0.11 rad), got ${leveled.waddleRollRad}`
  );
  assert.equal(leveled.layers.L12.rotation, 0, 'L12 must stay horizon-leveled when propAutoLevel=true');

  const unleashedPreset: CapsuleRigPreset = {
    ...barista,
    physics: { ...barista.physics, propAutoLevel: false },
  };
  const tilted = evaluateCapsuleRig(unleashedPreset, 'Walk Waddle', peakPhase, { direction: 'SE' });
  assert.notEqual(
    tilted.layers.L12.rotation,
    0,
    'L12 should follow near arm rotation when propAutoLevel=false'
  );
});

test('Walk Waddle keeps body steady while arms swing contrapposto and feet lift and stride forward', () => {
  const commuter = getPresetById('patron_commuter');
  const swingPhase = 0; // cos(0) = 1 -> peak far foot lift
  const stridePhase = 0.5 / 2.4; // sin(PI/2) = 1 -> peak opposite stride & arm swing
  const oppStridePhase = 1.5 / 2.4;

  const atLift = evaluateCapsuleRig(commuter, 'Walk Waddle', swingPhase, { direction: 'SE' });
  const atStrideA = evaluateCapsuleRig(commuter, 'Walk Waddle', stridePhase, { direction: 'SE' });
  const atStrideB = evaluateCapsuleRig(commuter, 'Walk Waddle', oppStridePhase, { direction: 'SE' });

  // Steady torso
  assert.ok(Math.abs(atStrideA.waddleRollRad) <= 0.11, `Expected steady torso roll, got ${atStrideA.waddleRollRad}`);
  assert.ok(atStrideA.hopY <= 5, `Expected subtle body hopY (<=5), got ${atStrideA.hopY}`);

  // Feet visibly lift off ground during swing without disappearing behind the belly
  assert.ok(atLift.farFootBobY > 5.5 && atLift.farFootBobY <= 8, `Expected visible far foot lift (5.5..8px), got ${atLift.farFootBobY}`);
  assert.equal(atLift.nearFootBobY, 0, 'Near foot should stay planted during far foot swing');

  // Feet stride horizontally forward/back across the cycle
  const footSpanA = atStrideA.nodes.farFoot.x - atStrideA.nodes.nearFoot.x;
  const footSpanB = atStrideB.nodes.farFoot.x - atStrideB.nodes.nearFoot.x;
  assert.ok(
    Math.abs(footSpanA - footSpanB) > 45,
    `Expected strong forward/back foot stride shift (>45px), got ${Math.abs(footSpanA - footSpanB)}`
  );

  // Arms swing clearly in opposite directions between stride peaks
  const armDelta = Math.abs(atStrideA.layers.L11.rotation - atStrideB.layers.L11.rotation);
  assert.ok(armDelta > 0.7, `Expected expressive arm swing (>0.7 rad), got ${armDelta}`);
});

test('3/4 orientation arrows and head/chest biases follow SE (+X,+Y) and NE (+X,-Y) headings', () => {
  const commuter = getPresetById('patron_commuter');
  const se = evaluateCapsuleRig(commuter, 'Idle', 0, { direction: 'SE' });
  const ne = evaluateCapsuleRig(commuter, 'Idle', 0, { direction: 'NE' });

  // SE arrow points right & slightly down (+X, +Y); NE arrow points right & slightly up (+X, -Y)
  assert.ok(se.orientationArrow.tipX > se.orientationArrow.originX);
  assert.ok(se.orientationArrow.tipY > se.orientationArrow.originY);
  assert.ok(ne.orientationArrow.tipX > ne.orientationArrow.originX);
  assert.ok(ne.orientationArrow.tipY < ne.orientationArrow.originY);

  // Front center shifts +X; rear back center shifts -X
  assert.ok(se.nodes.headFace.x > 0 && se.nodes.chestCrossbar.x > 0);
  assert.ok(ne.nodes.headFace.x < 0 && ne.nodes.chestCrossbar.x < 0);
});

test('Sit & Sip enables seated mode and tucks stub feet forward (+X)', () => {
  const reader = getPresetById('patron_reader');
  const sitting = evaluateCapsuleRig(reader, 'Sit & Sip', 0.8, { direction: 'SE' });
  const standing = evaluateCapsuleRig(reader, 'Idle', 0.8, { direction: 'SE' });

  assert.equal(sitting.isSitting, true);
  assert.equal(standing.isSitting, false);
  assert.ok(sitting.footForwardTuckX > 8, `Expected positive forward foot tuck, got ${sitting.footForwardTuckX}`);
  assert.ok(
    sitting.nodes.bodyCom.y > standing.nodes.bodyCom.y,
    'Expected capsule COM to drop onto cushion when sitting'
  );
});

test('style4-capsule-v1 JSON export and import round-trips B1 Terracotta and Commuter bit-for-bit', () => {
  const defaultOrder = LAYER_MANIFEST.map((m) => m.id) as CapsuleLayerId[];
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, 1])
  ) as Record<CapsuleLayerId, number>;

  for (const id of ['b1_terracotta', 'patron_commuter']) {
    const preset = getPresetById(id);
    const payload = buildCapsuleRigPresetPayload({
      presetMeta: {
        id: preset.id,
        label: preset.label,
        subtitle: preset.subtitle,
        role: preset.role,
      },
      finish: preset.finish,
      proportions: preset.proportions,
      wardrobe: preset.wardrobe,
      physics: preset.physics,
      pose: preset.pose,
      animPreset: 'Carry Serve',
      capturedKeyframes: [],
      userLayerOrder: defaultOrder,
      useManualOrderOverride: false,
      hiddenLayers: new Set(),
      soloLayers: new Set(),
      layerOpacity: defaultOpacity,
    });

    assert.equal(payload.rigVersion, RIG_VERSION);
    const json = JSON.stringify(payload, null, 2);
    const hydrated = parseCapsuleRigPresetJson(json);

    assert.equal(hydrated.finish, preset.finish);
    assert.deepStrictEqual(hydrated.proportions, preset.proportions);
    assert.deepStrictEqual(hydrated.wardrobe, preset.wardrobe);
    assert.deepStrictEqual(hydrated.physics, preset.physics);
    assert.deepStrictEqual(hydrated.pose, preset.pose);
    assert.equal(hydrated.activeAnimPreset, 'Carry Serve');
  }

  // Rejects legacy or invalid rigVersion
  assert.throws(() => parseCapsuleRigPresetJson(JSON.stringify({ rigVersion: 'legacy-2.1h' })));
});
