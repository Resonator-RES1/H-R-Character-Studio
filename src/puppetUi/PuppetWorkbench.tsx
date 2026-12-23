import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Box,
  Compass,
  Download,
  Film,
  Layers2,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  RotateCcw,
  Shirt,
  Sliders,
  Smile,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePanel } from './AnimatePanel';
import { ExportModal } from './ExportModal';
import { ExpressionPanel } from './ExpressionPanel';
import { InspectorPanel } from './InspectorPanel';
import { LayersPanel } from './LayersPanel';
import { PuppetViewport, type SpriteStripExportOptions } from './PuppetViewport';
import { StageToolbar } from './StageToolbar';
import { TimelineDock } from './TimelineDock';
import { WardrobePanel } from './WardrobePanel';
import { WardrobeCatalogInspector } from './WardrobeCatalogInspector';
import { useAnimationWorkspace } from './puppetHooks/useAnimationWorkspace';
import { useLayerStack } from './puppetHooks/useLayerStack';
import { useRigState } from './puppetHooks/useRigState';
import { useStudioExports } from './puppetHooks/useStudioExports';
import type { StageRenderMode } from '../shell/stage/dioramaMath';
import { playStudioSfx, setStudioAudioMuted, unlockStudioAudio } from '../shell/stage/studioAudio';
import {
  createDefaultStudioLightingConfig,
  type StudioLightingShaderConfig,
} from '../shell/studioLighting';
import { loadStudioData, saveStudioData } from '../puppetEngine/puppetExport/storage';
import type {
  ActiveViewFilter,
  AnimationClip,
  AnimPresetId,
  Direction4,
  DragFeedbackInfo,
  WardrobeCategoryId,
  WardrobeSlotId,
} from '../puppetEngine/types';

type WorkspaceSection = 'STYLE' | 'EXPRESS' | 'ANIMATE' | 'RIG';
type CustomizeMode = 'WARDROBE' | 'CATALOG';
type MobileSection = 'STAGE' | 'STYLE' | 'EXPRESS' | 'ANIMATE' | 'RIG';

const TIMELINE_LOOP_SEC = 4.0;

const WORKSPACE_TABS: { id: WorkspaceSection; label: string }[] = [
  { id: 'STYLE', label: 'Look' },
  { id: 'EXPRESS', label: 'Mood' },
  { id: 'ANIMATE', label: 'Motion' },
  { id: 'RIG', label: 'Body' },
];

const ANIMATE_VIEW_OPTS: { id: ActiveViewFilter; label: string; title: string }[] = [
  { id: 'ALL', label: 'All', title: 'Show all 4 angles' },
  { id: 'SE', label: 'Front R', title: 'Front right' },
  { id: 'SW', label: 'Front L', title: 'Front left' },
  { id: 'NE', label: 'Back R', title: 'Back right' },
  { id: 'NW', label: 'Back L', title: 'Back left' },
];

const DIRECTION_FRIENDLY: Record<Direction4, string> = {
  SE: 'Front R',
  SW: 'Front L',
  NE: 'Back R',
  NW: 'Back L',
};

export interface PuppetWorkbenchProps {
  embeddedInShell?: boolean;
  lightingConfig?: StudioLightingShaderConfig;
  onLightingConfigChange?: (next: StudioLightingShaderConfig) => void;
}

export function PuppetWorkbench({
  embeddedInShell = false,
  lightingConfig: controlledLighting,
  onLightingConfigChange,
}: PuppetWorkbenchProps = {}) {
  const initialData = useMemo(() => loadStudioData(), []);
  const [localLighting, setLocalLighting] = useState<StudioLightingShaderConfig>(() =>
    createDefaultStudioLightingConfig('golden_hour', 'ligne_claire')
  );
  const activeLighting = controlledLighting ?? localLighting;
  const handleLightingChange = useCallback(
    (next: StudioLightingShaderConfig) => {
      if (onLightingConfigChange) {
        onLightingConfigChange(next);
      } else {
        setLocalLighting(next);
      }
    },
    [onLightingConfigChange]
  );

  // Workspace navigation & view state
  const [workspace, setWorkspace] = useState<WorkspaceSection>('STYLE');
  const [customizeMode, setCustomizeMode] = useState<CustomizeMode>('WARDROBE');
  const [mobileSection, setMobileSection] = useState<MobileSection>('STAGE');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveViewFilter>('ALL');
  const [stageMode, setStageMode] = useState<StageRenderMode>('2D');
  const [dioramaDir, setDioramaDir] = useState<Direction4>('SE');
  const [resetCameraTrigger, setResetCameraTrigger] = useState<number>(0);
  const [selectedSlotId, setSelectedSlotId] = useState<WardrobeSlotId>('apron');
  const [catalogInitialSlot, setCatalogInitialSlot] = useState<WardrobeSlotId | 'ALL'>('ALL');
  const [catalogInitialCat, setCatalogInitialCat] = useState<WardrobeCategoryId | 'ALL'>('ALL');

  // Stage overlays (Sticker border toggle OFF by default per Style 4 spec)
  const [showRig, setShowRig] = useState<boolean>(false);
  const [showGhosts, setShowGhosts] = useState<boolean>(false);
  const [debugDepth, setDebugDepth] = useState<boolean>(false);
  const [useStickerFilter, setUseStickerFilter] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1.0);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);

  // Procedural simulation playback & micro-hop impulses
  const [animPreset, setAnimPreset] = useState<AnimPresetId>('Idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [impulseTrigger, setImpulseTrigger] = useState<number>(0);
  const [hopTurnTrigger, setHopTurnTrigger] = useState<number>(0);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const timelineLabelRef = useRef<HTMLSpanElement | null>(null);

  // Stage feedback, toast & exporter refs
  const [dragFeedback, setDragFeedback] = useState<DragFeedbackInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const exportSvgFnRef = useRef<(() => string | null) | null>(null);
  const exportSpriteStripFnRef = useRef<
    ((clip: AnimationClip, options?: SpriteStripExportOptions) => string | null) | null
  >(null);

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const triggerImpulse = useCallback(() => {
    setImpulseTrigger((n) => n + 1);
  }, []);

  const focusTechnicalRig = useCallback(() => {
    setWorkspace('RIG');
    setShowRig(true);
  }, []);

  const isAnimateWorkspace = workspace === 'ANIMATE' || mobileSection === 'ANIMATE';

  // Modular Studio State Hooks
  const rig = useRigState({
    initialData,
    animPreset,
    onSetAnimPreset: setAnimPreset,
    onTriggerImpulse: triggerImpulse,
    onFocusTechnicalRig: focusTechnicalRig,
    pushToast,
  });

  const anim = useAnimationWorkspace({
    initialClips: initialData?.animationClips ?? [],
    isAnimateWorkspace,
    physics: rig.physics,
    pushToast,
  });

  const layers = useLayerStack(activeView, pushToast);

  const focusAnimateWorkspace = useCallback(() => {
    setWorkspace('ANIMATE');
    setIsDrawerOpen(true);
  }, []);

  const exportsApi = useStudioExports({
    activePresetMeta: rig.activePresetMeta,
    finish: rig.finish,
    proportions: rig.proportions,
    wardrobe: rig.wardrobe,
    physics: rig.physics,
    pose: rig.pose,
    expression: rig.expression,
    animPreset,
    capturedKeyframes: rig.capturedKeyframes,
    customPresets: rig.customPresets,
    userLayerOrder: layers.userLayerOrder,
    useManualOrderOverride: layers.useManualOrderOverride,
    hiddenLayers: layers.hiddenLayers,
    soloLayers: layers.soloLayers,
    layerOpacity: layers.layerOpacity,
    activeClip: anim.activeClip,
    allClips: anim.allClips,
    exportSvgFnRef,
    exportSpriteStripFnRef,
    onHydrateImportedRig: rig.hydrateFromImport,
    onSetAnimPreset: setAnimPreset,
    onAppendImportedClips: anim.appendImportedClips,
    onFocusAnimateWorkspace: focusAnimateWorkspace,
    pushToast,
  });

  // Debounced localStorage persistence (v4 namespace)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStudioData({
        finish: rig.finish,
        proportions: rig.proportions,
        wardrobe: rig.wardrobe,
        physics: rig.physics,
        pose: rig.pose,
        expression: rig.expression,
        capturedKeyframes: rig.capturedKeyframes,
        customPresets: rig.customPresets,
        animationClips: anim.customClips,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    rig.finish,
    rig.proportions,
    rig.wardrobe,
    rig.physics,
    rig.pose,
    rig.expression,
    rig.capturedKeyframes,
    rig.customPresets,
    anim.customClips,
  ]);

  // Clear toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Keyboard shortcuts (Space, Cmd/Ctrl+Z, R, [, Arrows/K/O in Animate)
  const addKeyframeRef = useRef(anim.handleAddKeyframeAtPlayhead);
  addKeyframeRef.current = anim.handleAddKeyframeAtPlayhead;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      unlockStudioAudio();
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (isAnimateWorkspace) {
          if (e.shiftKey) anim.handleAnimRedo();
          else anim.handleAnimUndo();
        } else {
          if (e.shiftKey) rig.handleRedo();
          else rig.handleUndo();
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (isAnimateWorkspace) {
          anim.setIsClipPlaying((p) => !p);
        } else {
          setIsPlaying((p) => !p);
        }
      } else if (isAnimateWorkspace && e.key === 'ArrowLeft') {
        e.preventDefault();
        anim.handleStepFrame(-1);
      } else if (isAnimateWorkspace && e.key === 'ArrowRight') {
        e.preventDefault();
        anim.handleStepFrame(1);
      } else if (isAnimateWorkspace && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        addKeyframeRef.current();
      } else if (isAnimateWorkspace && e.key.toLowerCase() === 'o') {
        anim.setShowOnionSkin((v) => !v);
      } else if (e.key.toLowerCase() === 'r') {
        if (isAnimateWorkspace) anim.setShowAnimateHandles((v) => !v);
        else setShowRig((v) => !v);
      } else if (e.key === '[') {
        setIsDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAnimateWorkspace,
    rig.handleUndo,
    rig.handleRedo,
    anim.handleAnimUndo,
    anim.handleAnimRedo,
    anim.handleStepFrame,
    anim.setIsClipPlaying,
    anim.setShowOnionSkin,
    anim.setShowAnimateHandles,
  ]);

  const handleSelectView = useCallback(
    (next: ActiveViewFilter) => {
      if (next !== activeView && next !== 'ALL') {
        setHopTurnTrigger((n) => n + 1);
      }
      setActiveView(next);
    },
    [activeView]
  );

  const handleStageModeChange = useCallback((nextMode: StageRenderMode) => {
    unlockStudioAudio();
    setStageMode((prev) => {
      if (prev === nextMode) return prev;
      playStudioSfx('switch_mode', nextMode === '3D' ? 1.08 : 0.94);
      return nextMode;
    });
  }, []);

  const handleSelectWorkspace = useCallback(
    (next: WorkspaceSection) => {
      unlockStudioAudio();
      setWorkspace(next);
      setIsDrawerOpen(true);
      if (next === 'STYLE' || next === 'EXPRESS') {
        setShowRig(false);
      } else if (next === 'ANIMATE') {
        anim.setIsClipPlaying(false);
      }
    },
    [anim.setIsClipPlaying]
  );

  const handleSelectSlotFromStage = useCallback(
    (slotId: WardrobeSlotId) => {
      setSelectedSlotId(slotId);
      if (workspace !== 'RIG') {
        setWorkspace('STYLE');
        setCustomizeMode('WARDROBE');
        setIsDrawerOpen(true);
      }
    },
    [workspace]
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

  const handleToggleAudioMute = useCallback(() => {
    unlockStudioAudio();
    setIsAudioMuted((prev) => {
      const next = !prev;
      setStudioAudioMuted(next);
      pushToast(next ? 'Sound muted' : 'Sound on');
      return next;
    });
  }, [pushToast]);

  const activePanelSection: WorkspaceSection =
    mobileSection === 'STAGE' ? workspace : mobileSection;
  const showFullCatalog = activePanelSection === 'STYLE' && customizeMode === 'CATALOG';

  return (
    <div
      onPointerDownCapture={unlockStudioAudio}
      className={`${embeddedInShell ? 'flex-1 min-h-0' : 'h-screen'} w-full bg-[#0A1313] text-[#F7F1E5] flex flex-col overflow-hidden`}
      data-testid="puppet-workbench"
    >
      {/* TOP BAR — Calm 3-Zone Studio Header (or compact sub-bar when embedded in StudioTopBar) */}
      <header className={`shrink-0 ${embeddedInShell ? 'h-[44px]' : 'h-[52px]'} px-4 bg-[#0C1415] border-b border-white/[0.07] flex items-center justify-between gap-6`}>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className={`${embeddedInShell ? 'text-xs uppercase tracking-[0.12em] text-[#D8B490]' : 'text-sm lg:text-[15px] text-[#F7F1E5]'} font-bold whitespace-nowrap`}>
            {embeddedInShell ? 'Puppet Studio' : 'Hearth & Roast'}
          </span>
        </div>

        <nav
          aria-label="Studio sections"
          className="hidden lg:flex items-center gap-1 p-1 rounded-lg bg-[#080F10]"
        >
          {WORKSPACE_TABS.map((tab) => {
            const isActive = workspace === tab.id && isDrawerOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectWorkspace(tab.id)}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-[#1A292B] text-[#F7F1E5] shadow-[0_1px_2px_rgba(0,0,0,0.35)]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]/90'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5">
            {!embeddedInShell && (
              <button
                type="button"
                aria-label={isAudioMuted ? 'Unmute sound' : 'Mute sound'}
                aria-pressed={isAudioMuted}
                onClick={handleToggleAudioMute}
                className="p-2 rounded-lg text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.06] transition-colors"
                title={isAudioMuted ? 'Unmute sound' : 'Mute sound'}
              >
                {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              aria-label="Undo"
              disabled={isAnimateWorkspace ? !anim.canAnimUndo : !rig.canUndo}
              onClick={isAnimateWorkspace ? anim.handleAnimUndo : rig.handleUndo}
              className="p-2 rounded-lg text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              disabled={isAnimateWorkspace ? !anim.canAnimRedo : !rig.canRedo}
              onClick={isAnimateWorkspace ? anim.handleAnimRedo : rig.handleRedo}
              className="p-2 rounded-lg text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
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
            Save &amp; Share
          </button>
        </div>
      </header>

      {/* 2-COLUMN WORKSPACE (Unified Drawer + PixiJS 2D/3D Stage) */}
      {showFullCatalog ? (
        <WardrobeCatalogInspector
          key={`${catalogInitialCat}:${catalogInitialSlot}`}
          finish={rig.finish}
          proportions={rig.proportions}
          wardrobe={rig.wardrobe}
          physics={rig.physics}
          pose={rig.pose}
          customPresets={rig.customPresets}
          initialCategory={catalogInitialCat}
          initialSlotId={catalogInitialSlot}
          onUpdateWardrobe={rig.handleUpdateWardrobe}
          onSelectBodyArchetype={rig.handleSelectBodyArchetype}
          onApplyPreset={rig.handleApplyPreset}
          onJumpToSlotEditor={(slotId) => {
            setSelectedSlotId(slotId);
            setCustomizeMode('WARDROBE');
            setWorkspace('STYLE');
            setMobileSection('STYLE');
            setIsDrawerOpen(true);
          }}
          onBackToWardrobe={() => setCustomizeMode('WARDROBE')}
          onToast={pushToast}
        />
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <aside
            aria-label="Studio tools panel"
            className={`${mobileSection !== 'STAGE' ? 'flex' : 'hidden'} ${
              isDrawerOpen ? 'lg:flex' : 'lg:hidden'
            } flex-col w-full lg:w-[348px] xl:w-[364px] shrink-0 bg-[#111A1B] border-r border-white/[0.07] min-h-0`}
          >
            {activePanelSection === 'STYLE' && (
              <WardrobePanel
                selectedSlotId={selectedSlotId}
                onSelectSlot={setSelectedSlotId}
                wardrobe={rig.wardrobe}
                onUpdateWardrobe={rig.handleUpdateWardrobe}
                onSelectBodyArchetype={rig.handleSelectBodyArchetype}
                activePresetId={rig.activePresetId}
                customPresets={rig.customPresets}
                onApplyPreset={rig.handleApplyPreset}
                onStripAll={rig.handleStripAll}
                onOpenCatalog={() => {
                  setCatalogInitialCat('ALL');
                  setCatalogInitialSlot('ALL');
                  setCustomizeMode('CATALOG');
                }}
                onSaveCustomPreset={rig.handleSaveCustomPreset}
                onDeleteCustomPreset={rig.handleDeleteCustomPreset}
              />
            )}

            {activePanelSection === 'EXPRESS' && (
              <ExpressionPanel
                expression={rig.expression}
                onSelectPreset={rig.handleSelectExpressionPreset}
                onUpdateExpression={rig.handleUpdateExpression}
                onCheckpoint={rig.pushUndoCheckpoint}
                onReset={rig.handleResetExpression}
              />
            )}

            {activePanelSection === 'ANIMATE' && (
              <AnimatePanel
                clips={anim.allClips}
                activeClip={anim.activeClip}
                activePose={anim.activeStopMotionPose}
                parkedKeyframe={anim.parkedKeyframe}
                hasCopiedPose={anim.hasCopiedPose}
                onSelectClip={anim.handleSelectClip}
                onUpdateClipMeta={anim.handleUpdateClipMeta}
                onRenameKeyframe={anim.handleRenameKeyframe}
                onCreateBlankClip={anim.handleCreateBlankClip}
                onBakeFromProcedural={anim.handleBakeFromProcedural}
                onDuplicateClip={anim.handleDuplicateClip}
                onDeleteClip={anim.handleDeleteClip}
                onReverseClip={anim.handleReverseClip}
                onSpaceKeysEvenly={anim.handleSpaceKeysEvenly}
                onMakePingPong={anim.handleMakePingPong}
                onSculptPoseStart={anim.pushAnimUndoCheckpoint}
                onSculptPose={anim.handleSculptMotion}
                onCopyPose={anim.handleCopyPose}
                onPastePose={anim.handlePastePose}
                onFlipPose={anim.handleFlipPose}
                onResetPose={anim.handleResetPose}
                onMirrorArms={anim.handleMirrorArms}
              />
            )}

            {activePanelSection === 'RIG' && (
              <InspectorPanel
                finish={rig.finish}
                onSelectFinish={rig.handleSelectFinish}
                activeArchetypeId={rig.wardrobe.bodyArchetype}
                proportions={rig.proportions}
                onUpdateProportions={rig.handleUpdateProportions}
                pose={rig.pose}
                onUpdatePose={rig.handleUpdatePose}
                physics={rig.physics}
                onUpdatePhysics={rig.handleUpdatePhysics}
                onResetProportions={rig.handleResetProportions}
                onResetPose={rig.handleResetPose}
                onTriggerPhysicsImpulse={triggerImpulse}
                capturedKeyframes={rig.capturedKeyframes}
                onCaptureKeyframe={rig.handleCaptureKeyframe}
                onApplyKeyframe={rig.handleApplyKeyframe}
                onDeleteKeyframe={rig.handleDeleteKeyframe}
                layersSlot={
                  <LayersPanel
                    embedded
                    inspectDir={layers.inspectDir}
                    inspectedDepth={layers.inspectedDepth}
                    userLayerOrder={layers.userLayerOrder}
                    useManualOrderOverride={layers.useManualOrderOverride}
                    onToggleManualOrderOverride={layers.toggleManualOrderOverride}
                    hiddenLayers={layers.hiddenLayers}
                    soloLayers={layers.soloLayers}
                    layerOpacity={layers.layerOpacity}
                    onToggleLayerHidden={layers.handleToggleLayerHidden}
                    onToggleLayerSolo={layers.handleToggleLayerSolo}
                    onClearSolo={layers.handleClearSolo}
                    onToggleGroupVisibility={layers.handleToggleGroupVisibility}
                    onReorderLayer={layers.handleReorderLayer}
                    onNudgeLayerOrder={layers.handleNudgeLayerOrder}
                    onChangeLayerOpacity={layers.handleChangeLayerOpacity}
                    onResetLayers={layers.handleResetLayers}
                  />
                }
              />
            )}
          </aside>

          {/* EXPANSIVE PIXIJS 2D + 3D STAGE VIEWPORT */}
          <main
            className={`${
              mobileSection === 'STAGE' ? 'flex' : 'hidden'
            } lg:flex flex-1 flex-col min-w-0 relative`}
          >
            {/* Quiet floating panel toggle */}
            <button
              type="button"
              aria-label={isDrawerOpen ? 'Hide tools panel' : 'Show tools panel'}
              title={isDrawerOpen ? 'Hide tools panel ([)' : 'Show tools panel ([)'}
              onClick={() => setIsDrawerOpen((v) => !v)}
              className="hidden lg:flex absolute top-3.5 left-3.5 z-20 items-center justify-center p-2 rounded-lg bg-[#10191A]/90 hover:bg-[#172527] border border-white/[0.08] text-[#F7F1E5]/65 hover:text-[#F7F1E5] transition-colors"
            >
              {isDrawerOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            {/* Compact view/2D-3D bar in Animate workspace (since TimelineDock sits at bottom) */}
            {isAnimateWorkspace && (
              <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#10191A]/92 border border-white/[0.09]">
                {stageMode === '2D' && (
                  <div role="group" aria-label="View angle" className="flex items-center gap-0.5">
                    {ANIMATE_VIEW_OPTS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.title}
                        onClick={() => handleSelectView(opt.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          activeView === opt.id
                            ? 'bg-[#D4603A] text-[#F7F1E5]'
                            : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
                {stageMode === '3D' && (
                  <div className="flex items-center gap-1 px-1 text-[11px] font-medium text-[#8AE0D4]">
                    <span>3D · {DIRECTION_FRIENDLY[dioramaDir]}</span>
                    <button
                      type="button"
                      onClick={() => setResetCameraTrigger((n) => n + 1)}
                      aria-label="Center 3D view"
                      title="Center 3D view"
                      className="p-0.5 rounded hover:bg-white/10 text-[#F7F1E5]/70"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <div aria-hidden="true" className="h-3.5 w-px bg-white/[0.09]" />
                <div className="flex items-center p-0.5 rounded-lg bg-[#091112]">
                  <button
                    type="button"
                    onClick={() => handleStageModeChange('2D')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                      stageMode === '2D'
                        ? 'bg-[#52B3A6]/24 text-[#8AE0D4]'
                        : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                    }`}
                  >
                    <Layers2 className="w-3 h-3" />
                    2D
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageModeChange('3D')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                      stageMode === '3D'
                        ? 'bg-[#D4603A]/28 text-[#F5B097]'
                        : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                    }`}
                  >
                    <Box className="w-3 h-3" />
                    3D
                  </button>
                </div>
              </div>
            )}

            {/* Contextual bone drag / pose capture bar — shown ONLY while dragging or Bones active */}
            {(dragFeedback || (!isAnimateWorkspace && (showRig || rig.poseHasOverrides))) && (
              <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#10191A]/95 border border-white/[0.1] max-w-[calc(100%-24px)]">
                {dragFeedback ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F7F1E5]">
                    <span>{dragFeedback.label}</span>
                    <span className="font-mono tabular-nums text-[#8AE0D4]">
                      {dragFeedback.readout}
                    </span>
                  </div>
                ) : (
                  <>
                    <span className="hidden sm:inline text-[11px] text-[#8AE0D4] font-medium whitespace-nowrap">
                      Connected Rig · 0px gap
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline h-3 w-px bg-white/[0.12]" />
                    <span className="hidden md:inline text-[11px] text-[#F7F1E5]/65 whitespace-nowrap">
                      Drag nodes to pose
                    </span>
                    <button
                      type="button"
                      onClick={() => rig.handleCaptureKeyframe()}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#52B3A6]/20 hover:bg-[#52B3A6]/30 text-[11px] font-medium text-[#8AE0D4] whitespace-nowrap"
                    >
                      <Bookmark className="w-3 h-3" />
                      Save Pose
                    </button>
                    {rig.poseHasOverrides && (
                      <button
                        type="button"
                        onClick={rig.handleResetPose}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D4603A]/20 hover:bg-[#D4603A]/30 text-[11px] font-medium text-[#F29A7C] whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <PuppetViewport
              exportSvgFnRef={exportSvgFnRef}
              exportSpriteStripFnRef={exportSpriteStripFnRef}
              activeView={activeView}
              showRig={isAnimateWorkspace ? anim.showAnimateHandles : showRig}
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
              preset={rig.currentRigPreset}
              onUpdatePose={rig.handleUpdatePose}
              onDragCommit={rig.pushUndoCheckpoint}
              hiddenLayers={layers.hiddenLayers}
              soloLayers={layers.soloLayers}
              layerOpacity={layers.layerOpacity}
              userLayerOrder={layers.userLayerOrder}
              useManualOrderOverride={layers.useManualOrderOverride}
              onDragFeedback={setDragFeedback}
              onSelectSlot={handleSelectSlotFromStage}
              onAnimTimeSample={handleAnimTimeSample}
              isAnimateMode={isAnimateWorkspace}
              customMotion={isAnimateWorkspace ? anim.activeStopMotionPose : null}
              prevOnionMotion={isAnimateWorkspace ? anim.adjacentOnion.prev?.pose ?? null : null}
              nextOnionMotion={isAnimateWorkspace ? anim.adjacentOnion.next?.pose ?? null : null}
              showOnionSkin={isAnimateWorkspace && anim.showOnionSkin && !anim.isClipPlaying}
              onSculptStart={anim.pushAnimUndoCheckpoint}
              onSculptMotion={anim.handleSculptMotion}
              stageMode={stageMode}
              onStageModeChange={handleStageModeChange}
              resetCameraTrigger={resetCameraTrigger}
              onDioramaDirChange={setDioramaDir}
              lightingConfig={activeLighting}
              hideBuiltInStageSwitcher
            />

            {/* Single cohesive floating Stage Toolbar (non-Animate workspaces) */}
            {!isAnimateWorkspace && (
              <StageToolbar
                activeView={activeView}
                onSelectView={handleSelectView}
                stageMode={stageMode}
                onStageModeChange={handleStageModeChange}
                dioramaDir={dioramaDir}
                onReset3DCamera={() => setResetCameraTrigger((n) => n + 1)}
                animPreset={animPreset}
                onSelectAnimPreset={(preset) => {
                  setAnimPreset(preset);
                  setScrubTime(null);
                  setIsPlaying(true);
                  if (preset === 'Hop Turn') {
                    setHopTurnTrigger((n) => n + 1);
                  }
                }}
                isPlaying={isPlaying}
                onTogglePlay={() => {
                  setScrubTime(null);
                  setIsPlaying((p) => !p);
                }}
                animSpeed={animSpeed}
                onAnimSpeedChange={setAnimSpeed}
                scrubTime={scrubTime}
                timelineLoopSec={TIMELINE_LOOP_SEC}
                timelineInputRef={timelineInputRef}
                timelineLabelRef={timelineLabelRef}
                onScrubChange={(val) => {
                  setScrubTime(val);
                  if (timelineLabelRef.current) {
                    timelineLabelRef.current.textContent = `${val.toFixed(2)}s`;
                  }
                }}
                onScrubRelease={() => setScrubTime(null)}
                onTriggerBounce={triggerImpulse}
                zoom={zoom}
                onZoomChange={setZoom}
                showRig={showRig}
                onToggleRig={() => setShowRig((v) => !v)}
                showGhosts={showGhosts}
                onToggleGhosts={() => setShowGhosts((v) => !v)}
                debugDepth={debugDepth}
                onToggleDebugDepth={() => setDebugDepth((v) => !v)}
                useStickerFilter={useStickerFilter}
                onToggleSticker={() => setUseStickerFilter((v) => !v)}
                lightingConfig={activeLighting}
                onLightingConfigChange={handleLightingChange}
              />
            )}

            {/* Stop-motion timeline scrubber dock (Animate workspace only) */}
            {isAnimateWorkspace && (
              <TimelineDock
                clip={anim.activeClip}
                playheadTime={anim.animPlayhead}
                isPlaying={anim.isClipPlaying}
                playbackSpeed={anim.clipPlaybackSpeed}
                selectedKeyframeId={anim.selectedKeyframeId}
                showOnionSkin={anim.showOnionSkin}
                showRigHandles={anim.showAnimateHandles}
                onTogglePlay={() => anim.setIsClipPlaying((p) => !p)}
                onPlaybackSpeedChange={anim.setClipPlaybackSpeed}
                onStepFrame={anim.handleStepFrame}
                onJumpKeyframe={anim.handleJumpKeyframe}
                onSeek={(t) => {
                  anim.setIsClipPlaying(false);
                  anim.setAnimPlayhead(t);
                }}
                onSelectKeyframe={(kf) => {
                  anim.setIsClipPlaying(false);
                  anim.setSelectedKeyframeId(kf.id);
                  anim.setAnimPlayhead(kf.timeSec);
                }}
                onAddKeyframeAtPlayhead={anim.handleAddKeyframeAtPlayhead}
                onDuplicateSelectedKeyframe={anim.handleDuplicateSelectedKeyframe}
                onDeleteSelectedKeyframe={anim.handleDeleteSelectedKeyframe}
                onMoveKeyframeStart={anim.pushAnimUndoCheckpoint}
                onMoveKeyframe={anim.handleMoveKeyframe}
                onChangeKeyframeEasing={anim.handleChangeKeyframeEasing}
                onToggleOnionSkin={() => anim.setShowOnionSkin((v) => !v)}
                onToggleLoop={() => anim.handleUpdateClipMeta({ loop: !anim.activeClip.loop })}
                onToggleRigHandles={() => anim.setShowAnimateHandles((v) => !v)}
                onSaveClipCopy={() => anim.handleDuplicateClip(anim.activeClip.id)}
              />
            )}

            {toast && (
              <div
                role="status"
                aria-live="polite"
                className={`absolute left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-lg bg-[#0C1415]/96 border border-[#52B3A6]/45 text-xs font-medium text-[#F7F1E5] shadow-xl pointer-events-none whitespace-nowrap ${
                  isAnimateWorkspace ? 'bottom-32' : 'bottom-18'
                }`}
              >
                {toast}
              </div>
            )}
          </main>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION (< lg) — Clean 5-Tab Bar */}
      <nav
        aria-label="Mobile studio navigation"
        className="lg:hidden shrink-0 h-14 grid grid-cols-5 bg-[#0C1415] border-t border-white/[0.07]"
      >
        {(
          [
            { id: 'STAGE', label: 'Stage', icon: Compass },
            { id: 'STYLE', label: 'Look', icon: Shirt },
            { id: 'EXPRESS', label: 'Mood', icon: Smile },
            { id: 'ANIMATE', label: 'Motion', icon: Film },
            { id: 'RIG', label: 'Body', icon: Sliders },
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
                if (id === 'ANIMATE') anim.setIsClipPlaying(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#7DD4C8] bg-white/[0.04]' : 'text-[#F7F1E5]/55'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Export / Updates / Import Dialog */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onCopyRigJson={exportsApi.handleCopyRigJson}
        onDownloadRigJson={exportsApi.handleDownloadRigJson}
        onExportLayerMap={exportsApi.handleExportLayerMap}
        onDownloadSvg={exportsApi.handleDownloadSvg}
        onExportTsBundle={exportsApi.handleExportTsBundle}
        onDownloadRuntimeZip={exportsApi.handleDownloadRuntimeZip}
        onCopyIntegrationPrompt={exportsApi.handleCopyIntegrationPrompt}
        onDownloadSystemUpdateZip={exportsApi.handleDownloadSystemUpdateZip}
        onCopySystemUpdatePrompt={exportsApi.handleCopySystemUpdatePrompt}
        onImportJson={exportsApi.handleImportJson}
        activeClipName={anim.activeClip.name}
        activeClipCount={anim.allClips.length}
        onDownloadActiveClipJson={exportsApi.handleDownloadActiveClipJson}
        onCopyActiveClipJson={exportsApi.handleCopyActiveClipJson}
        onDownloadAllClipsJson={exportsApi.handleDownloadAllClipsJson}
        onDownloadSpriteStripPng={exportsApi.handleDownloadSpriteStripPng}
        onDownloadTransparentSpriteSheetPng={exportsApi.handleDownloadTransparentSpriteSheetPng}
        onImportAnimationsJson={exportsApi.handleImportAnimationsJson}
      />
    </div>
  );
}

