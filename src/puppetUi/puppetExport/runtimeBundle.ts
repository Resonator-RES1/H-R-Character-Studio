/**
 * Hearth & Roast — Browser Runtime Folder Packager
 *
 * Imports the exact live TypeScript source files via Vite ?raw so exported runtime
 * bundles stay 100% in sync with the 16-Layer Ligne Claire Puppet Engine.
 */

import animationSystemRaw from '../../puppetEngine/animationSystem.ts?raw';
import capsuleEngineRaw from '../../puppetEngine/capsuleEngine.ts?raw';
import capsuleRendererRaw from '../../puppetEngine/capsuleRenderer.ts?raw';
import constantsRaw from '../../puppetEngine/constants.ts?raw';
import curatedBottomRendererRaw from '../../puppetEngine/curatedBottomRenderer.ts?raw';
import curatedWardrobeRendererRaw from '../../puppetEngine/curatedWardrobeRenderer.ts?raw';
import expressionEngineRaw from '../../puppetEngine/expressionEngine.ts?raw';
import expressionRendererRaw from '../../puppetEngine/expressionRenderer.ts?raw';
import typesRaw from '../../puppetEngine/types.ts?raw';
import wardrobeCatalogRaw from '../../puppetEngine/wardrobeCatalog.ts?raw';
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
  expressionEngineTs: expressionEngineRaw,
  expressionRendererTs: expressionRendererRaw,
  capsuleEngineTs: capsuleEngineRaw,
  capsuleRendererTs: capsuleRendererRaw,
  curatedBottomRendererTs: curatedBottomRendererRaw,
  curatedWardrobeRendererTs: curatedWardrobeRendererRaw,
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
