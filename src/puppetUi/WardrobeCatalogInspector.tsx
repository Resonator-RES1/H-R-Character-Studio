import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { evaluateCapsuleRig } from '../puppetEngine/capsuleEngine';
import { renderCapsulePuppetToContext } from '../puppetEngine/capsuleRenderer';
import {
  ARTIST_COLOR_PALETTES,
  COLOR_MEDIUMS,
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PROPORTIONS,
  DIRECTIONS,
  RIG_VERSION,
  VECTOR_PATTERNS,
  WARDROBE_CATEGORIES,
} from '../puppetEngine/constants';
import {
  buildPreviewWardrobe,
  findPresetsUsingPiece,
  getPatternLabel,
  isPieceEquippedOnWardrobe,
  WARDROBE_CATALOG,
  type CatalogPieceEntry,
} from '../puppetEngine/wardrobeCatalog';
import type {
  BodyArchetypeId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  ColorMediumId,
  Direction4,
  MannequinFinishId,
  SwatchPaletteId,
  VectorPatternId,
  WardrobeCategoryId,
  WardrobeSlotId,
} from '../puppetEngine/types';

interface WardrobeCatalogInspectorProps {
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
  customPresets: CapsuleRigPreset[];
  initialCategory?: WardrobeCategoryId | 'ALL';
  initialSlotId?: WardrobeSlotId | 'ALL';
  onUpdateWardrobe: (patch: Partial<CapsuleWardrobeConfig>) => void;
  onSelectBodyArchetype: (id: BodyArchetypeId) => void;
  onApplyPreset: (preset: CapsuleRigPreset) => void;
  onJumpToSlotEditor: (slotId: WardrobeSlotId) => void;
  onBackToWardrobe?: () => void;
  onToast: (msg: string) => void;
}

type BaseMode = 'mannequin' | 'character';
type GridDirectionMode = 'AUTO' | Direction4;

const FRIENDLY_DIR_SHORT: Record<Direction4, string> = {
  NE: 'Back R',
  NW: 'Back L',
  SE: 'Front R',
  SW: 'Front L',
};

const FRIENDLY_DIR_LONG: Record<Direction4, string> = {
  NE: 'Back Right',
  NW: 'Back Left',
  SE: 'Front Right',
  SW: 'Front Left',
};

const FRIENDLY_SLOT_LABELS: Record<WardrobeSlotId, string> = {
  bodyArchetype: 'Body Shape',
  headwear: 'Hat',
  hairFront: 'Bangs',
  hairSide: 'Side Hair',
  hairExtension: 'Top Hair',
  hairAccessory: 'Clips',
  hairBack: 'Back Hair',
  face: 'Expression',
  eyewear: 'Glasses',
  facialHair: 'Beard & Mustache',
  faceDetail: 'Face Marks',
  garment: 'Top',
  outerwear: 'Jacket',
  apron: 'Apron',
  neckwear: 'Collar & Tie',
  waistBelt: 'Belt',
  scarfOrBag: 'Scarf & Bag',
  footwear: 'Shoes',
  legwear: 'Socks',
  woolBase: 'Skin & Fur',
  feet: 'Foot Color',
  mainProp: 'Right Hand',
  offHandProp: 'Left Hand',
  wristwear: 'Gloves',
};

const FRIENDLY_LAYER_LABELS: Record<string, string> = {
  L01: 'Floor Shadow',
  L02: 'Feet',
  L03: 'Back Hair',
  L04: 'Back Arm',
  L05: 'Body',
  L06: 'Clothes',
  L07: 'Apron & Scarf',
  L08: 'Face',
  L09: 'Bangs & Front Hair',
  L10: 'Hat',
  L11: 'Front Arm',
  L12: 'Held Item',
};

function getFriendlySlotLabel(slotId: WardrobeSlotId, fallback: string): string {
  return FRIENDLY_SLOT_LABELS[slotId] ?? fallback.replace(/\s*\(L\d+\)$/, '');
}

function getFriendlyNodeName(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('crown')) return 'Top of head';
  if (lower.includes('face')) return 'Face';
  if (lower.includes('head')) return 'Head';
  if (lower.includes('neck')) return 'Neck';
  if (lower.includes('hand') || lower.includes('prop') || lower.includes('arm')) return 'Hands & arms';
  if (lower.includes('foot') || lower.includes('feet') || lower.includes('root')) return 'Feet & ground';
  if (lower.includes('torso') || lower.includes('body') || lower.includes('com')) return 'Body';
  return raw.replace(/_/g, ' ');
}

function getFriendlyCategoryLabel(catId: WardrobeCategoryId, fallback: string): string {
  if (catId === 'BASE_NUBS') return 'Skin';
  return fallback;
}

// Shared offscreen canvas + true LRU cache + single shared IntersectionObserver
let sharedThumbCanvas: HTMLCanvasElement | null = null;
let sharedThumbCtx: CanvasRenderingContext2D | null = null;
const thumbCache = new Map<string, string>();
const MAX_THUMB_CACHE = 400;

let sharedThumbObserver: IntersectionObserver | null = null;
const thumbVisibilityCallbacks = new WeakMap<Element, () => void>();

function observeThumbVisibility(el: Element, onVisible: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onVisible();
    return () => {};
  }
  if (!sharedThumbObserver) {
    sharedThumbObserver = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          if (item.isIntersecting) {
            const cb = thumbVisibilityCallbacks.get(item.target);
            thumbVisibilityCallbacks.delete(item.target);
            sharedThumbObserver?.unobserve(item.target);
            cb?.();
          }
        }
      },
      { rootMargin: '260px 0px' }
    );
  }
  thumbVisibilityCallbacks.set(el, onVisible);
  sharedThumbObserver.observe(el);
  return () => {
    thumbVisibilityCallbacks.delete(el);
    sharedThumbObserver?.unobserve(el);
  };
}

function readThumbCache(cacheKey: string): string | undefined {
  const cached = thumbCache.get(cacheKey);
  if (!cached) return undefined;
  // Touch on hit for true LRU eviction order
  thumbCache.delete(cacheKey);
  thumbCache.set(cacheKey, cached);
  return cached;
}

function renderThumbDataUrl(
  cacheKey: string,
  preset: CapsuleRigPreset,
  direction: Direction4
): string {
  const cached = readThumbCache(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  if (!sharedThumbCanvas) {
    sharedThumbCanvas = document.createElement('canvas');
    sharedThumbCanvas.width = 216;
    sharedThumbCanvas.height = 204;
    sharedThumbCtx = sharedThumbCanvas.getContext('2d');
  }
  if (!sharedThumbCtx) return '';

  const frame = evaluateCapsuleRig(preset, 'Idle', 0, {
    direction,
    staticPoseOnly: true,
  });

  renderCapsulePuppetToContext(sharedThumbCtx, frame, preset, {
    originX: 108,
    originY: 174,
    scale: 0.96,
    dpr: 1,
    clear: true,
    includeShadow: true,
  });

  const url = sharedThumbCanvas.toDataURL('image/png');
  if (thumbCache.size >= MAX_THUMB_CACHE) {
    const firstKey = thumbCache.keys().next().value;
    if (firstKey) thumbCache.delete(firstKey);
  }
  thumbCache.set(cacheKey, url);
  return url;
}

interface CatalogThumbProps {
  entry: CatalogPieceEntry;
  baseMode: BaseMode;
  finish: MannequinFinishId;
  colorMedium: ColorMediumId;
  direction: Direction4;
  showAutoAngleTag: boolean;
  currentWardrobe: CapsuleWardrobeConfig;
  wardrobeSig: string;
  proportions: CapsuleProportionsConfig;
  physics: CapsulePhysicsConfig;
}

const CatalogThumb = React.memo(function CatalogThumb({
  entry,
  baseMode,
  finish,
  colorMedium,
  direction,
  showAutoAngleTag,
  currentWardrobe,
  wardrobeSig,
  proportions,
  physics,
}: CatalogThumbProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [src, setSrc] = useState<string>('');

  const cacheKey = useMemo(() => {
    const baseKey =
      baseMode === 'mannequin'
        ? `m:${currentWardrobe.woolBaseHex}:${currentWardrobe.inkHex}:${currentWardrobe.inkWidth.toFixed(1)}`
        : `c:${wardrobeSig}`;
    return `${entry.key}|${direction}|${finish}|${colorMedium}|${proportions.capsuleHeight.toFixed(2)}:${proportions.capsuleWidth.toFixed(2)}|${baseKey}`;
  }, [
    entry.key,
    direction,
    finish,
    colorMedium,
    baseMode,
    currentWardrobe.woolBaseHex,
    currentWardrobe.inkHex,
    currentWardrobe.inkWidth,
    wardrobeSig,
    proportions.capsuleHeight,
    proportions.capsuleWidth,
  ]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || isVisible) return;
    return observeThumbVisibility(el, () => setIsVisible(true));
  }, [isVisible]);

  useEffect(() => {
    const existing = readThumbCache(cacheKey);
    if (existing) {
      setSrc(existing);
      return;
    }
    if (!isVisible) return;
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      if (cancelled) return;
      const previewWardrobe = buildPreviewWardrobe(
        entry,
        baseMode,
        currentWardrobe,
        null,
        null,
        colorMedium
      );
      const previewPreset: CapsuleRigPreset = {
        rigVersion: RIG_VERSION,
        id: `preview_${entry.key}`,
        label: entry.label,
        subtitle: entry.slotLabel,
        role: 'custom',
        finish,
        proportions:
          entry.proportionsOverride ??
          (baseMode === 'mannequin' ? DEFAULT_PROPORTIONS : proportions),
        physics: baseMode === 'mannequin' ? DEFAULT_PHYSICS : physics,
        pose: DEFAULT_POSE,
        wardrobe: previewWardrobe,
      };
      const nextUrl = renderThumbDataUrl(cacheKey, previewPreset, direction);
      if (!cancelled) setSrc(nextUrl);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [
    cacheKey,
    isVisible,
    entry,
    baseMode,
    currentWardrobe,
    finish,
    colorMedium,
    proportions,
    physics,
    direction,
  ]);

  const isRearDir = direction === 'NE' || direction === 'NW';

  return (
    <div
      ref={containerRef}
      className="relative aspect-[15/16] w-full rounded-md bg-[#0B1213] flex items-center justify-center overflow-hidden"
    >
      {src ? (
        <img
          src={src}
          alt={`${entry.label} (${FRIENDLY_DIR_SHORT[direction]})`}
          className="w-full h-full object-contain pointer-events-none select-none"
          draggable={false}
        />
      ) : (
        <div className="w-12 h-16 rounded-full bg-white/[0.04]" />
      )}
      {showAutoAngleTag && (
        <span
          className={`absolute top-1.5 right-1.5 text-[9.5px] font-medium pointer-events-none ${
            isRearDir ? 'text-[#E3B261]' : 'text-[#F7F1E5]/40'
          }`}
        >
          {isRearDir ? 'Back' : 'Front'}
        </span>
      )}
      {entry.culledInRear && isRearDir && (
        <div className="absolute inset-0 bg-[#0B1213]/72 flex flex-col items-center justify-center gap-1 text-[10.5px] text-[#F7F1E5]/70">
          <EyeOff className="w-3.5 h-3.5" />
          <span>Hidden on back</span>
        </div>
      )}
    </div>
  );
});

interface TurnaroundCanvasProps {
  preset: CapsuleRigPreset;
  animateWalk: boolean;
  culledInRear: boolean;
}

function PieceTurnaroundCanvas({ preset, animateWalk, culledInRear }: TurnaroundCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const logicalW = 304;
    const logicalH = 316;
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';

    let rafId = 0;
    const startTs = performance.now();

    const drawGrid = (phase: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0B1213';
      ctx.fillRect(0, 0, logicalW, logicalH);

      const cellW = logicalW / 2;
      const cellH = logicalH / 2;

      ctx.strokeStyle = 'rgba(247, 241, 229, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cellW, 8);
      ctx.lineTo(cellW, logicalH - 8);
      ctx.moveTo(8, cellH);
      ctx.lineTo(logicalW - 8, cellH);
      ctx.stroke();

      DIRECTIONS.forEach((dir, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = col * cellW + cellW * 0.5;
        const floorY = row * cellH + cellH - 28;
        const isRear = dir === 'NE' || dir === 'NW';

        ctx.strokeStyle = 'rgba(82, 179, 166, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 42, floorY);
        ctx.lineTo(cx + 42, floorY);
        ctx.stroke();

        const frame = evaluateCapsuleRig(preset, animateWalk ? 'Walk Waddle' : 'Idle', phase, {
          direction: dir,
          staticPoseOnly: !animateWalk,
        });

        renderCapsulePuppetToContext(ctx, frame, preset, {
          originX: cx,
          originY: floorY,
          scale: 0.72,
          dpr,
          clear: false,
          includeShadow: true,
        });

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.fillStyle = isRear ? '#E3B261' : '#7DD4C8';
        ctx.textAlign = 'left';
        ctx.fillText(FRIENDLY_DIR_SHORT[dir], col * cellW + 9, row * cellH + 16);

        ctx.font = '400 10px "DM Sans", sans-serif';
        ctx.fillStyle = 'rgba(247, 241, 229, 0.45)';
        ctx.textAlign = 'right';
        ctx.fillText(
          isRear && culledInRear ? 'Hidden' : '',
          (col + 1) * cellW - 9,
          row * cellH + 16
        );
      });
    };

    if (!animateWalk) {
      drawGrid(0);
      return;
    }

    const tick = (now: number) => {
      const elapsedSec = (now - startTs) / 1000;
      drawGrid(elapsedSec);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [preset, animateWalk, culledInRear]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`4-angle turnaround preview for ${preset.label}`}
      className="w-full rounded-lg border border-white/[0.08] bg-[#0B1213] block"
    />
  );
}

export const WardrobeCatalogInspector = React.memo(function WardrobeCatalogInspector({
  finish,
  proportions,
  wardrobe,
  physics,
  pose,
  customPresets,
  initialCategory = 'ALL',
  initialSlotId = 'ALL',
  onUpdateWardrobe,
  onSelectBodyArchetype,
  onApplyPreset,
  onJumpToSlotEditor,
  onBackToWardrobe,
  onToast,
}: WardrobeCatalogInspectorProps) {
  const [selectedCategory, setSelectedCategory] = useState<WardrobeCategoryId | 'ALL'>(
    initialCategory
  );
  const [selectedSlot, setSelectedSlot] = useState<WardrobeSlotId | 'ALL'>(initialSlotId);
  const [searchQuery, setSearchQuery] = useState('');
  const [baseMode, setBaseMode] = useState<BaseMode>('mannequin');
  const [gridFinish, setGridFinish] = useState<MannequinFinishId>(finish);
  const [gridDirection, setGridDirection] = useState<GridDirectionMode>('AUTO');
  const [previewMedium, setPreviewMedium] = useState<ColorMediumId>(
    wardrobe.colorMedium ?? 'felted_wool'
  );
  const [activePaletteId, setActivePaletteId] = useState<SwatchPaletteId>('hearth_roast');
  const [animateWalk, setAnimateWalk] = useState(false);

  const [selectedPieceKey, setSelectedPieceKey] = useState<string>(
    () =>
      WARDROBE_CATALOG.find(
        (e) =>
          (initialSlotId === 'ALL' || e.slotId === initialSlotId) &&
          (initialCategory === 'ALL' || e.categoryId === initialCategory)
      )?.key ?? WARDROBE_CATALOG[0].key
  );

  // Local test color/pattern overrides inside the right-side detail inspector
  const [testColorHex, setTestColorHex] = useState<string | null>(null);
  const [testPattern, setTestPattern] = useState<VectorPatternId | null>(null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  useEffect(() => {
    setTestColorHex(null);
    setTestPattern(null);
  }, [selectedPieceKey]);

  const countsByCategory = useMemo(() => {
    const map = new Map<WardrobeCategoryId, number>();
    for (const entry of WARDROBE_CATALOG) {
      map.set(entry.categoryId, (map.get(entry.categoryId) ?? 0) + 1);
    }
    return map;
  }, []);

  const countsBySlot = useMemo(() => {
    const map = new Map<WardrobeSlotId, number>();
    for (const entry of WARDROBE_CATALOG) {
      map.set(entry.slotId, (map.get(entry.slotId) ?? 0) + 1);
    }
    return map;
  }, []);

  const wardrobeSig = useMemo(() => JSON.stringify(wardrobe), [wardrobe]);

  const filteredPieces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WARDROBE_CATALOG.filter((entry) => {
      if (selectedCategory !== 'ALL' && entry.categoryId !== selectedCategory) return false;
      if (selectedSlot !== 'ALL' && entry.slotId !== selectedSlot) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.pieceId.toLowerCase().includes(q) ||
        entry.slotLabel.toLowerCase().includes(q) ||
        entry.categoryLabel.toLowerCase().includes(q) ||
        entry.layerId.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, selectedSlot, searchQuery]);

  const selectedEntry = useMemo(
    () =>
      WARDROBE_CATALOG.find((e) => e.key === selectedPieceKey) ??
      filteredPieces[0] ??
      WARDROBE_CATALOG[0],
    [selectedPieceKey, filteredPieces]
  );

  const activePalette = useMemo(
    () => ARTIST_COLOR_PALETTES.find((p) => p.id === activePaletteId) ?? ARTIST_COLOR_PALETTES[0],
    [activePaletteId]
  );

  const activeTurnaroundPreset = useMemo<CapsuleRigPreset>(() => {
    const previewWardrobe = buildPreviewWardrobe(
      selectedEntry,
      baseMode,
      wardrobe,
      testColorHex,
      testPattern,
      previewMedium
    );
    return {
      rigVersion: RIG_VERSION,
      id: `inspect_${selectedEntry.key}`,
      label: selectedEntry.label,
      subtitle: selectedEntry.slotLabel,
      role: 'custom',
      finish: gridFinish,
      proportions:
        selectedEntry.proportionsOverride ??
        (baseMode === 'mannequin' ? DEFAULT_PROPORTIONS : proportions),
      physics: baseMode === 'mannequin' ? DEFAULT_PHYSICS : physics,
      pose: baseMode === 'mannequin' ? DEFAULT_POSE : pose,
      wardrobe: previewWardrobe,
    };
  }, [
    selectedEntry,
    baseMode,
    wardrobe,
    testColorHex,
    testPattern,
    previewMedium,
    gridFinish,
    proportions,
    physics,
    pose,
  ]);

  const equippedOnCurrent = isPieceEquippedOnWardrobe(selectedEntry, wardrobe);
  const presetsUsingPiece = useMemo(
    () => findPresetsUsingPiece(selectedEntry, customPresets),
    [selectedEntry, customPresets]
  );

  const handleEquipToggle = () => {
    const mediumChanged = previewMedium !== (wardrobe.colorMedium ?? 'felted_wool');

    if (selectedEntry.slotId === 'bodyArchetype') {
      onSelectBodyArchetype(selectedEntry.pieceId as BodyArchetypeId);
      onToast(`Switched to ${selectedEntry.label}`);
      return;
    }

    if (selectedEntry.isSwatch && selectedEntry.colorKey && selectedEntry.defaultColorHex) {
      onUpdateWardrobe({
        [selectedEntry.colorKey]: testColorHex ?? selectedEntry.defaultColorHex,
        colorMedium: previewMedium,
      } as Partial<CapsuleWardrobeConfig>);
      onToast(`Used ${selectedEntry.label}`);
      return;
    }
    if (!selectedEntry.styleKey) return;

    if (equippedOnCurrent && !testColorHex && !testPattern && !mediumChanged) {
      onUpdateWardrobe({
        [selectedEntry.styleKey]: 'none',
      } as Partial<CapsuleWardrobeConfig>);
      onToast(`Took off ${selectedEntry.label}`);
      return;
    }

    const patch: Partial<CapsuleWardrobeConfig> = {
      [selectedEntry.styleKey]: selectedEntry.pieceId,
      colorMedium: previewMedium,
    };
    const nextColor = testColorHex ?? selectedEntry.defaultColorHex;
    if (selectedEntry.colorKey && nextColor) {
      (patch as Record<string, unknown>)[selectedEntry.colorKey] = nextColor;
    }
    const nextPattern = testPattern ?? selectedEntry.defaultPattern;
    if (selectedEntry.patternKey && nextPattern) {
      (patch as Record<string, unknown>)[selectedEntry.patternKey] = nextPattern;
    }
    onUpdateWardrobe(patch);
    onToast(`Put on ${selectedEntry.label}`);
  };

  const handleCopyPieceSpec = async () => {
    const spec = {
      rigVersion: RIG_VERSION,
      category: selectedEntry.categoryId,
      slotId: selectedEntry.slotId,
      pieceId: selectedEntry.pieceId,
      label: selectedEntry.label,
      layerId: selectedEntry.layerId,
      attachedNode: selectedEntry.layer.attachedNode,
      frontZ: selectedEntry.layer.frontZ,
      backZ: selectedEntry.layer.backZ,
      culledInRear: selectedEntry.culledInRear,
      recommendedDirection: selectedEntry.recommendedDirection,
      colorMedium: previewMedium,
      colorHex: testColorHex ?? selectedEntry.defaultColorHex,
      pattern: testPattern ?? selectedEntry.defaultPattern,
      usedByPresets: presetsUsingPiece.map((p) => p.id),
    };
    const json = JSON.stringify(spec, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      onToast(`Copied details for ${selectedEntry.label}`);
    } catch {
      onToast('Could not copy right now');
    }
  };

  const effectiveColorHex = testColorHex ?? selectedEntry.defaultColorHex;
  const effectivePattern = testPattern ?? selectedEntry.defaultPattern;
  const matchedSwatch = useMemo(() => {
    if (!effectiveColorHex) return null;
    const needle = effectiveColorHex.toLowerCase();
    for (const pal of ARTIST_COLOR_PALETTES) {
      const hit = pal.swatches.find((s) => s.hex.toLowerCase() === needle);
      if (hit) return hit;
    }
    return null;
  }, [effectiveColorHex]);

  const groupedBySlot = useMemo(() => {
    const groups: {
      slotId: WardrobeSlotId;
      slotLabel: string;
      layerId: string;
      isRearSlot: boolean;
      entries: CatalogPieceEntry[];
    }[] = [];
    const bySlot = new Map<WardrobeSlotId, CatalogPieceEntry[]>();
    for (const entry of filteredPieces) {
      const list = bySlot.get(entry.slotId) ?? [];
      list.push(entry);
      bySlot.set(entry.slotId, list);
    }
    for (const [slotId, entries] of bySlot.entries()) {
      groups.push({
        slotId,
        slotLabel: entries[0].slotLabel,
        layerId: entries[0].layerId,
        isRearSlot: entries.every((e) => e.isRearShowcase),
        entries,
      });
    }
    return groups;
  }, [filteredPieces]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#0E1617] overflow-hidden">
      {/* ==================================================================== */}
      {/* 1. LEFT CATEGORY & SLOT RAIL                                         */}
      {/* ==================================================================== */}
      <aside
        aria-label="Catalog categories"
        className="shrink-0 w-full lg:w-[232px] bg-[#111A1B] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col min-h-0"
      >
        <div className="p-3.5 border-b border-white/[0.07] space-y-2.5">
          {onBackToWardrobe && (
            <div
              role="tablist"
              aria-label="Browse view"
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B1213]"
            >
              <button
                type="button"
                role="tab"
                aria-selected="false"
                onClick={onBackToWardrobe}
                className="py-1.5 px-2 rounded-md text-xs font-medium text-[#F7F1E5]/55 hover:text-[#F7F1E5] transition-colors whitespace-nowrap"
              >
                Customize
              </button>
              <button
                type="button"
                role="tab"
                aria-selected="true"
                className="py-1.5 px-2 rounded-md bg-[#1D2E30] text-xs font-medium text-[#F7F1E5] whitespace-nowrap"
              >
                Browse All
              </button>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-sm font-semibold text-[#F7F1E5]">All Items</h1>
            <span className="text-[11px] tabular-nums text-[#F7F1E5]/50">
              {WARDROBE_CATALOG.length} total
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#F7F1E5]/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search all items"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find hats, shoes..."
              className="w-full pl-8 pr-7 py-1.5 rounded-md bg-[#0B1213] border border-white/[0.1] text-xs text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#F7F1E5]/45 hover:text-[#F7F1E5]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop vertical category + slot tree */}
        <nav className="hidden lg:block flex-1 overflow-y-auto studio-scroll p-2.5 space-y-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSelectedSlot('ALL');
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors ${
              selectedCategory === 'ALL' && selectedSlot === 'ALL'
                ? 'bg-[#1D2E30] text-[#F7F1E5] font-semibold'
                : 'text-[#F7F1E5]/70 hover:bg-white/[0.05] hover:text-[#F7F1E5]'
            }`}
          >
            <span>Everything</span>
            <span className="tabular-nums text-[11px] text-[#F7F1E5]/45">
              {WARDROBE_CATALOG.length}
            </span>
          </button>

          {WARDROBE_CATEGORIES.map((cat) => {
            const catActive = selectedCategory === cat.id && selectedSlot === 'ALL';
            return (
              <div key={cat.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setSelectedSlot('ALL');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                    catActive
                      ? 'bg-[#1D2E30] text-[#F7F1E5] font-semibold'
                      : 'text-[#F7F1E5]/85 hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{getFriendlyCategoryLabel(cat.id, cat.label)}</span>
                  <span className="tabular-nums text-[11px] text-[#F7F1E5]/45">
                    {countsByCategory.get(cat.id) ?? 0}
                  </span>
                </button>
                <div className="pl-2.5 space-y-0.5">
                  {cat.slots.map((slot) => {
                    const isActive = selectedSlot === slot.id;
                    const cleanLabel = getFriendlySlotLabel(slot.id, slot.label);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setSelectedSlot(slot.id);
                        }}
                        className={`w-full flex items-center justify-between px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                          isActive
                            ? 'bg-[#52B3A6]/18 text-[#8AE0D4] font-medium'
                            : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]/90 hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{cleanLabel}</span>
                        <span className="tabular-nums text-[10.5px] text-[#F7F1E5]/40 shrink-0">
                          {countsBySlot.get(slot.id) ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Mobile horizontal category strip */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSelectedSlot('ALL');
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 ${
              selectedCategory === 'ALL'
                ? 'bg-[#1D2E30] text-[#F7F1E5] font-semibold'
                : 'text-[#F7F1E5]/60 bg-[#0B1213]'
            }`}
          >
            All · {WARDROBE_CATALOG.length}
          </button>
          {WARDROBE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setSelectedSlot('ALL');
              }}
              className={`px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-[#1D2E30] text-[#F7F1E5] font-semibold'
                  : 'text-[#F7F1E5]/60 bg-[#0B1213]'
              }`}
            >
              {getFriendlyCategoryLabel(cat.id, cat.label)}
            </button>
          ))}
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* 2. CENTER CATALOG GRID                                               */}
      {/* ==================================================================== */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Catalog Toolbar */}
        <div className="shrink-0 px-4 py-2.5 bg-[#111A1B] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[#F7F1E5]/70 min-w-0">
            <span className="font-medium text-[#F7F1E5] truncate">
              {selectedSlot !== 'ALL'
                ? getFriendlySlotLabel(selectedSlot, filteredPieces[0]?.slotLabel ?? 'Group')
                : selectedCategory === 'ALL'
                  ? 'Everything'
                  : getFriendlyCategoryLabel(
                      selectedCategory,
                      WARDROBE_CATEGORIES.find((c) => c.id === selectedCategory)?.label ?? ''
                    )}
            </span>
            <span aria-hidden="true" className="text-[#F7F1E5]/30">·</span>
            <span className="tabular-nums text-[11px] text-[#F7F1E5]/55 whitespace-nowrap">
              {filteredPieces.length} items
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Base Preview Mode */}
            <div
              role="group"
              aria-label="Preview on"
              className="flex items-center p-0.5 rounded-md bg-[#0B1213]"
            >
              <button
                type="button"
                onClick={() => setBaseMode('mannequin')}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  baseMode === 'mannequin'
                    ? 'bg-[#1D2E30] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                Plain Body
              </button>
              <button
                type="button"
                onClick={() => setBaseMode('character')}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  baseMode === 'character'
                    ? 'bg-[#1D2E30] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                Current Look
              </button>
            </div>

            {/* Grid Facing Angle */}
            <div
              role="group"
              aria-label="Preview angle"
              className="flex items-center p-0.5 rounded-md bg-[#0B1213]"
            >
              <button
                type="button"
                title="Shows the best angle for each item — back view for back hair and bags, front view for everything else"
                onClick={() => setGridDirection('AUTO')}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  gridDirection === 'AUTO'
                    ? 'bg-[#1D2E30] text-[#E3B261] font-semibold'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                Auto
              </button>
              {DIRECTIONS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setGridDirection(dir)}
                  className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                    gridDirection === dir
                      ? 'bg-[#1D2E30] text-[#7DD4C8] font-semibold'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                  }`}
                >
                  {FRIENDLY_DIR_SHORT[dir]}
                </button>
              ))}
            </div>

            {/* Art Style Preview */}
            <div
              role="group"
              aria-label="Preview art style"
              className="hidden xl:flex items-center p-0.5 rounded-md bg-[#0B1213]"
            >
              {COLOR_MEDIUMS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={`${m.label} — ${m.desc}`}
                  onClick={() => {
                    setPreviewMedium(m.id);
                    setGridFinish('FELTED_WOOL');
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                    gridFinish === 'FELTED_WOOL' && previewMedium === m.id
                      ? 'bg-[#1D2E30] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
              <button
                type="button"
                title="Plain grey shape preview"
                onClick={() => setGridFinish('GREYSCALE_STUDY')}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  gridFinish === 'GREYSCALE_STUDY'
                    ? 'bg-[#1D2E30] text-[#F7F1E5]'
                    : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                }`}
              >
                Plain Clay
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Piece Groups */}
        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-7">
          {groupedBySlot.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center gap-3 text-center px-6">
              <p className="text-sm font-medium text-[#F7F1E5]/75">No matching items</p>
              <p className="text-xs text-[#F7F1E5]/45 max-w-xs">
                Try clearing your search or picking another group on the left.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('ALL');
                  setSelectedSlot('ALL');
                }}
                className="px-3.5 py-1.5 rounded-md bg-[#1D2E30] hover:bg-[#273E40] text-xs font-medium text-[#F7F1E5] transition-colors"
              >
                Show Everything
              </button>
            </div>
          ) : (
            groupedBySlot.map((group) => (
              <div key={group.slotId} className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-white/[0.07]">
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-xs font-semibold text-[#F7F1E5]">
                      {getFriendlySlotLabel(group.slotId, group.slotLabel)}
                    </h2>
                    {group.isRearSlot && gridDirection === 'AUTO' && (
                      <>
                        <span aria-hidden="true" className="text-[#F7F1E5]/25">·</span>
                        <span className="text-[11px] text-[#E3B261]/85">Back View</span>
                      </>
                    )}
                  </div>
                  <span className="tabular-nums text-[11px] text-[#F7F1E5]/40">
                    {group.entries.length} {group.entries.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {group.entries.map((entry) => {
                    const isSelected = selectedEntry.key === entry.key;
                    const isEquipped = isPieceEquippedOnWardrobe(entry, wardrobe);
                    const thumbDirection: Direction4 =
                      gridDirection === 'AUTO' ? entry.recommendedDirection : gridDirection;

                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => {
                          setSelectedPieceKey(entry.key);
                          setShowMobileDetail(true);
                        }}
                        className={`group flex flex-col gap-2 p-2.5 rounded-lg border text-left transition-colors duration-150 ${
                          isSelected
                            ? 'bg-[#182527] border-[#52B3A6]'
                            : isEquipped
                              ? 'bg-[#131D1E] border-[#D4603A]/55 hover:border-[#D4603A]'
                              : 'bg-[#131D1E] border-white/[0.08] hover:border-white/20 hover:bg-[#172324]'
                        }`}
                      >
                        <CatalogThumb
                          entry={entry}
                          baseMode={baseMode}
                          finish={gridFinish}
                          colorMedium={previewMedium}
                          direction={thumbDirection}
                          showAutoAngleTag={gridDirection === 'AUTO'}
                          currentWardrobe={wardrobe}
                          wardrobeSig={wardrobeSig}
                          proportions={proportions}
                          physics={physics}
                        />
                        <div className="space-y-0.5 min-w-0 px-0.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F7F1E5] truncate">
                              {entry.label}
                            </span>
                            {isEquipped && (
                              <span className="text-[10px] font-medium text-[#E88867] shrink-0">
                                On
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10.5px] text-[#F7F1E5]/48 truncate">
                            {entry.defaultColorHex && (
                              <span
                                className="w-2.5 h-2.5 rounded-[2px] border border-white/20 shrink-0"
                                style={{ backgroundColor: entry.defaultColorHex }}
                              />
                            )}
                            <span className="truncate">
                              {getFriendlySlotLabel(entry.slotId, entry.slotLabel)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. RIGHT PIECE DETAIL & 4-ANGLE TURNAROUND INSPECTOR                 */}
      {/* ==================================================================== */}
      <aside
        aria-label="Selected piece inspector"
        className={`${
          showMobileDetail ? 'fixed inset-0 z-40 flex' : 'hidden'
        } lg:static lg:z-auto lg:flex flex-col w-full lg:w-[356px] shrink-0 bg-[#131D1E] lg:border-l border-white/[0.08] min-h-0`}
      >
        <div className="shrink-0 px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[#F7F1E5]/50 truncate">
              {getFriendlyCategoryLabel(selectedEntry.categoryId, selectedEntry.categoryLabel)} ·{' '}
              {getFriendlySlotLabel(selectedEntry.slotId, selectedEntry.slotLabel)}
            </div>
            <h2 className="text-sm font-semibold text-[#F7F1E5] truncate">
              {selectedEntry.label}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close item details"
            onClick={() => setShowMobileDetail(false)}
            className="lg:hidden p-1.5 rounded-md text-[#F7F1E5]/65 hover:text-[#F7F1E5] hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
          {/* Live 4-Angle Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#F7F1E5]/55">4-Angle View</span>
              <button
                type="button"
                onClick={() => setAnimateWalk((v) => !v)}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                  animateWalk
                    ? 'bg-[#52B3A6]/20 text-[#8AE0D4]'
                    : 'bg-[#0B1213] text-[#F7F1E5]/65 hover:text-[#F7F1E5]'
                }`}
              >
                {animateWalk ? 'Stop' : 'Try Walk'}
              </button>
            </div>
            <PieceTurnaroundCanvas
              preset={activeTurnaroundPreset}
              animateWalk={animateWalk}
              culledInRear={selectedEntry.culledInRear}
            />
          </div>

          {/* Primary Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEquipToggle}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-xs font-semibold text-[#F7F1E5] transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              {selectedEntry.slotId === 'bodyArchetype'
                ? equippedOnCurrent
                  ? 'Current Shape'
                  : 'Use Shape'
                : selectedEntry.isSwatch
                  ? 'Use Color'
                  : equippedOnCurrent &&
                      !testColorHex &&
                      !testPattern &&
                      previewMedium === (wardrobe.colorMedium ?? 'felted_wool')
                    ? 'Take Off'
                    : 'Wear Item'}
            </button>
            <button
              type="button"
              onClick={handleCopyPieceSpec}
              title="Copy item details"
              aria-label="Copy item details"
              className="p-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.1] text-[#F7F1E5]/75 hover:text-[#F7F1E5] transition-colors"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>

          {/* Art Style & Color */}
          <div className="space-y-3.5 pt-3 border-t border-white/[0.07]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#F7F1E5]/55">Art Style</span>
                <span className="text-[#F7F1E5]/75">
                  {COLOR_MEDIUMS.find((m) => m.id === previewMedium)?.label}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {COLOR_MEDIUMS.map((m) => {
                  const active = previewMedium === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      title={`${m.label} — ${m.desc}`}
                      onClick={() => {
                        setPreviewMedium(m.id);
                        setGridFinish('FELTED_WOOL');
                      }}
                      className={`py-1.5 px-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#1D2E30] text-[#F7F1E5] ring-1 ring-[#52B3A6]/60'
                          : 'bg-[#0E1617] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                      }`}
                    >
                      {m.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedEntry.colorKey && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#F7F1E5]/55 truncate">
                    {matchedSwatch ? matchedSwatch.name : 'Try a color'}
                  </span>
                  <label className="flex items-center gap-1.5 text-[#F7F1E5]/70 cursor-pointer shrink-0">
                    <span>Pick</span>
                    <input
                      type="color"
                      aria-label="Custom color"
                      value={effectiveColorHex ?? '#C85A38'}
                      onChange={(e) => setTestColorHex(e.target.value)}
                      className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Palette Tabs */}
                <div className="grid grid-cols-6 gap-1 p-0.5 rounded-md bg-[#0B1213]">
                  {ARTIST_COLOR_PALETTES.map((pal) => {
                    const active = pal.id === activePalette.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        title={`${pal.label} — ${pal.desc}`}
                        onClick={() => {
                          setActivePaletteId(pal.id);
                          setPreviewMedium(pal.recommendedMedium);
                          setGridFinish('FELTED_WOOL');
                        }}
                        className={`py-1 px-0.5 rounded text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#1D2E30] text-[#F7F1E5]'
                            : 'text-[#F7F1E5]/50 hover:text-[#F7F1E5]'
                        }`}
                      >
                        {pal.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* 16-Swatch Grid */}
                <div className="grid grid-cols-8 gap-1.5">
                  {activePalette.swatches.map((swatch) => {
                    const active =
                      (effectiveColorHex ?? '').toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={`${activePalette.id}-${swatch.hex}-${swatch.name}`}
                        type="button"
                        title={swatch.code ? `${swatch.name} (${swatch.hex})` : swatch.name}
                        aria-label={`Preview color ${swatch.name}`}
                        onClick={() => setTestColorHex(swatch.hex)}
                        className={`h-6 rounded border transition-transform ${
                          active
                            ? 'border-[#F7F1E5] ring-2 ring-[#52B3A6] scale-105'
                            : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {selectedEntry.patternKey && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#F7F1E5]/55">Material</div>
                <div className="grid grid-cols-5 gap-1">
                  {VECTOR_PATTERNS.map((pat) => {
                    const active = effectivePattern === pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        title={pat.label}
                        onClick={() => setTestPattern(pat.id)}
                        className={`py-1.5 px-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1D2E30] text-[#F7F1E5] ring-1 ring-[#52B3A6]/60'
                            : 'bg-[#0E1617] text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                        }`}
                      >
                        {pat.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Item Details */}
          <div className="pt-3 border-t border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[#F7F1E5]/75">Item Info</h3>
              <button
                type="button"
                onClick={() => onJumpToSlotEditor(selectedEntry.slotId)}
                className="text-[11px] font-medium text-[#7DD4C8] hover:underline"
              >
                Open Editor
              </button>
            </div>
            <dl className="divide-y divide-white/[0.06] text-xs">
              <div className="py-1.5 flex items-center justify-between gap-2">
                <dt className="text-[#F7F1E5]/50">Best Angle</dt>
                <dd className="text-[#F7F1E5]">
                  {FRIENDLY_DIR_LONG[selectedEntry.recommendedDirection]}
                </dd>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <dt className="text-[#F7F1E5]/50">Body Area</dt>
                <dd className="text-[#F7F1E5]">
                  {FRIENDLY_LAYER_LABELS[selectedEntry.layerId] ?? selectedEntry.layer.label}
                </dd>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <dt className="text-[#F7F1E5]/50">Moves With</dt>
                <dd className="text-[#F7F1E5]">
                  {getFriendlyNodeName(selectedEntry.layer.attachedNode)}
                </dd>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <dt className="text-[#F7F1E5]/50">Back View</dt>
                <dd className="text-[#F7F1E5]">
                  {selectedEntry.layer.backZ === null ? 'Hidden' : 'Shown'}
                </dd>
              </div>
              {selectedEntry.defaultPattern && (
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <dt className="text-[#F7F1E5]/50">Default Material</dt>
                  <dd className="text-[#F7F1E5]">{getPatternLabel(selectedEntry.defaultPattern)}</dd>
                </div>
              )}
              <div className="py-2 space-y-1">
                <dt className="text-[#F7F1E5]/50">How It Looks</dt>
                <dd className="text-[11.5px] leading-relaxed text-[#F7F1E5]/80">
                  {selectedEntry.facingBehavior}
                </dd>
              </div>
              <div className="py-2 space-y-1">
                <dt className="text-[#F7F1E5]/50">How It Moves</dt>
                <dd className="text-[11.5px] leading-relaxed text-[#F7F1E5]/80">
                  {selectedEntry.layer.physicsHook}
                </dd>
              </div>
            </dl>
          </div>

          {/* Characters Wearing This Item */}
          <div className="pt-3 border-t border-white/[0.07] space-y-2">
            <h3 className="text-[11px] font-semibold text-[#F7F1E5]/75">
              Worn By ({presetsUsingPiece.length})
            </h3>
            {presetsUsingPiece.length === 0 ? (
              <p className="text-xs text-[#F7F1E5]/45">
                Not worn by any starter or saved character yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {presetsUsingPiece.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onApplyPreset(preset);
                      onToast(`Loaded ${preset.label}`);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0E1617] hover:bg-[#1D2E30] border border-white/[0.08] text-[11.5px] text-[#F7F1E5]/85 transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-[#E3B261] shrink-0" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
});
