import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOM_SPECIMEN_OPTIONS,
  buildPropConfigJson,
  buildPropSpecimenInputs,
  buildRoomConfigJson,
  buildUnifiedPropCatalog,
  compileRoomSpecimen,
  computeDioramaLighting,
  filterPropCatalog,
  getPedestalKindForDomain,
} from './dioramaSpecimens';
import {
  LIGHTING_RIG_PRESET_LIST,
  SHADER_MODE_OPTIONS,
  applyLightingPreset,
  createDefaultLightingShaderConfig,
  evaluateUnifiedLightingRig,
} from './dioramaShaderSystem';
import {
  applySlotSwatchOverride,
  countModifiedBlueprintSlots,
  resetBlueprintSlot,
  resolvePropBlueprintSlots,
  resolveRoomBlueprintSlots,
  serializeBlueprintComposite,
  serializeBlueprintSlotJson,
} from '../dioramaBlueprint/materialSlot';
import { computeBlueprintCalloutLayout } from '../dioramaBlueprint/blueprintLayout';
import type { CameraAngle } from '../../diorama-core/dioramaSpatial/types';
import {
  DEFAULT_STYLE_PACK_ID,
  SWATCH_CATEGORIES,
  getStylePack,
  getStylePacks,
  getSwatch,
  getSwatchUsageReferences,
  getSwatchesByCategory,
  makeSwatchOverrideKey,
  resolveLegacySwatchId,
  searchSwatches,
} from '../../diorama-core/swatches';

test('compileRoomSpecimen compiles every room archetype across 4x4/6x6/8x8 and 4 camera angles', () => {
  const angles: CameraAngle[] = ['SE', 'SW', 'NW', 'NE'];

  for (const opt of ROOM_SPECIMEN_OPTIONS) {
    const specimen = compileRoomSpecimen(opt.id, '4x4', 'SE', true);
    assert.ok(
      specimen.metrics.triangles > 0,
      `${opt.id} should emit positive triangle count, got ${specimen.metrics.triangles}`
    );
    assert.ok(
      specimen.metrics.floorTiles > 0,
      `${opt.id} should emit floor tiles`
    );
    assert.ok(
      specimen.activeMaterialSlots.length > 0,
      `${opt.id} should report active material slots`
    );
  }

  // Verify cutaway rotates cleanly across all 4 isometric quadrants for Brew Hall
  const wallSnapshots = new Set<string>();
  for (const angle of angles) {
    const s = compileRoomSpecimen('brew_hall', '4x4', angle, true);
    const sig = s.scene.z2.walls.map((w) => `${w.id}:${w.isCutaway ? 1 : 0}`).join('|');
    wallSnapshots.add(sig);
    assert.ok(s.metrics.fullWallSegments > 0, `angle ${angle} should have full back walls`);
    assert.ok(s.metrics.cutawayWallSegments > 0, `angle ${angle} should have cutaway front walls`);
  }
  assert.equal(wallSnapshots.size, 4, 'all 4 camera rotations should produce distinct cutaway faces');

  // Verify disabling cutaway elevates front walls
  const fullEnclosure = compileRoomSpecimen('brew_hall', '4x4', 'SE', false);
  assert.equal(
    fullEnclosure.metrics.cutawayWallSegments,
    0,
    'full enclosure preview should have zero cutaway wall segments'
  );
});

test('buildUnifiedPropCatalog indexes all SmartProps and DecorProps cleanly with accurate filtering', () => {
  const catalog = buildUnifiedPropCatalog();
  assert.ok(catalog.length >= 30, `expected >= 30 total props, got ${catalog.length}`);

  const uids = new Set(catalog.map((c) => c.uid));
  assert.equal(uids.size, catalog.length, 'every catalog prop must have a unique uid');

  const smartOnly = filterPropCatalog(catalog, 'smart', 'ALL');
  assert.equal(smartOnly.length, 11, 'should include all 11 placeable SmartProps');

  const decorOnly = filterPropCatalog(catalog, 'decor', 'ALL');
  assert.ok(decorOnly.length >= 20, 'should include all DecorProps');

  const foliageOnly = filterPropCatalog(catalog, 'foliage', 'ALL');
  assert.ok(foliageOnly.length >= 5, 'should include multiple foliage items');

  const wallProps = filterPropCatalog(catalog, 'all', 'WALL_CELL');
  assert.ok(wallProps.length >= 6, 'should include WALL_CELL props');

  const beamProps = filterPropCatalog(catalog, 'all', 'BEAM_OR_RIB');
  assert.ok(beamProps.length >= 2, 'should include BEAM_OR_RIB props');

  const surfaceProps = filterPropCatalog(catalog, 'all', 'SURFACE_SLOT');
  assert.ok(surfaceProps.length >= 5, 'should include SURFACE_SLOT props');
});

test('buildPropSpecimenInputs adapts pedestal & scene geometry for every mount domain', () => {
  const catalog = buildUnifiedPropCatalog();

  assert.equal(getPedestalKindForDomain('FLOOR_CELL'), 'floor_plinth');
  assert.equal(getPedestalKindForDomain('FLOOR_DECAL'), 'floor_plinth');
  assert.equal(getPedestalKindForDomain('WALL_CELL'), 'wall_swatch');
  assert.equal(getPedestalKindForDomain('SURFACE_SLOT'), 'surface_counter');
  assert.equal(getPedestalKindForDomain('BEAM_OR_RIB'), 'overhead_beam');

  const sampleWall = catalog.find((p) => p.mountDomain === 'WALL_CELL')!;
  const wallInputs = buildPropSpecimenInputs(sampleWall, 'indoor', 0);
  assert.equal(wallInputs.pedestalKind, 'wall_swatch');
  assert.equal(wallInputs.decorProps.length, 1);
  assert.ok(wallInputs.decorProps[0].wallAnchor, 'WALL_CELL specimen must supply wallAnchor');
  assert.equal(wallInputs.visibleWallFaces.size, 1, 'WALL_CELL specimen must expose visible wall face');

  const sampleSurface = catalog.find((p) => p.mountDomain === 'SURFACE_SLOT')!;
  const compactSurface = buildPropSpecimenInputs(sampleSurface, 'glasshouse', 1, 'compact_plinth');
  assert.equal(compactSurface.pedestalKind, 'surface_counter');
  assert.equal(compactSurface.smartProps.length, 0, 'compact_plinth omits full counter host');
  assert.equal(compactSurface.decorProps.length, 1);
  assert.ok(compactSurface.heroTileHalfW > 130, 'compact_plinth zooms closer to hero prop');

  const hostSurface = buildPropSpecimenInputs(sampleSurface, 'glasshouse', 1, 'host_counter');
  assert.equal(hostSurface.pedestalKind, 'surface_counter');
  assert.equal(hostSurface.smartProps.length, 1, 'host_counter provides a host SmartProp');
  assert.equal(hostSurface.decorProps.length, 1);
  assert.ok(hostSurface.decorProps[0].surfaceAnchor, 'host_counter must bind surfaceAnchor');

  const sampleBeam = catalog.find((p) => p.mountDomain === 'BEAM_OR_RIB')!;
  const beamInputs = buildPropSpecimenInputs(sampleBeam, 'patio', 0);
  assert.equal(beamInputs.pedestalKind, 'overhead_beam');
  assert.ok(beamInputs.decorProps[0].beamHeightZ && beamInputs.decorProps[0].beamHeightZ > 1.5);
});

test('unified lighting shader system evaluates all presets and shader modes deterministically', () => {
  const base = createDefaultLightingShaderConfig('golden_hour', 'studio_pbr');
  assert.equal(base.presetId, 'golden_hour');
  assert.equal(base.shaderMode, 'studio_pbr');

  for (const preset of LIGHTING_RIG_PRESET_LIST) {
    const updated = applyLightingPreset(base, preset.id);
    assert.equal(updated.presetId, preset.id);
    assert.equal(updated.shaderMode, 'studio_pbr', 'preset switch must preserve active shaderMode');
    const rig = evaluateUnifiedLightingRig(updated);
    assert.ok(rig.exposure >= 0.45 && rig.exposure <= 1.65);
    assert.ok(rig.keyIntensity > 0);
    assert.ok(rig.ambientIntensity > 0);
    assert.ok(Number.isFinite(rig.keyPosition.x) && Number.isFinite(rig.keyPosition.y));
  }

  for (const mode of SHADER_MODE_OPTIONS) {
    const rig = evaluateUnifiedLightingRig({ ...base, shaderMode: mode.id });
    assert.equal(rig.shaderMode, mode.id);
    assert.ok(rig.keyIntensity > 0.5 && rig.keyIntensity < 5.0);
  }
});

test('computeDioramaLighting and JSON exporters produce valid deterministic outputs', () => {
  const dawn = computeDioramaLighting(0);
  const midday = computeDioramaLighting(0.35);
  const golden = computeDioramaLighting(0.68);
  const night = computeDioramaLighting(1.0);

  assert.equal(dawn.phaseName, 'Dawn');
  assert.equal(midday.phaseName, 'Midday');
  assert.equal(golden.phaseName, 'Golden Hour');
  assert.equal(night.phaseName, 'Night');
  assert.equal(midday.nightWarmth, 0);
  assert.equal(night.nightWarmth, 1);

  const evaluatedRig = evaluateUnifiedLightingRig(
    createDefaultLightingShaderConfig('golden_hour', 'studio_pbr')
  );

  const specimen = compileRoomSpecimen('glasshouse', '4x4', 'SE', true);
  const roomJson = buildRoomConfigJson(
    {
      presetId: 'glasshouse',
      footprint: '4x4',
      cameraAngle: 'SE',
      cutawayEnabled: true,
      showSubGrid: true,
      showSemanticBands: true,
      showOccupancyReserves: false,
      showBaseboardHighlight: false,
      textureConfig: {
        tileSize: 256,
        seedOffset: 0,
        seamOpacityScale: 1,
        grainIntensity: 1,
        toonBands: 3,
        shaderMode: 'studio_pbr',
        roughnessScale: 1,
        rimScale: 1,
      },
    },
    evaluatedRig,
    specimen
  );
  const parsedRoom = JSON.parse(roomJson);
  assert.equal(parsedRoom.schema, 'hearth-roast-room-specimen-v2');
  assert.equal(parsedRoom.archetypeId, 'glasshouse');
  assert.equal(parsedRoom.lightingAndShader.shaderMode, 'studio_pbr');
  assert.ok(parsedRoom.compositeMetrics.barrelVaults > 0);

  const item = buildUnifiedPropCatalog()[0];
  const propJson = buildPropConfigJson({
    item,
    pedestalKind: 'floor_plinth',
    windZone: 'glasshouse',
    cameraAngle: 'SE',
    propRotation: 0,
    lighting: evaluatedRig,
    activeSwatchId: 'prop_brass',
  });
  const parsedProp = JSON.parse(propJson);
  assert.equal(parsedProp.schema, 'hearth-roast-prop-specimen-v2');
  assert.equal(parsedProp.uid, item.uid);
  assert.equal(parsedProp.stage.shaderMode, 'studio_pbr');
});

test('blueprint material slot contract resolves rooms & props, applies single/batch overrides, resets cleanly, and serializes into JSON', () => {
  const roomSlotsDefault = resolveRoomBlueprintSlots(
    ['cut_stone', 'oak_floorboards', 'butter_cream_plaster', 'umber_timber', 'sconce_brass'],
    {}
  );
  assert.equal(roomSlotsDefault.length, 5);
  assert.equal(roomSlotsDefault[2].slotId, 'walls');
  assert.equal(roomSlotsDefault[2].swatchId, 'butter_cream_plaster');
  assert.equal(countModifiedBlueprintSlots(roomSlotsDefault), 0);

  // Swap walls swatch + procedural override
  const roomOverrides1 = applySlotSwatchOverride(
    roomSlotsDefault,
    {},
    'walls',
    'terracotta_brick',
    { proceduralOverride: { roughness: 0.72, brushGrain: 1.3 } }
  );
  const roomSlotsUpdated = resolveRoomBlueprintSlots(
    ['cut_stone', 'oak_floorboards', 'butter_cream_plaster', 'umber_timber', 'sconce_brass'],
    roomOverrides1
  );
  assert.equal(countModifiedBlueprintSlots(roomSlotsUpdated), 1);
  const wallsSlot = roomSlotsUpdated.find((s) => s.slotId === 'walls')!;
  assert.equal(wallsSlot.swatchId, 'terracotta_brick');
  assert.equal(wallsSlot.proceduralOverride?.roughness, 0.72);

  // Reset slot returns to default
  const roomOverridesReset = resetBlueprintSlot(roomOverrides1, 'walls');
  const roomSlotsReset = resolveRoomBlueprintSlots(
    ['cut_stone', 'oak_floorboards', 'butter_cream_plaster', 'umber_timber', 'sconce_brass'],
    roomOverridesReset
  );
  assert.equal(countModifiedBlueprintSlots(roomSlotsReset), 0);

  // Prop hero slot mapping + Apply to All Matching
  const propSlots = resolvePropBlueprintSlots(
    'artisan_espresso_unit',
    ['prop_brass', 'prop_copper', 'espresso_metal', 'oak_dark', 'prop_glass'],
    {}
  );
  assert.equal(propSlots[0].slotId, 'boiler_casing');
  assert.equal(propSlots[0].label, 'Boiler & Top Rail');

  // Set two slots to share prop_copper, then applyToAllMatching to prop_ceramic
  const ov1 = applySlotSwatchOverride(propSlots, {}, 'boiler_casing', 'prop_copper');
  const midSlots = resolvePropBlueprintSlots(
    'artisan_espresso_unit',
    ['prop_brass', 'prop_copper', 'espresso_metal', 'oak_dark', 'prop_glass'],
    ov1
  );
  const ovBatch = applySlotSwatchOverride(midSlots, ov1, 'boiler_casing', 'prop_ceramic', {
    applyToAllMatching: true,
  });
  const finalSlots = resolvePropBlueprintSlots(
    'artisan_espresso_unit',
    ['prop_brass', 'prop_copper', 'espresso_metal', 'oak_dark', 'prop_glass'],
    ovBatch
  );
  assert.equal(finalSlots.find((s) => s.slotId === 'boiler_casing')?.swatchId, 'prop_ceramic');
  assert.equal(finalSlots.find((s) => s.slotId === 'copper_panels')?.swatchId, 'prop_ceramic');

  // Verify serialization into buildPropConfigJson
  const composite = serializeBlueprintComposite(finalSlots);
  assert.equal(composite.length, 5);
  assert.equal(composite.filter((c) => c.modified).length, 2);

  // Verify single-slot JSON serializer
  const slotJson = JSON.parse(serializeBlueprintSlotJson('prop', finalSlots[0]));
  assert.equal(slotJson.schema, 'hearth-roast-blueprint-slot-v1');
  assert.equal(slotJson.slotId, 'boiler_casing');
  assert.equal(slotJson.swatchId, 'prop_ceramic');
  assert.equal(slotJson.modified, true);

  const evaluatedRig = evaluateUnifiedLightingRig(
    createDefaultLightingShaderConfig('golden_hour', 'studio_pbr')
  );
  const espressoItem = buildUnifiedPropCatalog().find((c) => c.id === 'artisan_espresso_unit')!;
  const json = buildPropConfigJson({
    item: espressoItem,
    pedestalKind: 'surface_counter',
    windZone: 'indoor',
    cameraAngle: 'SE',
    propRotation: 0,
    lighting: evaluatedRig,
    activeSwatchId: 'prop_ceramic',
    blueprintSlots: finalSlots,
  });
  const parsed = JSON.parse(json);
  assert.equal(parsed.blueprintMaterialComposite.length, 5);
  assert.equal(parsed.blueprintMaterialComposite[0].swatchId, 'prop_ceramic');
});

test('computeBlueprintCalloutLayout pins Left/Right rails 16px from edges by centerX with >=12px gap and non-crossing elbows', () => {
  // 8 clustered anchors straddling viewport centerX = 450 on a 900x760 stage
  const anchors = [
    { slotId: 'l1', anchorX: 390, anchorY: 360, visible: true },
    { slotId: 'l2', anchorX: 412, anchorY: 365, visible: true },
    { slotId: 'l3', anchorX: 432, anchorY: 370, visible: true },
    { slotId: 'l4', anchorX: 448, anchorY: 372, visible: true },
    { slotId: 'r1', anchorX: 450, anchorY: 375, visible: true },
    { slotId: 'r2', anchorX: 468, anchorY: 378, visible: true },
    { slotId: 'r3', anchorX: 492, anchorY: 382, visible: true },
    { slotId: 'r4', anchorX: 520, anchorY: 388, visible: true },
  ];

  const nodes = computeBlueprintCalloutLayout(anchors, {
    width: 900,
    height: 760,
    cardWidth: 196,
    cardHeight: 48,
    sideMargin: 16,
    minVerticalGap: 12,
    topSafeMargin: 84,
    bottomSafeMargin: 118,
  });

  assert.equal(nodes.length, 8);
  const leftNodes = nodes.filter((n) => n.side === 'left').sort((a, b) => a.cardY - b.cardY);
  const rightNodes = nodes.filter((n) => n.side === 'right').sort((a, b) => a.cardY - b.cardY);

  // Strictly partitioned by screenX < 450 vs screenX >= 450
  assert.deepEqual(
    leftNodes.map((n) => n.slotId),
    ['l1', 'l2', 'l3', 'l4']
  );
  assert.deepEqual(
    rightNodes.map((n) => n.slotId),
    ['r1', 'r2', 'r3', 'r4']
  );

  // Exact 16px rail pinning and >=12px vertical gap in both columns
  for (const n of leftNodes) {
    assert.equal(n.cardX, 16);
    assert.equal(n.connectX, 16 + 196);
    assert.ok(n.elbowX > n.connectX && n.elbowX < n.anchorX, 'left elbow stays between rail and anchor');
  }
  for (const n of rightNodes) {
    assert.equal(n.cardX, 900 - 16 - 196);
    assert.equal(n.connectX, n.cardX);
    assert.ok(n.elbowX < n.connectX && n.elbowX > n.anchorX, 'right elbow stays between rail and anchor');
  }

  for (const col of [leftNodes, rightNodes]) {
    for (let i = 1; i < col.length; i++) {
      const prevBottom = col[i - 1].cardY + col[i - 1].cardHeight;
      assert.ok(
        col[i].cardY >= prevBottom + 11.99,
        `callout gap < 12px: prevBottom=${prevBottom}, nextTop=${col[i].cardY}`
      );
    }
  }
  for (const n of nodes) {
    assert.ok(Number.isFinite(n.elbowX) && Number.isFinite(n.elbowY));
    assert.ok(n.cardY >= 84 && n.cardY + n.cardHeight <= 760 - 118);
  }
});

test('unified Swatch Registry provides Packs 01-15, valid hex/PBR/2D ranges, search, overrides, legacy aliases, and Used By references', () => {
  const packs = getStylePacks();
  assert.equal(packs.length, 15, 'Expected exactly 15 Style Packs (Packs 01-15)');
  assert.equal(packs[0].id, DEFAULT_STYLE_PACK_ID);
  assert.equal(SWATCH_CATEGORIES.length, 6);

  const hexPattern = /^#[0-9A-Fa-f]{6}$/;
  const flat2dPackIds = new Set([
    'pack_11_watercolor_ink',
    'pack_12_riso_pastel',
    'pack_13_pencil_sketch',
    'pack_14_cut_paper',
    'pack_15_chalk_milk_paint',
  ]);

  for (const pack of packs) {
    const resolvedPack = getStylePack(pack.id);
    assert.equal(resolvedPack.id, pack.id);
    const swatchList = Object.values(pack.swatches);
    assert.ok(
      swatchList.length >= 16,
      `${pack.id} should define at least 16 swatches, got ${swatchList.length}`
    );

    if (flat2dPackIds.has(pack.id)) {
      assert.equal(pack.shadingDefault, 'flat_2d', `${pack.id} must default to flat_2d`);
    }

    // Every category should have at least 1 swatch in every pack
    for (const cat of SWATCH_CATEGORIES) {
      const catSwatches = getSwatchesByCategory(cat.id, pack.id);
      assert.ok(
        catSwatches.length >= 1,
        `${pack.id} missing swatches for category ${cat.id}`
      );
    }

    const seenIds = new Set<string>();
    for (const sw of swatchList) {
      assert.ok(!seenIds.has(sw.id), `Duplicate swatch ID ${sw.id} in ${pack.id}`);
      seenIds.add(sw.id);
      assert.ok(sw.id.includes('.'), `Swatch ID ${sw.id} must be dot-namespaced`);
      assert.ok(hexPattern.test(sw.baseColor), `Invalid baseColor ${sw.baseColor} on ${sw.id}`);
      assert.ok(sw.roughness >= 0 && sw.roughness <= 1);
      assert.ok(sw.metalness >= 0 && sw.metalness <= 1);
      assert.ok(sw.proceduralParams.brushGrain >= 0);
      assert.ok(sw.proceduralParams.seamContrast >= 0);
      assert.ok(sw.proceduralParams.stippleDensity >= 0);
      assert.ok(sw.proceduralParams.inkWeight >= 0);
      if (flat2dPackIds.has(pack.id)) {
        assert.equal(sw.shadingModel, 'flat_2d', `${sw.id} in ${pack.id} must use flat_2d`);
        assert.equal(sw.metalness, 0, `${sw.id} flat_2d swatch must have zero metalness`);
        assert.ok(
          (sw.proceduralParams.flatness ?? 0) >= 0.9,
          `${sw.id} flat_2d swatch should default to high flatness`
        );
        assert.ok(
          (sw.proceduralParams.paperTexture ?? 0) > 0,
          `${sw.id} flat_2d swatch should define paperTexture`
        );
      }
    }
  }

  // Direct lookup + live procedural/roughness override merge (3D pack)
  const basePlaster = getSwatch('plaster.mottled_cream', 'pack_01_core_hybrid');
  assert.ok(basePlaster);
  assert.equal(basePlaster.category, 'plaster');

  const overrideKey = makeSwatchOverrideKey('pack_01_core_hybrid', 'plaster.mottled_cream');
  const tunedPlaster = getSwatch('plaster.mottled_cream', 'pack_01_core_hybrid', {
    [overrideKey]: {
      roughness: 0.42,
      proceduralParams: { brushGrain: 1.55, inkWeight: 1.4 },
    },
  });
  assert.ok(tunedPlaster);
  assert.equal(tunedPlaster.roughness, 0.42);
  assert.equal(tunedPlaster.proceduralParams.brushGrain, 1.55);
  assert.equal(tunedPlaster.proceduralParams.inkWeight, 1.4);
  assert.equal(
    tunedPlaster.proceduralParams.seamContrast,
    basePlaster.proceduralParams.seamContrast
  );

  // Live 2D flatness & paperTexture override merge (Pack 11 Watercolor)
  const wcKey = makeSwatchOverrideKey('pack_11_watercolor_ink', 'plaster.rosewater_wash');
  const tunedWc = getSwatch('plaster.rosewater_wash', 'pack_11_watercolor_ink', {
    [wcKey]: {
      proceduralParams: { flatness: 0.54, paperTexture: 1.65 },
    },
  });
  assert.ok(tunedWc);
  assert.equal(tunedWc.shadingModel, 'flat_2d');
  assert.equal(tunedWc.proceduralParams.flatness, 0.54);
  assert.equal(tunedWc.proceduralParams.paperTexture, 1.65);

  // Search filtering by label, ID, and tag across Packs 01-15
  const glassMatches = searchSwatches('verdigris', 'all', 'pack_05_victorian_glasshouse');
  assert.ok(glassMatches.length >= 1, 'Expected verdigris matches in Pack 05');
  const jazzMatches = searchSwatches('terrazzo', 'all', 'pack_10_midnight_jazz');
  assert.ok(jazzMatches.length >= 1, 'Expected terrazzo matches in Pack 10');
  const risoMatches = searchSwatches('coral', 'all', 'pack_12_riso_pastel');
  assert.ok(risoMatches.length >= 1, 'Expected coral matches in Pack 12');
  const chalkMatches = searchSwatches('lace', 'all', 'pack_15_chalk_milk_paint');
  assert.ok(chalkMatches.length >= 1, 'Expected lace matches in Pack 15');

  // Backward-compatible legacy alias resolution across 3D and 2D packs
  assert.equal(
    resolveLegacySwatchId('butter_cream_plaster', 'pack_01_core_hybrid'),
    'plaster.mottled_cream'
  );
  assert.equal(
    resolveLegacySwatchId('prop_brass', 'pack_01_core_hybrid'),
    'metal.brass_antique'
  );
  for (const pack of packs) {
    const resolvedPlaster = resolveLegacySwatchId('butter_cream_plaster', pack.id);
    assert.ok(
      getSwatch(resolvedPlaster, pack.id),
      `Legacy butter_cream_plaster must resolve cleanly in ${pack.id}`
    );
    const resolvedTimber = resolveLegacySwatchId('oak_floorboards', pack.id);
    assert.ok(
      getSwatch(resolvedTimber, pack.id),
      `Legacy oak_floorboards must resolve cleanly in ${pack.id}`
    );
  }

  // Used By references list populated for core & expansion swatches
  const plasterRefs = getSwatchUsageReferences('plaster.mottled_cream');
  assert.ok(plasterRefs.length >= 2, 'Expected Brew Hall & Pantry references for plaster.mottled_cream');
  const brassRefs = getSwatchUsageReferences('metal.brass_antique');
  assert.ok(brassRefs.some((r) => r.domain === 'prop'));
  const jazzRefs = getSwatchUsageReferences('timber.dark_walnut_burl', 'pack_10_midnight_jazz');
  assert.ok(jazzRefs.length >= 1, 'Expected Used By references for Pack 10 walnut burl');
});

