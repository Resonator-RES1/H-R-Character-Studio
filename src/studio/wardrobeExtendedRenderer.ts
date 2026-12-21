/**
 * Hearth & Roast — Extended Style 4 Wardrobe Silhouette Renderer
 *
 * Pure, deterministic Canvas2D draw helpers for the expanded wardrobe catalog
 * (100+ additional silhouettes across Hair Back, Garments, Aprons, Scarf/Bag,
 * Face Expressions, Eyewear, Hair Front, Headwear, and Held Props).
 *
 * Every torso/apron/strap overlay clips strictly inside the capsule teardrop
 * contour, extends shoulder straps flush to the silhouette edge, respects
 * SE/SW (Front 3/4) vs NE/NW (Back 3/4) directional awareness, and re-strokes
 * the outer espresso border cleanly.
 */

import type { CapsuleGeometryMetrics } from './capsuleEngine';
import type {
  ApronStyleId,
  EyewearStyleId,
  FaceStyleId,
  GarmentStyleId,
  HairBackStyleId,
  HairFrontStyleId,
  HatStyleId,
  MannequinFinishId,
  PropStyleId,
  ScarfOrBagStyleId,
  VectorPatternId,
} from './types';

export interface ExtendedPatternHelpers {
  shadeHex: (hex: string, delta: number) => string;
  applyPattern: (ctx: CanvasRenderingContext2D, pat: VectorPatternId, finish: MannequinFinishId) => void;
  traceCapsule: (ctx: CanvasRenderingContext2D, m: CapsuleGeometryMetrics) => void;
  halfWidthAtY: (m: CapsuleGeometryMetrics, y: number) => number;
}

export interface ExtendedBackHairArgs {
  ctx: CanvasRenderingContext2D;
  style: HairBackStyleId;
  m: CapsuleGeometryMetrics;
  hairHex: string;
  accentHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  hasHat: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

/**
 * Shared storybook hair volume helper: curved broken halo sheen, subtle bounce rim,
 * layered strand grooves converging toward the crown, lower tip AO, and hat contact shadow.
 * In BACK_34 (NE unmirrored / NW mirrored), uses full off-center crown convergence (~-11px),
 * 3D cylindrical turning-edge falloff on +X, and foreshortened right-side strand spacing.
 */
export function drawHairSheenAndStrands(
  ctx: CanvasRenderingContext2D,
  opts: {
    hairHex: string;
    topY: number;
    endY: number;
    halfW: number;
    isFront: boolean;
    hasHat: boolean;
    cx?: number;
    waveAmp?: number;
    strandFracs?: number[];
    shadeHex: (hex: string, delta: number) => string;
  }
): void {
  const {
    hairHex,
    topY,
    endY,
    halfW,
    isFront,
    hasHat,
    cx = isFront ? 3 : -11,
    waveAmp = 0,
    strandFracs = [-0.66, -0.4, -0.14, 0.14, 0.4, 0.66],
    shadeHex,
  } = opts;
  ctx.save();
  ctx.lineCap = 'round';

  const rearCx = !isFront ? (cx <= -7 ? cx : -Math.max(10.5, halfW * 0.27)) : cx;

  // Soft crown-to-tip depth gradient overlay (smoothly fades with zero harsh rectangular seam)
  const depthGrad = ctx.createLinearGradient(0, topY, 0, endY + 10);
  depthGrad.addColorStop(0, 'rgba(255, 248, 232, 0.16)');
  depthGrad.addColorStop(0.28, 'rgba(255, 248, 232, 0.04)');
  depthGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
  depthGrad.addColorStop(1, 'rgba(34, 18, 12, 0.28)');
  ctx.fillStyle = depthGrad;
  ctx.fillRect(-halfW - 24, topY - 12, (halfW + 24) * 2, endY - topY + 34);

  if (!isFront) {
    // 3D cylindrical turning-edge wrap shade: bright rear-left dome around rearCx (-X),
    // progressive depth turn darkening across +X toward the NE heading edge.
    const turnGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    turnGrad.addColorStop(0, 'rgba(255, 246, 230, 0.08)');
    turnGrad.addColorStop(0.32, 'rgba(255, 246, 230, 0.10)');
    turnGrad.addColorStop(0.62, 'rgba(32, 16, 10, 0.02)');
    turnGrad.addColorStop(1, 'rgba(22, 10, 6, 0.28)');
    ctx.fillStyle = turnGrad;
    ctx.fillRect(-halfW - 24, topY - 12, (halfW + 24) * 2, endY - topY + 34);

    // Asymmetric glossy storybook halo ribbon placed cleanly on the camera-facing rear-left (-X) curve
    // (avoiding twin symmetric arcs straddling X = 0 that make hair look straight North)
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.ellipse(rearCx * 1.05, topY + 28, halfW * 0.54, halfW * 0.46, -0.22, -Math.PI * 0.86, -Math.PI * 0.54);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 248, 236, 0.24)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(rearCx * 1.05, topY + 28, halfW * 0.54, halfW * 0.46, -0.22, -Math.PI * 0.48, -Math.PI * 0.41);
    ctx.stroke();

    // Fine bright specular crest on left-rear crown lobe (-X)
    ctx.strokeStyle = 'rgba(255, 255, 248, 0.46)';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.ellipse(rearCx * 1.05, topY + 27, halfW * 0.56, halfW * 0.48, -0.22, -Math.PI * 0.78, -Math.PI * 0.60);
    ctx.stroke();

    // Asymmetric lower volume bounce: catchlight on -X rear belly curve, muted rim on tucked +X side
    ctx.strokeStyle = 'rgba(255, 244, 224, 0.19)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(rearCx * 0.85, topY + (endY - topY) * 0.56, halfW * 0.72, halfW * 0.60, -0.14, Math.PI * 0.66, Math.PI * 0.88);
    ctx.stroke();

    // Perspective-foreshortened strand grooves converging at off-center crown whorl (rearCx)
    for (let i = 0; i < strandFracs.length; i++) {
      const f = strandFracs[i];
      const startX = rearCx + f * halfW * 0.22;
      const sway = (i % 2 === 0 ? 1 : -1) * (waveAmp + 1.8);
      // Compress +X side (turning away) and preserve fullness across -X rear curve
      const midSpan = f > 0 ? f * Math.max(12, halfW - rearCx) * 0.72 : f * Math.max(12, halfW + rearCx) * 1.05;
      const midX = rearCx + midSpan + sway;
      const tipX = rearCx + midSpan * 0.86 - sway * 0.35;
      const midY = topY + (endY - topY) * (0.48 + (i % 3) * 0.04);

      ctx.strokeStyle = 'rgba(38, 20, 12, 0.22)';
      ctx.lineWidth = 1.0 + (i % 2) * 0.55;
      ctx.beginPath();
      ctx.moveTo(startX, topY + 7);
      ctx.quadraticCurveTo(midX, midY, tipX, endY - 1);
      ctx.stroke();

      ctx.strokeStyle = shadeHex(hairHex, 30);
      ctx.globalAlpha = f > 0.2 ? 0.13 : 0.22;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(startX + 1.7, topY + 10);
      ctx.quadraticCurveTo(midX + 1.8, midY, tipX + 1.4, endY - 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Soft feathered cast shadow under hat curving up across 3/4 rear of head
    if (hasHat) {
      const hatAo = ctx.createRadialGradient(rearCx * 0.55, topY + 12, halfW * 0.25, rearCx * 0.45, topY + 16, halfW * 1.15);
      hatAo.addColorStop(0, 'rgba(28, 16, 10, 0.28)');
      hatAo.addColorStop(0.65, 'rgba(28, 16, 10, 0.14)');
      hatAo.addColorStop(1, 'rgba(28, 16, 10, 0)');
      ctx.fillStyle = hatAo;
      ctx.beginPath();
      ctx.ellipse(rearCx * 0.45, topY + 17, halfW * 1.12, 11.5, -0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Subtle cheek-side inner sheen when viewed from front 3/4
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.18)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(halfW * 0.72, topY + 18);
    ctx.quadraticCurveTo(halfW * 0.92, (topY + endY) * 0.5, halfW * 0.74, endY - 8);
    ctx.stroke();
  }
  ctx.restore();
}

/** Shared front bangs detailing: feathered crown sheen, varied lock grooves, soft curved hat & rim shading */
export function drawFrontHairDetail(
  ctx: CanvasRenderingContext2D,
  opts: {
    hairHex: string;
    topY: number;
    edgeY: number;
    domeW: number;
    partX: number;
    hasHat: boolean;
    lockFracs?: number[];
    shadeHex: (hex: string, delta: number) => string;
  }
): void {
  const {
    hairHex,
    topY,
    edgeY,
    domeW,
    partX,
    hasHat,
    lockFracs = [-0.66, -0.34, -0.04, 0.26, 0.56],
    shadeHex,
  } = opts;
  ctx.save();
  ctx.lineCap = 'round';

  // Soft crown parting glow fading downward into mid-tones
  const crownGlow = ctx.createRadialGradient(partX * 0.3, topY + 11, 2, partX * 0.25, topY + 14, domeW * 0.85);
  crownGlow.addColorStop(0, 'rgba(255, 248, 236, 0.18)');
  crownGlow.addColorStop(0.6, 'rgba(255, 248, 236, 0.04)');
  crownGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = crownGlow;
  ctx.fillRect(-domeW - 6, topY - 4, (domeW + 6) * 2, edgeY - topY + 26);

  // Broken curved crown sheen ribbon (soft storybook hair luster)
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(partX * 0.25, topY + 22, domeW * 0.60, -Math.PI * 0.77, -Math.PI * 0.53);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.26)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(partX * 0.25, topY + 22, domeW * 0.60, -Math.PI * 0.44, -Math.PI * 0.24);
  ctx.stroke();

  // Crisp micro sparkle highlight pill
  ctx.fillStyle = 'rgba(255, 252, 244, 0.48)';
  ctx.beginPath();
  ctx.ellipse(partX * 0.25 - domeW * 0.30, topY + 10.5, 2.3, 1.0, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Organic curved lock creases radiating from parting toward bang tips
  for (let i = 0; i < lockFracs.length; i++) {
    const f = lockFracs[i];
    const tx = f * domeW * 0.86;
    const ctrlX = tx * 0.86 + partX * 0.16 + (f < 0 ? -1.4 : 1.4);
    const midY = (topY + edgeY) * 0.54;
    ctx.strokeStyle = 'rgba(38, 20, 12, 0.22)';
    ctx.lineWidth = 0.95 + (i % 2) * 0.4;
    ctx.beginPath();
    ctx.moveTo(partX * 0.32 + f * domeW * 0.20, topY + 5);
    ctx.quadraticCurveTo(ctrlX, midY, tx, edgeY + 5.5);
    ctx.stroke();

    ctx.strokeStyle = shadeHex(hairHex, 30);
    ctx.globalAlpha = 0.20;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(partX * 0.32 + f * domeW * 0.20 + 1.4, topY + 7.5);
    ctx.quadraticCurveTo(ctrlX + 1.6, midY, tx + 1.3, edgeY + 1.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Soft vertical bottom edge shading (smooth gradient — zero harsh fillRect band!)
  const tipAo = ctx.createLinearGradient(0, edgeY - 12, 0, edgeY + 16);
  tipAo.addColorStop(0, 'rgba(34, 18, 12, 0)');
  tipAo.addColorStop(1, 'rgba(34, 18, 12, 0.22)');
  ctx.fillStyle = tipAo;
  ctx.fillRect(-domeW - 6, edgeY - 12, (domeW + 6) * 2, 30);

  // Feathered curved hat contact shadow (no hard rectangular bar)
  if (hasHat) {
    const hatAo = ctx.createLinearGradient(0, topY + 2, 0, topY + 24);
    hatAo.addColorStop(0, 'rgba(26, 14, 8, 0.30)');
    hatAo.addColorStop(0.55, 'rgba(26, 14, 8, 0.14)');
    hatAo.addColorStop(1, 'rgba(26, 14, 8, 0)');
    ctx.fillStyle = hatAo;
    ctx.fillRect(-domeW - 6, topY - 4, (domeW + 6) * 2, 30);
  }
  ctx.restore();
}

export function drawExtendedHairBack(a: ExtendedBackHairArgs): boolean {
  const { ctx, style, m, hairHex, accentHex, inkHex, inkW, isFront, hasHat, finish, h } = a;
  const known = new Set<HairBackStyleId>([
    'ponytail_high',
    'ponytail_low',
    'braid_single',
    'braids_twin',
    'wavy_shoulder',
    'curly_cloud',
    'wolf_cut',
    'chignon_bun',
    'half_up_ribbon',
    'short_crop',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const tieColor = isGrey ? '#8A929A' : h.shadeHex(accentHex, 8);
  const topY = m.crownLocalY - (hasHat ? 0.5 : 3.2);
  const cheekW = m.cheekHalfW + (hasHat ? 2.0 : 3.6);
  const baseW = m.baseHalfW + (hasHat ? 1.5 : 2.6);
  const rearCx = -11.0;
  // 3/4 rear silhouette side-weighting: fuller camera-facing rear (-X), foreshortened +X cheek edge
  const rScale = isFront ? 1.0 : 0.90;
  const lScale = isFront ? 1.0 : 1.05;
  const hemCx = isFront ? 0 : rearCx;

  const grad = ctx.createRadialGradient(
    isFront ? 8 : -12,
    m.crownLocalY + 26,
    6,
    isFront ? 0 : -4,
    m.crownLocalY + m.bodyHeight * 0.45,
    m.baseHalfW * 1.48
  );
  grad.addColorStop(0, h.shadeHex(hairHex, 24));
  grad.addColorStop(0.56, hairHex);
  grad.addColorStop(1, h.shadeHex(hairHex, -26));

  ctx.fillStyle = grad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawAttachments = () => {
    if (style === 'ponytail_high') {
      const px = isFront ? -cheekW * 0.62 : rearCx;
      const py = topY + (isFront ? 22 : 16);
      ctx.save();
      const traceTail = () => {
        ctx.beginPath();
        ctx.moveTo(px - 6, py);
        ctx.bezierCurveTo(px - 22, py - 8, px - 28, py + 24, px - 14, py + 47);
        ctx.quadraticCurveTo(px - 2, py + 32, px + 5, py + 6);
        ctx.closePath();
      };
      ctx.fillStyle = grad;
      traceTail();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px - 10, py + 3);
      ctx.quadraticCurveTo(px - 21, py + 18, px - 14, py + 34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.24)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(px - 2, py + 5);
      ctx.quadraticCurveTo(px - 12, py + 22, px - 9, py + 40);
      ctx.stroke();
      ctx.restore();
      traceTail();
      ctx.stroke();
      // Ruffled scrunchie tie
      ctx.fillStyle = tieColor;
      ctx.beginPath();
      ctx.ellipse(px, py + 2, 7.0, 4.8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.3)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(px - 1, py + 1, 3.8, Math.PI * 1.1, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.7;
      for (const s of [-3.5, 0, 3.5]) {
        ctx.beginPath();
        ctx.moveTo(px + s, py - 1.5);
        ctx.lineTo(px + s * 0.8, py + 5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'ponytail_low') {
      const px = isFront ? -cheekW * 0.56 : rearCx;
      const py = m.faceLocalY + 20;
      ctx.save();
      const traceLow = () => {
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 2);
        ctx.bezierCurveTo(px - 19, py + 12, px - 16, py + 34, px - 3, py + 43);
        ctx.quadraticCurveTo(px + 9, py + 28, px + 6, py + 2);
        ctx.closePath();
      };
      ctx.fillStyle = grad;
      traceLow();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 6, py + 4);
      ctx.quadraticCurveTo(px - 12, py + 20, px - 4, py + 34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px + 1, py + 5);
      ctx.quadraticCurveTo(px - 3, py + 21, px, py + 36);
      ctx.stroke();
      ctx.restore();
      traceLow();
      ctx.stroke();
      ctx.fillStyle = tieColor;
      ctx.beginPath();
      ctx.roundRect(px - 6.0, py - 3.5, 12, 5.8, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (style === 'braid_single') {
      const bx = isFront ? -cheekW * 0.6 : rearCx;
      const by = m.faceLocalY + 14;
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const yOff = by + i * 10;
        const rX = 7.6 - i * 0.55;
        ctx.fillStyle = i % 2 === 0 ? hairHex : h.shadeHex(hairHex, -12);
        ctx.beginPath();
        ctx.ellipse(bx + (i % 2 === 0 ? -1.5 : 1.5), yOff, rX, 6.4, i % 2 === 0 ? 0.28 : -0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Braid chevron gloss
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx + (i % 2 === 0 ? -1.5 : 1.5), yOff - 1, rX * 0.58, Math.PI * 1.15, Math.PI * 1.75);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW;
      }
      // Tapered tail tuft below tie
      ctx.fillStyle = h.shadeHex(hairHex, -10);
      ctx.beginPath();
      ctx.moveTo(bx - 3.5, by + 39);
      ctx.quadraticCurveTo(bx - 5.5, by + 48, bx, by + 51);
      ctx.quadraticCurveTo(bx + 5.5, by + 48, bx + 3.5, by + 39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tieColor;
      ctx.beginPath();
      ctx.roundRect(bx - 5.0, by + 35, 10, 5.0, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (style === 'braids_twin') {
      for (const side of [-1, 1]) {
        const isNear = isFront ? side === -1 : side === 1;
        // 3/4 perspective: in NE, far-left (-1) hangs tight behind -X cheek edge; near-right (+1) swings closer on +X
        const bx = isFront
          ? side * (cheekW * 0.88)
          : side < 0
            ? -cheekW * 0.96
            : cheekW * 0.64;
        const by = m.faceLocalY + (isNear || isFront ? 16 : 13);
        const scale = isFront ? 1.0 : isNear ? 1.05 : 0.84;
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const yOff = by + i * 10.5 * scale;
          const ox = bx + side * (i * 0.9);
          ctx.fillStyle = i % 2 === 0 ? hairHex : h.shadeHex(hairHex, -12);
          ctx.beginPath();
          ctx.ellipse(ox, yOff, (7.0 - i * 0.45) * scale, 6.0 * scale, side * (i % 2 === 0 ? 0.24 : -0.24), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(ox, yOff - 0.8, 3.6 * scale, Math.PI * 1.15, Math.PI * 1.78);
          ctx.stroke();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
        }
        ctx.fillStyle = h.shadeHex(hairHex, -8);
        ctx.beginPath();
        ctx.moveTo(bx + side * 2 - 3 * scale, by + 31 * scale);
        ctx.quadraticCurveTo(bx + side * 4, by + 38 * scale, bx + side * 2, by + 40 * scale);
        ctx.quadraticCurveTo(bx - 2, by + 38 * scale, bx + side * 2 + 3 * scale, by + 31 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = tieColor;
        ctx.beginPath();
        ctx.ellipse(bx + side * 2, by + 30 * scale, 5.0 * scale, 3.4 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (style === 'chignon_bun') {
      const bx = isFront ? -cheekW * 0.35 : rearCx;
      const by = m.faceLocalY + 20;
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 14.8, 11.8, isFront ? 0.08 : -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spiral coil swirl + highlight
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 8.2, 0.25, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, 4.0, Math.PI * 0.9, Math.PI * 2.15);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 9.8, Math.PI * 1.15, Math.PI * 1.62);
      ctx.stroke();
      // Decorative carved wooden hairpin with bead tip
      ctx.strokeStyle = isGrey ? '#687078' : '#7D5132';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(bx - 17, by - 5.5);
      ctx.lineTo(bx + 16, by + 5.5);
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#D4D9DF' : '#E5B869';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx - 17.5, by - 5.8, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (style === 'half_up_ribbon' && !isFront) {
      ctx.save();
      const rx = rearCx;
      const ry = m.faceLocalY + 6;
      // Soft shadow beneath ribbon onto hair
      ctx.fillStyle = 'rgba(28, 16, 10, 0.24)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 3, 14, 6, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tieColor;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      for (const s of [-1, 1]) {
        const reach = s > 0 ? 1.06 : 0.88;
        // Loop
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + s * 15 * reach, ry - 10, rx + s * 14 * reach, ry + 2);
        ctx.quadraticCurveTo(rx + s * 8 * reach, ry + 7, rx, ry);
        ctx.fill();
        ctx.stroke();
        // Loop fold crease & highlight
        ctx.strokeStyle = 'rgba(42, 24, 16, 0.24)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(rx + s * 3, ry);
        ctx.lineTo(rx + s * 10 * reach, ry - 1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
        ctx.beginPath();
        ctx.moveTo(rx + s * 4, ry - 3.5);
        ctx.quadraticCurveTo(rx + s * 9 * reach, ry - 5.5, rx + s * 11 * reach, ry - 2);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.85;
        // Flowing ribbon tail with swallowtail notch
        ctx.beginPath();
        ctx.moveTo(rx, ry + 1);
        ctx.quadraticCurveTo(rx + s * 5 * reach, ry + 10, rx + s * 8 * reach, ry + 19);
        ctx.lineTo(rx + s * 4.2 * reach, ry + 15.8);
        ctx.lineTo(rx + s * 1.5 * reach, ry + 18.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.roundRect(rx - 3.8, ry - 3.4, 7.6, 6.8, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  if (isFront) {
    drawAttachments();
  }

  // Main scalp hair drape following the spherical head dome + 3/4 rear silhouette turn (-X full, +X tucked, hemCx shifted)
  const neckW = m.neckHalfW + (hasHat ? 2.2 : 3.8);
  const cR = cheekW * rScale;
  const cL = cheekW * lScale;
  const nR = neckW * rScale;
  const nL = neckW * lScale;
  const bR = baseW * rScale;
  const bL = baseW * lScale;
  const domePeakX = isFront ? 0 : rearCx * 0.38;

  const traceCap = () => {
    ctx.beginPath();
    if (style === 'short_crop') {
      const hemY = m.neckLocalY - 1;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.76, topY - 1, cR * 1.03, topY + 16, cR * 0.98, m.faceLocalY + 5);
      ctx.quadraticCurveTo(nR * 0.92, hemY + 4, hemCx + nR * 0.56, hemY + 3);
      ctx.quadraticCurveTo(hemCx, hemY + 8, hemCx - nL * 0.42, hemY + 3);
      ctx.quadraticCurveTo(-nL * 0.92, hemY + 5, -cL * 0.98, m.faceLocalY + 7);
      ctx.bezierCurveTo(-cL * 1.03, topY + 16, -cL * 0.76, topY - 1, domePeakX, topY);
    } else if (style === 'wavy_shoulder') {
      const hemY = m.chestLocalY + 18;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.78, topY - 1, cR * 1.04, topY + 20, nR * 1.08, m.neckLocalY + 1);
      ctx.bezierCurveTo(bR * 1.04, hemY - 18, bR * 1.12, hemY - 2, bR * 0.78, hemY + 7);
      ctx.quadraticCurveTo(hemCx + bR * 0.62, hemY + 14, hemCx + bR * 0.32, hemY + 5);
      ctx.quadraticCurveTo(hemCx, hemY + 14, hemCx - bL * 0.28, hemY + 5);
      ctx.quadraticCurveTo(-bL * 0.54, hemY + 14, -bL * 0.78, hemY + 8);
      ctx.bezierCurveTo(-bL * 1.12, hemY - 2, -bL * 1.04, hemY - 18, -nL * 1.08, m.neckLocalY + 2);
      ctx.bezierCurveTo(-cL * 1.04, topY + 20, -cL * 0.78, topY - 1, domePeakX, topY);
    } else if (style === 'curly_cloud') {
      const hemY = m.neckLocalY + 12;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.65, topY - 3, cR * 1.08, topY + 10, cR * 1.06, topY + 25);
      ctx.arc(cR * 0.94, hemY - 12, 10.5, -0.4, 1.4);
      ctx.arc(hemCx + nR * 0.8, hemY + 3, 10.0, -0.2, Math.PI * 0.85);
      ctx.arc(hemCx, hemY + 7, 11.5, 0.1, Math.PI * 0.9);
      ctx.arc(-nL * 0.68, hemY + 3, 10.8, 0.15, Math.PI + 0.2);
      ctx.arc(-cL * 0.94, hemY - 12, 11.8, Math.PI * 0.6, Math.PI * 1.4);
      ctx.bezierCurveTo(-cL * 1.08, topY + 10, -cL * 0.65, topY - 3, domePeakX, topY);
    } else if (style === 'wolf_cut') {
      const hemY = m.chestLocalY + 22;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.78, topY - 1, cR * 1.08, topY + 18, cR * 1.12, m.faceLocalY + 11);
      ctx.quadraticCurveTo(cR * 1.04, m.faceLocalY + 19, nR * 0.98, m.neckLocalY + 3);
      ctx.quadraticCurveTo(bR * 1.12, hemY - 10, bR * 1.04, hemY + 1);
      ctx.quadraticCurveTo(hemCx + bR * 0.88, hemY + 2, hemCx + bR * 0.70, hemY - 8);
      ctx.quadraticCurveTo(hemCx + bR * 0.50, hemY + 12, hemCx + bR * 0.26, hemY + 10);
      ctx.quadraticCurveTo(hemCx, hemY + 2, hemCx - bL * 0.24, hemY + 10);
      ctx.quadraticCurveTo(-bL * 0.52, hemY + 12, -bL * 0.64, hemY - 8);
      ctx.quadraticCurveTo(-bL * 0.78, hemY + 2, -bL * 1.04, hemY + 2);
      ctx.quadraticCurveTo(-bL * 1.12, hemY - 10, -nL * 0.98, m.neckLocalY + 4);
      ctx.quadraticCurveTo(-cL * 1.04, m.faceLocalY + 20, -cL * 1.12, m.faceLocalY + 12);
      ctx.bezierCurveTo(-cL * 1.08, topY + 18, -cL * 0.78, topY - 1, domePeakX, topY);
    } else if (style === 'half_up_ribbon') {
      const hemY = m.bottomLocalY - 16;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.76, topY - 1, cR * 1.02, topY + 22, nR * 1.06, m.neckLocalY + 1);
      ctx.bezierCurveTo(bR * 1.04, m.chestLocalY + 20, bR * 1.03, hemY - 8, bR * 0.92, hemY + 1);
      ctx.quadraticCurveTo(hemCx + bR * 0.55, hemY + 13, hemCx, hemY + 10);
      ctx.quadraticCurveTo(-bL * 0.54, hemY + 13, -bL * 0.92, hemY + 2);
      ctx.bezierCurveTo(-bL * 1.03, hemY - 8, -bL * 1.04, m.chestLocalY + 20, -nL * 1.06, m.neckLocalY + 2);
      ctx.bezierCurveTo(-cL * 1.02, topY + 22, -cL * 0.76, topY - 1, domePeakX, topY);
    } else {
      const hemY = m.neckLocalY + 7;
      ctx.moveTo(domePeakX, topY);
      ctx.bezierCurveTo(cR * 0.76, topY - 1, cR * 1.02, topY + 18, cR * 0.98, m.faceLocalY + 8);
      ctx.quadraticCurveTo(nR * 1.0, hemY + 5, hemCx + nR * 0.54, hemY + 9);
      ctx.quadraticCurveTo(hemCx, hemY + 11, hemCx - nL * 0.42, hemY + 9);
      ctx.quadraticCurveTo(-nL * 1.0, hemY + 6, -cL * 0.98, m.faceLocalY + 9);
      ctx.bezierCurveTo(-cL * 1.02, topY + 18, -cL * 0.76, topY - 1, domePeakX, topY);
    }
    ctx.closePath();
  };

  ctx.fillStyle = grad;
  traceCap();
  ctx.fill();

  ctx.save();
  ctx.clip();
  h.applyPattern(ctx, 'felted_wool', finish);
  const hairEndY =
    style === 'half_up_ribbon'
      ? m.bottomLocalY - 14
      : style === 'wolf_cut'
        ? m.chestLocalY + 24
        : style === 'wavy_shoulder'
          ? m.chestLocalY + 20
          : m.faceLocalY + 28;
  drawHairSheenAndStrands(ctx, {
    hairHex,
    topY,
    endY: hairEndY,
    halfW: style === 'wavy_shoulder' || style === 'half_up_ribbon' ? baseW : cheekW,
    isFront,
    hasHat,
    cx: isFront ? 3 : rearCx,
    waveAmp: style === 'wavy_shoulder' ? 4.5 : style === 'curly_cloud' ? 5.2 : 0,
    shadeHex: h.shadeHex,
  });
  if (style === 'curly_cloud' && !isFront) {
    ctx.strokeStyle = 'rgba(42, 24, 16, 0.24)';
    ctx.lineWidth = 1.4;
    for (const [cx, cy, cr] of [
      [rearCx - cheekW * 0.42, m.faceLocalY + 4, 6.4],
      [rearCx + cheekW * 0.54, m.faceLocalY + 8, 6.4],
      [rearCx - 2, m.faceLocalY + 18, 7.2],
      [rearCx - cheekW * 0.28, m.faceLocalY - 14, 5.5],
      [rearCx + cheekW * 0.42, m.faceLocalY - 12, 4.8],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0.35, Math.PI * 1.45);
      ctx.stroke();
    }
  } else if (style === 'wolf_cut' && !isFront) {
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.24)';
    ctx.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      const k = s < 0 ? lScale : rScale;
      ctx.beginPath();
      ctx.moveTo(s * cheekW * k * 0.85, m.faceLocalY + 4);
      ctx.lineTo(s * cheekW * k * 1.02, m.faceLocalY + 15);
      ctx.stroke();
    }
  }
  ctx.restore();

  traceCap();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.stroke();

  if (!isFront) {
    drawAttachments();
  }

  return true;
}

export interface ExtendedGarmentArgs {
  ctx: CanvasRenderingContext2D;
  style: GarmentStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  pattern: VectorPatternId;
  woolHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export function drawExtendedGarment(a: ExtendedGarmentArgs): boolean {
  const { ctx, style, m, colorHex, pattern, woolHex, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<GarmentStyleId>([
    'vest_layer',
    'sweater_vest',
    'pinafore_dress',
    'pleated_skirt_top',
    'sailor_collar',
    'henley_top',
    'bomber_jacket',
    'denim_jacket',
    'trench_coat',
    'kimono_wrap',
    'flannel_shirt',
    'polo_shirt',
    'fleece_pullover',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const collarY = m.chestLocalY - 7 + (isFront ? 0 : -1.5);
  const collarDrop = isFront ? 9.5 : -3.8;
  const cx = isFront ? 8.5 : -10.5;
  const hemY = m.bottomLocalY + 5;
  const collarHalfW = h.halfWidthAtY(m, collarY) + 1.5;

  const clipDrawBase = (fillHex: string, customCollarDrop = collarDrop) => {
    const grad = ctx.createLinearGradient(-m.baseHalfW, collarY, m.baseHalfW, hemY);
    grad.addColorStop(0, h.shadeHex(fillHex, -22));
    grad.addColorStop(0.32, h.shadeHex(fillHex, 6));
    grad.addColorStop(isFront ? 0.62 : 0.44, h.shadeHex(fillHex, 15));
    grad.addColorStop(1, h.shadeHex(fillHex, -25));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 8, collarY);
    ctx.quadraticCurveTo(cx, collarY + customCollarDrop, m.baseHalfW + 8, collarY);
    ctx.lineTo(m.baseHalfW + 8, hemY);
    ctx.lineTo(-m.baseHalfW - 8, hemY);
    ctx.closePath();
    ctx.fill();
    h.applyPattern(ctx, pattern, finish);
  };

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();

  // Cream under-shirt layer for vests, pinafore, denim/bomber/trench open fronts
  const hasUnderShirt =
    style === 'vest_layer' ||
    style === 'sweater_vest' ||
    style === 'pinafore_dress' ||
    style === 'denim_jacket' ||
    style === 'bomber_jacket' ||
    style === 'trench_coat';
  const shirtHex = isGrey ? '#DFE3E7' : '#F4ECE0';

  if (hasUnderShirt) {
    clipDrawBase(shirtHex);
    ctx.fillStyle = h.shadeHex(colorHex, 0);
  } else {
    clipDrawBase(colorHex);
  }

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'vest_layer' || style === 'sweater_vest') {
    const grad = ctx.createLinearGradient(-m.baseHalfW, collarY, m.baseHalfW, hemY);
    grad.addColorStop(0, h.shadeHex(colorHex, -20));
    grad.addColorStop(isFront ? 0.55 : 0.36, h.shadeHex(colorHex, 12));
    grad.addColorStop(1, h.shadeHex(colorHex, -24));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 6, collarY + 1);
    ctx.quadraticCurveTo(cx, collarY + (isFront ? 4.5 : -3.0), m.baseHalfW + 6, collarY + 1);
    ctx.lineTo(m.baseHalfW + 6, hemY - 12);
    ctx.quadraticCurveTo(cx, hemY - 12 + (isFront ? 4.5 : -3.2), -m.baseHalfW - 6, hemY - 12);
    ctx.closePath();
    ctx.fill();
    h.applyPattern(ctx, pattern, finish);

    if (style === 'vest_layer') {
      // Quilted diamond baffles + puffy center highlight dots
      ctx.strokeStyle = 'rgba(42, 26, 18, 0.2)';
      ctx.lineWidth = 1.25;
      for (let x = -m.baseHalfW; x <= m.baseHalfW; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x - 20, collarY);
        ctx.lineTo(x + 26, hemY - 10);
        ctx.moveTo(x + 20, collarY);
        ctx.lineTo(x - 26, hemY - 10);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 248, 232, 0.14)';
      for (let x = -m.baseHalfW + 8; x <= m.baseHalfW - 8; x += 16) {
        for (let y = collarY + 12; y <= hemY - 22; y += 16) {
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (isFront) {
        // Side snap welt pockets
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cx - 22, hemY - 28);
        ctx.lineTo(cx - 12, hemY - 26);
        ctx.moveTo(cx + 12, hemY - 26);
        ctx.lineTo(cx + 22, hemY - 28);
        ctx.stroke();
      }
    } else if (isFront) {
      // Argyle center diamond motif + stitched crisscross yarn
      ctx.fillStyle = h.shadeHex(colorHex, -26);
      ctx.beginPath();
      ctx.moveTo(cx, collarY + 24);
      ctx.lineTo(cx + 12, collarY + 38);
      ctx.lineTo(cx, collarY + 52);
      ctx.lineTo(cx - 12, collarY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.setLineDash([2.0, 2.2]);
      ctx.strokeStyle = 'rgba(255, 244, 224, 0.45)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cx - 14, collarY + 20);
      ctx.lineTo(cx + 14, collarY + 56);
      ctx.moveTo(cx + 14, collarY + 20);
      ctx.lineTo(cx - 14, collarY + 56);
      ctx.stroke();
      ctx.restore();
    }

    // V-neck collar cutout revealing under-shirt
    if (isFront) {
      ctx.fillStyle = shirtHex;
      ctx.beginPath();
      ctx.moveTo(cx - 12, collarY - 1);
      ctx.lineTo(cx + 12, collarY - 1);
      ctx.lineTo(cx, collarY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.8;
      ctx.stroke();
    }
    // Lower waist rib trim curving cleanly in 3/4
    const hemDrop = isFront ? 4.5 : -3.2;
    ctx.fillStyle = h.shadeHex(colorHex, -16);
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 6, hemY - 16);
    ctx.quadraticCurveTo(cx, hemY - 16 + hemDrop, m.baseHalfW + 6, hemY - 16);
    ctx.lineTo(m.baseHalfW + 6, hemY - 9);
    ctx.quadraticCurveTo(cx, hemY - 9 + hemDrop, -m.baseHalfW - 6, hemY - 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.stroke();
  } else if (style === 'pinafore_dress') {
    // Full skirt + chest bib over cream blouse
    const skirtY = m.chestLocalY + 18;
    const strapExitY = m.chestLocalY - 11;
    const edgeW = h.halfWidthAtY(m, strapExitY) + 5;
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 6, skirtY);
    ctx.quadraticCurveTo(cx, skirtY + (isFront ? 5 : -3), m.baseHalfW + 6, skirtY);
    ctx.lineTo(m.baseHalfW + 6, hemY);
    ctx.lineTo(-m.baseHalfW - 6, hemY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front bib or rear crossed straps
    if (isFront) {
      ctx.beginPath();
      ctx.roundRect(cx - 18, m.chestLocalY + 2, 36, 22, 4);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(cx + s * 14, m.chestLocalY + 4);
        ctx.lineTo(s * edgeW, strapExitY);
        ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 4.2;
        ctx.stroke();
      }
      // Wooden buttons
      ctx.fillStyle = isGrey ? '#8A929A' : '#E3B261';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + s * 13, m.chestLocalY + 6, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (const s of [-1, 1]) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(cx - s * 15, skirtY + 2);
        ctx.lineTo(s * edgeW, strapExitY);
        ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 4.2;
        ctx.stroke();
      }
    }
  } else if (style === 'pleated_skirt_top') {
    const waistY = m.chestLocalY + 22;
    const sashDrop = isFront ? 5.0 : -3.0;
    ctx.strokeStyle = 'rgba(42, 26, 18, 0.28)';
    ctx.lineWidth = 1.6;
    for (let px = -m.baseHalfW + 8; px <= m.baseHalfW - 8; px += 11) {
      ctx.beginPath();
      ctx.moveTo(px, waistY + 2);
      ctx.lineTo(px * 1.12, hemY);
      ctx.stroke();
    }
    // Curved 3/4 waist sash belt
    ctx.fillStyle = h.shadeHex(colorHex, -26);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 6, waistY - 3.5);
    ctx.quadraticCurveTo(cx, waistY - 3.5 + sashDrop, m.baseHalfW + 6, waistY - 3.5);
    ctx.lineTo(m.baseHalfW + 6, waistY + 4.0);
    ctx.quadraticCurveTo(cx, waistY + 4.0 + sashDrop, -m.baseHalfW - 6, waistY + 4.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'sailor_collar') {
    // Classic sailor collar: deep V flap front, crisp square flap back
    ctx.fillStyle = isGrey ? '#E6E9EC' : '#F4ECE0';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.8;
    if (isFront) {
      ctx.beginPath();
      ctx.moveTo(-collarHalfW, collarY);
      ctx.lineTo(collarHalfW, collarY);
      ctx.lineTo(cx, collarY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sailor tie knot
      ctx.fillStyle = isGrey ? '#687078' : '#C85242';
      ctx.beginPath();
      ctx.moveTo(cx, collarY + 14);
      ctx.lineTo(cx + 6, collarY + 32);
      ctx.lineTo(cx, collarY + 28);
      ctx.lineTo(cx - 6, collarY + 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Rear 3/4 sailor flap skewed cleanly toward camera-back spine (cx)
      const lx = Math.max(-collarHalfW * 0.92, cx - collarHalfW * 0.78);
      const rx = Math.min(collarHalfW * 0.92, cx + collarHalfW * 0.66);
      ctx.beginPath();
      ctx.moveTo(lx, collarY + 1);
      ctx.quadraticCurveTo(cx, collarY - 3.2, rx, collarY + 1);
      ctx.lineTo(rx - 2, collarY + 22);
      ctx.quadraticCurveTo(cx, collarY + 18.5, lx + 2, collarY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(lx + 4, collarY + 18);
      ctx.quadraticCurveTo(cx, collarY + 15, rx - 4, collarY + 18);
      ctx.stroke();
    }
  } else if (style === 'henley_top' || style === 'polo_shirt') {
    if (isFront) {
      // Center button placket
      ctx.fillStyle = h.shadeHex(colorHex, -18);
      ctx.beginPath();
      ctx.roundRect(cx - 4.5, collarY + 4, 9, 24, 3);
      ctx.fill();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.7;
      ctx.stroke();
      for (const by of [collarY + 11, collarY + 19]) {
        ctx.fillStyle = '#F5EBDC';
        ctx.beginPath();
        ctx.arc(cx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (style === 'polo_shirt') {
        ctx.fillStyle = h.shadeHex(colorHex, 18);
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, collarY + 9);
          ctx.lineTo(cx + s * 15, collarY + 1);
          ctx.lineTo(cx + s * 11, collarY + 13);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  } else if (style === 'bomber_jacket' || style === 'denim_jacket' || style === 'trench_coat') {
    // Open jacket panels wrapping fully around back
    const gap = isFront ? (style === 'trench_coat' ? 4 : 9) : 0;
    const panelFill = colorHex;
    ctx.fillStyle = panelFill;
    if (isFront) {
      // Left & right front panels
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * gap, collarY + 2);
        ctx.lineTo(s * (m.baseHalfW + 8), collarY);
        ctx.lineTo(s * (m.baseHalfW + 8), hemY);
        ctx.lineTo(cx + s * gap, hemY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.8;
        ctx.stroke();
      }
      if (style === 'denim_jacket') {
        // Chest flap pockets, brass rivets & classic amber contrast topstitching
        ctx.save();
        ctx.setLineDash([2.0, 2.0]);
        ctx.strokeStyle = isGrey ? 'rgba(230,235,240,0.4)' : 'rgba(232, 182, 92, 0.6)';
        ctx.lineWidth = 1.0;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + s * (gap + 3), collarY + 4);
          ctx.lineTo(cx + s * (gap + 3), hemY - 4);
          ctx.stroke();
        }
        ctx.restore();
        for (const s of [-1, 1]) {
          ctx.fillStyle = h.shadeHex(colorHex, 10);
          ctx.fillRect(cx + s * 15 - 6.5, m.chestLocalY + 14, 13, 9);
          ctx.strokeRect(cx + s * 15 - 6.5, m.chestLocalY + 14, 13, 9);
          // Pointed flap & brass stud
          ctx.fillStyle = h.shadeHex(colorHex, 16);
          ctx.beginPath();
          ctx.moveTo(cx + s * 15 - 6.5, m.chestLocalY + 14);
          ctx.lineTo(cx + s * 15 + 6.5, m.chestLocalY + 14);
          ctx.lineTo(cx + s * 15, m.chestLocalY + 19.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isGrey ? '#D2D8DE' : '#E5B869';
          ctx.beginPath();
          ctx.arc(cx + s * 15, m.chestLocalY + 16.5, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (style === 'trench_coat') {
        // Double-breasted tortoiseshell buttons + curved 3/4 belted waist + storm flap
        const beltY = m.chestLocalY + 28;
        const beltDrop = 4.5;
        ctx.fillStyle = h.shadeHex(colorHex, -22);
        ctx.beginPath();
        ctx.moveTo(-m.baseHalfW - 6, beltY);
        ctx.quadraticCurveTo(cx, beltY + beltDrop, m.baseHalfW + 6, beltY);
        ctx.lineTo(m.baseHalfW + 6, beltY + 7.5);
        ctx.quadraticCurveTo(cx, beltY + 7.5 + beltDrop, -m.baseHalfW - 6, beltY + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isGrey ? '#687078' : '#C99848';
        ctx.beginPath();
        ctx.roundRect(cx - 5, beltY + beltDrop * 0.45 - 1, 10, 9.5, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isGrey ? '#586068' : '#5E3A24';
        for (const s of [-1, 1]) {
          for (const by of [m.chestLocalY + 12, m.chestLocalY + 22, beltY + 18]) {
            ctx.beginPath();
            ctx.arc(cx + s * 9.5, by, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW - 8, collarY);
      ctx.lineTo(m.baseHalfW + 8, collarY);
      ctx.lineTo(m.baseHalfW + 8, hemY);
      ctx.lineTo(-m.baseHalfW - 8, hemY);
      ctx.closePath();
      ctx.fill();
      // Back yoke seam + box pleat
      ctx.strokeStyle = 'rgba(42, 26, 18, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW, collarY + 18);
      ctx.quadraticCurveTo(cx, collarY + 13, m.baseHalfW, collarY + 18);
      ctx.moveTo(cx, collarY + 15);
      ctx.lineTo(cx, hemY - 6);
      ctx.stroke();
      if (style === 'trench_coat') {
        const beltY = m.chestLocalY + 28;
        ctx.fillStyle = h.shadeHex(colorHex, -22);
        ctx.beginPath();
        ctx.moveTo(-m.baseHalfW - 6, beltY);
        ctx.quadraticCurveTo(cx, beltY - 3.2, m.baseHalfW + 6, beltY);
        ctx.lineTo(m.baseHalfW + 6, beltY + 7.5);
        ctx.quadraticCurveTo(cx, beltY + 4.3, -m.baseHalfW - 6, beltY + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.72;
        ctx.stroke();
        // Rear storm flap button
        ctx.fillStyle = isGrey ? '#586068' : '#5E3A24';
        ctx.beginPath();
        ctx.arc(cx, collarY + 17, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Curved 3/4 rib hem band with vertical rib ticks for bomber
    if (style === 'bomber_jacket') {
      const ribDrop = isFront ? 4.5 : -2.5;
      ctx.fillStyle = h.shadeHex(colorHex, -32);
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW - 6, hemY - 11);
      ctx.quadraticCurveTo(cx, hemY - 11 + ribDrop, m.baseHalfW + 6, hemY - 11);
      ctx.lineTo(m.baseHalfW + 6, hemY + 2);
      ctx.lineTo(-m.baseHalfW - 6, hemY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 224, 0.24)';
      ctx.lineWidth = 1.0;
      for (const f of [-0.82, -0.52, -0.22, 0.1, 0.45, 0.76]) {
        const rx = cx * 0.55 + f * m.baseHalfW * (f > 0 && !isFront ? 0.82 : 0.96);
        ctx.beginPath();
        ctx.moveTo(rx, hemY - 10 + (isFront ? 2 : -2));
        ctx.lineTo(rx, hemY);
        ctx.stroke();
      }
    }
  } else if (style === 'kimono_wrap') {
    if (isFront) {
      ctx.strokeStyle = h.shadeHex(colorHex, 28);
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-collarHalfW * 0.45, collarY + 2);
      ctx.lineTo(cx + 12, m.chestLocalY + 30);
      ctx.stroke();
      ctx.strokeStyle = h.shadeHex(colorHex, -24);
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(collarHalfW * 0.55, collarY + 2);
      ctx.lineTo(cx - 10, m.chestLocalY + 34);
      ctx.stroke();
    }
    // Wide curved 3/4 obi sash wrapping all around
    const obiY = m.chestLocalY + 28;
    const obiDrop = isFront ? 5.0 : -3.4;
    ctx.fillStyle = isGrey ? '#687078' : '#C8924C';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 6, obiY);
    ctx.quadraticCurveTo(cx, obiY + obiDrop, m.baseHalfW + 6, obiY);
    ctx.lineTo(m.baseHalfW + 6, obiY + 12);
    ctx.quadraticCurveTo(cx, obiY + 12 + obiDrop, -m.baseHalfW - 6, obiY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'flannel_shirt') {
    // Cozy 3/4 curved plaid cross-bars
    ctx.fillStyle = 'rgba(24, 14, 10, 0.22)';
    for (const f of [-0.72, -0.34, 0.04, 0.42, 0.78]) {
      const x = cx * 0.4 + f * m.baseHalfW * (f > 0 && !isFront ? 0.8 : 0.96);
      ctx.fillRect(x, collarY, 4.5, hemY - collarY);
    }
    ctx.strokeStyle = 'rgba(24, 14, 10, 0.22)';
    ctx.lineWidth = 5.0;
    const pDrop = isFront ? 5.0 : -3.4;
    for (let y = collarY + 10; y <= hemY; y += 18) {
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW - 6, y);
      ctx.quadraticCurveTo(cx, y + pDrop, m.baseHalfW + 6, y);
      ctx.stroke();
    }
  } else if (style === 'fleece_pullover') {
    // Cozy high sherpa collar curving cleanly with 3/4 perspective
    const fDrop = isFront ? 5.5 : -3.5;
    ctx.fillStyle = h.shadeHex(colorHex, -14);
    ctx.beginPath();
    ctx.moveTo(-collarHalfW, collarY - 4);
    ctx.quadraticCurveTo(cx, collarY - 4 + fDrop, collarHalfW, collarY - 4);
    ctx.lineTo(collarHalfW, collarY + 6.5);
    ctx.quadraticCurveTo(cx, collarY + 6.5 + fDrop, -collarHalfW, collarY + 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx, collarY + 5);
      ctx.lineTo(cx, collarY + 24);
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#7B838B' : '#C85A38';
      ctx.fillRect(cx - 2.2, collarY + 18, 4.4, 6);
    }
  }

  // Collar contour line separating wool face from garment cleanly
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.beginPath();
  ctx.moveTo(-collarHalfW - 4, collarY);
  ctx.quadraticCurveTo(cx, collarY + collarDrop, collarHalfW + 4, collarY);
  ctx.stroke();

  void woolHex;
  ctx.restore();

  // Re-stroke capsule outline cleanly over clipped garment edges
  h.traceCapsule(ctx, m);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.stroke();

  return true;
}

export interface ExtendedApronArgs {
  ctx: CanvasRenderingContext2D;
  style: ApronStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  pattern: VectorPatternId;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export function drawExtendedApron(a: ExtendedApronArgs): boolean {
  const { ctx, style, m, colorHex, pattern, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<ApronStyleId>([
    'half_bistro_apron',
    'crossback_pinafore',
    'baker_smock',
    'leather_work_apron',
    'frill_cafe_apron',
    'pocket_utility_apron',
    'double_strap_barista',
    'short_server_apron',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const isWaistOnly = style === 'half_bistro_apron' || style === 'short_server_apron';
  const waistY = m.chestLocalY + (style === 'half_bistro_apron' ? 16 : 20);
  const skirtBotY = style === 'short_server_apron' ? m.bottomLocalY - 12 : m.bottomLocalY + 5;
  const shoulderExitY = m.chestLocalY - 13;
  const shoulderEdgeHW = h.halfWidthAtY(m, shoulderExitY) + 5;
  const cx = isFront ? 5.5 : -10.5;

  const apronGrad = ctx.createLinearGradient(-m.baseHalfW, waistY, m.baseHalfW, skirtBotY);
  apronGrad.addColorStop(0, h.shadeHex(colorHex, -20));
  apronGrad.addColorStop(isFront ? 0.45 : 0.34, h.shadeHex(colorHex, 8));
  apronGrad.addColorStop(1, h.shadeHex(colorHex, -24));

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();

  // Full wrap-around skirt (closed back-to-front with subtle rear overlap seam!)
  ctx.fillStyle = apronGrad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.9;
  ctx.beginPath();
  ctx.moveTo(-m.baseHalfW - 6, waistY);
  ctx.quadraticCurveTo(cx, waistY + (isFront ? 5 : -3.4), m.baseHalfW + 6, waistY);
  ctx.lineTo(m.baseHalfW + 6, skirtBotY);
  ctx.lineTo(-m.baseHalfW - 6, skirtBotY);
  ctx.closePath();
  ctx.fill();
  h.applyPattern(ctx, pattern, finish);
  ctx.stroke();

  if (style === 'frill_cafe_apron') {
    // Scalloped hem ruffle wrapping both front & back along 3/4 hem curve
    ctx.fillStyle = isGrey ? '#E6E9EC' : '#F6EEE2';
    ctx.beginPath();
    const ryBase = skirtBotY - 10;
    for (let sx = -m.baseHalfW; sx <= m.baseHalfW + 12; sx += 12) {
      const t = (sx - cx * 0.5) / Math.max(1, m.baseHalfW);
      const ry = ryBase + (isFront ? (1 - t * t) * 3 : -(1 - t * t) * 2.5);
      ctx.arc(sx, ry, 6.2, 0, Math.PI);
    }
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.stroke();
  }

  if (!isWaistOnly) {
    if (isFront) {
      // Front bib chest panel
      const bibTopY = m.chestLocalY - (style === 'baker_smock' ? 2 : 0);
      const bibW = style === 'baker_smock' ? 28 : 22;
      ctx.fillStyle = apronGrad;
      ctx.beginPath();
      ctx.roundRect(cx - bibW, bibTopY, bibW * 2, waistY - bibTopY + 8, [6, 6, 2, 2]);
      ctx.fill();
      h.applyPattern(ctx, pattern, finish);
      ctx.stroke();

      // Continuous shoulder straps running past outer silhouette edge
      for (const s of [-1, 1]) {
        const strapW = style === 'crossback_pinafore' ? 8.2 : style === 'double_strap_barista' ? 4.4 : 5.6;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = strapW + 2.8;
        ctx.beginPath();
        ctx.moveTo(cx + s * (bibW - 5), bibTopY + 3);
        ctx.lineTo(s * shoulderEdgeHW, shoulderExitY);
        ctx.stroke();
        ctx.strokeStyle = style === 'leather_work_apron' ? '#5E3824' : colorHex;
        ctx.lineWidth = strapW;
        ctx.stroke();

        if (style === 'double_strap_barista') {
          // Brass buckle grommet
          ctx.fillStyle = isGrey ? '#9DA5AD' : '#E3B261';
          ctx.beginPath();
          ctx.arc(cx + s * (bibW - 5), bibTopY + 4, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Utility / Leather / Baker front pockets with dashed stitching & tucked prop pen
      ctx.fillStyle = h.shadeHex(colorHex, -12);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.78;
      if (style === 'pocket_utility_apron') {
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.roundRect(cx + s * 13 - 9, waistY + 10, 18, 17, 3.5);
          ctx.fill();
          ctx.stroke();
          // Pen tucked in left utility pocket
          if (s < 0) {
            ctx.fillStyle = isGrey ? '#687078' : '#C85E3E';
            ctx.fillRect(cx - 17, waistY + 4, 3.2, 7.5);
            ctx.strokeRect(cx - 17, waistY + 4, 3.2, 7.5);
            ctx.fillStyle = h.shadeHex(colorHex, -12);
          }
        }
      } else {
        ctx.beginPath();
        ctx.roundRect(cx - 12, waistY + 10, 24, 16, 4);
        ctx.fill();
        ctx.stroke();
        // Dashed pocket topstitch
        ctx.save();
        ctx.setLineDash([1.8, 2.0]);
        ctx.strokeStyle = 'rgba(255, 244, 224, 0.42)';
        ctx.lineWidth = 1.0;
        ctx.strokeRect(cx - 9.5, waistY + 12.2, 19, 11.4);
        ctx.restore();
      }
      if (style === 'leather_work_apron') {
        ctx.fillStyle = isGrey ? '#9DA5AD' : '#E3B261';
        for (const rx of [cx - 10, cx + 10]) {
          ctx.beginPath();
          ctx.arc(rx, waistY + 12, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 240, 0.7)';
          ctx.beginPath();
          ctx.arc(rx - 0.6, waistY + 11.4, 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isGrey ? '#9DA5AD' : '#E3B261';
        }
      }
    } else {
      // Rear crossed X-straps wrapping flush from waist seam to outer shoulder edges
      for (const s of [-1, 1]) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = style === 'crossback_pinafore' ? 9.8 : 7.6;
        ctx.beginPath();
        ctx.moveTo(cx - s * 15, waistY + 2);
        ctx.lineTo(s * shoulderEdgeHW, shoulderExitY);
        ctx.stroke();
        ctx.strokeStyle = style === 'leather_work_apron' ? '#5E3824' : colorHex;
        ctx.lineWidth = style === 'crossback_pinafore' ? 6.6 : 4.8;
        ctx.stroke();
      }
      // Subtle vertical center-back overlap fold seam beneath waist bow
      ctx.strokeStyle = 'rgba(42, 26, 18, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, waistY + 6);
      ctx.lineTo(cx, skirtBotY);
      ctx.stroke();
    }
  } else if (!isFront) {
    // Waist-only rear overlap seam
    ctx.strokeStyle = 'rgba(42, 26, 18, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, waistY + 5);
    ctx.lineTo(cx, skirtBotY);
    ctx.stroke();
  }

  // Curved 3/4 waist tie band wrapping smoothly across belly/back
  const bandDrop = isFront ? 5.0 : -3.4;
  ctx.fillStyle = h.shadeHex(colorHex, -16);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.72;
  ctx.beginPath();
  ctx.moveTo(-m.baseHalfW - 6, waistY - 2.5);
  ctx.quadraticCurveTo(cx, waistY - 2.5 + bandDrop, m.baseHalfW + 6, waistY - 2.5);
  ctx.lineTo(m.baseHalfW + 6, waistY + 3.7);
  ctx.quadraticCurveTo(cx, waistY + 3.7 + bandDrop, -m.baseHalfW - 6, waistY + 3.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear bow knot centered cleanly on NE/NW back
  if (!isFront) {
    ctx.fillStyle = h.shadeHex(colorHex, -8);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, waistY);
      ctx.quadraticCurveTo(cx + s * 14, waistY - 8, cx + s * 12, waistY + 2);
      ctx.quadraticCurveTo(cx + s * 7, waistY + 6, cx, waistY);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, waistY + 2);
      ctx.lineTo(cx + s * 8, waistY + 15);
      ctx.lineTo(cx + s * 2.5, waistY + 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, waistY + 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Re-stroke capsule border cleanly so outer ink stays razor sharp
  h.traceCapsule(ctx, m);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.stroke();

  return true;
}

export interface ExtendedScarfBagArgs {
  ctx: CanvasRenderingContext2D;
  style: ScarfOrBagStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export function drawExtendedScarfOrBag(a: ExtendedScarfBagArgs): boolean {
  const { ctx, style, m, colorHex, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<ScarfOrBagStyleId>([
    'chunky_infinity_scarf',
    'ribbon_bow_tie',
    'neckerchief',
    'lanyard_badge',
    'tote_bag',
    'mini_backpack',
    'messenger_bag',
    'camera_strap',
    'collar_bell_charm',
    'suspenders',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const neckY = m.neckLocalY + 2.5;
  const shoulderExitY = m.neckLocalY + 0.5;
  const shoulderEdgeHW = h.halfWidthAtY(m, shoulderExitY) + 3.6;
  const cx = isFront ? 5.5 : -10.0;

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'chunky_infinity_scarf') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    const grad = ctx.createLinearGradient(-m.midHalfW, neckY, m.midHalfW, neckY + 18);
    grad.addColorStop(0, h.shadeHex(colorHex, -20));
    grad.addColorStop(isFront ? 0.5 : 0.36, h.shadeHex(colorHex, 14));
    grad.addColorStop(1, h.shadeHex(colorHex, -22));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-m.midHalfW - 8, neckY - 4);
    ctx.quadraticCurveTo(cx, neckY + (isFront ? 6 : -4.5), m.midHalfW + 8, neckY - 4);
    ctx.lineTo(m.midHalfW + 8, neckY + 17);
    ctx.quadraticCurveTo(cx, neckY + (isFront ? 28 : 12.5), -m.midHalfW - 8, neckY + 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Chunky knit twist seams
    ctx.strokeStyle = 'rgba(42, 26, 18, 0.25)';
    ctx.lineWidth = 1.6;
    for (let x = -m.midHalfW; x <= m.midHalfW; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x - 4, neckY - 1);
      ctx.quadraticCurveTo(x + 4, neckY + 9, x - 3, neckY + 19);
      ctx.stroke();
    }
    ctx.restore();
    h.traceCapsule(ctx, m);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
  } else if (style === 'ribbon_bow_tie') {
    if (isFront) {
      ctx.fillStyle = colorHex;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, neckY + 8);
        ctx.quadraticCurveTo(cx + s * 16, neckY - 2, cx + s * 15, neckY + 10);
        ctx.quadraticCurveTo(cx + s * 10, neckY + 16, cx, neckY + 8);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, neckY + 8, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Rear neck ribbon band only (zero front bow leaking to back)
      ctx.save();
      h.traceCapsule(ctx, m);
      ctx.clip();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-m.midHalfW - 6, neckY + 2);
      ctx.quadraticCurveTo(cx, neckY - 3.5, m.midHalfW + 6, neckY + 2);
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
      h.traceCapsule(ctx, m);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW;
      ctx.stroke();
    }
  } else if (style === 'neckerchief') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.fillStyle = colorHex;
    if (isFront) {
      ctx.beginPath();
      ctx.moveTo(-m.midHalfW - 6, neckY);
      ctx.quadraticCurveTo(cx * 0.5, neckY + 7, m.midHalfW + 6, neckY);
      ctx.lineTo(m.midHalfW + 6, neckY + 8);
      ctx.lineTo(cx, neckY + 29);
      ctx.lineTo(-m.midHalfW - 6, neckY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-m.midHalfW - 6, neckY);
      ctx.quadraticCurveTo(cx, neckY - 4.2, m.midHalfW + 6, neckY);
      ctx.lineTo(m.midHalfW + 6, neckY + 7);
      ctx.quadraticCurveTo(cx, neckY + 2.8, -m.midHalfW - 6, neckY + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    h.traceCapsule(ctx, m);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
  } else if (style === 'lanyard_badge') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    if (isFront) {
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-16, neckY - 2);
      ctx.lineTo(cx, neckY + 26);
      ctx.lineTo(18, neckY - 2);
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#EAEEF1' : '#FAF4EB';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.72;
      ctx.beginPath();
      ctx.roundRect(cx - 8, neckY + 26, 16, 12, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = colorHex;
      ctx.fillRect(cx - 6, neckY + 28, 12, 3.2);
    } else {
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(-16, neckY - 1);
      ctx.quadraticCurveTo(cx, neckY - 4.5, 16, neckY - 1);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'tote_bag' || style === 'messenger_bag') {
    // Flip crossbody strap diagonal cleanly in BACK_34 so SE <-> NE stay 3D-continuous!
    const strapStartX = isFront ? -shoulderEdgeHW : shoulderEdgeHW;
    const strapEndX = isFront ? m.baseHalfW * 0.56 : -m.baseHalfW * 0.56;
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(strapStartX, shoulderExitY);
    ctx.quadraticCurveTo(cx * 0.55, m.chestLocalY + 14, strapEndX, m.chestLocalY + 26);
    ctx.stroke();
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 4.0;
    ctx.stroke();
    ctx.restore();
    h.traceCapsule(ctx, m);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();

    // Bag pouch at hip (plain panel on back view!)
    const bx = isFront ? m.baseHalfW * 0.52 : -m.baseHalfW * 0.52;
    const by = m.chestLocalY + 28;
    ctx.fillStyle = colorHex;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.85;
    if (style === 'tote_bag') {
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 4, 24, 26, 4);
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = isGrey ? '#8A929A' : '#C85A38';
        ctx.beginPath();
        ctx.arc(bx, by + 9, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.roundRect(bx - 15, by - 2, 30, 21, 5);
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = h.shadeHex(colorHex, -16);
        ctx.beginPath();
        ctx.roundRect(bx - 15, by - 2, 30, 11, [5, 5, 6, 6]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isGrey ? '#CFD4D9' : '#E3B261';
        ctx.beginPath();
        ctx.arc(bx, by + 8, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'mini_backpack') {
    if (isFront) {
      // Shoulder straps only on front view (pack rests behind body!)
      ctx.save();
      h.traceCapsule(ctx, m);
      ctx.clip();
      for (const s of [-1, 1]) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 7.2;
        ctx.beginPath();
        ctx.moveTo(s * shoulderEdgeHW, shoulderExitY);
        ctx.quadraticCurveTo(s * 24, m.chestLocalY + 12, s * 28, m.chestLocalY + 26);
        ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 4.4;
        ctx.stroke();
      }
      ctx.restore();
      h.traceCapsule(ctx, m);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW;
      ctx.stroke();
    } else {
      // Full plush backpack centered cleanly on NE/NW back!
      const bw = 24;
      const bh = 38;
      ctx.fillStyle = colorHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.92;
      ctx.beginPath();
      ctx.roundRect(cx - bw, m.chestLocalY + 2, bw * 2, bh, [10, 10, 8, 8]);
      ctx.fill();
      ctx.stroke();
      // Top flap + front pocket + zipper & stitching on backpack
      ctx.fillStyle = h.shadeHex(colorHex, -16);
      ctx.beginPath();
      ctx.roundRect(cx - 16, m.chestLocalY + 20, 32, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([1.8, 2.0]);
      ctx.strokeStyle = 'rgba(255, 244, 224, 0.36)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cx - 14, m.chestLocalY + 24.5);
      ctx.lineTo(cx + 14, m.chestLocalY + 24.5);
      ctx.stroke();
      ctx.restore();
      // Top carry loop handle
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, m.chestLocalY + 2, 5.2, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#CFD4D9' : '#E3B261';
      ctx.fillRect(cx - 4, m.chestLocalY + 18, 8, 4.5);
    }
  } else if (style === 'camera_strap') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.strokeStyle = isGrey ? '#687078' : '#7D5338';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    if (isFront) {
      ctx.moveTo(-18, neckY - 2);
      ctx.lineTo(cx, m.chestLocalY + 14);
      ctx.lineTo(18, neckY - 2);
    } else {
      ctx.moveTo(-18, neckY - 1);
      ctx.quadraticCurveTo(cx, neckY - 4.5, 18, neckY - 1);
    }
    ctx.stroke();
    ctx.restore();

    if (isFront) {
      // Vintage compact camera body with leatherette grip, shutter button, viewfinder & lens glass sheen
      ctx.fillStyle = colorHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.8;
      ctx.beginPath();
      ctx.roundRect(cx - 11.5, m.chestLocalY + 10, 23, 15.5, 3);
      ctx.fill();
      ctx.stroke();
      // Top silver plate & shutter button
      ctx.fillStyle = isGrey ? '#D6DADE' : '#DCE2E5';
      ctx.fillRect(cx - 10.5, m.chestLocalY + 10.5, 21, 4.0);
      ctx.fillStyle = isGrey ? '#687078' : '#C85E3E';
      ctx.fillRect(cx - 8, m.chestLocalY + 8.2, 3.6, 2.2);
      // Viewfinder window
      ctx.fillStyle = '#2A3136';
      ctx.fillRect(cx + 5.2, m.chestLocalY + 11.4, 3.6, 2.4);
      // Multi-ring lens & crisp glass glint
      ctx.fillStyle = '#CFD8DE';
      ctx.beginPath();
      ctx.arc(cx + 0.5, m.chestLocalY + 18, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#26343A';
      ctx.beginPath();
      ctx.arc(cx + 0.5, m.chestLocalY + 18, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(cx - 0.8, m.chestLocalY + 16.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'collar_bell_charm') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(-m.midHalfW - 6, neckY + 1);
    ctx.quadraticCurveTo(cx, neckY + (isFront ? 9 : -3.5), m.midHalfW + 6, neckY + 1);
    ctx.stroke();
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.restore();
    if (isFront) {
      ctx.fillStyle = isGrey ? '#D2D7DC' : '#E7B94C';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.72;
      ctx.beginPath();
      ctx.arc(cx, neckY + 9, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'suspenders') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    for (const s of [-1, 1]) {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 6.4;
      ctx.beginPath();
      if (isFront) {
        ctx.moveTo(s * shoulderEdgeHW, shoulderExitY);
        ctx.lineTo(s * 16, m.bottomLocalY - 4);
      } else {
        ctx.moveTo(s * shoulderEdgeHW, shoulderExitY);
        ctx.lineTo(cx, m.chestLocalY + 16);
        ctx.lineTo(s * 14, m.bottomLocalY - 4);
      }
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 3.8;
      ctx.stroke();
    }
    ctx.restore();
    h.traceCapsule(ctx, m);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
  }

  return true;
}

export function drawExtendedFace(
  ctx: CanvasRenderingContext2D,
  style: FaceStyleId,
  leftEyeX: number,
  rightEyeX: number,
  inkHex: string,
  finish: MannequinFinishId
): boolean {
  const known = new Set<FaceStyleId>([
    'wink_cheer',
    'sip_o',
    'blush_shy',
    'surprised_dot',
    'cat_smile',
    'grin_open',
    'focused_brows',
    'content_hum',
    'sparkle_eyes',
    'pout_cute',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const blushRx = style === 'blush_shy' ? 7.8 : 6.4;
  // Soft radial cheek blush with tiny specular highlight flecks
  for (const bx of [leftEyeX - 5, rightEyeX + 4.5]) {
    const bg = ctx.createRadialGradient(bx, 6.5, 0.5, bx, 6.5, blushRx);
    if (isGrey) {
      bg.addColorStop(0, 'rgba(130, 140, 148, 0.44)');
      bg.addColorStop(1, 'rgba(130, 140, 148, 0.04)');
    } else {
      bg.addColorStop(0, 'rgba(232, 128, 114, 0.64)');
      bg.addColorStop(1, 'rgba(229, 138, 122, 0.06)');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(bx, 6.5, blushRx, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (style === 'blush_shy' || style === 'sparkle_eyes') {
      ctx.strokeStyle = isGrey ? 'rgba(90,98,106,0.4)' : 'rgba(218, 102, 92, 0.48)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(bx - 2.4, 5.2);
      ctx.lineTo(bx - 1.4, 7.2);
      ctx.moveTo(bx + 1.2, 5.2);
      ctx.lineTo(bx + 2.2, 7.2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = inkHex;
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawDotEye = (ex: number, rx = 3.1, ry = 4.0) => {
    ctx.beginPath();
    ctx.ellipse(ex, -0.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle upper lash taper
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, -0.7, rx + 0.6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Double glossy catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 0.9, -2.0, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(ex + 1.05, 0.9, 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = inkHex;
  };

  if (style === 'wink_cheer') {
    drawDotEye(leftEyeX);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(rightEyeX, 0.5, 4.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-3.2, 5.8);
    ctx.quadraticCurveTo(1.2, 10.4, 5.4, 5.6);
    ctx.stroke();
  } else if (style === 'sip_o') {
    drawDotEye(leftEyeX);
    drawDotEye(rightEyeX);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(1, 7.2, 2.3, 2.8, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'blush_shy') {
    drawDotEye(leftEyeX, 2.8, 3.6);
    drawDotEye(rightEyeX, 2.8, 3.6);
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-2.5, 6.8);
    ctx.quadraticCurveTo(1, 8.8, 4.5, 6.8);
    ctx.stroke();
  } else if (style === 'surprised_dot') {
    drawDotEye(leftEyeX, 3.6, 4.6);
    drawDotEye(rightEyeX, 3.6, 4.6);
    ctx.fillStyle = isGrey ? '#687078' : '#B85A4B';
    ctx.beginPath();
    ctx.ellipse(1, 7.5, 2.8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'cat_smile') {
    drawDotEye(leftEyeX);
    drawDotEye(rightEyeX);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4.8, 6.0);
    ctx.quadraticCurveTo(-1.8, 9.6, 1, 6.4);
    ctx.quadraticCurveTo(3.8, 9.6, 6.8, 6.0);
    ctx.stroke();
  } else if (style === 'grin_open') {
    drawDotEye(leftEyeX);
    drawDotEye(rightEyeX);
    ctx.fillStyle = isGrey ? '#707880' : '#C8604A';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(1, 5.0, 5.4, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'focused_brows') {
    drawDotEye(leftEyeX, 2.8, 3.4);
    drawDotEye(rightEyeX, 2.8, 3.4);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 3.5, -6.2);
    ctx.lineTo(leftEyeX + 3.2, -4.8);
    ctx.moveTo(rightEyeX + 3.5, -6.2);
    ctx.lineTo(rightEyeX - 3.2, -4.8);
    ctx.moveTo(-2.8, 7.2);
    ctx.lineTo(4.6, 6.6);
    ctx.stroke();
  } else if (style === 'content_hum') {
    ctx.lineWidth = 2.3;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -0.5);
      ctx.lineTo(ex + 4, -0.5);
      ctx.stroke();
    }
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-2.8, 6.8);
    ctx.quadraticCurveTo(1, 9.5, 4.8, 6.2);
    ctx.stroke();
  } else if (style === 'sparkle_eyes') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.ellipse(ex, -0.5, 3.6, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF7DC';
      ctx.beginPath();
      ctx.arc(ex - 1.1, -2.2, 1.4, 0, Math.PI * 2);
      ctx.arc(ex + 1.2, 0.9, 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = inkHex;
    }
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-3.4, 5.8);
    ctx.quadraticCurveTo(1, 10.2, 5.4, 5.8);
    ctx.stroke();
  } else if (style === 'pout_cute') {
    drawDotEye(leftEyeX);
    drawDotEye(rightEyeX);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-2.8, 8.2);
    ctx.quadraticCurveTo(1, 5.8, 4.8, 8.2);
    ctx.stroke();
  }

  return true;
}

export function drawExtendedEyewear(
  ctx: CanvasRenderingContext2D,
  style: EyewearStyleId,
  leftEyeX: number,
  rightEyeX: number,
  eyeHex: string
): boolean {
  const known = new Set<EyewearStyleId>([
    'square_specs',
    'cat_eye_frames',
    'oval_wire',
    'monocle_brass',
    'sunglasses_wayfarer',
    'heart_frames',
    'reading_low',
  ]);
  if (!known.has(style)) return false;

  ctx.strokeStyle = eyeHex;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawTemples = (y: number) => {
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 8.4, y);
    ctx.lineTo(leftEyeX - 15.5, y - 0.6);
    ctx.moveTo(rightEyeX + 8.4, y);
    ctx.lineTo(rightEyeX + 14.5, y - 0.6);
    ctx.stroke();
    // Brass hinge rivets
    ctx.fillStyle = '#E5BC6E';
    ctx.beginPath();
    ctx.arc(leftEyeX - 8.1, y, 1.05, 0, Math.PI * 2);
    ctx.arc(rightEyeX + 8.1, y, 1.05, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawLensSheen = (ex: number, y: number, len = 4.4, alpha = 0.48) => {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - len * 0.72, y - len * 0.15);
    ctx.lineTo(ex - len * 0.1, y - len * 0.85);
    ctx.stroke();
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(ex - len * 0.3, y + len * 0.25);
    ctx.lineTo(ex + len * 0.35, y - len * 0.45);
    ctx.stroke();
    ctx.restore();
  };

  if (style === 'square_specs') {
    ctx.fillStyle = 'rgba(255, 252, 245, 0.24)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.roundRect(ex - 8.2, -6.4, 16.4, 12.0, 2.6);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.8, 4.6, 0.48);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 8.2, -1.6);
    ctx.lineTo(rightEyeX - 8.2, -1.6);
    ctx.stroke();
    drawTemples(-1.6);
  } else if (style === 'cat_eye_frames') {
    ctx.fillStyle = 'rgba(255, 248, 246, 0.24)';
    for (const s of [-1, 1]) {
      const ex = s < 0 ? leftEyeX : rightEyeX;
      ctx.beginPath();
      ctx.moveTo(ex - s * 7.2, -3.6);
      ctx.lineTo(ex + s * 9.6, -7.2);
      ctx.quadraticCurveTo(ex + s * 8.4, 5.2, ex - s * 0.5, 5.4);
      ctx.quadraticCurveTo(ex - s * 8.4, 5.0, ex - s * 7.2, -3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -1.0, 4.2, 0.5);
      // Corner jewel fleck on wing
      ctx.fillStyle = '#F3D28A';
      ctx.beginPath();
      ctx.arc(ex + s * 7.6, -5.6, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 246, 0.24)';
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 7.2, -2.0);
    ctx.lineTo(rightEyeX - 7.2, -2.0);
    ctx.stroke();
  } else if (style === 'oval_wire') {
    ctx.lineWidth = 1.45;
    ctx.fillStyle = 'rgba(255, 252, 245, 0.18)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.ellipse(ex, -0.4, 8.2, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.6, 4.2, 0.46);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 8.2, -0.6);
    ctx.quadraticCurveTo(0.8, -2.8, rightEyeX - 8.2, -0.6);
    ctx.stroke();
    // Nose pads
    ctx.fillStyle = 'rgba(255, 252, 240, 0.72)';
    ctx.beginPath();
    ctx.ellipse(leftEyeX + 7.2, 1.8, 1.1, 1.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(rightEyeX - 7.2, 1.8, 1.1, 1.6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    drawTemples(-0.6);
  } else if (style === 'monocle_brass') {
    ctx.fillStyle = 'rgba(255, 252, 240, 0.22)';
    ctx.beginPath();
    ctx.arc(rightEyeX, -0.4, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawLensSheen(rightEyeX, -0.4, 4.8, 0.56);
    // Inner brass bezel ring
    ctx.strokeStyle = 'rgba(229, 188, 110, 0.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(rightEyeX, -0.4, 6.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = eyeHex;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rightEyeX + 8.2, 1.0);
    ctx.quadraticCurveTo(rightEyeX + 12.2, 12, rightEyeX + 7, 20.5);
    ctx.stroke();
    // Tiny chain bead
    ctx.fillStyle = '#E5BC6E';
    ctx.beginPath();
    ctx.arc(rightEyeX + 7, 20.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'sunglasses_wayfarer') {
    ctx.fillStyle = 'rgba(34, 30, 36, 0.86)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.roundRect(ex - 8.6, -6.2, 17.2, 11.4, [2.2, 2.2, 5.2, 5.2]);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.6, 5.0, 0.34);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 8.4, -2.8);
    ctx.lineTo(rightEyeX - 8.4, -2.8);
    ctx.stroke();
    drawTemples(-2.8);
  } else if (style === 'heart_frames') {
    ctx.fillStyle = 'rgba(248, 200, 208, 0.32)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex, 6.2);
      ctx.bezierCurveTo(ex - 10, 0.2, ex - 8, -7.2, ex, -3.2);
      ctx.bezierCurveTo(ex + 8, -7.2, ex + 10, 0.2, ex, 6.2);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -1.0, 3.6, 0.5);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 6.8, -2.2);
    ctx.lineTo(rightEyeX - 6.8, -2.2);
    ctx.stroke();
  } else if (style === 'reading_low') {
    ctx.fillStyle = 'rgba(255, 252, 245, 0.24)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.roundRect(ex - 7.4, 0.5, 14.8, 7.6, [1.5, 1.5, 4.5, 4.5]);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, 3.8, 3.4, 0.45);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 7.4, 2.0);
    ctx.lineTo(rightEyeX - 7.4, 2.0);
    ctx.stroke();
    drawTemples(2.0);
  }

  return true;
}

export interface ExtendedHairFrontArgs {
  ctx: CanvasRenderingContext2D;
  style: HairFrontStyleId;
  m: CapsuleGeometryMetrics;
  hairHex: string;
  inkHex: string;
  inkW: number;
  hasHat: boolean;
  parallaxX: number;
  parallaxY: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export function drawExtendedHairFront(a: ExtendedHairFrontArgs): boolean {
  const { ctx, style, m, hairHex, inkHex, inkW, hasHat, parallaxX, parallaxY, finish, h } = a;
  const known = new Set<HairFrontStyleId>([
    'side_swept_long',
    'curtain_bangs',
    'wispy_blunt',
    'baby_bangs',
    'swept_back',
    'middle_part_wave',
    'curly_fringe',
    'ahoge_twin',
    'spiky_tuft',
    'asym_emo',
  ]);
  if (!known.has(style)) return false;

  const topY = m.crownLocalY - (hasHat ? 0.5 : 2.2);
  // Lifted above happy eye arcs & brows for clean expressive face readability
  const edgeY = m.faceLocalY - 10.8 + parallaxY;
  const domeW = h.halfWidthAtY(m, edgeY + 2) + (hasHat ? 1.8 : 3.2);
  const px = 5.5 + parallaxX * 0.85;

  const trace = () => {
    ctx.beginPath();
    if (style === 'ahoge_twin') {
      const cyOff = hasHat ? 5 : 0;
      ctx.moveTo(-6 + parallaxX, topY + 12 + cyOff);
      ctx.quadraticCurveTo(-18 + parallaxX, topY - 12 + cyOff, -4 + parallaxX, topY - 6 + cyOff);
      ctx.quadraticCurveTo(0 + parallaxX, topY + 6 + cyOff, 8 + parallaxX, topY - 9 + cyOff);
      ctx.quadraticCurveTo(22 + parallaxX, topY - 10 + cyOff, 8 + parallaxX, topY + 14 + cyOff);
      ctx.closePath();
      return;
    }

    // Exact upper spherical dome sweep with cheek-framing tapered side locks hugging outside eyes
    ctx.moveTo(-domeW - 0.6, edgeY + 14.5);
    ctx.bezierCurveTo(-domeW - 1.2, topY + 15, -m.topHalfW * 0.72, topY, 0, topY);
    ctx.bezierCurveTo(m.topHalfW * 0.72, topY, domeW + 1.2, topY + 15, domeW + 0.6, edgeY + 14.5);

    if (style === 'side_swept_long') {
      ctx.quadraticCurveTo(domeW * 0.88, edgeY + 22, domeW * 0.70, edgeY + 16);
      ctx.quadraticCurveTo(domeW * 0.62, edgeY + 4.5, domeW * 0.36, edgeY + 1.0);
      ctx.quadraticCurveTo(px - 3, edgeY + 3.2, -domeW * 0.44, edgeY - 0.6);
      ctx.quadraticCurveTo(-domeW * 0.72, edgeY + 4.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'curtain_bangs') {
      ctx.quadraticCurveTo(domeW * 0.78, edgeY + 14, domeW * 0.62, edgeY + 3.8);
      ctx.quadraticCurveTo(px + 9, edgeY + 1.5, px + 3, edgeY - 9.2);
      ctx.quadraticCurveTo(px, edgeY - 10.5, px - 3, edgeY - 9.0);
      ctx.quadraticCurveTo(-domeW * 0.34, edgeY + 1.8, -domeW * 0.64, edgeY + 4.0);
      ctx.quadraticCurveTo(-domeW * 0.78, edgeY + 14, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'wispy_blunt') {
      // Feathered sculpted curves (replaces harsh straight lineTo triangles)
      ctx.quadraticCurveTo(domeW * 0.82, edgeY + 6.5, domeW * 0.66, edgeY + 0.4);
      ctx.quadraticCurveTo(domeW * 0.46, edgeY + 4.8, domeW * 0.28, edgeY - 2.2);
      ctx.quadraticCurveTo(domeW * 0.14, edgeY + 4.2, -domeW * 0.04, edgeY - 1.8);
      ctx.quadraticCurveTo(-domeW * 0.24, edgeY + 4.6, -domeW * 0.46, edgeY - 1.5);
      ctx.quadraticCurveTo(-domeW * 0.72, edgeY + 4.8, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'baby_bangs') {
      ctx.quadraticCurveTo(domeW * 0.76, edgeY + 3.0, domeW * 0.56, edgeY - 5.2);
      ctx.quadraticCurveTo(px * 0.55, edgeY - 10.0, -domeW * 0.56, edgeY - 5.2);
      ctx.quadraticCurveTo(-domeW * 0.76, edgeY + 3.0, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'swept_back') {
      ctx.quadraticCurveTo(domeW * 0.74, edgeY - 1.5, px * 0.6, edgeY - 13.5);
      ctx.quadraticCurveTo(-domeW * 0.74, edgeY - 1.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'middle_part_wave') {
      ctx.quadraticCurveTo(domeW * 0.74, edgeY + 11.5, domeW * 0.56, edgeY + 4.0);
      ctx.quadraticCurveTo(px + 9.5, edgeY + 3.5, px, edgeY - 7.8);
      ctx.quadraticCurveTo(-domeW * 0.36, edgeY + 4.2, -domeW * 0.62, edgeY + 4.0);
      ctx.quadraticCurveTo(-domeW * 0.76, edgeY + 11.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'curly_fringe') {
      ctx.quadraticCurveTo(domeW * 0.80, edgeY + 8, domeW * 0.66, edgeY + 1.5);
      const shift = px * 0.32;
      for (let x = domeW * 0.62; x >= -domeW * 0.62; x -= 11.5) {
        ctx.quadraticCurveTo(x - 3.5 + shift * 0.4, edgeY + 6.2, x - 9.0 + shift * 0.4, edgeY + 0.5);
      }
      ctx.quadraticCurveTo(-domeW * 0.82, edgeY + 7.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'spiky_tuft') {
      // Soft sculpted bouncy feather tufts instead of rigid triangle teeth
      ctx.quadraticCurveTo(domeW * 0.78, edgeY + 8.5, domeW * 0.54, edgeY + 4.6);
      ctx.quadraticCurveTo(domeW * 0.34, edgeY + 1.0, domeW * 0.24, edgeY - 3.0);
      ctx.quadraticCurveTo(domeW * 0.14, edgeY + 4.6, -domeW * 0.02, edgeY + 5.2);
      ctx.quadraticCurveTo(-domeW * 0.20, edgeY + 0.5, -domeW * 0.30, edgeY - 2.6);
      ctx.quadraticCurveTo(-domeW * 0.50, edgeY + 5.4, -domeW * 0.68, edgeY + 1.8);
      ctx.quadraticCurveTo(-domeW * 0.84, edgeY + 8.0, -domeW - 0.6, edgeY + 14.5);
    } else {
      // asym_emo sweeping softly across temple while leaving both eyes legible
      ctx.quadraticCurveTo(domeW * 0.84, edgeY + 16, domeW * 0.44, edgeY + 11.5);
      ctx.quadraticCurveTo(domeW * 0.04, edgeY + 7.8, -domeW * 0.36, edgeY - 1.2);
      ctx.quadraticCurveTo(-domeW * 0.72, edgeY + 4.2, -domeW - 0.6, edgeY + 14.5);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(0, 2.8);
  ctx.fillStyle = 'rgba(64, 38, 26, 0.14)';
  trace();
  ctx.fill();
  ctx.restore();

  const grad = ctx.createLinearGradient(0, topY, 0, edgeY + 12);
  grad.addColorStop(0, h.shadeHex(hairHex, 18));
  grad.addColorStop(0.65, hairHex);
  grad.addColorStop(1, h.shadeHex(hairHex, -16));
  ctx.fillStyle = grad;
  trace();
  ctx.fill();

  ctx.save();
  ctx.clip();
  h.applyPattern(ctx, 'felted_wool', finish);
  if (style !== 'ahoge_twin') {
    drawFrontHairDetail(ctx, {
      hairHex,
      topY,
      edgeY,
      domeW,
      partX: px,
      hasHat,
      lockFracs:
        style === 'curtain_bangs' || style === 'middle_part_wave'
          ? [-0.72, -0.4, 0.42, 0.72]
          : style === 'baby_bangs' || style === 'swept_back'
            ? [-0.58, -0.22, 0.18, 0.54]
            : [-0.68, -0.36, -0.04, 0.28, 0.6],
      shadeHex: h.shadeHex,
    });
  } else {
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.36)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7 + parallaxX, topY - 1);
    ctx.quadraticCurveTo(-9 + parallaxX, topY - 8, -4 + parallaxX, topY - 5);
    ctx.moveTo(9 + parallaxX, topY - 2);
    ctx.quadraticCurveTo(13 + parallaxX, topY - 8, 8 + parallaxX, topY - 6);
    ctx.stroke();
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.9;
  ctx.lineJoin = 'round';
  ctx.stroke();

  return true;
}

export interface ExtendedHeadwearArgs {
  ctx: CanvasRenderingContext2D;
  style: HatStyleId;
  m: CapsuleGeometryMetrics;
  hatHex: string;
  hatPattern: VectorPatternId;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export function drawExtendedHeadwear(a: ExtendedHeadwearArgs): boolean {
  const { ctx, style, m, hatHex, hatPattern, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<HatStyleId>([
    'bucket_hat',
    'chef_toque',
    'witch_brim',
    'straw_boater',
    'bowler_hat',
    'baseball_cap',
    'headband_ribbon',
    'ear_muffs',
    'flower_crown',
    'bandana_knot',
    'cat_ears_knit',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const browW = h.halfWidthAtY(m, m.crownLocalY + 20) + 2.8;
  const w = browW * 1.01;
  const cuffDrop = isFront ? 10.5 : -3.5;
  const cx = isFront ? 4.5 : -10.0;

  const grad = ctx.createRadialGradient(isFront ? 9 : -11, -14, 4, isFront ? 0 : -4, -4, w * 1.25);
  grad.addColorStop(0, h.shadeHex(hatHex, 20));
  grad.addColorStop(0.62, hatHex);
  grad.addColorStop(1, h.shadeHex(hatHex, -24));

  ctx.fillStyle = grad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'bucket_hat') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.92, 2);
    ctx.lineTo(-w * 0.78 + (isFront ? 0 : -2), -20);
    ctx.quadraticCurveTo(cx * 0.55, -24.5, w * 0.78 + (isFront ? 0 : -2), -20);
    ctx.lineTo(w * 0.92, 2);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.restore();
    ctx.stroke();
    // Sloping stitched brim with concentric topstitch rings biased in 3/4
    ctx.fillStyle = h.shadeHex(hatHex, -10);
    ctx.beginPath();
    ctx.moveTo(-w * 1.22 + cx * 0.35, 11.5);
    ctx.quadraticCurveTo(cx, cuffDrop + 6.5, w * 1.24 + cx * 0.35, 11.5);
    ctx.lineTo(w * 0.94, 0);
    ctx.quadraticCurveTo(cx, cuffDrop - 6, -w * 0.94, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([2.0, 2.0]);
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.34)';
    ctx.lineWidth = 1.0;
    for (const dy of [3.5, 7.2]) {
      ctx.beginPath();
      ctx.moveTo(-w * 1.04 + cx * 0.25, dy);
      ctx.quadraticCurveTo(cx, cuffDrop + dy - 2.5, w * 1.06 + cx * 0.25, dy);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'chef_toque') {
    // Puffy pleated baker crown biased along 3/4 heading
    const traceToque = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, 0);
      ctx.bezierCurveTo(-w * 1.15, -26, -w * 0.32 + cx * 0.45, -36, cx * 0.45, -32);
      ctx.bezierCurveTo(w * 0.38 + cx * 0.45, -36, w * 1.15, -26, w * 0.85, 0);
      ctx.closePath();
    };
    traceToque();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.16)';
    ctx.lineWidth = 1.4;
    for (const fx of [-w * 0.45, -w * 0.15, w * 0.15, w * 0.45]) {
      ctx.beginPath();
      ctx.moveTo(fx * 0.85 + cx * 0.35, -3);
      ctx.quadraticCurveTo(fx * 1.1 + cx * 0.4, -18, fx * 0.72 + cx * 0.45, -30);
      ctx.stroke();
    }
    ctx.restore();
    traceToque();
    ctx.stroke();
    // Tall head band curving cleanly in 3/4
    ctx.fillStyle = h.shadeHex(hatHex, -6);
    ctx.beginPath();
    ctx.moveTo(-w * 0.94, 9);
    ctx.quadraticCurveTo(cx, cuffDrop + 2, w * 0.94, 9);
    ctx.lineTo(w * 0.9, -4);
    ctx.quadraticCurveTo(cx, cuffDrop - 10, -w * 0.9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'witch_brim') {
    // Wide cozy autumn brim tilted slightly in 3/4 + clipped curved gold band (zero overshoot!)
    const bx = isFront ? cx * 0.42 : cx * 0.48;
    const tipX = isFront ? -7 : 8;
    ctx.fillStyle = h.shadeHex(hatHex, -14);
    ctx.beginPath();
    ctx.ellipse(bx, 7, w * 1.38, 9.2, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const traceWitch = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.86, 6);
      ctx.quadraticCurveTo(-w * 0.45 + bx * 0.5, -18, tipX, -42);
      ctx.quadraticCurveTo(tipX + (isFront ? 13 : -13), -26, w * 0.86, 6);
      ctx.quadraticCurveTo(cx * 0.85, isFront ? 12 : 1, -w * 0.86, 6);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceWitch();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    // Clipped curved 3/4 ribbon band hugs the slanted cone cleanly with zero corner overshoot
    ctx.fillStyle = isGrey ? '#8A929A' : '#D99B38';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.beginPath();
    ctx.moveTo(-w * 0.95, -2.5);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 3.5 : -6.8, w * 0.95, -2.5);
    ctx.lineTo(w * 0.95, 4.0);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 10.0 : -0.3, -w * 0.95, 4.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    traceWitch();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
    if (isFront) {
      ctx.fillStyle = isGrey ? '#D6DADE' : '#F4D27C';
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.7;
      ctx.beginPath();
      ctx.roundRect(cx - 4.2, -1.8, 8.4, 8.4, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = h.shadeHex(hatHex, -18);
      ctx.fillRect(cx - 1.9, 0.4, 3.8, 4.0);
    }
  } else if (style === 'straw_boater') {
    const bx = isFront ? cx * 0.42 : cx * 0.48;
    ctx.fillStyle = h.shadeHex(hatHex, -6);
    ctx.beginPath();
    ctx.ellipse(bx, 6, w * 1.32, 8.0, isFront ? 0.03 : -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const traceBoater = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.86, 5);
      ctx.lineTo(-w * 0.82, -12);
      ctx.quadraticCurveTo(cx * 0.5, -17.5, w * 0.82, -12);
      ctx.lineTo(w * 0.86, 5);
      ctx.quadraticCurveTo(cx * 0.85, isFront ? 10 : 1, -w * 0.86, 5);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceBoater();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.strokeStyle = 'rgba(120, 82, 34, 0.2)';
    ctx.lineWidth = 1.0;
    for (let y = -11; y <= -3; y += 4) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.9, y);
      ctx.quadraticCurveTo(cx * 0.75, y + (isFront ? 2.5 : -2.5), w * 0.9, y);
      ctx.stroke();
    }
    // Clipped curved 3/4 ribbon band — zero flat corners sticking past crown!
    ctx.fillStyle = isGrey ? '#5A626A' : '#4E6E64';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.beginPath();
    ctx.moveTo(-w * 0.94, -2.5);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 2.5 : -6.2, w * 0.94, -2.5);
    ctx.lineTo(w * 0.94, 3.8);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 8.8 : 0.1, -w * 0.94, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    traceBoater();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
    // Cute side ribbon bow reinforcing 3/4 angle
    const bowX = isFront ? -w * 0.56 : w * 0.42;
    ctx.fillStyle = isGrey ? '#5A626A' : '#4E6E64';
    ctx.beginPath();
    ctx.ellipse(bowX - 3.6, 0.8, 3.8, 2.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(bowX + 3.6, 0.8, 3.8, 2.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'bowler_hat') {
    const bx = isFront ? cx * 0.38 : cx * 0.46;
    ctx.fillStyle = h.shadeHex(hatHex, -12);
    ctx.beginPath();
    ctx.ellipse(bx, 6, w * 1.18, 7.6, isFront ? 0.03 : -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const traceBowler = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.88, 6);
      ctx.bezierCurveTo(-w * 0.86, -26, w * 0.86, -26, w * 0.88, 6);
      ctx.quadraticCurveTo(cx * 0.85, isFront ? 10.5 : 2.0, -w * 0.88, 6);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceBowler();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(cx * 0.45, -1, w * 0.65, -Math.PI * 0.78, -Math.PI * 0.38);
    ctx.stroke();
    // Clipped curved 3/4 hatband inside dome
    ctx.fillStyle = h.shadeHex(hatHex, -26);
    ctx.beginPath();
    ctx.moveTo(-w * 0.96, -1.5);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 3.5 : -5.5, w * 0.96, -1.5);
    ctx.lineTo(w * 0.96, 4.2);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 9.2 : 0.2, -w * 0.96, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    traceBowler();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
  } else if (style === 'baseball_cap') {
    // In NE/NW rear view, forward bill peeks cleanly past the RIGHT (+X) edge along heading arrow!
    if (!isFront) {
      ctx.fillStyle = h.shadeHex(hatHex, -18);
      ctx.beginPath();
      ctx.moveTo(w * 0.66, 6.2);
      ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.0);
      ctx.quadraticCurveTo(w * 1.0, -0.5, w * 0.66, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const btnX = cx * 0.62;
    const traceCap = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.96, 6);
      ctx.bezierCurveTo(-w * 0.94, -24, w * 0.94, -24, w * 0.96, 6);
      ctx.quadraticCurveTo(cx, cuffDrop, -w * 0.96, 6);
      ctx.closePath();
    };
    traceCap();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    // Panel gore seams converging on 3/4 yaw-shifted button
    ctx.strokeStyle = 'rgba(42, 26, 18, 0.22)';
    ctx.lineWidth = 1.2;
    for (const f of [-0.52, 0, 0.52]) {
      ctx.beginPath();
      ctx.moveTo(btnX, -17);
      ctx.quadraticCurveTo(btnX + f * w * 0.7, -8, btnX + f * w * 0.9, cuffDrop + 2);
      ctx.stroke();
    }
    ctx.restore();
    traceCap();
    ctx.stroke();
    // Yaw-shifted top button
    ctx.fillStyle = h.shadeHex(hatHex, -18);
    ctx.beginPath();
    ctx.arc(btnX, -17.2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Front curved bill angled right (+X) or rear adjustment strap on back (-X)
    if (isFront) {
      ctx.fillStyle = h.shadeHex(hatHex, -16);
      ctx.beginPath();
      ctx.moveTo(-w * 0.36 + cx * 0.35, 7.2);
      ctx.quadraticCurveTo(w * 0.38 + cx * 0.5, cuffDrop + 12.2, w * 1.16, 7.8);
      ctx.quadraticCurveTo(w * 0.52 + cx * 0.4, cuffDrop + 1.5, -w * 0.36 + cx * 0.35, 7.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const sx = cx * 0.9;
      ctx.fillStyle = h.shadeHex(hatHex, -26);
      ctx.beginPath();
      ctx.roundRect(sx - 11.5, 2.2, 23, 5.6, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#CFD4D9' : '#E3B261';
      ctx.beginPath();
      ctx.arc(sx, 5.0, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'headband_ribbon') {
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.96, 6);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? -18 : -11, w * 0.96, 6);
    ctx.stroke();
    ctx.strokeStyle = hatHex;
    ctx.lineWidth = 5.2;
    ctx.stroke();
    if (isFront) {
      const bx = cx * 0.72;
      ctx.fillStyle = hatHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(bx + s * 9.5, -10, 9.2, 5.5, s * -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(bx, -9, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'ear_muffs') {
    const earShift = isFront ? 1.5 : -5.5;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(-w * 0.96, 12);
    ctx.bezierCurveTo(-w * 0.92 + earShift, -24, w * 0.92 + earShift, -24, w * 0.96, 12);
    ctx.stroke();
    ctx.strokeStyle = h.shadeHex(hatHex, -20);
    ctx.lineWidth = 3.0;
    ctx.stroke();
    for (const s of [-1, 1]) {
      const isNear = isFront ? s === -1 : s === 1;
      const ex = isFront ? s * (w * (isNear ? 0.98 : 0.88)) : s < 0 ? -w * 0.98 : w * 0.80;
      ctx.fillStyle = grad;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.9;
      ctx.beginPath();
      ctx.ellipse(ex, isNear ? 14.5 : 12.2, isNear ? 9.8 : 7.4, isNear ? 11.8 : 9.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'flower_crown') {
    ctx.strokeStyle = isGrey ? '#687078' : '#5F7F5A';
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(-w * 0.94, 5);
    ctx.quadraticCurveTo(cx, cuffDrop - 2, w * 0.94, 5);
    ctx.stroke();
    const flowerColors = isGrey ? ['#CFD4D9', '#E6E9EC'] : ['#F4E4CE', '#DF8E78', '#E9C567'];
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const fx = cx * 0.55 + (-0.76 + t * 1.52) * w * (t > 0.5 && !isFront ? 0.84 : 1.0);
      const fy = 4 + Math.sin(t * Math.PI) * (isFront ? 5 : -3.5);
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.6;
      ctx.beginPath();
      ctx.arc(fx, fy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#687078' : '#C98A2E';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'bandana_knot') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.98, 9);
    ctx.bezierCurveTo(-w * 0.96, -21, w * 0.96, -21, w * 0.98, 9);
    ctx.quadraticCurveTo(cx, cuffDrop + 2, -w * 0.98, 9);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.restore();
    ctx.stroke();
    if (!isFront) {
      // Knotted kerchief tails biased onto the rear-facing spine (-X)
      const kx = cx * 0.95;
      ctx.fillStyle = h.shadeHex(hatHex, -12);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(kx, 7);
        ctx.lineTo(kx + s * 12, 22);
        ctx.lineTo(kx + s * 5, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (style === 'cat_ears_knit') {
    // 3/4 depth-biased knit ears perched seamlessly on beanie dome
    const earShift = isFront ? cx * 0.42 : -5.5;
    for (const s of [-1, 1]) {
      const isNear = isFront ? s === -1 : s === 1;
      const ex = isFront ? earShift + s * (w * (isNear ? 0.54 : 0.46)) : s < 0 ? earShift - w * 0.48 : earShift + w * 0.56;
      const scale = isNear ? 1.06 : 0.84;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - s * 10 * scale, -11);
      ctx.lineTo(ex + s * 2 * scale, -11 - 19 * scale);
      ctx.lineTo(ex + s * 9 * scale, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = isGrey ? '#A5ADB5' : '#D99B92';
        ctx.beginPath();
        ctx.moveTo(ex - s * 5.5 * scale, -12);
        ctx.lineTo(ex + s * 1.4 * scale, -12 - 11.5 * scale);
        ctx.lineTo(ex + s * 5.0 * scale, -10.5);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.98, 8);
    ctx.bezierCurveTo(-w * 0.96, -21, w * 0.96, -21, w * 0.98, 8);
    ctx.quadraticCurveTo(cx, cuffDrop + 2, -w * 0.98, 8);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.restore();
    ctx.stroke();
  }

  return true;
}

export function drawExtendedProp(
  ctx: CanvasRenderingContext2D,
  propStyle: PropStyleId,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId
): boolean {
  const known = new Set<PropStyleId>([
    'espresso_shot',
    'matcha_bowl',
    'teapot_ceramic',
    'croissant_plate',
    'french_press',
    'milk_pitcher',
    'menu_board',
    'broom_whisk',
    'tote_bouquet',
    'open_book',
    'watering_can',
  ]);
  if (!known.has(propStyle)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (propStyle === 'espresso_shot') {
    // Saucer shadow + rim
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#EAE0D0';
    ctx.beginPath();
    ctx.ellipse(0, 6.2, 12.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#DDE1E5' : '#F8F2E8';
    ctx.beginPath();
    ctx.ellipse(0, 5.4, 9.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Little demitasse handle
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.2;
    ctx.beginPath();
    ctx.arc(6.6, 0.2, 3.6, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#F0F2F4' : '#FAF5ED';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Demitasse body
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#DDE1E5' : '#F8F2E8';
    ctx.beginPath();
    ctx.roundRect(-6.8, -6.5, 13.6, 12.2, [2.5, 2.5, 5.5, 5.5]);
    ctx.fill();
    ctx.stroke();
    // Terracotta band
    ctx.fillStyle = isGrey ? '#9DA5AD' : '#C86D4A';
    ctx.fillRect(-6.2, -1.2, 12.4, 2.8);
    // Crema swirl
    ctx.fillStyle = isGrey ? '#5A626A' : '#4E2E1E';
    ctx.beginPath();
    ctx.ellipse(0, -6.2, 5.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#C8CFD6' : '#C88D56';
    ctx.beginPath();
    ctx.ellipse(-0.8, -6.4, 3.0, 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
    // Delicate steam wisp
    ctx.strokeStyle = isGrey ? 'rgba(220,225,230,0.6)' : 'rgba(255,248,236,0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(2.4, -13.5, -0.5, -17);
    ctx.stroke();
  } else if (propStyle === 'matcha_bowl') {
    // Foot ring
    ctx.fillStyle = isGrey ? '#8A929A' : '#424F44';
    ctx.beginPath();
    ctx.roundRect(-5.5, 8.2, 11, 3.2, 1.2);
    ctx.fill();
    ctx.stroke();
    // Stoneware chawan bowl
    ctx.fillStyle = isGrey ? '#B8BFC6' : '#58695B';
    ctx.beginPath();
    ctx.arc(0, -1.5, 11.8, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Matte ceramic glaze band & highlight
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.25)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -1.5, 8.8, Math.PI * 0.18, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    // Frothy jade matcha surface
    ctx.fillStyle = isGrey ? '#8C949C' : '#7AA05B';
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 10.8, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#D2D8DE' : '#B9D697';
    ctx.beginPath();
    ctx.ellipse(-1.2, -1.8, 5.2, 1.4, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Tiny bamboo whisk tip resting at side
    ctx.strokeStyle = isGrey ? '#C8CFD6' : '#D9B675';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4.5, -2.5);
    ctx.lineTo(9.5, -10.5);
    ctx.stroke();
  } else if (propStyle === 'teapot_ceramic') {
    // Handle on left (-X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.8;
    ctx.beginPath();
    ctx.arc(-9.5, 1.5, 5.4, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#CFD4D9' : '#6A8D91';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Tapered spout on right (+X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#6A8D91';
    ctx.beginPath();
    ctx.moveTo(8.5, 4);
    ctx.quadraticCurveTo(14.5, 1, 16.5, -6);
    ctx.lineTo(13.2, -6.8);
    ctx.quadraticCurveTo(11.5, -1, 8.2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Round ceramic body
    const potGrad = ctx.createRadialGradient(-3.5, -2, 2, 0, 2, 12.5);
    potGrad.addColorStop(0, isGrey ? '#E6EAEE' : '#8EB2B5');
    potGrad.addColorStop(1, isGrey ? '#A8B0B8' : '#4E6F73');
    ctx.fillStyle = potGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 11.2, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cream stripe & glossy highlight
    ctx.strokeStyle = isGrey ? '#E8ECEF' : '#F4EBDD';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 2.2, 10.2, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-1, 1, 7.2, Math.PI * 1.15, Math.PI * 1.48);
    ctx.stroke();
    // Lid rim & finial knob
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#D8DCE0' : '#F4EBDD';
    ctx.beginPath();
    ctx.ellipse(0, -6.2, 6.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -9.8, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'croissant_plate') {
    // Ceramic plate with inner well
    ctx.fillStyle = isGrey ? '#E2E6EA' : '#FAF4EB';
    ctx.beginPath();
    ctx.ellipse(0, 5.2, 17, 5.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#B8C0C8' : '#D9CBB6';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 4.8, 12.2, 2.9, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Flaky curved croissant
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    const cGrad = ctx.createLinearGradient(-11, -6, 11, 5);
    cGrad.addColorStop(0, isGrey ? '#D2D7DC' : '#EAB25E');
    cGrad.addColorStop(1, isGrey ? '#A2A9B1' : '#BD7A32');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.moveTo(-11.5, 3.2);
    ctx.quadraticCurveTo(-8.5, -6.5, 0, -6.8);
    ctx.quadraticCurveTo(8.5, -6.5, 11.5, 3.2);
    ctx.quadraticCurveTo(4.5, 5.8, 0, 3.8);
    ctx.quadraticCurveTo(-4.5, 5.8, -11.5, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Laminated butter ridges
    ctx.lineWidth = 1.3;
    for (const [rx, top] of [[-4.8, -4.8], [0, -6.2], [4.8, -4.8]]) {
      ctx.beginPath();
      ctx.moveTo(rx * 0.85, top);
      ctx.quadraticCurveTo(rx * 1.15, -0.5, rx * 0.9, 3.4);
      ctx.stroke();
    }
  } else if (propStyle === 'french_press') {
    // Handle on left (-X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.6;
    ctx.beginPath();
    ctx.roundRect(-12.5, -9, 5.5, 17, 2.4);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#8A929A' : '#5E3A24';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Glass carafe
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#C9CFD5' : 'rgba(204, 224, 230, 0.82)';
    ctx.beginPath();
    ctx.roundRect(-7.8, -12, 15.6, 25, 3.2);
    ctx.fill();
    ctx.stroke();
    // Dark coffee fill + crema top
    ctx.fillStyle = isGrey ? '#5A626A' : '#4E2F20';
    ctx.fillRect(-6.8, -1.5, 13.6, 13.5);
    ctx.fillStyle = isGrey ? '#8D959E' : '#A96B3D';
    ctx.fillRect(-6.8, -3.2, 13.6, 2.4);
    // Steel cage bands
    ctx.strokeStyle = isGrey ? '#8A929A' : '#B8956A';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-7.8, 10.5);
    ctx.lineTo(7.8, 10.5);
    ctx.moveTo(-7.8, -8.5);
    ctx.lineTo(7.8, -8.5);
    ctx.stroke();
    // Glass vertical highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4.2, -9.5);
    ctx.lineTo(-4.2, 8.5);
    ctx.stroke();
    // Lid, plunger rod & knob
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#8A929A' : '#C8A16B';
    ctx.beginPath();
    ctx.roundRect(-8.8, -15.5, 17.6, 4.2, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -15.5);
    ctx.lineTo(0, -20.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -21.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'milk_pitcher') {
    // Handle on left (-X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.6;
    ctx.beginPath();
    ctx.arc(-9.2, 0.5, 5.2, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#B8BFC6' : '#AEB9BF';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Brushed stainless pitcher body
    const pGrad = ctx.createLinearGradient(-8, 0, 10, 0);
    pGrad.addColorStop(0, isGrey ? '#AEB6BD' : '#9AA6AD');
    pGrad.addColorStop(0.45, isGrey ? '#EAEEF1' : '#E5ECEF');
    pGrad.addColorStop(1, isGrey ? '#9DA5AD' : '#8E9AA1');
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.beginPath();
    ctx.moveTo(-8.2, -11);
    ctx.lineTo(9.0, -11);
    ctx.lineTo(13.5, -8.5);
    ctx.lineTo(8.8, -5.5);
    ctx.lineTo(8.4, 12);
    ctx.quadraticCurveTo(0, 13.8, -8.4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle vertical specular bar & etched fill tick
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-2.5, -8.5);
    ctx.lineTo(-2.5, 9.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(42, 48, 52, 0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(2, -1.5);
    ctx.lineTo(5.8, -1.5);
    ctx.moveTo(2, 3.0);
    ctx.lineTo(5.0, 3.0);
    ctx.stroke();
  } else if (propStyle === 'menu_board') {
    // Warm timber frame
    ctx.fillStyle = isGrey ? '#9EA6AE' : '#9A6941';
    ctx.beginPath();
    ctx.roundRect(-12, -15, 24, 30, 3.2);
    ctx.fill();
    ctx.stroke();
    // Slate chalkboard panel
    ctx.fillStyle = isGrey ? '#4E565E' : '#354140';
    ctx.beginPath();
    ctx.roundRect(-9.2, -12.2, 18.4, 24.4, 1.8);
    ctx.fill();
    ctx.stroke();
    // Chalk header, cup doodle, and menu lines
    ctx.strokeStyle = isGrey ? '#E6EAEE' : '#F2E7D3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5.8, -8.2);
    ctx.lineTo(5.8, -8.2);
    ctx.moveTo(-6, -2.5);
    ctx.lineTo(1.5, -2.5);
    ctx.moveTo(-6, 1.8);
    ctx.lineTo(0.5, 1.8);
    ctx.moveTo(-6, 6.2);
    ctx.lineTo(5.5, 6.2);
    ctx.stroke();
    // Tiny chalk coffee icon
    ctx.fillStyle = isGrey ? '#E6EAEE' : '#E5B869';
    ctx.beginPath();
    ctx.roundRect(2.6, -3.5, 4.4, 5.2, 1.2);
    ctx.fill();
  } else if (propStyle === 'broom_whisk') {
    // Turned wooden handle
    ctx.fillStyle = isGrey ? '#9EA6AE' : '#BA8D5F';
    ctx.beginPath();
    ctx.roundRect(-2.8, -17, 5.6, 17.5, 2.2);
    ctx.fill();
    ctx.stroke();
    // Leather hanging loop at top
    ctx.strokeStyle = isGrey ? '#687078' : '#7D4E30';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -19.2, 2.8, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    // Fanning golden straw bristles
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#DFC28B';
    ctx.beginPath();
    ctx.moveTo(-3.4, 0.2);
    ctx.lineTo(3.4, 0.2);
    ctx.lineTo(8.5, 16.5);
    ctx.quadraticCurveTo(0, 18.8, -8.5, 16.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bristle lines
    ctx.strokeStyle = 'rgba(72, 48, 24, 0.42)';
    ctx.lineWidth = 1.2;
    for (const ox of [-5.2, -2.6, 0, 2.6, 5.2]) {
      ctx.beginPath();
      ctx.moveTo(ox * 0.45, 1.5);
      ctx.lineTo(ox * 1.18, 16.2);
      ctx.stroke();
    }
    // Twine binding band
    ctx.fillStyle = isGrey ? '#7D868E' : '#C45E3E';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-4.6, -0.5, 9.2, 4.0, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'tote_bouquet') {
    // Leafy green stems peeking above cone
    ctx.fillStyle = isGrey ? '#8A929A' : '#6A976B';
    for (const [lx, ly, rot] of [[-7.2, -7.5, -0.55], [7.2, -7.5, 0.55], [0, -13.5, 0.08]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Layered blossom heads with centers
    const blooms = isGrey
      ? [[-5.5, -6.2, '#DDE1E5', '#8A929A'], [5.5, -5.8, '#CFD4D9', '#7D868E'], [0, -10.2, '#EAEEF1', '#9DA5AD']] as const
      : [[-5.5, -6.2, '#E58A7E', '#F6DF92'], [5.5, -5.8, '#F2CE74', '#C86A42'], [0, -10.2, '#F7EFE3', '#E8B85C']] as const;
    for (const [fx, fy, petal, center] of blooms) {
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.arc(fx, fy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = center;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Kraft paper folded wrap cone
    ctx.fillStyle = isGrey ? '#B8BFC6' : '#C9A47A';
    ctx.beginPath();
    ctx.moveTo(-10.5, -2.5);
    ctx.lineTo(10.5, -2.5);
    ctx.lineTo(4.2, 16.5);
    ctx.lineTo(-4.2, 16.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Diagonal overlap fold crease
    ctx.strokeStyle = 'rgba(59, 40, 26, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.lineTo(2.8, 12.5);
    ctx.stroke();
    // Satin ribbon tie bow
    ctx.fillStyle = isGrey ? '#7D868E' : '#C8604A';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-3.2, 7.2, 3.4, 2.0, -0.25, 0, Math.PI * 2);
    ctx.ellipse(3.2, 7.2, 3.4, 2.0, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 7.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (propStyle === 'open_book') {
    // Hardcover backing edge
    ctx.fillStyle = isGrey ? '#7D868E' : '#6A4E3C';
    ctx.beginPath();
    ctx.roundRect(-16, -9.8, 32, 22.8, 2.8);
    ctx.fill();
    ctx.stroke();
    // Curved cream left & right pages
    ctx.fillStyle = isGrey ? '#EAEEF1' : '#FAF3E6';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.quadraticCurveTo(s * 7.5, -11.5, s * 14.5, -8.5);
      ctx.lineTo(s * 14.5, 10.5);
      ctx.quadraticCurveTo(s * 7.5, 8.2, 0, 11.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Inked text lines
    ctx.strokeStyle = 'rgba(72, 52, 38, 0.42)';
    ctx.lineWidth = 1.1;
    for (const ly of [-4.2, -0.8, 2.6, 6.0]) {
      ctx.beginPath();
      ctx.moveTo(-11.5, ly);
      ctx.lineTo(-2.8, ly - 0.6);
      ctx.moveTo(2.8, ly - 0.6);
      ctx.lineTo(11.5, ly);
      ctx.stroke();
    }
    // Red ribbon bookmark tail
    ctx.fillStyle = isGrey ? '#5A626A' : '#C8543B';
    ctx.beginPath();
    ctx.moveTo(-1.2, 10.2);
    ctx.lineTo(1.2, 10.2);
    ctx.lineTo(1.2, 17);
    ctx.lineTo(0, 14.8);
    ctx.lineTo(-1.2, 17);
    ctx.closePath();
    ctx.fill();
  } else if (propStyle === 'watering_can') {
    // Handle on left (-X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth + 1.6;
    ctx.beginPath();
    ctx.arc(-10.5, 1.5, 5.2, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#9EA6AE' : '#6A8F73';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Tapered spout on right (+X)
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth;
    ctx.fillStyle = isGrey ? '#9EA6AE' : '#6A8F73';
    ctx.beginPath();
    ctx.moveTo(8.5, 5);
    ctx.lineTo(17.5, -6.5);
    ctx.lineTo(15.2, -8.5);
    ctx.lineTo(8.5, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Brass rose showerhead
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#DFB263';
    ctx.beginPath();
    ctx.ellipse(17.2, -7.8, 3.6, 2.2, 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Body drum
    const wcGrad = ctx.createLinearGradient(-9, 0, 9, 0);
    wcGrad.addColorStop(0, isGrey ? '#8A929A' : '#53735B');
    wcGrad.addColorStop(0.5, isGrey ? '#B8C0C8' : '#80A889');
    wcGrad.addColorStop(1, isGrey ? '#8A929A' : '#53735B');
    ctx.fillStyle = wcGrad;
    ctx.beginPath();
    ctx.roundRect(-9.2, -6.5, 18.4, 18, 3.2);
    ctx.fill();
    ctx.stroke();
    // Top rim band & specular glint
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#DFB263';
    ctx.beginPath();
    ctx.roundRect(-9.8, -7.6, 19.6, 3.0, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 240, 0.38)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4.5, -3.5);
    ctx.lineTo(-4.5, 8.5);
    ctx.stroke();
  }

  return true;
}
