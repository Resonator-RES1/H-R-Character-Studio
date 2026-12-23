/**
 * Hearth & Roast — Browser Vite `?raw` Packager for Diorama Export Center
 *
 * Collects the isolated `src/diorama-core/**\/*.ts` source tree verbatim via Vite's
 * compile-time glob raw import and delegates ZIP encoding & browser downloads to
 * `src/shell/zipStore.ts` and `src/shell/download.ts`.
 */

import { triggerBinaryDownload, triggerFileDownload } from '../../shell/download';
import {
  assembleDioramaSystemUpdateEntries,
  assemblePropRuntimeBundleEntries,
  assembleRoomRuntimeBundleEntries,
  buildDioramaIntegrationPrompt,
  buildDioramaSystemUpdateManifest,
  buildDioramaSystemUpdatePrompt,
  buildStoreZip,
  filterModulesForDomain,
  inferDioramaModuleRole,
  slugifyAssetFilename,
  type DioramaExportDomain,
  type DioramaSourceModuleEntry,
  type DioramaSystemUpdateManifest,
  type PropExportSnapshot,
  type RoomExportSnapshot,
} from './dioramaExportCore';

const RAW_DIORAMA_CORE_MODULES = import.meta.glob<string>(
  '../../diorama-core/**/*.ts',
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
);

let cachedCoreSources: DioramaSourceModuleEntry[] | null = null;

function getBundledDioramaCoreSources(): readonly DioramaSourceModuleEntry[] {
  if (cachedCoreSources) return cachedCoreSources;

  const entries: DioramaSourceModuleEntry[] = [];
  for (const [rawPath, content] of Object.entries(RAW_DIORAMA_CORE_MODULES)) {
    if (rawPath.endsWith('.test.ts') || rawPath.endsWith('.d.ts')) continue;
    const prefix = '../../diorama-core/';
    const relativePath = rawPath.startsWith(prefix)
      ? rawPath.slice(prefix.length)
      : rawPath;
    entries.push({
      relativePath,
      role: inferDioramaModuleRole(relativePath),
      content,
    });
  }
  entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  cachedCoreSources = entries;
  return entries;
}

export function getDioramaSystemUpdateManifest(
  domain: DioramaExportDomain
): DioramaSystemUpdateManifest {
  const sources = filterModulesForDomain(domain, getBundledDioramaCoreSources());
  return buildDioramaSystemUpdateManifest(domain, sources);
}

export function downloadRoomStarterKitZip(snapshot: RoomExportSnapshot): string {
  const sources = getBundledDioramaCoreSources();
  const entries = assembleRoomRuntimeBundleEntries(snapshot, sources);
  const zipBytes = buildStoreZip(entries);
  const slug = slugifyAssetFilename(snapshot.config.presetId);
  const filename = `hearth-roast-room-${slug}-kit.zip`;
  triggerBinaryDownload(filename, zipBytes, 'application/zip');
  return filename;
}

export function downloadPropStarterKitZip(
  snapshot: PropExportSnapshot,
  objContent?: string | null
): string {
  const sources = getBundledDioramaCoreSources();
  const entries = assemblePropRuntimeBundleEntries(snapshot, sources, objContent);
  const zipBytes = buildStoreZip(entries);
  const slug = slugifyAssetFilename(snapshot.item.id);
  const filename = `hearth-roast-prop-${slug}-kit.zip`;
  triggerBinaryDownload(filename, zipBytes, 'application/zip');
  return filename;
}

export function downloadDioramaSystemUpdateZip(domain: DioramaExportDomain): string {
  const sources = filterModulesForDomain(domain, getBundledDioramaCoreSources());
  const entries = assembleDioramaSystemUpdateEntries(domain, sources);
  const zipBytes = buildStoreZip(entries);
  const filename =
    domain === 'rooms'
      ? 'hearth-roast-rooms-system-update.zip'
      : 'hearth-roast-props-system-update.zip';
  triggerBinaryDownload(filename, zipBytes, 'application/zip');
  return filename;
}

export function downloadDataUrlPng(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export {
  buildDioramaIntegrationPrompt,
  buildDioramaSystemUpdatePrompt,
  triggerFileDownload,
};
