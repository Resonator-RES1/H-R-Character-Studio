/**
 * Hearth & Roast — Export Cutout Processing & Bottom-Center Grounding Contract
 *
 * Pure headless RGBA buffer utilities (zero React, DOM, or PixiJS imports).
 * Implements:
 * - #FFFFFF background & inner-hole removal
 * - Strict #F7F1E5 cream & #FBF1DE artbook trim protection
 * - Edge de-fringing to eliminate white halo bleed around #2B1B17 contours
 * - Manual flood-fill Erase Hole support
 * - Bottom-center grounding anchor at y = 0 with contact shadow dimensions
 */

import { DEFAULT_CUTOUT_CONTRACT, parseHexColorInt } from './stylePresets';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CutoutRemovalOptions {
  /** Threshold (0..255 distance) to treat near-white pixels as background/hole candidates (default 28) */
  whiteTolerance?: number;
  /** Minimum RGB distance to keep protected cream/trim highlights intact (default 18) */
  creamProtectTolerance?: number;
  /** Also remove enclosed interior #FFFFFF holes not touching image border (default true) */
  removeInnerHoles?: boolean;
  /** De-fringe translucent/boundary pixels against white halo bleed (default true) */
  defringe?: boolean;
  /** Override hole-removal hex color (defaults to contract #FFFFFF) */
  holeHex?: string;
  /** Override protected cream colors (defaults to [#F7F1E5, #FBF1DE]) */
  protectedHexes?: readonly string[];
}

export interface CutoutProcessStats {
  removedEdgePixels: number;
  removedInnerHolePixels: number;
  protectedCreamPixels: number;
  defringedPixels: number;
}

export interface CutoutGroundingMetrics {
  /** True when at least one opaque/semi-opaque pixel exists */
  hasContent: boolean;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  contentWidth: number;
  contentHeight: number;
  /** Horizontal center of the bottom contact base in pixel coordinates */
  anchorX: number;
  /** Vertical bottom edge (mapped to world y = 0) in pixel coordinates */
  anchorY: number;
  /** World-space grounding convention */
  groundY: 0;
  /** Suggested subtle contact-shadow ellipse metrics in pixel coordinates */
  shadowCenterX: number;
  shadowCenterY: number;
  shadowRadiusX: number;
  shadowRadiusY: number;
  shadowAlpha: number;
}

function hexToRgb(hex: string, fallback: RgbColor): RgbColor {
  const n = parseHexColorInt(hex, -1);
  if (n < 0) return fallback;
  return {
    r: (n >> 16) & 0xff,
    g: (n >> 8) & 0xff,
    b: n & 0xff,
  };
}

function colorDist(r: number, g: number, b: number, ref: RgbColor): number {
  const dr = r - ref.r;
  const dg = g - ref.g;
  const db = b - ref.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function isProtectedCream(
  r: number,
  g: number,
  b: number,
  protectedRefs: readonly RgbColor[],
  protectTol: number
): boolean {
  for (const ref of protectedRefs) {
    if (colorDist(r, g, b, ref) <= protectTol) {
      return true;
    }
  }
  return false;
}

function resolveOptions(options?: CutoutRemovalOptions) {
  const holeRgb = hexToRgb(
    options?.holeHex ?? DEFAULT_CUTOUT_CONTRACT.holeRemovalHex,
    { r: 255, g: 255, b: 255 }
  );
  const protectedHexList = options?.protectedHexes ?? [
    DEFAULT_CUTOUT_CONTRACT.protectedCreamHex,
    DEFAULT_CUTOUT_CONTRACT.protectedTrimHex,
  ];
  const protectedRefs = protectedHexList.map((h) =>
    hexToRgb(h, { r: 247, g: 241, b: 229 })
  );
  return {
    holeRgb,
    protectedRefs,
    whiteTolerance: Math.max(0, Math.min(120, options?.whiteTolerance ?? 26)),
    creamProtectTolerance: Math.max(0, Math.min(80, options?.creamProtectTolerance ?? 18)),
    removeInnerHoles: options?.removeInnerHoles ?? true,
    defringe: options?.defringe ?? DEFAULT_CUTOUT_CONTRACT.defringeEnabled,
  };
}

/**
 * Processes an RGBA pixel buffer in-place to remove exterior `#FFFFFF` and
 * enclosed inner `#FFFFFF` holes while strictly protecting `#F7F1E5` cream
 * highlights and `#FBF1DE` artbook trim, followed by edge de-fringing.
 */
export function removeWhiteInnerHoles(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  options?: CutoutRemovalOptions
): CutoutProcessStats {
  const stats: CutoutProcessStats = {
    removedEdgePixels: 0,
    removedInnerHolePixels: 0,
    protectedCreamPixels: 0,
    defringedPixels: 0,
  };
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) {
    return stats;
  }

  const cfg = resolveOptions(options);
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  const isHoleCandidate = (idx: number): boolean => {
    const o = idx * 4;
    const a = pixels[o + 3];
    if (a === 0) return false;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    if (isProtectedCream(r, g, b, cfg.protectedRefs, cfg.creamProtectTolerance)) {
      return false;
    }
    return colorDist(r, g, b, cfg.holeRgb) <= cfg.whiteTolerance;
  };

  // Count protected cream pixels strictly for deterministic diagnostics
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (
      pixels[o + 3] > 0 &&
      isProtectedCream(
        pixels[o],
        pixels[o + 1],
        pixels[o + 2],
        cfg.protectedRefs,
        cfg.creamProtectTolerance
      )
    ) {
      stats.protectedCreamPixels++;
    }
  }

  // Pass 1: Border flood-fill removes outer white background cleanly
  let qHead = 0;
  let qTail = 0;
  const push = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isHoleCandidate(idx)) {
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    push(y * width);
    push(y * width + (width - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const o = idx * 4;
    pixels[o + 3] = 0;
    stats.removedEdgePixels++;

    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) push(idx - 1);
    if (x + 1 < width) push(idx + 1);
    if (y > 0) push(idx - width);
    if (y + 1 < height) push(idx + width);
  }

  // Pass 2: Remove enclosed inner #FFFFFF holes while preserving #F7F1E5 / #FBF1DE cream
  if (cfg.removeInnerHoles) {
    for (let i = 0; i < total; i++) {
      if (visited[i]) continue;
      if (isHoleCandidate(i)) {
        pixels[i * 4 + 3] = 0;
        stats.removedInnerHolePixels++;
      }
    }
  }

  // Pass 3: De-fringe opaque pixels bordering transparency to remove white halo bleed
  if (cfg.defringe) {
    const copy = new Uint8ClampedArray(pixels);
    const hasTransparentNeighbor = (x: number, y: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          if (copy[(ny * width + nx) * 4 + 3] === 0) return true;
        }
      }
      return false;
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const o = idx * 4;
        const a = copy[o + 3];
        if (a === 0) continue;
        if (!hasTransparentNeighbor(x, y)) continue;

        const r = copy[o];
        const g = copy[o + 1];
        const b = copy[o + 2];
        if (isProtectedCream(r, g, b, cfg.protectedRefs, cfg.creamProtectTolerance)) {
          continue;
        }

        // Only de-fringe bright desaturated halo pixels bordering transparency
        const distToWhite = colorDist(r, g, b, cfg.holeRgb);
        if (distToWhite > 115) continue;

        // Average RGB from darker opaque interior neighbors to pull edge halo cleanly inward
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const no = (ny * width + nx) * 4;
            if (copy[no + 3] > 200 && colorDist(copy[no], copy[no + 1], copy[no + 2], cfg.holeRgb) > 90) {
              sumR += copy[no];
              sumG += copy[no + 1];
              sumB += copy[no + 2];
              count++;
            }
          }
        }

        if (count > 0) {
          pixels[o] = Math.round(sumR / count);
          pixels[o + 1] = Math.round(sumG / count);
          pixels[o + 2] = Math.round(sumB / count);
          pixels[o + 3] = Math.max(0, Math.round(a * 0.85));
          stats.defringedPixels++;
        } else if (distToWhite <= cfg.whiteTolerance * 1.65) {
          pixels[o + 3] = 0;
          stats.defringedPixels++;
        }
      }
    }
  }

  return stats;
}

/**
 * Manual "Erase Hole" flood-fill starting at `(seedX, seedY)`.
 * Respects `#F7F1E5` / `#FBF1DE` cream protection unless explicitly overridden.
 */
export function applyManualEraseHole(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  seedX: number,
  seedY: number,
  options?: {
    tolerance?: number;
    protectCream?: boolean;
    protectedHexes?: readonly string[];
    creamProtectTolerance?: number;
  }
): number {
  const sx = Math.floor(seedX);
  const sy = Math.floor(seedY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return 0;

  const seedIdx = sy * width + sx;
  const seedOff = seedIdx * 4;
  if (pixels[seedOff + 3] === 0) return 0;

  const tol = Math.max(4, Math.min(140, options?.tolerance ?? 34));
  const protectCream = options?.protectCream ?? true;
  const protectTol = Math.max(0, Math.min(80, options?.creamProtectTolerance ?? 16));
  const protectedRefs = (
    options?.protectedHexes ?? [
      DEFAULT_CUTOUT_CONTRACT.protectedCreamHex,
      DEFAULT_CUTOUT_CONTRACT.protectedTrimHex,
    ]
  ).map((h) => hexToRgb(h, { r: 247, g: 241, b: 229 }));

  const target: RgbColor = {
    r: pixels[seedOff],
    g: pixels[seedOff + 1],
    b: pixels[seedOff + 2],
  };

  if (protectCream && isProtectedCream(target.r, target.g, target.b, protectedRefs, protectTol)) {
    return 0;
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  visited[seedIdx] = 1;
  queue[tail++] = seedIdx;

  let erased = 0;
  while (head < tail) {
    const idx = queue[head++];
    const o = idx * 4;
    if (pixels[o + 3] === 0) continue;
    const r = pixels[o];
    const g = pixels[o + 1];
    const b = pixels[o + 2];
    if (protectCream && isProtectedCream(r, g, b, protectedRefs, protectTol)) {
      continue;
    }
    if (colorDist(r, g, b, target) > tol) continue;

    pixels[o + 3] = 0;
    erased++;

    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0 && !visited[idx - 1]) {
      visited[idx - 1] = 1;
      queue[tail++] = idx - 1;
    }
    if (x + 1 < width && !visited[idx + 1]) {
      visited[idx + 1] = 1;
      queue[tail++] = idx + 1;
    }
    if (y > 0 && !visited[idx - width]) {
      visited[idx - width] = 1;
      queue[tail++] = idx - width;
    }
    if (y + 1 < height && !visited[idx + width]) {
      visited[idx + width] = 1;
      queue[tail++] = idx + width;
    }
  }

  return erased;
}

/**
 * Computes bottom-center grounding metrics (`anchorY` mapped to world `y = 0`)
 * plus subtle contact shadow ellipse parameters.
 */
export function computeBottomCenterGrounding(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 20
): CutoutGroundingMetrics {
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = pixels[(y * width + x) * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      hasContent: false,
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      contentWidth: 0,
      contentHeight: 0,
      anchorX: Math.round(width * 0.5),
      anchorY: height,
      groundY: 0,
      shadowCenterX: Math.round(width * 0.5),
      shadowCenterY: height,
      shadowRadiusX: 0,
      shadowRadiusY: 0,
      shadowAlpha: DEFAULT_CUTOUT_CONTRACT.contactShadowAlpha,
    };
  }

  const contentWidth = maxX - minX + 1;
  const contentHeight = maxY - minY + 1;
  const anchorX = Math.round((minX + maxX) * 0.5);
  const anchorY = maxY;

  return {
    hasContent: true,
    minX,
    maxX,
    minY,
    maxY,
    contentWidth,
    contentHeight,
    anchorX,
    anchorY,
    groundY: 0,
    shadowCenterX: anchorX,
    shadowCenterY: anchorY,
    shadowRadiusX: Math.max(4, Math.round(contentWidth * 0.36)),
    shadowRadiusY: Math.max(2, Math.round(contentWidth * 0.12)),
    shadowAlpha: DEFAULT_CUTOUT_CONTRACT.contactShadowAlpha,
  };
}
