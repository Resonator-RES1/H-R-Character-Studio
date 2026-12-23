/**
 * Hearth & Roast — Texture Pack 04: Sage Wrought-Iron, Hand-Painted Glass & Atmosphere Decals
 *
 * Covers:
 * - `sage_metal` (#3C5042): Matte dark-sage wrought iron with subtle edge
 *   highlights, brushed patina, and fine rivet/gusset accents anchored to the 0.35T curb.
 * - `tinted_glass` (#A8CFC9): Translucent conservatory glazing (alpha 0.24–0.30,
 *   depthWrite = false) with subtle diagonal specular sheen streaks and clean pane seams.
 * - Atmosphere & lighting decals:
 *   - `bakeRadialGlowTexture()` (`Glow(d) = (1 - (d/R)^2)^2`, 10% zero-alpha margin)
 *   - `bakeRoomBounceTexture()` (feathered room-contained interior bounce wash)
 *   - `bakeContactShadowTexture()` (soft warm-espresso contact shadow beneath props & puppets)
 *   - `bakeBaseboardAoTexture()` (horizontal linear-falloff Z5 interior baseboard AO)
 *   - `bakeSunbeamMullionTexture()` (arched-window slanted mullion sunbeam)
 */

import { Texture } from 'pixi.js';
import { MaterialStyleResolver } from './slots';
import {
  ResolvedTexturePackConfig,
  createCanvasTexture,
  createSurfaceCanvas,
  mulberry32,
  seedFromSlotId,
} from './prng';

export type IronGlassSlotId = 'sage_metal' | 'tinted_glass';

export const IRON_GLASS_SLOTS: readonly IronGlassSlotId[] = [
  'sage_metal',
  'tinted_glass',
] as const;

export function paintIronGlassSwatch(
  slotId: IronGlassSlotId,
  config: ResolvedTexturePackConfig
): HTMLCanvasElement | null {
  const size = config.tileSize;
  const canvas = createSurfaceCanvas(size, size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const style = MaterialStyleResolver(slotId);
  const rand = mulberry32(seedFromSlotId(slotId, config.seedOffset));
  const scale = size / 256;
  const seamAlpha = (base: number) => Math.min(1, base * config.seamOpacityScale);

  ctx.fillStyle = style.fill;
  ctx.fillRect(0, 0, size, size);

  // Zero Micro-Noise Vector Abstraction Pass (strictly when Ligne Claire Vector mode is active)
  if (config.shaderMode === 'ligne_claire') {
    if (slotId === 'sage_metal') {
      // Solid matte dark-sage iron frame (zero patina streaks or rivet noise)
      ctx.fillStyle = '#3C5042';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(218, 240, 224, 0.12)';
      ctx.fillRect(0, 0, size, 3.5 * scale);
    } else if (slotId === 'tinted_glass') {
      // Bright translucent sky-cyan glazing (#8FD9EE) with crisp white vector reflection streaks
      ctx.fillStyle = '#8FD9EE';
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);
      ctx.rotate(-0.68);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(-size, -56 * scale, size * 2, 16 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.fillRect(-size, -30 * scale, size * 2, 6 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.fillRect(-size, 36 * scale, size * 2, 10 * scale);
      ctx.restore();

      // Subtle clean pane cross-seam
      ctx.strokeStyle = `rgba(43, 82, 98, ${seamAlpha(0.22).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      const mid = size * 0.5;
      ctx.beginPath();
      ctx.moveTo(mid, 0);
      ctx.lineTo(mid, size);
      ctx.moveTo(0, mid);
      ctx.lineTo(size, mid);
      ctx.stroke();
    }
    return canvas;
  }

  switch (slotId) {
    case 'sage_metal': {
      // Matte dark-sage wrought iron (#3C5042) with subtle edge catchlights,
      // brushed patina, and fine rivet/gusset dot accents.
      const vGrad = ctx.createLinearGradient(0, 0, 0, size);
      vGrad.addColorStop(0.0, '#506A58');
      vGrad.addColorStop(0.10, '#415748');
      vGrad.addColorStop(0.22, '#3C5042');
      vGrad.addColorStop(0.84, '#334538');
      vGrad.addColorStop(1.0, '#27362C');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, size, size);

      // Subtle forged iron top highlight edge & lower bevel shade
      ctx.fillStyle = 'rgba(218, 240, 224, 0.16)';
      ctx.fillRect(0, 0, size, 5 * scale);
      ctx.fillStyle = 'rgba(18, 28, 22, 0.20)';
      ctx.fillRect(0, size - 6 * scale, size, 6 * scale);

      // Brushed iron surface micro-patina
      const streaks = Math.max(16, Math.round(44 * config.grainIntensity));
      for (let i = 0; i < streaks; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(18, 30, 22, 0.09)';
        ctx.fillRect(0, rand() * size, size, (1.8 + rand() * 3.4) * scale);
      }

      // Fine gusset seam lines & forged rivet heads along frame bands
      const rivetRows = [size * 0.24, size * 0.76];
      const rivetCols = 4;
      const rivetSpacing = size / rivetCols;
      for (const ry of rivetRows) {
        ctx.strokeStyle = `rgba(24, 36, 28, ${seamAlpha(0.28).toFixed(3)})`;
        ctx.lineWidth = 1.2 * scale;
        ctx.beginPath();
        ctx.moveTo(0, ry - 9 * scale);
        ctx.lineTo(size, ry - 9 * scale);
        ctx.stroke();

        for (let c = 0; c < rivetCols; c++) {
          const rx = (c + 0.5) * rivetSpacing;
          // Recessed shadow ring
          ctx.fillStyle = 'rgba(20, 30, 24, 0.42)';
          ctx.beginPath();
          ctx.arc(rx + 0.8 * scale, ry + 1.0 * scale, 3.2 * scale, 0, Math.PI * 2);
          ctx.fill();
          // Rivet dome
          ctx.fillStyle = '#4B6353';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.7 * scale, 0, Math.PI * 2);
          ctx.fill();
          // Catchlight dot
          ctx.fillStyle = 'rgba(224, 244, 232, 0.46)';
          ctx.beginPath();
          ctx.arc(rx - 0.8 * scale, ry - 0.8 * scale, 1.0 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'tinted_glass': {
      // Hand-painted translucent conservatory glazing (#A8CFC9, alpha 0.24–0.30, depthWrite = false)
      // with subtle diagonal specular sheen streaks and clean leaded pane seams.
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0.0, '#C5E4DF');
      grad.addColorStop(0.48, '#A8CFC9');
      grad.addColorStop(1.0, '#B9DDD7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle diagonal sunlit specular sheen streaks (~38°)
      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);
      ctx.rotate(-0.68);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
      ctx.fillRect(-size, -58 * scale, size * 2, 20 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(-size, -28 * scale, size * 2, 8 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.fillRect(-size, 34 * scale, size * 2, 14 * scale);
      ctx.restore();

      // Clean translucent pane seams (2×2 sub-panes per swatch, muted sage-ink 30% alpha)
      const paneDivs = 2;
      const paneStep = size / paneDivs;
      ctx.strokeStyle = `rgba(48, 70, 58, ${seamAlpha(0.30).toFixed(3)})`;
      ctx.lineWidth = 1.6 * scale;
      for (let i = 0; i <= paneDivs; i++) {
        const p = i * paneStep;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      // Delicate upper-left glass rim catchlight along each sub-pane
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      for (let py = 0; py < paneDivs; py++) {
        for (let px = 0; px < paneDivs; px++) {
          ctx.fillRect(px * paneStep + 2 * scale, py * paneStep + 2 * scale, paneStep - 4 * scale, 2.5 * scale);
          ctx.fillRect(px * paneStep + 2 * scale, py * paneStep + 2 * scale, 2.5 * scale, paneStep - 4 * scale);
        }
      }
      break;
    }
  }

  return canvas;
}

/**
 * Smooth exponential-falloff radial glow decal following `Glow(d) = (1 - (d/R)^2)^2`.
 * Reaches exact `alpha = 0` at `r = 0.90` (10% zero-alpha safety margin) so bilinear
 * filtering and additive blending never reveal square quad edges or clipped cones.
 */
export function bakeRadialGlowTexture(size = 128): Texture {
  const canvas = createSurfaceCanvas(size, size);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    const invRadius = 1 / 0.9;
    for (let y = 0; y < size; y++) {
      const dy = ((y + 0.5 - half) / half) * invRadius;
      for (let x = 0; x < size; x++) {
        const dx = ((x + 0.5 - half) / half) * invRadius;
        const r2 = dx * dx + dy * dy;
        let alpha = 0;
        if (r2 < 1) {
          const t = 1 - r2;
          alpha = t * t;
        }
        const idx = (y * size + x) * 4;
        const core = Math.pow(alpha, 1.45);
        data[idx] = 255;
        data[idx + 1] = Math.round(196 + 52 * core);
        data[idx + 2] = Math.round(112 + 104 * core);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return createCanvasTexture(canvas, false);
}

/**
 * Room-contained feathered warm honey-amber bounce wash (`(1 - x^2)^2 * (1 - y^2)^2` pillow
 * falloff reaching exact zero at 92% span) for enclosed interior room floors at Night & Closing.
 */
export function bakeRoomBounceTexture(size = 128): Texture {
  const canvas = createSurfaceCanvas(size, size);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    const invSpan = 1 / 0.92;
    for (let y = 0; y < size; y++) {
      const ny = Math.abs((y + 0.5 - half) / half) * invSpan;
      const ty = ny < 1 ? 1 - ny * ny : 0;
      const wy = ty * ty;
      for (let x = 0; x < size; x++) {
        const nx = Math.abs((x + 0.5 - half) / half) * invSpan;
        const tx = nx < 1 ? 1 - nx * nx : 0;
        const wx = tx * tx;
        const raw = wx * wy;
        const alpha = raw > 0 ? Math.pow(raw, 0.45) : 0;
        const idx = (y * size + x) * 4;
        data[idx] = 255;
        data[idx + 1] = Math.round(184 + 34 * alpha);
        data[idx + 2] = Math.round(96 + 38 * alpha);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return createCanvasTexture(canvas, false);
}

/**
 * Soft warm-espresso radial contact shadow decal placed beneath props and 0.75× puppets.
 */
export function bakeContactShadowTexture(size = 64): Texture {
  const canvas = createSurfaceCanvas(size, size);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(43, 27, 23, 0.34)');
    grad.addColorStop(0.45, 'rgba(43, 27, 23, 0.20)');
    grad.addColorStop(0.78, 'rgba(43, 27, 23, 0.06)');
    grad.addColorStop(1.0, 'rgba(43, 27, 23, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return createCanvasTexture(canvas, false);
}

/**
 * Horizontal linear-falloff Z5 interior baseboard ambient occlusion gradient:
 * `u = 0` sits flush at the wall base; `u = 1` feathers smoothly to zero across 0.36T.
 */
export function bakeBaseboardAoTexture(): Texture {
  const canvas = createSurfaceCanvas(64, 16);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0.0, 'rgba(43, 27, 23, 0.30)');
    grad.addColorStop(0.32, 'rgba(43, 27, 23, 0.15)');
    grad.addColorStop(0.72, 'rgba(43, 27, 23, 0.04)');
    grad.addColorStop(1.0, 'rgba(43, 27, 23, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 16);
  }
  return createCanvasTexture(canvas, false);
}

/**
 * Translucent slanted arched-window sunbeam texture with crisp window-mullion cutouts
 * and smooth far-edge falloff (`v = 0` near window sill -> `v = 1` far floor fade).
 */
export function bakeSunbeamMullionTexture(size = 128): Texture {
  const canvas = createSurfaceCanvas(size, size);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    const padX = size * 0.06;
    const padTop = size * 0.03;
    const archStart = size * 0.58;
    ctx.moveTo(padX, padTop);
    ctx.lineTo(size - padX, padTop);
    ctx.lineTo(size - padX, archStart);
    ctx.quadraticCurveTo(size - padX, size * 0.94, size * 0.5, size * 0.94);
    ctx.quadraticCurveTo(padX, size * 0.94, padX, archStart);
    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(0, padTop, 0, size * 0.95);
    grad.addColorStop(0.0, 'rgba(255, 250, 232, 0.96)');
    grad.addColorStop(0.42, 'rgba(255, 242, 206, 0.80)');
    grad.addColorStop(0.78, 'rgba(255, 230, 174, 0.32)');
    grad.addColorStop(1.0, 'rgba(255, 224, 158, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp cross-mullion shadow bars (destination-out keeps wood/tile visible through the bar)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(size * 0.465, 0, size * 0.07, size);
    ctx.fillRect(0, size * 0.42, size, size * 0.07);
    ctx.restore();
  }
  return createCanvasTexture(canvas, false);
}
