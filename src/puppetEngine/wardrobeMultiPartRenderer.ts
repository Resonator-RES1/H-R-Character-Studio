/**
 * Hearth & Roast — Multi-Component Wardrobe Layer Renderer
 *
 * Pure, deterministic Canvas2D renderer for the 7 composable multi-part slots:
 *   - facialHair  (L08, 12 styles)
 *   - faceDetail  (L08, 12 styles)
 *   - outerwear   (L06, 12 styles, layered over torso garment)
 *   - neckwear    (L07, 14 styles, curved 3/4 collar ring)
 *   - waistBelt   (L07, 12 styles, curved 3/4 waistband + rear bows)
 *   - legwear     (L02, 10 styles, under shoes)
 *   - wristwear   (L04/L11, 10 styles, rendered in arm local space)
 *
 * Zero Math.random(). All torso-hugging layers clip strictly inside the seamless
 * Style 4 teardrop capsule contour and honor SE/SW (+X) vs NE/NW (-X) 3/4 bias.
 */

import type { CapsuleGeometryMetrics } from './capsuleEngine';
import type {
  FaceDetailStyleId,
  FacialHairStyleId,
  LegwearStyleId,
  MannequinFinishId,
  NeckwearStyleId,
  OuterwearStyleId,
  VectorPatternId,
  WaistBeltStyleId,
  WristwearStyleId,
} from './types';
import type { ExtendedPatternHelpers } from './wardrobeExtendedRenderer';

export interface FacialHairDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: FacialHairStyleId;
  colorHex: string;
  inkHex: string;
  inkW: number;
  leftEyeX: number;
  rightEyeX: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface FaceDetailDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: FaceDetailStyleId;
  colorHex: string;
  inkHex: string;
  inkW: number;
  leftEyeX: number;
  rightEyeX: number;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface OuterwearDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: OuterwearStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  pattern: VectorPatternId;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface NeckwearDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: NeckwearStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface WaistBeltDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: WaistBeltStyleId;
  m: CapsuleGeometryMetrics;
  colorHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface LegwearDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: LegwearStyleId;
  colorHex: string;
  inkHex: string;
  inkW: number;
  isFront: boolean;
  isFar: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

export interface WristwearDrawArgs {
  ctx: CanvasRenderingContext2D;
  style: WristwearStyleId;
  colorHex: string;
  inkHex: string;
  inkW: number;
  armLength: number;
  armCurve: number;
  armThickness: number;
  isFar: boolean;
  finish: MannequinFinishId;
  h: ExtendedPatternHelpers;
}

function resolveColor(hex: string, finish: MannequinFinishId, fallback = '#6A4730'): string {
  const safe = hex || fallback;
  if (finish !== 'GREYSCALE_STUDY') return safe;
  const clean = safe.replace('#', '');
  if (clean.length !== 6) return '#8B8F96';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
  const v = lum.toString(16).padStart(2, '0');
  return `#${v}${v}${v}`;
}

function drawShadedFill(
  ctx: CanvasRenderingContext2D,
  hex: string,
  topY: number,
  botY: number,
  h: ExtendedPatternHelpers
): CanvasGradient {
  const grad = ctx.createLinearGradient(0, topY, 0, botY);
  grad.addColorStop(0, h.shadeHex(hex, 18));
  grad.addColorStop(0.55, hex);
  grad.addColorStop(1, h.shadeHex(hex, -18));
  return grad;
}

/**
 * L08 — Facial Hair (12 styles, front face local space where eyes sit at y≈0 and mouth at y≈6.5).
 */
export function drawFacialHair(a: FacialHairDrawArgs): boolean {
  const { ctx, style, colorHex, inkHex, inkW, leftEyeX, rightEyeX, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(colorHex, finish, '#5A3B2A');
  const dark = h.shadeHex(base, -24);
  const light = h.shadeHex(base, 22);
  const cx = (leftEyeX + rightEyeX) * 0.5 + 0.8;
  const eHalf = (rightEyeX - leftEyeX) * 0.5;
  const faceY = 0;
  const my = 6.2;
  const lw = Math.max(1.1, inkW * 0.52);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const fillHairShape = (drawPath: () => void, topY: number, botY: number) => {
    ctx.fillStyle = drawShadedFill(ctx, base, topY, botY, h);
    drawPath();
    ctx.fill();
    ctx.stroke();
  };

  switch (style) {
    case 'mustache_classic': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx, my - 3.6);
          ctx.bezierCurveTo(cx - 5.5, my - 6.8, cx - 13.5, my - 2.4, cx - 13.8, my + 2.2);
          ctx.quadraticCurveTo(cx - 7.0, my + 1.2, cx, my - 0.6);
          ctx.quadraticCurveTo(cx + 7.0, my + 1.2, cx + 13.8, my + 2.2);
          ctx.bezierCurveTo(cx + 13.5, my - 2.4, cx + 5.5, my - 6.8, cx, my - 3.6);
          ctx.closePath();
        },
        my - 7,
        my + 3
      );
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, my - 2.9);
      ctx.quadraticCurveTo(cx - 3.2, my - 4.0, cx - 1.4, my - 2.8);
      ctx.moveTo(cx + 1.4, my - 2.8);
      ctx.quadraticCurveTo(cx + 3.2, my - 4.0, cx + 6.5, my - 2.9);
      ctx.stroke();
      break;
    }

    case 'mustache_handlebar': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx, my - 3.2);
          ctx.bezierCurveTo(cx - 5.0, my - 6.4, cx - 11.2, my - 1.0, cx - 15.0, my - 2.0);
          ctx.bezierCurveTo(cx - 19.6, my - 3.0, cx - 20.6, my - 8.2, cx - 16.8, my - 8.6);
          ctx.bezierCurveTo(cx - 15.2, my - 8.8, cx - 15.0, my - 6.2, cx - 16.4, my - 5.8);
          ctx.bezierCurveTo(cx - 14.2, my - 4.6, cx - 11.4, my + 1.6, cx - 4.8, my + 1.0);
          ctx.quadraticCurveTo(cx - 1.6, my + 0.6, cx, my - 0.6);
          ctx.quadraticCurveTo(cx + 1.6, my + 0.6, cx + 4.8, my + 1.0);
          ctx.bezierCurveTo(cx + 11.4, my + 1.6, cx + 14.2, my - 4.6, cx + 16.4, my - 5.8);
          ctx.bezierCurveTo(cx + 15.0, my - 6.2, cx + 15.2, my - 8.8, cx + 16.8, my - 8.6);
          ctx.bezierCurveTo(cx + 20.6, my - 8.2, cx + 19.6, my - 3.0, cx + 15.0, my - 2.0);
          ctx.bezierCurveTo(cx + 11.2, my - 1.0, cx + 5.0, my - 6.4, cx, my - 3.2);
          ctx.closePath();
        },
        my - 9,
        my + 2
      );
      break;
    }

    case 'mustache_walrus': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx, my - 4.0);
          ctx.bezierCurveTo(cx - 7.5, my - 7.2, cx - 16.2, my - 2.2, cx - 16.0, my + 6.8);
          ctx.quadraticCurveTo(cx - 10.2, my + 9.0, cx - 4.2, my + 5.8);
          ctx.quadraticCurveTo(cx, my + 4.6, cx + 4.2, my + 5.8);
          ctx.quadraticCurveTo(cx + 10.2, my + 9.0, cx + 16.0, my + 6.8);
          ctx.bezierCurveTo(cx + 16.2, my - 2.2, cx + 7.5, my - 7.2, cx, my - 4.0);
          ctx.closePath();
        },
        my - 7,
        my + 9
      );
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.05;
      for (const sx of [-10, -5.8, -2.2, 2.2, 5.8, 10]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * 0.75, my - 1.6);
        ctx.quadraticCurveTo(cx + sx * 0.95, my + 2.0, cx + sx * 1.02, my + 5.6);
        ctx.stroke();
      }
      break;
    }

    case 'stubble_soft': {
      ctx.fillStyle = base;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.ellipse(cx, my + 7.0, eHalf * 1.15, 7.6, 0, 0, Math.PI);
      ctx.fill();
      ctx.globalAlpha = 0.68;
      const dots: [number, number][] = [
        [-11, 3], [-7, 5], [-3, 6], [1, 6.5], [5, 5], [9, 4], [12, 2.5],
        [-9, 8.5], [-5, 10.2], [-1, 11], [3, 10.2], [7, 8.8],
        [-4, -2.0], [4, -2.0], [-7.5, -1.0], [7.5, -1.0],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(cx + dx, my + dy, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'goatee_neat': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - 7.8, my + 2.2);
          ctx.quadraticCurveTo(cx, my + 4.2, cx + 7.8, my + 2.2);
          ctx.quadraticCurveTo(cx + 8.6, my + 11.4, cx, my + 13.6);
          ctx.quadraticCurveTo(cx - 8.6, my + 11.4, cx - 7.8, my + 2.2);
          ctx.closePath();
        },
        my + 2,
        my + 14
      );
      break;
    }

    case 'soul_patch': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - 3.4, my + 4.0);
          ctx.quadraticCurveTo(cx, my + 2.8, cx + 3.4, my + 4.0);
          ctx.quadraticCurveTo(cx + 2.2, my + 9.2, cx, my + 10.8);
          ctx.quadraticCurveTo(cx - 2.2, my + 9.2, cx - 3.4, my + 4.0);
          ctx.closePath();
        },
        my + 3,
        my + 11
      );
      break;
    }

    case 'beard_short': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - eHalf - 6.0, faceY + 4);
          ctx.bezierCurveTo(cx - eHalf - 9.0, my + 12.5, cx - 9.5, my + 17.5, cx, my + 18.2);
          ctx.bezierCurveTo(cx + 9.5, my + 17.5, cx + eHalf + 9.0, my + 12.5, cx + eHalf + 6.0, faceY + 4);
          ctx.quadraticCurveTo(cx + eHalf + 1.5, my + 7.8, cx + 8.5, my + 5.2);
          ctx.quadraticCurveTo(cx, my + 6.8, cx - 8.5, my + 5.2);
          ctx.quadraticCurveTo(cx - eHalf - 1.5, my + 7.8, cx - eHalf - 6.0, faceY + 4);
          ctx.closePath();
        },
        faceY + 3,
        my + 18
      );
      break;
    }

    case 'beard_full_cozy': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - eHalf - 7.0, faceY + 2);
          ctx.bezierCurveTo(cx - eHalf - 12.5, my + 11, cx - 14.5, my + 24, cx, my + 26.5);
          ctx.bezierCurveTo(cx + 14.5, my + 24, cx + eHalf + 12.5, my + 11, cx + eHalf + 7.0, faceY + 2);
          ctx.quadraticCurveTo(cx + eHalf + 1, my + 4.5, cx + 9.5, my + 1.5);
          ctx.quadraticCurveTo(cx, my + 4.0, cx - 9.5, my + 1.5);
          ctx.quadraticCurveTo(cx - eHalf - 1, my + 4.5, cx - eHalf - 7.0, faceY + 2);
          ctx.closePath();
        },
        faceY + 2,
        my + 27
      );
      ctx.beginPath();
      ctx.moveTo(cx, my - 3.4);
      ctx.bezierCurveTo(cx - 6.5, my - 6.4, cx - 13.8, my - 1.2, cx - 12.8, my + 2.4);
      ctx.quadraticCurveTo(cx - 5.5, my + 1.4, cx, my - 0.6);
      ctx.quadraticCurveTo(cx + 5.5, my + 1.4, cx + 12.8, my + 2.4);
      ctx.bezierCurveTo(cx + 13.8, my - 1.2, cx + 6.5, my - 6.4, cx, my - 3.4);
      ctx.fillStyle = light;
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'beard_elder_long': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - eHalf - 7.6, faceY + 1.5);
          ctx.bezierCurveTo(cx - eHalf - 13.5, my + 16, cx - 15, my + 34, cx - 5.5, my + 40.5);
          ctx.quadraticCurveTo(cx, my + 44.5, cx + 5.5, my + 40.5);
          ctx.bezierCurveTo(cx + 15, my + 34, cx + eHalf + 13.5, my + 16, cx + eHalf + 7.6, faceY + 1.5);
          ctx.quadraticCurveTo(cx + eHalf + 1, my + 3.8, cx + 9.5, my + 1.0);
          ctx.quadraticCurveTo(cx, my + 3.6, cx - 9.5, my + 1.0);
          ctx.quadraticCurveTo(cx - eHalf - 1, my + 3.8, cx - eHalf - 7.6, faceY + 1.5);
          ctx.closePath();
        },
        faceY + 1,
        my + 45
      );
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.52;
      for (const sx of [-10, -5, 0, 5, 10]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * 1.02, my + 9);
        ctx.quadraticCurveTo(cx + sx * 0.82, my + 23, cx + sx * 0.4, my + 37);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(cx, my - 3.8);
      ctx.bezierCurveTo(cx - 7.5, my - 7.2, cx - 15.5, my - 1.8, cx - 14.8, my + 4.0);
      ctx.quadraticCurveTo(cx - 7.0, my + 3.0, cx, my - 0.5);
      ctx.quadraticCurveTo(cx + 7.0, my + 3.0, cx + 14.8, my + 4.0);
      ctx.bezierCurveTo(cx + 15.5, my - 1.8, cx + 7.5, my - 7.2, cx, my - 3.8);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'mutton_chops': {
      for (const side of [-1, 1]) {
        fillHairShape(
          () => {
            ctx.beginPath();
            ctx.moveTo(cx + side * (eHalf + 4.0), faceY - 2);
            ctx.bezierCurveTo(
              cx + side * (eHalf + 11.0),
              faceY + 5,
              cx + side * (eHalf + 12.8),
              my + 8,
              cx + side * 11.5,
              my + 12.0
            );
            ctx.quadraticCurveTo(cx + side * 6.0, my + 7.8, cx + side * 9.8, my + 1.4);
            ctx.quadraticCurveTo(cx + side * (eHalf + 1.2), faceY + 6, cx + side * (eHalf + 4.0), faceY - 2);
            ctx.closePath();
          },
          faceY - 2,
          my + 12
        );
      }
      break;
    }

    case 'sideburns_retro': {
      for (const side of [-1, 1]) {
        fillHairShape(
          () => {
            ctx.beginPath();
            ctx.moveTo(cx + side * (eHalf + 4.8), faceY - 4.5);
            ctx.lineTo(cx + side * (eHalf + 8.6), faceY - 4.5);
            ctx.quadraticCurveTo(cx + side * (eHalf + 9.8), my + 3.5, cx + side * (eHalf + 5.0), my + 5.0);
            ctx.quadraticCurveTo(cx + side * (eHalf + 3.0), my + 1.0, cx + side * (eHalf + 4.8), faceY - 4.5);
            ctx.closePath();
          },
          faceY - 5,
          my + 5
        );
      }
      break;
    }

    case 'vandyke_beard': {
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx - 4.8, my + 4.4);
          ctx.quadraticCurveTo(cx, my + 6.0, cx + 4.8, my + 4.4);
          ctx.quadraticCurveTo(cx + 5.8, my + 13.5, cx, my + 17.5);
          ctx.quadraticCurveTo(cx - 5.8, my + 13.5, cx - 4.8, my + 4.4);
          ctx.closePath();
        },
        my + 4,
        my + 18
      );
      fillHairShape(
        () => {
          ctx.beginPath();
          ctx.moveTo(cx, my - 3.4);
          ctx.bezierCurveTo(cx - 5.5, my - 6.6, cx - 13.4, my - 2.0, cx - 14.2, my + 0.8);
          ctx.quadraticCurveTo(cx - 7.0, my + 1.2, cx, my - 0.8);
          ctx.quadraticCurveTo(cx + 7.0, my + 1.2, cx + 14.2, my + 0.8);
          ctx.bezierCurveTo(cx + 13.4, my - 2.0, cx + 5.5, my - 6.6, cx, my - 3.4);
          ctx.closePath();
        },
        my - 7,
        my + 2
      );
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L08 — Face Details (12 subtle expressive accents, front face local space).
 */
export function drawFaceDetail(a: FaceDetailDrawArgs): boolean {
  const { ctx, style, colorHex, inkHex, inkW, leftEyeX, rightEyeX, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(colorHex, finish, '#B67A5A');
  const cx = (leftEyeX + rightEyeX) * 0.5 + 0.6;
  const eHalf = (rightEyeX - leftEyeX) * 0.5;
  const faceY = 0;
  const mouthY = 6.2;
  const cheekY = 6.8;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (style) {
    case 'freckles_bridge': {
      ctx.fillStyle = base;
      ctx.globalAlpha = 0.72;
      const pts: [number, number, number][] = [
        [-eHalf * 0.85, 5.2, 1.2],
        [-eHalf * 0.58, 6.8, 1.0],
        [-eHalf * 1.06, 7.2, 0.95],
        [-eHalf * 0.28, 4.5, 0.85],
        [0, 4.8, 0.8],
        [eHalf * 0.28, 4.5, 0.85],
        [eHalf * 0.58, 6.8, 1.0],
        [eHalf * 0.85, 5.2, 1.2],
        [eHalf * 1.06, 7.2, 0.95],
      ];
      for (const [dx, py, r] of pts) {
        ctx.beginPath();
        ctx.arc(cx + dx, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'dimples_sweet': {
      ctx.strokeStyle = h.shadeHex(base, -12);
      ctx.lineWidth = 1.45;
      ctx.globalAlpha = 0.78;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(
          cx + side * (eHalf + 1.8),
          mouthY - 0.3,
          3.2,
          side > 0 ? -0.75 : Math.PI - 0.75,
          side > 0 ? 0.75 : Math.PI + 0.75
        );
        ctx.stroke();
      }
      break;
    }

    case 'rosy_apples': {
      for (const side of [-1, 1]) {
        const px = cx + side * (eHalf + 3.2);
        const grad = ctx.createRadialGradient(px, cheekY, 0.8, px, cheekY, 7.8);
        grad.addColorStop(0, base);
        grad.addColorStop(1, 'rgba(227, 138, 128, 0)');
        ctx.globalAlpha = 0.56;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(px, cheekY, 7.8, 5.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'laugh_lines': {
      ctx.strokeStyle = base;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.65;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * (eHalf + 4.4), faceY - 1.2);
        ctx.lineTo(cx + side * (eHalf + 8.4), faceY - 3.0);
        ctx.moveTo(cx + side * (eHalf + 4.6), faceY + 1.2);
        ctx.lineTo(cx + side * (eHalf + 8.2), faceY + 2.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + side * (eHalf - 0.8), mouthY - 2.6);
        ctx.quadraticCurveTo(cx + side * (eHalf + 2.2), mouthY + 2.0, cx + side * (eHalf - 0.6), mouthY + 6.4);
        ctx.stroke();
      }
      break;
    }

    case 'beauty_mark': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(cx + eHalf * 0.85, mouthY - 0.6, 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(cx + eHalf * 0.85 - 0.45, mouthY - 1.05, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cheek_bandaid': {
      ctx.save();
      ctx.translate(cx + eHalf + 2.6, cheekY - 0.4);
      ctx.rotate(-0.22);
      ctx.fillStyle = base;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = Math.max(0.95, inkW * 0.42);
      ctx.beginPath();
      ctx.roundRect(-6.8, -3.0, 13.6, 6.0, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = h.shadeHex(base, 18);
      ctx.beginPath();
      ctx.roundRect(-2.6, -2.2, 5.2, 4.4, 0.9);
      ctx.fill();
      ctx.fillStyle = h.shadeHex(base, -26);
      for (const px of [-4.6, 4.6]) {
        ctx.beginPath();
        ctx.arc(px, -0.9, 0.5, 0, Math.PI * 2);
        ctx.arc(px, 0.9, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'nose_blush': {
      const grad = ctx.createRadialGradient(cx, 3.8, 0.8, cx, 3.8, 7.6);
      grad.addColorStop(0, base);
      grad.addColorStop(1, 'rgba(222, 133, 120, 0)');
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, 3.8, 7.8, 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = 'rgba(255,250,244,0.85)';
      ctx.beginPath();
      ctx.ellipse(cx - 1.8, 2.9, 1.6, 0.9, -0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bindi_dot': {
      ctx.fillStyle = base;
      ctx.strokeStyle = h.shadeHex(base, -26);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(cx, -8.8, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,245,220,0.65)';
      ctx.beginPath();
      ctx.arc(cx - 0.7, -9.5, 0.75, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'whisker_lines': {
      ctx.strokeStyle = base;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.72;
      for (const side of [-1, 1]) {
        const bx = cx + side * (eHalf - 0.8);
        ctx.beginPath();
        ctx.moveTo(bx, cheekY - 1.0);
        ctx.lineTo(bx + side * 7.8, cheekY - 3.0);
        ctx.moveTo(bx, cheekY + 1.2);
        ctx.lineTo(bx + side * 8.4, cheekY + 1.6);
        ctx.moveTo(bx, cheekY + 3.4);
        ctx.lineTo(bx + side * 7.2, cheekY + 5.8);
        ctx.stroke();
      }
      break;
    }

    case 'star_sticker': {
      const sx = cx - (eHalf + 2.8);
      const sy = cheekY - 0.6;
      ctx.fillStyle = base;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = Math.max(0.85, inkW * 0.34);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 4.4 : 2.0;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const px = sx + Math.cos(ang) * r;
        const py = sy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'flour_smudge': {
      ctx.fillStyle = base;
      ctx.globalAlpha = 0.68;
      ctx.beginPath();
      ctx.ellipse(cx + eHalf + 2.2, cheekY + 0.8, 5.8, 3.3, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx - 1.8, 4.0, 3.8, 2.0, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.arc(cx + eHalf - 3.2, cheekY - 2.0, 1.2, 0, Math.PI * 2);
      ctx.arc(cx + eHalf + 6.4, cheekY - 1.2, 0.95, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cocoa_freckles': {
      ctx.fillStyle = base;
      ctx.globalAlpha = 0.78;
      const pts: [number, number, number][] = [
        [-eHalf - 0.8, cheekY - 0.8, 1.35],
        [-eHalf + 2.4, cheekY + 2.0, 1.1],
        [-eHalf + 4.4, cheekY - 1.2, 0.95],
        [eHalf + 2.0, cheekY + 0.4, 1.3],
        [eHalf - 2.4, cheekY + 2.5, 1.05],
      ];
      for (const [dx, py, r] of pts) {
        ctx.beginPath();
        ctx.arc(cx + dx, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L06 — Outerwear Layer (12 styles, layered over torso garment, clipped to capsule).
 */
export function drawOuterwear(a: OuterwearDrawArgs): boolean {
  const { ctx, style, m, colorHex, pattern, inkHex, inkW, isFront, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(colorHex, finish, '#7D5B47');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 20);
  const trimHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F3EBDE';
  const brassHex = finish === 'GREYSCALE_STUDY' ? '#CFD5DC' : '#D9AB54';
  const cx = isFront ? 5.5 : -10.5;
  const backArch = isFront ? 4.5 : -3.5;

  const topY = m.chestLocalY - 9;
  const botY = m.bottomLocalY + 4;
  const shoulderW = h.halfWidthAtY(m, topY) + 4;
  const hemW = h.halfWidthAtY(m, botY - 8) + 4;
  const lw = Math.max(1.2, inkW * 0.56);

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const fillOuter = () => {
    ctx.fillStyle = drawShadedFill(ctx, base, topY, botY, h);
    ctx.fill();
    h.applyPattern(ctx, pattern, finish);
  };

  switch (style) {
    case 'open_cardigan': {
      if (isFront) {
        const gap = 11.5;
        const neckDrop = 4.2;
        for (const side of [-1, 1]) {
          const innerX = cx + side * gap;
          const outerX = side * (hemW + 8);
          const lapelTopX = cx + side * (gap + 3);
          ctx.beginPath();
          ctx.moveTo(lapelTopX, topY + neckDrop);
          ctx.quadraticCurveTo(innerX - side * 2, topY + 26, innerX, botY + 8);
          ctx.lineTo(outerX, botY + 8);
          ctx.lineTo(side * (shoulderW + 8), topY + 0.5);
          ctx.quadraticCurveTo(
            (side * (shoulderW + 8) + lapelTopX) * 0.5,
            topY + neckDrop * 0.55,
            lapelTopX,
            topY + neckDrop
          );
          ctx.closePath();
          fillOuter();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = lw;
          ctx.stroke();

          ctx.strokeStyle = light;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(lapelTopX, topY + neckDrop + 0.8);
          ctx.quadraticCurveTo(innerX - side * 1.4, topY + 26, innerX, botY + 4);
          ctx.stroke();
        }
        ctx.fillStyle = dark;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 0.9;
        for (const by of [topY + 20, topY + 32, topY + 44]) {
          ctx.beginPath();
          ctx.arc(cx + gap + 3.2, by, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, topY + 2);
        ctx.quadraticCurveTo(cx, topY - 6, shoulderW + 6, topY + 2);
        ctx.lineTo(hemW + 6, botY + 6);
        ctx.quadraticCurveTo(cx, botY + 6 + backArch, -hemW - 6, botY + 6);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-hemW - 2, botY - 5);
        ctx.quadraticCurveTo(cx, botY - 5 + backArch, hemW + 2, botY - 5);
        ctx.stroke();
      }
      break;
    }

    case 'denim_vest': {
      const vTop = topY + 1;
      const vBot = m.bottomLocalY - 12;
      if (isFront) {
        const gap = 9.0;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * (gap + 3), vTop);
          ctx.lineTo(cx + side * gap, vBot);
          ctx.lineTo(side * (hemW + 6), vBot);
          ctx.lineTo(side * (shoulderW + 6), vTop);
          ctx.closePath();
          fillOuter();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = lw;
          ctx.stroke();
          ctx.strokeStyle = brassHex;
          ctx.lineWidth = 1.05;
          ctx.setLineDash([2.8, 2.2]);
          ctx.beginPath();
          ctx.moveTo(cx + side * (gap + 5), vTop + 4);
          ctx.lineTo(cx + side * (gap + 2.5), vBot - 3);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = h.shadeHex(base, -12);
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.0;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.roundRect(cx + side * 20 - (side < 0 ? 11 : 0), vTop + 16, 11, 8, 1.5);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, vTop);
        ctx.quadraticCurveTo(cx, vTop - 4, shoulderW + 6, vTop);
        ctx.lineTo(hemW + 6, vBot);
        ctx.quadraticCurveTo(cx, vBot + backArch, -hemW - 6, vBot);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.strokeStyle = brassHex;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-shoulderW, vTop + 14);
        ctx.quadraticCurveTo(cx, vTop + 14 + backArch, shoulderW, vTop + 14);
        ctx.stroke();
      }
      break;
    }

    case 'puffer_gilet':
    case 'quilted_gilet': {
      const vBot = m.bottomLocalY - 8;
      ctx.beginPath();
      ctx.moveTo(-shoulderW - 6, topY - 2);
      ctx.quadraticCurveTo(cx, topY - 7, shoulderW + 6, topY - 2);
      ctx.lineTo(hemW + 6, vBot);
      ctx.quadraticCurveTo(cx, vBot + backArch, -hemW - 6, vBot);
      ctx.closePath();
      fillOuter();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.stroke();

      if (style === 'puffer_gilet') {
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        for (let y = topY + 11; y < vBot - 4; y += 11) {
          ctx.beginPath();
          ctx.moveTo(-hemW - 4, y);
          ctx.quadraticCurveTo(cx, y + (isFront ? 3.5 : -3.0), hemW + 4, y);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = dark;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.0;
        for (let x = -hemW - 14; x < hemW + 24; x += 14) {
          ctx.beginPath();
          ctx.moveTo(x, topY - 4);
          ctx.lineTo(x + 28, vBot + 4);
          ctx.moveTo(x + 28, topY - 4);
          ctx.lineTo(x, vBot + 4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (isFront) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx, topY - 2);
        ctx.lineTo(cx, vBot + 2);
        ctx.stroke();
        ctx.strokeStyle = brassHex;
        ctx.lineWidth = 1.0;
        ctx.setLineDash([2.2, 2.2]);
        ctx.beginPath();
        ctx.moveTo(cx, topY - 2);
        ctx.lineTo(cx, vBot + 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      break;
    }

    case 'knit_shawl': {
      ctx.beginPath();
      ctx.moveTo(-shoulderW - 8, topY - 4);
      ctx.quadraticCurveTo(cx, topY - 8, shoulderW + 8, topY - 4);
      ctx.lineTo(hemW + 6, topY + 32);
      if (isFront) {
        ctx.quadraticCurveTo(cx + 12, topY + 40, cx, topY + 46);
        ctx.quadraticCurveTo(cx - 12, topY + 40, -hemW - 6, topY + 32);
      } else {
        ctx.quadraticCurveTo(cx, topY + 44, -hemW - 6, topY + 32);
      }
      ctx.closePath();
      fillOuter();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 2.0;
      for (let i = -5; i <= 5; i++) {
        const fx = cx + i * 7.2;
        const fy = topY + (isFront ? 41 : 39) - Math.abs(i) * 1.8;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 2);
        ctx.lineTo(fx, fy + 4);
        ctx.stroke();
      }
      break;
    }

    case 'tweed_vest': {
      const vBot = m.bottomLocalY - 10;
      if (isFront) {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, topY);
        ctx.lineTo(cx - 10, topY);
        ctx.lineTo(cx, topY + 21);
        ctx.lineTo(cx + 10, topY);
        ctx.lineTo(shoulderW + 6, topY);
        ctx.lineTo(hemW + 6, vBot);
        ctx.lineTo(cx + 5, vBot);
        ctx.lineTo(cx, vBot - 6);
        ctx.lineTo(cx - 5, vBot);
        ctx.lineTo(-hemW - 6, vBot);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.fillStyle = brassHex;
        for (const by of [topY + 25, topY + 34, topY + 43]) {
          ctx.beginPath();
          ctx.arc(cx, by, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, topY);
        ctx.quadraticCurveTo(cx, topY - 4, shoulderW + 6, topY);
        ctx.lineTo(hemW + 6, vBot);
        ctx.quadraticCurveTo(cx, vBot + backArch, -hemW - 6, vBot);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.roundRect(cx - 18, vBot - 15, 36, 5, 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'cozy_cape':
    case 'hooded_capelet': {
      const capeBot = style === 'cozy_cape' ? botY + 2 : topY + 38;
      ctx.beginPath();
      ctx.moveTo(-shoulderW - 8, topY - 3);
      ctx.quadraticCurveTo(cx, topY - 7, shoulderW + 8, topY - 3);
      ctx.lineTo(hemW + 10, capeBot);
      if (isFront) {
        ctx.quadraticCurveTo(cx + 14, capeBot + 5, cx, capeBot - 1);
        ctx.quadraticCurveTo(cx - 14, capeBot + 5, -hemW - 10, capeBot);
      } else {
        ctx.quadraticCurveTo(cx, capeBot + 6, -hemW - 10, capeBot);
      }
      ctx.closePath();
      fillOuter();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.arc(cx - 5, topY + 8, 2.6, 0, Math.PI * 2);
        ctx.arc(cx + 5, topY + 8, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 3, topY + 8);
        ctx.lineTo(cx + 3, topY + 8);
        ctx.stroke();
      } else if (style === 'hooded_capelet') {
        ctx.fillStyle = h.shadeHex(base, -10);
        ctx.beginPath();
        ctx.moveTo(cx - 22, topY + 2);
        ctx.quadraticCurveTo(cx, topY + 26, cx + 22, topY + 2);
        ctx.quadraticCurveTo(cx, topY - 6, cx - 22, topY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'faux_fur_stole': {
      const fDrop = isFront ? 22 : 12;
      ctx.fillStyle = drawShadedFill(ctx, base, topY - 4, topY + 22, h);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-shoulderW - 6, topY + 4);
      ctx.bezierCurveTo(cx - shoulderW * 0.45, topY - 8, cx + shoulderW * 0.45, topY - 8, shoulderW + 6, topY + 4);
      ctx.bezierCurveTo(shoulderW * 0.85, topY + fDrop, cx + 10, topY + fDrop, cx, topY + fDrop - 5);
      ctx.bezierCurveTo(cx - 10, topY + fDrop, -shoulderW * 0.85, topY + fDrop, -shoulderW - 6, topY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.6;
      for (const sx of [-24, -14, -4, 6, 16, 26]) {
        ctx.beginPath();
        ctx.arc(cx + sx, topY + (isFront ? 13 : 8), 3.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      break;
    }

    case 'haori_open': {
      if (isFront) {
        for (const side of [-1, 1]) {
          const inner = cx + side * 12;
          ctx.beginPath();
          ctx.moveTo(inner, topY - 2);
          ctx.lineTo(side * (shoulderW + 8), topY - 2);
          ctx.lineTo(side * (hemW + 8), botY - 4);
          ctx.lineTo(inner, botY - 4);
          ctx.closePath();
          fillOuter();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        ctx.strokeStyle = trimHex;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx - 12, topY + 24);
        ctx.quadraticCurveTo(cx, topY + 28, cx + 12, topY + 24);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, topY - 2);
        ctx.quadraticCurveTo(cx, topY - 6, shoulderW + 6, topY - 2);
        ctx.lineTo(hemW + 6, botY - 4);
        ctx.quadraticCurveTo(cx, botY + 1, -hemW - 6, botY - 4);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.strokeStyle = trimHex;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, topY + 18, 6.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'trench_lapel': {
      if (isFront) {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 14, topY - 2);
          ctx.lineTo(side * (shoulderW + 8), topY - 2);
          ctx.lineTo(side * (hemW + 8), botY + 6);
          ctx.lineTo(cx + side * 7, botY + 6);
          ctx.lineTo(cx + side * 11, topY + 24);
          ctx.closePath();
          fillOuter();
          ctx.strokeStyle = inkHex;
          ctx.lineWidth = lw;
          ctx.stroke();
          ctx.fillStyle = light;
          ctx.beginPath();
          ctx.moveTo(cx + side * 11, topY + 2);
          ctx.lineTo(cx + side * 22, topY + 13);
          ctx.lineTo(cx + side * 10, topY + 24);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 6, topY - 2);
        ctx.quadraticCurveTo(cx, topY - 6, shoulderW + 6, topY - 2);
        ctx.lineTo(hemW + 6, botY + 6);
        ctx.quadraticCurveTo(cx, botY + 6 + backArch, -hemW - 6, botY + 6);
        ctx.closePath();
        fillOuter();
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-shoulderW - 4, topY + 20);
        ctx.quadraticCurveTo(cx, topY + 17, shoulderW + 4, topY + 20);
        ctx.stroke();
      }
      break;
    }

    case 'varsity_shrug': {
      const sBot = topY + 26;
      ctx.beginPath();
      ctx.moveTo(-shoulderW - 6, topY - 2);
      ctx.quadraticCurveTo(cx, topY - 6, shoulderW + 6, topY - 2);
      ctx.lineTo(hemW + 6, sBot);
      ctx.quadraticCurveTo(cx, isFront ? topY + 19 : sBot - 3.5, -hemW - 6, sBot);
      ctx.closePath();
      fillOuter();
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.strokeStyle = trimHex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-hemW - 2, sBot - 3.5);
      ctx.quadraticCurveTo(cx, isFront ? topY + 15.5 : sBot - 7.0, hemW + 2, sBot - 3.5);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L07 — Neckwear Layer (14 styles, curved 3/4 collar ring along neckLocalY).
 */
export function drawNeckwear(a: NeckwearDrawArgs): boolean {
  const { ctx, style, m, colorHex, inkHex, inkW, isFront, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(colorHex, finish, '#C85A38');
  const dark = h.shadeHex(base, -24);
  const light = h.shadeHex(base, 24);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const goldHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFB252';
  const cx = isFront ? 5.0 : -10.5;
  const neckY = m.neckLocalY + 2.5 + (isFront ? 0.5 : -1.2);
  const halfW = Math.max(22, h.halfWidthAtY(m, neckY) + 1.5);
  const lw = Math.max(1.1, inkW * 0.52);
  const bandCurve = isFront ? 8.5 : -3.5;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const drawCurvedBand = (yOff: number, thickness: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-halfW, neckY + yOff);
    ctx.quadraticCurveTo(cx, neckY + yOff + bandCurve, halfW, neckY + yOff);
    ctx.lineTo(halfW - 1, neckY + yOff + thickness);
    ctx.quadraticCurveTo(cx, neckY + yOff + thickness + bandCurve, -halfW + 1, neckY + yOff + thickness);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  switch (style) {
    case 'ribbed_scarf_ring': {
      const scarfPad = 2.6;
      const sx = halfW + scarfPad;
      const topY = neckY - 3.6;
      const botY = neckY + 9.4;
      const midY = (topY + botY) * 0.5;
      ctx.fillStyle = drawShadedFill(ctx, base, topY, botY + 2, h);
      ctx.beginPath();
      ctx.moveTo(-sx + 3.5, topY);
      ctx.quadraticCurveTo(cx, topY + bandCurve * 0.85, sx - 3.5, topY);
      ctx.quadraticCurveTo(sx + 2.8, midY + 0.5, sx - 3.5, botY);
      ctx.quadraticCurveTo(cx, botY + bandCurve * 0.85, -sx + 3.5, botY);
      ctx.quadraticCurveTo(-sx - 2.8, midY + 0.5, -sx + 3.5, topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft knit ribbing
      ctx.save();
      ctx.globalAlpha *= 0.45;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.25;
      for (let i = -4; i <= 4; i++) {
        const t = i / 4;
        const rx = cx * 0.28 + i * 7.1;
        const yCurve = (1 - t * t) * (isFront ? 3.2 : -1.8);
        ctx.beginPath();
        ctx.moveTo(rx, topY + 1.8 + yCurve);
        ctx.quadraticCurveTo(rx - (i * 0.35), midY + yCurve, rx - 0.5, botY - 1.6 + yCurve);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'satin_bowtie': {
      if (isFront) {
        const by = neckY + 8;
        ctx.fillStyle = base;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, by);
          ctx.quadraticCurveTo(cx + side * 12, by - 9, cx + side * 14, by - 4);
          ctx.quadraticCurveTo(cx + side * 15, by + 5, cx + side * 12, by + 7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.roundRect(cx - 4.2, by - 4.2, 8.4, 8.4, 2.8);
        ctx.fill();
        ctx.stroke();
      } else {
        drawCurvedBand(0, 4.5, base);
      }
      break;
    }

    case 'classic_necktie': {
      drawCurvedBand(-1, 4.2, dark);
      if (isFront) {
        const ty = neckY + 5;
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(cx - 4.5, ty);
        ctx.lineTo(cx + 4.5, ty);
        ctx.lineTo(cx + 3.2, ty + 6.5);
        ctx.lineTo(cx - 3.2, ty + 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 3.2, ty + 6.5);
        ctx.lineTo(cx + 3.2, ty + 6.5);
        ctx.lineTo(cx + 6.2, ty + 30);
        ctx.lineTo(cx, ty + 36.5);
        ctx.lineTo(cx - 6.2, ty + 30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'pearl_choker': {
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 0.85;
      const count = isFront ? 9 : 7;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const px = -halfW * 0.72 + t * halfW * 1.44 + cx * 0.25;
        const arc = Math.sin(t * Math.PI) * (isFront ? 9.0 : -3.5);
        const py = neckY + 2 + arc;
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(px - 0.9, py - 0.9, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'lace_doily_collar': {
      const petals = 7;
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.86, neckY + 2);
      ctx.quadraticCurveTo(cx, neckY + (isFront ? 8 : -3.5), halfW * 0.86, neckY + 2);
      for (let i = petals - 1; i >= 0; i--) {
        const t0 = (i + 1) / petals;
        const t1 = i / petals;
        const x1 = -halfW * 0.86 + t1 * halfW * 1.72;
        const xMid = -halfW * 0.86 + ((t0 + t1) * 0.5) * halfW * 1.72;
        const arcAmp = isFront ? 5 : -3.2;
        const yMid = neckY + (isFront ? 19 : 11) + Math.sin(((t0 + t1) * 0.5) * Math.PI) * arcAmp;
        const y1 = neckY + (isFront ? 11 : 7) + Math.sin(t1 * Math.PI) * arcAmp;
        ctx.quadraticCurveTo(xMid, yMid, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sailor_kerchief': {
      if (isFront) {
        drawCurvedBand(-1, 5, dark);
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(cx - 10, neckY + 5);
        ctx.lineTo(cx + 10, neckY + 5);
        ctx.lineTo(cx, neckY + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = creamHex;
        ctx.beginPath();
        ctx.arc(cx, neckY + 7.5, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const lx = Math.max(-halfW * 0.92, cx - halfW * 0.62);
        const rx = Math.min(halfW * 0.92, cx + halfW * 0.56);
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(lx, neckY);
        ctx.quadraticCurveTo(cx, neckY - 3.5, rx, neckY);
        ctx.lineTo(rx - 3, neckY + 20);
        ctx.quadraticCurveTo(cx, neckY + 16.5, lx + 3, neckY + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = creamHex;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(lx + 5, neckY + 16.5);
        ctx.quadraticCurveTo(cx, neckY + 13.5, rx - 5, neckY + 16.5);
        ctx.stroke();
      }
      break;
    }

    case 'ruffled_jabot': {
      drawCurvedBand(-1, 5.5, base);
      if (isFront) {
        for (const [ry, rw] of [[6, 11], [12, 9.5], [18, 7.5]] as [number, number][]) {
          ctx.fillStyle = ry === 12 ? light : base;
          ctx.beginPath();
          ctx.moveTo(cx - rw, neckY + ry);
          ctx.quadraticCurveTo(cx, neckY + ry + 11, cx + rw, neckY + ry);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'locket_pendant': {
      ctx.strokeStyle = goldHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.55, neckY + 1);
      ctx.quadraticCurveTo(cx, neckY + (isFront ? 24 : -3.5), halfW * 0.55, neckY + 1);
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = goldHex;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(cx, neckY + 18, 5.0, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.arc(cx, neckY + 18, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'chunky_snood':
    case 'knit_cowl': {
      const hThick = style === 'chunky_snood' ? 18 : 14;
      const snoodCx = isFront ? cx * 0.7 : cx * 0.34;
      ctx.fillStyle = drawShadedFill(ctx, base, neckY - 6, neckY + hThick, h);
      ctx.beginPath();
      ctx.ellipse(snoodCx, neckY + (style === 'chunky_snood' ? (isFront ? 5 : 2) : (isFront ? 4 : 1.5)), halfW * 0.95, hThick * 0.68, isFront ? 0.06 : -0.10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(snoodCx, neckY + (isFront ? 2 : -0.5), halfW * 0.76, hThick * 0.4, isFront ? 0.06 : -0.10, isFront ? 0.25 : Math.PI + 0.35, isFront ? Math.PI - 0.25 : Math.PI * 2 - 0.35);
      ctx.stroke();
      break;
    }

    case 'vintage_ascot': {
      drawCurvedBand(-2, 8.5, base);
      if (isFront) {
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.moveTo(cx - 7.5, neckY + 6);
        ctx.quadraticCurveTo(cx, neckY + 24, cx + 7.5, neckY + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = goldHex;
        ctx.beginPath();
        ctx.arc(cx, neckY + 11.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'id_badge_cord': {
      ctx.strokeStyle = base;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.45, neckY - 1);
      ctx.quadraticCurveTo(cx, neckY + (isFront ? 28 : -3.5), halfW * 0.45, neckY - 1);
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = creamHex;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(cx - 7, neckY + 19, 14, 10, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = base;
        ctx.fillRect(cx - 5, neckY + 21, 10, 2.5);
      }
      break;
    }

    case 'ribbon_tie_neck': {
      drawCurvedBand(-1, 4.2, base);
      if (isFront) {
        for (const side of [-1, 1]) {
          ctx.fillStyle = base;
          ctx.beginPath();
          ctx.moveTo(cx, neckY + 7);
          ctx.lineTo(cx + side * 7.5, neckY + 22);
          ctx.lineTo(cx + side * 2.5, neckY + 19);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(cx, neckY + 6.5, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'drool_bib_baby': {
      drawCurvedBand(-1, 4.0, dark);
      if (isFront) {
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.52, neckY + 3);
        ctx.quadraticCurveTo(cx, neckY + 9, halfW * 0.52, neckY + 3);
        ctx.bezierCurveTo(halfW * 0.62, neckY + 25, cx + 12, neckY + 33, cx, neckY + 33);
        ctx.bezierCurveTo(cx - 12, neckY + 33, -halfW * 0.62, neckY + 25, -halfW * 0.52, neckY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = h.shadeHex(base, -28);
        ctx.beginPath();
        ctx.arc(cx - 2.3, neckY + 18, 2.4, 0, Math.PI * 2);
        ctx.arc(cx + 2.3, neckY + 18, 2.4, 0, Math.PI * 2);
        ctx.moveTo(cx - 4.4, neckY + 19.2);
        ctx.lineTo(cx, neckY + 24.0);
        ctx.lineTo(cx + 4.4, neckY + 19.2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
  return true;
}

/**
 * L07 — Waist Belt / Sash Layer (12 styles, curved 3/4 along cx, clipped to capsule).
 */
export function drawWaistBelt(a: WaistBeltDrawArgs): boolean {
  const { ctx, style, m, colorHex, inkHex, inkW, isFront, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(colorHex, finish, '#6A4730');
  const dark = h.shadeHex(base, -24);
  const light = h.shadeHex(base, 22);
  const brassHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFAF50';
  const cx = isFront ? 5.5 : -10.5;
  const waistY = m.chestLocalY + 16;
  const halfW = h.halfWidthAtY(m, waistY) + 4;
  const lw = Math.max(1.1, inkW * 0.52);
  const beltArch = isFront ? 6.5 : -4.0;

  ctx.save();
  h.traceCapsule(ctx, m);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  const traceBeltBand = (yOff: number, thick: number) => {
    ctx.beginPath();
    ctx.moveTo(-halfW, waistY + yOff);
    ctx.quadraticCurveTo(cx, waistY + yOff + beltArch, halfW, waistY + yOff);
    ctx.lineTo(halfW, waistY + yOff + thick);
    ctx.quadraticCurveTo(cx, waistY + yOff + thick + beltArch, -halfW, waistY + yOff + thick);
    ctx.closePath();
  };

  switch (style) {
    case 'leather_buckle':
    case 'studded_belt': {
      ctx.fillStyle = drawShadedFill(ctx, base, waistY, waistY + 10, h);
      traceBeltBand(0, 9.0);
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.roundRect(cx - 7, waistY + 1.4, 14, 11.4, 2.2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.roundRect(cx - 3.6, waistY + 3.6, 7.2, 7.0, 1.0);
        ctx.fill();
      }
      if (style === 'studded_belt') {
        ctx.fillStyle = brassHex;
        for (let sx = -32; sx <= 32; sx += 10.5) {
          if (isFront && Math.abs(sx) < 9) continue;
          const studY = waistY + 4.5 + beltArch * 0.55 * (1 - Math.abs(sx) / 36);
          ctx.beginPath();
          ctx.arc(cx + sx, studY, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'braided_rope_sash': {
      ctx.fillStyle = base;
      traceBeltBand(0, 7.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.4;
      for (let x = -halfW; x < halfW; x += 8) {
        const yOff = beltArch * 0.5 * (1 - Math.abs(x - cx) / halfW);
        ctx.beginPath();
        ctx.moveTo(x, waistY + 1 + yOff);
        ctx.lineTo(x + 6, waistY + 7.5 + yOff);
        ctx.stroke();
      }
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = lw;
      if (isFront) {
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(cx + 6, waistY + 8, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 4, waistY + 11);
        ctx.lineTo(cx + 2, waistY + 25);
        ctx.moveTo(cx + 8, waistY + 11);
        ctx.lineTo(cx + 12, waistY + 23);
        ctx.stroke();
      }
      break;
    }

    case 'obi_sash': {
      ctx.fillStyle = drawShadedFill(ctx, base, waistY - 5, waistY + 15, h);
      traceBeltBand(-5, 18);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = brassHex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-halfW, waistY + 4);
      ctx.quadraticCurveTo(cx, waistY + 4 + beltArch, halfW, waistY + 4);
      ctx.stroke();
      if (!isFront) {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.roundRect(cx - 15, waistY - 8, 30, 19, 5);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'waist_pouch': {
      ctx.fillStyle = dark;
      traceBeltBand(1, 5.5);
      ctx.fill();
      ctx.stroke();
      if (isFront) {
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.roundRect(cx - 18, waistY - 1, 36, 15, 7);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = brassHex;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 11, waistY + 5);
        ctx.lineTo(cx + 11, waistY + 5);
        ctx.stroke();
      }
      break;
    }

    case 'clip_suspenders': {
      const topY = m.chestLocalY - 9;
      ctx.fillStyle = base;
      traceBeltBand(1, 6.2);
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        const sxTop = isFront ? cx + side * 16 : cx + side * 18;
        const sxBot = isFront ? cx + side * 16 : cx + side * 13;
        ctx.beginPath();
        ctx.moveTo(sxTop - 3.6, topY - 2);
        ctx.lineTo(sxTop + 3.6, topY - 2);
        ctx.lineTo(sxBot + 3.8, waistY + 3);
        ctx.lineTo(sxBot - 3.8, waistY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = brassHex;
        ctx.beginPath();
        ctx.roundRect(sxBot - 4, waistY - (isFront ? -1 : 2), 8, 5, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = base;
      }
      break;
    }

    case 'craft_belt': {
      ctx.fillStyle = base;
      traceBeltBand(0, 8.8);
      ctx.fill();
      ctx.stroke();
      for (const ox of isFront ? [-20, 14] : [-15, 16]) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.roundRect(cx + ox - 7, waistY + (isFront ? 2 : -1), 14, 15, 3);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'charm_chain_belt':
    case 'pearl_waist_chain': {
      ctx.strokeStyle = base;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-halfW, waistY + 2);
      ctx.quadraticCurveTo(cx, waistY + (isFront ? 16 : -5.0), halfW, waistY + 2);
      ctx.stroke();
      ctx.fillStyle = style === 'pearl_waist_chain' ? base : brassHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 0.9;
      for (let i = -3; i <= 3; i++) {
        const px = cx + i * 10;
        const py = isFront
          ? waistY + 9 - Math.abs(i) * 1.4
          : waistY - 1.5 + Math.abs(i) * 1.1;
        ctx.beginPath();
        ctx.arc(px, py, style === 'pearl_waist_chain' ? 2.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'velvet_ribbon_sash':
    case 'gingham_waist_tie':
    case 'back_bow_sash': {
      ctx.fillStyle = base;
      traceBeltBand(0, 9.0);
      ctx.fill();
      ctx.stroke();
      if (style === 'gingham_waist_tie') {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4.5, 4.5]);
        ctx.beginPath();
        ctx.moveTo(-halfW, waistY + 4.5);
        ctx.quadraticCurveTo(cx, waistY + 4.5 + beltArch, halfW, waistY + 4.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const showBow = style === 'back_bow_sash' ? !isFront : isFront ? style === 'velvet_ribbon_sash' : true;
      if (showBow) {
        const bx = cx;
        const by = waistY + (isFront ? 8.0 : 1.5);
        ctx.fillStyle = light;
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = lw;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + side * 14, by - 9, bx + side * 16, by + 1);
          ctx.quadraticCurveTo(bx + side * 13, by + 9, bx, by + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx, by + 2);
          ctx.lineTo(bx + side * 9, by + 20);
          ctx.lineTo(bx + side * 3, by + 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(bx, by, 4.0, 0, Math.PI * 2);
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
 * L02 — Legwear / Socks & Tights Overlay (10 styles, drawn under shoes).
 */
export function drawLegwearOverlay(a: LegwearDrawArgs): boolean {
  const { ctx, style, colorHex, inkHex, inkW, isFront, isFar, finish, h } = a;
  if (!style || style === 'none') return false;

  const base = resolveColor(isFar ? h.shadeHex(colorHex, -16) : colorHex, finish, '#EAE0D0');
  const dark = h.shadeHex(base, -26);
  const light = h.shadeHex(base, 24);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4EDE2';

  const toePull = isFront ? 10.4 : 9.8;
  const heelPull = isFront ? -8.6 : -9.2;
  const legTopY = -18.5;
  const soleY = 4.5;
  const footCenter = (heelPull + toePull) * 0.5;
  const lw = Math.max(1.0, inkW * 0.45);

  const traceLeg = () => {
    ctx.beginPath();
    ctx.moveTo(heelPull + 0.6, legTopY + 3.2);
    ctx.bezierCurveTo(heelPull + 0.8, legTopY - 2.0, toePull - 1.8, legTopY - 2.0, toePull - 1.2, legTopY + 3.2);
    ctx.bezierCurveTo(toePull - 0.5, -7.8, toePull + 1.2, -1.6, toePull - 0.8, 2.0);
    ctx.quadraticCurveTo(toePull - 2.6, soleY + 0.2, footCenter, soleY);
    ctx.quadraticCurveTo(heelPull + 2.0, soleY + 0.1, heelPull + 0.1, 1.8);
    ctx.bezierCurveTo(heelPull - 1.0, -2.4, heelPull - 0.3, -8.8, heelPull + 0.6, legTopY + 3.2);
    ctx.closePath();
  };

  ctx.save();
  traceLeg();
  ctx.clip();

  const coverTop =
    style === 'ruffle_anklets' || style === 'lace_trim_socks' || style === 'ankle_charm_bands'
      ? -9.5
      : legTopY - 2;

  ctx.fillStyle = drawShadedFill(ctx, base, coverTop, soleY, h);
  ctx.fillRect(heelPull - 3, coverTop, toePull - heelPull + 8, soleY - coverTop + 3);

  switch (style) {
    case 'striped_crew_socks': {
      ctx.fillStyle = creamHex;
      ctx.fillRect(heelPull - 2, -14.5, 24, 3.0);
      ctx.fillRect(heelPull - 2, -9.5, 24, 3.0);
      break;
    }
    case 'ruffle_anklets':
    case 'lace_trim_socks': {
      ctx.fillStyle = creamHex;
      for (let x = heelPull - 1; x <= toePull + 1; x += 4.2) {
        ctx.beginPath();
        ctx.arc(x, coverTop + 2.0, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'argyle_socks': {
      ctx.fillStyle = light;
      for (const dy of [-13, -7]) {
        ctx.beginPath();
        ctx.moveTo(footCenter, dy - 3);
        ctx.lineTo(footCenter + 4, dy);
        ctx.lineTo(footCenter, dy + 3);
        ctx.lineTo(footCenter - 4, dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = creamHex;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(heelPull, -16);
      ctx.lineTo(toePull, -4);
      ctx.moveTo(toePull, -16);
      ctx.lineTo(heelPull, -4);
      ctx.stroke();
      break;
    }
    case 'ribbed_kneehighs':
    case 'elder_wool_socks': {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.1;
      for (let x = heelPull + 2; x <= toePull - 1; x += 3.2) {
        ctx.beginPath();
        ctx.moveTo(x, coverTop);
        ctx.lineTo(x, soleY - 2);
        ctx.stroke();
      }
      break;
    }
    case 'cozy_slouch_warmers': {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.5;
      for (const sy of [-12, -8, -4]) {
        ctx.beginPath();
        ctx.moveTo(heelPull - 1, sy);
        ctx.quadraticCurveTo(footCenter, sy + 2.2, toePull + 1, sy);
        ctx.stroke();
      }
      break;
    }
    case 'polkadot_tights': {
      ctx.fillStyle = creamHex;
      for (const [dx, dy] of [[-4, -13], [2, -11], [-2, -6], [5, -5], [-5, -1]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 1.55, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ankle_charm_bands': {
      ctx.fillStyle = light;
      ctx.fillRect(heelPull - 2, -10.5, 24, 3.2);
      ctx.fillStyle = '#E2B45E';
      ctx.beginPath();
      ctx.arc(footCenter, -8.8, 2.0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'solid_tights':
      break;
  }

  ctx.restore();

  if (coverTop > legTopY) {
    ctx.save();
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(heelPull + 0.5, coverTop + 1.2);
    ctx.quadraticCurveTo(footCenter, coverTop + 2.8, toePull - 0.5, coverTop + 1.2);
    ctx.stroke();
    ctx.restore();
  }
  return true;
}

/**
 * L04 / L11 — Wristwear & Gloves (10 styles, drawn in wrist-local space at tipCenterX/tipCenterY rotated by tipTangent).
 */
export function drawWristwear(a: WristwearDrawArgs): boolean {
  const { ctx, style, colorHex, inkHex, inkW, armThickness, isFar, finish, h } = a;
  if (!style || style === 'none') return false;
  if (isFar && (style === 'classic_wristwatch' || style === 'smart_watch')) return false;

  const base = resolveColor(isFar ? h.shadeHex(colorHex, -16) : colorHex, finish, '#6A4730');
  const dark = h.shadeHex(base, -24);
  const light = h.shadeHex(base, 22);
  const creamHex = finish === 'GREYSCALE_STUDY' ? '#ECEFF2' : '#F4ECE0';
  const goldHex = finish === 'GREYSCALE_STUDY' ? '#D2D7DC' : '#DFB252';
  const hw = armThickness * 0.56;
  const wy = -armThickness * 0.36;
  const lw = Math.max(1.0, inkW * 0.44);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = lw;

  switch (style) {
    case 'classic_wristwatch':
    case 'smart_watch': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-hw - 1.2, wy - 3.2, (hw + 1.2) * 2, 6.4, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = style === 'smart_watch' ? '#242A32' : creamHex;
      ctx.strokeStyle = style === 'smart_watch' ? '#1A1E24' : goldHex;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (style === 'smart_watch') {
        ctx.roundRect(-3.8, wy - 3.4, 7.6, 6.8, 1.8);
      } else {
        ctx.arc(0, wy, 4.1, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      if (style === 'classic_wristwatch') {
        ctx.strokeStyle = inkHex;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, wy);
        ctx.lineTo(0, wy - 2.2);
        ctx.moveTo(0, wy);
        ctx.lineTo(2.0, wy + 0.6);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#5FD1B8';
        ctx.fillRect(-1.8, wy - 1.1, 3.6, 2.2);
      }
      break;
    }

    case 'knit_mittens': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.ellipse(0, 1.4, hw + 1.4, hw * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = creamHex;
      ctx.beginPath();
      ctx.roundRect(-hw - 1.6, wy - 3.0, (hw + 1.6) * 2, 5.8, 2.8);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'fingerless_gloves': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-hw - 0.8, wy - 2.2, (hw + 0.8) * 2, 8.6, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw + 1.0, wy + 4.8);
      ctx.lineTo(hw - 1.0, wy + 4.8);
      ctx.stroke();
      break;
    }

    case 'scrunchie_cuff':
    case 'fur_hand_muff': {
      ctx.fillStyle = base;
      for (const dx of [-hw * 0.7, 0, hw * 0.7]) {
        ctx.beginPath();
        ctx.arc(dx, wy, style === 'fur_hand_muff' ? 4.4 : 3.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'beaded_bracelet': {
      const cols = [base, creamHex, goldHex, light];
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = cols[Math.abs(i) % cols.length];
        ctx.beginPath();
        ctx.arc(i * (hw * 0.42), wy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'woven_bangle': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-hw - 1.0, wy - 2.2, (hw + 1.0) * 2, 4.4, 2.0);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw, wy);
      ctx.lineTo(hw, wy);
      ctx.stroke();
      break;
    }

    case 'leather_wrist_cuff': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-hw - 1.0, wy - 4.0, (hw + 1.0) * 2, 8.0, 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = goldHex;
      ctx.beginPath();
      ctx.arc(-2.6, wy, 1.4, 0, Math.PI * 2);
      ctx.arc(2.6, wy, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cotton_bandage_wrap': {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.roundRect(-hw - 0.8, wy - 4.6, (hw + 0.8) * 2, 9.2, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-hw, wy - 2.6);
      ctx.lineTo(hw, wy + 2.2);
      ctx.moveTo(-hw, wy + 0.8);
      ctx.lineTo(hw * 0.6, wy + 4.0);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}
