/**
 * Hearth & Roast — Texture Pack 02: Hand-Hewn Timber & Honey-Oak Planking
 *
 * Covers:
 * - `oak_floorboards` (#D99E59 / #C98B48): 100% seamlessly tiled staggered
 *   running-bond planks with ±6% per-plank tonal variance, wrapped longitudinal
 *   wood-grain streaks, and muted umber seam lines (#6E452A at 35% alpha).
 * - `umber_timber` (#54331C / #6E452A): Hand-hewn longitudinal chiseled grain,
 *   subtle top-bevel edge highlights, and contact-shading bands for post-to-beam
 *   and knee-brace joints.
 * - `bakeClosedSignTexture()`: 22:45 Closing phase wooden entry plaque.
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

export type TimberOakSlotId = 'oak_floorboards' | 'umber_timber';

export const TIMBER_OAK_SLOTS: readonly TimberOakSlotId[] = [
  'oak_floorboards',
  'umber_timber',
] as const;

export function paintTimberOakSwatch(
  slotId: TimberOakSlotId,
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
    if (slotId === 'oak_floorboards') {
      const rows = 8;
      const rowH = size / rows;
      const jointPairs: ReadonlyArray<[number, number]> = [
        [0.16, 0.66],
        [0.38, 0.88],
        [0.08, 0.56],
        [0.28, 0.78],
      ];
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const [fA, fB] = jointPairs[r % jointPairs.length];
        const jointA = Math.round(fA * size);
        const jointB = Math.round(fB * size);
        ctx.fillStyle = r % 2 === 0 ? '#DCA25E' : '#D49854';
        ctx.fillRect(0, y, jointA, rowH);
        ctx.fillRect(jointB, y, size - jointB, rowH);
        ctx.fillStyle = r % 2 === 0 ? '#D49854' : '#DCA25E';
        ctx.fillRect(jointA, y, jointB - jointA, rowH);

        ctx.strokeStyle = `rgba(110, 69, 42, ${seamAlpha(0.28).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(size, y + 0.5);
        ctx.stroke();
        for (const jx of [jointA, jointB]) {
          ctx.beginPath();
          ctx.moveTo(jx + 0.5, y);
          ctx.lineTo(jx + 0.5, y + rowH);
          ctx.stroke();
        }
      }
    } else if (slotId === 'umber_timber') {
      // Crisp flat structural umber fill with subtle clean trim bevels (zero wood streaks/chisel noise)
      ctx.fillStyle = '#5D3A22';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(232, 186, 140, 0.14)';
      ctx.fillRect(0, 0, size, 4 * scale);
      ctx.fillStyle = 'rgba(43, 27, 23, 0.14)';
      ctx.fillRect(0, size - 5 * scale, size, 5 * scale);
    }
    return canvas;
  }

  switch (slotId) {
    case 'oak_floorboards': {
      // Staggered running-bond honey-oak planks (#D99E59 / #C98B48) with ±6% tonal
      // variance. Each row has TWO staggered end-joints (jointA, jointB) so the plank
      // spanning the wrap boundary (0 <-> size) shares the exact same tone on both
      // edges — guaranteeing zero phantom vertical color seams across L/U rooms.
      const rows = 8;
      const rowH = size / rows;
      const plankPalette = [
        '#E1AD69', // +5.8%
        '#D99E59', // base
        '#CC8F4B', // -4.5%
        '#D59954', // -1.5%
        '#C98B48', // -6.0%
        '#DFA965', // +4.5%
        '#D0934F', // -3.5%
        '#DCA25E', // +2.2%
      ];
      // Deterministic staggered joint pairs (fractions of tile width)
      const jointPairs: ReadonlyArray<[number, number]> = [
        [0.16, 0.66],
        [0.38, 0.88],
        [0.08, 0.56],
        [0.28, 0.78],
        [0.46, 0.94],
        [0.20, 0.70],
        [0.34, 0.84],
        [0.12, 0.60],
      ];

      const grainPasses = Math.max(3, Math.round(6 * config.grainIntensity));
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const [fA, fB] = jointPairs[r % jointPairs.length];
        const jointA = Math.round(fA * size);
        const jointB = Math.round(fB * size);

        // Wrap-spanning plank covers [0..jointA] and [jointB..size] with identical tone
        const wrapTone = plankPalette[(r * 2) % plankPalette.length];
        const midTone = plankPalette[(r * 2 + 3) % plankPalette.length];

        ctx.fillStyle = wrapTone;
        ctx.fillRect(0, y, jointA, rowH);
        ctx.fillRect(jointB, y, size - jointB, rowH);
        ctx.fillStyle = midTone;
        ctx.fillRect(jointA, y, jointB - jointA, rowH);

        // Subtle warm-amber plank top chamfer catchlight + soft lower lip shadow
        ctx.fillStyle = 'rgba(255, 234, 198, 0.14)';
        ctx.fillRect(0, y + 1 * scale, size, 2.0 * scale);
        ctx.fillStyle = 'rgba(98, 58, 28, 0.08)';
        ctx.fillRect(0, y + rowH - 2.0 * scale, size, 2.0 * scale);

        // Soft longitudinal wood grain streaks — start & end at identical gy for seamless X wrap
        ctx.lineWidth = 1.05 * scale;
        for (let g = 0; g < grainPasses; g++) {
          const gy = y + 3.5 * scale + rand() * (rowH - 7 * scale);
          const wave = (rand() - 0.5) * 3.4 * scale;
          ctx.strokeStyle =
            g % 2 === 0 ? 'rgba(110, 69, 42, 0.16)' : 'rgba(248, 214, 162, 0.13)';
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(size * 0.25, gy + wave, size * 0.75, gy - wave, size, gy);
          ctx.stroke();
        }

        // Occasional subtle oval knot tucked safely inside plank span
        if (rand() > 0.52) {
          const kx = jointA + 14 * scale + rand() * Math.max(8, jointB - jointA - 28 * scale);
          const ky = y + rowH * (0.36 + rand() * 0.28);
          ctx.fillStyle = 'rgba(96, 56, 28, 0.13)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 6.2 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Staggered vertical plank end-joints (#6E452A at ~32% alpha)
        ctx.strokeStyle = `rgba(110, 69, 42, ${seamAlpha(0.32).toFixed(3)})`;
        ctx.lineWidth = 1.45 * scale;
        for (const jx of [jointA, jointB]) {
          ctx.beginPath();
          ctx.moveTo(jx + 0.5, y);
          ctx.lineTo(jx + 0.5, y + rowH);
          ctx.stroke();
        }

        // Horizontal plank seam (#6E452A at 35% alpha — Pack 02 Ink Hierarchy)
        ctx.strokeStyle = `rgba(110, 69, 42, ${seamAlpha(0.35).toFixed(3)})`;
        ctx.lineWidth = 1.55 * scale;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(size, y + 0.5);
        ctx.stroke();
      }
      break;
    }

    case 'umber_timber': {
      // Hand-Hewn Structural Timber (#54331C / #6E452A):
      // Subtle top-bevel edge highlight, rich longitudinal chiseled grain, and
      // contact-shading falloff near top/bottom beam faces for post-to-beam joints.
      const vGrad = ctx.createLinearGradient(0, 0, 0, size);
      vGrad.addColorStop(0.0, '#865838'); // top-bevel catchlight edge
      vGrad.addColorStop(0.08, '#73492D');
      vGrad.addColorStop(0.22, '#6E452A'); // primary warm umber body
      vGrad.addColorStop(0.74, '#5E3921');
      vGrad.addColorStop(0.92, '#54331C'); // deep roasted umber lower body
      vGrad.addColorStop(1.0, '#432614'); // contact shadow underside
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, size, size);

      // Subtle hand-planed top-bevel edge highlight ribbon
      ctx.fillStyle = 'rgba(232, 186, 140, 0.24)';
      ctx.fillRect(0, 0, size, 7 * scale);
      ctx.fillStyle = 'rgba(43, 27, 23, 0.22)';
      ctx.fillRect(0, size - 9 * scale, size, 9 * scale);

      // Hand-hewn chiseled facet streaks (wrapped seamlessly across X)
      const chiselMarks = Math.max(8, Math.round(18 * config.grainIntensity));
      for (let i = 0; i < chiselMarks; i++) {
        const cx = rand() * size;
        const cy = 10 * scale + rand() * (size - 20 * scale);
        const cw = (24 + rand() * 44) * scale;
        const ch = (3 + rand() * 5) * scale;
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(182, 130, 86, 0.095)' : 'rgba(43, 27, 23, 0.14)';
        for (const ox of [-size, 0, size]) {
          if (cx + ox + cw < 0 || cx + ox > size) continue;
          ctx.fillRect(cx + ox, cy, cw, ch);
        }
      }

      // Rich longitudinal oak fibers (start & end at identical y for seamless repeat)
      const fiberCount = Math.max(20, Math.round(46 * config.grainIntensity));
      for (let i = 0; i < fiberCount; i++) {
        const y = (i / fiberCount) * size;
        const wave = (rand() - 0.5) * 4.2 * scale;
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(43, 27, 23, ${seamAlpha(0.28).toFixed(3)})`
            : 'rgba(176, 126, 82, 0.20)';
        ctx.lineWidth = (1.1 + (i % 2) * 0.45) * scale;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.28, y + wave, size * 0.72, y - wave, size, y);
        ctx.stroke();
      }
      break;
    }
  }

  return canvas;
}

/**
 * Hand-crafted wooden hanging "CLOSED" door sign texture for the 22:45 Closing phase.
 */
export function bakeClosedSignTexture(): Texture {
  const w = 128;
  const h = 64;
  const canvas = createSurfaceCanvas(w, h);
  const ctx = canvas?.getContext('2d') ?? null;
  if (ctx) {
    // Warm cream-oak wooden plaque
    ctx.fillStyle = '#EFE1C6';
    ctx.fillRect(0, 0, w, h);

    // Subtle wood plank grain
    ctx.strokeStyle = 'rgba(110, 69, 42, 0.16)';
    ctx.lineWidth = 1.5;
    for (let y = 10; y < h; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Double espresso-ink storybook border
    ctx.strokeStyle = '#2B1B17';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.strokeStyle = '#8B5E34';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Crisp hand-lettered CLOSED typography
    ctx.fillStyle = '#2B1B17';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CLOSED', w * 0.5, h * 0.52);
  }
  return createCanvasTexture(canvas, false);
}
