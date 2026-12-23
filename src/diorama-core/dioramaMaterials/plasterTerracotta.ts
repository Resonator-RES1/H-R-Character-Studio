/**
 * Hearth & Roast — Texture Pack 01: Mottled Plaster & Earthen Terracotta
 *
 * Covers:
 * - `butter_cream_plaster` (#FBF1DE): Toroidally seamless mottled gouache/stucco
 *   stippling (±3–4% luminance variance) + soft vertical gradient (warmer/darker
 *   toward base, cleaner toward wall-plate) pairing with continuous #C4512D baseboard
 *   and #2B1B17 Z5 floor-crease AO.
 * - `plaster_cap`: Seamless warm-cream wall cap stucco.
 * - `terracotta_brick` (#C4512D): Per-brick clay tonal variation, weathered lime
 *   mortar joints (muted 32% seam ink), and subtle top-edge chamfer catchlight.
 * - `terracotta_pavers`: Warm baked-clay courtyard tiles with softened seams.
 */

import { MaterialStyleResolver } from './slots';
import {
  ResolvedTexturePackConfig,
  createSurfaceCanvas,
  mulberry32,
  seedFromSlotId,
} from './prng';

export type PlasterTerracottaSlotId =
  | 'butter_cream_plaster'
  | 'plaster_cap'
  | 'terracotta_brick'
  | 'terracotta_pavers';

export const PLASTER_TERRACOTTA_SLOTS: readonly PlasterTerracottaSlotId[] = [
  'butter_cream_plaster',
  'plaster_cap',
  'terracotta_brick',
  'terracotta_pavers',
] as const;

/** Draws an ellipse toroidally wrapped across X (and optionally Y) for 100% seamless tiling */
function drawWrappedEllipse(
  ctx: CanvasRenderingContext2D,
  size: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  wrapY: boolean
): void {
  const yOffsets = wrapY ? [-size, 0, size] : [0];
  for (const ox of [-size, 0, size]) {
    const px = cx + ox;
    if (px + rx < -2 || px - rx > size + 2) continue;
    for (const oy of yOffsets) {
      const py = cy + oy;
      if (py + ry < -2 || py - ry > size + 2) continue;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function paintPlasterTerracottaSwatch(
  slotId: PlasterTerracottaSlotId,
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
    if (slotId === 'butter_cream_plaster') {
      ctx.fillStyle = '#FBF1DE';
      ctx.fillRect(0, 0, size, size);
    } else if (slotId === 'plaster_cap') {
      ctx.fillStyle = '#EFE3CE';
      ctx.fillRect(0, 0, size, size);
    } else if (slotId === 'terracotta_brick') {
      // Flat uniform terracotta dado band with clean subtle course lines (zero speckles/mottling)
      ctx.fillStyle = '#C4512D';
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const cols = 4;
      const rowH = size / rows;
      const colW = size / cols;
      ctx.strokeStyle = `rgba(92, 42, 26, ${seamAlpha(0.22).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.15 * scale);
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(size, y + 0.5);
        ctx.stroke();
        const offset = r % 2 === 0 ? 0 : colW * 0.5;
        for (let c = 0; c < cols; c++) {
          const x = (c * colW + offset) % size;
          ctx.beginPath();
          ctx.moveTo(x + 0.5, y);
          ctx.lineTo(x + 0.5, y + rowH);
          ctx.stroke();
        }
      }
    } else if (slotId === 'terracotta_pavers') {
      const cells = 4;
      const cell = size / cells;
      ctx.fillStyle = '#CE714D';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = `rgba(96, 52, 34, ${seamAlpha(0.26).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.4 * scale);
      for (let i = 0; i <= cells; i++) {
        const p = i * cell;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
    }
    return canvas;
  }

  switch (slotId) {
    case 'butter_cream_plaster':
    case 'plaster_cap': {
      const isWallPlaster = slotId === 'butter_cream_plaster';
      if (isWallPlaster) {
        // Soft vertical parchment-to-warm-earth gradient: cleaner near wall-plate (v=0),
        // gently warmer/darker toward terracotta baseboard & Z5 floor-crease AO (v=1).
        const vGrad = ctx.createLinearGradient(0, 0, 0, size);
        vGrad.addColorStop(0.0, '#FEF8EC');
        vGrad.addColorStop(0.28, '#FBF1DE');
        vGrad.addColorStop(0.72, '#F4E6CC');
        vGrad.addColorStop(0.92, '#ECD8B8');
        vGrad.addColorStop(1.0, '#E3CAA4');
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, size, size);
      }

      // Broad toroidally wrapped gouache/stucco washes (±3–4% luminance variance)
      const washCount = Math.round(110 * config.grainIntensity);
      for (let i = 0; i < washCount; i++) {
        const mode = i % 3;
        ctx.fillStyle =
          mode === 0
            ? 'rgba(255, 252, 244, 0.16)'
            : mode === 1
              ? 'rgba(196, 168, 128, 0.08)'
              : 'rgba(222, 194, 152, 0.09)';
        drawWrappedEllipse(
          ctx,
          size,
          rand() * size,
          rand() * size,
          (12 + rand() * 24) * scale,
          (7 + rand() * 14) * scale,
          rand() * Math.PI,
          !isWallPlaster
        );
      }

      // Fine mineral stucco stippling for tactile storybook hand-painted tooth
      const stippleCount = Math.round(180 * config.grainIntensity);
      for (let i = 0; i < stippleCount; i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255, 253, 247, 0.14)' : 'rgba(162, 134, 98, 0.075)';
        drawWrappedEllipse(
          ctx,
          size,
          rand() * size,
          rand() * size,
          (1.6 + rand() * 3.2) * scale,
          (1.2 + rand() * 2.4) * scale,
          rand() * Math.PI,
          !isWallPlaster
        );
      }

      // Subtle warm wall-plate top lip highlight & lower base warmth cue on vertical wall plaster
      if (isWallPlaster) {
        const topGlow = ctx.createLinearGradient(0, 0, 0, 18 * scale);
        topGlow.addColorStop(0, 'rgba(255, 253, 246, 0.16)');
        topGlow.addColorStop(1, 'rgba(255, 253, 246, 0)');
        ctx.fillStyle = topGlow;
        ctx.fillRect(0, 0, size, 18 * scale);

        const baseShade = ctx.createLinearGradient(0, size - 22 * scale, 0, size);
        baseShade.addColorStop(0, 'rgba(120, 74, 46, 0)');
        baseShade.addColorStop(1, 'rgba(120, 74, 46, 0.10)');
        ctx.fillStyle = baseShade;
        ctx.fillRect(0, size - 22 * scale, size, 22 * scale);
      }
      break;
    }

    case 'terracotta_brick': {
      // Running-bond terracotta brickwork (#C4512D base) with weathered mortar joints
      // and per-brick clay variation wrapped cleanly across the repeating tile edge.
      const rows = 8;
      const cols = 4;
      const rowH = size / rows;
      const colW = size / cols;

      // Weathered warm-lime mortar bed
      ctx.fillStyle = '#DED0B8';
      ctx.fillRect(0, 0, size, size);
      const mortarFlecks = Math.round(70 * config.grainIntensity);
      for (let i = 0; i < mortarFlecks; i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(122, 106, 86, 0.14)' : 'rgba(255, 250, 240, 0.16)';
        ctx.fillRect(rand() * size, rand() * size, 3 * scale, 2 * scale);
      }

      const brickTones = [
        '#C4512D',
        '#B94826',
        '#CF5D38',
        '#B24322',
        '#C95632',
        '#BE4C29',
        '#D4633D',
        '#AA4020',
      ];
      const pad = 2.0 * scale;

      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : colW * 0.5;
        for (let c = 0; c < cols; c++) {
          // Deterministic per-brick color index identical on both sides of the wrap edge
          const toneIdx = (r * 5 + c * 3 + Math.abs(config.seedOffset)) % brickTones.length;
          const fill = brickTones[toneIdx];
          const speckSeed = mulberry32(r * 97 + c * 31 + config.seedOffset * 13 + 7);
          const bxBase = c * colW + offset;
          const by = r * rowH;

          // Draw primary brick plus wrap copy if it crosses x = size
          const wrapXs = bxBase + colW > size ? [bxBase, bxBase - size] : [bxBase];
          for (const bx of wrapXs) {
            const x = bx + pad;
            const y = by + pad;
            const w = colW - pad * 2;
            const h = rowH - pad * 2;

            ctx.fillStyle = fill;
            ctx.fillRect(x, y, w, h);

            // Sunlit top brick chamfer + weathered underside lip
            ctx.fillStyle = 'rgba(255, 224, 194, 0.17)';
            ctx.fillRect(x, y, w, 2.2 * scale);
            ctx.fillStyle = 'rgba(64, 24, 14, 0.14)';
            ctx.fillRect(x, y + h - 2.2 * scale, w, 2.2 * scale);

            // Hand-fired clay grain speckles inside each brick
            const clayDabs = Math.max(2, Math.round(4 * config.grainIntensity));
            for (let d = 0; d < clayDabs; d++) {
              const dx = x + 3 * scale + speckSeed() * Math.max(2, w - 6 * scale);
              const dy = y + 3 * scale + speckSeed() * Math.max(2, h - 6 * scale);
              ctx.fillStyle =
                d % 2 === 0 ? 'rgba(255, 212, 178, 0.12)' : 'rgba(72, 26, 16, 0.14)';
              ctx.fillRect(dx, dy, (4 + speckSeed() * 8) * scale, (1.6 + speckSeed() * 2.4) * scale);
            }

            // Softened mortar joint border (32% opacity — muted interior seam hierarchy)
            ctx.strokeStyle = `rgba(74, 42, 28, ${seamAlpha(0.32).toFixed(3)})`;
            ctx.lineWidth = 1.15 * scale;
            ctx.strokeRect(x, y, w, h);
          }
        }
      }
      break;
    }

    case 'terracotta_pavers': {
      const cells = 4;
      const cell = size / cells;
      const paverTones = ['#CF7551', '#C66A46', '#D67F5A', '#BF6240'];
      ctx.fillStyle = '#9D836E';
      ctx.fillRect(0, 0, size, size);
      const pad = 2.5 * scale;
      for (let gy = 0; gy < cells; gy++) {
        for (let gx = 0; gx < cells; gx++) {
          const x0 = gx * cell + pad;
          const y0 = gy * cell + pad;
          const w = cell - pad * 2;
          const h = cell - pad * 2;
          ctx.fillStyle = paverTones[(gx * 3 + gy * 5) % paverTones.length];
          ctx.beginPath();
          ctx.roundRect(x0, y0, w, h, 4 * scale);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 224, 198, 0.18)';
          ctx.fillRect(x0 + 2 * scale, y0 + 2 * scale, w - 4 * scale, 2.5 * scale);
          ctx.strokeStyle = `rgba(84, 42, 26, ${seamAlpha(0.32).toFixed(3)})`;
          ctx.lineWidth = 1.4 * scale;
          ctx.stroke();
        }
      }
      break;
    }
  }

  return canvas;
}
