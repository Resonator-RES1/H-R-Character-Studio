import {
  buildCapsuleSvgPath,
  clamp,
  computeCapsuleMetrics,
  type CapsuleGeometryMetrics,
} from './capsuleEngine';
import { DIRECTION_META } from './constants';
import type {
  ActiveViewFilter,
  CapsuleEvaluatedFrame,
  CapsuleLayerId,
  CapsuleNodeId,
  CapsuleRigPreset,
  Direction4,
  MannequinFinishId,
  PropStyleId,
  SolvedCapsuleDepthResult,
  VectorPatternId,
} from './types';

export interface StageViewSlot {
  dir: Direction4;
  cx: number;
  floorY: number;
  scale: number;
  mirror: 1 | -1;
  frame: CapsuleEvaluatedFrame;
}

export interface StickerScratchBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dilatedCanvas: HTMLCanvasElement;
  dilatedCtx: CanvasRenderingContext2D;
  sizePx: number;
  pxScale: number;
}

interface PatternBank {
  woolGrain: CanvasPattern | null;
  ribbedKnit: CanvasPattern | null;
  stripedCotton: CanvasPattern | null;
  wovenCanvas: CanvasPattern | null;
}

let cachedPatterns: PatternBank | null = null;

/** Deterministic seeded PRNG so felted wool grain is 100% reproducible without Math.random() */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getPatternBank(targetCtx: CanvasRenderingContext2D): PatternBank {
  if (cachedPatterns) return cachedPatterns;

  // 1. Soft Felted Wool micro-fiber grain (96x96 seamless tile — fine & tactile, never blotchy)
  const woolCanvas = document.createElement('canvas');
  woolCanvas.width = 96;
  woolCanvas.height = 96;
  const wCtx = woolCanvas.getContext('2d');
  if (wCtx) {
    const rand = mulberry32(41907);
    // Fine subtle wool nap stipple
    for (let i = 0; i < 240; i++) {
      const x = rand() * 96;
      const y = rand() * 96;
      const r = 0.8 + rand() * 1.6;
      const light = rand() > 0.5;
      wCtx.fillStyle = light ? 'rgba(255, 250, 242, 0.048)' : 'rgba(64, 42, 28, 0.038)';
      wCtx.beginPath();
      wCtx.arc(x, y, r, 0, Math.PI * 2);
      wCtx.fill();
    }
    // Delicate short curved wool micro-fibers
    wCtx.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = rand() * 96;
      const y = rand() * 96;
      const len = 1.8 + rand() * 3.0;
      const ang = rand() * Math.PI * 2;
      wCtx.strokeStyle = rand() > 0.45 ? 'rgba(84, 56, 38, 0.06)' : 'rgba(255, 252, 245, 0.085)';
      wCtx.lineWidth = 0.65;
      wCtx.beginPath();
      wCtx.moveTo(x, y);
      wCtx.quadraticCurveTo(
        x + Math.cos(ang + 0.35) * len * 0.5,
        y + Math.sin(ang + 0.35) * len * 0.5,
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      wCtx.stroke();
    }
  }

  // 2. Ribbed Knit vertical stitches
  const knitCanvas = document.createElement('canvas');
  knitCanvas.width = 12;
  knitCanvas.height = 12;
  const kCtx = knitCanvas.getContext('2d');
  if (kCtx) {
    kCtx.strokeStyle = 'rgba(59, 40, 30, 0.12)';
    kCtx.lineWidth = 1.1;
    kCtx.beginPath();
    kCtx.moveTo(3, 0);
    kCtx.lineTo(3, 12);
    kCtx.moveTo(9, 0);
    kCtx.lineTo(9, 12);
    kCtx.stroke();
    kCtx.strokeStyle = 'rgba(255, 250, 240, 0.14)';
    kCtx.lineWidth = 0.9;
    kCtx.beginPath();
    kCtx.moveTo(6, 0);
    kCtx.lineTo(6, 12);
    kCtx.stroke();
  }

  // 3. Striped Cotton horizontal café weave
  const stripeCanvas = document.createElement('canvas');
  stripeCanvas.width = 16;
  stripeCanvas.height = 10;
  const sCtx = stripeCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = 'rgba(59, 40, 30, 0.09)';
    sCtx.fillRect(0, 0, 16, 2.2);
    sCtx.fillStyle = 'rgba(255, 250, 242, 0.13)';
    sCtx.fillRect(0, 5, 16, 1.5);
  }

  // 4. Woven Canvas apron texture
  const canvasTex = document.createElement('canvas');
  canvasTex.width = 12;
  canvasTex.height = 12;
  const cCtx = canvasTex.getContext('2d');
  if (cCtx) {
    cCtx.strokeStyle = 'rgba(59, 40, 30, 0.09)';
    cCtx.lineWidth = 0.85;
    cCtx.beginPath();
    cCtx.moveTo(0, 4);
    cCtx.lineTo(12, 4);
    cCtx.moveTo(4, 0);
    cCtx.lineTo(4, 12);
    cCtx.stroke();
    cCtx.fillStyle = 'rgba(255, 250, 240, 0.08)';
    cCtx.fillRect(7, 7, 2.5, 2.5);
  }

  cachedPatterns = {
    woolGrain: targetCtx.createPattern(woolCanvas, 'repeat'),
    ribbedKnit: targetCtx.createPattern(knitCanvas, 'repeat'),
    stripedCotton: targetCtx.createPattern(stripeCanvas, 'repeat'),
    wovenCanvas: targetCtx.createPattern(canvasTex, 'repeat'),
  };
  return cachedPatterns;
}

export function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = clamp(((num >> 16) & 255) + delta, 0, 255);
  const g = clamp(((num >> 8) & 255) + delta, 0, 255);
  const b = clamp((num & 255) + delta, 0, 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function resolveColor(hex: string, finish: MannequinFinishId, greyFallback: string): string {
  return finish === 'GREYSCALE_STUDY' ? greyFallback : hex;
}

function applyPatternOverlay(
  ctx: CanvasRenderingContext2D,
  patternId: VectorPatternId,
  finish: MannequinFinishId,
  patterns: PatternBank
): void {
  if (finish === 'GREYSCALE_STUDY' || patternId === 'flat_matte') return;
  const pat =
    patternId === 'ribbed_knit'
      ? patterns.ribbedKnit
      : patternId === 'striped_cotton'
        ? patterns.stripedCotton
        : patternId === 'woven_canvas'
          ? patterns.wovenCanvas
          : patterns.woolGrain;
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fill();
  }
  if (patternId !== 'felted_wool' && patterns.woolGrain) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = patterns.woolGrain;
    ctx.fill();
    ctx.restore();
  }
}

export function ensureStickerBuffer(
  existing: StickerScratchBuffer | null,
  pxScale: number
): StickerScratchBuffer {
  const quantized = pxScale <= 1.25 ? 1.25 : pxScale <= 1.85 ? 1.85 : 2.4;
  const sizePx = Math.round(280 * quantized);
  if (existing && existing.sizePx === sizePx) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d')!;

  const dilatedCanvas = document.createElement('canvas');
  dilatedCanvas.width = sizePx;
  dilatedCanvas.height = sizePx;
  const dilatedCtx = dilatedCanvas.getContext('2d')!;

  return { canvas, ctx, dilatedCanvas, dilatedCtx, sizePx, pxScale: quantized };
}

/** Static blueprint studio backdrop + isometric ground ellipses (cached between frames) */
export function createStageStaticBackdrop(params: {
  cw: number;
  ch: number;
  dpr: number;
  isGrid2x2: boolean;
  isSitting: boolean;
  activeView: ActiveViewFilter;
  views: StageViewSlot[];
  floorY: number;
  crownY: number;
  seatY: number;
  capsuleHeightLabel: string;
}): HTMLCanvasElement {
  const { cw, ch, dpr, isGrid2x2, isSitting, activeView, views, floorY, crownY, seatY, capsuleHeightLabel } =
    params;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Studio drafting table background
  const bg = ctx.createRadialGradient(cw * 0.5, ch * 0.44, 40, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72);
  bg.addColorStop(0, '#142224');
  bg.addColorStop(1, '#0D1516');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  // Subtle blueprint grid
  ctx.strokeStyle = 'rgba(82, 179, 166, 0.045)';
  ctx.lineWidth = 1;
  const minor = 24;
  ctx.beginPath();
  for (let x = 0; x <= cw; x += minor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, ch);
  }
  for (let y = 0; y <= ch; y += minor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(cw, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 179, 166, 0.085)';
  ctx.beginPath();
  for (let x = 0; x <= cw; x += minor * 4) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, ch);
  }
  for (let y = 0; y <= ch; y += minor * 4) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(cw, y + 0.5);
  }
  ctx.stroke();

  // Horizontal datum guide lines (Floor Y=0, Crown Height, optional Chair Cushion datum)
  if (!isGrid2x2) {
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1;

    ctx.strokeStyle = 'rgba(82, 179, 166, 0.24)';
    ctx.beginPath();
    ctx.moveTo(20, floorY + 0.5);
    ctx.lineTo(cw - 20, floorY + 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(82, 179, 166, 0.16)';
    ctx.beginPath();
    ctx.moveTo(20, crownY + 0.5);
    ctx.lineTo(cw - 20, crownY + 0.5);
    ctx.stroke();

    if (isSitting) {
      ctx.strokeStyle = 'rgba(227, 178, 97, 0.34)';
      ctx.beginPath();
      ctx.moveTo(20, seatY + 0.5);
      ctx.lineTo(cw - 20, seatY + 0.5);
      ctx.stroke();
    }
    ctx.restore();

    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(138, 224, 212, 0.55)';
    ctx.fillText(`Crown Datum · ${capsuleHeightLabel}`, 24, Math.max(18, crownY - 7));
    ctx.fillStyle = 'rgba(247, 241, 229, 0.45)';
    ctx.fillText('Floor Datum (Root Y = 0.0)', 24, floorY + 14);
    if (isSitting) {
      ctx.fillStyle = 'rgba(227, 178, 97, 0.72)';
      ctx.fillText('Seat Cushion Datum', cw - 146, seatY - 6);
    }
  }

  // Per-direction isometric ground compass rings & captions
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    const meta = DIRECTION_META[v.dir];
    const rx = 56 * v.scale;
    const ry = 19 * v.scale;

    ctx.save();
    ctx.translate(v.cx, v.floorY);

    // Subtle chair stool block behind puppet when in Sit & Sip
    if (isSitting) {
      const sw = 44 * v.scale;
      const sh = 14 * v.scale;
      ctx.fillStyle = 'rgba(182, 131, 86, 0.18)';
      ctx.strokeStyle = 'rgba(227, 178, 97, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-sw * 0.5, -sh - 3 * v.scale, sw, sh, 4 * v.scale);
      ctx.fill();
      ctx.stroke();
    }

    // Isometric ground ring
    ctx.strokeStyle =
      activeView === v.dir ? 'rgba(212, 96, 58, 0.65)' : 'rgba(82, 179, 166, 0.25)';
    ctx.lineWidth = activeView === v.dir ? 1.5 : 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 30-degree isometric axes
    ctx.strokeStyle = 'rgba(82, 179, 166, 0.14)';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.86, -ry * 0.5);
    ctx.lineTo(rx * 0.86, ry * 0.5);
    ctx.moveTo(-rx * 0.86, ry * 0.5);
    ctx.lineTo(rx * 0.86, -ry * 0.5);
    ctx.stroke();

    // Small ground facing tick arrow
    const hx = meta.headingVec.x * rx * 1.05;
    const hy = meta.headingVec.y * ry * 1.15;
    ctx.strokeStyle = meta.accentHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx * 0.72, hy * 0.72);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Direction label below ellipse
    ctx.textAlign = 'center';
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#F7F1E5';
    ctx.fillText(meta.code, 0, ry + 18);

    ctx.font = '500 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = meta.accentHex;
    ctx.fillText(meta.subtitle, 0, ry + 33);

    ctx.restore();
  }

  return canvas;
}

/** Traces the seamless Style 4 teardrop capsule silhouette on a 2D context (centered on Body COM) */
function traceCapsulePath(ctx: CanvasRenderingContext2D, m: CapsuleGeometryMetrics): void {
  const path2d = new Path2D(buildCapsuleSvgPath(m));
  // Fallback trace via bezierCurveTo so clip() & stroke() work consistently everywhere
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = m.bodyHeight;
  const cheekY = topY + h * 0.36;
  const midY = topY + h * 0.64;
  const rTop = m.topHalfW;
  const rCheek = m.cheekHalfW;
  const rBase = m.baseHalfW;
  void path2d;

  ctx.beginPath();
  ctx.moveTo(0, topY);
  ctx.bezierCurveTo(rTop * 0.68, topY, rCheek * 0.96, topY + h * 0.13, rCheek, cheekY);
  ctx.bezierCurveTo(
    rCheek * 1.03,
    topY + h * 0.5,
    rBase * 1.04,
    midY + h * 0.14,
    rBase * 0.92,
    botY - h * 0.12
  );
  ctx.bezierCurveTo(rBase * 0.78, botY + 1.5, rBase * 0.36, botY + 3.2, 0, botY + 3.2);
  ctx.bezierCurveTo(-rBase * 0.36, botY + 3.2, -rBase * 0.78, botY + 1.5, -rBase * 0.92, botY - h * 0.12);
  ctx.bezierCurveTo(
    -rBase * 1.04,
    midY + h * 0.14,
    -rCheek * 1.03,
    topY + h * 0.5,
    -rCheek,
    cheekY
  );
  ctx.bezierCurveTo(-rCheek * 0.96, topY + h * 0.13, -rTop * 0.68, topY, 0, topY);
  ctx.closePath();
}

/**
 * Approximates the exact horizontal half-width of the seamless Style 4 teardrop capsule
 * at a given local Y (relative to Body COM = 0). Keeps collars, scarves, cuffs, and hats
 * hugging the baseline contour tightly across every proportion slider value.
 */
export function getCapsuleHalfWidthAtY(m: CapsuleGeometryMetrics, y: number): number {
  const topY = m.crownLocalY;
  const botY = m.bottomLocalY;
  const h = Math.max(1, botY - topY);
  const t = clamp((y - topY) / h, 0, 1);

  if (t < 0.36) {
    // Rounded upper dome blending smoothly from 0 at apex to cheekHalfW
    const u = t / 0.36;
    const dome = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
    const blended = dome * 0.72 + Math.pow(u, 0.55) * 0.28;
    return m.cheekHalfW * blended;
  }
  if (t < 0.64) {
    const u = (t - 0.36) / 0.28;
    const s = u * u * (3 - 2 * u);
    return m.cheekHalfW + (m.midHalfW - m.cheekHalfW) * s;
  }
  if (t < 0.88) {
    const u = (t - 0.64) / 0.24;
    const s = u * u * (3 - 2 * u);
    return m.midHalfW + (m.baseHalfW * 0.99 - m.midHalfW) * s;
  }
  const u = (t - 0.88) / 0.12;
  return m.baseHalfW * 0.99 * Math.sqrt(Math.max(0, 1 - u * u * 0.92));
}

function drawNubArm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotation: number,
  length: number,
  fillHex: string,
  patternId: VectorPatternId,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId,
  patterns: PatternBank,
  isFar: boolean,
  woolHandHex?: string
): void {
  const topR = 8.4;
  const tipR = 7.2;
  const baseFill = isFar ? shadeHex(fillHex, -16) : fillHex;

  const traceArmShape = () => {
    ctx.beginPath();
    ctx.moveTo(-topR, 0);
    ctx.quadraticCurveTo(-topR * 1.08, length * 0.52, -tipR, length - tipR * 0.25);
    ctx.arc(0, length - tipR * 0.25, tipR, Math.PI, 0, true);
    ctx.quadraticCurveTo(topR * 1.08, length * 0.52, topR, 0);
    ctx.arc(0, 0, topR, 0, Math.PI, true);
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  traceArmShape();

  const grad = ctx.createLinearGradient(-topR, 0, topR, length);
  grad.addColorStop(0, shadeHex(baseFill, 14));
  grad.addColorStop(0.55, baseFill);
  grad.addColorStop(1, shadeHex(baseFill, -20));
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  applyPatternOverlay(ctx, patternId, finish, patterns);

  // Cozy knitted wrist cuff + peeking wool nub hand when wearing a torso garment
  if (woolHandHex) {
    const cuffY = length - tipR * 1.15;
    const handColor = isFar ? shadeHex(woolHandHex, -18) : woolHandHex;
    // Peeking felted wool hand tip
    ctx.fillStyle = handColor;
    ctx.beginPath();
    ctx.roundRect(-tipR - 2, cuffY + 2, (tipR + 2) * 2, tipR * 2.2, 4);
    ctx.fill();
    // Subtle ribbed cuff band overlapping the hand tip
    ctx.fillStyle = shadeHex(baseFill, -12);
    ctx.beginPath();
    ctx.moveTo(-tipR - 3, cuffY - 3.8);
    ctx.quadraticCurveTo(0, cuffY - 1.2, tipR + 3, cuffY - 3.8);
    ctx.lineTo(tipR + 3, cuffY + 2.6);
    ctx.quadraticCurveTo(0, cuffY + 5.2, -tipR - 3, cuffY + 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = Math.max(1.1, inkWidth * 0.62);
    ctx.beginPath();
    ctx.moveTo(-tipR - 2, cuffY - 3.6);
    ctx.quadraticCurveTo(0, cuffY - 1.0, tipR + 2, cuffY - 3.6);
    ctx.moveTo(-tipR - 2, cuffY + 2.6);
    ctx.quadraticCurveTo(0, cuffY + 5.2, tipR + 2, cuffY + 2.6);
    ctx.stroke();
    // Soft rib stitch ticks
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
    ctx.lineWidth = 0.9;
    for (const rx of [-3.5, 0, 3.5]) {
      ctx.beginPath();
      ctx.moveTo(rx, cuffY - 1.2);
      ctx.lineTo(rx, cuffY + 3.1);
      ctx.stroke();
    }
  }
  ctx.restore();

  traceArmShape();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawHeldProp(
  ctx: CanvasRenderingContext2D,
  propStyle: PropStyleId,
  x: number,
  y: number,
  rotation: number,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId
): void {
  if (propStyle === 'none') return;
  const isGrey = finish === 'GREYSCALE_STUDY';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (propStyle === 'latte_mug') {
    // Handle
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.8;
    ctx.beginPath();
    ctx.arc(9.5, -1, 5.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#D8DCE0' : '#F7EFE3';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Ceramic mug body
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#F6EEE2';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-9.5, -11, 19, 20, [3, 3, 6, 6]);
    ctx.fill();
    ctx.stroke();

    // Coffee crema rim
    ctx.fillStyle = isGrey ? '#7B838B' : '#7A4C31';
    ctx.beginPath();
    ctx.ellipse(0, -10.5, 8.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny foam heart dot
    ctx.fillStyle = isGrey ? '#E6E9EC' : '#F7EFE3';
    ctx.beginPath();
    ctx.ellipse(0, -10.5, 3, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (propStyle === 'cafe_tray') {
    // Wooden café tray
    ctx.fillStyle = isGrey ? '#9EA6AE' : '#A97149';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-24, -4, 48, 8.5, 4);
    ctx.fill();
    ctx.stroke();

    // Mini cup on tray
    ctx.fillStyle = isGrey ? '#DCE0E4' : '#F7F0E4';
    ctx.beginPath();
    ctx.roundRect(-15, -16, 12, 12.5, [2, 2, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#7C858D' : '#805032';
    ctx.beginPath();
    ctx.ellipse(-9, -15.5, 5, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy croissant / pastry mound
    ctx.fillStyle = isGrey ? '#B9C0C7' : '#D99B48';
    ctx.beginPath();
    ctx.ellipse(9, -8.5, 9.5, 5.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'notebook') {
    ctx.fillStyle = isGrey ? '#9DA5AD' : '#4E6B7E';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.roundRect(-10, -13, 20, 25, 3.5);
    ctx.fill();
    ctx.stroke();

    // Cream page edge
    ctx.fillStyle = isGrey ? '#E1E5E9' : '#F5ECE0';
    ctx.fillRect(6, -11, 2.8, 21);

    // Ribbon bookmark
    ctx.fillStyle = isGrey ? '#687179' : '#D4603A';
    ctx.beginPath();
    ctx.moveTo(-2, 11);
    ctx.lineTo(3, 11);
    ctx.lineTo(3, 18);
    ctx.lineTo(0.5, 15.5);
    ctx.lineTo(-2, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'pastry_bag') {
    // Kraft bakery paper bag
    ctx.fillStyle = isGrey ? '#C1C7CD' : '#D5A978';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.moveTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(11, 13);
    ctx.quadraticCurveTo(0, 15.5, -11, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Folded top cuff
    ctx.fillStyle = isGrey ? '#AFB6BD' : '#C39463';
    ctx.beginPath();
    ctx.roundRect(-9.5, -15, 19, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Bakery seal sticker
    ctx.fillStyle = isGrey ? '#7B838B' : '#C85A38';
    ctx.beginPath();
    ctx.arc(0, -10, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (propStyle === 'takeaway_cup') {
    // Tapered paper cup
    ctx.fillStyle = isGrey ? '#D8DCE0' : '#F5EDE0';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.moveTo(-8.5, -10);
    ctx.lineTo(8.5, -10);
    ctx.lineTo(6.2, 12);
    ctx.lineTo(-6.2, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kraft heat sleeve
    ctx.fillStyle = isGrey ? '#A5ADB5' : '#C38D5C';
    ctx.beginPath();
    ctx.moveTo(-7.8, -3);
    ctx.lineTo(7.8, -3);
    ctx.lineTo(6.9, 6);
    ctx.lineTo(-6.9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lid
    ctx.fillStyle = isGrey ? '#EAEEF1' : '#FAF4EA';
    ctx.beginPath();
    ctx.roundRect(-10, -14.5, 20, 5, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCapsulePuppetCore(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  preset: CapsuleRigPreset,
  patterns: PatternBank,
  hiddenLayers: Set<CapsuleLayerId>,
  soloLayers: Set<CapsuleLayerId>,
  layerOpacity: Record<CapsuleLayerId, number>
): void {
  const { wardrobe, proportions, finish, physics } = preset;
  const m = computeCapsuleMetrics(proportions);
  const isFront = frame.orientation === 'FRONT_34';
  const inkHex = resolveColor(wardrobe.inkHex, finish, '#2A3136');
  const inkW = wardrobe.inkWidth;

  const woolHex = resolveColor(wardrobe.woolBaseHex, finish, '#D6DADE');
  const feetHex = resolveColor(wardrobe.feetTintHex, finish, '#BFC5CB');
  const garmentHex = resolveColor(wardrobe.garmentHex, finish, '#B3BAC1');
  const apronHex = resolveColor(wardrobe.apronHex, finish, '#89929B');
  const scarfHex = resolveColor(wardrobe.scarfOrBagHex, finish, '#7A838C');
  const hairHex = resolveColor(wardrobe.hairHex, finish, '#69727B');
  const hatHex = resolveColor(wardrobe.hatHex, finish, '#9DA6AF');
  const eyeHex = resolveColor(wardrobe.eyewearHex, finish, '#2A3136');

  const isLayerVisible = (id: CapsuleLayerId): boolean => {
    if (soloLayers.size > 0) return soloLayers.has(id);
    return !hiddenLayers.has(id);
  };

  const withLayerOpacity = (id: CapsuleLayerId, fn: () => void) => {
    if (!isLayerVisible(id)) return;
    const op = layerOpacity[id] ?? 1;
    if (op <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= op;
    fn();
    ctx.restore();
  };

  const armBaseFill =
    wardrobe.garmentStyle !== 'none' ? garmentHex : woolHex;
  const armPattern =
    wardrobe.garmentStyle !== 'none' ? wardrobe.garmentPattern : 'felted_wool';

  const drawSingleLayer = (layerId: CapsuleLayerId) => {
    switch (layerId) {
      case 'L01': {
        withLayerOpacity('L01', () => {
          const s = frame.shadowScale;
          ctx.save();
          ctx.translate(0, 2);
          ctx.fillStyle = 'rgba(12, 18, 20, 0.34)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 36 * proportions.capsuleWidth * s, 10.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        break;
      }

      case 'L02': {
        withLayerOpacity('L02', () => {
          const drawFoot = (
            node: { x: number; y: number; rotation: number; scaleX: number; scaleY: number },
            bobY: number,
            isFar: boolean
          ) => {
            // Subtle floor-plane shadow directly under a lifted foot so stride lift reads unmistakably
            if (bobY > 0.6) {
              const liftNorm = clamp(bobY / 12, 0, 1);
              ctx.save();
              ctx.translate(node.x, (isFar ? -5.5 : 0.5) + 3.2);
              ctx.fillStyle = `rgba(12, 18, 20, ${(0.24 * (1 - liftNorm * 0.45)).toFixed(3)})`;
              ctx.beginPath();
              ctx.ellipse(
                1.5,
                0,
                (10.5 * (1 - liftNorm * 0.25)) * node.scaleX,
                (3.4 * (1 - liftNorm * 0.25)) * node.scaleY,
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
              ctx.restore();
            }

            ctx.save();
            ctx.translate(node.x, node.y);
            ctx.rotate(node.rotation);
            ctx.scale(node.scaleX, node.scaleY);
            const fill = isFar ? shadeHex(feetHex, -20) : feetHex;
            const grad = ctx.createRadialGradient(2.5, -6, 2, 1, -2, 15);
            grad.addColorStop(0, shadeHex(fill, 14));
            grad.addColorStop(1, shadeHex(fill, -16));
            ctx.fillStyle = grad;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            // Directional 3/4 rounded stub foot pointing forward (+X toward the heading arrow!)
            const toePull = isFront ? 13.0 : 12.2;
            const heelPull = isFront ? -9.0 : -9.8;
            ctx.beginPath();
            ctx.moveTo(heelPull, -1.2);
            ctx.bezierCurveTo(heelPull - 0.8, -11.8, toePull - 3.0, -11.8, toePull - 0.8, -3.0);
            ctx.quadraticCurveTo(toePull + 1.4, 2.2, toePull - 3.2, 4.2);
            ctx.lineTo(heelPull + 2.4, 4.2);
            ctx.quadraticCurveTo(heelPull - 0.5, 4.0, heelPull, -1.2);
            ctx.closePath();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
            ctx.restore();
            ctx.stroke();
            ctx.restore();
          };
          drawFoot(frame.nodes.farFoot, frame.farFootBobY, true);
          drawFoot(frame.nodes.nearFoot, frame.nearFootBobY, false);
        });
        break;
      }

      case 'L03': {
        if (wardrobe.hairBackStyle === 'none') break;
        withLayerOpacity('L03', () => {
          const l = frame.layers.L03;
          ctx.save();
          ctx.translate(frame.nodes.bodyCom.x, frame.nodes.bodyCom.y);
          ctx.rotate(frame.waddleRollRad + frame.hairLagRad * 0.55);
          ctx.scale(frame.squashX, frame.squashY);

          const hasHat = wardrobe.hatStyle !== 'none';
          const grad = ctx.createRadialGradient(
            isFront ? 8 : -8,
            m.crownLocalY + 26,
            6,
            0,
            m.crownLocalY + m.bodyHeight * 0.45,
            m.baseHalfW * 1.5
          );
          grad.addColorStop(0, shadeHex(hairHex, 20));
          grad.addColorStop(0.58, hairHex);
          grad.addColorStop(1, shadeHex(hairHex, -24));
          ctx.fillStyle = grad;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';

          const style = wardrobe.hairBackStyle;
          const topY = m.crownLocalY - (hasHat ? 0.5 : 3.5);
          const cheekW = m.cheekHalfW + (hasHat ? 2.0 : 3.8);
          const baseW = m.baseHalfW + (hasHat ? 1.5 : 3.0);

          const traceBackHair = () => {
            ctx.beginPath();
            if (style === 'soft_bob') {
              const hemY = m.faceLocalY + 29;
              ctx.moveTo(0, topY);
              ctx.bezierCurveTo(cheekW * 0.78, topY, cheekW * 1.03, topY + 22, cheekW * 1.02, hemY - 6);
              ctx.quadraticCurveTo(cheekW * 0.96, hemY + 10, cheekW * 0.58, hemY + 12);
              ctx.quadraticCurveTo(0, hemY + 16, -cheekW * 0.58, hemY + 12);
              ctx.quadraticCurveTo(-cheekW * 0.96, hemY + 10, -cheekW * 1.02, hemY - 6);
              ctx.bezierCurveTo(-cheekW * 1.03, topY + 22, -cheekW * 0.78, topY, 0, topY);
            } else if (style === 'long_curtain') {
              const hemY = m.bottomLocalY - 12;
              ctx.moveTo(0, topY);
              ctx.bezierCurveTo(cheekW * 0.80, topY, baseW * 1.03, topY + 34, baseW * 1.01, hemY - 6);
              ctx.quadraticCurveTo(baseW * 0.86, hemY + 9, baseW * 0.52, hemY + 5);
              ctx.quadraticCurveTo(baseW * 0.2, hemY + 11, 0, hemY + 7);
              ctx.quadraticCurveTo(-baseW * 0.2, hemY + 11, -baseW * 0.52, hemY + 5);
              ctx.quadraticCurveTo(-baseW * 0.86, hemY + 9, -baseW * 1.01, hemY - 6);
              ctx.bezierCurveTo(-baseW * 1.03, topY + 34, -cheekW * 0.80, topY, 0, topY);
            } else if (style === 'low_buns') {
              const hemY = m.faceLocalY + 22;
              ctx.moveTo(0, topY);
              ctx.bezierCurveTo(cheekW * 0.78, topY, cheekW * 0.98, topY + 20, cheekW * 0.96, hemY - 4);
              ctx.quadraticCurveTo(cheekW * 0.5, hemY + 11, 0, hemY + 10);
              ctx.quadraticCurveTo(-cheekW * 0.5, hemY + 11, -cheekW * 0.96, hemY - 4);
              ctx.bezierCurveTo(-cheekW * 0.98, topY + 20, -cheekW * 0.78, topY, 0, topY);
            } else {
              // fluffy_puff: softly sculpted cloud curls hugging the head silhouette
              const hemY = m.faceLocalY + 22;
              ctx.moveTo(0, topY);
              ctx.bezierCurveTo(cheekW * 0.74, topY, cheekW * 1.05, topY + 16, cheekW * 1.02, m.faceLocalY + 4);
              ctx.quadraticCurveTo(cheekW * 1.12, m.faceLocalY + 19, cheekW * 0.82, hemY + 8);
              ctx.quadraticCurveTo(cheekW * 0.36, hemY + 14, 0, hemY + 10);
              ctx.quadraticCurveTo(-cheekW * 0.36, hemY + 14, -cheekW * 0.82, hemY + 8);
              ctx.quadraticCurveTo(-cheekW * 1.12, m.faceLocalY + 19, -cheekW * 1.02, m.faceLocalY + 4);
              ctx.bezierCurveTo(-cheekW * 1.05, topY + 16, -cheekW * 0.74, topY, 0, topY);
            }
            ctx.closePath();
          };

          // Twin buns tucked snugly with 3/4 depth bias matching the facing arrow
          if (style === 'low_buns') {
            for (const side of [-1, 1]) {
              const isNearSide = isFront ? side === -1 : side === 1;
              const bx = side * (cheekW * (isNearSide ? 0.90 : 0.80)) + (isFront ? 2.5 : -2.5);
              const by = m.faceLocalY + (isNearSide ? 14 : 11);
              const br = isNearSide ? 12.6 : 11.0;
              ctx.save();
              ctx.beginPath();
              ctx.arc(bx, by, br, 0, Math.PI * 2);
              const bunGrad = ctx.createRadialGradient(bx - 2, by - 3, 2, bx, by, br + 1);
              bunGrad.addColorStop(0, shadeHex(hairHex, isNearSide ? 22 : 12));
              bunGrad.addColorStop(1, shadeHex(hairHex, isNearSide ? -20 : -28));
              ctx.fillStyle = bunGrad;
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
              // Cozy fabric hair tie hugging the bun base
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#8A929A' : shadeHex(wardrobe.apronHex, 8);
              ctx.lineWidth = 3.0;
              ctx.beginPath();
              ctx.arc(bx - side * 5.2, by - 1, 6.2, side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35, side > 0 ? Math.PI * 1.35 : Math.PI * 0.35);
              ctx.stroke();
              ctx.restore();
            }
          }

          traceBackHair();
          ctx.fill();
          ctx.save();
          ctx.clip();
          applyPatternOverlay(ctx, 'felted_wool', finish, patterns);

          // Cozy layered hair volume sheen & subtle sculpted strands converging toward back-center (-X in NE)
          if (!isFront) {
            const backApexX = -7.0;
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.22)';
            ctx.lineWidth = 3.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(backApexX * 0.45, topY + 26, cheekW * 0.56, -Math.PI * 0.72, -Math.PI * 0.26);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(59, 40, 30, 0.17)';
            ctx.lineWidth = 1.4;
            const endY = style === 'long_curtain' ? m.bottomLocalY - 12 : m.faceLocalY + 28;
            for (const f of [-0.52, -0.18, 0.18, 0.52]) {
              ctx.beginPath();
              ctx.moveTo(backApexX * 0.5 + f * cheekW * 0.42, topY + 12);
              ctx.quadraticCurveTo(backApexX * 0.35 + f * cheekW * 0.9, (topY + endY) * 0.52, backApexX * 0.25 + f * cheekW * 0.78, endY - 4);
              ctx.stroke();
            }
            // Soft cast shadow under hat curving UP across the back of the head (NE/NW)
            if (hasHat) {
              ctx.fillStyle = 'rgba(32, 18, 12, 0.24)';
              ctx.beginPath();
              ctx.ellipse(0, topY + 18, cheekW * 1.05, 8.0, -0.05, 0, Math.PI * 2);
              ctx.fill();
            }
            // Subtle bottom-edge AO shading
            ctx.fillStyle = 'rgba(34, 18, 12, 0.14)';
            ctx.fillRect(-baseW - 6, (style === 'long_curtain' ? m.bottomLocalY - 22 : m.faceLocalY + 16), (baseW + 6) * 2, 24);
          }
          ctx.restore();
          traceBackHair();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.stroke();

          void l;
          ctx.restore();
        });
        break;
      }

      case 'L04': {
        withLayerOpacity('L04', () => {
          const l = frame.layers.L04;
          drawNubArm(
            ctx,
            l.x,
            l.y,
            l.rotation,
            m.armLength,
            armBaseFill,
            armPattern,
            inkHex,
            inkW,
            finish,
            patterns,
            true,
            wardrobe.garmentStyle !== 'none' ? woolHex : undefined
          );
        });
        // Split off-hand prop (Z04b Front / Z03b Back) right after Far Nub Arm
        if (wardrobe.offHandPropStyle !== 'none') {
          withLayerOpacity('L12', () => {
            const fh = frame.nodes.farHand;
            drawHeldProp(
              ctx,
              wardrobe.offHandPropStyle,
              fh.x - physics.propSocketX * 0.7,
              fh.y + physics.propSocketY,
              fh.rotation,
              inkHex,
              inkW,
              finish
            );
          });
        }
        break;
      }

      case 'L05': {
        withLayerOpacity('L05', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          traceCapsulePath(ctx, m);

          // Warm volumetric felted wool shading
          const radGrad = ctx.createRadialGradient(
            isFront ? 12 : -10,
            m.crownLocalY + m.bodyHeight * 0.28,
            8,
            0,
            m.crownLocalY + m.bodyHeight * 0.56,
            m.bodyHeight * 0.78
          );
          radGrad.addColorStop(0, shadeHex(woolHex, 16));
          radGrad.addColorStop(0.62, woolHex);
          radGrad.addColorStop(1, shadeHex(woolHex, -26));
          ctx.fillStyle = radGrad;
          ctx.fill();

          ctx.save();
          ctx.clip();

          // Soft ambient wool shadow crescent at base & rear rim
          ctx.fillStyle = 'rgba(72, 48, 32, 0.11)';
          ctx.beginPath();
          ctx.ellipse(
            isFront ? -m.baseHalfW * 0.52 : m.baseHalfW * 0.45,
            m.bottomLocalY - 12,
            m.baseHalfW * 0.92,
            m.bodyHeight * 0.34,
            isFront ? 0.25 : -0.25,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // Warm felt rim light along top-right dome
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.35)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, m.crownLocalY + m.topHalfW * 0.95, m.topHalfW * 0.86, -Math.PI * 0.76, -Math.PI * 0.18);
          ctx.stroke();

          // Subtle hand-felted fiber grain overlay
          applyPatternOverlay(ctx, 'felted_wool', finish, patterns);

          ctx.restore();

          // Re-trace seamless teardrop contour so outer espresso ink outline never strokes inner rim arc
          traceCapsulePath(ctx, m);
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.restore();
        });
        break;
      }

      case 'L06': {
        if (wardrobe.garmentStyle === 'none') break;
        withLayerOpacity('L06', () => {
          const com = frame.nodes.bodyCom;
          const style = wardrobe.garmentStyle;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation);
          ctx.scale(com.scaleX, com.scaleY);

          // Direction-aware collar: dips downward in front (SE/SW) and curves upward across nape in rear (NE/NW)
          const collarY = m.chestLocalY - (style === 'turtleneck' ? 11 : 7) + (isFront ? 0 : -1.5);
          const collarDrop = isFront ? (style === 'cardigan' ? 11.5 : 9.0) : -3.5;
          const collarCenterX = isFront ? 9.0 : -7.5;
          const hemY = m.bottomLocalY + 5;
          const collarHalfW = getCapsuleHalfWidthAtY(m, collarY) + 1.5;

          // Clip strictly inside the seamless teardrop capsule contour
          ctx.save();
          traceCapsulePath(ctx, m);
          ctx.clip();

          // Soft ambient drop shadow cast upward onto wool under the collar
          ctx.strokeStyle = 'rgba(56, 36, 22, 0.14)';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(-collarHalfW - 4, collarY - 1);
          ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop - 1, collarHalfW + 4, collarY - 1);
          ctx.stroke();

          // 3D cylindrical wrap fill across the rounded bean belly
          const baseGrad = ctx.createLinearGradient(-m.baseHalfW, collarY, m.baseHalfW, hemY);
          baseGrad.addColorStop(0, shadeHex(garmentHex, -24));
          baseGrad.addColorStop(0.28, shadeHex(garmentHex, 6));
          baseGrad.addColorStop(isFront ? 0.62 : 0.44, shadeHex(garmentHex, 16));
          baseGrad.addColorStop(1, shadeHex(garmentHex, -26));

          ctx.fillStyle = baseGrad;
          ctx.beginPath();
          ctx.moveTo(-m.baseHalfW - 8, collarY);
          ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop, m.baseHalfW + 8, collarY);
          ctx.lineTo(m.baseHalfW + 8, hemY);
          ctx.lineTo(-m.baseHalfW - 8, hemY);
          ctx.closePath();
          ctx.fill();

          applyPatternOverlay(ctx, wardrobe.garmentPattern, finish, patterns);

          // Soft belly volumetric shade at the bottom curve
          ctx.fillStyle = 'rgba(42, 26, 18, 0.13)';
          ctx.beginPath();
          ctx.ellipse(
            isFront ? -m.baseHalfW * 0.36 : m.baseHalfW * 0.34,
            m.bottomLocalY - 6,
            m.baseHalfW * 0.92,
            24,
            isFront ? 0.16 : -0.16,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // Subtle cozy chest rim highlight
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.2)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(-collarHalfW * 0.65, collarY + 8);
          ctx.quadraticCurveTo(collarCenterX + 4, collarY + collarDrop + 8, collarHalfW * 0.72, collarY + 6);
          ctx.stroke();

          // Cardigan open V-placket with cozy drop shadows & wooden buttons
          if (style === 'cardigan' && isFront) {
            const cx = collarCenterX;
            // Soft cast shadow from lapels onto cream inner tee
            ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#E5E9ED' : '#F7F0E4';
            ctx.beginPath();
            ctx.moveTo(cx - 12.5, collarY - 1);
            ctx.quadraticCurveTo(cx, collarY + 5, cx + 12.5, collarY - 1);
            ctx.quadraticCurveTo(cx + 15.5, m.chestLocalY + 26, cx + 10.5, hemY);
            ctx.lineTo(cx - 10.5, hemY);
            ctx.quadraticCurveTo(cx - 15.5, m.chestLocalY + 26, cx - 12.5, collarY - 1);
            ctx.closePath();
            ctx.fill();

            // Inner shirt soft rounded neckline dipping slightly below chin
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.7;
            ctx.beginPath();
            ctx.moveTo(cx - 12, collarY + 2.5);
            ctx.quadraticCurveTo(cx, collarY + 12.5, cx + 12, collarY + 2.5);
            ctx.stroke();

            // Cardigan lapel shadows
            ctx.strokeStyle = 'rgba(54, 34, 22, 0.16)';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(cx - 12, collarY + 2);
            ctx.quadraticCurveTo(cx - 14.5, m.chestLocalY + 26, cx - 9.5, hemY - 2);
            ctx.moveTo(cx + 12, collarY + 2);
            ctx.quadraticCurveTo(cx + 14.5, m.chestLocalY + 26, cx + 9.5, hemY - 2);
            ctx.stroke();

            // Cozy knitted lapel edges & buttons
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.85;
            ctx.beginPath();
            ctx.moveTo(cx - 12.5, collarY - 1);
            ctx.quadraticCurveTo(cx - 15.5, m.chestLocalY + 26, cx - 10.5, hemY);
            ctx.moveTo(cx + 12.5, collarY - 1);
            ctx.quadraticCurveTo(cx + 15.5, m.chestLocalY + 26, cx + 10.5, hemY);
            ctx.stroke();
            ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707780' : '#7E5438';
            for (const by of [collarY + 18, collarY + 30]) {
              ctx.beginPath();
              ctx.arc(cx - 14.5, by, 2.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }

          // Hoodie plump kangaroo pocket, curved drawstrings, or cozy draped rear hood
          if (style === 'hoodie') {
            if (isFront) {
              const px = collarCenterX;
              const py = m.bottomLocalY - 21;
              // Soft pocket drop shadow
              ctx.fillStyle = 'rgba(42, 24, 16, 0.16)';
              ctx.beginPath();
              ctx.roundRect(px - 18.5, py + 2, 37, 15, [5, 5, 8, 8]);
              ctx.fill();
              // Curved pouch
              ctx.fillStyle = shadeHex(garmentHex, -10);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.78;
              ctx.beginPath();
              ctx.moveTo(px - 13, py);
              ctx.quadraticCurveTo(px, py + 2.5, px + 13, py);
              ctx.quadraticCurveTo(px + 20, py + 7, px + 17.5, py + 15);
              ctx.quadraticCurveTo(px, py + 18, px - 17.5, py + 15);
              ctx.quadraticCurveTo(px - 20, py + 7, px - 13, py);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Cozy curved drawstrings with rounded aglets
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#E8ECEF' : '#F6EEE1';
              ctx.lineWidth = 2.1;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(px - 5, collarY + 5);
              ctx.quadraticCurveTo(px - 7.5, collarY + 11, px - 5.5, collarY + 16);
              ctx.moveTo(px + 5, collarY + 5);
              ctx.quadraticCurveTo(px + 8, collarY + 11, px + 6.5, collarY + 15.5);
              ctx.stroke();
            } else {
              // Draped plush rear hood flowing seamlessly from the upward-curving rear neckline
              const hx = collarCenterX;
              const hoodTopY = collarY + collarDrop * 0.55;
              ctx.fillStyle = 'rgba(38, 22, 16, 0.2)';
              ctx.beginPath();
              ctx.moveTo(hx - 27, hoodTopY + 2);
              ctx.quadraticCurveTo(hx, collarY + 26, hx + 27, hoodTopY + 2);
              ctx.closePath();
              ctx.fill();
              const hoodGrad = ctx.createLinearGradient(hx, hoodTopY - 2, hx, collarY + 20);
              hoodGrad.addColorStop(0, shadeHex(garmentHex, 14));
              hoodGrad.addColorStop(1, shadeHex(garmentHex, -16));
              ctx.fillStyle = hoodGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.85;
              ctx.beginPath();
              ctx.moveTo(hx - 26, collarY + 1);
              ctx.bezierCurveTo(hx - 18, collarY + 22, hx + 18, collarY + 22, hx + 26, collarY + 1);
              ctx.quadraticCurveTo(hx, collarY + collarDrop - 2, hx - 26, collarY + 1);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Soft hood center seam
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.24)';
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(hx, collarY + collarDrop * 0.5);
              ctx.lineTo(hx * 0.9, collarY + 15.5);
              ctx.stroke();
            }
          }

          // Café shirt curved button placket + cute rounded turn-down collar petals (or rear yoke seam in NE/NW)
          if (style === 'cafe_shirt') {
            const cx = collarCenterX;
            if (isFront) {
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.65;
              ctx.beginPath();
              ctx.moveTo(cx, collarY + 6.5);
              ctx.quadraticCurveTo(cx + 2.5, m.chestLocalY + 26, cx - 1, hemY - 6);
              ctx.stroke();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#E4E8EC' : '#F8F2E7';
              for (const [bx, by] of [
                [cx + 1.1, collarY + 17],
                [cx + 1.4, collarY + 29],
              ]) {
                ctx.beginPath();
                ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
              // Cute rounded collar flaps foreshortened on far side
              ctx.fillStyle = shadeHex(garmentHex, 14);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.78;
              for (const side of [-1, 1]) {
                const reach = side > 0 ? 14 : 18;
                ctx.beginPath();
                ctx.moveTo(cx, collarY + 7.2);
                ctx.quadraticCurveTo(cx + side * reach * 0.65, collarY + 14.5, cx + side * reach, collarY + 4.0);
                ctx.quadraticCurveTo(cx + side * reach * 0.5, collarY + 1.2, cx, collarY + 7.2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
              }
            } else {
              // Rear shirt yoke & center box pleat seam facing camera-back
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.24)';
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(-m.midHalfW - 2, collarY + 9);
              ctx.quadraticCurveTo(cx, collarY + 6.5, m.midHalfW + 2, collarY + 9);
              ctx.moveTo(cx, collarY + 7.5);
              ctx.lineTo(cx * 0.85, hemY - 6);
              ctx.stroke();
            }
          }

          // Cozy curved ribbed bottom cuff hugging the rounded lower belly/back
          if (style === 'knit_sweater' || style === 'hoodie' || style === 'turtleneck' || style === 'cardigan') {
            const cuffTopY = m.bottomLocalY - 9;
            const cuffDrop = isFront ? 5.8 : -2.2;
            ctx.fillStyle = shadeHex(garmentHex, -12);
            ctx.beginPath();
            ctx.moveTo(-m.baseHalfW - 4, cuffTopY);
            ctx.quadraticCurveTo(collarCenterX, cuffTopY + cuffDrop, m.baseHalfW + 4, cuffTopY);
            ctx.lineTo(m.baseHalfW + 4, hemY + 4);
            ctx.lineTo(-m.baseHalfW - 4, hemY + 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.28)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-m.baseHalfW - 2, cuffTopY);
            ctx.quadraticCurveTo(collarCenterX, cuffTopY + cuffDrop, m.baseHalfW + 2, cuffTopY);
            ctx.stroke();
            // Subtle vertical knit rib ticks along hem
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.16)';
            for (let rx = -34; rx <= 34; rx += 7) {
              ctx.beginPath();
              ctx.moveTo(rx, cuffTopY + 2.5);
              ctx.lineTo(rx, m.bottomLocalY + 2.5);
              ctx.stroke();
            }
          }

          // Chunky curved crew-neck rib collar on Knit Sweater
          if (style === 'knit_sweater') {
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.88;
            ctx.fillStyle = shadeHex(garmentHex, 6);
            ctx.beginPath();
            ctx.moveTo(-collarHalfW - 3, collarY - 1);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop - 2, collarHalfW + 3, collarY - 1);
            ctx.lineTo(collarHalfW + 3, collarY + 5);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop + 5, -collarHalfW - 3, collarY + 5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (style !== 'turtleneck') {
            // Crisp curved neckline seam for cardigan/hoodie/shirt
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.9;
            ctx.beginPath();
            ctx.moveTo(-collarHalfW - 2, collarY);
            ctx.quadraticCurveTo(collarCenterX, collarY + collarDrop, collarHalfW + 2, collarY);
            ctx.stroke();
          }

          ctx.restore();

          // Re-stroke outer capsule border cleanly
          traceCapsulePath(ctx, m);
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.stroke();

          // Plush oversized ribbed roll collar for Turtleneck (extends +2.5px proud for snug knit volume!)
          if (style === 'turtleneck') {
            const rollW = collarHalfW + 2.8;
            const rollDrop = isFront ? 10 : -3.2;
            // Soft shadow under collar roll onto sweater
            ctx.strokeStyle = 'rgba(34, 22, 16, 0.24)';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(-rollW + 2, collarY + 5.5);
            ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop + 7, rollW - 2, collarY + 5.5);
            ctx.stroke();

            const rollGrad = ctx.createLinearGradient(-rollW, collarY - 8, rollW, collarY + 8);
            rollGrad.addColorStop(0, shadeHex(garmentHex, -16));
            rollGrad.addColorStop(0.55, shadeHex(garmentHex, 14));
            rollGrad.addColorStop(1, shadeHex(garmentHex, -18));
            const traceRoll = () => {
              ctx.beginPath();
              ctx.moveTo(-rollW, collarY - 5);
              ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop - 10, rollW, collarY - 5);
              ctx.quadraticCurveTo(rollW + 2.6, collarY + 1.5, rollW - 1, collarY + 6.5);
              ctx.quadraticCurveTo(collarCenterX, collarY + rollDrop + 5.5, -rollW + 1, collarY + 6.5);
              ctx.quadraticCurveTo(-rollW - 2.6, collarY + 1.5, -rollW, collarY - 5);
              ctx.closePath();
            };
            ctx.fillStyle = rollGrad;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            traceRoll();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            // Soft vertical knit pleats curving around the roll
            ctx.strokeStyle = 'rgba(32, 20, 14, 0.22)';
            ctx.lineWidth = 1.25;
            for (const f of [-0.65, -0.35, -0.05, 0.25, 0.55]) {
              const x = f * rollW;
              ctx.beginPath();
              ctx.moveTo(x, collarY - 6);
              ctx.quadraticCurveTo(x * 1.06, collarY + rollDrop * 0.4, x * 0.98, collarY + rollDrop + 4);
              ctx.stroke();
            }
            ctx.restore();
            traceRoll();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            ctx.stroke();
          }

          ctx.restore();
        });
        break;
      }

      case 'L07': {
        if (wardrobe.apronStyle === 'none' && wardrobe.scarfOrBagStyle === 'none') break;
        withLayerOpacity('L07', () => {
          const com = frame.nodes.bodyCom;
          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation + frame.apronLagRad * 0.22);
          ctx.scale(com.scaleX, com.scaleY);

          // 1. Apron Overlay (Snug curved canvas wrap + soft cast shadows + sculpted rear bow)
          if (wardrobe.apronStyle !== 'none') {
            const isBib = wardrobe.apronStyle === 'bib_apron';
            const waistY = m.chestLocalY + 12;
            const apronBottomY = m.bottomLocalY + 2;
            const cx = isFront ? 7.0 : -8.0;
            const shoulderExitY = m.chestLocalY - 13;
            const shoulderEdgeHW = getCapsuleHalfWidthAtY(m, shoulderExitY) + 5;

            ctx.save();
            traceCapsulePath(ctx, m);
            ctx.clip();

            if (isFront) {
              // Curved bib shoulder straps wrapping ALL the way over the outer shoulder silhouette edge
              if (isBib) {
                // Soft contact shadow under straps
                ctx.strokeStyle = 'rgba(42, 24, 16, 0.2)';
                ctx.lineWidth = 8.2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(cx - 17, waistY - 11);
                ctx.quadraticCurveTo(cx - 26, m.chestLocalY - 4, -shoulderEdgeHW, shoulderExitY);
                ctx.moveTo(cx + 17, waistY - 11);
                ctx.quadraticCurveTo(cx + 26, m.chestLocalY - 4, shoulderEdgeHW, shoulderExitY);
                ctx.stroke();

                ctx.strokeStyle = inkHex;
                ctx.lineWidth = 6.2;
                ctx.stroke();
                ctx.strokeStyle = shadeHex(apronHex, 10);
                ctx.lineWidth = 3.2;
                ctx.stroke();
              }

              // Soft cast shadow beneath apron edge onto torso
              ctx.fillStyle = 'rgba(38, 22, 16, 0.17)';
              ctx.beginPath();
              if (isBib) {
                ctx.moveTo(cx - 20.5, waistY - 12);
                ctx.quadraticCurveTo(cx, waistY - 8, cx + 20.5, waistY - 12);
                ctx.quadraticCurveTo(cx + 26, waistY - 1, m.baseHalfW + 4, waistY + 5);
                ctx.lineTo(m.baseHalfW + 6, apronBottomY + 3);
                ctx.lineTo(-m.baseHalfW - 6, apronBottomY + 3);
                ctx.lineTo(-m.baseHalfW - 4, waistY + 5);
                ctx.quadraticCurveTo(cx - 26, waistY - 1, cx - 20.5, waistY - 12);
              } else {
                ctx.roundRect(-m.baseHalfW - 4, waistY + 1, (m.baseHalfW + 4) * 2, apronBottomY - waistY + 2, 4);
              }
              ctx.closePath();
              ctx.fill();

              // Volumetric 3D apron body panel
              const grad = ctx.createRadialGradient(cx + 5, waistY + 14, 4, cx, waistY + 24, 44);
              grad.addColorStop(0, shadeHex(apronHex, 16));
              grad.addColorStop(0.65, apronHex);
              grad.addColorStop(1, shadeHex(apronHex, -24));
              ctx.fillStyle = grad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.92;

              const traceApron = () => {
                ctx.beginPath();
                if (isBib) {
                  // Front bib chest tapering smoothly out into a FULL wrap-around lower skirt hugging both hips
                  ctx.moveTo(cx - 19, waistY - 13);
                  ctx.quadraticCurveTo(cx, waistY - 8.5, cx + 19, waistY - 13);
                  ctx.quadraticCurveTo(cx + 25, waistY - 2, m.baseHalfW + 4, waistY + 4);
                  ctx.lineTo(m.baseHalfW + 6, apronBottomY + 2);
                  ctx.quadraticCurveTo(cx, apronBottomY + 6, -m.baseHalfW - 6, apronBottomY + 2);
                  ctx.lineTo(-m.baseHalfW - 4, waistY + 4);
                  ctx.quadraticCurveTo(cx - 25, waistY - 2, cx - 19, waistY - 13);
                } else {
                  ctx.moveTo(-m.baseHalfW - 2, waistY);
                  ctx.quadraticCurveTo(cx, waistY + 7.5, m.baseHalfW + 2, waistY);
                  ctx.lineTo(m.baseHalfW + 4, apronBottomY + 1);
                  ctx.quadraticCurveTo(cx, apronBottomY + 5, -m.baseHalfW - 4, apronBottomY + 1);
                }
                ctx.closePath();
              };

              traceApron();
              ctx.fill();
              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, wardrobe.apronPattern, finish, patterns);

              // Curved waist band accent on waist apron
              if (!isBib) {
                ctx.fillStyle = shadeHex(apronHex, -12);
                ctx.beginPath();
                ctx.moveTo(-m.baseHalfW - 2, waistY - 1);
                ctx.quadraticCurveTo(cx, waistY + 6.5, m.baseHalfW + 2, waistY - 1);
                ctx.lineTo(m.baseHalfW + 2, waistY + 7);
                ctx.quadraticCurveTo(cx, waistY + 14.5, -m.baseHalfW - 2, waistY + 7);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.72;
                ctx.stroke();
              }

              // Delicate dashed canvas stitching along bib edge
              if (isBib) {
                ctx.save();
                ctx.setLineDash([2.2, 2.2]);
                ctx.strokeStyle = 'rgba(255, 244, 226, 0.34)';
                ctx.lineWidth = 1.05;
                ctx.beginPath();
                ctx.moveTo(cx - 15.5, waistY - 9.5);
                ctx.quadraticCurveTo(cx, waistY - 6, cx + 15.5, waistY - 9.5);
                ctx.stroke();
                ctx.restore();
              }
              ctx.restore();

              traceApron();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.92;
              ctx.stroke();

              // Cozy front stitched pocket(s) with soft drop shadow
              if (isBib) {
                ctx.fillStyle = 'rgba(34, 18, 12, 0.2)';
                ctx.beginPath();
                ctx.roundRect(cx - 12.5, waistY + 10, 25, 16, [2, 2, 7, 7]);
                ctx.fill();
                ctx.fillStyle = shadeHex(apronHex, -8);
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.85;
                ctx.beginPath();
                ctx.roundRect(cx - 12.5, waistY + 8, 25, 15.5, [2, 2, 6.5, 6.5]);
                ctx.fill();
                ctx.stroke();
                // Double pocket top rim highlight
                ctx.strokeStyle = 'rgba(255, 244, 226, 0.3)';
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(cx - 10, waistY + 10.2);
                ctx.lineTo(cx + 10, waistY + 10.2);
                ctx.stroke();
              } else {
                // Split café waist pockets
                ctx.fillStyle = shadeHex(apronHex, -9);
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = inkW * 0.78;
                ctx.beginPath();
                ctx.roundRect(cx - 17, waistY + 11, 34, 14, [2, 2, 6, 6]);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx, waistY + 11);
                ctx.lineTo(cx, waistY + 25);
                ctx.stroke();
              }

              // Brass bib grommets
              if (isBib) {
                ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E5B869';
                for (const gx of [cx - 16.5, cx + 16.5]) {
                  ctx.beginPath();
                  ctx.arc(gx, waistY - 10.5, 2.0, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            } else {
              // BACK VIEW (NE / NW): Fully closed wrap-around lower apron skirt + continuous over-shoulder X-straps + curved belt + plump rear bow!
              // 1. Fully closed wrap-around lower apron skirt covering hips & entire back with a clean center-back overlap seam
              const skirtTopY = waistY + 2;
              const seamX = cx;

              const rearSkirtGrad = ctx.createLinearGradient(-m.baseHalfW, skirtTopY, m.baseHalfW, apronBottomY);
              rearSkirtGrad.addColorStop(0, shadeHex(apronHex, -20));
              rearSkirtGrad.addColorStop(0.35, shadeHex(apronHex, 4));
              rearSkirtGrad.addColorStop(0.75, shadeHex(apronHex, -12));
              rearSkirtGrad.addColorStop(1, shadeHex(apronHex, -26));

              // Continuous full wrap-around skirt from outer left hip edge to outer right hip edge
              ctx.fillStyle = rearSkirtGrad;
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 4, skirtTopY);
              ctx.quadraticCurveTo(cx, waistY - 4.5, m.baseHalfW + 4, skirtTopY);
              ctx.lineTo(m.baseHalfW + 6, apronBottomY + 4);
              ctx.lineTo(-m.baseHalfW - 6, apronBottomY + 4);
              ctx.closePath();
              ctx.fill();

              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, wardrobe.apronPattern, finish, patterns);
              // Subtle shadow & vertical center-back overlap fold beneath the tied bow
              ctx.strokeStyle = 'rgba(34, 20, 14, 0.24)';
              ctx.lineWidth = 4.2;
              ctx.beginPath();
              ctx.moveTo(seamX + 1.5, waistY + 4);
              ctx.quadraticCurveTo(seamX + 2.5, (waistY + apronBottomY) * 0.55, seamX + 1.0, apronBottomY + 4);
              ctx.stroke();

              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.68;
              ctx.beginPath();
              ctx.moveTo(seamX, waistY + 4);
              ctx.quadraticCurveTo(seamX + 1.0, (waistY + apronBottomY) * 0.55, seamX - 0.5, apronBottomY + 4);
              ctx.stroke();
              ctx.restore();

              // 2. Crossed bib straps continuing ALL the way over the exact same shoulder edges as front view!
              if (isBib) {
                ctx.strokeStyle = 'rgba(38, 22, 16, 0.2)';
                ctx.lineWidth = 8.4;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(-shoulderEdgeHW, shoulderExitY);
                ctx.quadraticCurveTo(cx * 0.72, m.chestLocalY + 2, 17, waistY + 4);
                ctx.moveTo(shoulderEdgeHW, shoulderExitY);
                ctx.quadraticCurveTo(cx * 0.72, m.chestLocalY + 2, -20, waistY + 4);
                ctx.stroke();
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = 6.5;
                ctx.stroke();
                ctx.strokeStyle = shadeHex(apronHex, 4);
                ctx.lineWidth = 3.4;
                ctx.stroke();
              }
              // Soft under-belt shadow curving UP across the back flanks (NE/NW)
              ctx.fillStyle = 'rgba(38, 22, 16, 0.2)';
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 2, waistY + 4);
              ctx.quadraticCurveTo(cx, waistY - 2, m.baseHalfW + 2, waistY + 4);
              ctx.lineTo(m.baseHalfW + 2, waistY + 11);
              ctx.quadraticCurveTo(cx, waistY + 5, -m.baseHalfW - 2, waistY + 11);
              ctx.closePath();
              ctx.fill();

              // Waist tie belt wrapping snugly across back (curved upward for true 3/4 rear perspective)
              ctx.fillStyle = apronHex;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.85;
              ctx.beginPath();
              ctx.moveTo(-m.baseHalfW - 2, waistY + 2);
              ctx.quadraticCurveTo(cx, waistY - 4.5, m.baseHalfW + 2, waistY + 2);
              ctx.lineTo(m.baseHalfW + 2, waistY + 9.5);
              ctx.quadraticCurveTo(cx, waistY + 3.0, -m.baseHalfW - 2, waistY + 9.5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Sculpted plump tied bow centered on the rear facing spine (cx)
              const bx = cx;
              const by = waistY + 3.5;
              ctx.fillStyle = 'rgba(34, 18, 12, 0.2)';
              ctx.beginPath();
              ctx.ellipse(bx, by + 3, 15, 7.5, 0, 0, Math.PI * 2);
              ctx.fill();

              // Ribbon tails swaying with apronLagRad
              ctx.save();
              ctx.translate(bx, by + 2.5);
              ctx.rotate(frame.apronLagRad * 0.9);
              ctx.fillStyle = shadeHex(apronHex, -8);
              ctx.beginPath();
              ctx.moveTo(-2, 0);
              ctx.quadraticCurveTo(-8, 7, -8.5, 13.5);
              ctx.lineTo(-3.5, 14.5);
              ctx.quadraticCurveTo(-1, 8, 0, 3);
              ctx.quadraticCurveTo(2, 8, 4.5, 14.5);
              ctx.lineTo(9.5, 12.5);
              ctx.quadraticCurveTo(8, 6, 2, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();

              // Plump bow loops with inner fold crease
              for (const side of [-1, 1]) {
                ctx.save();
                ctx.translate(bx + side * 7.5, by - 1);
                ctx.rotate(side * 0.26);
                const loopGrad = ctx.createRadialGradient(-side * 1, -2, 1, 0, 0, 8.5);
                loopGrad.addColorStop(0, shadeHex(apronHex, 18));
                loopGrad.addColorStop(1, shadeHex(apronHex, -12));
                ctx.fillStyle = loopGrad;
                ctx.beginPath();
                ctx.ellipse(0, 0, 7.8, 4.8, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = 'rgba(59, 40, 30, 0.28)';
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(-side * 5, 0.5);
                ctx.lineTo(side * 2, 0);
                ctx.stroke();
                ctx.restore();
              }
              // Center knot
              ctx.beginPath();
              ctx.roundRect(bx - 4, by - 4.2, 8, 8.4, 3.8);
              ctx.fillStyle = shadeHex(apronHex, -4);
              ctx.fill();
              ctx.stroke();
            }

            ctx.restore();

            // Re-stroke the seamless outer capsule ink line cleanly so clipped apron edges & straps wrap crisply around the silhouette
            traceCapsulePath(ctx, m);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.lineJoin = 'round';
            ctx.stroke();
          }

          // 2. Plush Wrap-Around Knit Scarf or Curved Crossbody Satchel (sub-slot inside L07)
          if (wardrobe.scarfOrBagStyle === 'knit_scarf') {
            const sy = m.chestLocalY - 3 + (isFront ? 0 : -1.5);
            const scarfHW = getCapsuleHalfWidthAtY(m, sy) + 3.2;
            const arcDrop = isFront ? 10.5 : -3.5;
            const tx = isFront ? 15.5 : -13.0;

            // Soft under-scarf cast shadow onto torso/sweater
            ctx.fillStyle = 'rgba(34, 20, 14, 0.22)';
            ctx.beginPath();
            ctx.moveTo(-scarfHW + 2, sy + 5);
            ctx.quadraticCurveTo(0, sy + arcDrop + 11, scarfHW - 2, sy + 5);
            ctx.lineTo(scarfHW - 2, sy + 11);
            ctx.quadraticCurveTo(0, sy + arcDrop + 16, -scarfHW + 2, sy + 11);
            ctx.closePath();
            ctx.fill();

            // Hanging fringed scarf tails & knot belong ONLY on the FRONT view (SE / SW), never dangling from the back!
            if (isFront) {
              // Two plush swaying curved scarf tails with fringe tassels (behind front collar wrap)
              ctx.save();
              ctx.translate(tx, sy + 7.5);
              ctx.rotate(frame.apronLagRad * 1.1);

              // Back shorter tail peeking sideways
              ctx.save();
              ctx.rotate(0.16);
              ctx.fillStyle = shadeHex(scarfHex, -18);
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.88;
              ctx.beginPath();
              ctx.moveTo(-5.5, 0);
              ctx.quadraticCurveTo(-6.5, 11, -5.8, 19);
              ctx.quadraticCurveTo(0, 21.5, 5.8, 19);
              ctx.quadraticCurveTo(6.5, 11, 5.5, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();

              // Front main tail with soft wool shading & fringe
              const tailGrad = ctx.createLinearGradient(-7, 0, 7, 24);
              tailGrad.addColorStop(0, shadeHex(scarfHex, 14));
              tailGrad.addColorStop(1, shadeHex(scarfHex, -14));
              ctx.fillStyle = tailGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.beginPath();
              ctx.moveTo(-7.2, 0);
              ctx.quadraticCurveTo(-8.5, 12, -7.8, 22);
              ctx.quadraticCurveTo(0, 24.8, 7.8, 22);
              ctx.quadraticCurveTo(8.5, 12, 7.2, 0);
              ctx.closePath();
              ctx.fill();
              ctx.save();
              ctx.clip();
              applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
              ctx.restore();
              ctx.stroke();

              // Cute tiny rounded scarf fringe tassels
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = 2.1;
              ctx.lineCap = 'round';
              for (const fx of [-5, -1.7, 1.7, 5]) {
                ctx.beginPath();
                ctx.moveTo(fx, 22.8);
                ctx.lineTo(fx, 26.8);
                ctx.stroke();
                ctx.strokeStyle = shadeHex(scarfHex, 16);
                ctx.lineWidth = 1.0;
                ctx.stroke();
                ctx.strokeStyle = inkHex;
                ctx.lineWidth = 2.1;
              }
              ctx.restore();
            }

            // Main plump wrap-around knit ring hugging exact capsule contour
            const scarfGrad = ctx.createLinearGradient(-scarfHW, sy - 6, scarfHW, sy + 12);
            scarfGrad.addColorStop(0, shadeHex(scarfHex, -20));
            scarfGrad.addColorStop(0.55, shadeHex(scarfHex, 16));
            scarfGrad.addColorStop(1, shadeHex(scarfHex, -18));
            const traceScarfRing = () => {
              ctx.beginPath();
              ctx.moveTo(-scarfHW, sy - 5.5);
              ctx.quadraticCurveTo(0, sy + arcDrop - 9, scarfHW, sy - 5.5);
              ctx.quadraticCurveTo(scarfHW + 3.2, sy + 2.5, scarfHW - 1, sy + 8.5);
              ctx.quadraticCurveTo(0, sy + arcDrop + 8.5, -scarfHW + 1, sy + 8.5);
              ctx.quadraticCurveTo(-scarfHW - 3.2, sy + 2.5, -scarfHW, sy - 5.5);
              ctx.closePath();
            };
            ctx.fillStyle = scarfGrad;
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            traceScarfRing();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            // Cozy scarf fold crease curving across center
            ctx.strokeStyle = 'rgba(42, 24, 16, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-scarfHW, sy + 1.5);
            ctx.quadraticCurveTo(0, sy + arcDrop + 0.5, scarfHW, sy + 1.5);
            ctx.stroke();
            ctx.restore();
            traceScarfRing();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 0.92;
            ctx.stroke();

            // Small cozy front knot tuck resting above the tail (FRONT_34 only)
            if (isFront) {
              ctx.fillStyle = shadeHex(scarfHex, 8);
              ctx.beginPath();
              ctx.ellipse(tx, sy + arcDrop * 0.72 + 2, 8.2, 6.2, -0.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          } else if (wardrobe.scarfOrBagStyle === 'crossbody_satchel') {
            // Continuous 3D curved strap wrapping snugly over the outer shoulder silhouette edge (SE ↔ NE continuous!)
            const startY = m.chestLocalY - 9;
            const endY = m.bottomLocalY - 12;
            const startHW = getCapsuleHalfWidthAtY(m, startY) + 3;
            const endHW = getCapsuleHalfWidthAtY(m, endY) * 0.64;
            const startX = isFront ? -startHW : startHW;
            const endX = isFront ? endHW : -endHW;
            const ctrlX = isFront ? 8.5 : -7.5;
            const ctrlY = (startY + endY) * 0.5 + (isFront ? 7 : -2);

            // Clip leather strap cleanly to the outer capsule edge so it wraps continuously over the shoulder
            ctx.save();
            traceCapsulePath(ctx, m);
            ctx.clip();

            // Soft contact shadow under leather strap
            ctx.strokeStyle = 'rgba(34, 20, 14, 0.22)';
            ctx.lineWidth = 9.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(startX, startY + 2);
            ctx.quadraticCurveTo(ctrlX, ctrlY + 2.5, endX, endY + 2);
            ctx.stroke();

            ctx.strokeStyle = inkHex;
            ctx.lineWidth = 7.0;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
            ctx.stroke();
            ctx.strokeStyle = scarfHex;
            ctx.lineWidth = 3.8;
            ctx.stroke();
            ctx.restore();

            traceCapsulePath(ctx, m);
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Satchel pouch: full flap + saddle stitch + brass clasp in FRONT_34;
            // plain smooth rear leather panel (no front flap or brass button!) tucked near outer hip in BACK_34
            const bagX = isFront ? endX : endX - 2.5;
            ctx.fillStyle = 'rgba(34, 20, 14, 0.24)';
            ctx.beginPath();
            ctx.ellipse(bagX + (isFront ? 1 : -1), endY + 9, isFront ? 13.5 : 12.0, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();

            if (isFront) {
              // Plump rounded leather saddlebag front
              const bagGrad = ctx.createLinearGradient(bagX - 11, endY - 10, bagX + 11, endY + 8);
              bagGrad.addColorStop(0, shadeHex(scarfHex, 14));
              bagGrad.addColorStop(1, shadeHex(scarfHex, -22));
              ctx.fillStyle = bagGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.beginPath();
              ctx.roundRect(bagX - 11.5, endY - 9, 23, 17, [4, 4, 7, 7]);
              ctx.fill();
              ctx.stroke();

              // Rounded curved front flap
              ctx.fillStyle = shadeHex(scarfHex, 12);
              ctx.beginPath();
              ctx.moveTo(bagX - 11.5, endY - 5);
              ctx.quadraticCurveTo(bagX - 11.5, endY - 10, bagX, endY - 10);
              ctx.quadraticCurveTo(bagX + 11.5, endY - 10, bagX + 11.5, endY - 5);
              ctx.lineTo(bagX + 11.5, endY - 1);
              ctx.quadraticCurveTo(bagX, endY + 3, bagX - 11.5, endY - 1);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Delicate cream saddle stitch accent
              ctx.save();
              ctx.setLineDash([1.8, 2]);
              ctx.strokeStyle = 'rgba(255, 240, 214, 0.42)';
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(bagX - 9, endY - 1.5);
              ctx.quadraticCurveTo(bagX, endY + 1.5, bagX + 9, endY - 1.5);
              ctx.stroke();
              ctx.restore();

              // Brass clasp button with tiny sheen
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E8BA67';
              ctx.beginPath();
              ctx.arc(bagX, endY - 0.5, 2.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = 1.1;
              ctx.stroke();
            } else {
              // Rear of saddlebag peeking cleanly around outer hip: flat plain back leather + subtle side welt & strap ring
              const backGrad = ctx.createLinearGradient(bagX - 10, endY - 9, bagX + 10, endY + 8);
              backGrad.addColorStop(0, shadeHex(scarfHex, -22));
              backGrad.addColorStop(0.55, shadeHex(scarfHex, -4));
              backGrad.addColorStop(1, shadeHex(scarfHex, -18));
              ctx.fillStyle = backGrad;
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW * 0.9;
              ctx.beginPath();
              ctx.roundRect(bagX - 10.5, endY - 8.5, 21, 16.5, [4, 4, 6.5, 6.5]);
              ctx.fill();
              ctx.stroke();

              // Subtle stitched rear slip-pocket seam (clearly distinct from the front flap & clasp!)
              ctx.strokeStyle = 'rgba(59, 40, 30, 0.34)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(bagX - 8.5, endY - 2.5);
              ctx.lineTo(bagX + 8.5, endY - 2.5);
              ctx.stroke();

              // Side brass D-ring anchor connecting rear strap to the pouch edge
              ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#C2C8CE' : '#D9AB5B';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(bagX + 7.5, endY - 7.8, 2.6, Math.PI, 0, false);
              ctx.stroke();
            }
          }

          ctx.restore();
        });
        break;
      }

      case 'L08': {
        if (!isFront) break;
        if (wardrobe.faceStyle === 'none' && wardrobe.eyewearStyle === 'none') break;
        withLayerOpacity('L08', () => {
          const l = frame.layers.L08;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rotation);
          ctx.scale(l.scaleX, l.scaleY);

          // Subtle 3/4 horizontal foreshortening on the forward (right) eye & cheek matching concept art 03 · SE
          const eyeSpread = 12.2;
          const leftEyeX = -eyeSpread * 0.94;
          const rightEyeX = eyeSpread * 0.92;

          if (wardrobe.faceStyle !== 'none') {
            // Rosy felted cheek blush
            ctx.fillStyle =
              finish === 'GREYSCALE_STUDY' ? 'rgba(130, 140, 148, 0.35)' : 'rgba(229, 138, 122, 0.56)';
            ctx.beginPath();
            ctx.ellipse(leftEyeX - 5, 6.5, 6.2, 3.8, 0, 0, Math.PI * 2);
            ctx.ellipse(rightEyeX + 4.5, 6.5, 6.2, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = inkHex;
            ctx.strokeStyle = inkHex;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (wardrobe.faceStyle === 'happy_beam') {
              ctx.lineWidth = 2.4;
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, 0.5, 4.2, Math.PI * 1.12, Math.PI * 1.88);
                ctx.stroke();
              }
              // Happy open smile
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#707880' : '#C8604A';
              ctx.beginPath();
              ctx.arc(1, 5.5, 4.4, 0, Math.PI);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (wardrobe.faceStyle === 'sleepy_rest') {
              ctx.lineWidth = 2.3;
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.5, 4.2, Math.PI * 0.15, Math.PI * 0.85);
                ctx.stroke();
              }
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.moveTo(-2.5, 6.5);
              ctx.quadraticCurveTo(1, 8.8, 4.5, 6.5);
              ctx.stroke();
            } else {
              // cozy_smile or calm_focus: glossy espresso dot eyes
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.ellipse(ex, -0.5, 3.2, 4.1, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(ex - 1, -2.1, 1.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = inkHex;
              }
              ctx.lineWidth = 2.1;
              ctx.beginPath();
              if (wardrobe.faceStyle === 'calm_focus') {
                ctx.moveTo(-2.5, 6.8);
                ctx.quadraticCurveTo(1, 8.4, 4.8, 6.4);
              } else {
                ctx.moveTo(-3.8, 5.6);
                ctx.quadraticCurveTo(1, 10.2, 5.8, 5.6);
              }
              ctx.stroke();
            }
          }

          // Eyewear sub-slot inside L08
          if (wardrobe.eyewearStyle !== 'none') {
            ctx.strokeStyle = eyeHex;
            ctx.lineWidth = 1.9;
            if (wardrobe.eyewearStyle === 'round_glasses' || wardrobe.eyewearStyle === 'tea_shades') {
              ctx.fillStyle =
                wardrobe.eyewearStyle === 'tea_shades'
                  ? 'rgba(130, 88, 54, 0.36)'
                  : 'rgba(255, 252, 245, 0.24)';
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.5, 8.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
              // Bridge
              ctx.beginPath();
              ctx.moveTo(leftEyeX + 8.2, -0.8);
              ctx.quadraticCurveTo(1, -3, rightEyeX - 8.2, -0.8);
              ctx.stroke();
            } else if (wardrobe.eyewearStyle === 'half_rim') {
              for (const ex of [leftEyeX, rightEyeX]) {
                ctx.beginPath();
                ctx.arc(ex, -0.2, 8.2, Math.PI * 1.05, Math.PI * 1.95);
                ctx.stroke();
              }
              ctx.beginPath();
              ctx.moveTo(leftEyeX + 7.5, -1.5);
              ctx.lineTo(rightEyeX - 7.5, -1.5);
              ctx.stroke();
            }
          }

          ctx.restore();
        });
        break;
      }

      case 'L09': {
        if (!isFront || wardrobe.hairFrontStyle === 'none') break;
        withLayerOpacity('L09', () => {
          const com = frame.nodes.bodyCom;
          const hasHat = wardrobe.hatStyle !== 'none';
          const parallaxX = frame.faceParallaxX * 0.45;
          const parallaxY = frame.faceParallaxY * 0.25;

          ctx.save();
          ctx.translate(com.x, com.y);
          ctx.rotate(com.rotation + frame.hairLagRad * 0.22);
          ctx.scale(com.scaleX, com.scaleY);

          const topY = m.crownLocalY - (hasHat ? 0.5 : 1.5);
          const edgeY = m.faceLocalY - 7 + parallaxY;
          const domeW = getCapsuleHalfWidthAtY(m, edgeY) + (hasHat ? 1.5 : 2.8);
          const partShiftX = 8.0 + parallaxX;

          // Trace top edge cleanly along the exact teardrop dome so ZERO bare-wool crescent gap ever peeks out!
          const traceBangs = () => {
            ctx.beginPath();
            if (wardrobe.hairFrontStyle === 'tuft_curl') {
              const cyOff = hasHat ? 5.5 : 0;
              const tx = 6.5 + parallaxX;
              ctx.moveTo(-10 + tx, topY + 22 + cyOff);
              ctx.quadraticCurveTo(-4 + tx, topY + 5 + cyOff, 8 + tx, topY + 9 + cyOff);
              ctx.quadraticCurveTo(17 + tx, topY + 13 + cyOff, 11 + tx, topY + 23 + cyOff);
              ctx.quadraticCurveTo(4 + tx, topY + 20 + cyOff, -1 + tx, topY + 26 + cyOff);
              ctx.quadraticCurveTo(-8 + tx, topY + 25 + cyOff, -10 + tx, topY + 22 + cyOff);
            } else {
              // Exact upper dome sweep from left temple across crown apex to right temple
              ctx.moveTo(-domeW, edgeY + 5);
              ctx.bezierCurveTo(-domeW * 1.01, topY + 14, -m.topHalfW * 0.72, topY, 0, topY);
              ctx.bezierCurveTo(m.topHalfW * 0.72, topY, domeW * 1.01, topY + 14, domeW, edgeY + 5);

              if (wardrobe.hairFrontStyle === 'swoop_bangs') {
                ctx.quadraticCurveTo(domeW * 0.62, edgeY - 2, partShiftX + 6, edgeY + 6.5);
                ctx.quadraticCurveTo(partShiftX - 4, edgeY - 4, -domeW * 0.36 + parallaxX, edgeY + 5.5);
                ctx.quadraticCurveTo(-domeW * 0.72, edgeY + 1, -domeW, edgeY + 5);
              } else if (wardrobe.hairFrontStyle === 'parted_fringe') {
                const partX = partShiftX;
                ctx.quadraticCurveTo(domeW * 0.68, edgeY + 4, partX + 2.5, edgeY - 7);
                ctx.quadraticCurveTo(partX - 1.5, edgeY - 7.5, partX - 2.5, edgeY - 6.5);
                ctx.quadraticCurveTo(-domeW * 0.38, edgeY + 6.5, -domeW, edgeY + 5);
              } else {
                // neat_bangs: plush softly rounded blunt fringe dipping toward facing brow
                ctx.quadraticCurveTo(domeW * 0.56, edgeY + 3, partShiftX, edgeY + 2.5);
                ctx.quadraticCurveTo(-domeW * 0.44, edgeY + 3, -domeW, edgeY + 5);
              }
            }
            ctx.closePath();
          };

          // Soft ambient drop shadow cast by bangs onto the forehead/face wool
          ctx.save();
          ctx.translate(0, 3.2);
          ctx.fillStyle = 'rgba(64, 38, 26, 0.14)';
          traceBangs();
          ctx.fill();
          ctx.restore();

          const grad = ctx.createLinearGradient(0, topY, 0, edgeY + 10);
          grad.addColorStop(0, shadeHex(hairHex, 18));
          grad.addColorStop(0.65, hairHex);
          grad.addColorStop(1, shadeHex(hairHex, -16));
          ctx.fillStyle = grad;
          traceBangs();
          ctx.fill();

          ctx.save();
          ctx.clip();
          applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
          // Warm hair crown sheen highlight
          if (wardrobe.hairFrontStyle !== 'tuft_curl') {
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.24)';
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, topY + 23, m.topHalfW * 0.65, -Math.PI * 0.72, -Math.PI * 0.26);
            ctx.stroke();
          }
          // Subtle inner shadow at bottom brim edge under hat
          if (hasHat) {
            ctx.fillStyle = 'rgba(30, 16, 10, 0.22)';
            ctx.fillRect(-domeW - 4, topY - 2, (domeW + 4) * 2, 18);
          }
          ctx.restore();

          traceBangs();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW * 0.92;
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.restore();
        });
        break;
      }

      case 'L10': {
        if (wardrobe.hatStyle === 'none') break;
        withLayerOpacity('L10', () => {
          const crown = frame.nodes.crownAnchor;
          ctx.save();
          ctx.translate(crown.x, crown.y + 8);
          ctx.rotate(crown.rotation);
          ctx.scale(crown.scaleX, crown.scaleY);

          // Fit hat snugly to exact head dome width at brow height
          // Direction-aware 3/4 rim: curves DOWN over brow in front (SE/SW), UP across nape in rear (NE/NW)!
          const browW = getCapsuleHalfWidthAtY(m, m.crownLocalY + 20) + 2.8;
          const w = browW * 1.01;
          const cuffDrop = isFront ? 11.5 : -3.5;
          const crownBiasX = isFront ? 5.5 : -4.5;

          const grad = ctx.createRadialGradient(isFront ? 10 : -9, -14, 4, 0, -4, w * 1.25);
          grad.addColorStop(0, shadeHex(hatHex, 20));
          grad.addColorStop(0.62, hatHex);
          grad.addColorStop(1, shadeHex(hatHex, -24));
          ctx.fillStyle = grad;
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
          ctx.lineJoin = 'round';

          // Soft ambient contact shadow cast onto forehead / hair right under every hat (except beret, tilted below)
          if (wardrobe.hatStyle !== 'cozy_beret') {
            ctx.fillStyle = 'rgba(36, 20, 14, 0.20)';
            ctx.beginPath();
            ctx.moveTo(-w * 0.94, 7);
            ctx.quadraticCurveTo(crownBiasX * 0.6, cuffDrop + 9.5, w * 0.94, 7);
            ctx.quadraticCurveTo(crownBiasX * 0.6, cuffDrop + 3.5, -w * 0.94, 7);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = grad;

          if (wardrobe.hatStyle === 'pom_beanie') {
            // Pom-pom shifts subtly back along crown axis (-X on SE facing right; +X slightly back on NE facing away-right)
            const px = isFront ? -4.5 : -2.0;
            const py = -27.5;
            ctx.save();
            ctx.translate(px, py);
            const pomGrad = ctx.createRadialGradient(3, -3, 2, 0, 0, 12.5);
            pomGrad.addColorStop(0, shadeHex(hatHex, 24));
            pomGrad.addColorStop(0.65, hatHex);
            pomGrad.addColorStop(1, shadeHex(hatHex, -18));
            ctx.fillStyle = pomGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
            ctx.restore();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();
            ctx.restore();

            // Snug knit dome hugging head contour
            const traceDome = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.95, 5);
              ctx.bezierCurveTo(-w * 0.92, -25, w * 0.92, -25, w * 0.95, 5);
              ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 2, -w * 0.95, 5);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceDome();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Soft curved knit ribs converging toward the off-center pom-pom!
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
            ctx.lineWidth = 1.45;
            for (const f of [-0.58, -0.22, 0.22, 0.58]) {
              ctx.beginPath();
              ctx.moveTo(px + f * w * 0.28, -19.5);
              ctx.quadraticCurveTo(crownBiasX * 0.55 + f * w * 0.98, -6, crownBiasX * 0.45 + f * w * 0.90, cuffDrop + 2);
              ctx.stroke();
            }
            // Cozy rim light on crown
            ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(crownBiasX * 0.3, -1, w * 0.65, -Math.PI * 0.72, -Math.PI * 0.22);
            ctx.stroke();
            ctx.restore();
            traceDome();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Thick snug curved folded ribbed cuff wrapping around brow (down in SE) / nape (up in NE)
            const cuffGrad = ctx.createLinearGradient(-w, 0, w, Math.max(6, cuffDrop + 6));
            cuffGrad.addColorStop(0, shadeHex(hatHex, -12));
            cuffGrad.addColorStop(isFront ? 0.62 : 0.38, shadeHex(hatHex, 14));
            cuffGrad.addColorStop(1, shadeHex(hatHex, -14));
            const cuffTopY = isFront ? 0.5 : 3.5;
            const cuffBotY = isFront ? 11.5 : 13.0;
            const traceCuff = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 1.03, cuffTopY);
              ctx.quadraticCurveTo(crownBiasX * 0.65, cuffDrop - 6.0, w * 1.03, cuffTopY);
              ctx.quadraticCurveTo(w * 1.07, (cuffTopY + cuffBotY) * 0.5, w * 0.96, cuffBotY);
              ctx.quadraticCurveTo(crownBiasX * 0.65, cuffDrop + 6.5, -w * 0.96, cuffBotY);
              ctx.quadraticCurveTo(-w * 1.07, (cuffTopY + cuffBotY) * 0.5, -w * 1.03, cuffTopY);
              ctx.closePath();
            };
            ctx.fillStyle = cuffGrad;
            traceCuff();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'ribbed_knit', finish, patterns);
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.18)';
            ctx.lineWidth = 1.25;
            for (const f of [-0.72, -0.42, -0.14, 0.14, 0.42, 0.72]) {
              const rx = f * w + crownBiasX * 0.35;
              ctx.beginPath();
              ctx.moveTo(rx, -6);
              ctx.lineTo(rx * 0.95, 16);
              ctx.stroke();
            }
            ctx.restore();
            traceCuff();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();
          } else if (wardrobe.hatStyle === 'newsboy_cap') {
            // In NE rear view, draw the forward-pointing visor bill peeking cleanly past the RIGHT (+X) edge along the arrow!
            if (!isFront) {
              ctx.fillStyle = shadeHex(hatHex, -18);
              ctx.beginPath();
              ctx.moveTo(w * 0.68, 6.2);
              ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.2);
              ctx.quadraticCurveTo(w * 1.0, -0.6, w * 0.68, 2.0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
            }

            // Snug puffy 6-panel newsboy dome with off-center crown button
            const traceNewsboy = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.99, 6);
              ctx.bezierCurveTo(-w * 1.12, -23, w * 1.12, -23, w * 0.99, 6);
              ctx.quadraticCurveTo(crownBiasX * 0.55, cuffDrop + 2.5, -w * 0.99, 6);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceNewsboy();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Radiating stitched panel seams converging toward the yaw-shifted crown button
            const btnX = crownBiasX * 0.7;
            ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
            ctx.lineWidth = 1.3;
            for (const f of [-0.62, -0.24, 0.24, 0.62]) {
              ctx.beginPath();
              ctx.moveTo(btnX, -16);
              ctx.quadraticCurveTo(btnX + f * w * 0.9, -9, btnX + f * w * 0.95, cuffDrop + 3);
              ctx.stroke();
            }
            ctx.restore();
            traceNewsboy();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Snug yaw-shifted crown button
            ctx.beginPath();
            ctx.arc(crownBiasX * 0.7, -15.5, 3.3, 0, Math.PI * 2);
            ctx.fillStyle = shadeHex(hatHex, -18);
            ctx.fill();
            ctx.stroke();

            if (isFront) {
              // Curved arched 3/4 visor bill projecting cleanly forward-right along the SE arrow!
              ctx.fillStyle = shadeHex(hatHex, -12);
              ctx.beginPath();
              ctx.moveTo(-w * 0.42 + crownBiasX * 0.4, 7.2);
              ctx.quadraticCurveTo(w * 0.35 + crownBiasX * 0.5, cuffDrop + 12.2, w * 1.12, 8.2);
              ctx.quadraticCurveTo(w * 0.52 + crownBiasX * 0.4, cuffDrop + 1.5, -w * 0.42 + crownBiasX * 0.4, 7.2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              // Rear adjustment strap & brass snap centered on the camera-facing back (-X)
              const sx = crownBiasX * 0.85;
              ctx.fillStyle = shadeHex(hatHex, -16);
              ctx.beginPath();
              ctx.roundRect(sx - 12, -0.5, 24, 5.5, 2.8);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E3B261';
              ctx.beginPath();
              ctx.arc(sx, 2.2, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (wardrobe.hatStyle === 'cozy_beret') {
            // Soft sculptural tilted beret draping back-and-away from the forward heading arrow
            ctx.save();
            ctx.rotate(isFront ? -0.14 : 0.08);
            // Tilted contact shadow hugging right under the beret band
            ctx.fillStyle = 'rgba(36, 20, 14, 0.20)';
            ctx.beginPath();
            ctx.moveTo(-w * 0.92, 6.5);
            ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 8.5, w * 0.92, 6.5);
            ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 2.5, -w * 0.92, 6.5);
            ctx.closePath();
            ctx.fill();

            // Soft tucked inner rim band gripping the head
            ctx.fillStyle = shadeHex(hatHex, -20);
            ctx.beginPath();
            ctx.moveTo(-w * 0.92, 6);
            ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 1, w * 0.92, 6);
            ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 5, -w * 0.92, 6);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Plush asymmetric draped crown (puffs fuller toward the back side)
            const puffBias = isFront ? -6 : -4;
            const traceBeret = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.98, 5.5);
              ctx.bezierCurveTo(-w * 1.22 + puffBias * 0.3, -14, -w * 0.62 + puffBias * 0.4, -22, puffBias * 0.45, -20);
              ctx.bezierCurveTo(w * 0.62, -19, w * 1.12, -10, w * 1.0, 5.5);
              ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop + 2.5, -w * 0.98, 5.5);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceBeret();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, 'felted_wool', finish, patterns);
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(puffBias * 0.4, -3, w * 0.68, -Math.PI * 0.72, -Math.PI * 0.26);
            ctx.stroke();
            ctx.restore();
            traceBeret();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Cute curved felted beret stem leaning away from the facing arrow
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW * 1.05;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(puffBias * 0.45, -17.5);
            ctx.quadraticCurveTo(puffBias * 0.45 - 2.0, -22, puffBias * 0.45 - 4.0, -23.5);
            ctx.stroke();
            ctx.restore();
          } else if (wardrobe.hatStyle === 'barista_visor') {
            // In NE rear view, draw the forward-pointing barista brim peeking cleanly out past the RIGHT (+X) edge!
            if (!isFront) {
              ctx.fillStyle = shadeHex(hatHex, -18);
              ctx.beginPath();
              ctx.moveTo(w * 0.68, 6.6);
              ctx.quadraticCurveTo(w * 1.34, 4.0, w * 1.26, -2.8);
              ctx.quadraticCurveTo(w * 1.02, -0.4, w * 0.68, 2.2);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = inkHex;
              ctx.lineWidth = inkW;
              ctx.stroke();
            }

            // Snug rounded café cap hugging head curve
            const traceVisorCap = () => {
              ctx.beginPath();
              ctx.moveTo(-w * 0.97, 6);
              ctx.bezierCurveTo(-w * 0.96, -21, w * 0.96, -21, w * 0.97, 6);
              ctx.quadraticCurveTo(crownBiasX * 0.55, cuffDrop + 1.5, -w * 0.97, 6);
              ctx.closePath();
            };
            ctx.fillStyle = grad;
            traceVisorCap();
            ctx.fill();
            ctx.save();
            ctx.clip();
            applyPatternOverlay(ctx, wardrobe.hatPattern, finish, patterns);
            // Subtle curved cap panel stitch
            ctx.strokeStyle = 'rgba(255, 248, 236, 0.2)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-w * 0.9, 1);
            ctx.quadraticCurveTo(crownBiasX * 0.5, cuffDrop - 4, w * 0.9, 1);
            ctx.stroke();
            ctx.restore();
            traceVisorCap();
            ctx.strokeStyle = inkHex;
            ctx.lineWidth = inkW;
            ctx.stroke();

            // Subtle stitched cuff rim band (curves down over brow in SE, up across nape in NE)
            ctx.fillStyle = shadeHex(hatHex, -12);
            ctx.beginPath();
            ctx.moveTo(-w * 0.98, isFront ? 2.5 : 4.0);
            ctx.quadraticCurveTo(crownBiasX * 0.6, cuffDrop - 2.5, w * 0.98, isFront ? 2.5 : 4.0);
            ctx.lineTo(w * 0.96, isFront ? 7.0 : 8.5);
            ctx.quadraticCurveTo(crownBiasX * 0.6, cuffDrop + 2.5, -w * 0.96, isFront ? 7.0 : 8.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            if (isFront) {
              // Curved arched barista brim projecting forward-right along the SE arrow!
              ctx.fillStyle = shadeHex(hatHex, -16);
              ctx.beginPath();
              ctx.moveTo(-w * 0.36 + crownBiasX * 0.35, 6.8);
              ctx.quadraticCurveTo(w * 0.38 + crownBiasX * 0.5, cuffDrop + 12.2, w * 1.14, 7.6);
              ctx.quadraticCurveTo(w * 0.54 + crownBiasX * 0.4, cuffDrop + 1.5, -w * 0.36 + crownBiasX * 0.35, 6.8);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              // Tidy rear stitched adjustment band centered on camera-facing back (-X)
              const sx = crownBiasX * 0.85;
              ctx.fillStyle = shadeHex(hatHex, -20);
              ctx.beginPath();
              ctx.roundRect(sx - 13, 0.2, 26, 4.5, 2.2);
              ctx.fill();
              ctx.stroke();
            }
          }

          ctx.restore();
        });
        break;
      }

      case 'L11': {
        withLayerOpacity('L11', () => {
          const l = frame.layers.L11;
          drawNubArm(
            ctx,
            l.x,
            l.y,
            l.rotation,
            m.armLength,
            armBaseFill,
            armPattern,
            inkHex,
            inkW,
            finish,
            patterns,
            false,
            wardrobe.garmentStyle !== 'none' ? woolHex : undefined
          );
        });
        break;
      }

      case 'L12': {
        if (wardrobe.mainPropStyle === 'none') break;
        withLayerOpacity('L12', () => {
          const l = frame.layers.L12;
          drawHeldProp(
            ctx,
            wardrobe.mainPropStyle,
            l.x,
            l.y,
            l.rotation,
            inkHex,
            inkW,
            finish
          );
        });
        break;
      }
    }
  };

  for (let i = 0; i < frame.drawOrder.length; i++) {
    drawSingleLayer(frame.drawOrder[i]);
  }
}

/** Draws the interconnected 5-node + 2-hand-socket + 2-stub-foot skeleton & Head Forward Orientation Arrow */
function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  frame: CapsuleEvaluatedFrame,
  hoveredNodeId: CapsuleNodeId | null,
  activeDragNodeId: CapsuleNodeId | null
): void {
  const n = frame.nodes;
  const nearShoulder = frame.layers.L11;
  const farShoulder = frame.layers.L04;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Interconnected cyan bone links (Zero floating parts!)
  const links: [number, number, number, number][] = [
    // Root -> Stub feet
    [n.root.x, n.root.y, n.farFoot.x, n.farFoot.y],
    [n.root.x, n.root.y, n.nearFoot.x, n.nearFoot.y],
    // Central spine: Root -> Body COM -> Chest Crossbar -> Head/Face -> Crown
    [n.root.x, n.root.y, n.bodyCom.x, n.bodyCom.y],
    [n.bodyCom.x, n.bodyCom.y, n.chestCrossbar.x, n.chestCrossbar.y],
    [n.chestCrossbar.x, n.chestCrossbar.y, n.headFace.x, n.headFace.y],
    [n.headFace.x, n.headFace.y, n.crownAnchor.x, n.crownAnchor.y],
    // Rigid Chest Crossbar to Far & Near Shoulders + structural diagonal braces
    [n.chestCrossbar.x, n.chestCrossbar.y, farShoulder.x, farShoulder.y],
    [n.chestCrossbar.x, n.chestCrossbar.y, nearShoulder.x, nearShoulder.y],
    [n.bodyCom.x, n.bodyCom.y, farShoulder.x, farShoulder.y],
    [n.bodyCom.x, n.bodyCom.y, nearShoulder.x, nearShoulder.y],
    // Shoulders -> Hand Item Sockets
    [farShoulder.x, farShoulder.y, n.farHand.x, n.farHand.y],
    [nearShoulder.x, nearShoulder.y, n.nearHand.x, n.nearHand.y],
  ];

  // Espresso backing outline on bones for crisp legibility over light wool
  ctx.strokeStyle = 'rgba(20, 30, 32, 0.85)';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of links) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();

  ctx.strokeStyle = '#5FD1C4';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 2. Forward Orientation Arrow projecting from 05. Head / Face Node
  const arrow = frame.orientationArrow;
  const dx = arrow.tipX - arrow.originX;
  const dy = arrow.tipY - arrow.originY;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const shaftEnd = len - 13;
  const shaftW = 3.8;
  const headW = 9.5;

  ctx.beginPath();
  ctx.moveTo(arrow.originX + px * shaftW, arrow.originY + py * shaftW);
  ctx.lineTo(arrow.originX + ux * shaftEnd + px * shaftW, arrow.originY + uy * shaftEnd + py * shaftW);
  ctx.lineTo(arrow.originX + ux * shaftEnd + px * headW, arrow.originY + uy * shaftEnd + py * headW);
  ctx.lineTo(arrow.tipX, arrow.tipY);
  ctx.lineTo(arrow.originX + ux * shaftEnd - px * headW, arrow.originY + uy * shaftEnd - py * headW);
  ctx.lineTo(arrow.originX + ux * shaftEnd - px * shaftW, arrow.originY + uy * shaftEnd - py * shaftW);
  ctx.lineTo(arrow.originX - px * shaftW, arrow.originY - py * shaftW);
  ctx.closePath();

  const aGrad = ctx.createLinearGradient(arrow.originX, arrow.originY, arrow.tipX, arrow.tipY);
  aGrad.addColorStop(0, '#4AB8AA');
  aGrad.addColorStop(1, '#9EF3E8');
  ctx.fillStyle = aGrad;
  ctx.fill();
  ctx.strokeStyle = '#142628';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // 3. Joint Nodes
  const joints: {
    id: CapsuleNodeId | 'shoulder';
    x: number;
    y: number;
    r: number;
    fill: string;
  }[] = [
    { id: 'farFoot', x: n.farFoot.x, y: n.farFoot.y, r: 4.2, fill: '#5FD1C4' },
    { id: 'nearFoot', x: n.nearFoot.x, y: n.nearFoot.y, r: 4.5, fill: '#5FD1C4' },
    { id: 'root', x: n.root.x, y: n.root.y, r: 5.5, fill: '#E8883C' },
    { id: 'bodyCom', x: n.bodyCom.x, y: n.bodyCom.y, r: 6.2, fill: '#E8883C' },
    { id: 'chestCrossbar', x: n.chestCrossbar.x, y: n.chestCrossbar.y, r: 5.0, fill: '#5FD1C4' },
    { id: 'shoulder', x: farShoulder.x, y: farShoulder.y, r: 4.6, fill: '#E8883C' },
    { id: 'shoulder', x: nearShoulder.x, y: nearShoulder.y, r: 5.0, fill: '#E8883C' },
    { id: 'farHand', x: n.farHand.x, y: n.farHand.y, r: 5.6, fill: '#E3B261' },
    { id: 'nearHand', x: n.nearHand.x, y: n.nearHand.y, r: 6.0, fill: '#E3B261' },
    { id: 'headFace', x: n.headFace.x, y: n.headFace.y, r: 6.4, fill: '#E8883C' },
    { id: 'crownAnchor', x: n.crownAnchor.x, y: n.crownAnchor.y, r: 5.4, fill: '#E8883C' },
  ];

  for (const j of joints) {
    const isActive = j.id !== 'shoulder' && activeDragNodeId === j.id;
    const isHover = j.id !== 'shoulder' && hoveredNodeId === j.id;
    if (isActive || isHover) {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r + 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? 'rgba(212, 96, 58, 0.35)' : 'rgba(95, 209, 196, 0.28)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r, 0, Math.PI * 2);
    ctx.fillStyle = j.fill;
    ctx.fill();
    ctx.strokeStyle = '#182426';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
  }

  ctx.restore();
}

export interface RenderCapsuleStageParams {
  ctx: CanvasRenderingContext2D;
  staticCanvas: HTMLCanvasElement | null;
  stickerBuffer: StickerScratchBuffer | null;
  cw: number;
  ch: number;
  dpr: number;
  views: StageViewSlot[];
  ghostFrames: Record<Direction4, CapsuleEvaluatedFrame> | null;
  preset: CapsuleRigPreset;
  hiddenLayers: Set<CapsuleLayerId>;
  soloLayers: Set<CapsuleLayerId>;
  layerOpacity: Record<CapsuleLayerId, number>;
  useStickerFilter: boolean;
  showGhosts: boolean;
  showSkeleton: boolean;
  debugDepth: boolean;
  solvedDepthByDir: Record<Direction4, SolvedCapsuleDepthResult> | null;
  hoveredNodeKey: string | null;
  activeDragKey: string | null;
}

export function renderCapsuleStageFrame(params: RenderCapsuleStageParams): void {
  const {
    ctx,
    staticCanvas,
    stickerBuffer,
    dpr,
    views,
    ghostFrames,
    preset,
    hiddenLayers,
    soloLayers,
    layerOpacity,
    useStickerFilter,
    showGhosts,
    showSkeleton,
    debugDepth,
    solvedDepthByDir,
    hoveredNodeKey,
    activeDragKey,
  } = params;

  const patterns = getPatternBank(ctx);

  // 1. Blit cached static grid & datum backdrop
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (staticCanvas) {
    ctx.drawImage(staticCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#0E1617';
    ctx.fillRect(0, 0, params.cw * dpr, params.ch * dpr);
  }

  // 2. Render each visible quadrant view (NE / NW / SE / SW)
  for (let i = 0; i < views.length; i++) {
    const view = views[i];
    const frame = view.frame;

    // Optional onion-skin motion ghost
    if (showGhosts && ghostFrames) {
      const gFrame = ghostFrames[view.dir];
      ctx.save();
      ctx.setTransform(
        view.scale * view.mirror * dpr,
        0,
        0,
        view.scale * dpr,
        view.cx * dpr,
        view.floorY * dpr
      );
      ctx.globalAlpha = 0.24;
      drawCapsulePuppetCore(ctx, gFrame, preset, patterns, hiddenLayers, soloLayers, layerOpacity);
      ctx.restore();
    }

    // Optional die-cut cream Sticker border pass (off by default per user choice)
    if (useStickerFilter && stickerBuffer) {
      const sCtx = stickerBuffer.ctx;
      const dCtx = stickerBuffer.dilatedCtx;
      const sz = stickerBuffer.sizePx;
      const sc = stickerBuffer.pxScale;
      const originX = sz * 0.5;
      const originY = sz * 0.78;

      sCtx.setTransform(1, 0, 0, 1, 0, 0);
      sCtx.clearRect(0, 0, sz, sz);
      sCtx.setTransform(sc * view.mirror, 0, 0, sc, originX, originY);
      drawCapsulePuppetCore(
        sCtx,
        frame,
        preset,
        patterns,
        new Set([...hiddenLayers, 'L01']),
        soloLayers,
        layerOpacity
      );

      // Tint solid cream silhouette & stamp 10 radial offsets
      dCtx.setTransform(1, 0, 0, 1, 0, 0);
      dCtx.clearRect(0, 0, sz, sz);
      dCtx.drawImage(stickerBuffer.canvas, 0, 0);
      dCtx.globalCompositeOperation = 'source-in';
      dCtx.fillStyle = '#F7F1E5';
      dCtx.fillRect(0, 0, sz, sz);
      dCtx.globalCompositeOperation = 'source-over';

      const drawW = (sz / sc) * view.scale;
      const drawH = (sz / sc) * view.scale;
      const drawX = view.cx - (originX / sc) * view.scale;
      const drawY = view.floorY - (originY / sc) * view.scale;
      const r = 4.2 * view.scale;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        ctx.drawImage(
          stickerBuffer.dilatedCanvas,
          drawX + Math.cos(ang) * r,
          drawY + Math.sin(ang) * r,
          drawW,
          drawH
        );
      }
      ctx.restore();
    }

    // Main Felted Wool Capsule puppet draw
    ctx.save();
    ctx.setTransform(
      view.scale * view.mirror * dpr,
      0,
      0,
      view.scale * dpr,
      view.cx * dpr,
      view.floorY * dpr
    );
    drawCapsulePuppetCore(ctx, frame, preset, patterns, hiddenLayers, soloLayers, layerOpacity);

    // Optional interconnected skeleton & Forward Orientation Arrow overlay
    if (showSkeleton) {
      const hoveredNodeId =
        hoveredNodeKey && hoveredNodeKey.startsWith(`${view.dir}:`)
          ? (hoveredNodeKey.split(':')[1] as CapsuleNodeId)
          : null;
      const activeDragNodeId =
        activeDragKey && activeDragKey.startsWith(`${view.dir}:`)
          ? (activeDragKey.split(':')[1] as CapsuleNodeId)
          : null;
      drawSkeletonOverlay(ctx, frame, hoveredNodeId, activeDragNodeId);
    }

    ctx.restore();

    // Optional compact Depth Order debug badge column
    if (debugDepth && solvedDepthByDir) {
      const depth = solvedDepthByDir[view.dir];
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bx = view.cx - 52;
      const by = view.floorY - 160 * view.scale - 20;
      ctx.fillStyle = 'rgba(11, 18, 19, 0.86)';
      ctx.strokeStyle = 'rgba(82, 179, 166, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, 104, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#8AE0D4';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${depth.ordered.length} active · ${depth.culled.size} culled`,
        bx + 52,
        by + 12
      );
      ctx.restore();
    }
  }
}
