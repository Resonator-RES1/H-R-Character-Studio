import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Compass,
  Download,
  Film,
  FlaskConical,
  Layers,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Shirt,
  Smile,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SIMULATION_ANIM_PRESETS } from '../puppetEngine/constants';
import { AnimatePanel } from './AnimatePanel';
import { ExportModal } from './ExportModal';
import { ExpressionPanel } from './ExpressionPanel';
import { InspectorPanel } from './InspectorPanel';
import { LayersPanel } from './LayersPanel';
import { PuppetViewport, type SpriteStripExportOptions } from './PuppetViewport';
import { TestPanel } from './TestPanel';
import { TimelineDock } from './TimelineDock';
import { WardrobePanel } from './WardrobePanel';
import { WardrobeCatalogInspector } from './WardrobeCatalogInspector';
import { useAnimationWorkspace } from './puppetHooks/useAnimationWorkspace';
import { useLayerStack } from './puppetHooks/useLayerStack';
import { useRigState } from './puppetHooks/useRigState';
import { useStudioExports } from './puppetHooks/useStudioExports';
import {
  setStudioAudioMuted,
  unlockStudioAudio,
  type StudioLightingShaderConfig,
} from '../shell';
import {
  DEFAULT_ISO_OVERLAYS,
  type IsoStageOverlays,
} from '../puppetEngine/isoWorldGrid';
import { loadStudioData, saveStudioData } from '../puppetEngine/storage';
import type {
  ActiveViewFilter,
  AnimationClip,
  AnimPresetId,
  DragFeedbackInfo,
  WardrobeCategoryId,
  WardrobeSlotId,
} from '../puppetEngine/types';

type WorkspaceSection = 'TEST' | 'CUSTOMIZE' | 'EXPRESS' | 'ANIMATE' | 'TECHNICAL' | 'LAYERS';
type CustomizeMode = 'WARDROBE' | 'CATALOG';
type MobileSection = 'STAGE' | 'TEST' | 'CUSTOMIZE' | 'EXPRESS' | 'ANIMATE' | 'LAYERS';

const TIMELINE_LOOP_SEC = 4.0;

const WORKSPACE_TABS: { id: WorkspaceSection; label: string }[] = [
  { id: 'TEST', label: 'Test' },
  { id: 'CUSTOMIZE', label: 'Customize' },
  { id: 'EXPRESS', label: 'Express' },
  { id: 'ANIMATE', label: 'Animate' },
  { id: 'TECHNICAL', label: 'Sculpt & Rig' },
  { id: 'LAYERS', label: 'Layers' },
];

export interface PuppetWorkbenchProps {
  lightingConfig?: StudioLightingShaderConfig;
  onExitToHub?: () => void;
}

export const PuppetWorkbench: React.FC<PuppetWorkbenchProps> = () => {
  const initialData = useMemo(() => loadStudioData(), []);

  // Workspace navigation & view state
  const [workspace, setWorkspace] = useState<WorkspaceSection>('CUSTOMIZE');
  const [customizeMode, setCustomizeMode] = useState<CustomizeMode>('WARDROBE');
  const [mobileSection, setMobileSection] = useState<MobileSection>('STAGE');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveViewFilter>('ALL');
  const [selectedSlotId, setSelectedSlotId] = useState<WardrobeSlotId>('apron');
  const [catalogInitialSlot, setCatalogInitialSlot] = useState<WardrobeSlotId | 'ALL'>('ALL');
  const [catalogInitialCat, setCatalogInitialCat] = useState<WardrobeCategoryId | 'ALL'>('ALL');

  // Stage overlays (Sticker border toggle OFF by default per Style 4 spec)
  const [showRig, setShowRig] = useState<boolean>(false);
  const [showGhosts, setShowGhosts] = useState<boolean>(false);
  const [debugDepth, setDebugDepth] = useState<boolean>(false);
  const [useStickerFilter, setUseStickerFilter] = useState<boolean>(false);
  const [linkedCamera, setLinkedCamera] = useState<boolean>(true);
  const [isoOverlays, setIsoOverlays] = useState<IsoStageOverlays>(() => ({
    ...DEFAULT_ISO_OVERLAYS,
  }));
  const [zoom, setZoom] = useState<number>(1.0);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);

  const handleToggleIsoOverlay = useCallback((key: keyof IsoStageOverlays) => {
    setIsoOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleGhostWorkstation = useCallback(() => {
    setIsoOverlays((prev) => ({ ...prev, ghostWorkstation: !prev.ghostWorkstation }));
  }, []);

  const handleToggleLinkedCamera = useCallback(() => {
    setLinkedCamera((v) => !v);
  }, []);

  const handleToggleDrawer = useCallback(() => {
    setIsDrawerOpen((v) => !v);
  }, []);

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
    setWorkspace('TECHNICAL');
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

  const layers = useLayerStack(
    activeView,
    pushToast,
    rig.wardrobe.hatStyle !== 'none',
    Boolean(rig.wardrobe.tucked)
  );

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

  const handleSelectWorkspace = useCallback(
    (next: WorkspaceSection) => {
      unlockStudioAudio();
      setWorkspace(next);
      setIsDrawerOpen(true);
      if (next === 'TECHNICAL') {
        setShowRig(true);
      } else if (next === 'CUSTOMIZE' || next === 'EXPRESS') {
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
      if (workspace !== 'TECHNICAL') {
        setWorkspace('CUSTOMIZE');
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
      pushToast(next ? 'Studio sound muted' : 'Studio sound enabled');
      return next;
    });
  }, [pushToast]);

  const activePanelSection: WorkspaceSection =
    mobileSection === 'STAGE' ? workspace : mobileSection;
  const showFullCatalog = activePanelSection === 'CUSTOMIZE' && customizeMode === 'CATALOG';
  const activeAnimShort =
    SIMULATION_ANIM_PRESETS.find((p) => p.id === animPreset)?.shortLabel ?? animPreset;

  return (
    <div
      onPointerDownCapture={unlockStudioAudio}
      className="flex-1 min-h-0 w-full bg-[#0A1313] text-[#F7F1E5] flex flex-col overflow-hidden"
    >
      {/* WORKBENCH SUB-BAR — Clean 3-Zone Studio Contract */}
      <header className="shrink-0 h-[44px] px-4 bg-[#0B1213] border-b border-white/[0.08] flex items-center justify-between gap-6">
        <div className="text-xs font-semibold tracking-wide uppercase text-[#7DD4C8]/85 whitespace-nowrap shrink-0">
          Character Studio
        </div>

        <nav
          aria-label="Studio workspaces"
          className="hidden lg:flex items-center gap-7 h-full"
        >
          {WORKSPACE_TABS.map((tab) => {
            const isActive = workspace === tab.id && isDrawerOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectWorkspace(tab.id)}
                className={`relative h-full flex items-center text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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
              aria-label={isAudioMuted ? 'Unmute studio sound' : 'Mute studio sound'}
              aria-pressed={isAudioMuted}
              onClick={handleToggleAudioMute}
              className="p-2 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.07] transition-colors"
              title={isAudioMuted ? 'Unmute studio sound' : 'Mute studio sound'}
            >
              {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Undo"
              disabled={isAnimateWorkspace ? !anim.canAnimUndo : !rig.canUndo}
              onClick={isAnimateWorkspace ? anim.handleAnimUndo : rig.handleUndo}
              className="p-2 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              disabled={isAnimateWorkspace ? !anim.canAnimRedo : !rig.canRedo}
              onClick={isAnimateWorkspace ? anim.handleAnimRedo : rig.handleRedo}
              className="p-2 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.07] disabled:opacity-25 transition-colors"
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
            setWorkspace('CUSTOMIZE');
            setMobileSection('CUSTOMIZE');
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
            } flex-col w-full lg:w-[348px] xl:w-[364px] shrink-0 border-r border-white/[0.08] min-h-0`}
          >
            {activePanelSection === 'TEST' && (
              <TestPanel
                activeView={activeView}
                onSelectView={handleSelectView}
                zoom={zoom}
                onZoomChange={setZoom}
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
                showRig={showRig}
                onToggleRig={() => setShowRig((v) => !v)}
                showGhosts={showGhosts}
                onToggleGhosts={() => setShowGhosts((v) => !v)}
                debugDepth={debugDepth}
                onToggleDebugDepth={() => setDebugDepth((v) => !v)}
                useStickerFilter={useStickerFilter}
                onToggleSticker={() => setUseStickerFilter((v) => !v)}
                isoOverlays={isoOverlays}
                onToggleIsoOverlay={handleToggleIsoOverlay}
                linkedCamera={linkedCamera}
                onToggleLinkedCamera={handleToggleLinkedCamera}
              />
            )}

            {activePanelSection === 'CUSTOMIZE' && (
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
                onRandomizeLook={rig.handleRandomizeLook}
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

            {activePanelSection === 'TECHNICAL' && (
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
              />
            )}

            {activePanelSection === 'LAYERS' && (
              <LayersPanel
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
                hatEquipped={rig.wardrobe.hatStyle !== 'none'}
              />
            )}
          </aside>

          {/* EXPANSIVE PIXIJS 2D + 3D STAGE VIEWPORT */}
          <main
            className={`${
              mobileSection === 'STAGE' ? 'flex' : 'hidden'
            } lg:flex flex-1 flex-col min-w-0 relative`}
          >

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
              linkedCamera={linkedCamera}
              onToggleLinkedCamera={handleToggleLinkedCamera}
              overlays={isoOverlays}
              onToggleGhostWorkstation={handleToggleGhostWorkstation}
              isDrawerOpen={isDrawerOpen}
              onToggleDrawer={handleToggleDrawer}
            />

            {/* Bottom stage control row: playback/zoom on left, rig pose/capture readout on right (zero quadrant-header overlap) */}
            {!isAnimateWorkspace && (
              <div className="absolute bottom-3 left-4 right-4 z-20 pointer-events-none flex items-center justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-[#0D1A1A]/90 border border-white/[0.09]">
                  <button
                    type="button"
                    aria-label={isPlaying && scrubTime === null ? 'Pause animation' : 'Play animation'}
                    onClick={() => {
                      setScrubTime(null);
                      setIsPlaying((p) => !p);
                    }}
                    className="p-1 rounded hover:bg-white/10 text-[#6CC7BB] transition-colors"
                  >
                    {isPlaying && scrubTime === null ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectWorkspace('TEST')}
                    title="Open Test panel"
                    className="text-[11px] font-medium text-[#F7F1E5]/80 hover:text-[#F7F1E5] px-1 whitespace-nowrap"
                  >
                    {activeAnimShort}
                  </button>
                  <span aria-hidden="true" className="text-[#F7F1E5]/20 text-[11px]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom(1.0)}
                    title="Reset zoom to 100%"
                    className="font-mono text-[11px] tabular-nums text-[#F7F1E5]/55 hover:text-[#F7F1E5] px-1"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                </div>

                {(dragFeedback || showRig || rig.poseHasOverrides) && (
                  <div className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B1515]/94 border border-white/[0.1]">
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
                          Drag bone nodes to pose
                        </span>
                        <button
                          type="button"
                          onClick={() => rig.handleCaptureKeyframe()}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#52B3A6]/20 hover:bg-[#52B3A6]/30 text-[11px] font-medium text-[#8AE0D4] whitespace-nowrap"
                        >
                          <Bookmark className="w-3 h-3" />
                          Capture
                        </button>
                        {rig.poseHasOverrides && (
                          <button
                            type="button"
                            onClick={rig.handleResetPose}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4603A]/20 hover:bg-[#D4603A]/30 text-[11px] font-medium text-[#F29A7C] whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Drag feedback badge in Animate workspace — sits cleanly above the timeline dock */}
            {isAnimateWorkspace && dragFeedback && (
              <div className="absolute bottom-[84px] right-4 z-20 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#0B1515]/94 border border-white/[0.1] text-xs font-medium text-[#F7F1E5]">
                <span>{dragFeedback.label}</span>
                <span className="font-mono tabular-nums text-[#8AE0D4]">
                  {dragFeedback.readout}
                </span>
              </div>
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
                className={`absolute left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-lg bg-[#0B1213]/96 border border-[#52B3A6]/45 text-xs font-medium text-[#F7F1E5] shadow-xl pointer-events-none whitespace-nowrap ${
                  isAnimateWorkspace ? 'bottom-32' : 'bottom-4'
                }`}
              >
                {toast}
              </div>
            )}
          </main>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION (< lg) */}
      <nav
        aria-label="Mobile studio navigation"
        className="lg:hidden shrink-0 h-14 grid grid-cols-6 bg-[#0B1213] border-t border-white/[0.08]"
      >
        {(
          [
            { id: 'STAGE', label: 'Stage', icon: Compass },
            { id: 'EXPRESS', label: 'Express', icon: Smile },
            { id: 'ANIMATE', label: 'Animate', icon: Film },
            { id: 'CUSTOMIZE', label: 'Customize', icon: Shirt },
            { id: 'TEST', label: 'Test', icon: FlaskConical },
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
                if (id === 'ANIMATE') anim.setIsClipPlaying(false);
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

      {/* Export / Updates / Import Dialog */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        assetLabel={rig.activePresetMeta?.label ?? 'Custom Capsule'}
        assetSubtitle={`${rig.activePresetMeta?.role ?? 'custom'} · L01–L16`}
        onCopyRigJson={exportsApi.handleCopyRigJson}
        onDownloadRigJson={exportsApi.handleDownloadRigJson}
        onExportLayerMap={exportsApi.handleExportLayerMap}
        onDownloadSvg={exportsApi.handleDownloadSvg}
        onExportTsBundle={exportsApi.handleExportTsBundle}
        onDownloadRuntimeZip={exportsApi.handleDownloadRuntimeZip}
        onCopyIntegrationPrompt={exportsApi.handleCopyIntegrationPrompt}
        onDownloadSystemUpdateZip={exportsApi.handleDownloadSystemUpdateZip}
        onCopySystemUpdatePrompt={exportsApi.handleCopySystemUpdatePrompt}
        onDownloadSingleSystemFile={exportsApi.handleDownloadSingleSystemFile}
        onDownloadDeltaSystemZip={exportsApi.handleDownloadDeltaSystemZip}
        onStatusMessage={pushToast}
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
