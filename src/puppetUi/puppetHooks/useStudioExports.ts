import type React from 'react';
import { useCallback } from 'react';
import {
  buildAnimationSheetPayload,
  buildSingleClipPayload,
  exportActionIdSlug,
  parseAnimationSheetJson,
} from '../../puppetEngine/animationSystem';
import { RIG_VERSION, SIMULATION_ANIM_PRESETS } from '../../puppetEngine/constants';
import {
  buildCapsuleRigPresetPayload,
  buildTypeScriptBundle,
  parseCapsuleRigPresetJson,
  triggerFileDownload,
} from '../../puppetEngine/exporters';
import { playStudioSfx } from '../../shell';
import type { SpriteStripExportOptions } from '../PuppetViewport';
import {
  buildMainGameIntegrationPrompt,
  buildMainGameRuntimeZip,
  buildPuppetSystemUpdatePrompt,
  buildPuppetSystemUpdateZip,
  downloadPuppetDeltaUpdateZip,
  downloadPuppetSingleModuleFile,
  triggerBinaryDownload,
} from '../puppetExport/runtimeBundle';
import type {
  AnimationClip,
  AnimPresetId,
  CapsuleLayerId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  CapturedPoseKeyframe,
  ExpressionConfig,
  MannequinFinishId,
} from '../../puppetEngine/types';

export interface UseStudioExportsOptions {
  activePresetMeta: CapsuleRigPreset | null;
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
  expression: ExpressionConfig;
  animPreset: AnimPresetId;
  capturedKeyframes: CapturedPoseKeyframe[];
  customPresets: CapsuleRigPreset[];
  userLayerOrder: CapsuleLayerId[];
  useManualOrderOverride: boolean;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  activeClip: AnimationClip;
  allClips: AnimationClip[];
  exportSvgFnRef: React.MutableRefObject<(() => string | null) | null>;
  exportSpriteStripFnRef: React.MutableRefObject<
    ((clip: AnimationClip, options?: SpriteStripExportOptions) => string | null) | null
  >;
  onHydrateImportedRig: (hydrated: {
    finish: MannequinFinishId;
    proportions: CapsuleProportionsConfig;
    wardrobe: CapsuleWardrobeConfig;
    physics: CapsulePhysicsConfig;
    pose: CapsulePoseConfig;
    expression?: ExpressionConfig;
  }) => void;
  onSetAnimPreset: (preset: AnimPresetId) => void;
  onAppendImportedClips: (clips: AnimationClip[]) => AnimationClip[];
  onFocusAnimateWorkspace: () => void;
  pushToast: (msg: string) => void;
}

export function useStudioExports({
  activePresetMeta,
  finish,
  proportions,
  wardrobe,
  physics,
  pose,
  expression,
  animPreset,
  capturedKeyframes,
  customPresets,
  userLayerOrder,
  useManualOrderOverride,
  hiddenLayers,
  soloLayers,
  layerOpacity,
  activeClip,
  allClips,
  exportSvgFnRef,
  exportSpriteStripFnRef,
  onHydrateImportedRig,
  onSetAnimPreset,
  onAppendImportedClips,
  onFocusAnimateWorkspace,
  pushToast,
}: UseStudioExportsOptions) {
  const getExportInputs = useCallback(
    () => ({
      presetMeta: activePresetMeta
        ? {
            id: activePresetMeta.id,
            label: activePresetMeta.label,
            subtitle: activePresetMeta.subtitle,
            role: activePresetMeta.role,
          }
        : undefined,
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
      expression,
      animPreset,
      capturedKeyframes,
      userLayerOrder,
      useManualOrderOverride,
      hiddenLayers,
      soloLayers,
      layerOpacity,
    }),
    [
      activePresetMeta,
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
      expression,
      animPreset,
      capturedKeyframes,
      userLayerOrder,
      useManualOrderOverride,
      hiddenLayers,
      soloLayers,
      layerOpacity,
    ]
  );

  const handleCopyRigJson = useCallback(async () => {
    const json = JSON.stringify(buildCapsuleRigPresetPayload(getExportInputs()), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      pushToast('Copied Style 4 Rig JSON to clipboard');
    } catch {
      triggerFileDownload('hearth-roast-style4-capsule.json', json, 'application/json');
      pushToast('Downloaded Style 4 Rig JSON');
    }
  }, [getExportInputs, pushToast]);

  const handleDownloadRigJson = useCallback(() => {
    const payload = buildCapsuleRigPresetPayload(getExportInputs());
    const slug = payload.id.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
    triggerFileDownload(
      `hearth-roast-${slug}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    playStudioSfx('snap_capture', 1.0);
    pushToast('Downloaded Style 4 Rig JSON');
  }, [getExportInputs, pushToast]);

  const handleExportLayerMap = useCallback(() => {
    const payload = buildCapsuleRigPresetPayload(getExportInputs());
    triggerFileDownload(
      'hearth-roast-style4-layer-map.json',
      JSON.stringify(
        {
          rigVersion: payload.rigVersion,
          layers12: payload.layers12,
          dynamicDepthTables: payload.dynamicDepthTables,
        },
        null,
        2
      ),
      'application/json'
    );
    pushToast('Downloaded L01–L16 Layer Depth Map');
  }, [getExportInputs, pushToast]);

  const handleDownloadSvg = useCallback(() => {
    const svgString = exportSvgFnRef.current?.();
    if (!svgString) return;
    const slug = animPreset.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(
      `hearth-roast-style4-${slug}.svg`,
      svgString,
      'image/svg+xml;charset=utf-8'
    );
    playStudioSfx('snap_capture', 1.05);
    pushToast('Downloaded Style 4 Vector SVG Sheet');
  }, [animPreset, exportSvgFnRef, pushToast]);

  const handleExportTsBundle = useCallback(() => {
    triggerFileDownload(
      'hearthRoastStyle4Bundle.ts',
      buildTypeScriptBundle(getExportInputs()),
      'text/typescript'
    );
    pushToast('Downloaded TypeScript Preset File');
  }, [getExportInputs, pushToast]);

  const handleDownloadRuntimeZip = useCallback(() => {
    const activePresetSnapshot: CapsuleRigPreset = {
      rigVersion: RIG_VERSION,
      id: activePresetMeta?.id ?? 'custom_capsule',
      label: activePresetMeta?.label ?? 'Custom Style 4 Capsule',
      subtitle: activePresetMeta?.subtitle ?? 'Exported Style 4 Felted Wool Preset',
      role: activePresetMeta?.role ?? 'custom',
      finish,
      proportions: { ...proportions },
      wardrobe: { ...wardrobe },
      physics: { ...physics },
      pose: { ...pose },
      expression: { ...expression },
    };
    const zipBytes = buildMainGameRuntimeZip({
      activePreset: activePresetSnapshot,
      customPresets,
    });
    triggerBinaryDownload('hearth-roast-style4-runtime.zip', zipBytes, 'application/zip');
    playStudioSfx('snap_capture', 1.0);
    pushToast('Downloaded style4-capsule-runtime.zip');
  }, [activePresetMeta, customPresets, expression, finish, physics, pose, proportions, pushToast, wardrobe]);

  const handleCopyIntegrationPrompt = useCallback(async () => {
    const promptText = buildMainGameIntegrationPrompt();
    try {
      await navigator.clipboard.writeText(promptText);
      pushToast('Copied Main-Game Setup Prompt');
    } catch {
      triggerFileDownload('INTEGRATION_PLAN.md', promptText, 'text/markdown;charset=utf-8');
      pushToast('Downloaded INTEGRATION_PLAN.md');
    }
  }, [pushToast]);

  const handleDownloadSystemUpdateZip = useCallback(() => {
    const zipBytes = buildPuppetSystemUpdateZip();
    triggerBinaryDownload('puppet-system-update.zip', zipBytes, 'application/zip');
    playStudioSfx('snap_capture', 1.0);
    pushToast('Downloaded puppet-system-update.zip');
  }, [pushToast]);

  const handleCopySystemUpdatePrompt = useCallback(async () => {
    const promptText = buildPuppetSystemUpdatePrompt();
    try {
      await navigator.clipboard.writeText(promptText);
      pushToast('Copied Engine Update Prompt');
    } catch {
      triggerFileDownload('UPDATE_GUIDE.md', promptText, 'text/markdown;charset=utf-8');
      pushToast('Downloaded UPDATE_GUIDE.md');
    }
  }, [pushToast]);

  const handleDownloadSingleSystemFile = useCallback(
    (file: string) => {
      const basename = downloadPuppetSingleModuleFile(file);
      if (!basename) return;
      playStudioSfx('snap_capture', 1.0);
      pushToast(`Exported ${basename}`);
    },
    [pushToast]
  );

  const handleDownloadDeltaSystemZip = useCallback(
    (selectedFiles: string[]) => {
      const result = downloadPuppetDeltaUpdateZip(selectedFiles);
      if (!result) return;
      playStudioSfx('snap_capture', 1.0);
      pushToast(
        result.exportedCount === 1
          ? `Exported ${result.filename}`
          : `Exported ${result.exportedCount} updated files (${result.filename})`
      );
    },
    [pushToast]
  );

  const handleImportJson = useCallback(
    (jsonText: string) => {
      const hydrated = parseCapsuleRigPresetJson(jsonText);
      onHydrateImportedRig(hydrated);
      if (
        hydrated.activeAnimPreset &&
        SIMULATION_ANIM_PRESETS.some((p) => p.id === hydrated.activeAnimPreset)
      ) {
        onSetAnimPreset(hydrated.activeAnimPreset);
      }
      pushToast(hydrated.label ? `Imported "${hydrated.label}"` : 'Imported Style 4 Rig JSON');
    },
    [onHydrateImportedRig, onSetAnimPreset, pushToast]
  );

  const handleDownloadActiveClipJson = useCallback(() => {
    const payload = buildSingleClipPayload(activeClip);
    triggerFileDownload(
      `hearth-roast-action-${exportActionIdSlug(activeClip.name)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    playStudioSfx('snap_capture', 1.0);
    pushToast(`Downloaded "${activeClip.name}" JSON`);
  }, [activeClip, pushToast]);

  const handleCopyActiveClipJson = useCallback(async () => {
    const json = JSON.stringify(buildSingleClipPayload(activeClip), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      pushToast(`Copied "${activeClip.name}" JSON`);
    } catch {
      triggerFileDownload(
        `hearth-roast-action-${exportActionIdSlug(activeClip.name)}.json`,
        json,
        'application/json'
      );
      pushToast(`Downloaded "${activeClip.name}" JSON`);
    }
  }, [activeClip, pushToast]);

  const handleDownloadAllClipsJson = useCallback(() => {
    const payload = buildAnimationSheetPayload(allClips);
    triggerFileDownload(
      'hearth-roast-action-sheet.json',
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    playStudioSfx('snap_capture', 1.0);
    pushToast(`Downloaded ${allClips.length}-action sheet`);
  }, [allClips, pushToast]);

  const handleDownloadSpriteStripPng = useCallback(() => {
    const dataUrl = exportSpriteStripFnRef.current?.(activeClip, { transparent: false });
    if (!dataUrl) {
      pushToast('Open Stage or Animate view to export contact sheet');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `hearth-roast-${exportActionIdSlug(activeClip.name)}-contact-sheet.png`;
    a.click();
    playStudioSfx('snap_capture', 1.08);
    pushToast(`Downloaded "${activeClip.name}" contact sheet (.png)`);
  }, [activeClip, exportSpriteStripFnRef, pushToast]);

  const handleDownloadTransparentSpriteSheetPng = useCallback(() => {
    const dataUrl = exportSpriteStripFnRef.current?.(activeClip, { transparent: true });
    if (!dataUrl) {
      pushToast('Open Stage or Animate view to export sprite sheet');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `hearth-roast-${exportActionIdSlug(activeClip.name)}-spritesheet.png`;
    a.click();
    playStudioSfx('snap_capture', 1.1);
    pushToast(`Downloaded "${activeClip.name}" sprite sheet (.png)`);
  }, [activeClip, exportSpriteStripFnRef, pushToast]);

  const handleImportAnimationsJson = useCallback(
    (jsonText: string) => {
      const imported = parseAnimationSheetJson(jsonText);
      const stamped = onAppendImportedClips(imported);
      onFocusAnimateWorkspace();
      pushToast(`Imported ${stamped.length} action${stamped.length > 1 ? 's' : ''}`);
    },
    [onAppendImportedClips, onFocusAnimateWorkspace, pushToast]
  );

  return {
    handleCopyRigJson,
    handleDownloadRigJson,
    handleExportLayerMap,
    handleDownloadSvg,
    handleExportTsBundle,
    handleDownloadRuntimeZip,
    handleCopyIntegrationPrompt,
    handleDownloadSystemUpdateZip,
    handleCopySystemUpdatePrompt,
    handleDownloadSingleSystemFile,
    handleDownloadDeltaSystemZip,
    handleImportJson,
    handleDownloadActiveClipJson,
    handleCopyActiveClipJson,
    handleDownloadAllClipsJson,
    handleDownloadSpriteStripPng,
    handleDownloadTransparentSpriteSheetPng,
    handleImportAnimationsJson,
  };
}
