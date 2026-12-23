/**
 * Hearth & Roast — Atelier Style 4 Wardrobe & Footwear Renderer
 *
 * Pure, deterministic Canvas2D renderer for:
 *  - New Footwear category (16 distinct L02 shoe/sock silhouettes)
 *  - 95+ additional genuinely distinct silhouettes across Hair, Face, Eyewear,
 *    Garments, Aprons, Accessories, Headwear, and Held Props.
 *
 * Strictly zero Math.random(), 360° direction-aware (SE/SW front vs NE/NW back),
 * clipped cleanly to the seamless teardrop capsule contour with re-stroked ink.
 */

import type { CapsuleGeometryMetrics } from './capsuleEngine';
import type {
  ApronStyleId,
  EyewearStyleId,
  FaceStyleId,
  FootwearStyleId,
  GarmentStyleId,
  HairBackStyleId,
  HairFrontStyleId,
  HatStyleId,
  MannequinFinishId,
  PropStyleId,
  ScarfOrBagStyleId,
  VectorPatternId,
} from './types';
import {
  drawFrontHairDetail,
  drawHairSheenAndStrands,
  type ExtendedApronArgs,
  type ExtendedBackHairArgs,
  type ExtendedGarmentArgs,
  type ExtendedHairFrontArgs,
  type ExtendedHeadwearArgs,
  type ExtendedPatternHelpers,
  type ExtendedScarfBagArgs,
} from './wardrobeExtendedRenderer';

export interface FootwearDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: FootwearStyleId;
  colorHex: string;
  pattern: VectorPatternId;
  feetHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  isFar: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
  renderLegwear?: () => void;
}

/**
 * Renders 16 distinct L02 footwear silhouettes seamlessly onto the sculpted Style 4 vertical wool stub leg.
 * Local space origin matches capsuleRenderer L02 drawFoot (legTopY = -18.5, heelPull = -8.6/-9.2, toePull = 10.4/9.8, soleY = 4.5).
 */
export function drawFootwearOverlay(a: FootwearDrawArgs): boolean {
  const { ctx, style, colorHex, pattern, feetHex, inkHex, inkW, isFront, isFar, finish, h, renderLegwear } = a;
  if (style === 'none') return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const baseHex = isFar ? h.shadeHex(colorHex, -18) : colorHex;
  const soleHex = isGrey ? '#687078' : h.shadeHex(baseHex, -42);
  const creamHex = isGrey ? '#E6EAEE' : '#F4ECE0';
  const corkHex = isGrey ? '#A8B0B8' : '#C79B68';
  const brassHex = isGrey ? '#D2D8DE' : '#E2B45E';

  // Exact match to Style 4 bare vertical wool stub leg metrics in capsuleRenderer.ts
  const toePull = isFront ? 10.4 : 9.8;
  const heelPull = isFront ? -8.6 : -9.2;
  const legTopY = -28.0;
  const soleY = 4.5;
  const footCenter = (heelPull + toePull) * 0.5;
  const bareFill = isFar ? h.shadeHex(feetHex, -18) : feetHex;

  // Slightly proud outer shoe silhouette so leather/canvas wraps snugly around the foot
  const sToe = toePull + (isFront ? 1.5 : 1.0);
  const sHeel = heelPull - 0.6;

  const traceFullLeg = () => {
    ctx.beginPath();
    ctx.moveTo(heelPull + 0.6, legTopY + 3.2);
    ctx.bezierCurveTo(heelPull + 0.8, legTopY - 2.0, toePull - 1.8, legTopY - 2.0, toePull - 1.2, legTopY + 3.2);
    ctx.bezierCurveTo(toePull - 0.5, -7.8, toePull + 1.2, -1.6, toePull - 0.8, 2.0);
    ctx.quadraticCurveTo(toePull - 2.6, soleY + 0.2, footCenter, soleY);
    ctx.quadraticCurveTo(heelPull + 2.0, soleY + 0.1, heelPull + 0.1, 1.8);
    ctx.bezierCurveTo(heelPull - 1.0, -2.4, heelPull - 0.3, -8.8, heelPull + 0.6, legTopY + 3.2);
    ctx.closePath();
  };

  const drawBareUpperLeg = () => {
    const grad = ctx.createRadialGradient(2.0, -9.5, 2, 0.5, -5.5, 18);
    grad.addColorStop(0, h.shadeHex(bareFill, 15));
    grad.addColorStop(0.65, bareFill);
    grad.addColorStop(1, h.shadeHex(bareFill, -18));
    ctx.fillStyle = grad;
    traceFullLeg();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    // Smooth hip-socket AO fading softly under the pear belly
    const legAoGrad = ctx.createLinearGradient(0, legTopY + 2, 0, -4);
    legAoGrad.addColorStop(0, 'rgba(62, 40, 26, 0.26)');
    legAoGrad.addColorStop(0.55, 'rgba(62, 40, 26, 0.09)');
    legAoGrad.addColorStop(1, 'rgba(62, 40, 26, 0)');
    ctx.fillStyle = legAoGrad;
    ctx.fillRect(heelPull - 3, legTopY, toePull - heelPull + 6, 18);
    ctx.restore();
    renderLegwear?.();
    traceFullLeg();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
  };

  const fillWithGrad = (hex: string, hi = 18, lo = -20) => {
    const g = ctx.createRadialGradient(2.2, -6.5, 1.8, 0.8, -1.5, 15);
    g.addColorStop(0, h.shadeHex(hex, hi));
    g.addColorStop(0.65, hex);
    g.addColorStop(1, h.shadeHex(hex, lo));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, pattern, finish);
    ctx.restore();
  };

  const drawGroundedSole = (fill: string, thickness: number, rounded = 1.6) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.78;
    ctx.beginPath();
    ctx.roundRect(sHeel + 0.5, soleY - thickness, sToe - sHeel - 0.1, thickness + 0.35, rounded);
    ctx.fill();
    ctx.stroke();
  };

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Always lay down the full sleek vertical wool stub leg first so zero ankle gap ever appears beneath the pear body!
  drawBareUpperLeg();

  // 1. High-cuff boots / socks / legwarmers (cuff hugs mid-calf neatly below pear hem)
  if (
    style === 'lace_boots' ||
    style === 'rain_boots' ||
    style === 'high_tops' ||
    style === 'work_boots' ||
    style === 'knit_socks' ||
    style === 'striped_legwarmers'
  ) {
    const cuffTopY = style === 'rain_boots' || style === 'striped_legwarmers' ? -13.6 : -11.4;
    const cuffDip = isFront ? 1.8 : -0.8;
    const traceBoot = () => {
      ctx.beginPath();
      ctx.moveTo(sHeel + 0.2, cuffTopY);
      ctx.quadraticCurveTo(footCenter, cuffTopY + cuffDip, sToe - 2.6, cuffTopY + 0.4);
      ctx.bezierCurveTo(sToe - 2.0, -5.8, sToe + 1.4, -2.0, sToe + 0.5, 1.6);
      ctx.quadraticCurveTo(sToe - 0.4, soleY + 0.1, sToe - 3.2, soleY);
      ctx.lineTo(sHeel + 2.2, soleY);
      ctx.quadraticCurveTo(sHeel - 0.6, soleY - 0.2, sHeel - 0.1, 1.4);
      ctx.bezierCurveTo(sHeel - 0.8, -3.5, sHeel - 0.3, cuffTopY + 3.2, sHeel + 0.2, cuffTopY);
      ctx.closePath();
    };
    traceBoot();
    fillWithGrad(baseHex, style === 'rain_boots' ? 28 : 16, -20);
    traceBoot();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.94;
    ctx.stroke();

    if (style !== 'knit_socks' && style !== 'striped_legwarmers') {
      drawGroundedSole(style === 'high_tops' ? creamHex : soleHex, 3.1, 1.6);
    }

    if (style === 'high_tops') {
      ctx.fillStyle = creamHex;
      ctx.lineWidth = inkW * 0.78;
      ctx.beginPath();
      ctx.arc(sToe - 2.6, 0.3, 4.1, -Math.PI * 0.56, Math.PI * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.8, cuffTopY + 4.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (style === 'lace_boots' || style === 'work_boots') {
      if (isFront) {
        ctx.strokeStyle = style === 'work_boots' ? brassHex : creamHex;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) {
          const ly = cuffTopY + 3.2 + i * 2.9;
          ctx.beginPath();
          ctx.moveTo(2.4, ly);
          ctx.lineTo(6.8, ly + 0.5);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = h.shadeHex(baseHex, 18);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.72;
        ctx.beginPath();
        ctx.roundRect(sHeel - 1.6, cuffTopY - 1.4, 3.2, 4.4, 1.4);
        ctx.fill();
        ctx.stroke();
      }
      if (style === 'work_boots') {
        ctx.fillStyle = h.shadeHex(baseHex, -26);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.76;
        ctx.beginPath();
        ctx.roundRect(sHeel - 0.5, cuffTopY - 1.2, sToe - sHeel - 2.0, 3.6, 1.8);
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'rain_boots') {
      ctx.fillStyle = h.shadeHex(baseHex, -24);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.72;
      ctx.beginPath();
      ctx.roundRect(sHeel - 0.2, cuffTopY - 0.9, sToe - sHeel - 2.0, 2.8, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.46)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sToe - 5.6, cuffTopY + 3.5);
      ctx.lineTo(sToe - 4.6, -3.5);
      ctx.stroke();
    } else if (style === 'knit_socks') {
      ctx.fillStyle = h.shadeHex(baseHex, 12);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.78;
      ctx.beginPath();
      ctx.roundRect(sHeel - 0.6, cuffTopY - 1.1, sToe - sHeel - 1.8, 4.4, 2.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = h.shadeHex(baseHex, -20);
      ctx.beginPath();
      ctx.arc(sToe - 2.4, -0.2, 3.4, -Math.PI * 0.6, Math.PI * 0.45);
      ctx.fill();
    } else if (style === 'striped_legwarmers') {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.7;
      for (let i = 0; i < 3; i++) {
        const y = cuffTopY + i * 4.4;
        ctx.fillStyle = i % 2 === 0 ? creamHex : baseHex;
        ctx.beginPath();
        ctx.roundRect(sHeel - 0.9, y, sToe - sHeel - 1.4, 3.9, 1.9);
        ctx.fill();
        ctx.stroke();
      }
    }
    return true;
  }

  // 2. Open-top / low-cut shoes (mary_janes, ballet_flats, buckle_sandals, shearling_mules)
  if (
    style === 'mary_janes' ||
    style === 'ballet_flats' ||
    style === 'buckle_sandals' ||
    style === 'shearling_mules'
  ) {
    if (style === 'buckle_sandals') {
      drawGroundedSole(corkHex, 3.5, 1.8);
      ctx.fillStyle = baseHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.76;
      ctx.beginPath();
      ctx.roundRect(-2.6, -5.8, 5.8, 6.9, 2.0);
      ctx.roundRect(4.2, -4.6, 5.2, 5.8, 2.0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(0.4, -3.2, 1.35, 0, Math.PI * 2);
      ctx.arc(6.8, -2.4, 1.25, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    // Sleek sculpted low-cut shoe shell wrapping the lower foot snugly
    const rimDip = style === 'ballet_flats' ? -0.4 : -1.8;
    const traceLowShell = () => {
      ctx.beginPath();
      ctx.moveTo(sHeel + 0.1, -3.8);
      ctx.quadraticCurveTo(footCenter, rimDip, sToe - 0.4, -3.6);
      ctx.quadraticCurveTo(sToe + 1.4, 1.0, sToe - 2.4, soleY);
      ctx.lineTo(sHeel + 2.0, soleY);
      ctx.quadraticCurveTo(sHeel - 0.6, soleY - 0.2, sHeel + 0.1, -3.8);
      ctx.closePath();
    };
    traceLowShell();
    fillWithGrad(baseHex, 16, -20);
    if (style === 'shearling_mules') {
      ctx.fillStyle = creamHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.72;
      ctx.beginPath();
      ctx.ellipse(-0.4, -3.4, 7.6, 2.9, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    traceLowShell();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.9;
    ctx.stroke();

    if (style === 'mary_janes') {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-2.6, -5.8);
      ctx.quadraticCurveTo(1.8, -4.0, 4.8, -1.2);
      ctx.stroke();
      ctx.strokeStyle = baseHex;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(3.5, -2.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'ballet_flats' && isFront) {
      ctx.fillStyle = h.shadeHex(baseHex, 24);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.65;
      ctx.beginPath();
      ctx.ellipse(5.8, -2.8, 2.6, 1.45, -0.3, 0, Math.PI * 2);
      ctx.ellipse(8.6, -2.4, 2.2, 1.35, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  // 3. Enclosed ankle shoes (cozy_slippers, penny_loafers, canvas_sneakers, wooden_clogs, oxford_brogues, moccasins)
  const collarY = -7.6;
  const traceShoe = () => {
    ctx.beginPath();
    ctx.moveTo(sHeel + 0.1, collarY);
    ctx.quadraticCurveTo(footCenter, collarY + (isFront ? 1.8 : -0.6), sToe - 2.6, collarY + 0.8);
    ctx.bezierCurveTo(sToe - 1.2, -5.2, sToe + 1.5, -1.4, sToe + 0.4, 1.8);
    ctx.quadraticCurveTo(sToe - 0.5, soleY + 0.1, sToe - 3.0, soleY);
    ctx.lineTo(sHeel + 2.0, soleY);
    ctx.quadraticCurveTo(sHeel - 0.7, soleY - 0.2, sHeel + 0.1, collarY);
    ctx.closePath();
  };
  traceShoe();
  fillWithGrad(baseHex, 18, -20);
  traceShoe();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.92;
  ctx.stroke();

  if (style === 'canvas_sneakers') {
    drawGroundedSole(creamHex, 2.9, 1.4);
    ctx.fillStyle = creamHex;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.78;
    ctx.beginPath();
    ctx.arc(sToe - 2.2, 0.3, 4.0, -Math.PI * 0.58, Math.PI * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      ctx.strokeStyle = creamHex;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(2.0, -5.8);
      ctx.lineTo(5.8, -4.6);
      ctx.moveTo(3.6, -3.5);
      ctx.lineTo(7.2, -2.5);
      ctx.stroke();
    }
  } else if (style === 'wooden_clogs') {
    drawGroundedSole(corkHex, 4.2, 1.9);
    ctx.fillStyle = brassHex;
    for (const sx of [-4.2, 0.8, 5.8]) {
      ctx.beginPath();
      ctx.arc(sx, soleY - 4.4, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'penny_loafers') {
    drawGroundedSole(soleHex, 2.2, 1.0);
    ctx.fillStyle = h.shadeHex(baseHex, -22);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.72;
    ctx.beginPath();
    ctx.roundRect(0.6, -6.2, 5.8, 4.4, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = brassHex;
    ctx.beginPath();
    ctx.ellipse(3.5, -4.0, 1.3, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'oxford_brogues') {
    drawGroundedSole(soleHex, 2.4, 1.1);
    ctx.strokeStyle = h.shadeHex(baseHex, 32);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([1.6, 1.6]);
    ctx.beginPath();
    ctx.arc(sToe - 4.4, -0.8, 4.8, -Math.PI * 0.45, Math.PI * 0.38);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (style === 'cozy_slippers') {
    ctx.fillStyle = creamHex;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.75;
    ctx.beginPath();
    ctx.ellipse(-0.4, collarY + 0.6, 7.6, 2.8, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      ctx.beginPath();
      ctx.arc(sToe - 3.6, -3.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'moccasins') {
    ctx.strokeStyle = creamHex;
    ctx.lineWidth = 1.35;
    ctx.setLineDash([2.0, 1.7]);
    ctx.beginPath();
    ctx.arc(3.6, -2.6, 5.2, -Math.PI * 0.55, Math.PI * 0.45);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  return true;
}

/** 10 additional genuinely distinct Back Hair silhouettes (designed for crisp NE/NW & SE/SW reads) */
export function drawAtelierHairBack(a: ExtendedBackHairArgs): boolean {
  const { ctx, style, m, hairHex, accentHex, inkHex, inkW, isFront, hasHat, finish, h } = a;
  const known = new Set<HairBackStyleId>([
    'pigtails_high',
    'pigtails_low',
    'dutch_crown_braid',
    'bubble_ponytail',
    'space_buns_high',
    'long_wavy_mermaid',
    'bob_flipped_out',
    'mullet_shag',
    'ribbon_low_tail',
    'drill_curls',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const tieColor = isGrey ? '#8A929A' : h.shadeHex(accentHex, 10);
  const topY = m.crownLocalY - (hasHat ? 0.5 : 3.2);
  const cheekW = m.cheekHalfW + (hasHat ? 2.0 : 3.6);
  const baseW = m.baseHalfW + (hasHat ? 1.5 : 2.8);

  const grad = ctx.createRadialGradient(
    isFront ? 8 : -8,
    m.crownLocalY + 26,
    6,
    0,
    m.crownLocalY + m.bodyHeight * 0.45,
    m.baseHalfW * 1.5
  );
  grad.addColorStop(0, h.shadeHex(hairHex, 20));
  grad.addColorStop(0.58, hairHex);
  grad.addColorStop(1, h.shadeHex(hairHex, -24));

  ctx.fillStyle = grad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const rearCx = isFront ? 0 : -11.0;
  const lScale = isFront ? 1 : 1.06;
  const rScale = isFront ? 1 : 0.88;
  const domePeakX = isFront ? 0 : -4.5;
  const hemCx = isFront ? 0 : rearCx;
  const neckW = m.neckHalfW + (hasHat ? 2.2 : 3.8);
  const drawRearCap = (bottomY: number, flare = 0, waveAmp = 0) => {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(-cheekW * lScale, m.faceLocalY + 8);
      ctx.bezierCurveTo(-cheekW * 1.05 * lScale, topY + 12, domePeakX - m.topHalfW * 0.72 * lScale, topY - 1, domePeakX, topY - 1);
      ctx.bezierCurveTo(domePeakX + m.topHalfW * 0.72 * rScale, topY - 1, cheekW * 1.05 * rScale, topY + 12, cheekW * rScale, m.faceLocalY + 8);
      ctx.quadraticCurveTo((neckW + flare * 0.4) * rScale, m.neckLocalY + 2, (baseW * 0.88 + flare) * rScale, bottomY - 10);
      ctx.bezierCurveTo(hemCx + (baseW * 0.76 + flare) * rScale, bottomY + 4, hemCx, bottomY + 7, hemCx - (baseW * 0.76 + flare) * lScale, bottomY + 4);
      ctx.quadraticCurveTo((-baseW * 0.88 - flare) * lScale, bottomY - 10, (-neckW - flare * 0.4) * lScale, m.neckLocalY + 2);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    trace();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    drawHairSheenAndStrands(ctx, {
      hairHex,
      topY,
      endY: bottomY + 4,
      halfW: Math.max(cheekW, baseW + Math.max(0, flare)),
      isFront,
      hasHat,
      cx: isFront ? 3 : rearCx,
      waveAmp,
      shadeHex: h.shadeHex,
    });
    ctx.restore();
    trace();
    ctx.stroke();
  };

  if (style === 'space_buns_high') {
    drawRearCap(m.faceLocalY + 24, -2);
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const bx = isFront
        ? side * (cheekW * 0.78)
        : side < 0
          ? -cheekW * 0.88
          : cheekW * 0.56;
      const by = topY + (isFront ? 10 : isNear ? 12 : 9);
      const rBun = isFront ? 13.8 : isNear ? 14.0 : 11.4;
      const bGrad = ctx.createRadialGradient(bx - 3, by - 4, 2, bx, by, rBun + 0.7);
      bGrad.addColorStop(0, h.shadeHex(hairHex, 26));
      bGrad.addColorStop(0.6, hairHex);
      bGrad.addColorStop(1, h.shadeHex(hairHex, -24));
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bx, by, rBun, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spiral coil swirl + specular arc
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.28)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(bx, by, rBun * 0.59, 0.2, Math.PI * 1.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, rBun * 0.29, Math.PI * 0.9, Math.PI * 2.15);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(bx, by, rBun * 0.70, Math.PI * 1.15, Math.PI * 1.62);
      ctx.stroke();
      // Ribbed bun wrap scrunchie
      ctx.strokeStyle = tieColor;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(bx - side * 3, by + 5, rBun * 0.62, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW;
    }
    return true;
  }

  if (style === 'pigtails_high' || style === 'pigtails_low') {
    const high = style === 'pigtails_high';
    drawRearCap(m.faceLocalY + 26, -1, 2.5);
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const pScale = isFront ? 1 : isNear ? 1.06 : 0.84;
      const px = isFront
        ? side * (cheekW + 2)
        : side < 0
          ? -cheekW - 1
          : cheekW * 0.72;
      const py = (high ? topY + 24 : m.faceLocalY + 18) + (isFront ? 0 : isNear ? 2 : -2);
      const traceTail = () => {
        ctx.beginPath();
        ctx.moveTo(px - side * 4 * pScale, py);
        ctx.bezierCurveTo(
          px + side * 19 * pScale,
          py - (high ? 8 : 2),
          px + side * 23 * pScale,
          py + 28 * pScale,
          px + side * 10 * pScale,
          py + 47 * pScale
        );
        ctx.quadraticCurveTo(px - side * 2 * pScale, py + 32 * pScale, px - side * 6 * pScale, py + 8);
        ctx.closePath();
      };
      ctx.fillStyle = grad;
      traceTail();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px + side * 3 * pScale, py + 4);
      ctx.quadraticCurveTo(px + side * 14 * pScale, py + 18 * pScale, px + side * 9 * pScale, py + 36 * pScale);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.24)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(px - side * 1 * pScale, py + 6);
      ctx.quadraticCurveTo(px + side * 7 * pScale, py + 22 * pScale, px + side * 4 * pScale, py + 40 * pScale);
      ctx.stroke();
      ctx.restore();
      traceTail();
      ctx.stroke();
      // Pleated scrunchie tie with highlight
      ctx.fillStyle = tieColor;
      ctx.beginPath();
      ctx.ellipse(px, py + 3, 5.8 * pScale, 4.4 * pScale, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(px, py + 2, 3.0 * pScale, Math.PI * 1.1, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW;
    }
    return true;
  }

  if (style === 'drill_curls') {
    drawRearCap(m.faceLocalY + 24, 0);
    for (const side of [-1, 1]) {
      const isNear = isFront ? side === -1 : side === 1;
      const dScale = isFront ? 1 : isNear ? 1.04 : 0.84;
      const cx = isFront
        ? side * (cheekW + 5)
        : side < 0
          ? -cheekW - 3
          : cheekW * 0.80;
      for (let i = 0; i < 4; i++) {
        const ry = m.faceLocalY + 8 + i * 11.5;
        const rx = cx + side * (i * 1.1) * dScale;
        const rw = (10.6 - i * 1.35) * dScale;
        const rh = (7.2 - i * 0.5) * dScale;
        ctx.fillStyle = i % 2 === 0 ? hairHex : h.shadeHex(hairHex, -14);
        ctx.beginPath();
        ctx.ellipse(rx, ry, rw, rh, side * -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Spiral ring highlight + inner groove
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry - 0.8, rw * 0.62, Math.PI * 1.15, Math.PI * 1.78);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(42, 24, 16, 0.28)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(rx, ry + 0.6, rw * 0.58, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW;
      }
      // Delicate tip spiral
      ctx.fillStyle = h.shadeHex(hairHex, -16);
      ctx.beginPath();
      ctx.moveTo(cx + side * 2, m.faceLocalY + 48);
      ctx.quadraticCurveTo(cx + side * 7 * dScale, m.faceLocalY + 54, cx + side * 3, m.faceLocalY + 58);
      ctx.quadraticCurveTo(cx - side * 1, m.faceLocalY + 54, cx + side * 2, m.faceLocalY + 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (style === 'bubble_ponytail') {
    const drawBubbles = () => {
      const bx = isFront ? -cheekW * 0.62 : rearCx;
      const startY = m.faceLocalY + 4;
      for (let i = 0; i < 3; i++) {
        const y = startY + i * 15;
        const x = bx - i * 1.4;
        const rx = 10.4 - i * 1.2;
        const ry = 8.9 - i * 0.6;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Bubble glossy highlight + subtle strand arc
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(x - 1, y - 0.5, rx * 0.6, Math.PI * 1.12, Math.PI * 1.7);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(42, 24, 16, 0.2)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x - rx * 0.2, y - ry * 0.72);
        ctx.quadraticCurveTo(x - rx * 0.05, y, x - rx * 0.22, y + ry * 0.72);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW;
        if (i < 2) {
          ctx.fillStyle = tieColor;
          ctx.beginPath();
          ctx.roundRect(x - 5.4, y + 6.4, 10.8, 3.8, 1.9);
          ctx.fill();
          ctx.stroke();
        }
      }
    };
    if (isFront) {
      drawBubbles();
      drawRearCap(m.faceLocalY + 24, -2);
    } else {
      drawRearCap(m.faceLocalY + 26, -2);
      drawBubbles();
    }
    return true;
  }

  if (style === 'dutch_crown_braid') {
    drawRearCap(m.faceLocalY + 28, -1);
    if (!isFront) {
      // Sculpted braided halo wrapping across the back crown biased cleanly toward 3/4 -X spine
      for (let i = -3; i <= 3; i++) {
        const t = i / 3;
        const x = rearCx * 0.65 + t * (cheekW * 0.74);
        const y = m.faceLocalY + 5 + t * t * 10 - t * 2.5;
        ctx.fillStyle = i % 2 === 0 ? h.shadeHex(hairHex, 16) : h.shadeHex(hairHex, -12);
        ctx.beginPath();
        ctx.ellipse(x, y, 7.6, 5.4, t * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(x, y - 0.8, 4.0, Math.PI * 1.15, Math.PI * 1.78);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW;
      }
    }
    return true;
  }

  if (style === 'long_wavy_mermaid') {
    const bottomY = m.bottomLocalY - 4;
    const traceMermaid = () => {
      ctx.beginPath();
      ctx.moveTo(-cheekW * lScale, m.faceLocalY + 8);
      ctx.bezierCurveTo(-cheekW * 1.05 * lScale, topY + 12, domePeakX - m.topHalfW * 0.72 * lScale, topY, domePeakX, topY);
      ctx.bezierCurveTo(domePeakX + m.topHalfW * 0.72 * rScale, topY, cheekW * 1.05 * rScale, topY + 12, cheekW * rScale, m.faceLocalY + 8);
      ctx.quadraticCurveTo((baseW + 10) * rScale, m.chestLocalY + 10, (baseW + 4) * rScale, m.chestLocalY + 28);
      ctx.quadraticCurveTo((baseW + 11) * rScale, bottomY - 12, hemCx + baseW * 0.78 * rScale, bottomY);
      ctx.quadraticCurveTo(hemCx + baseW * 0.35 * rScale, bottomY + 7, hemCx, bottomY + 2);
      ctx.quadraticCurveTo(hemCx - baseW * 0.35 * lScale, bottomY + 7, -baseW * 0.78 * lScale, bottomY);
      ctx.quadraticCurveTo((-baseW - 11) * lScale, bottomY - 12, (-baseW - 4) * lScale, m.chestLocalY + 28);
      ctx.quadraticCurveTo((-baseW - 10) * lScale, m.chestLocalY + 10, -cheekW * lScale, m.faceLocalY + 8);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceMermaid();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    drawHairSheenAndStrands(ctx, {
      hairHex,
      topY,
      endY: bottomY + 4,
      halfW: baseW + 8,
      isFront,
      hasHat,
      cx: isFront ? 3 : rearCx,
      waveAmp: 6.0,
      shadeHex: h.shadeHex,
    });
    if (!isFront) {
      // Lustrous 3/4-biased S-wave sheen bands
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
      ctx.lineWidth = 2.8;
      for (const wy of [m.chestLocalY + 4, m.chestLocalY + 24, m.chestLocalY + 44]) {
        ctx.beginPath();
        ctx.moveTo(-baseW * 0.74, wy);
        ctx.quadraticCurveTo(rearCx * 0.65 - baseW * 0.22, wy - 7, rearCx * 0.65, wy);
        ctx.quadraticCurveTo(rearCx * 0.4 + baseW * 0.26, wy + 7, baseW * 0.68, wy);
        ctx.stroke();
      }
    }
    ctx.restore();
    traceMermaid();
    ctx.stroke();
    return true;
  }

  if (style === 'bob_flipped_out') {
    const by = m.chestLocalY + 10;
    const traceBob = () => {
      ctx.beginPath();
      ctx.moveTo(-cheekW * lScale, m.faceLocalY + 8);
      ctx.bezierCurveTo(-cheekW * 1.04 * lScale, topY + 12, domePeakX - m.topHalfW * 0.72 * lScale, topY, domePeakX, topY);
      ctx.bezierCurveTo(domePeakX + m.topHalfW * 0.72 * rScale, topY, cheekW * 1.04 * rScale, topY + 12, cheekW * rScale, m.faceLocalY + 8);
      ctx.quadraticCurveTo((cheekW + 14) * rScale, by - 4, (cheekW + 12) * rScale, by + 3);
      ctx.quadraticCurveTo(hemCx + cheekW * 0.5 * rScale, by + 7, hemCx, by + 3);
      ctx.quadraticCurveTo(hemCx - cheekW * 0.5 * lScale, by + 7, (-cheekW - 13) * lScale, by + 3);
      ctx.quadraticCurveTo((-cheekW - 14) * lScale, by - 4, -cheekW * lScale, m.faceLocalY + 8);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceBob();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    drawHairSheenAndStrands(ctx, {
      hairHex,
      topY,
      endY: by + 6,
      halfW: cheekW + 10,
      isFront,
      hasHat,
      cx: isFront ? 3 : rearCx,
      waveAmp: 2.8,
      shadeHex: h.shadeHex,
    });
    if (!isFront) {
      // Bright flipped-hem kick highlight shifted to 3/4 -X spine
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.3)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-cheekW - 9, by - 1);
      ctx.quadraticCurveTo(hemCx - cheekW * 0.35, by + 3.5, hemCx, by);
      ctx.quadraticCurveTo(hemCx + cheekW * 0.45, by + 3.5, (cheekW + 9) * rScale, by - 1);
      ctx.stroke();
    }
    ctx.restore();
    traceBob();
    ctx.stroke();
    return true;
  }

  if (style === 'mullet_shag') {
    const by = m.chestLocalY + 34;
    const traceMullet = () => {
      ctx.beginPath();
      ctx.moveTo(-cheekW * lScale, m.faceLocalY + 8);
      ctx.bezierCurveTo(-cheekW * 1.06 * lScale, topY + 12, domePeakX - m.topHalfW * 0.72 * lScale, topY - 1, domePeakX, topY - 1);
      ctx.bezierCurveTo(domePeakX + m.topHalfW * 0.72 * rScale, topY - 1, cheekW * 1.06 * rScale, topY + 12, cheekW * rScale, m.faceLocalY + 8);
      ctx.quadraticCurveTo((cheekW + 8) * rScale, m.neckLocalY + 6, (cheekW - 2) * rScale, m.chestLocalY + 14);
      ctx.quadraticCurveTo(baseW * 0.94 * rScale, by - 4, hemCx + baseW * 0.72 * rScale, by + 2);
      ctx.quadraticCurveTo(hemCx + baseW * 0.44 * rScale, by - 2, hemCx + baseW * 0.28 * rScale, by - 8);
      ctx.quadraticCurveTo(hemCx + baseW * 0.14 * rScale, by + 8, hemCx, by + 6);
      ctx.quadraticCurveTo(hemCx - baseW * 0.14 * lScale, by + 8, hemCx - baseW * 0.28 * lScale, by - 8);
      ctx.quadraticCurveTo(hemCx - baseW * 0.44 * lScale, by - 2, -baseW * 0.72 * lScale, by + 2);
      ctx.quadraticCurveTo(-baseW * 0.94 * lScale, by - 4, (-cheekW + 2) * lScale, m.chestLocalY + 14);
      ctx.quadraticCurveTo((-cheekW - 8) * lScale, m.neckLocalY + 6, -cheekW * lScale, m.faceLocalY + 8);
      ctx.closePath();
    };
    ctx.fillStyle = grad;
    traceMullet();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, 'felted_wool', finish);
    drawHairSheenAndStrands(ctx, {
      hairHex,
      topY,
      endY: by + 4,
      halfW: cheekW + 4,
      isFront,
      hasHat,
      cx: isFront ? 3 : rearCx,
      waveAmp: 3.0,
      shadeHex: h.shadeHex,
    });
    if (!isFront) {
      // Feathered upper-crown ridge biased to -X spine
      ctx.strokeStyle = 'rgba(42, 24, 16, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-cheekW + 4, m.chestLocalY + 10);
      ctx.lineTo(hemCx - cheekW * 0.42, m.chestLocalY + 17);
      ctx.lineTo(hemCx, m.chestLocalY + 11);
      ctx.lineTo(hemCx + cheekW * 0.48, m.chestLocalY + 17);
      ctx.lineTo((cheekW - 4) * rScale, m.chestLocalY + 10);
      ctx.stroke();
    }
    ctx.restore();
    traceMullet();
    ctx.stroke();
    return true;
  }

  // ribbon_low_tail
  drawRearCap(m.faceLocalY + 26, 0);
  const rx = isFront ? -cheekW * 0.55 : rearCx;
  const ry = m.chestLocalY + 2;
  const traceRibbonTail = () => {
    ctx.beginPath();
    ctx.moveTo(rx - 8, ry);
    ctx.quadraticCurveTo(rx - 14, ry + 26, rx - 4, ry + 41);
    ctx.quadraticCurveTo(rx + 12, ry + 28, rx + 8, ry);
    ctx.closePath();
  };
  ctx.fillStyle = grad;
  traceRibbonTail();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(rx - 3, ry + 5);
  ctx.quadraticCurveTo(rx - 6, ry + 20, rx - 2, ry + 34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(42, 24, 16, 0.22)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(rx + 3, ry + 5);
  ctx.quadraticCurveTo(rx + 4, ry + 22, rx + 1, ry + 35);
  ctx.stroke();
  ctx.restore();
  traceRibbonTail();
  ctx.stroke();
  // Oversized ribbon bow at nape with loop fold creases & swallowtail streamers
  ctx.fillStyle = 'rgba(28, 16, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(rx, ry + 3, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tieColor;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(rx, ry + 1);
    ctx.quadraticCurveTo(rx + s * 6, ry + 11, rx + s * 9.5, ry + 18.5);
    ctx.lineTo(rx + s * 5.0, ry + 15.2);
    ctx.lineTo(rx + s * 2.2, ry + 18.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(rx + s * 9, ry, 8.8, 5.4, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx + s * 4, ry - 2.6);
    ctx.lineTo(rx + s * 11.5, ry - 1.5);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
  }
  ctx.beginPath();
  ctx.roundRect(rx - 3.8, ry - 3.4, 7.6, 6.8, 2.8);
  ctx.fill();
  ctx.stroke();
  return true;
}

/** 10 additional genuinely distinct Garments clipped cleanly inside the seamless capsule contour */
export function drawAtelierGarment(a: ExtendedGarmentArgs): boolean {
  const { ctx, style, m, colorHex, pattern, woolHex, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<GarmentStyleId>([
    'cable_knit_pullover',
    'peacoat_double',
    'hooded_poncho',
    'cropped_bolero',
    'overalls_denim',
    'peter_pan_blouse',
    'varsity_jacket',
    'shawl_cardigan',
    'tunic_belted',
    'parka_fur_trim',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const collarY = m.chestLocalY - 7 + (isFront ? 0 : -1.5);
  const collarDrop = isFront ? 9.5 : -3.5;
  const cx = isFront ? 8.0 : -10.5;
  const hemY = style === 'cropped_bolero' ? m.chestLocalY + 24 : m.bottomLocalY + 5;
  const collarHW = h.halfWidthAtY(m, collarY) + 2;
  const creamHex = isGrey ? '#E6EAEE' : '#F4ECE0';
  const brassHex = isGrey ? '#CFD5DC' : '#DFB25C';

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();

  const grad = ctx.createLinearGradient(-m.baseHalfW, collarY, m.baseHalfW, hemY);
  grad.addColorStop(0, h.shadeHex(colorHex, isFront ? -18 : 10));
  grad.addColorStop(0.55, h.shadeHex(colorHex, 10));
  grad.addColorStop(1, h.shadeHex(colorHex, -22));

  // Base torso wrap
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-collarHW, collarY);
  ctx.quadraticCurveTo(cx, collarY + collarDrop, collarHW, collarY);
  ctx.lineTo(m.baseHalfW + 8, hemY);
  ctx.lineTo(-m.baseHalfW - 8, hemY);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  h.applyPattern(ctx, pattern, finish);
  ctx.restore();

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'cable_knit_pullover') {
    // Braided vertical cable ribs + curved 3/4 chunky ribbed hem
    ctx.strokeStyle = h.shadeHex(colorHex, -26);
    ctx.lineWidth = 2.0;
    for (const bx of [cx - 18, cx, cx + 18]) {
      for (let y = collarY + 12; y < hemY - 14; y += 11) {
        ctx.beginPath();
        ctx.ellipse(bx, y, 4.2, 5.4, 0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const rDrop = isFront ? 4.0 : -3.0;
    ctx.fillStyle = h.shadeHex(colorHex, -12);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.8;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, m.bottomLocalY - 11);
    ctx.quadraticCurveTo(cx, m.bottomLocalY - 11 + rDrop, m.baseHalfW + 4, m.bottomLocalY - 11);
    ctx.lineTo(m.baseHalfW + 4, m.bottomLocalY + 4);
    ctx.lineTo(-m.baseHalfW - 4, m.bottomLocalY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'peacoat_double') {
    if (isFront) {
      // Wide notched lapels + 2x3 brass anchor buttons with glints & lapel stitching
      ctx.fillStyle = h.shadeHex(colorHex, 12);
      ctx.beginPath();
      ctx.moveTo(cx - 19, collarY + 1);
      ctx.lineTo(cx - 2, collarY + 24);
      ctx.lineTo(cx - 24, collarY + 19);
      ctx.closePath();
      ctx.moveTo(cx + 19, collarY + 1);
      ctx.lineTo(cx + 2, collarY + 24);
      ctx.lineTo(cx + 24, collarY + 19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([2, 2.2]);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - 17, collarY + 4);
      ctx.lineTo(cx - 5, collarY + 21);
      ctx.moveTo(cx + 17, collarY + 4);
      ctx.lineTo(cx + 5, collarY + 21);
      ctx.stroke();
      ctx.restore();
      for (const by of [collarY + 28, collarY + 41, collarY + 54]) {
        for (const bx of [cx - 8, cx + 8]) {
          ctx.fillStyle = brassHex;
          ctx.beginPath();
          ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 252, 238, 0.65)';
          ctx.beginPath();
          ctx.arc(bx - 0.7, by - 0.7, 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    } else {
      // Back martingale half-belt + button tabs + center vent seam
      ctx.fillStyle = h.shadeHex(colorHex, -14);
      ctx.beginPath();
      ctx.roundRect(cx - 22, m.chestLocalY + 24, 44, 7.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = brassHex;
      for (const bx of [cx - 16, cx + 16]) {
        ctx.beginPath();
        ctx.arc(bx, m.chestLocalY + 27.7, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, m.chestLocalY + 32);
      ctx.lineTo(cx, m.bottomLocalY - 4);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    }
  } else if (style === 'hooded_poncho') {
    // Draped curved 3/4 zigzag tribal stripe band + bottom tassel fringe + back hood seam
    const stripeDrop = isFront ? 5.0 : -3.0;
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, m.chestLocalY + 26);
    ctx.quadraticCurveTo(cx, m.chestLocalY + 26 + stripeDrop, m.baseHalfW + 4, m.chestLocalY + 26);
    ctx.lineTo(m.baseHalfW + 4, m.chestLocalY + 35);
    ctx.quadraticCurveTo(cx, m.chestLocalY + 35 + stripeDrop, -m.baseHalfW - 4, m.chestLocalY + 35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = h.shadeHex(colorHex, -32);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let x = -m.baseHalfW; x <= m.baseHalfW; x += 10) {
      const yOff = (1 - Math.abs(x) / Math.max(1, m.baseHalfW)) * stripeDrop * 0.55;
      ctx.moveTo(x, m.chestLocalY + 28 + yOff);
      ctx.lineTo(x + 5, m.chestLocalY + 33 + yOff);
      ctx.lineTo(x + 10, m.chestLocalY + 28 + yOff);
    }
    ctx.stroke();
    // Bottom fringe tassels
    ctx.strokeStyle = creamHex;
    ctx.lineWidth = 2.1;
    for (let x = -m.baseHalfW + 3; x <= m.baseHalfW - 3; x += 6.5) {
      ctx.beginPath();
      ctx.moveTo(x, m.bottomLocalY - 7);
      ctx.lineTo(x, m.bottomLocalY + 1);
      ctx.stroke();
    }
    if (!isFront) {
      ctx.fillStyle = h.shadeHex(colorHex, -10);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - 22, collarY + 1);
      ctx.quadraticCurveTo(cx, collarY + 24, cx + 22, collarY + 1);
      ctx.quadraticCurveTo(cx, collarY - 5, cx - 22, collarY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, collarY + 2);
      ctx.lineTo(cx * 0.9, collarY + 18);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.85;
  } else if (style === 'cropped_bolero') {
    const bDrop = isFront ? 4.0 : -3.0;
    // Under-shirt showing below cropped scalloped bolero hem
    ctx.fillStyle = woolHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, hemY - 2);
    ctx.lineTo(m.baseHalfW + 4, hemY - 2);
    ctx.lineTo(m.baseHalfW + 4, m.bottomLocalY + 6);
    ctx.lineTo(-m.baseHalfW - 4, m.bottomLocalY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = inkHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 2, hemY - 2);
    ctx.quadraticCurveTo(cx, hemY - 2 + bDrop, m.baseHalfW + 2, hemY - 2);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([2, 2.2]);
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW + 2, hemY - 5.2);
    ctx.quadraticCurveTo(cx, hemY - 5.2 + bDrop, m.baseHalfW - 2, hemY - 5.2);
    ctx.stroke();
    ctx.restore();
    if (isFront) {
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.moveTo(cx - 10, collarY + 2);
      ctx.lineTo(cx, hemY + 1);
      ctx.lineTo(cx + 10, collarY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx, collarY + 14, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'overalls_denim') {
    // Cream under-tee + curved 3/4 denim waist; bib on front SE/SW, crossed X-straps & hip pockets on back NE/NW!
    const waistY = collarY + 25;
    const wDrop = isFront ? 4.5 : -3.5;
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.moveTo(-collarHW, collarY);
    ctx.quadraticCurveTo(cx, collarY + collarDrop, collarHW, collarY);
    ctx.lineTo(m.baseHalfW + 6, waistY + 4);
    ctx.quadraticCurveTo(cx, waistY + 4 + wDrop, -m.baseHalfW - 6, waistY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(cx - 21, collarY + 12, 42, 22, 4);
      ctx.fill();
      ctx.stroke();
      // Bib pocket + amber contrast topstitch
      ctx.fillStyle = h.shadeHex(colorHex, -8);
      ctx.beginPath();
      ctx.roundRect(cx - 10, collarY + 18, 20, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = isGrey ? 'rgba(235,238,242,0.55)' : 'rgba(232, 182, 92, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(cx - 18.5, collarY + 14.5, 37, 17, 2.5);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(cx - 15, collarY + 14);
      ctx.lineTo(-collarHW, collarY - 4);
      ctx.moveTo(cx + 15, collarY + 14);
      ctx.lineTo(collarHW, collarY - 4);
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      for (const gx of [cx - 15, cx + 15]) {
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.arc(gx, collarY + 15, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,244,0.7)';
        ctx.beginPath();
        ctx.arc(gx - 0.6, collarY + 14.4, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Rear crossed X-straps + stitched rear hip pockets
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(-collarHW, collarY - 4);
      ctx.quadraticCurveTo(cx * 0.7, collarY + 10, cx + 16, waistY + 2);
      ctx.moveTo(collarHW, collarY - 4);
      ctx.quadraticCurveTo(cx * 0.7, collarY + 10, cx - 16, waistY + 2);
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.fillStyle = h.shadeHex(colorHex, -8);
      for (const px of [cx - 17, cx + 11]) {
        ctx.beginPath();
        ctx.roundRect(px - 7, waistY + 10, 14, 13, 3);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (style === 'peter_pan_blouse') {
    // Iconic rounded double cream Peter Pan collar (front & rear yoke!) with delicate scallop piping
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    if (isFront) {
      ctx.ellipse(cx - 12, collarY + 8, 12.5, 6.2, 0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, collarY + 8, 12.5, 6.2, -0.25, 0, Math.PI * 2);
    } else {
      ctx.ellipse(cx - 11.5, collarY + 3, 12.0, 5.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(cx + 9.5, collarY + 2.5, 10.2, 4.6, 0.15, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([1.6, 2.2]);
    ctx.strokeStyle = 'rgba(130, 102, 82, 0.36)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (isFront) {
      ctx.ellipse(cx - 12, collarY + 8, 9.6, 4.0, 0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, collarY + 8, 9.6, 4.0, -0.25, 0, Math.PI * 2);
    } else {
      ctx.ellipse(cx - 11.5, collarY + 3, 9.2, 3.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(cx + 9.5, collarY + 2.5, 7.6, 2.8, 0.15, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
    if (isFront) {
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.arc(cx, collarY + 22, 1.9, 0, Math.PI * 2);
      ctx.arc(cx, collarY + 34, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'varsity_jacket') {
    // Curved 3/4 striped collar/hem ribbing + cream snap placket + varsity chest letter patch
    const vDrop = isFront ? 4.2 : -2.4;
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, m.bottomLocalY - 12);
    ctx.quadraticCurveTo(cx, m.bottomLocalY - 12 + vDrop, m.baseHalfW + 4, m.bottomLocalY - 12);
    ctx.lineTo(m.baseHalfW + 4, m.bottomLocalY + 2);
    ctx.lineTo(-m.baseHalfW - 4, m.bottomLocalY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, m.bottomLocalY - 8);
    ctx.quadraticCurveTo(cx, m.bottomLocalY - 8 + vDrop, m.baseHalfW + 4, m.bottomLocalY - 8);
    ctx.lineTo(m.baseHalfW + 4, m.bottomLocalY - 4.5);
    ctx.quadraticCurveTo(cx, m.bottomLocalY - 4.5 + vDrop, -m.baseHalfW - 4, m.bottomLocalY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.18)';
    ctx.lineWidth = 0.9;
    const hwHem = m.baseHalfW + 4;
    for (let i = -5; i <= 5; i++) {
      const fRib = i / 5;
      const rx = isFront ? cx + fRib * hwHem * 0.92 : cx + fRib * hwHem * (fRib > 0 ? 0.68 : 0.95);
      const arch = (1 - fRib * fRib) * vDrop;
      ctx.beginPath();
      ctx.moveTo(rx, m.bottomLocalY - 11.5 + arch);
      ctx.lineTo(rx, m.bottomLocalY - 1 + arch);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.85;
    if (isFront) {
      ctx.beginPath();
      ctx.moveTo(cx, collarY + 8);
      ctx.lineTo(cx, m.bottomLocalY - 10);
      ctx.stroke();
      // Cream snap buttons
      ctx.fillStyle = creamHex;
      for (const sy of [collarY + 18, collarY + 29, collarY + 40]) {
        ctx.beginPath();
        ctx.arc(cx, sy, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Varsity chenille letter patch
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.roundRect(cx + 8, collarY + 16, 13, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = h.shadeHex(colorHex, -20);
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(cx + 12, collarY + 25.5);
      ctx.lineTo(cx + 14.5, collarY + 19.2);
      ctx.lineTo(cx + 17, collarY + 25.5);
      ctx.moveTo(cx + 12.8, collarY + 23.2);
      ctx.lineTo(cx + 16.2, collarY + 23.2);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    }
  } else if (style === 'shawl_cardigan') {
    // Plush wide shawl collar folding softly over front V or nape with rib creases
    ctx.fillStyle = h.shadeHex(colorHex, 16);
    if (isFront) {
      ctx.beginPath();
      ctx.moveTo(-24, collarY);
      ctx.quadraticCurveTo(cx - 18, collarY + 26, cx, collarY + 34);
      ctx.quadraticCurveTo(cx + 18, collarY + 26, 24, collarY);
      ctx.quadraticCurveTo(cx, collarY + 14, -24, collarY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.2)';
      ctx.lineWidth = 1.05;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 7, collarY + 6);
        ctx.lineTo(cx + i * 5.2, collarY + 20);
        ctx.stroke();
      }
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.fillStyle = isGrey ? '#707780' : '#7E5438';
      ctx.beginPath();
      ctx.arc(cx, collarY + 41, 2.5, 0, Math.PI * 2);
      ctx.arc(cx, collarY + 52, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 22, collarY - 1);
      ctx.quadraticCurveTo(cx, collarY - 5, cx + 22, collarY - 1);
      ctx.quadraticCurveTo(cx, collarY + 11, cx - 22, collarY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.2)';
      ctx.lineWidth = 1.05;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 7.5, collarY - 1);
        ctx.lineTo(cx + i * 6.5, collarY + 5.5);
        ctx.stroke();
      }
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    }
  } else if (style === 'tunic_belted') {
    // Curved 3/4 leather waist belt + brass buckle + eyelets
    const beltY = m.chestLocalY + 22;
    const beltDrop = isFront ? 4.8 : -3.2;
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
    ctx.lineWidth = 1.25;
    for (const px of [-18, -6, 6, 18]) {
      ctx.beginPath();
      ctx.moveTo(cx + px, beltY + 7.5);
      ctx.lineTo(cx + px * 1.15, m.bottomLocalY - 1);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.85;
    ctx.fillStyle = isGrey ? '#687078' : '#5E3D2A';
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, beltY);
    ctx.quadraticCurveTo(cx, beltY + beltDrop, m.baseHalfW + 4, beltY);
    ctx.lineTo(m.baseHalfW + 4, beltY + 7.5);
    ctx.quadraticCurveTo(cx, beltY + 7.5 + beltDrop, -m.baseHalfW - 4, beltY + 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      const bY = beltY + beltDrop * 0.5;
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.roundRect(cx - 5, bY - 1, 10, 9.5, 2);
      ctx.fill();
      ctx.stroke();
      // Inner buckle frame + keeper eyelets
      ctx.fillStyle = isGrey ? '#687078' : '#5E3D2A';
      ctx.fillRect(cx - 2.4, bY + 1.4, 4.8, 4.7);
      ctx.fillStyle = 'rgba(255, 244, 224, 0.55)';
      ctx.beginPath();
      ctx.arc(cx + 11, bY + 3.4, 0.9, 0, Math.PI * 2);
      ctx.arc(cx + 16, bY + 3.0, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'parka_fur_trim') {
    // Cozy shearling fur hood trim wrapping neckline + tuft arcs + wooden toggle cords
    ctx.fillStyle = creamHex;
    for (let i = -3; i <= 3; i++) {
      const fx = cx * 0.65 + i * 9.5;
      const fy = collarY + 3 + (isFront ? (1 - Math.abs(i) / 4) * 6 : -(1 - Math.abs(i) / 4) * 3.5);
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(fx, fy - 1.2, 4.2, Math.PI * 1.15, Math.PI * 1.78);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    }
    if (isFront) {
      for (const ty of [collarY + 22, collarY + 36]) {
        // Braided leather cord loop
        ctx.strokeStyle = isGrey ? '#5A626A' : '#4E3120';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 11, ty + 2.2);
        ctx.lineTo(cx + 11, ty + 2.2);
        ctx.stroke();
        // Horn/wood toggle button
        ctx.fillStyle = isGrey ? '#707880' : '#6A442C';
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = inkW * 0.8;
        ctx.beginPath();
        ctx.roundRect(cx - 7, ty, 14, 4.4, 2.2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Collar trim stroke
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.85;
  ctx.beginPath();
  ctx.moveTo(-collarHW, collarY);
  ctx.quadraticCurveTo(cx, collarY + collarDrop, collarHW, collarY);
  ctx.stroke();

  ctx.restore();

  // Re-stroke seamless outer capsule ink contour
  h.traceCapsule(ctx, m);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.stroke();
  return true;
}

/** 8 additional genuinely distinct full-wrap Apron silhouettes */
export function drawAtelierApron(a: ExtendedApronArgs): boolean {
  const { ctx, style, m, colorHex, pattern, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<ApronStyleId>([
    'ruffle_pinafore',
    'tiered_patisserie',
    'japanese_h_back',
    'butcher_stripe_apron',
    'floral_garden_apron',
    'waxed_roaster_apron',
    'tuxedo_sommelier',
    'split_leg_potter',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const creamHex = isGrey ? '#E6EAEE' : '#F5EEE2';
  const leatherHex = isGrey ? '#687078' : '#613E29';
  const brassHex = isGrey ? '#CFD5DC' : '#DFB25C';
  const waistY = m.chestLocalY + 14;
  const bottomY = m.bottomLocalY + 3;
  const cx = isFront ? 7.0 : -10.5;
  const shoulderExitY = m.neckLocalY + 3;
  const shoulderEdgeHW = h.halfWidthAtY(m, shoulderExitY) + 4.5;
  const isWaistOnly = style === 'tuxedo_sommelier';

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();

  const grad = ctx.createLinearGradient(-m.baseHalfW, waistY - 14, m.baseHalfW, bottomY);
  grad.addColorStop(0, h.shadeHex(colorHex, -18));
  grad.addColorStop(0.5, h.shadeHex(colorHex, 10));
  grad.addColorStop(1, h.shadeHex(colorHex, -22));

  // Full wrap-around skirt covering both front & back
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-m.baseHalfW - 4, waistY + 2);
  ctx.quadraticCurveTo(cx, waistY + (isFront ? 6 : -4), m.baseHalfW + 4, waistY + 2);
  ctx.lineTo(m.baseHalfW + 6, bottomY);
  ctx.lineTo(-m.baseHalfW - 6, bottomY);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  h.applyPattern(ctx, pattern, finish);
  ctx.restore();

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isFront) {
    // Upper bib for non-waist aprons
    if (!isWaistOnly) {
      // Shoulder straps wrapping cleanly to silhouette edge
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(cx - 16, waistY - 10);
      ctx.quadraticCurveTo(cx - 25, m.chestLocalY - 4, -shoulderEdgeHW, shoulderExitY);
      ctx.moveTo(cx + 16, waistY - 10);
      ctx.quadraticCurveTo(cx + 25, m.chestLocalY - 4, shoulderEdgeHW, shoulderExitY);
      ctx.stroke();
      ctx.strokeStyle = style === 'waxed_roaster_apron' ? leatherHex : colorHex;
      ctx.lineWidth = 4.2;
      ctx.stroke();

      ctx.fillStyle = grad;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.beginPath();
      ctx.roundRect(cx - 19, waistY - 14, 38, 22, 4);
      ctx.fill();
      ctx.stroke();
    }

    if (style === 'ruffle_pinafore') {
      // Scalloped cream lace shoulder ruffles + eyelet dots + stitched bib rim
      ctx.fillStyle = creamHex;
      for (const sx of [cx - 21, cx + 21]) {
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(sx, waistY - 12 + i * 6.5, 4.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(130, 102, 82, 0.25)';
          ctx.beginPath();
          ctx.arc(sx, waistY - 12 + i * 6.5, 1.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = creamHex;
        }
      }
      ctx.save();
      ctx.setLineDash([1.8, 2.1]);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.48)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.roundRect(cx - 16, waistY - 11.5, 32, 17, 3);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'tiered_patisserie') {
      // Two scalloped patisserie skirt tiers with delicate cream lace dots
      ctx.strokeStyle = inkHex;
      for (const ty of [waistY + 14, waistY + 29]) {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.moveTo(-m.baseHalfW - 2, ty);
        for (let x = -m.baseHalfW; x <= m.baseHalfW; x += 12) {
          ctx.quadraticCurveTo(x + 6, ty + 6, x + 12, ty);
        }
        ctx.stroke();
        for (let x = -m.baseHalfW + 6; x <= m.baseHalfW - 6; x += 12) {
          ctx.beginPath();
          ctx.arc(x, ty - 2.2, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'butcher_stripe_apron') {
      // Bold vertical café butcher stripes + stitched pocket band
      ctx.fillStyle = creamHex;
      for (let x = -m.baseHalfW + 4; x < m.baseHalfW; x += 12) {
        ctx.fillRect(x, waistY + 4, 4.2, bottomY - waistY);
      }
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.25)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(cx - 14, waistY + 12, 28, 12, 3);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    } else if (style === 'floral_garden_apron') {
      // Embroidered botanical flowers & leaves on stitched front pocket
      ctx.fillStyle = h.shadeHex(colorHex, -12);
      ctx.beginPath();
      ctx.roundRect(cx - 15, waistY + 10, 30, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([1.8, 2]);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.42)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.roundRect(cx - 13, waistY + 12, 26, 11, 2.5);
      ctx.stroke();
      ctx.restore();
      for (const fx of [cx - 7, cx + 7]) {
        ctx.fillStyle = isGrey ? '#8C949C' : '#6A9A6B';
        ctx.beginPath();
        ctx.ellipse(fx - 3.2, waistY + 19.6, 2.4, 1.2, -0.5, 0, Math.PI * 2);
        ctx.ellipse(fx + 3.2, waistY + 19.6, 2.4, 1.2, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isGrey ? '#E2E6EA' : '#F3C7C9';
        ctx.beginPath();
        ctx.arc(fx, waistY + 17.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.arc(fx, waistY + 17.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'waxed_roaster_apron') {
      // Leather chest pocket + tucked brass pen + riveted hip pocket
      ctx.fillStyle = leatherHex;
      ctx.beginPath();
      ctx.roundRect(cx - 12, waistY - 8, 24, 11, 2.5);
      ctx.roundRect(cx - 16, waistY + 10, 32, 16, 3);
      ctx.fill();
      ctx.stroke();
      // Tucked thermometer / pen sticking from chest pocket
      ctx.strokeStyle = brassHex;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx + 6, waistY - 7);
      ctx.lineTo(cx + 7.5, waistY - 14);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([1.8, 2]);
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.42)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.roundRect(cx - 14, waistY + 12, 28, 12, 2);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      for (const rx of [cx - 15, cx + 15]) {
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.arc(rx, waistY + 12, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,244,0.7)';
        ctx.beginPath();
        ctx.arc(rx - 0.5, waistY + 11.4, 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'tuxedo_sommelier') {
      // Crisp curved 3/4 pleated waist sash + folded side towel with stripe
      const sDrop = 4.6;
      ctx.fillStyle = h.shadeHex(colorHex, 18);
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW - 4, waistY);
      ctx.quadraticCurveTo(cx, waistY + sDrop, m.baseHalfW + 4, waistY);
      ctx.lineTo(m.baseHalfW + 4, waistY + 7.5);
      ctx.quadraticCurveTo(cx, waistY + 7.5 + sDrop, -m.baseHalfW - 4, waistY + 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.25)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-m.baseHalfW, waistY + 3.8);
      ctx.quadraticCurveTo(cx, waistY + 3.8 + sDrop, m.baseHalfW, waistY + 3.8);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.roundRect(cx + 12, waistY + 7, 10, 18, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGrey ? '#8A929A' : '#B8544A';
      ctx.fillRect(cx + 12.6, waistY + 20, 8.8, 2.2);
    } else if (style === 'split_leg_potter') {
      // Center vertical potter's leg split + side tool pockets with bartack rivets
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, waistY + 16);
      ctx.lineTo(cx, bottomY);
      ctx.stroke();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx, waistY + 16.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.36)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(cx - 19, waistY + 11, 13, 12, 2);
      ctx.roundRect(cx + 6, waistY + 11, 13, 12, 2);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
    }
  } else {
    // BACK VIEW (NE / NW): continuous over-shoulder straps (H-back or X-back) + rear waist belt + tied bow
    if (!isWaistOnly) {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      if (style === 'japanese_h_back') {
        // Distinct H-back horizontal crossbar shifted around 3/4 rear spine!
        ctx.moveTo(-shoulderEdgeHW, shoulderExitY);
        ctx.lineTo(cx - 14, waistY + 4);
        ctx.moveTo(shoulderEdgeHW, shoulderExitY);
        ctx.lineTo(cx + 14, waistY + 4);
        ctx.moveTo(cx - 16, m.chestLocalY - 1);
        ctx.lineTo(cx + 16, m.chestLocalY - 1);
      } else {
        ctx.moveTo(-shoulderEdgeHW, shoulderExitY);
        ctx.quadraticCurveTo(cx * 0.7, m.chestLocalY + 2, cx + 18, waistY + 4);
        ctx.moveTo(shoulderEdgeHW, shoulderExitY);
        ctx.quadraticCurveTo(cx * 0.7, m.chestLocalY + 2, cx - 18, waistY + 4);
      }
      ctx.stroke();
      ctx.strokeStyle = style === 'waxed_roaster_apron' ? leatherHex : colorHex;
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }

    // Rear waist tie band + stitched edge + plump bow with creases
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 7.0;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 2, waistY + 3);
    ctx.quadraticCurveTo(cx, waistY - 2, m.baseHalfW + 2, waistY + 3);
    ctx.stroke();
    ctx.strokeStyle = h.shadeHex(colorHex, -8);
    ctx.lineWidth = 4.0;
    ctx.stroke();

    ctx.fillStyle = h.shadeHex(colorHex, 8);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx - 9, waistY + 2, 8.2, 4.6, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 9, waistY + 2, 8.2, 4.6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.28)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx - 12, waistY + 2.4);
    ctx.lineTo(cx - 5.5, waistY + 2.0);
    ctx.moveTo(cx + 12, waistY + 2.4);
    ctx.lineTo(cx + 5.5, waistY + 2.0);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.8;
    ctx.beginPath();
    ctx.arc(cx, waistY + 2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  h.traceCapsule(ctx, m);
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.stroke();
  return true;
}

/** 10 additional genuinely distinct direction-aware Scarf/Bag/Neckwear silhouettes */
export function drawAtelierScarfOrBag(a: ExtendedScarfBagArgs): boolean {
  const { ctx, style, m, colorHex, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<ScarfOrBagStyleId>([
    'knotted_ascot',
    'pearl_necklace',
    'bandana_bib',
    'drawstring_pack',
    'wicker_basket_strap',
    'crossbody_heart_bag',
    'tool_holster_belt',
    'capelet_shoulder',
    'plush_boa',
    'guitar_strap_pack',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const sy = m.neckLocalY + 3.2 + (isFront ? 0.5 : -1.2);
  const hw = h.halfWidthAtY(m, sy) + 2.6;
  const cx = isFront ? 8.0 : -10.5;
  const brassHex = isGrey ? '#CFD5DC' : '#DFB25C';

  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.88;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (style === 'knotted_ascot') {
    // Neck ring wraps 360°, draped silk tails ONLY in front
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 7.6;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, sy);
    ctx.quadraticCurveTo(cx, sy + (isFront ? 10 : -3), hw - 3, sy);
    ctx.stroke();
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    if (isFront) {
      ctx.fillStyle = colorHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - 5, sy + 7);
      ctx.lineTo(cx - 10, sy + 24);
      ctx.lineTo(cx + 2, sy + 27);
      ctx.lineTo(cx + 11, sy + 21);
      ctx.lineTo(cx + 5, sy + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Silk pleat sheen + pearl tie pin
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, sy + 11);
      ctx.lineTo(cx - 4, sy + 22);
      ctx.stroke();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx, sy + 11, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    return true;
  }

  if (style === 'pearl_necklace') {
    const count = 9;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -hw * 0.72 + t * hw * 1.44 + (isFront ? 0 : cx * 0.35);
      const arch = Math.sin(t * Math.PI) * (isFront ? 10 : -2.5);
      const py = sy + 2 + arch;
      ctx.fillStyle = i % 2 === 0 ? colorHex : h.shadeHex(colorHex, -10);
      ctx.beginPath();
      ctx.arc(x, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(x - 1.1, py - 1.1, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (style === 'bandana_bib') {
    if (isFront) {
      ctx.fillStyle = colorHex;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.85, sy - 1);
      ctx.quadraticCurveTo(cx, sy + 6, hw * 0.85, sy - 1);
      ctx.lineTo(cx, sy + 27);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cream stitched border + paisley cluster dots
      ctx.save();
      ctx.setLineDash([1.6, 2.0]);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.55)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.72, sy + 2);
      ctx.lineTo(cx, sy + 22.5);
      ctx.lineTo(hw * 0.72, sy + 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 248, 236, 0.62)';
      ctx.beginPath();
      ctx.arc(cx, sy + 13, 2.4, 0, Math.PI * 2);
      ctx.arc(cx - 5.2, sy + 9.5, 1.3, 0, Math.PI * 2);
      ctx.arc(cx + 5.2, sy + 9.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Rear bandana knot only
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 6.8;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.82, sy);
      ctx.quadraticCurveTo(cx, sy - 3, hw * 0.82, sy);
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4.0;
      ctx.stroke();
      ctx.fillStyle = colorHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, sy - 2);
      ctx.lineTo(cx - 8, sy + 10);
      ctx.lineTo(cx - 2, sy + 11);
      ctx.closePath();
      ctx.moveTo(cx, sy - 2);
      ctx.lineTo(cx + 8, sy + 10);
      ctx.lineTo(cx + 2, sy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (style === 'drawstring_pack') {
    // Straps on front SE/SW; cinched drawstring sack on back NE/NW!
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(isFront ? -hw * 0.72 : -hw * 0.80, sy - 6);
    ctx.quadraticCurveTo(isFront ? -hw * 0.82 : -hw * 0.88, m.chestLocalY + 20, isFront ? -hw * 0.62 : -hw * 0.74, m.chestLocalY + 38);
    ctx.moveTo(isFront ? hw * 0.72 : hw * 0.56, sy - 6);
    ctx.quadraticCurveTo(isFront ? hw * 0.82 : hw * 0.64, m.chestLocalY + 20, isFront ? hw * 0.62 : hw * 0.48, m.chestLocalY + 38);
    ctx.stroke();
    ctx.strokeStyle = h.shadeHex(colorHex, -20);
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();

    if (!isFront) {
      ctx.fillStyle = colorHex;
      ctx.beginPath();
      ctx.moveTo(cx - 14, m.chestLocalY + 2);
      ctx.quadraticCurveTo(cx - 24, m.chestLocalY + 22, cx - 19, m.chestLocalY + 36);
      ctx.quadraticCurveTo(cx, m.chestLocalY + 42, cx + 19, m.chestLocalY + 36);
      ctx.quadraticCurveTo(cx + 24, m.chestLocalY + 22, cx + 14, m.chestLocalY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 14, m.chestLocalY + 8);
      ctx.lineTo(cx + 14, m.chestLocalY + 8);
      ctx.stroke();
      // Gather pleat lines & bottom leather corner grommets
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.28)';
      ctx.lineWidth = 1.1;
      for (const gx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(cx + gx * 0.8, m.chestLocalY + 9);
        ctx.lineTo(cx + gx * 1.3, m.chestLocalY + 22);
        ctx.stroke();
      }
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx - 15, m.chestLocalY + 33, 1.8, 0, Math.PI * 2);
      ctx.arc(cx + 15, m.chestLocalY + 33, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (style === 'wicker_basket_strap' || style === 'crossbody_heart_bag') {
    const startY = m.chestLocalY - 12;
    const endY = m.bottomLocalY - 16;
    const startX = isFront ? -(h.halfWidthAtY(m, startY) + 3) : h.halfWidthAtY(m, startY) + 3;
    const endX = isFront ? m.baseHalfW * 0.56 : -m.baseHalfW * 0.56;

    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cx * 0.6, (startY + endY) * 0.5 + 4, endX, endY);
    ctx.stroke();
    ctx.strokeStyle = h.shadeHex(colorHex, -18);
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    const bx = endX + (isFront ? 5 : -5);
    const by = endY + 2;
    ctx.fillStyle = colorHex;
    if (style === 'crossbody_heart_bag') {
      ctx.beginPath();
      ctx.moveTo(bx, by + 10);
      ctx.bezierCurveTo(bx - 14, by + 2, bx - 12, by - 10, bx, by - 3);
      ctx.bezierCurveTo(bx + 12, by - 10, bx + 14, by + 2, bx, by + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.ellipse(bx - 4.2, by - 3.6, 2.2, 1.3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Woven crosshatch oval wicker picnic basket pouch
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 8, 24, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 40, 30, 0.36)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - 2);
      ctx.lineTo(bx + 11, by - 2);
      ctx.moveTo(bx - 11, by + 3);
      ctx.lineTo(bx + 11, by + 3);
      for (const vx of [-6, 0, 6]) {
        ctx.moveTo(bx + vx, by - 7);
        ctx.lineTo(bx + vx, by + 8);
      }
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.88;
    }
    return true;
  }

  if (style === 'tool_holster_belt') {
    const by = m.chestLocalY + 22;
    const bDrop = isFront ? 4.8 : -3.0;
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 4, by);
    ctx.quadraticCurveTo(cx, by + bDrop, m.baseHalfW + 4, by);
    ctx.lineTo(m.baseHalfW + 4, by + 7.2);
    ctx.quadraticCurveTo(cx, by + 7.2 + bDrop, -m.baseHalfW - 4, by + 7.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isFront) {
      const pY = by + bDrop * 0.45;
      ctx.fillStyle = h.shadeHex(colorHex, 14);
      ctx.beginPath();
      ctx.roundRect(cx + 8, pY + 3, 14, 16, 3);
      ctx.roundRect(cx - 20, pY + 3, 11, 13, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([1.6, 1.8]);
      ctx.strokeStyle = 'rgba(255, 240, 214, 0.42)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.roundRect(cx + 9.8, pY + 5, 10.4, 12, 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.roundRect(cx - 5, pY - 1, 10, 9.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = h.shadeHex(colorHex, -26);
      ctx.fillRect(cx - 2.2, pY + 1.5, 4.4, 4.2);
    }
    ctx.restore();
    return true;
  }

  if (style === 'capelet_shoulder') {
    ctx.save();
    h.traceCapsule(ctx, m);
    ctx.clip();
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(-hw - 3, sy - 3);
    ctx.quadraticCurveTo(cx, sy + (isFront ? 6 : -3), hw + 3, sy - 3);
    ctx.lineTo(m.baseHalfW + 6, m.chestLocalY + 24);
    ctx.quadraticCurveTo(cx, m.chestLocalY + (isFront ? 16 : 30), -m.baseHalfW - 6, m.chestLocalY + 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Stitched capelet hem border
    ctx.save();
    ctx.setLineDash([2.2, 2.2]);
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-m.baseHalfW - 2, m.chestLocalY + 21);
    ctx.quadraticCurveTo(cx, m.chestLocalY + (isFront ? 13 : 27), m.baseHalfW + 2, m.chestLocalY + 21);
    ctx.stroke();
    ctx.restore();
    if (isFront) {
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx, sy + 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,244,0.72)';
      ctx.beginPath();
      ctx.arc(cx - 1.0, sy + 5.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    h.traceCapsule(ctx, m);
    ctx.stroke();
    return true;
  }

  if (style === 'plush_boa') {
    // Cloud of fluffy wool puffs wrapping smoothly 360° around shoulders with soft highlights
    const puffs = 7;
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const px = -hw * 0.85 + t * hw * 1.7 + (isFront ? 0 : cx * 0.35);
      const py = sy + 2 + Math.sin(t * Math.PI) * (isFront ? 9 : -2.5);
      ctx.fillStyle = i % 2 === 0 ? colorHex : h.shadeHex(colorHex, 12);
      ctx.beginPath();
      ctx.arc(px, py, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(px, py - 1.2, 4.8, Math.PI * 1.15, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.88;
    }
    return true;
  }

  // guitar_strap_pack: diagonal strap front, detailed mini acoustic guitar slung across back NE/NW!
  const startY = m.chestLocalY - 12;
  const endY = m.bottomLocalY - 12;
  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(isFront ? -hw : hw, startY);
  ctx.lineTo(isFront ? hw * 0.85 : -hw * 0.85, endY);
  ctx.stroke();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5.2;
  ctx.stroke();
  ctx.restore();

  if (!isFront) {
    ctx.save();
    ctx.translate(cx, m.chestLocalY + 18);
    ctx.rotate(-0.42);
    // Guitar neck + headstock + frets
    ctx.fillStyle = h.shadeHex(colorHex, -32);
    ctx.beginPath();
    ctx.roundRect(-3.2, -34, 6.4, 24, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-4.6, -40, 9.2, 7.2, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(235, 218, 188, 0.65)';
    ctx.lineWidth = 0.9;
    for (const fy of [-29, -24, -19, -14]) {
      ctx.beginPath();
      ctx.moveTo(-2.8, fy);
      ctx.lineTo(2.8, fy);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.88;
    // Tuning pegs
    ctx.fillStyle = brassHex;
    for (const py of [-38, -35]) {
      ctx.beginPath();
      ctx.arc(-5.6, py, 1.0, 0, Math.PI * 2);
      ctx.arc(5.6, py, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Figure-8 acoustic body with glossy highlight
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(0, -4, 11, 0, Math.PI * 2);
    ctx.arc(0, 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Rosette ring + soundhole + bridge
    ctx.strokeStyle = isGrey ? '#DFE4E8' : '#E5BE78';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = inkHex;
    ctx.beginPath();
    ctx.arc(0, 1, 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = h.shadeHex(colorHex, -34);
    ctx.fillRect(-5.5, 11, 11, 3.0);
    // Faint strings
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.45)';
    ctx.lineWidth = 0.65;
    for (const sx of [-1.2, 0, 1.2]) {
      ctx.beginPath();
      ctx.moveTo(sx, -32);
      ctx.lineTo(sx, 11);
      ctx.stroke();
    }
    ctx.restore();
  }
  return true;
}

/** 10 additional distinct Face Expressions (L08 front-only) */
export function drawAtelierFace(
  ctx: CanvasRenderingContext2D,
  style: FaceStyleId,
  leftEyeX: number,
  rightEyeX: number,
  inkHex: string,
  finish: MannequinFinishId
): boolean {
  const known = new Set<FaceStyleId>([
    'cheeky_tongue',
    'sleepy_yawn',
    'starstruck_awe',
    'smug_grin',
    'worried_sweat',
    'blissful_sip',
    'determined_spark',
    'heart_eyes',
    'whistle_tune',
    'dizzy_swirl',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const tongueHex = isGrey ? '#969EA6' : '#DF7777';
  const heartHex = isGrey ? '#767E86' : '#D65A6A';
  const sweatHex = isGrey ? '#C8D0D8' : '#7EC8E3';
  const starHex = isGrey ? '#DCE2E8' : '#F4C553';

  ctx.fillStyle = inkHex;
  ctx.strokeStyle = inkHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawStandardEyes = () => {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = inkHex;
      ctx.beginPath();
      ctx.ellipse(ex, -0.5, 3.1, 3.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(ex, -0.6, 3.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 0.9, -2.0, 1.2, 0, Math.PI * 2);
      ctx.arc(ex + 1.0, 0.8, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = inkHex;
  };

  if (style === 'cheeky_tongue') {
    // Left eye open with double catchlight, right eye playful wink + cute tongue blep
    ctx.beginPath();
    ctx.ellipse(leftEyeX, -0.5, 3.1, 3.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(leftEyeX - 0.9, -2.0, 1.15, 0, Math.PI * 2);
    ctx.arc(leftEyeX + 1.0, 0.8, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rightEyeX - 3.5, -2.0);
    ctx.lineTo(rightEyeX + 3.0, 0.2);
    ctx.lineTo(rightEyeX - 3.5, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4.0, 5.5);
    ctx.quadraticCurveTo(1.0, 8.2, 6.0, 5.5);
    ctx.stroke();
    ctx.fillStyle = tongueHex;
    ctx.beginPath();
    ctx.arc(2.4, 7.6, 2.8, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(1.8, 8.4, 1.1, 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'sleepy_yawn') {
    ctx.lineWidth = 2.2;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, -0.6, 3.8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = tongueHex;
    ctx.beginPath();
    ctx.ellipse(1.0, 7.5, 3.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 232, 224, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0.4, 9.6, 1.6, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'starstruck_awe') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = starHex;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 5.2 : 2.3;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const sx = ex + Math.cos(ang) * r;
        const sy = -0.5 + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(ex - 0.8, -1.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tongueHex;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(1.0, 6.8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'smug_grin') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = inkHex;
      ctx.beginPath();
      ctx.ellipse(ex, 0.4, 3.0, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 0.8, -0.5, 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(ex - 4.2, -2.4);
      ctx.lineTo(ex + 4.2, -2.0);
      ctx.stroke();
    }
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-3.2, 7.2);
    ctx.quadraticCurveTo(2.4, 8.6, 6.4, 4.6);
    ctx.stroke();
  } else if (style === 'worried_sweat') {
    drawStandardEyes();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 4.0, -5.0);
    ctx.lineTo(leftEyeX + 3.4, -7.2);
    ctx.moveTo(rightEyeX - 3.4, -7.2);
    ctx.lineTo(rightEyeX + 4.0, -5.0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.2, 7.8);
    ctx.quadraticCurveTo(1.0, 5.2, 5.2, 7.8);
    ctx.stroke();
    // Sweat drop at temple with specular glint
    ctx.fillStyle = sweatHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rightEyeX + 9.5, -8.5);
    ctx.quadraticCurveTo(rightEyeX + 13.0, -2.0, rightEyeX + 9.5, -1.0);
    ctx.quadraticCurveTo(rightEyeX + 6.0, -2.0, rightEyeX + 9.5, -8.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(rightEyeX + 8.6, -4.0, 0.85, 1.4, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'blissful_sip') {
    ctx.lineWidth = 2.3;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, 0.8, 4.2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-4.0, 6.2);
    ctx.quadraticCurveTo(-1.2, 8.4, 1.0, 6.4);
    ctx.quadraticCurveTo(3.2, 8.4, 6.0, 6.2);
    ctx.stroke();
  } else if (style === 'determined_spark') {
    drawStandardEyes();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 4.2, -7.4);
    ctx.lineTo(leftEyeX + 3.6, -4.6);
    ctx.moveTo(rightEyeX + 4.2, -7.4);
    ctx.lineTo(rightEyeX - 3.6, -4.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.4, 6.8);
    ctx.lineTo(5.2, 6.2);
    ctx.stroke();
  } else if (style === 'heart_eyes') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = heartHex;
      ctx.beginPath();
      ctx.moveTo(ex, 3.6);
      ctx.bezierCurveTo(ex - 5.5, 0.4, ex - 5.0, -4.8, ex, -1.6);
      ctx.bezierCurveTo(ex + 5.0, -4.8, ex + 5.5, 0.4, ex, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(ex - 1.6, -1.6, 1.0, 0.65, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-3.6, 5.8);
    ctx.quadraticCurveTo(1.0, 10.2, 5.6, 5.8);
    ctx.stroke();
  } else if (style === 'whistle_tune') {
    ctx.lineWidth = 2.2;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, 0.4, 3.8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(2.2, 6.8, 2.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'dizzy_swirl') {
    ctx.lineWidth = 1.75;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      for (let t = 0; t < 18; t++) {
        const ang = t * 0.65;
        const r = t * 0.25;
        const sx = ex + Math.cos(ang) * r;
        const sy = -0.4 + Math.sin(ang) * r;
        if (t === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-4.0, 7.2);
    ctx.quadraticCurveTo(-1.5, 5.2, 1.0, 7.2);
    ctx.quadraticCurveTo(3.5, 9.2, 6.0, 7.2);
    ctx.stroke();
  }

  return true;
}

/** 8 additional distinct Eyewear frames (L08 front-only) */
export function drawAtelierEyewear(
  ctx: CanvasRenderingContext2D,
  style: EyewearStyleId,
  leftEyeX: number,
  rightEyeX: number,
  eyeHex: string
): boolean {
  const known = new Set<EyewearStyleId>([
    'aviator_wire',
    'star_shades',
    'hex_geometric',
    'browline_club',
    'goggles_brass',
    'sleep_mask_raised',
    'rimless_oval',
    'visor_tinted',
  ]);
  if (!known.has(style)) return false;

  ctx.strokeStyle = eyeHex;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawTemples = (y = -1.2) => {
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 8.2, y);
    ctx.lineTo(leftEyeX - 15.5, y + 0.8);
    ctx.moveTo(rightEyeX + 8.2, y);
    ctx.lineTo(rightEyeX + 14.5, y + 0.8);
    ctx.stroke();
    ctx.fillStyle = '#E5BC6E';
    ctx.beginPath();
    ctx.arc(leftEyeX - 8.0, y, 1.0, 0, Math.PI * 2);
    ctx.arc(rightEyeX + 8.0, y, 1.0, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawLensSheen = (ex: number, y: number, len = 4.2, alpha = 0.46) => {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - len * 0.72, y - len * 0.1);
    ctx.lineTo(ex - len * 0.12, y - len * 0.82);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ex - len * 0.26, y + len * 0.25);
    ctx.lineTo(ex + len * 0.34, y - len * 0.42);
    ctx.stroke();
    ctx.restore();
  };

  if (style === 'aviator_wire') {
    ctx.fillStyle = 'rgba(105, 86, 62, 0.36)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 7.8, -5.0);
      ctx.lineTo(ex + 7.8, -5.0);
      ctx.quadraticCurveTo(ex + 8.2, 5.5, ex, 6.6);
      ctx.quadraticCurveTo(ex - 8.2, 5.5, ex - 7.8, -5.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.4, 4.6, 0.44);
    }
    // Double nose bar
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 7.5, -5.0);
    ctx.lineTo(rightEyeX - 7.5, -5.0);
    ctx.moveTo(leftEyeX + 7.2, -2.4);
    ctx.lineTo(rightEyeX - 7.2, -2.4);
    ctx.stroke();
    drawTemples(-4.4);
  } else if (style === 'star_shades') {
    ctx.fillStyle = 'rgba(232, 165, 62, 0.44)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 9.4 : 4.8;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const sx = ex + Math.cos(ang) * r;
        const sy = -0.4 + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.4, 3.8, 0.5);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 6.5, -1.0);
    ctx.lineTo(rightEyeX - 6.5, -1.0);
    ctx.stroke();
    drawTemples(-1.0);
  } else if (style === 'hex_geometric') {
    ctx.fillStyle = 'rgba(255, 252, 245, 0.2)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const sx = ex + Math.cos(ang) * 8.2;
        const sy = -0.4 + Math.sin(ang) * 7.2;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.4, 4.0, 0.42);
    }
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 8.0, -0.8);
    ctx.lineTo(rightEyeX - 8.0, -0.8);
    ctx.stroke();
    drawTemples(-0.8);
  } else if (style === 'browline_club') {
    ctx.fillStyle = 'rgba(255, 252, 245, 0.2)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(ex - 8.2, -6.2, 16.4, 12.2, 4.0);
      ctx.fill();
      ctx.stroke();
      drawLensSheen(ex, -0.2, 4.2, 0.4);
      // Heavy upper brow bar
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 8.6, -5.6);
      ctx.lineTo(ex + 8.6, -5.6);
      ctx.stroke();
    }
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 8.2, -3.5);
    ctx.lineTo(rightEyeX - 8.2, -3.5);
    ctx.stroke();
    drawTemples(-4.8);
  } else if (style === 'goggles_brass') {
    // Steampunk/roaster brass goggles perched cleanly on forehead/brow with rim rivets & glass glints
    const gy = -12.5;
    ctx.strokeStyle = '#3B281E';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 16, gy);
    ctx.lineTo(rightEyeX + 15, gy);
    ctx.stroke();
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = eyeHex;
      ctx.strokeStyle = '#3B281E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, gy, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(165, 218, 224, 0.58)';
      ctx.beginPath();
      ctx.arc(ex, gy, 4.9, 0, Math.PI * 2);
      ctx.fill();
      drawLensSheen(ex, gy, 3.6, 0.6);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.72)';
      for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        ctx.beginPath();
        ctx.arc(ex + Math.cos(ang) * 6.2, gy + Math.sin(ang) * 6.2, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'sleep_mask_raised') {
    // Cozy quilted sleep mask pushed up on forehead with diamond quilt stitch
    ctx.fillStyle = eyeHex;
    ctx.strokeStyle = '#3B281E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 9, -18.5, rightEyeX - leftEyeX + 18, 10.5, 5.2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([1.6, 1.8]);
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.36)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 7, -16.8, rightEyeX - leftEyeX + 14, 7.2, 3.6);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(leftEyeX, -13.2, 3.0, 0.2, Math.PI - 0.2);
    ctx.arc(rightEyeX, -13.2, 3.0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (style === 'rimless_oval') {
    ctx.fillStyle = 'rgba(235, 246, 252, 0.28)';
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.ellipse(ex, -0.4, 8.2, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      drawLensSheen(ex, -0.4, 3.8, 0.48);
    }
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 7.2, -1.0);
    ctx.lineTo(rightEyeX - 7.2, -1.0);
    ctx.stroke();
    drawTemples(-1.0);
  } else if (style === 'visor_tinted') {
    ctx.fillStyle = 'rgba(72, 134, 128, 0.42)';
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 10, -7.2, rightEyeX - leftEyeX + 20, 12.2, 5.0);
    ctx.fill();
    ctx.stroke();
    drawLensSheen(leftEyeX + 2, -1.0, 5.2, 0.44);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 6, -4.0);
    ctx.lineTo(rightEyeX + 2, -4.0);
    ctx.stroke();
  }

  return true;
}

/** 10 additional distinct Front Hair / Fringe silhouettes (L09 front-only) */
export function drawAtelierHairFront(a: ExtendedHairFrontArgs): boolean {
  const { ctx, style, m, hairHex, inkHex, inkW, hasHat, parallaxX, parallaxY, finish, h } = a;
  const known = new Set<HairFrontStyleId>([
    'hime_sidelocks',
    'braided_front_band',
    'heart_part_bangs',
    'pompadour_puff',
    'feathered_swoop',
    'split_horn_tufts',
    'pin_clipped_bangs',
    'long_eye_veil',
    'wavy_side_part',
    'slick_side_comb',
  ]);
  if (!known.has(style)) return false;

  const topY = m.crownLocalY - (hasHat ? 0.5 : 2.2);
  // Lifted above happy eye arcs & brows for clean expressive face readability
  const edgeY = m.faceLocalY - 10.8 + parallaxY;
  const domeW = h.halfWidthAtY(m, edgeY + 2) + (hasHat ? 1.8 : 3.2);
  const px = 5.5 + parallaxX * 0.85;

  const trace = () => {
    ctx.beginPath();
    if (style === 'pompadour_puff') {
      const cy = hasHat ? 4 : -6;
      ctx.moveTo(-domeW * 0.86, edgeY + 2);
      ctx.bezierCurveTo(-domeW, topY - 4 + cy, domeW * 0.6, topY - 14 + cy, domeW * 0.92, edgeY + 1);
      ctx.quadraticCurveTo(px, edgeY - 8, -domeW * 0.86, edgeY + 2);
      ctx.closePath();
      return;
    }

    if (style === 'split_horn_tufts') {
      const cy = hasHat ? 5 : -2;
      ctx.moveTo(-domeW * 0.88, edgeY + 4);
      ctx.lineTo(-domeW * 0.62, topY - 8 + cy);
      ctx.quadraticCurveTo(0, topY + 2, domeW * 0.62, topY - 8 + cy);
      ctx.lineTo(domeW * 0.88, edgeY + 4);
      ctx.quadraticCurveTo(0, edgeY - 3, -domeW * 0.88, edgeY + 4);
      ctx.closePath();
      return;
    }

    // Exact upper spherical dome sweep with cheek-framing tapered side locks hugging outside eyes
    ctx.moveTo(-domeW - 0.6, edgeY + 14.5);
    ctx.bezierCurveTo(-domeW - 1.2, topY + 15, -m.topHalfW * 0.72, topY, 0, topY);
    ctx.bezierCurveTo(m.topHalfW * 0.72, topY, domeW + 1.2, topY + 15, domeW + 0.6, edgeY + 14.5);

    if (style === 'hime_sidelocks') {
      ctx.quadraticCurveTo(domeW + 2.2, edgeY + 23, domeW - 0.5, edgeY + 27);
      ctx.quadraticCurveTo(domeW - 5.2, edgeY + 28, domeW - 8.2, edgeY + 25);
      ctx.quadraticCurveTo(domeW - 9.0, edgeY + 12, domeW - 9.4, edgeY + 1.2);
      ctx.quadraticCurveTo(0, edgeY - 2.0, -domeW + 9.4, edgeY + 1.2);
      ctx.quadraticCurveTo(-domeW + 9.0, edgeY + 12, -domeW + 8.2, edgeY + 25);
      ctx.quadraticCurveTo(-domeW + 5.2, edgeY + 28, -domeW + 0.5, edgeY + 27);
      ctx.quadraticCurveTo(-domeW - 2.2, edgeY + 23, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'heart_part_bangs') {
      ctx.quadraticCurveTo(domeW * 0.76, edgeY + 10.5, domeW * 0.56, edgeY + 3.8);
      ctx.quadraticCurveTo(px + 9, edgeY + 3.2, px + 2.2, edgeY - 7.5);
      ctx.quadraticCurveTo(px, edgeY + 2.0, px - 2.2, edgeY - 7.5);
      ctx.quadraticCurveTo(-domeW * 0.36, edgeY + 3.4, -domeW * 0.60, edgeY + 4.0);
      ctx.quadraticCurveTo(-domeW * 0.78, edgeY + 10.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'feathered_swoop') {
      ctx.quadraticCurveTo(domeW * 0.80, edgeY + 8.5, domeW * 0.58, edgeY + 4.0);
      ctx.quadraticCurveTo(domeW * 0.36, edgeY - 1.2, px + 4, edgeY + 3.6);
      ctx.quadraticCurveTo(px - 2, edgeY - 3.2, -domeW * 0.34, edgeY + 4.2);
      ctx.quadraticCurveTo(-domeW * 0.64, edgeY - 0.5, -domeW * 0.82, edgeY + 8.0);
      ctx.quadraticCurveTo(-domeW * 0.96, edgeY + 12.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'long_eye_veil') {
      ctx.quadraticCurveTo(domeW * 0.62, edgeY + 13.5, 0, edgeY + 10.2);
      ctx.quadraticCurveTo(-domeW * 0.62, edgeY + 13.5, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'wavy_side_part') {
      ctx.quadraticCurveTo(domeW * 0.76, edgeY + 10.5, domeW * 0.54, edgeY + 3.5);
      ctx.quadraticCurveTo(px + 9, edgeY + 2.5, px + 4, edgeY - 7.2);
      ctx.quadraticCurveTo(-domeW * 0.08, edgeY + 5.8, -domeW * 0.44, edgeY + 0.5);
      ctx.quadraticCurveTo(-domeW * 0.76, edgeY + 8.0, -domeW - 0.6, edgeY + 14.5);
    } else if (style === 'slick_side_comb') {
      ctx.quadraticCurveTo(domeW * 0.52, edgeY - 5.5, px - 13, edgeY - 11.5);
      ctx.quadraticCurveTo(-domeW * 0.68, edgeY - 1.5, -domeW - 0.6, edgeY + 14.5);
    } else {
      // braided_front_band or pin_clipped_bangs base bangs
      ctx.quadraticCurveTo(domeW * 0.74, edgeY + 6.5, domeW * 0.54, edgeY + 1.2);
      ctx.quadraticCurveTo(0, edgeY + 3.5, -domeW * 0.54, edgeY + 1.2);
      ctx.quadraticCurveTo(-domeW * 0.74, edgeY + 6.5, -domeW - 0.6, edgeY + 14.5);
    }
    ctx.closePath();
  };

  // Soft cast forehead shadow
  ctx.save();
  ctx.translate(0, 3.0);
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
  drawFrontHairDetail(ctx, {
    hairHex,
    topY,
    edgeY,
    domeW,
    partX: px,
    hasHat,
    lockFracs:
      style === 'heart_part_bangs' || style === 'wavy_side_part'
        ? [-0.72, -0.4, 0.42, 0.72]
        : style === 'slick_side_comb'
          ? [-0.55, -0.22, 0.14, 0.48]
          : [-0.68, -0.36, -0.04, 0.28, 0.6],
    shadeHex: h.shadeHex,
  });
  ctx.restore();

  trace();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW * 0.92;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (style === 'braided_front_band') {
    for (let i = -3; i <= 3; i++) {
      const bx = i * 8.5;
      const by = edgeY - 4 + Math.abs(i) * 0.8;
      ctx.fillStyle = i % 2 === 0 ? h.shadeHex(hairHex, 18) : h.shadeHex(hairHex, -12);
      ctx.beginPath();
      ctx.ellipse(bx, by, 5.4, 3.6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(bx, by - 0.8, 2.8, Math.PI * 1.15, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.92;
    }
  } else if (style === 'pin_clipped_bangs') {
    // Beveled gold criss-cross clips + tiny cream pearl dot
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(domeW * 0.34, edgeY - 5);
    ctx.lineTo(domeW * 0.72, edgeY - 1);
    ctx.moveTo(domeW * 0.38, edgeY - 1);
    ctx.lineTo(domeW * 0.72, edgeY - 6);
    ctx.stroke();
    ctx.strokeStyle = finish === 'GREYSCALE_STUDY' ? '#D6DADE' : '#E8BA56';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#FFF8EE';
    ctx.beginPath();
    ctx.arc(domeW * 0.54, edgeY - 3.3, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return true;
}

/** 11 additional genuinely distinct 360° Headwear silhouettes (L10) */
export function drawAtelierHeadwear(a: ExtendedHeadwearArgs): boolean {
  const { ctx, style, m, hatHex, hatPattern, inkHex, inkW, isFront, finish, h } = a;
  const known = new Set<HatStyleId>([
    'sailor_cap',
    'fedora_felt',
    'tam_o_shanter',
    'cloche_bell',
    'sun_hat_wide',
    'crown_mini',
    'sprout_leaf',
    'bunny_ears_knit',
    'bear_ears_hood',
    'newsboy_plaid_cap',
    'baker_bandana',
  ]);
  if (!known.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const browW = h.halfWidthAtY(m, m.crownLocalY + 20) + 2.8;
  const w = browW * 1.01;
  const cuffDrop = isFront ? 10.5 : -3.5;
  const cx = isFront ? 4.5 : -10.0;
  const brassHex = isGrey ? '#D6DADE' : '#E8BA56';
  const creamHex = isGrey ? '#E6EAEE' : '#F4EDE2';

  const grad = ctx.createRadialGradient(isFront ? 9 : -11, -14, 4, cx * 0.25, -4, w * 1.25);
  grad.addColorStop(0, h.shadeHex(hatHex, 20));
  grad.addColorStop(0.62, hatHex);
  grad.addColorStop(1, h.shadeHex(hatHex, -24));

  ctx.fillStyle = grad;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const applyHatFill = () => {
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.restore();
    ctx.stroke();
  };

  if (style === 'sailor_cap') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.96, 6);
    ctx.quadraticCurveTo(-w * 1.04, -14, -w * 0.52 + cx * 0.55, -17);
    ctx.quadraticCurveTo(cx * 0.55, -19, w * 0.52 + cx * 0.35, -17);
    ctx.quadraticCurveTo(w * 1.04, -14, w * 0.96, 6);
    ctx.quadraticCurveTo(cx, cuffDrop, -w * 0.96, 6);
    ctx.closePath();
    applyHatFill();
    // Turned-up crisp brim band + ribbon piping + brass anchor emblem
    ctx.fillStyle = h.shadeHex(hatHex, -10);
    ctx.beginPath();
    ctx.moveTo(-w * 0.98, 6);
    ctx.quadraticCurveTo(cx, cuffDrop, w * 0.98, 6);
    ctx.lineTo(w * 0.94, -4);
    ctx.quadraticCurveTo(cx, cuffDrop - 10, -w * 0.94, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = creamHex;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-w * 0.92, -0.5);
    ctx.quadraticCurveTo(cx, cuffDrop - 6.5, w * 0.92, -0.5);
    ctx.stroke();
    if (isFront) {
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.arc(cx, -8.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (style === 'fedora_felt') {
    // Wide creased brim biased in 3/4 + pinched crown + clipped curved ribbon band (zero overshoot!)
    const bx = cx * 0.62;
    ctx.fillStyle = h.shadeHex(hatHex, -12);
    ctx.beginPath();
    ctx.ellipse(bx, 4, w * 1.32, 9.2, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.24)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(bx, 4, w * 1.2, 7.4, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.fillStyle = grad;
    const traceFedora = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.82, 2);
      ctx.lineTo(-w * 0.62 + bx * 0.55, -22);
      ctx.quadraticCurveTo(bx * 0.75, -16.5, w * 0.62 + bx * 0.35, -22);
      ctx.lineTo(w * 0.82, 2);
      ctx.quadraticCurveTo(cx, cuffDrop - 4, -w * 0.82, 2);
      ctx.closePath();
    };
    traceFedora();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    // Clipped curved 3/4 hatband hugs the sloped trapezoid cleanly with zero corner overshoot!
    ctx.fillStyle = h.shadeHex(hatHex, -34);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.7;
    ctx.beginPath();
    ctx.moveTo(-w * 0.9, -5.2);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 0.5 : -9.5, w * 0.9, -5.2);
    ctx.lineTo(w * 0.9, 0.6);
    ctx.quadraticCurveTo(cx * 0.85, isFront ? 6.3 : -3.7, -w * 0.9, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    traceFedora();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
    if (isFront) {
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.roundRect(-w * 0.54 + bx * 0.5, -4.0, 5.2, 4.0, 1.0);
      ctx.fill();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = inkW * 0.55;
      ctx.stroke();
    }
    return true;
  }

  if (style === 'tam_o_shanter') {
    const tx = cx * 0.62;
    ctx.beginPath();
    ctx.ellipse(tx, -8, w * 1.18, 15.5, isFront ? -0.08 : 0.10, 0, Math.PI * 2);
    applyHatFill();
    // Radiating seam ribs
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.2)';
    ctx.lineWidth = 1.15;
    for (const f of [-0.65, -0.25, 0.25, 0.65]) {
      ctx.beginPath();
      ctx.moveTo(tx * 0.85, -20);
      ctx.quadraticCurveTo(tx + f * w * 0.85, -12, tx + f * w * 1.05, 1);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    // Center toorie pom
    ctx.fillStyle = h.shadeHex(hatHex, -26);
    ctx.beginPath();
    ctx.arc(tx * 0.85, -22, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(tx * 0.85 - 1.5, -23.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (style === 'cloche_bell') {
    ctx.beginPath();
    ctx.moveTo(-w * 1.12, 11);
    ctx.bezierCurveTo(-w * 1.06, -18, -w * 0.62 + cx * 0.45, -26, cx * 0.52, -26);
    ctx.bezierCurveTo(w * 0.62 + cx * 0.35, -26, w * 1.06, -18, w * 1.12, 11);
    ctx.quadraticCurveTo(cx, cuffDrop + 4, -w * 1.12, 11);
    ctx.closePath();
    applyHatFill();
    // Ribbon band
    ctx.strokeStyle = h.shadeHex(hatHex, -28);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-w * 1.0, 2.5);
    ctx.quadraticCurveTo(cx, cuffDrop - 2, w * 1.0, 2.5);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW * 0.85;
    // Side felt flower applique with petals & brass center
    const fx = isFront ? -w * 0.58 : w * 0.52;
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.arc(fx, 2, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = brassHex;
    ctx.beginPath();
    ctx.arc(fx, 2, 2.0, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (style === 'sun_hat_wide') {
    const bx = cx * 0.65;
    ctx.fillStyle = h.shadeHex(hatHex, -8);
    ctx.beginPath();
    ctx.ellipse(bx, 5, w * 1.52, 11.2, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Concentric woven straw rings on brim
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.16)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(bx, 5, w * 1.28, 9.0, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.ellipse(bx, 5, w * 1.04, 6.8, isFront ? 0.04 : -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.fillStyle = grad;
    const traceSunCrown = () => {
      ctx.beginPath();
      ctx.arc(bx * 0.72, 2, w * 0.78, Math.PI, 0);
      ctx.quadraticCurveTo(cx * 0.8, isFront ? 6.5 : -2.5, bx * 0.72 - w * 0.78, 2);
      ctx.closePath();
    };
    traceSunCrown();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    // Clipped curved 3/4 draped hatband — zero protruding corners!
    ctx.fillStyle = h.shadeHex(hatHex, -36);
    ctx.beginPath();
    ctx.moveTo(bx * 0.72 - w * 0.85, -3.5);
    ctx.quadraticCurveTo(cx * 0.8, isFront ? 2.5 : -7.0, bx * 0.72 + w * 0.85, -3.5);
    ctx.lineTo(bx * 0.72 + w * 0.85, 2.2);
    ctx.quadraticCurveTo(cx * 0.8, isFront ? 8.2 : -1.2, bx * 0.72 - w * 0.85, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    traceSunCrown();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.stroke();
    // Draped ribbon tails visible in back view biased onto -X spine
    if (!isFront) {
      ctx.fillStyle = h.shadeHex(hatHex, -36);
      ctx.beginPath();
      ctx.moveTo(cx - 4, 4);
      ctx.lineTo(cx - 12, 24);
      ctx.lineTo(cx - 3, 22);
      ctx.closePath();
      ctx.moveTo(cx + 4, 4);
      ctx.lineTo(cx + 11, 24);
      ctx.lineTo(cx + 2, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (style === 'crown_mini') {
    const ox = cx * 0.72;
    const tilt = isFront ? 0.06 : -0.08;
    ctx.save();
    ctx.translate(ox, 0);
    ctx.rotate(tilt);
    ctx.fillStyle = isGrey ? '#C8D0D8' : hatHex;
    ctx.beginPath();
    ctx.moveTo(-15.5, -2);
    ctx.lineTo(-18.5, -19.5);
    ctx.lineTo(-7.2, -12);
    ctx.lineTo(cx * 0.25, -24.5);
    ctx.lineTo(8.5, -12);
    ctx.lineTo(18.5, -19.5);
    ctx.lineTo(15.5, -2);
    ctx.quadraticCurveTo(cx * 0.25, isFront ? 3.5 : -4.8, -15.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bevel rim + tip pearls
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13.5, -4.5);
    ctx.quadraticCurveTo(cx * 0.25, isFront ? 0.0 : -6.4, 13.5, -4.5);
    ctx.stroke();
    ctx.fillStyle = creamHex;
    for (const [px, py] of [
      [-18.5, -19.5],
      [cx * 0.25, -24.5],
      [18.5, -19.5],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Faceted ruby gem biased toward front-facing 3/4 side
    if (isFront) {
      ctx.fillStyle = isGrey ? '#E6EAEE' : '#D95663';
      ctx.beginPath();
      ctx.arc(cx * 0.3, -9, 2.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(cx * 0.3 - 0.9, -9.9, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  if (style === 'sprout_leaf') {
    const sx = cx * 0.65;
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx * 0.5, -6);
    ctx.quadraticCurveTo(sx + 2, -18, sx, -24);
    ctx.stroke();
    ctx.fillStyle = grad;
    ctx.lineWidth = inkW * 0.85;
    ctx.beginPath();
    ctx.ellipse(sx - 10, -24, 10.5, 5.4, -0.35, 0, Math.PI * 2);
    ctx.ellipse(sx + 10, -23, 9.5, 5.0, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Leaf midrib veins & dewdrop shine
    ctx.strokeStyle = 'rgba(255, 255, 232, 0.55)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(sx - 2, -21);
    ctx.lineTo(sx - 16, -26);
    ctx.moveTo(sx + 2, -21);
    ctx.lineTo(sx + 15.5, -25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(sx - 11, -25.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (style === 'bunny_ears_knit' || style === 'bear_ears_hood') {
    // 3/4 depth-biased knit beanie dome + bunny or bear ears
    const earShift = isFront ? cx * 0.42 : -5.5;
    if (style === 'bunny_ears_knit') {
      for (const side of [-1, 1]) {
        const isNear = isFront ? side === -1 : side === 1;
        const ex = isFront
          ? earShift + side * (isNear ? 14.5 : 12.5)
          : side < 0
            ? -19.5
            : 10.5;
        const s = isFront ? (isNear ? 1.04 : 0.88) : isNear ? 1.06 : 0.82;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(ex, -27, 7.2 * s, 16.5 * s, side * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isFront) {
          ctx.fillStyle = isGrey ? '#DCE2E8' : '#EBB4B8';
          ctx.beginPath();
          ctx.ellipse(ex, -26, 3.6 * s, 10.5 * s, side * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 240, 238, 0.45)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(ex - side * 0.5, -27, 1.8 * s, 6.2 * s, side * 0.24, Math.PI * 0.9, Math.PI * 1.6);
          ctx.stroke();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = inkW;
        }
      }
    } else {
      for (const side of [-1, 1]) {
        const isNear = isFront ? side === -1 : side === 1;
        const ex = isFront
          ? earShift + side * (isNear ? 20.5 : 18.2)
          : side < 0
            ? -24.5
            : 13.5;
        const r = isFront ? (isNear ? 10.2 : 8.6) : isNear ? 10.4 : 8.0;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ex, -17, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isFront) {
          ctx.fillStyle = h.shadeHex(hatHex, 24);
          ctx.beginPath();
          ctx.arc(ex, -17, r * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
          ctx.beginPath();
          ctx.arc(ex - 1.6, -18.6, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w, 7);
    ctx.bezierCurveTo(-w, -19, -w * 0.56 + cx * 0.48, -24, cx * 0.48, -24);
    ctx.bezierCurveTo(w * 0.56 + cx * 0.3, -24, w, -19, w, 7);
    ctx.quadraticCurveTo(cx, cuffDrop, -w, 7);
    ctx.closePath();
    applyHatFill();
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.18)';
    ctx.lineWidth = 1.1;
    for (let rx = -w * 0.72; rx <= w * 0.72; rx += 10) {
      ctx.beginPath();
      ctx.moveTo(rx + cx * 0.3, 0);
      ctx.lineTo(rx * 0.94 + cx * 0.3, 7.5);
      ctx.stroke();
    }
    return true;
  }

  if (style === 'newsboy_plaid_cap') {
    // In NE/NW rear view, forward bill peeks cleanly past the RIGHT (+X) edge along heading arrow!
    if (!isFront) {
      ctx.fillStyle = h.shadeHex(hatHex, -20);
      ctx.beginPath();
      ctx.moveTo(w * 0.66, 6.2);
      ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.0);
      ctx.quadraticCurveTo(w * 1.0, -0.5, w * 0.66, 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-w * 1.02, 5);
    ctx.bezierCurveTo(-w * 1.05, -16, -w * 0.45 + cx * 0.55, -21, cx * 0.55, -20);
    ctx.bezierCurveTo(w * 0.55 + cx * 0.4, -21, w * 1.08, -14, w * 1.04, 5);
    ctx.quadraticCurveTo(cx, cuffDrop - 2, -w * 1.02, 5);
    ctx.closePath();
    applyHatFill();
    // Panel seam lines + crown button
    ctx.strokeStyle = 'rgba(59, 40, 30, 0.2)';
    ctx.lineWidth = 1.1;
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(cx * 0.58, -18);
      ctx.quadraticCurveTo(cx * 0.55 + f * w * 0.85, -8, cx * 0.55 + f * w * 0.95, 5);
      ctx.stroke();
    }
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkW;
    ctx.fillStyle = h.shadeHex(hatHex, -18);
    ctx.beginPath();
    ctx.arc(cx * 0.58, -18, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Forward stiff brim in SE/SW, neat buckle strap in NE/NW
    if (isFront) {
      ctx.fillStyle = h.shadeHex(hatHex, -20);
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, 5);
      ctx.quadraticCurveTo(w * 0.9, 14, w * 1.24, 7);
      ctx.quadraticCurveTo(w * 0.72, 1, -w * 0.3, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-w * 0.1, 6.2);
      ctx.quadraticCurveTo(w * 0.78, 11.4, w * 1.12, 7.2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = brassHex;
      ctx.beginPath();
      ctx.roundRect(cx - 5, 1, 10, 4.4, 1.8);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  // baker_bandana
  ctx.beginPath();
  ctx.moveTo(-w * 0.98, 7);
  ctx.bezierCurveTo(-w * 0.96, -18, -w * 0.5 + cx * 0.5, -22, cx * 0.5, -22);
  ctx.bezierCurveTo(w * 0.5 + cx * 0.35, -22, w * 0.96, -18, w * 0.98, 7);
  ctx.quadraticCurveTo(cx, cuffDrop, -w * 0.98, 7);
  ctx.closePath();
  applyHatFill();
  // Folded headband crease
  ctx.strokeStyle = 'rgba(59, 40, 30, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.96, 1.5);
  ctx.quadraticCurveTo(cx, cuffDrop - 5, w * 0.96, 1.5);
  ctx.stroke();
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkW;
  if (!isFront) {
    ctx.fillStyle = h.shadeHex(hatHex, 10);
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.lineTo(cx - 12, 18);
    ctx.lineTo(cx - 3, 18);
    ctx.closePath();
    ctx.moveTo(cx, 3);
    ctx.lineTo(cx + 12, 18);
    ctx.lineTo(cx + 3, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  return true;
}

/** 8 additional distinct Held Props (L12 / L04) */
export function drawAtelierProp(
  ctx: CanvasRenderingContext2D,
  propStyle: PropStyleId,
  inkHex: string,
  inkWidth: number,
  finish: MannequinFinishId
): boolean {
  const known = new Set<PropStyleId>([
    'iced_latte',
    'cinnamon_roll',
    'cake_slice',
    'coffee_bag',
    'espresso_portafilter',
    'donut_glazed',
    'lantern_warm',
    'umbrella_folded',
  ]);
  if (!known.has(propStyle)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = inkWidth * 0.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (propStyle === 'iced_latte') {
    // Striped café straw
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(2.4, -19.5);
    ctx.lineTo(0, -9.5);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#8A929A' : '#4D8B82';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.85;
    // Clear tapered iced cup with milk-espresso gradient & ice cubes
    const icGrad = ctx.createLinearGradient(0, -10, 0, 12);
    icGrad.addColorStop(0, isGrey ? '#687078' : '#7B4A2E');
    icGrad.addColorStop(0.45, isGrey ? '#AEB6BE' : '#CFA072');
    icGrad.addColorStop(1, isGrey ? '#EAEEF1' : '#F4ECE0');
    ctx.fillStyle = icGrad;
    ctx.beginPath();
    ctx.moveTo(-7.8, -10);
    ctx.lineTo(7.8, -10);
    ctx.lineTo(5.8, 11.5);
    ctx.quadraticCurveTo(0, 13, -5.8, 11.5);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Floating translucent ice cubes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(-5.0, -7.0, 4.4, 4.4);
    ctx.fillRect(0.6, -4.5, 4.2, 4.2);
    ctx.fillRect(-2.0, -1.0, 4.0, 4.0);
    ctx.restore();
    ctx.stroke();
    // Glossy dome lid + rim
    ctx.fillStyle = 'rgba(246, 242, 234, 0.78)';
    ctx.beginPath();
    ctx.arc(0, -10, 7.9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#E6EAEE' : '#FAF5EC';
    ctx.beginPath();
    ctx.roundRect(-8.8, -10.8, 17.6, 2.8, 1.4);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'cinnamon_roll') {
    // Baked brioche base on small doily shadow
    ctx.fillStyle = isGrey ? '#EAEEF1' : '#FAF3E6';
    ctx.beginPath();
    ctx.ellipse(0, 6.2, 13.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const crGrad = ctx.createRadialGradient(-2, -1, 2, 0, 1, 11.5);
    crGrad.addColorStop(0, isGrey ? '#D2D8DE' : '#DFA66A');
    crGrad.addColorStop(1, isGrey ? '#9EA6AE' : '#A96D39');
    ctx.fillStyle = crGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 11.2, 8.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cream cheese icing swirl & drips
    ctx.fillStyle = isGrey ? '#EDF0F2' : '#FAF3E6';
    ctx.beginPath();
    ctx.ellipse(0, -1.8, 8.6, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGrey ? '#7D868E' : '#7D4927';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, -1.6, 4.8, 0.25, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -1.6, 2.1, Math.PI * 0.9, Math.PI * 2.2);
    ctx.stroke();
  } else if (propStyle === 'cake_slice') {
    // Small scalloped dessert plate
    ctx.fillStyle = isGrey ? '#E6EAEE' : '#FAF4EA';
    ctx.beginPath();
    ctx.ellipse(0, 8.5, 15, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sponge cake triangle
    ctx.fillStyle = isGrey ? '#E6EAEE' : '#F6E8D0';
    ctx.beginPath();
    ctx.moveTo(-11.5, 8);
    ctx.lineTo(11.5, 8);
    ctx.lineTo(9.5, -6.5);
    ctx.lineTo(-10.5, -2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cream & strawberry jam layers
    ctx.fillStyle = isGrey ? '#8A929A' : '#D45B64';
    ctx.fillRect(-10.2, 1.5, 20.0, 2.8);
    ctx.fillStyle = isGrey ? '#FFFFFF' : '#FFF8EC';
    ctx.fillRect(-10.2, -1.2, 19.6, 2.2);
    // Whipped cream rosette + berry + tiny green leaf
    ctx.fillStyle = isGrey ? '#FFFFFF' : '#FFF9F0';
    ctx.beginPath();
    ctx.arc(2.5, -5.8, 4.0, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#8A929A' : '#D45B64';
    ctx.beginPath();
    ctx.arc(2.5, -8.8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#7D868E' : '#5D9261';
    ctx.beginPath();
    ctx.ellipse(5.5, -10.6, 2.6, 1.2, -0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (propStyle === 'coffee_bag') {
    // Gusseted kraft roast bag with crimped top fold
    ctx.fillStyle = isGrey ? '#B8C0C8' : '#C9A276';
    ctx.beginPath();
    ctx.roundRect(-9.2, -12.5, 18.4, 24.5, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#9FA8B0' : '#B48B5E';
    ctx.beginPath();
    ctx.roundRect(-9.6, -15.0, 19.2, 4.8, 1.5);
    ctx.fill();
    ctx.stroke();
    // Side crinkle fold
    ctx.strokeStyle = 'rgba(59, 40, 26, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6.2, -10);
    ctx.lineTo(-6.2, 10.5);
    ctx.stroke();
    // Roastery label + coffee bean emblem
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.8;
    ctx.fillStyle = isGrey ? '#7D868E' : '#4E6B61';
    ctx.beginPath();
    ctx.roundRect(-6.2, -5.2, 12.4, 10.4, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#E6EAEE' : '#F2E5CF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.6, 3.4, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGrey ? '#586068' : '#5E3A24';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0.4, -2.5);
    ctx.quadraticCurveTo(-0.5, 0, -0.3, 2.5);
    ctx.stroke();
  } else if (propStyle === 'espresso_portafilter') {
    // Turned walnut handle + ferrule
    const hGrad = ctx.createLinearGradient(0, -3.5, 0, 3.5);
    hGrad.addColorStop(0, isGrey ? '#8A929A' : '#7D5132');
    hGrad.addColorStop(1, isGrey ? '#586068' : '#4A2B18');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.roundRect(-16.5, -3.2, 15.5, 6.4, 3.2);
    ctx.fill();
    ctx.stroke();
    // Chrome collar & double-spout basket head
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#BFC8CF';
    ctx.fillRect(-1.8, -2.4, 3.6, 4.8);
    ctx.strokeRect(-1.8, -2.4, 3.6, 4.8);
    ctx.fillStyle = isGrey ? '#D2D8DE' : '#CFD6DC';
    ctx.beginPath();
    ctx.roundRect(1.5, -6.8, 12.6, 10.6, 3.2);
    ctx.fill();
    ctx.stroke();
    // Specular chrome highlight + dual spouts underneath
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4.0, -4.4);
    ctx.lineTo(11.4, -4.4);
    ctx.stroke();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(5.6, 3.8);
    ctx.lineTo(4.2, 6.8);
    ctx.moveTo(10.0, 3.8);
    ctx.lineTo(11.4, 6.8);
    ctx.stroke();
  } else if (propStyle === 'donut_glazed') {
    // True transparent hole using 'evenodd' fill rule (no hardcoded dark circle!)
    ctx.fillStyle = isGrey ? '#C8CFD6' : '#D9A166';
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.stroke();

    // Scalloped glossy strawberry icing ring with transparent center cutout
    ctx.fillStyle = isGrey ? '#9FA8B0' : '#E892A2';
    ctx.beginPath();
    ctx.arc(0, -0.4, 8.2, 0, Math.PI * 2);
    ctx.arc(0, 0, 3.35, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    // Glossy icing highlight arc
    ctx.strokeStyle = 'rgba(255, 248, 250, 0.55)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, -0.4, 6.2, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();
    // Colorful sprinkles
    const spr = isGrey
      ? [['#EAEEF1', -5.4, -4.0], ['#5A626A', 5.2, -3.5], ['#CFD4D9', -5.8, 3.2], ['#EAEEF1', 4.6, 4.4]] as const
      : [['#FFF5D6', -5.4, -4.0], ['#6EC4A8', 5.2, -3.5], ['#F5CB5C', -5.8, 3.2], ['#FFF5D6', 4.6, 4.4], ['#D85A4A', 0.4, -6.2]] as const;
    ctx.lineWidth = 1.6;
    for (const [col, sx, sy] of spr) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(sx - 1.1, sy - 0.6);
      ctx.lineTo(sx + 1.1, sy + 0.6);
      ctx.stroke();
    }
  } else if (propStyle === 'lantern_warm') {
    // Wire bail handle ring
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -14.2, 4.8, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#CFD4D9' : '#D9AA5B';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Warm inner glow aura (soft ambient radiance)
    if (!isGrey) {
      const aura = ctx.createRadialGradient(0, -1.5, 2, 0, -1.5, 16);
      aura.addColorStop(0, 'rgba(255, 224, 128, 0.45)');
      aura.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -1.5, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glass lantern body with vertical mullions + warm candle flame
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.fillStyle = isGrey ? '#E2E8EE' : '#FCE09B';
    ctx.beginPath();
    ctx.roundRect(-7.2, -10.5, 14.4, 18.2, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGrey ? '#FFFFFF' : '#FFF4C8';
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 2.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Side protective mullions
    ctx.strokeStyle = isGrey ? '#687078' : '#7D5830';
    ctx.lineWidth = 1.4;
    for (const mx of [-3.4, 3.4]) {
      ctx.beginPath();
      ctx.moveTo(mx, -10.2);
      ctx.lineTo(mx, 7.4);
      ctx.stroke();
    }
    // Brass cap & vented base
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.fillStyle = isGrey ? '#7A828A' : '#8A6438';
    ctx.beginPath();
    ctx.roundRect(-8.6, -12.6, 17.2, 3.6, 1.5);
    ctx.roundRect(-8.6, 6.2, 17.2, 3.6, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (propStyle === 'umbrella_folded') {
    // Tipped steel ferrule at bottom
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-1, 14);
    ctx.lineTo(-2.2, 20.5);
    ctx.stroke();
    // Rolled fabric canopy cone with rib creases & snap strap
    ctx.fillStyle = isGrey ? '#8A929A' : '#587A7C';
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.moveTo(-2.4, -15);
    ctx.lineTo(4.6, -13.5);
    ctx.lineTo(1.8, 15.0);
    ctx.lineTo(-3.8, 13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fold creases
    ctx.strokeStyle = 'rgba(28, 36, 40, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0.8, -14);
    ctx.lineTo(-0.8, 14);
    ctx.stroke();
    // Brass strap band
    ctx.fillStyle = isGrey ? '#CFD4D9' : '#DFB263';
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-2.8, -2.5, 6.8, 3.2, 1.2);
    ctx.fill();
    ctx.stroke();
    // Curved wooden J handle
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(2.5, -18.5, 4.4, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = isGrey ? '#687078' : '#7D4E30';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  return true;
}
