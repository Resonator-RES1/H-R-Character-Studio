/**
 * Hearth & Roast — Shared Export Change-Detection & Selective Delta Engine
 *
 * Pure, domain-agnostic module in src/shell/ used by Character (PUPPET),
 * Buildings (ROOMS), and Assets (PROPS) export pipelines to:
 *  1. Detect updated/added files automatically via deterministic IEEE 802.3 CRC-32 diffs
 *     against (a) an uploaded host SYSTEM_UPDATE.json, (b) the browser's last-exported
 *     CRC-32 ledger, or (c) seeded recent studio revision metadata on cold start.
 *  2. Package single-file exports or minimal delta update ZIPs containing only the
 *     changed/selected modules.
 */

import { buildStoreZip, computeCrc32, type ZipEntryInput } from './zipStore';

export type ExportDomainKey = 'character' | 'rooms' | 'props';

export type ModuleChangeStatus = 'added' | 'modified' | 'unchanged';

export type DeltaDetectionSource = 'host_manifest' | 'export_ledger' | 'recent_revision';

export interface ExportModuleRecord {
  file: string;
  role: string;
  bytes: number;
  crc32: string;
  content: string;
}

export interface RecentRevisionHint {
  status: 'added' | 'modified';
  reason: string;
}

export interface ModuleDeltaEntry extends ExportModuleRecord {
  status: ModuleChangeStatus;
  previousCrc32?: string;
  changeReason?: string;
}

export interface ExportDeltaReport {
  domain: ExportDomainKey;
  detectionSource: DeltaDetectionSource;
  baselineLabel: string;
  baselineTimestamp?: string;
  totalModules: number;
  updatedCount: number;
  addedCount: number;
  modifiedCount: number;
  entries: ModuleDeltaEntry[];
}

export interface StoredExportBaseline {
  schemaVersion: 1;
  domain: ExportDomainKey;
  engineVersion: string;
  exportedAt: string;
  moduleCrcs: Record<string, string>;
}

export interface ParsedHostManifest {
  engineVersion: string;
  fileCount: number;
  crcMap: Record<string, string>;
}

const STORAGE_KEY_PREFIX = 'hearth_roast_export_ledger_v1:';
const PENDING_SENTINEL_ADDED = '__PENDING_ADDED__';
const PENDING_SENTINEL_MODIFIED = '__PENDING_MODIFIED__';

export function computeContentCrc32Hex(content: string): { bytes: number; crc32: string } {
  const encoded = new TextEncoder().encode(content);
  return {
    bytes: encoded.byteLength,
    crc32: computeCrc32(encoded).toString(16).toUpperCase().padStart(8, '0'),
  };
}

export function getFileBasename(relativePath: string): string {
  const parts = relativePath.split('/');
  return parts[parts.length - 1] || relativePath;
}

export function parseHostSystemUpdateManifest(jsonText: string): ParsedHostManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON — select a valid SYSTEM_UPDATE.json from your main game repo.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Manifest must be a JSON object containing a modules array.');
  }

  const record = parsed as Record<string, unknown>;
  const modulesRaw = record.modules;
  if (!Array.isArray(modulesRaw)) {
    throw new Error('Manifest is missing a valid "modules" array.');
  }

  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const crcMap: Record<string, string> = Object.create(null);
  for (const item of modulesRaw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    if (
      typeof entry.file === 'string' &&
      !FORBIDDEN_KEYS.has(entry.file) &&
      typeof entry.crc32 === 'string'
    ) {
      crcMap[entry.file] = entry.crc32.trim().toUpperCase();
    }
  }

  const fileCount = Object.keys(crcMap).length;
  if (fileCount === 0) {
    throw new Error('Manifest contained no module file/crc32 entries.');
  }

  return {
    engineVersion:
      typeof record.engineVersion === 'string' ? record.engineVersion : 'unknown-version',
    fileCount,
    crcMap,
  };
}

export function computeExportDelta(
  domain: ExportDomainKey,
  modules: readonly ExportModuleRecord[],
  options: {
    hostManifest?: ParsedHostManifest | null;
    storedBaseline?: StoredExportBaseline | null;
    recentRevisionHints?: Readonly<Record<string, RecentRevisionHint>>;
  } = {}
): ExportDeltaReport {
  const { hostManifest, storedBaseline, recentRevisionHints = {} } = options;

  let detectionSource: DeltaDetectionSource;
  let baselineLabel: string;
  let baselineTimestamp: string | undefined;

  const entries: ModuleDeltaEntry[] = [];

  if (hostManifest) {
    detectionSource = 'host_manifest';
    baselineLabel = `Diff vs host SYSTEM_UPDATE.json (${hostManifest.engineVersion})`;
    for (const mod of modules) {
      const hostCrc = Object.prototype.hasOwnProperty.call(hostManifest.crcMap, mod.file)
        ? hostManifest.crcMap[mod.file]
        : undefined;
      if (!hostCrc) {
        entries.push({
          ...mod,
          status: 'added',
          changeReason: recentRevisionHints[mod.file]?.reason ?? 'Not present in host manifest',
        });
      } else if (hostCrc !== mod.crc32) {
        entries.push({
          ...mod,
          status: 'modified',
          previousCrc32: hostCrc,
          changeReason:
            recentRevisionHints[mod.file]?.reason ?? `CRC changed (${hostCrc} → ${mod.crc32})`,
        });
      } else {
        entries.push({ ...mod, status: 'unchanged', previousCrc32: hostCrc });
      }
    }
  } else if (storedBaseline) {
    detectionSource = 'export_ledger';
    baselineTimestamp = storedBaseline.exportedAt;
    baselineLabel = `Tracked against last export (${storedBaseline.engineVersion})`;
    for (const mod of modules) {
      const prevCrc = Object.prototype.hasOwnProperty.call(storedBaseline.moduleCrcs, mod.file)
        ? storedBaseline.moduleCrcs[mod.file]
        : undefined;
      const hint = recentRevisionHints[mod.file];
      if (!prevCrc || prevCrc === PENDING_SENTINEL_ADDED) {
        entries.push({
          ...mod,
          status: 'added',
          changeReason: hint?.reason ?? 'New file added since last export',
        });
      } else if (prevCrc === PENDING_SENTINEL_MODIFIED) {
        entries.push({
          ...mod,
          status: 'modified',
          changeReason: hint?.reason ?? 'Modified in recent studio revision',
        });
      } else if (prevCrc !== mod.crc32) {
        entries.push({
          ...mod,
          status: 'modified',
          previousCrc32: prevCrc,
          changeReason: hint?.reason ?? `Modified since last export (${prevCrc} → ${mod.crc32})`,
        });
      } else {
        entries.push({ ...mod, status: 'unchanged', previousCrc32: prevCrc });
      }
    }
  } else {
    detectionSource = 'recent_revision';
    baselineLabel = 'Auto-detected from recent studio edits';
    for (const mod of modules) {
      const hint = recentRevisionHints[mod.file];
      if (hint) {
        entries.push({
          ...mod,
          status: hint.status,
          changeReason: hint.reason,
        });
      } else {
        entries.push({ ...mod, status: 'unchanged' });
      }
    }
  }

  let addedCount = 0;
  let modifiedCount = 0;
  for (const e of entries) {
    if (e.status === 'added') addedCount += 1;
    else if (e.status === 'modified') modifiedCount += 1;
  }

  // Sort updated/added files first for immediate scanning, keeping alphabetical tie-break
  entries.sort((a, b) => {
    const rank = (s: ModuleChangeStatus) => (s === 'added' ? 0 : s === 'modified' ? 1 : 2);
    const diff = rank(a.status) - rank(b.status);
    return diff !== 0 ? diff : a.file.localeCompare(b.file);
  });

  return {
    domain,
    detectionSource,
    baselineLabel,
    baselineTimestamp,
    totalModules: entries.length,
    updatedCount: addedCount + modifiedCount,
    addedCount,
    modifiedCount,
    entries,
  };
}

export function loadExportBaseline(domain: ExportDomainKey): StoredExportBaseline | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${domain}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredExportBaseline;
    if (
      parsed &&
      parsed.schemaVersion === 1 &&
      parsed.domain === domain &&
      parsed.moduleCrcs &&
      typeof parsed.moduleCrcs === 'object'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveFullExportBaseline(
  domain: ExportDomainKey,
  modules: readonly ExportModuleRecord[],
  engineVersion: string
): StoredExportBaseline {
  const moduleCrcs: Record<string, string> = {};
  for (const mod of modules) {
    moduleCrcs[mod.file] = mod.crc32;
  }
  const baseline: StoredExportBaseline = {
    schemaVersion: 1,
    domain,
    engineVersion,
    exportedAt: new Date().toISOString(),
    moduleCrcs,
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${domain}`, JSON.stringify(baseline));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }
  return baseline;
}

/**
 * Records a partial/single-file export into the local CRC-32 ledger so exported
 * files immediately become SYNCED while still-unexported updated files stay flagged.
 */
export function recordExportedFilesInBaseline(
  domain: ExportDomainKey,
  allModules: readonly ExportModuleRecord[],
  exportedFiles: readonly string[],
  engineVersion: string,
  recentRevisionHints: Readonly<Record<string, RecentRevisionHint>> = {}
): StoredExportBaseline {
  const existing = loadExportBaseline(domain);
  const exportedSet = new Set(exportedFiles);
  const nextCrcs: Record<string, string> = {};

  if (existing) {
    for (const [file, crc] of Object.entries(existing.moduleCrcs)) {
      nextCrcs[file] = crc;
    }
    for (const mod of allModules) {
      if (exportedSet.has(mod.file)) {
        nextCrcs[mod.file] = mod.crc32;
      }
    }
  } else {
    // Cold-start partial export: preserve unexported recent-revision items as pending
    for (const mod of allModules) {
      if (exportedSet.has(mod.file)) {
        nextCrcs[mod.file] = mod.crc32;
      } else {
        const hint = recentRevisionHints[mod.file];
        if (hint) {
          nextCrcs[mod.file] =
            hint.status === 'added' ? PENDING_SENTINEL_ADDED : PENDING_SENTINEL_MODIFIED;
        } else {
          nextCrcs[mod.file] = mod.crc32;
        }
      }
    }
  }

  const baseline: StoredExportBaseline = {
    schemaVersion: 1,
    domain,
    engineVersion,
    exportedAt: new Date().toISOString(),
    moduleCrcs: nextCrcs,
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${domain}`, JSON.stringify(baseline));
    } catch {
      // Ignore storage quota errors
    }
  }
  return baseline;
}

export function clearExportBaseline(domain: ExportDomainKey): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(`${STORAGE_KEY_PREFIX}${domain}`);
  } catch {
    // Ignore storage errors
  }
}

export interface DeltaZipBuildParams {
  domainLabel: string;
  engineVersion: string;
  rootFolder: string;
  targetRepoDir: string;
  subFolderPrefix?: string;
  selectedModules: readonly ExportModuleRecord[];
  /** Full current module catalog so SYSTEM_UPDATE.json always reflects full CRC baseline */
  allModulesForManifest?: readonly ExportModuleRecord[];
}

export function buildDeltaUpdateGuideMarkdown(params: DeltaZipBuildParams): string {
  const {
    domainLabel,
    engineVersion,
    rootFolder,
    targetRepoDir,
    subFolderPrefix = '',
    selectedModules,
  } = params;

  const fileLines = selectedModules
    .map(
      (m) =>
        `- \`${subFolderPrefix}${m.file}\` → \`${targetRepoDir}/${m.file}\` _(CRC-32: \`${m.crc32}\`, ${(
          m.bytes / 1024
        ).toFixed(1)} KB)_`
    )
    .join('\n');

  return `# Hearth & Roast — ${domainLabel} Selective Delta Update (${engineVersion})

This delta package contains **only the ${selectedModules.length} updated file${
    selectedModules.length === 1 ? '' : 's'
  }** selected for sync. Host presets, saves, and untouched files remain unchanged.

## Target Directory
\`${targetRepoDir}/\`

## Updated Files (${selectedModules.length})
${fileLines}

## Apply Instructions
1. Copy the updated file${selectedModules.length === 1 ? '' : 's'} from \`${rootFolder}/${subFolderPrefix}\` into \`${targetRepoDir}/\`, preserving relative subfolders.
2. Replace your local \`SYSTEM_UPDATE.json\` with the included manifest so future Studio comparisons detect the new baseline cleanly.
3. Run \`npx tsc --noEmit\` to confirm zero type errors.
`;
}

export function assembleDeltaSystemUpdateEntries(params: DeltaZipBuildParams): ZipEntryInput[] {
  const {
    engineVersion,
    rootFolder,
    subFolderPrefix = '',
    selectedModules,
    allModulesForManifest,
  } = params;

  const sortedSelected = [...selectedModules].sort((a, b) => a.file.localeCompare(b.file));
  const manifestModules = (allModulesForManifest ?? sortedSelected)
    .slice()
    .sort((a, b) => a.file.localeCompare(b.file));

  const deltaTotalBytes = sortedSelected.reduce((acc, m) => acc + m.bytes, 0);

  const manifestPayload = {
    engineVersion,
    packageFolder: rootFolder,
    updateMode: 'selective-delta',
    preservesHostPresets: true,
    updatedFiles: sortedSelected.map((m) => m.file),
    deltaBytes: deltaTotalBytes,
    modules: manifestModules.map((m) => ({
      file: m.file,
      role: m.role,
      bytes: m.bytes,
      crc32: m.crc32,
    })),
  };

  const entries: ZipEntryInput[] = [
    {
      path: `${rootFolder}/SYSTEM_UPDATE.json`,
      content: JSON.stringify(manifestPayload, null, 2),
    },
    {
      path: `${rootFolder}/UPDATE_GUIDE.md`,
      content: buildDeltaUpdateGuideMarkdown(params),
    },
  ];

  for (const mod of sortedSelected) {
    entries.push({
      path: `${rootFolder}/${subFolderPrefix}${mod.file}`,
      content: mod.content,
    });
  }

  return entries;
}

export function buildDeltaSystemUpdateZip(params: DeltaZipBuildParams): Uint8Array {
  return buildStoreZip(assembleDeltaSystemUpdateEntries(params));
}
