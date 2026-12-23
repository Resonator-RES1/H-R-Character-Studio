/**
 * Hearth & Roast — Texture Pack 03: Irregular Flagstones, Pantry Checker Tiles & Chiseled Stone Footing
 *
 * Covers:
 * - `flagstone` (#C8C0B2 / #B6AEA0): Organic hand-cut polygonal stone blocks
 *   with per-stone warmth shifts, chiseled edge bevels, softened 35% mortar joints,
 *   and subtle sage moss flecks tucked strictly inside outer mortar crevices.
 * - `cream_checker_tile` (#F2E7D3 & #E3D4BC): Low-contrast warm glazed ceramic
 *   tiles with subtle mineral speckling, softened grout lines, and faint
 *   center-walkway wear patina.
 * - `cut_stone` (#B6AEA0): Recessed, chiseled ashlar stone footing blocks with
 *   weathered mortar joints and sunlit upper chamfers.
 */

import { MaterialStyleResolver } from './slots';
import {
  ResolvedTexturePackConfig,
  createSurfaceCanvas,
  mulberry32,
  seedFromSlotId,
} from './prng';

export type StoneTilesSlotId = 'cream_checker_tile' | 'flagstone' | 'cut_stone';

export const STONE_TILES_SLOTS: readonly StoneTilesSlotId[] = [
  'cream_checker_tile',
  'flagstone',
  'cut_stone',
] as const;

interface FlagstonePoly {
  pts: ReadonlyArray<[number, number]>;
  fill: string;
}

/**
 * Hand-cut irregular stone blocks defined in 256×256 tile space.
 * Boundary stones wrap toroidally across X/Y so adjacent world tiles interlock seamlessly.
 */
const ORGANIC_FLAGSTONES: readonly FlagstonePoly[] = [
  {
    fill: '#CEC6B8',
    pts: [
      [8, 6],
      [96, 5],
      [112, 24],
      [104, 72],
      [48, 82],
      [6, 68],
    ],
  },
  {
    fill: '#BEB6A8',
    pts: [
      [122, 6],
      [212, 5],
      [246, 20],
      [248, 78],
      [190, 92],
      [118, 76],
    ],
  },
  {
    fill: '#B6AEA0',
    pts: [
      [6, 86],
      [78, 89],
      [92, 124],
      [80, 166],
      [14, 164],
      [4, 128],
    ],
  },
  {
    fill: '#D2CABC',
    pts: [
      [100, 88],
      [184, 98],
      [246, 88],
      [250, 146],
      [210, 166],
      [104, 162],
      [94, 124],
    ],
  },
  {
    fill: '#C6BEB0',
    pts: [
      [8, 174],
      [122, 172],
      [140, 206],
      [128, 248],
      [26, 250],
      [5, 224],
    ],
  },
  {
    fill: '#BAB2A4',
    pts: [
      [148, 174],
      [244, 170],
      [250, 222],
      [232, 249],
      [142, 248],
      [138, 208],
    ],
  },
];

function traceRoundedPolygon(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<[number, number]>,
  scale: number,
  cornerRadius: number
): void {
  const n = pts.length;
  if (n < 3) return;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const vx1 = prev[0] - curr[0];
    const vy1 = prev[1] - curr[1];
    const vx2 = next[0] - curr[0];
    const vy2 = next[1] - curr[1];
    const l1 = Math.hypot(vx1, vy1) || 1;
    const l2 = Math.hypot(vx2, vy2) || 1;
    const r = Math.min(cornerRadius, l1 * 0.28, l2 * 0.28);
    const p1x = (curr[0] + (vx1 / l1) * r) * scale;
    const p1y = (curr[1] + (vy1 / l1) * r) * scale;
    const p2x = (curr[0] + (vx2 / l2) * r) * scale;
    const p2y = (curr[1] + (vy2 / l2) * r) * scale;
    if (i === 0) {
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
    } else {
      ctx.lineTo(p1x, p1y);
    }
    ctx.quadraticCurveTo(curr[0] * scale, curr[1] * scale, p2x, p2y);
  }
  ctx.closePath();
}

export function paintStoneTilesSwatch(
  slotId: StoneTilesSlotId,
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
    if (slotId === 'cream_checker_tile') {
      const cells = 4;
      const cell = size / cells;
      for (let gy = 0; gy < cells; gy++) {
        for (let gx = 0; gx < cells; gx++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#F3E8D4' : '#E4D6BE';
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
      ctx.strokeStyle = `rgba(116, 98, 78, ${seamAlpha(0.24).toFixed(3)})`;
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
    } else if (slotId === 'flagstone') {
      ctx.fillStyle = '#9D9588';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < ORGANIC_FLAGSTONES.length; i++) {
        const stone = ORGANIC_FLAGSTONES[i];
        traceRoundedPolygon(ctx, stone.pts, scale, 7);
        ctx.fillStyle = i % 2 === 0 ? '#CBC3B5' : '#C0B8AA';
        ctx.fill();
        ctx.strokeStyle = `rgba(82, 74, 64, ${seamAlpha(0.32).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.4 * scale);
        ctx.stroke();
      }
    } else if (slotId === 'cut_stone') {
      const rows = 4;
      const cols = 2;
      const rowH = size / rows;
      const colW = size / cols;
      ctx.fillStyle = '#B8B0A2';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = `rgba(66, 58, 48, ${seamAlpha(0.26).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(size, y + 0.5);
        ctx.stroke();
        const off = r % 2 === 0 ? 0 : colW * 0.5;
        for (let c = 0; c < cols; c++) {
          const x = (c * colW + off) % size;
          ctx.beginPath();
          ctx.moveTo(x + 0.5, y);
          ctx.lineTo(x + 0.5, y + rowH);
          ctx.stroke();
        }
      }
    }
    return canvas;
  }

  switch (slotId) {
    case 'cream_checker_tile': {
      // Pantry Checker Tiles (#F2E7D3 & #E3D4BC): Low-contrast warm glazed ceramic,
      // subtle mineral speckling, softened grout lines (28%), and faint center-walkway wear.
      const cells = 4;
      const cell = size / cells;
      const lightVariants = ['#F4EAD7', '#F2E7D3', '#EFE3CE', '#F5ECDA'];
      const warmVariants = ['#E5D6BF', '#E3D4BC', '#DFD0B7', '#E7D8C2'];
      const specks = Math.max(4, Math.round(14 * config.grainIntensity));

      for (let gy = 0; gy < cells; gy++) {
        for (let gx = 0; gx < cells; gx++) {
          const alt = (gx + gy) % 2 === 0;
          const x0 = gx * cell;
          const y0 = gy * cell;
          const palette = alt ? lightVariants : warmVariants;
          ctx.fillStyle = palette[(gx * 3 + gy * 5) % palette.length];
          ctx.fillRect(x0, y0, cell, cell);

          // Soft glazed bevel highlight (upper-left) and subtle underside shade
          ctx.fillStyle = alt ? 'rgba(255, 253, 246, 0.30)' : 'rgba(255, 250, 238, 0.17)';
          ctx.fillRect(x0 + 2 * scale, y0 + 2 * scale, cell - 4 * scale, 2.8 * scale);
          ctx.fillRect(x0 + 2 * scale, y0 + 2 * scale, 2.8 * scale, cell - 4 * scale);
          ctx.fillStyle = 'rgba(148, 124, 96, 0.08)';
          ctx.fillRect(x0 + 2 * scale, y0 + cell - 3.8 * scale, cell - 4 * scale, 2.4 * scale);

          // Subtle ceramic glaze speckling (±2.5% warm mineral flecks)
          for (let s = 0; s < specks; s++) {
            const sx = x0 + 5 * scale + rand() * (cell - 10 * scale);
            const sy = y0 + 5 * scale + rand() * (cell - 10 * scale);
            ctx.fillStyle =
              s % 2 === 0 ? 'rgba(255, 253, 248, 0.24)' : 'rgba(136, 114, 88, 0.12)';
            ctx.beginPath();
            ctx.arc(sx, sy, (0.75 + rand() * 1.35) * scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Faint center-walkway glaze wear sheen (soft radial patina inside tile)
      const wearGrad = ctx.createRadialGradient(
        size * 0.5,
        size * 0.5,
        size * 0.05,
        size * 0.5,
        size * 0.5,
        size * 0.44
      );
      wearGrad.addColorStop(0.0, 'rgba(255, 252, 244, 0.10)');
      wearGrad.addColorStop(0.6, 'rgba(214, 194, 166, 0.04)');
      wearGrad.addColorStop(1.0, 'rgba(214, 194, 166, 0.0)');
      ctx.fillStyle = wearGrad;
      ctx.fillRect(0, 0, size, size);

      // Softened warm-brown/grey grout lines (28% opacity — muted interior seam hierarchy)
      ctx.strokeStyle = `rgba(116, 98, 78, ${seamAlpha(0.28).toFixed(3)})`;
      ctx.lineWidth = 1.9 * scale;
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
      break;
    }

    case 'flagstone': {
      // Patio Flagstones (#C8C0B2 / #B6AEA0): Organic hand-cut stone blocks with
      // per-stone warmth shifts, chiseled edge bevels, softened 35% mortar seams,
      // and subtle sage moss flecks tucked inside mortar crevices.
      ctx.fillStyle = '#8F877A';
      ctx.fillRect(0, 0, size, size);

      // Subtle gritty mortar bed texture
      for (let i = 0; i < Math.round(90 * config.grainIntensity); i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(66, 60, 52, 0.16)' : 'rgba(214, 206, 192, 0.12)';
        ctx.fillRect(rand() * size, rand() * size, 2.2 * scale, 2.2 * scale);
      }

      const mottles = Math.max(4, Math.round(10 * config.grainIntensity));
      for (const stone of ORGANIC_FLAGSTONES) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [px, py] of stone.pts) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }

        ctx.save();
        traceRoundedPolygon(ctx, stone.pts, scale, 7);
        ctx.fillStyle = stone.fill;
        ctx.fill();
        ctx.clip();

        // Organic mineral mottling inside each hand-cut stone
        for (let m = 0; m < mottles; m++) {
          ctx.fillStyle =
            m % 2 === 0 ? 'rgba(255, 250, 240, 0.13)' : 'rgba(94, 86, 74, 0.10)';
          ctx.beginPath();
          ctx.ellipse(
            (minX + rand() * (maxX - minX)) * scale,
            (minY + rand() * (maxY - minY)) * scale,
            (8 + rand() * 16) * scale,
            (5 + rand() * 10) * scale,
            rand() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Chiseled upper-left sunlit bevel & lower-right shadow bevel
        ctx.save();
        ctx.translate(2.4 * scale, 2.4 * scale);
        traceRoundedPolygon(ctx, stone.pts, scale, 7);
        ctx.strokeStyle = 'rgba(255, 252, 244, 0.36)';
        ctx.lineWidth = 3.2 * scale;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(-2.4 * scale, -2.4 * scale);
        traceRoundedPolygon(ctx, stone.pts, scale, 7);
        ctx.strokeStyle = 'rgba(68, 60, 50, 0.24)';
        ctx.lineWidth = 3.2 * scale;
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // Softened mortar crevice outline (35% warm umber-grey — muted seam hierarchy)
        traceRoundedPolygon(ctx, stone.pts, scale, 7);
        ctx.strokeStyle = `rgba(82, 74, 64, ${seamAlpha(0.35).toFixed(3)})`;
        ctx.lineWidth = 1.65 * scale;
        ctx.stroke();
      }

      // Subtle sage moss flecks tucked strictly inside outer mortar crevices
      const mortarJointAnchors: Array<[number, number, number, number]> = [
        [114, 14, 112, 74],
        [94, 102, 88, 160],
        [136, 182, 134, 244],
        [14, 80, 82, 84],
        [124, 86, 240, 86],
        [16, 168, 130, 170],
        [152, 168, 242, 168],
      ];
      for (const [ax0, ay0, ax1, ay1] of mortarJointAnchors) {
        const tufts = 2 + Math.floor(rand() * 2);
        for (let t = 0; t < tufts; t++) {
          const frac = 0.14 + rand() * 0.72;
          const mx = (ax0 + (ax1 - ax0) * frac + (rand() - 0.5) * 2.2) * scale;
          const my = (ay0 + (ay1 - ay0) * frac + (rand() - 0.5) * 2.2) * scale;
          ctx.fillStyle =
            t % 2 === 0 ? 'rgba(104, 136, 86, 0.68)' : 'rgba(128, 156, 102, 0.58)';
          ctx.beginPath();
          ctx.ellipse(
            mx,
            my,
            (3.0 + rand() * 2.2) * scale,
            (1.6 + rand() * 1.3) * scale,
            rand() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      break;
    }

    case 'cut_stone': {
      // Recessed, chiseled #B6AEA0 ashlar stone footing blocks & glasshouse 0.35T curb
      // with weathered mortar joints (muted 32% opacity) and chiseled top chamfers.
      const rows = 4;
      const cols = 2;
      const rowH = size / rows;
      const colW = size / cols;
      ctx.fillStyle = '#8A8377';
      ctx.fillRect(0, 0, size, size);

      const tones = ['#B6AEA0', '#BEB6A8', '#ABA395', '#C2BAB0', '#B1A99B', '#B9B1A3'];
      const pad = 2.0 * scale;

      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 0 ? 0 : colW * 0.5;
        for (let c = 0; c < cols; c++) {
          const tone = tones[(r * 3 + c * 2 + Math.abs(config.seedOffset)) % tones.length];
          const bxBase = c * colW + off;
          const by = r * rowH;
          const wrapXs = bxBase + colW > size ? [bxBase, bxBase - size] : [bxBase];
          const stoneRand = mulberry32(r * 73 + c * 41 + config.seedOffset * 19 + 5);

          for (const bx of wrapXs) {
            const x = bx + pad;
            const y = by + pad;
            const w = colW - pad * 2;
            const h = rowH - pad * 2;

            ctx.fillStyle = tone;
            ctx.fillRect(x, y, w, h);

            // Chiseled sunlit top bevel & undercut bottom shadow
            ctx.fillStyle = 'rgba(255, 252, 244, 0.24)';
            ctx.fillRect(x, y, w, 3.0 * scale);
            ctx.fillStyle = 'rgba(54, 48, 42, 0.18)';
            ctx.fillRect(x, y + h - 2.6 * scale, w, 2.6 * scale);

            // Chiseled mineral dressing marks
            const marks = Math.max(3, Math.round(6 * config.grainIntensity));
            for (let m = 0; m < marks; m++) {
              ctx.fillStyle =
                m % 2 === 0 ? 'rgba(255, 252, 245, 0.11)' : 'rgba(64, 58, 50, 0.10)';
              ctx.fillRect(
                x + 4 * scale + stoneRand() * Math.max(4, w - 16 * scale),
                y + 4 * scale + stoneRand() * Math.max(4, h - 10 * scale),
                (8 + stoneRand() * 14) * scale,
                (1.8 + stoneRand() * 2.2) * scale
              );
            }

            // Softened ashlar mortar seam (32% opacity)
            ctx.strokeStyle = `rgba(66, 58, 48, ${seamAlpha(0.32).toFixed(3)})`;
            ctx.lineWidth = 1.4 * scale;
            ctx.strokeRect(x, y, w, h);
          }
        }
      }
      break;
    }
  }

  return canvas;
}
