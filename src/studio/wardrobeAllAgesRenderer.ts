/**
 * Hearth & Roast — All-Ages Wardrobe Silhouette Renderer
 *
 * Pure, deterministic Canvas2D renderer for +94 genuinely distinct all-ages
 * silhouettes spanning toddlers, kids, teens, adults, parents, elders, and
 * vintage/heritage/seasonal wear:
 *   - Hair Back  (+10)
 *   - Hair Front (+8)
 *   - Headwear   (+14)
 *   - Garments   (+14)
 *   - Aprons     (+6)
 *   - Bags/Packs (+8)
 *   - Eyewear    (+8)
 *   - Footwear   (+10)
 *   - Held Props (+12)
 *
 * Zero Math.random(). Uses exact CapsuleGeometryMetrics coordinates and
 * crownAnchor-local headwear coordinates so every piece sits flush.
 */

import type {
  EyewearStyleId,
  MannequinFinishId,
  PropStyleId,
} from './types';
import type { FootwearDrawArgs } from './wardrobeAtelierRenderer';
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

function resolveHex(hex: string, finish: MannequinFinishId, fallback: string): string {
  const safe = hex || fallback;
  if (finish !== 'GREYSCALE_STUDY') return safe;
  const clean = safe.replace('#', '');
  if (clean.length !== 6) return '#8B8F96';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const v = Math.round(r * 0.299 + g * 0.587 + b * 0.114).toString(16).padStart(2, '0');
  return `#${v}${v}${v}`;
}

function vGrad(
  ctx: CanvasRenderingContext2D,
  hex: string,
  topY: number,
  botY: number,
  h: ExtendedPatternHelpers
): CanvasGradient {
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, h.shadeHex(hex, 20));
  g.addColorStop(0.55, hex);
  g.addColorStop(1, h.shadeHex(hex, -20));
  return g;
}

/**
 * L03 — All-Ages Back Hair (+10 silhouettes, bodyCom local space)
 */
export function drawAllAgesHairBack(a: ExtendedBackHairArgs): boolean {
  const { ctx, style, m, hairHex, accentHex, inkHex, inkW, isFront, hasHat, finish, h } = a;
  const valid = new Set([
    'elder_silver_bun',
    'toddler_whisps',
    'balding_fringe',
    'classic_mullet',
    'afro_puff_big',
    'locs_shoulder',
    'cornrows_back',
    'dread_bun',
    'french_twist',
    'tucked_nape_roll',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(hairHex, finish, '#5E4232');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 22);
  const tie = resolveHex(accentHex, finish, '#C86452');
  const topY = m.crownLocalY - (hasHat ? 0.5 : 3.5);
  const cheekW = m.cheekHalfW + (hasHat ? 1.5 : 4.2);
  const neckY = m.neckLocalY;
  const rearCx = -11.0;
  const cx = isFront ? 3 : rearCx;
  const domePeakX = isFront ? 0 : -4.5;
  const lScale = isFront ? 1.0 : 1.06;
  const rScale = isFront ? 1.0 : 0.88;
  const lw = Math.max(1.3, inkW * 0.62);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const paintBackCap = (endY: number, extraW = 0) => {
    const cL = (cheekW + extraW) * lScale;
    const cR = (cheekW + extraW) * rScale;
    const tL = m.topHalfW * 0.78 * lScale;
    const tR = m.topHalfW * 0.78 * rScale;
    ctx.beginPath();
    ctx.moveTo(-cL, endY);
    ctx.bezierCurveTo(-cL - 4, m.faceLocalY - 4, -tL, topY + 2, domePeakX, topY - 4);
    ctx.bezierCurveTo(tR, topY + 2, cR + 4, m.faceLocalY - 4, cR, endY);
    ctx.quadraticCurveTo(cx, endY + 11, -cL, endY);
    ctx.closePath();
    ctx.fillStyle = vGrad(ctx, base, topY, endY, h);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawHairSheenAndStrands(ctx, { hairHex: base, topY, endY, halfW: (cL + cR) * 0.5, isFront, hasHat, cx, shadeHex: h.shadeHex });
    ctx.restore();
    ctx.stroke();
  };

  switch (style) {
    case 'elder_silver_bun': {
      paintBackCap(neckY + 4, 0);
      if (!isFront) {
        ctx.fillStyle = vGrad(ctx, light, m.faceLocalY - 4, m.faceLocalY + 26, h);
        ctx.beginPath();
        ctx.ellipse(cx, m.faceLocalY + 10, 16.5, 14.5, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#DFB252';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 20, m.faceLocalY + 16);
        ctx.lineTo(cx + 20, m.faceLocalY + 4);
        ctx.stroke();
        ctx.fillStyle = tie;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(cx + 20, m.faceLocalY + 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(cx - 1, topY + 1, 13, 8, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'toddler_whisps': {
      ctx.fillStyle = base;
      const wisps: [number, number, number][] = isFront
        ? [[-18, topY + 12, -0.4], [0, topY + 1, 0.1], [20, topY + 14, 0.5]]
        : [
            [cx - 14, m.faceLocalY + 5, -0.5],
            [cx - 1, m.faceLocalY + 13, -0.2],
            [cx + 12, m.faceLocalY + 11, 0.2],
            [cx + 25, m.faceLocalY + 2, 0.45],
          ];
      for (const [wx, wy, ang] of wisps) {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'balding_fringe': {
      const fY = m.faceLocalY + 8;
      ctx.fillStyle = vGrad(ctx, base, m.faceLocalY - 12, fY + 12, h);
      ctx.beginPath();
      if (isFront) {
        for (const side of [-1, 1]) {
          ctx.moveTo(side * (m.cheekHalfW - 2), m.faceLocalY - 8);
          ctx.quadraticCurveTo(side * (m.cheekHalfW + 11), m.faceLocalY, side * (m.cheekHalfW + 7), fY + 8);
          ctx.quadraticCurveTo(side * (m.cheekHalfW - 2), fY + 4, side * (m.cheekHalfW - 2), m.faceLocalY - 8);
        }
      } else {
        const cL = cheekW * lScale;
        const cR = cheekW * rScale;
        ctx.moveTo(-cL - 4, m.faceLocalY - 6);
        ctx.quadraticCurveTo(-cL - 7, fY + 10, cx, fY + 13);
        ctx.quadraticCurveTo(cR + 6, fY + 10, cR + 3, m.faceLocalY - 6);
        ctx.quadraticCurveTo(cx, m.faceLocalY + 4, -cL - 4, m.faceLocalY - 6);
      }
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'classic_mullet': {
      const endY = m.chestLocalY + 26;
      const cL = cheekW * lScale;
      const cR = cheekW * rScale;
      ctx.fillStyle = vGrad(ctx, base, topY, endY, h);
      ctx.beginPath();
      ctx.moveTo(-cL - 6, endY - 8);
      ctx.quadraticCurveTo(-cL - 14, endY + 4, -cL + 2, endY - 2);
      ctx.quadraticCurveTo(cx, endY + 10, cR - 2, endY - 2);
      ctx.quadraticCurveTo(cR + 12, endY + 4, cR + 5, endY - 8);
      ctx.bezierCurveTo(cR + 4, neckY, cR + 2, topY + 10, domePeakX, topY - 4);
      ctx.bezierCurveTo(-cL - 2, topY + 10, -cL - 4, neckY, -cL - 6, endY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawHairSheenAndStrands(ctx, { hairHex: base, topY, endY, halfW: (cL + cR) * 0.5 + 10, isFront, hasHat, cx, shadeHex: h.shadeHex });
      ctx.restore();
      ctx.stroke();
      break;
    }

    case 'afro_puff_big': {
      const puffR = m.cheekHalfW + 14;
      const puffs = 12;
      const puffCx = isFront ? cx * 0.4 : -6.5;
      ctx.fillStyle = vGrad(ctx, base, topY - 18, m.faceLocalY + 24, h);
      ctx.beginPath();
      for (let i = 0; i < puffs; i++) {
        const a0 = (i / puffs) * Math.PI * 2;
        const a1 = ((i + 1) / puffs) * Math.PI * 2;
        const mid = (a0 + a1) * 0.5;
        const x1 = puffCx + Math.cos(a1) * (puffR - 6);
        const y1 = m.faceLocalY - 10 + Math.sin(a1) * (puffR * 0.78);
        const xm = puffCx + Math.cos(mid) * (puffR + 9);
        const ym = m.faceLocalY - 10 + Math.sin(mid) * (puffR * 0.92);
        if (i === 0) ctx.moveTo(puffCx + Math.cos(a0) * (puffR - 6), m.faceLocalY - 10 + Math.sin(a0) * (puffR * 0.78));
        ctx.quadraticCurveTo(xm, ym, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.4;
      for (const [tx, ty] of [[-24, -22], [0, -32], [22, -20], [-32, -2], [28, 0], [-4, -8]]) {
        ctx.beginPath();
        ctx.arc(puffCx + tx, m.faceLocalY + ty, 5.2, 0.2, Math.PI * 1.3);
        ctx.stroke();
      }
      break;
    }

    case 'locs_shoulder': {
      paintBackCap(neckY + 6, 2);
      const count = 8;
      const leftX = -cheekW * lScale + 3;
      const span = cheekW * (lScale + rScale) - 6;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const lx = leftX + t * span;
        const len = 30 + (i % 2 === 0 ? 11 : 4);
        ctx.fillStyle = i % 2 === 0 ? base : dark;
        ctx.beginPath();
        ctx.roundRect(lx - 5.0, neckY - 8, 10.0, len, 5.0);
        ctx.fill();
        ctx.stroke();
        if (i === 1 || i === count - 2) {
          ctx.fillStyle = '#DFB252';
          ctx.beginPath();
          ctx.roundRect(lx - 5.3, neckY + len - 18, 10.6, 5.0, 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'cornrows_back': {
      paintBackCap(neckY + 10, 0);
      if (!isFront) {
        const offsets = [-22, -13, -4.5, 4.5, 13, 22].map((ox) => (ox > 0 ? ox * 0.78 : ox * 1.06));
        ctx.strokeStyle = dark;
        ctx.lineWidth = 2.6;
        for (const ox of offsets) {
          ctx.beginPath();
          ctx.moveTo(domePeakX + ox * 0.45, topY + 6);
          ctx.quadraticCurveTo(cx + ox, m.faceLocalY, cx + ox * 0.9, neckY + 10);
          ctx.stroke();
        }
        ctx.strokeStyle = light;
        ctx.lineWidth = 1.0;
        ctx.setLineDash([2.2, 3.0]);
        for (const ox of offsets) {
          ctx.beginPath();
          ctx.moveTo(domePeakX + ox * 0.45, topY + 7);
          ctx.quadraticCurveTo(cx + ox, m.faceLocalY + 1, cx + ox * 0.9, neckY + 9);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      break;
    }

    case 'dread_bun': {
      paintBackCap(neckY + 2, 0);
      const bx = isFront ? cx * 0.5 : cx * 0.85;
      const by = topY - 4;
      ctx.fillStyle = base;
      for (const [dx, dy, r] of [[-11, -2, 7.5], [11, -2, 7.5], [-5.5, -9, 8.5], [5.5, -9, 8.5], [0, -4, 10.5]]) {
        ctx.beginPath();
        ctx.arc(bx + dx, by + dy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = tie;
      ctx.beginPath();
      ctx.roundRect(bx - 12, by + 1, 24, 6.0, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'french_twist': {
      paintBackCap(neckY + 6, 0);
      if (!isFront) {
        ctx.fillStyle = vGrad(ctx, light, topY + 8, neckY + 10, h);
        ctx.beginPath();
        ctx.ellipse(cx, m.faceLocalY + 2, 11.2, 22, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 3, topY + 14);
        ctx.quadraticCurveTo(cx + 4, m.faceLocalY + 2, cx - 2, neckY + 6);
        ctx.stroke();
      }
      break;
    }

    case 'tucked_nape_roll': {
      paintBackCap(neckY + 6, 2);
      ctx.fillStyle = vGrad(ctx, base, neckY - 2, neckY + 18, h);
      ctx.beginPath();
      ctx.ellipse(cx, neckY + 6, m.neckHalfW * 1.05, 9.8, isFront ? 0.06 : -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L09 — All-Ages Front Fringe (+8 silhouettes, bodyCom local space)
 */
export function drawAllAgesHairFront(a: ExtendedHairFrontArgs): boolean {
  const { ctx, style, m, hairHex, inkHex, inkW, hasHat, parallaxX, parallaxY, finish, h } = a;
  const valid = new Set([
    'balding_tuft',
    'silver_wave_sweep',
    'toddler_curl',
    'thick_quiff',
    'coiled_bangs',
    'dread_fringe',
    'braid_side_drop',
    'soft_receding_part',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(hairHex, finish, '#5E4232');
  const light = h.shadeHex(base, 24);
  const dark = h.shadeHex(base, -24);
  const topY = m.crownLocalY - (hasHat ? 0.5 : 2.5);
  const browY = m.faceLocalY - 10.5 + parallaxY;
  const domeW = h.halfWidthAtY(m, browY + 2) + (hasHat ? 1.5 : 3.2);
  const cx = 4.0 + parallaxX * 0.75;
  const lw = Math.max(1.25, inkW * 0.58);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const paintBangs = (drawPath: () => void) => {
    ctx.fillStyle = vGrad(ctx, base, topY, browY + 12, h);
    drawPath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawFrontHairDetail(ctx, { hairHex: base, topY, edgeY: browY + 8, domeW, partX: cx, hasHat, shadeHex: h.shadeHex });
    ctx.restore();
    ctx.stroke();
  };

  switch (style) {
    case 'balding_tuft': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(cx - 5, topY + 2);
      ctx.quadraticCurveTo(cx - 10, topY - 12, cx + 2, topY - 9);
      ctx.quadraticCurveTo(cx + 8, topY - 14, cx + 10, topY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'silver_wave_sweep': {
      paintBangs(() => {
        ctx.beginPath();
        ctx.moveTo(-domeW + 1, browY + 2);
        ctx.bezierCurveTo(-domeW - 2, topY - 6, domeW + 2, topY - 8, domeW + 2, browY - 1);
        ctx.bezierCurveTo(domeW - 8, browY - 10, cx + 4, browY - 16, cx - 10, browY - 2);
        ctx.quadraticCurveTo(-domeW + 8, browY + 6, -domeW + 1, browY + 2);
        ctx.closePath();
      });
      break;
    }

    case 'toddler_curl': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(cx - 4, topY + 3);
      ctx.bezierCurveTo(cx - 12, topY - 12, cx + 14, topY - 16, cx + 12, topY - 2);
      ctx.bezierCurveTo(cx + 10, topY + 5, cx + 2, topY + 4, cx + 4, topY - 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'thick_quiff': {
      paintBangs(() => {
        ctx.beginPath();
        ctx.moveTo(-domeW + 2, browY - 2);
        ctx.bezierCurveTo(-domeW - 4, topY - 16, cx + 16, topY - 20, domeW + 4, topY + 2);
        ctx.bezierCurveTo(domeW + 2, browY + 2, cx + 12, browY - 6, cx - 4, browY - 8);
        ctx.quadraticCurveTo(-domeW + 10, browY - 4, -domeW + 2, browY - 2);
        ctx.closePath();
      });
      break;
    }

    case 'coiled_bangs': {
      ctx.fillStyle = base;
      for (const ox of [-22, -11, 0, 11, 22]) {
        ctx.beginPath();
        ctx.arc(cx + ox, browY - 5 + Math.abs(ox) * 0.14, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = light;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx + ox - 1, browY - 6 + Math.abs(ox) * 0.14, 3.4, -Math.PI * 0.9, Math.PI * 0.2);
        ctx.stroke();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
      }
      break;
    }

    case 'dread_fringe': {
      for (let i = 0; i < 6; i++) {
        const ox = -24 + i * 9.6;
        const len = 18 + (i === 1 || i === 4 ? 7 : 2);
        ctx.fillStyle = i % 2 === 0 ? base : dark;
        ctx.beginPath();
        ctx.roundRect(cx + ox - 4.2, topY + 2, 8.4, len, 4.2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'braid_side_drop': {
      paintBangs(() => {
        ctx.beginPath();
        ctx.moveTo(-domeW + 2, browY + 2);
        ctx.bezierCurveTo(-domeW + 4, topY, domeW - 4, topY, domeW - 2, browY + 2);
        ctx.quadraticCurveTo(cx + 8, browY - 12, -domeW + 2, browY + 2);
        ctx.closePath();
      });
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? base : light;
        ctx.beginPath();
        ctx.ellipse(domeW - 4 + (i % 2) * 1.4, browY + 2 + i * 7, 4.6, 3.7, 0.3 * (i % 2 ? -1 : 1), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'soft_receding_part': {
      paintBangs(() => {
        ctx.beginPath();
        ctx.moveTo(-domeW + 2, browY + 4);
        ctx.quadraticCurveTo(-domeW + 10, topY + 8, cx - 4, topY + 8);
        ctx.quadraticCurveTo(-domeW - 1, topY + 18, -domeW + 2, browY + 4);
        ctx.moveTo(domeW - 2, browY + 4);
        ctx.quadraticCurveTo(domeW - 10, topY + 8, cx + 6, topY + 10);
        ctx.quadraticCurveTo(domeW + 1, topY + 18, domeW - 2, browY + 4);
        ctx.closePath();
      });
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L10 — All-Ages Headwear (+14 silhouettes, crownAnchor local space where y≈6 is hat brim line).
 */
export function drawAllAgesHeadwear(a: ExtendedHeadwearArgs): boolean {
  const { ctx, style, m, hatHex, hatPattern, inkHex, inkW, isFront, finish, h } = a;
  const valid = new Set([
    'sun_bonnet_baby',
    'propeller_cap',
    'school_cap_vintage',
    'graduation_cap',
    'flat_driving_cap',
    'newsboy_elder',
    'turban_wrapped',
    'hijab_wrap',
    'knit_earflap_ushanka',
    'wide_straw_sunhat',
    'pilgrim_bonnet',
    'top_hat_mini',
    'pirate_tricorn',
    'party_cone_hat',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(hatHex, finish, '#6E7F6B');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 22);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const goldHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFB252';
  const w = h.halfWidthAtY(m, m.crownLocalY + 20) + 2.5;
  const cx = isFront ? 4.5 : -10.0;
  const apexX = isFront ? cx * 0.35 : -4.2;
  const cuffArch = isFront ? 10.5 : -3.5;
  const lw = Math.max(1.3, inkW * 0.65);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const paintCrown = (drawPath: () => void, y0: number, y1: number) => {
    ctx.fillStyle = vGrad(ctx, base, y0, y1, h);
    drawPath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    h.applyPattern(ctx, hatPattern, finish);
    ctx.restore();
    ctx.stroke();
  };

  switch (style) {
    case 'sun_bonnet_baby':
    case 'pilgrim_bonnet': {
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-w - 6, 16);
          ctx.bezierCurveTo(-w - 11, -24, w + 9, -24, w + 6, 16);
          ctx.quadraticCurveTo(cx, isFront ? 4 : 2, -w - 6, 16);
          ctx.closePath();
        },
        -24,
        18
      );
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.ellipse(apexX, 4, w + 4, 11.0, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = style === 'sun_bonnet_baby' ? light : creamHex;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(-w + 4, 18);
        ctx.quadraticCurveTo(-w + 10, 36, cx - 2, 42);
        ctx.moveTo(w - 4, 18);
        ctx.quadraticCurveTo(w - 10, 36, cx + 2, 42);
        ctx.stroke();
      } else {
        ctx.fillStyle = light;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, 12);
          ctx.lineTo(cx + s * 9, 25);
          ctx.lineTo(cx + s * 3, 24);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'propeller_cap': {
      // Forward-projecting bill peeks right (+X) behind the crown in rear views
      if (!isFront) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(w * 0.66, 6.2);
        ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.0);
        ctx.quadraticCurveTo(w * 1.0, -0.5, w * 0.66, 2.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const traceCap = () => {
        ctx.beginPath();
        ctx.moveTo(-w - 2, 6);
        ctx.bezierCurveTo(-w - 2, -26, w + 2, -26, w + 2, 6);
        ctx.quadraticCurveTo(cx, cuffArch, -w - 2, 6);
        ctx.closePath();
      };
      paintCrown(traceCap, -26, 10);
      ctx.save();
      traceCap();
      ctx.clip();
      const panelCx = cx * 0.65;
      ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#B0B6BC' : '#4E86A6';
      ctx.fillRect(panelCx - 11, -26, 22, 36);
      ctx.fillStyle = finish === 'GREYSCALE_STUDY' ? '#70767C' : '#D95D52';
      ctx.fillRect(panelCx + 11, -26, w + 16, 36);
      ctx.restore();
      traceCap();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(cx + 9, 6, 16, 5.5, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = goldHex;
      ctx.beginPath();
      ctx.ellipse(apexX - 12, -22, 12, 3.2, -0.22, 0, Math.PI * 2);
      ctx.ellipse(apexX + 12, -22, 12, 3.2, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D95D52';
      ctx.beginPath();
      ctx.arc(apexX, -21, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'school_cap_vintage':
    case 'flat_driving_cap':
    case 'newsboy_elder': {
      // Forward-projecting bill peeks right in rear view for strict 3/4 alignment
      if (!isFront) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(w * 0.66, 6.2);
        ctx.quadraticCurveTo(w * 1.32, 3.6, w * 1.24, -3.0);
        ctx.quadraticCurveTo(w * 1.0, -0.5, w * 0.66, 2.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const lift = style === 'newsboy_elder' ? 28 : 22;
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-w - 3, 6);
          ctx.bezierCurveTo(-w - 7, -lift, w + 7, -lift, w + 3, 6);
          ctx.quadraticCurveTo(cx, isFront ? 11 : -3.5, -w - 3, 6);
          ctx.closePath();
        },
        -lift,
        10
      );
      if (style === 'newsboy_elder') {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(apexX, -18);
        ctx.quadraticCurveTo(apexX - 18, -6, -22, 6);
        ctx.moveTo(apexX, -18);
        ctx.quadraticCurveTo(apexX + 18, -6, 22, 6);
        ctx.stroke();
        ctx.fillStyle = dark;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(apexX, -18, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (isFront) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(cx + 6, 6.5, w * 0.76, 6.8, 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (style === 'school_cap_vintage') {
          ctx.fillStyle = goldHex;
          ctx.beginPath();
          ctx.arc(apexX, -4, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'graduation_cap': {
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-w + 2, 6);
          ctx.lineTo(-w + 4, -8);
          ctx.quadraticCurveTo(apexX, -14, w - 4, -8);
          ctx.lineTo(w - 2, 6);
          ctx.quadraticCurveTo(cx, cuffArch, -w + 2, 6);
          ctx.closePath();
        },
        -14,
        10
      );
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(apexX, -28);
      ctx.lineTo(apexX + w + 16, -14);
      ctx.lineTo(apexX, -1);
      ctx.lineTo(apexX - w - 16, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = goldHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(apexX, -14);
      ctx.lineTo(apexX + w + 10, -11);
      ctx.lineTo(apexX + w + 10, 12);
      ctx.stroke();
      ctx.fillStyle = goldHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(apexX, -14, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'turban_wrapped': {
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.ellipse(apexX, -6, w + 7, 21, isFront ? 0.03 : -0.05, 0, Math.PI * 2);
        },
        -27,
        15
      );
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-w - 3, 2);
      ctx.quadraticCurveTo(cx * 0.65, -18, w + 3, -2);
      ctx.moveTo(-w - 1, -12);
      ctx.quadraticCurveTo(cx * 0.65, isFront ? 6 : -14, w + 1, -12);
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = goldHex;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx * 0.4, -2, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'hijab_wrap': {
      ctx.fillStyle = vGrad(ctx, base, -22, 48, h);
      ctx.beginPath();
      ctx.moveTo(-w - 8, 42);
      ctx.bezierCurveTo(-w - 10, 4, -w - 4, -20, apexX, -22);
      ctx.bezierCurveTo(w + 4, -20, w + 9, 4, w + 7, 42);
      if (isFront) {
        ctx.quadraticCurveTo(cx + 12, 54, apexX, 49);
        ctx.quadraticCurveTo(cx - 12, 54, -w - 8, 42);
      } else {
        ctx.quadraticCurveTo(cx * 0.5, 48, -w - 8, 42);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'knit_earflap_ushanka': {
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-w - 3, 6);
          ctx.bezierCurveTo(-w - 3, -24, w + 3, -24, w + 3, 6);
          ctx.quadraticCurveTo(cx, cuffArch, -w - 3, 6);
          ctx.closePath();
        },
        -24,
        10
      );
      ctx.fillStyle = base;
      for (const side of [-1, 1]) {
        const isNear = isFront ? side === -1 : side === 1;
        const ex = isFront
          ? side * w - (side < 0 ? 10 : 0)
          : side < 0
            ? -w - 9
            : w * 0.68;
        const flapW = isFront ? 10.5 : isNear ? 10.5 : 8.8;
        ctx.beginPath();
        ctx.roundRect(ex, 2, flapW, 25, 5.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.moveTo(-w - 3, -3);
      ctx.quadraticCurveTo(cx, cuffArch - 12, w + 3, -3);
      ctx.lineTo(w + 3, 8);
      ctx.quadraticCurveTo(cx, cuffArch, -w - 3, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'wide_straw_sunhat': {
      ctx.fillStyle = vGrad(ctx, base, -4, 16, h);
      ctx.beginPath();
      ctx.ellipse(apexX, 6, w + 22, 9.8, isFront ? 0.03 : -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const traceSunCrown = () => {
        ctx.beginPath();
        ctx.moveTo(-w + 4, 4);
        ctx.bezierCurveTo(-w + 6, -24, w - 6, -24, w - 4, 4);
        ctx.quadraticCurveTo(cx * 0.85, isFront ? 9 : -2.5, -w + 4, 4);
        ctx.closePath();
      };
      paintCrown(traceSunCrown, -24, 8);
      ctx.save();
      traceSunCrown();
      ctx.clip();
      ctx.fillStyle = '#C86452';
      ctx.beginPath();
      ctx.moveTo(-w - 2, -2.5);
      ctx.quadraticCurveTo(cx * 0.85, isFront ? 2.5 : -6.2, w + 2, -2.5);
      ctx.lineTo(w + 2, 4.0);
      ctx.quadraticCurveTo(cx * 0.85, isFront ? 9.0 : 0.2, -w - 2, 4.0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      traceSunCrown();
      ctx.stroke();
      break;
    }

    case 'top_hat_mini': {
      ctx.save();
      ctx.translate(apexX + (isFront ? 8 : -5), -8);
      ctx.rotate(isFront ? 0.24 : -0.22);
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(0, 4, 18, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-12, -22, 24, 26, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9C424B';
      ctx.fillRect(-11.5, -2, 23, 5.2);
      ctx.restore();
      break;
    }

    case 'pirate_tricorn': {
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-w - 11, 6);
          ctx.quadraticCurveTo(-w + 2, -28, apexX, -16);
          ctx.quadraticCurveTo(w - 2, -28, w + 11, 6);
          ctx.quadraticCurveTo(cx, isFront ? 14 : -3.5, -w - 11, 6);
          ctx.closePath();
        },
        -28,
        12
      );
      ctx.strokeStyle = goldHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-w - 8, 4);
      ctx.quadraticCurveTo(apexX, -12, w + 8, 4);
      ctx.stroke();
      break;
    }

    case 'party_cone_hat': {
      ctx.save();
      ctx.translate(apexX, -2);
      ctx.rotate(isFront ? 0.1 : -0.1);
      paintCrown(
        () => {
          ctx.beginPath();
          ctx.moveTo(-18, 6);
          ctx.lineTo(0, -34);
          ctx.lineTo(18, 6);
          ctx.quadraticCurveTo(0, isFront ? 12 : -3.0, -18, 6);
          ctx.closePath();
        },
        -34,
        10
      );
      ctx.fillStyle = goldHex;
      ctx.beginPath();
      ctx.arc(0, -35, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L06 — All-Ages Torso Garments (+14 silhouettes, bodyCom local space, clipped strictly inside capsule)
 */
export function drawAllAgesGarment(a: ExtendedGarmentArgs): boolean {
  const { ctx, style, m, colorHex, pattern, inkHex, inkW, isFront, finish, h } = a;
  const valid = new Set([
    'baby_romper',
    'sailor_dress',
    'school_blazer',
    'letterman_sweater',
    'retro_tracksuit',
    'puffer_coat',
    'grandpa_cardigan_argyle',
    'floral_house_dress',
    'linen_button_tunic',
    'kurta_tunic',
    'hanbok_jeogori',
    'poncho_striped_vintage',
    'suspenders_trousers',
    'evening_tux_vest',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(colorHex, finish, '#6E8B74');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 22);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const goldHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFB252';
  const topY = m.chestLocalY - 9;
  const botY = m.bottomLocalY + 4;
  const sw = h.halfWidthAtY(m, topY) + 4;
  const hw = h.halfWidthAtY(m, botY - 8) + 4;
  const cx = isFront ? 5.5 : -10.5;
  const arch = isFront ? 5.0 : -3.5;
  const lw = Math.max(1.2, inkW * 0.56);

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const fillBody = (y0 = topY, y1 = botY) => {
    ctx.beginPath();
    ctx.moveTo(-sw - 6, y0 - 4);
    ctx.quadraticCurveTo(cx, y0 + (isFront ? -2 : -8), sw + 6, y0 - 4);
    ctx.lineTo(hw + 8, y1 + 8);
    ctx.quadraticCurveTo(cx, y1 + (isFront ? 12 : -1), -hw - 8, y1 + 8);
    ctx.closePath();
    ctx.fillStyle = vGrad(ctx, base, y0, y1, h);
    ctx.fill();
    h.applyPattern(ctx, pattern, finish);
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  switch (style) {
    case 'baby_romper': {
      fillBody();
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.roundRect(cx - 10, topY + 24, 20, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = dark;
        for (const ox of [-10, 0, 10]) {
          ctx.beginPath();
          ctx.arc(cx + ox, botY - 8, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = creamHex;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-sw * 0.55, topY + 2);
      ctx.quadraticCurveTo(cx, topY + (isFront ? 12 : -2.5), sw * 0.55, topY + 2);
      ctx.stroke();
      break;
    }

    case 'sailor_dress': {
      fillBody();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) {
        const dx = isFront ? i * 11 : i * (i > 0 ? 8.5 : 10.5);
        ctx.beginPath();
        ctx.moveTo(cx + dx, botY - 22);
        ctx.lineTo(cx + dx * 1.08, botY + 8);
        ctx.stroke();
      }
      ctx.fillStyle = creamHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      if (isFront) {
        ctx.beginPath();
        ctx.moveTo(-sw * 0.72, topY + 2);
        ctx.lineTo(cx, topY + 24);
        ctx.lineTo(sw * 0.72, topY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B8433E';
        ctx.beginPath();
        ctx.arc(cx, topY + 14, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const lx = Math.max(-sw * 0.88, cx - sw * 0.64);
        const rx = Math.min(sw * 0.88, cx + sw * 0.56);
        ctx.beginPath();
        ctx.moveTo(lx, topY + 1);
        ctx.quadraticCurveTo(cx, topY - 3.2, rx, topY + 1);
        ctx.lineTo(rx - 2, topY + 22);
        ctx.quadraticCurveTo(cx, topY + 18.5, lx + 2, topY + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'school_blazer': {
      fillBody();
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.moveTo(cx - 12, topY - 2);
        ctx.lineTo(cx + 12, topY - 2);
        ctx.lineTo(cx, topY + 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#9E3E42';
        ctx.beginPath();
        ctx.moveTo(cx - 2.6, topY + 6);
        ctx.lineTo(cx + 2.6, topY + 6);
        ctx.lineTo(cx + 4.0, topY + 21);
        ctx.lineTo(cx, topY + 26);
        ctx.lineTo(cx - 4.0, topY + 21);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = goldHex;
        ctx.beginPath();
        ctx.arc(cx + 16, topY + 24, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 22);
        ctx.lineTo(cx, botY + 2);
        ctx.stroke();
      }
      break;
    }

    case 'letterman_sweater': {
      fillBody();
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('H', cx - 14, topY + 34);
      }
      ctx.strokeStyle = creamHex;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(-hw - 2, botY - 6);
      ctx.quadraticCurveTo(cx, botY - 6 + arch, hw + 2, botY - 6);
      ctx.stroke();
      break;
    }

    case 'retro_tracksuit': {
      fillBody();
      ctx.strokeStyle = creamHex;
      ctx.lineWidth = 3.2;
      for (const side of [-1, 1]) {
        const wTop = isFront ? sw - 5 : side < 0 ? sw - 4 : sw * 0.80;
        const wBot = isFront ? hw - 4 : side < 0 ? hw - 3 : hw * 0.80;
        ctx.beginPath();
        ctx.moveTo(side * wTop, topY + 4);
        ctx.lineTo(side * wBot, botY + 6);
        ctx.moveTo(side * (wTop - 6), topY + 4);
        ctx.lineTo(side * (wBot - 6), botY + 6);
        ctx.stroke();
      }
      if (isFront) {
        ctx.strokeStyle = creamHex;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx, botY + 4);
        ctx.stroke();
      }
      break;
    }

    case 'puffer_coat': {
      fillBody();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.6;
      for (let y = topY + 12; y < botY; y += 12) {
        ctx.beginPath();
        ctx.moveTo(-hw - 4, y);
        ctx.quadraticCurveTo(cx, y + (isFront ? 4.5 : -3.5), hw + 4, y);
        ctx.stroke();
      }
      if (isFront) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx, botY + 6);
        ctx.stroke();
      }
      break;
    }

    case 'grandpa_cardigan_argyle': {
      fillBody();
      ctx.fillStyle = light;
      const argyleOffsets = isFront ? [-20, 0, 20] : [-16, 4, 24];
      for (const ry of [topY + 20, topY + 40]) {
        for (const ox of argyleOffsets) {
          ctx.beginPath();
          ctx.moveTo(cx + ox, ry - 9);
          ctx.lineTo(cx + ox + 8, ry);
          ctx.lineTo(cx + ox, ry + 9);
          ctx.lineTo(cx + ox - 8, ry);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (isFront) {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 4);
        ctx.lineTo(cx, botY + 6);
        ctx.stroke();
        ctx.fillStyle = '#4A3426';
        for (const by of [topY + 16, topY + 30, topY + 44]) {
          ctx.beginPath();
          ctx.arc(cx + 2, by, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'floral_house_dress': {
      fillBody();
      ctx.fillStyle = creamHex;
      for (const [fx, fy] of [[-14, 18], [16, 14], [2, 32], [-18, 44], [20, 40]]) {
        ctx.beginPath();
        ctx.arc(cx + fx, topY + fy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = goldHex;
        ctx.beginPath();
        ctx.arc(cx + fx, topY + fy, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = creamHex;
      }
      break;
    }

    case 'linen_button_tunic':
    case 'kurta_tunic': {
      fillBody();
      if (isFront) {
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.roundRect(cx - 5.2, topY + 2, 10.4, style === 'kurta_tunic' ? 30 : 22, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = style === 'kurta_tunic' ? goldHex : dark;
        for (const by of [topY + 10, topY + 18, topY + 26]) {
          if (style !== 'kurta_tunic' && by > topY + 20) continue;
          ctx.beginPath();
          ctx.arc(cx, by, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'hanbok_jeogori': {
      fillBody();
      const splitY = topY + 28;
      ctx.fillStyle = vGrad(ctx, creamHex, topY - 4, splitY, h);
      ctx.beginPath();
      ctx.moveTo(-sw - 6, topY - 4);
      ctx.lineTo(sw + 6, topY - 4);
      ctx.lineTo(hw + 4, splitY);
      ctx.quadraticCurveTo(cx, splitY + (isFront ? 4 : -3.5), -hw - 4, splitY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = '#B8433E';
        ctx.beginPath();
        ctx.arc(cx + 8, splitY - 2, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 6, splitY + 1);
        ctx.lineTo(cx + 3, splitY + 26);
        ctx.lineTo(cx + 10, splitY + 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'poncho_striped_vintage': {
      fillBody(topY, botY - 6);
      for (const [by, col] of [[topY + 16, creamHex], [topY + 28, '#D99B38'], [topY + 40, dark]] as [number, string][]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(-hw - 4, by);
        ctx.quadraticCurveTo(cx, by + (isFront ? 6 : -3.5), hw + 4, by);
        ctx.stroke();
      }
      break;
    }

    case 'suspenders_trousers': {
      fillBody();
      const waistY = botY - 34;
      ctx.fillStyle = vGrad(ctx, creamHex, topY - 4, waistY, h);
      ctx.beginPath();
      ctx.moveTo(-hw - 8, topY - 6);
      ctx.lineTo(hw + 8, topY - 6);
      ctx.lineTo(hw + 8, waistY);
      ctx.quadraticCurveTo(cx, waistY + (isFront ? 5 : -3.5), -hw - 8, waistY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.fillStyle = dark;
      for (const side of [-1, 1]) {
        if (isFront) {
          ctx.beginPath();
          ctx.roundRect(cx + side * 16 - 3.6, topY - 2, 7.2, waistY - topY + 5, 1.8);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 6.8;
          ctx.beginPath();
          ctx.moveTo(side * (sw - 4), topY - 2);
          ctx.lineTo(cx - side * 13, waistY);
          ctx.stroke();
          ctx.strokeStyle = dark;
          ctx.lineWidth = 4.2;
          ctx.stroke();
        }
      }
      break;
    }

    case 'evening_tux_vest': {
      fillBody();
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.moveTo(cx - 12, topY - 2);
        ctx.lineTo(cx + 12, topY - 2);
        ctx.lineTo(cx + 8, topY + 34);
        ctx.lineTo(cx - 8, topY + 34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2B2528';
        ctx.beginPath();
        ctx.ellipse(cx - 5, topY + 8, 5, 3, -0.15, 0, Math.PI * 2);
        ctx.ellipse(cx + 5, topY + 8, 5, 3, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = goldHex;
        for (const by of [topY + 18, topY + 26, topY + 34]) {
          ctx.beginPath();
          ctx.arc(cx, by, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L07 — All-Ages Aprons (+6 silhouettes, bodyCom local space)
 */
export function drawAllAgesApron(a: ExtendedApronArgs): boolean {
  const { ctx, style, m, colorHex, pattern, inkHex, inkW, isFront, finish, h } = a;
  const valid = new Set([
    'kids_paint_smock',
    'craft_pocket_pouch',
    'grandma_floral_pinafore',
    'cobbler_leather_half',
    'tea_host_ruffle',
    'vintage_soda_jerk',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(colorHex, finish, '#C85A38');
  const dark = h.shadeHex(base, -26);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const topY = m.chestLocalY - 6;
  const waistY = m.chestLocalY + 12;
  const botY = m.bottomLocalY + 2;
  const hw = h.halfWidthAtY(m, waistY) + 4;
  const cx = isFront ? 5.5 : -10.5;
  const arch = isFront ? 5.0 : -3.5;
  const lw = Math.max(1.2, inkW * 0.56);

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const drawCurvedWaist = () => {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-hw - 2, waistY - 2);
    ctx.quadraticCurveTo(cx, waistY - 2 + arch, hw + 2, waistY - 2);
    ctx.lineTo(hw + 2, waistY + 5);
    ctx.quadraticCurveTo(cx, waistY + 5 + arch, -hw - 2, waistY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  switch (style) {
    case 'kids_paint_smock':
    case 'grandma_floral_pinafore': {
      ctx.fillStyle = vGrad(ctx, base, isFront ? topY + 6 : waistY, botY, h);
      ctx.beginPath();
      if (isFront) {
        ctx.moveTo(-hw * 0.85, topY + 6);
        ctx.quadraticCurveTo(cx, topY + 10, hw * 0.85, topY + 6);
        ctx.lineTo(hw + 4, botY);
        ctx.quadraticCurveTo(cx, botY + 6, -hw - 4, botY);
      } else {
        ctx.moveTo(-hw - 4, waistY);
        ctx.quadraticCurveTo(cx, waistY + arch, hw + 4, waistY);
        ctx.lineTo(hw + 4, botY);
        ctx.quadraticCurveTo(cx, botY - 1, -hw - 4, botY);
      }
      ctx.closePath();
      ctx.fill();
      h.applyPattern(ctx, pattern, finish);
      ctx.stroke();
      if (isFront && style === 'kids_paint_smock') {
        for (const [dx, dy, col] of [[-12, 20, '#E6B84E'], [10, 28, '#D95D52'], [2, 14, '#5A8CA8']] as [number, number, string][]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx + dx, topY + dy, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isFront && style === 'grandma_floral_pinafore') {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.roundRect(cx - 12, waistY + 6, 24, 16, 4);
        ctx.fill();
        ctx.stroke();
      } else if (!isFront) {
        const edgeW = h.halfWidthAtY(m, topY - 4) + 5;
        for (const s of [-1, 1]) {
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = 7.4;
          ctx.beginPath();
          ctx.moveTo(cx - s * 14, waistY + 2);
          ctx.lineTo(s * edgeW, topY - 4);
          ctx.stroke();
          ctx.strokeStyle = base;
          ctx.lineWidth = 4.4;
          ctx.stroke();
        }
        ctx.fillStyle = base;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(cx - 8, waistY - 0.5, 8, 4.8, -0.25, 0, Math.PI * 2);
        ctx.ellipse(cx + 8, waistY - 0.5, 8, 4.8, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'craft_pocket_pouch':
    case 'cobbler_leather_half':
    case 'tea_host_ruffle':
    case 'vintage_soda_jerk': {
      drawCurvedWaist();
      if (isFront) {
        ctx.fillStyle = vGrad(ctx, base, waistY + 4, botY, h);
        ctx.beginPath();
        ctx.moveTo(-hw * 0.82, waistY + 4);
        ctx.quadraticCurveTo(cx, waistY + 10, hw * 0.82, waistY + 4);
        ctx.lineTo(hw * 0.88, botY - (style === 'craft_pocket_pouch' ? 8 : 0));
        ctx.quadraticCurveTo(cx, botY + 4, -hw * 0.88, botY - (style === 'craft_pocket_pouch' ? 8 : 0));
        ctx.closePath();
        ctx.fill();
        h.applyPattern(ctx, pattern, finish);
        ctx.stroke();
        if (style === 'tea_host_ruffle') {
          ctx.fillStyle = creamHex;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.arc(cx + i * 8, botY - 2, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (style === 'cobbler_leather_half' || style === 'craft_pocket_pouch') {
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.roundRect(cx - 16, waistY + 8, 32, 14, 3);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.ellipse(cx - 8, waistY - 0.5, 8, 4.8, -0.25, 0, Math.PI * 2);
        ctx.ellipse(cx + 8, waistY - 0.5, 8, 4.8, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L07 — All-Ages Bags & Packs (+8 silhouettes, bodyCom local space, flips straps cleanly in BACK_34)
 */
export function drawAllAgesScarfOrBag(a: ExtendedScarfBagArgs): boolean {
  const { ctx, style, m, colorHex, inkHex, inkW, isFront, finish, h } = a;
  const valid = new Set([
    'kids_animal_backpack',
    'school_randoseru',
    'vintage_briefcase',
    'grocery_string_bag',
    'fanny_pack_cross',
    'knitting_yarn_tote',
    'grandpa_pocket_chain',
    'baby_sling_wrap',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(colorHex, finish, '#8A5636');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 22);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const goldHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFB252';
  const topY = m.chestLocalY - 8;
  const botY = m.bottomLocalY - 6;
  const cx = isFront ? 5.5 : -10.5;
  const lw = Math.max(1.2, inkW * 0.56);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  switch (style) {
    case 'kids_animal_backpack':
    case 'school_randoseru': {
      if (!isFront) {
        const packCx = -8.5;
        ctx.fillStyle = vGrad(ctx, base, topY + 2, botY, h);
        ctx.beginPath();
        ctx.roundRect(packCx - 22, topY + 4, 44, 45, style === 'school_randoseru' ? 8 : 14);
        ctx.fill();
        ctx.stroke();
        if (style === 'kids_animal_backpack') {
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(packCx + side * 14, topY + 4, 8.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = light;
          ctx.beginPath();
          ctx.roundRect(packCx - 21, topY + 5, 42, 26, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = goldHex;
          ctx.beginPath();
          ctx.arc(packCx, topY + 32, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 6.5;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 20, topY);
          ctx.quadraticCurveTo(cx + side * 26, topY + 22, cx + side * 24, botY - 4);
          ctx.stroke();
        }
      }
      break;
    }

    case 'fanny_pack_cross':
    case 'baby_sling_wrap': {
      ctx.save();
      h.traceCapsule(ctx, m);
      ctx.clip();
      const x0 = isFront ? -28 : 28;
      const x1 = isFront ? 28 : -28;
      ctx.strokeStyle = style === 'baby_sling_wrap' ? base : dark;
      ctx.lineWidth = style === 'baby_sling_wrap' ? 14 : 6.0;
      ctx.beginPath();
      ctx.moveTo(x0, topY + 2);
      ctx.quadraticCurveTo(cx, topY + (isFront ? 24 : 14), x1, botY - 4);
      ctx.stroke();
      ctx.restore();
      if (style === 'fanny_pack_cross' && isFront) {
        ctx.fillStyle = base;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.roundRect(cx - 12, topY + 12, 24, 13, 6.5);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'vintage_briefcase':
    case 'grocery_string_bag':
    case 'knitting_yarn_tote': {
      const sideX = isFront ? 30 : -32;
      const bagY = botY - 14;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(isFront ? -22 : 18, topY + 2);
      ctx.lineTo(sideX, bagY - 4);
      ctx.stroke();
      ctx.fillStyle = base;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect(sideX - 14, bagY - 6, 28, 22, style === 'vintage_briefcase' ? 3 : 8);
      ctx.fill();
      ctx.stroke();
      if (style === 'knitting_yarn_tote') {
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.arc(sideX, bagY - 8, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (style === 'grocery_string_bag') {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sideX - 8, bagY - 4);
        ctx.lineTo(sideX - 2, bagY + 14);
        ctx.moveTo(sideX + 8, bagY - 4);
        ctx.lineTo(sideX + 2, bagY + 14);
        ctx.stroke();
      }
      break;
    }

    case 'grandpa_pocket_chain': {
      if (isFront) {
        ctx.strokeStyle = goldHex;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 2, topY + 30);
        ctx.quadraticCurveTo(cx + 12, topY + 42, cx + 24, topY + 30);
        ctx.stroke();
        ctx.fillStyle = goldHex;
        ctx.beginPath();
        ctx.arc(cx + 24, topY + 30, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L08 — All-Ages Eyewear (+8 silhouettes, face local space)
 */
export function drawAllAgesEyewear(
  ctx: CanvasRenderingContext2D,
  style: EyewearStyleId,
  leftEyeX: number,
  rightEyeX: number,
  eyeHex: string,
  finish: MannequinFinishId,
  h: ExtendedPatternHelpers
): boolean {
  const valid = new Set([
    'kids_round_elastic',
    'thick_hipster_frames',
    'retro_90s_ovals',
    'grandma_chain_specs',
    'bifocal_wire',
    'sports_wrap_shades',
    'safety_craft_goggles',
    'heart_tint_pastel',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(eyeHex, finish, '#4A3A34');
  const cx = (leftEyeX + rightEyeX) * 0.5;
  const eHalf = (rightEyeX - leftEyeX) * 0.5;
  const eyeY = -0.5;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = base;
  ctx.lineWidth = style === 'thick_hipster_frames' ? 3.8 : style === 'bifocal_wire' ? 1.8 : 2.5;

  switch (style) {
    case 'kids_round_elastic': {
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - 9, eyeY);
      ctx.lineTo(leftEyeX - 20, eyeY + 1);
      ctx.moveTo(rightEyeX + 9, eyeY);
      ctx.lineTo(rightEyeX + 20, eyeY + 1);
      ctx.stroke();
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = 'rgba(220, 240, 248, 0.25)';
        ctx.beginPath();
        ctx.arc(ex, eyeY, 9.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'thick_hipster_frames': {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = 'rgba(235, 245, 250, 0.22)';
        ctx.beginPath();
        ctx.roundRect(ex - 10.2, eyeY - 8.2, 20.4, 16.4, 4.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(leftEyeX + 9.8, eyeY - 2);
      ctx.lineTo(rightEyeX - 9.8, eyeY - 2);
      ctx.stroke();
      break;
    }

    case 'retro_90s_ovals': {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = 'rgba(54, 42, 60, 0.72)';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 0.5, 10.0, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 4.5, eyeY);
      ctx.lineTo(cx + 4.5, eyeY);
      ctx.stroke();
      break;
    }

    case 'grandma_chain_specs': {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = 'rgba(240, 245, 250, 0.22)';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 1.5, 9.6, 7.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#D9B25A';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([2.0, 2.2]);
      ctx.beginPath();
      ctx.moveTo(leftEyeX - 9, eyeY + 3);
      ctx.quadraticCurveTo(leftEyeX - 13, eyeY + 18, leftEyeX - 7, eyeY + 26);
      ctx.moveTo(rightEyeX + 9, eyeY + 3);
      ctx.quadraticCurveTo(rightEyeX + 13, eyeY + 18, rightEyeX + 7, eyeY + 26);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'bifocal_wire': {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = 'rgba(235, 244, 248, 0.2)';
        ctx.beginPath();
        ctx.roundRect(ex - 9.8, eyeY - 7.0, 19.6, 14.8, 5.5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 6.5, 6.4, Math.PI + 0.35, -0.35);
        ctx.stroke();
        ctx.strokeStyle = base;
        ctx.lineWidth = 1.8;
      }
      break;
    }

    case 'sports_wrap_shades': {
      ctx.fillStyle = 'rgba(34, 52, 68, 0.85)';
      ctx.strokeStyle = base;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - 11.5, eyeY - 5.5);
      ctx.quadraticCurveTo(cx, eyeY - 9.2, rightEyeX + 11.5, eyeY - 5.5);
      ctx.lineTo(rightEyeX + 9.0, eyeY + 6.5);
      ctx.quadraticCurveTo(cx, eyeY + 2.0, leftEyeX - 9.0, eyeY + 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'safety_craft_goggles': {
      ctx.fillStyle = 'rgba(182, 226, 218, 0.38)';
      ctx.strokeStyle = base;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.roundRect(cx - eHalf - 11.5, eyeY - 9.2, (eHalf + 11.5) * 2, 18.4, 7.5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'heart_tint_pastel': {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.fillStyle = h.shadeHex(base, 12);
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.arc(ex - 4.0, eyeY - 2.2, 4.8, 0, Math.PI * 2);
        ctx.arc(ex + 4.0, eyeY - 2.2, 4.8, 0, Math.PI * 2);
        ctx.moveTo(ex - 8.2, eyeY - 0.6);
        ctx.lineTo(ex, eyeY + 8.6);
        ctx.lineTo(ex + 8.2, eyeY - 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L02 — All-Ages Footwear (+10 silhouettes, wraps snugly around stub feet)
 */
export function drawAllAgesFootwear(a: FootwearDrawArgs): boolean {
  const { ctx, style, colorHex, pattern, feetHex, inkHex, inkW, isFront, isFar, finish, h } = a;
  const valid = new Set([
    'baby_booties',
    'toddler_velcro_sneaks',
    'school_penny_shoes',
    'skater_slip_ons',
    'running_trainers',
    'hiking_boots',
    'chelsea_boots',
    'house_tartan_slippers',
    'velvet_dress_loafers',
    'orthopedic_comfort_shoes',
  ]);
  if (!valid.has(style)) return false;

  const base = resolveHex(isFar ? h.shadeHex(colorHex, -16) : colorHex, finish, '#5C3D2E');
  const dark = h.shadeHex(base, -28);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4EDE2';
  const toePull = isFront ? 10.4 : 9.8;
  const heelPull = isFront ? -8.6 : -9.2;
  const legTopY = -18.5;
  const soleY = 4.5;
  const footCenter = (heelPull + toePull) * 0.5;
  const sToe = toePull + (isFront ? 1.8 : 1.2);
  const sHeel = heelPull - 0.8;
  const bareFill = isFar ? h.shadeHex(feetHex, -16) : feetHex;
  const lw = Math.max(1.2, inkW * 0.58);

  const traceUpperLeg = () => {
    ctx.beginPath();
    ctx.moveTo(heelPull + 0.6, legTopY + 3.2);
    ctx.bezierCurveTo(heelPull + 0.8, legTopY - 2.0, toePull - 1.8, legTopY - 2.0, toePull - 1.2, legTopY + 3.2);
    ctx.lineTo(toePull + 0.2, 2.0);
    ctx.lineTo(heelPull + 0.2, 2.0);
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const isBoot = style === 'hiking_boots' || style === 'chelsea_boots';
  if (!isBoot) {
    ctx.fillStyle = bareFill;
    traceUpperLeg();
    ctx.fill();
    a.renderLegwear?.();
    traceUpperLeg();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  const shoeTop = isBoot ? -14.5 : -6.8;
  ctx.fillStyle = vGrad(ctx, base, shoeTop, soleY, h);
  ctx.beginPath();
  ctx.moveTo(sHeel, shoeTop);
  ctx.lineTo(sToe - 3.6, shoeTop + (isBoot ? 0 : 1.4));
  ctx.quadraticCurveTo(sToe + 1.8, shoeTop + 4.5, sToe, 2.0);
  ctx.quadraticCurveTo(sToe - 2.2, soleY + 0.4, footCenter, soleY + 0.2);
  ctx.quadraticCurveTo(sHeel + 2.0, soleY + 0.2, sHeel, 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  h.applyPattern(ctx, pattern, finish);
  ctx.fillStyle =
    style === 'toddler_velcro_sneaks' || style === 'skater_slip_ons' || style === 'running_trainers'
      ? creamHex
      : dark;
  ctx.fillRect(sHeel - 2, 1.4, sToe - sHeel + 6, 4.5);
  if (style === 'skater_slip_ons') {
    ctx.fillStyle = creamHex;
    for (let x = sHeel; x < sToe; x += 4.2) {
      ctx.fillRect(x, -4.5, 2.1, 2.1);
      ctx.fillRect(x + 2.1, -2.4, 2.1, 2.1);
    }
  }
  ctx.restore();
  ctx.stroke();

  if (style === 'baby_booties') {
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.roundRect(sHeel - 0.5, shoeTop - 2.5, sToe - sHeel - 1.5, 4.2, 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'toddler_velcro_sneaks' || style === 'orthopedic_comfort_shoes') {
    ctx.fillStyle = creamHex;
    ctx.beginPath();
    ctx.roundRect(footCenter - 2, -4.5, 8.5, 3.0, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'chelsea_boots') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.roundRect(footCenter - 2.8, -11.5, 5.6, 8.5, 2.5);
    ctx.fill();
  } else if (style === 'house_tartan_slippers') {
    ctx.strokeStyle = creamHex;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sHeel + 2, -2.0);
    ctx.lineTo(sToe - 2, -2.0);
    ctx.stroke();
  }

  ctx.restore();
  return true;
}

/**
 * L12 / L04 — All-Ages Held Props (+12 silhouettes)
 */
export function drawAllAgesProp(
  ctx: CanvasRenderingContext2D,
  style: PropStyleId,
  inkHex: string,
  inkW: number,
  finish: MannequinFinishId
): boolean {
  const valid = new Set([
    'baby_rattle',
    'teddy_plush',
    'wooden_spoon',
    'walking_cane',
    'knitting_needles',
    'rolled_newspaper',
    'smartphone',
    'vintage_radio',
    'bouquet_roses',
    'juice_box',
    'clipboard_order',
    'balloon_string',
  ]);
  if (!valid.has(style)) return false;

  const isGrey = finish === 'GREYSCALE_STUDY';
  const c = (hex: string, grey: string) => (isGrey ? grey : hex);
  const lw = Math.max(1.2, inkW * 0.56);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  switch (style) {
    case 'baby_rattle': {
      ctx.fillStyle = c('#F2DFAA', '#D6DADC');
      ctx.beginPath();
      ctx.roundRect(-2.4, -4, 4.8, 16, 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#E8A2B0', '#A8B0B8');
      ctx.beginPath();
      ctx.arc(0, -10, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#F6E8DC', '#EEF0F2');
      ctx.beginPath();
      ctx.arc(-2.4, -12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'teddy_plush': {
      const fur = c('#B9895B', '#A0A4A8');
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(0, 4, 9.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, -15, 3.8, 0, Math.PI * 2);
      ctx.arc(6, -15, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -9, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = inkHex;
      ctx.beginPath();
      ctx.arc(-3, -10, 1.1, 0, Math.PI * 2);
      ctx.arc(3, -10, 1.1, 0, Math.PI * 2);
      ctx.arc(0, -7, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wooden_spoon': {
      ctx.fillStyle = c('#B98856', '#989C9F');
      ctx.beginPath();
      ctx.roundRect(-2.2, -10, 4.4, 28, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -16, 6.2, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'walking_cane': {
      ctx.strokeStyle = c('#6A442C', '#5C6064');
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 38);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-5.5, -6, 5.5, 0, Math.PI, true);
      ctx.stroke();
      break;
    }

    case 'knitting_needles': {
      ctx.fillStyle = c('#C86C7A', '#A8ACB0');
      ctx.beginPath();
      ctx.arc(0, -2, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = c('#DFB252', '#CFD4D8');
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(13, 12);
      ctx.moveTo(14, -14);
      ctx.lineTo(-13, 12);
      ctx.stroke();
      break;
    }

    case 'rolled_newspaper': {
      ctx.fillStyle = c('#ECE4D4', '#E2E5E8');
      ctx.beginPath();
      ctx.roundRect(-14, -5.5, 28, 11, 5.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#C85A38', '#7C8084');
      ctx.fillRect(-2.5, -6, 5, 12);
      break;
    }

    case 'smartphone': {
      ctx.fillStyle = c('#343A42', '#44484D');
      ctx.beginPath();
      ctx.roundRect(-7, -14, 14, 24, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#9AD2CC', '#C8CFD4');
      ctx.fillRect(-5.2, -11.5, 10.4, 18.5);
      break;
    }

    case 'vintage_radio': {
      ctx.fillStyle = c('#7E9B8F', '#8D9398');
      ctx.beginPath();
      ctx.roundRect(-13, -10, 26, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(6, -24);
      ctx.stroke();
      ctx.fillStyle = c('#3C4448', '#52565A');
      ctx.beginPath();
      ctx.arc(-5, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c('#DFB252', '#CFD4D8');
      ctx.beginPath();
      ctx.arc(6.5, -2, 3.0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bouquet_roses': {
      ctx.fillStyle = c('#EFE5D2', '#E2E4E6');
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(10, -4);
      ctx.lineTo(2, 16);
      ctx.lineTo(-2, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const [rx, ry, col] of [[-5, -10, '#C84852'], [5, -10, '#D9646E'], [0, -16, '#B83A44']] as [number, number, string][]) {
        ctx.fillStyle = c(col, '#7A7E82');
        ctx.beginPath();
        ctx.arc(rx, ry, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'juice_box': {
      ctx.fillStyle = c('#E69B4E', '#B4B8BC');
      ctx.beginPath();
      ctx.roundRect(-8, -10, 16, 20, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = c('#F4EDE2', '#EEF0F2');
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(5, -20);
      ctx.stroke();
      break;
    }

    case 'clipboard_order': {
      ctx.fillStyle = c('#9C6F47', '#8E9296');
      ctx.beginPath();
      ctx.roundRect(-10, -14, 20, 26, 2.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#F8F2E8', '#ECEFF2');
      ctx.fillRect(-7.5, -10, 15, 19);
      ctx.fillStyle = c('#DFB252', '#CFD4D8');
      ctx.fillRect(-4.5, -16, 9, 4.5);
      break;
    }

    case 'balloon_string': {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(6, -12, 0, -30);
      ctx.stroke();
      ctx.fillStyle = c('#D95D68', '#989CA0');
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, -44, 12.5, 15.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-4.5, -50, 2.8, 5.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
  return true;
}
