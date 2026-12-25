/**
 * Hearth & Roast — Deterministic Procedural Swatch Canvas2D Painter
 *
 * Paints tactile, storybook/gouache & Studio-PBR procedural textures for any
 * `SwatchDefinition` across Packs 01–07. Live-responsive to `brushGrain`,
 * `seamContrast`, `stippleDensity`, `inkWeight`, `patina`, `roughness`, and `metalness`.
 */

import type { SwatchDefinition } from './types';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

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

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function parseHexRgb(hex: string): Rgb {
  const clean = hex.replace('#', '').trim();
  const num = Number.parseInt(clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean, 16);
  if (!Number.isFinite(num)) return { r: 160, g: 150, b: 140 };
  return {
    r: (num >> 16) & 0xff,
    g: (num >> 8) & 0xff,
    b: num & 0xff,
  };
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shadeRgb(rgb: Rgb, delta: number, alpha = 1): string {
  return `rgba(${clampByte(rgb.r + delta)},${clampByte(rgb.g + delta)},${clampByte(rgb.b + delta)},${alpha})`;
}

function mixRgb(a: Rgb, b: Rgb, t: number, alpha = 1): string {
  const k = Math.max(0, Math.min(1, t));
  return `rgba(${clampByte(a.r + (b.r - a.r) * k)},${clampByte(a.g + (b.g - a.g) * k)},${clampByte(a.b + (b.b - a.b) * k)},${alpha})`;
}

function paintBrushAndStipple(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, stippleDensity } = swatch.proceduralParams;
  const grainCount = Math.round(28 * Math.max(0, Math.min(2, brushGrain)));
  for (let i = 0; i < grainCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = size * (0.06 + rng() * 0.16);
    const delta = (rng() - 0.5) * 32 * brushGrain;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, shadeRgb(rgb, delta, 0.22));
    grad.addColorStop(1, shadeRgb(rgb, delta, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  const dots = Math.round(140 * Math.max(0, Math.min(2, stippleDensity)));
  for (let i = 0; i < dots; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.6 + rng() * (size / 96);
    const dark = rng() > 0.45;
    ctx.fillStyle = shadeRgb(rgb, dark ? -34 : 26, 0.16 * Math.min(1.6, stippleDensity));
    ctx.fillRect(x, y, r, r);
  }
}

function paintPlaster(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, seamContrast, inkWeight } = swatch.proceduralParams;
  ctx.fillStyle = swatch.baseColor;
  ctx.fillRect(0, 0, size, size);

  // Soft gouache mottling clouds (clamp brushGrain to prevent unbounded loop DoS)
  const safeGrain = Math.max(0, Math.min(2, Number.isFinite(brushGrain) ? brushGrain : 0.4));
  const clouds = Math.round(18 + safeGrain * 18);
  for (let i = 0; i < clouds; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = size * (0.1 + rng() * 0.22);
    const ry = rx * (0.65 + rng() * 0.6);
    const delta = (rng() - 0.48) * 34 * Math.max(0.3, safeGrain);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, shadeRgb(rgb, delta, 0.28));
    g.addColorStop(1, shadeRgb(rgb, delta, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wall cap subtle horizontal trim ledge
  if (swatch.id.includes('cap') || swatch.tags.includes('cap')) {
    const y = size * 0.28;
    ctx.fillStyle = shadeRgb(rgb, -24, 0.42 * seamContrast);
    ctx.fillRect(0, y, size, Math.max(2, size * 0.05));
    ctx.fillStyle = shadeRgb(rgb, 24, 0.55);
    ctx.fillRect(0, y - Math.max(1.5, size * 0.025), size, Math.max(1.5, size * 0.025));
  }

  // Subtle hairline plaster crazing for weathered/gouache styles
  const cracks = Math.round(2 + inkWeight * 2);
  ctx.strokeStyle = shadeRgb(rgb, -56, Math.min(0.45, 0.14 * seamContrast * inkWeight));
  ctx.lineWidth = Math.max(0.7, (size / 140) * inkWeight);
  for (let c = 0; c < cracks; c++) {
    let px = rng() * size;
    let py = rng() * size;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 5; s++) {
      px += (rng() - 0.5) * size * 0.22;
      py += (rng() - 0.35) * size * 0.22;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

function paintTimber(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, seamContrast, inkWeight } = swatch.proceduralParams;
  ctx.fillStyle = swatch.baseColor;
  ctx.fillRect(0, 0, size, size);

  const plankCount = swatch.id.includes('bark') || swatch.id.includes('charred') ? 5 : 4;
  const plankH = size / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const toneShift = (rng() - 0.5) * 24;
    ctx.fillStyle = shadeRgb(rgb, toneShift, 0.85);
    ctx.fillRect(0, py, size, plankH);

    // Linocut / wood-grain fibers along each plank
    const fiberLines = Math.round(10 + brushGrain * 14);
    for (let f = 0; f < fiberLines; f++) {
      const fy = py + rng() * plankH;
      const dark = rng() > 0.3;
      ctx.strokeStyle = shadeRgb(
        rgb,
        dark ? -32 : 20,
        Math.min(0.55, (0.14 + rng() * 0.16) * Math.max(0.35, brushGrain))
      );
      ctx.lineWidth = Math.max(0.6, (size / 150) * (0.6 + inkWeight * 0.45));
      ctx.beginPath();
      ctx.moveTo(0, fy);
      const wave = (rng() - 0.5) * plankH * 0.22;
      ctx.bezierCurveTo(
        size * 0.33,
        fy + wave,
        size * 0.66,
        fy - wave,
        size,
        fy
      );
      ctx.stroke();
    }

    // Plank horizontal bevel & seam ink
    ctx.fillStyle = shadeRgb(rgb, -68, Math.min(0.85, 0.48 * seamContrast * inkWeight));
    ctx.fillRect(0, py, size, Math.max(1.2, (size / 92) * Math.max(0.6, inkWeight)));
    ctx.fillStyle = shadeRgb(rgb, 26, Math.min(0.4, 0.22 * seamContrast));
    ctx.fillRect(0, py + Math.max(1.2, size / 92), size, Math.max(0.8, size / 140));

    // Staggered vertical plank butt-joint
    const jointX = ((p * 0.37 + 0.22) % 0.85 + 0.08) * size;
    ctx.fillStyle = shadeRgb(rgb, -64, Math.min(0.8, 0.42 * seamContrast * inkWeight));
    ctx.fillRect(jointX, py, Math.max(1, size / 100), plankH);
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

function paintMasonry(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, seamContrast, inkWeight } = swatch.proceduralParams;
  const isBrick =
    swatch.id.includes('brick') ||
    swatch.tags.includes('brick') ||
    swatch.id.includes('terracotta') ||
    swatch.id.includes('grouting');
  const isPebble = swatch.id.includes('pebble') || swatch.id.includes('river_rock');
  const isSlate = swatch.id.includes('slate') || swatch.id.includes('chalkboard');
  const isTerrazzo = swatch.id.includes('terrazzo') || swatch.tags.includes('terrazzo');
  const isMarble = swatch.id.includes('marble') || swatch.tags.includes('marble');

  if (isTerrazzo) {
    ctx.fillStyle = swatch.baseColor;
    ctx.fillRect(0, 0, size, size);
    const chips = Math.round(42 + brushGrain * 34);
    const chipColors = ['#C29648', '#E2CFA2', '#64666E', '#8E6B32', '#3B3D44'];
    for (let i = 0; i < chips; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = size * (0.018 + rng() * 0.045);
      const sides = 3 + Math.floor(rng() * 3);
      ctx.fillStyle = chipColors[Math.floor(rng() * chipColors.length)];
      ctx.beginPath();
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2 + rng() * 0.6;
        const rr = rad * (0.65 + rng() * 0.45);
        const px = cx + Math.cos(ang) * rr;
        const py = cy + Math.sin(ang) * rr;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    paintBrushAndStipple(ctx, size, rgb, swatch, rng);
    return;
  }

  if (isMarble) {
    ctx.fillStyle = swatch.baseColor;
    ctx.fillRect(0, 0, size, size);
    const veins = Math.round(5 + seamContrast * 5);
    for (let v = 0; v < veins; v++) {
      let x = rng() * size;
      let y = 0;
      ctx.strokeStyle = `rgba(222, 218, 210, ${Math.min(0.55, (0.14 + rng() * 0.24) * seamContrast)})`;
      ctx.lineWidth = Math.max(0.7, (size / 130) * (0.6 + rng() * 1.1));
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.35) * size * 0.24;
        y += size / 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    paintBrushAndStipple(ctx, size, rgb, swatch, rng);
    return;
  }

  // Mortar bed base
  const mortarRgb = isSlate
    ? { r: clampByte(rgb.r - 18), g: clampByte(rgb.g - 18), b: clampByte(rgb.b - 16) }
    : { r: clampByte(rgb.r * 0.56 + 44), g: clampByte(rgb.g * 0.56 + 40), b: clampByte(rgb.b * 0.56 + 34) };
  ctx.fillStyle = `rgb(${mortarRgb.r},${mortarRgb.g},${mortarRgb.b})`;
  ctx.fillRect(0, 0, size, size);

  if (isSlate && !swatch.id.includes('flagstone')) {
    // Layered cleft slate / chalkboard surface
    ctx.fillStyle = swatch.baseColor;
    ctx.fillRect(0, 0, size, size);
    const strata = Math.round(12 + brushGrain * 12);
    for (let i = 0; i < strata; i++) {
      const y = rng() * size;
      ctx.strokeStyle = shadeRgb(rgb, (rng() - 0.5) * 34, 0.22 * Math.max(0.4, seamContrast));
      ctx.lineWidth = 1 + rng() * (size / 36);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (rng() - 0.5) * size * 0.16);
      ctx.stroke();
    }
    paintBrushAndStipple(ctx, size, rgb, swatch, rng);
    return;
  }

  if (isPebble) {
    const cols = 4;
    const rows = 4;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5 + (rng() - 0.5) * 0.22) * cw;
        const cy = (r + 0.5 + (rng() - 0.5) * 0.22) * ch;
        const rx = cw * (0.36 + rng() * 0.1);
        const ry = ch * (0.32 + rng() * 0.12);
        const shift = (rng() - 0.5) * 44;
        ctx.fillStyle = shadeRgb(rgb, shift);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = shadeRgb(rgb, -68, Math.min(0.85, 0.52 * seamContrast * inkWeight));
        ctx.lineWidth = Math.max(1, (size / 110) * inkWeight);
        ctx.stroke();
      }
    }
    paintBrushAndStipple(ctx, size, rgb, swatch, rng);
    return;
  }

  // Running-bond bricks or ashlar stone blocks
  const rows = isBrick ? 6 : 4;
  const cols = isBrick ? 3 : 3;
  const rh = size / rows;
  const cw = size / cols;
  const gap = Math.max(1.5, (size / (isBrick ? 44 : 38)) * Math.max(0.5, seamContrast * 0.85));

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + gap * 0.5;
      const by = r * rh + gap * 0.5;
      const bw = cw - gap;
      const bh = rh - gap;
      const tone = (rng() - 0.5) * 32;
      ctx.fillStyle = shadeRgb(rgb, tone);
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, isBrick ? 1.5 : 3.5);
      ctx.fill();

      // Top highlight lip + bottom shadow edge
      ctx.fillStyle = shadeRgb(rgb, tone + 22, 0.35);
      ctx.fillRect(bx + 1, by + 1, Math.max(0, bw - 2), Math.max(1, bh * 0.16));
      ctx.strokeStyle = shadeRgb(rgb, -68, Math.min(0.8, 0.44 * seamContrast * inkWeight));
      ctx.lineWidth = Math.max(0.8, (size / 128) * inkWeight);
      ctx.stroke();

      // Mossy accents when tagged 'moss'
      if (swatch.tags.includes('moss') && rng() > 0.52) {
        ctx.fillStyle = 'rgba(72, 108, 58, 0.42)';
        ctx.fillRect(bx, by + bh - Math.max(2, bh * 0.24), bw * (0.4 + rng() * 0.5), Math.max(2, bh * 0.26));
      }
    }
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

function paintMetals(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, seamContrast, inkWeight, patina = 0.35 } = swatch.proceduralParams;
  // Anisotropic warm metallic sheen gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  const specBoost = Math.round(48 * (1 - swatch.roughness * 0.65) + 18 * swatch.metalness);
  grad.addColorStop(0, shadeRgb(rgb, specBoost));
  grad.addColorStop(0.45, swatch.baseColor);
  grad.addColorStop(0.75, shadeRgb(rgb, -Math.round(specBoost * 0.55)));
  grad.addColorStop(1, shadeRgb(rgb, Math.round(specBoost * 0.3)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft brushed anisotropic sheen lines
  const lines = Math.round(22 + brushGrain * 24);
  for (let i = 0; i < lines; i++) {
    const y = rng() * size;
    ctx.strokeStyle = shadeRgb(rgb, rng() > 0.5 ? 42 : -36, 0.14 * Math.max(0.3, brushGrain));
    ctx.lineWidth = Math.max(0.6, size / 130);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rng() - 0.5) * 4);
    ctx.stroke();
  }

  // Oxidation / verdigris / rust patina blooms
  if (patina > 0.25) {
    const isVerdigris = swatch.id.includes('verdigris') || swatch.tags.includes('verdigris');
    const isRust = swatch.id.includes('rust');
    const patinaTarget: Rgb = isVerdigris
      ? { r: 94, g: 162, b: 146 }
      : isRust
        ? { r: 152, g: 72, b: 42 }
        : { r: clampByte(rgb.r * 0.62), g: clampByte(rgb.g * 0.66), b: clampByte(rgb.b * 0.58) };
    const blooms = Math.round(8 + patina * 14);
    for (let i = 0; i < blooms; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rad = size * (0.08 + rng() * 0.22);
      const pg = ctx.createRadialGradient(x, y, 0, x, y, rad);
      pg.addColorStop(0, mixRgb(rgb, patinaTarget, 0.72, Math.min(0.45, patina * 0.32)));
      pg.addColorStop(1, mixRgb(rgb, patinaTarget, 0.72, 0));
      ctx.fillStyle = pg;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  // Pressed tin or riveted plate detail
  if (swatch.id.includes('pressed_tin') || swatch.id.includes('riveted') || swatch.id.includes('forged_iron')) {
    ctx.strokeStyle = shadeRgb(rgb, -60, Math.min(0.75, 0.45 * seamContrast * inkWeight));
    ctx.lineWidth = Math.max(1, size / 85);
    ctx.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
    const rivetPts = [
      [0.16, 0.16],
      [0.84, 0.16],
      [0.16, 0.84],
      [0.84, 0.84],
    ];
    for (const [rx, ry] of rivetPts) {
      ctx.fillStyle = shadeRgb(rgb, -48, 0.85);
      ctx.beginPath();
      ctx.arc(rx * size, ry * size, Math.max(2, size * 0.036), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shadeRgb(rgb, 48, 0.65);
      ctx.beginPath();
      ctx.arc(rx * size - 1, ry * size - 1, Math.max(1, size * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

function paintCeramicGlass(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { seamContrast, inkWeight } = swatch.proceduralParams;
  const isFluted = swatch.id.includes('fluted') || swatch.tags.includes('fluted');
  const isLeaded =
    swatch.id.includes('leaded') ||
    swatch.id.includes('conservatory') ||
    swatch.tags.includes('leaded');
  const isCrackle = swatch.id.includes('crackle') || swatch.tags.includes('crackle');
  const isMajolica = swatch.id.includes('majolica');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  const specAmp = swatch.shadingModel === 'flat_2d' ? 10 : 36;
  grad.addColorStop(0, shadeRgb(rgb, specAmp));
  grad.addColorStop(0.52, swatch.baseColor);
  grad.addColorStop(1, shadeRgb(rgb, -Math.round(specAmp * 0.65)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (isFluted) {
    const flutes = 12;
    const fw = size / flutes;
    for (let i = 0; i < flutes; i++) {
      const fx = i * fw;
      const fg = ctx.createLinearGradient(fx, 0, fx + fw, 0);
      fg.addColorStop(0, shadeRgb(rgb, -36, 0.55));
      fg.addColorStop(0.35, shadeRgb(rgb, 42, 0.45));
      fg.addColorStop(0.75, shadeRgb(rgb, -18, 0.35));
      fg.addColorStop(1, shadeRgb(rgb, -48, 0.62));
      ctx.fillStyle = fg;
      ctx.fillRect(fx, 0, fw, size);
    }
  } else if (swatch.shadingModel !== 'flat_2d') {
    // Specular glaze diagonal reflection sweep (only for 3D gouache/PBR swatches)
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.2);
    ctx.lineTo(size * 0.55, 0);
    ctx.lineTo(size * 0.78, 0);
    ctx.lineTo(0, size * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (isLeaded) {
    // Classic diamond/rounded Victorian mullion lattice
    ctx.strokeStyle = `rgba(38, 52, 50, ${Math.min(0.9, 0.62 * seamContrast * inkWeight)})`;
    ctx.lineWidth = Math.max(1.4, (size / 54) * Math.max(0.65, inkWeight));
    const step = size * 0.34;
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (isCrackle) {
    ctx.strokeStyle = shadeRgb(rgb, -62, Math.min(0.7, 0.38 * seamContrast * inkWeight));
    ctx.lineWidth = Math.max(0.7, size / 140);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 14; i++) {
      pts.push([rng() * size, rng() * size]);
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d < size * 0.42) {
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.stroke();
        }
      }
    }
  } else if (isMajolica) {
    // Hand-painted Mediterranean ivory geometric tile motif
    ctx.strokeStyle = 'rgba(248, 242, 230, 0.72)';
    ctx.lineWidth = Math.max(1.5, size / 48);
    ctx.strokeRect(size * 0.12, size * 0.12, size * 0.76, size * 0.76);
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

function paintTextilesFoliage(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const { brushGrain, seamContrast, inkWeight } = swatch.proceduralParams;
  ctx.fillStyle = swatch.baseColor;
  ctx.fillRect(0, 0, size, size);

  const isPlaid = swatch.id.includes('plaid');
  const isFoliage =
    swatch.id.includes('foliage') ||
    swatch.id.includes('kelp') ||
    swatch.tags.includes('foliage');

  if (isFoliage) {
    // Layered botanical gouache leaf dabs
    const leaves = Math.round(28 + brushGrain * 22);
    for (let i = 0; i < leaves; i++) {
      const lx = rng() * size;
      const ly = rng() * size;
      const lr = size * (0.07 + rng() * 0.11);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rng() * Math.PI * 2);
      ctx.fillStyle = shadeRgb(rgb, (rng() - 0.45) * 42, 0.78);
      ctx.beginPath();
      ctx.ellipse(0, 0, lr, lr * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shadeRgb(rgb, -48, 0.35 * inkWeight);
      ctx.lineWidth = Math.max(0.6, size / 140);
      ctx.stroke();
      ctx.restore();
    }
    paintBrushAndStipple(ctx, size, rgb, swatch, rng);
    return;
  }

  // Woven warp/weft crosshatch
  const step = Math.max(3, Math.round(size / 26));
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = shadeRgb(rgb, x % (step * 2) === 0 ? 16 : -18, 0.22 * seamContrast);
    ctx.fillRect(x, 0, Math.max(1, step * 0.45), size);
  }
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = shadeRgb(rgb, y % (step * 2) === 0 ? -16 : 16, 0.22 * seamContrast);
    ctx.fillRect(0, y, size, Math.max(1, step * 0.45));
  }

  if (isPlaid) {
    ctx.fillStyle = 'rgba(218, 198, 138, 0.24)';
    ctx.fillRect(size * 0.24, 0, size * 0.06, size);
    ctx.fillRect(0, size * 0.24, size, size * 0.06);
    ctx.fillStyle = 'rgba(20, 28, 22, 0.32)';
    ctx.fillRect(size * 0.62, 0, size * 0.14, size);
    ctx.fillRect(0, size * 0.62, size, size * 0.14);
  }

  paintBrushAndStipple(ctx, size, rgb, swatch, rng);
}

/**
 * Dedicated 2D illustrated paper / printmaking / storybook overlay pass
 * driven by `illustrationStyle`, `paperTexture`, and `flatness`.
 */
function paintFlat2dIllustrationPass(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition,
  rng: () => number
): void {
  const p = swatch.proceduralParams;
  const flatness = p.flatness ?? 1.0;
  const paperTex = Math.max(0, Math.min(2, p.paperTexture ?? 1.15));
  const style = p.illustrationStyle;

  // Soften 3D contrast smoothly according to flatness
  if (flatness > 0.25) {
    ctx.fillStyle = shadeRgb(rgb, 0, Math.min(0.46, flatness * 0.44));
    ctx.fillRect(0, 0, size, size);
  }

  if (style === 'watercolor') {
    // Wet-edge pigment blooms + cold-press cotton paper dimples
    const blooms = Math.round(7 + p.brushGrain * 6);
    for (let i = 0; i < blooms; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = size * (0.14 + rng() * 0.24);
      const wg = ctx.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad);
      const shift = (rng() - 0.45) * 32;
      wg.addColorStop(0, shadeRgb(rgb, shift + 16, 0.08));
      wg.addColorStop(0.78, shadeRgb(rgb, shift - 12, 0.14));
      wg.addColorStop(0.95, shadeRgb(rgb, shift - 36, 0.24 * Math.min(1.4, p.inkWeight)));
      wg.addColorStop(1, shadeRgb(rgb, shift - 20, 0));
      ctx.fillStyle = wg;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    const dimples = Math.round(160 * paperTex);
    for (let i = 0; i < dimples; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 0.8 + rng() * (size / 72);
      ctx.fillStyle = rng() > 0.45 ? 'rgba(255,250,242,0.16)' : shadeRgb(rgb, -28, 0.12);
      ctx.fillRect(x, y, r, r);
    }
  } else if (style === 'riso') {
    // Classic risograph halftone dot screen + slight soy-ink misregistration
    const step = Math.max(4, Math.round(size / 26));
    const dotR = Math.max(0.7, step * 0.22 * Math.min(1.45, 0.55 + paperTex * 0.5));
    for (let y = step * 0.5; y < size; y += step) {
      const rowShift = Math.floor(y / step) % 2 === 0 ? 0 : step * 0.5;
      for (let x = rowShift; x < size; x += step) {
        if (rng() < 0.15) continue;
        ctx.fillStyle = shadeRgb(rgb, -32, 0.18 * Math.min(1.5, paperTex));
        ctx.beginPath();
        ctx.arc(x + (rng() - 0.5) * 0.9, y + (rng() - 0.5) * 0.9, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Oatmeal fiber specks
    const fibers = Math.round(70 * paperTex);
    for (let i = 0; i < fibers; i++) {
      const fx = rng() * size;
      const fy = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,244,0.22)' : 'rgba(90,74,58,0.16)';
      ctx.fillRect(fx, fy, 1.2 + rng() * 2.2, 0.9);
    }
  } else if (style === 'pencil') {
    // Diagonal wax colored-pencil hatching & sketchbook paper tooth
    const strokes = Math.round(58 * Math.max(0.35, paperTex) * Math.max(0.5, p.brushGrain * 0.75));
    for (let i = 0; i < strokes; i++) {
      const sx = rng() * size * 1.4 - size * 0.2;
      const sy = rng() * size;
      const len = size * (0.18 + rng() * 0.34);
      const angle = (i % 3 === 0 ? -0.78 : -0.68) + (rng() - 0.5) * 0.1;
      const dark = rng() > 0.32;
      ctx.strokeStyle = dark
        ? shadeRgb(rgb, -34, 0.18 * Math.min(1.5, p.inkWeight))
        : 'rgba(255,252,245,0.24)';
      ctx.lineWidth = Math.max(0.7, (size / 140) * (0.7 + rng() * 0.8));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
      ctx.stroke();
    }
    const tooth = Math.round(140 * paperTex);
    for (let i = 0; i < tooth; i++) {
      ctx.fillStyle = 'rgba(255,250,240,0.18)';
      ctx.fillRect(rng() * size, rng() * size, 1.2, 1.2);
    }
  } else if (style === 'cut_paper') {
    // Clean matte cardstock with subtle random cellulose pulp fibers
    const fibers = Math.round(85 * paperTex);
    for (let i = 0; i < fibers; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const ang = rng() * Math.PI * 2;
      const len = 2 + rng() * (size / 26);
      ctx.strokeStyle =
        rng() > 0.48
          ? 'rgba(255,252,244,0.22)'
          : shadeRgb(rgb, -28, 0.16 * Math.min(1.4, paperTex));
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    // Crisp subtle die-cut paper edge bevel along tile perimeter
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, size / 110);
    ctx.strokeRect(1, 1, size - 2, size - 2);
  } else if (style === 'chalk_milk') {
    // Powdery fairy-tale chalk dust + optional stenciled lace pattern
    const puffs = Math.round(18 * Math.max(0.4, paperTex));
    for (let i = 0; i < puffs; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = size * (0.08 + rng() * 0.18);
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      cg.addColorStop(0, rng() > 0.4 ? 'rgba(255,252,246,0.22)' : shadeRgb(rgb, -22, 0.14));
      cg.addColorStop(1, 'rgba(255,252,246,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    const dust = Math.round(180 * paperTex);
    for (let i = 0; i < dust; i++) {
      ctx.fillStyle = rng() > 0.35 ? 'rgba(255,252,246,0.22)' : shadeRgb(rgb, -32, 0.14);
      ctx.fillRect(rng() * size, rng() * size, 1.1, 1.1);
    }
    if (swatch.id.includes('lace') || swatch.tags.includes('stencil')) {
      ctx.strokeStyle = shadeRgb(rgb, -42, 0.28 * Math.min(1.5, p.seamContrast));
      ctx.lineWidth = Math.max(0.9, size / 110);
      const step = size * 0.25;
      for (let y = step * 0.5; y < size; y += step) {
        for (let x = step * 0.5; x < size; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, step * 0.34, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }
}

export const LIGNE_CLAIRE_ROUGHNESS_MIN = 0.86;
export const LIGNE_CLAIRE_ROUGHNESS_MAX = 0.96;
export const LIGNE_CLAIRE_GLASS_HEX = '#8FD9EE';
export const LIGNE_CLAIRE_GLASS_ALPHA = 0.34;

export interface SwatchPaintOptions {
  /** When true, strips all micro-noise, mottling, speckles, and wood streaks for Ligne Claire mode */
  ligneClaire?: boolean;
}

export function isGlassSwatch(swatch: SwatchDefinition): boolean {
  return (
    swatch.category === 'ceramic_glass' &&
    (swatch.id.startsWith('glass.') || swatch.tags.includes('glass'))
  );
}

/**
 * Pure headless Zero Micro-Noise Vector Abstraction transform for Packs 01–15.
 * - When `isLigneClaire === false`: returns the original `SwatchDefinition` untouched,
 *   preserving 100% procedural grain/mottling/speckles/roughness for Toon/PBR/Gouache modes.
 * - When `isLigneClaire === true`: zeroes brush grain, stipple noise, patina, and paper tooth,
 *   clamps opaque roughness to soft matte `[0.86, 0.96]`, and upgrades glazing to sky-cyan `#8FD9EE`.
 */
export function applyLigneClaireSwatchAbstraction(
  swatch: SwatchDefinition,
  isLigneClaire: boolean
): SwatchDefinition {
  if (!isLigneClaire) return swatch;
  const glass = isGlassSwatch(swatch);
  const clampedRough = glass
    ? 0.12
    : Number(
        Math.max(
          LIGNE_CLAIRE_ROUGHNESS_MIN,
          Math.min(
            LIGNE_CLAIRE_ROUGHNESS_MAX,
            LIGNE_CLAIRE_ROUGHNESS_MIN + swatch.roughness * (LIGNE_CLAIRE_ROUGHNESS_MAX - LIGNE_CLAIRE_ROUGHNESS_MIN)
          )
        ).toFixed(3)
      );

  return {
    ...swatch,
    baseColor: glass ? LIGNE_CLAIRE_GLASS_HEX : swatch.baseColor,
    roughness: clampedRough,
    metalness: 0,
    proceduralParams: {
      ...swatch.proceduralParams,
      brushGrain: 0,
      stippleDensity: 0,
      patina: 0,
      paperTexture: 0,
      flatness: 1.0,
      seamContrast: Math.min(0.45, swatch.proceduralParams.seamContrast),
      inkWeight: Math.min(0.85, swatch.proceduralParams.inkWeight),
    },
  };
}

function paintLigneClaireVectorSwatch(
  ctx: CanvasRenderingContext2D,
  size: number,
  rgb: Rgb,
  swatch: SwatchDefinition
): void {
  const scale = size / 256;
  const seamAlpha = Math.min(0.32, Math.max(0.14, swatch.proceduralParams.seamContrast * 0.45));

  ctx.fillStyle = swatch.baseColor;
  ctx.fillRect(0, 0, size, size);

  if (isGlassSwatch(swatch)) {
    // Bright sky-cyan glazing (#8FD9EE) with crisp white diagonal vector reflection streaks
    ctx.fillStyle = LIGNE_CLAIRE_GLASS_HEX;
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(-0.68);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(-size, -52 * scale, size * 2, 16 * scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.fillRect(-size, -26 * scale, size * 2, 6 * scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fillRect(-size, 36 * scale, size * 2, 10 * scale);
    ctx.restore();
    ctx.strokeStyle = 'rgba(43, 82, 98, 0.22)';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    const mid = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(mid, 0);
    ctx.lineTo(mid, size);
    ctx.moveTo(0, mid);
    ctx.lineTo(size, mid);
    ctx.stroke();
    return;
  }

  if (swatch.category === 'timber') {
    const plankCount = 4;
    const plankH = size / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const py = p * plankH;
      ctx.fillStyle = shadeRgb(rgb, p % 2 === 0 ? 4 : -4, 1);
      ctx.fillRect(0, py, size, plankH);
      ctx.strokeStyle = shadeRgb(rgb, -62, seamAlpha);
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.beginPath();
      ctx.moveTo(0, py + 0.5);
      ctx.lineTo(size, py + 0.5);
      ctx.stroke();
      const jointX = (((p * 0.37 + 0.22) % 0.85) + 0.08) * size;
      ctx.beginPath();
      ctx.moveTo(jointX + 0.5, py);
      ctx.lineTo(jointX + 0.5, py + plankH);
      ctx.stroke();
    }
    return;
  }

  if (swatch.category === 'masonry') {
    const isBrick =
      swatch.id.includes('brick') ||
      swatch.tags.includes('brick') ||
      swatch.id.includes('terracotta');
    const rows = isBrick ? 8 : 4;
    const cols = isBrick ? 4 : 2;
    const rowH = size / rows;
    const colW = size / cols;
    ctx.strokeStyle = shadeRgb(rgb, -60, seamAlpha);
    ctx.lineWidth = Math.max(1, 1.2 * scale);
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
    return;
  }

  if (swatch.category === 'ceramic_glass') {
    const cells = 4;
    const cell = size / cells;
    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        ctx.fillStyle = shadeRgb(rgb, (gx + gy) % 2 === 0 ? 5 : -5, 1);
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
    ctx.strokeStyle = shadeRgb(rgb, -56, seamAlpha);
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    for (let i = 0; i <= cells; i++) {
      const pos = i * cell;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }
  }
}

const swatchCanvasCache = new Map<string, HTMLCanvasElement>();

export function buildSwatchCacheKey(
  swatch: SwatchDefinition,
  size: number,
  options?: SwatchPaintOptions
): string {
  const p = swatch.proceduralParams;
  return [
    swatch.id,
    swatch.baseColor,
    swatch.shadingModel,
    size,
    options?.ligneClaire ? 'lc' : 'std',
    Math.round(swatch.roughness * 100),
    Math.round(swatch.metalness * 100),
    Math.round(p.brushGrain * 100),
    Math.round(p.seamContrast * 100),
    Math.round(p.stippleDensity * 100),
    Math.round(p.inkWeight * 100),
    Math.round((p.patina ?? 0) * 100),
    Math.round((p.flatness ?? 0) * 100),
    Math.round((p.paperTexture ?? 0) * 100),
    p.illustrationStyle ?? 'std',
  ].join('|');
}

/**
 * Paints (and caches) a deterministic Canvas2D texture for any `SwatchDefinition`.
 * Automatically applies Zero Micro-Noise flattening when `options.ligneClaire` is true.
 */
export function paintSwatchDefinitionCanvas(
  swatch: SwatchDefinition,
  size = 160,
  options?: SwatchPaintOptions
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const isLc = Boolean(options?.ligneClaire);
  const resolved = applyLigneClaireSwatchAbstraction(swatch, isLc);
  const key = buildSwatchCacheKey(resolved, size, options);
  const cached = swatchCanvasCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rgb = parseHexRgb(resolved.baseColor);
  if (isLc) {
    paintLigneClaireVectorSwatch(ctx, size, rgb, resolved);
  } else {
    const rng = mulberry32(hashString(`${resolved.id}|${resolved.baseColor}`));
    switch (resolved.category) {
      case 'plaster':
        paintPlaster(ctx, size, rgb, resolved, rng);
        break;
      case 'timber':
        paintTimber(ctx, size, rgb, resolved, rng);
        break;
      case 'masonry':
        paintMasonry(ctx, size, rgb, resolved, rng);
        break;
      case 'metals':
        paintMetals(ctx, size, rgb, resolved, rng);
        break;
      case 'ceramic_glass':
        paintCeramicGlass(ctx, size, rgb, resolved, rng);
        break;
      case 'textiles_foliage':
        paintTextilesFoliage(ctx, size, rgb, resolved, rng);
        break;
    }

    // Dedicated Flat-2D storybook / printmaking / collage pass
    const flatness = resolved.proceduralParams.flatness ?? 0;
    if (resolved.shadingModel === 'flat_2d' || flatness > 0.35) {
      paintFlat2dIllustrationPass(ctx, size, rgb, resolved, rng);
    }
  }

  if (swatchCanvasCache.size > 320) {
    const oldest = swatchCanvasCache.keys().next().value;
    if (oldest) swatchCanvasCache.delete(oldest);
  }
  swatchCanvasCache.set(key, canvas);
  return canvas;
}
