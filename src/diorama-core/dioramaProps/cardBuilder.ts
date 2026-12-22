/**
 * Hearth & Roast — Procedural Animated Botanical & Wall Card Builder (`card_animated` & `hybrid_rig`)
 *
 * Generates feathered-alpha Canvas 2D gouache card textures (ZERO white die-cut borders),
 * lit `@pixi/3d` `Material3D` cards (`depthMask = false`, matte roughness `0.92`, double-sided)
 * that naturally receive scene directional/ambient lights and local sconce warmth (zero unshaded
 * glowing stickers), plus warm-umber contact-shadow quads (`+0.01T`, `alpha: 0.20`, `depthMask = false`).
 */

import { Container3D, FlatMaterial, Geometry3D, Material3D, Mesh3D } from '@pixi/3d';
import { Texture } from 'pixi.js';
import { enforceTranslucentDepthState } from '../dioramaMaterials/materialRegistry';
import { paintPack05ASwatchCanvas } from '../dioramaMaterials/feltedProps';
import {
  createCanvasTexture,
  createSurfaceCanvas,
  mulberry32,
  seedFromSlotId,
} from '../dioramaMaterials/prng';
import { ISO_3D_Y_SCALE } from '../dioramaSpatial/dioramaCamera/pixi3dCamera';

export type BotanicalCardArtId =
  | 'menu_chalkboard'
  | 'botanical_frame_art'
  | 'hanging_wall_fern'
  | 'trailing_pothos'
  | 'broadleaf_cluster'
  | 'hanging_basket_vines'
  | 'outdoor_shrub'
  | 'olive_canopy';

/** Wall-offset constants matching Pass D Blueprint 3 */
export const CARD_DEPTH_OFFSETS = {
  contactShadowT: 0.01,
  wallBoardT: 0.03,
  wallBracketT: 0.05,
  wallFoliageT: 0.1,
} as const;

let sharedUnitCardGeom: Geometry3D | null = null;
let sharedSoftShadowTex: Texture | null = null;
let sharedWallShadowMat: FlatMaterial | null = null;
const cachedCardTextures = new Map<BotanicalCardArtId, Texture>();
const cachedCardMaterials = new Map<BotanicalCardArtId, Material3D>();

/** Shared vertical XY plane (`[-0.5..+0.5]` X, `[-0.5..+0.5]` Y, facing `+Z`) */
export function getSharedUnitCardGeometry(): Geometry3D {
  if (!sharedUnitCardGeom) {
    sharedUnitCardGeom = new Geometry3D({
      positions: new Float32Array([
        -0.5, -0.5, 0,
         0.5, -0.5, 0,
         0.5,  0.5, 0,
        -0.5,  0.5, 0,
      ]),
      normals: new Float32Array([
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
      ]),
      uvs: new Float32Array([
        0, 1,
        1, 1,
        1, 0,
        0, 0,
      ]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
  }
  return sharedUnitCardGeom;
}

/** Shared soft warm-umber contact-shadow texture for wall boards and foliage cards */
function getSharedWallContactShadowMaterial(): FlatMaterial {
  if (!sharedWallShadowMat) {
    if (!sharedSoftShadowTex) {
      const size = 64;
      const canvas = createSurfaceCanvas(size, size);
      const ctx = canvas?.getContext('2d') ?? null;
      if (ctx) {
        const g = ctx.createRadialGradient(
          size * 0.5,
          size * 0.5,
          size * 0.08,
          size * 0.5,
          size * 0.5,
          size * 0.5
        );
        g.addColorStop(0.0, 'rgba(43, 27, 23, 0.95)');
        g.addColorStop(0.62, 'rgba(43, 27, 23, 0.55)');
        g.addColorStop(1.0, 'rgba(43, 27, 23, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
      sharedSoftShadowTex = createCanvasTexture(canvas, false);
    }

    sharedWallShadowMat = new FlatMaterial({
      baseColor: 0xffffff,
      baseColorTexture: sharedSoftShadowTex,
      alphaMode: 'blend',
      alpha: 0.2,
      doubleSided: true,
    });
    enforceTranslucentDepthState(sharedWallShadowMat, 'normal');
  }
  return sharedWallShadowMat;
}

/** Paint a feathered-alpha botanical or framed-art Canvas 2D surface (zero white borders) */
export function paintBotanicalCardCanvas(artId: BotanicalCardArtId): HTMLCanvasElement | null {
  if (artId === 'menu_chalkboard') {
    return paintPack05ASwatchCanvas('prop_chalkboard', { tileSize: 256 });
  }

  const size = 256;
  const canvas = createSurfaceCanvas(size, size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32(seedFromSlotId(`card_${artId}`, 11));
  ctx.clearRect(0, 0, size, size);

  switch (artId) {
    case 'botanical_frame_art': {
      // Roasted-oak outer frame + warm cream archival mat + gouache coffee-branch study
      ctx.fillStyle = '#5D3A24';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#2B1B17';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, size - 6, size - 6);

      // Warm cream archival paper mat
      ctx.fillStyle = '#F6EBDA';
      ctx.fillRect(18, 18, size - 36, size - 36);
      ctx.strokeStyle = 'rgba(110, 69, 42, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 26, size - 52, size - 52);

      // Painted coffee-plant stem
      ctx.strokeStyle = '#4B3624';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(size * 0.46, size - 44);
      ctx.quadraticCurveTo(size * 0.48, size * 0.52, size * 0.56, 46);
      ctx.stroke();

      // Matte olive leaves along the branch
      const leaves: ReadonlyArray<[number, number, number, number]> = [
        [0.48, 0.72, -0.75, 28],
        [0.52, 0.66, 0.65, 26],
        [0.49, 0.52, -0.82, 32],
        [0.54, 0.46, 0.58, 30],
        [0.52, 0.32, -0.62, 24],
        [0.56, 0.28, 0.48, 22],
      ];
      for (const [fx, fy, ang, len] of leaves) {
        ctx.save();
        ctx.translate(size * fx, size * fy);
        ctx.rotate(ang);
        ctx.fillStyle = '#577347';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, -13, len, 0);
        ctx.quadraticCurveTo(len * 0.5, 13, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(43, 27, 23, 0.32)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(len * 0.84, 0);
        ctx.stroke();
        ctx.restore();
      }
      // Subtle coffee cherries (muted terracotta)
      for (const [cx, cy] of [
        [0.51, 0.59],
        [0.47, 0.43],
        [0.55, 0.38],
      ]) {
        ctx.fillStyle = '#B84B2A';
        ctx.beginPath();
        ctx.arc(size * cx, size * cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'hanging_wall_fern':
    case 'hanging_basket_vines': {
      // Feathered gouache fern fronds arching out & trailing downward (zero white borders)
      const fronds = artId === 'hanging_wall_fern' ? 9 : 11;
      const anchorX = size * 0.5;
      const anchorY = size * 0.24;
      const palette = ['#3D5734', '#4E6B40', '#63804E', '#75925B'];

      for (let f = 0; f < fronds; f++) {
        const frac = f / (fronds - 1) - 0.5; // -0.5..+0.5
        const endX = anchorX + frac * size * 0.82;
        const endY = size * (0.64 + (1 - Math.abs(frac) * 1.3) * 0.28);
        const ctrlX = anchorX + frac * size * 0.58;
        const ctrlY = anchorY + 14 + Math.abs(frac) * 16;

        ctx.strokeStyle = 'rgba(62, 52, 34, 0.72)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        const leaflets = 10;
        for (let l = 1; l <= leaflets; l++) {
          const t = l / (leaflets + 0.5);
          const mt = 1 - t;
          const px = mt * mt * anchorX + 2 * mt * t * ctrlX + t * t * endX;
          const py = mt * mt * anchorY + 2 * mt * t * ctrlY + t * t * endY;
          const r = (12 - t * 5) * (0.85 + rand() * 0.3);
          const col = palette[(f + l) % palette.length];

          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(frac * 1.1 + side * 0.85);
            // Soft alpha feather halo matching foliage hue (never white)
            ctx.fillStyle = 'rgba(61, 87, 52, 0.24)';
            ctx.beginPath();
            ctx.ellipse(r * 0.55, 0, r * 0.72, r * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
            // Gouache leaflet
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.ellipse(r * 0.52, 0, r * 0.58, r * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      break;
    }

    case 'trailing_pothos': {
      // Long trailing heart-leaf vines draping down 1.0–1.5T below wall pocket (zero white borders)
      const vines = 5;
      const palette = ['#446038', '#567547', '#6B8A56', '#7E9B65'];
      for (let v = 0; v < vines; v++) {
        const startX = size * (0.28 + v * 0.11);
        const startY = 18;
        const vineLen = size * (0.62 + (v % 2 === 0 ? 0.26 : 0.14));
        const sway = (v - 2) * 18;

        ctx.strokeStyle = 'rgba(66, 56, 36, 0.74)';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          startX + sway * 0.4,
          startY + vineLen * 0.35,
          startX - sway * 0.3,
          startY + vineLen * 0.7,
          startX + sway * 0.6,
          startY + vineLen
        );
        ctx.stroke();

        const steps = 8;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.6) / steps;
          const lx = startX + Math.sin(t * Math.PI * 1.6 + v) * 14 + sway * t * 0.4;
          const ly = startY + t * vineLen;
          const lr = 12 + (1 - t) * 7;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate((s % 2 === 0 ? 0.55 : -0.55) + (rand() - 0.5) * 0.3);
          ctx.fillStyle = 'rgba(68, 96, 56, 0.24)';
          ctx.beginPath();
          ctx.ellipse(0, 0, lr * 1.15, lr * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = palette[(v + s) % palette.length];
          ctx.beginPath();
          ctx.moveTo(0, -lr * 0.75);
          ctx.bezierCurveTo(lr * 0.9, -lr * 0.3, lr * 0.7, lr * 0.8, 0, lr);
          ctx.bezierCurveTo(-lr * 0.7, lr * 0.8, -lr * 0.9, -lr * 0.3, 0, -lr * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(43, 27, 23, 0.28)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, -lr * 0.55);
          ctx.lineTo(0, lr * 0.7);
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }

    case 'broadleaf_cluster':
    case 'outdoor_shrub':
    case 'olive_canopy': {
      const palette =
        artId === 'olive_canopy'
          ? ['#4F684A', '#647D5B', '#7B9370', '#3F563C', '#8DA282']
          : ['#3D5834', '#4F6E42', '#648552', '#7A9A63', '#354D2E'];
      const leafCount = artId === 'outdoor_shrub' ? 42 : 32;
      const cx = size * 0.5;
      const cy = artId === 'broadleaf_cluster' ? size * 0.54 : size * 0.52;

      for (let i = 0; i < leafCount; i++) {
        const ang = rand() * Math.PI * 2;
        const rad = Math.sqrt(rand()) * size * (artId === 'outdoor_shrub' ? 0.36 : 0.34);
        const lx = cx + Math.cos(ang) * rad;
        const ly = cy + Math.sin(ang) * rad * 0.86;
        const rx = (artId === 'broadleaf_cluster' ? 24 : 17) + rand() * 11;
        const ry = (artId === 'broadleaf_cluster' ? 12 : 9) + rand() * 5;
        const rot = Math.atan2(ly - cy, lx - cx) + (rand() - 0.5) * 0.65;

        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = 'rgba(61, 88, 52, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 3, ry + 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.moveTo(-rx, 0);
        ctx.quadraticCurveTo(0, -ry * 1.25, rx, 0);
        ctx.quadraticCurveTo(0, ry * 1.25, -rx, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(43, 27, 23, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.72, 0);
        ctx.lineTo(rx * 0.72, 0);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
  }

  return canvas;
}

/** Lazily fetch cached lit `@pixi/3d` `Material3D` (`depthMask = false`) for any card art ID */
export function getBotanicalCardMaterial(artId: BotanicalCardArtId): Material3D {
  let mat = cachedCardMaterials.get(artId);
  if (!mat) {
    let tex = cachedCardTextures.get(artId);
    if (!tex) {
      tex = createCanvasTexture(paintBotanicalCardCanvas(artId), false);
      cachedCardTextures.set(artId, tex);
    }
    const isOpaqueBoard = artId === 'menu_chalkboard' || artId === 'botanical_frame_art';
    mat = new Material3D({
      baseColor: 0xffffff,
      baseColorTexture: tex,
      roughness: 0.92,
      metallic: 0,
      alphaMode: isOpaqueBoard ? 'opaque' : 'blend',
      alpha: 1,
      doubleSided: true,
    });
    if (!isOpaqueBoard) {
      enforceTranslucentDepthState(mat, 'normal');
    }
    cachedCardMaterials.set(artId, mat);
  }
  return mat;
}

export interface BuiltWallCardRig {
  root: Container3D;
  /** The swaying/animated card pivot child (anchored at top edge for hanging foliage) */
  swayPivot: Container3D;
  cardMesh: Mesh3D;
  shadowMesh: Mesh3D | null;
}

/**
 * Builds a wall-mounted `card_animated` assembly:
 * - Soft warm-umber contact-shadow quad at `+0.01T` (`alpha: 0.20`, `depthMask: false`)
 * - Card mesh at `wallOffsetT` (`0.03T` boards, `0.08–0.14T` hanging foliage)
 * - Top-pivoted `swayPivot` so hanging ferns/pothos sway naturally from their wall hook
 */
export function buildWallCardRig(options: {
  artId: BotanicalCardArtId;
  widthT: number;
  heightT: number;
  wallOffsetT: number;
  pivotTop?: boolean;
  includeContactShadow?: boolean;
}): BuiltWallCardRig {
  const root = new Container3D();
  const geom = getSharedUnitCardGeometry();
  const cardMat = getBotanicalCardMaterial(options.artId);

  const height3D = options.heightT * ISO_3D_Y_SCALE;
  let shadowMesh: Mesh3D | null = null;

  if (options.includeContactShadow !== false) {
    shadowMesh = new Mesh3D({ geometry: geom, material: getSharedWallContactShadowMaterial() });
    shadowMesh.scale.set(options.widthT * 1.12, height3D * 1.08, 1);
    // Placed right off the plaster face (+0.01T) behind the card
    shadowMesh.position.set(
      0,
      -0.02 * ISO_3D_Y_SCALE,
      CARD_DEPTH_OFFSETS.contactShadowT - options.wallOffsetT
    );
    root.addChild(shadowMesh);
  }

  const swayPivot = new Container3D();
  const cardMesh = new Mesh3D({ geometry: geom, material: cardMat });
  cardMesh.scale.set(options.widthT, height3D, 1);

  if (options.pivotTop) {
    swayPivot.position.set(0, height3D * 0.5, 0);
    cardMesh.position.set(0, -height3D * 0.5, 0);
  }

  swayPivot.addChild(cardMesh);
  root.addChild(swayPivot);

  return { root, swayPivot, cardMesh, shadowMesh };
}

/**
 * Builds a crossed two-card botanical foliage canopy (`X`-billboard) for floor planters,
 * hanging baskets, outdoor shrubs, and olive trees — zero white borders, `depthMask = false`.
 */
export function buildCrossedFoliageCluster(options: {
  artId: BotanicalCardArtId;
  widthT: number;
  heightT: number;
  pivotBottom?: boolean;
}): Container3D {
  const pivot = new Container3D();
  const geom = getSharedUnitCardGeometry();
  const mat = getBotanicalCardMaterial(options.artId);
  const h3D = options.heightT * ISO_3D_Y_SCALE;
  const yOffset = options.pivotBottom ? h3D * 0.5 : 0;

  for (let i = 0; i < 2; i++) {
    const plane = new Mesh3D({ geometry: geom, material: mat });
    plane.scale.set(options.widthT, h3D, 1);
    plane.position.set(0, yOffset, 0);
    plane.angle.set(0, i === 0 ? 45 : -45, 0);
    pivot.addChild(plane);
  }
  return pivot;
}

/**
 * Modulate ambient lighting & local night sconce warmth on all cached botanical card materials
 * so cards seamlessly match the wall tone behind them across Dawn / Midday / Dusk / Night
 * (zero unshaded glowing stickers!).
 */
export function updateBotanicalCardLighting(
  ambientTintHex: number,
  nightWarmth: number
): void {
  const r = (ambientTintHex >> 16) & 0xff;
  const g = (ambientTintHex >> 8) & 0xff;
  const b = ambientTintHex & 0xff;
  // Blend softly toward warm sconce candlelight bounce at Dusk/Night
  const w = Math.max(0, Math.min(1, nightWarmth)) * 0.24;
  const fr = Math.min(255, Math.round(r * (1 - w) + 255 * w));
  const fg = Math.min(255, Math.round(g * (1 - w) + 214 * w));
  const fb = Math.min(255, Math.round(b * (1 - w) + 150 * w));
  const finalHex = (fr << 16) | (fg << 8) | fb;

  for (const mat of cachedCardMaterials.values()) {
    mat.baseColor = finalHex;
  }
}

/** Dispose cached card GPU textures & materials cleanly on teardown */
export function disposeCardBuilderCaches(): void {
  for (const mat of cachedCardMaterials.values()) {
    try {
      mat.destroy?.();
    } catch {
      // Non-fatal
    }
  }
  cachedCardMaterials.clear();

  for (const tex of cachedCardTextures.values()) {
    if (tex !== Texture.WHITE) {
      try {
        tex.destroy(true);
      } catch {
        // Non-fatal
      }
    }
  }
  cachedCardTextures.clear();

  if (sharedWallShadowMat) {
    try {
      sharedWallShadowMat.destroy?.();
    } catch {
      // Non-fatal
    }
    sharedWallShadowMat = null;
  }
  if (sharedSoftShadowTex && sharedSoftShadowTex !== Texture.WHITE) {
    try {
      sharedSoftShadowTex.destroy(true);
    } catch {
      // Non-fatal
    }
    sharedSoftShadowTex = null;
  }
  if (sharedUnitCardGeom) {
    try {
      sharedUnitCardGeom.destroy?.();
    } catch {
      // Non-fatal
    }
    sharedUnitCardGeom = null;
  }
}
