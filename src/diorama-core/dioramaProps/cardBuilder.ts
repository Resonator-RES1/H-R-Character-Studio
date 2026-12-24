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
import {
  DEFAULT_FOLIAGE_STYLE_ID,
  resolveEffectiveStyle,
  type StudioArtStyleId,
} from '../dioramaStyles/stylePresets';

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
const cachedCardTextures = new Map<string, Texture>();
const cachedCardMaterials = new Map<string, Material3D>();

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

/** Paint a crisp, shimmer-free botanical or framed-art Canvas 2D surface driven by active style preset */
export function paintBotanicalCardCanvas(
  artId: BotanicalCardArtId,
  styleId: StudioArtStyleId = DEFAULT_FOLIAGE_STYLE_ID
): HTMLCanvasElement | null {
  if (artId === 'menu_chalkboard') {
    return paintPack05ASwatchCanvas('prop_chalkboard', { tileSize: 256 });
  }

  const preset = resolveEffectiveStyle({
    styleId,
    isFoliage: artId !== 'botanical_frame_art',
  });
  const isBlocky = preset.foliageMode === 'blocky_toy_diorama';
  const isCutPaper = preset.foliageMode === 'layered_cut_paper';
  const inkColor = preset.palette.ink;
  const trimCream = preset.palette.artbookTrimCream;
  const terracotta = preset.palette.terracotta;
  const sage = preset.palette.sage;
  const cocoa = preset.palette.cocoa;

  const size = 256;
  const canvas = createSurfaceCanvas(size, size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32(seedFromSlotId(`card_${artId}_${preset.id}`, 11));
  ctx.clearRect(0, 0, size, size);

  switch (artId) {
    case 'botanical_frame_art': {
      // Roasted-oak outer frame + warm cream archival mat + coffee-branch study
      ctx.fillStyle = cocoa;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, size - 6, size - 6);

      // Warm cream archival paper mat (uses protected artbook trim cream)
      ctx.fillStyle = trimCream;
      ctx.fillRect(18, 18, size - 36, size - 36);
      ctx.strokeStyle = isCutPaper ? inkColor : 'rgba(110, 69, 42, 0.35)';
      ctx.lineWidth = isCutPaper ? 2.5 : 2;
      ctx.strokeRect(26, 26, size - 52, size - 52);

      // Painted coffee-plant stem
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(size * 0.46, size - 44);
      ctx.quadraticCurveTo(size * 0.48, size * 0.52, size * 0.56, 46);
      ctx.stroke();

      // Matte olive / sage leaves along the branch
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
        if (isCutPaper) {
          // Subtle cardstock depth offset shadow
          ctx.fillStyle = 'rgba(43, 27, 23, 0.18)';
          ctx.beginPath();
          ctx.moveTo(3, 4);
          ctx.quadraticCurveTo(len * 0.5 + 3, -9, len + 3, 4);
          ctx.quadraticCurveTo(len * 0.5 + 3, 17, 3, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = isCutPaper ? sage : '#577347';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, -13, len, 0);
        ctx.quadraticCurveTo(len * 0.5, 13, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isCutPaper || isBlocky ? inkColor : 'rgba(43, 27, 23, 0.32)';
        ctx.lineWidth = isCutPaper || isBlocky ? 2.0 : 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(len * 0.84, 0);
        ctx.stroke();
        ctx.restore();
      }
      // Coffee cherries in preset terracotta
      for (const [cx, cy] of [
        [0.51, 0.59],
        [0.47, 0.43],
        [0.55, 0.38],
      ]) {
        ctx.fillStyle = terracotta;
        ctx.beginPath();
        ctx.arc(size * cx, size * cy, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    case 'hanging_wall_fern':
    case 'hanging_basket_vines': {
      // Shimmer-free modular fern blades (Blocky Toy-Diorama faceted planes or Cut-Paper layers)
      const fronds = isBlocky ? 7 : artId === 'hanging_wall_fern' ? 9 : 11;
      const anchorX = size * 0.5;
      const anchorY = size * 0.24;
      const palette = isBlocky
        ? ['#4C6B50', sage, '#80A182', '#3F5B43']
        : ['#3D5734', '#4E6B40', '#63804E', '#75925B'];

      for (let f = 0; f < fronds; f++) {
        const frac = f / Math.max(1, fronds - 1) - 0.5;
        const endX = anchorX + frac * size * 0.78;
        const endY = size * (0.66 + (1 - Math.abs(frac) * 1.25) * 0.24);
        const ctrlX = anchorX + frac * size * 0.52;
        const ctrlY = anchorY + 18 + Math.abs(frac) * 14;

        ctx.strokeStyle = isBlocky || isCutPaper ? inkColor : 'rgba(62, 52, 34, 0.72)';
        ctx.lineWidth = isBlocky ? 3.2 : 2.2;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        const leaflets = isBlocky ? 5 : 8;
        for (let l = 1; l <= leaflets; l++) {
          const t = l / (leaflets + 0.45);
          const mt = 1 - t;
          const px = mt * mt * anchorX + 2 * mt * t * ctrlX + t * t * endX;
          const py = mt * mt * anchorY + 2 * mt * t * ctrlY + t * t * endY;
          const r = (isBlocky ? 20 - t * 6 : 14 - t * 5) * (0.9 + rand() * 0.18);
          const col = palette[(f + l) % palette.length];

          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(frac * 1.05 + side * 0.85);
            if (isCutPaper) {
              ctx.fillStyle = 'rgba(43, 27, 23, 0.2)';
              ctx.beginPath();
              ctx.ellipse(r * 0.55 + 2, 3, r * 0.62, r * 0.34, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = col;
            ctx.beginPath();
            if (isBlocky) {
              // Faceted angular leaf block for crisp isometric readability
              ctx.moveTo(0, -r * 0.28);
              ctx.lineTo(r * 0.92, -r * 0.16);
              ctx.lineTo(r * 1.05, 0.12 * r);
              ctx.lineTo(r * 0.18, r * 0.34);
            } else {
              ctx.ellipse(r * 0.52, 0, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
            }
            ctx.closePath();
            ctx.fill();
            if (isBlocky || isCutPaper) {
              ctx.strokeStyle = inkColor;
              ctx.lineWidth = isBlocky ? 2.4 : 1.8;
              ctx.stroke();
            }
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
          ? ['#4F684A', sage, '#809C7F', '#3F563C', '#94AD90']
          : ['#3D5834', '#4F6E42', sage, '#7A9A63', '#354D2E'];
      const leafCount = isBlocky ? (artId === 'outdoor_shrub' ? 18 : 14) : 28;
      const cx = size * 0.5;
      const cy = artId === 'broadleaf_cluster' ? size * 0.54 : size * 0.52;

      for (let i = 0; i < leafCount; i++) {
        const ang = (i / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const rad = Math.sqrt((i + 0.4) / leafCount) * size * (artId === 'outdoor_shrub' ? 0.33 : 0.3);
        const lx = cx + Math.cos(ang) * rad;
        const ly = cy + Math.sin(ang) * rad * 0.84;
        const rx = isBlocky ? 26 + rand() * 8 : (artId === 'broadleaf_cluster' ? 24 : 18) + rand() * 9;
        const ry = isBlocky ? 19 + rand() * 6 : (artId === 'broadleaf_cluster' ? 14 : 11) + rand() * 5;
        const rot = Math.atan2(ly - cy, lx - cx) + (rand() - 0.5) * 0.45;

        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        if (isCutPaper) {
          ctx.fillStyle = 'rgba(43, 27, 23, 0.2)';
          ctx.beginPath();
          ctx.ellipse(3, 4, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        if (isBlocky) {
          // Crisp modular polygon facet (Toy-Diorama aesthetic)
          ctx.moveTo(-rx, 0);
          ctx.lineTo(-rx * 0.42, -ry);
          ctx.lineTo(rx * 0.48, -ry * 0.85);
          ctx.lineTo(rx, 0);
          ctx.lineTo(rx * 0.42, ry);
          ctx.lineTo(-rx * 0.48, ry * 0.82);
        } else {
          ctx.moveTo(-rx, 0);
          ctx.quadraticCurveTo(0, -ry * 1.2, rx, 0);
          ctx.quadraticCurveTo(0, ry * 1.2, -rx, 0);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isBlocky || isCutPaper ? inkColor : 'rgba(43, 27, 23, 0.35)';
        ctx.lineWidth = isBlocky ? 3.2 : isCutPaper ? 2.2 : 1.4;
        ctx.stroke();

        // Crisp mid-rib 2-tone value accent for Blocky Toy-Diorama planes
        if (isBlocky) {
          ctx.fillStyle = 'rgba(247, 241, 229, 0.14)';
          ctx.beginPath();
          ctx.moveTo(-rx * 0.78, 0);
          ctx.lineTo(-rx * 0.35, -ry * 0.78);
          ctx.lineTo(rx * 0.42, -ry * 0.68);
          ctx.lineTo(rx * 0.78, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }
  }

  return canvas;
}

/** Lazily fetch cached lit `@pixi/3d` `Material3D` (`depthMask = false`) for any card art ID & style preset */
export function getBotanicalCardMaterial(
  artId: BotanicalCardArtId,
  styleId: StudioArtStyleId = DEFAULT_FOLIAGE_STYLE_ID
): Material3D {
  const cacheKey = `${artId}::${styleId}`;
  let mat = cachedCardMaterials.get(cacheKey);
  if (!mat) {
    let tex = cachedCardTextures.get(cacheKey);
    if (!tex) {
      tex = createCanvasTexture(paintBotanicalCardCanvas(artId, styleId), false);
      cachedCardTextures.set(cacheKey, tex);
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
    cachedCardMaterials.set(cacheKey, mat);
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
  styleId?: StudioArtStyleId;
}): BuiltWallCardRig {
  const root = new Container3D();
  const geom = getSharedUnitCardGeometry();
  const cardMat = getBotanicalCardMaterial(options.artId, options.styleId);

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
  styleId?: StudioArtStyleId;
}): Container3D {
  const pivot = new Container3D();
  const geom = getSharedUnitCardGeometry();
  const mat = getBotanicalCardMaterial(options.artId, options.styleId);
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
