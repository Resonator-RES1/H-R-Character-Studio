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
import { clamp, solveCapsuleDepthOrder } from './studio/capsuleEngine';
import {
  CAST_PRESETS,
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PRESET,
  DEFAULT_PROPORTIONS,
  DIRECTION_META,
  LAYER_MANIFEST,
  RIG_VERSION,
  SIMULATION_ANIM_PRESETS,
  UNCLAD_WARDROBE,
} from './studio/constants';
import {
  buildCapsuleRigPresetPayload,
  buildTypeScriptBundle,
  parseCapsuleRigPresetJson,
  triggerFileDownload,
} from './studio/exporters';
import { ExportModal } from './studio/ExportModal';
import { InspectorPanel } from './studio/InspectorPanel';
import { LayersPanel } from './studio/LayersPanel';
import { PuppetViewport } from './studio/PuppetViewport';
import { loadStudioData, saveStudioData } from './studio/storage';
import type {
  ActiveViewFilter,
  AnimPresetId,
  CapsuleLayerId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  CapturedPoseKeyframe,
  Direction4,
  DragFeedbackInfo,
  LayerGroupId,
  MannequinFinishId,
  StudioUndoSnapshot,
  WardrobeSlotId,
} from './studio/types';
import { WardrobePanel } from './studio/WardrobePanel';

type WorkspaceSection = 'WARDROBE' | 'SCULPT' | 'POSE' | 'LAYERS';
type MobileSection = 'STAGE' | WorkspaceSection;

const TIMELINE_LOOP_SEC = 4.0;

const WORKSPACE_TABS: { id: WorkspaceSection; label: string }[] = [
  { id: 'WARDROBE', label: 'Wardrobe' },
  { id: 'SCULPT', label: 'Sculpt' },
  { id: 'POSE', label: 'Pose & 2.5D' },
  { id: 'LAYERS', label: 'Layers' },
];

function isPoseModified(pose: CapsulePoseConfig): boolean {
  return (
    Math.abs(pose.headLookX - DEFAULT_POSE.headLookX) > 0.01 ||
    Math.abs(pose.headLookY - DEFAULT_POSE.headLookY) > 0.01 ||
    Math.abs(pose.headTilt - DEFAULT_POSE.headTilt) > 0.1 ||
    Math.abs(pose.bodyRoll - DEFAULT_POSE.bodyRoll) > 0.1 ||
    Math.abs(pose.bodyPitch - DEFAULT_POSE.bodyPitch) > 0.1 ||
    Math.abs(pose.armSwing - DEFAULT_POSE.armSwing) > 0.1 ||
    Math.abs(pose.armReach - DEFAULT_POSE.armReach) > 0.1
  );
}

export default function App() {
  const initialData = useMemo(() => loadStudioData(), []);

  // Workspace navigation & view state
  const [workspace, setWorkspace] = useState<WorkspaceSection>('WARDROBE');
  const [mobileSection, setMobileSection] = useState<MobileSection>('STAGE');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveViewFilter>('ALL');

  // Stage overlays (Sticker border toggle OFF by default per Style 4 spec)
  const [showRig, setShowRig] = useState<boolean>(false);
  const [showGhosts, setShowGhosts] = useState<boolean>(false);
  const [debugDepth, setDebugDepth] = useState<boolean>(false);
  const [useStickerFilter, setUseStickerFilter] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1.0);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);

  // Style 4 Felted Wool Capsule rig state
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialData ? null : DEFAULT_PRESET.id
  );
  const [selectedSlotId, setSelectedSlotId] = useState<WardrobeSlotId>('apron');
  const [finish, setFinish] = useState<MannequinFinishId>(
    initialData?.finish ?? DEFAULT_PRESET.finish
  );
  const [proportions, setProportions] = useState<CapsuleProportionsConfig>(
    initialData?.proportions ?? DEFAULT_PRESET.proportions
  );
  const [wardrobe, setWardrobe] = useState<CapsuleWardrobeConfig>(
    initialData?.wardrobe ?? DEFAULT_PRESET.wardrobe
  );
  const [physics, setPhysics] = useState<CapsulePhysicsConfig>(
    initialData?.physics ?? DEFAULT_PRESET.physics
  );
  const [pose, setPose] = useState<CapsulePoseConfig>(
    initialData?.pose ?? DEFAULT_PRESET.pose
  );
  const [capturedKeyframes, setCapturedKeyframes] = useState<CapturedPoseKeyframe[]>(
    initialData?.capturedKeyframes ?? []
  );
  const [customPresets, setCustomPresets] = useState<CapsuleRigPreset[]>(
    initialData?.customPresets ?? []
  );

  // Animation playback & micro-hop impulses
  const [animPreset, setAnimPreset] = useState<AnimPresetId>('Idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [impulseTrigger, setImpulseTrigger] = useState<number>(0);
  const [hopTurnTrigger, setHopTurnTrigger] = useState<number>(0);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const timelineLabelRef = useRef<HTMLSpanElement | null>(null);

  // Consolidated 12-layer visibility, solo, opacity & order
  const [hiddenLayers, setHiddenLayers] = useState<Set<CapsuleLayerId>>(() => new Set());
  const [soloLayers, setSoloLayers] = useState<Set<CapsuleLayerId>>(() => new Set());
  const [layerOpacity, setLayerOpacity] = useState<Record<CapsuleLayerId, number>>(
    () =>
      Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<CapsuleLayerId, number>
  );
  const [userLayerOrder, setUserLayerOrder] = useState<CapsuleLayerId[]>(() =>
    LAYER_MANIFEST.map((m) => m.id)
  );
  const [useManualOrderOverride, setUseManualOrderOverride] = useState<boolean>(false);

  // Undo / Redo history
  const [undoStack, setUndoStack] = useState<StudioUndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioUndoSnapshot[]>([]);

  // Stage feedback & Toast
  const [dragFeedback, setDragFeedback] = useState<DragFeedbackInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const exportSvgFnRef = useRef<(() => string | null) | null>(null);

  const activePresetMeta = useMemo(() => {
    const all = [...CAST_PRESETS, ...customPresets];
    return all.find((p) => p.id === activePresetId) ?? null;
  }, [activePresetId, customPresets]);

  const currentRigPreset = useMemo<CapsuleRigPreset>(
    () => ({
      rigVersion: RIG_VERSION,
      id: activePresetMeta?.id ?? 'custom_capsule',
      label: activePresetMeta?.label ?? 'Custom Style 4 Capsule',
      subtitle: activePresetMeta?.subtitle ?? 'Style 4 Felted Wool Capsule',
      role: activePresetMeta?.role ?? 'custom',
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
    }),
    [activePresetMeta, finish, proportions, wardrobe, physics, pose]
  );

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const currentSnapshot = useCallback(
    (): StudioUndoSnapshot => ({
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
    }),
    [finish, proportions, wardrobe, physics, pose]
  );

  const pushUndoCheckpoint = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-29), currentSnapshot()]);
    setRedoStack([]);
  }, [currentSnapshot]);

  const applySnapshot = useCallback((snap: StudioUndoSnapshot) => {
    setFinish(snap.finish);
    setProportions(snap.proportions);
    setWardrobe(snap.wardrobe);
    setPhysics(snap.physics);
    setPose(snap.pose);
    setActivePresetId(null);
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

  // Debounced localStorage persistence (v4 namespace)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStudioData({
        finish,
        proportions,
        wardrobe,
        physics,
        pose,
        capturedKeyframes,
        customPresets,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [finish, proportions, wardrobe, physics, pose, capturedKeyframes, customPresets]);

  // Keyboard shortcuts (Space: Play/Pause, Cmd/Ctrl+Z: Undo, R: Skeleton, [: Drawer)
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

  // Live 12-layer depth preview
  const inspectDir: Direction4 = activeView === 'ALL' ? 'SE' : activeView;
  const inspectedDepth = useMemo(
    () => solveCapsuleDepthOrder(inspectDir, userLayerOrder, useManualOrderOverride),
    [inspectDir, userLayerOrder, useManualOrderOverride]
  );

  // Facing selector with Hop-to-Face micro-hop impulse on directional turns
  const handleSelectView = useCallback(
    (next: ActiveViewFilter) => {
      if (next !== activeView && next !== 'ALL') {
        setHopTurnTrigger((n) => n + 1);
      }
      setActiveView(next);
    },
    [activeView]
  );

  const handleSelectWorkspace = useCallback((next: WorkspaceSection) => {
    setWorkspace(next);
    setIsDrawerOpen(true);
    if (next === 'POSE') {
      setShowRig(true);
    } else if (next === 'WARDROBE') {
      setShowRig(false);
    }
  }, []);

  // Rig & Wardrobe mutators
  const handleUpdateWardrobe = useCallback(
    (patch: Partial<CapsuleWardrobeConfig>) => {
      pushUndoCheckpoint();
      setActivePresetId(null);
      setWardrobe((prev) => ({ ...prev, ...patch }));
    },
    [pushUndoCheckpoint]
  );

  const handleUpdateProportions = useCallback((patch: Partial<CapsuleProportionsConfig>) => {
    setActivePresetId(null);
    setProportions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePose = useCallback((patch: Partial<CapsulePoseConfig>) => {
    setPose((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePhysics = useCallback((patch: Partial<CapsulePhysicsConfig>) => {
    setPhysics((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectFinish = useCallback(
    (nextFinish: MannequinFinishId) => {
      pushUndoCheckpoint();
      setFinish(nextFinish);
    },
    [pushUndoCheckpoint]
  );

  const handleApplyPreset = useCallback(
    (preset: CapsuleRigPreset) => {
      pushUndoCheckpoint();
      setActivePresetId(preset.id);
      setFinish(preset.finish);
      setProportions({ ...DEFAULT_PROPORTIONS, ...preset.proportions });
      setWardrobe({ ...UNCLAD_WARDROBE, ...preset.wardrobe });
      setPhysics({ ...DEFAULT_PHYSICS, ...preset.physics });
      setPose({ ...DEFAULT_POSE, ...preset.pose });
      setImpulseTrigger((n) => n + 1);
      pushToast(`Applied "${preset.label}"`);
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleStripAll = useCallback(() => {
    pushUndoCheckpoint();
    setActivePresetId(null);
    setWardrobe((prev) => ({
      ...UNCLAD_WARDROBE,
      woolBaseHex: prev.woolBaseHex,
      feetTintHex: prev.feetTintHex,
      inkHex: prev.inkHex,
      inkWidth: prev.inkWidth,
    }));
    setImpulseTrigger((n) => n + 1);
    pushToast('Stripped wardrobe to blank felted wool capsule');
  }, [pushUndoCheckpoint, pushToast]);

  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const nextPreset: CapsuleRigPreset = {
        rigVersion: RIG_VERSION,
        id: `custom_${Date.now()}`,
        label: name,
        subtitle: 'Saved custom capsule',
        role: 'custom',
        isCustom: true,
        finish,
        proportions: { ...proportions },
        wardrobe: { ...wardrobe },
        physics: { ...physics },
        pose: { ...pose },
      };
      setCustomPresets((prev) => [...prev, nextPreset]);
      setActivePresetId(nextPreset.id);
      pushToast(`Saved "${name}" to Cast Presets`);
    },
    [finish, proportions, wardrobe, physics, pose, pushToast]
  );

  const handleDeleteCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePresetId === id) setActivePresetId(null);
      pushToast('Removed custom preset');
    },
    [activePresetId, pushToast]
  );

  const handleSelectSlotFromStage = useCallback(
    (slotId: WardrobeSlotId) => {
      setSelectedSlotId(slotId);
      if (workspace !== 'POSE') {
        setWorkspace('WARDROBE');
        setIsDrawerOpen(true);
      }
    },
    [workspace]
  );

  // Layer stack handlers (L01-L12)
  const handleToggleLayerHidden = useCallback((id: CapsuleLayerId) => {
    setHiddenLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleLayerSolo = useCallback((id: CapsuleLayerId) => {
    setSoloLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleGroupVisibility = useCallback((group: LayerGroupId) => {
    const groupIds = LAYER_MANIFEST.filter((m) => m.group === group).map((m) => m.id);
    setHiddenLayers((prev) => {
      const next = new Set(prev);
      const allHidden = groupIds.every((id) => next.has(id));
      groupIds.forEach((id) => {
        if (allHidden) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  }, []);

  const handleReorderLayer = useCallback((src: CapsuleLayerId, dest: CapsuleLayerId) => {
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

  const handleNudgeLayerOrder = useCallback((id: CapsuleLayerId, delta: -1 | 1) => {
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

  const handleChangeLayerOpacity = useCallback((id: CapsuleLayerId, opacity: number) => {
    setLayerOpacity((prev) => ({ ...prev, [id]: opacity }));
  }, []);

  const handleResetLayers = useCallback(() => {
    setUserLayerOrder(LAYER_MANIFEST.map((m) => m.id));
    setUseManualOrderOverride(false);
    setHiddenLayers(new Set());
    setSoloLayers(new Set());
    setLayerOpacity(
      Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<CapsuleLayerId, number>
    );
    pushToast('Reset all 12 layers');
  }, [pushToast]);

  // Keyframes
  const handleCaptureKeyframe = useCallback(
    (customName?: string) => {
      const idx = capturedKeyframes.length + 1;
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nextKf: CapturedPoseKeyframe = {
        id: `kf_${Date.now()}`,
        name: customName || `Pose ${idx} (${animPreset})`,
        capturedAt: stamp,
        animPreset,
        pose: { ...pose },
      };
      setCapturedKeyframes((prev) => [...prev, nextKf]);
      pushToast(`Captured "${nextKf.name}"`);
    },
    [capturedKeyframes.length, animPreset, pose, pushToast]
  );

  const handleApplyKeyframe = useCallback(
    (kf: CapturedPoseKeyframe) => {
      pushUndoCheckpoint();
      setPose({ ...kf.pose });
      setAnimPreset(kf.animPreset);
      setWorkspace('POSE');
      setShowRig(true);
      pushToast(`Restored "${kf.name}"`);
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleDeleteKeyframe = useCallback(
    (id: string) => {
      setCapturedKeyframes((prev) => prev.filter((k) => k.id !== id));
      pushToast('Deleted pose keyframe');
    },
    [pushToast]
  );

  // Export / Import (style4-capsule-v1 contract)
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
    pushToast('Downloaded 12-Layer Depth Map');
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
    pushToast('Downloaded Style 4 Vector SVG Sheet');
  }, [animPreset, pushToast]);

  const handleExportTsBundle = useCallback(() => {
    triggerFileDownload(
      'hearthRoastStyle4Bundle.ts',
      buildTypeScriptBundle(getExportInputs()),
      'text/typescript'
    );
    pushToast('Downloaded TypeScript PixiJS Bundle');
  }, [getExportInputs, pushToast]);

  const handleImportJson = useCallback(
    (jsonText: string) => {
      const hydrated = parseCapsuleRigPresetJson(jsonText);
      pushUndoCheckpoint();
      setActivePresetId(null);
      setFinish(hydrated.finish);
      setProportions(hydrated.proportions);
      setWardrobe(hydrated.wardrobe);
      setPhysics(hydrated.physics);
      setPose(hydrated.pose);
      if (
        hydrated.activeAnimPreset &&
        SIMULATION_ANIM_PRESETS.some((p) => p.id === hydrated.activeAnimPreset)
      ) {
        setAnimPreset(hydrated.activeAnimPreset);
      }
      setImpulseTrigger((n) => n + 1);
      pushToast(
        hydrated.label ? `Imported "${hydrated.label}"` : 'Imported Style 4 Rig JSON'
      );
    },
    [pushUndoCheckpoint, pushToast]
  );

  const handleAnimTimeSample = useCallback((t: number) => {
    const looped = t % TIMELINE_LOOP_SEC;
    if (timelineInputRef.current) {
      timelineInputRef.current.value = looped.toFixed(2);
    }
    if (timelineLabelRef.current) {
      timelineLabelRef.current.textContent = `${looped.toFixed(2)}s`;
    }
  }, []);

  const poseHasOverrides = isPoseModified(pose);
  const activePanelSection: WorkspaceSection =
    mobileSection === 'STAGE' ? workspace : mobileSection;

  return (
    <div className="h-screen w-full bg-[#0E1617] text-[#F7F1E5] flex flex-col overflow-hidden">
      {/* ==================================================================== */}
      {/* TOP BAR — Clean 3-Zone Studio Contract                               */}
      {/* ==================================================================== */}
      <header className="shrink-0 h-12 lg:h-[52px] px-4 bg-[#0B1213] border-b border-white/[0.08] flex items-center justify-between gap-8">
        <div className="text-sm lg:text-[15px] font-bold tracking-tight text-[#F7F1E5] whitespace-nowrap shrink-0">
          Hearth &amp; Roast Studio
        </div>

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
      {/* 2-COLUMN WORKSPACE (Contextual Drawer + Wide Stage)                  */}
      {/* ==================================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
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
              wardrobe={wardrobe}
              onUpdateWardrobe={handleUpdateWardrobe}
              activePresetId={activePresetId}
              customPresets={customPresets}
              onApplyPreset={handleApplyPreset}
              onStripAll={handleStripAll}
              onSaveCustomPreset={handleSaveCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
            />
          )}

          {(activePanelSection === 'SCULPT' || activePanelSection === 'POSE') && (
            <InspectorPanel
              workspace={activePanelSection}
              finish={finish}
              onSelectFinish={handleSelectFinish}
              proportions={proportions}
              onUpdateProportions={handleUpdateProportions}
              pose={pose}
              onUpdatePose={handleUpdatePose}
              physics={physics}
              onUpdatePhysics={handleUpdatePhysics}
              animPreset={animPreset}
              onSelectAnimPreset={(preset) => {
                setAnimPreset(preset);
                setScrubTime(null);
                setIsPlaying(true);
              }}
              onResetProportions={() => {
                pushUndoCheckpoint();
                setProportions(DEFAULT_PROPORTIONS);
                pushToast('Reset capsule proportions');
              }}
              onResetPose={() => {
                pushUndoCheckpoint();
                setPose(DEFAULT_POSE);
                pushToast('Centered 2.5D pose');
              }}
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
              hiddenLayers={hiddenLayers}
              soloLayers={soloLayers}
              layerOpacity={layerOpacity}
              onToggleLayerHidden={handleToggleLayerHidden}
              onToggleLayerSolo={handleToggleLayerSolo}
              onClearSolo={() => setSoloLayers(new Set())}
              onToggleGroupVisibility={handleToggleGroupVisibility}
              onReorderLayer={handleReorderLayer}
              onNudgeLayerOrder={handleNudgeLayerOrder}
              onChangeLayerOpacity={handleChangeLayerOpacity}
              onResetLayers={handleResetLayers}
            />
          )}
        </aside>

        {/* EXPANSIVE STAGE VIEWPORT */}
        <main
          className={`${
            mobileSection === 'STAGE' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-w-0`}
        >
          {/* Stage Toolbar */}
          <div className="shrink-0 px-2.5 sm:px-3 py-2 bg-[#111A1B] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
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

              <div
                role="group"
                aria-label="Camera turnaround views"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B1213] border border-white/[0.07]"
              >
                {(['ALL', 'NE', 'NW', 'SE', 'SW'] as ActiveViewFilter[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleSelectView(v)}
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

            {/* Viewport Overlays & Zoom */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowRig((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors duration-75 whitespace-nowrap ${
                  showRig
                    ? 'bg-[#52B3A6]/20 border-[#52B3A6]/60 text-[#8AE0D4]'
                    : 'bg-[#0B1213] border-white/[0.07] text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                }`}
                title="Show 5-node interconnected skeleton & forward arrow (R)"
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
                title="Toggle optional cream sticker border"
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

          {/* Dedicated Stage Canvas Container */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            {(dragFeedback || showRig || poseHasOverrides) && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B1213]/92 border border-white/12 shadow-lg backdrop-blur-xs max-w-[calc(100%-24px)]">
                {dragFeedback ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F7F1E5]">
                    <span>{dragFeedback.label}</span>
                    <span className="font-mono tabular-nums text-[#8AE0D4]">
                      {dragFeedback.readout}
                    </span>
                  </div>
                ) : (
                  <>
                    <span className="hidden sm:inline text-[11px] text-[#F7F1E5]/65 whitespace-nowrap">
                      Drag nodes to pose · Head Look-At, Roll, Arm Reach
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCaptureKeyframe()}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#52B3A6]/20 hover:bg-[#52B3A6]/30 text-[11px] font-medium text-[#8AE0D4] whitespace-nowrap"
                    >
                      <Bookmark className="w-3 h-3" />
                      Capture Pose
                    </button>
                    {poseHasOverrides && (
                      <button
                        type="button"
                        onClick={() => {
                          pushUndoCheckpoint();
                          setPose(DEFAULT_POSE);
                          pushToast('Centered 2.5D pose');
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4603A]/20 hover:bg-[#D4603A]/30 text-[11px] font-medium text-[#F29A7C] whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset Pose
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <PuppetViewport
              exportSvgFnRef={exportSvgFnRef}
              activeView={activeView}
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
              hopTurnTrigger={hopTurnTrigger}
              preset={currentRigPreset}
              onUpdatePose={handleUpdatePose}
              onDragCommit={pushUndoCheckpoint}
              hiddenLayers={hiddenLayers}
              soloLayers={soloLayers}
              layerOpacity={layerOpacity}
              userLayerOrder={userLayerOrder}
              useManualOrderOverride={useManualOrderOverride}
              onDragFeedback={setDragFeedback}
              onSelectSlot={handleSelectSlotFromStage}
              onAnimTimeSample={handleAnimTimeSample}
            />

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

          {/* Grounded Simulation Pose & Playback Dock */}
          <div className="shrink-0 px-3.5 py-2 bg-[#0B1213] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setScrubTime(null);
                  setIsPlaying((p) => !p);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1B2D2F] hover:bg-[#23393C] border border-[#52B3A6]/35 text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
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
                aria-label="Simulation poses"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#131D1E] border border-white/[0.06] overflow-x-auto max-w-full"
              >
                {SIMULATION_ANIM_PRESETS.map((presetDef) => {
                  const isSelected = animPreset === presetDef.id;
                  return (
                    <button
                      key={presetDef.id}
                      type="button"
                      onClick={() => {
                        setAnimPreset(presetDef.id);
                        setScrubTime(null);
                        setIsPlaying(true);
                        if (presetDef.id === 'Hop Turn') {
                          setHopTurnTrigger((n) => n + 1);
                        }
                      }}
                      title={presetDef.desc}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#D4603A] text-[#F7F1E5]'
                          : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {presetDef.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden 2xl:flex items-center gap-2 flex-1 max-w-[220px]">
              <span
                ref={timelineLabelRef}
                className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/45 w-9 text-right"
              >
                {(scrubTime ?? 0).toFixed(2)}s
              </span>
              <input
                ref={timelineInputRef}
                type="range"
                aria-label="Animation timeline scrubber"
                min={0}
                max={TIMELINE_LOOP_SEC}
                step={0.02}
                defaultValue={0}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setScrubTime(val);
                  if (timelineLabelRef.current) {
                    timelineLabelRef.current.textContent = `${val.toFixed(2)}s`;
                  }
                }}
                onPointerUp={() => setScrubTime(null)}
                className="flex-1 studio-slider-standalone"
              />
            </div>

            <div className="flex items-center gap-1.5">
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
                title="Trigger spring bounce impulse on pom-pom, hair, and apron"
              >
                <Wind className="w-3.5 h-3.5 text-[#52B3A6]" />
                Bounce
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION (< lg) */}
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
        onDownloadRigJson={handleDownloadRigJson}
        onExportLayerMap={handleExportLayerMap}
        onDownloadSvg={handleDownloadSvg}
        onExportTsBundle={handleExportTsBundle}
        onImportJson={handleImportJson}
      />
    </div>
  );
}
