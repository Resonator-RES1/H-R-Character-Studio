import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
} from './capsuleEngine';
import {
  createStageStaticBackdrop,
  ensureStickerBuffer,
  renderCapsuleStageFrame,
  type StageViewSlot,
  type StickerScratchBuffer,
} from './capsuleRenderer';
import { renderStyle4VectorSvgSheet } from './capsuleSvgExport';
import { DIRECTION_META, DIRECTIONS } from './constants';
import type {
  ActiveViewFilter,
  AnimPresetId,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsulePoseConfig,
  CapsuleRigPreset,
  Direction4,
  DragFeedbackInfo,
  SolvedCapsuleDepthResult,
  WardrobeSlotId,
} from './types';

export interface PuppetViewportProps {
  exportSvgFnRef: React.MutableRefObject<(() => string | null) | null>;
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
}

const DRAGGABLE_NODES: { id: CapsuleNodeId; label: string }[] = [
  { id: 'headFace', label: 'Head Look-At Parallax' },
  { id: 'bodyCom', label: 'Capsule Roll & Lean' },
  { id: 'nearHand', label: 'Near Arm Reach & Swing' },
  { id: 'farHand', label: 'Far Arm Swing' },
  { id: 'crownAnchor', label: 'Head Tilt' },
];

export const PuppetViewport = React.memo(function PuppetViewport({
  exportSvgFnRef,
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
}: PuppetViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticKeyRef = useRef<string>('');
  const stickerBufferRef = useRef<StickerScratchBuffer | null>(null);

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number } | null>(null);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const hoveredNodeKeyRef = useRef<string | null>(null);
  const activeDragKeyRef = useRef<string | null>(null);
  const springsRef = useRef(createCapsuleSprings());
  const animTimeRef = useRef<number>(0);
  const lastSampleReportRef = useRef<number>(0);
  const dirtyRef = useRef<boolean>(true);
  const lastFramesRef = useRef<Record<Direction4, CapsuleEvaluatedFrame> | null>(null);

  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const cw = viewportSize?.w ?? 960;
  const ch = viewportSize?.h ?? 560;
  const visibleDirs: Direction4[] = activeView === 'ALL' ? DIRECTIONS : [activeView];
  const isGrid2x2 = activeView === 'ALL' && cw < 560;

  // Compact 1.30H capsule framing (generous studio presence across all 4 quadrants)
  const baseScale = isGrid2x2
    ? Math.min((cw * 0.5) / 185, (ch * 0.5) / 225) * zoom
    : activeView === 'ALL'
      ? Math.min(cw / 650, ch / 235) * zoom
      : Math.min(cw / 225, ch / 235) * zoom;

  const metrics = useMemo(() => computeCapsuleMetrics(preset.proportions), [preset.proportions]);
  const estHeightPx = (metrics.bodyHeight + 24) * baseScale;
  const floorY = Math.round(ch * 0.55 + estHeightPx * 0.44) + panOffset.y;
  const crownY = floorY - (metrics.bodyHeight + 16) * baseScale;
  const seatY = floorY - 14 * baseScale;
  const gridRow0FloorY = Math.round(ch * 0.44) + panOffset.y;
  const gridRow1FloorY = Math.round(ch * 0.91) + panOffset.y;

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
    return `${cw}x${ch}@${dpr}|${isGrid2x2 ? 1 : 0}|${activeView}|${crownY.toFixed(1)}|${floorY.toFixed(1)}|${preset.proportions.capsuleHeight.toFixed(2)}|${viewSig}`;
  }, [cw, ch, dpr, isGrid2x2, activeView, crownY, floorY, preset.proportions.capsuleHeight, layoutSlots]);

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
  };
  const wakeLoopRef = useRef<() => void>(() => {});
  dirtyRef.current = true;
  wakeLoopRef.current();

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
          springs: springsRef.current,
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
      });
    };
    return () => {
      exportSvgFnRef.current = null;
    };
  }, [exportSvgFnRef]);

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
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [impulseTrigger]);

  // Hop-to-Face 90° pivot turn micro-hop whenever active facing changes
  useEffect(() => {
    if (hopTurnTrigger > 0) {
      applyCapsuleSpringImpulse(springsRef.current, 1.0, true);
      dirtyRef.current = true;
      wakeLoopRef.current();
    }
  }, [hopTurnTrigger]);

  useEffect(() => {
    setPanOffset({ x: 0, y: 0 });
  }, [activeView]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      setViewportSize((prev) => {
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(280, Math.floor(rect.height));
        if (prev && prev.w === w && prev.h === h) return prev;
        return { w, h };
      });
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    syncSize();
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const targetW = Math.max(1, Math.round(cw * dpr));
    const targetH = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctxRef.current = canvas.getContext('2d', { alpha: false });
    } else if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { alpha: false });
    }
    staticKeyRef.current = '';
    dirtyRef.current = true;
    wakeLoopRef.current();
  }, [cw, ch, dpr]);

  // Single-mounted 60–120+ FPS simulation & Canvas2D stage loop with zero-CPU idle sleep
  useEffect(() => {
    let rafId = 0;
    let lastTs = 0;

    const tick = (ts: number) => {
      rafId = 0;
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const dt = clamp(rawDt, 0.001, 0.05);

      const cfg = configRef.current;
      const shouldAdvanceClock = cfg.scrubTime === null && cfg.isPlaying;
      const canSleep =
        !shouldAdvanceClock && !dirtyRef.current && areCapsuleSpringsSettled(springsRef.current);

      if (!canSleep) {
        dirtyRef.current = false;
        if (shouldAdvanceClock) {
          animTimeRef.current += dt * cfg.animSpeed;
        }
        const t = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;

        // Evaluate base analytical sample to drive spring targets
        const refSample = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
          direction: 'SE',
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

        const slots = layoutSlotsRef.current;
        const framesByDir = {} as Record<Direction4, CapsuleEvaluatedFrame>;
        const views: StageViewSlot[] = slots.map((slot) => {
          const frame = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t, {
            direction: slot.dir,
            userLayerOrder: cfg.userLayerOrder,
            useManualOrderOverride: cfg.useManualOrderOverride,
            springs: springsRef.current,
          });
          framesByDir[slot.dir] = frame;
          return { ...slot, frame };
        });
        lastFramesRef.current = framesByDir;

        let ghostFrames: Record<Direction4, CapsuleEvaluatedFrame> | null = null;
        if (cfg.showGhosts) {
          ghostFrames = {} as Record<Direction4, CapsuleEvaluatedFrame>;
          for (const slot of slots) {
            ghostFrames[slot.dir] = evaluateCapsuleRig(cfg.preset, cfg.animPreset, t - 0.14, {
              direction: slot.dir,
              userLayerOrder: cfg.userLayerOrder,
              useManualOrderOverride: cfg.useManualOrderOverride,
            });
          }
        }

        const isSitting = views[0]?.frame.isSitting ?? false;
        const nextStaticKey = `${cfg.baseStaticKey}|${isSitting ? 1 : 0}`;
        if (staticKeyRef.current !== nextStaticKey) {
          staticKeyRef.current = nextStaticKey;
          staticCanvasRef.current = createStageStaticBackdrop({
            cw: cfg.cw,
            ch: cfg.ch,
            dpr: cfg.dpr,
            isGrid2x2: cfg.isGrid2x2,
            isSitting,
            activeView: cfg.activeView,
            views,
            floorY: cfg.floorY,
            crownY: cfg.crownY,
            seatY: cfg.seatY,
            capsuleHeightLabel: `${cfg.preset.proportions.capsuleHeight.toFixed(2)}H`,
          });
        }

        const ctx = ctxRef.current ?? canvasRef.current?.getContext('2d', { alpha: false }) ?? null;
        if (ctx) {
          if (!ctxRef.current) ctxRef.current = ctx;
          if (cfg.useStickerFilter) {
            stickerBufferRef.current = ensureStickerBuffer(
              stickerBufferRef.current,
              (views[0]?.scale ?? 1) * cfg.dpr
            );
          }
          renderCapsuleStageFrame({
            ctx,
            staticCanvas: staticCanvasRef.current,
            stickerBuffer: cfg.useStickerFilter ? stickerBufferRef.current : null,
            cw: cfg.cw,
            ch: cfg.ch,
            dpr: cfg.dpr,
            views,
            ghostFrames,
            preset: cfg.preset,
            hiddenLayers: cfg.hiddenLayers,
            soloLayers: cfg.soloLayers,
            layerOpacity: cfg.layerOpacity,
            useStickerFilter: cfg.useStickerFilter,
            showGhosts: cfg.showGhosts,
            showSkeleton: cfg.showRig,
            debugDepth: cfg.debugDepth,
            solvedDepthByDir: cfg.solvedDepthByDir,
            hoveredNodeKey: hoveredNodeKeyRef.current,
            activeDragKey: activeDragKeyRef.current,
          });
        }

        if (cfg.onAnimTimeSample && shouldAdvanceClock && ts - lastSampleReportRef.current > 50) {
          lastSampleReportRef.current = ts;
          cfg.onAnimTimeSample(animTimeRef.current);
        }
      }

      const stillActive =
        (cfg.scrubTime === null && cfg.isPlaying) ||
        dirtyRef.current ||
        !areCapsuleSpringsSettled(springsRef.current);
      if (stillActive) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastTs = 0;
      }
    };

    const wake = () => {
      if (rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = wake;
    wake();

    return () => {
      wakeLoopRef.current = () => {};
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, []);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const findHitNode = (x: number, y: number) => {
    const frames = lastFramesRef.current;
    if (!frames) return null;
    const slots = layoutSlotsRef.current;
    let best: { dir: Direction4; nodeId: CapsuleNodeId; label: string; key: string; dist: number } | null =
      null;
    for (const slot of slots) {
      const frame = frames[slot.dir];
      if (!frame) continue;
      const lx = (x - slot.cx) / (slot.scale * slot.mirror);
      const ly = (y - slot.floorY) / slot.scale;
      for (const spec of DRAGGABLE_NODES) {
        const pos = frame.nodes[spec.id];
        const dist = Math.hypot(lx - pos.x, ly - pos.y) * slot.scale;
        if (dist <= 18 && (!best || dist < best.dist)) {
          best = { dir: slot.dir, nodeId: spec.id, label: spec.label, key: `${slot.dir}:${spec.id}`, dist };
        }
      }
    }
    return best;
  };

  const dragSessionRef = useRef<
    | {
        type: 'NODE';
        dir: Direction4;
        nodeId: CapsuleNodeId;
        label: string;
        startX: number;
        startY: number;
        startPose: CapsulePoseConfig;
      }
    | {
        type: 'PAN';
        startClientX: number;
        startClientY: number;
        origPanX: number;
        origPanY: number;
        moved: boolean;
      }
    | null
  >(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCoords(e.clientX, e.clientY);

    if (showRig) {
      const hit = findHitNode(x, y);
      if (hit) {
        canvas.setPointerCapture(e.pointerId);
        dragSessionRef.current = {
          type: 'NODE',
          dir: hit.dir,
          nodeId: hit.nodeId,
          label: hit.label,
          startX: e.clientX,
          startY: e.clientY,
          startPose: { ...preset.pose },
        };
        activeDragKeyRef.current = hit.key;
        dirtyRef.current = true;
        wakeLoopRef.current();
        onDragFeedback({ nodeId: hit.nodeId, label: hit.label, readout: 'Drag to adjust' });
        return;
      }
    }

    canvas.setPointerCapture(e.pointerId);
    dragSessionRef.current = {
      type: 'PAN',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPanX: panOffset.x,
      origPanY: panOffset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const session = dragSessionRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!session) {
      if (showRig) {
        const { x, y } = getCanvasCoords(e.clientX, e.clientY);
        const hit = findHitNode(x, y);
        const nextKey = hit?.key ?? null;
        if (hoveredNodeKeyRef.current !== nextKey) {
          hoveredNodeKeyRef.current = nextKey;
          dirtyRef.current = true;
          wakeLoopRef.current();
        }
        canvas.style.cursor = nextKey ? 'grab' : 'default';
      } else {
        if (hoveredNodeKeyRef.current !== null) {
          hoveredNodeKeyRef.current = null;
          dirtyRef.current = true;
          wakeLoopRef.current();
        }
        canvas.style.cursor = 'grab';
      }
      return;
    }

    if (session.type === 'PAN') {
      const dx = e.clientX - session.startClientX;
      const dy = e.clientY - session.startClientY;
      if (!session.moved && Math.hypot(dx, dy) > 4) {
        session.moved = true;
        canvas.style.cursor = 'grabbing';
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
    const dx = (e.clientX - session.startX) * mirror;
    const dy = e.clientY - session.startY;

    if (session.nodeId === 'headFace') {
      const headLookX = clamp(+(session.startPose.headLookX + dx / 65).toFixed(2), -1, 1);
      const headLookY = clamp(+(session.startPose.headLookY + dy / 65).toFixed(2), -1, 1);
      onUpdatePose({ headLookX, headLookY });
      onDragFeedback({
        nodeId: 'headFace',
        label: 'Head Look-At',
        readout: `X ${Math.round(headLookX * 20)}% · Y ${Math.round(headLookY * 20)}%`,
      });
    } else if (session.nodeId === 'bodyCom') {
      const bodyRoll = clamp(+(session.startPose.bodyRoll + dx / 4).toFixed(1), -18, 18);
      const bodyPitch = clamp(+(session.startPose.bodyPitch + dy / 5).toFixed(1), -18, 18);
      onUpdatePose({ bodyRoll, bodyPitch });
      onDragFeedback({
        nodeId: 'bodyCom',
        label: 'Capsule Roll & Lean',
        readout: `Roll ${bodyRoll > 0 ? '+' : ''}${bodyRoll}°`,
      });
    } else if (session.nodeId === 'nearHand' || session.nodeId === 'farHand') {
      const armSwing = clamp(+(session.startPose.armSwing + dx / 2.2).toFixed(1), -45, 45);
      const armReach = clamp(+(session.startPose.armReach - dy / 2.2).toFixed(1), -25, 55);
      onUpdatePose({ armSwing, armReach });
      onDragFeedback({
        nodeId: session.nodeId,
        label: 'Nub Arms',
        readout: `Swing ${armSwing > 0 ? '+' : ''}${armSwing}° · Reach ${armReach}°`,
      });
    } else if (session.nodeId === 'crownAnchor') {
      const headTilt = clamp(+(session.startPose.headTilt + dx / 4).toFixed(1), -18, 18);
      onUpdatePose({ headTilt });
      onDragFeedback({
        nodeId: 'crownAnchor',
        label: 'Head Tilt',
        readout: `${headTilt > 0 ? '+' : ''}${headTilt}°`,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const session = dragSessionRef.current;
    if (!session) return;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (session.type === 'NODE') {
      onDragCommit?.();
      activeDragKeyRef.current = null;
      dirtyRef.current = true;
      wakeLoopRef.current();
      onDragFeedback(null);
    } else if (session.type === 'PAN' && !session.moved && !showRig && lastFramesRef.current) {
      const { x, y } = getCanvasCoords(e.clientX, e.clientY);
      for (const slot of layoutSlotsRef.current) {
        const frame = lastFramesRef.current[slot.dir];
        if (!frame) continue;
        const lx = (x - slot.cx) / (slot.scale * slot.mirror);
        const ly = (y - slot.floorY) / slot.scale;
        const hitSlot = hitTestCapsuleWardrobeSlot(lx, ly, frame, preset);
        if (hitSlot) {
          onSelectSlot(hitSlot);
          break;
        }
      }
    }

    if (canvasRef.current) {
      canvasRef.current.style.cursor = showRig ? 'default' : 'grab';
    }
    dragSessionRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (Math.abs(e.deltaY) > 0) {
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      onZoomChange(clamp(+(zoom + delta).toFixed(2), 0.65, 2.2));
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="puppet-stage-container"
      style={{ contain: 'strict' }}
      className="flex-1 min-h-0 relative bg-[#0E1617] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        data-testid="puppet-stage-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (hoveredNodeKeyRef.current && !dragSessionRef.current) {
            hoveredNodeKeyRef.current = null;
            dirtyRef.current = true;
          }
        }}
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
      />

      {(Math.abs(panOffset.x) > 8 || Math.abs(panOffset.y) > 8) && (
        <button
          type="button"
          onClick={() => setPanOffset({ x: 0, y: 0 })}
          className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-md bg-[#162424]/95 border border-[#52B3A6]/40 text-xs font-medium text-[#F7F1E5] hover:bg-[#1E3131] transition-colors shadow-sm"
        >
          Center Stage
        </button>
      )}
    </div>
  );
});
