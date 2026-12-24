/**
 * Hearth & Roast — Hand-Crafted Ligne Claire Lower-Body Renderer (9 Curated Pieces)
 *
 * Extracted as a focused pure-TS module (zero React/DOM/Pixi).
 * Enforces the 5 Anti-Plastic Wardrobe Constitution Rules:
 *   1. Worn Volume (flares outside base mochi-bean capsule hips/hem)
 *   2. Uniform Warm Espresso Ink (#2B1B17) matching body line weight
 *   3. Flat 2-Tone Cel via isolated Path2D crescent shadow + contact shadows
 *   4. 3-Mark Detail Rule (2–4 crisp stitches, pleats, cuffs, pockets, buttons)
 *   5. True 4-Angle Parity (dedicated NE/NW rear geometry) + Primary & Accent Dye Channels
 */

import {
  clamp,
  getBottomLayerSpec,
  sampleCapsuleHalfWidth,
  type CapsuleGeometryMetrics,
} from './capsuleEngine';
import type { BottomStyleId, WardrobeLayerFitContext } from './types';

function shadeHexLocal(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = clamp(((num >> 16) & 255) + delta, 0, 255);
  const g = clamp(((num >> 8) & 255) + delta, 0, 255);
  const b = clamp((num & 255) + delta, 0, 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function spineOffsetAtY(m: CapsuleGeometryMetrics, y: number, spineBend: number): number {
  const u = clamp((m.bottomLocalY - y) / Math.max(1, m.bodyHeight), 0, 1);
  return spineBend * 13.5 * u * u;
}

function strokeInk(ctx: CanvasRenderingContext2D, ink: string, sw: number): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function strokeDetailMark(ctx: CanvasRenderingContext2D, ink: string, sw: number): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.15, sw * 0.62);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Isolated Path2D crescent shadow so caller's silhouette stroke stays intact */
function drawCrescentCelShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  shadowHex: string,
  litShiftX = -rx * 0.3,
  litShiftY = -ry * 0.08
): void {
  if (typeof Path2D === 'undefined') return;
  ctx.save();
  const crescent = new Path2D();
  crescent.rect(cx - rx * 3.4, cy - ry * 3.4, rx * 6.8, ry * 6.8);
  crescent.ellipse(cx + litShiftX, cy + litShiftY, rx, ry * 1.04, -0.04, 0, Math.PI * 2);
  ctx.fillStyle = shadowHex;
  ctx.fill(crescent, 'evenodd');
  ctx.restore();
}

/** Builds a smooth skirt / flared-lower-body silhouette path wrapped around the bean contour */
function buildSkirtBandPath(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  yTop: number,
  yBot: number,
  flareTop: number,
  flareBot: number,
  spineBend: number,
  dipBot: number,
  dipTop = 2.6,
  hemWave = 0
): void {
  const steps = 6;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = yTop + (yBot - yTop) * u;
    const hw = sampleCapsuleHalfWidth(m, Math.min(y, m.bottomLocalY - 4)) + flareTop + (flareBot - flareTop) * u;
    const cx = spineOffsetAtY(m, y, spineBend);
    if (i === 0) ctx.moveTo(cx + hw, y);
    else ctx.lineTo(cx + hw, y);
  }
  const botCx = spineOffsetAtY(m, yBot, spineBend);
  const botHw = sampleCapsuleHalfWidth(m, m.bottomLocalY - 6) + flareBot;
  if (hemWave > 0.2) {
    // Gentle ruffled/pleated lower hem contour
    const lobes = 4;
    for (let i = lobes; i >= 1; i--) {
      const t0 = (i / lobes) * 2 - 1;
      const t1 = ((i - 1) / lobes) * 2 - 1;
      const tm = (t0 + t1) * 0.5;
      const dip = Math.cos(tm * Math.PI * 0.45) * dipBot;
      ctx.quadraticCurveTo(botCx + tm * botHw, yBot + dip + hemWave, botCx + t1 * botHw, yBot + dip * 0.35);
    }
  } else {
    ctx.quadraticCurveTo(botCx, yBot + dipBot, botCx - botHw, yBot);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const y = yTop + (yBot - yTop) * u;
    const hw = sampleCapsuleHalfWidth(m, Math.min(y, m.bottomLocalY - 4)) + flareTop + (flareBot - flareTop) * u;
    const cx = spineOffsetAtY(m, y, spineBend);
    ctx.lineTo(cx - hw, y);
  }
  const topCx = spineOffsetAtY(m, yTop, spineBend);
  const topHw = sampleCapsuleHalfWidth(m, yTop) + flareTop;
  ctx.quadraticCurveTo(topCx, yTop + dipTop, topCx + topHw, yTop);
  ctx.closePath();
}

/** Builds a crisp split-leg silhouette path for trousers, jeans, shorts, joggers, and culottes */
function buildSplitLegPath(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  yTop: number,
  yBot: number,
  flareTop: number,
  flareBot: number,
  spineBend: number,
  dirShift: number,
  gapHalfW: number,
  inseamFrac: number,
  taperBot = 0
): void {
  const topCx = spineOffsetAtY(m, yTop, spineBend);
  const botCx = spineOffsetAtY(m, yBot, spineBend);
  const topHw = sampleCapsuleHalfWidth(m, yTop) + flareTop;
  const midY = yTop + (yBot - yTop) * inseamFrac;
  const midCx = spineOffsetAtY(m, midY, spineBend);
  const midHw =
    sampleCapsuleHalfWidth(m, Math.min(midY, m.bottomLocalY - 5)) +
    (flareTop + flareBot) * 0.5;
  const botHw = Math.max(
    topHw * 0.68,
    sampleCapsuleHalfWidth(m, m.bottomLocalY - 6) + flareBot - taperBot
  );
  const splitCx = botCx + dirShift * 0.42;

  ctx.beginPath();
  // Waistband top edge (curved slightly forward for 3D wrap)
  ctx.moveTo(topCx - topHw, yTop);
  ctx.quadraticCurveTo(topCx + dirShift * 0.45, yTop + 3.0, topCx + topHw, yTop);
  // Right / outer leg
  ctx.quadraticCurveTo(midCx + midHw * 1.03, midY, botCx + botHw, yBot);
  // Right leg cuff hem
  ctx.quadraticCurveTo((botCx + botHw + splitCx + gapHalfW) * 0.5, yBot + 4.2, splitCx + gapHalfW, yBot + 1.2);
  // Inner crotch arch rising smoothly up to inseam
  ctx.quadraticCurveTo(splitCx, midY - 1.5, splitCx - gapHalfW, yBot + 1.2);
  // Left leg cuff hem
  ctx.quadraticCurveTo((botCx - botHw + splitCx - gapHalfW) * 0.5, yBot + 4.2, botCx - botHw, yBot);
  // Left / outer leg rising back to waist
  ctx.quadraticCurveTo(midCx - midHw * 1.03, midY, topCx - topHw, yTop);
  ctx.closePath();
}

export function drawCuratedBottom(
  ctx: CanvasRenderingContext2D,
  m: CapsuleGeometryMetrics,
  style: BottomStyleId,
  primaryHex: string,
  accentHex: string,
  inkHex: string,
  sw: number,
  isFront: boolean,
  spineBend: number,
  fit?: WardrobeLayerFitContext
): void {
  if (style === 'none') return;
  const spec = getBottomLayerSpec(style);
  const yTop = fit ? fit.bottomTopY : m.chestLocalY + m.bodyHeight * 0.085;
  const yBot = fit ? fit.bottomHemY : m.bottomLocalY + m.bodyHeight * spec.hemOffsetFrac;
  const flareTop = fit ? fit.bottomFlareTop : spec.topFlare;
  const flareBot = fit ? fit.bottomFlareBot : spec.botFlare;
  const span = Math.max(18, yBot - yTop);

  const topCx = spineOffsetAtY(m, yTop, spineBend);
  const botCx = spineOffsetAtY(m, yBot, spineBend);
  const topHw = sampleCapsuleHalfWidth(m, yTop) + flareTop;
  const botHw = sampleCapsuleHalfWidth(m, m.bottomLocalY - 6) + flareBot;
  const dirShift = fit
    ? fit.anchors.torsoYawOffsetX
    : isFront
      ? topHw * 0.18
      : -topHw * 0.14;
  const shadowHex = shadeHexLocal(primaryHex, -22);
  const darkHemHex = shadeHexLocal(primaryHex, -14);

  const isSkirt = spec.isSkirt;
  const gapHalfW =
    style === 'wide_culottes'
      ? Math.max(3.6, botHw * 0.12)
      : style === 'cuffed_shorts'
        ? Math.max(4.0, botHw * 0.14)
        : Math.max(2.6, botHw * 0.085);
  const inseamFrac =
    style === 'cuffed_shorts' ? 0.56 : style === 'wide_culottes' ? 0.44 : 0.52;
  const taperBot = style === 'cozy_joggers' ? 5.2 : style === 'straight_chinos' ? 1.8 : 0;
  const hemWave = style === 'overalls_skirt' ? 2.4 : style === 'pleated_skirt' ? 1.4 : 0;

  const traceMainPath = () => {
    if (isSkirt) {
      buildSkirtBandPath(
        ctx,
        m,
        yTop,
        yBot,
        flareTop,
        flareBot,
        spineBend,
        style === 'aline_mini_skirt' ? 5.0 : 6.2,
        2.6,
        hemWave
      );
    } else {
      buildSplitLegPath(
        ctx,
        m,
        yTop,
        yBot,
        flareTop,
        flareBot,
        spineBend,
        dirShift,
        gapHalfW,
        inseamFrac,
        taperBot
      );
    }
  };

  ctx.save();

  // Cast contact shadow on bare lower legs / feet underneath hem
  ctx.beginPath();
  ctx.ellipse(botCx + dirShift * 0.25, yBot + 2.8, (botHw - taperBot) * 0.96, 4.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(43, 27, 23, 0.16)';
  ctx.fill();

  // Base flat fill
  traceMainPath();
  ctx.fillStyle = primaryHex;
  ctx.fill();

  // Clipped interior 2-tone cel shadow + style-specific details
  ctx.save();
  ctx.clip();

  drawCrescentCelShadow(
    ctx,
    botCx,
    (yTop + yBot) * 0.5,
    botHw + 4,
    span * 0.72,
    shadowHex,
    -(botHw * 0.36),
    -2
  );

  const wbH = clamp(span * 0.17, 5.4, 7.6);
  const seamTopX = topCx + dirShift * 0.9;
  const seamMidX = botCx + dirShift * 0.6;

  // Common soft top waistband shadow / rim
  if (style === 'corduroy_trousers' || style === 'straight_chinos' || style === 'overalls_skirt') {
    // Waistband belt / contrast trim band
    ctx.fillStyle = shadeHexLocal(primaryHex, -10);
    ctx.fillRect(topCx - topHw - 8, yTop - 2, (topHw + 8) * 2, wbH + 2);
    ctx.beginPath();
    ctx.moveTo(topCx - topHw - 4, yTop + wbH);
    ctx.quadraticCurveTo(topCx + dirShift * 0.5, yTop + wbH + 2.8, topCx + topHw + 4, yTop + wbH);
    strokeDetailMark(ctx, inkHex, sw);
  }

  switch (style) {
    case 'straight_chinos': {
      // Neat turned cuffs + front fly & pocket ticks / rear welt pockets
      const cuffH = clamp(span * 0.16, 5.2, 7.0);
      ctx.fillStyle = darkHemHex;
      ctx.fillRect(botCx - botHw - 8, yBot - cuffH, (botHw + 8) * 2, cuffH + 10);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - cuffH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - cuffH + 2.2, botCx + botHw + 4, yBot - cuffH);
      strokeDetailMark(ctx, inkHex, sw);

      if (isFront) {
        ctx.beginPath();
        // Front fly J-stitch
        ctx.moveTo(seamTopX, yTop + wbH);
        ctx.lineTo(seamTopX, yTop + span * 0.42);
        // Slanted slash pockets (2-mark)
        ctx.moveTo(topCx - topHw * 0.72, yTop + wbH + 1);
        ctx.lineTo(topCx - topHw * 0.46, yTop + span * 0.4);
        ctx.moveTo(topCx + topHw * 0.78, yTop + wbH + 1);
        ctx.lineTo(topCx + topHw * 0.54, yTop + span * 0.36);
        strokeDetailMark(ctx, inkHex, sw);
        // Belt buckle accent centered on facing axis
        ctx.fillStyle = accentHex;
        ctx.fillRect(seamTopX - 3.6, yTop + 1.2, 7.2, wbH - 2.0);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = Math.max(1.0, sw * 0.52);
        ctx.strokeRect(seamTopX - 3.6, yTop + 1.2, 7.2, wbH - 2.0);
      } else {
        // Rear welt pockets & center seam
        const pkY = yTop + span * 0.36;
        ctx.beginPath();
        ctx.moveTo(topCx - topHw * 0.62, pkY);
        ctx.lineTo(topCx - topHw * 0.22, pkY + 1.2);
        ctx.moveTo(topCx + topHw * 0.16, pkY + 1.0);
        ctx.lineTo(topCx + topHw * 0.58, pkY - 0.6);
        ctx.moveTo(seamTopX, yTop + wbH);
        ctx.lineTo(seamMidX, yTop + span * 0.52);
        strokeDetailMark(ctx, inkHex, sw);
      }
      break;
    }

    case 'rolled_denim': {
      // Iconic turned-up oat-cream denim cuffs
      const cuffH = clamp(span * 0.2, 6.2, 8.6);
      ctx.fillStyle = accentHex;
      ctx.fillRect(botCx - botHw - 8, yBot - cuffH, (botHw + 8) * 2, cuffH + 10);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - cuffH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - cuffH + 2.4, botCx + botHw + 4, yBot - cuffH);
      strokeDetailMark(ctx, inkHex, sw);

      if (isFront) {
        // Contrast copper-gold fly stitch + top button + side arc pocket
        ctx.beginPath();
        ctx.arc(seamTopX, yTop + 4.4, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#D9A13B';
        ctx.fill();
        strokeDetailMark(ctx, inkHex, sw * 0.85);

        ctx.beginPath();
        ctx.moveTo(seamTopX, yTop + 7.2);
        ctx.lineTo(seamTopX, yTop + span * 0.44);
        ctx.quadraticCurveTo(seamTopX + 4, yTop + span * 0.49, seamTopX + 1.5, yTop + span * 0.5);
        // Side curved jean pockets
        ctx.moveTo(topCx - topHw * 0.82, yTop + span * 0.34);
        ctx.quadraticCurveTo(topCx - topHw * 0.48, yTop + span * 0.32, topCx - topHw * 0.42, yTop + 4);
        ctx.moveTo(topCx + topHw * 0.82, yTop + span * 0.32);
        ctx.quadraticCurveTo(topCx + topHw * 0.52, yTop + span * 0.3, topCx + topHw * 0.48, yTop + 4);
        strokeDetailMark(ctx, inkHex, sw);
      } else {
        // Two stitched denim back patch pockets + yoke seam
        const yokeY = yTop + span * 0.25;
        ctx.beginPath();
        ctx.moveTo(topCx - topHw - 2, yokeY);
        ctx.quadraticCurveTo(seamTopX, yokeY + 4.2, topCx + topHw + 2, yokeY - 0.8);
        strokeDetailMark(ctx, inkHex, sw);

        for (const side of [-1, 1]) {
          const px = topCx + dirShift * 0.35 + side * topHw * 0.4;
          const py = yTop + span * 0.34;
          ctx.beginPath();
          ctx.moveTo(px - 8.5, py);
          ctx.lineTo(px + 8.5, py);
          ctx.lineTo(px + 7.6, py + 10.5);
          ctx.lineTo(px, py + 13.0);
          ctx.lineTo(px - 7.6, py + 10.5);
          ctx.closePath();
          ctx.fillStyle = shadeHexLocal(primaryHex, -8);
          ctx.fill();
          strokeDetailMark(ctx, inkHex, sw);
        }
      }
      break;
    }

    case 'pleated_skirt': {
      // Crisp box-pleat shadow valleys radiating outward from waistband
      const pleatFracs = [-0.58, -0.22, 0.16, 0.52];
      ctx.fillStyle = shadeHexLocal(primaryHex, -18);
      for (let i = 0; i < pleatFracs.length; i++) {
        const f = pleatFracs[i];
        const x0 = topCx + dirShift * 0.55 + f * topHw * 0.85;
        const x1 = botCx + dirShift * 0.45 + f * botHw * 0.92;
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(x0, yTop + wbH);
          ctx.lineTo(x0 + 5.8, yTop + wbH);
          ctx.lineTo(x1 + 8.2, yBot + 8);
          ctx.lineTo(x1, yBot + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.beginPath();
      for (const f of pleatFracs) {
        ctx.moveTo(topCx + dirShift * 0.55 + f * topHw * 0.85, yTop + wbH);
        ctx.lineTo(botCx + dirShift * 0.45 + f * botHw * 0.92, yBot + 8);
      }
      // Subtle waistband trim line
      ctx.moveTo(topCx - topHw - 4, yTop + wbH);
      ctx.quadraticCurveTo(topCx + dirShift * 0.5, yTop + wbH + 2.6, topCx + topHw + 4, yTop + wbH);
      strokeDetailMark(ctx, inkHex, sw);
      break;
    }

    case 'aline_mini_skirt': {
      // Tailored diagonal wrap overlap panel (front) or neat center seam (rear)
      ctx.beginPath();
      ctx.moveTo(topCx - topHw - 4, yTop + wbH);
      ctx.quadraticCurveTo(topCx + dirShift * 0.5, yTop + wbH + 2.6, topCx + topHw + 4, yTop + wbH);
      if (isFront) {
        const wrapTopX = topCx + dirShift * 0.35 - topHw * 0.14;
        const wrapBotX = botCx + dirShift * 0.55 + botHw * 0.16;
        ctx.moveTo(wrapTopX, yTop + wbH);
        ctx.quadraticCurveTo((wrapTopX + wrapBotX) * 0.5 + 3, (yTop + yBot) * 0.5, wrapBotX, yBot + 8);
        strokeDetailMark(ctx, inkHex, sw);
        // 2 small tortoiseshell accent buttons along wrap flap
        for (const frac of [0.34, 0.62]) {
          const bx = wrapTopX + (wrapBotX - wrapTopX) * frac - 4.2;
          const by = yTop + span * frac;
          ctx.beginPath();
          ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = accentHex;
          ctx.fill();
          strokeDetailMark(ctx, inkHex, sw * 0.8);
        }
      } else {
        ctx.moveTo(seamTopX, yTop + wbH);
        ctx.lineTo(seamMidX, yBot + 6);
        strokeDetailMark(ctx, inkHex, sw);
      }
      break;
    }

    case 'cuffed_shorts': {
      // Clean rolled cream shorts cuffs + crisp side slash ticks
      const cuffH = clamp(span * 0.2, 5.5, 7.6);
      ctx.fillStyle = accentHex;
      ctx.fillRect(botCx - botHw - 8, yBot - cuffH, (botHw + 8) * 2, cuffH + 10);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - cuffH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - cuffH + 2.0, botCx + botHw + 4, yBot - cuffH);
      if (isFront) {
        ctx.moveTo(seamTopX, yTop + 4.5);
        ctx.lineTo(seamTopX, yTop + span * 0.46);
        ctx.moveTo(topCx - topHw * 0.68, yTop + 6);
        ctx.lineTo(topCx - topHw * 0.46, yTop + span * 0.4);
      } else {
        ctx.moveTo(topCx + dirShift * 0.4 + topHw * 0.2, yTop + span * 0.34);
        ctx.lineTo(topCx + dirShift * 0.4 + topHw * 0.56, yTop + span * 0.32);
      }
      strokeDetailMark(ctx, inkHex, sw);
      break;
    }

    case 'wide_culottes': {
      // Flowing linen culottes with double-stitched hem & soft waist pleat folds
      const hemH = clamp(span * 0.14, 4.5, 6.4);
      ctx.fillStyle = shadeHexLocal(primaryHex, -10);
      ctx.fillRect(botCx - botHw - 8, yBot - hemH, (botHw + 8) * 2, hemH + 10);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - hemH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - hemH + 2.4, botCx + botHw + 4, yBot - hemH);
      for (const f of [-0.36, 0.34]) {
        ctx.moveTo(topCx + dirShift * 0.5 + f * topHw * 0.75, yTop + wbH * 0.8);
        ctx.lineTo(botCx + dirShift * 0.4 + f * botHw * 0.65, yBot - hemH * 1.4);
      }
      strokeDetailMark(ctx, inkHex, sw);
      break;
    }

    case 'cozy_joggers': {
      // Ribbed ankle cuffs + gathered drawstring waist tie
      const cuffH = clamp(span * 0.18, 5.8, 7.8);
      ctx.fillStyle = shadeHexLocal(primaryHex, 14);
      ctx.fillRect(botCx - botHw - 8, yBot - cuffH, (botHw + 8) * 2, cuffH + 10);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - cuffH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - cuffH + 2.0, botCx + botHw + 4, yBot - cuffH);
      // Elastic waistband line
      ctx.moveTo(topCx - topHw - 4, yTop + wbH);
      ctx.quadraticCurveTo(topCx + dirShift * 0.5, yTop + wbH + 2.4, topCx + topHw + 4, yTop + wbH);
      strokeDetailMark(ctx, inkHex, sw);

      if (isFront) {
        // Accent cream drawstring bow loops + dangling aglet cords
        ctx.beginPath();
        ctx.moveTo(seamTopX, yTop + wbH * 0.85);
        ctx.quadraticCurveTo(seamTopX - 6.5, yTop + wbH + 4.5, seamTopX - 4.2, yTop + wbH + 11.5);
        ctx.moveTo(seamTopX, yTop + wbH * 0.85);
        ctx.quadraticCurveTo(seamTopX + 6.5, yTop + wbH + 4.2, seamTopX + 4.8, yTop + wbH + 10.5);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = Math.max(1.8, sw * 0.88);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'corduroy_trousers': {
      // Cozy vertical corduroy wale ribs (4 clean lines matching facing curve) + subtle cuffs
      const cuffH = clamp(span * 0.15, 5.0, 6.8);
      ctx.fillStyle = darkHemHex;
      ctx.fillRect(botCx - botHw - 8, yBot - cuffH, (botHw + 8) * 2, cuffH + 10);
      ctx.beginPath();
      for (const f of [-0.62, -0.26, 0.22, 0.58]) {
        ctx.moveTo(topCx + dirShift * 0.45 + f * topHw * 0.88, yTop + wbH + 1);
        ctx.lineTo(botCx + dirShift * 0.35 + f * botHw * 0.86, yBot - cuffH);
      }
      ctx.moveTo(botCx - botHw - 4, yBot - cuffH);
      ctx.quadraticCurveTo(botCx + dirShift * 0.4, yBot - cuffH + 2.0, botCx + botHw + 4, yBot - cuffH);
      ctx.strokeStyle = shadeHexLocal(inkHex, 14);
      ctx.lineWidth = Math.max(1.05, sw * 0.48);
      ctx.lineCap = 'round';
      ctx.stroke();

      // Belt buckle on front or rear loop ticks
      if (isFront) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(seamTopX - 4.0, yTop + 1.0, 8.0, wbH - 1.6);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = Math.max(1.0, sw * 0.52);
        ctx.strokeRect(seamTopX - 4.0, yTop + 1.0, 8.0, wbH - 1.6);
      } else {
        ctx.beginPath();
        for (const f of [-0.42, 0.4]) {
          const lx = topCx + dirShift * 0.4 + f * topHw;
          ctx.moveTo(lx, yTop + 0.5);
          ctx.lineTo(lx, yTop + wbH + 1.0);
        }
        strokeDetailMark(ctx, inkHex, sw);
      }
      break;
    }

    case 'overalls_skirt': {
      // Tiered gathered skirt with contrast mustard hem ruffle seam & rear waist bow
      const tierY = yTop + span * 0.56;
      ctx.beginPath();
      ctx.moveTo(topCx - botHw - 6, tierY);
      ctx.quadraticCurveTo(botCx + dirShift * 0.5, tierY + 5.2, topCx + botHw + 6, tierY);
      strokeDetailMark(ctx, inkHex, sw);

      // Contrast lower tier trim stripe
      ctx.fillStyle = accentHex;
      ctx.fillRect(botCx - botHw - 8, yBot - 5.2, (botHw + 8) * 2, 14);
      ctx.beginPath();
      ctx.moveTo(botCx - botHw - 4, yBot - 5.2);
      ctx.quadraticCurveTo(botCx + dirShift * 0.45, yBot - 1.2, botCx + botHw + 4, yBot - 5.2);
      strokeDetailMark(ctx, inkHex, sw);

      // Gathering stitch ticks along tier seam
      ctx.beginPath();
      for (const f of [-0.48, -0.06, 0.36]) {
        const gx = botCx + dirShift * 0.4 + f * botHw * 0.85;
        ctx.moveTo(gx, tierY + 2.5);
        ctx.lineTo(gx, tierY + 7.2);
      }
      strokeDetailMark(ctx, inkHex, sw);
      break;
    }
  }

  ctx.restore();

  // Final crisp uniform espresso ink outer silhouette
  traceMainPath();
  strokeInk(ctx, inkHex, sw);

  // Rear waist sash bow for Tiered Jumper Skirt on NE/NW
  if (!isFront && style === 'overalls_skirt') {
    const bx = topCx + dirShift * 0.65;
    const by = yTop + wbH * 0.72;
    ctx.beginPath();
    ctx.ellipse(bx - 7.5, by, 7.2, 4.2, -0.22, 0, Math.PI * 2);
    ctx.ellipse(bx + 7.5, by, 7.2, 4.2, 0.22, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.82);

    ctx.beginPath();
    ctx.arc(bx, by, 3.0, 0, Math.PI * 2);
    ctx.fillStyle = shadeHexLocal(accentHex, -12);
    ctx.fill();
    strokeInk(ctx, inkHex, sw * 0.8);
  }

  ctx.restore();
}
