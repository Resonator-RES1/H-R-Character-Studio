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
import {
  applyStudioLightingPreset,
  createDefaultStudioLightingConfig,
  STUDIO_LIGHTING_PRESET_LIST,
  STUDIO_LIGHTING_PRESETS,
  STUDIO_SHADER_MODE_OPTIONS,
  type StudioLightingPresetId,
  type StudioLightingPresetMeta,
  type StudioLightingShaderConfig,
  type StudioToneMappingMode,
} from '../../shell/studioLighting';

export type DioramaToneMappingMode = StudioToneMappingMode;

export type DioramaLightingPresetId = StudioLightingPresetId;

export type UnifiedLightingShaderConfig = StudioLightingShaderConfig;

export type LightingRigPresetMeta = StudioLightingPresetMeta;

export const SHADER_MODE_OPTIONS: ReadonlyArray<{
  id: DioramaShaderMode;
  label: string;
  shortLabel: string;
  summary: string;
}> = STUDIO_SHADER_MODE_OPTIONS;

export const LIGHTING_RIG_PRESETS: Record<DioramaLightingPresetId, LightingRigPresetMeta> =
  STUDIO_LIGHTING_PRESETS;

export const LIGHTING_RIG_PRESET_LIST: readonly LightingRigPresetMeta[] =
  STUDIO_LIGHTING_PRESET_LIST;

export function createDefaultLightingShaderConfig(
  presetId: DioramaLightingPresetId = 'golden_hour',
  shaderMode: DioramaShaderMode = 'ligne_claire'
): UnifiedLightingShaderConfig {
  return createDefaultStudioLightingConfig(presetId, shaderMode);
}

export function applyLightingPreset(
  current: UnifiedLightingShaderConfig,
  presetId: DioramaLightingPresetId
): UnifiedLightingShaderConfig {
  return applyStudioLightingPreset(current, presetId);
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
