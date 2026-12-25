import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, RotateCcw, Undo2, X } from 'lucide-react';
import { dioramaStyles } from '../../diorama-core';
import { downloadDataUrlPng } from './dioramaRuntimeBundle';

export interface CutoutCleanupModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceDataUrl: string | null;
  assetLabel: string;
  filenameBase: string;
  styleId: dioramaStyles.StudioArtStyleId;
}

interface ImageBufferSnapshot {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Interactive Transparent Cutout Cleanup & Grounding Contract Modal.
 * - Removes #FFFFFF backgrounds and enclosed interior holes
 * - Protects #F7F1E5 cream and #FBF1DE artbook trim
 * - De-fringes white halo bleed around #2B1B17 ink contours
 * - Supports click-to-erase manual "Erase Hole" flood-fill with Undo/Reset
 * - Visualizes bottom-center grounding anchor (y = 0) and subtle contact shadow
 */
export const CutoutCleanupModal: React.FC<CutoutCleanupModalProps> = ({
  isOpen,
  onClose,
  sourceDataUrl,
  assetLabel,
  filenameBase,
  styleId,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalBufferRef = useRef<ImageBufferSnapshot | null>(null);
  const workingBufferRef = useRef<ImageBufferSnapshot | null>(null);
  const undoStackRef = useRef<Uint8ClampedArray[]>([]);

  const [whiteTolerance, setWhiteTolerance] = useState<number>(26);
  const [creamProtectTolerance, setCreamProtectTolerance] = useState<number>(18);
  const [removeInnerHoles, setRemoveInnerHoles] = useState<boolean>(true);
  const [defringe, setDefringe] = useState<boolean>(true);
  const [eraseMode, setEraseMode] = useState<boolean>(false);
  const [showGrounding, setShowGrounding] = useState<boolean>(true);
  const [showShadow, setShowShadow] = useState<boolean>(true);
  const [undoDepth, setUndoDepth] = useState<number>(0);

  const [stats, setStats] = useState<dioramaStyles.CutoutProcessStats>({
    removedEdgePixels: 0,
    removedInnerHolePixels: 0,
    protectedCreamPixels: 0,
    defringedPixels: 0,
  });
  const [grounding, setGrounding] = useState<dioramaStyles.CutoutGroundingMetrics | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sourceVersion, setSourceVersion] = useState<number>(0);

  const preset = dioramaStyles.getStylePreset(styleId);

  const paintPreviewCanvas = useCallback(
    (buf: ImageBufferSnapshot, metrics: dioramaStyles.CutoutGroundingMetrics) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = buf.width;
      canvas.height = buf.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, buf.width, buf.height);

      if (showShadow && metrics.hasContent) {
        ctx.save();
        ctx.fillStyle = `rgba(43, 27, 23, ${metrics.shadowAlpha})`;
        ctx.beginPath();
        ctx.ellipse(
          metrics.shadowCenterX,
          metrics.shadowCenterY,
          Math.max(4, metrics.shadowRadiusX),
          Math.max(2, metrics.shadowRadiusY),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      const imgCanvas = document.createElement('canvas');
      imgCanvas.width = buf.width;
      imgCanvas.height = buf.height;
      const imgCtx = imgCanvas.getContext('2d');
      if (imgCtx) {
        const clamped = new Uint8ClampedArray(buf.data);
        imgCtx.putImageData(new ImageData(clamped, buf.width, buf.height), 0, 0);
        ctx.drawImage(imgCanvas, 0, 0);
      }

      if (showGrounding && metrics.hasContent) {
        ctx.save();
        ctx.strokeStyle = 'rgba(82, 179, 166, 0.9)';
        ctx.lineWidth = Math.max(1, buf.width / 480);
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(Math.max(0, metrics.minX - 24), metrics.anchorY);
        ctx.lineTo(Math.min(buf.width, metrics.maxX + 24), metrics.anchorY);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = '#52B3A6';
        ctx.beginPath();
        ctx.arc(metrics.anchorX, metrics.anchorY, Math.max(3, buf.width / 220), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    [showGrounding, showShadow]
  );

  const runAutoCleanup = useCallback(
    (source: ImageBufferSnapshot) => {
      const next = new Uint8ClampedArray(source.data);
      const resultStats = dioramaStyles.removeWhiteInnerHoles(next, source.width, source.height, {
        whiteTolerance,
        creamProtectTolerance,
        removeInnerHoles,
        defringe,
        holeHex: preset.cutoutContract.holeRemovalHex,
        protectedHexes: [
          preset.cutoutContract.protectedCreamHex,
          preset.cutoutContract.protectedTrimHex,
        ],
      });
      const metrics = dioramaStyles.computeBottomCenterGrounding(
        next,
        source.width,
        source.height
      );
      workingBufferRef.current = { width: source.width, height: source.height, data: next };
      undoStackRef.current = [];
      setUndoDepth(0);
      setStats(resultStats);
      setGrounding(metrics);
    },
    [
      whiteTolerance,
      creamProtectTolerance,
      removeInnerHoles,
      defringe,
      preset,
    ]
  );

  useEffect(() => {
    if (!isOpen || !sourceDataUrl) return;
    let cancelled = false;
    setLoadError(null);
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      const ctx = off.getContext('2d');
      if (!ctx) {
        setLoadError('Could not initialize canvas buffer.');
        return;
      }
      ctx.drawImage(img, 0, 0);
      const raw = ctx.getImageData(0, 0, off.width, off.height);
      const snapshot: ImageBufferSnapshot = {
        width: off.width,
        height: off.height,
        data: new Uint8ClampedArray(raw.data),
      };
      originalBufferRef.current = snapshot;
      setSourceVersion((v) => v + 1);
    };
    img.onerror = () => {
      if (!cancelled) setLoadError('Could not load snapshot image for cutout cleanup.');
    };
    img.src = sourceDataUrl;
    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceDataUrl]);

  useEffect(() => {
    if (!isOpen || !originalBufferRef.current) return;
    runAutoCleanup(originalBufferRef.current);
  }, [isOpen, sourceVersion, runAutoCleanup]);

  useEffect(() => {
    if (!isOpen || !workingBufferRef.current || !grounding) return;
    paintPreviewCanvas(workingBufferRef.current, grounding);
  }, [isOpen, showGrounding, showShadow, grounding, paintPreviewCanvas]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!eraseMode || !workingBufferRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const buf = workingBufferRef.current;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * buf.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * buf.height);
    if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;

    undoStackRef.current.push(new Uint8ClampedArray(buf.data));
    setUndoDepth(undoStackRef.current.length);

    const next = new Uint8ClampedArray(buf.data);
    const erased = dioramaStyles.applyManualEraseHole(next, buf.width, buf.height, x, y, {
      tolerance: Math.max(whiteTolerance, 36),
      protectCream: true,
      creamProtectTolerance,
      protectedHexes: [
        preset.cutoutContract.protectedCreamHex,
        preset.cutoutContract.protectedTrimHex,
      ],
    });
    if (erased > 0) {
      const nextBuf = { width: buf.width, height: buf.height, data: next };
      const metrics = dioramaStyles.computeBottomCenterGrounding(next, buf.width, buf.height);
      workingBufferRef.current = nextBuf;
      setStats((prev) => ({
        ...prev,
        removedInnerHolePixels: prev.removedInnerHolePixels + erased,
      }));
      setGrounding(metrics);
      paintPreviewCanvas(nextBuf, metrics);
    } else {
      undoStackRef.current.pop();
      setUndoDepth(undoStackRef.current.length);
    }
  };

  const handleUndo = () => {
    const prev = undoStackRef.current.pop();
    if (!prev || !workingBufferRef.current) return;
    const restored: ImageBufferSnapshot = {
      width: workingBufferRef.current.width,
      height: workingBufferRef.current.height,
      data: prev,
    };
    const metrics = dioramaStyles.computeBottomCenterGrounding(
      restored.data,
      restored.width,
      restored.height
    );
    workingBufferRef.current = restored;
    setUndoDepth(undoStackRef.current.length);
    setGrounding(metrics);
    paintPreviewCanvas(restored, metrics);
  };

  const handleReset = () => {
    if (originalBufferRef.current) {
      runAutoCleanup(originalBufferRef.current);
    }
  };

  const handleDownloadCleanedPng = () => {
    const buf = workingBufferRef.current;
    if (!buf) return;
    const out = document.createElement('canvas');
    out.width = buf.width;
    out.height = buf.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const metrics =
      grounding ??
      dioramaStyles.computeBottomCenterGrounding(buf.data, buf.width, buf.height);

    if (showShadow && metrics.hasContent) {
      ctx.save();
      ctx.fillStyle = `rgba(43, 27, 23, ${metrics.shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(
        metrics.shadowCenterX,
        metrics.shadowCenterY,
        Math.max(4, metrics.shadowRadiusX),
        Math.max(2, metrics.shadowRadiusY),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    const imgCanvas = document.createElement('canvas');
    imgCanvas.width = buf.width;
    imgCanvas.height = buf.height;
    const imgCtx = imgCanvas.getContext('2d');
    if (imgCtx) {
      imgCtx.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height), 0, 0);
      ctx.drawImage(imgCanvas, 0, 0);
    }

    const url = out.toDataURL('image/png');
    downloadDataUrlPng(`${filenameBase}-cutout-clean.png`, url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cutout-cleanup-title"
      data-testid="cutout-cleanup-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/78 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl bg-[#131D1E] border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="cutout-cleanup-title" className="text-sm font-semibold text-[#F7F1E5] truncate">
              Cutout Cleanup &amp; Grounding — {assetLabel}
            </h2>
            <p className="text-[11px] text-[#F7F1E5]/55 mt-0.5">
              Removes #FFFFFF inner holes, protects #F7F1E5 / #FBF1DE highlights, and anchors bottom-center at y = 0.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close cutout cleanup"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4">
          {/* Checkerboard Preview Canvas */}
          <div className="relative rounded-lg border border-white/10 overflow-hidden flex items-center justify-center min-h-[280px] bg-[linear-gradient(45deg,#1d2829_25%,transparent_25%),linear-gradient(-45deg,#1d2829_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1d2829_75%),linear-gradient(-45deg,transparent_75%,#1d2829_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-[#121a1b]">
            {loadError ? (
              <p className="text-xs text-[#F29A7C] p-4">{loadError}</p>
            ) : (
              <canvas
                ref={canvasRef}
                data-testid="cutout-cleanup-canvas"
                onClick={handleCanvasClick}
                className={`max-w-full max-h-[420px] object-contain ${
                  eraseMode ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />
            )}
          </div>

          {/* Controls */}
          <div className="space-y-3 text-xs">
            <div className="flex gap-1.5">
              <button
                type="button"
                data-testid="cutout-erase-hole-toggle"
                onClick={() => setEraseMode((v) => !v)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  eraseMode
                    ? 'bg-[#D4603A] border-[#E07A57] text-[#F7F1E5]'
                    : 'bg-[#0E1617] border-white/10 text-[#EAE4D6] hover:bg-[#192627]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                {eraseMode ? 'Erase Hole: ON' : 'Erase Hole'}
              </button>
              <button
                type="button"
                title="Undo last manual erase"
                disabled={undoDepth === 0}
                onClick={handleUndo}
                className="px-2.5 py-2 rounded-lg bg-[#0E1617] border border-white/10 text-[#EAE4D6] disabled:opacity-35 hover:bg-[#192627] cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Reset cutout cleanup"
                onClick={handleReset}
                className="px-2.5 py-2 rounded-lg bg-[#0E1617] border border-white/10 text-[#EAE4D6] hover:bg-[#192627] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2 rounded-lg bg-[#0A1313] border border-[#1E3130] p-3">
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#DCE6E4] cursor-pointer">
                <span>Remove inner #FFFFFF holes</span>
                <input
                  type="checkbox"
                  checked={removeInnerHoles}
                  onChange={(e) => setRemoveInnerHoles(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#DCE6E4] cursor-pointer">
                <span>De-fringe contour edges</span>
                <input
                  type="checkbox"
                  checked={defringe}
                  onChange={(e) => setDefringe(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#DCE6E4] cursor-pointer">
                <span>Show y = 0 anchor line</span>
                <input
                  type="checkbox"
                  checked={showGrounding}
                  onChange={(e) => setShowGrounding(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#DCE6E4] cursor-pointer">
                <span>Include contact shadow</span>
                <input
                  type="checkbox"
                  checked={showShadow}
                  onChange={(e) => setShowShadow(e.target.checked)}
                />
              </label>

              <div className="pt-1 space-y-1">
                <div className="flex justify-between text-[10.5px] text-[#8FA8A6]">
                  <span>White tolerance</span>
                  <span className="font-mono text-[#EAE4D6]">{whiteTolerance}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={80}
                  value={whiteTolerance}
                  onChange={(e) => setWhiteTolerance(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10.5px] text-[#8FA8A6]">
                  <span>Cream protect (#F7F1E5)</span>
                  <span className="font-mono text-[#EAE4D6]">{creamProtectTolerance}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={50}
                  value={creamProtectTolerance}
                  onChange={(e) => setCreamProtectTolerance(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#0A1313] border border-[#1E3130] p-2.5 space-y-1 text-[10.5px] text-[#8FA8A6]">
              <div className="flex justify-between">
                <span>Outer #FFFFFF cleared</span>
                <span className="font-mono text-[#EAE4D6]">{stats.removedEdgePixels.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Inner holes cleared</span>
                <span className="font-mono text-[#EAE4D6]">{stats.removedInnerHolePixels.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Cream highlights kept</span>
                <span className="font-mono text-[#9CD4CC]">{stats.protectedCreamPixels.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Edges de-fringed</span>
                <span className="font-mono text-[#EAE4D6]">{stats.defringedPixels.toLocaleString()}</span>
              </div>
              {grounding?.hasContent && (
                <div className="flex justify-between pt-1 border-t border-white/[0.06]">
                  <span>Anchor (y = 0)</span>
                  <span className="font-mono text-[#52B3A6]">
                    ({Math.round(grounding.anchorX)}, {Math.round(grounding.anchorY)})
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="cutout-download-clean-png"
              onClick={handleDownloadCleanedPng}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] text-xs font-bold text-[#0B1213] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Clean Cutout (.png)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
