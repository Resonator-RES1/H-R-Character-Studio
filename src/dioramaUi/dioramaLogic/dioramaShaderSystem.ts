/**
 * Hearth & Roast — Unified Lighting & Shader Look-Dev System
 *
 * Pure headless contract shared across BOTH the Buildings & Rooms Workbench and
 * the Props & Assets Workbench. Calibrates @pixi/3d lights (divided by π in PBR/Toon),
 * exposure, tone mapping, 3-plane directional contrast, and warm local bounce lamps
 * so rooms and props share identical material & lighting fidelity with zero blown-out
 * highlights or pitch-black shadow faces.
 */

import type { DioramaShaderMode } from '../../diorama-core/dioramaMaterials';

export type DioramaToneMappingMode = 'aces' | 'reinhard' | 'none';

export type DioramaLightingPresetId =
  | 'golden_hour'
  | 'morning_cafe'
  | 'midday_sun'
  | 'twilight_candle'
  | 'studio_neutral';

export interface UnifiedLightingShaderConfig {
  presetId: DioramaLightingPresetId;
  shaderMode: DioramaShaderMode;
  toneMapping: DioramaToneMappingMode;
  /** Linear exposure multiplier applied by View3D before tone mapping (0.5..1.6) */
  exposure: number;
  /** Key sun azimuth angle in degrees around Y axis (0° = +Z, 90° = +X) */
  keyAzimuthDeg: number;
  /** Key sun elevation angle in degrees above horizon (15°..82°) */
  keyElevationDeg: number;
  /** Directional key sun intensity (in @pixi/3d, divided by π) */
  keyIntensity: number;
  /** Ambient fill light intensity (keeps shadows luminous without flattening form) */
  ambientIntensity: number;
  /** Opposite-side rim/back-fill directional light intensity */
  rimIntensity: number;
  /** Local warm hearth/sconce point light intensity (peaks at Twilight/Golden Hour) */
  warmLampIntensity: number;
  /** Toon cel-shading band count (2..5, active in storybook_toon mode) */
  toonBands: number;
  /** Surface roughness multiplier (0.35..1.6, active in studio_pbr & gouache_phong) */
  roughnessScale: number;
  /** Rim highlight intensity multiplier (0..2.0, active in storybook_toon) */
  rimScale: number;
  /** Toggle storybook espresso-ink outlines */
  showInkLines: boolean;
  /** Toggle real-time directional shadow maps */
  shadowsEnabled: boolean;
}

export interface LightingRigPresetMeta {
  id: DioramaLightingPresetId;
  label: string;
  shortLabel: string;
  description: string;
  phase01: number;
  keyColorHex: number;
  rimColorHex: number;
  ambientColorHex: number;
  envSkyColorHex: number;
  envGroundColorHex: number;
  envIntensity: number;
  lampColorHex: number;
  nightWarmth: number;
  defaults: Omit<
    UnifiedLightingShaderConfig,
    'presetId' | 'shaderMode' | 'toonBands' | 'roughnessScale' | 'rimScale' | 'showInkLines' | 'shadowsEnabled'
  >;
}

export const SHADER_MODE_OPTIONS: ReadonlyArray<{
  id: DioramaShaderMode;
  label: string;
  shortLabel: string;
  summary: string;
}> = [
  {
    id: 'ligne_claire',
    label: 'Ligne Claire Vector',
    shortLabel: 'Ligne Claire',
    summary: 'Zero micro-noise flat vector fills, clamped matte roughness, sky-cyan glazing & 3-tier ink ribbons.',
  },
  {
    id: 'storybook_toon',
    label: 'Storybook Toon',
    shortLabel: 'Toon',
    summary: 'Stepped cel bands with espresso ink lines & warm painterly textures.',
  },
  {
    id: 'studio_pbr',
    label: 'Studio PBR',
    shortLabel: 'PBR',
    summary: 'Physically-based metallic brass/copper sheen & matte plaster roughness.',
  },
  {
    id: 'gouache_phong',
    label: 'Gouache Soft',
    shortLabel: 'Gouache',
    summary: 'Smooth painterly Blinn-Phong shading with warm studio highlights.',
  },
  {
    id: 'clay_matte',
    label: 'Clay Audit',
    shortLabel: 'Clay',
    summary: 'Neutral matte sculpture pass for auditing silhouette, bevels & normals.',
  },
] as const;

export const LIGHTING_RIG_PRESETS: Record<DioramaLightingPresetId, LightingRigPresetMeta> = {
  morning_cafe: {
    id: 'morning_cafe',
    label: 'Morning Café',
    shortLabel: 'Morning',
    description: 'Crisp rose-amber sunrise raking across warm timber and plaster.',
    phase01: 0.12,
    keyColorHex: 0xffd7b0,
    rimColorHex: 0x8ec3da,
    ambientColorHex: 0xaab9c8,
    envSkyColorHex: 0xc2d5e6,
    envGroundColorHex: 0x3b342d,
    envIntensity: 0.62,
    lampColorHex: 0xffc676,
    nightWarmth: 0.25,
    defaults: {
      toneMapping: 'aces',
      exposure: 0.94,
      keyAzimuthDeg: 32,
      keyElevationDeg: 40,
      keyIntensity: 1.75,
      ambientIntensity: 0.64,
      rimIntensity: 0.42,
      warmLampIntensity: 1.8,
    },
  },
  midday_sun: {
    id: 'midday_sun',
    label: 'Midday Sun',
    shortLabel: 'Midday',
    description: 'Clean high-angle daylight with balanced cool sky shadow fill.',
    phase01: 0.4,
    keyColorHex: 0xfff3de,
    rimColorHex: 0x99d0ce,
    ambientColorHex: 0xb2c3cc,
    envSkyColorHex: 0xd4e4e8,
    envGroundColorHex: 0x453e36,
    envIntensity: 0.72,
    lampColorHex: 0xffd596,
    nightWarmth: 0.0,
    defaults: {
      toneMapping: 'aces',
      exposure: 0.92,
      keyAzimuthDeg: 46,
      keyElevationDeg: 62,
      keyIntensity: 2.05,
      ambientIntensity: 0.72,
      rimIntensity: 0.4,
      warmLampIntensity: 0.0,
    },
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour',
    shortLabel: 'Golden',
    description: 'Warm honey-amber late sun against deep slate-teal shadow planes.',
    phase01: 0.68,
    keyColorHex: 0xffc67d,
    rimColorHex: 0x7cb8c2,
    ambientColorHex: 0x9eb0be,
    envSkyColorHex: 0xcab9a6,
    envGroundColorHex: 0x352e29,
    envIntensity: 0.64,
    lampColorHex: 0xffb85c,
    nightWarmth: 0.55,
    defaults: {
      toneMapping: 'aces',
      exposure: 0.94,
      keyAzimuthDeg: 28,
      keyElevationDeg: 44,
      keyIntensity: 1.9,
      ambientIntensity: 0.62,
      rimIntensity: 0.48,
      warmLampIntensity: 3.4,
    },
  },
  twilight_candle: {
    id: 'twilight_candle',
    label: 'Twilight Hearth',
    shortLabel: 'Twilight',
    description: 'Moonlit indigo exterior contrasted with glowing brass sconces & hearth lamps.',
    phase01: 0.95,
    keyColorHex: 0x8ea9dc,
    rimColorHex: 0xf4a85a,
    ambientColorHex: 0x627392,
    envSkyColorHex: 0x445773,
    envGroundColorHex: 0x201c1a,
    envIntensity: 0.44,
    lampColorHex: 0xffa842,
    nightWarmth: 1.0,
    defaults: {
      toneMapping: 'aces',
      exposure: 0.96,
      keyAzimuthDeg: -36,
      keyElevationDeg: 52,
      keyIntensity: 0.85,
      ambientIntensity: 0.46,
      rimIntensity: 0.62,
      warmLampIntensity: 7.5,
    },
  },
  studio_neutral: {
    id: 'studio_neutral',
    label: 'Studio Neutral',
    shortLabel: 'Studio',
    description: 'Color-accurate neutral 3-point look-dev rig for material calibration.',
    phase01: 0.48,
    keyColorHex: 0xfffaf2,
    rimColorHex: 0xb6c8d8,
    ambientColorHex: 0xb8bec4,
    envSkyColorHex: 0xd8dfe6,
    envGroundColorHex: 0x3e3e40,
    envIntensity: 0.68,
    lampColorHex: 0xffe4be,
    nightWarmth: 0.1,
    defaults: {
      toneMapping: 'aces',
      exposure: 0.95,
      keyAzimuthDeg: 38,
      keyElevationDeg: 50,
      keyIntensity: 1.95,
      ambientIntensity: 0.66,
      rimIntensity: 0.52,
      warmLampIntensity: 0.6,
    },
  },
};

export const LIGHTING_RIG_PRESET_LIST: readonly LightingRigPresetMeta[] = [
  LIGHTING_RIG_PRESETS.morning_cafe,
  LIGHTING_RIG_PRESETS.midday_sun,
  LIGHTING_RIG_PRESETS.golden_hour,
  LIGHTING_RIG_PRESETS.twilight_candle,
  LIGHTING_RIG_PRESETS.studio_neutral,
] as const;

export function createDefaultLightingShaderConfig(
  presetId: DioramaLightingPresetId = 'golden_hour',
  shaderMode: DioramaShaderMode = 'ligne_claire'
): UnifiedLightingShaderConfig {
  const preset = LIGHTING_RIG_PRESETS[presetId] ?? LIGHTING_RIG_PRESETS.golden_hour;
  return {
    presetId: preset.id,
    shaderMode,
    ...preset.defaults,
    toonBands: 3,
    roughnessScale: 1.0,
    rimScale: 1.0,
    showInkLines: true,
    shadowsEnabled: true,
  };
}

export function applyLightingPreset(
  current: UnifiedLightingShaderConfig,
  presetId: DioramaLightingPresetId
): UnifiedLightingShaderConfig {
  const preset = LIGHTING_RIG_PRESETS[presetId] ?? LIGHTING_RIG_PRESETS.golden_hour;
  return {
    ...current,
    presetId: preset.id,
    ...preset.defaults,
  };
}

export interface EvaluatedLightingRig {
  presetId: DioramaLightingPresetId;
  presetLabel: string;
  phase01: number;
  shaderMode: DioramaShaderMode;
  toneMapping: DioramaToneMappingMode;
  exposure: number;
  keyColorHex: number;
  keyIntensity: number;
  keyPosition: { x: number; y: number; z: number };
  rimColorHex: number;
  rimIntensity: number;
  rimPosition: { x: number; y: number; z: number };
  ambientColorHex: number;
  ambientIntensity: number;
  envSkyColorHex: number;
  envGroundColorHex: number;
  envIntensity: number;
  lampColorHex: number;
  warmLampIntensity: number;
  nightWarmth: number;
  showInkLines: boolean;
  shadowsEnabled: boolean;
}

/**
 * Evaluates a `UnifiedLightingShaderConfig` into concrete 3D vector positions and
 * calibrated `@pixi/3d` light parameters shared by Rooms and Props stages.
 */
export function evaluateUnifiedLightingRig(
  config: UnifiedLightingShaderConfig
): EvaluatedLightingRig {
  const preset = LIGHTING_RIG_PRESETS[config.presetId] ?? LIGHTING_RIG_PRESETS.golden_hour;
  const azRad = (config.keyAzimuthDeg * Math.PI) / 180;
  const elRad = (Math.max(12, Math.min(84, config.keyElevationDeg)) * Math.PI) / 180;
  const dist = 14;
  const horiz = Math.cos(elRad) * dist;

  const keyPosition = {
    x: Number((Math.sin(azRad) * horiz).toFixed(2)),
    y: Number((Math.sin(elRad) * dist).toFixed(2)),
    z: Number((Math.cos(azRad) * horiz).toFixed(2)),
  };

  // Rim light orbits opposite side to gently carve silhouettes without flattening shadow planes
  const rimAz = azRad + Math.PI * 0.78;
  const rimPosition = {
    x: Number((Math.sin(rimAz) * 11).toFixed(2)),
    y: 7.2,
    z: Number((Math.cos(rimAz) * 11).toFixed(2)),
  };

  // Calibrate key & ambient fill across all 5 shader modes:
  // - ligne_claire: bright, even luminous ambient + soft directional relief & warm sconce pools
  const isLigneClaire = config.shaderMode === 'ligne_claire';
  const modeGain =
    config.shaderMode === 'studio_pbr'
      ? 1.12
      : isLigneClaire
        ? 0.96
        : config.shaderMode === 'gouache_phong'
          ? 0.96
          : config.shaderMode === 'clay_matte'
            ? 1.05
            : 0.9;
  const ambientGain = isLigneClaire
    ? 1.24
    : config.shaderMode === 'storybook_toon'
      ? 0.92
      : 1.0;
  const envGain = isLigneClaire ? 1.18 : 1.0;

  return {
    presetId: preset.id,
    presetLabel: preset.label,
    phase01: preset.phase01,
    shaderMode: config.shaderMode,
    toneMapping: config.toneMapping,
    exposure: Number(Math.max(0.45, Math.min(1.65, config.exposure)).toFixed(3)),
    keyColorHex: preset.keyColorHex,
    keyIntensity: Number((config.keyIntensity * modeGain).toFixed(3)),
    keyPosition,
    rimColorHex: preset.rimColorHex,
    rimIntensity: Number((config.rimIntensity * modeGain).toFixed(3)),
    rimPosition,
    ambientColorHex: preset.ambientColorHex,
    ambientIntensity: Number((config.ambientIntensity * ambientGain).toFixed(3)),
    envSkyColorHex: preset.envSkyColorHex,
    envGroundColorHex: preset.envGroundColorHex,
    envIntensity: Number((preset.envIntensity * (0.65 + config.ambientIntensity * 0.45) * envGain).toFixed(3)),
    lampColorHex: preset.lampColorHex,
    warmLampIntensity: Number(
      Math.max(isLigneClaire ? 1.2 : 0, config.warmLampIntensity).toFixed(2)
    ),
    nightWarmth: preset.nightWarmth,
    showInkLines: config.showInkLines,
    shadowsEnabled: config.shadowsEnabled,
  };
}
