/**
 * Hearth & Roast — Centralized Texture Pack & @pixi/3d Material Registry
 *
 * Single source of truth for:
 * - Baking seamless procedural Canvas 2D swatch textures across Packs 01–05
 * - Instantiating and managing all `@pixi/3d` materials (architectural, prop,
 *   ink outlines, HDR emissive glass/bulbs, and depth-write-safe decals)
 * - Clean `getMaterial(materialId)` lookup and `rebuildTexturePack(config)`
 *   hot-swapping without touching geometry builders.
 */

import { BaseMaterial3D, FlatMaterial, Material3D } from '@pixi/3d';
import { ToonMaterial } from '@pixi/3d/extras';
import { Texture } from 'pixi.js';
import { ALL_MATERIAL_SLOTS, MaterialSlotId } from './slots';
import {
  ALL_PROP_MATERIAL_IDS,
  PROP_MATERIAL_SPECS,
  PropMaterialId,
  paintPropMaterialCanvas,
} from './feltedProps';
import {
  bakeBaseboardAoTexture,
  bakeContactShadowTexture,
  bakeRadialGlowTexture,
  bakeRoomBounceTexture,
  bakeSunbeamMullionTexture,
  paintIronGlassSwatch,
} from './ironGlass';
import { paintPlasterTerracottaSwatch } from './plasterTerracotta';
import {
  ResolvedTexturePackConfig,
  TexturePackConfig,
  createCanvasTexture,
  resolveTexturePackConfig,
} from './prng';
import { paintStoneTilesSwatch } from './stoneTiles';
import { bakeClosedSignTexture, paintTimberOakSwatch } from './timberOak';

export type SpecialMaterialId =
  | 'ink_line'
  | 'window_glass'
  | 'sconce_brass'
  | 'sconce_bulb'
  | 'closing_sign'
  | 'baseboard_ao'
  | 'sconce_glow'
  | 'sconce_halo'
  | 'room_bounce'
  | 'station_pool'
  | 'sunbeam'
  | 'contact_shadow';

export type RegistryMaterialId = MaterialSlotId | PropMaterialId | SpecialMaterialId;

export type DecalTextureId =
  | 'radial_glow'
  | 'room_bounce'
  | 'contact_shadow'
  | 'baseboard_ao'
  | 'sunbeam_mullion'
  | 'closed_sign';

/**
 * Enforce `depthTest = true`, `depthMask = false` (`depthWrite = false`), and blending
 * on all transparent 3D overlays (sconce glows, hearth floor pools, sunbeams,
 * contact shadows, Z5 baseboard AO, foliage cards, and glazing) so bounding quads never
 * clip or punch holes through passing 0.75× puppets or 3D props.
 */
export function enforceTranslucentDepthState(
  mat: BaseMaterial3D,
  blendMode: 'normal' | 'add' = 'normal'
): void {
  mat.state.depthTest = true;
  mat.state.depthMask = false;
  mat.state.blend = true;
  mat.state.blendMode = blendMode;
}

/** Paint a single architectural `MaterialSlotId` swatch canvas via its owning Pack 01–04 module */
export function paintMaterialSlotCanvas(
  slotId: MaterialSlotId,
  config?: TexturePackConfig
): HTMLCanvasElement | null {
  const resolved = resolveTexturePackConfig(config);
  switch (slotId) {
    case 'butter_cream_plaster':
    case 'plaster_cap':
    case 'terracotta_brick':
    case 'terracotta_pavers':
      return paintPlasterTerracottaSwatch(slotId, resolved);
    case 'oak_floorboards':
    case 'umber_timber':
      return paintTimberOakSwatch(slotId, resolved);
    case 'cream_checker_tile':
    case 'flagstone':
    case 'cut_stone':
      return paintStoneTilesSwatch(slotId, resolved);
    case 'sage_metal':
    case 'tinted_glass':
      return paintIronGlassSwatch(slotId, resolved);
  }
}

/** Bake all 11 seamless repeat-wrapped architectural material slot GPU textures */
export function bakeMaterialSlotTextures(
  config?: TexturePackConfig
): Map<MaterialSlotId, Texture> {
  const map = new Map<MaterialSlotId, Texture>();
  for (const slotId of ALL_MATERIAL_SLOTS) {
    const canvas = paintMaterialSlotCanvas(slotId, config);
    map.set(slotId, createCanvasTexture(canvas, true));
  }
  return map;
}

/** Bake all procedural Pack 05A & Pack 02-reused prop GPU textures */
export function bakePropSwatchTextures(
  config?: TexturePackConfig
): Map<PropMaterialId, Texture> {
  const map = new Map<PropMaterialId, Texture>();
  for (const matId of ALL_PROP_MATERIAL_IDS) {
    const spec = PROP_MATERIAL_SPECS[matId];
    if (!spec.proceduralTexture) continue;
    const canvas = paintPropMaterialCanvas(matId, config);
    map.set(matId, createCanvasTexture(canvas, spec.repeatWrap ?? true));
  }
  return map;
}

export class MaterialRegistry {
  private config: ResolvedTexturePackConfig;
  private slotTextures = new Map<MaterialSlotId, Texture>();
  private propTextures = new Map<PropMaterialId, Texture>();
  private decalTextures = new Map<DecalTextureId, Texture>();
  private archMaterials = new Map<MaterialSlotId, BaseMaterial3D>();
  private propMaterials = new Map<PropMaterialId, BaseMaterial3D>();
  private specialMaterials = new Map<SpecialMaterialId, BaseMaterial3D>();
  private initialized = false;
  private disposed = false;

  constructor(config?: TexturePackConfig) {
    this.config = resolveTexturePackConfig(config);
  }

  /** Lazily initialize all texture packs and `@pixi/3d` material instances */
  ensureBuilt(): void {
    if (this.initialized && !this.disposed) return;
    this.disposed = false;
    this.buildAll();
    this.initialized = true;
  }

  getConfig(): Readonly<ResolvedTexturePackConfig> {
    return this.config;
  }

  private buildAll(): void {
    this.slotTextures = bakeMaterialSlotTextures(this.config);
    this.propTextures = bakePropSwatchTextures(this.config);

    // Pack 01–04 Architectural @pixi/3d materials
    for (const slotId of ALL_MATERIAL_SLOTS) {
      const tex = this.slotTextures.get(slotId);
      if (slotId === 'tinted_glass') {
        const glassMat = new Material3D({
          baseColor: 0xffffff,
          baseColorTexture: tex,
          roughness: 0.12,
          metallic: 0,
          alphaMode: 'blend',
          alpha: 0.27,
          doubleSided: true,
        });
        enforceTranslucentDepthState(glassMat, 'normal');
        this.archMaterials.set(slotId, glassMat);
      } else {
        const isTimberOrMetal = slotId === 'umber_timber' || slotId === 'sage_metal';
        const toon = new ToonMaterial({
          baseColor: 0xffffff,
          baseColorTexture: tex,
          bands: this.config.toonBands,
          specularSize: isTimberOrMetal ? 0.04 : 0,
          rimIntensity: slotId === 'sage_metal' ? 0.08 : 0.04,
          rimPower: 3.5,
          alphaMode: 'opaque',
        });
        this.archMaterials.set(slotId, toon);
      }
    }

    // Pack 05A Modular 3D Prop, Furnishing & Botanical Foliage Card materials
    for (const matId of ALL_PROP_MATERIAL_IDS) {
      const spec = PROP_MATERIAL_SPECS[matId];
      const tex = this.propTextures.get(matId);
      if (spec.alphaCard) {
        // Lit feathered-alpha botanical card: receives scene directional/ambient lights (no unshaded sticker look)
        // and enforces depthMask = false so overlapping foliage leaves never clip neighboring meshes.
        const foliageMat = new Material3D({
          baseColor: 0xffffff,
          baseColorTexture: tex,
          roughness: 0.92,
          metallic: 0,
          alphaMode: 'blend',
          alpha: spec.alpha ?? 1,
          doubleSided: true,
        });
        enforceTranslucentDepthState(foliageMat, 'normal');
        this.propMaterials.set(matId, foliageMat);
      } else if (spec.translucent) {
        const propGlass = new Material3D({
          baseColor: spec.color,
          roughness: 0.15,
          metallic: 0,
          alphaMode: 'blend',
          alpha: spec.alpha ?? 0.3,
          doubleSided: spec.doubleSided ?? true,
        });
        enforceTranslucentDepthState(propGlass, 'normal');
        this.propMaterials.set(matId, propGlass);
      } else {
        this.propMaterials.set(
          matId,
          new ToonMaterial({
            baseColor: tex ? 0xffffff : spec.color,
            ...(tex ? { baseColorTexture: tex } : {}),
            bands: this.config.toonBands,
            specularSize: spec.specularSize ?? (spec.metallicAccent ? 0.06 : 0),
            rimIntensity: spec.rimIntensity ?? (spec.metallicAccent ? 0.08 : 0.04),
            rimPower: 3.5,
            alphaMode: 'opaque',
          })
        );
      }
    }

    // Atmosphere & Architectural Polish Decal Textures
    const radialGlowTex = bakeRadialGlowTexture(128);
    const roomBounceTex = bakeRoomBounceTexture(128);
    const contactShadowTex = bakeContactShadowTexture(64);
    const baseboardAoTex = bakeBaseboardAoTexture();
    const sunbeamMullionTex = bakeSunbeamMullionTexture(128);
    const closedSignTex = bakeClosedSignTexture();

    this.decalTextures.set('radial_glow', radialGlowTex);
    this.decalTextures.set('room_bounce', roomBounceTex);
    this.decalTextures.set('contact_shadow', contactShadowTex);
    this.decalTextures.set('baseboard_ao', baseboardAoTex);
    this.decalTextures.set('sunbeam_mullion', sunbeamMullionTex);
    this.decalTextures.set('closed_sign', closedSignTex);

    // Special / Lighting / Decal Materials
    this.specialMaterials.set(
      'ink_line',
      new FlatMaterial({
        baseColor: 0x2b1b17,
        alphaMode: 'opaque',
      })
    );

    const windowGlassMat = new Material3D({
      baseColor: 0xbfe2df,
      roughness: 0.2,
      metallic: 0,
      alphaMode: 'blend',
      alpha: 0.28,
      doubleSided: true,
      emissive: { color: 0xffcf70, strength: 0 },
    });
    enforceTranslucentDepthState(windowGlassMat, 'normal');
    this.specialMaterials.set('window_glass', windowGlassMat);

    this.specialMaterials.set(
      'sconce_brass',
      new ToonMaterial({
        baseColor: 0x8b5e34,
        bands: this.config.toonBands,
        specularSize: 0.08,
        rimIntensity: 0.04,
        rimPower: 3.5,
        alphaMode: 'opaque',
      })
    );

    this.specialMaterials.set(
      'sconce_bulb',
      new Material3D({
        baseColor: 0xd0c4b0,
        roughness: 0.35,
        metallic: 0,
        alphaMode: 'opaque',
        emissive: { color: 0xffd97d, strength: 0 },
      })
    );

    this.specialMaterials.set(
      'closing_sign',
      new FlatMaterial({
        baseColor: 0xffffff,
        baseColorTexture: closedSignTex,
        alphaMode: 'opaque',
        doubleSided: true,
      })
    );

    const baseboardAoMat = new FlatMaterial({
      baseColor: 0xffffff,
      baseColorTexture: baseboardAoTex,
      alphaMode: 'blend',
      alpha: 0.92,
      doubleSided: true,
    });
    enforceTranslucentDepthState(baseboardAoMat, 'normal');
    this.specialMaterials.set('baseboard_ao', baseboardAoMat);

    const sconceGlowMat = new FlatMaterial({
      baseColor: 0xffd97d,
      baseColorTexture: radialGlowTex,
      alphaMode: 'blend',
      alpha: 0,
      doubleSided: true,
    });
    enforceTranslucentDepthState(sconceGlowMat, 'add');
    this.specialMaterials.set('sconce_glow', sconceGlowMat);

    const sconceHaloMat = new FlatMaterial({
      baseColor: 0xffe49c,
      baseColorTexture: radialGlowTex,
      alphaMode: 'blend',
      alpha: 0,
      doubleSided: true,
    });
    enforceTranslucentDepthState(sconceHaloMat, 'add');
    this.specialMaterials.set('sconce_halo', sconceHaloMat);

    const roomBounceMat = new FlatMaterial({
      baseColor: 0xffb85c,
      baseColorTexture: roomBounceTex,
      alphaMode: 'blend',
      alpha: 0,
      doubleSided: true,
    });
    enforceTranslucentDepthState(roomBounceMat, 'add');
    this.specialMaterials.set('room_bounce', roomBounceMat);

    const stationPoolMat = new FlatMaterial({
      baseColor: 0xffb85c,
      baseColorTexture: radialGlowTex,
      alphaMode: 'blend',
      alpha: 0,
      doubleSided: true,
    });
    enforceTranslucentDepthState(stationPoolMat, 'add');
    this.specialMaterials.set('station_pool', stationPoolMat);

    const sunbeamMat = new FlatMaterial({
      baseColor: 0xfff7e4,
      baseColorTexture: sunbeamMullionTex,
      alphaMode: 'blend',
      alpha: 0.18,
      doubleSided: true,
    });
    enforceTranslucentDepthState(sunbeamMat, 'add');
    this.specialMaterials.set('sunbeam', sunbeamMat);

    const contactShadowMat = new FlatMaterial({
      baseColor: 0xffffff,
      baseColorTexture: contactShadowTex,
      alphaMode: 'blend',
      alpha: 0.92,
      doubleSided: true,
    });
    enforceTranslucentDepthState(contactShadowMat, 'normal');
    this.specialMaterials.set('contact_shadow', contactShadowMat);
  }

  /**
   * Look up any architectural, prop, or atmosphere material by ID.
   * Lazily initializes the registry on first access.
   */
  getMaterial<T extends BaseMaterial3D = BaseMaterial3D>(materialId: RegistryMaterialId): T {
    this.ensureBuilt();
    const mat =
      this.archMaterials.get(materialId as MaterialSlotId) ??
      this.propMaterials.get(materialId as PropMaterialId) ??
      this.specialMaterials.get(materialId as SpecialMaterialId);
    if (!mat) {
      throw new Error(`MaterialRegistry: unknown materialId "${String(materialId)}"`);
    }
    return mat as T;
  }

  getSlotTexture(slotId: MaterialSlotId): Texture {
    this.ensureBuilt();
    return this.slotTextures.get(slotId) ?? Texture.WHITE;
  }

  getPropTexture(matId: PropMaterialId): Texture {
    this.ensureBuilt();
    return this.propTextures.get(matId) ?? Texture.WHITE;
  }

  getDecalTexture(decalId: DecalTextureId): Texture {
    this.ensureBuilt();
    return this.decalTextures.get(decalId) ?? Texture.WHITE;
  }

  getArchMaterials(): ReadonlyMap<MaterialSlotId, BaseMaterial3D> {
    this.ensureBuilt();
    return this.archMaterials;
  }

  getPropMaterials(): ReadonlyMap<PropMaterialId, BaseMaterial3D> {
    this.ensureBuilt();
    return this.propMaterials;
  }

  private rebuildCount = 0;

  getRebuildCount(): number {
    return this.rebuildCount;
  }

  /**
   * Re-bake all architectural and Pack 05A prop texture swatches in-place with updated pack config
   * without invalidating mesh geometry or replacing material references.
   * Properly disposes previous GPU textures and updates toon cel-band settings.
   */
  rebuildTexturePack(config?: TexturePackConfig): void {
    this.config = resolveTexturePackConfig(config);
    this.ensureBuilt();

    const freshTextures = bakeMaterialSlotTextures(this.config);
    for (const slotId of ALL_MATERIAL_SLOTS) {
      const oldTex = this.slotTextures.get(slotId);
      const nextTex = freshTextures.get(slotId) ?? Texture.WHITE;
      const mat = this.archMaterials.get(slotId);
      if (mat && 'baseColorTexture' in mat) {
        (mat as unknown as { baseColorTexture?: Texture }).baseColorTexture = nextTex;
      }
      if (mat instanceof ToonMaterial) {
        mat.data.bands = this.config.toonBands;
      }
      if (oldTex && oldTex !== Texture.WHITE && oldTex !== nextTex) {
        try {
          oldTex.destroy(true);
        } catch {
          // Non-fatal GPU texture teardown
        }
      }
      this.slotTextures.set(slotId, nextTex);
    }

    const freshPropTextures = bakePropSwatchTextures(this.config);
    for (const matId of ALL_PROP_MATERIAL_IDS) {
      const mat = this.propMaterials.get(matId);
      if (mat instanceof ToonMaterial) {
        mat.data.bands = this.config.toonBands;
      }
      if (!PROP_MATERIAL_SPECS[matId].proceduralTexture) continue;
      const oldTex = this.propTextures.get(matId);
      const nextTex = freshPropTextures.get(matId) ?? Texture.WHITE;
      if (mat && 'baseColorTexture' in mat) {
        (mat as unknown as { baseColorTexture?: Texture }).baseColorTexture = nextTex;
      }
      if (oldTex && oldTex !== Texture.WHITE && oldTex !== nextTex) {
        try {
          oldTex.destroy(true);
        } catch {
          // Non-fatal GPU texture teardown
        }
      }
      this.propTextures.set(matId, nextTex);
    }
    this.rebuildCount += 1;
  }

  /** Dispose all GPU materials and procedural textures owned by this registry */
  dispose(): void {
    for (const mat of this.archMaterials.values()) {
      try {
        mat.destroy?.();
      } catch {
        // Non-fatal
      }
    }
    this.archMaterials.clear();

    for (const mat of this.propMaterials.values()) {
      try {
        mat.destroy?.();
      } catch {
        // Non-fatal
      }
    }
    this.propMaterials.clear();

    for (const mat of this.specialMaterials.values()) {
      try {
        mat.destroy?.();
      } catch {
        // Non-fatal
      }
    }
    this.specialMaterials.clear();

    for (const tex of this.slotTextures.values()) {
      if (tex !== Texture.WHITE) {
        try {
          tex.destroy(true);
        } catch {
          // Non-fatal
        }
      }
    }
    this.slotTextures.clear();

    for (const tex of this.propTextures.values()) {
      if (tex !== Texture.WHITE) {
        try {
          tex.destroy(true);
        } catch {
          // Non-fatal
        }
      }
    }
    this.propTextures.clear();

    for (const tex of this.decalTextures.values()) {
      if (tex !== Texture.WHITE) {
        try {
          tex.destroy(true);
        } catch {
          // Non-fatal
        }
      }
    }
    this.decalTextures.clear();

    this.initialized = false;
    this.disposed = true;
  }
}

// Module-level shared default registry instance for convenient `getMaterial` / `rebuildTexturePack` calls
let defaultRegistry: MaterialRegistry | null = null;

export function getDefaultMaterialRegistry(): MaterialRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new MaterialRegistry();
  }
  return defaultRegistry;
}

export function getMaterial<T extends BaseMaterial3D = BaseMaterial3D>(
  materialId: RegistryMaterialId
): T {
  return getDefaultMaterialRegistry().getMaterial<T>(materialId);
}

export function rebuildTexturePack(config?: TexturePackConfig): void {
  getDefaultMaterialRegistry().rebuildTexturePack(config);
}
