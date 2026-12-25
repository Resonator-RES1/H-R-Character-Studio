import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assembleDeltaSystemUpdateEntries,
  buildDeltaSystemUpdateZip,
  computeContentCrc32Hex,
  computeExportDelta,
  parseHostSystemUpdateManifest,
  type ExportModuleRecord,
  type StoredExportBaseline,
} from './exportDelta';

function makeModule(file: string, content: string, role = 'Engine module'): ExportModuleRecord {
  const { bytes, crc32 } = computeContentCrc32Hex(content);
  return { file, role, bytes, crc32, content };
}

test('computeExportDelta detects added, modified, and unchanged files via stored ledger and host manifest', () => {
  const modA = makeModule('types.ts', 'export type A = 1;\n');
  const modB = makeModule('outfitSeams.ts', 'export const seam = 0.85;\n');
  const modC = makeModule('capsuleEngine.ts', 'export const v = 2;\n');

  // 1. Cold start uses recentRevisionHints
  const cold = computeExportDelta('character', [modA, modB, modC], {
    recentRevisionHints: {
      'outfitSeams.ts': { status: 'added', reason: 'New seam rig' },
      'capsuleEngine.ts': { status: 'modified', reason: 'Split L07a/L07b' },
    },
  });
  assert.equal(cold.detectionSource, 'recent_revision');
  assert.equal(cold.updatedCount, 2);
  assert.equal(cold.addedCount, 1);
  assert.equal(cold.modifiedCount, 1);
  assert.equal(cold.entries[0].file, 'outfitSeams.ts');
  assert.equal(cold.entries[0].status, 'added');
  assert.equal(cold.entries[1].file, 'capsuleEngine.ts');
  assert.equal(cold.entries[1].status, 'modified');
  assert.equal(cold.entries[2].file, 'types.ts');
  assert.equal(cold.entries[2].status, 'unchanged');

  // 2. Stored ledger diff detects only actual CRC drift
  const storedBaseline: StoredExportBaseline = {
    schemaVersion: 1,
    domain: 'character',
    engineVersion: 'style4-engine-2026.12.5',
    exportedAt: '2026-12-24T00:00:00.000Z',
    moduleCrcs: {
      'types.ts': modA.crc32,
      'capsuleEngine.ts': computeContentCrc32Hex('export const v = 1;\n').crc32,
    },
  };
  const ledgerDiff = computeExportDelta('character', [modA, modB, modC], { storedBaseline });
  assert.equal(ledgerDiff.detectionSource, 'export_ledger');
  assert.equal(ledgerDiff.addedCount, 1);
  assert.equal(ledgerDiff.modifiedCount, 1);
  assert.equal(ledgerDiff.updatedCount, 2);

  // 3. Host SYSTEM_UPDATE.json manifest overrides ledger cleanly
  const hostJson = JSON.stringify({
    engineVersion: 'style4-engine-2026.12.4',
    modules: [
      { file: 'types.ts', crc32: modA.crc32 },
      { file: 'outfitSeams.ts', crc32: modB.crc32 },
      { file: 'capsuleEngine.ts', crc32: 'DEADBEEF' },
    ],
  });
  const parsedHost = parseHostSystemUpdateManifest(hostJson);
  assert.equal(parsedHost.fileCount, 3);
  const hostDiff = computeExportDelta('character', [modA, modB, modC], {
    hostManifest: parsedHost,
    storedBaseline,
  });
  assert.equal(hostDiff.detectionSource, 'host_manifest');
  assert.equal(hostDiff.updatedCount, 1);
  assert.equal(hostDiff.entries[0].file, 'capsuleEngine.ts');
  assert.equal(hostDiff.entries[0].status, 'modified');
});

test('buildDeltaSystemUpdateZip packages only selected updated files plus full baseline SYSTEM_UPDATE.json', () => {
  const modA = makeModule('index.ts', 'export * from "./dioramaStyles";\n');
  const modB = makeModule('dioramaStyles/stylePresets.ts', 'export const DEFAULT = 1;\n');
  const modC = makeModule('dioramaSpatial/types.ts', 'export type Tile = number;\n');

  const entries = assembleDeltaSystemUpdateEntries({
    domainLabel: 'Buildings & Rooms',
    engineVersion: 'diorama-engine-2026.12.9',
    rootFolder: 'diorama-rooms-delta-update',
    targetRepoDir: 'src/diorama-core',
    subFolderPrefix: 'diorama-core/',
    selectedModules: [modB],
    allModulesForManifest: [modA, modB, modC],
  });

  const paths = entries.map((e) => e.path);
  assert.deepStrictEqual(paths, [
    'diorama-rooms-delta-update/SYSTEM_UPDATE.json',
    'diorama-rooms-delta-update/UPDATE_GUIDE.md',
    'diorama-rooms-delta-update/diorama-core/dioramaStyles/stylePresets.ts',
  ]);

  const manifestJson = JSON.parse(String(entries[0].content));
  assert.equal(manifestJson.updateMode, 'selective-delta');
  assert.deepStrictEqual(manifestJson.updatedFiles, ['dioramaStyles/stylePresets.ts']);
  assert.equal(manifestJson.modules.length, 3);

  const zipBytes = buildDeltaSystemUpdateZip({
    domainLabel: 'Buildings & Rooms',
    engineVersion: 'diorama-engine-2026.12.9',
    rootFolder: 'diorama-rooms-delta-update',
    targetRepoDir: 'src/diorama-core',
    subFolderPrefix: 'diorama-core/',
    selectedModules: [modB],
    allModulesForManifest: [modA, modB, modC],
  });
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
});

test('parseHostSystemUpdateManifest and computeExportDelta ignore prototype keys', () => {
  const hostJson = JSON.stringify({
    engineVersion: 'test-1',
    modules: [
      { file: '__proto__', crc32: 'DEADBEEF' },
      { file: 'constructor', crc32: 'CAFEBABE' },
      { file: 'prototype', crc32: '12345678' },
      { file: 'safe.ts', crc32: 'AAAAAAAA' },
    ],
  });
  const parsed = parseHostSystemUpdateManifest(hostJson);
  assert.equal(parsed.fileCount, 1);
  assert.equal(Object.getPrototypeOf(parsed.crcMap), null);
  assert.equal(parsed.crcMap['safe.ts'], 'AAAAAAAA');

  const diff = computeExportDelta(
    'character',
    [makeModule('toString', 'export const x = 1;\n')],
    { hostManifest: parsed }
  );
  assert.equal(diff.entries[0].status, 'added');
});
