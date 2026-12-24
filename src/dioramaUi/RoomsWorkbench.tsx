import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid3x3,
  Layers,
} from 'lucide-react';
import { dioramaMaterials, dioramaStyles, dioramaSwatches } from '../diorama-core';
import type {
  MaterialSlotId,
  TexturePackConfig,
} from '../diorama-core/dioramaMaterials';
import type {
  StylePackId,
  SwatchOverridesRecord,
} from '../diorama-core/swatches';
import type { CameraAngle } from '../diorama-core/dioramaSpatial/types';
import { StudioSlider, playStudioSfx, unlockStudioAudio } from '../shell';
import {
  BlueprintExplodeBar,
  BlueprintMaterialsInspector,
  BlueprintOverlay,
  BlueprintSwatchThumb,
  applySlotSwatchOverride,
  countModifiedBlueprintSlots,
  getBlueprintSwatchDisplayName,
  resetBlueprintSlot,
  resolveRoomBlueprintSlots,
  type BlueprintProceduralOverride,
  type BlueprintSlotOverridesMap,
  type ProjectedBlueprintAnchor,
  type RoomBlueprintSourceKey,
} from './dioramaBlueprint';
import {
  SHADER_MODE_OPTIONS,
  applyLightingPreset,
  evaluateUnifiedLightingRig,
  type UnifiedLightingShaderConfig,
} from './dioramaLogic/dioramaShaderSystem';
import {
  MATERIAL_SLOT_LABELS,
  ROOM_SPECIMEN_OPTIONS,
  buildRoomConfigJson,
  compileRoomSpecimen,
  type RoomFootprintPreset,
  type RoomSpecimenPresetId,
} from './dioramaLogic/dioramaSpecimens';
import { studioStyleOverrideStore } from './dioramaLogic/styleOverrideStore';
import {
  createDioramaViewportEngine,
  type DioramaViewportInstance,
} from './dioramaStage/dioramaViewportEngine';
import {
  CutoutCleanupModal,
  DioramaExportModal,
  buildBlueprintOverridesJson,
  buildDioramaIntegrationPrompt,
  buildDioramaSystemUpdatePrompt,
  buildRoomTsModule,
  buildRoomsCatalogManifestJson,
  buildStylePackExportJson,
  downloadDataUrlPng,
  downloadDioramaSystemUpdateZip,
  downloadRoomStarterKitZip,
  exportRoomSpecimenToObj,
  parseImportedRoomConfig,
  slugifyAssetFilename,
  triggerFileDownload,
  type RoomExportSnapshot,
} from './dioramaExport';
import { DioramaStageBar } from './DioramaStageBar';
import { StylePresetPanel } from './StylePresetPanel';
import { UnifiedLightingPanel } from './UnifiedLightingPanel';

const FOOTPRINT_OPTIONS: readonly RoomFootprintPreset[] = ['4x4', '6x6', '8x8'] as const;

type InspectorTabId = 'lighting' | 'materials' | 'details';

interface RoomsWorkbenchProps {
  lightingConfig: UnifiedLightingShaderConfig;
  onLightingConfigChange: (next: UnifiedLightingShaderConfig) => void;
  activePackId: StylePackId;
  onActivePackChange: (next: StylePackId) => void;
  swatchOverrides: SwatchOverridesRecord;
  onManageInSwatches: (swatchId?: string) => void;
}

/** Live Canvas2D procedural swatch painted directly by `diorama-core` */
const MaterialSlotSwatchPreview: React.FC<{
  slotId: MaterialSlotId;
  textureConfig: Required<TexturePackConfig>;
}> = ({ slotId, textureConfig }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const dest = canvasRef.current;
    if (!dest) return;
    const ctx = dest.getContext('2d');
    if (!ctx) return;

    const painted = dioramaMaterials.paintMaterialSlotCanvas(slotId, {
      ...textureConfig,
      tileSize: 128,
    });
    ctx.clearRect(0, 0, dest.width, dest.height);
    if (painted) {
      ctx.drawImage(painted, 0, 0, dest.width, dest.height);
    } else {
      const style = dioramaMaterials.MaterialStyleResolver(slotId);
      ctx.fillStyle = style.fill;
      ctx.fillRect(0, 0, dest.width, dest.height);
    }
  }, [slotId, textureConfig]);

  const info = MATERIAL_SLOT_LABELS[slotId];
  return (
    <div className="flex items-center gap-2.5 p-1.5 rounded-lg bg-[#0A1313] border border-[#1E3130]">
      <canvas
        ref={canvasRef}
        width={40}
        height={40}
        className="w-9 h-9 rounded-md border border-[#2C4442] shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] font-medium text-[#EAE4D6] truncate">
          {info?.label ?? slotId}
        </div>
        <div className="text-[10px] text-[#738F8D] truncate">
          {info?.pack ?? slotId}
        </div>
      </div>
    </div>
  );
};

/**
 * Buildings & Rooms Workbench (`src/dioramaUi/RoomsWorkbench.tsx`)
 * Clean, stage-dominant @pixi/3d room specimen inspector sharing the unified
 * Lighting & Shader System with PropsWorkbench.
 */
export const RoomsWorkbench: React.FC<RoomsWorkbenchProps> = ({
  lightingConfig,
  onLightingConfigChange,
  activePackId,
  onActivePackChange,
  swatchOverrides,
  onManageInSwatches,
}) => {
  const stylePacks = useMemo(() => dioramaSwatches.getStylePacks(), []);
  const [presetId, setPresetId] = useState<RoomSpecimenPresetId>('brew_hall');
  const [footprint, setFootprint] = useState<RoomFootprintPreset>('8x8');
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>('SE');
  const [zoom, setZoom] = useState<number>(1.0);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });

  const [cutawayEnabled, setCutawayEnabled] = useState<boolean>(true);
  const [showSubGrid, setShowSubGrid] = useState<boolean>(false);
  const [showSemanticBands, setShowSemanticBands] = useState<boolean>(true);
  const [showOccupancyReserves, setShowOccupancyReserves] = useState<boolean>(true);
  const [showBaseboardHighlight, setShowBaseboardHighlight] = useState<boolean>(false);

  const [grainIntensity, setGrainIntensity] = useState<number>(1.0);
  const [seamOpacityScale, setSeamOpacityScale] = useState<number>(1.0);
  const [seedOffset, setSeedOffset] = useState<number>(0);

  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('lighting');
  const [jsonExpanded, setJsonExpanded] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Exploded-View Blueprint Mode state (overrides preserved per room archetype on exit)
  const [blueprintActive, setBlueprintActive] = useState<boolean>(false);
  const [explodePercent, setExplodePercent] = useState<number>(65);
  const [roomOverridesByPreset, setRoomOverridesByPreset] = useState<
    Record<string, BlueprintSlotOverridesMap>
  >({});
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [projectedAnchors, setProjectedAnchors] = useState<ProjectedBlueprintAnchor[]>([]);
  const [applyToAllMatching, setApplyToAllMatching] = useState<boolean>(false);

  // Per-lot configurable Studio Art Style overrides (persisted in IndexedDB)
  const [lotStyleOverrides, setLotStyleOverrides] = useState<
    Record<string, dioramaStyles.StyleOverrideRecord>
  >({});
  const [cutoutOpen, setCutoutOpen] = useState<boolean>(false);
  const [cutoutSourceUrl, setCutoutSourceUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void studioStyleOverrideStore.hydrate().then((snap) => {
      if (active) setLotStyleOverrides(snap.lotOverrides);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeLotStyleRecord = lotStyleOverrides[presetId];
  const activeLotStyleId: dioramaStyles.StudioArtStyleId =
    activeLotStyleRecord?.styleId ?? dioramaStyles.DEFAULT_STYLE_PRESET_ID;
  const activeLotStyleOverride = activeLotStyleRecord?.styleOverride;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DioramaViewportInstance | null>(null);
  const dragRef = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
    moved: boolean;
  } | null>(null);
  const [engineReady, setEngineReady] = useState<boolean>(false);

  const textureConfig = useMemo<Required<TexturePackConfig>>(
    () => ({
      tileSize: 256,
      seedOffset,
      seamOpacityScale,
      grainIntensity,
      toonBands: lightingConfig.toonBands,
      shaderMode: lightingConfig.shaderMode,
      roughnessScale: lightingConfig.roughnessScale,
      rimScale: lightingConfig.rimScale,
    }),
    [
      seedOffset,
      seamOpacityScale,
      grainIntensity,
      lightingConfig.toonBands,
      lightingConfig.shaderMode,
      lightingConfig.roughnessScale,
      lightingConfig.rimScale,
    ]
  );

  const textureConfigKey = useMemo(
    () =>
      [
        textureConfig.seedOffset,
        textureConfig.seamOpacityScale.toFixed(2),
        textureConfig.grainIntensity.toFixed(2),
        textureConfig.toonBands,
        textureConfig.shaderMode,
        textureConfig.roughnessScale.toFixed(2),
        textureConfig.rimScale.toFixed(2),
      ].join('|'),
    [textureConfig]
  );

  const initialTextureConfigRef = useRef<Required<TexturePackConfig>>(textureConfig);
  const lastAppliedTextureKeyRef = useRef<string>(textureConfigKey);

  const evaluatedRig = useMemo(
    () => evaluateUnifiedLightingRig(lightingConfig),
    [lightingConfig]
  );

  const specimen = useMemo(
    () => compileRoomSpecimen(presetId, footprint, cameraAngle, cutawayEnabled),
    [presetId, footprint, cameraAngle, cutawayEnabled]
  );

  const presentRoomSourceKeys = useMemo<RoomBlueprintSourceKey[]>(() => {
    const keys: RoomBlueprintSourceKey[] = [];
    for (const b of specimen.meshes.batches) {
      if (b.vertexCount > 0 && b.triangleCount > 0 && !keys.includes(b.slotId)) {
        keys.push(b.slotId);
      }
    }
    if (
      specimen.meshes.windowGlassBatch &&
      specimen.meshes.windowGlassBatch.triangleCount > 0
    ) {
      keys.push('window_glass');
    }
    if (
      specimen.meshes.sconceBrassBatch &&
      specimen.meshes.sconceBrassBatch.triangleCount > 0
    ) {
      keys.push('sconce_brass');
    }
    return keys;
  }, [specimen]);

  const currentRoomOverrides = roomOverridesByPreset[presetId] ?? {};

  const blueprintSlots = useMemo(
    () => resolveRoomBlueprintSlots(presentRoomSourceKeys, currentRoomOverrides),
    [presentRoomSourceKeys, currentRoomOverrides]
  );

  const modifiedSlotCount = useMemo(
    () => countModifiedBlueprintSlots(blueprintSlots),
    [blueprintSlots]
  );

  const selectedBlueprintSlot = useMemo(
    () => blueprintSlots.find((s) => s.slotId === selectedSlotId) ?? null,
    [blueprintSlots, selectedSlotId]
  );

  const activePack = useMemo(
    () => dioramaSwatches.getStylePack(activePackId),
    [activePackId]
  );

  const roomSpecimenConfig = useMemo(
    () => ({
      presetId,
      footprint,
      cameraAngle,
      cutawayEnabled,
      showSubGrid,
      showSemanticBands,
      showOccupancyReserves,
      showBaseboardHighlight,
      textureConfig,
      styleId: activeLotStyleId,
      ...(activeLotStyleOverride ? { styleOverride: activeLotStyleOverride } : {}),
    }),
    [
      presetId,
      footprint,
      cameraAngle,
      cutawayEnabled,
      showSubGrid,
      showSemanticBands,
      showOccupancyReserves,
      showBaseboardHighlight,
      textureConfig,
      activeLotStyleId,
      activeLotStyleOverride,
    ]
  );

  const configJson = useMemo(
    () =>
      buildRoomConfigJson(
        {
          ...roomSpecimenConfig,
          styleId: activeLotStyleId,
          ...(activeLotStyleOverride ? { styleOverride: activeLotStyleOverride } : {}),
        },
        evaluatedRig,
        specimen,
        blueprintSlots
      ),
    [roomSpecimenConfig, evaluatedRig, specimen, blueprintSlots, activeLotStyleId, activeLotStyleOverride]
  );

  const roomExportSnapshot = useMemo<RoomExportSnapshot>(
    () => ({
      config: {
        ...roomSpecimenConfig,
        styleId: activeLotStyleId,
        ...(activeLotStyleOverride ? { styleOverride: activeLotStyleOverride } : {}),
      },
      lightingConfig,
      evaluatedRig,
      specimen,
      activePackId,
      swatchOverrides,
      blueprintSlots,
      styleId: activeLotStyleId,
      ...(activeLotStyleOverride ? { styleOverride: activeLotStyleOverride } : {}),
    }),
    [
      roomSpecimenConfig,
      lightingConfig,
      evaluatedRig,
      specimen,
      activePackId,
      swatchOverrides,
      blueprintSlots,
      activeLotStyleId,
      activeLotStyleOverride,
    ]
  );

  const showExportToast = useCallback((message: string) => {
    setExportToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setExportToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Mount & StrictMode-safe dispose of isolated @pixi/3d stage
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let instance: DioramaViewportInstance | null = null;
    const initPromise = createDioramaViewportEngine(host, {
      testId: 'rooms-stage-canvas',
      initialTextureConfig: initialTextureConfigRef.current,
    });

    initPromise
      .then((created) => {
        if (cancelled) {
          created.destroy();
          return;
        }
        instance = created;
        engineRef.current = created;
        setEngineReady(true);
      })
      .catch((err) => {
        console.error('[RoomsWorkbench] Failed to initialize 3D stage:', err);
      });

    return () => {
      cancelled = true;
      setEngineReady(false);
      engineRef.current = null;
      if (instance) {
        instance.destroy();
      } else {
        void initPromise.then((late) => late.destroy()).catch(() => {});
      }
    };
  }, []);

  // Sync camera pose + interactive drag-to-orbit
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    const maxSpan = Math.max(specimen.metrics.boundsWidth, specimen.metrics.boundsHeight);
    const tileHalfW =
      maxSpan <= 4 ? 54 : maxSpan <= 6 ? 42 : maxSpan <= 9 ? 34 : maxSpan <= 16 ? 21 : 16;
    engine.setCamera({
      angle: cameraAngle,
      zoom,
      focusWorld: {
        wx: specimen.geometry.bounds.centerX,
        wy: specimen.geometry.bounds.centerY,
        wz: 1.5,
      },
      tileHalfW,
      yawOffsetDeg: orbit.yaw,
      pitchOffsetDeg: orbit.pitch,
    });
  }, [engineReady, cameraAngle, zoom, orbit, specimen]);

  // Sync unified lighting & shader rig
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setUnifiedLighting(evaluatedRig);
  }, [engineReady, evaluatedRig]);

  // Sync ink outline visibility immediately without rebuilding meshes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setInkLinesVisible(lightingConfig.showInkLines);
  }, [engineReady, lightingConfig.showInkLines]);

  // Sync active per-lot Studio Art Style preset ink color & metadata
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setStylePreset(activeLotStyleId, activeLotStyleOverride);
  }, [engineReady, activeLotStyleId, activeLotStyleOverride]);

  // Sync procedural texture pack & shader pipeline changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    if (lastAppliedTextureKeyRef.current === textureConfigKey) return;
    lastAppliedTextureKeyRef.current = textureConfigKey;
    engine.setTexturePackConfig(textureConfig);
  }, [engineReady, textureConfigKey, textureConfig]);

  // Mount compiled room specimen + sub-grid overlay
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setRoomSpecimen(specimen, {
      showSubGrid,
      showSemanticBands,
      showOccupancyReserves,
      showBaseboardHighlight,
    });
  }, [
    engineReady,
    specimen,
    showSubGrid,
    showSemanticBands,
    showOccupancyReserves,
    showBaseboardHighlight,
  ]);

  // Sync Blueprint exploded-view state, slot materials & live anchor projection
  const handleProjectedAnchors = useCallback((anchors: ProjectedBlueprintAnchor[]) => {
    setProjectedAnchors(anchors);
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setBlueprintState({
      active: blueprintActive,
      targetExplode: blueprintActive ? explodePercent / 100 : 0,
      hoveredSlotId: blueprintActive ? hoveredSlotId : null,
      selectedSlotId: blueprintActive ? selectedSlotId : null,
      slots: blueprintSlots,
      onProjectedAnchors: blueprintActive ? handleProjectedAnchors : undefined,
      activePackId,
      swatchOverrides,
    });
  }, [
    engineReady,
    blueprintActive,
    explodePercent,
    hoveredSlotId,
    selectedSlotId,
    blueprintSlots,
    handleProjectedAnchors,
    specimen,
    activePackId,
    swatchOverrides,
  ]);

  // Clear selection when switching room preset (overrides stay preserved per preset)
  useEffect(() => {
    setSelectedSlotId(null);
    setHoveredSlotId(null);
  }, [presetId]);

  const handleSelectBlueprintSlot = useCallback((slotId: string | null) => {
    setSelectedSlotId(slotId);
    if (slotId) {
      unlockStudioAudio();
      playStudioSfx('key_tick', 0.72);
      setInspectorTab('materials');
    }
  }, []);

  const handleToggleBlueprint = () => {
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.78);
    setBlueprintActive((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedSlotId(null);
        setHoveredSlotId(null);
        setProjectedAnchors([]);
      } else if (explodePercent < 10) {
        setExplodePercent(65);
      }
      return next;
    });
  };

  const handleSelectBlueprintSwatch = (slotId: string, nextSwatchId: string) => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.7);
    setRoomOverridesByPreset((prev) => ({
      ...prev,
      [presetId]: applySlotSwatchOverride(
        blueprintSlots,
        prev[presetId] ?? {},
        slotId,
        nextSwatchId,
        { applyToAllMatching }
      ),
    }));
  };

  const handleChangeSlotProcedural = (
    slotId: string,
    nextProc: BlueprintProceduralOverride | undefined
  ) => {
    const target = blueprintSlots.find((s) => s.slotId === slotId);
    if (!target) return;
    setRoomOverridesByPreset((prev) => ({
      ...prev,
      [presetId]: applySlotSwatchOverride(
        blueprintSlots,
        prev[presetId] ?? {},
        slotId,
        target.swatchId,
        { applyToAllMatching, proceduralOverride: nextProc }
      ),
    }));
  };

  const handleResetBlueprintSlot = (slotId: string) => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.65);
    setRoomOverridesByPreset((prev) => ({
      ...prev,
      [presetId]: resetBlueprintSlot(prev[presetId] ?? {}, slotId),
    }));
  };

  const handleResetAllOverrides = () => {
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.68);
    setRoomOverridesByPreset((prev) => {
      const next = { ...prev };
      delete next[presetId];
      return next;
    });
  };

  const handleCopyJson = async () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    try {
      await navigator.clipboard.writeText(configJson);
      setCopiedJson(true);
      showExportToast('Copied room config JSON to clipboard.');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const handleDownloadStarterKitZip = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const filename = downloadRoomStarterKitZip(roomExportSnapshot);
    showExportToast(`Downloaded ${filename}`);
  };

  const handleCopyIntegrationGuide = async () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    try {
      await navigator.clipboard.writeText(buildDioramaIntegrationPrompt('rooms'));
      showExportToast('Copied Buildings & Rooms integration guide.');
    } catch {
      showExportToast('Clipboard unavailable in this browser.');
    }
  };

  const handleDownloadSnapshotPng = () => {
    const engine = engineRef.current;
    if (!engine) return;
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const dataUrl = engine.captureSnapshotDataUrl({
      title: specimen.option.label,
      subtitle: `${specimen.option.subtitle} · ${evaluatedRig.presetLabel}`,
    });
    if (!dataUrl) {
      showExportToast('Stage snapshot unavailable.');
      return;
    }
    const slug = slugifyAssetFilename(specimen.option.id);
    downloadDataUrlPng(`${slug}-stage.png`, dataUrl);
    showExportToast(`Saved ${slug}-stage.png`);
  };

  const handleDownloadTransparentPng = () => {
    const engine = engineRef.current;
    if (!engine) return;
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const dataUrl = engine.captureSnapshotDataUrl({ transparent: true });
    if (!dataUrl) {
      showExportToast('Clear cutout unavailable.');
      return;
    }
    const slug = slugifyAssetFilename(specimen.option.id);
    downloadDataUrlPng(`${slug}-cutout.png`, dataUrl);
    showExportToast(`Saved ${slug}-cutout.png`);
  };

  const handleOpenCutoutCleanup = () => {
    const engine = engineRef.current;
    if (!engine) return;
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const dataUrl = engine.captureSnapshotDataUrl({ transparent: true });
    if (!dataUrl) {
      showExportToast('Transparent cutout unavailable.');
      return;
    }
    setCutoutSourceUrl(dataUrl);
    setCutoutOpen(true);
  };

  const handleSelectLotStyle = (nextStyleId: dioramaStyles.StudioArtStyleId) => {
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.75);
    const record: dioramaStyles.StyleOverrideRecord = {
      styleId: nextStyleId,
      updatedAt: Date.now(),
    };
    setLotStyleOverrides((prev) => ({ ...prev, [presetId]: record }));
    void studioStyleOverrideStore.setLotStyle(presetId, nextStyleId);
    const preset = dioramaStyles.getStylePreset(nextStyleId);
    onLightingConfigChange({
      ...lightingConfig,
      shaderMode: preset.defaultShaderMode,
    });
    showExportToast(`Lot style set to ${preset.label}.`);
  };

  const handleResetLotStyle = () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    setLotStyleOverrides((prev) => {
      const next = { ...prev };
      delete next[presetId];
      return next;
    });
    void studioStyleOverrideStore.resetLotStyle(presetId);
    const defaultPreset = dioramaStyles.getStylePreset(dioramaStyles.DEFAULT_STYLE_PRESET_ID);
    onLightingConfigChange({
      ...lightingConfig,
      shaderMode: defaultPreset.defaultShaderMode,
    });
    showExportToast(`Reset lot style to ${defaultPreset.label}.`);
  };

  const handleDownloadTurnaroundPng = () => {
    const engine = engineRef.current;
    if (!engine) return;
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.9);
    const overlayOpts = {
      showSubGrid,
      showSemanticBands,
      showOccupancyReserves,
      showBaseboardHighlight,
    };
    const dataUrl = engine.captureTurnaroundDataUrl(
      (angle) => {
        const qSpecimen = compileRoomSpecimen(presetId, footprint, angle, cutawayEnabled);
        const maxSpan = Math.max(qSpecimen.metrics.boundsWidth, qSpecimen.metrics.boundsHeight);
        const tileHalfW =
          maxSpan <= 4 ? 54 : maxSpan <= 6 ? 42 : maxSpan <= 9 ? 34 : maxSpan <= 16 ? 21 : 16;
        engine.setRoomSpecimen(qSpecimen, overlayOpts);
        engine.setBlueprintState({
          active: blueprintActive,
          targetExplode: blueprintActive ? explodePercent / 100 : 0,
          hoveredSlotId: null,
          selectedSlotId: null,
          slots: blueprintSlots,
          activePackId,
          swatchOverrides,
        });
        engine.setCamera({
          angle,
          zoom,
          focusWorld: {
            wx: qSpecimen.geometry.bounds.centerX,
            wy: qSpecimen.geometry.bounds.centerY,
            wz: 1.5,
          },
          tileHalfW,
          yawOffsetDeg: 0,
          pitchOffsetDeg: 0,
        });
      },
      () => {
        const maxSpan = Math.max(specimen.metrics.boundsWidth, specimen.metrics.boundsHeight);
        const tileHalfW =
          maxSpan <= 4 ? 54 : maxSpan <= 6 ? 42 : maxSpan <= 9 ? 34 : maxSpan <= 16 ? 21 : 16;
        engine.setRoomSpecimen(specimen, overlayOpts);
        engine.setBlueprintState({
          active: blueprintActive,
          targetExplode: blueprintActive ? explodePercent / 100 : 0,
          hoveredSlotId: blueprintActive ? hoveredSlotId : null,
          selectedSlotId: blueprintActive ? selectedSlotId : null,
          slots: blueprintSlots,
          onProjectedAnchors: blueprintActive ? handleProjectedAnchors : undefined,
          activePackId,
          swatchOverrides,
        });
        engine.setCamera({
          angle: cameraAngle,
          zoom,
          focusWorld: {
            wx: specimen.geometry.bounds.centerX,
            wy: specimen.geometry.bounds.centerY,
            wz: 1.5,
          },
          tileHalfW,
          yawOffsetDeg: orbit.yaw,
          pitchOffsetDeg: orbit.pitch,
        });
      },
      `${specimen.option.label} — 4-Angle Turnaround`
    );
    if (!dataUrl) {
      showExportToast('4-angle turnaround unavailable.');
      return;
    }
    const slug = slugifyAssetFilename(specimen.option.id);
    downloadDataUrlPng(`${slug}-turnaround.png`, dataUrl);
    showExportToast(`Saved ${slug}-turnaround.png`);
  };

  const handleDownloadObjMesh = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const obj =
      engineRef.current?.exportActiveMeshesToObj(specimen.option.id) ??
      exportRoomSpecimenToObj(specimen);
    const slug = slugifyAssetFilename(specimen.option.id);
    triggerFileDownload(`${slug}.obj`, obj, 'text/plain;charset=utf-8');
    showExportToast(`Saved ${slug}.obj`);
  };

  const handleDownloadConfigJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(specimen.option.id);
    triggerFileDownload(`${slug}-config.json`, configJson, 'application/json');
    showExportToast(`Saved ${slug}-config.json`);
  };

  const handleDownloadTsPreset = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(specimen.option.id);
    triggerFileDownload(
      `${slug}-preset.ts`,
      buildRoomTsModule(roomExportSnapshot),
      'text/typescript;charset=utf-8'
    );
    showExportToast(`Saved ${slug}-preset.ts`);
  };

  const handleDownloadBlueprintOverridesJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(specimen.option.id);
    const json = buildBlueprintOverridesJson(
      'rooms',
      specimen.option.id,
      specimen.option.label,
      activePackId,
      blueprintSlots
    );
    triggerFileDownload(`${slug}-blueprint-overrides.json`, json, 'application/json');
    showExportToast(`Saved ${slug}-blueprint-overrides.json`);
  };

  const handleCopyBlueprintOverridesJson = async () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    const json = buildBlueprintOverridesJson(
      'rooms',
      specimen.option.id,
      specimen.option.label,
      activePackId,
      blueprintSlots
    );
    try {
      await navigator.clipboard.writeText(json);
      showExportToast('Copied Blueprint material overrides JSON.');
    } catch {
      showExportToast('Clipboard unavailable in this browser.');
    }
  };

  const handleDownloadStylePackJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const json = buildStylePackExportJson(activePackId, swatchOverrides);
    triggerFileDownload(`${activePackId}-swatches.json`, json, 'application/json');
    showExportToast(`Saved ${activePackId}-swatches.json`);
  };

  const handleDownloadCatalogManifestJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    triggerFileDownload(
      'hearth-roast-rooms-catalog.json',
      buildRoomsCatalogManifestJson(),
      'application/json'
    );
    showExportToast('Saved hearth-roast-rooms-catalog.json');
  };

  const handleDownloadSystemUpdateZip = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const filename = downloadDioramaSystemUpdateZip('rooms');
    showExportToast(`Downloaded ${filename}`);
  };

  const handleCopySystemUpdateGuide = async () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    try {
      await navigator.clipboard.writeText(buildDioramaSystemUpdatePrompt('rooms'));
      showExportToast('Copied engine update instructions.');
    } catch {
      showExportToast('Clipboard unavailable in this browser.');
    }
  };

  const handleImportRoomJson = (jsonText: string) => {
    const patch = parseImportedRoomConfig(jsonText);
    const targetPresetId = patch.presetId ?? presetId;
    if (patch.presetId) {
      setPresetId(patch.presetId);
      setOrbit({ yaw: 0, pitch: 0 });
    }
    if (patch.footprint) setFootprint(patch.footprint);
    if (patch.cameraAngle) setCameraAngle(patch.cameraAngle);
    if (patch.cutawayEnabled !== undefined) setCutawayEnabled(patch.cutawayEnabled);
    if (patch.showSubGrid !== undefined) setShowSubGrid(patch.showSubGrid);
    if (patch.showSemanticBands !== undefined) setShowSemanticBands(patch.showSemanticBands);
    if (patch.showOccupancyReserves !== undefined) {
      setShowOccupancyReserves(patch.showOccupancyReserves);
    }
    if (patch.showBaseboardHighlight !== undefined) {
      setShowBaseboardHighlight(patch.showBaseboardHighlight);
    }
    if (patch.grainIntensity !== undefined) setGrainIntensity(patch.grainIntensity);
    if (patch.seamOpacityScale !== undefined) setSeamOpacityScale(patch.seamOpacityScale);
    if (patch.seedOffset !== undefined) setSeedOffset(patch.seedOffset);
    if (patch.lightingPresetId || patch.shaderMode) {
      let nextLighting = lightingConfig;
      if (patch.lightingPresetId) {
        nextLighting = applyLightingPreset(nextLighting, patch.lightingPresetId);
      }
      if (patch.shaderMode) {
        nextLighting = { ...nextLighting, shaderMode: patch.shaderMode };
      }
      onLightingConfigChange(nextLighting);
    }
    if (patch.activePackId) {
      onActivePackChange(patch.activePackId);
    }
    if (patch.styleId) {
      const record: dioramaStyles.StyleOverrideRecord = {
        styleId: patch.styleId,
        ...(patch.styleOverride ? { styleOverride: patch.styleOverride } : {}),
        updatedAt: Date.now(),
      };
      setLotStyleOverrides((prev) => ({ ...prev, [targetPresetId]: record }));
      void studioStyleOverrideStore.setLotStyle(targetPresetId, patch.styleId, patch.styleOverride);
    }
    if (patch.blueprintOverrides) {
      setRoomOverridesByPreset((prev) => ({
        ...prev,
        [targetPresetId]: {
          ...(prev[targetPresetId] ?? {}),
          ...patch.blueprintOverrides,
        },
      }));
    }
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.8);
    showExportToast('Loaded room configuration into workbench.');
  };

  const handleResetView = () => {
    setCameraAngle('SE');
    setZoom(1.0);
    setOrbit({ yaw: 0, pitch: 0 });
  };

  const handleCycleShaderMode = () => {
    const idx = SHADER_MODE_OPTIONS.findIndex((m) => m.id === lightingConfig.shaderMode);
    const next = SHADER_MODE_OPTIONS[(idx + 1) % SHADER_MODE_OPTIONS.length];
    onLightingConfigChange({ ...lightingConfig, shaderMode: next.id });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: orbit.yaw,
      pitch: orbit.pitch,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) >= 6) {
        d.moved = true;
      }
      setOrbit({
        yaw: d.yaw - dx * 0.42,
        pitch: Math.max(-22, Math.min(32, d.pitch + dy * 0.28)),
      });
      return;
    }
    // Live 3D mesh hover highlight while in Blueprint Mode
    if (blueprintActive && engineRef.current && hostRef.current) {
      const rect = hostRef.current.getBoundingClientRect();
      const hitSlot = engineRef.current.pickBlueprintSlotAt(
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      setHoveredSlotId((prev) => (prev === hitSlot ? prev : hitSlot));
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    // Tap without drag in Blueprint Mode picks the clicked 3D sub-mesh directly
    if (d && !d.moved && blueprintActive && engineRef.current && hostRef.current) {
      const rect = hostRef.current.getBoundingClientRect();
      const hitSlot = engineRef.current.pickBlueprintSlotAt(
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      handleSelectBlueprintSlot(hitSlot);
    }
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((prev) => Math.max(0.55, Math.min(2.1, Number((prev + delta).toFixed(2)))));
  };

  return (
    <div
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#0A1313]"
      data-testid="rooms-workbench"
    >
      {/* Left Rail: Focused Room & Multi-Room Composite Selector */}
      <aside className="w-full lg:w-[258px] shrink-0 bg-[#0E1819] border-b lg:border-b-0 lg:border-r border-[#1E3130] overflow-y-auto p-3.5 space-y-4">
        <section className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8FA8A7] px-1">
            Standalone Modules
          </h2>
          <div className="space-y-1">
            {ROOM_SPECIMEN_OPTIONS.filter((opt) => !opt.isComposite).map((opt) => {
              const active = opt.id === presetId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.7);
                    setPresetId(opt.id);
                    setOrbit({ yaw: 0, pitch: 0 });
                  }}
                  data-testid={`room-preset-${opt.id}`}
                  aria-pressed={active}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4603A]/16 border-[#D4603A]/70 text-[#FFF5EA]'
                      : 'bg-transparent border-transparent text-[#B7CBC9] hover:bg-[#142324] hover:border-[#243B3A]'
                  }`}
                >
                  <div className="text-[12.5px] font-semibold leading-snug">{opt.label}</div>
                  <div
                    className={`text-[10.5px] leading-snug ${
                      active ? 'text-[#F0B493]' : 'text-[#738F8D]'
                    }`}
                  >
                    {opt.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="h-px bg-[#1C2F2E]" />

        <section className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8FA8A7] px-1">
            Multi-Room Composites
          </h2>
          <div className="space-y-1">
            {ROOM_SPECIMEN_OPTIONS.filter((opt) => opt.isComposite).map((opt) => {
              const active = opt.id === presetId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.7);
                    setPresetId(opt.id);
                    setOrbit({ yaw: 0, pitch: 0 });
                  }}
                  data-testid={`room-preset-${opt.id}`}
                  aria-pressed={active}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#52B3A6]/18 border-[#52B3A6]/70 text-[#FFF5EA]'
                      : 'bg-transparent border-transparent text-[#B7CBC9] hover:bg-[#142324] hover:border-[#243B3A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold leading-snug truncate">
                      {opt.label}
                    </span>
                    {opt.roomCount && (
                      <span
                        className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          active
                            ? 'bg-[#52B3A6]/25 text-[#CFEBE6]'
                            : 'bg-[#162728] text-[#7E9C9A]'
                        }`}
                      >
                        {opt.roomCount}R
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[10.5px] leading-snug ${
                      active ? 'text-[#9CD4CC]' : 'text-[#738F8D]'
                    }`}
                  >
                    {opt.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="h-px bg-[#1C2F2E]" />

        {/* Footprint & View Mode */}
        <section className="space-y-3 px-1">
          {specimen.option.supportsCustomFootprint && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8FA8A7]">
                Footprint
              </div>
              <div className="grid grid-cols-3 gap-1">
                {FOOTPRINT_OPTIONS.map((fp) => {
                  const active = footprint === fp;
                  return (
                    <button
                      key={fp}
                      type="button"
                      onClick={() => {
                        unlockStudioAudio();
                        playStudioSfx('key_tick', 0.65);
                        setFootprint(fp);
                      }}
                      data-testid={`room-footprint-${fp}`}
                      className={`py-1.5 rounded-md border text-[11px] font-mono transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#D4603A] border-[#E07955] text-[#FFF8F0]'
                          : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
                      }`}
                    >
                      {fp}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                unlockStudioAudio();
                playStudioSfx('switch_mode', 0.7);
                setCutawayEnabled((v) => !v);
              }}
              data-testid="toggle-cutaway"
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer ${
                cutawayEnabled
                  ? 'bg-[#52B3A6]/14 border-[#52B3A6]/55 text-[#CFEBE6]'
                  : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {cutawayEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                Wall Cutaway
              </span>
              <span className="font-mono text-[10px]">{cutawayEnabled ? 'On' : 'Full'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                unlockStudioAudio();
                playStudioSfx('key_tick', 0.7);
                setShowSubGrid((v) => !v);
              }}
              data-testid="toggle-subgrid"
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer ${
                showSubGrid
                  ? 'bg-[#52B3A6]/14 border-[#52B3A6]/55 text-[#CFEBE6]'
                  : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Grid3x3 className="w-3.5 h-3.5" />
                0.5T Wall Grid
              </span>
              <span className="font-mono text-[10px]">{showSubGrid ? 'On' : 'Off'}</span>
            </button>

            {showSubGrid && (
              <div className="pl-2 pt-1 space-y-1.5 text-[11px] text-[#B7CBC9]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSemanticBands}
                    onChange={(e) => setShowSemanticBands(e.target.checked)}
                    className="accent-[#52B3A6]"
                  />
                  <span>Semantic Bands (0–7)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showOccupancyReserves}
                    onChange={(e) => setShowOccupancyReserves(e.target.checked)}
                    className="accent-[#E5A761]"
                  />
                  <span>Window / Arch Reserves</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBaseboardHighlight}
                    onChange={(e) => setShowBaseboardHighlight(e.target.checked)}
                    className="accent-[#D4603A]"
                  />
                  <span>Baseboard Band (Row 0)</span>
                </label>
              </div>
            )}
          </div>
        </section>
      </aside>

      {/* Center Stage: Dominant 3D Viewport */}
      <main
        className={`relative flex-1 min-h-[360px] flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#18292A_0%,#0B1516_68%,#070D0E_100%)] ${
          isDragging
            ? 'cursor-grabbing'
            : blueprintActive && hoveredSlotId
              ? 'cursor-pointer'
              : 'cursor-grab'
        }`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerEnd}
        onPointerCancel={handleStagePointerEnd}
        onPointerLeave={() => {
          if (blueprintActive && !dragRef.current) setHoveredSlotId(null);
        }}
        onWheel={handleStageWheel}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(130,175,172,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(130,175,172,0.18) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div ref={hostRef} className="absolute inset-0" />

        {/* Unboxed minimal title */}
        <div className="pointer-events-none absolute top-4 left-5 z-10">
          <h1 className="font-serif text-[20px] leading-tight text-[#F7F1E5] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
            {specimen.option.label}
          </h1>
          <div className="text-[11px] text-[#9BB4B2] mt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
            {specimen.option.subtitle} · {evaluatedRig.presetLabel}
            {blueprintActive ? ' · Blueprint Explode' : ''}
          </div>
        </div>

        {/* Top-Right Export Center Action */}
        <div
          className="absolute top-4 right-5 z-30 flex items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            data-testid="open-rooms-export-center"
            onClick={() => {
              unlockStudioAudio();
              playStudioSfx('switch_mode', 0.75);
              setExportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] border border-[#E8855E]/70 text-[11.5px] font-semibold text-[#FFF8F0] shadow-[0_6px_18px_rgba(0,0,0,0.42)] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Center</span>
          </button>
        </div>

        {/* Floating Export Confirmation Toast */}
        {exportToast && (
          <div
            role="status"
            data-testid="rooms-export-toast"
            className="pointer-events-none absolute top-16 right-5 z-40 px-3 py-1.5 rounded-lg bg-[#0D1A1B]/95 border border-[#52B3A6]/60 text-[11.5px] font-medium text-[#D8F5EF] shadow-xl"
          >
            {exportToast}
          </div>
        )}

        {/* Exploded-View Blueprint Two-Rail Callouts & Elbow Leader Lines */}
        {blueprintActive && (
          <BlueprintOverlay
            domain="room"
            slots={blueprintSlots}
            anchors={projectedAnchors}
            hoveredSlotId={hoveredSlotId}
            selectedSlotId={selectedSlotId}
            onHoverSlot={setHoveredSlotId}
            onSelectSlot={handleSelectBlueprintSlot}
            textureConfig={textureConfig}
            activePackId={activePackId}
            swatchOverrides={swatchOverrides}
          />
        )}

        {/* Quiet orbit hint */}
        {!blueprintActive && (
          <div className="pointer-events-none absolute bottom-[64px] left-5 z-10 text-[10.5px] font-mono text-[#7E9A98]/80">
            Drag to orbit · Scroll to zoom
          </div>
        )}

        {/* Streamlined Bottom Stage Bar + Blueprint Explode Slider */}
        <div
          className="pointer-events-none absolute bottom-3.5 inset-x-0 z-30 flex flex-col items-center gap-2 px-3"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {blueprintActive && (
            <BlueprintExplodeBar
              explodePercent={explodePercent}
              onChangeExplodePercent={setExplodePercent}
              slotCount={blueprintSlots.length}
              modifiedCount={modifiedSlotCount}
              onResetAllOverrides={handleResetAllOverrides}
            />
          )}

          <DioramaStageBar
            cameraAngle={cameraAngle}
            onCameraAngleChange={(angle) => {
              setCameraAngle(angle);
              setOrbit({ yaw: 0, pitch: 0 });
            }}
            zoom={zoom}
            onZoomChange={setZoom}
            onResetView={handleResetView}
            activePresetId={lightingConfig.presetId}
            onSelectPreset={(id) =>
              onLightingConfigChange(applyLightingPreset(lightingConfig, id))
            }
            shaderMode={lightingConfig.shaderMode}
            onCycleShaderMode={handleCycleShaderMode}
            extraControls={
              <>
                <button
                  type="button"
                  onClick={() => setShowSubGrid((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[10.5px] font-mono transition-colors cursor-pointer ${
                    showSubGrid
                      ? 'bg-[#52B3A6]/20 border-[#52B3A6]/65 text-[#D4F3ED]'
                      : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
                  }`}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setCutawayEnabled((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[10.5px] font-mono transition-colors cursor-pointer ${
                    cutawayEnabled
                      ? 'bg-[#E5A761]/18 border-[#E5A761]/60 text-[#F6D3A3]'
                      : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
                  }`}
                >
                  Cutaway
                </button>
                <button
                  type="button"
                  data-testid="toggle-blueprint"
                  aria-pressed={blueprintActive}
                  onClick={handleToggleBlueprint}
                  title="Toggle Exploded-View Blueprint Material Inspector"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-mono transition-colors cursor-pointer ${
                    blueprintActive
                      ? 'bg-[#D4603A] border-[#E8855E] text-[#FFF8F0]'
                      : 'bg-[#0A1313] border-[#1E3130] text-[#B6CCC9] hover:text-[#FFF8F0] hover:border-[#D4603A]/70'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Blueprint</span>
                </button>
              </>
            }
          />
        </div>
      </main>

      {/* Right Inspector: Clean 3-Tab Panel */}
      <aside className="w-full lg:w-[300px] shrink-0 bg-[#0E1819] border-t lg:border-t-0 lg:border-l border-[#1E3130] flex flex-col overflow-hidden">
        <div
          className="grid grid-cols-3 border-b border-[#1E3130] bg-[#0B1415] shrink-0"
          role="tablist"
          aria-label="Room Inspector Tabs"
        >
          {(
            [
              { id: 'lighting', label: 'Light & Shader' },
              { id: 'materials', label: 'Materials' },
              { id: 'details', label: 'Details' },
            ] as const
          ).map((tab) => {
            const active = inspectorTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`room-tab-${tab.id}`}
                onClick={() => {
                  unlockStudioAudio();
                  playStudioSfx('key_tick', 0.65);
                  setInspectorTab(tab.id);
                }}
                className={`py-2.5 px-1 text-[11px] font-semibold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D4603A] text-[#FFF4E8] bg-[#122021]'
                    : 'border-transparent text-[#7E9896] hover:text-[#DCE6E4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {inspectorTab === 'lighting' && (
            <UnifiedLightingPanel
              config={lightingConfig}
              onChange={onLightingConfigChange}
            />
          )}

          {inspectorTab === 'materials' && (
            <div className="space-y-4">
              <StylePresetPanel
                targetLabel={specimen.option.label}
                targetScope="lot"
                activeStyleId={activeLotStyleId}
                defaultStyleId={dioramaStyles.DEFAULT_STYLE_PRESET_ID}
                styleOverride={activeLotStyleOverride}
                hasPersistedOverride={Boolean(activeLotStyleRecord)}
                onSelectStyle={handleSelectLotStyle}
                onResetToDefault={handleResetLotStyle}
                testIdPrefix="rooms-style-preset"
              />

              {/* Active Style Pack Selector + Deep Link to Swatches Tab */}
              <section className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="rooms-active-pack-select"
                    className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]"
                  >
                    Active Style Pack
                  </label>
                  <button
                    type="button"
                    data-testid="rooms-manage-in-swatches"
                    onClick={() =>
                      onManageInSwatches(
                        selectedBlueprintSlot?.swatchId ?? blueprintSlots[0]?.swatchId
                      )
                    }
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#E58A63] hover:text-[#FFB38E] transition-colors cursor-pointer"
                  >
                    <span>Manage in Swatches</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                <select
                  id="rooms-active-pack-select"
                  data-testid="rooms-style-pack-select"
                  value={activePackId}
                  onChange={(e) => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.65);
                    onActivePackChange(e.target.value as StylePackId);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0A1313] border border-[#243B3A] text-[11.5px] font-medium text-[#F5EFE2] focus:outline-none focus:border-[#E07955] cursor-pointer"
                >
                  {stylePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.name}
                    </option>
                  ))}
                </select>
              </section>

              <div className="h-px bg-[#1C2F2E]" />

              {/* Focused Blueprint Component Slot Swatch Editor */}
              {selectedBlueprintSlot && (
                <>
                  <BlueprintMaterialsInspector
                    domain="room"
                    slot={selectedBlueprintSlot}
                    allSlots={blueprintSlots}
                    activePackId={activePackId}
                    swatchOverrides={swatchOverrides}
                    applyToAllMatching={applyToAllMatching}
                    onToggleApplyToAllMatching={setApplyToAllMatching}
                    onSelectSwatch={handleSelectBlueprintSwatch}
                    onChangeProcedural={handleChangeSlotProcedural}
                    onResetSlot={handleResetBlueprintSlot}
                    onDeselectSlot={() => setSelectedSlotId(null)}
                    onManageInSwatches={onManageInSwatches}
                    textureConfig={textureConfig}
                  />
                  <div className="h-px bg-[#1C2F2E]" />
                </>
              )}

              <section className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                  Procedural Finish
                </div>
                <StudioSlider
                  compact
                  tone="teal"
                  label="Brush Grain"
                  value={grainIntensity}
                  defaultValue={1.0}
                  min={0.3}
                  max={1.7}
                  step={0.05}
                  formatValue={(v) => `${v.toFixed(2)}×`}
                  onChange={setGrainIntensity}
                />
                <StudioSlider
                  compact
                  tone="teal"
                  label="Seam Contrast"
                  value={seamOpacityScale}
                  defaultValue={1.0}
                  min={0.25}
                  max={1.55}
                  step={0.05}
                  formatValue={(v) => `${v.toFixed(2)}×`}
                  onChange={setSeamOpacityScale}
                />
                <StudioSlider
                  compact
                  tone="warm"
                  label="Brush Seed"
                  value={seedOffset}
                  defaultValue={0}
                  min={0}
                  max={12}
                  step={1}
                  formatValue={(v) => `#${v}`}
                  onChange={setSeedOffset}
                />
              </section>

              <div className="h-px bg-[#1C2F2E]" />

              <section className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                  <span>Active Swatches</span>
                  <span className="font-mono text-[10px] text-[#738F8D]">
                    {blueprintSlots.length}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {blueprintSlots.map((slot) => {
                    const isSelected = slot.slotId === selectedSlotId;
                    const isModified = slot.swatchId !== slot.defaultSwatchId;
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        onClick={() => {
                          if (!blueprintActive) setBlueprintActive(true);
                          setSelectedSlotId(isSelected ? null : slot.slotId);
                        }}
                        className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#172829] border-[#E07955]'
                            : 'bg-[#0A1313] border-[#1E3130] hover:border-[#345452]'
                        }`}
                      >
                        <BlueprintSwatchThumb
                          domain="room"
                          swatchId={slot.swatchId}
                          activePackId={activePackId}
                          swatchOverrides={swatchOverrides}
                          size={34}
                          textureConfig={textureConfig}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11.5px] font-medium text-[#EAE4D6] truncate">
                              {slot.label}
                            </span>
                            {isModified && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#E07955] shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] text-[#738F8D] truncate">
                            {getBlueprintSwatchDisplayName('room', slot.swatchId, activePackId)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {blueprintSlots.length === 0 &&
                    specimen.activeMaterialSlots.map((slotId) => (
                      <MaterialSlotSwatchPreview
                        key={slotId}
                        slotId={slotId}
                        textureConfig={textureConfig}
                      />
                    ))}
                </div>
              </section>
            </div>
          )}

          {inspectorTab === 'details' && (
            <div className="space-y-4">
              <p className="text-[12px] leading-relaxed text-[#B6CAC8]">
                {specimen.option.description}
              </p>

              <dl className="divide-y divide-[#1A2C2B] border-y border-[#1A2C2B] text-[11.5px]">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Structure</dt>
                  <dd className="text-[#F0E8DA] font-medium text-right">
                    {specimen.option.wallStructureLabel}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Footprint</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {specimen.metrics.boundsWidth}×{specimen.metrics.boundsHeight}T
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Floor Tiles</dt>
                  <dd className="text-[#F0E8DA] font-mono">{specimen.metrics.floorTiles}</dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Wall Segments</dt>
                  <dd className="text-[#F0E8DA] font-mono">{specimen.metrics.wallSegments}</dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Windows / Sconces</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {specimen.metrics.windows} / {specimen.metrics.sconces}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Triangles</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {specimen.metrics.triangles.toLocaleString()}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Ink Segments</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {specimen.metrics.inkSegments.toLocaleString()}
                  </dd>
                </div>
              </dl>

              {/* Direct Export Center Trigger */}
              <button
                type="button"
                data-testid="rooms-details-open-export"
                onClick={() => {
                  unlockStudioAudio();
                  playStudioSfx('switch_mode', 0.75);
                  setExportOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-[12px] font-semibold text-[#FFF8F0] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Open Export Center</span>
              </button>

              {/* Collapsible Config JSON */}
              <div className="rounded-lg border border-[#1E3130] bg-[#0A1313] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setJsonExpanded((v) => !v)}
                  className="w-full px-3 py-2 flex items-center justify-between text-[11.5px] font-medium text-[#B7CBC9] hover:text-[#F7F1E5] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {jsonExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    View / Copy JSON
                  </span>
                </button>
                {jsonExpanded && (
                  <div className="border-t border-[#1A2C2B] p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      data-testid="copy-room-json"
                      className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#132223] border border-[#26403E] text-[11px] font-medium text-[#EAE4D6] hover:border-[#D4603A]/70 cursor-pointer"
                    >
                      {copiedJson ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#52B3A6]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#E5A761]" />
                          <span>Copy Config JSON</span>
                        </>
                      )}
                    </button>
                    <pre className="p-2 rounded bg-[#070E0E] text-[10px] leading-relaxed font-mono text-[#9BB7B5] overflow-x-auto max-h-[210px] overflow-y-auto">
                      {configJson}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      <DioramaExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        domain="rooms"
        assetLabel={specimen.option.label}
        assetSubtitle={`${specimen.metrics.boundsWidth}×${specimen.metrics.boundsHeight}T · ${evaluatedRig.presetLabel}`}
        activePackName={activePack.name}
        slotCount={blueprintSlots.length}
        modifiedSlotCount={modifiedSlotCount}
        catalogCountLabel={`${ROOM_SPECIMEN_OPTIONS.length} room & multi-room composite archetypes`}
        onDownloadStarterKitZip={handleDownloadStarterKitZip}
        onCopyIntegrationGuide={handleCopyIntegrationGuide}
        onDownloadSnapshotPng={handleDownloadSnapshotPng}
        onDownloadTransparentPng={handleDownloadTransparentPng}
        onOpenCutoutCleanup={handleOpenCutoutCleanup}
        onDownloadTurnaroundPng={handleDownloadTurnaroundPng}
        onDownloadObjMesh={handleDownloadObjMesh}
        onDownloadConfigJson={handleDownloadConfigJson}
        onCopyConfigJson={handleCopyJson}
        onDownloadTsPreset={handleDownloadTsPreset}
        onDownloadBlueprintOverridesJson={handleDownloadBlueprintOverridesJson}
        onCopyBlueprintOverridesJson={handleCopyBlueprintOverridesJson}
        onDownloadStylePackJson={handleDownloadStylePackJson}
        onDownloadCatalogManifestJson={handleDownloadCatalogManifestJson}
        onDownloadSystemUpdateZip={handleDownloadSystemUpdateZip}
        onCopySystemUpdateGuide={handleCopySystemUpdateGuide}
        onImportJson={handleImportRoomJson}
      />

      <CutoutCleanupModal
        isOpen={cutoutOpen}
        onClose={() => setCutoutOpen(false)}
        sourceDataUrl={cutoutSourceUrl}
        assetLabel={specimen.option.label}
        filenameBase={slugifyAssetFilename(specimen.option.id)}
        styleId={activeLotStyleId}
      />
    </div>
  );
};
