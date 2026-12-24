import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dioramaPlacement, dioramaProps, dioramaStyles } from '../../diorama-core';
import {
  parseImportedPropConfig,
  parseImportedRoomConfig,
} from '../dioramaExport/dioramaExportCore';
import { evaluateUnifiedLightingRig, createDefaultLightingShaderConfig } from './dioramaShaderSystem';
import {
  buildPropConfigJson,
  buildRoomConfigJson,
  buildUnifiedPropCatalog,
  compileRoomSpecimen,
} from './dioramaSpecimens';
import {
  StyleOverrideStore,
  createMemoryStyleOverrideAdapter,
} from './styleOverrideStore';

function setPixel(
  pixels: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255
): void {
  const idx = (y * width + x) * 4;
  pixels[idx] = r;
  pixels[idx + 1] = g;
  pixels[idx + 2] = b;
  pixels[idx + 3] = a;
}

function getAlpha(pixels: Uint8ClampedArray, width: number, x: number, y: number): number {
  return pixels[(y * width + x) * 4 + 3];
}

describe('Studio Art Rules — Centralized Swappable Style Presets', () => {
  it('locks the exact Hearth & Roast default palette hexes', () => {
    const p = dioramaStyles.HEARTH_ROAST_DEFAULT_PALETTE;
    assert.equal(p.ink, '#2B1B17');
    assert.equal(p.cream, '#F7F1E5');
    assert.equal(p.artbookTrimCream, '#FBF1DE');
    assert.equal(p.terracotta, '#C85A3A');
    assert.equal(p.legacyTerracotta, '#C4512D');
    assert.equal(p.sage, '#6F8F72');
    assert.equal(p.cocoa, '#7A5442');
    assert.equal(p.mustard, '#D9A13B');
  });

  it('defines default preset IDs and explicitly exempts 2D chibis and wardrobe', () => {
    assert.equal(dioramaStyles.DEFAULT_STYLE_PRESET_ID, 'hearth_roast_default');
    assert.equal(dioramaStyles.DEFAULT_FOLIAGE_STYLE_ID, 'blocky_toy_diorama');
    assert.equal(dioramaStyles.SECONDARY_CONTRAST_STYLE_ID, 'layered_cut_paper');
    assert.ok(dioramaStyles.STUDIO_ART_STYLE_SCOPE.exempt.length >= 2);
    const exemptJoined = dioramaStyles.STUDIO_ART_STYLE_SCOPE.exempt.join(' ').toLowerCase();
    assert.match(exemptJoined, /chibi|character/);
    assert.match(exemptJoined, /wardrobe|outfit/);
  });

  it('resolves style overrides immutably and round-trips preset JSON', () => {
    const base = dioramaStyles.getStylePreset('hearth_roast_default');
    const resolved = dioramaStyles.resolveEffectiveStyle({
      styleId: 'hearth_roast_default',
      styleOverride: {
        palette: { ink: '#1F1412' },
        contourThicknessScale: 1.35,
      },
    });
    assert.equal(resolved.palette.ink, '#1F1412');
    assert.equal(resolved.inkHex, 0x1f1412);
    assert.equal(resolved.contourThicknessScale, 1.35);
    assert.equal(base.palette.ink, '#2B1B17');

    assert.equal(
      dioramaStyles.isStylePresetOverridden('hearth_roast_default', undefined),
      false
    );
    assert.equal(
      dioramaStyles.isStylePresetOverridden('blocky_toy_diorama', undefined),
      true
    );

    const registryParsed = JSON.parse(dioramaStyles.serializeStylePresetsJson());
    assert.equal(registryParsed.defaultStyleId, 'hearth_roast_default');
    assert.ok(registryParsed.presets.length >= 4);

    const parsed = dioramaStyles.parseStylePresetJson(
      JSON.stringify({
        styleId: 'layered_cut_paper',
        styleOverride: { contourThicknessScale: 1.15 },
      })
    );
    assert.equal(parsed.styleId, 'layered_cut_paper');
    assert.equal(parsed.styleOverride?.contourThicknessScale, 1.15);
  });

  it('assigns approved default overrides to foliage and organic contrast props', () => {
    const foliageIds = [
      'terracotta_planter',
      'potted_fiddle_leaf',
      'outdoor_shrub',
      'courtyard_olive_tree',
      'hanging_wall_fern',
      'trailing_pothos',
      'glasshouse_hanging_basket',
    ] as const;

    for (const id of foliageIds) {
      assert.equal(
        dioramaPlacement.DECOR_PROP_CATALOG[id].styleId,
        'blocky_toy_diorama',
        `Expected ${id} to default to blocky_toy_diorama`
      );
    }

    assert.equal(
      dioramaPlacement.DECOR_PROP_CATALOG.botanical_frame_art.styleId,
      'layered_cut_paper'
    );

    for (const item of Object.values(dioramaProps.FOLIAGE_PROP_CATALOG)) {
      assert.equal(item.styleId, 'blocky_toy_diorama');
    }
  });
});

describe('Studio Art Rules — Persistence Store', () => {
  it('persists, resets, and clears per-lot and per-prop overrides cleanly', async () => {
    const store = new StyleOverrideStore(createMemoryStyleOverrideAdapter());
    await store.hydrate();

    await store.setLotStyle('brew_hall', 'layered_cut_paper', {
      contourThicknessScale: 1.2,
    });
    await store.setPropStyle('decor:courtyard_olive_tree', 'storybook_gouache');
    await store.setDefaultStyleId('blocky_toy_diorama');

    assert.equal(store.getLotOverride('brew_hall')?.styleId, 'layered_cut_paper');
    assert.equal(store.getLotOverride('brew_hall')?.styleOverride?.contourThicknessScale, 1.2);
    assert.equal(store.getPropOverride('decor:courtyard_olive_tree')?.styleId, 'storybook_gouache');
    assert.equal(store.getSnapshot().defaultStyleId, 'blocky_toy_diorama');

    await store.resetLotStyle('brew_hall');
    assert.equal(store.getLotOverride('brew_hall'), undefined);

    await store.resetPropStyle('decor:courtyard_olive_tree');
    assert.equal(store.getPropOverride('decor:courtyard_olive_tree'), undefined);

    await store.clearAll();
    assert.equal(store.getSnapshot().defaultStyleId, 'hearth_roast_default');
  });
});

describe('Studio Art Rules — Cutout Contract & Grounding', () => {
  it('removes outer and enclosed #FFFFFF holes while protecting #F7F1E5 and #FBF1DE', () => {
    const w = 9;
    const h = 9;
    const pixels = new Uint8ClampedArray(w * h * 4);
    // Fill with pure white background
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        setPixel(pixels, w, x, y, 255, 255, 255, 255);
      }
    }
    // Draw a dark espresso ring (2..6)
    for (let y = 2; y <= 6; y++) {
      for (let x = 2; x <= 6; x++) {
        if (x === 2 || x === 6 || y === 2 || y === 6) {
          setPixel(pixels, w, x, y, 0x2b, 0x1b, 0x17, 255);
        }
      }
    }
    // Enclosed pure #FFFFFF hole at (4,4)
    setPixel(pixels, w, 4, 4, 255, 255, 255, 255);
    // Protected cream highlight #F7F1E5 at (3,3) and artbook trim #FBF1DE at (5,5)
    setPixel(pixels, w, 3, 3, 0xf7, 0xf1, 0xe5, 255);
    setPixel(pixels, w, 5, 5, 0xfb, 0xf1, 0xde, 255);

    const stats = dioramaStyles.removeWhiteInnerHoles(pixels, w, h, {
      removeInnerHoles: true,
      defringe: true,
    });

    assert.equal(getAlpha(pixels, w, 0, 0), 0, 'Outer white should be cleared');
    assert.equal(getAlpha(pixels, w, 4, 4), 0, 'Inner #FFFFFF hole should be cleared');
    assert.equal(getAlpha(pixels, w, 3, 3), 255, '#F7F1E5 cream must stay protected');
    assert.equal(getAlpha(pixels, w, 5, 5), 255, '#FBF1DE artbook trim must stay protected');
    assert.ok(stats.removedEdgePixels > 0);
    assert.ok(stats.removedInnerHolePixels >= 1);
    assert.ok(stats.protectedCreamPixels >= 2);
  });

  it('supports manual Erase Hole while respecting cream protection', () => {
    const w = 5;
    const h = 5;
    const pixels = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        setPixel(pixels, w, x, y, 255, 255, 255, 255);
      }
    }
    setPixel(pixels, w, 1, 1, 0xf7, 0xf1, 0xe5, 255);

    const protectedErase = dioramaStyles.applyManualEraseHole(pixels, w, h, 1, 1);
    assert.equal(protectedErase, 0);
    assert.equal(getAlpha(pixels, w, 1, 1), 255);

    const erased = dioramaStyles.applyManualEraseHole(pixels, w, h, 2, 2);
    assert.ok(erased > 0);
    assert.equal(getAlpha(pixels, w, 2, 2), 0);
    assert.equal(getAlpha(pixels, w, 1, 1), 255);
  });

  it('computes bottom-center grounding at groundY = 0 with contact shadow metrics', () => {
    const w = 10;
    const h = 10;
    const pixels = new Uint8ClampedArray(w * h * 4);
    // Opaque horizontal base bar from x=2..7 at y=8
    for (let x = 2; x <= 7; x++) {
      setPixel(pixels, w, x, 8, 0x2b, 0x1b, 0x17, 255);
    }
    const g = dioramaStyles.computeBottomCenterGrounding(pixels, w, h);
    assert.equal(g.hasContent, true);
    assert.equal(g.groundY, 0);
    assert.equal(g.anchorY, 8);
    assert.equal(Math.round(g.anchorX), 5);
    assert.ok(g.shadowRadiusX > 0 && g.shadowRadiusY > 0);
  });
});

describe('Studio Art Rules — Config JSON Export/Import Round-Trip', () => {
  it('round-trips room styleId and styleOverride', () => {
    const lighting = evaluateUnifiedLightingRig(createDefaultLightingShaderConfig());
    const specimen = compileRoomSpecimen('brew_hall', '8x8', 'SE', true);
    const json = buildRoomConfigJson(
      {
        presetId: 'brew_hall',
        footprint: '8x8',
        cameraAngle: 'SE',
        cutawayEnabled: true,
        showSubGrid: false,
        showSemanticBands: true,
        showOccupancyReserves: true,
        showBaseboardHighlight: false,
        textureConfig: {
          tileSize: 256,
          seedOffset: 0,
          seamOpacityScale: 1,
          grainIntensity: 1,
          toonBands: 3,
          shaderMode: 'ligne_claire',
          roughnessScale: 1,
          rimScale: 1,
        },
        styleId: 'layered_cut_paper',
        styleOverride: { contourThicknessScale: 1.25 },
      },
      lighting,
      specimen
    );
    const patch = parseImportedRoomConfig(json);
    assert.equal(patch.styleId, 'layered_cut_paper');
    assert.equal(patch.styleOverride?.contourThicknessScale, 1.25);
  });

  it('round-trips prop styleId and styleOverride', () => {
    const lighting = evaluateUnifiedLightingRig(createDefaultLightingShaderConfig());
    const catalog = buildUnifiedPropCatalog();
    const olive = catalog.find((c) => c.uid === 'decor:courtyard_olive_tree');
    assert.ok(olive);
    const json = buildPropConfigJson({
      item: olive,
      pedestalKind: 'floor_plinth',
      windZone: 'patio',
      cameraAngle: 'SE',
      propRotation: 0,
      lighting,
      activeSwatchId: 'foliage.sage_olive',
      styleId: 'storybook_gouache',
      styleOverride: { palette: { ink: '#2B1B17' } },
    });
    const patch = parseImportedPropConfig(json);
    assert.equal(patch.styleId, 'storybook_gouache');
    assert.equal(patch.styleOverride?.palette?.ink, '#2B1B17');
  });
});
