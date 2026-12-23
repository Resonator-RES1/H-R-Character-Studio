/**
 * Barrel export for the isolated Hearth & Roast Character / Puppet Engine domain.
 *
 * NOTE: The 18 runtime modules living directly in src/puppetEngine/*.ts remain
 * flat and self-contained (zero imports from src/shell/ or src/puppetUi/) because
 * puppetExport/runtimeBundle.ts bundles them verbatim via Vite ?raw imports.
 */

export * from './types';
export * from './constants';
export * from './animationSystem';
export * from './bodyAdaptation';
export * from './capsuleEngine';
export * from './capsuleRenderer';
export * from './expressionEngine';
export * from './expressionInference';
export * from './hairEngine';
export * from './wardrobeCatalog';
export { renderStyle4VectorSvgSheet } from './puppetExport/capsuleSvgExport';
export {
  buildCapsuleRigPresetPayload,
  buildTypeScriptBundle,
  parseCapsuleRigPresetJson,
  type ExportCapsuleInputs,
} from './puppetExport/exporters';
export {
  buildMainGameIntegrationPrompt,
  buildMainGameRuntimeZip,
  buildPuppetSystemUpdatePrompt,
  buildPuppetSystemUpdateZip,
  ENGINE_VERSION,
  getPuppetSystemUpdateManifest,
} from './puppetExport/runtimeBundle';
export {
  loadStudioData,
  saveStudioData,
  type PersistedStudioData,
} from './puppetExport/storage';
