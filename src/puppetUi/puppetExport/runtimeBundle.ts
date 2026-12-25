/**
 * Hearth & Roast — Browser Runtime Folder Packager (Character Engine)
 *
 * Imports every runtime TypeScript source file via Vite ?raw so exported runtime
 * bundles, full system updates, selective delta ZIPs, and single-file exports
 * stay 100% in sync with the 16-Layer Ligne Claire Puppet Engine.
 */

import animationSystemRaw from '../../puppetEngine/animationSystem.ts?raw';
import capsuleEngineRaw from '../../puppetEngine/capsuleEngine.ts?raw';
import capsuleRendererRaw from '../../puppetEngine/capsuleRenderer.ts?raw';
import capsuleSvgExportRaw from '../../puppetEngine/capsuleSvgExport.ts?raw';
import constantsRaw from '../../puppetEngine/constants.ts?raw';
import curatedBottomRendererRaw from '../../puppetEngine/curatedBottomRenderer.ts?raw';
import curatedWardrobeRendererRaw from '../../puppetEngine/curatedWardrobeRenderer.ts?raw';
import dioramaMathRaw from '../../puppetEngine/dioramaMath.ts?raw';
import expressionEngineRaw from '../../puppetEngine/expressionEngine.ts?raw';
import expressionRendererRaw from '../../puppetEngine/expressionRenderer.ts?raw';
import outfitSeamsRaw from '../../puppetEngine/outfitSeams.ts?raw';
import typesRaw from '../../puppetEngine/types.ts?raw';
import wardrobeCatalogRaw from '../../puppetEngine/wardrobeCatalog.ts?raw';
import wardrobeRandomizerRaw from '../../puppetEngine/wardrobeRandomizer.ts?raw';
import {
  buildDeltaSystemUpdateZip,
  getFileBasename,
  recordExportedFilesInBaseline,
  saveFullExportBaseline,
  triggerBinaryDownload,
  triggerFileDownload,
  type ExportModuleRecord,
} from '../../shell';
import {
  assemblePuppetSystemUpdateEntries,
  assembleRuntimeBundleEntries,
  buildMainGameIntegrationPrompt,
  buildPuppetExportModuleRecords,
  buildPuppetSystemUpdateManifest,
  buildPuppetSystemUpdatePrompt,
  buildStoreZip,
  ENGINE_VERSION,
  PUPPET_RECENT_REVISION_HINTS,
  type RuntimeBundleBuildInputs,
  type SystemUpdateSourceFiles,
} from './runtimeZipCore';

export {
  buildMainGameIntegrationPrompt,
  buildPuppetSystemUpdatePrompt,
  ENGINE_VERSION,
  PUPPET_RECENT_REVISION_HINTS,
  triggerBinaryDownload,
};

const LIVE_SOURCES: SystemUpdateSourceFiles = {
  typesTs: typesRaw,
  constantsTs: constantsRaw,
  outfitSeamsTs: outfitSeamsRaw,
  expressionEngineTs: expressionEngineRaw,
  expressionRendererTs: expressionRendererRaw,
  capsuleEngineTs: capsuleEngineRaw,
  curatedBottomRendererTs: curatedBottomRendererRaw,
  curatedWardrobeRendererTs: curatedWardrobeRendererRaw,
  capsuleRendererTs: capsuleRendererRaw,
  capsuleSvgExportTs: capsuleSvgExportRaw,
  wardrobeCatalogTs: wardrobeCatalogRaw,
  wardrobeRandomizerTs: wardrobeRandomizerRaw,
  animationSystemTs: animationSystemRaw,
  dioramaMathTs: dioramaMathRaw,
};

export function getPuppetExportModuleRecords(): ExportModuleRecord[] {
  return buildPuppetExportModuleRecords(LIVE_SOURCES);
}

export function buildMainGameRuntimeZip(inputs: RuntimeBundleBuildInputs): Uint8Array {
  const entries = assembleRuntimeBundleEntries(inputs, LIVE_SOURCES);
  saveFullExportBaseline('character', getPuppetExportModuleRecords(), ENGINE_VERSION);
  return buildStoreZip(entries);
}

export function getPuppetSystemUpdateManifest() {
  return buildPuppetSystemUpdateManifest(LIVE_SOURCES);
}

export function buildPuppetSystemUpdateZip(): Uint8Array {
  const entries = assemblePuppetSystemUpdateEntries(LIVE_SOURCES);
  saveFullExportBaseline('character', getPuppetExportModuleRecords(), ENGINE_VERSION);
  return buildStoreZip(entries);
}

export function downloadPuppetSingleModuleFile(file: string): string | null {
  const allModules = getPuppetExportModuleRecords();
  const target = allModules.find((m) => m.file === file);
  if (!target) return null;

  const basename = getFileBasename(target.file);
  triggerFileDownload(basename, target.content, 'text/typescript;charset=utf-8');
  recordExportedFilesInBaseline(
    'character',
    allModules,
    [target.file],
    ENGINE_VERSION,
    PUPPET_RECENT_REVISION_HINTS
  );
  return basename;
}

export function downloadPuppetDeltaUpdateZip(selectedFiles: string[]): {
  exportedCount: number;
  filename: string;
} | null {
  const allModules = getPuppetExportModuleRecords();
  const wanted = new Set(selectedFiles);
  const selected = allModules.filter((m) => wanted.has(m.file));
  if (selected.length === 0) return null;

  if (selected.length === 1) {
    const basename = downloadPuppetSingleModuleFile(selected[0].file);
    return basename ? { exportedCount: 1, filename: basename } : null;
  }

  const zipBytes = buildDeltaSystemUpdateZip({
    domainLabel: 'Puppet Engine',
    engineVersion: ENGINE_VERSION,
    rootFolder: 'puppet-delta-update',
    targetRepoDir: 'src/puppets/style4-capsule-runtime',
    selectedModules: selected,
    allModulesForManifest: allModules,
  });

  const filename = `puppet-delta-update-${selected.length}files.zip`;
  triggerBinaryDownload(filename, zipBytes, 'application/zip');
  recordExportedFilesInBaseline(
    'character',
    allModules,
    selected.map((m) => m.file),
    ENGINE_VERSION,
    PUPPET_RECENT_REVISION_HINTS
  );
  return { exportedCount: selected.length, filename };
}
