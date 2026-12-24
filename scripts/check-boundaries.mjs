#!/usr/bin/env node
/**
 * Hearth & Roast Studio — Permanent Domain Boundary Guardrail Checker
 *
 * Scans all TypeScript/TSX modules under `src/` and enforces the strict Code
 * Domain Boundary Matrix defined in AGENTS.md:
 *   1. `src/diorama-core/**`: zero imports from `react`, `dioramaUi`, `puppetEngine`, `puppetUi`, `shell`.
 *      Headless sub-domains (`dioramaSim/`, `dioramaSpatial/`, `swatches/`) also forbid `pixi.js` / `@pixi/*`.
 *   2. `src/dioramaUi/dioramaLogic/**`: zero imports from `react`, `pixi.js`, `@pixi/*`, `pixi-filters`.
 *   3. `src/dioramaUi/**`: zero imports from `puppetEngine`, `puppetUi`.
 *   4. `src/puppetEngine/**`: pure headless TS — zero imports from `react`, `pixi.js`, `@pixi/*`, `diorama-core`, `dioramaUi`, `puppetUi`, `shell`.
 *   5. `src/puppetUi/**`: zero imports from `diorama-core`, `dioramaUi`.
 *   6. `src/shell/**`: zero imports from `puppetEngine`, `puppetUi`, `diorama-core`, `dioramaUi`.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, 'src');

/** Collect all .ts and .tsx files recursively with POSIX-normalized relative paths */
function collectSourceFiles(dir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, out);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push({
        fullPath: full,
        relPath: path.relative(ROOT_DIR, full).split(path.sep).join('/'),
      });
    }
  }
  return out;
}

/** Strip block and line comments so comment examples do not trigger false positives */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

/** Extract static import/export specifiers and dynamic import(...) specifiers with line numbers */
function extractImports(source) {
  const clean = stripComments(source);
  const results = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const regex of patterns) {
    let match;
    while ((match = regex.exec(clean)) !== null) {
      const specifier = match[1];
      const line = clean.slice(0, match.index).split('\n').length;
      results.push({ specifier, line });
    }
  }
  return results;
}

/** Resolve relative specifiers to POSIX paths under workspace root (e.g. `src/shell/types`) */
function resolveTarget(relFilePath, specifier) {
  const cleanSpec = specifier.split('?')[0];
  if (cleanSpec.startsWith('.')) {
    const dir = path.posix.dirname(relFilePath);
    return {
      isRelative: true,
      resolvedPath: path.posix.normalize(path.posix.join(dir, cleanSpec)),
      raw: specifier,
    };
  }
  return {
    isRelative: false,
    resolvedPath: cleanSpec,
    raw: specifier,
  };
}

function isDomain(targetPath, domainName) {
  return (
    targetPath === `src/${domainName}` ||
    targetPath.startsWith(`src/${domainName}/`)
  );
}

function isReactPkg(spec) {
  return spec === 'react' || spec.startsWith('react/') || spec === 'react-dom' || spec.startsWith('react-dom/');
}

function isPixiPkg(spec) {
  return (
    spec === 'pixi.js' ||
    spec.startsWith('pixi.js/') ||
    spec.startsWith('@pixi/') ||
    spec === 'pixi-filters' ||
    spec.startsWith('pixi-filters/')
  );
}

function checkFile({ fullPath, relPath }) {
  const source = fs.readFileSync(fullPath, 'utf8');
  const imports = extractImports(source);
  const violations = [];

  const addViolation = (line, specifier, rule) => {
    violations.push(`${relPath}:${line} — forbidden import "${specifier}" (${rule})`);
  };

  for (const { specifier, line } of imports) {
    const { isRelative, resolvedPath } = resolveTarget(relPath, specifier);

    // Rule 1: src/diorama-core/** isolation
    if (relPath.startsWith('src/diorama-core/')) {
      if (!isRelative && isReactPkg(resolvedPath)) {
        addViolation(line, specifier, 'diorama-core must remain React-free');
      }
      for (const forbidden of ['dioramaUi', 'puppetEngine', 'puppetUi', 'shell']) {
        if (isRelative && isDomain(resolvedPath, forbidden)) {
          addViolation(line, specifier, `diorama-core must not import from ${forbidden}`);
        }
      }
      const isPureHeadlessCore =
        relPath.startsWith('src/diorama-core/dioramaSim/') ||
        relPath.startsWith('src/diorama-core/dioramaSpatial/') ||
        relPath.startsWith('src/diorama-core/dioramaStyles/') ||
        relPath.startsWith('src/diorama-core/swatches/');
      if (isPureHeadlessCore && !isRelative && isPixiPkg(resolvedPath)) {
        addViolation(line, specifier, 'pure headless diorama-core sub-domain must remain PixiJS-free');
      }
    }

    // Rule 2: src/dioramaUi/dioramaLogic/** purity (headless logic)
    if (relPath.startsWith('src/dioramaUi/dioramaLogic/')) {
      if (!isRelative && (isReactPkg(resolvedPath) || isPixiPkg(resolvedPath))) {
        addViolation(line, specifier, 'dioramaLogic must remain React- and PixiJS-free');
      }
    }

    // Rule 3: src/dioramaUi/** isolation from puppet domains
    if (relPath.startsWith('src/dioramaUi/')) {
      for (const forbidden of ['puppetEngine', 'puppetUi']) {
        if (isRelative && isDomain(resolvedPath, forbidden)) {
          addViolation(line, specifier, `dioramaUi must not import from ${forbidden}`);
        }
      }
    }

    // Rule 4: src/puppetEngine/** pure headless isolation
    if (relPath.startsWith('src/puppetEngine/')) {
      if (!isRelative && (isReactPkg(resolvedPath) || isPixiPkg(resolvedPath))) {
        addViolation(line, specifier, 'puppetEngine must remain React- and PixiJS-free');
      }
      for (const forbidden of ['diorama-core', 'dioramaUi', 'puppetUi', 'shell']) {
        if (isRelative && isDomain(resolvedPath, forbidden)) {
          addViolation(line, specifier, `puppetEngine must not import from ${forbidden}`);
        }
      }
    }

    // Rule 5: src/puppetUi/** isolation from diorama domains
    if (relPath.startsWith('src/puppetUi/')) {
      for (const forbidden of ['diorama-core', 'dioramaUi']) {
        if (isRelative && isDomain(resolvedPath, forbidden)) {
          addViolation(line, specifier, `puppetUi must not import from ${forbidden}`);
        }
      }
    }

    // Rule 6: src/shell/** purity
    if (relPath.startsWith('src/shell/')) {
      for (const forbidden of ['puppetEngine', 'puppetUi', 'diorama-core', 'dioramaUi']) {
        if (isRelative && isDomain(resolvedPath, forbidden)) {
          addViolation(line, specifier, `shell must remain domain-agnostic (cannot import ${forbidden})`);
        }
      }
    }
  }

  return violations;
}

if (!fs.existsSync(SRC_DIR)) {
  console.error('[check-boundaries] Could not locate src/ directory.');
  process.exit(1);
}

const files = collectSourceFiles(SRC_DIR);
const allViolations = [];
for (const file of files) {
  allViolations.push(...checkFile(file));
}

if (allViolations.length > 0) {
  console.error(`[check-boundaries] FAILED with ${allViolations.length} boundary violation(s):\n`);
  for (const v of allViolations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`[check-boundaries] OK — verified ${files.length} files across all studio domain boundary rules.`);
