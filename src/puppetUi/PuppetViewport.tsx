import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Layers2, RotateCcw } from 'lucide-react';
import {
  applyCapsuleSpringImpulse,
  areCapsuleSpringsSettled,
  clamp,
  computeCapsuleMetrics,
  createCapsuleSprings,
  evaluateCapsuleRig,
  hitTestCapsuleWardrobeSlot,
  solveCapsuleDepthOrder,
  stepCapsuleSprings,
} from '../puppetEngine/capsuleEngine';
import { evaluateAnimationClipPose } from '../puppetEngine/animationSystem';
import { DEFAULT_EXPRESSION } from '../puppetEngine/expressionEngine';
import {
  createExpressionInferenceState,
  isExpressionInferenceSettled,
  stepExpressionInference,
} from '../puppetEngine/expressionInference';
import {
  createStageStaticBackdrop,
  ensureStickerBuffer,
  renderCapsulePuppetToContext,
  renderCapsuleStageFrame,
  type StageViewSlot,
  type StickerScratchBuffer,
} from '../puppetEngine/capsuleRenderer';
import { renderStyle4VectorSvgSheet } from '../puppetEngine/puppetExport/capsuleSvgExport';
import { DIRECTION_META, DIRECTIONS } from '../puppetEngine/constants';
import {
  createPixiStudioStage,
  type PixiStageInstance,
} from '../shell/stage/pixiStageEngine';
import type { StageRenderMode } from '../shell/stage/dioramaMath';
import { playStudioSfx, unlockStudioAudio } from '../shell/stage/studioAudio';
import type { StudioLightingShaderConfig } from '../shell/studioLighting';
import type {
  ActiveViewFilter,
  AnimationClip,
  AnimPresetId,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsulePoseConfig,
  CapsuleRigPreset,
  Direction4,
  DragFeedbackInfo,
  SolvedCapsuleDepthResult,
  StopMotionPose,
  WardrobeSlotId,
} from '../puppetEngine/types';

export interface SpriteStripExportOptions {
  transparent?: boolean;
}

export interface PuppetViewportProps {
  exportSvgFnRef: React.MutableRefObject<(() => string | null) | null>;
  exportSpriteStripFnRef?: React.MutableRefObject<
    ((clip: AnimationClip, options?: SpriteStripExportOptions) => string | null) | null
  >;
  activeView: ActiveViewFilter;
  showRig: boolean;
  showGhosts: boolean;
  debugDepth: boolean;
  useStickerFilter: boolean;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  animPreset: AnimPresetId;
  isPlaying: boolean;
  animSpeed: number;
  scrubTime: number | null;
  impulseTrigger: number;
  hopTurnTrigger: number;
  preset: CapsuleRigPreset;
  onUpdatePose: (patch: Partial<CapsulePoseConfig>) => void;
  onDragCommit?: () => void;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  userLayerOrder: CapsuleLayerId[];
  useManualOrderOverride: boolean;
  onDragFeedback: (info: DragFeedbackInfo | null) => void;
  onSelectSlot: (slotId: WardrobeSlotId) => void;
  onAnimTimeSample?: (timeSec: number) => void;
  // Stop-motion Animate mode props
  isAnimateMode?: boolean;
  customMotion?: StopMotionPose | null;
  prevOnionMotion?: StopMotionPose | null;
  nextOnionMotion?: StopMotionPose | null;
  showOnionSkin?: boolean;
  onSculptStart?: () => void;
  onSculptMotion?: (patch: Partial<StopMotionPose>) => void;
  onSculptCommit?: () => void;
  // Optional controlled 2D / 3D stage mode for unified StageToolbar
  stageMode?: StageRenderMode;
  onStageModeChange?: (mode: StageRenderMode) => void;
  resetCameraTrigger?: number;
  onDioramaDirChange?: (dir: Direction4) => void;
  lightingConfig?: StudioLightingShaderConfig;
  hideBuiltInStageSwitcher?: boolean;
}

const DRAGGABLE_NODES: { id: CapsuleNodeId; label: string }[] = [
  { id: 'headFace', label: 'Look Direction' },
  { id: 'bodyCom', label: 'Body Lean' },
  { id: 'nearHand', label: 'Front Arm' },
  { id: 'farHand', label: 'Back Arm' },
  { id: 'nearElbow', label: 'Front Elbow' },
  { id: 'farElbow', label: 'Back Elbow' },
  { id: 'crownAnchor', label: 'Head Tilt' },
];

const ANIMATE_DRAGGABLE_NODES: { id: CapsuleNodeId; label: string }[] = [
  { id: 'headFace', label: 'Look Direction' },
  { id: 'bodyCom', label: 'Hop & Lean' },
  { id: 'nearHand', label: 'Front Arm' },
  { id: 'farHand', label: 'Back Arm' },
  { id: 'nearElbow', label: 'Front Elbow' },
  { id: 'farElbow', label: 'Back Elbow' },
  { id: 'crownAnchor', label: 'Head Tilt' },
  { id: 'nearFoot', label: 'Front Foot' },
  { id: 'farFoot', label: 'Back Foot' },
];

export const PuppetViewport = React.memo(function PuppetViewport({
  exportSvgFnRef,
  exportSpriteStripFnRef,
  activeView,
  showRig,
  showGhosts,
  debugDepth,
  useStickerFilter,
  zoom,
  onZoomChange,
  animPreset,
  isPlaying,
  animSpeed,
  scrubTime,
  impulseTrigger,
  hopTurnTrigger,
  preset,
  onUpdatePose,
  onDragCommit,
  hiddenLayers,
  soloLayers,
  layerOpacity,
  userLayerOrder,
  useManualOrderOverride,
  onDragFeedback,
  onSelectSlot,
  onAnimTimeSample,
  isAnimateMode = false,
  customMotion = null,
  prevOnionMotion = null,
  nextOnionMotion = null,
  showOnionSkin = false,
  onSculptStart,
  onSculptMotion,
  onSculptCommit,
  stageMode: controlledStageMode,
  onStageModeChange,
  resetCameraTrigger = 0,
  onDioramaDirChange,
  lightingConfig,
  hideBuiltInStageSwitcher = false,
}: PuppetViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pixiMountRef = useRef<HTMLDivElement | null>(null);
  const pixiStageRef = useRef<PixiStageInstance | null>(null);
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticKeyRef = useRef<string>('');
  const stickerBufferRef = useRef<StickerScratchBuffer | null>(null);

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 560 });
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [internalStageMode, setInternalStageMode] = useState<StageRenderMode>('2D');
  const stageMode = controlledStageMode ?? internalStageMode;
  const setStageMode = (next: StageRenderMode) => {
    setInternalStageMode(next);
    onStageModeChange?.(next);
  };
  const [dioramaDir, setDioramaDir] = useState<Direction4>('SE');
  const [pixiReady, setPixiReady] = useState<boolean>(false);

  const hoveredNodeKeyRef = useRef<string | null>(null);
  const activeDragKeyRef = useRef<string | null>(null);
  const springsRef = useRef(createCapsuleSprings());
  const expressionInferenceRef = useRef(
    createExpressionInferenceState(
      preset.expression ?? { ...DEFAULT_EXPRESSION, liveFaceEnabled: false }
    )
  );
  const animTimeRef = useRef<number>(0);
  const lastSampleReportRef = useRef<number>(0);
  const dirtyRef = useRef<boolean>(true);
  const lastFramesRef = useRef<Record<Direction4, CapsuleEvaluatedFrame> | null>(null);

  const dpr = pixiStageRef.current
    ? pixiStageRef.current.app.renderer.resolution
    : typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, 2)
      : 1;
  const cw = viewportSize.w;
  const ch = viewportSize.h;
  const visibleDirs: Direction4[] = activeView === 'ALL' ? DIRECTIONS : [activeView];
  const isGrid2x2 = activeView === 'ALL' && cw < 560;

  // Compact 1.30H capsule framing (generous studio presence across all 4 quadrants)
  const gridSafeBottom = isGrid2x2 ? Math.max(96, Math.round(ch * 0.14)) : 0;
  const gridAvailH = isGrid2x2 ? Math.max(260, ch - gridSafeBottom - 16) : ch;
  const baseScale = isGrid2x2
    ? Math.min((cw * 0.49) / 185, (gridAvailH * 0.48) / 225) * zoom
    : activeView === 'ALL'
      ? Math.min(cw / 650, ch / 235) * zoom
      : Math.min(cw / 225, ch / 235) * zoom;

  const metrics = useMemo(() => computeCapsuleMetrics(preset.proportions), [preset.proportions]);
  const estHeightPx = (metrics.bodyHeight + 24) * baseScale;
  const floorY = Math.round(ch * 0.55 + estHeightPx * 0.44) + panOffset.y;
  const crownY = floorY - (metrics.bodyHeight + 16) * baseScale;
  const seatY = floorY - 14 * baseScale;
  const gridRow0FloorY = Math.round(18 + gridAvailH * 0.42) + panOffset.y;
  const gridRow1FloorY = Math.round(18 + gridAvailH * 0.90) + panOffset.y;

  const solvedDepthByDir = useMemo(() => {
    if (!debugDepth) return null;
    const map = {} as Record<Direction4, SolvedCapsuleDepthResult>;
    for (const d of DIRECTIONS) {
      map[d] = solveCapsuleDepthOrder(d, userLayerOrder, useManualOrderOverride);
    }
    return map;
  }, [debugDepth, userLayerOrder, useManualOrderOverride]);

  const layoutSlots = useMemo(
    () =>
      visibleDirs.map((dir, idx) => {
        let cx: number;
        let fy: number;
        if (isGrid2x2) {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          cx = (col === 0 ? cw * 0.26 : cw * 0.74) + panOffset.x;
          fy = row === 0 ? gridRow0FloorY : gridRow1FloorY;
        } else {
          const padX = Math.max(76, cw * 0.13);
          cx =
            (visibleDirs.length === 1
              ? cw * 0.5
              : padX + ((cw - padX * 2) * idx) / (visibleDirs.length - 1)) + panOffset.x;
          fy = floorY;
        }
        const meta = DIRECTION_META[dir];
        return {
          dir,
          cx,
          floorY: fy,
          scale: baseScale,
          mirror: (meta.mirror ? -1 : 1) as 1 | -1,
        };
      }),
    [visibleDirs, isGrid2x2, cw, panOffset.x, gridRow0FloorY, gridRow1FloorY, floorY, baseScale]
  );

  const layoutSlotsRef = useRef(layoutSlots);
  layoutSlotsRef.current = layoutSlots;

  const baseStaticKey = useMemo(() => {
    const viewSig = layoutSlots
      .map((v) => `${v.dir}:${v.cx.toFixed(1)},${v.floorY.toFixed(1)},${v.scale.toFixed(3)}`)
      .join('|');
    return `${cw}x${ch}@${dpr}|${isGrid2x2 ? 1 : 0}|${activeView}|${crownY.toFixed(1)}|${floorY.toFixed(1)}|${preset.proportions.capsuleHeight.toFixed(2)}:${preset.proportions.capsuleWidth.toFixed(2)}|${viewSig}`;
  }, [
    cw,
    ch,
    dpr,
    isGrid2x2,
    activeView,
    crownY,
    floorY,
    preset.proportions.capsuleHeight,
    preset.proportions.capsuleWidth,
    layoutSlots,
  ]);

  const configRef = useRef({
    cw,
    ch,
    dpr,
    isGrid2x2,
    activeView,
    showRig,
    showGhosts,
    debugDepth,
    useStickerFilter,
    animPreset,
    isPlaying,
    animSpeed,
    scrubTime,
    preset,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    userLayerOrder,
    useManualOrderOverride,
    solvedDepthByDir,
    crownY,
    seatY,
    floorY,
    baseStaticKey,
    onAnimTimeSample,
    isAnimateMode,
    customMotion,
    prevOnionMotion,
    nextOnionMotion,
    showOnionSkin,
    stageMode,
    zoom,
    panOffset,
    onZoomChange,
    onUpdatePose,
    onDragCommit,
    onDragFeedback,
    onSelectSlot,
    onSculptStart,
    onSculptMotion,
    onSculptCommit,
    lightingConfig,
  });
  configRef.current = {
    cw,
    ch,
    dpr,
    isGrid2x2,
    activeView,
    showRig,
    showGhosts,
    debugDepth,
    useStickerFilter,
    animPreset,
    isPlaying,
    animSpeed,
    scrubTime,
    preset,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    userLayerOrder,
    useManualOrderOverride,
    solvedDepthByDir,
    crownY,
    seatY,
    floorY,
    baseStaticKey,
    onAnimTimeSample,
    isAnimateMode,
    customMotion,
    prevOnionMotion,
    nextOnionMotion,
    showOnionSkin,
    stageMode,
    zoom,
    panOffset,
    onZoomChange,
    onUpdatePose,
    onDragCommit,
    onDragFeedback,
    onSelectSlot,
    onSculptStart,
    onSculptMotion,
    onSculptCommit,
    lightingConfig,
  };

  const wakeLoopRef = useRef<() => void>(() => {});
  dirtyRef.current = true;
  wakeLoopRef.current();

  // Sync 2D/3D stage visibility and 3D turntable lighting on the PixiJS Application
  useEffect(() => {
    const stage = pixiStageRef.current;
    if (!stage) return;
    stage.setMode(stageMode);
    if (lightingConfig) {
      stage.applyStudioLighting(lightingConfig);
    }
    dirtyRef.current = true;
    wakeLoopRef.current();
  }, [stageMode, lightingConfig, pixiReady]);

  // Register Pure-Vector SVG Export callback
  useEffect(() => {
    exportSvgFnRef.current = () => {
      const cfg = configRef.current;
      const t = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;
      const views = layoutSlotsRef.current.map((slot) => ({
        ...slot,
        frame: evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
          direction: slot.dir,
          userLayerOrder: cfg.userLayerOrder,
          useManualOrderOverride: cfg.useManualOrderOverride,
          springs: cfg.isAnimateMode ? null : springsRef.current,
          customMotion: cfg.isAnimateMode ? cfg.customMotion : null,
          inferredExpression: cfg.isAnimateMode
            ? null
            : stepExpressionInference(
                expressionInferenceRef.current,
                cfg.preset.expression ?? { ...DEFAULT_EXPRESSION, liveFaceEnabled: false },
                cfg.animPreset,
                t,
                0.0005,
                'instant',
                true
              ),
        }),
      }));
      return renderStyle4VectorSvgSheet({
        cw: cfg.cw,
        ch: cfg.ch,
        views,
        preset: cfg.preset,
        hiddenLayers: cfg.hiddenLayers,
        soloLayers: cfg.soloLayers,
        layerOpacity: cfg.layerOpacity,
        showRig: cfg.showRig,
        lightingConfig: cfg.lightingConfig,
        renderContext: 'world_3d',
      });
    };
    return () => {
      exportSvgFnRef.current = null;
    };
  }, [exportSvgFnRef]);

  // Register PNG Contact Strip & Transparent Game Sprite-Sheet exporter
  useEffect(() => {
    if (!exportSpriteStripFnRef) return;
    exportSpriteStripFnRef.current = (clip: AnimationClip, opts?: SpriteStripExportOptions) => {
      const cfg = configRef.current;
      const transparent = Boolean(opts?.transparent);
      const dir: Direction4 = cfg.activeView === 'ALL' ? 'SE' : cfg.activeView;
      const totalFrames = clamp(Math.round(clip.durationSec * Math.min(clip.fps, 12)), 2, 16);
      const cols = Math.min(totalFrames, 8);
      const rows = Math.ceil(totalFrames / cols);
      const cellW = transparent ? 180 : 192;
      const cellH = transparent ? 200 : 224;
      const pad = transparent ? 0 : 16;
      const headerH = transparent ? 0 : 28;

      const sheet = document.createElement('canvas');
      sheet.width = cols * cellW + pad * 2;
      sheet.height = rows * cellH + pad * 2 + headerH;
      const ctx = sheet.getContext('2d');
      if (!ctx) return null;

      if (transparent) {
        ctx.clearRect(0, 0, sheet.width, sheet.height);
      } else {
        ctx.fillStyle = '#0A1313';
        ctx.fillRect(0, 0, sheet.width, sheet.height);
        ctx.fillStyle = '#F7F1E5';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          `${clip.name}  ·  ${dir}  ·  ${clip.fps} fps  ·  ${clip.durationSec.toFixed(2)}s  ·  ${totalFrames} frames`,
          pad,
          22
        );
      }

      for (let i = 0; i < totalFrames; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const t = (i / totalFrames) * clip.durationSec;
        const motion = evaluateAnimationClipPose(clip, t, false);
        const frame = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
          direction: dir,
          userLayerOrder: cfg.userLayerOrder,
          useManualOrderOverride: cfg.useManualOrderOverride,
          customMotion: motion,
        });
        const x = pad + col * cellW;
        const y = pad + headerH + row * cellH;
        const footY = y + cellH - (transparent ? 24 : 36);

        if (!transparent) {
          ctx.fillStyle = '#112020';
          ctx.strokeStyle = 'rgba(92, 194, 174, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x + 3, y + 3, cellW - 6, cellH - 6, 8);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = 'rgba(92, 194, 174, 0.16)';
          ctx.beginPath();
          ctx.moveTo(x + 14, footY);
          ctx.lineTo(x + cellW - 14, footY);
          ctx.stroke();
        }

        renderCapsulePuppetToContext(ctx, frame, cfg.preset, {
          originX: x + cellW * 0.5,
          originY: footY,
          scale: transparent ? 0.96 : 0.92,
          dpr: 1,
          clear: false,
          includeShadow: true,
          hiddenLayers: cfg.hiddenLayers,
          soloLayers: cfg.soloLayers,
          layerOpacity: cfg.layerOpacity,
          lightingConfig: cfg.lightingConfig,
          renderContext: transparent ? 'world_3d' : 'portrait_ui',
        });

        if (!transparent) {
          ctx.fillStyle = 'rgba(247, 241, 229, 0.65)';
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.fillText(
            `F${String(i + 1).padStart(2, '0')} · ${t.toFixed(2)}s`,
            x + 12,
            y + cellH - 14
          );
        }
      }

      return sheet.toDataURL('image/png');
    };
    return () => {
      exportSpriteStripFnRef.current = null;
    };
  }, [exportSpriteStripFnRef]);

  useEffect(() => {
    if (scrubTime !== null) {
      animTimeRef.current = scrubTime;
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [scrubTime]);

  useEffect(() => {
    if (impulseTrigger > 0) {
      applyCapsuleSpringImpulse(springsRef.current, 1.0, false);
      playStudioSfx('pop_hop', 1.0);
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [impulseTrigger]);

  useEffect(() => {
    if (hopTurnTrigger > 0) {
      applyCapsuleSpringImpulse(springsRef.current, 1.0, true);
      playStudioSfx('pop_hop', 1.12);
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [hopTurnTrigger]);

  useEffect(() => {
    setPanOffset({ x: 0, y: 0 });
  }, [activeView]);

  // ============================================================================
  // SINGLE-MOUNTED PIXIJS v8 + @PIXI/3D STAGE LIFECYCLE & POINTER INTERACTION
  // ============================================================================
  useEffect(() => {
    const mountEl = pixiMountRef.current;
    if (!mountEl) return;

    let cancelled = false;
    let rafId = 0;
    let lastTs = 0;
    let stage: PixiStageInstance | null = null;
    let pointerHandlersAttached = false;

    const dragSessionRef: {
      current:
        | {
            type: 'NODE';
            dir: Direction4;
            nodeId: CapsuleNodeId;
            label: string;
            startX: number;
            startY: number;
            startPose: CapsulePoseConfig;
            startMotion: StopMotionPose | null;
          }
        | {
            type: 'PAN';
            startClientX: number;
            startClientY: number;
            origPanX: number;
            origPanY: number;
            moved: boolean;
          }
        | null;
    } = { current: null };

    const getCanvasCoords = (clientX: number, clientY: number) => {
      if (!stage) return { x: 0, y: 0 };
      const rect = stage.canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const findHitNode = (x: number, y: number) => {
      const frames = lastFramesRef.current;
      if (!frames) return null;
      const slots = layoutSlotsRef.current;
      const nodeList = configRef.current.isAnimateMode ? ANIMATE_DRAGGABLE_NODES : DRAGGABLE_NODES;
      let best: {
        dir: Direction4;
        nodeId: CapsuleNodeId;
        label: string;
        key: string;
        dist: number;
      } | null = null;
      for (const slot of slots) {
        const frame = frames[slot.dir];
        if (!frame) continue;
        const lx = (x - slot.cx) / (slot.scale * slot.mirror);
        const ly = (y - slot.floorY) / slot.scale;
        for (const spec of nodeList) {
          const pos = frame.nodes[spec.id];
          const dist = Math.hypot(lx - pos.x, ly - pos.y) * slot.scale;
          if (dist <= 20 && (!best || dist < best.dist)) {
            best = {
              dir: slot.dir,
              nodeId: spec.id,
              label: spec.label,
              key: `${slot.dir}:${spec.id}`,
              dist,
            };
          }
        }
      }
      return best;
    };

    const onPointerDown = (e: PointerEvent) => {
      unlockStudioAudio();
      const cfg = configRef.current;
      // In 3D Diorama mode, OrbitCamera owns pointer dragging — just wake the loop for smooth damping
      if (cfg.stageMode === '3D') {
        dirtyRef.current = true;
        wake();
        return;
      }
      if (e.button !== 0 && e.button !== 1) return;
      if (!stage) return;
      const { x, y } = getCanvasCoords(e.clientX, e.clientY);

      if (cfg.showRig) {
        const hit = findHitNode(x, y);
        if (hit) {
          stage.canvas.setPointerCapture(e.pointerId);
          if (cfg.isAnimateMode) cfg.onSculptStart?.();
          dragSessionRef.current = {
            type: 'NODE',
            dir: hit.dir,
            nodeId: hit.nodeId,
            label: hit.label,
            startX: e.clientX,
            startY: e.clientY,
            startPose: { ...cfg.preset.pose },
            startMotion: cfg.isAnimateMode && cfg.customMotion ? { ...cfg.customMotion } : null,
          };
          activeDragKeyRef.current = hit.key;
          dirtyRef.current = true;
          wake();
          cfg.onDragFeedback({ nodeId: hit.nodeId, label: hit.label, readout: 'Drag to adjust' });
          return;
        }
      }

      stage.canvas.setPointerCapture(e.pointerId);
      dragSessionRef.current = {
        type: 'PAN',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: cfg.panOffset.x,
        origPanY: cfg.panOffset.y,
        moved: false,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const cfg = configRef.current;
      if (cfg.stageMode === '3D') {
        if (e.buttons !== 0) {
          dirtyRef.current = true;
          wake();
        }
        return;
      }
      if (!stage) return;
      const session = dragSessionRef.current;

      if (!session) {
        if (cfg.showRig) {
          const { x, y } = getCanvasCoords(e.clientX, e.clientY);
          const hit = findHitNode(x, y);
          const nextKey = hit?.key ?? null;
          if (hoveredNodeKeyRef.current !== nextKey) {
            hoveredNodeKeyRef.current = nextKey;
            dirtyRef.current = true;
            wake();
          }
          stage.canvas.style.cursor = nextKey ? 'grab' : 'default';
        } else {
          if (hoveredNodeKeyRef.current !== null) {
            hoveredNodeKeyRef.current = null;
            dirtyRef.current = true;
            wake();
          }
          stage.canvas.style.cursor = 'grab';
        }
        return;
      }

      if (session.type === 'PAN') {
        const dx = e.clientX - session.startClientX;
        const dy = e.clientY - session.startClientY;
        if (!session.moved && Math.hypot(dx, dy) > 4) {
          session.moved = true;
          stage.canvas.style.cursor = 'grabbing';
        }
        if (session.moved) {
          setPanOffset({
            x: clamp(session.origPanX + dx, -320, 320),
            y: clamp(session.origPanY + dy, -200, 200),
          });
        }
        return;
      }

      const slot = layoutSlotsRef.current.find((s) => s.dir === session.dir);
      const mirror = slot?.mirror ?? 1;
      const scale = slot?.scale ?? 1;
      const dx = (e.clientX - session.startX) * mirror;
      const dy = e.clientY - session.startY;

      if (cfg.isAnimateMode && cfg.onSculptMotion && session.startMotion) {
        const m = session.startMotion;
        if (session.nodeId === 'headFace') {
          const headLookX = clamp(+(m.headLookX + dx / 65).toFixed(2), -1, 1);
          const headLookY = clamp(+(m.headLookY + dy / 65).toFixed(2), -1, 1);
          cfg.onSculptMotion({ headLookX, headLookY });
          cfg.onDragFeedback({
            nodeId: 'headFace',
            label: 'Look Direction',
            readout: `Side ${Math.round(headLookX * 20)}% · Up/Down ${Math.round(headLookY * 20)}%`,
          });
        } else if (session.nodeId === 'bodyCom') {
          const bodyRollDeg = clamp(+(m.bodyRollDeg + dx / 3.5).toFixed(1), -32, 32);
          const hopY = clamp(+(m.hopY - dy / Math.max(0.7, scale)).toFixed(1), -12, 42);
          cfg.onSculptMotion({ bodyRollDeg, hopY });
          cfg.onDragFeedback({
            nodeId: 'bodyCom',
            label: 'Hop & Lean',
            readout: `Hop ${hopY.toFixed(1)} · Lean ${bodyRollDeg > 0 ? '+' : ''}${bodyRollDeg}°`,
          });
        } else if (session.nodeId === 'crownAnchor') {
          const headTiltDeg = clamp(+(m.headTiltDeg + dx / 3.2).toFixed(1), -30, 30);
          cfg.onSculptMotion({ headTiltDeg });
          cfg.onDragFeedback({
            nodeId: 'crownAnchor',
            label: 'Head Tilt',
            readout: `${headTiltDeg > 0 ? '+' : ''}${headTiltDeg}°`,
          });
        } else if (session.nodeId === 'nearHand') {
          const nearArmDeg = clamp(+(m.nearArmDeg + dx * 0.9 - dy * 1.15).toFixed(1), -70, 155);
          cfg.onSculptMotion({ nearArmDeg });
          cfg.onDragFeedback({
            nodeId: 'nearHand',
            label: 'Front Arm',
            readout: `${nearArmDeg > 0 ? '+' : ''}${nearArmDeg}°`,
          });
        } else if (session.nodeId === 'farHand') {
          const farArmDeg = clamp(+(m.farArmDeg + dx * 0.9 - dy * 1.15).toFixed(1), -70, 155);
          cfg.onSculptMotion({ farArmDeg });
          cfg.onDragFeedback({
            nodeId: 'farHand',
            label: 'Back Arm',
            readout: `${farArmDeg > 0 ? '+' : ''}${farArmDeg}°`,
          });
        } else if (session.nodeId === 'nearElbow') {
          const nearElbowDeg = clamp(
            +((m.nearElbowDeg ?? 0) + dx * 0.9 - dy * 1.15).toFixed(1),
            -110,
            145
          );
          cfg.onSculptMotion({ nearElbowDeg });
          cfg.onDragFeedback({
            nodeId: 'nearElbow',
            label: 'Front Elbow',
            readout: `${nearElbowDeg > 0 ? '+' : ''}${nearElbowDeg}°`,
          });
        } else if (session.nodeId === 'farElbow') {
          const farElbowDeg = clamp(
            +((m.farElbowDeg ?? 0) + dx * 0.9 - dy * 1.15).toFixed(1),
            -110,
            145
          );
          cfg.onSculptMotion({ farElbowDeg });
          cfg.onDragFeedback({
            nodeId: 'farElbow',
            label: 'Back Elbow',
            readout: `${farElbowDeg > 0 ? '+' : ''}${farElbowDeg}°`,
          });
        } else if (session.nodeId === 'nearFoot') {
          const nearFootStrideX = clamp(
            +(m.nearFootStrideX + dx / Math.max(0.7, scale)).toFixed(1),
            -14,
            14
          );
          const nearFootBobY = clamp(+(m.nearFootBobY - dy / Math.max(0.7, scale)).toFixed(1), 0, 14);
          cfg.onSculptMotion({ nearFootStrideX, nearFootBobY });
          cfg.onDragFeedback({
            nodeId: 'nearFoot',
            label: 'Front Foot (Locked)',
            readout: `Pivot ${nearFootStrideX > 0 ? '+' : ''}${nearFootStrideX} · Lift ${nearFootBobY}`,
          });
        } else if (session.nodeId === 'farFoot') {
          const farFootStrideX = clamp(
            +(m.farFootStrideX + dx / Math.max(0.7, scale)).toFixed(1),
            -14,
            14
          );
          const farFootBobY = clamp(+(m.farFootBobY - dy / Math.max(0.7, scale)).toFixed(1), 0, 14);
          cfg.onSculptMotion({ farFootStrideX, farFootBobY });
          cfg.onDragFeedback({
            nodeId: 'farFoot',
            label: 'Back Foot (Locked)',
            readout: `Pivot ${farFootStrideX > 0 ? '+' : ''}${farFootStrideX} · Lift ${farFootBobY}`,
          });
        }
        return;
      }

      if (session.nodeId === 'headFace') {
        const headLookX = clamp(+(session.startPose.headLookX + dx / 65).toFixed(2), -1, 1);
        const headLookY = clamp(+(session.startPose.headLookY + dy / 65).toFixed(2), -1, 1);
        cfg.onUpdatePose({ headLookX, headLookY });
        cfg.onDragFeedback({
          nodeId: 'headFace',
          label: 'Look Direction',
          readout: `Side ${Math.round(headLookX * 20)}% · Up/Down ${Math.round(headLookY * 20)}%`,
        });
      } else if (session.nodeId === 'bodyCom') {
        const bodyRoll = clamp(+(session.startPose.bodyRoll + dx / 4).toFixed(1), -18, 18);
        const bodyPitch = clamp(+(session.startPose.bodyPitch + dy / 5).toFixed(1), -18, 18);
        cfg.onUpdatePose({ bodyRoll, bodyPitch });
        cfg.onDragFeedback({
          nodeId: 'bodyCom',
          label: 'Body Lean',
          readout: `${bodyRoll > 0 ? '+' : ''}${bodyRoll}°`,
        });
      } else if (session.nodeId === 'nearHand' || session.nodeId === 'farHand') {
        const armSwing = clamp(+(session.startPose.armSwing + dx / 2.2).toFixed(1), -45, 45);
        const armReach = clamp(+(session.startPose.armReach - dy / 2.2).toFixed(1), -25, 55);
        cfg.onUpdatePose({ armSwing, armReach });
        cfg.onDragFeedback({
          nodeId: session.nodeId,
          label: session.nodeId === 'nearHand' ? 'Front Arm' : 'Back Arm',
          readout: `Swing ${armSwing > 0 ? '+' : ''}${armSwing}° · Reach ${armReach}°`,
        });
      } else if (session.nodeId === 'nearElbow' || session.nodeId === 'farElbow') {
        const armElbow = clamp(
          +((session.startPose.armElbow ?? 0) + dx * 0.9 - dy * 1.15).toFixed(1),
          -90,
          135
        );
        cfg.onUpdatePose({ armElbow });
        cfg.onDragFeedback({
          nodeId: session.nodeId,
          label: 'Elbow Bend',
          readout: `${armElbow > 0 ? '+' : ''}${armElbow}°`,
        });
      } else if (session.nodeId === 'crownAnchor') {
        const headTilt = clamp(+(session.startPose.headTilt + dx / 4).toFixed(1), -18, 18);
        cfg.onUpdatePose({ headTilt });
        cfg.onDragFeedback({
          nodeId: 'crownAnchor',
          label: 'Head Tilt',
          readout: `${headTilt > 0 ? '+' : ''}${headTilt}°`,
        });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const cfg = configRef.current;
      if (cfg.stageMode === '3D') return;
      const session = dragSessionRef.current;
      if (!session || !stage) return;
      try {
        stage.canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (session.type === 'NODE') {
        if (cfg.isAnimateMode) {
          cfg.onSculptCommit?.();
        } else {
          cfg.onDragCommit?.();
        }
        activeDragKeyRef.current = null;
        dirtyRef.current = true;
        wake();
        cfg.onDragFeedback(null);
      } else if (session.type === 'PAN' && !session.moved && !cfg.showRig && lastFramesRef.current) {
        const { x, y } = getCanvasCoords(e.clientX, e.clientY);
        for (const slot of layoutSlotsRef.current) {
          const frame = lastFramesRef.current[slot.dir];
          if (!frame) continue;
          const lx = (x - slot.cx) / (slot.scale * slot.mirror);
          const ly = (y - slot.floorY) / slot.scale;
          const hitSlot = hitTestCapsuleWardrobeSlot(lx, ly, frame, cfg.preset);
          if (hitSlot) {
            cfg.onSelectSlot(hitSlot);
            break;
          }
        }
      }

      stage.canvas.style.cursor = cfg.showRig ? 'default' : 'grab';
      dragSessionRef.current = null;
    };

    const onPointerLeave = () => {
      if (hoveredNodeKeyRef.current && !dragSessionRef.current) {
        hoveredNodeKeyRef.current = null;
        dirtyRef.current = true;
        wake();
      }
    };

    const onWheel = (e: WheelEvent) => {
      const cfg = configRef.current;
      // Prevent page scroll per pixijs events pitfall rule
      e.preventDefault();
      if (cfg.stageMode === '3D') {
        dirtyRef.current = true;
        wake();
        return;
      }
      if (Math.abs(e.deltaY) > 0) {
        const delta = e.deltaY > 0 ? -0.08 : 0.08;
        cfg.onZoomChange(clamp(+(cfg.zoom + delta).toFixed(2), 0.65, 2.2));
      }
    };

    // Demand-driven PixiJS 2D + 3D simulation loop (zero CPU burn when paused & settled)
    const tick = (ts: number) => {
      rafId = 0;
      if (cancelled || !stage) return;

      const rawDt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const dt = clamp(rawDt, 0.001, 0.05);

      const cfg = configRef.current;
      const orbitMoved = cfg.stageMode === '3D' ? stage.stepOrbitCamera() : false;
      const shouldAdvanceClock =
        !cfg.isAnimateMode && cfg.scrubTime === null && cfg.isPlaying;
      const currentT = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;
      const activeExprTarget =
        (cfg.isAnimateMode ? cfg.customMotion?.expression : null) ??
        cfg.preset.expression ?? { ...DEFAULT_EXPRESSION, liveFaceEnabled: false };
      const exprStaticOnly = cfg.scrubTime !== null;
      const exprSettled =
        cfg.isAnimateMode ||
        isExpressionInferenceSettled(
          expressionInferenceRef.current,
          activeExprTarget,
          cfg.animPreset,
          currentT,
          exprStaticOnly
        );
      const canSleep =
        !shouldAdvanceClock &&
        !dirtyRef.current &&
        !orbitMoved &&
        (cfg.isAnimateMode || (areCapsuleSpringsSettled(springsRef.current) && exprSettled));

      if (!canSleep) {
        dirtyRef.current = false;
        if (shouldAdvanceClock) {
          animTimeRef.current += dt * cfg.animSpeed;
        }
        const t = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;

        const inferredExpression = cfg.isAnimateMode
          ? null
          : stepExpressionInference(
              expressionInferenceRef.current,
              activeExprTarget,
              cfg.animPreset,
              t,
              dt,
              activeExprTarget.inferenceMode,
              exprStaticOnly
            );

        if (!cfg.isAnimateMode) {
          const refSample = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
            direction: 'SE',
            inferredExpression,
          });
          stepCapsuleSprings(
            springsRef.current,
            {
              hairTarget: refSample.hairLagRad,
              apronTarget: refSample.apronLagRad,
              crownTarget: refSample.crownLagY,
            },
            cfg.preset.physics,
            dt
          );
        }

        if (cfg.stageMode === '3D') {
          const dir3d = stage.getDioramaDirection();
          const frame3d = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
            direction: dir3d,
            userLayerOrder: cfg.userLayerOrder,
            useManualOrderOverride: cfg.useManualOrderOverride,
            springs: cfg.isAnimateMode ? null : springsRef.current,
            customMotion: cfg.isAnimateMode ? cfg.customMotion : null,
            inferredExpression,
          });
          // World 3D turntable strictly disables Sticker Border via renderContext: 'world_3d'
          stage.setStickerOutline(false, 1);
          renderCapsulePuppetToContext(stage.puppet3dCtx, frame3d, cfg.preset, {
            originX: 160,
            originY: 274,
            scale: 1.52,
            dpr: 1,
            clear: true,
            includeShadow: true,
            hiddenLayers: cfg.hiddenLayers,
            soloLayers: cfg.soloLayers,
            layerOpacity: cfg.layerOpacity,
            lightingConfig: cfg.lightingConfig,
            renderContext: 'world_3d',
          });
          stage.upload3DPuppet(cfg.preset.proportions.capsuleHeight);
          stage.renderNow();
        } else {
          const slots = layoutSlotsRef.current;
          const framesByDir = {} as Record<Direction4, CapsuleEvaluatedFrame>;
          const views: StageViewSlot[] = slots.map((slot) => {
            const frame = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
              direction: slot.dir,
              userLayerOrder: cfg.userLayerOrder,
              useManualOrderOverride: cfg.useManualOrderOverride,
              springs: cfg.isAnimateMode ? null : springsRef.current,
              customMotion: cfg.isAnimateMode ? cfg.customMotion : null,
              inferredExpression,
            });
            framesByDir[slot.dir] = frame;
            return { ...slot, frame };
          });
          lastFramesRef.current = framesByDir;

          let ghostFrames: Record<Direction4, CapsuleEvaluatedFrame> | null = null;
          if (!cfg.isAnimateMode && cfg.showGhosts) {
            ghostFrames = {} as Record<Direction4, CapsuleEvaluatedFrame>;
            for (const slot of slots) {
              ghostFrames[slot.dir] = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t - 0.14, {
                direction: slot.dir,
                userLayerOrder: cfg.userLayerOrder,
                useManualOrderOverride: cfg.useManualOrderOverride,
              });
            }
          }

          let onionPrevFrames: Record<Direction4, CapsuleEvaluatedFrame> | null = null;
          let onionNextFrames: Record<Direction4, CapsuleEvaluatedFrame> | null = null;
          if (cfg.isAnimateMode && cfg.showOnionSkin) {
            if (cfg.prevOnionMotion) {
              onionPrevFrames = {} as Record<Direction4, CapsuleEvaluatedFrame>;
              for (const slot of slots) {
                onionPrevFrames[slot.dir] = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
                  direction: slot.dir,
                  userLayerOrder: cfg.userLayerOrder,
                  useManualOrderOverride: cfg.useManualOrderOverride,
                  customMotion: cfg.prevOnionMotion,
                });
              }
            }
            if (cfg.nextOnionMotion) {
              onionNextFrames = {} as Record<Direction4, CapsuleEvaluatedFrame>;
              for (const slot of slots) {
                onionNextFrames[slot.dir] = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
                  direction: slot.dir,
                  userLayerOrder: cfg.userLayerOrder,
                  useManualOrderOverride: cfg.useManualOrderOverride,
                  customMotion: cfg.nextOnionMotion,
                });
              }
            }
          }

          const isSitting = views[0]?.frame.isSitting ?? false;
          const res = stage.app.renderer.resolution;
          const nextStaticKey = `${cfg.baseStaticKey}|r${res}|${isSitting ? 1 : 0}`;
          if (staticKeyRef.current !== nextStaticKey) {
            staticKeyRef.current = nextStaticKey;
            staticCanvasRef.current = createStageStaticBackdrop({
              cw: cfg.cw,
              ch: cfg.ch,
              dpr: res,
              isGrid2x2: cfg.isGrid2x2,
              isSitting,
              activeView: cfg.activeView,
              views,
              floorY: cfg.floorY,
              crownY: cfg.crownY,
              seatY: cfg.seatY,
              capsuleHeightLabel: `${cfg.preset.proportions.capsuleHeight.toFixed(2)}H`,
            });
            stage.updateBackdropCanvas(staticCanvasRef.current, cfg.cw, cfg.ch);
          }

          const needOnionBuffer = cfg.isAnimateMode && cfg.showOnionSkin;
          if (needOnionBuffer) {
            stickerBufferRef.current = ensureStickerBuffer(
              stickerBufferRef.current,
              (views[0]?.scale ?? 1) * res
            );
          }

          stage.setStickerOutline(cfg.useStickerFilter, views[0]?.scale ?? 1);
          renderCapsuleStageFrame({
            ctx: stage.puppet2dCtx,
            overlayCtx: stage.overlay2dCtx,
            clearTransparent: true,
            staticCanvas: null,
            stickerBuffer: needOnionBuffer ? stickerBufferRef.current : null,
            cw: cfg.cw,
            ch: cfg.ch,
            dpr: res,
            views,
            ghostFrames,
            onionPrevFrames,
            onionNextFrames,
            preset: cfg.preset,
            hiddenLayers: cfg.hiddenLayers,
            soloLayers: cfg.soloLayers,
            layerOpacity: cfg.layerOpacity,
            useStickerFilter: false, // Handled on GPU by pixi-filters OutlineFilter in portrait_ui 2D mode
            showGhosts: !cfg.isAnimateMode && cfg.showGhosts,
            showSkeleton: cfg.showRig,
            debugDepth: cfg.debugDepth,
            solvedDepthByDir: cfg.solvedDepthByDir,
            hoveredNodeKey: hoveredNodeKeyRef.current,
            activeDragKey: activeDragKeyRef.current,
            lightingConfig: cfg.lightingConfig,
            renderContext: 'portrait_ui',
          });
          stage.upload2DFrame();
          stage.renderNow();
        }

        if (cfg.onAnimTimeSample && shouldAdvanceClock && ts - lastSampleReportRef.current > 50) {
          lastSampleReportRef.current = ts;
          cfg.onAnimTimeSample(animTimeRef.current);
        }
      }

      const afterT = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;
      const exprStillMoving =
        !cfg.isAnimateMode &&
        !isExpressionInferenceSettled(
          expressionInferenceRef.current,
          activeExprTarget,
          cfg.animPreset,
          afterT,
          exprStaticOnly
        );
      const stillActive =
        orbitMoved ||
        (!cfg.isAnimateMode && cfg.scrubTime === null && cfg.isPlaying) ||
        dirtyRef.current ||
        (!cfg.isAnimateMode && !areCapsuleSpringsSettled(springsRef.current)) ||
        exprStillMoving;
      if (stillActive) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastTs = 0;
      }
    };

    const wake = () => {
      if (!cancelled && stage && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = wake;

    const initPromise = createPixiStudioStage(mountEl, {
      onResize: (w, h) => {
        if (cancelled) return;
        const safeW = Math.max(320, Math.floor(w));
        const safeH = Math.max(280, Math.floor(h));
        setViewportSize((prev) =>
          prev.w === safeW && prev.h === safeH ? prev : { w: safeW, h: safeH }
        );
        staticKeyRef.current = '';
        dirtyRef.current = true;
        wake();
      },
      onDioramaDirectionChange: (dir) => {
        if (!cancelled) {
          setDioramaDir(dir);
          onDioramaDirChange?.(dir);
          dirtyRef.current = true;
          wake();
        }
      },
    })
      .then((created) => {
        if (cancelled) {
          created.destroy();
          return;
        }
        stage = created;
        pixiStageRef.current = created;
        created.setMode(configRef.current.stageMode);

        const c = created.canvas;
        c.addEventListener('pointerdown', onPointerDown);
        c.addEventListener('pointermove', onPointerMove);
        c.addEventListener('pointerup', onPointerUp);
        c.addEventListener('pointercancel', onPointerUp);
        c.addEventListener('pointerleave', onPointerLeave);
        c.addEventListener('wheel', onWheel, { passive: false });
        pointerHandlersAttached = true;

        setPixiReady(true);
        dirtyRef.current = true;
        wake();
      })
      .catch((err) => {
        console.error('[PuppetViewport] Failed to initialize PixiJS stage:', err);
      });

    return () => {
      cancelled = true;
      wakeLoopRef.current = () => {};
      if (rafId !== 0) cancelAnimationFrame(rafId);
      void initPromise.then(() => {
        if (stage) {
          if (pointerHandlersAttached) {
            const c = stage.canvas;
            c.removeEventListener('pointerdown', onPointerDown);
            c.removeEventListener('pointermove', onPointerMove);
            c.removeEventListener('pointerup', onPointerUp);
            c.removeEventListener('pointercancel', onPointerUp);
            c.removeEventListener('pointerleave', onPointerLeave);
            c.removeEventListener('wheel', onWheel);
          }
          stage.destroy();
          stage = null;
          pixiStageRef.current = null;
        }
      });
    };
  }, []);

  useEffect(() => {
    if (resetCameraTrigger > 0) {
      pixiStageRef.current?.resetOrbitCamera();
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [resetCameraTrigger]);

  const handleToggleStageMode = (nextMode: StageRenderMode) => {
    unlockStudioAudio();
    if (nextMode === stageMode) return;
    playStudioSfx('switch_mode', nextMode === '3D' ? 1.08 : 0.94);
    setStageMode(nextMode);
  };

  return (
    <div
      ref={containerRef}
      data-testid="puppet-stage-container"
      data-stage-mode={stageMode}
      data-diorama-dir={dioramaDir}
      style={{ contain: 'strict' }}
      className="flex-1 min-h-0 relative bg-[#0A1313] overflow-hidden"
    >
      {/* Dedicated empty mount target for PixiJS v8 + @pixi/3d canvas (sibling to React overlays) */}
      <div ref={pixiMountRef} className="absolute inset-0 w-full h-full" />

      {/* Optional built-in top-right 2D/3D switcher when not controlled by unified StageToolbar */}
      {!hideBuiltInStageSwitcher && (
        <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5">
          {stageMode === '3D' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D1A1A]/92 border border-white/[0.1] text-[11px] font-mono tabular-nums text-[#8AE0D4]">
              <span>{dioramaDir}</span>
              <button
                type="button"
                onClick={() => {
                  pixiStageRef.current?.resetOrbitCamera();
                  dirtyRef.current = true;
                  wakeLoopRef.current();
                }}
                aria-label="Reset 3D camera"
                title="Reset 3D camera"
                className="p-0.5 rounded hover:bg-white/10 text-[#F7F1E5]/70 hover:text-[#F7F1E5] transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          )}
          <div
            role="group"
            aria-label="Stage render mode"
            className="flex items-center p-0.5 rounded-lg bg-[#0D1A1A]/92 border border-white/[0.1]"
          >
            <button
              type="button"
              onClick={() => handleToggleStageMode('2D')}
              aria-pressed={stageMode === '2D'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                stageMode === '2D'
                  ? 'bg-[#52B3A6]/25 text-[#8AE0D4]'
                  : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
              }`}
            >
              <Layers2 className="w-3.5 h-3.5" />
              2D Stage
            </button>
            <button
              type="button"
              onClick={() => handleToggleStageMode('3D')}
              aria-pressed={stageMode === '3D'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                stageMode === '3D'
                  ? 'bg-[#D4603A]/28 text-[#F5B097]'
                  : 'text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D Diorama
            </button>
          </div>
        </div>
      )}

      {stageMode === '2D' && (Math.abs(panOffset.x) > 8 || Math.abs(panOffset.y) > 8) && (
        <button
          type="button"
          onClick={() => setPanOffset({ x: 0, y: 0 })}
          className="absolute bottom-16 right-4 z-20 px-3 py-1.5 rounded-lg bg-[#10191A]/95 border border-[#52B3A6]/40 text-xs font-medium text-[#F7F1E5] hover:bg-[#1B3030] transition-colors"
        >
          Center Stage
        </button>
      )}
    </div>
  );
});
