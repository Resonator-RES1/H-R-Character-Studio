import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARTIST_COLOR_PALETTES,
  BODY_ARCHETYPES,
  BODY_ARCHETYPE_BY_ID,
  CAST_PRESETS,
  COLOR_MEDIUMS,
  DEFAULT_PROPORTIONS,
  DIRECTIONS,
  FRONT_AUTO_DEPTH_ORDER,
  BACK_AUTO_DEPTH_ORDER,
  LAYER_MANIFEST,
  LIGNE_CLAIRE_INK_HEX,
  PUPPET_LIGHTING_RIG_PALETTES,
  PUPPET_MIN_DETAIL_GAUGE,
  PUPPET_WORLD_FOOTPRINT_TILES,
  RIG_VERSION,
  SIMULATION_ANIM_PRESETS,
  UNCLAD_WARDROBE,
  WARDROBE_CATEGORIES,
} from '../constants';
import {
  evaluatePuppetLightingPass,
  resolveEffectiveStickerEnabled,
} from '../capsuleRenderer';
import {
  buildHairSkullSvgTransform,
  classifyHairVolume,
  resolveExtensionHatMode,
  resolveHatFitProfile,
  solveHairRig,
} from '../hairEngine';
import {
  STUDIO_LIGHTING_PRESET_LIST,
  STUDIO_SHADER_MODE_OPTIONS,
  applyStudioLightingPreset,
  createDefaultStudioLightingConfig,
} from '../../shell/studioLighting';
import {
  ANIMATION_SCHEMA_VERSION,
  applyVolumeSquash,
  bakeProceduralPresetToClip,
  buildAnimationSheetPayload,
  buildPingPongClip,
  buildSingleClipPayload,
  createNeutralStopMotionPose,
  evaluateAnimationClipPose,
  findNearestKeyframe,
  getAdjacentKeyframes,
  getNeighborKeyframeTarget,
  mirrorStopMotionPose,
  nudgeFreeKeyframeTime,
  parseAnimationSheetJson,
  reverseClipKeyframes,
  spaceKeyframesEvenly,
  STARTER_ANIMATION_CLIPS,
} from '../animationSystem';
import {
  applyCapsuleSpringImpulse,
  areCapsuleSpringsSettled,
  buildCapsuleSvgPath,
  computeCapsuleMetrics,
  createCapsuleSprings,
  evaluateCapsuleRig,
  getCapsuleHalfWidthAtY,
  solveCapsuleDepthOrder,
  stepCapsuleSprings,
} from '../capsuleEngine';
import { renderStyle4VectorSvgSheet } from '../puppetExport/capsuleSvgExport';
import { computeBodyAdaptationFrame } from '../bodyAdaptation';
import {
  applyBodyExpressionPreset,
  blendExpressionConfigs,
  BODY_EXPRESSION_PRESETS,
  DEFAULT_EXPRESSION,
  evaluateExpressionFrame,
  EXPRESSION_EYE_SHAPE_OPTIONS,
  EXPRESSION_MOUTH_SHAPE_OPTIONS,
  EXPRESSION_PRESET_BY_ID,
  EXPRESSION_PRESETS,
  EXPRESSION_TELL_OPTIONS,
  sampleOrganicBlink,
  sampleSaccadeGaze,
} from '../expressionEngine';
import {
  createExpressionInferenceState,
  INFERENCE_SMOOTHING_OPTIONS,
  isExpressionInferenceSettled,
  stepExpressionInference,
} from '../expressionInference';
import { buildCapsuleRigPresetPayload, parseCapsuleRigPresetJson } from '../puppetExport/exporters';
import {
  assemblePuppetSystemUpdateEntries,
  assembleRuntimeBundleEntries,
  buildPuppetSystemUpdateManifest,
  buildStoreZip,
  buildStyle4AdapterSource,
  computeCrc32,
  ENGINE_VERSION,
} from '../puppetExport/runtimeZipCore';
import {
  buildPreviewWardrobe,
  findPresetsUsingPiece,
  isPieceEquippedOnWardrobe,
  WARDROBE_CATALOG,
} from '../wardrobeCatalog';
import {
  computeDioramaSpriteHeight,
  resolveDirectionFromAzimuth,
} from '../../shell/stage/dioramaMath';
import type { CapsuleLayerId, CapsuleRigPreset } from '../types';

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
    Math.abs(leveled.waddleRollRad) > 0.08 && Math.abs(leveled.waddleRollRad) <= 0.18,
    `Expected Spec 2 waddle sway arc (0.08..0.18 rad), got ${leveled.waddleRollRad}`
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

test('Walk Waddle executes Spec 2 3-step waddle kinematics with zero hip-to-foot separation across the entire cycle', () => {
  const commuter = getPresetById('patron_commuter');
  const swingPhase = 0; // cos(0) = 1 -> peak far foot swing
  const stridePhase = 0.5 / 2.4; // sin(PI/2) = 1 -> peak opposite stride & sway arc
  const oppStridePhase = 1.5 / 2.4;

  const atLift = evaluateCapsuleRig(commuter, 'Walk Waddle', swingPhase, { direction: 'SE' });
  const atStrideA = evaluateCapsuleRig(commuter, 'Walk Waddle', stridePhase, { direction: 'SE' });
  const atStrideB = evaluateCapsuleRig(commuter, 'Walk Waddle', oppStridePhase, { direction: 'SE' });

  // Frame 1: Gentle Waddle Sway Arc (~±8.2 deg) & subtle Y-spring hop
  assert.ok(
    Math.abs(atStrideA.waddleRollRad) >= 0.08 && Math.abs(atStrideA.waddleRollRad) <= 0.18,
    `Expected Spec 2 waddle sway arc (0.08..0.18 rad), got ${atStrideA.waddleRollRad}`
  );
  assert.ok(atStrideA.hopY <= 4, `Expected subtle Y-spring hopY (<=4), got ${atStrideA.hopY}`);

  // Frame 2: Attached ground pivot (swing foot lifts via hip hinge, planted foot stays grounded)
  assert.ok(
    atLift.farFootBobY > 3.5 && atLift.farFootBobY <= 5.5,
    `Expected contiguous far foot swing driver (3.5..5.5), got ${atLift.farFootBobY}`
  );
  assert.equal(atLift.nearFootBobY, 0, 'Near foot should stay planted during far foot swing');

  // Frame 3: Contiguous hip-to-foot stride via bone rotation with zero detached pegs
  const footSpanA = atStrideA.nodes.farFoot.x - atStrideA.nodes.nearFoot.x;
  const footSpanB = atStrideB.nodes.farFoot.x - atStrideB.nodes.nearFoot.x;
  assert.ok(
    Math.abs(footSpanA - footSpanB) > 10 && Math.abs(footSpanA - footSpanB) < 42,
    `Expected contiguous hip-hinged foot stride shift (10..42px), got ${Math.abs(footSpanA - footSpanB)}`
  );

  // Arms swing clearly in opposite directions between stride peaks (contrapposto)
  const armDelta = Math.abs(atStrideA.layers.L11.rotation - atStrideB.layers.L11.rotation);
  assert.ok(armDelta > 0.45, `Expected expressive contrapposto arm swing (>0.45 rad), got ${armDelta}`);

  // Strict zero separation invariant across 24 sampled walk frames in all 4 isometric angles
  for (const dir of DIRECTIONS) {
    for (let i = 0; i < 24; i++) {
      const phase = i / 24;
      const f = evaluateCapsuleRig(commuter, 'Walk Waddle', phase, { direction: dir });
      assert.equal(
        f.legSeparationDistance,
        0,
        `Expected legSeparationDistance === 0 at Walk Waddle phase=${phase.toFixed(3)} dir=${dir}, got ${f.legSeparationDistance}`
      );
      const farBoneDist = Math.hypot(
        f.nodes.farFoot.x - f.nodes.farHip.x,
        f.nodes.farFoot.y - f.nodes.farHip.y
      );
      const nearBoneDist = Math.hypot(
        f.nodes.nearFoot.x - f.nodes.nearHip.x,
        f.nodes.nearFoot.y - f.nodes.nearHip.y
      );
      assert.ok(
        Math.abs(farBoneDist - f.effectiveLegBoneLength) < 1e-6,
        `Far foot drifted from hip socket bone length (${farBoneDist} vs ${f.effectiveLegBoneLength})`
      );
      assert.ok(
        Math.abs(nearBoneDist - f.effectiveLegBoneLength) < 1e-6,
        `Near foot drifted from hip socket bone length (${nearBoneDist} vs ${f.effectiveLegBoneLength})`
      );
    }
  }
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

test('Main-game runtime ZIP builder produces valid deterministic STORE archive with complete folder entries', () => {
  // Known IEEE 802.3 CRC-32 check value for ASCII "123456789" === 0xCBF43926
  const checkBytes = new TextEncoder().encode('123456789');
  assert.equal(computeCrc32(checkBytes), 0xcbf43926);

  const barista = getPresetById('b1_terracotta');
  const entries = assembleRuntimeBundleEntries(
    { activePreset: barista },
    {
      typesTs: 'export type Direction4 = "NE" | "NW" | "SE" | "SW";',
      constantsTs: 'export const RIG_VERSION = "style4-capsule-v1";',
      expressionEngineTs: 'export function evaluateExpressionFrame() {}',
      expressionInferenceTs: 'export function stepExpressionInference() {}',
      expressionRendererTs: 'export function drawExpressiveFace() {}',
      capsuleEngineTs: 'export function evaluateCapsuleRig() {}',
      capsuleRendererTs: 'export function renderCapsulePuppetToContext() {}',
      wardrobeExtendedRendererTs: 'export function drawExtendedGarment() { return false; }',
      wardrobeAtelierRendererTs: 'export function drawFootwearOverlay() {}',
    }
  );

  assert.equal(entries.length, 13);
  assert.ok(entries.every((e) => e.path.startsWith('style4-capsule-runtime/')));
  assert.ok(entries.some((e) => e.path === 'style4-capsule-runtime/expressionInference.ts'));

  const adapterSrc = buildStyle4AdapterSource();
  assert.ok(adapterSrc.includes('stepExpressionInference('));
  assert.ok(adapterSrc.includes('evaluateCapsuleRig(effectivePreset, state.animState, state.phaseSec'));
  assert.ok(adapterSrc.includes('renderCapsulePuppetToContext('));
  assert.ok(adapterSrc.includes('state.texture.source.update()'));

  const zipA = buildStoreZip(entries);
  const zipB = buildStoreZip(entries);
  assert.deepStrictEqual(zipA, zipB, 'ZIP output must be bit-for-bit deterministic');

  const view = new DataView(zipA.buffer, zipA.byteOffset, zipA.byteLength);
  // Local file header signature at start ("PK\x03\x04")
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of Central Directory signature at tail ("PK\x05\x06")
  const eocdOffset = zipA.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), entries.length);
  assert.equal(view.getUint16(eocdOffset + 10, true), entries.length);
});

test('Wardrobe catalog indexes 250+ genuinely distinct silhouettes (zero colorway clones), Footwear L02, and NE rear orientation for back hair', () => {
  assert.ok(
    WARDROBE_CATALOG.length >= 250,
    `Expected >=250 genuine catalog items (no color-clone padding), got ${WARDROBE_CATALOG.length}`
  );
  const keys = new Set<string>();
  const validLayers = new Set(LAYER_MANIFEST.map((m) => m.id));

  for (const entry of WARDROBE_CATALOG) {
    assert.equal(keys.has(entry.key), false, `Duplicate catalog key: ${entry.key}`);
    assert.equal(entry.key.includes('__'), false, `Unexpected colorway clone key: ${entry.key}`);
    keys.add(entry.key);
    assert.equal(validLayers.has(entry.layerId), true, `Invalid layerId for ${entry.key}`);
    assert.ok(entry.label.length > 0);
    assert.ok(entry.facingBehavior.length > 0);
  }

  // Every Back Hair piece must automatically showcase in NE rear orientation
  const backHairItems = WARDROBE_CATALOG.filter((e) => e.slotId === 'hairBack');
  assert.ok(backHairItems.length >= 20, `Expected >=20 distinct Back Hair silhouettes, got ${backHairItems.length}`);
  for (const item of backHairItems) {
    assert.equal(item.recommendedDirection, 'NE', `Expected ${item.key} to showcase in NE`);
    assert.equal(item.isRearShowcase, true);
  }

  // Rear packs also showcase in NE
  const backpack = WARDROBE_CATALOG.find((e) => e.key === 'scarfOrBag:mini_backpack');
  assert.ok(backpack, 'Expected scarfOrBag:mini_backpack in catalog');
  assert.equal(backpack.recommendedDirection, 'NE');
  assert.equal(backpack.isRearShowcase, true);

  // New Footwear category & L02 slot
  const footwearItems = WARDROBE_CATALOG.filter((e) => e.slotId === 'footwear');
  assert.ok(footwearItems.length >= 16, `Expected >=16 distinct Footwear silhouettes, got ${footwearItems.length}`);
  const maryJanes = WARDROBE_CATALOG.find((e) => e.key === 'footwear:mary_janes');
  assert.ok(maryJanes, 'Expected footwear:mary_janes in catalog');
  assert.equal(maryJanes.layerId, 'L02');
  assert.equal(maryJanes.categoryId, 'FOOTWEAR');
  assert.equal(maryJanes.culledInRear, false);

  const bibApron = WARDROBE_CATALOG.find((e) => e.key === 'apron:bib_apron');
  assert.ok(bibApron, 'Expected apron:bib_apron in catalog');
  assert.equal(bibApron.culledInRear, false);
  const usingBib = findPresetsUsingPiece(bibApron);
  assert.ok(usingBib.some((p) => p.id === 'b1_terracotta'));
  assert.ok(usingBib.some((p) => p.id === 'b2_sage'));

  const faceSmile = WARDROBE_CATALOG.find((e) => e.key === 'face:cozy_smile');
  assert.ok(faceSmile, 'Expected face:cozy_smile in catalog');
  assert.equal(faceSmile.culledInRear, true, 'Face layer L08 must be flagged culled in rear views');

  const barista = getPresetById('b1_terracotta');
  const preview = buildPreviewWardrobe(
    bibApron,
    'mannequin',
    barista.wardrobe,
    '#5F7F6B',
    null,
    'watercolor'
  );
  assert.equal(isPieceEquippedOnWardrobe(bibApron, preview), true);
  assert.equal(preview.apronHex, '#5F7F6B');
  assert.equal(preview.colorMedium, 'watercolor');
  assert.equal(preview.garmentStyle, 'none', 'Bare mannequin preview must strip unrelated slots');

  // Artistic color mediums and 6 artist swatch palettes (96 swatches total)
  assert.equal(COLOR_MEDIUMS.length, 5);
  assert.equal(ARTIST_COLOR_PALETTES.length, 6);
  const totalSwatches = ARTIST_COLOR_PALETTES.reduce((sum, p) => sum + p.swatches.length, 0);
  assert.equal(totalSwatches, 96);
  const copic = ARTIST_COLOR_PALETTES.find((p) => p.id === 'copic_markers');
  assert.ok(copic && copic.swatches.every((s) => Boolean(s.code)), 'Copic palette must include marker codes');
});

test('Unified core body shape removes ARCHETYPE catalog tab, preserves legacy JSON fallback, and anchors legs into pelvis', () => {
  const archetypes = WARDROBE_CATALOG.filter((e) => e.slotId === 'bodyArchetype');
  assert.equal(archetypes.length, 0, 'ARCHETYPE selector must be removed from live catalog');
  assert.equal(
    WARDROBE_CATEGORIES.some((c) => c.id === 'ARCHETYPE'),
    false,
    'ARCHETYPE tab must be removed from WARDROBE_CATEGORIES'
  );

  const legacyPreset = getPresetById('b1_terracotta');
  const legacyWardrobe = { ...legacyPreset.wardrobe };
  delete legacyWardrobe.bodyArchetype;
  const hydrated = parseCapsuleRigPresetJson(
    JSON.stringify({
      rigVersion: RIG_VERSION,
      finish: legacyPreset.finish,
      proportions: legacyPreset.proportions,
      wardrobe: legacyWardrobe,
      physics: legacyPreset.physics,
      pose: legacyPreset.pose,
    })
  );
  assert.equal(hydrated.wardrobe.bodyArchetype, 'classic_bean');

  // Regression guard: leg/shoe top (-28.0 local) must overlap strictly above torso bottom across all angles & poses
  const m = computeCapsuleMetrics(DEFAULT_PROPORTIONS);
  const legTopLocalY = -28.0;
  for (const dir of ['NE', 'NW', 'SE', 'SW'] as const) {
    for (const anim of ['Idle', 'Walk Waddle', 'Hop Turn'] as const) {
      for (const phase of [0, 0.25, 0.5, 0.75]) {
        const f = evaluateCapsuleRig(legacyPreset, anim, phase, { direction: dir, staticPoseOnly: anim === 'Idle' });
        const pelvisBottomWorldY = f.nodes.bodyCom.y + m.bottomLocalY * f.nodes.bodyCom.scaleY;
        const farLegTopY = f.nodes.farFoot.y + legTopLocalY * f.nodes.farFoot.scaleY;
        const nearLegTopY = f.nodes.nearFoot.y + legTopLocalY * f.nodes.nearFoot.scaleY;
        assert.ok(
          farLegTopY < pelvisBottomWorldY - 4,
          `Far leg detached on ${dir}/${anim}/${phase}: ${farLegTopY} vs ${pelvisBottomWorldY}`
        );
        assert.ok(
          nearLegTopY < pelvisBottomWorldY - 4,
          `Near leg detached on ${dir}/${anim}/${phase}: ${nearLegTopY} vs ${pelvisBottomWorldY}`
        );
      }
    }
  }
});

test('Puppet System Update ZIP exporter produces valid deterministic engine-only archive with SYSTEM_UPDATE.json manifest', () => {
  const mockSources = {
    typesTs: 'export type Direction4 = "NE" | "NW" | "SE" | "SW";',
    constantsTs: 'export const RIG_VERSION = "style4-capsule-v1";',
    expressionEngineTs: 'export function evaluateExpressionFrame() {}',
    expressionInferenceTs: 'export function stepExpressionInference() {}',
    expressionRendererTs: 'export function drawExpressiveFace() {}',
    capsuleEngineTs: 'export function evaluateCapsuleRig() {}',
    capsuleRendererTs: 'export function renderCapsulePuppetToContext() {}',
    wardrobeExtendedRendererTs: 'export function drawExtendedGarment() { return false; }',
    wardrobeAtelierRendererTs: 'export function drawFootwearOverlay() {}',
    wardrobeCatalogTs: 'export const WARDROBE_CATALOG = [];',
    animationSystemTs: 'export function evaluateAnimationClipPose() {}',
  };

  const manifest = buildPuppetSystemUpdateManifest(mockSources);
  assert.equal(manifest.engineVersion, ENGINE_VERSION);
  assert.equal(manifest.rigVersion, RIG_VERSION);
  assert.equal(manifest.preservesHostPresets, true);
  assert.equal(manifest.modules.length, 13);
  assert.ok(manifest.modules.some((m) => m.file === 'animationSystem.ts'));
  assert.ok(manifest.modules.some((m) => m.file === 'expressionEngine.ts'));
  assert.ok(manifest.modules.some((m) => m.file === 'expressionInference.ts'));
  assert.ok(manifest.modules.some((m) => m.file === 'expressionRenderer.ts'));
  for (const mod of manifest.modules) {
    assert.match(mod.crc32, /^[0-9A-F]{8}$/);
    assert.ok(mod.bytes > 0);
  }

  const entries = assemblePuppetSystemUpdateEntries(mockSources);
  assert.equal(entries.length, 15);
  assert.ok(entries.every((e) => e.path.startsWith('puppet-system-update/')));
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/SYSTEM_UPDATE.json'));
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/UPDATE_GUIDE.md'));
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/expressionInference.ts'));
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/animationSystem.ts'));
  assert.equal(
    entries.some((e) => e.path.endsWith('presets.json')),
    false,
    'Engine-only system update must never overwrite host presets.json'
  );

  const zipA = buildStoreZip(entries);
  const zipB = buildStoreZip(entries);
  assert.deepStrictEqual(zipA, zipB);
});

test('Stop-motion animationSystem handles step holds, interpolation, looping, baking, mirroring, and onion skin lookup', () => {
  const stepClip = {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'test_step',
    name: 'Step Test',
    durationSec: 2.0,
    fps: 10,
    loop: true,
    keyframes: [
      {
        id: 'k0',
        timeSec: 0,
        easing: 'step' as const,
        pose: createNeutralStopMotionPose({ hopY: 0, nearArmDeg: 10, farArmDeg: -5 }),
      },
      {
        id: 'k1',
        timeSec: 1.0,
        easing: 'linear' as const,
        pose: createNeutralStopMotionPose({ hopY: 20, nearArmDeg: 90, farArmDeg: -25 }),
      },
    ],
  };

  // Step hold stays locked at k0 until k1 arrives
  assert.equal(evaluateAnimationClipPose(stepClip, 0.5).hopY, 0);
  assert.equal(evaluateAnimationClipPose(stepClip, 0.99).nearArmDeg, 10);
  // Linear segment from k1 wrapping back to k0 interpolates halfway at 1.5s
  const midWrap = evaluateAnimationClipPose(stepClip, 1.5);
  assert.ok(Math.abs(midWrap.hopY - 10) < 0.01);
  assert.ok(Math.abs(midWrap.nearArmDeg - 50) < 0.01);

  // Onion-skin adjacency deduplicates identical wrap targets on 2-key clips
  const adj = getAdjacentKeyframes(stepClip, 0.0);
  assert.equal(adj.prev?.id, 'k1');
  assert.equal(adj.next, null);

  // On 3+ keyframe looping clips, prev wraps to last key and next picks second key
  const triClip = {
    ...stepClip,
    keyframes: [
      ...stepClip.keyframes,
      { id: 'k2', timeSec: 1.6, easing: 'smooth' as const, pose: createNeutralStopMotionPose({ hopY: 8 }) },
    ],
  };
  const adjTri = getAdjacentKeyframes(triClip, 0.0);
  assert.equal(adjTri.prev?.id, 'k2');
  assert.equal(adjTri.next?.id, 'k1');

  // Baking procedural presets creates editable finite keyframes
  const barista = getPresetById('b1_terracotta');
  const baked = bakeProceduralPresetToClip('Walk Waddle', barista.physics, 6);
  assert.equal(baked.schemaVersion, ANIMATION_SCHEMA_VERSION);
  assert.equal(baked.keyframes.length, 6);
  assert.ok(baked.keyframes.every((k) => Number.isFinite(k.pose.nearArmDeg) && Number.isFinite(k.pose.hopY)));

  // Mirror flips left/right limbs and negates horizontal roll/tilt/lookX/propTilt
  const orig = createNeutralStopMotionPose({
    bodyRollDeg: 8,
    headTiltDeg: -6,
    headLookX: 0.4,
    nearArmDeg: 110,
    farArmDeg: -15,
    nearFootBobY: 9,
    farFootBobY: 2,
    nearFootStrideX: 12,
    farFootStrideX: -8,
    propTiltDeg: 18,
  });
  const mirrored = mirrorStopMotionPose(orig);
  assert.equal(mirrored.bodyRollDeg, -8);
  assert.equal(mirrored.headTiltDeg, 6);
  assert.equal(mirrored.headLookX, -0.4);
  assert.equal(mirrored.nearArmDeg, -15);
  assert.equal(mirrored.farArmDeg, 110);
  assert.equal(mirrored.nearFootBobY, 2);
  assert.equal(mirrored.farFootBobY, 9);
  assert.equal(mirrored.nearFootStrideX, 8);
  assert.equal(mirrored.farFootStrideX, -12);
  assert.equal(mirrored.propTiltDeg, -18);

  // customMotion overrides independent limbs & prop tilt inside evaluateCapsuleRig
  const customPose = createNeutralStopMotionPose({
    hopY: 14,
    nearArmDeg: 120,
    farArmDeg: -20,
    nearFootBobY: 11,
    farFootBobY: 0,
    propTiltDeg: 25,
  });
  const frame = evaluateCapsuleRig(barista, 'Idle', 0, {
    direction: 'SE',
    customMotion: customPose,
  });
  assert.equal(frame.hopY, 14);
  assert.equal(frame.nearFootBobY, 11);
  assert.equal(frame.farFootBobY, 0);
  assert.ok(Math.abs(frame.layers.L12.rotation - (25 * Math.PI) / 180) < 0.001);
});

test('style4-anim-v1 single clip and full action sheet JSON round-trip cleanly', () => {
  assert.ok(STARTER_ANIMATION_CLIPS.length >= 4);

  const single = buildSingleClipPayload(STARTER_ANIMATION_CLIPS[0]);
  const parsedSingle = parseAnimationSheetJson(JSON.stringify(single));
  assert.equal(parsedSingle.length, 1);
  assert.equal(parsedSingle[0].name, STARTER_ANIMATION_CLIPS[0].name);
  assert.equal(parsedSingle[0].keyframes.length, STARTER_ANIMATION_CLIPS[0].keyframes.length);

  const sheet = buildAnimationSheetPayload(STARTER_ANIMATION_CLIPS);
  const parsedSheet = parseAnimationSheetJson(JSON.stringify(sheet));
  assert.equal(parsedSheet.length, STARTER_ANIMATION_CLIPS.length);

  assert.throws(() => parseAnimationSheetJson(JSON.stringify({ schemaVersion: 'wrong-v0', clips: [] })));
});

test('Animation polish helpers support lookup, neighbor jumping, collision avoidance, volume squash, reverse, spacing, and ping-pong', () => {
  const baseClip = {
    schemaVersion: ANIMATION_SCHEMA_VERSION,
    id: 'polish_test',
    name: 'Polish Test',
    durationSec: 2.0,
    fps: 10,
    loop: false,
    keyframes: [
      { id: 'a', timeSec: 0.0, easing: 'linear' as const, pose: createNeutralStopMotionPose({ hopY: 0 }) },
      { id: 'b', timeSec: 0.4, easing: 'smooth' as const, pose: createNeutralStopMotionPose({ hopY: 12 }) },
      { id: 'c', timeSec: 1.8, easing: 'step' as const, pose: createNeutralStopMotionPose({ hopY: 4 }) },
    ],
  };

  // findNearestKeyframe matches within frame threshold and returns null otherwise
  assert.equal(findNearestKeyframe(baseClip, 0.42)?.id, 'b');
  assert.equal(findNearestKeyframe(baseClip, 1.0), null);

  // Neighbor jump non-looping clamps at ends; looping wraps around
  assert.equal(getNeighborKeyframeTarget(baseClip, 0.0, -1)?.id, 'a');
  assert.equal(getNeighborKeyframeTarget(baseClip, 0.0, 1)?.id, 'b');
  assert.equal(getNeighborKeyframeTarget(baseClip, 1.8, 1)?.id, 'c');
  const loopClip = { ...baseClip, loop: true };
  assert.equal(getNeighborKeyframeTarget(loopClip, 0.0, -1)?.id, 'c');
  assert.equal(getNeighborKeyframeTarget(loopClip, 1.8, 1)?.id, 'a');

  // Collision-free dragging nudges away from occupied timestamp
  const nudged = nudgeFreeKeyframeTime(baseClip, 'b', 0.0);
  assert.notEqual(nudged, 0.0);
  assert.ok(nudged > 0 && nudged <= baseClip.durationSec);

  // Volume-preserving squash & stretch keeps squashX^2 * squashY ≈ 1
  const stretched = applyVolumeSquash(0.25);
  assert.ok(Math.abs(stretched.squashX * stretched.squashX * stretched.squashY - 1) < 0.03);
  const squashed = applyVolumeSquash(-0.2);
  assert.ok(squashed.squashX > 1 && squashed.squashY < 1);
  assert.ok(Math.abs(squashed.squashX * squashed.squashX * squashed.squashY - 1) < 0.03);

  // Reverse flips keyframe timestamps within durationSec and preserves descending->ascending order
  const reversed = reverseClipKeyframes(baseClip);
  assert.equal(reversed.keyframes[0].id, 'c');
  assert.ok(Math.abs(reversed.keyframes[0].timeSec - 0.2) < 0.001);
  assert.ok(Math.abs(reversed.keyframes[1].timeSec - 1.6) < 0.001);
  assert.ok(Math.abs(reversed.keyframes[2].timeSec - 2.0) < 0.001);

  // Even spacing spreads non-looping across [0, dur] and looping across [0, dur)
  const spacedOpen = spaceKeyframesEvenly(baseClip);
  assert.equal(spacedOpen.keyframes[0].timeSec, 0);
  assert.ok(Math.abs(spacedOpen.keyframes[1].timeSec - 1.0) < 0.001);
  assert.ok(Math.abs(spacedOpen.keyframes[2].timeSec - 2.0) < 0.001);
  const spacedLoop = spaceKeyframesEvenly(loopClip);
  assert.equal(spacedLoop.keyframes[0].timeSec, 0);
  assert.ok(spacedLoop.keyframes[2].timeSec < spacedLoop.durationSec);

  // Ping-pong doubles duration, forces loop:true, and mirrors interior keyframes
  const pp = buildPingPongClip(baseClip);
  assert.equal(pp.loop, true);
  assert.equal(pp.durationSec, 4.0);
  assert.equal(pp.keyframes.length, 4); // a, b, c, mirrored b
  assert.equal(pp.keyframes[3].pose.hopY, 12);
});

test('Pixi 3D diorama math maps camera azimuth across all 4 quadrants and clamps sprite height deterministically', () => {
  // SE front-right (~+45 deg), SW front-left (~-45 deg), NE back-right (~+135 deg), NW back-left (~-135 deg)
  assert.equal(resolveDirectionFromAzimuth(Math.PI * 0.25), 'SE');
  assert.equal(resolveDirectionFromAzimuth(-Math.PI * 0.25), 'SW');
  assert.equal(resolveDirectionFromAzimuth(Math.PI * 0.75), 'NE');
  assert.equal(resolveDirectionFromAzimuth(-Math.PI * 0.75), 'NW');

  // Full-turn wrap-around invariance (+/- 2*PI, +/- 4*PI)
  assert.equal(resolveDirectionFromAzimuth(Math.PI * 0.25 + Math.PI * 2), 'SE');
  assert.equal(resolveDirectionFromAzimuth(-Math.PI * 0.75 - Math.PI * 4), 'NW');
  assert.equal(resolveDirectionFromAzimuth(Math.PI * 0.75 + Math.PI * 6), 'NE');

  // Diorama sprite height scales monotonically and stays within safe world-unit bounds
  const shortH = computeDioramaSpriteHeight(1.0);
  const stdH = computeDioramaSpriteHeight(1.28);
  const tallH = computeDioramaSpriteHeight(1.45);
  assert.ok(shortH >= 1.5 && tallH <= 2.4);
  assert.ok(shortH < stdH && stdH < tallH);
  assert.equal(computeDioramaSpriteHeight(0.2), 1.5);
  assert.equal(computeDioramaSpriteHeight(9.9), 2.4);
});

test('Expression engine is deterministic across all 32 presets, blinking, eye-dart saccades, blending, and intensity scaling', () => {
  assert.equal(EXPRESSION_PRESETS.length, 32);
  assert.equal(BODY_EXPRESSION_PRESETS.length, 12);
  assert.equal(EXPRESSION_EYE_SHAPE_OPTIONS.length, 10);
  assert.equal(EXPRESSION_MOUTH_SHAPE_OPTIONS.length, 10);
  assert.equal(EXPRESSION_TELL_OPTIONS.length, 14);

  // Blink waveform stays strictly in [0, 1] and actually blinks during its 3.9s cycle
  let maxBlink = 0;
  let minBlink = 1;
  for (let i = 0; i < 120; i++) {
    const t = i * 0.035;
    const b = sampleOrganicBlink(t);
    assert.equal(b, sampleOrganicBlink(t));
    assert.ok(b >= 0 && b <= 1);
    maxBlink = Math.max(maxBlink, b);
    minBlink = Math.min(minBlink, b);
  }
  assert.ok(maxBlink > 0.85 && minBlink === 0, `Expected full blink cycle, got [${minBlink}, ${maxBlink}]`);

  // Eye-dart micro-saccades stay strictly bounded and deterministic
  for (let i = 0; i < 40; i++) {
    const s1 = sampleSaccadeGaze(i * 0.37);
    const s2 = sampleSaccadeGaze(i * 0.37);
    assert.deepStrictEqual(s1, s2);
    assert.ok(Math.abs(s1.dx) <= 0.3 && Math.abs(s1.dy) <= 0.2);
  }

  // Every mood preset evaluates cleanly to finite channels
  for (const preset of EXPRESSION_PRESETS) {
    const a = evaluateExpressionFrame(preset.config, 1.23, 'Idle', false);
    const b = evaluateExpressionFrame(preset.config, 1.23, 'Idle', false);
    assert.deepStrictEqual(a, b);
    assert.equal(Number.isFinite(a.eyeOpenLeft), true);
    assert.equal(Number.isFinite(a.mouthCurve), true);
    assert.equal(Number.isFinite(a.spineBend), true);
  }

  // Blending interpolates smoothly between startled_gasp and blissful_sip
  const startExpr = EXPRESSION_PRESET_BY_ID.startled_gasp.config;
  const endExpr = EXPRESSION_PRESET_BY_ID.blissful_sip.config;
  const mid = blendExpressionConfigs(startExpr, endExpr, 0.5);
  assert.ok(Math.abs(mid.spineBend - (startExpr.spineBend + endExpr.spineBend) * 0.5) < 0.001);
  assert.ok(Math.abs(mid.mouthOpen - (startExpr.mouthOpen + endExpr.mouthOpen) * 0.5) < 0.001);

  // Intensity = 0 damps expressive displacement back toward calm DEFAULT_EXPRESSION baseline
  const zeroIntensity = evaluateExpressionFrame(
    { ...startExpr, intensity: 0 },
    0,
    'Idle',
    true
  );
  assert.equal(zeroIntensity.spineBend, DEFAULT_EXPRESSION.spineBend);
  assert.equal(zeroIntensity.shoulderShrug, DEFAULT_EXPRESSION.shoulderShrug);
});

test('Revamped flexible capsule rig curves spine/head, bends plush arms with locked hand sockets, and mirrors asymmetric expressions', () => {
  const barista = getPresetById('b1_terracotta');

  // Bare preset without explicit expression preserves classic static wardrobe face rendering (for Catalog thumbnails)
  const bareFrame = evaluateCapsuleRig(barista, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
  assert.equal(bareFrame.expression.liveFaceEnabled, false);

  // Spine C-curve shifts upper headFace X smoothly while root stays grounded at (0, 0)
  const neutralPreset: CapsuleRigPreset = {
    ...barista,
    expression: { ...DEFAULT_EXPRESSION, spineBend: 0, armCurveNear: 0, armCurveFar: 0 },
  };
  const bentPreset: CapsuleRigPreset = {
    ...barista,
    expression: { ...DEFAULT_EXPRESSION, spineBend: 0.85, armCurveNear: 0.8, shoulderShrug: 0.65 },
  };

  const fNeutral = evaluateCapsuleRig(neutralPreset, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
  const fBent = evaluateCapsuleRig(bentPreset, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });

  assert.equal(fBent.expression.liveFaceEnabled, true);
  assert.equal(fBent.nodes.root.x, 0);
  assert.ok(
    fBent.nodes.headFace.x > fNeutral.nodes.headFace.x + 4,
    `Expected positive spineBend to curve headFace +X, got ${fBent.nodes.headFace.x} vs ${fNeutral.nodes.headFace.x}`
  );
  assert.ok(
    fBent.nodes.chestCrossbar.y < fNeutral.nodes.chestCrossbar.y - 2,
    'Expected positive shoulderShrug to lift chestCrossbar upward (-Y)'
  );
  assert.ok(
    Math.hypot(
      fBent.nodes.nearHand.x - fNeutral.nodes.nearHand.x,
      fBent.nodes.nearHand.y - fNeutral.nodes.nearHand.y
    ) > 3,
    'Expected armCurveNear to move curved hand socket smoothly off straight axis'
  );

  // Mirroring a stop-motion pose swaps L/R eyes, brows, arm curves, and flips gazeX/mouthSkew/shoulderTwist
  const skeptical = createNeutralStopMotionPose({
    expression: EXPRESSION_PRESET_BY_ID.skeptical_sideeye.config,
  });
  const mirrored = mirrorStopMotionPose(skeptical);
  assert.ok(mirrored.expression);
  assert.equal(mirrored.expression.browLeftHeight, skeptical.expression!.browRightHeight);
  assert.equal(mirrored.expression.browRightHeight, skeptical.expression!.browLeftHeight);
  assert.equal(mirrored.expression.gazeX, -skeptical.expression!.gazeX);
  assert.equal(mirrored.expression.mouthSkew, -skeptical.expression!.mouthSkew);
  assert.equal(mirrored.expression.armCurveNear, skeptical.expression!.armCurveFar);
  assert.equal(mirrored.expression.armCurveFar, skeptical.expression!.armCurveNear);

  // Expressive showcase clips exist and evaluate cleanly across duration
  const doubleTake = STARTER_ANIMATION_CLIPS.find((c) => c.id === 'starter_double_take');
  assert.ok(doubleTake, 'Expected Expressive Double-Take starter clip');
  const midPose = evaluateAnimationClipPose(doubleTake, 0.72);
  assert.ok(midPose.expression && midPose.expression.liveFaceEnabled);
});

test('Spec 1 unified 1:1.2 pear capsule geometry nests the head softly into a bottom-heavy torso', () => {
  const mannequin = getPresetById('felted_mannequin');
  const m = computeCapsuleMetrics(mannequin.proportions);

  const headHeight = m.neckLocalY - m.crownLocalY;
  const torsoHeight = m.bottomLocalY - m.neckLocalY;
  const headToTorsoRatio = headHeight / torsoHeight;
  assert.ok(
    headToTorsoRatio >= 0.78 && headToTorsoRatio <= 0.90,
    `Expected ~1:1.2 head-to-torso height ratio (~0.833), got ${headToTorsoRatio.toFixed(3)}`
  );

  const headWidth = getCapsuleHalfWidthAtY(m, m.faceLocalY);
  const neckWidth = getCapsuleHalfWidthAtY(m, m.neckLocalY);
  const bellyWidth = getCapsuleHalfWidthAtY(m, m.pelvisLocalY);

  // Spec 1 Head Nesting: soft crease fillet (~0.76x cheek width), no thin neck
  assert.ok(
    neckWidth >= headWidth * 0.70 && neckWidth < headWidth * 0.88,
    `Expected soft nested head crease (70%..88% of head width), got neck ${neckWidth.toFixed(2)} vs head ${headWidth.toFixed(2)}`
  );
  // Spec 1 Pear-Shaped Bottom-Heavy Torso: rounded belly wider than head
  assert.ok(
    bellyWidth > headWidth,
    `Expected bottom-heavy pear belly wider than head (belly ${bellyWidth.toFixed(2)} > head ${headWidth.toFixed(2)})`
  );
  // Fits comfortably inside 1x1 navigation tile footprint
  assert.ok(
    m.baseHalfW * 2 <= 86,
    `Expected 1x1 tile navigation width (<=86px), got ${(m.baseHalfW * 2).toFixed(2)}`
  );

  const svgPath = buildCapsuleSvgPath(m, 0.25, 0.15);
  assert.ok(svgPath.startsWith('M ') && svgPath.endsWith('Z'), 'Capsule SVG path must be a valid closed contour');
  assert.equal(svgPath.includes('NaN'), false);
});

test('Expression inference engine provides staggered biological lead/follow-through, transition blinks, couplings, and clean settling', () => {
  assert.equal(INFERENCE_SMOOTHING_OPTIONS.length, 4);

  // 1. Staggered convergence: eyes/gaze lead ahead of weighty spineBend & slow blush bloom
  const startCfg = DEFAULT_EXPRESSION;
  const targetCfg = {
    ...EXPRESSION_PRESET_BY_ID.pouty_grump.config,
    gazeX: -0.9,
    spineBend: -0.85,
    blushIntensity: 1.35,
    autoBlink: false,
    eyeDart: false,
  };
  const state = createExpressionInferenceState({ ...startCfg, autoBlink: false, eyeDart: false });
  assert.equal(isExpressionInferenceSettled(state, targetCfg, 'Idle', 0, false), false);

  let after6Frames = stepExpressionInference(state, targetCfg, 'Idle', 0, 1 / 60, 'natural', false);
  for (let i = 0; i < 5; i++) {
    after6Frames = stepExpressionInference(state, targetCfg, 'Idle', 0, 1 / 60, 'natural', false);
  }
  const gazeProgress =
    Math.abs(after6Frames.gazeX - startCfg.gazeX) /
    Math.max(0.01, Math.abs(targetCfg.gazeX - startCfg.gazeX));
  const spineProgress =
    Math.abs(after6Frames.spineBend - startCfg.spineBend) /
    Math.max(0.01, Math.abs(targetCfg.spineBend - startCfg.spineBend));
  assert.ok(
    gazeProgress > spineProgress,
    `Expected eyes/gaze to lead weighty spine (${gazeProgress.toFixed(3)} > ${spineProgress.toFixed(3)})`
  );

  // Converges and settles cleanly after ~2.4s
  for (let i = 0; i < 150; i++) {
    stepExpressionInference(state, targetCfg, 'Idle', 0, 1 / 60, 'natural', false);
  }
  assert.equal(isExpressionInferenceSettled(state, targetCfg, 'Idle', 0, false), true);

  // 2. Involuntary transition blink fires on discrete eyeShape change (neutral -> happy_arc)
  const blinkState = createExpressionInferenceState({
    ...DEFAULT_EXPRESSION,
    autoBlink: false,
    eyeDart: false,
  });
  const happyTarget = {
    ...EXPRESSION_PRESET_BY_ID.blissful_sip.config,
    autoBlink: false,
    eyeDart: false,
  };
  let peakBlink = 0;
  let lastFrame = stepExpressionInference(blinkState, happyTarget, 'Idle', 0, 0.016, 'natural', false);
  for (let i = 0; i < 18; i++) {
    lastFrame = stepExpressionInference(blinkState, happyTarget, 'Idle', 0, 0.016, 'natural', false);
    peakBlink = Math.max(peakBlink, lastFrame.blinkWeight);
  }
  assert.ok(peakBlink > 0.75, `Expected involuntary transition blink peak > 0.75, got ${peakBlink}`);
  assert.equal(lastFrame.eyeShape, 'happy_arc');

  // 3. Sudden wide-eyed shock bypasses transition blink so startle snaps open immediately
  const shockTarget = {
    ...EXPRESSION_PRESET_BY_ID.startled_gasp.config,
    autoBlink: false,
    eyeDart: false,
  };
  const shockFrame = stepExpressionInference(blinkState, shockTarget, 'Idle', 0, 0.016, 'natural', false);
  assert.equal(shockFrame.eyeShape, 'wide');
  assert.equal(shockFrame.blinkWeight, 0);

  // 4. Lid-gaze coupling: looking down droops upper lid vs looking up
  const lookDownState = createExpressionInferenceState({
    ...DEFAULT_EXPRESSION,
    gazeY: 0.9,
    autoBlink: false,
    eyeDart: false,
  });
  const lookUpState = createExpressionInferenceState({
    ...DEFAULT_EXPRESSION,
    gazeY: -0.9,
    autoBlink: false,
    eyeDart: false,
  });
  const fDown = stepExpressionInference(
    lookDownState,
    { ...DEFAULT_EXPRESSION, gazeY: 0.9, autoBlink: false, eyeDart: false },
    'Idle',
    0,
    0.016,
    'natural',
    false
  );
  const fUp = stepExpressionInference(
    lookUpState,
    { ...DEFAULT_EXPRESSION, gazeY: -0.9, autoBlink: false, eyeDart: false },
    'Idle',
    0,
    0.016,
    'natural',
    false
  );
  assert.ok(
    fDown.eyeOpenLeft < fUp.eyeOpenLeft,
    `Expected downward gaze to lower upper lid (${fDown.eyeOpenLeft.toFixed(3)} < ${fUp.eyeOpenLeft.toFixed(3)})`
  );
});

test('Vector SVG exporter emits sculpted silhouette and full parametric live face + micro-tell markup', () => {
  const barista = getPresetById('b1_terracotta');
  const expressivePreset: CapsuleRigPreset = {
    ...barista,
    expression: EXPRESSION_PRESET_BY_ID.bright_idea.config,
  };
  const frame = evaluateCapsuleRig(expressivePreset, 'Idle', 0.4, {
    direction: 'SE',
    staticPoseOnly: true,
  });
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, 1])
  ) as Record<CapsuleLayerId, number>;

  const svg = renderStyle4VectorSvgSheet({
    cw: 360,
    ch: 360,
    views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame }],
    preset: expressivePreset,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
  });

  assert.ok(svg.includes('<svg '));
  assert.ok(svg.includes('data-layer="L08"'));
  assert.ok(svg.includes('data-tell="lightbulb"'), 'Expected bright_idea micro-tell in vector SVG');
  assert.equal(svg.includes('NaN'), false);
});

test('Layered hair slots (hairSide, hairExtension, hairAccessory) are cataloged, legacy-safe, SVG-exported, and bundled cleanly', () => {
  const sideItems = WARDROBE_CATALOG.filter((e) => e.slotId === 'hairSide');
  const extItems = WARDROBE_CATALOG.filter((e) => e.slotId === 'hairExtension');
  const accItems = WARDROBE_CATALOG.filter((e) => e.slotId === 'hairAccessory');

  assert.ok(sideItems.length >= 10, `Expected >=10 side lock items, got ${sideItems.length}`);
  assert.ok(extItems.length >= 10, `Expected >=10 top extension items, got ${extItems.length}`);
  assert.ok(accItems.length >= 10, `Expected >=10 hair accessory items, got ${accItems.length}`);
  assert.ok(sideItems.every((i) => i.layerId === 'L09'));
  assert.ok(extItems.every((i) => i.layerId === 'L09'));
  assert.ok(accItems.every((i) => i.layerId === 'L10'));

  // Legacy JSON missing new hair fields hydrates cleanly to defaults
  const base = getPresetById('b1_terracotta');
  const legacyWardrobe = { ...base.wardrobe };
  delete legacyWardrobe.hairSideStyle;
  delete legacyWardrobe.hairExtensionStyle;
  delete legacyWardrobe.hairAccessoryStyle;
  delete legacyWardrobe.hairAccessoryHex;
  const hydrated = parseCapsuleRigPresetJson(
    JSON.stringify({
      rigVersion: RIG_VERSION,
      finish: base.finish,
      proportions: base.proportions,
      wardrobe: legacyWardrobe,
      physics: base.physics,
      pose: base.pose,
    })
  );
  assert.equal(hydrated.wardrobe.hairSideStyle, 'none');
  assert.equal(hydrated.wardrobe.hairExtensionStyle, 'none');
  assert.equal(hydrated.wardrobe.hairAccessoryStyle, 'none');
  assert.equal(hydrated.wardrobe.hairAccessoryHex, '#E6B86A');

  // Vector SVG emits all 3 hair layers in SE and rear peek/extension/accessory in NE even with no hat/bangs/backHair
  const layeredPreset: CapsuleRigPreset = {
    ...base,
    wardrobe: {
      ...base.wardrobe,
      hatStyle: 'none',
      hairBackStyle: 'none',
      hairFrontStyle: 'none',
      hairSideStyle: 'hime_drops',
      hairExtensionStyle: 'high_side_tail',
      hairAccessoryStyle: 'velvet_bow',
      hairAccessoryHex: '#C85B52',
    },
  };
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const seFrame = evaluateCapsuleRig(layeredPreset, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
  const neFrame = evaluateCapsuleRig(layeredPreset, 'Idle', 0, { direction: 'NE', staticPoseOnly: true });
  const svg = renderStyle4VectorSvgSheet({
    cw: 720,
    ch: 360,
    views: [
      { dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: seFrame },
      { dir: 'NE', cx: 540, floorY: 280, scale: 1.2, frame: neFrame },
    ],
    preset: layeredPreset,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
  });
  assert.ok(svg.includes('data-hair-side="hime_drops"'));
  assert.ok(svg.includes('data-hair-ext="high_side_tail"'));
  assert.ok(svg.includes('data-hair-accessory="velvet_bow"'));
  assert.equal(svg.includes('NaN'), false);

  // Runtime system update manifest/ZIP includes hairLayerRenderer.ts when provided
  const updateSources = {
    typesTs: 'export type Direction4 = "NE" | "NW" | "SE" | "SW";',
    constantsTs: 'export const RIG_VERSION = "style4-capsule-v1";',
    expressionEngineTs: 'export function evaluateExpressionFrame() {}',
    expressionInferenceTs: 'export function stepExpressionInference() {}',
    expressionRendererTs: 'export function drawExpressiveFace() {}',
    capsuleEngineTs: 'export function evaluateCapsuleRig() {}',
    capsuleRendererTs: 'export function renderCapsulePuppetToContext() {}',
    wardrobeExtendedRendererTs: 'export function drawExtendedGarment() { return false; }',
    wardrobeAtelierRendererTs: 'export function drawFootwearOverlay() {}',
    hairLayerRendererTs: 'export function drawHairSideLocks() { return false; }',
    wardrobeCatalogTs: 'export const WARDROBE_CATALOG = [];',
    animationSystemTs: 'export function evaluateAnimationClipPose() {}',
  };
  const manifest = buildPuppetSystemUpdateManifest(updateSources);
  assert.ok(manifest.modules.some((m) => m.file === 'hairLayerRenderer.ts'));
  const entries = assemblePuppetSystemUpdateEntries(updateSources);
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/hairLayerRenderer.ts'));
});

test('Expanded all-ages catalog has 490+ unique pieces, 7 new multi-component slots, legacy hydration, SVG export, and bundle support', () => {
  assert.ok(WARDROBE_CATALOG.length >= 490, `Expected >=490 catalog entries, got ${WARDROBE_CATALOG.length}`);
  const seenKeys = new Set<string>();
  for (const entry of WARDROBE_CATALOG) {
    assert.equal(seenKeys.has(entry.key), false, `Duplicate catalog key: ${entry.key}`);
    seenKeys.add(entry.key);
  }

  const expectedSlots: Array<[string, string]> = [
    ['facialHair', 'L08'],
    ['faceDetail', 'L08'],
    ['outerwear', 'L06'],
    ['neckwear', 'L07'],
    ['waistBelt', 'L07'],
    ['legwear', 'L02'],
    ['wristwear', 'L11'],
  ];
  for (const [slotId, expectedLayer] of expectedSlots) {
    const items = WARDROBE_CATALOG.filter((e) => e.slotId === slotId);
    assert.ok(items.length >= 10, `Expected >=10 items in slot ${slotId}, got ${items.length}`);
    assert.ok(
      items.every((i) => i.layerId === expectedLayer),
      `Expected all ${slotId} items on layer ${expectedLayer}`
    );
  }

  // 4 new all-ages archetypes present with safe proportions bounds
  const archetypeIds = new Set(BODY_ARCHETYPES.map((a) => a.id));
  for (const id of ['toddler_bean', 'kid_sprout', 'cozy_elder', 'grandparent_stout']) {
    assert.ok(archetypeIds.has(id as never), `Missing all-ages body archetype: ${id}`);
  }

  // Legacy preset JSON missing all 7 new slots hydrates cleanly to 'none'
  const base = getPresetById('b1_terracotta');
  const legacyWardrobe: Record<string, unknown> = { ...base.wardrobe };
  for (const k of [
    'facialHairStyle',
    'facialHairHex',
    'faceDetailStyle',
    'faceDetailHex',
    'outerwearStyle',
    'outerwearHex',
    'neckwearStyle',
    'neckwearHex',
    'waistBeltStyle',
    'waistBeltHex',
    'legwearStyle',
    'legwearHex',
    'wristwearStyle',
    'wristwearHex',
  ]) {
    delete legacyWardrobe[k];
  }
  const hydrated = parseCapsuleRigPresetJson(
    JSON.stringify({
      rigVersion: RIG_VERSION,
      finish: base.finish,
      proportions: base.proportions,
      wardrobe: legacyWardrobe,
      physics: base.physics,
      pose: base.pose,
    })
  );
  assert.equal(hydrated.wardrobe.facialHairStyle, 'none');
  assert.equal(hydrated.wardrobe.faceDetailStyle, 'none');
  assert.equal(hydrated.wardrobe.outerwearStyle, 'none');
  assert.equal(hydrated.wardrobe.neckwearStyle, 'none');
  assert.equal(hydrated.wardrobe.waistBeltStyle, 'none');
  assert.equal(hydrated.wardrobe.legwearStyle, 'none');
  assert.equal(hydrated.wardrobe.wristwearStyle, 'none');

  // Vector SVG emits all 7 new data markers with zero NaN
  const elderPreset: CapsuleRigPreset = {
    ...base,
    expression: EXPRESSION_PRESET_BY_ID.blissful_sip.config,
    wardrobe: {
      ...base.wardrobe,
      facialHairStyle: 'beard_elder_long',
      faceDetailStyle: 'laugh_lines',
      outerwearStyle: 'open_cardigan',
      neckwearStyle: 'vintage_ascot',
      waistBeltStyle: 'leather_buckle',
      legwearStyle: 'elder_wool_socks',
      wristwearStyle: 'classic_wristwatch',
    },
  };
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const seFrame = evaluateCapsuleRig(elderPreset, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
  const neFrame = evaluateCapsuleRig(elderPreset, 'Idle', 0, { direction: 'NE', staticPoseOnly: true });
  const svg = renderStyle4VectorSvgSheet({
    cw: 720,
    ch: 360,
    views: [
      { dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: seFrame },
      { dir: 'NE', cx: 540, floorY: 280, scale: 1.2, frame: neFrame },
    ],
    preset: elderPreset,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
  });
  for (const attr of [
    'data-facial-hair="beard_elder_long"',
    'data-face-detail="laugh_lines"',
    'data-outerwear="open_cardigan"',
    'data-neckwear="vintage_ascot"',
    'data-waist-belt="leather_buckle"',
    'data-legwear="elder_wool_socks"',
    'data-wristwear="classic_wristwatch"',
  ]) {
    assert.ok(svg.includes(attr), `Expected SVG to contain ${attr}`);
  }
  assert.equal(svg.includes('NaN'), false);

  // Runtime update manifest & entries include both new renderer modules
  const sources = {
    typesTs: 'export type Direction4 = "NE" | "NW" | "SE" | "SW";',
    constantsTs: 'export const RIG_VERSION = "style4-capsule-v1";',
    expressionEngineTs: 'export function evaluateExpressionFrame() {}',
    expressionInferenceTs: 'export function stepExpressionInference() {}',
    expressionRendererTs: 'export function drawExpressiveFace() {}',
    capsuleEngineTs: 'export function evaluateCapsuleRig() {}',
    capsuleRendererTs: 'export function renderCapsulePuppetToContext() {}',
    wardrobeExtendedRendererTs: 'export function drawExtendedGarment() { return false; }',
    wardrobeAtelierRendererTs: 'export function drawFootwearOverlay() {}',
    hairLayerRendererTs: 'export function drawHairSideLocks() { return false; }',
    wardrobeMultiPartRendererTs: 'export function drawFacialHair() {}',
    wardrobeAllAgesRendererTs: 'export function drawAllAgesGarment() { return false; }',
    wardrobeCatalogTs: 'export const WARDROBE_CATALOG = [];',
    animationSystemTs: 'export function evaluateAnimationClipPose() {}',
  };
  const manifest = buildPuppetSystemUpdateManifest(sources);
  assert.ok(manifest.modules.some((m) => m.file === 'wardrobeMultiPartRenderer.ts'));
  assert.ok(manifest.modules.some((m) => m.file === 'wardrobeAllAgesRenderer.ts'));
  const entries = assemblePuppetSystemUpdateEntries(sources);
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/wardrobeMultiPartRenderer.ts'));
  assert.ok(entries.some((e) => e.path === 'puppet-system-update/wardrobeAllAgesRenderer.ts'));
});

test('3/4 rear NE/NW SVG turnaround rotates hair, headwear, garments, aprons, scarves, belts, and accessories away from straight North', () => {
  const base = getPresetById('b1_terracotta');
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((m) => [m.id, 1])
  ) as Record<CapsuleLayerId, number>;

  const rearCheckPreset: CapsuleRigPreset = {
    ...base,
    wardrobe: {
      ...base.wardrobe,
      hairBackStyle: 'soft_bob',
      hairFrontStyle: 'swoop_bangs',
      hairSideStyle: 'hime_drops',
      hairExtensionStyle: 'top_knot_bun',
      hairAccessoryStyle: 'velvet_bow',
      hatStyle: 'pom_beanie',
      garmentStyle: 'turtleneck',
      outerwearStyle: 'open_cardigan',
      apronStyle: 'bib_apron',
      scarfOrBagStyle: 'knit_scarf',
      waistBeltStyle: 'leather_buckle',
      neckwearStyle: 'vintage_ascot',
    },
  };

  const renderTurnaround = (preset: CapsuleRigPreset) => {
    const se = evaluateCapsuleRig(preset, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
    const sw = evaluateCapsuleRig(preset, 'Idle', 0, { direction: 'SW', staticPoseOnly: true });
    const ne = evaluateCapsuleRig(preset, 'Idle', 0, { direction: 'NE', staticPoseOnly: true });
    const nw = evaluateCapsuleRig(preset, 'Idle', 0, { direction: 'NW', staticPoseOnly: true });
    return renderStyle4VectorSvgSheet({
      cw: 1080,
      ch: 360,
      views: [
        { dir: 'NE', cx: 140, floorY: 280, scale: 1.2, frame: ne },
        { dir: 'NW', cx: 400, floorY: 280, scale: 1.2, frame: nw },
        { dir: 'SE', cx: 660, floorY: 280, scale: 1.2, frame: se },
        { dir: 'SW', cx: 920, floorY: 280, scale: 1.2, frame: sw },
      ],
      preset,
      hiddenLayers: new Set(),
      soloLayers: new Set(),
      layerOpacity: defaultOpacity,
      showRig: false,
    });
  };

  const svg = renderTurnaround(rearCheckPreset);
  assert.equal(svg.includes('NaN'), false);

  const neSection = svg.slice(svg.indexOf('data-direction="NE"'), svg.indexOf('data-direction="NW"'));
  const nwSection = svg.slice(svg.indexOf('data-direction="NW"'), svg.indexOf('data-direction="SE"'));
  const seSection = svg.slice(svg.indexOf('data-direction="SE"'), svg.indexOf('data-direction="SW"'));
  const swSection = svg.slice(svg.indexOf('data-direction="SW"'));

  // NE and NW share mirrored geometry; SW mirrors SE
  assert.ok(nwSection.includes('scale(-1.20 1.20)'), 'NW should mirror NE horizontally');
  assert.ok(swSection.includes('scale(-1.20 1.20)'), 'SW should mirror SE horizontally');

  // NE omits front-only layers & front details (L08 face, L09 bangs)
  assert.equal(neSection.includes('data-layer="L08"'), false, 'NE should not emit front face L08');
  assert.equal(neSection.includes('data-layer="L09"'), false, 'NE should not emit front hair L09');
  assert.ok(seSection.includes('data-layer="L08"'), 'SE should emit front face L08');
  assert.ok(seSection.includes('data-layer="L09"'), 'SE should emit front hair L09');

  // NE applies 3/4 rear spine/apex shifts (-11.00 back hair, -4.80 dome apex, -10.50 wrap curves, -10.00 hat cuff, -6.80 pom-pom)
  assert.ok(neSection.includes('-4.80'), 'NE back hair dome apex should shift toward -4.80');
  assert.ok(neSection.includes('-11.00'), 'NE back hair hem center should shift toward -11.00');
  assert.ok(neSection.includes('-10.50'), 'NE garment/apron/scarf/belt wrap curves should center around -10.50');
  assert.ok(neSection.includes('-10.00'), 'NE hat cuff bias should center around -10.00');
  assert.ok(neSection.includes('cx="-6.80"'), 'NE pom_beanie pom-pom should rotate toward -6.80');
  assert.ok(neSection.includes('data-hair-side="hime_drops"'), 'NE should keep peeking side locks on L03');
  assert.ok(neSection.includes('data-hair-accessory="velvet_bow"'), 'NE should keep rear hair accessory on L10');

  // Staggered twin buns & visor cap across NE/NW without NaN or symmetry regressions
  for (const hairBackStyle of ['long_curtain', 'low_buns', 'fluffy_puff'] as const) {
    const variantSvg = renderTurnaround({
      ...rearCheckPreset,
      wardrobe: {
        ...rearCheckPreset.wardrobe,
        hatStyle: 'newsboy_cap',
        hairBackStyle,
        hairExtensionStyle: hairBackStyle === 'low_buns' ? 'twin_mini_buns' : 'braid_crown_halo',
        scarfOrBagStyle: 'crossbody_satchel',
      },
    });
    assert.equal(variantSvg.includes('NaN'), false, `${hairBackStyle} produced NaN`);
    const vNe = variantSvg.slice(variantSvg.indexOf('data-direction="NE"'), variantSvg.indexOf('data-direction="NW"'));
    if (hairBackStyle === 'long_curtain') {
      assert.ok(vNe.includes('-6.2'), 'long_curtain NE layered whorl apex should shift toward -6.2');
      const l03Start = vNe.indexOf('data-layer="L03"');
      const nextLayer = vNe.indexOf('data-layer="', l03Start + 16);
      const vNeL03 = l03Start >= 0 ? vNe.slice(l03Start, nextLayer > l03Start ? nextLayer : undefined) : '';
      const lockPathCount = (vNeL03.match(/<path\b/g) ?? []).length;
      assert.ok(lockPathCount >= 10, `long_curtain NE L03 should emit layered lock paths (got ${lockPathCount})`);
    } else {
      assert.ok(vNe.includes('-4.80'), `${hairBackStyle} NE dome apex should shift toward -4.80`);
    }
    assert.ok(vNe.includes('-10.50'), `${hairBackStyle} NE satchel/outfit control should shift toward -10.50`);
  }
});

test('2-segment articulated arms compute exact shoulder-elbow-hand FK, mirror elbows, and export bent SVG sleeves + bones', () => {
  const barista = getPresetById('b1_terracotta');
  const m = computeCapsuleMetrics(barista.proportions);
  assert.ok(Math.abs(m.upperArmLength + m.forearmLength - m.armLength) < 0.001);

  const straightPose = createNeutralStopMotionPose({
    nearArmDeg: 15,
    farArmDeg: -10,
    nearElbowDeg: 0,
    farElbowDeg: 0,
  });
  const bentPose = createNeutralStopMotionPose({
    nearArmDeg: 15,
    farArmDeg: -10,
    nearElbowDeg: 85,
    farElbowDeg: -45,
  });

  const fStraight = evaluateCapsuleRig(barista, 'Idle', 0, {
    direction: 'SE',
    customMotion: straightPose,
  });
  const fBent = evaluateCapsuleRig(barista, 'Idle', 0, {
    direction: 'SE',
    customMotion: bentPose,
  });

  // Bending elbow rotates forearm around fixed elbow without moving shoulder->elbow bone
  assert.ok(
    Math.hypot(
      fBent.nodes.nearElbow.x - fStraight.nodes.nearElbow.x,
      fBent.nodes.nearElbow.y - fStraight.nodes.nearElbow.y
    ) < 0.001,
    'Near elbow position must stay locked to upper arm when only elbow flexion changes'
  );

  // Exact two-bone segment lengths preserved under strong forward & backward flexion
  const nearUpperDist = Math.hypot(
    fBent.nodes.nearElbow.x - fBent.layers.L11.x,
    fBent.nodes.nearElbow.y - fBent.layers.L11.y
  );
  const nearForeDist = Math.hypot(
    fBent.nodes.nearHand.x - fBent.nodes.nearElbow.x,
    fBent.nodes.nearHand.y - fBent.nodes.nearElbow.y
  );
  const farUpperDist = Math.hypot(
    fBent.nodes.farElbow.x - fBent.layers.L04.x,
    fBent.nodes.farElbow.y - fBent.layers.L04.y
  );
  const farForeDist = Math.hypot(
    fBent.nodes.farHand.x - fBent.nodes.farElbow.x,
    fBent.nodes.farHand.y - fBent.nodes.farElbow.y
  );
  assert.ok(Math.abs(nearUpperDist - m.upperArmLength) < 0.01);
  assert.ok(Math.abs(nearForeDist - m.forearmLength) < 0.01);
  assert.ok(Math.abs(farUpperDist - m.upperArmLength) < 0.01);
  assert.ok(Math.abs(farForeDist - m.forearmLength) < 0.01);

  // Hand moves strongly forward/up on 85 deg bend & held prop socket L12 tracks nearHand
  assert.ok(
    Math.hypot(
      fBent.nodes.nearHand.x - fStraight.nodes.nearHand.x,
      fBent.nodes.nearHand.y - fStraight.nodes.nearHand.y
    ) > 18
  );
  assert.ok(Math.abs(fBent.layers.L12.x - (fBent.nodes.nearHand.x + barista.physics.propSocketX)) < 0.01);
  assert.ok(Math.abs(fBent.layers.L12.y - (fBent.nodes.nearHand.y + barista.physics.propSocketY)) < 0.01);

  // Stop-motion mirroring swaps nearElbowDeg <-> farElbowDeg and starter wave uses bent elbows
  const mirrored = mirrorStopMotionPose(bentPose);
  assert.equal(mirrored.nearElbowDeg, -45);
  assert.equal(mirrored.farElbowDeg, 85);

  const waveClip = STARTER_ANIMATION_CLIPS.find((c) => c.id === 'starter_friendly_wave');
  assert.ok(waveClip);
  const wavePeak = evaluateAnimationClipPose(waveClip, 0.85);
  assert.ok(wavePeak.nearElbowDeg >= 50, `Expected bent elbow during Friendly Wave, got ${wavePeak.nearElbowDeg}`);

  // Pose.armElbow bends both arms synchronously and exports valid SVG arcs & elbow rig joints
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const poseBentPreset: CapsuleRigPreset = {
    ...barista,
    pose: { ...barista.pose, armElbow: 82 },
  };
  const sePoseFrame = evaluateCapsuleRig(poseBentPreset, 'Idle', 0, {
    direction: 'SE',
    staticPoseOnly: true,
  });
  assert.ok(sePoseFrame.nearElbowBendRad < -1.0 && sePoseFrame.farElbowBendRad < -1.0);
  const svg = renderStyle4VectorSvgSheet({
    cw: 360,
    ch: 360,
    views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: sePoseFrame }],
    preset: poseBentPreset,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: true,
  });
  assert.equal(svg.includes('NaN'), false);
  assert.ok(svg.includes('data-overlay="skeleton"'));
  assert.ok(svg.includes('#7DD4C8'), 'Expected elbow joint circles in showRig SVG overlay');
});

test('Connected Style 4 capsule rig links neckJoint, pelvisCenter, hip yoke, and contiguous foot bones across all poses and angles', () => {
  const barista = getPresetById('b1_terracotta');
  const mannequin = getPresetById('felted_mannequin');
  const woolCoat = getPresetById('patron_wool_coat');

  assert.equal(UNCLAD_WARDROBE.inkHex, '#2B1B17');
  assert.equal(DEFAULT_PROPORTIONS.armRestSplay, 18);
  assert.equal(woolCoat.wardrobe.garmentStyle, 'peacoat_double');
  assert.equal(woolCoat.wardrobe.neckwearStyle, 'ribbed_scarf_ring');

  const samplePhases = [0, 0.25, 0.5, 0.65, 0.85];
  for (const animDef of SIMULATION_ANIM_PRESETS) {
    for (const dir of DIRECTIONS) {
      for (const phase of samplePhases) {
        const f = evaluateCapsuleRig(barista, animDef.id, phase, { direction: dir });
        const { chestCrossbar, neckJoint, headFace, bodyCom, pelvisCenter, farHip, nearHip, farFoot, nearFoot } =
          f.nodes;

        for (const n of [neckJoint, pelvisCenter, farHip, nearHip, farFoot, nearFoot]) {
          assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y), `Expected finite node coords in ${animDef.id}@${dir}`);
        }

        // Strict Spec 2 zero floating separation invariant across every pose & angle
        assert.equal(
          f.legSeparationDistance,
          0,
          `Expected legSeparationDistance === 0 in ${animDef.id}@${dir} phase=${phase}, got ${f.legSeparationDistance}`
        );

        // Cervical neck joint bridges chestCrossbar (below) and headFace (above)
        assert.ok(
          neckJoint.y < chestCrossbar.y && neckJoint.y > headFace.y,
          `Expected neckJoint.y (${neckJoint.y.toFixed(2)}) strictly between headFace.y (${headFace.y.toFixed(2)}) and chestCrossbar.y (${chestCrossbar.y.toFixed(2)}) in ${animDef.id}@${dir}`
        );

        // Waist-down hierarchy: bodyCom -> pelvisCenter -> hips -> feet
        assert.ok(
          pelvisCenter.y > bodyCom.y,
          `Expected pelvisCenter.y (${pelvisCenter.y.toFixed(2)}) below bodyCom.y (${bodyCom.y.toFixed(2)}) in ${animDef.id}@${dir}`
        );
        assert.ok(
          farHip.y >= pelvisCenter.y - 1 && nearHip.y >= pelvisCenter.y - 1,
          `Expected hip joints below/at pelvisCenter in ${animDef.id}@${dir}`
        );
        assert.ok(
          farHip.y <= farFoot.y + 4 && nearHip.y <= nearFoot.y + 4,
          `Expected hip joints above/at grounded feet in ${animDef.id}@${dir}`
        );
      }
    }
  }

  // Spec 3: All 4 canonical isometric facing angles (NE, NW, SE, SW) render valid unclad & clad SVG sheets
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const fourAngleViews = DIRECTIONS.map((dir, idx) => ({
    dir,
    cx: 120 + idx * 220,
    floorY: 280,
    scale: 1.2,
    frame: evaluateCapsuleRig(mannequin, 'Walk Waddle', 0.2, { direction: dir }),
  }));
  const uncladFourAngleSvg = renderStyle4VectorSvgSheet({
    cw: 960,
    ch: 360,
    views: fourAngleViews,
    preset: mannequin,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: true,
  });
  assert.ok(uncladFourAngleSvg.includes('data-overlay="skeleton"'));
  assert.equal(uncladFourAngleSvg.includes('NaN'), false);
  // Concentric cervical highlight ring uses r="9" #E8883C hollow stroke
  assert.ok(
    uncladFourAngleSvg.includes('r="9" fill="none" stroke="#E8883C"'),
    'Expected cervical highlight ring in SVG skeleton overlay'
  );
  for (const dir of DIRECTIONS) {
    assert.ok(
      uncladFourAngleSvg.includes(`data-direction="${dir}"`),
      `Expected canonical isometric view data-direction="${dir}" in 4-angle SVG turnaround`
    );
  }
});

test('Body-shape adaptation solver scales outlines, eye spacing, and spine-following hair anchors cleanly across body archetypes', () => {
  for (const arch of BODY_ARCHETYPES) {
    const props = { ...DEFAULT_PROPORTIONS, ...arch.proportions };
    const m = computeCapsuleMetrics(props);
    const neutral = computeBodyAdaptationFrame(m, props, 0, 0, 0);
    const bent = computeBodyAdaptationFrame(m, props, 0.75, 0.3, 0.4);

    assert.ok(Number.isFinite(neutral.faceScale) && neutral.faceScale > 0.65 && neutral.faceScale < 1.45);
    assert.ok(Number.isFinite(neutral.eyeSpread) && neutral.eyeSpread >= 10 && neutral.eyeSpread <= 20);
    assert.ok(neutral.outlineWidth(3.2, 'outer') > neutral.outlineWidth(3.2, 'detail'));
    assert.ok(
      bent.headFollowX > neutral.headFollowX + 3,
      `Expected spineBend to shift headFollowX forward on ${arch.id}`
    );
    assert.ok(
      bent.headFollowY < neutral.headFollowY - 1,
      `Expected positive headBob to lift headFollowY on ${arch.id}`
    );
  }
});

test('Composable body expressions drive lively non-stiff arm lift, side tilt, and squash while preserving facial mood & valid SVG', () => {
  const barista = getPresetById('b1_terracotta');
  const baseExpr = EXPRESSION_PRESET_BY_ID.neutral_cozy.config;
  const cheerExpr = applyBodyExpressionPreset(baseExpr, 'celebrate_cheer');

  // Facial channels stay intact while body channels switch to celebrate_cheer
  assert.equal(cheerExpr.eyeShape, baseExpr.eyeShape);
  assert.equal(cheerExpr.mouthShape, baseExpr.mouthShape);
  assert.equal(cheerExpr.bodyPresetId, 'celebrate_cheer');
  assert.ok((cheerExpr.armRaiseNear ?? 0) > 0.6);
  assert.ok((cheerExpr.postureSquash ?? 0) > 0.3);

  const fCalm = evaluateCapsuleRig(
    { ...barista, expression: baseExpr },
    'Idle',
    0,
    { direction: 'SE', staticPoseOnly: true }
  );
  const fCheer = evaluateCapsuleRig(
    { ...barista, expression: cheerExpr },
    'Idle',
    0,
    { direction: 'SE', staticPoseOnly: true }
  );

  // Arms lift visibly upward (-Y) and body stretches vertically
  assert.ok(
    fCheer.nodes.nearHand.y < fCalm.nodes.nearHand.y - 10,
    `Expected celebrate_cheer to raise nearHand upward (${fCheer.nodes.nearHand.y.toFixed(1)} < ${fCalm.nodes.nearHand.y.toFixed(1)})`
  );
  assert.ok(fCheer.squashY > fCalm.squashY + 0.02, 'Expected positive postureSquash to stretch squashY');

  // Expanded moods with new eye/mouth/tell shapes export crisp SVG with zero NaNs
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  for (const id of ['heart_flutter', 'eureka_spark', 'dramatic_gloom', 'fierce_bake', 'cozy_yawn'] as const) {
    const preset: CapsuleRigPreset = {
      ...barista,
      expression: EXPRESSION_PRESET_BY_ID[id].config,
    };
    const frame = evaluateCapsuleRig(preset, 'Idle', 0.2, { direction: 'SE', staticPoseOnly: true });
    const svg = renderStyle4VectorSvgSheet({
      cw: 360,
      ch: 360,
      views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame }],
      preset,
      hiddenLayers: new Set(),
      soloLayers: new Set(),
      layerOpacity: defaultOpacity,
      showRig: false,
    });
    assert.equal(svg.includes('NaN'), false, `Unexpected NaN in SVG export for ${id}`);
  }
});

test('Studio Lighting & Ligne Claire unification: shader modes, lighting rigs, World-mode sticker disable, and 12-layer SVG parity', () => {
  assert.equal(LIGNE_CLAIRE_INK_HEX, '#2B1B17');
  assert.equal(PUPPET_WORLD_FOOTPRINT_TILES, 1);
  assert.ok(PUPPET_MIN_DETAIL_GAUGE >= 2.0);

  // 1. World-mode Sticker Border invariant: always off in world_3d, respected in portrait_ui
  assert.equal(resolveEffectiveStickerEnabled(true, 'world_3d'), false);
  assert.equal(resolveEffectiveStickerEnabled(false, 'world_3d'), false);
  assert.equal(resolveEffectiveStickerEnabled(true, 'portrait_ui'), true);
  assert.equal(resolveEffectiveStickerEnabled(false, 'portrait_ui'), false);

  // 2. All 5 Studio shader modes evaluate deterministically and preserve non-destructive material grain outside Ligne Claire / Clay
  const baseLighting = createDefaultStudioLightingConfig('golden_hour', 'ligne_claire');
  for (const modeOpt of STUDIO_SHADER_MODE_OPTIONS) {
    const pass = evaluatePuppetLightingPass({ ...baseLighting, shaderMode: modeOpt.id });
    assert.equal(pass.shaderMode, modeOpt.id);
    if (modeOpt.id === 'ligne_claire') {
      assert.equal(pass.flattenMicroNoise, true);
      assert.equal(pass.suppressSpecularAndHalo, true);
      assert.equal(pass.inkHexOverride, LIGNE_CLAIRE_INK_HEX);
      assert.equal(pass.isClayMatte, false);
    } else if (modeOpt.id === 'clay_matte') {
      assert.equal(pass.flattenMicroNoise, true);
      assert.equal(pass.isClayMatte, true);
      assert.equal(pass.inkHexOverride, null);
    } else {
      assert.equal(pass.flattenMicroNoise, false);
      assert.equal(pass.suppressSpecularAndHalo, false);
      assert.equal(pass.inkHexOverride, null);
    }
  }

  // 3. All 5 Studio lighting rigs map to distinct palettes and sun azimuth shifts cast shadows
  for (const rig of STUDIO_LIGHTING_PRESET_LIST) {
    assert.ok(PUPPET_LIGHTING_RIG_PALETTES[rig.id], `Missing puppet palette for ${rig.id}`);
    const rigCfg = applyStudioLightingPreset(baseLighting, rig.id);
    const pass = evaluatePuppetLightingPass(rigCfg);
    assert.equal(pass.presetId, rig.id);
    assert.ok(Number.isFinite(pass.shadowOffsetX));
    assert.ok(Number.isFinite(pass.exposureGain));
  }

  const eastSun = evaluatePuppetLightingPass({ ...baseLighting, keyAzimuthDeg: 45, shadowsEnabled: true });
  const westSun = evaluatePuppetLightingPass({ ...baseLighting, keyAzimuthDeg: -45, shadowsEnabled: true });
  assert.ok(eastSun.shadowOffsetX < 0 && westSun.shadowOffsetX > 0, 'Opposite sun azimuths must cast foot shadows in opposite directions');

  const noShadow = evaluatePuppetLightingPass({ ...baseLighting, shadowsEnabled: false, showInkLines: false });
  assert.equal(noShadow.shadowAlpha, 0);
  assert.equal(noShadow.shadowOffsetX, 0);
  assert.equal(noShadow.showInkLines, false);

  // 4. 12-layer Z-order stays strictly symmetric across Front (SE/SW) and Rear (NE/NW) quadrants
  const barista = getPresetById('b1_terracotta');
  const depthSE = solveCapsuleDepthOrder('SE');
  const depthSW = solveCapsuleDepthOrder('SW');
  const depthNE = solveCapsuleDepthOrder('NE');
  const depthNW = solveCapsuleDepthOrder('NW');
  assert.deepStrictEqual(depthSE.ordered, depthSW.ordered);
  assert.deepStrictEqual(depthNE.ordered, depthNW.ordered);
  assert.deepStrictEqual(depthSE.ordered, FRONT_AUTO_DEPTH_ORDER);
  assert.deepStrictEqual(depthNE.ordered, BACK_AUTO_DEPTH_ORDER);
  assert.equal(depthSE.ordered.length, 12);
  assert.equal(depthNE.culled.has('L08'), true);
  assert.equal(depthNE.culled.has('L09'), true);

  // 5. SVG vector sheet in Ligne Claire world_3d context emits Tier 1 espresso ink and context metadata
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const frameSE = evaluateCapsuleRig(barista, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
  const svgWorld = renderStyle4VectorSvgSheet({
    cw: 360,
    ch: 360,
    views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: frameSE }],
    preset: barista,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
    lightingConfig: baseLighting,
    renderContext: 'world_3d',
  });
  assert.ok(svgWorld.includes('data-shader-mode="ligne_claire"'));
  assert.ok(svgWorld.includes('data-render-context="world_3d"'));
  assert.ok(svgWorld.includes(LIGNE_CLAIRE_INK_HEX));
  assert.equal(svgWorld.includes('NaN'), false);
});

test('Layered hairTipLag spring trails hairLag, receives impulse, settles cleanly, and drives hairTipLagRad', () => {
  const barista = getPresetById('b1_terracotta');
  const springs = createCapsuleSprings();
  assert.ok(springs.hairTipLag, 'Expected hairTipLag spring channel to be initialized');
  assert.equal(springs.hairTipLag.value, 0);
  assert.equal(areCapsuleSpringsSettled(springs), true);

  // Step under positive hairTarget: hairLag leads ahead of softer hairTipLag on initial frames
  for (let i = 0; i < 4; i++) {
    stepCapsuleSprings(
      springs,
      { hairTarget: 0.25, apronTarget: 0, crownTarget: 0 },
      barista.physics,
      1 / 60
    );
  }
  assert.ok(
    Math.abs(springs.hairLag.value) > Math.abs(springs.hairTipLag.value),
    `Expected hairLag (${springs.hairLag.value.toFixed(4)}) to lead hairTipLag (${springs.hairTipLag.value.toFixed(4)})`
  );
  assert.equal(areCapsuleSpringsSettled(springs), false);

  // Spring impulse energizes hairTipLag velocity
  const velBefore = springs.hairTipLag.velocity;
  applyCapsuleSpringImpulse(springs, 1.0, false);
  assert.ok(
    springs.hairTipLag.velocity > velBefore + 1.5,
    'Expected applyCapsuleSpringImpulse to add positive velocity to hairTipLag'
  );

  // Returning to zero target settles all channels cleanly
  for (let i = 0; i < 360; i++) {
    stepCapsuleSprings(
      springs,
      { hairTarget: 0, apronTarget: 0, crownTarget: 0 },
      barista.physics,
      1 / 60
    );
  }
  assert.equal(areCapsuleSpringsSettled(springs), true);

  // Analytical harmonic fallback emits non-zero hairTipLagRad during Walk Waddle and 0 when staticPoseOnly
  const liveWalk = evaluateCapsuleRig(barista, 'Walk Waddle', 0.35, { direction: 'SE' });
  const staticWalk = evaluateCapsuleRig(barista, 'Walk Waddle', 0.35, {
    direction: 'SE',
    staticPoseOnly: true,
  });
  assert.ok(
    typeof liveWalk.hairTipLagRad === 'number' &&
      Number.isFinite(liveWalk.hairTipLagRad) &&
      Math.abs(liveWalk.hairTipLagRad) > 0.005,
    `Expected non-zero finite hairTipLagRad during Walk Waddle, got ${liveWalk.hairTipLagRad}`
  );
  assert.equal(staticWalk.hairTipLagRad, 0);
});

test('evaluatePuppetLightingPass propagates toonBands, roughnessScale, rimScale, and warmLampIntensity', () => {
  const cfg = {
    ...createDefaultStudioLightingConfig('twilight_candle', 'storybook_toon'),
    toonBands: 4,
    roughnessScale: 1.35,
    rimScale: 1.65,
    warmLampIntensity: 6.4,
  };
  const pass = evaluatePuppetLightingPass(cfg);
  assert.equal(pass.toonBands, 4);
  assert.equal(pass.roughnessScale, 1.35);
  assert.equal(pass.rimScale, 1.65);
  assert.equal(pass.warmLampIntensity, 6.4);
});

test('Cardigan SVG export keeps inner cream tee top flush along or below curved collarY', () => {
  const base = getPresetById('b1_terracotta');
  const cardiganPreset: CapsuleRigPreset = {
    ...base,
    wardrobe: {
      ...base.wardrobe,
      garmentStyle: 'cardigan',
      apronStyle: 'none',
      scarfOrBagStyle: 'none',
    },
  };
  const m = computeCapsuleMetrics(cardiganPreset.proportions);
  const collarY = m.chestLocalY - 7;
  const frame = evaluateCapsuleRig(cardiganPreset, 'Idle', 0, {
    direction: 'SE',
    staticPoseOnly: true,
  });
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const svg = renderStyle4VectorSvgSheet({
    cw: 360,
    ch: 360,
    views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame }],
    preset: cardiganPreset,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
  });
  assert.equal(svg.includes('NaN'), false);

  const teeMatch = svg.match(/<path d="M ([-0-9.]+) ([-0-9.]+) Q [-0-9.]+ [-0-9.]+ [-0-9.]+ ([-0-9.]+)[^"]*" fill="#D9CABA"\/>/);
  assert.ok(teeMatch, 'Expected cardigan inner cream tee path in SVG output');
  const teeLeftY = parseFloat(teeMatch[2]);
  const teeRightY = parseFloat(teeMatch[3]);
  assert.ok(
    teeLeftY >= collarY - 0.05 && teeRightY >= collarY - 0.05,
    `Expected cardigan inner tee corners (${teeLeftY}, ${teeRightY}) >= collarY (${collarY.toFixed(2)})`
  );
});

test('Revamped and expanded CAST_PRESETS (17 characters) keep unique IDs, synced body archetypes, and clean SE/NE SVG export', () => {
  assert.equal(CAST_PRESETS.length, 17);
  assert.equal(CAST_PRESETS[0].id, 'b1_terracotta');
  assert.equal(CAST_PRESETS[CAST_PRESETS.length - 1].id, 'felted_mannequin');

  const seenIds = new Set<string>();
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;

  let withOuterwear = 0;
  let withHairSide = 0;
  let withHairAccessory = 0;
  let withFootwear = 0;
  let withLegwear = 0;
  let withWristwear = 0;
  let withFacialHair = 0;
  let withFaceDetail = 0;
  let withOffHandProp = 0;

  for (const preset of CAST_PRESETS) {
    assert.equal(seenIds.has(preset.id), false, `Duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);

    assert.equal(preset.wardrobe.bodyArchetype ?? 'classic_bean', 'classic_bean');
    assert.deepStrictEqual(
      preset.proportions,
      DEFAULT_PROPORTIONS,
      `Expected ${preset.id} proportions to use unified core DEFAULT_PROPORTIONS`
    );

    const se = evaluateCapsuleRig(preset, 'Idle', 0.2, { direction: 'SE', staticPoseOnly: true });
    const ne = evaluateCapsuleRig(preset, 'Walk Waddle', 0.4, { direction: 'NE' });
    for (const f of [se, ne]) {
      for (const layer of Object.values(f.layers)) {
        assert.equal(Number.isFinite(layer.x), true, `NaN x in ${preset.id}/${layer.layerId}`);
        assert.equal(Number.isFinite(layer.y), true, `NaN y in ${preset.id}/${layer.layerId}`);
      }
    }

    const svg = renderStyle4VectorSvgSheet({
      cw: 720,
      ch: 360,
      views: [
        { dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: se },
        { dir: 'NE', cx: 540, floorY: 280, scale: 1.2, frame: ne },
      ],
      preset,
      hiddenLayers: new Set(),
      soloLayers: new Set(),
      layerOpacity: defaultOpacity,
      showRig: false,
    });
    assert.equal(svg.includes('NaN'), false, `Unexpected NaN in SVG export for ${preset.id}`);

    if (preset.wardrobe.outerwearStyle && preset.wardrobe.outerwearStyle !== 'none') withOuterwear++;
    if (preset.wardrobe.hairSideStyle && preset.wardrobe.hairSideStyle !== 'none') withHairSide++;
    if (preset.wardrobe.hairAccessoryStyle && preset.wardrobe.hairAccessoryStyle !== 'none') withHairAccessory++;
    if (preset.wardrobe.footwearStyle && preset.wardrobe.footwearStyle !== 'none') withFootwear++;
    if (preset.wardrobe.legwearStyle && preset.wardrobe.legwearStyle !== 'none') withLegwear++;
    if (preset.wardrobe.wristwearStyle && preset.wardrobe.wristwearStyle !== 'none') withWristwear++;
    if (preset.wardrobe.facialHairStyle && preset.wardrobe.facialHairStyle !== 'none') withFacialHair++;
    if (preset.wardrobe.faceDetailStyle && preset.wardrobe.faceDetailStyle !== 'none') withFaceDetail++;
    if (preset.wardrobe.offHandPropStyle && preset.wardrobe.offHandPropStyle !== 'none') withOffHandProp++;
  }

  assert.ok(withOuterwear >= 8, `Expected >=8 presets using outerwear, got ${withOuterwear}`);
  assert.ok(withHairSide >= 7, `Expected >=7 presets using hairSide, got ${withHairSide}`);
  assert.ok(withHairAccessory >= 6, `Expected >=6 presets using hairAccessory, got ${withHairAccessory}`);
  assert.ok(withFootwear >= 15, `Expected >=15 presets using footwear, got ${withFootwear}`);
  assert.ok(withLegwear >= 14, `Expected >=14 presets using legwear, got ${withLegwear}`);
  assert.ok(withWristwear >= 12, `Expected >=12 presets using wristwear, got ${withWristwear}`);
  assert.ok(withFacialHair >= 4, `Expected >=4 presets using facialHair, got ${withFacialHair}`);
  assert.ok(withFaceDetail >= 10, `Expected >=10 presets using faceDetail, got ${withFaceDetail}`);
  assert.ok(withOffHandProp >= 12, `Expected >=12 presets using offHandProp, got ${withOffHandProp}`);
});

test('hairEngine unifies skull frame, lifts hats over voluminous hair, resolves extension hat modes, and damps under-hat bangs', () => {
  const base = getPresetById('patron_reader');
  const m = computeCapsuleMetrics(base.proportions);
  const frame = evaluateCapsuleRig(base, 'Walk Waddle', 0.35, { direction: 'SE' });

  const rigNone = solveHairRig({
    m,
    wardrobe: { ...base.wardrobe, hairBackStyle: 'short_crop', hatStyle: 'pom_beanie', hairExtensionStyle: 'top_knot_bun' },
    physics: base.physics,
    bodyCom: frame.nodes.bodyCom,
    headFollowX: 1.5,
    headFollowY: -2.0,
    faceParallaxX: frame.faceParallaxX,
    faceParallaxY: frame.faceParallaxY,
    waddleRollRad: frame.waddleRollRad,
    hairLagRad: 0.18,
    hairTipLagRad: 0.24,
    crownLagRad: 0.05,
    crownLagY: -2,
    phase: 0.35,
    isFront: true,
  });
  const rigAfro = solveHairRig({
    m,
    wardrobe: { ...base.wardrobe, hairBackStyle: 'afro_puff_big', hatStyle: 'pom_beanie', hairExtensionStyle: 'top_knot_bun' },
    physics: base.physics,
    bodyCom: frame.nodes.bodyCom,
    headFollowX: 1.5,
    headFollowY: -2.0,
    faceParallaxX: frame.faceParallaxX,
    faceParallaxY: frame.faceParallaxY,
    waddleRollRad: frame.waddleRollRad,
    hairLagRad: 0.18,
    hairTipLagRad: 0.24,
    crownLagRad: 0.05,
    crownLagY: -2,
    phase: 0.35,
    isFront: true,
  });
  const rigNoHat = solveHairRig({
    m,
    wardrobe: { ...base.wardrobe, hairBackStyle: 'afro_puff_big', hatStyle: 'none', hairExtensionStyle: 'top_knot_bun' },
    physics: base.physics,
    bodyCom: frame.nodes.bodyCom,
    headFollowX: 1.5,
    headFollowY: -2.0,
    faceParallaxX: frame.faceParallaxX,
    faceParallaxY: frame.faceParallaxY,
    waddleRollRad: frame.waddleRollRad,
    hairLagRad: 0.18,
    hairTipLagRad: 0.24,
    crownLagRad: 0.05,
    crownLagY: -2,
    phase: 0.35,
    isFront: true,
  });

  // Hats sit flush on the skull crown with zero floating lift gap
  assert.equal(rigAfro.hatFit.hatLiftY, 0);
  assert.equal(rigNone.hatFit.hatLiftY, 0);
  assert.equal(rigNoHat.hatFit.hatLiftY, 0);
  assert.equal(rigAfro.drawScalpBridge, false, 'Scalp bridge must stay hidden under full-crown hats');

  // Extension hat modes behave physically across full-crown vs open-band hats
  assert.equal(rigAfro.extHatMode, 'tucked');
  const bandFit = resolveHatFitProfile('headband_ribbon', m, classifyHairVolume('soft_bob', 'neat_bangs'), true);
  assert.equal(resolveExtensionHatMode('top_knot_bun', bandFit), 'through_open_band');
  const flowerFit = resolveHatFitProfile('flower_crown', m, classifyHairVolume('soft_bob', 'neat_bangs'), true);
  assert.equal(resolveExtensionHatMode('twin_mini_buns', flowerFit), 'through_open_band');
  const beanieFit = resolveHatFitProfile('pom_beanie', m, classifyHairVolume('soft_bob', 'neat_bangs'), true);
  assert.equal(resolveExtensionHatMode('ahoge_sprout', beanieFit), 'under_hat_peek');

  // Bang shear is damped beneath full-crown hats compared to bare head
  assert.ok(Math.abs(rigAfro.motion.bangShear) < Math.abs(rigNoHat.motion.bangShear));

  // Unified SVG transform string is deterministic and free of NaN
  const svgTx = buildHairSkullSvgTransform(rigNoHat);
  assert.equal(svgTx.includes('NaN'), false);
  assert.ok(svgTx.startsWith('translate(') && svgTx.includes('rotate(') && svgTx.includes('scale('));

  // Sparse / balding presets never receive a thick scalp bridge cap
  const grandpa = getPresetById('patron_grandpa');
  const toddler = getPresetById('patron_toddler');
  const mannequin = getPresetById('felted_mannequin');
  for (const sparse of [grandpa, toddler, mannequin]) {
    const sFrame = evaluateCapsuleRig(sparse, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
    const sRig = solveHairRig({
      m: computeCapsuleMetrics(sparse.proportions),
      wardrobe: sparse.wardrobe,
      physics: sparse.physics,
      bodyCom: sFrame.nodes.bodyCom,
      headFollowX: 0,
      headFollowY: 0,
      faceParallaxX: sFrame.faceParallaxX,
      faceParallaxY: sFrame.faceParallaxY,
      waddleRollRad: 0,
      hairLagRad: 0,
      phase: 0,
      isFront: true,
    });
    assert.equal(sRig.drawScalpBridge, false, `Expected drawScalpBridge=false for ${sparse.id}`);
  }

  // Full-hair front SVG emits data-hair-scalp-bridge="true"; sparse presets omit it
  const defaultOpacity = Object.fromEntries(
    LAYER_MANIFEST.map((layer) => [layer.id, 1])
  ) as Record<CapsuleLayerId, number>;
  const readerSvg = renderStyle4VectorSvgSheet({
    cw: 360,
    ch: 360,
    views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame }],
    preset: base,
    hiddenLayers: new Set(),
    soloLayers: new Set(),
    layerOpacity: defaultOpacity,
    showRig: false,
  });
  assert.equal(readerSvg.includes('data-hair-scalp-bridge="true"'), true);

  for (const sparse of [grandpa, mannequin]) {
    const sFrame = evaluateCapsuleRig(sparse, 'Idle', 0, { direction: 'SE', staticPoseOnly: true });
    const sSvg = renderStyle4VectorSvgSheet({
      cw: 360,
      ch: 360,
      views: [{ dir: 'SE', cx: 180, floorY: 280, scale: 1.2, frame: sFrame }],
      preset: sparse,
      hiddenLayers: new Set(),
      soloLayers: new Set(),
      layerOpacity: defaultOpacity,
      showRig: false,
    });
    assert.equal(
      sSvg.includes('data-hair-scalp-bridge="true"'),
      false,
      `Expected no scalp bridge SVG path for ${sparse.id}`
    );
  }
});

