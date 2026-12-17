import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Bug,
  Compass,
  Crosshair,
  Download,
  Ghost,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Shirt,
  Sliders,
  Sparkles,
  Undo2,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BLANK_SLOTS,
  DEFAULT_CHARACTER_SKIN_STATE,
  DEFAULT_LAYER_OFFSETS,
  DEFAULT_POSTURE_PARAMS,
  DEFAULT_RIG_PARAMS,
  DIRECTION_META,
  LAYER_MANIFEST,
  LIMB_SYMMETRY_PAIRS,
} from './studio/constants';
import {
  buildRigPayload,
  buildTypeScriptBundle,
  triggerFileDownload,
} from './studio/exporters';
import { ExportModal } from './studio/ExportModal';
import { InspectorPanel } from './studio/InspectorPanel';
import { clamp, solveDynamicDepthOrder } from './studio/kinematics';
import { LayersPanel } from './studio/LayersPanel';
import { PuppetViewport } from './studio/PuppetViewport';
import { loadStudioData, saveStudioData } from './studio/storage';
import type {
  ActiveViewFilter,
  AnimPresetId,
  BoneId,
  BoneSlotId,
  CapturedPoseKeyframe,
  CastPresetId,
  CharacterSkinSlotConfig,
  CharacterSkinState,
  Direction4,
  DragFeedbackInfo,
  LayerOffsetsConfig,
  LayerTierId,
  ParametricRigConfig,
  PostureRigConfig,
  QuickCafeCastPreset,
  RenderSlotId,
  StudioMode,
  StudioUndoSnapshot,
} from './studio/types';
import { WardrobePanel } from './studio/WardrobePanel';

type WorkspaceSection = 'WARDROBE' | 'SCULPT' | 'POSE' | 'LAYERS';
type MobileSection = 'STAGE' | WorkspaceSection;

const ANIM_PRESETS: AnimPresetId[] = ['Idle', 'Walk', 'Sit', 'Wave', 'Sip'];
const TIMELINE_LOOP_SEC = 4.0;

const WORKSPACE_TABS: { id: WorkspaceSection; label: string }[] = [
  { id: 'WARDROBE', label: 'Wardrobe' },
  { id: 'SCULPT', label: 'Sculpt' },
  { id: 'POSE', label: 'Pose & 2.5D' },
  { id: 'LAYERS', label: 'Layers' },
];

export default function App() {
  const initialData = useMemo(() => loadStudioData(), []);

  // Unified workspace navigation
  const [workspace, setWorkspace] = useState<WorkspaceSection>('WARDROBE');
  const [mobileSection, setMobileSection] = useState<MobileSection>('STAGE');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveViewFilter>('ALL');

  // Viewport overlays
  const [showRig, setShowRig] = useState<boolean>(false);
  const [showGhosts, setShowGhosts] = useState<boolean>(false);
  const [debugDepth, setDebugDepth] = useState<boolean>(false);
  const [useStickerFilter, setUseStickerFilter] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1.0);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);

  // Character, Rig, Posture & Physics state (hydrated from localStorage)
  const [castPreset, setCastPreset] = useState<CastPresetId>(
    initialData?.castPreset ?? 'STANDARD_21H'
  );
  const [selectedSlotId, setSelectedSlotId] = useState<BoneSlotId>('slot_top_garment');
  const [characterSkinState, setCharacterSkinState] = useState<CharacterSkinState>(
    initialData?.characterSkinState ?? DEFAULT_CHARACTER_SKIN_STATE
  );
  const [rigParams, setRigParams] = useState<ParametricRigConfig>(
    initialData?.rigParams ?? DEFAULT_RIG_PARAMS
  );
  const [postureParams, setPostureParams] = useState<PostureRigConfig>(
    initialData?.postureParams ?? DEFAULT_POSTURE_PARAMS
  );
  const [layerOffsets, setLayerOffsets] = useState<LayerOffsetsConfig>(
    initialData?.layerOffsets ?? DEFAULT_LAYER_OFFSETS
  );
  const [manualBoneAngles, setManualBoneAngles] = useState<Partial<Record<BoneId, number>>>(
    initialData?.manualBoneAngles ?? {}
  );
  const [capturedKeyframes, setCapturedKeyframes] = useState<CapturedPoseKeyframe[]>(
    initialData?.capturedKeyframes ?? []
  );
  const [customPresets, setCustomPresets] = useState<QuickCafeCastPreset[]>(
    initialData?.customPresets ?? []
  );

  // Animation playback & scrubbing
  const [animPreset, setAnimPreset] = useState<AnimPresetId>('Idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [timelineTime, setTimelineTime] = useState<number>(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [impulseTrigger, setImpulseTrigger] = useState<number>(0);

  // 23-Layer visibility, solo, opacity & order
  const [hiddenSlots, setHiddenSlots] = useState<Set<RenderSlotId>>(() => new Set());
  const [soloSlots, setSoloSlots] = useState<Set<RenderSlotId>>(() => new Set());
  const [layerOpacity, setLayerOpacity] = useState<Record<RenderSlotId, number>>(
    () =>
      Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<RenderSlotId, number>
  );
  const [userLayerOrder, setUserLayerOrder] = useState<RenderSlotId[]>(() =>
    LAYER_MANIFEST.map((m) => m.id)
  );
  const [useManualOrderOverride, setUseManualOrderOverride] = useState<boolean>(false);

  // Undo / Redo history stack
  const [undoStack, setUndoStack] = useState<StudioUndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioUndoSnapshot[]>([]);

  // Drag HUD & Toast notifications
  const [dragFeedback, setDragFeedback] = useState<DragFeedbackInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const studioMode: StudioMode =
    workspace === 'POSE' && showRig ? 'POSE_RIG' : isPlaying ? 'ANIMATE' : 'CHARACTER';

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Snapshot helper for Undo/Redo
  const currentSnapshot = useCallback(
    (): StudioUndoSnapshot => ({
      characterSkinState,
      rigParams,
      postureParams,
      layerOffsets,
      manualBoneAngles,
      castPreset,
    }),
    [characterSkinState, rigParams, postureParams, layerOffsets, manualBoneAngles, castPreset]
  );

  const pushUndoCheckpoint = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-29), currentSnapshot()]);
    setRedoStack([]);
  }, [currentSnapshot]);

  const applySnapshot = useCallback((snap: StudioUndoSnapshot) => {
    setCharacterSkinState(snap.characterSkinState);
    setRigParams(snap.rigParams);
    setPostureParams(snap.postureParams);
    setLayerOffsets(snap.layerOffsets);
    setManualBoneAngles(snap.manualBoneAngles);
    setCastPreset(snap.castPreset);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-29), currentSnapshot()]);
      applySnapshot(target);
      pushToast('Undid last change');
      return prev.slice(0, -1);
    });
  }, [applySnapshot, currentSnapshot, pushToast]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-29), currentSnapshot()]);
      applySnapshot(target);
      pushToast('Redid change');
      return prev.slice(0, -1);
    });
  }, [applySnapshot, currentSnapshot, pushToast]);

  // Debounced localStorage persistence
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStudioData({
        characterSkinState,
        rigParams,
        postureParams,
        layerOffsets,
        manualBoneAngles,
        castPreset,
        capturedKeyframes,
        customPresets,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    characterSkinState,
    rigParams,
    postureParams,
    layerOffsets,
    manualBoneAngles,
    castPreset,
    capturedKeyframes,
    customPresets,
  ]);

  // Keyboard shortcuts (Space: Play/Pause, Cmd/Ctrl+Z: Undo, R: Toggle Skeleton, [: Toggle Panel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r') {
        setShowRig((v) => !v);
      } else if (e.key === '[') {
        setIsDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Live depth order preview
  const inspectDir: Direction4 = activeView === 'ALL' ? 'SE' : activeView;
  const inspectedDepth = useMemo(
    () => solveDynamicDepthOrder(inspectDir, userLayerOrder, useManualOrderOverride),
    [inspectDir, userLayerOrder, useManualOrderOverride]
  );

  // Unified workspace switcher
  const handleSelectWorkspace = useCallback((next: WorkspaceSection) => {
    setWorkspace(next);
    setIsDrawerOpen(true);
    if (next === 'POSE') {
      setShowRig(true);
    } else if (next === 'WARDROBE') {
      setShowRig(false);
    }
  }, []);

  // Slot & Character updaters
  const handleUpdateSlot = useCallback(
    (slotId: BoneSlotId, patch: Partial<CharacterSkinSlotConfig>, mirrorSymmetry: boolean) => {
      pushUndoCheckpoint();
      setCharacterSkinState((prev) => {
        const nextSlots = {
          ...prev.slots,
          [slotId]: { ...prev.slots[slotId], ...patch },
        };
        if (mirrorSymmetry) {
          const partner = LIMB_SYMMETRY_PAIRS[slotId];
          if (partner) {
            nextSlots[partner] = { ...prev.slots[partner], ...patch };
          }
        }
        return { ...prev, slots: nextSlots };
      });
    },
    [pushUndoCheckpoint]
  );

  const handleBatchUpdateSlots = useCallback(
    (updates: Partial<Record<BoneSlotId, Partial<CharacterSkinSlotConfig>>>) => {
      pushUndoCheckpoint();
      setCharacterSkinState((prev) => {
        const nextSlots = { ...prev.slots };
        (Object.entries(updates) as [BoneSlotId, Partial<CharacterSkinSlotConfig>][]).forEach(
          ([slotId, patch]) => {
            if (patch && nextSlots[slotId]) {
              nextSlots[slotId] = { ...nextSlots[slotId], ...patch };
            }
          }
        );
        return { ...prev, slots: nextSlots };
      });
    },
    [pushUndoCheckpoint]
  );

  const handleUpdateInk = useCallback(
    (patch: Partial<Pick<CharacterSkinState, 'inkHex' | 'inkWidth'>>) => {
      setCharacterSkinState((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleUpdateSkinRoot = useCallback(
    (patch: Partial<Pick<CharacterSkinState, 'headScale' | 'cheekPlushness'>>) => {
      setCharacterSkinState((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleSelectCastBase = useCallback(
    (base: CastPresetId) => {
      pushUndoCheckpoint();
      setCastPreset(base);
      const baseColor = base === 'GREYSCALE_MANNEQUIN' ? '#D8DCE0' : '#F4E7D8';
      setCharacterSkinState((prev) => ({
        ...prev,
        slots: {
          ...prev.slots,
          slot_head_base: { ...prev.slots.slot_head_base, colorHex: baseColor },
          slot_torso_base: { ...prev.slots.slot_torso_base, colorHex: baseColor },
        },
      }));
    },
    [pushUndoCheckpoint]
  );

  const handleApplyCastPreset = useCallback(
    (preset: QuickCafeCastPreset) => {
      pushUndoCheckpoint();
      setCastPreset(preset.castBase);
      setCharacterSkinState((prev) => ({
        ...prev,
        headScale: preset.headScale,
        cheekPlushness: preset.cheekPlushness,
        slots: {
          ...BLANK_SLOTS,
          ...(preset.slots as Record<BoneSlotId, CharacterSkinSlotConfig>),
        },
      }));
      setImpulseTrigger((n) => n + 1);
      pushToast(`Applied "${preset.label}"`);
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const nextPreset: QuickCafeCastPreset = {
        id: `custom_${Date.now()}`,
        label: name,
        subtitle: 'Saved custom character',
        isCustom: true,
        headScale: characterSkinState.headScale,
        cheekPlushness: characterSkinState.cheekPlushness,
        castBase: castPreset,
        slots: { ...characterSkinState.slots },
      };
      setCustomPresets((prev) => [...prev, nextPreset]);
      pushToast(`Saved "${name}" to Cast Presets`);
    },
    [characterSkinState, castPreset, pushToast]
  );

  const handleDeleteCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      pushToast('Removed custom preset');
    },
    [pushToast]
  );

  const handleSelectSlotFromStage = useCallback(
    (slotId: BoneSlotId) => {
      setSelectedSlotId(slotId);
      if (workspace !== 'POSE') {
        setWorkspace('WARDROBE');
        setIsDrawerOpen(true);
      }
    },
    [workspace]
  );

  // Layer handlers
  const handleToggleSlotHidden = useCallback((id: RenderSlotId) => {
    setHiddenSlots((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleSlotSolo = useCallback((id: RenderSlotId) => {
    setSoloSlots((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleTierVisibility = useCallback((tier: LayerTierId) => {
    const tierIds = LAYER_MANIFEST.filter((m) => m.tier === tier).map((m) => m.id);
    setHiddenSlots((prev) => {
      const next = new Set(prev);
      const allHidden = tierIds.every((id) => next.has(id));
      tierIds.forEach((id) => {
        if (allHidden) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  }, []);

  const handleReorderLayer = useCallback((src: RenderSlotId, dest: RenderSlotId) => {
    if (src === dest) return;
    setUserLayerOrder((prev) => {
      const next = [...prev];
      const fromIdx = next.indexOf(src);
      const toIdx = next.indexOf(dest);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const handleNudgeLayerOrder = useCallback((id: RenderSlotId, delta: -1 | 1) => {
    setUserLayerOrder((prev) => {
      const idx = prev.indexOf(id);
      const target = idx + delta;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const handleChangeLayerOpacity = useCallback((id: RenderSlotId, opacity: number) => {
    setLayerOpacity((prev) => ({ ...prev, [id]: opacity }));
  }, []);

  const handleResetLayers = useCallback(() => {
    setUserLayerOrder(LAYER_MANIFEST.map((m) => m.id));
    setUseManualOrderOverride(false);
    setHiddenSlots(new Set());
    setSoloSlots(new Set());
    setLayerOpacity(
      Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<RenderSlotId, number>
    );
    pushToast('Reset all 23 layers');
  }, [pushToast]);

  // Pose Keyframe handlers
  const handleCaptureKeyframe = useCallback(
    (customName?: string) => {
      const idx = capturedKeyframes.length + 1;
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nextKf: CapturedPoseKeyframe = {
        id: `kf_${Date.now()}`,
        name: customName || `Pose ${idx} (${animPreset})`,
        capturedAt: stamp,
        manualBoneAngles: { ...manualBoneAngles },
        postureParams: { ...postureParams },
      };
      setCapturedKeyframes((prev) => [...prev, nextKf]);
      pushToast(`Captured "${nextKf.name}"`);
    },
    [capturedKeyframes.length, animPreset, manualBoneAngles, postureParams, pushToast]
  );

  const handleApplyKeyframe = useCallback(
    (kf: CapturedPoseKeyframe) => {
      pushUndoCheckpoint();
      setManualBoneAngles({ ...kf.manualBoneAngles });
      setPostureParams({ ...kf.postureParams });
      setWorkspace('POSE');
      setShowRig(true);
      pushToast(`Restored "${kf.name}"`);
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleDeleteKeyframe = useCallback(
    (id: string) => {
      setCapturedKeyframes((prev) => prev.filter((k) => k.id !== id));
      pushToast('Deleted keyframe');
    },
    [pushToast]
  );

  // Export & Import handlers
  const getExportInputs = useCallback(
    () => ({
      characterSkinState,
      rigParams,
      postureParams,
      layerOffsets,
      manualBoneAngles,
      capturedKeyframes,
      animPreset,
      userLayerOrder,
      useManualOrderOverride,
      hiddenSlots,
      soloSlots,
      layerOpacity,
    }),
    [
      characterSkinState,
      rigParams,
      postureParams,
      layerOffsets,
      manualBoneAngles,
      capturedKeyframes,
      animPreset,
      userLayerOrder,
      useManualOrderOverride,
      hiddenSlots,
      soloSlots,
      layerOpacity,
    ]
  );

  const handleCopyRigJson = useCallback(async () => {
    const json = JSON.stringify(buildRigPayload(getExportInputs()), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      pushToast('Copied Rig JSON to clipboard');
    } catch {
      triggerFileDownload('hearth-roast-puppet-rig.json', json, 'application/json');
      pushToast('Downloaded Rig JSON');
    }
  }, [getExportInputs, pushToast]);

  const handleExportLayerMap = useCallback(() => {
    const payload = buildRigPayload(getExportInputs());
    triggerFileDownload(
      'hearth-roast-layer-map.json',
      JSON.stringify({ layers23: payload.layers23, dynamicDepthTables: payload.dynamicDepthTables }, null, 2),
      'application/json'
    );
    pushToast('Downloaded 23-Layer Depth Map');
  }, [getExportInputs, pushToast]);

  const handleDownloadSvg = useCallback(() => {
    if (!svgRef.current) return;
    const svgString = new XMLSerializer().serializeToString(svgRef.current);
    triggerFileDownload(
      `hearth-roast-puppet-${animPreset.toLowerCase()}.svg`,
      svgString,
      'image/svg+xml;charset=utf-8'
    );
    pushToast('Downloaded Pure-Vector SVG Sheet');
  }, [animPreset, pushToast]);

  const handleExportTsBundle = useCallback(() => {
    triggerFileDownload(
      'hearthRoastPuppetBundle.ts',
      buildTypeScriptBundle(getExportInputs()),
      'text/typescript'
    );
    pushToast('Downloaded TypeScript Rig Bundle');
  }, [getExportInputs, pushToast]);

  const handleImportJson = useCallback(
    (jsonText: string) => {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || !parsed.characterSkinState) {
        throw new Error('File does not contain valid puppet rig data.');
      }
      pushUndoCheckpoint();
      setCharacterSkinState({
        ...DEFAULT_CHARACTER_SKIN_STATE,
        ...parsed.characterSkinState,
        slots: {
          ...BLANK_SLOTS,
          ...(parsed.characterSkinState.slots ?? {}),
        },
      });
      if (parsed.rigParams) setRigParams({ ...DEFAULT_RIG_PARAMS, ...parsed.rigParams });
      if (parsed.postureParams) {
        setPostureParams({
          ...DEFAULT_POSTURE_PARAMS,
          ...parsed.postureParams,
          eulerGroups: {
            headNeck: {
              ...DEFAULT_POSTURE_PARAMS.eulerGroups.headNeck,
              ...(parsed.postureParams.eulerGroups?.headNeck ?? {}),
            },
            torsoPelvis: {
              ...DEFAULT_POSTURE_PARAMS.eulerGroups.torsoPelvis,
              ...(parsed.postureParams.eulerGroups?.torsoPelvis ?? {}),
            },
            arms: {
              ...DEFAULT_POSTURE_PARAMS.eulerGroups.arms,
              ...(parsed.postureParams.eulerGroups?.arms ?? {}),
            },
            legs: {
              ...DEFAULT_POSTURE_PARAMS.eulerGroups.legs,
              ...(parsed.postureParams.eulerGroups?.legs ?? {}),
            },
          },
        });
      }
      if (parsed.layerOffsets) {
        setLayerOffsets({ ...DEFAULT_LAYER_OFFSETS, ...parsed.layerOffsets });
      }
      if (parsed.manualBoneAnglesRad) setManualBoneAngles(parsed.manualBoneAnglesRad);
      pushToast('Imported puppet rig JSON');
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleAnimTimeSample = useCallback((t: number) => {
    setTimelineTime(t % TIMELINE_LOOP_SEC);
  }, []);

  const manualJointCount = Object.keys(manualBoneAngles).length;
  const activePanelSection: WorkspaceSection =
    mobileSection === 'STAGE' ? workspace : mobileSection;

  return (
    <div className="h-screen w-full bg-[#0E1617] text-[#F7F1E5] flex flex-col overflow-hidden">
      {/* ==================================================================== */}
      {/* TOP BAR — Clean 3-Zone Studio Contract                               */}
      {/* ==================================================================== */}
      <header className="shrink-0 h-12 lg:h-[52px] px-4 bg-[#0B1213] border-b border-white/[0.08] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="text-sm lg:text-[15px] font-bold tracking-tight text-[#F7F1E5] whitespace-nowrap shrink-0">
          Hearth &amp; Roast Studio
        </div>

        {/* Zone 2: 4 Clean Workspace Navigation Links (Desktop) */}
        <nav
          aria-label="Studio workspaces"
          className="hidden lg:flex items-center gap-6 h-full"
        >
          {WORKSPACE_TABS.map((tab) => {
            const isActive = workspace === tab.id && isDrawerOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectWorkspace(tab.id)}
                className={`relative h-full flex items-center text-xs font-semibold whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]/90'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#D4603A] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Undo/Redo & Primary Export CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Undo"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="p-2 rounded-md text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              className="p-2 rounded-md text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* SPACIOUS 2-COLUMN WORKSPACE (Single Contextual Drawer + Wide Stage)  */}
      {/* ==================================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT CONTEXTUAL DRAWER (Collapsible on Desktop, Full-width on Mobile) */}
        <aside
          aria-label="Studio tools panel"
          className={`${
            mobileSection !== 'STAGE' ? 'flex' : 'hidden'
          } ${
            isDrawerOpen ? 'lg:flex' : 'lg:hidden'
          } flex-col w-full lg:w-[344px] xl:w-[360px] shrink-0 border-r border-white/[0.08] min-h-0`}
        >
          {activePanelSection === 'WARDROBE' && (
            <WardrobePanel
              selectedSlotId={selectedSlotId}
              onSelectSlot={setSelectedSlotId}
              characterSkinState={characterSkinState}
              onUpdateSlot={handleUpdateSlot}
              onBatchUpdateSlots={handleBatchUpdateSlots}
              onUpdateInk={handleUpdateInk}
              customPresets={customPresets}
              onApplyCastPreset={handleApplyCastPreset}
              onSaveCustomPreset={handleSaveCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
            />
          )}

          {(activePanelSection === 'SCULPT' || activePanelSection === 'POSE') && (
            <InspectorPanel
              workspace={activePanelSection}
              characterSkinState={characterSkinState}
              onUpdateSkinRoot={handleUpdateSkinRoot}
              castPreset={castPreset}
              onSelectCastBase={handleSelectCastBase}
              rigParams={rigParams}
              onUpdateRigParams={(patch) => setRigParams((prev) => ({ ...prev, ...patch }))}
              postureParams={postureParams}
              onUpdatePostureParams={(patch) => setPostureParams((prev) => ({ ...prev, ...patch }))}
              layerOffsets={layerOffsets}
              onUpdateLayerOffsets={(patch) => setLayerOffsets((prev) => ({ ...prev, ...patch }))}
              onResetProportions={() => {
                pushUndoCheckpoint();
                setRigParams(DEFAULT_RIG_PARAMS);
                setCharacterSkinState((p) => ({ ...p, headScale: 1.0, cheekPlushness: 0.55 }));
                pushToast('Reset body proportions');
              }}
              onResetOrientation={() => {
                pushUndoCheckpoint();
                setPostureParams(DEFAULT_POSTURE_PARAMS);
                pushToast('Centered 2.5D orientation');
              }}
              onResetManualPose={() => {
                pushUndoCheckpoint();
                setManualBoneAngles({});
                pushToast('Cleared manual joint overrides');
              }}
              manualJointCount={manualJointCount}
              onTriggerPhysicsImpulse={() => setImpulseTrigger((n) => n + 1)}
              capturedKeyframes={capturedKeyframes}
              onCaptureKeyframe={handleCaptureKeyframe}
              onApplyKeyframe={handleApplyKeyframe}
              onDeleteKeyframe={handleDeleteKeyframe}
            />
          )}

          {activePanelSection === 'LAYERS' && (
            <LayersPanel
              inspectDir={inspectDir}
              inspectedDepth={inspectedDepth}
              userLayerOrder={userLayerOrder}
              useManualOrderOverride={useManualOrderOverride}
              onToggleManualOrderOverride={() => setUseManualOrderOverride((v) => !v)}
              hiddenSlots={hiddenSlots}
              soloSlots={soloSlots}
              layerOpacity={layerOpacity}
              onToggleSlotHidden={handleToggleSlotHidden}
              onToggleSlotSolo={handleToggleSlotSolo}
              onClearSolo={() => setSoloSlots(new Set())}
              onToggleTierVisibility={handleToggleTierVisibility}
              onReorderLayer={handleReorderLayer}
              onNudgeLayerOrder={handleNudgeLayerOrder}
              onChangeLayerOpacity={handleChangeLayerOpacity}
              onResetLayers={handleResetLayers}
            />
          )}
        </aside>

        {/* EXPANSIVE PUPPET STAGE VIEWPORT */}
        <main
          className={`${
            mobileSection === 'STAGE' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-w-0`}
        >
          {/* Slim Single-Row Stage Toolbar */}
          <div className="shrink-0 px-2.5 sm:px-3 py-2 bg-[#111A1B] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {/* Desktop Drawer Collapse Toggle */}
              <button
                type="button"
                aria-label={isDrawerOpen ? 'Hide tools panel' : 'Show tools panel'}
                title={isDrawerOpen ? 'Hide tools panel ([)' : 'Show tools panel ([)'}
                onClick={() => setIsDrawerOpen((v) => !v)}
                className="hidden lg:flex items-center justify-center p-1.5 rounded-md text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/[0.07] transition-colors duration-75"
              >
                {isDrawerOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>

              {/* 4-Way Turnaround View Selector */}
              <div
                role="group"
                aria-label="Camera turnaround views"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B1213] border border-white/[0.07]"
              >
                {(['ALL', 'NE', 'NW', 'SE', 'SW'] as ActiveViewFilter[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setActiveView(v)}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors duration-75 whitespace-nowrap ${
                      activeView === v
                        ? 'bg-[#1F3133] text-[#F7F1E5]'
                        : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                    }`}
                  >
                    {v === 'ALL' ? (
                      'All 4'
                    ) : (
                      <>
                        <span className="sm:hidden">{v}</span>
                        <span className="hidden sm:inline">{DIRECTION_META[v].shortLabel}</span>
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport Visual Overlays & Zoom */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowRig((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors duration-75 whitespace-nowrap ${
                  showRig
                    ? 'bg-[#52B3A6]/20 border-[#52B3A6]/60 text-[#8AE0D4]'
                    : 'bg-[#0B1213] border-white/[0.07] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                }`}
                title="Show draggable joint skeleton (R)"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Skeleton
              </button>
              <button
                type="button"
                onClick={() => setShowGhosts((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors duration-75 whitespace-nowrap ${
                  showGhosts
                    ? 'bg-white/10 border-white/25 text-[#F7F1E5]'
                    : 'bg-[#0B1213] border-white/[0.07] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                }`}
              >
                <Ghost className="w-3.5 h-3.5" />
                Ghost
              </button>
              <button
                type="button"
                onClick={() => setUseStickerFilter((v) => !v)}
                className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors duration-75 whitespace-nowrap ${
                  useStickerFilter
                    ? 'bg-white/10 border-white/25 text-[#F7F1E5]'
                    : 'bg-[#0B1213] border-white/[0.07] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                }`}
                title="Toggle die-cut cream sticker outline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Sticker
              </button>
              <button
                type="button"
                onClick={() => setDebugDepth((v) => !v)}
                className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors duration-75 whitespace-nowrap ${
                  debugDepth
                    ? 'bg-[#D4603A]/20 border-[#D4603A]/60 text-[#F29A7C]'
                    : 'bg-[#0B1213] border-white/[0.07] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                }`}
              >
                <Bug className="w-3.5 h-3.5" />
                Depth
              </button>

              <div className="flex items-center gap-0.5 pl-1.5 ml-0.5 border-l border-white/[0.08]">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => clamp(+(z - 0.15).toFixed(2), 0.65, 2.2))}
                  className="p-1.5 rounded-md hover:bg-white/[0.07] text-[#F7F1E5]/70 hover:text-[#F7F1E5]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1.0)}
                  className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/75 w-10 text-center hover:text-[#F7F1E5]"
                  title="Reset zoom to 100%"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => clamp(+(z + 0.15).toFixed(2), 0.65, 2.2))}
                  className="p-1.5 rounded-md hover:bg-white/[0.07] text-[#F7F1E5]/70 hover:text-[#F7F1E5]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Dedicated Relative Stage Canvas Container (overlays never clip or block toolbars) */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            {/* Contextual On-Stage Pose Helper */}
            {(dragFeedback || showRig || manualJointCount > 0) && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B1213]/92 border border-white/12 shadow-lg backdrop-blur-xs max-w-[calc(100%-24px)]">
                {dragFeedback ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F7F1E5]">
                    <span>{dragFeedback.label}</span>
                    <span className="font-mono tabular-nums text-[#F29A7C]">
                      {dragFeedback.angleDeg}°
                    </span>
                  </div>
                ) : (
                  <>
                    <span className="hidden sm:inline text-[11px] text-[#F7F1E5]/65 whitespace-nowrap">
                      Drag joints to pose · Wrists &amp; ankles use 2-bone IK
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCaptureKeyframe()}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#52B3A6]/20 hover:bg-[#52B3A6]/30 text-[11px] font-medium text-[#8AE0D4] whitespace-nowrap"
                    >
                      <Bookmark className="w-3 h-3" />
                      Capture Pose
                    </button>
                    {manualJointCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          pushUndoCheckpoint();
                          setManualBoneAngles({});
                          pushToast('Cleared manual joint overrides');
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4603A]/20 hover:bg-[#D4603A]/30 text-[11px] font-medium text-[#F29A7C] whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset ({manualJointCount})
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Pure-SVG Stage */}
            <PuppetViewport
              svgRef={svgRef}
              activeView={activeView}
              studioMode={studioMode}
              showRig={showRig}
              showGhosts={showGhosts}
              debugDepth={debugDepth}
              useStickerFilter={useStickerFilter}
              zoom={zoom}
              onZoomChange={setZoom}
              animPreset={animPreset}
              isPlaying={isPlaying}
              animSpeed={animSpeed}
              scrubTime={scrubTime}
              impulseTrigger={impulseTrigger}
              characterSkinState={characterSkinState}
              rigParams={rigParams}
              postureParams={postureParams}
              layerOffsets={layerOffsets}
              castPreset={castPreset}
              manualBoneAngles={manualBoneAngles}
              onManualBoneAnglesChange={setManualBoneAngles}
              onDragCommit={pushUndoCheckpoint}
              hiddenSlots={hiddenSlots}
              soloSlots={soloSlots}
              layerOpacity={layerOpacity}
              userLayerOrder={userLayerOrder}
              useManualOrderOverride={useManualOrderOverride}
              onDragFeedback={setDragFeedback}
              onSelectSlot={handleSelectSlotFromStage}
              onAnimTimeSample={handleAnimTimeSample}
            />

            {/* Subtle Toast Notification */}
            {toast && (
              <div
                role="status"
                aria-live="polite"
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-lg bg-[#0B1213]/95 border border-[#52B3A6]/50 text-xs font-medium text-[#F7F1E5] shadow-xl pointer-events-none whitespace-nowrap"
              >
                {toast}
              </div>
            )}
          </div>

          {/* Grounded Single-Row Animation Dock */}
          <div className="shrink-0 px-3.5 py-2 bg-[#0B1213] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            {/* Play/Pause + Animation Presets grouped naturally */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setScrubTime(null);
                  setIsPlaying((p) => !p);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1B2D2F] hover:bg-[#23393C] border border-[#52B3A6]/35 text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                {isPlaying && scrubTime === null ? (
                  <Pause className="w-3.5 h-3.5 text-[#52B3A6]" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-[#52B3A6]" />
                )}
                {isPlaying && scrubTime === null ? 'Pause' : 'Play'}
              </button>

              <div
                role="group"
                aria-label="Animation presets"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#131D1E] border border-white/[0.06]"
              >
                {ANIM_PRESETS.map((preset) => {
                  const isSelected = animPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAnimPreset(preset);
                        setScrubTime(null);
                        setIsPlaying(true);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#D4603A] text-[#F7F1E5]'
                          : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timeline Scrubber */}
            <div className="hidden xl:flex items-center gap-2.5 flex-1 max-w-sm">
              <span className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/45 w-10 text-right">
                {(scrubTime ?? timelineTime).toFixed(2)}s
              </span>
              <input
                type="range"
                aria-label="Animation timeline scrubber"
                min={0}
                max={TIMELINE_LOOP_SEC}
                step={0.02}
                value={scrubTime ?? timelineTime}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setScrubTime(val);
                  setTimelineTime(val);
                }}
                onPointerUp={() => setScrubTime(null)}
                className="flex-1 studio-slider-standalone"
              />
            </div>

            {/* Playback Speed + Spring Bounce */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#131D1E] border border-white/[0.06]">
                {[0.5, 1, 1.5].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setAnimSpeed(sp)}
                    className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums transition-colors ${
                      animSpeed === sp
                        ? 'bg-[#1F3133] text-[#F7F1E5]'
                        : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setImpulseTrigger((n) => n + 1)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131D1E] hover:bg-[#1B2B2D] border border-white/[0.08] text-xs font-medium text-[#F7F1E5]/85 transition-colors whitespace-nowrap"
                title="Apply a live spring bounce impulse to hair and apron"
              >
                <Wind className="w-3.5 h-3.5 text-[#52B3A6]" />
                Bounce
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* ==================================================================== */}
      {/* MOBILE BOTTOM NAVIGATION (< lg) — 56px + 48px header = 12.3% <= 15%  */}
      {/* ==================================================================== */}
      <nav
        aria-label="Mobile studio navigation"
        className="lg:hidden shrink-0 h-14 grid grid-cols-5 bg-[#0B1213] border-t border-white/[0.08]"
      >
        {(
          [
            { id: 'STAGE', label: 'Stage', icon: Compass },
            { id: 'WARDROBE', label: 'Wardrobe', icon: Shirt },
            { id: 'SCULPT', label: 'Sculpt', icon: Sliders },
            { id: 'POSE', label: 'Pose', icon: Crosshair },
            { id: 'LAYERS', label: 'Layers', icon: Layers },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = mobileSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMobileSection(id);
                if (id !== 'STAGE') setWorkspace(id);
                if (id === 'POSE') setShowRig(true);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors ${
                active ? 'text-[#7DD4C8] bg-white/[0.05]' : 'text-[#F7F1E5]/55'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Export / Import Dialog */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onCopyRigJson={handleCopyRigJson}
        onExportLayerMap={handleExportLayerMap}
        onDownloadSvg={handleDownloadSvg}
        onExportTsBundle={handleExportTsBundle}
        onImportJson={handleImportJson}
      />
    </div>
  );
}
