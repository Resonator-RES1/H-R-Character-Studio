import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Layers,
  RotateCw,
  Search,
} from 'lucide-react';
import { dioramaPlacement, dioramaStyles, dioramaSwatches } from '../diorama-core';
import type {
  PropMaterialId,
  TexturePackConfig,
} from '../diorama-core/dioramaMaterials';
import type {
  StylePackId,
  SwatchOverridesRecord,
} from '../diorama-core/swatches';
import type {
  MountDomain,
  WindZoneId,
} from '../diorama-core/dioramaSim/dioramaPlacement';
import type { CameraAngle, LotRotation } from '../diorama-core/dioramaSpatial/types';
import { playStudioSfx, unlockStudioAudio } from '../shell';
import {
  BlueprintExplodeBar,
  BlueprintMaterialsInspector,
  BlueprintOverlay,
  BlueprintSwatchThumb,
  applySlotSwatchOverride,
  countModifiedBlueprintSlots,
  getBlueprintSwatchDisplayName,
  resetBlueprintSlot,
  resolvePropBlueprintSlots,
  type BlueprintProceduralOverride,
  type BlueprintSlotOverridesMap,
  type ProjectedBlueprintAnchor,
} from './dioramaBlueprint';
import {
  SHADER_MODE_OPTIONS,
  applyLightingPreset,
  evaluateUnifiedLightingRig,
  type UnifiedLightingShaderConfig,
} from './dioramaLogic/dioramaShaderSystem';
import {
  buildPropConfigJson,
  buildPropSpecimenInputs,
  buildUnifiedPropCatalog,
  filterPropCatalog,
  type PedestalKind,
  type PropCatalogCategory,
  type PropDomainFilter,
  type SurfacePedestalMode,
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
  buildPropTsModule,
  buildPropsCatalogManifestJson,
  buildStylePackExportJson,
  downloadDataUrlPng,
  downloadDioramaSystemUpdateZip,
  downloadPropStarterKitZip,
  exportSmartPropSpecimenToObj,
  parseImportedPropConfig,
  slugifyAssetFilename,
  triggerFileDownload,
  type PropExportSnapshot,
} from './dioramaExport';
import { DioramaStageBar } from './DioramaStageBar';
import { StylePresetPanel } from './StylePresetPanel';
import { UnifiedLightingPanel } from './UnifiedLightingPanel';

const CATEGORY_OPTIONS: readonly { id: PropCatalogCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'smart', label: 'Smart' },
  { id: 'decor', label: 'Decor' },
  { id: 'foliage', label: 'Foliage' },
];

const DOMAIN_OPTIONS: readonly { id: PropDomainFilter; label: string }[] = [
  { id: 'ALL', label: 'All Mounts' },
  { id: 'FLOOR_CELL', label: 'Floor' },
  { id: 'WALL_CELL', label: 'Wall 0.5T' },
  { id: 'SURFACE_SLOT', label: 'Surface' },
  { id: 'BEAM_OR_RIB', label: 'Beam' },
  { id: 'FLOOR_DECAL', label: 'Decal' },
];

const WIND_TIERS: readonly { id: WindZoneId; label: string; mult: string }[] = [
  { id: 'indoor', label: 'Indoor', mult: '0.35×' },
  { id: 'glasshouse', label: 'Glass', mult: '0.65×' },
  { id: 'patio', label: 'Patio', mult: '1.0×' },
];

const PEDESTAL_LABELS: Record<PedestalKind, string> = {
  floor_plinth: 'Oak & Stone Floor Plinth',
  wall_swatch: '0.5T Plaster Wall Swatch',
  surface_counter: 'Walnut Tabletop Plinth',
  overhead_beam: 'Overhead Timber Beam',
};

const DOMAIN_SHORT_LABELS: Record<MountDomain, string> = {
  FLOOR_CELL: 'Floor',
  FLOOR_DECAL: 'Decal',
  WALL_CELL: 'Wall',
  SURFACE_SLOT: 'Surface',
  BEAM_OR_RIB: 'Beam',
};

type InspectorTabId = 'lighting' | 'materials' | 'details';

interface PropsWorkbenchProps {
  lightingConfig: UnifiedLightingShaderConfig;
  onLightingConfigChange: (next: UnifiedLightingShaderConfig) => void;
  activePackId: StylePackId;
  onActivePackChange: (next: StylePackId) => void;
  swatchOverrides: SwatchOverridesRecord;
  onManageInSwatches: (swatchId?: string) => void;
}

/**
 * Props & Assets Workbench (`src/dioramaUi/PropsWorkbench.tsx`)
 * Clean, stage-dominant @pixi/3d prop inspection viewport sharing the unified
 * Lighting & Shader System and Swatch Registry with RoomsWorkbench.
 */
export const PropsWorkbench: React.FC<PropsWorkbenchProps> = ({
  lightingConfig,
  onLightingConfigChange,
  activePackId,
  onActivePackChange,
  swatchOverrides,
  onManageInSwatches,
}) => {
  const catalog = useMemo(() => buildUnifiedPropCatalog(), []);
  const stylePacks = useMemo(() => dioramaSwatches.getStylePacks(), []);
  const activePack = useMemo(
    () => dioramaSwatches.getStylePack(activePackId),
    [activePackId]
  );
  const activePackSwatches = useMemo(
    () => dioramaSwatches.getSwatchesByCategory('all', activePackId, swatchOverrides),
    [activePackId, swatchOverrides]
  );

  const [category, setCategory] = useState<PropCatalogCategory>('all');
  const [domainFilter, setDomainFilter] = useState<PropDomainFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedUid, setSelectedUid] = useState<string>('decor:artisan_espresso_unit');

  const [cameraAngle, setCameraAngle] = useState<CameraAngle>('SE');
  const [propRotation, setPropRotation] = useState<LotRotation>(0);
  const [zoom, setZoom] = useState<number>(1.0);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  const [windZone, setWindZone] = useState<WindZoneId>('glasshouse');
  const [showPedestal, setShowPedestal] = useState<boolean>(true);
  const [surfacePedestalMode, setSurfacePedestalMode] =
    useState<SurfacePedestalMode>('compact_plinth');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [activeAnimHandles, setActiveAnimHandles] = useState<number>(0);

  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('lighting');
  const [inspectedSwatchId, setInspectedSwatchId] = useState<string>('metal.brass_antique');
  const [jsonExpanded, setJsonExpanded] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Exploded-View Blueprint Mode state (overrides preserved per prop UID on exit)
  const [blueprintActive, setBlueprintActive] = useState<boolean>(false);
  const [explodePercent, setExplodePercent] = useState<number>(65);
  const [propOverridesByUid, setPropOverridesByUid] = useState<
    Record<string, BlueprintSlotOverridesMap>
  >({});
  const [discoveredPropKeys, setDiscoveredPropKeys] = useState<PropMaterialId[]>([]);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [projectedAnchors, setProjectedAnchors] = useState<ProjectedBlueprintAnchor[]>([]);
  const [applyToAllMatching, setApplyToAllMatching] = useState<boolean>(false);

  // Per-prop configurable Studio Art Style overrides (persisted in IndexedDB)
  const [propStyleOverrides, setPropStyleOverrides] = useState<
    Record<string, dioramaStyles.StyleOverrideRecord>
  >({});
  const [cutoutOpen, setCutoutOpen] = useState<boolean>(false);
  const [cutoutSourceUrl, setCutoutSourceUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void studioStyleOverrideStore.hydrate().then((snap) => {
      if (active) setPropStyleOverrides(snap.propOverrides);
    });
    return () => {
      active = false;
    };
  }, []);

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

  const filteredCatalog = useMemo(
    () => filterPropCatalog(catalog, category, domainFilter, searchQuery),
    [catalog, category, domainFilter, searchQuery]
  );

  const selectedItem = useMemo(
    () => catalog.find((c) => c.uid === selectedUid) ?? catalog[0],
    [catalog, selectedUid]
  );

  const activePropStyleRecord = propStyleOverrides[selectedItem.uid];
  const defaultPropStyleId = selectedItem.styleId;
  const activePropStyleId: dioramaStyles.StudioArtStyleId =
    activePropStyleRecord?.styleId ?? defaultPropStyleId;
  const activePropStyleOverride =
    activePropStyleRecord?.styleOverride ?? selectedItem.styleOverride;

  const textureConfig = useMemo<Required<TexturePackConfig>>(
    () => ({
      tileSize: 256,
      seedOffset: 0,
      seamOpacityScale: 1.0,
      grainIntensity: 1.0,
      toonBands: lightingConfig.toonBands,
      shaderMode: lightingConfig.shaderMode,
      roughnessScale: lightingConfig.roughnessScale,
      rimScale: lightingConfig.rimScale,
    }),
    [
      lightingConfig.toonBands,
      lightingConfig.shaderMode,
      lightingConfig.roughnessScale,
      lightingConfig.rimScale,
    ]
  );

  const textureConfigKey = useMemo(
    () =>
      [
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

  const specimenInputs = useMemo(
    () =>
      buildPropSpecimenInputs(
        selectedItem,
        windZone,
        propRotation,
        surfacePedestalMode,
        {
          styleId: activePropStyleId,
          styleOverride: activePropStyleOverride,
        }
      ),
    [selectedItem, windZone, propRotation, surfacePedestalMode, activePropStyleId, activePropStyleOverride]
  );

  const currentPropOverrides = propOverridesByUid[selectedItem.uid] ?? {};

  const effectivePropMaterials = useMemo<readonly PropMaterialId[]>(
    () => (discoveredPropKeys.length > 0 ? discoveredPropKeys : selectedItem.materials),
    [discoveredPropKeys, selectedItem.materials]
  );

  const blueprintSlots = useMemo(
    () => resolvePropBlueprintSlots(selectedItem.id, effectivePropMaterials, currentPropOverrides),
    [selectedItem.id, effectivePropMaterials, currentPropOverrides]
  );

  const modifiedSlotCount = useMemo(
    () => countModifiedBlueprintSlots(blueprintSlots),
    [blueprintSlots]
  );

  const selectedBlueprintSlot = useMemo(
    () => blueprintSlots.find((s) => s.slotId === selectedSlotId) ?? null,
    [blueprintSlots, selectedSlotId]
  );

  const activeInspectedSwatch = useMemo(
    () =>
      dioramaSwatches.getSwatch(inspectedSwatchId, activePackId, swatchOverrides) ??
      activePackSwatches[0],
    [inspectedSwatchId, activePackId, swatchOverrides, activePackSwatches]
  );

  const usedCanonicalSwatchIds = useMemo(() => {
    const ids = new Set<string>();
    for (const slot of blueprintSlots) {
      ids.add(dioramaSwatches.resolveLegacySwatchId(slot.swatchId, activePackId));
    }
    return ids;
  }, [blueprintSlots, activePackId]);

  const configJson = useMemo(
    () =>
      buildPropConfigJson({
        item: selectedItem,
        pedestalKind: specimenInputs.pedestalKind,
        windZone,
        cameraAngle,
        propRotation,
        lighting: evaluatedRig,
        activeSwatchId: activeInspectedSwatch?.id ?? inspectedSwatchId,
        blueprintSlots,
        styleId: activePropStyleId,
        styleOverride: activePropStyleOverride,
      }),
    [
      selectedItem,
      specimenInputs.pedestalKind,
      windZone,
      cameraAngle,
      propRotation,
      evaluatedRig,
      activeInspectedSwatch,
      inspectedSwatchId,
      blueprintSlots,
      activePropStyleId,
      activePropStyleOverride,
    ]
  );

  const propExportSnapshot = useMemo<PropExportSnapshot>(
    () => ({
      item: selectedItem,
      pedestalKind: specimenInputs.pedestalKind,
      windZone,
      cameraAngle,
      propRotation,
      lightingConfig,
      evaluatedRig,
      activePackId,
      swatchOverrides,
      activeSwatchId: activeInspectedSwatch?.id ?? inspectedSwatchId,
      blueprintSlots,
      styleId: activePropStyleId,
      ...(activePropStyleOverride ? { styleOverride: activePropStyleOverride } : {}),
    }),
    [
      selectedItem,
      specimenInputs.pedestalKind,
      windZone,
      cameraAngle,
      propRotation,
      lightingConfig,
      evaluatedRig,
      activePackId,
      swatchOverrides,
      activeInspectedSwatch,
      inspectedSwatchId,
      blueprintSlots,
      activePropStyleId,
      activePropStyleOverride,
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

  // Sync primary swatch hint when selecting a new prop or blueprint slot
  useEffect(() => {
    if (selectedBlueprintSlot) {
      setInspectedSwatchId(
        dioramaSwatches.resolveLegacySwatchId(selectedBlueprintSlot.swatchId, activePackId)
      );
    } else if (selectedItem.materials.length > 0) {
      const canonicalDefault = dioramaSwatches.resolveLegacySwatchId(
        selectedItem.materials[0],
        activePackId
      );
      setInspectedSwatchId(canonicalDefault);
    }
  }, [selectedItem, selectedBlueprintSlot, activePackId]);

  // Mount & StrictMode-safe dispose of isolated @pixi/3d stage
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let instance: DioramaViewportInstance | null = null;
    const initPromise = createDioramaViewportEngine(host, {
      testId: 'props-stage-canvas',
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
        console.error('[PropsWorkbench] Failed to initialize 3D stage:', err);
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

  // Sync tight hero camera + interactive drag-to-orbit
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setCamera({
      angle: cameraAngle,
      zoom,
      focusWorld: specimenInputs.cameraFocusWorld,
      tileHalfW: specimenInputs.heroTileHalfW,
      yawOffsetDeg: orbit.yaw,
      pitchOffsetDeg: orbit.pitch,
    });
  }, [engineReady, cameraAngle, zoom, orbit, specimenInputs]);

  // Sync unified lighting & shader rig
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setUnifiedLighting(evaluatedRig);
  }, [engineReady, evaluatedRig]);

  // Sync ink outline toggle without rebuilding meshes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setInkLinesVisible(lightingConfig.showInkLines);
  }, [engineReady, lightingConfig.showInkLines]);

  // Sync active per-prop Studio Art Style preset ink color & metadata
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setStylePreset(activePropStyleId, activePropStyleOverride);
  }, [engineReady, activePropStyleId, activePropStyleOverride]);

  // Sync shader mode & surface response changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    if (lastAppliedTextureKeyRef.current === textureConfigKey) return;
    lastAppliedTextureKeyRef.current = textureConfigKey;
    engine.setTexturePackConfig(textureConfig);
  }, [engineReady, textureConfigKey, textureConfig]);

  // Sync animation playback state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    engine.setAnimationPlaying(isPlaying);
  }, [engineReady, isPlaying]);

  // Mount selected prop specimen onto adaptive pedestal & discover actual rendered sub-mesh keys
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine) return;
    const handles = engine.setPropSpecimen(specimenInputs, showPedestal);
    setActiveAnimHandles(handles);
    const activeKeys = engine.getActiveSourceMaterialKeys() as PropMaterialId[];
    setDiscoveredPropKeys(activeKeys);
  }, [engineReady, specimenInputs, showPedestal]);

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
    specimenInputs,
    showPedestal,
    activePackId,
    swatchOverrides,
  ]);

  // Clear selection when switching props (overrides stay preserved per prop UID)
  useEffect(() => {
    setSelectedSlotId(null);
    setHoveredSlotId(null);
  }, [selectedItem.uid]);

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
    setInspectedSwatchId(
      dioramaSwatches.resolveLegacySwatchId(nextSwatchId, activePackId)
    );
    setPropOverridesByUid((prev) => ({
      ...prev,
      [selectedItem.uid]: applySlotSwatchOverride(
        blueprintSlots,
        prev[selectedItem.uid] ?? {},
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
    setPropOverridesByUid((prev) => ({
      ...prev,
      [selectedItem.uid]: applySlotSwatchOverride(
        blueprintSlots,
        prev[selectedItem.uid] ?? {},
        slotId,
        target.swatchId,
        { applyToAllMatching, proceduralOverride: nextProc }
      ),
    }));
  };

  const handleResetBlueprintSlot = (slotId: string) => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.65);
    setPropOverridesByUid((prev) => ({
      ...prev,
      [selectedItem.uid]: resetBlueprintSlot(prev[selectedItem.uid] ?? {}, slotId),
    }));
  };

  const handleResetAllOverrides = () => {
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.68);
    setPropOverridesByUid((prev) => {
      const next = { ...prev };
      delete next[selectedItem.uid];
      return next;
    });
  };

  const handleCopyJson = async () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    try {
      await navigator.clipboard.writeText(configJson);
      setCopiedJson(true);
      showExportToast('Copied prop config JSON to clipboard.');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const getActivePropObj = () =>
    engineRef.current?.exportActiveMeshesToObj(selectedItem.id) ??
    exportSmartPropSpecimenToObj(specimenInputs);

  const handleDownloadStarterKitZip = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const filename = downloadPropStarterKitZip(propExportSnapshot, getActivePropObj());
    showExportToast(`Downloaded ${filename}`);
  };

  const handleCopyIntegrationGuide = async () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    try {
      await navigator.clipboard.writeText(buildDioramaIntegrationPrompt('props'));
      showExportToast('Copied Props & Assets integration guide.');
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
      title: selectedItem.name,
      subtitle: `${pedestalLabel} · ${evaluatedRig.presetLabel}`,
    });
    if (!dataUrl) {
      showExportToast('Stage snapshot unavailable.');
      return;
    }
    const slug = slugifyAssetFilename(selectedItem.id);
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
    const slug = slugifyAssetFilename(selectedItem.id);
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

  const handleSelectPropStyle = (nextStyleId: dioramaStyles.StudioArtStyleId) => {
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.75);
    const record: dioramaStyles.StyleOverrideRecord = {
      styleId: nextStyleId,
      updatedAt: Date.now(),
    };
    setPropStyleOverrides((prev) => ({ ...prev, [selectedItem.uid]: record }));
    void studioStyleOverrideStore.setPropStyle(selectedItem.uid, nextStyleId);
    const preset = dioramaStyles.getStylePreset(nextStyleId);
    onLightingConfigChange({
      ...lightingConfig,
      shaderMode: preset.defaultShaderMode,
    });
    showExportToast(`Prop style set to ${preset.label}.`);
  };

  const handleResetPropStyle = () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    setPropStyleOverrides((prev) => {
      const next = { ...prev };
      delete next[selectedItem.uid];
      return next;
    });
    void studioStyleOverrideStore.resetPropStyle(selectedItem.uid);
    const defaultPreset = dioramaStyles.getStylePreset(defaultPropStyleId);
    onLightingConfigChange({
      ...lightingConfig,
      shaderMode: defaultPreset.defaultShaderMode,
    });
    showExportToast(`Reset prop style to ${defaultPreset.label}.`);
  };

  const handleDownloadTurnaroundPng = () => {
    const engine = engineRef.current;
    if (!engine) return;
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.9);
    const dataUrl = engine.captureTurnaroundDataUrl(
      (angle) => {
        engine.setCamera({
          angle,
          zoom,
          focusWorld: specimenInputs.cameraFocusWorld,
          tileHalfW: specimenInputs.heroTileHalfW,
          yawOffsetDeg: 0,
          pitchOffsetDeg: 0,
        });
      },
      () => {
        engine.setCamera({
          angle: cameraAngle,
          zoom,
          focusWorld: specimenInputs.cameraFocusWorld,
          tileHalfW: specimenInputs.heroTileHalfW,
          yawOffsetDeg: orbit.yaw,
          pitchOffsetDeg: orbit.pitch,
        });
      },
      `${selectedItem.name} — 4-Angle Turnaround`
    );
    if (!dataUrl) {
      showExportToast('4-angle turnaround unavailable.');
      return;
    }
    const slug = slugifyAssetFilename(selectedItem.id);
    downloadDataUrlPng(`${slug}-turnaround.png`, dataUrl);
    showExportToast(`Saved ${slug}-turnaround.png`);
  };

  const handleDownloadObjMesh = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const obj = getActivePropObj();
    if (!obj) {
      showExportToast('No 3D mesh geometry available for this prop.');
      return;
    }
    const slug = slugifyAssetFilename(selectedItem.id);
    triggerFileDownload(`${slug}.obj`, obj, 'text/plain;charset=utf-8');
    showExportToast(`Saved ${slug}.obj`);
  };

  const handleDownloadConfigJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(selectedItem.id);
    triggerFileDownload(`${slug}-config.json`, configJson, 'application/json');
    showExportToast(`Saved ${slug}-config.json`);
  };

  const handleDownloadTsPreset = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(selectedItem.id);
    triggerFileDownload(
      `${slug}-preset.ts`,
      buildPropTsModule(propExportSnapshot),
      'text/typescript;charset=utf-8'
    );
    showExportToast(`Saved ${slug}-preset.ts`);
  };

  const handleDownloadBlueprintOverridesJson = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const slug = slugifyAssetFilename(selectedItem.id);
    const json = buildBlueprintOverridesJson(
      'props',
      selectedItem.uid,
      selectedItem.name,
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
      'props',
      selectedItem.uid,
      selectedItem.name,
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
      'hearth-roast-props-catalog.json',
      buildPropsCatalogManifestJson(),
      'application/json'
    );
    showExportToast('Saved hearth-roast-props-catalog.json');
  };

  const handleDownloadSystemUpdateZip = () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    const filename = downloadDioramaSystemUpdateZip('props');
    showExportToast(`Downloaded ${filename}`);
  };

  const handleCopySystemUpdateGuide = async () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.75);
    try {
      await navigator.clipboard.writeText(buildDioramaSystemUpdatePrompt('props'));
      showExportToast('Copied engine update instructions.');
    } catch {
      showExportToast('Clipboard unavailable in this browser.');
    }
  };

  const handleImportPropJson = (jsonText: string) => {
    const patch = parseImportedPropConfig(jsonText);
    const targetUid = patch.uid ?? selectedItem.uid;
    if (patch.uid) {
      setSelectedUid(patch.uid);
      setOrbit({ yaw: 0, pitch: 0 });
    }
    if (patch.windZone) setWindZone(patch.windZone);
    if (patch.cameraAngle) setCameraAngle(patch.cameraAngle);
    if (patch.propRotation !== undefined) setPropRotation(patch.propRotation);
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
      setPropStyleOverrides((prev) => ({ ...prev, [targetUid]: record }));
      void studioStyleOverrideStore.setPropStyle(targetUid, patch.styleId, patch.styleOverride);
    }
    if (patch.blueprintOverrides) {
      setPropOverridesByUid((prev) => ({
        ...prev,
        [targetUid]: {
          ...(prev[targetUid] ?? {}),
          ...patch.blueprintOverrides,
        },
      }));
    }
    unlockStudioAudio();
    playStudioSfx('switch_mode', 0.8);
    showExportToast('Loaded prop configuration into workbench.');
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

  const pedestalLabel =
    specimenInputs.pedestalKind === 'surface_counter' &&
    surfacePedestalMode === 'host_counter'
      ? specimenInputs.surfaceHostLabel ?? 'Host Counter'
      : PEDESTAL_LABELS[specimenInputs.pedestalKind];

  return (
    <div
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#0A1313]"
      data-testid="props-workbench"
    >
      {/* Left Rail: Spacious Searchable Prop Catalog */}
      <aside className="w-full lg:w-[268px] shrink-0 bg-[#0E1819] border-b lg:border-b-0 lg:border-r border-[#1E3130] flex flex-col overflow-hidden">
        <div className="p-3 space-y-2.5 border-b border-[#1A2C2B] shrink-0">
          {/* Category Segmented Filter */}
          <div className="grid grid-cols-4 gap-0.5 bg-[#0A1313] border border-[#1E3130] rounded-lg p-0.5">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.65);
                    setCategory(opt.id);
                  }}
                  data-testid={`prop-cat-${opt.id}`}
                  className={`py-1 rounded text-[10.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4603A] text-[#FFF8F0]'
                      : 'text-[#8FA8A7] hover:text-[#F7F1E5]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Search + Mount Filter */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#66807E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search props..."
                data-testid="prop-search-input"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0A1313] border border-[#1E3130] text-[11.5px] text-[#F7F1E5] placeholder:text-[#5E7876] focus:outline-none focus:border-[#52B3A6]"
              />
            </div>
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as PropDomainFilter)}
              aria-label="Filter by mount domain"
              data-testid="prop-domain-select"
              className="w-[88px] shrink-0 px-1.5 py-1.5 rounded-lg bg-[#0A1313] border border-[#1E3130] text-[10.5px] text-[#C8D8D6] focus:outline-none focus:border-[#52B3A6]"
            >
              {DOMAIN_OPTIONS.map((dom) => (
                <option key={dom.id} value={dom.id}>
                  {dom.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Prop List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {filteredCatalog.map((item) => {
            const active = item.uid === selectedItem.uid;
            return (
              <button
                key={item.uid}
                type="button"
                onClick={() => {
                  unlockStudioAudio();
                  playStudioSfx('key_tick', 0.72);
                  setSelectedUid(item.uid);
                  setOrbit({ yaw: 0, pitch: 0 });
                }}
                data-testid={`prop-item-${item.id}`}
                aria-pressed={active}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4603A]/16 border-[#D4603A]/70 text-[#FFF5EA]'
                    : 'bg-transparent border-transparent text-[#B7CBC9] hover:bg-[#142324] hover:border-[#243B3A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium truncate">{item.name}</span>
                  <span
                    className={`text-[9.5px] font-mono shrink-0 ${
                      active ? 'text-[#F0B493]' : 'text-[#6A8684]'
                    }`}
                  >
                    {DOMAIN_SHORT_LABELS[item.mountDomain]}
                  </span>
                </div>
              </button>
            );
          })}
          {filteredCatalog.length === 0 && (
            <div className="text-[11.5px] text-[#6E8886] text-center py-6">
              No matching props found.
            </div>
          )}
        </div>

        <div className="px-3 py-2 border-t border-[#1A2C2B] text-[10px] font-mono text-[#6B8785] shrink-0">
          {filteredCatalog.length} of {catalog.length} assets
        </div>
      </aside>

      {/* Center Stage: Dominant 3D Prop Inspection Viewport */}
      <main
        className={`relative flex-1 min-h-[360px] flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_44%,#192B2C_0%,#0B1516_68%,#070D0E_100%)] ${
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
            {selectedItem.name}
          </h1>
          <div className="text-[11px] text-[#9BB4B2] mt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
            {pedestalLabel} · {evaluatedRig.presetLabel}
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
            data-testid="open-props-export-center"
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
            data-testid="props-export-toast"
            className="pointer-events-none absolute top-16 right-5 z-40 px-3 py-1.5 rounded-lg bg-[#0D1A1B]/95 border border-[#52B3A6]/60 text-[11.5px] font-medium text-[#D8F5EF] shadow-xl"
          >
            {exportToast}
          </div>
        )}

        {/* Exploded-View Blueprint Two-Rail Callouts & Elbow Leader Lines */}
        {blueprintActive && (
          <BlueprintOverlay
            domain="prop"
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
            showPlayPause
            isPlaying={isPlaying}
            onTogglePlaying={() => setIsPlaying((p) => !p)}
            extraControls={
              <>
                <button
                  type="button"
                  onClick={() => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.65);
                    setPropRotation((r) => ((r + 1) % 4) as LotRotation);
                  }}
                  title="Rotate prop 90°"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border bg-[#0A1313] border-[#1E3130] text-[10.5px] font-mono text-[#C8D8D6] hover:text-[#FFF8F0] hover:border-[#52B3A6] cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>{(propRotation % 4) * 90}°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPedestal((v) => !v)}
                  className={`px-2 py-1 rounded-md border text-[10.5px] font-mono transition-colors cursor-pointer ${
                    showPedestal
                      ? 'bg-[#52B3A6]/20 border-[#52B3A6]/65 text-[#D4F3ED]'
                      : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
                  }`}
                >
                  Pedestal
                </button>
                {selectedItem.mountDomain === 'SURFACE_SLOT' && (
                  <button
                    type="button"
                    data-testid="toggle-surface-pedestal"
                    onClick={() =>
                      setSurfacePedestalMode((m) =>
                        m === 'compact_plinth' ? 'host_counter' : 'compact_plinth'
                      )
                    }
                    className={`px-2 py-1 rounded-md border text-[10.5px] font-mono transition-colors cursor-pointer ${
                      surfacePedestalMode === 'host_counter'
                        ? 'bg-[#E5A761]/20 border-[#E5A761]/65 text-[#FFE5C2]'
                        : 'bg-[#0A1313] border-[#1E3130] text-[#C8D8D6] hover:text-[#FFF8F0]'
                    }`}
                  >
                    {surfacePedestalMode === 'compact_plinth' ? 'Plinth' : 'Counter'}
                  </button>
                )}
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
          aria-label="Prop Inspector Tabs"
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
                data-testid={`prop-tab-${tab.id}`}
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
                targetLabel={selectedItem.name}
                targetScope="prop"
                activeStyleId={activePropStyleId}
                defaultStyleId={defaultPropStyleId}
                styleOverride={activePropStyleOverride}
                hasPersistedOverride={Boolean(activePropStyleRecord)}
                onSelectStyle={handleSelectPropStyle}
                onResetToDefault={handleResetPropStyle}
                testIdPrefix="props-style-preset"
              />

              {/* Active Style Pack Selector + Deep Link to Swatches Tab */}
              <section className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="props-active-pack-select"
                    className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]"
                  >
                    Active Style Pack
                  </label>
                  <button
                    type="button"
                    data-testid="props-manage-in-swatches"
                    onClick={() =>
                      onManageInSwatches(
                        selectedBlueprintSlot?.swatchId ?? activeInspectedSwatch?.id
                      )
                    }
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#E58A63] hover:text-[#FFB38E] transition-colors cursor-pointer"
                  >
                    <span>Manage in Swatches</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                <select
                  id="props-active-pack-select"
                  data-testid="props-style-pack-select"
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

              {selectedBlueprintSlot ? (
                <>
                  <BlueprintMaterialsInspector
                    domain="prop"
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

                  {/* Component Slot Quick-Switcher */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                      <span>Component Slots</span>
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
                            onClick={() => handleSelectBlueprintSlot(slot.slotId)}
                            className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#172829] border-[#E07955]'
                                : 'bg-[#0A1313] border-[#1E3130] hover:border-[#345452]'
                            }`}
                          >
                            <BlueprintSwatchThumb
                              domain="prop"
                              swatchId={slot.swatchId}
                              activePackId={activePackId}
                              swatchOverrides={swatchOverrides}
                              size={30}
                              textureConfig={textureConfig}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-medium text-[#EAE4D6] truncate">
                                  {slot.label}
                                </span>
                                {isModified && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#E07955] shrink-0" />
                                )}
                              </div>
                              <div className="text-[10px] text-[#738F8D] truncate">
                                {getBlueprintSwatchDisplayName('prop', slot.swatchId, activePackId)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </>
              ) : (
                <>
                  {/* Selected Registry Swatch Preview */}
                  {activeInspectedSwatch && (
                    <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0A1313] border border-[#1E3130]">
                      <BlueprintSwatchThumb
                        domain="prop"
                        swatchId={activeInspectedSwatch.id}
                        swatchDefinition={activeInspectedSwatch}
                        size={48}
                        className="rounded-md border-[#2C4442]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-semibold text-[#F7F1E5] truncate">
                          {activeInspectedSwatch.label}
                        </div>
                        <div className="text-[10px] font-mono text-[#7D9896] truncate mt-0.5">
                          {activeInspectedSwatch.baseColor.toUpperCase()} ·{' '}
                          {activeInspectedSwatch.metalness >= 0.45
                            ? 'Metallic'
                            : activeInspectedSwatch.roughness >= 0.85
                              ? 'Dead-Matte'
                              : 'Satin'}
                        </div>
                        <button
                          type="button"
                          onClick={() => onManageInSwatches(activeInspectedSwatch.id)}
                          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#E58A63] hover:text-[#FFB38E] transition-colors mt-1 cursor-pointer"
                        >
                          <span>Tune in Swatches</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="h-px bg-[#1C2F2E]" />

                  {/* Registry Swatch Grid for Active Style Pack */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                      <span>{activePack.shortLabel} Swatches</span>
                      <span className="text-[9.5px] font-mono text-[#738F8D]">
                        {blueprintActive ? 'Pick a part to edit' : `${activePackSwatches.length}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {activePackSwatches.map((swatch) => {
                        const active = swatch.id === activeInspectedSwatch?.id;
                        const usedByProp = usedCanonicalSwatchIds.has(swatch.id);
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setInspectedSwatchId(swatch.id)}
                            className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#D4603A]/18 border-[#D4603A]/75 text-[#FFF5EA]'
                                : usedByProp
                                  ? 'bg-[#122021] border-[#2C4846] text-[#DAE6E4]'
                                  : 'bg-[#0A1313] border-[#1A2C2B] text-[#7E9896] hover:text-[#D5E2E0]'
                            }`}
                          >
                            <BlueprintSwatchThumb
                              domain="prop"
                              swatchId={swatch.id}
                              swatchDefinition={swatch}
                              size={24}
                              className="rounded border-[#2B4341]"
                            />
                            <span className="text-[10.5px] truncate">{swatch.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Component Slots Quick Access */}
                  {blueprintSlots.length > 0 && (
                    <>
                      <div className="h-px bg-[#1C2F2E]" />
                      <section className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                          <span>Component Slots</span>
                          <span className="font-mono text-[10px] text-[#738F8D]">
                            {blueprintSlots.length}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {blueprintSlots.map((slot) => {
                            const isModified = slot.swatchId !== slot.defaultSwatchId;
                            return (
                              <button
                                key={slot.slotId}
                                type="button"
                                onClick={() => {
                                  if (!blueprintActive) setBlueprintActive(true);
                                  handleSelectBlueprintSlot(slot.slotId);
                                }}
                                className="w-full flex items-center gap-2.5 p-1.5 rounded-lg border text-left transition-colors cursor-pointer bg-[#0A1313] border-[#1E3130] hover:border-[#345452]"
                              >
                                <BlueprintSwatchThumb
                                  domain="prop"
                                  swatchId={slot.swatchId}
                                  activePackId={activePackId}
                                  swatchOverrides={swatchOverrides}
                                  size={30}
                                  textureConfig={textureConfig}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-medium text-[#EAE4D6] truncate">
                                      {slot.label}
                                    </span>
                                    {isModified && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#E07955] shrink-0" />
                                    )}
                                  </div>
                                  <div className="text-[10px] text-[#738F8D] truncate">
                                    {getBlueprintSwatchDisplayName('prop', slot.swatchId, activePackId)}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {inspectorTab === 'details' && (
            <div className="space-y-4">
              <p className="text-[12px] leading-relaxed text-[#B6CAC8]">
                {selectedItem.description}
              </p>

              {/* Wind Zone selector for sway/animated props */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FA8A7]">
                  <span>Environment Wind</span>
                  <span className="font-mono text-[10px] text-[#7DD4C8]">
                    {dioramaPlacement.WIND_ZONE_MULTIPLIERS[windZone].toFixed(2)}×
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {WIND_TIERS.map((tier) => {
                    const active = windZone === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          unlockStudioAudio();
                          playStudioSfx('key_tick', 0.65);
                          setWindZone(tier.id);
                        }}
                        data-testid={`wind-zone-${tier.id}`}
                        className={`py-1.5 px-1 rounded-md border text-[11px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#52B3A6]/20 border-[#52B3A6]/70 text-[#E0F7F2]'
                            : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
                        }`}
                      >
                        <div>{tier.label}</div>
                        <div className="text-[9.5px] font-mono opacity-75">{tier.mult}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <dl className="divide-y divide-[#1A2C2B] border-y border-[#1A2C2B] text-[11.5px]">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Mount Domain</dt>
                  <dd className="text-[#F0E8DA] font-mono">{selectedItem.mountDomain}</dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Footprint</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {selectedItem.footprint.width}×{selectedItem.footprint.height}T
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Animation</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {selectedItem.animationKind}
                    {activeAnimHandles > 0 ? ` (${activeAnimHandles})` : ''}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#7E9896]">Source</dt>
                  <dd className="text-[#F0E8DA] font-mono">
                    {selectedItem.source === 'smart' ? 'SmartProp' : 'DecorProp'}
                  </dd>
                </div>
              </dl>

              {/* Direct Export Center Trigger */}
              <button
                type="button"
                data-testid="props-details-open-export"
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
                      data-testid="copy-prop-json"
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
        domain="props"
        assetLabel={selectedItem.name}
        assetSubtitle={`${DOMAIN_SHORT_LABELS[selectedItem.mountDomain]} · ${evaluatedRig.presetLabel}`}
        activePackName={activePack.name}
        slotCount={blueprintSlots.length}
        modifiedSlotCount={modifiedSlotCount}
        catalogCountLabel={`${catalog.length} SmartProp & DecorProp catalog assets`}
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
        onImportJson={handleImportPropJson}
      />

      <CutoutCleanupModal
        isOpen={cutoutOpen}
        onClose={() => setCutoutOpen(false)}
        sourceDataUrl={cutoutSourceUrl}
        assetLabel={selectedItem.name}
        filenameBase={slugifyAssetFilename(selectedItem.id)}
        styleId={activePropStyleId}
      />
    </div>
  );
};
