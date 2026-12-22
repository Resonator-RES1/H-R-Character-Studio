/**
 * Hearth & Roast — Unified Swatch Registry & Style Pack Schema
 *
 * Pure TypeScript contracts (zero React, DOM, or PixiJS dependencies) shared
 * across Buildings & Rooms, Props & Assets, and the Swatches Studio workbench.
 */

export type SwatchCategory =
  | 'plaster'
  | 'timber'
  | 'masonry'
  | 'metals'
  | 'ceramic_glass'
  | 'textiles_foliage';

export type StylePackId =
  | 'pack_01_core_hybrid'
  | 'pack_02_dreamy_workshop'
  | 'pack_03_foggy_coast'
  | 'pack_04_alpine_hearth'
  | 'pack_05_victorian_glasshouse'
  | 'pack_06_espresso_steam'
  | 'pack_07_med_terracotta'
  | 'pack_08_pastel_confectionery'
  | 'pack_09_nordic_hygge'
  | 'pack_10_midnight_jazz'
  | 'pack_11_watercolor_ink'
  | 'pack_12_riso_pastel'
  | 'pack_13_pencil_sketch'
  | 'pack_14_cut_paper'
  | 'pack_15_chalk_milk_paint';

export type ShadingModel = 'gouache_matte' | 'pbr_warm' | 'flat_2d';

export type IllustrationStyleKind =
  | 'watercolor'
  | 'riso'
  | 'pencil'
  | 'cut_paper'
  | 'chalk_milk';

export interface SwatchProceduralParams {
  brushGrain: number; // 0.0 - 2.0
  seamContrast: number; // 0.0 - 2.0
  stippleDensity: number; // 0.0 - 2.0
  inkWeight: number; // 0.0 - 2.0
  patina?: number; // 0.0 - 2.0
  flatness?: number; // 0.0 - 1.0 (for 2D storybook/paper styles)
  paperTexture?: number; // 0.0 - 2.0 (paper grain/tooth/block-print texture intensity)
  illustrationStyle?: IllustrationStyleKind;
}

export interface SwatchDefinition {
  id: string;
  label: string;
  category: SwatchCategory;
  tags: string[];
  description?: string;
  baseColor: string; // #RRGGBB
  roughness: number;
  metalness: number;
  shadingModel: ShadingModel;
  proceduralParams: SwatchProceduralParams;
}

export interface StylePack {
  id: StylePackId;
  shortLabel: string;
  name: string;
  description: string;
  shadingDefault: ShadingModel;
  swatches: Record<string, SwatchDefinition>;
}

export interface SwatchUsageReference {
  domain: 'room' | 'prop';
  assetLabel: string;
  slotLabel: string;
  legacyKey: string;
}
