/**
 * Hearth & Roast — Browser Runtime Folder Packager
 *
 * Imports the exact live TypeScript source files via Vite ?raw so the exported
 * style4-capsule-runtime.zip always stays 100% in sync with this studio build.
 */

import animationSystemRaw from './animationSystem.ts?raw';
import bodyAdaptationRaw from './bodyAdaptation.ts?raw';
import bodyExpressionCatalogRaw from './bodyExpressionCatalog.ts?raw';
import capsuleEngineRaw from './capsuleEngine.ts?raw';
import capsuleRendererRaw from './capsuleRenderer.ts?raw';
import constantsRaw from './constants.ts?raw';
import expressionEngineRaw from './expressionEngine.ts?raw';
import expressionInferenceRaw from './expressionInference.ts?raw';
import expressionPresetsCatalogRaw from './expressionPresetsCatalog.ts?raw';
import expressionRendererRaw from './expressionRenderer.ts?raw';
import hairFlowRendererRaw from './hairFlowRenderer.ts?raw';
import hairLayerRendererRaw from './hairLayerRenderer.ts?raw';
import typesRaw from './types.ts?raw';
import wardrobeAllAgesRendererRaw from './wardrobeAllAgesRenderer.ts?raw';
import wardrobeAtelierRendererRaw from './wardrobeAtelierRenderer.ts?raw';
import wardrobeCatalogRaw from './wardrobeCatalog.ts?raw';
import wardrobeExtendedRendererRaw from './wardrobeExtendedRenderer.ts?raw';
import wardrobeMultiPartRendererRaw from './wardrobeMultiPartRenderer.ts?raw';
import {
  assemblePuppetSystemUpdateEntries,
  assembleRuntimeBundleEntries,
  buildMainGameIntegrationPrompt,
  buildPuppetSystemUpdateManifest,
  buildPuppetSystemUpdatePrompt,
  buildStoreZip,
  ENGINE_VERSION,
  type RuntimeBundleBuildInputs,
} from './runtimeZipCore';

export { buildMainGameIntegrationPrompt, buildPuppetSystemUpdatePrompt, ENGINE_VERSION };

const LIVE_SOURCES = {
  typesTs: typesRaw,
  constantsTs: constantsRaw,
  bodyAdaptationTs: bodyAdaptationRaw,
  bodyExpressionCatalogTs: bodyExpressionCatalogRaw,
  expressionPresetsCatalogTs: expressionPresetsCatalogRaw,
  expressionEngineTs: expressionEngineRaw,
  expressionInferenceTs: expressionInferenceRaw,
  expressionRendererTs: expressionRendererRaw,
  capsuleEngineTs: capsuleEngineRaw,
  capsuleRendererTs: capsuleRendererRaw,
  hairFlowRendererTs: hairFlowRendererRaw,
  hairLayerRendererTs: hairLayerRendererRaw,
  wardrobeExtendedRendererTs: wardrobeExtendedRendererRaw,
  wardrobeAtelierRendererTs: wardrobeAtelierRendererRaw,
  wardrobeMultiPartRendererTs: wardrobeMultiPartRendererRaw,
  wardrobeAllAgesRendererTs: wardrobeAllAgesRendererRaw,
};

export function buildMainGameRuntimeZip(inputs: RuntimeBundleBuildInputs): Uint8Array {
  const entries = assembleRuntimeBundleEntries(inputs, LIVE_SOURCES);
  return buildStoreZip(entries);
}

export function getPuppetSystemUpdateManifest() {
  return buildPuppetSystemUpdateManifest({
    ...LIVE_SOURCES,
    wardrobeCatalogTs: wardrobeCatalogRaw,
    animationSystemTs: animationSystemRaw,
  });
}

export function buildPuppetSystemUpdateZip(): Uint8Array {
  const entries = assemblePuppetSystemUpdateEntries({
    ...LIVE_SOURCES,
    wardrobeCatalogTs: wardrobeCatalogRaw,
    animationSystemTs: animationSystemRaw,
  });
  return buildStoreZip(entries);
}

export function triggerBinaryDownload(filename: string, bytes: Uint8Array, mimeType: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
